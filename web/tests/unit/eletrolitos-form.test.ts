// HOMOL-001 AC16 (CLIN-009 para a Reposição Eletrolítica): leitor dos formulários.
// Vírgula ou ponto como decimal; malformado recusado; os limites que o navegador já impõe
// hoje (min/max do HTML atual) preservados, inclusivos, em cada borda (golden ELE-G-I04).
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

import {
  ELETROLITOS_FORM_MESSAGES as MSG,
  ELETROLITOS_LIMITES_ENTRADA as LIMITES,
  parseBicarbonatoForm,
  parseCalcioForm,
  parsePotassioForm,
  readLimitedField,
  type CampoComLimite,
} from '../../src/lib/forms/eletrolitos-form.ts'

const K_OK = { kSerum: '2,5', weight: '10', fluidRate: '50', bagSize: '250', kclConc: '2.56' }

test('os limites são exatamente os min/max do HTML do componente antigo (legado)', () => {
  const html = readFileSync(resolve(import.meta.dirname, '../../src/components/ferramentas/ReposicaoEletroliticaLegado.tsx'), 'utf8')
  const atributos = (id: string) =>
    [...html.matchAll(new RegExp(`<input id="${id}"[^>]*min="([\\d.]+)" max="([\\d.]+)"`, 'g'))].map((m) => [Number(m[1]), Number(m[2])])
  const esperado: Record<CampoComLimite, number[]> = {
    kSerum: [0.5, 8], weight: [0.5, 200], fluidRate: [1, 500], hco3m: [1, 40], target: [8, 24], dose: [0.1, 3],
  }
  for (const [campo, [min, max]] of Object.entries(esperado) as [CampoComLimite, number[]][]) {
    assert.deepEqual(LIMITES[campo], { min, max }, campo)
    const noHtml = atributos(campo)
    assert.ok(noHtml.length > 0, `${campo} sem input no HTML`)
    for (const par of noHtml) assert.deepEqual(par, [min, max], `${campo} no HTML`)
  }
})

test('vírgula e ponto valem o mesmo; "4,5" não vira 45', () => {
  for (const [raw, value] of [['4,5', 4.5], ['4.5', 4.5], ['1,5', 1.5], ['0,5', 0.5]] as const) {
    assert.deepEqual(readLimitedField(raw, 'weight'), { value }, raw)
  }
  assert.deepEqual(parsePotassioForm({ ...K_OK, kSerum: '4,5' }).values?.k, 4.5)
  assert.deepEqual(parseBicarbonatoForm({ hco3m: '4,5', weight: '1,5', target: '' }).values?.hco3m, 4.5)
  assert.deepEqual(parseCalcioForm({ product: 'gluconato', weight: '4,5', dose: '1,5' }).values, { product: 'gluconato', w: 4.5, dose: 1.5 })
})

test('malformado e vazio viram erro no campo, em todos os campos numéricos', () => {
  for (const campo of Object.keys(LIMITES) as CampoComLimite[]) {
    for (const raw of ['1e', '--5', '1,2,3', '-1', 'abc']) {
      assert.deepEqual(readLimitedField(raw, campo), { error: MSG.malformed }, `${campo} "${raw}"`)
    }
    for (const raw of ['', '  ', null, undefined]) {
      assert.deepEqual(readLimitedField(raw, campo), { error: MSG.required }, `${campo} vazio`)
    }
  }
})

test('cada limite atual vale em min e max e recusa logo abaixo e logo acima (I04)', () => {
  for (const [campo, { min, max }] of Object.entries(LIMITES) as [CampoComLimite, { min: number; max: number }][]) {
    const txt = (n: number) => String(n).replace('.', ',')
    assert.deepEqual(readLimitedField(txt(min), campo), { value: min }, `${campo} = min`)
    assert.deepEqual(readLimitedField(txt(max), campo), { value: max }, `${campo} = max`)
    const abaixo = Math.round((min - 0.01) * 100) / 100
    const acima = Math.round((max + 0.01) * 100) / 100
    for (const fora of [abaixo, acima]) {
      assert.deepEqual(readLimitedField(txt(fora), campo), { error: MSG.outOfRange(min, max) }, `${campo} ${fora}`)
    }
  }
  assert.equal(MSG.outOfRange(0.5, 200), 'Valor fora do limite aceito (0,5 a 200)')
  assert.equal(parsePotassioForm({ ...K_OK, weight: '201' }).errors.weight, MSG.outOfRange(0.5, 200))
})

test('potássio: valores no formato do motor atual; frasco e KCl só da lista do <select>', () => {
  assert.deepEqual(parsePotassioForm(K_OK), { errors: {}, values: { k: 2.5, w: 10, fluidRate: 50, bagSize: 250, kclConc: 2.56 } })
  for (const bagSize of ['100', '250', '500', '1000']) assert.equal(parsePotassioForm({ ...K_OK, bagSize }).values?.bagSize, Number(bagSize))
  assert.equal(parsePotassioForm({ ...K_OK, kclConc: '1,34' }).values?.kclConc, 1.34)
  for (const bagSize of ['300', '0', 'x']) assert.equal(parsePotassioForm({ ...K_OK, bagSize }).errors.bagSize, MSG.notAnOption, bagSize)
  assert.equal(parsePotassioForm({ ...K_OK, kclConc: '2' }).errors.kclConc, MSG.notAnOption)
  assert.equal(parsePotassioForm({ ...K_OK, kclConc: null }).errors.kclConc, MSG.required)
  const tudoErrado = parsePotassioForm({ kSerum: '', weight: '1e', fluidRate: '501', bagSize: '1', kclConc: '' })
  assert.equal(tudoErrado.values, null)
  assert.deepEqual(Object.keys(tudoErrado.errors).sort(), ['bagSize', 'fluidRate', 'kSerum', 'kclConc', 'weight'])
})

test('bicarbonato: alvo em branco chega como NaN (padrão do motor atual); digitado, vale 8 a 24', () => {
  const branco = parseBicarbonatoForm({ hco3m: '8', weight: '10', target: '' })
  assert.deepEqual(branco.errors, {})
  assert.ok(branco.values && Number.isNaN(branco.values.target))
  assert.ok(Number.isNaN(parseBicarbonatoForm({ hco3m: '8', weight: '10', target: null }).values?.target))
  assert.equal(parseBicarbonatoForm({ hco3m: '8', weight: '10', target: '20' }).values?.target, 20)
  assert.equal(parseBicarbonatoForm({ hco3m: '8', weight: '10', target: '0' }).errors.target, MSG.outOfRange(8, 24))
  assert.equal(parseBicarbonatoForm({ hco3m: '8', weight: '10', target: '1,2,3' }).errors.target, MSG.malformed)
  assert.equal(parseBicarbonatoForm({ hco3m: '41', weight: '10', target: '' }).values, null)
})

test('cálcio: produto segue como veio; peso e dose com os limites atuais', () => {
  assert.deepEqual(parseCalcioForm({ product: null, weight: '10', dose: '1' }).values, { product: null, w: 10, dose: 1 })
  assert.equal(parseCalcioForm({ product: 'cloreto', weight: '10', dose: '3,1' }).errors.dose, MSG.outOfRange(0.1, 3))
  assert.deepEqual(parseCalcioForm({ product: 'cloreto', weight: '', dose: '' }).errors, { weight: MSG.required, dose: MSG.required })
})
