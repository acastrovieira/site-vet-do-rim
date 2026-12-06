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

/**
 * Aviso de laudo concluído que não pôde ser lido (falha em `isStoredResultadoIA`)
 * e ficou fora do arquivo, ou null sem descarte (LAB-FIX-003, REQ-001). Conta
 * independe do período pedido, por isso "deste paciente". Texto decidido pelo
 * @po (D6); só a contagem, sem PII.
 */
export function exportSkippedNotice(skipped: number): string | null {
  if (skipped <= 0) return null
  if (skipped === 1) {
    return 'AVISO: arquivo incompleto. 1 laudo concluído deste paciente não pôde ser lido pelo sistema e ficou fora deste arquivo. A ausência de valores aqui não significa que o exame não existe: confira esse laudo na ficha do paciente antes de usar este arquivo.'
  }
  return `AVISO: arquivo incompleto. ${skipped} laudos concluídos deste paciente não puderam ser lidos pelo sistema e ficaram fora deste arquivo. A ausência de valores aqui não significa que o exame não existe: confira esses laudos na ficha do paciente antes de usar este arquivo.`
}

/**
 * Mensagem do 404 quando nada sobrou para exportar porque todos os laudos
 * lidos foram descartados, ou null sem descarte (LAB-FIX-003, D3).
 */
export function exportSkippedEmptyMessage(skipped: number): string | null {
  if (skipped <= 0) return null
  if (skipped === 1) {
    return 'Nenhum resultado pôde ser exportado: 1 laudo concluído deste paciente não pôde ser lido pelo sistema. Confira esse laudo na ficha do paciente.'
  }
  return `Nenhum resultado pôde ser exportado: ${skipped} laudos concluídos deste paciente não puderam ser lidos pelo sistema. Confira esses laudos na ficha do paciente.`
}
