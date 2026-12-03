import { CATEGORIA_LABELS, PARAM_LABELS, STATUS_LABELS, type ExamItem } from './export-format.ts'

/**
 * XLSX do export de resultados laboratoriais. Movido sem edição de
 * `api/lab/export/route.ts` (ITER-006, AC9); módulo puro. `adm-zip` continua
 * carregado tarde, dentro de `buildXlsx`.
 */

// ──────────────────────────────────────────────────────────────
// XLSX builder (OpenXML mínimo, sem dependências externas)
// Gera um .xlsx válido com uma planilha, sem fórmulas
// ──────────────────────────────────────────────────────────────
export function escapeXml(str: string): string {
  return str
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

export function buildXlsx(items: ExamItem[], petNome: string, truncationNotice: string | null): Buffer {
  const headers = [
    'Data Coleta', 'Categoria', 'Parâmetro', 'Valor',
    'Unidade', 'Ref. Mín.', 'Ref. Máx.', 'Status', 'Espécie',
    'Laboratório', 'Tipo Exame',
  ]

  // Shared strings para texto (evita repetição de strings no XML)
  const sharedStrings: string[] = []
  const ssMap = new Map<string, number>()

  function ss(val: string): number {
    if (ssMap.has(val)) return ssMap.get(val)!
    const idx = sharedStrings.length
    sharedStrings.push(val)
    ssMap.set(val, idx)
    return idx
  }

  // Monta as células de cada linha
  type CellData = { t: 's' | 'n' | 'd'; v: number | string }
  const sheetRows: CellData[][] = []

  // Cabeçalho
  sheetRows.push(headers.map((h) => ({ t: 's' as const, v: ss(h) })))

  // Dados
  for (const item of items) {
    sheetRows.push([
      { t: 's', v: ss(item.data_coleta ?? '') },
      { t: 's', v: ss(CATEGORIA_LABELS[item.categoria] ?? item.categoria) },
      { t: 's', v: ss(PARAM_LABELS[item.parametro] ?? item.parametro) },
      item.valor !== null ? { t: 'n', v: item.valor } : { t: 's', v: ss('') },
      { t: 's', v: ss(item.unidade ?? '') },
      item.ref_min !== null ? { t: 'n', v: item.ref_min } : { t: 's', v: ss('') },
      item.ref_max !== null ? { t: 'n', v: item.ref_max } : { t: 's', v: ss('') },
      { t: 's', v: ss(STATUS_LABELS[item.status_ref ?? ''] ?? '') },
      { t: 's', v: ss(item.especie) },
      { t: 's', v: ss(item.laudos_pdf?.laboratorio ?? '') },
      { t: 's', v: ss(item.laudos_pdf?.tipo_exame ?? '') },
    ])
  }

  if (truncationNotice) sheetRows.push([{ t: 's', v: ss(truncationNotice) }])

  const colLetters = ['A','B','C','D','E','F','G','H','I','J','K']

  // Gera o XML da planilha
  const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>
${sheetRows.map((row, ri) =>
  `    <row r="${ri + 1}">${row.map((cell, ci) => {
    const ref = `${colLetters[ci]}${ri + 1}`
    if (cell.t === 'n') return `<c r="${ref}" t="n"><v>${cell.v}</v></c>`
    return `<c r="${ref}" t="s"><v>${cell.v}</v></c>`
  }).join('')}</row>`
).join('\n')}
  </sheetData>
</worksheet>`

  const ssXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="${sharedStrings.length}" uniqueCount="${sharedStrings.length}">
${sharedStrings.map((s) => `  <si><t>${escapeXml(s)}</t></si>`).join('\n')}
</sst>`

  const safeSheetName = `Resultados ${petNome}`.replace(/[\\/*?:[\]]/g, ' ').trim().slice(0, 31) || 'Resultados'
  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"
          xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="${escapeXml(safeSheetName)}" sheetId="1" r:id="rId1"/>
  </sheets>
</workbook>`

  const workbookRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/>
</Relationships>`

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>
</Types>`

  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`

  // Monta o ZIP manualmente (formato OpenXML = ZIP)
  // Usa a biblioteca de compressão nativa do Node.js
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const AdmZip = require('adm-zip') as typeof import('adm-zip')
  const zip = new AdmZip()
  zip.addFile('[Content_Types].xml', Buffer.from(contentTypes, 'utf8'))
  zip.addFile('_rels/.rels', Buffer.from(rootRels, 'utf8'))
  zip.addFile('xl/workbook.xml', Buffer.from(workbookXml, 'utf8'))
  zip.addFile('xl/_rels/workbook.xml.rels', Buffer.from(workbookRels, 'utf8'))
  zip.addFile('xl/worksheets/sheet1.xml', Buffer.from(sheetXml, 'utf8'))
  zip.addFile('xl/sharedStrings.xml', Buffer.from(ssXml, 'utf8'))

  return zip.toBuffer()
}
