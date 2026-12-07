/**
 * REL-FIX-021 (B-59, parte 1): mensagens de erro dos módulos compartilhados de
 * `src/lib/**` com acento, sem mudar status, `code`, ordem nem pontuação.
 *
 * Todos os textos esperados foram escritos à mão neste arquivo (nunca
 * importados nem lidos do código de produção). Cada mensagem tem um caso
 * próprio que a dispara sozinha e compara o texto inteiro.
 * Dados 100% sintéticos, sem PII.
 */
import assert from 'node:assert/strict'
import { register } from 'node:module'
import { afterEach, beforeEach, test } from 'node:test'

import {
  ApiCsrfError,
  ApiPayloadTooLargeError,
  ApiUnsupportedMediaTypeError,
  ApiValidationError,
  assertAllowedKeys,
  optionalNumber,
  optionalText,
  readJsonObject,
  requiredText,
} from '../../src/lib/api-validation.ts'
import { takeIdempotencyKey } from '../../src/lib/lab/lab-submission.ts'
import { parseReviewedLocalExtractionPayload } from '../../src/lib/lab/local-extraction/reviewed-result.ts'
import { parseManualLabEntryPayload } from '../../src/lib/lab/manual-entry.ts'
import { applyAiReview, parseAiReviewPayload } from '../../src/lib/lab/ai-review.ts'
import {
  mapAbandonLaudoUploadError,
  mapReserveLaudoUploadError,
} from '../../src/lib/lab/laudo-reservation.ts'
import {
  mapTenantWriteRpcError,
  tenantWriteLogFields,
  type TenantWriteRpcName,
} from '../../src/lib/tenant-write-rpc.ts'
import {
  EVIL_ORIGIN,
  hasEvent,
  jsonRequest,
  readJson,
  resetRouteTestState,
  restoreRouteTestState,
  setupClinical,
} from './support/route-test-harness.ts'

// `server-api-response.ts` importa `next/server`: só carrega com os hooks do harness.
register('./support/route-module-hooks.mjs', import.meta.url)

const { authorizationFailureJson } = await import('../../src/lib/server-api-response.ts')
const tutoresRoute = await import('../../src/app/api/tutores/route.ts')

beforeEach(resetRouteTestState)
afterEach(restoreRouteTestState)

/** Exige `ApiValidationError` com exatamente esta mensagem (texto inteiro). */
function recusa(fn: () => unknown, expected: string, label = expected) {
  assert.throws(fn, (error: unknown) => {
    assert.ok(error instanceof ApiValidationError, `${label}: ApiValidationError`)
    assert.equal(error.message, expected, label)
    return true
  }, label)
}

async function recusaAsync(fn: () => Promise<unknown>, expected: string, label = expected) {
  await assert.rejects(fn, (error: unknown) => {
    assert.ok(error instanceof ApiValidationError, `${label}: ApiValidationError`)
    assert.equal(error.message, expected, label)
    return true
  }, label)
}

// ── AC1: authorizationFailureJson ─────────────────────────────────────────

test('AC1: authorizationFailureJson devolve o texto acentuado com o mesmo status, code e cabeçalhos privados', async () => {
  const cases = [
    [{ ok: false, status: 401, code: 'UNAUTHENTICATED' }, 401, { ok: false, error: 'Não autenticado', code: 'UNAUTHENTICATED' }],
    [{ ok: false, status: 403, code: 'FORBIDDEN' }, 403, { ok: false, error: 'Acesso não autorizado', code: 'FORBIDDEN' }],
    [{ ok: false, status: 403, code: 'CLINIC_REQUIRED' }, 403, { ok: false, error: 'Clínica ativa não confirmada', code: 'CLINIC_REQUIRED' }],
    [
      { ok: false, status: 503, code: 'AUTHORIZATION_UNAVAILABLE' },
      503,
      { ok: false, error: 'Não foi possível validar a autorização', code: 'AUTHORIZATION_UNAVAILABLE' },
    ],
  ] as const
  for (const [failure, status, expected] of cases) {
    const response = authorizationFailureJson(failure as unknown as Parameters<typeof authorizationFailureJson>[0])
    assert.equal(response.status, status, failure.code)
    assert.deepEqual(await response.json(), expected, failure.code)
    assert.equal(response.headers.get('cache-control'), 'private, no-store, no-cache, max-age=0, must-revalidate', failure.code)
    assert.equal(response.headers.get('expires'), '0', failure.code)
    assert.equal(response.headers.get('pragma'), 'no-cache', failure.code)
  }
})

