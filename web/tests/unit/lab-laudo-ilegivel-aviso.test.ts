// Story LAB-FIX-005 (B-15): aviso na ficha do paciente quando há laudo concluído
// que não pôde ser lido (AC1, AC3, AC4, AC5). Dados sintéticos; esperados
// literais escritos à mão (a guarda `isStoredResultadoIA` não é oráculo aqui).
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

import {
  countUnreadableLaudos,
  excludeUnreadableLaudos,
  isUnreadableConcluidoLaudo,
  transformLaudosToEvolution,
  type LaudoRow,
} from '../../src/lib/lab/transform-laudo-data.ts'
import { carregarTsx, renderizar } from './support/render/render.ts'

const webRoot = resolve(import.meta.dirname, '../..')
const pacientePage = () => readFileSync(resolve(webRoot, 'src/app/lab/pacientes/[petId]/page.tsx'), 'utf8')

type SyntheticLaudo = {
  id: string
  created_at: string
  status: string
  nome_arquivo: string
  tipo_exame: string
  resultado_ia: unknown
}

let seq = 0
function laudo(status: string, resultado_ia: unknown, id = `laudo-sintetico-${++seq}`): SyntheticLaudo {
  return {
    id,
    created_at: '2026-11-20T10:00:00.000Z',
    status,
    nome_arquivo: 'Arquivo Sintetico.pdf',
    tipo_exame: 'Bioquimica Sintetica',
    resultado_ia,
  }
}

// Formatos que a guarda reprova (lidos do banco como JSON qualquer).
const ITEMS_NULL = { extracao_local: { items: [null] } }
const OBSERVATION_VAZIA = { extracao_local: { items: [{ parametro: 'ureia', observation: {} }] } }
const ILEGIVEIS: ReadonlyArray<readonly [string, unknown]> = [
  ['nulo', null],
  ['texto', 'resultado em texto'],
  ['número', 42],
  ['lista', [1, 2]],
  ['items [null]', ITEMS_NULL],
  ['observation {}', OBSERVATION_VAZIA],
]
const LEGIVEL = { bioquimica: { creatinina: 1.4 } }
const OUTROS_STATUS = ['erro', 'pendente', 'processando', 'aguardando_revisao', 'abandonado'] as const

// ── AC1: predicado único e contagem ─────────────────────────────────────

test('AC1: lista vazia conta 0', () => {
  assert.strictEqual(countUnreadableLaudos([]), 0)
})

test('AC1: concluido com resultado_ia ilegível conta 1 em cada formato', () => {
  for (const [nome, resultado] of ILEGIVEIS) {
    assert.strictEqual(countUnreadableLaudos([laudo('concluido', resultado)]), 1, nome)
    assert.strictEqual(isUnreadableConcluidoLaudo(laudo('concluido', resultado)), true, nome)
  }
})

test('AC1: concluido com {}, objeto legível e items que não é lista conta 0 (a guarda aceita)', () => {
  assert.strictEqual(countUnreadableLaudos([laudo('concluido', {})]), 0)
  assert.strictEqual(countUnreadableLaudos([laudo('concluido', LEGIVEL)]), 0)
  assert.strictEqual(countUnreadableLaudos([laudo('concluido', { extracao_local: { items: 'x' } })]), 0)
  assert.strictEqual(isUnreadableConcluidoLaudo(laudo('concluido', {})), false)
})

test('AC1: os mesmos formatos ilegíveis em outros status contam 0', () => {
  for (const status of OUTROS_STATUS) {
    for (const [nome, resultado] of ILEGIVEIS) {
      assert.strictEqual(countUnreadableLaudos([laudo(status, resultado)]), 0, `${status} ${nome}`)
      assert.strictEqual(isUnreadableConcluidoLaudo(laudo(status, resultado)), false, `${status} ${nome}`)
    }
  }
})

test('AC1: mistura de 3 ilegíveis concluídos, 2 legíveis e 2 ilegíveis em outros status conta 3', () => {
  const lista = [
    laudo('concluido', null),
    laudo('concluido', LEGIVEL),
    laudo('erro', null),
    laudo('concluido', ITEMS_NULL),
    laudo('concluido', {}),
    laudo('aguardando_revisao', OBSERVATION_VAZIA),
    laudo('concluido', 'texto'),
  ]
  assert.strictEqual(countUnreadableLaudos(lista), 3)
})

// ── AC3: componente de servidor ─────────────────────────────────────────

const modulo = await carregarTsx('components/lab/LaudoIlegivelAviso.tsx')
const Aviso = modulo.LaudoIlegivelAviso

const SINGULAR = 'Atenção: entre os 50 laudos mais recentes deste paciente, 1 laudo concluído não pôde ser lido pelo sistema. Os valores desse laudo não aparecem na tabela de evolução nem nos arquivos CSV e Excel. Isso não significa que o exame não existe: confira esse laudo antes de usar os dados.'
const PLURAL_3 = 'Atenção: entre os 50 laudos mais recentes deste paciente, 3 laudos concluídos não puderam ser lidos pelo sistema. Os valores desses laudos não aparecem na tabela de evolução nem nos arquivos CSV e Excel. Isso não significa que os exames não existem: confira esses laudos antes de usar os dados.'

test('AC3(a): sem ilegível concluído o componente não renderiza nada', () => {
  assert.strictEqual(renderizar(Aviso, { laudos: [], window: 50 }), '')
  assert.strictEqual(renderizar(Aviso, { laudos: [laudo('concluido', LEGIVEL), laudo('concluido', {})], window: 50 }), '')
  assert.strictEqual(
    renderizar(Aviso, { laudos: OUTROS_STATUS.map((status) => laudo(status, null)), window: 50 }),
    '',
  )
})

