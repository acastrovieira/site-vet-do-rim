import { NextResponse } from 'next/server'
import { createClient as createServerClient } from '@/lib/supabase/server'
import { authorizeClinicalRoute } from '@/lib/server-authorization'
import { authorizationFailureJson, privateApiJson } from '@/lib/server-api-response'
import { isUuid } from '@/lib/identifiers'
import { isCivilDate } from '@/lib/civil-date'
import {
  ALL_LAB_KEYS,
  EVOLUTION_LAUDO_STATUS,
  extractResultValue,
  isStoredResultadoIA,
  type ResultadoIA,
} from '@/lib/lab/transform-laudo-data'
import { getCategoryForLabKey, type HemogramaKey } from '@/lib/lab/reference-values'
import {
  EXPORT_LAUDO_LIMIT,
  exportTruncationNotice,
  sortExportItemsMostRecentFirst,
} from '@/lib/lab/export-selection'
import { CLINICAL_RATE_LIMIT_SCOPES, consumeClinicalRateLimit } from '@/lib/server-rate-limit'
import { recordSecurityEvent } from '@/lib/security-telemetry'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/**
 * Export de resultados laboratoriais em CSV ou XLSX.
 *
 * GET /api/lab/export?petId=xxx&format=csv
 * GET /api/lab/export?petId=xxx&format=xlsx
 * GET /api/lab/export?petId=xxx&format=csv&from=2026-01-01&to=2026-12-31
 *
 * Requer autenticação e membership da clínica. A fonte canônica neste fluxo
 * é o JSON revisado em laudos_pdf, o mesmo consumido pela tabela evolutiva.
 * Isso evita depender da migration histórica de exam_result_items.
 */
