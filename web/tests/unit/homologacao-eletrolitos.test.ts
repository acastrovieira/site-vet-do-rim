// HOMOL-001 AC11–AC13, AC15 e ELE-GER-01..03: golden cases do motor `eletrolitos-1.0.0`
// (`src/lib/reposicao-eletrolitica-calculator.ts`) contra a fixture assinável
// (`support/homologacao/eletrolitos.golden.ts`, mesma tabela do artefato 04).
//
// Igualdade EXATA dos brutos (sem tolerância) e do texto exibido pela formatação proposta
// (01 §4). `blocked` não carrega número. Os casos rodam com o estado `pilot` passado pelo teste;
// com o estado versionado (`blocked`) ou `suspended`, TODO caso devolve `ELE_SUSPENSO`.
// Fósforo (P01–P08): exigido assim que `calcularFosforoIV` existir (Onda F).
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

import { ELETROLITOS_ESTADO, type EletrolitosEstado } from '../../src/lib/clinical/eletrolitos-state.ts'
import { ELETROLITOS_ENGINE_VERSION, ELETROLITOS_SOURCE_SET_VERSION } from '../../src/lib/clinical/eletrolitos-versions.ts'
import { exibirBicarbonato, exibirPotassio, exibirVolumeCalcio } from '../../src/lib/forms/eletrolitos-form.ts'
import * as motor from '../../src/lib/reposicao-eletrolitica-calculator.ts'
import {
  BICARBONATO_COEFICIENTE,
  BICARBONATO_FRACOES,
  CALCIO_FAIXAS_INICIAIS_ML_KG,
  CALCIO_IONIZADO_UNIDADE,
  ELETROLITOS_MENSAGENS,
  K_HIPERCALEMIA_BLOQUEIO_MEQ_L,
  K_TABELA_5_2,
  K_TETO_MEQ_KG_H,
  calcularBicarbonato,
  calcularCalcio,
  calcularPotassio,
} from '../../src/lib/reposicao-eletrolitica-calculator.ts'
import {
  GOLDEN_BICARBONATO,
  GOLDEN_CALCIO,
  GOLDEN_ENTRADAS_INVALIDAS,
  GOLDEN_FOSFORO,
  GOLDEN_POTASSIO,
} from './support/homologacao/eletrolitos.golden.ts'

const PILOTO: EletrolitosEstado = 'pilot'
const SPEC = readFileSync(resolve(import.meta.dirname, '../../../docs/clinical/eletrolitos/01-especificacao-clinica.md'), 'utf8')

const AVISOS_HC = ['ELE_HC_AVISO_FRACAO_LENTAMENTE', 'ELE_HC_AVISO_GASOMETRIA_30_MIN']
const AVISOS_CA = ['ELE_CA_AVISO_INTERPRETAR_IONIZADO', 'ELE_CA_AVISO_CALCIO_TOTAL', 'ELE_CA_AVISO_ECG', 'ELE_CA_AVISO_SO_ADMINISTRACAO_INICIAL']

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
  assert.equal(BICARBONATO_COEFICIENTE, 0.3)
  assert.deepEqual(BICARBONATO_FRACOES, [0.25, 0.5])
  assert.deepEqual(CALCIO_FAIXAS_INICIAIS_ML_KG, { cao: { gluconato_10: [0.5, 1.5], cloreto_10: [0.05, 0.1] }, gato: { gluconato_10: [1.0, 1.5] } })
  assert.equal(CALCIO_IONIZADO_UNIDADE, 'PENDENTE')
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
  assert.deepEqual(Object.keys(motor).filter((k) => /magnes|fosfat|Legado/i.test(k)), [])
})

// ─── Potássio ───────────────────────────────────────────────────────────────

