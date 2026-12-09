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
import { type HemogramaKey } from '@/lib/lab/reference-values'
import {
  EXPORT_LAUDO_LIMIT,
  exportNothingFoundMessage,
  exportSkippedEmptyMessage,
  exportSkippedNotice,
  exportTruncatedSearchNotice,
  exportTruncationNotice,
  sortExportItemsMostRecentFirst,
} from '@/lib/lab/export-selection'
import { categoryKey, type ExamItem } from '@/lib/lab/export-format'
import { especieLabel } from '@/lib/lab/especie-paciente'
import { buildCsv } from '@/lib/lab/export-csv'
import { buildXlsx } from '@/lib/lab/export-xlsx'
import { CLINICAL_RATE_LIMIT_SCOPES, consumeClinicalRateLimit } from '@/lib/server-rate-limit'
import { recordSecurityEvent } from '@/lib/security-telemetry'
import { safeLogCode } from '@/lib/safe-log-code'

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
  const { data: pet, error: petError } = await supabase
    .from('pets')
    .select('nome, especie')
    .eq('id', petId)
    .eq('clinic_id', authorization.clinicId)
    .maybeSingle()

  // REL-FIX-011 (REL-002): só a falha da consulta vira 503; pet ausente ou
  // escondido pela RLS continua no mesmo 404 abaixo (sem oráculo de existência).
  if (petError) {
    console.error('[Export] pet_lookup_failed', { code: safeLogCode(petError.code) })
    return privateApiJson(
      { ok: false, error: 'Não foi possível consultar o paciente. Tente novamente em instantes.', code: 'LOOKUP_FAILED' },
      { status: 503 },
    )
  }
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
    console.error('[Export] query_error', { code: safeLogCode(queryError.code) })
    return privateApiJson({ error: 'Erro ao buscar dados.' }, { status: 500 })
  }

  const limitNotice = exportTruncationNotice(totalLaudos ?? null, EXPORT_LAUDO_LIMIT)

  const collected: ExamItem[] = []
  // LAB-FIX-003 (REQ-001): laudo concluído ilegível fica fora, mas é contado e
  // avisado. Conta independe do período: a data de coleta dele não pode ser lida (D2).
  let skippedLaudos = 0
  // LAB-FIX-010 (D6): legíveis contados antes do filtro de período; só escolhem o texto do 404.
  let readableLaudos = 0
  for (const laudo of laudos ?? []) {
    // Mesmo descarte de antes para resultado ausente ou que não é objeto; a
    // guarda também descarta item de `extracao_local` malformado (ITER-004 AC11).
    const result = laudo.resultado_ia
    if (!isStoredResultadoIA(result)) {
      skippedLaudos += 1
      continue
    }
    readableLaudos += 1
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
        // REL-FIX-062 (B-105): o arquivo leva o rótulo do `/lab`, não o valor gravado.
        especie: especieLabel(pet.especie),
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

  if (skippedLaudos > 0) {
    // Só contagem e código: nenhum id, nome de arquivo, paciente ou valor clínico.
    console.error('[Export] skipped_laudos', { count: skippedLaudos, code: 'RESULT_MALFORMED' })
  }

  if (items.length === 0) {
    const periodRequested = Boolean(fromDate || toDate)
    const emptyMessage = exportSkippedEmptyMessage(skippedLaudos, readableLaudos) ?? exportNothingFoundMessage(periodRequested)
    return privateApiJson(
      { error: [emptyMessage, exportTruncatedSearchNotice(totalLaudos, EXPORT_LAUDO_LIMIT, periodRequested)].filter(Boolean).join(' ') },
      { status: 404 },
    )
  }

  // Os dois avisos vão na mesma linha/célula, truncamento primeiro. O nome
  // segue o parâmetro de `buildCsv`/`buildXlsx`, cuja assinatura não muda.
  const truncationNotice = [limitNotice, exportSkippedNotice(skippedLaudos)].filter(Boolean).join(' ') || null
  const petNome = pet.nome.replace(/[^a-zA-Z0-9_-]/g, '_')
  const dateStr = new Date().toISOString().split('T')[0]
  const filename = `resultados_${petNome}_${dateStr}${truncationNotice ? '_parcial' : ''}`
  const truncationHeaders: Record<string, string> = {
    ...(limitNotice ? { 'X-Export-Truncated': `total=${totalLaudos}; limit=${EXPORT_LAUDO_LIMIT}` } : {}),
    ...(skippedLaudos > 0 ? { 'X-Export-Skipped': String(skippedLaudos) } : {}),
  }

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
