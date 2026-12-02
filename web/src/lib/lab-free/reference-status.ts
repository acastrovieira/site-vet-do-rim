import type { LabParameter } from './types'
import { parseLocalNumber } from '../lab/local-extraction/number-parser.ts'
import { ambiguousNumberMessage } from '../lab/manual-entry-input.ts'

export type LabReferenceStatus = 'unavailable' | 'normal' | 'abnormal'

const NUMERIC_SHAPE = /^[+-]?\d[\d.,]*$/

/**
 * Lê um número completo digitado na planilha gratuita, sem aceitar valor
 * parcial como "1.2 mg". Usa o parser numérico único do produto
 * (`parseLocalNumber`) com a regra de digitação: vírgula é decimal; ponto
 * único seguido de 3 dígitos ("12.500") é ambíguo e devolve null, nunca 12,5.
 */
export function parseLabNumber(raw: string | undefined): number | null {
  if (!raw) return null
  const text = compactNumberText(raw)
  if (!NUMERIC_SHAPE.test(text)) return null
  const parsed = parseLocalNumber(text, { decimalComma: true })
  return parsed.ambiguous ? null : parsed.value
}

/** Remove espaços e completa o zero de '.5' e ',5'. */
function compactNumberText(raw: string) {
  return raw.trim().replace(/\s+/g, '').replace(/^([+-]?)([.,]\d)/, '$10$2')
}

function isAmbiguousNumber(raw: string | undefined) {
  if (!raw) return false
  const text = compactNumberText(raw)
  return NUMERIC_SHAPE.test(text) && parseLabNumber(text) === null
}

/**
 * Mensagem para o primeiro número ambíguo de um exame, ou null. Texto
 * qualitativo ("Negativo") não é número e não é bloqueado.
 */
export function findAmbiguousLabInput(parameters: readonly LabParameter[]): string | null {
  for (const parameter of parameters) {
    const name = parameter.name.trim() || 'parâmetro sem nome'
    const candidates: Array<[string, string | undefined]> = [
      [name, parameter.value],
      [`a referência mínima de ${name}`, parameter.refMin],
      [`a referência máxima de ${name}`, parameter.refMax],
    ]
    for (const [what, raw] of candidates) {
      if (!isAmbiguousNumber(raw)) continue
      return ambiguousNumberMessage(what, raw ?? '')
    }
  }
  return null
}

export type AmbiguousLabInputTarget = {
  /** Posição do parâmetro na lista recebida. */
  index: number
  field: 'value' | 'refMin' | 'refMax'
}

/**
 * Onde está o número ambíguo que `findAmbiguousLabInput` acusa (mesma ordem de busca),
 * para ligar a mensagem ao campo certo (ITER-005 AC8: `aria-invalid` e foco). null se não há.
 */
export function findAmbiguousLabInputTarget(parameters: readonly LabParameter[]): AmbiguousLabInputTarget | null {
  const fields = ['value', 'refMin', 'refMax'] as const
  for (const [index, parameter] of parameters.entries()) {
    for (const field of fields) {
      if (isAmbiguousNumber(parameter[field])) return { index, field }
    }
  }
  return null
}

export function getLabReferenceStatus(parameter: LabParameter): LabReferenceStatus {
  const value = parseLabNumber(parameter.value)
  const minimum = parseLabNumber(parameter.refMin)
  const maximum = parseLabNumber(parameter.refMax)

  if (value === null || minimum === null || maximum === null || minimum > maximum) {
    return 'unavailable'
  }

  return value < minimum || value > maximum ? 'abnormal' : 'normal'
}
