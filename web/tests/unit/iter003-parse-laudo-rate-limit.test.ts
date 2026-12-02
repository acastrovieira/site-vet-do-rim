import assert from 'node:assert/strict'
import test from 'node:test'
import {
  decideDistributedRateLimit,
  distributedRateLimitUnavailableResponse,
} from '../../../supabase/functions/parse-laudo/contracts.ts'

/**
 * ITER-003, AC19 (T-RL-1): a Edge Function `parse-laudo` falha FECHADA quando
 * o contador distribuído não responde. Decisão pura em `contracts.ts`; o
 * `index.ts` responde 503 antes de ler o corpo, baixar o PDF, chamar
 * `claim_laudo_ia` (reserva de cota) e acionar o provedor de IA.
 */

test('AC19: permitido', () => {
  assert.deepEqual(
    decideDistributedRateLimit({ anonKeyPresent: true, rpcError: null, rows: [{ allowed: true, retry_after_seconds: 0 }] }),
    { kind: 'allow' },
  )
})

test('AC19: limitado devolve Retry-After ≥ 1 (padrão 60 quando o valor é inválido)', () => {
  assert.deepEqual(
    decideDistributedRateLimit({ anonKeyPresent: true, rpcError: null, rows: [{ allowed: false, retry_after_seconds: 12.2 }] }),
    { kind: 'limited', retryAfterSeconds: 13 },
  )
  assert.deepEqual(
    decideDistributedRateLimit({ anonKeyPresent: true, rpcError: null, rows: [{ allowed: false, retry_after_seconds: 0 }] }),
    { kind: 'limited', retryAfterSeconds: 1 },
  )
  assert.deepEqual(
    decideDistributedRateLimit({ anonKeyPresent: true, rpcError: null, rows: [{ allowed: false, retry_after_seconds: 'x' }] }),
    { kind: 'limited', retryAfterSeconds: 60 },
  )
})

test('AC19: erro do contador → indisponível', () => {
  assert.deepEqual(
    decideDistributedRateLimit({ anonKeyPresent: true, rpcError: { message: 'boom' }, rows: [{ allowed: true }] }),
    { kind: 'unavailable' },
  )
})

test('AC19: SUPABASE_ANON_KEY ausente → indisponível (antes era pulado)', () => {
  assert.deepEqual(
    decideDistributedRateLimit({ anonKeyPresent: false, rpcError: null, rows: null }),
    { kind: 'unavailable' },
  )
})

test('AC19: resposta vazia ou malformada → indisponível', () => {
  for (const rows of [null, undefined, [], [{}], [{ allowed: 'true' }], 'x', [null]]) {
    assert.deepEqual(
      decideDistributedRateLimit({ anonKeyPresent: true, rpcError: null, rows }),
      { kind: 'unavailable' },
      JSON.stringify(rows),
    )
  }
})

test('AC19: resposta 503 sem detalhe interno', () => {
  const response = distributedRateLimitUnavailableResponse()
  assert.equal(response.status, 503)
  assert.equal(response.body.success, false)
  assert.doesNotMatch(JSON.stringify(response.body), /rpc|consume_|anon|key|supabase|rate_limit/i)
})
