// Execução de uma página real de `src/app` com React real (REL-FIX-049, D3 opção A).
// Hooks em `pagina-hooks.mjs`. Uso: `definirContexto(ctx)` (o que o stub de
// `requireLabClinicContext` devolve), `await carregarModulo('app/...page.tsx')` e
// `html(await Pagina(props))`. Cada arquivo de teste roda em processo próprio no
// `node --test`, então os stubs registrados aqui não vazam para outros testes.
import { register } from 'node:module'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

register('./pagina-hooks.mjs', import.meta.url)

const SRC_DIR = resolve(import.meta.dirname, '../../../../src')

export async function carregarModulo(relativoASrc: string): Promise<Record<string, unknown>> {
  return (await import(pathToFileURL(resolve(SRC_DIR, relativoASrc)).href)) as Record<string, unknown>
}

export function definirContexto(contexto: unknown): void {
  ;(globalThis as Record<string, unknown>).__paginaLabContext = contexto
}

export function html(elemento: unknown): string {
  return renderToStaticMarkup(elemento as ReactElement)
}
