'use client'

import { useId } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { AlertCircle } from 'lucide-react'
import {
  errorSummaryTitle,
  fieldControlProps,
  fieldIds,
  summaryItems,
  type FieldControlProps,
  type SummaryItem,
} from '@/lib/form-field-a11y'

export type { FieldControlProps } from '@/lib/form-field-a11y'

/**
 * Campo de formulário acessível único (ITER-005, AC7; especificação, seção 2).
 *
 * Render-prop: o consumidor espalha `control` no `input`/`select`/`textarea`
 * (ou no botão de um seletor próprio). O `Field` liga `<label htmlFor>`, a dica
 * e o erro por `aria-describedby` (erro, depois dica) e marca `aria-invalid`.
 * Obrigatório é indicado em texto ("(obrigatório)") e por `aria-required`;
 * o atributo nativo `required` fica com o consumidor, então nenhuma regra de
 * validação muda. Não lê headers nem cookies e não injeta script inline.
 *
 * Restrição D3: as três calculadoras contidas não importam este componente
 * (guardrail em tests/unit/guardrails/field-unico.test.ts).
 */
export interface FieldProps {
  label: ReactNode
  hint?: ReactNode
  /** Texto da mensagem de erro do campo, igual ao de antes da migração (AC8). */
  error?: string | null
  /**
   * Id de um elemento fora do campo que já contém a mensagem (resumo do
   * formulário ou alerta geral). Marca o controle inválido sem duplicar texto.
   */
  externalErrorId?: string | null
  required?: boolean
  /** Alternativa: rótulo "(opcional)" quando a maioria dos campos é obrigatória. */
  optional?: boolean
  /** Id estável do controle (preserva ids usados em testes). Padrão: useId(). */
  id?: string
  className?: string
  labelClassName?: string
  /** Conteúdo ao lado do rótulo (ex.: unidade do parâmetro). */
  aside?: ReactNode
  children: (control: FieldControlProps) => ReactElement
}

const DEFAULT_LABEL = 'block text-sm font-medium text-slate-700 dark:text-science-200 mb-1.5'

/** Classes de estado do controle (especificação 2.2, item 7; T23 e T24). */
export const FIELD_CONTROL_BORDER = 'border-slate-500 dark:border-white/40'
export const FIELD_CONTROL_BORDER_INVALID = 'border-red-600 dark:border-red-400'

export function Field({
  label,
  hint,
  error,
  externalErrorId,
  required,
  optional,
  id: idProp,
  className,
  labelClassName,
  aside,
  children,
}: FieldProps) {
  const generatedId = useId()
  const id = idProp ?? generatedId
  const ids = fieldIds(id)
  const hasHint = Boolean(hint)
  const hasError = Boolean(error)
  const control = fieldControlProps({ id, hasHint, hasError, required, externalErrorId })

  const labelNode = (
    <label id={ids.labelId} htmlFor={id} className={labelClassName ?? DEFAULT_LABEL}>
      {label}
      {required && <span className="font-normal"> (obrigatório)</span>}
      {!required && optional && <span className="font-normal"> (opcional)</span>}
    </label>
  )

  return (
    <div className={className}>
      {aside ? (
        <div className="flex items-center justify-between gap-2">
          {labelNode}
          {aside}
        </div>
      ) : (
        labelNode
      )}
      {children(control)}
      {hasHint && (
        <p id={ids.hintId} className="mt-1 text-xs text-muted">
          {hint}
        </p>
      )}
      {hasError && (
        <p id={ids.errorId} className="mt-1 flex items-start gap-1 text-xs text-red-700 dark:text-red-300">
          <AlertCircle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden />
          <span>{error}</span>
        </p>
      )}
    </div>
  )
}

/**
 * Resumo de erros do formulário (especificação 2.3). Sempre montado (região
 * `role="alert"` vazia quando não há erro), para o anúncio não depender de
 * montagem. Mostra os itens a partir de `minimum` (padrão: mais de um erro);
 * cada item com `fieldId` vira link para o campo.
 */
export function FormErrorSummary({
  id,
  items,
  minimum = 2,
  className,
}: {
  id: string
  items: readonly SummaryItem[]
  minimum?: number
  className?: string
}) {
  const visible = summaryItems(items, minimum)
  const title = errorSummaryTitle(visible.length)
  return (
    <div id={id} role="alert" className={visible.length ? className : undefined}>
      {visible.length > 0 && (
        <>
          {title && <p className="font-semibold">{title}</p>}
          <ul className={title ? 'mt-1 list-disc space-y-0.5 pl-5' : undefined}>
            {visible.map((item) => (
              <li key={`${item.fieldId ?? ''}${item.message}`}>
                {item.fieldId ? (
                  <a href={`#${item.fieldId}`} className="underline underline-offset-2 hover:no-underline">
                    {item.message}
                  </a>
                ) : (
                  item.message
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

export const FORM_ERROR_SUMMARY_CLASS =
  'rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200'
