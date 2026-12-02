// ITER-004 AC11: ponte `Json` das RPCs (`toRpcJson`) e guarda do `resultado_ia`
// lido do banco (`isStoredResultadoIA`), que substituem casts `as unknown as`.
import assert from 'node:assert/strict'
import test from 'node:test'

import { isJson, toRpcJson } from '../../src/lib/json.ts'
import { extractResultValue, isStoredResultadoIA } from '../../src/lib/lab/transform-laudo-data.ts'
import { buildReviewedLocalResult } from '../../src/lib/lab/local-extraction/reviewed-result.ts'

test('toRpcJson devolve o MESMO objeto (sem cópia) para dado JSON válido, inclusive o resultado de domínio', () => {
  const reviewed = { paciente: { nome: 'Pet Sintetico' }, bioquimica: { creatinina: 2.1, ureia: null }, alertas: ['a'], ok: true }
  assert.equal(toRpcJson(reviewed), reviewed)
  assert.equal(JSON.stringify(toRpcJson(reviewed)), JSON.stringify(reviewed))

  // Propriedade `undefined` em objeto é aceita (o tipo `Json` permite; JSON.stringify omite).
  const withOptional = { a: 1, b: undefined }
  assert.equal(toRpcJson(withOptional), withOptional)

  for (const primitive of ['texto', 0, -1.5, true, false, null]) assert.equal(toRpcJson(primitive), primitive)
  // Objeto sem protótipo também é objeto simples.
  const bare = Object.assign(Object.create(null), { x: 1 })
  assert.equal(isJson(bare), true)

  const local = buildReviewedLocalResult(
    {
      source: 'manual',
      laboratory: 'Lab Sintetico',
      collectionDate: '2026-01-10',
      resultDate: '2026-01-11',
      items: [{ key: 'creatinina', value: 2.1, valueText: '2,1', unit: 'mg/dL', referenceMin: null, referenceMax: null, referenceText: null, page: 0 }],
    },
    { name: 'Pet Sintetico', species: 'canino', breed: '', age: '', weightKg: null, tutor: '' },
  )
  assert.equal(isJson(local), true, 'o resultado montado pelas rotas é JSON')
  assert.equal(toRpcJson(local), local)
})

test('toRpcJson recusa o que JSON.stringify perderia ou não serializaria, antes de chamar o banco', () => {
  const cyclic: Record<string, unknown> = { a: 1 }
  cyclic.self = cyclic
  const invalid: Array<[string, unknown]> = [
    ['undefined no topo', undefined],
    ['função', () => 1],
    ['símbolo', Symbol('x')],
    ['bigint', BigInt(1)],
    ['Date', new Date(0)],
    ['Map', new Map()],
    ['undefined dentro de array', [1, undefined]],
    ['função aninhada', { a: { b: () => 1 } }],
    ['referência circular', cyclic],
  ]
  for (const [label, value] of invalid) {
    assert.equal(isJson(value), false, label)
    assert.throws(() => toRpcJson(value), TypeError, label)
  }

  // O mesmo objeto em dois ramos (sem ciclo) continua válido.
  const shared = { v: 1 }
  assert.equal(isJson({ a: shared, b: [shared, shared] }), true)
})

test('isStoredResultadoIA: aceita o resultado gravado (inclusive legado sem seções) e recusa o que faria o export lançar', () => {
  assert.equal(isStoredResultadoIA({ bioquimica: { creatinina: 2.1 }, data_coleta: '2025-09-30' }), true)
  assert.equal(isStoredResultadoIA({}), true, 'legado sem seções: leitores usam encadeamento opcional')
  assert.equal(isStoredResultadoIA({ extracao_local: null }), true)
  assert.equal(isStoredResultadoIA({ extracao_local: { items: 'x' } }), true, 'items que não é array é ignorado pelo export')
  assert.equal(isStoredResultadoIA({ extracao_local: { items: [{ parametro: 'creatinina', valor: 2 }] } }), true)
  assert.equal(
    isStoredResultadoIA({
      extracao_local: { items: [{ parametro: 'creatinina', observation: { measurement: {}, reference: {}, assessment: {} } }] },
    }),
    true,
  )

  for (const value of [null, 'texto', 3, [], [{}]]) assert.equal(isStoredResultadoIA(value), false)
  assert.equal(isStoredResultadoIA({ extracao_local: { items: [null] } }), false)
  assert.equal(isStoredResultadoIA({ extracao_local: { items: ['creatinina'] } }), false)
  assert.equal(isStoredResultadoIA({ extracao_local: { items: [{ parametro: 'creatinina', observation: {} }] } }), false)
  assert.equal(
    isStoredResultadoIA({ extracao_local: { items: [{ parametro: 'creatinina', observation: { measurement: {}, reference: null, assessment: {} } }] } }),
    false,
  )

  // Seções com tipo errado não lançam no leitor: continuam aceitas (comportamento de antes).
  const odd = { serie_vermelha: 'x', bioquimica: { creatinina: '2,1' } }
  assert.equal(isStoredResultadoIA(odd), true)
  if (isStoredResultadoIA(odd)) {
    assert.equal(extractResultValue(odd, 'hemacias'), null)
  }
})
