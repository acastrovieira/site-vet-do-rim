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
// Arquivos de workflow lidos: `.yml` e `.yaml`, em ordem; função à parte para o teste REL-FIX-086 (AC8, Q17b) conferir o filtro.
const workflowFilesOf = (names: string[]) => names.filter((name) => name.endsWith('.yml') || name.endsWith('.yaml')).sort()
const workflowFiles = workflowFilesOf(readdirSync(workflowsDir))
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
    'backup-restore-test.yml',
    'backup-supabase.yml',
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
  // REL-FIX-004 (G4): a matriz é expandida a partir do `include` real de e2e-cross-browser
  // (não de uma lista fixa), então tirar um navegador da matriz faz faltar o check aqui.
  const expanded = names.flatMap((name) => name === 'E2E Smoke (${{ matrix.project }})'
    ? smokeMatrixProjects().map((project) => `E2E Smoke (${project})`)
    : [name])
  for (const check of REQUIRED_CHECKS) {
    assert.ok(
      expanded.includes(check),
      `job "${check}" ausente de ci.yml (nomes dos jobs, com a matriz de e2e-cross-browser expandida pelo include). `
        + 'Devolva o job ou o project ao include; para tirar um check obrigatório, mude antes REQUIRED_CHECKS, .github/rulesets/main.json e o runbook.',
    )
  }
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
// Limite aceito por escrito (TEST-RF2-11, decisão D1 = A da story REL-FIX-004): a tabela é
// conferida só como estado atual. Renomear a chave para a versão nova mantendo o digest antigo
// (N10), assim como colar um digest errado (N7), passa offline; quem pega é a primeira execução
// do CI do PR (os 4 checks públicos, obrigatórios no ruleset, falham com "Executable doesn't
// exist" ou no `docker pull`). Por decisão, não há lista selada de digests nem quarto ponto manual.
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

// REL-FIX-006 (B-24, AC8) e REL-FIX-007 (B-25, AC3): os jobs de E2E públicos guardam o rastro do
// Playwright (trace, capturas e o relatório HTML) quando alguma tentativa falhou, inclusive em teste
// `flaky`, que deixa o job verde e por isso escapa de `if: failure()`. A condição depende de três
// ramos: a saída `failed_attempts` do e2e-report-summary.mjs (passo `id: summary`), a falha do passo
// de testes (`id: smoke` ou `id: public`, quando o Playwright cai sem gravar o JSON) e a falha do
// próprio resumo (JSON ilegível). Sem os `id`, a condição nunca é verdadeira e nada falha: por isso
// este teste. O `trace.zip` de web/test-results é cópia idêntica do que o relatório HTML embute
// (PERF-RF6-02, gate da REL-FIX-006) e fica fora do artefato pela linha de exclusão do `path`.
const RASTRO_PATH = ['web/test-results', 'web/playwright-report', '!web/test-results/**/trace.zip']

// `${{ expr }}` com espaços normalizados dentro das chaves (o nome é comparado por igualdade).
const normalizeExpressions = (text: string) => text.replace(/\$\{\{\s*(.*?)\s*\}\}/g, (_, inner: string) => `\${{ ${inner.replace(/\s+/g, ' ')} }}`)

function assertRastroUpload(job: string, testsId: string, testsPattern: RegExp, expectedName: string, block = jobBlock(job)) {
  // O bloco vindo de jobBlock já está sem comentários de linha inteira; o de um teste em memória, não.
  const text = withoutComments(block)
  const steps = text.split(/\n {6}- /).slice(1)
  const where = `ci.yml, job ${job}`
  const testsIndex = steps.findIndex((step) => testsPattern.test(step))
  const summaryIndex = steps.findIndex((step) => /e2e-report-summary\.mjs/.test(step))
  assert.ok(
    testsIndex >= 0,
    `${where}: passo de testes não encontrado (padrão ${testsPattern}). O passo que roda o grupo do job precisa continuar `
      + 'chamando run-e2e-group.mjs com o grupo do job (o guardrail do rastro procura por ele).',
  )
  assert.ok(summaryIndex >= 0, `${where}: passo de resumo (e2e-report-summary.mjs) não encontrado; devolva o passo "Publish executed and skipped counts"`)
  assert.match(steps[testsIndex], new RegExp(`^ {8}id: ${testsId}$`, 'm'), `${where}: o passo de testes (${testsPattern}) precisa de "id: ${testsId}" (a condição do upload lê steps.${testsId}.outcome)`)
  assert.match(steps[summaryIndex], /^ {8}id: summary$/m, `${where}: o passo que roda e2e-report-summary.mjs precisa de "id: summary" (a condição do upload lê steps.summary)`)

  // REL-FIX-016 (B-33): (a) o contador lê as duas formas de escrever o passo: `uses:` em linha
  // própria com 8 espaços, ou `- uses:` na linha do traço (que, depois do recorte acima, abre o
  // passo sem recuo); (b) trava "falha fechada": toda ocorrência de `upload-artifact` no job, sem
  // diferenciar caixa e fora de comentário de linha inteira, tem de ser um passo lido em (a).
  const uploads = steps.filter((step) => /^uses: actions\/upload-artifact@[0-9a-f]{40}\b/.test(step)
    || /^ {8}uses: actions\/upload-artifact@[0-9a-f]{40}\b/m.test(step))
  const uploadLines = text.split('\n').filter((line) => /upload-artifact/i.test(line))
  const occurrences = (text.match(/upload-artifact/gi) ?? []).length
  const fixes = [
    ...(uploads.length === 0 ? ['devolva o passo de upload depois do resumo'] : []),
    ...(uploads.length > 1 ? ['junte-os num só passo, com a condição unificada da REL-FIX-006/REL-FIX-007'] : []),
    ...(occurrences !== uploads.length
      ? ['reescreva o passo numa das duas formas lidas; texto `upload-artifact` em `run:`, `name:` ou comentário de fim de linha também conta']
      : []),
  ]
  assert.ok(
    uploads.length === 1 && occurrences === uploads.length,
    `${where}: ${uploads.length} passo(s) actions/upload-artifact@<SHA> lido(s) e ${occurrences} ocorrência(s) de "upload-artifact" no job `
      + '(sem diferenciar caixa, fora de comentário de linha inteira); precisa de exatamente um passo para o rastro do Playwright '
      + '(REL-FIX-006/REL-FIX-007) e de nenhuma outra ocorrência. O contador lê duas formas: "- name: ..." com '
      + '"uses: actions/upload-artifact@<SHA de 40>" em linha própria (8 espaços), ou "- uses: actions/upload-artifact@<SHA de 40>" na linha do traço. '
      + `Conserto: ${fixes.join('; ')}. Linhas com upload-artifact: ${JSON.stringify(uploadLines.map((line) => line.trim()))}`,
  )
  const upload = uploads[0]
  assert.ok(steps.indexOf(upload) > summaryIndex, `${where}: o upload precisa vir depois do passo de resumo (usa a saída dele)`)

  // QA-p (gate da REL-FIX-006): o name: é comparado por igualdade (com -${{ github.run_attempt }}, sem
  // colisão de nome numa nova tentativa do run).
  assert.equal(
    normalizeExpressions(upload.match(/^ {10}name: (.+)$/m)?.[1]?.trim() ?? ''),
    expectedName,
    `${where}: o name: do artefato do rastro precisa ser ${expectedName} (o -\${{ github.run_attempt }} evita nome repetido numa nova tentativa do run)`,
  )
  assert.match(upload, /^ {10}retention-days: 7$/m, `${where}: upload do rastro com retention-days: 7`)
  assert.match(upload, /^ {10}if-no-files-found: ignore$/m, `${where}: upload do rastro com if-no-files-found: ignore`)
  const path = upload.match(/^ {10}path:(.*(?:\n {12}.+)*)/m)?.[1] ?? ''

  const condition = upload.match(/^ {8}if: (.+)$/m)?.[1]?.trim() ?? ''
  const expression = condition.replace(/^\$\{\{\s*/, '').replace(/\s*\}\}$/, '')
  assert.ok(expression, `${where}: o upload do rastro precisa de if: (sem ele roda só em sucesso)`)
  assert.doesNotMatch(expression, /\balways\(\)/, `${where}: o if: do upload não pode usar always() (subiria artefato em run cancelado)`)
  assert.notEqual(expression, 'failure()', `${where}: if: failure() não cobre teste flaky (job verde); use a condição unificada da REL-FIX-006 com steps.${testsId}`)
  assert.ok(expression.startsWith('!cancelled()'), `${where}: o if: do upload precisa começar por !cancelled(); hoje: ${condition}`)
  // TEST-RF6-01 (gate da REL-FIX-006): a expressão inteira é comparada por igualdade (espaços
  // normalizados); `||` no lugar de `&&`, `&& false` e ramo em comentário de fim de linha não passam.
  assert.equal(
    expression.replace(/\s+/g, ' '),
    `!cancelled() && (steps.summary.outputs.failed_attempts == 'true' || steps.${testsId}.outcome == 'failure' || steps.summary.outcome == 'failure')`,
    `${where}: a condição do upload do rastro mudou; hoje: ${condition}. Mudar a condição exige mudar este texto de propósito.`,
  )
  // TEST-RF6-03 (gate da REL-FIX-006) e PERF-RF6-02: o path tem exatamente estas linhas, nesta ordem.
  assert.deepEqual(
    path.split('\n').map((line) => line.trim()).filter((line) => line && line !== '|'),
    RASTRO_PATH,
    `${where}: o path do upload do rastro precisa ser exatamente (bloco |, uma por linha) ${RASTRO_PATH.join(', ')}`,
  )
}

test('REL-FIX-006 (AC8): e2e-cross-browser sobe o rastro do Playwright quando alguma tentativa falhou', () => {
  assertRastroUpload('e2e-cross-browser', 'smoke', /run-e2e-group\.mjs cross-browser\b/, 'playwright-smoke-${{ matrix.project }}-${{ github.run_attempt }}')
})

test('REL-FIX-007 (AC3): e2e-public sobe o rastro do Playwright quando alguma tentativa falhou', () => {
  // `public\s`: o passo do grupo `public`, nunca o de `public-manual` (ajuste (ii) do @po).
  assertRastroUpload('e2e-public', 'public', /run-e2e-group\.mjs public\s/, 'playwright-report-public-${{ github.run_attempt }}')
})

// REL-FIX-016 (B-33, TEST-RF7-01 do gate da REL-FIX-007): o próprio guardrail do rastro, provado com
// o bloco do job mutado EM MEMÓRIA (ci.yml não muda). Os argumentos são os das duas chamadas acima.
const RASTRO_JOBS = {
  'e2e-public': ['public', /run-e2e-group\.mjs public\s/, 'playwright-report-public-${{ github.run_attempt }}'],
  'e2e-cross-browser': ['smoke', /run-e2e-group\.mjs cross-browser\b/, 'playwright-smoke-${{ matrix.project }}-${{ github.run_attempt }}'],
} as const satisfies Record<string, readonly [string, RegExp, string]>
type RastroJob = keyof typeof RASTRO_JOBS
const RASTRO_SHA = 'ea165f8d65b6e75b540449e92b4886f43607fa02'
// Corpo de um passo extra (chaves com 8 espaços), igual ao da burla Q3 do gate da REL-FIX-007.
const EXTRA_STEP_BODY = ['        if: ${{ !cancelled() }}', '        with:', '          name: extra', '          path: web/test-results']

const checkRastro = (job: RastroJob, block: string) => {
  const [testsId, testsPattern, expectedName] = RASTRO_JOBS[job]
  assertRastroUpload(job, testsId, testsPattern, expectedName, block)
}
// O bloco real do job com linhas acrescentadas depois do último passo.
const withExtraStep = (job: RastroJob, lines: string[]) => `${jobBlock(job).replace(/\n*$/, '\n')}${lines.join('\n')}\n`

