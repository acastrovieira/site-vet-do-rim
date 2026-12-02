/**
 * Portão dos documentos da classe A da CSP híbrida (ITER-003, D12 revista em
 * 2026-12-02). A CSP vale para o DOCUMENTO carregado, não para a rota: numa
 * navegação suave (`<Link>`, `router.push`) a partir de uma página pública
 * (classe B, `'unsafe-inline'` em script-src), a área logada seria montada
 * dentro do documento público e herdaria a CSP sem nonce. O portão detecta isso
 * e força um carregamento completo da mesma URL, que o proxy entrega com a CSP
 * com nonce, antes de montar qualquer conteúdo da classe A.
 *
 * Sinal usado: documento da classe A sai do servidor com o nonce nos scripts do
 * framework; documento público pré-renderizado não tem nenhum. O navegador
 * esconde o valor no atributo, mas a propriedade `script.nonce` o mantém. Só
 * vale nonce NÃO VAZIO: o next-themes, quando montado no cliente (navegação
 * suave entre páginas públicas), cria `<script nonce="">`, que não prova nada.
 */

export const NONCE_DOCUMENT_RELOAD_KEY = 'vdr:nonce-document-reload'

export type NonceDocumentGateState = 'allowed' | 'reload' | 'blocked'

type ScriptLike = { nonce?: string }

type GateEnvironment = {
  document: { querySelectorAll: (selector: string) => ArrayLike<ScriptLike> } | undefined
  sessionStorage: Pick<Storage, 'getItem'> | undefined
  href: string
}

export function resolveNonceDocumentGate({ document, sessionStorage, href }: GateEnvironment): NonceDocumentGateState {
  // No servidor o conteúdo é sempre renderizado: o HTML do servidor para estes
  // segmentos só existe com a CSP com nonce (o proxy classifica pelo caminho).
  if (!document) return 'allowed'
  if (Array.from(document.querySelectorAll('script[nonce]')).some((script) => Boolean(script.nonce))) {
    return 'allowed'
  }
  let alreadyReloaded = false
  try {
    alreadyReloaded = sessionStorage?.getItem(NONCE_DOCUMENT_RELOAD_KEY) === href
  } catch {
    alreadyReloaded = false
  }
  // Já recarregou esta URL e o documento continua sem nonce: falha fechada,
  // sem laço de recarga.
  return alreadyReloaded ? 'blocked' : 'reload'
}
