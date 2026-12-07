// Stub de `react/jsx-runtime` do suporte de comportamento de componente (LAB-FIX-016, AC16).
// Cada elemento vira um objeto simples { type, props, key }; componentes filhos não são
// chamados (a árvore é a que o componente devolve) e nada vai para um DOM.

export const Fragment = Symbol.for('componente.fragment')

export function jsx(type, props, key) {
  return { type, props: props ?? {}, key: key ?? null }
}

export const jsxs = jsx
export const jsxDEV = jsx
