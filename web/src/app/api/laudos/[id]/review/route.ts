import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'
import {
  ApiCsrfError,
  ApiPayloadTooLargeError,
  ApiUnsupportedMediaTypeError,
  ApiValidationError,
  assertSameOriginMutation,
  readJsonObject,
  safeErrorSummary,
} from '@/lib/api-validation'
import { authorizeClinicAccess } from '@/lib/server-authorization'
import { authorizationFailureJson, privateApiJson } from '@/lib/server-api-response'
import { isUuid } from '@/lib/identifiers'
import {
  applyAiReview,
  mapConfirmReviewError,
  parseAiReviewPayload,
} from '@/lib/lab/ai-review'
import type { Json } from '@/types/database'
import { CLINICAL_RATE_LIMIT_SCOPES, consumeClinicalRateLimit } from '@/lib/server-rate-limit'
import { recordSecurityEvent } from '@/lib/security-telemetry'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

interface Params {
  params: Promise<{ id: string }>
}

function validationError(message: string, status = 400) {
  return privateApiJson({ ok: false, error: message, code: 'VALIDATION' }, { status })
}

/**
 * ITER-002 (AC10/AC11): confirmação humana do resultado lido pela IA.
 *
 * `aguardando_revisao` -> `concluido` pela RPC `confirm_laudo_ia_review`, que
 * é service_role-only e revalida clínica ativa + membership (D5). Antes dela,
 * esta rota prova sessão, papel, clínica ativa, CSRF, limite de taxa e acesso
 * ao laudo pela própria RLS do usuário. O resultado revisado é montado a
 * partir do `resultado_ia` GRAVADO (nunca de um objeto inteiro vindo do
 * cliente): o cliente envia só valores confirmados, unidades e datas.
 * Repetir a confirmação devolve `already_confirmed` sem efeito.
 */
export async function POST(request: Request, { params }: Params) {
  try {
    const { id } = await params
    if (!isUuid(id)) return validationError('Laudo invalido')

    const supabase = await createClient()
    const authorization = await authorizeClinicAccess(supabase, ['vet', 'admin'])
    if (!authorization.ok) return authorizationFailureJson(authorization)

    assertSameOriginMutation(request)

    // Mesmo escopo distribuído da gravação de resultados revisados no
    // dispositivo (a allowlist de escopos é fechada no banco).
    const rateLimit = await consumeClinicalRateLimit(supabase, CLINICAL_RATE_LIMIT_SCOPES.localExtraction)
    if (rateLimit.state === 'limited') {
      return privateApiJson(
        { ok: false, error: 'Muitas confirmações em sequência. Aguarde e tente novamente.', code: 'RATE_LIMITED' },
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

    const body = await readJsonObject(request, 16 * 1024)
    const payload = parseAiReviewPayload(body)

    const { data: laudo, error: laudoError } = await supabase
      .from('laudos_pdf')
      .select('id, clinic_id, vet_id, created_by, status, resultado_ia')
      .eq('id', id)
      .eq('clinic_id', authorization.clinicId)
      .maybeSingle()

    if (laudoError) {
      console.error('[POST /api/laudos/:id/review] laudo lookup failed', { code: laudoError.code })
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
        scope: '/api/laudos/:id/review',
        code: 'FORBIDDEN',
      })
      return privateApiJson({ ok: false, error: 'Acesso negado', code: 'FORBIDDEN' }, { status: 403 })
    }
    // `concluido` segue para a RPC: se já foi revisado, ela responde
    // `already_confirmed` (idempotência); se é legado sem revisão (D7), recusa.
    if (laudo.status !== 'aguardando_revisao' && laudo.status !== 'concluido') {
      return privateApiJson(
        { ok: false, error: 'Este laudo nao esta aguardando revisao', code: 'STATE_CONFLICT' },
        { status: 409 },
      )
    }

    const reviewedResult = applyAiReview(laudo.resultado_ia, payload)

    const service = createServiceClient()
    const { data: rows, error: rpcError } = await service.rpc('confirm_laudo_ia_review', {
      p_clinic_id: authorization.clinicId,
      p_actor_user_id: authorization.userId,
      p_laudo_id: id,
      p_reviewed_result: reviewedResult as unknown as Json,
      p_units: payload.units as unknown as Json,
    })

    const outcome = rows?.[0]
    if (rpcError || !outcome) {
      console.error('[POST /api/laudos/:id/review] RPC failed', { code: rpcError?.code ?? 'UNKNOWN' })
      const mapped = mapConfirmReviewError(rpcError?.message, rpcError?.details)
      if (mapped.code === 'NOT_FOUND') {
        recordSecurityEvent({
          event: 'rls_denied',
          status: 404,
          layer: 'api',
          scope: '/api/laudos/:id/review',
          code: 'NOT_FOUND',
        })
      }
      return privateApiJson({ ok: false, error: mapped.error, code: mapped.code }, { status: mapped.status })
    }

    return privateApiJson({
      ok: true,
      id: outcome.laudo_id,
      disposition: outcome.disposition,
      data: outcome.disposition === 'confirmed'
        ? { ...reviewedResult, unidades: payload.units }
        : null,
    })
  } catch (error) {
    if (error instanceof ApiCsrfError) {
      return privateApiJson({ ok: false, error: error.message, code: 'CSRF_REJECTED' }, { status: 403 })
    }
    if (error instanceof ApiPayloadTooLargeError) {
      return privateApiJson({ ok: false, error: error.message, code: 'PAYLOAD_TOO_LARGE' }, { status: 413 })
    }
    if (error instanceof ApiUnsupportedMediaTypeError) {
      return privateApiJson({ ok: false, error: error.message, code: 'UNSUPPORTED_MEDIA_TYPE' }, { status: 415 })
    }
    if (error instanceof ApiValidationError) return validationError(error.message)
    console.error('[POST /api/laudos/:id/review] unexpected', safeErrorSummary(error))
    return privateApiJson({ ok: false, error: 'Erro interno inesperado', code: 'INTERNAL' }, { status: 500 })
  }
}
