import assert from 'node:assert/strict'
import { createRequire, register } from 'node:module'
import { afterEach, beforeEach, test } from 'node:test'
import {
  assertLogsClean,
  assertNoInternalDetail,
  assertNothingWritten,
  EVIL_ORIGIN,
  getRequest,
  hasEvent,
  IDS,
  jsonRequest,
  logs,
  petIdParams,
  readJson,
  resetRouteTestState,
  restoreRouteTestState,
  SENTINEL,
  sentinelError,
  setCookies,
  setupClinical,
  type ClinicalSetupInput,
} from './support/route-test-harness.ts'
import {
  assertDbErrorCodePoint,
  withDbErrorCode,
  type DbErrorCodePoint,
} from './support/db-error-code-log.ts'
import {
  FORMATOS_NAO_LISTA,
  LINHA_CSV_COM_UNIDADES,
  LINHA_CSV_SEM_UNIDADES,
  SEM_EXTRACAO_LOCAL,
  laudoSintetico,
} from './support/laudo-items-nao-lista.ts'

/**
 * ITER-004, AC5: handlers REAIS de `lab/active-clinic` (POST/DELETE),
 * `lab/export` (GET) e `lab/pacientes/[petId]/exames-manuais` (POST).
 * Classes da estratégia §4.1: "Seleção de clínica", "Clínica: leitura" e
 * "Clínica: mutação". Testes marcados `[ACHADO-n]` fixam um comportamento
 * atual que o @dev considera suspeito: o esperado está no comentário e no
 * relatório da Onda 2; a rota NÃO foi alterada.
 */

register('./support/route-module-hooks.mjs', import.meta.url)

const activeClinicRoute = await import('../../src/app/api/lab/active-clinic/route.ts')
const exportRoute = await import('../../src/app/api/lab/export/route.ts')
const manualExamRoute = await import('../../src/app/api/lab/pacientes/[petId]/exames-manuais/route.ts')

beforeEach(resetRouteTestState)
afterEach(restoreRouteTestState)

const COOKIE = 'vetdorim_active_clinic'

// ===========================================================================
// POST/DELETE /api/lab/active-clinic (seleção de clínica)
// ===========================================================================

const twoClinics: ClinicalSetupInput = {
  memberships: [{ clinic_id: IDS.clinicA, role: 'vet' }, { clinic_id: IDS.clinicB, role: 'clinic_admin' }],
}
const selectClinic = (body: unknown, options: Parameters<typeof jsonRequest>[3] = {}) =>
  activeClinicRoute.POST(jsonRequest('/api/lab/active-clinic', 'POST', body, options))
const clearClinic = (options: Parameters<typeof jsonRequest>[3] = {}) =>
  activeClinicRoute.DELETE(jsonRequest('/api/lab/active-clinic', 'DELETE', undefined, options))

test('POST/DELETE /api/lab/active-clinic: sem sessão → 401 sem cota e sem cookie', async () => {
  const ctx = setupClinical({ userId: null })
  const post = await selectClinic({ clinic_id: IDS.clinicA })
  assert.equal(post.status, 401)
  assert.deepEqual(setCookies(post), [])
  const del = await clearClinic()
  assert.equal(del.status, 401)
  assert.deepEqual(setCookies(del), [])
  assert.deepEqual(ctx.rateLimitCalls(), [])
})

test('POST /api/lab/active-clinic: profiles.role fora de vet/admin → 403 FORBIDDEN sem cookie', async () => {
  const ctx = setupClinical({ profileRole: 'tutor' })
  const response = await selectClinic({ clinic_id: IDS.clinicA })
  assert.equal(response.status, 403)
  assert.equal((await readJson(response)).body.code, 'FORBIDDEN')
  assert.deepEqual(setCookies(response), [])
  assert.deepEqual(ctx.rateLimitCalls(), [])
})

test('POST /api/lab/active-clinic [DIVERGÊNCIA §4.1: 404, não 403]: clínica sem membership ativa ou inativa → 404 uniforme, sem cookie', async () => {
  // A estratégia §4.1 pede 403; a rota responde 404 NOT_FOUND, igual para
  // "sem membership", "membership inativa" e "clínica inativa" (não revela
  // existência). Registrado no relatório para decisão do @qa.
  const cases: Array<[string, ClinicalSetupInput]> = [
    ['sem membership na clínica B', { memberships: [{ clinic_id: IDS.clinicA, role: 'vet' }] }],
    ['membership inativa em B', { memberships: [{ clinic_id: IDS.clinicA, role: 'vet' }, { clinic_id: IDS.clinicB, role: 'vet', status: 'revoked' }] }],
    ['clínica B inativa', { ...twoClinics, clinics: [{ id: IDS.clinicA }, { id: IDS.clinicB, status: 'suspended' }] }],
  ]
  for (const [label, input] of cases) {
    const ctx = setupClinical(input)
    const response = await selectClinic({ clinic_id: IDS.clinicB })
    assert.equal(response.status, 404, label)
    assert.deepEqual((await readJson(response)).body, { ok: false, error: 'Clínica não encontrada', code: 'NOT_FOUND' }, label)
    assert.deepEqual(setCookies(response), [], `${label}: cookie gravado`)
    const [membershipLookup] = ctx.user.fromCalls('clinic_memberships')
    assert.deepEqual(membershipLookup.filters, [
      ['eq', 'user_id', IDS.userA],
      ['eq', 'clinic_id', IDS.clinicB],
      ['eq', 'status', 'active'],
    ], label)
  }
})

test('POST/DELETE /api/lab/active-clinic: origem cruzada → 403 CSRF_REJECTED sem cota e sem cookie', async () => {
  for (const options of [{ origin: EVIL_ORIGIN }, { secFetchSite: 'cross-site' }]) {
    const ctx = setupClinical(twoClinics)
    const post = await selectClinic({ clinic_id: IDS.clinicB }, options)
    assert.equal(post.status, 403)
    assert.equal((await readJson(post)).body.code, 'CSRF_REJECTED')
    assert.deepEqual(setCookies(post), [])
    const del = await clearClinic(options)
    assert.equal(del.status, 403)
    assert.deepEqual(setCookies(del), [])
    assert.deepEqual(ctx.rateLimitCalls(), [])
  }
})

test('POST /api/lab/active-clinic: corpo inválido → 400/415 sem consulta de membership e sem cookie', async () => {
  const cases: Array<[string, unknown, Parameters<typeof jsonRequest>[3], number]> = [
    ['uuid inválido', { clinic_id: 'clinica-b' }, {}, 400],
    ['campo extra', { clinic_id: IDS.clinicB, role: 'clinic_admin' }, {}, 400],
    ['sem clinic_id', {}, {}, 400],
    ['JSON malformado', undefined, { rawBody: '{"clinic_id":' }, 400],
    ['content-type errado', undefined, { rawBody: 'clinic_id=x', contentType: 'application/x-www-form-urlencoded' }, 415],
  ]
  for (const [label, body, options, status] of cases) {
    const ctx = setupClinical(twoClinics)
    const response = await selectClinic(body, options)
    assert.equal(response.status, status, label)
    assert.deepEqual(setCookies(response), [], label)
    assert.equal(ctx.user.fromCalls('clinic_memberships').length, 0, label)
  }
})

