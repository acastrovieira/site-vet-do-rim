// HOMOL-001.2 (`eletrolitos-1.2.2`), AC15 e AC16: golden CANDIDATOS (não assinados) dos
// complementos da Reposição Eletrolítica, regenerados pelo motor, pelo leitor e pela apresentação e
// comparados com igualdade exata com a fixture (`GOLDEN_CANDIDATOS_1_2`), cujos valores foram
// recalculados por um oráculo racional fora do repositório. Também: propriedades do AC15 e, a
// diluição em dois campos ligados (AC25, AC26; decisão do dono de 2026-12-04) e as ausências que
// dependem da pergunta 1 (fator 27,2 do cloreto; Plasma-Lyte 148).
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

import { decimalDoNumero, dividirTruncado, textoTruncado } from '../../src/lib/clinical/decimal-exato.ts'
import {
  TEXTOS_INTERFACE as T,
  apresentarBicarbonato,
  apresentarCalcio,
  apresentarFosforo,
  apresentarPotassio,
  type Apresentacao,
} from '../../src/lib/clinical/eletrolitos-apresentacao.ts'
import * as produtos from '../../src/lib/clinical/eletrolitos-produtos.ts'
import {
  CALCIO_ELEMENTAR_MG_POR_ML,
  FAIXAS_DE_DIGITACAO,
  FOSFATO_PRODUTOS,
  NAHCO3_8_4_MEQ_POR_ML,
  SOLUCOES_BASE,
  calcioElementarMg,
  fosfatoMl,
  isFosfatoProduto,
  nahco3Ml,
  solucaoBasePorId,
} from '../../src/lib/clinical/eletrolitos-produtos.ts'
import {
  DILUICAO_BICARBONATO,
  DILUICAO_FOSFATO,
  ELETROLITOS_FORM_MESSAGES as MSG,
  aplicarDiluicao,
  comandoDaDiluicao,
  criarLigacaoDiluicao,
  exibirCalcioElementar,
  exibirConversaoFosfato,
  exibirDiluicaoFosfato,
  exibirFosfatoProduto,
  exibirPotassio,
  exibirPotassioComFosfato,
  exibirVolumeCalcio,
  ligarDiluicao,
  parseBicarbonatoForm,
  parseCalcioForm,
  parseFosforoForm,
  parsePotassioForm,
  sincronizarDiluicao,
  volumeDoseBicarbonato,
  volumeDoseFosfato,
  volumeFinalExato,
  type ParseResult,
} from '../../src/lib/forms/eletrolitos-form.ts'
import {
  calcularBicarbonato,
  calcularCalcio,
  calcularFosforoIV,
  calcularPotassio,
  type EntradaPotassio,
} from '../../src/lib/reposicao-eletrolitica-calculator.ts'
import {
  GOLDEN_BICARBONATO,
  GOLDEN_CALCIO,
  GOLDEN_CANDIDATOS_1_2,
  GOLDEN_FOSFORO,
  GOLDEN_POTASSIO,
} from './support/homologacao/eletrolitos.golden.ts'
import { carregarTsx, renderizar } from './support/render/render.ts'

const PILOTO = 'pilot' as const
const COMPONENTE = readFileSync(resolve(import.meta.dirname, '../../src/components/ferramentas/ReposicaoEletroliticaCalculator.tsx'), 'utf8')
const componente = await carregarTsx('components/ferramentas/ReposicaoEletroliticaCalculator.tsx')
const HTML_CALCIO = renderizar(componente.FormularioCalcio)

// Rótulos de leitura (iguais aos da fixture).
const CALCULA = 'calcula sem confirmação'
const PEDE = 'pede confirmação'
const CONFIRMADO = 'calcula com confirmação'
const UMA_CASA = 'recusado: uma casa'
const COM_SINAL = 'recusado: com sinal'
const INFUSAO = 'texto de infusão do BSAVA'
const SEM_ECG = 'sem TXT-CA-07'
const SEM_INFUSAO = 'sem texto de infusão'
const TEXTO_ECG = 'Monitorização eletrocardiográfica'

const VMG = 'fosfato_potassio_vmg'
const K02: EntradaPotassio = { k: 2.3, w: 10, fluidRate: 50, bagSize: 250, kclConc: 2.56, kFluidoBaseMeqL: 0, fosfatoK: 'nao', fosfatoTaxaMmolH: null }
const K01: EntradaPotassio = { ...K02, k: 1.9 }
const K_TEXTO = { kSerum: '2,3', weight: '10', fluidRate: '50', bagSize: '250', kclConc: '2.56', fosfatoK: 'nao' }

function golden<L extends readonly { id: string }[]>(lista: L, id: string): L[number] {
  const caso = lista.find((c) => c.id === id)
  assert.ok(caso, id)
  return caso
}

/** Estado da leitura de um campo com faixa (AC8). */
function leitura<K extends string, V>(r: ParseResult<K, V>, campo: K): string {
  const fora = (r.foraDaFaixa ?? []).includes(campo)
  if (r.values) return fora ? CONFIRMADO : CALCULA
  if (fora) return PEDE
  const erro = r.errors[campo]
  if (erro === MSG.umaCasaDecimal) return UMA_CASA
  if (erro === MSG.resultadoComSinal) return COM_SINAL
  return `erro: ${erro}`
}

function iguais(...estados: string[]): string {
  assert.equal(new Set(estados).size, 1, estados.join(' ≠ '))
  return estados[0]
}

/** Bloqueio sem número: código e campos do motor, e "sem número" quando o resultado não traz valor. */
function bloqueio(r: { status: string } & Record<string, unknown>, comCampos = true): string[] {
  assert.equal(r.status, 'blocked')
  const campos = comCampos ? ((r.missingOrInvalidFields as string[] | undefined) ?? []) : []
  return [`\`${String(r.reasonCode)}\``, ...campos, ...(!('value' in r) ? ['sem número'] : [])]
}

function ok<T>(r: { status: string; value?: T }): T {
  assert.equal(r.status, 'ok', JSON.stringify(r))
  return r.value as T
}

function linhas(a: Apresentacao): { rotulo: string; valor: string }[] {
  assert.equal(a.status, 'ok')
  return a.status === 'ok' ? a.linhas : []
}

const temTexto = (a: Apresentacao, texto: string) => JSON.stringify(a).includes(texto)

function solucao(i: number): string[] {
  const s = SOLUCOES_BASE[i]
  const lida = parsePotassioForm({ ...K_TEXTO, kFluidoBase: s.textoDoCampo })
  const digitado = String(s.kMeqL).replace('.', ',')
  const digitada = parsePotassioForm({ ...K_TEXTO, kFluidoBase: digitado })
  assert.ok(lida.values && digitada.values)
  assert.deepEqual(calcularPotassio(lida.values, PILOTO), calcularPotassio(digitada.values, PILOTO))
  return [`campo ${s.textoDoCampo}`, `igual a digitar ${digitado}`]
}

function fosforoComProduto(fosforoSericoMgDl: number, pesoKg: number, volumeFinalMl?: number | null) {
  return calcularFosforoIV({ fosforoSericoMgDl, pesoKg, produto: VMG, ...(volumeFinalMl === undefined ? {} : { volumeFinalMl }) }, PILOTO)
}

function produtoExibido(r: ReturnType<typeof calcularFosforoIV>) {
  const v = ok(r)
  assert.ok(v.produto)
  return exibirFosfatoProduto(v.produto)
}

function potassioComFosfato(entrada: EntradaPotassio): string[] {
  const v = ok(calcularPotassio(entrada, PILOTO))
  assert.ok(v.fosfato)
  const e = exibirPotassioComFosfato({ kclMeqL: v.kclMeqL, kFluidoBaseMeqL: v.kFluidoBaseMeqL, fosfato: v.fosfato })
  return [`${e.kMeqH} mEq/h`, `${e.kTotalMeqKgH} mEq/kg/h`]
}

function calcio(especie: 'cao' | 'gato', apresentacao: 'gluconato_10' | 'cloreto_10', pesoKg: number, doseMlKg: number) {
  return calcularCalcio({ especie, apresentacao, caIonizado: 1, pesoKg, doseMlKg }, PILOTO)
}

function calcioMg(especie: 'cao' | 'gato', apresentacao: 'gluconato_10' | 'cloreto_10', pesoKg: number, doseMlKg: number): string[] {
  const v = ok(calcio(especie, apresentacao, pesoKg, doseMlKg))
  const saida = [`${exibirVolumeCalcio(v)} mL`]
  if (v.caElementarMg !== undefined) saida.push(`${exibirCalcioElementar(v)} mg de Ca elementar`)
  else if (!temTexto(apresentarCalcio(calcio(especie, apresentacao, pesoKg, doseMlKg)), 'elementar')) saida.push('sem mg')
  return saida
}

function infusao(especie: 'cao' | 'gato', apresentacao: 'gluconato_10' | 'cloreto_10', pesoKg: number, doseMlKg: number): string[] {
  const r = calcio(especie, apresentacao, pesoKg, doseMlKg)
  const a = apresentarCalcio(r)
  const saida = r.status === 'blocked' ? [`\`${r.reasonCode}\``] : []
  saida.push(temTexto(a, T['TXT-CA-12']) ? INFUSAO : SEM_INFUSAO)
  if (r.status === 'ok' && !temTexto(a, TEXTO_ECG)) saida.push(SEM_ECG)
  return saida
}

