import test from 'node:test'
import assert from 'node:assert/strict'
import {
  EXPORT_LAUDO_LIMIT,
  PATIENT_LAUDO_WINDOW,
  exportNothingFoundMessage,
  exportSkippedEmptyMessage,
  exportSkippedNotice,
  exportTruncatedSearchNotice,
  exportTruncationNotice,
  patientLaudosUnreadableNotice,
  sortExportItemsMostRecentFirst,
} from '../../src/lib/lab/export-selection.ts'

test('ITER-001 AC8: export keeps the most recent reports, not the 200 oldest [comportamento]', () => {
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

test('LAB-FIX-003 AC3: aviso de laudo descartado, literal em singular e plural, e null sem descarte', () => {
  assert.equal(exportSkippedNotice(0), null)
  assert.equal(
    exportSkippedNotice(1),
    'AVISO: arquivo incompleto. 1 laudo concluído deste paciente não pôde ser lido pelo sistema e ficou fora deste arquivo. A ausência de valores aqui não significa que o exame não existe: confira esse laudo na ficha do paciente antes de usar este arquivo.',
  )
  assert.equal(
    exportSkippedNotice(3),
    'AVISO: arquivo incompleto. 3 laudos concluídos deste paciente não puderam ser lidos pelo sistema e ficaram fora deste arquivo. A ausência de valores aqui não significa que o exame não existe: confira esses laudos na ficha do paciente antes de usar este arquivo.',
  )
})

test('LAB-FIX-003 AC5: mensagem do 404 quando tudo foi descartado, literal em singular e plural, e null sem descarte', () => {
  assert.equal(exportSkippedEmptyMessage(0, 0), null)
  assert.equal(
    exportSkippedEmptyMessage(1, 0),
    'Nenhum resultado pôde ser exportado: 1 laudo concluído deste paciente não pôde ser lido pelo sistema. Confira esse laudo na ficha do paciente.',
  )
  assert.equal(
    exportSkippedEmptyMessage(3, 0),
    'Nenhum resultado pôde ser exportado: 3 laudos concluídos deste paciente não puderam ser lidos pelo sistema. Confira esses laudos na ficha do paciente.',
  )
})

// LAB-FIX-010 (AC2): literais decididos pelo @po (D1, D1b, D2), escritos por extenso.
test('LAB-FIX-010 AC2: sem descarte não há mensagem de descarte, mesmo com laudo legível', () => {
  assert.equal(exportSkippedEmptyMessage(0, 0), null)
  assert.equal(exportSkippedEmptyMessage(0, 5), null)
})

test('LAB-FIX-010 AC2: só ilegíveis (readable = 0) mantém o texto de hoje, singular e plural', () => {
  assert.equal(
    exportSkippedEmptyMessage(1, 0),
    'Nenhum resultado pôde ser exportado: 1 laudo concluído deste paciente não pôde ser lido pelo sistema. Confira esse laudo na ficha do paciente.',
  )
  assert.equal(
    exportSkippedEmptyMessage(3, 0),
    'Nenhum resultado pôde ser exportado: 3 laudos concluídos deste paciente não puderam ser lidos pelo sistema. Confira esses laudos na ficha do paciente.',
  )
})

test('LAB-FIX-010 AC2: ilegível junto de legível (readable ≥ 1) nomeia as duas coisas, singular e plural', () => {
  assert.equal(
    exportSkippedEmptyMessage(1, 1),
    'Nenhum resultado foi encontrado para exportar. Além disso, 1 laudo concluído deste paciente não pôde ser lido pelo sistema e ficou fora desta busca. Confira esse laudo na ficha do paciente.',
  )
  assert.equal(
    exportSkippedEmptyMessage(3, 2),
    'Nenhum resultado foi encontrado para exportar. Além disso, 3 laudos concluídos deste paciente não puderam ser lidos pelo sistema e ficaram fora desta busca. Confira esses laudos na ficha do paciente.',
  )
})

test('LAB-FIX-010 AC2: frase genérica fala em período só quando houve período pedido', () => {
  assert.equal(exportNothingFoundMessage(true), 'Nenhum resultado encontrado para este pet no período.')
  assert.equal(exportNothingFoundMessage(false), 'Nenhum resultado encontrado para este pet.')
})

// LAB-FIX-005 (AC2): aviso na ficha do paciente; texto final decidido pelo @po (D5).
test('LAB-FIX-005 AC2: a janela da ficha do paciente é de 50 laudos', () => {
  assert.strictEqual(PATIENT_LAUDO_WINDOW, 50)
})

test('LAB-FIX-005 AC2: sem laudo ilegível não há aviso na ficha', () => {
  assert.strictEqual(patientLaudosUnreadableNotice(0, 50), null)
  assert.strictEqual(patientLaudosUnreadableNotice(-1, 50), null)
})

test('LAB-FIX-005 AC2: aviso da ficha no singular e no plural, com a janela vinda do parâmetro', () => {
  assert.strictEqual(
    patientLaudosUnreadableNotice(1, 50),
    'Atenção: entre os 50 laudos mais recentes deste paciente, 1 laudo concluído não pôde ser lido pelo sistema. Os valores desse laudo não aparecem na tabela de evolução nem nos arquivos CSV e Excel. Isso não significa que o exame não existe: confira esse laudo antes de usar os dados.',
  )
  assert.strictEqual(
    patientLaudosUnreadableNotice(2, 50),
    'Atenção: entre os 50 laudos mais recentes deste paciente, 2 laudos concluídos não puderam ser lidos pelo sistema. Os valores desses laudos não aparecem na tabela de evolução nem nos arquivos CSV e Excel. Isso não significa que os exames não existem: confira esses laudos antes de usar os dados.',
  )
  assert.strictEqual(
    patientLaudosUnreadableNotice(3, 50),
    'Atenção: entre os 50 laudos mais recentes deste paciente, 3 laudos concluídos não puderam ser lidos pelo sistema. Os valores desses laudos não aparecem na tabela de evolução nem nos arquivos CSV e Excel. Isso não significa que os exames não existem: confira esses laudos antes de usar os dados.',
  )
  assert.strictEqual(
    patientLaudosUnreadableNotice(1, 7),
    'Atenção: entre os 7 laudos mais recentes deste paciente, 1 laudo concluído não pôde ser lido pelo sistema. Os valores desse laudo não aparecem na tabela de evolução nem nos arquivos CSV e Excel. Isso não significa que o exame não existe: confira esse laudo antes de usar os dados.',
  )
  // TEST-LF5-01 (gate do @qa): a janela também entra no texto plural.
  assert.strictEqual(
    patientLaudosUnreadableNotice(2, 7),
    'Atenção: entre os 7 laudos mais recentes deste paciente, 2 laudos concluídos não puderam ser lidos pelo sistema. Os valores desses laudos não aparecem na tabela de evolução nem nos arquivos CSV e Excel. Isso não significa que os exames não existem: confira esses laudos antes de usar os dados.',
  )
})

// REL-FIX-051 (B-49): frase somada ao 404 "nada exportado" quando o paciente tem
// mais laudos concluídos do que o limite lido. Literais da D2 do @po, letra a letra.
const SEARCH_NOTICE_P1 = 'Atenção: este paciente tem 201 laudos concluídos e a busca leu só os 200 mais recentes (pela data de envio). O laudo mais antigo não foi lido e pode ter resultados no período pedido.'
const SEARCH_NOTICE_PN = 'Atenção: este paciente tem 250 laudos concluídos e a busca leu só os 200 mais recentes (pela data de envio). Os 50 laudos mais antigos não foram lidos e podem ter resultados no período pedido.'
const SEARCH_NOTICE_S1 = 'Atenção: este paciente tem 201 laudos concluídos e a busca leu só os 200 mais recentes (pela data de envio). O laudo mais antigo não foi lido e pode ter resultados.'
const SEARCH_NOTICE_SN = 'Atenção: este paciente tem 250 laudos concluídos e a busca leu só os 200 mais recentes (pela data de envio). Os 50 laudos mais antigos não foram lidos e podem ter resultados.'

test('REL-FIX-051 AC1: total nulo, até o limite ou abaixo dele → null; 201 → singular com e sem período', () => {
  const nulls: Array<[number | null, number, boolean]> = [
    [null, 200, true],
    [null, 200, false],
    [200, 200, true],
    [200, 200, false],
    [0, 200, true],
    [150, 200, false],
  ]
  for (const [total, limit, period] of nulls) {
    assert.strictEqual(exportTruncatedSearchNotice(total, limit, period), null, `(${total}, ${limit}, ${period})`)
  }
  assert.strictEqual(exportTruncatedSearchNotice(201, 200, true), SEARCH_NOTICE_P1)
  assert.strictEqual(exportTruncatedSearchNotice(201, 200, false), SEARCH_NOTICE_S1)
})

test('REL-FIX-051 AC2: plural com e sem período; o limite vem do parâmetro', () => {
  assert.strictEqual(exportTruncatedSearchNotice(250, 200, true), SEARCH_NOTICE_PN)
  assert.strictEqual(exportTruncatedSearchNotice(250, 200, false), SEARCH_NOTICE_SN)
  assert.strictEqual(
    exportTruncatedSearchNotice(7, 5, true),
    'Atenção: este paciente tem 7 laudos concluídos e a busca leu só os 5 mais recentes (pela data de envio). Os 2 laudos mais antigos não foram lidos e podem ter resultados no período pedido.',
  )
  assert.strictEqual(
    exportTruncatedSearchNotice(6, 5, false),
    'Atenção: este paciente tem 6 laudos concluídos e a busca leu só os 5 mais recentes (pela data de envio). O laudo mais antigo não foi lido e pode ter resultados.',
  )
})
