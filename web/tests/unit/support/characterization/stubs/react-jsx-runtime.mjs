// Stub de `react/jsx-runtime` para o harness de caracterização (ITER-004, AC7/AC8).
// Cada elemento vira um objeto simples { type, props, key }; nada é renderizado.

export const Fragment = Symbol.for('characterization.fragment')

export function jsx(type, props, key) {
  return { type, props: props ?? {}, key: key ?? null }
}

export const jsxs = jsx
export const jsxDEV = jsx
