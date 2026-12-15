// Story REL-FIX-109 (B-54): na tabela evolutiva da ficha do paciente, o valor sem
// unidade registrada é marcado na própria célula, em vez de aparecer sob a unidade
// dos outros exames (decisão do dono, 2026-12-15). A coluna "Unidade", a tendência
// e a exportação não mudam; nenhuma unidade é presumida nem convertida.
// Dados sintéticos; esperados literais escritos à mão (o componente não é oráculo).
import assert from 'node:assert/strict'
import test from 'node:test'

import { SEM_EXTRACAO_LOCAL, laudoSintetico } from './support/laudo-items-nao-lista.ts'
import { carregarTsx, renderizar } from './support/render/render.ts'

const { LabEvolutionTable } = await carregarTsx('components/lab/LabEvolutionTable.tsx')

const LEGENDA = 'Unidade não registrada neste exame; a coluna Unidade não vale para este valor'
const MARCA_SR = '<span class="sr-only"> registrada neste exame</span>'

interface LaudoOpcoes {
  id: string
  data: string
  creatinina?: number
  unidades?: Record<string, unknown>
  extracaoLocal?: unknown
}

/** Laudo concluído sintético; sem `creatinina`, o laudo entra sem o parâmetro. */
function laudo({ id, data, creatinina, unidades, extracaoLocal = SEM_EXTRACAO_LOCAL }: LaudoOpcoes) {
  const base = laudoSintetico(id, extracaoLocal)
  return {
    ...base,
    resultado_ia: {
      ...base.resultado_ia,
      data_coleta: data,
      bioquimica: creatinina === undefined ? {} : { creatinina },
      ...(unidades ? { unidades } : {}),
    },
  }
}

const COM_MG_DL = { creatinina: 'mg/dL' }
const A_MG_DL = laudo({ id: 'laudo-sintetico-b54-a', data: '2025-09-30', creatinina: 2.1, unidades: COM_MG_DL })
const B_SEM_UNIDADES = laudo({ id: 'laudo-sintetico-b54-b', data: '2025-10-30', creatinina: 177 })

const evidenciaLocal = (unidade: unknown, extra: Record<string, unknown> = {}) => ({
  reviewed: true,
  items: [{ parametro: 'creatinina', valor: 177, unidade, ref_min: null, ref_max: null, ...extra }],
})

const render = (laudos: unknown[]) => renderizar(LabEvolutionTable, { laudos, especie: 'canino' })

/** HTML da linha `<tr>` da creatinina. */
function linhaCreatinina(html: string): string {
  const linhas = html.match(/<tr\b[^>]*>(?:(?!<\/tr>)[\s\S])*<\/tr>/g) ?? []
  const achadas = linhas.filter((linha) => linha.includes('>Creatinina</td>'))
  assert.equal(achadas.length, 1, html)
  return achadas[0]
}

/** HTML interno de cada `<td>` da linha. */
const celulasHtml = (linha: string) => [...linha.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/g)].map((m) => m[1])
const semTags = (fragmento: string) => fragmento.replace(/<[^>]*>/g, '')
/** Texto das células da linha da creatinina, sem as tags. */
const celulas = (html: string) => celulasHtml(linhaCreatinina(html)).map(semTags)
const ocorrencias = (html: string, trecho: string) => html.split(trecho).length - 1

/** Célula do valor sem unidade: texto exato e o trecho para leitor de tela em `sr-only`. */
function assertCelulaMarcada(celulaHtml: string, textoEsperado: string) {
  assert.equal(semTags(celulaHtml), textoEsperado, celulaHtml)
  assert.ok(celulaHtml.includes(`sem unidade${MARCA_SR}`), celulaHtml)
}

function assertSemMarcaNemLegenda(html: string) {
  assert.ok(!html.includes('sem unidade'), html)
  assert.ok(!html.includes(LEGENDA), html)
}

// ── AC1: valor sem unidade ao lado de outro com unidade ──────────────────────

