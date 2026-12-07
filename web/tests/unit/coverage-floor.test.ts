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
    // Piso final subido pelo @qa na REL-FIX-014 (catraca da §3.5; historico, fase "final").
    { 'src/lib/**': [93, 92, 92], 'src/app/api/**': [91, 84, 94] },
  )
})

// REL-FIX-013 (B-44): registros repetidos do mesmo arquivo no lcov (uma instância
// do módulo por import com query string) são juntados por regra fixa, sem depender
// da ordem: linhas pela união de DA; funções e, à parte, ramos pelo par do registro
// de maior H (empate: maior F); FN, FNDA e BRDA não são lidos.
type Totals = { LF: number; LH: number; BRF?: number; BRH?: number; FNF?: number; FNH?: number }

function detailedRecord(file: string, counts: Totals & { da?: Array<[number, number]>; detail?: string[] }) {
  return [
    `SF:${file}`,
    ...(counts.detail ?? []),
    `FNF:${counts.FNF ?? 0}`,
    `FNH:${counts.FNH ?? 0}`,
    `BRF:${counts.BRF ?? 0}`,
    `BRH:${counts.BRH ?? 0}`,
    ...(counts.da ?? []).map(([line, hits]) => `DA:${line},${hits}`),
    `LF:${counts.LF}`,
    `LH:${counts.LH}`,
    'end_of_record',
  ].join('\n')
}

/** Linhas DA de 1 a `total`, com acerto 1 nas `executed` e 0 nas demais. */
function da(total: number, executed: number[]): Array<[number, number]> {
  return Array.from({ length: total }, (_, index): [number, number] => [index + 1, executed.includes(index + 1) ? 1 : 0])
}

function permutations<T>(items: T[]): T[][] {
  if (items.length <= 1) return [items]
  return items.flatMap((item, index) =>
    permutations([...items.slice(0, index), ...items.slice(index + 1)]).map((rest) => [item, ...rest]),
  )
}

test('REL-FIX-013 AC1: linhas de registros repetidos são a união de DA (executada se acerto > 0 em algum)', () => {
  withTree({ 'src/lib/a.ts': 'x\n'.repeat(5) }, (root) => {
    const lcov = [
      detailedRecord('src/lib/a.ts', { LF: 5, LH: 3, FNF: 2, FNH: 1, BRF: 2, BRH: 1, da: da(5, [1, 2, 3]) }),
      detailedRecord('src/lib/a.ts', { LF: 5, LH: 3, FNF: 2, FNH: 1, BRF: 2, BRH: 1, da: da(5, [3, 4, 5]) }),
    ].join('\n')
    const records = parseLcov(lcov, root)

    assert.equal(records.size, 1)
    assert.deepEqual(records.get('src/lib/a.ts'), { file: 'src/lib/a.ts', LF: 5, LH: 5, BRF: 2, BRH: 1, FNF: 2, FNH: 1 })
    const result = evaluateCoverage({ config: config(), lcovRecords: records, webRoot: root })
    assert.equal(result.scopes[0].measured.linhasEscopoInteiro, 100)

    // Linha com acerto 0 em todos os registros continua não executada.
    const withGap = [
      detailedRecord('src/lib/a.ts', { LF: 5, LH: 2, FNF: 2, FNH: 1, BRF: 2, BRH: 1, da: da(5, [1, 2]) }),
      detailedRecord('src/lib/a.ts', { LF: 5, LH: 3, FNF: 2, FNH: 1, BRF: 2, BRH: 1, da: da(5, [2, 3, 4]) }),
    ].join('\n')
    const gapRecords = parseLcov(withGap, root)
    assert.deepEqual(gapRecords.get('src/lib/a.ts'), { file: 'src/lib/a.ts', LF: 5, LH: 4, BRF: 2, BRH: 1, FNF: 2, FNH: 1 })
    const gapResult = evaluateCoverage({ config: config(), lcovRecords: gapRecords, webRoot: root })
    assert.equal(gapResult.scopes[0].measured.linhasEscopoInteiro, 80)
  })
})

test('REL-FIX-013 AC2: o registro juntado não depende da ordem dos registros nem das linhas DA', () => {
  withTree({ 'src/lib/a.ts': 'x\n'.repeat(6) }, (root) => {
    // Funções: maior FNH empatado (4) entre o 1º e o 2º; vence o de maior FNF (o 2º).
    // Ramos: maior BRH empatado (3) entre o 2º e o 3º; vence o de maior BRF (o 3º).
    const three = [
      { LF: 6, LH: 2, FNF: 6, FNH: 4, BRF: 4, BRH: 2, da: da(6, [1, 2]) },
      { LF: 6, LH: 1, FNF: 8, FNH: 4, BRF: 5, BRH: 3, da: da(6, [3]) },
      { LF: 6, LH: 2, FNF: 3, FNH: 3, BRF: 9, BRH: 3, da: da(6, [2, 4]) },
    ]
    const expectedThree = { file: 'src/lib/a.ts', LF: 6, LH: 4, BRF: 9, BRH: 3, FNF: 8, FNH: 4 }
    const orders = permutations(three)
    assert.equal(orders.length, 6)
    const measuredOf = (records: ReturnType<typeof parseLcov>) =>
      evaluateCoverage({ config: config(), lcovRecords: records, webRoot: root }).scopes[0].measured
    const reference = measuredOf(parseLcov(three.map((counts) => detailedRecord('src/lib/a.ts', counts)).join('\n'), root))
    for (const order of orders) {
      const records = parseLcov(order.map((counts) => detailedRecord('src/lib/a.ts', counts)).join('\n'), root)
      assert.deepEqual(records.get('src/lib/a.ts'), expectedThree)
      assert.deepEqual(measuredOf(records), reference)
    }

    // Linhas DA embaralhadas dentro de um registro dão o mesmo resultado.
    const shuffled = [three[0], { ...three[1], da: [...three[1].da].reverse() }, { ...three[2], da: [3, 0, 5, 1, 4, 2].map((i) => three[2].da[i]) }]
    const shuffledRecords = parseLcov(shuffled.map((counts) => detailedRecord('src/lib/a.ts', counts)).join('\n'), root)
    assert.deepEqual(shuffledRecords.get('src/lib/a.ts'), expectedThree)
    assert.deepEqual(measuredOf(shuffledRecords), reference)

    // Maior FNH (2º) e maior BRH (3º) em registros diferentes, nenhum o primeiro nem o último.
    const four = [
      { LF: 6, LH: 1, FNF: 4, FNH: 2, BRF: 4, BRH: 2, da: da(6, [1]) },
      { LF: 6, LH: 1, FNF: 10, FNH: 7, BRF: 6, BRH: 3, da: da(6, [2]) },
      { LF: 6, LH: 1, FNF: 5, FNH: 3, BRF: 12, BRH: 8, da: da(6, [3]) },
      { LF: 6, LH: 1, FNF: 3, FNH: 1, BRF: 2, BRH: 1, da: da(6, [1]) },
    ]
    const expectedFour = { file: 'src/lib/a.ts', LF: 6, LH: 3, BRF: 12, BRH: 8, FNF: 10, FNH: 7 }
    const fourOrders = permutations(four)
    assert.equal(fourOrders.length, 24)
    for (const order of fourOrders) {
      const records = parseLcov(order.map((counts) => detailedRecord('src/lib/a.ts', counts)).join('\n'), root)
      assert.deepEqual(records.get('src/lib/a.ts'), expectedFour)
    }
  })
})

