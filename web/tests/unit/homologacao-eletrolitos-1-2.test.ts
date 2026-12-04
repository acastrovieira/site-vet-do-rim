// HOMOL-001.2 (`eletrolitos-1.2.0`), AC15 e AC16: golden CANDIDATOS (não assinados) dos
// complementos da Reposição Eletrolítica, regenerados pelo motor, pelo leitor e pela apresentação e
// comparados com igualdade exata com a fixture (`GOLDEN_CANDIDATOS_1_2`), cujos valores foram
// recalculados por um oráculo racional fora do repositório. Também: propriedades do AC15 e, a
// diluição em dois campos ligados (AC25, AC26; decisão do dono de 2026-12-04) e as ausências que
// dependem da pergunta 1 (fator 27,2 do cloreto; Plasma-Lyte 148).
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

import { decimalDoNumero } from '../../src/lib/clinical/decimal-exato.ts'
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
  ELETROLITOS_FORM_MESSAGES as MSG,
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
  volumeDoseBicarbonato,
  volumeDoseFosfato,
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
  'ELE-G-F08': () => {
    const sem = parsePotassioForm({ ...K_TEXTO, kFluidoBase: '5,1' })
    const pedido = sem.errors.kFluidoBase ?? ''
    const trecho = 'confira o rótulo e se a bolsa já foi suplementada'
    return [leitura(sem, 'kFluidoBase'), ...(pedido.includes(trecho) ? [trecho] : []), leitura(parsePotassioForm({ ...K_TEXTO, kFluidoBase: '5,1', kFluidoBaseConfirmado: 'sim' }), 'kFluidoBase')]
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
}

test('AC16: golden candidatos da 1.2.0 = saída do código, com igualdade exata; nenhum assinado', () => {
  assert.equal(GOLDEN_CANDIDATOS_1_2.length, 63)
  const ids = GOLDEN_CANDIDATOS_1_2.map((c) => c.id)
  assert.equal(new Set(ids).size, ids.length, 'ID repetido')
  assert.deepEqual(Object.keys(VERIFICADORES).sort(), [...ids].sort(), 'candidato sem verificador ou verificador órfão')
  const porGrupo = Object.fromEntries(['F', 'PM', 'DL', 'KF', 'CE', 'BM', 'FX', 'TX', 'HD'].map((g) => [g, GOLDEN_CANDIDATOS_1_2.filter((c) => c.grupo === g).length]))
  assert.deepEqual(porGrupo, { F: 9, PM: 6, DL: 5, KF: 7, CE: 5, BM: 4, FX: 13, TX: 6, HD: 8 })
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

test('dois campos ligados: o motor recebe só o volume final; diluente malformado é recusado; diluente sem volume final pede o volume final', () => {
  const base = { fosforoSerico: '1', weight: '4,2', produto: VMG }
  assert.deepEqual(parseFosforoForm({ ...base, volumeFinal: '20', diluente: '19,54' }).values, { fosforoSericoMgDl: 1, pesoKg: 4.2, produto: VMG, volumeFinalMl: 20 })
  assert.deepEqual(parseFosforoForm({ ...base, volumeFinal: '', diluente: '' }).values, { fosforoSericoMgDl: 1, pesoKg: 4.2, produto: VMG })
  assert.equal(parseFosforoForm({ ...base, volumeFinal: '20', diluente: '-1' }).errors.diluente, MSG.malformed)
  assert.equal(parseFosforoForm({ ...base, volumeFinal: '', diluente: '3' }).errors.volumeFinal, MSG.required)
  // Sem produto, diluição não é lida (os campos nem aparecem).
  assert.deepEqual(parseFosforoForm({ fosforoSerico: '1', weight: '4,2', volumeFinal: '20', diluente: 'x' }).values, { fosforoSericoMgDl: 1, pesoKg: 4.2 })
  const hc = parseBicarbonatoForm({ baseExcess: '−10', weight: '10', volumeFinal25: '20', diluente25: '12,5', volumeFinal50: '', diluente50: '' })
  assert.deepEqual(hc.values, { baseExcessMeqL: -10, pesoKg: 10, volumeFinalDose25Ml: 20 })
  assert.equal(parseBicarbonatoForm({ baseExcess: '−10', weight: '10', diluente50: '5' }).errors.volumeFinal50, MSG.required)
  // A tela liga os campos pela função pura e reage a peso, BE e produto (o último editado manda).
  assert.match(COMPONENTE, /ligarDiluicao\(grupo\.dose\(form\), lado, valorDoCampo\(form, origem\)\)/)
  assert.match(COMPONENTE, /if \(editado\) manda\[i\] = editado/)
})

// ─── Catálogo e ausências (AC1, AC2, AC5, AC6, AC7) ──────────────────────────

test('catálogo: valores do material, nomeados com a unidade; 27,2 e Plasma-Lyte ausentes (pergunta 1)', () => {
  assert.deepEqual(SOLUCOES_BASE.map((s) => [s.id, s.kMeqL, s.textoDoCampo]), [
    ['cloreto_sodio_0_9', 0, '0'], ['glicose_5', 0, '0'], ['glicofisiologica', 0, '0'], ['ringer_simples', 4, '4,0'], ['ringer_lactato', 4, '4,0'],
  ])
  for (const s of SOLUCOES_BASE) assert.ok(s.fonte.length > 0 && s.rotulo.includes('Fresenius Kabi Brasil'), s.id)
  assert.equal(solucaoBasePorId('ringer_lactato')?.kMeqL, 4)
  for (const id of [null, undefined, '', 'plasma_lyte_148']) assert.equal(solucaoBasePorId(id), null)
  assert.deepEqual(Object.keys(FOSFATO_PRODUTOS), [VMG])
  assert.ok(isFosfatoProduto(VMG) && !isFosfatoProduto('outro') && !isFosfatoProduto(null) && !isFosfatoProduto('toString'))
  assert.deepEqual(CALCIO_ELEMENTAR_MG_POR_ML, { gluconato_10: 9.3 })
  assert.equal(NAHCO3_8_4_MEQ_POR_ML, 1)
  assert.deepEqual(Object.fromEntries(Object.entries(FAIXAS_DE_DIGITACAO).map(([k, f]) => [k, [f.min, f.max]])), {
    baseExcess: [-30, 30], caIonizado: [0.25, 2.5], fosforoSerico: [0.2, 16.1], kFluidoBase: [0, 5],
  })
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
