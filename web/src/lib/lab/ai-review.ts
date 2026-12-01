/**
 * ITER-002 (AC10/AC11) — revisão humana do resultado lido pela IA.
 *
 * O laudo finalizado pela Edge Function `parse-laudo` fica em
 * `aguardando_revisao`. Antes de entrar na evolução, o veterinário confere os
 * valores e informa a UNIDADE de cada analito com valor (texto livre e
 * obrigatório: a unidade canônica é escopo da Sprint 1 e ainda não existe;
 * nenhuma faixa de referência é definida aqui). A confirmação é feita pela
 * RPC `confirm_laudo_ia_review`, que leva o laudo a `concluido`.
 *
 * Funções puras, compartilhadas pela tela (cliente) e pela rota (servidor),
 * testadas em `tests/unit/ai-review.test.ts`.
 */

import { ApiValidationError, assertAllowedKeys, optionalText } from '../api-validation.ts'
import { isCivilDate } from '../civil-date.ts'
import type { HemogramaKey } from './reference-values.ts'
import { LOCAL_PARAMETER_CATALOG } from './local-extraction/parameter-catalog.ts'
import type { LocalExtractedItem, LocalExtractionMetadata } from './local-extraction/types.ts'

export type AiReviewSection = 'serie_vermelha' | 'serie_branca' | 'plaquetas' | 'bioquimica'

export interface AiReviewAnalyte {
  /** Chave do analito no catálogo e no mapa de unidades da RPC. */
  key: HemogramaKey
  section: AiReviewSection
  /** Campo dentro da seção de `resultado_ia`. */
  field: string
  label: string
}

const SECTION_FIELDS: ReadonlyArray<readonly [AiReviewSection, readonly string[]]> = [
  ['serie_vermelha', ['hemacias', 'hemoglobina', 'hematocrito', 'vcm', 'hcm', 'chcm', 'rdw']],
  ['serie_branca', [
    'leucocitos_totais', 'neutrofilos_segmentados', 'neutrofilos_bastoes',
    'linfocitos', 'monocitos', 'eosinofilos', 'basofilos',
  ]],
  ['plaquetas', ['contagem', 'vpm']],
  ['bioquimica', [
    'ureia', 'creatinina', 'alt_tgp', 'ast_tgo', 'fosforo',
    'potassio', 'sodio', 'albumina', 'proteina_total',
  ]],
]

const LABELS = new Map(LOCAL_PARAMETER_CATALOG.map((parameter) => [parameter.key, parameter.label]))

/**
 * Os 25 analitos do schema da IA. Em `plaquetas` a chave é prefixada
 * (`plaquetas_contagem`, `plaquetas_vpm`), igual ao catálogo local e ao
 * contrato de `confirm_laudo_ia_review`.
 */
export const AI_REVIEW_ANALYTES: readonly AiReviewAnalyte[] = SECTION_FIELDS.flatMap(([section, fields]) =>
  fields.map((field) => {
    const key = (section === 'plaquetas' ? `plaquetas_${field}` : field) as HemogramaKey
    return { key, section, field, label: LABELS.get(key) ?? field }
  }),
)

const ANALYTE_BY_KEY = new Map(AI_REVIEW_ANALYTES.map((analyte) => [analyte.key, analyte]))

export const AI_REVIEW_UNIT_MAX_LENGTH = 32
const MAX_LAB_VALUE = 1_000_000_000
// Intencional: recusar caracteres de controle na unidade digitada.
const CONTROL_CHAR_RE = /[\u0000-\u001f\u007f]/

