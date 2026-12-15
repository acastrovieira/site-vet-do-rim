-- REL-FIX-107 (B-137) — pgTAP da função private.populate_exam_result_items
-- depois da migration 20261216120000: grava só números (valor, data da coleta
-- e espécie do cadastro), sem faixa de referência, sem unidade e sem status
-- calculado (decisão D17 do dono; decisões D2 a D5 do @po na story).
--
-- Casos (story REL-FIX-107, Desenho item 8 e D5):
--   (a) pet canino: 25 linhas, ref_min/ref_max/status_ref/unidade nulos;
--   (b) o mesmo para felino e para espécie fora de canino/felino (equino);
--   (c) valor, categoria, especie e data_coleta batem com o resultado_ia;
--   (d) lista fechada D5 sobre o prosrc da função (d1 a d5);
--   (e) linha pré-gravada de OUTRO laudo continua igual;
--   (f) re-chamada no mesmo laudo põe NULL nos campos de faixa, status e
--       unidade da linha pré-gravada (D2), sem apagar o valor novo;
--   (g) dono, SECURITY DEFINER, search_path vazio, assinatura e privilégios
--       da função privada.
--
-- Tudo roda dentro de BEGIN ... ROLLBACK. Clínica, tutor, pets e laudos são
-- SINTÉTICOS (nenhum dado real). Os números do resultado_ia e da linha
-- pré-gravada são sintéticos, escolhidos para não parecer faixa nem laudo
-- real; nenhum valor clínico aparece aqui. O papel service_role é simulado
-- com SET LOCAL ROLE service_role e
-- set_config('request.jwt.claim.role', 'service_role', true).
--
-- Fixtures (UUIDs fixos e sintéticos):
--   clínica ......... 71000000-0000-4000-8000-000000000001
--   tutor ........... 72000000-0000-4000-8000-000000000001
--   pet canino ...... 73000000-0000-4000-8000-000000000001
--   pet felino ...... 73000000-0000-4000-8000-000000000002
--   pet equino ...... 73000000-0000-4000-8000-000000000003
--   laudo canino .... 74000000-0000-4000-8000-000000000001 (casos a, c)
--   laudo felino .... 74000000-0000-4000-8000-000000000002 (caso b)
--   laudo equino .... 74000000-0000-4000-8000-000000000003 (caso b)
--   laudo antigo .... 74000000-0000-4000-8000-000000000004 (caso e; não é chamado)
--   laudo regravado . 74000000-0000-4000-8000-000000000005 (caso f)
--   linha antiga (e)  75000000-0000-4000-8000-000000000004
--   linha antiga (f)  75000000-0000-4000-8000-000000000005

BEGIN;
SELECT plan(29);

-- ---------------------------------------------------------------------------
-- Fixtures (como postgres)
-- ---------------------------------------------------------------------------
INSERT INTO public.clinics (id, nome)
VALUES ('71000000-0000-4000-8000-000000000001', 'Clinica Sintetica REL-FIX-107');

INSERT INTO public.tutores (id, nome, telefone, clinic_id)
VALUES (
  '72000000-0000-4000-8000-000000000001',
  'Tutor Sintetico',
  '00000000000',
  '71000000-0000-4000-8000-000000000001'
);

INSERT INTO public.pets (id, tutor_id, nome, especie, clinic_id)
VALUES
  ('73000000-0000-4000-8000-000000000001', '72000000-0000-4000-8000-000000000001',
   'Paciente Sintetico C', 'canino', '71000000-0000-4000-8000-000000000001'),
  ('73000000-0000-4000-8000-000000000002', '72000000-0000-4000-8000-000000000001',
   'Paciente Sintetico F', 'felino', '71000000-0000-4000-8000-000000000001'),
  ('73000000-0000-4000-8000-000000000003', '72000000-0000-4000-8000-000000000001',
   'Paciente Sintetico E', 'equino', '71000000-0000-4000-8000-000000000001');

-- resultado_ia sintético: três números, um texto que não é número e o resto
-- ausente. Os números não são valores clínicos.
CREATE TEMP TABLE t_resultado (doc jsonb) ON COMMIT DROP;
INSERT INTO t_resultado VALUES ('{
  "data_coleta": "2026-01-02",
  "serie_vermelha": { "hemacias": "101.0101" },
  "bioquimica": { "creatinina": "202.0202", "ureia": "texto-sintetico" },
  "plaquetas": { "contagem": "303.0303" }
}'::jsonb);

