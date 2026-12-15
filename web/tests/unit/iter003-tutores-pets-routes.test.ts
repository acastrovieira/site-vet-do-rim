import assert from 'node:assert/strict'
import { register } from 'node:module'
import test from 'node:test'
import {
  resetSecurityTelemetryForTests,
  setSecurityEventSinkForTests,
} from '../../src/lib/security-telemetry.ts'
import { clinicTables, createFakeSupabase, SYNTHETIC } from './support/fake-supabase.ts'

/**
 * ITER-003, AC9–AC11, D1 = (i): handlers REAIS de `tutores`, `tutores/[id]`,
 * `pets` e `pets/[id]` executados com clientes Supabase simulados (o hook de
 * módulo troca `@/lib/supabase/{server,service}` e `next/headers` por dublês).
 * Provam: autorização antes de tudo; a RPC service role só é criada/chamada
 * depois do helper e do rate limit; `clinic_id`/ator vêm da sessão; cada erro
 * do contrato das RPCs vira o HTTP decidido; nada de `details`/`hint` vaza.
 */

register('./support/route-module-hooks.mjs', import.meta.url)

const tutoresRoute = await import('../../src/app/api/tutores/route.ts')
const tutorRoute = await import('../../src/app/api/tutores/[id]/route.ts')
const petsRoute = await import('../../src/app/api/pets/route.ts')
const petRoute = await import('../../src/app/api/pets/[id]/route.ts')

type Globals = {
  __routeTestUserClient?: unknown
  __routeTestServiceClient?: unknown
  __routeTestServiceClientCalls?: number
  __routeTestCookies?: Record<string, string>
}
const globals = globalThis as Globals

const ORIGIN = 'https://app.example.test'
const CPF_VALIDO = '529.982.247-25'

type RpcError = { code?: string; message?: string; details?: string; hint?: string }

function setup(input: {
  userId?: string | null
  profileRole?: string
  memberships?: Array<{ clinic_id: string; role: string; status?: string }>
  clinics?: Array<{ id: string; status?: string }>
  cookieClinicId?: string
  rateLimit?: 'allowed' | 'limited' | 'unavailable'
  serviceRpc?: (name: string, args: Record<string, unknown> | undefined) => { data: unknown; error: RpcError | null }
}) {
  const userId = input.userId === undefined ? SYNTHETIC.userA : input.userId
  const user = createFakeSupabase({
    userId,
    tables: userId
      ? clinicTables({
        userId,
        profileRole: input.profileRole,
        memberships: input.memberships ?? [{ clinic_id: SYNTHETIC.clinicA, role: 'vet' }],
        clinics: input.clinics ?? [{ id: SYNTHETIC.clinicA }, { id: SYNTHETIC.clinicB }],
      })
      : {},
    rpc: (name) => {
      if (name !== 'consume_clinical_rate_limit') {
        return { data: null, error: { code: '42501', message: 'unexpected user rpc' } }
      }
      const state = input.rateLimit ?? 'allowed'
      if (state === 'unavailable') return { data: null, error: { code: '08006', message: 'down' } }
      return { data: [{ allowed: state === 'allowed', retry_after_seconds: 17 }], error: null }
    },
  })
  const service = createFakeSupabase({
    rpc: input.serviceRpc ?? ((name) => ({
      data: [name.endsWith('_pet')
        ? { disposition: name.startsWith('create') ? 'created' : 'updated', pet_id: SYNTHETIC.petA }
        : { disposition: name.startsWith('create') ? 'created' : 'updated', tutor_id: SYNTHETIC.tutorA }],
      error: null,
    })),
  })
  globals.__routeTestUserClient = user.client
  globals.__routeTestServiceClient = service.client
  globals.__routeTestServiceClientCalls = 0
  globals.__routeTestCookies = input.cookieClinicId ? { vetdorim_active_clinic: input.cookieClinicId } : {}
  return { user, service, serviceClientsCreated: () => globals.__routeTestServiceClientCalls ?? 0 }
}

function jsonRequest(path: string, method: 'POST' | 'PATCH', body: unknown) {
  return new Request(`${ORIGIN}${path}`, {
    method,
    headers: { 'content-type': 'application/json', origin: ORIGIN, host: 'app.example.test' },
    body: JSON.stringify(body),
  })
}

