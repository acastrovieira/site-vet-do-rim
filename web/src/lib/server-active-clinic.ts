import {
  ACTIVE_CLINIC_COOKIE_NAME,
  parseActiveClinicCookieValue,
} from './active-clinic-cookie.ts'

export type ActiveClinicCookieState = {
  /** Cookie enviado pelo navegador, válido ou não. */
  present: boolean
  /** UUID do cookie quando bem formado; `null` se ausente ou malformado. */
  clinicId: string | null
}

/**
 * Estado do cookie de clínica ativa distinguindo "ausente" de "presente e
 * malformado" (ITER-003, T-ISO-10): uma mutação com cookie presente e inválido
 * não pode cair silenciosamente em outra clínica.
 */
export async function readActiveClinicCookieState(): Promise<ActiveClinicCookieState> {
  try {
    const { cookies } = await import('next/headers')
    const store = await cookies()
    const raw = store.get(ACTIVE_CLINIC_COOKIE_NAME)?.value
    if (raw === undefined || raw === '') return { present: false, clinicId: null }
    return { present: true, clinicId: parseActiveClinicCookieValue(raw) }
  } catch {
    return { present: false, clinicId: null }
  }
}

/**
 * Le o cookie HttpOnly da clinica ativa fora de chamadas estaticas a `next/headers`
 * para manter os modulos de autorizacao importaveis nos testes unitarios Node.
 */
export async function readActiveClinicCookie(): Promise<string | null> {
  try {
    const { cookies } = await import('next/headers')
    const store = await cookies()
    return parseActiveClinicCookieValue(store.get(ACTIVE_CLINIC_COOKIE_NAME)?.value)
  } catch {
    return null
  }
}
