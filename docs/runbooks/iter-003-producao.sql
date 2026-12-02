-- ITER-003 — INSUMO SQL do runbook de aplicação em produção (AC26, parte de
-- banco). Entregue pelo @data-engineer na Onda 1; o runbook em prosa
-- (docs/runbooks/iter-003-aplicacao-producao.md) é da Onda 3 e referencia
-- este arquivo passo a passo.
--
-- NÃO RODE ESTE ARQUIVO INTEIRO. Cada bloco é um passo separado, colado no
-- SQL Editor de produção pelo @devops com o dono acompanhando, na ordem do
-- runbook e só depois de: (0) story ITER-003 Done e (1) confirmação explícita
-- do dono para a janela. Nenhuma credencial, ref de projeto, e-mail ou
-- identificador real aparece aqui: onde for preciso um identificador, há um
-- marcador <...> que o dono preenche na hora e NÃO salva no repositório.
--
-- Os passos destrutivos (PROD-3) estão COMENTADOS: para executá-los, o dono
-- precisa descomentar conscientemente, depois de conferir dependências e
-- exportar o que precisar. PROD-4 (bucket assets) não tem SQL de escrita:
-- a remoção é pela API/painel do Storage.
--
-- Ordem (resumo):
--   P0  pré-condição: Done + confirmação do dono
--   P1  dependência ITER-002 (runbook dela; db push aplica pendentes em ordem)
--   P2  pré-checagens somente leitura (09 + bloco P2 abaixo) -> "pare" se FALHA
--   P3  PROD-2: promover a membership do dono a clinic_admin (escrita mínima)
--   P4  supabase db push (CLI; aplica ITER-002 pendentes + ITER-003 M1..M7:
--       7 migrations, 20261202120000..20261202120600)
--       e, IMEDIATAMENTE, deploy do app que usa as RPCs (janela de baixo uso:
--       entre o push e o deploy o app antigo não salva tutor/paciente)
--   P5  pós-checagens somente leitura (09 + bloco P5)
--   P9  PROD-3 (opcional, destrutivo, com confirmação)
--   P10 PROD-4 (opcional; checagem SQL + remoção pelo Storage)
--   R   rollback: docs/runbooks/iter-003-rollback.sql (como migration nova)

-- ===========================================================================
-- P1 — Dependência da ITER-002 (somente leitura)
-- ===========================================================================
-- Esperado antes da janela: iter002 = 0 (será aplicada junto, pelo runbook
-- docs/runbooks/iter-002-aplicacao-producao.md, com as pré e pós-checagens
-- dela) ou 6 (já aplicada). Qualquer valor entre 1 e 5: PARE (aplicação
-- parcial). iter003 tem de ser 0 (de 7).
BEGIN TRANSACTION READ ONLY;
SET LOCAL statement_timeout = '15s';
SELECT
  (SELECT max(version) FROM supabase_migrations.schema_migrations) AS ultima_migration,
  (SELECT count(*) FROM supabase_migrations.schema_migrations
    WHERE version BETWEEN '20261201120000' AND '20261201120500') AS iter002,
  (SELECT count(*) FROM supabase_migrations.schema_migrations
    WHERE version BETWEEN '20261202120000' AND '20261202120600') AS iter003;
ROLLBACK;

