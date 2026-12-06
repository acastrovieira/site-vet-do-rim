// ITER-004 (AC13, AC14): lista única de E2E. Executa `scripts/lib/e2e-groups.mjs`,
// `scripts/run-e2e-group.mjs --list` e `scripts/e2e-report-summary.mjs`.
// Falha se existir *.spec.ts em tests/e2e sem grupo.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import test from 'node:test'
import {
  compareGroupsWithDisk,
  listSpecFiles,
  loadE2eGroups,
  specPathsForGroup,
  specRegexForGroup,
  validateE2eGroups,
} from '../../scripts/lib/e2e-groups.mjs'

const webRoot = resolve(import.meta.dirname, '../..')

// Os 11 specs públicos que `node.js.yml` e `predeploy-check.mjs` listavam à mão
// antes da ITER-004: continuam todos no grupo "public".
const PUBLIC_BEFORE_ITER004 = [
  'accessibility-navigation.spec.ts',
  'api-security.spec.ts',
  'auth.spec.ts',
  'local-ocr-assets.spec.ts',
  'mobile-layout.spec.ts',
  'motion-runtime.spec.ts',
  'public-flows.spec.ts',
  'public-smoke.spec.ts',
  'seo-metadata.spec.ts',
  'tools-functional.spec.ts',
  'weight-history-safety.spec.ts',
]

// Specs públicos acrescentados depois (lista explícita: o grupo continua exato, nada sai
// nem entra sem passar por aqui). ITER-005 Onda 4: tela única de IRIS, 308 e funil; Onda 5: axe (AC22) e teclado (AC23).
// ITER-006 Onda 3: download do PDF da planilha gratuita (AC6).
// HOMOL-001 (C0/D-T5 do @qa, A11Y-ELE-01): axe sobre o HTML do servidor da Reposição Eletrolítica.
// AUTH-FIX-001 (AC1): clique no botão de /auth/confirmar sem 403 de origem (sem Supabase).
const PUBLIC_ADDED_AFTER_ITER004 = [
  'iris-unificada.spec.ts',
  'accessibility-axe.spec.ts',
  'accessibility-keyboard.spec.ts',
  'planilha-pdf-download.spec.ts',
  'reposicao-eletrolitica-axe-html.spec.ts',
  'auth-confirmar-origin.spec.ts',
]

test('todo *.spec.ts de tests/e2e está em pelo menos um grupo, e todo spec listado existe', () => {
  const manifest = loadE2eGroups()
  const specFiles = listSpecFiles()
  assert.ok(specFiles.length >= 16, `esperava os specs de tests/e2e, achou ${specFiles.length}`)
  const { ungrouped, missing } = compareGroupsWithDisk(manifest, specFiles)
  assert.deepEqual(ungrouped, [], `specs sem grupo em tests/e2e-groups.json: ${ungrouped.join(', ')}`)
  assert.deepEqual(missing, [], `specs listados que não existem: ${missing.join(', ')}`)
})

test('a comparação acusa spec novo sem grupo e spec listado inexistente', () => {
  const manifest = loadE2eGroups()
  const { ungrouped, missing } = compareGroupsWithDisk(manifest, [...listSpecFiles(), 'novo-fluxo.spec.ts'])
  assert.deepEqual(ungrouped, ['novo-fluxo.spec.ts'])
  assert.deepEqual(missing, [])
  const without = listSpecFiles().filter((spec) => spec !== 'auth.spec.ts')
  assert.deepEqual(compareGroupsWithDisk(manifest, without).missing, ['auth.spec.ts'])
})

test('os grupos obrigatórios existem e o público mantém os 11 specs de antes, só em chromium', () => {
  const manifest = loadE2eGroups()
  for (const name of ['public', 'cross-browser', 'authenticated-local', 'authenticated-remote']) {
    assert.ok(manifest.groups[name], `grupo ${name} ausente`)
  }
  assert.deepEqual(
    [...manifest.groups.public.specs].sort(),
    [...PUBLIC_BEFORE_ITER004, ...PUBLIC_ADDED_AFTER_ITER004].sort(),
  )
  assert.deepEqual(manifest.groups.public.projects, ['chromium'])
  assert.deepEqual(manifest.groups['cross-browser'].projects, ['chromium-tablet-smoke', 'firefox-smoke', 'webkit-smoke'])
  assert.equal(manifest.groups['authenticated-local'].runner, 'cycle-scripts')
  assert.equal(manifest.groups['authenticated-remote'].runner, 'cycle-scripts')
})

