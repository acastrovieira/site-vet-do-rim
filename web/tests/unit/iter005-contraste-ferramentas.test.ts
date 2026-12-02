// ITER-005 AC6 + AC22: pares de contraste dos componentes migrados na Onda 2b/3 que ficam
// fora do mecanismo de tema (classes e cores escritas no próprio componente):
// controle de peso (botões de ação e rótulos do ECC), planilha gratuita (erro geral dos
// diálogos, seletor de parâmetros e rótulos "Mín"/"Máx" dos gráficos).
// Classes e cores lidas dos próprios componentes; cores da paleta lidas de `globals.css`
// e de `tailwindcss/theme.css` (auxiliar em tests/unit/support/contrast.ts).
// Pares: docs/ux/especificacao-contraste-e-field.md, tabelas 20 e 22; linha de base do axe
// em docs/qa/plano-axe-ITER-005.md §6.4 (branco sobre teal-600 3,66; emerald-600 3,56–3,75;
// branco sobre #7dc4f9 1,88; "Mín" 2,14; "Máx" 3,76; red-600 sobre red-50 4,36).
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
const darkCard = parseColor('#0F2244')
const ratio = (fg: Rgb, bg: Rgb) => truncate2(contrastRatio(fg, bg))

function check(fg: Rgb, backgrounds: [string, Rgb][], label: string): string[] {
  return backgrounds
    .map(([name, bg]) => [name, ratio(fg, bg)] as const)
    .filter(([, r]) => r < NORMAL_TEXT)
    .map(([name, r]) => `${label} ${toHex(fg)} sobre ${name}: ${r}`)
}

