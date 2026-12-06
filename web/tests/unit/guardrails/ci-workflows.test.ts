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

// REL-FIX-002: os 4 checks públicos de E2E (`e2e-public` e a matriz de `e2e-cross-browser`)
// rodam no contêiner oficial do Playwright, fixado por tag e digest, sem instalar navegador
// (o `apt` do `install --with-deps` travou o job no limite de 20 min). Os jobs autenticados
// ainda instalam, mas com `timeout-minutes` no passo.
const CONTAINER_JOBS = ['e2e-public', 'e2e-cross-browser']
const IMAGE_PATTERN = /^mcr\.microsoft\.com\/playwright:v(\d+\.\d+\.\d+)-resolute@sha256:[0-9a-f]{64}$/

// Versão de @playwright/test -> digest do ÍNDICE `mcr.microsoft.com/playwright:v<versão>-resolute`,
// consultado no registro e versionado aqui (com digest, o Docker ignora a tag: trocar só a tag
// rodaria a imagem antiga). Consulta (REL-FIX-002, AC1(b)):
//   curl -sS -D - -o /dev/null -H 'Accept: application/vnd.oci.image.index.v1+json, application/vnd.docker.distribution.manifest.list.v2+json' \
//     https://mcr.microsoft.com/v2/playwright/manifests/v<versão>-resolute   (cabeçalho Docker-Content-Digest)
// Este teste confere a coerência lockfile/tag/digest com a tabela; que o digest é mesmo o do
// registro só o curl (e a linha "Digest:" do log do CI) confirma.
const PLAYWRIGHT_IMAGE_DIGESTS: Record<string, string> = {
  '1.61.1': 'sha256:6b3d024edb132382b0064c4ca56abec52d5df95b93c63dd61a81d3a37abdef7f',
}

