// Leitura dos formulários da Reposição Eletrolítica, sem React e sem DOM (HOMOL-001 AC16;
// CLIN-009 do QA gate da ITER-005, absorvido para esta calculadora).
//
// Por que existe: os campos do componente atual são `type="number"` lidos com `parseFloat`;
// o navegador pode descartar a vírgula e "4,5" virar 45. Os campos passam (quando o
// componente for reescrito) a ser de texto, lidos aqui por `readDecimalInput` (vírgula ou
// ponto; entrada malformada recusada).
//
// O que NÃO muda: nenhuma regra clínica. Os limites abaixo são os `min`/`max` que o HTML do
// componente já impõe hoje (`ReposicaoEletroliticaCalculator.tsx:89-277`, sem `noValidate`,
// então o navegador recusa o envio fora deles); este leitor só os preserva, inclusivos. Mudar
// valores é decisão do dono (D-T1b). As listas de frasco e de concentração do KCl são as
// opções do `<select>` atual. Os valores devolvidos têm o mesmo formato que o handler atual
// entrega ao motor (`reposicao-eletrolitica-calculator.ts`); o alvo do bicarbonato em branco
// continua chegando como `NaN`, exatamente o que `parseFloat('')` entregava (o motor usa 14).
import { BAG_SIZES_ML, KCL_CONCENTRATIONS } from '../reposicao-eletrolitica-calculator.ts'
import { readDecimalInput } from './decimal-input.ts'

/** Limites atuais do HTML (min/max inclusivos), lidos de um único lugar. */
export const ELETROLITOS_LIMITES_ENTRADA = {
  kSerum: { min: 0.5, max: 8 },
  weight: { min: 0.5, max: 200 },
  fluidRate: { min: 1, max: 500 },
  hco3m: { min: 1, max: 40 },
  target: { min: 8, max: 24 },
  dose: { min: 0.1, max: 3 },
} as const

export type CampoComLimite = keyof typeof ELETROLITOS_LIMITES_ENTRADA

/**
 * Mensagens de campo. `malformed` repete as palavras da decisão do dono para a IRIS
 * (`ira-form.ts`); as demais são texto de interface a aprovar no inventário de textos
 * (`docs/clinical/eletrolitos/01-especificacao-clinica.md` §6, TXT-GER-06).
 */
export const ELETROLITOS_FORM_MESSAGES = {
  malformed: 'Resultado não é válido',
  required: 'Campo obrigatório',
  outOfRange: (min: number, max: number) => `Valor fora do limite aceito (${formatLimit(min)} a ${formatLimit(max)})`,
  notAnOption: 'Escolha uma das opções da lista',
} as const

function formatLimit(value: number): string {
  return String(value).replace('.', ',')
}

export type FieldErrors<K extends string> = Partial<Record<K, string>>
export type ParseResult<K extends string, V> = { errors: FieldErrors<K>; values: V | null }

type Read = { value: number } | { error: string }

/** Campo obrigatório com limite atual: vazio, malformado ou fora do limite é erro. */
export function readLimitedField(raw: string | null | undefined, field: CampoComLimite): Read {
  const read = readDecimalInput(raw)
  if (read.kind === 'empty') return { error: ELETROLITOS_FORM_MESSAGES.required }
  if (read.kind === 'invalid') return { error: ELETROLITOS_FORM_MESSAGES.malformed }
  const { min, max } = ELETROLITOS_LIMITES_ENTRADA[field]
  if (read.value < min || read.value > max) return { error: ELETROLITOS_FORM_MESSAGES.outOfRange(min, max) }
  return { value: read.value }
}

/** Valor de `<select>`: tem de ser uma das opções oferecidas. */
function readOption(raw: string | null | undefined, options: readonly number[]): Read {
  const read = readDecimalInput(raw)
  if (read.kind === 'empty') return { error: ELETROLITOS_FORM_MESSAGES.required }
  if (read.kind === 'invalid' || !options.includes(read.value)) return { error: ELETROLITOS_FORM_MESSAGES.notAnOption }
  return { value: read.value }
}

