// Harness de caracterização (ITER-004, AC7/AC8; docs/qa/estrategia-de-testes-e-cobertura.md §5.1).
//
// Executa o código ATUAL das calculadoras `.tsx` (que o `--experimental-strip-types`
// não carrega) sem mudar o arquivo em disco: transpila em memória, troca `react`,
// `next/link` e `lucide-react` por stubs e expõe funções de módulo pedidas em
// `?expose=`. Para os cálculos que vivem em handlers de formulário, chama o
// componente uma vez, acha o `<form onSubmit>` na árvore devolvida e o invoca com
// um evento falso e um `FormData` de stub, registrando cada chamada de setter.
import { register } from 'node:module'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

register('./tsx-harness-hooks.mjs', import.meta.url)

const reactStub = (await import('./stubs/react.mjs')) as unknown as {
  renderOnce: (
    component: (props: Record<string, unknown>) => unknown,
    props?: Record<string, unknown>,
    overrides?: Record<number, unknown>,
  ) => { tree: unknown; setterLog: SetterCall[]; stateCount: number }
}

const SRC_DIR = resolve(import.meta.dirname, '../../../../src')

export type SetterCall = { index: number; value: unknown }
export type FieldValue = string | number | null
export type FormFields = Record<string, FieldValue>

/** Importa um `.tsx` de `src/` pelo harness, expondo os nomes de módulo pedidos. */
export async function loadTsxModule(relativeToSrc: string, expose: string[] = []): Promise<Record<string, unknown>> {
  const url = new URL(pathToFileURL(resolve(SRC_DIR, relativeToSrc)).href)
  if (expose.length > 0) url.searchParams.set('expose', expose.join(','))
  return (await import(url.href)) as Record<string, unknown>
}

type JsxNode = { type: unknown; props: Record<string, unknown> }

function isJsxNode(value: unknown): value is JsxNode {
  return typeof value === 'object' && value !== null && 'type' in value && 'props' in value
}

function findElements(node: unknown, type: string, found: JsxNode[] = []): JsxNode[] {
  if (Array.isArray(node)) {
    for (const child of node) findElements(child, type, found)
  } else if (isJsxNode(node)) {
    if (node.type === type) found.push(node)
    findElements(node.props.children, type, found)
  }
  return found
}

/** `FormData` de stub: `get(nome)` devolve a string do campo ou `null` se ausente, como o real. */
class FakeFormData {
  readonly #fields: Map<string, string>
  constructor(target: { fields: FormFields }) {
    this.#fields = new Map()
    for (const [name, value] of Object.entries(target.fields)) {
      if (value !== null) this.#fields.set(name, String(value))
    }
  }
  get(name: string): string | null {
    return this.#fields.get(name) ?? null
  }
}

/**
 * Chama o componente uma vez (estado inicial trocado por `stateOverrides`,
 * índice do `useState` → valor), submete o único `<form>` da árvore com os
 * campos dados e devolve as chamadas de setter feitas pelo handler.
 * Números viram texto com `String(n)`, como o valor de um `<input>`.
 */
export function submitComponentForm(
  component: unknown,
  fields: FormFields,
  stateOverrides: Record<number, unknown> = {},
): SetterCall[] {
  const { tree, setterLog } = reactStub.renderOnce(
    component as (props: Record<string, unknown>) => unknown,
    {},
    stateOverrides,
  )
  const forms = findElements(tree, 'form')
  if (forms.length !== 1) throw new Error(`esperado 1 <form>, achados ${forms.length}`)
  const onSubmit = forms[0].props.onSubmit
  if (typeof onSubmit !== 'function') throw new Error('<form> sem onSubmit')

  const before = setterLog.length
  let prevented = false
  const event = {
    preventDefault: () => {
      prevented = true
    },
    currentTarget: { fields },
  }
  const realFormData = globalThis.FormData
  ;(globalThis as { FormData: unknown }).FormData = FakeFormData
  try {
    const returned = onSubmit(event)
    if (returned instanceof Promise) throw new Error('handler assíncrono não suportado pelo harness')
  } finally {
    ;(globalThis as { FormData: unknown }).FormData = realFormData
  }
  if (!prevented) throw new Error('handler não chamou preventDefault()')
  return setterLog.slice(before)
}
