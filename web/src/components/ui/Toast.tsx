'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, AlertTriangle, CheckCircle2, Info, AlertCircle } from 'lucide-react'
import {
  TOAST_MAX_VISIBLE,
  addToast,
  hiddenToastsLabel,
  pauseToastTimer,
  resumeToastTimer,
  startToastTimer,
  toastAnnouncement,
  toastDuration,
  toastLiveRegion,
  visibleToasts,
  type NewToast,
  type ToastEntry,
  type ToastTimerState,
  type ToastType,
} from '@/lib/toast-policy'

/* ── Tipos ──────────────────────────────────────────────── */

export type { ToastType }

interface ToastContextValue {
  toast: (opts: NewToast) => void
  dismiss: (id: string) => void
}

/* ── Contexto ───────────────────────────────────────────── */

const ToastContext = createContext<ToastContextValue | null>(null)

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast precisa estar dentro de <ToastProvider>')
  return ctx
}

/* ── Helpers visuais ────────────────────────────────────── */

const config: Record<ToastType, {
  icon: React.ElementType
  bg: string
  border: string
  iconColor: string
  titleColor: string
  bar: string
}> = {
  error: {
    icon: AlertCircle,
    bg: 'rgba(20, 8, 8, 0.97)',
    border: 'rgba(239, 68, 68, 0.4)',
    iconColor: '#f87171',
    titleColor: '#fca5a5',
    bar: '#ef4444',
  },
  success: {
    icon: CheckCircle2,
    bg: 'rgba(4, 16, 10, 0.97)',
    border: 'rgba(52, 211, 153, 0.4)',
    iconColor: '#34d399',
    titleColor: '#6ee7b7',
    bar: '#10b981',
  },
  warning: {
    icon: AlertTriangle,
    bg: 'rgba(18, 14, 4, 0.97)',
    border: 'rgba(251, 191, 36, 0.4)',
    iconColor: '#fbbf24',
    titleColor: '#fde68a',
    bar: '#f59e0b',
  },
  info: {
    icon: Info,
    bg: 'rgba(4, 10, 20, 0.97)',
    border: 'rgba(96, 165, 250, 0.4)',
    iconColor: '#60a5fa',
    titleColor: '#93c5fd',
    bar: '#3b82f6',
  },
}

/* ── Card de Toast Individual ───────────────────────────── */

/**
 * Cartão visual. Sem `role`/`aria-live` próprios: o anúncio é feito pelas duas
 * regiões vivas fixas do provider (ITER-005, AC17; especificação, seção 5.3).
 */
