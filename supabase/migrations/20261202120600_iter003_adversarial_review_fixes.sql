-- ITER-003 (Sprint 3) — M7: correcoes de banco da revisao adversarial
-- (docs/security/ITER-003-revisao-adversarial.md: ADV-01, ADV-06, ADV-08 e
-- ADV-09 INFO-b). Migration NOVA: 20261202120000-120500 ja foram publicadas
-- e sao append-only.
--
-- 1. ADV-01 — corrida em REPEATABLE READ na regra "clinica ativa exige admin".
--    O FOR UPDATE da linha da clinica serializa, mas em RR o snapshot e o do
--    inicio da transacao e a linha da clinica nao foi MODIFICADA pela outra
--    transacao: sem erro de serializacao, o NOT EXISTS ainda ve o admin que a
--    outra removeu e as duas commitam (clinica ativa com 0 admin).
--    Correcao: depois do lock, a funcao da trigger GRAVA uma linha de guarda
--    por clinica (private.clinic_admin_guard, upsert que incrementa version).
--    Duas transacoes que passam pela regra na mesma clinica passam a ter
--    conflito de ESCRITA na mesma linha: em RR/SERIALIZABLE a segunda falha
--    com 40001 (could not serialize access due to concurrent update), em
--    READ COMMITTED ela espera, re-le com snapshot novo e falha com 23514.
--    Por que nao "UPDATE public.clinics SET atualizado_em = atualizado_em":
--    trg_clinics_updated_at (BEFORE UPDATE, public.handle_updated_at) reescreve
--    atualizado_em = now() em toda remocao/rebaixamento de admin (efeito
--    colateral em dado de negocio). A tabela de guarda nao tem outra trigger.
--    Mantido: sem bypass por sessao/papel; sem aborto sobre dados existentes
--    (a clinica padrao ativa sem admin de 20260718100100 continua igual, a
--    guarda e criada sob demanda); promover vet a clinic_admin (PROD-2) nao
--    dispara a trigger de membership. Custo: em RR/SERIALIZABLE, duas
--    remocoes concorrentes de admins DIFERENTES na mesma clinica (mesmo
--    restando um terceiro) tambem conflitam: a segunda recebe 40001 e deve
--    repetir (semantica normal de RR).
--
-- 2. ADV-06 — preflight de storage.
--    a) a normalizacao removia espaco inclusive dentro de literais
--       ('lau dos' = 'laudos'); agora so remove espaco FORA de literais
--       '...' e de identificadores "..." (private.sql_squash_outside_literals).
--       A expressao de pg_policies ja e canonica (pg_get_expr); a tolerancia a
--       espaco fica so para diferenca de formatacao entre versoes.
--    b) o corpo de private.can_access_reserved_laudo_object (de onde vem a
--       autorizacao real das duas policies) passa a ser verificado: md5 do
--       corpo (prosrc) normalizado, LANGUAGE sql, STABLE, SECURITY DEFINER,
--       search_path vazio, dono postgres, retorno boolean, EXECUTE para
--       authenticated e NAO para anon/PUBLIC. Qualquer divergencia ->
--       'altered:private.can_access_reserved_laudo_object'; funcao ausente ->
--       'missing:private.can_access_reserved_laudo_object'.
--       EXECUTE para authenticated (ADV-09 INFO-d) e NECESSARIO: a expressao
--       de policy roda com os privilegios de quem consulta (authenticated);
--       sem EXECUTE, toda leitura/upload em storage.objects falha com 42501.
--       A funcao so devolve booleano e recusa objeto de outra clinica.
--    O preflight (assert_storage_policy_allowlist) roda de novo no fim desta
--    migration: se o helper em producao divergir do aprovado, o db push
--    aborta. A pre-checagem I3-12 de web/scripts/staging-audit/sql/
--    09-iter003-blindagem.sql mostra o mesmo resultado ANTES do push.
--
-- 3. ADV-08 — texto obrigatorio invisivel. private.tenant_payload_text passa
--    a tratar como VAZIO o valor sem nenhum caractere visivel (so espacos
--    Unicode, controles C0/C1 e caracteres de formatacao/invisiveis como
--    U+200B..U+200F, U+2060..U+206F, U+FEFF, U+00AD, U+034F, U+180E,
--    preenchedores Hangul, U+2800, tags U+E0000..U+E007F): obrigatorio ->
--    22023 invalid_field (DETAIL = nome do campo, contrato inalterado);
--    opcional -> NULL. Valor com algum caractere visivel continua sendo
--    gravado como antes (btrim de espacos nas pontas). Mesma assinatura,
--    IMMUTABLE, SECURITY INVOKER, search_path vazio, sem EXECUTE para papel
--    de API.
--
-- 4. ADV-09 INFO-b — 22023 unknown_field deixa de ecoar a chave enviada pelo
--    cliente no DETAIL (podia carregar PII). DETAIL agora e fixo:
--    'payload_key_not_allowed'. As rotas nao leem details.
--
-- Nenhum DROP, nenhum dado alterado. Reversao: docs/runbooks/iter-003-rollback.sql.

