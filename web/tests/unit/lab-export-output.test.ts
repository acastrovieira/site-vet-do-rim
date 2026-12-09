import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createRequire, register } from 'node:module'
import { afterEach, beforeEach, test } from 'node:test'
import {
  getRequest,
  IDS,
  resetRouteTestState,
  restoreRouteTestState,
  setupClinical,
} from './support/route-test-harness.ts'

/**
 * ITER-006 (AC9, Onda 6a): saída do export capturada ANTES do corte de
 * `api/lab/export/route.ts`. Os sha256 abaixo foram gerados pela rota ainda
 * monolítica (HEAD `665b1c9`) com estas fixtures sintéticas; depois do corte a
 * mesma rota (agora usando `src/lib/lab/export-*.ts`) tem de produzir os
 * mesmos bytes. CSV: corpo inteiro byte a byte. XLSX: o texto de cada entrada
 * do ZIP (o ZIP inteiro carrega data/hora e não é comparável). Os hashes de
 * `CAPTURED` seguem exigidos de `buildCsv`/`buildXlsx` chamados direto com
 * `ROUTE_ITEMS` (espécie `felino`, o valor gravado).
 *
 * REL-FIX-062 (B-105): a rota passa a escrever na coluna "Espécie" o rótulo do
 * `/lab` ("Gato" para `felino`); os hashes da rota ficam em `CAPTURED_ROTA`, e
 * um teste prova que são os dos construtores com os mesmos itens e só a
 * espécie trocada por "Gato" (só a coluna muda).
 */

register('./support/route-module-hooks.mjs', import.meta.url)

const exportRoute = await import('../../src/app/api/lab/export/route.ts')
const { buildCsv, escapeCsvCell } = await import('../../src/lib/lab/export-csv.ts')
const { buildXlsx, escapeXml } = await import('../../src/lib/lab/export-xlsx.ts')
const { categoryKey, CATEGORIA_LABELS, PARAM_LABELS, STATUS_LABELS } = await import('../../src/lib/lab/export-format.ts')
type ExamItem = import('../../src/lib/lab/export-format.ts').ExamItem
const requireCjs = createRequire(import.meta.url)

beforeEach(resetRouteTestState)
afterEach(restoreRouteTestState)

const sha256 = (value: string | Uint8Array) => createHash('sha256').update(value).digest('hex')

/** Evidência local com observação canônica (caminho `extracao_local`). */
function observation(input: {
  parameter: string
  printedUnit: string | null
  source: 'laboratory_report' | 'not_available'
  min: number | null
  max: number | null
  status: 'below' | 'within' | 'above' | 'not_classified'
}) {
  return {
    parameter: input.parameter,
    measurement: { value: null, printedValue: '', qualifier: 'exact', printedUnit: input.printedUnit, canonicalUnit: null },
    reference: { min: input.min, max: input.max, printedText: null, printedUnit: null, canonicalUnit: null, source: input.source },
    assessment: { status: input.status },
    evidence: { source: 'pdf-text', page: 1, reviewed: true },
  }
}

const pet = { id: IDS.petA, clinic_id: IDS.clinicA, nome: 'Pet; "Sintético"', especie: 'felino' }

