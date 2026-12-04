// HOMOL-001 AC14 (d, e): delta entre a linha de base congelada (`eletrolitos.cases.ts`, código
// antigo, hoje em `reposicao-eletrolitica-legado.ts`) e o motor novo `eletrolitos-1.1.0`.
//
// O que é comparado: os 39 casos de POTÁSSIO da linha de base, executados no motor novo com
// `kFluidoBaseMeqL = 0` e o estado `pilot` (só aqui; o estado versionado continua `blocked`).
// Campos comparáveis, na precisão de exibição do 01 §4 (AC1): KCl no frasco (mEq, 1 casa) e
// (mL, 2 casas), concentração do KCl em mEq/L (`kclConcInBag × 1000`, 2 casas), dose em mEq/h e
// mEq/kg/h (3 casas) e o "excede" (`> 0,5` nos dois códigos). Cada caso é "igual" ou está numa
// classe explícita: P1 (K⁺ ≥ 5,0), TETO-BLOQUEIO (`exceedsLimit: true` → `ELE_K_ACIMA_TETO`,
// padrão da pergunta 1), D-T1a (entrada inválida → `blocked` com mensagem) ou ORDEM-D-T2
// (mudança só de ponto flutuante pela ordem das operações do dono). Caso sem classe reprova.
// ORDEM-D-T2 ficou VAZIA: o único caso (6 kg, 50 mL/h) voltou a "igual" depois que o motor
// passou a multiplicar antes de dividir (decisão do dono "igual ao teto não excede", K15/K17).
//
// Campos que DEIXAM DE EXISTIR em todo resultado do motor novo (revisão do dono, item 1; P3
// revogada): `safeFluidRate`, `safeKclMlToAdd` e `row.maxRate` (e com eles `row.kcl250`). O
// rótulo da faixa também muda de texto (ex.: "2,0 – 2,5" → "2,1–2,5", como impresso na tabela
// 5-2), por isso não é campo comparável.
//
// Não comparáveis (AC14 e): os 15 casos de bicarbonato e os 13 de cálcio têm entrada que não
// existe mais (HCO₃⁻ medido + alvo; cálcio sem espécie nem ionizado). Ficam em SUBSTITUIDO e
// são cobertos pelos golden B01–B10 e C01–C29; continuam executando contra o legado em
// `caracterizacao-eletrolitos.test.ts`.
import assert from 'node:assert/strict'
import test from 'node:test'

import { calcularPotassio } from '../../src/lib/reposicao-eletrolitica-calculator.ts'
import { CASOS_BICARBONATO, CASOS_CALCIO, CASOS_POTASSIO } from './support/characterization/eletrolitos.cases.ts'
import { GOLDEN_BICARBONATO, GOLDEN_CALCIO } from './support/homologacao/eletrolitos.golden.ts'

type Classe = 'P1' | 'TETO-BLOQUEIO' | 'D-T1a' | 'ORDEM-D-T2'

