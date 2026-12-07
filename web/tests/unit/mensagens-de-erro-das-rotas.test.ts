/**
 * REL-FIX-022 (B-63, parte 2 da B-59): mensagens de erro escritas dentro das
 * rotas de `src/app/api/**` com acento, sem mudar status, `code`, ordem,
 * log, cabeçalho nem pontuação (AC1 a AC3, AC5 a AC7).
 *
 * Todos os textos esperados foram escritos à mão neste arquivo a partir dos
 * ACs da story (nunca importados nem lidos do código de produção). Cada um dos
 * pontos tem um caso próprio **na sua rota**: o mesmo texto repetido em outra
 * rota (cópia) tem outro caso, para que desacentuar uma só cópia derrube um
 * teste. Comparação sempre do status e do corpo inteiro (`deepEqual`).
 * Dados 100% sintéticos, sem PII. A rota `auth/redefinir-senha/concluir` (R8)
 * tem arquivo próprio: `auth-redefinir-senha-concluir.test.ts`.
 */
import assert from 'node:assert/strict'
import { register } from 'node:module'
import { afterEach, beforeEach, test } from 'node:test'
import {
  assertLogsClean,
  assertNoInternalDetail,
  assertNothingWritten,
  getRequest,
  idParams,
  IDS,
  jsonRequest,
  logs,
  petIdParams,
  readJson,
  resetRouteTestState,
  restoreRouteTestState,
  sentinelError,
  setCookies,
  setupClinical,
  type ClinicalSetupInput,
} from './support/route-test-harness.ts'

register('./support/route-module-hooks.mjs', import.meta.url)

const reviewRoute = await import('../../src/app/api/laudos/[id]/review/route.ts')
const rejectRoute = await import('../../src/app/api/laudos/[id]/review/reject/route.ts')
const abandonRoute = await import('../../src/app/api/laudos/[id]/abandon/route.ts')
const statusRoute = await import('../../src/app/api/laudos/[id]/status/route.ts')
const reserveRoute = await import('../../src/app/api/laudos/reserve/route.ts')
const resultsLocalRoute = await import('../../src/app/api/laudos/[id]/results-local/route.ts')
const manualExamRoute = await import('../../src/app/api/lab/pacientes/[petId]/exames-manuais/route.ts')
const activeClinicRoute = await import('../../src/app/api/lab/active-clinic/route.ts')
const petsRoute = await import('../../src/app/api/pets/route.ts')
const petRoute = await import('../../src/app/api/pets/[id]/route.ts')
const tutoresRoute = await import('../../src/app/api/tutores/route.ts')
const tutorRoute = await import('../../src/app/api/tutores/[id]/route.ts')

beforeEach(resetRouteTestState)
afterEach(restoreRouteTestState)

/** Status e corpo inteiro iguais aos esperados (texto escrito à mão). */
async function assertErro(response: Response, status: number, error: string, code: string, label = error) {
  const { text, body } = await readJson(response)
  assert.deepEqual({ status: response.status, body }, { status, body: { ok: false, error, code } }, label)
  assert.equal(text.normalize('NFC'), text, `${label}: corpo fora de NFC`)
  return text
}

const canonicalPath = (clinicId: string = IDS.clinicA) => `clinics/${clinicId}/laudos/${IDS.laudoA}/original.pdf`

// ===========================================================================
// AC1 — laudos: R1 `review`, R2 `review/reject`, R3 `abandon`, R4 `status`, R5 `reserve`
// ===========================================================================

const reviewLaudo = (input: { clinicId?: string; status?: string } = {}) => ({
  id: IDS.laudoA,
  clinic_id: input.clinicId ?? IDS.clinicA,
  vet_id: IDS.userA,
  created_by: IDS.userA,
  status: input.status ?? 'aguardando_revisao',
  resultado_ia: { paciente: { nome: 'Pet Sintetico', especie: 'canino' }, bioquimica: { creatinina: 2.0 } },
})
const reviewBody = {
  values: { creatinina: 2.1 },
  units: { creatinina: 'mg/dL' },
  laboratory: 'Lab Sintetico',
  collectionDate: '2025-08-23',
  resultDate: '2025-08-24',
}
const laudoInput = (laudo = reviewLaudo()): ClinicalSetupInput => ({
  tables: { laudos_pdf: [laudo] },
  serviceRpc: () => ({ data: [{ laudo_id: IDS.laudoA, disposition: 'confirmed' }], error: null }),
})
const review = (id: string = IDS.laudoA) =>
  reviewRoute.POST(jsonRequest(`/api/laudos/${id}/review`, 'POST', reviewBody), idParams(id))