// ── AC2: classes de erro e leitura do JSON ────────────────────────────────

test('AC2 (a): ApiPayloadTooLargeError com texto acentuado; a rota segue em 413 PAYLOAD_TOO_LARGE', async () => {
  const error = new ApiPayloadTooLargeError()
  assert.equal(error.message, 'Corpo da requisição excede o limite permitido')
  assert.equal(error.name, 'ApiPayloadTooLargeError')
  assert.ok(error instanceof ApiValidationError)

  setupClinical()
  const response = await tutoresRoute.POST(jsonRequest('/api/tutores', 'POST', undefined, {
    rawBody: JSON.stringify({ nome: 'x'.repeat(40 * 1024) }),
  }))
  assert.equal(response.status, 413)
  assert.deepEqual((await readJson(response)).body, {
    ok: false,
    error: 'Corpo da requisição excede o limite permitido',
    code: 'PAYLOAD_TOO_LARGE',
  })
})

test('AC2 (b): ApiCsrfError com texto padrão acentuado, parâmetro respeitado; origem cruzada segue em 403 CSRF_REJECTED', async () => {
  assert.equal(new ApiCsrfError().message, 'Origem da requisição não autorizada')
  assert.equal(new ApiCsrfError().name, 'ApiCsrfError')
  assert.equal(new ApiCsrfError('x').message, 'x')

  setupClinical()
  const response = await tutoresRoute.POST(jsonRequest('/api/tutores', 'POST', { nome: 'Teste' }, { origin: EVIL_ORIGIN }))
  assert.equal(response.status, 403)
  assert.deepEqual((await readJson(response)).body, {
    ok: false,
    error: 'Origem da requisição não autorizada',
    code: 'CSRF_REJECTED',
  })
  assert.ok(hasEvent('csrf_rejected', 'CSRF_REJECTED'))
})

test('AC3 (rota): POST /api/tutores sem o campo nome cai no tipo (Nome inválido), como hoje', async () => {
  setupClinical()
  const response = await tutoresRoute.POST(jsonRequest('/api/tutores', 'POST', { telefone: '11999990000' }))
  assert.equal(response.status, 400)
  assert.deepEqual((await readJson(response)).body, { ok: false, error: 'Nome inválido', code: 'VALIDATION' })
})

test('AC2 (c) e (d): Content-Type igual; JSON inválido, objeto e limite de corpo', async () => {
  const unsupported = new ApiUnsupportedMediaTypeError()
  assert.equal(unsupported.message, 'Content-Type deve ser application/json')

  const request = (body: string) => new Request('https://app.example.test/api/x', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body,
  })
  await recusaAsync(() => readJsonObject(request('{')), 'JSON inválido')
  await recusaAsync(() => readJsonObject(request('[]')), 'JSON deve ser um objeto')
  const semTamanho = request('{}')
  assert.equal(semTamanho.headers.get('content-length'), null, 'Request do Node não põe content-length')
  await recusaAsync(() => readJsonObject(semTamanho, 0), 'Limite de corpo inválido')
})

test('AC2 (e): assertAllowedKeys com chave extra', () => {
  recusa(() => assertAllowedKeys({ a: 1, extra: 2 }, ['a']), 'JSON contém campos não permitidos')
  assert.doesNotThrow(() => assertAllowedKeys({ a: 1 }, ['a']))
})

// ── AC3: auxiliares de campo ──────────────────────────────────────────────

