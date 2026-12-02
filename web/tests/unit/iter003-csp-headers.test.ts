import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createRequire } from 'node:module'
import test from 'node:test'
import {
  API_CONTENT_SECURITY_POLICY,
  STATIC_ASSET_CONTENT_SECURITY_POLICY,
  PROXY_EXCLUDED_STATIC_PATHS,
  PROXY_EXCLUDED_STATIC_SOURCES,
  isCspReportOnly,
  SECURITY_HEADERS,
  buildContentSecurityPolicy,
  generateCspNonce,
  resolveCspResponseHeaders,
  resolveSupabaseCspOrigin,
  resetCspTransitionReportForTests,
} from '../../src/lib/security-headers.ts'
import {
  getSecurityTelemetrySnapshot,
  resetSecurityTelemetryForTests,
  SECURITY_TELEMETRY_WINDOW_MS,
  setSecurityEventSinkForTests,
} from '../../src/lib/security-telemetry.ts'

// ITER-003 (AC22 a AC24, D12): CSP com nonce, host exato do Supabase e fonte
// única de headers. Os valores de URL são sintéticos (nenhum ref real).

const webRoot = resolve(import.meta.dirname, '../..')
const repoRoot = resolve(webRoot, '..')
const NONCE = 'dGVzdC1ub25jZS0xMjM0NTY='
const SYNTHETIC_URL = 'https://abcdefghijklmnopqrst.supabase.co'

function nextNonceExtractor() {
  const require = createRequire(import.meta.url)
  return require('next/dist/server/app-render/get-script-nonce-from-header.js') as {
    getScriptNonceFromHeaders: (headers: Record<string, string>) => string | undefined
  }
}

function directive(policy: string, name: string) {
  return policy
    .split(';')
    .map((part) => part.trim())
    .find((part) => part === name || part.startsWith(`${name} `))
}

const productionEnv = {
  NODE_ENV: 'production',
  NEXT_PUBLIC_SUPABASE_URL: SYNTHETIC_URL,
}

test('document CSP carries the per-request nonce and no unsafe-inline in script-src', () => {
  const policy = buildContentSecurityPolicy({ nonce: NONCE, env: productionEnv })
  const scriptSrc = directive(policy, 'script-src')
  assert.ok(scriptSrc)
  assert.match(scriptSrc, new RegExp(`'nonce-${NONCE.replace(/[+/=]/g, '\\$&')}'`))
  assert.match(scriptSrc, /'self'/)
  assert.match(scriptSrc, /'wasm-unsafe-eval'/)
  assert.doesNotMatch(scriptSrc, /'unsafe-inline'/)
  assert.doesNotMatch(scriptSrc, /'unsafe-eval'/)
  assert.doesNotMatch(scriptSrc, /'strict-dynamic'/)
  assert.doesNotMatch(scriptSrc, /posthog\.com|\*/)
  // D12: style-src mantém 'unsafe-inline' (atributos style de framer-motion/recharts) e sem nonce.
  const styleSrc = directive(policy, 'style-src')
  assert.ok(styleSrc)
  assert.match(styleSrc, /'unsafe-inline'/)
  assert.doesNotMatch(styleSrc, /nonce-/)
  for (const fixed of [
    "default-src 'self'",
    "worker-src 'self' blob:",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ]) {
    assert.ok(policy.includes(fixed), `CSP deve conter ${fixed}`)
  }
  assert.doesNotMatch(policy, /api\.openai\.com|generativelanguage/)
})

test('document CSP uses the exact Supabase host and never the *.supabase.co wildcard', () => {
  const policy = buildContentSecurityPolicy({ nonce: NONCE, env: productionEnv })
  assert.doesNotMatch(policy, /\*\.supabase\.co/)
  assert.doesNotMatch(policy, /https:\/\/supabase\.com/)
  assert.match(directive(policy, 'connect-src') ?? '', /'self' https:\/\/abcdefghijklmnopqrst\.supabase\.co(?:\s|$)/)
  assert.match(directive(policy, 'img-src') ?? '', /https:\/\/abcdefghijklmnopqrst\.supabase\.co(?:\s|$)/)
  // Realtime não é usado pelo app (busca por `channel(`/realtime em web/src: 0): sem wss.
  assert.doesNotMatch(policy, /wss:/)
  // PostHog permanece como estava (AC23).
  assert.match(directive(policy, 'connect-src') ?? '', /https:\/\/us\.i\.posthog\.com https:\/\/app\.posthog\.com/)
})

