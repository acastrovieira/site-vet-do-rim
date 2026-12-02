'use client'

import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { usePostHog } from 'posthog-js/react'
import { AlertTriangle, CheckCircle2, Info, Activity, Droplets, Heart, ChevronRight, Check, FlaskConical } from 'lucide-react'
import {
  getHypertensionSubstage,
  getProteinuriaSubstage,
  getStageByCreatinine,
  getStageBySdma,
  type IRISStage as Stage,
  type Species,
} from '@/lib/tfg-calculator'
import {
  IRIS_AVISO,
  IRIS_BP_TEXTS,
  IRIS_CREATININA_ERRO,
  IRIS_PROT_TEXTS,
  IRIS_STAGE_TEXTS,
  irisAnnouncement,
  parseCreatinina,
  type IrisBasis,
  type IrisBPSubstage as BPSubstage,
  type IrisProtSubstage as ProtSubstage,
} from '@/lib/iris-staging-content'
import { Field, FIELD_CONTROL_BORDER, FIELD_CONTROL_BORDER_INVALID } from '@/components/ui/Field'
import { useFocusFirstInvalid } from '@/hooks/useFocusFirstInvalid'

/**
 * Tela única de estadiamento IRIS (ITER-005, AC12 a AC14, AC21; especificação, seção 3).
 *
 * Resultado aberto para todos os estágios (decisão #3 do dono), com o aviso no
 * mesmo bloco. Textos, aviso e validação da creatinina vêm do ponto único
 * provisório `@/lib/iris-staging-content` (aguardando aprovação do dono).
 * A composição do estadiamento (`computeStaging`) é a mesma de antes da
 * unificação, só movida do `useMemo` para o envio; as faixas vêm da lib.
 */

type ViewMode = 'tutor' | 'vet'

interface StagingResult {
  stage: Stage
  basis: IrisBasis
  prot: ProtSubstage | null
  bp: BPSubstage | null
}

function protStage(v: number, species: Species): ProtSubstage {
  const stage = getProteinuriaSubstage(v, species)
  return stage === 'nao-proteinurico' ? 'NP' : stage === 'borderline' ? 'BP' : 'P'
}

function bpStage(v: number): BPSubstage {
  const stage = getHypertensionSubstage(v)
  if (stage === 'normotenso') return 'NT'
  if (stage === 'pre-hipertensivo') return 'PH'
  if (stage === 'hipertensivo') return 'H'
  return 'SH'
}

/** Mesma composição do antigo `useMemo` do componente (sem mudança de regra). */
function computeStaging(species: Species, creat: string, sdma: string, upc: string, sbp: string): StagingResult | null {
  const c = parseCreatinina(creat)
  if (c === null) return null

  const creatStage = getStageByCreatinine(c, species)
  const sdmaVal = parseFloat(sdma.replace(',', '.'))
  const sdmaStage = !isNaN(sdmaVal) && sdmaVal > 0 ? getStageBySdma(sdmaVal, species) : null
  const stage = sdmaStage ? (Math.max(creatStage, sdmaStage) as Stage) : creatStage
  const basis = sdmaStage
    ? sdmaStage > creatStage ? 'sdma' : sdmaStage === creatStage ? 'ambos' : 'creatinina'
    : 'creatinina'

  const upcVal = parseFloat(upc.replace(',', '.'))
  const sbpVal = parseFloat(sbp.replace(',', '.'))

  return {
    stage,
    basis,
    prot: !isNaN(upcVal) && upcVal >= 0 ? protStage(upcVal, species) : null,
    bp: !isNaN(sbpVal) && sbpVal > 0 ? bpStage(sbpVal) : null,
  }
}

/** Só apresentação (cores); os textos ficam no ponto único provisório. */
const STAGE_STYLE = {
  1: {
    border: 'border-emerald-200 dark:border-emerald-800/60',
    bg: 'bg-emerald-50 dark:bg-emerald-950/40',
    badge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200',
    bar: 'bg-emerald-400',
    ring: 'ring-emerald-400',
  },
  2: {
    border: 'border-amber-200 dark:border-amber-800/60',
    bg: 'bg-amber-50 dark:bg-amber-950/40',
    badge: 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200',
    bar: 'bg-amber-400',
    ring: 'ring-amber-400',
  },
  3: {
    border: 'border-orange-200 dark:border-orange-800/60',
    bg: 'bg-orange-50 dark:bg-orange-950/40',
    badge: 'bg-orange-100 text-orange-800 dark:bg-orange-500/20 dark:text-orange-200',
    bar: 'bg-orange-400',
    ring: 'ring-orange-400',
  },
  4: {
    border: 'border-red-200 dark:border-red-800/60',
    bg: 'bg-red-50 dark:bg-red-950/40',
    badge: 'bg-red-100 text-red-800 dark:bg-red-500/20 dark:text-red-200',
    bar: 'bg-red-500',
    ring: 'ring-red-400',
  },
} as const