test('AC3: requiredText, optionalText e optionalNumber com rótulo neutro', () => {
  recusa(() => requiredText(1, 'Campo X', 10), 'Campo X inválido')
  // Ordem: tipo antes de "obrigatório"; campo ausente (undefined/null) cai no tipo, como hoje.
  recusa(() => requiredText(undefined, 'Campo X', 10), 'Campo X inválido', 'ausente')
  recusa(() => requiredText(null, 'Campo X', 10), 'Campo X inválido', 'null')
  recusa(() => requiredText('', 'Campo X', 10), 'Campo X é obrigatório')
  recusa(() => requiredText('​﻿', 'Campo X', 10), 'Campo X é obrigatório', 'só invisíveis')
  recusa(() => requiredText('a'.repeat(11), 'Campo X', 10), 'Campo X excede o limite permitido')
  recusa(() => optionalText(1, 'Campo X', 10), 'Campo X inválido')
  recusa(() => optionalText('a'.repeat(11), 'Campo X', 10), 'Campo X excede o limite permitido')
  recusa(() => optionalNumber('1', 'Campo X', 0, 10), 'Campo X inválido', 'tipo')
  recusa(() => optionalNumber(Number.POSITIVE_INFINITY, 'Campo X', 0, 10), 'Campo X inválido', 'finitude')
  recusa(() => optionalNumber(11, 'Campo X', 0, 10), 'Campo X inválido', 'faixa')
  recusa(() => optionalNumber(1.5, 'Campo X', 0, 10, { integer: true }), 'Campo X inválido', 'inteiro')
  recusa(() => optionalNumber(1.2345, 'Campo X', 0, 10, { decimals: 3 }), 'Campo X aceita no máximo 3 casas decimais')
  // Ordem: fora da faixa com casas demais segue "inválido".
  recusa(() => optionalNumber(10.0001, 'Campo X', 0, 10, { decimals: 3 }), 'Campo X inválido', 'faixa antes de casas')
})

// ── AC4: chave de envio ───────────────────────────────────────────────────

test('AC4: takeIdempotencyKey sem chave e com chave que não é UUID', () => {
  const expected = 'Chave de envio inválida. Recarregue a página e tente novamente.'
  recusa(() => takeIdempotencyKey({ items: [] }), expected, 'sem chave')
  recusa(() => takeIdempotencyKey({ idempotencyKey: 'nao-uuid', items: [] }), expected, 'não UUID')
})

// ── AC5: reviewed-result.ts ───────────────────────────────────────────────

const pdfItem = {
  key: 'creatinina',
  value: 2.1,
  valueText: '2,1',
  unit: 'mg/dL',
  referenceMin: 0.5,
  referenceMax: 1.8,
  referenceText: '0,5 - 1,8',
  page: 1,
}
const pdfBody = (overrides: Record<string, unknown> = {}, item: Record<string, unknown> = {}) => ({
  items: [{ ...pdfItem, ...item }],
  laboratory: null,
  collectionDate: null,
  resultDate: null,
  source: 'pdf-text',
  ...overrides,
})

test('AC5: controle positivo do corpo de revisão local', () => {
  assert.equal(parseReviewedLocalExtractionPayload(pdfBody()).items[0].value, 2.1)
})