const reject = (id: string = IDS.laudoA) =>
  rejectRoute.POST(jsonRequest(`/api/laudos/${id}/review/reject`, 'POST'), idParams(id))
const abandon = (id: string = IDS.laudoA) =>
  abandonRoute.POST(jsonRequest(`/api/laudos/${id}/abandon`, 'POST'), idParams(id))
const getStatus = (id: string = IDS.laudoA) =>
  statusRoute.GET(getRequest(`/api/laudos/${id}/status`), idParams(id))

test('AC1 R1.1: review com id que não é UUID → 400 "Laudo inválido" VALIDATION, antes de qualquer consulta', async () => {
  const ctx = setupClinical(laudoInput())
  await assertErro(await review('nao-uuid'), 400, 'Laudo inválido', 'VALIDATION')
  assert.equal(ctx.user.calls.length, 0)
  assertNothingWritten(ctx)
})

test('AC1 R1.2: review com erro de leitura → 503 "Não foi possível verificar o laudo" LOOKUP_FAILED', async () => {
  const ctx = setupClinical({ ...laudoInput(), tableErrors: { laudos_pdf: sentinelError() } })
  const text = await assertErro(await review(), 503, 'Não foi possível verificar o laudo', 'LOOKUP_FAILED')
  assertNoInternalDetail(text)
  assertNothingWritten(ctx)
})

test('AC1 R1.3: review de laudo de outra clínica → 404 "Laudo não encontrado" NOT_FOUND', async () => {
  const ctx = setupClinical(laudoInput(reviewLaudo({ clinicId: IDS.clinicB })))
  await assertErro(await review(), 404, 'Laudo não encontrado', 'NOT_FOUND')
  assertNothingWritten(ctx)
})

test('AC1 R1.4: review de laudo pendente → 409 "Este laudo não está aguardando revisão" STATE_CONFLICT', async () => {
  const ctx = setupClinical(laudoInput(reviewLaudo({ status: 'pendente' })))
  await assertErro(await review(), 409, 'Este laudo não está aguardando revisão', 'STATE_CONFLICT')
  assertNothingWritten(ctx)
})

test('AC1 R2.1: review/reject com id que não é UUID → 400 "Laudo inválido" VALIDATION', async () => {
  const ctx = setupClinical(laudoInput())
  await assertErro(await reject('nao-uuid'), 400, 'Laudo inválido', 'VALIDATION')
  assert.equal(ctx.user.calls.length, 0)
})

test('AC1 R2.2: review/reject com erro de leitura → 503 "Não foi possível verificar o laudo" LOOKUP_FAILED', async () => {
  const ctx = setupClinical({ ...laudoInput(), tableErrors: { laudos_pdf: sentinelError() } })
  const text = await assertErro(await reject(), 503, 'Não foi possível verificar o laudo', 'LOOKUP_FAILED')
  assertNoInternalDetail(text)
  assertNothingWritten(ctx)
})

test('AC1 R2.3: review/reject de laudo de outra clínica → 404 "Laudo não encontrado" NOT_FOUND', async () => {
  const ctx = setupClinical(laudoInput(reviewLaudo({ clinicId: IDS.clinicB })))
  await assertErro(await reject(), 404, 'Laudo não encontrado', 'NOT_FOUND')
  assertNothingWritten(ctx)
})

test('AC1 R3.1: abandon com id que não é UUID → 400 "Laudo inválido" VALIDATION', async () => {
  const ctx = setupClinical()
  await assertErro(await abandon('nao-uuid'), 400, 'Laudo inválido', 'VALIDATION')
  assert.equal(ctx.user.calls.length, 0)
  assertNothingWritten(ctx)
})

