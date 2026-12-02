'use client'

import { useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { User, Phone, MapPin, Loader2 } from 'lucide-react'
import { useToast } from '@/components/ui/Toast'
import { Field, FormErrorSummary, FORM_ERROR_SUMMARY_CLASS } from '@/components/ui/Field'
import { useFocusFirstInvalid } from '@/hooks/useFocusFirstInvalid'
import {
  getMutationErrorCopy,
  isMutationOutcomeAmbiguous,
  requestJsonMutation,
} from '@/lib/client-mutation'

const LABEL_CLASS = 'block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5'
const SUMMARY_ID = 'tutor-resumo'
const REQUIRED_MESSAGE = 'Preencha o nome completo e o telefone antes de salvar.'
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

interface TutorPayload {
  nome: string
  telefone: string
  email: string | null
  cpf: string | null
  cep: string | null
  endereco: string | null
  cidade: string | null
  estado: string | null
}

/**
 * Formulário de criação de tutor — Client Component.
 * Usa fetch + useToast para exibir erros/sucesso como popup.
 */
export function TutorForm() {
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

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()

    const form = e.currentTarget
    const fd = new FormData(form)
    const nome = (fd.get('nome') as string)?.trim()
    const telefone = (fd.get('telefone') as string)?.trim()
    setInvalidos(new Set())
    setResumo(null)

    if (!nome || !telefone) {
      // AC8/AC9: mesma regra e mesmo texto; o texto também fica no resumo do formulário.
      setInvalidos(new Set([!nome && 'nome', !telefone && 'telefone'].filter((n): n is string => Boolean(n))))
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

    const payload: TutorPayload = {
      nome,
      telefone,
      email: (fd.get('email') as string)?.trim() || null,
      cpf: (fd.get('cpf') as string)?.trim() || null,
      cep: (fd.get('cep') as string)?.trim() || null,
      endereco: (fd.get('endereco') as string)?.trim() || null,
      cidade: (fd.get('cidade') as string)?.trim() || null,
      estado: (fd.get('estado') as string)?.trim() || null,
    }

    startTransition(async () => {
      let releaseSubmission = true
      try {
        const result = await requestJsonMutation('/api/tutores', payload)

        if (!result.ok || !result.id) {
          if (isMutationOutcomeAmbiguous(result)) {
            releaseSubmission = false
            setRequiresVerification(true)
          }
          const copy = getMutationErrorCopy(result, 'tutor')
          toast({
            type: 'error',
            ...copy,
          })
          return
        }

        releaseSubmission = false

        toast({
          type: 'success',
          title: 'Tutor salvo!',
          message: `${nome} foi cadastrado com sucesso.`,
        })

        router.push(`/lab/tutores/${result.id}`)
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
      {/* Dados pessoais */}
      <div className="bg-white dark:bg-white/5 rounded-2xl border border-slate-100 dark:border-white/10 p-6 space-y-5">
        <div className="flex items-center gap-2 mb-1">
          <User className="h-4 w-4 text-brand-500" aria-hidden />
          <h2 className="font-semibold text-slate-800 dark:text-white text-sm uppercase tracking-wider">
            Dados pessoais
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div className="sm:col-span-2">
            <Field id="nome" label="Nome completo" required labelClassName={LABEL_CLASS} externalErrorId={erroDe('nome')}>
              {(control) => (
              <input
                {...control}
                name="nome"
                type="text"
                required
                maxLength={120}
                autoComplete="name"
                placeholder="Ex: Ana Paula Ferreira"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-500 dark:border-white/40 aria-[invalid=true]:border-red-600 dark:aria-[invalid=true]:border-red-400 bg-white dark:bg-white/5 text-sm text-slate-900 dark:text-white placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent transition-all"
              />
              )}
            </Field>
          </div>

          <div>
            <Field id="cpf" label="CPF" labelClassName={LABEL_CLASS} externalErrorId={erroDe('cpf')}>
              {(control) => (
              <input
                {...control}
                name="cpf"
                type="text"
                autoComplete="off"
                placeholder="000.000.000-00"
                maxLength={14}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-500 dark:border-white/40 aria-[invalid=true]:border-red-600 dark:aria-[invalid=true]:border-red-400 bg-white dark:bg-white/5 text-sm text-slate-900 dark:text-white placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent transition-all"
              />
              )}
            </Field>
          </div>
        </div>
      </div>

      {/* Contato */}
      <div className="bg-white dark:bg-white/5 rounded-2xl border border-slate-100 dark:border-white/10 p-6 space-y-5">
        <div className="flex items-center gap-2 mb-1">
          <Phone className="h-4 w-4 text-brand-500" aria-hidden />
          <h2 className="font-semibold text-slate-800 dark:text-white text-sm uppercase tracking-wider">
            Contato
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <Field id="telefone" label="Telefone / WhatsApp" required labelClassName={LABEL_CLASS} externalErrorId={erroDe('telefone')}>
              {(control) => (
              <input
                {...control}
                name="telefone"
                type="tel"
                required
                maxLength={32}
                autoComplete="tel"
                placeholder="(27) 99999-9999"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-500 dark:border-white/40 aria-[invalid=true]:border-red-600 dark:aria-[invalid=true]:border-red-400 bg-white dark:bg-white/5 text-sm text-slate-900 dark:text-white placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent transition-all"
              />
              )}
            </Field>
          </div>

          <div>
            <Field id="email" label="E-mail" labelClassName={LABEL_CLASS} externalErrorId={erroDe('email')}>
              {(control) => (
              <input
                {...control}
                name="email"
                type="email"
                maxLength={254}
                autoComplete="email"
                placeholder="tutor@email.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-500 dark:border-white/40 aria-[invalid=true]:border-red-600 dark:aria-[invalid=true]:border-red-400 bg-white dark:bg-white/5 text-sm text-slate-900 dark:text-white placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent transition-all"
              />
              )}
            </Field>
          </div>
        </div>
      </div>

      {/* Endereço */}
      <div className="bg-white dark:bg-white/5 rounded-2xl border border-slate-100 dark:border-white/10 p-6 space-y-5">
        <div className="flex items-center gap-2 mb-1">
          <MapPin className="h-4 w-4 text-brand-500" aria-hidden />
          <h2 className="font-semibold text-slate-800 dark:text-white text-sm uppercase tracking-wider">
            Endereço <span className="text-muted font-normal normal-case">(opcional)</span>
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <div className="sm:col-span-2">
            <Field id="endereco" label="Logradouro" labelClassName={LABEL_CLASS} externalErrorId={erroDe('endereco')}>
              {(control) => (
              <input
                {...control}
                name="endereco"
                type="text"
                maxLength={255}
                autoComplete="street-address"
                placeholder="Rua, Avenida…"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-500 dark:border-white/40 aria-[invalid=true]:border-red-600 dark:aria-[invalid=true]:border-red-400 bg-white dark:bg-white/5 text-sm text-slate-900 dark:text-white placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent transition-all"
              />
              )}
            </Field>
          </div>

          <div>
            <Field id="cep" label="CEP" labelClassName={LABEL_CLASS} externalErrorId={erroDe('cep')}>
              {(control) => (
              <input
                {...control}
                name="cep"
                type="text"
                autoComplete="postal-code"
                placeholder="29000-000"
                maxLength={9}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-500 dark:border-white/40 aria-[invalid=true]:border-red-600 dark:aria-[invalid=true]:border-red-400 bg-white dark:bg-white/5 text-sm text-slate-900 dark:text-white placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent transition-all"
              />
              )}
            </Field>
          </div>

          <div>
            <Field id="cidade" label="Cidade" labelClassName={LABEL_CLASS} externalErrorId={erroDe('cidade')}>
              {(control) => (
              <input
                {...control}
                name="cidade"
                type="text"
                maxLength={120}
                autoComplete="address-level2"
                placeholder="Cidade"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-500 dark:border-white/40 aria-[invalid=true]:border-red-600 dark:aria-[invalid=true]:border-red-400 bg-white dark:bg-white/5 text-sm text-slate-900 dark:text-white placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent transition-all"
              />
              )}
            </Field>
          </div>

          <div className="sm:col-span-2">
            <Field id="estado" label="Estado (UF)" labelClassName={LABEL_CLASS} externalErrorId={erroDe('estado')}>
              {(control) => (
              <select
                {...control}
                name="estado"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-500 dark:border-white/40 aria-[invalid=true]:border-red-600 dark:aria-[invalid=true]:border-red-400 bg-white dark:bg-white/5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent transition-all"
              >
                <option value="">Selecione…</option>
                {['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'].map(uf => (
                  <option key={uf} value={uf}>{uf}</option>
                ))}
              </select>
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
          <Link href="/lab/tutores" className="font-semibold underline hover:no-underline">
            Confira a lista de tutores
          </Link>{' '}
          antes de iniciar um novo cadastro.
        </div>
      )}
      <div className="flex items-center justify-end gap-3 pb-2">
        <Link
          href="/lab/tutores"
          className="px-5 py-2.5 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
        >
          Cancelar
        </Link>
        <button
          type="submit"
          id="btn-salvar-tutor"
          disabled={submissionLocked || isPending}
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
            'Salvar tutor'
          )}
        </button>
      </div>
    </form>
  )
}