test('POST /api/lab/active-clinic: caminho feliz grava o cookie HttpOnly com a clínica validada', async () => {
  const ctx = setupClinical(twoClinics)
  const response = await selectClinic({ clinic_id: IDS.clinicB })
  assert.equal(response.status, 200)
  assert.deepEqual((await readJson(response)).body, {
    ok: true,
    id: IDS.clinicB,
    clinicId: IDS.clinicB,
    clinicName: 'Clinica sintetica',
    membershipRole: 'clinic_admin',
  })
  const [cookie] = setCookies(response)
  assert.match(cookie, new RegExp(`^${COOKIE}=${IDS.clinicB};`))
  assert.match(cookie, /HttpOnly/i)
  assert.match(cookie, /SameSite=lax/i)
  assert.match(cookie, /Path=\//)
  assert.match(cookie, /Max-Age=2592000/)
  assert.deepEqual(ctx.rateLimitCalls(), [{ p_scope: 'active_clinic_switch' }])
  assert.deepEqual(ctx.user.fromCalls('clinics').at(-1)?.filters, [['eq', 'id', IDS.clinicB], ['eq', 'status', 'active']])
  assertNothingWritten(ctx)
})

test('POST /api/lab/active-clinic: falha do banco → 503 AUTHORIZATION_UNAVAILABLE sem detalhe e sem cookie', async () => {
  for (const table of ['clinic_memberships', 'clinics']) {
    resetRouteTestState()
    setupClinical({ ...twoClinics, tableErrors: { [table]: sentinelError() } })
    const response = await selectClinic({ clinic_id: IDS.clinicB })
    assert.equal(response.status, 503, table)
    const text = await response.text()
    assert.equal(JSON.parse(text).code, 'AUTHORIZATION_UNAVAILABLE')
    assertNoInternalDetail(text, table)
    assert.deepEqual(setCookies(response), [])
    assert.ok(hasEvent('authorization_unavailable'))
  }

  setupClinical({ tableErrors: { profiles: sentinelError() } })
  const profileFailure = await selectClinic({ clinic_id: IDS.clinicA })
  assert.equal(profileFailure.status, 503)
  assertNoInternalDetail(await profileFailure.text())
  assertLogsClean()
})

test('POST /api/lab/active-clinic: cota negada → 429; contador indisponível → 503; sem consulta e sem cookie', async () => {
  const limited = setupClinical({ ...twoClinics, rateLimit: 'limited' })
  const limitedResponse = await selectClinic({ clinic_id: IDS.clinicB })
  assert.equal(limitedResponse.status, 429)
  assert.equal(limitedResponse.headers.get('retry-after'), '17')
  assert.equal((await readJson(limitedResponse)).body.code, 'RATE_LIMITED')
  assert.deepEqual(setCookies(limitedResponse), [])
  assert.equal(limited.user.fromCalls('clinic_memberships').length, 0)

  setupClinical({ ...twoClinics, rateLimit: 'unavailable' })
  const unavailable = await selectClinic({ clinic_id: IDS.clinicB })
  assert.equal(unavailable.status, 503)
  assert.equal((await readJson(unavailable)).body.code, 'RATE_LIMIT_UNAVAILABLE')
  assert.deepEqual(setCookies(unavailable), [])
})

test('DELETE /api/lab/active-clinic: limpa o cookie (Max-Age=0) e respeita o limite por IP (30/min)', async () => {
  const ctx = setupClinical(twoClinics)
  const response = await clearClinic()
  assert.equal(response.status, 200)
  assert.deepEqual((await readJson(response)).body, { ok: true })
  const [cookie] = setCookies(response)
  assert.match(cookie, new RegExp(`^${COOKIE}=;`))
  assert.match(cookie, /Max-Age=0/)
  assert.match(cookie, /HttpOnly/i)
  assert.deepEqual(ctx.rateLimitCalls(), [], 'DELETE usa o limite por IP, não o contador distribuído')

  for (let i = 1; i < 30; i += 1) assert.equal((await clearClinic()).status, 200)
  const limited = await clearClinic()
  assert.equal(limited.status, 429)
  assert.ok(Number(limited.headers.get('retry-after')) >= 1)
  assert.deepEqual(setCookies(limited), [])
})

// ===========================================================================
// GET /api/lab/export (clínica: leitura)
// ===========================================================================

const exportPet = (clinicId: string = IDS.clinicA) => ({ id: IDS.petA, clinic_id: clinicId, nome: 'Pet Sintetico', especie: 'canino' })
const laudoRow = (input: { id: string; clinicId: string; status?: string; creatinina: number; dataColeta: string; laboratorio?: string }) => ({
  id: input.id,
  pet_id: IDS.petA,
  clinic_id: input.clinicId,
  status: input.status ?? 'concluido',
  nome_arquivo: 'laudo-sintetico.pdf',
  tipo_exame: 'bioquimica',
  created_at: '2025-10-01T12:00:00.000Z',
  resultado_ia: {
    bioquimica: { creatinina: input.creatinina, ureia: 85 },
    data_coleta: input.dataColeta,
    laboratorio: input.laboratorio ?? 'Lab Sintetico',
    unidades: { creatinina: 'mg/dL', ureia: 'mg/dL' },
  },
})
const exportTables = () => ({
  pets: [exportPet()],
  laudos_pdf: [
    laudoRow({ id: IDS.laudoA, clinicId: IDS.clinicA, creatinina: 2.1, dataColeta: '2025-09-30', laboratorio: '=HYPERLINK("x")' }),
    // Mesmo pet_id em outra clínica e laudo não concluído: não podem sair no arquivo.
    laudoRow({ id: IDS.laudoB, clinicId: IDS.clinicB, creatinina: 9.9, dataColeta: '2025-09-29' }),
    laudoRow({ id: IDS.eventA, clinicId: IDS.clinicA, status: 'pendente', creatinina: 7.7, dataColeta: '2025-09-28' }),
  ],
})
const exportUrl = (query = `petId=${IDS.petA}&format=csv`) => `/api/lab/export?${query}`
const doExport = (query?: string, headers: Record<string, string> = {}) => exportRoute.GET(getRequest(exportUrl(query), headers))

test('GET /api/lab/export: sem sessão → 401; sem membership → 403 CLINIC_REQUIRED; sem cota consumida', async () => {
  const anonymous = setupClinical({ userId: null, tables: exportTables() })
  const unauth = await doExport()
  assert.equal(unauth.status, 401)
  assert.deepEqual(anonymous.rateLimitCalls(), [])
  assert.equal(anonymous.user.fromCalls('laudos_pdf').length, 0)

  for (const memberships of [[], [{ clinic_id: IDS.clinicA, role: 'recepcao' }]]) {
    const ctx = setupClinical({ memberships, tables: exportTables() })
    const response = await doExport()
    assert.equal(response.status, 403)
    assert.equal((await readJson(response)).body.code, 'CLINIC_REQUIRED')
    assert.deepEqual(ctx.rateLimitCalls(), [])
    assert.equal(ctx.user.fromCalls('pets').length, 0)
  }
})

test('GET /api/lab/export: Sec-Fetch-Site cross-site → 403 antes de qualquer consulta', async () => {
  const ctx = setupClinical({ tables: exportTables() })
  const response = await doExport(undefined, { 'sec-fetch-site': 'cross-site' })
  assert.equal(response.status, 403)
  assert.equal(ctx.user.calls.length, 0)
  assert.ok(hasEvent('csrf_rejected', 'CSRF_REJECTED'))
})

test('GET /api/lab/export: parâmetros inválidos → 400 antes de autenticar', async () => {
  const queries = [
    '',
    'petId=nao-uuid',
    `petId=${IDS.petA}&format=pdf`,
    `petId=${IDS.petA}&from=2025-13-01`,
    `petId=${IDS.petA}&to=ontem`,
    `petId=${IDS.petA}&from=2025-10-02&to=2025-10-01`,
  ]
  for (const query of queries) {
    const ctx = setupClinical({ tables: exportTables() })
    const response = await doExport(query)
    assert.equal(response.status, 400, query)
    assert.equal(ctx.user.calls.length, 0, query)
  }
})

test('GET /api/lab/export: outra clínica → recurso da clínica A visto por membro de B dá 404; cookie sem membership não troca o filtro', async () => {
  const cross = setupClinical({
    userId: IDS.userB,
    memberships: [{ clinic_id: IDS.clinicB, role: 'vet' }],
    tables: exportTables(),
  })
  const notFound = await doExport()
  assert.equal(notFound.status, 404)
  assert.deepEqual((await readJson(notFound)).body, { error: 'Pet não encontrado.' })
  assert.deepEqual(cross.user.fromCalls('pets')[0].filters, [['eq', 'id', IDS.petA], ['eq', 'clinic_id', IDS.clinicB]])
  assert.equal(cross.user.fromCalls('laudos_pdf').length, 0)

  // Leitura (mutation: false): cookie de clínica sem membership cai na clínica da sessão.
  const cookie = setupClinical({ cookieClinicId: IDS.clinicB, tables: exportTables() })
  const response = await doExport()
  assert.equal(response.status, 200)
  assert.deepEqual(cookie.user.fromCalls('pets')[0].filters, [['eq', 'id', IDS.petA], ['eq', 'clinic_id', IDS.clinicA]])
})

test('GET /api/lab/export (CSV): filtra pela clínica da sessão, ordena, limita a 200 e neutraliza fórmula', async () => {
  const ctx = setupClinical({ tables: exportTables() })
  const response = await doExport()
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('content-type'), 'text/csv; charset=utf-8')
  assert.equal(response.headers.get('cache-control'), 'no-store')
  assert.match(response.headers.get('content-disposition') ?? '', /^attachment; filename="resultados_Pet_Sintetico_\d{4}-\d{2}-\d{2}\.csv"$/)
  assert.equal(response.headers.get('x-export-truncated'), null)
  assert.equal(response.headers.get('x-ratelimit-policy'), null)
  // LAB-FIX-003 AC6d: sem descarte, nada de cabeçalho, aviso ou `_parcial`.
  assert.equal(response.headers.get('x-export-skipped'), null)
  assert.doesNotMatch(response.headers.get('content-disposition') ?? '', /_parcial/)

  const bytes = new Uint8Array(await response.arrayBuffer())
  assert.deepEqual([...bytes.slice(0, 3)], [0xef, 0xbb, 0xbf], 'BOM UTF-8 para o Excel')
  const csv = new TextDecoder().decode(bytes)
  const lines = csv.split('\r\n')
  assert.equal(lines[0], 'Data Coleta,Categoria,Parâmetro,Valor,Unidade,Ref. Mín.,Ref. Máx.,Status,Espécie,Laboratório,Tipo Exame')
  assert.equal(lines.length, 3, 'só ureia e creatinina do laudo concluído da clínica A')
  assert.ok(lines.some((line) => line.startsWith('2025-09-30,Bioquímica Renal,Creatinina,"2,1",mg/dL')))
  assert.ok(!csv.includes('9,9') && !csv.includes('7,7'), 'laudo de outra clínica ou não concluído vazou')
  assert.ok(csv.includes(`"'=HYPERLINK(""x"")"`), 'fórmula neutralizada com apóstrofo')
  assert.ok(!csv.includes('arquivo incompleto'), 'aviso de descarte sem descarte')
  assert.deepEqual(logs, [], 'sem descarte, sem log')

  assert.deepEqual(ctx.rateLimitCalls(), [{ p_scope: 'lab_export' }])
  const [laudosQuery] = ctx.user.fromCalls('laudos_pdf')
  assert.deepEqual(laudosQuery.filters, [
    ['eq', 'pet_id', IDS.petA],
    ['eq', 'clinic_id', IDS.clinicA],
    ['eq', 'status', 'concluido'],
  ])
  assert.deepEqual(laudosQuery.modifiers, [
    ['select', 'id, nome_arquivo, tipo_exame, created_at, resultado_ia', { count: 'exact' }],
    ['order', 'created_at', { ascending: false }],
    ['limit', 200],
  ])
  assertNothingWritten(ctx)
})

