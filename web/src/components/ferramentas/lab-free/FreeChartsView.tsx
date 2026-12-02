'use client'

import { useState, useMemo } from 'react'
import type { FreeLabExam } from '@/lib/lab-free/types'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine, Legend,
} from 'recharts'
import { Check, TrendingUp } from 'lucide-react'
import { useTheme } from 'next-themes'
import { parseLabNumber } from '@/lib/lab-free/reference-status'
import {
  COMPARATIVE_CAPTION,
  buildChartReferenceMap,
  comparativeReferences,
  comparativeRows,
  parameterRows,
  parameterTableCaption,
  parameterTitle,
  parameterUnit,
  referenceRangeText,
} from '@/lib/lab-free/chart-text-alternative'

interface Props {
  exams: FreeLabExam[]
}

const LIGHT_PALETTE = ['#1A2E5A', '#0d9488', '#8E7020', '#dc2626', '#7c3aed', '#db2777', '#0f766e', '#ea580c']
const DARK_PALETTE = ['#7DC4F9', '#5eead4', '#D8C8A4', '#fca5a5', '#c4b5fd', '#f9a8d4', '#2dd4bf', '#fdba74']
/** Traço por série no comparativo: a cor não é o único indicador (WCAG 1.4.1). */
const SERIES_DASHES = ['', '6 3', '2 3', '8 3 2 3', '12 4', '4 4', '1 3', '10 3 3 3']

/**
 * Rótulos "Mín"/"Máx" das linhas de referência (texto, ≥ 4,5:1 sobre o cartão; tabela 22 da
 * especificação; medido em tests/unit/iter005-contraste-ferramentas.test.ts).
 */
const REF_LABEL_COLORS = {
  light: { min: '#BB4D00', max: '#C10007' },
  dark: { min: '#F59E0B', max: '#FF6467' },
}

/** Botão de parâmetro escolhido: estilo único por classe (sem cor por `style`, CSP). */
const PARAM_SELECTED_CLASS =
  'border-brand-600 bg-brand-600 text-white shadow-sm dark:border-gold-400 dark:bg-gold-400 dark:text-navy-900'
const PARAM_IDLE_CLASS =
  'border-slate-200 bg-white text-slate-500 hover:border-brand-300 dark:border-white/10 dark:bg-white/5 dark:text-science-200 dark:hover:border-gold-400/30'

const TABLE_CLASS = 'mt-3 w-full text-left text-xs'
const CAPTION_CLASS = 'mb-2 text-left text-xs text-slate-600 dark:text-science-200'
const TH_CLASS = 'border-b border-slate-200 px-2 py-1.5 font-semibold text-slate-700 dark:border-white/10 dark:text-science-100'
const TD_CLASS = 'border-b border-slate-100 px-2 py-1.5 text-slate-700 dark:border-white/5 dark:text-science-100'
const SUMMARY_CLASS =
  'inline-flex min-h-11 cursor-pointer items-center rounded-lg px-2 text-sm font-semibold text-brand-600 underline underline-offset-2 ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ' +
  'dark:text-gold-400 dark:focus-visible:ring-gold-400 dark:focus-visible:ring-offset-[#0F2244]'
