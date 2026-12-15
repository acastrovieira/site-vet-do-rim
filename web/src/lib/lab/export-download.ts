// LAB-FIX-016 (B-41): download da exportação da ficha do paciente por `fetch`, com aviso de
// texto fixo. Módulo puro: sem diretiva e sem import (o componente cliente o importa).
// Todo try/catch que precisa decidir algo depois de uma falha fica aqui; nenhum decide pelo
// objeto do erro (só pelo `signal.aborted`). O corpo de resposta de erro nunca é lido.

export type ExportFormat = 'csv' | 'xlsx'

export type ExportFailureKind =
  | 'invalid'
  | 'session'
  | 'forbidden'
  | 'empty'
  | 'rate'
  | 'server'
  | 'unavailable'
  | 'network'
  | 'unexpected'

/** Textos fixos da tabela da story (decisões D1, D2, D6 e D7 do @po), letra a letra. */
export const EXPORT_MESSAGES = Object.freeze({
  progress: 'Preparando o arquivo.',
  success: 'Arquivo pronto. Se o download não aparecer, tente de novo.',
  invalid: 'Não foi possível pedir o arquivo. Atualize a página e tente de novo.',
  session: 'Sua sessão expirou. Entre novamente e tente baixar de novo.',
  forbidden: 'Sua conta não tem permissão para baixar este arquivo. Atualize a página; se continuar, fale com o suporte.',
  empty: 'Não há resultados para baixar deste paciente. Algum laudo concluído pode não ter sido lido pelo sistema: atualize a página e confira os laudos nesta ficha.',
  rate: 'Muitos downloads seguidos. Aguarde um pouco e tente de novo.',
  server: 'O sistema não conseguiu preparar o arquivo. Tente de novo em instantes.',
  unavailable: 'O sistema está indisponível no momento. Tente de novo em instantes.',
  network: 'Não foi possível falar com o sistema. Verifique a conexão e tente de novo.',
  unexpected: 'Não foi possível baixar o arquivo. Atualize a página e tente de novo.',
} as const)

/** Atraso até revogar a URL do blob depois do clique (o navegador precisa dela para começar a salvar). */
export const EXPORT_REVOKE_DELAY_MS = 60_000

const XLSX_MEDIA_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
const MAX_FILENAME_LENGTH = 200

const FAILURE_BY_STATUS: Readonly<Record<number, ExportFailureKind>> = Object.freeze({
  400: 'invalid',
  401: 'session',
  403: 'forbidden',
  404: 'empty',
  429: 'rate',
  500: 'server',
  502: 'unavailable',
  503: 'unavailable',
  504: 'unavailable',
})

/** Mesma URL que os links da ficha usavam antes desta story. */
export function exportDownloadUrl(petId: string, format: ExportFormat): string {
  return `/api/lab/export?petId=${petId}&format=${format}`
}

/** Tipo do aviso pelo status; qualquer status fora da tabela é `unexpected`. */
export function exportFailureKind(status: number): ExportFailureKind {
  return Object.hasOwn(FAILURE_BY_STATUS, status) ? FAILURE_BY_STATUS[status] : 'unexpected'
}

/** `Content-Type` do formato pedido (tipo de mídia sem diferença de maiúsculas; parâmetros ignorados). */
export function isExpectedExportContentType(contentType: string | null, format: ExportFormat): boolean {
  const mediaType = (contentType ?? '').split(';')[0].trim().toLowerCase()
  return mediaType === (format === 'csv' ? 'text/csv' : XLSX_MEDIA_TYPE)
}

function rawFilename(contentDisposition: string): string | null {
  const extended = /(?:^|;)\s*filename\*\s*=\s*UTF-8''([^;]*)/i.exec(contentDisposition)
  if (extended) {
    try {
      return decodeURIComponent(extended[1].trim())
    } catch {
      // `%` malformado: o filename* é ignorado.
    }
  }
  const quoted = /(?:^|;)\s*filename\s*=\s*"([^"]*)"/i.exec(contentDisposition)
  if (quoted) return quoted[1]
  const bare = /(?:^|;)\s*filename\s*=\s*([^;]*)/i.exec(contentDisposition)
  return bare ? bare[1].trim() : null
}

/**
 * Nome do arquivo a partir de `Content-Disposition`, higienizado; reserva `resultados.<formato pedido>`.
 * Vai só para o atributo `download`: contém o nome do paciente e nunca é mostrado nem registrado.
 */
