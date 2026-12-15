// REL-FIX-108 (B-30, CLIN-010 do QA gate da ITER-005): creatinina copiada de laudo em µmol/L
// com ponto de milhar ("1.200") era lida como 1,2 mg/dL. Decisão do dono (2026-12-15):
// "recusar creatinina com três dígitos depois do ponto e pedir o valor em mg/dL".
// Só os três campos de creatinina (IRIS; IRA atual e anterior) mudam; o leitor compartilhado
// (peso, UPC, SDMA, pressão, horas, eletrólitos) fica como estava.
import assert from 'node:assert/strict'
import test from 'node:test'

import {
  CREATININE_UNIT_MESSAGE,
  readCreatinineInput,
  readDecimalInput,
  readPositiveDecimal,
} from '../../src/lib/forms/decimal-input.ts'
import { readPositiveField } from '../../src/lib/forms/eletrolitos-form.ts'
import { IRA_FORM_MESSAGES, parseIraForm } from '../../src/lib/forms/ira-form.ts'
import { readPesoPaciente } from '../../src/lib/forms/paciente-form.ts'
import { IRIS_ERROR_MESSAGES, parseIrisForm } from '../../src/lib/iris-staging.ts'

// Amostras sintéticas.
const REFUSED = [
  '1.200', '0.950', '12.345', '10.000', '30.500', '01.200', '.200', '0.000', ' 1.200 ', '1.200\u00a0',
]

const UNCHANGED = [
  '1,200', '1.20', '1.2000', '1.5', '1,5', ',500', '1', '12', '1200',
  '+1.200', '-1.200', '1.200,5', '1.200.', '1 200', '', null, undefined,
  // Lista de malformados de decimal-input.test.ts.
  'abc', '1e', '1e2', '--5', '-', '-1', '+5', '1,5,2', '1.5.2', '1.234,5', '1,234.5', '1 5',
  '1,5mg', 'NaN', 'Infinity', ',', '.', '0x10', '1/2', '１,５',
]

const iris = (species: string, creatinina: string) =>
  parseIrisForm({ species, creatinina, sdma: null, upc: null, pressao: null })

test('AC1: creatinina com exatamente três dígitos depois do ponto é recusada', () => {
  for (const raw of REFUSED) {
    assert.deepEqual(readCreatinineInput(raw), { kind: 'thousands' }, JSON.stringify(raw))
  }
})

test('AC2: fora da regra, o leitor de creatinina é igual ao leitor compartilhado', () => {
  for (const raw of UNCHANGED) {
    assert.deepEqual(readCreatinineInput(raw), readDecimalInput(raw), JSON.stringify(raw))
  }
  assert.deepEqual(readDecimalInput('1.500'), { kind: 'value', value: 1.5 })
  assert.deepEqual(readDecimalInput('1.200'), { kind: 'value', value: 1.2 })
})

test('AC3: IRIS recusa a creatinina com três dígitos depois do ponto e pede mg/dL', () => {
  for (const species of ['cao', 'gato']) {
    for (const creatinina of ['1.200', '0.950', '12.345', '30.500', '0.000']) {
      assert.deepEqual(
        iris(species, creatinina),
        { input: null, errors: { creatinina: CREATININE_UNIT_MESSAGE } },
        `${species} ${creatinina}`,
      )
    }
  }
  assert.equal(iris('cao', '1,5').input?.creatininaMgDl, 1.5)
  assert.equal(iris('cao', '1.5').input?.creatininaMgDl, 1.5)
  assert.equal(iris('cao', '30').input?.creatininaMgDl, 30)
  assert.equal(iris('gato', '1,200').input?.creatininaMgDl, 1.2)
  assert.deepEqual(iris('cao', '30.1'), {
    input: null,
    errors: { creatinina: 'Creatinina inválida (0–30 mg/dL)' },
  })
  assert.equal(IRIS_ERROR_MESSAGES.creatinina, 'Creatinina inválida (0–30 mg/dL)')
})

test('AC4: IRA recusa creatinina atual e anterior com três dígitos depois do ponto', () => {
  assert.deepEqual(
    parseIraForm({ creat: '1.200', showPrev: false, prevCreat: null, hours: null }),
    { errors: { creat: CREATININE_UNIT_MESSAGE }, values: null },
  )
  assert.deepEqual(
    parseIraForm({ creat: '0.000', showPrev: false, prevCreat: null, hours: null }),
    { errors: { creat: CREATININE_UNIT_MESSAGE }, values: null },
  )
  assert.deepEqual(
    parseIraForm({ creat: '2', showPrev: true, prevCreat: '1.200', hours: '24' }),
    { errors: { prevCreat: CREATININE_UNIT_MESSAGE }, values: null },
  )
  assert.deepEqual(
    parseIraForm({ creat: '2', showPrev: true, prevCreat: '0.000', hours: '24' }),
    { errors: { prevCreat: CREATININE_UNIT_MESSAGE }, values: null },
  )
  // Seção fechada: a creatinina anterior é ignorada, como hoje.
  const closed = parseIraForm({ creat: '2', showPrev: false, prevCreat: '1.200', hours: null })
  assert.deepEqual(closed, { errors: {}, values: { creat: 2, prevCreat: null, hours: null } })
  // Mensagens de hoje seguem para vazio e malformado.
  assert.deepEqual(
    parseIraForm({ creat: '', showPrev: true, prevCreat: '1,5,2', hours: '24' }).errors,
    { creat: IRA_FORM_MESSAGES.creat, prevCreat: IRA_FORM_MESSAGES.malformed },
  )
  assert.deepEqual(
    parseIraForm({ creat: '1,200', showPrev: true, prevCreat: '1,200', hours: '24' }).values,
    { creat: 1.2, prevCreat: 1.2, hours: 24 },
  )
})

test('AC5: campos que não são de creatinina leem "1.200"/"1.500" como antes', () => {
  assert.equal(readPositiveDecimal('1.500', 200), 1.5)
  assert.equal(
    parseIraForm({ creat: '2', showPrev: true, prevCreat: '1', hours: '1.200' }).values?.hours,
    1.2,
  )
  const input = parseIrisForm({
    species: 'cao', creatinina: '2', sdma: '1.200', upc: '1.200', pressao: '1.200',
  }).input
  assert.deepEqual(
    [input?.sdmaMcgDl, input?.upcRatio, input?.pressaoSistolicaMmhg],
    [1.2, 1.2, 1.2],
  )
  assert.deepEqual(readPesoPaciente('4.125'), { kind: 'value', value: 4.125 })
  assert.deepEqual(readPositiveField('1.200'), { value: 1.2 })
})

test('AC6: mensagem aprovada pelo @ux-design-expert, sem número nem conversão', () => {
  assert.equal(
    CREATININE_UNIT_MESSAGE,
    'Esse valor pode estar em \u00b5mol/L. Confira a unidade no laudo e informe o valor em mg/dL.',
  )
  assert.match(CREATININE_UNIT_MESSAGE, /mg\/dL/)
  assert.doesNotMatch(CREATININE_UNIT_MESSAGE, /\d|converter|fator|\u00d7|\u00f7/i)
})
