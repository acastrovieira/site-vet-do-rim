'use client'

import { useEffect } from 'react'
import type { RefObject } from 'react'
import { firstInvalid } from '@/lib/form-field-a11y'

/**
 * Foco no primeiro campo inválido (ITER-005, AC9; especificação 2.3).
 *
 * Depois da renderização que marca os campos com `aria-invalid="true"`, move o
 * foco para o primeiro deles na ordem do DOM. Dispara a cada nova tentativa de
 * envio (`attempt` incrementado pelo formulário); 0 = nenhuma tentativa ainda.
 * Abre `<details>` fechados que contenham o campo. Sem `setTimeout` fixo.
 */
export function useFocusFirstInvalid(containerRef: RefObject<HTMLElement | null>, attempt: number) {
  useEffect(() => {
    if (attempt === 0) return
    const root = containerRef.current
    if (!root) return
    const target = firstInvalid(root.querySelectorAll<HTMLElement>('[aria-invalid]'))
    if (!target) return
    for (let details = target.closest('details'); details; details = details.parentElement?.closest('details') ?? null) {
      if (!details.open) details.open = true
    }
    target.focus()
  }, [attempt, containerRef])
}
