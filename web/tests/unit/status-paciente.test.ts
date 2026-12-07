// LAB-FIX-014 (B-46): o selo de status da lista de pacientes desenhava o valor cru do banco com
// `capitalize` ("Em_tratamento", "Obito"), e as fichas do paciente e do tutor tinham cada uma
// sua cópia de `STATUS_LABELS`. O rótulo e a cor do status do paciente passam a morar em um
// módulo puro (`src/lib/lab/status-paciente.ts`). Todo esperado aqui é escrito à mão: nenhum
// valor esperado sai do próprio mapa.
import assert from 'node:assert/strict'
import test from 'node:test'

import {
  STATUS_PACIENTE_LABELS,
  statusLabel,
  statusPaciente,
} from '../../src/lib/lab/status-paciente.ts'

// Os cinco valores do CHECK de `status_paciente`
// (supabase/migrations/20260531000000_full_schema_setup.sql), com rótulo e cor das fichas.
const ESPERADO = [
  ['ativo', 'Ativo', 'bg-green-100 text-green-700 dark:bg-green-500/10 dark:text-green-300'],
  ['em_tratamento', 'Em tratamento', 'bg-blue-100 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300'],
  ['alta', 'Alta', 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300'],
  ['obito', 'Óbito', 'bg-slate-200 text-slate-500 dark:bg-white/10 dark:text-science-200'],
  ['inativo', 'Inativo', 'bg-slate-100 text-slate-400 dark:bg-white/10 dark:text-science-400'],
] as const

const COR_RESERVA = 'bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-science-200'

test('AC1: o mapa tem exatamente os cinco valores do CHECK, nem a mais nem a menos', () => {
  assert.deepEqual(
    Object.keys(STATUS_PACIENTE_LABELS).sort(),
    ['alta', 'ativo', 'em_tratamento', 'inativo', 'obito'],
  )
})

test('AC1: rótulo de cada valor, escrito à mão (com acento e sem sublinhado)', () => {
  for (const [valor, rotulo] of ESPERADO) {
    assert.equal(statusLabel(valor), rotulo, valor)
    assert.equal(STATUS_PACIENTE_LABELS[valor].label, rotulo, valor)
  }
  assert.equal(statusLabel('em_tratamento'), 'Em tratamento')
  assert.equal(statusLabel('obito'), 'Óbito')
})

test('AC7 a: as cinco cores do mapa são as das fichas de hoje, sem mudança', () => {
  for (const [valor, rotulo, cor] of ESPERADO) {
    assert.deepEqual(statusPaciente(valor), { label: rotulo, color: cor }, valor)
    assert.equal(STATUS_PACIENTE_LABELS[valor].color, cor, valor)
  }
})

test('AC3: texto não vazio fora dos cinco sai exatamente como veio, com a cor cinza de reserva', () => {
  for (const valor of ['arquivado', 'Ativo', 'em tratamento', 'OBITO', ' ativo', 'ativo ', 'em_tratamento_x']) {
    assert.equal(statusLabel(valor), valor, JSON.stringify(valor))
    assert.deepEqual(statusPaciente(valor), { label: valor, color: COR_RESERVA }, JSON.stringify(valor))
  }
})

test('AC3: null, undefined, vazio e só espaços viram travessão (U+2014) com a cor de reserva', () => {
  for (const valor of [null, undefined, '', '  ', ' ', '\t']) {
    assert.equal(statusLabel(valor), '—', JSON.stringify(valor))
    assert.deepEqual(statusPaciente(valor), { label: '—', color: COR_RESERVA }, JSON.stringify(valor))
  }
})

test('AC3: chave herdada do protótipo nunca vira rótulo nem cor', () => {
  for (const valor of ['__proto__', 'constructor', 'toString', 'hasOwnProperty', 'valueOf']) {
    const info = statusPaciente(valor)
    assert.deepEqual(info, { label: valor, color: COR_RESERVA }, valor)
    assert.equal(typeof info.label, 'string', valor)
    assert.equal(typeof info.color, 'string', valor)
    assert.equal(Object.getPrototypeOf(info), Object.prototype, valor)
    assert.equal(statusLabel(valor), valor, valor)
  }
})

test('AC3: o objeto devolvido é simples, só com label e color do tipo string', () => {
  for (const valor of ['ativo', 'obito', 'arquivado', null]) {
    const info = statusPaciente(valor)
    assert.deepEqual(Object.keys(info).sort(), ['color', 'label'], String(valor))
    assert.equal(Object.getPrototypeOf(info), Object.prototype, String(valor))
    assert.equal(typeof info.label, 'string', String(valor))
    assert.equal(typeof info.color, 'string', String(valor))
  }
})
