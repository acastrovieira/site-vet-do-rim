import assert from 'node:assert/strict'
import { register } from 'node:module'
import { afterEach, beforeEach, test } from 'node:test'
import {
  assertLogsClean,
  assertNoInternalDetail,
  assertNothingWritten,
  EVIL_ORIGIN,
  getRequest,
  hasEvent,
  idParams,
  IDS,
  jsonRequest,
  logs,
  readJson,
  resetRouteTestState,
  restoreRouteTestState,
  SENTINEL,
  sentinelError,
  setupClinical,
  type ClinicalSetupInput,
} from './support/route-test-harness.ts'
import {
  assertDbErrorCodePoint,
  withDbErrorCode,
  type DbErrorCodePoint,
} from './support/db-error-code-log.ts'

/**
 * ITER-004, AC5: handlers REAIS das 6 rotas de `laudos/`: `reserve`,
 * `[id]/abandon`, `[id]/results-local`, `[id]/review`, `[id]/review/reject`
 * (classe "Clínica: mutação") e `[id]/status` ("Clínica: leitura").
 * Testes marcados `[ACHADO-n]` fixam um comportamento atual que o @dev
 * considera suspeito (ver relatório da Onda 2); as rotas NÃO foram alteradas.
 */

register('./support/route-module-hooks.mjs', import.meta.url)

const reserveRoute = await import('../../src/app/api/laudos/reserve/route.ts')
const abandonRoute = await import('../../src/app/api/laudos/[id]/abandon/route.ts')
const resultsLocalRoute = await import('../../src/app/api/laudos/[id]/results-local/route.ts')
const reviewRoute = await import('../../src/app/api/laudos/[id]/review/route.ts')
const rejectRoute = await import('../../src/app/api/laudos/[id]/review/reject/route.ts')
const statusRoute = await import('../../src/app/api/laudos/[id]/status/route.ts')

beforeEach(resetRouteTestState)
afterEach(restoreRouteTestState)

type RequestOptions = Parameters<typeof jsonRequest>[3]
type RpcError = ReturnType<typeof sentinelError>
const canonicalPath = (clinicId: string = IDS.clinicA, laudoId: string = IDS.laudoA) =>
  `clinics/${clinicId}/laudos/${laudoId}/original.pdf`

/** Negações comuns de toda mutação clínica: 401, 403 sem membership/recepção/cookie de outra clínica, CSRF. */
async function assertClinicalMutationGuards(
  label: string,
  call: (options?: RequestOptions) => Promise<Response>,
  baseInput: ClinicalSetupInput,
) {
  const cases: Array<[ClinicalSetupInput, number, string]> = [
    [{ userId: null }, 401, 'UNAUTHENTICATED'],
    [{ memberships: [] }, 403, 'CLINIC_REQUIRED'],
    [{ memberships: [{ clinic_id: IDS.clinicA, role: 'recepcao' }] }, 403, 'CLINIC_REQUIRED'],
    [{ cookieClinicId: IDS.clinicB }, 403, 'CLINIC_REQUIRED'],
    [{ profileRole: 'tutor' }, 403, 'FORBIDDEN'],
  ]
  for (const [input, status, code] of cases) {
    resetRouteTestState()
    const ctx = setupClinical({ ...baseInput, ...input })
    const response = await call()
    const tag = `${label} ${JSON.stringify(input)}`
    assert.equal(response.status, status, tag)
    assert.equal((await readJson(response)).body.code, code, tag)
    assert.deepEqual(ctx.rateLimitCalls(), [], `${tag}: cota consumida`)
    assertNothingWritten(ctx, tag)
  }
  for (const options of [{ origin: EVIL_ORIGIN }, { secFetchSite: 'cross-site' }]) {
    resetRouteTestState()
    const ctx = setupClinical(baseInput)
    const response = await call(options)
    assert.equal(response.status, 403, `${label} CSRF`)
    assert.equal((await readJson(response)).body.code, 'CSRF_REJECTED')
    assert.deepEqual(ctx.rateLimitCalls(), [])
    assertNothingWritten(ctx, `${label} CSRF`)
  }
}

/** Cota negada (429) e contador indisponível (503): nada lido além da autorização, nada escrito. */
async function assertRateLimitDenials(
  call: () => Promise<Response>,
  baseInput: ClinicalSetupInput,
  scope: string,
  readTable?: string,
) {
  for (const [state, status, code] of [['limited', 429, 'RATE_LIMITED'], ['unavailable', 503, 'RATE_LIMIT_UNAVAILABLE']] as const) {
    resetRouteTestState()
    const ctx = setupClinical({ ...baseInput, rateLimit: state })
    const response = await call()
    assert.equal(response.status, status, state)
    const text = await response.text()
    assert.equal(JSON.parse(text).code, code)
    assertNoInternalDetail(text, state)
    if (state === 'limited') assert.equal(response.headers.get('retry-after'), '17')
    assert.deepEqual(ctx.rateLimitCalls(), [{ p_scope: scope }])
    if (readTable) assert.equal(ctx.user.fromCalls(readTable).length, 0, `${state}: ${readTable} lido`)
    assertNothingWritten(ctx, state)
  }
}

// ===========================================================================
// POST /api/laudos/reserve (RPC do próprio usuário; o banco resolve a clínica)
// ===========================================================================

const reservation = () => ({
  data: [{ laudo_id: IDS.laudoA, storage_path: canonicalPath(), storage_bucket: 'laudos' }],
  error: null,
})
const reserveInput: ClinicalSetupInput = { userRpc: reservation }
const reserve = (body: unknown = { pet_id: IDS.petA }, options: RequestOptions = {}) =>
  reserveRoute.POST(jsonRequest('/api/laudos/reserve', 'POST', body, options))

test('POST /api/laudos/reserve: sessão, clínica, cookie de outra clínica e CSRF negam sem cota nem RPC', async () => {
  await assertClinicalMutationGuards('reserve', (options) => reserve(undefined, options), reserveInput)
})

test('POST /api/laudos/reserve: corpo inválido (inclusive clinic_id do cliente) → 400/415 sem RPC', async () => {
  const cases: Array<[string, unknown, RequestOptions, number]> = [
    ['clinic_id no corpo', { pet_id: IDS.petA, clinic_id: IDS.clinicB }, {}, 400],
    ['storage_path no corpo', { pet_id: IDS.petA, storage_path: canonicalPath(IDS.clinicB) }, {}, 400],
    ['pet_id não UUID', { pet_id: 'abc' }, {}, 400],
    ['sem pet_id', {}, {}, 400],
    ['JSON malformado', undefined, { rawBody: '{' }, 400],
    ['content-type errado', undefined, { rawBody: 'pet_id=x', contentType: 'text/plain' }, 415],
  ]
  for (const [label, body, options, status] of cases) {
    const ctx = setupClinical(reserveInput)
    const response = await reserve(body, options)
    assert.equal(response.status, status, label)
    assertNothingWritten(ctx, label)
  }
})

test('POST /api/laudos/reserve: caminho feliz → 201 com o path reservado pelo banco; a RPC recebe só o pet_id', async () => {
  const ctx = setupClinical(reserveInput)
  const response = await reserve()
  assert.equal(response.status, 201)
  assert.deepEqual((await readJson(response)).body, {
    ok: true,
    laudoId: IDS.laudoA,
    storagePath: canonicalPath(),
    bucket: 'laudos',
  })
  assert.deepEqual(ctx.rateLimitCalls(), [{ p_scope: 'laudo_reserve' }])
  assert.deepEqual(ctx.userWriteRpcCalls(), [{ name: 'reserve_laudo_upload', args: { p_pet_id: IDS.petA } }])
  assert.equal(ctx.serviceClientsCreated(), 0, 'reserva nunca usa service role')
})

test('POST /api/laudos/reserve: erros da RPC (outra clínica = pet_not_found) viram o HTTP do contrato, sem detalhe', async () => {
  const cases: Array<{ error: RpcError | null; data?: unknown; status: number; code: string }> = [
    { error: { ...sentinelError('P0002'), message: 'pet_not_found' }, status: 404, code: 'NOT_FOUND' },
    { error: { ...sentinelError('P0001'), message: 'tenant_not_ready' }, status: 409, code: 'TENANT_NOT_READY' },
    { error: { ...sentinelError('P0001'), message: 'reservation_limit_exceeded' }, status: 429, code: 'RESERVATION_LIMIT' },
    { error: { ...sentinelError('22023'), message: 'invalid_request' }, status: 400, code: 'VALIDATION' },
    { error: sentinelError(), status: 500, code: 'DATABASE' },
    { error: null, data: [], status: 500, code: 'DATABASE' },
  ]
  for (const item of cases) {
    resetRouteTestState()
    setupClinical({ userRpc: () => ({ data: item.data ?? null, error: item.error }) })
    const response = await reserve()
    const label = String(item.error?.message)
    assert.equal(response.status, item.status, label)
    const text = await response.text()
    assert.equal(JSON.parse(text).code, item.code, label)
    assertNoInternalDetail(text, label)
    assertLogsClean()
  }
})

