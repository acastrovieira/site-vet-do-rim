import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { checkIpRateLimit } from '@/lib/ip-rate-limit'
import {
  AUTH_REDIRECT_HEADERS,
  authRedirect,
  resolveSessionRedirect,
} from '@/lib/auth-callback'
import {
  decideEmailConfirmation,
  type RateLimitDecision,
} from '@/lib/auth-email-confirmation'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const AUTH_CONFIRM_LIMIT = 10
const AUTH_CONFIRM_WINDOW_MS = 60_000

/**
 * Verificação do link de e-mail (ITER-003, AC17). Só POST: a página
 * `/auth/confirmar` (GET) apenas renderiza o formulário. Mesma origem estrita,
 * rate limit, `next` re-saneado e marcador de recuperação preservado.
 */
export async function POST(request: Request) {
  let supabasePromise: ReturnType<typeof createClient> | null = null
  const supabase = () => (supabasePromise ??= createClient())

  const outcome = await decideEmailConfirmation(request, {
    // TODO(ITER-003 AC20): bloco 2c troca este limite em memória por instância
    // pelo contador distribuído sem sessão (D10, escopo `auth_confirm`, falha
    // fechada 503). O contrato desta dependência não muda.
    checkRateLimit: async (): Promise<RateLimitDecision> =>
      checkIpRateLimit(request, 'auth_confirm', AUTH_CONFIRM_LIMIT, AUTH_CONFIRM_WINDOW_MS),
    verifyOtp: async ({ token_hash, type }) => {
      const client = await supabase()
      const { error } = await client.auth.verifyOtp({ token_hash, type })
      return { error }
    },
  })

  switch (outcome.kind) {
    case 'redirect':
      return authRedirect(request, outcome.path, outcome.recovery, 303)
    case 'session':
      return resolveSessionRedirect(
        request,
        await supabase(),
        outcome.explicitNext,
        outcome.allowConfirmedWithoutSession,
        303,
      )
    case 'error':
      return new NextResponse(outcome.status === 429 ? 'Too many requests' : 'Request rejected', {
        status: outcome.status,
        headers: {
          ...AUTH_REDIRECT_HEADERS,
          ...(outcome.status === 429 ? { 'Retry-After': String(outcome.retryAfterSeconds) } : {}),
        },
      })
  }
}
