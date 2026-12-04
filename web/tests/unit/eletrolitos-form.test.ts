// HOMOL-001 AC16 (CLIN-009 para a Reposição Eletrolítica): leitor dos formulários.
// Vírgula ou ponto como decimal; malformado recusado; só os limites que o navegador já impunha
// (K⁺ sérico, peso, vazão do fluido) preservados, inclusivos, em cada borda (golden ELE-G-I04);
// K⁺ do fluido-base obrigatório com 0 válido (ELE-G-I05); base excess com sinal (ELE-G-I07); campos
// novos só positivos ou só da lista, sem limite inventado. Também as funções de exibição (01 §4, proposta a assinar).
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

import {
  ELETROLITOS_FORM_MESSAGES as MSG,
  ELETROLITOS_LIMITES_ENTRADA as LIMITES,
  exibirBicarbonato,
  exibirPotassio,
  exibirVolumeCalcio,
  formatArredondado,
  formatFixo,
  parseBicarbonatoForm,
  parseCalcioForm,
  parseFosforoForm,
  parsePotassioForm,
  readBaseExcessField,
  readLimitedField,
  readNonNegativeField,
  readPositiveField,
  type CampoComLimite,
} from '../../src/lib/forms/eletrolitos-form.ts'
import { calcularBicarbonato } from '../../src/lib/reposicao-eletrolitica-calculator.ts'
import { GOLDEN_ENTRADAS_INVALIDAS } from './support/homologacao/eletrolitos.golden.ts'

const K_OK = { kSerum: '2,5', weight: '10', fluidRate: '50', bagSize: '250', kclConc: '2.56', kFluidoBase: '0', fosfatoK: 'nao' }
const CA_OK = { especie: 'cao', apresentacao: 'gluconato_10', caIonizado: '1', weight: '10', dose: '1' }
const MALFORMADOS = ['1e', '--5', '1,2,3', '-1', '−1', 'abc', '1.234,5']
const VAZIOS = ['', '  ', null, undefined]

test('os limites preservados são só K⁺ sérico, peso e vazão, iguais aos min/max do HTML antigo (legado)', () => {
  const html = readFileSync(resolve(import.meta.dirname, '../../src/components/ferramentas/ReposicaoEletroliticaLegado.tsx'), 'utf8')
  const atributos = (id: string) =>
    [...html.matchAll(new RegExp(`<input id="${id}"[^>]*min="([\\d.]+)" max="([\\d.]+)"`, 'g'))].map((m) => [Number(m[1]), Number(m[2])])
  const esperado: Record<CampoComLimite, number[]> = { kSerum: [0.5, 8], weight: [0.5, 200], fluidRate: [1, 500] }
  assert.deepEqual(Object.keys(LIMITES).sort(), Object.keys(esperado).sort())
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
    assert.deepEqual(readPositiveField(raw), { value }, raw)
    assert.deepEqual(readNonNegativeField(raw), { value }, raw)
  }
  assert.equal(parsePotassioForm({ ...K_OK, kSerum: '4,5' }).values?.k, 4.5)
  assert.equal(parsePotassioForm({ ...K_OK, kFluidoBase: '4,5' }).values?.kFluidoBaseMeqL, 4.5)
  assert.deepEqual(parseBicarbonatoForm({ baseExcess: '−4,5', weight: '1,5' }).values, { baseExcessMeqL: -4.5, pesoKg: 1.5 })
  assert.deepEqual(parseCalcioForm({ ...CA_OK, caIonizado: '1,5', weight: '4,5', dose: '0,5' }).values,
    { especie: 'cao', apresentacao: 'gluconato_10', caIonizado: 1.5, pesoKg: 4.5, doseMlKg: 0.5 })
  assert.deepEqual(parseFosforoForm({ fosforoSerico: '1,4', weight: '4.5' }).values, { fosforoSericoMgDl: 1.4, pesoKg: 4.5 })
})

