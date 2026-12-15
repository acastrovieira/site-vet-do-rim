// Story LAB-FIX-016 (B-41): exportação da ficha do paciente por `fetch`, com aviso de
// texto fixo na própria ficha (AC1, AC2, AC3, AC4, AC6, AC8, AC9, AC10).
// Dados sintéticos; esperados literais escritos à mão; comparação de texto por igualdade.
import assert from 'node:assert/strict'
import test from 'node:test'

import {
  EXPORT_MESSAGES,
  EXPORT_REVOKE_DELAY_MS,
  exportDownloadUrl,
  exportFailureKind,
  exportFilename,
  exportPartialNotice,
  isExpectedExportContentType,
  runExportDownload,
  shouldInterceptExportClick,
  triggerBlobDownload,
  type ExportFormat,
} from '../../src/lib/lab/export-download.ts'

const SENTINELA = 'SENTINELA_INTERNA_export'
const CSV_TYPE = 'text/csv; charset=utf-8'
const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
const PET = '11111111-2222-4333-8444-555555555555'
const URL_CSV = `/api/lab/export?petId=${PET}&format=csv`

// Textos da tabela final da story, letra a letra.
const TEXTO = {
  progress: 'Preparando o arquivo.',
  success: 'Arquivo pronto. Se o download não aparecer, tente de novo.',
  invalid: 'Não foi possível pedir o arquivo. Atualize a página e tente de novo.',
  session: 'Sua sessão expirou. Entre novamente e tente baixar de novo.',
  forbidden: 'Sua conta não tem permissão para baixar este arquivo. Atualize a página; se continuar, fale com o suporte.',
  empty: 'Não há resultados para baixar deste paciente. Algum laudo concluído pode não ter sido lido pelo sistema: atualize a página e confira os laudos nesta ficha.',
  rate: 'Muitos downloads seguidos. Aguarde um pouco e tente de novo.',
  server: 'O sistema não conseguiu preparar o arquivo. Tente de novo em instantes.',
  unavailable: 'O sistema está indisponível no momento. Tente de novo em instantes.',
  network: 'Não foi possível falar com o sistema. Verifique a conexão e tente de novo.',
  unexpected: 'Não foi possível baixar o arquivo. Atualize a página e tente de novo.',
} as const

// ---------------------------------------------------------------------------
// Dublês
// ---------------------------------------------------------------------------

function boom(): never {
  throw new Error(SENTINELA)
}

interface FakeResponseInit {
  status: number
  contentType?: string | null
  disposition?: string | null
  blob?: () => Promise<Blob>
  /** REL-FIX-111: valor de `X-Export-Truncated` (ausente quando omitido). */
  truncated?: string | null
  /** REL-FIX-111: valor de `X-Export-Skipped` (ausente quando omitido). */
  skipped?: string | null
}

/** Resposta sintética: `json()`/`text()` lançam; `statusText` e corpo carregam a sentinela. */
function fakeResponse(init: FakeResponseInit) {
  const headers = new Map<string, string>()
  if (init.contentType != null) headers.set('content-type', init.contentType)
  if (init.disposition != null) headers.set('content-disposition', init.disposition)
  if (init.truncated != null) headers.set('x-export-truncated', init.truncated)
  if (init.skipped != null) headers.set('x-export-skipped', init.skipped)
  return {
    status: init.status,
    ok: init.status >= 200 && init.status < 300,
    statusText: SENTINELA,
    body: JSON.stringify({ ok: false, error: SENTINELA, code: 'X' }),
    headers: { get: (name: string) => headers.get(name.toLowerCase()) ?? null },
    json: boom,
    text: boom,
    blob: init.blob ?? boom,
  }
}

type FakeResponse = ReturnType<typeof fakeResponse>

function recordingFetcher(response: FakeResponse) {
  const calls: Array<{ url: string; signal: AbortSignal }> = []
  const fetcher = async (url: string, init: { signal: AbortSignal }) => {
    calls.push({ url, signal: init.signal })
    return response
  }
  return { calls, fetcher }
}

const semSentinela = (value: unknown) => {
  assert.ok(!JSON.stringify(value).includes(SENTINELA), `sentinela no resultado: ${JSON.stringify(value)}`)
}

// ---------------------------------------------------------------------------
// AC1: tipo e texto por status
// ---------------------------------------------------------------------------

test('LAB-FIX-016 AC1: EXPORT_MESSAGES tem exatamente os textos da tabela, letra a letra, e é congelado', () => {
  assert.deepEqual({ ...EXPORT_MESSAGES }, TEXTO)
  assert.equal(EXPORT_MESSAGES.progress, 'Preparando o arquivo.')
  assert.equal(EXPORT_MESSAGES.success, 'Arquivo pronto. Se o download não aparecer, tente de novo.')
  assert.equal(EXPORT_MESSAGES.empty, 'Não há resultados para baixar deste paciente. Algum laudo concluído pode não ter sido lido pelo sistema: atualize a página e confira os laudos nesta ficha.')
  assert.ok(Object.isFrozen(EXPORT_MESSAGES))
  assert.equal(new Set(Object.values(EXPORT_MESSAGES)).size, Object.keys(EXPORT_MESSAGES).length, 'textos repetidos')
})

test('LAB-FIX-016 AC1: exportFailureKind mapeia cada status da tabela ao tipo exato', () => {
  const esperado: Array<[number, string]> = [
    [400, 'invalid'],
    [401, 'session'],
    [403, 'forbidden'],
    [404, 'empty'],
    [429, 'rate'],
    [500, 'server'],
    [502, 'unavailable'],
    [503, 'unavailable'],
    [504, 'unavailable'],
  ]
  for (const [status, kind] of esperado) assert.equal(exportFailureKind(status), kind, `status ${status}`)
  for (const status of [200, 201, 204, 206, 301, 302, 304, 402, 405, 409, 418, 422, 501, 505, 599, 0, 100]) {
    assert.equal(exportFailureKind(status), 'unexpected', `status ${status}`)
  }
})