/** Casos que mudam, com a classe e o reasonCode esperado do motor novo. */
export const MUDOU: Readonly<Record<string, { classe: Classe; reasonCode: string; porque: string }>> = {
  'K⁺ 5 mEq/L': { classe: 'P1', reasonCode: 'ELE_K_HIPERCALEMIA', porque: 'K⁺ ≥ 5,0 bloqueia (P1)' },
  'K⁺ 5,5 mEq/L': { classe: 'P1', reasonCode: 'ELE_K_HIPERCALEMIA', porque: 'K⁺ ≥ 5,0 bloqueia (P1)' },
  'K⁺ 7,5 mEq/L': { classe: 'P1', reasonCode: 'ELE_K_HIPERCALEMIA', porque: 'K⁺ ≥ 5,0 bloqueia (P1)' },
  'K⁺ 98,99 mEq/L': { classe: 'P1', reasonCode: 'ELE_K_HIPERCALEMIA', porque: 'K⁺ ≥ 5,0 bloqueia (P1)' },
  'K⁺ 99 mEq/L': { classe: 'P1', reasonCode: 'ELE_K_HIPERCALEMIA', porque: 'K⁺ ≥ 5,0 bloqueia (P1)' },
  'K⁺ 120 mEq/L': { classe: 'P1', reasonCode: 'ELE_K_HIPERCALEMIA', porque: 'K⁺ ≥ 5,0 bloqueia (P1)' },
  '1ª faixa, logo acima de 0,5 (8 kg, 51 mL/h)': { classe: 'TETO-BLOQUEIO', reasonCode: 'ELE_K_ACIMA_TETO', porque: 'excedia → bloqueio sem dose (pergunta 1)' },
  '2ª faixa, acima de 0,5 (5 kg, 100 mL/h)': { classe: 'TETO-BLOQUEIO', reasonCode: 'ELE_K_ACIMA_TETO', porque: 'excedia → bloqueio sem dose (pergunta 1)' },
  '5ª faixa, acima de 0,5 (1 kg, 500 mL/h)': { classe: 'TETO-BLOQUEIO', reasonCode: 'ELE_K_ACIMA_TETO', porque: 'excedia → bloqueio sem dose (pergunta 1)' },
  'K⁺ negativo (-1) cai na 1ª faixa': { classe: 'D-T1a', reasonCode: 'ELE_ENTRADA_INVALIDA', porque: 'antes calculava na 1ª faixa' },
  'guarda: K⁺ 0': { classe: 'D-T1a', reasonCode: 'ELE_ENTRADA_INVALIDA', porque: 'antes nada acontecia na tela' },
  'guarda: K⁺ ausente (NaN)': { classe: 'D-T1a', reasonCode: 'ELE_ENTRADA_INVALIDA', porque: 'antes nada acontecia na tela' },
  'guarda: peso 0': { classe: 'D-T1a', reasonCode: 'ELE_ENTRADA_INVALIDA', porque: 'antes nada acontecia na tela' },
  'guarda: peso ausente': { classe: 'D-T1a', reasonCode: 'ELE_ENTRADA_INVALIDA', porque: 'antes nada acontecia na tela' },
  'guarda: taxa 0': { classe: 'D-T1a', reasonCode: 'ELE_ENTRADA_INVALIDA', porque: 'antes nada acontecia na tela' },
  'guarda: taxa ausente': { classe: 'D-T1a', reasonCode: 'ELE_ENTRADA_INVALIDA', porque: 'antes nada acontecia na tela' },
  'guarda: frasco 0': { classe: 'D-T1a', reasonCode: 'ELE_ENTRADA_INVALIDA', porque: 'antes nada acontecia na tela' },
  'guarda: frasco ausente': { classe: 'D-T1a', reasonCode: 'ELE_ENTRADA_INVALIDA', porque: 'antes nada acontecia na tela' },
  'KCl ausente: sem guarda, resultados NaN': { classe: 'D-T1a', reasonCode: 'ELE_ENTRADA_INVALIDA', porque: 'antes mostrava NaN' },
  'peso negativo: taxa por kg negativa, sem alerta': { classe: 'D-T1a', reasonCode: 'ELE_ENTRADA_INVALIDA', porque: 'antes mostrava dose negativa' },
}