test('AC5: cada mensagem de reviewed-result.ts dispara sozinha com o texto inteiro', () => {
  const cases: Array<[Record<string, unknown>, string]> = [
    [pdfBody({}, { referenceMin: 'x' }), 'Referência mínima 1 inválido'],
    [pdfBody({}, { referenceMax: 'x' }), 'Referência máxima 1 inválido'],
    [pdfBody({ collectionDate: '2026-13-45' }), 'Data de coleta inválida'],
    [pdfBody({ resultDate: 'ontem' }), 'Data do resultado inválida'],
    [pdfBody({ source: 'manual' }), 'Origem da extração inválida'],
    [pdfBody({ inputKind: 'photo' }), 'Meio de captura inválido'],
    [pdfBody({ items: [null] }), 'Item 1 inválido'],
    [pdfBody({}, { key: 'sdma' }), 'Parâmetro 1 inválido'],
    [pdfBody({}, { value: -1 }), 'Valor 1 inválido'],
    [pdfBody({}, { valueText: '9,9' }), 'Evidência do valor 1 inválida'],
    [pdfBody({}, { referenceMin: 2, referenceMax: 1 }), 'Faixa de referência 1 inválida'],
    [pdfBody({}, { referenceText: 5 }), 'Texto da referência 1 inválido'],
    [pdfBody({}, { referenceText: null }), 'Evidência da referência 1 ausente'],
    [pdfBody({}, { referenceText: '99 - 100' }), 'Evidência da referência 1 inválida'],
    [pdfBody({}, { page: -1 }), 'Página 1 inválida'],
    [pdfBody({ items: [] }), 'Selecione entre 1 e 25 parâmetros revisados'],
    [pdfBody({ items: [pdfItem, pdfItem] }), 'Cada parâmetro pode ser salvo apenas uma vez'],
    [pdfBody({ laboratory: 5 }), 'Laboratório inválido'],
    [pdfBody({}, { extra: 1 }), 'JSON contém campos não permitidos'],
  ]
  for (const [body, expected] of cases) {
    recusa(() => parseReviewedLocalExtractionPayload(body), expected)
  }
})

// ── AC6: manual-entry.ts ──────────────────────────────────────────────────

const manualItem = { ...pdfItem, page: 0 }
const manualBody = (overrides: Record<string, unknown> = {}) => ({
  items: [manualItem],
  collectionDate: '2026-11-20',
  ...overrides,
})
const parseManual = (body: Record<string, unknown>) => parseManualLabEntryPayload(body, { today: '2026-12-01' })

test('AC6: cada mensagem de manual-entry.ts dispara sozinha com o texto inteiro', () => {
  assert.equal(parseManual(manualBody()).source, 'manual')
  const cases: Array<[Record<string, unknown>, string]> = [
    [manualBody({ items: [] }), 'Informe entre 1 e 25 parâmetros'],
    [manualBody({ items: [{ ...manualItem, page: 2 }] }), 'Lançamento manual não referencia página de PDF'],
    [manualBody({ items: [manualItem, manualItem] }), 'Cada parâmetro pode ser lançado apenas uma vez'],
    [manualBody({ collectionDate: undefined }), 'Data de coleta inválida'],
    [manualBody({ resultDate: 'ontem' }), 'Data do resultado inválida'],
    [manualBody({ resultDate: '2026-11-19' }), 'Data do resultado anterior à data de coleta'],
    [manualBody({ laboratory: 5 }), 'Laboratório inválido'],
    [manualBody({ collectionDate: '2026-12-02' }), 'Data de coleta no futuro'],
    [manualBody({ resultDate: '2026-12-02' }), 'Data do resultado no futuro'],
  ]
  for (const [body, expected] of cases) {
    recusa(() => parseManual(body), expected)
  }
})

// ── AC7: ai-review.ts ─────────────────────────────────────────────────────

const aiBody = (overrides: Record<string, unknown> = {}) => ({
  values: { creatinina: 1.2 },
  units: { creatinina: 'mg/dL' },
  ...overrides,
})