const DATA_TOGGLE_TEXT = 'Ver dados do gráfico em tabela'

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
  const isDark = resolvedTheme === 'dark'
  const palette = isDark ? DARK_PALETTE : LIGHT_PALETTE
  const gridColor = isDark ? 'rgba(172,197,231,0.14)' : '#e2e8f0'
  const axisColor = isDark ? '#7A9BC8' : '#64748b'
  const tooltipStyle = {
    borderRadius: 12,
    border: `1px solid ${isDark ? 'rgba(200,169,122,0.2)' : '#e2e8f0'}`,
    backgroundColor: isDark ? '#0F2244' : '#ffffff',
    color: isDark ? '#D5E2F3' : '#1e293b',
    fontSize: 12,
  }

  const chartData = useMemo(
    () =>
      exams.map(exam => {
        const pt: Record<string, string | number> = { date: exam.examDate }
        for (const param of selected) {
          const p = exam.parameters.find(par => par.name === param)
          if (p) {
            const v = parseLabNumber(p.value)
            if (v !== null) pt[param] = v
          }
        }
        return pt
      }),
    [exams, selected]
  )

  const refMap = useMemo(() => buildChartReferenceMap(exams), [exams])
  const refLabelColors = isDark ? REF_LABEL_COLORS.dark : REF_LABEL_COLORS.light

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
        <p className="mt-1 text-sm text-slate-400 dark:text-science-400">Adicione mais exames para visualizar a evolução.</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Parameter selector: grupo nomeado, botões aria-pressed com ícone além da cor */}
      <div>
        <p id="free-charts-params-label" className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-science-400">Parâmetros</p>
        <div className="flex flex-wrap gap-2" role="group" aria-labelledby="free-charts-params-label">
          {allParams.map(p => {
            const isSelected = selected.includes(p)
            return (
              <button
                key={p}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setSelected(s => (s.includes(p) ? s.filter(x => x !== p) : [...s, p]))}
                className={`inline-flex max-w-full items-center gap-1 break-all rounded-full border px-3 py-1.5 text-left text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 dark:focus-visible:ring-gold-400 dark:focus-visible:ring-offset-[#0F2244] ${
                  isSelected ? PARAM_SELECTED_CLASS : PARAM_IDLE_CLASS
                }`}
              >
                {isSelected && <Check className="h-3 w-3 shrink-0" aria-hidden />}
                {p}
              </button>
            )
          })}
        </div>
      </div>

      {/* Charts: cada gráfico é uma figure com legenda e tabela equivalente (AC13). O SVG fica
          fora da árvore de acessibilidade (sem camada focável do recharts); a tabela é a fonte. */}
      {selected.length === 0 ? (
        <div className="rounded-2xl border border-slate-100 bg-white p-8 text-center shadow-sm dark:border-white/10 dark:bg-[#0F2244]">
          <p className="text-slate-400 dark:text-science-400">Selecione ao menos um parâmetro acima.</p>
        </div>
      ) : selected.length <= 3 ? (
        <div className="space-y-5">
          {selected.map((param, ci) => {
            const refs = getRef(param)
            const unit = parameterUnit(exams, param)
            const color = palette[ci % palette.length]
            const referenceText = referenceRangeText(refs, unit)
            return (
              <figure key={param} className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#0F2244]">
                <figcaption>
                  <h3 className="mb-4 break-all font-semibold text-slate-800 dark:text-white">
                    {param}
                    {unit && <span className="ml-2 text-sm font-normal text-slate-400 dark:text-science-400">({unit})</span>}
                  </h3>
                </figcaption>
                <div aria-hidden="true">
                  <ResponsiveContainer width="100%" height={220}>
                    <LineChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }} accessibilityLayer={false}>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                      <XAxis dataKey="date" tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} />
                      <Tooltip
                        contentStyle={tooltipStyle}
                        labelStyle={{ fontWeight: 600, color: isDark ? '#D5E2F3' : '#1e293b' }}
                      />
                      {refs?.min !== undefined && (
                        <ReferenceLine
                          y={refs.min} stroke="#f59e0b" strokeDasharray="4 3"
                          label={{ value: 'Mín', fontSize: 10, fill: refLabelColors.min, position: 'insideTopRight' }}
                        />
                      )}
                      {refs?.max !== undefined && (
                        <ReferenceLine
                          y={refs.max} stroke="#ef4444" strokeDasharray="4 3"
                          label={{ value: 'Máx', fontSize: 10, fill: refLabelColors.max, position: 'insideBottomRight' }}
                        />
                      )}
                      <Line
                        type="monotone" dataKey={param} stroke={color} strokeWidth={2.5}
                        dot={{ r: 4, fill: color, strokeWidth: 2, stroke: 'white' }}
                        activeDot={{ r: 6, strokeWidth: 0 }} connectNulls={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                <details className="mt-3">
                  <summary className={SUMMARY_CLASS}>{DATA_TOGGLE_TEXT}</summary>
                  <table className={TABLE_CLASS}>
                    <caption className={CAPTION_CLASS}>
                      {parameterTableCaption(param, unit)}
                      {referenceText && <span className="block">Referência: {referenceText}</span>}
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col" className={TH_CLASS}>Data do exame</th>
                        <th scope="col" className={TH_CLASS}>{unit ? `Valor (${unit})` : 'Valor'}</th>
                        <th scope="col" className={TH_CLASS}>Situação</th>
                      </tr>
                    </thead>
                    <tbody>
                      {parameterRows(exams, param).map((row, ri) => (
                        <tr key={`${row.date}-${ri}`}>
                          <td className={TD_CLASS}>{row.date}</td>
                          <td className={TD_CLASS}>{row.value}</td>
                          <td className={TD_CLASS}>{row.status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </details>
              </figure>
            )
          })}
        </div>
      ) : (
        <figure className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#0F2244]">
          <figcaption>
            <h3 className="mb-4 font-semibold text-slate-800 dark:text-white">Evolução Comparativa</h3>
          </figcaption>
          <div aria-hidden="true">
            <ResponsiveContainer width="100%" height={320}>
              <LineChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }} accessibilityLayer={false}>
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
                    strokeDasharray={SERIES_DASHES[i % SERIES_DASHES.length] || undefined}
                    dot={{ r: 3, strokeWidth: 0 }} connectNulls={false}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
          <details className="mt-3">
            <summary className={SUMMARY_CLASS}>{DATA_TOGGLE_TEXT}</summary>
            <table className={TABLE_CLASS}>
              <caption className={CAPTION_CLASS}>{COMPARATIVE_CAPTION}</caption>
              <thead>
                <tr>
                  <th scope="col" className={TH_CLASS}>Data do exame</th>
                  {selected.map(param => (
                    <th key={param} scope="col" className={TH_CLASS}>{parameterTitle(param, parameterUnit(exams, param))}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {comparativeRows(exams, selected).map((row, ri) => (
                  <tr key={`${row.date}-${ri}`}>
                    <td className={TD_CLASS}>{row.date}</td>
                    {row.values.map((value, vi) => (
                      <td key={selected[vi]} className={TD_CLASS}>{value}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            {comparativeReferences(exams, selected, refMap).length > 0 && (
              <div className="mt-3 text-xs text-slate-700 dark:text-science-100">
                <p className="font-semibold">Referências:</p>
                <ul className="mt-1 list-disc pl-5">
                  {comparativeReferences(exams, selected, refMap).map(text => (
                    <li key={text}>{text}</li>
                  ))}
                </ul>
              </div>
            )}
          </details>
        </figure>
      )}
    </div>
  )
}