test('AC1 R4.1: status com id que não é UUID → 400 "Laudo inválido" VALIDATION', async () => {
  const ctx = setupClinical()
  await assertErro(await getStatus('nao-uuid'), 400, 'Laudo inválido', 'VALIDATION')
  assert.equal(ctx.user.calls.length, 0)
})

test('AC1 R4.2: status com erro de leitura → 503 "Não foi possível verificar o laudo" LOOKUP_FAILED', async () => {
  setupClinical({ tableErrors: { laudos_pdf: sentinelError() } })
  const text = await assertErro(await getStatus(), 503, 'Não foi possível verificar o laudo', 'LOOKUP_FAILED')
  assertNoInternalDetail(text)
  assertLogsClean()
})

test('AC1 R4.3: status de laudo de outra clínica → 404 "Laudo não encontrado" NOT_FOUND', async () => {
  setupClinical({
    tables: {
      laudos_pdf: [{ id: IDS.laudoA, clinic_id: IDS.clinicB, status: 'erro', erro_ia: null, storage_path: canonicalPath(IDS.clinicB) }],
    },
  })
  await assertErro(await getStatus(), 404, 'Laudo não encontrado', 'NOT_FOUND')
})

test('AC1 R5.1: reserve com pet_id que não é UUID → 400 "Paciente inválido" VALIDATION, sem RPC', async () => {
  const ctx = setupClinical({ userRpc: () => ({ data: null, error: { code: '42501', message: 'não deveria ser chamada' } }) })
  await assertErro(await reserveRoute.POST(jsonRequest('/api/laudos/reserve', 'POST', { pet_id: 'abc' })), 400, 'Paciente inválido', 'VALIDATION')
  assertNothingWritten(ctx)
})

// ===========================================================================
// AC2 — exames-manuais (R6)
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
  idempotencyKey: IDS.idempotencyKey,
  items: [{
    key: 'creatinina', value: 2.1, valueText: '2,1', unit: 'mg/dL',
    referenceMin: null, referenceMax: null, referenceText: null, page: 0,
  }],
  collectionDate: '2025-11-30',
  laboratory: 'Lab Sintetico',
}
const setupManual = (input: ClinicalSetupInput = {}) => setupClinical({
  tables: manualTables(),
  serviceRpc: () => ({ data: [{ laudo_id: IDS.laudoA, disposition: 'created' }], error: null }),
  ...input,
})
const postManual = (petId: string = IDS.petA) =>
  manualExamRoute.POST(jsonRequest(`/api/lab/pacientes/${petId}/exames-manuais`, 'POST', manualBody), petIdParams(petId))

test('AC2 R6.1: exames-manuais com petId que não é UUID → 400 "Paciente inválido" VALIDATION, antes de qualquer consulta', async () => {
  const ctx = setupManual()
  await assertErro(await postManual('nao-uuid'), 400, 'Paciente inválido', 'VALIDATION')
  assert.equal(ctx.user.calls.length, 0)
  assertNothingWritten(ctx)
})

test('AC2 R6.2: exames-manuais com erro ao ler pets → 503 "Não foi possível verificar o paciente" LOOKUP_FAILED', async () => {
  const ctx = setupManual({ tableErrors: { pets: sentinelError() } })
  const text = await assertErro(await postManual(), 503, 'Não foi possível verificar o paciente', 'LOOKUP_FAILED')
  assertNoInternalDetail(text)
  assertNothingWritten(ctx)
  assert.equal(ctx.user.fromCalls('tutores').length, 0, 'o tutor só é lido depois do paciente')
})

test('AC2 R6.3: exames-manuais com paciente de outra clínica → 404 "Paciente não encontrado" PET_NOT_FOUND', async () => {
  const ctx = setupManual({ userId: IDS.userB, memberships: [{ clinic_id: IDS.clinicB, role: 'vet' }] })
  await assertErro(await postManual(), 404, 'Paciente não encontrado', 'PET_NOT_FOUND')
  assertNothingWritten(ctx)
})

const TUTOR_NADA_SALVO = 'Não foi possível consultar o cadastro do tutor. Nada foi salvo nesta tentativa: tente salvar de novo.'

