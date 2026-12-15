// Leitura do formulário da calculadora de IRA (`IRACalculator.tsx`), sem React e sem DOM.
//
// CLIN-009 (QA gate da ITER-005): os campos eram `type="number"` lidos com `parseFloat`; o
// navegador podia descartar a vírgula e "1,5" virava 15. Passam a ser de texto, lidos por
// `readDecimalInput` (vírgula ou ponto como decimal; entrada malformada recusada).
//
// O que NÃO muda: o motor (`aki-grading.ts`) e o que ele recebe para valores válidos.
// Creatinina anterior e intervalo em branco continuam chegando como `NaN`, exatamente o que
// `parseFloat('')` entregava antes; com a seção fechada, os dois continuam `null`.
import { CREATININE_UNIT_MESSAGE, readCreatinineInput, readDecimalInput } from './decimal-input.ts'

export type IraFieldKey = 'creat' | 'prevCreat' | 'hours'
export type IraFieldErrors = Partial<Record<IraFieldKey, string>>

export const IRA_FORM_MESSAGES = {
  creat: 'Informe a creatinina sérica atual',
  /** Mesmas palavras da decisão do dono para a tela de IRIS (2026-12-02). */
  malformed: 'Resultado não é válido',
} as const

export type IraRawForm = {
  creat: string | null
  showPrev: boolean
  prevCreat: string | null
  hours: string | null
}

export type IraFormValues = { creat: number; prevCreat: number | null; hours: number | null }
export type IraParseResult = { errors: IraFieldErrors; values: IraFormValues | null }

type OptionalRead = { value: number; malformed: boolean }

function readOptional(raw: string | null): OptionalRead {
  const read = readDecimalInput(raw)
  if (read.kind === 'empty') return { value: NaN, malformed: false }
  if (read.kind === 'invalid') return { value: NaN, malformed: true }
  return { value: read.value, malformed: false }
}

/**
 * Creatinina anterior (B-30): três dígitos depois do ponto é recusado e pede mg/dL; o resto,
 * igual a `readOptional`, que continua lendo o intervalo em horas sem a regra.
 */
function readPrevCreat(raw: string | null): OptionalRead & { thousands: boolean } {
  if (readCreatinineInput(raw).kind === 'thousands') return { value: NaN, malformed: false, thousands: true }
  return { ...readOptional(raw), thousands: false }
}

export function parseIraForm(raw: IraRawForm): IraParseResult {
  const errors: IraFieldErrors = {}

  const creatRead = readCreatinineInput(raw.creat)
  const creat = creatRead.kind === 'value' ? creatRead.value : NaN
  if (creatRead.kind === 'thousands') errors.creat = CREATININE_UNIT_MESSAGE
  else if (!creat || creat <= 0) errors.creat = IRA_FORM_MESSAGES.creat

  let prevCreat: number | null = null
  let hours: number | null = null
  if (raw.showPrev) {
    const prev = readPrevCreat(raw.prevCreat)
    const interval = readOptional(raw.hours)
    if (prev.thousands) errors.prevCreat = CREATININE_UNIT_MESSAGE
    else if (prev.malformed) errors.prevCreat = IRA_FORM_MESSAGES.malformed
    if (interval.malformed) errors.hours = IRA_FORM_MESSAGES.malformed
    prevCreat = prev.value
    hours = interval.value
  }

  if (Object.keys(errors).length > 0) return { errors, values: null }
  return { errors: {}, values: { creat, prevCreat, hours } }
}