const bicarbonato = (baseExcessMeqL: number, pesoKg: number, extra: object = {}) => calcularBicarbonato({ baseExcessMeqL, pesoKg, ...extra }, PILOTO)

function diluida(baseExcessMeqL: number, pesoKg: number, extra: object, comRotulo: boolean): string[] {
  const l = linhas(apresentarBicarbonato(bicarbonato(baseExcessMeqL, pesoKg, extra)))
  const linha = l.find((x) => x.rotulo === T['TXT-UI-70'] || x.rotulo === T['TXT-UI-71'])
  assert.ok(linha)
  return comRotulo ? [linha.rotulo, linha.valor] : [linha.valor]
}

const GRUPO_P = { volumeFinal: 'volumeFinal', diluente: 'diluente' } as const
const GRUPO_HC25 = { volumeFinal: 'volumeFinal25', diluente: 'diluente25' } as const

/** Leitura completa do fósforo com o VMG (erro de leitura falha o teste). */
function lidoFosforo(raw: Parameters<typeof parseFosforoForm>[0]) {
  const r = parseFosforoForm({ produto: VMG, ...raw })
  assert.ok(r.values, JSON.stringify(r.errors))
  return r.values
}

function lidoBicarbonato(raw: Parameters<typeof parseBicarbonatoForm>[0]) {
  const r = parseBicarbonatoForm(raw)
  assert.ok(r.values, JSON.stringify(r.errors))
  return r.values
}

const be = (baseExcess: string, baseExcessConfirmado?: string) => parseBicarbonatoForm({ baseExcess, weight: '10', ...(baseExcessConfirmado ? { baseExcessConfirmado } : {}) })
const ica = (caIonizado: string) => parseCalcioForm({ especie: 'cao', apresentacao: 'gluconato_10', caIonizado, weight: '10', dose: '1' })
const fosforo = (fosforoSerico: string) => parseFosforoForm({ fosforoSerico, weight: '10' })

