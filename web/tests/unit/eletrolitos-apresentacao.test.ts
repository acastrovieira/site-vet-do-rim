// HOMOL-001, Ondas C e F (AC19, AC21, AC32 c): apresentação da Reposição Eletrolítica, pura
// (`src/lib/clinical/eletrolitos-apresentacao.ts`), sem DOM.
//
// - Cada texto da interface é EXATAMENTE o texto do inventário do 01 §6, com o mesmo ID, e está
//   como `proposta — PENDENTE` (o único aprovado é a mensagem do dono para P ≥ 3,0, do motor).
// - Cada aviso do motor tem texto; nenhum some em silêncio.
// - Para todos os golden (estado `pilot` passado pelo teste), a tela mostra os textos exibidos da
//   fixture (assinável), os avisos fixos e as versões; `blocked` mostra só a mensagem do motor.
// - O volume do cálcio não vira número (pergunta 6b).
// - Qualquer mudança de entrada ou de módulo limpa o resultado.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

import {
  TEXTOS_INTERFACE,
  TEXTO_DO_AVISO,
  apresentarBicarbonato,
  apresentarCalcio,
  apresentarFosforo,
  apresentarPotassio,
  proximoResultado,
  rotuloCalcioIonizado,
  textoDoAviso,
  type Apresentacao,
} from '../../src/lib/clinical/eletrolitos-apresentacao.ts'
import { ELETROLITOS_ENGINE_VERSION, ELETROLITOS_SOURCE_SET_VERSION } from '../../src/lib/clinical/eletrolitos-versions.ts'
import { exibirVolumeCalcio } from '../../src/lib/forms/eletrolitos-form.ts'
import {
  CALCIO_IONIZADO_UNIDADE,
  CA_AVISOS,
  ELETROLITOS_MENSAGENS,
  HC_AVISOS,
  K_AVISOS,
  P_AVISOS,
  calcularBicarbonato,
  calcularCalcio,
  calcularFosforoIV,
  calcularPotassio,
} from '../../src/lib/reposicao-eletrolitica-calculator.ts'
import { GOLDEN_BICARBONATO, GOLDEN_CALCIO, GOLDEN_FOSFORO, GOLDEN_POTASSIO } from './support/homologacao/eletrolitos.golden.ts'

const SPEC = readFileSync(resolve(import.meta.dirname, '../../../docs/clinical/eletrolitos/01-especificacao-clinica.md'), 'utf8')
const VERSOES = `Versão do motor: ${ELETROLITOS_ENGINE_VERSION} · Conjunto de fontes: ${ELETROLITOS_SOURCE_SET_VERSION}`

function linhaDoInventario(id: string): string | undefined {
  return SPEC.split('\n').find((l) => l.startsWith(`| ${id} |`))
}

test('cada texto da interface é o texto do inventário do 01 §6 (mesmo ID), como proposta — PENDENTE (exceto o texto do dono TXT-CA-12)', () => {
  for (const [id, texto] of Object.entries(TEXTOS_INTERFACE)) {
    const linha = linhaDoInventario(id)
    assert.ok(linha, `${id} sem linha no inventário`)
    assert.ok(linha.includes(`"${texto}"`), `${id}: texto diferente do inventário`)
    // Único texto da interface escrito pelo dono e aprovado literalmente: o tempo de infusão do
    // BSAVA (TXT-CA-12, HOMOL-001.2, AC23; estado `aprovado (texto do dono, 2026-12-03)`).
    if (id === 'TXT-CA-12') assert.match(linha, /\| aprovado \(texto do dono, 2026-12-03\) \|$/, id)
    else assert.match(linha, /\| proposta — PENDENTE \|$/, id)
  }
  // Todo texto de interface vigente do 01 existe no código, na mesma ordem (nenhum órfão); os
  // `removido` (TXT-UI-36, volume "PENDENTE", resposta 3) não existem mais no código.
  const linhasUi = SPEC.split('\n').filter((l) => /^\| TXT-UI-\d{2} \|/.test(l))
  const vigentes = linhasUi.filter((l) => !/\| removido \|$/.test(l)).map((l) => l.split('|')[1].trim())
  assert.deepEqual(vigentes, Object.keys(TEXTOS_INTERFACE).filter((id) => id.startsWith('TXT-UI-')))
  const removidos = linhasUi.filter((l) => /\| removido \|$/.test(l)).map((l) => l.split('|')[1].trim())
  assert.deepEqual(removidos, ['TXT-UI-36'])
  assert.ok(!Object.values(TEXTOS_INTERFACE).some((t) => t.includes('PENDENTE')), 'texto PENDENTE na tela')
})