function laudos() {
  return [
    {
      id: IDS.laudoA,
      pet_id: IDS.petA,
      clinic_id: IDS.clinicA,
      status: 'concluido',
      nome_arquivo: 'laudo-a.pdf',
      tipo_exame: 'hemograma, bioquímica',
      created_at: '2025-10-02T12:00:00.000Z',
      resultado_ia: {
        serie_vermelha: { hematocrito: 37.5, hemacias: 6.1 },
        serie_branca: { leucocitos_totais: 12000 },
        plaquetas: { contagem: 250000 },
        bioquimica: { creatinina: 2.4, ureia: 85, alt_tgp: 40, potassio: 3.1 },
        data_coleta: '2025-09-30',
        laboratorio: 'Lab "Sintético", <unidade> & cia',
        unidades: { ureia: 'mg/dL' },
        extracao_local: {
          schema_version: 2,
          parser_version: 'sintetico-1',
          source: 'pdf-text',
          reviewed: true,
          items: [
            {
              parametro: 'creatinina', valor: 2.4, unidade: 'mg/dL', ref_min: 0.8, ref_max: 1.8,
              observation: observation({ parameter: 'creatinina', printedUnit: 'mg/dL', source: 'laboratory_report', min: 0.8, max: 1.8, status: 'above' }),
            },
            {
              parametro: 'potassio', valor: 3.1, unidade: 'mmol/L', ref_min: 3.5, ref_max: 5.5,
              observation: observation({ parameter: 'potassio', printedUnit: 'mEq/L', source: 'laboratory_report', min: 3.5, max: 5.5, status: 'below' }),
            },
            {
              parametro: 'hematocrito', valor: 37.5, unidade: '%', ref_min: null, ref_max: null,
              observation: observation({ parameter: 'hematocrito', printedUnit: '%', source: 'not_available', min: 30, max: 45, status: 'within' }),
            },
            // Evidência sem observação: unidade vem do item.
            { parametro: 'alt_tgp', valor: 40, unidade: 'U/L', ref_min: null, ref_max: null },
          ],
        },
      },
    },
    {
      id: IDS.laudoB,
      pet_id: IDS.petA,
      clinic_id: IDS.clinicA,
      status: 'concluido',
      nome_arquivo: 'laudo-b.pdf',
      tipo_exame: 'bioquimica',
      created_at: '2025-09-01T12:00:00.000Z',
      resultado_ia: {
        // Sem data de coleta, laboratório não textual e sem unidades.
        bioquimica: { creatinina: 1.2, fosforo: 5 },
        data_coleta: null,
        laboratorio: null,
      },
    },
  ]
}

async function exportBody(format: 'csv' | 'xlsx', tableCounts?: Record<string, number>) {
  setupClinical({ tables: { pets: [pet], laudos_pdf: laudos() }, tableCounts })
  const response = await exportRoute.GET(getRequest(`/api/lab/export?petId=${IDS.petA}&format=${format}`))
  assert.equal(response.status, 200)
  return new Uint8Array(await response.arrayBuffer())
}

const XLSX_ENTRIES = [
  '[Content_Types].xml',
  '_rels/.rels',
  'xl/workbook.xml',
  'xl/_rels/workbook.xml.rels',
  'xl/worksheets/sheet1.xml',
  'xl/sharedStrings.xml',
] as const

function xlsxEntryHashes(bytes: Uint8Array) {
  const AdmZip = requireCjs('adm-zip') as typeof import('adm-zip')
  const zip = new AdmZip(Buffer.from(bytes))
  assert.deepEqual(zip.getEntries().map((entry) => entry.entryName).sort(), [...XLSX_ENTRIES].sort())
  return Object.fromEntries(XLSX_ENTRIES.map((name) => [name, sha256(zip.readAsText(name, 'utf8'))]))
}

async function withRequire<T>(fn: () => Promise<T>): Promise<T> {
  // A rota usa `require('adm-zip')` tardio (o bundler do Next resolve); no Node
  // puro o teste injeta um equivalente, como em api-handlers-lab.test.ts.
  const globals = globalThis as { require?: unknown }
  const previous = globals.require
  globals.require = requireCjs
  try {
    return await fn()
  } finally {
    if (previous === undefined) delete globals.require
    else globals.require = previous
  }
}

/** sha256 capturados em `665b1c9` (rota monolítica), antes do corte. */
const XLSX_COMMON = {
  '[Content_Types].xml': '88233bc491d10828a5a1f327055d3a443044721156095a38834575797c26aa4e',
  '_rels/.rels': '0f1a595970d369fa6b683d76ca7fb977bd6cb64e7d8fd890722532683b765125',
  'xl/workbook.xml': '65b334f264aeca6ae927764f733120b95a1106bbb37614a050c58fda92ab696d',
  'xl/_rels/workbook.xml.rels': 'a68067001831f541d651c04f41805fcecdb598af4673240c05cd2a724fa3515b',
}
export const CAPTURED = {
  csv: '0eaeaa48a6f0a9c02daf658b05e6d5b0e2bd987f1e56388b1009cb11c2825d52',
  csvTruncated: 'b5954603611378165701badd56649d8cdfe31138de8b46a86732e9c153758be9',
  xlsx: {
    ...XLSX_COMMON,
    'xl/worksheets/sheet1.xml': 'b2a37657ec843b37929892f1e7c82432a5da930434e600bbeb816dce55c3862c',
    'xl/sharedStrings.xml': '19e7c406bcc8c2dba565515a936425deaf052b1a191162390d854bc50d658e31',
  },
  xlsxTruncated: {
    ...XLSX_COMMON,
    'xl/worksheets/sheet1.xml': '022c28a5e4377e26c159e8c9da30c6a405291d2d73b66c4be895f6330c0d79d4',
    'xl/sharedStrings.xml': '16fb5fd8952ff24d94619fe1003f75da936cec96dca09d8d3210626abd5b70eb',
  },
} as const

