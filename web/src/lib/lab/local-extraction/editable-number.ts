/**
 * Leitura de números digitados nos formulários de revisão (extração local e
 * revisão do resultado da IA). Aceita vírgula ou ponto decimal; recusa sinais,
 * expoentes e valores fora de 0..1e9.
 */
export function parseEditableNumber(value: string): number | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  if (!/^[+]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(trimmed)) return null
  const parsed = Number(trimmed.replace(',', '.'))
  return Number.isFinite(parsed) && parsed >= 0 && parsed <= 1_000_000_000 ? parsed : null
}

export function optionalEditableNumber(value: string): number | null {
  return value.trim() ? parseEditableNumber(value) : null
}
