/**
 * @file peso-controller.ts
 * Gerenciamento local do histórico de peso corporal.
 * Todos os dados são armazenados apenas no localStorage do navegador — sem servidor.
 */

import type { Especie, ECC } from './dieta-renal-calculator'
import { isCivilDate } from './civil-date.ts'

// ─── Tipos ────────────────────────────────────────────────────────────────────

export interface RegistroPeso {
  id: string
  /** Nome do paciente (opcional) */
  nomePaciente?: string
  especie: Especie
  pesoKg: number
  ecc: ECC
  /** Data no formato ISO 8601: YYYY-MM-DD */
  data: string
  observacoes?: string
  /** Timestamp de criação (ms) */
  criadoEm: number
}

export interface HistoricoPeso {
  pacienteId: string
  nomePaciente: string
  especie: Especie
  registros: RegistroPeso[]
}

// ─── Constantes ───────────────────────────────────────────────────────────────

const STORAGE_KEY = 'vetdorim:peso-historico'
const MAX_REGISTROS = 500 // limite de segurança para o localStorage
let ultimoErroStorage: string | null = null

/**
 * REL-FIX-027 (B-65, D5): erro controlado do histórico de peso. Só os textos deste
 * módulo chegam à tela (o componente reconhece a classe por `instanceof`); o erro
 * cru do navegador nunca é repassado.
 */
export class RegistroPesoError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'RegistroPesoError'
  }
}

// ─── Utilidades ───────────────────────────────────────────────────────────────

function dataAtualLocalISO(): string {
  const agora = new Date()
  const ano = agora.getFullYear()
  const mes = String(agora.getMonth() + 1).padStart(2, '0')
  const dia = String(agora.getDate()).padStart(2, '0')
  return `${ano}-${mes}-${dia}`
}

function gerarId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

function registroValido(value: unknown): value is RegistroPeso {
  if (!value || typeof value !== 'object') return false
  const registro = value as Partial<RegistroPeso>
  return (
    typeof registro.id === 'string' &&
    (registro.especie === 'cao' || registro.especie === 'gato') &&
    typeof registro.pesoKg === 'number' &&
    Number.isFinite(registro.pesoKg) &&
    typeof registro.ecc === 'number' &&
    registro.ecc >= 1 &&
    registro.ecc <= 9 &&
    typeof registro.data === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(registro.data) &&
    typeof registro.criadoEm === 'number' &&
    Number.isFinite(registro.criadoEm)
  )
}

function lerStorage(): RegistroPeso[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      ultimoErroStorage = null
      return []
    }
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed) || !parsed.every(registroValido)) {
      throw new Error('Formato de histórico inválido')
    }
    ultimoErroStorage = null
    return parsed
  } catch {
    ultimoErroStorage =
      'O histórico local não pôde ser lido. Exporte uma cópia do armazenamento do navegador antes de limpar ou substituir os dados.'
    return []
  }
}

function escreverStorage(registros: RegistroPeso[]): void {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(registros))
    ultimoErroStorage = null
  } catch {
    ultimoErroStorage =
      'O navegador não permitiu salvar o histórico. Verifique o espaço disponível e as configurações de armazenamento antes de tentar novamente.'
    throw new RegistroPesoError(ultimoErroStorage)
  }
}

// ─── API Pública ─────────────────────────────────────────────────────────────

/**
 * Salva um novo registro de peso no histórico local.
 *
 * @param dados - Dados do registro (sem id e criadoEm — gerados automaticamente)
 * @returns Registro salvo com id e timestamp
 */
export function salvarPeso(
  dados: Omit<RegistroPeso, 'id' | 'criadoEm'>,
): RegistroPeso {
  if (!isCivilDate(dados.data)) {
    throw new RegistroPesoError('Data do registro inválida. Use o formato YYYY-MM-DD.')
  }
  if (dados.data > dataAtualLocalISO()) {
    throw new RegistroPesoError('A data do registro não pode estar no futuro.')
  }

  const historico = lerStorage()
  if (ultimoErroStorage) throw new RegistroPesoError(ultimoErroStorage)
  if (historico.length >= MAX_REGISTROS) {
    throw new RegistroPesoError(
      `O limite de ${MAX_REGISTROS} registros foi atingido. Exporte o histórico e remova registros conscientemente antes de continuar.`,
    )
  }

  const registro: RegistroPeso = {
    ...dados,
    id: gerarId(),
    criadoEm: Date.now(),
  }

  const atualizado = [registro, ...historico]
  escreverStorage(atualizado)
  return registro
}

/**
 * Lista todos os registros de peso, ordenados do mais recente para o mais antigo.
 *
 * @param filtro - Filtro opcional por nome do paciente (case-insensitive)
 * @returns Lista de registros
 */