test('AC1: a célula do 177 sem unidade ganha a marca; 2,1 e a coluna Unidade ficam como estão; legenda uma vez', () => {
  const html = render([A_MG_DL, B_SEM_UNIDADES])
  const texto = celulas(html)
  assert.deepEqual(texto.slice(0, 4), ['Creatinina', 'mg/dL', '—', '2,1'])
  // (a) célula do 177
  assertCelulaMarcada(celulasHtml(linhaCreatinina(html))[4], '177 sem unidade registrada neste exame')
  // (b) célula do 2,1
  assert.equal(texto[3], '2,1')
  // (c) coluna "Unidade"
  assert.equal(texto[1], 'mg/dL')
  // (d) legenda
  assert.equal(ocorrencias(html, LEGENDA), 1, html)
  assert.equal(ocorrencias(html, 'sem unidade'), 2, html)
})

// ── AC2: unidades iguais ou todas registradas, sem mudança ───────────────────

test('AC2: unidades iguais (2,1 e 1,8 mg/dL): sem marca, sem legenda nova, linha igual ao literal', () => {
  const html = render([
    A_MG_DL,
    laudo({ id: 'laudo-sintetico-b54-c', data: '2025-10-30', creatinina: 1.8, unidades: COM_MG_DL }),
  ])
  assertSemMarcaNemLegenda(html)
  // O ícone da tendência é SVG do lucide-react: o literal fixa só a classe dele.
  const linha = linhaCreatinina(html).replace(/<svg\b[^>]*?class="([^"]*)"[^>]*>[\s\S]*?<\/svg>/g,'<svg class="$1"></svg>')
  const valor = 'px-3 py-2.5 text-center text-[13px] font-semibold transition-colors text-slate-800 dark:text-white'
  const esperado = '<tr class="group transition-colors duration-100 bg-white dark:bg-transparent">'
    + '<td class="sticky left-0 z-10 whitespace-nowrap border-r border-slate-100/80 px-4 py-2.5 text-[13px] font-semibold text-slate-700 dark:border-white/10 dark:text-science-100 bg-white dark:bg-[#0F2244]">Creatinina</td>'
    + '<td class="px-3 py-2.5 text-xs font-medium text-slate-400 dark:text-science-400">mg/dL</td>'
    + '<td class="px-3 py-2.5 text-center text-[11px] text-slate-300 dark:text-science-500">—</td>'
    + `<td class="${valor}">2,1</td>`
    + `<td class="${valor}">1,8</td>`
    + '<td class="px-2 py-2.5 text-center"><svg class="lucide lucide-trending-down h-3 w-3 text-blue-500"></svg><span class="sr-only">Descendo</span></td>'
    + '</tr>'
  assert.equal(linha, esperado)
})

test('AC2: unidades diferentes, todas registradas (mg/dL e µmol/L): coluna varia, sem marca, sem legenda nova', () => {
  const html = render([
    A_MG_DL,
    laudo({ id: 'laudo-sintetico-b54-d', data: '2025-10-30', creatinina: 177, unidades: { creatinina: 'µmol/L' } }),
  ])
  assertSemMarcaNemLegenda(html)
  assert.deepEqual(celulas(html), ['Creatinina', 'varia', '—', '2,1', '177', ''])
})

// ── AC4: tendência como está ────────────────────────────────────────────────

test('AC4: tendência vazia na linha com valor sem unidade e Descendo na linha de unidades iguais', () => {
  const comMarca = celulasHtml(linhaCreatinina(render([A_MG_DL, B_SEM_UNIDADES])))
  assert.equal(comMarca.at(-1), '')
  const iguais = celulasHtml(linhaCreatinina(render([
    A_MG_DL,
    laudo({ id: 'laudo-sintetico-b54-c', data: '2025-10-30', creatinina: 1.8, unidades: COM_MG_DL }),
  ])))
  assert.match(iguais.at(-1) ?? '', /^<svg\b[^>]*lucide-trending-down[^>]*>[\s\S]*<\/svg><span class="sr-only">Descendo<\/span>$/)
})

// ── AC5: valor nulo e linha sem nenhuma unidade (D1) ────────────────────────

test('AC5 (a): a célula "—" (sem creatinina) entre dois mg/dL não recebe a marca nem a legenda nova', () => {
  const html = render([
    A_MG_DL,
    laudo({ id: 'laudo-sintetico-b54-e', data: '2025-10-30' }),
    laudo({ id: 'laudo-sintetico-b54-f', data: '2025-11-30', creatinina: 1.9, unidades: COM_MG_DL }),
  ])
  assertSemMarcaNemLegenda(html)
  assert.deepEqual(celulas(html).slice(0, 6), ['Creatinina', 'mg/dL', '—', '2,1', '—', '1,9'])
})