BEGIN;

-- ===========================================================================
-- 1. ADV-01
-- ===========================================================================
CREATE TABLE IF NOT EXISTS private.clinic_admin_guard (
  clinic_id uuid NOT NULL,
  version bigint NOT NULL DEFAULT 1,
  CONSTRAINT clinic_admin_guard_pkey PRIMARY KEY (clinic_id),
  CONSTRAINT clinic_admin_guard_clinic_id_fkey
    FOREIGN KEY (clinic_id) REFERENCES public.clinics (id) ON DELETE CASCADE,
  CONSTRAINT clinic_admin_guard_version_check CHECK (version > 0)
);

ALTER TABLE private.clinic_admin_guard OWNER TO postgres;
ALTER TABLE private.clinic_admin_guard ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.clinic_admin_guard FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.clinic_admin_guard
  FROM PUBLIC, anon, authenticated, service_role;

COMMENT ON TABLE private.clinic_admin_guard IS
  'ITER-003 ADV-01: linha de guarda por clinica gravada por private.enforce_active_clinic_admin para transformar a checagem de admin em conflito de escrita (RR/SERIALIZABLE -> 40001). Sem dado de negocio; nenhum papel de API acessa.';

CREATE OR REPLACE FUNCTION private.enforce_active_clinic_admin()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_clinic_id uuid;
  v_status text;
BEGIN
  IF TG_TABLE_SCHEMA = 'public' AND TG_TABLE_NAME = 'clinics' THEN
    v_clinic_id := NEW.id;
  ELSIF TG_TABLE_SCHEMA = 'public' AND TG_TABLE_NAME = 'clinic_memberships' THEN
    v_clinic_id := OLD.clinic_id;
  ELSE
    RAISE EXCEPTION USING ERRCODE = '39P01', MESSAGE = 'unexpected_trigger_table';
  END IF;

  SELECT c.status
  INTO v_status
  FROM public.clinics AS c
  WHERE c.id = v_clinic_id
  FOR UPDATE;

  IF NOT FOUND OR v_status IS DISTINCT FROM 'active' THEN
    RETURN NULL;
  END IF;

  -- Conflito de escrita (ADV-01): toda transacao que passa por esta regra na
  -- mesma clinica grava a mesma linha. Em REPEATABLE READ/SERIALIZABLE a
  -- segunda recebe 40001; em READ COMMITTED espera a primeira e o NOT EXISTS
  -- abaixo (comando seguinte, snapshot novo) enxerga a remocao dela.
  INSERT INTO private.clinic_admin_guard AS g (clinic_id, version)
  VALUES (v_clinic_id, 1)
  ON CONFLICT (clinic_id) DO UPDATE
  SET version = g.version + 1;

  IF NOT EXISTS (
    SELECT 1
    FROM public.clinic_memberships AS m
    WHERE m.clinic_id = v_clinic_id
      AND m.role = 'clinic_admin'
      AND m.status = 'active'
  ) THEN
    RAISE EXCEPTION USING
      ERRCODE = '23514',
      MESSAGE = 'active_clinic_requires_admin';
  END IF;

  RETURN NULL;
END;
$function$;

ALTER FUNCTION private.enforce_active_clinic_admin() OWNER TO postgres;
REVOKE ALL ON FUNCTION private.enforce_active_clinic_admin()
  FROM PUBLIC, anon, authenticated, service_role;