test('LAB-FIX-016 AC1: runExportDownload devolve o tipo e o texto exatos para cada status de erro', async () => {
  const esperado: Array<[number, keyof typeof TEXTO]> = [
    [400, 'invalid'],
    [401, 'session'],
    [403, 'forbidden'],
    [404, 'empty'],
    [429, 'rate'],
    [500, 'server'],
    [502, 'unavailable'],
    [503, 'unavailable'],
    [504, 'unavailable'],
    [204, 'unexpected'],
    [302, 'unexpected'],
    [418, 'unexpected'],
    [501, 'unexpected'],
    [599, 'unexpected'],
  ]
  for (const [status, kind] of esperado) {
    const { fetcher } = recordingFetcher(fakeResponse({ status, contentType: CSV_TYPE, disposition: 'attachment; filename="resultados_Rex_2026-12-07.csv"' }))
    const result = await runExportDownload({ fetcher, url: URL_CSV, format: 'csv', signal: new AbortController().signal })
    assert.deepEqual(result, { ok: false, kind, message: TEXTO[kind] }, `status ${status}`)
  }
})

test('LAB-FIX-016 AC1: queda de conexão dá network', async () => {
  const result = await runExportDownload({
    fetcher: async () => { throw new TypeError('Failed to fetch') },
    url: URL_CSV,
    format: 'csv',
    signal: new AbortController().signal,
  })
  assert.deepEqual(result, { ok: false, kind: 'network', message: 'Não foi possível falar com o sistema. Verifique a conexão e tente de novo.' })
})

// ---------------------------------------------------------------------------
// AC2: nenhum texto cru chega ao resultado
// ---------------------------------------------------------------------------

test('LAB-FIX-016 AC2: corpo, statusText e leitores que lançam nunca chegam ao resultado', async () => {
  for (const status of [400, 401, 403, 404, 429, 500, 502, 503, 504]) {
    const { fetcher } = recordingFetcher(fakeResponse({ status, contentType: 'application/json' }))
    const result = await runExportDownload({ fetcher, url: URL_CSV, format: 'csv', signal: new AbortController().signal })
    assert.equal(result.ok, false)
    semSentinela(result)
    assert.equal(Object.values(TEXTO).includes((result as { message: string }).message as never), true)
  }
})

test('LAB-FIX-016 AC2: fetcher que lança de forma síncrona ou rejeita dá network sem a sentinela', async () => {
  const sincrono = await runExportDownload({
    fetcher: () => { throw new Error(SENTINELA) },
    url: URL_CSV,
    format: 'csv',
    signal: new AbortController().signal,
  })
  assert.deepEqual(sincrono, { ok: false, kind: 'network', message: TEXTO.network })
  const rejeita = await runExportDownload({
    fetcher: () => Promise.reject(new Error(SENTINELA)),
    url: URL_CSV,
    format: 'csv',
    signal: new AbortController().signal,
  })
  assert.deepEqual(rejeita, { ok: false, kind: 'network', message: TEXTO.network })
  semSentinela([sincrono, rejeita])
})

test('LAB-FIX-016 AC2: 200 com tipo certo e blob() que rejeita dá network sem a sentinela', async () => {
  const { fetcher } = recordingFetcher(fakeResponse({
    status: 200,
    contentType: CSV_TYPE,
    disposition: 'attachment; filename="resultados_Rex_2026-12-07.csv"',
    blob: () => Promise.reject(new Error(SENTINELA)),
  }))
  const result = await runExportDownload({ fetcher, url: URL_CSV, format: 'csv', signal: new AbortController().signal })
  assert.deepEqual(result, { ok: false, kind: 'network', message: TEXTO.network })
  semSentinela(result)
})

test('LAB-FIX-016 AC2: falha inesperada fora do fetch (leitura de cabeçalho que lança) dá unexpected sem a sentinela', async () => {
  const response = { ...fakeResponse({ status: 200 }), headers: { get: boom } }
  const result = await runExportDownload({
    fetcher: async () => response,
    url: URL_CSV,
    format: 'csv',
    signal: new AbortController().signal,
  })
  assert.deepEqual(result, { ok: false, kind: 'unexpected', message: TEXTO.unexpected })
  semSentinela(result)
})

// ---------------------------------------------------------------------------
// AC3: nome do arquivo
// ---------------------------------------------------------------------------

test('LAB-FIX-016 AC3: nome do arquivo vindo da rota', () => {
  assert.equal(exportFilename('attachment; filename="resultados_Rex_2026-12-07_parcial.csv"', 'csv'), 'resultados_Rex_2026-12-07_parcial.csv')
  assert.equal(exportFilename('attachment; filename="resultados_Rex_2026-12-07.xlsx"', 'xlsx'), 'resultados_Rex_2026-12-07.xlsx')
  assert.equal(exportFilename('attachment; filename=resultados_Rex_2026-12-07.csv', 'csv'), 'resultados_Rex_2026-12-07.csv')
  assert.equal(exportFilename('attachment; filename=resultados_Rex_2026-12-07.csv; size=10', 'csv'), 'resultados_Rex_2026-12-07.csv')
  assert.equal(exportFilename('attachment;filename="a.csv"', 'csv'), 'a.csv')
  assert.equal(exportFilename('ATTACHMENT; FILENAME="b.csv"', 'csv'), 'b.csv')
})

