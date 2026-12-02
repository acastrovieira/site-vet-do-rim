'use client'

import { useState, useMemo, useId } from 'react'
import type { FreeLabExam } from '@/lib/lab-free/types'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine, Legend,
} from 'recharts'
import { Check, TrendingUp } from 'lucide-react'
import { useTheme } from 'next-themes'
import { parseLabNumber } from '@/lib/lab-free/reference-status'
import {
  buildChartData,
  buildReferenceMap,
  chartDataTable,
  comparativeChartSummary,
  referenceLineText,
  singleChartSummary,
  type ChartPoint,
  type ChartReference,
} from '@/lib/lab-free/chart-text-alternative'

interface Props {
  exams: FreeLabExam[]
}

const LIGHT_PALETTE = ['#1A2E5A', '#0d9488', '#8E7020', '#dc2626', '#7c3aed', '#db2777', '#0f766e', '#ea580c']
const DARK_PALETTE = ['#7DC4F9', '#5eead4', '#D8C8A4', '#fca5a5', '#c4b5fd', '#f9a8d4', '#2dd4bf', '#fdba74']
// ITER-005 (T18): rótulos e linhas Mín/Máx com contraste AA sobre o cartão
// (claro amber-700/red-700; escuro amber-300/red-300).
const REFERENCE_COLORS = {
  light: { min: '#BB4D00', max: '#C10007' },
  dark: { min: '#FFD230', max: '#FFA2A2' },
}

/**
 * Wrapper que remonta o componente interno quando allParams muda.
 * Isso evita useEffect + setState e refs durante render.
 */
export function FreeChartsView({ exams }: Props) {
  const allParams = useMemo(() => {
    const s = new Set<string>()
    exams.forEach(e =>
      e.parameters.forEach(p => {
        if (parseLabNumber(p.value) !== null) s.add(p.name)
      })
    )
    return Array.from(s).sort()
  }, [exams])

  // key based on allParams content forces re-mount when params change
  const paramsKey = allParams.join(',')

  return <FreeChartsViewInner key={paramsKey} exams={exams} allParams={allParams} />
}