-- ===========================================================================
-- P2 — Pré-checagens (somente leitura)
-- ===========================================================================
-- 1. Rode web/scripts/staging-audit/sql/06, 07, 08 (ITER-000) e 09
--    (09-iter003-blindagem.sql). PARE se qualquer um destes der FALHA:
--      I3-01 policies de storage.objects fora da allowlist -> a M1 ABORTA o
--            db push; investigue a policy no painel antes de seguir.
--      I3-02 policy em outra tabela do schema storage (D2.4) -> pare.
--      I3-03 ativas_sem_admin > 0 -> faça o P3 (PROD-2) antes do push; sem
--            isso a M2 não aborta, mas toda alteração futura de clínica e de
--            membership da clínica sem admin passa a falhar no COMMIT.
--      I3-04 linhas acima dos limites de tamanho -> o VALIDATE da M3 ABORTA
--            o push; trate os registros (pelo app) antes.
-- 2. Bloco complementar abaixo (contagens e booleanos, sem dado identificável).
BEGIN TRANSACTION READ ONLY;
SET LOCAL statement_timeout = '15s';
SELECT
  (SELECT count(*) FROM public.clinics WHERE status = 'active') AS clinicas_ativas,
  (SELECT count(*) FROM public.clinics AS c WHERE c.status = 'active' AND NOT EXISTS (
     SELECT 1 FROM public.clinic_memberships AS m
     WHERE m.clinic_id = c.id AND m.role = 'clinic_admin' AND m.status = 'active')) AS ativas_sem_admin,
  (SELECT count(*) FROM public.clinic_memberships WHERE role = 'recepcao' AND status = 'active') AS recepcao_ativas,
  (SELECT count(*) FROM pg_catalog.pg_policies WHERE schemaname = 'storage' AND tablename = 'objects') AS policies_storage_objects,
  (pg_catalog.to_regprocedure('private.can_access_reserved_laudo_object(text,text[],boolean)') IS NOT NULL) AS helper_storage_existe,
  (pg_catalog.to_regprocedure('private.clinical_actor_role(uuid,uuid)') IS NOT NULL) AS clinical_actor_role_existe,
  (pg_catalog.to_regclass('private.anonymous_rate_limit_windows') IS NOT NULL) AS tabela_rate_limit_anonimo_ja_existe,
  (pg_catalog.to_regprocedure('public.create_tutor(uuid,uuid,jsonb)') IS NOT NULL) AS rpc_create_tutor_ja_existe;
ROLLBACK;
-- Esperado: ativas_sem_admin = 0 depois do P3; policies_storage_objects = 2;
-- helper_storage_existe = true; clinical_actor_role_existe = true SE a
-- ITER-002 já estiver aplicada (se não, ela vem no mesmo push, antes da M4);
-- tabela_rate_limit_anonimo_ja_existe = false; rpc_create_tutor_ja_existe = false.
-- recepcao_ativas: informativo (D6; essas contas perdem a escrita direta de
-- tutores/pets por consequência do D1).

-- ===========================================================================
-- P3 — PROD-2: promover a membership EXISTENTE do dono a clinic_admin
-- ===========================================================================
-- D14 (dono): qual membership vira clinic_admin. Identificação sem PII no
-- repositório: o dono obtém o próprio user_id no painel (Authentication ->
-- Users) e o clinic_id pela consulta 08, cola nos marcadores abaixo na hora
-- e NÃO salva o arquivo preenchido. A escrita é mínima: uma linha, papel
-- vet -> clinic_admin, mesma clínica, membership já ativa. Nada é criado.
-- Funciona antes e depois da M2 (promover não dispara a trigger).
BEGIN;
SET LOCAL statement_timeout = '15s';
SET LOCAL lock_timeout = '3s';

DO $prod2$
DECLARE
  v_clinic_id uuid := '<CLINIC_ID>'::uuid;      -- preencher na hora
  v_user_id uuid := '<OWNER_USER_ID>'::uuid;    -- preencher na hora
  v_updated integer;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.clinics WHERE id = v_clinic_id AND status = 'active') THEN
    RAISE EXCEPTION 'prod2_clinica_nao_ativa';
  END IF;

  UPDATE public.clinic_memberships
  SET role = 'clinic_admin'
  WHERE clinic_id = v_clinic_id
    AND user_id = v_user_id
    AND status = 'active'
    AND role = 'vet';
  GET DIAGNOSTICS v_updated = ROW_COUNT;

  IF v_updated <> 1 THEN
    RAISE EXCEPTION 'prod2_membership_vet_ativa_nao_encontrada (linhas=%)', v_updated;
  END IF;
END;
$prod2$;

-- Conferência dentro da mesma transação; se não for 0, rode ROLLBACK.
SELECT count(*) AS ativas_sem_admin
FROM public.clinics AS c
WHERE c.status = 'active' AND NOT EXISTS (
  SELECT 1 FROM public.clinic_memberships AS m
  WHERE m.clinic_id = c.id AND m.role = 'clinic_admin' AND m.status = 'active');

COMMIT;  -- só se ativas_sem_admin = 0; senão ROLLBACK;

-- Rollback do P3 (só ANTES do db push, ou depois dele se existir outro admin
-- ativo; com a M2 aplicada, rebaixar o último admin é negado por desenho):
--   UPDATE public.clinic_memberships SET role = 'vet'
--   WHERE clinic_id = '<CLINIC_ID>' AND user_id = '<OWNER_USER_ID>' AND role = 'clinic_admin';

