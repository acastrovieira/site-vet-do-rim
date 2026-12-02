'use client'

import { useEffect, useRef } from 'react'
import Link from 'next/link'
import { AlertTriangle, RefreshCw, ArrowLeft } from 'lucide-react'
import { errorBoundaryLogContext, errorDigest } from '@/lib/error-boundary'

/**
 * Boundary de erro do segmento `/lab` (ITER-005, AC18; D9).
 *
 * Renderiza dentro do `LabShell` (o layout do `/lab`). Limite do Next 16:
 * `error.tsx` NÃO envolve o `layout.tsx` do mesmo segmento, então um erro
 * lançado por `app/lab/layout.tsx` (ex.: falha ao carregar o contexto da
 * clínica) continua indo para `app/error.tsx`.
 *
 * Nunca exibe `message`, stack nem dado de paciente; loga só `digest` e tipo.
 * `retry` (estável desde a 16.3.0) refaz a busca dos Server Components do
 * segmento antes de renderizar de novo.
 */
export default function LabError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const headingRef = useRef<HTMLHeadingElement>(null)
  const digest = errorDigest(error)

  useEffect(() => {
    console.error('[LabError]', errorBoundaryLogContext(error))
  }, [error])

  useEffect(() => {
    headingRef.current?.focus()
  }, [])

  return (
    <div className="flex min-h-[50vh] items-center justify-center px-4 py-12">
      <div className="w-full max-w-md text-center">
        <div className="mb-6 flex justify-center" aria-hidden>
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-red-100 bg-red-50 dark:border-red-500/20 dark:bg-red-500/10">
            <AlertTriangle className="h-8 w-8 text-red-700 dark:text-red-300" strokeWidth={1.5} />
          </div>
        </div>

        <h1
          ref={headingRef}
          tabIndex={-1}
          className="mb-2 font-display text-2xl font-bold text-slate-900 outline-none dark:text-white"
        >
          Não foi possível carregar esta página
        </h1>
        <p className="mb-8 text-sm leading-relaxed text-slate-600 dark:text-science-200">
          Ocorreu um erro inesperado. Tente novamente ou volte ao início.
          {digest && (
            <span className="mt-2 block font-mono text-xs text-muted">
              Ref: {digest}
            </span>
          )}
        </p>

        <div className="flex flex-col justify-center gap-3 sm:flex-row">
          <button
            type="button"
            onClick={() => retry()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-500 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-600"
          >
            <RefreshCw className="h-4 w-4" aria-hidden />
            Tentar novamente
          </button>
          <Link
            href="/lab"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-white/20 dark:text-science-100 dark:hover:bg-white/5"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Voltar ao Lab
          </Link>
        </div>
      </div>
    </div>
  )
}
