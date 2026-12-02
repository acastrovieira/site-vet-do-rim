import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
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

// ITER-003 (AC17, AC18; T-AU-1..4; A9..A11). Tokens sintéticos, sem PII.

const webRoot = resolve(import.meta.dirname, '../..')
const repoRoot = resolve(webRoot, '..')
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

test('verifyOtp is never called outside the POST handler (GET of callback and page never consume tokens)', () => {
  const files = {
    callback: 'web/src/app/auth/callback/route.ts',
    page: 'web/src/app/auth/confirmar/page.tsx',
    verify: 'web/src/app/auth/confirmar/verificar/route.ts',
    proxy: 'web/src/proxy.ts',
    lib: 'web/src/lib/auth-email-confirmation.ts',
  }
  const read = (path: string) => readFileSync(resolve(repoRoot, path), 'utf8')

  assert.doesNotMatch(read(files.callback), /verifyOtp/)
  assert.doesNotMatch(read(files.page), /verifyOtp|createClient|supabase/i)
  assert.doesNotMatch(read(files.proxy), /verifyOtp/)

  const verify = read(files.verify)
  assert.match(verify, /export async function POST\(/)
  assert.doesNotMatch(verify, /export (?:async )?function (?:GET|HEAD|PUT|PATCH|DELETE)\b/)
  assert.match(verify, /verifyOtp/)
  assert.match(verify, /decideEmailConfirmation\(/)
  // AC20 (bloco 2c): o ponto de extensão foi preenchido pelo contador
  // distribuído sem sessão, com falha fechada.
  assert.doesNotMatch(verify, /TODO\(ITER-003 AC20\)/)
  assert.match(verify, /checkAuthRouteRateLimit\(/)

  // A única chamada a verifyOtp em web/src fica no handler POST.
  assert.doesNotMatch(read(files.lib), /auth\.verifyOtp\(|supabase/i)

  const callback = read(files.callback)
  assert.match(callback, /tokenHash/)
  assert.match(callback, /emailConfirmationRedirectUrl\(/)
  assert.match(callback, /exchangeCodeForSession/, 'o PKCE por code permanece')

  const proxy = read(files.proxy)
  assert.match(proxy, /emailConfirmationRedirectUrl\(request\.nextUrl\)/)
  assert.match(proxy, /EMAIL_CONFIRMATION_PATH/)
})

test('the intermediate page renders a POST form under /auth with noindex and no token logging', () => {
  const page = readFileSync(resolve(webRoot, 'src/app/auth/confirmar/page.tsx'), 'utf8')
  assert.match(page, /method="post"/)
  assert.match(page, /action=\{EMAIL_CONFIRMATION_VERIFY_PATH\}/)
  assert.match(page, /type="hidden" name="token_hash"/)
  assert.match(page, /type="hidden" name="type"/)
  assert.match(page, /type="hidden" name="next"/)
  assert.match(page, /index: false/)
  for (const file of [
    'src/app/auth/confirmar/page.tsx',
    'src/app/auth/confirmar/verificar/route.ts',
    'src/lib/auth-email-confirmation.ts',
    'src/lib/auth-callback.ts',
    'src/app/auth/callback/route.ts',
  ]) {
    const source = readFileSync(resolve(webRoot, file), 'utf8')
    assert.doesNotMatch(source, /console\.(?:log|info|warn|error|debug)/, file)
    assert.doesNotMatch(source, /error\.message/, file)
  }
  const nextConfig = readFileSync(resolve(webRoot, 'next.config.ts'), 'utf8')
  assert.match(nextConfig, /X-Robots-Tag/)
})