test('AC2 R6.4: exames-manuais com erro ao ler tutores → 503 com "nesta tentativa", igual ao corpo da results-local; nada gravado, log só com o código', async () => {
  const ctx = setupManual({ tableErrors: { tutores: sentinelError() } })
  const response = await postManual()
  const text = await assertErro(response, 503, TUTOR_NADA_SALVO, 'LOOKUP_FAILED')
  assertNoInternalDetail(text)
  assertNothingWritten(ctx)
  assertLogsClean(['Pet Sintetico', 'Tutor Sintetico', IDS.petA, IDS.tutorA])
  assert.deepEqual(logs, [
    `error ${JSON.stringify(['[POST /api/lab/pacientes/:petId/exames-manuais] tutor lookup failed', { code: 'XX000' }])}`,
  ])

  // Texto irmão: a mesma falha na results-local devolve exatamente o mesmo corpo.
  resetRouteTestState()
  setupClinical({
    tables: {
      laudos_pdf: [{
        id: IDS.laudoA, pet_id: IDS.petA, vet_id: IDS.userA, clinic_id: IDS.clinicA,
        storage_path: canonicalPath(), status: 'pendente',
      }],
      ...manualTables(),
    },
    tableErrors: { tutores: sentinelError() },
    serviceStorage: () => ({ data: [{ name: 'original.pdf' }], error: null }),
  })
  const sibling = await resultsLocalRoute.POST(jsonRequest(`/api/laudos/${IDS.laudoA}/results-local`, 'POST', {
    idempotencyKey: IDS.idempotencyKey,
    items: [{
      key: 'creatinina', value: 2.1, valueText: '2,1', unit: 'mg/dL',
      referenceMin: 0.5, referenceMax: 1.8, referenceText: '0,5 - 1,8', page: 1,
    }],
    laboratory: 'Lab Sintetico',
    collectionDate: '2025-08-23',
    resultDate: null,
    source: 'pdf-text',
  }), idParams(IDS.laudoA))
  assert.equal(sibling.status, 503)
  assert.deepEqual((await readJson(sibling)).body, JSON.parse(text), 'corpo igual ao da results-local')
})

test('AC7 (c): exames-manuais lê pets e tutores pelos nomes de coluna do banco, sem acento (reforço da mutação D4)', async () => {
  // O dublê do Supabase não projeta colunas: sem esta asserção, acentuar `especie`/`raca`
  // no `.select` passaria no gate local e só quebraria contra o banco real.
  const ctx = setupManual()
  const response = await postManual()
  assert.equal(response.status, 201)
  assert.deepEqual(ctx.user.fromCalls('pets')[0].modifiers, [
    ['select', 'id, tutor_id, nome, especie, raca, idade_anos, idade_meses, peso_atual, clinic_id', undefined],
  ])
  assert.deepEqual(ctx.user.fromCalls('tutores')[0].modifiers, [['select', 'nome', undefined]])
})

// ===========================================================================
// AC3 — active-clinic (R7)
// ===========================================================================

const selectClinic = (body: unknown) => activeClinicRoute.POST(jsonRequest('/api/lab/active-clinic', 'POST', body))

test('AC3 R7.1: active-clinic com cota negada → 429 "Muitas alterações de clínica em sequência. Aguarde e tente novamente." com Retry-After', async () => {
  const ctx = setupClinical({ rateLimit: 'limited' })
  const response = await selectClinic({ clinic_id: IDS.clinicA })
  await assertErro(
    response,
    429,
    'Muitas alterações de clínica em sequência. Aguarde e tente novamente.',
    'RATE_LIMITED',
  )
  assert.equal(response.headers.get('retry-after'), '17')
  assert.deepEqual(setCookies(response), [])
  assert.equal(ctx.user.fromCalls('clinic_memberships').length, 0)
})

test('AC3 R7.2: active-clinic com falha inesperada → 500 "Erro interno ao processar a clínica ativa" INTERNAL_ERROR; um console.error com rótulo e só { name }', async () => {
  // Sem cliente do usuário configurado, o dublê de `createClient` lança.
  const response = await selectClinic({ clinic_id: IDS.clinicA })
  const text = await assertErro(response, 500, 'Erro interno ao processar a clínica ativa', 'INTERNAL_ERROR')
  assert.doesNotMatch(text, /user client not configured/)
  assert.deepEqual(setCookies(response), [])
  assert.deepEqual(logs, [`error ${JSON.stringify(['[POST /api/lab/active-clinic]', { name: 'Error' }])}`])
})

