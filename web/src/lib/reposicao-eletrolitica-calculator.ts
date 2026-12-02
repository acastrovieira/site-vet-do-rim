/**
 * @file reposicao-eletrolitica-calculator.ts
 * Motores da calculadora de reposição eletrolítica (potássio, bicarbonato,
 * cálcio, fósforo e magnésio), sem React, DOM nem `FormData`.
 *
 * Movido de `components/ferramentas/ReposicaoEletroliticaCalculator.tsx`
 * (ITER-004, AC8): cada função recebe os números já lidos do formulário e
 * devolve o objeto que o handler passava a `setRes` (ou `null` quando a guarda
 * do handler encerrava sem resultado). Constantes, fórmulas, comparações,
 * arredondamentos e textos são os mesmos. Ferramenta CONTIDA (invariante 5):
 * a página exibe `ClinicalReviewNotice` e não renderiza a calculadora;
 * reativar exige homologação clínica (`docs/clinical/`). Comportamento fixado
 * pelos testes de caracterização (`tests/unit/caracterizacao-eletrolitos.test.ts`),
 * sem validação clínica.
 */

// ─── POTÁSSIO ────────────────────────────────────────────────────────────────

export const K_TABLE = [
  { max: 2.0,  kcl250: 20, maxRate: 0.50, label: '< 2,0' },
  { max: 2.5,  kcl250: 15, maxRate: 0.25, label: '2,0 – 2,5' },
  { max: 3.0,  kcl250: 10, maxRate: 0.15, label: '2,5 – 3,0' },
  { max: 3.5,  kcl250:  7, maxRate: 0.10, label: '3,0 – 3,5' },
  { max: 99,   kcl250:  5, maxRate: 0.05, label: '3,5 – 5,0 (manutenção)' },
]

// KCl concentrations available in Brazil
export const KCL_CONCENTRATIONS = [
  { label: 'KCl 10% (1,34 mEq/mL)',   value: 1.34 },
  { label: 'KCl 19,1% (2,56 mEq/mL)', value: 2.56 },
] as const

export const BAG_SIZES_ML = [100, 250, 500, 1000] as const

export interface KRes {
  kclMeqPerBag: number; kclMlToAdd: number
  kclConcInBag: number; deliveryRateMeqH: number; deliveryRatePerKg: number
  exceedsLimit: boolean; safeFluidRate: number; safeKclMlToAdd: number
  row: typeof K_TABLE[0]; bagSize: number; kclConc: number; fluidRateMlH: number
}

/** `k` K⁺ sérico (mEq/L), `w` peso (kg), `fluidRate` (mL/h), `bagSize` (mL), `kclConc` (mEq/mL). */
export function calcularPotassio(entrada: {
  k: number; w: number; fluidRate: number; bagSize: number; kclConc: number
}): KRes | null {
  const { k, w, fluidRate, bagSize, kclConc } = entrada
  if (!k || !w || !fluidRate || !bagSize) return null

  const row           = K_TABLE.find(r => k < r.max) ?? K_TABLE[K_TABLE.length - 1]
  const kclMeqPerBag  = row.kcl250 * (bagSize / 250)      // escala p/ tamanho do frasco
  const kclMlToAdd    = kclMeqPerBag / kclConc             // mL de KCl a adicionar
  const kclConcInBag  = kclMeqPerBag / bagSize             // mEq/mL no frasco
  const deliveryRateMeqH  = kclConcInBag * fluidRate
  const deliveryRatePerKg = deliveryRateMeqH / w
  const exceedsLimit      = deliveryRatePerKg > 0.5
  const safeFluidRate     = (0.5 * w) / kclConcInBag
  const safeKclMeq        = 0.5 * w * (bagSize / fluidRate)
  const safeKclMlToAdd    = safeKclMeq / kclConc

  return { kclMeqPerBag, kclMlToAdd, kclConcInBag, deliveryRateMeqH,
    deliveryRatePerKg, exceedsLimit, safeFluidRate, safeKclMlToAdd,
    row, bagSize, kclConc, fluidRateMlH: fluidRate }
}