test('AC7: cada mensagem de ai-review.ts dispara sozinha com o texto inteiro', () => {
  assert.deepEqual(parseAiReviewPayload(aiBody()).values, { creatinina: 1.2 })
  const cases: Array<[Record<string, unknown>, string]> = [
    [aiBody({ collectionDate: '2026-13-45' }), 'Data de coleta inválida'],
    [aiBody({ resultDate: 'ontem' }), 'Data do resultado inválida'],
    [aiBody({ values: 'x' }), 'Valores revisados inválidos'],
    [aiBody({ units: 'x' }), 'Unidades inválidas'],
    [aiBody({ values: { creatinina: -1 } }), 'Valor de Creatinina inválido'],
    [aiBody({ units: { creatinina: 5 } }), 'Unidade de Creatinina inválida'],
    [aiBody({ units: { creatinina: 'x'.repeat(33) } }), 'Unidade de Creatinina inválida'],
    [aiBody({ units: { creatinina: 'mg\u0000dL' } }), 'Unidade de Creatinina inválida'],
    [aiBody({ collectionDate: '2026-11-20', resultDate: '2026-11-19' }), 'Data do resultado anterior à data de coleta'],
    [aiBody({ laboratory: 5 }), 'Laboratório inválido'],
    [aiBody({ values: { desconhecido: 1 } }), 'Analito desconhecido'],
    [aiBody({ values: {}, units: {} }), 'Confirme ao menos um analito'],
  ]
  for (const [body, expected] of cases) {
    recusa(() => parseAiReviewPayload(body), `${expected}`, `${expected} ${JSON.stringify(body)}`)
  }
  const payload = parseAiReviewPayload(aiBody())
  recusa(() => applyAiReview(null, payload), 'Resultado da IA indisponível para revisão')
  recusa(() => applyAiReview('texto', payload), 'Resultado da IA indisponível para revisão', 'não objeto')
})

test('AC10 (d): as chaves do JSON gravado seguem sem acento; chave acentuada vinda do banco não entra', () => {
  const payload = parseAiReviewPayload(aiBody({ laboratory: 'Lab Sintético' }))
  const stored = {
    laboratorio: 'antigo',
    'laboratório': 'fora do contrato',
    interpretacao_ia: { resumo: 'x' },
    'interpretação_ia': { resumo: 'fora do contrato' },
  }
  const reviewed = applyAiReview(stored, payload)
  assert.equal(reviewed.laboratorio, 'Lab Sintético')
  assert.deepEqual(reviewed.interpretacao_ia, { resumo: 'x' })
  assert.equal(Object.hasOwn(reviewed, 'laboratório'), false)
  assert.equal(Object.hasOwn(reviewed, 'interpretação_ia'), false)
})

// ── AC8: laudo-reservation.ts ─────────────────────────────────────────────

test('AC8: mapReserveLaudoUploadError devolve { status, error, code } inteiro de cada ramo', () => {
  const cases: Array<[string | null | undefined, unknown]> = [
    ['pet_not_found', { status: 404, error: 'Paciente não encontrado.', code: 'NOT_FOUND' }],
    ['tenant_not_ready', { status: 409, error: 'Esta clínica ainda não está pronta para reservar laudos.', code: 'TENANT_NOT_READY' }],
    [
      'reservation_limit_exceeded',
      {
        status: 429,
        error: 'Limite de reservas pendentes para este paciente foi atingido. Conclua ou aguarde antes de tentar novamente.',
        code: 'RESERVATION_LIMIT',
      },
    ],
    ['unauthenticated', { status: 401, error: 'Sessão expirada. Faça login novamente.', code: 'UNAUTHENTICATED' }],
    ['invalid_request', { status: 400, error: 'Paciente inválido.', code: 'VALIDATION' }],
    ['algo_inesperado', { status: 500, error: 'Não foi possível reservar o envio do laudo agora.', code: 'DATABASE' }],
    [null, { status: 500, error: 'Não foi possível reservar o envio do laudo agora.', code: 'DATABASE' }],
    [undefined, { status: 500, error: 'Não foi possível reservar o envio do laudo agora.', code: 'DATABASE' }],
  ]
  for (const [message, expected] of cases) {
    assert.deepEqual(mapReserveLaudoUploadError(message), expected, String(message))
  }
})

