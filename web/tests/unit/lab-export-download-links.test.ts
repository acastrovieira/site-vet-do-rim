// Story LAB-FIX-016 (B-41): links de exportação da ficha do paciente (AC6, AC7, AC13).
// HTML do primeiro render (servidor, sem DOM) e leitura de `page.tsx` como texto.
// Dados sintéticos; esperados literais escritos à mão; comparação por igualdade.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

import { carregarTsx, renderizar } from './support/render/render.ts'

const webRoot = resolve(import.meta.dirname, '../..')
const read = (path: string) => readFileSync(resolve(webRoot, path), 'utf8')
const PAGE = 'src/app/lab/pacientes/[petId]/page.tsx'
const COMPONENT = 'src/components/lab/ExportDownloadLinks.tsx'
const MODULE = 'src/lib/lab/export-download.ts'
const PET = '11111111-2222-4333-8444-555555555555'

const { ExportDownloadLinks } = await carregarTsx('components/lab/ExportDownloadLinks.tsx')
const html = renderizar(ExportDownloadLinks, { petId: PET })

/** Abertura de cada `<a ...>` do HTML. */
const anchors = () => [...html.matchAll(/<a\b[^>]*>/g)].map((match) => match[0])

test('LAB-FIX-016 AC6: os dois links têm exatamente os href de hoje e os mesmos textos', () => {
  const links = anchors()
  assert.equal(links.length, 2)
  assert.ok(links[0].includes(`href="/api/lab/export?petId=${PET}&amp;format=csv"`), links[0])
  assert.ok(links[1].includes(`href="/api/lab/export?petId=${PET}&amp;format=xlsx"`), links[1])
  const hrefs = [...html.matchAll(/href="([^"]*)"/g)].map((match) => match[1])
  assert.deepEqual(hrefs, [
    '/api/lab/export?petId=11111111-2222-4333-8444-555555555555&amp;format=csv',
    '/api/lab/export?petId=11111111-2222-4333-8444-555555555555&amp;format=xlsx',
  ])
  const textos = [...html.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/g)].map((match) => match[1].replace(/<[^>]*>/g, '').trim())
  assert.deepEqual(textos, ['Baixar CSV', 'Baixar Excel'])
})

test('LAB-FIX-016 AC6: classes visuais dos links iguais às de hoje', () => {
  const links = anchors()
  assert.ok(links[0].includes('class="inline-flex min-h-11 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-science-100"'), links[0])
  assert.ok(links[1].includes('class="inline-flex min-h-11 items-center gap-2 rounded-lg bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800"'), links[1])
  // Ícone decorativo em cada link.
  assert.equal([...html.matchAll(/<svg\b[^>]*aria-hidden="true"/g)].length, 2)
})

test('LAB-FIX-016 AC6: a ficha não monta mais a URL e usa o componente', () => {
  const page = read(PAGE)
  assert.equal(page.includes('/api/lab/export'), false)
  assert.ok(page.includes('<ExportDownloadLinks petId={petId} />'))
  assert.ok(page.includes("import { ExportDownloadLinks } from '@/components/lab/ExportDownloadLinks'"))
  assert.ok(page.includes('Janela evolutiva: até os 50 laudos mais recentes.'))
})

test('LAB-FIX-016 AC7: uma única região role="status" polida, vazia no primeiro render; sem role="alert"', () => {
  const regioes = [...html.matchAll(/<div\b[^>]*role="status"[^>]*>([\s\S]*?)<\/div>/g)]
  assert.equal(regioes.length, 1)
  assert.equal([...html.matchAll(/role="status"/g)].length, 1)
  assert.ok(regioes[0][0].includes('aria-live="polite"'), regioes[0][0])
  assert.equal(regioes[0][1], '')
  assert.equal(html.includes('role="alert"'), false)
  assert.equal(html.includes('aria-busy'), false)
})

test('LAB-FIX-016 AC7: em repouso, nenhum link tem aria-disabled, download, role, target nem tabindex', () => {
  for (const link of anchors()) {
    for (const atributo of ['aria-disabled', 'download', 'role', 'target', 'tabindex', 'tabIndex', 'disabled']) {
      assert.equal(new RegExp(`\\s${atributo}(=|\\s|>)`).test(link), false, `${atributo} em ${link}`)
    }
  }
})

test('LAB-FIX-016 AC13: fronteira Server/Client', () => {
  const page = read(PAGE)
  const component = read(COMPONENT)
  const modulo = read(MODULE)
  assert.equal(/^\s*['"]use client['"]/.test(page), false, 'page.tsx virou Client Component')
  assert.ok(page.includes('export default async function'), 'page.tsx deixou de ser Server Component assíncrono')
  assert.equal(component.split('\n')[0], "'use client'")
  assert.equal(/['"]use (client|server)['"]/.test(modulo), false, 'diretiva no módulo puro')
  assert.equal(/^\s*import\b/m.test(modulo), false, 'import no módulo puro')
})
