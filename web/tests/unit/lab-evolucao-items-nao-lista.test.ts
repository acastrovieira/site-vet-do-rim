// Story LAB-FIX-012 (B-37): a tabela evolutiva não lança quando
// `extracao_local.items` não é lista nem quando `extracao_local` não é objeto
// (AC1 a AC4, AC7, AC8). Mesmo critério da exportação (`Array.isArray`).
// Dados sintéticos; esperados literais escritos à mão (a guarda não é oráculo).
import assert from 'node:assert/strict'
import test from 'node:test'

import { transformLaudosToEvolution, type LaudoRow } from '../../src/lib/lab/transform-laudo-data.ts'
import {
  CREATININA_VALOR,
  DATA_EXIBIDA,
  FORMATOS_NAO_LISTA,
  SEM_EXTRACAO_LOCAL,
  UNIDADE_CREATININA,
  laudoSintetico,
} from './support/laudo-items-nao-lista.ts'
import { carregarTsx, renderizar } from './support/render/render.ts'

const LAUDO_ID = 'laudo-sintetico-b37'
const asRows = (lista: unknown[]) => lista as LaudoRow[]
const tabela = (extracaoLocal: unknown, opcoes: { unidades?: boolean } = {}) =>
  transformLaudosToEvolution(asRows([laudoSintetico(LAUDO_ID, extracaoLocal, opcoes)]), 'canino')

/** Saída inteira esperada: um grupo, uma linha (creatinina), um valor. */
const umValor = (valor: Record<string, unknown>) => [
  { category: 'Bioquímica Renal', rows: [{ key: 'creatinina', values: [valor] }] },
]
const SEM_EVIDENCIA = { laudoId: LAUDO_ID, date: '30/09/2025', value: 2.1 }
const SEM_EVIDENCIA_COM_UNIDADES = { laudoId: LAUDO_ID, date: '30/09/2025', value: 2.1, unit: 'mg/dL' }
const CHAVES_DE_EVIDENCIA = ['referenceMin', 'referenceMax', 'referenceSource', 'referenceStatus']

// ── AC1 e AC2: cada formato de F dá a linha de um laudo sem evidência local ──

for (const [rotulo, extracaoLocal] of FORMATOS_NAO_LISTA) {
  test(`AC1/AC2 [${rotulo}]: a tabela não lança e a linha é a de um laudo sem evidência local`, () => {
    const semUnidades = tabela(extracaoLocal)
    assert.deepEqual(semUnidades, umValor(SEM_EVIDENCIA))
    const comUnidades = tabela(extracaoLocal, { unidades: true })
    assert.deepEqual(comUnidades, umValor(SEM_EVIDENCIA_COM_UNIDADES))
    for (const valor of [semUnidades[0].rows[0].values[0], comUnidades[0].rows[0].values[0]]) {
      for (const chave of CHAVES_DE_EVIDENCIA) assert.ok(!(chave in valor), `${rotulo}: chave ${chave} presente`)
    }
  })
}

// ── AC3: controle positivo (lista válida segue funcionando; null/ausente) ───

const OBSERVACAO_ACIMA = {
  measurement: { value: 2.1, printedUnit: 'mg/dL' },
  reference: { min: 0.5, max: 1.5, source: 'laboratory_report' },
  assessment: { status: 'above' },
}

test('AC3: items em lista com observation lê unidade, faixa, fonte e classificação da evidência', () => {
  const extracaoLocal = {
    reviewed: true,
    items: [{ parametro: 'creatinina', valor: 2.1, unidade: 'unidade-do-item', ref_min: 0.5, ref_max: 1.5, observation: OBSERVACAO_ACIMA }],
  }
  assert.deepEqual(tabela(extracaoLocal, { unidades: true }), umValor({
    laudoId: LAUDO_ID,
    date: '30/09/2025',
    value: 2.1,
    unit: 'mg/dL',
    referenceMin: 0.5,
    referenceMax: 1.5,
    referenceSource: 'laboratory',
    referenceStatus: 'above',
  }))
})

test('AC3: items em lista sem observation usa a unidade do item e fica sem classificação', () => {
  const extracaoLocal = {
    reviewed: true,
    items: [{ parametro: 'creatinina', valor: 2.1, unidade: 'mg/dL', ref_min: null, ref_max: null }],
  }
  assert.deepEqual(tabela(extracaoLocal), umValor({
    laudoId: LAUDO_ID,
    date: '30/09/2025',
    value: 2.1,
    unit: 'mg/dL',
    referenceMin: null,
    referenceMax: null,
    referenceStatus: 'not_classified',
  }))
})

