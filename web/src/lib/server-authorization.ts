import type { SupabaseClient } from '@supabase/supabase-js'
import type { ClinicMembershipRole, Database } from '../types/database.ts'
import { parseAppRole, type AppRole } from './route-authorization.ts'
import { recordSecurityEvent } from './security-telemetry.ts'
import {
  readActiveClinicCookie,
  readActiveClinicCookieState,
  type ActiveClinicCookieState,
} from './server-active-clinic.ts'
import {
  listActiveUserClinics,
  resolveActiveClinicFromList,
  resolveActiveClinicResult,
} from './server-clinic-context.ts'

type ServerSupabaseClient = SupabaseClient<Database>

export type ServerAuthorizationResult =
  | {
    ok: true
    role: AppRole
    userId: string
  }
  | {
    ok: false
    code: 'UNAUTHENTICATED' | 'FORBIDDEN' | 'AUTHORIZATION_UNAVAILABLE'
    status: 401 | 403 | 503
  }

/**
 * Igual a `ServerAuthorizationResult`, mas no ramo `ok` inclui o contexto de
 * clinica resolvido via `clinic_memberships` (ver `server-clinic-context.ts`).
 */
export type ServerClinicAuthorizationResult =
  | {
    ok: true
    role: AppRole
    userId: string
    clinicId: string | null
    membershipRole: ClinicMembershipRole | null
  }
  | {
    ok: false
    code: 'UNAUTHENTICATED' | 'FORBIDDEN' | 'AUTHORIZATION_UNAVAILABLE'
    status: 401 | 403 | 503
  }

/**
 * Revalida identidade e papel usando fontes controladas pelo servidor.
 *
 * O papel vem de `public.profiles`, nunca de `user_metadata`, e a RLS continua
 * sendo a segunda barreira no momento da mutacao. Falhas de consulta negam o
 * acesso sem expor detalhes do provedor.
 */
export async function authorizeServerRoles(
  supabase: ServerSupabaseClient,
  allowedRoles: readonly AppRole[],
): Promise<ServerAuthorizationResult> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return { ok: false, code: 'UNAUTHENTICATED', status: 401 }
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle()

  if (profileError) {
    recordSecurityEvent({
      event: 'authorization_unavailable',
      status: 503,
      layer: 'authz',
      scope: 'profiles',
      code: 'AUTHORIZATION_UNAVAILABLE',
    })
    return { ok: false, code: 'AUTHORIZATION_UNAVAILABLE', status: 503 }
  }

  const role = parseAppRole(profile?.role)
  if (!role || !allowedRoles.includes(role)) {
    recordSecurityEvent({
      event: 'authorization_forbidden',
      status: 403,
      layer: 'authz',
      scope: 'profiles_role',
      code: 'FORBIDDEN',
    })
    return { ok: false, code: 'FORBIDDEN', status: 403 }
  }

  return { ok: true, role, userId: user.id }
}

/**
 * Variante de `authorizeServerRoles` que tambem resolve a clinica ativa do
 * usuario (contrato Fase 1.5, docs/architecture/fase1-tenancy-implementation-spec.md
 * secao 4).
 *
 * Retrocompatibilidade deliberada: a fronteira de acesso continua sendo
 * `profiles.role` (via `authorizeServerRoles`), exatamente como hoje, ATE o
 * `enforce` (fora deste lote) trocar as policies para exigirem membership.
 * A ausencia de membership (`clinicId: null`) NAO bloqueia o acesso aqui —
 * ela apenas informa ao chamador que ainda nao ha contexto de clinica para
 * gravar/filtrar por `clinic_id` (estado pre-backfill remoto). Isso permite
 * que APIs comecem a escrever `clinic_id` como defesa em profundidade sem
 * quebrar o comportamento atual quando a membership ainda nao existe.
 */
export async function authorizeClinicAccess(
  supabase: ServerSupabaseClient,
  allowedRoles: readonly AppRole[],
  preferredClinicId?: string | null,
): Promise<ServerClinicAuthorizationResult> {
  const base = await authorizeServerRoles(supabase, allowedRoles)
  if (!base.ok) return base

  const effectivePreferredClinicId = preferredClinicId === undefined
    ? await readActiveClinicCookie()
    : preferredClinicId
  const clinicLookup = await resolveActiveClinicResult(
    supabase,
    base.userId,
    effectivePreferredClinicId,
  )
  if (!clinicLookup.ok) {
    recordSecurityEvent({
      event: 'authorization_unavailable',
      status: 503,
      layer: 'authz',
      scope: 'clinic_memberships',
      code: 'AUTHORIZATION_UNAVAILABLE',
    })
    return { ok: false, code: 'AUTHORIZATION_UNAVAILABLE', status: 503 }
  }

  return {
    ok: true,
    role: base.role,
    userId: base.userId,
    clinicId: clinicLookup.context?.clinicId ?? null,
    membershipRole: clinicLookup.context?.membershipRole ?? null,
  }
}

