import assert from 'node:assert/strict'
import test from 'node:test'

import {
  buildChartData,
  buildReferenceMap,
  chartDataTable,
  comparativeChartSummary,
  formatChartNumber,
  referenceLineText,
  singleChartSummary,
} from '../../src/lib/lab-free/chart-text-alternative.ts'
import type { FreeLabExam } from '../../src/lib/lab-free/types.ts'

/**
 * ITER-005, AC16 (D14; especificação, seção 5.2): alternativa textual dos
 * gráficos da planilha. Só fatos dos dados (contagem, datas, valores e
 * referências digitadas): nenhuma tendência ou interpretação clínica.
 * Dados sintéticos.
 */

function exam(id: string, examDate: string, parameters: FreeLabExam['parameters']): FreeLabExam {
  return { id, patientId: 'p1', examDate, labName: '', parameters, createdAt: '2026-01-01T00:00:00Z' }
}

const EXAMS: FreeLabExam[] = [
  exam('e1', '2026-01-10', [
    { name: 'Creatinina', value: '1,2', unit: 'mg/dL', refMin: '0,5', refMax: '1,4' },
    { name: 'Ureia', value: '40', unit: 'mg/dL' },
  ]),
  exam('e2', '2026-02-10', [
    { name: 'Creatinina', value: 'texto', unit: 'mg/dL' },
    { name: 'Ureia', value: '55,5', unit: 'mg/dL', refMax: '60' },
  ]),
  exam('e3', '2026-03-10', [
    { name: 'Creatinina', value: '2', unit: 'mg/dL' },
  ]),
]

test('AC16: dados do gráfico vêm de parseLabNumber; ausentes não entram no ponto', () => {
  const data = buildChartData(EXAMS, ['Creatinina', 'Ureia'])
  assert.deepEqual(data, [
    { date: '2026-01-10', Creatinina: 1.2, Ureia: 40 },
    { date: '2026-02-10', Ureia: 55.5 },
    { date: '2026-03-10', Creatinina: 2 },
  ])
})

test('AC16: referência é a primeira faixa numérica digitada por parâmetro', () => {
  const refs = buildReferenceMap(EXAMS)
  assert.deepEqual(refs.get('Creatinina'), { min: 0.5, max: 1.4 })
  assert.deepEqual(refs.get('Ureia'), { min: undefined, max: 60 })
  assert.equal(refs.has('Fósforo'), false)

  const nonNumeric = buildReferenceMap([exam('x', '2026-01-01', [{ name: 'K', value: '4', unit: '', refMin: 'abc' }])])
  assert.equal(nonNumeric.has('K'), false)
})

test('AC16: números no formato pt-BR, sem agrupamento de milhar e sem arredondar', () => {
  assert.equal(formatChartNumber(1.2), '1,2')
  assert.equal(formatChartNumber(12500), '12500')
  assert.equal(formatChartNumber(0.000123), '0,000123')
  assert.equal(formatChartNumber(-3), '-3')
})

test('AC16: resumo de um gráfico diz quantidade de valores e intervalo de datas, sem interpretação', () => {
  const data = buildChartData(EXAMS, ['Creatinina'])
  assert.equal(
    singleChartSummary('Creatinina', data, { min: 0.5, max: 1.4 }),
    '2 valores entre 2026-01-10 e 2026-03-10. Linhas de referência: mínimo 0,5, máximo 1,4.',
  )
  assert.equal(singleChartSummary('Creatinina', data, null), '2 valores entre 2026-01-10 e 2026-03-10.')
  assert.equal(
    singleChartSummary('Ureia', buildChartData(EXAMS, ['Ureia']), { max: 60 }),
    '2 valores entre 2026-01-10 e 2026-02-10. Linha de referência: máximo 60.',
  )
  assert.equal(
    singleChartSummary('Ureia', buildChartData(EXAMS, ['Ureia']), { min: 10 }),
    '2 valores entre 2026-01-10 e 2026-02-10. Linha de referência: mínimo 10.',
  )
  assert.equal(singleChartSummary('Ureia', buildChartData(EXAMS.slice(1, 2), ['Ureia']), {}), '1 valor em 2026-02-10.')
  assert.equal(singleChartSummary('Fósforo', buildChartData(EXAMS, ['Fósforo']), null), 'Nenhum valor numérico registrado.')

  for (const text of [singleChartSummary('Creatinina', data, { min: 0.5, max: 1.4 })]) {
    assert.doesNotMatch(text, /alto|baixo|subindo|descendo|tend[eê]ncia|normal|anormal|piora|melhora/i)
  }
})

test('AC16: resumo do gráfico comparativo', () => {
  const data = buildChartData(EXAMS, ['Creatinina', 'Ureia', 'A', 'B'])
  assert.equal(
    comparativeChartSummary(['Creatinina', 'Ureia', 'A', 'B'], data),
    '4 parâmetros, 3 exames entre 2026-01-10 e 2026-03-10.',
  )
  assert.equal(comparativeChartSummary(['A'], []), '1 parâmetro, 0 exames.')
  assert.equal(comparativeChartSummary(['A', 'B'], data.slice(0, 1)), '2 parâmetros, 1 exame em 2026-01-10.')
})

test('AC16: tabela de dados mantém todas as datas e marca ausência com travessão', () => {
  const data = buildChartData(EXAMS, ['Creatinina', 'Ureia'])
  assert.deepEqual(chartDataTable(data, ['Creatinina', 'Ureia']), [
    { date: '2026-01-10', values: ['1,2', '40'] },
    { date: '2026-02-10', values: ['—', '55,5'] },
    { date: '2026-03-10', values: ['2', '—'] },
  ])
})

test('AC16: texto das linhas de referência na tabela', () => {
  assert.equal(referenceLineText({ min: 0.5, max: 1.4 }), 'Referência: mín. 0,5; máx. 1,4')
  assert.equal(referenceLineText({ max: 60 }), 'Referência: mín. —; máx. 60')
  assert.equal(referenceLineText(null), null)
  assert.equal(referenceLineText({}), null)
})