INSERT INTO public.laudos_pdf (
  id, pet_id, clinic_id, nome_arquivo, status, origem_resultado, resultado_ia
)
SELECT l.id, l.pet_id, '71000000-0000-4000-8000-000000000001',
       'sintetico.pdf', 'concluido', 'manual', r.doc
FROM (VALUES
  ('74000000-0000-4000-8000-000000000001'::uuid, '73000000-0000-4000-8000-000000000001'::uuid),
  ('74000000-0000-4000-8000-000000000002'::uuid, '73000000-0000-4000-8000-000000000002'::uuid),
  ('74000000-0000-4000-8000-000000000003'::uuid, '73000000-0000-4000-8000-000000000003'::uuid),
  ('74000000-0000-4000-8000-000000000004'::uuid, '73000000-0000-4000-8000-000000000001'::uuid),
  ('74000000-0000-4000-8000-000000000005'::uuid, '73000000-0000-4000-8000-000000000001'::uuid)
) AS l(id, pet_id)
CROSS JOIN t_resultado AS r;

-- Linhas antigas pré-gravadas com faixa, unidade e status (como a versão
-- anterior da função gravava). Números e unidade sintéticos.
INSERT INTO public.exam_result_items (
  id, laudo_id, clinic_id, pet_id, parametro, categoria,
  valor, unidade, ref_min, ref_max, especie, status_ref, data_coleta
)
VALUES
  ('75000000-0000-4000-8000-000000000004', '74000000-0000-4000-8000-000000000004',
   '71000000-0000-4000-8000-000000000001', '73000000-0000-4000-8000-000000000001',
   'creatinina', 'bioquimica_renal', 909.0909, 'unidade-sintetica', 111.1111, 222.2222,
   'canino', 'alto', DATE '2025-01-01'),
  ('75000000-0000-4000-8000-000000000005', '74000000-0000-4000-8000-000000000005',
   '71000000-0000-4000-8000-000000000001', '73000000-0000-4000-8000-000000000001',
   'creatinina', 'bioquimica_renal', 909.0909, 'unidade-sintetica', 111.1111, 222.2222,
   'canino', 'alto', DATE '2025-01-01');

CREATE TEMP TABLE t_antes_e ON COMMIT DROP AS
SELECT * FROM public.exam_result_items
WHERE id = '75000000-0000-4000-8000-000000000004';

GRANT SELECT ON t_resultado, t_antes_e TO service_role;

-- ---------------------------------------------------------------------------
-- (a) pet canino, chamada como service_role pelo invólucro público
-- ---------------------------------------------------------------------------
SET LOCAL ROLE service_role;
SELECT set_config('request.jwt.claim.role', 'service_role', true);

SELECT is(
  public.populate_exam_result_items('74000000-0000-4000-8000-000000000001'),
  25,
  '(a) canino: a chamada como service_role devolve 25 linhas'
);

RESET ROLE;

SELECT is(
  (SELECT count(*) FROM public.exam_result_items
   WHERE laudo_id = '74000000-0000-4000-8000-000000000001'),
  25::bigint,
  '(a) canino: 25 linhas gravadas para o laudo'
);

SELECT is(
  (SELECT count(*) FROM public.exam_result_items
   WHERE laudo_id = '74000000-0000-4000-8000-000000000001'
     AND (ref_min IS NOT NULL OR ref_max IS NOT NULL
          OR status_ref IS NOT NULL OR unidade IS NOT NULL)),
  0::bigint,
  '(a) canino: ref_min, ref_max, status_ref e unidade nulos em todas as linhas'
);

-- ---------------------------------------------------------------------------
-- (b) felino e espécie fora de canino/felino
-- ---------------------------------------------------------------------------
SET LOCAL ROLE service_role;

SELECT is(
  public.populate_exam_result_items('74000000-0000-4000-8000-000000000002'),
  25,
  '(b) felino: a chamada devolve 25 linhas'
);

SELECT is(
  public.populate_exam_result_items('74000000-0000-4000-8000-000000000003'),
  25,
  '(b) equino: a chamada devolve 25 linhas'
);

RESET ROLE;

SELECT is(
  (SELECT count(*) FROM public.exam_result_items
   WHERE laudo_id = '74000000-0000-4000-8000-000000000002'
     AND (ref_min IS NOT NULL OR ref_max IS NOT NULL
          OR status_ref IS NOT NULL OR unidade IS NOT NULL)),
  0::bigint,
  '(b) felino: ref_min, ref_max, status_ref e unidade nulos em todas as linhas'
);