function ToastCard({
  toast,
  timer,
  onDismiss,
}: {
  toast: ToastEntry
  /** Só para os tipos que expiram; `null` = persistente (sem barra). */
  timer: ToastTimerState | null
  onDismiss: () => void
}) {
  const c = config[toast.type]
  const Icon = c.icon
  const fraction = timer && timer.totalMs > 0 ? timer.remainingMs / timer.totalMs : 0

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 80, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.85, y: 40 }}
      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.stopPropagation()
          onDismiss()
        }
      }}
      className="relative w-full max-w-sm overflow-hidden pointer-events-auto"
      style={{
        background: c.bg,
        border: `1px solid ${c.border}`,
        borderRadius: '16px',
        boxShadow: `0 20px 60px rgba(0,0,0,0.6), 0 0 0 1px ${c.border}, inset 0 1px 0 rgba(255,255,255,0.05)`,
        backdropFilter: 'blur(20px)',
      }}
    >
      {/* Barra lateral colorida */}
      <div
        className="absolute left-0 top-0 bottom-0 w-1 rounded-l-2xl"
        style={{ background: c.bar }}
        aria-hidden
      />

      {/* Conteúdo */}
      <div className="pl-5 pr-4 py-4 flex items-start gap-3.5">
        {/* Ícone */}
        <div
          className="shrink-0 mt-0.5 w-8 h-8 rounded-lg flex items-center justify-center"
          style={{ background: `${c.bar}20` }}
          aria-hidden
        >
          <Icon className="w-4.5 h-4.5" style={{ color: c.iconColor }} strokeWidth={2} />
        </div>

        {/* Texto */}
        <div className="flex-1 min-w-0">
          <p
            className="text-sm font-semibold leading-snug"
            style={{ color: c.titleColor }}
          >
            {toast.title}
            {toast.count > 1 && (
              // Decorativo: a repetição é reanunciada pela região viva.
              <span className="ml-1.5 text-xs font-bold" aria-hidden>
                ×{toast.count}
              </span>
            )}
          </p>
          {toast.message && (
            <p
              className="text-xs mt-1 leading-relaxed break-words"
              style={{ color: 'rgba(255,255,255,0.55)' }}
            >
              {toast.message}
            </p>
          )}
        </div>

        {/* Fechar (alvo de 32 px, acima do mínimo de 24 px) */}
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Fechar notificação"
          className="shrink-0 -mr-1 -mt-0.5 inline-flex h-8 w-8 items-center justify-center rounded-lg transition-all duration-150 hover:bg-white/10 active:scale-95"
          style={{ color: 'rgba(255,255,255,0.4)' }}
        >
          <X className="w-3.5 h-3.5" aria-hidden />
        </button>
      </div>

      {/* Barra de progresso: só para os tipos que expiram; congela na pausa. */}
      {timer && (
        timer.runningSince === null ? (
          <div
            className="absolute bottom-0 left-1 right-0 h-0.5 origin-left"
            style={{ background: c.bar, opacity: 0.5, transform: `scaleX(${fraction})` }}
            aria-hidden
          />
        ) : (
          <motion.div
            key={`${toast.id}-${timer.runningSince}`}
            className="absolute bottom-0 left-1 right-0 h-0.5 origin-left"
            style={{ background: c.bar, opacity: 0.5 }}
            initial={{ scaleX: fraction }}
            animate={{ scaleX: 0 }}
            transition={{ duration: timer.remainingMs / 1000, ease: 'linear' }}
            aria-hidden
          />
        )
      )}
    </motion.div>
  )
}

/* ── Provider + Portal ──────────────────────────────────── */

