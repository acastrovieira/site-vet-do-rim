-- ==========================================================================
-- 20261202120100  iter003_active_clinic_requires_admin
-- origem: supabase/migrations/20261202120100_iter003_active_clinic_requires_admin.sql @ dd392a3
-- sha256 do arquivo: 165914576a22a46a71489e1c3cd186b3bb250daca2ac0851b5f06484db073c77
-- ==========================================================================
BEGIN;
SET LOCAL lock_timeout = '5s';
DO $ops001$
DECLARE
  v_b64 constant text := '
CkNSRUFURSBPUiBSRVBMQUNFIEZVTkNUSU9OIHByaXZhdGUuZW5mb3JjZV9hY3RpdmVfY2xpbmlj
X2FkbWluKCkKUkVUVVJOUyB0cmlnZ2VyCkxBTkdVQUdFIHBscGdzcWwKU0VDVVJJVFkgREVGSU5F
UgpTRVQgc2VhcmNoX3BhdGggPSAnJwpBUyAkZnVuY3Rpb24kCkRFQ0xBUkUKICB2X2NsaW5pY19p
ZCB1dWlkOwogIHZfc3RhdHVzIHRleHQ7CkJFR0lOCiAgSUYgVEdfVEFCTEVfU0NIRU1BID0gJ3B1
YmxpYycgQU5EIFRHX1RBQkxFX05BTUUgPSAnY2xpbmljcycgVEhFTgogICAgdl9jbGluaWNfaWQg
Oj0gTkVXLmlkOwogIEVMU0lGIFRHX1RBQkxFX1NDSEVNQSA9ICdwdWJsaWMnIEFORCBUR19UQUJM
RV9OQU1FID0gJ2NsaW5pY19tZW1iZXJzaGlwcycgVEhFTgogICAgdl9jbGluaWNfaWQgOj0gT0xE
LmNsaW5pY19pZDsKICBFTFNFCiAgICBSQUlTRSBFWENFUFRJT04gVVNJTkcgRVJSQ09ERSA9ICcz
OVAwMScsIE1FU1NBR0UgPSAndW5leHBlY3RlZF90cmlnZ2VyX3RhYmxlJzsKICBFTkQgSUY7Cgog
IFNFTEVDVCBjLnN0YXR1cwogIElOVE8gdl9zdGF0dXMKICBGUk9NIHB1YmxpYy5jbGluaWNzIEFT
IGMKICBXSEVSRSBjLmlkID0gdl9jbGluaWNfaWQKICBGT1IgVVBEQVRFOwoKICBJRiBOT1QgRk9V
TkQgT1Igdl9zdGF0dXMgSVMgRElTVElOQ1QgRlJPTSAnYWN0aXZlJyBUSEVOCiAgICBSRVRVUk4g
TlVMTDsKICBFTkQgSUY7CgogIElGIE5PVCBFWElTVFMgKAogICAgU0VMRUNUIDEKICAgIEZST00g
cHVibGljLmNsaW5pY19tZW1iZXJzaGlwcyBBUyBtCiAgICBXSEVSRSBtLmNsaW5pY19pZCA9IHZf
Y2xpbmljX2lkCiAgICAgIEFORCBtLnJvbGUgPSAnY2xpbmljX2FkbWluJwogICAgICBBTkQgbS5z
dGF0dXMgPSAnYWN0aXZlJwogICkgVEhFTgogICAgUkFJU0UgRVhDRVBUSU9OIFVTSU5HCiAgICAg
IEVSUkNPREUgPSAnMjM1MTQnLAogICAgICBNRVNTQUdFID0gJ2FjdGl2ZV9jbGluaWNfcmVxdWly
ZXNfYWRtaW4nOwogIEVORCBJRjsKCiAgUkVUVVJOIE5VTEw7CkVORDsKJGZ1bmN0aW9uJDsKCkFM
VEVSIEZVTkNUSU9OIHByaXZhdGUuZW5mb3JjZV9hY3RpdmVfY2xpbmljX2FkbWluKCkgT1dORVIg
VE8gcG9zdGdyZXM7ClJFVk9LRSBBTEwgT04gRlVOQ1RJT04gcHJpdmF0ZS5lbmZvcmNlX2FjdGl2
ZV9jbGluaWNfYWRtaW4oKQogIEZST00gUFVCTElDLCBhbm9uLCBhdXRoZW50aWNhdGVkLCBzZXJ2
aWNlX3JvbGU7CgpDUkVBVEUgQ09OU1RSQUlOVCBUUklHR0VSIGN0cmdfY2xpbmljc19hY3RpdmVf
cmVxdWlyZXNfYWRtaW4KICBBRlRFUiBJTlNFUlQgT1IgVVBEQVRFIE9GIHN0YXR1cyBPTiBwdWJs
aWMuY2xpbmljcwogIERFRkVSUkFCTEUgSU5JVElBTExZIERFRkVSUkVECiAgRk9SIEVBQ0ggUk9X
CiAgV0hFTiAoTkVXLnN0YXR1cyA9ICdhY3RpdmUnKQogIEVYRUNVVEUgRlVOQ1RJT04gcHJpdmF0
ZS5lbmZvcmNlX2FjdGl2ZV9jbGluaWNfYWRtaW4oKTsKCkNSRUFURSBDT05TVFJBSU5UIFRSSUdH
RVIgY3RyZ19tZW1iZXJzaGlwc19rZWVwX2FjdGl2ZV9hZG1pbgogIEFGVEVSIFVQREFURSBPUiBE
RUxFVEUgT04gcHVibGljLmNsaW5pY19tZW1iZXJzaGlwcwogIERFRkVSUkFCTEUgSU5JVElBTExZ
IERFRkVSUkVECiAgRk9SIEVBQ0ggUk9XCiAgV0hFTiAoT0xELnJvbGUgPSAnY2xpbmljX2FkbWlu
JyBBTkQgT0xELnN0YXR1cyA9ICdhY3RpdmUnKQogIEVYRUNVVEUgRlVOQ1RJT04gcHJpdmF0ZS5l
bmZvcmNlX2FjdGl2ZV9jbGluaWNfYWRtaW4oKTsKCg==
';
  v_raw bytea;