test('LAB-FIX-016 AC3: filename* tem prioridade sobre filename e é decodificado', () => {
  assert.equal(
    exportFilename(`attachment; filename="velho.csv"; filename*=UTF-8''resultados_Novo_2026-12-07.csv`, 'csv'),
    'resultados_Novo_2026-12-07.csv',
  )
  assert.equal(
    exportFilename(`attachment; filename*=utf-8''resultados_Fa%C3%ADsca.csv; filename="velho.csv"`, 'csv'),
    'resultados_Fa_sca.csv',
  )
  assert.equal(exportFilename(`attachment; filename*=UTF-8''res%20ultado.xlsx`, 'xlsx'), 'res_ultado.xlsx')
  // `%` malformado: o filename* é ignorado e vale o filename.
  assert.equal(exportFilename(`attachment; filename*=UTF-8''res%E0%A4%A.csv; filename="seguro.csv"`, 'csv'), 'seguro.csv')
  assert.equal(exportFilename(`attachment; filename*=UTF-8''%ZZ.csv`, 'csv'), 'resultados.csv')
})

test('LAB-FIX-016 AC3: ausente, vazio ou extensão diferente da pedida dá a reserva do formato pedido', () => {
  assert.equal(exportFilename(null, 'csv'), 'resultados.csv')
  assert.equal(exportFilename(null, 'xlsx'), 'resultados.xlsx')
  assert.equal(exportFilename('', 'csv'), 'resultados.csv')
  assert.equal(exportFilename('attachment', 'xlsx'), 'resultados.xlsx')
  assert.equal(exportFilename('attachment; filename=""', 'csv'), 'resultados.csv')
  // Reserva pelo formato pedido, nunca pelo do cabeçalho.
  assert.equal(exportFilename('attachment; filename="resultados_Rex.xlsx"', 'csv'), 'resultados.csv')
  assert.equal(exportFilename('attachment; filename="resultados_Rex.csv"', 'xlsx'), 'resultados.xlsx')
  assert.equal(exportFilename('attachment; filename="resultados_Rex.CSV"', 'csv'), 'resultados.csv')
  assert.equal(exportFilename('attachment; filename="resultados_Rex.csv.exe"', 'csv'), 'resultados.csv')
  assert.equal(exportFilename('attachment; filename="resultados_Rex"', 'csv'), 'resultados.csv')
})

test('LAB-FIX-016 AC3: separadores, pontos iniciais, controle e aspas são higienizados', () => {
  assert.equal(exportFilename('attachment; filename="../../etc/resultados.csv"', 'csv'), 'resultados.csv')
  assert.equal(exportFilename('attachment; filename="..\\..\\x\\planilha.csv"', 'csv'), 'planilha.csv')
  assert.equal(exportFilename('attachment; filename="pasta/sub/dados.xlsx"', 'xlsx'), 'dados.xlsx')
  assert.equal(exportFilename('attachment; filename="..."', 'csv'), 'resultados.csv')
  assert.equal(exportFilename('attachment; filename="....csv"', 'csv'), 'resultados.csv')
  assert.equal(exportFilename('attachment; filename=".oculto.csv"', 'csv'), 'oculto.csv')
  assert.equal(exportFilename('attachment; filename="...oculto.csv"', 'csv'), 'oculto.csv')
  assert.equal(exportFilename('attachment; filename="_.csv"', 'csv'), 'resultados.csv')
  assert.equal(exportFilename('attachment; filename="nome com espaço.csv"', 'csv'), 'nome_com_espa_o.csv')
  const controle = `a${String.fromCharCode(1)}b${String.fromCharCode(10)}c${String.fromCharCode(127)}.csv`
  assert.equal(exportFilename(`attachment; filename="${controle}"`, 'csv'), 'a_b_c_.csv')
  // Aspas soltas (sem fechamento): o valor sem aspas é usado e a aspa vira _.
  assert.equal(exportFilename('attachment; filename="solto.csv', 'csv'), '_solto.csv')
  assert.equal(exportFilename(`attachment; filename*=UTF-8''a%22b%3Cc%3E.csv`, 'csv'), 'a_b_c_.csv')
  const emoji = String.fromCodePoint(0x1f436)
  assert.equal(exportFilename(`attachment; filename*=UTF-8''${encodeURIComponent(`cao${emoji}.csv`)}`, 'csv'), 'cao_.csv')
})

test('LAB-FIX-016 AC3: no máximo 200 caracteres', () => {
  const nome196 = `${'a'.repeat(196)}.csv`
  assert.equal(nome196.length, 200)
  assert.equal(exportFilename(`attachment; filename="${nome196}"`, 'csv'), nome196)
  const nome201 = `${'a'.repeat(197)}.csv`
  assert.equal(exportFilename(`attachment; filename="${nome201}"`, 'csv'), 'resultados.csv')
  const nome300 = `${'a'.repeat(296)}.csv`
  assert.equal(nome300.length, 300)
  assert.equal(exportFilename(`attachment; filename="${nome300}"`, 'csv'), 'resultados.csv')
})

test('LAB-FIX-016 AC17: nome só com dígitos antes da extensão é aceito', () => {
  assert.equal(exportFilename('attachment; filename="2026.csv"', 'csv'), '2026.csv')
})

// ---------------------------------------------------------------------------
// AC4: caminho feliz e tipo do conteúdo
// ---------------------------------------------------------------------------

