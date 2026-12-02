import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import {
  ANONYMOUS_RATE_LIMIT_SCOPES,
  checkAuthRouteRateLimit,
} from '@/lib/distributed-ip-rate-limit'
import { createServiceClient } from '@/lib/supabase/service'
import {
  AUTH_REDIRECT_HEADERS,
  authRedirect,
  authTemporarilyUnavailableResponse,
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
    // ITER-003 (AC20, D10): memória por instância + contador distribuído sem
    // sessão (service role restrito a consume_anonymous_rate_limit; chave =
    // HMAC do IP). Contador indisponível ou pepper ausente → 503.
    checkRateLimit: async (): Promise<RateLimitDecision> =>
      checkAuthRouteRateLimit(
        request,
        ANONYMOUS_RATE_LIMIT_SCOPES.authConfirm,
        { limit: AUTH_CONFIRM_LIMIT, windowMs: AUTH_CONFIRM_WINDOW_MS },
        { createClient: createServiceClient },
      ),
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
      // Falha fechada (contador/pepper indisponível): página em português com
      // Retry-After (AC20, condição do dono de 2026-12-02).
      if (outcome.status === 503) return authTemporarilyUnavailableResponse()
      return new NextResponse(
        outcome.status === 429 ? 'Too many requests' : 'Request rejected',
        {
          status: outcome.status,
          headers: {
            ...AUTH_REDIRECT_HEADERS,
            ...(outcome.status === 429 ? { 'Retry-After': String(outcome.retryAfterSeconds) } : {}),
          },
        },
      )
  }
}
