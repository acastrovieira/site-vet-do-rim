import assert from 'node:assert/strict'
import test from 'node:test'
import {
  CLINICAL_RATE_LIMIT_SCOPES,
  consumeClinicalRateLimit,
} from '../../src/lib/server-rate-limit.ts'

test('distributed clinical limiter accepts only the fixed RPC scope and handles responses fail-closed', async () => {
  const calls: unknown[] = []
  const client = {
    rpc: async (...args: unknown[]) => {
      calls.push(args)
      return { data: [{ allowed: false, retry_after_seconds: 12.2 }], error: null }
    },
  }
  assert.deepEqual(
    await consumeClinicalRateLimit(client as never, CLINICAL_RATE_LIMIT_SCOPES.reserve),
    { state: 'limited', retryAfterSeconds: 13 },
  )
  assert.deepEqual(calls, [['consume_clinical_rate_limit', { p_scope: 'laudo_reserve' }]])

  const allowedClient = { rpc: async () => ({ data: [{ allowed: true, retry_after_seconds: 0 }], error: null }) }
  assert.deepEqual(
    await consumeClinicalRateLimit(allowedClient as never, CLINICAL_RATE_LIMIT_SCOPES.export),
    { state: 'allowed' },
  )

  const unavailableClient = { rpc: async () => ({ data: null, error: { code: 'PGRST202' } }) }
  assert.deepEqual(
    await consumeClinicalRateLimit(unavailableClient as never, CLINICAL_RATE_LIMIT_SCOPES.localExtraction),
    { state: 'unavailable' },
  )
})

test('[consistência] ITER-003: escopos do contador com sessão são exatamente os aceitos por consume_clinical_rate_limit (M6)', async () => {
  const { readFileSync } = await import('node:fs')
  const { resolve } = await import('node:path')
  const migration = readFileSync(
    resolve(import.meta.dirname, '../../../supabase/migrations/20261202120500_iter003_anonymous_rate_limit.sql'),
    'utf8',
  )
  const body = migration.slice(migration.indexOf('CREATE OR REPLACE FUNCTION public.consume_clinical_rate_limit'))
  const dbScopes = [...body.matchAll(/WHEN '([a-z_]+)' THEN v_limit/g)].map((match) => match[1]).sort()
  assert.deepEqual(Object.values(CLINICAL_RATE_LIMIT_SCOPES).sort(), dbScopes)
  assert.equal(CLINICAL_RATE_LIMIT_SCOPES.activeClinicSwitch, 'active_clinic_switch')
})
