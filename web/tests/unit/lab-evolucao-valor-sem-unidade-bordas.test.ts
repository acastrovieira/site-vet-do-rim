// Story REL-FIX-112 (B-171), só teste: quatro casos da marca "sem unidade" da tabela
// evolutiva da ficha do paciente que a REL-FIX-109 (B-54) deixou sem teste (achado
// TEST-RF109-01 do gate do @qa). O componente já faz certo nos quatro e não muda aqui; os
// testes de `lab-evolucao-valor-sem-unidade.test.ts` seguem como estão.
// Cada teste derruba um mutante do componente que passa nos 12 testes da REL-FIX-109:
// (1) legenda só da primeira categoria; (2) legenda só da primeira linha da categoria;
// (3) zero sem unidade sem marca; (4) unidade de exame sem número deixando de contar.
// Decisões do dono ainda abertas (B-168): a pergunta 1 da B-54 ("marcar também quando
// nenhum valor da linha tem unidade") não inverte nenhum dos quatro casos; a pergunta 2
// (redação da marca) muda os literais LEGENDA e MARCADA aqui e no teste existente.
// Dados sintéticos; esperados literais escritos à mão (o componente não é oráculo). O texto
// `mg/dL` é o do teste existente, usado até na hemoglobina: o critério do componente só olha
// se a unidade existe. Os números não têm sentido clínico; nenhuma unidade nem valor clínico
// novo entra aqui.
import assert from 'node:assert/strict'
import test from 'node:test'

import { SEM_EXTRACAO_LOCAL, laudoSintetico } from './support/laudo-items-nao-lista.ts'
import { carregarTsx, renderizar } from './support/render/render.ts'

const { LabEvolutionTable } = await carregarTsx('components/lab/LabEvolutionTable.tsx')

const LEGENDA = 'Unidade não registrada neste exame; a coluna Unidade não vale para este valor'
const MARCADA = ' sem unidade registrada neste exame'
const MG_DL = 'mg/dL'

interface LaudoOpcoes {
  id: string
  data: string
  bioquimica?: Record<string, number>
  serieVermelha?: Record<string, number>
  unidades?: Record<string, string>
}

/** Laudo concluído sintético; os blocos pedidos substituem os do laudo-base. */
function laudo({ id, data, bioquimica = {}, serieVermelha, unidades }: LaudoOpcoes) {
  const base = laudoSintetico(id, SEM_EXTRACAO_LOCAL)
  return {
    ...base,
    resultado_ia: {
      ...base.resultado_ia,
      data_coleta: data,
      bioquimica,
      ...(serieVermelha ? { serie_vermelha: serieVermelha } : {}),
      ...(unidades ? { unidades } : {}),
    },
  }
}

const render = (laudos: unknown[]) => renderizar(LabEvolutionTable, { laudos, especie: 'canino' })

/** Texto das células (sem as tags) da linha `<tr>` cujo primeiro `<td>` é o parâmetro. */
function celulas(html: string, parametro: string): string[] {
  const linhas = html.match(/<tr\b[^>]*>(?:(?!<\/tr>)[\s\S])*<\/tr>/g) ?? []
  const achadas = linhas.filter((linha) => linha.includes(`>${parametro}</td>`))
  assert.equal(achadas.length, 1, html)
  return [...achadas[0].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/g)].map((m) => m[1].replace(/<[^>]*>/g, ''))
}

const ocorrencias = (html: string, trecho: string) => html.split(trecho).length - 1

// ── Caso 1: a marca está numa categoria que não é a primeira ────────────────

