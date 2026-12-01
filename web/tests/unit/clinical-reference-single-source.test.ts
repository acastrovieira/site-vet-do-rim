import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import * as referenceValues from '../../src/lib/lab/reference-values.ts'
import { ALL_LAB_KEYS } from '../../src/lib/lab/transform-laudo-data.ts'
import { assessLaboratoryReference } from '../../src/lib/lab/canonical-observation.ts'

/**
 * Fonte única de faixas de referência — story ITER-001, AC5.
 *
 * Decisão D1 do dono (2026-12-01): nenhuma faixa fixa aprovada. Vale só a
 * faixa impressa no próprio laudo. Logo, o código TypeScript não pode carregar
 * faixa de normalidade fora da biblioteca versionada, e a biblioteca segue em
 * rascunho, sem consumidor. Mudar qualquer ponto abaixo exige nova decisão
 * registrada na story.
 */

const srcRoot = resolve(import.meta.dirname, '../../src')
const libraryDir = join(srcRoot, 'lib/lab/clinical-references')

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return path === libraryDir ? [] : sourceFiles(path)
    return /\.(?:ts|tsx)$/.test(entry.name) ? [path] : []
  })
}

const files = sourceFiles(srcRoot).map((path) => ({
  path: relative(srcRoot, path),
  text: readFileSync(path, 'utf8'),
}))

test('ITER-001 AC5: the legacy catalog no longer carries reference intervals', () => {
  const legacy = files.find((file) => file.path === 'lib/lab/reference-values.ts')
  assert.ok(legacy)
  // Antes: CANINE_REF/FELINE_REF com ureia 21–60 / 42–64 e creatinina 0,5–1,8 /
  // 0,8–1,8, sem fonte e divergentes do SQL e da biblioteca.
  assert.doesNotMatch(legacy.text, /\bmin:\s*[\d.]+/)
  assert.doesNotMatch(legacy.text, /\bmax:\s*[\d.]+/)
  for (const removed of ['CANINE_REF', 'FELINE_REF', 'getRefForSpecies']) {
    assert.equal(removed in referenceValues, false, `${removed} voltou a ser exportado`)
  }
})

test('ITER-001 AC5: label and category metadata survive for every lab key', () => {
  for (const key of ALL_LAB_KEYS) {
    assert.ok(referenceValues.LAB_PARAMETER_METADATA[key].label, key)
    assert.ok(
      referenceValues.CATEGORY_ORDER.includes(referenceValues.getCategoryForLabKey(key)),
      key,
    )
  }
  assert.equal(referenceValues.getCategoryForLabKey('creatinina'), 'Bioquímica Renal')
  assert.equal(referenceValues.getCategoryForLabKey('hemacias'), 'Série Vermelha')
  assert.equal(referenceValues.getCategoryForLabKey('alt_tgp'), 'Bioquímica Hepática')
})

test('ITER-001 AC5: no lab module declares a normality interval outside the versioned library', () => {
  const labScope = /^(?:lib\/lab\/|lib\/lab-free\/|components\/lab\/|components\/ferramentas\/lab-free\/|app\/api\/lab\/|app\/api\/laudos\/|app\/lab\/)/
  const interval = /\bmin:\s*-?[\d.]+\s*,\s*max:\s*-?[\d.]+/
  const offenders = files
    .filter((file) => labScope.test(file.path) && interval.test(file.text))
    .map((file) => file.path)
  assert.deepEqual(offenders, [])
})

test('ITER-001 D1: the versioned library stays an unapproved draft that nothing consumes', () => {
  const library = JSON.parse(readFileSync(join(libraryDir, 'reference-library.json'), 'utf8')) as {
    status: string
  }
  assert.equal(library.status, 'draft-awaiting-clinical-approval')
  const consumers = files.filter((file) => /(?:from|import\(|require\()\s*['"`][^'"`]*(?:clinical-references|reference-library)/.test(file.text))
  assert.deepEqual(consumers.map((file) => file.path), [])
})

test('ITER-001 AC5: the app never reads the SQL-computed status_ref', () => {
  // O SQL de populate_exam_result_items grava status_ref com faixas próprias
  // (cão ureia 15–40, creatinina 0,5–1,5; gato 20–50, 0,8–2,4), divergentes e
  // sem fonte. Enquanto a Sprint 2 não alinhar ou remover, a coluna não pode
  // chegar à tela nem ao export.
  const readers = files
    .filter((file) => file.path !== 'types/database.ts')
    .filter((file) => /\.from\(\s*['"`]exam_result_items['"`]\s*\)/.test(file.text))
    .map((file) => file.path)
  assert.deepEqual(readers, [])
})

test('ITER-001 AC5 golden cases: urea and creatinine are classified only against the printed interval', () => {
  const printed = (value: number, min: number, max: number, text: string) => assessLaboratoryReference({
    value,
    measurementUnit: 'mg/dL',
    referenceMin: min,
    referenceMax: max,
    referenceText: text,
    referenceUnit: 'mg/dL',
    referenceSource: 'laboratory_report',
  })
  const withoutInterval = (value: number) => assessLaboratoryReference({
    value,
    measurementUnit: 'mg/dL',
    referenceMin: null,
    referenceMax: null,
    referenceText: null,
    referenceUnit: null,
    referenceSource: 'not_provided',
  })

  assert.equal(printed(2.1, 0.5, 1.8, '0,5 - 1,8').status, 'above')
  assert.equal(printed(85, 21, 60, '21 - 60').status, 'above')
  assert.equal(printed(1.2, 0.5, 1.8, '0,5 - 1,8').status, 'within')
  assert.equal(withoutInterval(2.1).status, 'not_classified')
  assert.equal(withoutInterval(85).status, 'not_classified')
  // Faixa vinda de catálogo, e não do laudo, continua sem classificar.
  assert.deepEqual(
    assessLaboratoryReference({
      value: 85,
      measurementUnit: 'mg/dL',
      referenceMin: 21,
      referenceMax: 60,
      referenceText: '21 - 60',
      referenceUnit: 'mg/dL',
      referenceSource: 'legacy_catalog',
    }),
    { status: 'not_classified', reason: 'reference_not_from_report' },
  )
})
