/**
 * REL-FIX-027 (B-65): mensagens da revisão da leitura por IA quando confirmar ou
 * descartar falha. A resposta do servidor que chegou e não confirmou vira
 * `AiReviewResponseError` com o texto do servidor (ou a reserva da ação); qualquer
 * outro motivo (queda de conexão, exceção depois do sucesso, não-Error) vira um
 * texto fixo. O texto cru de terceiros (navegador, callback) nunca é repassado.
 * Módulo puro: sem import, sem rede, sem log.
 */

export type AiReviewAction = 'confirm' | 'reject'

/** Reservas quando a resposta do servidor não traz `error` utilizável (iguais às de antes). */
export const AI_REVIEW_FALLBACK_MESSAGE: Readonly<Record<AiReviewAction, string>> = {
  confirm: 'Não foi possível confirmar a revisão. Tente novamente.',
  reject: 'Não foi possível descartar a leitura. Tente novamente.',
}

/**
 * Texto fixo quando não houve resposta do servidor que confirmasse (D2). Não diz
 * "nada foi gravado": a gravação pode ter ocorrido e a resposta ter se perdido.
 * Confirmar de novo não registra duas vezes (`already_confirmed` ou
 * `review_conflict`); o descarte não promete nada sobre a repetição.
 */
export const AI_REVIEW_UNCONFIRMED_MESSAGE: Readonly<Record<AiReviewAction, string>> = {
  confirm: 'Não foi possível saber se a revisão foi registrada. Os valores continuam na tela. Verifique a conexão e confirme de novo: a revisão não será registrada duas vezes.',
  reject: 'Não foi possível saber se a leitura foi descartada. Verifique a conexão e rejeite de novo.',
}

/** Erro controlado: a resposta do servidor chegou e não confirmou a ação. */
export class AiReviewResponseError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'AiReviewResponseError'
  }
}

function hasContent(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== ''
}

/**
 * Mensagem do erro controlado a partir do corpo da resposta (ou `null` sem JSON).
 * D3: `error` só é usado se for texto com conteúdo (devolvido como veio, sem
 * aparar); vazio, só espaços ou não string usam a reserva da ação. Caracteres
 * invisíveis não são tratados como vazio (INFO-RF23-01, mesma regra da REL-FIX-023).
 */
export function aiReviewResponseMessage(action: AiReviewAction, body: unknown): string {
  const error = typeof body === 'object' && body !== null
    ? (body as { error?: unknown }).error
    : undefined
  return hasContent(error) ? error : AI_REVIEW_FALLBACK_MESSAGE[action]
}

/**
 * Texto seguro para a tela: só `instanceof AiReviewResponseError` com mensagem
 * com conteúdo devolve a mensagem; qualquer outro motivo recebe o texto fixo da
 * ação, sem nada do erro original.
 */
export function aiReviewFailureMessage(action: AiReviewAction, reason: unknown): string {
  if (reason instanceof AiReviewResponseError) {
    return hasContent(reason.message) ? reason.message : AI_REVIEW_FALLBACK_MESSAGE[action]
  }
  return AI_REVIEW_UNCONFIRMED_MESSAGE[action]
}
