import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { register } from 'node:module'
import { resolve } from 'node:path'
import test from 'node:test'
import { rateLimitClientKey, resolveClientIp } from '../../src/lib/client-ip.ts'
import {
  ANONYMOUS_RATE_LIMIT_SCOPES,
  anonymousRateLimitKey,
  checkAuthRouteRateLimit,
  consumeAnonymousRateLimit,
  MIN_RATE_LIMIT_PEPPER_LENGTH,
} from '../../src/lib/distributed-ip-rate-limit.ts'
import { decideEmailConfirmation } from '../../src/lib/auth-email-confirmation.ts'
import { checkIpRateLimit, resetIpRateLimitForTests } from '../../src/lib/ip-rate-limit.ts'
import {
  resetSecurityTelemetryForTests,
  setSecurityEventSinkForTests,
} from '../../src/lib/security-telemetry.ts'
import { createFakeSupabase } from './support/fake-supabase.ts'

/**
 * ITER-003, AC20/AC21 e D10: rate limit distribuído sem sessão nas rotas de
 * autenticação. Chave = HMAC-SHA256(pepper, escopo ‖ IP) em hex minúsculo;
 * IP bruto nunca sai do processo nem aparece em log; falha fechada (503).
 */

const PEPPER = 'p'.repeat(MIN_RATE_LIMIT_PEPPER_LENGTH)
const CLIENT_IP = '203.0.113.7'
const VERCEL = { VERCEL: '1', RATE_LIMIT_IP_PEPPER: PEPPER }

function req(headers: Record<string, string> = {}, init: RequestInit = {}) {
  return new Request('https://app.example.test/auth/callback', { ...init, headers })
}

const lines: string[] = []
function capture() {
  lines.length = 0
  resetSecurityTelemetryForTests()
  setSecurityEventSinkForTests((_severity, line) => lines.push(line))
}

function rpcClient(result: { data: unknown; error: unknown } | (() => never)) {
  const fake = createFakeSupabase({
    rpc: () => {
      if (typeof result === 'function') return result()
      return result as never
    },
  })
  return fake
}

// ---------------------------------------------------------------------------
// Origem do IP (T-RL-2, A8)
// ---------------------------------------------------------------------------

test('resolveClientIp: fora da Vercel, cabeçalhos forjados não mudam a chave (fixa)', () => {
  for (const env of [{}, { VERCEL: '0' }, { VERCEL: 'true' }]) {
    assert.equal(resolveClientIp(req({ 'x-forwarded-for': '198.51.100.1' }), env), 'unknown')
    assert.equal(resolveClientIp(req({ 'x-real-ip': '198.51.100.2' }), env), 'unknown')
    assert.equal(resolveClientIp(req({ 'x-vercel-forwarded-for': '198.51.100.3' }), env), 'unknown')
  }
})

test('resolveClientIp: na Vercel usa só x-real-ip (sobrescrito pela plataforma), validado como IP', () => {
  assert.equal(resolveClientIp(req({ 'x-real-ip': CLIENT_IP }), VERCEL), CLIENT_IP)
  assert.equal(resolveClientIp(req({ 'x-real-ip': ' 2001:DB8::1 ' }), VERCEL), '2001:db8::1')
  // x-forwarded-for sozinho não é usado (pode ser encadeado por proxy).
  assert.equal(resolveClientIp(req({ 'x-forwarded-for': CLIENT_IP }), VERCEL), 'unknown')
  for (const bogus of ['', 'not-an-ip', '203.0.113.7, 198.51.100.1', '999.1.1.1', 'a'.repeat(100)]) {
    assert.equal(resolveClientIp(req({ 'x-real-ip': bogus }), VERCEL), 'unknown', bogus)
  }
})

// ---------------------------------------------------------------------------
// Revisão adversarial ADV-04 (b): IPv6 chaveado pelo prefixo /64; IPv4 inteiro;
// IPv4 mapeado em IPv6 vira o IPv4. Normalização ANTES do HMAC.
// ---------------------------------------------------------------------------

