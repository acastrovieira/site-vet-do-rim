// HOMOL-001 AC11–AC13, AC15 e ELE-GER-01..03: golden cases do motor `eletrolitos-1.1.0`
// (`src/lib/reposicao-eletrolitica-calculator.ts`) contra a fixture assinável
// (`support/homologacao/eletrolitos.golden.ts`, mesma tabela do artefato 04).
//
// Igualdade EXATA dos brutos (sem tolerância) e do texto exibido pela formatação proposta
// (01 §4). `blocked` não carrega número. Os casos rodam com o estado `pilot` passado pelo teste;
// com o estado versionado (`blocked`) ou `suspended`, TODO caso devolve `ELE_SUSPENSO`.
// Fósforo IV (P01–P08, Onda F): mesma igualdade exata; nenhuma taxa ≠ 0,02 mmol/kg/h nem 0,045.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

import { ELETROLITOS_ESTADO, type EletrolitosEstado } from '../../src/lib/clinical/eletrolitos-state.ts'
import { ELETROLITOS_ENGINE_VERSION, ELETROLITOS_SOURCE_SET_VERSION } from '../../src/lib/clinical/eletrolitos-versions.ts'
import { exibirBicarbonato, exibirFosforo, exibirPotassio, exibirVolumeCalcio } from '../../src/lib/forms/eletrolitos-form.ts'
import * as motor from '../../src/lib/reposicao-eletrolitica-calculator.ts'
import {
  BICARBONATO_COEFICIENTE,
  BICARBONATO_FRACOES,
  CALCIO_FAIXAS_INICIAIS_ML_KG,
  CALCIO_IONIZADO_UNIDADE,
  ELETROLITOS_MENSAGENS,
  FOSFORO_CORTE_IV_MG_DL,
  FOSFORO_CORTE_SEM_CALCULO_MG_DL,
  FOSFORO_DURACAO_H,
  FOSFORO_FAIXA_PUBLICADA_MMOL_KG_H,
  FOSFORO_TAXA_MMOL_KG_H,
  K_AVISO_CONCENTRACAO_MEQ_L,
  K_HIPERCALEMIA_BLOQUEIO_MEQ_L,
  K_TABELA_5_2,
  K_TETO_MEQ_KG_H,
  calcularBicarbonato,
  calcularCalcio,
  calcularFosforoIV,
  calcularPotassio,
} from '../../src/lib/reposicao-eletrolitica-calculator.ts'
import {
  GOLDEN_BICARBONATO,
  GOLDEN_CALCIO,
  GOLDEN_ENTRADAS_INVALIDAS,
  GOLDEN_FOSFORO,
  GOLDEN_POTASSIO,
  MENSAGEM_DONO_FOSFORO_ACIMA,
} from './support/homologacao/eletrolitos.golden.ts'

const PILOTO: EletrolitosEstado = 'pilot'
const SPEC = readFileSync(resolve(import.meta.dirname, '../../../docs/clinical/eletrolitos/01-especificacao-clinica.md'), 'utf8')

const AVISOS_HC = ['ELE_HC_AVISO_FRACAO_LENTAMENTE', 'ELE_HC_AVISO_GASOMETRIA_30_MIN']
// HOMOL-001.2 (revogação 2, decisão do dono de 2026-12-04): sai o aviso de ECG (`TXT-CA-07`) e
// entra o texto de infusão do BSAVA (ELE-CA-08, `TXT-CA-12`) na mesma posição.
const AVISOS_CA = ['ELE_CA_AVISO_INTERPRETAR_IONIZADO', 'ELE_CA_AVISO_CALCIO_TOTAL', 'ELE_CA_AVISO_TEMPO_INFUSAO', 'ELE_CA_AVISO_SO_ADMINISTRACAO_INICIAL']
const AVISOS_P = ['ELE_P_AVISO_INDICACAO_CLINICA', 'ELE_P_AVISO_FAIXA_PUBLICADA', 'ELE_P_AVISO_NOVA_DOSAGEM_6H', 'ELE_P_AVISO_CONTRAINDICACAO']

/** `blocked` só com os campos do contrato, nenhum número em lugar nenhum. */
function assertBloqueadoSemNumero(r: unknown, reasonCode: string, id: string) {
  assert.ok(r && typeof r === 'object' && 'status' in r && r.status === 'blocked', `${id}: esperado blocked`)
  const b = r as { status: 'blocked'; reasonCode: string; userMessage: string; missingOrInvalidFields: string[] }
  assert.equal(b.reasonCode, reasonCode, id)
  assert.deepEqual(Object.keys(b).sort(), ['missingOrInvalidFields', 'reasonCode', 'status', 'userMessage'], id)
  assert.equal(b.userMessage, ELETROLITOS_MENSAGENS[reasonCode as keyof typeof ELETROLITOS_MENSAGENS], id)
  assert.ok(!/\d/.test(JSON.stringify(b.missingOrInvalidFields)), `${id}: número nos campos`)
}

function assertVersoes(r: { engineVersion: string; sourceSetVersion: string }, id: string) {
  assert.equal(r.engineVersion, ELETROLITOS_ENGINE_VERSION, id)
  assert.equal(r.sourceSetVersion, ELETROLITOS_SOURCE_SET_VERSION, id)
}

