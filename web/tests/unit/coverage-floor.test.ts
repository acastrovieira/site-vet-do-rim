// ITER-004 AC3: verificador do piso de cobertura (scripts/lib/coverage-floor.mjs).
// Usa lcov e árvores sintéticas; não depende da cobertura real da suíte.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import test from 'node:test'

import {
  checkCoverageFloorHistory,
  evaluateCoverage,
  formatCoverageReport,
  parseLcov,
  physicalLineCount,
  validateCoverageFloorConfig,
} from '../../scripts/lib/coverage-floor.mjs'

const webRoot = resolve(import.meta.dirname, '../..')

type Metrics = { linhasEscopoInteiro: number | null; branches: number | null; funcoes: number | null }

function config(lib: Partial<Metrics> & { excluir?: Array<{ glob: string; motivo: string }>; exigirTodosCarregados?: boolean } = {}, porArquivo: Record<string, unknown> = {}) {
  const escopos = {
    'src/lib/**': {
      linhasEscopoInteiro: 80,
      branches: 50,
      funcoes: 50,
      excluir: [],
      ...lib,
    },
  }
  return {
    schema: 1,
    fase: 'provisorio',
    lcov: 'coverage/lcov.info',
    escopos,
    porArquivo,
    historico: [
      {
        data: '2026-12-02',
        story: 'ITER-004',
        por: '@qa',
        fase: 'provisorio',
        motivo: 'sintético',
        valores: {
          'src/lib/**': {
            linhasEscopoInteiro: escopos['src/lib/**'].linhasEscopoInteiro,
            branches: escopos['src/lib/**'].branches,
            funcoes: escopos['src/lib/**'].funcoes,
          },
        },
      },
    ],
  }
}

function record(file: string, counts: { LF: number; LH: number; BRF?: number; BRH?: number; FNF?: number; FNH?: number }) {
  return [
    `SF:${file}`,
    `FNF:${counts.FNF ?? 0}`,
    `FNH:${counts.FNH ?? 0}`,
    `BRF:${counts.BRF ?? 0}`,
    `BRH:${counts.BRH ?? 0}`,
    `LF:${counts.LF}`,
    `LH:${counts.LH}`,
    'end_of_record',
  ].join('\n')
}

