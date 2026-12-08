import { differenceInMonths, differenceInYears, parseISO } from 'date-fns'

/**
 * Idade do paciente da planilha pública, só para exibição (LAB-FIX-007).
 *
 * `birthDate` é a cadeia `YYYY-MM-DD` do cadastro; `now` é o instante de referência, passado
 * por quem chama. Sem data, data inválida ou nascimento depois de `now` → `null`. A partir de
 * 1 ano completo mostra só os anos; abaixo disso, os meses completos; no primeiro mês,
 * "menos de 1 mês". Limite de calendário (REL-FIX-048): com 0 anos e 12 meses completos, o que
 * só acontece em 28/02 para quem nasceu em 29/02, o texto é "1 ano", nunca "12 meses".
 */
export function formatLabFreeAge(birthDate: string, now: Date): string | null {
  if (!birthDate) return null
  const birth = parseISO(birthDate)
  if (Number.isNaN(birth.getTime())) return null
  if (birth.getTime() > now.getTime()) return null

  const years = differenceInYears(now, birth)
  if (years >= 1) return years === 1 ? '1 ano' : `${years} anos`

  const months = differenceInMonths(now, birth)
  if (months >= 12) return '1 ano'
  if (months >= 1) return months === 1 ? '1 mês' : `${months} meses`

  return 'menos de 1 mês'
}
