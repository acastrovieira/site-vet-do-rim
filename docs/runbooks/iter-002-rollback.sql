-- ITER-002 — SQL de ROLLBACK de banco (anexo de docs/runbooks/iter-002-aplicacao-producao.md, seção 4).
--
-- USO SOMENTE EM INCIDENTE e com confirmação explícita do dono. Prefira
-- forward-fix. Antes de rodar:
--   1. Volte a Edge Function parse-laudo e o app para as versões anteriores à ITER-002.
--   2. Resolva no app (confirmar ou rejeitar) todo laudo em 'aguardando_revisao':
--      a versão antiga do claim não sabe sair desse estado. A guarda abaixo aborta se houver algum.
--   3. Aplique este arquivo como MIGRATION NOVA (copie para
--      supabase/migrations/<timestamp>_iter002_rollback.sql, registre no manifesto,
--      revise e aplique pelo fluxo normal). Não rode solto no SQL Editor.
--
-- O que este SQL faz: restaura, copiando sem alteração das migrations
-- vigentes antes da ITER-002, private.refund_laudo_ia e private.claim_laudo_ia
-- (20261118120000), private.finalize_laudo_ia (20260718110000) e
-- private/public.recover_expired_laudo_claims() (20260830000000); remove as
-- funções novas da ITER-002.
--
-- O que NÃO é revertido (por desenho):
--   * backfill de profiles.ai_quota_reset_date (voltar a NULL reintroduz o P0-5);
--   * default de ai_quota_reset_date, colunas novas (reviewed_at, reviewed_by,
--     resultado_ia_original, ai_quota_cycle_seq, quota_cycle_*), CHECKs ampliadas
--     e a tabela private.lab_result_submissions: ficam, são inofensivas para o
--     código antigo, e remover coluna/tabela exige aprovação do dono;
--   * efeitos já gravados: cotas devolvidas pelo reaper/refund, laudos que o
--     reaper devolveu a 'erro', laudos revisados (resultado_ia com 'unidades').

BEGIN;

DO $guard$
BEGIN
  IF EXISTS (SELECT 1 FROM public.laudos_pdf WHERE status = 'aguardando_revisao') THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001',
      MESSAGE = 'iter002_rollback_blocked_laudos_aguardando_revisao';
  END IF;
END;
$guard$;

-- Funções novas da ITER-002 (wrappers primeiro).
DROP FUNCTION IF EXISTS public.reject_laudo_ia_review(uuid, uuid, uuid);
DROP FUNCTION IF EXISTS private.reject_laudo_ia_review(uuid, uuid, uuid);
DROP FUNCTION IF EXISTS public.confirm_laudo_ia_review(uuid, uuid, uuid, jsonb, jsonb);
DROP FUNCTION IF EXISTS private.confirm_laudo_ia_review(uuid, uuid, uuid, jsonb, jsonb);
DROP FUNCTION IF EXISTS private.validate_reviewed_laudo_result(jsonb, jsonb);
DROP FUNCTION IF EXISTS public.save_local_laudo_result(uuid, uuid, uuid, uuid, jsonb);
DROP FUNCTION IF EXISTS private.save_local_laudo_result(uuid, uuid, uuid, uuid, jsonb);
DROP FUNCTION IF EXISTS public.create_manual_lab_exam(uuid, uuid, uuid, uuid, jsonb, text);
DROP FUNCTION IF EXISTS private.create_manual_lab_exam(uuid, uuid, uuid, uuid, jsonb, text);
DROP FUNCTION IF EXISTS public.recover_expired_laudo_claims(integer);
DROP FUNCTION IF EXISTS private.recover_expired_laudo_claims(integer);

