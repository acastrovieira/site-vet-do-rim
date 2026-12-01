import type { FreeLabExam } from './types'
import { canonicalizeLaboratoryUnit } from '../lab/canonical-observation.ts'

const MISSING = '—'

/** Variações tipográficas ('mg/dl', 'mg/dL') contam como a mesma unidade. */
function unitIdentity(unit: string) {
  const trimmed = unit.trim()
  return canonicalizeLaboratoryUnit(trimmed) ?? trimmed
}

/**
 * Matriz de uma categoria para a tabela do PDF: [parâmetro, unidade, ...valores].
 *
 * A coluna "Unidade" só afirma uma unidade quando todos os exames que têm o
 * parâmetro usam a mesma. Se as unidades diferem (ou um exame não informou
 * unidade), cada célula leva a sua própria unidade e a coluna mostra "varia" —
 * antes a primeira unidade encontrada rotulava a linha inteira.
 */
export function buildCategoryTable(
  params: readonly string[],
  exams: readonly FreeLabExam[],
): string[][] {
  return params.map((paramName) => {
    const found = exams.map((exam) => exam.parameters.find((p) => p.name === paramName) ?? null)
    const present = found.filter((parameter) => parameter !== null)
    const identities = new Set(present.map((parameter) => unitIdentity(parameter.unit ?? '')))

    if (identities.size <= 1) {
      const unit = present[0]?.unit?.trim() ?? ''
      return [paramName, unit, ...found.map((parameter) => parameter?.value ?? MISSING)]
    }

    return [
      paramName,
      'varia',
      ...found.map((parameter) => {
        if (!parameter) return MISSING
        const unit = parameter.unit?.trim()
        return unit ? `${parameter.value} ${unit}` : `${parameter.value} (sem unidade)`
      }),
    ]
  })
}
