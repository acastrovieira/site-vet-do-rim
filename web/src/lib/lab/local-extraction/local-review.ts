import type {
  LocalExtractedItem,
  LocalExtractionDraft,
  LocalInputKind,
} from './types.ts'

/**
 * Decisões puras da tela de revisão local (PDF e foto), usadas por
 * `LocalExtractionReview` e `LaudoUploader` e executadas nos testes.
 */

export type LocalReviewInput = 'pdf' | LocalInputKind

export interface LocalReviewPresentation {
  /** Rótulo da origem no cabeçalho da revisão. */
  sourceLabel: string
  /**
   * Texto da caixa de conferência obrigatória (AC7) no fluxo de foto. `null`
   * no PDF, que mantém o texto original do componente.
   */
  confirmationText: string | null
  /** Aviso fixo exibido acima dos valores; `null` no PDF. */
  fixedWarning: string | null
  /** AC12 (D2): a tela só oferece "Analisar com IA" para PDF. É UX, não controle de acesso. */
  offerAiAnalysis: boolean
}

export const PHOTO_READING_WARNING = 'A leitura de foto pode trocar dígitos ou perder vírgulas. Confira cada número com a foto antes de salvar.'
export const PHOTO_AI_UNAVAILABLE_TEXT = 'A leitura de foto é gratuita e feita neste aparelho. A análise por IA não está disponível para laudos enviados como foto.'

export function localReviewPresentation(
  input: LocalReviewInput,
  source: LocalExtractionDraft['source'],
): LocalReviewPresentation {
  if (input === 'photo') {
    return {
      sourceLabel: 'Leitura de foto (OCR local)',
      confirmationText: 'Conferi os parâmetros selecionados, os números, as unidades e as faixas comparando com a foto.',
      fixedWarning: PHOTO_READING_WARNING,
      offerAiAnalysis: false,
    }
  }
  return {
    sourceLabel: source === 'ocr' ? 'OCR local' : 'texto do PDF',
    confirmationText: null,
    fixedWarning: null,
    offerAiAnalysis: true,
  }
}

export interface LocalReviewSaveState {
  disabled: boolean
  saving: boolean
  laudoId: string | null
  confirmed: boolean
  selectedCount: number
  duplicateSelected: boolean
}

/** AC7: o salvar só habilita com laudo enviado, conferência marcada e seleção válida. */
export function canSaveLocalReview(state: LocalReviewSaveState) {
  return !state.disabled
    && !state.saving
    && Boolean(state.laudoId)
    && state.confirmed
    && state.selectedCount > 0
    && !state.duplicateSelected
}

/** Itens que vão ao servidor: selecionados e com valor numérico. */
export function selectedReviewItems(draft: LocalExtractionDraft | null) {
  return draft?.items.filter((item) => item.selected && item.value !== null) ?? []
}

/**
 * Corpo do POST de `results-local`. `inputKind: 'photo'` só é enviado no
 * fluxo de foto (AC8); no PDF a chave não existe.
 */
export function buildLocalReviewBody(
  draft: LocalExtractionDraft,
  items: readonly LocalExtractedItem[],
  input: LocalReviewInput,
  idempotencyKey: string,
) {
  return {
    idempotencyKey,
    items: items.map((item) => ({
      key: item.key,
      value: item.value,
      valueText: item.valueText,
      unit: item.unit,
      referenceMin: item.referenceMin,
      referenceMax: item.referenceMax,
      referenceText: item.referenceText,
      page: item.page,
    })),
    laboratory: draft.metadata.laboratory,
    collectionDate: draft.metadata.collectionDate,
    resultDate: draft.metadata.resultDate,
    source: draft.source,
    ...(input === 'photo' ? { inputKind: 'photo' as const } : {}),
  }
}

/** Reserva quando a resposta do salvamento não traz `error` (sem JSON, `ok` falso sem texto, sem `data`). */
export const LOCAL_SAVE_FALLBACK_MESSAGE = 'Não foi possível salvar os valores revisados.'

/**
 * REL-FIX-019 (D3): texto fixo quando o salvamento não foi confirmado por uma
 * resposta do servidor (queda de conexão ou outro motivo inesperado). Não diz
 * "nada foi salvo": a gravação pode ter ocorrido e a resposta ter se perdido;
 * o reenvio usa a mesma chave de idempotência e não duplica.
 */
export const LOCAL_SAVE_UNCONFIRMED_MESSAGE = 'Não foi possível confirmar o salvamento. Os valores continuam na tela. Verifique a conexão e salve de novo: o mesmo envio não será duplicado.'

/** Erro controlado: a resposta do servidor chegou e não confirmou o salvamento. */
export class LocalSaveResponseError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'LocalSaveResponseError'
  }
}

/**
 * Mensagem do erro controlado a partir do corpo da resposta (ou `null` sem JSON).
 * REL-FIX-023 (D4): `error` só é mostrado se for texto com conteúdo (devolvido
 * como veio, sem aparar); vazio, só espaços ou não string usam a reserva.
 */
export function localSaveResponseMessage(body: { ok?: boolean; error?: string } | null) {
  const error: unknown = body?.error
  return typeof error === 'string' && error.trim() !== '' ? error : LOCAL_SAVE_FALLBACK_MESSAGE
}

/**
 * Texto seguro para a tela, no padrão de `photoErrorMessage`: a distinção é só
 * por `instanceof LocalSaveResponseError`. Qualquer outro motivo (inclusive o
 * erro do navegador quando o envio não chega ao servidor) vira o texto fixo;
 * o texto cru nunca é repassado.
 */
export function localSaveFailureMessage(reason: unknown) {
  if (reason instanceof LocalSaveResponseError) return reason.message
  return LOCAL_SAVE_UNCONFIRMED_MESSAGE
}
