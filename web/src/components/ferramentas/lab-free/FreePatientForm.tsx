'use client'

import { useRef, useState } from 'react'
import type { FreePatient } from '@/lib/lab-free/types'
import { freeSpeciesLabel } from '@/lib/lab-free/species-label'
import {
  FreeLabStorageError,
  getFreeLabMutationErrorCopy,
  isBlockingFreeLabStorageError,
  savePatient,
} from '@/lib/lab-free/storage'
import { generateId } from '@/lib/lab-free/id'
import { PawPrint, X } from 'lucide-react'
import { useAccessibleDialog } from '@/hooks/useAccessibleDialog'
import { Field, FormErrorSummary } from '@/components/ui/Field'
import { useFormErrorFeedback } from '@/hooks/useFormErrorFeedback'
import { orderedErrorLabels, withoutFieldError } from '@/lib/forms/field-a11y'

interface Props {
  revision: number
  onSave: (p: FreePatient) => Promise<void>
  onCancel: () => void
  onRefresh: () => Promise<boolean>
  onStorageError: (error: unknown) => void
}

function getLocalIsoDate(now = new Date()) {
  const localTime = new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
  return localTime.toISOString().slice(0, 10)
}

type PatientFormState = {
  petName: string
  species: string
  breed: string
  sex: 'Macho' | 'Fêmea'
  birthDate: string
  tutorName: string
}
type PatientFieldKey = keyof PatientFormState

/** Campos em ordem de DOM (rótulos do resumo de erros, ITER-005 AC8). */
const PATIENT_FIELDS: { key: PatientFieldKey; label: string }[] = [
  { key: 'petName', label: 'Nome do Pet' },
  { key: 'species', label: 'Espécie' },
  { key: 'breed', label: 'Raça' },
  { key: 'sex', label: 'Sexo' },
  { key: 'birthDate', label: 'Nascimento' },
  { key: 'tutorName', label: 'Nome do Tutor' },
]

/**
 * Modal de cadastro simplificado de paciente.
 * Sem campos de auth — versão gratuita.
 */
