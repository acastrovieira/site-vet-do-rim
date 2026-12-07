/**
 * Leitura dos campos digitados no lançamento manual de exame.
 *
 * Módulo puro (sem React) para que a regra seja testável e para que o
 * formulário não tenha um parser numérico próprio: todo número passa por
 * `parseLocalNumber`, o mesmo usado pelo servidor ao conferir a evidência.
 *
 * Regra de digitação (decisão D3 da story ITER-001): a vírgula é o separador
 * decimal; o ponto é aceito como decimal ('1.8'), exceto quando seguido de
 * exatamente 3 dígitos ('12.500'), forma que é recusada por poder significar
 * 12,5 ou 12500.
 */

import type { HemogramaKey } from './reference-values.ts'
import type { ReviewedLocalItem } from './local-extraction/types.ts'
import type { ClientMutationResult } from '../client-mutation.ts'
import { parseLocalNumber } from './local-extraction/number-parser.ts'

export type ManualNumberRejection = 'empty' | 'invalid' | 'qualified' | 'ambiguous'

export type ManualNumberResult =
  | { ok: true; value: number; text: string }
  | { ok: false; reason: ManualNumberRejection; text: string }

export interface ManualFieldInput {
  key: HemogramaKey
  label: string
  defaultUnit: string
  value: string
  unit: string
  refMin: string
  refMax: string
}

export type ManualItemsResult =
  | { ok: true; items: ReviewedLocalItem[] }
  | { ok: false; message: string }

/** Sentinela de lançamento manual: não existe página de PDF. */
const MANUAL_PAGE = 0

export function parseManualNumber(raw: string): ManualNumberResult {
  const text = raw.trim()
  if (!text) return { ok: false, reason: 'empty', text }
  if (/^(?:<=|>=|<|>|≤|≥)/.test(text)) return { ok: false, reason: 'qualified', text }
  if (!/^\d[\d.,]*$/.test(text) || (text.match(/,/g)?.length ?? 0) > 1) {
    return { ok: false, reason: 'invalid', text }
  }

  const parsed = parseLocalNumber(text, { decimalComma: true })
  if (parsed.value === null || parsed.ambiguous) return { ok: false, reason: 'ambiguous', text }
  return { ok: true, value: parsed.value, text }
}

/**
 * Mensagem para número ambíguo. Só sugere uma reescrita no único caso com duas
 * leituras claras (ponto único seguido de 3 dígitos, '12.500'); em qualquer
 * outro formato uma sugestão montada a partir do texto poderia induzir um erro
 * de 1000×, então a orientação é genérica.
 */
export function ambiguousNumberMessage(what: string, typedText: string) {
  const typed = typedText.trim()
  if (/^[1-9]\d{0,2}\.\d{3}$/.test(typed)) {
    const withoutSeparator = typed.replace('.', '')
    const asDecimal = typed.replace('.', ',').replace(/0+$/, '').replace(/,$/, '')
    return `Valor ambíguo para ${what}: "${typed}". Escreva ${withoutSeparator} (sem ponto de milhar) ou ${asDecimal} (com vírgula decimal).`
  }
  return `Valor ambíguo para ${what}: "${typed}". Reescreva sem separador de milhar e com vírgula para decimais (ex.: 1234,5).`
}

function rejectionMessage(what: string, rejection: Extract<ManualNumberResult, { ok: false }>) {
  const typed = `"${rejection.text}"`
  if (rejection.reason === 'ambiguous') return ambiguousNumberMessage(what, rejection.text)
  if (rejection.reason === 'qualified') {
    return `Valor inválido para ${what}: ${typed}. O lançamento manual não aceita resultado com sinal de menor ou maior.`
  }
  return `Valor inválido para ${what}: ${typed}. Use apenas números, com vírgula para decimais (ex.: 1,8).`
}

