// ITER-005 AC21 (caracterização da unificação), AC11, AC20: o resultado exibido pela tela
// unificada de IRIS (`IRISStagingModel`, rota /ferramentas/estadiamento-iris) vem de
// `calcularTFG` (src/lib/tfg-calculator.ts) sem transformação: mesmo estágio, mesmos textos.
// Os casos cobrem os estágios 1 a 4 de cão e gato, a escalada por SDMA e todos os
// subestágios de proteinúria e de pressão arterial. Valores esperados = motor de hoje
// (97a052b); nenhum valor clínico novo.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

import {
  IRIS_ERROR_MESSAGES,
  IRIS_OPTIONAL_INVALID_MESSAGE,
  IRIS_RESULT_NOTICE,
  buildIrisStagingView,
  hypertensionKey,
  parseIrisForm,
  proteinuriaKey,
  stagingBasis,
} from '../../src/lib/iris-staging.ts'
import {
  calcularTFG,
  getHypertensionSubstage,
  getProteinuriaSubstage,
  getStageByCreatinine,
  getStageBySdma,
  type Species,
  type TFGInput,
} from '../../src/lib/tfg-calculator.ts'

const webRoot = resolve(import.meta.dirname, '../..')

const STAGE_NAMES = {
  1: 'Estágio 1 — DRC Precoce',
  2: 'Estágio 2 — DRC Leve',
  3: 'Estágio 3 — DRC Moderada',
  4: 'Estágio 4 — DRC Grave (Uremia)',
} as const

type Case = {
  raw: { species: Species; creatinina: string; sdma?: string; upc?: string; pressao?: string }
  /** LAB-FIX-003 AC14: leitura esperada do formulário, escrita à mão (não recalculada). */
  input: TFGInput
  stage: 1 | 2 | 3 | 4
  basis: 'creatinina' | 'sdma' | 'ambos'
  creatininaRef: string
  sdmaRef: string
  prot: 'NP' | 'BP' | 'P' | null
  bp: 'NT' | 'PH' | 'H' | 'SH' | null
}

