'use client'

import { useEffect, useState, type ReactNode } from 'react'
import {
  NONCE_DOCUMENT_RELOAD_KEY,
  resolveNonceDocumentGate,
  type NonceDocumentGateState,
} from '@/lib/nonce-document-gate'

function initialState(): NonceDocumentGateState {
  if (typeof window === 'undefined') return 'allowed'
  let storage: Storage | undefined
  try {
    storage = window.sessionStorage
  } catch {
    storage = undefined
  }
  return resolveNonceDocumentGate({ document, sessionStorage: storage, href: window.location.href })
}

/**
 * Só monta o conteúdo da área logada/autenticação dentro de um documento
 * entregue com a CSP com nonce (ver `src/lib/nonce-document-gate.ts`). Vindo de
 * página pública por navegação suave, recarrega a URL uma vez; se ainda assim
 * faltar o nonce, mostra um aviso em vez de montar o conteúdo.
 */
export function NonceDocumentGate({ children }: { children: ReactNode }) {
  const [state] = useState(initialState)

  useEffect(() => {
    try {
      if (state === 'allowed') window.sessionStorage.removeItem(NONCE_DOCUMENT_RELOAD_KEY)
      if (state === 'reload') window.sessionStorage.setItem(NONCE_DOCUMENT_RELOAD_KEY, window.location.href)
    } catch {
      // sessionStorage indisponível: a recarga abaixo continua valendo.
    }
    if (state === 'reload') window.location.replace(window.location.href)
  }, [state])

  if (state === 'allowed') return <>{children}</>
  if (state === 'reload') return null
  return (
    <main className="min-h-screen flex items-center justify-center px-4">
      <p role="alert" className="max-w-md text-center text-slate-700 dark:text-slate-200">
        Não foi possível carregar esta página com a proteção de segurança completa.
        Recarregue a página; se o problema continuar, tente novamente em alguns minutos.
      </p>
    </main>
  )
}
