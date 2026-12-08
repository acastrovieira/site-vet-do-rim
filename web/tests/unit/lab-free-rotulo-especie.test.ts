// REL-FIX-054 (B-110), AC10 e AC11: na planilha pública (Lab Free), "Cão" e "Gato" são só texto de
// exibição; o valor salvo no navegador continua "Canino"/"Felino" (sem migrar dado). D11: nenhum
// emoji de espécie; D12: a lista mantém a cor por espécie e mostra a patinha (PawPrint) decorativa,
// igual para todas. Acento e emoji só por escape; dados sintéticos.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import test from 'node:test'

import { freeSpeciesLabel } from '../../src/lib/lab-free/species-label.ts'
import { carregarTsx, renderizar } from './support/render/render.ts'

const webRoot = resolve(import.meta.dirname, '../..')
const read = (rel: string) => readFileSync(resolve(webRoot, rel), 'utf8')
const collapse = (text: string) => text.replace(/\s+/g, ' ')
const ocorrencias = (texto: string, trecho: string) => texto.split(trecho).length - 1

const ROTULO = 'src/lib/lab-free/species-label.ts'
const LISTA = 'src/components/ferramentas/lab-free/FreePatientList.tsx'
const PAINEL = 'src/components/ferramentas/lab-free/FreeDashboard.tsx'
const CADASTRO = 'src/components/ferramentas/lab-free/FreePatientForm.tsx'
const PDF = 'src/lib/lab-free/pdf-export.ts'
const VALORES_SALVOS = "['Canino', 'Felino', 'Equino', 'Bovino', 'Ovino', 'Caprino', 'Ave', 'R\u00e9ptil', 'Outro']"
const EMOJI_DE_ESPECIE = /[\u{1F400}-\u{1F43F}\u{1F98E}\u{1F9AE}]/u

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) return walk(full)
    return /\.tsx?$/.test(name) ? [full] : []
  })
}
const srcFiles = walk(resolve(webRoot, 'src'))
  .map((full) => relative(webRoot, full).split('\\').join('/'))
  .sort()

// ---------------------------------------------------------------------------
// AC10: rótulo de exibição, dado salvo igual
// ---------------------------------------------------------------------------

test('REL-FIX-054 AC10: Canino vira C\u00e3o e Felino vira Gato; qualquer outro texto volta igual, sem lan\u00e7ar', () => {
  assert.equal(freeSpeciesLabel('Canino'), 'C\u00e3o')
  assert.equal(freeSpeciesLabel('Felino'), 'Gato')
  const iguais = [
    'Equino', 'Bovino', 'Ovino', 'Caprino', 'Ave', 'R\u00e9ptil', 'Outro',
    'C\u00e3o', 'c\u00e3o', 'Gato', 'canino', 'CANINO', 'felino',
    'constructor', '__proto__', 'toString', 'hasOwnProperty', 'valueOf', '', ' ',
  ]
  for (const valor of iguais) {
    assert.doesNotThrow(() => freeSpeciesLabel(valor), JSON.stringify(valor))
    assert.equal(freeSpeciesLabel(valor), valor, JSON.stringify(valor))
  }
})