export function exportFilename(contentDisposition: string | null, format: ExportFormat): string {
  const fallback = `resultados.${format}`
  const raw = contentDisposition ? rawFilename(contentDisposition) : null
  if (raw === null) return fallback
  const lastSegment = raw.slice(Math.max(raw.lastIndexOf('/'), raw.lastIndexOf('\\')) + 1)
  const safe = lastSegment.replace(/[^A-Za-z0-9._-]/gu, '_').replace(/^\.+/, '')
  const extension = `.${format}`
  if (!safe.endsWith(extension) || safe.length > MAX_FILENAME_LENGTH) return fallback
  return /[A-Za-z0-9]/.test(safe.slice(0, -extension.length)) ? safe : fallback
}

export interface ExportClickLike {
  button: number
  ctrlKey: boolean
  metaKey: boolean
  shiftKey: boolean
  altKey: boolean
  defaultPrevented: boolean
}

/** Só o clique simples (botão principal, sem modificador, não cancelado) vira download por `fetch`. */
export function shouldInterceptExportClick(event: ExportClickLike): boolean {
  return event.button === 0
    && !event.ctrlKey
    && !event.metaKey
    && !event.shiftKey
    && !event.altKey
    && !event.defaultPrevented
}

export interface ExportResponseLike {
  status: number
  headers: { get(name: string): string | null }
  blob(): Promise<Blob>
}

export type ExportFetcher = (url: string, init: { signal: AbortSignal }) => Promise<ExportResponseLike>

/** Inteiro positivo em forma canônica: só dígitos, sem sinal, sem zero à esquerda. */
const POSITIVE_INTEGER = /^[1-9][0-9]*$/
/** Forma exata que a rota monta em `X-Export-Truncated`. */
const TRUNCATED_HEADER = /^total=([0-9]+); limit=([0-9]+)$/

/** Inteiro positivo seguro do texto inteiro, ou null. */
function positiveInteger(value: string): number | null {
  if (!POSITIVE_INTEGER.test(value)) return null
  const parsed = Number(value)
  return Number.isSafeInteger(parsed) ? parsed : null
}

/** `X-Export-Truncated` válido: `total` maior que `limit` e `limit` de 2 para cima (D3). */
function parseTruncated(value: string | null): { total: number; limit: number } | null {
  const match = value === null ? null : TRUNCATED_HEADER.exec(value)
  if (match === null) return null
  const total = positiveInteger(match[1])
  const limit = positiveInteger(match[2])
  if (total === null || limit === null || limit < 2 || total <= limit) return null
  return { total, limit }
}

function truncatedSentence(total: number, limit: number): string {
  const older = total - limit
  return older === 1
    ? `Só entraram os ${limit} laudos mais recentes de ${total} (pela data de envio); o mais antigo ficou de fora e continua no histórico completo.`
    : `Só entraram os ${limit} laudos mais recentes de ${total} (pela data de envio); os ${older} mais antigos ficaram de fora e continuam no histórico completo.`
}

function skippedSentence(skipped: number, limit: number | null): string {
  if (limit === null) {
    return skipped === 1
      ? '1 laudo concluído não pôde ser lido pelo sistema e ficou de fora. Confira esse laudo antes de usar o arquivo.'
      : `${skipped} laudos concluídos não puderam ser lidos pelo sistema e ficaram de fora. Confira esses laudos antes de usar o arquivo.`
  }
  return skipped === 1
    ? `Dos ${limit}, 1 não pôde ser lido pelo sistema e também ficou de fora. Confira esse laudo antes de usar o arquivo.`
    : `Dos ${limit}, ${skipped} não puderam ser lidos pelo sistema e também ficaram de fora. Confira esses laudos antes de usar o arquivo.`
}

/** REL-FIX-111 (B-78): texto fixo do aviso de arquivo parcial a partir dos cabeçalhos X-Export-*, ou null (ausente ou inválido). */
export function exportPartialNotice(headers: { get(name: string): string | null }): string | null {
  const truncated = parseTruncated(headers.get('x-export-truncated'))
  const skippedRaw = headers.get('x-export-skipped')
  let skipped = skippedRaw === null ? null : positiveInteger(skippedRaw)
  // D8: com corte, os ilegíveis são contados dentro dos `limit` lidos; `limit` ou mais é inválido.
  if (truncated !== null && skipped !== null && skipped >= truncated.limit) skipped = null
  if (truncated === null && skipped === null) return null
  const parts = [truncated === null ? 'Arquivo pronto, mas incompleto.' : 'Arquivo pronto, mas parcial.']
  if (truncated !== null) parts.push(truncatedSentence(truncated.total, truncated.limit))
  if (skipped !== null) parts.push(skippedSentence(skipped, truncated === null ? null : truncated.limit))
  parts.push('Se o download não aparecer, tente de novo.')
  return parts.join(' ')
}

