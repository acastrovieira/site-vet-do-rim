'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { isMutationOutcomeAmbiguous, requestJsonMutation } from '@/lib/client-mutation'
import { createIdempotentSubmitter } from '@/lib/lab/lab-submission'
import type { HemogramaKey } from '@/lib/lab/reference-values'
import { todayInSaoPaulo } from '@/lib/civil-date'
import { buildManualItems, validateManualDates } from '@/lib/lab/manual-entry-input'
import { Field } from '@/components/ui/Field'
import { useFocusFirstInvalid } from '@/hooks/useFocusFirstInvalid'

export interface ManualExamFormProps {
  petId: string
  petSpecies?: string
}

interface ParameterDefinition {
  key: HemogramaKey
  label: string
  defaultUnit: string
}

interface ParameterCategory {
  id: string
  title: string
  description: string
  parameters: ParameterDefinition[]
}

const PARAMETER_CATEGORIES: ParameterCategory[] = [
  {
    id: 'bioquimica_renal',
    title: 'Bioquímica Renal e Eletrólitos',
    description: 'Marcadores principais para acompanhamento nefrológico e estadiamento IRIS.',
    parameters: [
      { key: 'creatinina', label: 'Creatinina', defaultUnit: 'mg/dL' },
      { key: 'ureia', label: 'Ureia', defaultUnit: 'mg/dL' },
      { key: 'fosforo', label: 'Fósforo', defaultUnit: 'mg/dL' },
      { key: 'potassio', label: 'Potássio', defaultUnit: 'mEq/L' },
      { key: 'sodio', label: 'Sódio', defaultUnit: 'mEq/L' },
      { key: 'albumina', label: 'Albumina', defaultUnit: 'g/dL' },
      { key: 'proteina_total', label: 'Proteína Total', defaultUnit: 'g/dL' },
    ],
  },
  {
    id: 'bioquimica_hepatica',
    title: 'Bioquímica Hepática',
    description: 'Enzimas hepáticas complementares.',
    parameters: [
      { key: 'alt_tgp', label: 'ALT / TGP', defaultUnit: 'U/L' },
      { key: 'ast_tgo', label: 'AST / TGO', defaultUnit: 'U/L' },
    ],
  },
  {
    id: 'serie_vermelha',
    title: 'Série Vermelha (Eritrograma)',
    description: 'Avaliação de anemia e índices hematimétricos.',
    parameters: [
      { key: 'hemacias', label: 'Hemácias', defaultUnit: '×10⁶/µL' },
      { key: 'hemoglobina', label: 'Hemoglobina', defaultUnit: 'g/dL' },
      { key: 'hematocrito', label: 'Hematócrito', defaultUnit: '%' },
      { key: 'vcm', label: 'VCM', defaultUnit: 'fL' },
      { key: 'hcm', label: 'HCM', defaultUnit: 'pg' },
      { key: 'chcm', label: 'CHCM', defaultUnit: 'g/dL' },
      { key: 'rdw', label: 'RDW', defaultUnit: '%' },
    ],
  },
  {
    id: 'serie_branca',
    title: 'Série Branca (Leucograma)',
    description: 'Contagem global e diferencial de leucócitos.',
    parameters: [
      { key: 'leucocitos_totais', label: 'Leucócitos totais', defaultUnit: '/µL' },
      { key: 'neutrofilos_segmentados', label: 'Neutrófilos segmentados', defaultUnit: '/µL' },
      { key: 'neutrofilos_bastoes', label: 'Bastões', defaultUnit: '/µL' },
      { key: 'linfocitos', label: 'Linfócitos', defaultUnit: '/µL' },
      { key: 'monocitos', label: 'Monócitos', defaultUnit: '/µL' },
      { key: 'eosinofilos', label: 'Eosinófilos', defaultUnit: '/µL' },
      { key: 'basofilos', label: 'Basófilos', defaultUnit: '/µL' },
    ],
  },
  {
    id: 'plaquetas',
    title: 'Plaquetas',
    description: 'Contagem plaquetária e volume plaquetário médio.',
    parameters: [
      { key: 'plaquetas_contagem', label: 'Contagem', defaultUnit: '/µL' },
      { key: 'plaquetas_vpm', label: 'VPM', defaultUnit: 'fL' },
    ],
  },
]