test('LAB-FIX-016 AC4: isExpectedExportContentType aceita só o tipo do formato pedido', () => {
  assert.equal(isExpectedExportContentType('text/csv; charset=utf-8', 'csv'), true)
  assert.equal(isExpectedExportContentType('text/csv', 'csv'), true)
  assert.equal(isExpectedExportContentType('  TEXT/CSV ;charset=UTF-8', 'csv'), true)
  assert.equal(isExpectedExportContentType(XLSX_TYPE, 'xlsx'), true)
  assert.equal(isExpectedExportContentType(`${XLSX_TYPE}; charset=binary`, 'xlsx'), true)
  assert.equal(isExpectedExportContentType(XLSX_TYPE.toUpperCase(), 'xlsx'), true)
  for (const [tipo, format] of [
    [null, 'csv'],
    [null, 'xlsx'],
    ['', 'csv'],
    ['', 'xlsx'],
    ['text/html; charset=utf-8', 'csv'],
    ['application/json', 'csv'],
    [XLSX_TYPE, 'csv'],
    ['text/csv; charset=utf-8', 'xlsx'],
    ['text/csvx', 'csv'],
    ['application/vnd.ms-excel', 'xlsx'],
  ] as Array<[string | null, ExportFormat]>) {
    assert.equal(isExpectedExportContentType(tipo, format), false, `${tipo} para ${format}`)
  }
})

test('LAB-FIX-016 AC4: 200 com o tipo do formato pedido devolve o blob e o nome; fetcher chamado uma vez com a URL e o signal', async () => {
  for (const [format, contentType, nome] of [
    ['csv', CSV_TYPE, 'resultados_Rex_2026-12-07.csv'],
    ['xlsx', XLSX_TYPE, 'resultados_Rex_2026-12-07_parcial.xlsx'],
  ] as Array<[ExportFormat, string, string]>) {
    const blob = new Blob(['a;b'])
    const { calls, fetcher } = recordingFetcher(fakeResponse({
      status: 200,
      contentType,
      disposition: `attachment; filename="${nome}"`,
      blob: async () => blob,
    }))
    const controller = new AbortController()
    const url = exportDownloadUrl(PET, format)
    const result = await runExportDownload({ fetcher, url, format, signal: controller.signal })
    assert.deepEqual(result, { ok: true, blob, filename: nome })
    assert.equal(calls.length, 1)
    assert.equal(calls[0].url, `/api/lab/export?petId=${PET}&format=${format}`)
    assert.equal(calls[0].signal, controller.signal)
  }
})

test('LAB-FIX-016 AC4: 200 com tipo inesperado ou sem tipo dá unexpected e o corpo não é lido', async () => {
  for (const [format, contentType] of [
    ['csv', 'text/html; charset=utf-8'],
    ['csv', XLSX_TYPE],
    ['xlsx', CSV_TYPE],
    ['csv', null],
    ['xlsx', ''],
  ] as Array<[ExportFormat, string | null]>) {
    const { calls, fetcher } = recordingFetcher(fakeResponse({ status: 200, contentType, disposition: 'attachment; filename="x.csv"' }))
    const result = await runExportDownload({ fetcher, url: exportDownloadUrl(PET, format), format, signal: new AbortController().signal })
    assert.deepEqual(result, { ok: false, kind: 'unexpected', message: TEXTO.unexpected }, `${contentType} para ${format}`)
    assert.equal(calls.length, 1)
  }
})

// ---------------------------------------------------------------------------
// AC6: mesma URL de hoje
// ---------------------------------------------------------------------------

test('LAB-FIX-016 AC6: exportDownloadUrl devolve a mesma URL de hoje', () => {
  assert.equal(exportDownloadUrl(PET, 'csv'), '/api/lab/export?petId=11111111-2222-4333-8444-555555555555&format=csv')
  assert.equal(exportDownloadUrl(PET, 'xlsx'), '/api/lab/export?petId=11111111-2222-4333-8444-555555555555&format=xlsx')
})

// ---------------------------------------------------------------------------
// AC8: só o clique simples é interceptado
// ---------------------------------------------------------------------------

test('LAB-FIX-016 AC8: shouldInterceptExportClick só para botão 0, sem modificador e não cancelado', () => {
  const simples = { button: 0, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, defaultPrevented: false }
  assert.equal(shouldInterceptExportClick(simples), true)
  assert.equal(shouldInterceptExportClick({ ...simples, button: 1 }), false)
  assert.equal(shouldInterceptExportClick({ ...simples, button: 2 }), false)
  assert.equal(shouldInterceptExportClick({ ...simples, ctrlKey: true }), false)
  assert.equal(shouldInterceptExportClick({ ...simples, metaKey: true }), false)
  assert.equal(shouldInterceptExportClick({ ...simples, shiftKey: true }), false)
  assert.equal(shouldInterceptExportClick({ ...simples, altKey: true }), false)
  assert.equal(shouldInterceptExportClick({ ...simples, defaultPrevented: true }), false)
})

// ---------------------------------------------------------------------------
// AC9: aborto
// ---------------------------------------------------------------------------

test('LAB-FIX-016 AC9: signal já abortado dá aborted sem message', async () => {
  const controller = new AbortController()
  controller.abort()
  const rejeita = await runExportDownload({
    fetcher: async (_url, init) => { if (init.signal.aborted) throw new Error(SENTINELA); return fakeResponse({ status: 200 }) },
    url: URL_CSV,
    format: 'csv',
    signal: controller.signal,
  })
  assert.deepEqual(rejeita, { ok: false, kind: 'aborted' })
  assert.equal(Object.hasOwn(rejeita, 'message'), false)
  // Mesmo que o fetcher ignore o aborto e responda 200, nada é entregue.
  const { fetcher } = recordingFetcher(fakeResponse({ status: 200, contentType: CSV_TYPE, blob: async () => new Blob(['x']) }))
  assert.deepEqual(await runExportDownload({ fetcher, url: URL_CSV, format: 'csv', signal: controller.signal }), { ok: false, kind: 'aborted' })
  // E um status de erro também não vira aviso.
  const erro = recordingFetcher(fakeResponse({ status: 503 }))
  assert.deepEqual(await runExportDownload({ fetcher: erro.fetcher, url: URL_CSV, format: 'csv', signal: controller.signal }), { ok: false, kind: 'aborted' })
})