/** Um verificador por candidato: gera a saída pelo código e devolve o que a fixture espera. */
const VERIFICADORES: Record<string, () => string[]> = {
  'ELE-G-F01': () => solucao(0),
  'ELE-G-F02': () => solucao(1),
  'ELE-G-F03': () => solucao(2),
  'ELE-G-F04': () => solucao(3),
  'ELE-G-F05': () => solucao(4),
  'ELE-G-F06': () => (SOLUCOES_BASE.some((s) => /plasma|baxter|148/i.test(`${s.id} ${s.rotulo}`)) ? ['na lista'] : ['sem entrada na lista']),
  'ELE-G-F07': () => [leitura(parsePotassioForm({ ...K_TEXTO, kFluidoBase: '5' }), 'kFluidoBase')],
  // 1.2.2 (AC12; revogação 3): 5,1 calcula sem pedido; uma confirmação enviada (campo que a tela não
  // tem mais) não muda nada; nenhum texto de conferência do fluido-base.
  'ELE-G-F08': () => {
    const sem = parsePotassioForm({ ...K_TEXTO, kFluidoBase: '5,1' })
    const marcado = { kFluidoBaseConfirmado: 'sim' }
    const com = parsePotassioForm({ ...K_TEXTO, kFluidoBase: '5,1', ...marcado })
    assert.ok(sem.values && com.values)
    const mesmo = JSON.stringify(calcularPotassio(sem.values, PILOTO)) === JSON.stringify(calcularPotassio(com.values, PILOTO)) && JSON.stringify(sem) === JSON.stringify(com)
    const textos = JSON.stringify([sem, com])
    const semPedido = !/suplementada|Conferi o valor|Fora da faixa/.test(textos) && sem.foraDaFaixa === undefined && com.foraDaFaixa === undefined
    return [
      leitura(sem, 'kFluidoBase'),
      leitura(com, 'kFluidoBase'),
      ...(mesmo ? ['marcado e desmarcado dão o mesmo resultado'] : ['resultados diferentes']),
      ...(semPedido ? ['sem pedido de conferência e sem "suplementada"'] : ['com pedido de conferência']),
    ]
  },
  'ELE-G-F09': () => {
    const lido = parsePotassioForm({ ...K_TEXTO, kFluidoBase: '−0,1' })
    assert.equal(lido.errors.kFluidoBase, MSG.malformed)
    const r = calcularPotassio({ ...K02, kFluidoBaseMeqL: -0.1 }, PILOTO)
    return ['recusado no campo', bloqueio(r, false)[0]]
  },
  'ELE-G-PM01': () => {
    const c = exibirConversaoFosfato(decimalDoNumero(2.2), VMG)
    return [`${c.volumeMl} mL`, `${c.kMeq} mEq`]
  },
  'ELE-G-PM02': () => {
    const r = calcularFosforoIV({ fosforoSericoMgDl: 1.4, pesoKg: 10 }, PILOTO)
    const l = linhas(apresentarFosforo(r))
    const texto = JSON.stringify(l)
    return [l[1].valor, l[3].valor, ...(!/mL/.test(texto) ? ['sem mL'] : []), ...(!/K⁺/.test(texto) && ok(r).produto === undefined ? ['sem K⁺'] : [])]
  },
  'ELE-G-PM03': () => {
    const p = produtoExibido(fosforoComProduto(1.4, 10))
    return [`${p.volumeMl} mL`, `${p.taxaMlH} mL/h`, `${p.kMeq} mEq`, `${p.kMeqH} mEq/h`]
  },
  'ELE-G-PM04': () => {
    const p = produtoExibido(fosforoComProduto(1.0, 4.2))
    return [`${p.volumeMl} mL`, `${p.taxaMlH} mL/h`, `${p.kMeq} mEq`, `${p.kMeqH} mEq/h`]
  },
  'ELE-G-PM05': () => {
    const p = produtoExibido(fosforoComProduto(0.8, 25))
    return [`${p.volumeMl} mL`, `${p.taxaMlH} mL/h`, `${p.kMeq} mEq`, `${p.kMeqH} mEq/h`]
  },
  'ELE-G-PM06': () => {
    const vmg = FOSFATO_PRODUTOS[VMG]
    // 2,2 mmol ÷ 1,1 = 2 mL; com 2 mEq/mL no lugar daria 1,1 mL.
    assert.equal(exibirConversaoFosfato(decimalDoNumero(2.2), VMG).volumeMl, '2,00')
    return [`${String(vmg.fosfatoMmolPorMl).replace('.', ',')} mmol de fosfato/mL`, `${vmg.potassioMeqPorMl} mEq de K⁺/mL`, '"2 mEq/mL" nunca usado como mmol/mL']
  },
  'ELE-G-DL01': () => {
    const d = exibirDiluicaoFosfato(decimalDoNumero(5.5), decimalDoNumero(6), decimalDoNumero(20))
    return [`${d.concentracaoMmolMl} mmol/mL`, `${d.taxaMlH} mL/h`]
  },
  'ELE-G-DL02': () => {
    const p = produtoExibido(fosforoComProduto(1.0, 4.2, 20))
    assert.ok(p.diluicao)
    return [`${p.volumeMl} mL`, `${p.diluicao.concentracaoMmolMl} mmol/mL`, `${p.diluicao.taxaMlH} mL/h`]
  },
  'ELE-G-DL03': () => bloqueio(fosforoComProduto(1.0, 4.2, 0.4)),
  'ELE-G-DL04': () => {
    const p = produtoExibido(fosforoComProduto(1.0, 4.2, 0.46))
    assert.ok(p.diluicao)
    return [`${p.diluicao.concentracaoMmolMl} mmol/mL`, `${p.diluicao.taxaMlH} mL/h`]
  },
  'ELE-G-DL05': () => {
    const vazio = fosforoComProduto(1.0, 4.2, null)
    return [
      ...(JSON.stringify(vazio) === JSON.stringify(fosforoComProduto(1.0, 4.2)) ? ['igual ao PM04'] : []),
      ...(ok(vazio).produto?.diluicao === undefined ? ['sem diluição'] : []),
    ]
  },
  // DIL-ELE-01 (1.2.1): pelo leitor, com o lado que manda informado pela tela; o motor monta o volume
  // final exato. O texto recalculado do outro campo (truncado) vai junto e é ignorado.
  'ELE-G-DL06': () => {
    const dose = volumeDoseFosfato({ weight: '10', produto: VMG })
    const tela = sincronizarDiluicao(GRUPO_P, { volumeFinal: '', diluente: '0' }, null, 'diluente', dose)
    assert.deepEqual(tela.escrever, { nome: 'volumeFinal', texto: '1,09' })
    const r = calcularFosforoIV(lidoFosforo({ fosforoSerico: '1,4', weight: '10', volumeFinal: '1,09', diluente: '0', diluicaoManda: 'diluente' }), PILOTO)
    return [
      ...(JSON.stringify(r) === JSON.stringify(fosforoComProduto(1.4, 10)) ? ['igual ao PM03'] : []),
      ...(ok(r).produto?.diluicao === undefined ? ['sem diluição'] : []),
    ]
  },
  'ELE-G-DL07': () => {
    const p = produtoExibido(calcularFosforoIV(lidoFosforo({ fosforoSerico: '1,4', weight: '10', volumeFinal: '11,09', diluente: '10', diluicaoManda: 'diluente' }), PILOTO))
    assert.ok(p.diluicao)
    return [`${p.diluicao.concentracaoMmolMl} mmol/mL`, `${p.diluicao.taxaMlH} mL/h`]
  },
  'ELE-G-DL08': () => {
    const p = produtoExibido(calcularFosforoIV(lidoFosforo({ fosforoSerico: '1', weight: '4,2', volumeFinal: '10,45', diluente: '10', diluicaoManda: 'diluente' }), PILOTO))
    assert.ok(p.diluicao)
    return [`${p.diluicao.concentracaoMmolMl} mmol/mL`, `${p.diluicao.taxaMlH} mL/h`]
  },
  'ELE-G-DL09': () => {
    const p = produtoExibido(calcularFosforoIV(lidoFosforo({ fosforoSerico: '1', weight: '11', volumeFinal: '1,2', diluente: '0,00', diluicaoManda: 'volumeFinal' }), PILOTO))
    assert.ok(p.diluicao)
    return [`${p.diluicao.concentracaoMmolMl} mmol/mL`, `${p.diluicao.taxaMlH} mL/h`]
  },
  'ELE-G-KF01': () => {
    const r = calcularPotassio(K02, PILOTO)
    const v = ok(r)
    const k02 = golden(GOLDEN_POTASSIO, 'ELE-G-K02')
    assert.equal(k02.esperado.status, 'ok')
    const igual = k02.esperado.status === 'ok' && JSON.stringify(exibirPotassio(v)) === JSON.stringify(k02.esperado.exibido) && v.fosfato === undefined
    const a = apresentarPotassio(r)
    return [...(igual ? ['igual ao K02'] : []), `${exibirPotassio(v).doseMeqKgH} mEq/kg/h`, ...(a.status === 'ok' && a.avisos.includes(T['TXT-K-09']) ? [T['TXT-K-09']] : [])]
  },
  'ELE-G-KF02': () => potassioComFosfato({ ...K02, fosfatoK: VMG, fosfatoTaxaMmolH: 0.2 }),
  'ELE-G-KF03': () => potassioComFosfato({ ...K01, fosfatoK: VMG, fosfatoTaxaMmolH: 0.55 }),
  'ELE-G-KF04': () => bloqueio(calcularPotassio({ ...K01, fosfatoK: VMG, fosfatoTaxaMmolH: 0.56 }, PILOTO), false),
  'ELE-G-KF05': () => {
    const r = calcularPotassio({ ...K02, fosfatoK: 'outro_produto', fosfatoTaxaMmolH: null }, PILOTO)
    const v = ok(r)
    const a = apresentarPotassio(r)
    return [`${exibirPotassio(v).doseMeqKgH} mEq/kg/h`, ...(a.status === 'ok' && a.avisos.includes(T['TXT-K-12']) ? [T['TXT-K-12']] : []), ...(v.fosfato === undefined ? ['sem K⁺ do fosfato'] : [])]
  },
  'ELE-G-KF06': () => bloqueio(calcularPotassio({ ...K02, fosfatoK: null }, PILOTO)).slice(0, 2),
  'ELE-G-KF07': () => {
    const semTaxa = calcularPotassio({ ...K02, fosfatoK: VMG, fosfatoTaxaMmolH: null }, PILOTO)
    const zero = calcularPotassio({ ...K02, fosfatoK: VMG, fosfatoTaxaMmolH: 0 }, PILOTO)
    assert.deepEqual(semTaxa, zero)
    return bloqueio(semTaxa).slice(0, 2)
  },
  'ELE-G-CE01': () => calcioMg('cao', 'gluconato_10', 2, 1.0),
  'ELE-G-CE02': () => calcioMg('cao', 'cloreto_10', 20, 0.1),
  'ELE-G-CE03': () => {
    const r = calcio('gato', 'cloreto_10', 4, 0.05)
    return [bloqueio(r, false)[0], ...(!temTexto(apresentarCalcio(r), 'elementar') && !('value' in r) ? ['sem mg'] : [])]
  },
  'ELE-G-CE04': () => calcioMg('cao', 'gluconato_10', 2.3, 1.15),
  'ELE-G-CE05': () => calcioMg('cao', 'gluconato_10', 10, 0.5),
  'ELE-G-BM01': () => [`${String(nahco3Ml(decimalDoNumero(5), 2).mantissa)},00 mL`, linhas(apresentarBicarbonato(bicarbonato(-10, 10)))[1].rotulo],
  'ELE-G-BM02': () => {
    const l = linhas(apresentarBicarbonato(bicarbonato(-10, 10)))
    return [l[1].valor, l[2].valor, l[2].rotulo]
  },
  'ELE-G-BM03': () => {
    const l = linhas(apresentarBicarbonato(bicarbonato(-0.1, 10)))
    return [l[1].valor, l[2].valor, l[0].valor]
  },
  'ELE-G-BM04': () => {
    const b07 = bicarbonato(10, 10)
    const b06 = bicarbonato(0, 10)
    assert.deepEqual(b07, b06)
    return [bloqueio(b07, false)[0], ...(!/mL/.test(JSON.stringify(apresentarBicarbonato(b07))) ? ['sem mL'] : [])]
  },
  'ELE-G-FX01': () => [leitura(be('−30'), 'baseExcess')],
  'ELE-G-FX02': () => {
    const lido = be('30')
    assert.ok(lido.values)
    return [leitura(lido, 'baseExcess'), bloqueio(calcularBicarbonato(lido.values, PILOTO), false)[0]]
  },
  'ELE-G-FX03': () => {
    const sem = be('−31')
    const trecho = 'confira o método e a unidade'
    const com = be('−31', 'sim')
    assert.ok(com.values)
    const nota = apresentarBicarbonato(calcularBicarbonato(com.values, PILOTO))
    const total = nota.status === 'ok' ? (nota.nota ?? '').split(': ')[1] : ''
    return [leitura(sem, 'baseExcess'), ...((sem.errors.baseExcess ?? '').includes(trecho) ? [trecho] : []), leitura(com, 'baseExcess'), total]
  },
  'ELE-G-FX04': () => [leitura(be('−0,1'), 'baseExcess')],
  'ELE-G-FX05': () => [leitura(be('−0,05'), 'baseExcess')],
  'ELE-G-FX06': () => [leitura(be('−0,0000001'), 'baseExcess')],
  'ELE-G-FX07': () => [iguais(leitura(ica('0,25'), 'caIonizado'), leitura(ica('2,50'), 'caIonizado'))],
  'ELE-G-FX08': () => [
    iguais(leitura(ica('0,24'), 'caIonizado'), leitura(ica('2,51'), 'caIonizado')),
    ...(HTML_CALCIO.includes(T['TXT-UI-54']) ? [T['TXT-UI-54']] : []),
  ],
  'ELE-G-FX09': () => [iguais(leitura(fosforo('0,2'), 'fosforoSerico'), leitura(fosforo('16,1'), 'fosforoSerico'))],
  'ELE-G-FX10': () => [leitura(fosforo('16,2'), 'fosforoSerico')],
  'ELE-G-FX11': () => {
    const r = fosforo('>16,1')
    return [leitura(r, 'fosforoSerico'), ...(r.values === null && !(r.foraDaFaixa ?? []).length ? ['16,1 nunca usado'] : [])]
  },
  'ELE-G-FX12': () => [leitura(fosforo('<0,2'), 'fosforoSerico')],
  'ELE-G-FX13': () => {
    assert.equal(leitura(be('−31', 'sim'), 'baseExcess'), CONFIRMADO)
    // AC8 d: mudar o valor tira o campo de `foraDaFaixa` (a confirmação desmonta e volta desmarcada).
    const desfaz = /setForaDaFaixa\(\(atuais\) => atuais\.filter\(\(campo\) => campo !== nome\)\)/.test(COMPONENTE)
    return [...(desfaz ? ['marcação desfeita'] : []), leitura(be('−32'), 'baseExcess')]
  },
  'ELE-G-TX01': () => infusao('cao', 'gluconato_10', 10, 1.0),
  'ELE-G-TX02': () => infusao('gato', 'gluconato_10', 4, 1.0),
  'ELE-G-TX03': () => infusao('cao', 'cloreto_10', 10, 0.1),
  'ELE-G-TX04': () => infusao('gato', 'cloreto_10', 4, 0.05),
  'ELE-G-TX05': () => infusao('cao', 'gluconato_10', 10, 1.6),
  'ELE-G-TX06': () => {
    const resultados = GOLDEN_CALCIO.map((c) => calcularCalcio(c.entrada, PILOTO))
    const semEcg = resultados.every((r) => !temTexto(apresentarCalcio(r), TEXTO_ECG))
    const nuncaCodigo = resultados.every((r) => !JSON.stringify(r).includes('ELE_CA_AVISO_ECG'))
    return [...(semEcg ? [SEM_ECG] : []), ...(nuncaCodigo ? ['ELE_CA_AVISO_ECG nunca devolvido'] : [])]
  },
  'ELE-G-HD01': () => diluida(-10, 10, { volumeFinalDose25Ml: 20 }, true),
  'ELE-G-HD02': () => diluida(-10, 10, { volumeFinalDose50Ml: 30 }, true),
  'ELE-G-HD03': () => diluida(-10, 10, { volumeFinalDose25Ml: 7.5 }, false),
  'ELE-G-HD04': () => bloqueio(bicarbonato(-10, 10, { volumeFinalDose25Ml: 7.4 })),
  'ELE-G-HD05': () => diluida(-0.1, 10, { volumeFinalDose25Ml: 1 }, false),
  'ELE-G-HD06': () => bloqueio(bicarbonato(-0.1, 10, { volumeFinalDose50Ml: 0.14 })),
  'ELE-G-HD07': () => {
    const vazio = bicarbonato(-10, 10, { volumeFinalDose25Ml: null, volumeFinalDose50Ml: null })
    const b01 = golden(GOLDEN_BICARBONATO, 'ELE-G-B01')
    const a = apresentarBicarbonato(vazio)
    return [
      ...(JSON.stringify(vazio) === JSON.stringify(calcularBicarbonato(b01.entrada, PILOTO)) ? ['igual ao B01'] : []),
      ...(!/dilu/i.test(JSON.stringify(a)) ? ['sem linha de diluição'] : []),
    ]
  },
  'ELE-G-HD08': () => diluida(-7.5, 3.3, { volumeFinalDose25Ml: 3 }, false),
  'ELE-G-HD09': () => {
    const dose = volumeDoseBicarbonato({ baseExcess: '−7,5', weight: '3,3' }, 0.25)
    assert.deepEqual(sincronizarDiluicao(GRUPO_HC25, { volumeFinal25: '', diluente25: '0' }, null, 'diluente25', dose).escrever, { nome: 'volumeFinal25', texto: '1,85' })
    const r = calcularBicarbonato(lidoBicarbonato({ baseExcess: '−7,5', weight: '3,3', volumeFinal25: '1,85', diluente25: '0', diluicaoManda25: 'diluente' }), PILOTO)
    return [
      ...(JSON.stringify(r) === JSON.stringify(calcularBicarbonato(golden(GOLDEN_BICARBONATO, 'ELE-G-B05').entrada, PILOTO)) ? ['igual ao B05'] : []),
      ...(!/dilu/i.test(JSON.stringify(apresentarBicarbonato(r))) ? ['sem linha de diluição'] : []),
    ]
  },
  'ELE-G-HD10': () => {
    const r = calcularBicarbonato(lidoBicarbonato({ baseExcess: '−7,5', weight: '3,3', volumeFinal25: '1,95', diluente25: '0,1', diluicaoManda25: 'diluente' }), PILOTO)
    const linha = linhas(apresentarBicarbonato(r)).find((x) => x.rotulo === T['TXT-UI-70'])
    assert.ok(linha)
    return [linha.valor]
  },
  'ELE-G-HD11': () => diluida(-7.5, 3.3, { volumeFinalDose25Ml: 1.85625 }, false),
}

