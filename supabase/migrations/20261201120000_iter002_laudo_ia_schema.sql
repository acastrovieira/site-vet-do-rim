-- ITER-002 (Sprint 2) — fluxo de laudo por IA: schema aditivo.
--
-- Somente mudancas de schema, sem escrita de dados de producao (o backfill de
-- ai_quota_reset_date fica isolado em 20261201120100 para o runbook poder
-- conferi-lo separadamente). Nada aqui remove tabela ou coluna.
--
-- 1. laudos_pdf.status ganha 'aguardando_revisao' (D3, AC10). Colunas de
--    revisao humana: reviewed_at, reviewed_by, resultado_ia_original (AC11).
--    Laudos ja 'concluido' NAO sao alterados (D7).
-- 2. laudo_ia_claims registra o ciclo de cota da reserva (quota_cycle_ends_at)
--    e o desfecho do refund (quota_refund_outcome) (AC7).
-- 3. laudo_ia_claim_events aceita 'recovery_failed' com o SQLSTATE da falha,
--    sem PII (AC4).
-- 4. profiles.ai_quota_reset_date passa a nascer preenchido (AC6).
-- 5. private.lab_result_submissions: chave de idempotencia das gravacoes
--    transacionais de results-local e do lancamento manual (AC12).

BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Estado de revisao humana (D3) e trilha de revisao (AC11)
-- ---------------------------------------------------------------------------
ALTER TABLE public.laudos_pdf
  DROP CONSTRAINT IF EXISTS laudos_pdf_status_check;

ALTER TABLE public.laudos_pdf
  ADD CONSTRAINT laudos_pdf_status_check
  CHECK (status IN (
    'pendente',
    'processando',
    'aguardando_revisao',
    'concluido',
    'erro',
    'abandonado'
  ));

ALTER TABLE public.laudos_pdf
  ADD COLUMN IF NOT EXISTS reviewed_at timestamptz,
  ADD COLUMN IF NOT EXISTS reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS resultado_ia_original jsonb;

CREATE INDEX IF NOT EXISTS idx_laudos_pdf_reviewed_by
  ON public.laudos_pdf (reviewed_by)
  WHERE reviewed_by IS NOT NULL;

COMMENT ON COLUMN public.laudos_pdf.reviewed_at IS
  'ITER-002: momento da confirmacao humana do resultado (revisao de IA, extracao local ou lancamento manual). NULL em laudos legados.';
COMMENT ON COLUMN public.laudos_pdf.reviewed_by IS
  'ITER-002: usuario que confirmou o resultado. Gravado somente pelas RPCs private.confirm_laudo_ia_review, save_local_laudo_result e create_manual_lab_exam.';
COMMENT ON COLUMN public.laudos_pdf.resultado_ia_original IS
  'ITER-002: copia imutavel do resultado lido pela IA antes da revisao humana (auditoria). Nunca exibida como dado clinico.';

-- ---------------------------------------------------------------------------
-- 2. Ciclo de cota por claim (AC7)
-- ---------------------------------------------------------------------------
ALTER TABLE private.laudo_ia_claims
  ADD COLUMN IF NOT EXISTS quota_cycle_ends_at timestamptz,
  ADD COLUMN IF NOT EXISTS quota_refund_outcome text;

ALTER TABLE private.laudo_ia_claims
  DROP CONSTRAINT IF EXISTS laudo_ia_claims_quota_refund_outcome_check;

ALTER TABLE private.laudo_ia_claims
  ADD CONSTRAINT laudo_ia_claims_quota_refund_outcome_check
  CHECK (
    quota_refund_outcome IS NULL
    OR (
      quota_state = 'refunded'
      AND quota_refund_outcome IN ('returned', 'cycle_rolled_over', 'counter_already_zero')
    )
  );

COMMENT ON COLUMN private.laudo_ia_claims.quota_cycle_ends_at IS
  'ITER-002: valor de profiles.ai_quota_reset_date no momento da reserva. O refund so devolve a unidade se o perfil ainda estiver no mesmo ciclo.';
