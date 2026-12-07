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

interface Params {
  params: Promise<{ id: string }>
}

const ESPECIES = new Set(['canino', 'felino', 'equino', 'bovino', 'suino', 'ave', 'roedor', 'reptil', 'outro'])
const STATUS = new Set(['ativo', 'em_tratamento', 'alta', 'inativo', 'obito'])

function badRequest(error: string) {
  return privateApiJson({ ok: false, error, code: 'VALIDATION' }, { status: 400 })
}

export async function PATCH(request: Request, { params }: Params) {
  try {
    const { id } = await params
    if (!isUuid(id)) {
      return badRequest('ID de paciente inválido')
    }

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

    const updates: {
      nome?: string
      tutor_id?: string
      especie?: string
      raca?: string | null
      idade_anos?: number | null
      idade_meses?: number | null
      peso_atual?: number | null
      status_paciente?: string
    } = {}

    if (body.nome !== undefined) {
      updates.nome = requiredText(body.nome, 'Nome', 120)
    }

    if (body.tutor_id !== undefined) {
      const tutorId = requiredText(body.tutor_id, 'Tutor', 36)
      if (!isUuid(tutorId)) return badRequest('Tutor inválido')
      // A RPC confere que o novo tutor é da mesma clínica (senão 404).
      updates.tutor_id = tutorId
    }

    if (body.especie !== undefined) {
      const especie = requiredText(body.especie, 'Espécie', 32).toLowerCase()
      if (!ESPECIES.has(especie)) return badRequest('Espécie inválida')
      updates.especie = especie
    }

    if (body.raca !== undefined) updates.raca = optionalText(body.raca, 'Raça', 120)
    if (body.idade_anos !== undefined) updates.idade_anos = optionalNumber(body.idade_anos, 'Idade em anos', 0, 40, { integer: true })
    if (body.idade_meses !== undefined) updates.idade_meses = optionalNumber(body.idade_meses, 'Idade em meses', 0, 11, { integer: true })
    if (body.peso_atual !== undefined) updates.peso_atual = optionalNumber(body.peso_atual, 'Peso atual', PESO_PACIENTE.min, PESO_PACIENTE.max, { decimals: PESO_PACIENTE.casas })
    if (body.status_paciente !== undefined) {
      const status = requiredText(body.status_paciente, 'Status', 32).toLowerCase()
      if (!STATUS.has(status)) return badRequest('Status inválido')

      if (status === 'obito') {
        return privateApiJson(
          {
            ok: false,
            error: 'O registro de óbito exige o fluxo transacional dedicado.',
            code: 'DEATH_WORKFLOW_UNAVAILABLE',
          },
          { status: 409 },
        )
      }

      updates.status_paciente = status
    }

    if (Object.keys(updates).length === 0) {
      return badRequest('Nenhum campo para atualizar')
    }

    // ITER-003 (D1 = i): RPC service role SÓ depois do helper e do rate limit.
    // A RPC trava a linha (FOR UPDATE) e, sob a trava, recusa troca de status
    // de pet em óbito (DEATH_STATUS_IMMUTABLE) — substitui a leitura prévia do
    // status + `.eq('status_paciente', expectedStatus)` que a rota fazia.
    // `p_expected_status` fica nulo: a tela não envia o status que mostrou.
    const service = createServiceClient()
    const { data: rows, error } = await service.rpc('update_pet', {
      p_clinic_id: authorization.clinicId,
      p_actor_user_id: authorization.userId,
      p_pet_id: id,
      p_payload: updates,
      p_expected_status: null,
    })
    const data = rows?.[0]

    if (error || !data?.pet_id) {
      console.error('[PATCH /api/pets/:id]', tenantWriteLogFields(error))
      const failure = mapTenantWriteRpcError('update_pet', error)
      return privateApiJson(
        { ok: false, error: failure.error, code: failure.code },
        { status: failure.status },
      )
    }

    return privateApiJson({ ok: true, id: data.pet_id })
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
    console.error('[PATCH /api/pets/:id] Unexpected error:', safeErrorSummary(err))
    return privateApiJson({ ok: false, error: 'Erro interno inesperado', code: 'INTERNAL' }, { status: 500 })
  }
}