test('AC16: golden candidatos da 1.2.0 e da 1.2.1 = saída do código, com igualdade exata; nenhum assinado', () => {
  assert.equal(GOLDEN_CANDIDATOS_1_2.length, 70)
  const ids = GOLDEN_CANDIDATOS_1_2.map((c) => c.id)
  assert.equal(new Set(ids).size, ids.length, 'ID repetido')
  assert.deepEqual(Object.keys(VERIFICADORES).sort(), [...ids].sort(), 'candidato sem verificador ou verificador órfão')
  const porGrupo = Object.fromEntries(['F', 'PM', 'DL', 'KF', 'CE', 'BM', 'FX', 'TX', 'HD'].map((g) => [g, GOLDEN_CANDIDATOS_1_2.filter((c) => c.grupo === g).length]))
  assert.deepEqual(porGrupo, { F: 9, PM: 6, DL: 9, KF: 7, CE: 5, BM: 4, FX: 13, TX: 6, HD: 11 })
  for (const caso of GOLDEN_CANDIDATOS_1_2) {
    assert.equal(caso.assinado, false, `${caso.id}: só o dono assina`)
    assert.ok(caso.id.startsWith(`ELE-G-${caso.grupo}`), caso.id)
    assert.deepEqual(VERIFICADORES[caso.id](), [...caso.esperado], caso.id)
  }
  // Os dois casos que dependem da pergunta 1 provam a ausência.
  assert.deepEqual(GOLDEN_CANDIDATOS_1_2.filter((c) => c.bloqueadoPor).map((c) => c.id), ['ELE-G-F06', 'ELE-G-CE02'])
})

// ─── Propriedades (AC15 e) ──────────────────────────────────────────────────

test('AC15 e: resposta "Não" dá exatamente o resultado da 1.1.0 (os 34 golden de potássio, mesmos valores e avisos)', () => {
  for (const caso of GOLDEN_POTASSIO) {
    assert.equal(caso.entrada.fosfatoK, 'nao', caso.id)
    const r = calcularPotassio(caso.entrada, PILOTO)
    if (r.status !== 'ok') continue
    assert.equal(r.value.fosfato, undefined, caso.id)
    assert.ok(!r.reviewedRuleIds.includes('ELE-K-10'), `${caso.id}: ELE-K-10 com "Não"`)
  }
})

test('AC15 e: K⁺ do fosfato nunca reduz a dose; o veredito do teto segue a forma sem divisão (K01 + 0,55 = teto; 0,56 bloqueia)', () => {
  for (const taxa of [0.01, 0.1, 0.2, 0.3, 0.5, 0.55]) {
    const v = ok(calcularPotassio({ ...K01, fosfatoK: VMG, fosfatoTaxaMmolH: taxa }, PILOTO))
    assert.ok(v.fosfato && v.fosfato.kTotalMeqKgH >= v.doseMeqKgH, String(taxa))
  }
  for (const taxa of [0.56, 0.6, 1, 10]) assert.equal(calcularPotassio({ ...K01, fosfatoK: VMG, fosfatoTaxaMmolH: taxa }, PILOTO).status, 'blocked', String(taxa))
  // "Outro produto" não soma nada (a taxa não é pedida) e não muda o veredito da bolsa.
  const outro = ok(calcularPotassio({ ...K01, fosfatoK: 'outro_produto', fosfatoTaxaMmolH: 99 }, PILOTO))
  assert.equal(outro.fosfato, undefined)
})

test('AC15 e: sem produto, nada de mL, mg ou K⁺ do fosfato; nenhuma saída negativa nos valores novos', () => {
  for (const caso of GOLDEN_FOSFORO) {
    const r = calcularFosforoIV(caso.entrada, PILOTO)
    if (r.status === 'ok') assert.equal(r.value.produto, undefined, caso.id)
  }
  for (const pesoKg of [0.5, 1, 4.2, 10, 33, 200]) {
    const v = ok(fosforoComProduto(1, pesoKg, 1000))
    for (const n of Object.values(v.produto ?? {}).flatMap((x) => (typeof x === 'number' ? [x] : typeof x === 'object' ? Object.values(x) : []))) {
      if (typeof n === 'number') assert.ok(n >= 0)
    }
    const b = ok(bicarbonato(-10, pesoKg, { volumeFinalDose25Ml: 1e6, volumeFinalDose50Ml: 1e6 }))
    for (const n of [...Object.values(b.volume8_4Ml), b.diluicao25?.concentracaoMeqMl ?? 0, b.diluicao50?.concentracaoMeqMl ?? 0]) assert.ok(n >= 0)
  }
  // Produto desconhecido é entrada inválida; volume final sem produto também.
  assert.deepEqual(bloqueio(calcularFosforoIV({ fosforoSericoMgDl: 1, pesoKg: 10, produto: 'outro' }, PILOTO)).slice(0, 2), ['`ELE_ENTRADA_INVALIDA`', 'produto'])
  assert.deepEqual(bloqueio(calcularFosforoIV({ fosforoSericoMgDl: 1, pesoKg: 10, volumeFinalMl: 20 }, PILOTO)).slice(0, 2), ['`ELE_ENTRADA_INVALIDA`', 'volumeFinalMl'])
  assert.deepEqual(bloqueio(calcularFosforoIV({ fosforoSericoMgDl: 1, pesoKg: 10, produto: VMG, volumeFinalMl: 0 }, PILOTO)).slice(0, 2), ['`ELE_ENTRADA_INVALIDA`', 'volumeFinalMl'])
  // Cálcio: mg só com gluconato (AC5); o cloreto nunca tem mg (AC6, pergunta 1).
  for (const caso of GOLDEN_CALCIO) {
    const r = calcularCalcio(caso.entrada, PILOTO)
    if (r.status === 'ok') assert.equal(r.value.caElementarMg !== undefined, caso.entrada.apresentacao === 'gluconato_10', caso.id)
  }
})

test('AC5: mg de Ca elementar a partir do volume EXATO (2,645 mL → 24,59 mg; o volume exibido 2,64 daria 24,55)', () => {
  assert.equal(calcioMg('cao', 'gluconato_10', 2.3, 1.15).join(' · '), '2,64 mL · 24,59 mg de Ca elementar')
  assert.equal(exibirCalcioElementar({ doseMlKg: 1.15, pesoKg: 2.3 }), '24,59')
  assert.notEqual(exibirCalcioElementar({ doseMlKg: 1, pesoKg: 2.64 }), '24,59')
})

