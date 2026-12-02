// ITER-005 (AC22, D4): formato da lista versionada de exceções do axe
// (`tests/e2e/a11y-exceptions.json`, política em docs/qa/plano-axe-ITER-005.md §3.3).
// Lê só JSON; não importa nada de `src/`.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const file = resolve(import.meta.dirname, '../e2e/a11y-exceptions.json')
const REQUIRED = ['rule', 'route', 'state', 'theme', 'selector', 'reason', 'evidence', 'owner', 'approvedBy', 'approvedOn', 'expires']

test('ITER-005 AC22: exceções do axe só por regra × rota × estado × tema × seletor, aprovadas', () => {
  const data = JSON.parse(readFileSync(file, 'utf8')) as { exceptions: Record<string, unknown>[] }
  assert.ok(Array.isArray(data.exceptions), 'campo "exceptions" precisa ser lista')
  const seen = new Set<string>()
  for (const item of data.exceptions) {
    assert.deepEqual(Object.keys(item).sort(), [...REQUIRED].sort(), 'campos exatos da política')
    for (const key of REQUIRED) {
      assert.equal(typeof item[key], 'string', key)
      assert.ok((item[key] as string).trim().length > 0, `${key} vazio`)
    }
    assert.match(item.route as string, /^\//, 'rota absoluta')
    assert.ok(['light', 'dark', 'both'].includes(item.theme as string), 'tema')
    assert.doesNotMatch(item.selector as string, /^(\*|html|body)$/, 'seletor amplo equivale a desligar a regra')
    assert.match(item.approvedOn as string, /^\d{4}-\d{2}-\d{2}$/)
    const key = `${item.rule}|${item.route}|${item.state}|${item.theme}|${item.selector}`
    assert.ok(!seen.has(key), `exceção repetida: ${key}`)
    seen.add(key)
  }
})