const CASES: Case[] = [
  // Cão: estágios por creatinina e limites (estágio 1 < 1,4; ≤ 2,8; ≤ 5,0; > 5,0).
  { raw: { species: 'cao', creatinina: '1.0' },
    input: { species: 'cao', creatininaMgDl: 1, sdmaMcgDl: undefined, upcRatio: undefined, pressaoSistolicaMmhg: undefined },
    stage: 1, basis: 'creatinina', creatininaRef: '< 1,4 mg/dL', sdmaRef: 'Não informado', prot: null, bp: null },
  { raw: { species: 'cao', creatinina: '1.4' },
    input: { species: 'cao', creatininaMgDl: 1.4, sdmaMcgDl: undefined, upcRatio: undefined, pressaoSistolicaMmhg: undefined },
    stage: 2, basis: 'creatinina', creatininaRef: '1,4–2,8 mg/dL', sdmaRef: 'Não informado', prot: null, bp: null },
  { raw: { species: 'cao', creatinina: '2.8' },
    input: { species: 'cao', creatininaMgDl: 2.8, sdmaMcgDl: undefined, upcRatio: undefined, pressaoSistolicaMmhg: undefined },
    stage: 2, basis: 'creatinina', creatininaRef: '1,4–2,8 mg/dL', sdmaRef: 'Não informado', prot: null, bp: null },
  { raw: { species: 'cao', creatinina: '3.5', sdma: '40', upc: '0.1', pressao: '130' },
    input: { species: 'cao', creatininaMgDl: 3.5, sdmaMcgDl: 40, upcRatio: 0.1, pressaoSistolicaMmhg: 130 },
    stage: 3, basis: 'ambos', creatininaRef: '2,9–5,0 mg/dL', sdmaRef: '40 µg/dL', prot: 'NP', bp: 'NT' },
  { raw: { species: 'cao', creatinina: '5.0', upc: '0.5', pressao: '150' },
    input: { species: 'cao', creatininaMgDl: 5, sdmaMcgDl: undefined, upcRatio: 0.5, pressaoSistolicaMmhg: 150 },
    stage: 3, basis: 'creatinina', creatininaRef: '2,9–5,0 mg/dL', sdmaRef: 'Não informado', prot: 'BP', bp: 'PH' },
  { raw: { species: 'cao', creatinina: '6.2', sdma: '20', upc: '0.6', pressao: '170' },
    input: { species: 'cao', creatininaMgDl: 6.2, sdmaMcgDl: 20, upcRatio: 0.6, pressaoSistolicaMmhg: 170 },
    stage: 4, basis: 'creatinina', creatininaRef: '> 5,0 mg/dL', sdmaRef: '20 µg/dL', prot: 'P', bp: 'H' },
  // Cão: SDMA mais grave prevalece (estágio 1 por creatinina, 4 por SDMA).
  { raw: { species: 'cao', creatinina: '1.2', sdma: '60', pressao: '185' },
    input: { species: 'cao', creatininaMgDl: 1.2, sdmaMcgDl: 60, upcRatio: undefined, pressaoSistolicaMmhg: 185 },
    stage: 4, basis: 'sdma', creatininaRef: '> 5,0 mg/dL', sdmaRef: '60 µg/dL', prot: null, bp: 'SH' },
  // Gato: limite do estágio 1 em 1,6; SDMA com faixas próprias; UPC limítrofe até 0,4.
  { raw: { species: 'gato', creatinina: '1.5' },
    input: { species: 'gato', creatininaMgDl: 1.5, sdmaMcgDl: undefined, upcRatio: undefined, pressaoSistolicaMmhg: undefined },
    stage: 1, basis: 'creatinina', creatininaRef: '< 1,6 mg/dL', sdmaRef: 'Não informado', prot: null, bp: null },
  { raw: { species: 'gato', creatinina: '1.6', sdma: '20' },
    input: { species: 'gato', creatininaMgDl: 1.6, sdmaMcgDl: 20, upcRatio: undefined, pressaoSistolicaMmhg: undefined },
    stage: 2, basis: 'ambos', creatininaRef: '1,6–2,8 mg/dL', sdmaRef: '20 µg/dL', prot: null, bp: null },
  { raw: { species: 'gato', creatinina: '2.4', sdma: '25', upc: '0.7', pressao: '165' },
    input: { species: 'gato', creatininaMgDl: 2.4, sdmaMcgDl: 25, upcRatio: 0.7, pressaoSistolicaMmhg: 165 },
    stage: 2, basis: 'ambos', creatininaRef: '1,6–2,8 mg/dL', sdmaRef: '25 µg/dL', prot: 'P', bp: 'H' },
  { raw: { species: 'gato', creatinina: '2.4', sdma: '30', upc: '0.4' },
    input: { species: 'gato', creatininaMgDl: 2.4, sdmaMcgDl: 30, upcRatio: 0.4, pressaoSistolicaMmhg: undefined },
    stage: 3, basis: 'sdma', creatininaRef: '2,9–5,0 mg/dL', sdmaRef: '30 µg/dL', prot: 'BP', bp: null },
  { raw: { species: 'gato', creatinina: '3.5', sdma: '30', upc: '0.7', pressao: '165' },
    input: { species: 'gato', creatininaMgDl: 3.5, sdmaMcgDl: 30, upcRatio: 0.7, pressaoSistolicaMmhg: 165 },
    stage: 3, basis: 'ambos', creatininaRef: '2,9–5,0 mg/dL', sdmaRef: '30 µg/dL', prot: 'P', bp: 'H' },
  { raw: { species: 'gato', creatinina: '5.5', sdma: '10', upc: '0.19', pressao: '139' },
    input: { species: 'gato', creatininaMgDl: 5.5, sdmaMcgDl: 10, upcRatio: 0.19, pressaoSistolicaMmhg: 139 },
    stage: 4, basis: 'creatinina', creatininaRef: '> 5,0 mg/dL', sdmaRef: '10 µg/dL', prot: 'NP', bp: 'NT' },
  { raw: { species: 'gato', creatinina: '1.0', sdma: '40', pressao: '180' },
    input: { species: 'gato', creatininaMgDl: 1, sdmaMcgDl: 40, upcRatio: undefined, pressaoSistolicaMmhg: 180 },
    stage: 4, basis: 'sdma', creatininaRef: '> 5,0 mg/dL', sdmaRef: '40 µg/dL', prot: null, bp: 'SH' },
]