test('POST /api/laudos/reserve: cota negada → 429; contador indisponível → 503; sem RPC de reserva', async () => {
  await assertRateLimitDenials(() => reserve(), reserveInput, 'laudo_reserve')
})

// ===========================================================================
// POST /api/laudos/[id]/abandon (RPC do usuário + remoção no storage com service role)
// ===========================================================================

const abandoned = (storagePath: string | null = canonicalPath(), bucket: string | null = 'laudos') => () => ({
  data: [{ disposition: 'abandoned', storage_path: storagePath, storage_bucket: bucket }],
  error: null,
})
const removedOne = () => ({ data: [{ name: 'original.pdf' }], error: null })
const abandonInput: ClinicalSetupInput = { userRpc: abandoned(), serviceStorage: removedOne }
const abandon = (options: RequestOptions = {}, id: string = IDS.laudoA) =>
  abandonRoute.POST(jsonRequest(`/api/laudos/${id}/abandon`, 'POST', undefined, options), idParams(id))

test('POST /api/laudos/[id]/abandon: sessão, clínica, cookie de outra clínica e CSRF negam sem cota nem escrita', async () => {
  await assertClinicalMutationGuards('abandon', (options) => abandon(options), abandonInput)
})

test('POST /api/laudos/[id]/abandon: id inválido → 400 antes de qualquer consulta', async () => {
  const ctx = setupClinical(abandonInput)
  const response = await abandon({}, 'nao-uuid')
  assert.equal(response.status, 400)
  assert.equal(ctx.user.calls.length, 0)
})

test('POST /api/laudos/[id]/abandon: caminho feliz marca abandono e remove SÓ o path canônico da clínica da sessão', async () => {
  const ctx = setupClinical(abandonInput)
  const response = await abandon()
  assert.equal(response.status, 200)
  assert.deepEqual((await readJson(response)).body, { ok: true, disposition: 'abandoned', storageCleanup: 'removed' })
  assert.deepEqual(ctx.rateLimitCalls(), [{ p_scope: 'laudo_abandon' }])
  assert.deepEqual(ctx.userWriteRpcCalls(), [{ name: 'abandon_laudo_upload', args: { p_laudo_id: IDS.laudoA } }])
  assert.deepEqual(ctx.service.storageCalls(), [{ bucket: 'laudos', method: 'remove', args: [[canonicalPath()]] }])
})

test('POST /api/laudos/[id]/abandon: path de outra clínica ou bucket estranho → não remove nada e registra o desvio', async () => {
  for (const [label, path, bucket] of [
    ['path da clínica B', canonicalPath(IDS.clinicB), 'laudos'],
    ['path de outro laudo', canonicalPath(IDS.clinicA, IDS.laudoB), 'laudos'],
    ['bucket estranho', canonicalPath(), 'publico'],
  ] as const) {
    resetRouteTestState()
    const ctx = setupClinical({ ...abandonInput, userRpc: abandoned(path, bucket) })
    const response = await abandon()
    assert.equal(response.status, 200, label)
    const text = await response.text()
    assert.deepEqual(JSON.parse(text), { ok: true, disposition: 'abandoned', storageCleanup: 'unconfirmed' }, label)
    assert.ok(!text.includes(IDS.clinicB), `${label}: path vazou`)
    assert.equal(ctx.serviceClientsCreated(), 0, `${label}: service role criado`)
    assert.deepEqual(ctx.service.storageCalls(), [], label)
    assert.ok(hasEvent('extraction_storage_mismatch', 'PATH_MISMATCH'), label)
    assertLogsClean([canonicalPath(IDS.clinicB)])
  }
})

test('POST /api/laudos/[id]/abandon: sem path → skipped; objeto ausente → not_found; falha do storage → unconfirmed sem detalhe', async () => {
  const skipped = setupClinical({ ...abandonInput, userRpc: abandoned(null) })
  const skippedResponse = await abandon()
  assert.equal((await readJson(skippedResponse)).body.storageCleanup, 'skipped')
  assert.equal(skipped.serviceClientsCreated(), 0)

  setupClinical({ ...abandonInput, serviceStorage: () => ({ data: [], error: null }) })
  assert.equal((await readJson(await abandon())).body.storageCleanup, 'not_found')

  setupClinical({ ...abandonInput, serviceStorage: () => ({ data: null, error: { name: 'StorageApiError', message: 'SENTINELA_INTERNA_db' } }) })
  const failed = await abandon()
  assert.equal(failed.status, 200)
  const failedText = await failed.text()
  assert.equal(JSON.parse(failedText).storageCleanup, 'unconfirmed')
  assertNoInternalDetail(failedText)

  setupClinical({ ...abandonInput, serviceStorage: () => { throw new Error('SENTINELA_INTERNA_db boom') } })
  const thrown = await abandon()
  assert.equal(thrown.status, 200)
  const thrownText = await thrown.text()
  assert.equal(JSON.parse(thrownText).storageCleanup, 'unconfirmed')
  assertNoInternalDetail(thrownText)
})

test('POST /api/laudos/[id]/abandon: erros da RPC viram o HTTP do contrato, sem remoção nem detalhe', async () => {
  const cases: Array<{ error: RpcError | null; data?: unknown; status: number; code: string }> = [
    { error: { ...sentinelError('P0002'), message: 'laudo_not_found' }, status: 404, code: 'NOT_FOUND' },
    { error: { ...sentinelError('P0001'), message: 'invalid_laudo_state' }, status: 409, code: 'STATE_CONFLICT' },
    { error: { ...sentinelError('P0001'), message: 'tenant_not_ready' }, status: 409, code: 'TENANT_NOT_READY' },
    { error: sentinelError(), status: 500, code: 'DATABASE' },
    { error: null, data: [], status: 500, code: 'DATABASE' },
  ]
  for (const item of cases) {
    resetRouteTestState()
    const ctx = setupClinical({ ...abandonInput, userRpc: () => ({ data: item.data ?? null, error: item.error }) })
    const response = await abandon()
    const label = String(item.error?.message)
    assert.equal(response.status, item.status, label)
    const text = await response.text()
    assert.equal(JSON.parse(text).code, item.code, label)
    assertNoInternalDetail(text, label)
    assert.equal(ctx.serviceClientsCreated(), 0, label)
    assertLogsClean()
  }
})

test('POST /api/laudos/[id]/abandon: cota negada → 429; contador indisponível → 503; sem RPC nem storage', async () => {
  await assertRateLimitDenials(() => abandon(), abandonInput, 'laudo_abandon')
})

// ===========================================================================
// GET /api/laudos/[id]/status (clínica: leitura)
// ===========================================================================

const statusRow = (clinicId: string = IDS.clinicA) => ({
  id: IDS.laudoA,
  clinic_id: clinicId,
  status: 'erro',
  erro_ia: 'provider_timeout',
  storage_path: canonicalPath(clinicId),
  resultado_ia: { paciente: { nome: 'Pet Sintetico' } },
})
const getStatus = (id: string = IDS.laudoA) =>
  statusRoute.GET(getRequest(`/api/laudos/${id}/status`), idParams(id))

test('GET /api/laudos/[id]/status: sem sessão → 401; sem membership → 403 CLINIC_REQUIRED; id inválido → 400', async () => {
  const cases: Array<[ClinicalSetupInput, number, string]> = [
    [{ userId: null }, 401, 'UNAUTHENTICATED'],
    [{ memberships: [] }, 403, 'CLINIC_REQUIRED'],
    [{ memberships: [{ clinic_id: IDS.clinicA, role: 'recepcao' }] }, 403, 'CLINIC_REQUIRED'],
  ]
  for (const [input, status, code] of cases) {
    const ctx = setupClinical({ ...input, tables: { laudos_pdf: [statusRow()] } })
    const response = await getStatus()
    assert.equal(response.status, status)
    assert.equal((await readJson(response)).body.code, code)
    assert.equal(ctx.user.fromCalls('laudos_pdf').length, 0)
  }
  const invalid = setupClinical({ tables: { laudos_pdf: [statusRow()] } })
  assert.equal((await getStatus('nao-uuid')).status, 400)
  assert.equal(invalid.user.calls.length, 0)
})

