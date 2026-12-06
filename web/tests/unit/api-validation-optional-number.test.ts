// LAB-FIX-011 (B-29, REQ-LF-04): `optionalNumber` ganha a opção `decimals`. Sem ela, o helper
// se comporta como antes; com ela, recusa número com mais casas do que o permitido, depois do
// tipo, da faixa e do inteiro (ordem fixada pelo @po). A regra é numérica, porque a rota só vê
// o `number` que o `JSON.parse` produziu (o texto cru já foi consumido):
//   Number(valor.toFixed(decimals)) === valor
// Os testes de rota (POST e PATCH) estão em `iter003-tutores-pets-routes.test.ts`.
import assert from 'node:assert/strict'
import test from 'node:test'

import { ApiValidationError, optionalNumber } from '../../src/lib/api-validation.ts'
import { PESO_PACIENTE } from '../../src/lib/forms/paciente-form.ts'

const INVALIDO = 'Peso atual invalido'
const CASAS = 'Peso atual aceita no maximo 3 casas decimais'

function peso(value: unknown) {
  return optionalNumber(value, 'Peso atual', 0.01, 250, { decimals: 3 })
}

function recusa(fn: () => unknown, message: string, label: string) {
  assert.throws(fn, (error: unknown) => {
    assert.ok(error instanceof ApiValidationError, `${label}: ApiValidationError`)
    assert.equal(error.message, message, label)
    return true
  }, label)
}

test('PESO_PACIENTE fica fixo em { min: 0.01, max: 250, casas: 3 }: as rotas leem esta constante e a RPC tem 0.01 e 250 literais (AC8, D3)', () => {
  assert.deepEqual(PESO_PACIENTE, { min: 0.01, max: 250, casas: 3 })
})

test('optionalNumber sem decimals: comportamento de antes (qualquer número de casas na faixa passa; null e undefined viram null) (AC8)', () => {
  assert.equal(optionalNumber(4.1255, 'Peso atual', 0.01, 250), 4.1255)
  assert.equal(optionalNumber(1e-2, 'Peso atual', 0.01, 250), 0.01)
  assert.equal(optionalNumber(249.9995, 'Peso atual', 0.01, 250), 249.9995)
  assert.equal(optionalNumber(null, 'Peso atual', 0.01, 250), null)
  assert.equal(optionalNumber(undefined, 'Peso atual', 0.01, 250), null)
  assert.equal(optionalNumber(null, 'Peso atual', 0.01, 250, { decimals: 3 }), null)
  assert.equal(optionalNumber(undefined, 'Peso atual', 0.01, 250, { decimals: 3 }), null)
  for (const value of ['4.5', 0, -1, 0.001, 250.0001, 1e21, Number.NaN, Number.POSITIVE_INFINITY, true]) {
    recusa(() => optionalNumber(value, 'Peso atual', 0.01, 250), INVALIDO, `sem decimals: ${String(value)}`)
  }
})

test('optionalNumber com integer segue igual, com ou sem decimals (idades) (AC8)', () => {
  assert.equal(optionalNumber(7, 'Idade em anos', 0, 40, { integer: true }), 7)
  recusa(() => optionalNumber(7.5, 'Idade em anos', 0, 40, { integer: true }), 'Idade em anos invalido', 'integer 7.5')
  recusa(() => optionalNumber(41, 'Idade em anos', 0, 40, { integer: true }), 'Idade em anos invalido', 'integer 41')
  // Inteiro vem antes das casas: 7.5 com decimals 0 é "invalido", não a mensagem de casas.
  recusa(
    () => optionalNumber(7.5, 'Idade em anos', 0, 40, { integer: true, decimals: 0 }),
    'Idade em anos invalido',
    'integer antes de casas',
  )
})