test('AC5 (b): linha em que nenhum valor tem unidade (coluna —): sem marca, sem legenda nova', () => {
  const html = render([
    laudo({ id: 'laudo-sintetico-b54-g', data: '2025-09-30', creatinina: 2.1 }),
    laudo({ id: 'laudo-sintetico-b54-h', data: '2025-10-30', creatinina: 1.8 }),
  ])
  assertSemMarcaNemLegenda(html)
  assert.deepEqual(celulas(html).slice(0, 5), ['Creatinina', '—', '—', '2,1', '1,8'])
})

// ── AC6: as três formas de "sem unidade" e o limite do texto só de espaços ──

const FORMAS_SEM_UNIDADE: ReadonlyArray<readonly [rotulo: string, laudoB: unknown]> = [
  ['unit ausente (laudo sem unidades)', B_SEM_UNIDADES],
  ['unit null (evidência local com unidade null)', laudo({ id: 'laudo-sintetico-b54-b', data: '2025-10-30', creatinina: 177, extracaoLocal: evidenciaLocal(null) })],
  ["unit '' (evidência local com unidade '')", laudo({ id: 'laudo-sintetico-b54-b', data: '2025-10-30', creatinina: 177, extracaoLocal: evidenciaLocal('') })],
]

for (const [rotulo, laudoB] of FORMAS_SEM_UNIDADE) {
  test(`AC6 [${rotulo}]: a célula do 177 tem a marca, a coluna fica mg/dL e a legenda aparece uma vez`, () => {
    const html = render([A_MG_DL, laudoB])
    const html4 = celulasHtml(linhaCreatinina(html))
    assertCelulaMarcada(html4[4], '177 sem unidade registrada neste exame')
    assert.equal(semTags(html4[3]), '2,1')
    assert.equal(semTags(html4[1]), 'mg/dL')
    assert.equal(ocorrencias(html, LEGENDA), 1, html)
  })
}

test('AC6 (D2, limite declarado): unidade só com espaços conta como unidade: coluna varia, sem marca', () => {
  const html = render([
    A_MG_DL,
    laudo({ id: 'laudo-sintetico-b54-i', data: '2025-10-30', creatinina: 177, unidades: { creatinina: '  ' } }),
  ])
  assertSemMarcaNemLegenda(html)
  assert.deepEqual(celulas(html), ['Creatinina', 'varia', '—', '2,1', '177', ''])
})

// ── AC7: acessibilidade e combinação com "acima da referência" ──────────────

test('AC7: amostra da legenda é aria-hidden e vem antes do texto da legenda', () => {
  const html = render([A_MG_DL, B_SEM_UNIDADES])
  assert.match(html, new RegExp(`<span\\b[^>]*aria-hidden="true"[^>]*>sem unidade</span>${LEGENDA}</span>`))
})

test('AC7: acima da referência e sem unidade na mesma célula, com a linha vizinha tendo unidade', () => {
  const acimaSemUnidade = laudo({
    id: 'laudo-sintetico-b54-j',
    data: '2025-10-30',
    creatinina: 2.1,
    extracaoLocal: {
      reviewed: true,
      items: [{
        parametro: 'creatinina',
        valor: 2.1,
        unidade: null,
        ref_min: 0.5,
        ref_max: 1.5,
        observation: {
          measurement: { value: 2.1, printedUnit: null },
          reference: { min: 0.5, max: 1.5, source: 'laboratory_report' },
          assessment: { status: 'above' },
        },
      }],
    },
  })
  const html = render([A_MG_DL, acimaSemUnidade])
  const html4 = celulasHtml(linhaCreatinina(html))
  assert.equal(semTags(html4[1]), 'mg/dL')
  assert.equal(semTags(html4[3]), '2,1')
  assertCelulaMarcada(html4[4], 'Acima da referência: 2,1 sem unidade registrada neste exame')
  assert.equal(ocorrencias(html, LEGENDA), 1, html)
})