test('Supabase origin parsing fails closed on missing, invalid or unsafe URLs', () => {
  assert.equal(resolveSupabaseCspOrigin(SYNTHETIC_URL, {}), 'https://abcdefghijklmnopqrst.supabase.co')
  assert.equal(resolveSupabaseCspOrigin(`${SYNTHETIC_URL}/`, {}), 'https://abcdefghijklmnopqrst.supabase.co')
  assert.equal(resolveSupabaseCspOrigin('https://ABCDEFGHIJKLMNOPQRST.supabase.co', {}), 'https://abcdefghijklmnopqrst.supabase.co')
  assert.equal(resolveSupabaseCspOrigin('http://127.0.0.1:54321', {}), 'http://127.0.0.1:54321')
  assert.equal(resolveSupabaseCspOrigin('http://localhost:54321', {}), 'http://localhost:54321')

  for (const invalid of [
    undefined,
    '',
    'not a url',
    'https://*.supabase.co',
    'http://abcdefghijklmnopqrst.supabase.co',
    'ftp://abcdefghijklmnopqrst.supabase.co',
    `${SYNTHETIC_URL}/rest/v1`,
    `${SYNTHETIC_URL}?x=1`,
    `${SYNTHETIC_URL}#x`,
    'https://user:pass@abcdefghijklmnopqrst.supabase.co',
    "https://abc.supabase.co; script-src *",
    'https://abc.supabase.co\n',
    'javascript:alert(1)',
  ]) {
    assert.equal(resolveSupabaseCspOrigin(invalid, {}), null, `deve recusar ${JSON.stringify(invalid)}`)
  }
  // Implantação de produção da Vercel nunca aceita http, nem em loopback.
  assert.equal(resolveSupabaseCspOrigin('http://127.0.0.1:54321', { VERCEL_ENV: 'production' }), null)

  for (const env of [
    { NODE_ENV: 'production' },
    { NODE_ENV: 'production', NEXT_PUBLIC_SUPABASE_URL: 'https://*.supabase.co' },
    { NODE_ENV: 'production', NEXT_PUBLIC_SUPABASE_URL: 'invalid' },
  ]) {
    const policy = buildContentSecurityPolicy({ nonce: NONCE, env })
    assert.doesNotMatch(policy, /supabase|\*/, 'sem host válido a CSP fica restrita, sem curinga')
    assert.equal(directive(policy, 'connect-src'), "connect-src 'self' https://us.i.posthog.com https://app.posthog.com")
    assert.equal(directive(policy, 'img-src'), "img-src 'self' data: blob:")
  }
})

test('unsafe-eval appears only in development', () => {
  const dev = buildContentSecurityPolicy({ nonce: NONCE, env: { ...productionEnv, NODE_ENV: 'development' } })
  assert.match(directive(dev, 'script-src') ?? '', /'unsafe-eval'/)
  for (const nodeEnv of ['production', 'test', undefined]) {
    const policy = buildContentSecurityPolicy({ nonce: NONCE, env: { ...productionEnv, NODE_ENV: nodeEnv } })
    assert.doesNotMatch(policy, /'unsafe-eval'/)
  }
})

