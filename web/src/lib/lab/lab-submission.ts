/**
 * ITER-002 (AC12) — gravação transacional e idempotente de resultados
 * laboratoriais (`results-local` e lançamento manual).
 *
 * O cliente gera UMA chave de idempotência por formulário aberto e a reenvia
 * em duplo clique ou nova tentativa; o banco (`save_local_laudo_result`,
 * `create_manual_lab_exam`) devolve o mesmo exame para a mesma chave e recusa
 * a mesma chave com conteúdo diferente (`idempotency_conflict`).
 */

import { ApiValidationError } from '../api-validation.ts'
import { isUuid } from '../identifiers.ts'

export const IDEMPOTENCY_KEY_FIELD = 'idempotencyKey'

/**
 * Separa a chave de idempotência (obrigatória, UUID) do restante do corpo,
 * que segue para o validador estrito já existente de cada rota.
 */
export function takeIdempotencyKey(body: Record<string, unknown>): {
  idempotencyKey: string
  rest: Record<string, unknown>
} {
  const { [IDEMPOTENCY_KEY_FIELD]: key, ...rest } = body
  if (!isUuid(key)) {
    throw new ApiValidationError('Chave de envio inválida. Recarregue a página e tente novamente.')
  }
  return { idempotencyKey: key.toLowerCase(), rest }
}

export interface MappedLabSubmissionError {
  status: 400 | 404 | 409 | 413 | 503
  code:
    | 'VALIDATION'
    | 'NOT_FOUND'
    | 'PET_NOT_FOUND'
    | 'STATE_CONFLICT'
    | 'PATH_MISMATCH'
    | 'IDEMPOTENCY_CONFLICT'
    | 'PAYLOAD_TOO_LARGE'
    | 'SAVE_FAILED'
  error: string
}

/** Traduz os erros controlados das RPCs de gravação em respostas HTTP. */
export function mapLabSubmissionError(message: string | null | undefined): MappedLabSubmissionError {
  switch ((message ?? '').trim()) {
    case 'idempotency_conflict':
      return {
        status: 409,
        code: 'IDEMPOTENCY_CONFLICT',
        error: 'Este formulário já foi salvo com outros valores. Recarregue a página e confira a planilha antes de lançar de novo.',
      }
    case 'laudo_not_found':
      return { status: 404, code: 'NOT_FOUND', error: 'Laudo não encontrado.' }
    case 'pet_not_found':
      return { status: 404, code: 'PET_NOT_FOUND', error: 'Paciente não encontrado.' }
    case 'invalid_laudo_state':
      return { status: 409, code: 'STATE_CONFLICT', error: 'Este laudo não está mais pendente.' }
    case 'path_mismatch':
      return { status: 409, code: 'PATH_MISMATCH', error: 'Caminho do laudo inválido.' }
    case 'result_too_large':
      return { status: 413, code: 'PAYLOAD_TOO_LARGE', error: 'Resultado maior que o permitido.' }
    case 'invalid_result':
    case 'invalid_request':
      return { status: 400, code: 'VALIDATION', error: 'Dados do exame inválidos.' }
    default:
      return { status: 503, code: 'SAVE_FAILED', error: 'Não foi possível salvar o exame agora.' }
  }
}

export interface IdempotentSubmitter {
  /** Chave atual do formulário (a mesma até um envio confirmado). */
  readonly key: string
  /**
   * Envia com a chave atual. Enquanto um envio está em curso, novas chamadas
   * devolvem a MESMA promessa (duplo clique não gera segundo POST). Depois de
   * sucesso a chave é trocada (próximo lançamento é outro exame); depois de
   * falha a chave é mantida, e o reenvio reaproveita a mesma.
   */
  submit<T>(send: (key: string) => Promise<T>, isSuccess: (result: T) => boolean): Promise<T>
  /** Formulário reaberto/limpo: nova chave. Ignorado durante envio. */
  reset(): void
  readonly inFlight: boolean
}

export function createIdempotentSubmitter(
  newKey: () => string = () => crypto.randomUUID(),
): IdempotentSubmitter {
  let key = newKey()
  let pending: Promise<unknown> | null = null

  return {
    get key() {
      return key
    },
    get inFlight() {
      return pending !== null
    },
    submit<T>(send: (key: string) => Promise<T>, isSuccess: (result: T) => boolean): Promise<T> {
      if (pending) return pending as Promise<T>
      const usedKey = key
      const current = (async () => {
        // Adia o envio para depois de `pending` ser atribuído (um `send` que
        // falhe de forma síncrona não pode deixar o formulário travado).
        await Promise.resolve()
        try {
          const result = await send(usedKey)
          if (isSuccess(result) && key === usedKey) key = newKey()
          return result
        } finally {
          pending = null
        }
      })()
      pending = current
      return current
    },
    reset() {
      if (!pending) key = newKey()
    },
  }
}
