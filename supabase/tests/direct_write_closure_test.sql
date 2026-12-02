-- ITER-003 (Sprint 3) — AC7 / AC8 / AC9 (banco) / AC10(c) / D1 = (i).
--
-- Prova o fechamento da escrita direta pela Data API e o contrato das RPCs
-- service_role que a substituem:
--   * M3: CHECK de tamanho (limite N aceito, N+1 recusado com 23514) em
--     todas as colunas de texto livre das cinco tabelas, inclusive pelo
--     caminho postgres/service_role; CHECKs validados (convalidated).
--   * M5: authenticated e anon sem INSERT/UPDATE (tabela e coluna) e sem
--     DELETE nas cinco tabelas; tentativa real como authenticated (vet,
--     clinic_admin e recepcao) -> 42501.
--   * M4: create/update de tutor e pet so por service_role; ator validado
--     por membership (recepcao, outra clinica, sem membership -> P0002);
--     lista fechada de chaves; clinic_id/created_by/data_obito/obito
--     recusados; concorrencia otimista de status; tutor da mesma clinica.
--
-- Papel de banco real: SET LOCAL ROLE authenticated/anon/service_role com
-- request.jwt.claims sinteticos. Tudo em BEGIN/ROLLBACK; dados sinteticos.
--
-- Fixtures:
--   clinica A c4000000-0000-4000-8000-00000000000a / B ...0b
--   VA vet A 40000000-0000-4000-8000-0000000000a1, AA admin A ...a2,
--   RA recepcao A ...a3, VB vet B ...b1, AB admin B ...b2, SM sem membership ...f1
--   tutor A 41000000-0000-4000-8000-00000000000a / tutor B ...0b
--   pet A 42000000-0000-4000-8000-00000000000a / pet B ...0b /
--   pet A em obito 42000000-0000-4000-8000-0000000000d0

BEGIN;
SELECT plan(93);

-- ---------------------------------------------------------------------------
-- Fixtures (como postgres)
-- ---------------------------------------------------------------------------
INSERT INTO auth.users (id, aud, role)
VALUES
  ('40000000-0000-4000-8000-0000000000a1', 'authenticated', 'authenticated'),
  ('40000000-0000-4000-8000-0000000000a2', 'authenticated', 'authenticated'),
  ('40000000-0000-4000-8000-0000000000a3', 'authenticated', 'authenticated'),
  ('40000000-0000-4000-8000-0000000000b1', 'authenticated', 'authenticated'),
  ('40000000-0000-4000-8000-0000000000b2', 'authenticated', 'authenticated'),
  ('40000000-0000-4000-8000-0000000000f1', 'authenticated', 'authenticated');

INSERT INTO public.clinics (id, nome)
VALUES
  ('c4000000-0000-4000-8000-00000000000a', 'Clinica Sintetica A'),
  ('c4000000-0000-4000-8000-00000000000b', 'Clinica Sintetica B');

INSERT INTO public.clinic_memberships (clinic_id, user_id, role)
VALUES
  ('c4000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-0000000000a1', 'vet'),
  ('c4000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-0000000000a2', 'clinic_admin'),
  ('c4000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-0000000000a3', 'recepcao'),
  ('c4000000-0000-4000-8000-00000000000b', '40000000-0000-4000-8000-0000000000b1', 'vet'),
  ('c4000000-0000-4000-8000-00000000000b', '40000000-0000-4000-8000-0000000000b2', 'clinic_admin');

INSERT INTO public.tutores (id, nome, telefone, clinic_id, created_by)
VALUES
  ('41000000-0000-4000-8000-00000000000a', 'Tutor Sintetico A', '00000000000',
   'c4000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-0000000000a1'),
  ('41000000-0000-4000-8000-00000000000b', 'Tutor Sintetico B', '00000000000',
   'c4000000-0000-4000-8000-00000000000b', '40000000-0000-4000-8000-0000000000b1');

INSERT INTO public.pets (id, tutor_id, nome, especie, clinic_id, created_by, status_paciente, data_obito)
VALUES
  ('42000000-0000-4000-8000-00000000000a', '41000000-0000-4000-8000-00000000000a', 'Paciente A',
   'canino', 'c4000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-0000000000a1', 'ativo', NULL),
  ('42000000-0000-4000-8000-00000000000b', '41000000-0000-4000-8000-00000000000b', 'Paciente B',
   'felino', 'c4000000-0000-4000-8000-00000000000b', '40000000-0000-4000-8000-0000000000b1', 'ativo', NULL),
  ('42000000-0000-4000-8000-0000000000d0', '41000000-0000-4000-8000-00000000000a', 'Paciente Obito',
   'canino', 'c4000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-0000000000a1', 'obito', DATE '2026-11-01');

INSERT INTO public.triagens (id, pet_id, tutor_id, clinic_id, created_by)
VALUES ('43000000-0000-4000-8000-00000000000a', '42000000-0000-4000-8000-00000000000a',
        '41000000-0000-4000-8000-00000000000a', 'c4000000-0000-4000-8000-00000000000a',
        '40000000-0000-4000-8000-0000000000a1');

INSERT INTO public.follow_ups (id, triagem_id, clinic_id, created_by)
VALUES ('44000000-0000-4000-8000-00000000000a', '43000000-0000-4000-8000-00000000000a',
        'c4000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-0000000000a1');

