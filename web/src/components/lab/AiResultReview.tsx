'use client'

import { useMemo, useRef, useState } from 'react'
import { Loader2, ShieldCheck, TriangleAlert } from 'lucide-react'
import type { ResultadoIA } from '@/lib/lab/transform-laudo-data'
import type { LocalExtractedItem, LocalExtractionMetadata } from '@/lib/lab/local-extraction/types'
import {
  aiReviewAnalyteLabel,
  buildAiReviewItems,
  buildAiReviewMetadata,
  buildAiReviewRequestBody,
  checkAiReviewDraft,
} from '@/lib/lab/ai-review'
import {
  AiReviewResponseError,
  aiReviewFailureMessage,
  aiReviewResponseMessage,
} from '@/lib/lab/ai-review-failure'
import { ReviewItemCard, ReviewMetadataFields } from './ReviewFields'

interface Props {
  laudoId: string
  /** `resultado_ia` lido pela IA (laudo em `aguardando_revisao`). */
  result: unknown
  disabled?: boolean
  onConfirmed: (result: ResultadoIA | null) => void
  /** A1: o veterinário descartou a leitura (laudo vai para `erro`). */
  onRejected: () => void
}

type ConfirmBody = {
  ok?: boolean
  error?: string
  disposition?: 'confirmed' | 'already_confirmed'
  data?: ResultadoIA | null
} | null

/**
 * ITER-002 (AC10/AC11): revisão humana do resultado lido pela IA. Reaproveita
 * o cartão e os campos da revisão da extração local; aqui a unidade de cada
 * analito incluído é obrigatória (texto livre, como no laudo impresso; a
 * unidade canônica é escopo da Sprint 1) e não há faixa de referência.
 * Só depois da confirmação o laudo vai para `concluido` e entra na evolução.
 */
