// Caracterização: fixa o **comportamento atual, sem validação clínica** (ITER-004, AC7/AC8).
// Os valores esperados ficam em support/characterization/eletrolitos.cases.ts e foram
// capturados executando o código de `web/src` em 4f932f5. Mudar um valor esperado exige
// decisão clínica (`docs/clinical/`) e não faz parte da ITER-004.
// "Antes" (componente): executa `ReposicaoEletroliticaCalculator.tsx` pelo harness
// (transpilado em memória, React por stub): cada subcomponente é chamado, o `<form onSubmit>`
// é invocado com um FormData de stub e o desfecho vem dos setters. Depois da extração (AC8)
// prova que a ligação componente → função pura dá o mesmo resultado.
// "Depois" (função pura): `src/lib/reposicao-eletrolitica-calculator.ts` contra a mesma fixture.
import assert from 'node:assert/strict'
import test from 'node:test'

import { desfechoBicarbonato, desfechoSetResUnico } from './support/characterization/component-adapters.ts'
import {
  CASOS_BICARBONATO,
  CASOS_CALCIO,
  CASOS_FOSFORO,
  CASOS_MAGNESIO,
  CASOS_POTASSIO,
  CONSTANTES_ELETROLITOS,
} from './support/characterization/eletrolitos.cases.ts'
import { loadTsxModule, submitComponentForm, type FormFields } from './support/characterization/harness.ts'
import * as motor from '../../src/lib/reposicao-eletrolitica-legado.ts'

// HOMOL-001 AC14 c: linha de base congelada movida intacta para os arquivos legados (git mv).
const COMPONENTE = 'components/ferramentas/ReposicaoEletroliticaLegado.tsx'
const CONSTANTES = Object.keys(CONSTANTES_ELETROLITOS)
const componente = await loadTsxModule(COMPONENTE, ['PotassioCalc', 'BicarbonatoCalc', 'CalcioCalc', 'FosforoCalc', 'MagnesioCalc'])

/** Campo numérico do FormData: o handler lê com parseFloat/parseInt; ausente => NaN. */
function lerNumero(valor: number | null): number {
  if (valor === null) return NaN
  // A fixture só traz números que voltam iguais de String(n) (sem -0): ler o texto dá o mesmo número.
  assert.ok(Object.is(parseFloat(String(valor)), valor), `número sem ida e volta: ${valor}`)
  return valor
}

function conferirComponente(
  nome: string,
  casos: readonly { nome: string; entrada: FormFields; esperado: unknown }[],
  desfecho: (log: ReturnType<typeof submitComponentForm>) => unknown,
) {
  for (const caso of casos) {
    assert.deepStrictEqual(desfecho(submitComponentForm(componente[nome], caso.entrada)), caso.esperado, caso.nome)
  }
}

test('caracterização eletrólitos (componente → função pura): potássio', () => {
  conferirComponente('PotassioCalc', CASOS_POTASSIO, desfechoSetResUnico)
})

test('caracterização eletrólitos (componente → função pura): bicarbonato', () => {
  conferirComponente('BicarbonatoCalc', CASOS_BICARBONATO, desfechoBicarbonato)
})

test('caracterização eletrólitos (componente → função pura): cálcio', () => {
  conferirComponente('CalcioCalc', CASOS_CALCIO, desfechoSetResUnico)
})

test('caracterização eletrólitos (componente → função pura): fósforo', () => {
  conferirComponente('FosforoCalc', CASOS_FOSFORO, desfechoSetResUnico)
})

test('caracterização eletrólitos (componente → função pura): magnésio', () => {
  conferirComponente('MagnesioCalc', CASOS_MAGNESIO, desfechoSetResUnico)
})

test('caracterização eletrólitos (depois, função pura): potássio', () => {
  for (const caso of CASOS_POTASSIO) {
    const e = caso.entrada
    const desfecho = motor.calcularPotassio({
      k: lerNumero(e.kSerum),
      w: lerNumero(e.weight),
      fluidRate: lerNumero(e.fluidRate),
      bagSize: lerNumero(e.bagSize),
      kclConc: lerNumero(e.kclConc),
    })
    assert.deepStrictEqual(desfecho, caso.esperado, caso.nome)
  }
})

test('caracterização eletrólitos (depois, função pura): bicarbonato', () => {
  for (const caso of CASOS_BICARBONATO) {
    const e = caso.entrada
    const desfecho = motor.calcularBicarbonato({ hco3m: lerNumero(e.hco3m), w: lerNumero(e.weight), target: lerNumero(e.target) })
    assert.deepStrictEqual(desfecho, caso.esperado, caso.nome)
  }
})

test('caracterização eletrólitos (depois, função pura): cálcio', () => {
  for (const caso of CASOS_CALCIO) {
    const e = caso.entrada
    const desfecho = motor.calcularCalcio({ w: lerNumero(e.weight), product: e.product, dose: lerNumero(e.dose) })
    assert.deepStrictEqual(desfecho, caso.esperado, caso.nome)
  }
})

test('caracterização eletrólitos (depois, função pura): fósforo', () => {
  for (const caso of CASOS_FOSFORO) {
    const e = caso.entrada
    assert.deepStrictEqual(motor.calcularFosforo({ w: lerNumero(e.weight), level: e.level }), caso.esperado, caso.nome)
  }
})

test('caracterização eletrólitos (depois, função pura): magnésio', () => {
  for (const caso of CASOS_MAGNESIO) {
    const e = caso.entrada
    assert.deepStrictEqual(motor.calcularMagnesio({ w: lerNumero(e.weight), sp: e.species }), caso.esperado, caso.nome)
  }
})

test('caracterização eletrólitos (depois, função pura): constantes movidas sem mudança', () => {
  const exportadas = motor as unknown as Record<string, unknown>
  assert.deepStrictEqual(Object.fromEntries(CONSTANTES.map((nome) => [nome, exportadas[nome]])), CONSTANTES_ELETROLITOS)
})

test('caracterização eletrólitos: a fixture cobre as fronteiras do §5.2', () => {
  const ks = new Set(CASOS_POTASSIO.map((c) => c.entrada.kSerum))
  for (const k of [1.9, 2, 2.49, 2.5, 3, 3.49, 3.5, 5, 99, 120]) assert.ok(ks.has(k), `K⁺ ${k}`)
  const combinacoes = new Set(CASOS_POTASSIO.map((c) => `${c.entrada.bagSize}/${c.entrada.kclConc}`))
  for (const frasco of [100, 250, 500, 1000]) {
    for (const kcl of [1.34, 2.56]) assert.ok(combinacoes.has(`${frasco}/${kcl}`), `${frasco}/${kcl}`)
  }
  // bagSize é lido com parseInt: só inteiros na fixture.
  for (const caso of CASOS_POTASSIO) {
    const frasco = caso.entrada.bagSize
    assert.ok(frasco === null || Number.isInteger(frasco), caso.nome)
  }
})
