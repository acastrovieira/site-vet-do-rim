// Guardrails textuais: este arquivo lê código, SQL, YAML ou JSON como texto e NÃO executa
// código de `src/`. Não conta para a cobertura (ITER-004 AC3, AC6).
// Não importa nada de `src/`, `scripts/` nem `supabase/functions/` em tempo de execução
// (só `node:*` e `typescript` para AST); conferido por guardrails-sem-import.test.ts.
// Tema: workflows do GitHub Actions, ruleset da `main` e lista única de E2E (ITER-004 AC12 a AC22).
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const repoRoot = resolve(import.meta.dirname, '../../../..')
const workflowsDir = resolve(repoRoot, '.github/workflows')
const workflowFiles = readdirSync(workflowsDir).filter((name) => name.endsWith('.yml') || name.endsWith('.yaml')).sort()
const read = (path: string) => readFileSync(resolve(repoRoot, path), 'utf8')
const ci = read('.github/workflows/ci.yml')

// Os checks obrigatórios da `main` (AC16, AC20): `name:` dos jobs de ci.yml, com a matriz expandida.
const REQUIRED_CHECKS = [
  'Quality Gates',
  'Build',
  'Database Contract',
  'Database Types',
  'Edge Runtime Contract',
  'E2E Public',
  'E2E Smoke (chromium-tablet-smoke)',
  'E2E Smoke (firefox-smoke)',
  'E2E Smoke (webkit-smoke)',
]

function jobNames(source: string) {
  const jobsBlock = source.slice(source.indexOf('\njobs:\n'))
  return [...jobsBlock.matchAll(/^ {2}[a-z0-9_-]+:\n {4}name: (.+)$/gm)].map((match) => match[1].trim())
}

test('AC12: workflow único; node.js.yml foi fundido em ci.yml e o keep-alive continua', () => {
  assert.equal(existsSync(resolve(workflowsDir, 'node.js.yml')), false)
  assert.deepEqual(workflowFiles, [
    'ci.yml',
    'deploy-edge-function.yml',
    'schema-drift.yml',
    'staging.yml',
    'supabase-keep-alive.yml',
  ])
  assert.match(ci, /^ {2}push:\n {4}branches: \[main, develop\]$/m)
  assert.match(ci, /^ {2}pull_request:\n {4}branches: \[main, develop\]$/m)
  assert.match(ci, /^concurrency:\n {2}group: \$\{\{ github\.workflow \}\}-\$\{\{ github\.ref \}\}\n {2}cancel-in-progress: true$/m)
})

test('AC12: um único npm run build, reaproveitado como artefato pelos E2E contra next start', () => {
  assert.equal(ci.match(/^\s+run: npm run build$/gm)?.length, 1)
  assert.match(ci, /name: web-build/)
  assert.equal(ci.match(/PLAYWRIGHT_USE_PRODUCTION_SERVER: '1'/g)?.length, 2)
  assert.equal(ci.match(/^ {4}needs: build$/gm)?.length, 2)
})

test('AC16/AC20: nomes dos jobs estáveis = checks obrigatórios do ruleset, incluindo Database Types', () => {
  const names = jobNames(ci)
  const expanded = names.flatMap((name) => name === 'E2E Smoke (${{ matrix.project }})'
    ? ['chromium-tablet-smoke', 'firefox-smoke', 'webkit-smoke'].map((project) => `E2E Smoke (${project})`)
    : [name])
  for (const check of REQUIRED_CHECKS) assert.ok(expanded.includes(check), `job "${check}" ausente de ci.yml`)
  assert.equal(new Set(names).size, names.length, 'nomes de job repetidos')

  const ruleset = JSON.parse(read('.github/rulesets/main.json'))
  const statusRule = ruleset.rules.find((rule: { type: string }) => rule.type === 'required_status_checks')
  const contexts = statusRule.parameters.required_status_checks.map((check: { context: string }) => check.context)
  assert.deepEqual(contexts, REQUIRED_CHECKS)
  assert.equal(statusRule.parameters.strict_required_status_checks_policy, true)
  const types = ruleset.rules.map((rule: { type: string }) => rule.type)
  for (const type of ['deletion', 'non_fast_forward', 'pull_request']) assert.ok(types.includes(type))
  assert.deepEqual(ruleset.conditions.ref_name.include, ['~DEFAULT_BRANCH'])

  const runbook = read('docs/runbooks/iter-004-ativacao-ci-staging.md')
  for (const check of REQUIRED_CHECKS) assert.ok(runbook.includes(`\`${check}\``), `runbook sem o check "${check}"`)
})