test('REL-FIX-013 AC3: funções e ramos pelo par de maior H (empate: maior F), escolhidos à parte', () => {
  const parseBoth = (a: string, b: string) => [parseLcov(`${a}\n${b}`, webRoot), parseLcov(`${b}\n${a}`, webRoot)]

  // (a) maior FNH, não a maior porcentagem; ramos vêm de outro registro.
  const a1 = detailedRecord('src/lib/a.ts', { LF: 2, LH: 1, FNF: 10, FNH: 5, BRF: 4, BRH: 1, da: da(2, [1]) })
  const a2 = detailedRecord('src/lib/a.ts', { LF: 2, LH: 1, FNF: 2, FNH: 2, BRF: 8, BRH: 6, da: da(2, [1]) })
  for (const records of parseBoth(a1, a2)) {
    assert.deepEqual(records.get('src/lib/a.ts'), { file: 'src/lib/a.ts', LF: 2, LH: 1, BRF: 8, BRH: 6, FNF: 10, FNH: 5 })
  }

  // (b) empate em H: vence o maior F, nas duas ordens; o mesmo para ramos.
  const b1 = detailedRecord('src/lib/a.ts', { LF: 2, LH: 1, FNF: 8, FNH: 4, BRF: 6, BRH: 4, da: da(2, [1]) })
  const b2 = detailedRecord('src/lib/a.ts', { LF: 2, LH: 1, FNF: 6, FNH: 4, BRF: 8, BRH: 4, da: da(2, [1]) })
  for (const records of parseBoth(b1, b2)) {
    assert.deepEqual(records.get('src/lib/a.ts'), { file: 'src/lib/a.ts', LF: 2, LH: 1, BRF: 8, BRH: 4, FNF: 8, FNH: 4 })
  }

  // (c) FN, FNDA e BRDA contraditórios com os totais não mudam o resultado.
  const c1 = detailedRecord('src/lib/a.ts', {
    LF: 2, LH: 1, FNF: 10, FNH: 5, BRF: 4, BRH: 1, da: da(2, [1]),
    detail: ['FN:1,anonymous_1', 'FN:2,anonymous_2', 'FNDA:9,anonymous_1', 'FNDA:9,anonymous_2', 'BRDA:1,0,0,1', 'BRDA:1,0,1,1', 'BRDA:2,3,0,5'],
  })
  const c2 = detailedRecord('src/lib/a.ts', {
    LF: 2, LH: 1, FNF: 2, FNH: 2, BRF: 8, BRH: 6, da: da(2, [1]),
    detail: ['FN:2,anonymous_1', 'FNDA:0,anonymous_1', 'FN:1,anonymous_7', 'FNDA:3,anonymous_7', 'BRDA:1,2,0,0', 'BRDA:1,2,1,-', 'BRDA:2,0,0,0'],
  })
  for (const records of parseBoth(c1, c2)) {
    assert.deepEqual(records.get('src/lib/a.ts'), { file: 'src/lib/a.ts', LF: 2, LH: 1, BRF: 8, BRH: 6, FNF: 10, FNH: 5 })
  }
})

test('REL-FIX-013 AC5: registro único mede pelos totais, mesmo com DA que discorda deles', () => {
  const single = detailedRecord('src/lib/a.ts', { LF: 4, LH: 2, FNF: 3, FNH: 1, BRF: 2, BRH: 1, da: da(4, [1, 2, 3]) })
  assert.deepEqual(parseLcov(single, webRoot).get('src/lib/a.ts'), { file: 'src/lib/a.ts', LF: 4, LH: 2, BRF: 2, BRH: 1, FNF: 3, FNH: 1 })

  // Registro único sem DA, ou com número de DA diferente de LF, não é recusado.
  const withoutDa = record('src/lib/a.ts', { LF: 10, LH: 9 })
  assert.equal(parseLcov(withoutDa, webRoot).get('src/lib/a.ts')?.LH, 9)
  const incoherent = detailedRecord('src/lib/a.ts', { LF: 7, LH: 2, da: da(4, [1, 2]) })
  assert.equal(parseLcov(incoherent, webRoot).get('src/lib/a.ts')?.LF, 7)
})

test('REL-FIX-013 AC8: registro repetido com DA incoerente com LF é recusado; DA diferentes entre registros não', () => {
  const absolute = join(webRoot, 'src/lib/a.ts')
  const withDa = detailedRecord(absolute, { LF: 3, LH: 1, da: da(3, [1]) })
  const withoutDa = record(absolute, { LF: 3, LH: 2 })
  for (const lcov of [`${withDa}\n${withoutDa}`, `${withoutDa}\n${withDa}`]) {
    assert.throws(
      () => parseLcov(lcov, webRoot),
      (error: unknown) =>
        error instanceof Error && error.message.includes('src/lib/a.ts') && !error.message.includes(webRoot),
    )
  }

  // Conjuntos de DA diferentes, cada um coerente com o próprio LF: une por número de linha.
  const first = detailedRecord('src/lib/a.ts', { LF: 3, LH: 1, da: [[1, 1], [2, 0], [3, 0]] })
  const second = detailedRecord('src/lib/a.ts', { LF: 4, LH: 1, da: [[2, 0], [3, 0], [4, 0], [5, 2]] })
  const united = parseLcov(`${first}\n${second}`, webRoot).get('src/lib/a.ts')
  assert.equal(united?.LF, 5)
  assert.equal(united?.LH, 2)
})

