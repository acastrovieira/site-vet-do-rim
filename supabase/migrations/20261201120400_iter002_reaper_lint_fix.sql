-- ITER-002 (Sprint 2) — ajuste forward do reaper apontado por
-- `supabase db lint --level warning` (plpgsql_check: "never read variable
-- v_release" em private.recover_expired_laudo_claims).
--
-- 20261201120200 ja foi publicada no branch (checkpoint), entao nao e editada
-- (append-only): esta migration so troca `SELECT ... INTO v_release` por
-- `PERFORM`, com mesma assinatura, mesmo tipo de retorno e mesmo
-- comportamento. Grants reafirmados (CREATE OR REPLACE os preserva).

BEGIN;

CREATE OR REPLACE FUNCTION private.recover_expired_laudo_claims(p_limit integer DEFAULT 100)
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

      PERFORM 1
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

COMMIT;
