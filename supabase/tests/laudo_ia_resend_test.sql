-- ITER-002.1 (AC11) — pgTAP COMPORTAMENTAL: reenvio de laudo sem cobranca
-- dupla. Somente teste: nenhuma funcao ou migration e alterada.
--
-- Cenario N: desfecho desconhecido (504) com o worker original ainda vivo.
--   (1) claim -> claimed (1 unidade reservada)
--   (2) nova requisicao, chave nova, lease ainda valida -> processing, sem
--       cobranca e sem claim novo
--   (3) lease vence -> nova requisicao, chave nova -> reclaimed, mesma reserva
--       (o worker antigo nao consegue mais finalizar)
--   (4) finalize -> aguardando_revisao; exatamente 1 unidade no percurso
-- Cenario S: reenvio de laudo devolvido pelo reaper como
--   stale_processing_recovered cobra exatamente 1 unidade nova.
--
-- Percursos ja provados em supabase/tests/laudo_ia_flow_behavior_test.sql e
-- apenas citados aqui (sem duplicar):
--   * reenvio apos review_rejected cobra 1 nova unidade: cenario J (:1010-1071);
--   * reenvio apos erro terminal cobra 1 nova reserva: cenario C (:467-507);
--   * recusa sem cobranca para membro nao autor nem clinic_admin: cenario D (:510-568).
--
-- Fixtures sinteticas (sem PII), dentro de BEGIN ... ROLLBACK:
--   clinica ...... 33333333-3333-4333-8333-333333333333
--   vet autor .... 99999999-9999-4999-8999-999999999991
--   tutor ........ 77777777-7777-4777-8777-777777777771
--   pet .......... 88888888-8888-4888-8888-888888888881
--   laudo N ...... 66666666-6666-4666-8666-666666666601
--   laudo S ...... 66666666-6666-4666-8666-666666666602

BEGIN;
SELECT plan(20);

INSERT INTO auth.users (id, aud, role)
VALUES ('99999999-9999-4999-8999-999999999991', 'authenticated', 'authenticated');

UPDATE public.profiles SET role = 'vet'
WHERE id = '99999999-9999-4999-8999-999999999991';

INSERT INTO public.clinics (id, nome)
VALUES ('33333333-3333-4333-8333-333333333333', 'Clinica Sintetica Reenvio');

INSERT INTO public.clinic_memberships (clinic_id, user_id, role)
VALUES ('33333333-3333-4333-8333-333333333333', '99999999-9999-4999-8999-999999999991', 'vet');

INSERT INTO public.tutores (id, nome, telefone, clinic_id)
VALUES ('77777777-7777-4777-8777-777777777771', 'Tutor Sintetico', '00000000000',
        '33333333-3333-4333-8333-333333333333');

INSERT INTO public.pets (id, tutor_id, nome, especie, clinic_id)
VALUES ('88888888-8888-4888-8888-888888888881', '77777777-7777-4777-8777-777777777771',
        'Paciente Sintetico', 'canino', '33333333-3333-4333-8333-333333333333');

INSERT INTO public.laudos_pdf (
  id, pet_id, vet_id, clinic_id, created_by, storage_path, nome_arquivo,
  status, origem_resultado
)
SELECT
  l.id,
  '88888888-8888-4888-8888-888888888881',
  '99999999-9999-4999-8999-999999999991',
  '33333333-3333-4333-8333-333333333333',
  '99999999-9999-4999-8999-999999999991',
  format('clinics/%s/laudos/%s/original.pdf', '33333333-3333-4333-8333-333333333333', l.id),
  'original.pdf',
  'pendente',
  'pdf_ia'
FROM (VALUES
  ('66666666-6666-4666-8666-666666666601'::uuid),
  ('66666666-6666-4666-8666-666666666602'::uuid)
) AS l(id);

CREATE TEMP TABLE t_claim (
  label text PRIMARY KEY,
  claim_id uuid,
  claim_token uuid,
  disposition text,
  attempt_count smallint,
  quota_used integer
) ON COMMIT DROP;

CREATE TEMP TABLE t_rpc (
  label text PRIMARY KEY,
  disposition text,
  n1 integer,
  n2 integer,
  n3 integer
) ON COMMIT DROP;

SELECT set_config('request.jwt.claim.role', 'service_role', true);