const idParams = (id: string) => ({ params: Promise.resolve({ id }) })

const events: string[] = []
function captureTelemetry() {
  events.length = 0
  resetSecurityTelemetryForTests()
  setSecurityEventSinkForTests((_severity, line) => events.push(line))
}

async function readJson(response: Response) {
  const text = await response.text()
  return { text, body: JSON.parse(text) as Record<string, unknown> }
}

const tutorBody = { nome: 'Tutor Sintetico', telefone: '11999990000', cpf: CPF_VALIDO, estado: 'sp', lgpd_aceito: true }
const petBody = { nome: 'Pet Sintetico', tutor_id: SYNTHETIC.tutorA, especie: 'Canino', peso_atual: 12.5 }

// ---------------------------------------------------------------------------
// Autorização: nada de service role, rate limit ou RPC quando nega.
// ---------------------------------------------------------------------------

test('rotas de tutores/pets: sem sessão → 401, sem rate limit e sem service role', async () => {
  captureTelemetry()
  const cases = [
    () => tutoresRoute.POST(jsonRequest('/api/tutores', 'POST', tutorBody)),
    () => tutorRoute.PATCH(jsonRequest(`/api/tutores/${SYNTHETIC.tutorA}`, 'PATCH', { nome: 'X' }), idParams(SYNTHETIC.tutorA)),
    () => petsRoute.POST(jsonRequest('/api/pets', 'POST', petBody)),
    () => petRoute.PATCH(jsonRequest(`/api/pets/${SYNTHETIC.petA}`, 'PATCH', { nome: 'X' }), idParams(SYNTHETIC.petA)),
  ]
  for (const call of cases) {
    const ctx = setup({ userId: null })
    const response = await call()
    assert.equal(response.status, 401)
    assert.equal(ctx.user.rpcCalls().length, 0)
    assert.equal(ctx.serviceClientsCreated(), 0)
  }
})

test('rotas de tutores/pets (AC11/AC13): profiles.role vet sem membership → 403 CLINIC_REQUIRED sem consumir cota', async () => {
  captureTelemetry()
  const cases = [
    () => tutoresRoute.POST(jsonRequest('/api/tutores', 'POST', tutorBody)),
    () => tutorRoute.PATCH(jsonRequest(`/api/tutores/${SYNTHETIC.tutorA}`, 'PATCH', { nome: 'X' }), idParams(SYNTHETIC.tutorA)),
    () => petsRoute.POST(jsonRequest('/api/pets', 'POST', petBody)),
    () => petRoute.PATCH(jsonRequest(`/api/pets/${SYNTHETIC.petA}`, 'PATCH', { nome: 'X' }), idParams(SYNTHETIC.petA)),
  ]
  for (const call of cases) {
    const ctx = setup({ memberships: [] })
    const response = await call()
    const { body } = await readJson(response)
    assert.equal(response.status, 403)
    assert.equal(body.code, 'CLINIC_REQUIRED')
    assert.equal(ctx.user.rpcCalls().length, 0, 'consume_clinical_rate_limit não pode ser chamado')
    assert.equal(ctx.serviceClientsCreated(), 0)
    assert.equal(ctx.service.rpcCalls().length, 0)
  }
})

test('rotas de tutores/pets (D6): membership recepcao → 403 CLINIC_REQUIRED sem RPC', async () => {
  captureTelemetry()
  const ctx = setup({ memberships: [{ clinic_id: SYNTHETIC.clinicA, role: 'recepcao' }] })
  const response = await tutoresRoute.POST(jsonRequest('/api/tutores', 'POST', tutorBody))
  assert.equal(response.status, 403)
  assert.equal((await readJson(response)).body.code, 'CLINIC_REQUIRED')
  assert.equal(ctx.serviceClientsCreated(), 0)
  assert.equal(ctx.user.rpcCalls().length, 0)

  const petCtx = setup({ memberships: [{ clinic_id: SYNTHETIC.clinicA, role: 'recepcao' }] })
  const petResponse = await petsRoute.POST(jsonRequest('/api/pets', 'POST', petBody))
  assert.equal(petResponse.status, 403)
  assert.equal(petCtx.serviceClientsCreated(), 0)
})

