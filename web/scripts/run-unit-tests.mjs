// Runner de `npm test` (ITER-004, AC2 e AC3).
//
// 1. Descobre os testes por glob (UNIT_TEST_GLOB), sem lista manual, e recusa
//    rodar se a expansão do glob divergir da varredura de `tests/unit`.
// 2. Roda com a cobertura nativa do Node, só sobre `src/**`: relatório `spec`
//    (com a tabela de cobertura) no terminal e `lcov` em coverage/lcov.info.
// 3. Chama scripts/check-coverage-floor.mjs, que lê o piso só de
//    tests/coverage-floor.json. Falha de teste ou de piso => exit != 0.
import { spawnSync } from 'node:child_process'
import { mkdirSync, rmSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { UNIT_TEST_GLOB, compareUnitTestSelection } from './lib/unit-test-discovery.mjs'

const webRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')

const selection = compareUnitTestSelection(webRoot)
if (!selection.ok) {
  console.error('Seleção de testes unitários inconsistente com o diretório tests/unit.')
  if (selection.discovered.length === 0) console.error('- nenhum *.test.ts encontrado')
  for (const file of selection.missing) console.error(`- fora do glob: ${file}`)
  for (const file of selection.unexpected) console.error(`- selecionado sem existir na varredura: ${file}`)
  process.exit(1)
}
console.log(`Testes unitários: ${selection.selected.length} arquivos (${UNIT_TEST_GLOB}).`)

const coverageDir = resolve(webRoot, 'coverage')
// Relatório anterior nunca é reaproveitado: um lcov velho não pode passar no piso.
rmSync(coverageDir, { recursive: true, force: true })
mkdirSync(coverageDir, { recursive: true })

function run(args) {
  const result = spawnSync(process.execPath, args, { cwd: webRoot, stdio: 'inherit' })
  if (result.error) {
    console.error(`Falha ao iniciar ${args[args.length - 1]}: ${result.error.message}`)
    return 1
  }
  return result.status ?? 1
}

const testStatus = run([
  '--disable-warning=MODULE_TYPELESS_PACKAGE_JSON',
  '--experimental-strip-types',
  '--experimental-test-coverage',
  '--test-coverage-include=src/**',
  '--test-reporter=spec',
  '--test-reporter-destination=stdout',
  '--test-reporter=lcov',
  '--test-reporter-destination=coverage/lcov.info',
  '--test',
  UNIT_TEST_GLOB,
])

const floorStatus = run(['scripts/check-coverage-floor.mjs'])

if (testStatus !== 0) console.error('Testes unitários falharam.')
if (floorStatus !== 0) console.error('Piso de cobertura não atendido (tests/coverage-floor.json).')
process.exit(testStatus !== 0 ? testStatus : floorStatus)
