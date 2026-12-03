import { CATEGORIA_LABELS, PARAM_LABELS, STATUS_LABELS, type ExamItem } from './export-format.ts'

/**
 * CSV do export de resultados laboratoriais. Movido sem edição de
 * `api/lab/export/route.ts` (ITER-006, AC9); módulo puro.
 */

// ──────────────────────────────────────────────────────────────
// CSV builder
// ──────────────────────────────────────────────────────────────
export function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return ''
  const raw = String(value)
  const str = typeof value === 'string' && /^[\s\x00-\x1f]*[=+\-@\t\r|]/.test(raw) ? `'${raw}` : raw
  if (str.includes(',') || str.includes(';') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

export function buildCsv(items: ExamItem[], truncationNotice: string | null): string {
  const headers = [
    'Data Coleta',
    'Categoria',
    'Parâmetro',
    'Valor',
    'Unidade',
    'Ref. Mín.',
    'Ref. Máx.',
    'Status',
    'Espécie',
    'Laboratório',
    'Tipo Exame',
  ]

  const rows = items.map((item) => [
    item.data_coleta ?? '',
    CATEGORIA_LABELS[item.categoria] ?? item.categoria,
    PARAM_LABELS[item.parametro] ?? item.parametro,
    item.valor !== null ? String(item.valor).replace('.', ',') : '',
    item.unidade ?? '',
    item.ref_min !== null ? String(item.ref_min).replace('.', ',') : '',
    item.ref_max !== null ? String(item.ref_max).replace('.', ',') : '',
    STATUS_LABELS[item.status_ref ?? ''] ?? item.status_ref ?? '',
    item.especie,
    item.laudos_pdf?.laboratorio ?? '',
    item.laudos_pdf?.tipo_exame ?? '',
  ])

  // O aviso de arquivo parcial vai como última linha, para não deslocar o
  // cabeçalho de quem importa o CSV.
  const allRows = [headers, ...rows, ...(truncationNotice ? [[truncationNotice]] : [])]
  return '\uFEFF' + allRows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n')
  // \uFEFF = BOM para UTF-8, garante que Excel abre corretamente com acentos
}