test('ADV-04: rateLimitClientKey mantém IPv4, reduz IPv6 ao /64 canônico e desfaz IPv4 mapeado', () => {
  assert.equal(rateLimitClientKey('203.0.113.7'), '203.0.113.7')
  assert.equal(rateLimitClientKey('unknown'), 'unknown')
  const sameSlash64 = [
    '2001:db8:1:2::1',
    '2001:db8:1:2:ffff:ffff:ffff:ffff',
    '2001:0db8:0001:0002:0000:0000:0000:0001',
    '2001:DB8:1:2:abcd::9',
    '2001:db8:1:2:a:b:c:d',
  ]
  for (const ip of sameSlash64) assert.equal(rateLimitClientKey(ip), '2001:db8:1:2::/64', ip)
  assert.notEqual(rateLimitClientKey('2001:db8:1:3::1'), rateLimitClientKey('2001:db8:1:2::1'))
  assert.equal(rateLimitClientKey('::1'), '0:0:0:0::/64')
  assert.equal(rateLimitClientKey('2001:db8::'), '2001:db8:0:0::/64')
  for (const mapped of ['::ffff:203.0.113.7', '::FFFF:203.0.113.7', '::ffff:cb00:7107', '0:0:0:0:0:ffff:203.0.113.7']) {
    assert.equal(rateLimitClientKey(mapped), '203.0.113.7', mapped)
  }
})

test('ADV-04: contador distribuído recebe a MESMA chave para dois IPv6 do mesmo /64 (sem 2^64 baldes)', async () => {
  capture()
  const fake = rpcClient({ data: [{ allowed: true, retry_after_seconds: 0 }], error: null })
  for (const ip of ['2001:db8:1:2::1', '2001:db8:1:2:dead:beef:0:1']) {
    await consumeAnonymousRateLimit(req({ 'x-real-ip': ip }), 'auth_confirm', {
      env: VERCEL,
      createClient: () => fake.client as never,
    })
  }
  const expected = anonymousRateLimitKey(PEPPER, 'auth_confirm', '2001:db8:1:2::/64')
  assert.deepEqual(fake.rpcCalls().map((call) => call.args?.p_key_hash), [expected, expected])
  assert.doesNotMatch(JSON.stringify(fake.rpcCalls()), /2001|db8/i)
})

test('ADV-04: limite em memória também compartilha o balde do /64', () => {
  capture()
  resetIpRateLimitForTests()
  try {
    assert.deepEqual(
      checkIpRateLimit(req({ 'x-real-ip': '2001:db8:1:2::1' }), 'auth_confirm', 1, 60_000, VERCEL),
      { allowed: true },
    )
    const second = checkIpRateLimit(req({ 'x-real-ip': '2001:db8:1:2::99' }), 'auth_confirm', 1, 60_000, VERCEL)
    assert.equal(second.allowed, false)
    assert.deepEqual(
      checkIpRateLimit(req({ 'x-real-ip': '2001:db8:1:3::1' }), 'auth_confirm', 1, 60_000, VERCEL),
      { allowed: true },
    )
  } finally {
    resetIpRateLimitForTests()
  }
})

// ---------------------------------------------------------------------------
// ADV-04 (a): IP não resolvido em produção na Vercel vira evento crítico (sem
// PII). O balde único `unknown` continua (não há alternativa segura).
// ---------------------------------------------------------------------------

