// Leitura de número digitado em campo clínico de formulário público.
//
// Por que existe (ITER-005, CLIN-007 do QA gate): com `input type="number"`, o Chrome
// descartava a vírgula que o usuário brasileiro digita — "1,5" virava 15 e "0,5" virava 5,
// mudando o estadiamento. Os campos passam a ser `type="text"` com `inputMode="decimal"` e
// a leitura é feita aqui: vírgula ou ponto valem como separador decimal.
//
// Regra, de propósito estreita: só dígitos com no máximo UM separador. Não há separador de
// milhar (nenhum campo clínico daqui chega a mil), então "1.500" é 1,5 e "1.234,5" é
// recusado. Sinal, expoente, letras e espaço no meio são recusados: valor lido pela metade
// é pior do que erro no campo.
export type DecimalInput =
  | { kind: 'empty' }
  | { kind: 'invalid' }
  | { kind: 'value'; value: number }

const DECIMAL = /^(?:\d+(?:[.,]\d*)?|[.,]\d+)$/

export function readDecimalInput(raw: string | null | undefined): DecimalInput {
  const text = (raw ?? '').trim()
  if (text === '') return { kind: 'empty' }
  if (!DECIMAL.test(text)) return { kind: 'invalid' }
  const value = Number(text.replace(',', '.'))
  return Number.isFinite(value) ? { kind: 'value', value } : { kind: 'invalid' }
}

/**
 * Número positivo digitado, com teto opcional (inclusive). Devolve `null` para campo em
 * branco, entrada malformada, zero, negativo ou acima do teto.
 */
export function readPositiveDecimal(raw: string | null | undefined, max: number | undefined): number | null {
  const read = readDecimalInput(raw)
  if (read.kind !== 'value' || read.value <= 0) return null
  if (max !== undefined && read.value > max) return null
  return read.value
}