-- ===========================================================================
-- P4 — db push (CLI) e deploy imediato do app (ver runbook em prosa)
-- ===========================================================================
-- supabase db push aplica, em ordem, as pendentes: ITER-002 (se faltarem) e
-- ITER-003 M1..M7 (7 migrations). Se a M1 ou a M7 abortarem
-- (storage_policy_drift, DETAIL com os nomes; a M7 também confere o helper
-- private.can_access_reserved_laudo_object) ou a M3 abortar
-- (check_violation), nada da migration que falhou fica aplicado; volte ao P2.
-- A pré-checagem I3-01 do 09 mostra o mesmo resultado que a M7 antes do push.

-- ===========================================================================
-- P5 — Pós-checagens (somente leitura)
-- ===========================================================================
-- 1. Rode 09-iter003-blindagem.sql de novo. Esperado: I3-01..I3-04 OK;
--    I3-06 = 7 de 7; I3-07 'nenhum'; I3-08 = 2; I3-09 = 20; I3-10 = 5;
--    I3-10b = 2 (M7: private.clinic_admin_guard e normalizador do drift).
-- 2. Bloco complementar:
BEGIN TRANSACTION READ ONLY;
SET LOCAL statement_timeout = '15s';
SELECT
  (SELECT count(*) FROM private.storage_policy_drift()) AS storage_drift,
  (SELECT count(*) FROM public.clinics AS c WHERE c.status = 'active' AND NOT EXISTS (
     SELECT 1 FROM public.clinic_memberships AS m
     WHERE m.clinic_id = c.id AND m.role = 'clinic_admin' AND m.status = 'active')) AS ativas_sem_admin,
  pg_catalog.has_function_privilege('authenticated', 'public.create_tutor(uuid,uuid,jsonb)', 'EXECUTE') AS authenticated_executa_create_tutor,
  pg_catalog.has_function_privilege('anon', 'public.consume_anonymous_rate_limit(text,text)', 'EXECUTE') AS anon_executa_rate_limit,
  pg_catalog.has_any_column_privilege('authenticated', 'public.tutores', 'INSERT') AS authenticated_insere_tutores,
  (SELECT count(*) FROM private.anonymous_rate_limit_windows) AS janelas_rate_limit_anonimo,
  pg_catalog.has_table_privilege('service_role', 'private.clinic_admin_guard', 'SELECT') AS service_role_le_guarda_admin;
ROLLBACK;
-- Esperado: storage_drift = 0 (inclui o helper de storage, M7);
-- ativas_sem_admin = 0; os quatro booleanos false;
-- janelas_rate_limit_anonimo: qualquer número (só hashes; informativo).

-- ===========================================================================
-- P9 — PROD-3 (OPCIONAL, DESTRUTIVO, IRREVERSÍVEL SEM BACKUP)
-- ===========================================================================
-- Pré-requisitos: V-02/arquivamento do app legado antes ou junto (enquanto o
-- legado puder recriar a função, a remoção pode não persistir); D15
-- confirmado pelo dono PASSO A PASSO.
-- 9.1 Dependências (somente leitura): 09-iter003-blindagem.sql I3-14 e I3-15
--     e o bloco abaixo. Qualquer dependência fora da própria tabela/função
--     (view, FK de outra tabela, policy de outra tabela, função que a cita):
--     PARE e registre.
BEGIN TRANSACTION READ ONLY;
SET LOCAL statement_timeout = '15s';
SELECT 'subscriptions_linhas' AS item,
       CASE WHEN pg_catalog.to_regclass('public.subscriptions') IS NULL THEN 'tabela ausente'
            ELSE (pg_catalog.xpath('/row/n/text()', pg_catalog.query_to_xml(
                   'SELECT count(*) AS n FROM public.subscriptions', false, true, '')))[1]::text END AS valor
UNION ALL
SELECT 'subscriptions_policies',
       COALESCE((SELECT pg_catalog.string_agg(policyname, ', ') FROM pg_catalog.pg_policies
                 WHERE schemaname = 'public' AND tablename = 'subscriptions'), 'nenhuma')
UNION ALL
SELECT 'subscriptions_fks_entrando',
       COALESCE((SELECT pg_catalog.string_agg(c.conrelid::regclass::text || ':' || c.conname, ', ')
                 FROM pg_catalog.pg_constraint AS c
                 WHERE c.confrelid = pg_catalog.to_regclass('public.subscriptions')), 'nenhuma')