test('LAB-FIX-016 AC9: abortado durante o fetcher ou durante a leitura do corpo dá aborted e nunca rejeita', async () => {
  const durante = new AbortController()
  const result = await runExportDownload({
    fetcher: async () => { durante.abort(); throw new Error(SENTINELA) },
    url: URL_CSV,
    format: 'csv',
    signal: durante.signal,
  })
  assert.deepEqual(result, { ok: false, kind: 'aborted' })

  const sincrono = new AbortController()
  assert.deepEqual(await runExportDownload({
    fetcher: () => { sincrono.abort(); throw new Error(SENTINELA) },
    url: URL_CSV,
    format: 'csv',
    signal: sincrono.signal,
  }), { ok: false, kind: 'aborted' })

  const corpo = new AbortController()
  const { fetcher } = recordingFetcher(fakeResponse({
    status: 200,
    contentType: CSV_TYPE,
    blob: async () => { corpo.abort(); throw new Error(SENTINELA) },
  }))
  assert.deepEqual(await runExportDownload({ fetcher, url: URL_CSV, format: 'csv', signal: corpo.signal }), { ok: false, kind: 'aborted' })

  const depoisDoCorpo = new AbortController()
  const ok = recordingFetcher(fakeResponse({
    status: 200,
    contentType: CSV_TYPE,
    blob: async () => { depoisDoCorpo.abort(); return new Blob(['x']) },
  }))
  assert.deepEqual(await runExportDownload({ fetcher: ok.fetcher, url: URL_CSV, format: 'csv', signal: depoisDoCorpo.signal }), { ok: false, kind: 'aborted' })

  const cabecalho = new AbortController()
  const response = { ...fakeResponse({ status: 200 }), headers: { get: () => { cabecalho.abort(); throw new Error(SENTINELA) } } }
  assert.deepEqual(await runExportDownload({ fetcher: async () => response, url: URL_CSV, format: 'csv', signal: cabecalho.signal }), { ok: false, kind: 'aborted' })
})

// ---------------------------------------------------------------------------
// AC10: download no navegador, com dublês
// ---------------------------------------------------------------------------

function downloadDoubles(options: { createThrows?: boolean; clickThrows?: boolean; scheduleThrows?: boolean; revokeThrows?: boolean } = {}) {
  const log: string[] = []
  const scheduled: Array<{ fn: () => void; ms: number }> = []
  const link = {
    _href: '',
    _download: '',
    set href(value: string) { log.push(`href=${value}`); this._href = value },
    get href() { return this._href },
    set download(value: string) { log.push(`download=${value}`); this._download = value },
    get download() { return this._download },
    click() { log.push('click'); if (options.clickThrows) throw new Error(SENTINELA) },
    remove() { log.push('remove') },
  }
  const doc = {
    createElement(tag: 'a') { log.push(`createElement=${tag}`); return link },
    body: { appendChild(node: typeof link) { log.push(`append=${node === link}`); return node } },
  }
  const urls = {
    createObjectURL(blob: Blob) {
      log.push(`create=${blob.size}`)
      if (options.createThrows) throw new Error(SENTINELA)
      return 'blob:sintetico-1'
    },
    revokeObjectURL(url: string) { log.push(`revoke=${url}`); if (options.revokeThrows) throw new Error(SENTINELA) },
  }
  const schedule = (fn: () => void, ms: number) => {
    log.push(`schedule=${ms}`)
    if (options.scheduleThrows) throw new Error(SENTINELA)
    scheduled.push({ fn, ms })
  }
  return { log, scheduled, link, doc, urls, schedule }
}

test('LAB-FIX-016 AC10: triggerBlobDownload na ordem exata; revogação só dentro da função agendada', () => {
  const d = downloadDoubles()
  const blob = new Blob(['abc'])
  const text = triggerBlobDownload({ blob, filename: 'resultados_Rex.csv', doc: d.doc, urls: d.urls, schedule: d.schedule })
  assert.equal(text, 'Arquivo pronto. Se o download não aparecer, tente de novo.')
  assert.deepEqual(d.log, [
    'create=3',
    'createElement=a',
    'href=blob:sintetico-1',
    'download=resultados_Rex.csv',
    'append=true',
    'click',
    'remove',
    `schedule=${EXPORT_REVOKE_DELAY_MS}`,
  ])
  assert.ok(EXPORT_REVOKE_DELAY_MS >= 1000, 'atraso de revogação curto demais')
  assert.equal(d.scheduled.length, 1)
  d.scheduled[0].fn()
  assert.deepEqual(d.log.slice(-1), ['revoke=blob:sintetico-1'])
})

test('LAB-FIX-016 AC10: createObjectURL que lança dá unexpected e não revoga nada', () => {
  const d = downloadDoubles({ createThrows: true })
  const text = triggerBlobDownload({ blob: new Blob(['a']), filename: 'x.csv', doc: d.doc, urls: d.urls, schedule: d.schedule })
  assert.equal(text, 'Não foi possível baixar o arquivo. Atualize a página e tente de novo.')
  assert.deepEqual(d.log, ['create=1'])
  assert.equal(d.scheduled.length, 0)
})

