-- ITER-003 (Sprint 3) — AC20 / D10: rate limit distribuido sem sessao.
--
-- Prova: janela fixa (N permitidos, N+1 bloqueado com retry_after >= 1),
-- chaves e escopos independentes, nova janela depois de expirar, escopo e
-- chave invalidos (22023), EXECUTE so para service_role (anon e
-- authenticated -> 42501), guarda interna, tabela fechada, nada de
-- identificavel armazenado (sem inet, so hash hex de 64) e limpeza de
-- janelas antigas (funcao de limpeza chamada de forma deterministica).
-- Tambem cobre o escopo novo active_clinic_switch do contador com sessao.
--
-- As chaves sao hashes sinteticos (repeat de um digito hex); nenhum IP
-- aparece em lugar nenhum. Tudo em BEGIN/ROLLBACK.

BEGIN;
SELECT plan(25);

-- ---------------------------------------------------------------------------
-- Catalogo e privilegios
-- ---------------------------------------------------------------------------
SELECT ok(
  (SELECT relrowsecurity AND relforcerowsecurity FROM pg_class
   WHERE oid = 'private.anonymous_rate_limit_windows'::regclass),
  'tabela do contador sem sessao com RLS e FORCE'
);

SELECT is_empty(
  $$SELECT r || ':' || p FROM unnest(ARRAY['anon', 'authenticated', 'service_role']) AS r
    CROSS JOIN unnest(ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE']) AS p
    WHERE has_table_privilege(r, 'private.anonymous_rate_limit_windows', p)$$,
  'nenhum papel de API tem privilegio na tabela do contador'
);

SELECT is(
  (SELECT string_agg(a.attname || ':' || format_type(a.atttypid, a.atttypmod), ',' ORDER BY a.attnum)
   FROM pg_attribute AS a
   WHERE a.attrelid = 'private.anonymous_rate_limit_windows'::regclass
     AND a.attnum > 0 AND NOT a.attisdropped),
  'scope:text,key_hash:text,window_started_at:timestamp with time zone,request_count:integer',
  'colunas exatas: nada alem de escopo, hash, inicio da janela e contagem (sem inet, sem IP)'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'private.anonymous_rate_limit_windows'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) LIKE '%key_hash%0-9a-f%64%'
  ),
  'CHECK de formato garante que key_hash e hex de 64 (nao cabe IP bruto)'
);

SELECT ok(
  NOT has_function_privilege('anon', 'public.consume_anonymous_rate_limit(text,text)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.consume_anonymous_rate_limit(text,text)', 'EXECUTE')
  AND has_function_privilege('service_role', 'public.consume_anonymous_rate_limit(text,text)', 'EXECUTE'),
  'RPC sem sessao executavel so por service_role'
);