test('AC26: diluição de cada dose do bicarbonato; o total (100%) nunca é diluído; volume final < dose é inválido, igual é aceito', () => {
  const v = ok(bicarbonato(-10, 10, { volumeFinalDose25Ml: 20, volumeFinalDose50Ml: 30 }))
  assert.deepEqual(Object.keys(v).filter((k) => k.startsWith('diluicao')).sort(), ['diluicao25', 'diluicao50'])
  const a = apresentarBicarbonato(bicarbonato(-10, 10, { volumeFinalDose25Ml: 20, volumeFinalDose50Ml: 30 }))
  assert.deepEqual(linhas(a).slice(3), [
    { rotulo: 'Dose de 25% diluída: volume a administrar', valor: '20,00 mL a 0,375 mEq/mL' },
    { rotulo: 'Dose de 50% diluída: volume a administrar', valor: '30,00 mL a 0,500 mEq/mL' },
  ])
  // Os dois volumes inválidos são indicados juntos; BE positivo continua bloqueando antes da diluição.
  assert.deepEqual(bloqueio(bicarbonato(-10, 10, { volumeFinalDose25Ml: 7.4, volumeFinalDose50Ml: 14.9 })).slice(1, 3), ['volumeFinalDose25Ml', 'volumeFinalDose50Ml'])
  assert.deepEqual(bloqueio(bicarbonato(-10, 10, { volumeFinalDose25Ml: 0 })).slice(1, 2), ['volumeFinalDose25Ml'])
  assert.equal(bloqueio(bicarbonato(10, 10, { volumeFinalDose25Ml: 1 }), false)[0], '`ELE_HC_BE_NAO_NEGATIVO`')
  // Borda exata: 0,3 × 3,3 × 7,5 × 0,25 = 1,85625 mL; 1,85625 aceito, 1,85624 recusado.
  assert.equal(bicarbonato(-7.5, 3.3, { volumeFinalDose25Ml: 1.85625 }).status, 'ok')
  assert.equal(bicarbonato(-7.5, 3.3, { volumeFinalDose25Ml: 1.85624 }).status, 'blocked')
})

// ─── Diluição: dois campos ligados (AC25, AC26; decisão do dono de 2026-12-04) ─────────────────

test('dois campos ligados: casos do dono com dose de 5 mL (total 20 → diluente 15; diluente 10 → total 15; total 12 → diluente 7)', () => {
  const dose5 = { numerador: decimalDoNumero(5), denominador: decimalDoNumero(1) }
  assert.equal(ligarDiluicao(dose5, 'volumeFinal', '20'), '15,00')
  assert.equal(ligarDiluicao(dose5, 'diluente', '10'), '15,00')
  assert.equal(ligarDiluicao(dose5, 'volumeFinal', '12'), '7,00')
  // Igual à dose: diluente 0; menor que a dose: nada a escrever (o motor recusa o volume final).
  assert.equal(ligarDiluicao(dose5, 'volumeFinal', '5'), '0,00')
  assert.equal(ligarDiluicao(dose5, 'volumeFinal', '4,99'), '')
  // Vazio, malformado ou dose desconhecida: o outro fica vazio (os dois vazios = sem diluição).
  for (const texto of ['', null, '1e', '-3', '2,,0']) assert.equal(ligarDiluicao(dose5, 'diluente', texto), '', String(texto))
  assert.equal(ligarDiluicao(null, 'volumeFinal', '20'), '')
})

test('dois campos ligados: volume EXATO da dose em decimal exato, campo recalculado com 2 casas truncadas', () => {
  // PM04: 0,504 mmol ÷ 1,1 = 0,458181… mL (exibido 0,45).
  const pm04 = volumeDoseFosfato({ weight: '4,2', produto: VMG })
  assert.ok(pm04)
  assert.equal(ligarDiluicao(pm04, 'volumeFinal', '20'), '19,54') // 19,541818… truncado
  assert.equal(ligarDiluicao(pm04, 'diluente', '10'), '10,45') // 10,458181… truncado
  assert.equal(ligarDiluicao(pm04, 'volumeFinal', '0,46'), '0,00') // 0,001818…
  assert.equal(ligarDiluicao(pm04, 'volumeFinal', '0,45'), '') // menor que 0,4581…
  // Sem produto ou peso inválido: dose desconhecida.
  assert.equal(volumeDoseFosfato({ weight: '4,2', produto: '' }), null)
  assert.equal(volumeDoseFosfato({ weight: '0', produto: VMG }), null)
  // Bicarbonato B01: doses de 7,5 e 15 mL; BE não negativo, inválido ou fora da faixa sem confirmação: sem dose.
  const d25 = volumeDoseBicarbonato({ baseExcess: '−10', weight: '10' }, 0.25)
  const d50 = volumeDoseBicarbonato({ baseExcess: '−10', weight: '10' }, 0.5)
  assert.equal(ligarDiluicao(d25, 'volumeFinal', '20'), '12,50')
  assert.equal(ligarDiluicao(d50, 'diluente', '15'), '30,00')
  for (const baseExcess of ['10', '0', '−0,05', 'x', '−31']) assert.equal(volumeDoseBicarbonato({ baseExcess, weight: '10' }, 0.25), null, baseExcess)
  assert.ok(volumeDoseBicarbonato({ baseExcess: '−31', weight: '10', baseExcessConfirmado: 'sim' }, 0.25))
})