function FreeChartsViewInner({ exams, allParams }: { exams: FreeLabExam[]; allParams: string[] }) {
  const [selected, setSelected] = useState<string[]>(allParams.slice(0, 3))
  const { resolvedTheme } = useTheme()
  const baseId = useId()
  const isDark = resolvedTheme === 'dark'
  const palette = isDark ? DARK_PALETTE : LIGHT_PALETTE
  const referenceColors = isDark ? REFERENCE_COLORS.dark : REFERENCE_COLORS.light
  const gridColor = isDark ? 'rgba(172,197,231,0.14)' : '#e2e8f0'
  const axisColor = isDark ? '#7A9BC8' : '#64748b'
  const tooltipStyle = {
    borderRadius: 12,
    border: `1px solid ${isDark ? 'rgba(200,169,122,0.2)' : '#e2e8f0'}`,
    backgroundColor: isDark ? '#0F2244' : '#ffffff',
    color: isDark ? '#D5E2F3' : '#1e293b',
    fontSize: 12,
  }

  // Mesma série para o gráfico e para a alternativa textual (AC16).
  const chartData = useMemo(() => buildChartData(exams, selected), [exams, selected])
  const refMap = useMemo(() => buildReferenceMap(exams), [exams])

  function getRef(param: string) {
    return refMap.get(param) ?? null
  }

  if (exams.length < 2) {
    return (
      <div className="rounded-2xl border border-slate-100 bg-white p-12 text-center shadow-sm dark:border-white/10 dark:bg-[#0F2244]">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50">
          <TrendingUp className="h-6 w-6 text-brand-300" />
        </div>
        <p className="font-semibold text-slate-600 dark:text-science-100">Gráficos disponíveis a partir de 2 exames</p>
        <p className="mt-1 text-sm text-muted">Adicione mais exames para visualizar a evolução.</p>
      </div>
    )
  }

  const selectorLabelId = `${baseId}-parametros`

  return (
    <div className="space-y-6">
      {/* Parameter selector */}
      <div>
        <p id={selectorLabelId} className="mb-3 text-xs font-bold uppercase tracking-wider text-muted">Parâmetros</p>
        <div role="group" aria-labelledby={selectorLabelId} className="flex flex-wrap gap-2">
          {allParams.map((p, i) => {
            const isSelected = selected.includes(p)
            const seriesIndex = selected.indexOf(p)
            // A amostra usa a cor da série no gráfico (individual ou comparativo).
            const swatch = palette[(isSelected ? seriesIndex : i) % palette.length]
            return (
              <button
                key={p}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setSelected(s => (s.includes(p) ? s.filter(x => x !== p) : [...s, p]))}
                className={`inline-flex max-w-full items-center gap-1.5 break-all rounded-full border px-3 py-1.5 text-left text-xs font-semibold transition-all ${
                  isSelected
                    ? 'border-2 bg-white text-(--text-heading) shadow-sm dark:bg-[#0F2244]'
                    : 'border-slate-200 bg-white text-muted hover:border-brand-300 dark:border-white/10 dark:bg-white/5 dark:text-science-200 dark:hover:border-gold-400/30'
                }`}
                style={isSelected ? { borderColor: swatch } : {}}
              >
                {isSelected ? (
                  <Check className="h-3.5 w-3.5 shrink-0" style={{ color: swatch }} aria-hidden />
                ) : (
                  <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full border border-slate-300 dark:border-white/30" aria-hidden />
                )}
                {p}
              </button>
            )
          })}
        </div>
      </div>

      {/* Charts */}
      {selected.length === 0 ? (
        <div className="rounded-2xl border border-slate-100 bg-white p-8 text-center shadow-sm dark:border-white/10 dark:bg-[#0F2244]">
          <p className="text-muted">Selecione ao menos um parâmetro acima.</p>
        </div>
      ) : selected.length <= 3 ? (
        <div className="space-y-5">
          {selected.map((param, ci) => {
            const refs = getRef(param)
            const unit = exams.flatMap(e => e.parameters).find(p => p.name === param)?.unit ?? ''
            const color = palette[ci % palette.length]
            const chartTitle = `${param}${unit ? ` (${unit})` : ''}`
            const summary = singleChartSummary(param, chartData, refs)
            const titleId = `${baseId}-grafico-${ci}-titulo`
            const summaryId = `${baseId}-grafico-${ci}-resumo`
            return (
              <figure
                key={param}
                aria-labelledby={titleId}
                aria-describedby={summaryId}
                className="m-0 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#0F2244]"
              >
                <h4 id={titleId} className="break-all font-semibold text-slate-800 dark:text-white">
                  {param}
                  {unit && <span className="ml-2 text-sm font-normal text-muted">({unit})</span>}
                </h4>
                <p id={summaryId} className="mb-4 mt-1 text-xs text-muted">{summary}</p>
                <ResponsiveContainer width="100%" height={220}>
                  <LineChart
                    data={chartData}
                    margin={{ top: 8, right: 16, left: 0, bottom: 0 }}
                    title={chartTitle}
                    desc={summary}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={tooltipStyle}
                      labelStyle={{ fontWeight: 600, color: isDark ? '#D5E2F3' : '#1e293b' }}
                    />
                    {refs?.min !== undefined && (
                      <ReferenceLine
                        y={refs.min} stroke={referenceColors.min} strokeDasharray="4 3"
                        label={{ value: 'Mín', fontSize: 10, fill: referenceColors.min, position: 'insideTopRight' }}
                      />
                    )}
                    {refs?.max !== undefined && (
                      <ReferenceLine
                        y={refs.max} stroke={referenceColors.max} strokeDasharray="4 3"
                        label={{ value: 'Máx', fontSize: 10, fill: referenceColors.max, position: 'insideBottomRight' }}
                      />
                    )}
                    <Line
                      type="monotone" dataKey={param} stroke={color} strokeWidth={2.5}
                      dot={{ r: 4, fill: color, strokeWidth: 2, stroke: 'white' }}
                      activeDot={{ r: 6, strokeWidth: 0 }} connectNulls={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
                <ChartDataDetails
                  caption={`${param}: valores por data`}
                  columns={[`Valor${unit ? ` (${unit})` : ''}`]}
                  params={[param]}
                  data={chartData}
                  reference={refs}
                />
              </figure>
            )
          })}
        </div>
      ) : (
        (() => {
          const titleId = `${baseId}-comparativo-titulo`
          const summaryId = `${baseId}-comparativo-resumo`
          const chartTitle = 'Evolução Comparativa'
          const summary = comparativeChartSummary(selected, chartData)
          return (
            <figure
              aria-labelledby={titleId}
              aria-describedby={summaryId}
              className="m-0 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#0F2244]"
            >
              <h4 id={titleId} className="font-semibold text-slate-800 dark:text-white">{chartTitle}</h4>
              <p id={summaryId} className="mb-4 mt-1 text-xs text-muted">{summary}</p>
              <ResponsiveContainer width="100%" height={320}>
                <LineChart
                  data={chartData}
                  margin={{ top: 8, right: 16, left: 0, bottom: 0 }}
                  title={chartTitle}
                  desc={summary}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend
                    wrapperStyle={{ fontSize: 11, paddingTop: 12, color: axisColor }}
                    formatter={(value) => {
                      const label = String(value)
                      return label.length > 28 ? `${label.slice(0, 27)}…` : label
                    }}
                  />
                  {selected.map((param, i) => (
                    <Line
                      key={param} type="monotone" dataKey={param}
                      stroke={palette[i % palette.length]} strokeWidth={2.5}
                      dot={{ r: 3, strokeWidth: 0 }} connectNulls={false}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
              <ChartDataDetails
                caption="Evolução comparativa: valores por data"
                columns={selected}
                params={selected}
                data={chartData}
                reference={null}
              />
            </figure>
          )
        })()
      )}
    </div>
  )
}

/** Tabela de dados do gráfico, recolhível (AC16, D14): mesmos pontos, datas e valores. */
function ChartDataDetails({
  caption,
  columns,
  params,
  data,
  reference,
}: {
  caption: string
  columns: string[]
  params: string[]
  data: ChartPoint[]
  reference: ChartReference | null
}) {
  const rows = chartDataTable(data, params)
  const referenceText = referenceLineText(reference)
  return (
    <details className="mt-4 rounded-xl border border-slate-100 dark:border-white/10">
      <summary className="cursor-pointer rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 dark:text-science-100">
        Ver dados do gráfico
      </summary>
      <div className="overflow-x-auto px-3 pb-3">
        <table className="w-full border-collapse text-xs">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-b border-slate-100 dark:border-white/10">
              <th scope="col" className="py-1.5 pr-3 text-left font-semibold text-slate-700 dark:text-science-100">Data</th>
              {columns.map((column) => (
                <th scope="col" key={column} className="py-1.5 pr-3 text-left font-semibold text-slate-700 dark:text-science-100">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={`${row.date}-${index}`} className="border-b border-slate-50 last:border-0 dark:border-white/5">
                <th scope="row" className="py-1.5 pr-3 text-left font-normal text-slate-700 dark:text-science-100">{row.date}</th>
                {row.values.map((value, valueIndex) => (
                  <td key={params[valueIndex]} className="py-1.5 pr-3 text-slate-800 dark:text-white">{value}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {referenceText && <p className="mt-2 text-xs text-muted">{referenceText}</p>}
      </div>
    </details>
  )
}
