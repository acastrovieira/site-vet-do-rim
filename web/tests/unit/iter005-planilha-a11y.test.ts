// ITER-005 AC13 e AC8: funções puras da planilha gratuita usadas pela acessibilidade.
// - src/lib/lab-free/chart-text-alternative.ts: tabela equivalente dos gráficos (FreeChartsView),
//   derivada dos mesmos exames e da mesma seleção (especificação §8.2).
// - src/lib/lab-free/reference-status.ts `findAmbiguousLabInputTarget`: onde está o número
//   ambíguo que `findAmbiguousLabInput` acusa (liga a mensagem ao campo, FreeExamForm).
// Dados sintéticos, sem PII.
import assert from 'node:assert/strict'
import test from 'node:test'

import {
  COMPARATIVE_CAPTION,
  EMPTY_CELL,
  REFERENCE_STATUS_TEXT,
  buildChartReferenceMap,
  comparativeReferences,
  comparativeRows,
  parameterRows,
  parameterTableCaption,
  parameterTitle,
  parameterUnit,
  referenceRangeText,
} from '../../src/lib/lab-free/chart-text-alternative.ts'
import { findAmbiguousLabInput, findAmbiguousLabInputTarget } from '../../src/lib/lab-free/reference-status.ts'
import type { FreeLabExam, LabParameter } from '../../src/lib/lab-free/types.ts'

function exam(id: string, examDate: string, parameters: LabParameter[]): FreeLabExam {
  return { id, patientId: 'PAT-1', examDate, labName: '', parameters, createdAt: `${examDate}T12:00:00.000Z` }
}

const exams: FreeLabExam[] = [
  exam('E1', '2026-01-10', [
    { name: 'Creatinina', value: '1,2', unit: 'mg/dL', refMin: '0,5', refMax: '1,4' },
    { name: 'Ureia', value: '40', unit: 'mg/dL' },
  ]),
  exam('E2', '2026-02-10', [
    { name: 'Creatinina', value: '2,1', unit: 'mg/dL', refMin: '0,5', refMax: '1,4' },
    { name: 'Fósforo', value: '5', unit: '', refMax: '6' },
  ]),
  exam('E3', '2026-03-10', [
    { name: 'Creatinina', value: ' ', unit: 'mg/dL' },
    { name: 'Ureia', value: 'Negativo', unit: 'mg/dL', refMin: '10' },
  ]),
]

test('AC13: referência do gráfico = a do primeiro exame com referência numérica (mesma das linhas Mín/Máx)', () => {
  const refs = buildChartReferenceMap(exams)
  assert.deepEqual(refs.get('Creatinina'), { min: 0.5, max: 1.4 })
  assert.deepEqual(refs.get('Fósforo'), { min: undefined, max: 6 })
  assert.deepEqual(refs.get('Ureia'), { min: 10, max: undefined })
  // Referência não numérica não entra; primeira válida prevalece.
  const odd = buildChartReferenceMap([
    exam('A', '2026-01-01', [{ name: 'X', value: '1', unit: '', refMin: 'abc', refMax: '' }]),
    exam('B', '2026-01-02', [{ name: 'X', value: '1', unit: '', refMin: '1', refMax: '2' }]),
    exam('C', '2026-01-03', [{ name: 'X', value: '1', unit: '', refMin: '9', refMax: '9' }]),
  ])
  assert.deepEqual(odd.get('X'), { min: 1, max: 2 })
})

test('AC13: unidade, título e legenda da tabela', () => {
  assert.equal(parameterUnit(exams, 'Creatinina'), 'mg/dL')
  assert.equal(parameterUnit(exams, 'Fósforo'), '')
  assert.equal(parameterUnit(exams, 'Inexistente'), '')
  assert.equal(parameterTitle('Creatinina', 'mg/dL'), 'Creatinina (mg/dL)')
  assert.equal(parameterTitle('Fósforo', '  '), 'Fósforo')
  assert.equal(parameterTableCaption('Creatinina', 'mg/dL'), 'Creatinina (mg/dL): valores por data de exame')
  assert.equal(COMPARATIVE_CAPTION, 'Evolução comparativa: valores por data de exame')
})

