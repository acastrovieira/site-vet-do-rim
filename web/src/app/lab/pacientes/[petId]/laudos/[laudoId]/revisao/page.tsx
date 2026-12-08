import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, ExternalLink } from 'lucide-react'
import { AiReviewStandalone } from '@/components/lab/AiReviewStandalone'
import { PdfOriginalIndisponivelAviso } from '@/components/lab/PdfOriginalIndisponivelAviso'
import { isUuid } from '@/lib/identifiers'
import { createLaudoPdfLink } from '@/lib/lab/laudo-pdf-link'
import { assertServerQuerySucceeded } from '@/lib/server-query-safety'
import { requireLabClinicContext } from '@/lib/server-lab-context'

interface Props {
  params: Promise<{ petId: string; laudoId: string }>
}

export function generateMetadata(): Metadata {
  return {
    title: 'Revisar laudo lido pela IA — Lab Evolution',
    robots: { index: false, follow: false },
  }
}

/**
 * ITER-002 (AC11): reabre a revisão de um laudo em `aguardando_revisao`.
 * Leitura pelo cliente do usuário (RLS por clínica); a confirmação passa pela
 * rota `POST /api/laudos/:id/review`, que autoriza de novo no servidor.
 */
export default async function RevisaoLaudoPage({ params }: Props) {
  const { petId, laudoId } = await params
  if (!isUuid(petId) || !isUuid(laudoId)) notFound()
  const { supabase, activeClinic } = await requireLabClinicContext(
    `/lab/pacientes/${petId}/laudos/${laudoId}/revisao`,
  )
  if (!activeClinic?.clinicId) notFound()

  type LaudoRow = {
    id: string
    pet_id: string
    nome_arquivo: string
    status: string
    created_at: string
    storage_path: string | null
    resultado_ia: unknown
  }

  const { data: laudo, error } = await supabase
    .from('laudos_pdf')
    .select('id, pet_id, nome_arquivo, status, created_at, storage_path, resultado_ia')
    .eq('id', laudoId)
    .eq('pet_id', petId)
    .eq('clinic_id', activeClinic.clinicId)
    .maybeSingle() as { data: LaudoRow | null; error: unknown }
  assertServerQuerySucceeded(error, 'LAUDO_REVIEW_QUERY_FAILED')
  if (!laudo) notFound()

  // Link temporário (5 min) para conferir o PDF original em outra aba. A
  // policy de Storage da clínica decide; se o link não for gerado, a página
  // segue, mostra um aviso no lugar do botão e o servidor loga só o código.
  const pdfLink =
    laudo.status === 'aguardando_revisao' && laudo.storage_path
      ? await createLaudoPdfLink(supabase.storage, laudo.storage_path)
      : null

  return (
    <div className="space-y-6">
      <Link
        href={`/lab/pacientes/${petId}/laudos`}
        className="inline-flex items-center gap-1.5 text-sm text-slate-500 transition-colors hover:text-slate-900 dark:text-science-200 dark:hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Laudos do paciente
      </Link>

      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">Revisar laudo lido pela IA</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-science-200">
          {laudo.nome_arquivo} · enviado em {new Date(laudo.created_at).toLocaleDateString('pt-BR')}
        </p>
      </div>

      {laudo.status !== 'aguardando_revisao' ? (
        <div className="rounded-2xl border border-slate-100 bg-white p-6 text-sm text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-science-100">
          {laudo.status === 'concluido'
            ? 'Este laudo já foi revisado e está na evolução do paciente.'
            : 'Este laudo não está aguardando revisão.'}{' '}
          <Link href={`/lab/pacientes/${petId}`} className="font-semibold text-brand-600 hover:text-brand-700 dark:text-gold-400">
            Voltar ao paciente
          </Link>
        </div>
      ) : (
        <>
          {pdfLink?.status === 'ready' && (
            <a
              href={pdfLink.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-science-100"
            >
              <ExternalLink className="h-4 w-4" aria-hidden />
              Abrir PDF original para conferir
            </a>
          )}
          {pdfLink?.status === 'unavailable' && <PdfOriginalIndisponivelAviso />}
          <AiReviewStandalone laudoId={laudo.id} petId={petId} result={laudo.resultado_ia} />
        </>
      )}
    </div>
  )
}