function rawForm(c: Case) {
  return {
    species: c.raw.species,
    creatinina: c.raw.creatinina,
    sdma: c.raw.sdma ?? '',
    upc: c.raw.upc ?? '',
    pressao: c.raw.pressao ?? '',
  }
}

test('AC21: a tela unificada exibe calcularTFG sem transformação (cão e gato, estágios 1 a 4, subestágios)', () => {
  const stagesSeen = new Set<string>()
  const protSeen = new Set<string | null>()
  const bpSeen = new Set<string | null>()
  for (const c of CASES) {
    const label = JSON.stringify(c.raw)
    const parsed = parseIrisForm(rawForm(c))
    assert.deepEqual(parsed.errors, {}, label)
    assert.ok(parsed.input, label)
    // LAB-FIX-003 AC14: esperado literal do caso, não a fórmula do código.
    assert.deepEqual(parsed.input, c.input, label)

    const view = buildIrisStagingView(parsed.input)
    // Mesmo objeto que o motor devolve para a mesma entrada: nada recalculado na tela.
    assert.deepEqual(view.result, calcularTFG(c.input), label)
    assert.equal(view.result.stage, c.stage, label)
    assert.equal(view.result.stageName, STAGE_NAMES[c.stage], label)
    assert.equal(view.result.creatininaRef, c.creatininaRef, label)
    assert.equal(view.result.sdmaRef, c.sdmaRef, label)
    assert.equal(view.result.monitoringInterval, 'Defina o intervalo de monitoramento com o veterinário responsável.', label)
    assert.equal(view.basis, c.basis, label)
    assert.equal(view.prot, c.prot, label)
    assert.equal(view.bp, c.bp, label)
    assert.equal(view.liveText, `${STAGE_NAMES[c.stage]}, via ${c.basis}. ${IRIS_RESULT_NOTICE}`, label)

    stagesSeen.add(`${c.raw.species}-${c.stage}`)
    protSeen.add(c.prot)
    bpSeen.add(c.bp)
  }
  // Cobertura do conjunto: 4 estágios × 2 espécies e todos os subestágios (inclusive não avaliado).
  assert.equal(stagesSeen.size, 8)
  assert.deepEqual([...protSeen].sort(), ['BP', 'NP', 'P', null].sort())
  assert.deepEqual([...bpSeen].sort(), ['H', 'NT', 'PH', 'SH', null].sort())
})

test('AC21: o estágio exibido é o mesmo que o modelo ao vivo mostrava (maior entre creatinina e SDMA)', () => {
  for (const c of CASES) {
    const input = c.input
    const creat = getStageByCreatinine(input.creatininaMgDl, input.species)
    const sdma = input.sdmaMcgDl !== undefined ? getStageBySdma(input.sdmaMcgDl, input.species) : null
    const modelStage = sdma ? Math.max(creat, sdma) : creat
    assert.equal(buildIrisStagingView(input).result.stage, modelStage, JSON.stringify(c.raw))
  }
})