COMMENT ON COLUMN private.laudo_ia_claims.quota_refund_outcome IS
  'ITER-002: desfecho do refund. returned = unidade devolvida; cycle_rolled_over = ciclo ja reiniciado, nada devolvido; counter_already_zero = contador ja era 0.';

-- Varredura do reaper para retryable_error ocioso (AC4).
CREATE INDEX IF NOT EXISTS laudo_ia_claims_open_retryable_idx
  ON private.laudo_ia_claims (updated_at, id)
  WHERE state = 'retryable_error' AND quota_state = 'reserved';

-- ---------------------------------------------------------------------------
-- 3. Evento de falha isolada do reaper (AC4). Sem PII: so SQLSTATE.
-- ---------------------------------------------------------------------------
ALTER TABLE private.laudo_ia_claim_events
  ADD COLUMN IF NOT EXISTS failure_sqlstate text;

ALTER TABLE private.laudo_ia_claim_events
  DROP CONSTRAINT IF EXISTS laudo_ia_claim_events_failure_sqlstate_check;

ALTER TABLE private.laudo_ia_claim_events
  ADD CONSTRAINT laudo_ia_claim_events_failure_sqlstate_check
  CHECK (failure_sqlstate IS NULL OR failure_sqlstate ~ '^[0-9A-Z]{5}$');

ALTER TABLE private.laudo_ia_claim_events
  DROP CONSTRAINT IF EXISTS laudo_ia_claim_events_event_code_check;

ALTER TABLE private.laudo_ia_claim_events
  ADD CONSTRAINT laudo_ia_claim_events_event_code_check
  CHECK (event_code IN (
    'claimed',
    'reclaimed',
    'finalized',
    'retryable_error',
    'refunded',
    'attempts_exhausted',
    'recovery_failed'
  ));

-- ---------------------------------------------------------------------------
-- 4. Perfil novo nasce com fim de ciclo definido (AC6). Mesmo ciclo de 30 dias
--    aplicado por claim_laudo_ia no reset.
-- ---------------------------------------------------------------------------
ALTER TABLE public.profiles
  ALTER COLUMN ai_quota_reset_date SET DEFAULT (pg_catalog.now() + interval '30 days');

COMMENT ON COLUMN public.profiles.ai_quota_reset_date IS
  'Fim do ciclo de cota de IA (30 dias). Ao ser alcancado, a proxima reserva zera ai_quota_used e abre novo ciclo de 30 dias. ITER-002: nasce preenchido.';

-- ---------------------------------------------------------------------------
-- 5. Idempotencia das gravacoes transacionais (AC12). Sem payload clinico:
--    so o hash SHA-256 do pedido.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS private.lab_result_submissions (
  id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE RESTRICT,
  actor_user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  operation text NOT NULL
    CHECK (operation IN ('results_local', 'manual_entry')),
  idempotency_key uuid NOT NULL,
  laudo_id uuid NOT NULL,
  request_sha256 text NOT NULL
    CHECK (request_sha256 ~ '^[0-9a-f]{64}$'),
  created_at timestamptz NOT NULL DEFAULT pg_catalog.clock_timestamp(),
  CONSTRAINT lab_result_submissions_idempotency_uniq
    UNIQUE (clinic_id, actor_user_id, operation, idempotency_key),
  CONSTRAINT lab_result_submissions_laudo_same_clinic_fk
    FOREIGN KEY (clinic_id, laudo_id)
    REFERENCES public.laudos_pdf(clinic_id, id)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS lab_result_submissions_clinic_laudo_idx
  ON private.lab_result_submissions (clinic_id, laudo_id);

CREATE INDEX IF NOT EXISTS lab_result_submissions_actor_idx
  ON private.lab_result_submissions (actor_user_id);

ALTER TABLE private.lab_result_submissions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE private.lab_result_submissions
  FROM PUBLIC, anon, authenticated, service_role;

COMMENT ON TABLE private.lab_result_submissions IS
  'ITER-002 (AC12): registro de idempotencia de results-local e lancamento manual. Acesso so pelas RPCs SECURITY DEFINER.';

COMMIT;
