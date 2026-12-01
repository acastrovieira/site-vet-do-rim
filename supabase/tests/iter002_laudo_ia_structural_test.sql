-- ITER-002 (Sprint 2, AC17) — pgTAP ESTRUTURAL das funcoes e objetos novos.
--
-- Complementa supabase/tests/laudo_ia_flow_behavior_test.sql (comportamento).
-- Aqui so catalogo: SECURITY DEFINER + dono postgres + search_path vazio,
-- EXECUTE so para service_role nas RPCs expostas, helpers internos sem EXECUTE
-- para nenhum papel de API, wrappers public SECURITY INVOKER, CHECK de status e
-- tabela privada de idempotencia fechada. Nada persiste.

BEGIN;
SELECT plan(13);

-- 1. Funcoes private novas/alteradas: SECURITY DEFINER, dono postgres,
--    search_path vazio.
SELECT is(
  (
    SELECT count(*)
    FROM pg_proc AS p
    JOIN pg_namespace AS n ON n.oid = p.pronamespace
    WHERE n.nspname = 'private'
      AND p.proname IN (
        'claim_laudo_ia',
        'refund_laudo_ia',
        'finalize_laudo_ia',
        'release_laudo_ia_reservation',
        'recover_expired_laudo_claims',
        'clinical_actor_role',
        'confirm_laudo_ia_review',
        'save_local_laudo_result',
        'create_manual_lab_exam',
        'reject_laudo_ia_review'
      )
      AND p.prosecdef
      AND pg_get_userbyid(p.proowner) = 'postgres'
      AND coalesce(array_to_string(p.proconfig, ','), '') IN (
        'search_path=',
        'search_path=""',
        'search_path='''''
      )
  ),
  10::bigint,
  'ITER-002 private functions are postgres-owned SECURITY DEFINER with empty search_path'
);

-- 2. Nenhuma das funcoes ITER-002 (private e public) concede EXECUTE a PUBLIC.
SELECT is(
  (
    SELECT count(*)
    FROM pg_proc AS p
    JOIN pg_namespace AS n ON n.oid = p.pronamespace
    CROSS JOIN LATERAL aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) AS a
    WHERE n.nspname IN ('private', 'public')
      AND p.proname IN (
        'claim_laudo_ia',
        'refund_laudo_ia',
        'finalize_laudo_ia',
        'release_laudo_ia_reservation',
        'recover_expired_laudo_claims',
        'clinical_actor_role',
        'confirm_laudo_ia_review',
        'save_local_laudo_result',
        'create_manual_lab_exam',
        'reject_laudo_ia_review',
        'validate_reviewed_laudo_result'
      )
      AND a.grantee = 0
      AND a.privilege_type = 'EXECUTE'
  ),
  0::bigint,
  'ITER-002 functions grant no EXECUTE to PUBLIC'
);

-- 3. anon e authenticated nao executam nenhuma delas.
SELECT is(
  (
    SELECT count(*)
    FROM pg_proc AS p
    JOIN pg_namespace AS n ON n.oid = p.pronamespace
    CROSS JOIN (VALUES ('anon'), ('authenticated')) AS r(role_name)
    WHERE n.nspname IN ('private', 'public')
      AND p.proname IN (
        'claim_laudo_ia',
        'refund_laudo_ia',
        'finalize_laudo_ia',
        'release_laudo_ia_reservation',
        'recover_expired_laudo_claims',
        'clinical_actor_role',
        'confirm_laudo_ia_review',
        'save_local_laudo_result',
        'create_manual_lab_exam',
        'reject_laudo_ia_review',
        'validate_reviewed_laudo_result'
      )
      AND has_function_privilege(r.role_name, p.oid, 'EXECUTE')
  ),
  0::bigint,
  'ITER-002 functions are not executable by anon or authenticated'
);

-- 4. service_role executa as RPCs expostas (private e wrapper public).
SELECT is(
  (
    SELECT count(*)
    FROM pg_proc AS p
    JOIN pg_namespace AS n ON n.oid = p.pronamespace
    WHERE n.nspname IN ('private', 'public')
      AND p.proname IN (
        'claim_laudo_ia',
        'refund_laudo_ia',
        'finalize_laudo_ia',
        'recover_expired_laudo_claims',
        'confirm_laudo_ia_review',
        'save_local_laudo_result',
        'create_manual_lab_exam',
        'reject_laudo_ia_review'
      )
      AND has_function_privilege('service_role', p.oid, 'EXECUTE')
  ),
  16::bigint,
  'service_role executes the 8 ITER-002 RPCs in private and public'
);

-- 5. Helpers internos nao sao executaveis nem por service_role.
SELECT is(
  (
    SELECT count(*)
    FROM pg_proc AS p
    JOIN pg_namespace AS n ON n.oid = p.pronamespace
    WHERE n.nspname = 'private'
      AND p.proname IN ('release_laudo_ia_reservation', 'clinical_actor_role', 'validate_reviewed_laudo_result')
      AND has_function_privilege('service_role', p.oid, 'EXECUTE')
  ),
  0::bigint,
  'internal helpers are not executable by service_role'
);

-- 6. Wrappers public sao SECURITY INVOKER, dono postgres, search_path vazio.
SELECT is(
  (
    SELECT count(*)
    FROM pg_proc AS p
    JOIN pg_namespace AS n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname IN (
        'recover_expired_laudo_claims',
        'confirm_laudo_ia_review',
        'save_local_laudo_result',
        'create_manual_lab_exam',
        'reject_laudo_ia_review'
      )
      AND NOT p.prosecdef
      AND pg_get_userbyid(p.proowner) = 'postgres'
      AND coalesce(array_to_string(p.proconfig, ','), '') IN (
        'search_path=',
        'search_path=""',
        'search_path='''''
      )
  ),
  5::bigint,
  'ITER-002 public wrappers are SECURITY INVOKER with empty search_path'
);