test('GET /api/laudos/[id]/status: caminho feliz devolve só status e erroIa, filtrando pela clínica da sessão', async () => {
  // Leitura: cookie de clínica sem membership não troca a clínica (cai na da sessão).
  const ctx = setupClinical({ cookieClinicId: IDS.clinicB, tables: { laudos_pdf: [statusRow()] } })
  const response = await getStatus()
  assert.equal(response.status, 200)
  assert.match(response.headers.get('cache-control') ?? '', /no-store/)
  const { text, body } = await readJson(response)
  assert.deepEqual(body, { ok: true, laudo: { status: 'erro', erroIa: 'provider_timeout' } })
  assert.ok(!text.includes('clinics/') && !text.includes('Pet Sintetico'), 'sem path nem resultado clínico')
  assert.deepEqual(ctx.user.fromCalls('laudos_pdf')[0].filters, [['eq', 'id', IDS.laudoA], ['eq', 'clinic_id', IDS.clinicA]])
  assert.deepEqual(ctx.rateLimitCalls(), [], 'status não consome cota')
  assertNothingWritten(ctx)
})

test('GET /api/laudos/[id]/status: laudo de outra clínica → 404; falha do banco → 503 sem detalhe', async () => {
  setupClinical({ tables: { laudos_pdf: [statusRow(IDS.clinicB)] } })
  const notFound = await getStatus()
  assert.equal(notFound.status, 404)
  assert.equal((await readJson(notFound)).body.code, 'NOT_FOUND')

  setupClinical({ tableErrors: { laudos_pdf: sentinelError() } })
  const failed = await getStatus()
  assert.equal(failed.status, 503)
  const text = await failed.text()
  assert.equal(JSON.parse(text).code, 'LOOKUP_FAILED')
  assertNoInternalDetail(text)
  assertLogsClean()
})

// ===========================================================================
// POST /api/laudos/[id]/review (confirmação humana do resultado da IA)
// ===========================================================================

const storedAiResult = () => ({
  paciente: { nome: 'Pet Sintetico', especie: 'canino' },
  bioquimica: { creatinina: 2.0, ureia: 80 },
  unidades: { creatinina: 'umol/L' },
  campo_fora_do_contrato: 'nao-deve-seguir',
})
const reviewLaudo = (input: { clinicId?: string; vetId?: string; createdBy?: string; status?: string; resultado?: unknown } = {}) => ({
  id: IDS.laudoA,
  clinic_id: input.clinicId ?? IDS.clinicA,
  vet_id: input.vetId ?? IDS.userA,
  created_by: input.createdBy ?? IDS.userA,
  status: input.status ?? 'aguardando_revisao',
  resultado_ia: input.resultado === undefined ? storedAiResult() : input.resultado,
})
const reviewBody = {
  values: { creatinina: 2.1, ureia: null },
  units: { creatinina: 'mg/dL', ureia: 'mg/dL' },
  laboratory: 'Lab Sintetico',
  collectionDate: '2025-08-23',
  resultDate: '2025-08-24',
}
const confirmed = () => ({ data: [{ laudo_id: IDS.laudoA, disposition: 'confirmed' }], error: null })
const reviewInput = (laudo = reviewLaudo()): ClinicalSetupInput => ({ tables: { laudos_pdf: [laudo] }, serviceRpc: confirmed })
const review = (body: unknown = reviewBody, options: RequestOptions = {}, id: string = IDS.laudoA) =>
  reviewRoute.POST(jsonRequest(`/api/laudos/${id}/review`, 'POST', body, options), idParams(id))

test('POST /api/laudos/[id]/review: sessão, clínica, cookie de outra clínica e CSRF negam sem cota nem RPC', async () => {
  await assertClinicalMutationGuards('review', (options) => review(reviewBody, options), reviewInput())
})

test('POST /api/laudos/[id]/review: entrada inválida → 400 sem RPC', async () => {
  const notUuid = setupClinical(reviewInput())
  assert.equal((await review(reviewBody, {}, 'nao-uuid')).status, 400)
  assert.equal(notUuid.user.calls.length, 0)

  const cases: Array<[string, unknown]> = [
    ['clinic_id no corpo', { ...reviewBody, clinic_id: IDS.clinicB }],
    ['resultado inteiro do cliente', { ...reviewBody, resultado_ia: storedAiResult() }],
    ['nenhum analito confirmado', { ...reviewBody, values: { creatinina: null } }],
    ['analito desconhecido', { ...reviewBody, values: { glicose: 1 } }],
    ['valor negativo', { ...reviewBody, values: { creatinina: -1 } }],
    ['unidade ausente', { ...reviewBody, units: {} }],
    ['resultado antes da coleta', { ...reviewBody, resultDate: '2025-08-01' }],
  ]
  for (const [label, body] of cases) {
    const ctx = setupClinical(reviewInput())
    const response = await review(body)
    assert.equal(response.status, 400, label)
    assert.equal((await readJson(response)).body.code, 'VALIDATION', label)
    assertNothingWritten(ctx, label)
  }

  const noStored = setupClinical(reviewInput(reviewLaudo({ resultado: null })))
  const noStoredResponse = await review()
  assert.equal(noStoredResponse.status, 400, 'sem resultado da IA gravado')
  assertNothingWritten(noStored)
})

test('POST /api/laudos/[id]/review: caminho feliz monta o resultado a partir do GRAVADO e chama confirm_laudo_ia_review com a sessão', async () => {
  const ctx = setupClinical(reviewInput())
  const response = await review()
  assert.equal(response.status, 200)
  const { body } = await readJson(response)
  assert.equal(body.ok, true)
  assert.equal(body.disposition, 'confirmed')
  assert.deepEqual(ctx.rateLimitCalls(), [{ p_scope: 'laudo_local_extraction' }])
  assert.deepEqual(ctx.user.fromCalls('laudos_pdf')[0].filters, [['eq', 'id', IDS.laudoA], ['eq', 'clinic_id', IDS.clinicA]])

  const [call] = ctx.service.rpcCalls()
  assert.equal(ctx.service.rpcCalls().length, 1)
  assert.equal(call.name, 'confirm_laudo_ia_review')
  const args = call.args as Record<string, unknown>
  assert.deepEqual(Object.keys(args).sort(), ['p_actor_user_id', 'p_clinic_id', 'p_laudo_id', 'p_reviewed_result', 'p_units'])
  assert.equal(args.p_clinic_id, IDS.clinicA)
  assert.equal(args.p_actor_user_id, IDS.userA)
  assert.equal(args.p_laudo_id, IDS.laudoA)
  assert.deepEqual(args.p_units, { creatinina: 'mg/dL' }, 'unidade sem valor confirmado não segue')
  const reviewed = args.p_reviewed_result as Record<string, Record<string, unknown> | unknown>
  assert.equal((reviewed.bioquimica as Record<string, unknown>).creatinina, 2.1)
  assert.equal((reviewed.bioquimica as Record<string, unknown>).ureia, null)
  assert.deepEqual(reviewed.paciente, { nome: 'Pet Sintetico', especie: 'canino' })
  assert.equal('campo_fora_do_contrato' in reviewed, false)
  assert.equal('unidades' in reviewed, false)
  assert.equal(reviewed.laboratorio, 'Lab Sintetico')
  assert.equal(reviewed.data_coleta, '2025-08-23')

  setupClinical({ ...reviewInput(reviewLaudo({ status: 'concluido' })), serviceRpc: () => ({ data: [{ laudo_id: IDS.laudoA, disposition: 'already_confirmed' }], error: null }) })
  const again = await review()
  assert.equal(again.status, 200)
  assert.deepEqual((await readJson(again)).body, { ok: true, id: IDS.laudoA, disposition: 'already_confirmed', data: null })
})

test('POST /api/laudos/[id]/review: autoria — vet que não criou o laudo → 403 com evento; clinic_admin pode', async () => {
  const other = { vetId: IDS.userB, createdBy: IDS.userB }
  const vetCtx = setupClinical(reviewInput(reviewLaudo(other)))
  const denied = await review()
  assert.equal(denied.status, 403)
  assert.equal((await readJson(denied)).body.code, 'FORBIDDEN')
  assert.ok(hasEvent('authorization_forbidden', 'FORBIDDEN'))
  assertNothingWritten(vetCtx)

  const adminCtx = setupClinical({ ...reviewInput(reviewLaudo(other)), memberships: [{ clinic_id: IDS.clinicA, role: 'clinic_admin' }] })
  assert.equal((await review()).status, 200)
  assert.equal(adminCtx.service.rpcCalls().length, 1)
})

test('POST /api/laudos/[id]/review: laudo de outra clínica → 404; estado errado → 409; sem RPC', async () => {
  const cross = setupClinical(reviewInput(reviewLaudo({ clinicId: IDS.clinicB })))
  const notFound = await review()
  assert.equal(notFound.status, 404)
  assertNothingWritten(cross)

  const wrongState = setupClinical(reviewInput(reviewLaudo({ status: 'pendente' })))
  const conflict = await review()
  assert.equal(conflict.status, 409)
  assert.equal((await readJson(conflict)).body.code, 'STATE_CONFLICT')
  assertNothingWritten(wrongState)
})