export function FreePatientForm({ revision, onSave, onCancel, onRefresh, onStorageError }: Props) {
  const [form, setForm] = useState<PatientFormState>({
    petName: '',
    species: 'Canino',
    breed: '',
    sex: 'Macho',
    birthDate: '',
    tutorName: '',
  })
  // Erros de campo (ligados ao controle pelo Field) × erro geral de gravação (role="alert").
  const [errors, setErrors] = useState<Partial<Record<PatientFieldKey, string>>>({})
  const [generalError, setGeneralError] = useState('')
  const [saving, setSaving] = useState(false)
  const formRef = useRef<HTMLFormElement>(null)
  const { summary, reportErrors } = useFormErrorFeedback(formRef)
  const petNameRef = useRef<HTMLInputElement>(null)
  const saveInFlightRef = useRef(false)
  const dialogRef = useAccessibleDialog({
    open: true,
    onClose: onCancel,
    closeDisabled: saving,
    initialFocusRef: petNameRef,
  })

  function set(field: PatientFieldKey, value: string) {
    setForm(f => ({ ...f, [field]: value }))
    setErrors(prev => withoutFieldError(prev, field))
    setGeneralError('')
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const errs: Partial<Record<PatientFieldKey, string>> = {}
    if (!form.petName.trim()) errs.petName = 'Nome do pet é obrigatório.'
    if (!form.tutorName.trim()) errs.tutorName = 'Nome do tutor é obrigatório.'
    if (form.birthDate && form.birthDate > getLocalIsoDate()) errs.birthDate = 'A data de nascimento não pode estar no futuro.'
    setErrors(errs)
    setGeneralError('')
    reportErrors(orderedErrorLabels(PATIENT_FIELDS, errs))
    if (Object.keys(errs).length > 0) return
    if (saveInFlightRef.current) return
    saveInFlightRef.current = true
    setSaving(true)

    try {
      const patient: FreePatient = {
        id: generateId('PAT'),
        ...form,
        petName: form.petName.trim(),
        tutorName: form.tutorName.trim(),
        breed: form.breed.trim(),
        createdAt: new Date().toISOString(),
      }
      await savePatient(patient, revision)
      await onSave(patient)
    } catch (error) {
      saveInFlightRef.current = false
      setSaving(false)
      if (isBlockingFreeLabStorageError(error)) {
        onStorageError(error)
        return
      }
      setGeneralError(getFreeLabMutationErrorCopy(error))
      if (error instanceof FreeLabStorageError && error.code === 'CONFLICT') {
        await onRefresh()
      }
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-3 backdrop-blur-sm sm:items-center sm:p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="free-patient-dialog-title"
        tabIndex={-1}
        className="w-full max-w-lg max-h-[calc(100dvh-1.5rem)] overflow-y-auto animate-fade-up rounded-2xl border border-slate-100 bg-white shadow-2xl dark:border-white/10 dark:bg-[#0F2244]"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-50">
              <PawPrint className="h-4 w-4 text-brand-500" aria-hidden />
            </div>
            <h2 id="free-patient-dialog-title" className="font-display text-lg font-bold text-slate-900 dark:text-white">Novo Paciente</h2>
          </div>
          <button type="button" onClick={onCancel} disabled={saving} aria-label="Fechar cadastro de paciente" className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 disabled:cursor-not-allowed disabled:opacity-50 dark:text-science-400 dark:hover:bg-white/5 dark:hover:text-white">
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>

        {/* Form */}
        <form
          ref={formRef}
          onSubmit={handleSubmit}
          aria-busy={saving}
          className="px-6 py-5 dark:[&_select]:bg-[#111827]"
          noValidate
        >
          <FormErrorSummary text={summary} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field id="free-pet-name" name="petName" label="Nome do Pet" requirement="required" error={errors.petName} className="sm:col-span-2">
              {(control) => (
                <input
                  {...control}
                  ref={petNameRef}
                  autoComplete="off"
                  maxLength={120}
                  value={form.petName}
                  onChange={e => set('petName', e.target.value)}
                  placeholder="Ex: Rex"
                />
              )}
            </Field>
            <Field id="free-pet-species" name="species" label="Espécie" requirement="required" error={errors.species}>
              {(control) => (
                <select {...control} value={form.species} onChange={e => set('species', e.target.value)}>
                  {['Canino', 'Felino', 'Equino', 'Bovino', 'Ovino', 'Caprino', 'Ave', 'Réptil', 'Outro'].map(s => (
                    <option key={s} value={s}>{freeSpeciesLabel(s)}</option>
                  ))}
                </select>
              )}
            </Field>
            <Field id="free-pet-breed" name="breed" label="Raça" error={errors.breed}>
              {(control) => (
                <input
                  {...control}
                  maxLength={120}
                  value={form.breed}
                  onChange={e => set('breed', e.target.value)}
                  placeholder="Ex: Labrador"
                />
              )}
            </Field>
            <Field id="free-pet-sex" name="sex" label="Sexo" requirement="required" error={errors.sex}>
              {(control) => (
                <select {...control} value={form.sex} onChange={e => set('sex', e.target.value as 'Macho' | 'Fêmea')}>
                  <option value="Macho">Macho</option>
                  <option value="Fêmea">Fêmea</option>
                </select>
              )}
            </Field>
            <Field id="free-pet-birth-date" name="birthDate" label="Nascimento" error={errors.birthDate}>
              {(control) => (
                <input
                  {...control}
                  type="date"
                  max={getLocalIsoDate()}
                  value={form.birthDate}
                  onChange={e => set('birthDate', e.target.value)}
                />
              )}
            </Field>
            <Field id="free-tutor-name" name="tutorName" label="Nome do Tutor" requirement="required" error={errors.tutorName} className="sm:col-span-2">
              {(control) => (
                <input
                  {...control}
                  autoComplete="name"
                  maxLength={120}
                  value={form.tutorName}
                  onChange={e => set('tutorName', e.target.value)}
                  placeholder="Ex: Maria"
                />
              )}
            </Field>
          </div>

          {generalError && (
            <p id="free-patient-error" role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300">
              {generalError}
            </p>
          )}

          <div className="mt-4 flex gap-3 pt-1">
            <button type="submit" disabled={saving} className="min-h-11 flex-1 rounded-xl bg-brand-500 px-4 py-2.5 text-sm font-bold text-white shadow-md transition-all hover:-translate-y-0.5 hover:bg-brand-600 hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-60">
              {saving ? 'Salvando com proteção…' : 'Salvar Paciente'}
            </button>
            <button type="button" onClick={onCancel} disabled={saving} className="min-h-11 flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/10 dark:bg-transparent dark:text-science-100 dark:hover:bg-white/5">
              Cancelar
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
