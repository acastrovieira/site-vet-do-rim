import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { TutorPetActions } from '@/app/lab/tutores/[id]/TutorPetActions'
import { LabEvolutionTable } from '@/components/lab/LabEvolutionTable'
import { LaudoIlegivelAviso } from '@/components/lab/LaudoIlegivelAviso'
import { ManualExamForm } from '@/components/lab/ManualExamForm'
import { excludeUnreadableLaudos, isLaudoInEvolution, type ResultadoIA } from '@/lib/lab/transform-laudo-data'
import { PATIENT_LAUDO_WINDOW } from '@/lib/lab/export-selection'
import { formatIdadePaciente, formatPesoKg } from '@/lib/forms/paciente-form'
import { isUuid } from '@/lib/identifiers'
import {
  assertServerQuerySucceeded,
  throwServerQueryFailure,
} from '@/lib/server-query-safety'
import { readActiveClinicCookie } from '@/lib/server-active-clinic'
import { resolveActiveClinicResult } from '@/lib/server-clinic-context'
import { requireLabClinicContext } from '@/lib/server-lab-context'
import { formatCivilDate, isCivilDate } from '@/lib/civil-date'
import {
  ArrowLeft,
  User,
  Scale,
  FlaskConical,
  Plus,
  FileText,
  Download,
} from 'lucide-react'