-- 7. Reaper tem uma unica assinatura (a antiga sem argumento foi substituida).
SELECT is(
  (
    SELECT count(*)
    FROM pg_proc AS p
    JOIN pg_namespace AS n ON n.oid = p.pronamespace
    WHERE n.nspname IN ('private', 'public')
      AND p.proname = 'recover_expired_laudo_claims'
      AND pg_get_function_identity_arguments(p.oid) = 'p_limit integer'
  ),
  2::bigint,
  'recover_expired_laudo_claims exists only as (p_limit integer) in private and public'
);

-- 8. CHECK de status aceita aguardando_revisao e mantem os valores legados.
SELECT ok(
  (
    SELECT pg_get_constraintdef(oid) LIKE '%''aguardando_revisao''%'
      AND pg_get_constraintdef(oid) LIKE '%''pendente''%'
      AND pg_get_constraintdef(oid) LIKE '%''processando''%'
      AND pg_get_constraintdef(oid) LIKE '%''concluido''%'
      AND pg_get_constraintdef(oid) LIKE '%''erro''%'
      AND pg_get_constraintdef(oid) LIKE '%''abandonado''%'
    FROM pg_constraint
    WHERE conname = 'laudos_pdf_status_check'
      AND conrelid = 'public.laudos_pdf'::regclass
  ),
  'laudos_pdf status CHECK adds aguardando_revisao and keeps legacy values'
);

-- 9. Tabela de idempotencia privada, com RLS e sem grants a papeis de API.
SELECT ok(
  (
    SELECT c.relrowsecurity
      AND c.relforcerowsecurity
      AND NOT has_table_privilege('anon', c.oid, 'SELECT')
      AND NOT has_table_privilege('authenticated', c.oid, 'SELECT')
      AND NOT has_table_privilege('service_role', c.oid, 'SELECT')
      AND NOT has_table_privilege('service_role', c.oid, 'INSERT')
    FROM pg_class AS c
    WHERE c.oid = 'private.lab_result_submissions'::regclass
  ),
  'private.lab_result_submissions is closed to API roles and has FORCE RLS'
);

-- 10. Perfis nascem com fim de ciclo (default) e nenhum perfil fica nulo
--     depois do backfill (num replay fresco nao ha perfis: 0).
SELECT ok(
  (
    SELECT pg_get_expr(d.adbin, d.adrelid) LIKE '%now()%30 days%'
    FROM pg_attrdef AS d
    JOIN pg_attribute AS a
      ON a.attrelid = d.adrelid AND a.attnum = d.adnum
    WHERE d.adrelid = 'public.profiles'::regclass
      AND a.attname = 'ai_quota_reset_date'
  )
    AND NOT EXISTS (SELECT 1 FROM public.profiles WHERE ai_quota_reset_date IS NULL),
  'profiles.ai_quota_reset_date defaults to now() + 30 days and has no NULLs'
);

-- 11. Eventos de claim nao tem coluna de texto livre: o conjunto de colunas e
--     fixo (AC17). Falha se alguem acrescentar coluna sem revisar privacidade.
SELECT is(
  (
    SELECT string_agg(a.attname, ',' ORDER BY a.attname)
    FROM pg_attribute AS a
    WHERE a.attrelid = 'private.laudo_ia_claim_events'::regclass
      AND a.attnum > 0
      AND NOT a.attisdropped
  ),
  'attempt_count,claim_id,created_at,error_code,event_code,failure_sqlstate,id',
  'AC17: laudo_ia_claim_events has only enumerated/code columns (no free text)'
);

-- 12. validate_reviewed_laudo_result e INVOKER (nao acessa tabela) e search_path vazio.
SELECT ok(
  (
    SELECT NOT p.prosecdef
      AND coalesce(array_to_string(p.proconfig, ','), '') IN ('search_path=', 'search_path=""', 'search_path=''''')
    FROM pg_proc AS p
    WHERE p.oid = 'private.validate_reviewed_laudo_result(jsonb, jsonb)'::regprocedure
  ),
  'validate_reviewed_laudo_result is SECURITY INVOKER with empty search_path'
);

-- 13. Numero do ciclo de cota existe no perfil (NOT NULL, default 0) e no claim.
SELECT ok(
  (
    SELECT a.attnotnull AND pg_get_expr(d.adbin, d.adrelid) = '0'
    FROM pg_attribute AS a
    JOIN pg_attrdef AS d ON d.adrelid = a.attrelid AND d.adnum = a.attnum
    WHERE a.attrelid = 'public.profiles'::regclass AND a.attname = 'ai_quota_cycle_seq'
  )
    AND EXISTS (
      SELECT 1 FROM pg_attribute
      WHERE attrelid = 'private.laudo_ia_claims'::regclass AND attname = 'quota_cycle_seq' AND NOT attisdropped
    ),
  'B1/B2: ai_quota_cycle_seq (profiles) and quota_cycle_seq (claims) exist'
);

SELECT * FROM finish();
ROLLBACK;