// ─── Constantes exportadas (AC12, AC13, AC15) ───────────────────────────────

test('constantes: tabela 5-2 sem vazão máxima, P1, teto, bicarbonato e faixas do cálcio como a story', () => {
  assert.deepEqual(K_TABELA_5_2.map((l) => [l.limiteSuperiorExclusivo, l.kclMeqL]), [[2.0, 80], [2.5, 60], [3.0, 40], [3.5, 28], [5.0, 20]])
  for (const linha of K_TABELA_5_2) assert.deepEqual(Object.keys(linha).sort(), ['kclMeqL', 'limiteSuperiorExclusivo', 'rotulo'])
  assert.equal(K_HIPERCALEMIA_BLOQUEIO_MEQ_L, 5.0)
  assert.equal(K_TETO_MEQ_KG_H, 0.5)
  assert.equal(K_AVISO_CONCENTRACAO_MEQ_L, 60)
  assert.equal(BICARBONATO_COEFICIENTE, 0.3)
  assert.deepEqual(BICARBONATO_FRACOES, [0.25, 0.5])
  assert.deepEqual(CALCIO_FAIXAS_INICIAIS_ML_KG, { cao: { gluconato_10: [0.5, 1.5], cloreto_10: [0.05, 0.1] }, gato: { gluconato_10: [1.0, 1.5] } })
  assert.equal(CALCIO_IONIZADO_UNIDADE, 'mmol/L')
  assert.deepEqual(motor.BAG_SIZES_ML, [100, 250, 500, 1000])
  assert.deepEqual(motor.KCL_CONCENTRATIONS.map((c) => c.value), [1.34, 2.56])
})