BEGIN
  IF EXISTS (SELECT 1 FROM supabase_migrations.schema_migrations WHERE version = '20261202120100') THEN
    RAISE NOTICE 'ops001: % ja registrada; pulando', '20261202120100';
    RETURN;
  END IF;
  IF (SELECT max(version) FROM supabase_migrations.schema_migrations) IS DISTINCT FROM '20261202120000' THEN
    RAISE EXCEPTION 'ops001_ordem: a ultima migration registrada nao e 20261202120000; a 20261202120100 nao foi aplicada';
  END IF;
IF EXISTS (SELECT 1 FROM public.clinics AS c WHERE c.status = 'active' AND NOT EXISTS (
     SELECT 1 FROM public.clinic_memberships AS m
     WHERE m.clinic_id = c.id AND m.role = 'clinic_admin' AND m.status = 'active')) THEN
  RAISE EXCEPTION 'ops001_precondicao: ha clinica ativa sem clinic_admin; rode o passo 1 (bloco P3) antes';
END IF;
  v_raw := decode(v_b64, 'base64');
  IF encode(sha256(v_raw), 'hex') <> '3e3a55b60963ae0c419c5281d27724d2ae3d3dfed1519676a3e4b69e2bf74950' THEN
    RAISE EXCEPTION 'ops001_integridade: o texto colado da 20261202120100 nao confere; nada foi aplicado. Copie de novo pelo botao';
  END IF;
  EXECUTE convert_from(v_raw, 'UTF8');
  INSERT INTO supabase_migrations.schema_migrations (version, name, statements)
  SELECT '20261202120100', 'iter003_active_clinic_requires_admin', s.statements
  FROM supabase_migrations.schema_migrations AS s WHERE s.version = '20261202120000';
END
$ops001$;
COMMIT;

NOTIFY pgrst, 'reload schema';
-- Conferencia (so leitura). Esperado depois das 7: 7 e 20261202120600.
SELECT count(*) FILTER (WHERE version BETWEEN '20261202120000' AND '20261202120600') AS iter003_aplicadas,
       max(version) AS ultima_migration
FROM supabase_migrations.schema_migrations;