test('todo aviso do motor tem texto (e só eles); código desconhecido é erro', () => {
  const codigos = [...Object.values(K_AVISOS), ...Object.values(HC_AVISOS), ...Object.values(CA_AVISOS), ...Object.values(P_AVISOS)]
  assert.deepEqual(Object.keys(TEXTO_DO_AVISO).sort(), [...codigos].sort())
  for (const codigo of codigos) {
    const linha = SPEC.split('\n').find((l) => /^\| TXT-/.test(l) && l.includes(`(\`${codigo}\``))
    assert.ok(linha, `${codigo} sem linha no inventário`)
    assert.ok(linha.includes(`"${textoDoAviso(codigo)}"`), `${codigo}: texto diferente do inventário`)
  }
  assert.throws(() => textoDoAviso('ELE_X_AVISO_INVENTADO'), /aviso sem texto no inventário/)
})

function assertOk(a: Apresentacao, id: string): asserts a is Extract<Apresentacao, { status: 'ok' }> {
  assert.equal(a.status, 'ok', id)
}

function assertBloqueio(a: Apresentacao, reasonCode: keyof typeof ELETROLITOS_MENSAGENS, id: string) {
  assert.deepEqual(a, { status: 'blocked', titulo: 'Sem resultado', mensagem: ELETROLITOS_MENSAGENS[reasonCode] }, id)
}

test('potássio: K01–K30 na tela com os textos exibidos da fixture, P2, infusões, ELE-K-08 e o teto (TXT-K-10)', () => {
  for (const caso of GOLDEN_POTASSIO) {
    const a = apresentarPotassio(calcularPotassio(caso.entrada, 'pilot'))
    if (caso.esperado.status === 'blocked') {
      assertBloqueio(a, caso.esperado.reasonCode as keyof typeof ELETROLITOS_MENSAGENS, caso.id)
      continue
    }
    assertOk(a, caso.id)
    const e = caso.esperado.exibido
    assert.deepEqual(a.linhas, [
      { rotulo: 'Faixa de K⁺ sérico (tabela 5-2)', valor: `${caso.esperado.faixa} mEq/L` },
      { rotulo: 'KCl a adicionar ao frasco', valor: `${e.kclMeqNoFrasco} mEq (${e.kclMlAdicionar} mL)` },
      { rotulo: 'K total (fluido-base + KCl)', valor: `${e.concTotalMeqL} mEq/L` },
      { rotulo: 'Dose de K', valor: `${e.doseMeqH} mEq/h · ${e.doseMeqKgH} mEq/kg/h` },
    ], caso.id)
    assert.equal(a.nota, 'teto de 0,5 mEq/kg/h sobre o K total', caso.id)
    assert.deepEqual(a.avisos, caso.esperado.avisos.map(textoDoAviso), caso.id)
    assert.ok(a.avisos.includes(TEXTOS_INTERFACE['TXT-K-08']), `${caso.id}: P2`)
    assert.ok(a.avisos.includes(TEXTOS_INTERFACE['TXT-K-09']), `${caso.id}: infusões`)
    assert.equal(a.versoes, VERSOES, caso.id)
  }
})

