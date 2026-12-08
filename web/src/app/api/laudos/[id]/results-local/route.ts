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
import { authorizeClinicalRoute } from '@/lib/server-authorization'
import { authorizationFailureJson, privateApiJson } from '@/lib/server-api-response'
import { isUuid } from '@/lib/identifiers'
import {
  buildReviewedLocalResult,
  idadeParaLaudo,
  parseReviewedLocalExtractionPayload,
} from '@/lib/lab/local-extraction/reviewed-result'
import { toRpcJson } from '@/lib/json'
import { mapLabSubmissionError, takeIdempotencyKey } from '@/lib/lab/lab-submission'
import { CLINICAL_RATE_LIMIT_SCOPES, consumeClinicalRateLimit } from '@/lib/server-rate-limit'
import { recordSecurityEvent } from '@/lib/security-telemetry'
import { safeLogCode } from '@/lib/safe-log-code'

interface Params {
  params: Promise<{ id: string }>
}

function validationError(message: string, status = 400) {
  return privateApiJson({ ok: false, error: message, code: 'VALIDATION' }, { status })
}

/**
 * Persiste somente valores extraídos no dispositivo e explicitamente
 * conferidos pelo usuário. Não chama IA, não consome cota e não gera
 * interpretação clínica. O service role é usado apenas na RPC final
 * `save_local_laudo_result` (ITER-002, AC12: uma transação, idempotente pela
 * chave enviada pelo cliente), após prova de sessão, papel, membership, pet,
 * path canônico e objeto.
 */