test('malformado e vazio viram erro no campo, em todos os leitores numéricos', () => {
  const leitores: [string, (raw: string | null | undefined) => unknown][] = [
    ...(Object.keys(LIMITES) as CampoComLimite[]).map((campo) => [campo, (raw: string | null | undefined) => readLimitedField(raw, campo)] as [string, (raw: string | null | undefined) => unknown]),
    ['positivo', readPositiveField],
    ['fluido-base', readNonNegativeField],
  ]
  for (const [nome, ler] of leitores) {
    for (const raw of MALFORMADOS) assert.deepEqual(ler(raw), { error: MSG.malformed }, `${nome} "${raw}"`)
    for (const raw of VAZIOS) assert.deepEqual(ler(raw), { error: MSG.required }, `${nome} vazio`)
  }
})

test('zero: recusado nos campos só positivos e nos limitados; aceito só no K⁺ do fluido-base (I05)', () => {
  for (const raw of ['0', '0,0']) {
    assert.deepEqual(readPositiveField(raw), { error: MSG.malformed }, raw)
    assert.deepEqual(readNonNegativeField(raw), { value: 0 }, raw)
  }
  assert.deepEqual(readLimitedField('0', 'weight'), { error: MSG.outOfRange(0.5, 200) })
  // Sem limite superior inventado nos campos novos.
  assert.deepEqual(readPositiveField('9999'), { value: 9999 })
  assert.deepEqual(readNonNegativeField('9999'), { value: 9999 })
})

test('I05: K⁺ do fluido-base "0", "0,0", "4,5", "", "−1", "1e" como a story descreve', () => {
  const caso = GOLDEN_ENTRADAS_INVALIDAS.find((c) => c.id === 'ELE-G-I05')
  assert.ok(caso)
  const ler = (kFluidoBase: string) => parsePotassioForm({ ...K_OK, kFluidoBase })
  assert.equal(ler('0').values?.kFluidoBaseMeqL, 0)
  assert.equal(ler('0,0').values?.kFluidoBaseMeqL, 0)
  assert.equal(ler('4,5').values?.kFluidoBaseMeqL, 4.5)
  assert.equal(ler('').errors.kFluidoBase, MSG.required)
  for (const raw of caso.valoresInvalidos.filter((v) => v !== '')) {
    assert.equal(ler(raw).errors.kFluidoBase, MSG.malformed, raw)
    assert.equal(ler(raw).values, null, raw)
  }
})

test('I04: cada limite preservado vale em min e max e recusa logo abaixo e logo acima', () => {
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
  // Os exemplos do golden I04: K⁺ 0,49 e 8,01; peso 201; fluido 0 e 501.
  assert.equal(parsePotassioForm({ ...K_OK, kSerum: '0,49' }).errors.kSerum, MSG.outOfRange(0.5, 8))
  assert.equal(parsePotassioForm({ ...K_OK, kSerum: '8,01' }).errors.kSerum, MSG.outOfRange(0.5, 8))
  assert.equal(parsePotassioForm({ ...K_OK, weight: '201' }).errors.weight, MSG.outOfRange(0.5, 200))
  assert.equal(parsePotassioForm({ ...K_OK, fluidRate: '0' }).errors.fluidRate, MSG.outOfRange(1, 500))
  assert.equal(parsePotassioForm({ ...K_OK, fluidRate: '501' }).errors.fluidRate, MSG.outOfRange(1, 500))
  // O peso tem o mesmo limite em todos os módulos.
  assert.equal(parseBicarbonatoForm({ baseExcess: '-5', weight: '201' }).errors.weight, MSG.outOfRange(0.5, 200))
  assert.equal(parseCalcioForm({ ...CA_OK, weight: '0,4' }).errors.weight, MSG.outOfRange(0.5, 200))
  assert.equal(parseFosforoForm({ fosforoSerico: '1', weight: '201' }).errors.weight, MSG.outOfRange(0.5, 200))
})

