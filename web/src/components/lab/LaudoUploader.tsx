'use client'

import { useState, useCallback, useTransition, useEffect, useId, useRef } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import {
  decideAfterStatusCheck,
  fetchLaudoStatus,
  interpretParseLaudoOutcome,
  REANALYSIS_NOTICE_TEXT,
  reanalysisNoticeAfterFailure,
  type ReanalysisNotice,
} from '@/lib/lab/laudo-reanalysis'
import { invokeParseLaudo } from '@/lib/lab/parse-laudo-client'
import { assertPhotoPdfSafe, photoErrorMessage } from '@/lib/lab/local-extraction/photo-intake'
import { localReviewPresentation, PHOTO_AI_UNAVAILABLE_TEXT } from '@/lib/lab/local-extraction/local-review'
import type { ResultadoIA } from '@/lib/lab/transform-laudo-data'
import type { HemogramaKey } from '@/lib/lab/reference-values'
import { LocalExtractionReview } from './LocalExtractionReview'
import { AiResultReview } from './AiResultReview'
import { useConfirm } from '@/components/ui/ConfirmDialog'
import {
  Upload, FileText, Loader2, CheckCircle2, AlertTriangle,
  ChevronDown, ChevronUp, Zap, FlaskConical, MessageCircle, ExternalLink,
  Camera, ImageIcon, ZoomIn, ZoomOut,
} from 'lucide-react'

/**
 * LAB-ING-002: foto já sanitizada (sem metadados) e o PDF gerado a partir
 * dela. A tela só conhece a cópia sanitizada; o arquivo original da câmera
 * não é exibido, lido pelo OCR nem enviado.
 */
interface PhotoEvidence {
  previewUrl: string
  image: Blob
  width: number
  height: number
}

const SUPPORT_HREF = `https://wa.me/5527997987058?text=${encodeURIComponent(
  'Ola! Tive uma falha ao processar um laudo no Lab Evolution e preciso de suporte. Nao enviarei dados do paciente por aqui.',
)}`

const GENERIC_UPLOAD_ERROR = 'Não foi possível enviar o PDF. Verifique sua conexão e tente novamente.'
const GENERIC_AI_ERROR = 'Não foi possível processar o laudo agora. Tente novamente em instantes.'
class LaudoUserError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'LaudoUserError'
  }
}

function ValueRow({ label, value, unit }: { label: string; value: number | null; unit?: string }) {
  return (
    <div className="flex items-center justify-between py-1.5 border-b border-slate-50 dark:border-white/5">
      <span className="text-xs text-slate-500 dark:text-science-200">{label}</span>
      <span className="text-xs font-semibold text-slate-800 dark:text-white">
        {value !== null ? `${value}${unit ? ` ${unit}` : ''}` : '—'}
      </span>
    </div>
  )
}

function reviewedUnit(result: ResultadoIA, key: HemogramaKey, legacyUnit: string) {
  // ITER-002: resultado da IA revisado traz a unidade informada pelo veterinário.
  const aiReviewedUnit = result.unidades?.[key]
  if (aiReviewedUnit) return aiReviewedUnit
  if (result.unidades) return ''
  if (!result.extracao_local?.reviewed) return legacyUnit
  return result.extracao_local.items.find((item) => item.parametro === key)?.unidade ?? ''
}

function Section({ title, children, defaultOpen = true }: {
  title: string; children: React.ReactNode; defaultOpen?: boolean
}) {
  const [open, setOpen] = useState(defaultOpen)
  const contentId = useId()
  return (
    <div className="bg-white dark:bg-white/5 rounded-xl border border-slate-100 dark:border-white/10 overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls={contentId}
        className="w-full flex items-center justify-between px-4 py-3 text-sm font-semibold text-slate-800 dark:text-white hover:bg-slate-50 dark:hover:bg-white/5 transition-colors"
      >
        {title}
        {open ? <ChevronUp className="h-4 w-4 text-slate-400" aria-hidden /> : <ChevronDown className="h-4 w-4 text-slate-400" aria-hidden />}
      </button>
      {open && <div id={contentId} className="px-4 pb-4">{children}</div>}
    </div>
  )
}

/**
 * Upload de laudo PDF com extração local gratuita e análise por IA opcional.
 * STORY-403: UI Lab Evolution para laudos.
 */