test('bicarbonato: B01–B10 como "de X a Y mEq" (25% e 50%) e o total como total, não dose (TXT-HC-07); mL de 8,4% em linhas próprias (AC7); avisos', () => {
  for (const caso of GOLDEN_BICARBONATO) {
    const a = apresentarBicarbonato(calcularBicarbonato(caso.entrada, 'pilot'))
    if (caso.esperado.status === 'blocked') {
      assertBloqueio(a, caso.esperado.reasonCode as keyof typeof ELETROLITOS_MENSAGENS, caso.id)
      // Bloqueio (BE ≥ 0): nenhum mL (BM04).
      assert.ok(!/mL/.test(JSON.stringify(a)), `${caso.id}: volume exibido no bloqueio`)
      continue
    }
    assertOk(a, caso.id)
    const { totalMeq, dose25Meq, dose50Meq } = caso.esperado.exibido
    const ml = caso.esperado.exibidoMl
    // HOMOL-001.2, AC7 (b, c): faixa em mL em linha própria e identificada; o total (100%) em mL em
    // outra linha, rotulado como total e não como dose. Sem diluição informada, nada de diluição.
    assert.deepEqual(a.linhas, [
      { rotulo: 'NaHCO₃', valor: `de ${dose25Meq} a ${dose50Meq} mEq` },
      { rotulo: 'Volume a aspirar da solução a 8,4%', valor: `de ${ml.dose25Ml} a ${ml.dose50Ml} mL (faixa de 25% a 50%)` },
      { rotulo: 'Total da fórmula (100%) em volume, não é dose', valor: `${ml.totalMl} mL` },
    ], caso.id)
    // O total (100%) fica fora da linha dos extremos, com o rótulo "não é dose" (resposta 7).
    assert.equal(a.nota, `Total calculado pela fórmula (100%), não é dose: ${totalMeq} mEq`, caso.id)
    assert.ok(!/dose de|Dose/.test(a.nota ?? ''), `${caso.id}: total rotulado como dose`)
    assert.ok(!/dilu/i.test(JSON.stringify(a)), `${caso.id}: diluição sem volume final`)
    assert.deepEqual(a.avisos, [TEXTOS_INTERFACE['TXT-HC-05'], TEXTOS_INTERFACE['TXT-HC-06']], caso.id)
    assert.equal(a.versoes, VERSOES, caso.id)
  }
})

test('cálcio: C01–C29; volume com 2 casas truncadas em decimal exato (resposta 3); ionizado como digitado, em mmol/L', () => {
  for (const caso of GOLDEN_CALCIO) {
    const r = calcularCalcio(caso.entrada, 'pilot')
    const a = apresentarCalcio(r)
    if (caso.esperado.status === 'blocked') {
      assertBloqueio(a, caso.esperado.reasonCode as keyof typeof ELETROLITOS_MENSAGENS, caso.id)
      continue
    }
    assertOk(a, caso.id)
    const especie = caso.entrada.especie === 'cao' ? 'Cão' : 'Gato'
    const produto = caso.entrada.apresentacao === 'gluconato_10' ? 'gluconato de cálcio 10%' : 'cloreto de cálcio 10%'
    const ionizado = String(caso.entrada.caIonizado).replace('.', ',')
    assert.deepEqual(a.linhas, [
      { rotulo: 'Espécie e apresentação', valor: `${especie} · ${produto}` },
      { rotulo: 'Cálcio ionizado', valor: `${ionizado} mmol/L` },
      { rotulo: 'Volume (mL)', valor: `${caso.esperado.exibido.volumeMl} mL` },
      // HOMOL-001.2, AC5: Ca elementar só com gluconato 10% (cloreto oculto, AC6).
      ...(caso.esperado.exibido.caElementarMg === undefined ? [] : [{ rotulo: 'Cálcio elementar', valor: `${caso.esperado.exibido.caElementarMg} mg de Ca elementar` }]),
    ], caso.id)
    assert.equal(caso.esperado.exibido.caElementarMg !== undefined, caso.entrada.apresentacao === 'gluconato_10', `${caso.id}: mg só no gluconato`)
    if (r.status === 'ok') assert.equal(exibirVolumeCalcio(r.value), caso.esperado.exibido.volumeMl, caso.id)
    // Sempre 2 casas fixas, e nunca acima do produto exato (truncar, nunca para cima).
    assert.match(caso.esperado.exibido.volumeMl, /^\d+,\d{2}$/, caso.id)
    assert.ok(!a.linhas.some((l) => l.valor.includes('PENDENTE')), `${caso.id}: PENDENTE`)
    // HOMOL-001.2 (revogação 2): sem `TXT-CA-07` (ECG); o texto de infusão do BSAVA (`TXT-CA-12`) no lugar.
    assert.deepEqual(a.avisos, ['TXT-CA-05', 'TXT-CA-06', 'TXT-CA-12', 'TXT-CA-08'].map((id) => TEXTOS_INTERFACE[id as keyof typeof TEXTOS_INTERFACE]), caso.id)
    assert.ok(!('TXT-CA-07' in TEXTOS_INTERFACE), 'TXT-CA-07 revogado')
  }
  // O ionizado não é arredondado nem julgado (sem corte).
  const a = apresentarCalcio(calcularCalcio({ especie: 'gato', apresentacao: 'gluconato_10', caIonizado: 0.987654, pesoKg: 4, doseMlKg: 1 }, 'pilot'))
  assertOk(a, 'ionizado')
  assert.equal(a.linhas[1].valor, `0,987654 ${CALCIO_IONIZADO_UNIDADE}`)
  assert.equal(CALCIO_IONIZADO_UNIDADE, 'mmol/L')
  assert.equal(rotuloCalcioIonizado(CALCIO_IONIZADO_UNIDADE), 'Cálcio ionizado (mmol/L)')
})

