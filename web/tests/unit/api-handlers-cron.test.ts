import assert from 'node:assert/strict'
import { register } from 'node:module'
import { afterEach, beforeEach, test } from 'node:test'
import {
  assertLogsClean,
  assertNoInternalDetail,
  getRequest,
  hasEvent,
  logs,
  readJson,
  resetRouteTestState,
  restoreRouteTestState,
  sentinelError,
  setupServiceOnly,
  stubFetch,
  withEnv,
} from './support/route-test-harness.ts'
import {
  assertDbErrorCodePoint,
  withDbErrorCode,
  type DbErrorCodePoint,
} from './support/db-error-code-log.ts'

/**
 * ITER-004, AC5: handlers REAIS das 4 rotas de cron. Estratégia §4.1, linha
 * "Cron": `CRON_SECRET` ausente/curto → 503 SEM criar cliente service role;
 * `Authorization` ausente/errado → 401 com evento; caminho autorizado com
 * segredo sintético → efeito no fake (RPC chamada) ou, em `keep-alive`,
 * `fetch` simulado com asserção de URL e cabeçalhos; falha do provedor →
 * resposta sem detalhe interno.
 */

register('./support/route-module-hooks.mjs', import.meta.url)

const cleanupRoute = await import('../../src/app/api/cron/cleanup-storage/route.ts')
const keepAliveRoute = await import('../../src/app/api/cron/keep-alive/route.ts')
const purgeRoute = await import('../../src/app/api/cron/purge-claim-events/route.ts')
const recoverRoute = await import('../../src/app/api/cron/recover-laudo-claims/route.ts')

const CRON_SECRET = 'segredo-cron-sintetico-para-testes-0123456789'
const AUTH = { authorization: `Bearer ${CRON_SECRET}` }
const WRONG_AUTH_HEADERS: Array<Record<string, string>> = [
  {},
  { authorization: 'Bearer segredo-errado-mas-bem-comprido-0123456789' },
  { authorization: CRON_SECRET },
]
const BAD_SECRETS = [undefined, '', 'c'.repeat(31)]

beforeEach(resetRouteTestState)
afterEach(restoreRouteTestState)

type CronRoute = { path: string; GET: (request: Request) => Response | Promise<Response>; ipLimit: number }
const CRON_ROUTES: CronRoute[] = [
  { path: '/api/cron/cleanup-storage', GET: cleanupRoute.GET, ipLimit: 10 },
  { path: '/api/cron/keep-alive', GET: keepAliveRoute.GET, ipLimit: 10 },
  { path: '/api/cron/purge-claim-events', GET: purgeRoute.GET, ipLimit: 10 },
  { path: '/api/cron/recover-laudo-claims', GET: recoverRoute.GET, ipLimit: 10 },
]

// ---------------------------------------------------------------------------
// Contrato comum das 4 rotas
// ---------------------------------------------------------------------------