test('POST /api/laudos/[id]/review: falha de leitura → 503; erros da RPC viram o HTTP do contrato, sem detalhe', async () => {
  const lookup = setupClinical({ tableErrors: { laudos_pdf: sentinelError() } })
  const lookupFailure = await review()
  assert.equal(lookupFailure.status, 503)
  assertNoInternalDetail(await lookupFailure.text())
  assertNothingWritten(lookup)

  const cases: Array<{ error: RpcError | null; data?: unknown; status: number; code: string; rlsEvent?: boolean }> = [
    { error: { ...sentinelError('P0002'), message: 'laudo_not_found' }, status: 404, code: 'NOT_FOUND', rlsEvent: true },
    { error: { ...sentinelError('P0001'), message: 'invalid_laudo_state' }, status: 409, code: 'STATE_CONFLICT' },
    { error: { ...sentinelError('P0001'), message: 'review_conflict' }, status: 409, code: 'STATE_CONFLICT' },
    { error: { ...sentinelError('22023'), message: 'missing_unit', details: 'creatinina' }, status: 400, code: 'VALIDATION' },
    { error: { ...sentinelError('54000'), message: 'result_too_large' }, status: 413, code: 'PAYLOAD_TOO_LARGE' },
    { error: sentinelError(), status: 503, code: 'REVIEW_FAILED' },
    { error: null, data: [], status: 503, code: 'REVIEW_FAILED' },
  ]
  for (const item of cases) {
    resetRouteTestState()
    setupClinical({ ...reviewInput(), serviceRpc: () => ({ data: item.data ?? null, error: item.error }) })
    const response = await review()
    const label = String(item.error?.message)
    assert.equal(response.status, item.status, label)
    const text = await response.text()
    assert.equal(JSON.parse(text).code, item.code, label)
    assertNoInternalDetail(text, label)
    assert.equal(hasEvent('rls_denied'), item.rlsEvent === true, `${label}: evento`)
    assertLogsClean(['Pet Sintetico'])
  }
})

test('POST /api/laudos/[id]/review: cota negada → 429; contador indisponível → 503; laudo não lido', async () => {
  await assertRateLimitDenials(() => review(), reviewInput(), 'laudo_local_extraction', 'laudos_pdf')
})

// ===========================================================================
// POST /api/laudos/[id]/review/reject (descarte da leitura da IA)
// ===========================================================================

const rejected = () => ({ data: [{ laudo_id: IDS.laudoA, disposition: 'rejected' }], error: null })
const rejectInput = (laudo = reviewLaudo()): ClinicalSetupInput => ({ tables: { laudos_pdf: [laudo] }, serviceRpc: rejected })
const reject = (options: RequestOptions = {}, id: string = IDS.laudoA) =>
  rejectRoute.POST(jsonRequest(`/api/laudos/${id}/review/reject`, 'POST', undefined, options), idParams(id))

test('POST /api/laudos/[id]/review/reject: sessão, clínica, cookie de outra clínica e CSRF negam sem cota nem RPC', async () => {
  await assertClinicalMutationGuards('reject', (options) => reject(options), rejectInput())
})

test('POST /api/laudos/[id]/review/reject: id inválido → 400 antes de consultar', async () => {
  const ctx = setupClinical(rejectInput())
  assert.equal((await reject({}, 'nao-uuid')).status, 400)
  assert.equal(ctx.user.calls.length, 0)
})

test('POST /api/laudos/[id]/review/reject: caminho feliz chama reject_laudo_ia_review com clínica e ator da sessão', async () => {
  const ctx = setupClinical(rejectInput())
  const response = await reject()
  assert.equal(response.status, 200)
  assert.deepEqual((await readJson(response)).body, { ok: true, id: IDS.laudoA, disposition: 'rejected' })
  assert.deepEqual(ctx.rateLimitCalls(), [{ p_scope: 'laudo_local_extraction' }])
  assert.deepEqual(ctx.user.fromCalls('laudos_pdf')[0].filters, [['eq', 'id', IDS.laudoA], ['eq', 'clinic_id', IDS.clinicA]])
  assert.deepEqual(ctx.service.rpcCalls(), [{
    name: 'reject_laudo_ia_review',
    args: { p_clinic_id: IDS.clinicA, p_actor_user_id: IDS.userA, p_laudo_id: IDS.laudoA },
  }])
})

test('POST /api/laudos/[id]/review/reject: não autor → 403; outra clínica → 404; leitura falha → 503; sem RPC', async () => {
  const notAuthor = setupClinical(rejectInput(reviewLaudo({ vetId: IDS.userB, createdBy: IDS.userB })))
  const denied = await reject()
  assert.equal(denied.status, 403)
  assert.ok(hasEvent('authorization_forbidden', 'FORBIDDEN'))
  assertNothingWritten(notAuthor)

  const cross = setupClinical(rejectInput(reviewLaudo({ clinicId: IDS.clinicB })))
  assert.equal((await reject()).status, 404)
  assertNothingWritten(cross)

  const lookup = setupClinical({ tableErrors: { laudos_pdf: sentinelError() } })
  const failed = await reject()
  assert.equal(failed.status, 503)
  assertNoInternalDetail(await failed.text())
  assertNothingWritten(lookup)
})

test('POST /api/laudos/[id]/review/reject: erros da RPC viram o HTTP do contrato, sem detalhe', async () => {
  const cases: Array<{ error: RpcError | null; data?: unknown; status: number; code: string }> = [
    { error: { ...sentinelError('P0002'), message: 'laudo_not_found' }, status: 404, code: 'NOT_FOUND' },
    { error: { ...sentinelError('P0001'), message: 'invalid_laudo_state' }, status: 409, code: 'STATE_CONFLICT' },
    { error: { ...sentinelError('22023'), message: 'invalid_request' }, status: 400, code: 'VALIDATION' },
    { error: sentinelError(), status: 503, code: 'REVIEW_FAILED' },
    { error: null, data: [], status: 503, code: 'REVIEW_FAILED' },
  ]
  for (const item of cases) {
    resetRouteTestState()
    setupClinical({ ...rejectInput(), serviceRpc: () => ({ data: item.data ?? null, error: item.error }) })
    const response = await reject()
    const label = String(item.error?.message)
    assert.equal(response.status, item.status, label)
    const text = await response.text()
    assert.equal(JSON.parse(text).code, item.code, label)
    assertNoInternalDetail(text, label)
    assertLogsClean()
  }
})

test('POST /api/laudos/[id]/review/reject: cota negada → 429; contador indisponível → 503; laudo não lido', async () => {
  await assertRateLimitDenials(() => reject(), rejectInput(), 'laudo_local_extraction', 'laudos_pdf')
})

// ===========================================================================
// POST /api/laudos/[id]/results-local (resultado conferido no dispositivo)
// ===========================================================================

const localLaudo = (input: { clinicId?: string; vetId?: string; status?: string; storagePath?: string } = {}) => ({
  id: IDS.laudoA,
  pet_id: IDS.petA,
  vet_id: input.vetId ?? IDS.userA,
  clinic_id: input.clinicId ?? IDS.clinicA,
  storage_path: input.storagePath ?? canonicalPath(input.clinicId ?? IDS.clinicA),
  status: input.status ?? 'pendente',
})
const localTables = (laudo = localLaudo()) => ({
  laudos_pdf: [laudo],
  pets: [{
    id: IDS.petA, tutor_id: IDS.tutorA, nome: 'Pet Sintetico', especie: 'felino', raca: 'SRD',
    idade_anos: null, idade_meses: 5, peso_atual: 4.2, clinic_id: IDS.clinicA,
  }],
  tutores: [{ id: IDS.tutorA, clinic_id: IDS.clinicA, nome: 'Tutor Sintetico' }],
})
const pdfStored = () => ({ data: [{ name: 'original.pdf' }], error: null })
const saved = () => ({ data: [{ laudo_id: IDS.laudoA, disposition: 'saved' }], error: null })
const localInput = (laudo = localLaudo()): ClinicalSetupInput => ({
  tables: localTables(laudo),
  serviceRpc: saved,
  serviceStorage: pdfStored,
})
const localBody = {
  idempotencyKey: IDS.idempotencyKey,
  items: [{
    key: 'creatinina', value: 2.1, valueText: '2,1', unit: 'mg/dL',
    referenceMin: 0.5, referenceMax: 1.8, referenceText: '0,5 - 1,8', page: 1,
  }],
  laboratory: 'Lab Sintetico',
  collectionDate: '2025-08-23',
  resultDate: null,
  source: 'pdf-text',
}
const saveLocal = (body: unknown = localBody, options: RequestOptions = {}, id: string = IDS.laudoA) =>
  resultsLocalRoute.POST(jsonRequest(`/api/laudos/${id}/results-local`, 'POST', body, options), idParams(id))

