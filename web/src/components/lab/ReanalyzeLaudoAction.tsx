'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Loader2, RotateCcw } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import {
  createSingleFlight,
  decideAfterStatusCheck,
  fetchLaudoStatus,
  interpretParseLaudoOutcome,
  REANALYSIS_NOTICE_TEXT,
  reanalysisNoticeAfterFailure,
  type ReanalysisNotice,
} from '@/lib/lab/laudo-reanalysis'
import { invokeParseLaudo } from '@/lib/lab/parse-laudo-client'

type Phase =
  | { kind: 'idle' }
  | { kind: 'confirming' }
  | { kind: 'running' }
  | { kind: 'checking' }
  | { kind: 'message'; text: string; tone: 'info' | 'error'; reviewHref?: string; canCheckStatus?: boolean; canRetry?: boolean }

/**
 * ITER-002.1 (AC5, AC8, AC9, AC10): "Analisar com IA novamente" na lista de
 * laudos. O clique abre um passo de confirmação com o aviso de cota (AC8);
 * só a confirmação invoca `parse-laudo`. Depois, a mensagem só afirma o que
 * o servidor confirmou (AC9), e a lista é recarregada. Desfecho desconhecido
 * consulta o estado real antes de liberar nova tentativa (AC10).
 * A visibilidade desta ação é só UX; quem autoriza é o servidor.
 */
export function ReanalyzeLaudoAction({
  laudoId,
  petId,
  notice,
}: {
  laudoId: string
  petId: string
  notice: ReanalysisNotice
}) {
  const router = useRouter()
  const [supabase] = useState(() => createClient())
  const [flight] = useState(() => createSingleFlight())
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' })
  const [currentNotice, setCurrentNotice] = useState<ReanalysisNotice>(notice)
  const reviewHref = `/lab/pacientes/${petId}/laudos/${laudoId}/revisao`

  /** Consulta o estado real e decide (AC10). Chamado dentro do single-flight. */
  async function applyStatusCheck(prefix?: string) {
    setPhase({ kind: 'checking' })
    const decision = decideAfterStatusCheck(await fetchLaudoStatus(laudoId))
    const text = prefix ? `${prefix} ${decision.message}` : decision.message
    if (decision.kind === 'retry_allowed') {
      setCurrentNotice(decision.notice)
      setPhase({ kind: 'message', text, tone: 'info', canRetry: true })
    } else if (decision.kind === 'review') {
      setPhase({ kind: 'message', text, tone: 'info', reviewHref })
    } else if (decision.kind === 'still_processing' || decision.kind === 'blocked') {
      setPhase({ kind: 'message', text, tone: 'error', canCheckStatus: true })
    } else {
      setPhase({ kind: 'message', text, tone: 'info' })
    }
    router.refresh()
  }

  async function checkStatus() {
    await flight.run(() => applyStatusCheck())
  }

  async function analyze() {
    await flight.run(async () => {
      setPhase({ kind: 'running' })
      const outcome = interpretParseLaudoOutcome(await invokeParseLaudo(supabase, laudoId))
      if (outcome.kind === 'review') {
        router.push(reviewHref)
        router.refresh()
        return
      }
      if (outcome.kind === 'unknown_outcome') {
        // Antes de liberar outro envio, confere o estado real no servidor.
        await applyStatusCheck(outcome.message)
        return
      }
      if (outcome.kind === 'failure' || outcome.kind === 'attempts_exhausted' || outcome.kind === 'terminal') {
        // O aviso recebido por prop vem do `erro_ia` anterior; depois de uma
        // resposta nova, vale a situação de cota que o servidor informou.
        setCurrentNotice(reanalysisNoticeAfterFailure(outcome.quota))
      }
      setPhase({
        kind: 'message',
        text: outcome.message,
        tone: outcome.kind === 'processing' ? 'info' : 'error',
        reviewHref: outcome.kind === 'awaiting_review' ? reviewHref : undefined,
        canRetry: outcome.canRetry,
      })
      router.refresh()
    })
  }

  const busy = phase.kind === 'running' || phase.kind === 'checking'

  return (
    <div className="w-full space-y-2 sm:w-auto">
      {(phase.kind === 'idle' || (phase.kind === 'message' && phase.canRetry)) && (
        <button
          type="button"
          onClick={() => setPhase({ kind: 'confirming' })}
          className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg bg-brand-500 px-3 text-xs font-semibold text-white hover:bg-brand-600"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden />
          Analisar com IA novamente
        </button>
      )}

      {/* Continua montado (desabilitado) durante a chamada: sem salto de
          layout, o 2º clique de um duplo clique não cai em outro botão. */}
      {(phase.kind === 'confirming' || phase.kind === 'running') && (
        <div role="dialog" aria-label="Confirmar nova análise por IA" className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-200">
          <p>{REANALYSIS_NOTICE_TEXT[currentNotice]}</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void analyze()}
              disabled={busy}
              className="inline-flex min-h-9 items-center rounded-lg bg-amber-700 px-3 font-semibold text-white hover:bg-amber-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Confirmar e analisar
            </button>
            <button
              type="button"
              onClick={() => setPhase({ kind: 'idle' })}
              disabled={busy}
              className="inline-flex min-h-9 items-center rounded-lg border border-amber-300 bg-white px-3 font-semibold text-amber-900 hover:bg-amber-100 dark:bg-white/5 dark:text-amber-200"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {busy && (
        <p role="status" aria-live="polite" className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-science-200">
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
          {phase.kind === 'running' ? 'IA analisando o laudo…' : 'Verificando o status do laudo…'}
        </p>
      )}

      {phase.kind === 'message' && (
        <div
          role={phase.tone === 'error' ? 'alert' : 'status'}
          className={`space-y-2 rounded-xl border p-3 text-xs ${
            phase.tone === 'error'
              ? 'border-red-200 bg-red-50 text-red-800 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-200'
              : 'border-slate-200 bg-white text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-science-100'
          }`}
        >
          <p>{phase.text}</p>
          {phase.reviewHref && (
            <Link href={phase.reviewHref} className="inline-flex min-h-9 items-center rounded-lg bg-amber-700 px-3 font-semibold text-white hover:bg-amber-800">
              Revisar
            </Link>
          )}
          {phase.canCheckStatus && (
            <button
              type="button"
              onClick={() => void checkStatus()}
              className="inline-flex min-h-9 items-center rounded-lg border border-slate-300 bg-white px-3 font-semibold text-slate-700 hover:bg-slate-50 dark:bg-white/5 dark:text-science-100"
            >
              Verificar status do laudo
            </button>
          )}
        </div>
      )}
    </div>
  )
}
