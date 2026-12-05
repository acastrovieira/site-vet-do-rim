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
