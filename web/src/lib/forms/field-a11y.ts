// ITER-005 AC7 e AC8: regras puras de acessibilidade do componente `Field`
// (`src/components/ui/Field.tsx`) e do foco no primeiro erro com resumo em região viva
// (`src/hooks/useFormErrorFeedback.ts`). Sem React e sem DOM: testado em
// tests/unit/iter005-field-a11y.test.ts. Especificação: docs/ux/especificacao-contraste-e-field.md §6.

export type FieldRequirement = 'required' | 'optional'

/**
 * Superfície em que o campo é desenhado. `adaptive` (padrão) segue o tema; `light` é para
 * contêineres que continuam claros no tema escuro (ilhas claras, ex.: `IRACalculator`
 * dentro de `.ilha-clara`), onde as variantes `dark:` dariam texto claro sobre fundo branco.
 */
export type FieldTone = 'adaptive' | 'light'

/**
 * Tira as utilidades com variante `dark:` de uma lista de classes (tom `light`). Só remove
 * classes: todas as que sobram já estão escritas literalmente no código-fonte (o Tailwind
 * continua a enxergá-las).
 */
export function withoutDarkVariants(className: string): string {
  return className
    .split(/\s+/)
    .filter((token) => token !== '' && !token.startsWith('dark:'))
    .join(' ')
}

/** Classes conforme o tom: `adaptive` devolve como está; `light` sem as variantes `dark:`. */
export function classesForTone(className: string, tone: FieldTone | undefined): string {
  return tone === 'light' ? withoutDarkVariants(className) : className
}

/** Props que o `Field` entrega ao controle (input, select, textarea ou botão). */
export type FieldControlProps = {
  id: string
  name?: string
  /** "<id>-dica <id>-erro", só os que existem, nessa ordem. */
  'aria-describedby'?: string
  /** Só quando há erro; ausente (nunca "false") sem erro. */
  'aria-invalid'?: true
  required?: true
  disabled?: true
  className: string
}

export type FieldIds = { labelId: string; hintId: string; errorId: string }

/** Ids estáveis do rótulo, da dica e do erro, derivados do id do campo. */
export function fieldIds(id: string): FieldIds {
  if (id.trim() === '') throw new Error('id do campo vazio')
  return { labelId: `${id}-rotulo`, hintId: `${id}-dica`, errorId: `${id}-erro` }
}

/** `aria-describedby` na ordem dica -> erro; `undefined` quando não há nenhum. */
export function describedBy(hintId?: string | null, errorId?: string | null): string | undefined {
  const ids = [hintId, errorId].filter((value): value is string => typeof value === 'string' && value !== '')
  return ids.length > 0 ? ids.join(' ') : undefined
}

/** Erro presente = mensagem não vazia. */
export function hasFieldError(error: string | null | undefined): error is string {
  return typeof error === 'string' && error.trim() !== ''
}

/** Marca de exigência em texto, dentro do rótulo (entra no nome acessível). */
export function requirementText(requirement: FieldRequirement | undefined): string | null {
  if (requirement === 'required') return '(obrigatório)'
  if (requirement === 'optional') return '(opcional)'
  return null
}

export type FieldControlInput = {
  id: string
  name?: string
  hasHint: boolean
  error?: string | null
  requirement?: FieldRequirement
  disabled?: boolean
  className: string
}

/** Monta as props do controle: associação ARIA e estado, sem atributos "falsos". */
export function fieldControlProps(input: FieldControlInput): FieldControlProps {
  const { hintId, errorId } = fieldIds(input.id)
  const invalid = hasFieldError(input.error)
  const description = describedBy(input.hasHint ? hintId : null, invalid ? errorId : null)
  return {
    id: input.id,
    ...(input.name !== undefined ? { name: input.name } : {}),
    ...(description !== undefined ? { 'aria-describedby': description } : {}),
    ...(invalid ? { 'aria-invalid': true as const } : {}),
    ...(input.requirement === 'required' ? { required: true as const } : {}),
    ...(input.disabled ? { disabled: true as const } : {}),
    className: input.className,
  }
}

/**
 * Texto do resumo em região viva: contagem e nomes dos campos (sem as mensagens, que o
 * leitor de tela já lê no campo focado). Vazio quando não há erro.
 */
export function errorSummaryText(labels: readonly string[]): string {
  const names = labels.map((label) => label.trim()).filter((label) => label !== '')
  if (names.length === 0) return ''
  const count = names.length === 1 ? '1 campo com erro' : `${names.length} campos com erro`
  return `${count}: ${names.join(', ')}.`
}

/** Rótulos dos campos com erro, na ordem dos campos do formulário (ordem do DOM). */
export function orderedErrorLabels(
  fields: readonly { key: string; label: string }[],
  errors: Readonly<Record<string, string | null | undefined>>,
): string[] {
  return fields.filter((field) => hasFieldError(errors[field.key])).map((field) => field.label)
}

/** Remove o erro só do campo alterado; sem erro nele, devolve a mesma referência. */
export function withoutFieldError<K extends string>(
  errors: Readonly<Partial<Record<K, string>>>,
  key: K,
): Partial<Record<K, string>> {
  if (!(key in errors)) return errors
  const next: Partial<Record<K, string>> = { ...errors }
  delete next[key]
  return next
}

/**
 * Controles inválidos: os que têm `aria-invalid="true"` e os controles dentro de um
 * `FieldGroup` inválido (`fieldset[data-field-invalid]`, que não admite `aria-invalid`).
 * `querySelectorAll` devolve em ordem de documento.
 */
export const INVALID_FIELD_SELECTOR = '[aria-invalid="true"], [data-field-invalid] :is(button, input, select, textarea)'

type FocusCandidate = { disabled?: boolean; type?: string; hidden?: boolean }

/** Primeiro candidato focável (ordem recebida = ordem do DOM), pulando hidden e desabilitado. */
export function pickFirstInvalid<T extends FocusCandidate>(candidates: readonly T[]): T | null {
  return candidates.find((node) => node.disabled !== true && node.type !== 'hidden' && node.hidden !== true) ?? null
}