test('rotas de tutores/pets: vet de outra clínica com cookie da clínica A → 403; sem cookie grava na própria clínica', async () => {
  captureTelemetry()
  const denied = setup({
    userId: SYNTHETIC.userB,
    memberships: [{ clinic_id: SYNTHETIC.clinicB, role: 'vet' }],
    cookieClinicId: SYNTHETIC.clinicA,
  })
  const response = await petRoute.PATCH(
    jsonRequest(`/api/pets/${SYNTHETIC.petA}`, 'PATCH', { nome: 'X' }),
    idParams(SYNTHETIC.petA),
  )
  assert.equal(response.status, 403)
  assert.equal((await readJson(response)).body.code, 'CLINIC_REQUIRED')
  assert.equal(denied.serviceClientsCreated(), 0)

  // Sem cookie, a clínica é a da sessão (B) e a RPC decide o 404 do pet de A.
  const crossTenant = setup({
    userId: SYNTHETIC.userB,
    memberships: [{ clinic_id: SYNTHETIC.clinicB, role: 'vet' }],
    serviceRpc: () => ({ data: null, error: { code: 'P0002', message: 'pet_not_found' } }),
  })
  const notFound = await petRoute.PATCH(
    jsonRequest(`/api/pets/${SYNTHETIC.petA}`, 'PATCH', { nome: 'X' }),
    idParams(SYNTHETIC.petA),
  )
  assert.equal(notFound.status, 404)
  assert.equal((await readJson(notFound)).body.code, 'NOT_FOUND')
  const [call] = crossTenant.service.rpcCalls()
  assert.equal(call.args?.p_clinic_id, SYNTHETIC.clinicB)
  assert.equal(call.args?.p_actor_user_id, SYNTHETIC.userB)
})

test('rotas de tutores/pets: clinic_id/created_by no corpo → 400 sem RPC', async () => {
  captureTelemetry()
  for (const extra of [{ clinic_id: SYNTHETIC.clinicB }, { created_by: SYNTHETIC.userB }]) {
    const ctx = setup({})
    const response = await tutoresRoute.POST(jsonRequest('/api/tutores', 'POST', { ...tutorBody, ...extra }))
    assert.equal(response.status, 400)
    assert.equal(ctx.service.rpcCalls().length, 0)
  }
})

test('rotas de tutores/pets (QA REQ-002): nome só com invisíveis → 400 com a mensagem do campo, sem RPC', async () => {
  captureTelemetry()
  const invisible = '\u200B\u2060\uFEFF\u00AD'
  const cases = [
    () => tutoresRoute.POST(jsonRequest('/api/tutores', 'POST', { ...tutorBody, nome: invisible })),
    () => tutorRoute.PATCH(jsonRequest(`/api/tutores/${SYNTHETIC.tutorA}`, 'PATCH', { nome: invisible }), idParams(SYNTHETIC.tutorA)),
    () => petsRoute.POST(jsonRequest('/api/pets', 'POST', { ...petBody, nome: invisible })),
    () => petRoute.PATCH(jsonRequest(`/api/pets/${SYNTHETIC.petA}`, 'PATCH', { nome: invisible }), idParams(SYNTHETIC.petA)),
  ]
  for (const call of cases) {
    const ctx = setup({})
    const response = await call()
    const { body } = await readJson(response)
    assert.equal(response.status, 400)
    assert.deepEqual(body, { ok: false, error: 'Nome é obrigatório', code: 'VALIDATION' })
    assert.equal(ctx.service.rpcCalls().length, 0)
  }
})

test('rotas de tutores/pets: rate limit (429/503) acontece antes do cliente service role', async () => {
  captureTelemetry()
  const limited = setup({ rateLimit: 'limited' })
  const response = await tutoresRoute.POST(jsonRequest('/api/tutores', 'POST', tutorBody))
  assert.equal(response.status, 429)
  assert.equal(response.headers.get('retry-after'), '17')
  assert.equal(limited.serviceClientsCreated(), 0)

  const unavailable = setup({ rateLimit: 'unavailable' })
  const down = await petsRoute.POST(jsonRequest('/api/pets', 'POST', petBody))
  assert.equal(down.status, 503)
  assert.equal(unavailable.serviceClientsCreated(), 0)
})