test('AC8: mapAbandonLaudoUploadError devolve { status, error, code } inteiro de cada ramo', () => {
  const cases: Array<[string | null | undefined, unknown]> = [
    ['laudo_not_found', { status: 404, error: 'Laudo não encontrado.', code: 'NOT_FOUND' }],
    ['tenant_not_ready', { status: 409, error: 'Esta clínica ainda não está pronta para esta operação.', code: 'TENANT_NOT_READY' }],
    [
      'invalid_laudo_state',
      { status: 409, error: 'Este laudo já avançou de etapa e não pode mais ser descartado por aqui.', code: 'STATE_CONFLICT' },
    ],
    ['unauthenticated', { status: 401, error: 'Sessão expirada. Faça login novamente.', code: 'UNAUTHENTICATED' }],
    ['invalid_request', { status: 400, error: 'Laudo inválido.', code: 'VALIDATION' }],
    ['algo_inesperado', { status: 500, error: 'Não foi possível desistir do envio do laudo agora.', code: 'DATABASE' }],
    [null, { status: 500, error: 'Não foi possível desistir do envio do laudo agora.', code: 'DATABASE' }],
    [undefined, { status: 500, error: 'Não foi possível desistir do envio do laudo agora.', code: 'DATABASE' }],
  ]
  for (const [message, expected] of cases) {
    assert.deepEqual(mapAbandonLaudoUploadError(message), expected, String(message))
  }
})

test('AC10 (ordem): na reserva e no abandono o primeiro token da lista vence, como hoje', () => {
  assert.equal(mapReserveLaudoUploadError('pet_not_found invalid_request').code, 'NOT_FOUND')
  assert.equal(mapReserveLaudoUploadError('tenant_not_ready unauthenticated').code, 'TENANT_NOT_READY')
  assert.equal(mapReserveLaudoUploadError('unauthenticated invalid_request').code, 'UNAUTHENTICATED')
  assert.equal(mapAbandonLaudoUploadError('laudo_not_found invalid_request').code, 'NOT_FOUND')
  assert.equal(mapAbandonLaudoUploadError('invalid_laudo_state unauthenticated').code, 'STATE_CONFLICT')
  assert.equal(mapAbandonLaudoUploadError('unauthenticated invalid_request').code, 'UNAUTHENTICATED')
})

// ── AC9: tenant-write-rpc.ts ──────────────────────────────────────────────

const RPCS: TenantWriteRpcName[] = ['create_tutor', 'update_tutor', 'create_pet', 'update_pet']

test('AC9 (a): 22023 (e os outros SQLSTATE de validação) → 400 VALIDATION com o texto de cada RPC', () => {
  const expected: Record<TenantWriteRpcName, string> = {
    create_tutor: 'Dados inválidos para criar tutor.',
    update_tutor: 'Dados inválidos para atualizar tutor.',
    create_pet: 'Dados inválidos para criar paciente.',
    update_pet: 'Dados inválidos para atualizar paciente.',
  }
  for (const rpc of RPCS) {
    for (const code of ['22023', '23514', '23503', '22P02']) {
      assert.deepEqual(
        mapTenantWriteRpcError(rpc, { code, message: 'qualquer_token' }),
        { status: 400, code: 'VALIDATION', error: expected[rpc] },
        `${rpc} ${code}`,
      )
    }
  }
})

test('AC9 (b): erro desconhecido → 500 DATABASE com o texto de cada RPC', () => {
  const expected: Record<TenantWriteRpcName, string> = {
    create_tutor: 'Não foi possível criar o tutor.',
    update_tutor: 'Não foi possível atualizar o tutor.',
    create_pet: 'Não foi possível criar o paciente.',
    update_pet: 'Não foi possível atualizar o paciente.',
  }
  for (const rpc of RPCS) {
    for (const error of [{ code: 'XX000', message: 'x' }, null, undefined]) {
      assert.deepEqual(
        mapTenantWriteRpcError(rpc, error),
        { status: 500, code: 'DATABASE', error: expected[rpc] },
        `${rpc} ${JSON.stringify(error)}`,
      )
    }
  }
})

test('AC9 (c): 23505 → 409 CONFLICT (create_tutor acentuado; os outros três como estão)', () => {
  const expected: Record<TenantWriteRpcName, string> = {
    create_tutor: 'Tutor já cadastrado com estes dados.',
    update_tutor: 'Dados em conflito com outro registro de tutor.',
    create_pet: 'Dados em conflito com outro registro de paciente.',
    update_pet: 'Dados em conflito com outro registro de paciente.',
  }
  for (const rpc of RPCS) {
    assert.deepEqual(
      mapTenantWriteRpcError(rpc, { code: '23505', message: 'x' }),
      { status: 409, code: 'CONFLICT', error: expected[rpc] },
      rpc,
    )
  }
})

