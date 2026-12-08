// REL-FIX-050 (B-47): rótulo da espécie do paciente (`pets.especie`) num mapa só. O valor gravado
// é sem acento e em minúsculas ("suino", "reptil"); as telas de leitura do `/lab` mostram o rótulo
// curto ("Suíno", "Réptil") e o formulário de cadastro, o completo ("Suíno (Porco)"). Esperados
// escritos à mão (tabela "Texto exato proposto" da story), com acento por escape `\u`.
import assert from 'node:assert/strict'
import test from 'node:test'

import { ESPECIE_PACIENTE_ROTULOS, ESPECIES_PACIENTE, especieLabel } from '../../src/lib/lab/especie-paciente.ts'

// [valor gravado, curto (telas de leitura), completo (formulário)], na ordem do formulário.
const ESPERADO: ReadonlyArray<readonly [string, string, string]> = [
  ['canino', 'Canino', 'Canino (C\u00e3o)'],
  ['felino', 'Felino', 'Felino (Gato)'],
  ['equino', 'Equino', 'Equino (Cavalo)'],
  ['bovino', 'Bovino', 'Bovino (Boi/Vaca)'],
  ['suino', 'Su\u00edno', 'Su\u00edno (Porco)'],
  ['ave', 'Ave', 'Ave'],
  ['roedor', 'Roedor', 'Roedor'],
  ['reptil', 'R\u00e9ptil', 'R\u00e9ptil'],
  ['outro', 'Outro', 'Outro'],
]

const TRAVESSAO = '\u2014'

test('AC1: o mapa tem os nove valores do enum, na ordem do formul\u00e1rio, com curto e completo', () => {
  assert.deepEqual(
    Object.entries(ESPECIE_PACIENTE_ROTULOS).map(([valor, rotulo]) => [valor, rotulo.curto, rotulo.completo]),
    ESPERADO.map((linha) => [...linha]),
  )
  for (const rotulo of Object.values(ESPECIE_PACIENTE_ROTULOS)) {
    assert.deepEqual(Object.keys(rotulo).sort(), ['completo', 'curto'])
  }
})

test('AC1: ESPECIES_PACIENTE tem 9 itens, na ordem, com value do enum e label igual ao completo', () => {
  assert.equal(ESPECIES_PACIENTE.length, 9)
  assert.deepEqual(
    ESPECIES_PACIENTE.map((item) => ({ ...item })),
    ESPERADO.map(([value, , label]) => ({ value, label })),
  )
})

for (const [valor, curto] of ESPERADO) {
  test(`AC1: especieLabel('${valor}') devolve o r\u00f3tulo curto`, () => {
    assert.equal(especieLabel(valor), curto)
  })
}

test('AC1: os r\u00f3tulos est\u00e3o em NFC (acento composto, n\u00e3o decomposto)', () => {
  for (const rotulo of Object.values(ESPECIE_PACIENTE_ROTULOS)) {
    assert.equal(rotulo.curto, rotulo.curto.normalize('NFC'))
    assert.equal(rotulo.completo, rotulo.completo.normalize('NFC'))
  }
})

test('AC2: ausente, vazio ou s\u00f3 espa\u00e7os sai travess\u00e3o', () => {
  for (const valor of [null, undefined, '', ' ', '  ', '\t', '\n']) {
    assert.equal(especieLabel(valor), TRAVESSAO, JSON.stringify(valor))
  }
})

test('AC2: nome de membro herdado sai como texto com a inicial mai\u00fascula, nunca o membro', () => {
  assert.equal(especieLabel('constructor'), 'Constructor')
  assert.equal(especieLabel('__proto__'), '__proto__')
  assert.equal(especieLabel('toString'), 'ToString')
  assert.equal(especieLabel('hasOwnProperty'), 'HasOwnProperty')
  assert.equal(especieLabel('valueOf'), 'ValueOf')
})

test('AC2: valor fora do mapa sai como veio, s\u00f3 com a primeira letra do texto mai\u00fascula (D3 A)', () => {
  assert.equal(especieLabel('c\u00e3o'), 'C\u00e3o')
  assert.equal(especieLabel('outra esp\u00e9cie'), 'Outra esp\u00e9cie')
  assert.equal(especieLabel('\u00e9gua'), '\u00c9gua')
  assert.equal(especieLabel('Suino'), 'Suino')
  assert.equal(especieLabel('SUINO'), 'SUINO')
  assert.equal(especieLabel('x'), 'X')
})

test('AC2: sem trim do valor (espa\u00e7o em volta fica; o mapa n\u00e3o casa com " suino")', () => {
  assert.equal(especieLabel(' suino'), ' suino')
  assert.equal(especieLabel('suino '), 'Suino ')
  assert.equal(especieLabel(' c\u00e3o '), ' c\u00e3o ')
})

test('AC2: n\u00e3o lan\u00e7a para nenhuma string, null ou undefined', () => {
  for (const valor of ['', '\u{1F43E}', '1', '-', 'a'.repeat(1000), null, undefined]) {
    assert.doesNotThrow(() => especieLabel(valor))
    assert.equal(typeof especieLabel(valor), 'string')
  }
})
