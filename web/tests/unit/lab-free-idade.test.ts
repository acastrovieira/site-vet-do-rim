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

// Tabela "Casos de exibição" da story, 35 linhas (25 da LAB-FIX-007; linha 21 reescrita e linhas 26 a
// 33 da REL-FIX-048; linhas 34 e 35 da REL-FIX-056), esperados escritos à mão.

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

test('linha 21: nascido em 29/02, em 28/02 do ano seguinte → "1 ano" (decisão do @po, REL-FIX-048)', () => {
  assert.strictEqual(formatLabFreeAge('2024-02-29', new Date(2025, 1, 28, 12, 0, 0)), '1 ano')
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

// REL-FIX-048: com 0 anos e 12 meses completos (só acontece em 28/02 para quem nasceu em 29/02),
// o texto é "1 ano". Linhas 26 a 33: a regra não vaza para a véspera, para o segundo e o quarto
// aniversário nem para quem nasceu no dia 31.

test('linha 26: nascido em 29/02, em 27/02 do ano seguinte → "11 meses" (véspera continua em meses)', () => {
  assert.strictEqual(formatLabFreeAge('2024-02-29', new Date(2025, 1, 27, 12, 0, 0)), '11 meses')
})

test('linha 27: nascido em 29/02, em 28/02 dois anos depois → "1 ano"', () => {
  assert.strictEqual(formatLabFreeAge('2024-02-29', new Date(2026, 1, 28, 12, 0, 0)), '1 ano')
})

test('linha 28: nascido em 29/02, em 01/03 dois anos depois → "2 anos"', () => {
  assert.strictEqual(formatLabFreeAge('2024-02-29', new Date(2026, 2, 1, 12, 0, 0)), '2 anos')
})

test('linha 29: nascido em 29/02, em 28/02 quatro anos depois (ano bissexto) → "3 anos"', () => {
  assert.strictEqual(formatLabFreeAge('2024-02-29', new Date(2028, 1, 28, 12, 0, 0)), '3 anos')
})

test('linha 30: nascido em 29/02, em 29/02 quatro anos depois → "4 anos"', () => {
  assert.strictEqual(formatLabFreeAge('2024-02-29', new Date(2028, 1, 29, 12, 0, 0)), '4 anos')
})

test('linha 31: nascido em 29/02/2020, em 28/02 do ano seguinte → "1 ano"', () => {
  assert.strictEqual(formatLabFreeAge('2020-02-29', new Date(2021, 1, 28, 12, 0, 0)), '1 ano')
})

test('linha 32: nascido em 31/01, em 30/01 do ano seguinte → "11 meses"', () => {
  assert.strictEqual(formatLabFreeAge('2025-01-31', new Date(2026, 0, 30, 12, 0, 0)), '11 meses')
})

test('linha 33: nascido em 31/01, em 31/01 do ano seguinte → "1 ano"', () => {
  assert.strictEqual(formatLabFreeAge('2025-01-31', new Date(2026, 0, 31, 12, 0, 0)), '1 ano')
})

// REL-FIX-056 (B-103): véspera do primeiro aniversário com um 29/02 no intervalo. Quem nasceu entre
// 01/03 de um ano e 28/02 do ano bissexto seguinte completa 365 dias (e não 366) na véspera; "1 ano"
// aqui seria a reescrita "365 dias = 1 ano". Esperado escrito à mão: ainda "11 meses".

test('linha 34: nascido em 01/03/2023, em 29/02/2024 (véspera do 1º aniversário, 365 dias) → "11 meses"', () => {
  assert.strictEqual(formatLabFreeAge('2023-03-01', new Date(2024, 1, 29, 12, 0, 0)), '11 meses')
})

test('linha 35: nascido em 15/06/2023, em 14/06/2024 (29/02 no meio) → "11 meses"', () => {
  assert.strictEqual(formatLabFreeAge('2023-06-15', new Date(2024, 5, 14, 12, 0, 0)), '11 meses')
})

// AC4 da REL-FIX-048: nenhum texto novo e nenhuma regressão. Janela fixa: nascimentos de 2023-01-01
// a 2024-12-31 (731, inclui 29/02 e os fins de mês de um ano comum e de um bissexto), cada dia até
// 3 × 366 dias depois, sempre ao meio-dia local (803.369 pares). A ordem é lida do texto, não do
// date-fns. Não alargar a janela (custo medido pelo @po).
const TEXTO_VALIDO = /^(menos de 1 mês|1 mês|([2-9]|1[01]) meses|1 ano|([2-9]|[1-9]\d+) anos)$/
const MESES_12_OU_MAIS = /^(1[2-9]|[2-9]\d) meses$/

function ordemDoTexto(texto: string): number {
  if (texto === 'menos de 1 mês') return 0
  const meses = /^(\d+) (mês|meses)$/.exec(texto)
  if (meses) return Number(meses[1])
  const anos = /^(\d+) (ano|anos)$/.exec(texto)
  if (anos) return 12 * Number(anos[1])
  throw new Error(`texto fora do conjunto: ${texto}`)
}

test('AC4 (REL-FIX-048): propriedade na janela fixa 2023–2024, sem texto novo, sem "12 meses" e sem regressão', () => {
  const dois = (n: number) => String(n).padStart(2, '0')
  let nascimentos = 0
  let pares = 0
  for (let b = new Date(2023, 0, 1, 12, 0, 0); b.getFullYear() <= 2024; b = new Date(b.getFullYear(), b.getMonth(), b.getDate() + 1, 12, 0, 0)) {
    const birthDate = `${b.getFullYear()}-${dois(b.getMonth() + 1)}-${dois(b.getDate())}`
    nascimentos++
    let anterior = -1
    for (let k = 0; k <= 3 * 366; k++) {
      const now = new Date(b.getFullYear(), b.getMonth(), b.getDate() + k, 12, 0, 0)
      const texto = formatLabFreeAge(birthDate, now)
      pares++
      assert.ok(texto !== null && TEXTO_VALIDO.test(texto), `${birthDate} + ${k} dias: texto fora do conjunto (${texto})`)
      assert.doesNotMatch(texto, MESES_12_OU_MAIS)
      const ordem = ordemDoTexto(texto)
      assert.ok(ordem >= anterior, `${birthDate} + ${k} dias: regressão (${texto})`)
      anterior = ordem
    }
  }
  assert.strictEqual(nascimentos, 731)
  assert.strictEqual(pares, 803369)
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
