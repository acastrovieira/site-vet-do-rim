-- ==========================================================================
-- 20261204120000  pets_peso_tres_casas
-- origem: supabase/migrations/20261204120000_pets_peso_tres_casas.sql @ dd392a3
-- sha256 do arquivo: 789ebba0a196b3fd97878a245a8c6a37c3963e10ef04c994207d21dbe0a2e8e1
-- ==========================================================================
BEGIN;
SET LOCAL lock_timeout = '5s';
DO $ops001$
DECLARE
  v_b64 constant text := '
LS0gTEFCLUZJWC0wMDE6IHBlc28gZG8gcGFjaWVudGUgY29tIDMgY2FzYXMgZGVjaW1haXMgKHF1
aWxvcyBlIGdyYW1hcykuCi0tCi0tIGBwZXRzLnBlc29fYXR1YWxgIGVyYSBudW1lcmljKDUsMik6
IG8gYmFuY28gYXJyZWRvbmRhdmEgYSB0ZXJjZWlyYSBjYXNhIGVtCi0tIHNpbGVuY2lvICg0LjEy
NSB2aXJhdmEgNC4xMykuIFBhc3NhIGEgbnVtZXJpYyg2LDMpLiBBIGZhaXhhIGFjZWl0YSBjb250
aW51YQotLSBzZW5kbyBhIGRhcyBSUENzIGBjcmVhdGVfcGV0YCAvIGB1cGRhdGVfcGV0YCAoMC4w
MSBhIDI1MCksIHNlbSBtdWRhbmNhLgotLSBBbGFyZ2FyIGEgZXNjYWxhIG5hbyBhbHRlcmEgbmVu
aHVtIHZhbG9yIGphIGdyYXZhZG8uCgpBTFRFUiBUQUJMRSBwdWJsaWMucGV0cwogIEFMVEVSIENP
TFVNTiBwZXNvX2F0dWFsIFRZUEUgbnVtZXJpYyg2LDMpOwo=
';
  v_raw bytea;
  v_antes text;
  v_depois text;
BEGIN
  IF EXISTS (SELECT 1 FROM supabase_migrations.schema_migrations WHERE version = '20261204120000') THEN
    RAISE NOTICE 'ops001: % ja registrada; pulando', '20261204120000';
    RETURN;
  END IF;
  IF (SELECT max(version) FROM supabase_migrations.schema_migrations) IS DISTINCT FROM '20261202120600' THEN
    RAISE EXCEPTION 'ops001_ordem: a ultima migration registrada nao e 20261202120600; a 20261204120000 nao foi aplicada';
  END IF;
  v_raw := decode(v_b64, 'base64');
  IF encode(sha256(v_raw), 'hex') <> '789ebba0a196b3fd97878a245a8c6a37c3963e10ef04c994207d21dbe0a2e8e1' THEN
    RAISE EXCEPTION 'ops001_integridade: o texto colado da 20261204120000 nao confere; nada foi aplicado. Copie de novo pelo botao';
  END IF;
  SELECT count(*) || ' pacientes, ' || count(p.peso_atual) || ' com peso, soma '
         || (coalesce(sum(p.peso_atual), 0) * 1000)::bigint || ' g, permissoes '
         || coalesce((SELECT a.attacl::text FROM pg_catalog.pg_attribute AS a
                      WHERE a.attrelid = 'public.pets'::regclass AND a.attname = 'peso_atual'
                        AND NOT a.attisdropped), 'nenhuma')
    INTO v_antes FROM public.pets AS p;
  EXECUTE convert_from(v_raw, 'UTF8');
  SELECT count(*) || ' pacientes, ' || count(p.peso_atual) || ' com peso, soma '
         || (coalesce(sum(p.peso_atual), 0) * 1000)::bigint || ' g, permissoes '
         || coalesce((SELECT a.attacl::text FROM pg_catalog.pg_attribute AS a
                      WHERE a.attrelid = 'public.pets'::regclass AND a.attname = 'peso_atual'
                        AND NOT a.attisdropped), 'nenhuma')
    INTO v_depois FROM public.pets AS p;
  IF v_antes IS DISTINCT FROM v_depois THEN
    RAISE EXCEPTION 'ops001_peso: os dados mudaram com a alteracao (antes: %; depois: %); nada foi aplicado', v_antes, v_depois;
  END IF;
  INSERT INTO supabase_migrations.schema_migrations (version, name, statements)
  SELECT '20261204120000', 'pets_peso_tres_casas', s.statements
  FROM supabase_migrations.schema_migrations AS s WHERE s.version = '20261202120600';
END
$ops001$;
COMMIT;

NOTIFY pgrst, 'reload schema';
-- Conferencia (so leitura). Esperado: 20261204120000, 6 e 3.
SELECT (SELECT max(version) FROM supabase_migrations.schema_migrations) AS ultima_migration,
       numeric_precision AS precisao, numeric_scale AS casas
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'pets' AND column_name = 'peso_atual';
