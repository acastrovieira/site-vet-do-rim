// Guardrails textuais: este arquivo lê código, SQL, YAML ou JSON como texto e NÃO executa
// código de `src/`. Não conta para a cobertura (ITER-004 AC3, AC6).
// Não importa nada de `src/`, `scripts/` nem `supabase/functions/` em tempo de execução
// (só `node:*` e `typescript` para AST); conferido por guardrails-sem-import.test.ts.
// Tema: scripts, workflows, package.json, E2E e Edge Function.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

// Diretório `tests/unit`: os caminhos relativos dos testes movidos continuam válidos.
const testsUnitDir = resolve(import.meta.dirname, '..')

// ---------------------------------------------------------------------------
// Origem: tests/unit/iter003-keep-alive-workflow.test.ts
// ---------------------------------------------------------------------------

// ITER-003 (AC25, T-CI-1, D13): o keep-alive do GitHub só aciona o endpoint
// do site com CRON_SECRET; a service role não passa mais pelo GitHub.

const repoRoot = resolve(testsUnitDir, '../../..')

const workflow = readFileSync(resolve(repoRoot, '.github/workflows/supabase-keep-alive.yml'), 'utf8')

test('keep-alive workflow never references the service role or the Supabase REST API', () => {
  assert.doesNotMatch(workflow, /SERVICE_ROLE/i)
  assert.doesNotMatch(workflow, /SUPABASE_KEY/)
  assert.doesNotMatch(workflow, /SUPABASE_URL/)
  assert.doesNotMatch(workflow, /\/rest\/v1\//)
  assert.doesNotMatch(workflow, /apikey:/i)
  assert.doesNotMatch(workflow, /sb_secret_|eyJ[A-Za-z0-9_-]{10,}/)
})

test('keep-alive workflow only calls the site cron endpoints with CRON_SECRET and fails red', () => {
  assert.match(workflow, /CRON_SECRET: \$\{\{ secrets\.CRON_SECRET \}\}/)
  assert.match(workflow, /Authorization: Bearer \$CRON_SECRET/)
  assert.match(workflow, /\$SITE_URL\/api\/cron\/keep-alive/)
  assert.match(workflow, /\$SITE_URL\/api\/cron\/purge-claim-events/)
  assert.match(workflow, /^permissions: \{\}$/m)
  // Falta do segredo ou resposta fora de 2xx tornam o job vermelho.
  const keepAliveStep = workflow.split('- name: Purge old laudo claim events')[0]
  assert.match(keepAliveStep, /if \[ -z "\$\{CRON_SECRET:-\}" \]; then[\s\S]*?exit 1/)
  assert.match(keepAliveStep, /-lt 200 \] \|\| \[ "\$HTTP_CODE" -ge 300 \][\s\S]*?exit 1/)
  const secrets = [...workflow.matchAll(/secrets\.([A-Z0-9_]+)/g)].map((match) => match[1])
  assert.deepEqual([...new Set(secrets)].sort(), ['CRON_SECRET', 'SITE_URL'])
})

// ---------------------------------------------------------------------------
// Origem: tests/unit/production-safety.test.ts
// ---------------------------------------------------------------------------

test('Auth/RLS cycle wires fail-closed Auth cleanup into primary error handling', () => {
  const source = readFileSync(
    resolve(testsUnitDir, '../../scripts/e2e-auth-rls-cycle.mjs'),
    'utf8',
  )

  assert.match(source, /deleteAuthUsersAndVerify\(supabase\.auth\.admin, users/)
  assert.match(source, /\['Auth E2E user cleanup', cleanup\]/)
  assert.match(source, /\], \{ primaryError \}\)/)
  assert.doesNotMatch(source, /finally\s*\{\s*await cleanup\(\)/)

  const remoteCycleSources = [
    source,
    readFileSync(resolve(testsUnitDir, '../../scripts/e2e-lab-crud-cycle.mjs'), 'utf8'),
    readFileSync(resolve(testsUnitDir, '../../scripts/e2e-upload-ia-cycle.mjs'), 'utf8'),
  ]
  for (const cycleSource of remoteCycleSources) {
    assert.doesNotMatch(cycleSource, /requested_role/)
  }
})

test('authenticated E2E cycles isolate their server and never rewrite local secrets', () => {
  const webRoot = resolve(testsUnitDir, '../..')
  const cycles = [
    ['e2e-auth-rls-cycle.mjs', '3315'],
    ['e2e-lab-crud-cycle.mjs', '3316'],
    ['e2e-upload-ia-cycle.mjs', '3314'],
  ] as const

  for (const [file, port] of cycles) {
    const source = readFileSync(resolve(webRoot, 'scripts', file), 'utf8')
    assert.doesNotMatch(source, /\.env\.local|writeTemporaryPublicEnv|restoreEnvLocal/)
    assert.match(source, new RegExp(`PORT: process\\.env\\.PORT \\?\\? '${port}'`))
    assert.match(source, /PLAYWRIGHT_HOST: process\.env\.PLAYWRIGHT_HOST \?\? '127\.0\.0\.1'/)
    assert.match(source, /PLAYWRIGHT_REUSE_EXISTING_SERVER: '0'/)
  }
})