export function aiReviewAnalyteLabel(key: string): string | null {
  return ANALYTE_BY_KEY.get(key as HemogramaKey)?.label ?? null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function readNumber(result: Record<string, unknown>, analyte: AiReviewAnalyte): number | null {
  const section = result[analyte.section]
  if (!isRecord(section)) return null
  const value = section[analyte.field]
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function readUnits(result: Record<string, unknown>): Record<string, string> {
  const units = result.unidades
  if (!isRecord(units)) return {}
  const clean: Record<string, string> = {}
  for (const [key, value] of Object.entries(units)) {
    if (typeof value === 'string' && ANALYTE_BY_KEY.has(key as HemogramaKey)) clean[key] = value
  }
  return clean
}

function formatValueText(value: number) {
  return String(value).replace('.', ',')
}

/**
 * Monta os itens editáveis da tela de revisão (mesmo formato do rascunho da
 * extração local, para reaproveitar o cartão de revisão). Só entram analitos
 * que a IA leu; todos começam selecionados e SEM unidade, salvo se o
 * resultado já trouxer unidades revisadas.
 */
export function buildAiReviewItems(result: unknown): LocalExtractedItem[] {
  if (!isRecord(result)) return []
  const units = readUnits(result)
  const items: LocalExtractedItem[] = []
  for (const analyte of AI_REVIEW_ANALYTES) {
    const value = readNumber(result, analyte)
    if (value === null) continue
    items.push({
      id: `ia-${analyte.key}`,
      key: analyte.key,
      label: analyte.label,
      value,
      valueText: formatValueText(value),
      qualifier: null,
      unit: units[analyte.key] ?? null,
      referenceMin: null,
      referenceMax: null,
      referenceMinText: '',
      referenceMaxText: '',
      referenceText: null,
      rawLine: 'Valor lido pela IA',
      page: 0,
      confidence: 'medium',
      flags: ['ai'],
      selected: true,
    })
  }
  return items
}

export function buildAiReviewMetadata(result: unknown): LocalExtractionMetadata {
  if (!isRecord(result)) return { laboratory: null, collectionDate: null, resultDate: null }
  const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : null)
  const date = (value: unknown) => (typeof value === 'string' && isCivilDate(value) ? value : null)
  return {
    laboratory: text(result.laboratorio),
    collectionDate: date(result.data_coleta),
    resultDate: date(result.data_resultado),
  }
}

export interface AiReviewPayload {
  /** Só os analitos confirmados pelo veterinário; os demais viram null. */
  values: Partial<Record<HemogramaKey, number>>
  units: Partial<Record<HemogramaKey, string>>
  laboratory: string | null
  collectionDate: string | null
  resultDate: string | null
}

export interface AiReviewDraftCheck {
  ok: boolean
  /** Analitos selecionados com valor e sem unidade. */
  missingUnits: HemogramaKey[]
  invalidValues: HemogramaKey[]
  selectedCount: number
}

function normalizeUnit(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

/** Checagem do formulário no cliente (o servidor repete a validação). */
export function checkAiReviewDraft(items: readonly LocalExtractedItem[]): AiReviewDraftCheck {
  const selected = items.filter((item) => item.selected)
  const missingUnits: HemogramaKey[] = []
  const invalidValues: HemogramaKey[] = []
  for (const item of selected) {
    if (item.value === null || !Number.isFinite(item.value) || item.value < 0 || item.value > MAX_LAB_VALUE) {
      invalidValues.push(item.key)
      continue
    }
    const unit = normalizeUnit(item.unit)
    if (!unit || unit.length > AI_REVIEW_UNIT_MAX_LENGTH || CONTROL_CHAR_RE.test(unit)) missingUnits.push(item.key)
  }
  const keys = selected.map((item) => item.key)
  const duplicated = new Set(keys).size !== keys.length
  return {
    ok: selected.length > 0 && missingUnits.length === 0 && invalidValues.length === 0 && !duplicated,
    missingUnits,
    invalidValues,
    selectedCount: selected.length,
  }
}

/** Corpo enviado à rota de confirmação a partir do formulário. */
export function buildAiReviewRequestBody(
  items: readonly LocalExtractedItem[],
  metadata: LocalExtractionMetadata,
): AiReviewPayload {
  const values: AiReviewPayload['values'] = {}
  const units: AiReviewPayload['units'] = {}
  for (const item of items) {
    if (!item.selected || item.value === null) continue
    values[item.key] = item.value
    const unit = normalizeUnit(item.unit)
    if (unit) units[item.key] = unit
  }
  return {
    values,
    units,
    laboratory: metadata.laboratory?.trim() || null,
    collectionDate: metadata.collectionDate || null,
    resultDate: metadata.resultDate || null,
  }
}

function optionalCivilDate(value: unknown, field: string) {
  if (value === null || value === undefined || value === '') return null
  if (typeof value !== 'string' || !isCivilDate(value)) {
    throw new ApiValidationError(`${field} invalida`)
  }
  return value
}

/**
 * Validação estrita do corpo da rota de confirmação: só chaves conhecidas,
 * valores numéricos limitados, unidade obrigatória (1 a 32 caracteres, sem
 * caracteres de controle) para TODO analito com valor, ao menos um analito.
 */
export function parseAiReviewPayload(body: Record<string, unknown>): AiReviewPayload {
  assertAllowedKeys(body, ['values', 'units', 'laboratory', 'collectionDate', 'resultDate'])
  if (!isRecord(body.values)) throw new ApiValidationError('Valores revisados invalidos')
  if (!isRecord(body.units)) throw new ApiValidationError('Unidades invalidas')

  const values: AiReviewPayload['values'] = {}
  for (const [key, value] of Object.entries(body.values)) {
    const analyte = ANALYTE_BY_KEY.get(key as HemogramaKey)
    if (!analyte) throw new ApiValidationError('Analito desconhecido')
    if (value === null) continue
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > MAX_LAB_VALUE) {
      throw new ApiValidationError(`Valor de ${analyte.label} invalido`)
    }
    values[analyte.key] = value
  }

  const units: AiReviewPayload['units'] = {}
  for (const [key, value] of Object.entries(body.units)) {
    const analyte = ANALYTE_BY_KEY.get(key as HemogramaKey)
    if (!analyte) throw new ApiValidationError('Analito desconhecido')
    if (typeof value !== 'string') throw new ApiValidationError(`Unidade de ${analyte.label} invalida`)
    const unit = value.trim()
    if (unit.length > AI_REVIEW_UNIT_MAX_LENGTH || CONTROL_CHAR_RE.test(unit)) {
      throw new ApiValidationError(`Unidade de ${analyte.label} invalida`)
    }
    if (unit) units[analyte.key] = unit
  }

  const confirmedKeys = Object.keys(values) as HemogramaKey[]
  if (confirmedKeys.length === 0) {
    throw new ApiValidationError('Confirme ao menos um analito')
  }
  for (const key of confirmedKeys) {
    if (!units[key]) {
      throw new ApiValidationError(`Informe a unidade de ${ANALYTE_BY_KEY.get(key)?.label ?? key}`)
    }
  }
  // Unidade sem valor confirmado não é gravada.
  for (const key of Object.keys(units) as HemogramaKey[]) {
    if (values[key] === undefined) delete units[key]
  }

  const collectionDate = optionalCivilDate(body.collectionDate, 'Data de coleta')
  const resultDate = optionalCivilDate(body.resultDate, 'Data do resultado')
  if (collectionDate && resultDate && resultDate < collectionDate) {
    throw new ApiValidationError('Data do resultado anterior a data de coleta')
  }

  return {
    values,
    units,
    laboratory: optionalText(body.laboratory, 'Laboratorio', 120),
    collectionDate,
    resultDate,
  }
}

/**
 * Chaves de topo aceitas por `confirm_laudo_ia_review` (contrato do resultado
 * da IA, migration 20261201120500). `unidades` é gravado pela própria RPC.
 */
const REVIEWED_RESULT_KEYS = [
  'paciente', 'serie_vermelha', 'serie_branca', 'plaquetas', 'bioquimica',
  'interpretacao_ia', 'laboratorio', 'data_coleta', 'data_resultado',
] as const

/**
 * Aplica a revisão sobre o `resultado_ia` lido do banco (nunca sobre um
 * objeto vindo do cliente): cada analito recebe o valor confirmado ou null
 * (o que não foi confirmado não entra na evolução). Só as chaves do contrato
 * seguem; o bloco `unidades` sai (a RPC grava o mapa revisado).
 */
export function applyAiReview(stored: unknown, payload: AiReviewPayload): Record<string, unknown> {
  if (!isRecord(stored)) throw new ApiValidationError('Resultado da IA indisponivel para revisao')
  const copy: Record<string, unknown> = JSON.parse(JSON.stringify(stored))
  const reviewed: Record<string, unknown> = {}
  for (const key of REVIEWED_RESULT_KEYS) {
    if (Object.prototype.hasOwnProperty.call(copy, key)) reviewed[key] = copy[key]
  }

  for (const [section] of SECTION_FIELDS) {
    if (!isRecord(reviewed[section])) reviewed[section] = {}
  }
  for (const analyte of AI_REVIEW_ANALYTES) {
    const sectionValue = reviewed[analyte.section] as Record<string, unknown>
    sectionValue[analyte.field] = payload.values[analyte.key] ?? null
  }

  reviewed.laboratorio = payload.laboratory
  reviewed.data_coleta = payload.collectionDate
  reviewed.data_resultado = payload.resultDate
  return reviewed
}

export interface MappedReviewError {
  status: 400 | 404 | 409 | 413 | 503
  code: 'VALIDATION' | 'NOT_FOUND' | 'STATE_CONFLICT' | 'PAYLOAD_TOO_LARGE' | 'REVIEW_FAILED'
  error: string
}

/**
 * Traduz os erros controlados de `confirm_laudo_ia_review` em respostas HTTP.
 * `details` de `missing_unit` traz só a chave do analito (sem valor).
 */
export function mapConfirmReviewError(
  message: string | null | undefined,
  details?: string | null,
): MappedReviewError {
  const normalized = (message ?? '').trim()
  switch (normalized) {
    case 'missing_unit': {
      const label = details ? aiReviewAnalyteLabel(details.trim()) : null
      return {
        status: 400,
        code: 'VALIDATION',
        error: label ? `Informe a unidade de ${label}.` : 'Informe a unidade de cada analito.',
      }
    }
    case 'invalid_units':
      return { status: 400, code: 'VALIDATION', error: 'Há uma unidade inválida (até 32 caracteres, sem símbolos de controle).' }
    case 'empty_reviewed_result':
      return { status: 400, code: 'VALIDATION', error: 'Confirme ao menos um analito.' }
    case 'invalid_reviewed_result':
    case 'invalid_request':
      return { status: 400, code: 'VALIDATION', error: 'Revisão inválida.' }
    case 'result_too_large':
      return { status: 413, code: 'PAYLOAD_TOO_LARGE', error: 'Revisão maior que o permitido.' }
    case 'laudo_not_found':
      return { status: 404, code: 'NOT_FOUND', error: 'Laudo não encontrado.' }
    case 'invalid_laudo_state':
      return { status: 409, code: 'STATE_CONFLICT', error: 'Este laudo não está aguardando revisão.' }
    case 'review_conflict':
      return { status: 409, code: 'STATE_CONFLICT', error: 'Este laudo já foi revisado com outros valores. Recarregue a página.' }
    default:
      return { status: 503, code: 'REVIEW_FAILED', error: 'Não foi possível confirmar a revisão agora.' }
  }
}

/**
 * Erros controlados de `reject_laudo_ia_review` (A1, migration
 * 20261201120500): descartar a leitura da IA leva o laudo a `erro`
 * (`review_rejected`); a cota da leitura já consumida não volta.
 */
export function mapRejectReviewError(message: string | null | undefined): MappedReviewError {
  switch ((message ?? '').trim()) {
    case 'laudo_not_found':
      return { status: 404, code: 'NOT_FOUND', error: 'Laudo não encontrado.' }
    case 'invalid_laudo_state':
      return { status: 409, code: 'STATE_CONFLICT', error: 'Este laudo não está aguardando revisão.' }
    case 'invalid_request':
      return { status: 400, code: 'VALIDATION', error: 'Solicitação inválida.' }
    default:
      return { status: 503, code: 'REVIEW_FAILED', error: 'Não foi possível descartar a leitura agora.' }
  }
}
