'use client'

import { useCallback, useEffect, useState, type RefObject } from 'react'

import { INVALID_FIELD_SELECTOR, errorSummaryText, pickFirstInvalid } from '@/lib/forms/field-a11y'

// ITER-005 AC8: foco no primeiro campo inválido (ordem do DOM) e resumo em região viva.
// Especificação: docs/ux/especificacao-contraste-e-field.md §6.6. Usar com `Field`,
// `FieldGroup` e `FormErrorSummary` (src/components/ui/Field.tsx).
//
// Sequência de um envio com erro (onSubmit síncrono):
//   1. o formulário grava os erros dos campos e chama `reportErrors(rótulos)`;
//   2. render: campos com `aria-invalid` e mensagens; o resumo é esvaziado;
//   3. efeito: foco no primeiro inválido; no quadro seguinte o resumo recebe o texto
//      (esvaziar e repreencher faz um segundo envio com os mesmos erros ser anunciado).
// Sem erros (`reportErrors([])` ou `clearSummary()`), o foco não se move.

/** Foca o primeiro controle inválido dentro do contêiner. Devolve se moveu o foco. */
export function focusFirstInvalid(container: ParentNode | null | undefined): boolean {
  if (!container) return false
  const candidates = Array.from(container.querySelectorAll<HTMLElement & { disabled?: boolean; type?: string }>(INVALID_FIELD_SELECTOR))
  const target = pickFirstInvalid(candidates)
  if (!target) return false
  target.focus()
  return true
}

/**
 * Para quem controla o próprio contador de envios: a cada `submitAttempt` > 0, foca o
 * primeiro inválido depois do commit (se não houver inválido, o foco não se move).
 */
export function useFocusFirstInvalid(formRef: RefObject<HTMLElement | null>, submitAttempt: number) {
  useEffect(() => {
    if (submitAttempt > 0) focusFirstInvalid(formRef.current)
  }, [formRef, submitAttempt])
}

type Snapshot = { attempt: number; labels: readonly string[] }

export function useFormErrorFeedback(formRef: RefObject<HTMLElement | null>) {
  const [snapshot, setSnapshot] = useState<Snapshot>({ attempt: 0, labels: [] })
  const [summary, setSummary] = useState('')

  /** Chamar no `onSubmit`, junto com a gravação dos erros, com os rótulos em ordem do DOM. */
  const reportErrors = useCallback((labels: readonly string[]) => {
    setSummary('')
    setSnapshot((current) => ({ attempt: current.attempt + 1, labels }))
  }, [])

  /** Esvazia o resumo sem anunciar (ex.: envio sem erros, formulário fechado). */
  const clearSummary = useCallback(() => setSummary(''), [])

  useEffect(() => {
    if (snapshot.attempt === 0 || errorSummaryText(snapshot.labels) === '') return
    focusFirstInvalid(formRef.current)
    const frame = requestAnimationFrame(() => setSummary(errorSummaryText(snapshot.labels)))
    return () => cancelAnimationFrame(frame)
  }, [formRef, snapshot])

  return { summary, reportErrors, clearSummary, submitAttempt: snapshot.attempt }
}
