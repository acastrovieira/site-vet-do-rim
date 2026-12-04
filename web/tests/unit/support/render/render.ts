// Renderização estática de componentes `.tsx` de `src/` com o React real (HOMOL-001, Onda C).
// Hooks em `render-hooks.mjs`. Uso: `await carregarTsx('components/...tsx')` e
// `renderizar(Componente, props)`, que devolve o HTML do primeiro render (servidor).
import { register } from 'node:module'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

import { createElement, type FunctionComponent } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

register('./render-hooks.mjs', import.meta.url)

const SRC_DIR = resolve(import.meta.dirname, '../../../../src')

export async function carregarTsx(relativoASrc: string): Promise<Record<string, unknown>> {
  return (await import(pathToFileURL(resolve(SRC_DIR, relativoASrc)).href)) as Record<string, unknown>
}

export function renderizar(componente: unknown, props: Record<string, unknown> = {}): string {
  return renderToStaticMarkup(createElement(componente as FunctionComponent<Record<string, unknown>>, props))
}
