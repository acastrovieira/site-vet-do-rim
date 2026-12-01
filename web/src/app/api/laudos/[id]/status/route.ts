import { createClient } from '@/lib/supabase/server'
import { authorizeClinicAccess } from '@/lib/server-authorization'
import { authorizationFailureJson, privateApiJson } from '@/lib/server-api-response'
import { isUuid } from '@/lib/identifiers'
import { safeErrorSummary } from '@/lib/api-validation'
import { toLaudoStatusSnapshot } from '@/lib/lab/laudo-reanalysis'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

interface Params {
  params: Promise<{ id: string }>
}

/**
 * ITER-002.1 (AC10, D4): estado real do laudo depois de um desfecho
 * desconhecido da análise por IA. Somente leitura, pela RLS do próprio
 * usuário (sem service role) e filtrada pela clínica ativa. Devolve só
 * `status` e `erroIa` (códigos), nunca resultado clínico, path ou ids.
 */
export async function GET(_request: Request, { params }: Params) {
  try {
    const { id } = await params
    if (!isUuid(id)) {
      return privateApiJson({ ok: false, error: 'Laudo invalido', code: 'VALIDATION' }, { status: 400 })
    }

    const supabase = await createClient()
    const authorization = await authorizeClinicAccess(supabase, ['vet', 'admin'])
    if (!authorization.ok) return authorizationFailureJson(authorization)
    if (!authorization.clinicId) {
      return privateApiJson(
        { ok: false, error: 'Clinica ativa nao confirmada', code: 'CLINIC_REQUIRED' },
        { status: 403 },
      )
    }

    const { data, error } = await supabase
      .from('laudos_pdf')
      .select('status, erro_ia')
      .eq('id', id)
      .eq('clinic_id', authorization.clinicId)
      .maybeSingle()

    if (error) {
      console.error('[GET /api/laudos/:id/status] lookup failed', { code: error.code })
      return privateApiJson({ ok: false, error: 'Nao foi possivel verificar o laudo', code: 'LOOKUP_FAILED' }, { status: 503 })
    }
    const laudo = toLaudoStatusSnapshot(data)
    if (!laudo) {
      return privateApiJson({ ok: false, error: 'Laudo nao encontrado', code: 'NOT_FOUND' }, { status: 404 })
    }
    return privateApiJson({ ok: true, laudo })
  } catch (error) {
    console.error('[GET /api/laudos/:id/status] unexpected', safeErrorSummary(error))
    return privateApiJson({ ok: false, error: 'Erro interno inesperado', code: 'INTERNAL' }, { status: 500 })
  }
}