// REL-FIX-125 (B-146, TEST-RF63-01): com o contador de cota indisponível, as quatro rotas
// deste arquivo (cadastro e edição de tutor e de paciente) respondem 503 antes de criar
// o cliente service role. O corpo é conferido inteiro de propósito (contrato exato: um
// campo a mais reprova). As RPCs do cliente do usuário são conferidas por nome e argumento
// porque o dublê devolve erro sem lançar para outra RPC: neste teste, só a lista exata
// acusa uma RPC de gravação por esse cliente ou o escopo do contador trocado.
test('rotas de tutores/pets (B-146): contador de cota indisponível → 503 RATE_LIMIT_UNAVAILABLE com o corpo exato, sem service role nem RPC de gravação', async () => {
  captureTelemetry()
  const cases: Array<[string, string, () => Promise<Response>]> = [
    ['POST /api/tutores', 'tutores_mutation', () => tutoresRoute.POST(jsonRequest('/api/tutores', 'POST', tutorBody))],
    ['PATCH /api/tutores/[id]', 'tutores_mutation', () => tutorRoute.PATCH(jsonRequest(`/api/tutores/${SYNTHETIC.tutorA}`, 'PATCH', { nome: 'Tutor Sintetico' }), idParams(SYNTHETIC.tutorA))],
    ['POST /api/pets', 'pets_mutation', () => petsRoute.POST(jsonRequest('/api/pets', 'POST', petBody))],
    ['PATCH /api/pets/[id]', 'pets_mutation', () => petRoute.PATCH(jsonRequest(`/api/pets/${SYNTHETIC.petA}`, 'PATCH', { status_paciente: 'inativo' }), idParams(SYNTHETIC.petA))],
  ]
  for (const [rotulo, scope, call] of cases) {
    const ctx = setup({ rateLimit: 'unavailable' })
    const response = await call()
    const { body } = await readJson(response)
    assert.equal(response.status, 503, rotulo)
    assert.deepEqual(body, { ok: false, error: 'Não foi possível validar o limite da operação.', code: 'RATE_LIMIT_UNAVAILABLE' }, rotulo)
    assert.equal(ctx.serviceClientsCreated(), 0, rotulo)
    assert.equal(ctx.service.rpcCalls().length, 0, rotulo)
    assert.deepEqual(ctx.user.rpcCalls(), [{ name: 'consume_clinical_rate_limit', args: { p_scope: scope } }], rotulo)
  }
})

// ---------------------------------------------------------------------------
// Sucesso: contrato das RPCs (D1 = i).
// ---------------------------------------------------------------------------

test('POST /api/tutores chama create_tutor com clínica/ator da sessão e payload fechado', async () => {
  captureTelemetry()
  const ctx = setup({})
  const response = await tutoresRoute.POST(jsonRequest('/api/tutores', 'POST', {
    ...tutorBody,
    whatsapp: '11999990000',
    notas: 'descartada como antes',
  }))
  assert.equal(response.status, 201)
  assert.deepEqual((await readJson(response)).body, { ok: true, id: SYNTHETIC.tutorA })
  assert.equal(response.headers.get('cache-control')?.includes('no-store'), true)
  assert.deepEqual(ctx.service.rpcCalls(), [{
    name: 'create_tutor',
    args: {
      p_clinic_id: SYNTHETIC.clinicA,
      p_actor_user_id: SYNTHETIC.userA,
      p_payload: {
        nome: 'Tutor Sintetico',
        telefone: '11999990000',
        email: null,
        cpf: '52998224725',
        cep: null,
        endereco: null,
        cidade: null,
        estado: 'SP',
        lgpd_aceito: true,
      },
    },
  }])
  // Rate limit do usuário antes do service role.
  assert.deepEqual(ctx.user.rpcCalls().map((call) => call.args), [{ p_scope: 'tutores_mutation' }])
})

