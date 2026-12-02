import assert from 'node:assert/strict'
import test from 'node:test'
import {
  isRoleAuthorized,
  normalizePathname,
  requiresAuthentication,
  safeInternalRedirectPath,
} from '../../src/lib/route-authorization.ts'
import {
  ApiCsrfError,
  assertSameOriginMutation,
} from '../../src/lib/api-validation.ts'
import {
  checkIpRateLimit,
  resetIpRateLimitForTests,
} from '../../src/lib/ip-rate-limit.ts'
import { hasValidBearerSecret } from '../../src/lib/operational-health.ts'
import { assertJsonMatchesSchema } from '../../../supabase/functions/parse-laudo/contracts.ts'
import {
  PROXY_EXCLUDED_STATIC_SOURCES,
  SECURITY_HEADERS,
  STATIC_ASSET_CONTENT_SECURITY_POLICY,
  buildContentSecurityPolicy,
} from '../../src/lib/security-headers.ts'

test('route-authorization fails closed on encoded bypasses, traversal and malformed paths', () => {
  assert.equal(normalizePathname('/%6cab'), '/lab')
  assert.equal(normalizePathname('/%256cab'), '/lab')
  assert.equal(requiresAuthentication('/%6cab'), true)
  assert.equal(requiresAuthentication('/%256cab/pacientes'), true)
  assert.equal(requiresAuthentication('/lab%2f..%2fadmin'), true)
  assert.equal(requiresAuthentication('/%00lab'), true)
  assert.equal(requiresAuthentication('/%zz'), true)

  assert.equal(isRoleAuthorized('/%6cab', 'tutor'), false)
  assert.equal(isRoleAuthorized('/%6cab', 'vet'), true)
  assert.equal(isRoleAuthorized('/lab%2f..%2fadmin', 'admin'), false)
  assert.equal(isRoleAuthorized('/%zz', 'admin'), false)

  assert.equal(safeInternalRedirectPath('/%6cab'), '/lab')
  assert.equal(safeInternalRedirectPath('/lab/..%2fadmin'), '')
  assert.equal(safeInternalRedirectPath('/%252f%252fevil.example'), '')
})

test('assertSameOriginMutation blocks cross-site CSRF origins and accepts same-origin mutations', () => {
  assert.doesNotThrow(() =>
    assertSameOriginMutation(
      new Request('https://www.vetdorim.com.br/api/pets', {
        method: 'POST',
        headers: {
          host: 'www.vetdorim.com.br',
          origin: 'https://www.vetdorim.com.br',
          'sec-fetch-site': 'same-origin',
        },
      }),
    ),
  )

  assert.throws(
    () =>
      assertSameOriginMutation(
        new Request('https://www.vetdorim.com.br/api/pets', {
          method: 'POST',
          headers: {
            host: 'www.vetdorim.com.br',
            origin: 'https://evil.example',
            'sec-fetch-site': 'cross-site',
          },
        }),
      ),
    ApiCsrfError,
  )

  assert.throws(
    () =>
      assertSameOriginMutation(
        new Request('https://www.vetdorim.com.br/api/pets', {
          method: 'POST',
          headers: {
            host: 'www.vetdorim.com.br',
            origin: 'null',
          },
        }),
      ),
    ApiCsrfError,
  )

  assert.throws(
    () =>
      assertSameOriginMutation(
        new Request('https://www.vetdorim.com.br/api/pets', {
          method: 'POST',
          headers: {
            host: 'www.vetdorim.com.br',
            referer: 'https://evil.example/form',
          },
        }),
      ),
    ApiCsrfError,
  )
})

test('IP rate limiter bounds requests and enforces Retry-After', () => {
  resetIpRateLimitForTests()
  const req = () =>
    new Request('https://www.vetdorim.com.br/api/health', {
      headers: { 'x-forwarded-for': '203.0.113.42' },
    })

  assert.deepEqual(checkIpRateLimit(req(), 'test_scope', 2, 60_000), { allowed: true })
  assert.deepEqual(checkIpRateLimit(req(), 'test_scope', 2, 60_000), { allowed: true })
  const blocked = checkIpRateLimit(req(), 'test_scope', 2, 60_000)
  assert.equal(blocked.allowed, false)
  if (!blocked.allowed) {
    assert.ok(blocked.retryAfterSeconds >= 1)
  }
  resetIpRateLimitForTests()
})

