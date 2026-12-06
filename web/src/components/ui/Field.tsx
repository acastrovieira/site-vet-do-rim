import { useId, type ReactNode } from 'react'
import { AlertCircle } from 'lucide-react'

import {
  type FieldControlProps,
  type FieldRequirement,
  type FieldTone,
  classesForTone,
  describedBy,
  fieldControlProps,
  fieldIds,
  hasFieldError,
  requirementText,
} from '@/lib/forms/field-a11y'

// ITER-005 AC7 e AC8: componente único de campo de formulário (substitui os `Field`/
// `InputField` locais das calculadoras montadas e da planilha gratuita, na Onda 2b).
// Especificação: docs/ux/especificacao-contraste-e-field.md §6.
// CSP: só classes literais; nenhum atributo style nem elemento style/script inline.
// Foco no primeiro inválido e resumo em região viva: `useFormErrorFeedback`
// (src/hooks/useFormErrorFeedback.ts) + `FormErrorSummary` (abaixo).

export type { FieldControlProps, FieldRequirement, FieldTone }

/**
 * Classes do controle: borda 4,76:1 (claro) / 3,65:1 (escuro), foco e erro visíveis nos dois temas.
 * Anel em `:focus-within` (não `:focus-visible`): no Chromium, quando o Tab chega ao botão do
 * calendário dentro de `input type="date"` (parte interna do navegador), o campo deixa de casar
 * `:focus` e `:focus-visible` e o anel sumia, sem outro indicador (AC23, K3). Para campos de texto,
 * `select`, `textarea` e botão os seletores são equivalentes ao foco do próprio controle.
 */
export const fieldControlClass =
  'w-full rounded-xl border border-slate-500 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 ' +
  'transition-colors dark:border-white/40 dark:bg-white/5 dark:text-white ' +
  'focus-within:outline-none focus-within:ring-2 focus-within:ring-brand-500 focus-within:ring-offset-2 ' +
  'dark:focus-within:ring-gold-400 dark:focus-within:ring-offset-[#0F2244] ' +
  'aria-invalid:border-red-600 dark:aria-invalid:border-red-400 ' +
  'disabled:cursor-not-allowed disabled:bg-slate-100 dark:disabled:bg-white/5'

const labelClass = 'mb-1.5 block text-sm font-semibold text-slate-700 dark:text-science-200'
const requirementClass = 'font-normal text-slate-500 dark:text-science-300'
const hintClass = 'mt-1 text-xs text-slate-500 dark:text-science-400'
const errorClass = 'mt-1 flex items-start gap-1 text-xs font-medium text-red-700 dark:text-red-300'

/** Dados extras para controles que não são `input` (ex.: botão de menu usa `aria-labelledby`). */
export type FieldRenderMeta = {
  labelId: string
  hintId: string
  errorId: string
  invalid: boolean
}

export interface FieldProps {
  /** Texto do rótulo, sem asterisco (a exigência vem de `requirement`). */
  label: string
  /** Id estável do controle; sem ele, `useId()`. */
  id?: string
  /** Repassado ao controle (FormData). */
  name?: string
  /** Dica, unidade ou faixa; ligada por `aria-describedby` antes do erro. */
  hint?: ReactNode
  /** Presença (texto não vazio) = inválido. */
  error?: string | null
  requirement?: FieldRequirement
  disabled?: boolean
  /** Classe do contêiner. */
  className?: string
  /** `light` para contêiner que continua claro no tema escuro (ilha clara). Padrão: `adaptive`. */
  tone?: FieldTone
  children: (control: FieldControlProps, meta: FieldRenderMeta) => ReactNode
}

function RequirementMark({ requirement, tone }: { requirement?: FieldRequirement; tone?: FieldTone }) {
  const text = requirementText(requirement)
  if (!text) return null
  return <span className={classesForTone(requirementClass, tone)}> {text}</span>
}

function FieldHint({ id, hint, tone }: { id: string; hint: ReactNode; tone?: FieldTone }) {
  const className = classesForTone(hintClass, tone)
  return typeof hint === 'string' ? (
    <p id={id} className={className}>{hint}</p>
  ) : (
    <div id={id} className={className}>{hint}</div>
  )
}

/** Mensagem de erro do campo. Não é região viva: é lida pelo foco, via `aria-describedby`. */
function FieldError({ id, error, tone }: { id: string; error: string; tone?: FieldTone }) {
  return (
    <p id={id} className={classesForTone(errorClass, tone)}>
      <AlertCircle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden />
      <span>
        <span className="sr-only">Erro: </span>
        {error}
      </span>
    </p>
  )
}

