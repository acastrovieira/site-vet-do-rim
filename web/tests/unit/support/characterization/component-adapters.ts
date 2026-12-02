// Adaptadores do harness de caracterização (ITER-004, AC7/AC8).
//
// Traduzem as chamadas de setter feitas pelos handlers de formulário das
// calculadoras (`setRes`, `setBlocked`, `setErrors`, `setResult`) para o
// "desfecho" registrado nas fixtures. Qualquer sequência de setters diferente
// das previstas lança erro: o teste falha em vez de aceitar um desfecho novo.
import { isDeepStrictEqual } from 'node:util'

import type { SetterCall } from './harness.ts'

function describe(log: SetterCall[]): string {
  return JSON.stringify(log.map((call) => call.index))
}

/** Fluidoterapia (`handleSubmit`): useState 0 = result, 1 = errors. */
export const FLUIDOTERAPIA_STATE = { result: 0, errors: 1, dehydrationKey: 2, goal: 3, fluidType: 4, bagSize: 5 } as const

export function desfechoFormularioFluidoterapia(log: SetterCall[]): unknown {
  // Erro de validação: só setErrors(errs) com ao menos uma chave.
  if (log.length === 1 && log[0].index === FLUIDOTERAPIA_STATE.errors) {
    return { erros: log[0].value }
  }
  // Sucesso: setErrors({}) e depois setResult(resultado).
  if (
    log.length === 2 &&
    log[0].index === FLUIDOTERAPIA_STATE.errors &&
    isDeepStrictEqual(log[0].value, {}) &&
    log[1].index === FLUIDOTERAPIA_STATE.result
  ) {
    return { resultado: log[1].value }
  }
  throw new Error(`sequência de setters inesperada na fluidoterapia: ${describe(log)}`)
}

/**
 * Potássio, cálcio, fósforo e magnésio: um único useState (`res`).
 * Nenhuma chamada => `null` (guarda do handler); uma chamada => o valor.
 */
export function desfechoSetResUnico(log: SetterCall[]): unknown {
  if (log.length === 0) return null
  if (log.length === 1 && log[0].index === 0) return log[0].value
  throw new Error(`sequência de setters inesperada: ${describe(log)}`)
}

/** Bicarbonato: useState 0 = res, 1 = blocked. */
export function desfechoBicarbonato(log: SetterCall[]): unknown {
  if (log.length === 0) return null
  if (log.length === 2 && log[0].index === 0 && log[0].value === null && log[1].index === 1) {
    return { bloqueado: log[1].value }
  }
  if (log.length === 2 && log[0].index === 1 && log[0].value === null && log[1].index === 0) {
    return { resultado: log[1].value }
  }
  throw new Error(`sequência de setters inesperada no bicarbonato: ${describe(log)}`)
}

/** Desfecho de chamada direta de função: valor devolvido ou erro lançado (nome e mensagem). */
export function capturar(fn: () => unknown): unknown {
  try {
    return { retorna: fn() }
  } catch (error) {
    const err = error as Error
    return { lanca: { name: err.name, message: err.message } }
  }
}
