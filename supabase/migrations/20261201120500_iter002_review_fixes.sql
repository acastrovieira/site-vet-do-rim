-- ITER-002 (Sprint 2) — correcoes da revisao do squad db-sage.
--
-- Migration forward: 20261201120000..120400 ja estao publicadas e nao sao
-- editadas. Aqui so CREATE OR REPLACE (mesma assinatura e mesmo tipo de
-- retorno) e objetos novos; nenhum DROP de tabela, coluna ou funcao.
--
--   A1  RPC nova reject_laudo_ia_review: aguardando_revisao -> erro
--       ('review_rejected'); o resultado lido fica em resultado_ia_original.
--   M1  confirm_laudo_ia_review: chaves de topo restritas ao contrato do
--       resultado; nas secoes de analitos so number ou null.
--   M3  claim_laudo_ia: mesma regra de autoria da revisao (vet_id, created_by
--       ou clinic_admin). Claim aberto de OUTRO ator nunca e transferido:
--       devolve 'processing' (sem lock de dois perfis, sem deadlock).
--   B1  reaproveitamento de claim cuja reserva e de ciclo encerrado: encerra
--       como cycle_rolled_over e abre claim novo (cobra no ciclo vigente).
--   B2  criterio de ciclo robusto a ajuste administrativo da data: numero do
--       ciclo (profiles.ai_quota_cycle_seq, claims.quota_cycle_seq).
--   B3  idempotency_conflict do claim com SQLSTATE P0001 (antes 23505, que o
--       handler de unique_violation convertia em claim_conflict).
--   B5  confirm: review_conflict quando a segunda confirmacao difere; laudo
--       concluido que nao passou por revisao de IA -> invalid_laudo_state.
--   B7  falha ruidosa se sobrar CHECK antiga incompativel em
--       laudos_pdf.status ou laudo_ia_claim_events.event_code.
--   B8  FORCE ROW LEVEL SECURITY em private.lab_result_submissions.

BEGIN;

-- ---------------------------------------------------------------------------
-- B7. Guarda: nenhuma CHECK sobre laudos_pdf.status ou
-- laudo_ia_claim_events.event_code pode ficar sem os valores novos. Se o nome
-- da constraint em producao diferir do esperado, o DROP ... IF EXISTS de
-- 20261201120000 passou em silencio e a CHECK antiga bloquearia todo finalize.
-- ---------------------------------------------------------------------------
DO $guard$
DECLARE
  v_bad integer;
  v_good integer;
BEGIN
  SELECT
    count(*) FILTER (WHERE pg_catalog.pg_get_constraintdef(c.oid) NOT LIKE '%''aguardando_revisao''%'),
    count(*) FILTER (WHERE pg_catalog.pg_get_constraintdef(c.oid) LIKE '%''aguardando_revisao''%')
  INTO v_bad, v_good
  FROM pg_catalog.pg_constraint AS c
  WHERE c.conrelid = 'public.laudos_pdf'::regclass
    AND c.contype = 'c'
    AND EXISTS (
      SELECT 1
      FROM pg_catalog.unnest(c.conkey) AS k(attnum)
      JOIN pg_catalog.pg_attribute AS a
        ON a.attrelid = c.conrelid AND a.attnum = k.attnum
      WHERE a.attname = 'status'
    );

  IF v_bad > 0 OR v_good <> 1 THEN
    RAISE EXCEPTION USING
      ERRCODE = 'P0001',
      MESSAGE = 'iter002_incompatible_laudos_pdf_status_check',
      DETAIL = pg_catalog.format('checks sem aguardando_revisao: %s; com: %s', v_bad, v_good);
  END IF;

  SELECT
    count(*) FILTER (WHERE pg_catalog.pg_get_constraintdef(c.oid) NOT LIKE '%''recovery_failed''%'),
    count(*) FILTER (WHERE pg_catalog.pg_get_constraintdef(c.oid) LIKE '%''recovery_failed''%')
  INTO v_bad, v_good
  FROM pg_catalog.pg_constraint AS c
  WHERE c.conrelid = 'private.laudo_ia_claim_events'::regclass
    AND c.contype = 'c'
    AND EXISTS (
      SELECT 1
      FROM pg_catalog.unnest(c.conkey) AS k(attnum)
      JOIN pg_catalog.pg_attribute AS a
        ON a.attrelid = c.conrelid AND a.attnum = k.attnum
      WHERE a.attname = 'event_code'
    );

  IF v_bad > 0 OR v_good <> 1 THEN
    RAISE EXCEPTION USING
      ERRCODE = 'P0001',
      MESSAGE = 'iter002_incompatible_claim_event_code_check',
      DETAIL = pg_catalog.format('checks sem recovery_failed: %s; com: %s', v_bad, v_good);
  END IF;
