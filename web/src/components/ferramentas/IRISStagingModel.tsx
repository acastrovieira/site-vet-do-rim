'use client'

// Tela única de estadiamento IRIS (ITER-005 AC11, AC16, AC18 a AC21; D1 = ramo A, D2).
// Rota: /ferramentas/estadiamento-iris (a antiga /ferramentas/calculadora-tfg redireciona
// com 308, next.config.ts). Formulário com envio; cálculo síncrono por `calcularTFG`
// (src/lib/tfg-calculator.ts, motor único, via src/lib/iris-staging.ts). Resultado
// completo aberto para qualquer visitante, com o aviso de confirmação veterinária.
// Página estática: sem sessão e sem cliente de dados. Especificação:
// docs/ux/especificacao-contraste-e-field.md §5 e §7.
import { Fragment, useEffect, useRef, useState, type FormEvent } from 'react'
import { usePostHog } from 'posthog-js/react'
import {
  AlertTriangle,
  CheckCircle2,
  Check,
  Info,
  Activity,
  Droplets,
  Heart,
  ChevronRight,
  FlaskConical,
} from 'lucide-react'
import { Field, FieldGroup, FormErrorSummary } from '@/components/ui/Field'
import { useFormErrorFeedback } from '@/hooks/useFormErrorFeedback'
import { orderedErrorLabels, withoutFieldError } from '@/lib/forms/field-a11y'
import {
  IRIS_RESULT_NOTICE,
  buildIrisStagingView,
  parseIrisForm,
  type HypertensionKey as BPSubstage,
  type IrisFieldErrors,
  type IrisFieldKey,
  type IrisStagingView,
  type ProteinuriaKey as ProtSubstage,
} from '@/lib/iris-staging'
import { type IRISStage as Stage, type Species } from '@/lib/tfg-calculator'

type ViewMode = 'tutor' | 'vet'

/** Rótulos do formulário (ordem do DOM), usados no resumo de erros. */
const SPECIES_LABEL = 'Espécie'
const CREATININA_LABEL = 'Creatinina sérica (mg/dL)'
const SDMA_LABEL = 'SDMA (µg/dL)'
const UPC_LABEL = 'Razão UPC (proteína/creatinina urinária)'
const PRESSAO_LABEL = 'Pressão arterial sistólica (mmHg)'
const ERROR_FIELDS: { key: IrisFieldKey; label: string }[] = [
  { key: 'species', label: SPECIES_LABEL },
  { key: 'creatinina', label: CREATININA_LABEL },
  { key: 'sdma', label: SDMA_LABEL },
  { key: 'upc', label: UPC_LABEL },
  { key: 'pressao', label: PRESSAO_LABEL },
]

/** Rótulos de proteinúria e pressão do cartão de métricas (textos do antigo TFGCalculator). */
const PROTEINURIA_LABEL: Record<string, string> = {
  'nao-proteinurico': 'Não proteinúrico',
  borderline: 'Borderline',
  proteinurico: 'Proteinúrico',
  'nao-avaliado': 'Não avaliado',
}

const HYPERTENSION_LABEL: Record<string, string> = {
  normotenso: 'Normotenso',
  'pre-hipertensivo': 'Pré-hipertensivo',
  hipertensivo: 'Hipertensivo',
  'gravemente-hipertensivo': 'Gravemente hipertensivo',
  'nao-avaliado': 'Não avaliado',
}

/**
 * Dica em várias linhas (§7.2): cada linha em bloco, separadas por espaço no texto para
 * a descrição acessível (`aria-describedby`) não juntar as frases.
 */
function HintLines({ lines }: { lines: (string | null | false)[] }) {
  const visible = lines.filter((line): line is string => typeof line === 'string' && line !== '')
  return (
    <>
      {visible.map((line, index) => (
        <Fragment key={line}>
          {index > 0 && ' '}
          <span className="block">{line}</span>
        </Fragment>
      ))}
    </>
  )
}

/** Anel de foco visível nos dois temas (especificação §4). */
const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ' +
  'dark:focus-visible:ring-gold-400 dark:focus-visible:ring-offset-[#0F2244]'

