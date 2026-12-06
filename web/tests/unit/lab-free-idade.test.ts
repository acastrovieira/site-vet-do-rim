// LAB-FIX-007: na planilha pública (Lab Free), a idade calculada pela data de nascimento saía
// "N mês(es)" abaixo de 1 ano, inclusive "0 mês(es)" no primeiro mês. A conta passa para a função
// pura `formatLabFreeAge(birthDate, now)` em `src/lib/lab-free/age.ts`: "1 mês", "N meses",
// "1 ano", "N anos"; primeiro mês → "menos de 1 mês"; sem data, data inválida ou nascimento no
// futuro → null. Dados sintéticos (só datas).
//
// Relógio e fuso (AC3): todo `now` é montado com o construtor local com componentes; o nascimento
// é a cadeia YYYY-MM-DD, que o `parseISO` lê como meia-noite local. Os dois lados são locais, então
// o resultado é o mesmo em qualquer fuso (rodado com TZ=UTC e TZ=America/Sao_Paulo).
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

import { differenceInMonths, differenceInYears, parseISO } from 'date-fns'

import { formatLabFreeAge } from '../../src/lib/lab-free/age.ts'

const webRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

// 6 de dezembro de 2026: meio-dia, primeiro segundo e último segundo do dia (horário local).
const N = new Date(2026, 11, 6, 12, 0, 0)
const N0 = new Date(2026, 11, 6, 0, 0, 0)
const N23 = new Date(2026, 11, 6, 23, 59, 59)

// Tabela "Casos de exibição" da story, 25 linhas, esperados escritos à mão.

test('linha 1: nascido hoje → "menos de 1 mês" (primeiro mês, dia 0)', () => {
  assert.strictEqual(formatLabFreeAge('2026-12-06', N), 'menos de 1 mês')
})

test('linha 2: nascimento igual a now (00:00:00) não é futuro → "menos de 1 mês"', () => {
  assert.strictEqual(formatLabFreeAge('2026-12-06', N0), 'menos de 1 mês')
})

test('linha 3: 16 dias → "menos de 1 mês"', () => {
  assert.strictEqual(formatLabFreeAge('2026-11-20', N), 'menos de 1 mês')
})

test('linha 4: amanhã faz 1 mês (meio-dia) → "menos de 1 mês"', () => {
  assert.strictEqual(formatLabFreeAge('2026-11-07', N), 'menos de 1 mês')
})

test('linha 5: amanhã faz 1 mês (23:59:59) → "menos de 1 mês"', () => {
  assert.strictEqual(formatLabFreeAge('2026-11-07', N23), 'menos de 1 mês')
})

test('linha 6: hoje faz exatamente 1 mês (meio-dia) → "1 mês"', () => {
  assert.strictEqual(formatLabFreeAge('2026-11-06', N), '1 mês')
})

test('linha 7: hoje faz exatamente 1 mês (00:00:00) → "1 mês"', () => {
  assert.strictEqual(formatLabFreeAge('2026-11-06', N0), '1 mês')
})

test('linha 8: 5 meses → "5 meses"', () => {
  assert.strictEqual(formatLabFreeAge('2026-07-06', N), '5 meses')
})

test('linha 9: 11 meses e 29 dias → "11 meses"', () => {
  assert.strictEqual(formatLabFreeAge('2025-12-07', N), '11 meses')
})

test('linha 10: exatamente 1 ano → "1 ano"', () => {
  assert.strictEqual(formatLabFreeAge('2025-12-06', N), '1 ano')
})

test('linha 11: 1 ano e 1 dia → "1 ano"', () => {
  assert.strictEqual(formatLabFreeAge('2025-12-05', N), '1 ano')
})

test('linha 12: 1 ano, 11 meses e 29 dias → "1 ano" (meses descartados)', () => {
  assert.strictEqual(formatLabFreeAge('2024-12-07', N), '1 ano')
})

test('linha 13: 2 anos → "2 anos"', () => {
  assert.strictEqual(formatLabFreeAge('2024-12-06', N), '2 anos')
})

test('linha 14: 3 anos → "3 anos"', () => {
  assert.strictEqual(formatLabFreeAge('2023-12-06', N), '3 anos')
})

test('linha 15: sem data → null', () => {
  assert.strictEqual(formatLabFreeAge('', N), null)
})

test('linha 16: nascimento amanhã (futuro) → null', () => {
  assert.strictEqual(formatLabFreeAge('2026-12-07', N), null)
})

