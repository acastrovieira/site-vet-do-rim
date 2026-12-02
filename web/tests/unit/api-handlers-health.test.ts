import assert from 'node:assert/strict'
import { register } from 'node:module'
import { afterEach, beforeEach, test } from 'node:test'
import {
  fetchGuardInstalled,
  getRequest,
  hasEvent,
  readJson,
  resetRouteTestState,
  restoreRouteTestState,
  setupServiceOnly,
  withEnv,
} from './support/route-test-harness.ts'

/**
 * ITER-004, AC5: handlers REAIS de `health`, `health/readiness` (públicas) e
 * `health/security` (protegida por `CRON_SECRET`), executados no Node.
 * Estratégia §4.1, linhas "Health público" e "Cron e health/security".
 * Segredos, URLs e chaves são sintéticos; `fetch` fica bloqueado pela guarda.
 */

register('./support/route-module-hooks.mjs', import.meta.url)

const healthRoute = await import('../../src/app/api/health/route.ts')
const readinessRoute = await import('../../src/app/api/health/readiness/route.ts')
const securityRoute = await import('../../src/app/api/health/security/route.ts')

const CRON_SECRET = 'segredo-cron-sintetico-para-testes-0123456789'
const SUPABASE_URL = 'https://synthetictestref0000.supabase.co'
const PUBLIC_KEY = 'sb_publishable_chave_publica_sintetica_0000'

beforeEach(resetRouteTestState)
afterEach(restoreRouteTestState)

function assertNoStore(response: Response) {
  assert.match(response.headers.get('cache-control') ?? '', /no-store/)
}

// ---------------------------------------------------------------------------
// GET /api/health (público)
// ---------------------------------------------------------------------------

test('GET /api/health: 200 com o formato fixo, sem env, URL nem segredo no corpo', async () => {
  assert.ok(fetchGuardInstalled())
  await withEnv({ NEXT_PUBLIC_SUPABASE_URL: SUPABASE_URL, CRON_SECRET }, async () => {
    const response = healthRoute.GET(getRequest('/api/health'))
    assert.equal(response.status, 200)
    assertNoStore(response)
    const { text, body } = await readJson(response)
    assert.deepEqual(Object.keys(body).sort(), ['checks', 'ok', 'service', 'status', 'timestamp'])
    assert.equal(body.ok, true)
    assert.equal(body.status, 'alive')
    assert.equal(body.service, 'vetdorim-web')
    assert.deepEqual(body.checks, { runtime: true })
    assert.ok(!Number.isNaN(Date.parse(String(body.timestamp))))
    for (const secret of [SUPABASE_URL, CRON_SECRET, 'supabase']) assert.ok(!text.includes(secret), secret)
  })
})

test('GET /api/health: 61ª chamada na janela → 429 com Retry-After e evento de rate limit', async () => {
  for (let i = 0; i < 60; i += 1) assert.equal(healthRoute.GET(getRequest('/api/health')).status, 200)
  const limited = healthRoute.GET(getRequest('/api/health'))
  assert.equal(limited.status, 429)
  assert.ok(Number(limited.headers.get('retry-after')) >= 1)
  assertNoStore(limited)
  assert.deepEqual((await readJson(limited)).body, { ok: false, error: 'Too many requests' })
  assert.ok(hasEvent('rate_limit_exceeded', 'IP_RATE_LIMITED'))
})

// ---------------------------------------------------------------------------
// GET /api/health/readiness (público)
// ---------------------------------------------------------------------------

test('GET /api/health/readiness: configuração completa → 200 ready, só booleanos, sem URL nem chave', async () => {
  await withEnv({ NEXT_PUBLIC_SUPABASE_URL: SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY: PUBLIC_KEY }, async () => {
    const response = readinessRoute.GET(getRequest('/api/health/readiness'))
    assert.equal(response.status, 200)
    assertNoStore(response)
    const { text, body } = await readJson(response)
    assert.deepEqual(Object.keys(body).sort(), ['checks', 'ok', 'service', 'status', 'timestamp'])
    assert.equal(body.ok, true)
    assert.equal(body.status, 'ready')
    assert.deepEqual(body.checks, {
      runtime: true,
      supabasePublicUrlConfigured: true,
      supabasePublicKeyConfigured: true,
    })
    for (const secret of [SUPABASE_URL, PUBLIC_KEY, 'synthetictestref']) assert.ok(!text.includes(secret), secret)
  })
})

