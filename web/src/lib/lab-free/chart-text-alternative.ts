// ITER-005 AC13: alternativa textual dos gráficos da planilha gratuita (FreeChartsView).
// Funções puras que derivam, dos mesmos exames e da mesma seleção do gráfico, as tabelas
// equivalentes (data, valor, unidade, situação e faixa de referência). Sem React e sem DOM.
// Especificação: docs/ux/especificacao-contraste-e-field.md §8.2.
import type { FreeLabExam } from './types'
import { getLabReferenceStatus, parseLabNumber, type LabReferenceStatus } from './reference-status.ts'

export type ChartReference = { min?: number; max?: number }

/** Situação em texto: os mesmos textos da tabela evolutiva da planilha (FreeEvolutionTable). */
export const REFERENCE_STATUS_TEXT: Record<LabReferenceStatus, string> = {
  abnormal: 'fora do intervalo de referência',
  normal: 'dentro do intervalo de referência informado',
  unavailable: 'intervalo de referência não informado ou inválido',
}

/** Marca de célula sem dado (igual à da tabela evolutiva). */
export const EMPTY_CELL = '—'

export const COMPARATIVE_CAPTION = 'Evolução comparativa: valores por data de exame'

/**
 * Referência por parâmetro usada nas linhas "Mín"/"Máx" do gráfico: a do primeiro exame
 * (na ordem recebida) que tem referência numérica para ele.
 */
export function buildChartReferenceMap(exams: readonly FreeLabExam[]): Map<string, ChartReference> {
  const map = new Map<string, ChartReference>()
  for (const exam of exams) {
    for (const p of exam.parameters) {
      if (!map.has(p.name) && (p.refMin || p.refMax)) {
        const minimum = parseLabNumber(p.refMin)
        const maximum = parseLabNumber(p.refMax)
        if (minimum !== null || maximum !== null) {
          map.set(p.name, {
            min: minimum ?? undefined,
            max: maximum ?? undefined,
          })
        }
      }
    }
  }
  return map
}

/** Unidade do parâmetro: a do primeiro exame que o contém (como o título do gráfico). */
export function parameterUnit(exams: readonly FreeLabExam[], param: string): string {
  return exams.flatMap((e) => e.parameters).find((p) => p.name === param)?.unit ?? ''
}

/** "{parâmetro} ({unidade})", ou só o parâmetro quando não há unidade. */
export function parameterTitle(param: string, unit: string): string {
  return unit.trim() ? `${param} (${unit.trim()})` : param
}

const numberFormat = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 6 })

/** Faixa de referência em texto ("1,4–2,8 mg/dL"), ou null quando não há referência. */
export function referenceRangeText(reference: ChartReference | null | undefined, unit: string): string | null {
  if (!reference) return null
  const { min, max } = reference
  let range: string
  if (min !== undefined && max !== undefined) range = `${numberFormat.format(min)}–${numberFormat.format(max)}`
  else if (min !== undefined) range = `mínimo ${numberFormat.format(min)}`
  else if (max !== undefined) range = `máximo ${numberFormat.format(max)}`
  else return null
  return unit.trim() ? `${range} ${unit.trim()}` : range
}

/** Legenda da tabela de um parâmetro. */
export function parameterTableCaption(param: string, unit: string): string {
  return `${parameterTitle(param, unit)}: valores por data de exame`
}

export type ParameterRow = { date: string; value: string; status: string }

/**
 * Uma linha por exame, na ordem do eixo X do gráfico: data do exame, valor como digitado
 * e situação em relação à referência do próprio exame; "—" quando o exame não tem o parâmetro.
 */
export function parameterRows(exams: readonly FreeLabExam[], param: string): ParameterRow[] {
  return exams.map((exam) => {
    const parameter = exam.parameters.find((p) => p.name === param)
    const value = parameter?.value.trim() ?? ''
    if (!parameter || value === '') return { date: exam.examDate, value: EMPTY_CELL, status: EMPTY_CELL }
    return { date: exam.examDate, value, status: REFERENCE_STATUS_TEXT[getLabReferenceStatus(parameter)] }
  })
}

export type ComparativeRow = { date: string; values: string[] }

/** Modo comparativo: uma linha por exame e uma coluna por parâmetro selecionado. */
export function comparativeRows(exams: readonly FreeLabExam[], params: readonly string[]): ComparativeRow[] {
  return exams.map((exam) => ({
    date: exam.examDate,
    values: params.map((param) => {
      const value = exam.parameters.find((p) => p.name === param)?.value.trim() ?? ''
      return value === '' ? EMPTY_CELL : value
    }),
  }))
}

/** Lista "Referências:" do modo comparativo: só os parâmetros que têm referência. */
export function comparativeReferences(
  exams: readonly FreeLabExam[],
  params: readonly string[],
  references: ReadonlyMap<string, ChartReference>,
): string[] {
  return params.flatMap((param) => {
    const text = referenceRangeText(references.get(param), parameterUnit(exams, param))
    return text ? [`${param}: ${text}`] : []
  })
}
