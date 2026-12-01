-- ITER-002 (Sprint 2) — pgTAP COMPORTAMENTAL do fluxo de laudo por IA.
--
-- Cobre AC1, AC2 (camada de banco), AC4, AC5, AC6, AC7, AC10, AC11 (camada de
-- banco), AC12 e AC14. Tudo roda dentro de BEGIN ... ROLLBACK: usuarios,
-- perfis, clinicas, memberships, tutor, pet e laudos sao SINTETICOS e criados
-- aqui (nenhum dado real, nenhum nome/e-mail/telefone de pessoa real).
--
-- O papel service_role e simulado com
-- set_config('request.jwt.claim.role', 'service_role', true), exatamente o que
-- as RPCs leem. Expiracao de lease/ociosidade e simulada recuando timestamps
-- como postgres (nada de sleep).
--
-- Mapa de fixtures (UUIDs fixos e sinteticos):
--   clinica 1 ....... 11111111-1111-4111-8111-111111111111
--   clinica 2 ....... 22222222-2222-4222-8222-222222222222
--   vet A (c1) ...... aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1
--   vet B (c1) ...... aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2
--   vet externo (c2)  aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3
--   vet D (c1, cota)  aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4
--   usuario novo .... aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa5
--   pet (c1) ........ dddddddd-dddd-4ddd-8ddd-ddddddddddd1
--   laudos L01..L14 . eeeeeeee-eeee-4eee-8eee-eeeeeeeeee01 .. 14

BEGIN;
SELECT plan(88);

-- ---------------------------------------------------------------------------
-- Fixtures
-- ---------------------------------------------------------------------------
INSERT INTO auth.users (id, aud, role)
VALUES
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'authenticated', 'authenticated'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2', 'authenticated', 'authenticated'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3', 'authenticated', 'authenticated'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4', 'authenticated', 'authenticated');

UPDATE public.profiles
SET role = 'vet'
WHERE id IN (
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4'
);

INSERT INTO public.clinics (id, nome)
VALUES
  ('11111111-1111-4111-8111-111111111111', 'Clinica Sintetica 1'),
  ('22222222-2222-4222-8222-222222222222', 'Clinica Sintetica 2');