function withTree(files: Record<string, string>, run: (root: string) => void) {
  const root = mkdtempSync(join(tmpdir(), 'coverage-floor-'))
  try {
    for (const [file, content] of Object.entries(files)) {
      const full = join(root, file)
      mkdirSync(dirname(full), { recursive: true })
      writeFileSync(full, content)
    }
    run(root)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}

const tenLines = 'x\n'.repeat(10)

test('AC3: lcov é lido por arquivo, com caminho relativo e absoluto', () => {
  const lcov = [
    record('src/lib/a.ts', { LF: 10, LH: 9, BRF: 4, BRH: 3, FNF: 2, FNH: 2 }),
    record(join(webRoot, 'src/lib/b.ts'), { LF: 5, LH: 5 }),
  ].join('\n')
  const records = parseLcov(lcov, webRoot)

  assert.deepEqual(records.get('src/lib/a.ts'), { file: 'src/lib/a.ts', LF: 10, LH: 9, BRF: 4, BRH: 3, FNF: 2, FNH: 2 })
  assert.equal(records.get('src/lib/b.ts')?.LH, 5)
  assert.equal(physicalLineCount('a\nb\n'), 2)
  assert.equal(physicalLineCount('a\nb'), 2)
  assert.equal(physicalLineCount(''), 0)
})

test('AC3: exatamente no piso passa; abaixo do piso falha', () => {
  withTree({ 'src/lib/a.ts': tenLines }, (root) => {
    const atFloor = parseLcov(record('src/lib/a.ts', { LF: 10, LH: 8, BRF: 2, BRH: 1, FNF: 2, FNH: 1 }), root)
    const passing = evaluateCoverage({ config: config(), lcovRecords: atFloor, webRoot: root })
    assert.equal(passing.ok, true, passing.violations.join('; '))

    const below = parseLcov(record('src/lib/a.ts', { LF: 10, LH: 7, BRF: 2, BRH: 1, FNF: 2, FNH: 1 }), root)
    const failing = evaluateCoverage({ config: config(), lcovRecords: below, webRoot: root })
    assert.equal(failing.ok, false)
    assert.deepEqual(failing.violations, ['src/lib/**: linhasEscopoInteiro 70.00% abaixo do piso 80%'])
    assert.match(formatCoverageReport(failing, config()), /Piso de cobertura: FALHOU/)
  })
})

test('AC3: branches e funções abaixo do piso também falham; null é só relatório', () => {
  withTree({ 'src/lib/a.ts': tenLines }, (root) => {
    const lcov = parseLcov(record('src/lib/a.ts', { LF: 10, LH: 10, BRF: 10, BRH: 4, FNF: 10, FNH: 4 }), root)
    const failing = evaluateCoverage({ config: config(), lcovRecords: lcov, webRoot: root })
    assert.deepEqual(failing.violations, [
      'src/lib/**: branches 40.00% abaixo do piso 50%',
      'src/lib/**: funcoes 40.00% abaixo do piso 50%',
    ])

    const reportOnly = evaluateCoverage({ config: config({ branches: null, funcoes: null }), lcovRecords: lcov, webRoot: root })
    assert.equal(reportOnly.ok, true)
    assert.match(formatCoverageReport(reportOnly, config({ branches: null, funcoes: null })), /só relatório/)
  })
})

test('AC3: arquivo não carregado entra no denominador de linhas com 0%', () => {
  withTree({ 'src/lib/a.ts': tenLines, 'src/lib/nunca-carregado.ts': tenLines }, (root) => {
    const lcov = parseLcov(record('src/lib/a.ts', { LF: 10, LH: 10, BRF: 1, BRH: 1, FNF: 1, FNH: 1 }), root)
    const result = evaluateCoverage({ config: config(), lcovRecords: lcov, webRoot: root })

    assert.equal(result.ok, false)
    assert.equal(result.scopes[0].measured.linhasEscopoInteiro, 50)
    assert.equal(result.scopes[0].measured.linhasCarregados, 100)
    assert.deepEqual(result.scopes[0].notLoaded, ['src/lib/nunca-carregado.ts'])
    assert.deepEqual(result.violations, ['src/lib/**: linhasEscopoInteiro 50.00% abaixo do piso 80%'])
  })
})

test('AC3: exclusão registrada tira o arquivo do escopo', () => {
  withTree({ 'src/lib/a.ts': tenLines, 'src/lib/x/ocr.client.ts': tenLines }, (root) => {
    const lcov = parseLcov(record('src/lib/a.ts', { LF: 10, LH: 10, BRF: 1, BRH: 1, FNF: 1, FNH: 1 }), root)
    const withExclusion = config({ excluir: [{ glob: 'src/lib/**/*.client.ts', motivo: 'navegador' }] })
    const result = evaluateCoverage({ config: withExclusion, lcovRecords: lcov, webRoot: root })

    assert.equal(result.ok, true)
    assert.equal(result.scopes[0].filesInScope, 1)
  })
})

test('AC3: escopo sem nenhum registro no lcov falha (relatório vazio ou glob quebrado)', () => {
  withTree({ 'src/lib/a.ts': tenLines }, (root) => {
    const result = evaluateCoverage({ config: config({ linhasEscopoInteiro: 0 }), lcovRecords: new Map(), webRoot: root })

    assert.equal(result.ok, false)
    assert.deepEqual(result.violations, ['src/lib/**: nenhum registro no lcov (relatório vazio ou glob quebrado)'])
  })
})

test('AC3: exigirTodosCarregados falha com arquivo do escopo sem função executada', () => {
  withTree({ 'src/lib/a.ts': tenLines, 'src/lib/b.ts': tenLines }, (root) => {
    const lcov = parseLcov(
      [record('src/lib/a.ts', { LF: 10, LH: 10, BRF: 1, BRH: 1, FNF: 1, FNH: 1 }), record('src/lib/b.ts', { LF: 10, LH: 10, BRF: 1, BRH: 1, FNF: 1, FNH: 0 })].join('\n'),
      root,
    )
    const result = evaluateCoverage({ config: config({ exigirTodosCarregados: true }), lcovRecords: lcov, webRoot: root })

    assert.deepEqual(result.violations, ['src/lib/**: src/lib/b.ts sem nenhuma função executada (exigirTodosCarregados)'])
  })
})

test('AC3: piso por arquivo fica pendente até carregar (aPartirDe) e é exigido depois', () => {
  withTree({ 'src/lib/a.ts': tenLines, 'src/lib/motor.ts': tenLines }, (root) => {
    const motorFloor = { 'src/lib/motor.ts': { linhas: 95, branches: 90, funcoes: 100, aPartirDe: 'onda-2' } }
    const onlyA = record('src/lib/a.ts', { LF: 10, LH: 10, BRF: 1, BRH: 1, FNF: 1, FNH: 1 })
    const lenient = config({ linhasEscopoInteiro: 0 }, motorFloor)

    const pending = evaluateCoverage({ config: lenient, lcovRecords: parseLcov(onlyA, root), webRoot: root })
    assert.equal(pending.ok, true)
    assert.equal(pending.files[0].pending, true)

    const loadedLow = [onlyA, record('src/lib/motor.ts', { LF: 10, LH: 10, BRF: 10, BRH: 9, FNF: 2, FNH: 1 })].join('\n')
    const enforced = evaluateCoverage({ config: lenient, lcovRecords: parseLcov(loadedLow, root), webRoot: root })
    assert.deepEqual(enforced.violations, ['src/lib/motor.ts: funcoes 50.00% abaixo do piso 100%'])

    const required = config({ linhasEscopoInteiro: 0 }, { 'src/lib/motor.ts': { linhas: 95, branches: 90, funcoes: 100 } })
    const missing = evaluateCoverage({ config: required, lcovRecords: parseLcov(onlyA, root), webRoot: root })
    assert.deepEqual(missing.violations, ['src/lib/motor.ts: arquivo com piso próprio não carregado por nenhum teste'])
  })
})

test('AC3: configuração inválida é recusada', () => {
  assert.throws(() => validateCoverageFloorConfig({ ...config(), schema: 2 }), /schema deve ser 1/)
  assert.throws(() => validateCoverageFloorConfig({ ...config(), escopos: {} }), /escopos deve ter ao menos um escopo/)
  assert.throws(() => validateCoverageFloorConfig(config({ linhasEscopoInteiro: 101 })), /linhasEscopoInteiro/)
  assert.throws(
    () => validateCoverageFloorConfig(config({ excluir: [{ glob: 'src/lib/x.ts', motivo: ' ' }] })),
    /excluir\[0\]\.motivo obrigatório/,
  )
  assert.throws(() => validateCoverageFloorConfig({ ...config(), historico: [] }), /historico/)
})

test('AC3: catraca do historico — valor só cai com motivoBaixa e o atual é igual à última entrada', () => {
  const base = config()
  assert.deepEqual(checkCoverageFloorHistory(base), [])

  const lowered = config({ linhasEscopoInteiro: 70 })
  const loweredHistory = { ...lowered, historico: [...base.historico, { ...lowered.historico[0], data: '2026-12-03' }] }
  assert.deepEqual(checkCoverageFloorHistory(loweredHistory), [
    'historico[1]: src/lib/** linhasEscopoInteiro caiu de 80 sem motivoBaixa',
  ])

  const justified = {
    ...loweredHistory,
    historico: [base.historico[0], { ...loweredHistory.historico[1], motivoBaixa: 'remoção de código coberto' }],
  }
  assert.deepEqual(checkCoverageFloorHistory(justified), [])

  const drifted = { ...base, escopos: config({ branches: 60 }).escopos }
  assert.deepEqual(checkCoverageFloorHistory(drifted), [
    'valores atuais de escopos diferem da última entrada de historico',
  ])
})

test('AC3: tests/coverage-floor.json é válido, com os valores do @qa e historico consistente', () => {
  const real = JSON.parse(readFileSync(resolve(webRoot, 'tests/coverage-floor.json'), 'utf8'))

  validateCoverageFloorConfig(real)
  assert.deepEqual(checkCoverageFloorHistory(real), [])
  assert.equal(real.lcov, 'coverage/lcov.info')
  assert.deepEqual(
    Object.fromEntries(
      Object.entries(real.escopos as Record<string, Metrics>).map(([scope, rule]) => [
        scope,
        [rule.linhasEscopoInteiro, rule.branches, rule.funcoes],
      ]),
    ),
    // Piso final fixado pelo @qa no *qa-gate da ITER-004 (historico, fase "final").
    { 'src/lib/**': [90, 90, 92], 'src/app/api/**': [91, 78, 93] },
  )
})

test('AC3: o verificador sai com código != 0 abaixo do piso e com lcov ausente', () => {
  const scratch = mkdtempSync(join(tmpdir(), 'coverage-floor-cli-'))
  try {
    const lcovPath = join(scratch, 'lcov.info')
    // Só um arquivo de src/lib carregado: o escopo inteiro fica muito abaixo do piso versionado.
    writeFileSync(lcovPath, record('src/lib/aki-grading.ts', { LF: 92, LH: 92, BRF: 1, BRH: 1, FNF: 1, FNH: 1 }))
    const summaryPath = join(scratch, 'summary.md')
    const cli = (args: string[]) =>
      spawnSync(process.execPath, ['scripts/check-coverage-floor.mjs', ...args, '--summary', summaryPath], {
        cwd: webRoot,
        encoding: 'utf8',
      })

    const below = cli(['--lcov', lcovPath])
    assert.equal(below.status, 1)
    assert.match(below.stdout, /src\/lib\/\*\*: linhasEscopoInteiro .* abaixo do piso \d+%/)
    assert.match(readFileSync(summaryPath, 'utf8'), /Piso de cobertura: FALHOU/)

    const missing = cli(['--lcov', join(scratch, 'nao-existe.info')])
    assert.equal(missing.status, 1)
    assert.match(missing.stderr, /lcov não encontrado/)

    const badConfigPath = join(scratch, 'floor.json')
    writeFileSync(badConfigPath, JSON.stringify({ ...config(), schema: 9 }))
    const invalid = cli(['--config', badConfigPath, '--lcov', lcovPath])
    assert.equal(invalid.status, 1)
    assert.match(invalid.stderr, /configuração de piso inválida/)
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }
})