UNION ALL
SELECT 'subscriptions_views_dependentes',
       COALESCE((SELECT pg_catalog.string_agg(DISTINCT v.ev_class::regclass::text, ', ')
                 FROM pg_catalog.pg_depend AS d
                 JOIN pg_catalog.pg_rewrite AS v ON v.oid = d.objid
                 WHERE d.refobjid = pg_catalog.to_regclass('public.subscriptions')
                   AND v.ev_class <> pg_catalog.to_regclass('public.subscriptions')), 'nenhuma')
UNION ALL
SELECT 'funcoes_que_citam_subscriptions',
       COALESCE((SELECT pg_catalog.string_agg(p.oid::regprocedure::text, ', ')
                 FROM pg_catalog.pg_proc AS p JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
                 WHERE n.nspname NOT IN ('pg_catalog', 'information_schema')
                   AND p.prosrc ILIKE '%subscriptions%'), 'nenhuma')
UNION ALL
SELECT 'current_user_is_admin_existe',
       (pg_catalog.to_regprocedure('public.current_user_is_admin()') IS NOT NULL)::text
UNION ALL
SELECT 'policies_que_citam_public_current_user_is_admin',
       COALESCE((SELECT pg_catalog.string_agg(schemaname || '.' || tablename || ':' || policyname, ', ')
                 FROM pg_catalog.pg_policies
                 WHERE (COALESCE(qual, '') || COALESCE(with_check, '')) ~ '(^|[^.a-z_])(public\.)?current_user_is_admin\('
                   AND (COALESCE(qual, '') || COALESCE(with_check, '')) NOT LIKE '%private.current_user_is_admin%'), 'nenhuma')
UNION ALL
SELECT 'funcoes_que_citam_current_user_is_admin',
       COALESCE((SELECT pg_catalog.string_agg(p.oid::regprocedure::text, ', ')
                 FROM pg_catalog.pg_proc AS p JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
                 WHERE n.nspname NOT IN ('pg_catalog', 'information_schema')
                   AND p.proname <> 'current_user_is_admin'
                   AND p.prosrc ~ '(^|[^.a-z_])(public\.)?current_user_is_admin\('), 'nenhuma');
ROLLBACK;
-- 9.2 Exportação: o dono exporta a(s) linha(s) de public.subscriptions pelo
--     painel (Table Editor -> Export CSV) para arquivo FORA do repositório
--     (não há backup acessível no plano Free, STATUS S-05).
-- 9.3 DROP (descomente só com a confirmação do dono, registrada no runbook):
-- BEGIN;
-- SET LOCAL lock_timeout = '3s';
-- DO $prod3$
-- BEGIN
--   IF EXISTS (SELECT 1 FROM pg_catalog.pg_constraint
--              WHERE confrelid = pg_catalog.to_regclass('public.subscriptions')) THEN
--     RAISE EXCEPTION 'prod3_subscriptions_tem_fk_entrando';
--   END IF;
-- END;
-- $prod3$;
-- DROP TABLE IF EXISTS public.subscriptions RESTRICT;
-- DROP FUNCTION IF EXISTS public.current_user_is_admin() RESTRICT;
-- COMMIT;
-- Rollback: NÃO há (sem backup). Só recriação manual a partir do CSV
-- exportado, sem as policies do legado.
-- 9.4 Pós: 09-iter003-blindagem.sql I3-11 e I3-12 = OK ('nao'); se a função
--     reaparecer depois, o legado a recriou (V-02 pendente).

-- ===========================================================================
-- P10 — PROD-4: bucket assets (OPCIONAL)
-- ===========================================================================
-- Somente leitura: confirmar que está vazio. Remoção pela API/painel do
-- Storage (Storage -> assets -> Delete bucket), NUNCA por DELETE direto em
-- tabela do schema storage. Irreversível; só com confirmação do dono.
BEGIN TRANSACTION READ ONLY;
SET LOCAL statement_timeout = '15s';
SELECT
  (SELECT count(*) FROM storage.buckets WHERE id = 'assets') AS bucket_assets_existe,
  (SELECT count(*) FROM storage.buckets WHERE id = 'assets' AND public) AS bucket_assets_publico,
  (SELECT count(*) FROM storage.objects WHERE bucket_id = 'assets') AS objetos_em_assets,
  (SELECT count(*) FROM pg_catalog.pg_policies
    WHERE schemaname = 'storage' AND (COALESCE(qual, '') || COALESCE(with_check, '')) LIKE '%''assets''%') AS policies_citando_assets;
ROLLBACK;
-- Esperado antes de remover: existe = 1, objetos = 0, policies = 0. Objetos
-- > 0 ou policy citando o bucket: PARE. Depois: existe = 0 (09 I3-13 OK).