export async function GET(request: Request) {
  const secFetchSite = request.headers.get('sec-fetch-site')?.trim().toLowerCase()
  if (secFetchSite === 'cross-site') {
    recordSecurityEvent({
      event: 'csrf_rejected',
      status: 403,
      layer: 'api',
      scope: '/api/lab/export',
      code: 'CSRF_REJECTED',
    })
    return privateApiJson({ error: 'Requisição cross-site não autorizada.' }, { status: 403 })
  }

  const { searchParams } = new URL(request.url)
  const petId = searchParams.get('petId')
  const format = searchParams.get('format') ?? 'csv'
  const fromDate = searchParams.get('from')
  const toDate = searchParams.get('to')

  if (!petId || !isUuid(petId)) {
    return privateApiJson({ error: 'petId inválido.' }, { status: 400 })
  }

  if (!['csv', 'xlsx'].includes(format)) {
    return privateApiJson({ error: 'format deve ser csv ou xlsx.' }, { status: 400 })
  }
  if ((fromDate && !isCivilDate(fromDate)) || (toDate && !isCivilDate(toDate))) {
    return privateApiJson({ error: 'Período inválido.' }, { status: 400 })
  }
  if (fromDate && toDate && fromDate > toDate) {
    return privateApiJson({ error: 'Data inicial deve ser anterior à data final.' }, { status: 400 })
  }

  const supabase = await createServerClient()
  // ITER-003 (AC11): clínica ativa confirmada ANTES de consumir o contador.
  const authorization = await authorizeClinicalRoute(supabase, { mutation: false })
  if (!authorization.ok) return authorizationFailureJson(authorization)
  const rateLimit = await consumeClinicalRateLimit(supabase, CLINICAL_RATE_LIMIT_SCOPES.export)
  if (rateLimit.state === 'limited') {
    return privateApiJson(
      { error: 'Muitas exportações em sequência. Aguarde e tente novamente.', code: 'RATE_LIMITED' },
      {
        status: 429,
        headers: {
          'Retry-After': String(rateLimit.retryAfterSeconds),
        },
      },
    )
  }
  // Exportação é leitura autorizada: indisponibilidade do contador não deve
  // bloquear acesso a um dado já autorizado. O cabeçalho permite observação
  // operacional sem registrar PII ou conteúdo clínico.
  const rateLimitDegraded = rateLimit.state === 'unavailable'

  // Busca informações do pet para o nome do arquivo
  const { data: pet } = await supabase
    .from('pets')
    .select('nome, especie')
    .eq('id', petId)
    .eq('clinic_id', authorization.clinicId)
    .maybeSingle()

  if (!pet) {
    return privateApiJson({ error: 'Pet não encontrado.' }, { status: 404 })
  }

  // Os laudos MAIS RECENTES primeiro: com mais laudos do que o limite, o que
  // fica de fora é o histórico antigo, e o arquivo avisa (ITER-001/AC8).
  const { data: laudos, error: queryError, count: totalLaudos } = await supabase
    .from('laudos_pdf')
    .select('id, nome_arquivo, tipo_exame, created_at, resultado_ia', { count: 'exact' })
    .eq('pet_id', petId)
    .eq('clinic_id', authorization.clinicId)
    .eq('status', EVOLUTION_LAUDO_STATUS)
    .order('created_at', { ascending: false })
    .limit(EXPORT_LAUDO_LIMIT)

  if (queryError) {
    console.error('[Export] query_error', { code: queryError.code })
    return privateApiJson({ error: 'Erro ao buscar dados.' }, { status: 500 })
  }

  const truncationNotice = exportTruncationNotice(totalLaudos ?? null, EXPORT_LAUDO_LIMIT)

  const collected: ExamItem[] = []
  for (const laudo of laudos ?? []) {
    // Mesmo descarte de antes para resultado ausente ou que não é objeto; a
    // guarda também descarta item de `extracao_local` malformado (ITER-004 AC11).
    const result = laudo.resultado_ia
    if (!isStoredResultadoIA(result)) continue
    const collectionDate = isCivilDate(result.data_coleta) ? result.data_coleta : null
    if (fromDate && (!collectionDate || collectionDate < fromDate)) continue
    if (toDate && (!collectionDate || collectionDate > toDate)) continue

    const localEvidence = Array.isArray(result.extracao_local?.items)
      ? new Map(result.extracao_local.items.map((item) => [item.parametro, item]))
      : new Map<HemogramaKey, NonNullable<ResultadoIA['extracao_local']>['items'][number]>()

    for (const key of ALL_LAB_KEYS) {
      const value = extractResultValue(result, key)
      if (value === null) continue
      const evidence = localEvidence.get(key)
      const observation = evidence?.observation
      const laboratoryReference = observation?.reference.source === 'laboratory_report'
      const referenceMin = laboratoryReference ? observation.reference.min : null
      const referenceMax = laboratoryReference ? observation.reference.max : null
      const status = observation?.assessment.status === 'below'
        ? 'baixo'
        : observation?.assessment.status === 'above'
          ? 'alto'
          : observation?.assessment.status === 'within'
            ? 'normal'
            : 'indisponivel'

      collected.push({
        parametro: key,
        categoria: categoryKey(key),
        valor: value,
        // Registros legados não carregam unidade verificável. Nunca inferir
        // unidade canina/felina durante a exportação.
        // ITER-002: resultado da IA revisado traz a unidade informada na revisão.
        unidade: observation?.measurement.printedUnit ?? evidence?.unidade ?? result.unidades?.[key] ?? null,
        ref_min: referenceMin,
        ref_max: referenceMax,
        status_ref: status,
        data_coleta: collectionDate,
        especie: pet.especie,
        extracted_at: laudo.created_at,
        laudos_pdf: {
          nome_arquivo: laudo.nome_arquivo,
          laboratorio: typeof result.laboratorio === 'string' ? result.laboratorio : null,
          tipo_exame: laudo.tipo_exame,
        },
      })
    }
  }

  const items = sortExportItemsMostRecentFirst(collected)

  if (items.length === 0) {
    return privateApiJson(
      { error: 'Nenhum resultado encontrado para este pet no período.' },
      { status: 404 },
    )
  }

  const petNome = pet.nome.replace(/[^a-zA-Z0-9_-]/g, '_')
  const dateStr = new Date().toISOString().split('T')[0]
  const filename = `resultados_${petNome}_${dateStr}${truncationNotice ? '_parcial' : ''}`
  const truncationHeaders: Record<string, string> = truncationNotice
    ? { 'X-Export-Truncated': `total=${totalLaudos}; limit=${EXPORT_LAUDO_LIMIT}` }
    : {}

  if (format === 'csv') {
    const csv = buildCsv(items, truncationNotice)
    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}.csv"`,
      'Cache-Control': 'no-store',
      ...truncationHeaders,
      ...(rateLimitDegraded ? { 'X-RateLimit-Policy': 'degraded-read-only' } : {}),
      },
    })
  }

  // XLSX: construção manual em XML (formato OpenXML simplificado)
  // Não depende de dependências externas para manter o bundle pequeno
  const xlsx = buildXlsx(items, pet.nome, truncationNotice)
  return new NextResponse(new Uint8Array(xlsx), {
    status: 200,
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${filename}.xlsx"`,
        'Cache-Control': 'no-store',
        ...truncationHeaders,
        ...(rateLimitDegraded ? { 'X-RateLimit-Policy': 'degraded-read-only' } : {}),
    },
  })
}

