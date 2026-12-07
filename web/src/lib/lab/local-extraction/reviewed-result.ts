import { ApiValidationError, assertAllowedKeys, optionalText } from '../../api-validation.ts'
import { isCivilDate } from '../../civil-date.ts'
import type { ResultadoIA } from '../transform-laudo-data.ts'
import { buildCanonicalLaboratoryObservation } from '../canonical-observation.ts'
import { formatIdadePaciente } from '../../forms/paciente-form.ts'
import { LOCAL_PARAMETER_KEYS } from './parameter-catalog.ts'
import { LOCAL_PARSER_VERSION } from './text-parser.ts'
import {
  findLocalNumberTokens,
  parseLocalNumber,
  type ParseLocalNumberOptions,
} from './number-parser.ts'
import type {
  LocalExtractionSource,
  LocalInputKind,
  ReviewedLocalExtractionPayload,
  ReviewedLocalItem,
} from './types.ts'

const MAX_ITEMS = 25
const MAX_LAB_VALUE = 1_000_000_000

function optionalBoundedNumber(value: unknown, field: string) {
  if (value === null || value === undefined) return null
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > MAX_LAB_VALUE) {
    throw new ApiValidationError(`${field} inválido`)
  }
  return value
}

function optionalCivilDate(value: unknown, field: string) {
  if (value === null || value === undefined || value === '') return null
  if (typeof value !== 'string' || !isCivilDate(value)) {
    throw new ApiValidationError(`${field} inválida`)
  }
  return value
}

function parseSource(value: unknown): LocalExtractionSource {
  if (value !== 'pdf-text' && value !== 'ocr') {
    throw new ApiValidationError('Origem da extração inválida')
  }
  return value
}

/**
 * LAB-ING-002 (D4): `inputKind` e opcional e so aceita 'photo' junto de
 * `source === 'ocr'` (a foto e lida por OCR). Qualquer outra combinacao e
 * recusada; ausente, o resultado fica identico ao de antes.
 */
function parseInputKind(value: unknown, source: LocalExtractionSource): LocalInputKind | undefined {
  if (value === undefined) return undefined
  if (value !== 'photo' || source !== 'ocr') {
    throw new ApiValidationError('Meio de captura inválido')
  }
  return value
}

/**
 * Validacao de um item laboratorial revisado. Compartilhada com o lancamento
 * manual (manual-entry.ts), que envia os mesmos campos com page 0 — assim as
 * duas entradas passam pelas MESMAS travas: parametro na allowlist, valor
 * numerico limitado, e transcricao (valueText/referenceText) coerente com os
 * numeros gravados.
 *
 * `numberOptions` so muda a leitura da transcricao: o lancamento manual usa
 * virgula decimal (decisao D3 da story ITER-001); o fluxo de PDF nao passa
 * opcao alguma. A trava "texto e numero precisam concordar" vale para ambos.
 */
export function parseItem(
  value: unknown,
  index: number,
  numberOptions: ParseLocalNumberOptions = {},
): ReviewedLocalItem {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new ApiValidationError(`Item ${index + 1} inválido`)
  }
  const item = value as Record<string, unknown>
  assertAllowedKeys(item, [
    'key', 'value', 'valueText', 'unit', 'referenceMin', 'referenceMax',
    'referenceText', 'page',
  ])

  if (typeof item.key !== 'string' || !LOCAL_PARAMETER_KEYS.has(item.key as ReviewedLocalItem['key'])) {
    throw new ApiValidationError(`Parâmetro ${index + 1} inválido`)
  }
  if (
    typeof item.value !== 'number'
    || !Number.isFinite(item.value)
    || item.value < 0
    || item.value > MAX_LAB_VALUE
  ) {
    throw new ApiValidationError(`Valor ${index + 1} inválido`)
  }
  const valueText = optionalText(item.valueText, `Texto do valor ${index + 1}`, 24)
  const parsedValueText = valueText ? parseLocalNumber(valueText, numberOptions) : null
  if (!valueText || parsedValueText?.value !== item.value || parsedValueText.ambiguous || parsedValueText.qualifier) {
    throw new ApiValidationError(`Evidência do valor ${index + 1} inválida`)
  }

  const referenceMin = optionalBoundedNumber(item.referenceMin, `Referência mínima ${index + 1}`)
  const referenceMax = optionalBoundedNumber(item.referenceMax, `Referência máxima ${index + 1}`)
  if (referenceMin !== null && referenceMax !== null && referenceMin > referenceMax) {
    throw new ApiValidationError(`Faixa de referência ${index + 1} inválida`)
  }
  const referenceText = optionalText(item.referenceText, `Texto da referência ${index + 1}`, 64)
  if ((referenceMin !== null || referenceMax !== null) && !referenceText) {
    throw new ApiValidationError(`Evidência da referência ${index + 1} ausente`)
  }
  if (referenceText) {
    const parsedReference = findLocalNumberTokens(referenceText)
      .map((token) => parseLocalNumber(token, numberOptions))
    if (
      parsedReference.length !== 2
      || parsedReference.some((number) => number.value === null || number.ambiguous || number.qualifier)
      || parsedReference[0].value !== referenceMin
      || parsedReference[1].value !== referenceMax
    ) {
      throw new ApiValidationError(`Evidência da referência ${index + 1} inválida`)
    }
  }
  const page = item.page
  if (typeof page !== 'number' || !Number.isInteger(page) || page < 0 || page > 10_000) {
    throw new ApiValidationError(`Página ${index + 1} inválida`)
  }

  return {
    key: item.key as ReviewedLocalItem['key'],
    value: item.value,
    valueText,
    unit: optionalText(item.unit, `Unidade ${index + 1}`, 32),
    referenceMin,
    referenceMax,
    referenceText,
    page,
  }
}

