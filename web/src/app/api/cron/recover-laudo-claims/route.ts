import { OPERATIONAL_NO_STORE_HEADERS } from '@/lib/operational-health'
import {
  authorizeCronRequest,
  LAUDO_CLAIM_RECOVERY_BATCH,
  parseLaudoClaimRecoveryRows,
} from '@/lib/cron-auth'
import { privateApiJson } from '@/lib/server-api-response'
import { createServiceClient } from '@/lib/supabase/service'
import { checkIpRateLimit } from '@/lib/ip-rate-limit'
import { recordSecurityEvent } from '@/lib/security-telemetry'
import { safeLogCode } from '@/lib/safe-log-code'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/**
 * ITER-002 (AC3/AC4/AC5): recuperação de claims de laudo por IA.
 *
 * Chama `recover_expired_laudo_claims(p_limit)`, que devolve reservas de
 * claims `processing` com lease vencida e `retryable_error` ociosos e libera
 * laudos `processando` sem claim (PROD-1). Agendada pelo cron da Vercel
 * (`web/vercel.json`), que envia `Authorization: Bearer $CRON_SECRET`.
 *
 * Mesmo padrão de `purge-claim-events`: rate limit por IP, `CRON_SECRET` com
 * pelo menos 32 caracteres, 401 com evento de segurança e cliente de service
 * role criado SÓ depois da validação. Resposta e logs trazem apenas contagens
 * e códigos.
 */
export async function GET(request: Request) {
  const rateLimit = checkIpRateLimit(request, 'cron_recover_laudo_claims', 10, 60_000)
  if (!rateLimit.allowed) {
    return privateApiJson(
      { ok: false, message: 'Too many requests' },
      {
        status: 429,
        headers: {
          ...OPERATIONAL_NO_STORE_HEADERS,
          'Retry-After': String(rateLimit.retryAfterSeconds),
        },
      },
    )
  }

  const cronAuthorization = authorizeCronRequest(
    request.headers.get('authorization'),
    process.env.CRON_SECRET,
  )
  if (!cronAuthorization.ok && cronAuthorization.reason === 'misconfigured') {
    return privateApiJson(
      { ok: false, message: 'CRON_SECRET não configurado.' },
      { status: 503, headers: OPERATIONAL_NO_STORE_HEADERS },
    )
  }
  if (!cronAuthorization.ok) {
    recordSecurityEvent({
      event: 'cron_auth_failed',
      status: 401,
      layer: 'cron',
      scope: 'cron_recover_laudo_claims',
      code: 'CRON_UNAUTHORIZED',
    })
    return privateApiJson(
      { ok: false, message: 'Unauthorized' },
      { status: 401, headers: OPERATIONAL_NO_STORE_HEADERS },
    )
  }

  try {
    const service = createServiceClient()
    const { data, error } = await service.rpc('recover_expired_laudo_claims', {
      p_limit: LAUDO_CLAIM_RECOVERY_BATCH,
    })

    if (error) {
      console.error('[GET /api/cron/recover-laudo-claims]', {
        code: safeLogCode(error.code),
      })
      return privateApiJson(
        { ok: false, message: 'Não foi possível executar a recuperação de claims de laudo.' },
        { status: 503, headers: OPERATIONAL_NO_STORE_HEADERS },
      )
    }

    const counts = parseLaudoClaimRecoveryRows(data)
    if (!counts) {
      console.error('[GET /api/cron/recover-laudo-claims]', { code: 'INVALID_RESPONSE' })
      return privateApiJson(
        { ok: false, message: 'Resposta inesperada da recuperação de claims de laudo.' },
        { status: 503, headers: OPERATIONAL_NO_STORE_HEADERS },
      )
    }

    if (counts.failed > 0) {
      console.warn('[GET /api/cron/recover-laudo-claims] recovery_failed', { failed: counts.failed })
    }

    return privateApiJson(
      {
        ok: true,
        recovered: counts.recovered,
        failed: counts.failed,
        orphansReleased: counts.orphansReleased,
        timestamp: new Date().toISOString(),
      },
      { headers: OPERATIONAL_NO_STORE_HEADERS },
    )
  } catch {
    console.error('[GET /api/cron/recover-laudo-claims] Unexpected failure')
    return privateApiJson(
      { ok: false, message: 'Serviço indisponível para recuperação de claims de laudo.' },
      { status: 503, headers: OPERATIONAL_NO_STORE_HEADERS },
    )
  }
}