test('grupos públicos não incluem specs destrutivos nem o smoke cross-browser', () => {
  const manifest = loadE2eGroups()
  const destructive = ['lab-crud.spec.ts', 'upload-ia.spec.ts', 'local-extraction-auth.spec.ts']
  for (const spec of destructive) {
    assert.equal(manifest.groups.public.specs.includes(spec), false, `${spec} não pode ser público`)
  }
  assert.equal(manifest.groups.public.specs.includes('cross-browser-smoke.spec.ts'), false)
})

test('validação recusa manifesto malformado', () => {
  assert.throws(() => validateE2eGroups({}), /groups/)
  assert.throws(() => validateE2eGroups({ groups: {} }), /nenhum grupo/)
  assert.throws(() => validateE2eGroups({ groups: { x: { specs: [], projects: ['chromium'] } } }), /sem specs/)
  assert.throws(() => validateE2eGroups({ groups: { x: { specs: ['a.spec.ts'], projects: [] } } }), /sem projects/)
  assert.throws(() => validateE2eGroups({ groups: { x: { specs: ['../a.spec.ts'], projects: ['chromium'] } } }), /spec inválido/)
  assert.throws(() => validateE2eGroups({ groups: { x: { specs: ['a.spec.ts', 'a.spec.ts'], projects: ['chromium'] } } }), /repetido/)
  assert.throws(() => validateE2eGroups({ groups: { X: { specs: ['a.spec.ts'], projects: ['chromium'] } } }), /nome de grupo/)
})

test('regex do grupo casa só os specs do grupo (usada pelo playwright.config.ts)', () => {
  const regex = specRegexForGroup('cross-browser')
  assert.match('/repo/web/tests/e2e/cross-browser-smoke.spec.ts', regex)
  assert.match('C:\\repo\\web\\tests\\e2e\\cross-browser-smoke.spec.ts', regex)
  assert.doesNotMatch('/repo/web/tests/e2e/public-smoke.spec.ts', regex)
  assert.doesNotMatch('/repo/web/tests/e2e/xcross-browser-smoke.spec.ts', regex)
  assert.throws(() => specRegexForGroup('inexistente'), /desconhecido/)
})

test('run-e2e-group --list imprime os specs do grupo; grupo autenticado não roda por ali', () => {
  const list = spawnSync(process.execPath, ['scripts/run-e2e-group.mjs', 'public', '--list'], { cwd: webRoot, encoding: 'utf8' })
  assert.equal(list.status, 0, list.stderr)
  assert.deepEqual(list.stdout.trim().split('\n'), specPathsForGroup('public'))

  const unknown = spawnSync(process.execPath, ['scripts/run-e2e-group.mjs', 'nao-existe'], { cwd: webRoot, encoding: 'utf8' })
  assert.notEqual(unknown.status, 0)

  const auth = spawnSync(process.execPath, ['scripts/run-e2e-group.mjs', 'authenticated-remote'], { cwd: webRoot, encoding: 'utf8' })
  assert.equal(auth.status, 2)
  assert.match(auth.stderr, /ciclos/)
})