-- ===== Copiado de 20261118120000_security_audit_total_hardening.sql:753-970 =====
CREATE OR REPLACE FUNCTION private.refund_laudo_ia(
  p_clinic_id uuid,
  p_actor_user_id uuid,
  p_laudo_id uuid,
  p_claim_id uuid,
  p_claim_token uuid,
  p_idempotency_key uuid,
  p_retryable boolean,
  p_error_code text
)
RETURNS TABLE (
  disposition text,
  quota_used integer,
  quota_limit integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_claim record;
  v_quota_used integer;
  v_quota_limit integer;
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_request_role text := COALESCE(
    NULLIF(pg_catalog.current_setting('request.jwt.claim.role', true), ''),
    (SELECT auth.jwt() ->> 'role'),
    ''
  );
BEGIN
  IF v_request_role <> 'service_role'
     AND SESSION_USER NOT IN ('postgres', 'supabase_admin') THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'service_role_required';
  END IF;

  IF p_clinic_id IS NULL
    OR p_actor_user_id IS NULL
    OR p_laudo_id IS NULL
    OR p_claim_id IS NULL
    OR p_idempotency_key IS NULL
    OR p_retryable IS NULL
    OR p_error_code IS NULL
    OR p_error_code NOT IN (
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
      'attempts_exhausted'
    ) THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_request';
  END IF;

  SELECT c.*
  INTO v_claim
  FROM private.laudo_ia_claims AS c
  WHERE c.id = p_claim_id
    AND c.clinic_id = p_clinic_id
    AND c.actor_user_id = p_actor_user_id
    AND c.laudo_id = p_laudo_id
    AND c.idempotency_key = p_idempotency_key
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'claim_not_found';
  END IF;

  IF v_claim.state = 'terminal_error' AND v_claim.quota_state = 'refunded' THEN
    SELECT p.ai_quota_used, p.ai_quota_limit
    INTO v_quota_used, v_quota_limit
    FROM public.profiles AS p
    WHERE p.id = p_actor_user_id;

    RETURN QUERY
    SELECT 'already_refunded'::text, v_quota_used, v_quota_limit;
    RETURN;
  END IF;

  IF v_claim.state = 'completed' OR v_claim.quota_state = 'consumed' THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'completed_claim_cannot_be_refunded';
  END IF;

  IF p_claim_token IS NULL THEN
    IF v_claim.lease_expires_at IS NULL OR v_claim.lease_expires_at > v_now THEN
      RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'claim_token_required';
    END IF;
  ELSIF v_claim.claim_token <> p_claim_token THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'claim_not_found';
  END IF;

  PERFORM 1
  FROM public.laudos_pdf AS l
  WHERE l.id = p_laudo_id
    AND l.clinic_id = p_clinic_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'laudo_not_found';
  END IF;

  IF v_claim.state NOT IN ('processing', 'retryable_error')
    OR v_claim.quota_state <> 'reserved' THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'invalid_claim_state';
  END IF;

  IF v_claim.state = 'retryable_error'
    AND p_retryable
    AND v_claim.attempt_count < 3
    AND v_claim.error_code = p_error_code THEN
    SELECT p.ai_quota_used, p.ai_quota_limit
    INTO v_quota_used, v_quota_limit
    FROM public.profiles AS p
    WHERE p.id = p_actor_user_id;

    RETURN QUERY
    SELECT 'already_retryable'::text, v_quota_used, v_quota_limit;
    RETURN;
  END IF;

  IF p_retryable AND v_claim.attempt_count < 3 THEN
    UPDATE private.laudo_ia_claims AS c
    SET
      state = 'retryable_error',
      lease_expires_at = v_now,
      error_code = p_error_code,
      updated_at = v_now
    WHERE c.id = p_claim_id;

    UPDATE public.laudos_pdf AS l
    SET
      status = 'erro',
      erro_ia = p_error_code
    WHERE l.id = p_laudo_id
      AND l.clinic_id = p_clinic_id;

    INSERT INTO private.laudo_ia_claim_events (
      claim_id,
      event_code,
      attempt_count,
      error_code
    )
    VALUES (
      p_claim_id,
      'retryable_error',
      v_claim.attempt_count,
      p_error_code
    );

    SELECT p.ai_quota_used, p.ai_quota_limit
    INTO v_quota_used, v_quota_limit
    FROM public.profiles AS p
    WHERE p.id = p_actor_user_id;

    RETURN QUERY
    SELECT 'retryable_reserved'::text, v_quota_used, v_quota_limit;
    RETURN;
  END IF;

  UPDATE public.profiles AS p
  SET ai_quota_used = p.ai_quota_used - 1
  WHERE p.id = p_actor_user_id
    AND p.ai_quota_used IS NOT NULL
    AND p.ai_quota_limit IS NOT NULL
    AND p.ai_quota_used > 0
  RETURNING p.ai_quota_used, p.ai_quota_limit
  INTO v_quota_used, v_quota_limit;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'quota_state_inconsistent';
  END IF;

  UPDATE private.laudo_ia_claims AS c
  SET
    state = 'terminal_error',
    quota_state = 'refunded',
    lease_expires_at = NULL,
    error_code = p_error_code,
    updated_at = v_now
  WHERE c.id = p_claim_id;

  UPDATE public.laudos_pdf AS l
  SET
    status = 'erro',
    erro_ia = p_error_code
  WHERE l.id = p_laudo_id
    AND l.clinic_id = p_clinic_id;

  INSERT INTO private.laudo_ia_claim_events (
    claim_id,
    event_code,
    attempt_count,
    error_code
  )
  VALUES (
    p_claim_id,
    'refunded',
    v_claim.attempt_count,
    p_error_code
  );

  RETURN QUERY
  SELECT 'refunded'::text, v_quota_used, v_quota_limit;
END;
$function$;

ALTER FUNCTION private.refund_laudo_ia(uuid, uuid, uuid, uuid, uuid, uuid, boolean, text)
  OWNER TO postgres;
REVOKE ALL ON FUNCTION private.refund_laudo_ia(uuid, uuid, uuid, uuid, uuid, uuid, boolean, text)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.refund_laudo_ia(uuid, uuid, uuid, uuid, uuid, uuid, boolean, text)
  TO service_role;


-- ===== Copiado de 20261118120000_security_audit_total_hardening.sql:971-1434 =====
CREATE OR REPLACE FUNCTION private.claim_laudo_ia(
  p_clinic_id uuid,
  p_actor_user_id uuid,
  p_laudo_id uuid,
  p_idempotency_key uuid
)
RETURNS TABLE (
  claim_id uuid,
  claim_token uuid,
  disposition text,
  attempt_count smallint,
  lease_expires_at timestamptz,
  storage_bucket text,
  storage_path text,
  quota_used integer,
  quota_limit integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_claim record;
  v_laudo record;
  v_expected_path text;
  v_quota_used integer;
  v_quota_limit integer;
  v_quota_reset_date timestamptz;
  v_new_token uuid;
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_lease_interval interval := interval '90 seconds';
  v_request_role text := COALESCE(
    NULLIF(pg_catalog.current_setting('request.jwt.claim.role', true), ''),
    (SELECT auth.jwt() ->> 'role'),
    ''
  );
BEGIN
  IF v_request_role <> 'service_role' THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'service_role_required';
  END IF;

  IF p_clinic_id IS NULL
    OR p_actor_user_id IS NULL
    OR p_laudo_id IS NULL
    OR p_idempotency_key IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_request';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.clinics AS c
    JOIN public.clinic_memberships AS m
      ON m.clinic_id = c.id
    WHERE c.id = p_clinic_id
      AND c.status = 'active'
      AND m.user_id = p_actor_user_id
      AND m.status = 'active'
      AND m.role IN ('vet', 'clinic_admin')
  ) THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'laudo_not_found';
  END IF;

  SELECT c.*
  INTO v_claim
  FROM private.laudo_ia_claims AS c
  WHERE c.clinic_id = p_clinic_id
    AND c.actor_user_id = p_actor_user_id
    AND c.idempotency_key = p_idempotency_key
  FOR UPDATE;

  IF FOUND THEN
    IF v_claim.laudo_id <> p_laudo_id THEN
      RAISE EXCEPTION USING ERRCODE = '23505', MESSAGE = 'idempotency_conflict';
    END IF;

    SELECT
      l.id,
      l.status,
      l.storage_path
    INTO v_laudo
    FROM public.laudos_pdf AS l
    JOIN public.pets AS p
      ON p.id = l.pet_id
     AND p.clinic_id = l.clinic_id
    WHERE l.id = v_claim.laudo_id
      AND l.clinic_id = v_claim.clinic_id
    FOR UPDATE OF l;

    IF NOT FOUND THEN
      RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'laudo_not_found';
    END IF;

    v_expected_path := pg_catalog.format(
      'clinics/%s/laudos/%s/original.pdf',
      v_claim.clinic_id,
      v_claim.laudo_id
    );

    IF v_laudo.storage_path IS DISTINCT FROM v_expected_path THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'path_mismatch';
    END IF;

    SELECT
      p.ai_quota_used,
      p.ai_quota_limit,
      p.ai_quota_reset_date
    INTO
      v_quota_used,
      v_quota_limit,
      v_quota_reset_date
    FROM public.profiles AS p
    WHERE p.id = p_actor_user_id
    FOR UPDATE;

    IF NOT FOUND OR v_quota_used IS NULL OR v_quota_limit IS NULL THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'quota_not_configured';
    END IF;

    IF v_claim.state = 'completed' AND v_claim.quota_state = 'consumed' THEN
      RETURN QUERY
      SELECT
        v_claim.id,
        NULL::uuid,
        'already_completed'::text,
        v_claim.attempt_count,
        v_claim.lease_expires_at,
        'laudos'::text,
        v_laudo.storage_path,
        v_quota_used,
        v_quota_limit;
      RETURN;
    END IF;

    IF v_claim.state = 'terminal_error' AND v_claim.quota_state = 'refunded' THEN
      RETURN QUERY
      SELECT
        v_claim.id,
        NULL::uuid,
        'terminal'::text,
        v_claim.attempt_count,
        v_claim.lease_expires_at,
        NULL::text,
        NULL::text,
        v_quota_used,
        v_quota_limit;
      RETURN;
    END IF;

    IF v_claim.state = 'processing' AND v_claim.lease_expires_at > v_now THEN
      RETURN QUERY
      SELECT
        v_claim.id,
        NULL::uuid,
        'processing'::text,
        v_claim.attempt_count,
        v_claim.lease_expires_at,
        NULL::text,
        NULL::text,
        v_quota_used,
        v_quota_limit;
      RETURN;
    END IF;

    IF v_claim.state NOT IN ('processing', 'retryable_error')
      OR v_claim.quota_state <> 'reserved' THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'invalid_claim_state';
    END IF;

    IF v_claim.attempt_count >= 3 THEN
      UPDATE public.profiles AS p
      SET ai_quota_used = p.ai_quota_used - 1
      WHERE p.id = p_actor_user_id
        AND p.ai_quota_used > 0
      RETURNING p.ai_quota_used, p.ai_quota_limit
      INTO v_quota_used, v_quota_limit;

      IF NOT FOUND THEN
        RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'quota_state_inconsistent';
      END IF;

      UPDATE private.laudo_ia_claims AS c
      SET
        state = 'terminal_error',
        quota_state = 'refunded',
        lease_expires_at = NULL,
        error_code = 'attempts_exhausted',
        updated_at = v_now
      WHERE c.id = v_claim.id;

      UPDATE public.laudos_pdf AS l
      SET
        status = 'erro',
        erro_ia = 'attempts_exhausted'
      WHERE l.id = v_claim.laudo_id
        AND l.clinic_id = v_claim.clinic_id;

      INSERT INTO private.laudo_ia_claim_events (
        claim_id,
        event_code,
        attempt_count,
        error_code
      )
      VALUES (
        v_claim.id,
        'attempts_exhausted',
        v_claim.attempt_count,
        'attempts_exhausted'
      );

      RETURN QUERY
      SELECT
        v_claim.id,
        NULL::uuid,
        'attempts_exhausted'::text,
        v_claim.attempt_count,
        NULL::timestamptz,
        NULL::text,
        NULL::text,
        v_quota_used,
        v_quota_limit;
      RETURN;
    END IF;

    v_new_token := pg_catalog.gen_random_uuid();

    UPDATE private.laudo_ia_claims AS c
    SET
      claim_token = v_new_token,
      state = 'processing',
      attempt_count = c.attempt_count + 1,
      lease_expires_at = v_now + v_lease_interval,
      error_code = NULL,
      updated_at = v_now
    WHERE c.id = v_claim.id
    RETURNING c.* INTO v_claim;

    UPDATE public.laudos_pdf AS l
    SET
      status = 'processando',
      erro_ia = NULL
    WHERE l.id = v_claim.laudo_id
      AND l.clinic_id = v_claim.clinic_id;

    INSERT INTO private.laudo_ia_claim_events (
      claim_id,
      event_code,
      attempt_count
    )
    VALUES (
      v_claim.id,
      'reclaimed',
      v_claim.attempt_count
    );

    RETURN QUERY
    SELECT
      v_claim.id,
      v_claim.claim_token,
      'reclaimed'::text,
      v_claim.attempt_count,
      v_claim.lease_expires_at,
      'laudos'::text,
      v_laudo.storage_path,
      v_quota_used,
      v_quota_limit;
    RETURN;
  END IF;

  SELECT
    l.id,
    l.status,
    l.storage_path
  INTO v_laudo
  FROM public.laudos_pdf AS l
  JOIN public.pets AS p
    ON p.id = l.pet_id
   AND p.clinic_id = l.clinic_id
  WHERE l.id = p_laudo_id
    AND l.clinic_id = p_clinic_id
  FOR UPDATE OF l;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'laudo_not_found';
  END IF;

  v_expected_path := pg_catalog.format(
    'clinics/%s/laudos/%s/original.pdf',
    p_clinic_id,
    p_laudo_id
  );

  IF v_laudo.storage_path IS DISTINCT FROM v_expected_path THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'path_mismatch';
  END IF;

  IF v_laudo.status = 'processando' THEN
    SELECT c.*
    INTO v_claim
    FROM private.laudo_ia_claims AS c
    WHERE c.clinic_id = p_clinic_id
      AND c.actor_user_id = p_actor_user_id
      AND c.laudo_id = p_laudo_id
      AND c.idempotency_key = p_idempotency_key;

    IF FOUND AND v_claim.state = 'processing' THEN
      SELECT p.ai_quota_used, p.ai_quota_limit
      INTO v_quota_used, v_quota_limit
      FROM public.profiles AS p
      WHERE p.id = p_actor_user_id;

      RETURN QUERY
      SELECT
        v_claim.id,
        NULL::uuid,
        'processing'::text,
        v_claim.attempt_count,
        v_claim.lease_expires_at,
        NULL::text,
        NULL::text,
        v_quota_used,
        v_quota_limit;
      RETURN;
    END IF;

    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'already_processing';
  END IF;

  IF v_laudo.status = 'concluido' THEN
    SELECT p.ai_quota_used, p.ai_quota_limit
    INTO v_quota_used, v_quota_limit
    FROM public.profiles AS p
    WHERE p.id = p_actor_user_id;

    RETURN QUERY
    SELECT
      NULL::uuid,
      NULL::uuid,
      'already_completed'::text,
      0::smallint,
      NULL::timestamptz,
      'laudos'::text,
      v_laudo.storage_path,
      v_quota_used,
      v_quota_limit;
    RETURN;
  END IF;

  IF v_laudo.status NOT IN ('pendente', 'erro') THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'already_processing';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM private.laudo_ia_claims AS c
    WHERE c.laudo_id = p_laudo_id
      AND c.state IN ('processing', 'retryable_error')
      AND c.quota_state = 'reserved'
  ) THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'already_processing';
  END IF;

  SELECT
    p.ai_quota_used,
    p.ai_quota_limit,
    p.ai_quota_reset_date
  INTO
    v_quota_used,
    v_quota_limit,
    v_quota_reset_date
  FROM public.profiles AS p
  WHERE p.id = p_actor_user_id
  FOR UPDATE;

  IF NOT FOUND OR v_quota_used IS NULL OR v_quota_limit IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'quota_not_configured';
  END IF;

  IF v_quota_reset_date IS NOT NULL AND v_quota_reset_date <= v_now THEN
    UPDATE public.profiles AS p
    SET
      ai_quota_used = 0,
      ai_quota_reset_date = v_now + interval '30 days'
    WHERE p.id = p_actor_user_id
    RETURNING p.ai_quota_used, p.ai_quota_limit, p.ai_quota_reset_date
    INTO v_quota_used, v_quota_limit, v_quota_reset_date;
  END IF;

  IF v_quota_used >= v_quota_limit THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'quota_exhausted';
  END IF;

  UPDATE public.profiles AS p
  SET ai_quota_used = p.ai_quota_used + 1
  WHERE p.id = p_actor_user_id
    AND p.ai_quota_used < p.ai_quota_limit
  RETURNING p.ai_quota_used, p.ai_quota_limit
  INTO v_quota_used, v_quota_limit;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'quota_exhausted';
  END IF;

  INSERT INTO private.laudo_ia_claims (
    clinic_id,
    laudo_id,
    actor_user_id,
    idempotency_key,
    state,
    quota_state,
    attempt_count,
    lease_expires_at
  )
  VALUES (
    p_clinic_id,
    p_laudo_id,
    p_actor_user_id,
    p_idempotency_key,
    'processing',
    'reserved',
    1,
    v_now + v_lease_interval
  )
  RETURNING * INTO v_claim;

  UPDATE public.laudos_pdf AS l
  SET
    status = 'processando',
    erro_ia = NULL
  WHERE l.id = p_laudo_id
    AND l.clinic_id = p_clinic_id;

  INSERT INTO private.laudo_ia_claim_events (
    claim_id,
    event_code,
    attempt_count
  )
  VALUES (
    v_claim.id,
    'claimed',
    v_claim.attempt_count
  );

  RETURN QUERY
  SELECT
    v_claim.id,
    v_claim.claim_token,
    'claimed'::text,
    v_claim.attempt_count,
    v_claim.lease_expires_at,
    'laudos'::text,
    v_laudo.storage_path,
    v_quota_used,
    v_quota_limit;
