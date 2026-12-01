import { isCivilDate } from '../../civil-date.ts'
import type {
  LocalConfidenceLevel,
  LocalExtractedItem,
  LocalExtractionDraft,
  LocalExtractionMetadata,
  LocalExtractionSource,
} from './types.ts'
import {
  LOCAL_PARAMETER_CATALOG,
  normalizeLabText,
  type LocalParameterDefinition,
} from './parameter-catalog.ts'
import { findLocalNumberTokens, parseLocalNumber } from './number-parser.ts'

export const LOCAL_PARSER_VERSION = '1.2.3'

const UNIT_PATTERNS: Array<[RegExp, string]> = [
  [/(?:x|×)?\s*10\s*(?:\^|[*])?\s*6\s*\/\s*(?:(?:u|µ|μ)l|mm(?:\^?3|³))/i, '×10⁶/µL'],
  [/(?:x|×)?\s*10\s*(?:\^|[*])?\s*3\s*\/\s*(?:(?:u|µ|μ)l|mm(?:\^?3|³))/i, '×10³/µL'],
  [/(?:\/\s*(?:(?:u|µ|μ)l|mm(?:\^?3|³)))|(?:c[eé]l(?:ulas)?\s*\/\s*(?:(?:u|µ|μ)l|mm(?:\^?3|³)))/i, '/µL'],
  [/mg\s*\/\s*d[lL]/i, 'mg/dL'],
  [/g\s*\/\s*d[lL]/i, 'g/dL'],
  [/(?:u|µ|μ)mol\s*\/\s*[lL]/i, 'µmol/L'],
  [/m(?:e|E)q\s*\/\s*[lL]/i, 'mEq/L'],
  [/mmol\s*\/\s*[lL]/i, 'mmol/L'],
  [/[uU]\s*\/\s*[lL]/, 'U/L'],
  [/\bf[lL]\b/, 'fL'],
  [/\bpg\b/i, 'pg'],
  [/%/, '%'],
]

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Delimitadores aceitos ao redor de um alias. Laudos separam rótulo e valor por
 * espaço, dois-pontos, barra, hífen, parênteses ou pipe (colunas de tabela
 * achatadas pelo pdf.js), então 'ALT-TGP' e 'TGO | 42' precisam casar tanto
 * quanto 'ALT (TGP)'.
 */
function aliasPattern(alias: string) {
  return new RegExp(`(?:^|[\\s|(\\-/])${escapeRegExp(alias)}(?=[\\s:=(),|/.\\-]|$)`)
}

function lineMatchesAlias(normalizedLine: string, definition: LocalParameterDefinition) {
  const matches = definition.aliases
    .map(normalizeLabText)
    .sort((a, b) => b.length - a.length)
    .find((alias) => aliasPattern(alias).test(normalizedLine))
  return matches ?? null
}

/**
 * Escolhe a definição cujo alias casado é o mais longo da linha inteira, em vez
 * do primeiro item do catálogo que casa. Sem isso, 'Neutrófilos bastonetes'
 * seria capturado por 'neutrofilos' (segmentados) só porque essa definição vem
 * antes no array — a precedência passaria a depender da ordem do catálogo.
 */
function bestDefinitionForLine(normalizedLine: string) {
  let best: { definition: LocalParameterDefinition; alias: string } | null = null
  for (const definition of LOCAL_PARAMETER_CATALOG) {
    const alias = lineMatchesAlias(normalizedLine, definition)
    if (!alias) continue
    if (!best || alias.length > best.alias.length) best = { definition, alias }
  }
  return best?.definition ?? null
}

function parseUnit(line: string) {
  return UNIT_PATTERNS.find(([pattern]) => pattern.test(line))?.[1] ?? null
}

/** Marcador neutro que ocupa o lugar de cada unidade na evidência numérica. */
const UNIT_MARK = '§'

/**
 * Troca TODAS as unidades da linha por um marcador. Dois efeitos:
 * - os dígitos de escala ('10^6', 'mm3') deixam de ser lidos como números;
 * - a posição da unidade é preservada, então 'N unidade até M unidade' ainda
 *   é reconhecível como faixa (o marcador é aceito entre o limite e o conector).
 */