END;
$guard$;

-- ---------------------------------------------------------------------------
-- B8. FORCE RLS na tabela privada de idempotencia. O dono (postgres) tem
-- BYPASSRLS, entao as RPCs SECURITY DEFINER continuam funcionando; qualquer
-- outro papel que um dia receba grant fica sujeito a RLS (sem policies = nada).
-- ---------------------------------------------------------------------------
ALTER TABLE private.lab_result_submissions FORCE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- B1/B2. Identidade do ciclo de cota. ai_quota_cycle_seq so muda quando
-- claim_laudo_ia zera o contador (reset). Ajuste administrativo da data de
-- fim do ciclo nao muda o numero, entao nao "troca" o ciclo das reservas
-- abertas. O claim grava o numero do ciclo em que reservou.
-- ---------------------------------------------------------------------------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS ai_quota_cycle_seq integer NOT NULL DEFAULT 0;

COMMENT ON COLUMN public.profiles.ai_quota_cycle_seq IS
  'ITER-002: numero do ciclo de cota de IA. Incrementado so pelo reset em claim_laudo_ia; nunca pelo cliente.';

ALTER TABLE private.laudo_ia_claims
  ADD COLUMN IF NOT EXISTS quota_cycle_seq integer;

COMMENT ON COLUMN private.laudo_ia_claims.quota_cycle_seq IS
  'ITER-002: profiles.ai_quota_cycle_seq no momento da reserva. Diferente do vigente = reserva de ciclo encerrado.';

-- Claims abertos herdam o ciclo vigente do ator (idempotente).
UPDATE private.laudo_ia_claims AS c
SET quota_cycle_seq = p.ai_quota_cycle_seq
FROM public.profiles AS p
WHERE p.id = c.actor_user_id
  AND c.quota_cycle_seq IS NULL
  AND c.quota_state = 'reserved'
  AND c.state IN ('processing', 'retryable_error');