test('POST /api/laudos/[id]/results-local: sessão, clínica, cookie de outra clínica e CSRF negam sem cota nem escrita', async () => {
  await assertClinicalMutationGuards('results-local', (options) => saveLocal(localBody, options), localInput())
})

test('POST /api/laudos/[id]/results-local: entrada inválida → 400 sem leitura do laudo nem escrita', async () => {
  const notUuid = setupClinical(localInput())
  const notUuidResponse = await saveLocal(localBody, {}, 'nao-uuid')
  assert.equal(notUuidResponse.status, 400)
  // REL-FIX-019 AC3 (B-40): corpo literal, com acento.
  assert.deepEqual((await readJson(notUuidResponse)).body, { ok: false, error: 'Laudo inválido', code: 'VALIDATION' })
  assert.equal(notUuid.user.calls.length, 0)

  const cases: Array<[string, unknown]> = [
    ['clinic_id no corpo', { ...localBody, clinic_id: IDS.clinicB }],
    ['sem chave de idempotência', { ...localBody, idempotencyKey: undefined }],
    ['fonte manual', { ...localBody, source: 'manual' }],
    ['referência impressa divergente', { ...localBody, items: [{ ...localBody.items[0], referenceText: '99 - 100' }] }],
    ['analito duplicado', { ...localBody, items: [localBody.items[0], localBody.items[0]] }],
  ]
  for (const [label, body] of cases) {
    const ctx = setupClinical(localInput())
    const response = await saveLocal(body)
    assert.equal(response.status, 400, label)
    assert.equal((await readJson(response)).body.code, 'VALIDATION', label)
    assert.equal(ctx.user.fromCalls('laudos_pdf').length, 0, label)
    assertNothingWritten(ctx, label)
  }
})

test('POST /api/laudos/[id]/results-local: caminho feliz confere objeto no storage e chama save_local_laudo_result com a sessão', async () => {
  const ctx = setupClinical(localInput())
  const response = await saveLocal()
  assert.equal(response.status, 200)
  const { body } = await readJson(response)
  assert.equal(body.ok, true)
  assert.equal(body.disposition, 'saved')
  assert.deepEqual(ctx.rateLimitCalls(), [{ p_scope: 'laudo_local_extraction' }])
  assert.deepEqual(ctx.user.fromCalls('pets')[0].filters, [['eq', 'id', IDS.petA], ['eq', 'clinic_id', IDS.clinicA]])
  assert.deepEqual(ctx.service.storageCalls(), [{
    bucket: 'laudos',
    method: 'list',
    args: [`clinics/${IDS.clinicA}/laudos/${IDS.laudoA}`, { limit: 2, search: 'original.pdf' }],
  }])
  const [call] = ctx.service.rpcCalls()
  assert.equal(ctx.service.rpcCalls().length, 1)
  assert.equal(call.name, 'save_local_laudo_result')
  const args = call.args as Record<string, unknown>
  assert.deepEqual(Object.keys(args).sort(), ['p_actor_user_id', 'p_clinic_id', 'p_idempotency_key', 'p_laudo_id', 'p_result'])
  assert.equal(args.p_clinic_id, IDS.clinicA)
  assert.equal(args.p_actor_user_id, IDS.userA)
  assert.equal(args.p_laudo_id, IDS.laudoA)
  assert.equal(args.p_idempotency_key, IDS.idempotencyKey)
  const result = args.p_result as { paciente: Record<string, unknown>; bioquimica: Record<string, unknown> }
  assert.deepEqual(result.paciente, {
    nome: 'Pet Sintetico', especie: 'felino', raca: 'SRD', idade: '5 meses', peso_kg: 4.2, tutor: 'Tutor Sintetico',
  })
  assert.equal(result.bioquimica.creatinina, 2.1)
})

test('POST /api/laudos/[id]/results-local: laudo de outra clínica → 404; não autor → 403; estado → 409; path → 409; sem escrita', async () => {
  // REL-FIX-019 AC1 e AC6 (B-40): corpo inteiro literal, escrito à mão, com acento.
  const cases: Array<[string, ClinicalSetupInput, number, string, string]> = [
    ['laudo da clínica B', localInput(localLaudo({ clinicId: IDS.clinicB })), 404, 'NOT_FOUND', 'Laudo não encontrado'],
    ['laudo inexistente', { ...localInput(), tables: { ...localTables(), laudos_pdf: [] } }, 404, 'NOT_FOUND', 'Laudo não encontrado'],
    ['vet não autor', localInput(localLaudo({ vetId: IDS.userB })), 403, 'FORBIDDEN', 'Acesso negado'],
    ['estado erro', localInput(localLaudo({ status: 'erro' })), 409, 'STATE_CONFLICT', 'Este laudo não está mais pendente'],
    ['path de outra clínica', localInput(localLaudo({ storagePath: canonicalPath(IDS.clinicB) })), 409, 'PATH_MISMATCH', 'Caminho do laudo inválido'],
  ]
  for (const [label, input, status, code, error] of cases) {
    resetRouteTestState()
    const ctx = setupClinical(input)
    const response = await saveLocal()
    assert.equal(response.status, status, label)
    const text = await response.text()
    assert.equal(JSON.parse(text).code, code, label)
    assert.deepEqual(JSON.parse(text), { ok: false, error, code }, label)
    assert.deepEqual(logs, [], `${label}: desfecho esperado, sem log`)
    assert.ok(!text.includes(IDS.clinicB), `${label}: vazou a outra clínica`)
    assertNothingWritten(ctx, label)
    if (code === 'PATH_MISMATCH') assert.ok(hasEvent('extraction_storage_mismatch', 'PATH_MISMATCH'))
  }

  // clinic_admin não autor pode gravar.
  const admin = setupClinical({ ...localInput(localLaudo({ vetId: IDS.userB })), memberships: [{ clinic_id: IDS.clinicA, role: 'clinic_admin' }] })
  assert.equal((await saveLocal()).status, 200)
  assert.equal(admin.service.rpcCalls().length, 1)
})

// REL-FIX-018 (B-39): a conferência do PDF no storage tem dois desfechos de
// falha distintos. Objeto ausente segue no 409 de sempre (texto acentuado
// pela REL-FIX-019, B-40; status e code iguais); erro devolvido pelo `list` vira 503.
const LOCAL_PDF_NOT_FOUND = {
  ok: false,
  error: 'O PDF ainda não foi confirmado no armazenamento',
  code: 'PDF_NOT_FOUND',
}
const LOCAL_STORAGE_LOOKUP_FAILED = {
  ok: false,
  error: 'Não foi possível conferir o PDF do laudo agora. Nada foi salvo nesta tentativa: aguarde um instante e tente salvar de novo.',
  code: 'LOOKUP_FAILED',
}
const LOCAL_STORAGE_LIST_CALL = [{
  bucket: 'laudos',
  method: 'list',
  args: [`clinics/${IDS.clinicA}/laudos/${IDS.laudoA}`, { limit: 2, search: 'original.pdf' }],
}]
const storageCheckFailedLog = (code: string) =>
  `error ${JSON.stringify(['[POST /api/laudos/:id/results-local] storage check failed', { code }])}`
const LOCAL_LEAK_CANDIDATES = [
  SENTINEL, 'Pet Sintetico', 'Tutor Sintetico',
  IDS.petA, IDS.tutorA, IDS.laudoA, IDS.clinicA, IDS.userA, 'original.pdf', 'clinics/',
]

test('POST /api/laudos/[id]/results-local [REL-FIX-018 AC5, AC8]: PDF ausente (lista vazia, outro nome, data nula sem erro) → 409 PDF_NOT_FOUND com o corpo de hoje; sem log; sem gravar', async () => {
  const cases: Array<[string, () => { data: unknown; error: null }]> = [
    ['(a) lista vazia', () => ({ data: [], error: null })],
    ['(b) outro nome', () => ({ data: [{ name: 'outro.pdf' }], error: null })],
    ['(c) data nula sem erro', () => ({ data: null, error: null })],
  ]
  for (const [label, storage] of cases) {
    resetRouteTestState()
    const ctx = setupClinical({ ...localInput(), serviceStorage: storage })
    const response = await saveLocal()
    assert.equal(response.status, 409, label)
    const text = await response.text()
    assert.deepEqual(JSON.parse(text), LOCAL_PDF_NOT_FOUND, label)
    assertNoInternalDetail(text, label)
    assert.deepEqual(logs, [], `${label}: objeto ausente não é falha do sistema, sem log`)
    assert.deepEqual(ctx.service.rpcCalls(), [], label)
    assert.deepEqual(ctx.userWriteRpcCalls(), [], label)
    assert.deepEqual(ctx.service.storageCalls(), LOCAL_STORAGE_LIST_CALL, label)
  }
})

