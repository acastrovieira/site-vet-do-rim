// ITER-005 AC3 + AC6: dourado como texto sobre fundo claro ≥ 4,5:1; dourado no escuro intacto.
// Cores lidas de `src/app/globals.css` (tests/unit/support/contrast.ts).
// Pares: docs/ux/especificacao-contraste-e-field.md, tabelas 11 a 14 e 18; mapeamento §3.6.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

import { type Rgb, contrastRatio, loadProjectTheme, over, parseColor, toHex, truncate2 } from './support/contrast.ts'
import { readHomeSources } from './support/home-sources.ts'

const webRoot = resolve(import.meta.dirname, '../..')
const theme = loadProjectTheme(webRoot)
const read = (rel: string) => readFileSync(resolve(webRoot, rel), 'utf8')

const NORMAL_TEXT = 4.5
const white = parseColor('#FFFFFF')
const bgMain = theme.cssVar('--bg-main', 'light')
const gold400 = theme.paletteColor('gold-400')

function below(fg: Rgb, backgrounds: [string, Rgb][], label: string) {
  return backgrounds
    .map(([name, bg]) => [name, truncate2(contrastRatio(fg, bg))] as const)
    .filter(([, ratio]) => ratio < NORMAL_TEXT)
    .map(([name, ratio]) => `${label} ${toHex(fg)} sobre ${name}: ${ratio}`)
}

test('AC3: text-gold-700 (dourado de texto) ≥ 4,5:1 sobre todos os fundos claros reais', () => {
  const backgrounds: [string, Rgb][] = [
    ['branco', white],
    ['--bg-main', bgMain],
    ['--bg-alt', theme.cssVar('--bg-alt', 'light')],
    ['pílula bg-gold-400/10 sobre --bg-main', over(gold400, 0.1, bgMain)],
    ['glass-card (branco 7%) sobre --bg-main', over(white, 0.07, bgMain)],
    ['pílula bg-gold-400/10 sobre glass-card', over(gold400, 0.1, over(white, 0.07, bgMain))],
  ]
  assert.deepEqual(below(theme.textColor('gold-700', 'light'), backgrounds, 'text-gold-700'), [])
})

test('AC3: text-gold-700 reaproveita um valor da paleta (sand-700), sem hex novo', () => {
  assert.deepEqual(theme.paletteColor('gold-700'), theme.paletteColor('sand-700'))
})

test('AC3: dourado no tema escuro não muda e continua ≥ 4,5:1', () => {
  assert.equal(toHex(theme.textColor('gold-400', 'dark')), toHex(theme.paletteColor('sand-400')))
  const darkMain = theme.cssVar('--bg-main', 'dark')
  const backgrounds: [string, Rgb][] = [
    ['--bg-main escuro', darkMain],
    ['--card-bg escuro', theme.cssVar('--card-bg', 'dark')],
    ['#0A1628', parseColor('#0A1628')],
    ['pílula gold-400/10 sobre --bg-main escuro', over(gold400, 0.1, darkMain)],
  ]
  assert.deepEqual(below(theme.textColor('gold-400', 'dark'), backgrounds, 'dark:text-gold-400'), [])
})

test('AC3: /ferramentas não usa dourado claro como texto sem variante dark: (mapeamento §3.6)', () => {
  const source = read('src/app/ferramentas/page.tsx')
  // Qualquer `text-gold-400/500/600` (inclusive `group-hover:`) só pode vir sob `dark:`.
  const offenders = [...source.matchAll(/(?<=\s|"|`)((?:[\w-]+:)*)text-gold-(400|500|600)\b/g)]
    .filter((m) => !m[1].split(':').includes('dark'))
    .map((m) => m[0])
  assert.deepEqual(offenders, [])
  assert.match(source, /text-gold-700 dark:text-gold-400/)
})

test('AC3 (selos): "Login vet" de /ferramentas usa sky-700 no claro e sky-300 no escuro, ≥ 4,5:1', () => {
  const source = read('src/app/ferramentas/page.tsx')
  assert.doesNotMatch(source, /(?<![:\w-])text-sky-400\b/)
  const sky400 = theme.paletteColor('sky-400')
  const lightBg = over(sky400, 0.1, over(white, 0.07, bgMain))
  const darkBg = over(sky400, 0.1, over(white, 0.07, theme.cssVar('--bg-main', 'dark')))
  assert.deepEqual(below(theme.textColor('sky-700', 'light'), [['sky-400/10 claro', lightBg]], 'text-sky-700'), [])
  assert.deepEqual(below(theme.textColor('sky-300', 'dark'), [['sky-400/10 escuro', darkBg]], 'dark:text-sky-300'), [])
})

test('AC3 (selos): vitrine da home (fundo sempre escuro) usa text-sand-300, ≥ 4,5:1 em todos os cartões', () => {
  const source = read('src/components/marketing/FerramentasShowcase.tsx')
  assert.match(source, /bg-gold-400\/20 text-sand-300/)
  // Fundo do cartão no canto do selo: `{cor}-500` a 15% sobre #0F2244 (aproximação da §11 da especificação).
  const section = theme.cssVar('--card-bg', 'dark')
  const cardColors = [...source.matchAll(/cor: 'from-(\w+)-(\d+)\/20/g)].map((m) => `${m[1]}-${m[2]}`)
  assert.ok(cardColors.length >= 6, 'cores dos cartões da vitrine não encontradas')
  const backgrounds = cardColors.map(
    (token) => [`selo sobre cartão ${token}`, over(gold400, 0.2, over(theme.paletteColor(token), 0.15, section))] as [string, Rgb],
  )
  assert.deepEqual(below(theme.textColor('sand-300', 'dark'), backgrounds, 'text-sand-300'), [])
})

test('AC3: cartões de artigo da home — cor de destaque (selo e "Ler artigo") ≥ 4,5:1 no claro; dourado no escuro', () => {
  // ITER-006 (AC10): a home foi cortada em `src/components/marketing/home/`;
  // lê o conjunto inteiro (page.tsx + seções + dados), com piso de arquivos.
  const source = readHomeSources(webRoot).map((file) => file.source).join('\n')
  const accents = [...source.matchAll(/accentColor: '(#[0-9A-Fa-f]{6})',\s*accentBg: '(#[0-9A-Fa-f]{6})'/g)]
  assert.ok(accents.length >= 3, `destaques encontrados: ${accents.length}`)
  const problems: string[] = []
  for (const [, color, bg] of accents) {
    for (const [name, back] of [['accentBg (selo)', parseColor(bg)], ['cartão branco', white]] as [string, Rgb][]) {
      const r = truncate2(contrastRatio(parseColor(color), back))
      if (r < NORMAL_TEXT) problems.push(`${color} sobre ${name} ${toHex(back)}: ${r}`)
    }
  }
  assert.deepEqual(problems, [])
  // No escuro, o link herda a cor inline; a regra de tema troca para o dourado.
  const rule = /\.dark \.artigo-card \.artigo-cta\s*\{\s*color:\s*(#[0-9A-Fa-f]{6})/.exec(theme.globalsCss)
  assert.ok(rule, 'regra .dark .artigo-card .artigo-cta ausente')
  assert.match(source, /className="artigo-cta /)
  const r = truncate2(contrastRatio(parseColor(rule[1]), theme.cssVar('--card-bg', 'dark')))
  assert.ok(r >= NORMAL_TEXT, `.artigo-cta no escuro: ${r}`)
})