/**
 * REL-FIX-062 (AC4): hashes da rota com o rótulo da espécie ("Gato"), medidos
 * pelo `@po`. Só `csv`, `csvTruncated` e `xl/sharedStrings.xml` mudam; as
 * outras cinco entradas do XLSX (inclusive `sheet1.xml`) são as de `CAPTURED`.
 */
const CAPTURED_ROTA = {
  csv: '7ea23c29f6cab24082de2424e067c239c148120aa9b3e5c5dae9964264df7bb9',
  csvTruncated: '2f7cf8d27c6b69e0f045727710f501c88af65c2cfeb161708ffcb92ca2507c64',
  xlsx: {
    ...CAPTURED.xlsx,
    'xl/sharedStrings.xml': 'a8599642cd89d55fc17161f8f2b443e5d3799c8f64b425f860d40040004648a1',
  },
  xlsxTruncated: {
    ...CAPTURED.xlsxTruncated,
    'xl/sharedStrings.xml': '4a9a922c6f68cb3fc90df2b982dd4fcee5bd06744885b274be672edac9f3d96d',
  },
} as const

test('export capturado (CSV): bytes idênticos aos da rota antes do corte, inclusive caminho extracao_local', async () => {
  const bytes = await exportBody('csv')
  assert.equal(sha256(bytes), CAPTURED_ROTA.csv)
  const lines = new TextDecoder().decode(bytes).split('\r\n')
  // Leitura humana do que o hash fixa: evidência local com referência impressa
  // (creatinina acima, potássio abaixo com a unidade impressa), referência não
  // impressa sem faixa, valor sem evidência com status indisponível.
  assert.ok(lines.some((line) => line.startsWith('2025-09-30,Bioquímica Renal,Creatinina,"2,4",mg/dL,"0,8","1,8",Elevado,Gato,')))
  assert.ok(lines.some((line) => line.startsWith('2025-09-30,Bioquímica Renal,Potássio,"3,1",mEq/L,"3,5","5,5",Reduzido,Gato,')))
  assert.ok(lines.some((line) => line.startsWith('2025-09-30,Série Vermelha,Hematócrito,"37,5",%,,,Normal,Gato,')))
  assert.ok(lines.some((line) => line.startsWith('2025-09-30,Bioquímica Renal,Uréia,85,mg/dL,,,—,Gato,')))
  assert.equal(lines.at(-1), ',Bioquímica Renal,Fósforo,5,,,,—,Gato,,bioquimica')

  assert.equal(sha256(await exportBody('csv', { laudos_pdf: 250 })), CAPTURED_ROTA.csvTruncated)
})

test('export capturado (XLSX): texto de cada entrada idêntico ao da rota antes do corte', async () => {
  await withRequire(async () => {
    assert.deepEqual(xlsxEntryHashes(await exportBody('xlsx')), CAPTURED_ROTA.xlsx)
    assert.deepEqual(xlsxEntryHashes(await exportBody('xlsx', { laudos_pdf: 250 })), CAPTURED_ROTA.xlsxTruncated)
  })
})

// ---------------------------------------------------------------------------
// Módulos `src/lib/lab/export-*.ts` chamados direto (depois do corte)
// ---------------------------------------------------------------------------

const LAB_A = { nome_arquivo: 'laudo-a.pdf', laboratorio: 'Lab "Sintético", <unidade> & cia', tipo_exame: 'hemograma, bioquímica' }
const LAB_B = { nome_arquivo: 'laudo-b.pdf', laboratorio: null, tipo_exame: 'bioquimica' }
function item(partial: Partial<ExamItem> & Pick<ExamItem, 'parametro' | 'categoria' | 'valor'>): ExamItem {
  return {
    unidade: null, ref_min: null, ref_max: null, status_ref: 'indisponivel', data_coleta: '2025-09-30',
    especie: 'felino', extracted_at: '2025-10-02T12:00:00.000Z', laudos_pdf: LAB_A, ...partial,
  }
}