const withoutComments = (text: string) => text.split('\n').filter((line) => !/^\s*#/.test(line)).join('\n')

// Bloco de um job de ci.yml (chave com 2 espaços até a próxima chave de job), sem comentários.
function jobBlock(id: string) {
  const jobs = ci.slice(ci.indexOf('\njobs:\n'))
  const start = jobs.indexOf(`\n  ${id}:\n`)
  assert.ok(start >= 0, `job ${id} ausente de ci.yml`)
  const rest = jobs.slice(start + 1)
  const next = rest.slice(1).search(/\n {2}[A-Za-z0-9_-]+:\n/)
  return withoutComments(next === -1 ? rest : rest.slice(0, next + 1))
}

function containerOf(id: string) {
  const section = jobBlock(id).match(/^ {4}container:\n((?: {6}.+\n?)+)/m)?.[1] ?? ''
  return {
    image: section.match(/^ {6}image: (\S+)$/m)?.[1],
    options: section.match(/^ {6}options: (.+)$/m)?.[1],
  }
}

function lockfilePlaywrightVersion() {
  const lock = JSON.parse(read('web/package-lock.json'))
  const version = lock.packages?.['node_modules/@playwright/test']?.version
  assert.ok(version, 'web/package-lock.json sem node_modules/@playwright/test')
  return version as string
}

test('REL-FIX-002 (a): E2E públicos em container mcr.microsoft.com/playwright:v<versão>-resolute@sha256:<64 hex>', () => {
  for (const id of CONTAINER_JOBS) {
    const { image } = containerOf(id)
    assert.ok(image, `${id}: sem container.image`)
    assert.match(image, IMAGE_PATTERN, `${id}: imagem precisa ser mcr.microsoft.com/playwright:v<versão>-resolute@sha256:<64 hex>`)
  }
})

test('REL-FIX-002 (b): a tag da imagem é a versão de @playwright/test do lockfile', () => {
  const version = lockfilePlaywrightVersion()
  for (const id of CONTAINER_JOBS) {
    const tagVersion = containerOf(id).image?.match(IMAGE_PATTERN)?.[1]
    assert.equal(
      tagVersion,
      version,
      `${id}: imagem v${tagVersion} diferente de @playwright/test ${version} em web/package-lock.json. `
        + 'Suba a tag e o digest da imagem em ci.yml, nos dois jobs; consulta do digest no passo AC1(b) da story REL-FIX-002.',
    )
  }
})

test('REL-FIX-002 (c): o contêiner roda como --user 1001 (sandbox do Chromium ligado)', () => {
  for (const id of CONTAINER_JOBS) {
    // Exatamente `--user 1001`: nada de --privileged, --network host nem um segundo --user.
    assert.equal(containerOf(id).options, '--user 1001', `${id}: options deve ser exatamente "--user 1001"`)
  }
})

test('REL-FIX-002 (d): nenhum passo de instalação de navegador nos jobs em contêiner', () => {
  for (const id of CONTAINER_JOBS) {
    const block = jobBlock(id)
    assert.doesNotMatch(block, /playwright\S*\s+install\b/, `${id}: instala navegador (a imagem já traz)`)
    assert.doesNotMatch(block, /cli\.js install\b/, `${id}: instala navegador (a imagem já traz)`)
    assert.doesNotMatch(block, /install --with-deps/, `${id}: instala navegador (a imagem já traz)`)
  }
})

test('REL-FIX-002 (e): todo passo que ainda roda install --with-deps tem timeout-minutes', () => {
  const steps = ci.slice(ci.indexOf('\njobs:\n')).split(/\n {6}- /).slice(1).map(withoutComments)
  for (const step of steps) {
    if (!/install --with-deps/.test(step)) continue
    const name = step.match(/^name: (.+)$/m)?.[1] ?? step.split('\n')[0]
    assert.match(step, /^ {8}timeout-minutes: \d+$/m, `passo "${name}" instala navegador sem timeout-minutes`)
  }
  for (const id of ['e2e-auth-local', 'e2e-auth-hosted']) {
    const install = jobBlock(id).split(/\n {6}- /).find((step) => /^name: Install Chromium runtime$/m.test(step))
    assert.ok(install, `${id}: passo Install Chromium runtime ausente`)
    assert.match(install, /^ {8}timeout-minutes: 20$/m, `${id}: Install Chromium runtime sem timeout-minutes: 20`)
  }
})

test('REL-FIX-002 (g): os dois jobs em contêiner usam exatamente a mesma imagem (tag e digest)', () => {
  const [first, ...others] = CONTAINER_JOBS.map((id) => containerOf(id).image)
  for (const image of others) assert.equal(image, first, 'e2e-public e e2e-cross-browser com imagens diferentes: troque tag e digest nos dois')
})

// Em job com `container:`, `${{ runner.temp }}` pode resolver para o caminho do host, enquanto
// o shell do contêiner vê outro (`$RUNNER_TEMP`). Quem escreve e quem lê usam a mesma forma.
test('REL-FIX-002: jobs em contêiner sem ${{ runner.temp }}; artefato e relatório JSON lidos de onde foram escritos', () => {
  for (const id of CONTAINER_JOBS) {
    const block = jobBlock(id)
    assert.doesNotMatch(block, /\$\{\{\s*runner\.temp\s*\}\}/, `${id}: usa \${{ runner.temp }} dentro do contêiner`)

    const downloadPath = block.match(/name: web-build\n {10}path: (\S+)/)?.[1]
    assert.ok(downloadPath, `${id}: download do artefato web-build sem path`)
    assert.doesNotMatch(downloadPath, /^\/|\$/, `${id}: path do artefato deve ser relativo ao workspace`)
    // O passo `run:` roda em `web/` (defaults), um nível abaixo do workspace.
    assert.match(block, new RegExp(`tar -xzf "\\.\\./${downloadPath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/web-build\\.tgz"`), `${id}: tar não lê o artefato de onde ele foi baixado`)

    const written = [...block.matchAll(/PLAYWRIGHT_JSON_REPORT="\$\{RUNNER_TEMP:\?\}\/([\w.-]+\.json)"/g)].map((match) => match[1])
    const readBack = [...block.matchAll(/e2e-report-summary\.mjs "\$RUNNER_TEMP\/([\w.-]+\.json)"/g)].map((match) => match[1])
    assert.equal(written.length, 1, `${id}: PLAYWRIGHT_JSON_REPORT deve ser definido no run: a partir de $RUNNER_TEMP`)
    assert.deepEqual(readBack, written, `${id}: o resumo lê um relatório diferente do que o Playwright escreve`)
  }
})

test('REL-FIX-002 (b2): a imagem é v<versão do lockfile>-resolute@<digest da tabela PLAYWRIGHT_IMAGE_DIGESTS>', () => {
  const version = lockfilePlaywrightVersion()
  const digest = PLAYWRIGHT_IMAGE_DIGESTS[version]
  assert.ok(
    digest,
    `@playwright/test ${version} (web/package-lock.json) sem entrada em PLAYWRIGHT_IMAGE_DIGESTS (ci-workflows.test.ts). `
      + `Consulte o digest do índice: curl -sS -D - -o /dev/null -H 'Accept: application/vnd.oci.image.index.v1+json, `
      + `application/vnd.docker.distribution.manifest.list.v2+json' https://mcr.microsoft.com/v2/playwright/manifests/v${version}-resolute `
      + `(cabeçalho Docker-Content-Digest); acrescente '${version}': '<digest>' na tabela e troque tag e digest nos dois jobs de ci.yml.`,
  )
  assert.match(digest, /^sha256:[0-9a-f]{64}$/, `PLAYWRIGHT_IMAGE_DIGESTS['${version}'] não é sha256:<64 hex>`)
  const expected = `mcr.microsoft.com/playwright:v${version}-resolute@${digest}`
  for (const id of CONTAINER_JOBS) {
    assert.equal(containerOf(id).image, expected, `${id}: imagem diferente de ${expected} (tag e digest vêm da versão do lockfile e da tabela)`)
  }
})

test('REL-FIX-002 (b3): a tabela PLAYWRIGHT_IMAGE_DIGESTS não repete digest entre versões', () => {
  const seen = new Map<string, string>()
  for (const [version, digest] of Object.entries(PLAYWRIGHT_IMAGE_DIGESTS)) {
    assert.match(version, /^\d+\.\d+\.\d+$/, `versão inválida na tabela: ${version}`)
    const other = seen.get(digest)
    assert.equal(other, undefined, `PLAYWRIGHT_IMAGE_DIGESTS: ${version} e ${other} com o mesmo digest ${digest} (copiado?)`)
    seen.set(digest, version)
  }
})

// MNT-RF2-03 (gate REL-FIX-002): no contêiner, sem `shell`, os `run:` rodam em `sh -e {0}` (dash),
// e sintaxe de bash (`[[`, `set -o pipefail`) falharia ou mudaria de sentido em silêncio.
test('REL-FIX-002: jobs em contêiner com defaults.run.shell: bash (e working-directory: web)', () => {
  for (const id of CONTAINER_JOBS) {
    const run = jobBlock(id).match(/^ {4}defaults:\n {6}run:\n((?: {8}.+\n?)+)/m)?.[1] ?? ''
    assert.equal(run.match(/^ {8}shell: (\S+)$/m)?.[1], 'bash', `${id}: defaults.run.shell deve ser bash`)
    assert.match(run, /^ {8}working-directory: web$/m, `${id}: defaults.run.working-directory deve continuar web`)
  }
})

// REL-FIX-006 (B-24, AC8): o job de smoke guarda o rastro do Playwright (trace, capturas e o
// relatório HTML) quando alguma tentativa falhou, inclusive em teste `flaky`, que deixa o job
// verde e por isso escapa de `if: failure()`. A condição depende de três ramos: a saída
// `failed_attempts` do e2e-report-summary.mjs (passo `id: summary`), a falha do passo de testes
// (`id: smoke`, quando o Playwright cai sem gravar o JSON) e a falha do próprio resumo (JSON
// ilegível). Sem os `id`, a condição nunca é verdadeira e nada falha: por isso este teste.
test('REL-FIX-006 (AC8): e2e-cross-browser sobe o rastro do Playwright quando alguma tentativa falhou', () => {
  const steps = jobBlock('e2e-cross-browser').split(/\n {6}- /).slice(1)
  const where = 'ci.yml, job e2e-cross-browser'
  const smokeIndex = steps.findIndex((step) => /run-e2e-group\.mjs cross-browser/.test(step))
  const summaryIndex = steps.findIndex((step) => /e2e-report-summary\.mjs/.test(step))
  assert.ok(smokeIndex >= 0 && summaryIndex >= 0, `${where}: passos de testes e de resumo não encontrados`)
  assert.match(steps[smokeIndex], /^ {8}id: smoke$/m, `${where}: o passo que roda run-e2e-group.mjs cross-browser precisa de "id: smoke" (a condição do upload lê steps.smoke.outcome)`)
  assert.match(steps[summaryIndex], /^ {8}id: summary$/m, `${where}: o passo que roda e2e-report-summary.mjs precisa de "id: summary" (a condição do upload lê steps.summary)`)

  const uploads = steps.filter((step) => /^ {8}uses: actions\/upload-artifact@[0-9a-f]{40}\b/m.test(step))
  assert.equal(uploads.length, 1, `${where}: precisa de exatamente um passo actions/upload-artifact@<SHA> para o rastro do Playwright (REL-FIX-006)`)
  const upload = uploads[0]
  assert.ok(steps.indexOf(upload) > summaryIndex, `${where}: o upload precisa vir depois do passo de resumo (usa a saída dele)`)

  assert.match(upload.match(/^ {10}name: (.+)$/m)?.[1] ?? '', /\$\{\{\s*matrix\.project\s*\}\}/, `${where}: o name: do artefato precisa conter \${{ matrix.project }} (um artefato por perna da matriz)`)
  assert.match(upload, /^ {10}retention-days: 7$/m, `${where}: upload do rastro com retention-days: 7`)
  assert.match(upload, /^ {10}if-no-files-found: ignore$/m, `${where}: upload do rastro com if-no-files-found: ignore`)
  const path = upload.match(/^ {10}path:(.*(?:\n {12}.+)*)/m)?.[1] ?? ''
  assert.match(path, /\bweb\/test-results\b/, `${where}: o path do upload precisa incluir web/test-results (trace.zip, error-context.md, capturas)`)
  assert.match(path, /\bweb\/playwright-report\b/, `${where}: o path do upload precisa incluir web/playwright-report (relatório HTML)`)

  const condition = upload.match(/^ {8}if: (.+)$/m)?.[1]?.trim() ?? ''
  const expression = condition.replace(/^\$\{\{\s*/, '').replace(/\s*\}\}$/, '')
  assert.ok(expression, `${where}: o upload do rastro precisa de if: (sem ele roda só em sucesso)`)
  assert.doesNotMatch(expression, /\balways\(\)/, `${where}: o if: do upload não pode usar always() (subiria artefato em run cancelado)`)
  assert.notEqual(expression, 'failure()', `${where}: if: failure() não cobre teste flaky (job verde)`)
  assert.ok(expression.startsWith('!cancelled()'), `${where}: o if: do upload precisa começar por !cancelled(); hoje: ${condition}`)
  for (const branch of [
    "steps.summary.outputs.failed_attempts == 'true'",
    "steps.smoke.outcome == 'failure'",
    "steps.summary.outcome == 'failure'",
  ]) {
    assert.ok(expression.includes(branch), `${where}: o if: do upload precisa do ramo ${branch}; hoje: ${condition}`)
  }
  // TEST-RF6-01 (gate): procurar cada ramo como trecho deixava passar `||` no lugar de `&&`,
  // `&& false` e ramos escondidos em comentário de fim de linha. A expressão inteira é comparada
  // por igualdade (espaços normalizados); mudar a condição exige mudar este texto de propósito.
  assert.equal(
    expression.replace(/\s+/g, ' '),
    "!cancelled() && (steps.summary.outputs.failed_attempts == 'true' || steps.smoke.outcome == 'failure' || steps.summary.outcome == 'failure')",
    `${where}: a condição do upload do rastro mudou; hoje: ${condition}`,
  )
  // TEST-RF6-03 (gate): o path tem exatamente os dois diretórios (um nome parecido passava).
  assert.deepEqual(
    path.split('\n').map((line) => line.trim()).filter((line) => line && line !== '|'),
    ['web/test-results', 'web/playwright-report'],
    `${where}: o path do upload do rastro precisa ser exatamente web/test-results e web/playwright-report`,
  )
  // D4 = B da story: o job e2e-public fica como estava (um upload, só em falha).
  const publicUploads = jobBlock('e2e-public').split(/\n {6}- /).slice(1)
    .filter((step) => /^ {8}uses: actions\/upload-artifact@[0-9a-f]{40}\b/m.test(step))
  assert.equal(publicUploads.length, 1, 'ci.yml, job e2e-public: o upload do rastro da REL-FIX-006 não entra neste job (D4 = B)')
  assert.match(publicUploads[0], /^ {8}if: failure\(\)$/m, 'ci.yml, job e2e-public: o upload existente continua só em falha')
})