export function AiResultReview({ laudoId, result, disabled = false, onConfirmed, onRejected }: Props) {
  const [items, setItems] = useState<LocalExtractedItem[]>(() => buildAiReviewItems(result))
  const [metadata, setMetadata] = useState<LocalExtractionMetadata>(() => buildAiReviewMetadata(result))
  const [confirmed, setConfirmed] = useState(false)
  const [phase, setPhase] = useState<'review' | 'saving' | 'rejecting'>('review')
  const [error, setError] = useState<string | null>(null)
  const [attempted, setAttempted] = useState(false)
  // Duplo clique no mesmo tick: o estado ainda não mudou, o ref já.
  const inFlightRef = useRef(false)

  const check = useMemo(() => checkAiReviewDraft(items), [items])

  function updateItem(id: string, updater: (item: LocalExtractedItem) => LocalExtractedItem) {
    setItems((current) => current.map((item) => (item.id === id ? updater(item) : item)))
    setConfirmed(false)
  }

  async function confirmReview() {
    setAttempted(true)
    if (inFlightRef.current || !confirmed || !check.ok) return
    inFlightRef.current = true
    setPhase('saving')
    setError(null)
    try {
      const response = await fetch(`/api/laudos/${laudoId}/review`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(buildAiReviewRequestBody(items, metadata)),
      })
      const body = await response.json().catch(() => null) as ConfirmBody
      if (!response.ok || !body?.ok) {
        throw new AiReviewResponseError(aiReviewResponseMessage('confirm', body))
      }
      onConfirmed(body.data ?? null)
    } catch (reason) {
      setPhase('review')
      setError(aiReviewFailureMessage('confirm', reason))
    } finally {
      inFlightRef.current = false
    }
  }

  async function rejectReading() {
    if (inFlightRef.current) return
    const accepted = window.confirm(
      'Rejeitar a leitura da IA? Nada será incluído na evolução. Esta leitura já consumiu 1 análise da sua cota '
      + 'e ela não é devolvida. Reenviar o laudo para a IA consome outra análise.',
    )
    if (!accepted) return
    inFlightRef.current = true
    setPhase('rejecting')
    setError(null)
    try {
      const response = await fetch(`/api/laudos/${laudoId}/review/reject`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
      })
      const body = await response.json().catch(() => null) as { ok?: boolean; error?: string } | null
      if (!response.ok || !body?.ok) {
        throw new AiReviewResponseError(aiReviewResponseMessage('reject', body))
      }
      onRejected()
    } catch (reason) {
      setPhase('review')
      setError(aiReviewFailureMessage('reject', reason))
    } finally {
      inFlightRef.current = false
    }
  }

  const busy = phase !== 'review'
  const missingLabels = check.missingUnits.map((key) => aiReviewAnalyteLabel(key) ?? key)

  return (
    <section
      className="space-y-4 rounded-2xl border border-amber-200 bg-amber-50/60 p-4 dark:border-amber-500/20 dark:bg-amber-500/5"
      aria-labelledby={`ai-review-title-${laudoId}`}
    >
      <div>
        <h3 id={`ai-review-title-${laudoId}`} className="text-sm font-bold text-amber-950 dark:text-amber-100">
          Revisar valores lidos pela IA
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-amber-900 dark:text-amber-200">
          Estes valores ainda não aparecem na evolução, nos gráficos nem na exportação. Compare cada número com o PDF,
          informe a unidade como está impressa no laudo e confirme. Desmarque o que não quiser registrar.
        </p>
      </div>

      {items.length === 0 ? (
        <>
          <p className="rounded-xl border border-amber-200 bg-white p-3 text-xs text-amber-900 dark:border-amber-500/20 dark:bg-white/5 dark:text-amber-200">
            A IA não encontrou valores numéricos neste laudo. Use a extração gratuita ou o lançamento manual.
          </p>
          {error && (
            <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-200">
              <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <p>{error}</p>
            </div>
          )}
        </>
      ) : (
        <>
          <ReviewMetadataFields
            metadata={metadata}
            disabled={disabled || busy}
            onChange={(next) => {
              setMetadata(next)
              setConfirmed(false)
            }}
          />

          <div className="space-y-3">
            {items.map((item) => (
              <ReviewItemCard
                key={item.id}
                item={item}
                showReferences={false}
                unitRequired
                disabled={disabled || busy}
                onChange={(updater) => updateItem(item.id, updater)}
              />
            ))}
          </div>

          {(attempted || confirmed) && missingLabels.length > 0 && (
            <p role="alert" className="text-xs font-semibold text-red-700 dark:text-red-300">
              Informe a unidade de: {missingLabels.join(', ')}.
            </p>
          )}

          <label className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3 text-xs leading-relaxed text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-science-100">
            <input
              type="checkbox"
              checked={confirmed}
              disabled={disabled || busy}
              onChange={(event) => setConfirmed(event.target.checked)}
              className="mt-0.5 h-5 w-5 shrink-0 accent-amber-700"
            />
            <span>Conferi os valores e as unidades selecionados comparando com o PDF original.</span>
          </label>

          {error && (
            <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-200">
              <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <p>{error}</p>
            </div>
          )}

          <button
            type="button"
            onClick={() => void confirmReview()}
            disabled={disabled || busy || !confirmed || check.selectedCount === 0}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-amber-700 px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-amber-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {phase === 'saving' ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <ShieldCheck className="h-4 w-4" aria-hidden />}
            Confirmar revisão e incluir na evolução
          </button>
        </>
      )}

      <button
        type="button"
        onClick={() => void rejectReading()}
        disabled={disabled || busy}
        className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/15 dark:bg-white/5 dark:text-science-100"
      >
        {phase === 'rejecting' ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
        Rejeitar leitura da IA
      </button>
      <p className="text-center text-[11px] text-slate-500 dark:text-science-300">
        Rejeitar não devolve a análise já consumida; reenviar para a IA consome outra.
      </p>
    </section>
  )
}