test('AC13: faixa de referência em texto, decimal com vírgula', () => {
  assert.equal(referenceRangeText({ min: 0.5, max: 1.4 }, 'mg/dL'), '0,5–1,4 mg/dL')
  assert.equal(referenceRangeText({ min: 10 }, 'mg/dL'), 'mínimo 10 mg/dL')
  assert.equal(referenceRangeText({ max: 6 }, ''), 'máximo 6')
  assert.equal(referenceRangeText({}, 'mg/dL'), null)
  assert.equal(referenceRangeText(null, 'mg/dL'), null)
  assert.equal(referenceRangeText(undefined, ''), null)
})

test('AC13: uma linha por exame, na ordem do eixo X, com valor como digitado e situação em texto', () => {
  assert.deepEqual(parameterRows(exams, 'Creatinina'), [
    { date: '2026-01-10', value: '1,2', status: REFERENCE_STATUS_TEXT.normal },
    { date: '2026-02-10', value: '2,1', status: REFERENCE_STATUS_TEXT.abnormal },
    { date: '2026-03-10', value: EMPTY_CELL, status: EMPTY_CELL },
  ])
  assert.deepEqual(parameterRows(exams, 'Ureia'), [
    { date: '2026-01-10', value: '40', status: REFERENCE_STATUS_TEXT.unavailable },
    { date: '2026-02-10', value: EMPTY_CELL, status: EMPTY_CELL },
    { date: '2026-03-10', value: 'Negativo', status: REFERENCE_STATUS_TEXT.unavailable },
  ])
  // Os textos de situação são os da tabela evolutiva da planilha.
  assert.deepEqual(REFERENCE_STATUS_TEXT, {
    abnormal: 'fora do intervalo de referência',
    normal: 'dentro do intervalo de referência informado',
    unavailable: 'intervalo de referência não informado ou inválido',
  })
})

test('AC13: modo comparativo acompanha a seleção (colunas = parâmetros selecionados, na ordem)', () => {
  assert.deepEqual(comparativeRows(exams, ['Ureia', 'Creatinina']), [
    { date: '2026-01-10', values: ['40', '1,2'] },
    { date: '2026-02-10', values: [EMPTY_CELL, '2,1'] },
    { date: '2026-03-10', values: ['Negativo', EMPTY_CELL] },
  ])
  assert.deepEqual(comparativeRows(exams, []), [
    { date: '2026-01-10', values: [] },
    { date: '2026-02-10', values: [] },
    { date: '2026-03-10', values: [] },
  ])
  const refs = buildChartReferenceMap(exams)
  assert.deepEqual(comparativeReferences(exams, ['Creatinina', 'Fósforo', 'Ureia', 'Sem dado'], refs), [
    'Creatinina: 0,5–1,4 mg/dL',
    'Fósforo: máximo 6',
    'Ureia: mínimo 10 mg/dL',
  ])
})

test('AC8: findAmbiguousLabInputTarget aponta o mesmo campo que findAmbiguousLabInput acusa', () => {
  const params: LabParameter[] = [
    { name: 'Creatinina', value: '1,2', unit: 'mg/dL' },
    { name: 'Plaquetas', value: '250000', unit: '/µL', refMin: '175.000', refMax: '500000' },
    { name: 'Leucócitos', value: '12.500', unit: '/µL' },
  ]
  assert.deepEqual(findAmbiguousLabInputTarget(params), { index: 1, field: 'refMin' })
  assert.match(findAmbiguousLabInput(params) ?? '', /Plaquetas/)
  assert.deepEqual(findAmbiguousLabInputTarget([params[2]]), { index: 0, field: 'value' })
  assert.deepEqual(
    findAmbiguousLabInputTarget([{ name: 'X', value: '1', unit: '', refMax: '1.000' }]),
    { index: 0, field: 'refMax' },
  )
  assert.equal(findAmbiguousLabInputTarget([params[0], { name: 'Urina', value: 'Negativo', unit: '' }]), null)
  assert.equal(findAmbiguousLabInputTarget([]), null)
})
