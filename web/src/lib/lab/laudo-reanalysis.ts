/**
 * ITER-002.1 (Q-03) — reenvio de laudo para leitura por IA fora da sessão do
 * upload, e tradução honesta das respostas da Edge Function `parse-laudo`.
 *
 * Tudo aqui é puro (ou recebe `fetch` por parâmetro) e é executado em
 * `tests/unit/laudo-reanalysis.test.ts`. A visibilidade da ação é só UX: quem
 * pode acionar a IA é decidido no servidor (Edge Function + claim_laudo_ia).
 */

import type { ClinicMembershipRole, LaudoStatus } from '../../types/database.ts'

/** Os 12 códigos da allowlist de `refund_laudo_ia` (LaudoIaErrorCode). */
export const LAUDO_IA_ERROR_CODES = [
  'provider_timeout',
  'provider_rate_limited',
  'provider_unavailable',
  'provider_rejected',
  'storage_missing',
  'invalid_pdf',
  'invalid_provider_response',
  'invalid_result_schema',
  'result_too_large',
  'worker_crashed',
  'internal_processing_error',
  'attempts_exhausted',
] as const

/** D2, aviso (b): falha recuperável; a reserva PODE ainda existir. */
export const RECOVERABLE_ERRO_IA: readonly string[] = [
  'provider_timeout',
  'provider_rate_limited',
  'provider_unavailable',
  'storage_missing',
  'worker_crashed',
]

/** D2, aviso (a): reenviar consome uma nova análise. */
export const NEW_ANALYSIS_ERRO_IA: readonly string[] = [
  'provider_rejected',
  'invalid_provider_response',
  'invalid_result_schema',
  'result_too_large',
  'attempts_exhausted',
  'internal_processing_error',
  'review_rejected',
  'stale_processing_recovered',
]

export type ReanalysisNotice = 'new_analysis' | 'may_reuse_reservation' | 'neutral'

/**
 * D3 — textos do aviso ANTES do reenvio (AC8). A tela não enxerga o estado da
 * reserva (vive em `private.laudo_ia_claims`), por isso a saída (b) nunca
 * afirma que a reserva existe.
 */
export const REANALYSIS_NOTICE_TEXT: Record<ReanalysisNotice, string> = {
  new_analysis:
    'Esta nova análise consome 1 análise da sua cota mensal. A tentativa anterior não pode ser reaproveitada.',
  may_reuse_reservation:
    'A análise anterior foi interrompida. Se a reserva daquela tentativa ainda estiver aberta, ela será reaproveitada '
    + 'sem nova cobrança; se o sistema já a tiver devolvido, esta análise consome 1 análise da sua cota. '
    + 'O resultado da cobrança é informado depois da resposta.',
  neutral:
    'Esta análise pode consumir 1 análise da sua cota mensal. O resultado da cobrança é informado depois da resposta.',
}

/** AC8: aviso de cota derivado só do `erro_ia` do laudo. */
export function reanalysisNotice(erroIa: string | null | undefined): ReanalysisNotice {
  if (typeof erroIa !== 'string') return 'neutral'
  if (RECOVERABLE_ERRO_IA.includes(erroIa)) return 'may_reuse_reservation'
  if (NEW_ANALYSIS_ERRO_IA.includes(erroIa)) return 'new_analysis'
  return 'neutral'
}

export interface ReanalysisEligibilityInput {
  status: LaudoStatus | string
  erroIa: string | null
  vetId: string | null
  createdBy: string | null
  userId: string
  membershipRole: ClinicMembershipRole | null
}

export type ReanalysisEligibility =
  | { available: false }
  | { available: true; notice: ReanalysisNotice }

/**
 * AC5/AC7(d) — a lista oferece "Analisar com IA novamente" só para laudo em
 * `erro` cujo `erro_ia` está na D2 (todos os conhecidos menos `invalid_pdf`;
 * nulo e desconhecido não) e só para quem o claim aceitaria: autor por
 * `vet_id`/`created_by` ou `clinic_admin` da clínica ativa. `pendente` fica
 * de fora (D5).
 */