/** Papéis de membership que podem usar rotas clínicas (D4, D6: sem `recepcao`). */
export const CLINICAL_MEMBERSHIP_ROLES = ['vet', 'clinic_admin'] as const
export type ClinicalMembershipRole = (typeof CLINICAL_MEMBERSHIP_ROLES)[number]

/** Papéis de `profiles` aceitos como barreira adicional (AND) nas rotas clínicas. */
const CLINICAL_PROFILE_ROLES: readonly AppRole[] = ['vet', 'admin']

export type ClinicalRouteAuthorizationResult =
  | {
    ok: true
    role: AppRole
    userId: string
    clinicId: string
    membershipRole: ClinicalMembershipRole
  }
  | {
    ok: false
    code: 'UNAUTHENTICATED' | 'FORBIDDEN' | 'AUTHORIZATION_UNAVAILABLE' | 'CLINIC_REQUIRED'
    status: 401 | 403 | 503
  }

function isClinicalMembershipRole(value: ClinicMembershipRole): value is ClinicalMembershipRole {
  return (CLINICAL_MEMBERSHIP_ROLES as readonly string[]).includes(value)
}

function clinicRequired(): ClinicalRouteAuthorizationResult {
  recordSecurityEvent({
    event: 'authorization_forbidden',
    status: 403,
    layer: 'authz',
    scope: 'clinic_membership',
    code: 'CLINIC_REQUIRED',
  })
  return { ok: false, code: 'CLINIC_REQUIRED', status: 403 }
}

/**
 * Helper único das rotas clínicas (ITER-003, AC11–AC13, D4).
 *
 * Ordem: sessão → `profiles.role` (barreira adicional, nunca suficiente) →
 * membership ativa em clínica ativa com papel `vet`/`clinic_admin`. Sem isso,
 * 403 `CLINIC_REQUIRED`. Deve ser chamado ANTES de CSRF, rate limit, cota,
 * leitura do corpo e de qualquer cliente service role.
 *
 * A clínica é a mesma que o layout de `/lab` mostra (`listActiveUserClinics` +
 * `resolveActiveClinicFromList`). Em MUTAÇÃO, cookie de clínica presente e
 * inválido (malformado, sem membership ativa ou clínica não ativa) responde
 * 403 em vez de cair na primeira membership (T-ISO-10): a escrita nunca vai
 * para uma clínica diferente da escolhida pelo usuário.
 */
export async function authorizeClinicalRoute(
  supabase: ServerSupabaseClient,
  options: { mutation: boolean; activeClinicCookie?: ActiveClinicCookieState },
): Promise<ClinicalRouteAuthorizationResult> {
  const base = await authorizeServerRoles(supabase, CLINICAL_PROFILE_ROLES)
  if (!base.ok) return base

  const cookie = options.activeClinicCookie ?? await readActiveClinicCookieState()
  const clinicsResult = await listActiveUserClinics(supabase, base.userId)
  if (!clinicsResult.ok) {
    recordSecurityEvent({
      event: 'authorization_unavailable',
      status: 503,
      layer: 'authz',
      scope: 'clinic_memberships',
      code: 'AUTHORIZATION_UNAVAILABLE',
    })
    return { ok: false, code: 'AUTHORIZATION_UNAVAILABLE', status: 503 }
  }

  if (options.mutation && cookie.present) {
    const chosen = cookie.clinicId
      ? clinicsResult.clinics.find((clinic) => clinic.clinicId === cookie.clinicId)
      : undefined
    if (!chosen) return clinicRequired()
  }

  const active = resolveActiveClinicFromList(clinicsResult.clinics, cookie.clinicId)
  if (!active || !isClinicalMembershipRole(active.membershipRole)) return clinicRequired()

  return {
    ok: true,
    role: base.role,
    userId: base.userId,
    clinicId: active.clinicId,
    membershipRole: active.membershipRole,
  }
}