for (const route of CRON_ROUTES) {
  test(`GET ${route.path}: CRON_SECRET ausente ou curto → 503 sem cliente service role e sem rede`, async () => {
    for (const secret of BAD_SECRETS) {
      resetRouteTestState()
      const ctx = setupServiceOnly(() => ({ data: 1, error: null }))
      await withEnv({ CRON_SECRET: secret }, async () => {
        // A guarda de fetch reprova qualquer chamada de rede (keep-alive).
        const response = await route.GET(getRequest(route.path, { authorization: `Bearer ${'c'.repeat(31)}` }))
        assert.equal(response.status, 503, `${route.path} secret length ${secret?.length}`)
        assert.match(response.headers.get('cache-control') ?? '', /no-store/)
        const { text, body } = await readJson(response)
        assert.equal(body.ok, false)
        assert.ok(!text.includes('c'.repeat(31)))
        assert.equal(ctx.serviceClientsCreated(), 0)
        assert.deepEqual(ctx.service.rpcCalls(), [])
      })
    }
  })

  test(`GET ${route.path}: Authorization ausente ou errado → 401 com evento, sem cliente service role`, async () => {
    await withEnv({ CRON_SECRET }, async () => {
      for (const headers of WRONG_AUTH_HEADERS) {
        resetRouteTestState()
        const ctx = setupServiceOnly(() => ({ data: 1, error: null }))
        const response = await route.GET(getRequest(route.path, headers))
        assert.equal(response.status, 401, `${route.path} ${JSON.stringify(headers)}`)
        assert.ok(hasEvent('cron_auth_failed', 'CRON_UNAUTHORIZED'))
        assert.ok(!(await response.text()).includes(CRON_SECRET))
        assert.equal(ctx.serviceClientsCreated(), 0)
        assert.deepEqual(ctx.service.rpcCalls(), [])
      }
    })
  })

  test(`GET ${route.path}: limite por IP (${route.ipLimit}/min) → 429 antes do segredo`, async () => {
    const ctx = setupServiceOnly()
    await withEnv({ CRON_SECRET: undefined }, async () => {
      for (let i = 0; i < route.ipLimit; i += 1) assert.equal((await route.GET(getRequest(route.path))).status, 503)
      const limited = await route.GET(getRequest(route.path))
      assert.equal(limited.status, 429)
      assert.ok(Number(limited.headers.get('retry-after')) >= 1)
      assert.ok(hasEvent('rate_limit_exceeded', 'IP_RATE_LIMITED'))
      assert.equal(ctx.serviceClientsCreated(), 0)
    })
  })
}

// ---------------------------------------------------------------------------
// cleanup-storage: guarda de compatibilidade, nunca remove nada
// ---------------------------------------------------------------------------

test('GET /api/cron/cleanup-storage autorizado: 200 "nada removido", sem service role nem storage', async () => {
  const ctx = setupServiceOnly()
  await withEnv({ CRON_SECRET }, async () => {
    const response = await cleanupRoute.GET(getRequest('/api/cron/cleanup-storage', AUTH))
    assert.equal(response.status, 200)
    assert.deepEqual((await readJson(response)).body, {
      ok: true,
      message: 'Preservação ativa; nenhum PDF foi removido.',
      policy: 'preservation_hold_pending_retention_policy',
      deleted: 0,
    })
    assert.equal(ctx.serviceClientsCreated(), 0)
    assert.deepEqual(ctx.service.calls, [])
  })
})

// ---------------------------------------------------------------------------
// purge-claim-events
// ---------------------------------------------------------------------------

test('GET /api/cron/purge-claim-events autorizado: chama purge_old_claim_events sem argumentos e devolve a contagem', async () => {
  const ctx = setupServiceOnly(() => ({ data: 7, error: null }))
  await withEnv({ CRON_SECRET }, async () => {
    const response = await purgeRoute.GET(getRequest('/api/cron/purge-claim-events', AUTH))
    assert.equal(response.status, 200)
    const { body } = await readJson(response)
    assert.equal(body.ok, true)
    assert.equal(body.purgedCount, 7)
    assert.match(response.headers.get('cache-control') ?? '', /no-store/)
    assert.equal(ctx.serviceClientsCreated(), 1)
    assert.deepEqual(ctx.service.rpcCalls(), [{ name: 'purge_old_claim_events', args: undefined }])
  })
})

test('GET /api/cron/purge-claim-events: data null → purgedCount 0', async () => {
  setupServiceOnly(() => ({ data: null, error: null }))
  await withEnv({ CRON_SECRET }, async () => {
    const response = await purgeRoute.GET(getRequest('/api/cron/purge-claim-events', AUTH))
    assert.equal(response.status, 200)
    assert.equal((await readJson(response)).body.purgedCount, 0)
  })
})