test('LAB-FIX-016 AC10: click que lança dá unexpected, remove o elemento e revoga a URL criada', () => {
  const d = downloadDoubles({ clickThrows: true })
  const text = triggerBlobDownload({ blob: new Blob(['a']), filename: 'x.csv', doc: d.doc, urls: d.urls, schedule: d.schedule })
  assert.equal(text, TEXTO.unexpected)
  assert.deepEqual(d.log, ['create=1', 'createElement=a', 'href=blob:sintetico-1', 'download=x.csv', 'append=true', 'click', 'remove', 'revoke=blob:sintetico-1'])
  assert.equal(d.scheduled.length, 0)
})

test('LAB-FIX-016 AC10: falha ao agendar ou ao revogar nunca lança e não vira sucesso', () => {
  const agenda = downloadDoubles({ scheduleThrows: true, revokeThrows: true })
  const text = triggerBlobDownload({ blob: new Blob(['a']), filename: 'x.csv', doc: agenda.doc, urls: agenda.urls, schedule: agenda.schedule })
  assert.equal(text, TEXTO.unexpected)
  assert.deepEqual(agenda.log.slice(-2), [`schedule=${EXPORT_REVOKE_DELAY_MS}`, 'revoke=blob:sintetico-1'])
  semSentinela(text)
})

// ---------------------------------------------------------------------------
// REL-FIX-111 (B-78): aviso de arquivo parcial pelos cabeçalhos X-Export-*
// ---------------------------------------------------------------------------

// REL-FIX-111 (B-78): aviso de arquivo parcial lido só dos cabeçalhos X-Export-Truncated e
// X-Export-Skipped do 200. Esperados escritos à mão, letra a letra (textos do
// @ux-design-expert aceitos pelo @po); nunca montados pela função testada. Cabeçalho
// ausente ou inválido dá null, sem texto e sem registro (D5, caminho conservador; pergunta
// aberta ao dono: se ele pedir texto genérico antes do merge, o merge para).

const PARCIAL = {
  trunc250: 'Arquivo pronto, mas parcial. Só entraram os 200 laudos mais recentes de 250 (pela data de envio); os 50 mais antigos ficaram de fora e continuam no histórico completo. Se o download não aparecer, tente de novo.',
  trunc201: 'Arquivo pronto, mas parcial. Só entraram os 200 laudos mais recentes de 201 (pela data de envio); o mais antigo ficou de fora e continua no histórico completo. Se o download não aparecer, tente de novo.',
  trunc3de2: 'Arquivo pronto, mas parcial. Só entraram os 2 laudos mais recentes de 3 (pela data de envio); o mais antigo ficou de fora e continua no histórico completo. Se o download não aparecer, tente de novo.',
  ilegivel1: 'Arquivo pronto, mas incompleto. 1 laudo concluído não pôde ser lido pelo sistema e ficou de fora. Confira esse laudo antes de usar o arquivo. Se o download não aparecer, tente de novo.',
  ilegivel3: 'Arquivo pronto, mas incompleto. 3 laudos concluídos não puderam ser lidos pelo sistema e ficaram de fora. Confira esses laudos antes de usar o arquivo. Se o download não aparecer, tente de novo.',
  ilegivel200: 'Arquivo pronto, mas incompleto. 200 laudos concluídos não puderam ser lidos pelo sistema e ficaram de fora. Confira esses laudos antes de usar o arquivo. Se o download não aparecer, tente de novo.',
  juntos250e2: 'Arquivo pronto, mas parcial. Só entraram os 200 laudos mais recentes de 250 (pela data de envio); os 50 mais antigos ficaram de fora e continuam no histórico completo. Dos 200, 2 não puderam ser lidos pelo sistema e também ficaram de fora. Confira esses laudos antes de usar o arquivo. Se o download não aparecer, tente de novo.',
  juntos201e1: 'Arquivo pronto, mas parcial. Só entraram os 200 laudos mais recentes de 201 (pela data de envio); o mais antigo ficou de fora e continua no histórico completo. Dos 200, 1 não pôde ser lido pelo sistema e também ficou de fora. Confira esse laudo antes de usar o arquivo. Se o download não aparecer, tente de novo.',
  juntos250e199: 'Arquivo pronto, mas parcial. Só entraram os 200 laudos mais recentes de 250 (pela data de envio); os 50 mais antigos ficaram de fora e continuam no histórico completo. Dos 200, 199 não puderam ser lidos pelo sistema e também ficaram de fora. Confira esses laudos antes de usar o arquivo. Se o download não aparecer, tente de novo.',
} as const

/** Cabeçalhos sintéticos: só os dois X-Export-*, sem diferença de maiúsculas no nome. */
function cabecalhosExport(truncated: string | null, skipped: string | null) {
  const headers = new Map<string, string>()
  if (truncated !== null) headers.set('x-export-truncated', truncated)
  if (skipped !== null) headers.set('x-export-skipped', skipped)
  return { get: (name: string) => headers.get(name.toLowerCase()) ?? null }
}

// REL-FIX-115 (B-170, achado OBS-RF111-01): os três itens com espaço nas pontas
// ('total=250; limit=200 ' aqui; ' 3' e '3 ' em SKIPPED_INVALIDOS) só são inválidos
// com cabeçalho sintético: o Map de cabecalhosExport e o de fakeResponse devolvem o
// texto cru. Com Headers reais (Node v22.23.5) o valor chega aparado nas pontas
// (espaço comum e TAB; NBSP não): ' 3 ' chega como '3' e gera o aviso. A rota nunca
// manda espaço (truncationHeaders em web/src/app/api/lab/export/route.ts:224-227).
// Os três ficam por defesa do módulo, que recusa o espaço quando ele chega.
// Navegador não conferido (só o Node).
const TRUNCATED_INVALIDOS: readonly string[] = [
  '',
  'total=250',
  'limit=200',
  'total=250;limit=200',
  'total=250; limit=200 ',
  'total=200; limit=200',
  'total=100; limit=200',
  'total=0250; limit=200',
  'total=-1; limit=200',
  'total=1e3; limit=200',
  'total=250.5; limit=200',
  'total=9007199254740993; limit=200',
  'total=<b>x</b>; limit=200',
  'Total=250; Limit=200',
  'total=250; limit=1',
  'total=3; limit=1',
  'total=250; limit=0',
  `total=${'9'.repeat(4983)}; limit=200`,
]

