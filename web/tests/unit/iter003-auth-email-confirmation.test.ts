import assert from 'node:assert/strict'
import test from 'node:test'
import {
  EMAIL_CONFIRMATION_PATH,
  EMAIL_CONFIRMATION_VERIFY_PATH,
  decideEmailConfirmation,
  emailConfirmationRedirectUrl,
  isStrictSameOriginPost,
  parseEmailConfirmationParams,
  type EmailConfirmationDeps,
} from '../../src/lib/auth-email-confirmation.ts'
import { getSecurityTelemetrySnapshot } from '../../src/lib/security-telemetry.ts'
const TOKEN = 'pkce_0123456789abcdef0123456789abcdef0123456789abcdef01234567'
const ORIGIN = 'https://app.example.test'

type Call = { token_hash: string; type: string }

function deps(overrides: Partial<EmailConfirmationDeps> & { verifyError?: unknown } = {}) {
  const calls: Call[] = []
  let rateLimitCalls = 0
  const value: EmailConfirmationDeps = {
    checkRateLimit: overrides.checkRateLimit ?? (async () => {
      rateLimitCalls += 1
      return { allowed: true as const }
    }),
    verifyOtp: overrides.verifyOtp ?? (async (input) => {
      calls.push(input)
      return { error: overrides.verifyError ?? null }
    }),
  }
  return { value, calls, rateLimitCalls: () => rateLimitCalls }
}

function post(body: Record<string, string> | string, headers: Record<string, string> = {}) {
  const encoded = typeof body === 'string' ? body : new URLSearchParams(body).toString()
  return new Request(`${ORIGIN}${EMAIL_CONFIRMATION_VERIFY_PATH}`, {
    method: 'POST',
    headers: {
      host: 'app.example.test',
      origin: ORIGIN,
      'sec-fetch-site': 'same-origin',
      'content-type': 'application/x-www-form-urlencoded',
      ...headers,
    },
    body: encoded,
  })
}

test('email links are routed to the intermediate page under /auth', () => {
  assert.equal(EMAIL_CONFIRMATION_PATH, '/auth/confirmar')
  assert.equal(EMAIL_CONFIRMATION_VERIFY_PATH, '/auth/confirmar/verificar')

  const legacy = new URL(`${ORIGIN}/auth/callback?token_hash=${TOKEN}&type=recovery&next=%2Flab&code=x&utm=1`)
  const target = emailConfirmationRedirectUrl(legacy)
  assert.equal(target.origin, ORIGIN)
  assert.equal(target.pathname, '/auth/confirmar')
  assert.deepEqual([...target.searchParams.keys()].sort(), ['next', 'token_hash', 'type'])
  assert.equal(target.searchParams.get('token_hash'), TOKEN)

  const malicious = emailConfirmationRedirectUrl(new URL(`${ORIGIN}/?token_hash=${TOKEN}&type=signup&next=//evil.example`))
  assert.equal(malicious.searchParams.has('next'), false)
})

test('GET-side parsing only validates shape and never needs Supabase', () => {
  assert.deepEqual(
    parseEmailConfirmationParams(new URLSearchParams({ token_hash: TOKEN, type: 'recovery', next: '/lab?x=1' })),
    { tokenHash: TOKEN, type: 'recovery', next: '/lab?x=1' },
  )
  assert.equal(parseEmailConfirmationParams(new URLSearchParams({ token_hash: TOKEN, type: 'sms' })), null)
  assert.equal(parseEmailConfirmationParams(new URLSearchParams({ type: 'signup' })), null)
  assert.equal(parseEmailConfirmationParams(new URLSearchParams({ token_hash: 'a<b>', type: 'signup' })), null)
  assert.equal(parseEmailConfirmationParams(new URLSearchParams({ token_hash: 'x'.repeat(600), type: 'signup' })), null)
  for (const type of ['recovery', 'signup', 'email_change', 'magiclink', 'invite', 'email']) {
    assert.ok(parseEmailConfirmationParams(new URLSearchParams({ token_hash: TOKEN, type })), type)
  }
})