// ===========================================================================
// AC5 — pets (R9, POST) e pets/[id] (R10, PATCH)
// ===========================================================================

const petRpc = () => ({ data: [{ disposition: 'created', pet_id: IDS.petA }], error: null })
const petBody = { nome: 'Pet Sintetico', tutor_id: IDS.tutorA, especie: 'canino' }
const postPet = (body: Record<string, unknown>) => petsRoute.POST(jsonRequest('/api/pets', 'POST', { ...petBody, ...body }))
const patchPet = (body: Record<string, unknown>, id: string = IDS.petA) =>
  petRoute.PATCH(jsonRequest(`/api/pets/${id}`, 'PATCH', body), idParams(id))

type Caso = [label: string, body: Record<string, unknown>, status: number, error: string, code: string]

const CASOS_POST_PET: Caso[] = [
  ['R9.1 rótulo, valor que não é texto', { especie: 1 }, 400, 'Espécie inválido', 'VALIDATION'],
  ['R9.1 rótulo, texto vazio', { especie: '  ' }, 400, 'Espécie é obrigatório', 'VALIDATION'],
  ['R9.1 rótulo, 33 caracteres', { especie: 'c'.repeat(33) }, 400, 'Espécie excede o limite permitido', 'VALIDATION'],
  ['R9.2 rótulo, valor que não é texto', { raca: 1 }, 400, 'Raça inválido', 'VALIDATION'],
  ['R9.2 rótulo, 121 caracteres', { raca: 'r'.repeat(121) }, 400, 'Raça excede o limite permitido', 'VALIDATION'],
  ['R9.3 tutor_id que não é UUID', { tutor_id: 'nao-uuid' }, 400, 'Tutor inválido', 'VALIDATION'],
  ['R9.4 espécie fora da lista', { especie: 'xyz' }, 400, 'Espécie inválida', 'VALIDATION'],
  [
    'R9.5 status obito',
    { status_paciente: 'obito' },
    409,
    'O registro de óbito exige fluxo clínico dedicado com confirmação transacional.',
    'DEATH_WORKFLOW_UNAVAILABLE',
  ],
  ['R9.6 status fora da lista', { status_paciente: 'xyz' }, 400, 'Status inválido', 'VALIDATION'],
  // Ordem das verificações (M7): tutor antes da espécie, espécie antes do óbito.
  ['ordem: tutor e espécie inválidos', { tutor_id: 'nao-uuid', especie: 'xyz' }, 400, 'Tutor inválido', 'VALIDATION'],
  ['ordem: espécie inválida e obito', { especie: 'xyz', status_paciente: 'obito' }, 400, 'Espécie inválida', 'VALIDATION'],
]

for (const [label, body, status, error, code] of CASOS_POST_PET) {
  test(`AC5 POST /api/pets ${label} → ${status} "${error}"`, async () => {
    const ctx = setupClinical({ serviceRpc: petRpc })
    await assertErro(await postPet(body), status, error, code, label)
    assertNothingWritten(ctx, label)
  })
}

const CASOS_PATCH_PET: Caso[] = [
  ['R10.2 tutor_id que não é UUID', { tutor_id: 'nao-uuid' }, 400, 'Tutor inválido', 'VALIDATION'],
  ['R10.3 rótulo, valor que não é texto', { especie: 1 }, 400, 'Espécie inválido', 'VALIDATION'],
  ['R10.3 rótulo, texto vazio', { especie: '  ' }, 400, 'Espécie é obrigatório', 'VALIDATION'],
  ['R10.3 rótulo, 33 caracteres', { especie: 'c'.repeat(33) }, 400, 'Espécie excede o limite permitido', 'VALIDATION'],
  ['R10.4 espécie fora da lista', { especie: 'xyz' }, 400, 'Espécie inválida', 'VALIDATION'],
  ['R10.5 rótulo, valor que não é texto', { raca: 1 }, 400, 'Raça inválido', 'VALIDATION'],
  ['R10.5 rótulo, 121 caracteres', { raca: 'r'.repeat(121) }, 400, 'Raça excede o limite permitido', 'VALIDATION'],
  ['R10.6 status fora da lista', { status_paciente: 'xyz' }, 400, 'Status inválido', 'VALIDATION'],
  [
    'R10.7 status obito',
    { status_paciente: 'obito' },
    409,
    'O registro de óbito exige o fluxo transacional dedicado.',
    'DEATH_WORKFLOW_UNAVAILABLE',
  ],
]