test('AC22: controle de peso — botões de ação com texto branco ≥ 4,5:1 (era bg-teal-600, 3,66)', () => {
  const source = read('src/components/ferramentas/ControlePesoTool.tsx')
  // Toda lista de classes com `text-white` (sem prefixo) e um preenchimento `bg-{cor}-{n}` sem prefixo.
  const classLists = [...source.matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`\})/g)].map((m) => m[1] ?? m[2])
  const fills = classLists
    .filter((classes) => /(?:^|\s)text-white(?:\s|$)/.test(classes))
    .flatMap((classes) => [...classes.matchAll(/(?:^|\s)bg-([a-z]+-\d+)(?=\s|$)/g)].map((m) => m[1]))
  assert.ok(fills.length >= 5, `botões encontrados: ${fills.join(', ')}`)
  assert.ok(!fills.includes('teal-600'), 'bg-teal-600 com texto branco voltou')
  const problems = fills.flatMap((token) => check(white, [[`bg-${token}`, theme.paletteColor(token)]], 'text-white'))
  assert.deepEqual(problems, [])
})

test('AC22: controle de peso — rótulos do ECC ≥ 4,5:1 nos fundos do menu e da lista, nos dois temas', () => {
  const source = read('src/components/ferramentas/ControlePesoTool.tsx')
  const block = /const ECC_COR_TEXTO: Record<ECC, string> = \{([^]*?)\n\}/.exec(source)
  assert.ok(block, 'ECC_COR_TEXTO não encontrado')
  const entries = [...block[1].matchAll(/(\d):\s*'text-([a-z]+-\d+) dark:text-([a-z]+-\d+)'/g)]
  assert.equal(entries.length, 9, 'um par de cores por ECC (1 a 9)')
  // A tela usa ECC_COR_TEXTO, não a cor do motor (`ECC_DESCRICOES[n].cor`, tons -500/-600).
  assert.doesNotMatch(source, /ECC_DESCRICOES\[[^\]]+\]\.cor/)
  const lightBgs: [string, Rgb][] = [
    ['branco', white],
    ['bg-teal-50 (item escolhido)', theme.paletteColor('teal-50')],
    ['bg-slate-50 (hover)', theme.paletteColor('slate-50')],
  ]
  const darkBgs: [string, Rgb][] = [
    ['#0F2244', darkCard],
    ['white/10 sobre #0F2244 (item escolhido)', over(white, 0.1, darkCard)],
  ]
  const problems = entries.flatMap(([, ecc, light, dark]) => [
    ...check(theme.textColor(light, 'light'), lightBgs, `ECC ${ecc} text-${light}`),
    ...check(theme.textColor(dark, 'dark'), darkBgs, `ECC ${ecc} dark:text-${dark}`),
  ])
  assert.deepEqual(problems, [])
})

test('AC7/AC22: erro geral dos diálogos da planilha (fora do Field) ≥ 4,5:1 (era red-600 sobre red-50, 4,36)', () => {
  for (const file of ['FreePatientForm.tsx', 'FreeExamForm.tsx']) {
    const source = read(`src/components/ferramentas/lab-free/${file}`)
    const alert = /role="alert" className="([^"]*)"/.exec(source)
    assert.ok(alert, `${file} sem mensagem geral role="alert"`)
    const light = /(?:^|\s)text-(red-\d+)/.exec(alert[1])?.[1]
    const dark = /dark:text-(red-\d+)/.exec(alert[1])?.[1]
    assert.ok(light && dark && /bg-red-50/.test(alert[1]) && /dark:bg-red-500\/10/.test(alert[1]), `${file}: ${alert[1]}`)
    const problems = [
      ...check(theme.textColor(light, 'light'), [['bg-red-50', theme.paletteColor('red-50')]], `${file} text-${light}`),
      ...check(theme.textColor(dark, 'dark'), [['red-500/10 sobre #0F2244', over(theme.paletteColor('red-500'), 0.1, darkCard)]], `${file} dark:text-${dark}`),
    ]
    assert.deepEqual(problems, [])
  }
})

test('AC13/AC22: gráficos da planilha — botão de parâmetro escolhido ≥ 4,5:1 e sem cor por style', () => {
  const source = read('src/components/ferramentas/lab-free/FreeChartsView.tsx')
  const selected = /const PARAM_SELECTED_CLASS =\s*'([^']*)'/.exec(source)
  assert.ok(selected, 'PARAM_SELECTED_CLASS não encontrado')
  const bg = /(?:^|\s)bg-([a-z]+-\d+)/.exec(selected[1])![1]
  const fg = /(?:^|\s)text-([a-z]+(?:-\d+)?)/.exec(selected[1])![1]
  const darkBg = /dark:bg-([a-z]+-\d+)/.exec(selected[1])![1]
  const darkFg = /dark:text-([a-z]+-\d+)/.exec(selected[1])![1]
  const fgLight = fg === 'white' ? white : theme.textColor(fg, 'light')
  const problems = [
    ...check(fgLight, [[`bg-${bg}`, theme.paletteColor(bg)]], `text-${fg}`),
    ...check(theme.textColor(darkFg, 'dark'), [[`dark:bg-${darkBg}`, theme.paletteColor(darkBg)]], `dark:text-${darkFg}`),
  ]
  assert.deepEqual(problems, [])
  assert.doesNotMatch(source, /\bstyle=\{/, 'cor do botão vinha de style inline (CSP): não volta')
})

test('AC13/AC22: gráficos da planilha — rótulos "Mín"/"Máx" ≥ 4,5:1 no cartão claro e no escuro', () => {
  const source = read('src/components/ferramentas/lab-free/FreeChartsView.tsx')
  const block = /const REF_LABEL_COLORS = \{([^]*?)\n\}/.exec(source)
  assert.ok(block, 'REF_LABEL_COLORS não encontrado')
  const light = /light:\s*\{\s*min:\s*'(#[0-9A-Fa-f]{6})',\s*max:\s*'(#[0-9A-Fa-f]{6})'/.exec(block[1])
  const dark = /dark:\s*\{\s*min:\s*'(#[0-9A-Fa-f]{6})',\s*max:\s*'(#[0-9A-Fa-f]{6})'/.exec(block[1])
  assert.ok(light && dark, block[1])
  const problems = [
    ...check(parseColor(light[1]), [['branco', white]], 'Mín claro'),
    ...check(parseColor(light[2]), [['branco', white]], 'Máx claro'),
    ...check(parseColor(dark[1]), [['#0F2244', darkCard]], 'Mín escuro'),
    ...check(parseColor(dark[2]), [['#0F2244', darkCard]], 'Máx escuro'),
  ]
  assert.deepEqual(problems, [])
  // Os rótulos usam as constantes (não o laranja/vermelho -500 antigo).
  assert.doesNotMatch(source, /fill: '#f59e0b'|fill: '#ef4444'/)
})