SELECT ok(
  (SELECT p.prosecdef
          AND pg_get_userbyid(p.proowner) = 'postgres'
          AND coalesce(array_to_string(p.proconfig, ','), '') IN ('search_path=', 'search_path=""', 'search_path=''''')
   FROM pg_proc AS p WHERE p.oid = 'private.consume_anonymous_rate_limit(text,text)'::regprocedure)
  AND (SELECT NOT p.prosecdef
   FROM pg_proc AS p WHERE p.oid = 'public.consume_anonymous_rate_limit(text,text)'::regprocedure),
  'nucleo private SECURITY DEFINER com search_path vazio; wrapper public SECURITY INVOKER'
);

SELECT ok(
  NOT has_function_privilege('anon', 'private.purge_anonymous_rate_limit_windows(interval)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'private.purge_anonymous_rate_limit_windows(interval)', 'EXECUTE')
  AND NOT has_function_privilege('service_role', 'private.purge_anonymous_rate_limit_windows(interval)', 'EXECUTE'),
  'limpeza nao executavel por papel de API'
);

-- Tentativas reais.
SET LOCAL ROLE anon;
SELECT throws_ok(
  $$SELECT * FROM public.consume_anonymous_rate_limit('auth_callback', repeat('a', 64))$$,
  '42501', 'permission denied for function consume_anonymous_rate_limit', 'anon nao executa a RPC (a anon key publica nao enche a tabela)');
RESET ROLE;

SELECT set_config('request.jwt.claims',
  '{"sub":"50000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
SET LOCAL ROLE authenticated;
SELECT throws_ok(
  $$SELECT * FROM public.consume_anonymous_rate_limit('auth_callback', repeat('a', 64))$$,
  '42501', 'permission denied for function consume_anonymous_rate_limit', 'authenticated nao executa a RPC');
SELECT throws_ok(
  $$SELECT * FROM private.anonymous_rate_limit_windows$$,
  '42501', 'permission denied for table anonymous_rate_limit_windows', 'authenticated nao le a tabela');
RESET ROLE;

SELECT set_config('request.jwt.claims', '{"role":"authenticated"}', true);
SET LOCAL ROLE service_role;
SELECT throws_ok(
  $$SELECT * FROM public.consume_anonymous_rate_limit('auth_callback', repeat('a', 64))$$,
  '42501', 'service_role_required', 'guarda interna exige claim service_role');
RESET ROLE;

-- ---------------------------------------------------------------------------
-- Comportamento como service_role
-- ---------------------------------------------------------------------------
CREATE TEMP TABLE t_attempts (
  scope text,
  attempt integer,
  allowed boolean,
  retry_after_seconds integer,
  PRIMARY KEY (scope, attempt)
) ON COMMIT DROP;
GRANT ALL ON t_attempts TO service_role, authenticated;

SELECT set_config('request.jwt.claims', '{"role":"service_role"}', true);
SET LOCAL ROLE service_role;

SELECT throws_ok(
  $$SELECT * FROM public.consume_anonymous_rate_limit('login_bruteforce', repeat('a', 64))$$,
  '22023', 'invalid_rate_limit_scope', 'escopo fora da allowlist recusado');
SELECT throws_ok(
  $$SELECT * FROM public.consume_anonymous_rate_limit('auth_callback', '203.0.113.10')$$,
  '22023', 'invalid_rate_limit_key', 'chave que nao e hash hex de 64 (ex.: IP bruto) recusada');
SELECT throws_ok(
  $$SELECT * FROM public.consume_anonymous_rate_limit('auth_callback', repeat('A', 64))$$,
  '22023', 'invalid_rate_limit_key', 'hex maiusculo recusado (formato canonico unico)');
SELECT throws_ok(
  $$SELECT * FROM public.consume_anonymous_rate_limit('auth_callback', NULL)$$,
  '22023', 'invalid_rate_limit_key', 'chave nula recusada');

DO $$
BEGIN
  FOR i IN 1..11 LOOP
    INSERT INTO t_attempts
    SELECT 'auth_confirm', i, r.allowed, r.retry_after_seconds
    FROM public.consume_anonymous_rate_limit('auth_confirm', repeat('b', 64)) AS r;
  END LOOP;
END;
$$;

SELECT is(
  (SELECT count(*) FROM t_attempts WHERE scope = 'auth_confirm' AND allowed),
  10::bigint, 'auth_confirm: 10 requisicoes permitidas na janela');
SELECT ok(
  (SELECT NOT allowed AND retry_after_seconds BETWEEN 1 AND 60
   FROM t_attempts WHERE scope = 'auth_confirm' AND attempt = 11),
  'auth_confirm: a 11a e bloqueada com retry_after entre 1 e 60 s');

SELECT ok(
  (SELECT allowed FROM public.consume_anonymous_rate_limit('auth_confirm', repeat('c', 64))),
  'outra chave no mesmo escopo e independente');
SELECT ok(
  (SELECT allowed FROM public.consume_anonymous_rate_limit('auth_callback', repeat('b', 64))),
  'mesma chave em outro escopo e independente');
RESET ROLE;

-- Janela expira: recua o inicio como postgres (sem sleep).
UPDATE private.anonymous_rate_limit_windows
SET window_started_at = clock_timestamp() - interval '61 seconds'
WHERE scope = 'auth_confirm' AND key_hash = repeat('b', 64);

SET LOCAL ROLE service_role;
SELECT ok(
  (SELECT allowed FROM public.consume_anonymous_rate_limit('auth_confirm', repeat('b', 64))),
  'depois da janela, a mesma chave volta a ser permitida');
RESET ROLE;
SELECT is(
  (SELECT request_count FROM private.anonymous_rate_limit_windows
   WHERE scope = 'auth_confirm' AND key_hash = repeat('b', 64)),
  1, 'nova janela reinicia a contagem');

-- auth_callback: limite 20.
SET LOCAL ROLE service_role;
DO $$
BEGIN
  FOR i IN 1..21 LOOP
    INSERT INTO t_attempts
    SELECT 'auth_callback', i, r.allowed, r.retry_after_seconds
    FROM public.consume_anonymous_rate_limit('auth_callback', repeat('d', 64)) AS r;
  END LOOP;
END;
$$;
RESET ROLE;
SELECT ok(
  (SELECT count(*) FILTER (WHERE allowed) = 20
          AND bool_and(NOT allowed) FILTER (WHERE attempt = 21)
   FROM t_attempts WHERE scope = 'auth_callback'),
  'auth_callback: 20 permitidas, a 21a bloqueada');

-- Limpeza deterministica.
UPDATE private.anonymous_rate_limit_windows
SET window_started_at = clock_timestamp() - interval '10 minutes'
WHERE key_hash = repeat('c', 64);

SELECT is(
  private.purge_anonymous_rate_limit_windows(interval '5 minutes'),
  1, 'limpeza remove so a janela antiga');
SELECT ok(
  NOT EXISTS (SELECT 1 FROM private.anonymous_rate_limit_windows WHERE key_hash = repeat('c', 64))
  AND EXISTS (SELECT 1 FROM private.anonymous_rate_limit_windows WHERE key_hash = repeat('d', 64)),
  'janela antiga sumiu; janela corrente ficou');

-- Escopo novo do contador com sessao (active_clinic_switch, 30/60 s).
SELECT set_config('request.jwt.claims',
  '{"sub":"50000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
SET LOCAL ROLE authenticated;
DO $$
BEGIN
  FOR i IN 1..31 LOOP
    INSERT INTO t_attempts
    SELECT 'active_clinic_switch', i, r.allowed, r.retry_after_seconds
    FROM public.consume_clinical_rate_limit('active_clinic_switch') AS r;
  END LOOP;
END;
$$;
RESET ROLE;
SELECT ok(
  (SELECT count(*) FILTER (WHERE allowed) = 30
          AND bool_and(NOT allowed) FILTER (WHERE attempt = 31)
   FROM t_attempts WHERE scope = 'active_clinic_switch'),
  'consume_clinical_rate_limit: escopo active_clinic_switch com 30 por janela');

SELECT * FROM finish();
ROLLBACK;