test('POST /api/tutores sem aceite LGPD envia lgpd_aceito=false', async () => {
  captureTelemetry()
  const ctx = setup({})
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- o campo é descartado de propósito para montar o corpo sem aceite LGPD
  const { lgpd_aceito: _ignored, ...withoutConsent } = tutorBody
  const response = await tutoresRoute.POST(jsonRequest('/api/tutores', 'POST', withoutConsent))
  assert.equal(response.status, 201)
  assert.equal((ctx.service.rpcCalls()[0].args?.p_payload as Record<string, unknown>).lgpd_aceito, false)
})

test('PATCH /api/tutores/[id] envia só as chaves presentes a update_tutor', async () => {
  captureTelemetry()
  const ctx = setup({})
  const response = await tutorRoute.PATCH(
    jsonRequest(`/api/tutores/${SYNTHETIC.tutorA}`, 'PATCH', { telefone: ' 1133334444 ', email: '' }),
    idParams(SYNTHETIC.tutorA),
  )
  assert.equal(response.status, 200)
  assert.deepEqual((await readJson(response)).body, { ok: true, id: SYNTHETIC.tutorA })
  assert.deepEqual(ctx.service.rpcCalls(), [{
    name: 'update_tutor',
    args: {
      p_clinic_id: SYNTHETIC.clinicA,
      p_actor_user_id: SYNTHETIC.userA,
      p_tutor_id: SYNTHETIC.tutorA,
      p_payload: { telefone: '1133334444', email: null },
    },
  }])

  const empty = setup({})
  const emptyResponse = await tutorRoute.PATCH(
    jsonRequest(`/api/tutores/${SYNTHETIC.tutorA}`, 'PATCH', {}),
    idParams(SYNTHETIC.tutorA),
  )
  assert.equal(emptyResponse.status, 400)
  assert.equal(empty.serviceClientsCreated(), 0)
})

test('POST /api/pets chama create_pet; óbito continua 409 sem RPC', async () => {
  captureTelemetry()
  const ctx = setup({})
  const response = await petsRoute.POST(jsonRequest('/api/pets', 'POST', petBody))
  assert.equal(response.status, 201)
  assert.deepEqual((await readJson(response)).body, { ok: true, id: SYNTHETIC.petA })
  assert.deepEqual(ctx.service.rpcCalls(), [{
    name: 'create_pet',
    args: {
      p_clinic_id: SYNTHETIC.clinicA,
      p_actor_user_id: SYNTHETIC.userA,
      p_payload: {
        nome: 'Pet Sintetico',
        tutor_id: SYNTHETIC.tutorA,
        especie: 'canino',
        raca: null,
        idade_anos: null,
        idade_meses: null,
        peso_atual: 12.5,
        status_paciente: 'ativo',
      },
    },
  }])

  const death = setup({})
  const deathResponse = await petsRoute.POST(jsonRequest('/api/pets', 'POST', { ...petBody, status_paciente: 'obito' }))
  assert.equal(deathResponse.status, 409)
  assert.equal((await readJson(deathResponse)).body.code, 'DEATH_WORKFLOW_UNAVAILABLE')
  assert.equal(death.serviceClientsCreated(), 0)
})

test('PATCH /api/pets/[id] chama update_pet sem leitura prévia (a RPC trava a linha)', async () => {
  captureTelemetry()
  const ctx = setup({})
  const response = await petRoute.PATCH(
    jsonRequest(`/api/pets/${SYNTHETIC.petA}`, 'PATCH', { status_paciente: 'Alta', idade_anos: null }),
    idParams(SYNTHETIC.petA),
  )
  assert.equal(response.status, 200)
  assert.deepEqual(ctx.service.rpcCalls(), [{
    name: 'update_pet',
    args: {
      p_clinic_id: SYNTHETIC.clinicA,
      p_actor_user_id: SYNTHETIC.userA,
      p_pet_id: SYNTHETIC.petA,
      p_payload: { idade_anos: null, status_paciente: 'alta' },
      p_expected_status: null,
    },
  }])
  assert.equal(
    ctx.user.calls.some((call) => call.kind === 'from' && (call.table === 'pets' || call.table === 'tutores')),
    false,
    'a rota não lê nem grava pets/tutores pelo cliente do usuário',
  )
})

