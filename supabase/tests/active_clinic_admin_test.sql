-- ITER-003 (Sprint 3) — AC5 / AC6 / D3: clinica ativa exige clinic_admin.
--
-- As duas constraint triggers sao DEFERRABLE INITIALLY DEFERRED: dentro de
-- BEGIN/ROLLBACK elas so disparariam no COMMIT, que nunca acontece. Por isso
-- este teste FORCA a checagem com SET CONSTRAINTS ... IMMEDIATE antes da DML
-- (roteiro 6.3 do threat model). Os negativos rodam dentro de throws_ok
-- (subtransacao): a DML falha na hora, com 23514 active_clinic_requires_admin.
-- Um teste que "passa" porque a trigger nunca disparou fica impossivel: o
-- bloco "prova de disparo" mostra que, sem IMMEDIATE, a mesma DML passa e o
-- erro aparece ao forcar a checagem.
--
-- Fixtures sinteticas (UUIDs fixos, nenhum dado real):
--   clinica A (ativa, 1 admin) ...... c3000000-0000-4000-8000-00000000000a
--   clinica B (ativa, 2 admins) ..... c3000000-0000-4000-8000-00000000000b
--   clinica S (suspensa, sem admin) . c3000000-0000-4000-8000-000000000005
--   clinica N (nova nos testes) ..... c3000000-0000-4000-8000-00000000000e/f
--   AA admin A ....... 30000000-0000-4000-8000-0000000000a1
--   VA vet A ......... 30000000-0000-4000-8000-0000000000a2
--   AB1/AB2 admins B . 30000000-0000-4000-8000-0000000000b1/b2
--   VS vet S ......... 30000000-0000-4000-8000-0000000000c1

BEGIN;
SELECT plan(25);

-- ---------------------------------------------------------------------------
-- Catalogo
-- ---------------------------------------------------------------------------
SELECT ok(
  (SELECT count(*) = 2 FROM pg_trigger AS t
   WHERE t.tgname IN ('ctrg_clinics_active_requires_admin', 'ctrg_memberships_keep_active_admin')
     AND t.tgconstraint <> 0
     AND t.tgdeferrable
     AND t.tginitdeferred
     AND t.tgenabled = 'O'
     AND t.tgfoid = 'private.enforce_active_clinic_admin()'::regprocedure),
  'duas constraint triggers adiaveis (INITIALLY DEFERRED), habilitadas, chamando enforce_active_clinic_admin'
);

