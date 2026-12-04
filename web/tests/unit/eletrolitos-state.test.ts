// HOMOL-001 AC11 e AC27 (parte do estado): versões congeladas e estado versionado da Reposição
// Eletrolítica. Mudar fórmula, tabela, coeficiente, limite, faixa, fonte ou arredondamento exige
// nova `engineVersion` (AC11, AC25): este teste falha se alguém trocar o valor sem querer.
import assert from 'node:assert/strict'
import test from 'node:test'

import { ELETROLITOS_ESTADO, eletrolitosLiberado, type EletrolitosEstado } from '../../src/lib/clinical/eletrolitos-state.ts'
import {
  ELETROLITOS_ENGINE_VERSION,
  ELETROLITOS_SOURCE_SET_VERSION,
  ELETROLITOS_VERSOES_ANTERIORES,
} from '../../src/lib/clinical/eletrolitos-versions.ts'

test('versões congeladas: eletrolitos-1.2.2 (HOMOL-001.2, AC12 e revogação 3) e conjunto de fontes PENDENTE', () => {
  assert.equal(ELETROLITOS_ENGINE_VERSION, 'eletrolitos-1.2.2')
  assert.equal(ELETROLITOS_SOURCE_SET_VERSION, 'eletrolitos-fontes-PENDENTE')
  // Histórico: 1.0.0, 1.1.0 e 1.2.0 nunca assinadas; 1.2.1 com aprovação e assinatura só declaradas
  // pelo dono (2026-12-04), substituída antes de ir ao ar; a vigente não repete uma anterior.
  assert.deepEqual(ELETROLITOS_VERSOES_ANTERIORES, ['eletrolitos-1.0.0', 'eletrolitos-1.1.0', 'eletrolitos-1.2.0', 'eletrolitos-1.2.1'])
  assert.ok(!(ELETROLITOS_VERSOES_ANTERIORES as readonly string[]).includes(ELETROLITOS_ENGINE_VERSION))
})

test('estado versionado nasce blocked (Onda B; só o dono libera, AC27/AC28)', () => {
  assert.equal(ELETROLITOS_ESTADO, 'blocked')
  assert.equal(eletrolitosLiberado(ELETROLITOS_ESTADO), false)
})

test('só pilot e released liberam o cálculo', () => {
  const esperado: Record<EletrolitosEstado, boolean> = { blocked: false, pilot: true, released: true, suspended: false }
  for (const [estado, liberado] of Object.entries(esperado) as [EletrolitosEstado, boolean][]) {
    assert.equal(eletrolitosLiberado(estado), liberado, estado)
  }
  // Valor fora do tipo (vindo de configuração malformada) também não libera.
  assert.equal(eletrolitosLiberado('PILOT' as EletrolitosEstado), false)
})