-- ---------------------------------------------------------------------------
-- Cenario N: 504 com worker vivo.
-- ---------------------------------------------------------------------------
SELECT is(
  (SELECT ai_quota_used FROM public.profiles WHERE id = '99999999-9999-4999-8999-999999999991'),
  0,
  'N: perfil sintetico comeca com 0 unidades'
);

-- (1) primeira requisicao
INSERT INTO t_claim
SELECT 'N1', claim_id, claim_token, disposition, attempt_count, quota_used
FROM public.claim_laudo_ia(
  '33333333-3333-4333-8333-333333333333', '99999999-9999-4999-8999-999999999991',
  '66666666-6666-4666-8666-666666666601', 'c0000000-0000-4000-8000-000000000001');

SELECT ok(
  (SELECT disposition = 'claimed' AND quota_used = 1 AND attempt_count = 1 FROM t_claim WHERE label = 'N1'),
  'N(1): claim novo reserva 1 unidade'
);

-- (2) o navegador recebeu 504 e reenvia com chave nova; o worker segue vivo.
INSERT INTO t_claim
SELECT 'N2', claim_id, claim_token, disposition, attempt_count, quota_used
FROM public.claim_laudo_ia(
  '33333333-3333-4333-8333-333333333333', '99999999-9999-4999-8999-999999999991',
  '66666666-6666-4666-8666-666666666601', 'c0000000-0000-4000-8000-000000000002');

SELECT ok(
  (SELECT disposition = 'processing' AND claim_token IS NULL FROM t_claim WHERE label = 'N2'),
  'N(2): com lease valida o reenvio devolve processing, sem token'
);
SELECT is((SELECT quota_used FROM t_claim WHERE label = 'N2'), 1,
  'N(2): reenvio com lease valida nao cobra');
SELECT is(
  (SELECT count(*) FROM private.laudo_ia_claims WHERE laudo_id = '66666666-6666-4666-8666-666666666601'),
  1::bigint,
  'N(2): nenhum claim novo e criado'
);
SELECT ok(
  (SELECT state = 'processing' AND attempt_count = 1
          AND idempotency_key = 'c0000000-0000-4000-8000-000000000001'
          AND claim_token = (SELECT claim_token FROM t_claim WHERE label = 'N1')
   FROM private.laudo_ia_claims WHERE id = (SELECT claim_id FROM t_claim WHERE label = 'N1')),
  'N(2): o claim do worker vivo fica intacto (mesma chave, mesmo token, tentativa 1)'
);
SELECT is(
  (SELECT status FROM public.laudos_pdf WHERE id = '66666666-6666-4666-8666-666666666601'),
  'processando',
  'N(2): laudo continua processando'
);

-- (3) a lease vence sem finalize (worker morreu ou estourou o orcamento).
UPDATE private.laudo_ia_claims
SET lease_expires_at = clock_timestamp() - interval '1 second'
WHERE id = (SELECT claim_id FROM t_claim WHERE label = 'N1');

INSERT INTO t_claim
SELECT 'N3', claim_id, claim_token, disposition, attempt_count, quota_used
FROM public.claim_laudo_ia(
  '33333333-3333-4333-8333-333333333333', '99999999-9999-4999-8999-999999999991',
  '66666666-6666-4666-8666-666666666601', 'c0000000-0000-4000-8000-000000000003');

SELECT is((SELECT disposition FROM t_claim WHERE label = 'N3'), 'reclaimed',
  'N(3): lease vencida -> reclaimed');
SELECT is((SELECT claim_id FROM t_claim WHERE label = 'N3'), (SELECT claim_id FROM t_claim WHERE label = 'N1'),
  'N(3): mesma reserva (mesmo claim)');
SELECT ok(
  (SELECT attempt_count = 2 AND quota_used = 1 FROM t_claim WHERE label = 'N3'),
  'N(3): tentativa 2 e ai_quota_used inalterado'
);