test('GET /api/lab/export: mais de 200 laudos → arquivo parcial avisado; período sem dados → 404', async () => {
  setupClinical({ tables: exportTables(), tableCounts: { laudos_pdf: 250 } })
  const partial = await doExport()
  assert.equal(partial.status, 200)
  assert.equal(partial.headers.get('x-export-truncated'), 'total=250; limit=200')
  assert.match(partial.headers.get('content-disposition') ?? '', /_parcial\.csv"$/)
  assert.match(await partial.text(), /AVISO: arquivo parcial\. Exportados os 200 laudos mais recentes de 250/)

  setupClinical({ tables: exportTables() })
  const empty = await doExport(`petId=${IDS.petA}&format=csv&from=2025-10-01`)
  assert.equal(empty.status, 404)
  assert.deepEqual((await readJson(empty)).body, { error: 'Nenhum resultado encontrado para este pet no período.' })
})

// LAB-FIX-003 (REQ-001): textos literais do aviso de laudo descartado (D3, D6).
const SKIPPED_NOTICE_2 = 'AVISO: arquivo incompleto. 2 laudos concluídos deste paciente não puderam ser lidos pelo sistema e ficaram fora deste arquivo. A ausência de valores aqui não significa que o exame não existe: confira esses laudos na ficha do paciente antes de usar este arquivo.'
const SKIPPED_NOTICE_1 = 'AVISO: arquivo incompleto. 1 laudo concluído deste paciente não pôde ser lido pelo sistema e ficou fora deste arquivo. A ausência de valores aqui não significa que o exame não existe: confira esse laudo na ficha do paciente antes de usar este arquivo.'
const SKIPPED_EMPTY_1 = 'Nenhum resultado pôde ser exportado: 1 laudo concluído deste paciente não pôde ser lido pelo sistema. Confira esse laudo na ficha do paciente.'
const skippedLog = (count: number) => `error ${JSON.stringify(['[Export] skipped_laudos', { count, code: 'RESULT_MALFORMED' }])}`
/** Ids, nome de arquivo e nome do paciente sintéticos: nada disso pode ir para o log. */
const EXPORT_PII = [IDS.laudoA, IDS.laudoB, IDS.eventA, IDS.petA, 'laudo-sintetico.pdf', 'Pet Sintetico']

const malformedLaudo = (id: string = IDS.laudoB, dataColeta = '2025-09-29') => ({
  ...laudoRow({ id, clinicId: IDS.clinicA, creatinina: 9.9, dataColeta }),
  resultado_ia: { bioquimica: { creatinina: 9.9 }, data_coleta: dataColeta, extracao_local: { items: [null] } },
})
const notObjectLaudo = () => ({ ...laudoRow({ id: IDS.eventA, clinicId: IDS.clinicA, creatinina: 7.7, dataColeta: '2025-09-28' }), resultado_ia: ['x'] })

/** Lê o XLSX da resposta (ZIP) e devolve o XML das strings compartilhadas. */
async function xlsxSharedStrings(response: Response) {
  const requireCjs = createRequire(import.meta.url)
  const AdmZip = requireCjs('adm-zip') as typeof import('adm-zip')
  const zip = new AdmZip(Buffer.from(await response.arrayBuffer()))
  return zip.readAsText('xl/sharedStrings.xml')
}

/** O handler usa `require('adm-zip')`; no Node puro um módulo ESM não tem `require`. */
async function withGlobalRequire<T>(fn: () => Promise<T>): Promise<T> {
  const globals = globalThis as { require?: unknown }
  const previous = globals.require
  globals.require = createRequire(import.meta.url)
  try {
    return await fn()
  } finally {
    if (previous === undefined) delete globals.require
    else globals.require = previous
  }
}

test('GET /api/lab/export [ITER-004 AC11, LAB-FIX-003 AC6a]: resultado_ia malformado é descartado pela guarda, contado e avisado; o restante exporta', async () => {
  // Antes da guarda: item nulo em `extracao_local.items` fazia o handler lançar
  // TypeError (`item.parametro` de null) e a exportação inteira falhava (erro 500 do Next).
  // LAB-FIX-003: o descarte deixa de ser silencioso (cabeçalho, aviso, `_parcial`, log só com contagem).
  const valid = laudoRow({ id: IDS.laudoA, clinicId: IDS.clinicA, creatinina: 2.1, dataColeta: '2025-09-30' })
  setupClinical({ tables: { pets: [exportPet()], laudos_pdf: [valid, malformedLaudo(), notObjectLaudo()] } })
  const response = await doExport()
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('x-export-skipped'), '2')
  assert.equal(response.headers.get('x-export-truncated'), null)
  assert.match(response.headers.get('content-disposition') ?? '', /^attachment; filename="resultados_Pet_Sintetico_\d{4}-\d{2}-\d{2}_parcial\.csv"$/)
  const csv = await response.text()
  assert.ok(csv.includes('2025-09-30,Bioquímica Renal,Creatinina,"2,1",mg/dL'), 'laudo válido exportado')
  assert.ok(!csv.includes('9,9') && !csv.includes('7,7'), 'laudo malformado ou não-objeto entrou no arquivo')
  const lines = csv.split('\r\n')
  assert.equal(lines[lines.length - 1], SKIPPED_NOTICE_2, 'aviso como última linha do CSV')
  assert.deepEqual(logs, [skippedLog(2)], 'uma linha de log, só com { count, code }')
  assertLogsClean(EXPORT_PII)
})

test('GET /api/lab/export (XLSX) [LAB-FIX-003 AC6b]: descarte avisado dentro da planilha, cabeçalho e _parcial', async () => {
  await withGlobalRequire(async () => {
    const valid = laudoRow({ id: IDS.laudoA, clinicId: IDS.clinicA, creatinina: 2.1, dataColeta: '2025-09-30' })
    setupClinical({ tables: { pets: [exportPet()], laudos_pdf: [valid, malformedLaudo(), notObjectLaudo()] } })
    const response = await doExport(`petId=${IDS.petA}&format=xlsx`)
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('x-export-skipped'), '2')
    assert.match(response.headers.get('content-disposition') ?? '', /_parcial\.xlsx"$/)
    const strings = await xlsxSharedStrings(response)
    assert.ok(strings.includes(`<t>${SKIPPED_NOTICE_2}</t>`), 'aviso de descarte ausente da planilha')
    assert.deepEqual(logs, [skippedLog(2)])
    assertLogsClean(EXPORT_PII)

    // Sem descarte: nem aviso, nem cabeçalho, nem `_parcial`.
    resetRouteTestState()
    setupClinical({ tables: exportTables() })
    const clean = await doExport(`petId=${IDS.petA}&format=xlsx`)
    assert.equal(clean.status, 200)
    assert.equal(clean.headers.get('x-export-skipped'), null)
    assert.doesNotMatch(clean.headers.get('content-disposition') ?? '', /_parcial/)
    assert.ok(!(await xlsxSharedStrings(clean)).includes('arquivo incompleto'))
  })
})

test('GET /api/lab/export [LAB-FIX-003 AC6c]: truncamento e descarte juntos → os dois avisos, truncamento primeiro, os dois cabeçalhos', async () => {
  const valid = laudoRow({ id: IDS.laudoA, clinicId: IDS.clinicA, creatinina: 2.1, dataColeta: '2025-09-30' })
  setupClinical({ tables: { pets: [exportPet()], laudos_pdf: [valid, malformedLaudo()] }, tableCounts: { laudos_pdf: 250 } })
  const response = await doExport()
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('x-export-truncated'), 'total=250; limit=200')
  assert.equal(response.headers.get('x-export-skipped'), '1')
  assert.match(response.headers.get('content-disposition') ?? '', /_parcial\.csv"$/)
  const lines = (await response.text()).split('\r\n')
  const truncation = 'AVISO: arquivo parcial. Exportados os 200 laudos mais recentes de 250; 50 laudos mais antigos ficaram fora deste arquivo.'
  // A célula tem ';' (do aviso de truncamento): vai entre aspas no CSV.
  assert.equal(lines[lines.length - 1], `"${truncation} ${SKIPPED_NOTICE_1}"`)
  assert.deepEqual(logs, [skippedLog(1)])
})

