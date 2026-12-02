// Runner de `npm test` (ITER-004, AC2).
//
// Descobre os testes por glob (UNIT_TEST_GLOB), sem lista manual, e recusa
// rodar se a expansão do glob divergir da varredura de `tests/unit`.
import { spawnSync } from 'node:child_process'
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

const result = spawnSync(
  process.execPath,
  [
    '--disable-warning=MODULE_TYPELESS_PACKAGE_JSON',
    '--experimental-strip-types',
    '--test',
    UNIT_TEST_GLOB,
  ],
  { cwd: webRoot, stdio: 'inherit' },
)

if (result.error) {
  console.error(`Falha ao iniciar o runner de testes: ${result.error.message}`)
  process.exit(1)
}
process.exit(result.status ?? 1)