/** Nomes escritos à mão (não derivados da fixture): nenhum caso some nem entra em silêncio. */
const NOMES_BICARBONATO = [
  'alvo vazio usa 14', 'alvo 0 usa 14 (operador ||)', 'alvo 18', 'alvo igual ao medido: bloqueado', 'alvo menor que o medido: bloqueado',
  'medido decimal no texto do bloqueio', 'arredondamentos a 1 casa (7,5 mEq/L, 12,3 kg, alvo 15)', 'arredondamentos a 1 casa (9,7 mEq/L, 3,3 kg, alvo 14)',
  'guarda: medido 0', 'guarda: medido ausente', 'guarda: peso 0', 'guarda: peso ausente', 'peso negativo: déficit e doses negativas',
  'alvo negativo: bloqueado', 'peso alto (200 kg): arredondamento sem esconder o fator 0,3',
]
const NOMES_CALCIO = [
  'gluconato 10 kg, 1 mL/kg', 'cloreto 10 kg, 0,15 mL/kg', 'produto desconhecido cai em cloreto', 'produto ausente cai em cloreto',
  'arredondamentos: gluconato 7,3 kg, 1,35 mL/kg', 'arredondamentos: cloreto 3,3 kg, 0,15 mL/kg', 'peso alto: gluconato 200 kg, 1,5 mL/kg',
  'peso alto: cloreto 200 kg, 0,2 mL/kg', 'guarda: dose 0', 'guarda: dose ausente', 'guarda: peso 0', 'guarda: peso ausente', 'dose negativa: volume negativo',
]

/** Casos antigos não comparáveis, substituídos por golden (revisão do dono, itens 2 e 3). */
export const SUBSTITUIDO: readonly { modulo: 'bicarbonato' | 'calcio'; nome: string; regra: string }[] = [
  ...NOMES_BICARBONATO.map((nome) => ({ modulo: 'bicarbonato' as const, nome, regra: 'entrada antiga HCO₃⁻ medido + alvo; nova: base excess com sinal, déficit = |BE|; antes: déficit de base (revisão, item 2) → golden B01–B08' })),
  ...NOMES_CALCIO.map((nome) => ({ modulo: 'calcio' as const, nome, regra: 'entrada antiga sem espécie nem cálcio ionizado (revisão, item 3) → golden C01–C17' })),
]

type Antigo = {
  kclMeqPerBag: number
  kclMlToAdd: number
  kclConcInBag: number
  deliveryRateMeqH: number
  deliveryRatePerKg: number
  exceedsLimit: boolean
  safeFluidRate: number
  safeKclMlToAdd: number
  row: { maxRate: number }
}

const f = (x: number, casas: number) => x.toFixed(casas)
const comparavelAntigo = (o: Antigo) =>
  [f(o.kclMeqPerBag, 1), f(o.kclMlToAdd, 2), f(o.kclConcInBag * 1000, 2), f(o.deliveryRateMeqH, 3), f(o.deliveryRatePerKg, 3), String(o.exceedsLimit)]

function rodar(entrada: (typeof CASOS_POTASSIO)[number]['entrada']) {
  return calcularPotassio(
    { k: entrada.kSerum, w: entrada.weight, fluidRate: entrada.fluidRate, bagSize: entrada.bagSize, kclConc: entrada.kclConc, kFluidoBaseMeqL: 0, fosfatoK: 'nao', fosfatoTaxaMmolH: null },
    'pilot',
  )
}