// ---------------------------------------------------------------------------
// LAB-FIX-011 (B-29, REQ-LF-04): o peso pela API aceita no máximo 3 casas.
// O corpo vai como texto JSON cru: formas como `4.1000`, `4.125e0` e `1e-2`
// sumiriam num `JSON.stringify` e o caso não testaria nada.
// ---------------------------------------------------------------------------

const PESO_CASAS = { ok: false, error: 'Peso atual aceita no máximo 3 casas decimais', code: 'VALIDATION' }
const PESO_INVALIDO = { ok: false, error: 'Peso atual inválido', code: 'VALIDATION' }

function rawJsonRequest(path: string, method: 'POST' | 'PATCH', text: string) {
  return new Request(`${ORIGIN}${path}`, {
    method,
    headers: { 'content-type': 'application/json', origin: ORIGIN, host: 'app.example.test' },
    body: text,
  })
}

const PESO_ROUTES = {
  POST: {
    ok: 201,
    rpc: 'create_pet',
    call: (pesoRaw: string) => petsRoute.POST(rawJsonRequest(
      '/api/pets',
      'POST',
      `{"nome":"Pet Sintetico","tutor_id":"${SYNTHETIC.tutorA}","especie":"Canino","peso_atual":${pesoRaw}}`,
    )),
  },
  PATCH: {
    ok: 200,
    rpc: 'update_pet',
    call: (pesoRaw: string) => petRoute.PATCH(
      rawJsonRequest(`/api/pets/${SYNTHETIC.petA}`, 'PATCH', `{"peso_atual":${pesoRaw}}`),
      idParams(SYNTHETIC.petA),
    ),
  },
} as const

async function assertPesoAceito(pesoRaw: string, expected: number | null) {
  for (const [method, route] of Object.entries(PESO_ROUTES)) {
    captureTelemetry()
    const ctx = setup({})
    const response = await route.call(pesoRaw)
    const label = `${method} peso_atual=${pesoRaw}`
    assert.equal(response.status, route.ok, label)
    const calls = ctx.service.rpcCalls()
    assert.equal(calls.length, 1, label)
    assert.equal(calls[0].name, route.rpc, label)
    const payload = (calls[0].args as { p_payload: Record<string, unknown> }).p_payload
    assert.ok(Object.hasOwn(payload, 'peso_atual'), `${label}: peso no payload`)
    assert.equal(payload.peso_atual, expected, `${label}: a RPC recebe o número como o JSON.parse o leu`)
  }
}

async function assertPesoRecusado(pesoRaw: string, expected: typeof PESO_CASAS | typeof PESO_INVALIDO) {
  for (const [method, route] of Object.entries(PESO_ROUTES)) {
    captureTelemetry()
    const ctx = setup({})
    const response = await route.call(pesoRaw)
    const label = `${method} peso_atual=${pesoRaw}`
    assert.equal(response.status, 400, label)
    const { text, body } = await readJson(response)
    assert.deepEqual(body, expected, label)
    assert.equal(text.includes(pesoRaw), false, `${label}: a resposta não ecoa o valor enviado`)
    assert.equal(ctx.service.rpcCalls().length, 0, `${label}: ${route.rpc} não é chamada`)
    assert.equal(ctx.serviceClientsCreated(), 0, `${label}: sem service role`)
  }
}

test('POST /api/pets com peso_atual 4.1255 → 400 "aceita no máximo 3 casas decimais" e create_pet não é chamada (LAB-FIX-011 AC1)', async () => {
  captureTelemetry()
  const ctx = setup({})
  const response = await PESO_ROUTES.POST.call('4.1255')
  assert.equal(response.status, 400)
  assert.deepEqual((await readJson(response)).body, PESO_CASAS)
  assert.equal(ctx.service.rpcCalls().length, 0)
  assert.equal(ctx.serviceClientsCreated(), 0)
})