export function buildManualItems(fields: readonly ManualFieldInput[]): ManualItemsResult {
  const items: ReviewedLocalItem[] = []

  for (const entry of fields) {
    if (!entry.value.trim()) continue

    const value = parseManualNumber(entry.value)
    if (!value.ok) return { ok: false, message: rejectionMessage(entry.label, value) }

    const hasRefMin = entry.refMin.trim().length > 0
    const hasRefMax = entry.refMax.trim().length > 0
    let referenceMin: number | null = null
    let referenceMax: number | null = null
    let referenceText: string | null = null

    if (hasRefMin || hasRefMax) {
      if (!hasRefMin || !hasRefMax) {
        return {
          ok: false,
          message: `Para ${entry.label}, informe tanto a referência mínima quanto a máxima (ou deixe ambas em branco).`,
        }
      }
      const minimum = parseManualNumber(entry.refMin)
      if (!minimum.ok) {
        return { ok: false, message: rejectionMessage(`a referência mínima de ${entry.label}`, minimum) }
      }
      const maximum = parseManualNumber(entry.refMax)
      if (!maximum.ok) {
        return { ok: false, message: rejectionMessage(`a referência máxima de ${entry.label}`, maximum) }
      }
      if (minimum.value > maximum.value) {
        return { ok: false, message: `Faixa de referência inválida para ${entry.label}.` }
      }
      referenceMin = minimum.value
      referenceMax = maximum.value
      // Transcrição do que foi digitado; o servidor confere contra os números.
      referenceText = `${minimum.text} a ${maximum.text}`
    }

    items.push({
      key: entry.key,
      value: value.value,
      valueText: value.text,
      unit: entry.unit.trim() || entry.defaultUnit || null,
      referenceMin,
      referenceMax,
      referenceText,
      page: MANUAL_PAGE,
    })
  }

  if (items.length === 0) {
    return { ok: false, message: 'Preencha ao menos 1 parâmetro laboratorial antes de salvar.' }
  }
  return { ok: true, items }
}

/**
 * Mesma regra de datas do servidor (`parseManualLabEntryPayload`), aplicada
 * antes do envio. Datas civis ISO comparam corretamente como texto.
 */
export function validateManualDates(
  collectionDate: string,
  resultDate: string,
  today: string,
): string | null {
  const collection = collectionDate.trim()
  const result = resultDate.trim()
  if (!collection) return 'Informe a data da coleta do exame.'
  if (collection > today) return 'A data da coleta não pode ser futura.'
  if (result && result < collection) {
    return 'A data do resultado não pode ser anterior à data da coleta.'
  }
  if (result && result > today) return 'A data do resultado não pode ser futura.'
  return null
}

/**
 * Mensagem do lançamento manual quando o resultado do envio é ambíguo
 * (`isMutationOutcomeAmbiguous` já foi conferido pelo chamador).
 *
 * Só três códigos dizem que nada foi salvo, porque a rota os responde antes de
 * qualquer gravação: `LOOKUP_FAILED` (LAB-FIX-006), `AUTHORIZATION_UNAVAILABLE`
 * e `RATE_LIMIT_UNAVAILABLE` (LAB-FIX-013), cada um com o seu texto. A escolha
 * é pela igualdade exata do código, nunca pelo status (503 também é
 * `SAVE_FAILED`, incerto, e um 5xx de proxy sem código) nem pelo texto do
 * servidor. "Nesta tentativa" é obrigatório: uma tentativa anterior com a mesma
 * chave pode ter gravado; o reenvio não duplica.
 */
export function manualExamAmbiguousMessage(result: ClientMutationResult): string {
  if (result.code === 'LOOKUP_FAILED') {
    return 'Nada foi salvo nesta tentativa: o sistema não conseguiu consultar o cadastro agora. Os valores continuam no formulário. Envie de novo: o mesmo lançamento não será duplicado.'
  }
  if (result.code === 'AUTHORIZATION_UNAVAILABLE') {
    return 'Nada foi salvo nesta tentativa: o sistema não conseguiu confirmar sua permissão agora. Os valores continuam no formulário. Aguarde um pouco e envie de novo: o mesmo lançamento não será duplicado.'
  }
  if (result.code === 'RATE_LIMIT_UNAVAILABLE') {
    return 'Nada foi salvo nesta tentativa: o sistema não conseguiu verificar o limite de lançamentos agora. Os valores continuam no formulário. Aguarde um pouco e envie de novo: o mesmo lançamento não será duplicado.'
  }
  return 'Não foi possível confirmar o salvamento. Envie de novo: o mesmo lançamento não será duplicado.'
}

/**
 * REL-FIX-027 (B-65, D7): texto fixo do `catch` do envio do lançamento manual.
 * As falhas de rede já voltam como resultado (`requestJsonMutation` não rejeita);
 * o que ainda pode cair no `catch` é exceção inesperada, inclusive depois do
 * sucesso (`resetForm`, `router.refresh`), quando a chave de envio já foi
 * renovada. Por isso o texto não diz que nada foi salvo nem promete que o
 * reenvio não duplica.
 */
export const MANUAL_EXAM_UNKNOWN_OUTCOME_MESSAGE = 'Não foi possível saber se o lançamento foi salvo. Confira a planilha evolutiva antes de lançar de novo.'
