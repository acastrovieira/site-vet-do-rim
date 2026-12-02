-- ITER-003 (Sprint 3) — M6: rate limit distribuido para trafego sem sessao
-- (AC20, D10) e escopo novo do contador com sessao para a troca de clinica.
--
-- 1. private.anonymous_rate_limit_windows: contador de janela fixa chaveado
--    por (scope, key_hash). key_hash = HMAC-SHA256(RATE_LIMIT_IP_PEPPER,
--    escopo || IP) em hex minusculo (64), calculado NO SERVIDOR Next. O banco
--    nunca recebe nem guarda IP bruto: a unica coluna de texto alem do escopo
--    e o hash, com CHECK de formato. Sem coluna inet. RLS + FORCE, nenhum
--    GRANT a papel de API (so a funcao SECURITY DEFINER escreve).
-- 2. public.consume_anonymous_rate_limit(p_scope, p_key_hash) -> wrapper
--    SECURITY INVOKER de private.consume_anonymous_rate_limit (SECURITY
--    DEFINER). EXECUTE SO para service_role (a anon key publica nao consegue
--    encher a tabela, T-RL-5); guarda interna exige service_role.
--    Escopos em allowlist: auth_callback 20/60 s, auth_confirm 10/60 s.
--    Escopo desconhecido ou chave fora de ^[0-9a-f]{64}$ -> 22023.
-- 3. private.purge_anonymous_rate_limit_windows(interval): limpeza de janelas
--    antigas, chamada de forma oportunista (5%) pelo consumo e testada de
--    forma deterministica no pgTAP.
-- 4. public.consume_clinical_rate_limit ganha o escopo active_clinic_switch
--    (30/60 s, rota com sessao lab/active-clinic) e passa a search_path = ''
--    (D10; endurecimento do achado P-10.b). Mesma assinatura, mesmo retorno,
--    mesmos GRANTs (CREATE OR REPLACE preserva o ACL).

BEGIN;

CREATE TABLE IF NOT EXISTS private.anonymous_rate_limit_windows (
  scope text NOT NULL,
  key_hash text NOT NULL,
  window_started_at timestamptz NOT NULL,
  request_count integer NOT NULL,
  CONSTRAINT anonymous_rate_limit_windows_pkey PRIMARY KEY (scope, key_hash),
  CONSTRAINT anonymous_rate_limit_windows_scope_check
    CHECK (scope IN ('auth_callback', 'auth_confirm')),
  CONSTRAINT anonymous_rate_limit_windows_key_hash_check
    CHECK (key_hash ~ '^[0-9a-f]{64}$'),
  CONSTRAINT anonymous_rate_limit_windows_request_count_check
    CHECK (request_count > 0)
);

CREATE INDEX IF NOT EXISTS anonymous_rate_limit_windows_expiry_idx
  ON private.anonymous_rate_limit_windows (window_started_at);

ALTER TABLE private.anonymous_rate_limit_windows OWNER TO postgres;
ALTER TABLE private.anonymous_rate_limit_windows ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.anonymous_rate_limit_windows FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.anonymous_rate_limit_windows
  FROM PUBLIC, anon, authenticated, service_role;

COMMENT ON TABLE private.anonymous_rate_limit_windows IS
  'ITER-003 D10: contador de rate limit sem sessao. key_hash = HMAC-SHA256 calculado no servidor; IP bruto nunca e armazenado.';

-- ---------------------------------------------------------------------------
-- Limpeza
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.purge_anonymous_rate_limit_windows(
  p_older_than interval DEFAULT interval '5 minutes'
)
RETURNS integer
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  v_deleted integer;
BEGIN
  IF p_older_than IS NULL OR p_older_than < interval '1 minute' THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_purge_interval';
  END IF;

  DELETE FROM private.anonymous_rate_limit_windows AS w
  WHERE w.window_started_at < pg_catalog.clock_timestamp() - p_older_than;

  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted;
END;
$function$;

