// Descoberta dos testes unitários (ITER-004, AC2).
//
// `npm test` passa UNIT_TEST_GLOB ao runner do Node, que expande o padrão.
// findUnitTestFiles() percorre o diretório de forma independente do glob; o
// runner e o teste de proteção comparam as duas listas para garantir que
// nenhum `*.test.ts` de `tests/unit` (inclusive subpastas) fica de fora.
import { globSync, readdirSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

export const UNIT_TEST_ROOT = 'tests/unit'
export const UNIT_TEST_GLOB = 'tests/unit/**/*.test.ts'
const TEST_FILE_SUFFIX = '.test.ts'

function toPosix(path) {
  return path.split(sep).join('/')
}

/** Lista recursiva de todo `*.test.ts` sob `tests/unit`, relativa a webRoot. */
export function findUnitTestFiles(webRoot) {
  const found = []
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name)
      if (entry.isDirectory()) {
        walk(full)
      } else if (entry.isFile() && entry.name.endsWith(TEST_FILE_SUFFIX)) {
        found.push(toPosix(relative(webRoot, full)))
      }
    }
  }
  walk(join(webRoot, UNIT_TEST_ROOT))
  return found.sort()
}

/** Arquivos que o padrão entregue ao runner do Node seleciona, relativos a webRoot. */
export function expandUnitTestGlob(webRoot, pattern = UNIT_TEST_GLOB) {
  return globSync(pattern, { cwd: webRoot }).map(toPosix).sort()
}

/**
 * Compara a expansão do glob com a varredura do diretório.
 * Devolve { ok, discovered, selected, missing, unexpected }.
 */
export function compareUnitTestSelection(webRoot, pattern = UNIT_TEST_GLOB) {
  const discovered = findUnitTestFiles(webRoot)
  const selected = expandUnitTestGlob(webRoot, pattern)
  const selectedSet = new Set(selected)
  const discoveredSet = new Set(discovered)
  const missing = discovered.filter((file) => !selectedSet.has(file))
  const unexpected = selected.filter((file) => !discoveredSet.has(file))
  return {
    ok: discovered.length > 0 && missing.length === 0 && unexpected.length === 0,
    discovered,
    selected,
    missing,
    unexpected,
  }
}
