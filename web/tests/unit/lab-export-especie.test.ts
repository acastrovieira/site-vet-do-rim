import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire, register } from 'node:module'
import { resolve } from 'node:path'
import { afterEach, beforeEach, test } from 'node:test'
import {
  getRequest,
  IDS,
  resetRouteTestState,
  restoreRouteTestState,
  setupClinical,
} from './support/route-test-harness.ts'

// REL-FIX-062 (B-105): a exportação do `/lab` (CSV e XLSX) escreve na coluna "Espécie" o rótulo do
// `/lab` (`especieLabel`), não o valor gravado em `pets.especie`. Um ponto só, na rota; `buildCsv` e
// `buildXlsx` repassam o que recebem. Esperados escritos à mão (acento por escape), não derivados do
// mapa do módulo. Dados sintéticos: nenhum nome real, UUID real nem texto de laudo.

register('./support/route-module-hooks.mjs', import.meta.url)

const exportRoute = await import('../../src/app/api/lab/export/route.ts')
const { buildCsv } = await import('../../src/lib/lab/export-csv.ts')
const { buildXlsx } = await import('../../src/lib/lab/export-xlsx.ts')
type ExamItem = import('../../src/lib/lab/export-format.ts').ExamItem
const requireCjs = createRequire(import.meta.url)
const webRoot = resolve(import.meta.dirname, '../..')

beforeEach(resetRouteTestState)
afterEach(restoreRouteTestState)

const CABECALHO_ESPECIE = 'Esp\u00e9cie'
const TRACO = '\u2014'

// AC1 e AC2: os nove valores do enum, nesta ordem, e o rótulo esperado de cada um.
const NOVE: ReadonlyArray<readonly [string, string]> = [
  ['canino', 'C\u00e3o'],
  ['felino', 'Gato'],
  ['equino', 'Equino'],
  ['bovino', 'Bovino'],
  ['suino', 'Su\u00edno'],
  ['ave', 'Ave'],
  ['roedor', 'Roedor'],
  ['reptil', 'R\u00e9ptil'],
  ['outro', 'Outro'],
]

// AC3: fora do enum, ausente e nome de membro herdado (decisão D2).
const FORA_DO_ENUM: ReadonlyArray<readonly [string, string]> = [
  ['Canino', 'Canino'],
  ['cao', 'Cao'],
  ['', TRACO],
  ['  ', TRACO],
  ['constructor', 'Constructor'],
]

function laudo(id: string, dataColeta: string, createdAt: string) {
  return {
    id,
    pet_id: IDS.petA,
    clinic_id: IDS.clinicA,
    status: 'concluido',
    nome_arquivo: 'laudo-sintetico.pdf',
    tipo_exame: 'bioquimica',
    created_at: createdAt,
    resultado_ia: {
      bioquimica: { creatinina: 1.2, ureia: 40 },
      data_coleta: dataColeta,
      laboratorio: 'Lab Sintetico',
    },
  }
}

/** Dois laudos com dois parâmetros cada: quatro linhas de dados por arquivo. */
function tabelas(especie: string) {
  return {
    pets: [{ id: IDS.petA, clinic_id: IDS.clinicA, nome: 'Paciente Sintetico', especie }],
    laudos_pdf: [
      laudo(IDS.laudoA, '2025-10-30', '2025-10-31T12:00:00.000Z'),
      laudo(IDS.laudoB, '2025-09-30', '2025-10-01T12:00:00.000Z'),
    ],
  }
}

async function exportar(especie: string, format: 'csv' | 'xlsx') {
  setupClinical({ tables: tabelas(especie) })
  const response = await exportRoute.GET(getRequest(`/api/lab/export?petId=${IDS.petA}&format=${format}`))
  assert.equal(response.status, 200, `${format} ${JSON.stringify(especie)}`)
  return Buffer.from(await response.arrayBuffer())
}

/** Leitor de CSV com aspas (RFC 4180): devolve as linhas já divididas em células. */
function lerCsv(texto: string): string[][] {
  assert.equal(texto.charCodeAt(0), 0xfeff, 'BOM UTF-8')
  return texto.slice(1).split('\r\n').map((linha) => {
    const celulas: string[] = []
    let atual = ''
    let aspas = false
    for (let i = 0; i < linha.length; i++) {
      const c = linha[i]
      if (aspas) {
        if (c === '"' && linha[i + 1] === '"') {
          atual += '"'
          i++
        } else if (c === '"') aspas = false
        else atual += c
      } else if (c === '"') aspas = true
      else if (c === ',') {
        celulas.push(atual)
        atual = ''
      } else atual += c
    }
    celulas.push(atual)
    return celulas
  })
}

/** Coluna "Espécie" de cada linha de dados do CSV. */
function especiesDoCsv(bytes: Buffer): string[] {
  const [cabecalho, ...dados] = lerCsv(bytes.toString('utf8'))
  const coluna = cabecalho.indexOf(CABECALHO_ESPECIE)
  assert.equal(coluna, 8, 'cabe\u00e7alho "Esp\u00e9cie" na 9\u00aa coluna')
  assert.equal(dados.length, 4, 'quatro linhas de dados (dois laudos, dois par\u00e2metros)')
  return dados.map((linha) => linha[coluna])
}

function desescaparXml(texto: string): string {
  return texto
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
}

