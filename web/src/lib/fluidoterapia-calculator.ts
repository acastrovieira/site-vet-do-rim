/**
 * @file fluidoterapia-calculator.ts
 * Motor da calculadora de fluidoterapia (cães e gatos), sem React nem DOM.
 *
 * Movido literalmente de `components/ferramentas/FluidoterapiaCalculator.tsx`
 * (ITER-004, AC8): constantes, fórmulas, comparações e textos são os mesmos.
 * Ferramenta CONTIDA (invariante 5): a página exibe `ClinicalReviewNotice` e
 * não renderiza a calculadora; reativar exige homologação clínica
 * (`docs/clinical/`). Comportamento fixado pelos testes de caracterização
 * (`tests/unit/caracterizacao-fluidoterapia.test.ts`), sem validação clínica.
 */

// ─── Types ───────────────────────────────────────────────────────────────────

export type Species = 'cao' | 'gato'
export type Goal    = 'manutencao' | 'deficit_manutencao' | 'choque'
export type BagSize = 100 | 250 | 500 | 1000
export type FluidType = 'rl' | 'rs' | 'nacl09'

export const FLUID_LABELS: Record<FluidType, string> = {
  rl:     'Ringer Lactato (isotônico balanceado)',
  rs:     'Ringer Simples (isotônico)',
  nacl09: 'NaCl 0,9% (soro fisiológico)',
}

export const FLUID_NOTES: Record<FluidType, string> = {
  rl:     'Escolha preferencial em acidose metabólica leve, desidratação geral e choque.',
  rs:     'Alternativa ao RL. Sem lactato — evitar em hepatopatia grave.',
  nacl09: 'Preferido em alcalose metabólica, hipercalemia e quando o RL é contraindicado. Risco de acidose hiperclorêmica em grandes volumes.',
}

export const BAG_SIZES: BagSize[] = [100, 250, 500, 1000]

export interface FluidResult {
  maintenancePerDay: number
  maintenancePerHour: number
  deficitVolume: number
  deficitRatePerHour: number
  additionalLossesPerHour: number
  totalRatePerHour: number
  shockBolusVolume?: number
  shockBolusDurationMin?: number
  maxShockDog?: number
  goal: Goal
  dehydrationPct: number
  species: Species
  weightKg: number
  correctionHours: number
  bagSize: BagSize
  fluidType: FluidType
  bagDurationHours: number      // quantas horas dura 1 frasco
  bagsPerDay: number            // frascos necessários por dia
}

// ─── Lookup tables ────────────────────────────────────────────────────────────

export const DEHYDRATION_OPTIONS = [
  { value: '0',  label: '0% — Sem desidratação',                          pct: 0,    severity: 'ok'       },
  { value: '5',  label: '<5% — Sutil (apenas histórico clínico)',          pct: 4,    severity: 'low'      },
  { value: '6',  label: '5–6% — Leve perda de elasticidade cutânea',      pct: 5.5,  severity: 'low'      },
  { value: '8',  label: '6–8% — Turgor reduzido, mucosas pegajosas',      pct: 7,    severity: 'moderate' },
  { value: '10', label: '8–10% — Turgor prolongado, taquicardia',         pct: 9,    severity: 'high'     },
  { value: '12', label: '10–12% — Olhos fundos, pulso fraco',             pct: 11,   severity: 'critical' },
  { value: '15', label: '12–15% — Crítico, choque iminente',              pct: 13.5, severity: 'critical' },
] as const

export const RECOMMENDED_HOURS: Record<string, number> = {
  '0': 24, '5': 24, '6': 24, '8': 12, '10': 8, '12': 6, '15': 4,
}