export function reanalysisEligibility(input: ReanalysisEligibilityInput): ReanalysisEligibility {
  if (input.status !== 'erro') return { available: false }
  const erroIa = input.erroIa
  if (typeof erroIa !== 'string') return { available: false }
  if (!RECOVERABLE_ERRO_IA.includes(erroIa) && !NEW_ANALYSIS_ERRO_IA.includes(erroIa)) return { available: false }

  const isAuthor = (input.vetId !== null && input.vetId === input.userId)
    || (input.createdBy !== null && input.createdBy === input.userId)
  if (!isAuthor && input.membershipRole !== 'clinic_admin') return { available: false }

  return { available: true, notice: reanalysisNotice(erroIa) }
}

// ── Tradução da resposta da Edge Function (AC6, AC9) ───────────────────

/** Mesma frase da Edge (`LAUDO_NOT_FOUND_MESSAGE`); conferida em teste. */
export const EDGE_LAUDO_NOT_FOUND_MESSAGE = 'Laudo não encontrado. Tente fazer o upload novamente.'

export type QuotaOutcome = 'kept' | 'returned' | 'unconfirmed'

export type ParseLaudoScreenOutcome =
  | { kind: 'review'; data: unknown; message: string; countsAnalysis: true; canRetry: false }
  | {
    kind:
      | 'processing'
      | 'awaiting_review'
      | 'already_completed'
      | 'attempts_exhausted'
      | 'terminal'
      | 'not_found'
      | 'quota_exhausted'
      | 'failure'
      | 'unknown_outcome'
      | 'session_expired'
    message: string
    countsAnalysis: false
    canRetry: boolean
    quota?: QuotaOutcome
  }

/**
 * AC8 — aviso de cota para a PRÓXIMA tentativa, depois de uma falha cuja
 * situação de cota o servidor informou. Substitui o aviso derivado do
 * `erro_ia` antigo do laudo, que deixa de valer assim que há uma resposta
 * nova (QA gate ITER-002.1, Q-01).
 */
export function reanalysisNoticeAfterFailure(quota: QuotaOutcome | undefined): ReanalysisNotice {
  if (quota === 'kept') return 'may_reuse_reservation'
  if (quota === 'returned') return 'new_analysis'
  return 'neutral'
}

/** D3 — textos DEPOIS da resposta: só afirmam o que o servidor confirmou. */
export const OUTCOME_TEXT = {
  review: 'A IA leu o laudo. Revise os valores e informe as unidades antes de incluí-los na evolução.',
  processing: 'Este laudo já está em processamento. Aguarde alguns minutos e confira a lista de laudos.',
  awaitingReview: 'A IA já leu este laudo. Revise os valores antes de incluí-los na evolução.',
  alreadyCompleted: 'Este laudo já foi processado.',
  attemptsExhausted:
    'Este laudo atingiu o limite de tentativas desta reserva e o servidor devolveu a cota. Tente novamente mais tarde ou use a extração gratuita.',
  terminal: 'Esta solicitação de análise foi encerrada. Tente novamente.',
  notFound: 'Não foi possível acessar este laudo. Confira se a clínica ativa é a do paciente.',
  quotaExhausted: 'O limite mensal de análises foi atingido. Aguarde a renovação ou contate o suporte.',
  failureKept: 'A análise não foi concluída. O servidor confirmou que a cota reservada foi mantida; tente novamente.',
  failureReturned: 'A análise não foi concluída. O servidor confirmou que a cota foi devolvida.',
  failureUnconfirmed:
    'A análise não foi concluída. O status da sua cota será reconciliado automaticamente; você pode tentar novamente pela lista de laudos.',
  unknownOutcome:
    'Não foi possível confirmar o resultado da análise. Verifique o status do laudo antes de tentar de novo.',
  sessionExpired: 'Sua sessão expirou. Entre novamente para continuar.',
} as const