test('GET /api/cron/purge-claim-events: erro da RPC ou do cliente → 503 sem detalhe interno', async () => {
  await withEnv({ CRON_SECRET }, async () => {
    setupServiceOnly(() => ({ data: null, error: sentinelError() }))
    const failed = await purgeRoute.GET(getRequest('/api/cron/purge-claim-events', AUTH))
    assert.equal(failed.status, 503)
    const failedText = await failed.text()
    assertNoInternalDetail(failedText)
    assert.match(failedText, /Não foi possível executar o expurgo/)

    // Cliente service role indisponível (o duble lança): cai no catch.
    resetRouteTestState()
    const thrown = await purgeRoute.GET(getRequest('/api/cron/purge-claim-events', AUTH))
    assert.equal(thrown.status, 503)
    assert.match(await thrown.text(), /Serviço indisponível/)
    assertLogsClean([CRON_SECRET])
  })
})

// ---------------------------------------------------------------------------
// recover-laudo-claims
// ---------------------------------------------------------------------------

test('GET /api/cron/recover-laudo-claims autorizado: chama recover_expired_laudo_claims(p_limit=100) e devolve só contagens', async () => {
  const ctx = setupServiceOnly(() => ({
    data: [{ recovered: 2, failed: 1, orphans_released: 3, laudo_id: 'nao-deve-sair' }],
    error: null,
  }))
  await withEnv({ CRON_SECRET }, async () => {
    const response = await recoverRoute.GET(getRequest('/api/cron/recover-laudo-claims', AUTH))
    assert.equal(response.status, 200)
    const { text, body } = await readJson(response)
    assert.deepEqual(Object.keys(body).sort(), ['failed', 'ok', 'orphansReleased', 'recovered', 'timestamp'])
    assert.equal(body.recovered, 2)
    assert.equal(body.failed, 1)
    assert.equal(body.orphansReleased, 3)
    assert.ok(!text.includes('nao-deve-sair'))
    assert.deepEqual(ctx.service.rpcCalls(), [{ name: 'recover_expired_laudo_claims', args: { p_limit: 100 } }])
    assert.ok(logs.some((line) => line.includes('recovery_failed')), 'falhas parciais viram aviso no log')
  })
})

test('GET /api/cron/recover-laudo-claims: erro da RPC, resposta inválida ou cliente indisponível → 503 sem detalhe', async () => {
  await withEnv({ CRON_SECRET }, async () => {
    const cases: Array<{ rpc?: () => { data: unknown; error: ReturnType<typeof sentinelError> | null }; message: RegExp }> = [
      { rpc: () => ({ data: null, error: sentinelError() }), message: /Não foi possível executar a recuperação/ },
      { rpc: () => ({ data: [{ recovered: -1, failed: 0, orphans_released: 0 }], error: null }), message: /Resposta inesperada/ },
      { rpc: () => ({ data: [{ recovered: 1 }], error: null }), message: /Resposta inesperada/ },
      { rpc: () => ({ data: null, error: null }), message: /Resposta inesperada/ },
      { message: /Serviço indisponível/ },
    ]
    for (const item of cases) {
      resetRouteTestState()
      if (item.rpc) setupServiceOnly(item.rpc)
      const response = await recoverRoute.GET(getRequest('/api/cron/recover-laudo-claims', AUTH))
      assert.equal(response.status, 503, String(item.message))
      const text = await response.text()
      assert.match(text, item.message)
      assertNoInternalDetail(text)
      assertLogsClean([CRON_SECRET])
    }
  })
})

// ---------------------------------------------------------------------------
// keep-alive: fetch sempre simulado
// ---------------------------------------------------------------------------

const SUPABASE_URL = 'https://synthetictestref0000.supabase.co'
const PUBLIC_KEY = 'sb_publishable_chave_publica_sintetica_0000'
const SERVICE_KEY = 'chave-service-role-sintetica-nao-real-0000'
const VPS_URL = 'https://vps.example.test/health'

