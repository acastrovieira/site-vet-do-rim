// Guardrails textuais: este arquivo lê código, SQL, YAML ou JSON como texto e NÃO executa
// código de `src/`. Não conta para a cobertura (ITER-004 AC3, AC6).
// Não importa nada de `src/`, `scripts/` nem `supabase/functions/` em tempo de execução
// (só `node:*` e `typescript` para AST); conferido por guardrails-sem-import.test.ts.
// Tema: a própria regra dos guardrails (docs/qa/estrategia-de-testes-e-cobertura.md §1.5, regra 3).
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'
import ts from 'typescript'

const guardrailsDir = import.meta.dirname
const HEADER = '// Guardrails textuais: este arquivo lê código, SQL, YAML ou JSON como texto e NÃO executa\n'
const ALLOWED_RUNTIME_MODULE = /^(node:[a-z/_]+|typescript)$/

const guardrailFiles = readdirSync(guardrailsDir)
  .filter((name) => name.endsWith('.ts'))
  .sort()

function runtimeImportProblems(file: string, source: string): string[] {
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
  const problems: string[] = []
  const visit = (node: ts.Node) => {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      const typeOnly = node.importClause?.isTypeOnly === true
      if (!typeOnly && !ALLOWED_RUNTIME_MODULE.test(node.moduleSpecifier.text)) {
        problems.push(`${file}: import de ${node.moduleSpecifier.text}`)
      }
    } else if (ts.isExportDeclaration(node) && node.moduleSpecifier) {
      problems.push(`${file}: reexportação de ${node.moduleSpecifier.getText(sf)}`)
    } else if (ts.isCallExpression(node)) {
      if (node.expression.kind === ts.SyntaxKind.ImportKeyword) {
        const [specifier] = node.arguments
        // Só módulo literal permitido (ex.: `await import('node:fs')`); caminho calculado nunca.
        if (!specifier || !ts.isStringLiteralLike(specifier) || !ALLOWED_RUNTIME_MODULE.test(specifier.text)) {
          problems.push(`${file}: import() dinâmico`)
        }
      } else if (ts.isIdentifier(node.expression) && ['require', 'createRequire', 'register'].includes(node.expression.text)) {
        problems.push(`${file}: ${node.expression.text}()`)
      }
    } else if (ts.isImportEqualsDeclaration(node)) {
      problems.push(`${file}: import = require`)
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return problems
}

test('AC6: guardrails não importam código de src/, scripts/ nem supabase/functions em tempo de execução', () => {
  assert.ok(guardrailFiles.length >= 7, 'diretório de guardrails vazio ou varredura quebrada')
  const problems = guardrailFiles.flatMap((file) =>
    runtimeImportProblems(file, readFileSync(resolve(guardrailsDir, file), 'utf8')),
  )
  assert.deepEqual(problems, [])
})

test('AC6: todo arquivo de guardrails abre com o cabeçalho de "não executa código"', () => {
  for (const file of guardrailFiles.filter((name) => name.endsWith('.test.ts'))) {
    const source = readFileSync(resolve(guardrailsDir, file), 'utf8')
    assert.ok(source.startsWith(HEADER), `${file} sem o cabeçalho de guardrail`)
    assert.match(source, /Não conta para a cobertura \(ITER-004 AC3, AC6\)\./, file)
  }
})

test('AC6: o detector de import acusa import de código, import() dinâmico e require', () => {
  const sample = [
    "import { x } from '../../src/lib/x.ts'",
    "import type { T } from '../../src/types/database.ts'",
    "import { readFileSync } from 'node:fs'",
    "const y = await import('../../scripts/lib/y.mjs')",
    "const { readdirSync } = await import('node:fs')",
    "const w = await import(caminho)",
    "const z = require('../../../supabase/functions/parse-laudo/contracts.ts')",
  ].join('\n')

  assert.deepEqual(runtimeImportProblems('amostra.ts', sample), [
    'amostra.ts: import de ../../src/lib/x.ts',
    'amostra.ts: import() dinâmico',
    'amostra.ts: import() dinâmico',
    'amostra.ts: require()',
  ])
})