-- ---------------------------------------------------------------------------
-- B2. Helper de devolucao. Mesma assinatura. Criterio de ciclo: a reserva
--   e do ciclo vigente se nenhum reset aconteceu desde a reserva
--   (quota_cycle_seq do claim = ai_quota_cycle_seq do perfil). Ajuste
--   administrativo de ai_quota_reset_date nao altera o numero do ciclo.
--   Claim legado sem numero: cai no criterio de data (fim do ciclo da reserva
--   <= inicio do ciclo vigente, isto e, reset_date - 30 dias).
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

  PERFORM 1
  FROM public.laudos_pdf AS l
  WHERE l.id = v_claim.laudo_id
    AND l.clinic_id = v_claim.clinic_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'laudo_not_found';
  END IF;

  SELECT p.ai_quota_used, p.ai_quota_limit, p.ai_quota_reset_date, p.ai_quota_cycle_seq
  INTO v_profile
  FROM public.profiles AS p
  WHERE p.id = v_claim.actor_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'quota_not_configured';
  END IF;

  IF (v_claim.quota_cycle_seq IS NOT NULL
      AND v_claim.quota_cycle_seq <> v_profile.ai_quota_cycle_seq)
    OR (v_claim.quota_cycle_seq IS NULL
      AND v_claim.quota_cycle_ends_at IS NOT NULL
      AND v_profile.ai_quota_reset_date IS NOT NULL
      AND v_claim.quota_cycle_ends_at <= v_profile.ai_quota_reset_date - interval '30 days') THEN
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
-- claim_laudo_ia: mesma assinatura e mesmas disposicoes. Mudancas M3, B1, B3.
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
  v_role text;
  v_claim record;
  v_laudo record;
  v_release record;
  v_reuse boolean := false;
  v_rotate_key boolean := false;
  v_expected_path text;
  v_quota_used integer;
  v_quota_limit integer;
  v_quota_reset_date timestamptz;
  v_quota_cycle_seq integer;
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

  v_role := private.clinical_actor_role(p_clinic_id, p_actor_user_id);
  IF v_role IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'laudo_not_found';
  END IF;

  -- Laudo primeiro (ordem de locks laudo -> claim -> perfil).
  SELECT
    l.id,
    l.status,
    l.storage_path,
    l.updated_at,
    l.vet_id,
    l.created_by
  INTO v_laudo
  FROM public.laudos_pdf AS l
  JOIN public.pets AS p
    ON p.id = l.pet_id
   AND p.clinic_id = l.clinic_id
  WHERE l.id = p_laudo_id
    AND l.clinic_id = p_clinic_id
  FOR UPDATE OF l;

  -- M3: mesma regra de autoria da revisao.
  IF NOT FOUND
    OR (
      v_role <> 'clinic_admin'
      AND v_laudo.vet_id IS DISTINCT FROM p_actor_user_id
      AND v_laudo.created_by IS DISTINCT FROM p_actor_user_id
    ) THEN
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
      -- B3: P0001 (nao 23505) para nao ser convertido em claim_conflict.
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'idempotency_conflict';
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

      IF (v_claim.state = 'processing' AND v_claim.lease_expires_at > v_now)
        OR v_claim.actor_user_id <> p_actor_user_id THEN
        -- Lease valida de outra requisicao, OU reserva aberta de outro ator
        -- (M3): nada e transferido. A reserva do outro ator e liberada pela
        -- nova tentativa dele ou pelo reaper (lease vencida / 15 min ocioso).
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

      -- D1: mesmo ator reaproveita o claim. A chave e rotacionada so depois
      -- da checagem de ciclo (B1), para nao colidir com o claim novo.
      v_rotate_key := true;
      v_reuse := true;
    ELSIF v_laudo.status = 'processando'
      AND v_laudo.updated_at > v_now - v_stale_processing THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'already_processing';
    END IF;
  END IF;

  -- Manutencao do ciclo de cota do ator (mesma regra do claim novo). Feita
  -- tambem no reaproveitamento, para o B1 enxergar a virada de ciclo.
  SELECT
    p.ai_quota_used,
    p.ai_quota_limit,
    p.ai_quota_reset_date,
    p.ai_quota_cycle_seq
  INTO
    v_quota_used,
    v_quota_limit,
    v_quota_reset_date,
    v_quota_cycle_seq
  FROM public.profiles AS p
  WHERE p.id = p_actor_user_id
  FOR UPDATE;

  IF NOT FOUND OR v_quota_used IS NULL OR v_quota_limit IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'quota_not_configured';
  END IF;

  IF v_quota_reset_date IS NULL THEN
    UPDATE public.profiles AS p
    SET ai_quota_reset_date = v_now + interval '30 days'
    WHERE p.id = p_actor_user_id
    RETURNING p.ai_quota_used, p.ai_quota_limit, p.ai_quota_reset_date
    INTO v_quota_used, v_quota_limit, v_quota_reset_date;
  ELSIF v_quota_reset_date <= v_now THEN
    UPDATE public.profiles AS p
    SET
      ai_quota_used = 0,
      ai_quota_reset_date = v_now + interval '30 days',
      ai_quota_cycle_seq = p.ai_quota_cycle_seq + 1
    WHERE p.id = p_actor_user_id
    RETURNING p.ai_quota_used, p.ai_quota_limit, p.ai_quota_reset_date, p.ai_quota_cycle_seq
    INTO v_quota_used, v_quota_limit, v_quota_reset_date, v_quota_cycle_seq;
  END IF;

  IF v_reuse THEN
    IF v_claim.state NOT IN ('processing', 'retryable_error')
      OR v_claim.quota_state <> 'reserved' THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'invalid_claim_state';
    END IF;

    IF (v_claim.quota_cycle_seq IS NOT NULL
        AND v_claim.quota_cycle_seq <> v_quota_cycle_seq)
      OR (v_claim.quota_cycle_seq IS NULL
        AND v_claim.quota_cycle_ends_at IS NOT NULL
        AND v_claim.quota_cycle_ends_at <= v_quota_reset_date - interval '30 days') THEN
      -- B1: a reserva e de um ciclo ja encerrado. Encerra o claim
      -- (cycle_rolled_over, nada devolvido ao ciclo novo) e cobra de novo.
      PERFORM 1
      FROM private.release_laudo_ia_reservation(
        v_claim.id,
        CASE
          WHEN v_claim.state = 'processing' THEN 'worker_crashed'
          ELSE COALESCE(v_claim.error_code, 'worker_crashed')
        END,
        'refunded'
      );

      SELECT p.ai_quota_used, p.ai_quota_limit, p.ai_quota_reset_date
      INTO v_quota_used, v_quota_limit, v_quota_reset_date
      FROM public.profiles AS p
      WHERE p.id = p_actor_user_id;

      v_reuse := false;
    END IF;
  END IF;

  IF v_reuse AND v_rotate_key THEN
    -- D1: a chave do claim passa a ser a desta requisicao (finalize/refund
    -- usam essa chave).
    UPDATE private.laudo_ia_claims AS c
    SET
      idempotency_key = p_idempotency_key,
      updated_at = v_now
    WHERE c.id = v_claim.id
    RETURNING c.* INTO v_claim;
  END IF;

  IF v_reuse THEN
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

  -- 3) Claim novo com nova reserva de cota (ciclo ja mantido acima).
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
    quota_cycle_ends_at,
    quota_cycle_seq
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
    v_quota_reset_date,
    v_quota_cycle_seq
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
-- Validacao comum do resultado revisado (M1). Interna.
-- Chaves de topo: as do contrato do resultado (HEMOGRAMA_SCHEMA da Edge
-- Function). Secoes de analitos: objeto (ou null); cada valor number ou null.
-- Todo number exige unidade em p_units. Devolve as unidades limpas.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.validate_reviewed_laudo_result(
  p_reviewed_result jsonb,
  p_units jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SET search_path = ''
AS $function$
DECLARE
  v_top record;
  v_item record;
  v_unit_key text;
  v_unit text;
  v_units_clean jsonb := '{}'::jsonb;
  v_analytes integer := 0;
BEGIN
  IF p_reviewed_result IS NULL
    OR pg_catalog.jsonb_typeof(p_reviewed_result) <> 'object' THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_reviewed_result';
  END IF;

  IF pg_catalog.octet_length(p_reviewed_result::text) > 262144 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'result_too_large';
  END IF;

  IF p_units IS NULL
    OR pg_catalog.jsonb_typeof(p_units) <> 'object'
    OR pg_catalog.octet_length(p_units::text) > 8192 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_units';
  END IF;

  FOR v_top IN
    SELECT t.key, t.value
    FROM pg_catalog.jsonb_each(p_reviewed_result) AS t
  LOOP
    IF v_top.key NOT IN (
      'paciente', 'serie_vermelha', 'serie_branca', 'plaquetas', 'bioquimica',
      'interpretacao_ia', 'laboratorio', 'data_coleta', 'data_resultado'
    ) THEN
      RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_reviewed_result', DETAIL = v_top.key;
    END IF;

    IF v_top.key NOT IN ('serie_vermelha', 'serie_branca', 'plaquetas', 'bioquimica')
      OR pg_catalog.jsonb_typeof(v_top.value) = 'null' THEN
      CONTINUE;
    END IF;

    IF pg_catalog.jsonb_typeof(v_top.value) <> 'object' THEN
      RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_reviewed_result', DETAIL = v_top.key;
    END IF;

    FOR v_item IN
      SELECT i.key, i.value
      FROM pg_catalog.jsonb_each(v_top.value) AS i
    LOOP
      v_unit_key := CASE
        WHEN v_top.key = 'plaquetas' THEN 'plaquetas_' || v_item.key
        ELSE v_item.key
      END;

      IF pg_catalog.jsonb_typeof(v_item.value) = 'null' THEN
        CONTINUE;
      END IF;

      IF pg_catalog.jsonb_typeof(v_item.value) <> 'number' THEN
        RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_reviewed_result', DETAIL = v_unit_key;
      END IF;

      IF pg_catalog.jsonb_typeof(p_units -> v_unit_key) IS DISTINCT FROM 'string' THEN
        RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'missing_unit', DETAIL = v_unit_key;
      END IF;

      v_unit := pg_catalog.btrim(p_units ->> v_unit_key);

      IF v_unit = '' THEN
        RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'missing_unit', DETAIL = v_unit_key;
      END IF;

      IF pg_catalog.char_length(v_unit) > 32 OR v_unit ~ '[[:cntrl:]]' THEN
        RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_units', DETAIL = v_unit_key;
      END IF;

      v_units_clean := v_units_clean || pg_catalog.jsonb_build_object(v_unit_key, v_unit);
      v_analytes := v_analytes + 1;
    END LOOP;
  END LOOP;

  IF v_analytes = 0 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'empty_reviewed_result';
  END IF;

  RETURN v_units_clean;
END;
$function$;

ALTER FUNCTION private.validate_reviewed_laudo_result(jsonb, jsonb) OWNER TO postgres;
REVOKE ALL ON FUNCTION private.validate_reviewed_laudo_result(jsonb, jsonb)
  FROM PUBLIC, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- confirm_laudo_ia_review: mesma assinatura. M1, B5.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.confirm_laudo_ia_review(
  p_clinic_id uuid,
  p_actor_user_id uuid,
  p_laudo_id uuid,
  p_reviewed_result jsonb,
  p_units jsonb
)
RETURNS TABLE (
  disposition text,
  laudo_id uuid
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_role text;
  v_laudo record;
  v_units_clean jsonb;
  v_final jsonb;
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
    OR p_laudo_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_request';
  END IF;

  v_role := private.clinical_actor_role(p_clinic_id, p_actor_user_id);
  IF v_role IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'laudo_not_found';
  END IF;

  SELECT l.id, l.status, l.vet_id, l.created_by, l.origem_resultado,
         l.resultado_ia, l.resultado_ia_original, l.reviewed_at
  INTO v_laudo
  FROM public.laudos_pdf AS l
  WHERE l.id = p_laudo_id
    AND l.clinic_id = p_clinic_id
  FOR UPDATE;

  IF NOT FOUND
    OR (
      v_role <> 'clinic_admin'
      AND v_laudo.vet_id IS DISTINCT FROM p_actor_user_id
      AND v_laudo.created_by IS DISTINCT FROM p_actor_user_id
    ) THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'laudo_not_found';
  END IF;

  -- B5: so aguardando_revisao, ou concluido que passou por revisao de IA
  -- (para a resposta idempotente). Local/manual/legado -> invalid_laudo_state.
  IF NOT (
    v_laudo.status = 'aguardando_revisao'
    OR (
      v_laudo.status = 'concluido'
      AND v_laudo.origem_resultado = 'pdf_ia'
      AND v_laudo.reviewed_at IS NOT NULL
      AND v_laudo.resultado_ia_original IS NOT NULL
    )
  ) THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'invalid_laudo_state';
  END IF;

  v_units_clean := private.validate_reviewed_laudo_result(p_reviewed_result, p_units);
  v_final := p_reviewed_result || pg_catalog.jsonb_build_object('unidades', v_units_clean);

  IF v_laudo.status = 'concluido' THEN
    IF v_laudo.resultado_ia = v_final THEN
      RETURN QUERY SELECT 'already_confirmed'::text, v_laudo.id;
      RETURN;
    END IF;
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'review_conflict';
  END IF;

  UPDATE public.laudos_pdf AS l
  SET
    resultado_ia_original = l.resultado_ia,
    resultado_ia = v_final,
    status = 'concluido',
    erro_ia = NULL,
    reviewed_at = v_now,
    reviewed_by = p_actor_user_id
  WHERE l.id = p_laudo_id
    AND l.clinic_id = p_clinic_id
    AND l.status = 'aguardando_revisao';

  RETURN QUERY SELECT 'confirmed'::text, p_laudo_id;
END;
$function$;

ALTER FUNCTION private.confirm_laudo_ia_review(uuid, uuid, uuid, jsonb, jsonb) OWNER TO postgres;
REVOKE ALL ON FUNCTION private.confirm_laudo_ia_review(uuid, uuid, uuid, jsonb, jsonb)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.confirm_laudo_ia_review(uuid, uuid, uuid, jsonb, jsonb)
  TO service_role;

-- ---------------------------------------------------------------------------
-- A1. reject_laudo_ia_review: aguardando_revisao -> erro ('review_rejected').
-- Mesma autorizacao do confirm. A leitura rejeitada vai para
-- resultado_ia_original e resultado_ia fica nulo (nada de resultado nao
-- revisado pendurado no laudo). A cota da leitura ja foi consumida no
-- finalize e NAO e devolvida; uma nova leitura abre claim novo e reserva de
-- novo. Idempotente.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.reject_laudo_ia_review(
  p_clinic_id uuid,
  p_actor_user_id uuid,
  p_laudo_id uuid
)
RETURNS TABLE (
  disposition text,
  laudo_id uuid
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_role text;
  v_laudo record;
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
    OR p_laudo_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_request';
  END IF;

  v_role := private.clinical_actor_role(p_clinic_id, p_actor_user_id);
  IF v_role IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'laudo_not_found';
  END IF;

  SELECT l.id, l.status, l.erro_ia, l.vet_id, l.created_by
  INTO v_laudo
  FROM public.laudos_pdf AS l
  WHERE l.id = p_laudo_id
    AND l.clinic_id = p_clinic_id
  FOR UPDATE;

  IF NOT FOUND
    OR (
      v_role <> 'clinic_admin'
      AND v_laudo.vet_id IS DISTINCT FROM p_actor_user_id
      AND v_laudo.created_by IS DISTINCT FROM p_actor_user_id
    ) THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'laudo_not_found';
  END IF;

  IF v_laudo.status = 'erro' AND v_laudo.erro_ia = 'review_rejected' THEN
    RETURN QUERY SELECT 'already_rejected'::text, v_laudo.id;
    RETURN;
  END IF;

  IF v_laudo.status <> 'aguardando_revisao' THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'invalid_laudo_state';
  END IF;

  UPDATE public.laudos_pdf AS l
  SET
    resultado_ia_original = l.resultado_ia,
    resultado_ia = NULL,
    status = 'erro',
    erro_ia = 'review_rejected',
    reviewed_at = NULL,
    reviewed_by = NULL
  WHERE l.id = p_laudo_id
    AND l.clinic_id = p_clinic_id
    AND l.status = 'aguardando_revisao';

  RETURN QUERY SELECT 'rejected'::text, p_laudo_id;
END;
$function$;

ALTER FUNCTION private.reject_laudo_ia_review(uuid, uuid, uuid) OWNER TO postgres;
REVOKE ALL ON FUNCTION private.reject_laudo_ia_review(uuid, uuid, uuid)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.reject_laudo_ia_review(uuid, uuid, uuid)
  TO service_role;

CREATE OR REPLACE FUNCTION public.reject_laudo_ia_review(
  p_clinic_id uuid,
  p_actor_user_id uuid,
  p_laudo_id uuid
)
RETURNS TABLE (
  disposition text,
  laudo_id uuid
)
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT *
  FROM private.reject_laudo_ia_review(p_clinic_id, p_actor_user_id, p_laudo_id);
$function$;

ALTER FUNCTION public.reject_laudo_ia_review(uuid, uuid, uuid) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.reject_laudo_ia_review(uuid, uuid, uuid)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.reject_laudo_ia_review(uuid, uuid, uuid)
  TO service_role;

COMMIT;
