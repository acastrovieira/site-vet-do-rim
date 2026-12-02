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
--   admin (c1) ...... aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa6 (clinic_admin)
--   pet (c1) ........ dddddddd-dddd-4ddd-8ddd-ddddddddddd1
--   laudos L01..L20 . eeeeeeee-eeee-4eee-8eee-eeeeeeeeee01 .. 20 (autor: vet A;
--                     L10-L12 e L18-L20: vet D)
--
-- Revisao db-sage (migration 20261201120500): cenarios I a M cobrem rejeicao
-- da revisao (A1), validacao estrita do resultado revisado (M1), regra de
-- autoria do claim (M3), reaproveitamento apos virada de ciclo (B1), ajuste
-- administrativo da data do ciclo (B2), idempotency_conflict (B3),
-- review_conflict (B5), finalize com lease vencida e o corpo do backfill.

BEGIN;
SELECT plan(110);

-- ---------------------------------------------------------------------------
-- Fixtures
-- ---------------------------------------------------------------------------
INSERT INTO auth.users (id, aud, role)
VALUES
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'authenticated', 'authenticated'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2', 'authenticated', 'authenticated'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3', 'authenticated', 'authenticated'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4', 'authenticated', 'authenticated'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa6', 'authenticated', 'authenticated');

UPDATE public.profiles
SET role = 'vet'
WHERE id IN (
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa6'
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
  ('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4', 'vet'),
  ('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa6', 'clinic_admin');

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
  FROM generate_series(1, 20) AS n
) AS l;

-- Vet A usa a IA em muitos cenarios: limite sintetico maior que o default 5.
UPDATE public.profiles SET ai_quota_limit = 20
WHERE id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';

-- Laudos dos cenarios de ciclo de cota (F e L) sao do vet D.
UPDATE public.laudos_pdf
SET vet_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4',
    created_by = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4'
WHERE id IN (
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee10', 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee11',
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee12', 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee18',
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee19', 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee20'
);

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
  '{"serie_vermelha": {"hemacias": 6.2, "hemoglobina": 14.2, "vcm": null},
    "plaquetas": {"contagem": 310},
    "interpretacao_ia": {"resumo": "sintetico"}}'::jsonb,
  '{"hemacias": "x10^6/uL", "hemoglobina": "g/dL", "plaquetas_contagem": "x10^3/uL"}'::jsonb);

SELECT is((SELECT disposition FROM t_rpc WHERE label = 'A8'), 'already_confirmed', 'AC11: confirmacao repetida (mesmo conteudo) e idempotente');

SELECT throws_ok(
  $$SELECT * FROM public.confirm_laudo_ia_review(
      '11111111-1111-4111-8111-111111111111',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee01',
      '{"serie_vermelha": {"hemacias": 9.9}}'::jsonb,
      '{"hemacias": "outra"}'::jsonb)$$,
  'P0001', 'review_conflict',
  'B5: segunda confirmacao com conteudo diferente devolve review_conflict'
);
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
-- Cenario D (M3, D1): so o autor do laudo (vet_id/created_by) ou clinic_admin
-- aciona a IA. Reserva aberta de outro ator nunca e transferida: o admin
-- recebe 'processing' e nao paga nada.
-- ---------------------------------------------------------------------------
INSERT INTO t_claim
SELECT 'D1', claim_id, claim_token, disposition, attempt_count, quota_used
FROM public.claim_laudo_ia('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee09', 'f0000000-0000-4000-8000-000000000040');
INSERT INTO t_rpc (label, disposition) SELECT 'R3', disposition FROM public.refund_laudo_ia('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee09', (SELECT claim_id FROM t_claim WHERE label = 'D1'),
  (SELECT claim_token FROM t_claim WHERE label = 'D1'), 'f0000000-0000-4000-8000-000000000040', true, 'provider_timeout');

