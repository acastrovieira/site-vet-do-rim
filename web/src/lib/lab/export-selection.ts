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

/** LAB-FIX-005: janela de laudos carregados na ficha do paciente (`.limit` da consulta). */
export const PATIENT_LAUDO_WINDOW = 50

/**
 * Aviso da ficha do paciente quando, entre os `window` laudos mais recentes,
 * há laudo concluído que não pôde ser lido, ou null sem nenhum (LAB-FIX-005,
 * AC2). Texto decidido pelo @po (D5); só a contagem, sem PII.
 */
export function patientLaudosUnreadableNotice(count: number, window: number): string | null {
  if (count <= 0) return null
  if (count === 1) {
    return `Atenção: entre os ${window} laudos mais recentes deste paciente, 1 laudo concluído não pôde ser lido pelo sistema. Os valores desse laudo não aparecem na tabela de evolução nem nos arquivos CSV e Excel. Isso não significa que o exame não existe: confira esse laudo antes de usar os dados.`
  }
  return `Atenção: entre os ${window} laudos mais recentes deste paciente, ${count} laudos concluídos não puderam ser lidos pelo sistema. Os valores desses laudos não aparecem na tabela de evolução nem nos arquivos CSV e Excel. Isso não significa que os exames não existem: confira esses laudos antes de usar os dados.`
}

/**
 * Mensagem do 404 quando nada sobrou para exportar e houve laudo concluído
 * descartado por não poder ser lido, ou null sem descarte (LAB-FIX-003, D3).
 * `readable` conta os laudos que passaram na leitura, antes do filtro de
 * período: com algum legível, o descarte não é a única causa, e o texto diz as
 * duas coisas sem afirmar qual delas esvaziou o arquivo (LAB-FIX-010, D1, D2).
 * Só a contagem, sem PII.
 */
export function exportSkippedEmptyMessage(skipped: number, readable: number): string | null {
  if (skipped <= 0) return null
  if (readable > 0) {
    if (skipped === 1) {
      return 'Nenhum resultado foi encontrado para exportar. Além disso, 1 laudo concluído deste paciente não pôde ser lido pelo sistema e ficou fora desta busca. Confira esse laudo na ficha do paciente.'
    }
    return `Nenhum resultado foi encontrado para exportar. Além disso, ${skipped} laudos concluídos deste paciente não puderam ser lidos pelo sistema e ficaram fora desta busca. Confira esses laudos na ficha do paciente.`
  }
  if (skipped === 1) {
    return 'Nenhum resultado pôde ser exportado: 1 laudo concluído deste paciente não pôde ser lido pelo sistema. Confira esse laudo na ficha do paciente.'
  }
  return `Nenhum resultado pôde ser exportado: ${skipped} laudos concluídos deste paciente não puderam ser lidos pelo sistema. Confira esses laudos na ficha do paciente.`
}

/**
 * Mensagem do 404 sem descarte. Só fala em período quando a consulta pediu
 * `from` ou `to` não vazio, a mesma regra do filtro da rota (LAB-FIX-010, D1b).
 */
export function exportNothingFoundMessage(periodRequested: boolean): string {
  if (periodRequested) return 'Nenhum resultado encontrado para este pet no período.'
  return 'Nenhum resultado encontrado para este pet.'
}

/**
 * Frase somada ao 404 "nada exportado" quando o paciente tem mais laudos
 * concluídos do que o limite lido (REL-FIX-051, B-49), ou null. "Mais recentes"
 * é pela data de envio (`created_at`), não pela data de coleta. Só números, sem PII.
 */
export function exportTruncatedSearchNotice(totalLaudos: number | null, limit: number, periodRequested: boolean): string | null {
  if (totalLaudos === null || totalLaudos <= limit) return null
  const unread = totalLaudos - limit
  const head = `Atenção: este paciente tem ${totalLaudos} laudos concluídos e a busca leu só os ${limit} mais recentes (pela data de envio).`
  const end = periodRequested ? ' no período pedido.' : '.'
  if (unread === 1) return `${head} O laudo mais antigo não foi lido e pode ter resultados${end}`
  return `${head} Os ${unread} laudos mais antigos não foram lidos e podem ter resultados${end}`
}