test('ADV-04: IP não resolvido com VERCEL_ENV=production registra client_ip_unresolved uma vez por requisição', async () => {
  capture()
  resetIpRateLimitForTests()
  try {
    const production = { ...VERCEL, VERCEL_ENV: 'production' }
    const fake = rpcClient({ data: [{ allowed: true, retry_after_seconds: 0 }], error: null })
    const forged = req({ 'x-forwarded-for': '198.51.100.9' })
    const decision = await checkAuthRouteRateLimit(forged, 'auth_callback', { limit: 20, windowMs: 60_000 }, {
      env: production,
      createClient: () => fake.client as never,
    })
    assert.deepEqual(decision, { allowed: true }, 'o balde unknown continua valendo')
    assert.equal(fake.rpcCalls()[0]?.args?.p_key_hash, anonymousRateLimitKey(PEPPER, 'auth_callback', 'unknown'))
    const unresolved = lines.filter((line) => /"event":"client_ip_unresolved"/.test(line))
    assert.equal(unresolved.length, 1, 'memória + contador na mesma requisição = um evento')
    assert.match(unresolved[0], /"scope":"auth_callback"/)
    assert.match(unresolved[0], /"code":"CLIENT_IP_UNRESOLVED"/)
    assert.doesNotMatch(lines.join('\n'), /198\.51\.100\.9|x-forwarded/)
  } finally {
    resetIpRateLimitForTests()
  }
})

test('ADV-04: sem evento fora de produção, fora da Vercel sem VERCEL_ENV, ou com IP resolvido', async () => {
  for (const [label, env, headers] of [
    ['preview', { ...VERCEL, VERCEL_ENV: 'preview' }, {}],
    ['local/CI', { RATE_LIMIT_IP_PEPPER: PEPPER }, {}],
    ['produção com IP', { ...VERCEL, VERCEL_ENV: 'production' }, { 'x-real-ip': CLIENT_IP }],
  ] as const) {
    capture()
    resetIpRateLimitForTests()
    const fake = rpcClient({ data: [{ allowed: true, retry_after_seconds: 0 }], error: null })
    await checkAuthRouteRateLimit(req({ ...headers }), 'auth_confirm', { limit: 20, windowMs: 60_000 }, {
      env,
      createClient: () => fake.client as never,
    })
    assert.equal(lines.filter((line) => /client_ip_unresolved/.test(line)).length, 0, label)
  }
  resetIpRateLimitForTests()
})

// ---------------------------------------------------------------------------
// Chave (T-RL-4)
// ---------------------------------------------------------------------------

test('anonymousRateLimitKey: HMAC-SHA256(pepper, escopo:IP) em hex minúsculo de 64, sem o IP', () => {
  const key = anonymousRateLimitKey(PEPPER, 'auth_confirm', CLIENT_IP)
  assert.match(key, /^[0-9a-f]{64}$/)
  assert.equal(key, createHmac('sha256', PEPPER).update(`auth_confirm:${CLIENT_IP}`).digest('hex'))
  assert.notEqual(key, anonymousRateLimitKey(PEPPER, 'auth_callback', CLIENT_IP))
  assert.notEqual(key, anonymousRateLimitKey(`${PEPPER}x`, 'auth_confirm', CLIENT_IP))
  assert.ok(!key.includes('203'))
})

test('escopos anônimos são exatamente os aceitos por consume_anonymous_rate_limit (M6)', () => {
  const migration = readFileSync(
    resolve(import.meta.dirname, '../../../supabase/migrations/20261202120500_iter003_anonymous_rate_limit.sql'),
    'utf8',
  )
  const body = migration.slice(
    migration.indexOf('CREATE OR REPLACE FUNCTION private.consume_anonymous_rate_limit'),
    migration.indexOf('CREATE OR REPLACE FUNCTION public.consume_anonymous_rate_limit'),
  )
  const dbScopes = [...body.matchAll(/WHEN '([a-z_]+)' THEN/g)].map((match) => match[1]).sort()
  assert.deepEqual(Object.values(ANONYMOUS_RATE_LIMIT_SCOPES).sort(), dbScopes)
})

// ---------------------------------------------------------------------------
// Contador distribuído: falha fechada
// ---------------------------------------------------------------------------

test('consumeAnonymousRateLimit: permitido chama o RPC com escopo e hash, nunca com o IP', async () => {
  capture()
  const fake = rpcClient({ data: [{ allowed: true, retry_after_seconds: 0 }], error: null })
  const result = await consumeAnonymousRateLimit(req({ 'x-real-ip': CLIENT_IP }), 'auth_confirm', {
    env: VERCEL,
    createClient: () => fake.client as never,
  })
  assert.deepEqual(result, { state: 'allowed' })
  assert.deepEqual(fake.rpcCalls(), [{
    name: 'consume_anonymous_rate_limit',
    args: { p_scope: 'auth_confirm', p_key_hash: anonymousRateLimitKey(PEPPER, 'auth_confirm', CLIENT_IP) },
  }])
  assert.doesNotMatch(JSON.stringify(fake.rpcCalls()), /203\.0\.113\.7/)
})