test('GET /api/health/readiness: dependência ausente ou placeholder → 503 not_ready', async () => {
  const cases: Array<Record<string, string | undefined>> = [
    { NEXT_PUBLIC_SUPABASE_URL: undefined, NEXT_PUBLIC_SUPABASE_ANON_KEY: undefined },
    { NEXT_PUBLIC_SUPABASE_URL: 'https://example.supabase.co', NEXT_PUBLIC_SUPABASE_ANON_KEY: PUBLIC_KEY },
    { NEXT_PUBLIC_SUPABASE_URL: SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY: 'placeholder-key' },
  ]
  for (const env of cases) {
    await withEnv(env, async () => {
      const response = readinessRoute.GET(getRequest('/api/health/readiness'))
      const label = JSON.stringify(env)
      assert.equal(response.status, 503, label)
      const { text, body } = await readJson(response)
      assert.equal(body.ok, false, label)
      assert.equal(body.status, 'not_ready', label)
      assert.equal((body.checks as Record<string, boolean>).runtime, true, label)
      assert.ok(Object.values(body.checks as Record<string, unknown>).every((value) => typeof value === 'boolean'), label)
      assert.ok(!text.includes('example.supabase.co') && !text.includes('placeholder-key'), label)
    })
  }
})

test('GET /api/health/readiness: 61ª chamada → 429', async () => {
  await withEnv({ NEXT_PUBLIC_SUPABASE_URL: undefined, NEXT_PUBLIC_SUPABASE_ANON_KEY: undefined }, async () => {
    for (let i = 0; i < 60; i += 1) readinessRoute.GET(getRequest('/api/health/readiness'))
    const limited = readinessRoute.GET(getRequest('/api/health/readiness'))
    assert.equal(limited.status, 429)
    assert.ok(Number(limited.headers.get('retry-after')) >= 1)
  })
})

// ---------------------------------------------------------------------------
// GET /api/health/security (CRON_SECRET)
// ---------------------------------------------------------------------------

test('GET /api/health/security: CRON_SECRET ausente ou curto → 503 sem snapshot e sem service role', async () => {
  for (const secret of [undefined, '', 'a'.repeat(31)]) {
    const ctx = setupServiceOnly()
    await withEnv({ CRON_SECRET: secret }, async () => {
      const response = securityRoute.GET(getRequest('/api/health/security', { authorization: `Bearer ${'a'.repeat(31)}` }))
      assert.equal(response.status, 503, String(secret?.length))
      const { body } = await readJson(response)
      assert.equal(body.ok, false)
      assert.equal('events' in body || 'totals' in body || 'status' in body, false, 'snapshot não pode sair sem segredo')
      assert.equal(ctx.serviceClientsCreated(), 0)
    })
  }
})

test('GET /api/health/security: Authorization ausente, errado ou sem "Bearer " → 401 com evento cron_auth_failed', async () => {
  const headers: Array<Record<string, string>> = [
    {},
    { authorization: 'Bearer segredo-errado-mas-bem-comprido-0123456789' },
    { authorization: CRON_SECRET },
    { authorization: `bearer ${CRON_SECRET}` },
    { authorization: `Bearer ${CRON_SECRET}x` },
  ]
  await withEnv({ CRON_SECRET }, async () => {
    for (const header of headers) {
      resetRouteTestState()
      const response = securityRoute.GET(getRequest('/api/health/security', header))
      assert.equal(response.status, 401, JSON.stringify(header))
      assertNoStore(response)
      const text = await response.text()
      assert.equal(text, 'Unauthorized')
      assert.ok(hasEvent('cron_auth_failed', 'CRON_UNAUTHORIZED'))
    }
  })
})

test('GET /api/health/security: segredo correto → 200 com o snapshot da telemetria, sem o segredo no corpo', async () => {
  await withEnv({ CRON_SECRET }, async () => {
    // Um evento anterior aparece agregado no snapshot.
    securityRoute.GET(getRequest('/api/health/security', { authorization: 'Bearer outro-segredo-qualquer-0123456789abcdef' }))
    const response = securityRoute.GET(getRequest('/api/health/security', { authorization: `Bearer ${CRON_SECRET}` }))
    assert.equal(response.status, 200)
    assertNoStore(response)
    const { text, body } = await readJson(response)
    assert.equal(body.ok, true)
    assert.equal(body.service, 'vetdorim-web')
    assert.ok(text.includes('cron_auth_failed'), 'snapshot traz o evento agregado')
    assert.ok(!text.includes(CRON_SECRET))
    assert.ok(!text.includes('outro-segredo'))
  })
})

test('GET /api/health/security: 21ª chamada → 429 antes de olhar o segredo', async () => {
  await withEnv({ CRON_SECRET: undefined }, async () => {
    for (let i = 0; i < 20; i += 1) assert.equal(securityRoute.GET(getRequest('/api/health/security')).status, 503)
    const limited = securityRoute.GET(getRequest('/api/health/security'))
    assert.equal(limited.status, 429)
    assert.ok(Number(limited.headers.get('retry-after')) >= 1)
  })
})
