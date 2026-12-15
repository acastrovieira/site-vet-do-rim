// ITER-005 AC11, AC16, AC20 e AC21: regras puras da tela unificada de estadiamento IRIS
// (`src/components/ferramentas/IRISStagingModel.tsx`, rota `/ferramentas/estadiamento-iris`).
//
// O motor único continua sendo `tfg-calculator.ts` (não muda): a tela mostra o objeto de
// `calcularTFG` sem transformação. Aqui ficam só a leitura do formulário (a validação que
// o antigo `TFGCalculator` fazia), a base do estágio (creatinina/SDMA/ambos, como o modelo
// ao vivo calculava) e o texto da região viva. Sem React e sem DOM: testado em
// tests/unit/iter005-iris-unificada.test.ts. Especificação: docs/ux/especificacao-contraste-e-field.md §7.
import {
  calcularTFG,
  getStageByCreatinine,
  getStageBySdma,
  type HypertensionSubstage,
  type IRISResult,
  type ProteinuriaSubstage,
  type Species,
  type TFGInput,
} from './tfg-calculator.ts'
import { CREATININE_UNIT_MESSAGE, readCreatinineInput, readDecimalInput } from './forms/decimal-input.ts'

export type IrisBasis = 'creatinina' | 'sdma' | 'ambos'
export type IrisFieldKey = 'species' | 'creatinina' | 'sdma' | 'upc' | 'pressao'
export type IrisFieldErrors = Partial<Record<IrisFieldKey, string>>

/** Aviso do ramo A (D1): texto já existente em `estadiamento-iris/page.tsx`, sem redação nova. */
export const IRIS_RESULT_NOTICE = 'O resultado precisa ser confirmado pelo médico-veterinário.'

/** Mensagens de erro (literais do antigo `TFGCalculator`). */
export const IRIS_ERROR_MESSAGES = {
  species: 'Selecione a espécie',
  creatinina: 'Creatinina inválida (0–30 mg/dL)',
} as const satisfies Record<'species' | 'creatinina', string>

/**
 * Decisão clínica do dono (2026-12-02): nos campos opcionais (SDMA, UPC, pressão arterial),
 * zero digitado não é um resultado válido; só o campo em branco conta como "não avaliado".
 */
export const IRIS_OPTIONAL_INVALID_MESSAGE = 'Resultado não é válido'

/** Valores crus do formulário (`FormData.get`), `null` quando o campo não veio. */
export type IrisRawForm = {
  species: string | null
  creatinina: string | null
  sdma: string | null
  upc: string | null
  pressao: string | null
}

export type IrisParseResult = { input: TFGInput | null; errors: IrisFieldErrors }

function isSpecies(value: string | null): value is Species {
  return value === 'cao' || value === 'gato'
}

type OptionalRead = { value: number | undefined; invalid: boolean }

/**
 * Campo opcional: em branco → não informado (o motor devolve "não avaliado"); preenchido
 * com zero ou com algo que não é um número válido → inválido. Vírgula e ponto valem como
 * decimal (`readDecimalInput`).
 */
function readOptional(raw: string | null): OptionalRead {
  const read = readDecimalInput(raw)
  if (read.kind === 'empty') return { value: undefined, invalid: false }
  if (read.kind === 'invalid' || read.value <= 0) return { value: undefined, invalid: true }
  return { value: read.value, invalid: false }
}

/**
 * Validação do envio: espécie obrigatória; creatinina > 0 e ≤ 30 (regras e mensagens do
 * antigo `TFGCalculator.validate`); opcionais em branco viram `undefined`, e opcionais
 * preenchidos com zero, negativo ou texto não numérico são erro (decisão do dono).
 */