test('captcha provider hosts enter the CSP only when the public site key is configured', () => {
  const without = buildContentSecurityPolicy({ nonce: NONCE, env: productionEnv })
  assert.doesNotMatch(without, /cloudflare|hcaptcha/)

  const onlyProvider = buildContentSecurityPolicy({
    nonce: NONCE,
    env: { ...productionEnv, NEXT_PUBLIC_CAPTCHA_PROVIDER: 'turnstile' },
  })
  assert.doesNotMatch(onlyProvider, /cloudflare|hcaptcha/)

  const turnstile = buildContentSecurityPolicy({
    nonce: NONCE,
    env: {
      ...productionEnv,
      NEXT_PUBLIC_CAPTCHA_PROVIDER: 'turnstile',
      NEXT_PUBLIC_CAPTCHA_SITE_KEY: '0x4AAAAAAAsynthetic',
    },
  })
  assert.match(directive(turnstile, 'script-src') ?? '', /https:\/\/challenges\.cloudflare\.com/)
  assert.match(directive(turnstile, 'frame-src') ?? '', /https:\/\/challenges\.cloudflare\.com/)
  assert.doesNotMatch(directive(turnstile, 'script-src') ?? '', /'unsafe-inline'/)
  assert.doesNotMatch(turnstile, /hcaptcha/)

  const hcaptcha = buildContentSecurityPolicy({
    nonce: NONCE,
    env: {
      ...productionEnv,
      NEXT_PUBLIC_CAPTCHA_PROVIDER: 'hcaptcha',
      NEXT_PUBLIC_CAPTCHA_SITE_KEY: '10000000-ffff-ffff-ffff-000000000001',
    },
  })
  for (const name of ['script-src', 'frame-src', 'style-src', 'connect-src']) {
    assert.match(directive(hcaptcha, name) ?? '', /https:\/\/hcaptcha\.com https:\/\/\*\.hcaptcha\.com/, name)
  }
  assert.doesNotMatch(hcaptcha, /cloudflare/)

  const unknownProvider = buildContentSecurityPolicy({
    nonce: NONCE,
    env: { ...productionEnv, NEXT_PUBLIC_CAPTCHA_PROVIDER: 'recaptcha', NEXT_PUBLIC_CAPTCHA_SITE_KEY: 'abcdefgh12345' },
  })
  assert.doesNotMatch(unknownProvider, /cloudflare|hcaptcha|google\.com\/recaptcha/)
})

test('nonce generator returns unpredictable base64 values and the builder rejects malformed nonces', () => {
  const first = generateCspNonce()
  const second = generateCspNonce()
  assert.notEqual(first, second)
  assert.match(first, /^[A-Za-z0-9+/]{22,}={0,2}$/)
  assert.ok(Buffer.from(first, 'base64').length >= 16)
  for (const bad of ['', "abc' 'unsafe-inline", 'a b', 'abc;script-src *']) {
    assert.throws(() => buildContentSecurityPolicy({ nonce: bad, env: productionEnv }))
  }
})

