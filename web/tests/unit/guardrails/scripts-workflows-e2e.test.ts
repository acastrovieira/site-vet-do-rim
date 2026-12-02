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
  assert.match(runner, /'--test',\n\s*UNIT_TEST_GLOB,\n\s*\]\)/)
  assert.match(runner, /compareUnitTestSelection\(webRoot\)/)
})

test('AC3: npm test mede cobertura de src/** com lcov e chama o verificador do piso versionado', () => {
  const packageJson = JSON.parse(readFileSync(resolve(testsUnitDir, '../../package.json'), 'utf8'))
  const runner = readFileSync(resolve(testsUnitDir, '../../scripts/run-unit-tests.mjs'), 'utf8')
  const checker = readFileSync(resolve(testsUnitDir, '../../scripts/check-coverage-floor.mjs'), 'utf8')
  const gitignore = readFileSync(resolve(testsUnitDir, '../../.gitignore'), 'utf8')

  assert.equal(packageJson.scripts['check:coverage'], 'node scripts/check-coverage-floor.mjs')
  assert.match(runner, /'--experimental-test-coverage',/)
  assert.match(runner, /'--test-coverage-include=src\/\*\*',/)
  assert.match(runner, /'--test-reporter=lcov',\n\s*'--test-reporter-destination=coverage\/lcov\.info',/)
  assert.match(runner, /rmSync\(coverageDir, \{ recursive: true, force: true \}\)/)
  assert.match(runner, /run\(\['scripts\/check-coverage-floor\.mjs'\]\)/)
  assert.match(runner, /process\.exit\(testStatus !== 0 \? testStatus : floorStatus\)/)
  assert.match(checker, /'tests\/coverage-floor\.json'/)
  assert.doesNotMatch(checker, /process\.env/)
  assert.match(gitignore, /^\/coverage$/m)
})

test('AC4: npm run lint cobre src/, scripts/ e tests/, e o único override é o de CommonJS em scripts/', () => {
  const packageJson = JSON.parse(readFileSync(resolve(testsUnitDir, '../../package.json'), 'utf8'))
  const eslintConfig = readFileSync(resolve(testsUnitDir, '../../eslint.config.mjs'), 'utf8')

  assert.equal(packageJson.scripts.lint, 'eslint src/ scripts/ tests/')
  assert.equal(packageJson.scripts['lint:fix'], 'eslint src/ scripts/ tests/ --fix')
  assert.equal(eslintConfig.match(/": "off"/g)?.length, 1)
  assert.match(eslintConfig, /files: \["scripts\/\*\*\/\*\.js", "scripts\/\*\*\/\*\.cjs"\],\n\s*rules: \{\n\s*"@typescript-eslint\/no-require-imports": "off",\n\s*\},/)
})
