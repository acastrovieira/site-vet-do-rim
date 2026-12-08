// Hooks de módulo do suporte que executa uma página real de `src/app` (REL-FIX-049, D3 opção A).
//
// O runner de `node:test` usa `--experimental-strip-types`, que não aceita JSX. Estes hooks:
//   1. trocam só os módulos de fronteira da página por stubs desta pasta (`stubs/*.mjs`):
//      contexto de clínica (`@/lib/server-lab-context`), o componente cliente
//      `AiReviewStandalone`, `next/navigation` e `next/link`;
//   2. resolvem o alias `@/` para `src/` (os demais módulos de `src/` são os REAIS);
//   3. leem um `.tsx` do disco e o transpilam em memória por `typescript.transpileModule`.
// React é o real (`react`, `react-dom/server`). Sem tocar `../render/`, `../componente/`
// nem `../route-module-hooks.mjs`. Só `node:*` e `typescript`.
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const SRC_ROOT = new URL('../../../../src/', import.meta.url)
const STUBS = {
  '@/lib/server-lab-context': new URL('./stubs/server-lab-context.mjs', import.meta.url).href,
  '@/components/lab/AiReviewStandalone': new URL('./stubs/ai-review-standalone.mjs', import.meta.url).href,
  'next/navigation': new URL('./stubs/next-navigation.mjs', import.meta.url).href,
  'next/link': new URL('./stubs/next-link.mjs', import.meta.url).href,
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