test('consumeAnonymousRateLimit: allowed=false → limited com Retry-After ≥ 1 e evento sem IP', async () => {
  capture()
  const fake = rpcClient({ data: [{ allowed: false, retry_after_seconds: 12.2 }], error: null })
  const result = await consumeAnonymousRateLimit(req({ 'x-real-ip': CLIENT_IP }), 'auth_callback', {
    env: VERCEL,
    createClient: () => fake.client as never,
  })
  assert.deepEqual(result, { state: 'limited', retryAfterSeconds: 13 })
  assert.equal(lines.length, 1)
  assert.match(lines[0], /"event":"rate_limit_exceeded"/)
  assert.match(lines[0], /"scope":"auth_callback"/)
  assert.doesNotMatch(lines.join('\n'), /203\.0\.113\.7/)
})

test('consumeAnonymousRateLimit: erro, 0 linhas, linha malformada, exceção ou pepper ausente → unavailable', async () => {
  const failures: Array<{ label: string; env: Record<string, string>; createClient: () => never }> = [
    { label: 'erro do RPC', env: VERCEL, createClient: () => rpcClient({ data: null, error: { code: '22023', message: 'invalid_rate_limit_key' } }).client as never },
    { label: '0 linhas', env: VERCEL, createClient: () => rpcClient({ data: [], error: null }).client as never },
    { label: 'linha malformada', env: VERCEL, createClient: () => rpcClient({ data: [{ allowed: 'yes' }], error: null }).client as never },
    { label: 'RPC lança', env: VERCEL, createClient: () => rpcClient(() => { throw new Error('socket hang up 203.0.113.7') }).client as never },
    { label: 'cliente service role não configurado', env: VERCEL, createClient: () => { throw new Error('SUPABASE_SERVICE_ROLE_KEY ausente') } },
  ]
  for (const failure of failures) {
    capture()
    const result = await consumeAnonymousRateLimit(req({ 'x-real-ip': CLIENT_IP }), 'auth_confirm', {
      env: failure.env,
      createClient: failure.createClient,
    })
    assert.deepEqual(result, { state: 'unavailable' }, failure.label)
    assert.equal(lines.length, 1, failure.label)
    assert.match(lines[0], /"event":"distributed_rate_limit_unavailable"/, failure.label)
    assert.doesNotMatch(lines[0], /203\.0\.113\.7|socket|SERVICE_ROLE/, failure.label)
  }

  for (const env of [{ VERCEL: '1' }, { VERCEL: '1', RATE_LIMIT_IP_PEPPER: 'curto' }, { VERCEL: '1', RATE_LIMIT_IP_PEPPER: ' '.repeat(40) }]) {
    capture()
    let created = 0
    const result = await consumeAnonymousRateLimit(req({ 'x-real-ip': CLIENT_IP }), 'auth_callback', {
      env,
      createClient: () => {
        created += 1
        return rpcClient({ data: [{ allowed: true, retry_after_seconds: 0 }], error: null }).client as never
      },
    })
    assert.deepEqual(result, { state: 'unavailable' })
    assert.equal(created, 0, 'sem pepper o cliente service role nem é criado')
    assert.match(lines[0], /"code":"RATE_LIMIT_PEPPER_MISSING"/)
  }
})