-- O worker antigo, se ainda tentar gravar, e recusado (chave e token
-- antigos nao identificam mais o claim).
SELECT throws_ok(
  format($f$SELECT * FROM public.finalize_laudo_ia(%L, %L, %L, %L, %L, %L, '{"serie_vermelha": {"hemacias": 6}}'::jsonb, 'gemini', NULL)$f$,
    '33333333-3333-4333-8333-333333333333', '99999999-9999-4999-8999-999999999991',
    '66666666-6666-4666-8666-666666666601',
    (SELECT claim_id FROM t_claim WHERE label = 'N1'),
    (SELECT claim_token FROM t_claim WHERE label = 'N1'),
    'c0000000-0000-4000-8000-000000000001'),
  'P0002', 'claim_not_found',
  'N(3): finalize do worker antigo (chave e token antigos) e recusado'
);

-- (4) finalize pela tentativa vigente.
INSERT INTO t_rpc (label, disposition, n1)
SELECT 'N4', disposition, quota_used
FROM public.finalize_laudo_ia(
  '33333333-3333-4333-8333-333333333333', '99999999-9999-4999-8999-999999999991',
  '66666666-6666-4666-8666-666666666601',
  (SELECT claim_id FROM t_claim WHERE label = 'N3'),
  (SELECT claim_token FROM t_claim WHERE label = 'N3'),
  'c0000000-0000-4000-8000-000000000003',
  '{"serie_vermelha": {"hemacias": 6.1}}'::jsonb, 'gemini', NULL);

SELECT is((SELECT disposition FROM t_rpc WHERE label = 'N4'), 'completed', 'N(4): finalize conclui o claim');
SELECT is(
  (SELECT status FROM public.laudos_pdf WHERE id = '66666666-6666-4666-8666-666666666601'),
  'aguardando_revisao',
  'N(4): laudo em aguardando_revisao'
);
SELECT is(
  (SELECT ai_quota_used FROM public.profiles WHERE id = '99999999-9999-4999-8999-999999999991'),
  1,
  'N(4): exatamente 1 unidade no percurso inteiro (504 -> processing -> reclaimed -> finalize)'
);
SELECT ok(
  (SELECT count(*) = 1 AND bool_and(state = 'completed' AND quota_state = 'consumed')
   FROM private.laudo_ia_claims WHERE laudo_id = '66666666-6666-4666-8666-666666666601'),
  'N(4): um unico claim, consumido, nenhum aberto'
);

-- ---------------------------------------------------------------------------
-- Cenario S: reenvio de laudo devolvido pelo reaper (stale_processing_recovered).
-- ---------------------------------------------------------------------------
ALTER TABLE public.laudos_pdf DISABLE TRIGGER trg_laudos_pdf_updated_at;
UPDATE public.laudos_pdf
SET status = 'processando', updated_at = now() - interval '20 minutes'
WHERE id = '66666666-6666-4666-8666-666666666602';
ALTER TABLE public.laudos_pdf ENABLE TRIGGER trg_laudos_pdf_updated_at;

INSERT INTO t_rpc (label, n1, n2, n3)
SELECT 'S1', recovered, failed, orphans_released
FROM public.recover_expired_laudo_claims();

SELECT ok(
  (SELECT n3 = 1 AND n2 = 0 FROM t_rpc WHERE label = 'S1'),
  'S: reaper libera o laudo processando sem claim (1 orfao, 0 falhas)'
);
SELECT ok(
  (SELECT status = 'erro' AND erro_ia = 'stale_processing_recovered'
   FROM public.laudos_pdf WHERE id = '66666666-6666-4666-8666-666666666602'),
  'S: laudo em erro com stale_processing_recovered'
);
SELECT is(
  (SELECT ai_quota_used FROM public.profiles WHERE id = '99999999-9999-4999-8999-999999999991'),
  1,
  'S: liberar o laudo sem claim nao mexe na cota'
);

INSERT INTO t_claim
SELECT 'S2', claim_id, claim_token, disposition, attempt_count, quota_used
FROM public.claim_laudo_ia(
  '33333333-3333-4333-8333-333333333333', '99999999-9999-4999-8999-999999999991',
  '66666666-6666-4666-8666-666666666602', 'c0000000-0000-4000-8000-000000000010');

SELECT is((SELECT disposition FROM t_claim WHERE label = 'S2'), 'claimed',
  'S: reenvio de stale_processing_recovered abre claim novo');
SELECT is((SELECT quota_used FROM t_claim WHERE label = 'S2'), 2,
  'S: reenvio de stale_processing_recovered cobra exatamente 1 unidade nova (1 -> 2)');

SELECT * FROM finish();
ROLLBACK;
