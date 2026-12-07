// Hooks de módulo do suporte de comportamento de componente (LAB-FIX-016, AC16).
//
// O runner de `node:test` usa `--experimental-strip-types`, que não aceita JSX.
// Estes hooks executam o código ATUAL de um componente `.tsx` de `src/` sem alterar
// o arquivo em disco e sem DOM:
//   1. `react`, `react/jsx-runtime`, `react/jsx-dev-runtime` e `lucide-react` viram os
//      stubs desta pasta (`stubs/*.mjs`): React simulado com `useState`, `useRef` e
//      `useEffect` com lista de dependências, novo render a cada `setState`.
//   2. O alias `@/` resolve para `src/`: os módulos de `src/` importados pelo componente
//      são os REAIS (nenhum é trocado por stub).
//   3. Um `.tsx` é lido do disco e transpilado em memória por `typescript.transpileModule`.
// Só `node:*` e `typescript`. Diferente de `../characterization/` (stub sem ciclo de vida)
// e de `../render/` (React real, só HTML inicial).
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const SRC_ROOT = new URL('../../../../src/', import.meta.url)
const STUBS = {
  react: new URL('./stubs/react.mjs', import.meta.url).href,
  'react/jsx-runtime': new URL('./stubs/react-jsx-runtime.mjs', import.meta.url).href,
  'react/jsx-dev-runtime': new URL('./stubs/react-jsx-runtime.mjs', import.meta.url).href,
  'lucide-react': new URL('./stubs/lucide-react.mjs', import.meta.url).href,
}

function resolveSourceAlias(specifier) {
  const base = new URL(specifier.slice(2), SRC_ROOT)
  for (const suffix of ['.ts', '.tsx', '/index.ts']) {
    const candidate = new URL(`${base.href}${suffix}`)
    if (existsSync(fileURLToPath(candidate))) return candidate.href
  }
  return null
}

export async function resolve(specifier, context, nextResolve) {
  if (Object.hasOwn(STUBS, specifier)) return { url: STUBS[specifier], shortCircuit: true }
  if (specifier.startsWith('@/')) {
    const url = resolveSourceAlias(specifier)
    if (url) return { url, shortCircuit: true }
  }
  return nextResolve(specifier, context)
}

export async function load(url, context, nextLoad) {
  const parsed = new URL(url)
  if (parsed.protocol !== 'file:' || !parsed.pathname.endsWith('.tsx')) return nextLoad(url, context)
  const fileName = fileURLToPath(parsed)
  const output = ts.transpileModule(readFileSync(fileName, 'utf8'), {
    fileName,
    reportDiagnostics: true,
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
      isolatedModules: true,
      sourceMap: false,
    },
  })
  const errors = (output.diagnostics ?? []).filter((d) => d.category === ts.DiagnosticCategory.Error)
  if (errors.length > 0) {
    const text = errors.map((d) => ts.flattenDiagnosticMessageText(d.messageText, '\n')).join('\n')
    throw new Error(`Falha ao transpilar ${parsed.pathname}:\n${text}`)
  }
  return { format: 'module', source: output.outputText, shortCircuit: true }
}
