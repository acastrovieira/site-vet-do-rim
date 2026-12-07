/**
 * REL-FIX-033 (B-73): texto de `error` do servidor que pode ir para a tela.
 * Mesma regra da D4 da REL-FIX-023 (`localSaveResponseMessage`) e da D3 da
 * REL-FIX-027 (`aiReviewResponseMessage`): só texto com conteúdo para o `trim`
 * do JS, devolvido como veio, sem aparar. Vazio, só espaços ou não string viram
 * `undefined`, e quem chama usa a reserva do envio. Caracteres invisíveis não
 * são tratados como vazio (INFO-RF23-01).
 * Módulo puro: sem rede, sem log.
 */
import type { ClientMutationResult } from '../client-mutation.ts'

export function usableServerErrorText(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() !== '' ? value : undefined
}

/**
 * Resultado com `error` sem texto utilizável trocado por `undefined`; o resto
 * fica igual. Não altera o objeto recebido.
 */
export function withUsableServerError(result: ClientMutationResult): ClientMutationResult {
  if (result.error === undefined || usableServerErrorText(result.error) !== undefined) return result
  return { ...result, error: undefined }
}
