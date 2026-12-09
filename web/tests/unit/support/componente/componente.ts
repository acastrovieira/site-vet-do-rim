// Suporte de comportamento de componente (LAB-FIX-016, AC16; padrão de ITER-004 em
// `../characterization/`, que não é alterado).
//
// Executa o fonte REAL de um componente cliente `.tsx` de `src/` com um React simulado
// (`stubs/react.mjs`): estado, refs, efeitos com lista de dependências, render agrupado dos
// `setState` numa microtarefa (como o lote do React; quem lê a árvore depois de um `setState`
// espera com `await`) e desmonte com limpezas. Sem DOM, sem jsdom, sem navegador e sem dependência
// nova: só `node:*` e `typescript` (nos hooks). Os globais do navegador que o componente usa
// são trocados por `trocarGlobais()` e restaurados pela função que ela devolve.
import { register } from 'node:module'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

register('./componente-hooks.mjs', import.meta.url)

export type NoJsx = { type: unknown; props: Record<string, unknown>; key: unknown }

export type Montagem = {
  /** Árvore JSX do último render. */
  readonly arvore: unknown
  /** Quantos renders já houve (o primeiro conta). */
  readonly renders: number
  /** Chamadas de `setState` feitas depois do desmonte (ignoradas, como no React). */
  readonly setStateDepoisDoDesmonte: number
  /** Novo render com as mesmas props (como o de um componente pai). */
  renderizarDeNovo(): void
  /** Desmonta: roda as limpezas dos efeitos. */
  desmontar(): void
}

// Cast duplo: o módulo `.mjs` não tem tipos; o formato está descrito em `stubs/react.mjs`.
const reactStub = (await import('./stubs/react.mjs')) as unknown as {
  montar: (componente: (props: Record<string, unknown>) => unknown, props?: Record<string, unknown>) => Montagem
}

const SRC_DIR = resolve(import.meta.dirname, '../../../../src')

/** Importa um `.tsx` de `src/` pelos hooks deste suporte (React simulado). */
export async function carregarComponente(relativoASrc: string): Promise<Record<string, unknown>> {
  return (await import(pathToFileURL(resolve(SRC_DIR, relativoASrc)).href)) as Record<string, unknown>
}

/** Monta o componente com o React simulado e devolve a montagem viva. */
export function montar(componente: unknown, props: Record<string, unknown> = {}): Montagem {
  return reactStub.montar(componente as (props: Record<string, unknown>) => unknown, props)
}

function isNoJsx(valor: unknown): valor is NoJsx {
  return typeof valor === 'object' && valor !== null && 'type' in valor && 'props' in valor
}

/** Elementos da árvore cujo `type` é `tipo` (ex.: `'a'`), em ordem de documento. */
export function elementos(arvore: unknown, tipo: string, achados: NoJsx[] = []): NoJsx[] {
  if (Array.isArray(arvore)) {
    for (const filho of arvore) elementos(filho, tipo, achados)
  } else if (isNoJsx(arvore)) {
    if (arvore.type === tipo) achados.push(arvore)
    elementos(arvore.props.children, tipo, achados)
  }
  return achados
}

/** Primeiro elemento da árvore com `props[nome] === valor` (ex.: `role`, `'status'`). */
export function elementoPorProp(arvore: unknown, nome: string, valor: unknown): NoJsx | undefined {
  if (Array.isArray(arvore)) {
    for (const filho of arvore) {
      const achado = elementoPorProp(filho, nome, valor)
      if (achado) return achado
    }
    return undefined
  }
  if (!isNoJsx(arvore)) return undefined
  if (arvore.props[nome] === valor) return arvore
  return elementoPorProp(arvore.props.children, nome, valor)
}

/** Texto dos filhos de texto (string e número) de um nó, concatenado em ordem. */
export function texto(no: unknown): string {
  if (no === null || no === undefined || typeof no === 'boolean') return ''
  if (typeof no === 'string' || typeof no === 'number') return String(no)
  if (Array.isArray(no)) return no.map(texto).join('')
  if (isNoJsx(no)) return texto(no.props.children)
  return ''
}

/** Deixa rodar as promessas e os `setImmediate` pendentes (o `fetch` falso resolve na hora pedida). */
export async function esvaziarFila(voltas = 10): Promise<void> {
  for (let i = 0; i < voltas; i++) await new Promise((pronto) => setImmediate(pronto))
}

/**
 * Troca globais (`fetch`, `document`, `URL`, `window`…) pelos valores dados e devolve a função
 * que restaura exatamente os descritores anteriores (inclusive a ausência do global).
 */
export function trocarGlobais(valores: Record<string, unknown>): () => void {
  const alvo = globalThis as Record<string, unknown>
  const anteriores = Object.keys(valores).map((nome) => [nome, Object.getOwnPropertyDescriptor(alvo, nome)] as const)
  for (const [nome, valor] of Object.entries(valores)) {
    Object.defineProperty(alvo, nome, { value: valor, writable: true, configurable: true, enumerable: false })
  }
  return () => {
    for (const [nome, descritor] of anteriores) {
      if (descritor) Object.defineProperty(alvo, nome, descritor)
      else delete alvo[nome]
    }
  }
}
