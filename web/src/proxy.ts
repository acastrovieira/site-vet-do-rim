import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { requirePublicEnv } from '@/lib/env'
import {
  isRoleAuthorized,
  matchesRoutePrefix,
  normalizePathname,
  parseAppRole,
  requiredRoles,
  requiresAuthentication,
  roleHome,
  safeInternalRedirectPath,
} from '@/lib/route-authorization'
import { recordSecurityEvent } from '@/lib/security-telemetry'
import {
  EMAIL_CONFIRMATION_PATH,
  emailConfirmationRedirectUrl,
} from '@/lib/auth-email-confirmation'
import {
  classifyCspPath,
  generateCspNonce,
  resolveCspResponseHeaders,
  type CspResponseKind,
} from '@/lib/security-headers'

const AUTH_NO_STORE = 'private, no-store, no-cache, max-age=0, must-revalidate'

function markAuthResponsePrivate(response: NextResponse) {
  response.headers.set('Cache-Control', AUTH_NO_STORE)
  response.headers.set('Pragma', 'no-cache')
  response.headers.set('Expires', '0')
  return response
}

function redirectPreservingSession(
  request: NextRequest,
  sessionResponse: NextResponse,
  pathname: string,
) {
  const url = request.nextUrl.clone()
  url.pathname = pathname
  url.search = ''
  const response = NextResponse.redirect(url)
  sessionResponse.cookies.getAll().forEach((cookie) => response.cookies.set(cookie))
  return markAuthResponsePrivate(response)
}

type CspContext = {
  kind: CspResponseKind
  response: Array<[string, string]>
  request: string | null
  nonce: string
}

function cspEnv() {
  return {
    NODE_ENV: process.env.NODE_ENV,
    VERCEL_ENV: process.env.VERCEL_ENV,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_CAPTCHA_PROVIDER: process.env.NEXT_PUBLIC_CAPTCHA_PROVIDER,
    NEXT_PUBLIC_CAPTCHA_SITE_KEY: process.env.NEXT_PUBLIC_CAPTCHA_SITE_KEY,
    CSP_REPORT_ONLY: process.env.CSP_REPORT_ONLY,
  }
}

/**
 * Cabeçalhos da requisição repassados à renderização: o Next extrai o nonce do
 * `Content-Security-Policy` da requisição e o layout da classe A lê `x-nonce`.
 * Valores enviados pelo cliente nesses nomes são sempre sobrescritos/removidos;
 * na classe B e em /api nada é repassado (página pública segue estática).
 */
function requestHeadersWithNonce(request: NextRequest, csp: CspContext) {
  const requestHeaders = new Headers(request.headers)
  requestHeaders.delete('x-nonce')
  requestHeaders.delete('Content-Security-Policy')
  requestHeaders.delete('Content-Security-Policy-Report-Only')
  if (csp.request) {
    requestHeaders.set('x-nonce', csp.nonce)
    requestHeaders.set('Content-Security-Policy', csp.request)
  }
  return requestHeaders
}

function nextWithNonce(request: NextRequest, csp: CspContext) {
  return NextResponse.next({ request: { headers: requestHeadersWithNonce(request, csp) } })
}

function withSecurityPolicy(response: NextResponse, csp: CspContext) {
  response.headers.delete('Content-Security-Policy')
  response.headers.delete('Content-Security-Policy-Report-Only')
  for (const [name, value] of csp.response) response.headers.set(name, value)
  return response
}

/**
 * Proxy de autenticação — Next.js 16.2+ renomeou middleware para proxy.
 * Arquivo: proxy.ts | Função: proxy (era middleware)
 *
 * Protege rotas do SaaS (/lab, /portal, /admin) exigindo sessão válida.
 * Rotas públicas (/, /blog, /ferramentas, /auth) são sempre acessíveis.
 * Também aplica a CSP híbrida (ITER-003, D12 revista em 2026-12-02): nonce por
 * requisição só na classe A (área logada e /auth); CSP estática sem nonce nas
 * páginas públicas (classe B). Toda resposta que sai daqui leva exatamente
 * uma CSP imposta. Classificação: `classifyCspPath` (security-headers.ts).
 */
export async function proxy(request: NextRequest) {
  const nonce = generateCspNonce()
  const kind: CspResponseKind = classifyCspPath(request.nextUrl.pathname)
  const headers = resolveCspResponseHeaders({ nonce, env: cspEnv(), kind })
  const csp: CspContext = { kind, nonce, ...headers }
  return withSecurityPolicy(await handleProxy(request, csp), csp)
}