SELECT is(
  (SELECT count(*) FROM public.exam_result_items
   WHERE laudo_id = '74000000-0000-4000-8000-000000000003'
     AND (ref_min IS NOT NULL OR ref_max IS NOT NULL
          OR status_ref IS NOT NULL OR unidade IS NOT NULL)),
  0::bigint,
  '(b) equino: ref_min, ref_max, status_ref e unidade nulos em todas as linhas'
);

SELECT is(
  (SELECT array_agg(DISTINCT especie) FROM public.exam_result_items
   WHERE laudo_id = '74000000-0000-4000-8000-000000000002'),
  ARRAY['felino']::text[],
  '(b) felino: especie gravada é felino (cadastro do pet)'
);

SELECT is(
  (SELECT array_agg(DISTINCT especie) FROM public.exam_result_items
   WHERE laudo_id = '74000000-0000-4000-8000-000000000003'),
  ARRAY['outro']::text[],
  '(b) equino: especie gravada é outro (mapeamento inalterado)'
);

-- ---------------------------------------------------------------------------
-- (c) valor, categoria, especie e data_coleta (laudo canino)
-- ---------------------------------------------------------------------------
SELECT results_eq(
  $$SELECT parametro, categoria, valor
    FROM public.exam_result_items
    WHERE laudo_id = '74000000-0000-4000-8000-000000000001'
      AND valor IS NOT NULL
    ORDER BY parametro$$,
  $$VALUES
    ('creatinina'::text, 'bioquimica_renal'::text, 202.0202::numeric),
    ('hemacias', 'serie_vermelha', 101.0101),
    ('plaquetas_contagem', 'plaquetas', 303.0303)$$,
  '(c) valores lidos do resultado_ia sintético, com a categoria de cada parâmetro'
);

SELECT is(
  (SELECT count(*) FROM public.exam_result_items
   WHERE laudo_id = '74000000-0000-4000-8000-000000000001'
     AND valor IS NULL),
  22::bigint,
  '(c) parâmetro ausente ou não numérico fica com valor nulo (22 de 25)'
);

SELECT is(
  (SELECT valor FROM public.exam_result_items
   WHERE laudo_id = '74000000-0000-4000-8000-000000000001'
     AND parametro = 'ureia'),
  NULL::numeric,
  '(c) texto não numérico não vira número'
);

SELECT is(
  (SELECT array_agg(DISTINCT especie) FROM public.exam_result_items
   WHERE laudo_id = '74000000-0000-4000-8000-000000000001'),
  ARRAY['canino']::text[],
  '(c) especie gravada é canino (cadastro do pet)'
);

SELECT is(
  (SELECT array_agg(DISTINCT data_coleta) FROM public.exam_result_items
   WHERE laudo_id = '74000000-0000-4000-8000-000000000001'),
  ARRAY[DATE '2026-01-02'],
  '(c) data_coleta gravada é a do resultado_ia'
);

SELECT is(
  (SELECT count(DISTINCT (parametro, categoria)) FROM public.exam_result_items
   WHERE laudo_id = '74000000-0000-4000-8000-000000000001'),
  25::bigint,
  '(c) 25 pares parametro/categoria distintos (um por parâmetro)'
);

-- ---------------------------------------------------------------------------
-- (d) lista fechada D5 sobre o corpo da função
-- ---------------------------------------------------------------------------
CREATE TEMP TABLE t_src ON COMMIT DROP AS
SELECT
  p.prosrc AS raw,
  pg_catalog.regexp_replace(p.prosrc, '--[^\n]*', '', 'g') AS sem_comentario
FROM pg_proc AS p
WHERE p.oid = 'private.populate_exam_result_items(uuid)'::regprocedure;

SELECT ok(
  (SELECT raw !~* '''(normal|baixo|alto|indisponivel)''' FROM t_src),
  '(d1) corpo sem os rótulos de status entre apóstrofos'
);

SELECT ok(
  (SELECT raw !~* '(ref_m(in|ax)_(canino|felino)|com_refs)' FROM t_src),
  '(d2) corpo sem colunas de faixa por espécie e sem com_refs'
);

SELECT is(
  (SELECT array_agg(DISTINCT m[1])
   FROM t_src
   CROSS JOIN LATERAL pg_catalog.regexp_matches(
     pg_catalog.regexp_replace(sem_comentario, '''[^'']*''', '', 'g'),
     '\m([0-9]+(\.[0-9]+)?)\M',
     'g'
   ) AS m),
  ARRAY['0']::text[],
  '(d3) fora de comentários e literais, o único número do corpo é o contador 0'
);

