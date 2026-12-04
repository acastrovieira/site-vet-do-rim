// LAB-FIX-001: o peso do cadastro de paciente era `input type="number"` com `min={0.01}` e
// `step={0.1}`, e o navegador recusava 4,5 ou 14 (o passo é contado a partir do mínimo).
// O campo passa a ser de texto, lido por `readPesoPaciente`: vírgula ou ponto, até 3 casas.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

import {
  PESO_PACIENTE_MENSAGENS,
  formatPesoKg,
  readPesoPaciente,
} from '../../src/lib/forms/paciente-form.ts'

const webRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

test('peso: vírgula e ponto dão o mesmo valor (1,5 = 1.5)', () => {
  assert.deepEqual(readPesoPaciente('1,5'), { kind: 'value', value: 1.5 })
  assert.deepEqual(readPesoPaciente('1.5'), readPesoPaciente('1,5'))
  assert.deepEqual(readPesoPaciente('4,5'), { kind: 'value', value: 4.5 })
  assert.deepEqual(readPesoPaciente('14'), { kind: 'value', value: 14 })
  assert.deepEqual(readPesoPaciente(' 32,75 '), { kind: 'value', value: 32.75 })
})

test('peso: aceita até 3 casas (quilos e gramas) e recusa a quarta', () => {
  assert.deepEqual(readPesoPaciente('4,250'), { kind: 'value', value: 4.25 })
  assert.deepEqual(readPesoPaciente('4.125'), { kind: 'value', value: 4.125 })
  assert.deepEqual(readPesoPaciente('0,085'), { kind: 'value', value: 0.085 })
  assert.deepEqual(readPesoPaciente('4,1255'), { kind: 'invalid', message: PESO_PACIENTE_MENSAGENS.casas })
})

test('peso: faixa de 0,01 a 250 kg, limites inclusive', () => {
  assert.deepEqual(readPesoPaciente('0,01'), { kind: 'value', value: 0.01 })
  assert.deepEqual(readPesoPaciente('250'), { kind: 'value', value: 250 })
  for (const fora of ['0', '0,0', '0,009', '250,001', '251']) {
    assert.deepEqual(readPesoPaciente(fora), { kind: 'invalid', message: PESO_PACIENTE_MENSAGENS.faixa }, fora)
  }
})

test('peso: campo em branco é opcional; texto malformado é recusado, nunca lido pela metade', () => {
  for (const vazio of ['', '   ', null, undefined]) {
    assert.deepEqual(readPesoPaciente(vazio), { kind: 'empty' })
  }
  for (const ruim of ['-4,5', '4,5kg', '4,5,1', '1.234,5', '1e2', 'abc', '4 5']) {
    assert.deepEqual(readPesoPaciente(ruim), { kind: 'invalid', message: PESO_PACIENTE_MENSAGENS.formato }, ruim)
  }
})

test('peso exibido com vírgula e até 3 casas', () => {
  assert.equal(formatPesoKg(4.5), '4,5')
  assert.equal(formatPesoKg(4.125), '4,125')
  assert.equal(formatPesoKg(14), '14')
})

test('PacienteForm: o campo de peso é de texto decimal e passa pelo leitor', () => {
  const source = readFileSync(resolve(webRoot, 'src/app/lab/pacientes/novo/PacienteForm.tsx'), 'utf8')
  const campo = source.slice(source.indexOf('id="peso_atual"'))
  const input = campo.slice(0, campo.indexOf('/>'))
  assert.match(input, /type="text"/)
  assert.match(input, /inputMode="decimal"/)
  assert.doesNotMatch(input, /step=|min=|max=\{/)
  assert.match(source, /readPesoPaciente\(fd\.get\('peso_atual'\)/)
  assert.doesNotMatch(source, /Number\(pesoRaw\)/)
})

test('banco: migration alarga pets.peso_atual para 3 casas', () => {
  const sql = readFileSync(
    resolve(webRoot, '../supabase/migrations/20261204120000_pets_peso_tres_casas.sql'),
    'utf8',
  )
  assert.match(sql, /ALTER COLUMN peso_atual TYPE numeric\(6,3\)/)
})
