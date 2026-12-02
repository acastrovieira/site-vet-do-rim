// Leitura de número digitado em campo clínico (ITER-005, CLIN-007 e CLIN-008 do QA gate).
// Com `input type="number"`, o Chrome descartava a vírgula: "1,5" virava 15 e "0,5" virava 5.
// Os campos passam a ser de texto e este leitor aceita vírgula ou ponto como decimal.
import assert from 'node:assert/strict'
import test from 'node:test'

import { readDecimalInput } from '../../src/lib/forms/decimal-input.ts'

test('vírgula e ponto valem o mesmo como separador decimal', () => {
  for (const [raw, value] of [
    ['1,5', 1.5], ['1.5', 1.5], ['0,5', 0.5], ['0,05', 0.05], ['0.05', 0.05],
    ['18', 18], ['160', 160], [' 2,4 ', 2.4], ['2,', 2], ['3.', 3], [',5', 0.5], ['.5', 0.5],
    ['0', 0], ['0,0', 0], ['007', 7], ['1,500', 1.5], ['1.500', 1.5],
  ] as const) {
    assert.deepEqual(readDecimalInput(raw), { kind: 'value', value }, `"${raw}"`)
  }
})

test('campo em branco é "empty", não zero', () => {
  for (const raw of [null, undefined, '', '   ', '\t']) {
    assert.deepEqual(readDecimalInput(raw), { kind: 'empty' })
  }
})

test('entrada malformada ou ambígua é recusada em vez de lida pela metade', () => {
  for (const raw of [
    'abc', '1e', '1e2', '--5', '-', '-1', '+5', '1,5,2', '1.5.2', '1.234,5', '1,234.5', '1 5',
    '1,5mg', 'NaN', 'Infinity', ',', '.', '0x10', '1/2', '１,５',
  ]) {
    assert.deepEqual(readDecimalInput(raw), { kind: 'invalid' }, `"${raw}"`)
  }
})
