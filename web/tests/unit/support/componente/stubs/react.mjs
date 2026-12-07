// Stub de `react` do suporte de comportamento de componente (LAB-FIX-016, AC16).
//
// React simulado, sem DOM, para executar o ciclo de vida de um componente de função:
// - `useState`: cada `setState` com valor novo (`Object.is`) faz um novo render síncrono;
//   valor igual não renderiza (como o React). Depois do desmonte, o `setState` é ignorado e
//   contado em `setStateDepoisDoDesmonte`.
// - `useRef`: objeto `{ current }` estável entre renders.
// - `useEffect(fn, deps)`: roda depois do render quando `deps` muda (sem `deps`, a cada
//   render); antes de rodar de novo, roda a limpeza anterior; no desmonte, roda as limpezas.
// - A ordem dos hooks é conferida a cada render (hook trocado de lugar falha alto).

let ativo = null

function slot(tipo, inicial) {
  if (!ativo) throw new Error(`${tipo} fora do render do suporte de componente`)
  const instancia = ativo
  const indice = instancia.indice++
  if (!(indice in instancia.hooks)) instancia.hooks[indice] = { tipo, ...inicial() }
  const hook = instancia.hooks[indice]
  if (hook.tipo !== tipo) throw new Error(`hook ${indice} mudou de ${hook.tipo} para ${tipo}`)
  return [instancia, hook]
}

export function useState(inicial) {
  const [instancia, hook] = slot('useState', () => ({ valor: typeof inicial === 'function' ? inicial() : inicial }))
  if (!hook.setter) {
    hook.setter = (proximo) => {
      if (!instancia.montado) {
        instancia.setStateDepoisDoDesmonte++
        return
      }
      const valor = typeof proximo === 'function' ? proximo(hook.valor) : proximo
      if (Object.is(valor, hook.valor)) return
      hook.valor = valor
      instancia.renderizar()
    }
  }
  return [hook.valor, hook.setter]
}

export function useRef(inicial) {
  const [, hook] = slot('useRef', () => ({ ref: { current: inicial } }))
  return hook.ref
}

function depsMudaram(anteriores, atuais) {
  if (anteriores === undefined || atuais === undefined) return true
  if (anteriores.length !== atuais.length) return true
  return atuais.some((dep, i) => !Object.is(dep, anteriores[i]))
}

export function useEffect(efeito, deps) {
  const [instancia, hook] = slot('useEffect', () => ({ primeiro: true, deps: undefined, limpeza: undefined }))
  if (hook.primeiro || depsMudaram(hook.deps, deps)) {
    hook.primeiro = false
    hook.deps = deps
    instancia.efeitosPendentes.push({ hook, efeito })
  }
}

/**
 * Monta `componente(props)`: primeiro render e efeitos. Devolve a instância com a árvore
 * atual (`arvore`), o número de renders, a contagem de `setState` depois do desmonte,
 * `renderizarDeNovo()` (novo render com as mesmas props, como o de um pai) e `desmontar()`.
 */
export function montar(componente, props = {}) {
  const instancia = {
    hooks: [],
    indice: 0,
    efeitosPendentes: [],
    arvore: null,
    renders: 0,
    montado: true,
    setStateDepoisDoDesmonte: 0,
  }
  instancia.renderizar = () => {
    if (ativo) throw new Error('render aninhado no suporte de componente')
    ativo = instancia
    instancia.indice = 0
    try {
      instancia.arvore = componente(props)
    } finally {
      ativo = null
    }
    instancia.renders++
    const fila = instancia.efeitosPendentes
    instancia.efeitosPendentes = []
    for (const { hook, efeito } of fila) {
      if (typeof hook.limpeza === 'function') hook.limpeza()
      hook.limpeza = efeito()
    }
  }
  instancia.renderizarDeNovo = () => {
    if (!instancia.montado) throw new Error('renderizarDeNovo depois do desmonte')
    instancia.renderizar()
  }
  instancia.desmontar = () => {
    instancia.montado = false
    for (const hook of instancia.hooks) {
      if (hook.tipo === 'useEffect' && typeof hook.limpeza === 'function') hook.limpeza()
    }
  }
  instancia.renderizar()
  return instancia
}

const React = { useState, useRef, useEffect }
export default React
