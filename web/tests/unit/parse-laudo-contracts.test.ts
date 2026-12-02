import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'
import {
  assertJsonMatchesSchema,
  callProviderWithRetries,
  canFinalizeWithinLease,
  confirmRefund,
  containClinicalInference,
  createDeadline,
  decidePreClaim,
  extractGeminiOutputText,
  extractOpenAIOutputText,
  FINALIZE_CUTOFF_MS,
  getCorsHeaders,
  isIsoCivilDate,
  LAUDO_IA_LEASE_MS,
  LAUDO_NOT_FOUND_MESSAGE,
  laudoNotFoundResponse,
  mapClaimRpcError,
  MAX_OUTPUT_TOKENS,
  MAX_PROVIDER_RESPONSE_BYTES,
  planClaimDisposition,
  PROVIDER_BUDGET_MS,
  ProviderFailure,
  publicFailureMessage,
  readBoundedJsonResponse,
  QUOTA_KEPT_SENTENCE,
  QUOTA_RETURNED_SENTENCE,
  QUOTA_UNCONFIRMED_SENTENCE,
  readRequestBody,
  REFUND_FAILURE_LOG_CODES,
  type QuotaOutcome,
  type RefundLaudoIaArgs,
  type RefundRpcResult,
  withDeadline,
} from '../../../supabase/functions/parse-laudo/contracts.ts'

const inferenceSchema = {
  type: 'object',
  properties: {
    valor: { type: ['number', 'null'] },
    interpretacao_ia: {
      type: 'object',
      properties: {
        resumo: { type: 'string' },
        alertas: { type: 'array', items: { type: 'string' } },
        estadiamento_iris_sugerido: { type: ['string', 'null'] },
      },
      required: ['resumo', 'alertas', 'estadiamento_iris_sugerido'],
      additionalProperties: false,
    },
  },
  required: ['valor', 'interpretacao_ia'],
  additionalProperties: false,
}

test('parse-laudo CORS echoes only an explicit allowlisted origin', () => {
  const allowed = ['https://vetdorim.example']

  assert.equal(
    getCorsHeaders(allowed[0], allowed)['Access-Control-Allow-Origin'],
    allowed[0],
  )
  assert.equal(
    getCorsHeaders('https://attacker.example', allowed)['Access-Control-Allow-Origin'],
    undefined,
  )
  assert.equal(getCorsHeaders(null, allowed)['Access-Control-Allow-Origin'], undefined)
})

test('parse-laudo request body is bounded, JSON-only and rejects unknown keys', async () => {
  const id = '11111111-1111-4111-8111-111111111111'
  const valid = new Request('https://edge.example/parse-laudo', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ laudoId: id }),
  })

  assert.deepEqual(await readRequestBody(valid), { laudoId: id })

  const wrongMediaType = new Request('https://edge.example/parse-laudo', {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain' },
    body: JSON.stringify({ laudoId: id }),
  })
  assert.equal(await readRequestBody(wrongMediaType), null)

  const unknownKey = new Request('https://edge.example/parse-laudo', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ laudoId: id, status: 'concluido' }),
  })
  assert.equal(await readRequestBody(unknownKey), null)

  const oversized = new Request('https://edge.example/parse-laudo', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ laudoId: 'x'.repeat(5 * 1024) }),
  })
  assert.equal(await readRequestBody(oversized), null)
})

test('parse-laudo bounds provider envelopes before parsing JSON', async () => {
  const parsed = await readBoundedJsonResponse(new Response('{"ok":true}', {
    headers: { 'Content-Type': 'application/json' },
  }))
  assert.deepEqual(parsed, { ok: true })

  await assert.rejects(() => readBoundedJsonResponse(new Response('not-json')))
  await assert.rejects(() => readBoundedJsonResponse(new Response('{}', {
    headers: { 'Content-Length': String(MAX_PROVIDER_RESPONSE_BYTES + 1) },
  })))
})

test('parse-laudo validates provider output locally and removes clinical staging', () => {
  const valid = {
    valor: 1.2,
    interpretacao_ia: {
      resumo: 'Achado transcrito do laudo.',
      alertas: ['Revisar com o medico-veterinario.'],
      estadiamento_iris_sugerido: '3',
    },
  }

  assert.doesNotThrow(() => assertJsonMatchesSchema(valid, inferenceSchema))
  const contained = containClinicalInference(valid, inferenceSchema)
  assert.equal(
    (contained.interpretacao_ia as Record<string, unknown>).estadiamento_iris_sugerido,
    null,
  )
  assert.equal(valid.interpretacao_ia.estadiamento_iris_sugerido, '3')

  assert.throws(() => assertJsonMatchesSchema({ ...valid, injected: true }, inferenceSchema))
  assert.throws(() => assertJsonMatchesSchema({ ...valid, valor: '1.2' }, inferenceSchema))
  assert.throws(() => assertJsonMatchesSchema({
    ...valid,
    interpretacao_ia: { ...valid.interpretacao_ia, resumo: 'x'.repeat(17 * 1024) },
  }, inferenceSchema))

  assert.equal(isIsoCivilDate('2024-02-29'), true)
  assert.equal(isIsoCivilDate('2026-02-29'), false)
  assert.equal(isIsoCivilDate('29/02/2024'), false)

  const datedSchema = {
    ...inferenceSchema,
    properties: {
      ...inferenceSchema.properties,
      data_coleta: { type: ['string', 'null'] },
      data_resultado: { type: ['string', 'null'] },
    },
    required: [...inferenceSchema.required, 'data_coleta', 'data_resultado'],
  }
  assert.doesNotThrow(() => containClinicalInference({
    ...valid,
    data_coleta: '2024-02-29',
    data_resultado: null,
  }, datedSchema))
  assert.throws(() => containClinicalInference({
    ...valid,
    data_coleta: '2026-02-29',
    data_resultado: null,
  }, datedSchema), /data civil invalida/)
  assert.throws(() => containClinicalInference({
    ...valid,
    data_coleta: null,
    data_resultado: '2026-04-31',
  }, datedSchema), /data civil invalida/)
})

