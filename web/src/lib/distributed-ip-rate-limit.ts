import { createHmac } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '../types/database.ts'
import { resolveRateLimitClientKey, type ClientIpEnv } from './client-ip.ts'
import { checkIpRateLimit } from './ip-rate-limit.ts'
import { recordSecurityEvent } from './security-telemetry.ts'
import type { DistributedRateLimitResult } from './server-rate-limit.ts'

/**
 * Rate limit distribuído para tráfego SEM sessão (ITER-003, AC20, D10).
 *
 * - Chave = HMAC-SHA256(`RATE_LIMIT_IP_PEPPER`, `escopo:IP`) em hex minúsculo
 *   (64). O IP bruto nunca sai do processo, nunca vai ao banco nem ao log.
 * - Contador em Postgres (`public.consume_anonymous_rate_limit`, EXECUTE só
 *   `service_role`). Única exceção registrada à invariante 3 ("service role
 *   só depois de autorizar"): o cliente criado aqui só chama esse RPC, que só
 *   toca a tabela do contador. O cliente é injetado pelo chamador.
 * - Falha FECHADA: pepper ausente/curto, erro do RPC, 0 linhas, linha
 *   malformada ou exceção → `unavailable` (as rotas respondem 503) com o
 *   evento allowlisted `distributed_rate_limit_unavailable`, sem PII.
 */

export const ANONYMOUS_RATE_LIMIT_SCOPES = {
  authCallback: 'auth_callback',
  authConfirm: 'auth_confirm',
} as const

export type AnonymousRateLimitScope =
  (typeof ANONYMOUS_RATE_LIMIT_SCOPES)[keyof typeof ANONYMOUS_RATE_LIMIT_SCOPES]

/** Pepper mínimo (gerar com `openssl rand -hex 32`, 64 caracteres). */
export const MIN_RATE_LIMIT_PEPPER_LENGTH = 32

export type AnonymousRateLimitEnv = ClientIpEnv & { RATE_LIMIT_IP_PEPPER?: string }

export type AnonymousRateLimitDeps = {
  /** Fábrica do cliente service role (ex.: `createServiceClient`). */
  createClient: () => SupabaseClient<Database>
  env?: AnonymousRateLimitEnv
}

export function anonymousRateLimitKey(
  pepper: string,
  scope: AnonymousRateLimitScope,
  clientIp: string,
): string {
  return createHmac('sha256', pepper).update(`${scope}:${clientIp}`).digest('hex')
}

function unavailable(scope: AnonymousRateLimitScope, code: string): DistributedRateLimitResult {
  recordSecurityEvent({
    event: 'distributed_rate_limit_unavailable',
    status: 503,
    layer: 'rate_limit_db',
    scope,
    code,
  })
  return { state: 'unavailable' }
}

export async function consumeAnonymousRateLimit(
  request: Request,
  scope: AnonymousRateLimitScope,
  deps: AnonymousRateLimitDeps,
): Promise<DistributedRateLimitResult> {
  const env = deps.env ?? (process.env as AnonymousRateLimitEnv)
  const pepper = env.RATE_LIMIT_IP_PEPPER?.trim() ?? ''
  if (pepper.length < MIN_RATE_LIMIT_PEPPER_LENGTH) {
    return unavailable(scope, 'RATE_LIMIT_PEPPER_MISSING')
  }

  // IPv6 pelo prefixo /64 e IPv4 mapeado → IPv4, antes do HMAC (ADV-04).
  const keyHash = anonymousRateLimitKey(pepper, scope, resolveRateLimitClientKey(request, scope, env))

  let row: { allowed?: unknown; retry_after_seconds?: unknown } | undefined
  try {
    const client = deps.createClient()
    const { data, error } = await client.rpc('consume_anonymous_rate_limit', {
      p_scope: scope,
      p_key_hash: keyHash,
    })
    if (error) return unavailable(scope, 'RATE_LIMIT_UNAVAILABLE')
    row = Array.isArray(data) ? data[0] : undefined
  } catch {
    return unavailable(scope, 'RATE_LIMIT_UNAVAILABLE')
  }

  if (!row || typeof row.allowed !== 'boolean') {
    return unavailable(scope, 'RATE_LIMIT_UNAVAILABLE')
  }
  if (row.allowed) return { state: 'allowed' }

  const retryAfterSeconds = typeof row.retry_after_seconds === 'number'
    && Number.isFinite(row.retry_after_seconds)
    ? Math.max(1, Math.ceil(row.retry_after_seconds))
    : 60
  recordSecurityEvent({
    event: 'rate_limit_exceeded',
    status: 429,
    layer: 'rate_limit_db',
    scope,
    code: 'IP_RATE_LIMITED',
    retryAfterSeconds,
  })
  return { state: 'limited', retryAfterSeconds }
}

export type AuthRouteRateLimitDecision =
  | { allowed: true }
  | { allowed: false; retryAfterSeconds: number; unavailable?: never }
  | { allowed: false; unavailable: true; retryAfterSeconds?: never }

/**
 * Rotas de autenticação: limite em memória por instância como primeira camada
 * (barato, sem rede) e, se passar, o contador distribuído com falha fechada.
 */
export async function checkAuthRouteRateLimit(
  request: Request,
  scope: AnonymousRateLimitScope,
  memory: { limit: number; windowMs: number },
  deps: AnonymousRateLimitDeps,
): Promise<AuthRouteRateLimitDecision> {
  const local = checkIpRateLimit(request, scope, memory.limit, memory.windowMs, deps.env)
  if (!local.allowed) return { allowed: false, retryAfterSeconds: local.retryAfterSeconds }

  const distributed = await consumeAnonymousRateLimit(request, scope, deps)
  if (distributed.state === 'allowed') return { allowed: true }
  if (distributed.state === 'limited') {
    return { allowed: false, retryAfterSeconds: distributed.retryAfterSeconds }
  }
  return { allowed: false, unavailable: true }
}
