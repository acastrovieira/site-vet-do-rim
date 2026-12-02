import { headers } from 'next/headers'
import type { ReactNode } from 'react'
import { ThemeProvider } from '@/components/providers/ThemeProvider'
import { NonceDocumentGate } from '@/components/providers/NonceDocumentGate'

/**
 * Tema (next-themes) por classe de CSP (ITER-003, D12 revista em 2026-12-02).
 * O next-themes injeta um script inline de tema; ele precisa do nonce na
 * classe A e não pode ler o nonce na classe B (ler `headers()` torna a página
 * dinâmica). Por isso o layout raiz não tem tema: cada segmento escolhe o seu.
 * Classificação dos caminhos: `src/lib/security-headers.ts`.
 */
const THEME_PROPS = { attribute: 'class', defaultTheme: 'system', enableSystem: true } as const

/** Classe B (páginas públicas estáticas): sem nonce, sem `headers()`. */
export function StaticDocumentTheme({ children }: { children: ReactNode }) {
  return <ThemeProvider {...THEME_PROPS}>{children}</ThemeProvider>
}

/** Classe A (área logada e `/auth`): lê o nonce do proxy; a página fica dinâmica. */
export async function NonceDocumentTheme({ children }: { children: ReactNode }) {
  const nonce = (await headers()).get('x-nonce') ?? undefined
  return (
    <ThemeProvider {...THEME_PROPS} nonce={nonce}>
      <NonceDocumentGate>{children}</NonceDocumentGate>
    </ThemeProvider>
  )
}