/**
 * Campo com rótulo (`label for`), dica e erro associados.
 *
 * ```tsx
 * <Field id="creatinina" name="creatinina" label="Creatinina sérica (mg/dL)" requirement="required"
 *        hint="IRIS 2026: cão < 1,4 · gato < 1,6 no estágio 1" error={errors.creatinina}>
 *   {(control) => <input {...control} type="text" inputMode="decimal" />}
 * </Field>
 * ```
 *
 * Campo numérico clínico é `type="text"` com `inputMode="decimal"` (CLIN-007: `type="number"`
 * descartava a vírgula); o valor é lido por `readDecimalInput` (`src/lib/forms/decimal-input.ts`).
 */
export function Field({ label, id, name, hint, error, requirement, disabled, className, tone, children }: FieldProps) {
  const generatedId = useId()
  const fieldId = id ?? `campo-${generatedId}`
  const ids = fieldIds(fieldId)
  const hasHint = hint !== undefined && hint !== null && hint !== false && hint !== ''
  const invalid = hasFieldError(error)
  const control = fieldControlProps({
    id: fieldId,
    name,
    hasHint,
    error,
    requirement,
    disabled,
    className: classesForTone(fieldControlClass, tone),
  })

  return (
    <div className={className}>
      <label id={ids.labelId} htmlFor={fieldId} className={classesForTone(labelClass, tone)}>
        {label}
        <RequirementMark requirement={requirement} tone={tone} />
      </label>
      {children(control, { ...ids, invalid })}
      {hasHint && <FieldHint id={ids.hintId} hint={hint} tone={tone} />}
      {invalid && <FieldError id={ids.errorId} error={error} tone={tone} />}
    </div>
  )
}

export interface FieldGroupProps {
  /** Texto da legenda do grupo (botões `aria-pressed`, checkboxes ou radios). */
  legend: string
  id?: string
  hint?: ReactNode
  error?: string | null
  requirement?: FieldRequirement
  disabled?: boolean
  className?: string
  /** `light` para contêiner que continua claro no tema escuro (ilha clara). Padrão: `adaptive`. */
  tone?: FieldTone
  children: ReactNode
}

/**
 * Grupo de controles. Sem `aria-invalid` (o ARIA 1.2 não o admite em `group` nem em
 * `button`): o erro chega pela descrição do `fieldset` e o foco no primeiro inválido o
 * alcança por `[data-field-invalid]`.
 */
export function FieldGroup({ legend, id, hint, error, requirement, disabled, className, tone, children }: FieldGroupProps) {
  const generatedId = useId()
  const groupId = id ?? `grupo-${generatedId}`
  const ids = fieldIds(groupId)
  const hasHint = hint !== undefined && hint !== null && hint !== false && hint !== ''
  const invalid = hasFieldError(error)

  return (
    <fieldset
      id={groupId}
      className={className}
      disabled={disabled}
      aria-describedby={describedBy(hasHint ? ids.hintId : null, invalid ? ids.errorId : null)}
      data-field-invalid={invalid ? '' : undefined}
    >
      <legend id={ids.labelId} className={classesForTone(labelClass, tone)}>
        {legend}
        <RequirementMark requirement={requirement} tone={tone} />
      </legend>
      {children}
      {hasHint && <FieldHint id={ids.hintId} hint={hint} tone={tone} />}
      {invalid && <FieldError id={ids.errorId} error={error} tone={tone} />}
    </fieldset>
  )
}

export interface FormErrorSummaryProps {
  /** Texto de `errorSummaryText` (via `useFormErrorFeedback().summary`); vazio = sem caixa. */
  text: string
  id?: string
  className?: string
  /** `light` para contêiner que continua claro no tema escuro (ilha clara). Padrão: `adaptive`. */
  tone?: FieldTone
}

/**
 * Resumo dos erros em região viva `polite`, montado desde o primeiro render (vazio e sem
 * caixa visual até haver erro). Colocar no topo do formulário.
 */
export function FormErrorSummary({ text, id, className, tone }: FormErrorSummaryProps) {
  const box = text
    ? classesForTone('mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300', tone)
    : ''
  return (
    <div id={id} role="status" aria-live="polite" aria-atomic="true" className={[box, className].filter(Boolean).join(' ') || undefined}>
      {text ? (
        <>
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>{text}</span>
        </>
      ) : null}
    </div>
  )
}
