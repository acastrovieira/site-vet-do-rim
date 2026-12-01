import type { SupabaseClient } from '@supabase/supabase-js'
import { resolveLaudoFunctionFailure } from './function-error'
import { SESSION_EXPIRED_CODE } from './laudo-reanalysis'

/**
 * Invoca a Edge Function `parse-laudo` e normaliza o retorno para
 * `interpretParseLaudoOutcome` (ITER-002.1). Usado pelo `LaudoUploader` e
 * pela ação de reenvio da lista: um único caminho até o claim.
 */
export async function invokeParseLaudo(
  supabase: SupabaseClient,
  laudoId: string,
): Promise<{ outcomeUnknown: boolean; body: unknown }> {
  const { data: { session }, error: sessionError } = await supabase.auth.getSession()
  if (sessionError || !session?.access_token) {
    return { outcomeUnknown: false, body: { success: false, code: SESSION_EXPIRED_CODE } }
  }

  try {
    const fnRes = await supabase.functions.invoke('parse-laudo', {
      body: { laudoId },
      headers: { Authorization: `Bearer ${session.access_token}` },
    })
    if (fnRes.error) {
      const failure = await resolveLaudoFunctionFailure(fnRes.error, fnRes.data)
      if (failure.outcomeUnknown) return { outcomeUnknown: true, body: null }
      if (failure.status === 401) {
        return { outcomeUnknown: false, body: { success: false, code: SESSION_EXPIRED_CODE } }
      }
      return { outcomeUnknown: false, body: { success: false, error: failure.serviceError } }
    }
    return { outcomeUnknown: false, body: fnRes.data }
  } catch {
    // Falha antes de qualquer resposta: o desfecho no servidor é desconhecido.
    return { outcomeUnknown: true, body: null }
  }
}
