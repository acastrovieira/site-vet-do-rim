import { NextResponse } from 'next/server'
import type { createClient } from '@/lib/supabase/server'
import {
  isRoleAuthorizedForRedirect,
  parseAppRole,
  roleHome,
} from '@/lib/route-authorization'
import {
  RECOVERY_COOKIE_NAME,
  RECOVERY_COOKIE_VALUE,
  recoveryCookieOptions,
} from '@/lib/auth-recovery'

/**
 * Respostas compartilhadas pelo callback de Auth (`/auth/callback`, PKCE) e
 * pela verificação do link de e-mail (`/auth/confirmar/verificar`, POST).
 * Nenhuma delas registra token, e-mail ou erro do provedor.
 */

export const AUTH_REDIRECT_HEADERS = {
  'Cache-Control': 'private, no-store, no-cache, max-age=0, must-revalidate',
  Expires: '0',
  Pragma: 'no-cache',
  'Referrer-Policy': 'no-referrer',
} as const

/**
 * Redireciona e grava (ou expira) o marcador de recuperação. Em resposta a um
 * POST, o status 303 faz o navegador seguir com GET.
 */
export function authRedirect(
  request: Request,
  path: string,
  recoveryVerified = false,
  status: 303 | 307 = 307,
) {
  const response = NextResponse.redirect(new URL(path, request.url), {
    status,
    headers: AUTH_REDIRECT_HEADERS,
  })
  if (recoveryVerified) {
    response.cookies.set(
      RECOVERY_COOKIE_NAME,
      RECOVERY_COOKIE_VALUE,
      recoveryCookieOptions(process.env.NODE_ENV === 'production'),
    )
  } else {
    response.cookies.set(RECOVERY_COOKIE_NAME, '', {
      ...recoveryCookieOptions(process.env.NODE_ENV === 'production'),
      maxAge: 0,
    })
  }
  return response
}

/**
 * Revalida sessão e papel no servidor e resolve o destino pós-autenticação.
 * `allowConfirmedWithoutSession` cobre a primeira confirmação de troca de
 * e-mail (double confirm), em que ainda não há sessão ativa.
 */
export async function resolveSessionRedirect(
  request: Request,
  supabase: Awaited<ReturnType<typeof createClient>>,
  explicitNext: string | null,
  allowConfirmedWithoutSession = false,
  status: 303 | 307 = 307,
) {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError || !user) {
    return allowConfirmedWithoutSession
      ? authRedirect(request, '/auth/login?notice=email_confirmado', false, status)
      : authRedirect(request, '/auth/login?error=callback', false, status)
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle()
  const role = parseAppRole(profile?.role)

  if (profileError || !role) {
    return authRedirect(request, '/auth/login?error=profile', false, status)
  }

  const destination = explicitNext && isRoleAuthorizedForRedirect(explicitNext, role)
    ? explicitNext
    : roleHome(role)
  return authRedirect(request, destination, false, status)
}

/** Segundos sugeridos ao navegador/cliente antes de tentar de novo (AC20). */
export const AUTH_UNAVAILABLE_RETRY_AFTER_SECONDS = 120

const AUTH_UNAVAILABLE_HTML = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Acesso temporariamente indisponível | Vet do Rim</title>
</head>
<body>
<main>
<h1>Acesso temporariamente indisponível</h1>
<p>Não conseguimos concluir o seu acesso agora. Isso é temporário e não foi causado por você.</p>
<p>Por favor, tente novamente em alguns minutos. Se você chegou aqui por um link de e-mail, pode abrir o mesmo link de novo depois.</p>
<p><a href="/auth/login">Voltar para a página de entrada</a></p>
</main>
</body>
</html>
`

/**
 * Falha fechada do rate limit distribuído (ITER-003, AC20; condição do dono de
 * 2026-12-02): contador indisponível ou `RATE_LIMIT_IP_PEPPER` ausente. A
 * resposta mantém o status 503 (monitoramento e clientes veem a falha) e o
 * navegador exibe o corpo HTML, em português, sem detalhe interno, sem script e
 * sem estilo inline (passa em qualquer CSP). O alerta da equipe vem do evento
 * crítico `distributed_rate_limit_unavailable`, emitido pelo contador.
 */
export function authTemporarilyUnavailableResponse() {
  return new NextResponse(AUTH_UNAVAILABLE_HTML, {
    status: 503,
    headers: {
      ...AUTH_REDIRECT_HEADERS,
      'Content-Type': 'text/html; charset=utf-8',
      'Retry-After': String(AUTH_UNAVAILABLE_RETRY_AFTER_SECONDS),
    },
  })
}
