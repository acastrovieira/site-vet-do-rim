import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { gradeAKI } from '../../src/lib/aki-grading.ts'

/**
 * Golden cases do Δ creatinina na IRA — story ITER-001, AC4.
 * Critério decidido pelo dono em 2026-12-01 (decisão D2): aumento de
 * creatinina ≥ 0,3 mg/dL em até 48 h qualifica. Qualquer mudança nestes casos
 * exige nova decisão registrada na story.
 */
const qualifies = (previous: number, current: number, hours: number) => gradeAKI({
  creatinineMgDl: current,
  previousCreatinineMgDl: previous,
  intervalHours: hours,
  urineOutputStatus: 'nao_avaliado',
  hasClinicalEvidence: false,
})

const GOLDEN: Array<[label: string, previous: number, current: number, hours: number, expected: boolean]> = [
  ['Δ 0,29 em 48 h não qualifica', 1.0, 1.29, 48, false],
  ['Δ 0,30 em 48 h qualifica', 1.0, 1.3, 48, true],
  ['Δ 0,30 em 48 h qualifica (0,9 → 1,2)', 0.9, 1.2, 48, true],
  ['Δ 0,30 em 48 h qualifica (0,7 → 1,0)', 0.7, 1.0, 48, true],
  ['Δ 0,31 em 48 h qualifica', 1.0, 1.31, 48, true],
  ['Δ 0,30 em 24 h qualifica', 1.0, 1.3, 24, true],
  ['Δ 0,30 em 49 h não qualifica', 1.0, 1.3, 49, false],
  ['Δ 0,50 em 72 h não qualifica', 1.0, 1.5, 72, false],
  ['queda de creatinina não qualifica', 1.3, 1.0, 24, false],
]

test('ITER-001 AC4: Δ creatinine golden cases follow the ≥ 0.3 mg/dL in 48 h criterion', () => {
  for (const [label, previous, current, hours, expected] of GOLDEN) {
    const result = qualifies(previous, current, hours)
    if (expected) {
      assert.equal(result?.grade, 1, label)
      assert.ok(Math.abs((result?.deltaMgDl ?? 0) - (current - previous)) < 1e-9, label)
    } else {
      assert.equal(result, null, label)
    }
  }
})

test('ITER-001 AC4: calculator text states the same criterion as the code', () => {
  const calculator = readFileSync(
    resolve(import.meta.dirname, '../../src/components/ferramentas/IRACalculator.tsx'),
    'utf8',
  )
  const mentions = calculator.match(/[^\n]*0,3 mg\/dL[^\n]*/g) ?? []
  assert.equal(mentions.length, 3)
  for (const line of mentions) {
    assert.match(line, /≥ 0,3 mg\/dL/, line.trim())
    assert.doesNotMatch(line, /> 0,3 mg\/dL/, line.trim())
  }
})
