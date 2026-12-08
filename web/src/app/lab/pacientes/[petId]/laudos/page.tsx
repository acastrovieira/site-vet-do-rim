import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { LaudoUploader } from '@/components/lab/LaudoUploader'
import { ManualExamForm } from '@/components/lab/ManualExamForm'
import { ArrowLeft, FileText } from 'lucide-react'
import Link from 'next/link'
import {
  assertServerQuerySucceeded,
  throwServerQueryFailure,
} from '@/lib/server-query-safety'
import { ListPagination } from '@/components/lab/ListPagination'
import { ReanalyzeLaudoAction } from '@/components/lab/ReanalyzeLaudoAction'
import { especieLabel } from '@/lib/lab/especie-paciente'
import { reanalysisEligibility } from '@/lib/lab/laudo-reanalysis'
import { isUuid } from '@/lib/identifiers'
import { listPageRange, parseListPage } from '@/lib/list-pagination'
import { requireLabClinicContext } from '@/lib/server-lab-context'

interface Props {
  params: Promise<{ petId: string }>
  searchParams?: Promise<{ page?: string | string[] }>
}

const PAGE_SIZE = 25

const LAUDO_STATUS: Record<string, { label: string; color: string }> = {
  pendente: { label: 'Aguardando extração', color: 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-science-100' },
  processando: { label: 'Processando', color: 'bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300' },
  // ITER-002 (AC10): lido pela IA, fora da evolução até a confirmação.
  aguardando_revisao: { label: 'Aguardando revisão', color: 'bg-orange-50 text-orange-800 dark:bg-orange-500/10 dark:text-orange-300' },
  concluido: { label: 'Concluído', color: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300' },
  erro: { label: 'Falha', color: 'bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300' },
  abandonado: { label: 'Descartado', color: 'bg-slate-100 text-slate-400 dark:bg-white/5 dark:text-science-500' },
}

// ITER-002 (A1): `erro` com erro_ia = 'review_rejected' é leitura da IA
// rejeitada pelo veterinário, não falha técnica.
const LAUDO_REVIEW_REJECTED = { label: 'Leitura da IA rejeitada', color: 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-science-200' }

export function generateMetadata(): Metadata {
  return {
    title: `Laudos do Paciente — Lab Evolution`,
    description: 'Envio, extração local e acompanhamento de laudos veterinários no Lab Evolution.',
    robots: { index: false, follow: false },
  }
}

export default async function LaudosPacientePage({ params, searchParams }: Props) {
  const { petId } = await params
  if (!isUuid(petId)) notFound()
  const queryParams = await searchParams
  const page = parseListPage(queryParams?.page, PAGE_SIZE)
  const { firstRow, lastRow } = listPageRange(page, PAGE_SIZE)
  const { supabase, activeClinic, user } = await requireLabClinicContext(`/lab/pacientes/${petId}/laudos`)

  type PetRow = { id: string; nome: string; especie: string; raca: string | null }

  // Busca dados do pet para exibir nome
  let petQuery = supabase
    .from('pets')
    .select('id, nome, especie, raca')
    .eq('id', petId)
  if (activeClinic?.clinicId) {
    petQuery = petQuery.eq('clinic_id', activeClinic.clinicId)
  }

  const { data: pet, error: petError } = await petQuery
    .maybeSingle() as { data: PetRow | null; error: unknown }

  assertServerQuerySucceeded(petError, 'PATIENT_LAUDOS_QUERY_FAILED')
  if (!pet) notFound()

  type LaudoRow = {
    id: string
    nome_arquivo: string
    tipo_exame: string
    status: string
    erro_ia: string | null
    // ITER-002.1 (AC7(d)): só para espelhar a regra do claim na UX.
    vet_id: string | null
    created_by: string | null
    created_at: string
  }

  let laudosQuery = supabase
    .from('laudos_pdf')
    .select('id, nome_arquivo, tipo_exame, status, erro_ia, vet_id, created_by, created_at', { count: 'exact' })
    .eq('pet_id', petId)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .range(firstRow, lastRow)
  if (activeClinic?.clinicId) {
    laudosQuery = laudosQuery.eq('clinic_id', activeClinic.clinicId)
  }

  const { data: laudos, error: laudosError, count } = await laudosQuery as {
    data: LaudoRow[] | null
    error: unknown
    count: number | null
  }
  assertServerQuerySucceeded(laudosError, 'PATIENT_REPORT_HISTORY_QUERY_FAILED')
  if (count === null) throwServerQueryFailure('PATIENT_REPORT_HISTORY_COUNT_MISSING')

  const totalItems = count
  const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE))
  if (totalItems > 0 && page > totalPages) {
    redirect(`/lab/pacientes/${petId}/laudos?page=${totalPages}`)
  }

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <div className="flex min-w-0 items-center gap-3">
        <Link
          href="/lab/pacientes"
          className="flex shrink-0 items-center gap-1.5 text-sm text-slate-500 dark:text-science-200 hover:text-slate-900 dark:hover:text-white transition-colors"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Pacientes
        </Link>
        <span className="shrink-0 text-slate-300 dark:text-science-700">/</span>
        <Link
          href={`/lab/pacientes/${pet.id}`}
          className="min-w-0 truncate text-sm font-medium text-slate-700 dark:text-science-100 hover:text-brand-600 dark:hover:text-gold-400 transition-colors"
        >
          {pet.nome}
        </Link>
        <span className="shrink-0 text-slate-300 dark:text-science-700">/</span>
        <span className="shrink-0 text-sm font-semibold text-slate-900 dark:text-white">Laudos</span>
      </div>

      {/* Header */}
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Laudos — {pet.nome}
        </h1>
        <p className="text-sm text-slate-500 dark:text-science-200 mt-1">
          {especieLabel(pet.especie)}{pet.raca ? ` · ${pet.raca}` : ''} · Análise de hemograma e bioquímica por IA
        </p>
      </div>

      {/* Uploader com visualização side-by-side */}
      <LaudoUploader petId={petId} />

      {/* Alternativa sem PDF: digitação dos valores do exame */}
      <ManualExamForm petId={petId} petSpecies={pet.especie} />

      <section className="space-y-4" aria-labelledby="report-history-heading">
        <div>
          <h2 id="report-history-heading" className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Histórico de laudos
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-science-200">
            Todos os registros do paciente, organizados do mais recente para o mais antigo.
          </p>
        </div>

        {!laudos || laudos.length === 0 ? (
          <div className="rounded-2xl border border-slate-100 bg-white p-8 text-center dark:border-white/10 dark:bg-white/5">
            <FileText className="mx-auto mb-3 h-9 w-9 text-slate-300 dark:text-science-700" aria-hidden />
            <p className="text-sm font-medium text-slate-600 dark:text-science-100">Nenhum laudo registrado.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {laudos.map((laudo) => {
              const status = laudo.status === 'erro' && laudo.erro_ia === 'review_rejected'
                ? LAUDO_REVIEW_REJECTED
                : LAUDO_STATUS[laudo.status] ?? LAUDO_STATUS.pendente
              // ITER-002.1 (AC5/AC7(d), D2, D5): só UX; o servidor decide.
              const reanalysis = reanalysisEligibility({
                status: laudo.status,
                erroIa: laudo.erro_ia,
                vetId: laudo.vet_id,
                createdBy: laudo.created_by,
                userId: user.id,
                membershipRole: activeClinic?.membershipRole ?? null,
              })
              return (
                <article key={laudo.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-100 bg-white px-4 py-3 dark:border-white/10 dark:bg-white/5">
                  <FileText className="h-4 w-4 shrink-0 text-slate-400 dark:text-science-400" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-800 dark:text-white">{laudo.nome_arquivo}</p>
                    <p className="text-xs text-slate-400 dark:text-science-400">
                      {laudo.tipo_exame} · {new Date(laudo.created_at).toLocaleDateString('pt-BR')}
                    </p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${status.color}`}>
                    {status.label}
                  </span>
                  {laudo.status === 'aguardando_revisao' && (
                    <Link
                      href={`/lab/pacientes/${petId}/laudos/${laudo.id}/revisao`}
                      className="inline-flex min-h-9 shrink-0 items-center rounded-lg bg-amber-700 px-3 text-xs font-semibold text-white hover:bg-amber-800"
                    >
                      Revisar
                    </Link>
                  )}
                  {reanalysis.available && (
                    <ReanalyzeLaudoAction laudoId={laudo.id} petId={petId} notice={reanalysis.notice} />
                  )}
                </article>
              )
            })}
          </div>
        )}

        <ListPagination
          basePath={`/lab/pacientes/${petId}/laudos`}
          currentPage={page}
          pageSize={PAGE_SIZE}
          totalItems={totalItems}
        />
      </section>
    </div>
  )
}
