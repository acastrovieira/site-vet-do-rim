import { createClient } from '@/lib/supabase/server'
import {
  ApiCsrfError,
  ApiUnsupportedMediaTypeError,
  ApiPayloadTooLargeError,
  ApiValidationError,
  assertAllowedKeys,
  assertSameOriginMutation,
  optionalNumber,
  optionalText,
  readJsonObject,
  requiredText,
  safeErrorSummary,
} from '@/lib/api-validation'
import { authorizeClinicalRoute } from '@/lib/server-authorization'
import {
  authorizationFailureJson,
  privateApiJson,
} from '@/lib/server-api-response'
import { PESO_PACIENTE } from '@/lib/forms/paciente-form'
import { isUuid } from '@/lib/identifiers'
import { CLINICAL_RATE_LIMIT_SCOPES, consumeClinicalRateLimit } from '@/lib/server-rate-limit'
import { createServiceClient } from '@/lib/supabase/service'
import { mapTenantWriteRpcError, tenantWriteLogFields } from '@/lib/tenant-write-rpc'

const ESPECIES = new Set(['canino', 'felino', 'equino', 'bovino', 'suino', 'ave', 'roedor', 'reptil', 'outro'])
const STATUS = new Set(['ativo', 'em_tratamento', 'alta', 'inativo'])

function badRequest(error: string) {
  return privateApiJson({ ok: false, error, code: 'VALIDATION' }, { status: 400 })
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    const authorization = await authorizeClinicalRoute(supabase, { mutation: true })
    if (!authorization.ok) return authorizationFailureJson(authorization)

    assertSameOriginMutation(request)

    const rateLimit = await consumeClinicalRateLimit(supabase, CLINICAL_RATE_LIMIT_SCOPES.petsMutation)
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

    const body = await readJsonObject(request)
    assertAllowedKeys(body, [
      'nome',
      'tutor_id',
      'especie',
      'raca',
      'idade_anos',
      'idade_meses',
      'peso_atual',
      'status_paciente',
    ])

    const nome = requiredText(body.nome, 'Nome', 120)
    const tutorId = requiredText(body.tutor_id, 'Tutor', 36)
    const especie = requiredText(body.especie, 'Espécie', 32).toLowerCase()
    const raca = optionalText(body.raca, 'Raça', 120)
    const idadeAnos = optionalNumber(body.idade_anos, 'Idade em anos', 0, 40, { integer: true })
    const idadeMeses = optionalNumber(body.idade_meses, 'Idade em meses', 0, 11, { integer: true })
    const pesoAtual = optionalNumber(body.peso_atual, 'Peso atual', PESO_PACIENTE.min, PESO_PACIENTE.max, { decimals: PESO_PACIENTE.casas })
    const statusPaciente = body.status_paciente === undefined || body.status_paciente === null
      ? 'ativo'
      : requiredText(body.status_paciente, 'Status', 32).toLowerCase()

    if (!isUuid(tutorId)) return badRequest('Tutor inválido')
    if (!ESPECIES.has(especie)) return badRequest('Espécie inválida')
    if (statusPaciente === 'obito') {
      return privateApiJson(
        {
          ok: false,
          error: 'O registro de óbito exige fluxo clínico dedicado com confirmação transacional.',
          code: 'DEATH_WORKFLOW_UNAVAILABLE',
        },
        { status: 409 },
      )
    }
    if (!STATUS.has(statusPaciente)) return badRequest('Status inválido')

    // ITER-003 (D1 = i): RPC service role SÓ depois do helper e do rate limit.
    // A RPC confere que o tutor é da mesma clínica (tutor de outra clínica ou
    // inexistente → 404, nunca 403) e grava clinic_id/created_by da sessão.
    const service = createServiceClient()
    const { data: rows, error } = await service.rpc('create_pet', {
      p_clinic_id: authorization.clinicId,
      p_actor_user_id: authorization.userId,
      p_payload: {
        nome,
        tutor_id: tutorId,
        especie,
        raca,
        idade_anos: idadeAnos,
        idade_meses: idadeMeses,
        peso_atual: pesoAtual,
        status_paciente: statusPaciente,
      },
    })
    const data = rows?.[0]

    if (error || !data?.pet_id) {
      console.error('[POST /api/pets]', tenantWriteLogFields(error))
      const failure = mapTenantWriteRpcError('create_pet', error)
      return privateApiJson(
        { ok: false, error: failure.error, code: failure.code },
        { status: failure.status },
      )
    }

    return privateApiJson({ ok: true, id: data.pet_id }, { status: 201 })
  } catch (err) {
    if (err instanceof ApiCsrfError) {
      return privateApiJson(
        { ok: false, error: err.message, code: 'CSRF_REJECTED' },
        { status: 403 },
      )
    }
    if (err instanceof ApiPayloadTooLargeError) {
      return privateApiJson(
        { ok: false, error: err.message, code: 'PAYLOAD_TOO_LARGE' },
        { status: 413 },
      )
    }
    if (err instanceof ApiUnsupportedMediaTypeError) {
      return privateApiJson(
        { ok: false, error: err.message, code: 'UNSUPPORTED_MEDIA_TYPE' },
        { status: 415 },
      )
    }
    if (err instanceof ApiValidationError) return badRequest(err.message)
    console.error('[POST /api/pets] Unexpected error:', safeErrorSummary(err))
    return privateApiJson({ ok: false, error: 'Erro interno inesperado', code: 'INTERNAL' }, { status: 500 })
  }
}
