import type { LocalConfidenceLevel, LocalExtractionDraft } from './types.ts'

/**
 * LAB-ING-002 (AC10, plano A): confiança dos itens lidos de foto a partir da
 * confiança por palavra devolvida pelo Tesseract (`recognize` com saída
 * `blocks`).
 *
 * O limiar NÃO é calibrado: não existe medição da taxa de acerto do leitor
 * local com laudos reais. Ele só separa leituras que o próprio Tesseract
 * marcou como incertas. Em qualquer caso, item de foto nunca passa de
 * `medium` ("Conferir").
 */
export const PHOTO_LOW_WORD_CONFIDENCE = 70

/** Flag acrescentada ao item cuja palavra do valor ficou abaixo do limiar. */
export const PHOTO_LOW_CONFIDENCE_FLAG = 'ocr_low_word_confidence'

export interface OcrWordEvidence {
  text: string
  confidence: number
}

export interface OcrLineEvidence {
  text: string
  words: OcrWordEvidence[]
}

/** Mesma normalização de linha que `parseLocalLabText` aplica antes de ler. */
function normalizeLine(text: string) {
  return text.replace(/\s+/g, ' ').trim()
}

/**
 * Menor confiança entre as palavras da linha que contêm o texto do valor.
 * `null` quando a linha ou o valor não aparecem nas palavras (sem evidência).
 */
export function valueWordConfidence(
  lines: readonly OcrLineEvidence[],
  rawLine: string,
  valueText: string,
): number | null {
  const token = valueText.trim()
  if (!token) return null
  const line = lines.find((candidate) => normalizeLine(candidate.text) === rawLine)
  if (!line) return null
  const confidences = line.words
    .filter((word) => word.text.includes(token))
    .map((word) => word.confidence)
    .filter((confidence) => Number.isFinite(confidence))
  if (confidences.length === 0) return null
  return Math.min(...confidences)
}

/** Nível do item de foto: nunca acima de `medium`; `low` abaixo do limiar. */
export function photoItemConfidence(
  parserLevel: LocalConfidenceLevel,
  wordConfidence: number | null,
  threshold = PHOTO_LOW_WORD_CONFIDENCE,
): LocalConfidenceLevel {
  if (parserLevel === 'low') return 'low'
  if (wordConfidence !== null && wordConfidence < threshold) return 'low'
  return 'medium'
}

/**
 * Aplica a confiança por palavra a todos os itens do rascunho de foto. Item
 * cuja palavra do valor ficou abaixo do limiar sai desmarcado (QA gate
 * LAB-ING-002, Q-04); o item continua visível, sinalizado, e pode ser
 * marcado depois de conferido.
 */
export function applyPhotoOcrConfidence(
  draft: LocalExtractionDraft,
  lines: readonly OcrLineEvidence[],
  threshold = PHOTO_LOW_WORD_CONFIDENCE,
): LocalExtractionDraft {
  return {
    ...draft,
    items: draft.items.map((item) => {
      const wordConfidence = valueWordConfidence(lines, item.rawLine, item.valueText)
      const confidence = photoItemConfidence(item.confidence, wordConfidence, threshold)
      const lowByWord = wordConfidence !== null && wordConfidence < threshold
      return {
        ...item,
        confidence,
        // Leitura que o próprio OCR marcou como incerta não vem pronta para
        // gravar: o veterinário precisa conferir e marcar o item.
        selected: lowByWord ? false : item.selected,
        flags: lowByWord && !item.flags.includes(PHOTO_LOW_CONFIDENCE_FLAG)
          ? [...item.flags, PHOTO_LOW_CONFIDENCE_FLAG]
          : item.flags,
      }
    }),
  }
}

/** Extrai linhas e palavras do resultado do Tesseract sem depender dos tipos dele. */
export function ocrLinesFromBlocks(blocks: unknown): OcrLineEvidence[] {
  if (!Array.isArray(blocks)) return []
  const lines: OcrLineEvidence[] = []
  for (const block of blocks) {
    const paragraphs = (block as { paragraphs?: unknown })?.paragraphs
    if (!Array.isArray(paragraphs)) continue
    for (const paragraph of paragraphs) {
      const paragraphLines = (paragraph as { lines?: unknown })?.lines
      if (!Array.isArray(paragraphLines)) continue
      for (const line of paragraphLines) {
        const text = (line as { text?: unknown })?.text
        const words = (line as { words?: unknown })?.words
        if (typeof text !== 'string' || !Array.isArray(words)) continue
        lines.push({
          text,
          words: words
            .map((word) => ({
              text: (word as { text?: unknown })?.text,
              confidence: (word as { confidence?: unknown })?.confidence,
            }))
            .filter((word): word is OcrWordEvidence => typeof word.text === 'string' && typeof word.confidence === 'number'),
        })
      }
    }
  }
  return lines
}