test('o motor novo não tem maxRate, opções A/B, vazão máxima, fatores 9,3/27,2 nem reexporta o legado', () => {
  const fonte = readFileSync(resolve(import.meta.dirname, '../../src/lib/reposicao-eletrolitica-calculator.ts'), 'utf8')
  for (const proibido of [/maxRate/, /kcl250/, /safeFluidRate/, /safeKclMlToAdd/, /\b9\.3\b/, /\b27\.2\b/, /legado/i, /\b14\b/, /0\.045/]) {
    const semComentario = fonte.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '')
    assert.doesNotMatch(semComentario, proibido, String(proibido))
  }
  assert.doesNotMatch(fonte, /from ['"][^'"]*legado/)
  assert.deepEqual(Object.keys(motor).filter((k) => /magnes|Legado/i.test(k)), [])
  // HOMOL-001.2 (AC24): a única exportação de fosfato do motor é a lista de respostas da aba de
  // potássio; o produto e as constantes do VMG vivem no catálogo (`eletrolitos-produtos.ts`).
  assert.deepEqual(Object.keys(motor).filter((k) => /fosfat/i.test(k)), ['K_FOSFATO_RESPOSTAS'])
})

// ─── Potássio ───────────────────────────────────────────────────────────────

test('potássio: K01–K34 com igualdade exata (brutos, exibido, avisos, regras, reasonCode)', () => {
  assert.equal(GOLDEN_POTASSIO.length, 34)
  for (const caso of GOLDEN_POTASSIO) {
    const r = calcularPotassio(caso.entrada, PILOTO)
    const esperado = caso.esperado
    if (esperado.status === 'blocked') {
      assertBloqueadoSemNumero(r, esperado.reasonCode, caso.id)
      continue
    }
    assert.equal(r.status, 'ok', caso.id)
    if (r.status !== 'ok') continue
    assertVersoes(r, caso.id)
    assert.deepEqual(r.reviewedRuleIds, [...caso.regras], caso.id)
    assert.equal(r.value.faixa, esperado.faixa, caso.id)
    const { kclMeqL, kclMeqNoFrasco, kclMlAdicionar, concTotalMeqL, doseMeqH, doseMeqKgH } = r.value
    assert.deepEqual({ kclMeqL, kclMeqNoFrasco, kclMlAdicionar, concTotalMeqL, doseMeqH, doseMeqKgH }, esperado.bruto, caso.id)
    assert.deepEqual(exibirPotassio(r.value), esperado.exibido, caso.id)
    assert.deepEqual(r.value.avisos, [...esperado.avisos], caso.id)
    assert.equal(r.value.kFluidoBaseMeqL, caso.entrada.kFluidoBaseMeqL, caso.id)
    assert.equal(r.value.tetoMeqKgH, 0.5, caso.id)
  }
})

test('potássio: referência dos bloqueios de teto = conta do dono (o motor não devolve esse número)', () => {
  for (const caso of GOLDEN_POTASSIO) {
    if (caso.esperado.status !== 'blocked' || !caso.esperado.referencia) continue
    const { k, w, fluidRate, kFluidoBaseMeqL } = caso.entrada as { k: number; w: number; fluidRate: number; kFluidoBaseMeqL: number }
    const conc = (K_TABELA_5_2.find((l) => k < l.limiteSuperiorExclusivo)?.kclMeqL ?? Number.NaN) + kFluidoBaseMeqL
    assert.ok(Math.abs((conc * fluidRate) / 1000 - caso.esperado.referencia.doseMeqH) < 1e-9, caso.id)
    assert.ok(Math.abs((conc * fluidRate) / (w * 1000) - caso.esperado.referencia.doseMeqKgH) < 1e-9, caso.id)
    assert.ok((conc * fluidRate) / (w * 1000) > K_TETO_MEQ_KG_H, caso.id)
  }
})

test('potássio, D-T2: dose matematicamente igual ao teto não excede, sem tolerância (6 kg, 50 mL/h, 60 mEq/L)', () => {
  // Na ordem anterior, 60 × (50 ÷ 6) ÷ 1000 dava 0,5000000000000001 e bloqueava. O motor
  // multiplica antes de dividir: 60 × 50 ÷ (6 × 1000) = 0,5 exato (decisão do dono: igual não excede).
  assert.equal((60 * (50 / 6)) / 1000, 0.5000000000000001)
  const r = calcularPotassio({ k: 2.3, w: 6, fluidRate: 50, bagSize: 250, kclConc: 2.56, kFluidoBaseMeqL: 0, fosfatoK: 'nao', fosfatoTaxaMmolH: null }, PILOTO)
  assert.equal(r.status, 'ok')
  if (r.status === 'ok') {
    assert.equal(r.value.doseMeqKgH, 0.5)
    assert.equal(exibirPotassio(r.value).doseMeqKgH, '0,500')
  }
  // Outras igualdades exatas com vazão ÷ peso não representável em binário.
  for (const [kclK, w, fluidRate] of [[2.3, 3, 25], [2.3, 12, 100], [1.9, 7, 43.75], [4, 3, 75], [2.8, 9, 112.5]] as const) {
    const ok = calcularPotassio({ k: kclK, w, fluidRate, bagSize: 250, kclConc: 2.56, kFluidoBaseMeqL: 0, fosfatoK: 'nao', fosfatoTaxaMmolH: null }, PILOTO)
    assert.equal(ok.status, 'ok', `${kclK} ${w} ${fluidRate}`)
    if (ok.status === 'ok') assert.equal(ok.value.doseMeqKgH, 0.5, `${kclK} ${w} ${fluidRate}`)
  }
  // Logo acima continua excedendo (o teto não foi relaxado).
  assertBloqueadoSemNumero(calcularPotassio({ k: 2.3, w: 6, fluidRate: 50.01, bagSize: 250, kclConc: 2.56, kFluidoBaseMeqL: 0, fosfatoK: 'nao', fosfatoTaxaMmolH: null }, PILOTO), 'ELE_K_ACIMA_TETO', '50,01')
  assertBloqueadoSemNumero(calcularPotassio({ k: 3.0, w: 10, fluidRate: 180, bagSize: 250, kclConc: 2.56, kFluidoBaseMeqL: 0, fosfatoK: 'nao', fosfatoTaxaMmolH: null }, PILOTO), 'ELE_K_ACIMA_TETO', '0,504')
})

test('potássio: K⁺ ≥ 5,0 bloqueia mesmo com todos os outros campos válidos; 4,99 calcula; fronteira ↓', () => {
  const base = { w: 10, fluidRate: 50, bagSize: 250, kclConc: 2.56, kFluidoBaseMeqL: 0, fosfatoK: 'nao', fosfatoTaxaMmolH: null }
  for (const k of [5, 5.0000001, 6, 8, 1e6]) assertBloqueadoSemNumero(calcularPotassio({ ...base, k }, PILOTO), 'ELE_K_HIPERCALEMIA', String(k))
  assert.equal(calcularPotassio({ ...base, k: 4.99 }, PILOTO).status, 'ok')
  const kcl = (k: number) => {
    const r = calcularPotassio({ ...base, k }, PILOTO)
    return r.status === 'ok' ? r.value.kclMeqL : null
  }
  assert.deepEqual([1.99, 2.0, 2.05, 2.49, 2.5, 2.99, 3.0, 3.49, 3.5, 4.99].map(kcl), [80, 60, 60, 60, 40, 40, 28, 28, 20, 20])
})

test('potássio: K⁺ do fluido-base obrigatório (0 válido) e entradas inválidas com o campo indicado', () => {
  const base = { k: 2.3, w: 10, fluidRate: 50, bagSize: 250, kclConc: 2.56, kFluidoBaseMeqL: 0, fosfatoK: 'nao', fosfatoTaxaMmolH: null }
  assert.equal(calcularPotassio(base, PILOTO).status, 'ok')
  for (const kFluidoBaseMeqL of [null, -1, -0.0001, Number.NaN, Number.POSITIVE_INFINITY]) {
    const r = calcularPotassio({ ...base, kFluidoBaseMeqL }, PILOTO)
    assertBloqueadoSemNumero(r, 'ELE_ENTRADA_INVALIDA', String(kFluidoBaseMeqL))
    if (r.status === 'blocked') assert.deepEqual(r.missingOrInvalidFields, ['kFluidoBaseMeqL'])
  }
  const i01 = GOLDEN_ENTRADAS_INVALIDAS.find((c) => c.id === 'ELE-G-I01')?.valoresInvalidos ?? []
  const i02 = GOLDEN_ENTRADAS_INVALIDAS.find((c) => c.id === 'ELE-G-I02')?.valoresInvalidos ?? []
  for (const campo of ['k', 'w', 'fluidRate', 'bagSize', 'kclConc'] as const) {
    for (const valor of [...i01, ...i02]) {
      const r = calcularPotassio({ ...base, [campo]: valor }, PILOTO)
      assertBloqueadoSemNumero(r, 'ELE_ENTRADA_INVALIDA', `${campo}=${valor}`)
      if (r.status === 'blocked') assert.deepEqual(r.missingOrInvalidFields, [campo])
    }
  }
  // HOMOL-001.2 (AC24 a, KF06): a resposta sobre o fosfato também é obrigatória, sem padrão.
  const todos = calcularPotassio({ k: null, w: null, fluidRate: null, bagSize: null, kclConc: null, kFluidoBaseMeqL: null, fosfatoK: null, fosfatoTaxaMmolH: null }, PILOTO)
  assert.ok(todos.status === 'blocked')
  if (todos.status === 'blocked') assert.deepEqual(todos.missingOrInvalidFields, ['k', 'w', 'fluidRate', 'bagSize', 'kclConc', 'kFluidoBaseMeqL', 'fosfatoK'])
  // Resultado não finito (overflow) vira entrada inválida, nunca número.
  assertBloqueadoSemNumero(calcularPotassio({ ...base, w: 1e308, fluidRate: 1e-300, bagSize: 1e308, kclConc: 1e-308 }, PILOTO), 'ELE_ENTRADA_INVALIDA', 'overflow')
})

test('potássio: aviso de concentração (ELE-K-08) sempre que KCl + fluido-base > 60 mEq/L, estrito, em qualquer faixa; cálculo e teto iguais', () => {
  const base = { w: 10, fluidRate: 50, bagSize: 250, kclConc: 2.56, kFluidoBaseMeqL: 0, fosfatoK: 'nao', fosfatoTaxaMmolH: null }
  const avisos = (k: number, extra: object = {}) => {
    const r = calcularPotassio({ ...base, k, ...extra }, PILOTO)
    return r.status === 'ok' ? r.value.avisos.includes('ELE_K_AVISO_CONCENTRACAO_ACIMA_60_MEQ_L') : null
  }
  // Só KCl: 80 (< 2,0) avisa; 60, 40, 28 e 20 não.
  for (const k of [0.5, 1, 1.5, 1.99]) assert.equal(avisos(k), true, String(k))
  for (const k of [2.0, 2.3, 3, 4.99]) assert.equal(avisos(k), false, String(k))
  // Resposta 10 do dono: o fluido-base conta, em qualquer faixa; 60 exato não avisa (estrito).
  assert.equal(avisos(2.3, { kFluidoBaseMeqL: 10 }), true)
  assert.equal(avisos(2.3, { kFluidoBaseMeqL: 0.000001 }), true)
  assert.equal(avisos(2.8, { kFluidoBaseMeqL: 20 }), false)
  assert.equal(avisos(2.8, { kFluidoBaseMeqL: 20.000000000001 }), true)
  assert.equal(avisos(3.2, { kFluidoBaseMeqL: 32 }), false)
  assert.equal(avisos(3.2, { kFluidoBaseMeqL: 32.01 }), true)
  assert.equal(avisos(4, { kFluidoBaseMeqL: 40 }), false)
  assert.equal(avisos(4, { kFluidoBaseMeqL: 40.1 }), true)
  // 40 + 20,02 em ponto flutuante dá 60,019999999999996; o veredito é do decimal exato (60,02 > 60).
  assert.equal(40 + 20.02, 60.019999999999996)
  // O aviso não muda o cálculo: a dose é a mesma conta com ou sem aviso (K31 sem, K32 com).
  const sem = calcularPotassio({ ...base, k: 2.8, kFluidoBaseMeqL: 20 }, PILOTO)
  const com = calcularPotassio({ ...base, k: 2.8, kFluidoBaseMeqL: 20.02 }, PILOTO)
  assert.ok(sem.status === 'ok' && com.status === 'ok')
  if (sem.status === 'ok' && com.status === 'ok') {
    assert.equal(sem.value.doseMeqKgH, (60 * 50) / (10 * 1000))
    assert.equal(com.value.doseMeqKgH, ((40 + 20.02) * 50) / (10 * 1000))
    assert.equal(sem.value.kclMeqNoFrasco, com.value.kclMeqNoFrasco)
  }
  // Na faixa < 2,0 acima do teto continua bloqueando (o aviso não muda o teto) e o bloqueio não carrega aviso.
  assertBloqueadoSemNumero(calcularPotassio({ ...base, k: 1.9, fluidRate: 63 }, PILOTO), 'ELE_K_ACIMA_TETO', 'K18')
  assertBloqueadoSemNumero(calcularPotassio({ ...base, k: 2.3, kFluidoBaseMeqL: 40, fluidRate: 100 }, PILOTO), 'ELE_K_ACIMA_TETO', '100 mEq/L × 10 mL/kg/h')
})

test('potássio: bloqueio do teto sem números de dose, KCl ou K total; texto do AC13 sem infusão separada', () => {
  assert.equal(ELETROLITOS_MENSAGENS.ELE_K_ACIMA_TETO, 'O esquema passa de 0,5 mEq/kg/h. Revise a vazão ou a dose.')
  for (const proibido of [/infus[ãa]o separada/i, /bomba/i, /seringa/i, /solução separada/i]) {
    for (const texto of Object.values(ELETROLITOS_MENSAGENS)) assert.doesNotMatch(texto, proibido)
  }
  for (const caso of GOLDEN_POTASSIO) {
    if (caso.esperado.status !== 'blocked' || caso.esperado.reasonCode !== 'ELE_K_ACIMA_TETO') continue
    const r = calcularPotassio(caso.entrada, PILOTO)
    assertBloqueadoSemNumero(r, 'ELE_K_ACIMA_TETO', caso.id)
    // O único número da mensagem é o teto (0,5); nenhum número do caso aparece.
    if (r.status === 'blocked') assert.deepEqual(r.userMessage.match(/\d+(?:,\d+)?/g), ['0,5'], caso.id)
  }
})

test('potássio, propriedades: dobrar peso e vazão mantém a dose por kg; K do fluido-base nunca reduz a dose; nada negativo', () => {
  for (const k of [1, 1.9, 2, 2.3, 2.7, 3.2, 4]) {
    for (const w of [1, 2.5, 4.2, 10, 33]) {
      for (const fluidRate of [1, 5, 12.5, 20]) {
        for (const bagSize of motor.BAG_SIZES_ML) {
          const entrada = { k, w, fluidRate, bagSize, kclConc: 2.56, kFluidoBaseMeqL: 0, fosfatoK: 'nao', fosfatoTaxaMmolH: null }
          const r1 = calcularPotassio(entrada, PILOTO)
          const r2 = calcularPotassio({ ...entrada, w: w * 2, fluidRate: fluidRate * 2 }, PILOTO)
          assert.equal(r1.status, r2.status, JSON.stringify(entrada))
          if (r1.status !== 'ok' || r2.status !== 'ok') continue
          assert.ok(Math.abs(r1.value.doseMeqKgH - r2.value.doseMeqKgH) < 1e-12, JSON.stringify(entrada))
          let anterior = r1.value.doseMeqKgH
          for (const kFluidoBaseMeqL of [0.5, 2, 4, 5, 10, 20]) {
            const r = calcularPotassio({ ...entrada, kFluidoBaseMeqL }, PILOTO)
            if (r.status !== 'ok') {
              assert.equal(r.reasonCode, 'ELE_K_ACIMA_TETO')
              break
            }
            assert.ok(r.value.doseMeqKgH >= anterior)
            anterior = r.value.doseMeqKgH
            for (const valor of Object.values(r.value)) if (typeof valor === 'number') assert.ok(valor >= 0)
          }
        }
      }
    }
  }
})

// ─── Bicarbonato ────────────────────────────────────────────────────────────

test('bicarbonato: B01–B10 com igualdade exata; BE com sinal (déficit = |BE|); BE ≥ 0 bloqueia; avisos fixos', () => {
  assert.equal(GOLDEN_BICARBONATO.length, 10)
  for (const caso of GOLDEN_BICARBONATO) {
    const r = calcularBicarbonato(caso.entrada, PILOTO)
    const esperado = caso.esperado
    if (esperado.status === 'blocked') {
      assertBloqueadoSemNumero(r, esperado.reasonCode, caso.id)
      continue
    }
    assert.equal(r.status, 'ok', caso.id)
    if (r.status !== 'ok') continue
    assertVersoes(r, caso.id)
    assert.deepEqual(r.reviewedRuleIds, [...caso.regras], caso.id)
    const { resultadoFormulaMeq, dose25Meq, dose50Meq } = r.value
    assert.deepEqual({ resultadoFormulaMeq, dose25Meq, dose50Meq }, esperado.bruto, caso.id)
    assert.deepEqual(exibirBicarbonato(r.value), esperado.exibido, caso.id)
    assert.deepEqual(r.value.avisos, AVISOS_HC, caso.id)
  }
  for (const pesoKg of [null, 0, -1, Number.NaN]) assertBloqueadoSemNumero(calcularBicarbonato({ baseExcessMeqL: -5, pesoKg }, PILOTO), 'ELE_ENTRADA_INVALIDA', String(pesoKg))
  for (const baseExcessMeqL of [null, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
    const r = calcularBicarbonato({ baseExcessMeqL, pesoKg: 10 }, PILOTO)
    assertBloqueadoSemNumero(r, 'ELE_ENTRADA_INVALIDA', String(baseExcessMeqL))
    if (r.status === 'blocked') assert.deepEqual(r.missingOrInvalidFields, ['baseExcessMeqL'])
  }
  assertBloqueadoSemNumero(calcularBicarbonato({ baseExcessMeqL: -1e308, pesoKg: 1e308 }, PILOTO), 'ELE_ENTRADA_INVALIDA', 'overflow')
})

test('bicarbonato: sinal do BE decidido em decimal exato; zero, −0 e o menor positivo bloqueiam; o menor negativo calcula', () => {
  const be = (baseExcessMeqL: number) => calcularBicarbonato({ baseExcessMeqL, pesoKg: 10 }, PILOTO)
  for (const v of [0, -0, Number.MIN_VALUE, 1e-15, 0.1, 10, 1e300]) {
    const r = be(v)
    assertBloqueadoSemNumero(r, 'ELE_HC_BE_NAO_NEGATIVO', String(v))
    if (r.status === 'blocked') {
      assert.equal(r.userMessage, 'Base excess igual a zero ou positivo: a calculadora não calcula bicarbonato para este valor.')
      assert.deepEqual(r.missingOrInvalidFields, ['baseExcessMeqL'])
    }
  }
  for (const v of [-Number.MIN_VALUE, -1e-15, -0.1, -10]) {
    const r = be(v)
    assert.equal(r.status, 'ok', String(v))
    // déficit = |BE|: o resultado é o mesmo que com o módulo do BE, e nunca negativo.
    if (r.status === 'ok') {
      assert.equal(r.value.resultadoFormulaMeq, BICARBONATO_COEFICIENTE * 10 * -v, String(v))
      assert.ok(r.value.resultadoFormulaMeq >= 0)
    }
  }
})

// ─── Cálcio ─────────────────────────────────────────────────────────────────

test('cálcio: C01–C29 com igualdade exata; volume bruto = dose × peso; exibido truncado em 2 casas (exato); avisos fixos', () => {
  assert.equal(GOLDEN_CALCIO.length, 29)
  for (const caso of GOLDEN_CALCIO) {
    const r = calcularCalcio(caso.entrada, PILOTO)
    const esperado = caso.esperado
    if (esperado.status === 'blocked') {
      assertBloqueadoSemNumero(r, esperado.reasonCode, caso.id)
      continue
    }
    assert.equal(r.status, 'ok', caso.id)
    if (r.status !== 'ok') continue
    assertVersoes(r, caso.id)
    assert.deepEqual(r.reviewedRuleIds, [...caso.regras], caso.id)
    assert.deepEqual(r.value.faixaMlKg, esperado.faixaMlKg, caso.id)
    assert.equal(r.value.volumeMl, esperado.bruto.volumeMl, caso.id)
    assert.equal(exibirVolumeCalcio(r.value), esperado.exibido.volumeMl, caso.id)
    assert.equal(r.value.pesoKg, caso.entrada.pesoKg, caso.id)
    assert.equal(r.value.doseMlKg, caso.entrada.doseMlKg, caso.id)
    assert.equal(r.value.especie, caso.entrada.especie, caso.id)
    assert.equal(r.value.apresentacao, caso.entrada.apresentacao, caso.id)
    assert.equal(r.value.concentracao, '10%', caso.id)
    assert.equal(r.value.sal, caso.entrada.apresentacao === 'gluconato_10' ? 'gluconato de cálcio' : 'cloreto de cálcio', caso.id)
    assert.equal(r.value.caIonizado, caso.entrada.caIonizado, caso.id)
    assert.equal(r.value.caIonizadoUnidade, 'mmol/L', caso.id)
    assert.deepEqual(r.value.avisos, AVISOS_CA, caso.id)
  }
})

test('cálcio: I03 espécie/apresentação fora da lista; ionizado sem corte; limites inclusivos sem arredondar', () => {
  const base = { especie: 'cao', apresentacao: 'gluconato_10', caIonizado: 1, pesoKg: 10, doseMlKg: 1 }
  const i03 = GOLDEN_ENTRADAS_INVALIDAS.find((c) => c.id === 'ELE-G-I03')?.valoresInvalidos ?? []
  for (const valor of i03) {
    const r = calcularCalcio({ ...base, especie: valor }, PILOTO)
    assertBloqueadoSemNumero(r, 'ELE_ENTRADA_INVALIDA', `especie ${valor}`)
    if (r.status === 'blocked') assert.deepEqual(r.missingOrInvalidFields, ['especie'])
    const a = calcularCalcio({ ...base, apresentacao: valor }, PILOTO)
    assertBloqueadoSemNumero(a, 'ELE_CA_PRODUTO_DESCONHECIDO', `apresentacao ${valor}`)
  }
  for (const apresentacao of ['toString', '__proto__', ' ']) assertBloqueadoSemNumero(calcularCalcio({ ...base, apresentacao }, PILOTO), 'ELE_CA_PRODUTO_DESCONHECIDO', String(apresentacao))
  // I06 / C29 (resposta 11): apresentação ou espécie SEM ESCOLHA é entrada obrigatória que falta.
  const i06 = GOLDEN_ENTRADAS_INVALIDAS.find((c) => c.id === 'ELE-G-I06')?.valoresInvalidos ?? []
  assert.deepEqual([...i06], [null, ''])
  for (const vazio of [...i06, undefined]) {
    for (const campo of ['especie', 'apresentacao'] as const) {
      const r = calcularCalcio({ ...base, [campo]: vazio }, PILOTO)
      assertBloqueadoSemNumero(r, 'ELE_ENTRADA_INVALIDA', `${campo} ${String(vazio)}`)
      if (r.status === 'blocked') assert.deepEqual(r.missingOrInvalidFields, [campo])
    }
  }
  const nada = calcularCalcio({ especie: null, apresentacao: null, caIonizado: null, pesoKg: null, doseMlKg: null }, PILOTO)
  assert.ok(nada.status === 'blocked' && nada.reasonCode === 'ELE_ENTRADA_INVALIDA')
  if (nada.status === 'blocked') assert.deepEqual(nada.missingOrInvalidFields, ['especie', 'apresentacao', 'caIonizado', 'pesoKg', 'doseMlKg'])
  for (const caIonizado of [0.01, 0.5, 5, 100]) assert.equal(calcularCalcio({ ...base, caIonizado }, PILOTO).status, 'ok', String(caIonizado))
  for (const campo of ['caIonizado', 'pesoKg', 'doseMlKg'] as const) {
    for (const valor of [null, 0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      const r = calcularCalcio({ ...base, [campo]: valor }, PILOTO)
      assertBloqueadoSemNumero(r, 'ELE_ENTRADA_INVALIDA', `${campo}=${valor}`)
      if (r.status === 'blocked') assert.deepEqual(r.missingOrInvalidFields, [campo])
    }
  }
  assert.equal(calcularCalcio({ ...base, doseMlKg: 1.5 }, PILOTO).status, 'ok')
  assertBloqueadoSemNumero(calcularCalcio({ ...base, doseMlKg: 1.5000001 }, PILOTO), 'ELE_CA_DOSE_FORA_DA_FAIXA', '1,5000001')
  assertBloqueadoSemNumero(calcularCalcio({ ...base, doseMlKg: 0.4999999 }, PILOTO), 'ELE_CA_DOSE_FORA_DA_FAIXA', '0,4999999')
  // Cloreto no gato bloqueia mesmo com dose que caberia na faixa do cão.
  for (const doseMlKg of [0.05, 0.1, 1]) assertBloqueadoSemNumero(calcularCalcio({ ...base, especie: 'gato', apresentacao: 'cloreto_10', doseMlKg }, PILOTO), 'ELE_CA_PRODUTO_PENDENTE', String(doseMlKg))
  assertBloqueadoSemNumero(calcularCalcio({ ...base, pesoKg: 1.5e308, doseMlKg: 1.5 }, PILOTO), 'ELE_ENTRADA_INVALIDA', 'overflow')
})

// ─── Fósforo (Onda F) ───────────────────────────────────────────────────────

test('fósforo: constantes da resposta A e do item 4 da revisão', () => {
  assert.equal(FOSFORO_CORTE_IV_MG_DL, 1.5)
  assert.equal(FOSFORO_CORTE_SEM_CALCULO_MG_DL, 3.0)
  assert.equal(FOSFORO_TAXA_MMOL_KG_H, 0.02)
  assert.equal(FOSFORO_DURACAO_H, 6)
  assert.deepEqual(FOSFORO_FAIXA_PUBLICADA_MMOL_KG_H, [0.01, 0.03])
  assert.equal(ELETROLITOS_MENSAGENS.ELE_P_SEM_CALCULO_IV_ACIMA, MENSAGEM_DONO_FOSFORO_ACIMA)
})

test('fósforo: P01–P08 com igualdade exata (brutos, exibido, avisos, regras, reasonCode)', () => {
  assert.equal(GOLDEN_FOSFORO.length, 8)
  for (const caso of GOLDEN_FOSFORO) {
    const r = calcularFosforoIV(caso.entrada, PILOTO)
    const esperado = caso.esperado
    if (esperado.status === 'blocked') {
      assertBloqueadoSemNumero(r, esperado.reasonCode, caso.id)
      continue
    }
    assert.equal(r.status, 'ok', caso.id)
    if (r.status !== 'ok') continue
    assertVersoes(r, caso.id)
    assert.deepEqual(r.reviewedRuleIds, [...caso.regras], caso.id)
    assert.equal(r.value.taxaMmolKgH, esperado.taxaMmolKgH, caso.id)
    assert.equal(r.value.duracaoH, esperado.duracaoH, caso.id)
    assert.deepEqual({ taxaMmolH: r.value.taxaMmolH, totalMmol: r.value.totalMmol }, esperado.bruto, caso.id)
    assert.deepEqual(exibirFosforo(r.value), esperado.exibido, caso.id)
    assert.deepEqual(r.value.faixaPublicadaMmolKgH, [0.01, 0.03], caso.id)
    assert.deepEqual(r.value.avisos, AVISOS_P, caso.id)
  }
})

test('fósforo: cortes 1,5 e 3,0 (inclusivos para o bloqueio), mensagem exata do dono e entradas inválidas', () => {
  const r = (fosforoSericoMgDl: number | null, pesoKg: number | null = 10) => calcularFosforoIV({ fosforoSericoMgDl, pesoKg }, PILOTO)
  for (const p of [0.1, 1, 1.4, 1.49, 1.4999999]) assert.equal(r(p).status, 'ok', String(p))
  for (const p of [1.5, 1.5000001, 2, 2.9, 2.9999999]) assertBloqueadoSemNumero(r(p), 'ELE_P_SEM_CALCULO_IV', String(p))
  for (const p of [3, 3.0000001, 3.5, 10, 1e6]) {
    const b = r(p)
    assertBloqueadoSemNumero(b, 'ELE_P_SEM_CALCULO_IV_ACIMA', String(p))
    if (b.status === 'blocked') assert.equal(b.userMessage, 'Sem cálculo de reposição intravenosa para este valor.')
  }
  for (const campo of ['fosforoSericoMgDl', 'pesoKg'] as const) {
    for (const valor of [null, 0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      const b = calcularFosforoIV({ fosforoSericoMgDl: 1, pesoKg: 10, [campo]: valor }, PILOTO)
      assertBloqueadoSemNumero(b, 'ELE_ENTRADA_INVALIDA', `${campo}=${valor}`)
      if (b.status === 'blocked') assert.deepEqual(b.missingOrInvalidFields, [campo])
    }
  }
  assertBloqueadoSemNumero(r(1, 1e308 * 10), 'ELE_ENTRADA_INVALIDA', 'peso infinito')
})

test('fósforo, propriedade: nenhuma entrada produz taxa ≠ 0,02 mmol/kg/h; 0,045 não existe; sem produto, nada de mL, K⁺ ou diluição (AC3)', () => {
  for (const p of [0.01, 0.3, 0.5, 0.9, 1, 1.2, 1.49]) {
    for (const pesoKg of [0.5, 1, 2.5, 4.2, 10, 33, 200]) {
      const r = calcularFosforoIV({ fosforoSericoMgDl: p, pesoKg }, PILOTO)
      assert.equal(r.status, 'ok')
      if (r.status !== 'ok') continue
      assert.equal(r.value.taxaMmolKgH, 0.02)
      assert.equal(r.value.taxaMmolH, 0.02 * pesoKg)
      assert.equal(r.value.duracaoH, 6)
      assert.deepEqual(Object.keys(r.value).sort(), ['avisos', 'duracaoH', 'faixaPublicadaMmolKgH', 'taxaMmolH', 'taxaMmolKgH', 'totalMmol'])
      assert.ok(!JSON.stringify(r).includes('0.045'))
    }
  }
})

// ─── Estado (ELE-GER-03) ────────────────────────────────────────────────────

test('estado: o versionado é blocked; com blocked ou suspended TODO golden devolve ELE_SUSPENSO sem número', () => {
  assert.equal(ELETROLITOS_ESTADO, 'blocked')
  for (const estado of [undefined, 'blocked', 'suspended', 'PILOT'] as (EletrolitosEstado | undefined)[]) {
    for (const caso of GOLDEN_POTASSIO) assertBloqueadoSemNumero(calcularPotassio(caso.entrada, estado), 'ELE_SUSPENSO', `${caso.id} ${estado}`)
    for (const caso of GOLDEN_BICARBONATO) assertBloqueadoSemNumero(calcularBicarbonato(caso.entrada, estado), 'ELE_SUSPENSO', `${caso.id} ${estado}`)
    for (const caso of GOLDEN_CALCIO) assertBloqueadoSemNumero(calcularCalcio(caso.entrada, estado), 'ELE_SUSPENSO', `${caso.id} ${estado}`)
    for (const caso of GOLDEN_FOSFORO) assertBloqueadoSemNumero(calcularFosforoIV(caso.entrada, estado), 'ELE_SUSPENSO', `${caso.id} ${estado}`)
  }
  // released calcula igual a pilot.
  const k01 = GOLDEN_POTASSIO[0]
  assert.deepEqual(calcularPotassio(k01.entrada, 'released'), calcularPotassio(k01.entrada, 'pilot'))
})

// ─── Textos (01 §6) ─────────────────────────────────────────────────────────

test('cada mensagem de bloqueio do motor é exatamente o texto do inventário do 01 (TXT-*) com o mesmo reasonCode', () => {
  for (const [reasonCode, texto] of Object.entries(ELETROLITOS_MENSAGENS)) {
    const linha = SPEC.split('\n').find((l) => /^\| TXT-/.test(l) && l.includes(`(\`${reasonCode}\`)`))
    assert.ok(linha, `${reasonCode} sem linha no inventário`)
    assert.ok(linha.includes(`"${texto}"`), `${reasonCode}: texto diferente do inventário`)
    // Só a mensagem do fósforo ≥ 3,0 é texto literal do dono (aprovado); as demais são proposta.
    const estado = reasonCode === 'ELE_P_SEM_CALCULO_IV_ACIMA' ? 'aprovado \\(texto do dono, 2026-12-03\\)' : 'proposta — PENDENTE'
    assert.match(linha, new RegExp(`\\| motor \\| ${estado} \\|$`), reasonCode)
  }
  // Os códigos de aviso do motor existem no inventário (o texto é da interface, Ondas C e F).
  for (const codigo of [...Object.values(motor.K_AVISOS), ...AVISOS_HC, ...AVISOS_CA, ...Object.values(motor.P_AVISOS)]) {
    assert.ok(SPEC.includes(`(\`${codigo}\``), `${codigo} sem texto no inventário`)
  }
})