test('potássio: K01–K30 com igualdade exata (brutos, exibido, avisos, regras, reasonCode)', () => {
  assert.equal(GOLDEN_POTASSIO.length, 30)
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
  const r = calcularPotassio({ k: 2.3, w: 6, fluidRate: 50, bagSize: 250, kclConc: 2.56, kFluidoBaseMeqL: 0 }, PILOTO)
  assert.equal(r.status, 'ok')
  if (r.status === 'ok') {
    assert.equal(r.value.doseMeqKgH, 0.5)
    assert.equal(exibirPotassio(r.value).doseMeqKgH, '0,500')
  }
  // Outras igualdades exatas com vazão ÷ peso não representável em binário.
  for (const [kclK, w, fluidRate] of [[2.3, 3, 25], [2.3, 12, 100], [1.9, 7, 43.75], [4, 3, 75], [2.8, 9, 112.5]] as const) {
    const ok = calcularPotassio({ k: kclK, w, fluidRate, bagSize: 250, kclConc: 2.56, kFluidoBaseMeqL: 0 }, PILOTO)
    assert.equal(ok.status, 'ok', `${kclK} ${w} ${fluidRate}`)
    if (ok.status === 'ok') assert.equal(ok.value.doseMeqKgH, 0.5, `${kclK} ${w} ${fluidRate}`)
  }
  // Logo acima continua excedendo (o teto não foi relaxado).
  assertBloqueadoSemNumero(calcularPotassio({ k: 2.3, w: 6, fluidRate: 50.01, bagSize: 250, kclConc: 2.56, kFluidoBaseMeqL: 0 }, PILOTO), 'ELE_K_ACIMA_TETO', '50,01')
  assertBloqueadoSemNumero(calcularPotassio({ k: 3.0, w: 10, fluidRate: 180, bagSize: 250, kclConc: 2.56, kFluidoBaseMeqL: 0 }, PILOTO), 'ELE_K_ACIMA_TETO', '0,504')
})

test('potássio: K⁺ ≥ 5,0 bloqueia mesmo com todos os outros campos válidos; 4,99 calcula; fronteira ↓', () => {
  const base = { w: 10, fluidRate: 50, bagSize: 250, kclConc: 2.56, kFluidoBaseMeqL: 0 }
  for (const k of [5, 5.0000001, 6, 8, 1e6]) assertBloqueadoSemNumero(calcularPotassio({ ...base, k }, PILOTO), 'ELE_K_HIPERCALEMIA', String(k))
  assert.equal(calcularPotassio({ ...base, k: 4.99 }, PILOTO).status, 'ok')
  const kcl = (k: number) => {
    const r = calcularPotassio({ ...base, k }, PILOTO)
    return r.status === 'ok' ? r.value.kclMeqL : null
  }
  assert.deepEqual([1.99, 2.0, 2.05, 2.49, 2.5, 2.99, 3.0, 3.49, 3.5, 4.99].map(kcl), [80, 60, 60, 60, 40, 40, 28, 28, 20, 20])
})

test('potássio: K⁺ do fluido-base obrigatório (0 válido) e entradas inválidas com o campo indicado', () => {
  const base = { k: 2.3, w: 10, fluidRate: 50, bagSize: 250, kclConc: 2.56, kFluidoBaseMeqL: 0 }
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
  const todos = calcularPotassio({ k: null, w: null, fluidRate: null, bagSize: null, kclConc: null, kFluidoBaseMeqL: null }, PILOTO)
  assert.ok(todos.status === 'blocked')
  if (todos.status === 'blocked') assert.deepEqual(todos.missingOrInvalidFields, ['k', 'w', 'fluidRate', 'bagSize', 'kclConc', 'kFluidoBaseMeqL'])
  // Resultado não finito (overflow) vira entrada inválida, nunca número.
  assertBloqueadoSemNumero(calcularPotassio({ ...base, w: 1e308, fluidRate: 1e-300, bagSize: 1e308, kclConc: 1e-308 }, PILOTO), 'ELE_ENTRADA_INVALIDA', 'overflow')
})

test('potássio: aviso de concentração (ELE-K-08) só na faixa < 2,0; cálculo e teto iguais com ou sem aviso', () => {
  const base = { w: 10, fluidRate: 50, bagSize: 250, kclConc: 2.56, kFluidoBaseMeqL: 0 }
  const avisos = (k: number, extra: object = {}) => {
    const r = calcularPotassio({ ...base, k, ...extra }, PILOTO)
    return r.status === 'ok' ? r.value.avisos.includes('ELE_K_AVISO_CONCENTRACAO_ACIMA_60_MEQ_L') : null
  }
  for (const k of [0.5, 1, 1.5, 1.99]) assert.equal(avisos(k), true, String(k))
  for (const k of [2.0, 2.3, 3, 4.99]) assert.equal(avisos(k), false, String(k))
  // Pergunta 16 (padrão): K total > 60 só pelo fluido-base, fora da faixa < 2,0, não avisa.
  assert.equal(avisos(2.3, { kFluidoBaseMeqL: 10 }), false)
  // Na faixa < 2,0 acima do teto continua bloqueando (o aviso não muda o teto).
  assertBloqueadoSemNumero(calcularPotassio({ ...base, k: 1.9, fluidRate: 63 }, PILOTO), 'ELE_K_ACIMA_TETO', 'K18')
})