test('REL-FIX-054 AC10: o m\u00f3dulo n\u00e3o importa nada, n\u00e3o tem diretiva e consulta por Object.hasOwn', () => {
  const fonte = read(ROTULO)
  assert.doesNotMatch(fonte, /^\s*import\b/m, 'import')
  assert.doesNotMatch(fonte, /\bimport\s*\(|\brequire\s*\(/, 'import() ou require')
  assert.doesNotMatch(fonte, /['"]use (?:client|server)['"]/, 'diretiva')
  assert.match(fonte, /^export function freeSpeciesLabel\(species: string\): string \{$/m)
  assert.match(fonte, /Object\.hasOwn\(/)
  assert.doesNotMatch(fonte, /\bin ROTULO/, 'consulta por `in` acha membro herdado')
})

test('REL-FIX-054 AC10 h: s\u00f3 os quatro pontos de exibi\u00e7\u00e3o usam o r\u00f3tulo (nunca storage, tipos nem o laudo)', () => {
  const usam = srcFiles.filter((rel) => rel !== ROTULO && /species-label|freeSpeciesLabel/.test(read(rel)))
  assert.deepEqual(usam, [PAINEL, CADASTRO, LISTA, PDF].sort())
})

test('REL-FIX-054 AC10 i: lista, painel e PDF mostram o r\u00f3tulo, nunca o valor salvo cru', () => {
  assert.equal(
    ocorrencias(read(LISTA), "{freeSpeciesLabel(p.species)}{p.breed ? ` \u00b7 ${p.breed}` : ''} \u00b7 Tutor: {p.tutorName}"),
    1,
  )
  assert.equal(ocorrencias(read(PAINEL), "{freeSpeciesLabel(patient.species)}{patient.breed ? ` \u00b7 ${patient.breed}` : ''}"), 1)
  assert.equal(ocorrencias(read(PAINEL), "['Esp\u00e9cie', freeSpeciesLabel(patient.species)],"), 1)
  assert.equal(ocorrencias(read(PDF), '${patient.petName} \u00b7 ${freeSpeciesLabel(patient.species)}${patient.breed'), 1)
  const cru = /\{\s*(?:p|patient)\.species\s*\}|\$\{\s*(?:p|patient)\.species\s*\}|\[\s*'Esp\u00e9cie',\s*patient\.species\s*\]/
  for (const rel of [LISTA, PAINEL, PDF]) assert.doesNotMatch(read(rel), cru, rel)
})

test('REL-FIX-054 AC10 j: a op\u00e7\u00e3o do cadastro grava o valor salvo e mostra o r\u00f3tulo', () => {
  const fonte = read(CADASTRO)
  assert.equal(
    ocorrencias(collapse(fonte), `{${VALORES_SALVOS}.map(s => ( <option key={s} value={s}>{freeSpeciesLabel(s)}</option> ))}`),
    1,
  )
  assert.equal(ocorrencias(fonte, "species: 'Canino',"), 1, 'valor inicial salvo')
  assert.equal(ocorrencias(fonte, 'freeSpeciesLabel('), 1, 's\u00f3 na <option>')
})

test('REL-FIX-054 AC10 k: a busca da lista acha pelo valor salvo e pelo r\u00f3tulo', () => {
  const fonte = read(LISTA)
  assert.equal(ocorrencias(fonte, 'p.species.toLowerCase().includes(q) ||'), 1)
  assert.equal(ocorrencias(fonte, 'freeSpeciesLabel(p.species).toLowerCase().includes(q) ||'), 1)
})

// ---------------------------------------------------------------------------
// AC11: sem emoji de espécie; a lista fica com cor e patinha
// ---------------------------------------------------------------------------

test('REL-FIX-054 AC11 a: o painel do paciente n\u00e3o tem mais o quadro do emoji', () => {
  const fonte = read(PAINEL)
  assert.equal(ocorrencias(collapse(fonte), '<ArrowLeft className="h-4 w-4" /> </button> <div className="min-w-0"> <h2 '), 1)
  assert.doesNotMatch(fonte, /linear-gradient\(135deg, #1A2E5A 0%, #0891b2 100%\)/)
  assert.doesNotMatch(fonte, /text-3xl/)
})

test('REL-FIX-054 AC11 b: o avatar da lista mant\u00e9m o gradiente por esp\u00e9cie e mostra a patinha decorativa', () => {
  const fonte = read(LISTA)
  const plano = collapse(fonte)
  assert.equal(
    ocorrencias(
      plano,
      "const SPECIES_GRADIENTS: Record<string, string> = { Canino: 'from-amber-400 to-orange-500', " +
        "Felino: 'from-violet-400 to-purple-600', Equino: 'from-amber-600 to-amber-700', " +
        "Ave: 'from-sky-400 to-blue-500', default: 'from-brand-500 to-teal-600', }",
    ),
    1,
  )
  assert.equal(ocorrencias(fonte, 'const grad = SPECIES_GRADIENTS[p.species] ?? SPECIES_GRADIENTS.default'), 1)
  assert.equal(
    ocorrencias(
      plano,
      '<div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${grad} text-2xl shadow-sm`} aria-hidden> ' +
        '<PawPrint className="h-6 w-6 text-white" aria-hidden="true" /> </div>',
    ),
    1,
  )
  assert.equal(ocorrencias(fonte, '<PawPrint '), 2, 'a patinha do estado vazio e a do avatar')
  assert.doesNotMatch(fonte, /\bconst emoji\b|\{emoji\}/)
})

// Render real (harness do projeto) com pacientes sintéticos salvos com o valor de antes.
const paciente = (id: string, species: string) => ({
  id,
  petName: `Pet ${id}`,
  species,
  breed: 'SRD',
  sex: 'Macho',
  birthDate: '',
  tutorName: 'Tutor Sintetico',
  createdAt: '2026-01-01T00:00:00.000Z',
})
const nada = () => {}

test('REL-FIX-054 AC11 c: a lista mostra C\u00e3o, Gato e Ovino e o mesmo avatar de patinha, com a cor de cada esp\u00e9cie', async () => {
  const { FreePatientList } = await carregarTsx('components/ferramentas/lab-free/FreePatientList.tsx')
  const html = renderizar(FreePatientList, {
    patients: [paciente('a', 'Canino'), paciente('b', 'Felino'), paciente('c', 'Ovino')],
    exams: [],
    revision: 0,
    onSelect: nada,
    onNew: nada,
    onRefresh: async () => true,
    onStorageError: nada,
  })
  for (const texto of [
    'C\u00e3o \u00b7 SRD \u00b7 Tutor: Tutor Sintetico',
    'Gato \u00b7 SRD \u00b7 Tutor: Tutor Sintetico',
    'Ovino \u00b7 SRD \u00b7 Tutor: Tutor Sintetico',
  ]) {
    assert.equal(ocorrencias(html, texto), 1, texto)
  }
  assert.doesNotMatch(html, />Canino|>Felino/)
  assert.doesNotMatch(html, EMOJI_DE_ESPECIE)
  const avatares = [
    ...html.matchAll(
      /<div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ([^"]*) text-2xl shadow-sm" aria-hidden="true">(.*?)<\/div>/g,
    ),
  ]
  assert.deepEqual(
    avatares.map((m) => m[1]),
    ['from-amber-400 to-orange-500', 'from-violet-400 to-purple-600', 'from-brand-500 to-teal-600'],
  )
  const conteudos = new Set(avatares.map((m) => m[2]))
  assert.equal(conteudos.size, 1, 'a patinha \u00e9 igual para todas as esp\u00e9cies')
  const [svg] = conteudos
  assert.match(svg, /^<svg [^>]*class="lucide lucide-paw-print h-6 w-6 text-white"[^>]*>/)
  assert.match(svg, /^<svg [^>]*aria-hidden="true"/)
})

test('REL-FIX-054 AC10 l: o cadastro mostra C\u00e3o e Gato e grava Canino e Felino', async () => {
  const { FreePatientForm } = await carregarTsx('components/ferramentas/lab-free/FreePatientForm.tsx')
  const html = renderizar(FreePatientForm, {
    revision: 0,
    onSave: nada,
    onCancel: nada,
    onRefresh: async () => true,
    onStorageError: nada,
  })
  assert.equal(ocorrencias(html, '<option value="Canino" selected="">C\u00e3o</option>'), 1)
  assert.equal(ocorrencias(html, '<option value="Felino">Gato</option>'), 1)
  assert.equal(ocorrencias(html, '<option value="Ovino">Ovino</option>'), 1)
  assert.doesNotMatch(html, EMOJI_DE_ESPECIE)
})
