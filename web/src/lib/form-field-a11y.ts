/**
 * Lógica pura do componente `Field` (src/components/ui/Field.tsx) e do foco no
 * primeiro campo inválido (ITER-005, AC7 a AC9; especificação, seção 2).
 * Sem React e sem DOM: testável por `node:test` e contada no piso de `src/lib/**`.
 */

export interface FieldIds {
  controlId: string
  labelId: string
  hintId: string
  errorId: string
}

export interface FieldControlProps {
  id: string
  'aria-invalid'?: true
  /** Ids existentes, na ordem: erro do campo, erro externo (resumo/alerta), dica. */
  'aria-describedby'?: string
  /** Só quando obrigatório. NÃO injeta o atributo nativo `required` (a validação não muda). */
  'aria-required'?: true
}

export interface FieldControlInput {
  id: string
  hasHint: boolean
  hasError: boolean
  required?: boolean
  /** Id de um elemento fora do campo que contém a mensagem (resumo do formulário ou alerta geral). */
  externalErrorId?: string | null
}

export function fieldIds(id: string): FieldIds {
  return { controlId: id, labelId: `${id}-rotulo`, hintId: `${id}-dica`, errorId: `${id}-erro` }
}

export function joinIds(...ids: Array<string | null | undefined | false>): string | undefined {
  const joined = ids.filter(Boolean).join(' ')
  return joined || undefined
}

export function fieldControlProps({ id, hasHint, hasError, required, externalErrorId }: FieldControlInput): FieldControlProps {
  const ids = fieldIds(id)
  const invalid = hasError || Boolean(externalErrorId)
  const props: FieldControlProps = { id }
  if (invalid) props['aria-invalid'] = true
  const describedBy = joinIds(hasError && ids.errorId, externalErrorId, hasHint && ids.hintId)
  if (describedBy) props['aria-describedby'] = describedBy
  if (required) props['aria-required'] = true
  return props
}

interface AttributeReader {
  getAttribute(name: string): string | null
}

/** Primeiro elemento marcado `aria-invalid="true"`, na ordem recebida (use a ordem do DOM). */
export function firstInvalid<T extends AttributeReader>(elements: Iterable<T>): T | null {
  for (const element of elements) {
    if (element.getAttribute('aria-invalid') === 'true') return element
  }
  return null
}

export interface SummaryItem {
  fieldId?: string
  message: string
}

/** Itens do resumo de erros: vazio abaixo do mínimo (padrão da especificação: mais de um erro). */
export function summaryItems(items: readonly SummaryItem[], minimum: number): SummaryItem[] {
  const filled = items.filter((item) => item.message)
  return filled.length >= minimum ? filled : []
}

/** Título do resumo ("Corrija {n} campos:", microtexto novo da especificação 2.3); só com mais de um erro. */
export function errorSummaryTitle(count: number): string | null {
  return count > 1 ? `Corrija ${count} campos:` : null
}
