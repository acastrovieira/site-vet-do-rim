// Caracterização: fixa o **comportamento atual, sem validação clínica** (ITER-004, AC7).
// Os valores esperados ficam em support/characterization/dieta.cases.ts e foram
// capturados executando o código de `web/src` em 4f932f5. Mudar um valor esperado exige
// decisão clínica (`docs/clinical/`) e não faz parte da ITER-004.
// A dieta renal já é função pura (`src/lib/dieta-renal-calculator.ts`) e não é movida:
// este teste é ao mesmo tempo o "antes" e o "depois" (docs/qa/estrategia-de-testes-e-cobertura.md §5).
import assert from 'node:assert/strict'
import test from 'node:test'

import {
  calcularDietaMultimarca,
  calcularDietaRenal,
  ECC_DESCRICOES,
  estimarPesoIdeal,
  getLinha,
  getLinhasDisponiveis,
  MARCAS_CORES,
  MARCAS_LABELS,
  type DietaInput,
  type ECC,
  type Especie,
  type Marca,
} from '../../src/lib/dieta-renal-calculator.ts'
import { capturar } from './support/characterization/component-adapters.ts'
import {
  CASOS_CALCULAR_DIETA_MULTIMARCA,
  CASOS_CALCULAR_DIETA_RENAL,
  CASOS_ESTIMAR_PESO_IDEAL,
  CASOS_GET_LINHA,
  CASOS_LINHAS_DISPONIVEIS,
  CONSTANTES_DIETA,
} from './support/characterization/dieta.cases.ts'

test('caracterização dieta: estimarPesoIdeal', () => {
  for (const caso of CASOS_ESTIMAR_PESO_IDEAL) {
    const { pesoAtualKg, ecc } = caso.entrada
    assert.deepStrictEqual(capturar(() => estimarPesoIdeal(pesoAtualKg, ecc as ECC)), caso.esperado, caso.nome)
  }
})

test('caracterização dieta: getLinhasDisponiveis (ordem de LINHAS_ALIMENTO)', () => {
  for (const caso of CASOS_LINHAS_DISPONIVEIS) {
    assert.deepStrictEqual(capturar(() => getLinhasDisponiveis(caso.entrada.especie as Especie)), caso.esperado, caso.nome)
  }
})

test('caracterização dieta: getLinha (4 marcas × 2 espécies e combinações inexistentes)', () => {
  for (const caso of CASOS_GET_LINHA) {
    const { marca, especie } = caso.entrada
    assert.deepStrictEqual(capturar(() => getLinha(marca as Marca, especie as Especie)), caso.esperado, caso.nome)
  }
})

test('caracterização dieta: calcularDietaRenal (cada linha: fronteiras da tabela, ECC, refeições, advertência)', () => {
  for (const caso of CASOS_CALCULAR_DIETA_RENAL) {
    assert.deepStrictEqual(capturar(() => calcularDietaRenal(caso.entrada as DietaInput)), caso.esperado, caso.nome)
  }
})

test('caracterização dieta: calcularDietaMultimarca', () => {
  for (const caso of CASOS_CALCULAR_DIETA_MULTIMARCA) {
    const entrada = caso.entrada as Omit<DietaInput, 'marca'>
    assert.deepStrictEqual(capturar(() => calcularDietaMultimarca(entrada)), caso.esperado, caso.nome)
  }
})

test('caracterização dieta: constantes exportadas de apoio à UI', () => {
  assert.deepStrictEqual({ ECC_DESCRICOES, MARCAS_LABELS, MARCAS_CORES }, CONSTANTES_DIETA)
})

test('caracterização dieta: a fixture cobre os casos mínimos do §5.2', () => {
  // 8 linhas × fronteiras + casos de erro; protege contra fixture truncada.
  assert.equal(CASOS_LINHAS_DISPONIVEIS.length, 3)
  assert.equal(CASOS_GET_LINHA.length, 10)
  assert.ok(CASOS_CALCULAR_DIETA_RENAL.length >= 8 * 16, `casos de calcularDietaRenal: ${CASOS_CALCULAR_DIETA_RENAL.length}`)
  assert.ok(CASOS_ESTIMAR_PESO_IDEAL.some((c) => c.entrada.ecc === 5) && CASOS_ESTIMAR_PESO_IDEAL.some((c) => c.entrada.ecc === 6))
})
