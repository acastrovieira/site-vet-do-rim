// Stub de `react` para o harness de caracterização (ITER-004, AC7/AC8).
//
// Só `useState` existe: cada chamada recebe um índice na ordem de execução do
// componente; o valor inicial pode ser trocado por `overrides[índice]` e cada
// chamada do setter fica registrada em `setterLog`. Não há renderização, DOM
// nem ciclo de vida: o componente é chamado uma vez como função comum.

let active = null

export function useState(initial) {
  if (!active) throw new Error('useState fora de renderOnce() do harness de caracterização')
  const index = active.nextIndex++
  const value = Object.hasOwn(active.overrides, index)
    ? active.overrides[index]
    : typeof initial === 'function'
      ? initial()
      : initial
  const log = active.setterLog
  const setter = (next) => {
    log.push({ index, value: next })
  }
  return [value, setter]
}

/**
 * Chama `component(props)` uma vez com o estado inicial substituído por
 * `overrides` (índice do useState → valor). Devolve a árvore JSX (objetos do
 * stub de `react/jsx-runtime`) e o registro dos setters, que continua
 * recebendo chamadas feitas depois (por exemplo, ao submeter o formulário).
 */
export function renderOnce(component, props = {}, overrides = {}) {
  const setterLog = []
  active = { nextIndex: 0, overrides, setterLog }
  try {
    const tree = component(props)
    return { tree, setterLog, stateCount: active.nextIndex }
  } finally {
    active = null
  }
}

const React = { useState }
export default React
