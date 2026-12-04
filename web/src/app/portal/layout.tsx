import { NonceDocumentTheme } from '@/components/providers/DocumentTheme'
import { AnderflowSignature } from '@/components/ui/AnderflowSignature'

/**
 * Segmento da classe A da CSP híbrida (ITER-003 D12 revista em 2026-12-02):
 * lê o nonce do proxy (página dinâmica, `script-src` sem `'unsafe-inline'`) e
 * só monta o conteúdo em documento entregue com essa CSP. Classificação:
 * `src/lib/security-headers.ts`.
 *
 * SITE-001: a assinatura de desenvolvimento fecha o conteúdo de toda página do portal, logo
 * abaixo do `<main>`, sobre o mesmo fundo (`--bg-main` = `science-50` / `#0C1E3D`).
 */
export default function NonceSegmentLayout({ children }: { children: React.ReactNode }) {
  return (
    <NonceDocumentTheme>
      {children}
      <div className="flex justify-center bg-science-50 px-4 pb-10 dark:bg-[#0C1E3D]">
        <AnderflowSignature />
      </div>
    </NonceDocumentTheme>
  )
}
