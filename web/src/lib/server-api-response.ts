import { NextResponse } from 'next/server'
import type {
  ClinicalRouteAuthorizationResult,
  ServerAuthorizationResult,
} from '@/lib/server-authorization'

const PRIVATE_API_HEADERS = {
  'Cache-Control': 'private, no-store, no-cache, max-age=0, must-revalidate',
  Expires: '0',
  Pragma: 'no-cache',
} as const

/** Retorna JSON clinico sem permitir armazenamento compartilhado ou local. */
export function privateApiJson(body: unknown, init: ResponseInit = {}) {
  const headers = new Headers(init.headers)
  for (const [name, value] of Object.entries(PRIVATE_API_HEADERS)) {
    headers.set(name, value)
  }

  return NextResponse.json(body, { ...init, headers })
}

export function authorizationFailureJson(
  failure:
    | Extract<ServerAuthorizationResult, { ok: false }>
    | Extract<ClinicalRouteAuthorizationResult, { ok: false }>,
) {
  const error = failure.code === 'UNAUTHENTICATED'
    ? 'Não autenticado'
    : failure.code === 'FORBIDDEN'
      ? 'Acesso não autorizado'
      : failure.code === 'CLINIC_REQUIRED'
        ? 'Clínica ativa não confirmada'
        : 'Não foi possível validar a autorização'

  return privateApiJson(
    { ok: false, error, code: failure.code },
    { status: failure.status },
  )
}