export function LaudoUploader({ petId }: { petId: string }) {
  const [supabase] = useState(() => createClient())
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [dragActive, setDragActive] = useState(false)
  const [pdfUrl, setPdfUrl] = useState<string | null>(null)
  const [pdfFile, setPdfFile] = useState<File | null>(null)
  const [status, setStatus] = useState<'idle' | 'uploading' | 'saving' | 'analyzing' | 'done' | 'error'>('idle')
  const [result, setResult] = useState<ResultadoIA | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [aiQuota, setAiQuota] = useState<{ used: number; limit: number } | null>(null)
  const [aiQuotaStatus, setAiQuotaStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [laudoId, setLaudoId] = useState<string | null>(null)
  const [cleanupBlocked, setCleanupBlocked] = useState(false)
  const [aiRetryBlocked, setAiRetryBlocked] = useState(false)
  // ITER-002 (AC10/AC11): resultado da IA aguardando revisão humana.
  const [aiReview, setAiReview] = useState<unknown>(null)
  const [aiReviewPendingElsewhere, setAiReviewPendingElsewhere] = useState(false)
  // A1: leitura descartada => laudo em `erro`; a extração local não se aplica.
  const [aiReadingRejected, setAiReadingRejected] = useState(false)
  // ITER-002.1 (AC8/AC10): aviso de cota da próxima tentativa e consulta do
  // estado real depois de desfecho desconhecido.
  const [retryNotice, setRetryNotice] = useState<ReanalysisNotice | null>(null)
  const [statusCheckAvailable, setStatusCheckAvailable] = useState(false)
  const operationInFlightRef = useRef(false)
  // ITER-005 (AC20): diálogo acessível no lugar de window.confirm, mesmo texto.
  const { askConfirmation, confirmDialog } = useConfirm()
  // LAB-ING-002: entrada por foto (imagem do dispositivo ou câmera).
  const [photo, setPhoto] = useState<PhotoEvidence | null>(null)
  const [photoError, setPhotoError] = useState<string | null>(null)
  const [photoPreparing, setPhotoPreparing] = useState(false)
  const [photoZoomed, setPhotoZoomed] = useState(false)
  const imageInputRef = useRef<HTMLInputElement>(null)
  const cameraInputRef = useRef<HTMLInputElement>(null)
  const presentation = localReviewPresentation(photo ? 'photo' : 'pdf', 'pdf-text')

  // Busca cota de IA do usuário
  useEffect(() => {
    let active = true

    async function fetchQuota() {
      try {
        const { data: { user }, error: authError } = await supabase.auth.getUser()
        if (authError || !user) {
          if (active) setAiQuotaStatus('error')
          return
        }

        const { data, error } = await supabase
          .from('profiles')
          .select('ai_quota_used, ai_quota_limit')
          .eq('id', user.id)
          .maybeSingle()

        if (error || !data) {
          if (active) setAiQuotaStatus('error')
          return
        }
        if (active) {
          setAiQuota({
            used: data.ai_quota_used ?? 0,
            limit: data.ai_quota_limit ?? 5
          })
          setAiQuotaStatus('ready')
        }
      } catch {
        if (active) setAiQuotaStatus('error')
      }
    }
    void fetchQuota()
    return () => { active = false }
  }, [supabase])

  const handleFile = useCallback(async (file: File) => {
    if (file.type !== 'application/pdf') {
      setErrorMsg('Apenas arquivos PDF são aceitos.')
      return
    }
    if (file.size <= 0 || file.size > 10 * 1024 * 1024) {
      setErrorMsg('Arquivo inválido ou muito grande. Máximo: 10 MB.')
      return
    }
    try {
      const header = new Uint8Array(await file.slice(0, 5).arrayBuffer())
      const hasPdfMagic = header.length === 5
        && header[0] === 0x25
        && header[1] === 0x50
        && header[2] === 0x44
        && header[3] === 0x46
        && header[4] === 0x2d
      if (!hasPdfMagic) {
        setErrorMsg('O arquivo selecionado não possui assinatura PDF válida.')
        return
      }
    } catch {
      setErrorMsg('Não foi possível validar a assinatura do PDF selecionado.')
      return
    }
    setErrorMsg(null)
    setPhoto(null)
    setPhotoError(null)
    setPdfFile(file)
    setPdfUrl(URL.createObjectURL(file))
    setLaudoId(null)
    setCleanupBlocked(false)
    setAiRetryBlocked(false)
    setAiReview(null)
    setAiReviewPendingElsewhere(false)
    setAiReadingRejected(false)
    setRetryNotice(null)
    setStatusCheckAvailable(false)
    setStatus('idle')
    setResult(null)
  }, [])

  /**
   * LAB-ING-002: valida pela assinatura, decodifica com a orientação aplicada,
   * reencoda sem metadados e monta o PDF (travas "a" e "b") antes de exibir.
   * Erros usam mensagens fixas; nada é registrado em log.
   */
  const handlePhotoFile = useCallback(async (file: File) => {
    if (operationInFlightRef.current) return
    setPhotoPreparing(true)
    setPhotoError(null)
    try {
      const { preparePhotoEvidence } = await import('@/lib/lab/local-extraction/image-extractor.client')
      const prepared = await preparePhotoEvidence(file)
      setErrorMsg(null)
      setPhoto({
        previewUrl: URL.createObjectURL(prepared.sanitizedImage),
        image: prepared.sanitizedImage,
        width: prepared.width,
        height: prepared.height,
      })
      setPhotoZoomed(false)
      setPdfFile(prepared.pdfFile)
      setPdfUrl(null)
      setLaudoId(null)
      setCleanupBlocked(false)
      setAiRetryBlocked(false)
      setAiReview(null)
      setAiReviewPendingElsewhere(false)
      setAiReadingRejected(false)
      setRetryNotice(null)
      setStatusCheckAvailable(false)
      setStatus('idle')
      setResult(null)
    } catch (reason) {
      setPhotoError(photoErrorMessage(reason, 'PHOTO_DECODE_FAILED'))
    } finally {
      setPhotoPreparing(false)
    }
  }, [])

  const clearPdf = useCallback(() => {
    setPhoto(null)
    setPhotoError(null)
    setPdfFile(null)
    setPdfUrl(null)
    setLaudoId(null)
    setCleanupBlocked(false)
    setAiRetryBlocked(false)
    setAiReview(null)
    setAiReviewPendingElsewhere(false)
    setAiReadingRejected(false)
    setRetryNotice(null)
    setStatusCheckAvailable(false)
    setResult(null)
    setStatus('idle')
  }, [])

  // Revoga a URL atual ao trocar o arquivo ou desmontar o componente.
  useEffect(() => {
    return () => {
      if (pdfUrl) URL.revokeObjectURL(pdfUrl)
    }
  }, [pdfUrl])

  // LAB-ING-002 (AC9): mesma regra para a cópia sanitizada da foto.
  const photoPreviewUrl = photo?.previewUrl ?? null
  useEffect(() => {
    return () => {
      if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl)
    }
  }, [photoPreviewUrl])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDragActive(false)
    const file = e.dataTransfer.files[0]
    if (file) void handleFile(file)
  }, [handleFile])

  /**
   * Desistencia deterministica de uma reserva (falha de upload ou fechamento
   * do fluxo antes da conclusao). Substitui o antigo rollback manual
   * (storage.remove + checagem de contagem) por uma unica chamada de API que
   * aciona private.abandon_laudo_upload (marca o laudo como 'abandonado' com
   * trilha auditavel) e a remocao do objeto de Storage com um cliente
   * service_role no servidor. Se a propria chamada de abandono falhar/for
   * ambigua, bloqueamos novo envio (fail-closed) em vez de arriscar reservas
   * orfas acumuladas sem conseguirmos confirmar o estado.
   */
  async function abandonReservation(reservedLaudoId: string) {
    try {
      const res = await fetch(`/api/laudos/${reservedLaudoId}/abandon`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
      })
      const body = await res.json().catch(() => null) as { ok?: boolean; storageCleanup?: string } | null
      if (!res.ok || !body?.ok || body.storageCleanup === 'unconfirmed') {
        setCleanupBlocked(true)
        return false
      }
      return true
    } catch {
      setCleanupBlocked(true)
      return false
    }
  }

  async function handleClearPdf() {
    if (isPending || operationInFlightRef.current) return
    // Laudo já lido pela IA fica salvo aguardando revisão (lista de laudos);
    // não há reserva a descartar.
    if (laudoId && !result && !aiReview && !aiReviewPendingElsewhere && !aiReadingRejected) {
      const confirmed = await askConfirmation({
        title: 'Trocar o arquivo enviado?',
        description: photo
          ? 'Esta foto já foi enviada. Ao trocar o arquivo, a reserva pendente será descartada e a foto removida. Deseja continuar?'
          : 'Este PDF já foi enviado. Ao trocar o arquivo, a reserva pendente será descartada e o PDF removido. Deseja continuar?',
        confirmLabel: 'Trocar arquivo',
      })
      if (!confirmed || operationInFlightRef.current) return
      operationInFlightRef.current = true
      setStatus('saving')
      const abandoned = await abandonReservation(laudoId)
      operationInFlightRef.current = false
      if (!abandoned) {
        setStatus('error')
        setErrorMsg('Não foi possível descartar o PDF com segurança. Recarregue a página antes de tentar novamente.')
        return
      }
    }
    clearPdf()
  }

  /** Etapa 1: reserva server-side do path canonico + upload do PDF ao Storage. */
  async function handleUpload() {
    if (!pdfFile || laudoId || cleanupBlocked || operationInFlightRef.current) return
    operationInFlightRef.current = true
    setErrorMsg(null)

    startTransition(async () => {
      let reservedLaudoId: string | null = null

      try {
        setStatus('uploading')

        // LAB-ING-002 (AC3, trava "b"): o PDF gerado da foto é conferido de
        // novo, nos bytes que vão ser enviados, antes de qualquer reserva.
        if (photo) {
          try {
            assertPhotoPdfSafe(new Uint8Array(await pdfFile.arrayBuffer()))
          } catch (reason) {
            throw new LaudoUserError(photoErrorMessage(reason, 'PHOTO_METADATA_IN_PDF'))
          }
        }

        // Etapa 1a: reserva server-side (contrato de Storage — ver
        // docs/architecture/drafts/laudos-ia/claim-finalize-contract.md,
        // secao 8). O browser NUNCA escolhe/gera o storage_path nem insere
        // diretamente em laudos_pdf.
        const reserveRes = await fetch('/api/laudos/reserve', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ pet_id: petId }),
        })
        const reserveBody = await reserveRes.json().catch(() => null) as {
          ok?: boolean
          laudoId?: string
          storagePath?: string
          bucket?: string
          error?: string
        } | null

        if (reserveRes.status === 401) {
          throw new LaudoUserError('Sessão expirada. Faça login novamente.')
        }
        if (!reserveRes.ok || !reserveBody?.ok || !reserveBody.laudoId || !reserveBody.storagePath) {
          throw new LaudoUserError(
            typeof reserveBody?.error === 'string' ? reserveBody.error : GENERIC_UPLOAD_ERROR,
          )
        }

        reservedLaudoId = reserveBody.laudoId
        const storagePath = reserveBody.storagePath
        const bucket = reserveBody.bucket ?? 'laudos'

        // Etapa 1b: upload direto ao Storage no path ja reservado. As policies
        // aditivas (migration 20260718120000) autorizam este INSERT apenas
        // porque existe uma reserva 'pendente' correspondente do proprio ator.
        setStatus('saving')
        const { error: uploadError } = await supabase.storage
          .from(bucket)
          .upload(storagePath, pdfFile, { contentType: 'application/pdf', upsert: false })

        if (uploadError) {
          await abandonReservation(reservedLaudoId)
          throw new LaudoUserError(GENERIC_UPLOAD_ERROR)
        }

        setLaudoId(reservedLaudoId)
        setStatus('done')
      } catch (err) {
        if (process.env.NODE_ENV !== 'production') {
          console.error('[LaudoUploader] upload failed', {
            type: err instanceof Error ? err.name : 'UnknownError',
          })
        }
        setErrorMsg(err instanceof LaudoUserError ? err.message : GENERIC_UPLOAD_ERROR)
        setStatus('error')
      } finally {
        operationInFlightRef.current = false
      }
    })
  }

  /**
   * ITER-002.1 (AC10): depois de desfecho desconhecido, consulta o estado
   * real do laudo no servidor antes de liberar nova tentativa. Chamado só
   * com `operationInFlightRef` já tomado (sem reentrância).
   */
  async function applyStatusCheck(reservedLaudoId: string, prefix?: string) {
    const decision = decideAfterStatusCheck(await fetchLaudoStatus(reservedLaudoId))
    const message = prefix ? `${prefix} ${decision.message}` : decision.message
    if (decision.kind === 'retry_allowed') {
      setAiRetryBlocked(false)
      setStatusCheckAvailable(false)
      setRetryNotice(decision.notice)
      setErrorMsg(message)
      setStatus('error')
    } else if (decision.kind === 'review') {
      setAiRetryBlocked(false)
      setStatusCheckAvailable(false)
      setAiReviewPendingElsewhere(true)
      setErrorMsg(message)
      setStatus('error')
    } else if (decision.kind === 'completed') {
      setAiRetryBlocked(true)
      setStatusCheckAvailable(false)
      setErrorMsg(message)
      setStatus('error')
    } else {
      // `processando`, leitura falhou ou estado desconhecido: continua bloqueado.
      setAiRetryBlocked(true)
      setStatusCheckAvailable(true)
      setErrorMsg(message)
      setStatus('error')
    }
    router.refresh()
  }

  async function handleCheckStatus() {
    if (!laudoId || operationInFlightRef.current) return
    operationInFlightRef.current = true
    try {
      await applyStatusCheck(laudoId)
    } finally {
      operationInFlightRef.current = false
    }
  }

  /** Etapa 2 (opcional): Aciona a análise por IA para laudo já salvo. */
  async function handleAnalyzeWithAI() {
    // LAB-ING-002 (AC12, D2): sem IA para laudo de foto. É UX, não controle de
    // acesso: o servidor não distingue o PDF gerado de foto.
    if (!presentation.offerAiAnalysis) return
    if (!laudoId || operationInFlightRef.current) return
    operationInFlightRef.current = true
    setErrorMsg(null)
    const reservedLaudoId = laudoId

    startTransition(async () => {
      try {
        setStatus('analyzing')
        // AC6/AC9: a tela só afirma o que o servidor confirmou.
        const outcome = interpretParseLaudoOutcome(await invokeParseLaudo(supabase, reservedLaudoId))

        if (outcome.kind === 'review') {
          // Única saída que conta análise (sucesso confirmado pelo servidor).
          setAiQuota((quota) => quota ? { ...quota, used: quota.used + 1 } : quota)
          setRetryNotice(null)
          setAiReview(outcome.data)
          setStatus('done')
          router.refresh()
          return
        }

        if (outcome.kind === 'unknown_outcome') {
          setAiRetryBlocked(true)
          await applyStatusCheck(reservedLaudoId, outcome.message)
          return
        }

        if (outcome.kind === 'awaiting_review') setAiReviewPendingElsewhere(true)
        if (outcome.kind === 'not_found' || outcome.kind === 'already_completed' || outcome.kind === 'session_expired') {
          setAiRetryBlocked(true)
        }
        if (outcome.kind === 'failure' || outcome.kind === 'attempts_exhausted' || outcome.kind === 'terminal') {
          setRetryNotice(reanalysisNoticeAfterFailure(outcome.quota))
        }
        setErrorMsg(outcome.message)
        setStatus('error')
        router.refresh()
      } catch (err) {
        if (process.env.NODE_ENV !== 'production') {
          console.error('[LaudoUploader] analysis failed', {
            type: err instanceof Error ? err.name : 'UnknownError',
          })
        }
        setErrorMsg(GENERIC_AI_ERROR)
        setStatus('error')
      } finally {
        operationInFlightRef.current = false
      }
    })
  }

  const isLocalResult = Boolean(result?.extracao_local?.reviewed)

  return (
    <div className="space-y-5">
      {/* Upload zone */}
      {!pdfFile ? (
        <>
        <div
          onDragOver={(e) => { e.preventDefault(); setDragActive(true) }}
          onDragLeave={() => setDragActive(false)}
          onDrop={handleDrop}
          className={`rounded-2xl border-2 border-dashed p-10 text-center transition-all duration-200 cursor-pointer ${dragActive ? 'border-brand-400 bg-brand-50 dark:bg-brand-500/10' : 'border-slate-200 dark:border-white/10 hover:border-brand-300 hover:bg-slate-50 dark:hover:bg-white/5'
            }`}
          role="button"
          tabIndex={0}
          aria-label="Área de upload de laudo PDF"
          onClick={() => document.getElementById('laudo-file-input')?.click()}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' && e.key !== ' ') return
            e.preventDefault()
            document.getElementById('laudo-file-input')?.click()
          }}
        >
          <Upload className="h-10 w-10 text-slate-300 dark:text-science-700 mx-auto mb-3" />
          <p className="font-semibold text-slate-700 dark:text-science-100 mb-1">Arraste o laudo PDF aqui</p>
          <p className="text-sm text-slate-400 dark:text-science-400 mb-4">ou clique para selecionar o arquivo</p>
          <span className="text-xs text-slate-300 dark:text-science-500">PDF · máx. 10 MB</span>
          <input
            id="laudo-file-input"
            type="file"
            accept="application/pdf"
            className="hidden"
            onChange={(e) => {
              const selected = e.target.files?.[0]
              if (selected) void handleFile(selected)
            }}
          />
        </div>

        {/* LAB-ING-002 (AC1): exame recebido como foto. Seletor nativo, sem getUserMedia. */}
        <div
          role="group"
          aria-labelledby="photo-intake-title"
          className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-white/5"
        >
          <p id="photo-intake-title" className="text-sm font-semibold text-slate-800 dark:text-science-100">
            Recebeu o exame como foto?
          </p>
          <p id="photo-intake-hint" className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-science-300">
            JPEG ou PNG · máx. 10 MB. A foto é lida neste aparelho, sem IA. Metadados da foto, como a localização, são removidos antes de exibir ou enviar.
          </p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              onClick={() => imageInputRef.current?.click()}
              disabled={photoPreparing}
              aria-describedby={photoError ? 'photo-intake-hint photo-intake-error' : 'photo-intake-hint'}
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/15 dark:bg-white/5 dark:text-science-100"
            >
              <ImageIcon className="h-4 w-4" aria-hidden />
              Escolher imagem do dispositivo
            </button>
            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              disabled={photoPreparing}
              aria-describedby={photoError ? 'photo-intake-hint photo-intake-error' : 'photo-intake-hint'}
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/15 dark:bg-white/5 dark:text-science-100"
            >
              <Camera className="h-4 w-4" aria-hidden />
              Tirar foto
            </button>
          </div>
          <input
            ref={imageInputRef}
            id="laudo-photo-input"
            type="file"
            accept="image/jpeg,image/png"
            aria-label="Imagem do laudo (JPEG ou PNG)"
            className="hidden"
            onChange={(e) => {
              const selected = e.target.files?.[0]
              e.target.value = ''
              if (selected) void handlePhotoFile(selected)
            }}
          />
          <input
            ref={cameraInputRef}
            id="laudo-camera-input"
            type="file"
            accept="image/jpeg,image/png"
            capture="environment"
            aria-label="Foto do laudo pela câmera"
            className="hidden"
            onChange={(e) => {
              const selected = e.target.files?.[0]
              e.target.value = ''
              if (selected) void handlePhotoFile(selected)
            }}
          />
          {photoPreparing && (
            <p role="status" aria-live="polite" className="mt-3 flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-science-200">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              Preparando a foto neste aparelho…
            </p>
          )}
          {photoError && (
            <p id="photo-intake-error" role="alert" className="mt-3 rounded-xl border border-red-100 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300">
              {photoError}
            </p>
          )}
        </div>
        </>
      ) : (
        /* Side-by-side: PDF viewer + resultado */
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* PDF Viewer (ou foto sanitizada, LAB-ING-002) */}
          <div className={`${photo ? 'order-1' : 'order-2'} lg:order-1 rounded-2xl border border-slate-100 dark:border-white/10 overflow-hidden bg-slate-50 dark:bg-white/5`}>
            <div className="flex items-center gap-2 px-4 py-3 bg-white dark:bg-[#0F2244] border-b border-slate-100 dark:border-white/10">
              {photo ? <ImageIcon className="h-4 w-4 text-slate-400" aria-hidden /> : <FileText className="h-4 w-4 text-slate-400" aria-hidden />}
              <span className="text-sm font-medium text-slate-700 dark:text-science-100 truncate flex-1">
                {photo ? 'Foto do laudo (cópia sem metadados)' : pdfFile.name}
              </span>
              {photo ? (
                <button
                  type="button"
                  onClick={() => setPhotoZoomed((zoomed) => !zoomed)}
                  aria-pressed={photoZoomed}
                  className="inline-flex min-h-11 items-center gap-1 px-2 text-xs font-semibold text-brand-600 hover:text-brand-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-600 dark:text-brand-300"
                >
                  {photoZoomed ? <ZoomOut className="h-3.5 w-3.5" aria-hidden /> : <ZoomIn className="h-3.5 w-3.5" aria-hidden />}
                  {photoZoomed ? 'Reduzir' : 'Ampliar'}
                </button>
              ) : null}
              {pdfUrl ? (
                <a
                  href={pdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center gap-1 px-2 text-xs font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-300"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                  Abrir PDF
                </a>
              ) : null}
              <button
                type="button"
                onClick={() => void handleClearPdf()}
                disabled={isPending || cleanupBlocked}
                className="text-xs text-slate-400 hover:text-red-500 transition-colors disabled:cursor-not-allowed disabled:opacity-50"
              >
                Trocar
              </button>
            </div>
            {photo && (
              <div className={photoZoomed ? 'max-h-[80dvh] overflow-auto' : ''}>
                {/* eslint-disable-next-line @next/next/no-img-element -- blob: local, fora do otimizador de imagens */}
                <img
                  src={photo.previewUrl}
                  alt="Foto do laudo para conferência dos valores (cópia sem metadados)"
                  width={photo.width}
                  height={photo.height}
                  className={photoZoomed
                    ? 'block h-auto max-w-none'
                    : 'block h-auto max-h-[40dvh] w-full object-contain lg:max-h-[600px]'}
                />
              </div>
            )}
            {pdfUrl && (
              <iframe
                src={pdfUrl}
                title="Visualizador de laudo PDF"
                className="h-[50dvh] min-h-72 w-full lg:h-[600px]"
              />
            )}
          </div>

          {/* Painel de resultado */}
          <div className="order-1 lg:order-2 space-y-4">
            {/* Botão principal: carregamento do PDF */}
            {(status === 'idle' || (status === 'error' && !laudoId && !cleanupBlocked)) && (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={handleUpload}
                  disabled={isPending}
                  className="w-full flex items-center justify-center gap-2 px-6 py-4 rounded-xl bg-gradient-to-r from-brand-500 to-brand-600 text-white font-bold text-sm hover:from-brand-600 hover:to-brand-700 transition-all shadow-lg shadow-brand-500/20 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Zap className="h-4 w-4" aria-hidden />
                  {status === 'error' ? 'Tentar envio novamente' : photo ? '1. Enviar foto ao histórico' : '1. Enviar PDF ao histórico'}
                </button>
                <p className="text-center text-xs text-slate-400 dark:text-science-400">
                  Você também pode extrair e revisar os valores gratuitamente neste dispositivo.
                </p>
              </div>
            )}

            {/* Mantém o rascunho montado durante upload/reserva. Desmontar este
                componente apagava a revisão local antes de o laudoId existir. */}
            {!result && !aiReview && !aiReadingRejected && status !== 'analyzing' && (
              <LocalExtractionReview
                key={`${pdfFile.name}-${pdfFile.size}-${pdfFile.lastModified}`}
                file={pdfFile}
                photoImage={photo?.image ?? null}
                laudoId={laudoId}
                disabled={isPending || cleanupBlocked}
                onSaved={(localResult) => {
                  setResult(localResult)
                  setStatus('done')
                  setErrorMsg(null)
                  router.refresh()
                }}
              />
            )}

            {/* Progresso: upload */}
            {status === 'uploading' && (
              <div role="status" aria-live="polite" className="flex items-center gap-3 px-6 py-4 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-100 dark:border-white/10">
                <Loader2 className="h-5 w-5 text-brand-500 animate-spin" aria-hidden />
                <span className="text-sm font-medium text-slate-700 dark:text-science-100">{photo ? 'Enviando foto…' : 'Enviando PDF…'}</span>
              </div>
            )}

            {/* Progresso: gravando no banco */}
            {status === 'saving' && (
              <div role="status" aria-live="polite" className="flex items-center gap-3 px-6 py-4 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-100 dark:border-white/10">
                <Loader2 className="h-5 w-5 text-brand-500 animate-spin" aria-hidden />
                <span className="text-sm font-medium text-slate-700 dark:text-science-100">Registrando laudo…</span>
              </div>
            )}

            {/* Progresso: IA */}
            {status === 'analyzing' && (
              <div role="status" aria-live="polite" className="flex items-center gap-3 px-6 py-4 rounded-xl bg-brand-50 dark:bg-brand-500/10 border border-brand-100 dark:border-brand-400/20">
                <Loader2 className="h-5 w-5 text-brand-500 animate-spin" aria-hidden />
                <div>
                  <p className="text-sm font-semibold text-brand-700 dark:text-science-100">IA analisando o laudo…</p>
                  <p className="text-xs text-brand-400 dark:text-science-300 mt-0.5">Extraindo dados clínicos do laudo…</p>
                </div>
              </div>
            )}

            {/* ITER-002: revisão humana obrigatória do resultado da IA */}
            {laudoId && aiReview !== null && !result && (
              <AiResultReview
                laudoId={laudoId}
                result={aiReview}
                disabled={isPending}
                onConfirmed={(reviewed) => {
                  setAiReview(null)
                  setErrorMsg(null)
                  if (reviewed) setResult(reviewed)
                  setStatus('done')
                  router.refresh()
                }}
                onRejected={() => {
                  // Laudo vai para `erro`: só uma nova análise por IA o registra.
                  setAiReview(null)
                  setAiReadingRejected(true)
                  setErrorMsg('Leitura da IA rejeitada. Nada foi incluído na evolução. Uma nova análise por IA consome outra unidade da cota.')
                  setStatus('error')
                  router.refresh()
                }}
              />
            )}

            {laudoId && aiReviewPendingElsewhere && !result && (
              <Link
                href={`/lab/pacientes/${petId}/laudos/${laudoId}/revisao`}
                className="flex min-h-11 items-center justify-center rounded-xl bg-amber-700 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-amber-800"
              >
                Revisar valores lidos pela IA
              </Link>
            )}

            {/* Sucesso: PDF salvo, sem análise de IA ainda */}
            {laudoId && !result && aiReview === null && !aiReviewPendingElsewhere && (status === 'done' || status === 'error') && (
              <div className="space-y-3">
                <div role="status" aria-live="polite" className="flex items-start gap-3 px-5 py-4 rounded-xl bg-green-50 dark:bg-green-500/10 border border-green-100 dark:border-green-500/20">
                  <CheckCircle2 className="h-5 w-5 text-green-500 shrink-0 mt-0.5" aria-hidden />
                  <div>
                    <p className="text-sm font-semibold text-green-800 dark:text-green-300">
                      {presentation.offerAiAnalysis ? 'PDF salvo com sucesso!' : 'Foto salva com sucesso!'}
                    </p>
                    <p className="text-xs text-green-600 dark:text-green-400 mt-0.5">
                      {presentation.offerAiAnalysis
                        ? 'Confira abaixo os valores extraídos gratuitamente ou, se preferir, use a análise de IA opcional.'
                        : 'Confira os valores lidos com a foto e salve.'}
                    </p>
                  </div>
                </div>
                {!presentation.offerAiAnalysis ? (
                  <p className="text-center text-xs text-slate-500 dark:text-science-300">{PHOTO_AI_UNAVAILABLE_TEXT}</p>
                ) : (
                <>
                {/* Botão opcional de análise por IA */}
                <button
                  type="button"
                  onClick={handleAnalyzeWithAI}
                  disabled={isPending || aiRetryBlocked || aiQuotaStatus !== 'ready' || (aiQuota !== null && aiQuota.used >= aiQuota.limit)}
                  className="w-full flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-brand-200 dark:border-brand-400/20 bg-brand-50 dark:bg-brand-500/10 text-brand-700 dark:text-science-100 font-semibold text-sm hover:bg-brand-100 dark:hover:bg-brand-500/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Zap className="h-4 w-4" aria-hidden />
                  {aiQuotaStatus === 'loading'
                    ? 'Verificando limite de análises...'
                    : aiQuotaStatus === 'error'
                      ? 'Análise temporariamente indisponível'
                      : aiRetryBlocked
                        ? 'Análise bloqueada até confirmar o status'
                        : aiQuota !== null && aiQuota.used >= aiQuota.limit
                          ? 'Limite de análises atingido'
                          : status === 'error'
                            ? 'Tentar análise novamente'
                            : '2. Analisar com IA e gerar tabela'}
                </button>
                {status === 'error' && !aiRetryBlocked && retryNotice && (
                  <p className="text-center text-xs text-amber-800 dark:text-amber-200">
                    {REANALYSIS_NOTICE_TEXT[retryNotice]}
                  </p>
                )}
                {statusCheckAvailable && (
                  <button
                    type="button"
                    onClick={() => void handleCheckStatus()}
                    disabled={isPending}
                    className="w-full flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-white/15 dark:bg-white/5 dark:text-science-100"
                  >
                    Verificar status do laudo
                  </button>
                )}
                {aiQuotaStatus === 'error' && (
                  <p role="alert" className="text-center text-xs text-amber-700 dark:text-amber-300">
                    Não foi possível confirmar sua cota. Recarregue a página antes de solicitar a análise.
                  </p>
                )}
                {aiQuota && (
                  <p className="text-center text-xs text-slate-400 dark:text-science-400">
                    {aiQuota.used} de {aiQuota.limit} análises gratuitas usadas este mês.
                  </p>
                )}
                </>
                )}
              </div>
            )}

            {errorMsg && (
              <div role="alert" className="rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-100 dark:border-red-500/20 px-4 py-3 text-sm text-red-700 dark:text-red-300">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <div className="space-y-2">
                    <p>{errorMsg}</p>
                    <p className="text-xs text-red-600 dark:text-red-300">
                      {cleanupBlocked
                        ? 'Não repita o envio nesta tela. O suporte deverá verificar o armazenamento e o registro antes de uma nova tentativa.'
                        : laudoId && aiRetryBlocked
                          ? 'O PDF já está salvo. Confirme o status da análise (botão acima ou lista de laudos) antes de qualquer nova tentativa. Evite enviar dados sensíveis pelo WhatsApp.'
                          : laudoId
                            ? 'O PDF já está salvo. Não o envie novamente; tente apenas a análise opcional ou acione o suporte. Evite enviar dados sensíveis pelo WhatsApp.'
                            : 'Se a falha persistir, tente reenviar o PDF ou acione o suporte para análise manual. Evite enviar dados sensíveis pelo WhatsApp.'}
                    </p>
                    <a
                      href={SUPPORT_HREF}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 dark:border-red-500/30 bg-white dark:bg-white/5 px-3 py-1.5 text-xs font-semibold text-red-700 dark:text-red-300 transition-colors hover:bg-red-100 dark:hover:bg-red-500/10"
                    >
                      <MessageCircle className="h-3.5 w-3.5" aria-hidden />
                      Falar com suporte
                    </a>
                  </div>
                </div>
              </div>
            )}

            {/* Resultado estruturado: IA opcional ou extração local revisada */}
            {result && status === 'done' && (
              <div className="space-y-3" aria-live="polite">
                <Link
                  href={`/lab/pacientes/${petId}#evolucao-laboratorial`}
                  className="flex min-h-11 items-center justify-center rounded-xl bg-brand-500 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-600"
                >
                  Ver tabela evolutiva do paciente
                </Link>
                {/* Interpretação */}
                <div className="bg-gradient-to-br from-brand-50 to-blue-50 dark:from-brand-500/10 dark:to-blue-500/10 rounded-xl border border-brand-100 dark:border-brand-400/20 p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <CheckCircle2 className="h-5 w-5 text-brand-500" aria-hidden />
                    <span className="font-semibold text-brand-800 dark:text-science-100 text-sm">
                      {isLocalResult ? 'Resultados conferidos' : result.unidades ? 'Revisão confirmada' : 'Análise concluída'}
                    </span>
                    {result.interpretacao_ia.estadiamento_iris_sugerido && (
                      <span className="ml-auto px-2.5 py-0.5 rounded-full bg-brand-500 text-white text-xs font-bold">
                        {result.interpretacao_ia.estadiamento_iris_sugerido}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-slate-700 dark:text-science-100 leading-relaxed mb-3">{result.interpretacao_ia.resumo}</p>

                  {result.interpretacao_ia.alertas.length > 0 && (
                    <div className="space-y-1.5">
                      {result.interpretacao_ia.alertas.map((alerta) => (
                        <div key={alerta} className="flex items-start gap-2 text-xs text-amber-800 dark:text-amber-300">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-500" />
                          {alerta}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Séries hematológicas */}
                <Section title="🔴 Série Vermelha">
                  <ValueRow label="Hemácias" value={result.serie_vermelha.hemacias} unit={reviewedUnit(result, 'hemacias', '×10⁶/µL')} />
                  <ValueRow label="Hemoglobina" value={result.serie_vermelha.hemoglobina} unit={reviewedUnit(result, 'hemoglobina', 'g/dL')} />
                  <ValueRow label="Hematócrito" value={result.serie_vermelha.hematocrito} unit={reviewedUnit(result, 'hematocrito', '%')} />
                  <ValueRow label="VCM" value={result.serie_vermelha.vcm} unit={reviewedUnit(result, 'vcm', 'fL')} />
                  <ValueRow label="HCM" value={result.serie_vermelha.hcm} unit={reviewedUnit(result, 'hcm', 'pg')} />
                  <ValueRow label="CHCM" value={result.serie_vermelha.chcm} unit={reviewedUnit(result, 'chcm', 'g/dL')} />
                </Section>

                <Section title="⚪ Série Branca" defaultOpen={false}>
                  <ValueRow label="Leucócitos totais" value={result.serie_branca.leucocitos_totais} unit={reviewedUnit(result, 'leucocitos_totais', '/µL')} />
                  <ValueRow label="Neutrófilos segm." value={result.serie_branca.neutrofilos_segmentados} unit={reviewedUnit(result, 'neutrofilos_segmentados', '/µL')} />
                  <ValueRow label="Linfócitos" value={result.serie_branca.linfocitos} unit={reviewedUnit(result, 'linfocitos', '/µL')} />
                  <ValueRow label="Monócitos" value={result.serie_branca.monocitos} unit={reviewedUnit(result, 'monocitos', '/µL')} />
                  <ValueRow label="Eosinófilos" value={result.serie_branca.eosinofilos} unit={reviewedUnit(result, 'eosinofilos', '/µL')} />
                </Section>

                <Section title="🧪 Bioquímica Renal" defaultOpen={true}>
                  <ValueRow label="Ureia" value={result.bioquimica.ureia} unit={reviewedUnit(result, 'ureia', 'mg/dL')} />
                  <ValueRow label="Creatinina" value={result.bioquimica.creatinina} unit={reviewedUnit(result, 'creatinina', 'mg/dL')} />
                  <ValueRow label="Fósforo" value={result.bioquimica.fosforo} unit={reviewedUnit(result, 'fosforo', 'mg/dL')} />
                  <ValueRow label="Potássio" value={result.bioquimica.potassio} unit={reviewedUnit(result, 'potassio', 'mEq/L')} />
                  <ValueRow label="Sódio" value={result.bioquimica.sodio} unit={reviewedUnit(result, 'sodio', 'mEq/L')} />
                  <ValueRow label="Albumina" value={result.bioquimica.albumina} unit={reviewedUnit(result, 'albumina', 'g/dL')} />
                </Section>

                <Section title="💊 Plaquetas" defaultOpen={false}>
                  <ValueRow label="Contagem" value={result.plaquetas.contagem} unit={reviewedUnit(result, 'plaquetas_contagem', '×10³/µL')} />
                  <ValueRow label="VPM" value={result.plaquetas.vpm} unit={reviewedUnit(result, 'plaquetas_vpm', 'fL')} />
                </Section>

                {/* Achados relevantes */}
                {result.interpretacao_ia.achados_relevantes.length > 0 && (
                  <div className="bg-white dark:bg-white/5 rounded-xl border border-slate-100 dark:border-white/10 p-4">
                    <div className="flex items-center gap-2 mb-3">
                      <FlaskConical className="h-4 w-4 text-brand-500" />
                      <span className="text-sm font-semibold text-slate-800 dark:text-white">Achados relevantes</span>
                    </div>
                    <ul className="space-y-1.5">
                      {result.interpretacao_ia.achados_relevantes.map((achado) => (
                        <li key={achado} className="flex items-start gap-2 text-xs text-slate-600 dark:text-science-200">
                          <span className="text-brand-400 mt-0.5">•</span>
                          {achado}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
      {confirmDialog}
    </div>
  )
}
