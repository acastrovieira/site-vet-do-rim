-- ITER-003 (Sprint 3) — AC1 / AC10(c): matriz NEGATIVA Vet A x Vet B,
-- COMPORTAMENTAL, com troca real de papel de banco.
--
-- Diferente de tenancy_structural_test.sql (so catalogo), aqui cada persona
-- assume o papel de banco `authenticated` (ou `anon`) com SET LOCAL ROLE e
-- claims sinteticos em request.jwt.claims, e a RLS e os GRANTs sao
-- exercitados de ponta a ponta. Matriz: docs/security/ITER-003-threat-model.md
-- secao 3 (estado com D1 = (i): sem escrita direta de authenticated nas cinco
-- tabelas; o controle positivo de ESCRITA do Vet A e (1) upload no storage
-- como authenticated e (2) a RPC create_tutor como service_role agindo pelo
-- Vet A).
--
-- Guardado por web/tests/unit/tenancy-negative-guard.test.ts (AC2): o arquivo
-- precisa existir, declarar plan( e citar as tabelas da matriz.
--
-- Personas (UUIDs sinteticos; nenhum dado real):
--   clinica A c6000000-0000-4000-8000-00000000000a (ativa)
--   clinica B c6000000-0000-4000-8000-00000000000b (ativa)
--   clinica S c6000000-0000-4000-8000-000000000005 (suspensa desde a criacao)
--   VA vet A ........... 60000000-0000-4000-8000-0000000000a1
--   AA clinic_admin A .. 60000000-0000-4000-8000-0000000000a2
--   RA recepcao A ...... 60000000-0000-4000-8000-0000000000a3
--   MI vet INATIVO A ... 60000000-0000-4000-8000-0000000000a4
--   VB vet B ........... 60000000-0000-4000-8000-0000000000b1
--   AB clinic_admin B .. 60000000-0000-4000-8000-0000000000b2
--   CS vet de S ........ 60000000-0000-4000-8000-0000000000c1
--   SM sem membership .. 60000000-0000-4000-8000-0000000000f1
-- Dados por clinica X (a|b): tutor 61..0X, pet 62..0X, triagem 63..0X,
-- follow-up 64..0X, colaborador ativo 65..0X e inativo 65..10X, laudo pendente
-- 66..0X, laudo concluido 66..10X (+ exam_result_items 67..0X + objeto no
-- storage), evento de obito 68..0X.

BEGIN;
SELECT plan(92);

-- ---------------------------------------------------------------------------
-- Fixtures (como postgres)
-- ---------------------------------------------------------------------------
INSERT INTO auth.users (id, aud, role)
SELECT u::uuid, 'authenticated', 'authenticated'
FROM unnest(ARRAY[
  '60000000-0000-4000-8000-0000000000a1', '60000000-0000-4000-8000-0000000000a2',
  '60000000-0000-4000-8000-0000000000a3', '60000000-0000-4000-8000-0000000000a4',
  '60000000-0000-4000-8000-0000000000b1', '60000000-0000-4000-8000-0000000000b2',
  '60000000-0000-4000-8000-0000000000c1', '60000000-0000-4000-8000-0000000000f1'
]) AS u;

INSERT INTO public.clinics (id, nome, status)
VALUES
  ('c6000000-0000-4000-8000-00000000000a', 'Clinica Sintetica A', 'active'),
  ('c6000000-0000-4000-8000-00000000000b', 'Clinica Sintetica B', 'active'),
  ('c6000000-0000-4000-8000-000000000005', 'Clinica Sintetica S', 'suspended');

INSERT INTO public.clinic_memberships (clinic_id, user_id, role, status)
VALUES
  ('c6000000-0000-4000-8000-00000000000a', '60000000-0000-4000-8000-0000000000a1', 'vet', 'active'),
  ('c6000000-0000-4000-8000-00000000000a', '60000000-0000-4000-8000-0000000000a2', 'clinic_admin', 'active'),
  ('c6000000-0000-4000-8000-00000000000a', '60000000-0000-4000-8000-0000000000a3', 'recepcao', 'active'),
  ('c6000000-0000-4000-8000-00000000000a', '60000000-0000-4000-8000-0000000000a4', 'vet', 'inactive'),
  ('c6000000-0000-4000-8000-00000000000b', '60000000-0000-4000-8000-0000000000b1', 'vet', 'active'),
  ('c6000000-0000-4000-8000-00000000000b', '60000000-0000-4000-8000-0000000000b2', 'clinic_admin', 'active'),
  ('c6000000-0000-4000-8000-000000000005', '60000000-0000-4000-8000-0000000000c1', 'vet', 'active');

-- profiles.role = 'vet' para todos: prova que profiles.role nao abre nada
-- sem membership ativa (SM, MI, CS).
UPDATE public.profiles SET role = 'vet'
WHERE id IN (
  '60000000-0000-4000-8000-0000000000a1', '60000000-0000-4000-8000-0000000000a4',
  '60000000-0000-4000-8000-0000000000b1', '60000000-0000-4000-8000-0000000000c1',
  '60000000-0000-4000-8000-0000000000f1'
);

CREATE TEMP TABLE t_fx (x text PRIMARY KEY, clinic uuid, vet uuid, admin uuid) ON COMMIT DROP;
INSERT INTO t_fx VALUES
  ('a', 'c6000000-0000-4000-8000-00000000000a', '60000000-0000-4000-8000-0000000000a1', '60000000-0000-4000-8000-0000000000a2'),
  ('b', 'c6000000-0000-4000-8000-00000000000b', '60000000-0000-4000-8000-0000000000b1', '60000000-0000-4000-8000-0000000000b2');

INSERT INTO public.tutores (id, nome, telefone, clinic_id, created_by)
SELECT ('61000000-0000-4000-8000-00000000000' || x)::uuid, 'Tutor Sintetico', '00000000000', clinic, vet FROM t_fx;

INSERT INTO public.pets (id, tutor_id, nome, especie, clinic_id, created_by)
SELECT ('62000000-0000-4000-8000-00000000000' || x)::uuid, ('61000000-0000-4000-8000-00000000000' || x)::uuid,
       'Paciente Sintetico', 'canino', clinic, vet FROM t_fx;

INSERT INTO public.triagens (id, pet_id, tutor_id, clinic_id, created_by)
SELECT ('63000000-0000-4000-8000-00000000000' || x)::uuid, ('62000000-0000-4000-8000-00000000000' || x)::uuid,
       ('61000000-0000-4000-8000-00000000000' || x)::uuid, clinic, vet FROM t_fx;

INSERT INTO public.follow_ups (id, triagem_id, clinic_id, created_by)
SELECT ('64000000-0000-4000-8000-00000000000' || x)::uuid, ('63000000-0000-4000-8000-00000000000' || x)::uuid,
       clinic, vet FROM t_fx;

INSERT INTO public.colaboradores (id, supabase_uid, nome, email, cargo, ativo, clinic_id, created_by)
SELECT ('65000000-0000-4000-8000-00000000000' || x)::uuid, vet, 'Colaborador Ativo',
       'ativo-' || x || '@example.invalid', 'Veterinario', true, clinic, admin FROM t_fx
UNION ALL
SELECT ('65000000-0000-4000-8000-00000000010' || x)::uuid, NULL, 'Colaborador Inativo',
       'inativo-' || x || '@example.invalid', 'Auxiliar', false, clinic, admin FROM t_fx;

INSERT INTO public.laudos_pdf (id, pet_id, vet_id, clinic_id, created_by, storage_path, nome_arquivo, status, origem_resultado)
SELECT ('66000000-0000-4000-8000-00000000000' || x)::uuid, ('62000000-0000-4000-8000-00000000000' || x)::uuid, vet, clinic, vet,
       format('clinics/%s/laudos/%s/original.pdf', clinic, '66000000-0000-4000-8000-00000000000' || x),
       'original.pdf', 'pendente', 'pdf_ia' FROM t_fx
UNION ALL
SELECT ('66000000-0000-4000-8000-00000000010' || x)::uuid, ('62000000-0000-4000-8000-00000000000' || x)::uuid, vet, clinic, vet,
       format('clinics/%s/laudos/%s/original.pdf', clinic, '66000000-0000-4000-8000-00000000010' || x),
       'original.pdf', 'concluido', 'pdf_ia' FROM t_fx;

INSERT INTO public.exam_result_items (id, laudo_id, clinic_id, pet_id, parametro, categoria)
SELECT ('67000000-0000-4000-8000-00000000000' || x)::uuid, ('66000000-0000-4000-8000-00000000010' || x)::uuid,
       clinic, ('62000000-0000-4000-8000-00000000000' || x)::uuid, 'creatinina', 'bioquimica_renal' FROM t_fx;

INSERT INTO public.pet_death_events (id, clinic_id, pet_id, actor_user_id, previous_status, data_obito, motivo)
SELECT ('68000000-0000-4000-8000-00000000000' || x)::uuid, clinic, ('62000000-0000-4000-8000-00000000000' || x)::uuid,
       vet, 'ativo', DATE '2026-11-01', 'Registro sintetico' FROM t_fx;

INSERT INTO storage.objects (bucket_id, name)
SELECT 'laudos', format('clinics/%s/laudos/%s/original.pdf', clinic, '66000000-0000-4000-8000-00000000010' || x)
FROM t_fx;

-- Contagem de linhas visiveis por tabela, para uma clinica (ou todas).
-- SECURITY INVOKER: roda com o papel/claims correntes, entao a RLS filtra.
CREATE FUNCTION pg_temp.visible(p_clinic uuid)
RETURNS text
LANGUAGE sql
AS $fn$
  SELECT concat_ws(',',
    'tutores=' || (SELECT count(*) FROM public.tutores WHERE p_clinic IS NULL OR clinic_id = p_clinic),
    'pets=' || (SELECT count(*) FROM public.pets WHERE p_clinic IS NULL OR clinic_id = p_clinic),
    'triagens=' || (SELECT count(*) FROM public.triagens WHERE p_clinic IS NULL OR clinic_id = p_clinic),
    'follow_ups=' || (SELECT count(*) FROM public.follow_ups WHERE p_clinic IS NULL OR clinic_id = p_clinic),
    'colaboradores=' || (SELECT count(*) FROM public.colaboradores WHERE p_clinic IS NULL OR clinic_id = p_clinic),
    'laudos_pdf=' || (SELECT count(*) FROM public.laudos_pdf WHERE p_clinic IS NULL OR clinic_id = p_clinic),
    'exam_result_items=' || (SELECT count(*) FROM public.exam_result_items WHERE p_clinic IS NULL OR clinic_id = p_clinic),
    'pet_death_events=' || (SELECT count(*) FROM public.pet_death_events WHERE p_clinic IS NULL OR clinic_id = p_clinic),
    'clinic_memberships=' || (SELECT count(*) FROM public.clinic_memberships WHERE p_clinic IS NULL OR clinic_id = p_clinic),
    'clinics=' || (SELECT count(*) FROM public.clinics WHERE p_clinic IS NULL OR id = p_clinic),
    'storage=' || (SELECT count(*) FROM storage.objects WHERE bucket_id = 'laudos'
                     AND (p_clinic IS NULL OR name LIKE 'clinics/' || p_clinic || '/%'))
  );
$fn$;
GRANT EXECUTE ON FUNCTION pg_temp.visible(uuid) TO authenticated;

-- Controle: como postgres, as fixtures existem nas duas clinicas.
SELECT is(
  pg_temp.visible('c6000000-0000-4000-8000-00000000000b'),
  'tutores=1,pets=1,triagens=1,follow_ups=1,colaboradores=2,laudos_pdf=2,exam_result_items=1,pet_death_events=1,clinic_memberships=2,clinics=1,storage=1',
  'controle: fixtures da clinica B existem (o teste nao passa vazio)'
);

-- ===========================================================================
-- VA (vet ativo em A)
-- ===========================================================================
SELECT set_config('request.jwt.claims',
  '{"sub":"60000000-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
SET LOCAL ROLE authenticated;

SELECT is(current_user::text, 'authenticated', 'VA: papel de banco e authenticated de fato');

-- (a) controle positivo de LEITURA
SELECT is(
  pg_temp.visible('c6000000-0000-4000-8000-00000000000a'),
  'tutores=1,pets=1,triagens=1,follow_ups=1,colaboradores=1,laudos_pdf=2,exam_result_items=1,pet_death_events=1,clinic_memberships=1,clinics=1,storage=1',
  'AC1(a) VA le a clinica A (colaborador so o ativo; membership so a propria)'
);

-- (b) nada de B
SELECT is(
  pg_temp.visible('c6000000-0000-4000-8000-00000000000b'),
  'tutores=0,pets=0,triagens=0,follow_ups=0,colaboradores=0,laudos_pdf=0,exam_result_items=0,pet_death_events=0,clinic_memberships=0,clinics=0,storage=0',
  'AC1(b) VA nao ve nenhuma linha de B nas 10 tabelas nem objeto de B no storage'
);
SELECT is_empty($$SELECT 1 FROM public.tutores WHERE id = '61000000-0000-4000-8000-00000000000b'$$,
  'AC1(b) VA: tutor de B por id -> vazio');
SELECT is_empty($$SELECT 1 FROM public.pets WHERE id = '62000000-0000-4000-8000-00000000000b'$$,
  'AC1(b) VA: pet de B por id -> vazio');
SELECT is_empty($$SELECT 1 FROM public.laudos_pdf WHERE id = '66000000-0000-4000-8000-00000000010b'$$,
  'AC1(b) VA: laudo de B por id -> vazio');
SELECT is_empty($$SELECT 1 FROM public.clinics WHERE id = 'c6000000-0000-4000-8000-00000000000b'$$,
  'AC1(b) VA: clinica B -> vazio');

-- (b)/(c) escrita em B e troca de clinic_id
SELECT throws_ok($$UPDATE public.tutores SET nome = 'x' WHERE id = '61000000-0000-4000-8000-00000000000b'$$,
  '42501', 'permission denied for table tutores', 'AC1(b) VA: UPDATE em tutores de B -> 42501');
SELECT throws_ok($$UPDATE public.pets SET nome = 'x' WHERE id = '62000000-0000-4000-8000-00000000000b'$$,
  '42501', 'permission denied for table pets', 'AC1(b) VA: UPDATE em pets de B -> 42501');
SELECT throws_ok($$UPDATE public.triagens SET observacoes = 'x' WHERE id = '63000000-0000-4000-8000-00000000000b'$$,
  '42501', 'permission denied for table triagens', 'AC1(b) VA: UPDATE em triagens de B -> 42501');
SELECT throws_ok($$UPDATE public.follow_ups SET canal = 'x' WHERE id = '64000000-0000-4000-8000-00000000000b'$$,
  '42501', 'permission denied for table follow_ups', 'AC1(b) VA: UPDATE em follow_ups de B -> 42501');
SELECT throws_ok($$UPDATE public.colaboradores SET cargo = 'x' WHERE id = '65000000-0000-4000-8000-00000000000b'$$,
  '42501', 'permission denied for table colaboradores', 'AC1(b) VA: UPDATE em colaboradores de B -> 42501');
SELECT throws_ok($$UPDATE public.laudos_pdf SET status = 'erro' WHERE id = '66000000-0000-4000-8000-00000000010b'$$,
  '42501', 'permission denied for table laudos_pdf', 'AC1(b) VA: UPDATE em laudos_pdf de B -> 42501');
SELECT throws_ok($$UPDATE public.exam_result_items SET parametro = 'ureia' WHERE id = '67000000-0000-4000-8000-00000000000b'$$,
  '42501', 'permission denied for table exam_result_items', 'AC1(b) VA: UPDATE em exam_result_items de B -> 42501');
SELECT throws_ok($$UPDATE public.clinic_memberships SET role = 'clinic_admin'
                   WHERE user_id = '60000000-0000-4000-8000-0000000000a1'$$,
  '42501', 'permission denied for table clinic_memberships', 'AC1(b) VA: auto-promocao em clinic_memberships -> 42501');
SELECT throws_ok($$UPDATE public.clinics SET status = 'suspended' WHERE id = 'c6000000-0000-4000-8000-00000000000b'$$,
  '42501', 'permission denied for table clinics', 'AC1(b) VA: UPDATE em clinics -> 42501');
SELECT throws_ok($$UPDATE public.tutores SET clinic_id = 'c6000000-0000-4000-8000-00000000000b'
                   WHERE id = '61000000-0000-4000-8000-00000000000a'$$,
  '42501', 'permission denied for table tutores', 'AC1(c) VA: UPDATE trocando clinic_id da propria linha -> 42501');
SELECT throws_ok($$INSERT INTO public.tutores (nome, telefone, clinic_id, created_by)
                   VALUES ('x', '0', 'c6000000-0000-4000-8000-00000000000b', '60000000-0000-4000-8000-0000000000a1')$$,
  '42501', 'permission denied for table tutores', 'AC1(c) VA: INSERT em tutores com clinic_id de B -> 42501');
SELECT throws_ok($$INSERT INTO public.pets (nome, tutor_id, especie, clinic_id, created_by)
                   VALUES ('x', '61000000-0000-4000-8000-00000000000b', 'canino',
                           'c6000000-0000-4000-8000-00000000000a', '60000000-0000-4000-8000-0000000000a1')$$,
  '42501', 'permission denied for table pets', 'AC1(d) VA: INSERT em pets com tutor de B -> 42501 (caminho direto fechado)');
SELECT throws_ok($$INSERT INTO public.triagens (pet_id, clinic_id, created_by)
                   VALUES ('62000000-0000-4000-8000-00000000000b', 'c6000000-0000-4000-8000-00000000000a',
                           '60000000-0000-4000-8000-0000000000a1')$$,
  '42501', 'permission denied for table triagens', 'AC1(d) VA: INSERT em triagens com pet de B -> 42501');
SELECT throws_ok($$INSERT INTO public.clinic_memberships (clinic_id, user_id, role)
                   VALUES ('c6000000-0000-4000-8000-00000000000b', '60000000-0000-4000-8000-0000000000a1', 'clinic_admin')$$,
  '42501', 'permission denied for table clinic_memberships', 'AC1(c) VA: auto-inclusao em clinic_memberships de B -> 42501');
SELECT throws_ok($$INSERT INTO public.laudos_pdf (pet_id, clinic_id, nome_arquivo)
                   VALUES ('62000000-0000-4000-8000-00000000000b', 'c6000000-0000-4000-8000-00000000000b', 'x.pdf')$$,
  '42501', 'permission denied for table laudos_pdf', 'AC1(c) VA: INSERT em laudos_pdf -> 42501');
SELECT throws_ok($$DELETE FROM public.pets WHERE id = '62000000-0000-4000-8000-00000000000b'$$,
  '42501', 'permission denied for table pets', 'AC1(b) VA: DELETE em pets -> 42501');

-- (g) storage
SELECT lives_ok(
  $$INSERT INTO storage.objects (bucket_id, name)
    VALUES ('laudos', 'clinics/c6000000-0000-4000-8000-00000000000a/laudos/66000000-0000-4000-8000-00000000000a/original.pdf')$$,
  'AC1(a) controle positivo de ESCRITA: VA faz upload no path da propria reserva pendente em A');
SELECT throws_ok(
  $$INSERT INTO storage.objects (bucket_id, name)
    VALUES ('laudos', 'clinics/c6000000-0000-4000-8000-00000000000b/laudos/66000000-0000-4000-8000-00000000000b/original.pdf')$$,
  '42501', 'new row violates row-level security policy for table "objects"', 'AC1(g) VA: upload no path da reserva pendente de B -> 42501');
SELECT throws_ok(
  $$INSERT INTO storage.objects (bucket_id, name)
    VALUES ('laudos', 'clinics/c6000000-0000-4000-8000-00000000000a/laudos/69000000-0000-4000-8000-0000000000ff/original.pdf')$$,
  '42501', 'new row violates row-level security policy for table "objects"', 'AC1(g) VA: upload em path canonico sem reserva -> 42501');
SELECT throws_ok(
  $$INSERT INTO storage.objects (bucket_id, name)
    VALUES ('laudos', 'clinics/c6000000-0000-4000-8000-00000000000a/laudos/66000000-0000-4000-8000-00000000000a/../outro.pdf')$$,
  '42501', 'new row violates row-level security policy for table "objects"', 'AC1(g) VA: upload em path nao canonico (..) -> 42501');
SELECT throws_ok(
  $$INSERT INTO storage.objects (bucket_id, name)
    VALUES ('laudos', 'clinics/C6000000-0000-4000-8000-00000000000A/laudos/66000000-0000-4000-8000-00000000000A/original.pdf')$$,
  '42501', 'new row violates row-level security policy for table "objects"', 'AC1(g) VA: upload com UUID em maiusculas (path nao canonico) -> 42501');
SELECT throws_ok(
  $$INSERT INTO storage.objects (bucket_id, name)
    VALUES ('laudos', 'clinics/c6000000-0000-4000-8000-00000000000a/laudos/66000000-0000-4000-8000-00000000010a/original.pdf')$$,
  '42501', 'new row violates row-level security policy for table "objects"', 'AC1(g) VA: upload sobre laudo ja concluido (sem reserva pendente) -> 42501');
SELECT lives_ok(
  $$UPDATE storage.objects SET metadata = '{"tampered":true}'::jsonb WHERE bucket_id = 'laudos'$$,
  'AC1(g) VA: UPDATE em storage.objects nao falha, mas nao alcanca linha (sem policy de UPDATE)');
SELECT throws_ok(
  $$DELETE FROM storage.objects WHERE bucket_id = 'laudos'$$,
  '42501', NULL, 'AC1(g) VA: DELETE direto em storage.objects -> 42501');

-- (h) RPCs: as do contrato ITER-002 nao sao executaveis por authenticated.
SELECT throws_ok(
  $$SELECT * FROM public.claim_laudo_ia('c6000000-0000-4000-8000-00000000000a',
      '60000000-0000-4000-8000-0000000000a1', '66000000-0000-4000-8000-00000000000a',
      '6f000000-0000-4000-8000-000000000001')$$,
  '42501', 'permission denied for function claim_laudo_ia', 'AC1(h) VA: claim_laudo_ia direto -> 42501');
SELECT throws_ok(
  $$SELECT * FROM public.confirm_laudo_ia_review('c6000000-0000-4000-8000-00000000000a',
      '60000000-0000-4000-8000-0000000000a1', '66000000-0000-4000-8000-00000000000a', '{}'::jsonb, '{}'::jsonb)$$,
  '42501', 'permission denied for function confirm_laudo_ia_review', 'AC1(h) VA: confirm_laudo_ia_review direto -> 42501');
SELECT throws_ok(
  $$SELECT * FROM public.create_tutor('c6000000-0000-4000-8000-00000000000a',
      '60000000-0000-4000-8000-0000000000a1', '{"nome":"x","telefone":"0"}'::jsonb)$$,
  '42501', 'permission denied for function create_tutor', 'AC1(h) VA: create_tutor (D1) direto -> 42501');
SELECT throws_ok(
  $$SELECT * FROM public.consume_anonymous_rate_limit('auth_callback', repeat('a', 64))$$,
  '42501', 'permission denied for function consume_anonymous_rate_limit', 'AC1(h) VA: consume_anonymous_rate_limit (D10) direto -> 42501');
-- RPCs de reserva (executaveis por authenticated) recusam objeto de B.
SELECT throws_ok(
  $$SELECT * FROM public.reserve_laudo_upload('62000000-0000-4000-8000-00000000000b')$$,
  'P0002', 'pet_not_found', 'AC1(h) VA: reserve_laudo_upload com pet de B -> P0002');
SELECT throws_ok(
  $$SELECT * FROM public.abandon_laudo_upload('66000000-0000-4000-8000-00000000000b')$$,
  'P0002', 'laudo_not_found', 'AC1(h) VA: abandon_laudo_upload com laudo de B -> P0002');
RESET ROLE;

SELECT ok(
  (SELECT count(*) = 0 FROM storage.objects WHERE metadata ? 'tampered'),
  'AC1(g) UPDATE do VA em storage.objects afetou 0 linhas'
);

SELECT is_empty(
  $$SELECT p.oid::regprocedure::text || ':' || r
    FROM pg_proc AS p JOIN pg_namespace AS n ON n.oid = p.pronamespace
    CROSS JOIN unnest(ARRAY['anon', 'authenticated']) AS r
    WHERE n.nspname = 'public'
      AND p.proname IN ('claim_laudo_ia', 'finalize_laudo_ia', 'refund_laudo_ia',
                        'confirm_laudo_ia_review', 'reject_laudo_ia_review', 'save_local_laudo_result',
                        'create_manual_lab_exam', 'record_pet_death', 'populate_exam_result_items',
                        'recover_expired_laudo_claims', 'purge_old_claim_events', 'increment_ai_quota',
                        'create_tutor', 'update_tutor', 'create_pet', 'update_pet',
                        'consume_anonymous_rate_limit')
      AND has_function_privilege(r, p.oid, 'EXECUTE')$$,
  'AC1(h) nenhuma RPC service_role (ITER-002, D1, D10) e executavel por anon/authenticated'
);

-- ===========================================================================
-- AA (clinic_admin A): ve o diretorio inteiro de A, nada de B.
-- ===========================================================================
SELECT set_config('request.jwt.claims',
  '{"sub":"60000000-0000-4000-8000-0000000000a2","role":"authenticated"}', true);
SET LOCAL ROLE authenticated;
SELECT is(
  pg_temp.visible('c6000000-0000-4000-8000-00000000000a'),
  'tutores=1,pets=1,triagens=1,follow_ups=1,colaboradores=2,laudos_pdf=2,exam_result_items=1,pet_death_events=1,clinic_memberships=4,clinics=1,storage=2',
  'AA le A inteira (colaboradores inativos e todas as memberships de A)'
);
SELECT is(
  pg_temp.visible('c6000000-0000-4000-8000-00000000000b'),
  'tutores=0,pets=0,triagens=0,follow_ups=0,colaboradores=0,laudos_pdf=0,exam_result_items=0,pet_death_events=0,clinic_memberships=0,clinics=0,storage=0',
  'AA nao ve nada de B'
);
SELECT throws_ok($$UPDATE public.colaboradores SET cargo = 'x' WHERE id = '65000000-0000-4000-8000-00000000000a'$$,
  '42501', 'permission denied for table colaboradores', 'AA: UPDATE direto em colaboradores de A -> 42501 (D1)');
SELECT throws_ok($$UPDATE public.clinic_memberships SET status = 'inactive'
                   WHERE user_id = '60000000-0000-4000-8000-0000000000a1'$$,
  '42501', 'permission denied for table clinic_memberships', 'AA: gestao de membership pela Data API -> 42501');
SELECT throws_ok(
  $$INSERT INTO storage.objects (bucket_id, name)
    VALUES ('laudos', 'clinics/c6000000-0000-4000-8000-00000000000b/laudos/66000000-0000-4000-8000-00000000000b/original.pdf')$$,
  '42501', 'new row violates row-level security policy for table "objects"', 'AA: upload na reserva de B -> 42501');
RESET ROLE;

-- ===========================================================================
-- RA (recepcao A) — AC10(c): estado resultante explicito.
-- ===========================================================================
SELECT set_config('request.jwt.claims',
  '{"sub":"60000000-0000-4000-8000-0000000000a3","role":"authenticated"}', true);
SET LOCAL ROLE authenticated;
SELECT is(
  pg_temp.visible('c6000000-0000-4000-8000-00000000000a'),
  'tutores=1,pets=1,triagens=0,follow_ups=0,colaboradores=1,laudos_pdf=0,exam_result_items=0,pet_death_events=1,clinic_memberships=1,clinics=1,storage=0',
  'AC10(c) recepcao le tutores/pets/obitos/diretorio de A, mas nao triagens, follow-ups, laudos nem storage'
);
SELECT is(
  pg_temp.visible('c6000000-0000-4000-8000-00000000000b'),
  'tutores=0,pets=0,triagens=0,follow_ups=0,colaboradores=0,laudos_pdf=0,exam_result_items=0,pet_death_events=0,clinic_memberships=0,clinics=0,storage=0',
  'recepcao A nao ve nada de B'
);
SELECT throws_ok($$INSERT INTO public.tutores (nome, telefone, clinic_id, created_by)
                   VALUES ('x', '0', 'c6000000-0000-4000-8000-00000000000a', '60000000-0000-4000-8000-0000000000a3')$$,
  '42501', 'permission denied for table tutores', 'AC10(c) recepcao: INSERT direto em tutores da propria clinica -> 42501 (perdeu o caminho direto por D1)');
SELECT throws_ok($$UPDATE public.pets SET nome = 'x' WHERE id = '62000000-0000-4000-8000-00000000000a'$$,
  '42501', 'permission denied for table pets', 'AC10(c) recepcao: UPDATE direto em pets da propria clinica -> 42501');
SELECT throws_ok(
  $$INSERT INTO storage.objects (bucket_id, name)
    VALUES ('laudos', 'clinics/c6000000-0000-4000-8000-00000000000a/laudos/66000000-0000-4000-8000-00000000000a/original.pdf')$$,
  '42501', 'new row violates row-level security policy for table "objects"', 'AC10(c) recepcao: upload de laudo -> 42501');
SELECT throws_ok(
  $$SELECT * FROM public.reserve_laudo_upload('62000000-0000-4000-8000-00000000000a')$$,
  'P0002', 'pet_not_found', 'AC10(c) recepcao: reservar upload de laudo -> P0002');
RESET ROLE;

-- ===========================================================================
-- VB sobre A
-- ===========================================================================
SELECT set_config('request.jwt.claims',
  '{"sub":"60000000-0000-4000-8000-0000000000b1","role":"authenticated"}', true);
SET LOCAL ROLE authenticated;
SELECT is(
  pg_temp.visible('c6000000-0000-4000-8000-00000000000a'),
  'tutores=0,pets=0,triagens=0,follow_ups=0,colaboradores=0,laudos_pdf=0,exam_result_items=0,pet_death_events=0,clinic_memberships=0,clinics=0,storage=0',
  'VB nao ve nada de A'
);
SELECT is(
  pg_temp.visible('c6000000-0000-4000-8000-00000000000b'),
  'tutores=1,pets=1,triagens=1,follow_ups=1,colaboradores=1,laudos_pdf=2,exam_result_items=1,pet_death_events=1,clinic_memberships=1,clinics=1,storage=1',
  'controle: VB le a propria clinica B'
);
SELECT throws_ok(
  $$INSERT INTO storage.objects (bucket_id, name)
    VALUES ('laudos', 'clinics/c6000000-0000-4000-8000-00000000000a/laudos/66000000-0000-4000-8000-00000000000a/original.pdf')$$,
  '42501', 'new row violates row-level security policy for table "objects"', 'VB: upload na reserva de A -> 42501');
SELECT lives_ok(
  $$INSERT INTO storage.objects (bucket_id, name)
    VALUES ('laudos', 'clinics/c6000000-0000-4000-8000-00000000000b/laudos/66000000-0000-4000-8000-00000000000b/original.pdf')$$,
  'controle: VB faz upload na propria reserva pendente de B');
RESET ROLE;

-- ===========================================================================
-- (e) SM sem membership, MI membership inativa, CS clinica suspensa
-- (todos com profiles.role = 'vet').
-- ===========================================================================
SELECT set_config('request.jwt.claims',
  '{"sub":"60000000-0000-4000-8000-0000000000f1","role":"authenticated"}', true);
SET LOCAL ROLE authenticated;
SELECT is(
  pg_temp.visible(NULL),
  'tutores=0,pets=0,triagens=0,follow_ups=0,colaboradores=0,laudos_pdf=0,exam_result_items=0,pet_death_events=0,clinic_memberships=0,clinics=0,storage=0',
  'AC1(e) SM (sem membership, profiles.role vet) nao ve nada em nenhuma clinica'
);
SELECT throws_ok(
  $$INSERT INTO storage.objects (bucket_id, name)
    VALUES ('laudos', 'clinics/c6000000-0000-4000-8000-00000000000a/laudos/66000000-0000-4000-8000-00000000000a/original.pdf')$$,
  '42501', 'new row violates row-level security policy for table "objects"', 'AC1(e) SM: upload -> 42501');
SELECT throws_ok(
  $$SELECT * FROM public.reserve_laudo_upload('62000000-0000-4000-8000-00000000000a')$$,
  'P0002', 'pet_not_found', 'AC1(e) SM: reserva -> P0002');
RESET ROLE;

SELECT set_config('request.jwt.claims',
  '{"sub":"60000000-0000-4000-8000-0000000000a4","role":"authenticated"}', true);
SET LOCAL ROLE authenticated;
SELECT is(
  pg_temp.visible(NULL),
  'tutores=0,pets=0,triagens=0,follow_ups=0,colaboradores=0,laudos_pdf=0,exam_result_items=0,pet_death_events=0,clinic_memberships=1,clinics=0,storage=0',
  'AC1(e) MI (membership inativa) nao ve dado clinico; so a propria linha de membership'
);
SELECT throws_ok(
  $$INSERT INTO storage.objects (bucket_id, name)
    VALUES ('laudos', 'clinics/c6000000-0000-4000-8000-00000000000a/laudos/66000000-0000-4000-8000-00000000000a/original.pdf')$$,
  '42501', 'new row violates row-level security policy for table "objects"', 'AC1(e) MI: upload -> 42501');
RESET ROLE;

SELECT set_config('request.jwt.claims',
  '{"sub":"60000000-0000-4000-8000-0000000000c1","role":"authenticated"}', true);
SET LOCAL ROLE authenticated;
SELECT is(
  pg_temp.visible(NULL),
  'tutores=0,pets=0,triagens=0,follow_ups=0,colaboradores=0,laudos_pdf=0,exam_result_items=0,pet_death_events=0,clinic_memberships=1,clinics=0,storage=0',
  'AC1(e) CS (clinica suspensa) nao ve nada, nem a propria clinica; so a propria linha de membership'
);
RESET ROLE;

-- ===========================================================================
-- (f) anon
-- ===========================================================================
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claims', '{"role":"anon"}', true);
SELECT throws_ok('SELECT 1 FROM public.tutores', '42501', 'permission denied for table tutores', 'AC1(f) anon: SELECT tutores -> 42501');
SELECT throws_ok('SELECT 1 FROM public.pets', '42501', 'permission denied for table pets', 'AC1(f) anon: SELECT pets -> 42501');
SELECT throws_ok('SELECT 1 FROM public.triagens', '42501', 'permission denied for table triagens', 'AC1(f) anon: SELECT triagens -> 42501');
SELECT throws_ok('SELECT 1 FROM public.follow_ups', '42501', 'permission denied for table follow_ups', 'AC1(f) anon: SELECT follow_ups -> 42501');
SELECT throws_ok('SELECT 1 FROM public.colaboradores', '42501', 'permission denied for table colaboradores', 'AC1(f) anon: SELECT colaboradores -> 42501');
SELECT throws_ok('SELECT 1 FROM public.laudos_pdf', '42501', 'permission denied for table laudos_pdf', 'AC1(f) anon: SELECT laudos_pdf -> 42501');
SELECT throws_ok('SELECT 1 FROM public.exam_result_items', '42501', 'permission denied for table exam_result_items', 'AC1(f) anon: SELECT exam_result_items -> 42501');
SELECT throws_ok('SELECT 1 FROM public.pet_death_events', '42501', 'permission denied for table pet_death_events', 'AC1(f) anon: SELECT pet_death_events -> 42501');
SELECT throws_ok('SELECT 1 FROM public.clinic_memberships', '42501', 'permission denied for table clinic_memberships', 'AC1(f) anon: SELECT clinic_memberships -> 42501');
SELECT throws_ok('SELECT 1 FROM public.clinics', '42501', 'permission denied for table clinics', 'AC1(f) anon: SELECT clinics -> 42501');
SELECT throws_ok($$INSERT INTO public.tutores (nome, telefone, clinic_id)
                   VALUES ('x', '0', 'c6000000-0000-4000-8000-00000000000a')$$,
  '42501', 'permission denied for table tutores', 'AC1(f) anon: INSERT tutores -> 42501');
SELECT throws_ok($$UPDATE public.pets SET nome = 'x'$$,
  '42501', 'permission denied for table pets', 'AC1(f) anon: UPDATE pets -> 42501');
SELECT is_empty($$SELECT 1 FROM storage.objects WHERE bucket_id = 'laudos'$$,
  'AC1(f) anon: storage.objects do bucket laudos -> vazio');
SELECT throws_ok(
  $$INSERT INTO storage.objects (bucket_id, name)
    VALUES ('laudos', 'clinics/c6000000-0000-4000-8000-00000000000a/laudos/66000000-0000-4000-8000-00000000000a/original.pdf')$$,
  '42501', 'new row violates row-level security policy for table "objects"', 'AC1(f) anon: upload -> 42501');
SELECT throws_ok(
  $$SELECT * FROM public.reserve_laudo_upload('62000000-0000-4000-8000-00000000000a')$$,
  '42501', 'permission denied for function reserve_laudo_upload', 'AC1(f) anon: reserve_laudo_upload -> 42501');
RESET ROLE;

-- ===========================================================================
-- (h) service_role agindo por um ator: clinica e objeto precisam casar.
-- ===========================================================================
SELECT set_config('request.jwt.claims', '{"role":"service_role"}', true);
SET LOCAL ROLE service_role;

SELECT throws_ok(
  $$SELECT * FROM public.claim_laudo_ia('c6000000-0000-4000-8000-00000000000a',
      '60000000-0000-4000-8000-0000000000a1', '66000000-0000-4000-8000-00000000000b',
      '6f000000-0000-4000-8000-000000000002')$$,
  'P0002', 'laudo_not_found', 'AC1(h) claim_laudo_ia: clinica A, laudo de B -> laudo_not_found');
SELECT throws_ok(
  $$SELECT * FROM public.claim_laudo_ia('c6000000-0000-4000-8000-00000000000b',
      '60000000-0000-4000-8000-0000000000a1', '66000000-0000-4000-8000-00000000000b',
      '6f000000-0000-4000-8000-000000000003')$$,
  'P0002', 'laudo_not_found', 'AC1(h) claim_laudo_ia: VA declarando clinica B -> laudo_not_found');
SELECT throws_ok(
  $$SELECT * FROM public.claim_laudo_ia('c6000000-0000-4000-8000-00000000000a',
      '60000000-0000-4000-8000-0000000000a3', '66000000-0000-4000-8000-00000000000a',
      '6f000000-0000-4000-8000-000000000004')$$,
  'P0002', 'laudo_not_found', 'AC1(h) claim_laudo_ia: ator recepcao -> laudo_not_found');
SELECT throws_ok(
  $$SELECT * FROM public.confirm_laudo_ia_review('c6000000-0000-4000-8000-00000000000a',
      '60000000-0000-4000-8000-0000000000a1', '66000000-0000-4000-8000-00000000010b', '{}'::jsonb, '{}'::jsonb)$$,
  'P0002', 'laudo_not_found', 'AC1(h) confirm_laudo_ia_review: laudo de B -> laudo_not_found');
SELECT throws_ok(
  $$SELECT * FROM public.reject_laudo_ia_review('c6000000-0000-4000-8000-00000000000a',
      '60000000-0000-4000-8000-0000000000a1', '66000000-0000-4000-8000-00000000010b')$$,
  'P0002', 'laudo_not_found', 'AC1(h) reject_laudo_ia_review: laudo de B -> laudo_not_found');
SELECT throws_ok(
  $$SELECT * FROM public.save_local_laudo_result('c6000000-0000-4000-8000-00000000000a',
      '60000000-0000-4000-8000-0000000000a1', '66000000-0000-4000-8000-00000000000b',
      '6f000000-0000-4000-8000-000000000005', '{}'::jsonb)$$,
  'P0002', 'laudo_not_found', 'AC1(h) save_local_laudo_result: laudo de B -> laudo_not_found');
SELECT throws_ok(
  $$SELECT * FROM public.create_manual_lab_exam('c6000000-0000-4000-8000-00000000000a',
      '60000000-0000-4000-8000-0000000000a1', '62000000-0000-4000-8000-00000000000b',
      '6f000000-0000-4000-8000-000000000006', '{}'::jsonb, 'hemograma')$$,
  'P0002', 'pet_not_found', 'AC1(h) create_manual_lab_exam: pet de B -> pet_not_found');
SELECT throws_ok(
  $$SELECT * FROM public.record_pet_death('c6000000-0000-4000-8000-00000000000a',
      '60000000-0000-4000-8000-0000000000a1', '62000000-0000-4000-8000-00000000000b',
      DATE '2026-11-01', 'Registro sintetico', NULL)$$,
  'P0002', 'pet_not_found', 'AC1(h) record_pet_death: pet de B -> pet_not_found');
SELECT throws_ok(
  $$SELECT * FROM public.update_tutor('c6000000-0000-4000-8000-00000000000a',
      '60000000-0000-4000-8000-0000000000a1', '61000000-0000-4000-8000-00000000000b', '{"nome":"x"}'::jsonb)$$,
  'P0002', 'tutor_not_found', 'AC1(h) update_tutor (D1): tutor de B -> tutor_not_found');
SELECT throws_ok(
  $$SELECT * FROM public.create_pet('c6000000-0000-4000-8000-00000000000a',
      '60000000-0000-4000-8000-0000000000a1',
      '{"nome":"x","tutor_id":"61000000-0000-4000-8000-00000000000b","especie":"canino"}'::jsonb)$$,
  'P0002', 'tutor_not_found', 'AC1(d) create_pet (D1): referencia cruzada a tutor de B -> tutor_not_found');
SELECT throws_ok(
  $$SELECT * FROM public.create_tutor('c6000000-0000-4000-8000-00000000000a',
      '60000000-0000-4000-8000-0000000000f1', '{"nome":"x","telefone":"0"}'::jsonb)$$,
  'P0002', 'clinic_not_found', 'AC1(h) create_tutor: p_actor_user_id forjado sem membership -> clinic_not_found');

-- (a) controle positivo de ESCRITA pela RPC: service_role agindo pelo VA.
SELECT results_eq(
  $$SELECT disposition FROM public.create_tutor('c6000000-0000-4000-8000-00000000000a',
      '60000000-0000-4000-8000-0000000000a1', '{"nome":"Tutor Via RPC","telefone":"0"}'::jsonb)$$,
  $$VALUES ('created'::text)$$,
  'AC1(a) controle positivo de ESCRITA: create_tutor como service_role agindo pelo VA'
);
RESET ROLE;

-- FKs compostas de mesma clinica (caminho postgres/servidor).
SELECT throws_ok(
  $$INSERT INTO public.pets (nome, tutor_id, especie, clinic_id)
    VALUES ('x', '61000000-0000-4000-8000-00000000000b', 'canino', 'c6000000-0000-4000-8000-00000000000a')$$,
  '23503', NULL, 'AC1(d) FK composta: pet de A com tutor de B -> 23503 mesmo como postgres');
SELECT throws_ok(
  $$INSERT INTO public.follow_ups (triagem_id, clinic_id)
    VALUES ('63000000-0000-4000-8000-00000000000b', 'c6000000-0000-4000-8000-00000000000a')$$,
  '23503', NULL, 'AC1(d) FK composta: follow-up de A com triagem de B -> 23503');

-- ===========================================================================
-- T-ISO-6: membership revogada no meio da sessao.
-- ===========================================================================
SELECT set_config('request.jwt.claims',
  '{"sub":"60000000-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
SET LOCAL ROLE authenticated;
SELECT is(
  (SELECT count(*) FROM public.tutores),
  2::bigint, 'T-ISO-6 antes: VA ve os 2 tutores de A (fixture + criado pela RPC)'
);
RESET ROLE;
UPDATE public.clinic_memberships SET status = 'inactive'
WHERE clinic_id = 'c6000000-0000-4000-8000-00000000000a'
  AND user_id = '60000000-0000-4000-8000-0000000000a1';
SET LOCAL ROLE authenticated;
SELECT is(
  pg_temp.visible(NULL),
  'tutores=0,pets=0,triagens=0,follow_ups=0,colaboradores=0,laudos_pdf=0,exam_result_items=0,pet_death_events=0,clinic_memberships=1,clinics=0,storage=0',
  'T-ISO-6 depois: com a membership revogada, VA perde o acesso na instrucao seguinte'
);
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
