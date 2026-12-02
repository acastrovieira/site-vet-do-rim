// Hooks de módulo do harness de caracterização (ITER-004, AC7/AC8).
//
// O runner de `node:test` usa `--experimental-strip-types`, que não aceita JSX.
// Estes hooks permitem executar o código ATUAL das calculadoras `.tsx` sem
// alterar o arquivo em disco:
//   1. `react`, `react/jsx-runtime`, `next/link` e `lucide-react` viram stubs
//      (stubs/*.mjs): sem DOM, sem renderização.
//   2. O alias `@/` resolve para `src/` (como em route-module-hooks.mjs).
//   3. Um `.tsx` é lido do disco e transpilado em memória por
//      `typescript.transpileModule` (`jsx: react-jsx`). Se a URL trouxer
//      `?expose=a,b,c`, o texto em memória ganha só `export { a, b, c }` no fim,
//      expondo funções e constantes de módulo que o arquivo não exporta.
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const SRC_ROOT = new URL('../../../../src/', import.meta.url)
const STUBS = {
  react: new URL('./stubs/react.mjs', import.meta.url).href,
  'react/jsx-runtime': new URL('./stubs/react-jsx-runtime.mjs', import.meta.url).href,
  'react/jsx-dev-runtime': new URL('./stubs/react-jsx-runtime.mjs', import.meta.url).href,
  'next/link': new URL('./stubs/next-link.mjs', import.meta.url).href,
  'lucide-react': new URL('./stubs/lucide-react.mjs', import.meta.url).href,
}
const IDENTIFIER = /^[A-Za-z_$][A-Za-z0-9_$]*$/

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

  let source = readFileSync(fileURLToPath(new URL(parsed.pathname, parsed)), 'utf8')
  const expose = parsed.searchParams.get('expose')
  if (expose) {
    const names = expose.split(',').filter(Boolean)
    for (const name of names) {
      if (!IDENTIFIER.test(name)) throw new Error(`expose inválido: ${name}`)
    }
    source += `\nexport { ${names.join(', ')} };\n`
  }

  const output = ts.transpileModule(source, {
    fileName: fileURLToPath(new URL(parsed.pathname, parsed)),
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
