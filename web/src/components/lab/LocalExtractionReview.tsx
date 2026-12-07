'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import {
  CheckCircle2,
  CircleStop,
  Cpu,
  Loader2,
  Plus,
  ShieldCheck,
  TriangleAlert,
} from 'lucide-react'
import type { ResultadoIA } from '@/lib/lab/transform-laudo-data'
import { LOCAL_PARAMETER_CATALOG } from '@/lib/lab/local-extraction/parameter-catalog'
import { extractLocalDraftFromPdf } from '@/lib/lab/local-extraction/pdf-extractor.client'
import type { LocalPdfExtractionProgress } from '@/lib/lab/local-extraction/pdf-extractor.client'
import { extractLocalDraftFromImage } from '@/lib/lab/local-extraction/image-extractor.client'
import { photoErrorMessage } from '@/lib/lab/local-extraction/photo-intake'
import { pdfExtractionFailure } from '@/lib/lab/local-extraction/pdf-extraction-error'
import {
  buildLocalReviewBody,
  canSaveLocalReview,
  LocalSaveResponseError,
  localReviewPresentation,
  localSaveFailureMessage,
  localSaveResponseMessage,
  selectedReviewItems,
} from '@/lib/lab/local-extraction/local-review'
import type {
  LocalExtractedItem,
  LocalExtractionDraft,
} from '@/lib/lab/local-extraction/types'
import { createIdempotentSubmitter } from '@/lib/lab/lab-submission'
import { ReviewItemCard, ReviewMetadataFields } from './ReviewFields'

interface Props {
  file: File
  /**
   * LAB-ING-002: cópia sanitizada da foto (sem metadados). Quando presente, a
   * leitura é feita sobre ela, e não sobre o PDF gerado a partir dela.
   */
  photoImage?: Blob | null
  laudoId: string | null
  disabled?: boolean
  onSaved: (result: ResultadoIA) => void
}

