// Guardrails textuais: este arquivo lê código, SQL, YAML ou JSON como texto e NÃO executa
// código de `src/`. Não conta para a cobertura (ITER-004 AC3, AC6).
// Tema: scripts, workflows, package.json e E2E.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

// Diretório `tests/unit`: os caminhos relativos dos testes movidos continuam válidos.
const testsUnitDir = resolve(import.meta.dirname, '..')

test('AC2: npm test usa o runner por glob e não mantém lista manual de arquivos', () => {
  const packageJson = JSON.parse(readFileSync(resolve(testsUnitDir, '../../package.json'), 'utf8'))
  const runner = readFileSync(resolve(testsUnitDir, '../../scripts/run-unit-tests.mjs'), 'utf8')
  const discovery = readFileSync(resolve(testsUnitDir, '../../scripts/lib/unit-test-discovery.mjs'), 'utf8')

  assert.equal(packageJson.scripts.test, 'node scripts/run-unit-tests.mjs')
  assert.doesNotMatch(JSON.stringify(packageJson.scripts), /\.test\.ts/)
  assert.match(discovery, /export const UNIT_TEST_GLOB = 'tests\/unit\/\*\*\/\*\.test\.ts'/)
  assert.match(runner, /'--test',\n\s*UNIT_TEST_GLOB,/)
  assert.match(runner, /compareUnitTestSelection\(webRoot\)/)
})