async function handleProxy(request: NextRequest, csp: CspContext): Promise<NextResponse> {
  const pathname = request.nextUrl.pathname
  const code = request.nextUrl.searchParams.get('code')
  const tokenHash = request.nextUrl.searchParams.get('token_hash')

  // Links de e-mail (`token_hash`) vão para a página intermediária, que só
  // verifica o token em POST (ITER-003, AC17). Um `code` PKCE que caia fora do
  // callback (Site URL incorreto) segue para o callback, que faz a troca.
  if (tokenHash && pathname !== EMAIL_CONFIRMATION_PATH) {
    return markAuthResponsePrivate(NextResponse.redirect(emailConfirmationRedirectUrl(request.nextUrl), 303))
  }
  if (code && !tokenHash && pathname !== '/auth/callback') {
    const url = request.nextUrl.clone()
    url.pathname = '/auth/callback'
    return markAuthResponsePrivate(NextResponse.redirect(url))
  }

  if (normalizePathname(pathname) === null) {
    recordSecurityEvent({
      event: 'proxy_invalid_path',
      status: 400,
      layer: 'proxy',
      scope: 'proxy_pathname',
      code: 'INVALID_PATH',
    })
    return markAuthResponsePrivate(new NextResponse('Invalid path', { status: 400 }))
  }

  const isProtected = requiresAuthentication(pathname)
  if (!isProtected && matchesRoutePrefix(pathname, '/auth')) {
    return markAuthResponsePrivate(nextWithNonce(request, csp))
  }
  // Rotas públicas e APIs com autenticação própria não pagam uma chamada remota
  // a Auth. Liveness/readiness também permanecem independentes da sessão.
  if (!isProtected) return nextWithNonce(request, csp)

  let supabaseResponse = nextWithNonce(request, csp)

  const supabase = createServerClient(
    requirePublicEnv('NEXT_PUBLIC_SUPABASE_URL'),
    requirePublicEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY'),
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )
          supabaseResponse = nextWithNonce(request, csp)
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
          Object.entries(headers).forEach(([name, value]) =>
            supabaseResponse.headers.set(name, value)
          )
        },
      },
    }
  )

  // IMPORTANTE: Não escreva lógica aqui entre createServerClient e getUser.
  // getUser() é necessário para atualizar o token de sessão automaticamente.
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    const url = request.nextUrl.clone()
    const safeRedirectTarget = safeInternalRedirectPath(pathname) || '/lab'
    url.pathname = '/auth/login'
    url.search = ''
    url.searchParams.set('redirectTo', safeRedirectTarget)
    const response = NextResponse.redirect(url)
    supabaseResponse.cookies.getAll().forEach((cookie) => response.cookies.set(cookie))
    return markAuthResponsePrivate(response)
  }

  const roles = requiredRoles(pathname)
  if (roles) {
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle()

    const role = parseAppRole(profile?.role)
    if (profileError || !role) {
      return redirectPreservingSession(request, supabaseResponse, '/auth/login')
    }

    if (!isRoleAuthorized(pathname, role)) {
      return redirectPreservingSession(request, supabaseResponse, roleHome(role))
    }
  }

  return markAuthResponsePrivate(supabaseResponse)
}

// Gerado de PROXY_EXCLUDED_STATIC_PATHS (security-headers.ts) e conferido por
// iter003-csp-headers.test.ts (ADV-03): exclui só `prefixo/<algo>` e o nome
// exato (fim ancorado, sem diferenciar maiúsculas), complemento exato das
// regras de CSP estática do next.config.ts. Precisa ser literal (Next).
export const config = {
  matcher: [
    '/((?!_[nN][eE][xX][tT]/[sS][tT][aA][tT][iI][cC]/[^/]|[vV][eE][nN][dD][oO][rR]/[^/]|[iI][mM][aA][gG][eE][sS]/[^/]|[lL][oO][gG][oO]/[^/]|_[nN][eE][xX][tT]/[iI][mM][aA][gG][eE]/?$|[fF][aA][vV][iI][cC][oO][nN]\\.[iI][cC][oO]/?$|[rR][oO][bB][oO][tT][sS]\\.[tT][xX][tT]/?$|[sS][iI][tT][eE][mM][aA][pP]\\.[xX][mM][lL]/?$|[aA][pP][pP][lL][eE]-[tT][oO][uU][cC][hH]-[iI][cC][oO][nN]\\.[pP][nN][gG]/?$|[fF][aA][vV][iI][cC][oO][nN]\\.[pP][nN][gG]/?$|[iI][cC][oO][nN]-192\\.[pP][nN][gG]/?$|[iI][cC][oO][nN]-512\\.[pP][nN][gG]/?$).*)',
  ],
}
