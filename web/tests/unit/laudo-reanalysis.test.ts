/**
 * ITER-002.1 — reenvio de laudo pela lista e tradução honesta da resposta.
 * Todos os testes EXECUTAM as funções (nenhuma regex sobre o fonte).
 * Dados sintéticos, sem PII.
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createSingleFlight,
  decideAfterStatusCheck,
  EDGE_LAUDO_NOT_FOUND_MESSAGE,
  fetchLaudoStatus,
  interpretParseLaudoOutcome,
  LAUDO_IA_ERROR_CODES,
  NEW_ANALYSIS_ERRO_IA,
  OUTCOME_TEXT,
  REANALYSIS_NOTICE_TEXT,
  reanalysisEligibility,
  reanalysisNotice,
  reanalysisNoticeAfterFailure,
  RECOVERABLE_ERRO_IA,
  SESSION_EXPIRED_CODE,
  toLaudoStatusSnapshot,
  type ReanalysisEligibilityInput,
} from '../../src/lib/lab/laudo-reanalysis.ts'
import {
  LAUDO_NOT_FOUND_MESSAGE,
  laudoNotFoundResponse,
  mapClaimRpcError,
  planClaimDisposition,
  publicFailureMessage,
} from '../../../supabase/functions/parse-laudo/contracts.ts'

const ALL_STATUSES = ['pendente', 'processando', 'aguardando_revisao', 'concluido', 'erro', 'abandonado'] as const
const ALL_ERRO_IA: Array<string | null> = [
  ...LAUDO_IA_ERROR_CODES,
  'review_rejected',
  'stale_processing_recovered',
  null,
  'valor_desconhecido',
]
const D2_OFFERED = new Set([
  'provider_timeout', 'provider_rate_limited', 'provider_unavailable', 'storage_missing', 'worker_crashed',
  'provider_rejected', 'invalid_provider_response', 'invalid_result_schema', 'result_too_large',
  'attempts_exhausted', 'internal_processing_error', 'review_rejected', 'stale_processing_recovered',
])
const RECOVERABLE = new Set(['provider_timeout', 'provider_rate_limited', 'provider_unavailable', 'storage_missing', 'worker_crashed'])

const AUTHOR = 'user-author'
const base = (overrides: Partial<ReanalysisEligibilityInput>): ReanalysisEligibilityInput => ({
  status: 'erro',
  erroIa: 'provider_timeout',
  vetId: AUTHOR,
  createdBy: null,
  userId: AUTHOR,
  membershipRole: 'vet',
  ...overrides,
})

// ── AC5 / D2 / D5 ──────────────────────────────────────────────────────

test('AC5/D2/D5: a ação aparece só em erro com erro_ia elegível, para todos os status e códigos', () => {
  assert.equal(LAUDO_IA_ERROR_CODES.length, 12)
  for (const status of ALL_STATUSES) {
    for (const erroIa of ALL_ERRO_IA) {
      const result = reanalysisEligibility(base({ status, erroIa }))
      const expected = status === 'erro' && erroIa !== null && D2_OFFERED.has(erroIa)
      assert.equal(result.available, expected, `${status}/${String(erroIa)}`)
      if (result.available) {
        assert.equal(result.notice, RECOVERABLE.has(erroIa as string) ? 'may_reuse_reservation' : 'new_analysis')
      }
    }
  }
  // Casos nomeados da D2: invalid_pdf, nulo e desconhecido nunca oferecem.
  assert.equal(reanalysisEligibility(base({ erroIa: 'invalid_pdf' })).available, false)
  assert.equal(reanalysisEligibility(base({ erroIa: null })).available, false)
  assert.equal(reanalysisEligibility(base({ erroIa: 'valor_desconhecido' })).available, false)
  // PROD-1 depois do reaper.
  assert.deepEqual(reanalysisEligibility(base({ erroIa: 'stale_processing_recovered' })), {
    available: true, notice: 'new_analysis',
  })
})

test('AC7(d): autor por vet_id, autor por created_by e clinic_admin veem; vet não autor não vê', () => {
  const other = 'user-other'
  assert.equal(reanalysisEligibility(base({ vetId: AUTHOR, createdBy: null, userId: AUTHOR })).available, true)
  assert.equal(reanalysisEligibility(base({ vetId: other, createdBy: AUTHOR, userId: AUTHOR })).available, true)
  assert.equal(
    reanalysisEligibility(base({ vetId: other, createdBy: other, userId: AUTHOR, membershipRole: 'clinic_admin' })).available,
    true,
  )
  assert.equal(reanalysisEligibility(base({ vetId: other, createdBy: other, userId: AUTHOR, membershipRole: 'vet' })).available, false)
  assert.equal(reanalysisEligibility(base({ vetId: other, createdBy: null, userId: AUTHOR, membershipRole: null })).available, false)
  // Colunas nulas não casam com nada.
  assert.equal(reanalysisEligibility(base({ vetId: null, createdBy: null, userId: AUTHOR, membershipRole: 'vet' })).available, false)
})

// ── AC8 ─────────────────────────────────────────────────────────────────

test('AC8: aviso de cota por erro_ia, com três saídas e a (b) sem afirmar a reserva', () => {
  for (const erroIa of ALL_ERRO_IA) {
    const notice = reanalysisNotice(erroIa)
    if (erroIa !== null && RECOVERABLE_ERRO_IA.includes(erroIa)) assert.equal(notice, 'may_reuse_reservation', String(erroIa))
    else if (erroIa !== null && NEW_ANALYSIS_ERRO_IA.includes(erroIa)) assert.equal(notice, 'new_analysis', String(erroIa))
    else assert.equal(notice, 'neutral', String(erroIa))
  }
  assert.equal(reanalysisNotice('invalid_pdf'), 'neutral')
  assert.equal(reanalysisNotice(undefined), 'neutral')

  assert.match(REANALYSIS_NOTICE_TEXT.new_analysis, /consome 1 análise/)
  const mayReuse = REANALYSIS_NOTICE_TEXT.may_reuse_reservation
  assert.match(mayReuse, /Se a reserva/)
  assert.match(mayReuse, /se o sistema já a tiver devolvido, esta análise consome 1 análise/)
  assert.doesNotMatch(mayReuse, /reserva (?:será|foi) mantida|reserva existe/)
  assert.doesNotMatch(REANALYSIS_NOTICE_TEXT.neutral, /mantida|devolvida/)
})

// ── AC6 / AC9 ───────────────────────────────────────────────────────────

const ok = (body: unknown) => interpretParseLaudoOutcome({ outcomeUnknown: false, body })

test('AC6/AC9: sucesso com reviewRequired abre a revisão e é o único que conta análise', () => {
  const data = { serie_vermelha: { hemacias: 6 } }
  const review = ok({ success: true, reviewRequired: true, laudoStatus: 'aguardando_revisao', data, claimDisposition: 'reclaimed' })
  assert.equal(review.kind, 'review')
  assert.equal(review.countsAnalysis, true)
  if (review.kind === 'review') assert.equal(review.data, data)

  // Disposições do claim, com o corpo REAL que a Edge monta.
  for (const disposition of ['processing', 'awaiting_review', 'already_completed', 'attempts_exhausted', 'terminal'] as const) {
    const plan = planClaimDisposition(disposition)
    assert.equal(plan.proceed, false)
    if (plan.proceed) continue
    const body = {
      success: false,
      code: plan.code,
      retryable: plan.retryable,
      error: plan.error,
      ...(plan.reviewRequired ? { reviewRequired: true, laudoStatus: 'aguardando_revisao' } : {}),
    }
    const outcome = ok(body)
    assert.equal(outcome.kind, disposition)
    assert.equal(outcome.countsAnalysis, false)
  }
  assert.equal(ok({ success: false, code: 'processing', error: 'x' }).message, OUTCOME_TEXT.processing)
  assert.doesNotMatch(OUTCOME_TEXT.processing, /cota|cobran/)
  assert.equal(ok({ success: false, code: 'awaiting_review', reviewRequired: true }).message, OUTCOME_TEXT.awaitingReview)
  assert.equal(ok({ success: false, code: 'awaiting_review' }).canRetry, false)
})

test('AC6: laudo não encontrado (recusa por autoria/clínica) vira mensagem genérica sem nova tentativa', () => {
  assert.equal(EDGE_LAUDO_NOT_FOUND_MESSAGE, LAUDO_NOT_FOUND_MESSAGE, 'mesma frase da Edge')
  for (const response of [laudoNotFoundResponse(), mapClaimRpcError('laudo_not_found', () => undefined)]) {
    const outcome = ok(response.body)
    assert.equal(outcome.kind, 'not_found')
    assert.equal(outcome.canRetry, false)
    assert.doesNotMatch(outcome.message, /existe|outra clínica|autor/)
  }
  const quota = ok(mapClaimRpcError('quota_exhausted', () => undefined).body)
  assert.equal(quota.kind, 'quota_exhausted')
  assert.equal(quota.canRetry, false)
  // Edge anterior a esta story (sem `code`) também é reconhecida.
  assert.equal(ok({ success: false, error: 'Limite de análises gratuitas atingido. Aguarde a renovação mensal.' }).kind, 'quota_exhausted')
  assert.equal(ok({ success: false, code: SESSION_EXPIRED_CODE }).kind, 'session_expired')
})

test('AC6/AC9: falha com cota mantida, devolvida e não confirmada; só afirma o confirmado', () => {
  const failure = (quotaOutcome: unknown, code = 'provider_timeout') => ok({
    success: false,
    code,
    retryable: true,
    quotaOutcome,
    error: publicFailureMessage('provider_timeout', quotaOutcome === 'kept' || quotaOutcome === 'returned' ? quotaOutcome : 'unconfirmed'),
  })
  const kept = failure('kept')
  assert.equal(kept.kind, 'failure')
  assert.match(kept.message, /confirmou que a cota reservada foi mantida/)
  const returned = failure('returned')
  assert.match(returned.message, /confirmou que a cota foi devolvida/)
  for (const unconfirmed of [failure('unconfirmed'), failure(undefined), failure('qualquer'), ok({ success: false, error: 'x' })]) {
    assert.equal(unconfirmed.kind, 'failure')
    assert.doesNotMatch(unconfirmed.message, /mantida|devolvida/)
    assert.match(unconfirmed.message, /reconciliado automaticamente/)
    assert.equal(unconfirmed.countsAnalysis, false)
  }
  // Desfecho desconhecido: nada afirmado, sem nova tentativa direta.
  const unknown = interpretParseLaudoOutcome({ outcomeUnknown: true, body: null })
  assert.equal(unknown.kind, 'unknown_outcome')
  assert.equal(unknown.canRetry, false)
  assert.doesNotMatch(unknown.message, /mantida|devolvida/)
})

// ── AC10 ────────────────────────────────────────────────────────────────

test('AC10: depois de desfecho desconhecido, só o estado real libera o reenvio', () => {
  const read = (status: string, erroIa: string | null = null) => decideAfterStatusCheck({ ok: true, laudo: { status, erroIa } })
  assert.deepEqual(
    { kind: read('erro', 'provider_timeout').kind, notice: (read('erro', 'provider_timeout') as { notice?: string }).notice },
    { kind: 'retry_allowed', notice: 'may_reuse_reservation' },
  )
  assert.equal((read('erro', 'review_rejected') as { notice?: string }).notice, 'new_analysis')
  assert.equal((read('erro', null) as { notice?: string }).notice, 'neutral')
  assert.equal(read('aguardando_revisao').kind, 'review')
  assert.equal(read('concluido').kind, 'completed')
  assert.equal(read('processando').kind, 'still_processing')
  assert.equal(read('pendente').kind, 'retry_allowed')
  assert.equal(read('abandonado').kind, 'blocked')
  assert.equal(read('estado_novo').kind, 'blocked')
  assert.equal(decideAfterStatusCheck({ ok: false }).kind, 'blocked')
  assert.equal(decideAfterStatusCheck({ ok: true, laudo: null }).kind, 'blocked')
})

test('AC10/D4: leitura do estado pela rota autenticada, com falhas mantendo bloqueado', async () => {
  const laudoId = '00000000-0000-4000-8000-0000000000aa'
  const calls: Array<[string, RequestInit | undefined]> = []
  const fakeFetch = (status: number, body: unknown, throws = false) => (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push([String(url), init])
    if (throws) throw new TypeError('network')
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
  }) as typeof fetch

  assert.deepEqual(
    await fetchLaudoStatus(laudoId, fakeFetch(200, { ok: true, laudo: { status: 'erro', erroIa: 'provider_timeout' } })),
    { ok: true, laudo: { status: 'erro', erroIa: 'provider_timeout' } },
  )
  assert.equal(calls[0][0], `/api/laudos/${laudoId}/status`)
  assert.equal(calls[0][1]?.method, 'GET')
  assert.deepEqual(await fetchLaudoStatus(laudoId, fakeFetch(404, { ok: false })), { ok: true, laudo: null })
  assert.deepEqual(await fetchLaudoStatus(laudoId, fakeFetch(503, { ok: false })), { ok: false })
  assert.deepEqual(await fetchLaudoStatus(laudoId, fakeFetch(200, { ok: true })), { ok: false })
  assert.deepEqual(await fetchLaudoStatus(laudoId, fakeFetch(200, null, true)), { ok: false })

  // Snapshot da rota: só status e erro_ia; nada além.
  assert.deepEqual(toLaudoStatusSnapshot({ status: 'erro', erro_ia: 'review_rejected' }), { status: 'erro', erroIa: 'review_rejected' })
  assert.deepEqual(toLaudoStatusSnapshot({ status: 'concluido', erro_ia: null }), { status: 'concluido', erroIa: null })
  assert.equal(toLaudoStatusSnapshot(null), null)
  assert.equal(toLaudoStatusSnapshot({ erro_ia: 'x' }), null)
})

test('AC10: guarda de reentrância — duplo clique gera uma única invocação', async () => {
  const flight = createSingleFlight()
  let invocations = 0
  let release: (value: string) => void = () => undefined
  const task = () => {
    invocations += 1
    return new Promise<string>((resolveTask) => { release = resolveTask })
  }
  const first = flight.run(task)
  const second = flight.run(task)
  assert.equal(first, second)
  assert.equal(flight.busy, true)
  await Promise.resolve()
  release('ok')
  assert.equal(await first, 'ok')
  assert.equal(invocations, 1)
  assert.equal(flight.busy, false)

  // Depois de terminar (inclusive com erro), uma nova chamada é aceita.
  await assert.rejects(() => flight.run(async () => { throw new Error('falhou') }), /falhou/)
  assert.equal(flight.busy, false)
  assert.equal(await flight.run(async () => 'de novo'), 'de novo')
})

test('AC8 (Q-01): depois de uma falha, o aviso segue a cota informada pelo servidor, não o erro antigo', () => {
  assert.equal(reanalysisNoticeAfterFailure('kept'), 'may_reuse_reservation')
  assert.equal(reanalysisNoticeAfterFailure('returned'), 'new_analysis')
  assert.equal(reanalysisNoticeAfterFailure('unconfirmed'), 'neutral')
  assert.equal(reanalysisNoticeAfterFailure(undefined), 'neutral')

  // Cenário do achado: laudo com leitura rejeitada (aviso inicial "consome
  // 1 análise") → reenvio falha de forma recuperável e o servidor confirma
  // que a reserva foi mantida. O aviso seguinte não pode mais dizer que a
  // tentativa anterior não será reaproveitada.
  assert.equal(reanalysisNotice('review_rejected'), 'new_analysis')
  const outcome = interpretParseLaudoOutcome({
    outcomeUnknown: false,
    body: { success: false, code: 'provider_timeout', retryable: true, quotaOutcome: 'kept', error: 'x' },
  })
  assert.equal(outcome.kind, 'failure')
  assert.match(outcome.message, /cota reservada foi mantida/)
  const next = reanalysisNoticeAfterFailure(outcome.kind === 'failure' ? outcome.quota : undefined)
  assert.doesNotMatch(REANALYSIS_NOTICE_TEXT[next], /não pode ser reaproveitada/)
  assert.match(REANALYSIS_NOTICE_TEXT[next], /reaproveitada\s+sem nova cobrança/)

  // Limite de tentativas: o servidor devolveu a cota; a próxima cobra de novo.
  const exhausted = interpretParseLaudoOutcome({ outcomeUnknown: false, body: { success: false, code: 'attempts_exhausted' } })
  assert.equal(reanalysisNoticeAfterFailure(exhausted.kind === 'attempts_exhausted' ? exhausted.quota : undefined), 'new_analysis')
  // Solicitação encerrada sem cota informada: aviso neutro.
  const terminal = interpretParseLaudoOutcome({ outcomeUnknown: false, body: { success: false, code: 'terminal' } })
  assert.equal(reanalysisNoticeAfterFailure(terminal.kind === 'terminal' ? terminal.quota : undefined), 'neutral')
})
