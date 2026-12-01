import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  buildManualItems,
  parseManualNumber,
  validateManualDates,
  type ManualFieldInput,
} from '../../src/lib/lab/manual-entry-input.ts'
import { parseManualLabEntryPayload } from '../../src/lib/lab/manual-entry.ts'
import { parseReviewedLocalExtractionPayload } from '../../src/lib/lab/local-extraction/reviewed-result.ts'
import { canonicalizeLaboratoryUnit } from '../../src/lib/lab/canonical-observation.ts'
import { todayInSaoPaulo } from '../../src/lib/civil-date.ts'

const field = (overrides: Partial<ManualFieldInput>): ManualFieldInput => ({
  key: 'leucocitos_totais',
  label: 'Leucócitos totais',
  defaultUnit: '/µL',
  value: '',
  unit: '/µL',
  refMin: '',
  refMax: '',
  ...overrides,
})

// ── AC2: número pt-BR único (P0-2) ─────────────────────────────────────────

test('ITER-001 P0-2: "12.500" typed in the manual form is never read as 12.5', () => {
  const parsed = parseManualNumber('12.500')
  assert.equal(parsed.ok, false)
  assert.equal(parsed.ok === false && parsed.reason, 'ambiguous')

  const result = buildManualItems([field({ value: '12.500' })])
  assert.equal(result.ok, false)
  if (result.ok) return
  assert.match(result.message, /Leucócitos totais/)
  assert.match(result.message, /12\.500/)
  assert.match(result.message, /12500/)
  assert.match(result.message, /12,5/)
})

test('ITER-001 D3: comma is the decimal separator in manual entry; unambiguous forms are accepted', () => {
  const ok = (raw: string) => {
    const parsed = parseManualNumber(raw)
    return parsed.ok ? parsed.value : parsed.reason
  }
  assert.equal(ok('12500'), 12500)
  assert.equal(ok('12,5'), 12.5)
  assert.equal(ok('1.8'), 1.8)
  assert.equal(ok('6,123'), 6.123)
  assert.equal(ok('0,125'), 0.125)
  assert.equal(ok('12.500,5'), 12500.5)
  assert.equal(ok(' 2,10 '), 2.1)
  assert.equal(ok('1.234'), 'ambiguous')
  assert.equal(ok('1,2,3'), 'invalid')
  assert.equal(ok('abc'), 'invalid')
  assert.equal(ok('1e3'), 'invalid')
  assert.equal(ok('-1'), 'invalid')
  assert.equal(ok('< 0,5'), 'qualified')
  assert.equal(ok(''), 'empty')
})

test('ITER-001 AC2: manual items carry the typed text as evidence, not a re-serialized number', () => {
  const result = buildManualItems([
    field({ key: 'creatinina', label: 'Creatinina', defaultUnit: 'mg/dL', unit: 'mg/dL', value: '2,10', refMin: '0,5', refMax: '1,80' }),
    field({ value: '' }),
  ])
  assert.equal(result.ok, true)
  if (!result.ok) return
  assert.deepEqual(result.items, [{
    key: 'creatinina',
    value: 2.1,
    valueText: '2,10',
    unit: 'mg/dL',
    referenceMin: 0.5,
    referenceMax: 1.8,
    referenceText: '0,5 a 1,80',
    page: 0,
  }])
})

test('ITER-001 AC2: reference limits are parsed with the same rules and rejected with a named field', () => {
  const ambiguous = buildManualItems([field({ value: '12500', refMin: '6.000', refMax: '17.000' })])
  assert.equal(ambiguous.ok, false)
  assert.match(ambiguous.ok ? '' : ambiguous.message, /referência mínima de Leucócitos totais/i)

  const half = buildManualItems([field({ value: '12500', refMin: '6000' })])
  assert.match(half.ok ? '' : half.message, /mínima quanto a máxima/)

  const inverted = buildManualItems([field({ value: '12500', refMin: '17000', refMax: '6000' })])
  assert.match(inverted.ok ? '' : inverted.message, /Faixa de referência inválida/)

  const empty = buildManualItems([field({})])
  assert.match(empty.ok ? '' : empty.message, /ao menos 1 parâmetro/)
})