/** Campo que provocou o erro geral (AC8): o alerta geral continua sendo a mensagem única. */
type InvalidTarget =
  | { kind: 'collection' }
  | { kind: 'result' }
  | { kind: 'param'; key: HemogramaKey; part: 'value' | 'refs' }

const ERROR_ID = 'manual-exam-erro'
const LABEL_CLASS = 'block text-xs font-medium text-slate-700 dark:text-slate-200'
const DATE_INPUT_CLASS =
  'mt-1 w-full rounded-lg border border-slate-500 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-muted focus:border-teal-500 focus:outline-none aria-[invalid=true]:border-red-600 dark:border-white/40 dark:bg-slate-900/60 dark:text-white dark:aria-[invalid=true]:border-red-400'
const REF_INPUT_CLASS =
  'rounded border border-slate-500 bg-slate-50 px-2 py-1 text-xs text-slate-700 placeholder:text-muted focus:border-teal-500 focus:outline-none aria-[invalid=true]:border-red-600 dark:border-white/40 dark:bg-slate-900/40 dark:text-slate-200 dark:aria-[invalid=true]:border-red-400'

interface ParameterInputState {
  value: string
  unit: string
  refMin: string
  refMax: string
}

function createInitialParamState(): Record<HemogramaKey, ParameterInputState> {
  const initial = {} as Record<HemogramaKey, ParameterInputState>
  for (const category of PARAMETER_CATEGORIES) {
    for (const param of category.parameters) {
      initial[param.key] = {
        value: '',
        unit: param.defaultUnit,
        refMin: '',
        refMax: '',
      }
    }
  }
  return initial
}

