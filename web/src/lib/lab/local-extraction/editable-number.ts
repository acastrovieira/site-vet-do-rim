import { parseLocalNumber } from './number-parser.ts'

/**
 * Leitura de números digitados nos formulários de revisão (extração local e
 * revisão do resultado da IA). Usa o parser numérico único do produto
 * (ITER-001): '12.500' é ambíguo e fica sem valor, em vez de virar 12,5 aqui
 * e ser recusado só no servidor. Recusa qualificadores (<, >), valores
 * negativos e acima de 1e9.
 */
export function parseEditableNumber(value: string): number | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  const parsed = parseLocalNumber(trimmed)
  if (parsed.value === null || parsed.ambiguous || parsed.qualifier) return null
  return parsed.value >= 0 && parsed.value <= 1_000_000_000 ? parsed.value : null
}

export function optionalEditableNumber(value: string): number | null {
  return value.trim() ? parseEditableNumber(value) : null
}
