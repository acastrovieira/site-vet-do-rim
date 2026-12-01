export interface ParsedLocalNumber {
  value: number | null
  qualifier: '<' | '<=' | '>' | '>=' | null
  ambiguous: boolean
  raw: string
}

const NUMBER_TOKEN = /(?:<=|>=|<|>|≤|≥)?\s*[+-]?\d[\d.,]*/g

export function findLocalNumberTokens(value: string) {
  return value.match(NUMBER_TOKEN)?.map((token) => token.trim()) ?? []
}

export interface ParseLocalNumberOptions {
  /**
   * Número digitado por uma pessoa em formulário pt-BR (lançamento manual):
   * a vírgula é sempre o separador decimal, então '6,123' vale 6,123. Texto
   * lido de PDF/OCR não usa esta opção e continua tratando '6,123' como
   * ambíguo. O ponto único com 3 dígitos ('12.500') é ambíguo nos dois modos.
   */
  decimalComma?: boolean
}

export function parseLocalNumber(
  rawToken: string,
  options: ParseLocalNumberOptions = {},
): ParsedLocalNumber {
  const compact = rawToken.replace(/\s+/g, '')
  const qualifierMatch = compact.match(/^(<=|>=|<|>|≤|≥)/)
  const qualifier = qualifierMatch?.[1]
    ?.replace('≤', '<=')
    .replace('≥', '>=') as ParsedLocalNumber['qualifier'] | undefined
  const numeric = compact.replace(/^(?:<=|>=|<|>|≤|≥)/, '')

  if (!/^[+-]?\d[\d.,]*$/.test(numeric)) {
    return { value: null, qualifier: qualifier ?? null, ambiguous: true, raw: rawToken }
  }

  const unsigned = numeric.replace(/^[+-]/, '')
  const commaIndex = unsigned.lastIndexOf(',')
  const dotIndex = unsigned.lastIndexOf('.')
  let normalized = numeric
  let ambiguous = false

  const commaCount = unsigned.split(',').length - 1
  if (options.decimalComma && (commaCount > 1 || (commaCount === 1 && commaIndex < dotIndex))) {
    // Com vírgula decimal, '1,2,3' e '1,234.56' não têm leitura válida.
    ambiguous = true
  } else if (commaIndex >= 0 && dotIndex >= 0) {
    const decimalSeparator = commaIndex > dotIndex ? ',' : '.'
    const thousandsSeparator = decimalSeparator === ',' ? '.' : ','
    // Milhar só vale em grupos de exatamente 3 dígitos, sem zero à esquerda. '12.5,3' não é 125,3:
    // é texto malformado, e fundir os dígitos erraria o valor em 10×.
    const wellGrouped = decimalSeparator === ','
      ? /^[1-9]\d{0,2}(?:\.\d{3})+,\d+$/.test(unsigned)
      : /^[1-9]\d{0,2}(?:,\d{3})+\.\d+$/.test(unsigned)
    if (wellGrouped) {
      normalized = numeric.split(thousandsSeparator).join('').replace(decimalSeparator, '.')
    } else {
      ambiguous = true
    }
  } else {
    const separator = commaIndex >= 0 ? ',' : dotIndex >= 0 ? '.' : null
    if (separator) {
      const parts = unsigned.split(separator)
      if (parts.length > 2) {
        const groups = parts.slice(1)
        if (groups.every((part) => part.length === 3)) {
          normalized = numeric.split(separator).join('')
        } else {
          ambiguous = true
        }
      } else if (parts[1]?.length === 3 && parts[0] !== '0' && !(options.decimalComma && separator === ',')) {
        ambiguous = true
      } else {
        normalized = numeric.replace(separator, '.')
      }
    }
  }

  const value = ambiguous ? null : Number(normalized)
  if (typeof value !== 'number' || !Number.isFinite(value) || Math.abs(value) > 1_000_000_000) {
    return { value: null, qualifier: qualifier ?? null, ambiguous: true, raw: rawToken }
  }

  return {
    value: qualifier ? null : value,
    qualifier: qualifier ?? null,
    ambiguous,
    raw: rawToken,
  }
}