test('ITER-001 AC2/AC3c: what the form builds is accepted by the server, including 3 decimals', () => {
  const built = buildManualItems([
    field({ key: 'hemacias', label: 'Hemácias', defaultUnit: '×10⁶/µL', unit: '×10⁶/µL', value: '6,123', refMin: '5,5', refMax: '8,5' }),
    field({ key: 'creatinina', label: 'Creatinina', defaultUnit: 'mg/dL', unit: 'mg/dL', value: '1.8' }),
  ])
  assert.equal(built.ok, true)
  if (!built.ok) return
  const payload = parseManualLabEntryPayload(
    { items: built.items, collectionDate: '2026-11-30' },
    { today: '2026-12-01' },
  )
  assert.equal(payload.items[0].value, 6.123)
  assert.equal(payload.items[0].valueText, '6,123')
  assert.equal(payload.items[0].referenceText, '5,5 a 8,5')
  assert.equal(payload.items[1].value, 1.8)
})

test('ITER-001 P0-2: the server refuses a manual value whose text and number disagree', () => {
  const item = (value: number, valueText: string) => ({
    key: 'leucocitos_totais', value, valueText, unit: '/µL',
    referenceMin: null, referenceMax: null, referenceText: null, page: 0,
  })
  const send = (value: number, valueText: string) => () => parseManualLabEntryPayload(
    { items: [item(value, valueText)], collectionDate: '2026-11-30' },
    { today: '2026-12-01' },
  )
  assert.throws(send(12.5, '12.500'), /Evidencia do valor 1 invalida/)
  assert.throws(send(12500, '12.500'), /Evidencia do valor 1 invalida/)
  assert.throws(send(12500, '12,500'), /Evidencia do valor 1 invalida/)
  assert.doesNotThrow(send(12.5, '12,500'))
  assert.doesNotThrow(send(12500, '12500'))
})

test('ITER-001 D3: comma-as-decimal applies only to typed entry; text read from a PDF stays ambiguous', () => {
  assert.throws(() => parseReviewedLocalExtractionPayload({
    source: 'pdf-text',
    items: [{
      key: 'hemacias', value: 6.123, valueText: '6,123', unit: '×10⁶/µL',
      referenceMin: null, referenceMax: null, referenceText: null, page: 1,
    }],
  }), /Evidencia do valor 1 invalida/)
})

// ── AC3a: data futura ──────────────────────────────────────────────────────

test('ITER-001 AC3a: a collection or result date after today is rejected on the server', () => {
  const item = {
    key: 'creatinina', value: 2.1, valueText: '2,1', unit: 'mg/dL',
    referenceMin: null, referenceMax: null, referenceText: null, page: 0,
  }
  const send = (collectionDate: string, resultDate?: string) => () => parseManualLabEntryPayload(
    { items: [item], collectionDate, resultDate },
    { today: '2026-12-01' },
  )
  assert.throws(send('2026-12-02'), /Data de coleta no futuro/)
  assert.throws(send('2099-01-01'), /Data de coleta no futuro/)
  assert.throws(send('2026-12-01', '2026-12-02'), /Data do resultado no futuro/)
  assert.doesNotThrow(send('2026-12-01'))
  assert.doesNotThrow(send('2026-11-30', '2026-12-01'))
})