test('AC14 d: os 39 casos de potássio são "igual" ou mudam com classe explícita; sem caso sem classe', () => {
  assert.equal(CASOS_POTASSIO.length, 39)
  const iguais: string[] = []
  const semClasse: string[] = []
  for (const caso of CASOS_POTASSIO) {
    const r = rodar(caso.entrada)
    const antigo = caso.esperado as Antigo | null
    const mudou = MUDOU[caso.nome]
    if (r.status === 'ok' && antigo !== null) {
      const novo = [f(r.value.kclMeqNoFrasco, 1), f(r.value.kclMlAdicionar, 2), f(r.value.concTotalMeqL, 2), f(r.value.doseMeqH, 3), f(r.value.doseMeqKgH, 3), 'false']
      if (JSON.stringify(novo) === JSON.stringify(comparavelAntigo(antigo))) {
        assert.equal(mudou, undefined, `${caso.nome}: igual, mas listado em MUDOU`)
        iguais.push(caso.nome)
        continue
      }
    }
    if (!mudou) {
      semClasse.push(caso.nome)
      continue
    }
    assert.equal(r.status, 'blocked', caso.nome)
    if (r.status === 'blocked') assert.equal(r.reasonCode, mudou.reasonCode, caso.nome)
    if (mudou.classe === 'TETO-BLOQUEIO') assert.equal(antigo?.exceedsLimit, true, caso.nome)
    if (mudou.classe === 'P1') assert.ok((caso.entrada.kSerum ?? 0) >= 5, caso.nome)
    if (mudou.classe === 'ORDEM-D-T2') assert.equal(antigo?.exceedsLimit, false, caso.nome)
  }
  assert.deepEqual(semClasse, [])
  // Nenhuma entrada de MUDOU sobra (todas apontam para casos existentes).
  const nomes = new Set(CASOS_POTASSIO.map((c) => c.nome))
  assert.deepEqual(Object.keys(MUDOU).filter((nome) => !nomes.has(nome)), [])
  // Contagem por classe (o que o dono assina no 01 §7.2).
  const porClasse: Record<string, number> = {}
  for (const { classe } of Object.values(MUDOU)) porClasse[classe] = (porClasse[classe] ?? 0) + 1
  assert.deepEqual({ igual: iguais.length, ...porClasse }, { igual: 19, P1: 6, 'TETO-BLOQUEIO': 3, 'D-T1a': 11 })
  // ORDEM-D-T2 resolvido (decisão do dono "igual ao teto não excede"; aritmética reordenada,
  // multiplicar antes de dividir, sem tolerância): o caso de 6 kg / 50 mL/h voltou a "igual".
  assert.ok(iguais.includes('2ª faixa, taxa 0,5 por escrito (6 kg, 50 mL/h)'))
})

test('AC14 d: safeFluidRate, safeKclMlToAdd e row.maxRate existiam na linha de base e não existem no motor novo', () => {
  const antigos = CASOS_POTASSIO.map((c) => c.esperado as Antigo | null).filter((o): o is Antigo => o !== null)
  assert.ok(antigos.length > 0)
  for (const o of antigos) {
    assert.equal(typeof o.safeFluidRate, 'number')
    assert.equal(typeof o.safeKclMlToAdd, 'number')
    assert.equal(typeof o.row.maxRate, 'number')
  }
  for (const caso of CASOS_POTASSIO) {
    const r = rodar(caso.entrada)
    if (r.status !== 'ok') continue
    const chaves = JSON.stringify(r.value)
    for (const campo of ['safeFluidRate', 'safeKclMlToAdd', 'maxRate', 'kcl250', 'row']) assert.ok(!chaves.includes(`"${campo}"`), `${caso.nome}: ${campo}`)
  }
})

test('AC14 e: SUBSTITUIDO é exatamente bicarbonato (15) + cálcio (13); golden B01–B10 e C01–C29 existem', () => {
  assert.equal(CASOS_BICARBONATO.length, 15)
  assert.equal(CASOS_CALCIO.length, 13)
  assert.equal(SUBSTITUIDO.length, 28)
  assert.deepEqual(SUBSTITUIDO.filter((c) => c.modulo === 'bicarbonato').map((c) => c.nome), CASOS_BICARBONATO.map((c) => c.nome))
  assert.deepEqual(SUBSTITUIDO.filter((c) => c.modulo === 'calcio').map((c) => c.nome), CASOS_CALCIO.map((c) => c.nome))
  assert.deepEqual(GOLDEN_BICARBONATO.map((c) => c.id), Array.from({ length: 10 }, (_, i) => `ELE-G-B${String(i + 1).padStart(2, '0')}`))
  assert.deepEqual(GOLDEN_CALCIO.map((c) => c.id), Array.from({ length: 29 }, (_, i) => `ELE-G-C${String(i + 1).padStart(2, '0')}`))
})