test('AC21: chaves dos selos de subestágio seguem o subestágio do motor', () => {
  assert.equal(proteinuriaKey('nao-proteinurico'), 'NP')
  assert.equal(proteinuriaKey('borderline'), 'BP')
  assert.equal(proteinuriaKey('proteinurico'), 'P')
  assert.equal(proteinuriaKey('nao-avaliado'), null)
  assert.equal(hypertensionKey('normotenso'), 'NT')
  assert.equal(hypertensionKey('pre-hipertensivo'), 'PH')
  assert.equal(hypertensionKey('hipertensivo'), 'H')
  assert.equal(hypertensionKey('gravemente-hipertensivo'), 'SH')
  assert.equal(hypertensionKey('nao-avaliado'), null)
  // Coerência com as funções do motor em pontos de corte.
  assert.equal(proteinuriaKey(getProteinuriaSubstage(0.5, 'cao')), 'BP')
  assert.equal(proteinuriaKey(getProteinuriaSubstage(0.5, 'gato')), 'P')
  assert.equal(hypertensionKey(getHypertensionSubstage(160)), 'H')
})

test('AC21/AC8: validação igual à do antigo TFGCalculator (mesmas mensagens)', () => {
  assert.deepEqual(IRIS_ERROR_MESSAGES, {
    species: 'Selecione a espécie',
    creatinina: 'Creatinina inválida (0–30 mg/dL)',
  })
  const empty = { species: null, creatinina: null, sdma: null, upc: null, pressao: null }
  assert.deepEqual(parseIrisForm(empty), {
    input: null,
    errors: { species: 'Selecione a espécie', creatinina: 'Creatinina inválida (0–30 mg/dL)' },
  })
  assert.deepEqual(parseIrisForm({ ...empty, species: 'cao', creatinina: '0' }).errors, {
    creatinina: 'Creatinina inválida (0–30 mg/dL)',
  })
  assert.deepEqual(parseIrisForm({ ...empty, species: 'gato', creatinina: '30.1' }).errors, {
    creatinina: 'Creatinina inválida (0–30 mg/dL)',
  })
  assert.deepEqual(parseIrisForm({ ...empty, species: 'cavalo', creatinina: '2' }), {
    input: null,
    errors: { species: 'Selecione a espécie' },
  })
  // Limite superior aceito (30) e opcionais em branco viram "não informado".
  const edge = parseIrisForm({ species: 'cao', creatinina: '30', sdma: '', upc: null, pressao: '  ' })
  assert.deepEqual(edge, {
    input: { species: 'cao', creatininaMgDl: 30, sdmaMcgDl: undefined, upcRatio: undefined, pressaoSistolicaMmhg: undefined },
    errors: {},
  })
})

// Decisão clínica do dono (2026-12-02; fecha CLIN-005 e CLIN-006 do QA gate): nos campos
// opcionais, zero digitado é resultado inválido; só o campo em branco conta como "não avaliado".
test('decisão do dono: opcional em branco é não avaliado; zero, negativo ou não numérico é inválido', () => {
  const base = { species: 'gato', creatinina: '2', sdma: null, upc: null, pressao: null }
  assert.equal(IRIS_OPTIONAL_INVALID_MESSAGE, 'Resultado não é válido')

  for (const blank of [null, '', '   ']) {
    const parsed = parseIrisForm({ ...base, sdma: blank, upc: blank, pressao: blank })
    assert.deepEqual(parsed.errors, {})
    assert.equal(parsed.input?.sdmaMcgDl, undefined)
    assert.equal(parsed.input?.upcRatio, undefined)
    assert.equal(parsed.input?.pressaoSistolicaMmhg, undefined)
    assert.ok(parsed.input)
    const view = buildIrisStagingView(parsed.input)
    assert.equal(view.result.proteinuriaSubstage, 'nao-avaliado')
    assert.equal(view.result.hypertensionSubstage, 'nao-avaliado')
  }

  for (const field of ['sdma', 'upc', 'pressao'] as const) {
    for (const invalid of ['0', '0.0', '0,0', '-1', '-0.2', 'abc']) {
      const parsed = parseIrisForm({ ...base, [field]: invalid })
      assert.equal(parsed.input, null, `${field}=${invalid} não pode gerar resultado`)
      assert.deepEqual(parsed.errors, { [field]: 'Resultado não é válido' }, `${field}=${invalid}`)
    }
  }

  // Vários inválidos de uma vez: um erro por campo, na ordem do formulário.
  assert.deepEqual(parseIrisForm({ ...base, creatinina: '0', sdma: '0', upc: '0', pressao: '0' }).errors, {
    creatinina: 'Creatinina inválida (0–30 mg/dL)',
    sdma: 'Resultado não é válido',
    upc: 'Resultado não é válido',
    pressao: 'Resultado não é válido',
  })

  // Valores positivos seguem intactos para o motor.
  const ok = parseIrisForm({ ...base, sdma: '18', upc: '0.1', pressao: '140' })
  assert.deepEqual(ok.input, { species: 'gato', creatininaMgDl: 2, sdmaMcgDl: 18, upcRatio: 0.1, pressaoSistolicaMmhg: 140 })
})