interface Props {
  params: Promise<{ petId: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { petId } = await params
  if (!isUuid(petId)) notFound()
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const preferredClinicId = user ? await readActiveClinicCookie() : null
  const clinicLookup = user
    ? await resolveActiveClinicResult(supabase, user.id, preferredClinicId)
    : { ok: true as const, context: null }
  if (!clinicLookup.ok) throwServerQueryFailure('CLINIC_CONTEXT_QUERY_FAILED')
  const activeClinic = clinicLookup.context

  type PetMeta = { nome: string }
  let petMetaQuery = supabase
    .from('pets')
    .select('nome')
    .eq('id', petId)
  if (activeClinic?.clinicId) {
    petMetaQuery = petMetaQuery.eq('clinic_id', activeClinic.clinicId)
  }
  const { data: pet, error: petError } = await petMetaQuery
    .maybeSingle() as { data: PetMeta | null; error: unknown }
  assertServerQuerySucceeded(petError, 'PATIENT_METADATA_QUERY_FAILED')

  return {
    title: pet ? `${pet.nome} — Lab Evolution` : 'Paciente — Lab Evolution',
    robots: { index: false, follow: false },
  }
}

const ESPECIE_EMOJI: Record<string, string> = {
  canino: '🐶', felino: '🐱', equino: '🐴',
  bovino: '🐮', suino: '🐷', ave: '🐦',
  roedor: '🐭', reptil: '🦎', outro: '🐾',
}

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  ativo: { label: 'Ativo', color: 'bg-green-100 text-green-700 dark:bg-green-500/10 dark:text-green-300' },
  em_tratamento: { label: 'Em tratamento', color: 'bg-blue-100 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300' },
  alta: { label: 'Alta', color: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300' },
  obito: { label: 'Óbito', color: 'bg-slate-200 text-slate-500 dark:bg-white/10 dark:text-science-200' },
  inativo: { label: 'Inativo', color: 'bg-slate-100 text-slate-400 dark:bg-white/10 dark:text-science-400' },
}

const LAUDO_STATUS_INFO: Record<string, { label: string; color: string }> = {
  pendente: { label: 'Aguardando extração', color: 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-science-100' },
  processando: { label: 'Processando', color: 'bg-amber-100 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300' },
  // ITER-002 (AC10): lido pela IA, fora da evolução até a confirmação.
  aguardando_revisao: { label: 'Aguardando revisão', color: 'bg-orange-100 text-orange-800 dark:bg-orange-500/10 dark:text-orange-300' },
  concluido: { label: 'Estruturado', color: 'bg-green-100 text-green-700 dark:bg-green-500/10 dark:text-green-300' },
  erro: { label: 'Erro na análise', color: 'bg-red-100 text-red-600 dark:bg-red-500/10 dark:text-red-300' },
  abandonado: { label: 'Descartado', color: 'bg-slate-100 text-slate-400 dark:bg-white/5 dark:text-science-500' },
}

// ITER-002 (A1): `erro` com erro_ia = 'review_rejected' é leitura da IA
// rejeitada pelo veterinário, não falha técnica.
const LAUDO_REVIEW_REJECTED_INFO = { label: 'Leitura da IA rejeitada', color: 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-science-200' }

function laudoStatusInfo(status: string, erroIa: string | null) {
  if (status === 'erro' && erroIa === 'review_rejected') return LAUDO_REVIEW_REJECTED_INFO
  return LAUDO_STATUS_INFO[status] ?? LAUDO_STATUS_INFO.pendente
}

export default async function PacienteDetailPage({ params }: Props) {
  const { petId } = await params
  if (!isUuid(petId)) notFound()
  const { supabase, activeClinic } = await requireLabClinicContext(`/lab/pacientes/${petId}`)

  type PetRow = {
    id: string
    nome: string
    especie: string
    raca: string | null
    idade_anos: number | null
    idade_meses: number | null
    peso_atual: number | null
    status_paciente: string
    data_obito: string | null
    criado_em: string
    tutor_id: string
  }

  let petQuery = supabase
    .from('pets')
    .select('id, nome, especie, raca, idade_anos, idade_meses, peso_atual, status_paciente, data_obito, criado_em, tutor_id')
    .eq('id', petId)
  if (activeClinic?.clinicId) {
    petQuery = petQuery.eq('clinic_id', activeClinic.clinicId)
  }

  const { data: pet, error: petError } = await petQuery
    .maybeSingle() as { data: PetRow | null; error: unknown }

  assertServerQuerySucceeded(petError, 'PATIENT_DETAIL_QUERY_FAILED')
  if (!pet) notFound()

  type TutorRow = { id: string; nome: string; telefone: string; email: string | null }

  let tutorQuery = supabase
    .from('tutores')
    .select('id, nome, telefone, email')
    .eq('id', pet.tutor_id)
  if (activeClinic?.clinicId) {
    tutorQuery = tutorQuery.eq('clinic_id', activeClinic.clinicId)
  }

  const { data: tutor, error: tutorError } = await tutorQuery
    .maybeSingle() as { data: TutorRow | null; error: unknown }
  assertServerQuerySucceeded(tutorError, 'PATIENT_TUTOR_QUERY_FAILED')
  if (!tutor) throwServerQueryFailure('PATIENT_TUTOR_NOT_FOUND')

  type LaudoRow = {
    id: string
    nome_arquivo: string
    tipo_exame: string
    status: string
    erro_ia: string | null
    created_at: string
    resultado_ia: ResultadoIA | null
  }

  let laudosQuery = supabase
    .from('laudos_pdf')
    .select('id, nome_arquivo, tipo_exame, status, erro_ia, created_at, resultado_ia')
    .eq('pet_id', petId)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(PATIENT_LAUDO_WINDOW)
  if (activeClinic?.clinicId) {
    laudosQuery = laudosQuery.eq('clinic_id', activeClinic.clinicId)
  }

  const { data: laudos, error: laudosError } = await laudosQuery as { data: LaudoRow[] | null; error: unknown }
  assertServerQuerySucceeded(laudosError, 'PATIENT_REPORTS_QUERY_FAILED')

  type DeathEventSummary = {
    data_obito: string
    motivo: string
    observacoes: string | null
    triagens_encerradas: number
    follow_ups_cancelados: number
    recorded_at: string
  }

  let deathEvent: DeathEventSummary | null = null
  if (pet.status_paciente === 'obito' && activeClinic?.clinicId) {
    const { data: eventRow, error: eventError } = await supabase
      .from('pet_death_events')
      .select('data_obito, motivo, observacoes, triagens_encerradas, follow_ups_cancelados, recorded_at')
      .eq('pet_id', petId)
      .eq('clinic_id', activeClinic.clinicId)
      .order('recorded_at', { ascending: false })
      .limit(1)
      .maybeSingle() as { data: DeathEventSummary | null; error: { code?: string } | null }

    if (eventError && eventError.code !== '42P01' && eventError.code !== 'PGRST205') {
      assertServerQuerySucceeded(eventError, 'PATIENT_DEATH_EVENT_QUERY_FAILED')
    }
    deathEvent = eventRow ?? null
  }

  const formattedDeathDateRaw = deathEvent?.data_obito ?? pet.data_obito
  const formattedDeathDate = formattedDeathDateRaw && isCivilDate(formattedDeathDateRaw)
    ? formatCivilDate(formattedDeathDateRaw, { day: '2-digit', month: '2-digit', year: 'numeric' })
    : null

  const statusInfo = STATUS_LABELS[pet.status_paciente] ?? { label: pet.status_paciente, color: 'bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-science-200' }

  const idadeStr = formatIdadePaciente(pet.idade_anos, pet.idade_meses)

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-science-200">
        <Link
          href="/lab/pacientes"
          className="inline-flex items-center gap-1.5 hover:text-slate-800 dark:hover:text-white transition-colors"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Pacientes
        </Link>
        <span className="text-slate-300 dark:text-science-700">/</span>
        <span className="text-slate-700 dark:text-science-100 font-medium truncate">{pet.nome}</span>
      </div>

      {/* Header do paciente */}
      <div className="bg-white dark:bg-white/5 rounded-2xl border border-slate-100 dark:border-white/10 p-6">
        <div className="flex items-start gap-4">
          <div className="h-14 w-14 rounded-2xl bg-brand-50 flex items-center justify-center text-2xl shrink-0">
            {ESPECIE_EMOJI[pet.especie] ?? '🐾'}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">{pet.nome}</h1>
              <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${statusInfo.color}`}>
                {statusInfo.label}
              </span>
            </div>
            <p className="text-sm text-slate-500 dark:text-science-200 mt-0.5">
              <span className="capitalize">{pet.especie}</span>{pet.raca ? ` · ${pet.raca}` : ''}
              {idadeStr ? ` · ${idadeStr}` : ''}
              {pet.peso_atual ? ` · ${formatPesoKg(pet.peso_atual)} kg` : ''}
            </p>
            <p className="text-xs text-slate-400 dark:text-science-400 mt-1">
              Cadastrado em {new Date(pet.criado_em).toLocaleDateString('pt-BR')}
            </p>
          </div>
        </div>

        {/* Ações de status */}
        <div className="mt-4 pt-4 border-t border-slate-100 dark:border-white/10 space-y-3">
          <TutorPetActions pet={pet} />
          {pet.status_paciente === 'obito' && (formattedDeathDate || deathEvent) && (
            <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/80 dark:bg-white/5 px-4 py-3 text-xs text-slate-600 dark:text-science-200 space-y-1">
              <p className="font-semibold text-slate-800 dark:text-white">
                Óbito registrado{formattedDeathDate ? ` em ${formattedDeathDate}` : ''}
                {deathEvent ? ` — ${deathEvent.motivo}` : ''}
              </p>
              {deathEvent?.observacoes && (
                <p className="text-slate-500 dark:text-science-300">
                  Observações: {deathEvent.observacoes}
                </p>
              )}
              {deathEvent && (
                <p className="text-slate-400 dark:text-science-400">
                  Triagens encerradas: {deathEvent.triagens_encerradas} · Follow-ups silenciados: {deathEvent.follow_ups_cancelados}
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Tutor responsável */}
      {tutor && (
        <div className="bg-white dark:bg-white/5 rounded-2xl border border-slate-100 dark:border-white/10 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 sm:flex-nowrap">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <div className="h-9 w-9 rounded-xl bg-violet-100 text-violet-700 flex items-center justify-center text-sm font-bold shrink-0">
                {tutor.nome.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <User className="h-3.5 w-3.5 text-slate-400" aria-hidden />
                  {tutor.nome}
                </p>
                <p className="break-words text-xs text-slate-500 dark:text-science-200">{tutor.telefone}{tutor.email ? ' · ' : ''}{tutor.email && <span className="break-all">{tutor.email}</span>}</p>
              </div>
            </div>
            <Link
              href={`/lab/tutores/${tutor.id}`}
              className="shrink-0 text-xs font-semibold text-brand-600 dark:text-gold-400 hover:text-brand-700 transition-colors"
            >
              Ver tutor →
            </Link>
          </div>
        </div>
      )}

      {/* Laudos */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <FlaskConical className="h-5 w-5 text-brand-500" strokeWidth={2} />
            Laudos e Exames
          </h2>
          <Link
            href={`/lab/pacientes/${petId}/laudos`}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-brand-500 text-white text-xs font-semibold hover:bg-brand-600 transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            Enviar e estruturar laudo
          </Link>
        </div>

        <LaudoIlegivelAviso laudos={laudos ?? []} window={PATIENT_LAUDO_WINDOW} />

        {!laudos || laudos.length === 0 ? (
          <div className="bg-white dark:bg-white/5 rounded-2xl border border-slate-100 dark:border-white/10 p-10 text-center">
            <FlaskConical className="h-10 w-10 mx-auto mb-3 text-slate-200" strokeWidth={1.5} />
            <p className="font-medium text-slate-500 dark:text-science-200">Nenhum laudo estruturado ainda</p>
            <p className="text-sm text-slate-400 dark:text-science-400 mt-1">
              Envie um hemograma ou bioquímica e extraia os parâmetros gratuitamente no dispositivo.
            </p>
            <Link
              href={`/lab/pacientes/${petId}/laudos`}
              className="inline-flex items-center gap-2 mt-4 px-5 py-2.5 rounded-xl bg-brand-500 text-white text-sm font-semibold hover:bg-brand-600 transition-colors"
            >
              <Plus className="h-4 w-4" />
              Analisar primeiro laudo
            </Link>
          </div>
        ) : (
          <div className="space-y-2">
            {laudos.slice(0, 10).map((laudo) => (
              <div key={laudo.id} className="bg-white dark:bg-white/5 rounded-xl border border-slate-100 dark:border-white/10 px-4 py-3 flex items-center gap-3">
                <FileText className="h-4 w-4 text-slate-400 shrink-0" aria-hidden />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-800 dark:text-white truncate">{laudo.nome_arquivo}</p>
                  <p className="text-xs text-slate-400 dark:text-science-400">
                    {laudo.tipo_exame} · {new Date(laudo.created_at).toLocaleDateString('pt-BR')}
                  </p>
                </div>
                <span className={`shrink-0 text-xs font-semibold px-2 py-0.5 rounded-full ${
                  laudoStatusInfo(laudo.status, laudo.erro_ia).color
                }`}>
                  {laudoStatusInfo(laudo.status, laudo.erro_ia).label}
                </span>
                {laudo.status === 'aguardando_revisao' && (
                  <Link
                    href={`/lab/pacientes/${petId}/laudos/${laudo.id}/revisao`}
                    className="shrink-0 inline-flex min-h-9 items-center rounded-lg bg-amber-700 px-3 text-xs font-semibold text-white hover:bg-amber-800"
                  >
                    Revisar
                  </Link>
                )}
              </div>
            ))}
            <Link
              href={`/lab/pacientes/${petId}/laudos`}
              className="block text-center text-sm font-semibold text-brand-600 dark:text-gold-400 hover:text-brand-700 py-2 transition-colors"
            >
              Ver histórico completo →
            </Link>
          </div>
        )}
      </div>

      {/* Tabela Evolutiva — Acompanhamento de Valores Laboratoriais */}
      {laudos && laudos.some(isLaudoInEvolution) && (
        <div id="evolucao-laboratorial" className="scroll-mt-6">
          <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-slate-500 dark:text-science-200">
              Janela evolutiva: até os 50 laudos mais recentes.
            </p>
            <div className="flex flex-wrap gap-2">
              <a
                href={`/api/lab/export?petId=${petId}&format=csv`}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-science-100"
              >
                <Download className="h-4 w-4" aria-hidden />
                Baixar CSV
              </a>
              <a
                href={`/api/lab/export?petId=${petId}&format=xlsx`}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                <Download className="h-4 w-4" aria-hidden />
                Baixar Excel
              </a>
            </div>
          </div>
          <LabEvolutionTable
            laudos={excludeUnreadableLaudos(laudos).map((l) => ({
              id: l.id,
              created_at: l.created_at,
              resultado_ia: l.resultado_ia,
              status: l.status,
              nome_arquivo: l.nome_arquivo,
            }))}
            especie={pet.especie}
          />
        </div>
      )}

      <ManualExamForm petId={petId} petSpecies={pet.especie} />

      {/* Dados físicos */}
      <div className="bg-white dark:bg-white/5 rounded-2xl border border-slate-100 dark:border-white/10 p-6">
        <h2 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2 mb-4">
          <Scale className="h-4 w-4 text-brand-500" />
          Dados clínicos
        </h2>
        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div>
            <dt className="text-xs text-slate-400 dark:text-science-400 mb-0.5">Espécie</dt>
            <dd className="text-sm font-semibold text-slate-800 dark:text-white capitalize">{pet.especie}</dd>
          </div>
          {pet.raca && (
            <div>
              <dt className="text-xs text-slate-400 dark:text-science-400 mb-0.5">Raça</dt>
              <dd className="text-sm font-semibold text-slate-800 dark:text-white">{pet.raca}</dd>
            </div>
          )}
          {idadeStr && (
            <div>
              <dt className="text-xs text-slate-400 dark:text-science-400 mb-0.5">Idade</dt>
              <dd className="text-sm font-semibold text-slate-800 dark:text-white">{idadeStr}</dd>
            </div>
          )}
          {pet.peso_atual && (
            <div>
              <dt className="text-xs text-slate-400 dark:text-science-400 mb-0.5">Peso</dt>
              <dd className="text-sm font-semibold text-slate-800 dark:text-white">{formatPesoKg(pet.peso_atual)} kg</dd>
            </div>
          )}
          <div>
            <dt className="text-xs text-slate-400 dark:text-science-400 mb-0.5">Status</dt>
            <dd>
              <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${statusInfo.color}`}>
                {statusInfo.label}
              </span>
            </dd>
          </div>
        </dl>
      </div>
    </div>
  )
}