test('E2E apply cleanup uses exact run identities instead of name prefixes', () => {
  const webRoot = resolve(testsUnitDir, '../..')
  const labCycle = readFileSync(resolve(webRoot, 'scripts/e2e-lab-crud-cycle.mjs'), 'utf8')
  const cleanupScripts = [
    readFileSync(resolve(webRoot, 'scripts/cleanup-e2e-lab-crud.mjs'), 'utf8'),
    readFileSync(resolve(webRoot, 'scripts/cleanup-e2e-upload-ia.mjs'), 'utf8'),
  ]

  assert.match(labCycle, /\.eq\('email', `tutor-\$\{runId\}@example\.test`\)/)
  assert.match(labCycle, /\.in\('tutor_id', (?:scope\.)?tutorIds\)/)

  for (const source of cleanupScripts) {
    assert.match(source, /runId\s*\?\s*await tutorQuery\.eq\('email'/)
    assert.match(source, /await petQuery\.in\('tutor_id', tutorIds\)/)
    assert.doesNotMatch(source, /\.ilike\('nome', `[^`]*\$\{runId\}[^`]*%`\)/)
  }
})

test('unsafe legacy RLS scripts remain quarantined and fail closed', () => {
  const repoRoot = resolve(testsUnitDir, '../../..')
  const legacySql = readFileSync(
    resolve(repoRoot, 'supabase/fix-laudos-storage.sql'),
    'utf8',
  )
  const legacyJs = readFileSync(
    resolve(repoRoot, 'supabase/apply-rls.js'),
    'utf8',
  )

  assert.match(legacySql, /QUARANTINED/)
  assert.match(legacySql, /RAISE EXCEPTION/)
  assert.doesNotMatch(legacySql, /CREATE\s+POLICY/i)

  assert.match(legacyJs, /QUARANTINED/)
  assert.doesNotMatch(legacyJs, /service_role|fetch\s*\(/i)
})

test('archived migrations remain documented as non-executable history', () => {
  const repoRoot = resolve(testsUnitDir, '../../..')
  const archiveReadme = readFileSync(
    resolve(repoRoot, 'supabase/migrations_archive/README.md'),
    'utf8',
  )
  const supabaseConfig = readFileSync(
    resolve(repoRoot, 'supabase/config.toml'),
    'utf8',
  )

  assert.match(archiveReadme, /não executar/i)
  assert.match(archiveReadme, /não faz parte da cadeia ativa/i)
  assert.match(archiveReadme, /CREATE POLICY IF NOT EXISTS/)
  assert.doesNotMatch(supabaseConfig, /migrations_archive/)
})

test('local Auth redirects match every supported development and E2E callback origin', () => {
  const config = readFileSync(
    resolve(testsUnitDir, '../../../supabase/config.toml'),
    'utf8',
  )

  assert.match(config, /site_url = "http:\/\/localhost:3000"/)
  for (const port of [3000, 3310, 3312]) {
    assert.match(config, new RegExp(`"http:\\/\\/localhost:${port}\\/\\*\\*"`))
    assert.match(config, new RegExp(`"http:\\/\\/127\\.0\\.0\\.1:${port}\\/\\*\\*"`))
  }
  assert.doesNotMatch(config, /https:\/\/(?:localhost|127\.0\.0\.1)/)
  assert.match(config, /minimum_password_length = 10/)
  assert.match(config, /Production must use its exact HTTPS callback/)
})

test('Auth callback distinguishes recovery flows and exposes only sanitized errors', () => {
  const webRoot = resolve(testsUnitDir, '../..')
  const callback = readFileSync(
    resolve(webRoot, 'src/app/auth/callback/route.ts'),
    'utf8',
  )
  const loginPage = readFileSync(
    resolve(webRoot, 'src/app/auth/login/page.tsx'),
    'utf8',
  )
  const recoveryPage = readFileSync(
    resolve(webRoot, 'src/app/auth/recuperar-senha/page.tsx'),
    'utf8',
  )
  const registrationForm = readFileSync(
    resolve(webRoot, 'src/components/auth/CadastroForm.tsx'),
    'utf8',
  )

  assert.match(callback, /'redirectType' in data/)
  assert.match(callback, /isVerifiedRecoveryExchange\(exchangeRedirectType\)/)
  assert.match(callback, /authRedirect\(request, '\/auth\/redefinir-senha', true\)/)
  assert.match(callback, /\/auth\/recuperar-senha\?error=link_expirado/)
  assert.doesNotMatch(callback, /error\.message|console\.(?:error|warn|log)/)
  assert.match(loginPage, /role="alert"/)
  assert.match(loginPage, /errorCode === 'profile'/)
  assert.match(recoveryPage, /errorCode === 'link_expirado'/)
  assert.match(recoveryPage, /role="alert"/)
  assert.match(registrationForm, /concluir o cadastro agora/)
  assert.doesNotMatch(registrationForm, /jÃ¡ (?:estÃ¡ )?cadastrad|already registered/i)
})

test('password recovery completion consumes its marker without a remote mutation', () => {
  const webRoot = resolve(testsUnitDir, '../..')
  const route = readFileSync(
    resolve(webRoot, 'src/app/auth/redefinir-senha/concluir/route.ts'),
    'utf8',
  )
  const resetForm = readFileSync(
    resolve(webRoot, 'src/app/auth/redefinir-senha/ResetForm.tsx'),
    'utf8',
  )

  assert.match(route, /marker !== RECOVERY_COOKIE_VALUE/)
  assert.match(route, /authorizeServerRoles\(supabase, \['admin', 'vet', 'tutor'\]\)/)
  assert.match(route, /roleHome\(authorization\.role\)/)
  assert.match(route, /expiredRecoveryCookieOptions/)
  assert.match(route, /privateApiJson/)
  assert.doesNotMatch(route, /\.(?:insert|update|delete|upsert)\s*\(/)
  assert.match(resetForm, /fetch\('\/auth\/redefinir-senha\/concluir'/)
  assert.match(resetForm, /isRecoveryCompletionPayload/)
  assert.doesNotMatch(resetForm, /router\.replace\('\/lab'\)/)
})

test('clinical mutation handlers enforce server roles and private responses', () => {
  const webRoot = resolve(testsUnitDir, '../..')
  const handlers = [
    'src/app/api/tutores/route.ts',
    'src/app/api/tutores/[id]/route.ts',
    'src/app/api/pets/route.ts',
    'src/app/api/pets/[id]/route.ts',
  ].map((relativePath) => readFileSync(resolve(webRoot, relativePath), 'utf8'))

  for (const source of handlers) {
    // ITER-003 (AC11/D4): helper único; profiles.role continua barreira adicional.
    assert.match(source, /authorizeClinicalRoute\(supabase, \{ mutation: true \}\)/)
    assert.match(source, /authorizationFailureJson\(authorization\)/)
    assert.match(source, /privateApiJson\(/)
    assert.match(source, /assertAllowedKeys\(body,/)
    assert.match(source, /PAYLOAD_TOO_LARGE/)
    assert.match(source, /status: 413/)
    assert.doesNotMatch(source, /user_metadata|app_metadata/)
  }

  const petUpdate = handlers[3]
  assert.match(petUpdate, /DEATH_WORKFLOW_UNAVAILABLE/)
  // ITER-003 (D1 = i): a concorrência otimista e a imutabilidade do óbito
  // passaram para update_pet, sob FOR UPDATE; a rota só traduz o erro.
  assert.match(petUpdate, /mapTenantWriteRpcError\('update_pet', error\)/)
  const writeErrors = readFileSync(resolve(webRoot, 'src/lib/tenant-write-rpc.ts'), 'utf8')
  assert.match(writeErrors, /death_status_immutable[\s\S]*DEATH_STATUS_IMMUTABLE/)
  assert.match(writeErrors, /state_conflict[\s\S]*STATE_CONFLICT/)
  assert.match(writeErrors, /pet_not_found[\s\S]*status: 404/)
  const updatePetSql = readFileSync(
    resolve(webRoot, '../supabase/migrations/20261202120300_iter003_tutores_pets_write_rpc.sql'),
    'utf8',
  )
  const updatePetBody = updatePetSql.slice(
    updatePetSql.indexOf('CREATE OR REPLACE FUNCTION private.update_pet('),
    updatePetSql.indexOf('ALTER FUNCTION private.update_pet('),
  )
  assert.match(updatePetBody, /FOR UPDATE;/)
  assert.match(updatePetBody, /MESSAGE = 'state_conflict'/)
  assert.match(updatePetBody, /v_current\.status_paciente = 'obito'[\s\S]*death_status_immutable/)

  const responseHelper = readFileSync(
    resolve(webRoot, 'src/lib/server-api-response.ts'),
    'utf8',
  )
  assert.match(responseHelper, /private, no-store, no-cache/)
})

test('proxy responses carrying authenticated state are explicitly non-cacheable', () => {
  const source = readFileSync(
    resolve(testsUnitDir, '../../src/proxy.ts'),
    'utf8',
  )

  assert.match(source, /private, no-store, no-cache/)
  assert.match(source, /markAuthResponsePrivate\(response\)/)
  assert.match(source, /sessionResponse\.cookies\.getAll\(\)/)
  // ITER-003 (D12): a resposta pública leva os headers com o nonce da CSP.
  assert.match(source, /if \(!isProtected\) return nextWithNonce\(request, csp\)/)
  assert.match(source, /return markAuthResponsePrivate\(supabaseResponse\)/)
  assert.ok(
    source.indexOf('if (!isProtected) return nextWithNonce(request, csp)')
      < source.indexOf('createServerClient('),
  )
})

test('cron health checks do not read clinical rows or use a settings endpoint as health', () => {
  const source = readFileSync(
    resolve(testsUnitDir, '../../src/app/api/cron/keep-alive/route.ts'),
    'utf8',
  )

  assert.match(source, /\/rest\/v1\//)
  assert.doesNotMatch(source, /\.from\(/)
  assert.doesNotMatch(source, /createClient/)
  assert.match(source, /\/auth\/v1\/health/)
  assert.doesNotMatch(source, /\/auth\/v1\/settings/)
})

test('cron REST API ping uses the service role key, the only key the OpenAPI root accepts', () => {
  const source = readFileSync(
    resolve(testsUnitDir, '../../src/app/api/cron/keep-alive/route.ts'),
    'utf8',
  )

  const restRootStart = source.indexOf('`${supabaseUrl}/rest/v1/`')
  assert.notEqual(restRootStart, -1)
  const restRootCall = source.slice(restRootStart)
  const restRootHeaders = restRootCall.slice(0, restRootCall.indexOf('signal:'))

  assert.match(restRootHeaders, /apikey: supabaseServiceKey/)
  assert.match(restRootHeaders, /Authorization: `Bearer \$\{supabaseServiceKey\}`/)
  assert.doesNotMatch(restRootHeaders, /supabasePublicKey/)
})

test('predeploy E2E owns an isolated server instead of reusing an unrelated preview', () => {
  const predeploy = readFileSync(
    resolve(testsUnitDir, '../../scripts/predeploy-check.mjs'),
    'utf8',
  )
  const playwrightConfig = readFileSync(
    resolve(testsUnitDir, '../../playwright.config.ts'),
    'utf8',
  )
  const packageJson = JSON.parse(
    readFileSync(resolve(testsUnitDir, '../../package.json'), 'utf8'),
  )

  assert.match(predeploy, /PREDEPLOY_E2E_PORT \|\| '3310'/)
  assert.match(predeploy, /PLAYWRIGHT_HOST: '127\.0\.0\.1'/)
  assert.match(predeploy, /PLAYWRIGHT_REUSE_EXISTING_SERVER: '0'/)
  assert.match(playwrightConfig, /PLAYWRIGHT_REUSE_EXISTING_SERVER === '0'/)
  assert.match(playwrightConfig, /reuseExistingServer,/)
  assert.equal(
    packageJson.scripts['test:e2e'],
    'cross-env PORT=3310 PLAYWRIGHT_HOST=127.0.0.1 PLAYWRIGHT_REUSE_EXISTING_SERVER=0 playwright test --project=chromium --workers=1',
  )
  assert.match(packageJson.scripts['test:e2e:cross-browser'], /PORT=3312/)
  assert.match(packageJson.scripts['test:e2e:cross-browser'], /PLAYWRIGHT_REUSE_EXISTING_SERVER=0/)
  assert.match(packageJson.scripts['test:e2e:cross-browser'], /firefox-smoke/)
  assert.match(packageJson.scripts['test:e2e:cross-browser'], /webkit-smoke/)
})

test('asset maintenance scripts fail closed and avoid destructive legacy behavior', () => {
  // ITER-006 (AC14): os scripts de design vivem em `web/scripts/design/` (cobertos pelo lint).
  const scriptsRoot = resolve(testsUnitDir, '../../scripts/design')
  const files = [
    'generate-assets-from-symbol.mjs',
    'generate-favicon.mjs',
    'vectorize.mjs',
    'vectorize-all.mjs',
    'update-logo-component.mjs',
  ]
  for (const file of [...files, 'generate-icons.js']) {
    assert.ok(existsSync(resolve(scriptsRoot, file)), `scripts/design/${file} ausente: o guardrail não pode rodar sobre conjunto menor`)
  }
  const sources = files.map((file) => readFileSync(resolve(scriptsRoot, file), 'utf8'))
  const generateIcons = readFileSync(resolve(scriptsRoot, 'generate-icons.js'), 'utf8')

  // A raiz calculada continua sendo `web/` depois da mudança de pasta (senão os scripts
  // leriam e escreveriam em `web/scripts/public/`).
  for (const [index, source] of sources.entries()) {
    assert.match(source, /const ROOT = path\.join\(__dirname, '\.\.', '\.\.'\)/, `${files[index]} deve subir dois níveis até web/`)
  }
  assert.match(generateIcons, /path\.join\(__dirname, '\.\.\/\.\.\/public'\)/)

  for (const source of sources) {
    assert.doesNotMatch(source, /\.catch\(console\.error\)/)
    assert.doesNotMatch(source, /C:\/Users\/|C:\\\\Users\\/)
  }
  assert.doesNotMatch(sources[0], /unlink\(|rm\(/)
  assert.doesNotMatch(generateIcons, /copyFileSync[\s\S]*favicon\.ico/)
  assert.match(generateIcons, /Kept existing favicon\.ico unchanged/)
})

test('parse-laudo keeps bounded attempts, transactional claim and sanitized failures', () => {
  const source = readFileSync(
    resolve(testsUnitDir, '../../../supabase/functions/parse-laudo/index.ts'),
    'utf8',
  )
  const contracts = readFileSync(
    resolve(testsUnitDir, '../../../supabase/functions/parse-laudo/contracts.ts'),
    'utf8',
  )

  // ITER-002 (D2): as tentativas continuam limitadas (3) e agora ficam todas
  // dentro de um prazo global (contracts.ts).
  assert.match(contracts, /export const PROVIDER_MAX_ATTEMPTS = 3/)
  assert.match(source, /callProviderWithRetries\(\{/)
  assert.equal(source.match(/redirect:\s*"error"/g)?.length, 2)
  // AUDIT-001 Fase 2 (Tarefa 2.2): a cota deixou de ser lida/decidida localmente
  // (TOCTOU) — o profile so e consultado para o papel profissional; a reserva
  // atomica de cota vive inteiramente dentro de claim_laudo_ia.
  assert.match(source, /\.select\("role"\)/)
  assert.doesNotMatch(source, /ai_quota_used|ai_quota_limit/)
  assert.match(source, /!\["vet", "admin"\]\.includes\(profile\.role\)/)
  assert.match(source, /return authorizationUnavailable\(corsHeaders\)/)
  assert.match(source, /return forbidden\(corsHeaders\)/)
  // ITER-002.1 (D1): o pré-filtro por vet_id saiu; a autorização efetiva é
  // do claim_laudo_ia e, antes dele, só existe a resposta de laudo
  // inexistente (decidePreClaim; execução coberta em parse-laudo-contracts).
  assert.doesNotMatch(source, /laudo\.vet_id !== user\.id/)
  assert.match(source, /decidePreClaim\(/)
  assert.doesNotMatch(source, /Acesso negado a este laudo/)

  // O padrao antigo (SELECT de cota + update manual de status + RPC de
  // incremento no fim) foi eliminado por completo: nenhum update direto de
  // status/erro_ia/resultado_ia na tabela e nenhuma chamada a increment_ai_quota.
  assert.doesNotMatch(source, /increment_ai_quota/)
  assert.doesNotMatch(source, /\.update\(\{\s*status:/)
  assert.doesNotMatch(source, /\.in\("status", \["pendente", "erro"\]\)/)
  assert.doesNotMatch(source, /erro_ia: `PROCESSING_FAILED/)
  assert.doesNotMatch(source, /errBody|attempt\s*<=\s*MAX_RETRIES/)

  // As tres RPCs transacionais substituem o padrao antigo; claim reserva a
  // cota ANTES de qualquer chamada externa, finalize grava resultado+
  // proveniencia+consumo de cota atomicamente, refund compensa exatamente uma
  // vez. actor_user_id vem sempre do usuario autenticado, nunca do body.
  assert.match(source, /\.rpc\("claim_laudo_ia",/)
  assert.match(source, /\.rpc\("finalize_laudo_ia",/)
  assert.match(source, /\.rpc\("refund_laudo_ia",/)
  assert.match(source, /p_actor_user_id: user\.id/)
  assert.match(source, /p_actor_user_id: activeClaim\.actorUserId/)
  assert.match(source, /idempotencyKey = crypto\.randomUUID\(\)/)

  // refund_laudo_ia nunca pode ser invocado antes de um claim existir: a
  // chamada fica sob uma guarda explicita de activeClaim dentro do catch geral.
  assert.match(source, /if \(supabase && activeClaim\)/)
  const refundCallIndex = source.indexOf('.rpc("refund_laudo_ia",')
  const guardIndex = source.indexOf('if (supabase && activeClaim)')
  assert.ok(guardIndex >= 0)
  assert.ok(refundCallIndex > guardIndex)

  // error_code enviado a refund precisa vir de um classificador tipado restrito
  // a allowlist da migration 20260718110000 — nunca de texto livre inventado
  // no catch geral.
  // ITER-002: o erro tipado mudou para contracts.ts (testado no Node).
  assert.match(contracts, /class ProviderFailure extends Error/)
  assert.match(contracts, /errorCode: LaudoIaErrorCode/)
  assert.match(source, /ProviderFailure,/)
  assert.match(source, /p_error_code: classified\.code/)

  // Contrato de metadados/schema import da allowlist fechada (fonte de
  // verdade: database.types.ts, espelhando a migration).
  const dbTypes = readFileSync(
    resolve(testsUnitDir, '../../../supabase/functions/parse-laudo/database.types.ts'),
    'utf8',
  )
  const allowlist = [
    'provider_timeout',
    'provider_rate_limited',
    'provider_unavailable',
    'provider_rejected',
    'storage_missing',
    'invalid_pdf',
    'invalid_provider_response',
    'invalid_result_schema',
    'result_too_large',
    'worker_crashed',
    'internal_processing_error',
    'attempts_exhausted',
  ]
  for (const code of allowlist) {
    assert.match(dbTypes, new RegExp(`"${code}"`))
  }

  // Proveniencia da IA (Tarefa 2.3): PROMPT_VERSION versionado localmente,
  // sha256 do PDF e nome/versao do schema clinico, sem PII nem conteudo bruto.
  assert.match(source, /const PROMPT_VERSION = "2026-08-29\.1"/)
  assert.match(source, /prompt_version: PROMPT_VERSION/)
  assert.match(source, /pdf_sha256: input\.pdfSha256/)
  assert.match(source, /schema_name: HEMOGRAMA_SCHEMA\.name/)
  assert.match(source, /schema_version: HEMOGRAMA_SCHEMA\.version/)
  assert.match(source, /sha256Hex/)
  assert.doesNotMatch(source, /pdf_base64|fileName:\s*fileName|nome_arquivo/)

  assert.match(contracts, /Object\.keys\(value\)\.length !== 1/)
  assert.match(contracts, /schema\.additionalProperties === false/)
  assert.match(contracts, /readBoundedText\(response\.body, maxBytes\)/)

  const containmentIndex = source.indexOf(
    'containClinicalInference(outputForValidation, HEMOGRAMA_SCHEMA.schema)',
  )
  const finalizeIndex = source.indexOf('.rpc("finalize_laudo_ia",')
  assert.ok(containmentIndex >= 0)
  assert.ok(finalizeIndex > containmentIndex)

  // Modo economico: o schema/prompt enviados ao provider sao os selecionados por
  // REQUEST_INTERPRETATION, mas a validacao local continua contra o contrato
  // clinico COMPLETO — nenhum campo deixa de ser conferido por ser barato.
  assert.match(source, /toGeminiSchema\(REQUEST_SCHEMA\.schema\)/)
  assert.match(source, /schema: REQUEST_SCHEMA\.schema/)
  assert.match(source, /parts: \[\{ text: REQUEST_SYSTEM_PROMPT \}\]/)
  assert.match(source, /content: REQUEST_SYSTEM_PROMPT/)
  // A interpretacao suprimida vira bloco neutro gerado no servidor: um laudo
  // barato nunca pode carregar texto interpretativo de origem incerta.
  assert.match(source, /interpretacao_ia: \{ \.\.\.NEUTRAL_INTERPRETATION \}/)
  assert.match(source, /estadiamento_iris_sugerido: null/)
  assert.match(source, /interpretation_requested: REQUEST_INTERPRETATION/)
  // O prompt economico mantem as mesmas travas clinicas do prompt completo.
  assert.match(source, /EXTRACTION_ONLY_SYSTEM_PROMPT = "[^"]*Nao diagnostique DRC[^"]*"/)
  assert.match(source, /EXTRACTION_ONLY_SYSTEM_PROMPT = "[^"]*nao sugira estadiamento IRIS[^"]*"/)
  assert.match(source, /Nao diagnostique DRC/)
  assert.match(source, /nao sugira estadiamento IRIS/)
  assert.doesNotMatch(source, /Sugira estadiamento IRIS apenas se creatinina/)

  const authorizationIndex = source.indexOf('!["vet", "admin"].includes(profile.role)')
  const claimTableIndex = source.indexOf('.from("laudos_pdf")')
  const claimRpcIndex = source.indexOf('.rpc("claim_laudo_ia",')
  assert.ok(authorizationIndex >= 0)
  assert.ok(claimTableIndex > authorizationIndex)
  assert.ok(claimRpcIndex > claimTableIndex)
})

test('Sprint 3 applies rate limits and blocks sensitive Edge log fields', () => {
  const webRoot = resolve(testsUnitDir, '../..')
  const routes = [
    'src/app/api/laudos/reserve/route.ts',
    'src/app/api/laudos/[id]/results-local/route.ts',
    'src/app/api/lab/export/route.ts',
  ]
  for (const route of routes) {
    const source = readFileSync(resolve(webRoot, route), 'utf8')
    assert.match(source, /consumeClinicalRateLimit/)
    assert.match(source, /Retry-After/)
    assert.match(source, /RATE_LIMITED/)
  }

  const edge = readFileSync(resolve(webRoot, '../supabase/functions/parse-laudo/index.ts'), 'utf8')
  assert.match(edge, /isExtractionRateLimited\(user\.id\)/)
  assert.match(edge, /status: 429/)
  const edgeLogLines = edge.split('\n').filter((line) => line.includes('console.'))
  assert.ok(edgeLogLines.every((line) => /event=[a-z_]+/.test(line)))
  assert.equal(existsSync(resolve(webRoot, '../docs/runbooks/sprint-3-release-privacy-backup.md')), true)
  const migration = readFileSync(
    resolve(webRoot, '../supabase/migrations/20260824004343_distributed_rate_limit.sql'),
    'utf8',
  )
  assert.match(migration, /CREATE TABLE private\.clinical_rate_limit_windows/)
  assert.match(migration, /CREATE OR REPLACE FUNCTION public\.consume_clinical_rate_limit/)
  assert.match(migration, /SECURITY DEFINER/)
  assert.match(migration, /SET search_path = pg_catalog, private, auth/)
})

test('architecture SQL drafts are mechanically quarantined', () => {
  const repoRoot = resolve(testsUnitDir, '../../..')
  const quarantinedDrafts = [
    'docs/architecture/drafts/tenancy/01-expand.sql',
    'docs/architecture/drafts/tenancy/02-enforce.sql',
    'docs/architecture/drafts/laudos-ia/claim-finalize-refund.quarantined.sql',
  ]

  for (const relativePath of quarantinedDrafts) {
    const source = readFileSync(resolve(repoRoot, relativePath), 'utf8')
    const sentinelIndex = source.indexOf('QUARANTINED')
    const firstMutationIndex = source.search(/^(CREATE|ALTER|DROP|INSERT|UPDATE|DELETE|GRANT|REVOKE)\b/im)
    assert.ok(sentinelIndex >= 0, `${relativePath} must declare quarantine`)
    assert.match(source.slice(0, firstMutationIndex), /RAISE EXCEPTION/)
  }

  const negativeTests = readFileSync(
    resolve(repoRoot, 'docs/architecture/drafts/tenancy/90-negative-tests.sql'),
    'utf8',
  )
  assert.match(negativeTests, /test\.allow_tenancy_destructive_fixture/)
  assert.match(negativeTests.trimEnd(), /ROLLBACK;$/)
})

test('agent wrappers resolve the canonical command authority matrix', () => {
  const repoRoot = resolve(testsUnitDir, '../../..')
  const matrixPath = resolve(repoRoot, 'docs/architecture/command-authority-matrix.md')
  assert.equal(existsSync(matrixPath), true)

  // ITER-006 (AC15, D3): `.antigravity`, `.codex` e `.kimi` saíram do repositório; só a IDE
  // em uso (Claude Code) mantém wrappers versionados. A lista é exata (3) e cada arquivo é lido.
  const wrappers = [
    '.claude/skills/AIOX/agents/pm/SKILL.md',
    '.claude/skills/AIOX/agents/po/SKILL.md',
    '.claude/skills/AIOX/agents/sm/SKILL.md',
  ]
  assert.equal(wrappers.length, 3)

  for (const relativePath of wrappers) {
    assert.equal(existsSync(resolve(repoRoot, relativePath)), true, `${relativePath} ausente`)
    const source = readFileSync(resolve(repoRoot, relativePath), 'utf8')
    assert.match(source, /docs\/architecture\/command-authority-matrix\.md/)
  }

  const matrix = readFileSync(matrixPath, 'utf8')
  assert.match(matrix, /Apenas @devops pode executar `git push`|`git push` \| `@devops`/)
  assert.match(matrix, /não autoriza ações\s+remotas/i)
})

test('local Supabase Auth rejects passwords shorter than the UI contract', () => {
  const repoRoot = resolve(testsUnitDir, '../../..')
  const config = readFileSync(resolve(repoRoot, 'supabase/config.toml'), 'utf8')

  assert.match(config, /^minimum_password_length\s*=\s*10$/m)
})

// ---------------------------------------------------------------------------
// ITER-004: runner por glob, cobertura e lint (AC2, AC3, AC4)
// ---------------------------------------------------------------------------

test('AC2: npm test usa o runner por glob e não mantém lista manual de arquivos', () => {
  const packageJson = JSON.parse(readFileSync(resolve(testsUnitDir, '../../package.json'), 'utf8'))
  const runner = readFileSync(resolve(testsUnitDir, '../../scripts/run-unit-tests.mjs'), 'utf8')
  const discovery = readFileSync(resolve(testsUnitDir, '../../scripts/lib/unit-test-discovery.mjs'), 'utf8')

  assert.equal(packageJson.scripts.test, 'node scripts/run-unit-tests.mjs')
  assert.doesNotMatch(JSON.stringify(packageJson.scripts), /\.test\.ts/)
  assert.match(discovery, /export const UNIT_TEST_GLOB = 'tests\/unit\/\*\*\/\*\.test\.ts'/)
  assert.match(runner, /'--test',\n\s*UNIT_TEST_GLOB,\n\s*\]\)/)
  assert.match(runner, /compareUnitTestSelection\(webRoot\)/)
})

test('AC3: npm test mede cobertura de src/** com lcov e chama o verificador do piso versionado', () => {
  const packageJson = JSON.parse(readFileSync(resolve(testsUnitDir, '../../package.json'), 'utf8'))
  const runner = readFileSync(resolve(testsUnitDir, '../../scripts/run-unit-tests.mjs'), 'utf8')
  const checker = readFileSync(resolve(testsUnitDir, '../../scripts/check-coverage-floor.mjs'), 'utf8')
  const gitignore = readFileSync(resolve(testsUnitDir, '../../.gitignore'), 'utf8')

  assert.equal(packageJson.scripts['check:coverage'], 'node scripts/check-coverage-floor.mjs')
  assert.match(runner, /'--experimental-test-coverage',/)
  assert.match(runner, /'--test-coverage-include=src\/\*\*',/)
  assert.match(runner, /'--test-reporter=lcov',\n\s*'--test-reporter-destination=coverage\/lcov\.info',/)
  assert.match(runner, /rmSync\(coverageDir, \{ recursive: true, force: true \}\)/)
  assert.match(runner, /run\(\['scripts\/check-coverage-floor\.mjs'\]\)/)
  assert.match(runner, /process\.exit\(testStatus !== 0 \? testStatus : floorStatus\)/)
  assert.match(checker, /'tests\/coverage-floor\.json'/)
  assert.doesNotMatch(checker, /process\.env/)
  assert.match(gitignore, /^\/coverage$/m)
})

test('AC4: npm run lint cobre src/, scripts/ e tests/, e o único override é o de CommonJS em scripts/', () => {
  const packageJson = JSON.parse(readFileSync(resolve(testsUnitDir, '../../package.json'), 'utf8'))
  const eslintConfig = readFileSync(resolve(testsUnitDir, '../../eslint.config.mjs'), 'utf8')

  assert.equal(packageJson.scripts.lint, 'eslint src/ scripts/ tests/')
  assert.equal(packageJson.scripts['lint:fix'], 'eslint src/ scripts/ tests/ --fix')
  assert.equal(eslintConfig.match(/": "off"/g)?.length, 1)
  assert.match(eslintConfig, /files: \["scripts\/\*\*\/\*\.js", "scripts\/\*\*\/\*\.cjs"\],\n\s*rules: \{\n\s*"@typescript-eslint\/no-require-imports": "off",\n\s*\},/)
})

// ---------------------------------------------------------------------------
// Origem: tests/unit/production-safety.test.ts (metade textual de teste dividido)
// ---------------------------------------------------------------------------

test('remote readiness is local-only unless the explicit flag is present [guardrail]', () => {
  const source = readFileSync(
    resolve(testsUnitDir, '../../scripts/remote-readiness-check.mjs'),
    'utf8',
  )
  assert.match(source, /if \(allowRemote && targetValidated\)/)
  assert.match(source, /networkConsulted: allowRemote && targetValidated/)
  assert.match(source, /overallOk = allowRemote \? uploadIaReady : localUploadPrerequisites/)
  assert.match(source, /process\.exit\(overallOk \? 0 : 1\)/)
  assert.match(source, /defaultHostedEdgeSecrets = new Set/)
  assert.match(source, /fornecido automaticamente pela plataforma hospedada/)
  assert.doesNotMatch(source, /secrets\.names\.has\('SUPABASE_URL'\) &&/)
  assert.doesNotMatch(source, /secrets\.names\.has\('SUPABASE_SERVICE_ROLE_KEY'\) &&/)
})