SELECT ok(
  (SELECT p.prosecdef
          AND pg_get_userbyid(p.proowner) = 'postgres'
          AND coalesce(array_to_string(p.proconfig, ','), '') IN ('search_path=', 'search_path=""', 'search_path=''''')
   FROM pg_proc AS p
   WHERE p.oid = 'private.enforce_active_clinic_admin()'::regprocedure),
  'enforce_active_clinic_admin: SECURITY DEFINER, dono postgres, search_path vazio'
);

SELECT ok(
  NOT has_function_privilege('anon', 'private.enforce_active_clinic_admin()', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'private.enforce_active_clinic_admin()', 'EXECUTE')
  AND NOT has_function_privilege('service_role', 'private.enforce_active_clinic_admin()', 'EXECUTE'),
  'nenhum papel de API executa a funcao da trigger'
);

SELECT ok(
  (SELECT pg_get_functiondef(p.oid) !~* '(session_user|request\.jwt)'
   FROM pg_proc AS p
   WHERE p.oid = 'private.enforce_active_clinic_admin()'::regprocedure),
  'sem bypass por SESSION_USER nem por request.jwt.* (vale para postgres e service_role)'
);

SELECT ok(
  to_regprocedure('private.assert_active_clinic_has_admin()') IS NULL,
  'nao reutiliza o nome da cadeia superada (.staged)'
);

-- AC6: a migration nao aborta nem "conserta" o replay: a clinica padrao ativa
-- sem admin de 20260718100100 continua existindo sem admin inventado.
SELECT ok(
  EXISTS (
    SELECT 1 FROM public.clinics AS c
    WHERE c.id = '00000000-0000-4000-8000-00000000c11c'
      AND c.status = 'active'
      AND NOT EXISTS (
        SELECT 1 FROM public.clinic_memberships AS m
        WHERE m.clinic_id = c.id AND m.role = 'clinic_admin' AND m.status = 'active'
      )
  ),
  'AC6: replay mantem a clinica padrao ativa sem admin (sem aborto e sem admin inventado)'
);

-- ---------------------------------------------------------------------------
-- Fixtures (modo padrao: adiado)
-- ---------------------------------------------------------------------------
INSERT INTO auth.users (id, aud, role)
VALUES
  ('30000000-0000-4000-8000-0000000000a1', 'authenticated', 'authenticated'),
  ('30000000-0000-4000-8000-0000000000a2', 'authenticated', 'authenticated'),
  ('30000000-0000-4000-8000-0000000000b1', 'authenticated', 'authenticated'),
  ('30000000-0000-4000-8000-0000000000b2', 'authenticated', 'authenticated'),
  ('30000000-0000-4000-8000-0000000000c1', 'authenticated', 'authenticated');

INSERT INTO public.clinics (id, nome, status)
VALUES
  ('c3000000-0000-4000-8000-00000000000a', 'Clinica Sintetica A', 'active'),
  ('c3000000-0000-4000-8000-00000000000b', 'Clinica Sintetica B', 'active'),
  ('c3000000-0000-4000-8000-000000000005', 'Clinica Sintetica S', 'suspended');

INSERT INTO public.clinic_memberships (clinic_id, user_id, role)
VALUES
  ('c3000000-0000-4000-8000-00000000000a', '30000000-0000-4000-8000-0000000000a1', 'clinic_admin'),
  ('c3000000-0000-4000-8000-00000000000a', '30000000-0000-4000-8000-0000000000a2', 'vet'),
  ('c3000000-0000-4000-8000-00000000000b', '30000000-0000-4000-8000-0000000000b1', 'clinic_admin'),
  ('c3000000-0000-4000-8000-00000000000b', '30000000-0000-4000-8000-0000000000b2', 'clinic_admin'),
  ('c3000000-0000-4000-8000-000000000005', '30000000-0000-4000-8000-0000000000c1', 'vet');

-- ---------------------------------------------------------------------------
-- Prova de disparo: em modo adiado a DML "passa"; forcar a checagem acusa.
-- ---------------------------------------------------------------------------
SAVEPOINT prova_disparo;

SELECT lives_ok(
  $$DELETE FROM public.clinic_memberships
    WHERE clinic_id = 'c3000000-0000-4000-8000-00000000000a'
      AND user_id = '30000000-0000-4000-8000-0000000000a1'$$,
  'controle: em modo adiado o DELETE do ultimo admin nao falha na hora'
);

SELECT throws_ok(
  'SET CONSTRAINTS public.ctrg_clinics_active_requires_admin, public.ctrg_memberships_keep_active_admin IMMEDIATE',
  '23514', 'active_clinic_requires_admin',
  'controle: ao forcar a checagem pendente, a trigger dispara (o COMMIT falharia)'
);

ROLLBACK TO SAVEPOINT prova_disparo;

-- ---------------------------------------------------------------------------
-- Modo imediato para o resto do teste.
-- ---------------------------------------------------------------------------
SELECT lives_ok(
  'SET CONSTRAINTS public.ctrg_clinics_active_requires_admin, public.ctrg_memberships_keep_active_admin IMMEDIATE',
  'eventos pendentes da fixture passam (toda clinica ativa criada tem admin)'
);

-- Negativos (A tem um unico admin AA).
SELECT throws_ok(
  $$DELETE FROM public.clinic_memberships
    WHERE clinic_id = 'c3000000-0000-4000-8000-00000000000a'
      AND user_id = '30000000-0000-4000-8000-0000000000a1'$$,
  '23514', 'active_clinic_requires_admin',
  'remover o ultimo admin de clinica ativa e negado'
);

SELECT throws_ok(
  $$UPDATE public.clinic_memberships SET status = 'inactive'
    WHERE clinic_id = 'c3000000-0000-4000-8000-00000000000a'
      AND user_id = '30000000-0000-4000-8000-0000000000a1'$$,
  '23514', 'active_clinic_requires_admin',
  'desativar o ultimo admin de clinica ativa e negado'
);

SELECT throws_ok(
  $$UPDATE public.clinic_memberships SET role = 'vet'
    WHERE clinic_id = 'c3000000-0000-4000-8000-00000000000a'
      AND user_id = '30000000-0000-4000-8000-0000000000a1'$$,
  '23514', 'active_clinic_requires_admin',
  'rebaixar o ultimo admin de clinica ativa e negado'
);

SELECT throws_ok(
  $$UPDATE public.clinic_memberships SET clinic_id = 'c3000000-0000-4000-8000-000000000005'
    WHERE clinic_id = 'c3000000-0000-4000-8000-00000000000a'
      AND user_id = '30000000-0000-4000-8000-0000000000a1'$$,
  '23514', 'active_clinic_requires_admin',
  'mover o ultimo admin para outra clinica e negado'
);

SELECT throws_ok(
  $$INSERT INTO public.clinics (id, nome, status)
    VALUES ('c3000000-0000-4000-8000-00000000000e', 'Clinica Sintetica N', 'active')$$,
  '23514', 'active_clinic_requires_admin',
  'criar clinica ativa sem admin e negado (modo imediato)'
);

SELECT throws_ok(
  $$UPDATE public.clinics SET status = 'active'
    WHERE id = 'c3000000-0000-4000-8000-000000000005'$$,
  '23514', 'active_clinic_requires_admin',
  'reativar clinica suspensa sem admin e negado'
);

-- A regra vale tambem para o caminho service_role (sem bypass).
SELECT set_config('request.jwt.claim.role', 'service_role', true);
SELECT throws_ok(
  $$DELETE FROM public.clinic_memberships
    WHERE clinic_id = 'c3000000-0000-4000-8000-00000000000a'
      AND user_id = '30000000-0000-4000-8000-0000000000a1'$$,
  '23514', 'active_clinic_requires_admin',
  'service_role tambem nao remove o ultimo admin (sem bypass por claim)'
);
SELECT set_config('request.jwt.claim.role', '', true);

SELECT ok(
  (SELECT count(*) = 1 FROM public.clinic_memberships
   WHERE clinic_id = 'c3000000-0000-4000-8000-00000000000a'
     AND role = 'clinic_admin' AND status = 'active'),
  'depois dos negativos, A continua com seu admin'
);

-- Positivos.
SELECT lives_ok(
  $$DELETE FROM public.clinic_memberships
    WHERE clinic_id = 'c3000000-0000-4000-8000-00000000000b'
      AND user_id = '30000000-0000-4000-8000-0000000000b1'$$,
  'remover um admin quando ha outro e aceito'
);

SELECT throws_ok(
  $$UPDATE public.clinic_memberships SET status = 'inactive'
    WHERE clinic_id = 'c3000000-0000-4000-8000-00000000000b'
      AND user_id = '30000000-0000-4000-8000-0000000000b2'$$,
  '23514', 'active_clinic_requires_admin',
  'e o que sobrou passa a ser o ultimo: desativar e negado'
);

SELECT lives_ok(
  $$UPDATE public.clinic_memberships SET role = 'clinic_admin'
    WHERE clinic_id = 'c3000000-0000-4000-8000-00000000000a'
      AND user_id = '30000000-0000-4000-8000-0000000000a2'$$,
  'PROD-2: promover vet a clinic_admin continua possivel depois da migration'
);

SELECT lives_ok(
  $$UPDATE public.clinic_memberships SET role = 'vet'
    WHERE clinic_id = 'c3000000-0000-4000-8000-00000000000a'
      AND user_id = '30000000-0000-4000-8000-0000000000a1'$$,
  'com dois admins, rebaixar um deles e aceito'
);

SELECT lives_ok(
  $$UPDATE public.clinic_memberships SET status = 'inactive'
    WHERE clinic_id = 'c3000000-0000-4000-8000-000000000005'
      AND user_id = '30000000-0000-4000-8000-0000000000c1'$$,
  'clinica suspensa nao e afetada (mudanca de membership aceita)'
);

SELECT lives_ok(
  $$UPDATE public.clinics SET status = 'suspended'
    WHERE id = 'c3000000-0000-4000-8000-00000000000b'$$,
  'suspender clinica e aceito'
);

SELECT lives_ok(
  $$UPDATE public.clinic_memberships SET status = 'inactive'
    WHERE clinic_id = 'c3000000-0000-4000-8000-00000000000b'
      AND user_id = '30000000-0000-4000-8000-0000000000b2'$$,
  'em clinica suspensa, desativar o ultimo admin e aceito'
);

-- Clinica + primeiro admin na mesma transacao (modo adiado), depois forcar.
SET CONSTRAINTS public.ctrg_clinics_active_requires_admin, public.ctrg_memberships_keep_active_admin DEFERRED;

INSERT INTO public.clinics (id, nome, status)
VALUES ('c3000000-0000-4000-8000-00000000000f', 'Clinica Sintetica Nova', 'active');
INSERT INTO public.clinic_memberships (clinic_id, user_id, role)
VALUES ('c3000000-0000-4000-8000-00000000000f', '30000000-0000-4000-8000-0000000000c1', 'clinic_admin');

SELECT lives_ok(
  'SET CONSTRAINTS public.ctrg_clinics_active_requires_admin, public.ctrg_memberships_keep_active_admin IMMEDIATE',
  'criar clinica ativa e primeiro admin na mesma transacao e aceito'
);

SELECT * FROM finish();
ROLLBACK;
