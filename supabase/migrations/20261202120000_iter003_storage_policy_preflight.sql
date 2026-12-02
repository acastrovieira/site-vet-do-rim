-- ITER-003 (Sprint 3) — M1: allowlist das policies de storage.objects (AC4, D2).
--
-- Cria a checagem reutilizavel de drift das policies de storage.objects e
-- ABORTA a migration se o banco divergir da lista aprovada (P-07):
--   reserved_upload_laudos  INSERT  TO authenticated  PERMISSIVE
--   reserved_read_laudos    SELECT  TO authenticated  PERMISSIVE
--
-- A comparacao nao e so por nome: comando, papeis, PERMISSIVE e a expressao
-- (USING / WITH CHECK) precisam ser exatamente as aprovadas em
-- 20260718120000_laudo_upload_reservation.sql (comparadas sem espacos), para
-- pegar uma policy aprovada reescrita com corpo frouxo (ex.: USING (true) ou
-- "... OR true"). Tambem acusa storage.objects sem RLS.
--
-- A funcao devolve SO rotulos com nomes de policy (sem expressao, sem dado de
-- linha). Policies em outras tabelas do schema storage nao abortam esta
-- migration (D2.4): ficam na pre-checagem do runbook e no verificador
-- web/scripts/staging-audit/sql/09-iter003-blindagem.sql.
--
-- Nenhum DROP, nenhum dado alterado. Replay local/CI: banco limpo, passa.

BEGIN;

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
      pg_catalog.regexp_replace(COALESCE(p.qual, ''), '\s+', '', 'g') AS qual_ns,
      pg_catalog.regexp_replace(COALESCE(p.with_check, ''), '\s+', '', 'g') AS check_ns
    FROM pg_catalog.pg_policies AS p
    WHERE p.schemaname = 'storage'
      AND p.tablename = 'objects'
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
        c.qual_ns IS DISTINCT FROM pg_catalog.regexp_replace(a.expr, '\s+', '', 'g')
        OR c.check_ns <> ''
      )
    )
    OR (
      a.expr_kind = 'with_check'
      AND (
        c.check_ns IS DISTINCT FROM pg_catalog.regexp_replace(a.expr, '\s+', '', 'g')
        OR c.qual_ns <> ''
      )
    )
  UNION ALL
  SELECT 'rls_disabled:storage.objects'
  FROM pg_catalog.pg_class AS r
  WHERE r.oid = 'storage.objects'::regclass
    AND NOT r.relrowsecurity
  ORDER BY 1;
$function$;

ALTER FUNCTION private.storage_policy_drift() OWNER TO postgres;
REVOKE ALL ON FUNCTION private.storage_policy_drift()
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.storage_policy_drift()
  TO service_role;

-- Aborto reutilizavel: a migration e o pgTAP chamam a mesma funcao.
CREATE OR REPLACE FUNCTION private.assert_storage_policy_allowlist()
RETURNS void
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  v_drift text;
BEGIN
  SELECT pg_catalog.string_agg(d, ', ' ORDER BY d)
  INTO v_drift
  FROM private.storage_policy_drift() AS d;

  IF v_drift IS NOT NULL THEN
    RAISE EXCEPTION USING
      ERRCODE = 'P0001',
      MESSAGE = 'storage_policy_drift',
      DETAIL = v_drift,
      HINT = 'storage.objects must have exactly reserved_upload_laudos and reserved_read_laudos as approved (ITER-003 D2).';
  END IF;
END;
$function$;

ALTER FUNCTION private.assert_storage_policy_allowlist() OWNER TO postgres;
REVOKE ALL ON FUNCTION private.assert_storage_policy_allowlist()
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.assert_storage_policy_allowlist()
  TO service_role;

-- Preflight: aborta a migration (e o db push) se houver drift.
DO $preflight$
BEGIN
  PERFORM private.assert_storage_policy_allowlist();
END;
$preflight$;

COMMIT;
