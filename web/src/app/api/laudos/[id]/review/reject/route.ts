import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'
import {
  ApiCsrfError,
  assertSameOriginMutation,
  safeErrorSummary,
} from '@/lib/api-validation'
import { authorizeClinicAccess } from '@/lib/server-authorization'
import { authorizationFailureJson, privateApiJson } from '@/lib/server-api-response'
import { isUuid } from '@/lib/identifiers'
import { mapRejectReviewError } from '@/lib/lab/ai-review'
import { CLINICAL_RATE_LIMIT_SCOPES, consumeClinicalRateLimit } from '@/lib/server-rate-limit'
import { recordSecurityEvent } from '@/lib/security-telemetry'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

interface Params {
  params: Promise<{ id: string }>
}

/**
 * ITER-002 (A1 da revisão db-sage): o veterinário descarta a leitura da IA.
 * `aguardando_revisao` -> `erro` (`review_rejected`) pela RPC
 * `reject_laudo_ia_review` (service_role-only, revalida clínica e autoria).
 * A leitura fica guardada em `resultado_ia_original`; nada entra na evolução.
 * Sem corpo: a única entrada é o id do laudo na URL. Idempotente.
 */
export async function POST(request: Request, { params }: Params) {
  try {
    const { id } = await params
    if (!isUuid(id)) {
      return privateApiJson({ ok: false, error: 'Laudo invalido', code: 'VALIDATION' }, { status: 400 })
    }

    const supabase = await createClient()
    const authorization = await authorizeClinicAccess(supabase, ['vet', 'admin'])
    if (!authorization.ok) return authorizationFailureJson(authorization)

    assertSameOriginMutation(request)

    const rateLimit = await consumeClinicalRateLimit(supabase, CLINICAL_RATE_LIMIT_SCOPES.localExtraction)
    if (rateLimit.state === 'limited') {
      return privateApiJson(
        { ok: false, error: 'Muitas operações em sequência. Aguarde e tente novamente.', code: 'RATE_LIMITED' },
        { status: 429, headers: { 'Retry-After': String(rateLimit.retryAfterSeconds) } },
      )
    }
    if (rateLimit.state === 'unavailable') {
      return privateApiJson(
        { ok: false, error: 'Não foi possível validar o limite da operação.', code: 'RATE_LIMIT_UNAVAILABLE' },
        { status: 503 },
      )
    }
    if (
      !authorization.clinicId
      || !authorization.membershipRole
      || !['vet', 'clinic_admin'].includes(authorization.membershipRole)
    ) {
      return privateApiJson(
        { ok: false, error: 'Clinica ativa nao confirmada', code: 'CLINIC_REQUIRED' },
        { status: 403 },
      )
    }

    const { data: laudo, error: laudoError } = await supabase
      .from('laudos_pdf')
      .select('id, vet_id, created_by, status')
      .eq('id', id)
      .eq('clinic_id', authorization.clinicId)
      .maybeSingle()

    if (laudoError) {
      console.error('[POST /api/laudos/:id/review/reject] laudo lookup failed', { code: laudoError.code })
      return privateApiJson({ ok: false, error: 'Nao foi possivel verificar o laudo', code: 'LOOKUP_FAILED' }, { status: 503 })
    }
    if (!laudo) {
      return privateApiJson({ ok: false, error: 'Laudo nao encontrado', code: 'NOT_FOUND' }, { status: 404 })
    }
    if (
      authorization.membershipRole !== 'clinic_admin'
      && laudo.vet_id !== authorization.userId
      && laudo.created_by !== authorization.userId
    ) {
      recordSecurityEvent({
        event: 'authorization_forbidden',
        status: 403,
        layer: 'api',
        scope: '/api/laudos/:id/review/reject',
        code: 'FORBIDDEN',
      })
      return privateApiJson({ ok: false, error: 'Acesso negado', code: 'FORBIDDEN' }, { status: 403 })
    }

    const service = createServiceClient()
    const { data: rows, error: rpcError } = await service.rpc('reject_laudo_ia_review', {
      p_clinic_id: authorization.clinicId,
      p_actor_user_id: authorization.userId,
      p_laudo_id: id,
    })

    const outcome = rows?.[0]
    if (rpcError || !outcome) {
      console.error('[POST /api/laudos/:id/review/reject] RPC failed', { code: rpcError?.code ?? 'UNKNOWN' })
      const mapped = mapRejectReviewError(rpcError?.message)
      return privateApiJson({ ok: false, error: mapped.error, code: mapped.code }, { status: mapped.status })
    }

    return privateApiJson({ ok: true, id: outcome.laudo_id, disposition: outcome.disposition })
  } catch (error) {
    if (error instanceof ApiCsrfError) {
      return privateApiJson({ ok: false, error: error.message, code: 'CSRF_REJECTED' }, { status: 403 })
    }
    console.error('[POST /api/laudos/:id/review/reject] unexpected', safeErrorSummary(error))
    return privateApiJson({ ok: false, error: 'Erro interno inesperado', code: 'INTERNAL' }, { status: 500 })
  }
}
