// ITER-005 AC2 + AC6: texto secundário legível nos dois temas, provado por cálculo.
// Lê as cores reais de `src/app/globals.css` e da paleta do Tailwind instalada
// (tests/unit/support/contrast.ts); nenhum valor de cor é copiado para cá.
// Pares e fundos: docs/ux/especificacao-contraste-e-field.md, tabelas 1 a 10 e 24.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

import {
  ISLAND_CLASS,
  type Rgb,
  type Scope,
  contrastRatio,
  loadProjectTheme,
  over,
  parseColor,
  toHex,
  truncate2,
} from './support/contrast.ts'
import { readHomeSources } from './support/home-sources.ts'

const webRoot = resolve(import.meta.dirname, '../..')
const theme = loadProjectTheme(webRoot)
const read = (rel: string) => readFileSync(resolve(webRoot, rel), 'utf8')

const NORMAL_TEXT = 4.5
const UI_COMPONENT = 3

const white = parseColor('#FFFFFF')
const hex = (value: string) => parseColor(value)

/** Fundos claros reais (tabela 1). */
const lightBackgrounds: [string, Rgb][] = [
  ['--card-bg (branco)', theme.cssVar('--card-bg', 'light')],
  ['--bg-main', theme.cssVar('--bg-main', 'light')],
  ['--bg-alt', theme.cssVar('--bg-alt', 'light')],
  ['bg-slate-50', theme.paletteColor('slate-50')],
  ['bg-slate-100', theme.paletteColor('slate-100')],
  ['bg-brand-50', theme.paletteColor('brand-50')],
  ['bg-emerald-50', theme.paletteColor('emerald-50')],
  ['bg-amber-50', theme.paletteColor('amber-50')],
  ['bg-orange-50', theme.paletteColor('orange-50')],
  ['bg-red-50', theme.paletteColor('red-50')],
]

/** Fundos escuros reais (tabela 4). `dark:bg-white/10` é resíduo declarado (§3.5). */
const darkCard = theme.cssVar('--card-bg', 'dark')
const darkBackgrounds: [string, Rgb][] = [
  ['--bg-main escuro', theme.cssVar('--bg-main', 'dark')],
  ['--bg-alt escuro', theme.cssVar('--bg-alt', 'dark')],
  ['--card-bg escuro', darkCard],
  ['dark:bg-[#0A1628]', hex('#0A1628')],
  ['dark:bg-[#0A0A0C]', hex('#0A0A0C')],
  ['dark:bg-[#111827]', hex('#111827')],
  ['white/5 sobre --card-bg escuro', over(white, 0.05, darkCard)],
  ['white/5 sobre #0A1628', over(white, 0.05, hex('#0A1628'))],
]

function failures(tokens: string[], scope: Scope, backgrounds: [string, Rgb][], threshold: number) {
  const out: string[] = []
  for (const token of tokens) {
    const fg = theme.textColor(token, scope)
    for (const [name, bg] of backgrounds) {
      const ratio = truncate2(contrastRatio(fg, bg))
      if (ratio < threshold) out.push(`text-${token} ${toHex(fg)} sobre ${name} ${toHex(bg)} (${scope}): ${ratio}`)
    }
  }
  return out
}

test('AC2: text-slate-400/500 (texto secundário) ≥ 4,5:1 sobre os fundos claros reais', () => {
  assert.deepEqual(failures(['slate-400', 'slate-500'], 'light', lightBackgrounds, NORMAL_TEXT), [])
})

test('AC2: text-slate-400/500 ≥ 4,5:1 sobre os fundos escuros reais', () => {
  assert.deepEqual(failures(['slate-400', 'slate-500'], 'dark', darkBackgrounds, NORMAL_TEXT), [])
})

test('AC2: --text-muted deixa de ser variável sem consumidor: é a cor de texto de slate-400/500', () => {
  for (const scope of ['light', 'dark'] as const) {
    const muted = theme.cssVar('--text-muted', scope)
    assert.deepEqual(theme.textColor('slate-400', scope), muted, `slate-400 (${scope})`)
    assert.deepEqual(theme.textColor('slate-500', scope), muted, `slate-500 (${scope})`)
  }
  // Só a cor de TEXTO muda: bg-/border-/placeholder- seguem a paleta (--color-slate-*).
  assert.notDeepEqual(theme.paletteColor('slate-400'), theme.textColor('slate-400', 'light'))
})

test('AC2: text-science-500 passa no claro (branco, --bg-main) e no escuro vale science-400', () => {
  assert.deepEqual(
    failures(['science-500'], 'light', lightBackgrounds.slice(0, 2), NORMAL_TEXT),
    [],
  )
  assert.deepEqual(failures(['science-500'], 'dark', darkBackgrounds, NORMAL_TEXT), [])
  // dark:text-science-400 (89 usos) continua passando.
  assert.deepEqual(failures(['science-400'], 'dark', darkBackgrounds, NORMAL_TEXT), [])
})

