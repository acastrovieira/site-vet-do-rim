// Caracterização: fixa o **comportamento atual, sem validação clínica** (ITER-004, AC7/AC8).
// Os valores esperados ficam em support/characterization/eletrolitos.cases.ts e foram
// capturados executando o código de `web/src` em 4f932f5. Mudar um valor esperado exige
// decisão clínica (`docs/clinical/`) e não faz parte da ITER-004.
// "Antes": executa `ReposicaoEletroliticaCalculator.tsx` pelo harness (transpilado em
// memória, React por stub): cada subcomponente é chamado, o `<form onSubmit>` é invocado
// com um FormData de stub e o desfecho vem dos setters. O arquivo em disco não muda.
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

const COMPONENTE = 'components/ferramentas/ReposicaoEletroliticaCalculator.tsx'
const CONSTANTES = Object.keys(CONSTANTES_ELETROLITOS)
const componente = await loadTsxModule(COMPONENTE, [
  'PotassioCalc',
  'BicarbonatoCalc',
  'CalcioCalc',
  'FosforoCalc',
  'MagnesioCalc',
  ...CONSTANTES,
])

function conferirComponente(
  nome: string,
  casos: readonly { nome: string; entrada: FormFields; esperado: unknown }[],
  desfecho: (log: ReturnType<typeof submitComponentForm>) => unknown,
) {
  for (const caso of casos) {
    assert.deepStrictEqual(desfecho(submitComponentForm(componente[nome], caso.entrada)), caso.esperado, caso.nome)
  }
}

test('caracterização eletrólitos (antes, componente): potássio', () => {
  conferirComponente('PotassioCalc', CASOS_POTASSIO, desfechoSetResUnico)
})

test('caracterização eletrólitos (antes, componente): bicarbonato', () => {
  conferirComponente('BicarbonatoCalc', CASOS_BICARBONATO, desfechoBicarbonato)
})

test('caracterização eletrólitos (antes, componente): cálcio', () => {
  conferirComponente('CalcioCalc', CASOS_CALCIO, desfechoSetResUnico)
})

test('caracterização eletrólitos (antes, componente): fósforo', () => {
  conferirComponente('FosforoCalc', CASOS_FOSFORO, desfechoSetResUnico)
})

test('caracterização eletrólitos (antes, componente): magnésio', () => {
  conferirComponente('MagnesioCalc', CASOS_MAGNESIO, desfechoSetResUnico)
})

test('caracterização eletrólitos (antes, componente): constantes de módulo', () => {
  assert.deepStrictEqual(Object.fromEntries(CONSTANTES.map((nome) => [nome, componente[nome]])), CONSTANTES_ELETROLITOS)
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
