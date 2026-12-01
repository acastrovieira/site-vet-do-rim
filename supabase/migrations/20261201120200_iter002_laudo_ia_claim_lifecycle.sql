-- ITER-002 (Sprint 2) — ciclo de vida do claim de laudo por IA.
--
-- Substitui por CREATE OR REPLACE as versoes vigentes de:
--   private.claim_laudo_ia     (20261118120000)  — D1, D2, D8, AC1, AC6, AC7
--   private.refund_laudo_ia    (20261118120000)  — AC7
--   private.finalize_laudo_ia  (20260718110000)  — D3, AC10
-- Recria private/public.recover_expired_laudo_claims (20260830000000) com novo
-- tipo de retorno (contagens) — AC4, AC5. DROP FUNCTION e necessario porque o
-- tipo de retorno muda; nenhuma tabela e removida.
-- Cria o helper interno private.release_laudo_ia_reservation (sem EXECUTE
-- para nenhum papel de API).
--
-- Decisoes (detalhe no Dev Agent Record da story ITER-002):
--   D1  Reaproveitamento do claim aberto POR LAUDO. Chave de idempotencia
--       continua por requisicao. Com chave nova e claim aberto do MESMO ator
--       (retryable_error, ou processing com lease vencida), a chave do claim e
--       rotacionada para a nova e o claim e reaproveitado (reclaimed), sem nova
--       reserva. Se o claim aberto e de OUTRO ator da clinica, a reserva do ator
--       original e devolvida (ciclo correto) e um claim novo cobra o ator atual.
--       Apos erro terminal nao ha claim aberto: nova tentativa abre claim novo
--       com nova reserva.
--   D2  Lease de 180 s (antes 90 s). A Edge Function deve encerrar download +
--       chamadas ao provedor em ate 120 s e chamar finalize antes de 150 s.
--   D8  Laudo 'processando' sem claim aberto e sem atividade (updated_at) ha
--       15 minutos e devolvido a 'erro' (reaper) ou aceito como reenviavel
--       (claim). Mesmo limite para retryable_error ocioso no reaper.

BEGIN;

