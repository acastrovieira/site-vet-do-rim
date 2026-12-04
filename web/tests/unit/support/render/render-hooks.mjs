// Hooks de módulo para renderizar componentes `.tsx` de `src/` em HTML estático nos testes
// unitários (HOMOL-001, Onda C; AC19, AC20, AC22).
//
// Diferente do harness de caracterização (`../characterization/tsx-harness-hooks.mjs`), aqui o
// React é o REAL: o `.tsx` é transpilado em memória (`typescript.transpileModule`, `react-jsx`)
// e renderizado por `react-dom/server` (sem DOM, sem efeitos, sem navegador). Só o alias `@/`
// é resolvido para `src/`; nenhum módulo de `src/` é trocado por stub.
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const SRC_ROOT = new URL('../../../../src/', import.meta.url)

function resolveSourceAlias(specifier) {
  const base = new URL(specifier.slice(2), SRC_ROOT)
  for (const suffix of ['.ts', '.tsx', '/index.ts']) {
    const candidate = new URL(`${base.href}${suffix}`)
    if (existsSync(fileURLToPath(candidate))) return candidate.href
  }
  return null
}

export async function resolve(specifier, context, nextResolve) {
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
    throw new Error(`Falha ao transpilar ${parsed.pathname}:\n${errors.map((d) => ts.flattenDiagnosticMessageText(d.messageText, '\n')).join('\n')}`)
  }
  return { format: 'module', source: output.outputText, shortCircuit: true }
}
