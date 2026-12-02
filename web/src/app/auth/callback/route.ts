import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import {
  ANONYMOUS_RATE_LIMIT_SCOPES,
  checkAuthRouteRateLimit,
} from '@/lib/distributed-ip-rate-limit'
import { createServiceClient } from '@/lib/supabase/service'
import { safeInternalRedirectPath } from '@/lib/route-authorization'
import { isVerifiedRecoveryExchange } from '@/lib/auth-recovery'
import {
  AUTH_REDIRECT_HEADERS,
  authRedirect,
  authTemporarilyUnavailableResponse,
  resolveSessionRedirect,
} from '@/lib/auth-callback'
import { emailConfirmationRedirectUrl } from '@/lib/auth-email-confirmation'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/**
 * Callback OAuth/PKCE do Supabase Auth.
 *
 * Links de e-mail com `token_hash` NÃO são verificados aqui (ITER-003, AC17):
 * um GET (scanner, pré-visualização) consumiria o token. Eles seguem para a
 * página intermediária `/auth/confirmar`, que só verifica em POST. Isso também
 * mantém funcionando os links antigos já enviados para `/auth/callback` (AC18).
 * O fluxo PKCE por `code` (mesmo navegador) permanece como estava.
 */
export async function GET(request: Request) {
  // ITER-003 (AC20, D10): memória por instância + contador distribuído sem
  // sessão (service role restrito a consume_anonymous_rate_limit; chave =
  // HMAC do IP). Contador indisponível ou pepper ausente → 503 (falha fechada)
  // com página de indisponibilidade temporária em português.
  const rateLimit = await checkAuthRouteRateLimit(
    request,
    ANONYMOUS_RATE_LIMIT_SCOPES.authCallback,
    { limit: 20, windowMs: 60_000 },
    { createClient: createServiceClient },
  )
  if (!rateLimit.allowed && rateLimit.unavailable) {
    return authTemporarilyUnavailableResponse()
  }
  if (!rateLimit.allowed) {
    return new NextResponse('Too many requests', {
      status: 429,
      headers: {
        ...AUTH_REDIRECT_HEADERS,
        'Retry-After': String(rateLimit.retryAfterSeconds),
      },
    })
  }

  const requestUrl = new URL(request.url)
  const { searchParams } = requestUrl
  const code = searchParams.get('code')
  const tokenHash = searchParams.get('token_hash')
  const type = searchParams.get('type')
  const explicitNext = safeInternalRedirectPath(searchParams.get('next'))

  if (tokenHash) {
    return NextResponse.redirect(emailConfirmationRedirectUrl(requestUrl), {
      status: 303,
      headers: AUTH_REDIRECT_HEADERS,
    })
  }

  if (code) {
    const supabase = await createClient()
    const { data, error } = await supabase.auth.exchangeCodeForSession(code)

    if (!error) {
      const exchangeRedirectType = 'redirectType' in data
        ? data.redirectType
        : null
      if (isVerifiedRecoveryExchange(exchangeRedirectType)) {
        return authRedirect(request, '/auth/redefinir-senha', true)
      }

      return resolveSessionRedirect(request, supabase, explicitNext)
    }

    if (type === 'recovery' || explicitNext === '/auth/redefinir-senha') {
      return authRedirect(request, '/auth/recuperar-senha?error=link_expirado')
    }
  }

  return authRedirect(request, '/auth/login?error=callback')
}
