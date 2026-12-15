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

/**
 * Texto aprovado pelo `@ux-design-expert` (REL-FIX-108, B-30), o mesmo nos três campos de
 * creatinina (IRIS; IRA atual e anterior). Sem número nem conversão, de propósito.
 */
export const CREATININE_UNIT_MESSAGE =
  'Esse valor pode estar em µmol/L. Confira a unidade no laudo e informe o valor em mg/dL.'

export type CreatinineInput = DecimalInput | { kind: 'thousands' }

// Decisão do dono (2026-12-15, B-30): "recusar creatinina com três dígitos depois do ponto e
// pedir o valor em mg/dL". "1.200" de um laudo em µmol/L seria lido como 1,2 mg/dL. Leitura
// literal: só ponto (a vírgula segue decimal) e exatamente três dígitos, qualquer que seja a
// parte inteira (inclusive zero ou nenhuma).
const THREE_DIGITS_AFTER_DOT = /^\d*\.\d{3}$/

/**
 * Leitor dos campos de creatinina: `thousands` quando o texto (sem espaços das pontas, como
 * em `readDecimalInput`) é dígitos, um ponto e três dígitos; senão, o mesmo que
 * `readDecimalInput`. Os outros campos continuam lendo "1.500" como 1,5.
 */
export function readCreatinineInput(raw: string | null | undefined): CreatinineInput {
  if (THREE_DIGITS_AFTER_DOT.test((raw ?? '').trim())) return { kind: 'thousands' }
  return readDecimalInput(raw)
}