for (const [label, body, status, error, code] of CASOS_PATCH_PET) {
  test(`AC5 PATCH /api/pets/[id] ${label} → ${status} "${error}"`, async () => {
    const ctx = setupClinical({ serviceRpc: petRpc })
    await assertErro(await patchPet(body), status, error, code, label)
    assertNothingWritten(ctx, label)
  })
}

test('AC5 R10.1: PATCH /api/pets/nao-uuid → 400 "ID de paciente inválido" VALIDATION, antes de qualquer consulta', async () => {
  const ctx = setupClinical({ serviceRpc: petRpc })
  await assertErro(await patchPet({ nome: 'Pet Sintetico' }, 'nao-uuid'), 400, 'ID de paciente inválido', 'VALIDATION')
  assert.equal(ctx.user.calls.length, 0)
  assertNothingWritten(ctx)
})

test('AC5 / AC7 (c): valores de contrato sem acento seguem aceitos (suino, reptil, em_tratamento chamam a RPC)', async () => {
  for (const body of [{ especie: 'suino' }, { especie: 'reptil' }, { status_paciente: 'em_tratamento' }]) {
    resetRouteTestState()
    const created = setupClinical({ serviceRpc: petRpc })
    const post = await postPet(body)
    assert.equal(post.status, 201, `POST ${JSON.stringify(body)}`)
    assert.equal(created.service.rpcCalls()[0]?.name, 'create_pet')
    const payload = (created.service.rpcCalls()[0]?.args as { p_payload: Record<string, unknown> }).p_payload
    for (const [key, value] of Object.entries(body)) assert.equal(payload[key], value, `POST ${key}`)

    resetRouteTestState()
    const updated = setupClinical({ serviceRpc: () => ({ data: [{ disposition: 'updated', pet_id: IDS.petA }], error: null }) })
    const patch = await patchPet(body)
    assert.equal(patch.status, 200, `PATCH ${JSON.stringify(body)}`)
    assert.equal(updated.service.rpcCalls()[0]?.name, 'update_pet')
    const updates = (updated.service.rpcCalls()[0]?.args as { p_payload: Record<string, unknown> }).p_payload
    assert.deepEqual(updates, body, `PATCH ${JSON.stringify(body)}`)
  }
})

// ===========================================================================
// AC6 — tutores (R11, POST) e tutores/[id] (R12, PATCH)
// ===========================================================================

const tutorRpc = () => ({ data: [{ disposition: 'created', tutor_id: IDS.tutorA }], error: null })
const tutorBody = { nome: 'Tutor Sintetico', telefone: '11999990000' }
const postTutor = (body: Record<string, unknown>) =>
  tutoresRoute.POST(jsonRequest('/api/tutores', 'POST', { ...tutorBody, ...body }))
const patchTutor = (body: Record<string, unknown>, id: string = IDS.tutorA) =>
  tutorRoute.PATCH(jsonRequest(`/api/tutores/${id}`, 'PATCH', body), idParams(id))

const CASOS_POST_TUTOR: Caso[] = [
  ['R11.1 rótulo, valor que não é texto', { endereco: 1 }, 400, 'Endereço inválido', 'VALIDATION'],
  ['R11.1 rótulo, 256 caracteres', { endereco: 'e'.repeat(256) }, 400, 'Endereço excede o limite permitido', 'VALIDATION'],
  ['R11.2 email sem arroba', { email: 'sem-arroba' }, 400, 'Email inválido', 'VALIDATION'],
  ['R11.3 estado que não é UF', { estado: '1a' }, 400, 'Estado inválido', 'VALIDATION'],
]

