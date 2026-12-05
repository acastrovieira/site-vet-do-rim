-- ==========================================================================
-- 20261202120400  iter003_revoke_direct_writes
-- origem: supabase/migrations/20261202120400_iter003_revoke_direct_writes.sql @ dd392a3
-- sha256 do arquivo: 60ecf8eccb3427a14631591c270c8d6266ea6130d79663ddda9f28c48b7a6ad6
-- ==========================================================================
BEGIN;
SET LOCAL lock_timeout = '5s';
DO $ops001$
DECLARE
  v_b64 constant text := '
ClJFVk9LRSBJTlNFUlQsIFVQREFURSBPTiBUQUJMRQogIHB1YmxpYy50dXRvcmVzLAogIHB1Ymxp
Yy5wZXRzLAogIHB1YmxpYy50cmlhZ2VucywKICBwdWJsaWMuZm9sbG93X3VwcywKICBwdWJsaWMu
Y29sYWJvcmFkb3JlcwpGUk9NIGF1dGhlbnRpY2F0ZWQsIGFub247Cgo=
';
  v_raw bytea;
BEGIN
  IF EXISTS (SELECT 1 FROM supabase_migrations.schema_migrations WHERE version = '20261202120400') THEN
    RAISE NOTICE 'ops001: % ja registrada; pulando', '20261202120400';
    RETURN;
  END IF;
  IF (SELECT max(version) FROM supabase_migrations.schema_migrations) IS DISTINCT FROM '20261202120300' THEN
    RAISE EXCEPTION 'ops001_ordem: a ultima migration registrada nao e 20261202120300; a 20261202120400 nao foi aplicada';
  END IF;
  v_raw := decode(v_b64, 'base64');
  IF encode(sha256(v_raw), 'hex') <> '86cb2b69fba3ec16f9dfb3fb1ffdb21f5b621dbd649ceb35256de41b2d98d6d5' THEN
    RAISE EXCEPTION 'ops001_integridade: o texto colado da 20261202120400 nao confere; nada foi aplicado. Copie de novo pelo botao';
  END IF;
  EXECUTE convert_from(v_raw, 'UTF8');
  INSERT INTO supabase_migrations.schema_migrations (version, name, statements)
  SELECT '20261202120400', 'iter003_revoke_direct_writes', s.statements
  FROM supabase_migrations.schema_migrations AS s WHERE s.version = '20261202120300';
END
$ops001$;
COMMIT;

NOTIFY pgrst, 'reload schema';
-- Conferencia (so leitura). Esperado depois das 7: 7 e 20261202120600.
SELECT count(*) FILTER (WHERE version BETWEEN '20261202120000' AND '20261202120600') AS iter003_aplicadas,
       max(version) AS ultima_migration
FROM supabase_migrations.schema_migrations;
