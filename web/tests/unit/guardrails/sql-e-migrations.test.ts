// Guardrails textuais: este arquivo lê código, SQL, YAML ou JSON como texto e NÃO executa
// código de `src/`. Não conta para a cobertura (ITER-004 AC3, AC6).
// Não importa nada de `src/`, `scripts/` nem `supabase/functions/` em tempo de execução
// (só `node:*` e `typescript` para AST); conferido por guardrails-sem-import.test.ts.
// Tema: SQL, migrations, pgTAP e pacote somente leitura.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

// Diretório `tests/unit`: os caminhos relativos dos testes movidos continuam válidos.
const testsUnitDir = resolve(import.meta.dirname, '..')

// ---------------------------------------------------------------------------
// Origem: tests/unit/clinical-data-contract.test.ts
// ---------------------------------------------------------------------------

test('evolution and export never classify from the unversioned legacy catalog', () => {
  const evolution = readFileSync(
    resolve(testsUnitDir, '../../src/components/lab/LabEvolutionTable.tsx'),
    'utf8',
  )
  const exportRoute = readFileSync(
    resolve(testsUnitDir, '../../src/app/api/lab/export/route.ts'),
    'utf8',
  )

  assert.doesNotMatch(evolution, /CANINE_REF|FELINE_REF|getRefForSpecies/)
  assert.doesNotMatch(exportRoute, /CANINE_REF|FELINE_REF|getRefForSpecies/)
  assert.match(exportRoute, /observation\?\.assessment\.status/)

  // ITER-006 (AC9, T6a.1): tipos, rótulos, CSV e XLSX saíram da rota para
  // `src/lib/lab/export-*.ts`. A proibição vale para cada módulo do conjunto;
  // os 4 têm de existir para a varredura não rodar sobre conjunto menor.
  for (const name of ['export-selection.ts', 'export-format.ts', 'export-csv.ts', 'export-xlsx.ts']) {
    const path = resolve(testsUnitDir, '../../src/lib/lab', name)
    assert.ok(existsSync(path), `src/lib/lab/${name} ausente`)
    assert.doesNotMatch(readFileSync(path, 'utf8'), /CANINE_REF|FELINE_REF|getRefForSpecies/, `src/lib/lab/${name}`)
  }
})

