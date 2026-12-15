import assert from 'node:assert/strict'
import { register } from 'node:module'
import { afterEach, beforeEach, test } from 'node:test'
import {
  assertLogsClean,
  assertNoInternalDetail,
  assertNothingWritten,
  EVIL_ORIGIN,
  hasEvent,
  idParams,
  IDS,
  jsonRequest,
  readJson,
  resetRouteTestState,
  restoreRouteTestState,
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
 * ITER-004, AC5: handler REAL de `POST /api/pets/[id]/obito` (classe
 * "Clínica: mutação" da estratégia §4.1). O registro é a RPC service role
 * `record_pet_death`, chamada só depois de sessão, clínica ativa, CSRF, cota,
 * corpo válido, paciente da clínica e confirmação do nome.
 */

register('./support/route-module-hooks.mjs', import.meta.url)

const obitoRoute = await import('../../src/app/api/pets/[id]/obito/route.ts')

beforeEach(resetRouteTestState)
afterEach(restoreRouteTestState)

const PET_NAME = 'Pet Sintetico'
const deathBody = {
  data_obito: '2025-06-01',
  motivo: 'Doenca renal cronica terminal',
  observacoes: 'Observacao sintetica',
  confirm_pet_name: PET_NAME,
}
const petRow = (clinicId: string = IDS.clinicA, status = 'ativo') => ({
  id: IDS.petA,
  clinic_id: clinicId,
  nome: PET_NAME,
  status_paciente: status,
})
const okRpc = () => ({
  data: [{
    pet_id: IDS.petA,
    event_id: IDS.eventA,
    data_obito: '2025-06-01',
    triagens_encerradas: 2,
    follow_ups_cancelados: 1,
  }],
  error: null,
})

function setup(input: ClinicalSetupInput = {}) {
  return setupClinical({ tables: { pets: [petRow()] }, serviceRpc: okRpc, ...input })
}

const post = (body: unknown = deathBody, options: Parameters<typeof jsonRequest>[3] = {}, id: string = IDS.petA) =>
  obitoRoute.POST(jsonRequest(`/api/pets/${id}/obito`, 'POST', body, options), idParams(id))

test('POST /api/pets/[id]/obito: sem sessão → 401 sem cota nem escrita', async () => {
  for (const input of [{ userId: null }, { authError: new Error('jwt expired') }] as ClinicalSetupInput[]) {
    const ctx = setup(input)
    const response = await post()
    assert.equal(response.status, 401)
    assert.equal((await readJson(response)).body.code, 'UNAUTHENTICATED')
    assert.deepEqual(ctx.rateLimitCalls(), [])
    assertNothingWritten(ctx)
  }
})

test('POST /api/pets/[id]/obito: sem membership clínica (nenhuma ou recepcao) → 403 CLINIC_REQUIRED sem cota', async () => {
  for (const memberships of [[], [{ clinic_id: IDS.clinicA, role: 'recepcao' }]]) {
    const ctx = setup({ memberships })
    const response = await post()
    assert.equal(response.status, 403)
    assert.equal((await readJson(response)).body.code, 'CLINIC_REQUIRED')
    assert.deepEqual(ctx.rateLimitCalls(), [])
    assert.equal(ctx.user.fromCalls('pets').length, 0)
    assertNothingWritten(ctx)
  }
})

test('POST /api/pets/[id]/obito: outra clínica → cookie sem membership 403; paciente de outra clínica 404 sem RPC', async () => {
  const cookieCtx = setup({ cookieClinicId: IDS.clinicB })
  const denied = await post()
  assert.equal(denied.status, 403)
  assert.equal((await readJson(denied)).body.code, 'CLINIC_REQUIRED')
  assertNothingWritten(cookieCtx)

  // Usuário B, membro só da clínica B, tenta registrar o óbito do paciente de A.
  const crossCtx = setup({
    userId: IDS.userB,
    memberships: [{ clinic_id: IDS.clinicB, role: 'vet' }],
    tables: { pets: [petRow(IDS.clinicA)] },
  })
  const notFound = await post()
  assert.equal(notFound.status, 404)
  assert.equal((await readJson(notFound)).body.code, 'NOT_FOUND')
  const [lookup] = crossCtx.user.fromCalls('pets')
  assert.deepEqual(lookup.filters, [['eq', 'id', IDS.petA], ['eq', 'clinic_id', IDS.clinicB]])
  assertNothingWritten(crossCtx)
})

test('POST /api/pets/[id]/obito: origem cruzada → 403 CSRF_REJECTED antes da cota', async () => {
  for (const options of [{ origin: EVIL_ORIGIN }, { secFetchSite: 'cross-site' }, { origin: 'null' }]) {
    const ctx = setup()
    const response = await post(deathBody, options)
    assert.equal(response.status, 403, JSON.stringify(options))
    assert.equal((await readJson(response)).body.code, 'CSRF_REJECTED')
    assert.deepEqual(ctx.rateLimitCalls(), [])
    assertNothingWritten(ctx)
  }
})

test('POST /api/pets/[id]/obito: entrada inválida → 400/415 sem RPC', async () => {
  const notUuid = setup()
  const badId = await post(deathBody, {}, 'nao-e-uuid')
  assert.equal(badId.status, 400)
  assert.equal(notUuid.user.calls.length, 0, 'id inválido é recusado antes de qualquer consulta')

  const invalidBodies: Array<[string, unknown]> = [
    ['clinic_id no corpo', { ...deathBody, clinic_id: IDS.clinicB }],
    ['data fora do formato', { ...deathBody, data_obito: '01/06/2025' }],
    ['data futura', { ...deathBody, data_obito: '2999-01-01' }],
    ['motivo curto', { ...deathBody, motivo: 'ab' }],
    ['sem confirmação', { ...deathBody, confirm_pet_name: undefined }],
    ['nome não confere', { ...deathBody, confirm_pet_name: 'Outro Pet' }],
    ['array', [deathBody]],
  ]
  for (const [label, body] of invalidBodies) {
    const ctx = setup()
    const response = await post(body)
    assert.equal(response.status, 400, label)
    assert.equal((await readJson(response)).body.code, 'VALIDATION', label)
    assertNothingWritten(ctx, label)
  }

  const malformed = setup()
  const malformedResponse = await post(undefined, { rawBody: '{"data_obito":' })
  assert.equal(malformedResponse.status, 400)
  assertNothingWritten(malformed)

  const wrongType = setup()
  const wrongTypeResponse = await post(undefined, { rawBody: 'x', contentType: 'text/plain' })
  assert.equal(wrongTypeResponse.status, 415)
  assert.equal((await readJson(wrongTypeResponse)).body.code, 'UNSUPPORTED_MEDIA_TYPE')
  assertNothingWritten(wrongType)
})

test('POST /api/pets/[id]/obito: caminho feliz chama record_pet_death com clínica e ator da sessão', async () => {
  const ctx = setup()
  const response = await post({ ...deathBody, confirm_pet_name: `  ${PET_NAME} ` })
  assert.equal(response.status, 200)
  assert.match(response.headers.get('cache-control') ?? '', /no-store/)
  assert.deepEqual((await readJson(response)).body, {
    ok: true,
    id: IDS.petA,
    eventId: IDS.eventA,
    dataObito: '2025-06-01',
    triagensEncerradas: 2,
    followUpsCancelados: 1,
  })
  assert.deepEqual(ctx.rateLimitCalls(), [{ p_scope: 'pets_mutation' }])
  assert.deepEqual(ctx.user.fromCalls('pets')[0].filters, [['eq', 'id', IDS.petA], ['eq', 'clinic_id', IDS.clinicA]])
  assert.equal(ctx.serviceClientsCreated(), 1)
  assert.deepEqual(ctx.service.rpcCalls(), [{
    name: 'record_pet_death',
    args: {
      p_clinic_id: IDS.clinicA,
      p_actor_user_id: IDS.userA,
      p_pet_id: IDS.petA,
      p_data_obito: '2025-06-01',
      p_motivo: 'Doenca renal cronica terminal',
      p_observacoes: 'Observacao sintetica',
    },
  }])
})

test('POST /api/pets/[id]/obito: com duas clínicas, o cookie escolhe a clínica (B) e a RPC recebe B', async () => {
  const ctx = setup({
    memberships: [{ clinic_id: IDS.clinicA, role: 'vet' }, { clinic_id: IDS.clinicB, role: 'clinic_admin' }],
    cookieClinicId: IDS.clinicB,
    tables: { pets: [petRow(IDS.clinicB)] },
  })
  const response = await post()
  assert.equal(response.status, 200)
  assert.equal(ctx.service.rpcCalls()[0].args?.p_clinic_id, IDS.clinicB)
})

test('POST /api/pets/[id]/obito: paciente já em óbito → 409 sem RPC', async () => {
  const ctx = setup({ tables: { pets: [petRow(IDS.clinicA, 'obito')] } })
  const response = await post()
  assert.equal(response.status, 409)
  assert.equal((await readJson(response)).body.code, 'STATE_CONFLICT')
  assertNothingWritten(ctx)
})

test('POST /api/pets/[id]/obito: falha na leitura do paciente → 500 DATABASE ou 403 RLS_DENIED, sem detalhe interno', async () => {
  const dbCtx = setup({ tableErrors: { pets: sentinelError() } })
  const dbFailure = await post()
  assert.equal(dbFailure.status, 500)
  const dbText = await dbFailure.text()
  assert.equal(JSON.parse(dbText).code, 'DATABASE')
  assertNoInternalDetail(dbText)
  assertNothingWritten(dbCtx)

  const rlsCtx = setup({ tableErrors: { pets: sentinelError('42501') } })
  const rls = await post()
  assert.equal(rls.status, 403)
  const rlsText = await rls.text()
  assert.equal(JSON.parse(rlsText).code, 'RLS_DENIED')
  assertNoInternalDetail(rlsText)
  assert.ok(hasEvent('rls_denied', 'RLS_DENIED'))
  assertNothingWritten(rlsCtx)
  assertLogsClean([PET_NAME])
})

test('POST /api/pets/[id]/obito: erros da RPC viram o HTTP do contrato, sem detalhe interno', async () => {
  const cases: Array<{ error: ReturnType<typeof sentinelError> | null; data?: unknown; status: number; code: string; rlsEvent?: boolean }> = [
    { error: sentinelError(), status: 500, code: 'DATABASE' },
    { error: null, data: [], status: 500, code: 'DATABASE' },
    { error: { ...sentinelError('P0001'), message: 'pet_already_deceased' }, status: 409, code: 'STATE_CONFLICT' },
    { error: { ...sentinelError('P0002'), message: 'pet_not_found' }, status: 404, code: 'NOT_FOUND' },
    { error: { ...sentinelError('22023'), message: 'invalid_death_date' }, status: 400, code: 'VALIDATION' },
    { error: { ...sentinelError('42501'), message: 'actor_not_authorized' }, status: 403, code: 'FORBIDDEN', rlsEvent: true },
    { error: sentinelError('42501'), status: 500, code: 'DATABASE', rlsEvent: true },
  ]
  for (const item of cases) {
    resetRouteTestState()
    setup({ serviceRpc: () => ({ data: item.data ?? null, error: item.error }) })
    const response = await post()
    const label = `${item.error?.code} ${item.error?.message}`
    assert.equal(response.status, item.status, label)
    const text = await response.text()
    assert.equal(JSON.parse(text).code, item.code, label)
    assertNoInternalDetail(text, label)
    assert.equal(hasEvent('rls_denied'), item.rlsEvent === true, `${label}: evento rls_denied`)
    assertLogsClean([PET_NAME, 'Doenca renal'])
  }
})

test('POST /api/pets/[id]/obito: cota negada → 429 com Retry-After; contador indisponível → 503; nada lido nem escrito', async () => {
  const limited = setup({ rateLimit: 'limited' })
  const limitedResponse = await post()
  assert.equal(limitedResponse.status, 429)
  assert.equal(limitedResponse.headers.get('retry-after'), '17')
  assert.equal(limited.user.fromCalls('pets').length, 0)
  assertNothingWritten(limited)

  const unavailable = setup({ rateLimit: 'unavailable' })
  const unavailableResponse = await post()
  assert.equal(unavailableResponse.status, 503)
  const text = await unavailableResponse.text()
  assert.equal(JSON.parse(text).code, 'RATE_LIMIT_UNAVAILABLE')
  // REL-FIX-097 (AC8): o texto que o modal do óbito mostra nesse caso.
  assert.equal(JSON.parse(text).error, 'Não foi possível validar o limite da operação.')
  assertNoInternalDetail(text)
  assertNothingWritten(unavailable)
})

// REL-FIX-097 (AC8): a autorização indisponível também recusa antes de gravar,
// sem consumir cota; o modal do óbito não trava nesse código.
test('POST /api/pets/[id]/obito: autorização indisponível (profiles, clinic_memberships ou clinics) → 503 AUTHORIZATION_UNAVAILABLE com o texto da rota, sem cota nem escrita', async () => {
  for (const table of ['profiles', 'clinic_memberships', 'clinics']) {
    resetRouteTestState()
    const ctx = setup({ tableErrors: { [table]: { code: '08006', message: 'connection failure' } } })
    const response = await post()
    assert.equal(response.status, 503, table)
    const text = await response.text()
    assert.equal(JSON.parse(text).code, 'AUTHORIZATION_UNAVAILABLE', table)
    assert.equal(JSON.parse(text).error, 'Não foi possível validar a autorização', table)
    assertNoInternalDetail(text, table)
    assert.deepEqual(ctx.rateLimitCalls(), [], table)
    assert.equal(ctx.user.fromCalls('pets').length, 0, table)
    assertNothingWritten(ctx, table)
  }
})

// ---------------------------------------------------------------------------
// REL-FIX-053 (B-100): o `code` do erro do banco só vai ao log com forma de
// código (`safeLogCode`). Um teste por ponto (P12 e P13), com os 11 casos de
// `support/db-error-code-log.ts`; status e corpo são os de hoje, medidos antes
// da troca (AC5); o log é conferido pelos argumentos crus do `console.error`.
// As comparações com '42501' da rota não são log e ficam fora (nenhum caso
// usa esse código).
// ---------------------------------------------------------------------------

const OBITO_DB_CODE_POINTS: Array<[string, DbErrorCodePoint, (code: unknown) => Promise<Response>]> = [
  ['P12', { label: '[POST /api/pets/:id/obito] Pet lookup failed', status: 500, body: {
    ok: false, error: 'Não foi possível confirmar o paciente.', code: 'DATABASE',
  } }, (code) => {
    setup({ tableErrors: { pets: withDbErrorCode(sentinelError(), code) } })
    return post()
  }],
  ['P13', { label: '[POST /api/pets/:id/obito] RPC failed', status: 500, body: {
    ok: false, error: 'Não foi possível concluir o registro transacional de óbito.', code: 'DATABASE',
  } }, (code) => {
    setup({ serviceRpc: () => ({ data: null, error: withDbErrorCode(sentinelError(), code) }) })
    return post()
  }],
]

for (const [id, point, run] of OBITO_DB_CODE_POINTS) {
  test(`REL-FIX-053 ${id}: ${point.label} → log só com código de forma válida; status e corpo de hoje (AC2 a AC5)`, async () => {
    await assertDbErrorCodePoint(point, run)
  })
}