// CLIN-007 (QA gate): com `type="number"`, "1,5" na creatinina virava 15 (Estágio 4) e "0,5"
// no UPC virava 5 (Proteinúrico). A leitura passa a aceitar vírgula ou ponto como decimal.
test('CLIN-007: vírgula decimal dá o mesmo resultado que ponto, em todos os campos', () => {
  const comma = parseIrisForm({ species: 'cao', creatinina: '1,5', sdma: '18,5', upc: '0,5', pressao: '150,0' })
  const dot = parseIrisForm({ species: 'cao', creatinina: '1.5', sdma: '18.5', upc: '0.5', pressao: '150.0' })
  assert.deepEqual(comma, dot)
  assert.deepEqual(comma.input, {
    species: 'cao', creatininaMgDl: 1.5, sdmaMcgDl: 18.5, upcRatio: 0.5, pressaoSistolicaMmhg: 150,
  })
  assert.ok(comma.input)
  const view = buildIrisStagingView(comma.input)
  assert.deepEqual(view.result, calcularTFG({
    species: 'cao', creatininaMgDl: 1.5, sdmaMcgDl: 18.5, upcRatio: 0.5, pressaoSistolicaMmhg: 150,
  }))
  assert.notEqual(view.result.stage, 4, 'creatinina 1,5 não pode cair no Estágio 4')

  const baixo = parseIrisForm({ species: 'gato', creatinina: '1,2', sdma: null, upc: '0,05', pressao: null })
  assert.equal(baixo.input?.upcRatio, 0.05)
  assert.ok(baixo.input)
  assert.equal(buildIrisStagingView(baixo.input).result.proteinuriaSubstage, 'nao-proteinurico')
})

// CLIN-008 (QA gate): entrada malformada não pode virar "não avaliado" em silêncio.
test('CLIN-008: entrada malformada é erro no campo, nunca "não avaliado"', () => {
  const base = { species: 'gato', creatinina: '2', sdma: null, upc: null, pressao: null }
  for (const field of ['sdma', 'upc', 'pressao'] as const) {
    for (const bad of ['1e', '--5', '-', '1,5,2', '1.234,5', '5 mg']) {
      const parsed = parseIrisForm({ ...base, [field]: bad })
      assert.equal(parsed.input, null, `${field}=${bad}`)
      assert.deepEqual(parsed.errors, { [field]: 'Resultado não é válido' }, `${field}=${bad}`)
    }
  }
  for (const bad of ['1e', '--5', '1,5,2', '1.234,5', '', '-2']) {
    assert.deepEqual(parseIrisForm({ ...base, creatinina: bad }).errors, {
      creatinina: 'Creatinina inválida (0–30 mg/dL)',
    }, `creatinina=${bad}`)
  }
})

test('AC20: aviso do ramo A é o texto literal da página de IRIS (sem redação nova)', () => {
  const page = readFileSync(resolve(webRoot, 'src/app/ferramentas/estadiamento-iris/page.tsx'), 'utf8')
  assert.ok(page.includes(IRIS_RESULT_NOTICE))
  assert.equal(stagingBasis({ species: 'cao', creatininaMgDl: 2 }), 'creatinina')
})