test('linha 17: nascimento no futuro, mesmo mês → null', () => {
  assert.strictEqual(formatLabFreeAge('2026-12-20', N), null)
})

test('linha 18: nascimento no futuro, outro ano → null', () => {
  assert.strictEqual(formatLabFreeAge('2027-03-01', N), null)
})

test('linha 19: data inválida "abc" → null', () => {
  assert.strictEqual(formatLabFreeAge('abc', N), null)
})

test('linha 20: dia inexistente 2026-02-30 → null', () => {
  assert.strictEqual(formatLabFreeAge('2026-02-30', N), null)
})

test('linha 21: nascido em 29/02, em 28/02 do ano seguinte → "12 meses" (número do date-fns)', () => {
  assert.strictEqual(formatLabFreeAge('2024-02-29', new Date(2025, 1, 28, 12, 0, 0)), '12 meses')
})

test('linha 22: nascido em 29/02, em 01/03 do ano seguinte → "1 ano"', () => {
  assert.strictEqual(formatLabFreeAge('2024-02-29', new Date(2025, 2, 1, 12, 0, 0)), '1 ano')
})

test('linha 23: fim de mês, 31/01 a 28/02 → "1 mês" (regra do differenceInMonths)', () => {
  assert.strictEqual(formatLabFreeAge('2026-01-31', new Date(2026, 1, 28, 12, 0, 0)), '1 mês')
})

test('linha 24: par dependente de now, 2020-03-15 → "2 meses"', () => {
  assert.strictEqual(formatLabFreeAge('2020-01-15', new Date(2020, 2, 15, 12, 0, 0)), '2 meses')
})

test('linha 25: par dependente de now, 2023-01-15 → "3 anos"', () => {
  assert.strictEqual(formatLabFreeAge('2020-01-15', new Date(2023, 0, 15, 12, 0, 0)), '3 anos')
})

// Antes, só caracterização; não é oráculo. Cópia da expressão que estava em
// `FreeDashboard.tsx` (getAge), com o relógio trocado pelo parâmetro `now`.
function getAgeAntes(birthDate: string, now: Date): string | null {
  if (!birthDate) return null
  const b = parseISO(birthDate)
  const y = differenceInYears(now, b)
  return y >= 1 ? `${y} ano${y !== 1 ? 's' : ''}` : `${differenceInMonths(now, b)} mês(es)`
}

test('caracterização do antes: a expressão antiga escrevia "mês(es)" e não mudava "anos"', () => {
  assert.strictEqual(getAgeAntes('2026-12-06', N), '0 mês(es)') // linha 1
  assert.strictEqual(getAgeAntes('2026-11-06', N), '1 mês(es)') // linha 6
  assert.strictEqual(getAgeAntes('2026-07-06', N), '5 mês(es)') // linha 8
  assert.strictEqual(getAgeAntes('2027-03-01', N), '-2 mês(es)') // linha 18
  assert.strictEqual(getAgeAntes('abc', N), 'NaN mês(es)') // linha 19
  assert.strictEqual(getAgeAntes('2025-12-06', N), '1 ano') // linha 10
  assert.strictEqual(getAgeAntes('2023-12-06', N), '3 anos') // linha 14
})

test('guardrail de fonte: FreeDashboard calcula a idade uma vez com formatLabFreeAge e usa age nos dois lugares', () => {
  const dashboard = readFileSync(
    resolve(webRoot, 'src/components/ferramentas/lab-free/FreeDashboard.tsx'),
    'utf8',
  )

  const chamada = 'formatLabFreeAge(patient.birthDate, new Date())'
  assert.strictEqual(dashboard.split(chamada).length - 1, 1, 'a idade deve ser calculada exatamente uma vez por render')
  assert.match(dashboard, /const age = formatLabFreeAge\(patient\.birthDate, /)
  assert.match(dashboard, /import \{ formatLabFreeAge \} from '@\/lib\/lab-free\/age'/)
  assert.match(dashboard, /<PatientInfoCard patient=\{patient\} age=\{age\} \/>/)
  assert.ok(dashboard.includes('{age && ` · ${age}`}'), 'cabeçalho deve usar age')
  assert.doesNotMatch(dashboard, /getAge/)
  assert.doesNotMatch(dashboard, /mês\(es\)/)
  assert.doesNotMatch(dashboard, /differenceInMonths/)
  assert.doesNotMatch(dashboard, /differenceInYears/)
})