test('AC22: toda ação fixada por SHA de 40 caracteres', () => {
  for (const file of workflowFiles) {
    const source = read(`.github/workflows/${file}`)
    for (const match of source.matchAll(/^\s*(?:-\s+)?uses:\s*(\S+)/gm)) {
      assert.match(match[1], /^[\w.-]+\/[\w./-]+@[0-9a-f]{40}$/, `${file}: ${match[1]} sem SHA`)
    }
  }
})

test('AC22: permissions explícitas no topo; nenhuma permissão de escrita', () => {
  for (const file of workflowFiles) {
    const source = read(`.github/workflows/${file}`)
    assert.match(source, /^permissions:/m, `${file} sem permissions no topo`)
    assert.doesNotMatch(source, /:\s*write\b/, `${file} pede permissão de escrita`)
    assert.doesNotMatch(source, /id-token/, `${file} pede id-token`)
  }
})

test('AC22: segredo só entra por env:, nunca expandido dentro de run:', () => {
  for (const file of workflowFiles) {
    const lines = read(`.github/workflows/${file}`).split('\n')
    lines.forEach((line, index) => {
      if (!line.includes('secrets.')) return
      assert.match(line, /^\s+[A-Z][A-Z0-9_]*: \$\{\{ secrets\.[A-Z][A-Z0-9_]*( \|\| '[^']*')? \}\}$/, `${file}:${index + 1} usa segredo fora de env:`)
    })
  }
})

test('AC22: workflows novos sem URL de produção, ref concreto ou service role de produção', () => {
  for (const file of ['ci.yml', 'staging.yml', 'deploy-edge-function.yml', 'schema-drift.yml']) {
    const source = read(`.github/workflows/${file}`)
    assert.doesNotMatch(source, /vetdorim\.com\.br/, file)
    assert.doesNotMatch(source, /https:\/\/[a-z0-9]{20}\.supabase\.co/, `${file}: ref concreto`)
    assert.doesNotMatch(source, /secrets\.SUPABASE_SERVICE_ROLE_KEY/, `${file}: service role de produção`)
    assert.doesNotMatch(source, /pull_request_target/, file)
  }
})

test('AC15/AC17/AC18: staging, deploy da função e drift ficam dormentes e falham fechado', () => {
  const dormant: Record<string, string> = {
    'staging.yml': 'STAGING_ENABLED',
    'deploy-edge-function.yml': 'EDGE_DEPLOY_ENABLED',
    'schema-drift.yml': 'DRIFT_ENABLED',
  }
  for (const [file, variable] of Object.entries(dormant)) {
    const source = read(`.github/workflows/${file}`)
    const triggers = source.slice(source.indexOf('\non:\n'), source.indexOf('\npermissions:'))
    assert.doesNotMatch(triggers, /^\s{2}(push|pull_request):/m, `${file} não pode rodar em push/PR`)
    assert.match(source, /workflow_dispatch:/)
    assert.match(source, new RegExp(`vars\\.${variable}`), `${file} sem a variável de ativação`)
    assert.match(source, /::warning/, `${file} precisa avisar quando pula`)
  }
  const deploy = read('.github/workflows/deploy-edge-function.yml')
  assert.match(deploy, /ITER-002-e-ITER-003-aplicadas-em-producao/)
  assert.match(deploy, /environment: \$\{\{ inputs\.target \}\}/)
  assert.match(deploy, /verify-edge-functions\.mjs/)
  const drift = read('.github/workflows/schema-drift.yml')
  assert.match(drift, /DRIFT_PRODUCTION_ENABLED/)
  assert.doesNotMatch(drift, /db push|migration repair|functions deploy/)
  const staging = read('.github/workflows/staging.yml')
  assert.match(staging, /igual ao ref de produção/)
})

test('AC14: E2E autenticado pula com aviso explícito e nunca usa alvo fora do local/teste', () => {
  assert.match(ci, /E2E_AUTH_LOCAL_ENABLED/)
  assert.match(ci, /E2E_HOSTED_ENABLED/)
  assert.match(ci, /test:e2e:auth-rls:local/)
  assert.match(ci, /environment: e2e-staging/)
  assert.match(ci, /STAGING_MUTATION_CONFIRMATION/)
  assert.ok((ci.match(/::warning title=E2E autenticado/g)?.length ?? 0) >= 2)
  assert.match(ci, /http:\/\/127\.0\.0\.1:\*\|http:\/\/localhost:\*\)/)
})

test('AC10/AC19: gate de tipos e cobertura publicada no CI', () => {
  assert.match(ci, /node web\/scripts\/gen-db-types\.mjs/)
  assert.match(ci, /check-generated-file-drift\.mjs web\/src\/types\/database\.generated\.ts/)
  assert.match(ci, /coverage\/coverage-summary\.md >> "\$GITHUB_STEP_SUMMARY"/)
  assert.match(ci, /web\/coverage\/lcov\.info/)
})

test('AC10: a versão da Supabase CLI é a mesma em todos os workflows e no gerador de tipos', () => {
  const generator = read('web/scripts/lib/db-types.mjs')
  const pinned = generator.match(/PINNED_SUPABASE_CLI_VERSION = '(\d+\.\d+\.\d+)'/)?.[1]
  assert.ok(pinned)
  for (const file of workflowFiles) {
    const source = read(`.github/workflows/${file}`)
    for (const match of source.matchAll(/supabase\/setup-cli@[0-9a-f]{40}[^\n]*\n\s+with:\n\s+version: (\S+)/g)) {
      assert.equal(match[1], pinned, `${file} fixa a CLI em ${match[1]}`)
    }
  }
})

test('AC13: nenhuma lista de specs escrita à mão no CI nem no predeploy', () => {
  const predeploy = read('web/scripts/predeploy-check.mjs')
  for (const [name, source] of [['ci.yml', ci], ['predeploy-check.mjs', predeploy]]) {
    assert.doesNotMatch(source, /tests\/e2e\/[a-z0-9-]+\.spec\.ts/, `${name} lista spec à mão`)
  }
  assert.match(ci, /run-e2e-group\.mjs public/)
  assert.match(ci, /run-e2e-group\.mjs cross-browser/)
  assert.match(predeploy, /'run-e2e-group\.mjs'/)
})

// REL-001 (QA gate, iteração 1): um passo `run:` anterior ao checkout herdava
// `working-directory: web` e falhava no runner, porque o diretório ainda não existia.
test('REL-001: passo run anterior ao checkout não herda working-directory inexistente', () => {
  for (const file of workflowFiles) {
    const jobs = read(`.github/workflows/${file}`).split(/\n(?=  [A-Za-z0-9_-]+:\n)/)
    for (const job of jobs) {
      if (!/defaults:\s*\n\s+run:\s*\n\s+working-directory:\s*web\b/.test(job)) continue
      const beforeCheckout = job.split(/uses:\s*actions\/checkout@/)[0]
      const steps = beforeCheckout.split(/\n      - /).slice(1)
      for (const step of steps) {
        if (!/\n\s+run:/.test(`\n${step}`)) continue
        assert.match(step, /working-directory:\s*\.\s*(\n|$)/, `${file}: passo antes do checkout sem working-directory: .`)
      }
    }
  }
})
