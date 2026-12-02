import { NonceDocumentTheme } from '@/components/providers/DocumentTheme'

/**
 * Segmento da classe A da CSP híbrida (ITER-003 D12 revista em 2026-12-02):
 * lê o nonce do proxy (página dinâmica, `script-src` sem `'unsafe-inline'`) e
 * só monta o conteúdo em documento entregue com essa CSP. Classificação:
 * `src/lib/security-headers.ts`.
 */
export default function NonceSegmentLayout({ children }: { children: React.ReactNode }) {
  return <NonceDocumentTheme>{children}</NonceDocumentTheme>
}
