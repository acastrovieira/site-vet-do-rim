// CLIN-009 (QA gate da ITER-005): com `input type="number"` o navegador podia descartar a
// vírgula — "4,5" kg era registrado como 45 kg no controle de peso, e "1,5" na creatinina da
// calculadora de IRA virava 15. Os campos passam a ser de texto, lidos por `readDecimalInput`.
import assert from 'node:assert/strict'
import test from 'node:test'

import { readPositiveDecimal } from '../../src/lib/forms/decimal-input.ts'
import { IRA_FORM_MESSAGES, parseIraForm } from '../../src/lib/forms/ira-form.ts'

test('peso: vírgula e ponto dão o mesmo valor; fora da faixa ou malformado é recusado', () => {
  assert.equal(readPositiveDecimal('4,5', 200), 4.5)
  assert.equal(readPositiveDecimal('4.5', 200), 4.5)
  assert.equal(readPositiveDecimal('12,25', 200), 12.25)
  assert.equal(readPositiveDecimal(' 8,5 ', 200), 8.5)
  assert.equal(readPositiveDecimal('200', 200), 200)
  for (const bad of ['', '   ', null, undefined, '0', '0,0', '-4,5', '200,1', '4,5kg', '4,5,1', '1e2', 'abc']) {
    assert.equal(readPositiveDecimal(bad, 200), null, `"${bad}"`)
  }
  // Sem teto: só exige positivo.
  assert.equal(readPositiveDecimal('350', undefined), 350)
})

test('IRA: creatinina com vírgula é lida como decimal; vazia, zero ou malformada pede o valor', () => {
  const base = { showPrev: false, prevCreat: null, hours: null }
  assert.deepEqual(parseIraForm({ ...base, creat: '1,5' }), {
    errors: {}, values: { creat: 1.5, prevCreat: null, hours: null },
  })
  assert.deepEqual(parseIraForm({ ...base, creat: '1.5' }), parseIraForm({ ...base, creat: '1,5' }))
  assert.deepEqual(parseIraForm({ ...base, creat: '0,8' }).values, { creat: 0.8, prevCreat: null, hours: null })
  for (const bad of ['', null, '0', '0,0', '-1,5', '1e', '1,5,2', '3,8 mg/dL']) {
    assert.deepEqual(parseIraForm({ ...base, creat: bad }), {
      errors: { creat: 'Informe a creatinina sérica atual' }, values: null,
    }, `creat="${bad}"`)
  }
  assert.equal(IRA_FORM_MESSAGES.creat, 'Informe a creatinina sérica atual')
})

test('IRA: creatinina anterior e intervalo — vírgula decimal, em branco como antes, malformado é erro', () => {
  const ok = parseIraForm({ creat: '2,1', showPrev: true, prevCreat: '1,2', hours: '24' })
  assert.deepEqual(ok, { errors: {}, values: { creat: 2.1, prevCreat: 1.2, hours: 24 } })

  // Em branco: mesmo valor que o `parseFloat('')` de antes entregava ao motor (NaN = sem dado).
  const blank = parseIraForm({ creat: '2,1', showPrev: true, prevCreat: '', hours: null })
  assert.deepEqual(blank.errors, {})
  assert.ok(blank.values)
  assert.ok(Number.isNaN(blank.values.prevCreat))
  assert.ok(Number.isNaN(blank.values.hours))

  // Seção fechada: os dois campos não entram (null), mesmo que tenham texto.
  assert.deepEqual(parseIraForm({ creat: '2', showPrev: false, prevCreat: 'x', hours: 'y' }).values, {
    creat: 2, prevCreat: null, hours: null,
  })

  for (const bad of ['1e', '-1,2', '1,2,3', '24h']) {
    assert.deepEqual(parseIraForm({ creat: '2', showPrev: true, prevCreat: bad, hours: bad }), {
      errors: { prevCreat: 'Resultado não é válido', hours: 'Resultado não é válido' }, values: null,
    }, bad)
  }
})