const SKIPPED_INVALIDOS: readonly string[] = [
  '',
  '0',
  '-1',
  '01',
  '1.5',
  '1e2',
  'abc',
  // Só inválidos com cabeçalho sintético (ver o comentário acima de TRUNCATED_INVALIDOS).
  ' 3',
  '3 ',
  '9007199254740992',
  '<script>',
  '1'.repeat(5000),
]

async function baixar200(extra: { truncated?: string | null; skipped?: string | null }, blob = new Blob(['a;b'])) {
  const { fetcher } = recordingFetcher(fakeResponse({
    status: 200,
    contentType: CSV_TYPE,
    disposition: 'attachment; filename="resultados_Rex_2026-12-07_parcial.csv"',
    blob: async () => blob,
    ...extra,
  }))
  return runExportDownload({ fetcher, url: URL_CSV, format: 'csv', signal: new AbortController().signal })
}

test('REL-FIX-111 AC1: 200 sem os dois cabeçalhos devolve exatamente { ok, blob, filename } e exportPartialNotice dá null', async () => {
  assert.equal(TRUNCATED_INVALIDOS[TRUNCATED_INVALIDOS.length - 1].length, 5000)
  assert.equal(exportPartialNotice(cabecalhosExport(null, null)), null)

  const blob = new Blob(['a;b'])
  const result = await baixar200({}, blob)
  assert.deepEqual(result, { ok: true, blob, filename: 'resultados_Rex_2026-12-07_parcial.csv' })
  assert.equal(Object.hasOwn(result, 'partialNotice'), false)
  assert.deepEqual(Object.keys(result).sort(), ['blob', 'filename', 'ok'])

  // Falha, tipo inesperado e aborto nunca levam o aviso, mesmo com os dois cabeçalhos válidos.
  for (const status of [404, 503]) {
    const { fetcher } = recordingFetcher(fakeResponse({ status, contentType: 'application/json', truncated: 'total=250; limit=200', skipped: '2' }))
    const falha = await runExportDownload({ fetcher, url: URL_CSV, format: 'csv', signal: new AbortController().signal })
    assert.deepEqual(falha, { ok: false, kind: status === 404 ? 'empty' : 'unavailable', message: status === 404 ? TEXTO.empty : TEXTO.unavailable })
    assert.equal(Object.hasOwn(falha, 'partialNotice'), false)
  }
  const tipo = recordingFetcher(fakeResponse({ status: 200, contentType: 'text/html', truncated: 'total=250; limit=200', skipped: '2' }))
  const inesperado = await runExportDownload({ fetcher: tipo.fetcher, url: URL_CSV, format: 'csv', signal: new AbortController().signal })
  assert.deepEqual(inesperado, { ok: false, kind: 'unexpected', message: TEXTO.unexpected })
  assert.equal(Object.hasOwn(inesperado, 'partialNotice'), false)
  const corpo = new AbortController()
  const abortado = recordingFetcher(fakeResponse({
    status: 200,
    contentType: CSV_TYPE,
    truncated: 'total=250; limit=200',
    skipped: '2',
    blob: async () => { corpo.abort(); return new Blob(['x']) },
  }))
  const aborto = await runExportDownload({ fetcher: abortado.fetcher, url: URL_CSV, format: 'csv', signal: corpo.signal })
  assert.deepEqual(aborto, { ok: false, kind: 'aborted' })
  assert.equal(Object.hasOwn(aborto, 'partialNotice'), false)
})

test('REL-FIX-111 AC2: cada valor inválido de X-Export-Truncated é ignorado, sozinho e junto de um X-Export-Skipped válido', async () => {
  for (const valor of TRUNCATED_INVALIDOS) {
    const rotulo = JSON.stringify(valor.slice(0, 40))
    assert.equal(exportPartialNotice(cabecalhosExport(valor, null)), null, rotulo)
    const blob = new Blob(['a;b'])
    const sozinho = await baixar200({ truncated: valor }, blob)
    assert.deepEqual(sozinho, { ok: true, blob, filename: 'resultados_Rex_2026-12-07_parcial.csv' }, rotulo)
    assert.equal(Object.hasOwn(sozinho, 'partialNotice'), false, rotulo)

    assert.equal(exportPartialNotice(cabecalhosExport(valor, '3')), PARCIAL.ilegivel3, rotulo)
    assert.equal(exportPartialNotice(cabecalhosExport(valor, '1')), PARCIAL.ilegivel1, rotulo)
  }
})

test('REL-FIX-111 AC2: cada valor inválido de X-Export-Skipped é ignorado, sozinho e junto de um X-Export-Truncated válido', async () => {
  for (const valor of SKIPPED_INVALIDOS) {
    const rotulo = JSON.stringify(valor.slice(0, 40))
    assert.equal(exportPartialNotice(cabecalhosExport(null, valor)), null, rotulo)
    const blob = new Blob(['a;b'])
    const sozinho = await baixar200({ skipped: valor }, blob)
    assert.deepEqual(sozinho, { ok: true, blob, filename: 'resultados_Rex_2026-12-07_parcial.csv' }, rotulo)
    assert.equal(Object.hasOwn(sozinho, 'partialNotice'), false, rotulo)

    assert.equal(exportPartialNotice(cabecalhosExport('total=250; limit=200', valor)), PARCIAL.trunc250, rotulo)
    assert.equal(exportPartialNotice(cabecalhosExport('total=201; limit=200', valor)), PARCIAL.trunc201, rotulo)
  }
  // Os dois inválidos ao mesmo tempo: nada.
  assert.equal(exportPartialNotice(cabecalhosExport('total=200; limit=200', '0')), null)
})