/** Código local (não vem da Edge) para sessão ausente antes da chamada. */
export const SESSION_EXPIRED_CODE = 'session_expired'

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function parseQuotaOutcome(value: unknown): QuotaOutcome {
  return value === 'kept' || value === 'returned' ? value : 'unconfirmed'
}

/**
 * AC6/AC9 — traduz a resposta de `parse-laudo` em estado da tela. A
 * contagem de análises só sobe em sucesso (`countsAnalysis`). "Laudo não
 * encontrado" (inclusive recusa por autoria/clínica) vira mensagem genérica
 * sem nova tentativa automática. Falha sem `quotaOutcome` confirmado (Edge
 * anterior a esta story) cai no texto neutro.
 */
export function interpretParseLaudoOutcome(input: {
  outcomeUnknown: boolean
  body: unknown
}): ParseLaudoScreenOutcome {
  if (input.outcomeUnknown) {
    return { kind: 'unknown_outcome', message: OUTCOME_TEXT.unknownOutcome, countsAnalysis: false, canRetry: false }
  }
  const body = isRecord(input.body) ? input.body : {}

  if (body.success === true && body.data !== undefined && body.data !== null) {
    return { kind: 'review', data: body.data, message: OUTCOME_TEXT.review, countsAnalysis: true, canRetry: false }
  }

  const code = typeof body.code === 'string' ? body.code : null
  const error = typeof body.error === 'string' ? body.error : ''

  if (code === SESSION_EXPIRED_CODE) {
    return { kind: 'session_expired', message: OUTCOME_TEXT.sessionExpired, countsAnalysis: false, canRetry: false }
  }
  if (code === 'awaiting_review' || body.reviewRequired === true) {
    return { kind: 'awaiting_review', message: OUTCOME_TEXT.awaitingReview, countsAnalysis: false, canRetry: false }
  }
  if (code === 'processing') {
    return { kind: 'processing', message: OUTCOME_TEXT.processing, countsAnalysis: false, canRetry: false }
  }
  if (code === 'already_completed') {
    return { kind: 'already_completed', message: OUTCOME_TEXT.alreadyCompleted, countsAnalysis: false, canRetry: false }
  }
  if (code === 'attempts_exhausted') {
    return {
      kind: 'attempts_exhausted', message: OUTCOME_TEXT.attemptsExhausted, countsAnalysis: false, canRetry: true, quota: 'returned',
    }
  }
  if (code === 'terminal') {
    return { kind: 'terminal', message: OUTCOME_TEXT.terminal, countsAnalysis: false, canRetry: true }
  }
  if (code === 'quota_exhausted' || error.startsWith('Limite de análises gratuitas atingido')) {
    return { kind: 'quota_exhausted', message: OUTCOME_TEXT.quotaExhausted, countsAnalysis: false, canRetry: false }
  }
  if (!code && error === EDGE_LAUDO_NOT_FOUND_MESSAGE) {
    return { kind: 'not_found', message: OUTCOME_TEXT.notFound, countsAnalysis: false, canRetry: false }
  }

  const quota = parseQuotaOutcome(body.quotaOutcome)
  const message = quota === 'kept'
    ? OUTCOME_TEXT.failureKept
    : quota === 'returned'
      ? OUTCOME_TEXT.failureReturned
      : OUTCOME_TEXT.failureUnconfirmed
  return { kind: 'failure', message, countsAnalysis: false, canRetry: true, quota }
}

// ── Saída segura depois de desfecho desconhecido (AC10) ────────────────

export type LaudoStatusRead =
  | { ok: false }
  | { ok: true; laudo: { status: string; erroIa: string | null } | null }

export type StatusCheckDecision =
  | { kind: 'retry_allowed'; notice: ReanalysisNotice; message: string }
  | { kind: 'review'; message: string }
  | { kind: 'completed'; message: string }
  | { kind: 'still_processing'; message: string }
  | { kind: 'blocked'; message: string }