test('successful extraction and legacy cron preserve the original PDF', () => {
  const edge = readFileSync(
    resolve(testsUnitDir, '../../../supabase/functions/parse-laudo/index.ts'),
    'utf8',
  )
  const localRoute = readFileSync(
    resolve(testsUnitDir, '../../src/app/api/laudos/[id]/results-local/route.ts'),
    'utf8',
  )
  const cleanupRoute = readFileSync(
    resolve(testsUnitDir, '../../src/app/api/cron/cleanup-storage/route.ts'),
    'utf8',
  )
  const vercel = JSON.parse(readFileSync(
    resolve(testsUnitDir, '../../vercel.json'),
    'utf8',
  )) as { crons?: Array<{ path?: string }> }
  const adr = readFileSync(
    resolve(testsUnitDir, '../../../docs/architecture/ADR-003-exam-ingestion-evidence-preservation.md'),
    'utf8',
  )

  assert.match(edge, /const pdfSha256 = await sha256Hex\(pdfBytes\)/)
  assert.match(edge, /p_provenance: provenance/)
  assert.match(edge, /event=provenance_size_limit[\s\S]*pdf_sha256: input\.pdfSha256/)
  assert.match(edge, /O objeto original permanece no Storage privado/)
  assert.doesNotMatch(edge, /\.remove\(\[claimResult\.storage_path\]\)/)
  assert.doesNotMatch(edge, /storage_deleted_at:\s*new Date/)

  assert.match(localRoute, /\.list\(folder, \{ limit: 2, search: 'original\.pdf' \}\)/)
  assert.doesNotMatch(localRoute, /\.remove\(/)

  assert.match(cleanupRoute, /preservation_hold_pending_retention_policy/)
  assert.doesNotMatch(cleanupRoute, /\.remove\(|storage_deleted_at|SUPABASE_SERVICE_ROLE_KEY/)
  assert.equal(vercel.crons?.some((cron) => cron.path === '/api/cron/cleanup-storage'), false)
  assert.match(adr, /não haverá purge automático dos objetos/)
})

// ---------------------------------------------------------------------------
// Origem: tests/unit/iter003-tenancy-negative-guard.test.ts
// ---------------------------------------------------------------------------

// ITER-003 AC2: o teste negativo Vet A x Vet B (pgTAP) nao pode sumir nem
// esvaziar em silencio. O CI descobre todo arquivo de supabase/tests/
// (`supabase test db --local`); esta guarda falha se o arquivo for removido,
// perder o plan( fixo, deixar de trocar de papel de banco ou deixar de citar
// as tabelas e os casos da matriz (docs/security/ITER-003-threat-model.md §3).

const repoRoot = resolve(testsUnitDir, '../..', '..')

const negativeTestPath = resolve(repoRoot, 'supabase/tests/tenancy_negative_test.sql')

const MATRIX_TABLES = [
  'tutores',
  'pets',
  'triagens',
  'follow_ups',
  'colaboradores',
  'laudos_pdf',
  'exam_result_items',
  'clinic_memberships',
  'clinics',
  'storage.objects',
]

function readNegativeTest(): string {
  assert.ok(existsSync(negativeTestPath), 'supabase/tests/tenancy_negative_test.sql precisa existir (AC1/AC2)')
  return readFileSync(negativeTestPath, 'utf8')
}

test('ITER-003 AC2: teste negativo Vet A x Vet B existe e declara plan( fixo', () => {
  const sql = readNegativeTest()
  const plan = /SELECT plan\((\d+)\);/.exec(sql)
  assert.ok(plan, 'o arquivo declara SELECT plan(N);')
  // Piso: a matriz tem ~90 asserções; um plano muito menor indica esvaziamento.
  assert.ok(Number(plan[1]) >= 80, `plan(${plan?.[1]}) abaixo do piso da matriz`)
  assert.match(sql, /^BEGIN;/m)
  assert.match(sql, /^ROLLBACK;/m)
  assert.match(sql, /SELECT \* FROM finish\(\);/)
})

test('ITER-003 AC2: o teste troca de papel de banco de verdade (authenticated e anon)', () => {
  const sql = readNegativeTest()
  assert.match(sql, /SET LOCAL ROLE authenticated;/)
  assert.match(sql, /SET LOCAL ROLE anon;/)
  assert.match(sql, /SET LOCAL ROLE service_role;/)
  assert.match(sql, /request\.jwt\.claims/)
  // Personas da matriz: Vet A, Vet B, recepcao, sem membership, inativa, suspensa.
  for (const persona of ['VA', 'VB', 'RA', 'SM', 'MI', 'CS', 'anon']) {
    assert.ok(sql.includes(persona), `persona ${persona} citada`)
  }
})

test('ITER-003 AC2: o teste cita todas as tabelas da matriz e os casos (a)-(h)', () => {
  const sql = readNegativeTest()
  for (const table of MATRIX_TABLES) {
    assert.ok(sql.includes(table), `tabela da matriz citada: ${table}`)
  }
  for (const item of ['AC1(a)', 'AC1(b)', 'AC1(c)', 'AC1(d)', 'AC1(e)', 'AC1(f)', 'AC1(g)', 'AC1(h)', 'AC10(c)']) {
    assert.ok(sql.includes(item), `caso da matriz citado: ${item}`)
  }
  for (const rpc of ['claim_laudo_ia', 'confirm_laudo_ia_review', 'create_tutor', 'reserve_laudo_upload']) {
    assert.ok(sql.includes(rpc), `RPC exercitada: ${rpc}`)
  }
  // Controle positivo para nao passar vazio.
  assert.match(sql, /controle positivo de ESCRITA/)
  assert.match(sql, /lives_ok\(/)
  assert.match(sql, /throws_ok\(/)
})

test('ITER-003 AC3: o teste novo nao usa nomes da cadeia superada (.staged)', () => {
  const sql = readNegativeTest()
  for (const superseded of [
    'private.enforce_tenant_row(',
    'private.assert_active_clinic_has_admin',
    'storage_laudos_select_exact_record',
    'storage_laudos_insert_exact_record',
  ]) {
    assert.ok(!sql.includes(superseded), `nome superado ausente: ${superseded}`)
  }
})

test('ITER-003: testes pgTAP irmaos da Onda 1 existem', () => {
  for (const file of [
    'storage_policy_allowlist_test.sql',
    'active_clinic_admin_test.sql',
    'direct_write_closure_test.sql',
    'anonymous_rate_limit_test.sql',
  ]) {
    const path = resolve(repoRoot, 'supabase/tests', file)
    assert.ok(existsSync(path), `supabase/tests/${file} existe`)
    assert.match(readFileSync(path, 'utf8'), /SELECT plan\(\d+\);/, `${file} declara plan(`)
  }
  // AC5: o teste da trigger forca a checagem adiada.
  const trigger = readFileSync(resolve(repoRoot, 'supabase/tests/active_clinic_admin_test.sql'), 'utf8')
  assert.match(trigger, /SET CONSTRAINTS public\.ctrg_clinics_active_requires_admin, public\.ctrg_memberships_keep_active_admin IMMEDIATE/)
})

// ---------------------------------------------------------------------------
// Origem: tests/unit/laudo-reservation-contracts.test.ts
// ---------------------------------------------------------------------------

test('POST /api/laudos/reserve authorizes, validates pet_id and never inserts laudos_pdf directly', () => {
  const source = readFileSync(
    resolve(testsUnitDir, '../../src/app/api/laudos/reserve/route.ts'),
    'utf8',
  )

  assert.match(source, /authorizeClinicalRoute\(supabase, \{ mutation: true \}\)/)
  assert.match(source, /assertAllowedKeys\(body, \['pet_id'\]\)/)
  assert.match(source, /if \(!isUuid\(petId\)\) return badRequest/)
  assert.match(source, /\.rpc\('reserve_laudo_upload', \{ p_pet_id: petId \}\)/)
  assert.match(source, /mapReserveLaudoUploadError\(error\?\.message\)/)

  // O contrato exige que o browser nunca escolha/gere o storage_path nem
  // insira diretamente em laudos_pdf: a rota so repassa o que a RPC devolve.
  assert.doesNotMatch(source, /\.from\('laudos_pdf'\)\.insert/)
  assert.doesNotMatch(source, /Date\.now\(\)/)
})

test('POST /api/laudos/:id/abandon authorizes, validates the id and uses the service client only for Storage cleanup', () => {
  const source = readFileSync(
    resolve(testsUnitDir, '../../src/app/api/laudos/[id]/abandon/route.ts'),
    'utf8',
  )

  assert.match(source, /authorizeClinicalRoute\(supabase, \{ mutation: true \}\)/)
  assert.match(source, /if \(!isUuid\(id\)\)/)
  assert.match(source, /\.rpc\('abandon_laudo_upload', \{ p_laudo_id: id \}\)/)
  assert.match(source, /mapAbandonLaudoUploadError\(error\?\.message\)/)

  // Decisao 1b documentada: a remocao do objeto de Storage acontece aqui
  // (service client), nunca via SQL direto em storage.objects.
  assert.match(source, /createServiceClient/)
  assert.match(source, /serviceClient\.storage/)
  assert.match(source, /\.remove\(\[outcome\.storage_path\]\)/)
  assert.doesNotMatch(source, /DELETE FROM storage\.objects/i)

  // Falha na limpeza de Storage nao pode bloquear a resposta de sucesso —
  // a trilha ja existe na linha marcada 'abandonado' pela RPC.
  const cleanupCatchIndex = source.indexOf("storageCleanup = 'unconfirmed'")
  const successReturnIndex = source.indexOf('ok: true, disposition: outcome.disposition')
  assert.ok(cleanupCatchIndex >= 0)
  assert.ok(successReturnIndex > cleanupCatchIndex)
})

test('LaudoUploader reserves server-side before uploading, never inserts laudos_pdf directly, and abandons on upload failure', () => {
  const source = readFileSync(
    resolve(testsUnitDir, '../../src/components/lab/LaudoUploader.tsx'),
    'utf8',
  )

  // O insert direto no browser (o gap fechado por esta tarefa) nao existe mais.
  assert.doesNotMatch(source, /\.from\('laudos_pdf'\)\.insert/)
  assert.doesNotMatch(source, /\$\{user\.id\}\/\$\{Date\.now\(\)\}/)
  assert.doesNotMatch(source, /Date\.now\(\)/)

  // A reserva server-side acontece ANTES do upload ao Storage.
  const reserveFetchIndex = source.indexOf("fetch('/api/laudos/reserve'")
  const uploadCallIndex = source.indexOf('.upload(storagePath, pdfFile,')
  assert.ok(reserveFetchIndex >= 0, 'reserve fetch call is present')
  assert.ok(uploadCallIndex > reserveFetchIndex, 'upload happens after the reserve call')

  // Falha de upload aciona a desistencia deterministica (abandon), nunca um
  // storage.remove manual no browser.
  const uploadErrorGuardIndex = source.indexOf('if (uploadError) {')
  const abandonCallIndex = source.indexOf('await abandonReservation(reservedLaudoId)')
  assert.ok(uploadErrorGuardIndex >= 0)
  assert.ok(abandonCallIndex > uploadErrorGuardIndex)
  assert.ok(abandonCallIndex < source.indexOf("throw new LaudoUserError(GENERIC_UPLOAD_ERROR)", uploadErrorGuardIndex))

  // O mutex anti-duplo-envio e o guard existente (incluindo cleanupBlocked)
  // continuam presentes e inalterados.
  assert.match(source, /if \(!pdfFile \|\| laudoId \|\| cleanupBlocked \|\| operationInFlightRef\.current\) return/)
  assert.match(source, /operationInFlightRef\.current = true/)

  // upsert continua desabilitado no upload direto ao Storage.
  assert.match(source, /upsert: false/)
})

test('lab upload makes the two explicit steps and the resulting evolution table discoverable', () => {
  const uploaderSource = readFileSync(
    resolve(testsUnitDir, '../../src/components/lab/LaudoUploader.tsx'),
    'utf8',
  )
  const patientSource = readFileSync(
    resolve(testsUnitDir, '../../src/app/lab/pacientes/[petId]/page.tsx'),
    'utf8',
  )

  assert.match(uploaderSource, /1\. Enviar PDF ao histórico/)
  assert.match(uploaderSource, /2\. Analisar com IA e gerar tabela/)
  assert.match(uploaderSource, /router\.refresh\(\)/)
  assert.match(uploaderSource, /Ver tabela evolutiva do paciente/)
  assert.match(uploaderSource, /\/lab\/pacientes\/\$\{petId\}#evolucao-laboratorial/)
  assert.match(patientSource, /id="evolucao-laboratorial"/)
})

// ---------------------------------------------------------------------------
// Origem: tests/unit/pet-death-workflow.test.ts
// ---------------------------------------------------------------------------

const webRoot = resolve(testsUnitDir, '../..')

test('20261119120000 migration and /api/pets/[id]/obito enforce atomic tenancy, append-only audit and CSRF/rate limits', () => {
  const migration = readFileSync(
    resolve(repoRoot, 'supabase/migrations/20261119120000_pet_death_audit_workflow.sql'),
    'utf8',
  )

  assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.pet_death_events/)
  assert.match(migration, /ALTER TABLE public\.pet_death_events FORCE ROW LEVEL SECURITY/)
  assert.match(migration, /fk_pet_death_events_pet_same_clinic/)
  assert.match(migration, /REFERENCES public\.pets\(clinic_id, id\)/)
  assert.match(migration, /trg_pet_death_events_append_only/)
  assert.match(migration, /pet_death_events_append_only/)
  assert.match(migration, /FROM PUBLIC, anon, authenticated/)
  assert.match(migration, /TO service_role/)
  assert.match(migration, /SET search_path = ''/)
  assert.match(migration, /FOR UPDATE/)
  assert.match(migration, /status = 'encerrada_obito'/)
  assert.match(migration, /opt_out = true/)

  const routeSource = readFileSync(
    resolve(webRoot, 'src/app/api/pets/[id]/obito/route.ts'),
    'utf8',
  )
  assert.match(routeSource, /authorizeClinicalRoute\(supabase, \{ mutation: true \}\)/)
  assert.match(routeSource, /assertSameOriginMutation\(request\)/)
  assert.match(routeSource, /consumeClinicalRateLimit/)
  assert.match(routeSource, /confirm_pet_name/)
  assert.match(routeSource, /createServiceClient\(\)/)
  assert.match(routeSource, /rpc\('record_pet_death'/)
  assert.match(routeSource, /privateApiJson/)
})

// ---------------------------------------------------------------------------
// Origem: tests/unit/sprint0-security-contracts.test.ts
// ---------------------------------------------------------------------------

const migration = readFileSync(
  resolve(
    repoRoot,
    'supabase/migrations/20260823234842_sprint0_security_forward_hardening.sql',
  ),
  'utf8',
)

const historicalMigrations = {
  missingIndexes: readFileSync(
    resolve(repoRoot, 'supabase/migrations/20260823000000_perf_001_missing_indexes.sql'),
    'utf8',
  ),
  rlsOptimization: readFileSync(
    resolve(repoRoot, 'supabase/migrations/20260823000100_perf_002_rls_policy_optimization.sql'),
    'utf8',
  ),
  pdfLifecycle: readFileSync(
    resolve(repoRoot, 'supabase/migrations/20260823000300_pdf_lifecycle_and_populate.sql'),
    'utf8',
  ),
}

const integrityManifest = JSON.parse(
  readFileSync(resolve(repoRoot, 'supabase/migration-integrity.json'), 'utf8'),
) as {
  approvedHistoricalTransitions: Array<{
    file: string
    baseSha256: string
    currentSha256: string
    remoteArtifactSha256: string | null
    remoteReconciliationRequired: boolean
    ticket: string
  }>
}

test('Sprint 0 forward migration replaces global-role RLS with clinic membership', () => {
  const tenantTables = [
    'tutores',
    'pets',
    'triagens',
    'follow_ups',
    'colaboradores',
    'laudos_pdf',
    'exam_result_items',
  ]

  assert.match(migration, /FROM pg_policies/)
  assert.match(migration, /DROP POLICY %I ON %I\.%I/)
  const policySection = migration.slice(
    migration.indexOf('CREATE POLICY'),
    migration.indexOf('REVOKE UPDATE ON TABLE public.laudos_pdf'),
  )
  assert.doesNotMatch(policySection, /current_user_is_vet_or_admin/)

  for (const table of tenantTables) {
    assert.match(migration, new RegExp(`ON public\\.${table}`))
  }

  const membershipChecks = migration.match(/private\.has_clinic_role\(/g) ?? []
  assert.ok(membershipChecks.length >= 18)
  assert.match(migration, /ARRAY\['clinic_admin', 'vet', 'recepcao'\]::text\[\]/)
  assert.match(migration, /ARRAY\['clinic_admin', 'vet'\]::text\[\]/)
})

test('authenticated cannot mutate laudo lifecycle fields directly', () => {
  assert.match(
    migration,
    /REVOKE UPDATE ON TABLE public\.laudos_pdf FROM authenticated/,
  )
  assert.doesNotMatch(
    migration,
    /CREATE POLICY\s+\w+\s+ON public\.laudos_pdf\s+FOR UPDATE/,
  )
})

test('population RPC uses a public invoker wrapper with service-role-only execution', () => {
  assert.match(
    migration,
    /CREATE OR REPLACE FUNCTION public\.populate_exam_result_items\(p_laudo_id uuid\)/,
  )
  assert.match(migration, /SECURITY INVOKER\s+SET search_path = ''/)
  assert.match(
    migration,
    /SELECT private\.populate_exam_result_items\(p_laudo_id\)/,
  )
  assert.match(
    migration,
    /REVOKE ALL ON FUNCTION public\.populate_exam_result_items\(uuid\)[\s\S]*FROM PUBLIC, anon, authenticated, service_role/,
  )
  assert.match(
    migration,
    /GRANT EXECUTE ON FUNCTION public\.populate_exam_result_items\(uuid\)\s+TO service_role/,
  )
  assert.doesNotMatch(
    migration,
    /GRANT EXECUTE ON FUNCTION public\.populate_exam_result_items\(uuid\)\s+TO (?:PUBLIC|anon|authenticated)/,
  )
})

test('cleanup index forward definition is transaction-safe', () => {
  const executableSql = migration.replace(/^\s*--.*$/gm, '')
  assert.match(
    executableSql,
    /CREATE INDEX IF NOT EXISTS idx_laudos_pending_deletion/,
  )
  assert.doesNotMatch(executableSql, /CREATE INDEX CONCURRENTLY/)
})

test('Data API grants are explicit for service and authenticated roles', () => {
  assert.match(migration, /GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE[\s\S]*TO service_role/)
  assert.match(migration, /GRANT SELECT, INSERT, UPDATE ON TABLE[\s\S]*TO authenticated/)
  assert.match(migration, /GRANT SELECT, INSERT ON TABLE public\.laudos_pdf TO authenticated/)
  assert.match(migration, /REVOKE UPDATE ON TABLE public\.laudos_pdf FROM authenticated/)
})

test('three disclosed historical transitions remove only the proven replay blockers', () => {
  assert.match(historicalMigrations.missingIndexes, /relname AS tablename/)
  assert.match(historicalMigrations.missingIndexes, /indexrelname AS indexname/)
  const executableIndexes = historicalMigrations.missingIndexes.replace(/^\s*--.*$/gm, '')
  assert.doesNotMatch(executableIndexes, /CREATE INDEX CONCURRENTLY/)
  assert.equal((executableIndexes.match(/CREATE INDEX IF NOT EXISTS/g) ?? []).length, 11)

  const executableRls = historicalMigrations.rlsOptimization.replace(/^\s*--.*$/gm, '')
  assert.match(executableRls, /private\.current_user_is_admin\(\)/)
  assert.doesNotMatch(executableRls, /public\.current_user_is_admin\(\)/)

  const executableLifecycle = historicalMigrations.pdfLifecycle.replace(/^\s*--.*$/gm, '')
  assert.match(executableLifecycle, /CREATE INDEX IF NOT EXISTS idx_laudos_pending_deletion/)
  assert.doesNotMatch(executableLifecycle, /CREATE INDEX CONCURRENTLY/)

  const expectedFiles = new Set([
    '20260823000000_perf_001_missing_indexes.sql',
    '20260823000100_perf_002_rls_policy_optimization.sql',
    '20260823000300_pdf_lifecycle_and_populate.sql',
  ])
  const sprintTransitions = integrityManifest.approvedHistoricalTransitions.filter(
    ({ file }) => expectedFiles.has(file),
  )

  // perf_001 tem duas transições encadeadas: aliases do catálogo e, depois,
  // índices sem CONCURRENTLY. As demais têm uma só.
  assert.deepEqual(new Set(sprintTransitions.map(({ file }) => file)), expectedFiles)
  const perfChain = sprintTransitions.filter(
    ({ file }) => file === '20260823000000_perf_001_missing_indexes.sql',
  )
  assert.equal(perfChain.length, 2)
  assert.equal(perfChain[1].baseSha256, perfChain[0].currentSha256)
  assert.equal(sprintTransitions.length, expectedFiles.size + 1)
  for (const event of sprintTransitions) {
    assert.notEqual(event.baseSha256, event.currentSha256)
    assert.equal(event.remoteArtifactSha256, null)
    assert.equal(event.remoteReconciliationRequired, true)
    assert.equal(event.ticket, 'AUDIT-001')
  }
})

test('20260830000000 remediation restores tenant FKs, immutability triggers, and hardens storage/profile/quota grants', () => {
  const remediation = readFileSync(
    resolve(
      repoRoot,
      'supabase/migrations/20260830000000_sprint0_tenancy_fks_rls_and_remediation.sql',
    ),
    'utf8',
  )

  for (const fkName of [
    'fk_tutores_clinic',
    'fk_pets_clinic',
    'fk_pets_tutor_same_clinic',
    'fk_triagens_pet_same_clinic',
    'fk_follow_ups_triagem_same_clinic',
    'fk_colaboradores_membership_same_clinic',
    'fk_laudos_pdf_pet_same_clinic',
    'fk_laudos_pdf_vet_membership',
  ]) {
    assert.match(remediation, new RegExp(fkName))
  }

  assert.match(remediation, /private\.enforce_tenant_row_immutability\(\)/)
  assert.match(remediation, /DROP POLICY IF EXISTS "owner_upload_laudos" ON storage\.objects/)
  assert.match(remediation, /DROP POLICY IF EXISTS "owner_read_laudos" ON storage\.objects/)
  // increment_ai_quota pode não existir em produção: a revogação percorre
  // toda versão existente da função em vez de citar a assinatura (uuid).
  assert.match(remediation, /p\.proname = 'increment_ai_quota'/)
  assert.match(remediation, /REVOKE ALL ON FUNCTION public\.%I\(%s\) FROM PUBLIC, anon, authenticated/)
  assert.match(remediation, /chk_laudos_pdf_origem_resultado/)
  assert.match(remediation, /chk_laudos_pdf_origem_storage/)
  assert.match(remediation, /private\.safe_parse_numeric\(/)
  assert.match(remediation, /private\.safe_parse_date\(/)
})

test('manual exam entry writes origem manual without a file, matching chk_laudos_pdf_origem_storage', () => {
  const manualRoute = readFileSync(
    resolve(repoRoot, 'web/src/app/api/lab/pacientes/[petId]/exames-manuais/route.ts'),
    'utf8',
  )

  // ITER-002 (AC12): o INSERT saiu da rota e foi para a RPC transacional
  // create_manual_lab_exam, que grava origem 'manual' e storage_path NULL.
  const manualRpc = readFileSync(
    resolve(repoRoot, 'supabase/migrations/20261201120300_iter002_review_and_transactional_results.sql'),
    'utf8',
  )
  const createManual = manualRpc.slice(
    manualRpc.indexOf('CREATE OR REPLACE FUNCTION private.create_manual_lab_exam('),
    manualRpc.indexOf('ALTER FUNCTION private.create_manual_lab_exam('),
  )
  assert.match(createManual, /storage_path,[\s\S]*origem_resultado,[\s\S]*VALUES \([\s\S]*NULL,\s*'manual',/)
  assert.match(manualRoute, /\.rpc\('create_manual_lab_exam'/)
  assert.doesNotMatch(manualRoute, /manual:\/\//)
  assert.match(manualRoute, /\.eq\('clinic_id', authorization\.clinicId\)/)
  assert.match(manualRoute, /p_clinic_id: authorization\.clinicId/)
})

test('tutor creation records LGPD consent only when explicitly accepted', () => {
  const tutoresRoute = readFileSync(resolve(repoRoot, 'web/src/app/api/tutores/route.ts'), 'utf8')

  // ITER-003 (D1 = i): a rota manda só o booleano explícito; o carimbo de
  // data é do banco (create_tutor grava now() só quando lgpd_aceito = true).
  assert.match(tutoresRoute, /lgpd_aceito: body\.lgpd_aceito === true,/)
  assert.doesNotMatch(tutoresRoute, /lgpd_aceito_em/)
  const createTutorSql = readFileSync(
    resolve(repoRoot, 'supabase/migrations/20261202120300_iter003_tutores_pets_write_rpc.sql'),
    'utf8',
  )
  assert.match(
    createTutorSql,
    /CASE WHEN v_lgpd_type = 'boolean' AND \(p_payload ->> 'lgpd_aceito'\)::boolean\s+THEN pg_catalog\.now\(\) ELSE NULL END/,
  )
})

test('ITER-002 (AC17): funções novas têm search_path fixo e EXECUTE só para service_role', () => {
  const migrationsDir = resolve(repoRoot, 'supabase/migrations')
  const iter002 = [
    '20261201120000_iter002_laudo_ia_schema.sql',
    '20261201120100_iter002_quota_reset_backfill.sql',
    '20261201120200_iter002_laudo_ia_claim_lifecycle.sql',
    '20261201120300_iter002_review_and_transactional_results.sql',
    '20261201120400_iter002_reaper_lint_fix.sql',
    '20261201120500_iter002_review_fixes.sql',
  ]
  const sql = iter002.map((file) => readFileSync(resolve(migrationsDir, file), 'utf8')).join('\n')

  // AC13: nenhuma migration nova remove tabela.
  assert.doesNotMatch(sql, /DROP\s+TABLE/i)

  const definitions = [...sql.matchAll(/CREATE (?:OR REPLACE )?FUNCTION ((?:public|private)\.[a-z_]+)\(/g)]
  const names = new Set(definitions.map((match) => match[1]))
  for (const expected of [
    'private.claim_laudo_ia', 'private.refund_laudo_ia', 'private.finalize_laudo_ia',
    'private.recover_expired_laudo_claims', 'public.recover_expired_laudo_claims',
    'private.release_laudo_ia_reservation', 'private.clinical_actor_role',
    'private.confirm_laudo_ia_review', 'public.confirm_laudo_ia_review',
    'private.save_local_laudo_result', 'public.save_local_laudo_result',
    'private.create_manual_lab_exam', 'public.create_manual_lab_exam',
  ]) {
    assert.ok(names.has(expected), `função esperada nas migrations da ITER-002: ${expected}`)
  }

  for (const name of names) {
    const escaped = name.replace('.', '\\.')
    const blocks = [...sql.matchAll(new RegExp(`CREATE (?:OR REPLACE )?FUNCTION ${escaped}\\([\\s\\S]*?\\$function\\$;`, 'g'))]
    assert.ok(blocks.length > 0, `corpo de ${name}`)
    for (const [block] of blocks) {
      const header = block.slice(0, block.indexOf('$function$'))
      assert.match(header, /SET search_path = ''/, `${name}: search_path fixo`)
      if (name.startsWith('public.')) {
        assert.match(header, /SECURITY INVOKER/, `${name}: wrapper public é SECURITY INVOKER`)
      }
    }
    // EXECUTE revogado de PUBLIC/anon/authenticated e concedido só a service_role.
    assert.match(
      sql,
      new RegExp(`REVOKE ALL ON FUNCTION ${escaped}\\([^)]*\\)\\s+FROM PUBLIC, anon, authenticated`),
      `${name}: REVOKE de PUBLIC/anon/authenticated`,
    )
    const grants = [...sql.matchAll(new RegExp(`GRANT EXECUTE ON FUNCTION ${escaped}\\([^)]*\\)\\s+TO ([a-z_, ]+);`, 'g'))]
    for (const grant of grants) {
      assert.equal(grant[1].trim(), 'service_role', `${name}: GRANT só para service_role`)
    }
  }

  // Rotas novas: service role só depois de autorizar no servidor.
  const reviewRoute = readFileSync(resolve(repoRoot, 'web/src/app/api/laudos/[id]/review/route.ts'), 'utf8')
  assert.ok(reviewRoute.indexOf('authorizeClinicalRoute(') > 0)
  assert.ok(reviewRoute.indexOf('authorizeClinicalRoute(') < reviewRoute.indexOf('createServiceClient()'))
  const cronRoute = readFileSync(resolve(repoRoot, 'web/src/app/api/cron/recover-laudo-claims/route.ts'), 'utf8')
  assert.ok(cronRoute.indexOf('authorizeCronRequest(') < cronRoute.indexOf('createServiceClient()'))
})

test('ITER-003 (AC5, AC30): funções novas com search_path fixo, OWNER postgres e EXECUTE só service_role', () => {
  const migrationsDir = resolve(repoRoot, 'supabase/migrations')
  const iter003 = [
    '20261202120000_iter003_storage_policy_preflight.sql',
    '20261202120100_iter003_active_clinic_requires_admin.sql',
    '20261202120200_iter003_tenant_text_limits.sql',
    '20261202120300_iter003_tutores_pets_write_rpc.sql',
    '20261202120400_iter003_revoke_direct_writes.sql',
    '20261202120500_iter003_anonymous_rate_limit.sql',
  ]
  const sql = iter003.map((file) => readFileSync(resolve(migrationsDir, file), 'utf8')).join('\n')

  // AC30: nenhuma migration nova remove tabela, trunca ou derruba coluna.
  assert.doesNotMatch(sql, /DROP\s+TABLE|TRUNCATE|DROP\s+COLUMN/i)

  // `public.consume_clinical_rate_limit` é exceção por desenho: SECURITY
  // DEFINER público, executável por `authenticated` (chaveia por auth.uid());
  // a M6 só troca o search_path para '' e acrescenta active_clinic_switch.
  const BY_DESIGN_AUTHENTICATED = new Set(['public.consume_clinical_rate_limit'])
  // RPCs chamadas pelo servidor com service role (depois de autorizar).
  const SERVICE_ROLE_RPCS = new Set([
    'private.storage_policy_drift', 'private.assert_storage_policy_allowlist',
    'private.create_tutor', 'public.create_tutor', 'private.update_tutor', 'public.update_tutor',
    'private.create_pet', 'public.create_pet', 'private.update_pet', 'public.update_pet',
    'private.consume_anonymous_rate_limit', 'public.consume_anonymous_rate_limit',
  ])

  const definitions = [...sql.matchAll(/CREATE (?:OR REPLACE )?FUNCTION ((?:public|private)\.[a-z_]+)\(/g)]
  const names = new Set(definitions.map((match) => match[1]))
  for (const expected of [
    ...SERVICE_ROLE_RPCS,
    'private.enforce_active_clinic_admin',
    'private.purge_anonymous_rate_limit_windows',
    'public.consume_clinical_rate_limit',
  ]) {
    assert.ok(names.has(expected), `função esperada nas migrations da ITER-003: ${expected}`)
  }

  for (const name of names) {
    const escaped = name.replace('.', '\\.')
    const [block] = sql.match(new RegExp(`CREATE (?:OR REPLACE )?FUNCTION ${escaped}\\([\\s\\S]*?\\$function\\$;`)) ?? []
    assert.ok(block, `corpo de ${name}`)
    const header = block.slice(0, block.indexOf('$function$'))
    assert.match(header, /SET search_path = ''/, `${name}: search_path fixo e vazio`)
    if (name.startsWith('public.') && !BY_DESIGN_AUTHENTICATED.has(name)) {
      assert.match(header, /SECURITY INVOKER/, `${name}: wrapper public é SECURITY INVOKER`)
    }
    assert.match(sql, new RegExp(`ALTER FUNCTION ${escaped}\\([^)]*\\) OWNER TO postgres;`), `${name}: OWNER postgres`)

    if (BY_DESIGN_AUTHENTICATED.has(name)) continue
    assert.match(
      sql,
      new RegExp(`REVOKE ALL ON FUNCTION ${escaped}\\([^)]*\\)\\s+FROM PUBLIC, anon, authenticated, service_role;`),
      `${name}: REVOKE de PUBLIC/anon/authenticated/service_role`,
    )
    const grants = [...sql.matchAll(new RegExp(`GRANT EXECUTE ON FUNCTION ${escaped}\\([^)]*\\)\\s+TO ([a-z_, ]+);`, 'g'))]
    if (SERVICE_ROLE_RPCS.has(name)) {
      assert.equal(grants.length, 1, `${name}: um GRANT`)
      assert.equal(grants[0][1].trim(), 'service_role', `${name}: GRANT só para service_role`)
    } else {
      assert.equal(grants.length, 0, `${name}: helper/trigger sem GRANT`)
    }
  }

  // Nenhuma das funções novas é executável por anon/authenticated por GRANT.
  assert.doesNotMatch(sql, /GRANT EXECUTE ON FUNCTION [^;]+TO [^;]*\b(anon|authenticated|PUBLIC)\b/)

  // D1 = (i): INSERT/UPDATE revogados das 5 tabelas para authenticated e anon.
  const [revoke] = sql.match(/REVOKE INSERT, UPDATE ON TABLE([\s\S]*?)FROM authenticated, anon;/) ?? []
  assert.ok(revoke, 'REVOKE INSERT, UPDATE ... FROM authenticated, anon')
  for (const table of ['tutores', 'pets', 'triagens', 'follow_ups', 'colaboradores']) {
    assert.match(revoke, new RegExp(`public\\.${table}\\b`), table)
  }

  // Rotas: service role (RPCs novas) só depois do helper de clínica ativa.
  for (const path of [
    'web/src/app/api/tutores/route.ts',
    'web/src/app/api/tutores/[id]/route.ts',
    'web/src/app/api/pets/route.ts',
    'web/src/app/api/pets/[id]/route.ts',
  ]) {
    const route = readFileSync(resolve(repoRoot, path), 'utf8')
    assert.ok(route.indexOf('authorizeClinicalRoute(') > 0, path)
    assert.ok(route.indexOf('authorizeClinicalRoute(') < route.indexOf('createServiceClient()'), path)
  }
})

// ---------------------------------------------------------------------------
// Origem: tests/unit/staging-audit-safety.test.ts
// ---------------------------------------------------------------------------

test('staging release summary blocks missing Data API grants', () => {
  const summary = readFileSync(
    resolve(testsUnitDir, '../../scripts/staging-audit/sql/04-release-blocker-summary.sql'),
    'utf8',
  )

  assert.match(summary, /SEC-011-authenticated-data-api-grants/)
  assert.match(summary, /SEC-012-service-role-data-api-grants/)
  assert.match(summary, /grantee = 'authenticated'/)
  assert.match(summary, /grantee = 'service_role'/)
  assert.match(summary, /privilege_type IN \('SELECT', 'UPDATE'\)/)
  assert.match(summary, /vetdorim-release-gate-v1/)
  assert.doesNotMatch(summary, /has_function_privilege\('PUBLIC'/)
})

test('staging audit runner keeps credentials out of process arguments and defaults read-only', () => {
  const source = readFileSync(
    resolve(testsUnitDir, '../../scripts/staging-audit.mjs'),
    'utf8',
  )
  const envExample = readFileSync(
    resolve(testsUnitDir, '../../.env.example'),
    'utf8',
  )

  assert.match(source, /PGPASSWORD: password/)
  assert.match(source, /default_transaction_read_only=on/)
  assert.match(source, /if \(!runRemote\)/)
  assert.doesNotMatch(source, /['"]--password['"]/)
  assert.match(envExample, /STAGING_AUDIT_CONFIRMATION=/)
  assert.match(envExample, /SUPABASE_DB_HOST=/)
})

// ---------------------------------------------------------------------------
// Origem: tests/unit/tenancy-context.test.ts
// ---------------------------------------------------------------------------

test('pets and tutores mutation routes resolve clinic context via authorizeClinicalRoute and write via RPC', () => {
  const webRoot = resolve(testsUnitDir, '../..')
  const sources = {
    tutoresPost: readFileSync(resolve(webRoot, 'src/app/api/tutores/route.ts'), 'utf8'),
    tutoresPatch: readFileSync(resolve(webRoot, 'src/app/api/tutores/[id]/route.ts'), 'utf8'),
    petsPost: readFileSync(resolve(webRoot, 'src/app/api/pets/route.ts'), 'utf8'),
    petsPatch: readFileSync(resolve(webRoot, 'src/app/api/pets/[id]/route.ts'), 'utf8'),
  }

  // ITER-003 (AC11, D1 = i): clínica ativa obrigatória (sem o condicional
  // antigo) e escrita pela RPC com clínica/ator SEMPRE da sessão.
  for (const source of Object.values(sources)) {
    assert.match(source, /authorizeClinicalRoute\(supabase, \{ mutation: true \}\)/)
    assert.match(source, /p_clinic_id: authorization\.clinicId,\s*p_actor_user_id: authorization\.userId,/)
    assert.doesNotMatch(source, /authorization\.clinicId \?|if \(authorization\.clinicId\)/)
  }

  // A RPC grava clinic_id/created_by do argumento (sessão) e filtra update e
  // tutor do pet por clinic_id: UUID de outro tenant vira 404, nunca 403.
  const rpcSql = readFileSync(
    resolve(webRoot, '../supabase/migrations/20261202120300_iter003_tutores_pets_write_rpc.sql'),
    'utf8',
  )
  assert.match(rpcSql, /p_clinic_id,\s*p_actor_user_id\s*\)\s*RETURNING t\.id/)
  assert.match(rpcSql, /p_clinic_id,\s*p_actor_user_id\s*\)\s*RETURNING p\.id/)
  assert.match(rpcSql, /WHERE t\.id = p_tutor_id\s+AND t\.clinic_id = p_clinic_id\s+FOR UPDATE/)
  assert.match(rpcSql, /WHERE p\.id = p_pet_id\s+AND p\.clinic_id = p_clinic_id\s+FOR UPDATE/)
  assert.match(rpcSql, /WHERE t\.id = v_tutor_id\s+AND t\.clinic_id = p_clinic_id/)
})

test('pets and tutores mutation routes never accept clinic_id/created_by/vet_id from the request body', () => {
  const webRoot = resolve(testsUnitDir, '../..')
  const relativePaths = [
    'src/app/api/tutores/route.ts',
    'src/app/api/tutores/[id]/route.ts',
    'src/app/api/pets/route.ts',
    'src/app/api/pets/[id]/route.ts',
  ]

  for (const relativePath of relativePaths) {
    const source = readFileSync(resolve(webRoot, relativePath), 'utf8')
    const allowlistMatch = source.match(/assertAllowedKeys\(body, \[([\s\S]*?)\]\)/)
    assert.ok(allowlistMatch, `${relativePath} deve validar o body com assertAllowedKeys`)
    assert.doesNotMatch(
      allowlistMatch[1],
      /'clinic_id'|'created_by'|'vet_id'/,
      `${relativePath} nao pode permitir clinic_id/created_by/vet_id vindos do cliente`,
    )
  }
})