test('GET /api/lab/export [LAB-FIX-003 AC5, AC6e]: só laudo ilegível → 404 com a mensagem do descarte (singular), sem ok/code', async () => {
  setupClinical({ tables: { pets: [exportPet()], laudos_pdf: [malformedLaudo()] } })
  const onlyMalformed = await doExport()
  assert.equal(onlyMalformed.status, 404)
  assert.equal(onlyMalformed.headers.get('x-export-skipped'), null, '404 não é arquivo')
  assert.deepEqual((await readJson(onlyMalformed)).body, { error: SKIPPED_EMPTY_1 })
  assert.deepEqual(logs, [skippedLog(1)])
  assertLogsClean(EXPORT_PII)
})

test('GET /api/lab/export [LAB-FIX-003 AC6f]: laudo ilegível conta mesmo fora do período pedido; laudo válido fora do período não conta', async () => {
  const inside = laudoRow({ id: IDS.laudoA, clinicId: IDS.clinicA, creatinina: 2.1, dataColeta: '2025-09-30' })
  const outside = laudoRow({ id: IDS.eventA, clinicId: IDS.clinicA, creatinina: 3.3, dataColeta: '2025-08-01' })
  setupClinical({ tables: { pets: [exportPet()], laudos_pdf: [inside, outside, malformedLaudo(IDS.laudoB, '2025-08-02')] } })
  const response = await doExport(`petId=${IDS.petA}&format=csv&from=2025-09-01&to=2025-12-31`)
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('x-export-skipped'), '1', 'só o ilegível é contado (D2); o filtro de período não')
  const csv = await response.text()
  assert.ok(!csv.includes('3,3'), 'laudo fora do período entrou')
  assert.equal(csv.split('\r\n').at(-1), SKIPPED_NOTICE_1)
  assert.deepEqual(logs, [skippedLog(1)])

  // Só laudo válido fora do período: 404 com a mensagem de sempre, sem log.
  resetRouteTestState()
  setupClinical({ tables: { pets: [exportPet()], laudos_pdf: [outside] } })
  const empty = await doExport(`petId=${IDS.petA}&format=csv&from=2025-09-01`)
  assert.equal(empty.status, 404)
  assert.deepEqual((await readJson(empty)).body, { error: 'Nenhum resultado encontrado para este pet no período.' })
  assert.deepEqual(logs, [])
})

// LAB-FIX-010 (REQ-LF3-01): o 404 "nada exportado" escolhe o texto por ilegíveis,
// legíveis e período pedido (D1, D1b, D2). Literais por extenso, só dados sintéticos.
const NOTHING_FOUND_PERIOD = 'Nenhum resultado encontrado para este pet no período.'
const NOTHING_FOUND = 'Nenhum resultado encontrado para este pet.'
const MIXED_EMPTY_1 = 'Nenhum resultado foi encontrado para exportar. Além disso, 1 laudo concluído deste paciente não pôde ser lido pelo sistema e ficou fora desta busca. Confira esse laudo na ficha do paciente.'
const MIXED_EMPTY_2 = 'Nenhum resultado foi encontrado para exportar. Além disso, 2 laudos concluídos deste paciente não puderam ser lidos pelo sistema e ficaram fora desta busca. Confira esses laudos na ficha do paciente.'
/** Legível (passa em `isStoredResultadoIA`) sem nenhum valor extraível. */
const noValueLaudo = () => ({
  ...laudoRow({ id: IDS.laudoA, clinicId: IDS.clinicA, creatinina: 2.1, dataColeta: '2025-09-30' }),
  resultado_ia: { data_coleta: '2025-09-30' },
})

async function assertEmptyExport(response: Response, error: string, expectedLogs: string[]) {
  assert.equal(response.status, 404)
  assert.equal(response.headers.get('x-export-skipped'), null, '404 não é arquivo')
  assert.deepEqual((await readJson(response)).body, { error })
  assert.deepEqual(logs, expectedLogs)
  assertLogsClean(EXPORT_PII)
}

test('GET /api/lab/export [LAB-FIX-010 C1-0]: nenhum laudo concluído e sem período → 404 sem falar em período, sem log', async () => {
  setupClinical({ tables: { pets: [exportPet()], laudos_pdf: [] } })
  await assertEmptyExport(await doExport(), NOTHING_FOUND, [])
})

test('GET /api/lab/export [LAB-FIX-010 C2-to]: só `to` pedido e laudo legível depois dele → 404 com "no período"', async () => {
  const after = laudoRow({ id: IDS.laudoA, clinicId: IDS.clinicA, creatinina: 2.1, dataColeta: '2025-09-30' })
  setupClinical({ tables: { pets: [exportPet()], laudos_pdf: [after] } })
  await assertEmptyExport(await doExport(`petId=${IDS.petA}&format=csv&to=2025-09-01`), NOTHING_FOUND_PERIOD, [])
})

test('GET /api/lab/export [LAB-FIX-010 C3-0]: só laudo legível sem valor extraível e sem período → 404 sem falar em período, sem log', async () => {
  setupClinical({ tables: { pets: [exportPet()], laudos_pdf: [noValueLaudo()] } })
  await assertEmptyExport(await doExport(), NOTHING_FOUND, [])
})

// Gate do @qa (TEST-LF10-01): `from=` e `to=` vazios contam como sem período (AC4),
// a mesma verdade do filtro; mata o mutante que troca a regra por "parâmetro presente".
test('GET /api/lab/export [LAB-FIX-010 AC4]: `from=` e `to=` vazios → 404 sem falar em período, sem log', async () => {
  setupClinical({ tables: { pets: [exportPet()], laudos_pdf: [noValueLaudo()] } })
  await assertEmptyExport(await doExport(`petId=${IDS.petA}&format=csv&from=&to=`), NOTHING_FOUND, [])
})

test('GET /api/lab/export [LAB-FIX-010 C5]: ilegível e legível fora do período pedido → 404 nomeia as duas coisas (singular)', async () => {
  const outside = laudoRow({ id: IDS.laudoA, clinicId: IDS.clinicA, creatinina: 3.3, dataColeta: '2025-08-01' })
  setupClinical({ tables: { pets: [exportPet()], laudos_pdf: [outside, malformedLaudo()] } })
  await assertEmptyExport(await doExport(`petId=${IDS.petA}&format=csv&from=2025-10-01`), MIXED_EMPTY_1, [skippedLog(1)])
})

test('GET /api/lab/export [LAB-FIX-010 C6]: ilegíveis e legível sem valor extraível, sem período → 404 nomeia as duas coisas (plural)', async () => {
  setupClinical({
    tables: { pets: [exportPet()], laudos_pdf: [noValueLaudo(), malformedLaudo(IDS.laudoB), malformedLaudo(IDS.eventA, '2025-09-28')] },
  })
  await assertEmptyExport(await doExport(), MIXED_EMPTY_2, [skippedLog(2)])
})

