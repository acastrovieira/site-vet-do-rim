'use client'

import { parseLocalLabText } from './text-parser.ts'
import type { LocalExtractionDraft } from './types.ts'
import {
  assertNotAborted,
  openLocalOcrSession,
  type ExtractOptions,
} from './ocr-worker.client.ts'
import {
  isAbortError,
  MAX_EVIDENCE_PIXELS,
  MAX_OCR_IMAGE_PIXELS,
  PHOTO_PDF_FILE_NAME,
  PhotoIntakeError,
  SANITIZED_JPEG_QUALITY,
  scaleToPixelBudget,
  stripJpegMetadata,
  validatePhotoFile,
} from './photo-intake.ts'
import { preprocessForOcr } from './photo-preprocess.ts'
import { applyPhotoOcrConfidence, ocrLinesFromBlocks } from './photo-confidence.ts'

/**
 * LAB-ING-002: foto do laudo → cópia sanitizada → OCR local e `original.pdf`.
 *
 * Ordem obrigatória (AC3): validar assinatura, tamanho e dimensões pelo
 * cabeçalho; decodificar com a orientação EXIF aplicada nos pixels;
 * reencodar em JPEG (canvas); remover segmentos de metadados (trava "a").
 * Só a cópia sanitizada é exibida, entregue ao OCR e embutida no PDF, que
 * passa pela trava "b" antes de existir como arquivo para envio.
 *
 * Nenhuma função aqui lê o nome do arquivo, registra logs ou chama a rede.
 */

export interface PreparedPhoto {
  /** JPEG reencodado e sem metadados: o único que a tela exibe e o OCR lê. */
  sanitizedImage: Blob
  width: number
  height: number
  /** `original.pdf` com a cópia sanitizada, já aprovado pela trava "b". */
  pdfFile: File
}

function releaseCanvas(canvas: HTMLCanvasElement) {
  canvas.width = 1
  canvas.height = 1
}

async function decodeWithOrientation(blob: Blob): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(blob, { imageOrientation: 'from-image' })
  } catch {
    throw new PhotoIntakeError('PHOTO_DECODE_FAILED')
  }
}

function canvasToJpeg(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new PhotoIntakeError('PHOTO_ENCODE_FAILED'))),
      'image/jpeg',
      SANITIZED_JPEG_QUALITY,
    )
  })
}

/** Valida, sanitiza e monta o PDF. Lança `PhotoIntakeError` com código fixo. */
export async function preparePhotoEvidence(file: Blob, signal?: AbortSignal): Promise<PreparedPhoto> {
  const validation = await validatePhotoFile(file)
  if (!validation.ok || !validation.bytes) {
    throw new PhotoIntakeError(validation.ok ? 'PHOTO_CORRUPT' : validation.code)
  }
  assertNotAborted(signal)

  const bitmap = await decodeWithOrientation(
    new Blob([validation.bytes as BlobPart], { type: validation.kind === 'jpeg' ? 'image/jpeg' : 'image/png' }),
  )
  const canvas = document.createElement('canvas')
  let sanitizedBytes: Uint8Array
  let target: { width: number; height: number }
  try {
    target = scaleToPixelBudget(bitmap.width, bitmap.height, MAX_EVIDENCE_PIXELS)
    canvas.width = target.width
    canvas.height = target.height
    const context = canvas.getContext('2d', { alpha: false })
    if (!context) throw new PhotoIntakeError('PHOTO_ENCODE_FAILED')
    // Fundo branco: PNG com transparência não vira preto no JPEG.
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, target.width, target.height)
    context.drawImage(bitmap, 0, 0, target.width, target.height)
    const encoded = await canvasToJpeg(canvas)
    sanitizedBytes = stripJpegMetadata(new Uint8Array(await encoded.arrayBuffer()))
  } catch (reason) {
    if (reason instanceof PhotoIntakeError || isAbortError(reason)) throw reason
    throw new PhotoIntakeError('PHOTO_ENCODE_FAILED')
  } finally {
    bitmap.close()
    releaseCanvas(canvas)
  }
  assertNotAborted(signal)

  const { buildSanitizedPhotoPdf } = await import('./photo-pdf.ts')
  const pdfBytes = await buildSanitizedPhotoPdf(sanitizedBytes)
  assertNotAborted(signal)

  return {
    sanitizedImage: new Blob([sanitizedBytes as BlobPart], { type: 'image/jpeg' }),
    width: target.width,
    height: target.height,
    pdfFile: new File([pdfBytes as BlobPart], PHOTO_PDF_FILE_NAME, { type: 'application/pdf' }),
  }
}

/**
 * OCR local da cópia sanitizada (AC6): mesmo worker, mesmo parser, uma
 * página. A imagem entregue ao Tesseract é reduzida ao teto de pixels e
 * pré-processada (cinza, contraste, inclinação); esse derivado só existe em
 * memória e é descartado ao fim.
 */
export async function extractLocalDraftFromImage(
  sanitizedImage: Blob,
  options: ExtractOptions = {},
): Promise<LocalExtractionDraft> {
  assertNotAborted(options.signal)
  options.onProgress?.({ phase: 'preprocessing', current: 0, total: 1, message: 'Preparando a foto para leitura…' })

  const bitmap = await decodeWithOrientation(sanitizedImage)
  const canvas = document.createElement('canvas')
  try {
    const target = scaleToPixelBudget(bitmap.width, bitmap.height, MAX_OCR_IMAGE_PIXELS)
    canvas.width = target.width
    canvas.height = target.height
    const context = canvas.getContext('2d', { alpha: false, willReadFrequently: true })
    if (!context) throw new PhotoIntakeError('PHOTO_ENCODE_FAILED')
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, target.width, target.height)
    context.drawImage(bitmap, 0, 0, target.width, target.height)
    bitmap.close()
    const pixels = context.getImageData(0, 0, target.width, target.height)
    const processed = preprocessForOcr(pixels.data, target.width, target.height)
    context.putImageData(new ImageData(processed.rgba as Uint8ClampedArray<ArrayBuffer>, target.width, target.height), 0, 0)
    assertNotAborted(options.signal)

    const ocr = await openLocalOcrSession(options, 1)
    try {
      options.onProgress?.({ phase: 'ocr', current: 0, total: 1, message: 'OCR local da foto…' })
      const recognition = await ocr.worker.recognize(canvas, {}, { text: true, blocks: true })
      assertNotAborted(options.signal)
      const parsed = parseLocalLabText([recognition.data.text], 'ocr')
      // O aviso genérico de OCR do parser fala em "PDF"; na foto vale o aviso
      // fixo da revisão (AC8), que manda conferir com a foto.
      const draft = { ...parsed, warnings: parsed.warnings.filter((warning) => !warning.startsWith('O texto veio de OCR local')) }
      return applyPhotoOcrConfidence(draft, ocrLinesFromBlocks(recognition.data.blocks))
    } finally {
      await ocr.dispose()
    }
  } catch (reason) {
    if (reason instanceof PhotoIntakeError || isAbortError(reason)) throw reason
    if (options.signal?.aborted) throw new DOMException('Operação cancelada', 'AbortError')
    throw new PhotoIntakeError('PHOTO_OCR_FAILED')
  } finally {
    try { bitmap.close() } catch { /* já fechado */ }
    releaseCanvas(canvas)
  }
}
