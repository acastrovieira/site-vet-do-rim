import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { BACKUP_NAME, planRetention } from '../../scripts/backup/retention.mjs'

const name = (stamp: string) => `vetdorim-supabase_${stamp}.tar.gz.age`
const day = (n: number) => name(`2026-12-${String(n).padStart(2, '0')}T061712Z`)

test('OPS-002: mantém os N mais recentes e apaga o resto', () => {
  const names = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(day)
  const plan = planRetention(names, { keep: 7 })
  assert.deepEqual(plan.keep, [10, 9, 8, 7, 6, 5, 4].map(day))
  assert.deepEqual(plan.remove, [3, 2, 1].map(day))
})

test('OPS-002: ordem de entrada não importa e duplicados contam uma vez', () => {
  const plan = planRetention([day(2), day(9), day(2), day(5)], { keep: 2 })
  assert.deepEqual(plan.keep, [day(9), day(5)])
  assert.deepEqual(plan.remove, [day(2)])
})

test('OPS-002: com menos arquivos que o limite, não apaga nada', () => {
  const plan = planRetention([day(1), day(2)], { keep: 7 })
  assert.deepEqual(plan.remove, [])
})

test('OPS-002: nome fora do padrão nunca é apagado (vai para ignored)', () => {
  const plan = planRetention(['notas.txt', 'vetdorim-supabase_x.tar.gz.age', day(1), day(2)], { keep: 1 })
  assert.deepEqual(plan.remove, [day(1)])
  assert.deepEqual(plan.ignored, ['notas.txt', 'vetdorim-supabase_x.tar.gz.age'])
})

test('OPS-002: o arquivo protegido nunca entra na lista de apagar', () => {
  assert.throws(() => planRetention([day(1), day(2), day(3)], { keep: 1, protect: day(1) }), /protegido/)
  const ok = planRetention([day(1), day(2), day(3)], { keep: 1, protect: day(3) })
  assert.deepEqual(ok.remove, [day(2), day(1)])
})

test('OPS-002: keep inválido é rejeitado', () => {
  for (const keep of [0, -1, 1.5, Number.NaN]) {
    assert.throws(() => planRetention([day(1)], { keep }), /keep/)
  }
})

test('OPS-002: padrão do nome aceita só o formato gerado pelo workflow', () => {
  assert.ok(BACKUP_NAME.test(day(1)))
  assert.ok(!BACKUP_NAME.test('vetdorim-supabase_2026-12-01T061712Z.tar.gz'))
  assert.ok(!BACKUP_NAME.test('../vetdorim-supabase_2026-12-01T061712Z.tar.gz.age'))
})

test('OPS-002: CLI lê stdin e imprime só o que deve ser apagado', () => {
  const script = fileURLToPath(new URL('../../scripts/backup/retention.mjs', import.meta.url))
  const input = [1, 2, 3].map(day).join('\n') + '\n'
  const result = spawnSync(process.execPath, [script, '--keep', '2', '--protect', day(3)], { input, encoding: 'utf8' })
  assert.equal(result.status, 0)
  assert.equal(result.stdout, `${day(1)}\n`)
  const bad = spawnSync(process.execPath, [script, '--keep', '0'], { input, encoding: 'utf8' })
  assert.notEqual(bad.status, 0)
})
