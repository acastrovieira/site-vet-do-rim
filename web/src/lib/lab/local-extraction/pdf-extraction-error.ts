/**
 * REL-FIX-023 (B-60): mensagens da leitura local do PDF. O extrator
 * (`pdf-extractor.client.ts`) lança só `PdfExtractionError` com código; a tela
 * mostra o texto da tabela, o de cancelamento ou um texto fixo. O texto de
 * erro de terceiros (pdf.js, tesseract, navegador) nunca é repassado.
 */

/** Limite de páginas do PDF (condição e mensagem usam o mesmo valor). */
export const PDF_MAX_PAGES = 20
/** Limite de páginas para OCR local de PDF escaneado. */
export const PDF_MAX_OCR_PAGES = 10

export type PdfExtractionErrorCode =
  | 'PDF_NOT_PDF'
  | 'PDF_TOO_LARGE'
  | 'PDF_INVALID_SIGNATURE'
  | 'PDF_PAGE_COUNT'
  | 'PDF_SCANNED_TOO_MANY_PAGES'
  | 'PDF_OCR_CANVAS_UNAVAILABLE'

export const PDF_EXTRACTION_ERROR_MESSAGES: Readonly<Record<PdfExtractionErrorCode, string>> = {
  PDF_NOT_PDF: 'Apenas arquivos PDF são aceitos.',
  PDF_TOO_LARGE: 'O PDF deve ter no máximo 10 MB.',
  PDF_INVALID_SIGNATURE: 'O arquivo selecionado não possui assinatura PDF válida.',
  PDF_PAGE_COUNT: `O PDF deve ter entre 1 e ${PDF_MAX_PAGES} páginas.`,
  PDF_SCANNED_TOO_MANY_PAGES: `O PDF parece escaneado. O OCR local aceita até ${PDF_MAX_OCR_PAGES} páginas por vez.`,
  PDF_OCR_CANVAS_UNAVAILABLE: 'Não foi possível preparar a página para OCR.',
}

/** Texto fixo para qualquer falha que não seja da tabela nem cancelamento (D2). */
export const PDF_EXTRACTION_UNKNOWN_MESSAGE = 'Não foi possível ler este PDF neste aparelho. Tente de novo ou lance o exame manualmente, mais abaixo nesta página.'

export const PDF_EXTRACTION_CANCELLED_MESSAGE = 'Extração cancelada. O PDF não foi alterado.'

function tableMessage(code: string) {
  return Object.hasOwn(PDF_EXTRACTION_ERROR_MESSAGES, code)
    ? PDF_EXTRACTION_ERROR_MESSAGES[code as PdfExtractionErrorCode]
    : null
}

/** Erro controlado do extrator de PDF: a mensagem vem da tabela, pelo código. */
export class PdfExtractionError extends Error {
  readonly code: PdfExtractionErrorCode

  constructor(code: PdfExtractionErrorCode) {
    super(tableMessage(code) ?? PDF_EXTRACTION_UNKNOWN_MESSAGE)
    this.name = 'PdfExtractionError'
    this.code = code
  }
}

/**
 * Decide o que a tela mostra quando a leitura do PDF falha. A classe
 * controlada é reconhecida só por `instanceof`; cancelamento segue a regra de
 * hoje (`DOMException` com nome `AbortError`, D3); todo o resto recebe o texto
 * fixo, sem nada do erro original.
 */
export function pdfExtractionFailure(reason: unknown): { cancelled: boolean; message: string } {
  if (reason instanceof DOMException && reason.name === 'AbortError') {
    return { cancelled: true, message: PDF_EXTRACTION_CANCELLED_MESSAGE }
  }
  if (reason instanceof PdfExtractionError) {
    const message = tableMessage(reason.code)
    if (message !== null) return { cancelled: false, message }
  }
  return { cancelled: false, message: PDF_EXTRACTION_UNKNOWN_MESSAGE }
}