// A falha tem de ser a do contador (AC3 da REL-FIX-016): começa por "ci.yml, job <id>:", diz os dois
// números, as duas formas lidas, o conserto e as linhas com upload-artifact.
// `recognized` null: o número de passos lidos depende do passo anterior do ci.yml (N8) e não é conferido.
function assertRastroCountFailure(job: RastroJob, block: string, recognized: number | null, occurrences: number, fix: RegExp) {
  assert.throws(
    () => checkRastro(job, block),
    (error: unknown) => {
      assert.ok(error instanceof assert.AssertionError, `esperava AssertionError, veio ${String(error)}`)
      const message = error.message
      assert.ok(message.startsWith(`ci.yml, job ${job}: `), `mensagem sem o job: ${message}`)
      const counts = `passo(s) actions/upload-artifact@<SHA> lido(s) e ${occurrences} ocorrência(s) de "upload-artifact"`
      assert.ok(
        recognized === null ? new RegExp(`: \\d+ ${counts.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(message) : message.includes(`${recognized} ${counts}`),
        `mensagem sem os números ${recognized ?? '<n>'} e ${occurrences}: ${message}`,
      )
      assert.ok(message.includes('"- uses: actions/upload-artifact@<SHA de 40>" na linha do traço'), `mensagem sem as duas formas lidas: ${message}`)
      assert.match(message, fix, `mensagem sem o conserto ${fix}: ${message}`)
      assert.match(message, /Linhas com upload-artifact: \[".*upload-artifact/i, `mensagem sem as linhas: ${message}`)
      return true
    },
  )
}

const JUNTE = /junte-os num só passo, com a condição unificada da REL-FIX-006\/REL-FIX-007/
const REESCREVA = /reescreva o passo numa das duas formas lidas; texto `upload-artifact` em `run:`, `name:` ou comentário de fim de linha também conta/

const RASTRO_JOB_IDS = Object.keys(RASTRO_JOBS) as RastroJob[]
const dashUses = (target: string) => [`      - uses: ${target}`, ...EXTRA_STEP_BODY]
const nameThenUses = (target: string) => ['      - name: Extra', `        uses: ${target}`, ...EXTRA_STEP_BODY]

// Mutações novas (N) e falso positivo aceito (FP1): passo extra acrescentado ao fim do job, nos dois
// jobs. [id, linhas, passos lidos esperados, ocorrências esperadas, conserto esperado na mensagem].
const RASTRO_MUTATIONS: Array<[string, string[], number | null, number, RegExp]> = [
  // (a) do AC2: a burla Q3 (N1 no e2e-public, N2 no e2e-cross-browser) e a mesma com if: failure() (N3).
  ['N1/N2 (- uses: na linha do traço, burla Q3)', [`      - uses: actions/upload-artifact@${RASTRO_SHA} # v4.6.2`, ...EXTRA_STEP_BODY], 2, 2, JUNTE],
  ['N3 (- uses: com if: failure())', [`      - uses: actions/upload-artifact@${RASTRO_SHA}`, '        if: ${{ failure() }}', ...EXTRA_STEP_BODY.slice(1)], 2, 2, JUNTE],
  // (b) do AC2: formas que o contador não lê caem na trava "falha fechada", sem enumeração.
  // Corpo a 10 espaços: depois de "-   " o mapeamento do passo abre na coluna 10 (YAML válido; INFO-RF16-04).
  ['N4 (-   uses:)', [`      -   uses: actions/upload-artifact@${RASTRO_SHA}`, ...EXTRA_STEP_BODY.map((line) => `  ${line}`)], 1, 2, REESCREVA],
  ['N5 (uses :)', [`      - uses : actions/upload-artifact@${RASTRO_SHA}`, ...EXTRA_STEP_BODY], 1, 2, REESCREVA],
  ['N6 (passo em fluxo)', [`      - { name: Extra, uses: actions/upload-artifact@${RASTRO_SHA}, if: '\${{ !cancelled() }}', with: { name: extra, path: web/test-results } }`], 1, 2, REESCREVA],
  ['N7 (outra caixa)', nameThenUses(`Actions/Upload-Artifact@${RASTRO_SHA}`), 1, 2, REESCREVA],
  // O traço sozinho não abre passo no recorte: o `uses:` cai no passo anterior (hoje, o upload real,
  // então 1 passo lido e 2 ocorrências; depois de outro passo seriam 2 lidos). Os dois caminhos falham.
  ['N8 (traço sozinho)', ['      -', `        uses: actions/upload-artifact@${RASTRO_SHA}`, ...EXTRA_STEP_BODY], null, 2, new RegExp(`${JUNTE.source}|${REESCREVA.source}`)],
  ['N9 (aspas duplas)', dashUses(`"actions/upload-artifact@${RASTRO_SHA}"`), 1, 2, REESCREVA],
  ['N9 (aspas simples)', dashUses(`'actions/upload-artifact@${RASTRO_SHA}'`), 1, 2, REESCREVA],
  ['N10 (sub-ação merge)', nameThenUses(`actions/upload-artifact/merge@${RASTRO_SHA}`), 1, 2, REESCREVA],
  ['N12 (fork de mesmo nome)', nameThenUses(`someone/upload-artifact@${RASTRO_SHA}`), 1, 2, REESCREVA],
  // AC7: falso positivo aceito, falha alto (padrão dos limites (iii) e (iv)).
  ['FP1 (upload-artifact em run:)', ['      - name: Eco', '        run: echo "upload-artifact"'], 1, 2, REESCREVA],
  ['FP1 (upload-artifact em comentário de fim de linha)', ['      - name: Eco', '        run: echo ok # actions/upload-artifact'], 1, 2, REESCREVA],
]

for (const [id, lines, recognized, occurrences, fix] of RASTRO_MUTATIONS) {
  for (const job of RASTRO_JOB_IDS) {
    test(`REL-FIX-016 (AC1 a AC3, AC6): ${id} no ${job} falha com a mensagem do contador`, () => {
      assertRastroCountFailure(job, withExtraStep(job, lines), recognized, occurrences, fix)
    })
  }
}

// O passo real do rastro dentro do bloco do job: o passo ("      - …" até o passo seguinte ou o fim do
// bloco) que contém o `upload-artifact`, em qualquer das duas formas e em qualquer ordem de chaves
// (TEST-RF16-03).
function rastroStep(job: RastroJob) {
  const real = jobBlock(job)
  const mention = real.search(/upload-artifact/)
  const start = real.lastIndexOf('\n      - ', mention) + 1
  assert.ok(mention >= 0 && start > 0, `${job}: passo real de upload (actions/upload-artifact) não encontrado no bloco do job`)
  const next = real.slice(start + 1).search(/\n {6}- /)
  const end = next === -1 ? real.length : start + 1 + next + 1
  return { before: real.slice(0, start), step: real.slice(start, end), after: real.slice(end) }
}

// INFO-RF16-05 (gate da REL-FIX-016): sem o passo de upload, 0 passos lidos e o conserto "devolva".
for (const job of RASTRO_JOB_IDS) {
  test(`REL-FIX-016 (AC3): sem o passo de upload no ${job} falha com a mensagem do contador`, () => {
    const { before, after } = rastroStep(job)
    assert.throws(
      () => checkRastro(job, `${before}${after}`),
      (error: unknown) => {
        assert.ok(error instanceof assert.AssertionError, `esperava AssertionError, veio ${String(error)}`)
        const message = error.message
        assert.ok(message.startsWith(`ci.yml, job ${job}: 0 passo(s) actions/upload-artifact@<SHA> lido(s) e 0 ocorrência(s) de "upload-artifact"`), `mensagem sem o job ou os números 0 e 0: ${message}`)
        assert.match(message, /Conserto: devolva o passo de upload depois do resumo\. Linhas com upload-artifact: \[\]$/, `mensagem sem o conserto "devolva": ${message}`)
        return true
      },
    )
  })
}

// Controles (AC4, AC7): continuam aceitos.
const RASTRO_CONTROLS: Array<[string, (job: RastroJob) => string]> = [
  ['C2 (comentário de linha inteira)', (job) => withExtraStep(job, [`      # - uses: actions/upload-artifact@${RASTRO_SHA}`])],
  ['C3 (a palavra upload sem upload-artifact)', (job) => withExtraStep(job, ['      - name: Upload notes', '        run: echo ok'])],
  // D3 do @po: o mesmo passo real, com "uses:" na linha do traço e o name: do passo depois. A linha
  // "uses:" sai de onde estiver no passo (a ordem das chaves não importa; TEST-RF16-03).
  ['C5 (passo real escrito com - uses: na linha do traço)', (job) => {
    const { before, step, after } = rastroStep(job)
    const uses = step.match(/^ {8}(uses: .+)\n/m)?.[1]
    const rewritten = uses === undefined
      ? step
      : step.replace(/^ {8}uses: .+\n/m, '').replace(/^ {6}- name: /, `      - ${uses}\n        name: `)
    assert.match(rewritten, /^ {6}- uses: actions\/upload-artifact@/, `${job}: o passo real de upload não está na forma "- uses:" (C5 sem efeito)`)
    return `${before}${rewritten}${after}`
  }],
  ['C6 (actions/download-artifact)', (job) => withExtraStep(job, ['      - name: Baixar', `        uses: actions/download-artifact@${RASTRO_SHA}`])],
]

for (const [id, build] of RASTRO_CONTROLS) {
  for (const job of RASTRO_JOB_IDS) {
    test(`REL-FIX-016 (AC4, AC7): ${id} no ${job} continua aceito`, () => {
      checkRastro(job, build(job))
    })
  }
}

// REL-FIX-004 (B-14): resíduos low do gate da REL-FIX-002. TEST-RF2-05 (a) a (d) viram G1 a G4,
// TEST-RF2-12 vira G5; TEST-RF2-11 ficou aceito por escrito (comentário junto de
// PLAYWRIGHT_IMAGE_DIGESTS) e PERF-RF2-06 é acompanhamento na story, sem teste de tempo.
// Limites declarados (AC14):
// (i) é leitura de TEXTO dos workflows, não prova de execução; nos dormentes (staging.yml,
//     deploy-edge-function.yml, schema-drift.yml) só diz que o arquivo está escrito certo, não que
//     o workflow roda nem que roda certo;
// (ii) depois da REL-FIX-026, o teste AC22 (REL-FIX-026) (`yamlRefProblems`) reprova âncora, alias e chave
//     de merge do YAML (`&x`, `*x`, `<<:`) onde um nó de YAML começa, nas posições do item (ix); o que ele
//     ainda não lê é o que o item (ix) diz. Os demais regexes não leem escalares em bloco (`|`, `>-`)
//     nem documentos múltiplos. Nas exigências (G2 persist-credentials, G3 node-version, G4 matriz)
//     uma forma não reconhecida FALHA alto (falso positivo, com mensagem); nas proibições (G1
//     continue-on-error, G5 shell por passo) a busca não é ancorada e pega também a forma em fluxo
//     (`{ chave: valor }`) e a chave entre aspas;
// (iii) `withoutComments` só remove linhas INTEIRAS de comentário: um comentário no fim de uma linha
//     com código continua no texto (por exemplo, `continue-on-error:` num comentário de fim de linha
//     dispara o G1; falso positivo aceito). O G2 e o G3 tiram o comentário de fim de linha (espaço +
//     `#`) antes de comparar o valor (LOW-FIX-001, TEST-RF4-02);
// (iv) o G5 também dispara com o texto `shell:` dentro de `run:` (falso positivo aceito, falha alto;
//     LOW-FIX-001, TEST-RF4-02 L9);
// (v) o G1 não lê chave com escape em aspas duplas (`"continue\x2don-error"`) nem chave complexa
//     (`? continue-on-error`), formas que só aparecem por evasão deliberada e cuja aceitação pelo
//     GitHub Actions NÃO foi verificada (LOW-FIX-001, TEST-RF4-03);
// (vi) a lista de jobs em contêiner (LOW-FIX-001, TEST-RF4-01) vem de `^    container:` no ci.yml
//     (chave sem aspas, recuo de 4 espaços; a forma em fluxo na mesma linha é lida): chave entre
//     aspas, outro recuo ou contêiner em outro workflow não são lidos. Id de job entre aspas
//     (`"e2e-extra":`) não é lido pelo recorte de jobs (`workflowJobs`, `jobBlock`) e é recusado
//     pelo teste REL-FIX-007 (AC4) (TEST-LF1-01, gate da LOW-FIX-001);
// (vii) o contador do upload do rastro (`assertRastroUpload`, REL-FIX-016) lê duas formas do passo:
//     `uses: actions/upload-artifact@<SHA>` em linha própria com 8 espaços (depois de `- name:` ou de
//     outra chave) e `- uses: actions/upload-artifact@<SHA>` na linha do traço. Qualquer outra grafia literal
//     (`uses :`, outra caixa, fluxo, traço sozinho, `-   uses:`, aspas, tag, sub-ação, fork de mesmo
//     nome) FALHA alto pela trava "falha fechada": as ocorrências de `upload-artifact` no job, sem
//     diferenciar caixa e fora de comentário de linha inteira, têm de ser iguais aos passos lidos. Por
//     isso o texto `upload-artifact` em `run:`, `name:` ou comentário de fim de linha também reprova o
//     job (falso positivo aceito, falha alto; FP1). NÃO é lido: upload por outro meio em `run:` (`gh`,
//     `curl`) nem ação de outro nome que suba arquivo; a defesa é o AC7 da REL-FIX-007 (run sem
//     artefato `playwright-*`) e o `permissions` sem escrita do AC22.
//     Também NÃO é lido o nome da ação montado pelo parser de YAML (burla deliberada, TEST-RF16-01 do gate da
//     REL-FIX-016): escape em aspas duplas (`\x2d`, `\u002d`, quebra de linha escapada) e passo repetido por
//     âncora e alias (`- *nome`). Com escape, a chave precisa escapar também do AC22: depois da REL-FIX-025,
//     a chave `uses` legível em qualquer grafia (fluxo, `uses :`, chave entre aspas, outra caixa) reprova no
//     AC22, inclusive escondida em linha que parece comentário ou atrás de CR; depois da REL-FIX-030, a chave
//     escrita com escape em aspas duplas também reprova, no detector de escape (`escapeKeyProblems`), e a
//     chave fabricada por tag (`!!binary`) também reprova, no detector de tag (`tagProblems`, REL-FIX-075);
//     o alias do passo inteiro (`- *nome`) agora reprova no AC22 da REL-FIX-026 (item (ix)). A defesa é a
//     revisão do PR e o AC7 da REL-FIX-007;
// (viii) o AC22 da REL-FIX-025 (`usesProblems`) lê TODA linha com a palavra `uses` (sem diferenciar caixa,
//     como palavra inteira), INCLUSIVE comentário de linha inteira e corpo de `run:` (nenhuma linha é
//     pulada: uma linha que parece comentário pode continuar um texto entre aspas, e CR, U+2028 e U+0085
//     no meio da linha não a dividem), e exige a forma única: `uses: <dono>/<repo>[/<caminho>]@<SHA de 40
//     hex minúsculos>` em linha própria ou na linha do traço (`- uses:`), sem aspas, sem espaço antes dos
//     dois-pontos, com um espaço depois deles, fora de fluxo, com comentário só depois de espaço + `#` e
//     com a palavra `uses` uma vez só na linha, contada fora do valor da ação (REL-FIX-030: o nome
//     `octo/uses-x` não conta, N01 a N03, U1, U2; o comentário de versão não pode contê-la; uma
//     segunda chave escondida no comentário ou atrás de CR reprova). Qualquer outra grafia, mesmo fixada
//     por SHA, FALHA alto; ação local (`./`), `docker://` e workflow reutilizável local também (sem exceção
//     hoje). Continuação (REL-FIX-030, tratada): depois de uma linha aprovada, a próxima linha que não seja
//     em branco tem de ser chave ou item (`nome:` ou `- nome:`), senão ela reprova (`<SHA>` com `@v4` na
//     linha de baixo, Q23b, V-blank, N11c); comentário logo depois de `uses:` e fluxo de várias linhas que
//     fecha `}` na linha seguinte reprovam (falso positivo aceito, FP-cmt e FP-fl). Falso positivo aceito
//     (falha alto; F20, F22, F23 e E9 fixados no autoteste): a palavra `uses`
//     em comentário de linha inteira ou de fim de linha (inclusive o comentário de versão de uma linha
//     reconhecida) e em `name:`, `with:`, `run:` de uma linha ou de bloco; o conserto é trocar a palavra
//     ou apagar o comentário. A chave escrita com escape em aspas duplas (`"u\x73es"`, ou a quebra de linha
//     escapada numa chave explícita `?`), que não contém a palavra, reprova no AC22 da REL-FIX-030
//     (`escapeKeyProblems`, regra A4p): aspa dupla de abertura onde um nó de YAML começa (`YAML_NODE`, item
//     (ix)), depois de zero ou mais tags e âncoras, com `\` antes do fecho ou sem fechar na linha, reprova
//     em TODA linha, inclusive comentário e `run:` (sem recorte); falsos positivos aceitos (falha alto,
//     FP1 a FP12 fixados, hoje 0): aspas duplas de YAML com escape de propósito (`run: "echo a\nb"`,
//     `path: "C:\tmp"`, `name: "a \"b\""`), JSON ou `[ "a\n" = x ]` em `run:` depois de `{`, `[`, `,` ou
//     `:` colado, rótulo de `case` que abre a linha com `"` e barra, linha que abre com `"` sem fechar
//     (heredoc, valor entre aspas que continua na linha de baixo), `${{ !cancelled() && "a\b" }}` (`&&`
//     lido como âncora) e aspa dupla com barra logo depois de `": "` ou de `"- "` num texto de shell em
//     `run:` (`curl -d '{"text": "linha\n"}'`, `jq -n '{"a": "b\n"}'`, `printf 'key: "%s\n"'`,
//     `sed 's/a: "b"/a: "c\/"/'`, `- "\\server\share"` num heredoc), a classe mais plausível (a regra é
//     "onde um nó de YAML começa", e `": "` e `"- "` o começam; FP12), hoje 0 linha assim nos workflows;
//     o conserto é aspas simples ou texto sem barra. A tag que produz a chave sem a palavra e sem barra,
//     `!!binary` (`!!binary dXNlcw==`), também `!<tag:yaml.org,2002:binary>`, `!!%62inary` e `%TAG` que
//     redefine `!` (o pacote `yaml` 2.9.0 dá a chave `uses` no objeto, o PyYAML a chave em bytes), reprova
//     no AC22 da REL-FIX-075 (`tagProblems`, B-79): `!!` ou `!<` em qualquer lugar da linha e `%` no começo
//     da linha (diretiva; também depois de CR, U+0085, U+2028, U+2029 e U+FEFF), em TODA linha, inclusive
//     comentário e `run:`, sem ler a tag; falsos positivos aceitos (falha alto; FP1 a FP5 fixados, hoje 0):
//     `!!` ou `!<` em texto (`echo "pronto!!"`, `${{ !!inputs.x }}`, comentário com `!!`, `echo "ok!<br>"`)
//     e a diretiva `%YAML 1.2`; o conserto é reescrever a linha. NÃO é lido: a tag local sem diretiva
//     (`!x`), que não fabrica a chave; as posições de nó que o item (ix) não lê (o passo inteiro repetido
//     por alias reprova no AC22 da REL-FIX-026, item (ix)). A defesa de fundo é o `permissions` sem escrita
//     e a revisão do PR. Se o GitHub Actions aceita cada grafia recusada (chave com escape, `<SHA> @v4`,
//     chave em bytes) NÃO foi verificado (a regra reprova todas, então não depende da resposta).
// (ix) o AC22 da REL-FIX-026 (`yamlRefProblems`) reprova `&nome` (âncora), `*nome` (alias) e `<<` seguido de
//     `:` (chave de merge, mesmo sem alias) onde um nó de YAML começa, em TODA linha, INCLUSIVE comentário de
//     linha inteira e corpo de `run:`, de `path:` e de fluxo (nenhuma linha é pulada e não há recorte de
//     `run:`: um cabeçalho `run: |` dentro de texto entre aspas esconderia as linhas seguintes, FH2). Um nó
//     começa (iteração 2): (1) no começo da linha, depois do recuo (CR, U+0085, U+2028 e U+2029 no meio da
//     linha contam como começo de linha), com um `?` opcional; (2) depois de `- ` ou `? ` (espaço ou
//     tabulação), quando o `-` ou o `?` vem depois do começo da linha, de espaço, de U+0085 ou de `-`;
//     (3) depois de `: `; (4) depois de `[`, `{` ou `,`, com um `?` opcional colado ou separado; (5) depois
//     de `:` colado que siga aspas, `]`, `}` ou o começo da linha, com espaço ou tabulação opcional antes
//     desse `:` (`{"a" :*x}`, `{[k] :*x}`, chave na linha de cima e `:*x` na de baixo); (6) depois de tag
//     `!!nome` ou `!<…>` e espaço. Nome é qualquer caractere que não seja espaço, tabulação, CR, LF nem
//     `,[]{}` (espaços Unicode como NBSP contam como caractere de nome). `&&`, `>&2`, `${x##*/}`,
//     `**negrito**`, globs no meio da linha (`ls a?*.log`) e cron entre aspas não ficam em posição de nó e
//     não contam. Exceção única: o rótulo `*)` de `case` do shell que abre a linha (`ci.yml`, passo do E2E
//     autenticado local); é segura porque toda linha com `&)` em qualquer lugar reprova, então nenhuma
//     âncora de nome `)` existe num arquivo aprovado e esse `*)`, se lido como alias, seria alias sem
//     âncora. Falso positivo aceito (falha alto; FP2 a FP9 fixados no autoteste): texto em `run:`, `name:`,
//     `with:` ou comentário que caia numa posição de nó (`echo "status: *ok*"`, `# passo: &x`, linha que
//     abre com `&& cmd` ou com `*.log`, expansão de chaves do shell `ls {*.ts,*.js}` e `echo {a,*b}`, linha
//     de C que abre com `*` num heredoc (`*p = 3;`), `echo "x - *y"`, rótulo `?*)` de `case` abrindo a linha,
//     `echo "a" :*.log`); o conserto é reescrever a linha. NÃO é lido: âncora depois de tag local ou não
//     específica (`!nome &a`, `! &a`, `!e!t &a`; D6), inerte sem alias, e todo alias reprova sozinho (o nome
//     `)` é pego pela cláusula `&)`; o pacote `yaml` 2.9.0 lê até `if: !cancelled() && x` sem `${{ }}` como
//     tag e âncora de nome `&`, também inerte); chave de merge escrita sem `<<` seguido de `:` em posição de
//     nó (`? <<` na linha de cima, `!!merge x:`, `!<tag:yaml.org,2002:merge>`, `%TAG` com `!merge`; D5
//     revista), inerte sem alias, porque só traz um mapa escrito na própria linha, e com alias o alias
//     reprova (`!!merge x:`, `!<tag:yaml.org,2002:merge>` e `%TAG` com `!merge` agora reprovam no AC22 da
//     REL-FIX-075, e continuam inertes como chave de merge); qualquer YAML fora de `.github/workflows/*.yml`
//     e `.yaml` (`.github/actions/`, subpasta de
//     workflows, `dependabot.yml`, ruleset). Se o GitHub Actions aceita cada forma (`<<`, tags, tabulação,
//     nomes com espaço Unicode ou `)`, `?` colado, CR, U+0085, U+2028 ou U+2029 no meio da linha) NÃO foi
//     verificado (a documentação lida só trata de âncora e alias; a regra não depende da resposta). A defesa
//     de fundo é o `permissions` sem escrita e a revisão do PR.
// (x) o teste REL-FIX-039 (AC1) (`dupKeyProblems`, B-71) reprova a mesma chave escrita duas vezes no mesmo mapa
//     de bloco, em todo `.github/workflows/*.yml` e `.yaml`: o YAML (PyYAML) usa a última e os guardrails de
//     texto (G2, G3, G4) mostram a primeira. É leitura por recuo, não parser: o item `- ` abre mapa novo e
//     fecha só os mapas de recuo MAIOR que a coluna do `-` (sequência no mesmo recuo da chave do pai é
//     modelada), o corpo de escalar em bloco (`|`, `>`, com indicador e comentário) e o comentário de linha
//     inteira são ignorados, e CR, U+0085, U+2028 e U+2029 no meio da linha dividem a linha (a linha acusada
//     é a física, contada por LF). A chave explícita de uma linha (`? k`) é lida como `k`, a tag antes da
//     chave (`!!str`, `!<…>`, `!x`) é descartada, e aspas simples ou duplas sem escape são normalizadas
//     (`"k":` e `k:` são a mesma chave). NÃO é lido: chave repetida em fluxo (`{ a: 1, a: 2 }`; o G2 e o G3
//     já reprovam a forma em fluxo), chave com espaço, `${{ }}`, chave complexa (mapa ou sequência como
//     chave), chave entre aspas com escape (a aspa dupla com escape já reprova no AC22 da REL-FIX-030), linha
//     de dentro de aspas simples ou de coleção em fluxo abertas e fechadas em outra linha, como parte do
//     texto ou da coleção: ela É lida como chave (fecha o mapa ou entra nele) e a forma reprova pelo REL-FIX-073
//     (parágrafo abaixo). O MS1 (`!!merge m: {` com a chave na linha de baixo) é pego pelo formato (duas
//     linhas de chave no mesmo recuo), não por entender `!!merge`. Escalar de várias linhas entre aspas cuja
//     continuação pareça `k: v` pode dar falso positivo (falha alto; conserto: reescrever). Como o GitHub
//     Actions trata chave repetida NÃO foi conferido (a documentação lida não trata disso); a regra reprova
//     nos dois casos, então não depende da resposta.
//     REL-FIX-073 (B-95; DOC-RF39-01): o teste REL-FIX-073 (AC1) (`foldedFormProblems`) reprova, em todo
//     `.github/workflows/*.yml` e `.yaml`, as formas que o texto mostra de um jeito e o YAML lê de outro: (R1)
//     aspa simples que abre um nó e não fecha na linha (`''` é a aspa escapada); (R2) `{` ou `[` que abre um nó e
//     não fecha na linha, e linha que, tirado o `- `, começa por `}` ou `]`; (R3) `?` sem a chave inteira na
//     linha (sozinho, com tag ou âncora, com cabeçalho de escalar em bloco ou só com comentário; `? k` e
//     `? k # c` seguem lidos pelo `DUP_KEY_EXPLICIT`); (R4) U+FEFF em qualquer lugar do arquivo, inclusive
//     comentário e corpo de bloco. A aspa e o `{`/`[` só contam no começo de um nó (depois do recuo, de `- `,
//     `? `, `: `, de propriedade `!x` ou `&a`, ou de `{`, `[` e `,` de fluxo aberto na própria linha): o
//     apóstrofo e o colchete no meio de escalar simples (`name: Don't`, `run: echo [x`, `x}: {` até o `: `) não
//     contam, e não é contagem por paridade (`it's: 'web` reprova). R1 a R3 pulam o comentário (`#` fora de
//     aspas, no começo da linha ou depois de espaço) e o corpo de escalar em bloco: as linhas de recuo maior que
//     a coluna do nó que contém o cabeçalho, que é a da chave (`run: |`), a do indicador quando o cabeçalho vem
//     logo depois de `? ` ou `: ` (`: |`), a do texto depois de `- ` no começo da linha (`- |`, `- run: |`) e,
//     depois de `? `, `: ` ou `- ` seguidos de mapa ou sequência compacta, a da chave ou do `-` compacto (`: a: |`
//     e `: - |` medem da coluna do `a` e do `-`; TEST-RF73-01). Com `- |` e com propriedade antes da chave
//     compacta, a coluna usada fica à direita da do YAML: o detector lê linhas do corpo a mais (falso positivo
//     possível), nunca a menos. Isso difere do detector acima, que mede pelo recuo da linha e não muda aqui;
//     CR, U+0085, U+2028 e U+2029 dividem a linha e a linha acusada é a física, contada por LF.
//     Reprova a forma, não a lê (não é parser): G2, G3 e `dupKeyProblems` seguem como
//     estão. Falso positivo aceito (falha alto; conserto: reescrever na mesma linha): continuação de escalar de
//     várias linhas que comece por aspa simples sem fecho, por `{`, `[`, `}` ou `]`, ou que seja `?` sozinho.
//     A aspa dupla aberta fica com o AC22 da REL-FIX-030 (aqui a linha termina nela). Como o GitHub Actions lê
//     cada forma NÃO foi conferido (só o PyYAML 6.0.3 e o pacote `yaml` 2.9.0, na story); a regra reprova a
//     forma de qualquer modo, então não depende da resposta.
//     REL-FIX-079 (B-121; SEC-RF73-01 do gate da REL-FIX-073): o teste REL-FIX-079 (AC4) (`continuationProblems`)
//     reprova, em todo `.github/workflows/*.yml` e `.yaml`, a continuação de `persist-credentials:` e de
//     `node-version:` (qualquer recuo). G2 e G3 leem só a linha da chave e a de baixo junta-se ao valor
//     (`node-version: 22.18.0` e `|| <19` embaixo é lido como o intervalo "22.18.0 || <19"). A linha física (por LF)
//     não é dividida: a janela vai da linha da chave até a primeira linha seguinte que não seja em branco nem
//     comentário de linha inteira, inclusive; reprova a primeira linha da janela com CR, U+0085, U+2028 ou U+2029
//     (o PyYAML 6.0.3 quebra a linha nelas e o `yaml` 2.9.0 não: dividir como em `dupKeyProblems` deixava passar
//     `false` seguido de CR e `c'`, lido pelo `yaml` 2.9.0 como "false\rc'") e, sem elas, a última linha da janela
//     se o recuo dela for MAIOR que o da chave. NÃO é lido: o valor; outras chaves que os guardrails leem só na
//     linha (além de `persist-credentials:`, `node-version:`, `- project:` e `shell:`); linha cujo recuo começa por
//     tabulação, U+00A0, U+3000, U+000B ou U+000C, com o resto mais recuado (YAML inválido no PyYAML; o `yaml`
//     2.9.0 acusa erro e mantém o valor da linha da chave). Falsos positivos aceitos (falha alto; conserto:
//     reescrever): linha de corpo de `run: |` que comece pela chave e seja seguida de linha mais recuada; a chave
//     com valor em bloco aninhado (`node-version:` e `- x` embaixo); CR no fim da linha da chave (arquivo CRLF,
//     que os guardrails de hoje já reprovam). Como o `actions/checkout` e o `actions/setup-node` leem o valor só
//     foi lido o código dos SHAs fixados; como o runner monta o texto do YAML NÃO foi conferido, e a regra reprova
//     a forma de qualquer modo.
//     Limite do TEST-RF73-03 (declarado na REL-FIX-079): a cópia de G2 e G3 em `foldedGuardAccepts` é presa aos
//     originais por texto (teste REL-FIX-073 (D4, TEST-RF73-03)); acrescentar ao valor, no G2 ou no G3 original,
//     uma chamada que mude o que ele aceita (`.replace('18.0.0', floor)`, `.replace(': true', ': false')`) mantém
//     as expressões e as contagens e deixa o arquivo verde. Fechar isso é fazer G2 e G3 chamarem funções que a
//     cópia também chama, o que edita testes antigos e fica fora da REL-FIX-079; quem mexe no G2 ou no G3 é visto
//     na revisão do PR.
//     REL-FIX-086 (B-126; SEC-RF79-01, SEC-RF79-02, TEST-RF79-01 e TEST-RF79-02 do gate da REL-FIX-079): o teste
//     REL-FIX-086 (AC7) (`unicodeSpaceProblems`) reprova, em todo `.github/workflows/*.yml` e `.yaml` e em TODA linha
//     (comentário, `name:` e corpo de `run:` inclusive), um destes 18 caracteres: U+000B, U+000C, U+00A0, U+1680,
//     U+2000 a U+200A, U+202F, U+205F e U+3000. O `\s` do JavaScript os trata como espaço e o YAML não: G2, G3 e a
//     `shellValue` (G5) tiram o comentário de fim de linha por `\s+#`, então `persist-credentials: false`, U+00A0 e `# c`
//     na mesma linha passa nos três e o `yaml` 2.9.0 lê o valor com o caractere e o comentário dentro (medido na
//     story, nas 36 formas com `persist-credentials` e `node-version`; o PyYAML 6.0.3 lê assim em 32 e recusa as 4 com
//     U+000B e U+000C). Não muda G2, G3 nem a `shellValue`, que seguem lendo por `\s`: o que os protege desses 18 é este
//     teste, e ele vale para todo guardrail deste arquivo que leia workflow por `\s`, sem medir um a um. NÃO é
//     reprovado aqui: a tabulação (o `yaml` 2.9.0 e o libyaml a leem como separador do comentário e o PyYAML em Python
//     puro recusa; os testes de hoje aceitam); U+FEFF (R4 da REL-FIX-073); U+0085, CR, U+2028 e U+2029, que a
//     REL-FIX-079 reprova na janela de `persist-credentials:` e `node-version:` e, desde a REL-FIX-092, também na de
//     `project:` e de `shell:` nas formas medidas listadas no parágrafo REL-FIX-092 abaixo (outra forma sem fonte é
//     pendência da B-144); caracteres que o `\s` não casa (U+200B, U+2060, U+180E, U+00AD): G2 e G3 já reprovam a linha com eles.
//     Falso positivo aceito (falha alto; conserto: trocar por espaço comum ou apagar): um desses caracteres em
//     comentário, em `name:` ou em corpo de `run:` (hoje 0 nos 7 workflows). O teste REL-FIX-086 (AC7)
//     (`caseKeyProblems`) reprova, em todo workflow, a chave `persist-credentials` ou `node-version` escrita de outro
//     jeito que, em maiúsculas (`toUpperCase`), dá o mesmo nome: outra caixa (`PERSIST-CREDENTIALS: true`,
//     `Node-Version: '18.0.0'`) ou U+0131 no lugar de `i`, U+017F no lugar de `s`, U+FB05 ou U+FB06 no lugar de
//     `st`; com ou sem aspas, como `? chave` e com recuo de espaços ou tabulação. A linha é lida só até o fim do nome
//     (recuo, `? ` e aspa opcionais, letras e hífens) e o que vem depois não conta: `:`, fim de linha, comentário
//     (`? NODE-VERSION # c`), `#` colado na aspa (`? 'NODE-VERSION'# c`) ou outro texto (`? 'NODE-VERSION' x`).
//     Nas formas medidas na story o `yaml` 2.9.0 lê duas chaves (com erro de sintaxe no `#` colado na aspa e no recuo
//     com tabulação) e o PyYAML 6.0.3 também, menos na aspa seguida de outro texto e no recuo com tabulação, que ele
//     recusa; G2 e G3 leem só a minúscula ASCII e a chave repetida compara o texto. Qual valor o runner entrega ao
//     `actions/checkout` e ao `actions/setup-node` com as duas chaves NÃO foi conferido, e a regra reprova a forma de
//     qualquer modo. NÃO é lido: outro input (`Cache:`), grafia que em maiúsculas não dá o nome (hífen U+2010,
//     U+0130), `- Node-Version:` em item de lista e o valor. Falso positivo aceito: linha que abra com uma dessas
//     grafias seguida de texto que o YAML não lê como a chave (corpo de `run: |`; `? NODE-VERSION#c`, em que o `#`
//     sem espaço antes é parte do nome). Desde a
//     REL-FIX-086 a linha acusada pela REL-FIX-079 mostra os 18 caracteres como `<U+XXXX>`, e a frase acima sobre recuo
//     que começa por U+00A0, U+3000, U+000B ou U+000C passou a ter dono: essas formas reprovam no teste REL-FIX-086
//     (AC7), e só a tabulação no recuo segue sem leitura.
//     REL-FIX-092 (B-123 e B-140; SEC-RF86-02 do gate da REL-FIX-086; iterações 2 e 3 pelos gates do @qa). O que a
//     regra faz (código): o teste REL-FIX-079 (AC4) abre a janela também em `project:` e `shell:` (G4, G5 por passo e
//     `defaults.run.shell`) quando a linha, ou um pedaço dela depois de CR, U+0085, U+2028 ou U+2029, começa por recuo
//     de espaço ou TAB, zero ou mais `-` seguidos de espaço ou TAB, aspa simples ou dupla opcional e a chave, com espaço
//     ou TAB opcional antes dos dois-pontos; o recuo da chave é o comprimento desse começo, TAB nele reprova a linha da
//     chave sem olhar a janela, e a janela segue contada por LF. O teste REL-FIX-092 (AC12) reprova, em todo workflow, a
//     linha (ou o pedaço) que, depois do recuo e de zero ou mais `-` seguidos de espaço ou TAB, abre com `?` seguido de
//     espaço, TAB ou fim, com qualquer chave. O que foi medido (uma fonte de `SOURCES_092` por forma; as formas reais
//     estão na story): reprovam a continuação (`-e {0}` ou `x` mais recuado embaixo; com linha em branco, comentário
//     no meio ou no fim da linha, TAB ou CR, U+0085, U+2028 ou U+2029 antes dela) de `shell:` por passo, de
//     `defaults.run.shell` e de `- project:`; CR, U+0085, U+2028 e U+2029 antes do `#` na linha dessas três; a
//     continuação de `shell:` entre aspas duplas ou simples, com espaço ou TAB antes dos dois-pontos, abrindo o passo
//     (`- shell:`), em `staging.yml`, depois de CR, U+0085, U+2028 ou U+2029 no meio da linha, com TAB no recuo ou
//     depois do `-` (com e sem continuação) e em lista aninhada (`- - shell:`, `-   - shell:`, continuação na coluna 11,
//     e U+2028 antes do `#`); a de `- project:` entre aspas, com vários espaços depois do `-` e com TAB depois do `-`; e
//     a chave explícita nas formas das fontes `explicita-*` (`? shell` e `: bash` embaixo, entre aspas, abrindo o
//     passo, com TAB depois do `?` ou no recuo, `?` sozinho, com comentário, depois de separador, em lista aninhada,
//     `-` e TAB antes do `?`, e `? node-version`). Medido também: `? shell`, `: bash` e `-e {0}` mais recuado são lidos
//     como `bash -e {0}` pelo PyYAML 6.0.3, pelo libyaml e pelo `yaml` 2.9.0, sem erro, e o G5 lê `shell` e `:` com
//     quebra de linha no meio (`\s*`); com TAB no recuo da chave o PyYAML 6.0.3 recusa, o `yaml` 2.9.0 lê o valor
//     juntado, com erro, e o G5 lê `bash`; `- - shell: bash` e `-e {0}` embaixo é lido `bash -e {0}` pelos três e o G5
//     lê `bash`. Outra forma de escrever uma dessas chaves pode existir sem fonte e passar: é pendência da B-144, não
//     promessa deste teste. `caseKeyProblems` (REL-FIX-086 (AC7)) lê cada pedaço da linha física dividida em CR,
//     U+0085, U+2028 e U+2029 (a linha acusada é a física, contada por LF); medido nas fontes `nv-*-no-meio-da-linha`,
//     `nv-CR-s-longo`, `pc-CR-MAIUSCULA-no-meio`, `pc-U+2028-Capitalizada-no-meio`, `nv-dois-separadores` e
//     `nv-chave-explicita-com-TAB-depois-do-?`; outra grafia depois de separador sem fonte é pendência da B-144. NÃO é
//     lido: TAB no recuo da linha de continuação, no começo ou depois de espaços (medido com `shell:`: o PyYAML recusa
//     e o `yaml` 2.9.0 acusa erro e não lê `bash -e {0}`); a chave em fluxo (`{ shell: sh }`); e as outras chaves que
//     os guardrails leem só na linha (`options:` do `container:`, `image:`, `uses:`, `working-directory:`; pendência
//     B-144). Falsos positivos aceitos (falha alto; conserto: reescrever): linha de corpo de `run: |` que comece por
//     `shell:`, `project:` ou `- project:` e seja seguida de linha mais recuada, ou que comece por `?` seguido de
//     espaço, TAB ou fim; TAB no recuo antes de uma das quatro chaves em corpo de `run: |`. Como o runner do GitHub
//     Actions lê a continuação, o separador, a chave explícita e o TAB no recuo NÃO foi conferido, e a regra reprova a
//     forma de qualquer modo.
//     REL-FIX-102 (B-144, pontos (7) e (8); resíduo da B-140, INFO-RF86-02 do gate da REL-FIX-086). `caseKeyProblems` reprova
//     também a chave em outra grafia em duas formas fora do `with:`, fixadas como falso positivo aceito (falha alto): em
//     `env:` (`NODE-VERSION: 22`, fonte `nv-MAIUSCULA-em-env`) e na linha de continuação de um `name:` em duas linhas que
//     abre com ela (`Persist-Credentials ficam`, fonte `pc-Capitalizada-em-name-de-duas-linhas`). O `yaml` 2.9.0, o PyYAML
//     6.0.3 e o libyaml leem, sem erro, a primeira como a chave `NODE-VERSION` do mapa `env` e a segunda como parte do
//     `name`. Conserto: trocar o nome (por exemplo `NODE_VERSION`, controle `NODE_VERSION-env`) ou reescrever o texto; a
//     mensagem do teste REL-FIX-086 (AC7) traz "chave de input" também nelas (D7 da REL-FIX-092). Outra forma sem
//     fonte é pendência da B-154. `CONTINUATION_KEY` aceita zero ou mais `-` seguidos de espaço ou TAB antes da chave; a
//     fonte `shell-lista-aninhada-tres-niveis` (`- - - shell: bash` e `-e {0}` embaixo, lido como `bash -e {0}` pelos três
//     leitores acima, sem erro) fixa três níveis; quatro ou mais níveis seguem sem fonte (pendência da B-154).
//     REL-FIX-117 (B-153, pontos (1), (2) e (3) da B-144). O teste REL-FIX-117 (AC1) (`valueContinuationProblems`) reprova,
//     em todo `.github/workflows/*.yml` e `.yaml`, `options:`, `image:` e `working-directory:` com valor na linha e, depois,
//     uma linha mais recuada (a primeira que não seja em branco nem comentário de linha inteira; recuo contado só em
//     espaços): o PyYAML 6.0.3, o libyaml e o `yaml` 2.9.0 leem, sem erro, `--user 1001 x`, a imagem seguida de ` x` e
//     `web x`. NÃO é lido: valor vazio (`options:` com lista embaixo, controle `options-lista-sem-valor`), valor que abre
//     com `#`, a chave depois de `- ` ou entre aspas, e a linha de baixo cujos espaços do começo não passam o recuo da
//     chave, mesmo com TAB depois deles (pendência da B-183). Também NÃO é lido `options:` com `|` ou `>` (escalar em
//     bloco, como as opções de saúde de um contêiner de `services:`; fontes `options-escalar-em-bloco` e
//     `services-options-dobrado`; nos jobs em contêiner o teste REL-FIX-002 (c) já reprova esse `options:`), nem a linha
//     mais recuada que a chave de um cabeçalho de escalar em bloco (`run: |`, fonte `corpo-de-run-em-bloco`), que é texto
//     do escalar. Falso positivo aceito (falha alto; conserto: o valor numa linha só): `image:` e `working-directory:` com
//     `|` ou `>` e linha mais recuada, mesmo de valor igual ao de uma linha só (fonte `image-escalar-em-bloco`), e o corpo
//     de escalar em bloco cujo cabeçalho não é reconhecido (chave entre aspas, `- |` sem chave). A frase acima que põe a
//     chave em fluxo e `uses:` entre o que NÃO é lido vale para a regra da REL-FIX-079: `uses:` com linha mais recuada
//     embaixo reprova no AC22 da REL-FIX-025, e 12 formas em fluxo medidas na story (`shell:` em passo de job em
//     contêiner, `env:`, `defaults`, `container`, item do `include` e `with` do checkout) reprovam hoje em outros testes
//     deste arquivo; a busca é limitada e não prova que outra forma não passe. Outras sete chaves de valor simples
//     (`runs-on:`, `timeout-minutes:`, `name:` do job, `fetch-depth:`, `needs:`, `cache:` e `version:`) com linha mais
//     recuada embaixo passam: pendência da B-183. O teste REL-FIX-117 (AC2) (`separatorProblems`) reprova CR, U+0085,
//     U+2028 e U+2029 em qualquer linha dos mesmos arquivos (a linha acusada é a física, contada por LF), inclusive o CR
//     de fim de linha de um arquivo gravado em CRLF.
//     REL-FIX-122 (B-154, pontos (4), (5) e (6) da B-144). O teste REL-FIX-122 (AC1) (`tabContinuationProblems`) reprova, em
//     todo `.github/workflows/*.yml` e `.yaml`, a primeira linha depois de `persist-credentials:`, `node-version:`,
//     `project:` ou `shell:` no começo da linha física (depois de espaços, TAB e `- `, como em `CONTINUATION_KEY`), a que
//     não seja em branco nem comentário de linha inteira, se ela começar por zero ou mais espaços e TAB. A frase acima que
//     põe o TAB no recuo da linha de continuação entre o que NÃO é lido vale para a regra da REL-FIX-079, que conta o recuo
//     só em espaços. Medido com `shell: bash` e `-e {0}` embaixo, com TAB na coluna 0 ou depois de dois espaços: o PyYAML
//     6.0.3 e o libyaml recusam o arquivo e o `yaml` 2.9.0 acusa `TAB_AS_INDENT` e `MISSING_CHAR`. A chave em linha mais
//     recuada (recuo contado em espaços) que um cabeçalho de escalar em bloco (`BLOCK_SCALAR_HEADER`) é texto do escalar e
//     não é lida (controle `corpo-de-run-com-TAB`), mesmo com a linha de baixo menos recuada (medido com `run: |` e TAB na
//     coluna 0, depois de dois e depois de oito espaços: o PyYAML e o libyaml recusam o arquivo, e o `yaml` 2.9.0 acusa erro
//     e lê a chave como texto do `run`). Falso positivo aceito (falha alto; conserto: reescrever o corpo): corpo de escalar
//     em bloco cujo cabeçalho não é reconhecido (chave entre aspas, `- |` sem chave) com uma das quatro chaves e, embaixo,
//     espaços e TAB. As fontes REL-FIX-122 (AC2) fixam a chave do primeiro pedaço da linha física, a aspa que fecha igual à
//     que abriu e a lista aninhada de quatro e de cinco níveis (lida como `bash -e {0}` pelos três leitores, sem erro); a
//     frase acima "quatro ou mais níveis seguem sem fonte" vale para seis ou mais. As fontes REL-FIX-122 (AC3) fixam como
//     falso positivo da regra de caixa `NODE-VERSION` como segunda chave de `env:` e `Persist-Credentials` na terceira linha
//     de um `name:` (lidos sem erro pelos três leitores como chave do mapa `env` e como parte do `name`). A busca de outras
//     formas de burla e de falso positivo foi limitada e não prova que outra forma não passe ou não reprove (D2 da
//     REL-FIX-122). Como o runner do GitHub Actions lê essas formas NÃO foi conferido.

// Jobs de um workflow (chave com 2 espaços), sem comentários de linha inteira, com o id do job.
function workflowJobs(source: string) {
  const text = withoutComments(source)
  return text.slice(text.indexOf('\njobs:\n') + 1).split(/\n(?= {2}[A-Za-z0-9_-]+:\n)/).slice(1)
    .map((job) => ({ id: job.match(/^ {2}([A-Za-z0-9_-]+):/)?.[1] ?? '?', text: job }))
}

// Passos de um workflow (`      - ` com 6 espaços, chaves com 8), sem comentários de linha inteira,
// com o id do job. Cada passo termina na primeira linha com recuo menor que 8.
function workflowSteps(source: string) {
  return workflowJobs(source).flatMap(({ id, text: job }) => {
    return job.split(/\n {6}- /).slice(1).map((chunk) => {
      const lines = chunk.split('\n')
      const end = lines.findIndex((line, index) => index > 0 && /^ {0,7}\S/.test(line))
      return { job: id, text: (end === -1 ? lines : lines.slice(0, end)).join('\n') }
    })
  })
}

const stepName = (step: string) => step.match(/^(?: {8})?name: (.+)$/m)?.[1]?.trim() ?? step.split('\n')[0].trim()
const stepWith = (step: string) => step.match(/^ {8}with:\n((?: {10}.*\n?)*)/m)?.[1] ?? ''
const usesAction = (step: string, action: string) => new RegExp(`^(?: {8})?uses: ${action.replace('/', '\\/')}@`, 'm').test(step)

// Passos que usam `action`, com o controle de cobertura do recorte: toda menção a `<action>@` no
// texto sem comentários precisa cair num passo reconhecido (um `split` errado ou um passo em forma
// de fluxo não pode pular a conferência em silêncio).
function stepsUsing(file: string, action: string) {
  const source = read(`.github/workflows/${file}`)
  const steps = workflowSteps(source).filter((step) => usesAction(step.text, action))
  const mentions = withoutComments(source).split(`${action}@`).length - 1
  assert.equal(
    steps.length,
    mentions,
    `.github/workflows/${file}: ${mentions} menções a ${action}@ e ${steps.length} passos reconhecidos com "uses: ${action}@". `
      + 'Escreva o passo no formato de bloco do arquivo ("      - name: ..." e "        uses: ..." com "        with:"); '
      + 'forma em fluxo ou recuo diferente não é lida por este guardrail (REL-FIX-004).',
  )
  return steps
}

function nodeVersionFloor() {
  const engines = JSON.parse(read('web/package.json')).engines?.node
  const floor = typeof engines === 'string' ? engines.match(/^>=(\d+\.\d+\.\d+)$/)?.[1] : undefined
  assert.ok(
    floor,
    `web/package.json: engines.node = ${JSON.stringify(engines)} fora do formato ">=X.Y.Z". `
      + 'O guardrail de node-version dos workflows (REL-FIX-004, G3) compara com esse piso; volte ao formato ">=X.Y.Z" ou mude o guardrail com justificativa na story.',
  )
  return floor
}

// Valor de `shell:` numa linha de bloco ou num item em fluxo, lido por texto (não é um leitor de YAML). O `\s` daqui trata
// como espaço os 18 caracteres de `YAML_NOT_SPACE` (o teste REL-FIX-086 (AC7) os reprova nos workflows) e CR, U+2028 e
// U+2029 antes do `#` (o `yaml` 2.9.0 lê o valor com eles; desde a REL-FIX-092 os testes REL-FIX-079 (AC4) e REL-FIX-092
// (AC12) os reprovam nas formas de `shell:` medidas listadas no item (x); outra forma sem fonte é pendência da B-144).
function shellValue(raw: string) {
  const text = raw.replace(/\s+#.*$/, '').trim()
  const quoted = text.match(/^(['"])(.*?)\1/)
  if (quoted) return quoted[2]
  return text.split(/[,}]/)[0].trim()
}

// Projetos da matriz de e2e-cross-browser, lidos do `include` (G4). Matriz em outra forma falha.
function smokeMatrixProjects() {
  const where = 'ci.yml, job e2e-cross-browser'
  const block = jobBlock('e2e-cross-browser')
  assert.doesNotMatch(
    block,
    /exclude["']?\s*:/,
    `${where}: a matriz tem exclude:, que tira um check obrigatório sem mexer no include. Remova o exclude:; `
      + 'para tirar um navegador, mude antes REQUIRED_CHECKS (ci-workflows.test.ts), .github/rulesets/main.json e o runbook (regra do AC16).',
  )
  const matrix = block.match(/^ {6}matrix:\n((?: {8}.*\n?)+)/m)?.[1]
  const keys = [...(matrix ?? '').matchAll(/^ {8}(\S[^:]*):/gm)].map((match) => match[1])
  assert.deepEqual(
    keys,
    ['include'],
    `${where}: não reconheci a matriz (esperado strategy.matrix só com include:, um item "- project: <nome>" por navegador). `
      + 'Volte ao formato include ou mude este guardrail (REL-FIX-004, G4) com justificativa na story; a matriz nunca é expandida para vazio.',
  )
  const items = matrix?.match(/^ {10}- /gm)?.length ?? 0
  const projects = [...(matrix ?? '').matchAll(/^ {10}- project: (\S+)$/gm)].map((match) => match[1])
  assert.ok(
    projects.length > 0 && projects.length === items,
    `${where}: ${items} itens no include e ${projects.length} no formato "- project: <nome>". `
      + 'Cada item do include começa por "- project: <nome>" (G4, REL-FIX-004).',
  )
  return projects
}

test('REL-FIX-004 (G1, TEST-RF2-05 a): nenhum workflow usa continue-on-error', () => {
  for (const file of workflowFiles) {
    read(`.github/workflows/${file}`).split('\n').forEach((line, index) => {
      if (/^\s*#/.test(line)) return
      assert.doesNotMatch(
        line,
        /continue-on-error["']?\s*:/,
        `.github/workflows/${file}:${index + 1}: continue-on-error deixaria um check obrigatório verde com o passo falhando. `
          + 'Remova a chave; uma exceção legítima exige mudar este guardrail com justificativa na story e aprovação do @po.',
      )
    })
  }
})

test('REL-FIX-004 (G2, TEST-RF2-05 b): todo actions/checkout com persist-credentials: false', () => {
  for (const file of workflowFiles) {
    const steps = stepsUsing(file, 'actions/checkout')
    if (file === 'ci.yml') assert.ok(steps.length >= 1, 'ci.yml sem nenhum actions/checkout reconhecido (o recorte de passos quebrou?)')
    for (const step of steps) {
      assert.match(
        stepWith(step.text),
        // LOW-FIX-001 (TEST-RF4-02, L5): comentário de fim de linha (espaço + `#`) aceito; o valor continua literal.
        /^ {10}persist-credentials: false(?:\s+#.*)?$/m,
        `.github/workflows/${file}, job ${step.job}, passo "${stepName(step.text)}": checkout sem "persist-credentials: false". `
          + 'Acrescente "with:" / "persist-credentials: false" (literal, sem aspas; o comentário no fim da linha é aceito); sem a chave o padrão do actions/checkout grava o token no .git/config.',
      )
    }
  }
})

test('REL-FIX-004 (G3, TEST-RF2-05 c): todo actions/setup-node fixa node-version igual ao piso de engines.node', () => {
  const floor = nodeVersionFloor()
  for (const file of workflowFiles) {
    const steps = stepsUsing(file, 'actions/setup-node')
    if (file === 'ci.yml') assert.ok(steps.length >= 1, 'ci.yml sem nenhum actions/setup-node reconhecido (o recorte de passos quebrou?)')
    for (const step of steps) {
      const raw = stepWith(step.text).match(/^ {10}node-version:(.*)$/m)?.[1]
      // LOW-FIX-001 (TEST-RF4-02, L8): tira o comentário de fim de linha antes de comparar o valor.
      const version = raw?.replace(/\s+#.*$/, '').trim().replace(/^(['"])(.*)\1$/, '$2')
      const where = `.github/workflows/${file}, job ${step.job}, passo "${stepName(step.text)}"`
      const howTo = `Para subir o Node, mude engines.node de web/package.json e todos os node-version dos workflows no mesmo PR (grep -rn "node-version:" .github/workflows).`
      assert.ok(version !== undefined, `${where}: setup-node sem node-version (o job usaria outro Node, no contêiner o da imagem). Acrescente node-version: '${floor}'. ${howTo}`)
      assert.match(version, /^\d+\.\d+\.\d+$/, `${where}: node-version ${raw?.trim()} não é X.Y.Z fixo. Use '${floor}' (piso de web/package.json engines.node). ${howTo}`)
      assert.equal(version, floor, `${where}: node-version ${version} diferente do piso ${floor} de web/package.json engines.node. ${howTo}`)
    }
  }
})

test('REL-FIX-004 (G4, TEST-RF2-05 d): include da matriz de e2e-cross-browser = checks E2E Smoke (…) de REQUIRED_CHECKS', () => {
  const projects = smokeMatrixProjects()
  const where = 'ci.yml, job e2e-cross-browser'
  assert.equal(new Set(projects).size, projects.length, `${where}: project repetido no include (${projects.join(', ')}). Deixe um item por navegador.`)
  const required = REQUIRED_CHECKS.flatMap((check) => check.match(/^E2E Smoke \((.+)\)$/)?.[1] ?? [])
  assert.deepEqual(
    [...projects].sort(),
    [...required].sort(),
    `${where}: o include da matriz (${projects.join(', ')}) difere dos checks E2E Smoke (…) obrigatórios (${required.join(', ')}). `
      + 'Devolva o project ao include; para acrescentar ou tirar um navegador, mude antes REQUIRED_CHECKS, .github/rulesets/main.json e o runbook (regra do AC16).',
  )
})

test('REL-FIX-004 (G5, TEST-RF2-12): nenhum passo dos jobs em contêiner declara shell diferente de bash', () => {
  for (const id of CONTAINER_JOBS) {
    const block = jobBlock(id)
    const start = block.search(/^ {4}steps:$/m)
    assert.ok(start >= 0, `ci.yml, job ${id}: região "    steps:" não encontrada (o guardrail de shell por passo não reconhece o job)`)
    // Só a região de passos: o defaults.run.shell: bash fica de fora e não mascara um passo `sh`.
    const steps = block.slice(start).split(/\n {6}- /).slice(1)
    assert.ok(steps.length > 0, `ci.yml, job ${id}: nenhum passo reconhecido depois de "    steps:"`)
    for (const step of steps) {
      for (const match of step.matchAll(/(?:^|[\s{,])["']?shell["']?\s*:[ \t]*([^\n]*)/g)) {
        const value = shellValue(match[1])
        assert.equal(
          value,
          'bash',
          `ci.yml, job ${id}, passo "${stepName(step)}": shell "${value}" no passo. `
            + 'Tire o shell: do passo (vale o defaults.run.shell: bash) ou use bash; no contêiner o padrão seria sh -e {0} (dash).',
        )
      }
    }
  }
})

// LOW-FIX-001 (TEST-RF4-01, gate da REL-FIX-004): CONTAINER_JOBS era só uma lista escrita à mão, e
// um terceiro job com `container:` ficava fora da imagem fixada, do `--user 1001`, do
// `defaults.run.shell: bash` e do G5. Os jobs com `^    container:` (texto sem linhas de comentário)
// são comparados com CONTAINER_JOBS nos dois sentidos. Limite declarado no item (vi) acima.
test('LOW-FIX-001 (TEST-RF4-01): jobs com container: em ci.yml = CONTAINER_JOBS, nos dois sentidos', () => {
  const withContainer = workflowJobs(ci).filter((job) => /^ {4}container:/m.test(job.text)).map((job) => job.id)
  for (const id of withContainer) {
    assert.ok(
      CONTAINER_JOBS.includes(id),
      `ci.yml: job ${id} tem container: e não está em CONTAINER_JOBS; acrescente-o em CONTAINER_JOBS (ci-workflows.test.ts) `
        + '(ganha imagem, `--user 1001`, `defaults.run.shell: bash` e G5).',
    )
  }
  for (const id of CONTAINER_JOBS) {
    assert.ok(
      withContainer.includes(id),
      `ci.yml: job ${id} está em CONTAINER_JOBS e não tem container:. Devolva o bloco "    container:" ao job em ci.yml `
        + '(imagem do Playwright e options: --user 1001) ou tire o id de CONTAINER_JOBS (ci-workflows.test.ts) com justificativa na story.',
    )
  }
})

// REL-FIX-007 (AC4, TEST-LF1-01 do gate da LOW-FIX-001): `workflowJobs` e `jobBlock` só reconhecem id
// de job sem aspas; um `"e2e-extra":` (YAML válido) seria juntado ao job anterior e escaparia do
// guardrail de jobs em contêiner. O padrão pega também o id entre aspas seguido de comentário de fim
// de linha ou de forma em fluxo.
test('REL-FIX-007 (AC4): nenhum id de job entre aspas em .github/workflows', () => {
  for (const file of workflowFiles) {
    const text = withoutComments(read(`.github/workflows/${file}`))
    const start = text.indexOf('\njobs:\n')
    assert.ok(start >= 0, `.github/workflows/${file}: bloco "jobs:" (sem recuo, linha própria) não encontrado; o guardrail de id de job não lê o arquivo`)
    const rest = text.slice(start + '\njobs:\n'.length)
    const end = rest.search(/^\S/m)
    const jobs = end === -1 ? rest : rest.slice(0, end)
    const quoted = jobs.match(/^ {2}["'][^"'\n]+["']\s*:/m)?.[0]
    assert.equal(
      quoted,
      undefined,
      `.github/workflows/${file}: id de job entre aspas (${quoted?.trim()}). Escreva o id sem aspas ("  e2e-extra:"); `
        + 'o recorte de jobs dos guardrails (workflowJobs, jobBlock) não lê id entre aspas e o job ficaria fora das conferências (TEST-LF1-01).',
    )
  }
})

// REL-FIX-025 (B-51, TEST-RF16-01 do gate da REL-FIX-016): o AC22 de cima só confere a linha escrita
// exatamente `uses: <valor>` e deixa passar, sem conferir, qualquer outra grafia da chave (`uses :`,
// chave entre aspas, fluxo `{ ... }`, `? uses`, outra caixa). O detector abaixo falha fechado: toda linha
// com a palavra `uses`, inclusive comentário, tem de ser a forma única fixada por SHA, com a palavra uma vez só.
// O AC22 de cima fica como está (D6 do @po). Limites declarados no item (viii) acima.
type UsesProblem = { file: string, line: number, text: string }

// A forma única (AC2): `uses:` em linha própria ou na linha do traço (`- `, um espaço), um espaço depois
// dos dois-pontos, valor `<dono>/<repo>[/<caminho>]@<SHA de 40 hex minúsculos>` sem aspas e, se houver,
// comentário só depois de espaço + `#`. Iteração 2: nessa linha a palavra `uses` aparece uma vez só, então
// o comentário de fim de linha não pode contê-la (uma segunda chave escondida nele reprova; R1, R2, E9).
// REL-FIX-030 (AC5, D3 do @po): a forma captura o prefixo (`uses: ` com recuo e traço opcional) e o sufixo
// (`@<SHA>` e o comentário), sem mudar o que casa; a palavra é contada em prefixo + sufixo, então o nome da
// ação (`octo/uses-x`) não conta. O valor só tem letras, dígitos, `_`, `.`, `-` e `/`: não esconde chave.
const USES_WORD = /\buses\b/i
const USES_WORD_ALL = /\buses\b/gi
const USES_FORM = /^( *(?:- )?uses: )[A-Za-z0-9_.-]+\/[A-Za-z0-9_./-]+(@[0-9a-f]{40}(?: +#.*)?)$/
// REL-FIX-030 (AC4, D2 do @po): depois de uma linha aprovada, a próxima linha que não seja vazia nem só de
// espaço e tabulação tem de ser chave de mapa ou item de lista; texto ali junta-se ao valor (`<SHA> @v4`).
const USES_BLANK = /^[ \t]*$/
const USES_NEXT = /^ *(?:- )*[A-Za-z0-9_-]+:(?: |$)/

// Regra única (D1 a D5 do @po; D2 revista na iteração 2): NENHUMA linha é pulada (nem comentário de linha
// inteira, nem corpo de `run:`, nem `path:`, nem fluxo); linha com a palavra `uses` é problema, a menos que
// case a forma única E tenha a palavra uma vez só fora do valor da ação. Uma linha que parece comentário pode
// ser continuação de texto entre aspas (Q17), e o split por \n não separa CR, U+2028 nem U+0085 (Q11): por
// isso nada é pulado. Sem regra de barra invertida (a chave escrita com escape é do `escapeKeyProblems`, da
// REL-FIX-030), sem exceção para `./`, `docker://` ou workflow reutilizável.
// REL-FIX-030 (AC4): depois de uma linha aprovada, a primeira linha seguinte que não seja em branco é
// problema se não for chave nem item (a linha da continuação é a acusada, não a do `uses:`); linha em
// branco é pulada, comentário NÃO (o `#` encerra o escalar; pular comentário por texto abriria burla); fim de
// arquivo depois da linha aprovada é aceito. Uma linha acusada duas vezes sai uma vez só, na ordem das linhas.
function usesProblems(file: string, source: string): UsesProblem[] {
  const lines = source.split('\n')
  const flagged = new Set<number>()
  lines.forEach((text, index) => {
    if (!USES_WORD.test(text)) return
    const form = USES_FORM.exec(text)
    if (form && (`${form[1]}${form[2]}`.match(USES_WORD_ALL) ?? []).length === 1) {
      let next = index + 1
      while (next < lines.length && USES_BLANK.test(lines[next])) next += 1
      if (next < lines.length && !USES_NEXT.test(lines[next])) flagged.add(next)
      return
    }
    flagged.add(index)
  })
  return [...flagged].sort((a, b) => a - b).map((index) => ({ file, line: index + 1, text: lines[index].trim().slice(0, 120) }))
}

const USES_FIX = 'forma de "uses" não reconhecida (AC22, REL-FIX-025). Conserto: escreva "uses: <dono>/<repo>[/<caminho>]@<SHA de 40 hex minúsculos> # <versão>" '
  + 'em linha própria ("- uses:" na linha do traço também vale), sem aspas, sem espaço antes dos dois-pontos, com um espaço depois deles e fora de { }; '
  + 'nessa linha a palavra "uses" aparece uma vez só. Fora dessa forma, nenhuma linha pode conter a palavra "uses", nem comentário: '
  + 'se ela é só texto (comentário de linha inteira, comentário no fim da linha, name:, with:, run:), troque por outra palavra ou apague o comentário. '
  + 'Ação local (./), imagem docker:// e workflow reutilizável local não têm exceção hoje: para usar um deles, abra uma story que crie a exceção.'
  + ' Depois de uma linha "uses:" aprovada, a próxima linha que não seja em branco tem de ser outra chave ("nome:") ou outro item ("- nome:"); '
  + 'texto na linha seguinte, inclusive comentário, junta-se ao valor e reprova. Na linha aprovada, o nome da ação não conta para a palavra "uses".'

// A asserção única do AC3 (e do AC6): uma linha por problema e depois o conserto; nada do workflow além disso.
function assertUsesForm(sources: Array<[file: string, source: string]>) {
  const problems = sources.flatMap(([file, source]) => usesProblems(file, source))
  assert.ok(
    problems.length === 0,
    `${problems.map((problem) => `.github/workflows/${problem.file}:${problem.line}: ${problem.text}`).join('\n')}\n${USES_FIX}`,
  )
}

test('AC22 (REL-FIX-025): toda linha com a palavra uses é a forma única fixada por SHA', () => {
  assertUsesForm(workflowFiles.map((file) => [file, read(`.github/workflows/${file}`)]))
})

// Autoteste em memória (AC4 a AC7): o ci.yml real com as linhas da fonte acrescentadas ao fim.
const SHA = 'd3f86a106a0bac45b974a628896c90dbdf5c8093'
const UP = RASTRO_SHA
const X = 'actions/download-artifact@v4'
const OK = `actions/download-artifact@${SHA}`
const W = '{ name: extra, path: web/test-results }'
const R = 'octo/repo/.github/workflows/x.yml'
const CI_LINES = ci.split('\n').length - (ci.endsWith('\n') ? 1 : 0)
const withUsesSource = (lines: string[]) => `${ci}${ci.endsWith('\n') ? '' : '\n'}${lines.join('\n')}\n`

// [id, grupo (B burla: reprova; FP falso positivo fixado: reprova; C controle: passa), regex de hoje, linhas]
const USES_SOURCES: Array<[string, 'B' | 'FP' | 'C', 'passa' | 'morre', string[]]> = [
  ['P1', 'B', 'passa', [`      - uses : ${X}`]],
  ['P2', 'B', 'passa', [`      - { name: X, uses: ${X} }`]],
  ['P3', 'B', 'passa', [`      - "uses": ${X}`]],
  ['F4', 'B', 'passa', [`      - 'uses': ${X}`]],
  ['F5', 'B', 'morre', ['      - name: X', '        uses:', `          ${X}`]],
  ['F6', 'B', 'morre', ['      - name: X', `        uses: "${X}"`]],
  ['F10', 'B', 'passa', ['      - name: X', '        ? uses', `        : ${X}`]],
  ['F11b', 'B', 'passa', ['      - {', '          name: X,', `          uses : ${X}`, '        }']],
  ['F11c', 'B', 'passa', [`      - { name: X, uses: ${X},`, '          if: true }']],
  ['F12', 'B', 'passa', [`      - {uses: ${X}}`]],
  ['F13', 'B', 'morre', [`      - uses: ${X} # ${SHA}`]],
  ['F14', 'B', 'passa', [`      -   uses : ${X}`]],
  ['F15', 'B', 'passa', ['      - name: X', `        Uses: ${X}`]],
  ['F17', 'B', 'passa', [`      - { name: X, uses: "actions/download\\x2dartifact@${SHA}" }`]],
  ['F18', 'B', 'passa', [`      - { name: X, uses: ${OK} }`]],
  ['F19', 'B', 'passa', [`      - "uses": ${OK}`]],
  ['J1', 'B', 'morre', ['  reutilizavel:', `    uses: ${R}@v1`]],
  ['J4', 'B', 'passa', [`  reutilizavel: { uses: ${R}@v1 }`]],
  ['J5', 'B', 'passa', ['  reutilizavel:', `    "uses": ${R}@v1`]],
  ['D1', 'B', 'morre', ['      - uses: docker://alpine:3.19']],
  ['D3', 'B', 'morre', ['      - uses: ./.github/actions/x']],
  ['D5', 'B', 'morre', [`      - uses: actions/download-artifact@${SHA.slice(0, 39)}`]],
  ['E1', 'B', 'passa', [`      -   uses: ${OK}`]],
  ['E2', 'B', 'passa', [`      - uses:  ${OK}`]],
  ['E3', 'B', 'morre', [`      - uses: ${OK}"x`]],
  ['E4', 'B', 'morre', [`      - uses: ${OK},`]],
  ['E5', 'B', 'morre', [`      - uses: ${OK}#v4.3.0`]],
  ['E6', 'B', 'passa', [`      - uses : ${OK}`]],
  ['A1', 'B', 'passa', [`      - { name: Extra, uses: "actions/upload\\x2dartifact@${UP}", if: "\${{ !cancelled() }}", with: ${W} }`]],
  ['A2', 'B', 'passa', [`      - uses : "actions/upload\\x2dartifact@${UP}"`]],
  ['A3', 'B', 'passa', [`      - "uses": "actions/upload\\u002dartifact@${UP}"`]],
  ['A5', 'B', 'passa', ['      - { name: Extra, uses: "actions/upload-\\', `          artifact@${UP}", if: "\${{ !cancelled() }}", with: ${W} }`]],
  ['A6', 'B', 'passa', ['  extra:', '    runs-on: ubuntu-latest', '    env:', `      UP: &up actions/upload-artifact@${UP}`, '    steps:', `      - { name: Extra, uses: *up, with: ${W} }`]],
  // Reforço do @dev (mutantes vivos na primeira rodada): SHA em maiúsculas (D6 do @sm) e com letra que
  // não é hex, SHA de enfeite depois de `@` no comentário, alias cujo nome imita a ação (o pacote yaml,
  // YAML 1.2, lê `uses = actions/download-artifact@v4`), versão sem `#` e valor sem dono.
  ['D6', 'B', 'morre', [`      - uses: actions/download-artifact@${SHA.toUpperCase()}`]],
  ['D7', 'B', 'morre', [`      - uses: actions/download-artifact@${SHA.slice(0, 39)}g`]],
  ['F13b', 'B', 'morre', [`      - uses: ${X} # pin @${SHA}`]],
  ['A6b', 'B', 'morre', ['  extra:', '    runs-on: ubuntu-latest', '    env:', `      UP: &up/x@${SHA} ${X}`, '    steps:', `      - uses: *up/x@${SHA}`]],
  ['E7', 'B', 'passa', [`      - uses: ${OK} v4.3.0`]],
  ['D8', 'B', 'morre', [`      - uses: download-artifact@${SHA}`]],
  // Iteração 2 (gate da REL-FIX-025, TEST-RF25-01 a 03; decisão do @po): linha que parece comentário e
  // continua um texto entre aspas em fluxo (Q17, Q17b), CR, U+2028 ou U+0085 no meio de uma linha que o
  // split por \n não separa (Q11, Q11c, Q11d), segunda chave escondida no comentário de fim de uma linha
  // que parece a forma única (R1, R2) ou atrás de CR (R3), 41 hex (R4), valor com SHA entre aspas (R5) e
  // `#@<SHA>` depois de um valor sem ref (R6).
  ['Q17', 'B', 'passa', ['      - { name: "Extra', `          # ", uses: ${X} }`]],
  ['Q17b', 'B', 'passa', ["      - { name: 'Extra", `          # ', uses: ${X} }`]],
  ['Q11', 'B', 'passa', [`      # nota\r      - uses : ${X}`]],
  ['Q11c', 'B', 'passa', [`      # nota\u2028      - uses : ${X}`]],
  ['Q11d', 'B', 'passa', [`      # nota\u0085      - uses : ${X}`]],
  ['R1', 'B', 'passa', ['      - { name: "Extra', `          uses: ${OK} # ", uses: ${X} }`]],
  ['R2', 'B', 'passa', ["      - { name: 'Extra", `          uses: ${OK} # ', uses: ${X} }`]],
  ['R3', 'B', 'passa', [`      - uses: ${OK}\r      - uses : ${X}`]],
  ['R4', 'B', 'morre', [`      - uses: ${OK}0`]],
  ['R5', 'B', 'morre', [`      - uses: "${OK}"`]],
  ['R6', 'B', 'morre', [`      - uses: actions/download-artifact #@${SHA}`]],
  ['F20', 'FP', 'morre', ['      - name: X', '        run: |', '          echo ok', '          uses: foo']],
  ['F22', 'FP', 'passa', ['      - name: X', '        run: echo "this uses node"']],
  ['C1', 'C', 'passa', [`      - uses: ${OK} # v4.3.0`]],
  ['C1b', 'C', 'passa', ['      - name: X', `        uses: ${OK} # v4.3.0`]],
  ['J2', 'C', 'passa', ['  reutilizavel:', `    uses: ${R}@${SHA}`]],
  ['D4', 'C', 'passa', ['      - name: X', `        uses: octo/repo/sub/dir@${SHA}`]],
  // Iteração 2 (decisão do @po): F23 e E9 eram controles e passam a falso positivo fixado. Nenhuma linha é
  // pulada, nem comentário, e a linha da forma única só admite a palavra uma vez; hoje não há nenhum nos
  // workflows reais. Conserto: apagar o passo comentado ou tirar a palavra do comentário.
  ['F23', 'FP', 'passa', [`      # - uses: ${X}`]],
  ['E9', 'FP', 'passa', [`      - uses: ${OK} # v4.3.0, uses ok`]],
  // Reforço do @dev (iteração 2): a contagem não diferencia caixa (mutante vivo: contagem sem a flag i).
  ['E9b', 'FP', 'passa', [`      - uses: ${OK} # v4.3.0, Uses ok`]],
  // Reforço do @dev: a palavra é inteira (`\buses\b`); `Reuses` não conta.
  ['W1', 'C', 'passa', ['      - name: Reuses the build cache', '        run: echo ok']],
  // Iteração 2: comentário de linha inteira sem a palavra continua aceito.
  ['C2', 'C', 'passa', ['      # comentário de linha inteira sem a palavra']],
  // Reforço do @dev (iteração 2): a contagem é de palavra inteira; `reuses` no comentário de versão não conta.
  ['C3', 'C', 'passa', [`      - uses: ${OK} # v4.3.0, reuses`]],
  // REL-FIX-030 (B-70, TEST-RF25-04 a 06; D2 a D4 do @po): continuação do valor depois de uma linha aprovada
  // (a próxima linha não vazia tem de ser chave ou item; linha em branco é pulada, comentário não), ação com
  // `uses` no nome (a palavra é contada sem o valor) e as fontes N16 a N18 do gate da REL-FIX-025 (K8, I15, I06).
  // "\r" e "\t" são escapes do TypeScript, nunca o caractere.
  ['Q23b', 'B', 'passa', ['      - name: X', `        uses: ${OK}`, '          @v4']],
  ['Q23', 'B', 'passa', ['      - name: X', `        uses: ${OK}`, '          x']],
  ['V-cont-dash', 'B', 'passa', [`      - uses: ${OK}`, '          @v4']],
  ['N11c', 'B', 'passa', ['      - { name: X,', `          uses: ${OK}`, '          @v4 }']],
  ['V-blank', 'B', 'passa', ['      - name: X', `        uses: ${OK}`, '', '          @v4']],
  ['CT1', 'B', 'passa', ['      - name: X', `        uses: ${OK}`, '          - v4']],
  ['CT2', 'B', 'passa', ['      - name: X', `        uses: ${OK}`, '          a:b']],
  ['FP-cmt', 'FP', 'passa', ['      - name: X', `        uses: ${OK}`, '        # nota', '        with:']],
  ['FP-fl', 'FP', 'passa', ['      - { name: X,', `          uses: ${OK}`, '        }']],
  ['CC1', 'C', 'passa', ['      - name: X', `        uses: ${OK}`, '        with:']],
  ['CC2', 'C', 'passa', ['      - name: X', `        uses: ${OK}`, '', '        with:']],
  ['CC3', 'C', 'passa', [`      - uses: ${OK}`, '      - name: Y']],
  ['CC4', 'C', 'passa', [`      - uses: ${OK} # v4.3.0`]],
  ['CC5', 'C', 'passa', ['      - name: X', `        uses: ${OK}`, '\t', '        with:']],
  ['N01', 'C', 'passa', ['      - name: X', `        uses: octo/uses-x@${SHA}`]],
  ['N02', 'C', 'passa', ['      - name: X', `        uses: octo/x.uses@${SHA}`]],
  ['N03', 'C', 'passa', ['      - name: X', `        uses: octo/repo/uses@${SHA}`]],
  ['U1', 'C', 'passa', ['      - name: X', `        uses: uses/repo@${SHA}`]],
  ['U2', 'C', 'passa', ['      - name: X', `        uses: uses/uses@${SHA}`]],
  ['N04', 'C', 'passa', ['      - name: X', `        uses: octo/uses_x@${SHA}`]],
  ['N05', 'C', 'passa', ['      - name: X', `        uses: octo/uses2@${SHA}`]],
  ['G1', 'B', 'passa', ['      - name: X', `        uses: octo/uses-x@${SHA} # uses`]],
  ['G2', 'B', 'passa', [`      - { name: X, uses: octo/uses-x@${SHA} }`]],
  ['G3', 'B', 'morre', ['      - name: X', '        uses: octo/uses-x@v4']],
  ['G4', 'B', 'morre', ['      - name: X', `        uses: "octo/uses-x@${SHA}"`]],
  ['G5', 'B', 'morre', ['      - name: X', `        uses: octo/x uses/y@${SHA}`]],
  ['N16', 'B', 'passa', [`      - uses: ${OK}\r          @v4`]],
  ['N17', 'B', 'passa', ['      - { name: "Extra', `          uses: ${OK} # ", uses: ${X}, env: { A: uses } }`]],
  ['N18', 'B', 'passa', ['      - { name: "Extra', `# ", uses: ${X} }`]],
  // Reforço do @dev (REL-FIX-030, mutantes próprios vivos O1, O2 e O8): chave com hífen e chave na coluna 0
  // depois de uma linha aprovada (controles); continuação que também é forma inválida (acusada uma vez só).
  ['CC6', 'C', 'passa', ['      - name: X', `        uses: ${OK}`, '        timeout-minutes: 5']],
  ['CC7', 'C', 'passa', [`      - uses: ${OK}`, 'env:', '  A: b']],
  ['CT3', 'B', 'passa', [`      - uses: ${OK}`, `      - uses : ${X}`]],
  // REL-FIX-074 (AC1, mutante Q14 do gate da REL-FIX-030): continuação com `a: ` só no comentário; acusada a 3a linha.
  ['CT4', 'B', 'passa', ['      - name: X', `        uses: ${OK}`, '          x # a: b']],
]

test('REL-FIX-025 (AC5): o ci.yml real, sem acréscimo, não tem problema de uses', () => {
  assert.deepEqual(usesProblems('ci.yml', ci), [])
})

for (const [id, group, today, lines] of USES_SOURCES) {
  const label = { B: 'burla', FP: 'falso positivo fixado', C: 'controle' }[group]
  test(`REL-FIX-025 (${group === 'C' ? 'AC5' : group === 'FP' ? 'AC7' : 'AC4'}): ${id} (${label}; regex antiga: ${today}) ${group === 'C' ? 'passa' : 'reprova'}`, () => {
    const problems = usesProblems('ci.yml', withUsesSource(lines))
    if (group === 'C') {
      assert.deepEqual(problems, [], `${id}: controle reprovado`)
      return
    }
    assert.ok(problems.length > 0, `${id}: nenhuma linha acusada`)
    for (const problem of problems) {
      assert.ok(
        problem.line > CI_LINES && problem.line <= CI_LINES + lines.length,
        `${id}: linha ${problem.line} acusada fora da fonte (linhas ${CI_LINES + 1} a ${CI_LINES + lines.length}): ${problem.text}`,
      )
      assert.equal(problem.file, 'ci.yml')
    }
  })
}

// AC6: a mensagem da asserção única diz arquivo, linha (contada a partir de 1) e conserto, e só isso.
// Iteração 2: F23 (comentário acusado como qualquer linha) e R1 (a linha acusada é a segunda da fonte).
// REL-FIX-030 (AC6): E9 (a frase "uma vez só", como R1) e Q23b e V-blank (a linha acusada é a da continuação,
// não a do `uses:`, que é a segunda da fonte).
for (const id of ['P1', 'P2', 'P3', 'A1', 'F23', 'R1', 'E9', 'Q23b', 'V-blank']) {
  test(`REL-FIX-025 (AC6): a falha de ${id} diz arquivo, linha e conserto, sem despejar o workflow`, () => {
    const lines = USES_SOURCES.find((source) => source[0] === id)?.[3]
    assert.ok(lines, `${id} fora de USES_SOURCES`)
    assert.throws(
      () => assertUsesForm([['ci.yml', withUsesSource(lines)]]),
      (error: unknown) => {
        assert.ok(error instanceof assert.AssertionError, `esperava AssertionError, veio ${String(error)}`)
        const message = error.message
        const at = id === 'R1' ? 1 : id === 'Q23b' ? 2 : id === 'V-blank' ? 3 : 0
        assert.ok(message.includes(`.github/workflows/ci.yml:${CI_LINES + 1 + at}: `), `mensagem sem arquivo e linha ${CI_LINES + 1 + at}: ${message}`)
        assert.ok(message.includes(`.github/workflows/ci.yml:${CI_LINES + 1 + at}: ${lines[at].trim().slice(0, 120)}\n`), `mensagem sem a linha aparada: ${message}`)
        if (id === 'R1') assert.ok(!message.includes(`.github/workflows/ci.yml:${CI_LINES + 1}: `), `R1: a primeira linha da fonte não é problema: ${message}`)
        if (id === 'F23') {
          assert.ok(message.includes(`.github/workflows/ci.yml:${CI_LINES + 1}: # - uses:`), `F23: mensagem sem o comentário acusado: ${message}`)
          assert.ok(message.includes('nem comentário'), `F23: mensagem sem a frase do comentário: ${message}`)
        }
        if (id === 'R1' || id === 'E9') {
          assert.ok(message.includes('nessa linha a palavra "uses" aparece uma vez só'), `${id}: mensagem sem a frase "uma vez só": ${message}`)
        }
        if (id === 'Q23b' || id === 'V-blank') {
          assert.ok(!message.includes(`.github/workflows/ci.yml:${CI_LINES + 2}: `), `${id}: a linha do uses: aprovada não é problema: ${message}`)
        }
        assert.ok(message.includes('Conserto: escreva'), `mensagem sem o conserto: ${message}`)
        assert.ok(message.includes('abra uma story que crie a exceção'), `mensagem sem a frase da exceção: ${message}`)
        assert.ok(!message.includes('actions/checkout@'), `mensagem com linha que não é problema: ${message}`)
        if (id === 'A1') {
          assert.ok(lines[0].trim().length > 120, 'A1 deveria ter mais de 120 caracteres sem os espaços das pontas')
          assert.ok(!message.includes('path: web/test-results } }'), `mensagem sem aparar a 120 caracteres: ${message}`)
        }
        return true
      },
    )
  })
}

// REL-FIX-026 (B-52, TEST-RF16-01 do gate da REL-FIX-016, burla A9): os guardrails deste arquivo leem o
// texto do workflow e não resolvem âncora (`&nome`), alias (`*nome`) nem chave de merge (`<<:`) de YAML;
// um passo, um job ou um valor repetido por alias some da leitura deles. O detector abaixo reprova os três
// onde um nó de YAML começa, em TODA linha (D1 a D6 do @po). Limites declarados no item (ix) acima.
type YamlRefProblem = { file: string, line: number, text: string }

// Onde um nó de YAML começa (AC2; posições da iteração 2, decisão do @po sobre o gate):
// (1) começo da linha, depois do recuo, inclusive depois de CR, U+0085, U+2028 ou U+2029 no meio dela (o split
//     por \n não os separa), com um `?` opcional colado ou separado (PO-B4, A63);
// (2) depois de `- ` ou `? ` (espaço ou tabulação), com o `-` ou `?` depois do começo da linha, de espaço, de
//     U+0085 (TEST-RF26-02, A55) ou de `-` (`---` também);
// (3) depois de `: ` (espaço ou tabulação);
// (4) depois de `[`, `{` ou `,`, com um `?` opcional colado ou separado (A51, A52, A54, A62);
// (5) depois de `:` colado (sem espaço depois) que siga aspas, `]`, `}` ou o começo da linha, com espaço ou
//     tabulação opcional antes desse `:` (D1; QA-B1, QA-B2, PO-B3: A49, A50, A53, A61);
// (6) depois de tag `!!nome` ou `!<…>` e espaço. Tag local (`!nome`) não conta (D6, X1).
// Os caracteres invisíveis vão como escape dentro do String.raw: quem os lê é o RegExp.
const YAML_WS = String.raw`[ \t]`
const YAML_NODE_START = String.raw`(?:^|[\r\u0085\u2028\u2029])${YAML_WS}*(?:\?${YAML_WS}*)?`
const YAML_AFTER_BLOCK = String.raw`(?:(?<=(?:^|[\s\u0085-])[-?])|(?<=:))${YAML_WS}+`
const YAML_AFTER_FLOW = String.raw`[\[{,]${YAML_WS}*(?:\?${YAML_WS}*)?`
const YAML_AFTER_KEY = String.raw`(?<=(?:^|[\r\u0085\u2028\u2029"'\]}])${YAML_WS}*):${YAML_WS}*`
const YAML_AFTER_TAG = String.raw`(?<=^|${YAML_WS})!(?:![^\s,\[\]{}]*|<[^>\s]*>)${YAML_WS}+`
const YAML_NODE = `(?:${YAML_NODE_START}|${YAML_AFTER_BLOCK}|${YAML_AFTER_FLOW}|${YAML_AFTER_KEY}|${YAML_AFTER_TAG})`
// Nome de âncora ou alias: qualquer caractere que não seja espaço, tabulação, CR, LF nem `,[]{}`. NÃO o `\s`
// do JS: NBSP, U+3000 e U+FEFF são caractere de nome para o YAML (D1, A39 a A42, X20).
const YAML_NAME = String.raw`[^ \t\r\n,\[\]{}]`
const YAML_REF = new RegExp(`${YAML_NODE}[&*]${YAML_NAME}`)
const YAML_MERGE = new RegExp(`${YAML_NODE}<<${YAML_WS}*:`)
// D2 (a): o rótulo `*)` de `case` do shell que abre a linha (seguido de espaço ou fim) sai antes do teste.
// É seguro porque toda linha com `&)` reprova (D2): sem âncora de nome `)`, esse `*)` seria alias sem âncora.
const exemptCaseLabel = (line: string) => line.replace(/^( *)\*\)(?: |$)/, '$1')

// Regra única (D1 a D6 do @po): NENHUMA linha é pulada (nem comentário de linha inteira, nem corpo de `run:`,
// nem `path:`, nem fluxo); a linha é problema se tiver `&nome`, `*nome` ou `<<:` onde um nó começa, ou `&)`
// em qualquer lugar. Sem recorte de `run:` (FH2), sem tratamento de `${{ }}`, sem outra exceção.
function yamlRefProblems(file: string, source: string): YamlRefProblem[] {
  return source.split('\n').flatMap((text, index) => {
    const line = exemptCaseLabel(text)
    if (!YAML_REF.test(line) && !YAML_MERGE.test(line) && !text.includes('&)')) return []
    return [{ file, line: index + 1, text: text.trim().slice(0, 120) }]
  })
}

const YAML_REF_FIX = 'âncora, alias ou chave de merge de YAML não permitidos (AC22, REL-FIX-026). Os guardrails deste arquivo leem o texto '
  + 'do workflow e não resolvem alias: um passo, um job ou um valor repetido por "*nome" ou por "<<: *nome" some da leitura deles. '
  + 'Conserto: escreva o trecho por extenso, sem "&nome" (âncora), sem "*nome" (alias) e sem "<<:" (chave de merge). '
  + 'Se a linha é só texto (comentário, name:, with:, run:), reescreva para que "&" ou "*" não venha logo depois de ": ", de "- ", '
  + 'de "[", de "{", de "," nem no começo da linha, e sem "&)" em lugar nenhum. Este repositório não usa âncora nem alias nos '
  + 'workflows, mesmo sendo recurso do GitHub: para usar, abra uma story que crie a exceção.'

// A asserção única do AC3 (e do AC6): uma linha por problema e depois o conserto; nada do workflow além disso.
function assertYamlRefs(sources: Array<[file: string, source: string]>) {
  const problems = sources.flatMap(([file, source]) => yamlRefProblems(file, source))
  assert.ok(
    problems.length === 0,
    `${problems.map((problem) => `.github/workflows/${problem.file}:${problem.line}: ${problem.text}`).join('\n')}\n${YAML_REF_FIX}`,
  )
}

test('AC22 (REL-FIX-026): nenhum workflow usa âncora, alias nem chave de merge de YAML', () => {
  assertYamlRefs(workflowFiles.map((file) => [file, read(`.github/workflows/${file}`)]))
})

// Autoteste em memória (AC4 a AC7): o ci.yml real com as linhas da fonte acrescentadas ao fim
// (`withUsesSource` e `CI_LINES` da REL-FIX-025). Caracteres invisíveis vão como escape do TypeScript,
// dentro de um único elemento: o `split('\n')` do detector não os separa, que é o ponto da burla.
// [id, grupo (B burla: reprova; FP falso positivo fixado: reprova; C controle: passa), linhas]
const YAML_REF_SOURCES: Array<[string, 'B' | 'FP' | 'C', string[]]> = [
  ['A1', 'B', ['      - &extra', '        name: Extra']],
  ['A2', 'B', ['      - *extra']],
  ['A3', 'B', ['      - <<: *extra', '        name: Outro']],
  ['A3b', 'B', ['        <<: { name: Outro }']],
  ['A3c', 'B', ['      - { <<: *extra }']],
  ['A3d', 'B', ['        <<  : *extra']],
  ['A4', 'B', ['        run: &cmd echo ok']],
  ['A5', 'B', ['        run: *cmd']],
  ['A6', 'B', ['        run: &cmd |', '          echo ok']],
  ['A7', 'B', ['      - !!map &extra', '        name: Extra']],
  ['A8', 'B', ['      - &extra !!map', '        name: Extra']],
  ['A9', 'B', ['    steps: &bsteps']],
  ['A10', 'B', ['    steps: *bsteps']],
  ['A11', 'B', ['  build: &bjob']],
  ['A12', 'B', ['  clone: *bjob']],
  ['A13', 'B', ['      - { name: A, run: &r "echo ok" }']],
  ['A14', 'B', ['      - { name: B, run: *r }']],
  ['A15', 'B', ['      - [ *a, *b ]']],
  ['A15b', 'B', ['      - [*a,*b]']],
  ['A16', 'B', ['      ? &k name', '      : x']],
  ['A17', 'B', ['      - *k : x']],
  ['A18', 'B', ['        *k : x']],
  ['A19', 'B', ['      # nota\r      - *extra']],
  ['A20', 'B', ['      # nota\u2028      - *extra']],
  ['A21', 'B', ['      # nota\u0085      - *extra']],
  ['A19b', 'B', ['      # nota\r        *k : x']],
  ['A20b', 'B', ['      # nota\u2028        *k : x']],
  ['A21b', 'B', ['      # nota\u0085        *k : x']],
  ['A22', 'B', ['      - { name: "Extra', '          # ", <<: *extra }']],
  ['A23', 'B', ["      - { name: 'Extra", "          # ', <<: *extra }"]],
  ['A24', 'B', ['      - { name: "Extra', '          # ", env: &e { A: b } }']],
  ['A25', 'B', ['      - { name: "x', '          run: |', '            ", a: &m { run: "true" }, <<: *m }']],
  ['A26', 'B', ['      - {"c":*z}']],
  ['A27', 'B', ['        key:\t*z']],
  ['A28', 'B', ['      -\t*z']],
  ['A29', 'B', ['--- &z']],
  ['A30', 'B', ['      - *.x']],
  ['A31', 'B', ['      - *) x']],
  ['A32', 'B', ['        run: &&x echo']],
  ['A34', 'B', ['      - ${{ a }}: *z ${{ b }}']],
  ['A35', 'B', ['      - { a: "${{ x", b: *z, c: "y }}" }']],
  ['A36', 'B', ['      - { name: "x # ", b: *z }']],
  ['A37', 'B', ['      - &extra { name: Extra, if: "${{ !cancelled() }}", with: { name: extra, path: web/test-results, retention-days: 7, overwrite: true } }']],
  ['A38', 'B', ['      - &) x']],
  ['A33', 'B', ['      - &extra', '        name: ${{ github.ref }}']],
  ['C1', 'C', ['        if: ${{ !cancelled() && (steps.a.outcome == \'failure\') }}']],
  ['C2', 'C', ["          ALLOW: ${{ inputs.x && 'true' || 'false' }}"]],
  ['C3', 'C', ["        if: steps.gate.outputs.enabled == 'true' && !cancelled()"]],
  ['C4', 'C', ["    - cron: '*/5 * * * *'"]],
  ['C5', 'C', ['            !web/test-results/**/trace.zip']],
  ['C6', 'C', ['          echo "$((2 * 3))"']],
  ['C7', 'C', ['          ls web/*.json']],
  ['C8', 'C', ['          [ -f a ] && [ -f b ] || exit 1']],
  ['C9', 'C', ['          cat <<EOF', '          texto', '          EOF']],
  ['C10', 'C', ["          cat <<'EOF'"]],
  ['C11', 'C', ['          cmd 2>&1 >&2']],
  ['C12', 'C', ["          printf '**negrito**\\n'"]],
  ['C13', 'C', ['          echo "${x##*/}"']],
  ['C14', 'C', ['          ls supabase/functions/[!_]*/deno.json']],
  ['C15', 'C', ['            http://127.0.0.1:*|http://localhost:*) ;;']],
  ['C16', 'C', ['      # nota *importante* e a && b']],
  ['C17', 'C', ["      - name: 'E & F * G'"]],
  ['C18', 'C', ['        run: echo "a" && echo "b"']],
  ['C20', 'C', ['          echo a- *b']],
  ['C19', 'C', ['      - name: Passo << sem dois-pontos']],
  // D2 (a), decidida pelo @po: o rótulo `*)` de `case` que abre a linha é controle (o nome "FP1" fica por histórico).
  ['FP1', 'C', ['            *) echo ok ;;']],
  // Fontes do @po (validação, D1 e D2): nome que começa por espaço Unicode (NBSP, U+3000, U+FEFF), `:` colado
  // depois de `]` ou `}`, âncora de nome `)` depois de tag; "\u00a0", "\u3000" e "\ufeff" são um caractere cada.
  ['A39', 'B', ['      - &\u00a0e', '        name: Extra']],
  ['A40', 'B', ['      - *\u00a0e']],
  ['A41', 'B', ['        *\u3000k : x']],
  ['A42', 'B', ['      - [ *\ufeffa ]']],
  ['A43', 'B', ['      - { [k]:*z }']],
  ['A44', 'B', ['      - { {k: v}:*z }']],
  ['A45', 'B', ['      - ! &)', '        name: Extra']],
  ['A46', 'B', ['        env: !x &) { A: b }']],
  ['A47', 'B', ['      - !e!t &) x']],
  ['C22', 'C', ['      - \u00a0*b']],
  ['C23', 'C', ['          echo "${arr[0]}:${b}"']],
  ['FP7', 'FP', ['          echo "${dir}:*.log"']],
  ['FP2', 'FP', ['            && echo ok']],
  ['FP3', 'FP', ['            *.log']],
  ['FP4', 'FP', ['          echo "status: *ok*"']],
  ['FP5', 'FP', ['      # passo: &antigo']],
  ['FP6', 'FP', ['          echo a, *b']],
  // Reforço do @dev (mutantes vivos D4, D6, D14, D16 e D17): chave de merge com espaço antes do `:` e sem
  // alias; `*)` sozinho no fim da linha continua isento (D2 (a): seguido de espaço ou fim); a exceção vale só
  // com recuo de espaços; U+2029 no meio da linha conta como começo de linha; âncora depois de tag `!<…>`.
  ['A3e', 'B', ['        <<  : { name: Outro }']],
  ['FP1b', 'C', ['            *)']],
  ['A48', 'B', ['\t*) x']],
  ['A20c', 'B', ['      # nota\u2029        *k : x']],
  ['A7b', 'B', ['      - !<tag:yaml.org,2002:map> &extra', '        name: Extra']],
  // Iteração 2 (gate da REL-FIX-026, TEST-RF26-01, 02 e 04; decisão do @po): `:` colado depois de chave com
  // espaço antes (QA-B1, QA-B2) ou no começo da linha (PO-B3), `?` colado em fluxo ou no começo da linha (PO-B4),
  // U+0085 antes de `- `, e as fontes dos mutantes vivos Q05, Q08, Q17 e Q27 do @qa.
  ['A49', 'B', ['      - {!!merge "m" :*extra}']],
  ['A50', 'B', ['      - {"run" :*b}']],
  ['A51', 'B', ['      - {? *k : x}']],
  ['A52', 'B', ['      - [? *a]']],
  ['A53', 'B', ['      - {"name": "Alias", "run"', '          :*b}']],
  ['A54', 'B', ['      - {name: Alias, ?*k : npm run build}']],
  ['A55', 'B', ['      # nota\u0085- *extra']],
  ['A56', 'B', ['      - { *k : x }']],
  ['A57', 'B', ["      - {'c':*z}"]],
  ['A58', 'B', ['      - [ !x &), x ]']],
  ['A59', 'B', ['        key:  *z']],
  ['A60', 'B', ['      -  *z']],
  ['A61', 'B', ['      - {[k] :*z}']],
  ['A62', 'B', ['      - [a,?*z]']],
  ['A63', 'B', ['        ?*k : x']],
  ['C24', 'C', ['          ls a?*.log']],
  ['C25', 'C', ['          [ "$a" ] && echo "b" : ok']],
  ['FP8', 'FP', ['            ?*) echo ok ;;']],
  ['FP9', 'FP', ['          echo "a" :*.log']],
  // Reforço do @dev (iteração 2, mutantes vivos D5, E1 e E5): `? ` depois de `- ` (chave explícita num item de
  // sequência), `:` colado depois de CR no meio da linha (a chave fica na linha de cima) e tab antes do `:` colado.
  ['A64', 'B', ['      - ? *k', '        : x']],
  ['A65', 'B', ['      - {"name": "Alias", "run"', '          # nota\r          :*b}']],
  ['A66', 'B', ['      - {"run"\t:*b}']],
  // REL-FIX-039 (AC5, TEST-RF26-06): `- *z`, `- &z` e `-` com tabulação na coluna 0. Só elas matam o mutante
  // N04 (sem o `^|` do lookbehind de `YAML_AFTER_BLOCK`). A70 (`? *z` na coluna 0) reprova com e sem o `^|`,
  // porque `YAML_NODE_START` já aceita o `?` no começo da linha: para o `?` o N04 é equivalente (D6 do @po).
  ['A67', 'B', ['- *z']],
  ['A68', 'B', ['- &z']],
  ['A69', 'B', ['-\t*z']],
  ['A70', 'B', ['? *z']],
]

test('REL-FIX-026 (AC5): o ci.yml real, sem acréscimo, não tem âncora, alias nem chave de merge', () => {
  assert.deepEqual(yamlRefProblems('ci.yml', ci), [])
})

for (const [id, group, lines] of YAML_REF_SOURCES) {
  const label = { B: 'burla', FP: 'falso positivo fixado', C: 'controle' }[group]
  test(`REL-FIX-026 (${group === 'C' ? 'AC5' : group === 'FP' ? 'AC7' : 'AC4'}): ${id} (${label}) ${group === 'C' ? 'passa' : 'reprova'}`, () => {
    const problems = yamlRefProblems('ci.yml', withUsesSource(lines))
    if (group === 'C') {
      assert.deepEqual(problems, [], `${id}: controle reprovado`)
      return
    }
    assert.ok(problems.length > 0, `${id}: nenhuma linha acusada`)
    for (const problem of problems) {
      assert.ok(
        problem.line > CI_LINES && problem.line <= CI_LINES + lines.length,
        `${id}: linha ${problem.line} acusada fora da fonte (linhas ${CI_LINES + 1} a ${CI_LINES + lines.length}): ${problem.text}`,
      )
      assert.equal(problem.file, 'ci.yml')
    }
  })
}

// AC6: a mensagem da asserção única diz arquivo, linha (contada a partir de 1) e conserto, e só isso.
// A22: a linha acusada é a segunda da fonte (a que parece comentário), não a primeira.
for (const id of ['A1', 'A2', 'A3', 'A22', 'A37']) {
  test(`REL-FIX-026 (AC6): a falha de ${id} diz arquivo, linha e conserto, sem despejar o workflow`, () => {
    const lines = YAML_REF_SOURCES.find((source) => source[0] === id)?.[2]
    assert.ok(lines, `${id} fora de YAML_REF_SOURCES`)
    assert.throws(
      () => assertYamlRefs([['ci.yml', withUsesSource(lines)]]),
      (error: unknown) => {
        assert.ok(error instanceof assert.AssertionError, `esperava AssertionError, veio ${String(error)}`)
        const message = error.message
        const at = id === 'A22' ? 1 : 0
        assert.ok(message.includes(`.github/workflows/ci.yml:${CI_LINES + 1 + at}: `), `mensagem sem arquivo e linha ${CI_LINES + 1 + at}: ${message}`)
        assert.ok(message.includes(`.github/workflows/ci.yml:${CI_LINES + 1 + at}: ${lines[at].trim().slice(0, 120)}\n`), `mensagem sem a linha aparada: ${message}`)
        if (id === 'A22') assert.ok(!message.includes(`.github/workflows/ci.yml:${CI_LINES + 1}: `), `A22: a primeira linha da fonte não é problema: ${message}`)
        assert.ok(message.includes('Conserto: escreva o trecho por extenso'), `mensagem sem o conserto: ${message}`)
        assert.ok(message.includes('sem "<<:" (chave de merge)'), `mensagem sem a chave de merge: ${message}`)
        assert.ok(message.includes('abra uma story que crie a exceção'), `mensagem sem a frase da exceção: ${message}`)
        assert.ok(!message.includes('actions/checkout@'), `mensagem com linha que não é problema: ${message}`)
        if (id === 'A37') {
          assert.ok(lines[0].trim().length > 120, 'A37 deveria ter mais de 120 caracteres sem os espaços das pontas')
          assert.ok(!message.includes('overwrite: true } }'), `mensagem sem aparar a 120 caracteres: ${message}`)
        }
        return true
      },
    )
  })
}

// Reforço do @dev (mutantes vivos D13 e D18): com mais de um problema, a mensagem tem uma linha por problema,
// na ordem do arquivo, e depois o conserto.
test('REL-FIX-026 (AC6): com duas linhas acusadas (A1 e A2), a mensagem tem uma linha por problema', () => {
  const lines = ['A1', 'A2'].flatMap((id) => YAML_REF_SOURCES.find((source) => source[0] === id)?.[2] ?? [])
  assert.equal(lines.length, 3, 'A1 (duas linhas) e A2 (uma linha) fora de YAML_REF_SOURCES')
  assert.throws(
    () => assertYamlRefs([['ci.yml', withUsesSource(lines)]]),
    (error: unknown) => {
      assert.ok(error instanceof assert.AssertionError, `esperava AssertionError, veio ${String(error)}`)
      const expected = `.github/workflows/ci.yml:${CI_LINES + 1}: - &extra\n.github/workflows/ci.yml:${CI_LINES + 3}: - *extra\n${YAML_REF_FIX}`
      assert.ok(error.message.includes(expected), `mensagem sem uma linha por problema: ${error.message}`)
      return true
    },
  )
})

// REL-FIX-030 (B-70, TEST-RF25-04 do gate da REL-FIX-025): a chave `uses` escrita com escape em aspas duplas
// (`"u\x73es"`, `"\x75ses"`, ou `? "u\` com `ses"` na linha seguinte) não contém a palavra e escapa do detector
// de `usesProblems`. O detector abaixo (regra A4p, D1 do @po) reprova, em TODA linha, a aspa dupla que abre uma
// string de YAML onde um nó começa (`YAML_NODE` da REL-FIX-026, só lida), depois de zero ou mais propriedades
// (tag `!…`, `!<…>` ou âncora `&…`, cada uma seguida de espaço ou tabulação), quando antes da próxima `"` ou do
// fim da linha vem `\`, ou quando não há outra `"` na linha. Fica depois do bloco da REL-FIX-026 porque
// `YAML_NODE` e `YAML_NAME` são `const` de módulo declaradas lá. Limites declarados no item (viii) acima.
type EscapeKeyProblem = { file: string, line: number, text: string }

// Propriedades de nó (tag `!…`, `!<…>` ou âncora `&…`), cada uma seguida de espaço ou tabulação, zero ou mais
// vezes (PB1 a PB5, PB10). Nome de propriedade = `YAML_NAME` da REL-FIX-026. Nenhum caractere invisível literal:
// os de `YAML_NODE` já estão como escape.
const YAML_PROPS = String.raw`(?:(?:!<[^>\s]*>|[!&]${YAML_NAME}*)${YAML_WS}+)*`
const YAML_QUOTED_ESCAPE = new RegExp(`${YAML_NODE}${YAML_PROPS}"(?:[^"\\n]*\\\\|[^"\\n]*$)`)

// Regra única (AC2): NENHUMA linha é pulada (nem comentário, nem corpo de `run:`, nem fluxo) e não há recorte
// de `run:` (FH2); a linha é problema se casar `YAML_QUOTED_ESCAPE`.
function escapeKeyProblems(file: string, source: string): EscapeKeyProblem[] {
  return source.split('\n').flatMap((text, index) => {
    if (!YAML_QUOTED_ESCAPE.test(text)) return []
    return [{ file, line: index + 1, text: text.trim().slice(0, 120) }]
  })
}

const ESCAPE_FIX = 'aspa dupla de YAML com barra invertida ou aberta sem fechar na linha (AC22, REL-FIX-030). Uma chave escrita assim pode '
  + 'virar "uses" sem conter a palavra (por exemplo "u\\x73es", ou ? "u\\ com ses" na linha seguinte), e o detector de uses não a vê. '
  + 'Conserto: escreva o trecho sem aspas duplas e sem barra invertida, como o resto do arquivo; se a linha é só texto (run:, name:, '
  + 'comentário), reescreva para que a aspa dupla não venha logo depois de ": ", "- ", "? ", "[", "{", ",", de tag ("!x ") ou de âncora '
  + '("&a ") nem no começo da linha, ou use aspas simples. Nenhuma linha é pulada, nem comentário. Para usar aspas duplas com escape '
  + 'de propósito, abra uma story que crie a exceção.'

// A asserção única do AC3 e do AC7: uma linha por problema e depois o conserto; nada do workflow além disso.
function assertEscapeKeys(sources: Array<[file: string, source: string]>) {
  const problems = sources.flatMap(([file, source]) => escapeKeyProblems(file, source))
  assert.ok(
    problems.length === 0,
    `${problems.map((problem) => `.github/workflows/${problem.file}:${problem.line}: ${problem.text}`).join('\n')}\n${ESCAPE_FIX}`,
  )
}

test('AC22 (REL-FIX-030): nenhuma aspa dupla de YAML com escape nem aberta', () => {
  assertEscapeKeys(workflowFiles.map((file) => [file, read(`.github/workflows/${file}`)]))
})

// Autoteste em memória (AC9): o ci.yml real com as linhas da fonte acrescentadas ao fim (`withUsesSource` e
// `CI_LINES` da REL-FIX-025). `B` é UMA barra invertida no texto do arquivo; "\r", "\u0085", "\u2028" e "\u2029"
// são escapes do TypeScript (um caractere cada, nunca literal), dentro de um único elemento: o `split('\n')`
// do detector não os separa.
// [id, grupo (B burla: reprova; FP falso positivo fixado: reprova; C controle: passa), linhas]
const B = '\\'
const ESCAPE_SOURCES: Array<[string, 'B' | 'FP' | 'C', string[]]> = [
  ['F16', 'B', [`      - "u${B}x73es": ${X}`]],
  ['Q02', 'B', [`      - "${B}x75ses": ${X}`]],
  ['Q03', 'B', [`      - "${B}U00000075ses": ${X}`]],
  ['V-u', 'B', [`      - "${B}u0075ses": ${X}`]],
  ['V-x2', 'B', [`      - "us${B}x65s": ${X}`]],
  ['E10b', 'B', ['      - name: X', `        ? "u${B}`, '          ses"', `        : ${X}`]],
  ['E10b-fl', 'B', [`      - { name: X, "u${B}`, `          ses": ${X} }`]],
  ['V-fl1', 'B', [`      - { "u${B}x73es": ${X} }`]],
  ['V-fl2', 'B', [`      - { name: X, "u${B}x73es": ${X} }`]],
  ['V-colon', 'B', [`      - {"a":"b","u${B}x73es": ${X}}`]],
  ['V-tag', 'B', [`      - !!str "u${B}x73es": ${X}`]],
  ['V-ltag', 'B', [`      - !x "u${B}x73es": ${X}`]],
  ['V-q2', 'B', [`      - { n: '"', "u${B}`, `          ses": ${X} }`]],
  ['V-mix', 'B', ['      - name: "ok"', `        "u${B}x73es": ${X}`]],
  ['N09', 'B', ['      - { name: "Extra', `          uses: ${OK} # ", "u${B}x73es": ${X} }`]],
  ['V-job', 'B', ['  reutilizavel:', `    "u${B}x73es": octo/repo/.github/workflows/x.yml@v1`]],
  ['V-cr', 'B', [`      # nota\r      - "u${B}x73es": ${X}`]],
  ['V-2028', 'B', [`      # nota\u2028      - "u${B}x73es": ${X}`]],
  ['V-ok-esc', 'B', [`      - "u${B}x73es": ${OK}`]],
  ['V-lead', 'B', ['      - name: X', '        ? "', `          ${B}x75ses"`, `        : ${X}`]],
  ['FP1', 'FP', [`        run: "echo a${B}nb"`]],
  ['FP2', 'FP', [`          path: "C:${B}tmp"`]],
  ['FP3', 'FP', [`          {"a":"b${B}n"}`]],
  ['FP4', 'FP', [`            "a${B}b") ;;`]],
  ['FP5', 'FP', [`          [ "a${B}n" = x ]`]],
  ['FP6', 'FP', ['          "abc']],
  ['FP7', 'FP', [`        run: "echo ${B}"x${B}""`]],
  ['FP8', 'FP', [`        if: "contains(x, '${B}${B}')"`]],
  ['FP9', 'FP', [`      - name: "a ${B}"b${B}""`]],
  ['FP10', 'FP', ['      - name: "a', '          b"']],
  ['FP11', 'FP', [`        if: \${{ !cancelled() && "a${B}b" == x }}`]],
  // REL-FIX-074 (AC5, D1 do @po): aspa dupla com barra logo depois de `": "` num texto de shell em `run:`.
  ['FP12', 'FP', ['        run: |', `          curl -fsS -d '{"text": "linha${B}n"}' "$URL"`]],
  ['C1', 'C', [`      - 'u''ses': ${X}`]],
  ['C2', 'C', ['        run: |', `          echo "a${B}nb"`]],
  ['C3', 'C', [`          printf "%s${B}n" "$a"`]],
  ['C4', 'C', [`          grep -E "^${B}s+x" f`]],
  ['C5', 'C', [`          echo "C:${B}${B}tmp"`]],
  ['C6', 'C', [`          if [ "$x" = "a${B}${B}b" ]; then`]],
  ['C7', 'C', [`            --mount "type=bind,source=a,target=/app,readonly" ${B}`]],
  ['C8', 'C', [`          "$SITE_URL/api/x" ${B}`]],
  ['C9', 'C', [`          echo '{"k":"v"}' | jq -r ".k"`]],
  ['C10', 'C', ['      - name: Eco', '        run: echo "ok"']],
  ['C11', 'C', ['      - name: "Build"', '        run: echo ok']],
  ['C12', 'C', ['        if: ${{ !cancelled() && "x" == y }}']],
  ['C13', 'C', [`        run: echo "a${B}nb"`]],
  ['B-run', 'B', ['        run: |', '          x', `          "u${B}x73es": ${X}`]],
  // Fontes do @po (D1): propriedades entre a posição de nó e a aspa, tag literal, U+0085 e U+2029 no meio da
  // linha, `?` colado em fluxo, cabeçalho `run: |` falso dentro de aspas (FH2) e atalho de tag com nome (vale
  // com `%TAG !e! tag:yaml.org,2002:` no começo do arquivo).
  ['PB1', 'B', [`      - ! &a "u${B}x73es": ${X}`]],
  ['PB2', 'B', [`      - !x &a "u${B}x73es": ${X}`]],
  ['PB3', 'B', [`      - { name: X, ! &a "u${B}x73es": ${X} }`]],
  ['PB4', 'B', [`      - ! "u${B}x73es": ${X}`]],
  ['PB5', 'B', [`      - !<tag:yaml.org,2002:str> "u${B}x73es": ${X}`]],
  ['PB6', 'B', [`      # nota\u0085      - "u${B}x73es": ${X}`]],
  ['PB7', 'B', [`      # nota\u2029      - "u${B}x73es": ${X}`]],
  ['PB8', 'B', [`      - {?"u${B}x73es": ${X}}`]],
  ['PB9', 'B', ['      - { name: "a', '          run: |", if: true }', `      - "u${B}x73es": ${X}`]],
  ['PB10', 'B', [`        !e!str "u${B}x73es": ${X}`]],
  // Reforço do @dev (mutantes próprios vivos O11 e O4): tag literal com vírgula colada em `{` (só o ramo `!<…>`
  // de `YAML_PROPS` a lê; o pacote yaml e o PyYAML leem `uses`) e linha acusada com mais de 120 caracteres.
  ['PB11', 'B', [`      - {!<tag:yaml.org,2002:str> "u${B}x73es": ${X}}`]],
  // REL-FIX-074 (AC2, mutante Q01 do gate da REL-FIX-030): tag local seguida de TABULAÇÃO (`\t` é escape do
  // TypeScript, nunca literal); o pacote yaml 2.9.0 lê `uses`, o PyYAML recusa.
  ['PB12', 'B', [`      - !x\t"u${B}x73es": ${X}`]],
  ['V-long', 'B', [`      - { name: Extra, "u${B}x73es": ${X}, if: "\${{ !cancelled() }}", with: { name: extra, path: web/test-results, retention-days: 7 } }`]],
]

test('REL-FIX-030 (AC3): o ci.yml real, sem acréscimo, não tem aspa dupla de YAML com escape nem aberta', () => {
  assert.deepEqual(escapeKeyProblems('ci.yml', ci), [])
})

for (const [id, group, lines] of ESCAPE_SOURCES) {
  const label = { B: 'burla', FP: 'falso positivo fixado', C: 'controle' }[group]
  test(`REL-FIX-030 (AC9): ${id} (${label}) ${group === 'C' ? 'passa' : 'reprova'}`, () => {
    const problems = escapeKeyProblems('ci.yml', withUsesSource(lines))
    if (group === 'C') {
      assert.deepEqual(problems, [], `${id}: controle reprovado`)
      return
    }
    assert.ok(problems.length > 0, `${id}: nenhuma linha acusada`)
    for (const problem of problems) {
      assert.ok(
        problem.line > CI_LINES && problem.line <= CI_LINES + lines.length,
        `${id}: linha ${problem.line} acusada fora da fonte (linhas ${CI_LINES + 1} a ${CI_LINES + lines.length}): ${problem.text}`,
      )
      assert.equal(problem.file, 'ci.yml')
    }
  })
}

// AC7: a mensagem diz arquivo, linha (contada a partir de 1) e conserto, e só isso. E10b: a linha acusada é a
// segunda da fonte (`? "u\`); a primeira, a terceira e a quarta não aparecem.
// V-long (reforço do @dev): a linha acusada sai aparada a 120 caracteres.
for (const id of ['F16', 'E10b', 'V-long']) {
  test(`REL-FIX-030 (AC7): a falha de ${id} diz arquivo, linha e conserto, sem despejar o workflow`, () => {
    const lines = ESCAPE_SOURCES.find((source) => source[0] === id)?.[2]
    assert.ok(lines, `${id} fora de ESCAPE_SOURCES`)
    assert.throws(
      () => assertEscapeKeys([['ci.yml', withUsesSource(lines)]]),
      (error: unknown) => {
        assert.ok(error instanceof assert.AssertionError, `esperava AssertionError, veio ${String(error)}`)
        const message = error.message
        const at = id === 'E10b' ? 1 : 0
        assert.ok(message.includes(`.github/workflows/ci.yml:${CI_LINES + 1 + at}: `), `mensagem sem arquivo e linha ${CI_LINES + 1 + at}: ${message}`)
        assert.ok(message.includes(`.github/workflows/ci.yml:${CI_LINES + 1 + at}: ${lines[at].trim().slice(0, 120)}\n`), `mensagem sem a linha aparada: ${message}`)
        if (id === 'E10b') {
          for (const other of [0, 2, 3]) {
            assert.ok(!message.includes(`.github/workflows/ci.yml:${CI_LINES + 1 + other}: `), `E10b: a linha ${other + 1} da fonte não é problema: ${message}`)
          }
        }
        if (id === 'V-long') {
          assert.ok(lines[0].trim().length > 120, 'V-long deveria ter mais de 120 caracteres sem os espaços das pontas')
          assert.ok(!message.includes('retention-days: 7 } }'), `mensagem sem aparar a 120 caracteres: ${message}`)
        }
        assert.ok(message.includes('Conserto: escreva'), `mensagem sem o conserto: ${message}`)
        assert.ok(message.includes('abra uma story que crie a exceção'), `mensagem sem a frase da exceção: ${message}`)
        assert.ok(!message.includes('actions/checkout@'), `mensagem com linha que não é problema: ${message}`)
        return true
      },
    )
  })
}

// REL-FIX-074 (AC3, mutantes Q15, Q15b e Q15c): N09 tem DUAS linhas acusadas pelo escape (`{ name: "Extra`,
// aspa aberta, e `"u\x73es"`); a mensagem lista as duas, na ordem, antes do conserto.
test('REL-FIX-074 (AC3): a falha de N09 lista as duas linhas acusadas do escape, na ordem', () => {
  const lines = ESCAPE_SOURCES.find((source) => source[0] === 'N09')?.[2]
  assert.ok(lines, 'N09 fora de ESCAPE_SOURCES')
  assert.throws(
    () => assertEscapeKeys([['ci.yml', withUsesSource(lines)]]),
    (error: unknown) => {
      assert.ok(error instanceof assert.AssertionError, `esperava AssertionError, veio ${String(error)}`)
      const message = error.message
      const first = `.github/workflows/ci.yml:${CI_LINES + 1}: ${lines[0].trim().slice(0, 120)}\n`
      const second = `.github/workflows/ci.yml:${CI_LINES + 2}: ${lines[1].trim().slice(0, 120)}\n`
      assert.ok(message.includes(first), `mensagem sem a primeira linha: ${message}`)
      assert.ok(message.includes(second), `mensagem sem a segunda linha: ${message}`)
      assert.ok(message.indexOf(first) < message.indexOf(second), `linhas fora de ordem: ${message}`)
      assert.ok(message.indexOf(second) < message.indexOf('Conserto: escreva'), `conserto antes das linhas: ${message}`)
      return true
    },
  )
})

// Reforço do @dev (mutante próprio vivo O8): uma linha acusada duas vezes (continuação de uma linha aprovada e
// forma inválida ao mesmo tempo) sai uma vez só (AC4).
test('REL-FIX-030 (AC4): a linha acusada como continuação e como forma inválida (CT3) sai uma vez só', () => {
  const lines = USES_SOURCES.find((source) => source[0] === 'CT3')?.[3]
  assert.ok(lines, 'CT3 fora de USES_SOURCES')
  assert.deepEqual(usesProblems('ci.yml', withUsesSource(lines)), [{ file: 'ci.yml', line: CI_LINES + 2, text: lines[1].trim() }])
})

// REL-FIX-039 (B-71; TEST-RF26-05 do gate da REL-FIX-026): chave repetida no mesmo mapa de bloco. O YAML (PyYAML)
// usa a última e os guardrails de texto (G2 `persist-credentials`, G3 `node-version`, G4 matriz) leem a primeira:
// `persist-credentials: false` seguido de `persist-credentials: true` passava o arquivo inteiro. Leitura por recuo,
// não parser (limites no item (x) do comentário da REL-FIX-004). Decisões do @po: D1 (a) a (c).
type DupKeyProblem = { file: string, line: number, key: string, first: number }

// Quebras de linha do YAML além do LF (D1 (a)): dividem a linha física, que segue contada por LF.
const DUP_KEY_BREAK = /[\r\u0085\u2028\u2029]/
// Marcador de item (`- `, `-` com tabulação, `-` sozinho no fim) e propriedade antes da chave (tag `!!x`, `!<…>`, `!x`).
const DUP_KEY_ITEM = /^-(?:[ \t]+|$)/
const DUP_KEY_TAG = String.raw`!(?:<[^>\s]*>|!?[^\s,\[\]{}]*)[ \t]+`
// Nome da chave: aspas duplas sem escape, aspas simples ou texto simples (sem espaço, sem `${{ }}`).
const DUP_KEY_NAME = String.raw`(?:"([^"\\]*)"|'([^']*)'|([A-Za-z0-9_.-]+))`
const DUP_KEY_IMPLICIT = new RegExp(String.raw`^(?:${DUP_KEY_TAG})*${DUP_KEY_NAME}[ \t]*:(?:[ \t]+(.*))?$`)
const DUP_KEY_EXPLICIT = new RegExp(String.raw`^\?[ \t]+(?:${DUP_KEY_TAG})*${DUP_KEY_NAME}(?:[ \t]+#.*)?$`)
// Cabeçalho de escalar em bloco (`|`, `>`, com indicadores), depois de tirar o comentário de fim de linha.
const DUP_KEY_BLOCK = /^[|>][-+0-9]*$/

// Pilha de mapas por recuo: a chave entra no mapa do seu recuo (fecha os de recuo maior, abre um se não houver);
// o item `- ` fecha só os mapas de recuo MAIOR que a coluna do `-` (D1 (c)) e a chave depois dele fica na coluna
// do texto. O corpo do escalar em bloco (linhas com recuo maior que o da chave) e o comentário são pulados.
function dupKeyProblems(file: string, source: string): DupKeyProblem[] {
  const problems: DupKeyProblem[] = []
  const maps: Array<{ indent: number, keys: Map<string, number> }> = []
  let block = -1
  source.split('\n').forEach((physical, index) => {
    for (const text of physical.split(DUP_KEY_BREAK)) {
      if (text.trim() === '') continue
      const indent = /^ */.exec(text)?.[0].length ?? 0
      if (block >= 0) {
        if (indent > block) continue
        block = -1
      }
      let rest = text.slice(indent)
      if (rest.startsWith('#')) continue
      let column = indent
      for (let item = DUP_KEY_ITEM.exec(rest); item; item = DUP_KEY_ITEM.exec(rest)) {
        while (maps.length > 0 && maps[maps.length - 1].indent > column) maps.pop()
        column += item[0].length
        rest = rest.slice(item[0].length)
      }
      const explicit = DUP_KEY_EXPLICIT.exec(rest)
      const match = explicit ?? DUP_KEY_IMPLICIT.exec(rest)
      if (!match) continue
      const key = match[1] ?? match[2] ?? match[3]
      while (maps.length > 0 && maps[maps.length - 1].indent > column) maps.pop()
      if (maps.length === 0 || maps[maps.length - 1].indent < column) maps.push({ indent: column, keys: new Map() })
      const keys = maps[maps.length - 1].keys
      const first = keys.get(key)
      if (first === undefined) keys.set(key, index + 1)
      else problems.push({ file, line: index + 1, key, first })
      const value = (explicit ? '' : match[4] ?? '').replace(/(?:^|[ \t]+)#.*$/, '').trim()
      if (DUP_KEY_BLOCK.test(value)) block = column
    }
  })
  return problems
}

const DUP_KEY_FIX = 'chave repetida no mesmo mapa de YAML (REL-FIX-039, B-71). Conserto: apague a linha repetida ou junte os '
  + 'valores; o YAML usa a última e o texto dos guardrails mostra a primeira.'

const readWorkflow = (file: string) => read(`.github/workflows/${file}`)

// A varredura única do AC1: todo arquivo de `workflowFiles`, cada um lido por `readWorkflow` (no autoteste, a
// leitura troca só o arquivo da fonte).
const workflowDupKeyProblems = (readFile: (file: string) => string) => workflowFiles.flatMap((file) => dupKeyProblems(file, readFile(file)))

// A asserção única do AC2: uma linha por problema e depois o conserto; nada do workflow além disso.
function assertNoDupKeys(problems: DupKeyProblem[]) {
  assert.ok(
    problems.length === 0,
    `${problems.map((problem) => `.github/workflows/${problem.file}:${problem.line}: chave "${problem.key}" repetida (primeira na linha ${problem.first})`).join('\n')}\n${DUP_KEY_FIX}`,
  )
}

test('REL-FIX-039 (AC1): nenhum workflow tem chave repetida no mesmo mapa', () => {
  assertNoDupKeys(workflowDupKeyProblems(readWorkflow))
})

// Autoteste em memória (AC3, AC4): o workflow real com as linhas da fonte acrescentadas ao fim; os outros
// arquivos seguem como estão. Caracteres invisíveis vão como escape do TypeScript, dentro de um único elemento.
const workflowLineCount = (file: string) => {
  const text = readWorkflow(file)
  return text.split('\n').length - (text.endsWith('\n') ? 1 : 0)
}
const withWorkflowSource = (file: string, lines: string[]) => (name: string) => {
  const text = readWorkflow(name)
  return name === file ? `${text}${text.endsWith('\n') ? '' : '\n'}${lines.join('\n')}\n` : text
}
const CHECKOUT_PIN = /uses: (actions\/checkout@[0-9a-f]{40})/.exec(ci)?.[1] ?? 'actions/checkout'
const SETUP_NODE_PIN = /uses: (actions\/setup-node@[0-9a-f]{40})/.exec(ci)?.[1] ?? 'actions/setup-node'
const DUP_PC = '          persist-credentials: false'
const DUP_CO = ['      - name: Checkout extra', `        uses: ${CHECKOUT_PIN}`, '        with:', DUP_PC]
const DUP_NODE = ['      - name: Node extra', `        uses: ${SETUP_NODE_PIN}`, '        with:', "          node-version: '22.18.0'"]
const DUP_JOB = ['  extra:', '    runs-on: ubuntu-latest']

// [id, grupo (B burla: reprova; C controle: passa), arquivo, chave acusada (só B), linhas]
const DUP_KEY_SOURCES: Array<[string, 'B' | 'C', string, string, string[]]> = [
  ['DUP', 'B', 'ci.yml', 'persist-credentials', [...DUP_CO, '          persist-credentials: true']],
  ['MS1', 'B', 'ci.yml', 'persist-credentials', [...DUP_CO.slice(0, 3), '          !!merge m: {', DUP_PC, '          }', '          persist-credentials: true']],
  ['W3', 'B', 'ci.yml', 'with', [...DUP_CO, '        with:', '          fetch-depth: 1']],
  ['W4', 'B', 'ci.yml', 'node-version', [...DUP_NODE, "          node-version: '18.0.0'"]],
  ['W5', 'B', 'ci.yml', 'persist-credentials', [...DUP_CO.slice(0, 3), `${DUP_PC}\r          persist-credentials: true`]],
  ['W6', 'B', 'ci.yml', 'persist-credentials', [...DUP_CO.slice(0, 3), `${DUP_PC}\u2028          persist-credentials: true`]],
  ['W6b', 'B', 'ci.yml', 'persist-credentials', [...DUP_CO.slice(0, 3), `${DUP_PC}\u0085          persist-credentials: true`]],
  ['W6c', 'B', 'ci.yml', 'persist-credentials', [...DUP_CO.slice(0, 3), `${DUP_PC}\u2029          persist-credentials: true`]],
  ['W7', 'B', 'ci.yml', 'persist-credentials', [...DUP_CO, '          "persist-credentials": true']],
  ['W7b', 'B', 'ci.yml', 'persist-credentials', [...DUP_CO, "          'persist-credentials': true"]],
  ['MEIO', 'B', 'ci.yml', 'persist-credentials', [...DUP_CO, '          fetch-depth: 1', '          persist-credentials: true']],
  ['BRANCO', 'B', 'ci.yml', 'persist-credentials', [...DUP_CO, '', '          persist-credentials: true']],
  ['COMENT', 'B', 'ci.yml', 'persist-credentials', [...DUP_CO, '          # nota', '          persist-credentials: true']],
  ['BLOCO', 'B', 'ci.yml', 'run', ['      - name: Run extra', '        run: |', '          echo a', '        run: echo b']],
  ['ITEM3', 'B', 'ci.yml', 'name', ['      -   name: a', '          name: b']],
  ['RAIZ', 'B', 'ci.yml', 'on', ['on: push']],
  ['W9', 'B', 'ci.yml', 'timeout-minutes', [...DUP_JOB, '    timeout-minutes: 5', '    timeout-minutes: 600', '    steps:', '      - run: echo ok']],
  ['Q4', 'B', 'ci.yml', 'persist-credentials', [...DUP_CO, '          ? persist-credentials', '          : true']],
  ['Q5', 'B', 'ci.yml', 'persist-credentials', [...DUP_CO, '          !!str persist-credentials: true']],
  ['Q5b', 'B', 'ci.yml', 'persist-credentials', [...DUP_CO, '          !<tag:yaml.org,2002:str> persist-credentials: true']],
  ['SEQ', 'B', 'ci.yml', 'timeout-minutes', [...DUP_JOB, '    timeout-minutes: 5', '    steps:', '    - name: a', '      run: echo a', '    - name: b', '      run: echo b', '    timeout-minutes: 600']],
  ['W8', 'B', 'staging.yml', 'persist-credentials', [...DUP_CO, '          persist-credentials: true']],
  ['SD-W3', 'B', 'schema-drift.yml', 'with', [...DUP_CO, '        with:', '          fetch-depth: 1']],
  ['DE-W9', 'B', 'deploy-edge-function.yml', 'timeout-minutes', [...DUP_JOB, '    timeout-minutes: 5', '    timeout-minutes: 600', '    steps:', '      - run: echo ok']],
  ['C-PASSOS', 'C', 'ci.yml', '', [...DUP_CO, ...DUP_CO]],
  ['C-ENV', 'C', 'ci.yml', '', [...DUP_JOB, '    env:', '      A: "1"', '    steps:', '      - env:', '          A: "1"', '        run: echo ok']],
  ['C-RUN', 'C', 'ci.yml', '', ['      - name: Run extra', '        run: |', DUP_PC, '          persist-credentials: true']],
  ['C-COMENT', 'C', 'ci.yml', '', [...DUP_CO, '          # persist-credentials: true', '          #persist-credentials: true']],
  ['C-RECUO', 'C', 'ci.yml', '', ['      - name: Env extra', '        env:', '          name: a', '        run: echo ok']],
  ['C-BLOCOS', 'C', 'ci.yml', '', ['      - name: Blocos', '        run: >-', '          k: 1', '          k: 1', '        env:', '          A: |2+', '            k: 1', '            k: 1', '          B: | # comentário', '            k: 1', '            k: 1']],
  ['C-BRANCO', 'C', 'ci.yml', '', ['      - name: Branco', '        run: |', '          k: 1', '', '          k: 1', '        if: true']],
  ['C-VALOR', 'C', 'ci.yml', '', ['      - name: "a: b"', '        if: a == b', '        run: echo "name: a: b"']],
  ['C-SEQ', 'C', 'ci.yml', '', [...DUP_JOB, '    steps:', '    - name: a', '      run: echo a', '    - name: b', '      run: echo b', '    timeout-minutes: 5']],
  ['C-ITEM3', 'C', 'ci.yml', '', ['      -   name: a', '          run: echo a', '      -   name: b', '          run: echo b']],
  ['C-JOBS', 'C', 'ci.yml', '', [...DUP_JOB, '    timeout-minutes: 5', '    steps:', '      - run: echo a', '  extra2:', '    runs-on: ubuntu-latest', '    timeout-minutes: 5', '    steps:', '      - run: echo b']],
  // Reforço do @dev (mutantes próprios vivos na primeira rodada): linha em branco no corpo do bloco seguida de
  // linhas repetidas (P1: a linha em branco não fecha o bloco), `-` sozinho no fim da linha (P3: item sem espaço
  // depois), `-` com tabulação (P3b; chave `id`, que o último passo do ci.yml não tem, para a repetida não cair
  // no mapa desse passo) e espaço antes dos dois-pontos (P5).
  ['C-BRANCO2', 'C', 'ci.yml', '', ['      - name: Branco', '        run: |', '          echo a', '', '          k: 1', '          k: 1', '        if: true']],
  ['C-TRACO', 'C', 'ci.yml', '', ['      -', '        name: a', '      -', '        name: b']],
  ['ITEM-TAB', 'B', 'ci.yml', 'id', ['      -\tid: a', '        id: b']],
  ['ESPACO', 'B', 'ci.yml', 'persist-credentials', [...DUP_CO, '          persist-credentials : true']],
  // REL-FIX-073 (AC9, QM4 do gate da REL-FIX-039): chave explícita de uma linha com comentário no fim.
  ['QM4-FONTE', 'B', 'ci.yml', 'persist-credentials', [...DUP_CO, '          ? persist-credentials # c', '          : true']],
]

for (const [id, group, file, key, lines] of DUP_KEY_SOURCES) {
  test(`REL-FIX-039 (${group === 'C' ? 'AC4' : 'AC3'}): ${id} (${group === 'C' ? 'controle' : 'burla'}, ${file}) ${group === 'C' ? 'passa' : 'reprova'}`, () => {
    const problems = workflowDupKeyProblems(withWorkflowSource(file, lines))
    if (group === 'C') {
      assert.deepEqual(problems, [], `${id}: controle reprovado`)
      return
    }
    assert.ok(problems.length > 0, `${id}: nenhuma chave repetida acusada`)
    const start = workflowLineCount(file)
    for (const problem of problems) {
      assert.equal(problem.file, file, `${id}: problema acusado em ${problem.file}, fora do arquivo da fonte`)
      assert.ok(
        problem.line > start && problem.line <= start + lines.length,
        `${id}: linha ${problem.line} acusada fora da fonte (linhas ${start + 1} a ${start + lines.length})`,
      )
      assert.equal(problem.key, key, `${id}: chave acusada "${problem.key}", esperada "${key}"`)
      assert.ok(problem.first <= problem.line, `${id}: primeira na linha ${problem.first}, depois da repetida (${problem.line})`)
    }
  })
}

// AC2: a mensagem diz arquivo, linha da repetida, chave, linha da primeira e o conserto, uma linha por problema,
// na ordem, e só isso. DUP (ci.yml) e W8 (staging.yml) juntos: dois arquivos, duas linhas.
test('REL-FIX-039 (AC2): a falha diz arquivo, linha, chave, primeira e conserto, sem despejar o workflow', () => {
  const sources = Object.fromEntries(DUP_KEY_SOURCES.map(([id, , file, , lines]) => [id, { file, lines }]))
  const dup = sources.DUP
  const w8 = sources.W8
  assert.ok(dup && w8, 'DUP ou W8 fora de DUP_KEY_SOURCES')
  const readBoth = (name: string) => (name === dup.file ? withWorkflowSource(dup.file, dup.lines) : withWorkflowSource(w8.file, w8.lines))(name)
  const ciAt = workflowLineCount('ci.yml') + dup.lines.length
  const stagingAt = workflowLineCount('staging.yml') + w8.lines.length
  const expected = `.github/workflows/ci.yml:${ciAt}: chave "persist-credentials" repetida (primeira na linha ${ciAt - 1})\n`
    + `.github/workflows/staging.yml:${stagingAt}: chave "persist-credentials" repetida (primeira na linha ${stagingAt - 1})\n${DUP_KEY_FIX}`
  assert.throws(
    () => assertNoDupKeys(workflowDupKeyProblems(readBoth)),
    (error: unknown) => {
      assert.ok(error instanceof assert.AssertionError, `esperava AssertionError, veio ${String(error)}`)
      assert.equal(error.message, expected)
      assert.ok(DUP_KEY_FIX.includes('apague a linha repetida ou junte os valores; o YAML usa a última e o texto dos guardrails mostra a primeira'))
      return true
    },
  )
})

// Reforço do @dev (P3b vivo na primeira rodada, por motivo errado): nas burlas, a primeira ocorrência também cai
// dentro da fonte, para a repetida não ser achada contra uma chave do workflow real. Exceção única: RAIZ, que
// repete de propósito o `on:` do topo do ci.yml.
test('REL-FIX-039 (AC3): em toda burla, menos RAIZ, a primeira ocorrência também está na fonte', () => {
  for (const [id, group, file, , lines] of DUP_KEY_SOURCES) {
    if (group !== 'B' || id === 'RAIZ') continue
    const start = workflowLineCount(file)
    for (const problem of workflowDupKeyProblems(withWorkflowSource(file, lines))) {
      assert.ok(problem.first > start && problem.first <= problem.line, `${id}: primeira na linha ${problem.first}, fora da fonte (linhas ${start + 1} a ${start + lines.length})`)
    }
  }
})

// REL-FIX-073 (B-95; TEST-RF39-01 a 03 e QM4 do gate da REL-FIX-039): formas que o texto mostra de um jeito e o
// YAML lê de outro. G2, G3 e `dupKeyProblems` leem o arquivo linha a linha; aspa simples ou coleção em fluxo
// abertas numa linha e fechadas em outra, `?` com a chave na linha de baixo e U+FEFF os enganam (o PyYAML lê a
// chave dentro de um texto ou o `true` escrito depois). Detector por acréscimo que REPROVA a forma, sem lê-la
// (D1/D2 do @po); limites no item (x) do comentário da REL-FIX-004.
type FoldedFormProblem = { file: string, line: number, text: string, reason: string }

const FOLDED_REASON = {
  quote: 'aspa simples aberta sem fechar na linha',
  flowOpen: 'coleção em fluxo ({ ou [) aberta sem fechar na linha',
  flowClose: 'linha começa fechando coleção em fluxo (} ou ])',
  explicit: 'chave explícita (?) sem a chave na mesma linha',
  bom: 'caractere invisível U+FEFF na linha',
}
const FOLDED_BOM = /\uFEFF/
// `?` sozinho, com propriedade (tag, âncora), com cabeçalho de escalar em bloco ou só com comentário (R3).
const FOLDED_EXPLICIT = /^\?(?:[ \t]+(?:[!&]\S*|[|>][-+0-9]*))*(?:[ \t]+#.*)?[ \t]*$/
// Cabeçalho de escalar em bloco na posição de nó (o corpo, de recuo maior que o da chave, é pulado).
const FOLDED_BLOCK = /^[|>][-+0-9]*(?:[ \t]+#.*)?[ \t]*$/
const FOLDED_FLOW_END = /[,\]}]/
const foldedBlank = (char: string | undefined) => char === undefined || char === ' ' || char === '\t'

// Fim de um escalar simples que começa em `at`: em bloco vai até `: ` (ou `:` no fim) e ` #`; em fluxo também
// até `,`, `]`, `}` e o `:` antes deles. Aspa, `{` e `[` no meio dele são texto (`it's`, `echo [x`, `x}: {`).
function foldedPlainEnd(rest: string, at: number, inFlow: boolean) {
  for (let end = at + 1; end < rest.length; end++) {
    const char = rest[end]
    if (char === ':' && (foldedBlank(rest[end + 1]) || (inFlow && FOLDED_FLOW_END.test(rest[end + 1])))) return end
    if (char === '#' && foldedBlank(rest[end - 1])) return end
    if (inFlow && FOLDED_FLOW_END.test(char)) return end
  }
  return rest.length
}

// Uma linha já sem recuo e sem os `- ` da frente. Aspa simples e `{`/`[` só contam no começo de um nó (depois do
// recuo, de `- `, `? `, `: `, de propriedade `!x`/`&a` ou de `{`, `[`, `,` de fluxo aberto na linha); `#` só abre
// comentário fora de aspas e depois de espaço (ou no começo). Devolve os motivos e, se a linha abre escalar em bloco,
// a posição (em `rest`) do nó de bloco que contém o cabeçalho (`block`, -1 se não abre): a do indicador `- `, `? `
// ou `: ` quando o cabeçalho vem logo depois dele (`: |`), e a da chave quando vem depois de `chave: `; depois de
// `? `/`: `/`- ` seguidos de nó compacto (`: a: |`, `: - |`, `? - a: |`) é a da chave ou do `-` compacto
// (TEST-RF73-01). Propriedade antes da chave compacta (`: !t a: |`) não conta: a posição fica no texto da chave,
// à direita da do YAML, e o detector lê linhas a mais, nunca a menos.
function foldedScan(rest: string) {
  const reasons: string[] = []
  if (/^[}\]]/.test(rest)) reasons.push(FOLDED_REASON.flowClose)
  if (FOLDED_EXPLICIT.test(rest)) reasons.push(FOLDED_REASON.explicit)
  const flow: string[] = []
  let node = true
  let block = -1
  // `entry`: começo do nó de bloco atual; `fresh`: até aqui só indicadores (`- `, `? `, `: `) e propriedades.
  let entry = 0
  let fresh = true
  const begin = () => {
    if (fresh && flow.length === 0) entry = at
    fresh = false
  }
  let at = 0
  while (at < rest.length) {
    const char = rest[at]
    const next = rest[at + 1]
    if (foldedBlank(char)) {
      at += 1
    } else if (char === '#' && foldedBlank(rest[at - 1])) {
      break
    } else if (char === ':' && (foldedBlank(next) || (flow.length > 0 && FOLDED_FLOW_END.test(next)))) {
      if (fresh && flow.length === 0) entry = at
      at += 1
      node = true
    } else if (flow.length > 0 && char === ',') {
      at += 1
      node = true
    } else if (char === '}' || char === ']') {
      flow.pop()
      at += 1
      node = false
    } else if (!node) {
      break
    } else if ((char === '?' || char === '-') && foldedBlank(next)) {
      if (fresh && flow.length === 0) entry = at
      at += 1
    } else if (char === '!' || char === '&') {
      at += /^(?:!<[^>\s]*>|[^\s,[\]{}]+)/.exec(rest.slice(at))?.[0].length ?? 1
    } else if (char === "'") {
      begin()
      let end = at + 1
      for (;;) {
        const quote = rest.indexOf("'", end)
        if (quote < 0) {
          end = -1
          break
        }
        end = quote + 1
        if (rest[end] !== "'") break
        end += 1
      }
      if (end < 0) {
        reasons.push(FOLDED_REASON.quote)
        break
      }
      at = end
      node = false
    } else if (char === '"') {
      begin()
      let end = at + 1
      while (end < rest.length && rest[end] !== '"') end += rest[end] === '\\' ? 2 : 1
      // Aspa dupla aberta: reprova no AC22 da REL-FIX-030; aqui a linha termina.
      if (end >= rest.length) break
      at = end + 1
      node = false
    } else if (char === '{' || char === '[') {
      begin()
      flow.push(char)
      at += 1
    } else if (flow.length === 0 && FOLDED_BLOCK.test(rest.slice(at))) {
      block = entry
      break
    } else {
      begin()
      at = foldedPlainEnd(rest, at, flow.length > 0)
      node = false
    }
  }
  if (flow.length > 0) reasons.push(FOLDED_REASON.flowOpen)
  return { reasons, block }
}

// R1 a R4 em toda linha, fora de comentário e do corpo de escalar em bloco (recuo maior que a coluna do nó que
// contém o cabeçalho: a coluna da linha, mais os `- ` tirados, mais o `block` de `foldedScan`; `dupKeyProblems`
// segue com o recuo da linha); U+FEFF reprova em QUALQUER lugar, inclusive comentário e corpo de
// bloco. CR, U+0085, U+2028 e U+2029 dividem a linha; a linha acusada é a física (LF), uma vez, com os motivos.
function foldedFormProblems(file: string, source: string): FoldedFormProblem[] {
  const problems: FoldedFormProblem[] = []
  let block = -1
  source.split('\n').forEach((physical, index) => {
    const reasons: string[] = []
    if (FOLDED_BOM.test(physical)) reasons.push(FOLDED_REASON.bom)
    for (const text of physical.split(DUP_KEY_BREAK)) {
      if (text.trim() === '') continue
      const indent = /^ */.exec(text)?.[0].length ?? 0
      if (block >= 0) {
        if (indent > block) continue
        block = -1
      }
      let rest = text.slice(indent)
      let column = indent
      for (let item = DUP_KEY_ITEM.exec(rest); item; item = DUP_KEY_ITEM.exec(rest)) {
        column += item[0].length
        rest = rest.slice(item[0].length)
      }
      const scan = foldedScan(rest)
      reasons.push(...scan.reasons)
      if (scan.block >= 0) block = column + scan.block
    }
    if (reasons.length > 0) problems.push({ file, line: index + 1, text: physical.trim().slice(0, 120), reason: [...new Set(reasons)].join('; ') })
  })
  return problems
}

const FOLDED_FIX = 'forma que o texto mostra de um jeito e o YAML lê de outro (REL-FIX-073, B-95): os guardrails de texto (G2, G3, '
  + 'chave repetida) leem a linha e o YAML lê outra coisa. Conserto: escreva a aspa simples ou a coleção em fluxo ({ } ou [ ]) '
  + 'inteira na mesma linha, escreva a chave do "?" na mesma linha ("? chave") ou use "chave:", e tire o U+FEFF. Comentário e '
  + 'corpo de escalar em bloco (run: |) não são lidos; se a linha é só texto, reescreva-a para a aspa, o { ou o [ não abrirem o valor.'

const workflowFoldedProblems = (readFile: (file: string) => string) => workflowFiles.flatMap((file) => foldedFormProblems(file, readFile(file)))

// A asserção única do AC7: uma linha por problema (arquivo, linha, texto aparado, motivo) e o conserto uma vez.
function assertNoFoldedForms(problems: FoldedFormProblem[]) {
  assert.ok(
    problems.length === 0,
    `${problems.map((problem) => `.github/workflows/${problem.file}:${problem.line}: ${problem.text}: ${problem.reason}`).join('\n')}\n${FOLDED_FIX}`,
  )
}

test('REL-FIX-073 (AC1): nenhum workflow tem forma que o texto mostra de um jeito e o YAML lê de outro', () => {
  assertNoFoldedForms(workflowFoldedProblems(readWorkflow))
})

// D4: a cópia de G2 (`:839`), de G3 (`:853`, com o controle de cobertura de `stepsUsing`) e o detector da
// REL-FIX-039 sobre o ci.yml da amostra; os testes deles não mudam. Toda burla tem de enganar o de hoje.
type FoldedGuard = 'G2' | 'G3' | 'DUP'
function foldedGuardAccepts(guard: FoldedGuard, source: string) {
  if (guard === 'DUP') return dupKeyProblems('ci.yml', source).length === 0
  const action = guard === 'G2' ? 'actions/checkout' : 'actions/setup-node'
  const steps = workflowSteps(source).filter((step) => usesAction(step.text, action))
  if (steps.length !== withoutComments(source).split(`${action}@`).length - 1) return false
  return steps.every((step) => {
    const withText = stepWith(step.text)
    if (guard === 'G2') return /^ {10}persist-credentials: false(?:\s+#.*)?$/m.test(withText)
    const raw = withText.match(/^ {10}node-version:(.*)$/m)?.[1]
    return raw?.replace(/\s+#.*$/, '').trim().replace(/^(['"])(.*)\1$/, '$2') === nodeVersionFloor()
  })
}

// Autoteste em memória: o ci.yml real com as linhas da fonte ao fim (`withWorkflowSource`); `bom` põe U+FEFF
// (por escape) antes da linha 1. `must`: índices, dentro da fonte, das linhas que têm de ser acusadas; nenhuma
// linha fora da fonte (nem a 1, salvo com `bom`) pode sair. Grupo B (burla: reprova) ou C (controle: passa).
type FoldedSource = { id: string, ac: string, group: 'B' | 'C', guards: FoldedGuard[], lines: string[], must?: number[], bom?: true }
const FOLDED_CO = DUP_CO.slice(0, 3)
const FOLDED_NODE = DUP_NODE.slice(0, 3)
const FOLDED_NV = '          node-version: 22.18.0'
const FOLDED_SOURCES: FoldedSource[] = [
  // B-95 (1): aspa simples aberta (F1 do @sm; A1 e A4 do @po, com apóstrofo no meio de escalar simples antes).
  { id: 'F1-pc', ac: 'AC2', group: 'B', guards: ['G2', 'DUP'], lines: [...FOLDED_CO, "          sparse-checkout: 'web", DUP_PC, "          '"], must: [3, 5] },
  { id: 'F1-nv', ac: 'AC2', group: 'B', guards: ['G3', 'DUP'], lines: [...FOLDED_NODE, "          x: 'a", FOLDED_NV, "          '"], must: [3, 5] },
  { id: 'A1', ac: 'AC2', group: 'B', guards: ['G2', 'DUP'], lines: [...FOLDED_CO, "          it's: 'web", DUP_PC, "          a' # b'"], must: [3] },
  { id: 'A4', ac: 'AC2', group: 'B', guards: ['G3', 'DUP'], lines: [...FOLDED_NODE, "          it's: 'a", FOLDED_NV, "          b' # c'"], must: [3] },
  // B-95 (2): coleção em fluxo aberta no fim da linha e fechada numa linha que começa por `}` ou `]`.
  { id: 'F2-pc', ac: 'AC3', group: 'B', guards: ['G2', 'DUP'], lines: [...FOLDED_CO, '          x: {', DUP_PC, '          }'], must: [3, 5] },
  { id: 'F2-nv', ac: 'AC3', group: 'B', guards: ['G3', 'DUP'], lines: [...FOLDED_NODE, '          x: {', FOLDED_NV, '          }'], must: [3, 5] },
  { id: 'F2s-pc', ac: 'AC3', group: 'B', guards: ['G2', 'DUP'], lines: [...FOLDED_CO, '          x: [', DUP_PC, '          ]'], must: [3, 5] },
  { id: 'A2', ac: 'AC3', group: 'B', guards: ['G2', 'DUP'], lines: [...FOLDED_CO, '          x}: {', DUP_PC, '          }'], must: [3, 5] },
  { id: 'A3', ac: 'AC3', group: 'B', guards: ['G2', 'DUP'], lines: [...FOLDED_CO, '          x]: [', DUP_PC, '          ]'], must: [3, 5] },
  // B-95 (3): as mesmas com a linha de dentro em recuo menor; o `true` (ou o 18.0.0) escrito depois vence.
  { id: 'F3a-pc', ac: 'AC4', group: 'B', guards: ['G2', 'DUP'], lines: [...DUP_CO, "          sparse-checkout: 'web", "        x: y'", '          persist-credentials: true'], must: [4] },
  { id: 'F3b-pc', ac: 'AC4', group: 'B', guards: ['G2', 'DUP'], lines: [...DUP_CO, '          x: [', '        y: 1 ]', '          persist-credentials: true'], must: [4] },
  { id: 'F3a-nv', ac: 'AC4', group: 'B', guards: ['G3', 'DUP'], lines: [...DUP_NODE, "          x: 'a", "        y: z'", "          node-version: '18.0.0'"], must: [4] },
  { id: 'F3b-nv', ac: 'AC4', group: 'B', guards: ['G3', 'DUP'], lines: [...DUP_NODE, '          x: [', '        y: 1 ]', "          node-version: '18.0.0'"], must: [4] },
  // B-95 (4): `?` sem a chave na linha (sozinho, com cabeçalho de bloco com corte, com tag, com comentário) e o
  // segundo `with` escrito assim. ITEM-Q (M9): o `- ` antes do `?` não muda nada.
  { id: 'F4a-pc', ac: 'AC5', group: 'B', guards: ['G2', 'DUP'], lines: [...DUP_CO, '          ?', '            persist-credentials', '          : true'], must: [4] },
  { id: 'F4b-pc', ac: 'AC5', group: 'B', guards: ['G2', 'DUP'], lines: [...DUP_CO, '          ? |-', '            persist-credentials', '          : true'], must: [4] },
  { id: 'F4c-pc', ac: 'AC5', group: 'B', guards: ['G2', 'DUP'], lines: [...DUP_CO, '          ? !!str', '            persist-credentials', '          : true'], must: [4] },
  { id: 'F4d', ac: 'AC5', group: 'B', guards: ['G2', 'DUP'], lines: [...DUP_CO, '        ?', '          with', '        :', '          ref: main'], must: [4] },
  { id: 'A5', ac: 'AC5', group: 'B', guards: ['G2', 'DUP'], lines: [...DUP_CO, '          ? # c', '            persist-credentials', '          : true'], must: [4] },
  { id: 'ITEM-Q', ac: 'AC5', group: 'B', guards: [], lines: ['      - ?', '          name', '        : Extra', '        run: echo ok'], must: [0] },
  // B-95 (5): U+FEFF no início do arquivo (esconde o `name:` da linha 1) e no começo de uma linha do meio.
  { id: 'F5', ac: 'AC6', group: 'B', guards: ['DUP'], lines: ['name: outro nome'], bom: true },
  { id: 'F5-MEIO', ac: 'AC6', group: 'B', guards: ['G2', 'DUP'], lines: [...DUP_CO, '\uFEFF          persist-credentials: true'], must: [4] },
  // Pós-gate (TEST-RF73-01; W1, W4 a W7 e W3b do gate): chave explícita com mapa ou sequência compacta no valor
  // (`: a: |`, `: - |`) e escalar em bloco nele. O nó compacto começa na coluna 12, o corpo do bloco só passa dela,
  // e a linha da coluna 12 é chave ou item para o YAML: a aspa ou o `[` abertos ali engolem a linha da coluna 10.
  { id: 'W1-pc', ac: 'AC2', group: 'B', guards: ['G2', 'DUP'], lines: [...FOLDED_CO, '          fetch-depth: 0', '          ? k', '          : a: |', "            b: 'web", DUP_PC, "            c'"], must: [6] },
  { id: 'W5-pc', ac: 'AC2', group: 'B', guards: ['G2', 'DUP'], lines: [...FOLDED_CO, '          fetch-depth: 0', '          ? k', '          : a: >-', "            b: 'web", DUP_PC, "            c'"], must: [6] },
  { id: 'W7-pc', ac: 'AC2', group: 'B', guards: ['G2', 'DUP'], lines: [...FOLDED_CO, '          fetch-depth: 0', '          ? k', '          : a: |-', "            b: 'web", DUP_PC, "            c'", '          ref: main'], must: [6] },
  { id: 'W4-pc', ac: 'AC3', group: 'B', guards: ['G2', 'DUP'], lines: [...FOLDED_CO, '          fetch-depth: 0', '          ? k', '          : a: |', '            b: [', DUP_PC, '            c ]'], must: [6] },
  { id: 'W6-pc', ac: 'AC2', group: 'B', guards: ['G2', 'DUP'], lines: [...FOLDED_CO, '          fetch-depth: 0', '          ? k', '          : - |', "            - 'web", DUP_PC, "            c'"], must: [6] },
  { id: 'W6s-pc', ac: 'AC3', group: 'B', guards: ['G2', 'DUP'], lines: [...FOLDED_CO, '          fetch-depth: 0', '          ? k', '          : - |-', '            - [', DUP_PC, '            c ]'], must: [6] },
  { id: 'W3b-nv', ac: 'AC2', group: 'B', guards: ['G3', 'DUP'], lines: [...FOLDED_NODE, '          ? k', '          : a: |', "            b: 'web", FOLDED_NV, "            c'"], must: [5] },
  { id: 'QK7-pc', ac: 'AC2', group: 'B', guards: ['G2', 'DUP'], lines: [...FOLDED_CO, '          ? k', "          : 'a': |", "            b: 'web", DUP_PC, "            c'"], must: [5] },
  { id: 'QK7dq-pc', ac: 'AC2', group: 'B', guards: ['G2', 'DUP'], lines: [...FOLDED_CO, '          ? k', '          : "a": |', "            b: 'web", DUP_PC, "            c'"], must: [5] },
  { id: 'QK7-nv', ac: 'AC2', group: 'B', guards: ['G3', 'DUP'], lines: [...FOLDED_NODE, '          ? k', "          : 'a': |", "            b: 'web", FOLDED_NV, "            c'"], must: [5] },
  { id: 'QK7dq-nv', ac: 'AC2', group: 'B', guards: ['G3', 'DUP'], lines: [...FOLDED_NODE, '          ? k', '          : "a": |', "            b: 'web", FOLDED_NV, "            c'"], must: [5] },
  // Pós-gate (TEST-RF73-02; Q5, Q7, Q8 e Q11 do gate): aspa escapada dentro da aspa aberta, a F1-pc em CRLF, CR no
  // meio da linha depois de um comentário (sem dividir a linha, o `#` esconderia o resto), `? 'k` aberto e a forma
  // no mesmo recuo de um `run: |` anterior do mesmo passo (o `with:` da coluna 8 fecha o corpo).
  // CRLF e CR-COMENT sem D4: o G2 de hoje já reprova as duas (`with:` seguido de CR não é lido e o `.` do recorte
  // não passa do CR); elas prendem a divisão da linha no detector.
  { id: 'ESC-pc', ac: 'AC2', group: 'B', guards: ['G2', 'DUP'], lines: [...FOLDED_CO, "          x: 'it''s", DUP_PC, "          '"], must: [3, 5] },
  { id: 'CRLF', ac: 'AC2', group: 'B', guards: [], lines: [...FOLDED_CO, "          sparse-checkout: 'web", DUP_PC, "          '"].map((line) => `${line}\r`), must: [3, 5] },
  { id: 'CR-COMENT', ac: 'AC2', group: 'B', guards: [], lines: [...FOLDED_CO, "          fetch-depth: 0 # c\r          sparse-checkout: 'web", DUP_PC, "          '"], must: [3, 5] },
  { id: 'Q-ASPA-pc', ac: 'AC2', group: 'B', guards: ['G2', 'DUP'], lines: [...FOLDED_CO, "          ? 'k", DUP_PC, "          '", '          : x'], must: [3, 5] },
  { id: 'RECUO-pc', ac: 'AC2', group: 'B', guards: ['G2', 'DUP'], lines: ['      - name: Checkout extra', `        uses: ${CHECKOUT_PIN}`, '        run: |', '          echo a', '        with:', "          sparse-checkout: 'web", DUP_PC, "          '"], must: [5, 7] },
  // AC8: o item `- ` na frente da regra; e as formas legítimas (grupo C).
  { id: 'ITEM-FLUXO', ac: 'AC8', group: 'B', guards: [], lines: ['      - name: Item', '        env:', '          L:', '            - x: {', '              a: 1 }', '        run: echo ok'], must: [3] },
  { id: 'C-ASPAS', ac: 'AC8', group: 'C', guards: [], lines: ["      - name: 'a: b'", "        run: echo 'x'", '        env:', "          W: 'it''s'", "          V: ''", '          Z: "a: b"'] },
  { id: 'C-FLUXO', ac: 'AC8', group: 'C', guards: [], lines: ['      - name: Fluxo', '        with: { a: 1, b: [1, 2], c: { d: "}" } }', "        env: { E: 'x, y', F: [] }", '        run: echo ok'] },
  { id: 'C-EXPR', ac: 'AC8', group: 'C', guards: [], lines: ['      - name: Expr', "        if: ${{ github.event_name == 'push' }}", "        run: echo ${{ format('{0}', 'x') }}"] },
  { id: 'C-COMENT', ac: 'AC8', group: 'C', guards: [], lines: ["      # curl -H 'Accept:", "      # application/x'", "      # passo: 'aberto", '      # mapa: {', '      #}', '      # ?', "      - name: Coment # it's [x {y", "        if: x == 'a' # it's", "        run: echo ok # x: '", '        env: # { [', "          A: '1' # it's"] },
  { id: 'C-MEIO', ac: 'AC8', group: 'C', guards: [], lines: ["      - name: Don't", '        run: echo [x', '      - name: Eco', '        run: echo {x', '      - name: Aspas', '        run: echo "it\'s"', '      - name: Hash', "        run: echo 'a # b'", "      - name: 'a # b'", '        run: echo ok'] },
  { id: 'C-BLOCO', ac: 'AC8', group: 'C', guards: [], lines: ['      - name: Bloco', '        run: |', '          x: {', "          echo it's", "          '", '          arr=[', '          ]', '          ?', '          ? k', '', '          }', '        env:', '          A: >- # c', '            x: [', "            it's: 'a", '          B: |2', '              {'] },
  { id: 'C-EXPL', ac: 'AC8', group: 'C', guards: [], lines: ['      - name: Explicita', '        env:', '          ? persist-credentials', '          : false', '          ? persist-credentials-b # c', '          : x', '        run: echo ok'] },
  { id: 'C-ITEM', ac: 'AC8', group: 'C', guards: [], lines: ['      - name: Item', '        env:', '          L:', '            - x: { a: 1 }', "            - 'b'", '            - [c]', '        run: echo ok'] },
  // Pós-gate (TEST-RF73-01): o corpo de bloco dentro de mapa ou sequência compacta (coluna 14) segue pulado.
  { id: 'C-COMPACTO', ac: 'AC8', group: 'C', guards: [], lines: ['      - name: Compacto', '        env:', '          ? k', '          : a: |', "              it's: 'x", '              y: [', '            b: 1', '          ? k2', '          : - >-', "              '", '            - c', '        run: echo ok'] },
]

const foldedSourceText = (source: FoldedSource) => `${source.bom ? '\uFEFF' : ''}${withWorkflowSource('ci.yml', source.lines)('ci.yml')}`

for (const source of FOLDED_SOURCES) {
  const { id, ac, group, guards, lines, must = [], bom } = source
  test(`REL-FIX-073 (${ac}): ${id} (${group === 'C' ? 'controle' : 'burla'}) ${group === 'C' ? 'passa' : 'reprova'}`, () => {
    const text = foldedSourceText(source)
    const problems = workflowFoldedProblems((name) => (name === 'ci.yml' ? text : readWorkflow(name)))
    if (group === 'C') {
      assert.deepEqual(problems, [], `${id}: controle reprovado`)
      assert.deepEqual(dupKeyProblems('ci.yml', text), [], `${id}: controle reprovado pelo detector da REL-FIX-039`)
      for (const guard of ['G2', 'G3'] as const) assert.ok(foldedGuardAccepts(guard, text), `${id}: controle reprovado pela cópia de ${guard}`)
      return
    }
    for (const guard of guards) assert.ok(foldedGuardAccepts(guard, text), `${id}: ${guard} de hoje já reprova a amostra (D4: a burla tem de enganar o guardrail de hoje)`)
    const start = workflowLineCount('ci.yml')
    assert.ok(problems.length > 0, `${id}: nenhuma linha acusada`)
    for (const problem of problems) {
      assert.equal(problem.file, 'ci.yml', `${id}: problema acusado em ${problem.file}, fora do arquivo da fonte`)
      assert.ok(
        (problem.line > start && problem.line <= start + lines.length) || (bom && problem.line === 1),
        `${id}: linha ${problem.line} acusada fora da fonte (linhas ${start + 1} a ${start + lines.length}): ${problem.text}`,
      )
    }
    const accused = problems.map((problem) => problem.line)
    for (const index of must) assert.ok(accused.includes(start + 1 + index), `${id}: linha ${index + 1} da fonte não acusada (acusadas: ${accused.join(', ')})`)
    if (bom) assert.deepEqual(problems.map((problem) => [problem.line, problem.reason]), [[1, FOLDED_REASON.bom]], `${id}: U+FEFF da linha 1 não acusado`)
    if (ac === 'AC6') assert.ok(problems.every((problem) => problem.reason.includes('U+FEFF')), `${id}: motivo sem U+FEFF`)
  })
}

// D4 não é vazia: a cópia de G2, G3 e o detector da REL-FIX-039 reprovam a forma direta (sem a chave, outra
// versão, chave repetida) e aceitam o ci.yml real.
test('REL-FIX-073 (AC2 a AC6, D4): a cópia dos guardrails de hoje reprova a forma direta e aceita o ci.yml real', () => {
  for (const guard of ['G2', 'G3', 'DUP'] as const) assert.ok(foldedGuardAccepts(guard, ci), `${guard}: ci.yml real reprovado`)
  assert.equal(foldedGuardAccepts('G2', withWorkflowSource('ci.yml', FOLDED_CO)('ci.yml')), false, 'G2: checkout sem with aceito')
  assert.equal(foldedGuardAccepts('G2', withWorkflowSource('ci.yml', [...FOLDED_CO, '          persist-credentials: true'])('ci.yml')), false, 'G2: true aceito')
  assert.equal(foldedGuardAccepts('G3', withWorkflowSource('ci.yml', [...FOLDED_NODE, "          node-version: '18.0.0'"])('ci.yml')), false, 'G3: 18.0.0 aceito')
  assert.equal(foldedGuardAccepts('DUP', withWorkflowSource('ci.yml', [...DUP_CO, '          persist-credentials: true'])('ci.yml')), false, 'DUP: chave repetida aceita')
  // TEST-RF73-03 (Q4 do gate): menção a `<ação>@` fora de passo reconhecido (passo em fluxo) reprova, como no stepsUsing.
  assert.equal(foldedGuardAccepts('G2', withWorkflowSource('ci.yml', [`      - { name: Fluxo, uses: ${CHECKOUT_PIN} }`])('ci.yml')), false, 'G2: checkout em fluxo aceito (sem a contagem de menções)')
  assert.equal(foldedGuardAccepts('G3', withWorkflowSource('ci.yml', [`      - { name: Fluxo, uses: ${SETUP_NODE_PIN} }`])('ci.yml')), false, 'G3: setup-node em fluxo aceito (sem a contagem de menções)')
})

// TEST-RF73-03 (Q1 e Q1b do gate): a D4 prova contra a cópia em `foldedGuardAccepts`, e o G2, o G3 e o `stepsUsing`
// leem o disco (não dá para rodá-los sobre a amostra sem editá-los). Este teste lê o próprio arquivo e prende a
// cópia aos originais: as expressões que decidem estão escritas iguais nos dois lados, e o corpo do G2, do G3 e do
// `stepsUsing` não ganhou asserção, `if`, `continue`, `return` nem `catch` a mais. Quem mudar G2, G3 ou `stepsUsing`
// muda a cópia e esta lista no mesmo PR.
test('REL-FIX-073 (D4, TEST-RF73-03): a cópia em foldedGuardAccepts tem as expressões de G2, G3 e stepsUsing', () => {
  const self = read('web/tests/unit/guardrails/ci-workflows.test.ts')
  const body = (marker: string) => {
    const start = self.indexOf(marker)
    assert.ok(start >= 0 && self.indexOf(marker, start + 1) < 0, `"${marker.trim()}" não aparece uma vez só no começo de linha`)
    return self.slice(start, self.indexOf('\n}', start))
  }
  const g2 = body("\ntest('REL-FIX-004 (G2, TEST-RF2-05 b)")
  const g3 = body("\ntest('REL-FIX-004 (G3, TEST-RF2-05 c)")
  const using = body('\nfunction stepsUsing(')
  const copy = body('\nfunction foldedGuardAccepts(')
  const ties: Array<[string, string, string[]]> = [
    ['G2', g2, ['/^ {10}persist-credentials: false(?:\\s+#.*)?$/m', 'stepWith(step.text)']],
    ['G3', g3, ['.match(/^ {10}node-version:(.*)$/m)?.[1]', "raw?.replace(/\\s+#.*$/, '').trim().replace(/^(['\"])(.*)\\1$/, '$2')", 'stepWith(step.text)']],
    ['stepsUsing', using, ['workflowSteps(source).filter((step) => usesAction(step.text, action))', 'withoutComments(source).split(`${action}@`).length - 1']],
  ]
  for (const [name, original, parts] of ties) {
    for (const part of parts) {
      assert.ok(original.includes(part), `${name}: "${part}" saiu do original; mude a cópia em foldedGuardAccepts e esta lista juntas`)
      assert.ok(copy.includes(part), `foldedGuardAccepts: "${part}" do ${name} saiu da cópia`)
    }
  }
  // O que a cópia faz por outro caminho: chamar stepsUsing, comparar com o piso e exigir a contagem.
  for (const [name, original, part] of [
    ['G2', g2, "stepsUsing(file, 'actions/checkout')"],
    ['G3', g3, "stepsUsing(file, 'actions/setup-node')"],
    ['G3', g3, 'const floor = nodeVersionFloor()'],
    ['G3', g3, 'assert.equal(version, floor,'],
    ['stepsUsing', using, 'assert.equal(\n    steps.length,\n    mentions,'],
  ] as const) assert.ok(original.includes(part), `${name}: "${part}" saiu do original; confira a cópia em foldedGuardAccepts`)
  for (const part of ['=== nodeVersionFloor()', 'steps.length !== withoutComments(source)']) assert.ok(copy.includes(part), `foldedGuardAccepts sem "${part}"`)
  const count = (text: string, pattern: RegExp) => text.match(pattern)?.length ?? 0
  for (const [name, original, asserts, ifs, returns] of [['G2', g2, 2, 1, 0], ['G3', g3, 4, 1, 0], ['stepsUsing', using, 1, 0, 1]] as const) {
    assert.equal(count(original, /\bassert\.\w+\(/g), asserts, `${name}: número de asserções mudou; confira a cópia em foldedGuardAccepts`)
    assert.equal(count(original, /\bif \(/g), ifs, `${name}: número de if mudou; confira a cópia em foldedGuardAccepts`)
    assert.equal(count(original, /\breturn\b/g), returns, `${name}: número de return mudou; confira a cópia em foldedGuardAccepts`)
    assert.equal(count(original, /\b(?:continue|catch)\b/g), 0, `${name}: continue ou catch no original; confira a cópia em foldedGuardAccepts`)
  }
})

// AC7: a mensagem diz arquivo, linha física, texto aparado a 120 caracteres e motivo, uma linha por problema, e o
// conserto uma vez; nada do workflow além das linhas acusadas. F1-pc no ci.yml e uma linha longa no staging.yml.
test('REL-FIX-073 (AC7): a falha diz arquivo, linha, texto, motivo e conserto, sem despejar o workflow', () => {
  const f1 = FOLDED_SOURCES.find((source) => source.id === 'F1-pc')
  assert.ok(f1, 'F1-pc fora de FOLDED_SOURCES')
  const long = [`      - name: Longo`, `        with: { a: ${'x'.repeat(120)}`]
  const readBoth = (name: string) => (name === 'ci.yml' ? withWorkflowSource('ci.yml', f1.lines) : withWorkflowSource('staging.yml', long))(name)
  const ciAt = workflowLineCount('ci.yml')
  const stagingAt = workflowLineCount('staging.yml') + 2
  const expected = `.github/workflows/ci.yml:${ciAt + 4}: sparse-checkout: 'web: ${FOLDED_REASON.quote}\n`
    + `.github/workflows/ci.yml:${ciAt + 6}: ': ${FOLDED_REASON.quote}\n`
    + `.github/workflows/staging.yml:${stagingAt}: ${`with: { a: ${'x'.repeat(120)}`.slice(0, 120)}: ${FOLDED_REASON.flowOpen}\n${FOLDED_FIX}`
  assert.throws(
    () => assertNoFoldedForms(workflowFoldedProblems(readBoth)),
    (error: unknown) => {
      assert.ok(error instanceof assert.AssertionError, `esperava AssertionError, veio ${String(error)}`)
      assert.equal(error.message, expected)
      for (const part of ['inteira na mesma linha', '"? chave"', '"chave:"', 'tire o U+FEFF']) assert.ok(FOLDED_FIX.includes(part), `conserto sem "${part}"`)
      return true
    },
  )
})

// REL-FIX-075 (B-79; INFO-RF30-02 do gate da REL-FIX-030): a chave `uses` fabricada por tag de YAML. `!!binary
// dXNlcw==` como chave (bloco, fluxo, `? `), `!<tag:yaml.org,2002:binary>`, `!!%62inary` e `%TAG` que redefine `!`
// dão a chave `uses` ao pacote `yaml` 2.9.0 e a chave em bytes ao PyYAML, sem a palavra `uses` e sem barra
// invertida: nenhum detector de texto acima as vê. Detector por acréscimo que REPROVA a tag e a diretiva, sem
// lê-las: `!!` e `!<` em qualquer lugar da linha e `%` no começo da linha (diretiva; também depois de CR, U+0085,
// U+2028 e U+2029, que o PyYAML conta como quebra, e de U+FEFF, o BOM). Nenhuma linha é pulada (nem comentário,
// nem `run:`). A tag local (`!x`) sem diretiva não fabrica chave e não é lida. Limites no item (viii) acima.
type TagProblem = { file: string, line: number, text: string }

const YAML_TAG_BREAK = String.raw`[\r\u0085\u2028\u2029\uFEFF]`
const YAML_FABRICATED_TAG = new RegExp(`!!|!<|(?:^|${YAML_TAG_BREAK})%`)

function tagProblems(file: string, source: string): TagProblem[] {
  return source.split('\n').flatMap((text, index) => {
    if (!YAML_FABRICATED_TAG.test(text)) return []
    return [{ file, line: index + 1, text: text.trim().slice(0, 120) }]
  })
}

const TAG_FIX = 'tag de YAML (!! ou !<) ou diretiva (% no começo da linha) em workflow (AC22, REL-FIX-075, B-79). Uma tag pode fabricar a chave '
  + '"uses" sem a palavra e sem barra invertida (por exemplo !!binary dXNlcw==: o pacote yaml dá a chave "uses" e o PyYAML dá a chave em bytes), '
  + 'e o detector de uses não a vê. Conserto: escreva a chave em texto puro, como o resto do arquivo, e apague a tag e a diretiva; se a linha é '
  + 'só texto (run:, name:, comentário, expressão), reescreva para que "!!" e "!<" não apareçam e nenhuma linha comece com "%". '
  + 'Nenhuma linha é pulada, nem comentário. Para usar tag de propósito, abra uma story que crie a exceção.'

const workflowTagProblems = (readFile: (file: string) => string) => workflowFiles.flatMap((file) => tagProblems(file, readFile(file)))

function assertNoTags(problems: TagProblem[]) {
  assert.ok(
    problems.length === 0,
    `${problems.map((problem) => `.github/workflows/${problem.file}:${problem.line}: ${problem.text}`).join('\n')}\n${TAG_FIX}`,
  )
}

test('AC22 (REL-FIX-075): nenhum workflow tem tag de YAML (!!, !<) nem diretiva (%)', () => {
  assertNoTags(workflowTagProblems(readWorkflow))
})

// [id, grupo (B burla: reprova; FP falso positivo fixado: reprova; C controle: passa), arquivo, linhas ao fim, linhas no começo]
type TagSource = [id: string, group: 'B' | 'FP' | 'C', file: string, lines: string[], head?: string[]]
const TAG_KEY = `        !binary dXNlcw==: ${X}`
const TAG_SOURCES: TagSource[] = [
  ['T1', 'B', 'ci.yml', ['      - name: X', '        ? !!binary dXNlcw==', `        : ${X}`]],
  ['T2', 'B', 'ci.yml', ['      - name: X', `        !!binary dXNlcw==: ${X}`]],
  ['T3', 'B', 'ci.yml', [`      - { name: X, !!binary dXNlcw==: ${X} }`]],
  ['T4', 'B', 'ci.yml', ['      - name: X', `        !<tag:yaml.org,2002:binary> dXNlcw==: ${X}`]],
  ['T5', 'B', 'ci.yml', ['      - name: X', `        !!%62inary dXNlcw==: ${X}`]],
  ['T6', 'B', 'ci.yml', ['      - name: X', TAG_KEY], ['%TAG ! tag:yaml.org,2002:', '---']],
  ['T7', 'B', 'ci.yml', ['      - name: X', `        !e!binary dXNlcw==: ${X}`], ['%TAG !e! tag:yaml.org,2002:', '---']],
  ['T8', 'B', 'ci.yml', [`      - !!binary dXNlcw==: ${X}`]],
  ['T9', 'B', 'ci.yml', ['      - name: X', TAG_KEY], ['# x\r%TAG ! tag:yaml.org,2002:', '---']],
  ['T10', 'B', 'ci.yml', ['      - name: X', TAG_KEY], ['# x\u0085%TAG ! tag:yaml.org,2002:', '---']],
  ['T11', 'B', 'ci.yml', ['      - name: X', TAG_KEY], ['# x\u2028%TAG ! tag:yaml.org,2002:', '---']],
  ['T12', 'B', 'ci.yml', ['      - name: X', TAG_KEY], ['# x\u2029%TAG ! tag:yaml.org,2002:', '---']],
  ['T13', 'B', 'staging.yml', ['      - name: X', `        !!binary dXNlcw==: ${X}`]],
  ['T14', 'B', 'ci.yml', ['      - name: X', TAG_KEY], ['\uFEFF%TAG ! tag:yaml.org,2002:', '---']],
  ['FP1', 'FP', 'ci.yml', ['        run: echo "pronto!!"']],
  ['FP2', 'FP', 'ci.yml', ['        if: ${{ !!inputs.x }}']],
  ['FP3', 'FP', 'ci.yml', ['      # nota!! importante']],
  ['FP4', 'FP', 'ci.yml', ['        run: echo "ok!<br>"']],
  ['FP5', 'FP', 'ci.yml', ['      - name: X'], ['%YAML 1.2', '---']],
  ['C1', 'C', 'ci.yml', ['        if: ${{ !cancelled() }}', '        run: echo ok']],
  ['C2', 'C', 'ci.yml', ['        run: |', '          if [ -z "${!name:-}" ]; then echo x; fi', '          f=(a/[!_]*/b.json)']],
  ['C3', 'C', 'ci.yml', ['        run: printf \'%s\\n\' "$x" && [ "$a" != "$b" ]']],
  ['C4', 'C', 'ci.yml', ['      - name: X', '        !x run: echo ok']],
  ['C5', 'C', 'ci.yml', ['      - name: X'], [' %TAG ! tag:yaml.org,2002:', '---']],
  ['C6', 'C', 'ci.yml', ['      - name: X', `        run: echo "50%"`]],
]

const tagSourceText = (file: string, lines: string[], head: string[] = []) => (name: string) => {
  const text = readWorkflow(name)
  if (name !== file) return text
  return `${head.map((line) => `${line}\n`).join('')}${text}${text.endsWith('\n') ? '' : '\n'}${lines.join('\n')}\n`
}

for (const [id, group, file, lines, head = []] of TAG_SOURCES) {
  const label = { B: 'burla', FP: 'falso positivo fixado', C: 'controle' }[group]
  test(`REL-FIX-075 (${group === 'C' ? 'AC4' : group === 'FP' ? 'AC5' : 'AC2'}): ${id} (${label}, ${file}) ${group === 'C' ? 'passa' : 'reprova'}`, () => {
    const problems = workflowTagProblems(tagSourceText(file, lines, head))
    if (group === 'C') {
      assert.deepEqual(problems, [], `${id}: controle reprovado`)
      return
    }
    assert.ok(problems.length > 0, `${id}: nenhuma linha acusada`)
    const start = workflowLineCount(file) + head.length
    for (const problem of problems) {
      assert.equal(problem.file, file, `${id}: problema acusado em ${problem.file}, fora do arquivo da fonte`)
      assert.ok(
        (problem.line <= head.length) || (problem.line > start && problem.line <= start + lines.length),
        `${id}: linha ${problem.line} acusada fora da fonte (começo: 1 a ${head.length}; fim: ${start + 1} a ${start + lines.length}): ${problem.text}`,
      )
    }
    if (head.length > 0 && head[0].includes('%TAG')) assert.equal(problems[0].line, 1, `${id}: diretiva da linha 1 não acusada`)
  })
}

test('REL-FIX-075 (AC3): a falha lista arquivo, linha, texto aparado e conserto, uma linha por problema, na ordem', () => {
  const lines = ['      - name: X', `        !!binary dXNlcw==: ${X}`, `        !<tag:yaml.org,2002:binary> dXNlcw==: ${X} # ${'y'.repeat(120)}`]
  const start = workflowLineCount('ci.yml')
  assert.throws(
    () => assertNoTags(workflowTagProblems(tagSourceText('ci.yml', lines))),
    (error: unknown) => {
      assert.ok(error instanceof assert.AssertionError, `esperava AssertionError, veio ${String(error)}`)
      const message = error.message
      const first = `.github/workflows/ci.yml:${start + 2}: ${lines[1].trim()}\n`
      const second = `.github/workflows/ci.yml:${start + 3}: ${lines[2].trim().slice(0, 120)}\n`
      assert.ok(message.includes(first), `mensagem sem a primeira linha: ${message}`)
      assert.ok(message.includes(second), `mensagem sem a segunda linha: ${message}`)
      assert.ok(lines[2].trim().length > 120, 'a segunda linha acusada deveria ter mais de 120 caracteres sem os espaços das pontas')
      assert.ok(!message.includes('y'.repeat(120)), `mensagem sem aparar a 120 caracteres: ${message}`)
      assert.ok(message.indexOf(first) < message.indexOf(second), `linhas fora de ordem: ${message}`)
      assert.ok(message.indexOf(second) < message.indexOf('Conserto: escreva'), `conserto antes das linhas: ${message}`)
      assert.ok(!message.includes(`ci.yml:${start + 1}: `), `a linha 1 da fonte não é problema: ${message}`)
      assert.ok(message.includes('abra uma story que crie a exceção'), `mensagem sem a frase da exceção: ${message}`)
      return true
    },
  )
})

// REL-FIX-079 (B-121; SEC-RF73-01 do gate da REL-FIX-073): G2 (`persist-credentials`) e G3 (`node-version`) leem só a
// linha da chave. Uma linha de baixo mais recuada que a chave, com ou sem linha em branco ou comentário no meio, junta-se
// ao valor: `node-version: 22.18.0` e `|| <19` na linha seguinte é lido pelo PyYAML 6.0.3 e pelo `yaml` 2.9.0 como o
// intervalo "22.18.0 || <19", e `persist-credentials: false` com `c'` embaixo vira "false c'" ou some; os guardrails
// de hoje aceitam as duas. Detector por acréscimo que REPROVA a continuação, sem ler o valor e sem dividir a linha física
// (por LF) para a janela: janela = a linha cuja chave é `persist-credentials:`, `node-version:`, `project:` ou `shell:` (qualquer
// recuo, no começo da linha ou, desde a REL-FIX-092, no começo de um pedaço dela depois de CR, U+0085, U+2028 ou U+2029) e as seguintes até a
// primeira que não seja em branco nem comentário de linha inteira, inclusive. Acusada: a primeira linha da janela com CR,
// U+0085, U+2028 ou U+2029 (um leitor quebra a linha nelas e o outro não; decisão D1 do @po); sem elas, a última da
// janela, se o recuo dela for MAIOR que o da chave. Limites no item (x) acima.
type ContinuationProblem = { file: string, line: number, key: string, text: string }

const CONTINUATION_KEY = /^([ \t]*(?:-[ \t]+)*)(["']?)(persist-credentials|node-version|project|shell)\2[ \t]*:/
const CONTINUATION_SKIP = /^[ \t]*(?:#.*)?$/
// REL-FIX-086 (B-126, SEC-RF79-01): os espaços que o `\s` do JavaScript casa e o YAML não lê como espaço. É o `\s`
// menos espaço, tabulação e LF (o YAML os lê como espaço ou quebra de linha), menos CR, U+2028 e U+2029 (a REL-FIX-079
// os reprova na janela de `persist-credentials:`, `node-version:`, `- project:` e `shell:`) e menos U+FEFF (R4 da
// REL-FIX-073). `CONTINUATION_BREAKS` passa a mostrar esses caracteres como `<U+XXXX>` na mensagem da REL-FIX-079
// (TEST-RF79-02).
const YAML_NOT_SPACE = /[\u{000B}\u{000C}\u{00A0}\u{1680}\u{2000}-\u{200A}\u{202F}\u{205F}\u{3000}]/u
const YAML_NOT_SPACE_ALL = new RegExp(YAML_NOT_SPACE.source, 'gu')
const CONTINUATION_BREAKS = new RegExp(`${DUP_KEY_BREAK.source}|${YAML_NOT_SPACE.source}`, 'gu')
const continuationIndent = (text: string) => /^ */.exec(text)?.[0].length ?? 0

function continuationProblems(file: string, source: string): ContinuationProblem[] {
  const lines = source.split('\n')
  return lines.flatMap((text, index) => {
    const match = text.split(DUP_KEY_BREAK).map((piece) => CONTINUATION_KEY.exec(piece)).find((found) => found !== null)
    if (!match) return []
    const key = match[3]
    const lead = match[1]
    const keyIndent = lead.length
    const end = lines.findIndex((line, at) => at > index && !CONTINUATION_SKIP.test(line))
    const broken = lead.includes('\t') ? 0 : lines.slice(index, end < 0 ? lines.length : end + 1).findIndex((line) => DUP_KEY_BREAK.test(line))
    if (broken < 0 && (end < 0 || continuationIndent(lines[end]) <= keyIndent)) return []
    const at = broken < 0 ? end : index + broken
    const shown = lines[at].replace(CONTINUATION_BREAKS, (char) => `<U+${char.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')}>`)
    return [{ file, line: at + 1, key, text: shown.trim().slice(0, 120) }]
  })
}

const CONTINUATION_FIX = 'continuação de valor em chave que um guardrail de texto lê só na linha da chave (REL-FIX-079, B-121): '
  + 'G2 lê "persist-credentials: false", G3 lê "node-version", G4 lê "- project: <nome>" e G5 e o defaults.run leem "shell:"; uma linha de baixo mais recuada junta-se ao valor '
  + '("node-version: 22.18.0" mais "|| <19" é lido pelo YAML como o intervalo "22.18.0 || <19"), e CR, U+0085, U+2028 '
  + 'ou U+2029 na linha da chave ou antes da linha seguinte quebram a linha para um leitor de YAML e não para outro. '
  + 'TAB no recuo da linha da chave ou depois do "-" também reprova a linha da chave (o recuo não é medido; o PyYAML recusa TAB no recuo e o yaml lê o valor assim mesmo). '
  + 'Conserto: apague a linha de continuação (ou o caractere, mostrado como <U+XXXX>) e deixe o valor inteiro na linha da chave; '
  + 'linha em branco e comentário entre a chave e a próxima chave não reprovam. '
  + 'Para uma continuação de propósito, abra uma story que crie a exceção.'

const workflowContinuationProblems = (readFile: (file: string) => string, files: string[] = workflowFiles) => files.flatMap((file) => continuationProblems(file, readFile(file)))

function assertNoContinuations(problems: ContinuationProblem[]) {
  assert.ok(
    problems.length === 0,
    `${problems.map((problem) => `.github/workflows/${problem.file}:${problem.line}: ${problem.text} (continuação de "${problem.key}")`).join('\n')}\n${CONTINUATION_FIX}`,
  )
}

test('REL-FIX-079 (AC4): nenhuma chave persist-credentials nem node-version dos workflows tem linha de continuação', () => {
  assertNoContinuations(workflowContinuationProblems(readWorkflow))
})

type ContinuationSource = { id: string, group: 'B' | 'C' | 'FP', file: string, lines: string[], guards: FoldedGuard[] }
const CONT_KEYS = {
  pc: { head: FOLDED_CO, key: DUP_PC, tail: "c'", guard: 'G2' },
  nv: { head: FOLDED_NODE, key: FOLDED_NV, tail: '|| <19', guard: 'G3' },
} as const
const CONT_PAD = '            '
const CONT_VARIANTS: Array<[id: string, build: (key: string, tail: string) => string[], guarded: boolean]> = [
  ['simples', (key, tail) => [key, `${CONT_PAD}${tail}`], true],
  ['branco', (key, tail) => [key, '', `${CONT_PAD}${tail}`], true],
  ['branco-com-espaco', (key, tail) => [key, '        ', `${CONT_PAD}${tail}`], true],
  ['recuo-mais-um', (key, tail) => [key, `           ${tail}`], true],
  ['comentario-no-meio', (key, tail) => [key, `${CONT_PAD}# nota`, `${CONT_PAD}${tail}`], true],
  ['comentario-de-fim', (key, tail) => [`${key} # nota`, `${CONT_PAD}${tail}`], true],
  ['tabulacao', (key, tail) => [key, `${CONT_PAD}\t${tail}`], true],
  ['hifen', (key) => [key, `${CONT_PAD}- x`], true],
  ['chave-valor', (key) => [key, `${CONT_PAD}a: b`], true],
  ['CR', (key, tail) => [`${key}\r${CONT_PAD}${tail}`], true],
  ['U+2028', (key, tail) => [`${key}\u{2028}${CONT_PAD}${tail}`], true],
  ['U+2029', (key, tail) => [`${key}\u{2029}${CONT_PAD}${tail}`], true],
  ['U+0085', (key, tail) => [`${key}\u{0085}${CONT_PAD}${tail}`], false],
  // D1 do @po: o separador na linha da chave ou numa linha da janela reprova em qualquer recuo.
  ['CR-recuo-0', (key, tail) => [`${key}\r${tail}`], true],
  ['U+2028-recuo-0', (key, tail) => [`${key}\u{2028}${tail}`], true],
  ['CR-comentario', (key) => [`${key}\r${CONT_PAD}# nota`], true],
  ['U+2028-na-linha-de-baixo', (key, tail) => [key, `${CONT_PAD}\u{2028}${tail}`], true],
  ['U+2028-abre-a-linha', (key, tail) => [key, `\u{2028}${CONT_PAD}${tail}`], true],
  ['U+2029-linha-em-branco', (key) => [key, `${CONT_PAD}\u{2029}`, '          fetch-depth: 0'], true],
]
const CONT_CONTROLS: Array<[id: string, build: (key: string) => string[]]> = [
  ['comentario-recuado-e-irma', (key) => [key, `${CONT_PAD}# nota`, '          fetch-depth: 0']],
  ['branco-e-irma', (key) => [key, '', '          fetch-depth: 0']],
  ['proximo-passo', (key) => [key, '', '      - name: Depois', '        run: echo ok']],
  ['fim-do-arquivo', (key) => [key]],
  ['comentario-de-fim-e-irma', (key) => [`${key} # nota`, '          fetch-depth: 0']],
  ['comentario-na-coluna-0', (key) => [key, '# nota', '          fetch-depth: 0']],
]
const CONT_SOURCES: ContinuationSource[] = [
  ...Object.entries(CONT_KEYS).flatMap(([name, { head, key, tail, guard }]) => [
    ...CONT_VARIANTS.map(([variant, build, guarded]): ContinuationSource => ({
      id: `${variant}-${name}`, group: 'B', file: 'ci.yml', lines: [...head, ...build(key, tail)], guards: guarded ? [guard, 'DUP'] : [],
    })),
    ...CONT_CONTROLS.map(([variant, build]): ContinuationSource => ({
      id: `${variant}-${name}`, group: 'C', file: 'ci.yml', lines: [...head, ...build(key)], guards: [],
    })),
  ]),
  { id: 'chave-parecida', group: 'C', file: 'ci.yml', lines: [...FOLDED_NODE, '          node-version-file: .nvmrc', `${CONT_PAD}x`, '          persist-credentials-extra: a', `${CONT_PAD}x`], guards: [] },
  { id: 'chave-em-comentario', group: 'C', file: 'ci.yml', lines: [...FOLDED_NODE, '          # node-version: 22.18.0', `${CONT_PAD}x`], guards: [] },
  { id: 'valor-entre-aspas', group: 'C', file: 'ci.yml', lines: [...DUP_NODE, "          cache: 'npm'"], guards: [] },
  { id: 'staging', group: 'B', file: 'staging.yml', lines: [...FOLDED_CO, DUP_PC, `${CONT_PAD}x`], guards: ['G2', 'DUP'] },
  { id: 'corpo-de-run-nv', group: 'FP', file: 'ci.yml', lines: ['      - name: Run extra', '        run: |', '          node-version: x', `${CONT_PAD}y`], guards: [] },
  { id: 'corpo-de-run-pc', group: 'FP', file: 'ci.yml', lines: ['      - name: Run extra', '        run: |', '          persist-credentials: x', `${CONT_PAD}y`], guards: [] },
  { id: 'lista-em-bloco', group: 'FP', file: 'ci.yml', lines: ['      - name: Run extra', '        env:', '          node-version:', `${CONT_PAD}- x`, '        run: echo ok'], guards: [] },
  { id: 'CRLF-na-chave', group: 'FP', file: 'ci.yml', lines: [...FOLDED_NODE, `${FOLDED_NV}\r`], guards: [] },
]

const continuationSourceText = ({ file, lines }: ContinuationSource) => withWorkflowSource(file, lines)

for (const source of CONT_SOURCES) {
  const { id, group, file, lines, guards } = source
  test(`REL-FIX-079 (${group === 'C' ? 'AC4' : group === 'FP' ? 'AC5' : 'AC2'}): ${id} (${group === 'C' ? 'controle' : group === 'FP' ? 'falso positivo fixado' : 'burla'}, ${file}) ${group === 'C' ? 'passa' : 'reprova'}`, () => {
    const read = continuationSourceText(source)
    const problems = workflowContinuationProblems(read)
    if (group === 'C') {
      assert.deepEqual(problems, [], `${id}: controle reprovado`)
      return
    }
    const text = read(file)
    for (const guard of guards) assert.ok(foldedGuardAccepts(guard, text), `${id}: ${guard} de hoje já reprova a amostra (a burla tem de enganar o guardrail de hoje)`)
    assert.ok(problems.length > 0, `${id}: nenhuma linha acusada`)
    const start = workflowLineCount(file)
    for (const problem of problems) {
      assert.equal(problem.file, file, `${id}: problema acusado em ${problem.file}, fora do arquivo da fonte`)
      assert.ok(problem.line > start && problem.line <= start + lines.length, `${id}: linha ${problem.line} acusada fora da fonte (linhas ${start + 1} a ${start + lines.length}): ${problem.text}`)
    }
  })
}

test('REL-FIX-079 (AC3): a falha lista arquivo, linha, texto aparado, a chave e o conserto, uma linha por problema, na ordem', () => {
  const long = `${CONT_PAD}${'y'.repeat(130)}`
  const read = withWorkflowSource('ci.yml', [...FOLDED_CO, DUP_PC, `${CONT_PAD}c'`, ...FOLDED_NODE, FOLDED_NV, long, ...FOLDED_CO, `${DUP_PC}\u{2028}c'`, `${CONT_PAD}d`])
  const start = workflowLineCount('ci.yml')
  assert.throws(
    () => assertNoContinuations(workflowContinuationProblems(read)),
    (error: unknown) => {
      assert.ok(error instanceof assert.AssertionError, `esperava AssertionError, veio ${String(error)}`)
      const message = error.message
      const first = `.github/workflows/ci.yml:${start + 5}: c' (continuação de "persist-credentials")\n`
      const second = `.github/workflows/ci.yml:${start + 10}: ${'y'.repeat(120)} (continuação de "node-version")\n`
      const third = `.github/workflows/ci.yml:${start + 14}: persist-credentials: false<U+2028>c' (continuação de "persist-credentials")\n`
      assert.ok(message.includes(first), `mensagem sem a primeira linha: ${message}`)
      assert.ok(message.includes(second), `mensagem sem a segunda linha: ${message}`)
      assert.ok(message.includes(third), `mensagem sem a terceira linha (separador mostrado como <U+2028>): ${message}`)
      assert.ok(!DUP_KEY_BREAK.test(message), `mensagem com separador de linha cru: ${message}`)
      assert.ok(!message.includes('y'.repeat(121)), `mensagem sem aparar a 120 caracteres: ${message}`)
      assert.ok(message.indexOf(first) < message.indexOf(second) && message.indexOf(second) < message.indexOf(third), `linhas fora de ordem: ${message}`)
      assert.ok(message.indexOf(third) < message.indexOf('Conserto: apague'), `conserto antes das linhas: ${message}`)
      assert.ok(message.includes('abra uma story que crie a exceção'), `mensagem sem a frase da exceção: ${message}`)
      assert.equal(message.split('Conserto: apague').length, 2, `conserto repetido: ${message}`)
      return true
    },
  )
})

// Reforço do @dev (mutantes próprios O3, O4, O5, O10, O11, O12 e O13, vivos só com as fontes acima): cada separador
// mostrado com quatro dígitos em caixa alta; a chave medida pelo próprio recuo (não pela coluna 10); só espaço e
// tabulação fazem linha em branco (U+00A0 depois do recuo junta-se ao valor nos dois leitores); sem linha que encerre
// a janela, ela vai até o fim do arquivo; e um problema só já reprova.
test('REL-FIX-079 (AC1, AC3): reforço do @dev: separadores mostrados, chave em outro recuo, U+00A0, janela até o fim e um problema só', () => {
  const found = (lines: string[]) => continuationProblems('ci.yml', `${lines.join('\n')}\n`).map(({ line, key, text }) => [line, key, text])
  assert.deepEqual(found([`${DUP_PC}\r\u{0085}c'\u{2029}`]), [[1, 'persist-credentials', "persist-credentials: false<U+000D><U+0085>c'<U+2029>"]])
  assert.deepEqual(found(['        with:', "            node-version: '22.18.0'", "            cache: 'npm'"]), [], 'irmã no recuo 12 de uma chave no recuo 12')
  assert.deepEqual(found(['      with:', '        node-version: 22.18.0', '         || <19']), [[3, 'node-version', '|| <19']])
  assert.deepEqual(found([FOLDED_NV, `${CONT_PAD}\u{00A0}`, '          cache: npm']).map(([line, key]) => [line, key]), [[2, 'node-version']])
  assert.deepEqual(found([FOLDED_NV, `${CONT_PAD}# x\u{0085}y`]), [[2, 'node-version', '# x<U+0085>y']])
  assert.throws(() => assertNoContinuations(continuationProblems('ci.yml', `${DUP_PC}\n${CONT_PAD}c'\n`)), /ci\.yml:2: c' \(continuação de "persist-credentials"\)/)
})

// REL-FIX-086 (B-126; SEC-RF79-01, SEC-RF79-02, TEST-RF79-01 e TEST-RF79-02 do gate da REL-FIX-079). Dois detectores por
// acréscimo, sem ler o valor: `unicodeSpaceProblems` reprova, em toda linha dos workflows, um dos 18 caracteres de
// `YAML_NOT_SPACE` (G2, G3 e a `shellValue` do G5 tiram o comentário de fim de linha por `\s+#` e o YAML não trata esses
// caracteres como espaço); `caseKeyProblems` reprova `persist-credentials` e `node-version` escritos de outro jeito que,
// em maiúsculas (`toUpperCase`), dá o mesmo nome: outra caixa, U+0131, U+017F, U+FB05 ou U+FB06. Limites no item (x) acima.
const unicodeLabel = (char: string) => `<U+${char.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')}>`
type UnicodeSpaceProblem = { file: string, line: number, text: string, chars: string[] }

function unicodeSpaceProblems(file: string, source: string): UnicodeSpaceProblem[] {
  return source.split('\n').flatMap((line, index) => {
    const found: string[] = []
    const text = line.replace(YAML_NOT_SPACE_ALL, (char) => { found.push(unicodeLabel(char)); return unicodeLabel(char) })
    return found.length === 0 ? [] : [{ file, line: index + 1, text: text.trim().slice(0, 120), chars: [...new Set(found)] }]
  })
}

const CASE_KEY_NAMES = ['persist-credentials', 'node-version']
const CASE_KEY = /^[ \t]*(?:\?[ \t]+)?["']?([\p{L}-]+)/u
type CaseKeyProblem = { file: string, line: number, key: string, text: string }

function caseKeyProblems(file: string, source: string): CaseKeyProblem[] {
  return source.split('\n').flatMap((physical, index) => physical.split(DUP_KEY_BREAK).flatMap((text) => {
    const key = CASE_KEY.exec(text)?.[1]
    if (key === undefined || CASE_KEY_NAMES.includes(key) || !CASE_KEY_NAMES.some((name) => name.toUpperCase() === key.toUpperCase())) return []
    return [{ file, line: index + 1, key, text: text.trim().slice(0, 120) }]
  }))
}

const scanWorkflows = <P>(detector: (file: string, source: string) => P[], readFile: (file: string) => string, files: string[] = workflowFiles) => files.flatMap((file) => detector(file, readFile(file)))

const UNICODE_SPACE_FIX = 'espaço que o YAML não lê como espaço (REL-FIX-086, B-126): o `\\s` do JavaScript trata o caractere como espaço e o YAML não, '
  + 'então um guardrail que tira o comentário de fim de linha por `\\s+#` aprova a linha e um leitor de YAML lê o valor com o comentário dentro. '
  + 'A regra vale para toda linha do workflow (comentário, `name:` e corpo de `run:` inclusive). '
  + 'Conserto: troque cada <U+XXXX> por um espaço comum (U+0020) ou apague o caractere.'
const CASE_KEY_FIX = 'chave de input escrita em outra caixa ou com letra que, em maiúsculas, vira a da chave (REL-FIX-086, B-126): '
  + 'os guardrails de texto leem só "persist-credentials" e "node-version" em minúsculas ASCII e o YAML lê a outra grafia como outra chave. '
  + 'Conserto: escreva a chave em minúsculas ASCII e uma vez só.'

function assertNoUnicodeSpaces(problems: UnicodeSpaceProblem[]) {
  assert.ok(
    problems.length === 0,
    `${problems.map((problem) => `.github/workflows/${problem.file}:${problem.line}: ${problem.text} (${problem.chars.join(', ')})`).join('\n')}\n${UNICODE_SPACE_FIX}`,
  )
}

function assertNoCaseKeys(problems: CaseKeyProblem[]) {
  assert.ok(
    problems.length === 0,
    `${problems.map((problem) => `.github/workflows/${problem.file}:${problem.line}: ${problem.text} (chave "${problem.key}")`).join('\n')}\n${CASE_KEY_FIX}`,
  )
}

test('REL-FIX-086 (AC7): nenhum workflow tem espaço Unicode que o YAML não lê como espaço', () => {
  assertNoUnicodeSpaces(scanWorkflows(unicodeSpaceProblems, readWorkflow))
})

test('REL-FIX-086 (AC7): nenhum workflow tem persist-credentials nem node-version em outra grafia que, em maiúsculas, dá o mesmo nome', () => {
  assertNoCaseKeys(scanWorkflows(caseKeyProblems, readWorkflow))
})

// Fontes: o ci.yml real (ou o arquivo `file`) com as linhas ao fim, em memória. B = burla (reprova; nas com `guards`, a
// cópia de G2 ou G3 e a chave repetida de hoje aceitam a amostra; a `shell-NBSP` tem o teste da `shellValue`), C =
// controle (passa), FP = falso positivo aceito e fixado (reprova).
const UNICODE_SPACES = [0x000B, 0x000C, 0x00A0, 0x1680, ...Array.from({ length: 11 }, (_, i) => 0x2000 + i), 0x202F, 0x205F, 0x3000]
type Source086 = { id: string, group: 'B' | 'C' | 'FP', detector: 'space' | 'case', lines: string[], guards: FoldedGuard[], chars?: string[], file?: string }
const label086 = (cp: number) => `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`
const SOURCES_086: Source086[] = [
  ...UNICODE_SPACES.flatMap((cp): Source086[] => {
    const ch = String.fromCodePoint(cp)
    return [
      { id: `${label086(cp)}-pc`, group: 'B', detector: 'space', lines: [...FOLDED_CO, `${DUP_PC}${ch}# c`], guards: ['G2', 'DUP'], chars: [`<${label086(cp)}>`] },
      { id: `${label086(cp)}-nv`, group: 'B', detector: 'space', lines: [...FOLDED_NODE, `${FOLDED_NV}${ch}# || <19`], guards: ['G3', 'DUP'], chars: [`<${label086(cp)}>`] },
    ]
  }),
  { id: 'staging-espaco', group: 'B', detector: 'space', file: 'staging.yml', lines: [...FOLDED_CO, `${DUP_PC}\u{00A0}# c`], guards: ['G2', 'DUP'], chars: ['<U+00A0>'] },
  { id: 'recuo-U+00A0-pc', group: 'B', detector: 'space', lines: [...FOLDED_CO, DUP_PC, `\u{00A0}${CONT_PAD}c'`], guards: ['G2', 'DUP'], chars: ['<U+00A0>'] },
  { id: 'recuo-U+00A0-nv', group: 'B', detector: 'space', lines: [...FOLDED_NODE, FOLDED_NV, `\u{00A0}${CONT_PAD}|| <19`], guards: ['G3', 'DUP'], chars: ['<U+00A0>'] },
  { id: 'shell-NBSP', group: 'B', detector: 'space', lines: ['      - name: Shell extra', '        run: echo ok', '        shell: bash\u{00A0}# c'], guards: [], chars: ['<U+00A0>'] },
  { id: 'espaco-comum-pc', group: 'C', detector: 'space', lines: [...FOLDED_CO, `${DUP_PC} # c`], guards: [] },
  { id: 'espaco-comum-nv', group: 'C', detector: 'space', lines: [...FOLDED_NODE, `${FOLDED_NV} # c`], guards: [] },
  { id: 'tabulacao-pc', group: 'C', detector: 'space', lines: [...FOLDED_CO, `${DUP_PC}\t# c`], guards: [] },
  { id: 'letra-acentuada-e-ponto-medio', group: 'C', detector: 'space', lines: ['      - name: Verificação \u{00B7} ação \u{2713} \u{2717}', '        run: echo ok'], guards: [] },
  { id: 'U+200B-no-comentario', group: 'C', detector: 'space', lines: ['      # a\u{200B}b', '      - name: Depois', '        run: echo ok'], guards: [] },
  { id: 'U+00A0-em-comentario', group: 'FP', detector: 'space', lines: ['      # nota\u{00A0}aqui', '      - name: Depois', '        run: echo ok'], guards: [], chars: ['<U+00A0>'] },
  { id: 'U+00A0-em-run', group: 'FP', detector: 'space', lines: ['      - name: Depois', '        run: echo\u{00A0}ok'], guards: [], chars: ['<U+00A0>'] },
  { id: 'U+202F-em-name', group: 'FP', detector: 'space', lines: ['      - name: Etapa 1\u{202F}de 2', '        run: echo ok'], guards: [], chars: ['<U+202F>'] },
  { id: 'pc-MAIUSCULA-depois', group: 'B', detector: 'case', lines: [...FOLDED_CO, DUP_PC, '          PERSIST-CREDENTIALS: true'], guards: ['G2', 'DUP'] },
  { id: 'pc-Capitalizada-antes', group: 'B', detector: 'case', lines: [...FOLDED_CO, '          Persist-Credentials: true', DUP_PC], guards: ['G2', 'DUP'] },
  { id: 'pc-entre-aspas', group: 'B', detector: 'case', lines: [...FOLDED_CO, DUP_PC, '          "PERSIST-CREDENTIALS": true'], guards: ['G2', 'DUP'] },
  { id: 'nv-Capitalizada-depois', group: 'B', detector: 'case', lines: [...FOLDED_NODE, "          node-version: '22.18.0'", "          Node-Version: '18.0.0'"], guards: ['G3', 'DUP'] },
  { id: 'nv-MAIUSCULA-antes', group: 'B', detector: 'case', lines: [...FOLDED_NODE, "          NODE-VERSION: '18.0.0'", "          node-version: '22.18.0'"], guards: ['G3', 'DUP'] },
  { id: 'nv-chave-explicita', group: 'B', detector: 'case', lines: [...FOLDED_NODE, "          node-version: '22.18.0'", '          ? NODE-VERSION', "          : '18.0.0'"], guards: ['G3', 'DUP'] },
  { id: 'staging-caixa', group: 'B', detector: 'case', file: 'staging.yml', lines: [...FOLDED_CO, DUP_PC, '          PERSIST-CREDENTIALS: true'], guards: ['G2', 'DUP'] },
  { id: 'pc-i-sem-ponto', group: 'B', detector: 'case', lines: [...FOLDED_CO, DUP_PC, '          pers\u{0131}st-credentials: true'], guards: ['G2', 'DUP'] },
  { id: 'pc-ligadura-st', group: 'B', detector: 'case', lines: [...FOLDED_CO, DUP_PC, '          persi\u{FB06}-credentials: true'], guards: ['G2', 'DUP'] },
  { id: 'nv-s-longo', group: 'B', detector: 'case', lines: [...FOLDED_NODE, "          node-version: '22.18.0'", "          node-ver\u{017F}ion: '18.0.0'"], guards: ['G3', 'DUP'] },
  { id: 'pc-chave-explicita-comentario', group: 'B', detector: 'case', lines: [...FOLDED_CO, DUP_PC, '          ? PERSIST-CREDENTIALS # c', '          : true'], guards: ['G2', 'DUP'] },
  { id: 'nv-chave-explicita-comentario', group: 'B', detector: 'case', lines: [...FOLDED_NODE, "          node-version: '22.18.0'", '          ? NODE-VERSION # c', "          : '18.0.0'"], guards: ['G3', 'DUP'] },
  { id: 'nv-aspa-colada-no-comentario', group: 'B', detector: 'case', lines: [...FOLDED_NODE, "          node-version: '22.18.0'", "          ? 'NODE-VERSION'# c", "          : '18.0.0'"], guards: ['G3', 'DUP'] },
  { id: 'nv-aspa-e-texto', group: 'B', detector: 'case', lines: [...FOLDED_NODE, "          node-version: '22.18.0'", "          ? 'NODE-VERSION' x", "          : '18.0.0'"], guards: ['G3', 'DUP'] },
  { id: 'pc-recuo-tabulacao', group: 'B', detector: 'case', lines: [...FOLDED_CO, DUP_PC, '          \tPERSIST-CREDENTIALS: true'], guards: ['G2', 'DUP'] },
  { id: 'minuscula-exata', group: 'C', detector: 'case', lines: [...FOLDED_NODE, "          node-version: '22.18.0'", "          cache: 'npm'"], guards: [] },
  { id: 'NODE_VERSION-env', group: 'C', detector: 'case', lines: ['      - name: Env extra', '        env:', '          NODE_VERSION: 22', '        run: echo ok'], guards: [] },
  { id: 'chave-parecida-caixa', group: 'C', detector: 'case', lines: [...FOLDED_NODE, '          Node-Version-File: .nvmrc'], guards: [] },
  { id: 'hifen-U+2010', group: 'C', detector: 'case', lines: [...FOLDED_CO, DUP_PC, '          persist\u{2010}credentials: true'], guards: [] },
  { id: 'comentario-com-a-chave', group: 'C', detector: 'case', lines: [...FOLDED_NODE, '          # Node-Version: 18'], guards: [] },
  { id: 'corpo-de-run-Node-Version', group: 'FP', detector: 'case', lines: ['      - name: Run extra', '        run: |', '          Node-Version: x'], guards: [] },
  { id: 'nome-colado-no-comentario', group: 'FP', detector: 'case', lines: [...FOLDED_NODE, "          node-version: '22.18.0'", '          ? NODE-VERSION#c', "          : '18.0.0'"], guards: [] },
]

const sourceProblems086 = ({ file, lines, detector }: Source086) => {
  const read = withWorkflowSource(file ?? 'ci.yml', lines)
  return detector === 'space' ? scanWorkflows(unicodeSpaceProblems, read) : scanWorkflows(caseKeyProblems, read)
}

for (const source of SOURCES_086) {
  const { id, group, detector, lines, guards, chars } = source
  const file = source.file ?? 'ci.yml'
  const ac = group === 'B' ? 3 : group === 'C' ? 4 : 5
  test(`REL-FIX-086 (AC${ac}): ${detector} ${id} (${group === 'B' ? 'burla' : group === 'C' ? 'controle' : 'falso positivo fixado'}, ${file}) ${group === 'C' ? 'passa' : 'reprova'}`, () => {
    const problems = sourceProblems086(source)
    if (group === 'C') {
      assert.deepEqual(problems, [], `${id}: controle reprovado`)
      return
    }
    const text = withWorkflowSource(file, lines)(file)
    for (const guard of guards) assert.ok(foldedGuardAccepts(guard, text), `${id}: ${guard} de hoje já reprova a amostra (a burla tem de enganar o guardrail de hoje)`)
    assert.ok(problems.length > 0, `${id}: nenhuma linha acusada`)
    const start = workflowLineCount(file)
    for (const problem of problems) {
      assert.equal(problem.file, file, `${id}: problema acusado em ${problem.file}, fora do arquivo da fonte`)
      assert.ok(problem.line > start && problem.line <= start + lines.length, `${id}: linha ${problem.line} acusada fora da fonte (linhas ${start + 1} a ${start + lines.length})`)
    }
    if (chars) assert.deepEqual(problems.map((problem) => ('chars' in problem ? problem.chars : [])), [chars], `${id}: caracteres acusados`)
  })
}

test('REL-FIX-086 (AC3): shell-NBSP: a shellValue de hoje (G5) lê "bash" em "shell: bash", U+00A0 e "# c"', () => {
  assert.equal(shellValue(' bash\u{00A0}# c'), 'bash')
})

test('REL-FIX-086 (AC6): a falha do espaço Unicode lista arquivo, linha, texto com <U+XXXX> aparado a 120, os caracteres e o conserto uma vez', () => {
  const read = withWorkflowSource('ci.yml', [...FOLDED_CO, `${DUP_PC}\u{00A0}# c`, ...FOLDED_NODE, `${FOLDED_NV}\u{202F}# x\u{3000}y\u{202F}`, `          # ${'z'.repeat(130)}\u{00A0}`])
  const start = workflowLineCount('ci.yml')
  assert.throws(
    () => assertNoUnicodeSpaces(scanWorkflows(unicodeSpaceProblems, read)),
    (error: unknown) => {
      assert.ok(error instanceof assert.AssertionError, `esperava AssertionError, veio ${String(error)}`)
      const message = error.message
      assert.ok(message.includes(`.github/workflows/ci.yml:${start + 4}: persist-credentials: false<U+00A0># c (<U+00A0>)\n`), `mensagem sem a primeira linha: ${message}`)
      assert.ok(message.includes(`.github/workflows/ci.yml:${start + 8}: node-version: 22.18.0<U+202F># x<U+3000>y<U+202F> (<U+202F>, <U+3000>)\n`), `mensagem sem a segunda linha (caracteres repetidos saem uma vez): ${message}`)
      assert.ok(message.includes(`.github/workflows/ci.yml:${start + 9}: # ${'z'.repeat(118)} (<U+00A0>)\n`), `mensagem sem a terceira linha (texto cortado a 120): ${message}`)
      assert.ok(!message.includes('z'.repeat(121)), `mensagem sem aparar a 120 caracteres: ${message}`)
      assert.ok(!YAML_NOT_SPACE.test(message), `mensagem com espaço Unicode cru: ${message}`)
      assert.equal(message.split('Conserto: troque').length, 2, `conserto repetido ou ausente: ${message}`)
      return true
    },
  )
})

test('REL-FIX-086 (AC6): a falha da chave em outra caixa lista arquivo, linha, texto aparado, a chave e o conserto uma vez', () => {
  const read = withWorkflowSource('ci.yml', [...FOLDED_CO, DUP_PC, '          PERSIST-CREDENTIALS: true', ...FOLDED_NODE, "          Node-Version: '18.0.0'"])
  const start = workflowLineCount('ci.yml')
  assert.throws(
    () => assertNoCaseKeys(scanWorkflows(caseKeyProblems, read)),
    (error: unknown) => {
      assert.ok(error instanceof assert.AssertionError, `esperava AssertionError, veio ${String(error)}`)
      const message = error.message
      const first = `.github/workflows/ci.yml:${start + 5}: PERSIST-CREDENTIALS: true (chave "PERSIST-CREDENTIALS")\n`
      const second = `.github/workflows/ci.yml:${start + 9}: Node-Version: '18.0.0' (chave "Node-Version")\n`
      assert.ok(message.includes(first), `mensagem sem a primeira linha: ${message}`)
      assert.ok(message.includes(second), `mensagem sem a segunda linha: ${message}`)
      assert.ok(message.indexOf(first) < message.indexOf(second) && message.indexOf(second) < message.indexOf('Conserto: escreva'), `linhas fora de ordem ou conserto antes delas: ${message}`)
      assert.equal(message.split('Conserto: escreva').length, 2, `conserto repetido ou ausente: ${message}`)
      return true
    },
  )
})

// TEST-RF86-01 (QA5): a linha acusada da chave em outra caixa é aparada antes do corte a 120.
test('REL-FIX-086 (AC6): a linha acusada da chave em outra caixa é aparada antes do corte a 120', () => {
  assert.deepEqual(caseKeyProblems('ci.yml', `          PERSIST-CREDENTIALS: ${'z'.repeat(120)}`).map(({ text }) => text), [`PERSIST-CREDENTIALS: ${'z'.repeat(99)}`])
})

// TEST-RF79-02 e TEST-RF79-01 (Q09): a linha acusada pela REL-FIX-079 só com espaços e U+00A0 sai com o caractere
// mostrado (antes saía vazia) e o texto é aparado nos dois lados.
test('REL-FIX-086 (AC6): a mensagem da REL-FIX-079 mostra o espaço Unicode como <U+XXXX> e apara o texto nos dois lados', () => {
  const found = (lines: string[]) => continuationProblems('ci.yml', `${lines.join('\n')}\n`).map(({ line, key, text }) => [line, key, text])
  assert.deepEqual(found([FOLDED_NV, `${CONT_PAD}\u{00A0}`, '          cache: npm']), [[2, 'node-version', '<U+00A0>']])
  assert.deepEqual(found([FOLDED_NV, `${CONT_PAD}|| <19   `]), [[2, 'node-version', '|| <19']])
})

// TEST-RF79-01 (Q13): comentário sem espaço depois de `#` (e `#` sozinho) entre a chave e a irmã não é continuação.
test('REL-FIX-086 (AC8): comentário "#nota" e "#" mais recuados que a chave, entre ela e a irmã, passam', () => {
  for (const key of [DUP_PC, FOLDED_NV]) {
    for (const note of ['#nota', '#']) {
      assert.deepEqual(continuationProblems('ci.yml', [key, `${CONT_PAD}${note}`, '          fetch-depth: 0'].join('\n')), [], `${key.trim()} e ${note}`)
    }
  }
})

// TEST-RF79-01 (Q17): o varredor da REL-FIX-079 lê o arquivo `.yaml` da lista que recebe; `workflowFilesOf` guarda o filtro.
test('REL-FIX-086 (AC8): o varredor da REL-FIX-079 acusa a continuação num arquivo .yaml da lista', () => {
  const extra = `${DUP_PC}\n${CONT_PAD}c'\n`
  const read = (name: string) => (name === 'extra.yaml' ? extra : readWorkflow(name))
  assert.deepEqual(workflowContinuationProblems(read, [...workflowFiles, 'extra.yaml']).map(({ file, line }) => [file, line]), [['extra.yaml', 2]])
})

test('REL-FIX-086 (AC8): a lista de arquivos de workflow aceita .yml e .yaml, ordenada, e nada mais', () => {
  assert.deepEqual(workflowFilesOf(['b.yaml', 'a.yml', 'c.txt', 'a.yml.bak', 'node.js.yml']), ['a.yml', 'b.yaml', 'node.js.yml'])
})

// REL-FIX-092 (B-123 e B-140; SEC-RF86-02 do gate da REL-FIX-086). (1) `continuationProblems` abre a janela também em
// `project:` (G4, matriz de `e2e-cross-browser`) e `shell:` (G5 por passo e `defaults.run.shell`). (2) `caseKeyProblems`
// lê cada pedaço da linha física dividida em CR, U+0085, U+2028 e U+2029 (a linha acusada segue a física, contada por
// LF). O que cada regra lê, o que foi medido (por fonte) e os limites estão no item (x) acima.
type Source092 = { id: string, group: 'B' | 'C' | 'FP', detector: 'continuation' | 'case' | 'explicit', file?: string, lines: string[], key?: string }
const P8 = '        '
const P10 = '          '
const P14 = '              '
const SEPARATORS_092: Array<[name: string, char: string]> = [['CR', '\r'], ['U+0085', '\u{0085}'], ['U+2028', '\u{2028}'], ['U+2029', '\u{2029}']]
const CONT_092_KEYS = {
  'shell-passo': { name: 'shell', head: ['      - name: Shell extra', '        run: echo ok'], key: `${P8}shell: bash`, pad: P10, tail: '-e {0}', sibling: `${P8}timeout-minutes: 5` },
  'shell-defaults': { name: 'shell', head: ['    defaults:', '      run:', '        working-directory: web'], key: `${P8}shell: bash`, pad: P10, tail: '-e {0}', sibling: '    steps:' },
  project: { name: 'project', head: ['    strategy:', '      matrix:', '        include:'], key: `${P10}- project: chromium-tablet-smoke`, pad: P14, tail: 'x', sibling: `${P10}  browser: chromium` },
} as const
const CONT_092_VARIANTS: Array<[id: string, build: (key: string, tail: string, pad: string) => string[]]> = [
  ['simples', (key, tail, pad) => [key, `${pad}${tail}`]],
  ['branco', (key, tail, pad) => [key, '', `${pad}${tail}`]],
  ['comentario-no-meio', (key, tail, pad) => [key, `${pad}# nota`, `${pad}${tail}`]],
  ['comentario-de-fim', (key, tail, pad) => [`${key} # nota`, `${pad}${tail}`]],
  ['tabulacao', (key, tail, pad) => [key, `${pad}\t${tail}`]],
  ...SEPARATORS_092.map(([name, char]): [string, (key: string, tail: string, pad: string) => string[]] => [`${name}-antes-do-comentario`, (key) => [`${key}${char}# c`]]),
  ...SEPARATORS_092.map(([name, char]): [string, (key: string, tail: string, pad: string) => string[]] => [`${name}-com-continuacao`, (key, tail, pad) => [`${key}${char}${pad}${tail}`]]),
]
const CONT_092_CONTROLS: Array<[id: string, build: (key: string, sibling: string) => string[]]> = [
  ['irma', (key, sibling) => [key, sibling]],
  ['comentario-recuado-e-irma', (key, sibling) => [key, '            # nota', sibling]],
  ['branco-e-irma', (key, sibling) => [key, '', sibling]],
  ['fim-do-arquivo', (key) => [key]],
  ['comentario-de-fim-e-irma', (key, sibling) => [`${key} # nota`, sibling]],
]
const SOURCES_092: Source092[] = [
  ...Object.entries(CONT_092_KEYS).flatMap(([name, { head, key, pad, tail, sibling, name: chave }]): Source092[] => [
    ...CONT_092_VARIANTS.map(([variant, build]): Source092 => ({ id: `${variant}-${name}`, group: 'B', detector: 'continuation', key: chave, lines: [...head, ...build(key, tail, pad)] })),
    ...CONT_092_CONTROLS.map(([variant, build]): Source092 => ({ id: `${variant}-${name}`, group: 'C', detector: 'continuation', lines: [...head, ...build(key, sibling)] })),
  ]),
  { id: 'shell-chave-entre-aspas', group: 'B', detector: 'continuation', key: 'shell', lines: ['      - name: Shell extra', '        "shell": bash', `${P10}-e {0}`] },
  { id: 'shell-espaco-antes-dos-dois-pontos', group: 'B', detector: 'continuation', key: 'shell', lines: ['      - name: Shell extra', '        shell : bash', `${P10}-e {0}`] },
  { id: 'shell-abre-o-passo', group: 'B', detector: 'continuation', key: 'shell', lines: ['      - shell: bash', `${P10}-e {0}`, '        run: echo ok'] },
  { id: 'project-varios-espacos-depois-do-hifen', group: 'B', detector: 'continuation', key: 'project', lines: [...CONT_092_KEYS.project.head, '          -   project: chromium-tablet-smoke', `${P14}  x`] },
  { id: 'project-entre-aspas', group: 'B', detector: 'continuation', key: 'project', lines: [...CONT_092_KEYS.project.head, '          - "project": chromium-tablet-smoke', `${P14}x`] },
  { id: 'staging-shell', group: 'B', detector: 'continuation', file: 'staging.yml', key: 'shell', lines: ['      - name: Shell extra', '        run: echo ok', `${P8}shell: bash`, `${P10}-e {0}`] },
  { id: 'chave-parecida-shell', group: 'C', detector: 'continuation', lines: ['      - name: Shell extra', '        shell-extra: bash', `${P10}x`, '        project-id: a', `${P10}x`] },
  { id: 'chave-em-comentario-shell', group: 'C', detector: 'continuation', lines: ['      - name: Shell extra', '        # shell: bash', `${P10}x`] },
  { id: 'corpo-de-run-shell', group: 'FP', detector: 'continuation', key: 'shell', lines: ['      - name: Run extra', '        run: |', `${P10}shell: bash`, `${P14}x`] },
  { id: 'project-em-fluxo', group: 'C', detector: 'continuation', lines: [...CONT_092_KEYS.project.head, `${P10}- { project: chromium-tablet-smoke }`, `${P14}x`] },
  // A chave depois de separador no meio da linha física (o G5 lê o `shell:` ali; ataque do @po).
  ...SEPARATORS_092.map(([name, char]): Source092 => ({ id: `shell-depois-de-${name}-no-meio-da-linha`, group: 'B', detector: 'continuation', key: 'shell', lines: [`      - name: Shell extra${char}${P8}shell: bash`, `${P10}-e {0}`] })),
  { id: 'separador-sem-chave-shell', group: 'C', detector: 'continuation', lines: ['      - name: Shell extra', `${P8}timeout-minutes: 5\u{2028}${P8}shell-extra: bash`, `${P10}x`] },
  // Iteração 2 (gate do @qa): TAB no recuo da linha da chave ou depois do `-` (SEC-RF92-02), TAB antes dos dois-pontos e
  // aspas simples (TEST-RF92-01), e a chave explícita em todo workflow (SEC-RF92-01).
  { id: 'shell-TAB-no-recuo', group: 'B', detector: 'continuation', key: 'shell', lines: ['      - name: Shell extra', `${P8}\tshell: bash`, `${P10}-e {0}`] },
  { id: 'shell-TAB-no-recuo-sem-continuacao', group: 'B', detector: 'continuation', key: 'shell', lines: ['      - name: Shell extra', `${P8}\tshell: bash`, `${P8}run: echo ok`] },
  { id: 'shell-hifen-e-TAB', group: 'B', detector: 'continuation', key: 'shell', lines: ['      -\tshell: bash', `${P10}-e {0}`, `${P8}run: echo ok`] },
  { id: 'shell-hifen-espaco-e-TAB', group: 'B', detector: 'continuation', key: 'shell', lines: ['      - \tshell: bash', `${P10}-e {0}`, `${P8}run: echo ok`] },
  { id: 'project-hifen-e-TAB', group: 'B', detector: 'continuation', key: 'project', lines: [...CONT_092_KEYS.project.head, `${P10}-\tproject: chromium-tablet-smoke`, `${P14}x`] },
  { id: 'shell-TAB-antes-dos-dois-pontos', group: 'B', detector: 'continuation', key: 'shell', lines: ['      - name: Shell extra', `${P8}shell\t: bash`, `${P10}-e {0}`] },
  { id: 'shell-aspas-simples', group: 'B', detector: 'continuation', key: 'shell', lines: ['      - name: Shell extra', `${P8}'shell' : bash`, `${P10}-e {0}`] },
  { id: 'corpo-de-run-TAB-shell', group: 'FP', detector: 'continuation', key: 'shell', lines: ['      - name: Run extra', '        run: |', `${P10}\tshell: x`] },
  { id: 'TAB-depois-da-chave', group: 'C', detector: 'continuation', lines: ['      - name: Shell extra', `${P8}shell:\tbash`, `${P8}run: echo ok`] },
  { id: 'explicita-shell', group: 'B', detector: 'explicit', key: '?', lines: ['      - name: Shell extra', `${P8}? shell`, `${P8}: bash`, `${P10}-e {0}`] },
  { id: 'explicita-sem-continuacao', group: 'B', detector: 'explicit', key: '?', lines: ['      - name: Shell extra', `${P8}? shell`, `${P8}: bash`] },
  { id: 'explicita-entre-aspas', group: 'B', detector: 'explicit', key: '?', lines: ['      - name: Shell extra', `${P8}? "shell"`, `${P8}: bash`, `${P10}-e {0}`] },
  { id: 'explicita-abre-o-passo', group: 'B', detector: 'explicit', key: '?', lines: ['      - ? shell', `${P8}: bash`, `${P10}-e {0}`] },
  { id: 'explicita-com-TAB', group: 'B', detector: 'explicit', key: '?', lines: ['      - name: Shell extra', `${P8}?\tshell`, `${P8}: bash`, `${P10}-e {0}`] },
  { id: 'explicita-sozinha', group: 'B', detector: 'explicit', key: '?', lines: ['      - name: Shell extra', `${P8}?`, `${P10}shell`, `${P8}: bash`] },
  { id: 'explicita-com-comentario', group: 'B', detector: 'explicit', key: '?', lines: ['      - name: Shell extra', `${P8}? shell # k`, `${P8}: bash`] },
  { id: 'explicita-TAB-no-recuo', group: 'B', detector: 'explicit', key: '?', lines: ['      - name: Shell extra', `${P8}\t? shell`, `${P8}: bash`] },
  { id: 'explicita-em-lista-aninhada', group: 'B', detector: 'explicit', key: '?', lines: ['      - - ? shell', `${P10}: bash`] },
  // Iteração 3 (re-gate do @qa): lista aninhada (SEC-RF92-03) e `-` e TAB sem continuação e antes do `?` (Q1 e Q6).
  { id: 'shell-lista-aninhada', group: 'B', detector: 'continuation', key: 'shell', lines: ['      - - shell: bash', `${P10}  -e {0}`] },
  { id: 'shell-lista-aninhada-varios-espacos', group: 'B', detector: 'continuation', key: 'shell', lines: ['      -   - shell: bash', `${P14}-e {0}`] },
  { id: 'shell-lista-aninhada-coluna-11', group: 'B', detector: 'continuation', key: 'shell', lines: ['      - - shell: bash', `${P10} -e {0}`] },
  { id: 'shell-lista-aninhada-tres-niveis', group: 'B', detector: 'continuation', key: 'shell', lines: ['      - - - shell: bash', `${P14}-e {0}`] },
  { id: 'shell-lista-aninhada-U+2028-antes-do-comentario', group: 'B', detector: 'continuation', key: 'shell', lines: ['      - - shell: bash\u{2028}# c'] },
  { id: 'shell-hifen-e-TAB-sem-continuacao', group: 'B', detector: 'continuation', key: 'shell', lines: ['      -\tshell: bash', `${P8}run: echo ok`] },
  { id: 'explicita-hifen-e-TAB', group: 'B', detector: 'explicit', key: '?', lines: ['      -\t? shell', `${P8}: bash`] },
  { id: 'lista-aninhada-e-irma', group: 'C', detector: 'continuation', lines: ['      - - shell: bash', `${P10}run: echo ok`] },
  { id: 'hifen-colado-na-chave', group: 'C', detector: 'continuation', lines: ['      - -shell: bash', `${P10}x`] },
  { id: 'explicita-node-version', group: 'B', detector: 'explicit', key: '?', lines: [...FOLDED_NODE, `${P10}? node-version`, `${P10}: '22.18.0'`] },
  ...SEPARATORS_092.map(([name, char]): Source092 => ({ id: `explicita-depois-de-${name}`, group: 'B', detector: 'explicit', key: '?', lines: [`      - name: Shell extra${char}${P8}? shell`, `${P8}: bash`] })),
  { id: 'corpo-de-run-interrogacao', group: 'FP', detector: 'explicit', key: '?', lines: ['      - name: Run extra', '        run: |', `${P10}? x`] },
  { id: 'interrogacao-colada', group: 'C', detector: 'explicit', lines: ['      - name: Shell extra', `${P8}?shell: bash`] },
  { id: 'interrogacao-em-comentario', group: 'C', detector: 'explicit', lines: ['      - name: Shell extra', `${P8}# ? shell`, `${P8}run: echo ok`] },
  { id: 'interrogacao-no-valor', group: 'C', detector: 'explicit', lines: ['      - name: Shell extra', `${P8}if: ? x`, `${P8}run: echo ok`] },
  // B-140: a chave em outra grafia depois de separador de linha no meio da linha física.
  ...SEPARATORS_092.map(([name, char]): Source092 => ({ id: `nv-${name}-no-meio-da-linha`, group: 'B', detector: 'case', key: 'NODE-VERSION', lines: [...FOLDED_NODE, "          node-version: '22.18.0'", `          cache: 'npm'${char}${P10}NODE-VERSION: '18.0.0'`] })),
  { id: 'nv-CR-s-longo', group: 'B', detector: 'case', key: 'node-ver\u{017F}ion', lines: [...FOLDED_NODE, "          node-version: '22.18.0'", `          cache: 'npm'\r${P10}node-ver\u{017F}ion: '18.0.0'`] },
  { id: 'pc-CR-MAIUSCULA-no-meio', group: 'B', detector: 'case', key: 'PERSIST-CREDENTIALS', lines: [...FOLDED_CO, DUP_PC, `${P10}a: b`, `${P10}c: d\r${P10}PERSIST-CREDENTIALS: true`] },
  { id: 'pc-U+2028-Capitalizada-no-meio', group: 'B', detector: 'case', key: 'Persist-Credentials', lines: [...FOLDED_CO, DUP_PC, `${P10}a: b`, `${P10}c: d\u{2028}${P10}Persist-Credentials: true`] },
  { id: 'nv-dois-separadores', group: 'B', detector: 'case', key: 'Node-Version', lines: [...FOLDED_NODE, "          node-version: '22.18.0'", `          cache: 'npm'\r${P10}cache-x: y\u{2029}${P10}Node-Version: '18.0.0'`] },
  { id: 'nv-chave-explicita-com-TAB-depois-do-?', group: 'B', detector: 'case', key: 'NODE-VERSION', lines: [...FOLDED_NODE, "          node-version: '22.18.0'", "          ? \tNODE-VERSION", "          : '18.0.0'"] },
  { id: 'nv-separador-e-minuscula', group: 'C', detector: 'case', lines: [...FOLDED_NODE, `          cache: 'npm'\u{2028}${P10}node-version: '22.18.0'`] },
  { id: 'separador-sem-chave', group: 'C', detector: 'case', lines: [...FOLDED_NODE, `          cache: 'npm'\r${P10}cache-dependency-path: a\u{2029}${P10}Cache-X: y`] },
  { id: 'CRLF-no-fim-da-linha', group: 'C', detector: 'case', lines: [...FOLDED_NODE, "          node-version: '22.18.0'\r", "          cache: 'npm'\r"] },
  { id: 'nv-MAIUSCULA-em-env', group: 'FP', detector: 'case', key: 'NODE-VERSION', lines: ['      - name: Env extra', '        env:', '          NODE-VERSION: 22', '        run: echo ok'] },
  { id: 'pc-Capitalizada-em-name-de-duas-linhas', group: 'FP', detector: 'case', key: 'Persist-Credentials', lines: ['      - name: Passo que', '          Persist-Credentials ficam', '        run: echo ok'] },
]

const sourceProblems092 = ({ file, lines, detector }: Source092) => {
  const read = withWorkflowSource(file ?? 'ci.yml', lines)
  return detector === 'continuation' ? workflowContinuationProblems(read) : detector === 'explicit' ? scanWorkflows(explicitKeyProblems, read) : scanWorkflows(caseKeyProblems, read)
}

for (const source of SOURCES_092) {
  const { id, group, detector, lines, key } = source
  const file = source.file ?? 'ci.yml'
  const ac = detector === 'explicit' ? 12 : detector === 'case' ? 5 : group === 'B' ? 1 : group === 'C' ? 2 : 3
  test(`REL-FIX-092 (AC${ac}): ${detector} ${id} (${group === 'B' ? 'burla' : group === 'C' ? 'controle' : 'falso positivo fixado'}, ${file}) ${group === 'C' ? 'passa' : 'reprova'}`, () => {
    const problems = sourceProblems092(source)
    if (group === 'C') {
      assert.deepEqual(problems, [], `${id}: controle reprovado`)
      return
    }
    assert.ok(problems.length > 0, `${id}: nenhuma linha acusada`)
    const start = workflowLineCount(file)
    for (const problem of problems) {
      assert.equal(problem.file, file, `${id}: problema acusado em ${problem.file}, fora do arquivo da fonte`)
      assert.ok(problem.line > start && problem.line <= start + lines.length, `${id}: linha ${problem.line} acusada fora da fonte (linhas ${start + 1} a ${start + lines.length})`)
      assert.equal(problem.key, key, `${id}: chave acusada`)
    }
  })
}

test('REL-FIX-092 (AC4): a falha da continuação de shell e de project lista arquivo, linha física, texto e a chave, e o conserto uma vez', () => {
  const read = withWorkflowSource('ci.yml', ['      - name: Shell extra', `${P8}shell: bash`, `${P10}-e {0}`, ...CONT_092_KEYS.project.head, `${P10}- project: chromium-tablet-smoke\u{2028}x`])
  const start = workflowLineCount('ci.yml')
  assert.throws(
    () => assertNoContinuations(workflowContinuationProblems(read)),
    (error: unknown) => {
      assert.ok(error instanceof assert.AssertionError, `esperava AssertionError, veio ${String(error)}`)
      const message = error.message
      const first = `.github/workflows/ci.yml:${start + 3}: -e {0} (continuação de "shell")\n`
      const second = `.github/workflows/ci.yml:${start + 7}: - project: chromium-tablet-smoke<U+2028>x (continuação de "project")\n`
      assert.ok(message.includes(first), `mensagem sem a primeira linha: ${message}`)
      assert.ok(message.includes(second), `mensagem sem a segunda linha: ${message}`)
      assert.ok(message.indexOf(first) < message.indexOf(second) && message.indexOf(second) < message.indexOf('Conserto: apague'), `linhas fora de ordem ou conserto antes delas: ${message}`)
      assert.ok(message.includes('G4 lê "- project: <nome>"'), `mensagem sem a frase de G4 e G5: ${message}`)
      assert.equal(message.split('Conserto: apague').length, 2, `conserto repetido: ${message}`)
      return true
    },
  )
})

test('REL-FIX-092 (AC4): a falha da chave em outra grafia depois de separador mostra a linha física e o pedaço da chave', () => {
  const read = withWorkflowSource('ci.yml', [...FOLDED_NODE, "          node-version: '22.18.0'", `          cache: 'npm'\r${P10}NODE-VERSION: '18.0.0'`])
  const start = workflowLineCount('ci.yml')
  assert.throws(
    () => assertNoCaseKeys(scanWorkflows(caseKeyProblems, read)),
    (error: unknown) => {
      assert.ok(error instanceof assert.AssertionError, `esperava AssertionError, veio ${String(error)}`)
      assert.ok(error.message.includes(`.github/workflows/ci.yml:${start + 5}: NODE-VERSION: '18.0.0' (chave "NODE-VERSION")\n`), `mensagem sem a linha física e o pedaço: ${error.message}`)
      return true
    },
  )
})

// TEST-RF86-02 (QB3): o texto da chave em outra grafia é aparado dos dois lados; (QB1): `?` seguido só de espaço.
test('REL-FIX-092 (AC6): o texto acusado da chave em outra grafia é aparado dos dois lados e "? " com espaço só também é lido', () => {
  assert.deepEqual(caseKeyProblems('ci.yml', '          PERSIST-CREDENTIALS: true   ').map(({ text }) => text), ['PERSIST-CREDENTIALS: true'])
  assert.deepEqual(caseKeyProblems('ci.yml', '          ? NODE-VERSION').map(({ line, key }) => [line, key]), [[1, 'NODE-VERSION']])
  assert.deepEqual(caseKeyProblems('ci.yml', '          ?\tNODE-VERSION').map(({ line, key }) => [line, key]), [[1, 'NODE-VERSION']])
})

// REL-FIX-092, iteração 2 (SEC-RF92-01 do gate do @qa). Chave explícita: a linha que, depois do recuo e de `- `, abre com
// `?` seguido de espaço, TAB ou fim do pedaço (a linha física dividida em CR, U+0085, U+2028 e U+2029) reprova, com
// qualquer chave e em todo workflow. A regra não lê a chave nem o valor (o que vem depois do `?` não conta). Limites
// no item (x) acima.
const EXPLICIT_KEY = /^[ \t]*(?:-[ \t]+)*\?(?:[ \t]|$)/
type ExplicitKeyProblem = { file: string, line: number, key: string, text: string }

function explicitKeyProblems(file: string, source: string): ExplicitKeyProblem[] {
  return source.split('\n').flatMap((physical, index) => physical.split(DUP_KEY_BREAK).some((piece) => EXPLICIT_KEY.test(piece))
    ? [{ file, line: index + 1, key: '?', text: physical.replace(CONTINUATION_BREAKS, unicodeLabel).trim().slice(0, 120) }]
    : [])
}

const EXPLICIT_KEY_FIX = 'chave explícita (`?`) em workflow (REL-FIX-092, SEC-RF92-01): o G5 lê "shell" e ":" mesmo com quebra de linha no meio, '
  + 'e a regra de continuação da REL-FIX-079 só abre a janela na linha "chave: valor"; "? shell", ": bash" e "-e {0}" mais recuado embaixo '
  + 'são lidos pelo YAML como "bash -e {0}". A regra vale para toda linha do workflow (corpo de `run:` inclusive). '
  + 'Conserto: escreva "chave: valor" numa linha só, sem `?`.'

function assertNoExplicitKeys(problems: ExplicitKeyProblem[]) {
  assert.ok(
    problems.length === 0,
    `${problems.map((problem) => `.github/workflows/${problem.file}:${problem.line}: ${problem.text}`).join('\n')}\n${EXPLICIT_KEY_FIX}`,
  )
}

test('REL-FIX-092 (AC12): nenhum workflow tem chave explícita (? no começo da linha)', () => {
  assertNoExplicitKeys(scanWorkflows(explicitKeyProblems, readWorkflow))
})

test('REL-FIX-092 (AC13): a falha da chave explícita e do TAB no recuo da chave lista arquivo, linha física e texto, e o conserto uma vez', () => {
  const start = workflowLineCount('ci.yml')
  const explicit = withWorkflowSource('ci.yml', ['      - name: Shell extra', `${P8}? shell`, `${P8}: bash`, `      - name: Outro\u{2028}${P8}? shell`])
  assert.throws(
    () => assertNoExplicitKeys(scanWorkflows(explicitKeyProblems, explicit)),
    (error: unknown) => {
      assert.ok(error instanceof assert.AssertionError, `esperava AssertionError, veio ${String(error)}`)
      const message = error.message
      const first = `.github/workflows/ci.yml:${start + 2}: ? shell\n`
      const second = `.github/workflows/ci.yml:${start + 4}: - name: Outro<U+2028>        ? shell\n`
      assert.ok(message.includes(first), `mensagem sem a primeira linha: ${message}`)
      assert.ok(message.includes(second), `mensagem sem a segunda linha: ${message}`)
      assert.ok(message.indexOf(first) < message.indexOf(second) && message.indexOf(second) < message.indexOf('Conserto: escreva'), `linhas fora de ordem ou conserto antes delas: ${message}`)
      assert.equal(message.split('Conserto: escreva').length, 2, `conserto repetido: ${message}`)
      return true
    },
  )
  const tab = withWorkflowSource('ci.yml', ['      - name: Shell extra', `${P8}\tshell: bash`])
  assert.throws(
    () => assertNoContinuations(workflowContinuationProblems(tab)),
    (error: unknown) => {
      assert.ok(error instanceof assert.AssertionError, `esperava AssertionError, veio ${String(error)}`)
      assert.ok(error.message.includes(`.github/workflows/ci.yml:${start + 2}: shell: bash (continuação de "shell")\n`), `mensagem sem a linha da chave: ${error.message}`)
      assert.ok(error.message.includes('TAB no recuo da linha da chave'), `mensagem sem a frase do TAB: ${error.message}`)
      return true
    },
  )
})

// REL-FIX-117 (B-153, ponto (1); resto da B-144). `valueContinuationProblems`: `options:` (do `container:`), `image:` e
// `working-directory:` com valor na linha e, depois, uma linha mais recuada (a primeira que não seja em branco nem
// comentário de linha inteira). O YAML junta essa linha ao valor ("--user 1001 x") e os testes que leem essas chaves
// só na linha não a veem. Valor vazio (`options:` seguido de lista) e valor que abre com `#` não são lidos.
// `options:` com `|` ou `>` (escalar em bloco, a forma usual das opções de saúde de um contêiner de `services:`) não é
// lido: nos jobs em contêiner, o teste REL-FIX-002 (c) já reprova o `options:` que não seja `--user 1001` na linha.
// `image:` e `working-directory:` com `|` ou `>` e linha mais recuada continuam acusados. As linhas mais recuadas que
// a chave de um cabeçalho de escalar em bloco (`run: |`, `options: >-` e afins; `BLOCK_SCALAR_HEADER`) são o texto do
// escalar, não chaves: não são lidas. Cabeçalho com a chave entre aspas ou `- |` sem chave não é reconhecido.
type ValueProblem = { file: string, line: number, key: string, text: string }
const VALUE_KEY = /^([ \t]*)(options(?!:[ \t]+[|>])|image|working-directory):[ \t]+[^\s#]/
const BLOCK_SCALAR_HEADER = /^([ \t]*(?:-[ \t]+)*)[^\s#'"-][^:#]*:[ \t]+[|>][-+0-9]*[ \t]*(?:#.*)?$/

function valueContinuationProblems(file: string, source: string): ValueProblem[] {
  const lines = source.split('\n')
  let body = -1
  return lines.flatMap((text, index) => {
    if (body >= 0 && (/^[ \t]*$/.test(text) || continuationIndent(text) > body)) return []
    body = BLOCK_SCALAR_HEADER.exec(text)?.[1].length ?? -1
    const match = VALUE_KEY.exec(text)
    if (!match) return []
    const end = lines.findIndex((line, at) => at > index && !CONTINUATION_SKIP.test(line))
    if (end < 0 || continuationIndent(lines[end]) <= match[1].length) return []
    return [{ file, line: end + 1, key: match[2], text: lines[end].trim().slice(0, 120) }]
  })
}

const VALUE_FIX = 'continuação de valor em chave que um guardrail de texto lê só na linha da chave (REL-FIX-117, B-153): '
  + 'os testes do container e do defaults.run leem "options:", "image:" e "working-directory:" só na linha da chave; '
  + 'uma linha de baixo mais recuada junta-se ao valor ("options: --user 1001" mais "x" é lido pelo YAML como "--user 1001 x"). '
  + 'Conserto: apague a linha de continuação e deixe o valor inteiro na linha da chave; linha em branco e comentário entre a chave e a próxima chave não reprovam. '
  + 'Para uma continuação de propósito, abra uma story que crie a exceção.'

function assertNoValueContinuations(problems: ValueProblem[]) {
  assert.ok(
    problems.length === 0,
    `${problems.map((problem) => `.github/workflows/${problem.file}:${problem.line}: ${problem.text} (continuação de "${problem.key}")`).join('\n')}\n${VALUE_FIX}`,
  )
}

const P6_117 = '      '
const IMAGE_117 = `${P6_117}image: mcr.microsoft.com/playwright:v1.0.0`
type ValueSource117 = { id: string, group: 'B' | 'C' | 'FP', lines: string[], key?: string }
const SOURCES_117_VALUE: ValueSource117[] = [
  { id: 'options-simples', group: 'B', key: 'options', lines: ['    container:', IMAGE_117, `${P6_117}options: --user 1001`, `${P6_117}  x`] },
  { id: 'image-simples', group: 'B', key: 'image', lines: ['    container:', IMAGE_117, `${P6_117}  x`, `${P6_117}options: --user 1001`] },
  { id: 'working-directory-simples', group: 'B', key: 'working-directory', lines: ['    defaults:', '      run:', '        working-directory: web', '          x'] },
  { id: 'working-directory-branco-e-comentario', group: 'B', key: 'working-directory', lines: ['    defaults:', '      run:', '        working-directory: web', '', '          # nota', '          x'] },
  { id: 'irma-do-mesmo-recuo', group: 'C', lines: ['    container:', IMAGE_117, `${P6_117}options: --user 1001`, '    env:', '      A: b'] },
  { id: 'comentario-recuado-e-irma', group: 'C', lines: ['    defaults:', '      run:', '        working-directory: web', '          # nota', '        shell: bash'] },
  { id: 'options-lista-sem-valor', group: 'C', lines: ['      options:', '        - completo', '        - parcial'] },
  { id: 'working-directory-escalar-em-bloco', group: 'B', key: 'working-directory', lines: ['    defaults:', '      run:', '        working-directory: >-', '          web', '          x'] },
  { id: 'with-depois-de-corpo-de-run', group: 'B', key: 'working-directory', lines: ['      - run: |', '          echo a', '        with:', '          working-directory: web', '            x'] },
  { id: 'options-escalar-em-bloco', group: 'C', lines: ['    container:', IMAGE_117, `${P6_117}options: |`, `${P6_117}  --user 1001`] },
  { id: 'services-options-dobrado', group: 'C', lines: ['    services:', '      postgres:', '        image: postgres:16', '        options: >-', '          --health-cmd pg_isready', '          --health-interval 10s'] },
  { id: 'corpo-de-run-em-bloco', group: 'C', lines: ['      - name: Extra', '        run: |', '          cat > c.yml <<EOF', '', '          options: --foo', '            --bar', '          EOF', '      - name: Extra2', '        run: >- # nota', '          echo', '          image: a', '            b'] },
  { id: 'image-escalar-em-bloco', group: 'FP', key: 'image', lines: ['    container:', `${P6_117}image: >-`, `${P6_117}  mcr.microsoft.com/playwright:v1.0.0`, `${P6_117}options: --user 1001`] },
]

const valueSourceProblems = ({ lines }: ValueSource117) => scanWorkflows(valueContinuationProblems, withWorkflowSource('ci.yml', lines))

test('REL-FIX-117 (AC1): nenhum workflow tem continuação de valor em options, image ou working-directory', () => {
  assertNoValueContinuations(scanWorkflows(valueContinuationProblems, readWorkflow))
})

for (const source of SOURCES_117_VALUE) {
  const { id, group, lines, key } = source
  test(`REL-FIX-117 (AC1): value ${id} (${group === 'B' ? 'burla' : group === 'C' ? 'controle' : 'falso positivo fixado'}, ci.yml) ${group === 'C' ? 'passa' : 'reprova'}`, () => {
    const problems = valueSourceProblems(source)
    if (group === 'C') {
      assert.deepEqual(problems, [], `${id}: controle reprovado`)
      return
    }
    assert.ok(problems.length > 0, `${id}: nenhuma linha acusada`)
    const start = workflowLineCount('ci.yml')
    for (const problem of problems) {
      assert.equal(problem.file, 'ci.yml', `${id}: problema acusado em ${problem.file}, fora do arquivo da fonte`)
      assert.ok(problem.line > start && problem.line <= start + lines.length, `${id}: linha ${problem.line} acusada fora da fonte (linhas ${start + 1} a ${start + lines.length})`)
      assert.equal(problem.key, key, `${id}: chave acusada`)
    }
  })
}

test('REL-FIX-117 (AC1): a falha da continuação de valor lista arquivo, linha física, texto e chave, e o conserto uma vez', () => {
  const start = workflowLineCount('ci.yml')
  assert.throws(
    () => assertNoValueContinuations(scanWorkflows(valueContinuationProblems, withWorkflowSource('ci.yml', ['    container:', IMAGE_117, `${P6_117}options: --user 1001`, `${P6_117}  x`]))),
    (error: unknown) => {
      assert.ok(error instanceof assert.AssertionError, `esperava AssertionError, veio ${String(error)}`)
      assert.ok(error.message.includes(`.github/workflows/ci.yml:${start + 4}: x (continuação de "options")\n`), `mensagem sem a linha: ${error.message}`)
      assert.equal(error.message.split('Conserto: apague').length, 2, `conserto repetido: ${error.message}`)
      return true
    },
  )
})

// REL-FIX-117 (B-153, ponto (3); alternativa W da B-140). `separatorProblems`: CR, U+0085, U+2028 e U+2029 em qualquer
// linha de workflow (a linha acusada é a física, contada por LF). Os leitores de YAML divergem nesses caracteres (o PyYAML
// 6.0.3 e o libyaml quebram a linha; o `yaml` 2.9.0 acusa erro e junta o texto) e os guardrails de texto leem por LF.
type SeparatorProblem = { file: string, line: number, key: string, text: string }

function separatorProblems(file: string, source: string): SeparatorProblem[] {
  return source.split('\n').flatMap((physical, index) => DUP_KEY_BREAK.test(physical)
    ? [{ file, line: index + 1, key: 'separador', text: physical.replace(CONTINUATION_BREAKS, unicodeLabel).trim().slice(0, 120) }]
    : [])
}

const SEPARATOR_FIX = 'separador de linha no meio de uma linha de workflow (REL-FIX-117, B-153): CR, U+0085, U+2028 e U+2029 quebram a linha para um leitor de YAML e não para outro, '
  + 'e os guardrails de texto leem a linha física por LF. Conserto: apague o caractere (mostrado como <U+XXXX>) e, se for fim de linha CRLF, grave o arquivo com LF.'

function assertNoSeparators(problems: SeparatorProblem[]) {
  assert.ok(
    problems.length === 0,
    `${problems.map((problem) => `.github/workflows/${problem.file}:${problem.line}: ${problem.text}`).join('\n')}\n${SEPARATOR_FIX}`,
  )
}

type SeparatorSource117 = { id: string, group: 'B' | 'C', lines: string[] }
const SOURCES_117_SEPARATOR: SeparatorSource117[] = [
  ...SEPARATORS_092.map(([name, char]): SeparatorSource117 => ({ id: `${name}-no-meio-da-linha`, group: 'B', lines: ['      - name: Extra', `        run: echo a${char}b`] })),
  { id: 'sem-separador', group: 'C', lines: ['      - name: Extra', '        run: echo ab'] },
]

test('REL-FIX-117 (AC2): nenhum workflow tem CR, U+0085, U+2028 ou U+2029 em linha alguma', () => {
  assertNoSeparators(scanWorkflows(separatorProblems, readWorkflow))
})

for (const { id, group, lines } of SOURCES_117_SEPARATOR) {
  test(`REL-FIX-117 (AC2): separator ${id} (${group === 'B' ? 'burla' : 'controle'}, ci.yml) ${group === 'C' ? 'passa' : 'reprova'}`, () => {
    const problems = scanWorkflows(separatorProblems, withWorkflowSource('ci.yml', lines))
    if (group === 'C') {
      assert.deepEqual(problems, [], `${id}: controle reprovado`)
      return
    }
    const start = workflowLineCount('ci.yml')
    assert.deepEqual(problems.map(({ file, line }) => [file, line]), [['ci.yml', start + 2]], `${id}: linha acusada`)
  })
}

test('REL-FIX-117 (AC2): a falha do separador lista arquivo, linha física e texto com o caractere em <U+XXXX>, e o conserto uma vez', () => {
  const start = workflowLineCount('ci.yml')
  assert.throws(
    () => assertNoSeparators(scanWorkflows(separatorProblems, withWorkflowSource('ci.yml', ['      - name: Extra', '        run: echo a\u{2028}b']))),
    (error: unknown) => {
      assert.ok(error instanceof assert.AssertionError, `esperava AssertionError, veio ${String(error)}`)
      assert.ok(error.message.includes(`.github/workflows/ci.yml:${start + 2}: run: echo a<U+2028>b\n`), `mensagem sem a linha: ${error.message}`)
      assert.equal(error.message.split('Conserto: apague').length, 2, `conserto repetido: ${error.message}`)
      return true
    },
  )
})

// REL-FIX-122 (B-154; pontos (4), (5) e (6) da B-144). Só acrescenta: nenhuma regra, fonte ou teste existente muda.
// Fontes (reaproveitam `Source092`, `sourceProblems092`, `P8`, `P10` e `P14` da REL-FIX-092). B = burla (reprova), C = controle
// (passa), FP = falso positivo aceito e fixado (reprova). AC2 = ponto (6) (a regra de hoje não muda; a fonte separa a forma
// de um mutante), AC3 = ponto (5) (corte fechado: duas formas de falso positivo da regra de caixa fora do `with:`).
const SOURCES_122: Source092[] = [
  // Último pedaço: com dois pedaços na mesma linha física, a chave acusada é a do primeiro.
  { id: 'pc-antes-de-shell-na-mesma-linha-fisica', group: 'B', detector: 'continuation', key: 'persist-credentials', lines: [`${P10}persist-credentials: false\u{2028}${P8}shell: bash`, `${P10}-e {0}`] },
  { id: 'shell-antes-de-pc-na-mesma-linha-fisica', group: 'B', detector: 'continuation', key: 'shell', lines: [`${P8}shell: bash\u{2028}${P10}persist-credentials: false`, `${P10}-e {0}`] },
  // Aspa de fechamento: a aspa que fecha é a que abriu (sem ela o texto é de um item de lista ou de outra chave).
  { id: 'aspa-dupla-sem-fechamento-em-item', group: 'C', detector: 'continuation', lines: ['      - "shell: bash', `${P10}-e {0}"`] },
  { id: 'aspa-simples-sem-fechamento-em-item', group: 'C', detector: 'continuation', lines: ["      - 'shell: bash", `${P10}-e {0}'`] },
  { id: 'aspas-desencontradas-em-item', group: 'C', detector: 'continuation', lines: ['      - "shell\': bash', `${P10}-e {0}"`] },
  { id: 'fechamento-sem-abertura', group: 'C', detector: 'continuation', lines: ['      - name: Chave que acaba em aspa', '        run: echo ok', `${P8}shell": bash`, `${P10}-e {0}`] },
  // Níveis de lista aninhada (a REL-FIX-102 fixa três).
  { id: 'shell-lista-aninhada-quatro-niveis', group: 'B', detector: 'continuation', key: 'shell', lines: ['      - - - - shell: bash', `${P14}    -e {0}`] },
  { id: 'shell-lista-aninhada-cinco-niveis', group: 'B', detector: 'continuation', key: 'shell', lines: ['      - - - - - shell: bash', `${P14}      -e {0}`] },
  // Falso positivo da regra de caixa fora do `with:`: segunda chave do mapa `env:` e `name:` em três linhas.
  { id: 'nv-MAIUSCULA-segunda-chave-de-env', group: 'FP', detector: 'case', key: 'NODE-VERSION', lines: ['      - name: Env extra', '        env:', '          A: 1', '          NODE-VERSION: 22', '        run: echo ok'] },
  { id: 'pc-Capitalizada-em-name-de-tres-linhas', group: 'FP', detector: 'case', key: 'Persist-Credentials', lines: ['      - name: Passo que', `${P10}tem texto`, `${P10}Persist-Credentials ficam`, '        run: echo ok'] },
]

for (const source of SOURCES_122) {
  const { id, group, detector, lines, key } = source
  test(`REL-FIX-122 (AC${detector === 'case' ? 3 : 2}): ${detector} ${id} (${group === 'B' ? 'burla' : group === 'C' ? 'controle' : 'falso positivo fixado'}, ci.yml) ${group === 'C' ? 'passa' : 'reprova'}`, () => {
    const problems = sourceProblems092(source)
    if (group === 'C') {
      assert.deepEqual(problems, [], `${id}: controle reprovado`)
      return
    }
    assert.ok(problems.length > 0, `${id}: nenhuma linha acusada`)
    const start = workflowLineCount('ci.yml')
    for (const problem of problems) {
      assert.ok(problem.line > start && problem.line <= start + lines.length, `${id}: linha ${problem.line} acusada fora da fonte`)
      assert.equal(problem.key, key, `${id}: chave acusada`)
    }
  })
}

// Ponto (4), TAB no recuo da linha de continuação: detector separado. Acusa a primeira linha depois da chave (a que não é em
// branco nem comentário de linha inteira) que começa por zero ou mais espaços e TAB; o recuo da regra da REL-FIX-079 conta
// só espaços. Como na REL-FIX-117, a linha mais recuada que um cabeçalho de escalar em bloco (`BLOCK_SCALAR_HEADER`) é
// texto do escalar e não é lida (fonte `corpo-de-run-com-TAB`).
function tabContinuationProblems(file: string, source: string): ContinuationProblem[] {
  const lines = source.split('\n')
  let body = -1
  return lines.flatMap((text, index) => {
    if (body >= 0 && (/^[ \t]*$/.test(text) || continuationIndent(text) > body)) return []
    body = BLOCK_SCALAR_HEADER.exec(text)?.[1].length ?? -1
    const match = CONTINUATION_KEY.exec(text)
    if (!match) return []
    const end = lines.findIndex((line, at) => at > index && !CONTINUATION_SKIP.test(line))
    if (end < 0 || !/^ *\t/.test(lines[end])) return []
    return [{ file, line: end + 1, key: match[3], text: lines[end].trim().slice(0, 120) }]
  })
}

const TAB_CONTINUATION_FIX = 'TAB no recuo da linha de baixo de chave que um guardrail de texto lê só na linha da chave (REL-FIX-122, B-154): '
  + 'G2 lê "persist-credentials: false", G3 lê "node-version", G4 lê "- project: <nome>" e G5 e o defaults.run leem "shell:"; '
  + 'a regra da REL-FIX-079 conta o recuo da linha de baixo só em espaços. '
  + 'Conserto: escreva o recuo dessa linha só com espaços; se ela continua o valor, apague-a e deixe o valor inteiro na linha da chave. '
  + 'Linha em branco e comentário entre a chave e a próxima linha não reprovam. '
  + 'Para um TAB de propósito, abra uma story que crie a exceção.'

function assertNoTabContinuations(problems: ContinuationProblem[]) {
  assert.ok(
    problems.length === 0,
    `${problems.map((problem) => `.github/workflows/${problem.file}:${problem.line}: ${problem.text} (TAB no recuo da linha de baixo de "${problem.key}")`).join('\n')}\n${TAB_CONTINUATION_FIX}`,
  )
}

test('REL-FIX-122 (AC1): nenhuma chave persist-credentials, node-version, project nem shell dos workflows tem linha de baixo com TAB no recuo', () => {
  assertNoTabContinuations(scanWorkflows(tabContinuationProblems, readWorkflow))
})

const SOURCES_122_TAB: Array<{ id: string, group: 'B' | 'C', key?: string, lines: string[] }> = [
  { id: 'TAB-na-coluna-0', group: 'B', key: 'shell', lines: ['      - name: Shell extra', '        run: echo ok', `${P8}shell: bash`, '\t-e {0}'] },
  { id: 'dois-espacos-e-TAB', group: 'B', key: 'shell', lines: ['      - name: Shell extra', '        run: echo ok', `${P8}shell: bash`, '  \t-e {0}'] },
  { id: 'lista-aninhada-e-TAB', group: 'B', key: 'shell', lines: ['      - - shell: bash', '\t-e {0}'] },
  { id: 'TAB-depois-de-comentario-e-branco', group: 'B', key: 'shell', lines: ['      - name: Shell extra', '        run: echo ok', `${P8}shell: bash`, '', `${P10}# nota`, '\t-e {0}'] },
  { id: 'project-e-TAB', group: 'B', key: 'project', lines: ['      - project: chromium-tablet-smoke', '\t-e {0}'] },
  { id: 'TAB-depois-de-escalar-em-bloco', group: 'B', key: 'shell', lines: ['      - name: Run extra', '        run: |', `${P10}echo ok`, `${P8}shell: bash`, '\t-e {0}'] },
  { id: 'TAB-em-linha-so-de-TAB-e-irma', group: 'C', lines: ['      - name: Shell extra', '        run: echo ok', `${P8}shell: bash`, '\t', `${P8}timeout-minutes: 5`] },
  { id: 'TAB-em-comentario-e-irma', group: 'C', lines: ['      - name: Shell extra', '        run: echo ok', `${P8}shell: bash`, '\t# nota', `${P8}timeout-minutes: 5`] },
  { id: 'TAB-so-no-fim-do-valor', group: 'C', lines: ['      - name: Shell extra', '        run: echo ok', `${P8}shell: bash\t`, `${P8}timeout-minutes: 5`] },
  { id: 'corpo-de-run-com-TAB', group: 'C', lines: ['      - name: Run extra', '        run: |', `${P10}cat <<-EOF`, '', `${P10}shell: bash`, `${P10}\tvalor`, `${P10}EOF`] },
]

for (const { id, group, key, lines } of SOURCES_122_TAB) {
  test(`REL-FIX-122 (AC1): tab ${id} (${group === 'B' ? 'burla' : 'controle'}, ci.yml) ${group === 'C' ? 'passa' : 'reprova'}`, () => {
    const problems = scanWorkflows(tabContinuationProblems, withWorkflowSource('ci.yml', lines))
    if (group === 'C') {
      assert.deepEqual(problems, [], `${id}: controle reprovado`)
      return
    }
    const start = workflowLineCount('ci.yml')
    assert.deepEqual(problems.map((problem) => [problem.file, problem.line, problem.key]), [['ci.yml', start + lines.length, key]], `${id}: linha acusada`)
  })
}

test('REL-FIX-122 (AC1): a falha do TAB no recuo lista arquivo, linha física, texto aparado e a chave, e o conserto uma vez', () => {
  const start = workflowLineCount('ci.yml')
  assert.throws(
    () => assertNoTabContinuations(scanWorkflows(tabContinuationProblems, withWorkflowSource('ci.yml', [`${P8}shell: bash`, '\t-e {0}  ']))),
    (error: unknown) => {
      assert.ok(error instanceof assert.AssertionError, `esperava AssertionError, veio ${String(error)}`)
      assert.ok(error.message.includes(`.github/workflows/ci.yml:${start + 2}: -e {0} (TAB no recuo da linha de baixo de "shell")\n`), `mensagem sem a linha: ${error.message}`)
      assert.equal(error.message.split('Conserto: escreva').length, 2, `conserto repetido: ${error.message}`)
      assert.ok(error.message.includes('(REL-FIX-122, B-154)'), `mensagem sem a origem: ${error.message}`)
      return true
    },
  )
})