test('POST requires strict same origin: cross-site, foreign Origin and missing headers are refused', () => {
  const base = { host: 'app.example.test' }
  const make = (headers: Record<string, string>) =>
    new Request(`${ORIGIN}${EMAIL_CONFIRMATION_VERIFY_PATH}`, { method: 'POST', headers: { ...base, ...headers } })
  assert.equal(isStrictSameOriginPost(make({ origin: ORIGIN, 'sec-fetch-site': 'same-origin' })), true)
  assert.equal(isStrictSameOriginPost(make({ origin: ORIGIN })), true)
  assert.equal(isStrictSameOriginPost(make({ 'sec-fetch-site': 'same-origin' })), true)
  assert.equal(isStrictSameOriginPost(make({})), false, 'sem Origin e sem Sec-Fetch-Site: recusa')
  assert.equal(isStrictSameOriginPost(make({ origin: 'https://evil.example' })), false)
  assert.equal(isStrictSameOriginPost(make({ origin: 'null' })), false)
  assert.equal(isStrictSameOriginPost(make({ origin: ORIGIN, 'sec-fetch-site': 'cross-site' })), false)
  assert.equal(isStrictSameOriginPost(make({ 'sec-fetch-site': 'same-site' })), false)
  assert.equal(isStrictSameOriginPost(make({ 'sec-fetch-site': 'none' })), false)
  assert.equal(isStrictSameOriginPost(make({ referer: `${ORIGIN}/auth/confirmar` })), false, 'Referer sozinho não basta')

  // ADV-09 (INFO-a): x-forwarded-host forjado junto com Origin só "passa" para
  // cliente não navegador; o que um navegador cross-site sempre manda
  // (Sec-Fetch-Site cross-site/same-site) é recusado antes de olhar o host.
  const spoofed = { origin: 'https://evil.example', 'x-forwarded-host': 'evil.example' }
  assert.equal(isStrictSameOriginPost(make({ ...spoofed, 'sec-fetch-site': 'cross-site' })), false)
  assert.equal(isStrictSameOriginPost(make({ ...spoofed, 'sec-fetch-site': 'same-site' })), false)
  assert.equal(isStrictSameOriginPost(make({ ...spoofed })), true, 'documenta a dependência da borda (não verificado na Vercel)')
})

test('AUTH-FIX-001: Origin null is accepted only with Sec-Fetch-Site exactly same-origin', () => {
  const make = (headers: Record<string, string>) =>
    new Request(`${ORIGIN}${EMAIL_CONFIRMATION_VERIFY_PATH}`, {
      method: 'POST',
      headers: { host: 'app.example.test', ...headers },
    })
  // (a) o que o navegador envia no POST da página com Referrer-Policy: no-referrer
  assert.equal(isStrictSameOriginPost(make({ origin: 'null', 'sec-fetch-site': 'same-origin' })), true)
  assert.equal(isStrictSameOriginPost(make({ origin: 'NULL', 'sec-fetch-site': 'Same-Origin' })), true)
  // (b) sem Sec-Fetch-Site: recusa (falha fechada)
  assert.equal(isStrictSameOriginPost(make({ origin: 'null' })), false)
  assert.equal(isStrictSameOriginPost(make({ origin: 'null', 'sec-fetch-site': '' })), false)
  // (c) cross-site e (d) same-site: recusa
  assert.equal(isStrictSameOriginPost(make({ origin: 'null', 'sec-fetch-site': 'cross-site' })), false)
  assert.equal(isStrictSameOriginPost(make({ origin: 'null', 'sec-fetch-site': 'same-site' })), false)
  assert.equal(isStrictSameOriginPost(make({ origin: 'null', 'sec-fetch-site': 'none' })), false)
  assert.equal(isStrictSameOriginPost(make({ origin: 'null', 'sec-fetch-site': 'same-origin-x' })), false)
  // AC4: Origin de outro host continua recusado mesmo com same-origin declarado
  assert.equal(isStrictSameOriginPost(make({ origin: 'https://evil.example', 'sec-fetch-site': 'same-origin' })), false)
  assert.equal(isStrictSameOriginPost(make({ origin: ORIGIN, 'sec-fetch-site': 'same-site' })), false)
  assert.equal(isStrictSameOriginPost(make({ referer: `${ORIGIN}/auth/confirmar`, origin: 'null' })), false)
})

test('AUTH-FIX-001: decideEmailConfirmation passes Origin null + same-origin without csrf_rejected', async () => {
  const csrfCount = () => getSecurityTelemetrySnapshot().byEvent.csrf_rejected.total

  const before = csrfCount()
  const d = deps({ checkRateLimit: async () => ({ allowed: false as const, unavailable: true as const }) })
  const outcome = await decideEmailConfirmation(
    post({ token_hash: TOKEN, type: 'recovery' }, { origin: 'null', 'sec-fetch-site': 'same-origin' }),
    d.value,
  )
  assert.deepEqual(outcome, { kind: 'error', status: 503 }, 'passa da origem e para no contador indisponível')
  assert.equal(csrfCount(), before, 'nenhum csrf_rejected no caminho legítimo')

  const ok = deps()
  const success = await decideEmailConfirmation(
    post({ token_hash: TOKEN, type: 'recovery' }, { origin: 'null', 'sec-fetch-site': 'same-origin' }),
    ok.value,
  )
  assert.deepEqual(success, { kind: 'redirect', path: '/auth/redefinir-senha', recovery: true })
  assert.equal(ok.calls.length, 1)
  assert.equal(csrfCount(), before)

  for (const secFetchSite of [undefined, 'cross-site', 'same-site']) {
    const refused = deps()
    const headers: Record<string, string> = { origin: 'null', 'sec-fetch-site': secFetchSite ?? '' }
    const result = await decideEmailConfirmation(post({ token_hash: TOKEN, type: 'recovery' }, headers), refused.value)
    assert.deepEqual(result, { kind: 'error', status: 403 }, `Origin null com Sec-Fetch-Site=${secFetchSite ?? 'ausente'}`)
    assert.equal(refused.calls.length, 0)
    assert.equal(refused.rateLimitCalls(), 0)
  }
  assert.equal(csrfCount(), before + 3, 'cada recusa registra csrf_rejected')
})