ALTER FUNCTION private.purge_anonymous_rate_limit_windows(interval) OWNER TO postgres;
REVOKE ALL ON FUNCTION private.purge_anonymous_rate_limit_windows(interval)
  FROM PUBLIC, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Consumo
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.consume_anonymous_rate_limit(
  p_scope text,
  p_key_hash text
)
RETURNS TABLE (
  allowed boolean,
  retry_after_seconds integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_limit integer;
  v_window_seconds integer;
  v_window_started_at timestamptz;
  v_request_count integer;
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

  CASE p_scope
    WHEN 'auth_callback' THEN v_limit := 20; v_window_seconds := 60;
    WHEN 'auth_confirm' THEN v_limit := 10; v_window_seconds := 60;
    ELSE RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_rate_limit_scope';
  END CASE;

  IF p_key_hash IS NULL OR p_key_hash !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_rate_limit_key';
  END IF;

  IF pg_catalog.random() < 0.05 THEN
    PERFORM private.purge_anonymous_rate_limit_windows(interval '5 minutes');
  END IF;

  INSERT INTO private.anonymous_rate_limit_windows AS rate_limit (
    scope, key_hash, window_started_at, request_count
  ) VALUES (p_scope, p_key_hash, v_now, 1)
  ON CONFLICT (scope, key_hash) DO UPDATE
  SET
    window_started_at = CASE
      WHEN rate_limit.window_started_at + pg_catalog.make_interval(secs => v_window_seconds) <= v_now THEN v_now
      ELSE rate_limit.window_started_at
    END,
    request_count = CASE
      WHEN rate_limit.window_started_at + pg_catalog.make_interval(secs => v_window_seconds) <= v_now THEN 1
      ELSE rate_limit.request_count + 1
    END
  RETURNING rate_limit.window_started_at, rate_limit.request_count
  INTO v_window_started_at, v_request_count;

  IF v_request_count <= v_limit THEN
    RETURN QUERY SELECT true, 0;
    RETURN;
  END IF;

  RETURN QUERY SELECT
    false,
    GREATEST(1, CEIL(EXTRACT(EPOCH FROM (
      (v_window_started_at + pg_catalog.make_interval(secs => v_window_seconds)) - v_now
    )))::integer);
END;
$function$;

ALTER FUNCTION private.consume_anonymous_rate_limit(text, text) OWNER TO postgres;
REVOKE ALL ON FUNCTION private.consume_anonymous_rate_limit(text, text)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.consume_anonymous_rate_limit(text, text)
  TO service_role;

CREATE OR REPLACE FUNCTION public.consume_anonymous_rate_limit(
  p_scope text,
  p_key_hash text
)
RETURNS TABLE (
  allowed boolean,
  retry_after_seconds integer
)
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT *
  FROM private.consume_anonymous_rate_limit(p_scope, p_key_hash);
$function$;

ALTER FUNCTION public.consume_anonymous_rate_limit(text, text) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.consume_anonymous_rate_limit(text, text)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.consume_anonymous_rate_limit(text, text)
  TO service_role;

-- ---------------------------------------------------------------------------
-- Contador com sessao: escopo novo active_clinic_switch e search_path vazio.
-- Corpo identico ao de 20261118120000 fora isso (nomes qualificados).
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.consume_clinical_rate_limit(p_scope text)
RETURNS TABLE (
  allowed boolean,
  retry_after_seconds integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor_user_id uuid := auth.uid();
  v_limit integer;
  v_window_seconds integer;
  v_window_started_at timestamptz;
  v_request_count integer;
  v_now timestamptz := pg_catalog.clock_timestamp();
BEGIN
  IF v_actor_user_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '28000', MESSAGE = 'unauthenticated';
  END IF;

  IF pg_catalog.random() < 0.05 THEN
    DELETE FROM private.clinical_rate_limit_windows AS w
    WHERE w.window_started_at < v_now - interval '5 minutes';
  END IF;

  CASE p_scope
    WHEN 'laudo_reserve' THEN v_limit := 10; v_window_seconds := 60;
    WHEN 'laudo_abandon' THEN v_limit := 10; v_window_seconds := 60;
    WHEN 'laudo_local_extraction' THEN v_limit := 20; v_window_seconds := 60;
    WHEN 'laudo_ai_parse' THEN v_limit := 5; v_window_seconds := 60;
    WHEN 'lab_export' THEN v_limit := 30; v_window_seconds := 60;
    WHEN 'pets_mutation' THEN v_limit := 30; v_window_seconds := 60;
    WHEN 'tutores_mutation' THEN v_limit := 30; v_window_seconds := 60;
    WHEN 'profile_mutation' THEN v_limit := 10; v_window_seconds := 60;
    WHEN 'active_clinic_switch' THEN v_limit := 30; v_window_seconds := 60;
    ELSE RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_rate_limit_scope';
  END CASE;

  INSERT INTO private.clinical_rate_limit_windows AS rate_limit (
    scope, actor_user_id, window_started_at, request_count
  ) VALUES (p_scope, v_actor_user_id, v_now, 1)
  ON CONFLICT (scope, actor_user_id) DO UPDATE
  SET
    window_started_at = CASE
      WHEN rate_limit.window_started_at + pg_catalog.make_interval(secs => v_window_seconds) <= v_now THEN v_now
      ELSE rate_limit.window_started_at
    END,
    request_count = CASE
      WHEN rate_limit.window_started_at + pg_catalog.make_interval(secs => v_window_seconds) <= v_now THEN 1
      ELSE rate_limit.request_count + 1
    END
  RETURNING rate_limit.window_started_at, rate_limit.request_count
  INTO v_window_started_at, v_request_count;

  IF v_request_count <= v_limit THEN
    RETURN QUERY SELECT true, 0;
    RETURN;
  END IF;

  RETURN QUERY SELECT
    false,
    GREATEST(1, CEIL(EXTRACT(EPOCH FROM (
      (v_window_started_at + pg_catalog.make_interval(secs => v_window_seconds)) - v_now
    )))::integer);
END;
$function$;

ALTER FUNCTION public.consume_clinical_rate_limit(text) OWNER TO postgres;

COMMIT;