test('potássio, propriedades: dobrar peso e vazão mantém a dose por kg; K do fluido-base nunca reduz a dose; nada negativo', () => {
  for (const k of [1, 1.9, 2, 2.3, 2.7, 3.2, 4]) {
    for (const w of [1, 2.5, 4.2, 10, 33]) {
      for (const fluidRate of [1, 5, 12.5, 20]) {
        for (const bagSize of motor.BAG_SIZES_ML) {
          const entrada = { k, w, fluidRate, bagSize, kclConc: 2.56, kFluidoBaseMeqL: 0 }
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

test('bicarbonato: B01–B08 com igualdade exata; déficit ≤ 0 bloqueia; avisos fixos', () => {
  assert.equal(GOLDEN_BICARBONATO.length, 8)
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
  for (const pesoKg of [null, 0, -1, Number.NaN]) assertBloqueadoSemNumero(calcularBicarbonato({ deficitBaseMeqL: 5, pesoKg }, PILOTO), 'ELE_ENTRADA_INVALIDA', String(pesoKg))
  assertBloqueadoSemNumero(calcularBicarbonato({ deficitBaseMeqL: 1e308, pesoKg: 1e308 }, PILOTO), 'ELE_ENTRADA_INVALIDA', 'overflow')
})

// ─── Cálcio ─────────────────────────────────────────────────────────────────

test('cálcio: C01–C17 com igualdade exata; volume bruto = dose × peso; exibição PENDENTE; avisos fixos', () => {
  assert.equal(GOLDEN_CALCIO.length, 17)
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
    assert.equal(exibirVolumeCalcio(), esperado.exibido.volumeMl, caso.id)
    assert.equal(r.value.especie, caso.entrada.especie, caso.id)
    assert.equal(r.value.apresentacao, caso.entrada.apresentacao, caso.id)
    assert.equal(r.value.concentracao, '10%', caso.id)
    assert.equal(r.value.sal, caso.entrada.apresentacao === 'gluconato_10' ? 'gluconato de cálcio' : 'cloreto de cálcio', caso.id)
    assert.equal(r.value.caIonizado, caso.entrada.caIonizado, caso.id)
    assert.equal(r.value.caIonizadoUnidade, 'PENDENTE', caso.id)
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
  for (const apresentacao of [null, 'toString', '__proto__']) assertBloqueadoSemNumero(calcularCalcio({ ...base, apresentacao }, PILOTO), 'ELE_CA_PRODUTO_DESCONHECIDO', String(apresentacao))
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

test('fósforo: P01–P08 exigidos assim que calcularFosforoIV existir (Onda F); até lá, nenhuma função de fósforo', () => {
  assert.equal(GOLDEN_FOSFORO.length, 8)
  if (!('calcularFosforoIV' in motor)) {
    assert.deepEqual(Object.keys(motor).filter((k) => /fosfor/i.test(k)), [])
    return
  }
  assert.fail('calcularFosforoIV existe: escreva aqui a suíte P01–P08 (Onda F)')
})

// ─── Estado (ELE-GER-03) ────────────────────────────────────────────────────

test('estado: o versionado é blocked; com blocked ou suspended TODO golden devolve ELE_SUSPENSO sem número', () => {
  assert.equal(ELETROLITOS_ESTADO, 'blocked')
  for (const estado of [undefined, 'blocked', 'suspended', 'PILOT'] as (EletrolitosEstado | undefined)[]) {
    for (const caso of GOLDEN_POTASSIO) assertBloqueadoSemNumero(calcularPotassio(caso.entrada, estado), 'ELE_SUSPENSO', `${caso.id} ${estado}`)
    for (const caso of GOLDEN_BICARBONATO) assertBloqueadoSemNumero(calcularBicarbonato(caso.entrada, estado), 'ELE_SUSPENSO', `${caso.id} ${estado}`)
    for (const caso of GOLDEN_CALCIO) assertBloqueadoSemNumero(calcularCalcio(caso.entrada, estado), 'ELE_SUSPENSO', `${caso.id} ${estado}`)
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
    assert.match(linha, /\| motor \| proposta — PENDENTE \|$/, reasonCode)
  }
  // Os códigos de aviso do motor existem no inventário (o texto é da interface, Onda C).
  for (const codigo of [...Object.values(motor.K_AVISOS), ...AVISOS_HC, ...AVISOS_CA]) {
    assert.ok(SPEC.includes(`(\`${codigo}\``), `${codigo} sem texto no inventário`)
  }
})