/**
 * Os itens, na ordem final, que a rota montava a partir de `laudos()` antes da
 * REL-FIX-062: espécie com o valor gravado (`felino`). Hoje a rota monta os
 * mesmos itens com o rótulo ("Gato"); ver o teste de `CAPTURED_ROTA` abaixo.
 */
const ROUTE_ITEMS: ExamItem[] = [
  item({ parametro: 'ureia', categoria: 'bioquimica_renal', valor: 85, unidade: 'mg/dL' }),
  item({ parametro: 'creatinina', categoria: 'bioquimica_renal', valor: 2.4, unidade: 'mg/dL', ref_min: 0.8, ref_max: 1.8, status_ref: 'alto' }),
  item({ parametro: 'potassio', categoria: 'bioquimica_renal', valor: 3.1, unidade: 'mEq/L', ref_min: 3.5, ref_max: 5.5, status_ref: 'baixo' }),
  item({ parametro: 'hemacias', categoria: 'serie_vermelha', valor: 6.1 }),
  item({ parametro: 'hematocrito', categoria: 'serie_vermelha', valor: 37.5, unidade: '%', status_ref: 'normal' }),
  item({ parametro: 'leucocitos_totais', categoria: 'serie_branca', valor: 12000 }),
  item({ parametro: 'plaquetas_contagem', categoria: 'plaquetas', valor: 250000 }),
  item({ parametro: 'alt_tgp', categoria: 'bioquimica_hepatica', valor: 40, unidade: 'U/L' }),
  item({ parametro: 'creatinina', categoria: 'bioquimica_renal', valor: 1.2, data_coleta: null, extracted_at: '2025-09-01T12:00:00.000Z', laudos_pdf: LAB_B }),
  item({ parametro: 'fosforo', categoria: 'bioquimica_renal', valor: 5, data_coleta: null, extracted_at: '2025-09-01T12:00:00.000Z', laudos_pdf: LAB_B }),
]
const NOTICE = 'AVISO: arquivo parcial. Exportados os 200 laudos mais recentes de 250; 50 laudos mais antigos ficaram fora deste arquivo.'

function xlsxEntries(buffer: Buffer) {
  const AdmZip = requireCjs('adm-zip') as typeof import('adm-zip')
  const zip = new AdmZip(buffer)
  return Object.fromEntries(XLSX_ENTRIES.map((name) => [name, zip.readAsText(name, 'utf8')]))
}

test('buildCsv(items, truncationNotice) direto: mesmos bytes capturados da rota monolítica', () => {
  assert.equal(sha256(buildCsv(ROUTE_ITEMS, null)), CAPTURED.csv)
  assert.equal(sha256(buildCsv(ROUTE_ITEMS, NOTICE)), CAPTURED.csvTruncated)
})

test('buildXlsx(items, petNome, truncationNotice) direto: mesmas entradas XML capturadas da rota monolítica', async () => {
  await withRequire(async () => {
    assert.deepEqual(xlsxEntryHashes(buildXlsx(ROUTE_ITEMS, pet.nome, null)), CAPTURED.xlsx)
    assert.deepEqual(xlsxEntryHashes(buildXlsx(ROUTE_ITEMS, pet.nome, NOTICE)), CAPTURED.xlsxTruncated)
  })
})

test('REL-FIX-062 AC4: os hashes da rota s\u00e3o os dos construtores com os mesmos itens e s\u00f3 a esp\u00e9cie trocada por "Gato"', async () => {
  const comRotulo = ROUTE_ITEMS.map((routeItem) => ({ ...routeItem, especie: 'Gato' }))
  assert.equal(sha256(buildCsv(comRotulo, null)), CAPTURED_ROTA.csv)
  assert.equal(sha256(buildCsv(comRotulo, NOTICE)), CAPTURED_ROTA.csvTruncated)
  assert.notEqual(CAPTURED_ROTA.csv, CAPTURED.csv)
  await withRequire(async () => {
    assert.deepEqual(xlsxEntryHashes(buildXlsx(comRotulo, pet.nome, null)), CAPTURED_ROTA.xlsx)
    assert.deepEqual(xlsxEntryHashes(buildXlsx(comRotulo, pet.nome, NOTICE)), CAPTURED_ROTA.xlsxTruncated)
  })
})