test('potássio: valores no formato do motor novo; frasco e KCl só da lista', () => {
  assert.deepEqual(parsePotassioForm(K_OK), { errors: {}, values: { k: 2.5, w: 10, fluidRate: 50, bagSize: 250, kclConc: 2.56, kFluidoBaseMeqL: 0, fosfatoK: 'nao', fosfatoTaxaMmolH: null } })
  for (const bagSize of ['100', '250', '500', '1000']) assert.equal(parsePotassioForm({ ...K_OK, bagSize }).values?.bagSize, Number(bagSize))
  assert.equal(parsePotassioForm({ ...K_OK, kclConc: '1,34' }).values?.kclConc, 1.34)
  for (const bagSize of ['300', '0', 'x']) assert.equal(parsePotassioForm({ ...K_OK, bagSize }).errors.bagSize, MSG.notAnOption, bagSize)
  assert.equal(parsePotassioForm({ ...K_OK, kclConc: '2' }).errors.kclConc, MSG.notAnOption)
  // I06 (resposta 11): seletor sem escolha → "Escolha uma das opções da lista".
  for (const vazio of [null, '']) {
    assert.equal(parsePotassioForm({ ...K_OK, kclConc: vazio }).errors.kclConc, MSG.notAnOption)
    assert.equal(parsePotassioForm({ ...K_OK, bagSize: vazio }).errors.bagSize, MSG.notAnOption)
  }
  const tudoErrado = parsePotassioForm({ kSerum: '', weight: '1e', fluidRate: '501', bagSize: '1', kclConc: '', kFluidoBase: '-1' })
  assert.equal(tudoErrado.values, null)
  // HOMOL-001.2 (AC24 a): a pergunta do fosfato também é obrigatória, sem padrão.
  assert.deepEqual(Object.keys(tudoErrado.errors).sort(), ['bagSize', 'fluidRate', 'fosfatoK', 'kFluidoBase', 'kSerum', 'kclConc', 'weight'])
})

test('I07: base excess com sinal ("−" U+2212 e "-" hífen); zero e positivo são lidos (o motor bloqueia); sem HCO₃⁻ medido nem alvo', () => {
  const caso = GOLDEN_ENTRADAS_INVALIDAS.find((c) => c.id === 'ELE-G-I07')
  assert.ok(caso && 'lidos' in caso)
  for (const [raw, valor] of caso.lidos) {
    const lido = parseBicarbonatoForm({ baseExcess: raw, weight: '10' })
    assert.deepEqual(lido.errors, {}, raw)
    assert.ok(Object.is(lido.values?.baseExcessMeqL, valor), `${raw} → ${lido.values?.baseExcessMeqL}`)
  }
  assert.deepEqual(readBaseExcessField('−10'), readBaseExcessField('-10'))
  assert.deepEqual(parseBicarbonatoForm({ baseExcess: '', weight: '' }).errors, { baseExcess: MSG.required, weight: MSG.required })
  for (const raw of caso.valoresInvalidos.filter((v) => v !== '')) {
    assert.equal(parseBicarbonatoForm({ baseExcess: raw, weight: '10' }).errors.baseExcess, MSG.malformed, raw)
  }
  // Outros malformados: espaço depois do sinal, dois sinais, sinal de mais, vírgula dupla.
  for (const raw of ['− 10', '-−10', '+10', '1,2,3', '−1,2,3', '10-', '−1e1']) {
    assert.equal(parseBicarbonatoForm({ baseExcess: raw, weight: '10' }).errors.baseExcess, MSG.malformed, raw)
  }
  // "10", "0", "0,0" e "−0" chegam ao motor, que bloqueia com o código próprio (resposta 6).
  for (const raw of ['10', '0', '0,0', '−0']) {
    const lido = parseBicarbonatoForm({ baseExcess: raw, weight: '10' })
    const r = calcularBicarbonato(lido.values!, 'pilot')
    assert.equal(r.status === 'blocked' && r.reasonCode, 'ELE_HC_BE_NAO_NEGATIVO', raw)
  }
  for (const raw of ['−10', '-10']) assert.equal(calcularBicarbonato(parseBicarbonatoForm({ baseExcess: raw, weight: '10' }).values!, 'pilot').status, 'ok', raw)
})

