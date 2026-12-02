'use client'

import { useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { PawPrint, User, Scale, Loader2 } from 'lucide-react'
import { useToast } from '@/components/ui/Toast'
import { Field, FormErrorSummary, FORM_ERROR_SUMMARY_CLASS } from '@/components/ui/Field'
import { useFocusFirstInvalid } from '@/hooks/useFocusFirstInvalid'
import {
  getMutationErrorCopy,
  isMutationOutcomeAmbiguous,
  requestJsonMutation,
} from '@/lib/client-mutation'

const especies = [
  { value: 'canino', label: 'Canino (Cão)' },
  { value: 'felino', label: 'Felino (Gato)' },
  { value: 'equino', label: 'Equino (Cavalo)' },
  { value: 'bovino', label: 'Bovino (Boi/Vaca)' },
  { value: 'suino', label: 'Suíno (Porco)' },
  { value: 'ave', label: 'Ave' },
  { value: 'roedor', label: 'Roedor' },
  { value: 'reptil', label: 'Réptil' },
  { value: 'outro', label: 'Outro' },
]

const LABEL_CLASS = 'block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5'
const SUMMARY_ID = 'paciente-resumo'
const REQUIRED_MESSAGE = 'Preencha o nome do animal, espécie e selecione um tutor.'
const INVALID_FORMAT_MESSAGE = 'Há um campo com formato inválido. Corrija o valor indicado antes de salvar.'

/** Nomes dos controles que o navegador considera inválidos (mesma validação nativa de antes). */
function invalidControlNames(form: HTMLFormElement): Set<string> {
  const names = new Set<string>()
  for (const element of Array.from(form.elements)) {
    if ('validity' in element && 'name' in element) {
      const control = element as HTMLInputElement
      if (control.name && !control.validity.valid) names.add(control.name)
    }
  }
  return names
}

const statusOptions = [
  { value: 'ativo', label: 'Ativo' },
  { value: 'em_tratamento', label: 'Em tratamento' },
  { value: 'alta', label: 'Alta' },
  { value: 'inativo', label: 'Inativo' },
]

interface Props {
  tutores: Array<{ id: string; nome: string }>
  defaultTutorId?: string
}

/**
 * Formulário de criação de paciente — Client Component.
 * Usa fetch para /api/pets + useToast para feedback visual.
 */
export function PacienteForm({ tutores, defaultTutorId }: Props) {
  const router = useRouter()
  const { toast } = useToast()
  const [isPending, startTransition] = useTransition()
  const [submissionLocked, setSubmissionLocked] = useState(false)
  const [requiresVerification, setRequiresVerification] = useState(false)
  const submitInFlightRef = useRef(false)
  const formRef = useRef<HTMLFormElement>(null)
  const [invalidos, setInvalidos] = useState<Set<string>>(() => new Set())
  const [resumo, setResumo] = useState<string | null>(null)
  const [tentativa, setTentativa] = useState(0)
  useFocusFirstInvalid(formRef, tentativa)
  const erroDe = (name: string) => (invalidos.has(name) ? SUMMARY_ID : null)

  const temTutores = tutores.length > 0

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()

    const form = e.currentTarget
    const fd = new FormData(form)
    const nome = (fd.get('nome') as string)?.trim()
    const tutor_id = (fd.get('tutor_id') as string)?.trim()
    const especie = (fd.get('especie') as string)?.trim()
    setInvalidos(new Set())
    setResumo(null)

    if (!nome || !tutor_id || !especie) {
      // AC8/AC9: mesma regra e mesmo texto; o texto também fica no resumo do formulário.
      setInvalidos(new Set([!nome && 'nome', !especie && 'especie', !tutor_id && 'tutor_id'].filter((n): n is string => Boolean(n))))
      setResumo(REQUIRED_MESSAGE)
      setTentativa((n) => n + 1)
      toast({
        type: 'warning',
        title: 'Campos obrigatórios',
        message: REQUIRED_MESSAGE,
      })
      return
    }

    if (!form.reportValidity()) {
      setInvalidos(invalidControlNames(form))
      setResumo(INVALID_FORMAT_MESSAGE)
      setTentativa((n) => n + 1)
      toast({
        type: 'warning',
        title: 'Revise os campos',
        message: INVALID_FORMAT_MESSAGE,
      })
      return
    }
    if (submitInFlightRef.current) return
    submitInFlightRef.current = true
    setSubmissionLocked(true)

    const idadeAnosRaw = fd.get('idade_anos') as string
    const idadeMesesRaw = fd.get('idade_meses') as string
    const pesoRaw = fd.get('peso_atual') as string
    const payload = {
      nome,
      tutor_id,
      especie,
      raca: (fd.get('raca') as string)?.trim() || null,
      idade_anos: idadeAnosRaw ? Number(idadeAnosRaw) : null,
      idade_meses: idadeMesesRaw ? Number(idadeMesesRaw) : null,
      peso_atual: pesoRaw ? Number(pesoRaw) : null,
      status_paciente: (fd.get('status_paciente') as string) || 'ativo',
    }

    startTransition(async () => {
      let releaseSubmission = true
      try {
        const result = await requestJsonMutation('/api/pets', payload)

        if (!result.ok || !result.id) {
          if (isMutationOutcomeAmbiguous(result)) {
            releaseSubmission = false
            setRequiresVerification(true)
          }
          const copy = getMutationErrorCopy(result, 'paciente')
          toast({
            type: 'error',
            ...copy,
          })
          return
        }

        releaseSubmission = false

        toast({
          type: 'success',
          title: 'Paciente salvo!',
          message: `${nome} foi cadastrado com sucesso.`,
        })

        router.push(`/lab/pacientes/${result.id}/laudos`)
        router.refresh()
      } finally {
        if (releaseSubmission) {
          submitInFlightRef.current = false
          setSubmissionLocked(false)
        }
      }
    })
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="space-y-6" noValidate aria-busy={isPending}>
      {/* Dados do paciente */}
      <div className="bg-white dark:bg-white/5 rounded-2xl border border-slate-100 dark:border-white/10 p-6 space-y-5">
        <div className="flex items-center gap-2 mb-1">
          <PawPrint className="h-4 w-4 text-brand-500" aria-hidden />
          <h2 className="font-semibold text-slate-800 dark:text-white text-sm uppercase tracking-wider">
            Dados do paciente
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div className="sm:col-span-2">
            <Field id="nome" label="Nome do animal" required labelClassName={LABEL_CLASS} externalErrorId={erroDe('nome')}>
              {(control) => (
              <input
                {...control}
                name="nome"
                type="text"
                required
                maxLength={120}
                placeholder="Ex: Thor, Luna, Mia…"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-500 dark:border-white/40 aria-[invalid=true]:border-red-600 dark:aria-[invalid=true]:border-red-400 bg-white dark:bg-white/5 text-sm text-slate-900 dark:text-white placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent transition-all"
              />
              )}
            </Field>
          </div>

          <div>
            <Field id="especie" label="Espécie" required labelClassName={LABEL_CLASS} externalErrorId={erroDe('especie')}>
              {(control) => (
              <select
                {...control}
                name="especie"
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-500 dark:border-white/40 aria-[invalid=true]:border-red-600 dark:aria-[invalid=true]:border-red-400 bg-white dark:bg-white/5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent transition-all"
              >
                <option value="">Selecione…</option>
                {especies.map(e => (
                  <option key={e.value} value={e.value}>{e.label}</option>
                ))}
              </select>
              )}
            </Field>
          </div>

          <div>
            <Field id="raca" label="Raça" labelClassName={LABEL_CLASS} externalErrorId={erroDe('raca')}>
              {(control) => (
              <input
                {...control}
                name="raca"
                type="text"
                maxLength={120}
                placeholder="Ex: Golden Retriever, SRD…"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-500 dark:border-white/40 aria-[invalid=true]:border-red-600 dark:aria-[invalid=true]:border-red-400 bg-white dark:bg-white/5 text-sm text-slate-900 dark:text-white placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent transition-all"
              />
              )}
            </Field>
          </div>

          <div>
            <Field id="status_paciente" label="Status clínico" labelClassName={LABEL_CLASS} externalErrorId={erroDe('status_paciente')}>
              {(control) => (
              <select
                {...control}
                name="status_paciente"
                defaultValue="ativo"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-500 dark:border-white/40 aria-[invalid=true]:border-red-600 dark:aria-[invalid=true]:border-red-400 bg-white dark:bg-white/5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent transition-all"
              >
                {statusOptions.map(s => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
              )}
            </Field>
          </div>
        </div>
      </div>

      {/* Tutor responsável */}
      <div className="bg-white dark:bg-white/5 rounded-2xl border border-slate-100 dark:border-white/10 p-6 space-y-5">
        <div className="flex items-center gap-2 mb-1">
          <User className="h-4 w-4 text-brand-500" aria-hidden />
          <h2 className="font-semibold text-slate-800 dark:text-white text-sm uppercase tracking-wider">
            Tutor responsável
          </h2>
        </div>

        {temTutores ? (
          <Field id="tutor_id" label="Tutor" required labelClassName={LABEL_CLASS} externalErrorId={erroDe('tutor_id')}>
            {(control) => (
            <select
              {...control}
              name="tutor_id"
              required
              defaultValue={defaultTutorId ?? ''}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-500 dark:border-white/40 aria-[invalid=true]:border-red-600 dark:aria-[invalid=true]:border-red-400 bg-white dark:bg-white/5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent transition-all"
            >
              <option value="">Selecione o tutor…</option>
              {tutores.map(t => (
                <option key={t.id} value={t.id}>{t.nome}</option>
              ))}
            </select>
            )}
          </Field>
        ) : (
          <div>
            <p className={LABEL_CLASS}>Tutor (obrigatório)</p>
            <div className="px-4 py-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 text-sm text-amber-800 dark:text-amber-300">
              Nenhum tutor cadastrado.{' '}
              <Link href="/lab/tutores/novo" className="font-semibold underline hover:no-underline">
                Cadastre um tutor primeiro
              </Link>{' '}
              e volte aqui.
            </div>
          </div>
        )}
      </div>

      {/* Dados físicos */}
      <div className="bg-white dark:bg-white/5 rounded-2xl border border-slate-100 dark:border-white/10 p-6 space-y-5">
        <div className="flex items-center gap-2 mb-1">
          <Scale className="h-4 w-4 text-brand-500" aria-hidden />
          <h2 className="font-semibold text-slate-800 dark:text-white text-sm uppercase tracking-wider">
            Dados físicos <span className="text-muted font-normal normal-case">(opcional)</span>
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <div>
            <Field id="idade_anos" label="Idade (anos)" labelClassName={LABEL_CLASS} externalErrorId={erroDe('idade_anos')}>
              {(control) => (
              <input
                {...control}
                name="idade_anos"
                type="number"
                min={0}
                max={40}
                step={1}
                placeholder="0"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-500 dark:border-white/40 aria-[invalid=true]:border-red-600 dark:aria-[invalid=true]:border-red-400 bg-white dark:bg-white/5 text-sm text-slate-900 dark:text-white placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent transition-all"
              />
              )}
            </Field>
          </div>

          <div>
            <Field id="idade_meses" label="Idade (meses)" labelClassName={LABEL_CLASS} externalErrorId={erroDe('idade_meses')}>
              {(control) => (
              <input
                {...control}
                name="idade_meses"
                type="number"
                min={0}
                max={11}
                step={1}
                placeholder="0"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-500 dark:border-white/40 aria-[invalid=true]:border-red-600 dark:aria-[invalid=true]:border-red-400 bg-white dark:bg-white/5 text-sm text-slate-900 dark:text-white placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent transition-all"
              />
              )}
            </Field>
          </div>

          <div>
            <Field id="peso_atual" label="Peso (kg)" labelClassName={LABEL_CLASS} externalErrorId={erroDe('peso_atual')}>
              {(control) => (
              <input
                {...control}
                name="peso_atual"
                type="number"
                min={0.01}
                max={250}
                step={0.1}
                placeholder="0.0"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-500 dark:border-white/40 aria-[invalid=true]:border-red-600 dark:aria-[invalid=true]:border-red-400 bg-white dark:bg-white/5 text-sm text-slate-900 dark:text-white placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent transition-all"
              />
              )}
            </Field>
          </div>
        </div>
      </div>

      {/* Ações */}
      <FormErrorSummary
        id={SUMMARY_ID}
        minimum={1}
        className={FORM_ERROR_SUMMARY_CLASS}
        items={resumo ? [{ message: resumo }] : []}
      />
      {requiresVerification && (
        <div
          role="alert"
          className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
        >
          O resultado deste envio não pôde ser confirmado.{' '}
          <Link href="/lab/pacientes" className="font-semibold underline hover:no-underline">
            Confira a lista de pacientes
          </Link>{' '}
          antes de iniciar um novo cadastro.
        </div>
      )}
      <div className="flex items-center justify-end gap-3 pb-2">
        <Link
          href="/lab/pacientes"
          className="px-5 py-2.5 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
        >
          Cancelar
        </Link>
        <button
          type="submit"
          id="btn-salvar-paciente"
          disabled={!temTutores || submissionLocked || isPending}
          className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-brand-500 text-white text-sm font-semibold hover:bg-brand-600 transition-colors shadow-sm disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              Salvando…
            </>
          ) : requiresVerification ? (
            'Confira a lista antes de reenviar'
          ) : (
            'Salvar paciente'
          )}
        </button>
      </div>
    </form>
  )
}
