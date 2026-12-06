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
import { parseManualLabEntryPayload } from '@/lib/lab/manual-entry'
import { buildReviewedLocalResult } from '@/lib/lab/local-extraction/reviewed-result'
import { toRpcJson } from '@/lib/json'
import { mapLabSubmissionError, takeIdempotencyKey } from '@/lib/lab/lab-submission'
import { CLINICAL_RATE_LIMIT_SCOPES, consumeClinicalRateLimit } from '@/lib/server-rate-limit'

interface Params {
  params: Promise<{ petId: string }>
}

function validationError(message: string, status = 400) {
  return privateApiJson({ ok: false, error: message, code: 'VALIDATION' }, { status })
}

function formatAge(years: number | null, months: number | null) {
  const parts: string[] = []
  if (years !== null) parts.push(`${years} ano${years === 1 ? '' : 's'}`)
  if (months !== null) parts.push(`${months} ${months === 1 ? 'mês' : 'meses'}`)
  return parts.join(' e ')
}

/**
 * Lançamento manual de exame laboratorial — sem PDF, sem OCR e sem IA.
 * Persiste o resultado diretamente como concluído após validação estrita de
 * sessão, clínica, paciente e itens laboratoriais.
 *
 * ITER-002 (AC12): a gravação é a RPC transacional `create_manual_lab_exam`,
 * idempotente pela chave enviada pelo cliente (uma por formulário aberto). O
 * id do laudo é gerado no banco; o laudo nasce com `origem_resultado =
 * 'manual'` e `storage_path` nulo (chk_laudos_pdf_origem_storage).
 */
export async function POST(request: Request, { params }: Params) {
  try {
    const { petId } = await params
    if (!isUuid(petId)) return validationError('Paciente invalido')

    const supabase = await createClient()
    const authorization = await authorizeClinicalRoute(supabase, { mutation: true })
    if (!authorization.ok) return authorizationFailureJson(authorization)

    assertSameOriginMutation(request)

    const rateLimit = await consumeClinicalRateLimit(supabase, CLINICAL_RATE_LIMIT_SCOPES.localExtraction)
    if (rateLimit.state === 'limited') {
      return privateApiJson(
        { ok: false, error: 'Muitos lançamentos em sequência. Aguarde e tente novamente.', code: 'RATE_LIMITED' },
        { status: 429, headers: { 'Retry-After': String(rateLimit.retryAfterSeconds) } },
      )
    }
    if (rateLimit.state === 'unavailable') {
      return privateApiJson(
        { ok: false, error: 'Não foi possível validar o limite de lançamento.', code: 'RATE_LIMIT_UNAVAILABLE' },
        { status: 503 },
      )
    }


    const body = await readJsonObject(request, 48 * 1024)
    const { idempotencyKey, rest } = takeIdempotencyKey(body)
    const payload = parseManualLabEntryPayload(rest)

    const { data: pet, error: petError } = await supabase
      .from('pets')
      .select('id, tutor_id, nome, especie, raca, idade_anos, idade_meses, peso_atual, clinic_id')
      .eq('id', petId)
      .eq('clinic_id', authorization.clinicId)
      .maybeSingle()

    if (petError) {
      console.error('[POST /api/lab/pacientes/:petId/exames-manuais] pet lookup failed', { code: petError.code })
      return privateApiJson({ ok: false, error: 'Nao foi possivel verificar o paciente', code: 'LOOKUP_FAILED' }, { status: 503 })
    }
    if (!pet) {
      return privateApiJson({ ok: false, error: 'Paciente nao encontrado', code: 'PET_NOT_FOUND' }, { status: 404 })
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
      console.error('[POST /api/lab/pacientes/:petId/exames-manuais] tutor lookup failed', { code: tutorError.code })
      return privateApiJson(
        { ok: false, error: 'Não foi possível consultar o cadastro do tutor. Nada foi salvo: tente salvar de novo.', code: 'LOOKUP_FAILED' },
        { status: 503 },
      )
    }

    const result = buildReviewedLocalResult(payload, {
      name: pet.nome,
      species: pet.especie,
      breed: pet.raca ?? '',
      age: formatAge(pet.idade_anos, pet.idade_meses),
      weightKg: pet.peso_atual,
      tutor: tutor?.nome ?? '',
    })

    const service = createServiceClient()
    const { data: rows, error: saveError } = await service.rpc('create_manual_lab_exam', {
      p_clinic_id: authorization.clinicId,
      p_actor_user_id: authorization.userId,
      p_pet_id: pet.id,
      p_idempotency_key: idempotencyKey,
      p_result: toRpcJson(result),
      p_laboratory: payload.laboratory,
    })

    const outcome = rows?.[0]
    if (saveError || !outcome) {
      console.error('[POST /api/lab/pacientes/:petId/exames-manuais] save failed', { code: saveError?.code ?? 'UNKNOWN' })
      const mapped = mapLabSubmissionError(saveError?.message)
      return privateApiJson({ ok: false, error: mapped.error, code: mapped.code }, { status: mapped.status })
    }

    // Reenvio com a mesma chave devolve o MESMO exame (200); criação, 201.
    return privateApiJson(
      { ok: true, id: outcome.laudo_id, disposition: outcome.disposition, data: result },
      { status: outcome.disposition === 'created' ? 201 : 200 },
    )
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
    console.error('[POST /api/lab/pacientes/:petId/exames-manuais] unexpected', safeErrorSummary(error))
    return privateApiJson({ ok: false, error: 'Erro interno inesperado', code: 'INTERNAL' }, { status: 500 })
  }
}