test('cálcio: espécie e apresentação só da lista (texto exato); ionizado e dose só positivos, sem faixa no leitor', () => {
  assert.deepEqual(parseCalcioForm(CA_OK).values, { especie: 'cao', apresentacao: 'gluconato_10', caIonizado: 1, pesoKg: 10, doseMlKg: 1 })
  assert.equal(parseCalcioForm({ ...CA_OK, especie: 'gato', apresentacao: 'cloreto_10' }).values?.apresentacao, 'cloreto_10')
  // A faixa da dose é regra do motor: o leitor aceita 3,1 e 0,01 (antes eram limites do HTML).
  assert.equal(parseCalcioForm({ ...CA_OK, dose: '3,1' }).values?.doseMlKg, 3.1)
  assert.equal(parseCalcioForm({ ...CA_OK, dose: '0,01' }).values?.doseMlKg, 0.01)
  for (const especie of ['Cao', 'cavalo', ' cao']) assert.equal(parseCalcioForm({ ...CA_OK, especie }).errors.especie, MSG.notAnOption, especie)
  for (const apresentacao of ['gluconato', 'carbonato', 'cloreto_10 ']) {
    assert.equal(parseCalcioForm({ ...CA_OK, apresentacao }).errors.apresentacao, MSG.notAnOption, apresentacao)
  }
  assert.deepEqual(parseCalcioForm({ especie: null, apresentacao: '', caIonizado: '0', weight: '10', dose: '' }).errors, {
    especie: MSG.notAnOption, apresentacao: MSG.notAnOption, caIonizado: MSG.malformed, dose: MSG.required,
  })
})

test('fósforo: fósforo sérico só positivo; peso com o limite preservado', () => {
  assert.deepEqual(parseFosforoForm({ fosforoSerico: '1,4', weight: '10' }), { errors: {}, values: { fosforoSericoMgDl: 1.4, pesoKg: 10 } })
  assert.equal(parseFosforoForm({ fosforoSerico: '0', weight: '10' }).errors.fosforoSerico, MSG.malformed)
  assert.equal(parseFosforoForm({ fosforoSerico: '', weight: '10' }).errors.fosforoSerico, MSG.required)
})

test('exibição (01 §4, proposta): casas fixas no potássio; Math.round sem zeros no bicarbonato; volume do cálcio truncado em 2 casas', () => {
  assert.equal(formatFixo(20, 1), '20,0')
  assert.equal(formatFixo(7.8125, 2), '7,81')
  assert.equal(formatFixo(0.5, 3), '0,500')
  assert.equal(formatArredondado(15, 1), '15')
  assert.equal(formatArredondado(33.75, 1), '33,8')
  assert.equal(formatArredondado(0.084, 2), '0,08')
  assert.deepEqual(exibirPotassio({ kclMeqNoFrasco: 2.8, kclMlAdicionar: 1.09375, concTotalMeqL: 28, doseMeqH: 1.4, doseMeqKgH: 0.14 }),
    { kclMeqNoFrasco: '2,8', kclMlAdicionar: '1,09', concTotalMeqL: '28,00', doseMeqH: '1,400', doseMeqKgH: '0,140' })
  assert.deepEqual(exibirBicarbonato({ resultadoFormulaMeq: 0.30000000000000004, dose25Meq: 0.07500000000000001, dose50Meq: 0.15000000000000002 }), { totalMeq: '0,3', dose25Meq: '0,1', dose50Meq: '0,2' })
  // Volume do cálcio (resposta 3): 2 casas fixas, truncadas, em decimal exato (C18–C27).
  for (const [doseMlKg, pesoKg, esperado] of [[0.064, 4, '0,25'], [0.07, 3.5, '0,24'], [0.75, 3.3, '2,47'], [0.05, 0.5, '0,02'], [0.1, 0.7, '0,07'],
    [0.05, 1.4, '0,07'], [1.15, 2, '2,30'], [1.5, 0.6, '0,90'], [0.07, 0.7, '0,04'], [0.5, 10, '5,00'], [1.5, 200, '300,00']] as const) {
    assert.equal(exibirVolumeCalcio({ doseMlKg, pesoKg }), esperado, `${doseMlKg} × ${pesoKg}`)
  }
})