type StorageErrorDouble = { name?: string; message: string; status?: number; statusCode?: string }
const LOCAL_STORAGE_ERRORS: Array<[string, StorageErrorDouble, string]> = [
  ['(a) StorageApiError 500', { name: 'StorageApiError', status: 500, statusCode: '500', message: SENTINEL }, '500'],
  ['(b) StorageUnknownError sem statusCode (rede)', { name: 'StorageUnknownError', message: SENTINEL }, 'UNKNOWN'],
  ['(c) só message, sem name nem código', { message: SENTINEL }, 'UNKNOWN'],
  ['(AC3) statusCode vazio', { name: 'StorageApiError', status: 500, statusCode: '', message: SENTINEL }, 'UNKNOWN'],
  // REL-FIX-045 AC5 (TEST-RF18-01): erro com `message` vazia continua 503;
  // prende a condição "erro existe" contra `storageError && storageError.message`.
  ['(REL-FIX-045 AC5) StorageApiError 500 com message vazia', { name: 'StorageApiError', status: 500, statusCode: '500', message: '' }, '500'],
  ['(REL-FIX-045 AC5) StorageUnknownError com message vazia e sem statusCode', { name: 'StorageUnknownError', message: '' }, 'UNKNOWN'],
]

for (const [label, storageError, loggedCode] of LOCAL_STORAGE_ERRORS) {
  test(`POST /api/laudos/[id]/results-local [REL-FIX-018 AC1-AC4, AC10] ${label}: erro do storage → 503 LOOKUP_FAILED; log só com o código; nada gravado`, async () => {
    const ctx = setupClinical({ ...localInput(), serviceStorage: () => ({ data: null, error: storageError }) })
    const response = await saveLocal()
    // AC1: status, corpo literal (AC10), no-store e sem Retry-After.
    assert.equal(response.status, 503)
    assert.equal(response.headers.get('cache-control'), 'private, no-store, no-cache, max-age=0, must-revalidate')
    assert.equal(response.headers.get('retry-after'), null)
    const text = await response.text()
    assert.deepEqual(JSON.parse(text), LOCAL_STORAGE_LOOKUP_FAILED)
    // AC4: corpo sem detalhe interno, path, nome do arquivo nem ids.
    assertNoInternalDetail(text)
    for (const leak of LOCAL_LEAK_CANDIDATES) assert.ok(!text.includes(leak), `corpo vazou ${leak}`)
    // AC2: uma consulta ao storage, com os argumentos de hoje; nenhuma escrita; só a cota consumida.
    assert.deepEqual(ctx.service.storageCalls(), LOCAL_STORAGE_LIST_CALL)
    assert.deepEqual(ctx.service.rpcCalls(), [])
    assert.deepEqual(ctx.userWriteRpcCalls(), [])
    assert.deepEqual(ctx.rateLimitCalls(), [{ p_scope: 'laudo_local_extraction' }])
    // AC3: exatamente uma linha de log, só com o código (D3).
    assertLogsClean(LOCAL_LEAK_CANDIDATES)
    assert.deepEqual(logs, [storageCheckFailedLog(loggedCode)], 'exatamente uma linha de log, só com o código')
  })
}

test('POST /api/laudos/[id]/results-local [REL-FIX-018 AC6]: erro do storage vence a lista com original.pdf → 503; RPC não chamada', async () => {
  const ctx = setupClinical({
    ...localInput(),
    serviceStorage: () => ({
      data: [{ name: 'original.pdf' }],
      error: { name: 'StorageApiError', status: 500, statusCode: '500', message: SENTINEL },
    }),
  })
  const response = await saveLocal()
  assert.equal(response.status, 503)
  assert.deepEqual((await readJson(response)).body, LOCAL_STORAGE_LOOKUP_FAILED)
  assert.deepEqual(ctx.service.rpcCalls(), [])
  assert.deepEqual(ctx.service.storageCalls(), LOCAL_STORAGE_LIST_CALL)
  assert.deepEqual(logs, [storageCheckFailedLog('500')])
})

test('POST /api/laudos/[id]/results-local [REL-FIX-018 invariante 7]: message do erro do storage com path e nome de arquivo não chega aos argumentos do console.error', async () => {
  // Path e arquivo fictícios (ids que não existem no harness), como o serviço
  // de storage poderia devolver no texto livre da `message`.
  const fakePath = 'clinics/11111111-2222-4333-8444-555555555555/laudos/66666666-7777-4888-8999-000000000000'
  const fakeFile = 'laudo-ficticio-exame.pdf'
  const ctx = setupClinical({
    ...localInput(),
    serviceStorage: () => ({
      data: null,
      error: { name: 'StorageApiError', status: 404, statusCode: '404', message: `Object not found: laudos/${fakePath}/${fakeFile}` },
    }),
  })
  const captured: unknown[][] = []
  const harnessConsoleError = console.error
  console.error = (...args: unknown[]) => {
    captured.push(args)
    harnessConsoleError(...args)
  }
  let response: Response
  try {
    response = await saveLocal()
  } finally {
    console.error = harnessConsoleError
  }
  assert.equal(response.status, 503)
  assert.deepEqual(captured, [['[POST /api/laudos/:id/results-local] storage check failed', { code: '404' }]])
  const serialized = JSON.stringify(captured)
  for (const leak of [fakePath, fakeFile, 'Object not found', '11111111-2222', '66666666-7777', 'clinics/', 'laudos/clinics', 'StorageApiError']) {
    assert.ok(!serialized.includes(leak), `console.error recebeu ${leak}`)
  }
  assert.deepEqual(ctx.service.rpcCalls(), [])
})

// REL-FIX-045 (B-58), AC3 e AC4: o `statusCode` vem do JSON de erro do serviço
// sem tipo nem tamanho garantidos; só código curto vai ao log, o resto vira
// 'UNKNOWN'. Valores sintéticos; não string entra por cast local (D5).
const STRANGE_STATUS_CODES: Array<[string, unknown, string, string[]]> = [
  ['(AC3) 300 caracteres', 'X'.repeat(300), 'UNKNOWN', ['X'.repeat(33)]],
  ['(AC3) path sintético', 'clinics/aaaa/laudos/bbbb/original.pdf', 'UNKNOWN', ['clinics/aaaa', 'bbbb', 'original.pdf']],
  ['(AC3) texto com espaço', 'Object not found', 'UNKNOWN', ['Object not found', 'Object']],
  ['(AC3) quebra de linha', '500\nlinha', 'UNKNOWN', ['linha', '500']],
  ['(AC3) objeto', { detail: 'texto livre', nested: { a: 1 } }, 'UNKNOWN', ['texto livre', 'detail', 'nested']],
  ['(AC3) lista', ['lista-a', 'lista-b'], 'UNKNOWN', ['lista-a', 'lista-b']],
  ['(AC3) número 500', 500, 'UNKNOWN', ['500']],
  ['(AC3) objeto cujo toString lança', { toString() { throw new Error('tostring-sintetico') } }, 'UNKNOWN', ['tostring-sintetico', 'toString']],
  ['(AC4) código bom NoSuchBucket', 'NoSuchBucket', 'NoSuchBucket', []],
]

for (const [label, statusCode, loggedCode, rawLeaks] of STRANGE_STATUS_CODES) {
  test(`POST /api/laudos/[id]/results-local [REL-FIX-045 AC3, AC4] ${label}: 503 LOOKUP_FAILED; log cru só com código de forma válida`, async () => {
    const storageError = { name: 'StorageApiError', status: 500, statusCode, message: SENTINEL } as never
    const ctx = setupClinical({ ...localInput(), serviceStorage: () => ({ data: null, error: storageError }) })
    const captured: unknown[][] = []
    const harnessConsoleError = console.error
    console.error = (...args: unknown[]) => {
      captured.push(args)
      harnessConsoleError(...args)
    }
    let response: Response
    try {
      response = await saveLocal()
    } finally {
      console.error = harnessConsoleError
    }
    assert.equal(response.status, 503, label)
    assert.equal(response.headers.get('cache-control'), 'private, no-store, no-cache, max-age=0, must-revalidate', label)
    assert.equal(response.headers.get('retry-after'), null, label)
    assert.deepEqual(JSON.parse(await response.text()), LOCAL_STORAGE_LOOKUP_FAILED, label)
    assert.deepEqual(ctx.service.rpcCalls(), [], label)
    assert.deepEqual(ctx.userWriteRpcCalls(), [], label)
    assert.deepEqual(ctx.service.storageCalls(), LOCAL_STORAGE_LIST_CALL, label)
    // Argumentos crus: distingue 'UNKNOWN' de um objeto ou lista convertidos em texto.
    assert.deepEqual(captured, [['[POST /api/laudos/:id/results-local] storage check failed', { code: loggedCode }]], label)
    assert.deepEqual(logs, [storageCheckFailedLog(loggedCode)], `${label}: exatamente uma linha de log`)
    const serialized = JSON.stringify(captured)
    const joinedLogs = logs.join('\n')
    for (const leak of rawLeaks) {
      assert.ok(!serialized.includes(leak), `${label}: console.error recebeu ${JSON.stringify(leak)}`)
      assert.ok(!joinedLogs.includes(leak), `${label}: log vazou ${JSON.stringify(leak)}`)
    }
    assertLogsClean(LOCAL_LEAK_CANDIDATES)
  })
}

