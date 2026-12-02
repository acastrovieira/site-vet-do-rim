/**
 * Dados e alternativa textual dos gráficos da planilha laboratorial
 * (`components/ferramentas/lab-free/FreeChartsView.tsx`; ITER-005, AC16, D14;
 * especificação, seção 5.2).
 *
 * O gráfico e a alternativa usam a MESMA série (`buildChartData`), então a
 * tabela mostra exatamente os pontos plotados. Só fatos dos dados: contagem,
 * datas, valores e referências digitadas pelo usuário. Nenhuma tendência,
 * classificação ou interpretação clínica.
 */
import type { FreeLabExam } from './types'
import { parseLabNumber } from './reference-status.ts'

export type ChartPoint = Record<string, string | number> & { date: string }

export interface ChartReference {
  min?: number
  max?: number
}

export interface ChartTableRow {
  date: string
  /** Um valor por parâmetro, na ordem pedida; "—" quando a data não tem valor numérico. */
  values: string[]
}

const MISSING = '—'

/** Um ponto por exame, na ordem recebida; só valores numéricos completos entram. */
export function buildChartData(exams: readonly FreeLabExam[], params: readonly string[]): ChartPoint[] {
  return exams.map((exam) => {
    const point: ChartPoint = { date: exam.examDate }
    for (const param of params) {
      const parameter = exam.parameters.find((item) => item.name === param)
      if (parameter) {
        const value = parseLabNumber(parameter.value)
        if (value !== null) point[param] = value
      }
    }
    return point
  })
}

/** Primeira faixa numérica digitada para cada parâmetro (mesma regra das linhas Mín/Máx). */
export function buildReferenceMap(exams: readonly FreeLabExam[]): Map<string, ChartReference> {
  const map = new Map<string, ChartReference>()
  for (const exam of exams) {
    for (const parameter of exam.parameters) {
      if (!map.has(parameter.name) && (parameter.refMin || parameter.refMax)) {
        const minimum = parseLabNumber(parameter.refMin)
        const maximum = parseLabNumber(parameter.refMax)
        if (minimum !== null || maximum !== null) {
          map.set(parameter.name, {
            min: minimum ?? undefined,
            max: maximum ?? undefined,
          })
        }
      }
    }
  }
  return map
}

const NUMBER_FORMAT = new Intl.NumberFormat('pt-BR', { useGrouping: false, maximumFractionDigits: 20 })

/** Vírgula decimal e sem separador de milhar (na planilha, "12.500" é ambíguo). */
export function formatChartNumber(value: number): string {
  return NUMBER_FORMAT.format(value)
}

function plural(count: number, singular: string, pluralForm: string): string {
  return `${count} ${count === 1 ? singular : pluralForm}`
}

function dateRange(dates: readonly string[]): string {
  if (dates.length === 1) return ` em ${dates[0]}`
  return ` entre ${dates[0]} e ${dates[dates.length - 1]}`
}

function referenceSentence(reference: ChartReference | null): string {
  if (!reference) return ''
  const parts: string[] = []
  if (reference.min !== undefined) parts.push(`mínimo ${formatChartNumber(reference.min)}`)
  if (reference.max !== undefined) parts.push(`máximo ${formatChartNumber(reference.max)}`)
  if (parts.length === 0) return ''
  return ` ${parts.length === 1 ? 'Linha de referência' : 'Linhas de referência'}: ${parts.join(', ')}.`
}

/** Descrição acessível de um gráfico de parâmetro: "{n} valores entre {d1} e {d2}." */
export function singleChartSummary(
  param: string,
  data: readonly ChartPoint[],
  reference: ChartReference | null,
): string {
  const dates = data.filter((point) => typeof point[param] === 'number').map((point) => point.date)
  if (dates.length === 0) return 'Nenhum valor numérico registrado.'
  return `${plural(dates.length, 'valor', 'valores')}${dateRange(dates)}.${referenceSentence(reference)}`
}

/** Descrição acessível do gráfico comparativo: "{k} parâmetros, {n} exames entre {d1} e {d2}." */
export function comparativeChartSummary(params: readonly string[], data: readonly ChartPoint[]): string {
  const head = `${plural(params.length, 'parâmetro', 'parâmetros')}, ${plural(data.length, 'exame', 'exames')}`
  if (data.length === 0) return `${head}.`
  return `${head}${dateRange(data.map((point) => point.date))}.`
}

/** Linhas da tabela "Ver dados do gráfico": todas as datas, "—" onde não há valor. */
export function chartDataTable(data: readonly ChartPoint[], params: readonly string[]): ChartTableRow[] {
  return data.map((point) => ({
    date: point.date,
    values: params.map((param) => {
      const value = point[param]
      return typeof value === 'number' ? formatChartNumber(value) : MISSING
    }),
  }))
}

/** Texto das linhas de referência abaixo da tabela, ou `null` sem referência. */
export function referenceLineText(reference: ChartReference | null): string | null {
  if (!reference || (reference.min === undefined && reference.max === undefined)) return null
  const min = reference.min === undefined ? MISSING : formatChartNumber(reference.min)
  const max = reference.max === undefined ? MISSING : formatChartNumber(reference.max)
  return `Referência: mín. ${min}; máx. ${max}`
}
