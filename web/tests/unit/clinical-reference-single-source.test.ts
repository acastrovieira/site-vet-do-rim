import test from 'node:test'
import assert from 'node:assert/strict'
import * as referenceValues from '../../src/lib/lab/reference-values.ts'
import { ALL_LAB_KEYS } from '../../src/lib/lab/transform-laudo-data.ts'
import { assessLaboratoryReference } from '../../src/lib/lab/canonical-observation.ts'

/**
 * Fonte única de faixas de referência — story ITER-001, AC5.
 *
 * Decisão D1 do dono (2026-12-01): nenhuma faixa fixa aprovada. Vale só a
 * faixa impressa no próprio laudo. Logo, o código TypeScript não pode carregar
 * faixa de normalidade fora da biblioteca versionada, e a biblioteca segue em
 * rascunho, sem consumidor. Mudar qualquer ponto abaixo exige nova decisão
 * registrada na story.
 */

test('ITER-001 AC5: the legacy catalog no longer carries reference intervals [comportamento]', () => {
  for (const removed of ['CANINE_REF', 'FELINE_REF', 'getRefForSpecies']) {
    assert.equal(removed in referenceValues, false, `${removed} voltou a ser exportado`)
  }
})

test('ITER-001 AC5: label and category metadata survive for every lab key', () => {
  for (const key of ALL_LAB_KEYS) {
    assert.ok(referenceValues.LAB_PARAMETER_METADATA[key].label, key)
    assert.ok(
      referenceValues.CATEGORY_ORDER.includes(referenceValues.getCategoryForLabKey(key)),
      key,
    )
  }
  assert.equal(referenceValues.getCategoryForLabKey('creatinina'), 'Bioquímica Renal')
  assert.equal(referenceValues.getCategoryForLabKey('hemacias'), 'Série Vermelha')
  assert.equal(referenceValues.getCategoryForLabKey('alt_tgp'), 'Bioquímica Hepática')
})

test('ITER-001 AC5 golden cases: urea and creatinine are classified only against the printed interval', () => {
  const printed = (value: number, min: number, max: number, text: string) => assessLaboratoryReference({
    value,
    measurementUnit: 'mg/dL',
    referenceMin: min,
    referenceMax: max,
    referenceText: text,
    referenceUnit: 'mg/dL',
    referenceSource: 'laboratory_report',
  })
  const withoutInterval = (value: number) => assessLaboratoryReference({
    value,
    measurementUnit: 'mg/dL',
    referenceMin: null,
    referenceMax: null,
    referenceText: null,
    referenceUnit: null,
    referenceSource: 'not_provided',
  })

  assert.equal(printed(2.1, 0.5, 1.8, '0,5 - 1,8').status, 'above')
  assert.equal(printed(85, 21, 60, '21 - 60').status, 'above')
  assert.equal(printed(1.2, 0.5, 1.8, '0,5 - 1,8').status, 'within')
  assert.equal(withoutInterval(2.1).status, 'not_classified')
  assert.equal(withoutInterval(85).status, 'not_classified')
  // Faixa vinda de catálogo, e não do laudo, continua sem classificar.
  assert.deepEqual(
    assessLaboratoryReference({
      value: 85,
      measurementUnit: 'mg/dL',
      referenceMin: 21,
      referenceMax: 60,
      referenceText: '21 - 60',
      referenceUnit: 'mg/dL',
      referenceSource: 'legacy_catalog',
    }),
    { status: 'not_classified', reason: 'reference_not_from_report' },
  )
})