test('POST /api/laudos/[id]/results-local [REL-FIX-018 AC15]: list que lança segue no 500 INTERNAL de hoje; log só com name; nada gravado', async () => {
  const ctx = setupClinical({ ...localInput(), serviceStorage: () => { throw new Error(SENTINEL) } })
  const response = await saveLocal()
  assert.equal(response.status, 500)
  const text = await response.text()
  assert.deepEqual(JSON.parse(text), { ok: false, error: 'Erro interno inesperado', code: 'INTERNAL' })
  assertNoInternalDetail(text)
  assert.deepEqual(logs, [
    `error ${JSON.stringify(['[POST /api/laudos/:id/results-local] unexpected', { name: 'Error' }])}`,
  ])
  assertLogsClean()
  assert.deepEqual(ctx.service.rpcCalls(), [])
  assert.deepEqual(ctx.service.storageCalls(), LOCAL_STORAGE_LIST_CALL)
})

test('POST /api/laudos/[id]/results-local: falha de leitura do laudo → 503; erros da RPC → contrato; sem detalhe', async () => {
  const lookup = setupClinical({ ...localInput(), tableErrors: { laudos_pdf: sentinelError() } })
  const lookupFailure = await saveLocal()
  assert.equal(lookupFailure.status, 503)
  const lookupText = await lookupFailure.text()
  assert.equal(JSON.parse(lookupText).code, 'LOOKUP_FAILED')
  // REL-FIX-019 AC3 (B-40): corpo literal com acento e a linha de log de hoje.
  assert.deepEqual(JSON.parse(lookupText), { ok: false, error: 'Não foi possível verificar o laudo', code: 'LOOKUP_FAILED' })
  assert.deepEqual(logs, [
    `error ${JSON.stringify(['[POST /api/laudos/:id/results-local] laudo lookup failed', { code: 'XX000' }])}`,
  ], 'exatamente uma linha de log, só com o código')
  assertNoInternalDetail(lookupText)
  assertNothingWritten(lookup)

  const cases: Array<{ error: RpcError | null; data?: unknown; status: number; code: string }> = [
    { error: { ...sentinelError('P0001'), message: 'idempotency_conflict' }, status: 409, code: 'IDEMPOTENCY_CONFLICT' },
    { error: { ...sentinelError('P0001'), message: 'invalid_laudo_state' }, status: 409, code: 'STATE_CONFLICT' },
    { error: { ...sentinelError('P0001'), message: 'path_mismatch' }, status: 409, code: 'PATH_MISMATCH' },
    { error: { ...sentinelError('P0002'), message: 'laudo_not_found' }, status: 404, code: 'NOT_FOUND' },
    { error: sentinelError(), status: 503, code: 'SAVE_FAILED' },
    { error: null, data: [], status: 503, code: 'SAVE_FAILED' },
  ]
  for (const item of cases) {
    resetRouteTestState()
    setupClinical({ ...localInput(), serviceRpc: () => ({ data: item.data ?? null, error: item.error }) })
    const response = await saveLocal()
    const label = String(item.error?.message)
    assert.equal(response.status, item.status, label)
    const text = await response.text()
    assert.equal(JSON.parse(text).code, item.code, label)
    assertNoInternalDetail(text, label)
    assertLogsClean(['Pet Sintetico', 'Tutor Sintetico'])
  }
})

test('POST /api/laudos/[id]/results-local [LAB-FIX-003 AC8b]: falha ao ler o tutor → 503 LOOKUP_FAILED antes do cliente de serviço; nada gravado', async () => {
  // Antes da LAB-FIX-003 o `error` da consulta de `tutores` era descartado e o
  // resultado revisado era gravado com `tutor: ''`, sem log (mesmo defeito do REQ-002).
  const ctx = setupClinical({ ...localInput(), tableErrors: { tutores: sentinelError() } })
  const response = await saveLocal()
  assert.equal(response.status, 503)
  const text = await response.text()
  assert.deepEqual(JSON.parse(text), {
    ok: false,
    error: 'Não foi possível consultar o cadastro do tutor. Nada foi salvo nesta tentativa: tente salvar de novo.',
    code: 'LOOKUP_FAILED',
  })
  assertNoInternalDetail(text)
  assertNothingWritten(ctx)
  assertLogsClean(['Pet Sintetico', 'Tutor Sintetico', IDS.petA, IDS.tutorA, IDS.laudoA])
  assert.deepEqual(logs, [
    `error ${JSON.stringify(['[POST /api/laudos/:id/results-local] tutor lookup failed', { code: 'XX000' }])}`,
  ], 'exatamente uma linha de log, só com o código')
})

const LOCAL_PET_LOOKUP_FAILED = {
  ok: false,
  error: 'Não foi possível consultar o cadastro do paciente. Nada foi salvo nesta tentativa: tente salvar de novo.',
  code: 'LOOKUP_FAILED',
}

test('POST /api/laudos/[id]/results-local [ACHADO-3, REL-FIX-011]: falha do banco ao ler o pet → 503 LOOKUP_FAILED antes do tutor e do cliente de serviço; log só com o código', async () => {
  // Antes da REL-FIX-011 `petError` e "pet ausente" caíam no mesmo 404
  // PET_NOT_FOUND, sem log (REL-002).
  const ctx = setupClinical({ ...localInput(), tableErrors: { pets: sentinelError() } })
  const response = await saveLocal()
  assert.equal(response.status, 503)
  // TEST-RF11-01 (gate do @qa): o 503 novo sai com no-store e sem Retry-After (D4).
  assert.equal(response.headers.get('cache-control'), 'private, no-store, no-cache, max-age=0, must-revalidate')
  assert.equal(response.headers.get('retry-after'), null)
  const text = await response.text()
  assert.deepEqual(JSON.parse(text), LOCAL_PET_LOOKUP_FAILED)
  assertNoInternalDetail(text)
  assert.equal(ctx.user.fromCalls('tutores').length, 0)
  assertNothingWritten(ctx)
  assertLogsClean(['Pet Sintetico', 'Tutor Sintetico', IDS.petA, IDS.tutorA, IDS.laudoA])
  assert.deepEqual(logs, [
    `error ${JSON.stringify(['[POST /api/laudos/:id/results-local] pet lookup failed', { code: 'XX000' }])}`,
  ], 'exatamente uma linha de log, só com o código')
})

test('POST /api/laudos/[id]/results-local [REL-FIX-011 AC5b]: falha do pet sem código (rede) → mesmo 503; log com code UNKNOWN', async () => {
  const ctx = setupClinical({ ...localInput(), tableErrors: { pets: sentinelError('') } })
  const response = await saveLocal()
  assert.equal(response.status, 503)
  const text = await response.text()
  assert.deepEqual(JSON.parse(text), LOCAL_PET_LOOKUP_FAILED)
  assertNoInternalDetail(text)
  assertNothingWritten(ctx)
  assertLogsClean(['Pet Sintetico', 'Tutor Sintetico', IDS.petA, IDS.tutorA, IDS.laudoA])
  assert.deepEqual(logs, [
    `error ${JSON.stringify(['[POST /api/laudos/:id/results-local] pet lookup failed', { code: 'UNKNOWN' }])}`,
  ], 'código vazio vira UNKNOWN')
})

test('POST /api/laudos/[id]/results-local [REL-FIX-011 AC8]: pet ausente (sem erro) → 404 PET_NOT_FOUND inalterado; sem log; nada gravado', async () => {
  const ctx = setupClinical({ ...localInput(), tables: { ...localTables(), pets: [] } })
  const response = await saveLocal()
  assert.equal(response.status, 404)
  assert.deepEqual((await readJson(response)).body, { ok: false, error: 'Paciente não encontrado', code: 'PET_NOT_FOUND' })
  assert.equal(ctx.user.fromCalls('tutores').length, 0)
  assertNothingWritten(ctx)
  assert.equal(logs.length, 0)
})

test('POST /api/laudos/[id]/results-local: cota negada → 429; contador indisponível → 503; laudo não lido', async () => {
  await assertRateLimitDenials(() => saveLocal(), localInput(), 'laudo_local_extraction', 'laudos_pdf')
})