// AUDIT-001 Fase 2 (Tarefas 2.2/2.3): parse-laudo/index.ts e um arquivo Deno —
// nao e importado/executado no test runner do Node (sem Deno no sandbox; a
// validacao Deno roda no CI). Por isso este contrato e estatico/textual sobre
// o fonte, no mesmo espirito do teste existente em production-safety.test.ts,
// mas focado especificamente no contrato das RPCs transacionais
// (supabase/migrations/20260718110000_laudo_claim_finalize_refund.sql) e na
// proveniencia da IA gravada por finalize_laudo_ia.
test('parse-laudo edge function calls claim/finalize/refund RPCs and never the old quota/status pattern', () => {
  const source = readFileSync(
    resolve(import.meta.dirname, '../../../supabase/functions/parse-laudo/index.ts'),
    'utf8',
  )
  const dbTypes = readFileSync(
    resolve(import.meta.dirname, '../../../supabase/functions/parse-laudo/database.types.ts'),
    'utf8',
  )

  // Presenca das tres RPCs transacionais (claim reserva cota ANTES da chamada
  // externa; finalize grava resultado+proveniencia+consumo; refund compensa).
  assert.match(source, /\.rpc\("claim_laudo_ia",/)
  assert.match(source, /\.rpc\("finalize_laudo_ia",/)
  assert.match(source, /\.rpc\("refund_laudo_ia",/)

  // Ausencia total do padrao antigo: SELECT de cota, update manual de status/
  // erro_ia/resultado_ia e increment_ai_quota no fim do fluxo feliz.
  assert.doesNotMatch(source, /increment_ai_quota/)
  assert.doesNotMatch(source, /ai_quota_used|ai_quota_limit/)
  assert.doesNotMatch(source, /\.update\(\{\s*status:/)
  assert.doesNotMatch(source, /\.in\("status", \["pendente", "erro"\]\)/)

  // idempotency_key e gerada uma vez por requisicao (nao reaproveitada entre
  // chamadas nem lida do body do cliente).
  assert.match(source, /const idempotencyKey = crypto\.randomUUID\(\)/)
  assert.equal(source.match(/crypto\.randomUUID\(\)/g)?.length, 1)
  assert.doesNotMatch(source, /body\??\.idempotencyKey|idempotencyKey:\s*body/)

  // refund_laudo_ia nunca e chamado antes de activeClaim existir: a unica
  // chamada a refund no arquivo fica dentro do bloco guardado por
  // `if (supabase && activeClaim)`. ITER-002.1 (AC4): o alvo passou a ser a
  // chamada de `confirmRefund(` (que executa o rpc e confere a disposicao);
  // continua exigida uma unica ocorrencia, depois da guarda. O literal do rpc
  // segue unico e dentro da mesma guarda (lambda injetada em confirmRefund).
  const guardIndex = source.indexOf('if (supabase && activeClaim)')
  const confirmIndex = source.indexOf('await confirmRefund(')
  const refundIndex = source.indexOf('.rpc("refund_laudo_ia",')
  assert.ok(guardIndex >= 0 && confirmIndex > guardIndex)
  assert.equal(source.match(/confirmRefund\(/g)?.length, 1)
  assert.ok(refundIndex > confirmIndex)
  assert.equal(source.match(/\.rpc\("refund_laudo_ia",/g)?.length, 1)

  // PROMPT_VERSION versionado localmente e presente na proveniencia gravada
  // por finalize_laudo_ia.
  assert.match(source, /const PROMPT_VERSION = "2026-08-29\.1"/)
  assert.match(source, /p_provenance: provenance/)
  assert.match(source, /prompt_version: PROMPT_VERSION/)
  assert.match(source, /pdf_sha256: input\.pdfSha256/)
  assert.match(source, /pdf_bytes: input\.pdfBytes/)
  assert.match(source, /schema_name: HEMOGRAMA_SCHEMA\.name/)
  assert.match(source, /schema_version: HEMOGRAMA_SCHEMA\.version/)

  // Todo error_code enviado a refund vem de um classificador tipado (nunca de
  // string livre), e a allowlist fechada da migration 20260718110000 esta
  // espelhada em database.types.ts.
  assert.match(source, /p_error_code: classified\.code/)
  const allowlist = [
    'provider_timeout',
    'provider_rate_limited',
    'provider_unavailable',
    'provider_rejected',
    'storage_missing',
    'invalid_pdf',
    'invalid_provider_response',
    'invalid_result_schema',
    'result_too_large',
    'worker_crashed',
    'internal_processing_error',
    'attempts_exhausted',
  ]
  for (const code of allowlist) {
    assert.match(dbTypes, new RegExp(`"${code}"`))
  }
  // Nenhum error_code fora da allowlist deve ser produzido pelo classificador:
  // todo `new ProviderFailure(..., "codigo", true|false)` no arquivo usa um dos
  // 12 codigos (o token imediatamente antes do retryable boolean).
  const providerFailureCodes = [...source.matchAll(/"([a-z_]+)"\s*,\s*(?:true|false)/g)]
    .map((match) => match[1])
  assert.ok(providerFailureCodes.length > 0)
  for (const code of providerFailureCodes) {
    assert.ok(allowlist.includes(code), `error_code fora da allowlist: ${code}`)
  }
})

test('parse-laudo accepts only the current clinic-scoped storage contract', () => {
  const source = readFileSync(
    resolve(import.meta.dirname, '../../../supabase/functions/parse-laudo/index.ts'),
    'utf8',
  )

  // ITER-002.1 (D1/AC7): o path canônico deixou de ser conferido na Edge
  // antes do claim (resposta distinguível para terceiros); quem confere é
  // claim_laudo_ia (`path_mismatch`, depois de autorizar), e o download usa o
  // bucket/path devolvidos pelo claim. Execução coberta nos testes AC7.
  assert.doesNotMatch(source, /expectedStoragePath/)
  assert.match(source, /\.from\(claimResult\.storage_bucket\)\s*\.download\(claimResult\.storage_path\)/)
  assert.doesNotMatch(source, /storage_path\.startsWith\(`\$\{user\.id\}\//)
})

// ── ITER-002: orçamento de tempo (AC8/D2), retentativa (AC1/AC2) e leitura
//    completa da resposta do provedor (AC9/D6), com respostas simuladas. ────

/** Relógio virtual: `sleep` e as tentativas avançam o tempo sem esperar. */
function virtualClock(start = 1_000_000) {
  let now = start
  return {
    now: () => now,
    advance: (ms: number) => { now += ms },
    sleep: async (ms: number) => { now += ms },
  }
}

function timeoutError() {
  return new DOMException('The operation timed out.', 'TimeoutError')
}

const geminiJson = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

const geminiOk = (parts: Array<Record<string, unknown>>, finishReason: string | undefined = 'STOP') =>
  geminiJson({ candidates: [{ content: { parts }, ...(finishReason ? { finishReason } : {}) }] })

function geminiParse(response: Response) {
  return readBoundedJsonResponse(response).then(extractGeminiOutputText)
}

test('D2: o orçamento global cabe na lease com folga e abaixo do idle timeout de 150 s', () => {
  assert.equal(LAUDO_IA_LEASE_MS, 180_000)
  assert.ok(PROVIDER_BUDGET_MS <= 120_000)
  assert.ok(FINALIZE_CUTOFF_MS > PROVIDER_BUDGET_MS)
  assert.ok(FINALIZE_CUTOFF_MS < 150_000, 'finalize precisa terminar antes do request idle timeout')
  assert.ok(LAUDO_IA_LEASE_MS - FINALIZE_CUTOFF_MS >= 30_000, 'folga para a latência do finalize')

  const clock = virtualClock()
  const deadline = createDeadline(PROVIDER_BUDGET_MS, clock.now)
  assert.equal(canFinalizeWithinLease(deadline), true)
  clock.advance(FINALIZE_CUTOFF_MS - 1)
  assert.equal(canFinalizeWithinLease(deadline), true)
  clock.advance(1)
  assert.equal(canFinalizeWithinLease(deadline), false)
})

test('AC2: timeout do provedor vira nova tentativa dentro da mesma requisição', async () => {
  const clock = virtualClock()
  const deadline = createDeadline(PROVIDER_BUDGET_MS, clock.now)
  const signals: number[] = []
  let calls = 0

  const text = await callProviderWithRetries({
    provider: 'Gemini',
    deadline,
    sleep: clock.sleep,
    createTimeoutSignal: (ms) => { signals.push(ms); return new AbortController().signal },
    attempt: async () => {
      calls += 1
      if (calls === 1) {
        clock.advance(45_000)
        throw timeoutError()
      }
      return geminiOk([{ text: '{"ok":true}' }])
    },
    parse: geminiParse,
  })

  assert.equal(text, '{"ok":true}')
  assert.equal(calls, 2)
  // Cada tentativa recebe no máximo o que resta do prazo global.
  assert.ok(signals.every((ms) => ms <= PROVIDER_BUDGET_MS))
  assert.ok(signals[1] <= PROVIDER_BUDGET_MS - 45_000 - 2_000)
})

test('AC8: pior caso simulado termina antes do prazo e como falha recuperável', async () => {
  const clock = virtualClock()
  const deadline = createDeadline(PROVIDER_BUDGET_MS, clock.now)
  let calls = 0

  await assert.rejects(
    () => callProviderWithRetries({
      provider: 'Gemini',
      deadline,
      sleep: clock.sleep,
      // Simula AbortSignal.timeout: a tentativa consome exatamente o tempo
      // concedido e termina em timeout.
      createTimeoutSignal: (ms) => {
        const controller = new AbortController()
        ;(controller.signal as AbortSignal & { grantedMs?: number }).grantedMs = ms
        return controller.signal
      },
      attempt: async (signal) => {
        calls += 1
        clock.advance((signal as AbortSignal & { grantedMs?: number }).grantedMs ?? 0)
        throw timeoutError()
      },
      parse: geminiParse,
    }),
    (error: unknown) => {
      assert.ok(error instanceof ProviderFailure)
      assert.equal(error.errorCode, 'provider_timeout')
      assert.equal(error.retryable, true)
      return true
    },
  )

  // Nunca ultrapassa o orçamento: tudo (tentativas + backoff) <= 120 s, e o
  // finalize não seria chamado fora do corte (o handler checa antes).
  assert.ok(deadline.elapsed() <= PROVIDER_BUDGET_MS, `elapsed=${deadline.elapsed()}`)
  assert.ok(deadline.elapsed() < LAUDO_IA_LEASE_MS)
  assert.ok(calls >= 2 && calls <= 3)
})

test('AC8: download lento estoura o prazo global como provider_timeout recuperável', async () => {
  const clock = virtualClock()
  const deadline = createDeadline(PROVIDER_BUDGET_MS, clock.now)
  clock.advance(PROVIDER_BUDGET_MS)

  await assert.rejects(
    () => withDeadline(new Promise(() => undefined), deadline),
    (error: unknown) => error instanceof ProviderFailure
      && error.errorCode === 'provider_timeout'
      && error.retryable === true,
  )

  // Com prazo restante, o trabalho que termina a tempo é devolvido intacto.
  const fresh = createDeadline(PROVIDER_BUDGET_MS)
  assert.equal(await withDeadline(Promise.resolve('pdf'), fresh), 'pdf')

  // Trabalho que não termina: o timer do prazo rejeita (timers simulados).
  let fire: (() => void) | null = null
  const fakeTimers = {
    setTimeout: ((callback: () => void) => { fire = callback; return 1 }) as unknown as typeof setTimeout,
    clearTimeout: (() => undefined) as unknown as typeof clearTimeout,
  }
  const pending = withDeadline(new Promise(() => undefined), fresh, fakeTimers)
  ;(fire as unknown as () => void)()
  await assert.rejects(() => pending, /Orçamento de tempo/)
})

test('AC1: 429 e 5xx são recuperáveis; 4xx encerra sem nova tentativa', async () => {
  const clock = virtualClock()
  let calls = 0
  const text = await callProviderWithRetries({
    provider: 'Gemini',
    deadline: createDeadline(PROVIDER_BUDGET_MS, clock.now),
    sleep: clock.sleep,
    createTimeoutSignal: () => new AbortController().signal,
    attempt: async () => {
      calls += 1
      if (calls === 1) return geminiJson({}, 429)
      if (calls === 2) return geminiJson({}, 503)
      return geminiOk([{ text: '{}' }])
    },
    parse: geminiParse,
  })
  assert.equal(text, '{}')
  assert.equal(calls, 3)

  let rejectedCalls = 0
  await assert.rejects(
    () => callProviderWithRetries({
      provider: 'Gemini',
      deadline: createDeadline(PROVIDER_BUDGET_MS, clock.now),
      sleep: clock.sleep,
      createTimeoutSignal: () => new AbortController().signal,
      attempt: async () => { rejectedCalls += 1; return geminiJson({}, 400) },
      parse: geminiParse,
    }),
    (error: unknown) => error instanceof ProviderFailure
      && error.errorCode === 'provider_rejected'
      && error.retryable === false,
  )
  assert.equal(rejectedCalls, 1)

  // Três 503 seguidos esgotam as tentativas e terminam recuperáveis.
  await assert.rejects(
    () => callProviderWithRetries({
      provider: 'Gemini',
      deadline: createDeadline(PROVIDER_BUDGET_MS, clock.now),
      sleep: clock.sleep,
      createTimeoutSignal: () => new AbortController().signal,
      attempt: async () => geminiJson({}, 503),
      parse: geminiParse,
    }),
    (error: unknown) => error instanceof ProviderFailure
      && error.errorCode === 'provider_unavailable'
      && error.retryable === true,
  )
})

test('AC9: Gemini com várias partes concatena todas; uma parte continua funcionando', async () => {
  const json = JSON.stringify({ serie_vermelha: { hemacias: 7.1 }, laboratorio: null })
  const split = [json.slice(0, 10), json.slice(10, 25), json.slice(25)]

  const multi = extractGeminiOutputText({
    candidates: [{
      content: { parts: [{ text: 'pensando…', thought: true }, ...split.map((text) => ({ text }))] },
      finishReason: 'STOP',
    }],
  })
  assert.equal(multi, json)
  assert.deepEqual(JSON.parse(multi), JSON.parse(json))

  assert.equal(
    extractGeminiOutputText({ candidates: [{ content: { parts: [{ text: json }] }, finishReason: 'STOP' }] }),
    json,
  )

  // Via fluxo completo (resposta HTTP simulada).
  const clock = virtualClock()
  const text = await callProviderWithRetries({
    provider: 'Gemini',
    deadline: createDeadline(PROVIDER_BUDGET_MS, clock.now),
    sleep: clock.sleep,
    createTimeoutSignal: () => new AbortController().signal,
    attempt: async () => geminiOk(split.map((part) => ({ text: part }))),
    parse: geminiParse,
  })
  assert.equal(text, json)
})

test('AC9/D6: resposta truncada por limite de tokens não é aceita e é terminal', async () => {
  const truncated = { candidates: [{ content: { parts: [{ text: '{"serie_vermelha": {"hema' }] }, finishReason: 'MAX_TOKENS' }] }
  assert.throws(
    () => extractGeminiOutputText(truncated),
    (error: unknown) => error instanceof ProviderFailure
      && error.errorCode === 'result_too_large'
      && error.retryable === false,
  )

  const clock = virtualClock()
  let calls = 0
  await assert.rejects(
    () => callProviderWithRetries({
      provider: 'Gemini',
      deadline: createDeadline(PROVIDER_BUDGET_MS, clock.now),
      sleep: clock.sleep,
      createTimeoutSignal: () => new AbortController().signal,
      attempt: async () => { calls += 1; return geminiJson(truncated) },
      parse: geminiParse,
    }),
    (error: unknown) => error instanceof ProviderFailure && error.errorCode === 'result_too_large',
  )
  assert.equal(calls, 1, 'truncamento não gasta novas tentativas pagas')

  // Outros términos anormais e bloqueio também não viram resultado.
  assert.throws(() => extractGeminiOutputText({ candidates: [{ content: { parts: [{ text: '{}' }] }, finishReason: 'SAFETY' }] }), ProviderFailure)
  assert.throws(() => extractGeminiOutputText({ promptFeedback: { blockReason: 'OTHER' } }), /recusou/)
  assert.throws(() => extractGeminiOutputText({ candidates: [] }), ProviderFailure)
  assert.throws(() => extractGeminiOutputText({ candidates: [{ content: { parts: [] }, finishReason: 'STOP' }] }), ProviderFailure)
  assert.ok(MAX_OUTPUT_TOKENS >= 8192)
})

test('AC9: OpenAI Responses concatena blocos e recusa status incomplete', () => {
  const json = '{"a":1,"b":2}'
  assert.equal(extractOpenAIOutputText({
    status: 'completed',
    output: [
      { type: 'reasoning', content: [] },
      { type: 'message', content: [{ type: 'output_text', text: json.slice(0, 6) }, { type: 'output_text', text: json.slice(6) }] },
    ],
  }), json)

  assert.throws(
    () => extractOpenAIOutputText({ status: 'incomplete', incomplete_details: { reason: 'max_output_tokens' }, output: [] }),
    (error: unknown) => error instanceof ProviderFailure && error.errorCode === 'result_too_large' && !error.retryable,
  )
  assert.throws(
    () => extractOpenAIOutputText({ status: 'incomplete', incomplete_details: { reason: 'content_filter' } }),
    (error: unknown) => error instanceof ProviderFailure && error.errorCode === 'provider_rejected',
  )
  assert.throws(() => extractOpenAIOutputText({ status: 'failed', output: [] }), ProviderFailure)
  assert.throws(
    () => extractOpenAIOutputText({ status: 'completed', output: [{ content: [{ type: 'refusal', refusal: 'x' }] }] }),
    /recusou/,
  )
})

test('AC1/AC10: disposições do claim viram respostas coerentes (processing sem claim_id, awaiting_review)', () => {
  assert.deepEqual(planClaimDisposition('claimed'), { proceed: true })
  assert.deepEqual(planClaimDisposition('reclaimed'), { proceed: true })

  const processing = planClaimDisposition('processing')
  assert.equal(processing.proceed, false)
  if (!processing.proceed) assert.equal(processing.retryable, true)

  const review = planClaimDisposition('awaiting_review')
  assert.equal(review.proceed, false)
  if (!review.proceed) {
    assert.equal(review.reviewRequired, true)
    assert.match(review.error, /revis/)
  }

  for (const disposition of ['already_completed', 'attempts_exhausted', 'terminal', 'surpresa', null]) {
    const plan = planClaimDisposition(disposition)
    assert.equal(plan.proceed, false)
  }

  // Falha recuperável promete que a reserva foi mantida; terminal, que voltou.
  assert.match(publicFailureMessage('provider_timeout', 'kept'), /mantida/)
  assert.match(publicFailureMessage('result_too_large', 'returned'), /devolvida/)
})

test('ITER-002: parse-laudo usa a chave da requisição no finalize/refund, prazo global e revisão', () => {
  const source = readFileSync(
    resolve(import.meta.dirname, '../../../supabase/functions/parse-laudo/index.ts'),
    'utf8',
  )
  const contracts = readFileSync(
    resolve(import.meta.dirname, '../../../supabase/functions/parse-laudo/contracts.ts'),
    'utf8',
  )

  // Chave por requisição, registrada no activeClaim e reusada em finalize/refund.
  assert.match(source, /idempotencyKey,\n\s+claimId: claimResult\.claim_id/)
  assert.equal(source.match(/p_idempotency_key: activeClaim\.idempotencyKey/g)?.length, 2)

  // Prazo criado antes do claim; download e provedor sob o prazo; corte do finalize.
  const deadlineIndex = source.indexOf('const deadline = createDeadline(PROVIDER_BUDGET_MS)')
  const claimIndex = source.indexOf('.rpc("claim_laudo_ia",')
  assert.ok(deadlineIndex > 0 && deadlineIndex < claimIndex)
  assert.match(source, /withDeadline\(\s*supabase\.storage/)
  assert.match(source, /callGemini\(geminiKey, modelUsed, base64Pdf, fileName, deadline\)/)
  assert.match(source, /callOpenAI\(openaiKey, modelUsed, base64Pdf, fileName, deadline\)/)
  const cutoffIndex = source.indexOf('if (!canFinalizeWithinLease(deadline))')
  const finalizeIndex = source.indexOf('.rpc("finalize_laudo_ia",')
  assert.ok(cutoffIndex > 0 && cutoffIndex < finalizeIndex)
  assert.doesNotMatch(source, /AbortSignal\.timeout\(30_000\)/)

  // AC9: nada de ler só parts[0].
  assert.doesNotMatch(source, /parts\[0\]/)
  assert.match(source, /maxOutputTokens: MAX_OUTPUT_TOKENS/)
  assert.match(source, /max_output_tokens: MAX_OUTPUT_TOKENS/)

  // AC10 + D4: resposta indica revisão; populate_exam_result_items saiu.
  assert.match(source, /reviewRequired: true,\n\s+laudoStatus: "aguardando_revisao"/)
  assert.doesNotMatch(source, /\.rpc\(\s*"populate_exam_result_items"/)

  // Todo error_code produzido em contracts.ts está na allowlist do banco.
  const allowlist = new Set([
    'provider_timeout', 'provider_rate_limited', 'provider_unavailable', 'provider_rejected',
    'storage_missing', 'invalid_pdf', 'invalid_provider_response', 'invalid_result_schema',
    'result_too_large', 'worker_crashed', 'internal_processing_error', 'attempts_exhausted',
  ])
  const codes = [...contracts.matchAll(/"([a-z_]+)"\s*,\s*(?:true|false)\s*,?\s*\)/g)].map((match) => match[1])
  assert.ok(codes.length >= 10)
  for (const code of codes) assert.ok(allowlist.has(code), `error_code fora da allowlist: ${code}`)
})

// ── ITER-002.1 (Q-02): desfecho da cota pela disposição do refund ──────
//    Os testes abaixo EXECUTAM confirmRefund com cliente de RPC e logger
//    simulados (AC1, AC2, AC4) e publicFailureMessage (AC3).

const SYNTHETIC_IDS = {
  clinic: '00000000-0000-4000-8000-0000000000c1',
  actor: '00000000-0000-4000-8000-0000000000a1',
  laudo: '00000000-0000-4000-8000-0000000000b1',
  claim: '00000000-0000-4000-8000-0000000000d1',
  token: '00000000-0000-4000-8000-0000000000e1',
  key: '00000000-0000-4000-8000-0000000000f1',
}

function refundArgs(retryable: boolean): RefundLaudoIaArgs {
  return {
    p_clinic_id: SYNTHETIC_IDS.clinic,
    p_actor_user_id: SYNTHETIC_IDS.actor,
    p_laudo_id: SYNTHETIC_IDS.laudo,
    p_claim_id: SYNTHETIC_IDS.claim,
    p_claim_token: SYNTHETIC_IDS.token,
    p_idempotency_key: SYNTHETIC_IDS.key,
    p_retryable: retryable,
    p_error_code: retryable ? 'provider_timeout' : 'result_too_large',
  }
}

async function runRefund(retryable: boolean, reply: RefundRpcResult | Error) {
  const calls: RefundLaudoIaArgs[] = []
  const logs: string[] = []
  const outcome = await confirmRefund(
    {
      callRefund: async (args) => {
        calls.push(args)
        if (reply instanceof Error) throw reply
        return reply
      },
      logRefundFailure: (code) => logs.push(code),
    },
    refundArgs(retryable),
  )
  return { outcome, calls, logs }
}

const row = (disposition: unknown) => ({ data: [{ disposition, quota_used: 1, quota_limit: 5 }], error: null })

test('AC1/AC4: reserva mantida só com retryable_reserved/already_retryable em pedido recuperável', async () => {
  for (const disposition of ['retryable_reserved', 'already_retryable']) {
    const { outcome, calls, logs } = await runRefund(true, row(disposition))
    assert.equal(outcome.outcome, 'kept', disposition)
    assert.equal(calls.length, 1)
    assert.deepEqual(calls[0], refundArgs(true), 'argumentos repassados sem alteração')
    assert.deepEqual(logs, [], 'desfecho confirmado não loga refund_failed')
  }
  // Disposição de "mantida" num pedido terminal é incoerente: não confirmada.
  const incoherent = await runRefund(false, row('retryable_reserved'))
  assert.equal(incoherent.outcome.outcome, 'unconfirmed')
  assert.deepEqual(incoherent.logs, ['unexpected_disposition'])
})

test('AC1/AC4: devolução confirmada, inclusive refunded na 3ª tentativa de pedido recuperável', async () => {
  for (const disposition of ['refunded', 'already_refunded']) {
    const terminal = await runRefund(false, row(disposition))
    assert.equal(terminal.outcome.outcome, 'returned', disposition)
    assert.deepEqual(terminal.logs, [])
  }
  // p_retryable = true + refunded = attempt_count >= 3: o banco liberou a reserva.
  const third = await runRefund(true, row('refunded'))
  assert.equal(third.outcome.outcome, 'returned')
  const message = publicFailureMessage('provider_timeout', third.outcome.outcome)
  assert.match(message, /A cota foi devolvida/)
  assert.doesNotMatch(message, /mantida/)
})

test('AC1/AC2/AC4: erro de RPC, exceção, resposta vazia e disposição desconhecida não confirmam e logam só código', async () => {
  const rawDbMessage = `stale_or_invalid_claim detail ${SYNTHETIC_IDS.laudo} clinics/${SYNTHETIC_IDS.clinic}/laudos/x.pdf`
  const cases: Array<[string, RefundRpcResult | Error, string]> = [
    ['erro de RPC conhecido', { data: null, error: { message: 'claim_not_found', code: 'P0002' } }, 'claim_not_found'],
    ['erro de RPC service_role', { data: null, error: { message: 'service_role_required', code: '42501' } }, 'service_role_required'],
    ['erro de RPC com texto cru', { data: null, error: { message: rawDbMessage, code: 'P0001' } }, 'unknown'],
    ['exceção de rede', new Error(`fetch failed ${SYNTHETIC_IDS.claim}`), 'rpc_exception'],
    ['data vazio', { data: [], error: null }, 'empty_response'],
    ['data nulo', { data: null, error: null }, 'empty_response'],
    ['linha sem disposição', { data: [{}], error: null }, 'empty_response'],
    ['disposição desconhecida', row('surpresa'), 'unexpected_disposition'],
  ]
  for (const [label, reply, expectedCode] of cases) {
    for (const retryable of [true, false]) {
      const { outcome, logs } = await runRefund(retryable, reply)
      assert.equal(outcome.outcome, 'unconfirmed', label)
      assert.deepEqual(logs, [expectedCode], label)
      for (const logged of logs) {
        assert.ok((REFUND_FAILURE_LOG_CODES as readonly string[]).includes(logged), `${label}: código fora da allowlist`)
        for (const id of Object.values(SYNTHETIC_IDS)) assert.ok(!logged.includes(id), `${label}: id no log`)
        assert.ok(!logged.includes('clinics/'), `${label}: path no log`)
      }
    }
  }
})

test('AC3: mensagem pública segue o desfecho confirmado, nunca a classificação sozinha', () => {
  const codes = [
    'provider_timeout', 'provider_rate_limited', 'provider_unavailable', 'provider_rejected',
    'storage_missing', 'invalid_pdf', 'invalid_provider_response', 'invalid_result_schema',
    'result_too_large', 'worker_crashed', 'internal_processing_error', 'attempts_exhausted',
  ] as const
  const outcomes: QuotaOutcome[] = ['kept', 'returned', 'unconfirmed']
  for (const code of codes) {
    for (const outcome of outcomes) {
      const message = publicFailureMessage(code, outcome)
      const saysKept = /mantida/.test(message)
      const saysReturned = /devolvida/.test(message)
      assert.equal(saysKept, outcome === 'kept', `${code}/${outcome}: "mantida"`)
      assert.equal(saysReturned, outcome === 'returned', `${code}/${outcome}: "devolvida"`)
      if (outcome === 'kept') assert.ok(message.includes(QUOTA_KEPT_SENTENCE))
      if (outcome === 'returned') assert.ok(message.includes(QUOTA_RETURNED_SENTENCE))
      if (outcome === 'unconfirmed') assert.ok(message.includes(QUOTA_UNCONFIRMED_SENTENCE))
    }
  }
})

// ── ITER-002.1 (D1/AC7): sem pré-filtro por vet_id, nada do laudo antes do
//    claim. Executa decidePreClaim e mapClaimRpcError e simula o percurso
//    "busca do laudo → claim" com um banco falso que aplica a regra do claim.

type FakeLaudo = { clinic_id: string | null; storage_path: string; vet_id: string; created_by: string | null }
type FakeActor = { id: string; clinicId: string | null; role: 'vet' | 'clinic_admin' | null }

const CLINIC_A = '00000000-0000-4000-8000-00000000000a'
const CLINIC_B = '00000000-0000-4000-8000-00000000000b'
const LAUDO_ID = '00000000-0000-4000-8000-0000000000aa'
const canonicalPath = (clinicId: string | null) => `clinics/${clinicId}/laudos/${LAUDO_ID}/original.pdf`

/**
 * Percurso do handler até o claim, com dependências injetadas: a busca
 * (service role) só alimenta decidePreClaim; o "claim" falso segue a regra do
 * banco (membership + autoria/clinic_admin antes de path). Devolve a resposta
 * pública e os logs emitidos.
 */
function runUntilClaim(laudo: FakeLaudo | null, actor: FakeActor) {
  const logs: string[] = []
  const decision = decidePreClaim({ data: laudo ? { clinic_id: laudo.clinic_id } : null, error: null }, (event) => logs.push(event))
  if (!decision.proceed) return { response: decision.response, logs, reachedClaim: false }

  let claimError: string | null = null
  if (!laudo || actor.clinicId !== decision.clinicId || !actor.role) claimError = 'laudo_not_found'
  else if (actor.role !== 'clinic_admin' && laudo.vet_id !== actor.id && laudo.created_by !== actor.id) claimError = 'laudo_not_found'
  else if (laudo.storage_path !== canonicalPath(laudo.clinic_id)) claimError = 'path_mismatch'

  if (claimError) {
    return { response: mapClaimRpcError(claimError, (event) => logs.push(event)), logs, reachedClaim: true }
  }
  return { response: null, logs, reachedClaim: true }
}

test('AC7(c): autor por vet_id, autor por created_by e clinic_admin não autor seguem para o claim', () => {
  const author = { id: 'u-vet', clinicId: CLINIC_A, role: 'vet' as const }
  const creator = { id: 'u-creator', clinicId: CLINIC_A, role: 'vet' as const }
  const admin = { id: 'u-admin', clinicId: CLINIC_A, role: 'clinic_admin' as const }
  const laudo: FakeLaudo = { clinic_id: CLINIC_A, storage_path: canonicalPath(CLINIC_A), vet_id: 'u-vet', created_by: 'u-creator' }

  assert.deepEqual(decidePreClaim({ data: { clinic_id: CLINIC_A }, error: null }, () => assert.fail('sem log')), {
    proceed: true, clinicId: CLINIC_A,
  })
  for (const actor of [author, creator, admin]) {
    const run = runUntilClaim(laudo, actor)
    assert.equal(run.reachedClaim, true, actor.id)
    assert.equal(run.response, null, `${actor.id} é aceito pelo claim`)
  }
})

test('AC7(b)/(c): todo ator recusado recebe resposta idêntica à de laudo inexistente, sem log com dados', () => {
  const notFound = JSON.stringify(laudoNotFoundResponse())
  assert.deepEqual(laudoNotFoundResponse(), { status: 200, body: { success: false, error: LAUDO_NOT_FOUND_MESSAGE } })

  const nonAuthorMember = { id: 'u-other', clinicId: CLINIC_A, role: 'vet' as const }
  const otherClinic = { id: 'u-b', clinicId: CLINIC_B, role: 'clinic_admin' as const }
  const healthy: FakeLaudo = { clinic_id: CLINIC_A, storage_path: canonicalPath(CLINIC_A), vet_id: 'u-vet', created_by: 'u-vet' }
  const noClinic: FakeLaudo = { ...healthy, clinic_id: null }
  const badPath: FakeLaudo = { ...healthy, storage_path: 'legacy/u-vet/x.pdf' }

  const scenarios: Array<[string, FakeLaudo | null, FakeActor]> = [
    ['laudo inexistente', null, nonAuthorMember],
    ['membro não autor nem admin', healthy, nonAuthorMember],
    ['ator de outra clínica', healthy, otherClinic],
    ['clinic_id nulo, ator recusado', noClinic, otherClinic],
    ['clinic_id nulo, até para o autor', noClinic, { id: 'u-vet', clinicId: CLINIC_A, role: 'vet' }],
    ['path não canônico, membro não autor', badPath, nonAuthorMember],
    ['path não canônico, outra clínica', badPath, otherClinic],
  ]
  for (const [label, laudo, actor] of scenarios) {
    const run = runUntilClaim(laudo, actor)
    assert.equal(JSON.stringify(run.response), notFound, `${label}: corpo e status iguais ao de laudo inexistente`)
    assert.ok(!('code' in (run.response?.body ?? {})), `${label}: sem code`)
    for (const logged of run.logs) {
      assert.match(logged, /^[a-z_]+$/, `${label}: log só com evento`)
      for (const secret of [LAUDO_ID, CLINIC_A, CLINIC_B, actor.id, 'clinics/', 'legacy/']) {
        assert.ok(!logged.includes(secret), `${label}: log contém dado`)
      }
    }
  }
  // Erro de leitura com service role também é indistinguível.
  const lookupError = decidePreClaim({ data: null, error: new Error('db down') }, () => undefined)
  assert.equal(lookupError.proceed, false)
  if (!lookupError.proceed) assert.equal(JSON.stringify(lookupError.response), notFound)
})

test('AC7(b)/(c): path_mismatch do claim (ator autorizado) mostra arquivo não pronto', () => {
  const author = { id: 'u-vet', clinicId: CLINIC_A, role: 'vet' as const }
  const badPath: FakeLaudo = { clinic_id: CLINIC_A, storage_path: 'legacy/u-vet/x.pdf', vet_id: 'u-vet', created_by: null }
  const run = runUntilClaim(badPath, author)
  assert.equal(run.reachedClaim, true)
  assert.match(String(run.response?.body.error), /não está pronto para análise/)
  assert.notEqual(JSON.stringify(run.response), JSON.stringify(laudoNotFoundResponse()))

  // Demais erros do claim: cota esgotada tem code próprio; indisponível é 503.
  assert.equal(mapClaimRpcError('quota_exhausted', () => undefined).body.code, 'quota_exhausted')
  assert.equal(mapClaimRpcError('service_role_required', () => undefined).status, 503)
  const events: string[] = []
  mapClaimRpcError(`erro cru ${LAUDO_ID}`, (event) => events.push(event))
  assert.deepEqual(events, ['claim_unexpected_failure'])
})