function markUnits(line: string) {
  return UNIT_PATTERNS.reduce(
    (text, [pattern]) => text.replace(new RegExp(pattern.source, `${pattern.flags.replace('g', '')}g`), UNIT_MARK),
    line,
  )
}

/**
 * Números que nunca são resultado nem limite: datas, horas de jejum e
 * temperatura de método ('Jejum 8-12h', '37ºC'). Fora da evidência, não
 * formam faixa falsa. Cada regra é estreita de propósito: remover demais
 * apaga resultado.
 */
function removeNonResultNumbers(evidence: string) {
  return evidence
    // Datas: os dois separadores precisam ser IGUAIS. Com separadores mistos,
    // '60.0-77.0' (faixa colada com decimal em ponto) seria lido como data.
    .replace(/(?<![\d.,])\d{4}([-/.])\d{1,2}\1\d{1,2}(?![\d])/g, ' ')
    .replace(/(?<![\d.,])\d{1,2}([-/.])\d{1,2}\1\d{2,4}(?![\d])/g, ' ')
    // Horas de jejum: só com a palavra 'jejum', número inteiro e unidade de
    // hora explícita em minúsculas ('Jejum 8-12h', 'jejum de 12 horas'). Sem a
    // unidade, o número depois de 'jejum' é o resultado ('Ureia em jejum 85');
    // 'H' maiúsculo é a marca de resultado ALTO do laboratório.
    .replace(
      /(?:[Jj]ejum|JEJUM)[^\d]{0,12}\d+(?![.,]?\d)(?:\s*(?:-|–|a)\s*\d+(?![.,]?\d))?\s*(?:horas?|hs|h)\b/g,
      ' ',
    )
    .replace(/(?<![\d.,])\d+(?:[.,]\d+)?\s*[º°]\s*C\b/gi, ' ')
}

/**
 * Coluna de resultado anterior ('Anterior: 1,1', 'Resultado anterior: 70'):
 * o número é de outro exame e não pode virar valor atual nem limite. Exige
 * ':' ou '=' para não engolir números de 'ref. anterior 21 a 60'.
 */
function removePreviousResult(evidence: string) {
  return evidence.replace(
    /(?:resultados?\s+)?anterior(?:es)?\s*[:=]\s*(?:<=|>=|<|>|≤|≥)?\s*[+-]?\d[\d.,]*/gi,
    ' ',
  )
}

