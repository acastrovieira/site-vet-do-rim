import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  findAmbiguousLabInput,
  getLabReferenceStatus,
  parseLabNumber,
} from '../../src/lib/lab-free/reference-status.ts'
import { buildCategoryTable } from '../../src/lib/lab-free/pdf-table.ts'
import type { FreeLabExam, LabParameter } from '../../src/lib/lab-free/types.ts'

const exam = (examDate: string, parameters: LabParameter[]): FreeLabExam => ({
  id: `EXAM-${examDate}`,
  patientId: 'PATIENT-1',
  examDate,
  labName: '',
  parameters,
  createdAt: `${examDate}T12:00:00.000Z`,
})

// ── AC2: número pt-BR único na planilha gratuita (P0-2) ────────────────────

test('ITER-001 P0-2: the free sheet never reads "12.500" as 12.5', () => {
  assert.equal(parseLabNumber('12.500'), null)
  assert.equal(parseLabNumber('1.234'), null)
  // Antes: 12.500 virava 12,5 e era marcado "normal" contra 6–17.
  assert.equal(
    getLabReferenceStatus({ name: 'Leucócitos', value: '12.500', unit: 'mil/µL', refMin: '6', refMax: '17' }),
    'unavailable',
  )
  assert.equal(
    getLabReferenceStatus({ name: 'Leucócitos', value: '12500', unit: '/µL', refMin: '6.000', refMax: '17.000' }),
    'unavailable',
  )
})

test('ITER-001 AC2: the free sheet parses numbers with the shared parser and the typed-entry rule', () => {
  assert.equal(parseLabNumber('12500'), 12500)
  assert.equal(parseLabNumber('12,5'), 12.5)
  assert.equal(parseLabNumber('1.8'), 1.8)
  assert.equal(parseLabNumber(' 2,10 '), 2.1)
  assert.equal(parseLabNumber('6,123'), 6.123)
  assert.equal(parseLabNumber('12.500,5'), 12500.5)
  assert.equal(parseLabNumber('-2,5'), -2.5)
  assert.equal(parseLabNumber('1.2 mg'), null)
  assert.equal(parseLabNumber('< 0,5'), null)
  assert.equal(parseLabNumber('Negativo'), null)
  assert.equal(parseLabNumber(''), null)
  assert.equal(parseLabNumber(undefined), null)

  assert.equal(
    getLabReferenceStatus({ name: 'Creatinina', value: '2,1', unit: 'mg/dL', refMin: '0,5', refMax: '1,8' }),
    'abnormal',
  )
  assert.equal(
    getLabReferenceStatus({ name: 'Creatinina', value: '1.2', unit: 'mg/dL', refMin: '0,5', refMax: '1,8' }),
    'normal',
  )

  const source = readFileSync(
    resolve(import.meta.dirname, '../../src/lib/lab-free/reference-status.ts'),
    'utf8',
  )
  assert.match(source, /parseLocalNumber/)
  assert.doesNotMatch(source, /\bNumber\(/)
})

test('ITER-001 AC2: an ambiguous number is refused at entry with the field, the text and how to rewrite it', () => {
  const message = findAmbiguousLabInput([
    { name: 'Creatinina', value: '2,1', unit: 'mg/dL' },
    { name: 'Leucócitos', value: '12.500', unit: '/µL' },
  ])
  assert.match(message ?? '', /Leucócitos/)
  assert.match(message ?? '', /12\.500/)
  assert.match(message ?? '', /12500/)
  assert.match(message ?? '', /12,5/)

  assert.match(
    findAmbiguousLabInput([{ name: 'Plaquetas', value: '250000', unit: '/µL', refMin: '175.000', refMax: '500000' }]) ?? '',
    /referência mínima de Plaquetas/,
  )
  // Texto qualitativo e número inequívoco não são bloqueados.
  assert.equal(findAmbiguousLabInput([
    { name: 'Proteína Urinária', value: 'Negativo', unit: '' },
    { name: 'Creatinina', value: '1.8', unit: 'mg/dL', refMin: '0,5', refMax: '1,8' },
  ]), null)

  const form = readFileSync(
    resolve(import.meta.dirname, '../../src/components/ferramentas/lab-free/FreeExamForm.tsx'),
    'utf8',
  )
  assert.match(form, /findAmbiguousLabInput\(validParams\)/)
})

// ── AC7: unidade por exame no PDF ──────────────────────────────────────────

test('ITER-001 AC7: the PDF never labels a row with the unit of another exam', () => {
  const exams = [
    exam('2026-10-01', [{ name: 'Creatinina', value: '1,9', unit: 'mg/dL' }]),
    exam('2026-11-01', [{ name: 'Creatinina', value: '168', unit: 'µmol/L' }]),
    exam('2026-11-15', [{ name: 'Ureia', value: '60', unit: 'mg/dL' }]),
  ]
  // Antes: ['Creatinina', 'mg/dL', '1,9', '168', '—'] — 168 lido como mg/dL.
  assert.deepEqual(buildCategoryTable(['Creatinina'], exams), [
    ['Creatinina', 'varia', '1,9 mg/dL', '168 µmol/L', '—'],
  ])
})

test('ITER-001 AC7: a value without unit does not inherit the unit of another exam', () => {
  const exams = [
    exam('2026-10-01', [{ name: 'Plaquetas', value: '250', unit: '×10³/µL' }]),
    exam('2026-11-01', [{ name: 'Plaquetas', value: '250000', unit: '' }]),
  ]
  assert.deepEqual(buildCategoryTable(['Plaquetas'], exams), [
    ['Plaquetas', 'varia', '250 ×10³/µL', '250000 (sem unidade)'],
  ])
})

test('ITER-001 AC7: with a single unit the PDF row stays as before', () => {
  const exams = [
    exam('2026-10-01', [{ name: 'Creatinina', value: '1,9', unit: 'mg/dL' }]),
    exam('2026-11-01', [{ name: 'Creatinina', value: '2,3', unit: 'mg/dl' }]),
    exam('2026-11-15', []),
  ]
  assert.deepEqual(buildCategoryTable(['Creatinina', 'Ureia'], exams), [
    ['Creatinina', 'mg/dL', '1,9', '2,3', '—'],
    ['Ureia', '', '—', '—', '—'],
  ])
})

// ── QA gate, achados 3 e 5 ─────────────────────────────────────────────────

test('ITER-001 QA-3: the free sheet never suggests a misleading rewrite', () => {
  const message = findAmbiguousLabInput([{ name: 'Leucócitos', value: '12.5,3', unit: '/µL' }]) ?? ''
  assert.match(message, /Leucócitos/)
  assert.doesNotMatch(message, /Escreva \d/)
  assert.match(message, /sem separador de milhar/)
})

test('ITER-001 QA-5: a leading decimal separator keeps being read as a number', () => {
  assert.equal(parseLabNumber('.5'), 0.5)
  assert.equal(parseLabNumber(',5'), 0.5)
  assert.equal(parseLabNumber('-.5'), -0.5)
})
