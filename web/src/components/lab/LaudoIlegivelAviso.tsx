import { AlertTriangle } from 'lucide-react'
import { patientLaudosUnreadableNotice } from '@/lib/lab/export-selection'
import { countUnreadableLaudos } from '@/lib/lab/transform-laudo-data'

interface Props {
  laudos: ReadonlyArray<{ status: string; resultado_ia: unknown }>
  window: number
}

/**
 * LAB-FIX-005 (AC3): aviso fixo, renderizado no servidor, quando há laudo
 * concluído que não pôde ser lido entre os laudos já carregados na ficha.
 * Nota estática (`role="note"`), sem região viva; só a contagem, sem PII.
 */
export function LaudoIlegivelAviso({ laudos, window }: Props) {
  const notice = patientLaudosUnreadableNotice(countUnreadableLaudos(laudos), window)
  if (notice === null) return null
  return (
    <div
      role="note"
      className="mb-4 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300"
    >
      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
      <p>{notice}</p>
    </div>
  )
}