function parseCivilDateToken(raw: string) {
  const match = raw.match(/\b(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})\b/)
  if (!match) return null
  const [, day, month, year] = match
  const iso = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`
  return isCivilDate(iso) ? iso : null
}

function parseMetadata(lines: string[]): LocalExtractionMetadata {
  let collectionDate: string | null = null
  let resultDate: string | null = null
  let laboratory: string | null = null

  for (const line of lines.slice(0, 80)) {
    const normalized = normalizeLabText(line)
    if (!collectionDate && /data (?:de )?coleta|coletado em/.test(normalized)) {
      collectionDate = parseCivilDateToken(line)
    }
    if (!resultDate && /data (?:do )?resultado|liberado em|emissao/.test(normalized)) {
      resultDate = parseCivilDateToken(line)
    }
    const labMatch = line.match(/(?:laborat[oó]rio|lab\.?)[\s:=-]+(.{2,80})/i)
    if (!laboratory && labMatch) laboratory = labMatch[1].trim().slice(0, 80)
  }

  return { laboratory, collectionDate, resultDate }
}

function confidenceFor(source: LocalExtractionSource, flags: string[], unit: string | null): LocalConfidenceLevel {
  if (flags.length > 0) return 'low'
  if (source === 'pdf-text' && unit) return 'high'
  return 'medium'
}

/**
 * Faixa de referência impressa no próprio laudo, em qualquer posição da linha:
 * '0,5 - 1,8', '0,5 a 1,8', 'VR 21 até 60' (com ou sem acento). Reconhecê-la explicitamente é o que
 * permite ler layouts em que a referência vem ANTES do resultado — nesses, a
 * leitura posicional (primeiro número = valor) devolvia o limite inferior da
 * faixa como se fosse o resultado do paciente.
 *
 * Só aceita um intervalo cujos dois limites sejam números não ambíguos e sem
 * qualificador; caso contrário devolve null e a leitura posicional continua
 * valendo.
 */
interface IntervalCandidate {
  first: number
  min: ReturnType<typeof parseLocalNumber>
  max: ReturnType<typeof parseLocalNumber>
  start: number
  end: number
  strength: number
  writtenWithUpTo: boolean
}

type PrintedReference =
  | { kind: 'interval'; min: IntervalCandidate['min']; max: IntervalCandidate['max']; writtenWithUpTo: boolean; remainingEvidence: string }
  | { kind: 'ambiguous'; firstNumberText: string }

/**
 * Força com que o trecho entre dois números indica "isto é uma faixa":
 * 3 — conector por palavra ('a', 'até', 'to'), que não tem outro uso;
 * 2 — traço colado ('0,5-1,8');
 * 1 — traço com espaços ('0,5 - 1,8'), que também separa resultado e faixa.
 * A presença de unidade não muda a força: '0,3 mg/dL – 0,5 – 1,8' e
 * '0,3 - 0,5 mg/dL - 1,8' pedem leituras opostas, então empate vai para
 * conferência em vez de ser adivinhado.
 */
function connectorStrength(gap: string): { strength: number; upTo: boolean } | null {
  const match = new RegExp(`^(\\s*)(${UNIT_MARK})?(\\s*)(-|–|—|at[eé]|a|to)(\\s*)$`, 'i').exec(gap)
  if (!match) return null
  const [, lead, unit, before, connector, after] = match
  if (/^[a-z]/i.test(connector)) {
    // Palavra exige separação dos dois lados; senão é pedaço de outro texto.
    const separatedBefore = Boolean(before) || (!unit && Boolean(lead))
    if (!separatedBefore || !after) return null
    return { strength: 3, upTo: /^at/i.test(connector) }
  }
  const tight = !before && !after && (Boolean(unit) || !lead)
  if (tight) return { strength: 2, upTo: false }
  return { strength: 1, upTo: false }
}

/**
 * Localiza a faixa impressa entre todos os pares de números vizinhos da linha.
 * Quando dois pares que compartilham um número empatam em força
 * ('2,1 – 2,6 – 3,3'), não há como saber qual número é o resultado: devolve
 * 'ambiguous' e o item vai para conferência, sem pré-seleção.
 */
function findPrintedReferenceInterval(evidence: string): PrintedReference | null {
  const numbers = [...evidence.matchAll(/(?<![\d.,])\d[\d.,]*/g)].map((match) => ({
    text: match[0].replace(/[.,]+$/, ''),
    start: match.index,
    qualified: /(?:<=|>=|<|>|≤|≥)\s*$/.test(evidence.slice(0, match.index)),
  })).map((number) => ({ ...number, end: number.start + number.text.length }))

  const candidates: IntervalCandidate[] = []
  for (let index = 0; index < numbers.length - 1; index += 1) {
    const left = numbers[index]
    const right = numbers[index + 1]
    if (left.qualified || right.qualified) continue
    const connector = connectorStrength(evidence.slice(left.end, right.start))
    if (!connector) continue
    const min = parseLocalNumber(left.text)
    const max = parseLocalNumber(right.text)
    if (min.value === null || max.value === null || min.ambiguous || max.ambiguous) continue
    // Faixa invertida não é faixa: 'Ureia 85 até 60' é resultado + limite superior.
    if (min.value > max.value) continue
    candidates.push({
      first: index, min, max, start: left.start, end: right.end,
      strength: connector.strength, writtenWithUpTo: connector.upTo,
    })
  }
  if (candidates.length === 0) return null

  // Vale a primeira faixa da linha. A força do conector só desempata números
  // ENCADEADOS ('2,1 - 2,6 a 3,3'); comparada na linha inteira, deixaria um
  // 'Lote 12-34' ou '1 a 7 anos' vencer a faixa real '0,5 - 1,8'.
  let chosen = candidates[0]
  const chained = candidates[1]?.first === chosen.first + 1 ? candidates[1] : null
  if (chained) {
    if (chained.strength === chosen.strength) {
      return { kind: 'ambiguous', firstNumberText: numbers[chosen.first].text }
    }
    if (chained.strength > chosen.strength) chosen = chained
  }

  return {
    kind: 'interval',
    min: chosen.min,
    max: chosen.max,
    writtenWithUpTo: chosen.writtenWithUpTo,
    remainingEvidence: `${evidence.slice(0, chosen.start)} ${evidence.slice(chosen.end)}`,
  }
}

/**
 * Faixa unilateral ('até 60', 'VR: até 60'): só o limite superior foi impresso.
 * O número não é resultado do paciente nem limite inferior, então sai da
 * evidência numérica. Nenhum limite é gravado: o tratamento de faixa unilateral
 * depende de decisão do patologista (auditoria clínica de 2026-08-23, item 2).
 */
function removeOneSidedUpperLimit(evidence: string) {
  // O lookahead impede cortar o começo de uma data ('até 31/12/2026').
  return evidence.replace(/(?<![\p{L}\d])at[eé]\s*[+-]?\d[\d.,]*(?![\d.,/])/giu, ' ')
}

function createItem(
  definition: LocalParameterDefinition,
  line: string,
  page: number,
  source: LocalExtractionSource,
  index: number,
): LocalExtractedItem | null {
  const unit = parseUnit(line)
  let numericEvidence = line

  // Diferenciais leucocitários frequentemente trazem percentual e contagem
  // absoluta na mesma linha. Campos absolutos nunca podem receber o percentual.
  if (definition.absoluteOnly && unit !== '%') {
    numericEvidence = numericEvidence.replace(
      /(?:<=|>=|<|>|≤|≥)?\s*[+-]?\d[\d.,]*\s*%/g,
      ' ',
    )
  }
  numericEvidence = removePreviousResult(removeNonResultNumbers(markUnits(numericEvidence)))

  const found = findPrintedReferenceInterval(numericEvidence)
  const printedReference = found?.kind === 'interval' ? found : null
  if (printedReference) numericEvidence = printedReference.remainingEvidence
  numericEvidence = removeOneSidedUpperLimit(numericEvidence)

  const tokens = findLocalNumberTokens(numericEvidence)

  // Indecidível de duas formas: três números encadeados com o mesmo tipo de
  // traço ('2,1 – 2,6 – 3,3'), ou 'N até M' sem mais nada na linha (1,5 pode
  // ser o resultado com limite superior 1,8, ou o início da faixa). Nada é
  // presumido: o item vai para conferência, sem valor e sem pré-seleção.
  const undecidable = found?.kind === 'ambiguous'
    ? { flag: 'ambiguous_interval', text: found.firstNumberText }
    : tokens.length === 0 && printedReference?.writtenWithUpTo
      ? { flag: 'ambiguous_upper_limit', text: printedReference.min.raw }
      : null
  if (undecidable) {
    return {
      id: `${page}-${definition.key}-${index}`,
      key: definition.key,
      label: definition.label,
      value: null,
      valueText: undecidable.text,
      qualifier: null,
      unit,
      referenceMin: null,
      referenceMax: null,
      referenceMinText: '',
      referenceMaxText: '',
      referenceText: null,
      rawLine: line.slice(0, 500),
      page,
      confidence: 'low',
      flags: [undecidable.flag],
      selected: false,
    }
  }
  // Sem a faixa impressa sobra apenas o rótulo: o laudo trouxe a referência e
  // não o resultado. Antes de detectar o intervalo, o limite inferior era lido
  // como se fosse o valor medido e ia pré-selecionado para a planilha.
  if (tokens.length === 0) return null

  const parsedValue = parseLocalNumber(tokens[0])
  const flags: string[] = []
  if (parsedValue.ambiguous) flags.push('ambiguous_number')
  if (parsedValue.qualifier) flags.push('qualified_value')

  if (!unit) flags.push('unit_missing')
  if (definition.absoluteOnly && unit === '%') flags.push('percentage_not_absolute')

  const parsedRemaining = tokens.slice(1).map((token) => parseLocalNumber(token))
  const positionalCandidates = parsedRemaining.filter(
    (candidate) => candidate.value !== null && !candidate.ambiguous && !candidate.qualifier,
  )
  const referenceCandidates = printedReference
    ? [printedReference.min, printedReference.max]
    : positionalCandidates
  // A leitura posicional só vale como faixa completa e ordenada. Um número
  // solto, ou um par invertido, é ruído (data, código, outro resultado): não
  // vira limite de referência.
  const positionalIsInterval = positionalCandidates.length >= 2
    && (positionalCandidates[0].value as number) <= (positionalCandidates[1].value as number)
  const usableReference = printedReference
    ? referenceCandidates
    : positionalIsInterval ? referenceCandidates : []
  const referenceMin = usableReference[0]?.value ?? null
  const referenceMax = usableReference[1]?.value ?? null
  const referenceMinText = usableReference[0]?.raw ?? ''
  const referenceMaxText = usableReference[1]?.raw ?? ''
  const referenceText = referenceMin !== null && referenceMax !== null
    ? `${referenceMinText} - ${referenceMaxText}`
    : null

  const invalidForAutomaticUse = parsedValue.value === null
    || parsedValue.ambiguous
    || Boolean(parsedValue.qualifier)
    || (definition.absoluteOnly && unit === '%')

  return {
    id: `${page}-${definition.key}-${index}`,
    key: definition.key,
    label: definition.label,
    value: invalidForAutomaticUse ? null : parsedValue.value,
    valueText: parsedValue.raw,
    qualifier: parsedValue.qualifier,
    unit,
    referenceMin,
    referenceMax,
    referenceMinText,
    referenceMaxText,
    referenceText,
    rawLine: line.slice(0, 500),
    page,
    confidence: confidenceFor(source, flags, unit),
    flags,
    selected: !invalidForAutomaticUse,
  }
}

export function parseLocalLabText(
  pages: readonly string[],
  source: LocalExtractionSource,
): LocalExtractionDraft {
  const items: LocalExtractedItem[] = []
  const warnings: string[] = []
  const allLines: string[] = []

  pages.forEach((pageText, pageIndex) => {
    const lines = pageText
      .split(/\r?\n/)
      .map((line) => line.replace(/\s+/g, ' ').trim())
      .filter(Boolean)
    allLines.push(...lines)

    for (const line of lines) {
      const normalizedLine = normalizeLabText(line)
      const definition = bestDefinitionForLine(normalizedLine)
      if (!definition) continue
      const item = createItem(definition, line, pageIndex + 1, source, items.length)
      if (item) items.push(item)
    }
  })

  const byKey = new Map<string, LocalExtractedItem[]>()
  for (const item of items) {
    const group = byKey.get(item.key) ?? []
    group.push(item)
    byKey.set(item.key, group)
  }

  for (const [key, candidates] of byKey) {
    if (candidates.length < 2) continue
    const distinctValues = new Set(candidates.map((item) => item.value).filter((value) => value !== null))
    if (distinctValues.size > 1) {
      warnings.push(`Foram encontrados valores conflitantes para ${candidates[0].label}.`)
      for (const candidate of candidates) {
        candidate.selected = false
        candidate.confidence = 'low'
        if (!candidate.flags.includes('conflicting_duplicate')) candidate.flags.push('conflicting_duplicate')
      }
    } else {
      candidates.slice(1).forEach((candidate) => {
        candidate.selected = false
        candidate.flags.push('duplicate')
      })
    }
    void key
  }

  if (items.length === 0) warnings.push('Nenhum parâmetro compatível foi identificado automaticamente.')
  if (source === 'ocr') warnings.push('O texto veio de OCR local e exige conferência cuidadosa com o PDF.')
  if (items.some((item) => item.confidence === 'low')) {
    warnings.push('Há valores ambíguos ou incompatíveis que não foram pré-selecionados.')
  }

  return {
    schemaVersion: 1,
    parserVersion: LOCAL_PARSER_VERSION,
    source,
    status: 'needs_review',
    items,
    metadata: parseMetadata(allLines),
    warnings,
    pageCount: pages.length,
  }
}