test('hasValidBearerSecret compares fixed-size SHA-256 digests safely', () => {
  const secret = 's'.repeat(32)
  assert.equal(hasValidBearerSecret(`Bearer ${secret}`, secret), true)
  assert.equal(hasValidBearerSecret(`Bearer ${secret}extra`, secret), false)
  assert.equal(hasValidBearerSecret(`Bearer short`, secret), false)
  assert.equal(hasValidBearerSecret(null, secret), false)
  assert.equal(hasValidBearerSecret(`Bearer ${'x'.repeat(20)}`, 'x'.repeat(20)), false)
})

test('single-source security headers keep hardened CSP, wasm-unsafe-eval and no duplicate in vercel.json (ITER-003) [comportamento]', () => {
  const csp = buildContentSecurityPolicy({
    nonce: 'dGVzdC1ub25jZS0xMjM0NTY=',
    env: { NODE_ENV: 'production', NEXT_PUBLIC_SUPABASE_URL: 'https://abcdefghijklmnopqrst.supabase.co' },
  })
  assert.match(csp, /'wasm-unsafe-eval'/)
  assert.match(STATIC_ASSET_CONTENT_SECURITY_POLICY, /'wasm-unsafe-eval'/)
  assert.doesNotMatch(csp, /script-src[^;]*posthog\.com/)
  assert.doesNotMatch(csp, /script-src[^;]*'unsafe-inline'/)
  assert.doesNotMatch(csp, /\*\.supabase\.co/)

  // ADV-03: `:path+` (não `:path*`) para `/vendor` sem barra ficar só com a CSP do proxy.
  assert.ok(PROXY_EXCLUDED_STATIC_SOURCES.includes('/vendor/:path+'))

  const nextHeaderMap = new Map(SECURITY_HEADERS.map((h) => [h.key, h.value]))
  assert.equal(nextHeaderMap.get('X-XSS-Protection'), '0')
  assert.equal(nextHeaderMap.get('Cross-Origin-Opener-Policy'), 'same-origin')
  assert.equal(nextHeaderMap.get('Cross-Origin-Resource-Policy'), 'same-origin')
})

test('parse-laudo contracts reject negative numbers, numeric overflow, control chars and oversized registration strings', () => {
  const schema = {
    type: 'object',
    properties: {
      valor: { type: ['number', 'null'] },
      laboratorio: { type: ['string', 'null'] },
      paciente: {
        type: 'object',
        properties: { nome: { type: 'string' } },
        required: ['nome'],
        additionalProperties: false,
      },
    },
    required: ['valor', 'laboratorio', 'paciente'],
    additionalProperties: false,
  }

  assert.doesNotThrow(() =>
    assertJsonMatchesSchema(
      { valor: 2.1, laboratorio: 'Lab Vet', paciente: { nome: 'Rex' } },
      schema,
    ),
  )

  assert.throws(() =>
    assertJsonMatchesSchema(
      { valor: -1, laboratorio: 'Lab Vet', paciente: { nome: 'Rex' } },
      schema,
    ),
  )

  assert.throws(() =>
    assertJsonMatchesSchema(
      { valor: 100_000_000, laboratorio: 'Lab Vet', paciente: { nome: 'Rex' } },
      schema,
    ),
  )

  assert.throws(() =>
    assertJsonMatchesSchema(
      { valor: 1, laboratorio: 'Lab\u0007Vet', paciente: { nome: 'Rex' } },
      schema,
    ),
  )

  assert.throws(() =>
    assertJsonMatchesSchema(
      { valor: 1, laboratorio: 'Lab Vet', paciente: { nome: 'a'.repeat(300) } },
      schema,
    ),
  )
})
