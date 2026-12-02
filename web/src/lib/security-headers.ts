import { captchaCspSources, resolveCaptchaConfig } from './captcha.ts'
import { AUTHENTICATED_PREFIXES, normalizePathname } from './route-authorization.ts'
import { recordSecurityEvent, SECURITY_TELEMETRY_WINDOW_MS } from './security-telemetry.ts'

/**
 * Fonte única dos headers de segurança (ITER-003, AC22 a AC24, decisão D12
 * revista pelo dono em 2026-12-02: CSP híbrida).
 *
 * - `SECURITY_HEADERS`: headers sem CSP, aplicados a toda resposta por
 *   `next.config.ts`.
 * - Documentos da classe A (área logada e `/auth`, ver `NONCE_DOCUMENT_PREFIXES`):
 *   CSP com nonce por requisição, montada aqui e aplicada pelo `proxy.ts`;
 *   essas páginas são dinâmicas (o layout do segmento lê o nonce).
 * - Documentos da classe B (públicos, ver `STATIC_DOCUMENT_ROUTES`): CSP
 *   estática, sem nonce, também pelo `proxy.ts`; as páginas continuam
 *   pré-renderizadas e cacheáveis na borda.
 * - CSP de `/api`: restritiva, sem nonce, também pelo proxy.
 * - CSP de estáticos fora do matcher do proxy (`/_next/static`, `/vendor`...):
 *   sem nonce, aplicada por `next.config.ts` só a esses caminhos. Assim nenhuma
 *   resposta recebe duas CSPs.
 *
 * `web/vercel.json` não define headers de segurança.
 */

export const SECURITY_HEADERS = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-XSS-Protection', value: '0' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  { key: 'Cross-Origin-Resource-Policy', value: 'same-origin' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=(), interest-cohort=()',
  },
  {
    key: 'Strict-Transport-Security',
    value: 'max-age=63072000; includeSubDomains; preload',
  },
] as const

export type CspEnv = {
  NODE_ENV?: string
  VERCEL_ENV?: string
  NEXT_PUBLIC_SUPABASE_URL?: string
  NEXT_PUBLIC_CAPTCHA_PROVIDER?: string
  NEXT_PUBLIC_CAPTCHA_SITE_KEY?: string
  CSP_REPORT_ONLY?: string
}

const POSTHOG_ORIGINS = ['https://us.i.posthog.com', 'https://app.posthog.com']
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]'])
const HOST_PATTERN = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/
const NONCE_PATTERN = /^[A-Za-z0-9+/]{16,}={0,2}$/

/**
 * Origem exata do Supabase para a CSP, derivada de `NEXT_PUBLIC_SUPABASE_URL`.
 * Falha fechada: qualquer valor ausente, inválido, com caminho/consulta,
 * credenciais, curinga ou protocolo inseguro devolve `null` (a CSP fica sem o
 * host, nunca com curinga). `http:` só para Supabase local em loopback, e nunca
 * na implantação de produção da Vercel.
 */
