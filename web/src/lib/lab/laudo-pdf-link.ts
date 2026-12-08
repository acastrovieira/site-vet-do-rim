// REL-FIX-049 (B-57): link temporário do PDF original na revisão do laudo lido pela IA.
// Se o link não puder ser gerado, a página mostra um aviso (`unavailable`) e o servidor
// registra uma linha com etiqueta fixa e SÓ o código do erro, validado pela `safeLogCode`
// (sem caminho, id, nome de arquivo nem mensagem). Exceção lançada pelo storage não é
// capturada: continua subindo, como antes (D6).
import { safeLogCode } from '../safe-log-code.ts'

const LAUDOS_BUCKET = 'laudos'
const SIGNED_URL_TTL_SECONDS = 300
const LOG_LABEL = '[lab laudo review page] original PDF signed url failed'

/** Forma mínima do `supabase.storage` usada aqui (a do SDK é atribuível a ela). */
export type SignedUrlStorage = {
  from(bucket: string): {
    createSignedUrl(
      path: string,
      expiresIn: number,
    ): Promise<{ data: { signedUrl?: unknown } | null; error: { statusCode?: unknown } | null }>
  }
}

export type LaudoPdfLink = { status: 'ready'; url: string } | { status: 'unavailable' }

export async function createLaudoPdfLink(storage: SignedUrlStorage, storagePath: string): Promise<LaudoPdfLink> {
  const { data, error } = await storage.from(LAUDOS_BUCKET).createSignedUrl(storagePath, SIGNED_URL_TTL_SECONDS)
  if (error) {
    console.error(LOG_LABEL, { code: safeLogCode(error.statusCode) })
    return { status: 'unavailable' }
  }
  const url = data?.signedUrl
  if (typeof url !== 'string' || url === '') {
    // Fora do contrato do SDK (sucesso sem link): mesmo aviso, sem silêncio (D2).
    console.error(LOG_LABEL, { code: 'UNKNOWN' })
    return { status: 'unavailable' }
  }
  return { status: 'ready', url }
}