test('AC21: o componente renderiza os campos do resultado do motor diretamente', () => {
  const source = readFileSync(resolve(webRoot, 'src/components/ferramentas/IRISStagingModel.tsx'), 'utf8')
  assert.match(source, /buildIrisStagingView\(/)
  assert.match(source, /parseIrisForm\(/)
  for (const field of ['stageName', 'stageDescription', 'creatininaRef', 'sdmaRef', 'monitoringInterval']) {
    assert.match(source, new RegExp(`[{:] ?result\\.${field}\\b(?!\\.|\\()`), `${field} exibido sem transformação`)
  }
  assert.match(source, /result\.recommendations\.map\(/)
  assert.match(source, /\{result\.stage\}/)
  // A tela não recalcula o estágio por conta própria.
  assert.doesNotMatch(source, /getStageByCreatinine|getStageBySdma|getProteinuriaSubstage|getHypertensionSubstage|Math\.max/)
})

// LAB-FIX-003 AC14 (TEST-005): limites da leitura do formulário em tabela literal; nada
// recalculado com a fórmula do código.
test('LAB-FIX-003 AC14b: tabela literal de limites da leitura do formulário', () => {
  const base = { species: 'cao', creatinina: '2', sdma: '', upc: '', pressao: '' }
  const creatinineCases: Array<[string, number | 'erro']> = [
    ['0', 'erro'],
    ['-2', 'erro'],
    ['30.1', 'erro'],
    ['30', 30],
  ]
  for (const [raw, expected] of creatinineCases) {
    const parsed = parseIrisForm({ ...base, creatinina: raw })
    if (expected === 'erro') {
      assert.equal(parsed.input, null, `creatinina=${raw}`)
      assert.deepEqual(parsed.errors, { creatinina: 'Creatinina inválida (0–30 mg/dL)' }, `creatinina=${raw}`)
    } else {
      assert.deepEqual(parsed.errors, {}, `creatinina=${raw}`)
      assert.equal(parsed.input?.creatininaMgDl, expected, `creatinina=${raw}`)
    }
  }

  for (const field of ['sdma', 'upc', 'pressao'] as const) {
    for (const raw of ['0', '-1', '-0.2']) {
      const parsed = parseIrisForm({ ...base, [field]: raw })
      assert.equal(parsed.input, null, `${field}=${raw}`)
      assert.deepEqual(parsed.errors, { [field]: 'Resultado não é válido' }, `${field}=${raw}`)
    }
  }

  // Em branco: não avaliado (undefined), sem erro.
  assert.deepEqual(parseIrisForm(base), {
    input: { species: 'cao', creatininaMgDl: 2, sdmaMcgDl: undefined, upcRatio: undefined, pressaoSistolicaMmhg: undefined },
    errors: {},
  })
})

test('LAB-FIX-003 AC14c: por que o guarda importa — o motor classificaria 0 como normal', () => {
  // Valores literais do motor (tfg-calculator.ts): com 0 o motor devolve "não proteinúrico"
  // e "normotenso", um falso normal. A tela não pode chegar a esses valores com 0 digitado.
  assert.equal(calcularTFG({ species: 'cao', creatininaMgDl: 2, upcRatio: 0 }).proteinuriaSubstage, 'nao-proteinurico')
  assert.equal(calcularTFG({ species: 'cao', creatininaMgDl: 2, pressaoSistolicaMmhg: 0 }).hypertensionSubstage, 'normotenso')
  assert.equal(parseIrisForm({ species: 'cao', creatinina: '2', sdma: '', upc: '0', pressao: '' }).input, null)
  assert.equal(parseIrisForm({ species: 'cao', creatinina: '2', sdma: '', upc: '', pressao: '0' }).input, null)
})