test(`AC2: ilha clara no tema escuro (.${ISLAND_CLASS}) devolve o texto secundário escuro`, () => {
  const islandBackgrounds: [string, Rgb][] = [
    ['bg-white', white],
    ['bg-science-50', theme.paletteColor('science-50')],
    ['bg-slate-50', theme.paletteColor('slate-50')],
  ]
  assert.deepEqual(
    failures(['slate-400', 'slate-500', 'science-500'], 'dark-island', islandBackgrounds, NORMAL_TEXT),
    [],
  )
})

test(`AC2: toda página de ferramenta tem fundo escuro próprio (dark:bg-) ou é ilha clara marcada (.${ISLAND_CLASS})`, () => {
  const dir = resolve(webRoot, 'src/app/ferramentas')
  const pages = readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => `src/app/ferramentas/${entry.name}/page.tsx`)
  // Piso de sanidade da varredura: 7 desde a ITER-005 AC21 (calculadora-tfg virou redirecionamento 308).
  assert.ok(pages.length >= 7, 'varredura de páginas de ferramentas quebrada')
  const problems: string[] = []
  for (const page of pages) {
    const main = /<main\b[^>]*className="([^"]*)"/.exec(read(page))
    if (!main) continue
    const classes = main[1].split(/\s+/)
    if (!classes.some((c) => c.startsWith('dark:bg-')) && !classes.includes(ISLAND_CLASS)) problems.push(page)
  }
  assert.deepEqual(problems, [])
})

test('AC2: citação do blog (.prose-vet) usa o texto secundário legível no claro', () => {
  const quotes = /\.prose-vet\s*\{[^}]*--tw-prose-quotes:\s*([^;]+);/.exec(theme.globalsCss)
  assert.ok(quotes, '.prose-vet sem --tw-prose-quotes')
  const value = quotes[1].trim()
  const color = value.startsWith('var(') ? theme.cssVar(value.slice(4, -1).trim(), 'light') : parseColor(value)
  const ratio = truncate2(contrastRatio(color, theme.cssVar('--bg-main', 'light')))
  assert.ok(ratio >= NORMAL_TEXT, `citação ${toHex(color)} sobre --bg-main: ${ratio}`)
})

test('AC2: metadados do /blog no escuro (dark:text-white/60 sobre dark:bg-white/5) ≥ 4,5:1', () => {
  const source = read('src/app/blog/page.tsx')
  assert.doesNotMatch(source, /dark:text-white\/40/)
  const card = over(white, 0.05, theme.cssVar('--bg-main', 'dark'))
  const ratio = truncate2(contrastRatio(over(white, 0.6, card), card))
  assert.ok(ratio >= NORMAL_TEXT, `white/60 sobre ${toHex(card)}: ${ratio}`)
})

test('AC2: horário dos artigos da home sem cor fixa #7A9BC8 em style inline', () => {
  // ITER-006 (AC10): vale para cada arquivo do conjunto da home; a classe
  // `artigo-time` tem de existir em algum deles (senão a negativa fica cega).
  const home = readHomeSources(webRoot)
  for (const file of home) {
    assert.doesNotMatch(file.source, /artigo-time[^>]*style=\{\{\s*color:\s*'#7A9BC8'/, file.path)
  }
  assert.ok(home.some((file) => /className="artigo-time /.test(file.source)), 'artigo-time ausente da home')
})

test('AC2 (1.4.11): ícones de ação text-slate-300 viram text-slate-500 (≥ 3:1 sobre branco)', () => {
  const files = [
    ['src/components/ferramentas/lab-free/FreeExamForm.tsx', /aria-label=\{`Remover parâmetro[^]*?className="([^"]*)"/],
    ['src/components/ferramentas/ControlePesoTool.tsx', /className="([^"]*)"\s*title="Remover registro"/],
  ] as const
  for (const [file, pattern] of files) {
    const match = pattern.exec(read(file))
    assert.ok(match, `${file}: botão de remover não encontrado`)
    const token = /(?:^|\s)text-(slate-\d+)/.exec(match[1])
    assert.ok(token, `${file}: botão de remover sem text-slate-*`)
    const ratio = truncate2(contrastRatio(theme.textColor(token[1], 'light'), white))
    assert.ok(ratio >= UI_COMPONENT, `${file}: text-${token[1]} sobre branco ${ratio}`)
  }
})

test('AC2: links de texto de /ferramentas/controle-de-peso ≥ 4,5:1 sobre --bg-main (claro)', () => {
  const source = read('src/app/ferramentas/controle-de-peso/page.tsx')
  const links = [...source.matchAll(/<a\b[^>]*className="([^"]*)"/g)].map((m) => m[1])
  assert.ok(links.length >= 1, 'nenhum link encontrado')
  const problems: string[] = []
  for (const classes of links) {
    const token = /(?:^|\s)text-(\w+-\d+)/.exec(classes)?.[1]
    if (!token) continue
    const r = truncate2(contrastRatio(theme.textColor(token, 'light'), theme.cssVar('--bg-main', 'light')))
    if (r < NORMAL_TEXT) problems.push(`text-${token}: ${r}`)
  }
  assert.deepEqual(problems, [])
})