test('B-171 (1): valor sem unidade em outra categoria que não a primeira: marca na célula e legenda uma vez', () => {
  const html = render([
    laudo({
      id: 'laudo-sintetico-b171-a',
      data: '2025-09-30',
      bioquimica: { creatinina: 2.1 },
      serieVermelha: { hemoglobina: 1.8 },
      unidades: { creatinina: MG_DL, hemoglobina: MG_DL },
    }),
    laudo({
      id: 'laudo-sintetico-b171-b',
      data: '2025-10-30',
      bioquimica: { creatinina: 1.9 },
      serieVermelha: { hemoglobina: 2.2 },
      unidades: { creatinina: MG_DL },
    }),
  ])
  // A categoria da creatinina vem antes da da hemoglobina e não tem valor sem unidade.
  assert.ok(html.indexOf('>Creatinina</td>') < html.indexOf('>Hemoglobina</td>'), html)
  assert.deepEqual(celulas(html, 'Creatinina').slice(0, 5), ['Creatinina', MG_DL, '—', '2,1', '1,9'])
  assert.deepEqual(celulas(html, 'Hemoglobina').slice(0, 5), ['Hemoglobina', MG_DL, '—', '1,8', `2,2${MARCADA}`])
  assert.equal(ocorrencias(html, LEGENDA), 1, html)
  assert.equal(ocorrencias(html, 'sem unidade'), 2, html)
})

// ── Caso 2: a marca está numa linha que não é a primeira da categoria ───────

test('B-171 (2): valor sem unidade na segunda linha da categoria: marca na célula e legenda uma vez', () => {
  const html = render([
    laudo({
      id: 'laudo-sintetico-b171-c',
      data: '2025-09-30',
      bioquimica: { ureia: 2.1, creatinina: 1.8 },
      unidades: { ureia: MG_DL, creatinina: MG_DL },
    }),
    laudo({
      id: 'laudo-sintetico-b171-d',
      data: '2025-10-30',
      bioquimica: { ureia: 1.9, creatinina: 2.2 },
      unidades: { ureia: MG_DL },
    }),
  ])
  // Na categoria, a ureia vem antes da creatinina e não tem valor sem unidade.
  assert.ok(html.indexOf('>Ureia</td>') < html.indexOf('>Creatinina</td>'), html)
  assert.deepEqual(celulas(html, 'Ureia').slice(0, 5), ['Ureia', MG_DL, '—', '2,1', '1,9'])
  assert.deepEqual(celulas(html, 'Creatinina').slice(0, 5), ['Creatinina', MG_DL, '—', '1,8', `2,2${MARCADA}`])
  assert.equal(ocorrencias(html, LEGENDA), 1, html)
  assert.equal(ocorrencias(html, 'sem unidade'), 2, html)
})

// ── Caso 3: valor zero sem unidade ──────────────────────────────────────────

test('B-171 (3): valor zero sem unidade ao lado de outro com unidade: marca na célula do 0 e legenda uma vez', () => {
  const html = render([
    laudo({
      id: 'laudo-sintetico-b171-e',
      data: '2025-09-30',
      bioquimica: { creatinina: 2.1 },
      unidades: { creatinina: MG_DL },
    }),
    laudo({ id: 'laudo-sintetico-b171-f', data: '2025-10-30', bioquimica: { creatinina: 0 } }),
  ])
  assert.deepEqual(celulas(html, 'Creatinina').slice(0, 5), ['Creatinina', MG_DL, '—', '2,1', `0${MARCADA}`])
  assert.equal(ocorrencias(html, LEGENDA), 1, html)
  assert.equal(ocorrencias(html, 'sem unidade'), 2, html)
})

// ── Caso 4: unidade registrada só num exame sem número ──────────────────────
// Fixa um comportamento de hoje que não é decisão do dono: a coluna "Unidade" conta a
// unidade de um exame sem número (`laboratoryUnits` não olha o valor); por isso o 1,8 sem
// unidade precisa da marca. Se o dono decidir que a unidade de um exame sem número não vale
// para a coluna, as duas afirmações deste teste mudam por essa decisão, em story própria.

test('B-171 (4): unidade registrada só num exame sem número (célula "—"): a coluna mostra a unidade (comportamento de hoje) e o valor sem unidade é marcado', () => {
  const html = render([
    laudo({ id: 'laudo-sintetico-b171-g', data: '2025-09-30', unidades: { creatinina: MG_DL } }),
    laudo({ id: 'laudo-sintetico-b171-h', data: '2025-10-30', bioquimica: { creatinina: 1.8 } }),
  ])
  assert.deepEqual(celulas(html, 'Creatinina').slice(0, 5), ['Creatinina', MG_DL, '—', '—', `1,8${MARCADA}`])
  assert.equal(ocorrencias(html, LEGENDA), 1, html)
  assert.equal(ocorrencias(html, 'sem unidade'), 2, html)
})