test('cross-origin POST is refused before rate limit and before verifyOtp', async () => {
  for (const headers of [
    { origin: 'https://evil.example', 'sec-fetch-site': 'cross-site' },
    { origin: 'https://evil.example', 'sec-fetch-site': '' },
  ]) {
    const d = deps()
    const outcome = await decideEmailConfirmation(post({ token_hash: TOKEN, type: 'signup' }, headers), d.value)
    assert.deepEqual(outcome, { kind: 'error', status: 403 })
    assert.equal(d.calls.length, 0)
    assert.equal(d.rateLimitCalls(), 0)
  }
})

test('rate limited POST answers 429 without calling verifyOtp', async () => {
  const d = deps({ checkRateLimit: async () => ({ allowed: false as const, retryAfterSeconds: 42 }) })
  const outcome = await decideEmailConfirmation(post({ token_hash: TOKEN, type: 'signup' }), d.value)
  assert.deepEqual(outcome, { kind: 'error', status: 429, retryAfterSeconds: 42 })
  assert.equal(d.calls.length, 0)
})

test('POST rejects wrong media type, oversized body and invalid fields without verifying', async () => {
  const wrongType = deps()
  assert.deepEqual(
    await decideEmailConfirmation(post({ token_hash: TOKEN, type: 'signup' }, { 'content-type': 'application/json' }), wrongType.value),
    { kind: 'error', status: 415 },
  )
  const big = deps()
  assert.deepEqual(
    await decideEmailConfirmation(post(`token_hash=${'a'.repeat(9000)}&type=signup`), big.value),
    { kind: 'error', status: 413 },
  )
  const invalid = deps()
  assert.deepEqual(
    await decideEmailConfirmation(post({ token_hash: TOKEN, type: 'phone_change' }), invalid.value),
    { kind: 'redirect', path: '/auth/login?error=callback', recovery: false },
  )
  assert.equal(wrongType.calls.length + big.calls.length + invalid.calls.length, 0)
})

test('recovery flow is preserved: success sets the recovery marker, failure goes to link_expirado', async () => {
  const ok = deps()
  assert.deepEqual(
    await decideEmailConfirmation(post({ token_hash: TOKEN, type: 'recovery', next: '/lab' }), ok.value),
    { kind: 'redirect', path: '/auth/redefinir-senha', recovery: true },
  )
  assert.deepEqual(ok.calls, [{ token_hash: TOKEN, type: 'recovery' }])

  const failed = deps({ verifyError: { code: 'otp_expired' } })
  assert.deepEqual(
    await decideEmailConfirmation(post({ token_hash: TOKEN, type: 'recovery' }), failed.value),
    { kind: 'redirect', path: '/auth/recuperar-senha?error=link_expirado', recovery: false },
  )
})

test('non-recovery types resolve the session redirect with a re-sanitized next', async () => {
  const malicious = [
    '//evil.example',
    '/%2F%2Fevil.example',
    '/%252F%252Fevil.example',
    '/\\evil.example',
    'https://evil.example',
    'https:evil.example',
    '/auth/callback',
    '/auth/confirmar?token_hash=x',
  ]
  for (const next of malicious) {
    const d = deps()
    const outcome = await decideEmailConfirmation(post({ token_hash: TOKEN, type: 'signup', next }), d.value)
    assert.deepEqual(outcome, { kind: 'session', explicitNext: '', allowConfirmedWithoutSession: false }, next)
  }

  const allowed = deps()
  assert.deepEqual(
    await decideEmailConfirmation(post({ token_hash: TOKEN, type: 'magiclink', next: '/lab?x=1' }), allowed.value),
    { kind: 'session', explicitNext: '/lab?x=1', allowConfirmedWithoutSession: false },
  )
  const emailChange = deps()
  assert.deepEqual(
    await decideEmailConfirmation(post({ token_hash: TOKEN, type: 'email_change' }), emailChange.value),
    { kind: 'session', explicitNext: '', allowConfirmedWithoutSession: true },
  )
  const failed = deps({ verifyError: new Error('provider detail must not leak') })
  assert.deepEqual(
    await decideEmailConfirmation(post({ token_hash: TOKEN, type: 'signup' }), failed.value),
    { kind: 'redirect', path: '/auth/login?error=callback', recovery: false },
  )
})