for (const [label, body, status, error, code] of CASOS_POST_TUTOR) {
  test(`AC6 POST /api/tutores ${label} → ${status} "${error}"`, async () => {
    const ctx = setupClinical({ serviceRpc: tutorRpc })
    await assertErro(await postTutor(body), status, error, code, label)
    assertNothingWritten(ctx, label)
  })
}

const CASOS_PATCH_TUTOR: Caso[] = [
  // Texto de `:138`, com E maiúsculo (não é o rótulo da chave).
  ['R12.2 email sem arroba', { email: 'sem-arroba' }, 400, 'Email inválido', 'VALIDATION'],
  ['R12.3 estado que não é UF', { estado: '1a' }, 400, 'Estado inválido', 'VALIDATION'],
]

for (const [label, body, status, error, code] of CASOS_PATCH_TUTOR) {
  test(`AC6 PATCH /api/tutores/[id] ${label} → ${status} "${error}"`, async () => {
    const ctx = setupClinical({ serviceRpc: tutorRpc })
    await assertErro(await patchTutor(body), status, error, code, label)
    assertNothingWritten(ctx, label)
  })
}

test('AC6 R12.1: PATCH /api/tutores/nao-uuid → 400 "ID de tutor inválido" VALIDATION, antes de qualquer consulta', async () => {
  const ctx = setupClinical({ serviceRpc: tutorRpc })
  await assertErro(await patchTutor({ nome: 'Tutor Sintetico' }, 'nao-uuid'), 400, 'ID de tutor inválido', 'VALIDATION')
  assert.equal(ctx.user.calls.length, 0)
  assertNothingWritten(ctx)
})

test('AC6 contrato: resíduo D1 da REL-FIX-022, rótulo da chave sem acento na PATCH de tutor (sem cliente em web/src)', async () => {
  // D1 = A: `tutores/[id]/route.ts:119-132` não muda; o rótulo é a chave crua do campo.
  // Fixado aqui para que o texto não mude sem ninguém ver (corrige-se junto da P-1).
  const casos: Array<[Record<string, unknown>, string]> = [
    [{ endereco: 1 }, 'endereco inválido'],
    [{ endereco: 'e'.repeat(256) }, 'endereco excede o limite permitido'],
  ]
  for (const [body, error] of casos) {
    resetRouteTestState()
    const ctx = setupClinical({ serviceRpc: tutorRpc })
    await assertErro(await patchTutor(body), 400, error, 'VALIDATION')
    assertNothingWritten(ctx, error)
  }
})

// ===========================================================================
// AC7 (d) — nenhuma mensagem ecoa o valor digitado
// ===========================================================================

test('AC7 (d): valor sentinela em email, estado, endereco e especie não aparece no corpo da resposta', async () => {
  const SENTINELA = 'VALOR_SENTINELA_DIGITADO'
  const chamadas: Array<[string, () => Promise<Response>]> = [
    ['POST tutores email', () => postTutor({ email: `${SENTINELA}-sem-arroba` })],
    ['POST tutores estado', () => postTutor({ estado: `${SENTINELA}` })],
    ['POST tutores endereco', () => postTutor({ endereco: `${SENTINELA}`.repeat(20) })],
    ['PATCH tutores email', () => patchTutor({ email: `${SENTINELA}-sem-arroba` })],
    ['PATCH tutores endereco', () => patchTutor({ endereco: `${SENTINELA}`.repeat(20) })],
    ['POST pets especie', () => postPet({ especie: SENTINELA.slice(0, 20) })],
    ['PATCH pets especie', () => patchPet({ especie: SENTINELA.slice(0, 20) })],
    ['POST pets status', () => postPet({ status_paciente: SENTINELA.slice(0, 20) })],
  ]
  for (const [label, chamar] of chamadas) {
    resetRouteTestState()
    const ctx = setupClinical({ serviceRpc: label.includes('pets') ? petRpc : tutorRpc })
    const response = await chamar()
    assert.equal(response.status, 400, label)
    const text = await response.text()
    assert.ok(!text.includes(SENTINELA.slice(0, 20)) && !text.toLowerCase().includes('valor_sentinela'), `${label}: valor ecoado`)
    assertNothingWritten(ctx, label)
  }
})