test('resumo do relatório do Playwright conta executados e pulados', () => {
  const dir = mkdtempSync(join(tmpdir(), 'e2e-summary-'))
  try {
    const report = join(dir, 'report.json')
    const summary = join(dir, 'summary.md')
    writeFileSync(summary, '')
    writeFileSync(report, JSON.stringify({
      stats: { expected: 78, unexpected: 0, flaky: 1, skipped: 4 },
      suites: [{
        title: 'auth.spec.ts',
        file: 'auth.spec.ts',
        specs: [],
        suites: [{
          title: 'role-based',
          specs: [
            { title: 'vet vê o painel', file: 'auth.spec.ts', tests: [{ projectName: 'chromium', status: 'skipped' }] },
            { title: 'login público', file: 'auth.spec.ts', tests: [{ projectName: 'chromium', status: 'expected' }] },
          ],
        }],
      }],
    }))
    const result = spawnSync(process.execPath, ['scripts/e2e-report-summary.mjs', report, '--title', 'E2E Public'], {
      cwd: webRoot,
      encoding: 'utf8',
      env: { ...process.env, GITHUB_STEP_SUMMARY: summary },
    })
    assert.equal(result.status, 0, result.stderr)
    const markdown = readFileSync(summary, 'utf8')
    assert.match(markdown, /### E2E Public/)
    assert.match(markdown, /\| 78 \| 0 \| 1 \| 4 \|/)
    assert.match(markdown, /auth\.spec\.ts › role-based › vet vê o painel \[chromium\]/)
    assert.doesNotMatch(markdown, /login público/)

    const missing = spawnSync(process.execPath, ['scripts/e2e-report-summary.mjs', join(dir, 'nao-existe.json')], {
      cwd: webRoot,
      encoding: 'utf8',
      env: { ...process.env, GITHUB_STEP_SUMMARY: summary },
    })
    assert.equal(missing.status, 0)
    assert.match(readFileSync(summary, 'utf8'), /nenhum teste foi executado/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

// REL-FIX-006 (AC1 a AC3): seção "Tentativas que falharam" e saída `failed_attempts`.
// Relatórios sintéticos no formato do JSON do Playwright 1.61.1; caminhos absolutos
// montados em tempo de execução a partir de `webRoot`, nunca escritos à mão.
const e2eDir = join(webRoot, 'tests', 'e2e')
const ANSI_RED = '\u001b[31m'
const ANSI_RESET = '\u001b[39m'

type SyntheticResult = { retry: number, status: string, error?: unknown, errors?: unknown[] }

function smokeReport(tests: Array<{ title: string, line: number, status: string, results: SyntheticResult[] }>, stats: Record<string, number>) {
  return {
    config: { rootDir: e2eDir },
    stats,
    suites: [{
      title: 'smoke.spec.ts',
      file: 'smoke.spec.ts',
      specs: tests.map((t) => ({
        title: t.title,
        file: 'smoke.spec.ts',
        line: t.line,
        tests: [{ projectName: 'firefox-smoke', status: t.status, results: t.results }],
      })),
    }],
  }
}

function readIfExists(path: string) {
  try {
    return readFileSync(path, 'utf8')
  } catch {
    return null
  }
}

function runSummary(report: unknown, options: { output?: boolean, raw?: string } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'e2e-summary-attempts-'))
  try {
    const reportPath = join(dir, 'report.json')
    const summaryPath = join(dir, 'summary.md')
    const outputPath = join(dir, 'output.txt')
    writeFileSync(summaryPath, '')
    if (options.output !== false) writeFileSync(outputPath, '')
    if (report !== undefined) writeFileSync(reportPath, options.raw ?? JSON.stringify(report))
    const env: NodeJS.ProcessEnv = { ...process.env, GITHUB_STEP_SUMMARY: summaryPath }
    delete env.GITHUB_OUTPUT
    if (options.output !== false) env.GITHUB_OUTPUT = outputPath
    const result = spawnSync(process.execPath, ['scripts/e2e-report-summary.mjs', reportPath, '--title', 'E2E Smoke (firefox-smoke)'], {
      cwd: webRoot,
      encoding: 'utf8',
      env,
    })
    return {
      status: result.status,
      stdout: result.stdout,
      stderr: result.stderr,
      summary: readFileSync(summaryPath, 'utf8'),
      output: readIfExists(outputPath),
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

const attemptLines = (markdown: string) => markdown.split('\n').filter((line) => /^- .* · tentativa \d+\/\d+ · /.test(line))

test('REL-FIX-006 (a): flaky lista a tentativa falha com arquivo:linha do erro e omite a aprovada', () => {
  const run = runSummary(smokeReport([{
    title: 'core routes render',
    line: 21,
    status: 'flaky',
    results: [
      { retry: 0, status: 'failed', error: { message: 'Error: sabotagem: só na 1ª tentativa', location: { file: join(e2eDir, 'smoke.spec.ts'), line: 23, column: 9 } } },
      { retry: 1, status: 'passed' },
    ],
  }], { expected: 0, unexpected: 0, flaky: 1, skipped: 0 }))
  assert.equal(run.status, 0, run.stderr)
  assert.match(run.summary, /Tentativas que falharam/)
  const attempts = attemptLines(run.summary)
  assert.equal(attempts.length, 1, `uma linha por tentativa falha; saída:\n${run.summary}`)
  assert.match(attempts[0], /tests\/e2e\/smoke\.spec\.ts:21 › core routes render \[firefox-smoke\] · tentativa 1\/2 · flaky/)
  assert.match(run.summary, /^ {2}- tests\/e2e\/smoke\.spec\.ts:23 · Error: sabotagem: só na 1ª tentativa$/m)
  assert.doesNotMatch(run.summary, /tentativa 2\/2/, 'a tentativa aprovada não pode ser listada')
  assert.equal(run.output, 'failed_attempts=true\n')
})

test('REL-FIX-006 (b): estouro de tempo usa errors[]; sem location cai em spec.file:spec.line via config.rootDir', () => {
  const run = runSummary(smokeReport([{
    title: 'two tabs',
    line: 49,
    status: 'flaky',
    results: [
      {
        retry: 0,
        status: 'timedOut',
        error: { message: `${ANSI_RED}Test timeout of 60000ms exceeded.${ANSI_RESET}` },
        errors: [
          { message: `${ANSI_RED}Test timeout of 60000ms exceeded.${ANSI_RESET}` },
          { message: 'Error: locator.click: Test timeout of 60000ms exceeded.\nCall log:\n  - waiting for locator', location: { file: join(e2eDir, 'smoke.spec.ts'), line: 77, column: 5 } },
        ],
      },
      { retry: 1, status: 'passed' },
    ],
  }], { expected: 0, unexpected: 0, flaky: 1, skipped: 0 }))
  assert.equal(run.status, 0, run.stderr)
  assert.match(run.summary, /^ {2}- tests\/e2e\/smoke\.spec\.ts:49 · Test timeout of 60000ms exceeded\.$/m)
  assert.match(run.summary, /^ {2}- tests\/e2e\/smoke\.spec\.ts:77 · Error: locator\.click: Test timeout of 60000ms exceeded\.$/m)
  assert.doesNotMatch(run.summary, /Call log/)
  assert.match(attemptLines(run.summary)[0] ?? '', /tentativa 1\/2 · flaky/)
})

test('REL-FIX-006 (b2): tentativa só com error (sem errors[]) usa error', () => {
  const run = runSummary(smokeReport([{
    title: 'só error',
    line: 10,
    status: 'flaky',
    results: [
      { retry: 0, status: 'failed', error: { message: 'Error: só no campo error', location: { file: join(e2eDir, 'smoke.spec.ts'), line: 12, column: 3 } } },
      { retry: 1, status: 'passed' },
    ],
  }], { expected: 0, unexpected: 0, flaky: 1, skipped: 0 }))
  assert.equal(run.status, 0, run.stderr)
  assert.match(run.summary, /^ {2}- tests\/e2e\/smoke\.spec\.ts:12 · Error: só no campo error$/m)
})

test('REL-FIX-006 (b3): no máximo 3 erros por tentativa, o resto em (+N erros); fora de web/ só o nome do arquivo', () => {
  const outside = join(tmpdir(), 'fora-do-web', 'helper.ts')
  const errors = [1, 2, 3, 4, 5].map((n) => ({ message: `Error: erro ${n}`, location: { file: n === 1 ? outside : join(e2eDir, 'smoke.spec.ts'), line: 100 + n, column: 1 } }))
  const run = runSummary(smokeReport([{
    title: 'muitos erros',
    line: 30,
    status: 'flaky',
    results: [{ retry: 0, status: 'failed', error: errors[0], errors }, { retry: 1, status: 'passed' }],
  }], { expected: 0, unexpected: 0, flaky: 1, skipped: 0 }))
  assert.equal(run.status, 0, run.stderr)
  const items = run.summary.split('\n').filter((line) => line.startsWith('  - '))
  assert.deepEqual(items, [
    '  - helper.ts:101 · Error: erro 1',
    '  - tests/e2e/smoke.spec.ts:102 · Error: erro 2',
    '  - tests/e2e/smoke.spec.ts:103 · Error: erro 3',
    '  - (+2 erros)',
  ])
  assert.ok(!run.summary.includes(tmpdir()), 'caminho absoluto vazou para o resumo')
})

test('REL-FIX-006 (c): códigos ANSI removidos e só a primeira linha não vazia do erro', () => {
  const run = runSummary(smokeReport([{
    title: 'ansi',
    line: 5,
    status: 'flaky',
    results: [
      { retry: 0, status: 'failed', errors: [{ message: `\n${ANSI_RED}Error: ${'\u001b[2m'}expect(locator).toBeVisible()${'\u001b[22m'} failed${ANSI_RESET}\n\nLocator: segunda linha\nExpected: visible`, location: { file: join(e2eDir, 'smoke.spec.ts'), line: 6, column: 1 } }] },
      { retry: 1, status: 'passed' },
    ],
  }], { expected: 0, unexpected: 0, flaky: 1, skipped: 0 }))
  assert.equal(run.status, 0, run.stderr)
  assert.match(run.summary, /^ {2}- tests\/e2e\/smoke\.spec\.ts:6 · Error: expect\(locator\)\.toBeVisible\(\) failed$/m)
  assert.ok(!run.summary.includes('\u001b'), 'código ANSI no resumo')
  assert.doesNotMatch(run.summary, /segunda linha|Expected/)
})

test('REL-FIX-006 (d): mensagem comprida com |, crase, < e :: é cortada em 200 caracteres e escapada', () => {
  const message = `::error title=x::a|b\`c<d ${'x'.repeat(400)}`
  const run = runSummary(smokeReport([{
    title: 'escape | `t` <b>',
    line: 7,
    status: 'flaky',
    results: [{ retry: 0, status: 'failed', errors: [{ message, location: { file: join(e2eDir, 'smoke.spec.ts'), line: 8, column: 1 } }] }, { retry: 1, status: 'passed' }],
  }], { expected: 0, unexpected: 0, flaky: 1, skipped: 0 }))
  assert.equal(run.status, 0, run.stderr)
  const item = run.summary.split('\n').find((line) => line.startsWith('  - tests/e2e/smoke.spec.ts:8 · '))
  assert.ok(item, `subitem ausente:\n${run.summary}`)
  const text = item.slice('  - tests/e2e/smoke.spec.ts:8 · '.length)
  assert.ok(text.startsWith('::error title=x::a\\|b\\`c&lt;d '), text)
  assert.ok(text.endsWith('…'), 'sem reticências no corte')
  assert.equal(text.replaceAll('\\|', '|').replaceAll('\\`', '`').replaceAll('&lt;', '<').length, 200, 'corte deve ser em 200 caracteres (reticências incluídas)')
  assert.ok(!text.includes('<'), '< sem escape')
  assert.match(attemptLines(run.summary)[0] ?? '', /escape \\\| \\`t\\` &lt;b>/)
  assert.doesNotMatch(run.stdout, /^::/m)
  assert.doesNotMatch(run.summary, /^::/m)
})

test('REL-FIX-006 (d2): JSON malformado sai com código diferente de 0 e não escreve failed_attempts', () => {
  const run = runSummary({}, { raw: '{"stats": {"flaky": 1' })
  assert.notEqual(run.status, 0)
  assert.equal(run.output, '')
  assert.doesNotMatch(run.stdout + run.stderr, /"stats"/, 'conteúdo do relatório ecoado na saída')
})

test('REL-FIX-006 (e): falha nas 3 tentativas lista 3 linhas com resultado falhou', () => {
  const failed = (retry: number) => ({ retry, status: 'failed', errors: [{ message: 'Error: falha sempre', location: { file: join(e2eDir, 'smoke.spec.ts'), line: 19, column: 1 } }] })
  const run = runSummary(smokeReport([{ title: 'sempre falha', line: 17, status: 'unexpected', results: [failed(0), failed(1), failed(2)] }], { expected: 0, unexpected: 1, flaky: 0, skipped: 0 }))
  assert.equal(run.status, 0, run.stderr)
  const attempts = attemptLines(run.summary)
  assert.equal(attempts.length, 3)
  attempts.forEach((line, index) => assert.match(line, new RegExp(`tentativa ${index + 1}/3 · falhou$`)))
  assert.equal(run.output, 'failed_attempts=true\n')
})

test('REL-FIX-006 (f): run verde sem a seção, saída igual à de antes e failed_attempts=false', () => {
  const run = runSummary(smokeReport([{ title: 'verde', line: 2, status: 'expected', results: [{ retry: 0, status: 'passed' }] }], { expected: 1, unexpected: 0, flaky: 0, skipped: 0 }))
  assert.equal(run.status, 0, run.stderr)
  assert.doesNotMatch(run.summary, /Tentativas que falharam/)
  assert.equal(run.summary, [
    '### E2E Smoke (firefox-smoke)',
    '',
    '| Executados (ok) | Falhos | Instáveis | Pulados |',
    '|---:|---:|---:|---:|',
    '| 1 | 0 | 0 | 0 |',
    '',
    '',
  ].join('\n'))
  assert.equal(run.output, 'failed_attempts=false\n')
})

test('REL-FIX-006 (f2): sem GITHUB_OUTPUT sai 0 e não cria arquivo; relatório ausente não escreve a saída', () => {
  const report = smokeReport([{ title: 'flaky', line: 3, status: 'flaky', results: [{ retry: 0, status: 'failed', error: { message: 'Error: x' } }, { retry: 1, status: 'passed' }] }], { expected: 0, unexpected: 0, flaky: 1, skipped: 0 })
  const withoutOutput = runSummary(report, { output: false })
  assert.equal(withoutOutput.status, 0, withoutOutput.stderr)
  assert.equal(withoutOutput.output, null)
  assert.match(withoutOutput.summary, /Tentativas que falharam/)

  const missing = runSummary(undefined)
  assert.equal(missing.status, 0, missing.stderr)
  assert.match(missing.summary, /nenhum teste foi executado/)
  assert.equal(missing.output, '')
})

// LOW-FIX-001 (QA-d e QA-h do gate da REL-FIX-006): `failed_attempts` é a condição do upload do
// rastro no ci.yml. Teste pulado não é tentativa falha (QA-d); resultado `interrupted` é (QA-h).
const skippedTest = (title: string, line: number) => ({ title, line, status: 'skipped', results: [{ retry: 0, status: 'skipped' }] })

test('LOW-FIX-001 (QA-d): só testes pulados dão failed_attempts=false, sem a seção de tentativas e com a lista de pulados', () => {
  const run = runSummary(smokeReport([skippedTest('pulado sem alvo', 40), skippedTest('outro pulado', 44)], { expected: 0, unexpected: 0, flaky: 0, skipped: 2 }))
  assert.equal(run.status, 0, run.stderr)
  assert.equal(run.output, 'failed_attempts=false\n', 'teste pulado não é tentativa que falhou: failed_attempts tem de ficar false (condição do upload do rastro no ci.yml)')
  assert.doesNotMatch(run.summary, /Tentativas que falharam/)
  assert.match(run.summary, /Testes pulados/)
  assert.match(run.summary, /^- smoke\.spec\.ts › pulado sem alvo \[firefox-smoke\]$/m)
  assert.match(run.summary, /^- smoke\.spec\.ts › outro pulado \[firefox-smoke\]$/m)
})

test('LOW-FIX-001 (QA-d): pulado + flaky dão failed_attempts=true e o pulado não vira linha de tentativa', () => {
  const run = runSummary(smokeReport([
    skippedTest('pulado sem alvo', 40),
    {
      title: 'instável',
      line: 50,
      status: 'flaky',
      results: [
        { retry: 0, status: 'failed', error: { message: 'Error: falha na 1ª tentativa', location: { file: join(e2eDir, 'smoke.spec.ts'), line: 52, column: 3 } } },
        { retry: 1, status: 'passed' },
      ],
    },
  ], { expected: 0, unexpected: 0, flaky: 1, skipped: 1 }))
  assert.equal(run.status, 0, run.stderr)
  assert.equal(run.output, 'failed_attempts=true\n')
  const attempts = attemptLines(run.summary)
  assert.equal(attempts.length, 1, `só a tentativa falha do flaky; saída:\n${run.summary}`)
  assert.match(attempts[0], /instável \[firefox-smoke\] · tentativa 1\/2 · flaky$/)
  assert.ok(!attempts.some((line) => line.includes('pulado sem alvo')), 'teste pulado listado como tentativa')
  assert.match(run.summary, /^- smoke\.spec\.ts › pulado sem alvo \[firefox-smoke\]$/m)
})

test('LOW-FIX-001 (QA-h): resultado interrupted conta como tentativa que falhou', () => {
  const run = runSummary(smokeReport([{
    title: 'interrompido',
    line: 60,
    status: 'unexpected',
    results: [{ retry: 0, status: 'interrupted', error: { message: 'Error: teste interrompido' } }],
  }], { expected: 0, unexpected: 1, flaky: 0, skipped: 0 }))
  assert.equal(run.status, 0, run.stderr)
  assert.equal(run.output, 'failed_attempts=true\n', 'resultado interrupted é tentativa não aprovada: failed_attempts tem de ser true (FAILED_ATTEMPT em e2e-report-summary.mjs)')
  const attempts = attemptLines(run.summary)
  assert.equal(attempts.length, 1, `uma linha para a tentativa interrompida; saída:\n${run.summary}`)
  assert.match(attempts[0], / · tentativa 1\/1 · falhou$/)
})
