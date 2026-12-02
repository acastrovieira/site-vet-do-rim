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
