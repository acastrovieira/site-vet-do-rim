// ITER-005 AC7 + AC6: cores do componente `Field` (erro, resumo, borda e foco) calculadas
// a partir das classes reais de src/components/ui/Field.tsx e da paleta do projeto.
// Pares: docs/ux/especificacao-contraste-e-field.md, tabelas 20 e 21.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

import { type Rgb, type Scope, contrastRatio, loadProjectTheme, over, parseColor, toHex, truncate2 } from './support/contrast.ts'

const webRoot = resolve(import.meta.dirname, '../..')
const theme = loadProjectTheme(webRoot)
const source = readFileSync(resolve(webRoot, 'src/components/ui/Field.tsx'), 'utf8')

const NORMAL_TEXT = 4.5
const UI_COMPONENT = 3
const white = parseColor('#FFFFFF')
const darkCard = theme.cssVar('--card-bg', 'dark')

/** Cor de texto clara e escura de uma constante de classes de Field.tsx (ex.: `errorClass`). */
function textTokens(constName: string): { light: string; dark: string } {
  const match = new RegExp(`const ${constName} = '([^']*)'`).exec(source)
  assert.ok(match, `Field.tsx sem ${constName}`)
  const light = /(?:^|\s)text-([a-z]+-\d+)/.exec(match[1])?.[1]
  const dark = /(?:^|\s)dark:text-([a-z]+-\d+)/.exec(match[1])?.[1]
  assert.ok(light && dark, `${constName} sem text-/dark:text-`)
  return { light, dark }
}

function check(fg: Rgb, backgrounds: [string, Rgb][], threshold: number, label: string): string[] {
  return backgrounds
    .map(([name, bg]) => [name, truncate2(contrastRatio(fg, bg))] as const)
    .filter(([, r]) => r < threshold)
    .map(([name, r]) => `${label} ${toHex(fg)} sobre ${name}: ${r}`)
}

const textOf = (classToken: string, scope: Scope) => theme.textColor(classToken, scope)

test('AC7: mensagem de erro do Field ≥ 4,5:1 nos fundos de formulário dos dois temas', () => {
  const { light, dark } = textTokens('errorClass')
  assert.match(light, /^red-/)
  assert.match(dark, /^red-/)
  const problems = [
    ...check(textOf(light, 'light'), [['branco', white], ['bg-slate-50', theme.paletteColor('slate-50')], ['--bg-main', theme.cssVar('--bg-main', 'light')]], NORMAL_TEXT, `text-${light}`),
    ...check(textOf(dark, 'dark'), [['--card-bg escuro', darkCard], ['white/5 sobre --card-bg', over(white, 0.05, darkCard)]], NORMAL_TEXT, `dark:text-${dark}`),
  ]
  assert.deepEqual(problems, [])
})

test('AC7/AC8: resumo de erros (bg-red-50 / red-500/10) ≥ 4,5:1', () => {
  assert.match(source, /bg-red-50 px-4 py-3 text-sm font-medium text-red-700 .*dark:bg-red-500\/10 dark:text-red-300/)
  const problems = [
    ...check(textOf('red-700', 'light'), [['bg-red-50', theme.paletteColor('red-50')]], NORMAL_TEXT, 'resumo claro'),
    ...check(textOf('red-300', 'dark'), [['red-500/10 sobre --card-bg', over(theme.paletteColor('red-500'), 0.1, darkCard)]], NORMAL_TEXT, 'resumo escuro'),
  ]
  assert.deepEqual(problems, [])
})

test('AC7: rótulo, dica e marca de exigência do Field ≥ 4,5:1', () => {
  const problems: string[] = []
  for (const name of ['hintClass', 'requirementClass', 'labelClass']) {
    const { light, dark } = textTokens(name)
    problems.push(
      ...check(textOf(light, 'light'), [['branco', white], ['--bg-main', theme.cssVar('--bg-main', 'light')]], NORMAL_TEXT, `${name} text-${light}`),
      ...check(textOf(dark, 'dark'), [['--card-bg escuro', darkCard], ['white/5 sobre --card-bg', over(white, 0.05, darkCard)]], NORMAL_TEXT, `${name} dark:text-${dark}`),
    )
  }
  assert.deepEqual(problems, [])
})

test('AC7 (1.4.11): borda do campo e anel de foco ≥ 3:1 nos dois temas', () => {
  assert.match(source, /border border-slate-500 bg-white/)
  assert.match(source, /dark:border-white\/40/)
  assert.match(source, /'focus-within:outline-none focus-within:ring-2 focus-within:ring-brand-500 focus-within:ring-offset-2 '/)
  assert.match(source, /dark:focus-within:ring-gold-400/)
  const problems = [
    ...check(theme.paletteColor('slate-500'), [['branco', white]], UI_COMPONENT, 'borda claro'),
    ...check(over(white, 0.4, over(white, 0.05, darkCard)), [['white/5 sobre --card-bg', over(white, 0.05, darkCard)], ['--card-bg escuro', darkCard]], UI_COMPONENT, 'borda escuro'),
    ...check(theme.paletteColor('brand-500'), [['branco', white], ['--bg-main', theme.cssVar('--bg-main', 'light')]], UI_COMPONENT, 'foco claro'),
    ...check(theme.paletteColor('gold-400'), [['--card-bg escuro', darkCard], ['#0A1628', parseColor('#0A1628')]], UI_COMPONENT, 'foco escuro'),
    ...check(theme.paletteColor('red-600'), [['branco', white]], UI_COMPONENT, 'borda de erro claro'),
    ...check(theme.paletteColor('red-400'), [['--card-bg escuro', darkCard]], UI_COMPONENT, 'borda de erro escuro'),
  ]
  assert.deepEqual(problems, [])
})