INSERT INTO public.colaboradores (id, nome, email, cargo, clinic_id, created_by)
VALUES ('45000000-0000-4000-8000-00000000000a', 'Colaborador Sintetico', 'colab@example.invalid',
        'Auxiliar', 'c4000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-0000000000a2');

-- ---------------------------------------------------------------------------
-- M3: CHECK de tamanho
-- ---------------------------------------------------------------------------
SELECT is(
  (SELECT count(*) FROM pg_constraint
   WHERE conname ~ '^chk_(tutores|pets|triagens|follow_ups|colaboradores)_[a-z_]+_len$'
     AND contype = 'c' AND convalidated),
  20::bigint,
  'M3: 20 CHECKs de tamanho, todos validados (convalidated)'
);

CREATE FUNCTION pg_temp.len_violations(p_extra integer)
RETURNS SETOF text
LANGUAGE plpgsql
AS $fn$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT * FROM (VALUES
      ('tutores', 'nome', 120, '41000000-0000-4000-8000-00000000000a'),
      ('tutores', 'telefone', 32, '41000000-0000-4000-8000-00000000000a'),
      ('tutores', 'email', 254, '41000000-0000-4000-8000-00000000000a'),
      ('tutores', 'cpf', 32, '41000000-0000-4000-8000-00000000000a'),
      ('tutores', 'cep', 16, '41000000-0000-4000-8000-00000000000a'),
      ('tutores', 'endereco', 255, '41000000-0000-4000-8000-00000000000a'),
      ('tutores', 'cidade', 120, '41000000-0000-4000-8000-00000000000a'),
      ('tutores', 'estado', 2, '41000000-0000-4000-8000-00000000000a'),
      ('tutores', 'lgpd_ip', 64, '41000000-0000-4000-8000-00000000000a'),
      ('pets', 'nome', 120, '42000000-0000-4000-8000-00000000000a'),
      ('pets', 'especie', 32, '42000000-0000-4000-8000-00000000000a'),
      ('pets', 'raca', 120, '42000000-0000-4000-8000-00000000000a'),
      ('triagens', 'observacoes', 4000, '43000000-0000-4000-8000-00000000000a'),
      ('triagens', 'status', 32, '43000000-0000-4000-8000-00000000000a'),
      ('follow_ups', 'canal', 32, '44000000-0000-4000-8000-00000000000a'),
      ('colaboradores', 'nome', 120, '45000000-0000-4000-8000-00000000000a'),
      ('colaboradores', 'email', 254, '45000000-0000-4000-8000-00000000000a'),
      ('colaboradores', 'cargo', 120, '45000000-0000-4000-8000-00000000000a'),
      ('colaboradores', 'crmv', 32, '45000000-0000-4000-8000-00000000000a'),
      ('colaboradores', 'telefone', 32, '45000000-0000-4000-8000-00000000000a')
    ) AS v(tbl, col, lim, row_id)
  LOOP
    BEGIN
      EXECUTE format('UPDATE public.%I SET %I = repeat(''x'', %s) WHERE id = %L',
                     r.tbl, r.col, r.lim + p_extra, r.row_id);
      IF p_extra > 0 THEN
        RETURN NEXT r.tbl || '.' || r.col || ':accepted';
      END IF;
      -- desfaz o valor de teste mantendo a linha valida
      RAISE EXCEPTION USING ERRCODE = 'P0003', MESSAGE = 'undo';
    EXCEPTION
      WHEN check_violation THEN
        IF p_extra = 0 THEN
          RETURN NEXT r.tbl || '.' || r.col || ':rejected_at_limit';
        END IF;
      WHEN SQLSTATE 'P0003' THEN
        NULL;
    END;
  END LOOP;
END;
$fn$;

-- Captura SQLSTATE/MESSAGE/DETAIL de um erro (para provar que nao vaza linha).
CREATE FUNCTION pg_temp.err_info(p_sql text)
RETURNS text
LANGUAGE plpgsql
AS $fn$
DECLARE
  v_state text;
  v_msg text;
  v_detail text;
BEGIN
  EXECUTE p_sql;
  RETURN 'no error';
EXCEPTION WHEN OTHERS THEN
  GET STACKED DIAGNOSTICS v_state = RETURNED_SQLSTATE, v_msg = MESSAGE_TEXT, v_detail = PG_EXCEPTION_DETAIL;
  RETURN v_state || '|' || v_msg || '|' || COALESCE(v_detail, '');
END;
$fn$;

SELECT is_empty(
  'SELECT * FROM pg_temp.len_violations(0)',
  'M3: valor exatamente no limite e aceito nas 20 colunas'
);

SELECT is_empty(
  'SELECT * FROM pg_temp.len_violations(1)',
  'M3: limite + 1 caractere e recusado (23514) nas 20 colunas, mesmo como postgres'
);

-- ---------------------------------------------------------------------------
-- M5: privilegios de escrita direta
-- ---------------------------------------------------------------------------
SELECT is_empty(
  $$SELECT r || ':' || t || ':' || p
    FROM unnest(ARRAY['authenticated', 'anon']) AS r
    CROSS JOIN unnest(ARRAY['public.tutores', 'public.pets', 'public.triagens',
                            'public.follow_ups', 'public.colaboradores']) AS t
    CROSS JOIN unnest(ARRAY['INSERT', 'UPDATE', 'DELETE', 'TRUNCATE']) AS p
    WHERE has_table_privilege(r, t, p)
       OR (p IN ('INSERT', 'UPDATE') AND has_any_column_privilege(r, t, p))$$,
  'M5: authenticated e anon sem INSERT/UPDATE (tabela ou coluna), DELETE e TRUNCATE nas 5 tabelas'
);

