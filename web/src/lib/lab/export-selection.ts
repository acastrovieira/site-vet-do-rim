/**
 * Seleção e ordenação do export de resultados laboratoriais.
 *
 * O limite é aplicado por data de envio do laudo (`created_at`), porque a data
 * de coleta fica dentro do JSON revisado. Quando o paciente tem mais laudos do
 * que o limite, exportam-se os mais recentes e o arquivo avisa o que faltou.
 */

export const EXPORT_LAUDO_LIMIT = 200

interface SortableExportItem {
  data_coleta: string | null
  extracted_at: string
}

/** Coleta mais recente primeiro; sem data de coleta por último. Ordenação estável. */
export function sortExportItemsMostRecentFirst<T extends SortableExportItem>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => {
    if (a.data_coleta !== b.data_coleta) {
      if (a.data_coleta === null) return 1
      if (b.data_coleta === null) return -1
      return b.data_coleta.localeCompare(a.data_coleta)
    }
    return b.extracted_at.localeCompare(a.extracted_at)
  })
}

/** Texto do aviso de arquivo parcial, ou null quando nada ficou de fora. */
export function exportTruncationNotice(totalLaudos: number | null, limit: number): string | null {
  if (totalLaudos === null || totalLaudos <= limit) return null
  return `AVISO: arquivo parcial. Exportados os ${limit} laudos mais recentes de ${totalLaudos}; ${totalLaudos - limit} laudos mais antigos ficaram fora deste arquivo.`
}