interface Announcement {
  text: string
  seq: number
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastEntry[]>([])
  const [timerStates, setTimerStates] = useState<Record<string, ToastTimerState>>({})
  const [expanded, setExpanded] = useState(false)
  const [statusMessage, setStatusMessage] = useState<Announcement>({ text: '', seq: 0 })
  const [alertMessage, setAlertMessage] = useState<Announcement>({ text: '', seq: 0 })
  const toastsRef = useRef<ToastEntry[]>([])
  const timerStatesRef = useRef<Record<string, ToastTimerState>>({})
  const timeouts = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())
  const pausedRef = useRef(false)
  const pointerInsideRef = useRef(false)
  const focusInsideRef = useRef(false)
  const containerRef = useRef<HTMLElement>(null)
  const idSeqRef = useRef(0)

  useEffect(() => {
    const pending = timeouts.current
    return () => {
      pending.forEach((timeout) => clearTimeout(timeout))
      pending.clear()
    }
  }, [])

  const commitTimers = useCallback((next: Record<string, ToastTimerState>) => {
    timerStatesRef.current = next
    setTimerStates(next)
  }, [])

  const clearTimeoutFor = useCallback((id: string) => {
    const timeout = timeouts.current.get(id)
    if (timeout) {
      clearTimeout(timeout)
      timeouts.current.delete(id)
    }
  }, [])

  const dismiss = useCallback((id: string) => {
    clearTimeoutFor(id)
    const nextList = toastsRef.current.filter((entry) => entry.id !== id)
    toastsRef.current = nextList
    setToasts(nextList)
    if (nextList.length <= TOAST_MAX_VISIBLE) setExpanded(false)
    const nextTimers = { ...timerStatesRef.current }
    delete nextTimers[id]
    commitTimers(nextTimers)
  }, [clearTimeoutFor, commitTimers])

  const schedule = useCallback((id: string, ms: number) => {
    clearTimeoutFor(id)
    timeouts.current.set(id, setTimeout(() => dismiss(id), ms))
  }, [clearTimeoutFor, dismiss])

  const announce = useCallback((entry: NewToast) => {
    const text = toastAnnouncement(entry)
    // `seq` muda a cada anúncio para o mesmo texto ser reanunciado (repetidos).
    if (toastLiveRegion(entry.type) === 'alert') {
      setAlertMessage((prev) => ({ text, seq: prev.seq + 1 }))
    } else {
      setStatusMessage((prev) => ({ text, seq: prev.seq + 1 }))
    }
  }, [])

  const toast = useCallback(({ type, title, message }: NewToast) => {
    idSeqRef.current += 1
    const id = `toast-${idSeqRef.current}-${Math.random().toString(36).slice(2, 7)}`
    const result = addToast(toastsRef.current, { type, title, message }, id)
    toastsRef.current = result.list
    setToasts(result.list)

    const nextTimers = { ...timerStatesRef.current }
    for (const evicted of result.evictedIds) {
      clearTimeoutFor(evicted)
      delete nextTimers[evicted]
    }
    const duration = toastDuration(type)
    if (duration !== null) {
      // Novo ou repetido: o tempo recomeça.
      const started = startToastTimer(duration, Date.now())
      if (pausedRef.current) {
        nextTimers[result.entry.id] = pauseToastTimer(started, Date.now())
        clearTimeoutFor(result.entry.id)
      } else {
        nextTimers[result.entry.id] = started
        schedule(result.entry.id, duration)
      }
    }
    commitTimers(nextTimers)
    announce({ type, title, message })
  }, [announce, clearTimeoutFor, commitTimers, schedule])

  const updatePause = useCallback(() => {
    const shouldPause = pointerInsideRef.current || focusInsideRef.current
    if (shouldPause === pausedRef.current) return
    pausedRef.current = shouldPause
    const now = Date.now()
    const nextTimers: Record<string, ToastTimerState> = {}
    for (const [id, state] of Object.entries(timerStatesRef.current)) {
      if (shouldPause) {
        clearTimeoutFor(id)
        nextTimers[id] = pauseToastTimer(state, now)
      } else {
        const resumed = resumeToastTimer(state, now)
        nextTimers[id] = resumed
        schedule(id, resumed.remainingMs)
      }
    }
    commitTimers(nextTimers)
  }, [clearTimeoutFor, commitTimers, schedule])

  const { shown, hiddenCount } = visibleToasts(toasts, undefined, expanded)
  const contextValue = useMemo(() => ({ toast, dismiss }), [toast, dismiss])

  return (
    <ToastContext.Provider value={contextValue}>
      {children}

      {/* Regiões vivas fixas, montadas desde o início (AC17). */}
      <div className="sr-only">
        <div role="status" aria-live="polite" aria-atomic="true">
          <span key={statusMessage.seq}>{statusMessage.text}</span>
        </div>
        <div role="alert" aria-atomic="true">
          <span key={alertMessage.seq}>{alertMessage.text}</span>
        </div>
      </div>

      {/* Área de notificações — canto inferior direito */}
      <section
        ref={containerRef}
        aria-label="Notificações"
        className="fixed bottom-4 left-4 right-4 z-[9999] flex flex-col gap-3 items-stretch pointer-events-none sm:bottom-6 sm:left-auto sm:right-6 sm:items-end"
        onPointerEnter={() => { pointerInsideRef.current = true; updatePause() }}
        onPointerLeave={() => { pointerInsideRef.current = false; updatePause() }}
        onFocus={() => { focusInsideRef.current = true; updatePause() }}
        onBlur={(event) => {
          if (containerRef.current?.contains(event.relatedTarget as Node | null)) return
          focusInsideRef.current = false
          updatePause()
        }}
      >
        {hiddenCount > 0 && (
          <button
            type="button"
            onClick={() => setExpanded(true)}
            className="pointer-events-auto self-end rounded-full bg-slate-900/90 px-3 py-1.5 text-xs font-semibold text-white shadow-lg hover:bg-slate-800"
          >
            {hiddenToastsLabel(hiddenCount)}
          </button>
        )}
        <AnimatePresence mode="sync">
          {shown.map(t => (
            <ToastCard
              key={t.id}
              toast={t}
              timer={timerStates[t.id] ?? null}
              onDismiss={() => dismiss(t.id)}
            />
          ))}
        </AnimatePresence>
      </section>
    </ToastContext.Provider>
  )
}
