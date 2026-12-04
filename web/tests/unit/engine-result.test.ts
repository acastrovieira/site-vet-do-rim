// HOMOL-001 AC10: contrato comum dos motores clínicos (plano de revalidação §4).
import assert from 'node:assert/strict'
import test from 'node:test'

import { engineBlocked, engineOk, hasInvalidNumber, isPositiveFinite } from '../../src/lib/clinical/engine-result.ts'

const META = { engineVersion: 'motor-teste-0', sourceSetVersion: 'fontes-teste-0', reviewedRuleIds: ['R-01', 'R-02'] }
const BLOQUEIO = { reasonCode: 'TESTE_INVALIDO', userMessage: 'Entrada inválida.', missingOrInvalidFields: ['a'] }

test('ok carrega valor, versões e regras revistas, com listas copiadas', () => {
  const regras = ['R-01']
  const result = engineOk({ value: { doseMl: 1.5, nome: 'x', ativo: true, nada: null }, ...META, reviewedRuleIds: regras }, BLOQUEIO)
  assert.deepEqual(result, {
    status: 'ok',
    value: { doseMl: 1.5, nome: 'x', ativo: true, nada: null },
    engineVersion: 'motor-teste-0',
    sourceSetVersion: 'fontes-teste-0',
    reviewedRuleIds: ['R-01'],
  })
  regras.push('R-99')
  assert.ok(result.status === 'ok' && result.reviewedRuleIds.length === 1)
})

test('blocked só tem os campos do contrato: nenhum número, resultado parcial ou valor anterior', () => {
  const campos = ['a']
  const result = engineBlocked({ ...BLOQUEIO, missingOrInvalidFields: campos })
  assert.deepEqual(Object.keys(result).sort(), ['missingOrInvalidFields', 'reasonCode', 'status', 'userMessage'])
  assert.deepEqual(result, { status: 'blocked', reasonCode: 'TESTE_INVALIDO', userMessage: 'Entrada inválida.', missingOrInvalidFields: ['a'] })
  campos.push('b')
  assert.deepEqual(result.missingOrInvalidFields, ['a'])
  assert.deepEqual(engineBlocked({ reasonCode: 'X', userMessage: 'y' }).missingOrInvalidFields, [])
})

test('NaN, infinito (overflow, divisão por zero) e negativo viram blocked, em qualquer profundidade', () => {
  for (const ruim of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, 1 / 0, Number.MAX_VALUE * 10, -0.001]) {
    for (const value of [ruim, { a: ruim }, { a: { b: [1, ruim] } }, [ruim]]) {
      assert.deepEqual(engineOk({ value, ...META }, BLOQUEIO), engineBlocked(BLOQUEIO), `${String(ruim)} em ${JSON.stringify(value)}`)
    }
  }
})

test('negativo só passa quando o motor declara saída negativa legítima; não finito nunca', () => {
  assert.equal(engineOk({ value: { delta: -2 }, ...META }, BLOQUEIO, { allowNegative: true }).status, 'ok')
  assert.equal(engineOk({ value: { delta: Number.NaN }, ...META }, BLOQUEIO, { allowNegative: true }).status, 'blocked')
  assert.equal(engineOk({ value: { delta: 0 }, ...META }, BLOQUEIO).status, 'ok')
})

test('hasInvalidNumber ignora texto, booleano e null; isPositiveFinite exige número finito > 0', () => {
  assert.equal(hasInvalidNumber({ a: 'NaN', b: false, c: null, d: undefined, e: [] }), false)
  assert.equal(hasInvalidNumber(-1, true), false)
  for (const bom of [0.1, 1, 200]) assert.equal(isPositiveFinite(bom), true)
  for (const ruim of [0, -1, Number.NaN, Number.POSITIVE_INFINITY, null, undefined, '5']) assert.equal(isPositiveFinite(ruim), false, String(ruim))
})