test('REL-FIX-111 AC2: com corte, X-Export-Skipped igual ou maior que o limite é ignorado e o truncamento continua (D8)', () => {
  assert.equal(exportPartialNotice(cabecalhosExport('total=250; limit=200', '200')), PARCIAL.trunc250)
  assert.equal(exportPartialNotice(cabecalhosExport('total=250; limit=200', '201')), PARCIAL.trunc250)
  assert.equal(exportPartialNotice(cabecalhosExport('total=250; limit=200', '199')), PARCIAL.juntos250e199)
  // Sem corte, 200 ilegíveis continuam válidos (a regra D8 só vale junto do truncamento).
  assert.equal(exportPartialNotice(cabecalhosExport(null, '200')), PARCIAL.ilegivel200)
  assert.equal(exportPartialNotice(cabecalhosExport('total=200; limit=200', '200')), PARCIAL.ilegivel200)
})

test('REL-FIX-111 AC3: truncamento válido, plural, singular e menor limite aceito, letra a letra', async () => {
  assert.equal(exportPartialNotice(cabecalhosExport('total=250; limit=200', null)), PARCIAL.trunc250)
  assert.equal(exportPartialNotice(cabecalhosExport('total=201; limit=200', null)), PARCIAL.trunc201)
  assert.equal(exportPartialNotice(cabecalhosExport('total=3; limit=2', null)), PARCIAL.trunc3de2)
  assert.equal(exportPartialNotice(cabecalhosExport('total=9007199254740991; limit=200', null)), 'Arquivo pronto, mas parcial. Só entraram os 200 laudos mais recentes de 9007199254740991 (pela data de envio); os 9007199254740791 mais antigos ficaram de fora e continuam no histórico completo. Se o download não aparecer, tente de novo.')

  const blob = new Blob(['a;b'])
  assert.deepEqual(await baixar200({ truncated: 'total=250; limit=200' }, blob), {
    ok: true,
    blob,
    filename: 'resultados_Rex_2026-12-07_parcial.csv',
    partialNotice: PARCIAL.trunc250,
  })
})

test('REL-FIX-111 AC4: laudo ilegível sozinho, singular e plural, letra a letra', async () => {
  assert.equal(exportPartialNotice(cabecalhosExport(null, '1')), PARCIAL.ilegivel1)
  assert.equal(exportPartialNotice(cabecalhosExport(null, '3')), PARCIAL.ilegivel3)
  assert.equal(exportPartialNotice(cabecalhosExport(null, '9007199254740991')), 'Arquivo pronto, mas incompleto. 9007199254740991 laudos concluídos não puderam ser lidos pelo sistema e ficaram de fora. Confira esses laudos antes de usar o arquivo. Se o download não aparecer, tente de novo.')

  const blob = new Blob(['a;b'])
  assert.deepEqual(await baixar200({ skipped: '1' }, blob), {
    ok: true,
    blob,
    filename: 'resultados_Rex_2026-12-07_parcial.csv',
    partialNotice: PARCIAL.ilegivel1,
  })
})

test('REL-FIX-111 AC5: os dois juntos, abertura e fecho uma vez, truncamento antes do ilegível, letra a letra', async () => {
  assert.equal(exportPartialNotice(cabecalhosExport('total=250; limit=200', '2')), PARCIAL.juntos250e2)
  assert.equal(exportPartialNotice(cabecalhosExport('total=201; limit=200', '1')), PARCIAL.juntos201e1)

  const blob = new Blob(['a;b'])
  assert.deepEqual(await baixar200({ truncated: 'total=250; limit=200', skipped: '2' }, blob), {
    ok: true,
    blob,
    filename: 'resultados_Rex_2026-12-07_parcial.csv',
    partialNotice: PARCIAL.juntos250e2,
  })
})

test('REL-FIX-111 AC6: valor válido seguido de lixo descarta o cabeçalho inteiro e nada do lixo aparece', () => {
  assert.equal(exportPartialNotice(cabecalhosExport('total=250; limit=200; <img>', null)), null)
  assert.equal(exportPartialNotice(cabecalhosExport(null, '3<img>')), null)
  assert.equal(exportPartialNotice(cabecalhosExport('total=250; limit=200; <img>', '3<img>')), null)
  assert.equal(exportPartialNotice(cabecalhosExport('total=250; limit=200; <img>', '3')), PARCIAL.ilegivel3)
  assert.equal(exportPartialNotice(cabecalhosExport('total=250; limit=200', '3<img>')), PARCIAL.trunc250)
  for (const [truncated, skipped] of [
    ['total=250; limit=200; <img>', '3'],
    ['total=250; limit=200', '3<img>'],
    ['total=<b>x</b>; limit=200', '3'],
    ['total=250; limit=200', '<script>'],
  ] as const) {
    const aviso = exportPartialNotice(cabecalhosExport(truncated, skipped))
    assert.ok(aviso !== null)
    for (const lixo of ['<', '>', 'img', 'script', 'total=', 'limit=']) {
      assert.equal(aviso.includes(lixo), false, `${lixo} em ${aviso}`)
    }
  }
})