const KEEP_ALIVE_ENV = {
  CRON_SECRET,
  NEXT_PUBLIC_SUPABASE_URL: SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: PUBLIC_KEY,
  SUPABASE_SERVICE_ROLE_KEY: SERVICE_KEY,
  KEEP_ALIVE_TIMEOUT_MS: undefined,
  VPS_HEALTH_URL: undefined,
}
const SECRETS = [CRON_SECRET, SERVICE_KEY, PUBLIC_KEY, SUPABASE_URL, 'synthetictestref0000', 'vps.example.test']

function headersOf(init: RequestInit | undefined) {
  return (init?.headers ?? {}) as Record<string, string>
}

test('GET /api/cron/keep-alive autorizado: SELECT real, REST e Auth com as chaves certas; corpo sem URL nem chave', async () => {
  await withEnv({ ...KEEP_ALIVE_ENV, VPS_HEALTH_URL: VPS_URL }, async () => {
    await stubFetch(() => new Response('[]', { status: 200 }), async (calls) => {
      const response = await keepAliveRoute.GET(getRequest('/api/cron/keep-alive', AUTH))
      assert.equal(response.status, 200)
      assert.match(response.headers.get('cache-control') ?? '', /no-store/)
      const { text, body } = await readJson(response)
      assert.equal(body.ok, true)
      assert.deepEqual(Object.keys(body.services as object).sort(), ['supabase_api', 'supabase_auth', 'supabase_db', 'vps'])
      for (const secret of SECRETS) assert.ok(!text.includes(secret), `corpo vazou ${secret}`)

      assert.deepEqual(calls.map((call) => call.url), [
        `${SUPABASE_URL}/rest/v1/profiles?select=id&limit=1`,
        `${SUPABASE_URL}/rest/v1/`,
        `${SUPABASE_URL}/auth/v1/health`,
        VPS_URL,
      ])
      const [db, rest, auth, vps] = calls
      assert.equal(headersOf(db.init).apikey, SERVICE_KEY)
      assert.equal(headersOf(db.init).Authorization, `Bearer ${SERVICE_KEY}`)
      assert.equal(headersOf(rest.init).apikey, SERVICE_KEY)
      assert.equal(headersOf(auth.init).apikey, PUBLIC_KEY, 'Auth health usa só a chave pública')
      assert.equal(headersOf(auth.init).Authorization, undefined)
      assert.equal(vps.init?.headers, undefined, 'VPS não recebe chave nenhuma')
      for (const call of calls) {
        assert.equal(call.init?.redirect, 'error')
        assert.equal(call.init?.cache, 'no-store')
        assert.ok(call.init?.signal instanceof AbortSignal)
      }
    })
  })
})

test('GET /api/cron/keep-alive: falha do provedor → 503 com mensagens genéricas, sem detalhe interno', async () => {
  await withEnv(KEEP_ALIVE_ENV, async () => {
    // Banco responde 500; REST lança erro com sentinela; Auth ok.
    await stubFetch((url) => {
      if (url.includes('/rest/v1/profiles')) return new Response('SENTINELA_INTERNA_db', { status: 500 })
      if (url.endsWith('/rest/v1/')) throw new Error('SENTINELA_INTERNA_db connect ECONNREFUSED')
      return new Response('{}', { status: 200 })
    }, async () => {
      const response = await keepAliveRoute.GET(getRequest('/api/cron/keep-alive', AUTH))
      assert.equal(response.status, 503)
      const { text, body } = await readJson(response)
      assert.equal(body.ok, false)
      const services = body.services as Record<string, { ok: boolean; message: string }>
      assert.deepEqual(
        { db: services.supabase_db.ok, api: services.supabase_api.ok, auth: services.supabase_auth.ok },
        { db: false, api: false, auth: true },
      )
      assert.equal(services.supabase_db.message, 'Banco indisponivel (HTTP 500).')
      assert.equal(services.supabase_api.message, 'API REST Supabase indisponivel.')
      assertNoInternalDetail(text)
      for (const secret of SECRETS) assert.ok(!text.includes(secret), `corpo vazou ${secret}`)
      assertLogsClean(SECRETS)
    })
  })
})