test('decimals: 3 aceita até 3 casas e devolve o número intacto (AC3)', () => {
  for (const value of [4.125, 4.1, 0.01, 249.999, 250, 12.5, 14, 0.085, JSON.parse('4.1000'), JSON.parse('4.125e0'), JSON.parse('41.25e-1'), JSON.parse('1e-2')]) {
    assert.equal(peso(value), value, String(value))
  }
})

test('decimals: 3 recusa a quarta casa com a mensagem de casas, sem ecoar o valor (AC4, AC12)', () => {
  for (const value of [4.1255, JSON.parse('4.1255e0'), 0.0105, 1.0005, 249.9995, 4.12499999999999]) {
    recusa(() => peso(value), CASAS, String(value))
    try {
      peso(value)
    } catch (error) {
      assert.doesNotMatch((error as Error).message, /\d\.\d/, `${value}: mensagem não ecoa o valor`)
    }
  }
})

test('a mensagem de casas é gerada com o campo e o número de casas pedidos', () => {
  recusa(() => optionalNumber(1.25, 'Campo X', 0, 10, { decimals: 1 }), 'Campo X aceita no maximo 1 casas decimais', 'decimals 1')
  recusa(() => optionalNumber(1.5, 'Campo X', 0, 10, { decimals: 0 }), 'Campo X aceita no maximo 0 casas decimais', 'decimals 0')
  assert.equal(optionalNumber(1.2, 'Campo X', 0, 10, { decimals: 1 }), 1.2)
  assert.equal(optionalNumber(1.2345, 'Campo X', 0, 10, { decimals: 4 }), 1.2345)
  recusa(() => optionalNumber(1.23456, 'Campo X', 0, 10, { decimals: 4 }), 'Campo X aceita no maximo 4 casas decimais', 'decimals 4')
})

test('ponto flutuante: valores de até 3 casas com representação binária inexata passam (AC5)', () => {
  // Regra: Number(v.toFixed(3)) === v. Casos conhecidos de `toFixed` perto da metade.
  for (const value of [4.35, 12.345, 1.005, 8.675, 0.1, 0.3, 2.675, 1.255, 10.005]) {
    assert.equal(peso(value), value, String(value))
  }
})

test('ponto flutuante: todos os valores de 3 casas de 0.010 a 250.000 passam (varredura pelo texto canônico) (AC5)', () => {
  let recusados = 0
  for (let milesimos = 10; milesimos <= 250_000; milesimos += 1) {
    const texto = `${Math.trunc(milesimos / 1000)}.${String(milesimos % 1000).padStart(3, '0')}`
    const value = JSON.parse(texto) as number
    try {
      peso(value)
    } catch {
      recusados += 1
    }
  }
  assert.equal(recusados, 0)
})

test('quarta casa diferente de zero é recusada em toda a faixa baixa e alta (varredura de 0.0100 a 10.0000 e de 240.0000 a 250.0000)', () => {
  let aceitos = 0
  const faixas: Array<[number, number]> = [[100, 100_000], [2_400_000, 2_500_000]]
  for (const [inicio, fim] of faixas) {
    for (let decimilesimos = inicio; decimilesimos <= fim; decimilesimos += 1) {
      if (decimilesimos % 10 === 0) continue
      const texto = `${Math.trunc(decimilesimos / 10_000)}.${String(decimilesimos % 10_000).padStart(4, '0')}`
      const value = JSON.parse(texto) as number
      try {
        peso(value)
        aceitos += 1
      } catch (error) {
        assert.equal((error as Error).message, CASAS, texto)
      }
    }
  }
  assert.equal(aceitos, 0)
})

test('ordem: tipo e finitude, faixa, inteiro, casas; fora da faixa com casas demais segue "invalido" (AC6, AC7)', () => {
  for (const value of ['4.5', Number.NaN, Number.POSITIVE_INFINITY, 0, -0, -1, 0.001, 1e21, 0.0049, 250.0001, 250.0004, 1e-7]) {
    recusa(() => peso(value), INVALIDO, String(value))
  }
})