// Depois do gate (achados TEST-RF13-01 e TEST-RF13-02).
test('REL-FIX-013: H e F são comparados como número, não como texto ("10" contra "9")', () => {
  const parseBoth = (a: string, b: string) => [parseLcov(`${a}\n${b}`, webRoot), parseLcov(`${b}\n${a}`, webRoot)]

  // Maior H com dois dígitos: como texto, "9" venceria "10".
  const a1 = detailedRecord('src/lib/a.ts', { LF: 2, LH: 1, FNF: 20, FNH: 9, BRF: 100, BRH: 9, da: da(2, [1]) })
  const a2 = detailedRecord('src/lib/a.ts', { LF: 2, LH: 1, FNF: 30, FNH: 10, BRF: 12, BRH: 10, da: da(2, [1]) })
  for (const records of parseBoth(a1, a2)) {
    assert.deepEqual(records.get('src/lib/a.ts'), { file: 'src/lib/a.ts', LF: 2, LH: 1, BRF: 12, BRH: 10, FNF: 30, FNH: 10 })
  }

  // Empate em H, desempate por F com dois dígitos: como texto, "9" venceria "10".
  const b1 = detailedRecord('src/lib/a.ts', { LF: 2, LH: 1, FNF: 9, FNH: 5, BRF: 10, BRH: 5, da: da(2, [1]) })
  const b2 = detailedRecord('src/lib/a.ts', { LF: 2, LH: 1, FNF: 10, FNH: 5, BRF: 9, BRH: 5, da: da(2, [1]) })
  for (const records of parseBoth(b1, b2)) {
    assert.deepEqual(records.get('src/lib/a.ts'), { file: 'src/lib/a.ts', LF: 2, LH: 1, BRF: 10, BRH: 5, FNF: 10, FNH: 5 })
  }
})

