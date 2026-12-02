import { createClient } from '@/lib/supabase/server'
import {
  ApiCsrfError,
  ApiUnsupportedMediaTypeError,
  ApiPayloadTooLargeError,
  ApiValidationError,
  assertAllowedKeys,
  assertSameOriginMutation,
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
import { isUuid } from '@/lib/identifiers'
import { CLINICAL_RATE_LIMIT_SCOPES, consumeClinicalRateLimit } from '@/lib/server-rate-limit'
import { createServiceClient } from '@/lib/supabase/service'
import { mapTenantWriteRpcError, tenantWriteLogFields } from '@/lib/tenant-write-rpc'

interface Params {
  params: Promise<{ id: string }>
}

/** Payload de `update_tutor`: só as chaves presentes no corpo (lista fechada). */
type TutorUpdate = Partial<Record<
  'nome' | 'telefone' | 'email' | 'cpf' | 'cep' | 'endereco' | 'cidade' | 'estado',
  string | null
>>

const UF_RE = /^[A-Z]{2}$/
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function isValidCpf(value: string): boolean {
  if (!/^[\d.\-\s]+$/.test(value)) return false
  const digits = value.replace(/\D/g, '')
  if (digits.length !== 11) return false
  if (/^(\d)\1{10}$/.test(digits)) return false

  let sum1 = 0
  for (let i = 0; i < 9; i += 1) {
    sum1 += Number(digits[i]) * (10 - i)
  }
  const check1 = (sum1 * 10) % 11 === 10 ? 0 : (sum1 * 10) % 11
  if (check1 !== Number(digits[9])) return false

  let sum2 = 0
  for (let i = 0; i < 10; i += 1) {
    sum2 += Number(digits[i]) * (11 - i)
  }
  const check2 = (sum2 * 10) % 11 === 10 ? 0 : (sum2 * 10) % 11
  return check2 === Number(digits[10])
}

function validateOptionalCpf(value: string | null): string | null {
  if (!value) return null
  if (!isValidCpf(value)) {
    throw new ApiValidationError('CPF inválido.')
  }
  return value.replace(/\D/g, '')
}

function badRequest(error: string) {
  return privateApiJson({ ok: false, error, code: 'VALIDATION' }, { status: 400 })
}

export async function PATCH(request: Request, { params }: Params) {
  try {
    const { id } = await params
    if (!isUuid(id)) {
      return badRequest('ID de tutor invalido')
    }

    const supabase = await createClient()
    const authorization = await authorizeClinicalRoute(supabase, { mutation: true })
    if (!authorization.ok) return authorizationFailureJson(authorization)

    assertSameOriginMutation(request)

    const rateLimit = await consumeClinicalRateLimit(supabase, CLINICAL_RATE_LIMIT_SCOPES.tutoresMutation)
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
      'telefone',
      'email',
      'cpf',
      'cep',
      'endereco',
      'cidade',
      'estado',
    ])

    const updates: TutorUpdate = {}

    if (body.nome !== undefined) {
      updates.nome = requiredText(body.nome, 'Nome', 120)
    }

    if (body.telefone !== undefined) {
      updates.telefone = requiredText(body.telefone, 'Telefone', 32)
    }

    for (const field of ['email', 'cpf', 'cep', 'endereco', 'cidade', 'estado'] as const) {
      if (body[field] !== undefined) {
        const maxLength = field === 'email'
          ? 254
          : field === 'endereco'
            ? 255
            : field === 'cidade'
              ? 120
              : field === 'estado'
                ? 2
                : field === 'cep'
                  ? 16
                  : 32
        const parsedValue = optionalText(body[field], field, maxLength)
        const value = field === 'estado'
          ? parsedValue?.toUpperCase() ?? null
          : field === 'cpf'
            ? validateOptionalCpf(parsedValue)
            : parsedValue
        if (field === 'email' && value && !EMAIL_RE.test(value)) return badRequest('Email invalido')
        if (field === 'estado' && value && !UF_RE.test(value)) return badRequest('Estado invalido')
        updates[field] = value
      }
    }

    if (Object.keys(updates).length === 0) {
      return badRequest('Nenhum campo para atualizar')
    }

    // ITER-003 (D1 = i): RPC service role SÓ depois do helper e do rate limit.
    // A RPC filtra por `p_clinic_id` (tutor de outra clínica → 404, nunca 403).
    const service = createServiceClient()
    const { data: rows, error } = await service.rpc('update_tutor', {
      p_clinic_id: authorization.clinicId,
      p_actor_user_id: authorization.userId,
      p_tutor_id: id,
      p_payload: updates,
    })
    const data = rows?.[0]

    if (error || !data?.tutor_id) {
      console.error('[PATCH /api/tutores/:id]', tenantWriteLogFields(error))
      const failure = mapTenantWriteRpcError('update_tutor', error)
      return privateApiJson(
        { ok: false, error: failure.error, code: failure.code },
        { status: failure.status },
      )
    }

    return privateApiJson({ ok: true, id: data.tutor_id })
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
    console.error('[PATCH /api/tutores/:id] Unexpected error:', safeErrorSummary(err))
    return privateApiJson({ ok: false, error: 'Erro interno inesperado', code: 'INTERNAL' }, { status: 500 })
  }
}
