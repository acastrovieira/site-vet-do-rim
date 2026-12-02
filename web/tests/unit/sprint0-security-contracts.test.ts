import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const repoRoot = resolve(import.meta.dirname, '../../..')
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
