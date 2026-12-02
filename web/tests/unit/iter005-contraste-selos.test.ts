// ITER-005 AC5 + AC6: selos e badges ≥ 4,5:1 (texto abaixo de 18,66 px negrito).
// Classes lidas dos próprios componentes; cores lidas de `globals.css` e da paleta do Tailwind.
// Pares: docs/ux/especificacao-contraste-e-field.md, tabelas 16 a 19 e §5.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

import { type Rgb, contrastRatio, loadProjectTheme, over, parseColor, toHex, truncate2 } from './support/contrast.ts'

const webRoot = resolve(import.meta.dirname, '../..')
const theme = loadProjectTheme(webRoot)
const read = (rel: string) => readFileSync(resolve(webRoot, rel), 'utf8')

const NORMAL_TEXT = 4.5
const white = parseColor('#FFFFFF')
const ratio = (fg: Rgb, bg: Rgb) => truncate2(contrastRatio(fg, bg))

test('AC5: círculos numerados do IRA (text-white sobre GRADE_COLORS.badge) ≥ 4,5:1', () => {
  const source = read('src/components/ferramentas/IRACalculator.tsx')
  const block = /const GRADE_COLORS = \{([^]*?)\n\}/.exec(source)
  assert.ok(block, 'GRADE_COLORS não encontrado')
  const badges = [...block[1].matchAll(/badge:\s*'bg-([\w]+-\d+)'/g)].map((m) => m[1])
  assert.equal(badges.length, 5, `badges: ${badges.join(', ')}`)
  const problems = badges
    .map((token) => [token, ratio(white, theme.paletteColor(token))] as const)
    .filter(([, r]) => r < NORMAL_TEXT)
    .map(([token, r]) => `text-white sobre bg-${token}: ${r}`)
  assert.deepEqual(problems, [])
})

test('AC5: selos de estágio e subestágios do IRIS (claro e escuro) ≥ 4,5:1', () => {
  const source = read('src/components/ferramentas/IRISStagingModel.tsx')
  const classStrings = [...source.matchAll(/(?:badge|color):\s*'(bg-\w+-100 text-\w+-\d+[^']*)'/g)].map((m) => m[1])
  assert.ok(classStrings.length >= 11, `selos encontrados: ${classStrings.length}`)
  const problems: string[] = []
  const page = parseColor('#0A1628')
  for (const classes of classStrings) {
    const lightBg = /(?:^|\s)bg-(\w+-100)/.exec(classes)![1]
    const lightFg = /(?:^|\s)text-(\w+-\d+)/.exec(classes)![1]
    const r = ratio(theme.textColor(lightFg, 'light'), theme.paletteColor(lightBg))
    if (r < NORMAL_TEXT) problems.push(`text-${lightFg} sobre bg-${lightBg}: ${r}`)
    const darkBg = /dark:bg-(\w+)-(\d+)\/(\d+)/.exec(classes)
    const darkFg = /dark:text-(\w+-\d+)/.exec(classes)
    if (darkBg && darkFg) {
      // Pior caso: o selo sobre o cartão do estágio (`dark:bg-{cor}-950/40`) sobre #0A1628.
      const card = over(theme.paletteColor(`${darkBg[1]}-950`), 0.4, page)
      const bg = over(theme.paletteColor(`${darkBg[1]}-${darkBg[2]}`), Number(darkBg[3]) / 100, card)
      const rd = ratio(theme.textColor(darkFg[1], 'dark'), bg)
      if (rd < NORMAL_TEXT) problems.push(`dark:text-${darkFg[1]} sobre ${toHex(bg)}: ${rd}`)
    }
  }
  assert.deepEqual(problems, [])
})

test('AC5: cartões da progressão do IRIS sem opacidade no cartão com texto (tabela 19)', () => {
  const source = read('src/components/ferramentas/IRISStagingModel.tsx')
  assert.doesNotMatch(source, /\$\{m\.bg\} opacity-\d+/)
  assert.doesNotMatch(source, /dark:bg-white\/5 opacity-\d+/)
})

test('AC5: .badge-clinical ≥ 4,5:1', () => {
  const fg = parseColor(theme.classDecl('badge-clinical', 'color'))
  const bg = parseColor(theme.classDecl('badge-clinical', 'background'))
  assert.ok(ratio(fg, bg) >= NORMAL_TEXT, `.badge-clinical ${toHex(fg)}/${toHex(bg)}: ${ratio(fg, bg)}`)
})

test('AC5: selos de acesso de /ferramentas (pílulas {cor}-400/10 sobre glass-card) ≥ 4,5:1 nos dois temas', () => {
  const source = read('src/app/ferramentas/page.tsx')
  const pills = [...source.matchAll(/className="([^"]*rounded-full bg-(\w+)-400\/10[^"]*)"/g)]
  assert.ok(pills.length >= 4, `selos encontrados: ${pills.length}`)
  const problems: string[] = []
  for (const [, classes, color] of pills) {
    const fill = theme.paletteColor(`${color}-400`)
    const light = /(?:^|\s)text-(\w+-\d+)/.exec(classes)![1]
    const dark = /dark:text-(\w+-\d+)/.exec(classes)?.[1] ?? light
    const lightBg = over(fill, 0.1, over(white, 0.07, theme.cssVar('--bg-main', 'light')))
    const darkBg = over(fill, 0.1, over(white, 0.07, theme.cssVar('--bg-main', 'dark')))
    const rl = ratio(theme.textColor(light, 'light'), lightBg)
    const rd = ratio(theme.textColor(dark, 'dark'), darkBg)
    if (rl < NORMAL_TEXT) problems.push(`claro text-${light} sobre ${color}-400/10: ${rl}`)
    if (rd < NORMAL_TEXT) problems.push(`escuro text-${dark} sobre ${color}-400/10: ${rd}`)
  }
  assert.deepEqual(problems, [])
})