export function parseReviewedLocalExtractionPayload(
  body: Record<string, unknown>,
): ReviewedLocalExtractionPayload {
  assertAllowedKeys(body, ['items', 'laboratory', 'collectionDate', 'resultDate', 'source', 'inputKind'])
  if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > MAX_ITEMS) {
    throw new ApiValidationError('Selecione entre 1 e 25 parâmetros revisados')
  }

  const items = body.items.map((item, index) => parseItem(item, index))
  if (new Set(items.map((item) => item.key)).size !== items.length) {
    throw new ApiValidationError('Cada parâmetro pode ser salvo apenas uma vez')
  }

  const source = parseSource(body.source)
  const inputKind = parseInputKind(body.inputKind, source)

  return {
    items,
    laboratory: optionalText(body.laboratory, 'Laboratório', 120),
    collectionDate: optionalCivilDate(body.collectionDate, 'Data de coleta'),
    resultDate: optionalCivilDate(body.resultDate, 'Data do resultado'),
    source,
    ...(inputKind ? { inputKind } : {}),
  }
}

/**
 * Texto de idade gravado em `paciente.idade` pelas rotas sem IA (LAB-FIX-008): a mesma regra
 * da tela (`formatIdadePaciente`, LAB-FIX-004), com '' quando não há nada a mostrar.
 */
export function idadeParaLaudo(
  anos: number | null | undefined,
  meses: number | null | undefined,
): string {
  return formatIdadePaciente(anos, meses) ?? ''
}

interface LocalPatientSnapshot {
  name: string
  species: string
  breed: string
  age: string
  weightKg: number | null
  tutor: string
}

export function buildReviewedLocalResult(
  payload: ReviewedLocalExtractionPayload,
  patient: LocalPatientSnapshot,
): ResultadoIA {
  const values = new Map(payload.items.map((item) => [item.key, item.value]))
  const value = (key: ReviewedLocalItem['key']) => values.get(key) ?? null

  return {
    paciente: {
      nome: patient.name,
      especie: patient.species,
      raca: patient.breed,
      idade: patient.age,
      peso_kg: patient.weightKg,
      tutor: patient.tutor,
    },
    serie_vermelha: {
      hemacias: value('hemacias'), hemoglobina: value('hemoglobina'),
      hematocrito: value('hematocrito'), vcm: value('vcm'), hcm: value('hcm'),
      chcm: value('chcm'), rdw: value('rdw'),
    },
    serie_branca: {
      leucocitos_totais: value('leucocitos_totais'),
      neutrofilos_segmentados: value('neutrofilos_segmentados'),
      neutrofilos_bastoes: value('neutrofilos_bastoes'),
      linfocitos: value('linfocitos'), monocitos: value('monocitos'),
      eosinofilos: value('eosinofilos'), basofilos: value('basofilos'),
    },
    plaquetas: { contagem: value('plaquetas_contagem'), vpm: value('plaquetas_vpm') },
    bioquimica: {
      ureia: value('ureia'), creatinina: value('creatinina'),
      alt_tgp: value('alt_tgp'), ast_tgo: value('ast_tgo'), fosforo: value('fosforo'),
      potassio: value('potassio'), sodio: value('sodio'), albumina: value('albumina'),
      proteina_total: value('proteina_total'),
    },
    interpretacao_ia: {
      resumo: payload.source === 'manual'
        ? 'Valores lançados manualmente pelo usuário. Nenhuma extração automática e nenhuma interpretação clínica foram geradas.'
        : 'Valores extraídos localmente e conferidos pelo usuário. Nenhuma interpretação clínica automática foi gerada.',
      achados_relevantes: [],
      alertas: [],
      estadiamento_iris_sugerido: null,
    },
    laboratorio: payload.laboratory,
    data_coleta: payload.collectionDate,
    data_resultado: payload.resultDate,
    extracao_local: {
      schema_version: 2,
      parser_version: LOCAL_PARSER_VERSION,
      source: payload.source,
      ...(payload.inputKind === 'photo' && payload.source === 'ocr' ? { input_kind: 'photo' as const } : {}),
      reviewed: true,
      items: payload.items.map((item) => {
        const observation = buildCanonicalLaboratoryObservation({
          parameter: item.key,
          value: item.value,
          printedValue: item.valueText,
          printedUnit: item.unit,
          referenceMin: item.referenceMin,
          referenceMax: item.referenceMax,
          referenceText: item.referenceText,
          referenceSource: item.referenceText ? 'laboratory_report' : 'not_provided',
          source: item.page === 0 ? 'manual' : payload.source,
          page: item.page,
          reviewed: true,
        })
        return {
          parametro: item.key,
          valor: item.value,
          valor_texto: item.valueText,
          unidade: item.unit,
          ref_min: item.referenceMin,
          ref_max: item.referenceMax,
          referencia_texto: item.referenceText,
          pagina: item.page,
          observation,
        }
      }),
    },
  }
}