// REL-FIX-051 (B-49): com mais de 200 laudos concluídos, o 404 "nada exportado"
// soma, depois do texto de hoje e de um espaço, a frase do limite (D2 do @po).
// O dublê não ordena: o laudo antigo vai por último na lista e a ordem real
// (`created_at desc` + `limit 200`) é provada pelos `modifiers` da consulta.
const SEARCH_NOTICE_P1 = 'Atenção: este paciente tem 201 laudos concluídos e a busca leu só os 200 mais recentes (pela data de envio). O laudo mais antigo não foi lido e pode ter resultados no período pedido.'
const SEARCH_NOTICE_PN = 'Atenção: este paciente tem 250 laudos concluídos e a busca leu só os 200 mais recentes (pela data de envio). Os 50 laudos mais antigos não foram lidos e podem ter resultados no período pedido.'
const SEARCH_NOTICE_SN = 'Atenção: este paciente tem 250 laudos concluídos e a busca leu só os 200 mais recentes (pela data de envio). Os 50 laudos mais antigos não foram lidos e podem ter resultados.'
const PERIOD_2024 = `petId=${IDS.petA}&format=csv&from=2024-01-01&to=2024-12-31`
/** `n` laudos legíveis e recentes (coleta em 2026-06-15), ids sintéticos distintos. */
const recentLaudos = (n: number) => Array.from({ length: n }, (_, i) => ({
  ...laudoRow({ id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`, clinicId: IDS.clinicA, creatinina: 1.5, dataColeta: '2026-06-15' }),
  created_at: '2026-06-15T12:00:00.000Z',
}))
/** O laudo antigo, com coleta dentro do período de 2024. */
const oldLaudo = () => ({
  ...laudoRow({ id: '00000000-0000-4000-9000-000000000001', clinicId: IDS.clinicA, creatinina: 2.1, dataColeta: '2024-03-10' }),
  created_at: '2024-03-10T12:00:00.000Z',
})
const assertLaudosQueryIntact = (ctx: ReturnType<typeof setupClinical>) => {
  const [laudosQuery] = ctx.user.fromCalls('laudos_pdf')
  assert.deepEqual(laudosQuery.filters, [
    ['eq', 'pet_id', IDS.petA],
    ['eq', 'clinic_id', IDS.clinicA],
    ['eq', 'status', 'concluido'],
  ])
  assert.deepEqual(laudosQuery.modifiers, [
    ['select', 'id, nome_arquivo, tipo_exame, created_at, resultado_ia', { count: 'exact' }],
    ['order', 'created_at', { ascending: false }],
    ['limit', 200],
  ])
}
/** 404 "nada exportado" sem cabeçalho de arquivo (nem truncamento, nem descarte). */
async function assertEmptyExportNoFileHeaders(response: Response, error: string, expectedLogs: string[]) {
  assert.equal(response.headers.get('x-export-truncated'), null, '404 não é arquivo')
  await assertEmptyExport(response, error, expectedLogs)
}

test('GET /api/lab/export [REL-FIX-051 AC3]: 201 laudos e o do período é o 201º → 404 com o texto de hoje e a frase do limite (singular)', async () => {
  const ctx = setupClinical({ tables: { pets: [exportPet()], laudos_pdf: [...recentLaudos(200), oldLaudo()] } })
  await assertEmptyExportNoFileHeaders(await doExport(PERIOD_2024), `${NOTHING_FOUND_PERIOD} ${SEARCH_NOTICE_P1}`, [])
  assertLaudosQueryIntact(ctx)
})

test('GET /api/lab/export [REL-FIX-051 AC4]: total 250 e período sem resultado → 404 com a frase do limite (plural, com período)', async () => {
  const ctx = setupClinical({ tables: { pets: [exportPet()], laudos_pdf: recentLaudos(200) }, tableCounts: { laudos_pdf: 250 } })
  await assertEmptyExportNoFileHeaders(await doExport(PERIOD_2024), `${NOTHING_FOUND_PERIOD} ${SEARCH_NOTICE_PN}`, [])
  assertLaudosQueryIntact(ctx)
})

test('GET /api/lab/export [REL-FIX-051 AC5]: total 250 sem período (ou com `from=` e `to=` vazios) → frase sem "no período pedido"', async () => {
  const tables = () => ({ pets: [exportPet()], laudos_pdf: Array.from({ length: 200 }, noValueLaudo) })
  setupClinical({ tables: tables(), tableCounts: { laudos_pdf: 250 } })
  await assertEmptyExportNoFileHeaders(await doExport(), `${NOTHING_FOUND} ${SEARCH_NOTICE_SN}`, [])

  resetRouteTestState()
  setupClinical({ tables: tables(), tableCounts: { laudos_pdf: 250 } })
  await assertEmptyExportNoFileHeaders(await doExport(`petId=${IDS.petA}&format=csv&from=&to=`), `${NOTHING_FOUND} ${SEARCH_NOTICE_SN}`, [])
})

test('GET /api/lab/export [REL-FIX-051 AC6]: junto do descarte → primeiro o texto de hoje do descarte, depois a frase do limite', async () => {
  const outside = laudoRow({ id: IDS.laudoA, clinicId: IDS.clinicA, creatinina: 3.3, dataColeta: '2025-08-01' })
  setupClinical({ tables: { pets: [exportPet()], laudos_pdf: [outside, malformedLaudo()] }, tableCounts: { laudos_pdf: 250 } })
  await assertEmptyExportNoFileHeaders(await doExport(`petId=${IDS.petA}&format=csv&from=2025-10-01`), `${MIXED_EMPTY_1} ${SEARCH_NOTICE_PN}`, [skippedLog(1)])

  resetRouteTestState()
  setupClinical({ tables: { pets: [exportPet()], laudos_pdf: [malformedLaudo()] }, tableCounts: { laudos_pdf: 250 } })
  await assertEmptyExportNoFileHeaders(await doExport(PERIOD_2024), `${SKIPPED_EMPTY_1} ${SEARCH_NOTICE_PN}`, [skippedLog(1)])

  resetRouteTestState()
  setupClinical({ tables: { pets: [exportPet()], laudos_pdf: [malformedLaudo()] }, tableCounts: { laudos_pdf: 250 } })
  await assertEmptyExportNoFileHeaders(await doExport(), `${SKIPPED_EMPTY_1} ${SEARCH_NOTICE_SN}`, [skippedLog(1)])
})

test('GET /api/lab/export [REL-FIX-051 AC7]: exatamente 200 laudos → o do período (200º) exporta; 404 sem a frase do limite', async () => {
  setupClinical({ tables: { pets: [exportPet()], laudos_pdf: [...recentLaudos(199), oldLaudo()] } })
  const found = await doExport(PERIOD_2024)
  assert.equal(found.status, 200)
  assert.equal(found.headers.get('x-export-truncated'), null)
  const csv = await found.text()
  assert.ok(csv.includes('2024-03-10,Bioquímica Renal,Creatinina,"2,1",mg/dL'), 'o laudo antigo (200º) é lido')
  assert.ok(!csv.includes('Atenção:'), 'nenhuma frase nova no arquivo')

  resetRouteTestState()
  setupClinical({ tables: { pets: [exportPet()], laudos_pdf: recentLaudos(200) } })
  await assertEmptyExportNoFileHeaders(await doExport(PERIOD_2024), NOTHING_FOUND_PERIOD, [])
})

test('GET /api/lab/export [REL-FIX-051 AC8]: 201 laudos e período só recente → 200 com o aviso de truncamento de hoje, sem a frase nova', async () => {
  setupClinical({ tables: { pets: [exportPet()], laudos_pdf: [...recentLaudos(200), oldLaudo()] } })
  const response = await doExport(`petId=${IDS.petA}&format=csv&from=2026-01-01&to=2026-12-31`)
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('x-export-truncated'), 'total=201; limit=200')
  const csv = await response.text()
  assert.equal(
    csv.split('\r\n').at(-1),
    '"AVISO: arquivo parcial. Exportados os 200 laudos mais recentes de 201; 1 laudos mais antigos ficaram fora deste arquivo."',
  )
  assert.ok(!csv.includes('Atenção:'), 'a frase do 404 não vai para o arquivo')
})

// LAB-FIX-012 (B-37, AC5 e AC6): caracterização da exportação para os formatos
// de `extracao_local` "não-lista" (fixture única com o teste da tabela). Fixa o
// comportamento de antes da correção da tabela: a rota não muda.
const naoListaRow = (extracaoLocal: unknown, opcoes: { unidades?: boolean } = {}) => ({
  ...laudoSintetico(IDS.laudoA, extracaoLocal, opcoes),
  pet_id: IDS.petA,
  clinic_id: IDS.clinicA,
})
const CSV_HEADER = 'Data Coleta,Categoria,Parâmetro,Valor,Unidade,Ref. Mín.,Ref. Máx.,Status,Espécie,Laboratório,Tipo Exame'

async function assertNaoListaExport(extracaoLocal: unknown, opcoes: { unidades?: boolean }, linha: string, rotulo: string) {
  resetRouteTestState()
  const ctx = setupClinical({ tables: { pets: [exportPet()], laudos_pdf: [naoListaRow(extracaoLocal, opcoes)] } })
  const response = await doExport()
  assert.equal(response.status, 200, rotulo)
  assert.equal(response.headers.get('x-export-skipped'), null, rotulo)
  assert.match(response.headers.get('content-disposition') ?? '', /^attachment; filename="resultados_Pet_Sintetico_\d{4}-\d{2}-\d{2}\.csv"$/, rotulo)
  const lines = (await response.text()).replace(/^﻿/, '').split('\r\n')
  assert.deepEqual(lines, [CSV_HEADER, linha], rotulo)
  assert.deepEqual(logs, [], `${rotulo}: sem linha de log`)
  assertNothingWritten(ctx)
}

test('GET /api/lab/export [LAB-FIX-012 AC5]: formatos não-lista de extracao_local exportam o valor como laudo sem evidência, sem aviso nem log', async () => {
  for (const [rotulo, extracaoLocal] of FORMATOS_NAO_LISTA) {
    await assertNaoListaExport(extracaoLocal, { unidades: true }, LINHA_CSV_COM_UNIDADES, `${rotulo} com unidades`)
    await assertNaoListaExport(extracaoLocal, {}, LINHA_CSV_SEM_UNIDADES, `${rotulo} sem unidades`)
  }
  // Controle: o mesmo laudo sem `extracao_local` exporta exatamente as mesmas linhas.
  await assertNaoListaExport(SEM_EXTRACAO_LOCAL, { unidades: true }, LINHA_CSV_COM_UNIDADES, 'sem extracao_local com unidades')
  await assertNaoListaExport(SEM_EXTRACAO_LOCAL, {}, LINHA_CSV_SEM_UNIDADES, 'sem extracao_local sem unidades')
})

test('GET /api/lab/export [LAB-FIX-012 AC5]: items em lista com item malformado continua descartado → 404 com o texto do descarte', async () => {
  setupClinical({ tables: { pets: [exportPet()], laudos_pdf: [naoListaRow({ items: [null, 'x', 1] }, { unidades: true })] } })
  const response = await doExport()
  assert.equal(response.status, 404)
  assert.equal(response.headers.get('x-export-skipped'), null, '404 não é arquivo')
  assert.deepEqual((await readJson(response)).body, { error: SKIPPED_EMPTY_1 })
  assert.deepEqual(logs, [skippedLog(1)])
  assertLogsClean(EXPORT_PII)
})

test('GET /api/lab/export (XLSX): devolve um ZIP OpenXML com a planilha', async () => {
  // O handler usa `require('adm-zip')`, que o bundler do Next resolve. No Node
  // puro um módulo ESM não tem `require`: o teste injeta um equivalente.
  const globals = globalThis as { require?: unknown }
  const previous = globals.require
  globals.require = createRequire(import.meta.url)
  try {
    setupClinical({ tables: exportTables() })
    const response = await doExport(`petId=${IDS.petA}&format=xlsx`)
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('content-type'), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    assert.match(response.headers.get('content-disposition') ?? '', /\.xlsx"$/)
    const bytes = new Uint8Array(await response.arrayBuffer())
    assert.deepEqual([...bytes.slice(0, 2)], [0x50, 0x4b], 'assinatura ZIP "PK"')
  } finally {
    if (previous === undefined) delete globals.require
    else globals.require = previous
  }
})

test('GET /api/lab/export: cota negada → 429 sem leitura; contador indisponível → leitura liberada com cabeçalho degradado', async () => {
  const limited = setupClinical({ tables: exportTables(), rateLimit: 'limited' })
  const limitedResponse = await doExport()
  assert.equal(limitedResponse.status, 429)
  assert.equal(limitedResponse.headers.get('retry-after'), '17')
  assert.equal(limited.user.fromCalls('pets').length, 0)

  // LAB-FIX-010 (TEST-LF3-02, AC6): descarte junto da cota degradada, os dois cabeçalhos no mesmo 200.
  setupClinical({ tables: { ...exportTables(), laudos_pdf: [...exportTables().laudos_pdf, malformedLaudo()] }, rateLimit: 'unavailable' })
  const degraded = await doExport()
  assert.equal(degraded.status, 200)
  assert.equal(degraded.headers.get('x-ratelimit-policy'), 'degraded-read-only')
  assert.equal(degraded.headers.get('x-export-skipped'), '1')
  assert.match(degraded.headers.get('content-disposition') ?? '', /_parcial\.csv"$/)
  assert.deepEqual(logs, [skippedLog(1)])
  assertLogsClean(EXPORT_PII)
})

test('GET /api/lab/export (XLSX) [LAB-FIX-010 AC7]: contador indisponível e descarte → os dois cabeçalhos no mesmo 200', async () => {
  await withGlobalRequire(async () => {
    setupClinical({ tables: { ...exportTables(), laudos_pdf: [...exportTables().laudos_pdf, malformedLaudo()] }, rateLimit: 'unavailable' })
    const degraded = await doExport(`petId=${IDS.petA}&format=xlsx`)
    assert.equal(degraded.status, 200)
    assert.equal(degraded.headers.get('x-ratelimit-policy'), 'degraded-read-only')
    assert.equal(degraded.headers.get('x-export-skipped'), '1')
    assert.match(degraded.headers.get('content-disposition') ?? '', /_parcial\.xlsx"$/)
    assert.deepEqual(logs, [skippedLog(1)])
    assertLogsClean(EXPORT_PII)
  })
})

test('GET /api/lab/export: falha do banco nos laudos → 500 sem detalhe interno', async () => {
  setupClinical({ tables: exportTables(), tableErrors: { laudos_pdf: sentinelError() } })
  const response = await doExport()
  assert.equal(response.status, 500)
  const text = await response.text()
  assert.deepEqual(JSON.parse(text), { error: 'Erro ao buscar dados.' })
  assertNoInternalDetail(text)
  assertLogsClean(['Pet Sintetico'])
})

const EXPORT_PET_LOOKUP_FAILED = {
  ok: false,
  error: 'Não foi possível consultar o paciente. Tente novamente em instantes.',
  code: 'LOOKUP_FAILED',
}

test('GET /api/lab/export [ACHADO-1, REL-FIX-011]: falha do banco ao ler o pet → 503 LOOKUP_FAILED sem consultar laudos; log só com o código', async () => {
  // Antes da REL-FIX-011 o `error` da consulta de `pets` era descartado e a
  // falha virava 404 "Pet não encontrado", sem log (REL-002).
  const ctx = setupClinical({ tables: exportTables(), tableErrors: { pets: sentinelError() } })
  const response = await doExport()
  assert.equal(response.status, 503)
  // TEST-RF11-01 (gate do @qa): o 503 novo sai com no-store e sem Retry-After (D4).
  assert.equal(response.headers.get('cache-control'), 'private, no-store, no-cache, max-age=0, must-revalidate')
  assert.equal(response.headers.get('retry-after'), null)
  assert.equal(response.headers.get('content-disposition'), null)
  const text = await response.text()
  assert.deepEqual(JSON.parse(text), EXPORT_PET_LOOKUP_FAILED)
  assertNoInternalDetail(text)
  assert.equal(ctx.user.fromCalls('laudos_pdf').length, 0)
  assertLogsClean(['Pet Sintetico', 'Tutor Sintetico', IDS.petA, IDS.tutorA, IDS.laudoA])
  assert.deepEqual(logs, [
    `error ${JSON.stringify(['[Export] pet_lookup_failed', { code: 'XX000' }])}`,
  ], 'exatamente uma linha de log, só com o código')
})

test('GET /api/lab/export [REL-FIX-011 AC5b]: falha do pet sem código (rede) → mesmo 503; log com code UNKNOWN', async () => {
  const ctx = setupClinical({ tables: exportTables(), tableErrors: { pets: sentinelError('') } })
  const response = await doExport()
  assert.equal(response.status, 503)
  const text = await response.text()
  assert.deepEqual(JSON.parse(text), EXPORT_PET_LOOKUP_FAILED)
  assertNoInternalDetail(text)
  assert.equal(ctx.user.fromCalls('laudos_pdf').length, 0)
  assertLogsClean(['Pet Sintetico', IDS.petA])
  assert.deepEqual(logs, [
    `error ${JSON.stringify(['[Export] pet_lookup_failed', { code: 'UNKNOWN' }])}`,
  ], 'código vazio vira UNKNOWN')
})

// ===========================================================================
// POST /api/lab/pacientes/[petId]/exames-manuais (clínica: mutação)
// ===========================================================================

const manualPet = (clinicId: string = IDS.clinicA) => ({
  id: IDS.petA,
  tutor_id: IDS.tutorA,
  nome: 'Pet Sintetico',
  especie: 'canino',
  raca: null,
  idade_anos: 7,
  idade_meses: 1,
  peso_atual: 12.5,
  clinic_id: clinicId,
})
const manualTables = () => ({
  pets: [manualPet()],
  tutores: [{ id: IDS.tutorA, clinic_id: IDS.clinicA, nome: 'Tutor Sintetico' }],
})
const manualBody = {
  idempotencyKey: IDS.idempotencyKey.toUpperCase(),
  items: [{
    key: 'creatinina', value: 2.1, valueText: '2,1', unit: 'mg/dL',
    referenceMin: null, referenceMax: null, referenceText: null, page: 0,
  }],
  collectionDate: '2025-11-30',
  laboratory: 'Lab Sintetico',
}
const createdRpc = () => ({ data: [{ laudo_id: IDS.laudoA, disposition: 'created' }], error: null })
const setupManual = (input: ClinicalSetupInput = {}) => setupClinical({ tables: manualTables(), serviceRpc: createdRpc, ...input })
const postManual = (body: unknown = manualBody, options: Parameters<typeof jsonRequest>[3] = {}, petId: string = IDS.petA) =>
  manualExamRoute.POST(jsonRequest(`/api/lab/pacientes/${petId}/exames-manuais`, 'POST', body, options), petIdParams(petId))

test('POST exames-manuais: sem sessão → 401; sem membership → 403 CLINIC_REQUIRED; cookie de outra clínica → 403', async () => {
  const cases: Array<[ClinicalSetupInput, number, string]> = [
    [{ userId: null }, 401, 'UNAUTHENTICATED'],
    [{ memberships: [] }, 403, 'CLINIC_REQUIRED'],
    [{ memberships: [{ clinic_id: IDS.clinicA, role: 'recepcao' }] }, 403, 'CLINIC_REQUIRED'],
    [{ cookieClinicId: IDS.clinicB }, 403, 'CLINIC_REQUIRED'],
    [{ cookieClinicId: 'cookie-malformado' }, 403, 'CLINIC_REQUIRED'],
  ]
  for (const [input, status, code] of cases) {
    const ctx = setupManual(input)
    const response = await postManual()
    assert.equal(response.status, status, JSON.stringify(input))
    assert.equal((await readJson(response)).body.code, code)
    assert.deepEqual(ctx.rateLimitCalls(), [])
    assertNothingWritten(ctx, JSON.stringify(input))
  }
})

// LAB-FIX-013 (B-38), AC5: o formulário diz "Nada foi salvo nesta tentativa" para
// AUTHORIZATION_UNAVAILABLE; aqui a rota prova que esse código sai antes da cota,
// da leitura do paciente e de qualquer gravação, nas três origens da falha.
test('POST exames-manuais: autorização indisponível (profiles, clinic_memberships, clinics) → 503 sem cota, sem leitura e sem gravação', async () => {
  for (const table of ['profiles', 'clinic_memberships', 'clinics']) {
    resetRouteTestState()
    const ctx = setupManual({ tableErrors: { [table]: sentinelError() } })
    const response = await postManual()
    assert.equal(response.status, 503, table)
    const text = await response.text()
    assert.equal(JSON.parse(text).code, 'AUTHORIZATION_UNAVAILABLE', table)
    assertNoInternalDetail(text, table)
    assert.deepEqual(ctx.rateLimitCalls(), [], `${table}: contador de cota chamado`)
    assert.equal(ctx.user.fromCalls('pets').length, 0, `${table}: paciente lido`)
    assert.equal(ctx.user.fromCalls('tutores').length, 0, `${table}: tutor lido`)
    assertNothingWritten(ctx, table)
    assert.ok(hasEvent('authorization_unavailable', 'AUTHORIZATION_UNAVAILABLE'), `${table}: evento ausente`)
  }
})

test('POST exames-manuais: paciente de outra clínica → 404 PET_NOT_FOUND sem RPC', async () => {
  const ctx = setupManual({
    userId: IDS.userB,
    memberships: [{ clinic_id: IDS.clinicB, role: 'vet' }],
  })
  const response = await postManual()
  assert.equal(response.status, 404)
  assert.equal((await readJson(response)).body.code, 'PET_NOT_FOUND')
  assert.deepEqual(ctx.user.fromCalls('pets')[0].filters, [['eq', 'id', IDS.petA], ['eq', 'clinic_id', IDS.clinicB]])
  assertNothingWritten(ctx)
})

test('POST exames-manuais: origem cruzada → 403 CSRF_REJECTED sem cota', async () => {
  const ctx = setupManual()
  const response = await postManual(manualBody, { origin: EVIL_ORIGIN })
  assert.equal(response.status, 403)
  assert.equal((await readJson(response)).body.code, 'CSRF_REJECTED')
  assert.deepEqual(ctx.rateLimitCalls(), [])
  assertNothingWritten(ctx)
})

test('POST exames-manuais: entrada inválida → 400 sem leitura do paciente nem RPC', async () => {
  const notUuid = setupManual()
  const badPet = await postManual(manualBody, {}, 'nao-uuid')
  assert.equal(badPet.status, 400)
  assert.equal(notUuid.user.calls.length, 0)

  const cases: Array<[string, unknown]> = [
    ['clinic_id no corpo', { ...manualBody, clinic_id: IDS.clinicB }],
    ['sem chave de idempotência', { ...manualBody, idempotencyKey: undefined }],
    ['chave não UUID', { ...manualBody, idempotencyKey: 'abc' }],
    ['sem itens', { ...manualBody, items: [] }],
    ['página de PDF', { ...manualBody, items: [{ ...manualBody.items[0], page: 1 }] }],
    ['data futura', { ...manualBody, collectionDate: '2999-01-01' }],
    ['texto e número divergem', { ...manualBody, items: [{ ...manualBody.items[0], value: 21 }] }],
  ]
  for (const [label, body] of cases) {
    const ctx = setupManual()
    const response = await postManual(body)
    assert.equal(response.status, 400, label)
    assert.equal((await readJson(response)).body.code, 'VALIDATION', label)
    assert.equal(ctx.user.fromCalls('pets').length, 0, label)
    assertNothingWritten(ctx, label)
  }
})

test('POST exames-manuais: caminho feliz chama create_manual_lab_exam com clínica/ator da sessão (201; reenvio 200)', async () => {
  const ctx = setupManual()
  const response = await postManual()
  assert.equal(response.status, 201)
  const { body } = await readJson(response)
  assert.equal(body.ok, true)
  assert.equal(body.id, IDS.laudoA)
  assert.equal(body.disposition, 'created')
  assert.deepEqual(ctx.rateLimitCalls(), [{ p_scope: 'laudo_local_extraction' }])
  assert.deepEqual(ctx.user.fromCalls('tutores')[0].filters, [['eq', 'id', IDS.tutorA], ['eq', 'clinic_id', IDS.clinicA]])
  const [call] = ctx.service.rpcCalls()
  assert.equal(ctx.service.rpcCalls().length, 1)
  assert.equal(call.name, 'create_manual_lab_exam')
  const args = call.args as Record<string, unknown>
  assert.deepEqual(Object.keys(args).sort(), ['p_actor_user_id', 'p_clinic_id', 'p_idempotency_key', 'p_laboratory', 'p_pet_id', 'p_result'])
  assert.equal(args.p_clinic_id, IDS.clinicA)
  assert.equal(args.p_actor_user_id, IDS.userA)
  assert.equal(args.p_pet_id, IDS.petA)
  assert.equal(args.p_idempotency_key, IDS.idempotencyKey, 'chave normalizada em minúsculas')
  assert.equal(args.p_laboratory, 'Lab Sintetico')
  const result = args.p_result as { paciente: Record<string, unknown>; bioquimica: Record<string, unknown> }
  assert.deepEqual(result.paciente, {
    nome: 'Pet Sintetico', especie: 'canino', raca: '', idade: '7 anos e 1 mês', peso_kg: 12.5, tutor: 'Tutor Sintetico',
  })
  assert.equal(result.bioquimica.creatinina, 2.1)

  setupManual({ serviceRpc: () => ({ data: [{ laudo_id: IDS.laudoA, disposition: 'replayed' }], error: null }) })
  const replay = await postManual()
  assert.equal(replay.status, 200)
  assert.equal((await readJson(replay)).body.disposition, 'replayed')
})

test('POST exames-manuais: falhas do banco → 503 LOOKUP_FAILED / mapeamento da RPC, sem detalhe interno', async () => {
  const lookup = setupManual({ tableErrors: { pets: sentinelError() } })
  const lookupFailure = await postManual()
  assert.equal(lookupFailure.status, 503)
  const lookupText = await lookupFailure.text()
  assert.equal(JSON.parse(lookupText).code, 'LOOKUP_FAILED')
  assertNoInternalDetail(lookupText)
  assertNothingWritten(lookup)

  const cases: Array<{ error: ReturnType<typeof sentinelError> | null; data?: unknown; status: number; code: string }> = [
    { error: sentinelError(), status: 503, code: 'SAVE_FAILED' },
    { error: null, data: [], status: 503, code: 'SAVE_FAILED' },
    { error: { ...sentinelError('P0001'), message: 'idempotency_conflict' }, status: 409, code: 'IDEMPOTENCY_CONFLICT' },
    { error: { ...sentinelError('P0002'), message: 'pet_not_found' }, status: 404, code: 'PET_NOT_FOUND' },
    { error: { ...sentinelError('22023'), message: 'invalid_result' }, status: 400, code: 'VALIDATION' },
    { error: { ...sentinelError('54000'), message: 'result_too_large' }, status: 413, code: 'PAYLOAD_TOO_LARGE' },
  ]
  for (const item of cases) {
    resetRouteTestState()
    setupManual({ serviceRpc: () => ({ data: item.data ?? null, error: item.error }) })
    const response = await postManual()
    const label = String(item.error?.message)
    assert.equal(response.status, item.status, label)
    const text = await response.text()
    assert.equal(JSON.parse(text).code, item.code, label)
    assertNoInternalDetail(text, label)
    assertLogsClean(['Pet Sintetico', 'Tutor Sintetico'])
  }
})

// LAB-FIX-013 (B-38), gate TEST-LF13-01: AUTHORIZATION_UNAVAILABLE e
// RATE_LIMIT_UNAVAILABLE fazem o formulário dizer "Nada foi salvo nesta
// tentativa". Uma exceção dentro do `try` pode vir durante ou depois da RPC de
// gravação (o exame pode ter sido gravado), então o `catch` tem de responder
// 500 INTERNAL, que o formulário trata como dúvida, e nunca um dos dois códigos.
const NADA_SALVO_CODES = /AUTHORIZATION_UNAVAILABLE|RATE_LIMIT_UNAVAILABLE/

test('POST exames-manuais [LAB-FIX-013, TEST-LF13-01]: exceção na RPC de gravação ou depois dela → 500 INTERNAL, nunca código de "nada salvo"', async () => {
  const cases: Array<[string, () => { data: unknown; error: null }]> = [
    ['RPC lança', () => { throw new Error(`${SENTINEL} rpc boom`) }],
    // A RPC respondeu (o exame pode estar gravado) e a leitura da linha lança.
    ['leitura da resposta da RPC lança', () => ({
      data: { get 0() { throw new Error(`${SENTINEL} rows boom`) } },
      error: null,
    })],
  ]
  for (const [label, serviceRpc] of cases) {
    resetRouteTestState()
    const ctx = setupManual({ serviceRpc })
    const response = await postManual()
    assert.equal(response.status, 500, label)
    const text = await response.text()
    assert.deepEqual(JSON.parse(text), { ok: false, error: 'Erro interno inesperado', code: 'INTERNAL' }, label)
    assert.doesNotMatch(text, NADA_SALVO_CODES, `${label}: código de "nada salvo" depois da gravação`)
    assertNoInternalDetail(text, label)
    assert.equal(ctx.service.rpcCalls().length, 1, `${label}: a exceção veio da gravação`)
    assertLogsClean(['Pet Sintetico', 'Tutor Sintetico'])
    assert.deepEqual(logs, [
      `error ${JSON.stringify(['[POST /api/lab/pacientes/:petId/exames-manuais] unexpected', { name: 'Error' }])}`,
    ], `${label}: log só com o nome do erro`)
  }
})

test('POST exames-manuais [LAB-FIX-013, TEST-LF13-01]: nenhum erro da RPC de gravação (mapLabSubmissionError) responde código de "nada salvo"', async () => {
  const messages = [
    'idempotency_conflict', 'laudo_not_found', 'pet_not_found', 'invalid_laudo_state', 'path_mismatch',
    'result_too_large', 'invalid_result', 'invalid_request', ' idempotency_conflict ', '',
    // Mensagem do banco igual a um dos códigos: não pode ser repassada como código.
    'AUTHORIZATION_UNAVAILABLE', 'RATE_LIMIT_UNAVAILABLE', `${SENTINEL} relation "public.laudos_pdf" violates`,
  ]
  const outcomes: Array<[string, () => { data: unknown; error: ReturnType<typeof sentinelError> | null }]> = [
    ...messages.map((message): [string, () => { data: unknown; error: ReturnType<typeof sentinelError> }] =>
      [`mensagem ${JSON.stringify(message)}`, () => ({ data: null, error: { ...sentinelError('P0001'), message } })]),
    ['sem erro e sem linha', () => ({ data: [], error: null })],
    ['sem erro e data nulo', () => ({ data: null, error: null })],
  ]
  for (const [label, serviceRpc] of outcomes) {
    resetRouteTestState()
    const ctx = setupManual({ serviceRpc })
    const response = await postManual()
    const text = await response.text()
    assert.equal(JSON.parse(text).ok, false, label)
    assert.doesNotMatch(text, NADA_SALVO_CODES, `${label}: código de "nada salvo" depois da gravação`)
    assertNoInternalDetail(text, label)
    assert.equal(ctx.service.rpcCalls().length, 1, `${label}: a resposta veio depois da gravação`)
  }
})

test('POST exames-manuais [ACHADO-2, LAB-FIX-003 AC10]: falha ao ler o tutor → 503 LOOKUP_FAILED antes de gravar; log só com o código', async () => {
  // Antes da LAB-FIX-003 o `error` da consulta de `tutores` era descartado e o
  // exame era gravado como concluído com `tutor: ''`, sem log (REQ-002).
  const ctx = setupManual({ tableErrors: { tutores: sentinelError() } })
  const response = await postManual()
  assert.equal(response.status, 503)
  const text = await response.text()
  assert.deepEqual(JSON.parse(text), {
    ok: false,
    error: 'Não foi possível consultar o cadastro do tutor. Nada foi salvo nesta tentativa: tente salvar de novo.',
    code: 'LOOKUP_FAILED',
  })
  assertNoInternalDetail(text)
  assertNothingWritten(ctx)
  assertLogsClean(['Pet Sintetico', 'Tutor Sintetico', IDS.petA, IDS.tutorA])
  assert.deepEqual(logs, [
    `error ${JSON.stringify(['[POST /api/lab/pacientes/:petId/exames-manuais] tutor lookup failed', { code: 'XX000' }])}`,
  ], 'exatamente uma linha de log, só com o código')
})

test('POST exames-manuais: cota negada → 429; contador indisponível → 503; nada lido nem escrito', async () => {
  for (const [state, status, code] of [['limited', 429, 'RATE_LIMITED'], ['unavailable', 503, 'RATE_LIMIT_UNAVAILABLE']] as const) {
    const ctx = setupManual({ rateLimit: state })
    const response = await postManual()
    assert.equal(response.status, status)
    assert.equal((await readJson(response)).body.code, code)
    if (state === 'limited') assert.equal(response.headers.get('retry-after'), '17')
    assert.equal(ctx.user.fromCalls('pets').length, 0)
    assertNothingWritten(ctx)
  }
})

// LAB-FIX-008, AC4: texto de idade gravado em `p_result.paciente`, com a regra da tela
// (`formatIdadePaciente`) e '' quando não há idade. (c) é guarda de contrato: já dava ''.
const IDADE_GRAVADA_MANUAL: Array<[string, number | null, number | null, string]> = [
  ['(a) filhote', 0, 4, '4 meses'],
  ['(b) "1 ano"', 1, 0, '1 ano'],
  ['(c) idade ausente', null, null, ''],
]
for (const [label, idadeAnos, idadeMeses, idade] of IDADE_GRAVADA_MANUAL) {
  test(`POST exames-manuais [LAB-FIX-008 AC4] ${label}: (${idadeAnos}, ${idadeMeses}) grava idade '${idade}'`, async () => {
    const ctx = setupManual({
      tables: { ...manualTables(), pets: [{ ...manualPet(), idade_anos: idadeAnos, idade_meses: idadeMeses }] },
    })
    const response = await postManual()
    assert.equal(response.status, 201)
    const [call] = ctx.service.rpcCalls()
    assert.equal(ctx.service.rpcCalls().length, 1)
    assert.equal(call.name, 'create_manual_lab_exam')
    const result = (call.args as Record<string, unknown>).p_result as { paciente: Record<string, unknown> }
    assert.deepEqual(result.paciente, {
      nome: 'Pet Sintetico', especie: 'canino', raca: '', idade, peso_kg: 12.5, tutor: 'Tutor Sintetico',
    })
  })
}

// ---------------------------------------------------------------------------
// REL-FIX-053 (B-100): o `code` do erro do banco só vai ao log com forma de
// código (`safeLogCode`). Um teste por ponto (P14 a P18), com os 11 casos de
// `support/db-error-code-log.ts`; status e corpo são os de hoje, medidos antes
// da troca (AC5); o log é conferido pelos argumentos crus do `console.error`.
// ---------------------------------------------------------------------------

const LAB_DB_CODE_POINTS: Array<[string, DbErrorCodePoint, (code: unknown) => Promise<Response>]> = [
  ['P14', { label: '[POST /api/lab/pacientes/:petId/exames-manuais] pet lookup failed', status: 503, body: {
    ok: false, error: 'Não foi possível verificar o paciente', code: 'LOOKUP_FAILED',
  } }, (code) => {
    setupManual({ tableErrors: { pets: withDbErrorCode(sentinelError(), code) } })
    return postManual()
  }],
  ['P15', { label: '[POST /api/lab/pacientes/:petId/exames-manuais] tutor lookup failed', status: 503, body: {
    ok: false,
    error: 'Não foi possível consultar o cadastro do tutor. Nada foi salvo nesta tentativa: tente salvar de novo.',
    code: 'LOOKUP_FAILED',
  } }, (code) => {
    setupManual({ tableErrors: { tutores: withDbErrorCode(sentinelError(), code) } })
    return postManual()
  }],
  ['P16', { label: '[POST /api/lab/pacientes/:petId/exames-manuais] save failed', status: 503, body: {
    ok: false, error: 'Não foi possível salvar o exame agora.', code: 'SAVE_FAILED',
  } }, (code) => {
    setupManual({ serviceRpc: () => ({ data: null, error: withDbErrorCode(sentinelError(), code) }) })
    return postManual()
  }],
  ['P17', { label: '[Export] pet_lookup_failed', status: 503, body: {
    ok: false, error: 'Não foi possível consultar o paciente. Tente novamente em instantes.', code: 'LOOKUP_FAILED',
  } }, (code) => {
    setupClinical({ tables: exportTables(), tableErrors: { pets: withDbErrorCode(sentinelError(), code) } })
    return doExport()
  }],
  ['P18', { label: '[Export] query_error', status: 500, body: { error: 'Erro ao buscar dados.' } }, (code) => {
    setupClinical({ tables: exportTables(), tableErrors: { laudos_pdf: withDbErrorCode(sentinelError(), code) } })
    return doExport()
  }],
]

for (const [id, point, run] of LAB_DB_CODE_POINTS) {
  test(`REL-FIX-053 ${id}: ${point.label} → log só com código de forma válida; status e corpo de hoje (AC2 a AC5)`, async () => {
    await assertDbErrorCodePoint(point, run)
  })
}