test('PATCH /api/pets/[id] com peso_atual 4.1255 → 400 "aceita no máximo 3 casas decimais" e update_pet não é chamada (LAB-FIX-011 AC2)', async () => {
  captureTelemetry()
  const ctx = setup({})
  const response = await PESO_ROUTES.PATCH.call('4.1255')
  assert.equal(response.status, 400)
  assert.deepEqual((await readJson(response)).body, PESO_CASAS)
  assert.equal(ctx.service.rpcCalls().length, 0)
  assert.equal(ctx.serviceClientsCreated(), 0)
})

test('peso com até 3 casas, inclusive em formas textuais que o JSON.parse reduz, segue aceito no POST e no PATCH (LAB-FIX-011 AC3)', async () => {
  const cases: Array<[string, number]> = [
    ['4.125', 4.125],
    ['4.1', 4.1],
    ['4.1000', 4.1],
    ['4.1250', 4.125],
    ['4.125e0', 4.125],
    ['41.25e-1', 4.125],
    ['0.01', 0.01],
    ['1e-2', 0.01],
    ['249.999', 249.999],
    ['250', 250],
    ['12.5', 12.5],
  ]
  for (const [raw, expected] of cases) await assertPesoAceito(raw, expected)
})

test('peso com a quarta casa diferente de zero → 400 de casas no POST e no PATCH, sem RPC (LAB-FIX-011 AC4, AC12)', async () => {
  for (const raw of ['4.1255', '4.1255e0', '0.0105', '1.0005', '249.9995', '4.12499999999999']) {
    await assertPesoRecusado(raw, PESO_CASAS)
  }
})

test('peso de até 3 casas com representação binária inexata é aceito (regra Number(v.toFixed(3)) === v) (LAB-FIX-011 AC5)', async () => {
  for (const [raw, expected] of [['4.35', 4.35], ['12.345', 12.345], ['1.005', 1.005], ['8.675', 8.675]] as const) {
    await assertPesoAceito(raw, expected)
  }
})

test('peso como texto segue "Peso atual inválido"; fora da faixa, com ou sem casas demais, também; null segue válido (LAB-FIX-011 AC6, AC7)', async () => {
  await assertPesoRecusado('"4.5"', PESO_INVALIDO)
  for (const raw of ['0', '-1', '0.001', '1e21', '0.0049', '250.0001', '250.0004', '1e-7']) {
    await assertPesoRecusado(raw, PESO_INVALIDO)
  }
  // POST sem peso grava null; PATCH com null limpa o peso.
  await assertPesoAceito('null', null)
})

// ---------------------------------------------------------------------------
// Mapeamento de erros do contrato (Registro da Onda 1).
// ---------------------------------------------------------------------------

const ERROR_CASES: Array<{
  error: RpcError
  status: number
  code: string
  routes?: Array<'tutorCreate' | 'tutorUpdate' | 'petCreate' | 'petUpdate'>
}> = [
  { error: { code: 'P0002', message: 'clinic_not_found' }, status: 403, code: 'CLINIC_REQUIRED', routes: ['tutorCreate', 'petCreate'] },
  { error: { code: 'P0002', message: 'tutor_not_found' }, status: 404, code: 'NOT_FOUND' },
  { error: { code: 'P0002', message: 'pet_not_found' }, status: 404, code: 'NOT_FOUND', routes: ['petUpdate'] },
  { error: { code: '22023', message: 'invalid_request' }, status: 400, code: 'VALIDATION' },
  { error: { code: '22023', message: 'unknown_field', details: 'campo_x' }, status: 400, code: 'VALIDATION' },
  { error: { code: '22023', message: 'forbidden_field', details: 'clinic_id' }, status: 400, code: 'VALIDATION' },
  { error: { code: '22023', message: 'invalid_field', details: 'email' }, status: 400, code: 'VALIDATION' },
  { error: { code: '22023', message: 'empty_update' }, status: 400, code: 'VALIDATION', routes: ['tutorUpdate', 'petUpdate'] },
  { error: { code: '22023', message: 'death_workflow_required' }, status: 409, code: 'DEATH_WORKFLOW_UNAVAILABLE', routes: ['petCreate', 'petUpdate'] },
  { error: { code: '23514', message: 'field_too_long', details: 'cidade' }, status: 400, code: 'VALIDATION' },
  { error: { code: '23503', message: 'insert or update violates foreign key constraint', details: 'Key (tutor_id)=(x)' }, status: 400, code: 'VALIDATION', routes: ['petUpdate'] },
  { error: { code: '23505', message: 'duplicate key value', details: 'Key (cpf)=(52998224725)' }, status: 409, code: 'CONFLICT', routes: ['tutorCreate', 'tutorUpdate'] },
  { error: { code: 'P0001', message: 'state_conflict' }, status: 409, code: 'STATE_CONFLICT', routes: ['petUpdate'] },
  { error: { code: 'P0001', message: 'death_status_immutable' }, status: 409, code: 'DEATH_STATUS_IMMUTABLE', routes: ['petUpdate'] },
  { error: { code: '42501', message: 'service_role_required' }, status: 500, code: 'INTERNAL' },
  { error: { code: '42501', message: 'permission denied for function create_tutor' }, status: 500, code: 'INTERNAL' },
  { error: { code: 'XX000', message: 'unexpected', details: 'detalhe-secreto-x', hint: 'dica-secreta-y' }, status: 500, code: 'DATABASE' },
]

