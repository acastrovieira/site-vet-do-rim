'use client'

import { parseLocalLabText } from './text-parser.ts'
import type { LocalExtractionDraft } from './types.ts'
import {
  assertNotAborted,
  openLocalOcrSession,
  type ExtractOptions,
} from './ocr-worker.client.ts'
import {
  PDF_MAX_OCR_PAGES,
  PDF_MAX_PAGES,
  PdfExtractionError,
} from './pdf-extraction-error.ts'

export type { LocalPdfExtractionProgress } from './ocr-worker.client.ts'

const MAX_PDF_BYTES = 10 * 1024 * 1024
const MAX_CANVAS_PIXELS = 2_500_000
const MIN_DIGITAL_TEXT_CHARS = 40

function textItemLines(items: readonly unknown[]) {
  const positioned = items
    .filter((item): item is { str: string; transform: number[]; width?: number } => {
      if (!item || typeof item !== 'object') return false
      const candidate = item as { str?: unknown; transform?: unknown }
      return typeof candidate.str === 'string'
        && Array.isArray(candidate.transform)
        && candidate.transform.length >= 6
    })
    .map((item) => ({
      text: item.str.trim(),
      x: Number(item.transform[4]) || 0,
      y: Number(item.transform[5]) || 0,
    }))
    .filter((item) => item.text)
    .sort((a, b) => Math.abs(b.y - a.y) > 2 ? b.y - a.y : a.x - b.x)

  const lines: Array<{ y: number; parts: Array<{ x: number; text: string }> }> = []
  for (const item of positioned) {
    const line = lines.find((candidate) => Math.abs(candidate.y - item.y) <= 2)
    if (line) line.parts.push({ x: item.x, text: item.text })
    else lines.push({ y: item.y, parts: [{ x: item.x, text: item.text }] })
  }

  return lines
    .sort((a, b) => b.y - a.y)
    .map((line) => line.parts.sort((a, b) => a.x - b.x).map((part) => part.text).join(' '))
    .join('\n')
}

export async function extractLocalDraftFromPdf(
  file: File,
  options: ExtractOptions = {},
): Promise<LocalExtractionDraft> {
  if (file.type !== 'application/pdf') throw new PdfExtractionError('PDF_NOT_PDF')
  if (file.size <= 0 || file.size > MAX_PDF_BYTES) throw new PdfExtractionError('PDF_TOO_LARGE')
  assertNotAborted(options.signal)
  options.onProgress?.({ phase: 'reading', current: 0, total: 1, message: 'Abrindo PDF no dispositivo…' })

  const bytes = new Uint8Array(await file.arrayBuffer())
  const isPdfSignature = bytes.length >= 5
    && bytes[0] === 0x25
    && bytes[1] === 0x50
    && bytes[2] === 0x44
    && bytes[3] === 0x46
    && bytes[4] === 0x2d
  if (!isPdfSignature) {
    throw new PdfExtractionError('PDF_INVALID_SIGNATURE')
  }

  const pdfjs = await import('pdfjs-dist')
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url,
  ).toString()

  const loadingTask = pdfjs.getDocument({
    data: bytes,
    enableXfa: false,
    disableRange: true,
    disableStream: true,
    disableAutoFetch: true,
  })
  const pdf = await loadingTask.promise

  try {
    if (pdf.numPages < 1 || pdf.numPages > PDF_MAX_PAGES) {
      throw new PdfExtractionError('PDF_PAGE_COUNT')
    }

    const digitalPages: string[] = []
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      assertNotAborted(options.signal)
      options.onProgress?.({
        phase: 'text', current: pageNumber, total: pdf.numPages,
        message: `Lendo texto da página ${pageNumber} de ${pdf.numPages}…`,
      })
      const page = await pdf.getPage(pageNumber)
      const content = await page.getTextContent()
      digitalPages.push(textItemLines(content.items))
      page.cleanup()
    }

    const digitalDraft = parseLocalLabText(digitalPages, 'pdf-text')
    const digitalCharacterCount = digitalPages.join('').replace(/\s/g, '').length
    if (digitalCharacterCount >= MIN_DIGITAL_TEXT_CHARS && digitalDraft.items.length > 0) {
      return digitalDraft
    }

    if (pdf.numPages > PDF_MAX_OCR_PAGES) {
      throw new PdfExtractionError('PDF_SCANNED_TOO_MANY_PAGES')
    }

    const ocr = await openLocalOcrSession(options, pdf.numPages)
    const { worker } = ocr

    try {
      const ocrPages: string[] = []

      for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
        assertNotAborted(options.signal)
        options.onProgress?.({
          phase: 'ocr', current: pageNumber - 1, total: pdf.numPages,
          message: `OCR local na página ${pageNumber} de ${pdf.numPages}…`,
        })
        const page = await pdf.getPage(pageNumber)
        const base = page.getViewport({ scale: 1 })
        const scale = Math.max(1, Math.min(2, Math.sqrt(MAX_CANVAS_PIXELS / (base.width * base.height))))
        const viewport = page.getViewport({ scale })
        const canvas = document.createElement('canvas')
        canvas.width = Math.ceil(viewport.width)
        canvas.height = Math.ceil(viewport.height)
        const context = canvas.getContext('2d', { alpha: false })
        if (!context) throw new PdfExtractionError('PDF_OCR_CANVAS_UNAVAILABLE')
        await page.render({ canvas, canvasContext: context, viewport }).promise
        const recognition = await worker.recognize(canvas)
        ocrPages.push(recognition.data.text)
        canvas.width = 1
        canvas.height = 1
        page.cleanup()
      }

      assertNotAborted(options.signal)
      return parseLocalLabText(ocrPages, 'ocr')
    } finally {
      await ocr.dispose()
    }
  } finally {
    await loadingTask.destroy()
  }
}