INSERT INTO public.clinic_memberships (clinic_id, user_id, role)
VALUES
  ('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'vet'),
  ('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2', 'vet'),
  ('22222222-2222-4222-8222-222222222222', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3', 'vet'),
  ('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4', 'vet');

INSERT INTO public.tutores (id, nome, telefone, clinic_id)
VALUES (
  'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
  'Tutor Sintetico',
  '00000000000',
  '11111111-1111-4111-8111-111111111111'
);

INSERT INTO public.pets (id, tutor_id, nome, especie, clinic_id)
VALUES (
  'dddddddd-dddd-4ddd-8ddd-ddddddddddd1',
  'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
  'Paciente Sintetico',
  'canino',
  '11111111-1111-4111-8111-111111111111'
);

INSERT INTO public.laudos_pdf (
  id, pet_id, vet_id, clinic_id, created_by, storage_path, nome_arquivo,
  status, origem_resultado
)
SELECT
  l.id,
  'dddddddd-dddd-4ddd-8ddd-ddddddddddd1',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
  '11111111-1111-4111-8111-111111111111',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
  format('clinics/%s/laudos/%s/original.pdf', '11111111-1111-4111-8111-111111111111', l.id),
  'original.pdf',
  'pendente',
  'pdf_ia'
FROM (
  SELECT format('eeeeeeee-eeee-4eee-8eee-eeeeeeeeee%s', lpad(n::text, 2, '0'))::uuid AS id
  FROM generate_series(1, 14) AS n
) AS l;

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
  laudo_id uuid,
  n1 integer,
  n2 integer,
  n3 integer
) ON COMMIT DROP;

-- ---------------------------------------------------------------------------
-- Guarda de papel (AC17)
-- ---------------------------------------------------------------------------
SELECT set_config('request.jwt.claim.role', 'authenticated', true);

SELECT throws_ok(
  $$SELECT * FROM public.claim_laudo_ia(
      '11111111-1111-4111-8111-111111111111',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee01',
      'f0000000-0000-4000-8000-000000000001')$$,
  '42501', 'service_role_required',
  'claim_laudo_ia exige service_role (guarda interna)'
);

SELECT throws_ok(
  $$SELECT * FROM private.confirm_laudo_ia_review(
      '11111111-1111-4111-8111-111111111111',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee01',
      '{}'::jsonb, '{}'::jsonb)$$,
  '42501', 'service_role_required',
  'confirm_laudo_ia_review exige service_role'
);

SELECT set_config('request.jwt.claim.role', 'service_role', true);

-- ---------------------------------------------------------------------------
-- AC6: perfil novo nasce com fim de ciclo preenchido
-- ---------------------------------------------------------------------------
INSERT INTO auth.users (id, aud, role)
VALUES ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa5', 'authenticated', 'authenticated');

SELECT ok(
  (SELECT ai_quota_reset_date > now() + interval '29 days'
          AND ai_quota_reset_date <= now() + interval '30 days'
          AND ai_quota_used = 0
   FROM public.profiles WHERE id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa5'),
  'AC6: perfil novo nasce com ai_quota_reset_date = now() + 30 dias e contador 0'
);

-- ---------------------------------------------------------------------------
-- Cenario A (AC1, AC2, AC10, AC11): claim -> timeout (retryable) -> nova
-- tentativa reaproveita -> finalize -> revisao -> concluido, 1 unidade.
-- ---------------------------------------------------------------------------
INSERT INTO t_claim
SELECT 'A1', claim_id, claim_token, disposition, attempt_count, quota_used
FROM public.claim_laudo_ia(
  '11111111-1111-4111-8111-111111111111',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee01',
  'f0000000-0000-4000-8000-000000000001');

SELECT is((SELECT disposition FROM t_claim WHERE label = 'A1'), 'claimed', 'A: claim novo devolve claimed');
SELECT is((SELECT quota_used FROM t_claim WHERE label = 'A1'), 1, 'A: claim novo reserva 1 unidade');
SELECT ok(
  (SELECT c.lease_expires_at > clock_timestamp() + interval '170 seconds'
          AND c.lease_expires_at <= clock_timestamp() + interval '180 seconds'
          AND c.quota_cycle_ends_at = p.ai_quota_reset_date
   FROM private.laudo_ia_claims AS c
   JOIN public.profiles AS p ON p.id = c.actor_user_id
   WHERE c.id = (SELECT claim_id FROM t_claim WHERE label = 'A1')),
  'D2/AC7: lease de 180 s e ciclo de cota registrado no claim'
);

INSERT INTO t_claim
SELECT 'A2', claim_id, claim_token, disposition, attempt_count, quota_used
FROM public.claim_laudo_ia(
  '11111111-1111-4111-8111-111111111111',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee01',
  'f0000000-0000-4000-8000-000000000002');

SELECT is((SELECT disposition FROM t_claim WHERE label = 'A2'), 'processing',
  'A: claim concorrente (lease valida) e rejeitado com processing, sem excecao');
SELECT is((SELECT quota_used FROM t_claim WHERE label = 'A2'), 1, 'A: claim concorrente nao cobra cota');

INSERT INTO t_rpc (label, disposition, n1)
SELECT 'A3', disposition, quota_used
FROM public.refund_laudo_ia(
  '11111111-1111-4111-8111-111111111111',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee01',
  (SELECT claim_id FROM t_claim WHERE label = 'A1'),
  (SELECT claim_token FROM t_claim WHERE label = 'A1'),
  'f0000000-0000-4000-8000-000000000001',
  true,
  'provider_timeout');

SELECT is((SELECT disposition FROM t_rpc WHERE label = 'A3'), 'retryable_reserved',
  'A: timeout do provedor deixa o claim em retryable_error com a reserva');

INSERT INTO t_claim
SELECT 'A4', claim_id, claim_token, disposition, attempt_count, quota_used
FROM public.claim_laudo_ia(
  '11111111-1111-4111-8111-111111111111',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee01',
  'f0000000-0000-4000-8000-000000000003');

SELECT is((SELECT disposition FROM t_claim WHERE label = 'A4'), 'reclaimed',
  'AC1: nova tentativa com chave nova reaproveita o claim (nao lanca already_processing)');
SELECT is((SELECT claim_id FROM t_claim WHERE label = 'A4'), (SELECT claim_id FROM t_claim WHERE label = 'A1'),
  'AC1: mesmo claim reaproveitado');
SELECT is((SELECT attempt_count FROM t_claim WHERE label = 'A4'), 2::smallint, 'AC1: tentativa 2');
SELECT is((SELECT quota_used FROM t_claim WHERE label = 'A4'), 1, 'AC1: ai_quota_used nao aumenta na nova tentativa');
SELECT is(
  (SELECT idempotency_key FROM private.laudo_ia_claims WHERE id = (SELECT claim_id FROM t_claim WHERE label = 'A1')),
  'f0000000-0000-4000-8000-000000000003'::uuid,
  'D1: chave do claim rotacionada para a da nova requisicao'
);

INSERT INTO t_rpc (label, disposition, n1)
SELECT 'A5', disposition, quota_used
FROM public.finalize_laudo_ia(
  '11111111-1111-4111-8111-111111111111',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee01',
  (SELECT claim_id FROM t_claim WHERE label = 'A4'),
  (SELECT claim_token FROM t_claim WHERE label = 'A4'),
  'f0000000-0000-4000-8000-000000000003',
  '{"serie_vermelha": {"hemacias": 6.1, "hemoglobina": 14.2, "vcm": null},
    "plaquetas": {"contagem": 310},
    "interpretacao_ia": {"resumo": "sintetico"}}'::jsonb,
  'gemini',
  '{"provider": "gemini"}'::jsonb);

SELECT is((SELECT disposition FROM t_rpc WHERE label = 'A5'), 'completed', 'A: finalize conclui o claim');
SELECT is(
  (SELECT status FROM public.laudos_pdf WHERE id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee01'),
  'aguardando_revisao',
  'AC10/AC2: finalize leva o laudo a aguardando_revisao, nao a concluido'
);

INSERT INTO t_claim
SELECT 'A6', claim_id, claim_token, disposition, attempt_count, quota_used
FROM public.claim_laudo_ia(
  '11111111-1111-4111-8111-111111111111',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee01',
  'f0000000-0000-4000-8000-000000000004');

SELECT is((SELECT disposition FROM t_claim WHERE label = 'A6'), 'awaiting_review',
  'AC10: laudo em revisao nao e reprocessado (awaiting_review)');

SELECT throws_ok(
  $$SELECT * FROM public.confirm_laudo_ia_review(
      '11111111-1111-4111-8111-111111111111',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee01',
      '{"serie_vermelha": {"hemacias": 6.1, "hemoglobina": 14.2}, "plaquetas": {"contagem": 310}}'::jsonb,
      '{"hemacias": "x10^6/uL", "hemoglobina": "g/dL"}'::jsonb)$$,
  '22023', 'missing_unit',
  'AC11: confirmacao sem unidade de algum analito e recusada'
);

SELECT throws_ok(
  $$SELECT * FROM public.confirm_laudo_ia_review(
      '11111111-1111-4111-8111-111111111111',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee01',
      '{"serie_vermelha": {"hemacias": 6.1}}'::jsonb,
      '{"hemacias": "   "}'::jsonb)$$,
  '22023', 'missing_unit',
  'AC11: unidade em branco e recusada'
);

SELECT throws_ok(
  $$SELECT * FROM public.confirm_laudo_ia_review(
      '11111111-1111-4111-8111-111111111111',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3',
      'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee01',
      '{"serie_vermelha": {"hemacias": 6.1}}'::jsonb,
      '{"hemacias": "x10^6/uL"}'::jsonb)$$,
  'P0002', 'laudo_not_found',
  'AC11: usuario de outra clinica nao confirma'
);

SELECT throws_ok(
  $$SELECT * FROM public.confirm_laudo_ia_review(
      '22222222-2222-4222-8222-222222222222',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3',
      'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee01',
      '{"serie_vermelha": {"hemacias": 6.1}}'::jsonb,
      '{"hemacias": "x10^6/uL"}'::jsonb)$$,
  'P0002', 'laudo_not_found',
  'AC11: usuario de outra clinica, na propria clinica, nao alcanca o laudo'
);

SELECT throws_ok(
  $$SELECT * FROM public.confirm_laudo_ia_review(
      '11111111-1111-4111-8111-111111111111',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2',
      'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee01',
      '{"serie_vermelha": {"hemacias": 6.1}}'::jsonb,
      '{"hemacias": "x10^6/uL"}'::jsonb)$$,
  'P0002', 'laudo_not_found',
  'AC11: vet da mesma clinica que nao e autor do laudo nao confirma'
);

INSERT INTO t_rpc (label, disposition, laudo_id)
SELECT 'A7', disposition, laudo_id
FROM public.confirm_laudo_ia_review(
  '11111111-1111-4111-8111-111111111111',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee01',
  '{"serie_vermelha": {"hemacias": 6.2, "hemoglobina": 14.2, "vcm": null},
    "plaquetas": {"contagem": 310},
    "interpretacao_ia": {"resumo": "sintetico"}}'::jsonb,
  '{"hemacias": "x10^6/uL", "hemoglobina": "g/dL", "plaquetas_contagem": "x10^3/uL", "extra": "ignorada"}'::jsonb);

SELECT is((SELECT disposition FROM t_rpc WHERE label = 'A7'), 'confirmed', 'AC11: confirmacao valida');
SELECT ok(
  (SELECT status = 'concluido'
          AND reviewed_by = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1'
          AND reviewed_at IS NOT NULL
          AND (resultado_ia #>> '{serie_vermelha,hemacias}')::numeric = 6.2
          AND resultado_ia -> 'unidades' = '{"hemacias": "x10^6/uL", "hemoglobina": "g/dL", "plaquetas_contagem": "x10^3/uL"}'::jsonb
          AND (resultado_ia_original #>> '{serie_vermelha,hemacias}')::numeric = 6.1
   FROM public.laudos_pdf WHERE id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee01'),
  'AC11: concluido com resultado revisado, unidades por analito e original preservado'
);

INSERT INTO t_rpc (label, disposition, laudo_id)
SELECT 'A8', disposition, laudo_id
FROM public.confirm_laudo_ia_review(
  '11111111-1111-4111-8111-111111111111',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee01',
  '{"serie_vermelha": {"hemacias": 9.9}}'::jsonb,
  '{"hemacias": "outra"}'::jsonb);

SELECT is((SELECT disposition FROM t_rpc WHERE label = 'A8'), 'already_confirmed', 'AC11: confirmacao repetida e idempotente');
SELECT is(
  (SELECT (resultado_ia #>> '{serie_vermelha,hemacias}')::numeric FROM public.laudos_pdf WHERE id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee01'),
  6.2,
  'AC11: confirmacao repetida nao altera o resultado'
);

SELECT is(
  (SELECT ai_quota_used FROM public.profiles WHERE id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1'),
  1,
  'AC2: exatamente 1 unidade consumida no percurso timeout -> retentativa -> revisao'
);
SELECT is(
  (SELECT count(*) FROM private.laudo_ia_claims
   WHERE laudo_id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee01'
     AND state IN ('processing', 'retryable_error')),
  0::bigint,
  'AC2: 0 claims abertos ao final'
);
SELECT is(
  (SELECT count(*) FROM private.laudo_ia_claims WHERE laudo_id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee01'),
  1::bigint,
  'AC2: um unico claim para o laudo'
);

-- ---------------------------------------------------------------------------
-- Cenario B (AC1/AC14): 3 tentativas -> attempts_exhausted com refund ->
-- nova tentativa possivel (cobra de novo).
-- ---------------------------------------------------------------------------
INSERT INTO t_claim
SELECT 'B1', claim_id, claim_token, disposition, attempt_count, quota_used
FROM public.claim_laudo_ia('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee02', 'f0000000-0000-4000-8000-000000000010');
INSERT INTO t_rpc (label, disposition) SELECT 'R1', disposition FROM public.refund_laudo_ia('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee02', (SELECT claim_id FROM t_claim WHERE label = 'B1'),
  (SELECT claim_token FROM t_claim WHERE label = 'B1'), 'f0000000-0000-4000-8000-000000000010', true, 'provider_rate_limited');
INSERT INTO t_claim
SELECT 'B2', claim_id, claim_token, disposition, attempt_count, quota_used
FROM public.claim_laudo_ia('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee02', 'f0000000-0000-4000-8000-000000000011');
INSERT INTO t_rpc (label, disposition) SELECT 'R2', disposition FROM public.refund_laudo_ia('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee02', (SELECT claim_id FROM t_claim WHERE label = 'B2'),
  (SELECT claim_token FROM t_claim WHERE label = 'B2'), 'f0000000-0000-4000-8000-000000000011', true, 'provider_unavailable');
INSERT INTO t_claim
SELECT 'B3', claim_id, claim_token, disposition, attempt_count, quota_used
FROM public.claim_laudo_ia('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee02', 'f0000000-0000-4000-8000-000000000012');

SELECT ok(
  (SELECT attempt_count = 3 AND disposition = 'reclaimed' AND quota_used = 2 FROM t_claim WHERE label = 'B3'),
  'B: terceira tentativa reaproveita a mesma reserva (cota 2 = A + B)'
);

-- Worker da 3a tentativa morre: lease vence.
UPDATE private.laudo_ia_claims
SET lease_expires_at = clock_timestamp() - interval '1 second'
WHERE id = (SELECT claim_id FROM t_claim WHERE label = 'B1');

INSERT INTO t_claim
SELECT 'B4', claim_id, claim_token, disposition, attempt_count, quota_used
FROM public.claim_laudo_ia('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee02', 'f0000000-0000-4000-8000-000000000013');

SELECT is((SELECT disposition FROM t_claim WHERE label = 'B4'), 'attempts_exhausted', 'B: quarta chamada devolve attempts_exhausted');
SELECT is((SELECT quota_used FROM t_claim WHERE label = 'B4'), 1, 'B: attempts_exhausted devolve a unidade');
SELECT ok(
  (SELECT state = 'terminal_error' AND quota_state = 'refunded' AND quota_refund_outcome = 'returned'
          AND error_code = 'attempts_exhausted'
   FROM private.laudo_ia_claims WHERE id = (SELECT claim_id FROM t_claim WHERE label = 'B1')),
  'B: claim encerrado como terminal_error/refunded (returned)'
);

INSERT INTO t_claim
SELECT 'B5', claim_id, claim_token, disposition, attempt_count, quota_used
FROM public.claim_laudo_ia('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee02', 'f0000000-0000-4000-8000-000000000014');

SELECT ok(
  (SELECT disposition = 'claimed' AND attempt_count = 1 AND quota_used = 2
          AND claim_id <> (SELECT claim_id FROM t_claim WHERE label = 'B1')
   FROM t_claim WHERE label = 'B5'),
  'B: apos attempts_exhausted uma nova tentativa abre claim novo e cobra de novo'
);

-- ---------------------------------------------------------------------------
-- Cenario C (AC1/AC7): erro terminal -> refund -> nova tentativa cobra de novo;
-- refund repetido e idempotente; replay da chave terminal devolve terminal.
-- ---------------------------------------------------------------------------
INSERT INTO t_rpc (label, disposition, n1)
SELECT 'B6', disposition, quota_used
FROM public.refund_laudo_ia('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee02', (SELECT claim_id FROM t_claim WHERE label = 'B5'),
  (SELECT claim_token FROM t_claim WHERE label = 'B5'), 'f0000000-0000-4000-8000-000000000014', false, 'invalid_pdf');

SELECT ok(
  (SELECT disposition = 'refunded' AND n1 = 1 FROM t_rpc WHERE label = 'B6'),
  'C: erro terminal devolve a unidade (refund no mesmo ciclo)'
);

INSERT INTO t_claim
SELECT 'C1', claim_id, claim_token, disposition, attempt_count, quota_used
FROM public.claim_laudo_ia('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee02', 'f0000000-0000-4000-8000-000000000014');

SELECT is((SELECT disposition FROM t_claim WHERE label = 'C1'), 'terminal', 'C: replay da MESMA chave terminal devolve terminal');

INSERT INTO t_claim
SELECT 'C2', claim_id, claim_token, disposition, attempt_count, quota_used
FROM public.claim_laudo_ia('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee02', 'f0000000-0000-4000-8000-000000000015');

SELECT ok(
  (SELECT disposition = 'claimed' AND quota_used = 2 FROM t_claim WHERE label = 'C2'),
  'AC1: nova tentativa apos erro terminal e possivel e cobra nova reserva'
);

INSERT INTO t_rpc (label, disposition, n1)
SELECT 'C3', disposition, quota_used
FROM public.refund_laudo_ia('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee02', (SELECT claim_id FROM t_claim WHERE label = 'B5'),
  (SELECT claim_token FROM t_claim WHERE label = 'B5'), 'f0000000-0000-4000-8000-000000000014', false, 'invalid_pdf');

SELECT ok(
  (SELECT disposition = 'already_refunded' AND n1 = 2 FROM t_rpc WHERE label = 'C3'),
  'AC7: refund repetido e idempotente (nao devolve duas vezes)'
);

-- ---------------------------------------------------------------------------
-- Cenario D (AC1, D1): outro ator da clinica tenta de novo um laudo com
-- reserva aberta do ator original -> reserva devolvida ao original, novo claim
-- cobra o ator atual.
-- ---------------------------------------------------------------------------
INSERT INTO t_claim
SELECT 'D1', claim_id, claim_token, disposition, attempt_count, quota_used
FROM public.claim_laudo_ia('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee09', 'f0000000-0000-4000-8000-000000000040');
INSERT INTO t_rpc (label, disposition) SELECT 'R3', disposition FROM public.refund_laudo_ia('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee09', (SELECT claim_id FROM t_claim WHERE label = 'D1'),
  (SELECT claim_token FROM t_claim WHERE label = 'D1'), 'f0000000-0000-4000-8000-000000000040', true, 'provider_timeout');

SELECT is((SELECT ai_quota_used FROM public.profiles WHERE id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1'), 3,
  'D: vet A com 3 unidades (A concluido, C2 aberto, D1 reservado)');

INSERT INTO t_claim
SELECT 'D2', claim_id, claim_token, disposition, attempt_count, quota_used
FROM public.claim_laudo_ia('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2',
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee09', 'f0000000-0000-4000-8000-000000000041');

SELECT ok(
  (SELECT disposition = 'claimed' AND quota_used = 1 AND claim_id <> (SELECT claim_id FROM t_claim WHERE label = 'D1')
   FROM t_claim WHERE label = 'D2'),
  'D1: outro ator abre claim proprio e paga a propria tentativa'
);
SELECT is((SELECT ai_quota_used FROM public.profiles WHERE id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1'), 2,
  'D1: reserva do ator original devolvida a ele');
SELECT is(
  (SELECT quota_refund_outcome FROM private.laudo_ia_claims WHERE id = (SELECT claim_id FROM t_claim WHERE label = 'D1')),
  'returned',
  'D1: claim do ator original encerrado com refund returned'
);

-- ---------------------------------------------------------------------------
-- Cenario E (AC4, AC5): reaper. Prepara:
--   L02 claim C2 processing com lease vencida;
--   L03 claim retryable_error ocioso ha 20 min;
--   L04 claim "envenenado" (tenancy inconsistente) com lease vencida;
--   L05 laudo processando sem claim, ocioso ha 20 min (PROD-1);
--   L06 laudo processando sem claim, recente;
--   L07 laudo processando sem claim, ocioso (para o caminho do claim, D8).
-- ---------------------------------------------------------------------------
UPDATE private.laudo_ia_claims
SET lease_expires_at = clock_timestamp() - interval '1 second'
WHERE id = (SELECT claim_id FROM t_claim WHERE label = 'C2');

INSERT INTO t_claim
SELECT 'E1', claim_id, claim_token, disposition, attempt_count, quota_used
FROM public.claim_laudo_ia('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee03', 'f0000000-0000-4000-8000-000000000030');
INSERT INTO t_rpc (label, disposition) SELECT 'R4', disposition FROM public.refund_laudo_ia('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee03', (SELECT claim_id FROM t_claim WHERE label = 'E1'),
  (SELECT claim_token FROM t_claim WHERE label = 'E1'), 'f0000000-0000-4000-8000-000000000030', true, 'provider_timeout');
UPDATE private.laudo_ia_claims
SET updated_at = clock_timestamp() - interval '20 minutes'
WHERE id = (SELECT claim_id FROM t_claim WHERE label = 'E1');

-- Claim envenenado: clinic_id do claim (c2) diverge da clinica do laudo (c1).
INSERT INTO private.laudo_ia_claims (
  id, clinic_id, laudo_id, actor_user_id, idempotency_key, state, quota_state,
  attempt_count, lease_expires_at, quota_cycle_ends_at
)
SELECT
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1',
  '22222222-2222-4222-8222-222222222222',
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee04',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3',
  'f0000000-0000-4000-8000-000000000031',
  'processing',
  'reserved',
  1,
  clock_timestamp() - interval '1 minute',
  p.ai_quota_reset_date
FROM public.profiles AS p
WHERE p.id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3';

ALTER TABLE public.laudos_pdf DISABLE TRIGGER trg_laudos_pdf_updated_at;
UPDATE public.laudos_pdf
SET status = 'processando',
    updated_at = now() - interval '20 minutes'
WHERE id IN ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeee05', 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee07');
UPDATE public.laudos_pdf
SET status = 'processando',
    updated_at = clock_timestamp()
WHERE id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee06';
ALTER TABLE public.laudos_pdf ENABLE TRIGGER trg_laudos_pdf_updated_at;

SELECT is((SELECT ai_quota_used FROM public.profiles WHERE id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1'), 3,
  'E: antes do reaper vet A tem 3 unidades (A concluido + C2 + E1 reservados)');

INSERT INTO t_rpc (label, n1, n2, n3)
SELECT 'E2', recovered, failed, orphans_released
FROM public.recover_expired_laudo_claims();

SELECT is((SELECT n1 FROM t_rpc WHERE label = 'E2'), 2, 'AC4: reaper recupera lease vencida e retryable_error ocioso');
SELECT is((SELECT n2 FROM t_rpc WHERE label = 'E2'), 1, 'AC4: claim envenenado conta como falha sem abortar o lote');
SELECT is((SELECT n3 FROM t_rpc WHERE label = 'E2'), 2, 'AC5: laudos processando sem claim e ociosos liberados (L05, L07)');
SELECT is((SELECT ai_quota_used FROM public.profiles WHERE id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1'), 1,
  'AC4: as duas reservas recuperadas voltam a cota (refund no mesmo ciclo)');
SELECT ok(
  (SELECT bool_and(status = 'erro') FROM public.laudos_pdf
   WHERE id IN ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeee02', 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee03')),
  'AC4: laudos dos claims recuperados ficam em erro (reenviaveis)'
);
SELECT ok(
  (SELECT state = 'terminal_error' AND quota_refund_outcome = 'returned' AND error_code = 'provider_timeout'
   FROM private.laudo_ia_claims WHERE id = (SELECT claim_id FROM t_claim WHERE label = 'E1')),
  'AC4: retryable_error ocioso devolvido, preservando o codigo do erro'
);
SELECT ok(
  (SELECT state = 'processing' AND quota_state = 'reserved'
   FROM private.laudo_ia_claims WHERE id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1'),
  'AC4: claim envenenado permanece intacto'
);
SELECT is(
  (SELECT failure_sqlstate FROM private.laudo_ia_claim_events
   WHERE claim_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1' AND event_code = 'recovery_failed'),
  'P0002',
  'AC4: falha registrada como evento recovery_failed so com SQLSTATE'
);
SELECT ok(
  (SELECT status = 'erro' AND erro_ia = 'stale_processing_recovered'
   FROM public.laudos_pdf WHERE id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee05'),
  'AC5 (PROD-1): laudo processando sem claim volta a erro'
);
SELECT is(
  (SELECT status FROM public.laudos_pdf WHERE id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee06'),
  'processando',
  'D8: laudo processando sem claim mas com atividade recente nao e tocado'
);
SELECT is((SELECT ai_quota_used FROM public.profiles WHERE id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3'), 0,
  'AC5: liberacao de laudo sem claim e falha isolada nao mexem em cota');

INSERT INTO t_rpc (label, n1, n2, n3)
SELECT 'E3', recovered, failed, orphans_released
FROM public.recover_expired_laudo_claims();

SELECT ok(
  (SELECT n1 = 0 AND n2 = 0 AND n3 = 0 FROM t_rpc WHERE label = 'E3'),
  'AC4: segunda execucao nao repete trabalho e respeita o backoff do claim envenenado'
);

SELECT throws_ok(
  $$SELECT * FROM public.claim_laudo_ia('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee06', 'f0000000-0000-4000-8000-000000000032')$$,
  'P0001', 'already_processing',
  'D8: claim em laudo processando sem claim e com atividade recente continua recusado'
);

-- L07 voltou a erro pelo reaper; recoloca em processando ocioso para provar o
-- caminho D8 dentro do proprio claim (sem depender do cron).
ALTER TABLE public.laudos_pdf DISABLE TRIGGER trg_laudos_pdf_updated_at;
UPDATE public.laudos_pdf
SET status = 'processando', updated_at = now() - interval '20 minutes'
WHERE id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee07';
ALTER TABLE public.laudos_pdf ENABLE TRIGGER trg_laudos_pdf_updated_at;

INSERT INTO t_claim
SELECT 'E4', claim_id, claim_token, disposition, attempt_count, quota_used
FROM public.claim_laudo_ia('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee07', 'f0000000-0000-4000-8000-000000000033');

SELECT is((SELECT disposition FROM t_claim WHERE label = 'E4'), 'claimed',
  'D8/AC5: laudo processando sem claim alem do limite aceita nova tentativa');

SELECT throws_ok(
  $$SELECT * FROM public.recover_expired_laudo_claims(0)$$,
  '22023', 'invalid_request',
  'reaper rejeita limite invalido'
);

-- ---------------------------------------------------------------------------
-- Cenario F (AC6, AC7): ciclo de cota com o vet D.
-- ---------------------------------------------------------------------------
UPDATE public.profiles
SET ai_quota_reset_date = NULL, ai_quota_used = 2
WHERE id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4';

INSERT INTO t_claim
SELECT 'F1', claim_id, claim_token, disposition, attempt_count, quota_used
FROM public.claim_laudo_ia('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4',
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee10', 'f0000000-0000-4000-8000-000000000050');

SELECT is((SELECT quota_used FROM t_claim WHERE label = 'F1'), 3,
  'AC6: perfil com reset nulo nao tem o contador zerado (2 -> 3)');
SELECT ok(
  (SELECT ai_quota_reset_date > now() + interval '29 days'
   FROM public.profiles WHERE id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4'),
  'AC6: perfil com reset nulo ganha fim de ciclo em 30 dias'
);

-- Ciclo vence: o proximo claim zera e abre ciclo novo.
UPDATE public.profiles
SET ai_quota_reset_date = now() - interval '1 day'
WHERE id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4';

INSERT INTO t_claim
SELECT 'F2', claim_id, claim_token, disposition, attempt_count, quota_used
FROM public.claim_laudo_ia('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4',
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee11', 'f0000000-0000-4000-8000-000000000051');

SELECT is((SELECT quota_used FROM t_claim WHERE label = 'F2'), 1,
  'AC6: perfil com ciclo vencido zera e reserva 1 no ciclo novo');
SELECT ok(
  (SELECT ai_quota_reset_date > now() + interval '29 days'
   FROM public.profiles WHERE id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4'),
  'AC6: ciclo vencido renova para 30 dias'
);

CREATE TEMP TABLE t_reset ON COMMIT DROP AS
SELECT ai_quota_reset_date AS reset_date
FROM public.profiles WHERE id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4';

INSERT INTO t_claim
SELECT 'F3', claim_id, claim_token, disposition, attempt_count, quota_used
FROM public.claim_laudo_ia('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4',
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee12', 'f0000000-0000-4000-8000-000000000052');

SELECT ok(
  (SELECT f.quota_used = 2 AND p.ai_quota_reset_date = (SELECT reset_date FROM t_reset)
   FROM t_claim AS f, public.profiles AS p
   WHERE f.label = 'F3' AND p.id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4'),
  'AC6: perfil com data futura mantem o ciclo e incrementa o contador'
);

INSERT INTO t_rpc (label, disposition, n1)
SELECT 'F4', disposition, quota_used
FROM public.refund_laudo_ia('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4',
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee10', (SELECT claim_id FROM t_claim WHERE label = 'F1'),
  (SELECT claim_token FROM t_claim WHERE label = 'F1'), 'f0000000-0000-4000-8000-000000000050', false, 'provider_rejected');

SELECT ok(
  (SELECT disposition = 'refunded' AND n1 = 2 FROM t_rpc WHERE label = 'F4'),
  'AC7: refund de claim do ciclo anterior nao lanca excecao e nao decrementa o ciclo atual'
);
SELECT is(
  (SELECT quota_refund_outcome FROM private.laudo_ia_claims WHERE id = (SELECT claim_id FROM t_claim WHERE label = 'F1')),
  'cycle_rolled_over',
  'AC7: desfecho cycle_rolled_over registrado'
);

INSERT INTO t_rpc (label, disposition, n1)
SELECT 'F5', disposition, quota_used
FROM public.refund_laudo_ia('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4',
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee11', (SELECT claim_id FROM t_claim WHERE label = 'F2'),
  (SELECT claim_token FROM t_claim WHERE label = 'F2'), 'f0000000-0000-4000-8000-000000000051', false, 'provider_rejected');

SELECT ok(
  (SELECT disposition = 'refunded' AND n1 = 1 FROM t_rpc WHERE label = 'F5'),
  'AC7: refund no mesmo ciclo devolve a unidade'
);

-- Contador zerado por fora (ex.: ajuste manual) com reserva aberta no mesmo
-- ciclo: refund nao lanca e nao fica negativo.
UPDATE public.profiles SET ai_quota_used = 0 WHERE id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4';

INSERT INTO t_rpc (label, disposition, n1)
SELECT 'F6', disposition, quota_used
FROM public.refund_laudo_ia('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4',
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee12', (SELECT claim_id FROM t_claim WHERE label = 'F3'),
  (SELECT claim_token FROM t_claim WHERE label = 'F3'), 'f0000000-0000-4000-8000-000000000052', false, 'provider_rejected');

SELECT ok(
  (SELECT t.disposition = 'refunded' AND t.n1 = 0 AND c.quota_refund_outcome = 'counter_already_zero'
   FROM t_rpc AS t, private.laudo_ia_claims AS c
   WHERE t.label = 'F6' AND c.id = (SELECT claim_id FROM t_claim WHERE label = 'F3')),
  'AC7: contador ja em 0 nao gera quota_state_inconsistent nem valor negativo'
);

INSERT INTO t_rpc (label, disposition, n1)
SELECT 'F7', disposition, quota_used
FROM public.refund_laudo_ia('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4',
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee10', (SELECT claim_id FROM t_claim WHERE label = 'F1'),
  (SELECT claim_token FROM t_claim WHERE label = 'F1'), 'f0000000-0000-4000-8000-000000000050', false, 'provider_rejected');

SELECT ok(
  (SELECT disposition = 'already_refunded' AND n1 = 0 FROM t_rpc WHERE label = 'F7'),
  'AC7: refund repetido apos virada de ciclo continua idempotente'
);

-- ---------------------------------------------------------------------------
-- Cenario G (AC12): results-local transacional e idempotente.
-- ---------------------------------------------------------------------------
INSERT INTO t_rpc (label, disposition, laudo_id)
SELECT 'G1', disposition, laudo_id
FROM public.save_local_laudo_result('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee13', 'f0000000-0000-4000-8000-000000000060',
  '{"serie_vermelha": {"hemacias": 6.0}, "extracao_local": {"reviewed": true}}'::jsonb);

SELECT is((SELECT disposition FROM t_rpc WHERE label = 'G1'), 'applied', 'AC12: results-local grava');
SELECT ok(
  (SELECT status = 'concluido' AND origem_resultado = 'pdf_local' AND tipo_exame = 'laboratorial_local'
          AND reviewed_by = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1'
   FROM public.laudos_pdf WHERE id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee13'),
  'AC12: laudo local concluido com origem pdf_local e revisor registrado'
);

INSERT INTO t_rpc (label, disposition, laudo_id)
SELECT 'G2', disposition, laudo_id
FROM public.save_local_laudo_result('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee13', 'f0000000-0000-4000-8000-000000000060',
  '{"serie_vermelha": {"hemacias": 6.0}, "extracao_local": {"reviewed": true}}'::jsonb);

SELECT ok(
  (SELECT disposition = 'already_applied' AND laudo_id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee13' FROM t_rpc WHERE label = 'G2'),
  'AC12: reenvio com a mesma chave devolve o mesmo laudo sem regravar'
);

SELECT throws_ok(
  $$SELECT * FROM public.save_local_laudo_result('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee13', 'f0000000-0000-4000-8000-000000000060',
      '{"serie_vermelha": {"hemacias": 7.0}}'::jsonb)$$,
  '23505', 'idempotency_conflict',
  'AC12: mesma chave com conteudo diferente e conflito'
);

SELECT throws_ok(
  $$SELECT * FROM public.save_local_laudo_result('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee13', 'f0000000-0000-4000-8000-000000000061',
      '{"serie_vermelha": {"hemacias": 6.0}}'::jsonb)$$,
  'P0001', 'invalid_laudo_state',
  'AC12: chave nova em laudo ja concluido e recusada'
);

SELECT throws_ok(
  $$SELECT * FROM public.save_local_laudo_result('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3',
      'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee14', 'f0000000-0000-4000-8000-000000000062',
      '{"serie_vermelha": {"hemacias": 6.0}}'::jsonb)$$,
  'P0002', 'laudo_not_found',
  'AC12/D5: usuario de outra clinica nao grava'
);

SELECT throws_ok(
  $$SELECT * FROM public.save_local_laudo_result('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2',
      'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee14', 'f0000000-0000-4000-8000-000000000063',
      '{"serie_vermelha": {"hemacias": 6.0}}'::jsonb)$$,
  'P0002', 'laudo_not_found',
  'AC12/D5: vet da clinica que nao e dono do laudo nao grava'
);

-- Falha no meio: o registro de idempotencia falha DEPOIS do UPDATE do laudo.
CREATE FUNCTION public.iter002_test_fail_submission()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION USING ERRCODE = 'U0001', MESSAGE = 'simulated_failure';
END;
$$;

CREATE TRIGGER iter002_test_fail_submission
  BEFORE INSERT ON private.lab_result_submissions
  FOR EACH ROW EXECUTE FUNCTION public.iter002_test_fail_submission();

SELECT throws_ok(
  $$SELECT * FROM public.save_local_laudo_result('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee14', 'f0000000-0000-4000-8000-000000000064',
      '{"serie_vermelha": {"hemacias": 6.0}}'::jsonb)$$,
  'U0001', 'simulated_failure',
  'AC12: falha simulada no meio da gravacao local'
);
SELECT ok(
  (SELECT status = 'pendente' AND resultado_ia IS NULL AND reviewed_at IS NULL
   FROM public.laudos_pdf WHERE id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee14'),
  'AC12: falha no meio nao deixa laudo parcial'
);

CREATE TEMP TABLE t_manual_before ON COMMIT DROP AS
SELECT count(*) AS n FROM public.laudos_pdf WHERE origem_resultado = 'manual';

SELECT throws_ok(
  $$SELECT * FROM public.create_manual_lab_exam('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      'dddddddd-dddd-4ddd-8ddd-ddddddddddd1', 'f0000000-0000-4000-8000-000000000070',
      '{"bioquimica": {"creatinina": 1.1}}'::jsonb, 'Laboratorio Sintetico')$$,
  'U0001', 'simulated_failure',
  'AC12: falha simulada no meio do lancamento manual'
);
SELECT is(
  (SELECT count(*) FROM public.laudos_pdf WHERE origem_resultado = 'manual'),
  (SELECT n FROM t_manual_before),
  'AC12: falha no meio do lancamento manual nao deixa laudo criado'
);

DROP TRIGGER iter002_test_fail_submission ON private.lab_result_submissions;

-- ---------------------------------------------------------------------------
-- Cenario H (AC12): lancamento manual transacional e idempotente.
-- ---------------------------------------------------------------------------
INSERT INTO t_rpc (label, disposition, laudo_id)
SELECT 'H1', disposition, laudo_id
FROM public.create_manual_lab_exam('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
  'dddddddd-dddd-4ddd-8ddd-ddddddddddd1', 'f0000000-0000-4000-8000-000000000070',
  '{"bioquimica": {"creatinina": 1.1}}'::jsonb, 'Laboratorio Sintetico');

INSERT INTO t_rpc (label, disposition, laudo_id)
SELECT 'H2', disposition, laudo_id
FROM public.create_manual_lab_exam('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
  'dddddddd-dddd-4ddd-8ddd-ddddddddddd1', 'f0000000-0000-4000-8000-000000000070',
  '{"bioquimica": {"creatinina": 1.1}}'::jsonb, 'Laboratorio Sintetico');

SELECT is((SELECT disposition FROM t_rpc WHERE label = 'H1'), 'created', 'AC12: lancamento manual cria o exame');
SELECT ok(
  (SELECT disposition = 'already_applied' AND laudo_id = (SELECT laudo_id FROM t_rpc WHERE label = 'H1')
   FROM t_rpc WHERE label = 'H2'),
  'AC12: duplo envio com a mesma chave devolve o mesmo exame'
);
SELECT is(
  (SELECT count(*) FROM public.laudos_pdf WHERE origem_resultado = 'manual'),
  (SELECT n + 1 FROM t_manual_before),
  'AC12: duplo envio cria exatamente um exame'
);
SELECT ok(
  (SELECT status = 'concluido' AND storage_path IS NULL AND tipo_exame = 'laboratorial_manual'
          AND nome_arquivo = 'Lançamento manual - Laboratorio Sintetico'
          AND vet_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1'
   FROM public.laudos_pdf WHERE id = (SELECT laudo_id FROM t_rpc WHERE label = 'H1')),
  'AC12: exame manual gravado como na rota atual'
);

SELECT throws_ok(
  $$SELECT * FROM public.create_manual_lab_exam('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      'dddddddd-dddd-4ddd-8ddd-ddddddddddd1', 'f0000000-0000-4000-8000-000000000070',
      '{"bioquimica": {"creatinina": 2.2}}'::jsonb, 'Laboratorio Sintetico')$$,
  '23505', 'idempotency_conflict',
  'AC12: mesma chave com outro conteudo e conflito'
);

SELECT throws_ok(
  $$SELECT * FROM public.create_manual_lab_exam('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3',
      'dddddddd-dddd-4ddd-8ddd-ddddddddddd1', 'f0000000-0000-4000-8000-000000000071',
      '{"bioquimica": {"creatinina": 1.1}}'::jsonb, NULL)$$,
  'P0002', 'pet_not_found',
  'AC12/D5: usuario de outra clinica nao lanca exame'
);

SELECT throws_ok(
  $$SELECT * FROM public.create_manual_lab_exam('22222222-2222-4222-8222-222222222222', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3',
      'dddddddd-dddd-4ddd-8ddd-ddddddddddd1', 'f0000000-0000-4000-8000-000000000072',
      '{"bioquimica": {"creatinina": 1.1}}'::jsonb, NULL)$$,
  'P0002', 'pet_not_found',
  'AC12/D5: pet de outra clinica nao e alcancado'
);

-- D4: as RPCs desta story nao escrevem em exam_result_items.
SELECT is(
  (SELECT count(*) FROM public.exam_result_items
   WHERE clinic_id = '11111111-1111-4111-8111-111111111111'),
  0::bigint,
  'D4: nenhuma escrita em exam_result_items pelas RPCs novas'
);

-- AC17: nenhum evento de claim carrega campo livre (so codigos enumerados).
SELECT is(
  (SELECT count(*) FROM private.laudo_ia_claim_events AS e
   JOIN private.laudo_ia_claims AS c ON c.id = e.claim_id
   WHERE c.clinic_id IN ('11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222')
     AND e.failure_sqlstate IS NOT NULL
     AND e.failure_sqlstate !~ '^[0-9A-Z]{5}$'),
  0::bigint,
  'AC17: eventos so carregam codigos (SQLSTATE no formato de 5 caracteres)'
);

SELECT * FROM finish();
ROLLBACK;
