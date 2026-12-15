'use client'

import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { Download } from 'lucide-react'
import {
  EXPORT_MESSAGES,
  exportDownloadUrl,
  runExportDownload,
  shouldInterceptExportClick,
  triggerBlobDownload,
  type ExportFormat,
} from '@/lib/lab/export-download'

type Notice = { text: string; warning: boolean }

const NEUTRAL_CLASS = 'mt-2 text-xs text-slate-600 dark:text-science-200'
const WARNING_CLASS = 'mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300'

const fetchExport = (url: string, init: { signal: AbortSignal }) => fetch(url, init)

/**
 * LAB-FIX-016 (B-41): "Baixar CSV" e "Baixar Excel" da ficha do paciente. Os links mantêm o
 * `href` de sempre (sem JavaScript, com modificador ou botão do meio, o comportamento é o nativo);
 * no clique simples o arquivo é baixado por `fetch` e qualquer falha vira um aviso de texto fixo
 * na região de status, sem sair da ficha. O nome do arquivo vai só para o atributo `download`.
 */
export function ExportDownloadLinks({ petId }: { petId: string }) {
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)
  const busyRef = useRef(false)
  const controllerRef = useRef<AbortController | null>(null)

  useEffect(() => () => {
    controllerRef.current?.abort()
  }, [])

  async function download(format: ExportFormat) {
    busyRef.current = true
    setBusy(true)
    setNotice({ text: EXPORT_MESSAGES.progress, warning: false })
    const controller = new AbortController()
    controllerRef.current = controller
    try {
      const result = await runExportDownload({
        fetcher: fetchExport,
        url: exportDownloadUrl(petId, format),
        format,
        signal: controller.signal,
      })
      if (controller.signal.aborted) return
      if (!result.ok) {
        if (result.kind !== 'aborted') setNotice({ text: EXPORT_MESSAGES[result.kind], warning: true })
        return
      }
      const text = triggerBlobDownload<HTMLAnchorElement>({
        blob: result.blob,
        filename: result.filename,
        doc: document,
        urls: URL,
        schedule: (fn, ms) => window.setTimeout(fn, ms),
      })
      // REL-FIX-111 (B-78): arquivo parcial entregue troca "Arquivo pronto" pelo aviso, na mesma
      // região; se o download local falhou, vale o texto de falha e o aviso não aparece.
      const partial = text === EXPORT_MESSAGES.success ? result.partialNotice : undefined
      setNotice(partial === undefined ? { text, warning: text !== EXPORT_MESSAGES.success } : { text: partial, warning: true })
    } finally {
      if (!controller.signal.aborted) {
        controllerRef.current = null
        busyRef.current = false
        setBusy(false)
      }
    }
  }

  function handleClick(event: MouseEvent<HTMLAnchorElement>, format: ExportFormat) {
    if (!shouldInterceptExportClick(event)) return
    event.preventDefault()
    if (busyRef.current) return
    void download(format)
  }

  return (
    <div className="sm:max-w-md">
      <div className="flex flex-wrap gap-2">
        <a
          href={exportDownloadUrl(petId, 'csv')}
          aria-disabled={busy ? 'true' : undefined}
          onClick={(event) => handleClick(event, 'csv')}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-science-100"
        >
          <Download className="h-4 w-4" aria-hidden />
          Baixar CSV
        </a>
        <a
          href={exportDownloadUrl(petId, 'xlsx')}
          aria-disabled={busy ? 'true' : undefined}
          onClick={(event) => handleClick(event, 'xlsx')}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800"
        >
          <Download className="h-4 w-4" aria-hidden />
          Baixar Excel
        </a>
      </div>
      <div
        role="status"
        aria-live="polite"
        className={notice === null ? undefined : notice.warning ? WARNING_CLASS : NEUTRAL_CLASS}
      >
        {notice?.text ?? ''}
      </div>
    </div>
  )
}
