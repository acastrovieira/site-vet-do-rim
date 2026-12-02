// Guardrails textuais: este arquivo lê código, SQL, YAML ou JSON como texto e NÃO executa
// código de `src/`. Não conta para a cobertura (ITER-004 AC3, AC6).
// Não importa nada de `src/`, `scripts/` nem `supabase/functions/` em tempo de execução
// (só `node:*` e `typescript` para AST); conferido por guardrails-sem-import.test.ts.
// Tema: inventário de testes de handler das rotas de `src/app/api/**` (ITER-004 AC5, D12).
//
// Parte textual do inventário (estratégia §4.2, regra 7): toda `route.ts` de
// `src/app/api/**` tem um teste em `tests/unit/**` que a importa por
// `await import('<caminho literal>')` e executa o handler, ou uma exceção
// aprovada pelo @qa em `tests/unit/support/route-handler-exemptions.json`.
// A parte de execução é do verificador de cobertura: `exigirTodosCarregados`
// do escopo `src/app/api/**` em `tests/coverage-floor.json` reprova rota sem
// nenhuma função executada no lcov. As duas partes são obrigatórias.
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import test from 'node:test'
import ts from 'typescript'

const testsUnitDir = resolve(import.meta.dirname, '..')
const webRoot = resolve(testsUnitDir, '../..')
const apiDir = join(webRoot, 'src', 'app', 'api')
const exemptionsFile = join(testsUnitDir, 'support', 'route-handler-exemptions.json')
const coverageFloorFile = join(webRoot, 'tests', 'coverage-floor.json')

const toPosix = (path: string) => path.split(sep).join('/')

function walk(dir: string, accept: (name: string) => boolean): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : walk(full, accept)
    return accept(entry.name) ? [full] : []
  })
}

/** `src/app/api/.../route.ts`, relativo a `web/`. */
const routeFiles = walk(apiDir, (name) => name === 'route.ts')
  .map((file) => toPosix(relative(webRoot, file)))
  .sort()

/** Especificadores literais de `import(...)` dinâmico, pela AST (sem depender de aspas ou formatação). */
function dynamicImportSpecifiers(fileName: string, source: string): string[] {
  const sf = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
  const found: string[] = []
  const visit = (node: ts.Node) => {
    if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      const [specifier] = node.arguments
      if (specifier && ts.isStringLiteralLike(specifier)) found.push(specifier.text)
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return found
}

/** Rotas (relativas a `web/`) importadas dinamicamente por algum teste de comportamento. */
function routesImportedByTests(): Map<string, string[]> {
  const imported = new Map<string, string[]>()
  const testFiles = walk(testsUnitDir, (name) => name.endsWith('.test.ts'))
    .filter((file) => !toPosix(relative(testsUnitDir, file)).startsWith('guardrails/'))
  for (const file of testFiles) {
    for (const specifier of dynamicImportSpecifiers(file, readFileSync(file, 'utf8'))) {
      if (!specifier.startsWith('.')) continue
      const target = toPosix(relative(webRoot, resolve(dirname(file), specifier)))
      if (!target.startsWith('src/app/api/') || !target.endsWith('/route.ts')) continue
      const testName = toPosix(relative(testsUnitDir, file))
      imported.set(target, [...(imported.get(target) ?? []), testName])
    }
  }
  return imported
}

type Exemption = { rota: string; motivo: string; aprovadoPor: string; data: string }

function readExemptions(): Exemption[] {
  const parsed: unknown = JSON.parse(readFileSync(exemptionsFile, 'utf8'))
  assert.ok(Array.isArray(parsed), 'route-handler-exemptions.json deve ser uma lista')
  return parsed as Exemption[]
}

test('AC5: o inventário enxerga as rotas de src/app/api (varredura não quebrada)', () => {
  assert.ok(routeFiles.length >= 21, `só ${routeFiles.length} route.ts encontradas`)
  for (const file of routeFiles) assert.ok(existsSync(join(webRoot, file)), file)
})

test('AC5/D12: toda route.ts de src/app/api tem teste que importa e executa o handler, ou exceção aprovada', () => {
  const imported = routesImportedByTests()
  const exempted = new Set(readExemptions().map((item) => item.rota))
  const missing = routeFiles.filter((file) => !imported.has(file) && !exempted.has(file))
  assert.deepEqual(missing, [], 'rota sem teste de handler nem exceção registrada (D12)')
})

test('AC5: todo import dinâmico de rota em teste aponta para uma route.ts que existe', () => {
  const stale = [...routesImportedByTests().entries()]
    .filter(([target]) => !routeFiles.includes(target))
    .map(([target, files]) => `${target} (${files.join(', ')})`)
  assert.deepEqual(stale, [])
})

test('D12: exceções têm formato válido, aprovação do @qa e nunca cobrem rota clínica, de cron ou com service role', () => {
  const imported = routesImportedByTests()
  const problems: string[] = []
  for (const [index, item] of readExemptions().entries()) {
    const label = `exceção ${index} (${String(item?.rota)})`
    if (!item || typeof item !== 'object') {
      problems.push(`${label}: não é objeto`)
      continue
    }
    if (typeof item.motivo !== 'string' || item.motivo.trim().length < 10) problems.push(`${label}: motivo ausente`)
    if (item.aprovadoPor !== '@qa') problems.push(`${label}: aprovadoPor deve ser @qa`)
    if (typeof item.data !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(item.data)) problems.push(`${label}: data AAAA-MM-DD`)
    if (typeof item.rota !== 'string' || !routeFiles.includes(item.rota)) {
      problems.push(`${label}: rota inexistente (use o caminho relativo a web/, ex.: src/app/api/health/route.ts)`)
      continue
    }
    if (imported.has(item.rota)) problems.push(`${label}: rota já tem teste de handler; remova a exceção`)
    const source = readFileSync(join(webRoot, item.rota), 'utf8')
    if (item.rota.startsWith('src/app/api/cron/')) problems.push(`${label}: rota de cron nunca é dispensada`)
    if (/createServiceClient|authorizeClinicalRoute|authorizeClinicAccess|CRON_SECRET/.test(source)) {
      problems.push(`${label}: rota clínica, de cron ou com service role nunca é dispensada`)
    }
  }
  assert.deepEqual(problems, [])
})

test('AC5: a parte de execução do inventário está ligada (exigirTodosCarregados no escopo de API)', () => {
  const floor = JSON.parse(readFileSync(coverageFloorFile, 'utf8')) as {
    escopos: Record<string, { exigirTodosCarregados?: boolean }>
  }
  assert.equal(floor.escopos['src/app/api/**']?.exigirTodosCarregados, true)
})

test('AC5: o detector de import dinâmico acha só especificadores literais', () => {
  const sample = [
    "const a = await import('../../src/app/api/health/route.ts')",
    'const b = await import("../../src/app/api/lab/export/route.ts")',
    'const c = await import(caminho)',
    "import { d } from '../../src/app/api/tutores/route.ts'",
  ].join('\n')
  assert.deepEqual(dynamicImportSpecifiers('amostra.ts', sample), [
    '../../src/app/api/health/route.ts',
    '../../src/app/api/lab/export/route.ts',
  ])
})
