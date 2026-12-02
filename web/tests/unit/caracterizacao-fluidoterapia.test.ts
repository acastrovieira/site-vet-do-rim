// Caracterização: fixa o **comportamento atual, sem validação clínica** (ITER-004, AC7/AC8).
// Os valores esperados ficam em support/characterization/fluidoterapia.cases.ts e foram
// capturados executando o código de `web/src` em 4f932f5. Mudar um valor esperado exige
// decisão clínica (`docs/clinical/`) e não faz parte da ITER-004.
// "Antes": executa `FluidoterapiaCalculator.tsx` pelo harness (transpilado em memória,
// React por stub), inclusive o `handleSubmit` do formulário. O arquivo em disco não muda.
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

const COMPONENTE = 'components/ferramentas/FluidoterapiaCalculator.tsx'
const CONSTANTES = Object.keys(CONSTANTES_FLUIDOTERAPIA)
const componente = await loadTsxModule(COMPONENTE, ['calcMaintenance', 'calculate', 'round1', 'round0', ...CONSTANTES])
const calcMaintenance = componente.calcMaintenance as (species: string, weightKg: number) => number
const calculate = componente.calculate as (...args: unknown[]) => unknown
const arredondar = { round1: componente.round1, round0: componente.round0 } as Record<string, (n: number) => number>

test('caracterização fluidoterapia (antes, componente): calcMaintenance', () => {
  for (const caso of CASOS_CALC_MAINTENANCE) {
    const { species, weightKg } = caso.entrada
    assert.deepStrictEqual(capturar(() => calcMaintenance(species, weightKg)), caso.esperado, caso.nome)
  }
})

test('caracterização fluidoterapia (antes, componente): calculate', () => {
  for (const caso of CASOS_CALCULATE) {
    const e = caso.entrada
    const desfecho = capturar(() =>
      calculate(e.species, e.weightKg, e.dehydrationKey, e.goal, e.correctionHours, e.additionalLossesPerHour, e.bagSize, e.fluidType),
    )
    assert.deepStrictEqual(desfecho, caso.esperado, caso.nome)
  }
})

test('caracterização fluidoterapia (antes, componente): round1/round0 de exibição', () => {
  for (const caso of CASOS_ARREDONDAMENTO) {
    assert.deepStrictEqual(capturar(() => arredondar[caso.entrada.fn](caso.entrada.n)), caso.esperado, caso.nome)
  }
})

test('caracterização fluidoterapia (antes, componente): handleSubmit valida, normaliza e calcula', () => {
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

test('caracterização fluidoterapia (antes, componente): constantes de módulo', () => {
  assert.deepStrictEqual(Object.fromEntries(CONSTANTES.map((nome) => [nome, componente[nome]])), CONSTANTES_FLUIDOTERAPIA)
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
