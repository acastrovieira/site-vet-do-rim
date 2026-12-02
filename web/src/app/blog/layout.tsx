import { StaticDocumentTheme } from '@/components/providers/DocumentTheme'

/**
 * Segmento público estático (classe B da CSP híbrida, ITER-003 D12 revista em
 * 2026-12-02): tema sem nonce e sem `headers()`, para as páginas seguirem
 * pré-renderizadas. Classificação: `src/lib/security-headers.ts`.
 */
export default function PublicSegmentLayout({ children }: { children: React.ReactNode }) {
  return <StaticDocumentTheme>{children}</StaticDocumentTheme>
}