-- ---------------------------------------------------------------------------
-- Helper interno: devolve a reserva de um claim aberto respeitando o ciclo de
-- cota (AC7), encerra o claim como terminal_error/refunded, devolve o laudo a
-- 'erro' e registra o evento. Nunca lanca quota_state_inconsistent e nunca
-- deixa o contador negativo. Chamado apenas por outras funcoes SECURITY
-- DEFINER do mesmo dono.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.release_laudo_ia_reservation(
  p_claim_id uuid,
  p_error_code text,
  p_event_code text
)
RETURNS TABLE (
  refund_outcome text,
  quota_used integer,
  quota_limit integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_claim record;
  v_profile record;
  v_outcome text;
  v_quota_used integer;
  v_quota_limit integer;
  v_now timestamptz := pg_catalog.clock_timestamp();
BEGIN
  IF p_claim_id IS NULL
    OR p_event_code IS NULL
    OR p_event_code NOT IN ('refunded', 'attempts_exhausted')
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
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'claim_not_found';
  END IF;

  IF v_claim.state NOT IN ('processing', 'retryable_error')
    OR v_claim.quota_state <> 'reserved' THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'invalid_claim_state';
  END IF;

  -- O laudo precisa existir na MESMA clinica do claim. Claim com tenancy
  -- inconsistente falha aqui (o reaper isola essa falha por claim).
  PERFORM 1
  FROM public.laudos_pdf AS l
  WHERE l.id = v_claim.laudo_id
    AND l.clinic_id = v_claim.clinic_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'laudo_not_found';
  END IF;

  SELECT p.ai_quota_used, p.ai_quota_limit, p.ai_quota_reset_date
  INTO v_profile
  FROM public.profiles AS p
  WHERE p.id = v_claim.actor_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'quota_not_configured';
  END IF;

  IF v_claim.quota_cycle_ends_at IS NOT NULL
    AND v_profile.ai_quota_reset_date IS DISTINCT FROM v_claim.quota_cycle_ends_at THEN
    -- O ciclo da reserva ja foi encerrado pelo reset; a unidade do ciclo
    -- antigo nao e devolvida ao ciclo novo.
    v_outcome := 'cycle_rolled_over';
    v_quota_used := v_profile.ai_quota_used;
    v_quota_limit := v_profile.ai_quota_limit;
  ELSIF v_profile.ai_quota_used IS NULL OR v_profile.ai_quota_used <= 0 THEN
    v_outcome := 'counter_already_zero';
    v_quota_used := v_profile.ai_quota_used;
    v_quota_limit := v_profile.ai_quota_limit;
  ELSE
    UPDATE public.profiles AS p
    SET ai_quota_used = p.ai_quota_used - 1
    WHERE p.id = v_claim.actor_user_id
    RETURNING p.ai_quota_used, p.ai_quota_limit
    INTO v_quota_used, v_quota_limit;
    v_outcome := 'returned';
  END IF;

  UPDATE private.laudo_ia_claims AS c
  SET
    state = 'terminal_error',
    quota_state = 'refunded',
    quota_refund_outcome = v_outcome,
    lease_expires_at = NULL,
    error_code = p_error_code,
    updated_at = v_now
  WHERE c.id = v_claim.id;

  UPDATE public.laudos_pdf AS l
  SET
    status = 'erro',
    erro_ia = p_error_code
  WHERE l.id = v_claim.laudo_id
    AND l.clinic_id = v_claim.clinic_id
    AND l.status IN ('processando', 'erro');

  INSERT INTO private.laudo_ia_claim_events (
    claim_id,
    event_code,
    attempt_count,
    error_code
  )
  VALUES (
    v_claim.id,
    p_event_code,
    v_claim.attempt_count,
    p_error_code
  );

  RETURN QUERY
  SELECT v_outcome, v_quota_used, v_quota_limit;
END;
$function$;

ALTER FUNCTION private.release_laudo_ia_reservation(uuid, text, text) OWNER TO postgres;
REVOKE ALL ON FUNCTION private.release_laudo_ia_reservation(uuid, text, text)
  FROM PUBLIC, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- refund_laudo_ia: mesma assinatura e mesmas disposicoes. O ramo terminal
-- passa pelo helper (refund por ciclo, sem quota_state_inconsistent).
-- ---------------------------------------------------------------------------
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
  v_release record;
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

  -- Ordem de locks: laudo -> claim -> perfil (mesma de claim_laudo_ia e do
  -- reaper), evitando deadlock entre refund, reaper e nova tentativa.
  PERFORM 1
  FROM public.laudos_pdf AS l
  WHERE l.id = p_laudo_id
    AND l.clinic_id = p_clinic_id
  FOR UPDATE;

  IF NOT FOUND THEN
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

  SELECT r.*
  INTO v_release
  FROM private.release_laudo_ia_reservation(p_claim_id, p_error_code, 'refunded') AS r;

  RETURN QUERY
  SELECT 'refunded'::text, v_release.quota_used, v_release.quota_limit;
END;
$function$;

ALTER FUNCTION private.refund_laudo_ia(uuid, uuid, uuid, uuid, uuid, uuid, boolean, text)
  OWNER TO postgres;
REVOKE ALL ON FUNCTION private.refund_laudo_ia(uuid, uuid, uuid, uuid, uuid, uuid, boolean, text)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.refund_laudo_ia(uuid, uuid, uuid, uuid, uuid, uuid, boolean, text)
  TO service_role;

-- ---------------------------------------------------------------------------
-- claim_laudo_ia: mesma assinatura. Novas disposicoes: 'awaiting_review'.
-- 'processing' passa a ser devolvido (em vez de already_processing) quando
-- outra requisicao detem lease valida no mesmo laudo.
-- ---------------------------------------------------------------------------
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
  v_release record;
  v_reuse boolean := false;
  v_expected_path text;
  v_quota_used integer;
  v_quota_limit integer;
  v_quota_reset_date timestamptz;
  v_new_token uuid;
  v_now timestamptz := pg_catalog.clock_timestamp();
  -- D2: lease de 180 s. Orcamento da Edge Function: <= 120 s ate o finalize.
  v_lease_interval interval := interval '180 seconds';
  -- D8: inatividade apos a qual 'processando' sem claim aberto e reenviavel.
  v_stale_processing interval := interval '15 minutes';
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

  -- Laudo primeiro (ordem de locks laudo -> claim -> perfil).
  SELECT
    l.id,
    l.status,
    l.storage_path,
    l.updated_at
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

  -- 1) Replay exato da mesma chave de idempotencia.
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

    SELECT p.ai_quota_used, p.ai_quota_limit
    INTO v_quota_used, v_quota_limit
    FROM public.profiles AS p
    WHERE p.id = p_actor_user_id;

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
      -- Replay da MESMA chave de uma tentativa terminal. Uma nova tentativa
      -- usa chave nova (por requisicao) e abre claim novo (D1).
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

    v_reuse := true;
  ELSE
    -- 2) Chave nova: estado do laudo decide.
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

    IF v_laudo.status = 'aguardando_revisao' THEN
      SELECT p.ai_quota_used, p.ai_quota_limit
      INTO v_quota_used, v_quota_limit
      FROM public.profiles AS p
      WHERE p.id = p_actor_user_id;

      RETURN QUERY
      SELECT
        NULL::uuid,
        NULL::uuid,
        'awaiting_review'::text,
        0::smallint,
        NULL::timestamptz,
        NULL::text,
        NULL::text,
        v_quota_used,
        v_quota_limit;
      RETURN;
    END IF;

    IF v_laudo.status NOT IN ('pendente', 'erro', 'processando') THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'already_processing';
    END IF;

    SELECT c.*
    INTO v_claim
    FROM private.laudo_ia_claims AS c
    WHERE c.laudo_id = p_laudo_id
      AND c.state IN ('processing', 'retryable_error')
      AND c.quota_state = 'reserved'
    FOR UPDATE;

    IF FOUND THEN
      IF v_claim.clinic_id <> p_clinic_id THEN
        RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'invalid_claim_state';
      END IF;

      IF v_claim.state = 'processing' AND v_claim.lease_expires_at > v_now THEN
        -- Outra requisicao esta processando com lease valida: concorrente
        -- rejeitado sem lancar excecao.
        SELECT p.ai_quota_used, p.ai_quota_limit
        INTO v_quota_used, v_quota_limit
        FROM public.profiles AS p
        WHERE p.id = p_actor_user_id;

        RETURN QUERY
        SELECT
          NULL::uuid,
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

      IF v_claim.actor_user_id = p_actor_user_id THEN
        -- D1: mesmo ator reaproveita o claim e a reserva; a chave do claim
        -- passa a ser a desta requisicao (finalize/refund usam essa chave).
        UPDATE private.laudo_ia_claims AS c
        SET
          idempotency_key = p_idempotency_key,
          updated_at = v_now
        WHERE c.id = v_claim.id
        RETURNING c.* INTO v_claim;

        v_reuse := true;
      ELSE
        -- D1: outro ator da clinica. A reserva pertence a cota do ator
        -- original e e devolvida a ele (ciclo correto); o ator atual paga a
        -- propria tentativa num claim novo.
        SELECT r.*
        INTO v_release
        FROM private.release_laudo_ia_reservation(
          v_claim.id,
          COALESCE(
            CASE WHEN v_claim.state = 'processing' THEN 'worker_crashed' END,
            v_claim.error_code,
            'worker_crashed'
          ),
          'refunded'
        ) AS r;
      END IF;
    ELSIF v_laudo.status = 'processando'
      AND v_laudo.updated_at > v_now - v_stale_processing THEN
      -- Sem claim aberto mas com atividade recente: nao ha como provar que
      -- nao ha processamento legado em curso (D8).
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'already_processing';
    END IF;
  END IF;

  IF v_reuse THEN
    IF v_claim.state NOT IN ('processing', 'retryable_error')
      OR v_claim.quota_state <> 'reserved' THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'invalid_claim_state';
    END IF;

    IF v_claim.attempt_count >= 3 THEN
      SELECT r.*
      INTO v_release
      FROM private.release_laudo_ia_reservation(
        v_claim.id,
        'attempts_exhausted',
        'attempts_exhausted'
      ) AS r;

      RETURN QUERY
      SELECT
        v_claim.id,
        NULL::uuid,
        'attempts_exhausted'::text,
        v_claim.attempt_count,
        NULL::timestamptz,
        NULL::text,
        NULL::text,
        v_release.quota_used,
        v_release.quota_limit;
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

    SELECT p.ai_quota_used, p.ai_quota_limit
    INTO v_quota_used, v_quota_limit
    FROM public.profiles AS p
    WHERE p.id = p_actor_user_id;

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

  -- 3) Claim novo com nova reserva de cota.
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

  IF v_quota_reset_date IS NULL THEN
    -- AC6: perfil sem ciclo abre o ciclo agora, sem zerar o contador.
    UPDATE public.profiles AS p
    SET ai_quota_reset_date = v_now + interval '30 days'
    WHERE p.id = p_actor_user_id
    RETURNING p.ai_quota_used, p.ai_quota_limit, p.ai_quota_reset_date
    INTO v_quota_used, v_quota_limit, v_quota_reset_date;
  ELSIF v_quota_reset_date <= v_now THEN
    -- Regra vigente: ciclo vencido zera o contador e abre ciclo de 30 dias.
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
    lease_expires_at,
    quota_cycle_ends_at
  )
  VALUES (
    p_clinic_id,
    p_laudo_id,
    p_actor_user_id,
    p_idempotency_key,
    'processing',
    'reserved',
    1,
    v_now + v_lease_interval,
    v_quota_reset_date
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

-- ---------------------------------------------------------------------------
-- finalize_laudo_ia: mesma assinatura. O resultado da IA vai para
-- 'aguardando_revisao' (D3); a cota e consumida aqui (a leitura aconteceu).
-- ---------------------------------------------------------------------------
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

  SELECT l.status
  INTO v_laudo_status
  FROM public.laudos_pdf AS l
  WHERE l.id = p_laudo_id
    AND l.clinic_id = p_clinic_id
  FOR UPDATE;

  IF NOT FOUND THEN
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

  IF v_claim.state = 'completed'
    AND v_claim.quota_state = 'consumed'
    AND v_laudo_status IN ('aguardando_revisao', 'concluido') THEN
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
    status = 'aguardando_revisao',
    resultado_ia = p_result,
    ia_provenance = p_provenance,
    erro_ia = NULL,
    reviewed_at = NULL,
    reviewed_by = NULL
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

-- ---------------------------------------------------------------------------
-- Reaper (AC4, AC5). Tipo de retorno muda de integer para contagens, por isso
-- DROP FUNCTION + CREATE (funcao, nao tabela). Nada chamava a versao antiga.
-- ---------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.recover_expired_laudo_claims();
DROP FUNCTION IF EXISTS private.recover_expired_laudo_claims();

CREATE FUNCTION private.recover_expired_laudo_claims(p_limit integer DEFAULT 100)
RETURNS TABLE (
  recovered integer,
  failed integer,
  orphans_released integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_candidate record;
  v_claim record;
  v_release record;
  v_sqlstate text;
  v_recovered integer := 0;
  v_failed integer := 0;
  v_orphans integer := 0;
  v_row_count integer;
  v_now timestamptz := pg_catalog.clock_timestamp();
  -- D8: mesmo limite de inatividade para retryable_error ocioso e para laudo
  -- 'processando' sem claim aberto.
  v_idle interval := interval '15 minutes';
  -- Claim que falhou na recuperacao so volta a ser tentado depois disto,
  -- para nao monopolizar o lote nem inflar a tabela de eventos.
  v_failure_backoff interval := interval '60 minutes';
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

  IF p_limit IS NULL OR p_limit < 1 OR p_limit > 500 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_request';
  END IF;

  -- 1) Claims abertos vencidos: processing com lease vencida e
  --    retryable_error ocioso. Cada claim roda num bloco proprio
  --    (subtransacao): a falha de um nao aborta o lote.
  FOR v_candidate IN
    SELECT c.id, c.laudo_id, c.attempt_count
    FROM private.laudo_ia_claims AS c
    WHERE c.quota_state = 'reserved'
      AND (
        (c.state = 'processing'
          AND c.lease_expires_at IS NOT NULL
          AND c.lease_expires_at <= v_now)
        OR (c.state = 'retryable_error'
          AND c.updated_at <= v_now - v_idle)
      )
      AND NOT EXISTS (
        SELECT 1
        FROM private.laudo_ia_claim_events AS e
        WHERE e.claim_id = c.id
          AND e.event_code = 'recovery_failed'
          AND e.created_at > v_now - v_failure_backoff
      )
    ORDER BY c.updated_at ASC, c.id ASC
    LIMIT p_limit
  LOOP
    BEGIN
      -- Laudo primeiro; se outra transacao o detem (nova tentativa em curso),
      -- pula sem contar como falha.
      PERFORM 1
      FROM public.laudos_pdf AS l
      WHERE l.id = v_candidate.laudo_id
      FOR UPDATE SKIP LOCKED;

      IF NOT FOUND THEN
        CONTINUE;
      END IF;

      SELECT c.*
      INTO v_claim
      FROM private.laudo_ia_claims AS c
      WHERE c.id = v_candidate.id
        AND c.quota_state = 'reserved'
        AND (
          (c.state = 'processing'
            AND c.lease_expires_at IS NOT NULL
            AND c.lease_expires_at <= v_now)
          OR (c.state = 'retryable_error'
            AND c.updated_at <= v_now - v_idle)
        )
      FOR UPDATE;

      IF NOT FOUND THEN
        CONTINUE;
      END IF;

      SELECT r.*
      INTO v_release
      FROM private.release_laudo_ia_reservation(
        v_claim.id,
        CASE
          WHEN v_claim.state = 'processing' THEN 'worker_crashed'
          ELSE COALESCE(v_claim.error_code, 'worker_crashed')
        END,
        'refunded'
      ) AS r;

      v_recovered := v_recovered + 1;
    EXCEPTION
      WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
        v_failed := v_failed + 1;
        BEGIN
          INSERT INTO private.laudo_ia_claim_events (
            claim_id,
            event_code,
            attempt_count,
            failure_sqlstate
          )
          VALUES (
            v_candidate.id,
            'recovery_failed',
            v_candidate.attempt_count,
            v_sqlstate
          );
        EXCEPTION
          WHEN OTHERS THEN
            NULL;
        END;
    END;
  END LOOP;

  -- 2) PROD-1: laudo 'processando' sem claim aberto e sem atividade ha mais
  --    de v_idle. Nao ha reserva: a cota nao muda.
  FOR v_candidate IN
    SELECT l.id
    FROM public.laudos_pdf AS l
    WHERE l.status = 'processando'
      AND l.updated_at <= v_now - v_idle
      AND NOT EXISTS (
        SELECT 1
        FROM private.laudo_ia_claims AS c
        WHERE c.laudo_id = l.id
          AND c.state IN ('processing', 'retryable_error')
          AND c.quota_state = 'reserved'
      )
    ORDER BY l.updated_at ASC, l.id ASC
    LIMIT p_limit
  LOOP
    BEGIN
      UPDATE public.laudos_pdf AS l
      SET
        status = 'erro',
        erro_ia = 'stale_processing_recovered'
      WHERE l.id = v_candidate.id
        AND l.status = 'processando'
        AND l.updated_at <= v_now - v_idle
        AND NOT EXISTS (
          SELECT 1
          FROM private.laudo_ia_claims AS c
          WHERE c.laudo_id = l.id
            AND c.state IN ('processing', 'retryable_error')
            AND c.quota_state = 'reserved'
        );

      GET DIAGNOSTICS v_row_count = ROW_COUNT;
      v_orphans := v_orphans + v_row_count;
    EXCEPTION
      WHEN OTHERS THEN
        v_failed := v_failed + 1;
    END;
  END LOOP;

  RETURN QUERY
  SELECT v_recovered, v_failed, v_orphans;
END;
$function$;

ALTER FUNCTION private.recover_expired_laudo_claims(integer) OWNER TO postgres;
REVOKE ALL ON FUNCTION private.recover_expired_laudo_claims(integer)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.recover_expired_laudo_claims(integer) TO service_role;

CREATE FUNCTION public.recover_expired_laudo_claims(p_limit integer DEFAULT 100)
RETURNS TABLE (
  recovered integer,
  failed integer,
  orphans_released integer
)
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT *
  FROM private.recover_expired_laudo_claims(p_limit);
$function$;

ALTER FUNCTION public.recover_expired_laudo_claims(integer) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.recover_expired_laudo_claims(integer)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.recover_expired_laudo_claims(integer) TO service_role;

COMMENT ON FUNCTION public.recover_expired_laudo_claims(integer) IS
  'ITER-002 (AC4/AC5): service_role-only. Devolve a reserva de claims vencidos (processing com lease vencida, retryable_error ocioso ha 15 min), isola falha por claim e libera laudo processando sem claim ha 15 min. Retorna so contagens.';

COMMIT;