test('GET /api/cron/keep-alive: sem service role key → só o ping de Auth, 503 sem tentar o SELECT', async () => {
  await withEnv({ ...KEEP_ALIVE_ENV, SUPABASE_SERVICE_ROLE_KEY: undefined }, async () => {
    await stubFetch(() => new Response('{}', { status: 200 }), async (calls) => {
      const response = await keepAliveRoute.GET(getRequest('/api/cron/keep-alive', AUTH))
      assert.equal(response.status, 503)
      assert.deepEqual(calls.map((call) => call.url), [`${SUPABASE_URL}/auth/v1/health`])
      const services = (await readJson(response)).body.services as Record<string, { ok: boolean }>
      assert.equal(services.supabase_db.ok, false)
      assert.equal(services.supabase_api.ok, false)
      assert.equal(services.supabase_auth.ok, true)
    })
  })
})

test('GET /api/cron/keep-alive: URL placeholder ou VPS sem https → nenhuma chamada a esses destinos', async () => {
  await withEnv({
    ...KEEP_ALIVE_ENV,
    NEXT_PUBLIC_SUPABASE_URL: 'https://example.supabase.co',
    VPS_HEALTH_URL: 'http://vps.example.test/health',
  }, async () => {
    await stubFetch(() => new Response('{}', { status: 200 }), async (calls) => {
      const response = await keepAliveRoute.GET(getRequest('/api/cron/keep-alive', AUTH))
      assert.equal(response.status, 503)
      assert.deepEqual(calls, [], 'configuração inválida não gera rede')
      const services = (await readJson(response)).body.services as Record<string, { ok: boolean; message: string }>
      assert.equal(services.vps.message, 'VPS indisponivel por configuracao invalida.')
      assert.equal(services.supabase_db.message, 'Supabase indisponivel por configuracao invalida.')
    })
  })
})

// ---------------------------------------------------------------------------
// REL-FIX-053 (B-100): o `code` do erro do banco só vai ao log com forma de
// código (`safeLogCode`). Um teste por ponto (P19 e P20), com os 11 casos de
// `support/db-error-code-log.ts`, no caminho já autorizado (`CRON_SECRET`
// sintético e o mesmo `AUTH` dos testes acima; a autorização não é tocada);
// status e corpo são os de hoje, medidos antes da troca (AC5); o log é
// conferido pelos argumentos crus do `console.error`.
// ---------------------------------------------------------------------------

const CRON_DB_CODE_POINTS: Array<[string, DbErrorCodePoint, string, CronRoute['GET']]> = [
  ['P19', { label: '[GET /api/cron/purge-claim-events]', status: 503, body: {
    ok: false, message: 'Não foi possível executar o expurgo de eventos de claim.',
  } }, '/api/cron/purge-claim-events', purgeRoute.GET],
  ['P20', { label: '[GET /api/cron/recover-laudo-claims]', status: 503, body: {
    ok: false, message: 'Não foi possível executar a recuperação de claims de laudo.',
  } }, '/api/cron/recover-laudo-claims', recoverRoute.GET],
]

for (const [id, point, path, GET] of CRON_DB_CODE_POINTS) {
  test(`REL-FIX-053 ${id}: ${point.label} → log só com código de forma válida; status e corpo de hoje (AC2 a AC5)`, async () => {
    await withEnv({ CRON_SECRET }, async () => {
      await assertDbErrorCodePoint(point, async (code) => {
        setupServiceOnly(() => ({ data: null, error: withDbErrorCode(sentinelError(), code) }))
        return GET(getRequest(path, AUTH))
      })
    })
  })
}
