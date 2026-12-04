'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { SITE_SIGNATURE } from '@/lib/site-signature'

export default function RootGlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error('[RootGlobalError]', {
      digest: error.digest ?? 'unavailable',
      type: error.name,
    })
  }, [error])

  return (
    <html lang="pt-BR">
      <body style={{ margin: 0, fontFamily: 'system-ui, sans-serif', background: '#f8fafc' }}>
        <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24 }}>
          <div style={{ width: '100%', maxWidth: 448, textAlign: 'center' }}>
            <h1 style={{ margin: '0 0 12px', color: '#0f172a', fontSize: 28 }}>
              Algo deu errado
            </h1>
            <p style={{ margin: '0 0 24px', color: '#475569', lineHeight: 1.6 }}>
              Não foi possível carregar a página. Tente novamente ou volte ao início.
              {error.digest && (
                <span style={{ display: 'block', marginTop: 8, fontSize: 12, color: '#94a3b8' }}>
                  Ref: {error.digest}
                </span>
              )}
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 12 }}>
              <button
                type="button"
                onClick={reset}
                style={{ minHeight: 44, padding: '10px 18px', border: 0, borderRadius: 12, background: '#1A3A6B', color: '#fff', fontWeight: 700, cursor: 'pointer' }}
              >
                Tentar novamente
              </button>
              <Link
                href="/"
                style={{ minHeight: 44, boxSizing: 'border-box', padding: '10px 18px', border: '1px solid #cbd5e1', borderRadius: 12, color: '#334155', fontWeight: 700, textDecoration: 'none' }}
              >
                Ir ao início
              </Link>
            </div>
            {/* Assinatura de desenvolvimento (SITE-001, AC10). Esta tela substitui o layout raiz e
                não carrega o CSS global: estilos inline equivalentes ao kit (única exceção à regra
                "sem style" da assinatura), valores da constante única. Texto #475569 (já usado
                acima) sobre #f8fafc. */}
            <div style={{ marginTop: 40, color: '#475569' }}>
              <a
                href={SITE_SIGNATURE.href}
                target={SITE_SIGNATURE.target}
                rel={SITE_SIGNATURE.rel}
                aria-label={SITE_SIGNATURE.ariaLabel}
                title={SITE_SIGNATURE.title}
                style={{ display: 'inline-flex', alignItems: 'center', flexWrap: 'wrap', gap: 10, maxWidth: '100%', minHeight: 44, boxSizing: 'border-box', padding: '8px 0', color: 'inherit', fontFamily: 'inherit', lineHeight: 1.4, textDecoration: 'none', borderRadius: 4, textAlign: 'left' }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- ativo de marca byte a byte de public/brand (SITE-001, AC5) */}
                <img
                  src={SITE_SIGNATURE.symbolSrc}
                  alt=""
                  width={SITE_SIGNATURE.symbolWidth}
                  height={SITE_SIGNATURE.symbolHeight}
                  loading="lazy"
                  decoding="async"
                  style={{ display: 'block', flex: '0 0 40px', width: 40, height: 'auto', border: 0 }}
                />
                <span style={{ display: 'block', minWidth: 0, overflowWrap: 'anywhere' }}>
                  <span style={{ display: 'block', fontSize: 11, fontWeight: 400 }}>{SITE_SIGNATURE.lead}</span>
                  {/* Espaço entre as duas linhas: o texto visível (lead + espaço + name) fica contido no nome acessível (WCAG 2.5.3; regra label-content-name-mismatch do axe). */}
                  {' '}
                  <span style={{ display: 'block', fontSize: 14, fontWeight: 600, textDecoration: 'underline', textUnderlineOffset: 3 }}>{SITE_SIGNATURE.name}</span>
                </span>
              </a>
            </div>
          </div>
        </main>
      </body>
    </html>
  )
}