export type ExportDownloadResult =
  | { ok: true; blob: Blob; filename: string; partialNotice?: string }
  | { ok: false; kind: ExportFailureKind; message: string }
  | { ok: false; kind: 'aborted' }

const ABORTED: ExportDownloadResult = Object.freeze({ ok: false, kind: 'aborted' }) as ExportDownloadResult

function failure(kind: ExportFailureKind): ExportDownloadResult {
  return { ok: false, kind, message: EXPORT_MESSAGES[kind] }
}

async function fetchExport(fetcher: ExportFetcher, url: string, format: ExportFormat, signal: AbortSignal): Promise<ExportDownloadResult> {
  let response: ExportResponseLike
  try {
    response = await fetcher(url, { signal })
  } catch {
    return signal.aborted ? ABORTED : failure('network')
  }
  if (signal.aborted) return ABORTED
  if (response.status !== 200) return failure(exportFailureKind(response.status))
  if (!isExpectedExportContentType(response.headers.get('content-type'), format)) return failure('unexpected')
  let blob: Blob
  try {
    blob = await response.blob()
  } catch {
    return signal.aborted ? ABORTED : failure('network')
  }
  if (signal.aborted) return ABORTED
  const filename = exportFilename(response.headers.get('content-disposition'), format)
  // D6: a chave só existe quando há aviso (sem aviso, o resultado é o de antes, sem `undefined`).
  const partialNotice = exportPartialNotice(response.headers)
  return partialNotice === null ? { ok: true, blob, filename } : { ok: true, blob, filename, partialNotice }
}

/**
 * Baixa o arquivo. Nunca rejeita: devolve o blob e o nome, uma falha com texto fixo da tabela,
 * ou `aborted` (sem texto) quando o sinal foi abortado.
 */
export async function runExportDownload(input: {
  fetcher: ExportFetcher
  url: string
  format: ExportFormat
  signal: AbortSignal
}): Promise<ExportDownloadResult> {
  try {
    return await fetchExport(input.fetcher, input.url, input.format, input.signal)
  } catch {
    return input.signal.aborted ? ABORTED : failure('unexpected')
  }
}

export interface DownloadLinkLike {
  href: string
  download: string
  click(): void
  remove(): void
}

function clickTemporaryLink<L extends DownloadLinkLike>(
  doc: { createElement(tag: 'a'): L; body: { appendChild(node: L): unknown } },
  url: string,
  filename: string,
) {
  const link = doc.createElement('a')
  link.href = url
  link.download = filename
  doc.body.appendChild(link)
  try {
    link.click()
  } finally {
    link.remove()
  }
}

/**
 * Dispara o download do blob por um link temporário e agenda a revogação da URL depois do clique.
 * Devolve o texto `success`, ou `unexpected` se algum passo lançar (a URL criada é revogada na hora).
 */
export function triggerBlobDownload<L extends DownloadLinkLike>(input: {
  blob: Blob
  filename: string
  doc: { createElement(tag: 'a'): L; body: { appendChild(node: L): unknown } }
  urls: { createObjectURL(blob: Blob): string; revokeObjectURL(url: string): void }
  schedule: (fn: () => void, ms: number) => unknown
}): string {
  let url: string | null = null
  try {
    url = input.urls.createObjectURL(input.blob)
    const created = url
    clickTemporaryLink(input.doc, created, input.filename)
    input.schedule(() => input.urls.revokeObjectURL(created), EXPORT_REVOKE_DELAY_MS)
    return EXPORT_MESSAGES.success
  } catch {
    if (url !== null) revokeQuietly(input.urls, url)
    return EXPORT_MESSAGES.unexpected
  }
}

function revokeQuietly(urls: { revokeObjectURL(url: string): void }, url: string) {
  try {
    urls.revokeObjectURL(url)
  } catch {
    // Nada a fazer: a URL some quando a página fecha.
  }
}