-- ===========================================================================
-- 2. ADV-06
-- ===========================================================================
-- Remove espaco em branco FORA de literais '...' e identificadores "..."
-- (aspas dobradas tratadas). Usada para comparar expressoes de policy e o
-- corpo do helper de storage sem depender de formatacao.
CREATE OR REPLACE FUNCTION private.sql_squash_outside_literals(p_sql text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT COALESCE((
    SELECT pg_catalog.string_agg(
      CASE
        WHEN r.m[1] ~ '^[''"]' THEN r.m[1]
        ELSE pg_catalog.regexp_replace(r.m[1], '\s+', '', 'g')
      END,
      '' ORDER BY r.ord
    )
    FROM pg_catalog.regexp_matches(
      COALESCE(p_sql, ''),
      '(''(?:[^'']|'''')*''|"(?:[^"]|"")*"|[^''"]+)',
      'g'
    ) WITH ORDINALITY AS r(m, ord)
  ), '');
$function$;

ALTER FUNCTION private.sql_squash_outside_literals(text) OWNER TO postgres;
REVOKE ALL ON FUNCTION private.sql_squash_outside_literals(text)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.sql_squash_outside_literals(text)
  TO service_role;

CREATE OR REPLACE FUNCTION private.storage_policy_drift()
RETURNS SETOF text
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $function$
  WITH approved (policyname, cmd, expr_kind, expr) AS (
    VALUES
      (
        'reserved_upload_laudos'::text,
        'INSERT'::text,
        'with_check'::text,
        '((bucket_id = ''laudos''::text) AND private.can_access_reserved_laudo_object(name, ARRAY[''vet''::text, ''clinic_admin''::text], true))'::text
      ),
      (
        'reserved_read_laudos'::text,
        'SELECT'::text,
        'qual'::text,
        '((bucket_id = ''laudos''::text) AND private.can_access_reserved_laudo_object(name, ARRAY[''vet''::text, ''clinic_admin''::text], false))'::text
      )
  ),
  current_policies AS (
    SELECT
      p.policyname::text AS policyname,
      p.cmd::text AS cmd,
      p.permissive::text AS permissive,
      p.roles::text[] AS roles,
      private.sql_squash_outside_literals(p.qual) AS qual_ns,
      private.sql_squash_outside_literals(p.with_check) AS check_ns
    FROM pg_catalog.pg_policies AS p
    WHERE p.schemaname = 'storage'
      AND p.tablename = 'objects'
  ),
  helper AS (
    SELECT
      pg_catalog.to_regprocedure(
        'private.can_access_reserved_laudo_object(text, text[], boolean)'
      ) AS oid
  )
  SELECT 'unexpected:' || c.policyname
  FROM current_policies AS c
  WHERE NOT EXISTS (SELECT 1 FROM approved AS a WHERE a.policyname = c.policyname)
  UNION ALL
  SELECT 'missing:' || a.policyname
  FROM approved AS a
  WHERE NOT EXISTS (SELECT 1 FROM current_policies AS c WHERE c.policyname = a.policyname)
  UNION ALL
  SELECT 'altered:' || c.policyname
  FROM current_policies AS c
  JOIN approved AS a ON a.policyname = c.policyname
  WHERE c.cmd IS DISTINCT FROM a.cmd
    OR c.permissive IS DISTINCT FROM 'PERMISSIVE'
    OR c.roles IS DISTINCT FROM ARRAY['authenticated']::text[]
    OR (
      a.expr_kind = 'qual'
      AND (
        c.qual_ns IS DISTINCT FROM private.sql_squash_outside_literals(a.expr)
        OR c.check_ns <> ''
      )
    )
    OR (
      a.expr_kind = 'with_check'
      AND (
        c.check_ns IS DISTINCT FROM private.sql_squash_outside_literals(a.expr)
        OR c.qual_ns <> ''
      )
    )
  UNION ALL
  SELECT 'rls_disabled:storage.objects'
  FROM pg_catalog.pg_class AS r
  WHERE r.oid = 'storage.objects'::regclass
    AND NOT r.relrowsecurity
  UNION ALL
  SELECT 'missing:private.can_access_reserved_laudo_object'
  FROM helper AS h
  WHERE h.oid IS NULL
  UNION ALL
  -- Assinatura aprovada do helper (corpo de
  -- 20261118120000_security_audit_total_hardening.sql). Para mudar o helper
  -- de proposito, atualize este md5 na MESMA migration nova.
  SELECT 'altered:private.can_access_reserved_laudo_object'
  FROM helper AS h
  JOIN pg_catalog.pg_proc AS f ON f.oid = h.oid
  JOIN pg_catalog.pg_language AS l ON l.oid = f.prolang
  WHERE pg_catalog.md5(private.sql_squash_outside_literals(f.prosrc))
          IS DISTINCT FROM 'c994368a58ad4e1aa8411eb3011360da'
    OR l.lanname IS DISTINCT FROM 'sql'
    OR f.provolatile IS DISTINCT FROM 's'
    OR NOT f.prosecdef
    OR f.prorettype IS DISTINCT FROM 'boolean'::regtype
    OR pg_catalog.pg_get_userbyid(f.proowner) IS DISTINCT FROM 'postgres'
    OR COALESCE(pg_catalog.array_to_string(f.proconfig, ','), '')
         NOT IN ('search_path=', 'search_path=""', 'search_path=''''')
    OR pg_catalog.has_function_privilege('anon', f.oid, 'EXECUTE')
    OR NOT pg_catalog.has_function_privilege('authenticated', f.oid, 'EXECUTE')
  ORDER BY 1;
$function$;

ALTER FUNCTION private.storage_policy_drift() OWNER TO postgres;
REVOKE ALL ON FUNCTION private.storage_policy_drift()
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.storage_policy_drift()
  TO service_role;

-- ===========================================================================
-- 3. ADV-08
-- ===========================================================================
CREATE OR REPLACE FUNCTION private.tenant_payload_text(
  p_payload jsonb,
  p_key text,
  p_required boolean,
  p_max_length integer
)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  v_type text := pg_catalog.jsonb_typeof(p_payload -> p_key);
  v_value text;
BEGIN
  IF v_type IS NULL OR v_type = 'null' THEN
    v_value := NULL;
  ELSIF v_type = 'string' THEN
    v_value := NULLIF(pg_catalog.btrim(p_payload ->> p_key), '');
  ELSE
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_field', DETAIL = p_key;
  END IF;

  -- ADV-08: sem nenhum caractere visivel = vazio. A classe lista espacos
  -- Unicode, controles C0/C1 e caracteres invisiveis/de formatacao.
  IF v_value IS NOT NULL
     AND v_value !~ '[^\s\u0001-\u001F\u007F- ­͏؜ᅟᅠ ᠎ -‏ -  -⁯⠀　ㅤ﻿ﾠ￹-￻\U000E0000-\U000E007F]'
  THEN
    v_value := NULL;
  END IF;

  IF p_required AND v_value IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_field', DETAIL = p_key;
  END IF;

  -- Mesmo limite do CHECK da tabela, checado ANTES do INSERT/UPDATE: o erro
  -- de CHECK do Postgres traria a linha inteira no DETAIL ("Failing row
  -- contains ..."), com PII; aqui o DETAIL e so o nome do campo.
  IF v_value IS NOT NULL AND pg_catalog.char_length(v_value) > p_max_length THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'field_too_long', DETAIL = p_key;
  END IF;

  RETURN v_value;
END;
$function$;

ALTER FUNCTION private.tenant_payload_text(jsonb, text, boolean, integer) OWNER TO postgres;
REVOKE ALL ON FUNCTION private.tenant_payload_text(jsonb, text, boolean, integer)
  FROM PUBLIC, anon, authenticated, service_role;

-- ===========================================================================
-- 4. ADV-09 INFO-b
-- ===========================================================================
CREATE OR REPLACE FUNCTION private.assert_tenant_payload_keys(
  p_payload jsonb,
  p_allowed text[]
)
RETURNS void
LANGUAGE plpgsql
IMMUTABLE
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  v_key text;
BEGIN
  IF p_payload IS NULL OR pg_catalog.jsonb_typeof(p_payload) <> 'object' THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_request';
  END IF;

  FOR v_key IN SELECT k FROM pg_catalog.jsonb_object_keys(p_payload) AS k ORDER BY 1 LOOP
    -- forbidden_field: DETAIL vem de lista fixa do servidor (nao do cliente).
    IF v_key IN ('id', 'clinic_id', 'created_by', 'data_obito', 'criado_em', 'atualizado_em') THEN
      RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'forbidden_field', DETAIL = v_key;
    END IF;
    -- unknown_field: a chave e texto livre do cliente (pode carregar PII);
    -- nao e ecoada.
    IF NOT (v_key = ANY (p_allowed)) THEN
      RAISE EXCEPTION USING
        ERRCODE = '22023',
        MESSAGE = 'unknown_field',
        DETAIL = 'payload_key_not_allowed';
    END IF;
  END LOOP;
END;
$function$;

ALTER FUNCTION private.assert_tenant_payload_keys(jsonb, text[]) OWNER TO postgres;
REVOKE ALL ON FUNCTION private.assert_tenant_payload_keys(jsonb, text[])
  FROM PUBLIC, anon, authenticated, service_role;

-- ===========================================================================
-- Preflight de storage de novo, agora com o helper verificado: aborta a
-- migration (e o db push) se houver drift.
-- ===========================================================================
DO $preflight$
BEGIN
  PERFORM private.assert_storage_policy_allowlist();
END;
$preflight$;

COMMIT;
