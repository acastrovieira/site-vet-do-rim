/**
 * @file engine-result.ts
 * Contrato comum dos motores clínicos (`docs/clinical/clinical-engine-revalidation-plan.md`
 * §4; HOMOL-001 AC10). Um motor devolve `ok` (valor + versões + regras revistas) ou `blocked`
 * (motivo + mensagem + campos), nunca as duas coisas: `blocked` não carrega resultado
 * parcial, dose, sugestão numérica nem valor anterior.
 *
 * `engineOk` é fail-closed: se o valor tiver número `NaN`, infinito (overflow, divisão por
 * zero) ou negativo (quando o motor não declara saída negativa legítima), devolve o
 * `blocked` informado pelo motor em vez do valor.
 */

export type ClinicalEngineResult<T> =
  | {
      status: 'ok'
      value: T
      engineVersion: string
      sourceSetVersion: string
      reviewedRuleIds: string[]
    }
  | {
      status: 'blocked'
      reasonCode: string
      userMessage: string
      missingOrInvalidFields: string[]
    }

export type ClinicalEngineOk<T> = Extract<ClinicalEngineResult<T>, { status: 'ok' }>
export type ClinicalEngineBlocked = Extract<ClinicalEngineResult<unknown>, { status: 'blocked' }>

export type BlockedInput = { reasonCode: string; userMessage: string; missingOrInvalidFields?: readonly string[] }
export type OkInput<T> = { value: T; engineVersion: string; sourceSetVersion: string; reviewedRuleIds: readonly string[] }

/** `blocked` novo, só com os campos do contrato (cópia das listas). */
export function engineBlocked(input: BlockedInput): ClinicalEngineBlocked {
  return {
    status: 'blocked',
    reasonCode: input.reasonCode,
    userMessage: input.userMessage,
    missingOrInvalidFields: [...(input.missingOrInvalidFields ?? [])],
  }
}

/** Número finito e estritamente positivo (entrada clínica obrigatória válida). */
export function isPositiveFinite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
}

/**
 * `true` se algum número dentro de `value` (objetos e listas, em profundidade) for não
 * finito ou, sem `allowNegative`, negativo. Texto, booleano e `null` não contam.
 */
export function hasInvalidNumber(value: unknown, allowNegative = false): boolean {
  if (typeof value === 'number') return !Number.isFinite(value) || (!allowNegative && value < 0)
  if (Array.isArray(value)) return value.some((item) => hasInvalidNumber(item, allowNegative))
  if (typeof value === 'object' && value !== null) {
    return Object.values(value).some((item) => hasInvalidNumber(item, allowNegative))
  }
  return false
}

/**
 * `ok` com o valor bruto, ou `onInvalid` (como `blocked`) se o valor tiver número inválido.
 * `allowNegative` só para motor com saída negativa clinicamente legítima e assinada.
 */
export function engineOk<T>(
  input: OkInput<T>,
  onInvalid: BlockedInput,
  options: { allowNegative?: boolean } = {},
): ClinicalEngineResult<T> {
  if (hasInvalidNumber(input.value, options.allowNegative === true)) return engineBlocked(onInvalid)
  return {
    status: 'ok',
    value: input.value,
    engineVersion: input.engineVersion,
    sourceSetVersion: input.sourceSetVersion,
    reviewedRuleIds: [...input.reviewedRuleIds],
  }
}