EXCEPTION
  WHEN unique_violation THEN
    RAISE EXCEPTION USING ERRCODE = '23505', MESSAGE = 'claim_conflict';
END;
$function$;

ALTER FUNCTION private.claim_laudo_ia(uuid, uuid, uuid, uuid) OWNER TO postgres;
REVOKE ALL ON FUNCTION private.claim_laudo_ia(uuid, uuid, uuid, uuid)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.claim_laudo_ia(uuid, uuid, uuid, uuid)
  TO service_role;

-- ===== Copiado de 20260718110000_laudo_claim_finalize_refund.sql:671-846 =====
CREATE OR REPLACE FUNCTION private.finalize_laudo_ia(
  p_clinic_id uuid,
  p_actor_user_id uuid,
  p_laudo_id uuid,
  p_claim_id uuid,
  p_claim_token uuid,
  p_idempotency_key uuid,
  p_result jsonb,
  p_provider_code text,
  p_provenance jsonb DEFAULT NULL
)
RETURNS TABLE (
  disposition text,
  quota_used integer,
  quota_limit integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_claim record;
  v_laudo_status text;
  v_quota_used integer;
  v_quota_limit integer;
  v_row_count integer;
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_request_role text := COALESCE(
    NULLIF(pg_catalog.current_setting('request.jwt.claim.role', true), ''),
    (SELECT auth.jwt() ->> 'role'),
    ''
  );
BEGIN
  IF v_request_role <> 'service_role' THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'service_role_required';
  END IF;

  IF p_clinic_id IS NULL
    OR p_actor_user_id IS NULL
    OR p_laudo_id IS NULL
    OR p_claim_id IS NULL
    OR p_claim_token IS NULL
    OR p_idempotency_key IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_request';
  END IF;

  IF p_provider_code IS NULL OR p_provider_code NOT IN ('gemini', 'openai') THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_provider_code';
  END IF;

  IF p_result IS NULL OR pg_catalog.jsonb_typeof(p_result) <> 'object' THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_result';
  END IF;

  IF pg_catalog.octet_length(p_result::text) > 262144 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'result_too_large';
  END IF;

  -- Proveniencia e opcional, mas quando fornecida deve ser objeto e limitada.
  IF p_provenance IS NOT NULL THEN
    IF pg_catalog.jsonb_typeof(p_provenance) <> 'object' THEN
      RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_provenance';
    END IF;
    IF pg_catalog.octet_length(p_provenance::text) > 8192 THEN
      RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'provenance_too_large';
    END IF;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.clinics AS c
    JOIN public.clinic_memberships AS m
      ON m.clinic_id = c.id
    WHERE c.id = p_clinic_id
      AND c.status = 'active'
      AND m.user_id = p_actor_user_id
      AND m.status = 'active'
      AND m.role IN ('vet', 'clinic_admin')
  ) THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'claim_not_found';
  END IF;

  SELECT c.*
  INTO v_claim
  FROM private.laudo_ia_claims AS c
  WHERE c.id = p_claim_id
    AND c.clinic_id = p_clinic_id
    AND c.actor_user_id = p_actor_user_id
    AND c.laudo_id = p_laudo_id
    AND c.idempotency_key = p_idempotency_key
  FOR UPDATE;

  IF NOT FOUND OR v_claim.claim_token <> p_claim_token THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'claim_not_found';
  END IF;

  SELECT l.status
  INTO v_laudo_status
  FROM public.laudos_pdf AS l
  WHERE l.id = p_laudo_id
    AND l.clinic_id = p_clinic_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'laudo_not_found';
  END IF;

  IF v_claim.state = 'completed'
    AND v_claim.quota_state = 'consumed'
    AND v_laudo_status = 'concluido' THEN
    SELECT p.ai_quota_used, p.ai_quota_limit
    INTO v_quota_used, v_quota_limit
    FROM public.profiles AS p
    WHERE p.id = p_actor_user_id;

    RETURN QUERY
    SELECT 'already_completed'::text, v_quota_used, v_quota_limit;
    RETURN;
  END IF;

  IF v_claim.state <> 'processing'
    OR v_claim.quota_state <> 'reserved'
    OR v_claim.lease_expires_at IS NULL
    OR v_claim.lease_expires_at <= v_now THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'stale_or_invalid_claim';
  END IF;

  UPDATE public.laudos_pdf AS l
  SET
    status = 'concluido',
    resultado_ia = p_result,
    ia_provenance = p_provenance,
    erro_ia = NULL
  WHERE l.id = p_laudo_id
    AND l.clinic_id = p_clinic_id
    AND l.status = 'processando';

  GET DIAGNOSTICS v_row_count = ROW_COUNT;
  IF v_row_count <> 1 THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'invalid_laudo_state';
  END IF;

  UPDATE private.laudo_ia_claims AS c
  SET
    state = 'completed',
    quota_state = 'consumed',
    lease_expires_at = NULL,
    provider_code = p_provider_code,
    error_code = NULL,
    completed_at = v_now,
    updated_at = v_now
  WHERE c.id = p_claim_id;

  INSERT INTO private.laudo_ia_claim_events (
    claim_id,
    event_code,
    attempt_count
  )
  VALUES (
    p_claim_id,
    'finalized',
    v_claim.attempt_count
  );

  SELECT p.ai_quota_used, p.ai_quota_limit
  INTO v_quota_used, v_quota_limit
  FROM public.profiles AS p
  WHERE p.id = p_actor_user_id;

  RETURN QUERY
  SELECT 'completed'::text, v_quota_used, v_quota_limit;