SELECT is((SELECT ai_quota_used FROM public.profiles WHERE id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1'), 3,
  'D: vet A com 3 unidades (A concluido, C2 aberto, D1 reservado)');

SELECT throws_ok(
  $$SELECT * FROM public.claim_laudo_ia('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2',
      'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee09', 'f0000000-0000-4000-8000-000000000041')$$,
  'P0002', 'laudo_not_found',
  'M3: vet da clinica que nao e autor nao aciona a IA sobre laudo alheio'
);

INSERT INTO t_claim
SELECT 'D2', claim_id, claim_token, disposition, attempt_count, quota_used
FROM public.claim_laudo_ia('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa6', 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee09', 'f0000000-0000-4000-8000-000000000042');

SELECT ok(
  (SELECT disposition = 'processing' AND claim_id IS NULL AND quota_used = 0 FROM t_claim WHERE label = 'D2'),
  'M3: clinic_admin sobre laudo com reserva aberta de outro ator recebe processing e nao paga'
);
SELECT ok(
  (SELECT c.state = 'retryable_error' AND c.quota_state = 'reserved' AND p.ai_quota_used = 3
   FROM private.laudo_ia_claims AS c JOIN public.profiles AS p ON p.id = c.actor_user_id
   WHERE c.id = (SELECT claim_id FROM t_claim WHERE label = 'D1')),
  'M3: a reserva do ator original fica intacta (nada transferido)'
);

-- Encerra D1 (erro terminal) para os cenarios seguintes.
INSERT INTO t_rpc (label, disposition) SELECT 'R5', disposition FROM public.refund_laudo_ia('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee09', (SELECT claim_id FROM t_claim WHERE label = 'D1'),
  (SELECT claim_token FROM t_claim WHERE label = 'D1'), 'f0000000-0000-4000-8000-000000000040', false, 'provider_rejected');

INSERT INTO t_claim
SELECT 'D3', claim_id, claim_token, disposition, attempt_count, quota_used
FROM public.claim_laudo_ia('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa6', 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee09', 'f0000000-0000-4000-8000-000000000043');

SELECT ok(
  (SELECT disposition = 'claimed' AND quota_used = 1 FROM t_claim WHERE label = 'D3'),
  'M3: sem reserva aberta, clinic_admin aciona a IA cobrando a propria cota'
);
SELECT is((SELECT ai_quota_used FROM public.profiles WHERE id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1'), 2,
  'D: reserva de D1 devolvida ao vet A no refund terminal');

-- B3: mesma chave reutilizada em outro laudo.
SELECT throws_ok(
  $$SELECT * FROM public.claim_laudo_ia('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee03', 'f0000000-0000-4000-8000-000000000015')$$,
  'P0001', 'idempotency_conflict',
  'B3: chave ja usada em outro laudo devolve idempotency_conflict (nao claim_conflict)'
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

-- ---------------------------------------------------------------------------
-- Cenario I: finalize com lease vencida.
-- ---------------------------------------------------------------------------
INSERT INTO t_claim
SELECT 'I1', claim_id, claim_token, disposition, attempt_count, quota_used
FROM public.claim_laudo_ia('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee15', 'f0000000-0000-4000-8000-000000000080');

UPDATE private.laudo_ia_claims
SET lease_expires_at = clock_timestamp() - interval '1 second'
WHERE id = (SELECT claim_id FROM t_claim WHERE label = 'I1');

SELECT throws_ok(
  format($f$SELECT * FROM public.finalize_laudo_ia(%L, %L, %L, %L, %L, %L, '{"serie_vermelha": {"hemacias": 6}}'::jsonb, 'gemini', NULL)$f$,
    '11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee15',
    (SELECT claim_id FROM t_claim WHERE label = 'I1'),
    (SELECT claim_token FROM t_claim WHERE label = 'I1'),
    'f0000000-0000-4000-8000-000000000080'),
  'P0001', 'stale_or_invalid_claim',
  'finalize recusa lease vencida (stale_or_invalid_claim)'
);

-- ---------------------------------------------------------------------------
-- Cenario J (A1): saida de aguardando_revisao por rejeicao.
-- ---------------------------------------------------------------------------
INSERT INTO t_claim
SELECT 'J1', claim_id, claim_token, disposition, attempt_count, quota_used
FROM public.claim_laudo_ia('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee16', 'f0000000-0000-4000-8000-000000000081');

INSERT INTO t_rpc (label, disposition, n1)
SELECT 'J2', disposition, quota_used
FROM public.finalize_laudo_ia('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee16',
  (SELECT claim_id FROM t_claim WHERE label = 'J1'),
  (SELECT claim_token FROM t_claim WHERE label = 'J1'),
  'f0000000-0000-4000-8000-000000000081', '{"serie_vermelha": {"hemacias": null}}'::jsonb, 'gemini', NULL);

SELECT throws_ok(
  $$SELECT * FROM public.confirm_laudo_ia_review('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee16', '{"serie_vermelha": {"hemacias": null}}'::jsonb, '{}'::jsonb)$$,
  '22023', 'empty_reviewed_result',
  'A1: leitura sem nenhum analito numerico nao pode ser confirmada'
);

SELECT throws_ok(
  $$SELECT * FROM public.reject_laudo_ia_review('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2',
      'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee16')$$,
  'P0002', 'laudo_not_found',
  'A1: vet que nao e autor nao rejeita'
);

INSERT INTO t_rpc (label, disposition, laudo_id)
SELECT 'J3', disposition, laudo_id
FROM public.reject_laudo_ia_review('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee16');

SELECT is((SELECT disposition FROM t_rpc WHERE label = 'J3'), 'rejected', 'A1: rejeicao da revisao');
SELECT ok(
  (SELECT status = 'erro' AND erro_ia = 'review_rejected' AND resultado_ia IS NULL
          AND resultado_ia_original ? 'serie_vermelha' AND reviewed_at IS NULL
   FROM public.laudos_pdf WHERE id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee16'),
  'A1: aguardando_revisao -> erro (review_rejected), leitura preservada em resultado_ia_original'
);

INSERT INTO t_rpc (label, disposition, laudo_id)
SELECT 'J4', disposition, laudo_id
FROM public.reject_laudo_ia_review('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee16');

SELECT is((SELECT disposition FROM t_rpc WHERE label = 'J4'), 'already_rejected', 'A1: rejeicao repetida e idempotente');

SELECT throws_ok(
  $$SELECT * FROM public.confirm_laudo_ia_review('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee16', '{"serie_vermelha": {"hemacias": 6}}'::jsonb, '{"hemacias": "u"}'::jsonb)$$,
  'P0001', 'invalid_laudo_state',
  'A1: laudo rejeitado nao pode ser confirmado'
);

INSERT INTO t_claim
SELECT 'J5', claim_id, claim_token, disposition, attempt_count, quota_used
FROM public.claim_laudo_ia('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee16', 'f0000000-0000-4000-8000-000000000082');

SELECT ok(
  (SELECT j.disposition = 'claimed' AND j.quota_used = (SELECT n1 + 1 FROM t_rpc WHERE label = 'J2')
          AND j.claim_id <> (SELECT claim_id FROM t_claim WHERE label = 'J1')
   FROM t_claim AS j WHERE j.label = 'J5'),
  'A1: apos rejeicao o laudo aceita nova leitura com NOVA reserva (a leitura rejeitada ja foi consumida)'
);

-- ---------------------------------------------------------------------------
-- Cenario K (M1, B5): validacao estrita do resultado revisado.
-- ---------------------------------------------------------------------------
INSERT INTO t_claim
SELECT 'K1', claim_id, claim_token, disposition, attempt_count, quota_used
FROM public.claim_laudo_ia('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee17', 'f0000000-0000-4000-8000-000000000083');

INSERT INTO t_rpc (label, disposition)
SELECT 'K2', disposition
FROM public.finalize_laudo_ia('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee17',
  (SELECT claim_id FROM t_claim WHERE label = 'K1'),
  (SELECT claim_token FROM t_claim WHERE label = 'K1'),
  'f0000000-0000-4000-8000-000000000083', '{"serie_vermelha": {"hemacias": 6.0}}'::jsonb, 'gemini', NULL);

SELECT throws_ok(
  $$SELECT * FROM public.confirm_laudo_ia_review('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee17',
      '{"serie_vermelha": {"hemacias": "6.2", "hemoglobina": 14}}'::jsonb, '{"hemoglobina": "g/dL"}'::jsonb)$$,
  '22023', 'invalid_reviewed_result',
  'M1: numero enviado como texto e recusado'
);
SELECT throws_ok(
  $$SELECT * FROM public.confirm_laudo_ia_review('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee17',
      '{"serie_vermelha": {"hemacias": 6.2}, "bioquimica": {"creatinina": {"valor": 9.9}}}'::jsonb, '{"hemacias": "u"}'::jsonb)$$,
  '22023', 'invalid_reviewed_result',
  'M1: valor aninhado em secao de analitos e recusado'
);
SELECT throws_ok(
  $$SELECT * FROM public.confirm_laudo_ia_review('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee17',
      '{"serie_vermelha": {"hemacias": 6.2}, "urinalise": {"densidade": 1.030}}'::jsonb, '{"hemacias": "u"}'::jsonb)$$,
  '22023', 'invalid_reviewed_result',
  'M1: secao fora do contrato do resultado e recusada'
);
SELECT is(
  (SELECT status FROM public.laudos_pdf WHERE id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee17'),
  'aguardando_revisao',
  'M1: tentativas invalidas nao alteram o laudo'
);

SELECT throws_ok(
  $$SELECT * FROM public.confirm_laudo_ia_review('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee13', '{"serie_vermelha": {"hemacias": 6.0}}'::jsonb, '{"hemacias": "u"}'::jsonb)$$,
  'P0001', 'invalid_laudo_state',
  'B5: laudo concluido por results-local (sem revisao de IA) e recusado pelo confirm'
);

-- ---------------------------------------------------------------------------
-- Cenario L (B1, B2): ciclo de cota no reaproveitamento e ajuste da data.
-- vet D: contador 0 apos o cenario F.
-- ---------------------------------------------------------------------------
INSERT INTO t_claim
SELECT 'L1', claim_id, claim_token, disposition, attempt_count, quota_used
FROM public.claim_laudo_ia('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4', 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee18', 'f0000000-0000-4000-8000-000000000090');
INSERT INTO t_rpc (label, disposition)
SELECT 'L2', disposition FROM public.refund_laudo_ia('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4', 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee18',
  (SELECT claim_id FROM t_claim WHERE label = 'L1'),
  (SELECT claim_token FROM t_claim WHERE label = 'L1'), 'f0000000-0000-4000-8000-000000000090', true, 'provider_timeout');

-- O ciclo vence; uma reserva em outro laudo faz o reset (contador 0 -> 1).
UPDATE public.profiles SET ai_quota_reset_date = now() - interval '1 second' WHERE id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4';
INSERT INTO t_claim
SELECT 'L3', claim_id, claim_token, disposition, attempt_count, quota_used
FROM public.claim_laudo_ia('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4', 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee19', 'f0000000-0000-4000-8000-000000000091');

INSERT INTO t_claim
SELECT 'L4', claim_id, claim_token, disposition, attempt_count, quota_used
FROM public.claim_laudo_ia('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4', 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee18', 'f0000000-0000-4000-8000-000000000092');

SELECT ok(
  (SELECT disposition = 'claimed' AND quota_used = 2
          AND claim_id <> (SELECT claim_id FROM t_claim WHERE label = 'L1')
   FROM t_claim WHERE label = 'L4'),
  'B1: reserva de ciclo encerrado nao e reaproveitada; nova tentativa cobra no ciclo vigente'
);
SELECT is(
  (SELECT quota_refund_outcome FROM private.laudo_ia_claims WHERE id = (SELECT claim_id FROM t_claim WHERE label = 'L1')),
  'cycle_rolled_over',
  'B1: claim antigo encerrado como cycle_rolled_over'
);

-- B2: prorrogacao administrativa da data nao troca o ciclo das reservas.
INSERT INTO t_claim
SELECT 'L5', claim_id, claim_token, disposition, attempt_count, quota_used
FROM public.claim_laudo_ia('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4', 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee20', 'f0000000-0000-4000-8000-000000000093');
UPDATE public.profiles SET ai_quota_reset_date = ai_quota_reset_date + interval '10 days' WHERE id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4';

INSERT INTO t_rpc (label, disposition, n1)
SELECT 'L6', disposition, quota_used FROM public.refund_laudo_ia('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4', 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee20',
  (SELECT claim_id FROM t_claim WHERE label = 'L5'),
  (SELECT claim_token FROM t_claim WHERE label = 'L5'), 'f0000000-0000-4000-8000-000000000093', false, 'provider_rejected');

SELECT ok(
  (SELECT t.n1 = 2 AND c.quota_refund_outcome = 'returned'
   FROM t_rpc AS t, private.laudo_ia_claims AS c
   WHERE t.label = 'L6' AND c.id = (SELECT claim_id FROM t_claim WHERE label = 'L5')),
  'B2: ajuste administrativo da data do ciclo nao impede a devolucao (3 -> 2)'
);

-- ---------------------------------------------------------------------------
-- Cenario M (AC6, B6): corpo do backfill de 20261201120100, copiado sem
-- alteracao, sobre perfis sinteticos.
-- ---------------------------------------------------------------------------
UPDATE public.profiles SET ai_quota_reset_date = NULL, ai_quota_used = 4
WHERE id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2';
UPDATE public.profiles SET ai_quota_reset_date = now() + interval '3 days', ai_quota_used = 2
WHERE id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3';

UPDATE public.profiles AS p
SET ai_quota_reset_date = pg_catalog.now() + interval '30 days'
WHERE p.ai_quota_reset_date IS NULL;

UPDATE private.laudo_ia_claims AS c
SET quota_cycle_ends_at = p.ai_quota_reset_date
FROM public.profiles AS p
WHERE p.id = c.actor_user_id
  AND c.quota_cycle_ends_at IS NULL
  AND c.quota_state = 'reserved'
  AND c.state IN ('processing', 'retryable_error');

SELECT ok(
  (SELECT ai_quota_reset_date = now() + interval '30 days' AND ai_quota_used = 4
   FROM public.profiles WHERE id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2'),
  'AC6 backfill: perfil nulo recebe now() + 30 dias e o contador nao muda'
);
SELECT ok(
  (SELECT ai_quota_reset_date = now() + interval '3 days' AND ai_quota_used = 2
   FROM public.profiles WHERE id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3'),
  'AC6 backfill: perfil ja preenchido nao e alterado'
);

-- Reaplicar (idempotencia): nenhum perfil mais e nulo; nada muda.
UPDATE public.profiles AS p
SET ai_quota_reset_date = pg_catalog.now() + interval '30 days'
WHERE p.ai_quota_reset_date IS NULL;

SELECT ok(
  NOT EXISTS (SELECT 1 FROM public.profiles WHERE ai_quota_reset_date IS NULL)
    AND (SELECT ai_quota_used = 4 FROM public.profiles WHERE id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2'),
  'AC6 backfill: reaplicar e idempotente'
);

SELECT * FROM finish();
ROLLBACK;