const ROUTE_CALLS = {
  tutorCreate: () => tutoresRoute.POST(jsonRequest('/api/tutores', 'POST', tutorBody)),
  tutorUpdate: () => tutorRoute.PATCH(
    jsonRequest(`/api/tutores/${SYNTHETIC.tutorA}`, 'PATCH', { nome: 'Novo' }),
    idParams(SYNTHETIC.tutorA),
  ),
  petCreate: () => petsRoute.POST(jsonRequest('/api/pets', 'POST', petBody)),
  petUpdate: () => petRoute.PATCH(
    jsonRequest(`/api/pets/${SYNTHETIC.petA}`, 'PATCH', { tutor_id: SYNTHETIC.tutorA }),
    idParams(SYNTHETIC.petA),
  ),
} as const

test('erros das RPCs viram o HTTP do contrato, sem repassar details/hint nem dado do pedido', async () => {
  const originalError = console.error
  const logged: string[] = []
  console.error = (...args: unknown[]) => logged.push(JSON.stringify(args))
  try {
    for (const errorCase of ERROR_CASES) {
      const routes = errorCase.routes ?? (Object.keys(ROUTE_CALLS) as Array<keyof typeof ROUTE_CALLS>)
      for (const route of routes) {
        captureTelemetry()
        setup({ serviceRpc: () => ({ data: null, error: errorCase.error }) })
        const response = await ROUTE_CALLS[route]()
        const { text, body } = await readJson(response)
        const label = `${route} ${errorCase.error.code} ${errorCase.error.message}`
        assert.equal(response.status, errorCase.status, label)
        assert.equal(body.code, errorCase.code, label)
        assert.equal(body.ok, false, label)
        for (const secret of ['campo_x', 'detalhe-secreto-x', 'dica-secreta-y', '52998224725', 'Key (', 'permission denied']) {
          assert.doesNotMatch(text, new RegExp(secret.replace(/[()]/g, '\\$&')), `${label}: resposta vazou ${secret}`)
        }
        if (errorCase.error.code === '42501') {
          assert.ok(
            events.some((line) => line.includes('"event":"privileged_rpc_denied"')),
            `${label}: evento de configuração do servidor`,
          )
        }
      }
    }
  } finally {
    console.error = originalError
  }
  const joined = logged.join('\n')
  for (const secret of ['campo_x', 'detalhe-secreto-x', 'dica-secreta-y', '52998224725', 'Tutor Sintetico', 'Key (']) {
    assert.doesNotMatch(joined, new RegExp(secret.replace(/[()]/g, '\\$&')), `log vazou ${secret}`)
  }
})

test('RPC sem linha devolvida → 500 DATABASE (nunca 2xx sem id)', async () => {
  captureTelemetry()
  setup({ serviceRpc: () => ({ data: [], error: null }) })
  const response = await tutoresRoute.POST(jsonRequest('/api/tutores', 'POST', tutorBody))
  assert.equal(response.status, 500)
  assert.equal((await readJson(response)).body.code, 'DATABASE')
})