test('AC9 (d) a (g): P0002, fluxo de óbito, conflito de estado e 42501', () => {
  const cases: Array<[{ code: string; message: string }, unknown]> = [
    [{ code: 'P0002', message: 'clinic_not_found' }, { status: 403, code: 'CLINIC_REQUIRED', error: 'Clínica ativa não confirmada' }],
    [{ code: 'P0002', message: 'tutor_not_found' }, { status: 404, code: 'NOT_FOUND', error: 'Tutor não encontrado.' }],
    [{ code: 'P0002', message: 'pet_not_found' }, { status: 404, code: 'NOT_FOUND', error: 'Paciente não encontrado.' }],
    [{ code: 'P0002', message: 'outro_token' }, { status: 404, code: 'NOT_FOUND', error: 'Registro não encontrado.' }],
    [
      { code: '22023', message: 'death_workflow_required' },
      {
        status: 409,
        code: 'DEATH_WORKFLOW_UNAVAILABLE',
        error: 'O registro de óbito exige fluxo clínico dedicado com confirmação transacional.',
      },
    ],
    [
      { code: 'P0001', message: 'state_conflict' },
      {
        status: 409,
        code: 'STATE_CONFLICT',
        error: 'O paciente foi alterado por outra operação. Atualize a tela antes de tentar novamente.',
      },
    ],
    [
      { code: 'P0001', message: 'death_status_immutable' },
      { status: 409, code: 'DEATH_STATUS_IMMUTABLE', error: 'O status de óbito exige um fluxo auditável de correção.' },
    ],
  ]
  for (const rpc of RPCS) {
    for (const [error, expected] of cases) {
      assert.deepEqual(mapTenantWriteRpcError(rpc, error), expected, `${rpc} ${error.code} ${error.message}`)
    }
  }

  assert.deepEqual(
    mapTenantWriteRpcError('update_pet', { code: '42501', message: 'permission denied' }),
    { status: 500, code: 'INTERNAL', error: 'Erro interno inesperado' },
  )
  assert.ok(hasEvent('privileged_rpc_denied', 'PRIVILEGED_RPC_DENIED'))
  assert.deepEqual(tenantWriteLogFields({ code: '22023', message: 'death_workflow_required' }), {
    code: '22023',
    message: 'death_workflow_required',
  })
  assert.deepEqual(tenantWriteLogFields({ code: '22023', message: 'Texto livre do banco' }), { code: '22023', message: 'other' })
})

// ── AC10 (c): nenhuma mensagem ecoa o valor recebido ──────────────────────

test('AC10 (c): requiredText e optionalNumber com valor sentinela devolvem só o rótulo e a frase', () => {
  const SENTINELA = 'SENTINELA_PII_123'
  const coletadas: string[] = []
  const coleta = (fn: () => unknown, expected: string) => {
    assert.throws(fn, (error: unknown) => {
      assert.ok(error instanceof ApiValidationError)
      assert.equal(error.message, expected)
      coletadas.push(error.message)
      return true
    })
  }
  coleta(() => requiredText(SENTINELA, 'Campo X', 5), 'Campo X excede o limite permitido')
  coleta(() => requiredText({ toString: () => SENTINELA }, 'Campo X', 50), 'Campo X inválido')
  coleta(() => optionalText(SENTINELA.repeat(4), 'Campo X', 5), 'Campo X excede o limite permitido')
  coleta(() => optionalNumber(SENTINELA, 'Campo X', 0, 10), 'Campo X inválido')
  coleta(() => optionalNumber(Number.NaN, 'Campo X', 0, 10), 'Campo X inválido')
  coleta(() => optionalNumber(1.23456, 'Campo X', 0, 10, { decimals: 2 }), 'Campo X aceita no máximo 2 casas decimais')
  for (const message of coletadas) {
    assert.doesNotMatch(message, /SENTINELA|NaN|1\.23456/)
  }
})