END;
$function$;

ALTER FUNCTION private.finalize_laudo_ia(uuid, uuid, uuid, uuid, uuid, uuid, jsonb, text, jsonb)
  OWNER TO postgres;
REVOKE ALL ON FUNCTION private.finalize_laudo_ia(uuid, uuid, uuid, uuid, uuid, uuid, jsonb, text, jsonb)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.finalize_laudo_ia(uuid, uuid, uuid, uuid, uuid, uuid, jsonb, text, jsonb)
  TO service_role;

-- ===== Copiado de 20260830000000_sprint0_tenancy_fks_rls_and_remediation.sql:682-747 =====
CREATE OR REPLACE FUNCTION private.recover_expired_laudo_claims()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_claim record;
  v_recovered integer := 0;
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_request_role text := COALESCE(
    NULLIF(pg_catalog.current_setting('request.jwt.claim.role', true), ''),
    (SELECT auth.jwt() ->> 'role'),
    ''
  );
BEGIN
  IF v_request_role <> 'service_role'
     AND SESSION_USER NOT IN ('postgres', 'supabase_admin') THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'service_role_required';
  END IF;

  FOR v_claim IN
    SELECT c.id, c.clinic_id, c.actor_user_id, c.laudo_id, c.idempotency_key
    FROM private.laudo_ia_claims AS c
    WHERE c.state = 'processing'
      AND c.quota_state = 'reserved'
      AND c.lease_expires_at IS NOT NULL
      AND c.lease_expires_at <= v_now
    ORDER BY c.lease_expires_at ASC
    LIMIT 100
  LOOP
    PERFORM private.refund_laudo_ia(
      v_claim.clinic_id,
      v_claim.actor_user_id,
      v_claim.laudo_id,
      v_claim.id,
      NULL,
      v_claim.idempotency_key,
      false,
      'worker_crashed'
    );
    v_recovered := v_recovered + 1;
  END LOOP;

  RETURN v_recovered;
END;
$function$;

ALTER FUNCTION private.recover_expired_laudo_claims() OWNER TO postgres;
REVOKE ALL ON FUNCTION private.recover_expired_laudo_claims()
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.recover_expired_laudo_claims() TO service_role;

CREATE OR REPLACE FUNCTION public.recover_expired_laudo_claims()
RETURNS integer
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.recover_expired_laudo_claims();
$function$;

ALTER FUNCTION public.recover_expired_laudo_claims() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.recover_expired_laudo_claims()
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.recover_expired_laudo_claims() TO service_role;

-- Helpers internos da ITER-002 (só depois de restaurar quem os chamava).
DROP FUNCTION IF EXISTS private.release_laudo_ia_reservation(uuid, text, text);
DROP FUNCTION IF EXISTS private.clinical_actor_role(uuid, uuid);

COMMIT;