export function parseIrisForm(raw: IrisRawForm): IrisParseResult {
  const errors: IrisFieldErrors = {}
  const species = raw.species
  if (!isSpecies(species)) errors.species = IRIS_ERROR_MESSAGES.species

  // B-30: três dígitos depois do ponto pede mg/dL, antes da checagem de faixa (D5).
  const creatininaRead = readCreatinineInput(raw.creatinina)
  const creatinina = creatininaRead.kind === 'value' ? creatininaRead.value : NaN
  if (creatininaRead.kind === 'thousands') {
    errors.creatinina = CREATININE_UNIT_MESSAGE
  } else if (isNaN(creatinina) || creatinina <= 0 || creatinina > 30) {
    errors.creatinina = IRIS_ERROR_MESSAGES.creatinina
  }

  const sdma = readOptional(raw.sdma)
  const upc = readOptional(raw.upc)
  const pressao = readOptional(raw.pressao)
  if (sdma.invalid) errors.sdma = IRIS_OPTIONAL_INVALID_MESSAGE
  if (upc.invalid) errors.upc = IRIS_OPTIONAL_INVALID_MESSAGE
  if (pressao.invalid) errors.pressao = IRIS_OPTIONAL_INVALID_MESSAGE

  if (!isSpecies(species) || Object.keys(errors).length > 0) return { input: null, errors }

  return {
    input: {
      species,
      creatininaMgDl: creatinina,
      sdmaMcgDl: sdma.value,
      upcRatio: upc.value,
      pressaoSistolicaMmhg: pressao.value,
    },
    errors: {},
  }
}

/**
 * Marcador que definiu o estágio (regra do modelo ao vivo): SDMA mais grave que a
 * creatinina → `sdma`; mesmo estágio → `ambos`; senão `creatinina`. Usa as mesmas
 * funções e a mesma presença de SDMA que `calcularTFG`.
 */
export function stagingBasis(input: TFGInput): IrisBasis {
  const creatStage = getStageByCreatinine(input.creatininaMgDl, input.species)
  if (input.sdmaMcgDl === undefined) return 'creatinina'
  const sdmaStage = getStageBySdma(input.sdmaMcgDl, input.species)
  if (sdmaStage > creatStage) return 'sdma'
  return sdmaStage === creatStage ? 'ambos' : 'creatinina'
}

export type ProteinuriaKey = 'NP' | 'BP' | 'P'
export type HypertensionKey = 'NT' | 'PH' | 'H' | 'SH'

/** Chave do selo de proteinúria do modelo; `null` quando não avaliado. */
export function proteinuriaKey(substage: ProteinuriaSubstage): ProteinuriaKey | null {
  if (substage === 'nao-proteinurico') return 'NP'
  if (substage === 'borderline') return 'BP'
  if (substage === 'proteinurico') return 'P'
  return null
}

/** Chave do selo de pressão arterial do modelo; `null` quando não avaliado. */
export function hypertensionKey(substage: HypertensionSubstage): HypertensionKey | null {
  if (substage === 'normotenso') return 'NT'
  if (substage === 'pre-hipertensivo') return 'PH'
  if (substage === 'hipertensivo') return 'H'
  if (substage === 'gravemente-hipertensivo') return 'SH'
  return null
}

export interface IrisStagingView {
  input: TFGInput
  /** Saída de `calcularTFG(input)`, sem transformação. */
  result: IRISResult
  basis: IrisBasis
  prot: ProteinuriaKey | null
  bp: HypertensionKey | null
  /** Texto da região viva: só fragmentos que já existem na tela (§7.3). */
  liveText: string
}

/** Resultado exibido pela tela para um envio válido. */
export function buildIrisStagingView(input: TFGInput): IrisStagingView {
  const result = calcularTFG(input)
  const basis = stagingBasis(input)
  return {
    input,
    result,
    basis,
    prot: proteinuriaKey(result.proteinuriaSubstage),
    bp: hypertensionKey(result.hypertensionSubstage),
    liveText: `${result.stageName}, via ${basis}. ${IRIS_RESULT_NOTICE}`,
  }
}