export function resolveSupabaseCspOrigin(
  rawUrl: string | undefined,
  env: Pick<CspEnv, 'VERCEL_ENV'>,
): string | null {
  if (!rawUrl || rawUrl !== rawUrl.trim() || /[\s;,'"*]/.test(rawUrl)) return null
  let url: URL
  try {
    url = new URL(rawUrl)
  } catch {
    return null
  }
  if (url.username || url.password || url.search || url.hash) return null
  if (url.pathname !== '/' && url.pathname !== '') return null
  if (rawUrl.includes('?') || rawUrl.includes('#')) return null

  const hostname = url.hostname.toLowerCase()
  if (url.protocol === 'https:') {
    if (!HOST_PATTERN.test(hostname)) return null
    return url.origin.toLowerCase()
  }
  if (url.protocol === 'http:' && LOOPBACK_HOSTS.has(hostname) && env.VERCEL_ENV !== 'production') {
    return url.origin.toLowerCase()
  }
  return null
}

export function generateCspNonce() {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}

function serialize(directives: Array<[string, string[]]>) {
  return directives.map(([name, values]) => [name, ...values].join(' ')).join('; ')
}

type ScriptMode =
  | { kind: 'nonce'; nonce: string }
  | { kind: 'transitional-inline' }
  | { kind: 'static-inline' }

const NO_CAPTCHA_SOURCES = { script: [], style: [], connect: [], frame: [] }

function documentDirectives(env: CspEnv, scriptMode: ScriptMode): Array<[string, string[]]> {
  const supabaseOrigin = resolveSupabaseCspOrigin(env.NEXT_PUBLIC_SUPABASE_URL, env)
  // Classe B (públicas): sem captcha (só os formulários de /auth usam) e sem
  // 'wasm-unsafe-eval' (o OCR com WebAssembly só roda na área logada).
  const isStatic = scriptMode.kind === 'static-inline'
  const captcha = isStatic ? NO_CAPTCHA_SOURCES : captchaCspSources(resolveCaptchaConfig(env))
  const scriptSrc = ["'self'"]
  if (scriptMode.kind === 'nonce') {
    scriptSrc.push(`'nonce-${scriptMode.nonce}'`)
  } else {
    scriptSrc.push("'unsafe-inline'")
  }
  if (!isStatic) scriptSrc.push("'wasm-unsafe-eval'")
  if (env.NODE_ENV === 'development') scriptSrc.push("'unsafe-eval'")
  scriptSrc.push(...captcha.script)

  const supabase = supabaseOrigin ? [supabaseOrigin] : []
  return [
    ['default-src', ["'self'"]],
    ['script-src', scriptSrc],
    ['worker-src', ["'self'", 'blob:']],
    ['style-src', ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com', ...captcha.style]],
    ['font-src', ["'self'", 'https://fonts.gstatic.com', 'data:']],
    ['img-src', ["'self'", 'data:', 'blob:', ...supabase]],
    ['connect-src', ["'self'", ...supabase, ...POSTHOG_ORIGINS, ...captcha.connect]],
    ['frame-src', ["'self'", 'blob:', ...captcha.frame]],
    ['frame-ancestors', ["'none'"]],
    ['object-src', ["'none'"]],
    ['base-uri', ["'self'"]],
    ['form-action', ["'self'"]],
  ]
}

/** CSP de documento HTML com nonce por requisição (sem `'unsafe-inline'` em scripts). */
export function buildContentSecurityPolicy({ nonce, env }: { nonce: string; env: CspEnv }) {
  if (!NONCE_PATTERN.test(nonce)) {
    throw new Error('Invalid CSP nonce')
  }
  return serialize(documentDirectives(env, { kind: 'nonce', nonce }))
}

/**
 * CSP dos documentos públicos (classe B): sem nonce, para o HTML ser
 * pré-renderizado e reaproveitado do cache de borda. `script-src` volta a ter
 * `'unsafe-inline'` (situação anterior à ITER-003) porque o Next injeta scripts
 * inline de inicialização/flight que variam por página e não têm hash estável
 * (o SRI do Next é experimental e cobre só arquivos, não esses inline). O resto
 * fica endurecido: host exato do Supabase, `object-src 'none'`,
 * `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'`, sem
 * `unsafe-eval` em produção, sem `wasm-unsafe-eval` e sem hosts de captcha.
 * O valor não depende da requisição (mesma CSP para todo visitante).
 */
export function buildStaticDocumentContentSecurityPolicy(env: CspEnv) {
  return serialize(documentDirectives(env, { kind: 'static-inline' }))
}

export function isCspReportOnly(env: Pick<CspEnv, 'CSP_REPORT_ONLY'>) {
  return env.CSP_REPORT_ONLY === '1'
}

/**
 * Política imposta só durante a fase `CSP_REPORT_ONLY=1`: mesma estrutura da
 * nova, com host exato, mas scripts inline ainda liberados em `script-src`
 * (equivalente à política anterior), para não quebrar enquanto o dono confere
 * o console. A política com nonce segue em `Content-Security-Policy-Report-Only`.
 *
 * Por que o nonce aparece em `script-src-attr`: o Next copia os headers de
 * resposta do proxy para a requisição e extrai o nonce da PRIMEIRA diretiva
 * `script-src*` de `Content-Security-Policy` (antes de olhar `-Report-Only`;
 * `next/dist/server/app-render/get-script-nonce-from-header.js` e
 * `server/lib/router-utils/resolve-routes.js`). Sem nonce na política imposta,
 * a renderização sairia sem nonce e o Report-Only só acusaria violações. Em
 * `script-src-attr` o nonce não libera nada (atributos não têm nonce); o único
 * efeito é desligar `'unsafe-inline'` para handlers inline em atributos
 * (`onclick="..."`), que o app (React) não usa. Teste:
 * `iter003-csp-headers.test.ts` usa o próprio extrator do Next.
 */
function buildTransitionalEnforcedPolicy(env: CspEnv, nonce: string) {
  const directives = documentDirectives(env, { kind: 'transitional-inline' })
  const scriptIndex = directives.findIndex(([name]) => name === 'script-src')
  directives.splice(scriptIndex, 0, ['script-src-attr', [`'nonce-${nonce}'`, "'unsafe-inline'"]])
  return serialize(directives)
}

export const API_CONTENT_SECURITY_POLICY =
  "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"

/** CSP de estáticos fora do matcher do proxy (inclui workers de OCR/PDF). */
export const STATIC_ASSET_CONTENT_SECURITY_POLICY = serialize([
  ['default-src', ["'self'"]],
  ['script-src', ["'self'", "'wasm-unsafe-eval'"]],
  ['worker-src', ["'self'", 'blob:']],
  ['style-src', ["'self'", "'unsafe-inline'"]],
  ['font-src', ["'self'", 'data:']],
  ['img-src', ["'self'", 'data:', 'blob:']],
  ['connect-src', ["'self'"]],
  ['frame-ancestors', ["'none'"]],
  ['object-src', ["'none'"]],
  ['base-uri', ["'self'"]],
  ['form-action', ["'self'"]],
])

/**
 * Caminhos que ficam FORA do proxy (estáticos), fonte única de duas coisas que
 * precisam ser complementos exatos (ITER-003 AC24; revisão adversarial ADV-03):
 *
 * - o `matcher` de `web/src/proxy.ts` (literal, exigência do Next), cujo
 *   lookahead exclui `prefixo/<algo>` e o nome exato (com `/` final opcional),
 *   ancorado no fim (`$`) e sem diferenciar maiúsculas (classes `[aA]`), porque
 *   o Next compara as regras de header do `next.config.ts` sem diferenciar
 *   maiúsculas e o matcher do proxy diferenciando;
 * - as regras de CSP estática do `next.config.ts` (`PROXY_EXCLUDED_STATIC_SOURCES`).
 *
 * Assim todo caminho recebe exatamente uma CSP: a do proxy (nonce/API) ou a
 * estática. Um caminho que só COMEÇA com um desses nomes (`/favicon.icoX`,
 * `/favicon.ico/lab`) passa pelo proxy. O teste `iter003-csp-headers.test.ts`
 * gera o literal esperado a partir desta lista e confere o complemento com os
 * próprios compiladores de rota do Next sobre um corpus "prefixo + sufixo".
 */
export const PROXY_EXCLUDED_STATIC_PATHS = {
  prefixes: ['_next/static', 'vendor', 'images', 'logo'],
  exact: [
    '_next/image',
    'favicon.ico',
    'robots.txt',
    'sitemap.xml',
    'apple-touch-icon.png',
    'favicon.png',
    'icon-192.png',
    'icon-512.png',
  ],
} as const

/** Regras de header do `next.config.ts` que levam a CSP estática. */
export const PROXY_EXCLUDED_STATIC_SOURCES: readonly string[] = [
  ...PROXY_EXCLUDED_STATIC_PATHS.prefixes.map((prefix) => `/${prefix}/:path+`),
  ...PROXY_EXCLUDED_STATIC_PATHS.exact.map((path) => `/${path}`),
]

/**
 * Classes de documento da CSP híbrida, em uma lista única (testada em
 * `iter003-csp-hybrid.test.ts`, que também exige que toda página do app esteja
 * em uma das listas e com o layout da sua classe).
 *
 * Classe A, com nonce e dinâmica: tudo que exige sessão (as áreas autenticadas
 * do proxy, `AUTHENTICATED_PREFIXES`) e as páginas de autenticação que recebem
 * senha/token (`/auth/**`). `/auth/cadastro`, antes estática, está aqui de
 * propósito por coletar senha (desvio conservador registrado na story para o
 * dono confirmar; devolvê-la à classe B exige uma exceção nesta lista e tirar
 * a página do layout de `/auth`, que lê o nonce).
 */
export const NONCE_DOCUMENT_PREFIXES = [...AUTHENTICATED_PREFIXES, '/auth'] as const

/** Classe B, estática e sem nonce: páginas públicas sem conteúdo de usuário. */
export const STATIC_DOCUMENT_ROUTES = {
  exact: ['/'],
  prefixes: ['/blog', '/ferramentas', '/legal'],
} as const

export type CspResponseKind = 'document' | 'static-document' | 'api'

function matchesPrefix(pathname: string, prefix: string) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`)
}

function isNonceDocumentPath(normalized: string) {
  // Sem diferenciar maiúsculas: qualquer grafia de um prefixo da classe A fica
  // na classe mais restrita (o Next diferencia, então `/LAB` é um 404).
  const lower = normalized.toLowerCase()
  return NONCE_DOCUMENT_PREFIXES.some((prefix) => matchesPrefix(lower, prefix))
}

function isStaticDocumentPath(normalized: string) {
  return (
    (STATIC_DOCUMENT_ROUTES.exact as readonly string[]).includes(normalized) ||
    STATIC_DOCUMENT_ROUTES.prefixes.some((prefix) => matchesPrefix(normalized, prefix))
  )
}

/** Caminho coberto explicitamente por uma das duas listas (inventário de páginas). */
export function isExplicitlyClassifiedDocumentPath(pathname: string) {
  const normalized = normalizePathname(pathname)
  if (normalized === null) return false
  return isNonceDocumentPath(normalized) || isStaticDocumentPath(normalized)
}

/**
 * Classe de CSP de um caminho que passa pelo proxy. Caminho inválido ou de
 * prefixo da classe A (em qualquer grafia/codificação) → nonce. Caminho fora
 * das duas listas (404 público, ícones gerados pelo app) → CSP estática: o 404
 * global é uma página pública pré-renderizada e quebraria sob a CSP com nonce.
 * Uma página nova fora das listas não passa no teste de inventário.
 */
export function classifyCspPath(pathname: string): CspResponseKind {
  const normalized = normalizePathname(pathname)
  if (normalized === null) return 'document'
  if (matchesPrefix(normalized, '/api')) return 'api'
  if (isNonceDocumentPath(normalized)) return 'document'
  return 'static-document'
}

/**
 * Headers de CSP que o proxy põe na resposta e o valor que vai no cabeçalho
 * `Content-Security-Policy` da REQUISIÇÃO (de onde o Next extrai o nonce para
 * os scripts do framework). Sempre exatamente uma política imposta.
 */
// Último aviso `csp_report_only_active` desta instância (ADV-05).
let lastCspTransitionReportMs: number | null = null

export function resetCspTransitionReportForTests() {
  lastCspTransitionReportMs = null
}

/**
 * Guarda da fase de transição (revisão adversarial ADV-05). O runbook de
 * produção da ITER-003 usa `CSP_REPORT_ONLY=1` em produção por um período
 * (passo 4 até o 8.4), então a flag NÃO é ignorada nem bloqueada. Enquanto ela
 * estiver ativa na produção da Vercel, a política imposta nos documentos da
 * classe A (com nonce) tem `'unsafe-inline'`
 * e cada instância emite o aviso `csp_report_only_active` uma vez por janela
 * de alerta (15 min): aparece no log drain e no `/api/health/security`
 * (alerta `high`) enquanto a variável existir, sem encher o log a cada página.
 */
function reportCspTransitionMode(env: CspEnv, now: number) {
  if (env.VERCEL_ENV !== 'production') return
  if (lastCspTransitionReportMs !== null && now - lastCspTransitionReportMs < SECURITY_TELEMETRY_WINDOW_MS) return
  lastCspTransitionReportMs = now
  recordSecurityEvent({
    event: 'csp_report_only_active',
    status: 200,
    layer: 'csp',
    scope: 'document',
    code: 'CSP_REPORT_ONLY_ACTIVE',
    severity: 'warn',
  })
}

export function resolveCspResponseHeaders({
  nonce,
  env,
  kind,
  now = Date.now(),
}: {
  nonce: string
  env: CspEnv
  kind: CspResponseKind
  now?: number
}): { response: Array<[string, string]>; request: string | null } {
  if (kind === 'api') {
    return { response: [['Content-Security-Policy', API_CONTENT_SECURITY_POLICY]], request: null }
  }
  if (kind === 'static-document') {
    // Classe B: uma CSP fixa e nada repassado à renderização (sem nonce a
    // página segue estática). `CSP_REPORT_ONLY` não se aplica: esta política já
    // é a de transição (inline liberado em script-src).
    return {
      response: [['Content-Security-Policy', buildStaticDocumentContentSecurityPolicy(env)]],
      request: null,
    }
  }
  const policy = buildContentSecurityPolicy({ nonce, env })
  if (isCspReportOnly(env)) {
    reportCspTransitionMode(env, now)
    return {
      response: [
        ['Content-Security-Policy', buildTransitionalEnforcedPolicy(env, nonce)],
        ['Content-Security-Policy-Report-Only', policy],
      ],
      request: policy,
    }
  }
  return { response: [['Content-Security-Policy', policy]], request: policy }
}
