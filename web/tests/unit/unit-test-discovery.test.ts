// ITER-004 AC2: proteção contra teste unitário fora da execução.
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import test from 'node:test'

import {
  compareUnitTestSelection,
  expandUnitTestGlob,
  findUnitTestFiles,
} from '../../scripts/lib/unit-test-discovery.mjs'

const webRoot = resolve(import.meta.dirname, '../..')

function withSyntheticTree(files: string[], run: (root: string) => void) {
  const root = mkdtempSync(join(tmpdir(), 'unit-discovery-'))
  try {
    for (const file of files) {
      const full = join(root, file)
      mkdirSync(dirname(full), { recursive: true })
      writeFileSync(full, '// sintético\n')
    }
    run(root)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}

test('AC2: o glob de npm test executa todo *.test.ts de tests/unit, inclusive subpastas', () => {
  const selection = compareUnitTestSelection(webRoot)

  assert.deepEqual(selection.missing, [], 'arquivo de teste fora do glob')
  assert.deepEqual(selection.unexpected, [])
  assert.equal(selection.ok, true)
  assert.equal(selection.selected.length, selection.discovered.length)
  assert.ok(selection.selected.includes('tests/unit/unit-test-discovery.test.ts'))
  assert.ok(selection.selected.every((file: string) => !file.startsWith('tests/e2e/')))
})

test('AC2: a descoberta inclui subpastas e ignora support/ sem .test.ts e specs E2E', () => {
  withSyntheticTree(
    [
      'tests/unit/a.test.ts',
      'tests/unit/guardrails/b.test.ts',
      'tests/unit/guardrails/tema/c.test.ts',
      'tests/unit/support/fake.ts',
      'tests/unit/support/hooks.mjs',
      'tests/e2e/x.spec.ts',
    ],
    (root) => {
      const expected = [
        'tests/unit/a.test.ts',
        'tests/unit/guardrails/b.test.ts',
        'tests/unit/guardrails/tema/c.test.ts',
      ]
      assert.deepEqual(findUnitTestFiles(root), expected)
      assert.deepEqual(expandUnitTestGlob(root), expected)
      assert.equal(compareUnitTestSelection(root).ok, true)
    },
  )
})

test('AC2: a proteção falha quando o padrão deixa arquivo de fora', () => {
  withSyntheticTree(['tests/unit/a.test.ts', 'tests/unit/guardrails/b.test.ts'], (root) => {
    const selection = compareUnitTestSelection(root, 'tests/unit/*.test.ts')

    assert.equal(selection.ok, false)
    assert.deepEqual(selection.missing, ['tests/unit/guardrails/b.test.ts'])
    assert.ok(selection.selected.length < selection.discovered.length)
  })
  withSyntheticTree(['tests/unit/support/fake.ts'], (root) => {
    assert.equal(compareUnitTestSelection(root).ok, false, 'diretório sem testes não pode passar vazio')
  })
})