test('AC3: items em lista que não cita a creatinina e items vazio dão a linha sem evidência', () => {
  const outroParametro = { reviewed: true, items: [{ parametro: 'ureia', valor: 85, unidade: 'mg/dL', ref_min: null, ref_max: null }] }
  assert.deepEqual(tabela(outroParametro, { unidades: true }), umValor(SEM_EVIDENCIA_COM_UNIDADES))
  assert.deepEqual(tabela({ reviewed: true, items: [] }), umValor(SEM_EVIDENCIA))
})

test('AC3: extracao_local null e ausente continuam dando a linha sem evidência', () => {
  assert.deepEqual(tabela(null), umValor(SEM_EVIDENCIA))
  assert.deepEqual(tabela(SEM_EXTRACAO_LOCAL), umValor(SEM_EVIDENCIA))
  assert.deepEqual(tabela(SEM_EXTRACAO_LOCAL, { unidades: true }), umValor(SEM_EVIDENCIA_COM_UNIDADES))
})

// ── AC6 (lado da tabela): o número e a unidade são os da exportação ─────────

test('AC6: número e unidade da tabela casam com a linha do CSV da exportação para cada formato de F', () => {
  for (const [rotulo, extracaoLocal] of FORMATOS_NAO_LISTA) {
    const semUnidades = tabela(extracaoLocal)[0].rows[0].values[0]
    const comUnidades = tabela(extracaoLocal, { unidades: true })[0].rows[0].values[0]
    // A exportação grava "2,1" (o mesmo número) e a unidade de `unidades` ou campo vazio.
    assert.equal(semUnidades.value, CREATININA_VALOR, rotulo)
    assert.equal(semUnidades.date, DATA_EXIBIDA, rotulo)
    assert.equal(semUnidades.unit, undefined, rotulo)
    assert.equal(comUnidades.value, CREATININA_VALOR, rotulo)
    assert.equal(comUnidades.unit, UNIDADE_CREATININA, rotulo)
  }
})

// ── AC7: item malformado dentro de lista continua lançando ──────────────────

test('AC7: lista com item malformado continua lançando na função da tabela (a página filtra antes)', () => {
  const valido = { parametro: 'creatinina', valor: 2.1, unidade: 'mg/dL', ref_min: null, ref_max: null }
  assert.throws(() => tabela({ items: [null] }), TypeError)
  assert.throws(() => tabela({ items: [valido, null] }), TypeError)
  assert.throws(() => tabela({ items: [{ parametro: 'creatinina', observation: {} }] }), TypeError)
})

// ── AC8: a leitura não escreve nada no console ──────────────────────────────

test('AC8: nenhum console.log/warn/error durante a leitura dos formatos de F', () => {
  const escritos: unknown[] = []
  const original = { log: console.log, warn: console.warn, error: console.error }
  console.log = (...args: unknown[]) => { escritos.push(args) }
  console.warn = (...args: unknown[]) => { escritos.push(args) }
  console.error = (...args: unknown[]) => { escritos.push(args) }
  try {
    for (const [, extracaoLocal] of FORMATOS_NAO_LISTA) {
      tabela(extracaoLocal)
      tabela(extracaoLocal, { unidades: true })
    }
  } finally {
    console.log = original.log
    console.warn = original.warn
    console.error = original.error
  }
  assert.deepEqual(escritos, [])
})

// ── AC4: o componente renderiza ─────────────────────────────────────────────

const { LabEvolutionTable } = await carregarTsx('components/lab/LabEvolutionTable.tsx')

for (const [rotulo, extracaoLocal] of FORMATOS_NAO_LISTA) {
  test(`AC4 [${rotulo}]: LabEvolutionTable renderiza com Creatinina e a data`, () => {
    const html = renderizar(LabEvolutionTable, { laudos: [laudoSintetico(LAUDO_ID, extracaoLocal)], especie: 'canino' })
    assert.ok(html.includes('Creatinina'), html)
    assert.ok(html.includes('30/09/2025'), html)
  })
}

test('AC4 controle: LabEvolutionTable com items em lista continua renderizando a classificação', () => {
  const extracaoLocal = {
    reviewed: true,
    items: [{ parametro: 'creatinina', valor: 2.1, unidade: 'mg/dL', ref_min: 0.5, ref_max: 1.5, observation: OBSERVACAO_ACIMA }],
  }
  const html = renderizar(LabEvolutionTable, { laudos: [laudoSintetico(LAUDO_ID, extracaoLocal)], especie: 'canino' })
  assert.ok(html.includes('Creatinina'), html)
  assert.ok(html.includes('30/09/2025'), html)
  assert.ok(html.includes('Acima da referência'), html)
})