test('DIL-ELE-01: vai ao motor só o lado que manda; com o diluente no comando, o motor monta o volume final exato', () => {
  const base = { fosforoSerico: '1', weight: '4,2', produto: VMG }
  const valores = { fosforoSericoMgDl: 1, pesoKg: 4.2, produto: VMG }
  // O volume final manda: o diluente recalculado (19,54, truncado) não vai ao motor.
  assert.deepEqual(parseFosforoForm({ ...base, volumeFinal: '20', diluente: '19,54', diluicaoManda: 'volumeFinal' }).values, { ...valores, volumeFinalMl: 20 })
  // O diluente manda: o volume final recalculado (10,45, truncado) não vai ao motor.
  assert.deepEqual(parseFosforoForm({ ...base, volumeFinal: '10,45', diluente: '10', diluicaoManda: 'diluente' }).values, { ...valores, diluenteMl: 10 })
  // Nem um texto recalculado vazio ou "0,00" do lado que não manda gera erro.
  assert.deepEqual(parseFosforoForm({ ...base, volumeFinal: '0,00', diluente: '0', diluicaoManda: 'diluente' }).values, { ...valores, diluenteMl: 0 })
  assert.deepEqual(parseFosforoForm({ ...base, volumeFinal: '20', diluente: '', diluicaoManda: 'volumeFinal' }).values, { ...valores, volumeFinalMl: 20 })
  // Os dois vazios: sem diluição, com qualquer lado no comando.
  for (const diluicaoManda of [null, 'volumeFinal', 'diluente']) assert.deepEqual(parseFosforoForm({ ...base, volumeFinal: '', diluente: '', diluicaoManda }).values, valores, String(diluicaoManda))
  // Malformado no lado que manda é recusado (o leitor não aceita sinal: diluente ≥ 0).
  assert.equal(parseFosforoForm({ ...base, volumeFinal: '', diluente: '-1', diluicaoManda: 'diluente' }).errors.diluente, MSG.malformed)
  assert.equal(parseFosforoForm({ ...base, volumeFinal: '0', diluente: '', diluicaoManda: 'volumeFinal' }).errors.volumeFinal, MSG.malformed)
  // Sem o lado (chamada direta): o volume final preenchido manda e o diluente malformado ainda é recusado; vazio, manda o diluente.
  assert.deepEqual(parseFosforoForm({ ...base, volumeFinal: '20', diluente: '19,54' }).values, { ...valores, volumeFinalMl: 20 })
  assert.equal(parseFosforoForm({ ...base, volumeFinal: '20', diluente: '-1' }).errors.diluente, MSG.malformed)
  assert.deepEqual(parseFosforoForm({ ...base, volumeFinal: '', diluente: '3' }).values, { ...valores, diluenteMl: 3 })
  // Sem produto, diluição não é lida (os campos nem aparecem).
  assert.deepEqual(parseFosforoForm({ fosforoSerico: '1', weight: '4,2', volumeFinal: '20', diluente: 'x' }).values, { fosforoSericoMgDl: 1, pesoKg: 4.2 })
  const hc = parseBicarbonatoForm({ baseExcess: '−10', weight: '10', volumeFinal25: '20', diluente25: '12,5', diluicaoManda25: 'volumeFinal', volumeFinal50: '30,00', diluente50: '15', diluicaoManda50: 'diluente' })
  assert.deepEqual(hc.values, { baseExcessMeqL: -10, pesoKg: 10, volumeFinalDose25Ml: 20, diluenteDose50Ml: 15 })
  assert.deepEqual(parseBicarbonatoForm({ baseExcess: '−10', weight: '10', diluente50: '5' }).values, { baseExcessMeqL: -10, pesoKg: 10, diluenteDose50Ml: 5 })
  // A ligação ao formulário (grupos, dose, propagação, quem manda) tem teste de COMPORTAMENTO no
  // bloco TEST-ELE-08 abaixo; aqui fica só a trava extra de que a casca usa a configuração da lib.
  assert.match(COMPONENTE, /useState\(\(\) => criarLigacaoDiluicao\(DILUICAO_FOSFATO\)\)/)
  assert.match(COMPONENTE, /useState\(\(\) => criarLigacaoDiluicao\(DILUICAO_BICARBONATO\)\)/)
  assert.equal(COMPONENTE.match(/\.\.\.ligacao\.comando\(\)/g)?.length, 2)
  assert.equal(COMPONENTE.match(/ligarDiluicaoNoFormulario\(ligacao, nome, form\)/g)?.length, 2)
  assert.doesNotMatch(COMPONENTE, /ligarDiluicao\(|sincronizarDiluicao|aplicarDiluicao|volumeDose(?:Fosfato|Bicarbonato)|BICARBONATO_FRACOES|diluicaoManda|manda\.current/)
})

test('DIL-ELE-01: diluente 0 = sem diluição (resposta do dono "1 sim"); diluente > 0 monta o volume final exato; nunca arredonda para cima', () => {
  // P01 com VMG (1,0909… mL) e B05 25% (1,85625 mL): diluente 0 dá o resultado sem diluição, sem erro.
  assert.deepEqual(calcularFosforoIV({ fosforoSericoMgDl: 1.4, pesoKg: 10, produto: VMG, diluenteMl: 0 }, PILOTO), fosforoComProduto(1.4, 10))
  assert.deepEqual(bicarbonato(-7.5, 3.3, { diluenteDose25Ml: 0, diluenteDose50Ml: 0 }), bicarbonato(-7.5, 3.3))
  // Diluente > 0: volume final bruto = volume exato + diluente; a tela recalcula a fração exata.
  const p = ok(calcularFosforoIV({ fosforoSericoMgDl: 1.4, pesoKg: 10, produto: VMG, diluenteMl: 10 }, PILOTO)).produto
  assert.ok(p?.diluicao)
  assert.equal(p.diluicao.diluenteMl, 10)
  assert.equal(p.diluicao.volumeFinalMl, p.volumeMl + 10)
  // O volume final exato é a fração (dose exata + diluente), nunca o bruto em ponto flutuante do motor.
  const exato = volumeFinalExato({ numerador: decimalDoNumero(1.2), denominador: decimalDoNumero(1.1) }, { volumeFinalMl: p.diluicao.volumeFinalMl, diluenteMl: 10 })
  assert.equal(textoTruncado(dividirTruncado(exato.numerador, exato.denominador, 18), 18), '11.090909090909090909')
  assert.notEqual(String(p.diluicao.volumeFinalMl), '11.090909090909090909')
  const digitado = volumeFinalExato({ numerador: decimalDoNumero(1.2), denominador: decimalDoNumero(1.1) }, { volumeFinalMl: 20 })
  assert.deepEqual([digitado.numerador, digitado.denominador], [decimalDoNumero(20), decimalDoNumero(1)])
  // B05 25% + 0,1: exato 1,95625 → 0,948 mEq/mL; o texto truncado 1,95 daria 0,951 (mutação do DIL-ELE-01).
  const b = ok(bicarbonato(-7.5, 3.3, { diluenteDose25Ml: 0.1 }))
  assert.ok(b.diluicao25 && b.diluicao50 === undefined)
  assert.equal(b.diluicao25.diluenteMl, 0.1)
  assert.equal(linhas(apresentarBicarbonato(bicarbonato(-7.5, 3.3, { diluenteDose25Ml: 0.1 }))).at(-1)?.valor, '1,95 mL a 0,948 mEq/mL')
  assert.equal(linhas(apresentarBicarbonato(bicarbonato(-7.5, 3.3, { volumeFinalDose25Ml: 1.95 }))).at(-1)?.valor, '1,95 mL a 0,951 mEq/mL')
  // Diluente inválido (negativo, não finito), sem produto, ou junto com o volume final: entrada inválida, sem número.
  for (const diluenteMl of [-0.1, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.deepEqual(bloqueio(calcularFosforoIV({ fosforoSericoMgDl: 1, pesoKg: 10, produto: VMG, diluenteMl }, PILOTO)).slice(0, 2), ['`ELE_ENTRADA_INVALIDA`', 'diluenteMl'], String(diluenteMl))
    assert.deepEqual(bloqueio(bicarbonato(-10, 10, { diluenteDose50Ml: diluenteMl })).slice(1, 2), ['diluenteDose50Ml'], String(diluenteMl))
  }
  assert.deepEqual(bloqueio(calcularFosforoIV({ fosforoSericoMgDl: 1, pesoKg: 10, diluenteMl: 5 }, PILOTO)).slice(0, 2), ['`ELE_ENTRADA_INVALIDA`', 'diluenteMl'])
  assert.deepEqual(bloqueio(calcularFosforoIV({ fosforoSericoMgDl: 1, pesoKg: 10, produto: VMG, volumeFinalMl: 20, diluenteMl: 5 }, PILOTO)).slice(1, 3), ['volumeFinalMl', 'diluenteMl'])
  assert.deepEqual(bloqueio(bicarbonato(-10, 10, { volumeFinalDose25Ml: 20, diluenteDose25Ml: 12.5 })).slice(1, 3), ['volumeFinalDose25Ml', 'diluenteDose25Ml'])
  // Volume final igual à dose continua aceito (HD03, HD11, DL09).
  assert.equal(bicarbonato(-7.5, 3.3, { volumeFinalDose25Ml: 1.85625 }).status, 'ok')
  assert.equal(calcularFosforoIV({ fosforoSericoMgDl: 1, pesoKg: 11, produto: VMG, volumeFinalMl: 1.2 }, PILOTO).status, 'ok')
})

test('TEST-ELE-03: sincronização dos dois campos ligados (função pura que a tela só aplica)', () => {
  const dose = (ml: number) => ({ numerador: decimalDoNumero(ml), denominador: decimalDoNumero(1) })
  const sinc = (valores: { volumeFinal: string; diluente: string }, manda: 'volumeFinal' | 'diluente' | null, editado: string, d: ReturnType<typeof dose> | null) =>
    sincronizarDiluicao(GRUPO_P, valores, manda, editado, d)
  // Os três casos do dono (dose 5 mL), na sequência em que ele os descreveu.
  assert.deepEqual(sinc({ volumeFinal: '20', diluente: '' }, null, 'volumeFinal', dose(5)), { manda: 'volumeFinal', escrever: { nome: 'diluente', texto: '15,00' } })
  assert.deepEqual(sinc({ volumeFinal: '20', diluente: '10' }, 'volumeFinal', 'diluente', dose(5)), { manda: 'diluente', escrever: { nome: 'volumeFinal', texto: '15,00' } })
  assert.deepEqual(sinc({ volumeFinal: '12', diluente: '10' }, 'diluente', 'volumeFinal', dose(5)), { manda: 'volumeFinal', escrever: { nome: 'diluente', texto: '7,00' } })
  // Troca de quem manda: editar o diluente com o volume final no comando passa o comando ao diluente, e volta.
  const r1 = sinc({ volumeFinal: '20', diluente: '8' }, 'volumeFinal', 'diluente', dose(5))
  assert.equal(r1.manda, 'diluente')
  assert.deepEqual(r1.escrever, { nome: 'volumeFinal', texto: '13,00' })
  const r2 = sinc({ volumeFinal: '30', diluente: '8' }, r1.manda, 'volumeFinal', dose(5))
  assert.deepEqual(r2, { manda: 'volumeFinal', escrever: { nome: 'diluente', texto: '25,00' } })
  // Mudança de dose (peso, BE ou produto: outro campo editado) com cada lado no comando:
  // o comando não muda e o OUTRO campo é recalculado com a dose nova.
  for (const outroCampo of ['weight', 'baseExcess', 'produto']) {
    assert.deepEqual(sinc({ volumeFinal: '20', diluente: '15,00' }, 'volumeFinal', outroCampo, dose(6)), { manda: 'volumeFinal', escrever: { nome: 'diluente', texto: '14,00' } }, outroCampo)
    assert.deepEqual(sinc({ volumeFinal: '15,00', diluente: '10' }, 'diluente', outroCampo, dose(6)), { manda: 'diluente', escrever: { nome: 'volumeFinal', texto: '16,00' } }, outroCampo)
  }
  // Ninguém no comando (nenhum dos dois editado ainda): mudar a dose não escreve nada.
  assert.deepEqual(sinc({ volumeFinal: '', diluente: '' }, null, 'weight', dose(5)), { manda: null, escrever: null })
  // O outro campo fica VAZIO: campo que manda vazio ou malformado; dose desconhecida (peso inválido,
  // sem produto); volume final menor que a dose; dose nova maior que o volume final que manda.
  for (const texto of ['', '1e', '2,,0', '-3']) {
    assert.deepEqual(sinc({ volumeFinal: texto, diluente: '15,00' }, 'volumeFinal', 'volumeFinal', dose(5)).escrever, { nome: 'diluente', texto: '' }, texto)
    assert.deepEqual(sinc({ volumeFinal: '20,00', diluente: texto }, 'diluente', 'diluente', dose(5)).escrever, { nome: 'volumeFinal', texto: '' }, texto)
  }
  assert.deepEqual(sinc({ volumeFinal: '20', diluente: '15,00' }, 'volumeFinal', 'weight', null).escrever, { nome: 'diluente', texto: '' })
  assert.deepEqual(sinc({ volumeFinal: '15,00', diluente: '10' }, 'diluente', 'produto', null).escrever, { nome: 'volumeFinal', texto: '' })
  assert.deepEqual(sinc({ volumeFinal: '4,99', diluente: '' }, null, 'volumeFinal', dose(5)).escrever, { nome: 'diluente', texto: '' })
  assert.deepEqual(sinc({ volumeFinal: '20', diluente: '15,00' }, 'volumeFinal', 'weight', dose(21)).escrever, { nome: 'diluente', texto: '' })
  // Volume final igual à dose: diluente 0,00; diluente 0: volume final = dose (truncado, nunca para cima).
  assert.deepEqual(sinc({ volumeFinal: '5', diluente: '' }, null, 'volumeFinal', dose(5)).escrever, { nome: 'diluente', texto: '0,00' })
  assert.deepEqual(sincronizarDiluicao(GRUPO_P, { volumeFinal: '', diluente: '0' }, null, 'diluente', volumeDoseFosfato({ weight: '10', produto: VMG })).escrever, { nome: 'volumeFinal', texto: '1,09' })
  // Grupos do bicarbonato: os nomes de cada dose, nunca os de outro grupo.
  const d25 = volumeDoseBicarbonato({ baseExcess: '−10', weight: '10' }, 0.25)
  assert.deepEqual(sincronizarDiluicao(GRUPO_HC25, { volumeFinal25: '20', diluente25: '' }, null, 'volumeFinal25', d25), { manda: 'volumeFinal', escrever: { nome: 'diluente25', texto: '12,50' } })
  assert.deepEqual(sincronizarDiluicao(GRUPO_HC25, { volumeFinal25: '', diluente25: '' }, null, 'volumeFinal50', d25), { manda: null, escrever: null })
  assert.deepEqual(sincronizarDiluicao(GRUPO_HC25, {}, 'diluente', 'weight', d25), { manda: 'diluente', escrever: { nome: 'volumeFinal25', texto: '' } })
})

test('TEST-ELE-08: ligação dos grupos ao formulário (configuração, dose de cada grupo, propagação e quem manda), sem DOM', () => {
  // Configuração: nomes, campo de comando e fração de cada grupo (V7 e V8 do QA).
  assert.deepEqual(DILUICAO_FOSFATO.map((g) => [g.volumeFinal, g.diluente, g.comando]), [['volumeFinal', 'diluente', 'diluicaoManda']])
  assert.deepEqual(DILUICAO_BICARBONATO.map((g) => [g.volumeFinal, g.diluente, g.comando, g.fracao]), [
    ['volumeFinal25', 'diluente25', 'diluicaoManda25', 0.25],
    ['volumeFinal50', 'diluente50', 'diluicaoManda50', 0.5],
  ])
  // B01 (BE −10, 10 kg): total 30 mL de NaHCO₃ 8,4%; dose de 25% = 7,5 mL; dose de 50% = 15 mL.
  const B01 = { baseExcess: '−10', weight: '10' }
  const hc = (campos: Record<string, string>, manda: readonly ('volumeFinal' | 'diluente' | null)[], editado: string) => aplicarDiluicao(DILUICAO_BICARBONATO, manda, editado, campos)
  // Dose de cada grupo pela própria fração e escrita no próprio grupo: 20 − 7,5 = 12,50 (V7 daria 5,00).
  const a1 = hc({ ...B01, volumeFinal25: '20' }, [], 'volumeFinal25')
  assert.deepEqual(a1, { manda: ['volumeFinal', null], escritas: [{ nome: 'diluente25', texto: '12,50' }] })
  // Grupo de 50% com os seus nomes: 30 − 15 = 15,00 em diluente50 (V8 escreveria 45,00 em diluente50 como volume final).
  const a2 = hc({ ...B01, volumeFinal25: '20', diluente25: '12,50', volumeFinal50: '30' }, a1.manda, 'volumeFinal50')
  assert.deepEqual(a2, { manda: ['volumeFinal', 'volumeFinal'], escritas: [{ nome: 'diluente25', texto: '12,50' }, { nome: 'diluente50', texto: '15,00' }] })
  assert.deepEqual(hc({ ...B01, diluente50: '5' }, [], 'diluente50'), { manda: [null, 'diluente'], escritas: [{ nome: 'volumeFinal50', texto: '20,00' }] })
  // Sequência do dono no grupo de 25% (o último editado manda): 20 → 12,50; diluente 10 → 17,50; 12 → 4,50.
  const s2 = hc({ ...B01, volumeFinal25: '20', diluente25: '10' }, a1.manda, 'diluente25')
  assert.deepEqual(s2, { manda: ['diluente', null], escritas: [{ nome: 'volumeFinal25', texto: '17,50' }] })
  const s3 = hc({ ...B01, volumeFinal25: '12', diluente25: '10' }, s2.manda, 'volumeFinal25')
  assert.deepEqual(s3, { manda: ['volumeFinal', null], escritas: [{ nome: 'diluente25', texto: '4,50' }] })
  // Propagação (V6): peso, BE e confirmação mudam a dose; quem já mandava continua e o outro campo é
  // recalculado. A persistência de quem manda vem da chamada anterior (Q22 evasiva).
  const p1 = hc({ weight: '20', baseExcess: '−10', volumeFinal25: '17,50', diluente25: '10' }, s2.manda, 'weight')
  assert.deepEqual(p1, { manda: ['diluente', null], escritas: [{ nome: 'volumeFinal25', texto: '25,00' }] })
  const p2 = hc({ weight: '10', baseExcess: '−5', volumeFinal25: '20', diluente25: '4,50' }, s3.manda, 'baseExcess')
  assert.deepEqual(p2, { manda: ['volumeFinal', null], escritas: [{ nome: 'diluente25', texto: '16,25' }] })
  // BE fora da faixa documentada (−40): sem a confirmação marcada não há dose (campo vazio); marcada, 3 mL.
  assert.deepEqual(hc({ weight: '1', baseExcess: '−40', volumeFinal25: '10' }, ['volumeFinal'], 'baseExcess').escritas, [{ nome: 'diluente25', texto: '' }])
  assert.deepEqual(hc({ weight: '1', baseExcess: '−40', baseExcessConfirmado: 'sim', volumeFinal25: '10' }, ['volumeFinal'], 'baseExcessConfirmado').escritas, [{ nome: 'diluente25', texto: '7,00' }])
  // Ninguém no comando: mudar peso ou BE não escreve nada. A entrada não é mutada.
  assert.deepEqual(hc({ ...B01, weight: '12' }, [], 'weight'), { manda: [null, null], escritas: [] })
  const congelado = Object.freeze(['diluente', null] as const)
  assert.deepEqual(hc({ ...B01, diluente25: '1' }, congelado, 'weight').manda, ['diluente', null])
  // Fosfato: a dose é o volume do produto; mudar o produto ou o peso propaga a partir de quem manda.
  const P01 = { weight: '10', produto: VMG }
  const f1 = aplicarDiluicao(DILUICAO_FOSFATO, [], 'diluente', { ...P01, diluente: '10' })
  assert.deepEqual(f1, { manda: ['diluente'], escritas: [{ nome: 'volumeFinal', texto: '11,09' }] })
  assert.deepEqual(aplicarDiluicao(DILUICAO_FOSFATO, f1.manda, 'produto', { weight: '10', produto: '', diluente: '10' }).escritas, [{ nome: 'volumeFinal', texto: '' }])
  assert.deepEqual(aplicarDiluicao(DILUICAO_FOSFATO, f1.manda, 'weight', { weight: '20', produto: VMG, diluente: '10' }), { manda: ['diluente'], escritas: [{ nome: 'volumeFinal', texto: '12,18' }] })
  assert.deepEqual(aplicarDiluicao(DILUICAO_FOSFATO, ['volumeFinal'], 'produto', { ...P01, volumeFinal: '20' }).escritas, [{ nome: 'diluente', texto: '18,90' }])
  // Campo de comando do envio (DIL-ELE-01), na ordem dos grupos.
  assert.deepEqual(comandoDaDiluicao(DILUICAO_BICARBONATO, ['diluente', 'volumeFinal']), { diluicaoManda25: 'diluente', diluicaoManda50: 'volumeFinal' })
  assert.deepEqual(comandoDaDiluicao(DILUICAO_BICARBONATO, []), { diluicaoManda25: null, diluicaoManda50: null })
  assert.deepEqual(comandoDaDiluicao(DILUICAO_FOSFATO, f1.manda), { diluicaoManda: 'diluente' })
  // Ligação com estado (a que a tela guarda): quem manda persiste entre eventos (Q22 evasiva); a dose
  // nova propaga a partir dele; o comando acompanha.
  const lig = criarLigacaoDiluicao(DILUICAO_BICARBONATO)
  assert.deepEqual(lig.comando(), { diluicaoManda25: null, diluicaoManda50: null })
  assert.deepEqual(lig.aplicar('weight', { ...B01 }), [])
  assert.deepEqual(lig.aplicar('diluente25', { ...B01, diluente25: '10' }), [{ nome: 'volumeFinal25', texto: '17,50' }])
  assert.deepEqual(lig.aplicar('volumeFinal50', { ...B01, volumeFinal25: '17,50', diluente25: '10', volumeFinal50: '30' }), [{ nome: 'volumeFinal25', texto: '17,50' }, { nome: 'diluente50', texto: '15,00' }])
  assert.deepEqual(lig.comando(), { diluicaoManda25: 'diluente', diluicaoManda50: 'volumeFinal' })
  assert.deepEqual(lig.aplicar('weight', { weight: '20', baseExcess: '−10', volumeFinal25: '17,50', diluente25: '10', volumeFinal50: '30', diluente50: '15,00' }), [
    { nome: 'volumeFinal25', texto: '25,00' },
    { nome: 'diluente50', texto: '0,00' },
  ])
  const ligP = criarLigacaoDiluicao(DILUICAO_FOSFATO)
  assert.deepEqual(ligP.aplicar('volumeFinal', { ...P01, volumeFinal: '20' }), [{ nome: 'diluente', texto: '18,90' }])
  assert.deepEqual(ligP.aplicar('produto', { weight: '20', produto: VMG, volumeFinal: '20' }), [{ nome: 'diluente', texto: '17,81' }])
  assert.deepEqual(ligP.comando(), { diluicaoManda: 'volumeFinal' })
  // Encadeado como a tela: ligação → leitor (com o comando) → motor → apresentação. O texto
  // recalculado (17,50) não vai ao motor; vai o diluente que manda.
  const campos = { ...B01, volumeFinal25: '17,50', diluente25: '10' }
  const lido = parseBicarbonatoForm({ ...campos, ...comandoDaDiluicao(DILUICAO_BICARBONATO, s2.manda) })
  assert.deepEqual(lido.values, { baseExcessMeqL: -10, pesoKg: 10, diluenteDose25Ml: 10 })
  assert.equal(linhas(apresentarBicarbonato(bicarbonato(-10, 10, { diluenteDose25Ml: 10 }))).at(-1)?.valor, '17,50 mL a 0,428 mEq/mL')
})

// ─── Catálogo e ausências (AC1, AC2, AC5, AC6, AC7) ──────────────────────────

test('catálogo: valores do material, nomeados com a unidade; 27,2 e Plasma-Lyte ausentes (pergunta 1)', () => {
  assert.deepEqual(SOLUCOES_BASE.map((s) => [s.id, s.kMeqL, s.textoDoCampo]), [
    ['cloreto_sodio_0_9', 0, '0'], ['glicose_5', 0, '0'], ['glicofisiologica', 0, '0'], ['ringer_simples', 4, '4,0'], ['ringer_lactato', 4, '4,0'],
  ])
  for (const s of SOLUCOES_BASE) assert.ok(s.fonte.length > 0 && s.rotulo.includes('Fresenius Kabi Brasil'), s.id)
  // AC2 (e) na 1.2.2: cada valor é o declarado no material e NÃO NEGATIVO (o "em [0; 5]" da 1.2.1 vinha da faixa revogada).
  for (const s of SOLUCOES_BASE) assert.ok(Number.isFinite(s.kMeqL) && s.kMeqL >= 0, s.id)
  assert.equal(solucaoBasePorId('ringer_lactato')?.kMeqL, 4)
  for (const id of [null, undefined, '', 'plasma_lyte_148']) assert.equal(solucaoBasePorId(id), null)
  assert.deepEqual(Object.keys(FOSFATO_PRODUTOS), [VMG])
  assert.ok(isFosfatoProduto(VMG) && !isFosfatoProduto('outro') && !isFosfatoProduto(null) && !isFosfatoProduto('toString'))
  assert.deepEqual(CALCIO_ELEMENTAR_MG_POR_ML, { gluconato_10: 9.3 })
  assert.equal(NAHCO3_8_4_MEQ_POR_ML, 1)
  assert.deepEqual(Object.fromEntries(Object.entries(FAIXAS_DE_DIGITACAO).map(([k, f]) => [k, [f.min, f.max]])), {
    baseExcess: [-30, 30], caIonizado: [0.25, 2.5], fosforoSerico: [0.2, 16.1],
  })
  // AC12 (`eletrolitos-1.2.2`, revogação 3): o K⁺ do fluido-base não tem faixa de digitação.
  assert.equal(Object.hasOwn(FAIXAS_DE_DIGITACAO, 'kFluidoBase'), false)
  const fonte = readFileSync(resolve(import.meta.dirname, '../../src/lib/clinical/eletrolitos-produtos.ts'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '')
  assert.doesNotMatch(fonte, /27[.,]2|plasma|baxter|cloreto_10/i)
  assert.deepEqual(Object.keys(produtos).filter((k) => /cloreto|plasma/i.test(k)), [])
  // Conversões exatas e truncadas.
  assert.deepEqual(fosfatoMl(decimalDoNumero(0.504), VMG, 2), decimalDoNumero(0.45))
  assert.deepEqual(nahco3Ml(decimalDoNumero(7.5), 2), decimalDoNumero(7.5))
  assert.deepEqual(calcioElementarMg(decimalDoNumero(2.645), 2), decimalDoNumero(24.59))
})

// ─── Mutações do AC21 que o primeiro censo deixou vivas ─────────────────────────
// (1) o motor dividindo o volume pela constante de K⁺; (12) a confirmação mantida no `aoAlterar`;
// (15) o envio lendo o valor da lista em vez do campo digitado.

test('AC21: brutos do fosfato no motor usam 1,1 mmol de fosfato/mL (volume) e 2 mEq de K⁺/mL (K⁺), nunca trocados', () => {
  const { fosfatoMmolPorMl, potassioMeqPorMl } = FOSFATO_PRODUTOS[VMG]
  for (const pesoKg of [1, 4.2, 10, 25]) {
    const v = ok(fosforoComProduto(1, pesoKg))
    const produto = v.produto
    assert.ok(produto, String(pesoKg))
    assert.equal(produto.volumeMl, v.totalMmol / fosfatoMmolPorMl, `volume ${pesoKg}`)
    assert.equal(produto.taxaMlH, v.taxaMmolH / fosfatoMmolPorMl, `taxa ${pesoKg}`)
    assert.equal(produto.kMeq, produto.volumeMl * potassioMeqPorMl, `K⁺ ${pesoKg}`)
    assert.equal(produto.kMeqH, produto.taxaMlH * potassioMeqPorMl, `K⁺/h ${pesoKg}`)
  }
  assert.notEqual(fosfatoMmolPorMl, potassioMeqPorMl)
})

test('AC21 (AC8 d, AC2 c): o envio lê o K⁺ do fluido-base DIGITADO e a confirmação é desfeita a cada valor novo', () => {
  // A lista só escreve no campo; o envio nunca lê o seletor "solucaoBase".
  assert.match(COMPONENTE, /kFluidoBase: textoDoCampo\(fd, 'kFluidoBase'\),/)
  assert.doesNotMatch(COMPONENTE, /textoDoCampo\(fd, 'solucaoBase'\)|valorDoCampo\([^)]*'solucaoBase'\)/)
  // O `aoAlterar` (mudança feita pela pessoa) e o `campoPreenchido` (mudança feita pelo formulário)
  // tiram o campo da lista de confirmados.
  const desfaz = 'setForaDaFaixa((atuais) => atuais.filter((campo) => campo !== nome))'
  const aoAlterar = COMPONENTE.slice(COMPONENTE.indexOf('function aoAlterar('), COMPONENTE.indexOf('function campoPreenchido('))
  const campoPreenchido = COMPONENTE.slice(COMPONENTE.indexOf('function campoPreenchido('), COMPONENTE.indexOf('return { formRef'))
  assert.ok(aoAlterar.includes(desfaz), 'aoAlterar não desfaz a confirmação')
  assert.ok(campoPreenchido.includes(desfaz), 'campoPreenchido não desfaz a confirmação')
})

// ─── AC12 (`eletrolitos-1.2.2`, revogação 3): guardrail de ausência da faixa do K⁺ do fluido-base ──

test('AC12 (1.2.2): nenhum código da calculadora tem faixa, confirmação ou o texto TXT-GER-11 do K⁺ do fluido-base; o leitor aceita qualquer valor ≥ 0', () => {
  const arquivos = [
    'src/lib/reposicao-eletrolitica-calculator.ts',
    'src/lib/clinical/eletrolitos-apresentacao.ts',
    'src/lib/clinical/eletrolitos-produtos.ts',
    'src/lib/clinical/eletrolitos-versions.ts',
    'src/lib/forms/eletrolitos-form.ts',
    'src/components/ferramentas/ReposicaoEletroliticaCalculator.tsx',
  ]
  for (const arquivo of arquivos) {
    const codigo = readFileSync(resolve(import.meta.dirname, '../..', arquivo), 'utf8')
    assert.doesNotMatch(codigo, /TXT-GER-11|suplementada|foraDaFaixaFluidoBase|kFluidoBaseConfirmado|0 a 5 mEq\/L|nas soluções-base da lista/, arquivo)
    assert.doesNotMatch(codigo, /kFluidoBase\s*:\s*\{\s*min/, arquivo)
    assert.doesNotMatch(codigo, /conferirFaixa\([^)]*kFluidoBase/, arquivo)
  }
  assert.equal(Object.hasOwn(FAIXAS_DE_DIGITACAO, 'kFluidoBase'), false)
  for (const texto of ['0', '5', '5,1', '5,0000001', '60', '1000']) {
    const lido = parsePotassioForm({ ...K_TEXTO, kFluidoBase: texto })
    assert.ok(lido.values, texto)
    assert.equal(lido.foraDaFaixa, undefined, texto)
  }
  for (const texto of ['−0,1', '-0,1', '-5']) assert.equal(parsePotassioForm({ ...K_TEXTO, kFluidoBase: texto }).errors.kFluidoBase, MSG.malformed, texto)
})