test('proxy response headers: exactly one enforced CSP; Report-Only phase keeps the nonce visible to rendering', () => {
  const enforced = resolveCspResponseHeaders({ nonce: NONCE, env: productionEnv, kind: 'document' })
  assert.deepEqual(enforced.response.map(([name]) => name), ['Content-Security-Policy'])
  assert.equal(enforced.response[0][1], buildContentSecurityPolicy({ nonce: NONCE, env: productionEnv }))
  assert.equal(enforced.request, enforced.response[0][1])

  const roEnv = { ...productionEnv, CSP_REPORT_ONLY: '1' }
  const reportOnly = resolveCspResponseHeaders({ nonce: NONCE, env: roEnv, kind: 'document' })
  assert.deepEqual(
    reportOnly.response.map(([name]) => name),
    ['Content-Security-Policy', 'Content-Security-Policy-Report-Only'],
  )
  const transitional = reportOnly.response[0][1]
  const reportOnlyValue = reportOnly.response[1][1]
  assert.equal(reportOnlyValue, buildContentSecurityPolicy({ nonce: NONCE, env: roEnv }))
  assert.doesNotMatch(directive(reportOnlyValue, 'script-src') ?? '', /'unsafe-inline'/)
  assert.equal(reportOnly.request, reportOnlyValue)

  // Política imposta na transição: scripts inline ainda liberados em
  // script-src (equivalente à anterior), já com host exato e sem curinga.
  assert.equal(isCspReportOnly(roEnv), true)
  const transitionalScript = directive(transitional, 'script-src') ?? ''
  assert.match(transitionalScript, /'unsafe-inline'/)
  assert.doesNotMatch(transitionalScript, /'nonce-/)
  assert.match(directive(transitional, 'connect-src') ?? '', /https:\/\/abcdefghijklmnopqrst\.supabase\.co/)
  assert.doesNotMatch(transitional, /\*\.supabase\.co/)

  // O Next copia os headers de resposta do proxy para a requisição e extrai o
  // nonce do `Content-Security-Policy` imposto antes do Report-Only. Prova com
  // o extrator do próprio Next: a renderização recebe o nonce nas duas fases.
  const { getScriptNonceFromHeaders } = nextNonceExtractor()
  assert.equal(getScriptNonceFromHeaders({ 'content-security-policy': transitional, 'content-security-policy-report-only': reportOnlyValue }), NONCE)
  const enforcedOnly = resolveCspResponseHeaders({ nonce: NONCE, env: productionEnv, kind: 'document' })
  assert.equal(getScriptNonceFromHeaders({ 'content-security-policy': enforcedOnly.response[0][1] }), NONCE)

  const nextConfig = readFileSync(resolve(webRoot, 'next.config.ts'), 'utf8')
  assert.doesNotMatch(nextConfig, /CSP_REPORT_ONLY/, 'a troca de fase é só por variável de runtime no proxy')

  for (const value of ['0', 'true', '', 'yes']) {
    const headers = resolveCspResponseHeaders({ nonce: NONCE, env: { ...productionEnv, CSP_REPORT_ONLY: value }, kind: 'document' })
    assert.deepEqual(headers.response.map(([name]) => name), ['Content-Security-Policy'])
  }

  const api = resolveCspResponseHeaders({ nonce: NONCE, env: productionEnv, kind: 'api' })
  assert.deepEqual(api.response, [['Content-Security-Policy', API_CONTENT_SECURITY_POLICY]])
  assert.equal(api.request, null)
  assert.match(API_CONTENT_SECURITY_POLICY, /default-src 'none'/)
  assert.match(API_CONTENT_SECURITY_POLICY, /frame-ancestors 'none'/)
})

// ADV-05 (revisão adversarial): o runbook usa CSP_REPORT_ONLY=1 em produção por
// um período (passo 4 → 8.4), então a guarda não bloqueia: enquanto a política
// imposta tiver 'unsafe-inline', a produção emite um aviso de telemetria
// recorrente (um por janela de alerta por instância), visível no log drain e
// no /api/health/security, até a variável ser apagada.
test('ADV-05: CSP_REPORT_ONLY=1 em produção emite csp_report_only_active recorrente, sem PII e sem bloquear', () => {
  resetSecurityTelemetryForTests()
  resetCspTransitionReportForTests()
  const lines: Array<{ severity: string; line: string }> = []
  setSecurityEventSinkForTests((severity, line) => lines.push({ severity, line }))
  try {
    const roProduction = { ...productionEnv, VERCEL_ENV: 'production', CSP_REPORT_ONLY: '1' }
    const t0 = 1_800_000_000_000
    const first = resolveCspResponseHeaders({ nonce: NONCE, env: roProduction, kind: 'document', now: t0 })
    // A flag continua valendo (fase de transição prevista no runbook).
    assert.deepEqual(first.response.map(([name]) => name), ['Content-Security-Policy', 'Content-Security-Policy-Report-Only'])
    assert.equal(lines.length, 1)
    assert.equal(lines[0].severity, 'warn')
    assert.match(lines[0].line, /"event":"csp_report_only_active"/)
    assert.match(lines[0].line, /"code":"CSP_REPORT_ONLY_ACTIVE"/)
    assert.doesNotMatch(lines[0].line, new RegExp(NONCE.replace(/[+/=]/g, '\\$&')))
    assert.doesNotMatch(lines[0].line, /supabase|unsafe/)

    // Dentro da janela: sem repetir (não enche o log a cada página).
    resolveCspResponseHeaders({ nonce: NONCE, env: roProduction, kind: 'document', now: t0 + 1_000 })
    assert.equal(lines.length, 1)
    // Depois da janela: aviso de novo (não some sozinho se esquecida).
    resolveCspResponseHeaders({
      nonce: NONCE,
      env: roProduction,
      kind: 'document',
      now: t0 + SECURITY_TELEMETRY_WINDOW_MS,
    })
    assert.equal(lines.length, 2)
    const alert = getSecurityTelemetrySnapshot().activeAlerts.find((entry) => entry.event === 'csp_report_only_active')
    assert.ok(alert, 'alerta ativo no snapshot de /api/health/security')
    assert.equal(alert.severity, 'high')

    // Fora de produção, sem a flag, ou em /api: nenhum aviso.
    lines.length = 0
    resetCspTransitionReportForTests()
    for (const env of [
      { ...productionEnv, VERCEL_ENV: 'preview', CSP_REPORT_ONLY: '1' },
      { ...productionEnv, CSP_REPORT_ONLY: '1' },
      { ...productionEnv, VERCEL_ENV: 'production' },
    ]) {
      resolveCspResponseHeaders({ nonce: NONCE, env, kind: 'document', now: t0 })
      resolveCspResponseHeaders({ nonce: NONCE, env, kind: 'api', now: t0 })
    }
    assert.equal(lines.length, 0)
  } finally {
    setSecurityEventSinkForTests(null)
    resetSecurityTelemetryForTests()
    resetCspTransitionReportForTests()
  }
})

test('static assets outside the proxy matcher get a nonce-free CSP from the single source', () => {
  const scriptSrc = directive(STATIC_ASSET_CONTENT_SECURITY_POLICY, 'script-src') ?? ''
  assert.match(scriptSrc, /'self'/)
  assert.match(scriptSrc, /'wasm-unsafe-eval'/)
  assert.doesNotMatch(scriptSrc, /'unsafe-inline'|nonce-/)
  assert.match(STATIC_ASSET_CONTENT_SECURITY_POLICY, /worker-src 'self' blob:/)
  assert.match(STATIC_ASSET_CONTENT_SECURITY_POLICY, /frame-ancestors 'none'/)
  assert.doesNotMatch(STATIC_ASSET_CONTENT_SECURITY_POLICY, /supabase|\*/)

  // Cada exclusão do matcher do proxy tem uma regra de CSP estática em next.config.ts:
  // o literal do matcher é exatamente o gerado a partir da lista única.
  assert.equal(readProxyMatcherLiteral(), expectedProxyMatcherSource())
  assert.ok(PROXY_EXCLUDED_STATIC_SOURCES.length >= 10)
  for (const source of PROXY_EXCLUDED_STATIC_SOURCES) {
    assert.doesNotMatch(source, /^\/api|^\/auth|^\/lab|^\/\(/, `${source} não pode cobrir caminho do proxy`)
  }
})

// ---------------------------------------------------------------------------
// ADV-03 (revisão adversarial): o matcher do proxy e as regras de CSP estática
// do next.config.ts precisam ser complementos exatos. Caminho que começa com um
// nome excluído (`/favicon.icoX`, `/favicon.ico/lab`) não pode sair sem CSP, e
// caminho com o nome em maiúsculas não pode sair com duas.
// ---------------------------------------------------------------------------

function caseInsensitive(literal: string) {
  return literal.replace(/[a-z]/g, (letter) => `[${letter}${letter.toUpperCase()}]`)
}

/** Literal esperado do matcher, gerado da lista única de `security-headers.ts`. */
function expectedProxyMatcherSource() {
  const escape = (value: string) => value.replace(/\./g, '\\.')
  const alternatives = [
    ...PROXY_EXCLUDED_STATIC_PATHS.prefixes.map((prefix) => `${caseInsensitive(escape(prefix))}/[^/]`),
    ...PROXY_EXCLUDED_STATIC_PATHS.exact.map((path) => `${caseInsensitive(escape(path))}/?$`),
  ]
  return `/((?!${alternatives.join('|')}).*)`
}

function readProxyMatcherLiteral() {
  const proxySource = readFileSync(resolve(webRoot, 'src/proxy.ts'), 'utf8')
  const block = proxySource.match(/matcher:\s*\[\s*'([^']+)',?\s*\]/)
  assert.ok(block, 'matcher do proxy não encontrado (precisa ser um literal único)')
  // O literal no fonte TS escapa a barra invertida; o valor em runtime não.
  return block[1].replace(/\\\\/g, '\\')
}

type NextMatcherInternals = {
  proxy: (pathname: string) => boolean
  staticCsp: (pathname: string) => boolean
}

/** Compila matcher e regras de header com o próprio código do Next instalado. */
function compileWithNext(matcherSource: string): NextMatcherInternals {
  const require = createRequire(import.meta.url)
  const { getMiddlewareMatchers } = require('next/dist/build/analysis/get-page-static-info.js') as {
    getMiddlewareMatchers: (matchers: string[], config: object) => unknown[]
  }
  const { getMiddlewareRouteMatcher } = require('next/dist/shared/lib/router/utils/middleware-route-matcher.js') as {
    getMiddlewareRouteMatcher: (matchers: unknown[]) => (pathname: string, req: object, query: object) => boolean
  }
  const { getPathMatch } = require('next/dist/shared/lib/router/utils/path-match.js') as {
    getPathMatch: (
      path: string,
      options: { strict: boolean; removeUnnamedParams: boolean; regexModifier: (regex: string) => string },
    ) => (pathname: string) => false | object
  }
  const { modifyRouteRegex } = require('next/dist/lib/redirect-status.js') as {
    modifyRouteRegex: (regex: string) => string
  }
  const proxy = getMiddlewareRouteMatcher(getMiddlewareMatchers([matcherSource], {}))
  // Mesmas opções de `buildCustomRoute` em next/dist/server/lib/router-utils/filesystem.js
  // (caseSensitiveRoutes desligado: header casa sem diferenciar maiúsculas).
  const headerMatchers = PROXY_EXCLUDED_STATIC_SOURCES.map((source) =>
    getPathMatch(source, { strict: true, removeUnnamedParams: true, regexModifier: modifyRouteRegex }),
  )
  return {
    proxy: (pathname) => proxy(pathname, { headers: {} }, {}),
    staticCsp: (pathname) => headerMatchers.some((match) => match(pathname) !== false),
  }
}

function adversarialCorpus() {
  const names = [...PROXY_EXCLUDED_STATIC_PATHS.prefixes, ...PROXY_EXCLUDED_STATIC_PATHS.exact]
  const suffixes = ['', '/', 'X', '.bak', '-preview', '/lab', '/x', '/x/', '/x/y', '//', '.rsc', '.json', '%2f']
  const corpus = new Set(['/', '/lab', '/lab/x', '/api/health', '/auth/login', '/nao-existe', '/_next/data/b/x.json'])
  for (const name of names) {
    for (const suffix of suffixes) {
      corpus.add(`/${name}${suffix}`)
      corpus.add(`/${name.toUpperCase()}${suffix}`)
      corpus.add(`/${name[0].toUpperCase()}${name.slice(1)}${suffix}`)
    }
  }
  // Caminhos exatos da reprodução do relatório.
  for (const path of [
    '/favicon.icoX', '/robots.txtX', '/sitemap.xmlX', '/favicon.pngX', '/icon-192.pngX',
    '/apple-touch-icon.pngX', '/_next/imageX', '/favicon.ico/lab', '/robots.txt.bak', '/icon-512.png-preview',
  ]) corpus.add(path)
  return [...corpus]
}

test('ADV-03: every path gets exactly one CSP source (proxy XOR static rule), using Next\'s own matchers', () => {
  const { proxy, staticCsp } = compileWithNext(readProxyMatcherLiteral())
  const broken: string[] = []
  for (const path of adversarialCorpus()) {
    const viaProxy = proxy(path)
    const viaStatic = staticCsp(path)
    if (viaProxy === viaStatic) broken.push(`${path} (proxy=${viaProxy}, static=${viaStatic})`)
  }
  assert.deepEqual(broken, [], `caminhos sem CSP ou com duas:\n${broken.join('\n')}`)

  // Controles: documentos e /api passam pelo proxy; estáticos exatos não.
  for (const path of ['/', '/lab', '/api/health', '/favicon.icoX', '/favicon.ico/lab', '/_next/imageX', '/vendor']) {
    assert.equal(proxy(path), true, `${path} precisa passar pelo proxy`)
  }
  for (const path of ['/favicon.ico', '/robots.txt', '/_next/image', '/_next/static/chunks/a.js', '/vendor/pdf.worker.mjs']) {
    assert.equal(proxy(path), false, `${path} fica fora do proxy (CSP estática)`)
    assert.equal(staticCsp(path), true, `${path} precisa da CSP estática`)
  }
})

test('SECURITY_HEADERS keeps the non-CSP hardening headers and no CSP (CSP has its own single path)', () => {
  const map = new Map<string, string>(SECURITY_HEADERS.map((h) => [h.key, h.value]))
  assert.equal(map.get('X-Content-Type-Options'), 'nosniff')
  assert.equal(map.get('X-Frame-Options'), 'DENY')
  assert.equal(map.get('X-XSS-Protection'), '0')
  assert.equal(map.get('Referrer-Policy'), 'strict-origin-when-cross-origin')
  assert.equal(map.get('Cross-Origin-Opener-Policy'), 'same-origin')
  assert.equal(map.get('Cross-Origin-Resource-Policy'), 'same-origin')
  assert.equal(map.get('Permissions-Policy'), 'camera=(), microphone=(), geolocation=(), interest-cohort=()')
  assert.equal(map.get('Strict-Transport-Security'), 'max-age=63072000; includeSubDomains; preload')
  assert.equal(map.has('Content-Security-Policy'), false)
})

test('vercel.json no longer defines CSP or any security header (single source in Next)', () => {
  const vercel = JSON.parse(readFileSync(resolve(webRoot, 'vercel.json'), 'utf8')) as {
    headers?: Array<{ source: string; headers: Array<{ key: string; value: string }> }>
  }
  const forbidden = new Set([
    'content-security-policy',
    'content-security-policy-report-only',
    ...SECURITY_HEADERS.map((h) => h.key.toLowerCase()),
  ])
  for (const rule of vercel.headers ?? []) {
    for (const header of rule.headers) {
      assert.equal(forbidden.has(header.key.toLowerCase()), false, `vercel.json duplica ${header.key} em ${rule.source}`)
    }
  }
  assert.doesNotMatch(readFileSync(resolve(webRoot, 'vercel.json'), 'utf8'), /supabase\.co|unsafe-inline/)
})

test('next.config.ts applies non-CSP headers everywhere and CSP only to proxy-excluded static paths', () => {
  const nextConfig = readFileSync(resolve(webRoot, 'next.config.ts'), 'utf8')
  assert.match(nextConfig, /SECURITY_HEADERS/)
  assert.match(nextConfig, /PROXY_EXCLUDED_STATIC_SOURCES/)
  assert.match(nextConfig, /STATIC_ASSET_CONTENT_SECURITY_POLICY/)
  assert.doesNotMatch(nextConfig, /SECURITY_CSP|buildContentSecurityPolicy/)
  assert.match(nextConfig, /\/auth\/\(\.\*\)/)
  assert.match(nextConfig, /no-referrer/)
})

test('proxy generates a nonce per request, forwards it to rendering and sets CSP on every return path', () => {
  const proxy = readFileSync(resolve(webRoot, 'src/proxy.ts'), 'utf8')
  assert.match(proxy, /generateCspNonce\(\)/)
  assert.match(proxy, /resolveCspResponseHeaders\(/)
  assert.match(proxy, /'x-nonce'/)
  assert.match(proxy, /requestHeaders\.set\('Content-Security-Policy'/)
  // Todas as respostas do proxy passam por withSecurityPolicy: a função
  // exportada só delega a handleProxy e embrulha o resultado.
  const exported = proxy.match(/export async function proxy\(request: NextRequest\) \{([\s\S]*?)\n\}/)
  assert.ok(exported)
  assert.match(exported[1], /return withSecurityPolicy\(await handleProxy\(request, csp\), csp\)/)
  assert.equal((exported[1].match(/\breturn\b/g) ?? []).length, 1)
  assert.equal((proxy.match(/export (?:async )?function/g) ?? []).length, 1)
  assert.doesNotMatch(proxy, /NextResponse\.next\(\{\s*request\s*\}\)/, 'NextResponse.next deve levar os headers com nonce')

  // CSP híbrida (D12 revista em 2026-12-02): o nonce é lido só no tema da
  // classe A (área logada e /auth); o layout raiz não lê headers().
  const theme = readFileSync(resolve(webRoot, 'src/components/providers/DocumentTheme.tsx'), 'utf8')
  assert.match(theme, /\(await headers\(\)\)\.get\('x-nonce'\)/)
  assert.match(theme, /<ThemeProvider[^>]*nonce=\{nonce\}/)
  for (const segment of ['lab', 'portal', 'auth']) {
    const layout = readFileSync(resolve(webRoot, `src/app/${segment}/layout.tsx`), 'utf8')
    assert.match(layout, /<NonceDocumentTheme>/, `${segment}/layout.tsx precisa do tema com nonce`)
  }
})

test('repository no longer ships the *.supabase.co CSP wildcard in any header source', () => {
  for (const file of ['web/src/lib/security-headers.ts', 'web/vercel.json', 'web/next.config.ts', 'web/src/proxy.ts']) {
    const source = readFileSync(resolve(repoRoot, file), 'utf8')
    assert.doesNotMatch(source, /(?:https|wss):\/\/\*\.supabase\.co/, file)
  }
})

// ADV-07 (revisão adversarial): o otimizador de imagens não pode buscar host
// externo. O app só usa next/image com arquivos de /public; um curinga em
// `images.remotePatterns` faria de /_next/image um proxy aberto de imagens.
test('ADV-07: next/image só com src local e sem remotePatterns/domains no next.config.ts', async () => {
  const nextConfigSource = readFileSync(resolve(webRoot, 'next.config.ts'), 'utf8')
  assert.doesNotMatch(nextConfigSource, /remotePatterns|domains\s*:|supabase\.co/)
  assert.match(nextConfigSource, /images: \{/, 'bloco images esperado (formatos/qualidades)')

  const { readdirSync } = await import('node:fs')
  const files: string[] = []
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = resolve(dir, entry.name)
      if (entry.isDirectory()) walk(path)
      else if (/\.(tsx?|jsx?)$/.test(entry.name)) files.push(path)
    }
  }
  walk(resolve(webRoot, 'src'))
  let usages = 0
  for (const file of files) {
    const source = readFileSync(file, 'utf8')
    if (!/from ['"]next\/(legacy\/)?image['"]/.test(source)) continue
    for (const match of source.matchAll(/<Image\b([\s\S]*?)\/?>/g)) {
      usages += 1
      const src = match[1].match(/\bsrc=(?:"([^"]*)"|'([^']*)'|\{([^}]*)\})/)
      assert.ok(src, `${file}: <Image> sem src`)
      const literal = src[1] ?? src[2]
      assert.ok(literal !== undefined, `${file}: <Image src={…}> dinâmico exige revisão (ADV-07)`)
      assert.match(literal, /^\/[^/]/, `${file}: <Image src="${literal}"> precisa ser arquivo local`)
    }
  }
  assert.ok(usages >= 5, 'varredura de next/image quebrada')
})