export async function POST(request: Request, { params }: Params) {
  try {
    const { id } = await params
    if (!isUuid(id)) return validationError('Laudo inválido')

    const supabase = await createClient()
    const authorization = await authorizeClinicalRoute(supabase, { mutation: true })
    if (!authorization.ok) return authorizationFailureJson(authorization)

    assertSameOriginMutation(request)

    const rateLimit = await consumeClinicalRateLimit(supabase, CLINICAL_RATE_LIMIT_SCOPES.localExtraction)
    if (rateLimit.state === 'limited') {
      return privateApiJson(
        { ok: false, error: 'Muitas extrações em sequência. Aguarde e tente novamente.', code: 'RATE_LIMITED' },
        { status: 429, headers: { 'Retry-After': String(rateLimit.retryAfterSeconds) } },
      )
    }
    if (rateLimit.state === 'unavailable') {
      return privateApiJson(
        { ok: false, error: 'Não foi possível validar o limite de extração.', code: 'RATE_LIMIT_UNAVAILABLE' },
        { status: 503 },
      )
    }

    const body = await readJsonObject(request, 48 * 1024)
    const { idempotencyKey, rest } = takeIdempotencyKey(body)
    const payload = parseReviewedLocalExtractionPayload(rest)

    const { data: laudo, error: laudoError } = await supabase
      .from('laudos_pdf')
      .select('id, pet_id, vet_id, clinic_id, storage_path, status')
      .eq('id', id)
      .maybeSingle()

    if (laudoError) {
      console.error('[POST /api/laudos/:id/results-local] laudo lookup failed', { code: safeLogCode(laudoError.code) })
      return privateApiJson({ ok: false, error: 'Não foi possível verificar o laudo', code: 'LOOKUP_FAILED' }, { status: 503 })
    }
    if (!laudo || laudo.clinic_id !== authorization.clinicId) {
      return privateApiJson({ ok: false, error: 'Laudo não encontrado', code: 'NOT_FOUND' }, { status: 404 })
    }
    if (authorization.membershipRole !== 'clinic_admin' && laudo.vet_id !== authorization.userId) {
      return privateApiJson({ ok: false, error: 'Acesso negado', code: 'FORBIDDEN' }, { status: 403 })
    }
    // `concluido` segue até a RPC: reenvio com a mesma chave devolve
    // `already_applied` (duplo clique/nova tentativa); chave nova é recusada.
    if (laudo.status !== 'pendente' && laudo.status !== 'concluido') {
      return privateApiJson(
        { ok: false, error: 'Este laudo não está mais pendente', code: 'STATE_CONFLICT' },
        { status: 409 },
      )
    }

    const expectedPath = `clinics/${authorization.clinicId}/laudos/${id}/original.pdf`
    if (laudo.storage_path !== expectedPath) {
      recordSecurityEvent({
        event: 'extraction_storage_mismatch',
        status: 409,
        layer: 'api',
        scope: '/api/laudos/:id/results-local',
        code: 'PATH_MISMATCH',
      })
      return privateApiJson({ ok: false, error: 'Caminho do laudo inválido', code: 'PATH_MISMATCH' }, { status: 409 })
    }

    const { data: pet, error: petError } = await supabase
      .from('pets')
      .select('id, tutor_id, nome, especie, raca, idade_anos, idade_meses, peso_atual, clinic_id')
      .eq('id', laudo.pet_id)
      .eq('clinic_id', authorization.clinicId)
      .maybeSingle()
    // REL-FIX-011 (REL-002): falha da consulta é 503 antes de qualquer escrita;
    // pet ausente ou escondido pela RLS segue no mesmo 404 de sempre.
    if (petError) {
      console.error('[POST /api/laudos/:id/results-local] pet lookup failed', { code: safeLogCode(petError.code) })
      return privateApiJson(
        { ok: false, error: 'Não foi possível consultar o cadastro do paciente. Nada foi salvo nesta tentativa: tente salvar de novo.', code: 'LOOKUP_FAILED' },
        { status: 503 },
      )
    }
    if (!pet) {
      return privateApiJson({ ok: false, error: 'Paciente não encontrado', code: 'PET_NOT_FOUND' }, { status: 404 })
    }

    const { data: tutor, error: tutorError } = await supabase
      .from('tutores')
      .select('nome')
      .eq('id', pet.tutor_id)
      .eq('clinic_id', authorization.clinicId)
      .maybeSingle()

    // LAB-FIX-003 (REQ-002): sem o tutor o resultado seria gravado com
    // `tutor: ''` para sempre; falha fechado antes de qualquer escrita.
    if (tutorError) {
      console.error('[POST /api/laudos/:id/results-local] tutor lookup failed', { code: safeLogCode(tutorError.code) })
      return privateApiJson(
        { ok: false, error: 'Não foi possível consultar o cadastro do tutor. Nada foi salvo nesta tentativa: tente salvar de novo.', code: 'LOOKUP_FAILED' },
        { status: 503 },
      )
    }

    const service = createServiceClient()
    const folder = `clinics/${authorization.clinicId}/laudos/${id}`
    const { data: objects, error: storageError } = await service.storage
      .from('laudos')
      .list(folder, { limit: 2, search: 'original.pdf' })
    // REL-FIX-018 (B-39): falha da consulta ao storage é 503 antes de qualquer
    // escrita, com log só do código; objeto ausente segue no 409 de sempre.
    if (storageError) {
      console.error('[POST /api/laudos/:id/results-local] storage check failed', { code: safeLogCode(storageError.statusCode) })
      return privateApiJson(
        { ok: false, error: 'Não foi possível conferir o PDF do laudo agora. Nada foi salvo nesta tentativa: aguarde um instante e tente salvar de novo.', code: 'LOOKUP_FAILED' },
        { status: 503 },
      )
    }
    if (!objects?.some((object) => object.name === 'original.pdf')) {
      return privateApiJson(
        { ok: false, error: 'O PDF ainda não foi confirmado no armazenamento', code: 'PDF_NOT_FOUND' },
        { status: 409 },
      )
    }

    const result = buildReviewedLocalResult(payload, {
      name: pet.nome,
      species: pet.especie,
      breed: pet.raca ?? '',
      age: idadeParaLaudo(pet.idade_anos, pet.idade_meses),
      weightKg: pet.peso_atual,
      tutor: tutor?.nome ?? '',
    })

    const { data: rows, error: saveError } = await service.rpc('save_local_laudo_result', {
      p_clinic_id: authorization.clinicId,
      p_actor_user_id: authorization.userId,
      p_laudo_id: id,
      p_idempotency_key: idempotencyKey,
      p_result: toRpcJson(result),
    })

    const outcome = rows?.[0]
    if (saveError || !outcome) {
      console.error('[POST /api/laudos/:id/results-local] save failed', { code: safeLogCode(saveError?.code) })
      const mapped = mapLabSubmissionError(saveError?.message)
      return privateApiJson({ ok: false, error: mapped.error, code: mapped.code }, { status: mapped.status })
    }

    return privateApiJson({ ok: true, id: outcome.laudo_id, disposition: outcome.disposition, data: result })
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
    console.error('[POST /api/laudos/:id/results-local] unexpected', safeErrorSummary(error))
    return privateApiJson({ ok: false, error: 'Erro interno inesperado', code: 'INTERNAL' }, { status: 500 })
  }
}