test('AC3(b): 1 ilegível concluído mostra o texto singular numa nota estática', () => {
  const html = renderizar(Aviso, { laudos: [laudo('concluido', null), laudo('concluido', LEGIVEL)], window: 50 })
  assert.ok(html.includes(SINGULAR), html)
  assert.ok(html.includes('role="note"'), html)
  assert.ok(!html.includes('role="alert"'), html)
  assert.ok(!html.includes('role="status"'), html)
  assert.ok(!html.includes('aria-live'), html)
})

test('AC3(c): 3 ilegíveis concluídos mostram o texto plural', () => {
  const html = renderizar(Aviso, {
    laudos: [laudo('concluido', null), laudo('concluido', ITEMS_NULL), laudo('concluido', OBSERVATION_VAZIA), laudo('erro', null)],
    window: 50,
  })
  assert.ok(html.includes(PLURAL_3), html)
})

test('AC3(d): o aviso não identifica o laudo (sem id, nome de arquivo nem tipo de exame)', () => {
  const html = renderizar(Aviso, { laudos: [laudo('concluido', null, 'id-sintetico-reconhecivel')], window: 50 })
  assert.ok(html.includes('1 laudo concluído'), html)
  assert.ok(!html.includes('id-sintetico-reconhecivel'), html)
  assert.ok(!html.includes('Arquivo Sintetico.pdf'), html)
  assert.ok(!html.includes('Bioquimica Sintetica'), html)
})

// ── AC5: proteção da tabela evolutiva ───────────────────────────────────

const asLaudoRows = (lista: SyntheticLaudo[]) => lista as unknown as LaudoRow[]

test('AC5(c) controle: com o código de hoje a tabela lança nos dois formatos ilegíveis', () => {
  assert.throws(() => transformLaudosToEvolution(asLaudoRows([laudo('concluido', ITEMS_NULL)]), 'canino'))
  assert.throws(() => transformLaudosToEvolution(asLaudoRows([laudo('concluido', OBSERVATION_VAZIA)]), 'canino'))
})

test('AC5(c) correção: excludeUnreadableLaudos tira os ilegíveis concluídos, na ordem, e a tabela não lança', () => {
  const lista = [
    laudo('concluido', LEGIVEL, 'legivel-creatinina'),
    laudo('concluido', ITEMS_NULL, 'ilegivel-items-null'),
    laudo('concluido', OBSERVATION_VAZIA, 'ilegivel-observation'),
    laudo('erro', null, 'erro-nulo'),
  ]
  const filtrada = excludeUnreadableLaudos(lista)
  assert.deepEqual(filtrada.map((item) => item.id), ['legivel-creatinina', 'erro-nulo'])

  const groups = transformLaudosToEvolution(asLaudoRows(filtrada), 'canino')
  const creatinina = groups.flatMap((group) => group.rows).find((row) => row.key === 'creatinina')
  assert.deepEqual(creatinina?.values.map((value) => value.value), [1.4])
})

// ── AC4 e AC5(d): guardrails de fonte da página ─────────────────────────

const LINHA_AVISO = '<LaudoIlegivelAviso laudos={laudos ?? []} window={PATIENT_LAUDO_WINDOW} />'

test('AC4: a página importa o aviso e a janela, e liga o componente na seção de laudos', () => {
  const source = pacientePage()
  assert.match(source, /import \{ LaudoIlegivelAviso \} from '@\/components\/lab\/LaudoIlegivelAviso'/)
  assert.match(source, /import \{[^}]*\bPATIENT_LAUDO_WINDOW\b[^}]*\} from '@\/lib\/lab\/export-selection'/)
  assert.ok(source.includes(LINHA_AVISO), `linha exata: ${LINHA_AVISO}`)
  assert.strictEqual(source.split('<LaudoIlegivelAviso').length - 1, 1, 'um único uso do aviso')
  assert.ok(source.includes('.limit(PATIENT_LAUDO_WINDOW)'))
  assert.ok(!source.includes('.limit(50)'))

  const titulo = source.indexOf('Laudos e Exames')
  const aviso = source.indexOf('<LaudoIlegivelAviso')
  const blocoEvolutivo = source.indexOf('laudos && laudos.some(isLaudoInEvolution)')
  assert.ok(titulo >= 0 && aviso >= 0 && blocoEvolutivo >= 0)
  assert.ok(titulo < aviso, 'aviso depois do título "Laudos e Exames"')
  assert.ok(aviso < blocoEvolutivo, 'aviso fora (antes) do bloco evolutivo')
  assert.doesNotMatch(source, /status === 'concluido'/)
})

test('AC5(d): a tabela evolutiva recebe a lista sem os laudos ilegíveis', () => {
  const source = pacientePage()
  const blocoEvolutivo = source.indexOf('laudos && laudos.some(isLaudoInEvolution)')
  const filtro = source.indexOf('excludeUnreadableLaudos(laudos).map(')
  const especie = source.indexOf('especie={pet.especie}')
  assert.ok(filtro >= 0, 'excludeUnreadableLaudos(laudos).map( na página')
  assert.ok(blocoEvolutivo < filtro && filtro < especie, 'filtro dentro do bloco, antes de especie={pet.especie}')
  assert.ok(!source.includes('laudos={laudos.map('), 'tabela não recebe mais a lista crua')
})