export function ManualExamForm({ petId, petSpecies }: ManualExamFormProps) {
  const router = useRouter()
  // ITER-002 (AC12): uma chave de idempotência por lançamento; reenviada em
  // duplo clique ou nova tentativa (o servidor devolve o mesmo exame) e
  // trocada só depois de um envio confirmado.
  const [submitter] = useState(() => createIdempotentSubmitter())

  const [isOpen, setIsOpen] = useState(false)
  const [collectionDate, setCollectionDate] = useState('')
  const [resultDate, setResultDate] = useState('')
  const [laboratory, setLaboratory] = useState('')
  const [paramState, setParamState] = useState<Record<HemogramaKey, ParameterInputState>>(createInitialParamState)
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [invalidTarget, setInvalidTarget] = useState<InvalidTarget | null>(null)
  const [attempt, setAttempt] = useState(0)
  const formRef = useRef<HTMLFormElement>(null)
  useFocusFirstInvalid(formRef, attempt)

  function updateParameter(key: HemogramaKey, field: keyof ParameterInputState, nextValue: string) {
    setParamState((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        [field]: nextValue,
      },
    }))
  }

  function resetForm() {
    setCollectionDate('')
    setResultDate('')
    setLaboratory('')
    setParamState(createInitialParamState())
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitter.inFlight) return

    setErrorMessage(null)
    setSuccessMessage(null)
    setInvalidTarget(null)

    const today = todayInSaoPaulo()
    const dateError = validateManualDates(collectionDate, resultDate, today)
    if (dateError) {
      setErrorMessage(dateError)
      // Mesma regra, só para localizar o campo: sem a data do resultado, o erro é da coleta.
      setInvalidTarget({ kind: validateManualDates(collectionDate, '', today) ? 'collection' : 'result' })
      setAttempt((n) => n + 1)
      return
    }

    const fields = PARAMETER_CATEGORIES.flatMap((category) => category.parameters.map((param) => ({
      ...param,
      ...paramState[param.key],
    })))
    const built = buildManualItems(fields)
    if (!built.ok) {
      setErrorMessage(built.message)
      // Mesma função, parâmetro a parâmetro, só para localizar o campo da mensagem.
      const failing = fields.find((field) => !buildManualItems([field]).ok)
      if (failing) {
        const valueOk = buildManualItems([{ ...failing, refMin: '', refMax: '' }]).ok
        setInvalidTarget({ kind: 'param', key: failing.key, part: valueOk ? 'refs' : 'value' })
      }
      setAttempt((n) => n + 1)
      return
    }
    const items = built.items

    setSubmitting(true)

    const payload = {
      collectionDate: collectionDate.trim(),
      resultDate: resultDate.trim() ? resultDate.trim() : null,
      laboratory: laboratory.trim() ? laboratory.trim() : null,
      items,
    }

    try {
      const result = await submitter.submit(
        (idempotencyKey) => requestJsonMutation(
          `/api/lab/pacientes/${petId}/exames-manuais`,
          { ...payload, idempotencyKey },
        ),
        (outcome) => outcome.ok,
      )

      if (!result.ok) {
        setErrorMessage(
          isMutationOutcomeAmbiguous(result)
            ? 'Não foi possível confirmar o salvamento. Envie de novo: o mesmo lançamento não será duplicado.'
            : result.error ?? 'Não foi possível salvar o lançamento manual.',
        )
        return
      }

      resetForm()
      setSuccessMessage(
        `${items.length} parâmetro${items.length === 1 ? '' : 's'} registrado${items.length === 1 ? '' : 's'} com sucesso na planilha evolutiva.`,
      )
      setIsOpen(false)
      router.refresh()
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Não foi possível salvar o lançamento manual.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section
      aria-label="Lançamento manual de exame laboratorial"
      className="rounded-xl border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-[#0F2244] dark:text-white"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Lançar Exame Manualmente (Sem PDF / Custo Zero IA)
          </h2>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
            Digite valores diretamente na planilha evolutiva{petSpecies ? ` (${petSpecies})` : ''}, sem upload de arquivo e sem consumo de cota de IA.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setIsOpen((prev) => !prev)
            setErrorMessage(null)
          }}
          aria-expanded={isOpen}
          className="inline-flex items-center gap-2 rounded-lg border border-teal-600/30 bg-teal-50 px-3.5 py-2 text-xs font-semibold text-teal-800 transition hover:bg-teal-100 dark:border-teal-400/30 dark:bg-teal-500/15 dark:text-teal-200 dark:hover:bg-teal-500/25"
        >
          {isOpen ? 'Fechar formulário manual' : '+ Lançar exame manual'}
        </button>
      </div>

      {successMessage && (
        <div
          role="status"
          className="mx-4 mb-4 rounded-lg border border-emerald-500/30 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200 sm:mx-5"
        >
          {successMessage}
        </div>
      )}

      {isOpen && (
        <form ref={formRef} onSubmit={handleSubmit} className="border-t border-slate-200 p-4 dark:border-white/10 sm:p-5">
          {errorMessage && (
            <div
              id={ERROR_ID}
              role="alert"
              className="mb-4 rounded-lg border border-rose-500/30 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800 dark:bg-rose-500/15 dark:text-rose-200"
            >
              {errorMessage}
            </div>
          )}

          <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
            {/* Sem `required` nativo no input (ITER-005, AC9): a data vazia chega a validateManualDates,
                que mostra a mensagem própria, marca aria-invalid e leva o foco ao campo. O Field
                mantém "(obrigatório)" e aria-required. */}
            <Field
              id="manual-exam-collection-date"
              label="Data da coleta"
              required
              labelClassName={LABEL_CLASS}
              externalErrorId={invalidTarget?.kind === 'collection' ? ERROR_ID : null}
            >
              {(control) => (
                <input
                  {...control}
                  type="date"
                  max={todayInSaoPaulo()}
                  value={collectionDate}
                  onChange={(e) => setCollectionDate(e.target.value)}
                  className={DATE_INPUT_CLASS}
                />
              )}
            </Field>

            <Field
              id="manual-exam-result-date"
              label="Data do resultado"
              optional
              labelClassName={LABEL_CLASS}
              externalErrorId={invalidTarget?.kind === 'result' ? ERROR_ID : null}
            >
              {(control) => (
                <input
                  {...control}
                  type="date"
                  max={todayInSaoPaulo()}
                  value={resultDate}
                  onChange={(e) => setResultDate(e.target.value)}
                  className={DATE_INPUT_CLASS}
                />
              )}
            </Field>

            <Field id="manual-exam-laboratory" label="Laboratório" optional labelClassName={LABEL_CLASS}>
              {(control) => (
                <input
                  {...control}
                  type="text"
                  maxLength={120}
                  placeholder="Ex: LabVet Central"
                  value={laboratory}
                  onChange={(e) => setLaboratory(e.target.value)}
                  className={DATE_INPUT_CLASS}
                />
              )}
            </Field>
          </div>

          <div className="space-y-4">
            {PARAMETER_CATEGORIES.map((category, categoryIndex) => (
              <details
                key={category.id}
                open={categoryIndex === 0}
                className="group rounded-lg border border-slate-200 bg-slate-50/60 p-3.5 dark:border-white/10 dark:bg-slate-900/40"
              >
                <summary className="cursor-pointer list-none font-medium text-slate-900 dark:text-white">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-sm font-semibold">{category.title}</span>
                      <p className="text-xs font-normal text-muted">
                        {category.description}
                      </p>
                    </div>
                    <span className="text-xs text-muted transition group-open:rotate-180" aria-hidden>
                      ▼
                    </span>
                  </div>
                </summary>

                <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {category.parameters.map((param) => {
                    const state = paramState[param.key]
                    const target = invalidTarget?.kind === 'param' && invalidTarget.key === param.key ? invalidTarget : null
                    const refsInvalid = target?.part === 'refs'
                    return (
                      <Field
                        key={param.key}
                        id={`param-val-${param.key}`}
                        label={param.label}
                        labelClassName="text-xs font-semibold text-slate-800 dark:text-slate-100"
                        aside={<span className="text-[11px] text-muted">{state.unit || param.defaultUnit}</span>}
                        externalErrorId={target?.part === 'value' ? ERROR_ID : null}
                        className="rounded-lg border border-slate-200/80 bg-white p-2.5 dark:border-white/10 dark:bg-[#0F2244]"
                      >
                        {(control) => (
                          <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                            <input
                              {...control}
                              type="text"
                              inputMode="decimal"
                              placeholder="Valor"
                              value={state.value}
                              onChange={(e) => updateParameter(param.key, 'value', e.target.value)}
                              className="rounded border border-slate-500 bg-white px-2 py-1 text-xs text-slate-900 placeholder:text-muted focus:border-teal-500 focus:outline-none aria-[invalid=true]:border-red-600 dark:border-white/40 dark:bg-slate-900/70 dark:text-white dark:aria-[invalid=true]:border-red-400"
                            />
                            <input
                              type="text"
                              inputMode="decimal"
                              aria-label={`Referência mínima de ${param.label}`}
                              aria-invalid={refsInvalid || undefined}
                              aria-describedby={refsInvalid ? ERROR_ID : undefined}
                              placeholder="Ref. mín"
                              value={state.refMin}
                              onChange={(e) => updateParameter(param.key, 'refMin', e.target.value)}
                              className={REF_INPUT_CLASS}
                            />
                            <input
                              type="text"
                              inputMode="decimal"
                              aria-label={`Referência máxima de ${param.label}`}
                              aria-invalid={refsInvalid || undefined}
                              aria-describedby={refsInvalid ? ERROR_ID : undefined}
                              placeholder="Ref. máx"
                              value={state.refMax}
                              onChange={(e) => updateParameter(param.key, 'refMax', e.target.value)}
                              className={REF_INPUT_CLASS}
                            />
                          </div>
                        )}
                      </Field>
                    )
                  })}
                </div>
              </details>
            ))}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              disabled={submitting}
              onClick={() => {
                resetForm()
                setErrorMessage(null)
                setInvalidTarget(null)
              }}
              className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-50 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/5"
            >
              Limpar campos
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-800 disabled:opacity-50"
            >
              {submitting ? 'Salvando lançamento...' : 'Salvar Exame Manual'}
            </button>
          </div>
        </form>
      )}
    </section>
  )
}

export default ManualExamForm