export function listarPesos(filtro?: { nomePaciente?: string }): RegistroPeso[] {
  const ordenados = [...lerStorage()].sort((a, b) => b.criadoEm - a.criadoEm)

  if (filtro?.nomePaciente) {
    const termo = filtro.nomePaciente.toLowerCase()
    return ordenados.filter((r) =>
      r.nomePaciente?.toLowerCase().includes(termo),
    )
  }

  return ordenados
}

/** Retorna um aviso seguro quando o histórico local não pôde ser validado. */
export function obterErroStorage(): string | null {
  return ultimoErroStorage
}

/**
 * Deleta um registro pelo id.
 *
 * @param id - Identificador do registro
 * @returns true se removido, false se não encontrado
 */
export function deletarPeso(id: string): boolean {
  const historico = lerStorage()
  const filtrado = historico.filter((r) => r.id !== id)
  if (filtrado.length === historico.length) return false
  escreverStorage(filtrado)
  return true
}

/**
 * Remove todos os registros do histórico.
 */
export function limparHistorico(): void {
  if (typeof window !== 'undefined') {
    localStorage.removeItem(STORAGE_KEY)
  }
}

/**
 * Exporta o histórico como string CSV.
 *
 * @param registros - Lista de registros a exportar
 * @returns Conteúdo CSV como string
 */
export function exportarCSV(registros: RegistroPeso[]): string {
  const header = 'Data,Paciente,Espécie,Peso (kg),ECC,Observações'
  const especies: Record<Especie, string> = { cao: 'Cão', gato: 'Gato' }

  const csvCell = (value: string | number): string => {
    let text = String(value).replace(/\r?\n/g, ' ')
    // Evita que Excel/Sheets interpretem dados livres como fórmulas.
    if (/^[=+\-@]/.test(text)) text = `'${text}`
    return `"${text.replace(/"/g, '""')}"`
  }

  const linhas = registros.map((r) => {
    const cols = [
      csvCell(r.data),
      csvCell(r.nomePaciente ?? '-'),
      csvCell(especies[r.especie]),
      csvCell(r.pesoKg.toFixed(2)),
      csvCell(r.ecc.toString()),
      csvCell(r.observacoes ?? ''),
    ]
    return cols.join(',')
  })

  return [header, ...linhas].join('\n')
}

/**
 * Dispara o download do CSV no navegador.
 *
 * @param registros - Registros a exportar
 * @param nomeArquivo - Nome do arquivo (sem extensão)
 */
export function downloadCSV(
  registros: RegistroPeso[],
  nomeArquivo = 'historico-peso-vetdorim',
): void {
  const csv = exportarCSV(registros)
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${nomeArquivo}.csv`
  link.click()
  URL.revokeObjectURL(url)
}

/**
 * Retorna o total de registros no histórico.
 */
export function contarRegistros(): number {
  return lerStorage().length
}

/**
 * REL-FIX-034 (B-75): texto seguro para uma falha do histórico local. Só a mensagem
 * de `RegistroPesoError` (texto deste módulo) chega à tela; qualquer outro erro vira
 * o texto fixo de reserva, sem repassar o erro cru do navegador.
 */
export function avisoDeFalhaDoHistorico(error: unknown): string {
  return error instanceof RegistroPesoError
    ? error.message
    : 'Não foi possível salvar o histórico neste navegador.'
}

/**
 * REL-FIX-034 (B-75): exclui um registro sem lançar. Se o navegador recusar gravar,
 * devolve o aviso para a tela e o histórico gravado fica como estava.
 *
 * @param id - Identificador do registro
 * @returns `removido` como em `deletarPeso`; `aviso` nulo, ou o texto da falha
 */
export function deletarPesoComAviso(id: string): { removido: boolean; aviso: string | null } {
  try {
    return { removido: deletarPeso(id), aviso: null }
  } catch (error) {
    return { removido: false, aviso: avisoDeFalhaDoHistorico(error) }
  }
}

/** REL-FIX-037 (B-85): texto fixo quando o navegador recusa apagar o histórico. */
export const AVISO_FALHA_AO_APAGAR =
  'O navegador não permitiu apagar o histórico. Verifique as configurações de armazenamento antes de tentar novamente.'

/**
 * REL-FIX-037 (B-85): apaga o histórico sem lançar. Se o navegador recusar a remoção,
 * devolve o aviso para a tela e o histórico gravado fica como estava (nada é regravado).
 *
 * @returns `limpo` verdadeiro se apagou; `aviso` nulo, ou o texto da falha
 */
export function limparHistoricoComAviso(): { limpo: boolean; aviso: string | null } {
  try {
    limparHistorico()
    return { limpo: true, aviso: null }
  } catch {
    return { limpo: false, aviso: AVISO_FALHA_AO_APAGAR }
  }
}