export const DEHYDRATION_SIGNS: Record<string, string[]> = {
  '0':  ['Sem sinais clínicos de desidratação'],
  '5':  ['Anamnese sugere possível perda hídrica', 'Sem sinais físicos detectáveis'],
  '6':  ['Leve perda de elasticidade cutânea (turgor < 2s)', 'Mucosas levemente pegajosas'],
  '8':  ['Turgor cutâneo reduzido (2–3s)', 'Mucosas pegajosas', 'Olhos levemente fundos', 'Considerar acesso venoso'],
  '10': ['Turgor cutâneo prolongado (> 3s)', 'Taquicardia leve-moderada', 'Mucosas secas', 'Pulsos fracos', 'Acesso IV obrigatório'],
  '12': ['Turgor muito prolongado', 'Olhos fundos, lacrimejamento reduzido', 'Pulsos fracos a ausentes', 'Torpor/depressão', 'Emergência clínica'],
  '15': ['Choque iminente ou instalado', 'Colapso cardiovascular', 'Requer bolus IV imediato', 'Monitorização contínua'],
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

export function calcMaintenance(species: Species, weightKg: number): number {
  // DiBartola 4ª ed. / AAHA-AAFP 2013
  return species === 'cao'
    ? 132 * Math.pow(weightKg, 0.75)   // mL/dia
    : 80  * Math.pow(weightKg, 0.75)   // mL/dia
}

export function calculate(
  species: Species,
  weightKg: number,
  dehydrationKey: string,
  goal: Goal,
  correctionHours: number,
  additionalLossesPerHour: number,
  bagSize: BagSize,
  fluidType: FluidType,
): FluidResult {
  const option = DEHYDRATION_OPTIONS.find(d => d.value === dehydrationKey)!
  const maintenancePerDay  = calcMaintenance(species, weightKg)
  const maintenancePerHour = maintenancePerDay / 24
  const deficitVolume      = (option.pct / 100) * weightKg * 1000

  let deficitRatePerHour = 0
  let shockBolusVolume: number | undefined
  let shockBolusDurationMin: number | undefined
  let maxShockDog: number | undefined

  if (goal === 'manutencao') {
    deficitRatePerHour = 0
  } else if (goal === 'deficit_manutencao') {
    deficitRatePerHour = correctionHours > 0 ? deficitVolume / correctionHours : 0
  } else {
    shockBolusVolume      = species === 'cao' ? 20 * weightKg : 10 * weightKg
    shockBolusDurationMin = species === 'cao' ? 20 : 30
    maxShockDog           = species === 'cao' ? 90 * weightKg : undefined
    deficitRatePerHour    = correctionHours > 0 ? deficitVolume / correctionHours : 0
  }

  const totalRatePerHour   = maintenancePerHour + deficitRatePerHour + additionalLossesPerHour
  const bagDurationHours   = totalRatePerHour > 0 ? bagSize / totalRatePerHour : 999
  const bagsPerDay         = totalRatePerHour > 0 ? (24 * totalRatePerHour) / bagSize : 0

  return {
    maintenancePerDay, maintenancePerHour, deficitVolume, deficitRatePerHour,
    additionalLossesPerHour, totalRatePerHour, shockBolusVolume, shockBolusDurationMin,
    maxShockDog, goal, dehydrationPct: option.pct, species, weightKg, correctionHours,
    bagSize, fluidType, bagDurationHours, bagsPerDay,
  }
}

// ─── Entrada do formulário ───────────────────────────────────────────────────

/**
 * Entrada já lida do formulário: o componente só faz a leitura do `FormData`
 * (`parseFloat` em peso e perdas, `parseInt` nas horas) e passa o estado atual.
 */
export interface FluidFormInput {
  species: string | null
  weight: number
  correctionHours: number
  additionalLosses: number
  dehydrationKey: string
  goal: Goal
  bagSize: BagSize
  fluidType: FluidType
}

export type FluidFormOutcome =
  | { erros: Record<string, string> }
  | { resultado: FluidResult }

/** Validação e normalização que ficavam no `handleSubmit` do componente, mais o cálculo. */
export function prepararFluidoterapia(input: FluidFormInput): FluidFormOutcome {
  const errs: Record<string, string> = {}

  const species = input.species as Species
  if (!species) errs.species = 'Selecione a espécie'

  const weight = input.weight
  if (!weight || weight <= 0 || weight > 200) errs.weight = 'Peso inválido (0,1–200 kg)'

  if (Object.keys(errs).length) return { erros: errs }

  const corrHours = input.correctionHours || RECOMMENDED_HOURS[input.dehydrationKey]
  const addLosses = input.additionalLosses || 0

  return {
    resultado: calculate(species, weight, input.dehydrationKey, input.goal, corrHours, addLosses, input.bagSize, input.fluidType),
  }
}