function collect<K extends string>(reads: Record<K, Read>): { errors: FieldErrors<K>; numbers: Record<K, number> | null } {
  const errors: FieldErrors<K> = {}
  const numbers = {} as Record<K, number>
  for (const key of Object.keys(reads) as K[]) {
    const read = reads[key]
    if ('error' in read) errors[key] = read.error
    else numbers[key] = read.value
  }
  return { errors, numbers: Object.keys(errors).length > 0 ? null : numbers }
}

// ─── POTÁSSIO ────────────────────────────────────────────────────────────────

export type PotassioRawForm = { kSerum: string | null; weight: string | null; fluidRate: string | null; bagSize: string | null; kclConc: string | null }
export type PotassioFieldKey = keyof PotassioRawForm
export type PotassioFormValues = { k: number; w: number; fluidRate: number; bagSize: number; kclConc: number }

export function parsePotassioForm(raw: PotassioRawForm): ParseResult<PotassioFieldKey, PotassioFormValues> {
  const { errors, numbers } = collect<PotassioFieldKey>({
    kSerum: readLimitedField(raw.kSerum, 'kSerum'),
    weight: readLimitedField(raw.weight, 'weight'),
    fluidRate: readLimitedField(raw.fluidRate, 'fluidRate'),
    bagSize: readOption(raw.bagSize, BAG_SIZES_ML),
    kclConc: readOption(raw.kclConc, KCL_CONCENTRATIONS.map((c) => c.value)),
  })
  if (!numbers) return { errors, values: null }
  return {
    errors: {},
    values: { k: numbers.kSerum, w: numbers.weight, fluidRate: numbers.fluidRate, bagSize: numbers.bagSize, kclConc: numbers.kclConc },
  }
}

// ─── BICARBONATO ─────────────────────────────────────────────────────────────

export type BicarbonatoRawForm = { hco3m: string | null; weight: string | null; target: string | null }
export type BicarbonatoFieldKey = keyof BicarbonatoRawForm
export type BicarbonatoFormValues = { hco3m: number; w: number; target: number }

export function parseBicarbonatoForm(raw: BicarbonatoRawForm): ParseResult<BicarbonatoFieldKey, BicarbonatoFormValues> {
  // Alvo opcional: em branco segue como NaN (o motor atual aplica o padrão); digitado, vale o limite atual.
  const targetBlank = readDecimalInput(raw.target).kind === 'empty'
  const { errors, numbers } = collect<BicarbonatoFieldKey>({
    hco3m: readLimitedField(raw.hco3m, 'hco3m'),
    weight: readLimitedField(raw.weight, 'weight'),
    target: targetBlank ? { value: Number.NaN } : readLimitedField(raw.target, 'target'),
  })
  if (!numbers) return { errors, values: null }
  return { errors: {}, values: { hco3m: numbers.hco3m, w: numbers.weight, target: numbers.target } }
}

// ─── CÁLCIO ──────────────────────────────────────────────────────────────────

export type CalcioRawForm = { product: string | null; weight: string | null; dose: string | null }
export type CalcioFieldKey = 'weight' | 'dose'
export type CalcioFormValues = { product: string | null; w: number; dose: number }

/** O produto segue como veio do `<select>` (o motor decide o que fazer com ele). */
export function parseCalcioForm(raw: CalcioRawForm): ParseResult<CalcioFieldKey, CalcioFormValues> {
  const { errors, numbers } = collect<CalcioFieldKey>({
    weight: readLimitedField(raw.weight, 'weight'),
    dose: readLimitedField(raw.dose, 'dose'),
  })
  if (!numbers) return { errors, values: null }
  return { errors: {}, values: { product: raw.product, w: numbers.weight, dose: numbers.dose } }
}
