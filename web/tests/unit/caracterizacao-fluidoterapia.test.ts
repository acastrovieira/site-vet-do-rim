// Caracterização: fixa o **comportamento atual, sem validação clínica** (ITER-004, AC7/AC8).
// Os valores esperados ficam em support/characterization/fluidoterapia.cases.ts e foram
// capturados executando o código de `web/src` em 4f932f5. Mudar um valor esperado exige
// decisão clínica (`docs/clinical/`) e não faz parte da ITER-004.
// "Antes" (componente): executa `FluidoterapiaCalculator.tsx` pelo harness (transpilado em
// memória, React por stub), inclusive o `handleSubmit` do formulário; depois da extração
// (AC8) prova que a ligação componente → função pura dá o mesmo resultado.
// "Depois" (função pura): `src/lib/fluidoterapia-calculator.ts` contra a mesma fixture.
import assert from 'node:assert/strict'
import test from 'node:test'

import { capturar, desfechoFormularioFluidoterapia, FLUIDOTERAPIA_STATE } from './support/characterization/component-adapters.ts'
import {
  CASOS_ARREDONDAMENTO,
  CASOS_CALC_MAINTENANCE,
  CASOS_CALCULATE,
  CASOS_FORMULARIO_FLUIDOTERAPIA,
  CONSTANTES_FLUIDOTERAPIA,
} from './support/characterization/fluidoterapia.cases.ts'
import { loadTsxModule, submitComponentForm } from './support/characterization/harness.ts'
import * as motor from '../../src/lib/fluidoterapia-calculator.ts'
import type { BagSize, FluidType, Goal, Species } from '../../src/lib/fluidoterapia-calculator.ts'

const COMPONENTE = 'components/ferramentas/FluidoterapiaCalculator.tsx'
const CONSTANTES = Object.keys(CONSTANTES_FLUIDOTERAPIA)
// round1/round0 são formatação de exibição e continuam no componente.
const componente = await loadTsxModule(COMPONENTE, ['round1', 'round0'])
const arredondar = { round1: componente.round1, round0: componente.round0 } as Record<string, (n: number) => number>

/** Campo numérico do FormData: o componente lê com parseFloat/parseInt; ausente => NaN. */
function lerNumero(valor: number | null): number {
  if (valor === null) return NaN
  // A fixture só traz números que voltam iguais de String(n) (sem -0): ler o texto dá o mesmo número.
  assert.ok(Object.is(parseFloat(String(valor)), valor), `número sem ida e volta: ${valor}`)
  return valor
}

test('caracterização fluidoterapia (depois, função pura): calcMaintenance', () => {
  for (const caso of CASOS_CALC_MAINTENANCE) {
    const { species, weightKg } = caso.entrada
    assert.deepStrictEqual(capturar(() => motor.calcMaintenance(species as Species, weightKg)), caso.esperado, caso.nome)
  }
})

test('caracterização fluidoterapia (depois, função pura): calculate', () => {
  for (const caso of CASOS_CALCULATE) {
    const e = caso.entrada
    const desfecho = capturar(() =>
      motor.calculate(
        e.species as Species,
        e.weightKg,
        e.dehydrationKey,
        e.goal as Goal,
        e.correctionHours,
        e.additionalLossesPerHour,
        e.bagSize as BagSize,
        e.fluidType as FluidType,
      ),
    )
    assert.deepStrictEqual(desfecho, caso.esperado, caso.nome)
  }
})

test('caracterização fluidoterapia (depois, função pura): prepararFluidoterapia (entrada do formulário)', () => {
  for (const caso of CASOS_FORMULARIO_FLUIDOTERAPIA) {
    const { campos, estado } = caso.entrada
    const desfecho = motor.prepararFluidoterapia({
      species: campos.species,
      weight: lerNumero(campos.weight),
      correctionHours: lerNumero(campos.correctionHours),
      additionalLosses: lerNumero(campos.additionalLosses),
      dehydrationKey: estado.dehydrationKey,
      goal: estado.goal as Goal,
      bagSize: estado.bagSize as BagSize,
      fluidType: estado.fluidType as FluidType,
    })
    assert.deepStrictEqual(desfecho, caso.esperado, caso.nome)
  }
})

test('caracterização fluidoterapia (depois, função pura): constantes movidas sem mudança', () => {
  const exportadas = motor as unknown as Record<string, unknown>
  assert.deepStrictEqual(Object.fromEntries(CONSTANTES.map((nome) => [nome, exportadas[nome]])), CONSTANTES_FLUIDOTERAPIA)
})

test('caracterização fluidoterapia (componente): round1/round0 de exibição', () => {
  for (const caso of CASOS_ARREDONDAMENTO) {
    assert.deepStrictEqual(capturar(() => arredondar[caso.entrada.fn](caso.entrada.n)), caso.esperado, caso.nome)
  }
})

test('caracterização fluidoterapia (componente → função pura): handleSubmit dá o mesmo desfecho', () => {
  for (const caso of CASOS_FORMULARIO_FLUIDOTERAPIA) {
    const { campos, estado } = caso.entrada
    const log = submitComponentForm(componente.FluidoterapiaCalculator, campos, {
      [FLUIDOTERAPIA_STATE.dehydrationKey]: estado.dehydrationKey,
      [FLUIDOTERAPIA_STATE.goal]: estado.goal,
      [FLUIDOTERAPIA_STATE.fluidType]: estado.fluidType,
      [FLUIDOTERAPIA_STATE.bagSize]: estado.bagSize,
    })
    assert.deepStrictEqual(desfechoFormularioFluidoterapia(log), caso.esperado, caso.nome)
  }
})

test('caracterização fluidoterapia: a fixture cobre os casos mínimos do §5.2', () => {
  const goals = new Set(CASOS_CALCULATE.map((c) => c.entrada.goal))
  const chaves = new Set(CASOS_CALCULATE.map((c) => c.entrada.dehydrationKey))
  const frascos = new Set(CASOS_CALCULATE.map((c) => c.entrada.bagSize))
  assert.deepStrictEqual([...goals].sort(), ['choque', 'deficit_manutencao', 'manutencao'])
  for (const chave of ['0', '5', '6', '8', '10', '12', '15']) assert.ok(chaves.has(chave), chave)
  for (const frasco of [100, 250, 500, 1000]) assert.ok(frascos.has(frasco), String(frasco))
  // correctionHours é lido com parseInt: só inteiros na fixture do formulário.
  for (const caso of CASOS_FORMULARIO_FLUIDOTERAPIA) {
    const horas = caso.entrada.campos.correctionHours
    assert.ok(horas === null || Number.isInteger(horas), caso.nome)
  }
})
