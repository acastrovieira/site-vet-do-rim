// Rótulo e cor do status do paciente (`pets.status_paciente`), num lugar só (LAB-FIX-014, B-46).
// Usado pela lista de pacientes, pelas fichas do paciente e do tutor e pelo formulário de
// cadastro. Módulo puro, sem dependência e sem diretiva: entra no grafo do servidor e do cliente.
// Os cinco valores são os do CHECK em supabase/migrations/20260531000000_full_schema_setup.sql;
// mudou o CHECK, muda aqui, em tests/unit/status-paciente.test.ts e no guardrail
// tests/unit/guardrails/status-paciente.test.ts.

export type StatusPaciente = 'ativo' | 'em_tratamento' | 'alta' | 'obito' | 'inativo'

export const STATUS_PACIENTE_LABELS: Readonly<Record<StatusPaciente, { label: string; color: string }>> = {
  ativo: { label: 'Ativo', color: 'bg-green-100 text-green-700 dark:bg-green-500/10 dark:text-green-300' },
  em_tratamento: { label: 'Em tratamento', color: 'bg-blue-100 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300' },
  alta: { label: 'Alta', color: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300' },
  obito: { label: 'Óbito', color: 'bg-slate-200 text-slate-500 dark:bg-white/10 dark:text-science-200' },
  inativo: { label: 'Inativo', color: 'bg-slate-100 text-slate-400 dark:bg-white/10 dark:text-science-400' },
}

const COR_RESERVA = 'bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-science-200'

/**
 * Rótulo e cor do selo. Valor fora dos cinco sai exatamente como veio (sem capitalize nem
 * trim), em cinza; ausente, vazio ou só espaços sai "—". A consulta usa Object.hasOwn porque o
 * valor vem do banco como string ('constructor' não pode achar membro herdado).
 */
export function statusPaciente(valor: string | null | undefined): { label: string; color: string } {
  if (typeof valor === 'string' && Object.hasOwn(STATUS_PACIENTE_LABELS, valor)) {
    const { label, color } = STATUS_PACIENTE_LABELS[valor as StatusPaciente]
    return { label, color }
  }
  const label = typeof valor === 'string' && valor.trim() !== '' ? valor : '—'
  return { label, color: COR_RESERVA }
}

export function statusLabel(valor: string | null | undefined): string {
  return statusPaciente(valor).label
}
