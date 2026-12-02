'use client'

/**
 * Worker do Tesseract compartilhado pela extração local de PDF escaneado e de
 * foto (LAB-ING-002, AC6): idioma `por`, `LSTM_ONLY`, assets same-origin em
 * `/vendor/tesseract`, `PSM.AUTO`, `preserve_interword_spaces`, progresso e
 * cancelamento por `AbortSignal` (cancelar encerra o worker).
 */

export interface LocalPdfExtractionProgress {
  phase: 'reading' | 'text' | 'ocr-loading' | 'ocr' | 'preprocessing'
  current: number
  total: number
  message: string
}

export interface ExtractOptions {
  signal?: AbortSignal
  onProgress?: (progress: LocalPdfExtractionProgress) => void
}

export function assertNotAborted(signal?: AbortSignal) {
  if (signal?.aborted) throw new DOMException('Operação cancelada', 'AbortError')
}

type TesseractModule = typeof import('tesseract.js')
type TesseractWorker = Awaited<ReturnType<TesseractModule['createWorker']>>

export interface LocalOcrSession {
  worker: TesseractWorker
  /** Encerra o worker (idempotente). Chamar sempre em `finally`. */
  dispose: () => Promise<void>
}

export async function openLocalOcrSession(
  options: ExtractOptions,
  totalPages: number,
): Promise<LocalOcrSession> {
  options.onProgress?.({ phase: 'ocr-loading', current: 0, total: totalPages, message: 'Preparando OCR local…' })
  const { createWorker, OEM, PSM } = await import('tesseract.js')
  assertNotAborted(options.signal)
  let workerTerminated = false
  const worker = await createWorker('por', OEM.LSTM_ONLY, {
    workerPath: '/vendor/tesseract/worker.min.js',
    corePath: '/vendor/tesseract/core',
    langPath: '/vendor/tesseract/lang',
    logger(message) {
      if (message.status !== 'recognizing text') return
      options.onProgress?.({
        phase: 'ocr', current: Math.max(0, message.progress), total: 1,
        message: `Reconhecendo texto localmente… ${Math.round(message.progress * 100)}%`,
      })
    },
  })

  const terminateWorker = () => {
    if (workerTerminated) return
    workerTerminated = true
    void worker.terminate()
  }
  options.signal?.addEventListener('abort', terminateWorker, { once: true })

  try {
    await worker.setParameters({
      tessedit_pageseg_mode: PSM.AUTO,
      preserve_interword_spaces: '1',
    })
    assertNotAborted(options.signal)
  } catch (reason) {
    options.signal?.removeEventListener('abort', terminateWorker)
    if (!workerTerminated) {
      workerTerminated = true
      await worker.terminate()
    }
    throw reason
  }

  return {
    worker,
    async dispose() {
      options.signal?.removeEventListener('abort', terminateWorker)
      if (!workerTerminated) {
        workerTerminated = true
        await worker.terminate()
      }
    },
  }
}