test('checkAuthRouteRateLimit: limite em memória é a primeira camada (contador distribuído não é chamado)', async () => {
  capture()
  resetIpRateLimitForTests()
  let distributedCalls = 0
  const deps = {
    env: VERCEL,
    createClient: () => {
      distributedCalls += 1
      return rpcClient({ data: [{ allowed: true, retry_after_seconds: 0 }], error: null }).client as never
    },
  }
  const request = () => req({ 'x-real-ip': CLIENT_IP })
  assert.deepEqual(await checkAuthRouteRateLimit(request(), 'auth_confirm', { limit: 1, windowMs: 60_000 }, deps), { allowed: true })
  const blocked = await checkAuthRouteRateLimit(request(), 'auth_confirm', { limit: 1, windowMs: 60_000 }, deps)
  assert.equal(blocked.allowed, false)
  assert.equal(distributedCalls, 1)
  resetIpRateLimitForTests()
})

test('checkAuthRouteRateLimit: contador indisponível → 503 (falha fechada)', async () => {
  capture()
  resetIpRateLimitForTests()
  const decision = await checkAuthRouteRateLimit(
    req({ 'x-real-ip': CLIENT_IP }),
    'auth_callback',
    { limit: 20, windowMs: 60_000 },
    { env: { VERCEL: '1' }, createClient: () => { throw new Error('não deveria criar') } },
  )
  assert.deepEqual(decision, { allowed: false, unavailable: true })
  resetIpRateLimitForTests()
})

// ---------------------------------------------------------------------------
// Confirmação de e-mail: 503 sem consumir o token; falha vira evento sem PII.
// ---------------------------------------------------------------------------