SELECT ok(
  has_table_privilege('authenticated', 'public.tutores', 'SELECT')
  AND has_table_privilege('authenticated', 'public.pets', 'SELECT'),
  'M5: leitura de authenticated preservada (RLS continua filtrando)'
);

SELECT ok(
  (SELECT count(*) FROM pg_policies
   WHERE schemaname = 'public'
     AND tablename IN ('tutores', 'pets', 'triagens', 'follow_ups', 'colaboradores')
     AND cmd IN ('INSERT', 'UPDATE')) = 10,
  'M5: policies de INSERT/UPDATE permanecem (rollback = re-GRANT)'
);

-- Tentativas reais como authenticated.
SELECT set_config('request.jwt.claims',
  '{"sub":"40000000-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
SET LOCAL ROLE authenticated;

SELECT throws_ok(
  $$INSERT INTO public.tutores (nome, telefone, clinic_id, created_by)
    VALUES ('X', '0', 'c4000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-0000000000a1')$$,
  '42501', 'permission denied for table tutores', 'VA: INSERT direto em tutores na propria clinica -> 42501');
SELECT throws_ok(
  $$UPDATE public.tutores SET nome = 'Y' WHERE id = '41000000-0000-4000-8000-00000000000a'$$,
  '42501', 'permission denied for table tutores', 'VA: UPDATE direto em tutores -> 42501');
SELECT throws_ok(
  $$INSERT INTO public.pets (nome, tutor_id, especie, clinic_id, created_by)
    VALUES ('X', '41000000-0000-4000-8000-00000000000a', 'canino',
            'c4000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-0000000000a1')$$,
  '42501', 'permission denied for table pets', 'VA: INSERT direto em pets -> 42501');
SELECT throws_ok(
  $$UPDATE public.pets SET nome = 'Y' WHERE id = '42000000-0000-4000-8000-00000000000a'$$,
  '42501', 'permission denied for table pets', 'VA: UPDATE direto em pets -> 42501');
SELECT throws_ok(
  $$INSERT INTO public.triagens (pet_id, clinic_id, created_by)
    VALUES ('42000000-0000-4000-8000-00000000000a', 'c4000000-0000-4000-8000-00000000000a',
            '40000000-0000-4000-8000-0000000000a1')$$,
  '42501', 'permission denied for table triagens', 'VA: INSERT direto em triagens -> 42501');
SELECT throws_ok(
  $$UPDATE public.triagens SET observacoes = 'Y' WHERE id = '43000000-0000-4000-8000-00000000000a'$$,
  '42501', 'permission denied for table triagens', 'VA: UPDATE direto em triagens -> 42501');
SELECT throws_ok(
  $$INSERT INTO public.follow_ups (triagem_id, clinic_id, created_by)
    VALUES ('43000000-0000-4000-8000-00000000000a', 'c4000000-0000-4000-8000-00000000000a',
            '40000000-0000-4000-8000-0000000000a1')$$,
  '42501', 'permission denied for table follow_ups', 'VA: INSERT direto em follow_ups -> 42501');
SELECT throws_ok(
  $$UPDATE public.follow_ups SET canal = 'sms' WHERE id = '44000000-0000-4000-8000-00000000000a'$$,
  '42501', 'permission denied for table follow_ups', 'VA: UPDATE direto em follow_ups -> 42501');
SELECT throws_ok(
  $$DELETE FROM public.tutores WHERE id = '41000000-0000-4000-8000-00000000000a'$$,
  '42501', 'permission denied for table tutores', 'AC8(c): DELETE continua indisponivel a authenticated');
SELECT throws_ok(
  $$UPDATE public.pets SET clinic_id = 'c4000000-0000-4000-8000-00000000000b'
    WHERE id = '42000000-0000-4000-8000-00000000000a'$$,
  '42501', 'permission denied for table pets', 'AC8(d): clinic_id imutavel pela Data API');
SELECT throws_ok(
  $$UPDATE public.tutores SET created_by = '40000000-0000-4000-8000-0000000000a2'
    WHERE id = '41000000-0000-4000-8000-00000000000a'$$,
  '42501', 'permission denied for table tutores', 'AC8(d): created_by imutavel pela Data API');
SELECT throws_ok(
  $$SELECT * FROM public.create_tutor('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a1', '{"nome":"X","telefone":"0"}'::jsonb)$$,
  '42501', 'permission denied for function create_tutor', 'VA: RPC create_tutor nao executavel por authenticated');
SELECT throws_ok(
  $$SELECT * FROM public.update_pet('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a1', '42000000-0000-4000-8000-00000000000a',
      '{"nome":"X"}'::jsonb, NULL)$$,
  '42501', 'permission denied for function update_pet', 'VA: RPC update_pet nao executavel por authenticated');
RESET ROLE;

-- clinic_admin e recepcao (AC10(c)).
SELECT set_config('request.jwt.claims',
  '{"sub":"40000000-0000-4000-8000-0000000000a2","role":"authenticated"}', true);
SET LOCAL ROLE authenticated;
SELECT throws_ok(
  $$INSERT INTO public.colaboradores (nome, email, cargo, clinic_id, created_by)
    VALUES ('X', 'x@example.invalid', 'Y', 'c4000000-0000-4000-8000-00000000000a',
            '40000000-0000-4000-8000-0000000000a2')$$,
  '42501', 'permission denied for table colaboradores', 'AA: INSERT direto em colaboradores -> 42501');
SELECT throws_ok(
  $$UPDATE public.colaboradores SET cargo = 'Z' WHERE id = '45000000-0000-4000-8000-00000000000a'$$,
  '42501', 'permission denied for table colaboradores', 'AA: UPDATE direto em colaboradores -> 42501');
SELECT throws_ok(
  $$INSERT INTO public.tutores (nome, telefone, clinic_id, created_by)
    VALUES ('X', '0', 'c4000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-0000000000a2')$$,
  '42501', 'permission denied for table tutores', 'AA: INSERT direto em tutores -> 42501');
RESET ROLE;

SELECT set_config('request.jwt.claims',
  '{"sub":"40000000-0000-4000-8000-0000000000a3","role":"authenticated"}', true);
SET LOCAL ROLE authenticated;
SELECT is(
  (SELECT count(*) FROM public.tutores WHERE clinic_id = 'c4000000-0000-4000-8000-00000000000a'),
  1::bigint, 'AC10(c) recepcao: le tutores da propria clinica (inalterado)');
SELECT throws_ok(
  $$INSERT INTO public.tutores (nome, telefone, clinic_id, created_by)
    VALUES ('X', '0', 'c4000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-0000000000a3')$$,
  '42501', 'permission denied for table tutores', 'AC10(c) recepcao: perdeu o INSERT direto em tutores (consequencia de D1)');
SELECT throws_ok(
  $$UPDATE public.pets SET nome = 'Y' WHERE id = '42000000-0000-4000-8000-00000000000a'$$,
  '42501', 'permission denied for table pets', 'AC10(c) recepcao: perdeu o UPDATE direto em pets');
RESET ROLE;

SET LOCAL ROLE anon;
SELECT throws_ok(
  $$SELECT * FROM public.create_pet('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a1', '{}'::jsonb)$$,
  '42501', 'permission denied for function create_pet', 'anon: RPC create_pet nao executavel');
SELECT throws_ok(
  $$INSERT INTO public.tutores (nome, telefone, clinic_id)
    VALUES ('X', '0', 'c4000000-0000-4000-8000-00000000000a')$$,
  '42501', 'permission denied for table tutores', 'anon: INSERT em tutores -> 42501');
RESET ROLE;

-- ---------------------------------------------------------------------------
-- M4: catalogo das RPCs
-- ---------------------------------------------------------------------------
SELECT is(
  (SELECT count(*) FROM pg_proc AS p JOIN pg_namespace AS n ON n.oid = p.pronamespace
   WHERE n.nspname = 'private'
     AND p.proname IN ('create_tutor', 'update_tutor', 'create_pet', 'update_pet')
     AND p.prosecdef
     AND pg_get_userbyid(p.proowner) = 'postgres'
     AND coalesce(array_to_string(p.proconfig, ','), '') IN ('search_path=', 'search_path=""', 'search_path=''''')),
  4::bigint,
  'M4: nucleos private SECURITY DEFINER, dono postgres, search_path vazio'
);

SELECT is(
  (SELECT count(*) FROM pg_proc AS p JOIN pg_namespace AS n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public'
     AND p.proname IN ('create_tutor', 'update_tutor', 'create_pet', 'update_pet')
     AND NOT p.prosecdef
     AND coalesce(array_to_string(p.proconfig, ','), '') IN ('search_path=', 'search_path=""', 'search_path=''''')),
  4::bigint,
  'M4: wrappers public SECURITY INVOKER com search_path vazio'
);

SELECT is_empty(
  $$SELECT p.oid::regprocedure::text || ':' || r
    FROM pg_proc AS p JOIN pg_namespace AS n ON n.oid = p.pronamespace
    CROSS JOIN unnest(ARRAY['anon', 'authenticated']) AS r
    WHERE n.nspname IN ('public', 'private')
      AND p.proname IN ('create_tutor', 'update_tutor', 'create_pet', 'update_pet',
                        'assert_service_role_request', 'assert_tenant_payload_keys',
                        'tenant_payload_text', 'tenant_payload_number', 'assert_tutor_field_formats',
                        'pet_payload_especie', 'pet_payload_status', 'pet_payload_tutor')
      AND has_function_privilege(r, p.oid, 'EXECUTE')$$,
  'M4: nenhuma funcao nova executavel por anon/authenticated'
);

SELECT is(
  (SELECT count(*) FROM pg_proc AS p JOIN pg_namespace AS n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public'
     AND p.proname IN ('create_tutor', 'update_tutor', 'create_pet', 'update_pet')
     AND has_function_privilege('service_role', p.oid, 'EXECUTE')),
  4::bigint,
  'M4: as 4 RPCs sao executaveis por service_role'
);

SELECT is_empty(
  $$SELECT p.proname FROM pg_proc AS p JOIN pg_namespace AS n ON n.oid = p.pronamespace
    WHERE n.nspname = 'private'
      AND p.proname IN ('assert_service_role_request', 'assert_tenant_payload_keys',
                        'tenant_payload_text', 'tenant_payload_number', 'assert_tutor_field_formats',
                        'pet_payload_especie', 'pet_payload_status', 'pet_payload_tutor')
      AND has_function_privilege('service_role', p.oid, 'EXECUTE')$$,
  'M4: helpers internos nao executaveis nem por service_role'
);

-- ---------------------------------------------------------------------------
-- M4: comportamento como service_role
-- ---------------------------------------------------------------------------
CREATE TEMP TABLE t_ids (label text PRIMARY KEY, id uuid) ON COMMIT DROP;
GRANT ALL ON t_ids TO service_role;

SELECT set_config('request.jwt.claims', '{"role":"authenticated"}', true);
SET LOCAL ROLE service_role;
SELECT throws_ok(
  $$SELECT * FROM public.create_tutor('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a1', '{"nome":"X","telefone":"0"}'::jsonb)$$,
  '42501', 'service_role_required',
  'guarda interna: papel de banco service_role sem claim service_role e recusado');
RESET ROLE;

SELECT set_config('request.jwt.claims', '{"role":"service_role"}', true);
SET LOCAL ROLE service_role;

-- create_tutor
SELECT lives_ok(
  $$INSERT INTO t_ids
    SELECT 'tutor_novo', r.tutor_id
    FROM public.create_tutor('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a1',
      jsonb_build_object('nome', '  Tutor Novo  ', 'telefone', '11999990000',
                         'email', 'novo@example.invalid', 'cpf', '00000000191',
                         'estado', 'sp', 'cidade', '', 'lgpd_aceito', true)) AS r
    WHERE r.disposition = 'created'$$,
  'create_tutor: VA cria tutor na propria clinica (controle positivo de escrita do Vet A)');
RESET ROLE;

SELECT ok(
  (SELECT t.clinic_id = 'c4000000-0000-4000-8000-00000000000a'
          AND t.created_by = '40000000-0000-4000-8000-0000000000a1'
          AND t.nome = 'Tutor Novo'
          AND t.estado = 'SP'
          AND t.cidade IS NULL
          AND t.lgpd_aceito_em IS NOT NULL
   FROM public.tutores AS t JOIN t_ids AS i ON i.id = t.id WHERE i.label = 'tutor_novo'),
  'create_tutor: clinic_id e created_by vem dos parametros; texto aparado; UF maiuscula; consentimento datado pelo banco');

SET LOCAL ROLE service_role;
SELECT throws_ok(
  $$SELECT * FROM public.create_tutor('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a3', '{"nome":"X","telefone":"0"}'::jsonb)$$,
  'P0002', 'clinic_not_found', 'create_tutor: ator recepcao recusado (D6)');
SELECT throws_ok(
  $$SELECT * FROM public.create_tutor('c4000000-0000-4000-8000-00000000000b',
      '40000000-0000-4000-8000-0000000000a1', '{"nome":"X","telefone":"0"}'::jsonb)$$,
  'P0002', 'clinic_not_found', 'create_tutor: VA em clinica alheia recusado');
SELECT throws_ok(
  $$SELECT * FROM public.create_tutor('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000f1', '{"nome":"X","telefone":"0"}'::jsonb)$$,
  'P0002', 'clinic_not_found', 'create_tutor: ator forjado sem membership recusado');
SELECT throws_ok(
  $$SELECT * FROM public.create_tutor('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a1',
      '{"nome":"X","telefone":"0","clinic_id":"c4000000-0000-4000-8000-00000000000b"}'::jsonb)$$,
  '22023', 'forbidden_field', 'create_tutor: clinic_id no payload recusado');
SELECT throws_ok(
  $$SELECT * FROM public.create_tutor('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a1',
      '{"nome":"X","telefone":"0","created_by":"40000000-0000-4000-8000-0000000000a2"}'::jsonb)$$,
  '22023', 'forbidden_field', 'create_tutor: created_by no payload recusado');
SELECT throws_ok(
  $$SELECT * FROM public.create_tutor('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a1',
      '{"nome":"X","telefone":"0","lgpd_aceito_em":"2020-01-01"}'::jsonb)$$,
  '22023', 'unknown_field', 'create_tutor: chave fora da lista fechada recusada (mass assignment)');
SELECT throws_ok(
  $$SELECT * FROM public.create_tutor('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a1', '{"nome":"X"}'::jsonb)$$,
  '22023', 'invalid_field', 'create_tutor: telefone obrigatorio');
SELECT throws_ok(
  $$SELECT * FROM public.create_tutor('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a1', '{"nome":"X","telefone":"0","email":"sem-arroba"}'::jsonb)$$,
  '22023', 'invalid_field', 'create_tutor: e-mail invalido recusado');
SELECT throws_ok(
  $$SELECT * FROM public.create_tutor('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a1', '{"nome":"X","telefone":"0","estado":"S1"}'::jsonb)$$,
  '22023', 'invalid_field', 'create_tutor: UF invalida recusada');
SELECT throws_ok(
  $$SELECT * FROM public.create_tutor('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a1', '{"nome":"X","telefone":12}'::jsonb)$$,
  '22023', 'invalid_field', 'create_tutor: tipo errado recusado');
SELECT throws_ok(
  $$SELECT * FROM public.create_tutor('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a1',
      jsonb_build_object('nome', repeat('x', 121), 'telefone', '0'))$$,
  '23514', 'field_too_long', 'create_tutor: nome com 121 caracteres recusado pelo CHECK');
SELECT is(
  pg_temp.err_info($$SELECT * FROM public.create_tutor('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a1',
      jsonb_build_object('nome', 'Nome Sintetico', 'telefone', '0', 'cidade', repeat('z', 121)))$$),
  '23514|field_too_long|cidade',
  'create_tutor: erro de tamanho traz so o nome do campo (sem "Failing row contains" com PII)');
SELECT lives_ok(
  $$SELECT * FROM public.create_tutor('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a2',
      jsonb_build_object('nome', repeat('x', 120), 'telefone', '0'))$$,
  'create_tutor: nome com 120 caracteres aceito (clinic_admin)');
SELECT throws_ok(
  $$SELECT * FROM public.create_tutor('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a1', '[]'::jsonb)$$,
  '22023', 'invalid_request', 'create_tutor: payload que nao e objeto recusado');

-- ADV-08 (20261202120600): obrigatorio sem caractere visivel = vazio.
SELECT throws_ok(
  $$SELECT * FROM public.create_tutor('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a1', jsonb_build_object('nome', E'\t\n', 'telefone', '1'))$$,
  '22023', 'invalid_field', 'ADV-08: nome so com tab/quebra de linha recusado');
SELECT throws_ok(
  $$SELECT * FROM public.create_tutor('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a1', jsonb_build_object('nome', U&'\200B', 'telefone', '1'))$$,
  '22023', 'invalid_field', 'ADV-08: nome so com zero-width space (U+200B) recusado');
SELECT is(
  pg_temp.err_info($$SELECT * FROM public.create_tutor('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a1',
      jsonb_build_object('nome', U&' \00A0\FEFF\2060\200D\3000\00AD\+0E0020 ', 'telefone', '1'))$$),
  '22023|invalid_field|nome',
  'ADV-08: nome so com NBSP/BOM/word-joiner/ZWJ/espaco ideografico/soft hyphen/tag recusado (DETAIL = nome do campo)');
SELECT throws_ok(
  $$SELECT * FROM public.create_tutor('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a1', jsonb_build_object('nome', 'Nome Sintetico', 'telefone', E'\r​'))$$,
  '22023', 'invalid_field', 'ADV-08: telefone obrigatorio invisivel recusado');
SELECT is(
  pg_temp.err_info($$SELECT * FROM public.create_tutor('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a1',
      jsonb_build_object('nome', 'Nome Sintetico', 'telefone', '1', 'email_de_fulano@example.test', 'x'))$$),
  '22023|unknown_field|payload_key_not_allowed',
  'ADV-09 INFO-b: unknown_field nao ecoa a chave enviada pelo cliente no DETAIL');
SELECT lives_ok(
  $$SELECT * FROM public.create_tutor('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a1',
      jsonb_build_object('nome', U&'Tutor Invisivel\200B', 'telefone', '1', 'cidade', U&'\200B\00A0'))$$,
  'ADV-08: nome com caractere visivel aceito; opcional so invisivel nao bloqueia');
SELECT ok(
  (SELECT count(*) = 1 AND bool_and(cidade IS NULL)
   FROM public.tutores WHERE nome = U&'Tutor Invisivel\200B'),
  'ADV-08: campo opcional so com caracteres invisiveis vira NULL (como string vazia)');

-- update_tutor
SELECT results_eq(
  $$SELECT disposition, tutor_id FROM public.update_tutor('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a1', '41000000-0000-4000-8000-00000000000a',
      '{"nome":"Tutor A Editado","email":null}'::jsonb)$$,
  $$VALUES ('updated'::text, '41000000-0000-4000-8000-00000000000a'::uuid)$$,
  'update_tutor: VA edita tutor da propria clinica');
SELECT throws_ok(
  $$SELECT * FROM public.update_tutor('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a1', '41000000-0000-4000-8000-00000000000b',
      '{"nome":"X"}'::jsonb)$$,
  'P0002', 'tutor_not_found', 'update_tutor: tutor de B com p_clinic_id A -> tutor_not_found');
SELECT throws_ok(
  $$SELECT * FROM public.update_tutor('c4000000-0000-4000-8000-00000000000b',
      '40000000-0000-4000-8000-0000000000a1', '41000000-0000-4000-8000-00000000000b',
      '{"nome":"X"}'::jsonb)$$,
  'P0002', 'tutor_not_found', 'update_tutor: VA declarando clinica B -> tutor_not_found');
SELECT throws_ok(
  $$SELECT * FROM public.update_tutor('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a3', '41000000-0000-4000-8000-00000000000a',
      '{"nome":"X"}'::jsonb)$$,
  'P0002', 'tutor_not_found', 'update_tutor: ator recepcao recusado');
SELECT throws_ok(
  $$SELECT * FROM public.update_tutor('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a1', '41000000-0000-4000-8000-00000000000a',
      '{"clinic_id":"c4000000-0000-4000-8000-00000000000b"}'::jsonb)$$,
  '22023', 'forbidden_field', 'update_tutor: trocar clinic_id recusado');
SELECT throws_ok(
  $$SELECT * FROM public.update_tutor('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a1', '41000000-0000-4000-8000-00000000000a',
      '{"id":"41000000-0000-4000-8000-00000000000b"}'::jsonb)$$,
  '22023', 'forbidden_field', 'update_tutor: trocar id recusado');
SELECT throws_ok(
  $$SELECT * FROM public.update_tutor('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a1', '41000000-0000-4000-8000-00000000000a',
      '{}'::jsonb)$$,
  '22023', 'empty_update', 'update_tutor: payload vazio recusado');
SELECT throws_ok(
  $$SELECT * FROM public.update_tutor('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a1', '41000000-0000-4000-8000-00000000000a',
      '{"nome":null}'::jsonb)$$,
  '22023', 'invalid_field', 'update_tutor: limpar campo obrigatorio recusado');
SELECT throws_ok(
  $$SELECT * FROM public.update_tutor('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a1', '41000000-0000-4000-8000-00000000000a',
      jsonb_build_object('endereco', repeat('x', 256)))$$,
  '23514', 'field_too_long', 'update_tutor: endereco com 256 caracteres recusado');
RESET ROLE;

SELECT ok(
  (SELECT nome = 'Tutor A Editado' AND email IS NULL AND telefone = '00000000000'
          AND clinic_id = 'c4000000-0000-4000-8000-00000000000a'
          AND created_by = '40000000-0000-4000-8000-0000000000a1'
   FROM public.tutores WHERE id = '41000000-0000-4000-8000-00000000000a'),
  'update_tutor: so as chaves enviadas mudaram; clinic_id e created_by intactos');
SELECT ok(
  (SELECT nome = 'Tutor Sintetico B' FROM public.tutores WHERE id = '41000000-0000-4000-8000-00000000000b'),
  'tutor de B intacto depois das tentativas');

SET LOCAL ROLE service_role;
-- create_pet
SELECT lives_ok(
  $$INSERT INTO t_ids
    SELECT 'pet_novo', r.pet_id
    FROM public.create_pet('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a1',
      '{"nome":"Pet Novo","tutor_id":"41000000-0000-4000-8000-00000000000a","especie":"Felino",
        "idade_anos":3,"idade_meses":2,"peso_atual":4.5}'::jsonb) AS r
    WHERE r.disposition = 'created'$$,
  'create_pet: VA cria pet com tutor da propria clinica');
SELECT throws_ok(
  $$SELECT * FROM public.create_pet('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a1',
      '{"nome":"X","tutor_id":"41000000-0000-4000-8000-00000000000b","especie":"canino"}'::jsonb)$$,
  'P0002', 'tutor_not_found', 'AC1(d) create_pet: tutor de outra clinica -> tutor_not_found');
SELECT throws_ok(
  $$SELECT * FROM public.create_pet('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a3',
      '{"nome":"X","tutor_id":"41000000-0000-4000-8000-00000000000a","especie":"canino"}'::jsonb)$$,
  'P0002', 'clinic_not_found', 'create_pet: ator recepcao recusado');
SELECT throws_ok(
  $$SELECT * FROM public.create_pet('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a1',
      '{"nome":"X","tutor_id":"41000000-0000-4000-8000-00000000000a","especie":"canino","status_paciente":"obito"}'::jsonb)$$,
  '22023', 'death_workflow_required', 'create_pet: status obito recusado (fluxo proprio)');
SELECT throws_ok(
  $$SELECT * FROM public.create_pet('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a1',
      '{"nome":"X","tutor_id":"41000000-0000-4000-8000-00000000000a","especie":"canino","data_obito":"2026-01-01"}'::jsonb)$$,
  '22023', 'forbidden_field', 'create_pet: data_obito recusado');
SELECT throws_ok(
  $$SELECT * FROM public.create_pet('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a1',
      '{"nome":"X","tutor_id":"41000000-0000-4000-8000-00000000000a","especie":"dragao"}'::jsonb)$$,
  '22023', 'invalid_field', 'create_pet: especie fora da lista recusada');
SELECT throws_ok(
  $$SELECT * FROM public.create_pet('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a1',
      '{"nome":"X","tutor_id":"41000000-0000-4000-8000-00000000000a","especie":"canino","idade_meses":12}'::jsonb)$$,
  '22023', 'invalid_field', 'create_pet: idade_meses fora de 0-11 recusada');
SELECT throws_ok(
  $$SELECT * FROM public.create_pet('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a1',
      '{"nome":"X","tutor_id":"nao-e-uuid","especie":"canino"}'::jsonb)$$,
  '22023', 'invalid_field', 'create_pet: tutor_id malformado recusado');
SELECT throws_ok(
  $$SELECT * FROM public.create_pet('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a1',
      jsonb_build_object('nome', 'X', 'tutor_id', '41000000-0000-4000-8000-00000000000a',
                         'especie', 'canino', 'raca', repeat('x', 121)))$$,
  '23514', 'field_too_long', 'create_pet: raca com 121 caracteres recusada');
RESET ROLE;

SELECT ok(
  (SELECT p.clinic_id = 'c4000000-0000-4000-8000-00000000000a'
          AND p.created_by = '40000000-0000-4000-8000-0000000000a1'
          AND p.especie = 'felino' AND p.status_paciente = 'ativo'
          AND p.idade_anos = 3 AND p.peso_atual = 4.5 AND p.data_obito IS NULL
   FROM public.pets AS p JOIN t_ids AS i ON i.id = p.id WHERE i.label = 'pet_novo'),
  'create_pet: clinica, autor, especie normalizada e status padrao ativo');

SET LOCAL ROLE service_role;
-- update_pet
SELECT throws_ok(
  $$SELECT * FROM public.update_pet('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a1', '42000000-0000-4000-8000-00000000000a',
      '{"status_paciente":"alta"}'::jsonb, 'em_tratamento')$$,
  'P0001', 'state_conflict', 'update_pet: status esperado divergente -> state_conflict');
SELECT results_eq(
  $$SELECT disposition, pet_id FROM public.update_pet('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a1', '42000000-0000-4000-8000-00000000000a',
      '{"status_paciente":"em_tratamento","peso_atual":12.3}'::jsonb, 'ativo')$$,
  $$VALUES ('updated'::text, '42000000-0000-4000-8000-00000000000a'::uuid)$$,
  'update_pet: status esperado correto -> atualizado');
SELECT throws_ok(
  $$SELECT * FROM public.update_pet('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a1', '42000000-0000-4000-8000-0000000000d0',
      '{"status_paciente":"ativo"}'::jsonb)$$,
  'P0001', 'death_status_immutable', 'update_pet: pet em obito nao volta a ativo');
SELECT throws_ok(
  $$SELECT * FROM public.update_pet('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a1', '42000000-0000-4000-8000-00000000000a',
      '{"status_paciente":"obito"}'::jsonb)$$,
  '22023', 'death_workflow_required', 'update_pet: obito so pelo fluxo dedicado');
SELECT throws_ok(
  $$SELECT * FROM public.update_pet('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a1', '42000000-0000-4000-8000-00000000000a',
      '{"data_obito":"2026-01-01"}'::jsonb)$$,
  '22023', 'forbidden_field', 'update_pet: data_obito recusado');
SELECT throws_ok(
  $$SELECT * FROM public.update_pet('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a1', '42000000-0000-4000-8000-00000000000a',
      '{"tutor_id":"41000000-0000-4000-8000-00000000000b"}'::jsonb)$$,
  'P0002', 'tutor_not_found', 'AC1(d) update_pet: trocar para tutor de outra clinica -> tutor_not_found');
SELECT throws_ok(
  $$SELECT * FROM public.update_pet('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a1', '42000000-0000-4000-8000-00000000000b',
      '{"nome":"X"}'::jsonb)$$,
  'P0002', 'pet_not_found', 'update_pet: pet de B com p_clinic_id A -> pet_not_found');
SELECT throws_ok(
  $$SELECT * FROM public.update_pet('c4000000-0000-4000-8000-00000000000b',
      '40000000-0000-4000-8000-0000000000a1', '42000000-0000-4000-8000-00000000000b',
      '{"nome":"X"}'::jsonb)$$,
  'P0002', 'pet_not_found', 'update_pet: VA declarando clinica B -> pet_not_found');
SELECT throws_ok(
  $$SELECT * FROM public.update_pet('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a3', '42000000-0000-4000-8000-00000000000a',
      '{"nome":"X"}'::jsonb)$$,
  'P0002', 'pet_not_found', 'update_pet: ator recepcao recusado');
SELECT throws_ok(
  $$SELECT * FROM public.update_pet('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a1', '42000000-0000-4000-8000-00000000000a',
      '{"created_by":"40000000-0000-4000-8000-0000000000a2"}'::jsonb)$$,
  '22023', 'forbidden_field', 'update_pet: created_by recusado');
SELECT throws_ok(
  $$SELECT * FROM public.update_pet('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a1', '42000000-0000-4000-8000-00000000000a',
      jsonb_build_object('nome', repeat('x', 121)))$$,
  '23514', 'field_too_long', 'update_pet: nome com 121 caracteres recusado');
SELECT throws_ok(
  $$SELECT * FROM public.update_pet('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a1', '42000000-0000-4000-8000-00000000000a',
      jsonb_build_object('nome', E'​\t⁠'))$$,
  '22023', 'invalid_field', 'ADV-08: update_pet com nome obrigatorio invisivel recusado');
SELECT lives_ok(
  $$SELECT * FROM public.update_pet('c4000000-0000-4000-8000-00000000000a',
      '40000000-0000-4000-8000-0000000000a2', '42000000-0000-4000-8000-0000000000d0',
      '{"nome":"Paciente Obito Renomeado"}'::jsonb)$$,
  'update_pet: pet em obito segue editavel fora do status (comportamento anterior)');
RESET ROLE;

SELECT ok(
  (SELECT status_paciente = 'em_tratamento' AND peso_atual = 12.3 AND nome = 'Paciente A'
          AND tutor_id = '41000000-0000-4000-8000-00000000000a'
          AND clinic_id = 'c4000000-0000-4000-8000-00000000000a'
   FROM public.pets WHERE id = '42000000-0000-4000-8000-00000000000a'),
  'update_pet: so as chaves enviadas mudaram; tutor e clinica intactos');
SELECT ok(
  (SELECT status_paciente = 'obito' AND data_obito = DATE '2026-11-01'
   FROM public.pets WHERE id = '42000000-0000-4000-8000-0000000000d0'),
  'update_pet: pet em obito manteve status e data');
SELECT ok(
  (SELECT nome = 'Paciente B' FROM public.pets WHERE id = '42000000-0000-4000-8000-00000000000b'),
  'pet de B intacto depois das tentativas');

SELECT * FROM finish();
ROLLBACK;