test('REL-FIX-013: registro repetido com menos ou com mais linhas DA do que o LF também é recusado', () => {
  const coherent = detailedRecord('src/lib/a.ts', { LF: 3, LH: 1, da: da(3, [1]) })
  const fewer = detailedRecord('src/lib/a.ts', { LF: 3, LH: 1, da: da(2, [1]) })
  const more = detailedRecord('src/lib/a.ts', { LF: 3, LH: 1, da: da(4, [1]) })
  for (const odd of [fewer, more]) {
    for (const lcov of [`${coherent}\n${odd}`, `${odd}\n${coherent}`]) {
      assert.throws(() => parseLcov(lcov, webRoot), /src\/lib\/a\.ts tem registros repetidos/)
    }
  }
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

// REL-FIX-020 (B-48): a mensagem de violação mostra a medida com duas casas e,
// quando duas casas empatariam com o piso, com as casas necessárias (até 12;
// depois, o número exato) para ficar estritamente abaixo dele. O veredito, a
// tabela do resumo e o texto da frase não mudam.
type LineCounts = { LF: number; LH: number; BRF?: number; BRH?: number }

/** Escopo `src/lib/**` com um arquivo só (`src/lib/a.ts`) e só o piso de linhas. */
function evaluateScope(counts: LineCounts, floors: Partial<Metrics>) {
  let result: ReturnType<typeof evaluateCoverage> | undefined
  const floorConfig = config({ linhasEscopoInteiro: 0, branches: null, funcoes: null, ...floors })
  withTree({ 'src/lib/a.ts': tenLines }, (root) => {
    result = evaluateCoverage({ config: floorConfig, lcovRecords: parseLcov(record('src/lib/a.ts', counts), root), webRoot: root })
  })
  assert.ok(result)
  return { result, report: formatCoverageReport(result, floorConfig) }
}

/** Piso próprio de `src/lib/motor.ts` (linhas), com o escopo sem violação. */
function evaluateFile(counts: LineCounts, linhas: number) {
  let result: ReturnType<typeof evaluateCoverage> | undefined
  const floorConfig = config(
    { linhasEscopoInteiro: 0, branches: null, funcoes: null },
    { 'src/lib/motor.ts': { linhas, branches: null, funcoes: null } },
  )
  withTree({ 'src/lib/motor.ts': tenLines }, (root) => {
    result = evaluateCoverage({ config: floorConfig, lcovRecords: parseLcov(record('src/lib/motor.ts', counts), root), webRoot: root })
  })
  assert.ok(result)
  return { result, report: formatCoverageReport(result, floorConfig) }
}

test('REL-FIX-020 AC1: medida a menos de 0,005 abaixo do piso mostra valor menor que o piso (escopo)', () => {
  const { result } = evaluateScope({ LF: 100000, LH: 92996 }, { linhasEscopoInteiro: 93 })
  assert.equal(result.ok, false)
  assert.deepEqual(result.violations, ['src/lib/**: linhasEscopoInteiro 92.996% abaixo do piso 93%'])
})

test('REL-FIX-020 AC2: várias casas quando preciso, com o piso certo de cada métrica', () => {
  const { result } = evaluateScope(
    { LF: 1000000000, LH: 929999996, BRF: 10, BRH: 4 },
    { linhasEscopoInteiro: 93, branches: 50 },
  )
  assert.deepEqual(result.violations, [
    'src/lib/**: linhasEscopoInteiro 92.9999996% abaixo do piso 93%',
    'src/lib/**: branches 40.00% abaixo do piso 50%',
  ])
})

test('REL-FIX-020 AC3: piso 100', () => {
  const { result } = evaluateScope({ LF: 100000, LH: 99996 }, { linhasEscopoInteiro: 100 })
  assert.equal(result.ok, false)
  assert.deepEqual(result.violations, ['src/lib/**: linhasEscopoInteiro 99.996% abaixo do piso 100%'])
})

test('REL-FIX-020 AC4: piso por arquivo, inclusive piso não inteiro', () => {
  assert.deepEqual(evaluateFile({ LF: 1000000000, LH: 929999996 }, 93).result.violations, [
    'src/lib/motor.ts: linhas 92.9999996% abaixo do piso 93%',
  ])
  assert.deepEqual(evaluateFile({ LF: 1000000, LH: 924996 }, 92.5).result.violations, [
    'src/lib/motor.ts: linhas 92.4996% abaixo do piso 92.5%',
  ])
  assert.deepEqual(evaluateFile({ LF: 1000000000, LH: 924999996 }, 92.5).result.violations, [
    'src/lib/motor.ts: linhas 92.4999996% abaixo do piso 92.5%',
  ])
})

test('REL-FIX-020 AC5: casos em que duas casas bastam ficam como hoje', () => {
  assert.deepEqual(evaluateScope({ LF: 10000000, LH: 9299490 }, { linhasEscopoInteiro: 93 }).result.violations, [
    'src/lib/**: linhasEscopoInteiro 92.99% abaixo do piso 93%',
  ])
  assert.deepEqual(evaluateScope({ LF: 10, LH: 7 }, { linhasEscopoInteiro: 80 }).result.violations, [
    'src/lib/**: linhasEscopoInteiro 70.00% abaixo do piso 80%',
  ])
  assert.deepEqual(evaluateScope({ LF: 100, LH: 0 }, { linhasEscopoInteiro: 93 }).result.violations, [
    'src/lib/**: linhasEscopoInteiro 0.00% abaixo do piso 93%',
  ])
  assert.deepEqual(evaluateScope({ LF: 10, LH: 10 }, { linhasEscopoInteiro: 0, branches: 50 }).result.violations, [
    'src/lib/**: branches n/a abaixo do piso 50%',
  ])
})

test('REL-FIX-020 AC6: o veredito continua sobre o número sem arredondar', () => {
  const failing: Array<[LineCounts, number]> = [
    [{ LF: 100000, LH: 92996 }, 93],
    [{ LF: 1000000000, LH: 929999996 }, 93],
    [{ LF: 100000, LH: 92995 }, 93],
    [{ LF: 10000000, LH: 9299490 }, 93],
    [{ LF: 100, LH: 0 }, 93],
    [{ LF: 100000, LH: 99996 }, 100],
  ]
  for (const [counts, floor] of failing) {
    const { result } = evaluateScope(counts, { linhasEscopoInteiro: floor })
    assert.equal(result.ok, false, `${counts.LH}/${counts.LF} contra ${floor}`)
    assert.equal(result.violations.length, 1)
  }
  const passing: Array<[LineCounts, number]> = [
    [{ LF: 100000, LH: 93004 }, 93],
    [{ LF: 100, LH: 93 }, 93],
    [{ LF: 100, LH: 100 }, 100],
  ]
  for (const [counts, floor] of passing) {
    const { result } = evaluateScope(counts, { linhasEscopoInteiro: floor })
    assert.equal(result.ok, true, `${counts.LH}/${counts.LF} contra ${floor}`)
    assert.deepEqual(result.violations, [])
  }
})

test('REL-FIX-020 AC7: código de saída e mensagem pelo CLI, com escopo de um arquivo real', () => {
  const scratch = mkdtempSync(join(tmpdir(), 'coverage-floor-cli-'))
  try {
    const floors = { linhasEscopoInteiro: 93, branches: null, funcoes: null }
    const configPath = join(scratch, 'floor.json')
    writeFileSync(
      configPath,
      JSON.stringify({
        schema: 1,
        fase: 'provisorio',
        lcov: 'x',
        escopos: { 'src/lib/aki-grading.ts': { ...floors, excluir: [] } },
        porArquivo: {},
        historico: [
          {
            data: '2026-12-07',
            story: 'REL-FIX-020',
            por: '@dev',
            fase: 'provisorio',
            motivo: 'sintético',
            valores: { 'src/lib/aki-grading.ts': floors },
          },
        ],
      }),
    )
    const lcovPath = join(scratch, 'lcov.info')
    const summaryPath = join(scratch, 'summary.md')
    const cli = (hit: number) => {
      writeFileSync(lcovPath, record('src/lib/aki-grading.ts', { LF: 100000, LH: hit }))
      return spawnSync(
        process.execPath,
        ['scripts/check-coverage-floor.mjs', '--config', configPath, '--lcov', lcovPath, '--summary', summaryPath],
        { cwd: webRoot, encoding: 'utf8' },
      )
    }

    const below = cli(92996)
    assert.equal(below.status, 1, below.stderr)
    assert.ok(
      below.stdout.split('\n').includes('- src/lib/aki-grading.ts: linhasEscopoInteiro 92.996% abaixo do piso 93%'),
      below.stdout,
    )

    const above = cli(93004)
    assert.equal(above.status, 0, above.stderr)
    assert.ok(above.stdout.includes('**Piso de cobertura: OK.**'), above.stdout)
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }
})

test('REL-FIX-020 AC8: a tabela do resumo continua com duas casas', () => {
  const failing = evaluateScope({ LF: 100000, LH: 92996 }, { linhasEscopoInteiro: 93 }).report.split('\n')
  assert.ok(failing.includes('| `src/lib/**` | 1/1 | 93.00% | 93% | n/a | só relatório | n/a | só relatório |'), failing.join('\n'))
  assert.ok(failing.includes('| `src/**` (total, só relatório) | 1/1 | 93.00% | só relatório | | | | |'), failing.join('\n'))
  assert.ok(failing.includes('- src/lib/**: linhasEscopoInteiro 92.996% abaixo do piso 93%'), failing.join('\n'))

  const passing = evaluateScope({ LF: 100000, LH: 99996 }, { linhasEscopoInteiro: 99 }).report.split('\n')
  assert.ok(passing.includes('| `src/lib/**` | 1/1 | 100.00% | 99% | n/a | só relatório | n/a | só relatório |'), passing.join('\n'))
  assert.ok(passing.includes('**Piso de cobertura: OK.**'), passing.join('\n'))

  // Tabela dos arquivos com piso próprio (mutação achada pelo @dev: função nova na coluna do arquivo).
  const file = evaluateFile({ LF: 1000000000, LH: 929999996 }, 93).report.split('\n')
  assert.ok(file.includes('| `src/lib/motor.ts` | 93.00% | 93% | n/a | só relatório | n/a | só relatório | exigido |'), file.join('\n'))
  assert.ok(file.includes('- src/lib/motor.ts: linhas 92.9999996% abaixo do piso 93%'), file.join('\n'))
})

test('REL-FIX-020 AC12: casas extras arredondadas ao mais próximo, nem truncadas nem para cima', () => {
  const cases: Array<[number, number, string]> = [
    [100000, 92995, '92.995%'],
    [10000000, 9299640, '92.996%'],
    [10000000, 9299660, '92.997%'],
    [10000000, 9299960, '92.9996%'],
  ]
  for (const [LF, LH, shown] of cases) {
    assert.deepEqual(evaluateScope({ LF, LH }, { linhasEscopoInteiro: 93 }).result.violations, [
      `src/lib/**: linhasEscopoInteiro ${shown} abaixo do piso 93%`,
    ])
  }
})

test('REL-FIX-020 AC13: limite de 12 casas e número exato depois dele', () => {
  assert.deepEqual(
    evaluateScope({ LF: 100000000000000, LH: 92999999999999 }, { linhasEscopoInteiro: 93 }).result.violations,
    ['src/lib/**: linhasEscopoInteiro 92.999999999999% abaixo do piso 93%'],
  )
  assert.deepEqual(
    evaluateScope({ LF: 1000000000000000, LH: 929999999999999 }, { linhasEscopoInteiro: 93 }).result.violations,
    ['src/lib/**: linhasEscopoInteiro 92.9999999999999% abaixo do piso 93%'],
  )
  // 29/50 é 58% exatos; (29/50)*100 é 57.99999999999999 no double, mas o veredito
  // é exato desde a REL-FIX-024 (B-61): medida exatamente no piso passa.
  const artefact = evaluateScope({ LF: 50, LH: 29 }, { linhasEscopoInteiro: 58 }).result
  assert.equal(artefact.ok, true)
  assert.deepEqual(artefact.violations, [])
})

// Achado do @dev na rodada de mutações: os limites de 13 a 20 casas, declarados
// equivalentes na story, mudam a saída quando a medida tem 14 casas significativas
// depois de 12 casas empatarem com o piso. A D2 manda o número exato (String).
test('REL-FIX-020 AC13: depois de 12 casas sai o número exato, não 13 casas', () => {
  assert.deepEqual(
    evaluateScope({ LF: 2000000000000000, LH: 1859999999999997 }, { linhasEscopoInteiro: 93 }).result.violations,
    ['src/lib/**: linhasEscopoInteiro 92.99999999999984% abaixo do piso 93%'],
  )
})

// REL-FIX-024 (B-61): o veredito é exato. Reprova se e só se hit * 100 < piso * found
// em BigInt, com o piso lido como escrito (String(floor)); medida exatamente no piso
// passa. Contagem fora do inteiro seguro, ou tão grande que o double da medida não
// fica abaixo do piso quando o exato fica, é recusada com erro de texto fixo.
type FullCounts = { LF: number; LH: number; BRF?: number; BRH?: number; FNF?: number; FNH?: number }
type FileFloors = { linhas: number | null; branches: number | null; funcoes: number | null }

/** Registro lcov escrito à mão, com as contagens em texto (aceita números fora do inteiro seguro). */
function rawRecord(file: string, fields: Record<string, string>) {
  return [`SF:${file}`, ...Object.entries(fields).map(([key, value]) => `${key}:${value}`), 'end_of_record'].join('\n')
}

/** Escopo `src/lib/**` (pisos `null` salvo `floors`) e pisos próprios opcionais; a árvore tem só `files`. */
function evaluateLcovText(lcov: string, files: string[], floors: Partial<Metrics>, porArquivo: Record<string, FileFloors> = {}) {
  let result: ReturnType<typeof evaluateCoverage> | undefined
  const floorConfig = config({ linhasEscopoInteiro: 0, branches: null, funcoes: null, ...floors }, porArquivo)
  withTree(Object.fromEntries(files.map((file) => [file, tenLines])), (root) => {
    result = evaluateCoverage({ config: floorConfig, lcovRecords: parseLcov(lcov, root), webRoot: root })
  })
  assert.ok(result)
  return { result, report: formatCoverageReport(result, floorConfig) }
}

/** Um arquivo com as contagens dadas (inclusive funções). */
function evaluateCounts(file: string, counts: FullCounts, floors: Partial<Metrics>, porArquivo: Record<string, FileFloors> = {}) {
  return evaluateLcovText(record(file, counts), [file], floors, porArquivo)
}

const noFileFloor: FileFloors = { linhas: null, branches: null, funcoes: null }

test('REL-FIX-024 AC1: medida exatamente no piso passa (escopo, linhas)', () => {
  const cases: Array<[number, number, number]> = [
    [29, 50, 58],
    [57, 100, 57],
    [58, 100, 58],
    [58, 200, 29],
  ]
  for (const [LH, LF, floor] of cases) {
    const { result } = evaluateScope({ LF, LH }, { linhasEscopoInteiro: floor })
    assert.equal(result.ok, true, `${LH}/${LF} contra ${floor}: ${result.violations.join('; ')}`)
    assert.deepEqual(result.violations, [])
  }
})

test('REL-FIX-024 AC2: exatamente no piso passa em branches, funções e no piso por arquivo', () => {
  const atFloor = (outcome: { result: ReturnType<typeof evaluateCoverage> }, label: string) => {
    assert.equal(outcome.result.ok, true, `${label}: ${outcome.result.violations.join('; ')}`)
    assert.deepEqual(outcome.result.violations, [])
  }
  atFloor(evaluateCounts('src/lib/a.ts', { LF: 10, LH: 10, BRF: 50, BRH: 29 }, { branches: 58 }), 'escopo branches')
  atFloor(evaluateCounts('src/lib/a.ts', { LF: 10, LH: 10, FNF: 50, FNH: 29 }, { funcoes: 58 }), 'escopo funcoes')
  atFloor(
    evaluateCounts('src/lib/motor.ts', { LF: 50, LH: 29 }, {}, { 'src/lib/motor.ts': { ...noFileFloor, linhas: 58 } }),
    'arquivo linhas',
  )
  atFloor(
    evaluateCounts('src/lib/motor.ts', { LF: 10, LH: 10, BRF: 50, BRH: 29 }, {}, { 'src/lib/motor.ts': { ...noFileFloor, branches: 58 } }),
    'arquivo branches',
  )
  atFloor(
    evaluateCounts('src/lib/motor.ts', { LF: 10, LH: 10, FNF: 50, FNH: 29 }, {}, { 'src/lib/motor.ts': { ...noFileFloor, funcoes: 58 } }),
    'arquivo funcoes',
  )
})

test('REL-FIX-024 AC3: um acerto abaixo do piso segue reprovando, com a mensagem de hoje', () => {
  assert.deepEqual(evaluateScope({ LF: 50, LH: 28 }, { linhasEscopoInteiro: 58 }).result.violations, [
    'src/lib/**: linhasEscopoInteiro 56.00% abaixo do piso 58%',
  ])
  assert.deepEqual(evaluateScope({ LF: 100, LH: 56 }, { linhasEscopoInteiro: 57 }).result.violations, [
    'src/lib/**: linhasEscopoInteiro 56.00% abaixo do piso 57%',
  ])
  assert.deepEqual(evaluateScope({ LF: 100, LH: 57 }, { linhasEscopoInteiro: 58 }).result.violations, [
    'src/lib/**: linhasEscopoInteiro 57.00% abaixo do piso 58%',
  ])
  assert.deepEqual(evaluateScope({ LF: 200, LH: 57 }, { linhasEscopoInteiro: 29 }).result.violations, [
    'src/lib/**: linhasEscopoInteiro 28.50% abaixo do piso 29%',
  ])
  assert.deepEqual(evaluateScope({ LF: 40, LH: 22 }, { linhasEscopoInteiro: 57.5 }).result.violations, [
    'src/lib/**: linhasEscopoInteiro 55.00% abaixo do piso 57.5%',
  ])
})

test('REL-FIX-024 AC4: propriedade com pisos inteiros — no piso passa, um acerto abaixo reprova', () => {
  let atFloorPairs = 0
  let belowPairs = 0
  withTree({ 'src/lib/a.ts': tenLines }, (root) => {
    const run = (LH: number, LF: number, floor: number) =>
      evaluateCoverage({
        config: config({ linhasEscopoInteiro: floor, branches: null, funcoes: null }),
        lcovRecords: parseLcov(record('src/lib/a.ts', { LF, LH }), root),
        webRoot: root,
      })
    for (let floor = 0; floor <= 100; floor += 1) {
      for (let found = 1; found <= 400; found += 1) {
        if ((floor * found) % 100 !== 0) continue
        const hit = (floor * found) / 100
        const atFloor = run(hit, found, floor)
        atFloorPairs += 1
        assert.equal(atFloor.ok, true, `${hit}/${found} contra ${floor}: ${atFloor.violations.join('; ')}`)
        assert.deepEqual(atFloor.violations, [])
        if (hit < 1) continue
        const below = run(hit - 1, found, floor)
        belowPairs += 1
        assert.equal(below.ok, false, `${hit - 1}/${found} contra ${floor}`)
        assert.equal(below.violations.length, 1)
        const shown = /^src\/lib\/\*\*: linhasEscopoInteiro (\S+)% abaixo do piso \S+%$/.exec(below.violations[0])
        assert.ok(shown, below.violations[0])
        assert.ok(Number(shown[1]) < floor, below.violations[0])
      }
    }
  })
  assert.equal(atFloorPairs, 2480)
  assert.equal(belowPairs, 2080)
})

test('REL-FIX-024 AC5: piso decimal vale como escrito no JSON', () => {
  const passing: Array<[number, number, number]> = [
    [23, 40, 57.5],
    [1, 1000000, 0.0001],
    [7, 10000000000, 7e-8],
    [1, 1000, 0.1],
    [333, 1000, 33.3],
    [999, 1000, 99.9],
  ]
  for (const [LH, LF, floor] of passing) {
    const { result } = evaluateScope({ LF, LH }, { linhasEscopoInteiro: floor })
    assert.equal(result.ok, true, `${LH}/${LF} contra ${floor}: ${result.violations.join('; ')}`)
    assert.deepEqual(result.violations, [])
  }
  assert.deepEqual(evaluateScope({ LF: 1000000, LH: 0 }, { linhasEscopoInteiro: 0.0001 }).result.violations, [
    'src/lib/**: linhasEscopoInteiro 0.00% abaixo do piso 0.0001%',
  ])
})

test('REL-FIX-024 AC6: denominador zero continua como antes (n/a no escopo, pulado no arquivo)', () => {
  assert.deepEqual(evaluateScope({ LF: 0, LH: 0 }, { linhasEscopoInteiro: 50 }).result.violations, [
    'src/lib/**: linhasEscopoInteiro n/a abaixo do piso 50%',
  ])
  assert.deepEqual(evaluateScope({ LF: 0, LH: 0 }, { linhasEscopoInteiro: 0 }).result.violations, [
    'src/lib/**: linhasEscopoInteiro n/a abaixo do piso 0%',
  ])
  const file = evaluateCounts('src/lib/motor.ts', { LF: 10, LH: 10, BRF: 0, BRH: 0 }, {}, { 'src/lib/motor.ts': { ...noFileFloor, branches: 50 } })
  assert.equal(file.result.ok, true, file.result.violations.join('; '))
  assert.deepEqual(file.result.violations, [])
})

test('REL-FIX-024 AC7: contagem fora do inteiro seguro é recusada com erro de texto fixo', () => {
  const scopeRefusal = 'piso de cobertura: contagem do lcov grande demais para comparar com exatidão (src/lib/**: linhasEscopoInteiro)'
  const fileRefusal = 'piso de cobertura: contagem do lcov grande demais para comparar com exatidão (src/lib/motor.ts: linhas)'
  const refusedWith = (message: string) => (error: unknown) => {
    assert.ok(error instanceof Error)
    assert.equal(error.message, message)
    return true
  }

  // (a) o maior inteiro seguro ainda é comparado.
  const safe = evaluateScope({ LF: 9007199254740991, LH: 9007199254740991 }, { linhasEscopoInteiro: 93 }).result
  assert.equal(safe.ok, true, safe.violations.join('; '))
  assert.deepEqual(safe.violations, [])

  // (b) found acima do inteiro seguro.
  assert.throws(
    () => evaluateLcovText(rawRecord('src/lib/a.ts', { LF: '9007199254740993', LH: '1' }), ['src/lib/a.ts'], { linhasEscopoInteiro: 93 }),
    refusedWith(scopeRefusal),
  )
  // (c) hit com 400 noves (Infinity em Number).
  assert.throws(
    () => evaluateLcovText(rawRecord('src/lib/a.ts', { LF: '10', LH: '9'.repeat(400) }), ['src/lib/a.ts'], { linhasEscopoInteiro: 93 }),
    refusedWith(scopeRefusal),
  )
  // (d) parcelas seguras, soma do escopo fora do inteiro seguro.
  assert.throws(
    () =>
      evaluateLcovText(
        [
          record('src/lib/a.ts', { LF: 5000000000000000, LH: 5000000000000000 }),
          record('src/lib/motor.ts', { LF: 5000000000000000, LH: 5000000000000000 }),
        ].join('\n'),
        ['src/lib/a.ts', 'src/lib/motor.ts'],
        { linhasEscopoInteiro: 93 },
      ),
    refusedWith(scopeRefusal),
  )
  // (e) piso próprio do arquivo, escopo sem piso numérico.
  assert.throws(
    () =>
      evaluateLcovText(rawRecord('src/lib/motor.ts', { LF: '9007199254740993', LH: '1' }), ['src/lib/motor.ts'], { linhasEscopoInteiro: null }, {
        'src/lib/motor.ts': { ...noFileFloor, linhas: 93 },
      }),
    refusedWith(fileRefusal),
  )
})

test('REL-FIX-024 AC8: contagem grande dentro do inteiro seguro', () => {
  const scopeRefusal = 'piso de cobertura: contagem do lcov grande demais para comparar com exatidão (src/lib/**: linhasEscopoInteiro)'
  // (b) exatamente no piso com 1e15 linhas.
  const atFloor = evaluateScope({ LF: 1000000000000000, LH: 930000000000000 }, { linhasEscopoInteiro: 93 }).result
  assert.equal(atFloor.ok, true, atFloor.violations.join('; '))
  assert.deepEqual(atFloor.violations, [])
  // (c) e (d): o exato fica abaixo do piso e o double da medida não; recusa em vez de aprovar
  // ou de escrever "93% abaixo do piso 93%".
  for (const [LF, LH] of [
    [9007199254740991, 8376695306909121],
    [2709939959648985, 2520244162473556],
  ]) {
    assert.throws(
      () => evaluateScope({ LF, LH }, { linhasEscopoInteiro: 93 }),
      (error: unknown) => error instanceof Error && error.message === scopeRefusal,
      `${LH}/${LF}`,
    )
  }
})

test('REL-FIX-024 AC9: CLI aprova medida exatamente no piso e segue reprovando abaixo', () => {
  const scratch = mkdtempSync(join(tmpdir(), 'coverage-floor-cli-'))
  try {
    const configPath = join(scratch, 'floor.json')
    const lcovPath = join(scratch, 'lcov.info')
    const summaryPath = join(scratch, 'summary.md')
    const cli = (LF: number, LH: number, floor: number) => {
      const floors = { linhasEscopoInteiro: floor, branches: null, funcoes: null }
      writeFileSync(
        configPath,
        JSON.stringify({
          schema: 1,
          fase: 'provisorio',
          lcov: 'x',
          escopos: { 'src/lib/aki-grading.ts': { ...floors, excluir: [] } },
          porArquivo: {},
          historico: [
            {
              data: '2026-12-07',
              story: 'REL-FIX-024',
              por: '@dev',
              fase: 'provisorio',
              motivo: 'sintético',
              valores: { 'src/lib/aki-grading.ts': floors },
            },
          ],
        }),
      )
      writeFileSync(lcovPath, record('src/lib/aki-grading.ts', { LF, LH }))
      return spawnSync(
        process.execPath,
        ['scripts/check-coverage-floor.mjs', '--config', configPath, '--lcov', lcovPath, '--summary', summaryPath],
        { cwd: webRoot, encoding: 'utf8' },
      )
    }

    for (const [LF, LH, floor] of [
      [50, 29, 58],
      [100, 57, 57],
    ]) {
      const atFloor = cli(LF, LH, floor)
      assert.equal(atFloor.status, 0, `${LH}/${LF} contra ${floor}: ${atFloor.stdout}${atFloor.stderr}`)
      assert.ok(atFloor.stdout.includes('**Piso de cobertura: OK.**'), atFloor.stdout)
    }

    const below = cli(100000, 92996, 93)
    assert.equal(below.status, 1, below.stderr)
    assert.ok(
      below.stdout.split('\n').includes('- src/lib/aki-grading.ts: linhasEscopoInteiro 92.996% abaixo do piso 93%'),
      below.stdout,
    )
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }
})

test('REL-FIX-024 AC10 (TEST-RF20-01): branches e funções perto do piso, no escopo e no arquivo', () => {
  const branches = evaluateCounts('src/lib/a.ts', { LF: 10, LH: 10, BRF: 100000, BRH: 49996 }, { linhasEscopoInteiro: 93, branches: 50 })
  assert.deepEqual(branches.result.violations, ['src/lib/**: branches 49.996% abaixo do piso 50%'])
  assert.ok(
    branches.report.split('\n').includes('| `src/lib/**` | 1/1 | 100.00% | 93% | 50.00% | 50% | n/a | só relatório |'),
    branches.report,
  )

  const functions = evaluateCounts('src/lib/a.ts', { LF: 10, LH: 10, FNF: 100000, FNH: 93996 }, { linhasEscopoInteiro: 93, funcoes: 94 })
  assert.deepEqual(functions.result.violations, ['src/lib/**: funcoes 93.996% abaixo do piso 94%'])
  assert.ok(
    functions.report.split('\n').includes('| `src/lib/**` | 1/1 | 100.00% | 93% | n/a | só relatório | 94.00% | 94% |'),
    functions.report,
  )

  const file = evaluateCounts(
    'src/lib/motor.ts',
    { LF: 10, LH: 10, BRF: 100000, BRH: 49996, FNF: 100000, FNH: 99996 },
    {},
    { 'src/lib/motor.ts': { linhas: null, branches: 50, funcoes: 100 } },
  )
  assert.deepEqual(file.result.violations, [
    'src/lib/motor.ts: branches 49.996% abaixo do piso 50%',
    'src/lib/motor.ts: funcoes 99.996% abaixo do piso 100%',
  ])
  assert.ok(
    file.report.split('\n').includes('| `src/lib/motor.ts` | 100.00% | só relatório | 50.00% | 50% | 100.00% | 100% | exigido |'),
    file.report,
  )
})

test('REL-FIX-024 AC11 (TEST-RF20-02): piso com três ou mais casas', () => {
  assert.deepEqual(evaluateScope({ LF: 100000, LH: 92996 }, { linhasEscopoInteiro: 92.9961 }).result.violations, [
    'src/lib/**: linhasEscopoInteiro 92.996% abaixo do piso 92.9961%',
  ])
  assert.deepEqual(evaluateScope({ LF: 10000000, LH: 9299551 }, { linhasEscopoInteiro: 92.996 }).result.violations, [
    'src/lib/**: linhasEscopoInteiro 92.9955% abaixo do piso 92.996%',
  ])
})

// Reforço por mutação (@dev): a recusa da D4 também vale no piso por arquivo, e
// funções do arquivo usam FNH/FNF (no AC10(c) FNF e BRF são iguais).
test('REL-FIX-024 reforço: piso por arquivo recusa pela D4 e mede funções com as contagens de funções', () => {
  assert.throws(
    () =>
      evaluateCounts('src/lib/motor.ts', { LF: 9007199254740991, LH: 8376695306909121 }, { linhasEscopoInteiro: null }, {
        'src/lib/motor.ts': { ...noFileFloor, linhas: 93 },
      }),
    (error: unknown) =>
      error instanceof Error &&
      error.message === 'piso de cobertura: contagem do lcov grande demais para comparar com exatidão (src/lib/motor.ts: linhas)',
  )
  const functions = evaluateCounts('src/lib/motor.ts', { LF: 10, LH: 10, BRF: 9, BRH: 9, FNF: 10, FNH: 9 }, {}, {
    'src/lib/motor.ts': { ...noFileFloor, funcoes: 100 },
  })
  assert.deepEqual(functions.result.violations, ['src/lib/motor.ts: funcoes 90.00% abaixo do piso 100%'])
})

// REL-FIX-028 (B-69): casos que faltavam depois da REL-FIX-024 (TEST-RF24-01 a 03).
// Cada caso chama o módulo direto, sem capturar exceção: a mutação que muda o
// veredito e a que faz o módulo lançar (recusa D4, RangeError) derrubam o teste.
test('REL-FIX-028 AC1 (TEST-RF24-01): piso em notação científica (7e-8) reprova abaixo do piso', () => {
  const expected = ['src/lib/**: linhasEscopoInteiro 0.00% abaixo do piso 7e-8%']
  for (const [LH, LF] of [
    [6, 10000000000],
    [0, 100],
  ]) {
    const { result } = evaluateScope({ LF, LH }, { linhasEscopoInteiro: 7e-8 })
    assert.equal(result.ok, false, `${LH}/${LF}`)
    assert.deepEqual(result.violations, expected)
  }
})

test('REL-FIX-028 AC2 (TEST-RF24-01): piso com casas e expoente (1.5e-7) passa no piso e reprova um acerto abaixo', () => {
  const atFloor = evaluateScope({ LF: 10000000000, LH: 15 }, { linhasEscopoInteiro: 1.5e-7 }).result
  assert.equal(atFloor.ok, true, atFloor.violations.join('; '))
  assert.deepEqual(atFloor.violations, [])
  const below = evaluateScope({ LF: 10000000000, LH: 14 }, { linhasEscopoInteiro: 1.5e-7 }).result
  assert.equal(below.ok, false)
  assert.deepEqual(below.violations, ['src/lib/**: linhasEscopoInteiro 0.00% abaixo do piso 1.5e-7%'])
})

test('REL-FIX-028 AC3 (TEST-RF24-02): arquivo não carregado entra uma vez no denominador; exatamente no piso passa', () => {
  const files = ['src/lib/a.ts', 'src/lib/b.ts']
  const atFloor = evaluateLcovText(record('src/lib/a.ts', { LF: 10, LH: 10 }), files, { linhasEscopoInteiro: 50 }).result
  assert.equal(atFloor.ok, true, atFloor.violations.join('; '))
  assert.deepEqual(atFloor.violations, [])
  const below = evaluateLcovText(record('src/lib/a.ts', { LF: 10, LH: 9 }), files, { linhasEscopoInteiro: 50 }).result
  assert.equal(below.ok, false)
  assert.deepEqual(below.violations, ['src/lib/**: linhasEscopoInteiro 45.00% abaixo do piso 50%'])
})

test('REL-FIX-028 AC4 (TEST-RF24-03): mensagem do arquivo formata a medida com o piso da própria métrica', () => {
  const functionsOnly = evaluateCounts(
    'src/lib/a.ts',
    { LF: 10, LH: 10, BRF: 10, BRH: 10, FNF: 300000, FNH: 299989 },
    {},
    { 'src/lib/a.ts': { linhas: null, branches: 50, funcoes: 100 } },
  ).result
  assert.equal(functionsOnly.ok, false)
  assert.deepEqual(functionsOnly.violations, ['src/lib/a.ts: funcoes 99.996% abaixo do piso 100%'])
  const withLinesFloor = evaluateCounts(
    'src/lib/a.ts',
    { LF: 10, LH: 10, BRF: 100000, BRH: 49996, FNF: 300000, FNH: 299989 },
    {},
    { 'src/lib/a.ts': { linhas: 93, branches: 50, funcoes: 100 } },
  ).result
  assert.equal(withLinesFloor.ok, false)
  assert.deepEqual(withLinesFloor.violations, [
    'src/lib/a.ts: branches 49.996% abaixo do piso 50%',
    'src/lib/a.ts: funcoes 99.996% abaixo do piso 100%',
  ])
})

test('REL-FIX-028 AC5 (TEST-RF24-01, Q05): piso mínimo representável (5e-324) lido inteiro', () => {
  const none = evaluateScope({ LF: 1, LH: 0 }, { linhasEscopoInteiro: 5e-324 }).result
  assert.equal(none.ok, false)
  assert.deepEqual(none.violations, ['src/lib/**: linhasEscopoInteiro 0.00% abaixo do piso 5e-324%'])
  const all = evaluateScope({ LF: 1, LH: 1 }, { linhasEscopoInteiro: 5e-324 }).result
  assert.equal(all.ok, true, all.violations.join('; '))
  assert.deepEqual(all.violations, [])
})

test('REL-FIX-028 AC6 (TEST-RF24-03): mensagem do escopo formata a medida com o piso da própria métrica (branches e funções)', () => {
  const { result } = evaluateCounts(
    'src/lib/a.ts',
    { LF: 10, LH: 10, BRF: 100000, BRH: 49996, FNF: 300000, FNH: 299989 },
    { branches: 50, funcoes: 100 },
  )
  assert.equal(result.ok, false)
  assert.deepEqual(result.violations, [
    'src/lib/**: branches 49.996% abaixo do piso 50%',
    'src/lib/**: funcoes 99.996% abaixo do piso 100%',
  ])
})

test('REL-FIX-028 AC7 (TEST-RF24-01): piso de 13 algarismos lido inteiro; no piso decide só a conta exata', () => {
  const floor = 92.99612345678
  const atFloor = evaluateScope({ LF: 10000000000000, LH: 9299612345678 }, { linhasEscopoInteiro: floor }).result
  assert.equal(atFloor.ok, true, atFloor.violations.join('; '))
  assert.deepEqual(atFloor.violations, [])
  const oneBelow = evaluateScope({ LF: 10000000000000, LH: 9299612345677 }, { linhasEscopoInteiro: floor }).result
  assert.equal(oneBelow.ok, false)
  assert.deepEqual(oneBelow.violations, ['src/lib/**: linhasEscopoInteiro 92.996% abaixo do piso 92.99612345678%'])
  // Em double, 99.9 * 41000 dá 4095900.0000000005 > 40959 * 100; a conta exata empata.
  const doubleWouldFail = evaluateScope({ LF: 41000, LH: 40959 }, { linhasEscopoInteiro: 99.9 }).result
  assert.equal(doubleWouldFail.ok, true, doubleWouldFail.violations.join('; '))
  assert.deepEqual(doubleWouldFail.violations, [])
})

// Reforço por mutação (@dev, REL-FIX-028): com o piso de funções abaixo do de branches,
// cada medida do arquivo ainda se formata com o piso da própria métrica (não com o menor
// dos pisos nem com 100).
test('REL-FIX-028 reforço: arquivo com piso de funções menor que o de branches formata cada medida com o próprio piso', () => {
  const { result } = evaluateCounts(
    'src/lib/a.ts',
    { LF: 10, LH: 10, BRF: 300000, BRH: 179989, FNF: 300000, FNH: 149989 },
    {},
    { 'src/lib/a.ts': { linhas: null, branches: 60, funcoes: 50 } },
  )
  assert.equal(result.ok, false)
  assert.deepEqual(result.violations, [
    'src/lib/a.ts: branches 59.996% abaixo do piso 60%',
    'src/lib/a.ts: funcoes 49.996% abaixo do piso 50%',
  ])
})

// REL-FIX-032 (B-72): contagem das linhas de arquivo não carregado no veredito (TEST-RF28-01).
// Cada caso chama o módulo direto, sem capturar exceção (a recusa D4 derruba o teste), e
// afirma ok e a lista inteira de violations.
test('REL-FIX-032 AC1 (TEST-RF28-01): um arquivo não carregado de 10 linhas conta as 10 no veredito (50.00% contra 51)', () => {
  const files = ['src/lib/a.ts', 'src/lib/b.ts']
  const { result } = evaluateLcovText(record('src/lib/a.ts', { LF: 10, LH: 10 }), files, { linhasEscopoInteiro: 51 })
  assert.equal(result.ok, false)
  assert.deepEqual(result.violations, ['src/lib/**: linhasEscopoInteiro 50.00% abaixo do piso 51%'])
})

test('REL-FIX-032 AC2 (TEST-RF28-01): dois arquivos não carregados contam os dois no veredito (33.33% contra 34)', () => {
  const files = ['src/lib/a.ts', 'src/lib/b.ts', 'src/lib/c.ts']
  const { result } = evaluateLcovText(record('src/lib/a.ts', { LF: 10, LH: 10 }), files, { linhasEscopoInteiro: 34 })
  assert.equal(result.ok, false)
  assert.deepEqual(result.violations, ['src/lib/**: linhasEscopoInteiro 33.33% abaixo do piso 34%'])
})

test('REL-FIX-032 AC3 (TEST-RF28-01): dois arquivos não carregados com a medida exatamente no piso (50.00% contra 50) passam', () => {
  const files = ['src/lib/a.ts', 'src/lib/b.ts', 'src/lib/c.ts']
  const { result } = evaluateLcovText(record('src/lib/a.ts', { LF: 20, LH: 20 }), files, { linhasEscopoInteiro: 50 })
  assert.equal(result.ok, true, result.violations.join('; '))
  assert.deepEqual(result.violations, [])
})
