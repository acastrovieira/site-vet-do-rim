// Leitura do peso digitado no cadastro de paciente (`/lab/pacientes/novo`).
//
// Por que existe (LAB-FIX-001): o campo era `input type="number"` com `min={0.01}` e
// `step={0.1}`. O navegador conta o passo a partir do mínimo, então só aceitava 0,01, 0,11,
// 0,21… e recusava 4,5 ou 14 ("Digite um valor válido"); no celular, a vírgula ainda dependia
// do teclado. O campo passa a ser de texto com `inputMode="decimal"`, lido aqui.
//
// Regra: vírgula ou ponto como separador decimal (`decimal-input.ts`), no máximo 3 casas
// (quilos e gramas: "4,250" = 4 kg e 250 g) e a mesma faixa da rota e do banco (0,01 a 250 kg).
import { readDecimalInput } from './decimal-input.ts'

export const PESO_PACIENTE = { min: 0.01, max: 250, casas: 3 } as const

export const PESO_PACIENTE_MENSAGENS = {
  formato: 'Peso: use só números, com vírgula ou ponto. Exemplo: 4,5 ou 4.5.',
  casas: 'Peso: use no máximo 3 casas decimais (gramas). Exemplo: 4,250.',
  faixa: 'Peso: informe um valor entre 0,01 e 250 kg.',
} as const

export type PesoPaciente =
  | { kind: 'empty' }
  | { kind: 'invalid'; message: string }
  | { kind: 'value'; value: number }

export function readPesoPaciente(raw: string | null | undefined): PesoPaciente {
  const read = readDecimalInput(raw)
  if (read.kind === 'empty') return { kind: 'empty' }
  if (read.kind === 'invalid') return { kind: 'invalid', message: PESO_PACIENTE_MENSAGENS.formato }

  const fracao = (raw ?? '').trim().split(/[.,]/)[1] ?? ''
  if (fracao.length > PESO_PACIENTE.casas) {
    return { kind: 'invalid', message: PESO_PACIENTE_MENSAGENS.casas }
  }
  if (read.value < PESO_PACIENTE.min || read.value > PESO_PACIENTE.max) {
    return { kind: 'invalid', message: PESO_PACIENTE_MENSAGENS.faixa }
  }
  return { kind: 'value', value: read.value }
}

/** Peso para exibição: vírgula decimal, até 3 casas, sem zeros à direita ("4,25", "4,125"). */
export function formatPesoKg(peso: number): string {
  return peso.toLocaleString('pt-BR', { maximumFractionDigits: PESO_PACIENTE.casas })
}