const STAGE_META = {
  1: {
    color: 'emerald',
    border: 'border-emerald-200 dark:border-emerald-800/60',
    bg: 'bg-emerald-50 dark:bg-emerald-950/40',
    badge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200',
    bar: 'bg-emerald-400',
    ring: 'ring-emerald-400',
    label: 'Estágio 1',
    sub: 'Não Azotêmico',
    creat: { cao: '< 1,4 mg/dL', gato: '< 1,6 mg/dL' },
    sdmaRange: { cao: '< 18 μg/dL', gato: '< 18 μg/dL' },
    tutorDesc: 'A função renal ainda está relativamente preservada. Alterações precoces podem ser detectadas pelos exames antes de qualquer sintoma aparecer.',
    vetDesc: 'Faixa não azotêmica; exige outro indício de doença renal e confirmação em paciente estável.',
    tutorRecs: ['Leve o resultado ao veterinário antes de mudar dieta ou medicação', 'Confirme os exames no intervalo definido pelo profissional', 'Observe mudanças de apetite, sede, urina e peso'],
    vetRecs: ['Confirmar DRC em paciente estável e hidratado', 'Repetir creatinina/SDMA e investigar causas pré e pós-renais', 'Avaliar UPC e pressão arterial de forma padronizada'],
    signs: { tutor: 'Geralmente ausentes', vet: 'Não azotêmico; USG ↓ pode estar presente' },
  },
  2: {
    color: 'amber',
    border: 'border-amber-200 dark:border-amber-800/60',
    bg: 'bg-amber-50 dark:bg-amber-950/40',
    badge: 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200',
    bar: 'bg-amber-400',
    ring: 'ring-amber-400',
    label: 'Estágio 2',
    sub: 'Azotemia Leve',
    creat: { cao: '1,4–2,8 mg/dL', gato: '1,6–2,8 mg/dL' },
    sdmaRange: { cao: '18–35 μg/dL', gato: '18–25 μg/dL' },
    tutorDesc: 'A função renal está reduzida, mas muitos pets ainda parecem saudáveis. Pode haver aumento na ingestão de água e na produção de urina.',
    vetDesc: 'Faixa de azotemia leve. O estadiamento só se aplica após confirmação de DRC em paciente estável.',
    tutorRecs: ['Agende avaliação veterinária para confirmar e contextualizar o resultado', 'Não altere dieta ou medicação sem orientação', 'Monitore apetite, sede, urina e peso'],
    vetRecs: ['Confirmar persistência e estabilidade clínica', 'Subestadiar por UPC e pressão arterial', 'Definir manejo individual pelas recomendações IRIS vigentes'],
    signs: { tutor: 'Possível aumento na sede e na urina', vet: 'PU/PD pode estar presente; perda de peso leve' },
  },
  3: {
    color: 'orange',
    border: 'border-orange-200 dark:border-orange-800/60',
    bg: 'bg-orange-50 dark:bg-orange-950/40',
    badge: 'bg-orange-100 text-orange-800 dark:bg-orange-500/20 dark:text-orange-200',
    bar: 'bg-orange-400',
    ring: 'ring-orange-400',
    label: 'Estágio 3',
    sub: 'Azotemia Moderada',
    creat: { cao: '2,9–5,0 mg/dL', gato: '2,9–5,0 mg/dL' },
    sdmaRange: { cao: '36–54 μg/dL', gato: '26–38 μg/dL' },
    tutorDesc: 'A função renal está comprometida de forma significativa. Sintomas como náusea, perda de apetite e cansaço podem afetar a qualidade de vida.',
    vetDesc: 'Faixa de azotemia moderada. Correlacionar com sinais clínicos, tendência e complicações.',
    tutorRecs: ['Procure avaliação veterinária em curto prazo', 'Não administre fluidos ou medicamentos sem prescrição', 'Registre alterações de apetite, vômitos, hidratação e atividade'],
    vetRecs: ['Avaliar complicações e tendência dos marcadores', 'Subestadiar por UPC e pressão arterial', 'Individualizar suporte e monitoramento conforme o paciente'],
    signs: { tutor: 'Náusea, perda de apetite, perda de peso, letargia', vet: 'Síndrome urêmica inicial; anemia, hiperfosfatemia' },
  },
  4: {
    color: 'red',
    border: 'border-red-200 dark:border-red-800/60',
    bg: 'bg-red-50 dark:bg-red-950/40',
    badge: 'bg-red-100 text-red-800 dark:bg-red-500/20 dark:text-red-200',
    bar: 'bg-red-500',
    ring: 'ring-red-400',
    label: 'Estágio 4',
    sub: 'Azotemia Grave',
    creat: { cao: '> 5,0 mg/dL', gato: '> 5,0 mg/dL' },
    sdmaRange: { cao: '> 54 μg/dL', gato: '> 38 μg/dL' },
    tutorDesc: 'A função renal está gravemente comprometida. Seu pet precisa de cuidados intensivos. Converse com o veterinário sobre as melhores opções de conforto e qualidade de vida.',
    vetDesc: 'Faixa de azotemia grave. Requer avaliação imediata do estado clínico e das complicações.',
    tutorRecs: ['Procure atendimento veterinário imediato, especialmente se houver vômitos ou prostração', 'Não administre fluidos ou medicamentos por conta própria', 'Leve exames anteriores para comparação'],
    vetRecs: ['Avaliar urgência, complicações e necessidade de internação', 'Diferenciar DRC estável de descompensação ou injúria aguda sobreposta', 'Individualizar prognóstico e suporte'],
    signs: { tutor: 'Vômitos frequentes, prostração, possível recusa alimentar', vet: 'Uremia grave, acidose, hipocalemia, anemia grave' },
  },
} as const