test('fósforo IV: P01–P08; taxa por kg e absoluta em linhas distintas; 4 avisos fixos; mensagem exata do dono', () => {
  for (const caso of GOLDEN_FOSFORO) {
    const a = apresentarFosforo(calcularFosforoIV(caso.entrada, 'pilot'))
    if (caso.esperado.status === 'blocked') {
      assertBloqueio(a, caso.esperado.reasonCode as keyof typeof ELETROLITOS_MENSAGENS, caso.id)
      continue
    }
    assertOk(a, caso.id)
    assert.deepEqual(a.linhas, [
      { rotulo: 'Taxa por kg', valor: '0,02 mmol/kg/h' },
      { rotulo: 'Taxa absoluta', valor: `${caso.esperado.exibido.taxaMmolH} mmol/h` },
      { rotulo: 'Duração', valor: '6 h' },
      { rotulo: 'Total', valor: `${caso.esperado.exibido.totalMmol} mmol` },
    ], caso.id)
    assert.deepEqual(a.avisos, ['TXT-P-04', 'TXT-P-05', 'TXT-P-06', 'TXT-P-07'].map((id) => TEXTOS_INTERFACE[id as keyof typeof TEXTOS_INTERFACE]), caso.id)
  }
  const acima = apresentarFosforo(calcularFosforoIV({ fosforoSericoMgDl: 3, pesoKg: 10 }, 'pilot'))
  assert.deepEqual(acima, { status: 'blocked', titulo: 'Sem resultado', mensagem: 'Sem cálculo de reposição intravenosa para este valor.' })
})

test('estado versionado (blocked): o que a interface chama sem estado mostra só "Calculadora indisponível"', () => {
  const suspenso = { status: 'blocked', titulo: 'Sem resultado', mensagem: ELETROLITOS_MENSAGENS.ELE_SUSPENSO }
  for (const caso of GOLDEN_POTASSIO) assert.deepEqual(apresentarPotassio(calcularPotassio(caso.entrada)), suspenso, caso.id)
  for (const caso of GOLDEN_BICARBONATO) assert.deepEqual(apresentarBicarbonato(calcularBicarbonato(caso.entrada)), suspenso, caso.id)
  for (const caso of GOLDEN_CALCIO) assert.deepEqual(apresentarCalcio(calcularCalcio(caso.entrada)), suspenso, caso.id)
  for (const caso of GOLDEN_FOSFORO) assert.deepEqual(apresentarFosforo(calcularFosforoIV(caso.entrada)), suspenso, caso.id)
})

test('limpeza do resultado: só um cálculo novo mostra resultado; mudar campo ou módulo limpa', () => {
  const ok = apresentarBicarbonato(calcularBicarbonato({ baseExcessMeqL: -10, pesoKg: 10 }, 'pilot'))
  const bloqueio = apresentarBicarbonato(calcularBicarbonato({ baseExcessMeqL: 0, pesoKg: 10 }, 'pilot'))
  assert.equal(proximoResultado(null, { tipo: 'calculado', apresentacao: ok }), ok)
  assert.equal(proximoResultado(bloqueio, { tipo: 'calculado', apresentacao: ok }), ok)
  for (const atual of [ok, bloqueio, null]) {
    assert.equal(proximoResultado(atual, { tipo: 'entradaAlterada' }), null)
    assert.equal(proximoResultado(atual, { tipo: 'moduloAlterado' }), null)
  }
})