const PROT_COLOR: Record<ProtSubstage, string> = {
  NP: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200',
  BP: 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-200',
  P: 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-200',
}

const BP_COLOR: Record<BPSubstage, string> = {
  NT: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200',
  PH: 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-200',
  H: 'bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-200',
  SH: 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-200',
}

const SPECIES_OPTIONS: ReadonlyArray<{ value: Species; label: string; emoji: string }> = [
  { value: 'cao', label: 'Cão', emoji: '🐕' },
  { value: 'gato', label: 'Gato', emoji: '🐈' },
]

const MODE_OPTIONS: ReadonlyArray<{ value: ViewMode; label: string; emoji: string }> = [
  { value: 'tutor', label: 'Tutor', emoji: '👤' },
  { value: 'vet', label: 'Veterinário', emoji: '🩺' },
]

const TOGGLE_BASE = 'inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold transition-colors'
const TOGGLE_IDLE = 'text-slate-700 dark:text-science-200 hover:bg-slate-50 dark:hover:bg-white/5'
const INPUT_CLASS = 'w-full rounded-xl border bg-white dark:bg-white/5 px-3 py-2.5 pr-14 text-sm text-slate-900 dark:text-white placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent transition-all'

export function IRISStagingModel() {
  const posthog = usePostHog()
  const formRef = useRef<HTMLFormElement>(null)
  const [species, setSpecies] = useState<Species>('cao')
  const [creat, setCreat] = useState('')
  const [sdma, setSdma] = useState('')
  const [upc, setUpc] = useState('')
  const [sbp, setSbp] = useState('')
  const [mode, setMode] = useState<ViewMode>('tutor')
  const [result, setResult] = useState<StagingResult | null>(null)
  const [creatError, setCreatError] = useState<string | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const [attempt, setAttempt] = useState(0)

  useFocusFirstInvalid(formRef, attempt)

  // Mudar um valor ou a espécie invalida o resultado (especificação 3.2); a
  // região viva não anuncia a remoção. Trocar a linguagem não invalida.
  function invalidate() {
    setResult(null)
    setAnnouncement('')
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const next = computeStaging(species, creat, sdma, upc, sbp)
    if (!next) {
      setCreatError(IRIS_CREATININA_ERRO)
      invalidate()
      setAttempt((n) => n + 1)
      return
    }
    setCreatError(null)
    setResult(next)
    // Limpa e reescreve no próximo quadro: um resultado idêntico é anunciado de novo.
    setAnnouncement('')
    window.requestAnimationFrame(() => setAnnouncement(irisAnnouncement(next)))
    posthog?.capture('iris_staging_used', { species: species, stage: next.stage })
  }

  const texts = result ? IRIS_STAGE_TEXTS[result.stage] : null
  const style = result ? STAGE_STYLE[result.stage] : null

  const inputs = [
    { id: 'creatinina', label: 'Creatinina sérica (mg/dL)', value: creat, set: setCreat, unit: 'mg/dL', required: true, hint: species === 'cao' ? 'Normal: < 1,4' : 'Normal: < 1,6' },
    { id: 'sdma', label: 'SDMA (μg/dL)', value: sdma, set: setSdma, unit: 'μg/dL', required: false, hint: 'Normal: < 18' },
    { id: 'upc', label: 'Razão P:C Urinária (UPC)', value: upc, set: setUpc, unit: '', required: false, hint: 'Normal: < 0,2' },
    { id: 'pressao', label: 'Pressão arterial sistólica (mmHg)', value: sbp, set: setSbp, unit: 'mmHg', required: false, hint: 'Normal: < 140' },
  ]

  return (
    <div className="space-y-8">
      {/* ── Controles ──────────────────────────────── */}
      <form
        ref={formRef}
        noValidate
        onSubmit={handleSubmit}
        className="bg-white dark:bg-[#0F2244] rounded-2xl border border-slate-100 dark:border-white/10 p-6 shadow-sm"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          {/* Espécie */}
          <div>
            <p id="iris-especie-rotulo" className="text-xs font-semibold text-muted dark:text-science-300 uppercase tracking-wider mb-2">Espécie</p>
            <div role="group" aria-labelledby="iris-especie-rotulo" className="inline-flex rounded-xl border border-slate-500 dark:border-white/40 overflow-hidden">
              {SPECIES_OPTIONS.map(({ value, label, emoji }) => {
                const pressed = species === value
                return (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={pressed}
                    onClick={() => {
                      if (!pressed) invalidate()
                      setSpecies(value)
                    }}
                    className={`${TOGGLE_BASE} ${pressed ? 'bg-brand-500 text-white dark:bg-brand-300 dark:text-brand-800' : TOGGLE_IDLE}`}
                  >
                    {pressed && <Check className="h-3.5 w-3.5" aria-hidden />}
                    <span aria-hidden="true">{emoji}</span>
                    {label}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Linguagem */}
          <div>
            <p id="iris-linguagem-rotulo" className="text-xs font-semibold text-muted dark:text-science-300 uppercase tracking-wider mb-2">Linguagem</p>
            <div role="group" aria-labelledby="iris-linguagem-rotulo" className="inline-flex rounded-xl border border-slate-500 dark:border-white/40 overflow-hidden">
              {MODE_OPTIONS.map(({ value, label, emoji }) => {
                const pressed = mode === value
                return (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={pressed}
                    onClick={() => setMode(value)}
                    className={`${TOGGLE_BASE} ${pressed ? 'bg-slate-800 text-white dark:bg-brand-300 dark:text-brand-800' : TOGGLE_IDLE}`}
                  >
                    {pressed && <Check className="h-3.5 w-3.5" aria-hidden />}
                    <span aria-hidden="true">{emoji}</span>
                    {label}
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        {/* Campos */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {inputs.map(({ id, label, value, set, unit, required, hint }) => {
            const error = id === 'creatinina' ? creatError : null
            return (
              <Field
                key={id}
                id={id}
                label={label}
                hint={hint}
                error={error}
                required={required}
                optional={!required}
                labelClassName="block text-xs font-semibold text-slate-700 dark:text-science-200 mb-1.5"
              >
                {(control) => (
                  <div className="relative">
                    <input
                      {...control}
                      name={id}
                      type="number"
                      min="0"
                      step="0.01"
                      value={value}
                      onChange={(e) => {
                        set(e.target.value)
                        invalidate()
                      }}
                      placeholder="0,00"
                      className={`${INPUT_CLASS} ${error ? FIELD_CONTROL_BORDER_INVALID : FIELD_CONTROL_BORDER}`}
                    />
                    {unit && (
                      <span aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted">{unit}</span>
                    )}
                  </div>
                )}
              </Field>
            )
          })}
        </div>

        <button
          type="submit"
          className="mt-6 w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-brand-600 text-white font-semibold text-sm hover:bg-brand-700 dark:bg-brand-300 dark:text-brand-800 dark:hover:bg-brand-200 transition-colors"
        >
          <FlaskConical className="h-4 w-4" aria-hidden />
          Classificar faixa de estadiamento IRIS
        </button>
      </form>

      {/* Região viva: montada desde a primeira renderização (AC14c). */}
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only" id="iris-anuncio">
        {announcement}
      </div>

      {/* ── Resultado ──────────────────────────────── */}
      {result && texts && style ? (
        <div className={`rounded-2xl border-2 ${style.border} ${style.bg} p-6`} data-testid="iris-resultado">
          <div className="flex flex-col sm:flex-row sm:items-start gap-6">
            {/* Stage badge */}
            <div className="shrink-0" aria-hidden="true">
              <div className={`h-20 w-20 rounded-2xl flex flex-col items-center justify-center ${style.badge} ring-4 ${style.ring}`}>
                <span className="text-3xl font-black leading-none">{result.stage}</span>
                <span className="text-[9px] font-bold uppercase tracking-wider mt-0.5">IRIS</span>
              </div>
            </div>

            {/* Stage info */}
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <h2 id="iris-resultado-titulo" className="font-display text-xl font-bold text-slate-900 dark:text-white">{texts.label}</h2>
                <span className={`text-xs px-2.5 py-0.5 rounded-full font-semibold ${style.badge}`}>{texts.sub}</span>
                <span className="text-xs text-slate-700 dark:text-science-200">via {result.basis}</span>
              </div>

              {/* Aviso (AC13): no mesmo bloco, logo abaixo do título do estágio. */}
              <div className="mt-3 mb-3 flex items-start gap-2 rounded-xl border border-slate-300 dark:border-white/20 bg-white/80 dark:bg-[#0F2244]/80 px-3 py-2 text-sm text-slate-800 dark:text-science-100" data-testid="iris-aviso">
                <Info className="h-4 w-4 shrink-0 mt-0.5" aria-hidden />
                <p>
                  <strong>{IRIS_AVISO.titulo}:</strong> {IRIS_AVISO.frases.join(' ')}
                </p>
              </div>

              <p className="text-sm text-slate-700 dark:text-science-200 leading-relaxed mb-3">
                {mode === 'tutor' ? texts.tutorDesc : texts.vetDesc}
              </p>

              {/* Sub-stagings */}
              <div className="flex flex-wrap gap-2">
                {result.prot && (
                  <div className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold ${PROT_COLOR[result.prot]}`}>
                    <Droplets className="h-3.5 w-3.5" aria-hidden />
                    Proteinúria: {IRIS_PROT_TEXTS[result.prot].label}
                    <span className="font-normal">· {IRIS_PROT_TEXTS[result.prot].desc}</span>
                  </div>
                )}
                {result.bp && (
                  <div className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold ${BP_COLOR[result.bp]}`}>
                    <Heart className="h-3.5 w-3.5" aria-hidden />
                    PA: {IRIS_BP_TEXTS[result.bp].label}
                    <span className="font-normal">· {IRIS_BP_TEXTS[result.bp].desc}</span>
                  </div>
                )}
              </div>

              {/* Signs */}
              <div className="mt-3 flex items-start gap-2 text-xs text-slate-700 dark:text-science-200 bg-white/60 dark:bg-white/5 rounded-xl px-3 py-2">
                <Info className="h-3.5 w-3.5 shrink-0 mt-0.5" aria-hidden />
                <span>
                  <strong>Sinais clínicos:</strong>{' '}
                  {mode === 'tutor' ? texts.signs.tutor : texts.signs.vet}
                </span>
              </div>
            </div>

            {/* Recommendations */}
            <div className="sm:w-56 shrink-0">
              <p className="text-xs font-bold text-slate-700 dark:text-white uppercase tracking-wider mb-2">
                {mode === 'tutor' ? 'Próximos passos' : 'Pontos de avaliação'}
              </p>
              <ul className="space-y-1.5">
                {(mode === 'tutor' ? texts.tutorRecs : texts.vetRecs).map((r, i) => (
                  <li key={i} className="flex items-start gap-1.5 text-xs text-slate-700 dark:text-science-200">
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 mt-0.5" aria-hidden />
                    {r}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-white/20 bg-slate-50/50 dark:bg-[#0F2244]/50 p-8 text-center">
          <Activity className="h-10 w-10 text-muted mx-auto mb-3" strokeWidth={1.5} aria-hidden />
          <p className="text-muted dark:text-science-200 font-medium text-sm">Insira a creatinina sérica para calcular o estadiamento</p>
          <p className="text-muted text-xs mt-1">Os demais campos são opcionais e refinam o resultado</p>
        </div>
      )}

      {/* ── Progressão visual — todos os estágios ──── */}
      <div>
        <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white mb-1">Progressão da Doença Renal Crônica</h2>
        <p className="text-muted dark:text-science-200 text-sm mb-5">
          Faixas de estadiamento segundo as diretrizes IRIS 2026
        </p>

        {/* Barra decorativa (sem texto) */}
        <div className="relative flex h-2 rounded-full overflow-hidden mb-8" aria-hidden="true">
          {([1, 2, 3, 4] as Stage[]).map((s) => (
            <div
              key={s}
              className={`flex-1 transition-all duration-500 ${STAGE_STYLE[s].bar} ${
                result && result.stage === s ? 'opacity-100' : result ? 'opacity-30' : 'opacity-60'
              }`}
            />
          ))}
        </div>

        {/* Cartões dos estágios: o atual tem rótulo visível e aria-current; sem opacity no texto (T11). */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {([1, 2, 3, 4] as Stage[]).map((s) => {
            const m = STAGE_STYLE[s]
            const t = IRIS_STAGE_TEXTS[s]
            const isActive = result?.stage === s
            const isPast = result ? s < result.stage : false
            const isFuture = result ? s > result.stage : false

            return (
              <div
                key={s}
                aria-current={isActive ? 'true' : undefined}
                className={`relative rounded-2xl border-2 p-4 transition-all duration-300 ${
                  isActive
                    ? `${m.border} ${m.bg} shadow-lg ring-2 ${m.ring} ring-offset-2 dark:ring-offset-[#0A1628]`
                    : isPast
                    ? `${m.border} ${m.bg}`
                    : isFuture
                    ? 'border-dashed border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5'
                    : 'border-slate-100 dark:border-white/10 bg-white dark:bg-[#0F2244]'
                }`}
              >
                {/* Status icon (decorativo) */}
                {isPast && (
                  <div className="absolute top-3 right-3" aria-hidden="true">
                    <CheckCircle2 className="h-4 w-4 text-muted" />
                  </div>
                )}
                {isActive && (
                  <div className="absolute top-3 right-3" aria-hidden="true">
                    <span className="flex h-3 w-3">
                      <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${m.bar} opacity-75`} />
                      <span className={`relative inline-flex rounded-full h-3 w-3 ${m.bar}`} />
                    </span>
                  </div>
                )}
                {isFuture && (
                  <div className="absolute top-3 right-3" aria-hidden="true">
                    <AlertTriangle className="h-4 w-4 text-muted" />
                  </div>
                )}

                <span className={`inline-block text-xs font-bold px-2 py-0.5 rounded-full mb-2 ${m.badge}`}>
                  Estágio {s}
                </span>
                {isActive && (
                  <span className="ml-1.5 inline-block text-xs font-bold text-slate-900 dark:text-white">Estágio atual</span>
                )}
                <p className="font-display font-bold text-sm text-slate-900 dark:text-white leading-tight">{t.sub}</p>
                <p className="text-[11px] text-muted dark:text-science-200 mt-1">{t.creat[species]}</p>
                <p className="text-[11px] text-muted mt-0.5">SDMA {t.sdmaRange[species]}</p>

                <div className="mt-3 pt-3 border-t border-slate-100/80 dark:border-white/10">
                  <p className="text-[11px] text-slate-700 dark:text-science-200 leading-relaxed line-clamp-3">
                    {mode === 'tutor' ? t.tutorDesc : t.vetDesc}
                  </p>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* ── Sub-estadiamentos ──────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Proteinúria */}
        <div className="bg-white dark:bg-[#0F2244] rounded-2xl border border-slate-100 dark:border-white/10 p-5">
          <div className="flex items-center gap-2 mb-4">
            <Droplets className="h-4 w-4 text-brand-500" aria-hidden />
            <h3 className="font-semibold text-slate-900 dark:text-white text-sm">Sub-estadiamento por Proteinúria (UPC)</h3>
          </div>
          <div className="space-y-2">
            {(Object.entries(IRIS_PROT_TEXTS) as [ProtSubstage, { label: string; desc: string }][]).map(([key, val]) => (
              <div key={key} aria-current={result?.prot === key ? 'true' : undefined} className={`flex items-center justify-between px-3 py-2 rounded-xl ${
                result?.prot === key ? PROT_COLOR[key] + ' ring-1 ring-current' : 'bg-slate-50 dark:bg-white/5 text-slate-800 dark:text-science-200'
              }`}>
                <span className="text-xs font-semibold">{val.label}</span>
                <span className={`text-xs ${result?.prot === key ? '' : 'text-muted dark:text-science-300'}`}>{val.desc.split('—')[0].trim()}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Pressão arterial */}
        <div className="bg-white dark:bg-[#0F2244] rounded-2xl border border-slate-100 dark:border-white/10 p-5">
          <div className="flex items-center gap-2 mb-4">
            <Heart className="h-4 w-4 text-rose-500" aria-hidden />
            <h3 className="font-semibold text-slate-900 dark:text-white text-sm">Sub-estadiamento por Pressão Arterial</h3>
          </div>
          <div className="space-y-2">
            {(Object.entries(IRIS_BP_TEXTS) as [BPSubstage, { label: string; desc: string }][]).map(([key, val]) => (
              <div key={key} aria-current={result?.bp === key ? 'true' : undefined} className={`flex items-center justify-between px-3 py-2 rounded-xl ${
                result?.bp === key ? BP_COLOR[key] + ' ring-1 ring-current' : 'bg-slate-50 dark:bg-white/5 text-slate-800 dark:text-science-200'
              }`}>
                <span className="text-xs font-semibold">{val.label}</span>
                <span className={`text-xs ${result?.bp === key ? '' : 'text-muted dark:text-science-300'}`}>{val.desc.split('—')[0].trim()}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