SELECT ok(
  (SELECT NOT EXISTS (
     SELECT 1
     FROM t_src
     CROSS JOIN LATERAL pg_catalog.regexp_matches(sem_comentario, '''([^'']*)''', 'g') AS m
     WHERE m[1] ~ '[/%]' OR m[1] IN ('fL', 'pg')
   ) AND (SELECT raw !~ '''(fL|pg)''' FROM t_src)),
  '(d4) nenhum literal com / ou % e nenhum literal fL ou pg (sem unidade)'
);

SELECT ok(
  (SELECT raw !~* '\mCASE\M' FROM t_src),
  '(d5) corpo sem CASE (nenhum cálculo de status ou de faixa)'
);

-- ---------------------------------------------------------------------------
-- (e) linha de outro laudo continua igual
-- ---------------------------------------------------------------------------
SELECT results_eq(
  $$SELECT id, laudo_id, valor, unidade, ref_min, ref_max, especie, status_ref,
           data_coleta, extracted_at
    FROM public.exam_result_items
    WHERE id = '75000000-0000-4000-8000-000000000004'$$,
  $$SELECT id, laudo_id, valor, unidade, ref_min, ref_max, especie, status_ref,
           data_coleta, extracted_at
    FROM t_antes_e$$,
  '(e) linha pré-gravada de outro laudo continua igual depois das chamadas'
);

SELECT is(
  (SELECT count(*) FROM public.exam_result_items
   WHERE laudo_id = '74000000-0000-4000-8000-000000000004'),
  1::bigint,
  '(e) nenhuma linha nova no laudo que não foi chamado'
);

-- ---------------------------------------------------------------------------
-- (f) re-chamada no mesmo laudo (D2)
-- ---------------------------------------------------------------------------
SET LOCAL ROLE service_role;

SELECT is(
  public.populate_exam_result_items('74000000-0000-4000-8000-000000000005'),
  25,
  '(f) chamada sobre laudo com linha pré-gravada devolve 25'
);

RESET ROLE;

SELECT results_eq(
  $$SELECT id, valor, unidade, ref_min, ref_max, status_ref, especie, data_coleta
    FROM public.exam_result_items
    WHERE laudo_id = '74000000-0000-4000-8000-000000000005'
      AND parametro = 'creatinina'$$,
  $$VALUES (
    '75000000-0000-4000-8000-000000000005'::uuid, 202.0202::numeric, NULL::text,
    NULL::numeric, NULL::numeric, NULL::text, 'canino'::text, DATE '2026-01-02'
  )$$,
  '(f) linha regravada: mesmo id, valor novo, faixa, status e unidade nulos'
);

-- ---------------------------------------------------------------------------
-- (g) metadados e privilégios da função privada
-- ---------------------------------------------------------------------------
SELECT is(
  (
    SELECT count(*)
    FROM pg_proc AS p
    WHERE p.oid = 'private.populate_exam_result_items(uuid)'::regprocedure
      AND pg_get_userbyid(p.proowner) = 'postgres'
      AND p.prosecdef
      AND coalesce(array_to_string(p.proconfig, ','), '') IN (
        'search_path=',
        'search_path=""',
        'search_path='''''
      )
  ),
  1::bigint,
  '(g) função privada: dono postgres, SECURITY DEFINER e search_path vazio'
);

SELECT is(
  (
    SELECT pg_get_function_arguments(p.oid) || ' -> ' || pg_get_function_result(p.oid)
    FROM pg_proc AS p
    WHERE p.oid = 'private.populate_exam_result_items(uuid)'::regprocedure
  ),
  'p_laudo_id uuid -> integer',
  '(g) função privada: assinatura e retorno inalterados'
);

SELECT is(
  (
    SELECT count(*)
    FROM pg_proc AS p
    CROSS JOIN LATERAL aclexplode(
      coalesce(p.proacl, acldefault('f', p.proowner))
    ) AS privilege
    WHERE p.oid = 'private.populate_exam_result_items(uuid)'::regprocedure
      AND privilege.grantee = 0
      AND privilege.privilege_type = 'EXECUTE'
  ),
  0::bigint,
  '(g) função privada: sem EXECUTE para PUBLIC'
);

SELECT ok(
  NOT has_function_privilege('anon', 'private.populate_exam_result_items(uuid)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'private.populate_exam_result_items(uuid)', 'EXECUTE'),
  '(g) função privada: sem EXECUTE para anon e authenticated'
);

SELECT ok(
  has_function_privilege('service_role', 'private.populate_exam_result_items(uuid)', 'EXECUTE'),
  '(g) função privada: EXECUTE para service_role'
);

SELECT * FROM finish();
ROLLBACK;