const PROT_META: Record<ProtSubstage, { label: string; color: string; desc: string }> = {
  NP: { label: 'Não Proteinúrico', color: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200', desc: 'UPC < 0,2 — sem perda proteica significativa' },
  BP: { label: 'Limítrofe', color: 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-200', desc: 'Faixa limítrofe específica da espécie' },
  P:  { label: 'Proteinúrico', color: 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-200', desc: 'Acima da faixa limítrofe da espécie' },
}

const BP_META: Record<BPSubstage, { label: string; color: string; desc: string }> = {
  NT: { label: 'Normotenso', color: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200', desc: '< 140 mmHg — pressão arterial normal' },
  PH: { label: 'Pré-hipertenso', color: 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-200', desc: '140–159 mmHg — risco baixo de lesão orgânica' },
  H:  { label: 'Hipertenso', color: 'bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-200', desc: '160–179 mmHg — risco moderado de lesão orgânica' },
  SH: { label: 'Hiper. Grave', color: 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-200', desc: '≥ 180 mmHg — risco alto de lesão orgânica' },
}

export function IRISStagingModel() {
  const posthog = usePostHog()
  const formRef = useRef<HTMLFormElement>(null)
  const { summary, reportErrors, clearSummary } = useFormErrorFeedback(formRef)
  const [species, setSpecies] = useState<Species | null>(null)
  const [mode, setMode] = useState<ViewMode>('tutor')
  const [errors, setErrors] = useState<IrisFieldErrors>({})
  const [view, setView] = useState<IrisStagingView | null>(null)
  const [liveText, setLiveText] = useState('')
  // Quadro pendente que repõe a região viva depois do envio (REL-FIX-012): cancelado ao
  // invalidar, ao reenviar e ao desmontar, para não anunciar um resultado que já não existe.
  const liveFrameRef = useRef<number | null>(null)

  function cancelPendingLiveFrame() {
    if (liveFrameRef.current !== null) {
      cancelAnimationFrame(liveFrameRef.current)
      liveFrameRef.current = null
    }
  }

  useEffect(() => cancelPendingLiveFrame, [])

  const result = view?.result ?? null
  const meta = view ? STAGE_META[view.result.stage] : null
  // Faixas da progressão: espécie escolhida; antes da escolha, as de cão (como a tela mostrava).
  const rangeSpecies: Species = species ?? 'cao'

  /** Resultado desatualizado: qualquer mudança de entrada esvazia o resultado e a região viva, em silêncio. */
  function invalidateResult() {
    cancelPendingLiveFrame()
    setView(null)
    setLiveText('')
  }

  function handleFieldChange(key: IrisFieldKey | null) {
    invalidateResult()
    if (key) setErrors((current) => withoutFieldError(current, key))
  }

  function selectSpecies(next: Species) {
    if (next !== species) invalidateResult()
    setSpecies(next)
    setErrors((current) => withoutFieldError(current, 'species'))
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const text = (name: string) => {
      const value = data.get(name)
      return typeof value === 'string' ? value : null
    }
    const { input, errors: nextErrors } = parseIrisForm({
      species: text('species'),
      creatinina: text('creatinina'),
      sdma: text('sdma'),
      upc: text('upc'),
      pressao: text('pressao'),
    })
    setErrors(nextErrors)

    if (!input) {
      invalidateResult()
      reportErrors(orderedErrorLabels(ERROR_FIELDS, nextErrors))
      return
    }

    clearSummary()
    const nextView = buildIrisStagingView(input)
    setView(nextView)
    // Esvazia e repreenche no quadro seguinte: um novo envio é anunciado mesmo com o mesmo texto.
    cancelPendingLiveFrame()
    setLiveText('')
    liveFrameRef.current = requestAnimationFrame(() => {
      liveFrameRef.current = null
      setLiveText(nextView.liveText)
    })

    // Rastreio de produto (PostHog). Ramo A (D1): só espécie e estágio; sem marca de bloqueio.
    if (posthog) {
      posthog.capture('iris_staging_used', {
        species: input.species,
        stage: nextView.result.stage,
      })
    }
  }

  const pressedSpecies = 'bg-brand-500 text-white'
  const pressedMode = 'bg-slate-800 dark:bg-brand-700 text-white'
  const unpressed = 'text-slate-600 dark:text-science-200 hover:bg-slate-50 dark:hover:bg-white/5'
  const unitClass =
    'pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-500 dark:text-science-400'

  return (
    <div className="space-y-8">
      {/* ── Controles ──────────────────────────────── */}
      <div className="bg-white dark:bg-[#0F2244] rounded-2xl border border-slate-100 dark:border-white/10 p-6 shadow-sm">
        <form ref={formRef} onSubmit={handleSubmit} noValidate>
          <FormErrorSummary text={summary} />

          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-6">
            {/* Espécie: sem valor padrão (faixas diferem entre as espécies) */}
            <FieldGroup legend={SPECIES_LABEL} id="species" requirement="required" error={errors.species}>
              <input type="hidden" name="species" value={species ?? ''} />
              <div className="inline-flex gap-1 rounded-xl border border-slate-200 dark:border-white/10 p-1">
                {(['cao', 'gato'] as Species[]).map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    aria-pressed={species === sp}
                    onClick={() => selectSpecies(sp)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-5 py-2 text-sm font-semibold transition-colors ${FOCUS_RING} ${
                      species === sp ? pressedSpecies : unpressed
                    }`}
                  >
                    {species === sp && <Check className="h-4 w-4" aria-hidden />}
                    <span aria-hidden="true">{sp === 'cao' ? '🐕' : '🐈'}</span>
                    {sp === 'cao' ? 'Cão' : 'Gato'}
                  </button>
                ))}
              </div>
            </FieldGroup>

            {/* Linguagem: só muda a apresentação (não esvazia o resultado) */}
            <FieldGroup legend="Linguagem" id="linguagem">
              <div className="inline-flex gap-1 rounded-xl border border-slate-200 dark:border-white/10 p-1">
                {(['tutor', 'vet'] as ViewMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={mode === m}
                    onClick={() => setMode(m)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${FOCUS_RING} ${
                      mode === m ? pressedMode : unpressed
                    }`}
                  >
                    {mode === m && <Check className="h-4 w-4" aria-hidden />}
                    <span aria-hidden="true">{m === 'tutor' ? '👤' : '🩺'}</span>
                    {m === 'tutor' ? 'Tutor' : 'Veterinário'}
                  </button>
                ))}
              </div>
            </FieldGroup>
          </div>

          {/* Campos: rótulo real (`label for`), unidade visível sem repetir na leitura, dicas ligadas */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Field
              id="creatinina"
              name="creatinina"
              label={CREATININA_LABEL}
              requirement="required"
              error={errors.creatinina}
              hint={
                <HintLines
                  lines={[
                    'IRIS 2026: cão < 1,4 · gato < 1,6 no estágio 1',
                    species && (species === 'cao' ? 'Normal: < 1,4' : 'Normal: < 1,6'),
                  ]}
                />
              }
            >
              {(control) => (
                <div className="relative">
                  <input
                    {...control}
                    className={`${control.className} pr-16`}
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="Ex: 2,4"
                    onChange={() => handleFieldChange('creatinina')}
                  />
                  <span aria-hidden="true" className={unitClass}>mg/dL</span>
                </div>
              )}
            </Field>

            <Field
              id="sdma"
              name="sdma"
              label={SDMA_LABEL}
              error={errors.sdma}
              hint={<HintLines lines={['Opcional — IRIS detecta DRC mais precocemente', 'Normal: < 18']} />}
            >
              {(control) => (
                <div className="relative">
                  <input
                    {...control}
                    className={`${control.className} pr-16`}
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="Ex: 18"
                    onChange={() => handleFieldChange('sdma')}
                  />
                  <span aria-hidden="true" className={unitClass}>μg/dL</span>
                </div>
              )}
            </Field>

            <Field
              id="upc"
              name="upc"
              label={UPC_LABEL}
              error={errors.upc}
              hint={
                <HintLines
                  lines={['Razão P:C Urinária (UPC)', 'Opcional — subestadiamento por proteinúria', 'Normal: < 0,2']}
                />
              }
            >
              {(control) => (
                <input
                  {...control}
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="Ex: 0,35"
                  onChange={() => handleFieldChange('upc')}
                />
              )}
            </Field>

            <Field
              id="pressao"
              name="pressao"
              label={PRESSAO_LABEL}
              error={errors.pressao}
              hint={<HintLines lines={['Opcional — subestadiamento hipertensivo', 'Normal: < 140']} />}
            >
              {(control) => (
                <div className="relative">
                  <input
                    {...control}
                    className={`${control.className} pr-16`}
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="Ex: 160"
                    onChange={() => handleFieldChange('pressao')}
                  />
                  <span aria-hidden="true" className={unitClass}>mmHg</span>
                </div>
              )}
            </Field>
          </div>

          <button
            type="submit"
            className={`mt-6 w-full flex items-center justify-center gap-2 px-6 py-4 rounded-xl bg-brand-500 text-white font-bold text-sm hover:bg-brand-600 transition-colors shadow-lg shadow-brand-500/20 ${FOCUS_RING}`}
          >
            <FlaskConical className="h-4 w-4" aria-hidden />
            Classificar faixa de estadiamento IRIS
          </button>
        </form>
      </div>

      {/* Região viva: montada desde o primeiro render, vazia até o primeiro envio válido */}
      <p role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {liveText}
      </p>

      {/* ── Resultado ──────────────────────────────── */}
      {view && result && meta ? (
        <div className={`rounded-2xl border-2 ${meta.border} ${meta.bg} p-6`}>
          <div className="flex flex-col sm:flex-row sm:items-start gap-6">
            {/* Stage badge */}
            <div className="shrink-0">
              <div className={`h-20 w-20 rounded-2xl flex flex-col items-center justify-center ${meta.badge} ring-4 ${meta.ring}`}>
                <span className="text-3xl font-black leading-none">{result.stage}</span>
                <span className="text-[9px] font-bold uppercase tracking-wider mt-0.5">IRIS</span>
              </div>
            </div>

            {/* Stage info */}
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">{result.stageName}</h2>
                <span className={`text-xs px-2.5 py-0.5 rounded-full font-semibold ${meta.badge}`}>{meta.sub}</span>
                <span className="text-xs text-slate-500 dark:text-science-300">via {view.basis}</span>
              </div>

              {/* Aviso do ramo A (D1): todos os estágios, qualquer visitante */}
              <p className="mb-3 flex items-start gap-1.5 text-sm font-medium text-slate-700 dark:text-science-200">
                <Info className="h-4 w-4 shrink-0 mt-0.5" aria-hidden />
                <span>{IRIS_RESULT_NOTICE}</span>
              </p>

              <p className="text-sm text-slate-700 dark:text-science-200 leading-relaxed mb-2">
                {result.stageDescription}
              </p>
              <p className="text-sm text-slate-700 dark:text-science-200 leading-relaxed mb-3">
                {mode === 'tutor' ? meta.tutorDesc : meta.vetDesc}
              </p>

              {/* Sub-stagings */}
              <div className="flex flex-wrap gap-2">
                {view.prot && (
                  <div className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold ${PROT_META[view.prot].color}`}>
                    <Droplets className="h-3.5 w-3.5" aria-hidden />
                    Proteinúria: {PROT_META[view.prot].label}
                    <span className="font-normal">· {PROT_META[view.prot].desc}</span>
                  </div>
                )}
                {view.bp && (
                  <div className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold ${BP_META[view.bp].color}`}>
                    <Heart className="h-3.5 w-3.5" aria-hidden />
                    PA: {BP_META[view.bp].label}
                    <span className="font-normal">· {BP_META[view.bp].desc}</span>
                  </div>
                )}
              </div>

              {/* Signs */}
              <div className="mt-3 flex items-start gap-2 text-xs text-slate-600 dark:text-science-200 bg-white/60 dark:bg-white/5 rounded-xl px-3 py-2">
                <Info className="h-3.5 w-3.5 shrink-0 mt-0.5 text-slate-400 dark:text-science-400" aria-hidden />
                <span>
                  <strong>Sinais clínicos:</strong>{' '}
                  {mode === 'tutor' ? meta.signs.tutor : meta.signs.vet}
                </span>
              </div>
            </div>

            {/* Recommendations */}
            <div className="sm:w-56 shrink-0">
              <p className="text-xs font-bold text-slate-700 dark:text-white uppercase tracking-wider mb-2">
            {mode === 'tutor' ? 'Próximos passos' : 'Pontos de avaliação'}
              </p>
              <ul className="space-y-1.5">
                {(mode === 'tutor' ? meta.tutorRecs : meta.vetRecs).map((r: string, i: number) => (
                  <li key={i} className="flex items-start gap-1.5 text-xs text-slate-700 dark:text-science-200">
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 mt-0.5 text-slate-400 dark:text-science-400" aria-hidden />
                    {r}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Métricas e observações do motor (antigo TFGCalculator) */}
          <div className="mt-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { label: 'Creatinina', value: result.creatininaRef },
                { label: 'SDMA', value: result.sdmaRef },
                { label: 'Proteinúria', value: PROTEINURIA_LABEL[result.proteinuriaSubstage] },
              ].map(({ label, value }) => (
                <div key={label} className="bg-white dark:bg-white/5 rounded-xl border border-slate-100 dark:border-white/10 p-3 text-center">
                  <p className="text-[10px] text-slate-500 dark:text-science-300 uppercase tracking-wider mb-1">{label}</p>
                  <p className="text-sm font-semibold text-slate-800 dark:text-white">{value}</p>
                </div>
              ))}
            </div>

            {result.hypertensionSubstage !== 'nao-avaliado' && (
              <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-white dark:bg-white/5 border border-slate-100 dark:border-white/10 text-sm">
                <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" aria-hidden />
                <span className="text-slate-700 dark:text-science-200">
                  Pressão arterial:{' '}
                  <strong>{HYPERTENSION_LABEL[result.hypertensionSubstage]}</strong>
                </span>
              </div>
            )}

            <div className="bg-white dark:bg-white/5 rounded-2xl border border-slate-100 dark:border-white/10 p-5">
              <h3 className="font-display font-semibold text-slate-900 dark:text-white mb-4 text-sm">
                Observações para interpretação — IRIS 2026
              </h3>
              <ul className="space-y-2">
                {result.recommendations.map((rec) => (
                  <li key={rec} className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-science-200">
                    <CheckCircle2 className="h-4 w-4 text-brand-500 mt-0.5 shrink-0" aria-hidden />
                    {rec}
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-xs text-slate-500 dark:text-science-300 border-t border-slate-100 dark:border-white/10 pt-3">
                <span aria-hidden="true">⏱</span> {result.monitoringInterval}
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-200 dark:border-white/10 bg-slate-50/50 dark:bg-[#0F2244]/50 p-8 text-center">
          <Activity className="h-10 w-10 text-slate-300 dark:text-science-400 mx-auto mb-3" strokeWidth={1.5} aria-hidden />
          <p className="text-slate-500 dark:text-science-200 font-medium text-sm">Insira a creatinina sérica para calcular o estadiamento</p>
          <p className="text-slate-400 dark:text-science-400 text-xs mt-1">Os demais campos são opcionais e refinam o resultado</p>
        </div>
      )}
      {/* ── Progressão visual — todos os estágios ──── */}
      <div>
        <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white mb-1">Progressão da Doença Renal Crônica</h2>
        <p className="text-slate-500 dark:text-science-200 text-sm mb-5">
          Faixas de estadiamento segundo as diretrizes IRIS 2026
        </p>

        {/* Progress bar (decorativa) */}
        <div className="relative flex h-2 rounded-full overflow-hidden mb-8" aria-hidden="true">
          {([1, 2, 3, 4] as Stage[]).map((s) => (
            <div
              key={s}
              className={`flex-1 transition-all duration-500 ${STAGE_META[s].bar} ${
                result && result.stage === s ? 'opacity-100' : result ? 'opacity-30' : 'opacity-60'
              }`}
            />
          ))}
        </div>

        {/* Stage indicators over bar */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {([1, 2, 3, 4] as Stage[]).map((s) => {
            const m = STAGE_META[s]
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
                    ? 'border-slate-100 dark:border-white/10 bg-slate-50 dark:bg-white/5'
                    : 'border-slate-100 dark:border-white/10 bg-white dark:bg-[#0F2244]'
                }`}
              >
                {/* Status icon */}
                {isPast && (
                  <div className="absolute top-3 right-3">
                    <CheckCircle2 className="h-4 w-4 text-slate-400 dark:text-science-400" aria-hidden />
                  </div>
                )}
                {isActive && (
                  <div className="absolute top-3 right-3">
                    <span className={`flex h-3 w-3`} aria-hidden="true">
                      <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${m.bar} opacity-50`} />
                      <span className={`relative inline-flex rounded-full h-3 w-3 ${m.bar}`} />
                    </span>
                  </div>
                )}
                {isFuture && (
                  <div className="absolute top-3 right-3">
                    <AlertTriangle className="h-4 w-4 text-slate-300 dark:text-science-400" aria-hidden />
                  </div>
                )}

                <span className={`inline-block text-xs font-bold px-2 py-0.5 rounded-full mb-2 ${m.badge}`}>
                  Estágio {s}
                </span>
                <p className="font-display font-bold text-sm text-slate-900 dark:text-white leading-tight">{m.sub}</p>
                <p className="text-[11px] text-slate-500 dark:text-science-200 mt-1">{m.creat[rangeSpecies]}</p>
                <p className="text-[11px] text-slate-400 dark:text-science-400 mt-0.5">SDMA {m.sdmaRange[rangeSpecies]}</p>

                <div className="mt-3 pt-3 border-t border-slate-100/80 dark:border-white/10">
                  <p className="text-[11px] text-slate-600 dark:text-science-200 leading-relaxed line-clamp-3">
                    {mode === 'tutor' ? m.tutorDesc : m.vetDesc}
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
            {(Object.entries(PROT_META) as [ProtSubstage, typeof PROT_META[ProtSubstage]][]).map(([key, val]) => (
              <div key={key} aria-current={view?.prot === key ? 'true' : undefined} className={`flex items-center justify-between px-3 py-2 rounded-xl ${
                view?.prot === key ? val.color + ' ring-1 ring-current' : 'bg-slate-50 dark:bg-white/5 text-slate-800 dark:text-science-200'
              }`}>
                <span className="text-xs font-semibold">{val.label}</span>
                <span className="text-xs text-slate-500 dark:text-science-300">{val.desc.split('—')[0].trim()}</span>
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
            {(Object.entries(BP_META) as [BPSubstage, typeof BP_META[BPSubstage]][]).map(([key, val]) => (
              <div key={key} aria-current={view?.bp === key ? 'true' : undefined} className={`flex items-center justify-between px-3 py-2 rounded-xl ${
                view?.bp === key ? val.color + ' ring-1 ring-current' : 'bg-slate-50 dark:bg-white/5 text-slate-800 dark:text-science-200'
              }`}>
                <span className="text-xs font-semibold">{val.label}</span>
                <span className="text-xs text-slate-500 dark:text-science-300">{val.desc.split('—')[0].trim()}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