test('buildCsv: campos nulos, status sem rótulo cai no valor cru e laudo ausente vira célula vazia', () => {
  const csv = buildCsv([
    item({ parametro: 'parametro_novo', categoria: 'categoria_nova', valor: null, status_ref: 'status_novo', data_coleta: null, laudos_pdf: null }),
    item({ parametro: 'sodio', categoria: 'bioquimica_renal', valor: 0.5, status_ref: null }),
  ], null)
  const lines = csv.split('\r\n')
  assert.equal(lines[0].charCodeAt(0), 0xfeff, 'BOM UTF-8')
  assert.equal(lines[1], ',categoria_nova,parametro_novo,,,,,status_novo,felino,,')
  assert.equal(lines[2], '2025-09-30,Bioquímica Renal,Sódio,"0,5",,,,,felino,"Lab ""Sintético"", <unidade> & cia","hemograma, bioquímica"')
  assert.equal(lines.length, 3)
})

test('escapeCsvCell: vazio para null/undefined, número cru, fórmula neutralizada e aspas para separadores', () => {
  assert.equal(escapeCsvCell(null), '')
  assert.equal(escapeCsvCell(undefined), '')
  assert.equal(escapeCsvCell(-3), '-3', 'número negativo não é fórmula')
  assert.equal(escapeCsvCell('=1+1'), "'=1+1")
  assert.equal(escapeCsvCell('\t@SUM(A1)'), "'\t@SUM(A1)")
  assert.equal(escapeCsvCell('a;b'), '"a;b"')
  assert.equal(escapeCsvCell('linha\nnova'), '"linha\nnova"')
  assert.equal(escapeCsvCell('cr\r'), '"cr\r"')
  assert.equal(escapeCsvCell('texto simples'), 'texto simples')
})

test('buildXlsx: nulos viram texto vazio, status sem rótulo vira vazio e o nome da aba é saneado e limitado', async () => {
  await withRequire(async () => {
    const entries = xlsxEntries(buildXlsx([
      item({ parametro: 'parametro_novo', categoria: 'categoria_nova', valor: null, status_ref: 'status_novo', data_coleta: null, laudos_pdf: null }),
    ], 'Nome/Com:Barras*E?Colchetes[] muito longo', null))
    assert.match(entries['xl/workbook.xml'], /<sheet name="Resultados Nome Com Barras E Co" sheetId="1" r:id="rId1"\/>/)
    assert.match(entries['xl/worksheets/sheet1.xml'], /<row r="2"><c r="A2" t="s"><v>11<\/v><\/c><c r="B2" t="s"><v>12<\/v><\/c><c r="C2" t="s"><v>13<\/v><\/c><c r="D2" t="s"><v>11<\/v><\/c>/)
    assert.match(entries['xl/worksheets/sheet1.xml'], /<c r="H2" t="s"><v>11<\/v><\/c>/, 'status sem rótulo vira texto vazio no XLSX')
    assert.match(entries['xl/sharedStrings.xml'], /count="15" uniqueCount="15"/)
  })
})

test('escapeXml: remove caracteres de controle inválidos e escapa entidades', () => {
  assert.equal(escapeXml('a\u0000b\u0008c\u000Bd\u001Fe\uFFFEf\tg\nh'), 'abcdef\tg\nh')
  assert.equal(escapeXml(`<a href="x">'&'</a>`), '&lt;a href=&quot;x&quot;&gt;&apos;&amp;&apos;&lt;/a&gt;')
})

test('categoryKey e rótulos: cada categoria do laboratório tem chave e rótulo', () => {
  assert.equal(categoryKey('hemacias'), 'serie_vermelha')
  assert.equal(categoryKey('linfocitos'), 'serie_branca')
  assert.equal(categoryKey('plaquetas_vpm'), 'plaquetas')
  assert.equal(categoryKey('ast_tgo'), 'bioquimica_hepatica')
  assert.equal(categoryKey('creatinina'), 'bioquimica_renal')
  assert.equal(Object.keys(PARAM_LABELS).length, 25)
  assert.deepEqual(Object.keys(CATEGORIA_LABELS).sort(), ['bioquimica_hepatica', 'bioquimica_renal', 'plaquetas', 'serie_branca', 'serie_vermelha'])
  assert.deepEqual(STATUS_LABELS, { normal: 'Normal', alto: 'Elevado', baixo: 'Reduzido', indisponivel: '—' })
})
