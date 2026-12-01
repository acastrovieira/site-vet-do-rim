import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  EXPORT_LAUDO_LIMIT,
  exportTruncationNotice,
  sortExportItemsMostRecentFirst,
} from '../../src/lib/lab/export-selection.ts'

const route = readFileSync(
  resolve(import.meta.dirname, '../../src/app/api/lab/export/route.ts'),
  'utf8',
)

test('ITER-001 AC8: export keeps the most recent reports, not the 200 oldest', () => {
  // Antes: .order('created_at', { ascending: true }).limit(200) — com mais de
  // 200 laudos, os exames mais novos ficavam fora do arquivo, sem aviso.
  assert.doesNotMatch(route, /ascending:\s*true/)
  assert.match(route, /\.order\('created_at', \{ ascending: false \}\)/)
  assert.match(route, /\.limit\(EXPORT_LAUDO_LIMIT\)/)
  assert.match(route, /count: 'exact'/)
  assert.equal(EXPORT_LAUDO_LIMIT, 200)
})

test('ITER-001 AC8: rows are ordered from the most recent collection to the oldest', () => {
  const row = (parametro: string, data_coleta: string | null, extracted_at: string) => ({
    parametro, data_coleta, extracted_at,
  })
  const sorted = sortExportItemsMostRecentFirst([
    row('a', '2026-01-10', '2026-01-11T10:00:00Z'),
    row('b', null, '2026-12-01T10:00:00Z'),
    row('c', '2026-11-20', '2026-11-21T10:00:00Z'),
    row('d', '2026-11-20', '2026-11-25T10:00:00Z'),
    row('e', '2026-11-20', '2026-11-25T10:00:00Z'),
    row('f', null, '2026-12-02T10:00:00Z'),
  ])
  // Coleta mais recente primeiro; empate pelo envio mais recente; ordem de
  // entrada preservada no empate total; sem data de coleta vai para o fim.
  assert.deepEqual(sorted.map((item) => item.parametro), ['d', 'e', 'c', 'a', 'f', 'b'])
})

test('ITER-001 AC8: truncation is announced with total and limit, and only when it happened', () => {
  assert.equal(exportTruncationNotice(200, 200), null)
  assert.equal(exportTruncationNotice(3, 200), null)
  assert.equal(exportTruncationNotice(null, 200), null)
  const notice = exportTruncationNotice(347, 200) ?? ''
  assert.match(notice, /^AVISO/)
  assert.match(notice, /200 laudos mais recentes/)
  assert.match(notice, /347/)
  assert.match(notice, /147/)
})

test('ITER-001 AC8: the notice reaches the file, the file name and a response header', () => {
  assert.match(route, /exportTruncationNotice\(/)
  assert.match(route, /sortExportItemsMostRecentFirst\(/)
  assert.match(route, /buildCsv\(items, truncationNotice\)/)
  assert.match(route, /buildXlsx\(items, pet\.nome, truncationNotice\)/)
  assert.match(route, /_parcial/)
  assert.match(route, /'X-Export-Truncated'/)
})
