// ITER-005 AC4 + AC6: `.text-gradient-brand` legível nos dois temas, amostrado ponto a ponto.
// O axe devolve "incompleto" para texto com `background-clip: text`; este teste cobre esse caso.
// Gradientes lidos de `src/app/globals.css`; fundo de cada uso lido do próprio arquivo da página.
// Pares: docs/ux/especificacao-contraste-e-field.md, tabela 15 e §3.2.
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { relative, resolve } from 'node:path'
import test from 'node:test'

import {
  ISLAND_CLASS,
  type Rgb,
  type Scope,
  gradientMinRatio,
  loadProjectTheme,
  parseColor,
  toHex,
  truncate2,
} from './support/contrast.ts'

const webRoot = resolve(import.meta.dirname, '../..')
const theme = loadProjectTheme(webRoot)

// Os usos são títulos (h1 ≥ 36 px em negrito, ou o "404" em text-8xl): texto grande, 3:1.
const LARGE_TEXT = 3
const SAMPLES = 201
const GRADIENT_CLASSES = ['text-gradient-brand', 'text-gradient-clinical']

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = resolve(dir, entry.name)
    if (entry.isDirectory()) return walk(full)
    return entry.name.endsWith('.tsx') ? [full] : []
  })
}

const usages = walk(resolve(webRoot, 'src'))
  .map((file) => ({ file: relative(webRoot, file), source: readFileSync(file, 'utf8') }))
  .filter(({ source }) => GRADIENT_CLASSES.some((c) => new RegExp(`\\b${c}\\b`).test(source)))

/** Fundo do uso no tema escuro, a partir do `<main>` da página (ou --bg-main escuro). */
function darkContext(source: string): { scope: Scope; backgrounds: [string, Rgb][] } {
  const main = /<main\b[^>]*className="([^"]*)"/.exec(source)?.[1] ?? ''
  if (main.split(/\s+/).includes(ISLAND_CLASS)) {
    return {
      scope: 'dark-island',
      backgrounds: [
        ['bg-science-50 (ilha clara)', theme.paletteColor('science-50')],
        ['bg-white (ilha clara)', parseColor('#FFFFFF')],
      ],
    }
  }
  const darkBg = /dark:bg-\[(#[0-9a-fA-F]{6})\]/.exec(main)?.[1]
  return {
    scope: 'dark',
    backgrounds: [[darkBg ? `dark:bg-[${darkBg}]` : '--bg-main escuro', darkBg ? parseColor(darkBg) : theme.cssVar('--bg-main', 'dark')]],
  }
}

function effectiveGradient(className: string, scope: Scope, line: string) {
  // `dark:text-gradient-gold` no mesmo elemento vence `.dark .text-gradient-brand` fora das ilhas.
  if (scope === 'dark' && /\bdark:text-gradient-gold\b/.test(line)) return theme.textGradient('dark\\:text-gradient-gold', 'dark')
  return theme.textGradient(className, scope)
}

test('AC4: a varredura encontra os usos do gradiente de marca', () => {
  assert.ok(usages.length >= 8, `usos encontrados: ${usages.map((u) => u.file).join(', ')}`)
})

test('AC4: tema claro — o gradiente navy continua igual e ≥ 3:1 em todo ponto', () => {
  const problems: string[] = []
  for (const className of GRADIENT_CLASSES) {
    const stops = theme.textGradient(className, 'light')
    assert.deepEqual(stops.map((s) => toHex(s.color)), ['#3E71B8', '#1A3A6B', '#091530'], `${className} mudou no claro`)
    for (const [name, bg] of [
      ['--bg-main', theme.cssVar('--bg-main', 'light')],
      ['branco', parseColor('#FFFFFF')],
    ] as [string, Rgb][]) {
      const min = truncate2(gradientMinRatio(stops, bg, SAMPLES))
      if (min < LARGE_TEXT) problems.push(`${className} sobre ${name}: ${min}`)
    }
  }
  assert.deepEqual(problems, [])
})

test('AC4: tema escuro — cada uso, contra o fundo real da página, ≥ 3:1 em todas as 201 amostras', () => {
  const problems: string[] = []
  for (const { file, source } of usages) {
    const { scope, backgrounds } = darkContext(source)
    for (const line of source.split('\n')) {
      const className = GRADIENT_CLASSES.find((c) => new RegExp(`\\b${c}\\b`).test(line))
      if (!className) continue
      const stops = effectiveGradient(className, scope, line)
      for (const [name, bg] of backgrounds) {
        const min = truncate2(gradientMinRatio(stops, bg, SAMPLES))
        if (min < LARGE_TEXT) problems.push(`${file}: ${className} (${scope}) sobre ${name} ${toHex(bg)}: ${min}`)
      }
    }
  }
  assert.deepEqual(problems, [])
})

test('AC4: tema escuro — o gradiente da classe passa nos três fundos escuros reais', () => {
  const problems: string[] = []
  for (const className of GRADIENT_CLASSES) {
    const stops = theme.textGradient(className, 'dark')
    for (const [name, bg] of [
      ['#0A1628', parseColor('#0A1628')],
      ['--bg-main escuro', theme.cssVar('--bg-main', 'dark')],
      ['--card-bg escuro', theme.cssVar('--card-bg', 'dark')],
    ] as [string, Rgb][]) {
      const min = truncate2(gradientMinRatio(stops, bg, SAMPLES))
      if (min < LARGE_TEXT) problems.push(`${className} sobre ${name}: ${min}`)
    }
  }
  assert.deepEqual(problems, [])
})
