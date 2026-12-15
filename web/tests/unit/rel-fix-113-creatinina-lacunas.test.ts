// REL-FIX-113 (B-165): duas lacunas de teste achadas pelo @qa no gate da REL-FIX-108 (B-30).
// Só teste: fixa o que o código já faz em `ira-form.ts` e `decimal-input.ts`, sem mudar nada.
// (1) TEST-RF108-01: na IRA, com a creatinina atual e a anterior com erro ao mesmo tempo, os
//     dois erros aparecem no mesmo envio (a anterior não espera a atual ficar certa).
// (2) TEST-RF108-02: a regra "três dígitos depois do ponto" vale só para os algarismos 0 a 9;
//     algarismos de outras escritas seguem recusados com o erro de hoje.
// Se o dono mudar uma dessas regras, este teste é editado por decisão, nunca apagado.
import assert from 'node:assert/strict'
import test from 'node:test'

import {
  CREATININE_UNIT_MESSAGE,
  readCreatinineInput,
  readDecimalInput,
} from '../../src/lib/forms/decimal-input.ts'
import { IRA_FORM_MESSAGES, parseIraForm } from '../../src/lib/forms/ira-form.ts'
import { IRIS_ERROR_MESSAGES, parseIrisForm } from '../../src/lib/iris-staging.ts'

// Amostras sintéticas, escritas como escape para não deixar caractere ambíguo no fonte.
const LARGURA_TOTAL = '\uff11.\uff12\uff10\uff10' // "1.200" com algarismos de largura total
const ARABE_INDICO = '\u0661.\u0662\u0660\u0660' // "1.200" com algarismos árabe-índicos

test('AC1: IRA com a creatinina atual e a anterior com erro mostra os dois erros no mesmo envio', () => {
  const casos: Array<[string, string]> = [
    ['', IRA_FORM_MESSAGES.creat],
    ['abc', IRA_FORM_MESSAGES.creat],
    ['1.200', CREATININE_UNIT_MESSAGE],
  ]
  for (const [creat, esperado] of casos) {
    assert.deepEqual(
      parseIraForm({ creat, showPrev: true, prevCreat: '1.200', hours: '24' }),
      { errors: { creat: esperado, prevCreat: CREATININE_UNIT_MESSAGE }, values: null },
      JSON.stringify(creat),
    )
  }
})

test('AC2: algarismos de outras escritas com ponto e três dígitos não entram na regra de mg/dL', () => {
  for (const raw of [LARGURA_TOTAL, ARABE_INDICO]) {
    assert.deepEqual(readCreatinineInput(raw), readDecimalInput(raw), JSON.stringify(raw))
    assert.deepEqual(readCreatinineInput(raw), { kind: 'invalid' }, JSON.stringify(raw))
  }
})

test('AC3: IRIS e IRA seguem dando o erro de hoje para algarismos de outras escritas', () => {
  assert.deepEqual(
    parseIrisForm({ species: 'cao', creatinina: LARGURA_TOTAL, sdma: null, upc: null, pressao: null }),
    { input: null, errors: { creatinina: IRIS_ERROR_MESSAGES.creatinina } },
  )
  assert.deepEqual(
    parseIraForm({ creat: LARGURA_TOTAL, showPrev: true, prevCreat: LARGURA_TOTAL, hours: '24' }),
    { errors: { creat: IRA_FORM_MESSAGES.creat, prevCreat: IRA_FORM_MESSAGES.malformed }, values: null },
  )
})
