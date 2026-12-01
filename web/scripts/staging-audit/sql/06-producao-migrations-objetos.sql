-- ITER-000 / AC1 (a)(b) - Conferencia de producao: migrations aplicadas e
-- objetos das migrations 20261118120000 (blindagem) e 20261119120000 (obito).
--
-- Somente catalogo: nenhum dado de usuario, clinica, paciente ou laudo e lido.
-- De supabase_migrations.schema_migrations so a coluna "version" e lida
-- (nunca "statements" nem "name").
--
-- O SQL Editor do Supabase mostra apenas o resultado do ULTIMO comando. Para
-- ver a tabela, destaque somente o bloco entre os marcadores
-- ">>> SELECIONE DAQUI" e "<<< ATE AQUI" e use "Run selected".
-- Saida: (check_id, verificacao, resultado, esperado, status)
-- status: OK | ATENCAO | FALHA | INFO
-- Runbook: docs/runbooks/iter-000-conferencia-producao.md
BEGIN TRANSACTION READ ONLY;
SET LOCAL statement_timeout = '15s';
SET LOCAL lock_timeout = '3s';

-- >>> SELECIONE DAQUI
WITH repo(version, nome) AS (
  VALUES
    ('20260531000000', 'full_schema_setup'),
    ('20260531000050', 'ai_usage_limits'),
    ('20260531000100', 'rls_policies_all_tables'),
    ('20260623000100', 'auth_rls_hardening'),
    ('20260623000200', 'schema_drift_completion'),
    ('20260624000100', 'security_advisor_fixes'),
    ('20260624211834', 'allow_admin_profile_role'),
    ('20260625051920', 'rls_performance_advisor_cleanup'),
    ('20260626010000', 'ai_quota_rpc_and_parse_laudo_hardening'),
    ('20260717114557', 'add_colaboradores_supabase_uid_index'),
    ('20260717114916', 'restrict_data_api_table_privileges'),
    ('20260718100000', 'tenancy_expand'),
    ('20260718100100', 'tenancy_backfill_default_clinic'),
    ('20260718110000', 'laudo_claim_finalize_refund'),
    ('20260718120000', 'laudo_upload_reservation'),
    ('20260823000000', 'perf_001_missing_indexes'),
    ('20260823000100', 'perf_002_rls_policy_optimization'),
    ('20260823000200', 'exam_result_items'),
    ('20260823000300', 'pdf_lifecycle_and_populate'),
    ('20260823234842', 'sprint0_security_forward_hardening'),
    ('20260824004343', 'distributed_rate_limit'),
    ('20260825000000', 'fix_service_insert_profile_policy'),
    ('20260825000100', 'fix_claim_events_ttl'),
    ('20260825000200', 'fix_missing_clinic_memberships'),
    ('20260825000300', 'fix_stuck_processing_laudos'),
    ('20260828000000', 'remediation_001_recreate_has_clinic_role'),
    ('20260829000000', 'remediation_002_missing_tenant_columns'),
    ('20260830000000', 'sprint0_tenancy_fks_rls_and_remediation'),
    ('20261104000000', 'safe_parse_date_stable'),
    ('20261118120000', 'security_audit_total_hardening'),
    ('20261119120000', 'pet_death_audit_workflow')
),
history_available AS (
  SELECT
    pg_catalog.to_regclass('supabase_migrations.schema_migrations') IS NOT NULL
      AND pg_catalog.has_table_privilege(
        pg_catalog.to_regclass('supabase_migrations.schema_migrations'), 'SELECT'
      ) IS TRUE AS ok
),
applied AS (
  -- Leitura dinamica protegida: se a tabela de historico nao existir, a
  -- consulta interna vira um SELECT vazio e nada falha.
  SELECT DISTINCT v::text AS version
  FROM history_available AS h
  CROSS JOIN LATERAL pg_catalog.unnest(
    pg_catalog.xpath(
      '//version/text()',
      pg_catalog.query_to_xml(
        CASE WHEN h.ok
          THEN 'SELECT version::text AS version FROM supabase_migrations.schema_migrations'
          ELSE 'SELECT NULL::text AS version WHERE false'
        END,
        false, false, ''
      )
    )
  ) AS v
),
p01 AS (
  SELECT 10 AS ordem, 'P-01.1'::text AS check_id,
    'tabela supabase_migrations.schema_migrations existe e e legivel'::text AS verificacao,
    h.ok::text AS resultado, 'true'::text AS esperado,
    CASE WHEN h.ok THEN 'OK' ELSE 'FALHA' END AS status
  FROM history_available AS h

  UNION ALL

  SELECT 11, 'P-01.2',
    'versoes do repositorio (31) registradas como aplicadas',
    (SELECT count(*) FROM repo AS r WHERE r.version IN (SELECT a.version FROM applied AS a))::text
      || ' de ' || (SELECT count(*) FROM repo)::text,
    '31 de 31',
    CASE WHEN (SELECT count(*) FROM repo AS r WHERE r.version NOT IN (SELECT a.version FROM applied AS a)) = 0
      THEN 'OK' ELSE 'FALHA' END

  UNION ALL

  SELECT 12, 'P-01.3',
    'faltante em producao: ' || r.version || '_' || r.nome,
    'nao aplicada',
    'aplicada',
    'FALHA'
  FROM repo AS r
  WHERE r.version NOT IN (SELECT a.version FROM applied AS a)

  UNION ALL

  SELECT 13, 'P-01.4',
    'versoes aplicadas em producao que nao existem no repositorio',
    (SELECT count(*) FROM applied AS a WHERE a.version NOT IN (SELECT r.version FROM repo AS r))::text
      || COALESCE(': ' || (
        SELECT pg_catalog.string_agg(a.version, ', ' ORDER BY a.version)
        FROM applied AS a
        WHERE a.version NOT IN (SELECT r.version FROM repo AS r)
      ), ''),
    '0',
    CASE WHEN EXISTS (SELECT 1 FROM applied AS a WHERE a.version NOT IN (SELECT r.version FROM repo AS r))
      THEN 'ATENCAO' ELSE 'OK' END

  UNION ALL

  SELECT 14, 'P-01.5',
    'ultima versao aplicada em producao',
    COALESCE((SELECT max(a.version) FROM applied AS a), 'nenhuma'),
    '20261119120000',
    CASE WHEN (SELECT max(a.version) FROM applied AS a) = '20261119120000'
      THEN 'OK' ELSE 'ATENCAO' END
),
p02 AS (
  -- Marcadores exclusivos de 20261118120000_security_audit_total_hardening.sql
  SELECT 20 AS ordem, 'P-02.1'::text AS check_id,
    'FORCE ROW LEVEL SECURITY em public.profiles (secao 1)'::text AS verificacao,
    COALESCE((
      SELECT c.relforcerowsecurity::text
      FROM pg_catalog.pg_class AS c
      WHERE c.oid = pg_catalog.to_regclass('public.profiles')
    ), 'tabela ausente') AS resultado,
    'true'::text AS esperado,
    CASE WHEN (
      SELECT c.relforcerowsecurity
      FROM pg_catalog.pg_class AS c
      WHERE c.oid = pg_catalog.to_regclass('public.profiles')
    ) IS TRUE THEN 'OK' ELSE 'FALHA' END AS status

  UNION ALL

  SELECT 21, 'P-02.2',
    'clinic_id NOT NULL nas 6 tabelas clinicas (tutores, pets, triagens, follow_ups, colaboradores, laudos_pdf)',
    count(*) FILTER (WHERE a.attnotnull)::text || ' de 6',
    '6 de 6',
    CASE WHEN count(*) FILTER (WHERE a.attnotnull) = 6 THEN 'OK' ELSE 'FALHA' END
  FROM pg_catalog.pg_attribute AS a
  WHERE a.attname = 'clinic_id'
    AND NOT a.attisdropped
    AND a.attrelid IN (
      SELECT pg_catalog.to_regclass(t)
      FROM pg_catalog.unnest(ARRAY[
        'public.tutores', 'public.pets', 'public.triagens',
        'public.follow_ups', 'public.colaboradores', 'public.laudos_pdf'
      ]) AS t
    )

  UNION ALL

  SELECT 22, 'P-02.3',
    'policy profiles_select_own presente e profiles_select_own_or_admin ausente',
    'select_own=' || EXISTS (
        SELECT 1 FROM pg_catalog.pg_policies
        WHERE schemaname = 'public' AND tablename = 'profiles'
          AND policyname = 'profiles_select_own'
      )::text
      || '; select_own_or_admin=' || EXISTS (
        SELECT 1 FROM pg_catalog.pg_policies
        WHERE schemaname = 'public' AND tablename = 'profiles'
          AND policyname = 'profiles_select_own_or_admin'
      )::text,
    'select_own=true; select_own_or_admin=false',
    CASE WHEN EXISTS (
        SELECT 1 FROM pg_catalog.pg_policies
        WHERE schemaname = 'public' AND tablename = 'profiles'
          AND policyname = 'profiles_select_own'
      ) AND NOT EXISTS (
        SELECT 1 FROM pg_catalog.pg_policies
        WHERE schemaname = 'public' AND tablename = 'profiles'
          AND policyname = 'profiles_select_own_or_admin'
      ) THEN 'OK' ELSE 'FALHA' END

  UNION ALL

  SELECT 23, 'P-02.4',
    'authenticated sem INSERT/UPDATE/DELETE em public.laudos_pdf (nem por coluna)',
    'insert=' || COALESCE(pg_catalog.has_any_column_privilege('authenticated', pg_catalog.to_regclass('public.laudos_pdf'), 'INSERT')::text, 'tabela ausente')
      || '; update=' || COALESCE(pg_catalog.has_any_column_privilege('authenticated', pg_catalog.to_regclass('public.laudos_pdf'), 'UPDATE')::text, 'tabela ausente')
      || '; delete=' || COALESCE(pg_catalog.has_table_privilege('authenticated', pg_catalog.to_regclass('public.laudos_pdf'), 'DELETE')::text, 'tabela ausente'),
    'insert=false; update=false; delete=false',
    CASE WHEN pg_catalog.has_any_column_privilege('authenticated', pg_catalog.to_regclass('public.laudos_pdf'), 'INSERT') IS FALSE
      AND pg_catalog.has_any_column_privilege('authenticated', pg_catalog.to_regclass('public.laudos_pdf'), 'UPDATE') IS FALSE
      AND pg_catalog.has_table_privilege('authenticated', pg_catalog.to_regclass('public.laudos_pdf'), 'DELETE') IS FALSE
      THEN 'OK' ELSE 'FALHA' END

  UNION ALL

  SELECT 24, 'P-02.5',
    'indice uq_laudos_pdf_storage_path, constraint chk_laudos_pdf_canonical_storage_path e indice uq_colaboradores_clinic_email_ci',
    'uq_storage_path=' || (pg_catalog.to_regclass('public.uq_laudos_pdf_storage_path') IS NOT NULL)::text
      || '; chk_canonical=' || EXISTS (
        SELECT 1 FROM pg_catalog.pg_constraint
        WHERE conrelid = pg_catalog.to_regclass('public.laudos_pdf')
          AND conname = 'chk_laudos_pdf_canonical_storage_path'
      )::text
      || '; uq_colab_email=' || (pg_catalog.to_regclass('public.uq_colaboradores_clinic_email_ci') IS NOT NULL)::text,
    'uq_storage_path=true; chk_canonical=true; uq_colab_email=true',
    CASE WHEN pg_catalog.to_regclass('public.uq_laudos_pdf_storage_path') IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM pg_catalog.pg_constraint
        WHERE conrelid = pg_catalog.to_regclass('public.laudos_pdf')
          AND conname = 'chk_laudos_pdf_canonical_storage_path'
      )
      AND pg_catalog.to_regclass('public.uq_colaboradores_clinic_email_ci') IS NOT NULL
      THEN 'OK' ELSE 'FALHA' END

  UNION ALL

  SELECT 25, 'P-02.6',
    'trigger trg_pets_prevent_direct_death_transition em public.pets e funcao private.prevent_direct_pet_death_transition()',
    'trigger=' || EXISTS (
        SELECT 1 FROM pg_catalog.pg_trigger
        WHERE tgrelid = pg_catalog.to_regclass('public.pets')
          AND tgname = 'trg_pets_prevent_direct_death_transition'
          AND NOT tgisinternal
      )::text
      || '; funcao=' || (pg_catalog.to_regprocedure('private.prevent_direct_pet_death_transition()') IS NOT NULL)::text,
    'trigger=true; funcao=true',
    CASE WHEN EXISTS (
        SELECT 1 FROM pg_catalog.pg_trigger
        WHERE tgrelid = pg_catalog.to_regclass('public.pets')
          AND tgname = 'trg_pets_prevent_direct_death_transition'
          AND NOT tgisinternal
      )
      AND pg_catalog.to_regprocedure('private.prevent_direct_pet_death_transition()') IS NOT NULL
      THEN 'OK' ELSE 'FALHA' END
),
p03 AS (
  -- Objetos de 20261119120000_pet_death_audit_workflow.sql
  SELECT 30 AS ordem, 'P-03.1'::text AS check_id,
    'tabela public.pet_death_events existe'::text AS verificacao,
    (pg_catalog.to_regclass('public.pet_death_events') IS NOT NULL)::text AS resultado,
    'true'::text AS esperado,
    CASE WHEN pg_catalog.to_regclass('public.pet_death_events') IS NOT NULL
      THEN 'OK' ELSE 'FALHA' END AS status

  UNION ALL

  SELECT 31, 'P-03.2',
    'RLS habilitada e forcada em public.pet_death_events',
    COALESCE((
      SELECT 'rls=' || c.relrowsecurity::text || '; force=' || c.relforcerowsecurity::text
      FROM pg_catalog.pg_class AS c
      WHERE c.oid = pg_catalog.to_regclass('public.pet_death_events')
    ), 'tabela ausente'),
    'rls=true; force=true',
    CASE WHEN (
      SELECT c.relrowsecurity AND c.relforcerowsecurity
      FROM pg_catalog.pg_class AS c
      WHERE c.oid = pg_catalog.to_regclass('public.pet_death_events')
    ) IS TRUE THEN 'OK' ELSE 'FALHA' END

  UNION ALL

  SELECT 32, 'P-03.3',
    'funcoes public.record_pet_death e private.record_pet_death (uuid, uuid, uuid, date, text, text)',
    'public=' || (pg_catalog.to_regprocedure('public.record_pet_death(uuid,uuid,uuid,date,text,text)') IS NOT NULL)::text
      || '; private=' || (pg_catalog.to_regprocedure('private.record_pet_death(uuid,uuid,uuid,date,text,text)') IS NOT NULL)::text,
    'public=true; private=true',
    CASE WHEN pg_catalog.to_regprocedure('public.record_pet_death(uuid,uuid,uuid,date,text,text)') IS NOT NULL
      AND pg_catalog.to_regprocedure('private.record_pet_death(uuid,uuid,uuid,date,text,text)') IS NOT NULL
      THEN 'OK' ELSE 'FALHA' END

  UNION ALL

  SELECT 33, 'P-03.4',
    'EXECUTE em public.record_pet_death: so service_role',
    'service_role=' || COALESCE(pg_catalog.has_function_privilege('service_role', pg_catalog.to_regprocedure('public.record_pet_death(uuid,uuid,uuid,date,text,text)'), 'EXECUTE')::text, 'funcao ausente')
      || '; authenticated=' || COALESCE(pg_catalog.has_function_privilege('authenticated', pg_catalog.to_regprocedure('public.record_pet_death(uuid,uuid,uuid,date,text,text)'), 'EXECUTE')::text, 'funcao ausente')
      || '; anon=' || COALESCE(pg_catalog.has_function_privilege('anon', pg_catalog.to_regprocedure('public.record_pet_death(uuid,uuid,uuid,date,text,text)'), 'EXECUTE')::text, 'funcao ausente'),
    'service_role=true; authenticated=false; anon=false',
    CASE WHEN pg_catalog.has_function_privilege('service_role', pg_catalog.to_regprocedure('public.record_pet_death(uuid,uuid,uuid,date,text,text)'), 'EXECUTE') IS TRUE
      AND pg_catalog.has_function_privilege('authenticated', pg_catalog.to_regprocedure('public.record_pet_death(uuid,uuid,uuid,date,text,text)'), 'EXECUTE') IS FALSE
      AND pg_catalog.has_function_privilege('anon', pg_catalog.to_regprocedure('public.record_pet_death(uuid,uuid,uuid,date,text,text)'), 'EXECUTE') IS FALSE
      THEN 'OK' ELSE 'FALHA' END

  UNION ALL

  SELECT 34, 'P-03.5',
    'trigger trg_pet_death_events_append_only e policy pet_death_events_select_active_member',
    'trigger=' || EXISTS (
        SELECT 1 FROM pg_catalog.pg_trigger
        WHERE tgrelid = pg_catalog.to_regclass('public.pet_death_events')
          AND tgname = 'trg_pet_death_events_append_only'
          AND NOT tgisinternal
      )::text
      || '; policy=' || EXISTS (
        SELECT 1 FROM pg_catalog.pg_policies
        WHERE schemaname = 'public' AND tablename = 'pet_death_events'
          AND policyname = 'pet_death_events_select_active_member'
      )::text,
    'trigger=true; policy=true',
    CASE WHEN EXISTS (
        SELECT 1 FROM pg_catalog.pg_trigger
        WHERE tgrelid = pg_catalog.to_regclass('public.pet_death_events')
          AND tgname = 'trg_pet_death_events_append_only'
          AND NOT tgisinternal
      )
      AND EXISTS (
        SELECT 1 FROM pg_catalog.pg_policies
        WHERE schemaname = 'public' AND tablename = 'pet_death_events'
          AND policyname = 'pet_death_events_select_active_member'
      )
      THEN 'OK' ELSE 'FALHA' END

  UNION ALL

  SELECT 35, 'P-03.6',
    'authenticated so le public.pet_death_events (sem INSERT)',
    'select=' || COALESCE(pg_catalog.has_table_privilege('authenticated', pg_catalog.to_regclass('public.pet_death_events'), 'SELECT')::text, 'tabela ausente')
      || '; insert=' || COALESCE(pg_catalog.has_any_column_privilege('authenticated', pg_catalog.to_regclass('public.pet_death_events'), 'INSERT')::text, 'tabela ausente'),
    'select=true; insert=false',
    CASE WHEN pg_catalog.has_table_privilege('authenticated', pg_catalog.to_regclass('public.pet_death_events'), 'SELECT') IS TRUE
      AND pg_catalog.has_any_column_privilege('authenticated', pg_catalog.to_regclass('public.pet_death_events'), 'INSERT') IS FALSE
      THEN 'OK' ELSE 'FALHA' END
)
SELECT check_id, verificacao, resultado, esperado, status
FROM (
  SELECT * FROM p01
  UNION ALL
  SELECT * FROM p02
  UNION ALL
  SELECT * FROM p03
) AS resultados
ORDER BY ordem, verificacao;
-- <<< ATE AQUI

ROLLBACK;