function confirmRequest(form: Record<string, string>) {
  return new Request('https://app.example.test/auth/confirmar/verificar', {
    method: 'POST',
    headers: {
      origin: 'https://app.example.test',
      host: 'app.example.test',
      'content-type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams(form).toString(),
  })
}

test('decideEmailConfirmation: contador indisponível → 503 sem chamar verifyOtp', async () => {
  capture()
  let verified = 0
  const outcome = await decideEmailConfirmation(confirmRequest({ token_hash: 'abcdefgh1234', type: 'signup' }), {
    checkRateLimit: async () => ({ allowed: false, unavailable: true }),
    verifyOtp: async () => {
      verified += 1
      return { error: null }
    },
  })
  assert.deepEqual(outcome, { kind: 'error', status: 503 })
  assert.equal(verified, 0)
})

test('decideEmailConfirmation (AC21): falha de verificação registra auth_confirm_failed sem token nem tipo de erro', async () => {
  capture()
  const outcome = await decideEmailConfirmation(confirmRequest({ token_hash: 'tokensecreto123', type: 'signup' }), {
    checkRateLimit: async () => ({ allowed: true }),
    verifyOtp: async () => ({ error: { message: 'Token has expired for pessoa@example.invalid' } }),
  })
  assert.equal(outcome.kind, 'redirect')
  assert.equal(lines.length, 1)
  assert.match(lines[0], /"event":"auth_confirm_failed"/)
  assert.match(lines[0], /"scope":"auth_confirm"/)
  assert.doesNotMatch(lines[0], /tokensecreto|example\.invalid|expired/)
})

// ---------------------------------------------------------------------------
// Handlers reais (callback GET e confirmação POST) com service role simulado.
// ---------------------------------------------------------------------------

register('./support/route-module-hooks.mjs', import.meta.url)
const callbackRoute = await import('../../src/app/auth/callback/route.ts')
const confirmRoute = await import('../../src/app/auth/confirmar/verificar/route.ts')

type Globals = {
  __routeTestUserClient?: unknown
  __routeTestServiceClient?: unknown
  __routeTestServiceClientCalls?: number
}
const globals = globalThis as Globals

function withEnv<T>(env: Record<string, string | undefined>, run: () => Promise<T>): Promise<T> {
  const previous: Record<string, string | undefined> = {}
  for (const [name, value] of Object.entries(env)) {
    previous[name] = process.env[name]
    if (value === undefined) delete process.env[name]
    else process.env[name] = value
  }
  return run().finally(() => {
    for (const [name, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[name]
      else process.env[name] = value
    }
  })
}

function setupService(result: { data: unknown; error: unknown }) {
  const service = rpcClient(result)
  const user = createFakeSupabase({ userId: null })
  globals.__routeTestServiceClient = service.client
  globals.__routeTestServiceClientCalls = 0
  globals.__routeTestUserClient = {
    ...(user.client as object),
    auth: {
      verifyOtp: async () => {
        throw new Error('verifyOtp não pode ser chamado neste teste')
      },
      exchangeCodeForSession: async () => {
        throw new Error('exchangeCodeForSession não pode ser chamado neste teste')
      },
    },
  }
  return service
}

const callbackUrl = 'https://app.example.test/auth/callback?token_hash=abcdefgh1234&type=recovery'

test('GET /auth/callback: contador distribuído indisponível ou sem pepper → 503; limitado → 429', async () => {
  capture()
  resetIpRateLimitForTests()
  await withEnv({ VERCEL: '1', RATE_LIMIT_IP_PEPPER: PEPPER }, async () => {
    setupService({ data: null, error: { code: '08006', message: 'down' } })
    const down = await callbackRoute.GET(new Request(callbackUrl, { headers: { 'x-real-ip': CLIENT_IP } }))
    assert.equal(down.status, 503)
    assert.equal(down.headers.get('cache-control')?.includes('no-store'), true)

    setupService({ data: [{ allowed: false, retry_after_seconds: 30 }], error: null })
    const limited = await callbackRoute.GET(new Request(callbackUrl, { headers: { 'x-real-ip': CLIENT_IP } }))
    assert.equal(limited.status, 429)
    assert.equal(limited.headers.get('retry-after'), '30')

    const ok = setupService({ data: [{ allowed: true, retry_after_seconds: 0 }], error: null })
    const allowed = await callbackRoute.GET(new Request(callbackUrl, { headers: { 'x-real-ip': CLIENT_IP } }))
    assert.equal(allowed.status, 303)
    assert.equal(ok.rpcCalls()[0].name, 'consume_anonymous_rate_limit')
    assert.equal(ok.rpcCalls()[0].args?.p_scope, 'auth_callback')
  })
  await withEnv({ VERCEL: '1', RATE_LIMIT_IP_PEPPER: undefined }, async () => {
    setupService({ data: [{ allowed: true, retry_after_seconds: 0 }], error: null })
    const missing = await callbackRoute.GET(new Request(callbackUrl, { headers: { 'x-real-ip': CLIENT_IP } }))
    assert.equal(missing.status, 503)
    assert.equal(globals.__routeTestServiceClientCalls, 0)
  })
  assert.doesNotMatch(lines.join('\n'), /203\.0\.113\.7/)
  resetIpRateLimitForTests()
})

test('POST /auth/confirmar/verificar: contador indisponível → 503 sem verifyOtp; limitado → 429', async () => {
  capture()
  resetIpRateLimitForTests()
  await withEnv({ VERCEL: '1', RATE_LIMIT_IP_PEPPER: PEPPER }, async () => {
    setupService({ data: [], error: null })
    const down = await confirmRoute.POST(confirmRequest({ token_hash: 'abcdefgh1234', type: 'signup' }))
    assert.equal(down.status, 503)

    setupService({ data: [{ allowed: false, retry_after_seconds: 9 }], error: null })
    const limited = await confirmRoute.POST(confirmRequest({ token_hash: 'abcdefgh1234', type: 'signup' }))
    assert.equal(limited.status, 429)
    assert.equal(limited.headers.get('retry-after'), '9')
  })
  resetIpRateLimitForTests()
})

// AC20 (condição do dono, 2026-12-02): na falha fechada o usuário vê uma
// página em português de indisponibilidade temporária (503 preservado, com
// Retry-After), sem detalhe interno; o alerta à equipe continua pelo evento
// crítico distributed_rate_limit_unavailable.
async function assertUnavailablePage(response: Response, label: string) {
  assert.equal(response.status, 503, label)
  assert.equal(response.headers.get('retry-after'), '120', label)
  assert.match(response.headers.get('content-type') ?? '', /^text\/html; charset=utf-8$/, label)
  assert.equal(response.headers.get('cache-control')?.includes('no-store'), true, label)
  assert.equal(response.headers.get('location'), null, label)
  const body = await response.text()
  assert.match(body, /<html lang="pt-BR">/, label)
  assert.match(body, /temporariamente indisponível/, label)
  assert.match(body, /tente novamente em alguns minutos/i, label)
  assert.match(body, /href="\/auth\/login"/, label)
  assert.doesNotMatch(body, /<script|\son[a-z]+=|<style|\sstyle=/i, `${label}: página sem script nem estilo inline`)
  assert.doesNotMatch(body, /pepper|rate|limit|supabase|service|unavailable|503|RATE_LIMIT|token/i, `${label}: sem detalhe interno`)
}

test('falha fechada (503) mostra página de indisponibilidade temporária em português e dispara o evento crítico', async () => {
  capture()
  resetIpRateLimitForTests()
  await withEnv({ VERCEL: '1', RATE_LIMIT_IP_PEPPER: PEPPER }, async () => {
    setupService({ data: null, error: { code: '08006', message: 'down' } })
    await assertUnavailablePage(
      await callbackRoute.GET(new Request(callbackUrl, { headers: { 'x-real-ip': CLIENT_IP } })),
      'callback, contador fora',
    )
    setupService({ data: [], error: null })
    await assertUnavailablePage(
      await confirmRoute.POST(confirmRequest({ token_hash: 'abcdefgh1234', type: 'signup' })),
      'confirmação, contador fora',
    )
  })
  await withEnv({ VERCEL: '1', RATE_LIMIT_IP_PEPPER: undefined }, async () => {
    setupService({ data: [{ allowed: true, retry_after_seconds: 0 }], error: null })
    await assertUnavailablePage(
      await callbackRoute.GET(new Request(callbackUrl, { headers: { 'x-real-ip': CLIENT_IP } })),
      'callback, sem pepper',
    )
    await assertUnavailablePage(
      await confirmRoute.POST(confirmRequest({ token_hash: 'abcdefgh1234', type: 'signup' })),
      'confirmação, sem pepper',
    )
  })
  const unavailableEvents = lines.filter((line) => /"event":"distributed_rate_limit_unavailable"/.test(line))
  assert.equal(unavailableEvents.length, 4, 'cada falha fechada gera o evento crítico (alerta da equipe)')
  assert.ok(unavailableEvents.some((line) => /"code":"RATE_LIMIT_PEPPER_MISSING"/.test(line)))
  assert.doesNotMatch(lines.join('\n'), /203\.0\.113\.7|abcdefgh1234/)
  resetIpRateLimitForTests()
})

test('rotas de autenticação usam o contador distribuído (sem TODO pendente)', () => {
  const webRoot = resolve(import.meta.dirname, '../..')
  for (const [path, scope] of [
    ['src/app/auth/callback/route.ts', 'authCallback'],
    ['src/app/auth/confirmar/verificar/route.ts', 'authConfirm'],
  ] as const) {
    const source = readFileSync(resolve(webRoot, path), 'utf8')
    assert.match(source, new RegExp(`checkAuthRouteRateLimit\\(\\s*request,\\s*ANONYMOUS_RATE_LIMIT_SCOPES\\.${scope}`))
    assert.match(source, /createClient: createServiceClient/)
    assert.doesNotMatch(source, /TODO\(ITER-003 AC20\)/)
    assert.doesNotMatch(source, /checkIpRateLimit\(/, `${path}: a camada de memória entra pelo helper`)
  }
  const lib = readFileSync(resolve(webRoot, 'src/lib/auth-email-confirmation.ts'), 'utf8')
  assert.doesNotMatch(lib, /TODO\(ITER-003 AC20\)/)
  const distributed = readFileSync(resolve(webRoot, 'src/lib/distributed-ip-rate-limit.ts'), 'utf8')
  assert.doesNotMatch(distributed, /console\.(log|warn|error|info)/, 'só telemetria allowlisted')
  assert.doesNotMatch(distributed, /NEXT_PUBLIC_/)
})