// ─── BICARBONATO ─────────────────────────────────────────────────────────────

export interface BicarbonatoRes { deficit: number; dose25: number; dose50: number; volume84: number }

export type BicarbonatoOutcome = { bloqueado: string } | { resultado: BicarbonatoRes }

/** `hco3m` HCO₃⁻ medido (mEq/L), `w` peso (kg), `target` alvo lido do campo (vazio/0 => 14). */
export function calcularBicarbonato(entrada: {
  hco3m: number; w: number; target: number
}): BicarbonatoOutcome | null {
  const { hco3m, w } = entrada
  const target = entrada.target || 14
  if (!hco3m || !w) return null
  // Fail-closed: sem alvo acima do medido não existe déficit positivo (nunca exibir dose negativa).
  if (target <= hco3m) {
    return {
      bloqueado: `HCO₃⁻ medido (${hco3m} mEq/L) já está no alvo ou acima dele (${target} mEq/L). Não há déficit a repor — reavalie a indicação com o veterinário responsável.`,
    }
  }
  const deficit = (target - hco3m) * 0.3 * w
  return {
    resultado: {
      deficit: Math.round(deficit * 10) / 10,
      dose25: Math.round(deficit * 0.25 * 10) / 10,
      dose50: Math.round(deficit * 0.50 * 10) / 10,
      volume84: Math.round(deficit * 10) / 10,  // NaHCO3 8,4% = 1 mEq/mL
    },
  }
}

// ─── CÁLCIO ──────────────────────────────────────────────────────────────────

export interface CalcioRes { product: string; volume: number; elementalCa: number; infTime: string }

/** `w` peso (kg), `product` ('gluconato' ou outro => cloreto), `dose` (mL/kg). */
export function calcularCalcio(entrada: { w: number; product: string | null; dose: number }): CalcioRes | null {
  const { w, product, dose } = entrada
  if (!w || !dose) return null
  const volume = dose * w
  const elementalPerMl = product === 'gluconato' ? 9.3 : 27.2
  return {
    product: product === 'gluconato' ? 'Gluconato de Ca 10%' : 'Cloreto de Ca 10%',
    volume: Math.round(volume * 10) / 10,
    elementalCa: Math.round(volume * elementalPerMl),
    infTime: product === 'gluconato' ? '10–20 min (hipocalcemia) / 5–15 min (hipercalemia)' : '10–20 min (apenas IV central)',
  }
}

// ─── FÓSFORO ─────────────────────────────────────────────────────────────────

export interface FosforoRes { mmolH: number; duration: number; totalMmol: number }

/** `w` peso (kg), `level` ('grave' ou outro). */
export function calcularFosforo(entrada: { w: number; level: string | null }): FosforoRes | null {
  const { w, level } = entrada
  if (!w) return null
  const rate = level === 'grave' ? 0.045 : 0.02
  const duration = level === 'grave' ? 6 : 6
  return { mmolH: Math.round(rate * w * 100) / 100, duration, totalMmol: Math.round(rate * w * duration * 100) / 100 }
}

// ─── MAGNÉSIO ────────────────────────────────────────────────────────────────

export interface MagnesioRes { dailyMeq: number; dailyMl: number; ratePerH: number }

/** `w` peso (kg), `sp` espécie ('cao' ou outro). */
export function calcularMagnesio(entrada: { w: number; sp: string | null }): MagnesioRes | null {
  const { w, sp } = entrada
  if (!w) return null
  const mEqKgDay = sp === 'cao' ? 0.875 : 0.225
  const dailyMeq = mEqKgDay * w
  const dailyMl = dailyMeq / 4   // MgSO4 50% = 4 mEq/mL
  return { dailyMeq: Math.round(dailyMeq * 10) / 10, dailyMl: Math.round(dailyMl * 100) / 100, ratePerH: Math.round(dailyMl / 24 * 1000) / 1000 }
}