// ──────────────────────────────────────────────────────────────
// Tipos
// ──────────────────────────────────────────────────────────────

type ExamItem = {
  parametro: string
  categoria: string
  valor: number | null
  unidade: string | null
  ref_min: number | null
  ref_max: number | null
  status_ref: string | null
  data_coleta: string | null
  especie: string
  extracted_at: string
  laudos_pdf: {
    nome_arquivo: string
    laboratorio: string | null
    tipo_exame: string
  } | null
}

function categoryKey(key: HemogramaKey) {
  const category = getCategoryForLabKey(key)
  if (category === 'Série Vermelha') return 'serie_vermelha'
  if (category === 'Série Branca') return 'serie_branca'
  if (category === 'Plaquetas') return 'plaquetas'
  if (category === 'Bioquímica Hepática') return 'bioquimica_hepatica'
  return 'bioquimica_renal'
}

// ──────────────────────────────────────────────────────────────
// Labels de parâmetros em português
// ──────────────────────────────────────────────────────────────
const PARAM_LABELS: Record<string, string> = {
  hemacias: 'Hemácias',
  hemoglobina: 'Hemoglobina',
  hematocrito: 'Hematócrito',
  vcm: 'VCM',
  hcm: 'HCM',
  chcm: 'CHCM',
  rdw: 'RDW',
  leucocitos_totais: 'Leucócitos Totais',
  neutrofilos_segmentados: 'Neutrófilos Segmentados',
  neutrofilos_bastoes: 'Bastonetes',
  linfocitos: 'Linfócitos',
  monocitos: 'Monócitos',
  eosinofilos: 'Eosinófilos',
  basofilos: 'Basófilos',
  plaquetas_contagem: 'Plaquetas',
  plaquetas_vpm: 'VPM (Plaquetas)',
  ureia: 'Uréia',
  creatinina: 'Creatinina',
  alt_tgp: 'ALT (TGP)',
  ast_tgo: 'AST (TGO)',
  fosforo: 'Fósforo',
  potassio: 'Potássio',
  sodio: 'Sódio',
  albumina: 'Albumina',
  proteina_total: 'Proteína Total',
}

const CATEGORIA_LABELS: Record<string, string> = {
  serie_vermelha: 'Série Vermelha',
  serie_branca: 'Série Branca',
  plaquetas: 'Plaquetas',
  bioquimica_renal: 'Bioquímica Renal',
  bioquimica_hepatica: 'Bioquímica Hepática',
}

const STATUS_LABELS: Record<string, string> = {
  normal: 'Normal',
  alto: 'Elevado',
  baixo: 'Reduzido',
  indisponivel: '—',
}

// ──────────────────────────────────────────────────────────────
// CSV builder
// ──────────────────────────────────────────────────────────────
function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return ''
  const raw = String(value)
  const str = typeof value === 'string' && /^[\s\x00-\x1f]*[=+\-@\t\r|]/.test(raw) ? `'${raw}` : raw
  if (str.includes(',') || str.includes(';') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

function buildCsv(items: ExamItem[], truncationNotice: string | null): string {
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

// ──────────────────────────────────────────────────────────────
// XLSX builder (OpenXML mínimo, sem dependências externas)
// Gera um .xlsx válido com uma planilha, sem fórmulas
// ──────────────────────────────────────────────────────────────
function escapeXml(str: string): string {
  return str
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function buildXlsx(items: ExamItem[], petNome: string, truncationNotice: string | null): Buffer {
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