export const STATUS_CHECK_TEXT = {
  retryAllowed: 'A análise anterior não foi concluída. Você pode tentar novamente.',
  review: 'A IA já leu este laudo. Revise os valores antes de incluí-los na evolução.',
  completed: 'Este laudo já foi processado.',
  stillProcessing: 'O laudo ainda está em processamento. Aguarde alguns minutos e verifique de novo.',
  blocked: 'Não foi possível confirmar o status do laudo. Verifique de novo em instantes ou fale com o suporte.',
} as const

/**
 * AC10 — depois de 504/falha de rede/5xx, a tela consulta o estado real do
 * laudo antes de liberar o reenvio. `processando` continua bloqueado (o
 * worker pode estar vivo); leitura que falhou, laudo não encontrado ou
 * estado desconhecido também. `pendente` significa que nenhum claim chegou a
 * existir: libera, com aviso neutro.
 */
export function decideAfterStatusCheck(read: LaudoStatusRead): StatusCheckDecision {
  if (!read.ok || !read.laudo) return { kind: 'blocked', message: STATUS_CHECK_TEXT.blocked }
  switch (read.laudo.status) {
    case 'erro':
      return { kind: 'retry_allowed', notice: reanalysisNotice(read.laudo.erroIa), message: STATUS_CHECK_TEXT.retryAllowed }
    case 'pendente':
      return { kind: 'retry_allowed', notice: 'neutral', message: STATUS_CHECK_TEXT.retryAllowed }
    case 'aguardando_revisao':
      return { kind: 'review', message: STATUS_CHECK_TEXT.review }
    case 'concluido':
      return { kind: 'completed', message: STATUS_CHECK_TEXT.completed }
    case 'processando':
      return { kind: 'still_processing', message: STATUS_CHECK_TEXT.stillProcessing }
    default:
      return { kind: 'blocked', message: STATUS_CHECK_TEXT.blocked }
  }
}

/**
 * D4 — leitura do estado real pela rota autenticada
 * `GET /api/laudos/:id/status` (RLS do usuário + filtro pela clínica ativa).
 * Qualquer falha vira `{ ok: false }` (mantém bloqueado).
 */
export async function fetchLaudoStatus(
  laudoId: string,
  fetcher: typeof fetch = fetch,
): Promise<LaudoStatusRead> {
  try {
    const response = await fetcher(`/api/laudos/${laudoId}/status`, {
      method: 'GET',
      credentials: 'same-origin',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    })
    if (response.status === 404) return { ok: true, laudo: null }
    if (!response.ok) return { ok: false }
    const body = await response.json().catch(() => null) as unknown
    if (!isRecord(body) || body.ok !== true || !isRecord(body.laudo)) return { ok: false }
    const status = body.laudo.status
    const erroIa = body.laudo.erroIa
    if (typeof status !== 'string') return { ok: false }
    return { ok: true, laudo: { status, erroIa: typeof erroIa === 'string' ? erroIa : null } }
  } catch {
    return { ok: false }
  }
}

/** Snapshot mínimo devolvido pela rota de status (sem PII, sem resultado). */
export function toLaudoStatusSnapshot(
  row: { status?: unknown; erro_ia?: unknown } | null,
): { status: string; erroIa: string | null } | null {
  if (!row || typeof row.status !== 'string') return null
  return { status: row.status, erroIa: typeof row.erro_ia === 'string' ? row.erro_ia : null }
}

// ── Guarda de reentrância (AC10) ────────────────────────────────────────

export interface SingleFlight {
  /** Enquanto uma execução está em voo, devolve a MESMA promessa. */
  run<T>(task: () => Promise<T>): Promise<T>
  readonly busy: boolean
}

export function createSingleFlight(): SingleFlight {
  let pending: Promise<unknown> | null = null
  return {
    get busy() {
      return pending !== null
    },
    run<T>(task: () => Promise<T>): Promise<T> {
      if (pending) return pending as Promise<T>
      const current = (async () => {
        await Promise.resolve()
        try {
          return await task()
        } finally {
          pending = null
        }
      })()
      pending = current
      return current
    },
  }
}