test('ITER-001 AC3a: without an injected clock the server uses today in America/Sao_Paulo', () => {
  const item = {
    key: 'creatinina', value: 2.1, valueText: '2,1', unit: 'mg/dL',
    referenceMin: null, referenceMax: null, referenceText: null, page: 0,
  }
  assert.throws(
    () => parseManualLabEntryPayload({ items: [item], collectionDate: '2999-01-01' }),
    /Data de coleta no futuro/,
  )
  // 02:30 UTC de 02/12 ainda é 23:30 de 01/12 em São Paulo (UTC-3).
  assert.equal(todayInSaoPaulo(new Date('2026-12-02T02:30:00Z')), '2026-12-01')
  assert.equal(todayInSaoPaulo(new Date('2026-12-02T03:00:00Z')), '2026-12-02')
})

test('ITER-001 AC3a: the form validates dates with the same rule before sending', () => {
  assert.match(validateManualDates('', '', '2026-12-01') ?? '', /data da coleta/i)
  assert.match(validateManualDates('2026-12-02', '', '2026-12-01') ?? '', /coleta não pode ser futura/i)
  assert.match(validateManualDates('2026-11-30', '2026-11-29', '2026-12-01') ?? '', /anterior à data da coleta/i)
  assert.match(validateManualDates('2026-11-30', '2026-12-02', '2026-12-01') ?? '', /resultado não pode ser futura/i)
  assert.equal(validateManualDates('2026-12-01', '2026-12-01', '2026-12-01'), null)
})

// ── AC3b: unidade de hemácias ──────────────────────────────────────────────

test('ITER-001 AC3b: red cell unit is canonical and the legacy default stays comparable', () => {
  assert.equal(canonicalizeLaboratoryUnit('×10⁶/µL'), '×10⁶/µL')
  assert.equal(canonicalizeLaboratoryUnit('milhões/µL'), '×10⁶/µL')
  assert.equal(canonicalizeLaboratoryUnit('milhoes/mm3'), '×10⁶/µL')
  assert.equal(canonicalizeLaboratoryUnit('Milhões / mm³'), '×10⁶/µL')
  // Sinônimo de escala idêntica; milhar continua sendo outra unidade.
  assert.equal(canonicalizeLaboratoryUnit('mil/µL'), null)

  const form = readFileSync(
    resolve(import.meta.dirname, '../../src/components/lab/ManualExamForm.tsx'),
    'utf8',
  )
  assert.match(form, /key: 'hemacias', label: 'Hemácias', defaultUnit: '×10⁶\/µL'/)
  assert.doesNotMatch(form, /milhões\/µL/)
})

test('ITER-001 AC2: the manual form has no numeric parser of its own', () => {
  const form = readFileSync(
    resolve(import.meta.dirname, '../../src/components/lab/ManualExamForm.tsx'),
    'utf8',
  )
  assert.doesNotMatch(form, /parseNumericField|replace\(',', '\.'\)|Number\(/)
  assert.match(form, /buildManualItems/)
  assert.match(form, /validateManualDates/)
})

// ── QA gate, achados 2 e 3 ─────────────────────────────────────────────────

test('ITER-001 QA-2: malformed thousands groups are refused in manual entry', () => {
  for (const raw of ['12.5,3', '1.8,5', '1.23,4']) {
    const parsed = parseManualNumber(raw)
    assert.equal(parsed.ok, false, raw)
  }
})

test('ITER-001 QA-3: a rewrite is suggested only when it cannot mislead', () => {
  const message = (value: string) => {
    const result = buildManualItems([field({ value })])
    return result.ok ? '' : result.message
  }
  // Único caso com duas leituras claras: ponto único seguido de 3 dígitos.
  assert.match(message('12.500'), /Escreva 12500 \(sem ponto de milhar\) ou 12,5 \(com vírgula decimal\)/)
  // Antes: '1,234.5' sugeria "Escreva 1,2345", um erro de 1000×.
  for (const raw of ['1,234.5', '12.5,3', '1.2.3', '00.500']) {
    assert.doesNotMatch(message(raw), /Escreva \d/, raw)
    assert.match(message(raw), /sem separador de milhar/, raw)
    assert.match(message(raw), new RegExp(raw.replace(/[.]/g, '\\.')), raw)
  }
})
