'use client'

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AlertTriangle } from 'lucide-react'
import { useAccessibleDialog } from '@/hooks/useAccessibleDialog'

/**
 * Diálogo de confirmação acessível no lugar de `window.confirm`
 * (ITER-005, AC20; D7; especificação, seção 5.5).
 *
 * `role="alertdialog"` modal, título e descrição associados, foco inicial em
 * "Cancelar" (ação segura), foco preso, Escape cancela e o foco volta ao
 * disparador (tudo por `useAccessibleDialog`). Ordem visual [Cancelar] [Confirmar].
 */

export interface ConfirmOptions {
  title: string
  description: string
  confirmLabel: string
  cancelLabel?: string
}

interface ConfirmDialogProps extends ConfirmOptions {
  open: boolean
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancelar',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null)
  const titleId = useId()
  const descriptionId = useId()
  const dialogRef = useAccessibleDialog({
    open,
    onClose: onCancel,
    initialFocusRef: cancelRef,
  })

  if (!open) return null

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto bg-black/40 p-3 backdrop-blur-sm sm:items-center sm:p-4">
      <div
        ref={dialogRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        tabIndex={-1}
        className="relative w-full max-w-md rounded-2xl border border-transparent bg-white p-5 shadow-2xl outline-none dark:border-white/10 dark:bg-[#0F2244] sm:p-6"
      >
        <div className="flex items-start gap-3">
          <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 dark:bg-amber-500/10" aria-hidden>
            <AlertTriangle className="h-5 w-5 text-amber-700 dark:text-amber-300" />
          </div>
          <div className="min-w-0">
            <h2 id={titleId} className="font-display text-base font-bold text-slate-900 dark:text-white">
              {title}
            </h2>
            <p id={descriptionId} className="mt-1.5 text-sm leading-relaxed text-slate-700 dark:text-science-100">
              {description}
            </p>
          </div>
        </div>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-white/20 dark:text-science-100 dark:hover:bg-white/5"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-red-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-red-800"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

interface PendingConfirmation {
  options: ConfirmOptions
  resolve: (accepted: boolean) => void
}

/**
 * `const { askConfirmation, confirmDialog } = useConfirm()`; renderize
 * `{confirmDialog}` e troque `window.confirm(texto)` por
 * `await askConfirmation({ title, description, confirmLabel })`.
 * Desmontar com pedido aberto resolve `false` (equivale a cancelar).
 */
export function useConfirm(): {
  askConfirmation: (options: ConfirmOptions) => Promise<boolean>
  confirmDialog: ReactNode
} {
  const [pending, setPending] = useState<PendingConfirmation | null>(null)
  const pendingRef = useRef<PendingConfirmation | null>(null)

  useEffect(() => () => {
    pendingRef.current?.resolve(false)
    pendingRef.current = null
  }, [])

  const askConfirmation = useCallback((options: ConfirmOptions) => new Promise<boolean>((resolve) => {
    // Um pedido por vez: um pedido anterior ainda aberto conta como cancelado.
    pendingRef.current?.resolve(false)
    const next = { options, resolve }
    pendingRef.current = next
    setPending(next)
  }), [])

  const settle = useCallback((accepted: boolean) => {
    const current = pendingRef.current
    pendingRef.current = null
    setPending(null)
    current?.resolve(accepted)
  }, [])

  const onConfirm = useCallback(() => settle(true), [settle])
  const onCancel = useCallback(() => settle(false), [settle])

  const confirmDialog = (
    <ConfirmDialog
      open={pending !== null}
      title={pending?.options.title ?? ''}
      description={pending?.options.description ?? ''}
      confirmLabel={pending?.options.confirmLabel ?? ''}
      cancelLabel={pending?.options.cancelLabel}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  )

  return { askConfirmation, confirmDialog }
}