export function LocalExtractionReview({ file, photoImage = null, laudoId, disabled = false, onSaved }: Props) {
  const input = photoImage ? 'photo' as const : 'pdf' as const
  const [draft, setDraft] = useState<LocalExtractionDraft | null>(null)
  const [progress, setProgress] = useState<LocalPdfExtractionProgress | null>(null)
  const [phase, setPhase] = useState<'idle' | 'extracting' | 'review' | 'saving' | 'saved' | 'error'>('idle')
  const [error, setError] = useState<string | null>(null)
  const [confirmed, setConfirmed] = useState(false)
  const [manualKey, setManualKey] = useState(LOCAL_PARAMETER_CATALOG[0].key)
  const controllerRef = useRef<AbortController | null>(null)
  // ITER-002 (AC12): uma chave de idempotência por revisão aberta, reenviada
  // em duplo clique ou nova tentativa; o servidor devolve o mesmo resultado.
  const [submitter] = useState(() => createIdempotentSubmitter())

  useEffect(() => () => controllerRef.current?.abort(), [])

  const selectedItems = useMemo(() => selectedReviewItems(draft), [draft])
  const duplicateSelected = new Set(selectedItems.map((item) => item.key)).size !== selectedItems.length

  function updateItem(id: string, updater: (item: LocalExtractedItem) => LocalExtractedItem) {
    setDraft((current) => current
      ? { ...current, items: current.items.map((item) => item.id === id ? updater(item) : item) }
      : current)
    setConfirmed(false)
  }

  async function extract() {
    controllerRef.current?.abort()
    const controller = new AbortController()
    controllerRef.current = controller
    setPhase('extracting')
    setError(null)
    setConfirmed(false)

    try {
      const options = { signal: controller.signal, onProgress: setProgress }
      const extracted = photoImage
        ? await extractLocalDraftFromImage(photoImage, options)
        : await extractLocalDraftFromPdf(file, options)
      setDraft(extracted)
      setPhase('review')
    } catch (reason) {
      if (photoImage) {
        // AC15: mensagens fixas; o texto bruto do erro nunca chega à tela.
        const aborted = reason instanceof DOMException && reason.name === 'AbortError'
        setPhase(aborted ? 'idle' : 'error')
        setError(photoErrorMessage(reason))
      } else {
        // REL-FIX-023 (B-60): mensagem da tabela, cancelamento ou texto fixo;
        // o texto bruto do erro nunca chega à tela.
        const { cancelled, message } = pdfExtractionFailure(reason)
        setPhase(cancelled ? 'idle' : 'error')
        setError(message)
      }
    } finally {
      if (controllerRef.current === controller) controllerRef.current = null
    }
  }

  function cancelExtraction() {
    controllerRef.current?.abort()
  }

  function addManualItem() {
    if (!draft) return
    const definition = LOCAL_PARAMETER_CATALOG.find((item) => item.key === manualKey)
    if (!definition) return
    const item: LocalExtractedItem = {
      id: `manual-${definition.key}-${crypto.randomUUID()}`,
      key: definition.key,
      label: definition.label,
      value: null,
      valueText: '',
      qualifier: null,
      unit: null,
      referenceMin: null,
      referenceMax: null,
      referenceMinText: '',
      referenceMaxText: '',
      referenceText: null,
      rawLine: 'Adicionado manualmente',
      page: 0,
      confidence: 'low',
      flags: ['manual'],
      selected: false,
    }
    setDraft({ ...draft, items: [...draft.items, item] })
    setConfirmed(false)
  }

  const presentation = localReviewPresentation(input, draft?.source ?? 'ocr')
  const canSave = canSaveLocalReview({
    disabled,
    saving: phase === 'saving',
    laudoId,
    confirmed,
    selectedCount: selectedItems.length,
    duplicateSelected,
  })

  async function saveReviewedResults() {
    if (!draft || !canSave) return
    if (submitter.inFlight) return
    setPhase('saving')
    setError(null)

    type SaveBody = { ok?: boolean; error?: string; data?: ResultadoIA } | null
    try {
      const { response, body } = await submitter.submit(async (idempotencyKey) => {
        const sent = await fetch(`/api/laudos/${laudoId}/results-local`, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(buildLocalReviewBody(draft, selectedItems, input, idempotencyKey)),
        })
        return { response: sent, body: await sent.json().catch(() => null) as SaveBody }
      }, ({ response: sent, body: parsed }) => sent.ok && Boolean(parsed?.ok))
      if (!response.ok || !body?.ok || !body.data) {
        throw new LocalSaveResponseError(localSaveResponseMessage(body))
      }
      setPhase('saved')
      onSaved(body.data)
    } catch (reason) {
      // REL-FIX-019 (B-40): só o erro controlado da resposta mostra o texto do
      // servidor; queda de conexão e qualquer outro motivo mostram texto fixo.
      setPhase('review')
      setError(localSaveFailureMessage(reason))
    }
  }

  if (phase === 'saved') {
    return (
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-500/20 dark:bg-emerald-500/10" role="status">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden />
          <div>
            <p className="text-sm font-semibold text-emerald-900 dark:text-emerald-200">Resultados salvos sem API paga</p>
            <p className="mt-1 text-xs text-emerald-700 dark:text-emerald-300">Os valores conferidos já podem aparecer na evolução e na exportação.</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <section className="space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 dark:border-emerald-500/20 dark:bg-emerald-500/5" aria-labelledby="local-extraction-title">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 dark:bg-emerald-500/15">
          <Cpu className="h-5 w-5 text-emerald-700 dark:text-emerald-300" aria-hidden />
        </div>
        <div>
          <h3 id="local-extraction-title" className="text-sm font-bold text-emerald-950 dark:text-emerald-100">Extração gratuita no dispositivo</h3>
          <p className="mt-1 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
            Sem OpenAI ou Gemini. O texto é processado neste navegador; você confere cada número antes de salvar.
          </p>
        </div>
      </div>

      {(phase === 'idle' || phase === 'error') && (
        <button
          type="button"
          onClick={() => void extract()}
          disabled={disabled}
          className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Cpu className="h-4 w-4" aria-hidden />
          Extrair parâmetros gratuitamente
        </button>
      )}

      {phase === 'extracting' && (
        <div className="space-y-3" role="status" aria-live="polite">
          <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-white p-3 dark:border-emerald-500/20 dark:bg-white/5">
            <Loader2 className="h-5 w-5 shrink-0 animate-spin text-emerald-700" aria-hidden />
            <p className="min-w-0 flex-1 text-sm font-medium text-slate-700 dark:text-science-100">
              {progress?.message ?? 'Preparando extração local…'}
            </p>
            <button type="button" onClick={cancelExtraction} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:text-science-200 dark:hover:bg-white/10">
              <CircleStop className="h-4 w-4" aria-hidden />
              Cancelar
            </button>
          </div>
          <p className="text-xs text-emerald-700 dark:text-emerald-300">
            {photoImage
              ? 'A leitura de foto pode demorar mais em celulares e tablets.'
              : 'Em PDFs escaneados, o OCR pode demorar mais em celulares e tablets.'}
          </p>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-200" role="alert">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <p>{error}</p>
        </div>
      )}

      {draft && (phase === 'review' || phase === 'saving') && (
        <div className="space-y-4">
          <div className="rounded-xl border border-emerald-200 bg-white p-3 text-xs text-slate-600 dark:border-emerald-500/20 dark:bg-white/5 dark:text-science-200">
            <p className="font-semibold text-slate-800 dark:text-white">
              {draft.items.length} leitura{draft.items.length === 1 ? '' : 's'} encontrada{draft.items.length === 1 ? '' : 's'} · {presentation.sourceLabel}
            </p>
            {presentation.fixedWarning && (
              <p className="mt-1 font-semibold text-amber-800 dark:text-amber-200">{presentation.fixedWarning}</p>
            )}
            {draft.warnings.map((warning) => <p key={warning} className="mt-1 text-amber-700 dark:text-amber-300">{warning}</p>)}
          </div>

          <ReviewMetadataFields
            metadata={draft.metadata}
            onChange={(metadata) => {
              setDraft({ ...draft, metadata })
              setConfirmed(false)
            }}
          />

          <div className="space-y-3">
            {draft.items.map((item) => (
              <ReviewItemCard
                key={item.id}
                item={item}
                onChange={(updater) => updateItem(item.id, updater)}
              />
            ))}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <select
              value={manualKey}
              onChange={(event) => setManualKey(event.target.value as typeof manualKey)}
              className="min-h-11 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-white/10 dark:bg-[#0F2244] dark:text-white"
              aria-label="Parâmetro para adicionar manualmente"
            >
              {LOCAL_PARAMETER_CATALOG.map((parameter) => (
                <option key={parameter.key} value={parameter.key}>{parameter.label}</option>
              ))}
            </select>
            <button type="button" onClick={addManualItem} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-science-100">
              <Plus className="h-4 w-4" aria-hidden />
              Adicionar manualmente
            </button>
          </div>

          {duplicateSelected && (
            <p className="text-xs font-semibold text-red-700 dark:text-red-300" role="alert">Mantenha apenas um valor selecionado para cada parâmetro.</p>
          )}

          <label className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3 text-xs leading-relaxed text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-science-100">
            <input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-emerald-700" />
            <span>
              {presentation.confirmationText
                ?? 'Conferi os parâmetros selecionados, os números, as unidades e as faixas comparando com o PDF original.'}
            </span>
          </label>

          {!laudoId && (
            <p className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs text-blue-800 dark:border-blue-500/20 dark:bg-blue-500/10 dark:text-blue-200">
              {photoImage
                ? 'Revisão pronta. Use “Enviar foto ao histórico” acima; depois salve estes valores sem precisar repetir a leitura.'
                : 'Revisão pronta. Use “Enviar PDF ao histórico” acima; depois salve estes valores sem precisar repetir a extração.'}
            </p>
          )}

          <button
            type="button"
            onClick={() => void saveReviewedResults()}
            disabled={!canSave}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {phase === 'saving' ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <ShieldCheck className="h-4 w-4" aria-hidden />}
            Salvar valores conferidos e gerar tabela
          </button>
        </div>
      )}
    </section>
  )
}
