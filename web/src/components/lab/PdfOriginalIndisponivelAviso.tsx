import { AlertTriangle } from 'lucide-react'

/**
 * REL-FIX-049 (B-57): aviso fixo, renderizado no servidor, no lugar do botão
 * "Abrir PDF original para conferir" quando o link temporário do PDF não pôde ser
 * gerado. Nota estática (`role="note"`), sem região viva, sem props e sem dado variável.
 */
export function PdfOriginalIndisponivelAviso() {
  return (
    <div
      role="note"
      className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300"
    >
      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
      <p>Não foi possível abrir o PDF original agora. Recarregue a página para tentar de novo.</p>
    </div>
  )
}