/** Célula da coluna I de cada linha de dados do XLSX, lida pela string compartilhada. */
function especiesDoXlsx(bytes: Buffer): string[] {
  const AdmZip = requireCjs('adm-zip') as typeof import('adm-zip')
  const zip = new AdmZip(bytes)
  const compartilhadas = [...zip.readAsText('xl/sharedStrings.xml', 'utf8').matchAll(/<si><t>([\s\S]*?)<\/t><\/si>/g)]
    .map((m) => desescaparXml(m[1]))
  const planilha = zip.readAsText('xl/worksheets/sheet1.xml', 'utf8')
  const celulas = [...planilha.matchAll(/<c r="I(\d+)" t="s"><v>(\d+)<\/v><\/c>/g)].map(
    (m) => [Number(m[1]), compartilhadas[Number(m[2])]] as const,
  )
  assert.deepEqual(celulas.map(([linha]) => linha), [1, 2, 3, 4, 5], 'coluna I: cabe\u00e7alho e quatro linhas de dados')
  assert.equal(celulas[0][1], CABECALHO_ESPECIE)
  return celulas.slice(1).map(([, texto]) => texto)
}

async function comRequire<T>(fn: () => Promise<T>): Promise<T> {
  // A rota usa `require('adm-zip')` tardio; no Node puro o teste injeta um equivalente, como em
  // lab-export-output.test.ts.
  const globals = globalThis as { require?: unknown }
  const anterior = globals.require
  globals.require = requireCjs
  try {
    return await fn()
  } finally {
    if (anterior === undefined) delete globals.require
    else globals.require = anterior
  }
}

test('REL-FIX-062 AC1: CSV escreve o r\u00f3tulo dos nove valores em todas as linhas de dados', async () => {
  const obtidos: string[] = []
  for (const [valor, rotulo] of NOVE) {
    const especies = await especiesDoCsv(await exportar(valor, 'csv'))
    assert.deepEqual(especies, [rotulo, rotulo, rotulo, rotulo], `CSV ${valor}`)
    obtidos.push(especies[0])
  }
  assert.deepEqual(obtidos, ['C\u00e3o', 'Gato', 'Equino', 'Bovino', 'Su\u00edno', 'Ave', 'Roedor', 'R\u00e9ptil', 'Outro'])
})

test('REL-FIX-062 AC2: XLSX escreve o r\u00f3tulo dos nove valores na coluna I de todas as linhas de dados', async () => {
  await comRequire(async () => {
    const obtidos: string[] = []
    for (const [valor, rotulo] of NOVE) {
      const especies = especiesDoXlsx(await exportar(valor, 'xlsx'))
      assert.deepEqual(especies, [rotulo, rotulo, rotulo, rotulo], `XLSX ${valor}`)
      obtidos.push(especies[0])
    }
    assert.deepEqual(obtidos, ['C\u00e3o', 'Gato', 'Equino', 'Bovino', 'Su\u00edno', 'Ave', 'Roedor', 'R\u00e9ptil', 'Outro'])
  })
})

test('REL-FIX-062 AC3: fora do enum sai com a inicial mai\u00fascula; vazio e s\u00f3 espa\u00e7os saem com tra\u00e7o; sem membro herdado', async () => {
  await comRequire(async () => {
    for (const [valor, rotulo] of FORA_DO_ENUM) {
      const quatro = [rotulo, rotulo, rotulo, rotulo]
      assert.deepEqual(especiesDoCsv(await exportar(valor, 'csv')), quatro, `CSV ${JSON.stringify(valor)}`)
      assert.deepEqual(especiesDoXlsx(await exportar(valor, 'xlsx')), quatro, `XLSX ${JSON.stringify(valor)}`)
    }
  })
})

// AC5: o mapeamento é da rota; os construtores repassam o valor recebido (mapear de novo neles seria
// idempotente e esconderia a falta do mapeamento na rota).
function itemDireto(especie: string): ExamItem {
  return {
    parametro: 'creatinina',
    categoria: 'bioquimica_renal',
    valor: 1.2,
    unidade: null,
    ref_min: null,
    ref_max: null,
    status_ref: 'indisponivel',
    data_coleta: '2025-09-30',
    especie,
    extracted_at: '2025-10-01T12:00:00.000Z',
    laudos_pdf: { nome_arquivo: 'laudo-sintetico.pdf', laboratorio: 'Lab Sintetico', tipo_exame: 'bioquimica' },
  }
}

test('REL-FIX-062 AC5: buildCsv e buildXlsx chamados direto repassam o valor recebido, sem mapear', async () => {
  for (const especie of ['felino', 'reptil', 'canino']) {
    const linhas = lerCsv(buildCsv([itemDireto(especie)], null))
    assert.equal(linhas[0][8], CABECALHO_ESPECIE)
    assert.equal(linhas[1][8], especie, `buildCsv ${especie}`)
    assert.equal(linhas.length, 2)
  }
  await comRequire(async () => {
    for (const especie of ['felino', 'reptil', 'canino']) {
      const buffer = buildXlsx([itemDireto(especie), itemDireto(especie), itemDireto(especie), itemDireto(especie)], 'Paciente Sintetico', null)
      assert.deepEqual(especiesDoXlsx(buffer), [especie, especie, especie, especie], `buildXlsx ${especie}`)
    }
  })
})

test('REL-FIX-062 AC5: export-csv, export-xlsx e export-format n\u00e3o citam o m\u00f3dulo de esp\u00e9cie', () => {
  for (const rel of ['src/lib/lab/export-csv.ts', 'src/lib/lab/export-xlsx.ts', 'src/lib/lab/export-format.ts']) {
    const fonte = readFileSync(resolve(webRoot, rel), 'utf8')
    assert.doesNotMatch(fonte, /especie-paciente|especieLabel|ESPECIE_PACIENTE_ROTULOS|ESPECIES_PACIENTE/, rel)
  }
})