test('POST /api/laudos/[id]/results-local [REL-FIX-019 AC6]: textos da cota seguem idênticos (corpo inteiro)', async () => {
  const cases = [
    ['limited', 429, { ok: false, error: 'Muitas extrações em sequência. Aguarde e tente novamente.', code: 'RATE_LIMITED' }],
    ['unavailable', 503, { ok: false, error: 'Não foi possível validar o limite de extração.', code: 'RATE_LIMIT_UNAVAILABLE' }],
  ] as const
  for (const [state, status, body] of cases) {
    resetRouteTestState()
    setupClinical({ ...localInput(), rateLimit: state })
    const response = await saveLocal()
    assert.equal(response.status, status, state)
    assert.deepEqual((await readJson(response)).body, body, state)
  }
})

// LAB-FIX-008, AC4: texto de idade gravado em `p_result.paciente`, com a regra da tela
// (`formatIdadePaciente`) e '' quando não há idade. (c) é guarda de contrato: já dava ''.
const IDADE_GRAVADA_LOCAL: Array<[string, number | null, number | null, string]> = [
  ['(a) filhote', 0, 4, '4 meses'],
  ['(b) "1 ano"', 1, 0, '1 ano'],
  ['(c) idade ausente', null, null, ''],
]
for (const [label, idadeAnos, idadeMeses, idade] of IDADE_GRAVADA_LOCAL) {
  test(`POST /api/laudos/[id]/results-local [LAB-FIX-008 AC4] ${label}: (${idadeAnos}, ${idadeMeses}) grava idade '${idade}'`, async () => {
    const tables = localTables()
    const ctx = setupClinical({
      ...localInput(),
      tables: { ...tables, pets: [{ ...tables.pets[0], idade_anos: idadeAnos, idade_meses: idadeMeses }] },
    })
    const response = await saveLocal()
    assert.equal(response.status, 200)
    const [call] = ctx.service.rpcCalls()
    assert.equal(ctx.service.rpcCalls().length, 1)
    assert.equal(call.name, 'save_local_laudo_result')
    const result = (call.args as Record<string, unknown>).p_result as { paciente: Record<string, unknown> }
    assert.deepEqual(result.paciente, {
      nome: 'Pet Sintetico', especie: 'felino', raca: 'SRD', idade, peso_kg: 4.2, tutor: 'Tutor Sintetico',
    })
  })
}

// REL-FIX-027 (B-65, AC18): descarte repetido depois de uma queda de conexão. O laudo
// já está em `erro` (o primeiro descarte chegou) e a RPC responde `already_rejected`:
// a rota não barra o laudo antes da RPC e devolve 200 com a disposição, o que sustenta
// o "rejeite de novo" do texto fixo da tela (junto do pgTAP laudo_ia_flow_behavior_test J4).
test('POST /api/laudos/[id]/review/reject [REL-FIX-027 AC18]: descarte repetido → 200 already_rejected, uma RPC com a sessão, sem log', async () => {
  const ctx = setupClinical({
    ...rejectInput(reviewLaudo({ status: 'erro' })),
    serviceRpc: () => ({ data: [{ laudo_id: IDS.laudoA, disposition: 'already_rejected' }], error: null }),
  })
  const response = await reject()
  assert.equal(response.status, 200)
  assert.deepEqual((await readJson(response)).body, { ok: true, id: IDS.laudoA, disposition: 'already_rejected' })
  assert.deepEqual(ctx.service.rpcCalls(), [{
    name: 'reject_laudo_ia_review',
    args: { p_clinic_id: IDS.clinicA, p_actor_user_id: IDS.userA, p_laudo_id: IDS.laudoA },
  }])
  assertLogsClean()
})

// ---------------------------------------------------------------------------
// REL-FIX-053 (B-100): o `code` do erro do banco só vai ao log com forma de
// código (`safeLogCode`). Um teste por ponto (P01 a P11), com os 11 casos de
// `support/db-error-code-log.ts`; status e corpo são os de hoje, medidos antes
// da troca (AC5); o log é conferido pelos argumentos crus do `console.error`.
// ---------------------------------------------------------------------------

const DB_LOOKUP_LAUDO_FAILED = { ok: false, error: 'Não foi possível verificar o laudo', code: 'LOOKUP_FAILED' }
const DB_LOCAL_TUTOR_FAILED = {
  ok: false,
  error: 'Não foi possível consultar o cadastro do tutor. Nada foi salvo nesta tentativa: tente salvar de novo.',
  code: 'LOOKUP_FAILED',
}
const DB_LOCAL_SAVE_FAILED = { ok: false, error: 'Não foi possível salvar o exame agora.', code: 'SAVE_FAILED' }

const LAUDOS_DB_CODE_POINTS: Array<[string, DbErrorCodePoint, (code: unknown) => Promise<Response>]> = [
  ['P01', { label: '[POST /api/laudos/:id/results-local] laudo lookup failed', status: 503, body: DB_LOOKUP_LAUDO_FAILED }, (code) => {
    setupClinical({ ...localInput(), tableErrors: { laudos_pdf: withDbErrorCode(sentinelError(), code) } })
    return saveLocal()
  }],
  ['P02', { label: '[POST /api/laudos/:id/results-local] pet lookup failed', status: 503, body: {
    ok: false,
    error: 'Não foi possível consultar o cadastro do paciente. Nada foi salvo nesta tentativa: tente salvar de novo.',
    code: 'LOOKUP_FAILED',
  } }, (code) => {
    setupClinical({ ...localInput(), tableErrors: { pets: withDbErrorCode(sentinelError(), code) } })
    return saveLocal()
  }],
  ['P03', { label: '[POST /api/laudos/:id/results-local] tutor lookup failed', status: 503, body: DB_LOCAL_TUTOR_FAILED }, (code) => {
    setupClinical({ ...localInput(), tableErrors: { tutores: withDbErrorCode(sentinelError(), code) } })
    return saveLocal()
  }],
  ['P04', { label: '[POST /api/laudos/:id/results-local] save failed', status: 503, body: DB_LOCAL_SAVE_FAILED }, (code) => {
    setupClinical({ ...localInput(), serviceRpc: () => ({ data: null, error: withDbErrorCode(sentinelError(), code) }) })
    return saveLocal()
  }],
  ['P05', { label: '[POST /api/laudos/:id/review] laudo lookup failed', status: 503, body: DB_LOOKUP_LAUDO_FAILED }, (code) => {
    setupClinical({ ...reviewInput(), tableErrors: { laudos_pdf: withDbErrorCode(sentinelError(), code) } })
    return review()
  }],
  ['P06', { label: '[POST /api/laudos/:id/review] RPC failed', status: 503, body: {
    ok: false, error: 'Não foi possível confirmar a revisão agora.', code: 'REVIEW_FAILED',
  } }, (code) => {
    setupClinical({ ...reviewInput(), serviceRpc: () => ({ data: null, error: withDbErrorCode(sentinelError(), code) }) })
    return review()
  }],
  ['P07', { label: '[POST /api/laudos/:id/review/reject] laudo lookup failed', status: 503, body: DB_LOOKUP_LAUDO_FAILED }, (code) => {
    setupClinical({ ...rejectInput(), tableErrors: { laudos_pdf: withDbErrorCode(sentinelError(), code) } })
    return reject()
  }],
  ['P08', { label: '[POST /api/laudos/:id/review/reject] RPC failed', status: 503, body: {
    ok: false, error: 'Não foi possível descartar a leitura agora.', code: 'REVIEW_FAILED',
  } }, (code) => {
    setupClinical({ ...rejectInput(), serviceRpc: () => ({ data: null, error: withDbErrorCode(sentinelError(), code) }) })
    return reject()
  }],
  ['P09', { label: '[POST /api/laudos/:id/abandon]', status: 500, body: {
    ok: false, error: 'Não foi possível desistir do envio do laudo agora.', code: 'DATABASE',
  } }, (code) => {
    setupClinical({ ...abandonInput, userRpc: () => ({ data: null, error: withDbErrorCode(sentinelError(), code) }) })
    return abandon()
  }],
  ['P10', { label: '[POST /api/laudos/reserve]', status: 500, body: {
    ok: false, error: 'Não foi possível reservar o envio do laudo agora.', code: 'DATABASE',
  } }, (code) => {
    setupClinical({ ...reserveInput, userRpc: () => ({ data: null, error: withDbErrorCode(sentinelError(), code) }) })
    return reserve()
  }],
  ['P11', { label: '[GET /api/laudos/:id/status] lookup failed', status: 503, body: DB_LOOKUP_LAUDO_FAILED }, (code) => {
    setupClinical({ tables: { laudos_pdf: [statusRow()] }, tableErrors: { laudos_pdf: withDbErrorCode(sentinelError(), code) } })
    return getStatus()
  }],
]

for (const [id, point, run] of LAUDOS_DB_CODE_POINTS) {
  test(`REL-FIX-053 ${id}: ${point.label} → log só com código de forma válida; status e corpo de hoje (AC2 a AC5)`, async () => {
    await assertDbErrorCodePoint(point, run)
  })
}
