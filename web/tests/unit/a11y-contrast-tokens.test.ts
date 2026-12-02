import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

import {
  WCAG_MIN_CONTRAST,
  compositeOver,
  contrastRatio,
  cssRules,
  customProperties,
  findRuleBody,
  gradientStops,
  parseColor,
  relativeLuminance,
  resolveCssVar,
  toHex,
} from '../../src/lib/a11y-contrast.ts'

/**
 * ITER-005, AC2: medição reproduzível e protegida por teste. Os pares são os
 * "depois" da especificação (docs/ux/ITER-005-especificacao-acessibilidade-e-ux.md,
 * seção 1.3 e Apêndice A; os mesmos de web/scripts/a11y-contrast.mjs). As cores
 * dos tokens são LIDAS de src/app/globals.css e da paleta instalada do Tailwind:
 * trocar um token por um valor reprovado faz este teste falhar.
 */

const webRoot = resolve(import.meta.dirname, '../..')
const css = readFileSync(resolve(webRoot, 'src/app/globals.css'), 'utf8')
const twTheme = readFileSync(resolve(webRoot, 'node_modules/tailwindcss/theme.css'), 'utf8')

// ── Função pura (unidade) ───────────────────────────────────────────────────

test('AC2: parseColor aceita hex de 3 e 6 dígitos, rgb/rgba e oklch, e recusa o resto', () => {
  assert.deepEqual(parseColor('#fff'), { r: 255, g: 255, b: 255, a: 1 })
  assert.deepEqual(parseColor('#1E4D8C'), { r: 30, g: 77, b: 140, a: 1 })
  assert.deepEqual(parseColor('rgb(10, 20, 30)'), { r: 10, g: 20, b: 30, a: 1 })
  assert.deepEqual(parseColor('rgba(200, 230, 215, 0.28)'), { r: 200, g: 230, b: 215, a: 0.28 })
  assert.deepEqual(parseColor('rgb(10 20 30 / 50%)'), { r: 10, g: 20, b: 30, a: 0.5 })
  // slate-400 do Tailwind 4.3 = #90A1B9 (valor medido na especificação, T2)
  assert.equal(toHex(parseColor('oklch(70.4% 0.04 256.788)')), '#90A1B9')
  // fora do gamut sRGB: canal saturado em 0..255
  const vivid = parseColor('oklch(60% 0.4 30)')
  for (const channel of [vivid.r, vivid.g, vivid.b]) assert.ok(channel >= 0 && channel <= 255)
  assert.throws(() => parseColor('blue'), /Cor não reconhecida/)
  assert.throws(() => parseColor('#12345'), /Cor não reconhecida/)
})

test('AC2: razão de contraste WCAG (luminância relativa) bate com os valores de referência', () => {
  assert.equal(relativeLuminance(parseColor('#000000')), 0)
  assert.equal(relativeLuminance(parseColor('#FFFFFF')), 1)
  assert.equal(contrastRatio(parseColor('#000'), parseColor('#fff')), 21)
  assert.equal(contrastRatio(parseColor('#fff'), parseColor('#000')), 21)
  // números da auditoria e da story (Contexto, item 1)
  assert.equal(round(contrastRatio(parseColor('#7A9BC8'), parseColor('#F5F8FF'))), 2.69)
  assert.equal(round(contrastRatio(parseColor('#C8A97A'), parseColor('#F5F8FF'))), 2.1)
  assert.equal(round(contrastRatio(parseColor('#8E7020'), parseColor('#F5F8FF'))), 4.4)
  assert.equal(round(contrastRatio(parseColor('#091530'), parseColor('#0A1628'))), 1)
})

test('AC2: transparência do texto é composta sobre o fundo antes de medir; fundo precisa ser opaco', () => {
  const white40 = parseColor('rgba(255, 255, 255, 0.4)')
  const card = parseColor('#0F2244')
  assert.deepEqual(compositeOver(white40, card), { r: 111, g: 122, b: 143, a: 1 })
  assert.equal(round(contrastRatio(white40, card)), 3.64)
  assert.throws(() => contrastRatio(white40, parseColor('rgba(0,0,0,0.5)')), /fundo opaco/)
})

test('AC2: leitura de regras e variáveis do CSS (comentários ignorados, listas de seletores, var())', () => {
  const sample = `@import "x"; /* { comentário } */
@custom-variant dark (&:where(.dark, .dark *));
@theme { --color-a: #111111; }
@layer base { :root { --x: #222222; --y: var(--x); } }
.a,
.b .c { background: linear-gradient(135deg, #AABBCC 0%, #ddeeff 100%); }`
  const rules = cssRules(sample)
  assert.equal(rules.length, 3)
  assert.deepEqual(rules[0].selectors, ['@theme'])
  assert.deepEqual(rules[2].selectors, ['.a', '.b .c'])
  assert.equal(findRuleBody(sample, '.b .c')?.includes('linear-gradient'), true)
  assert.equal(findRuleBody(sample, '.inexistente'), null)
  const root = customProperties(findRuleBody(sample, ':root') ?? '')
  assert.deepEqual(root, { '--x': '#222222', '--y': 'var(--x)' })
  assert.equal(resolveCssVar(root['--y'], root), '#222222')
  assert.equal(resolveCssVar('#333333', root), '#333333')
  assert.throws(() => resolveCssVar('var(--z)', root), /--z/)
  assert.deepEqual(gradientStops(findRuleBody(sample, '.a') ?? ''), ['#AABBCC', '#DDEEFF'])
  assert.deepEqual(gradientStops('color: red;'), [])
})

// ── Tokens reais (pares da especificação) ───────────────────────────────────

const themeVars = customProperties(findRuleBody(css, '@theme') ?? '')
const themeInline = customProperties(findRuleBody(css, '@theme inline') ?? '')
const rootVars = customProperties(findRuleBody(css, ':root') ?? '')
const darkVars = customProperties(findRuleBody(css, '.dark') ?? '')
// `@theme default` do Tailwind tem @keyframes aninhados: lê as declarações do arquivo inteiro.
const twVars = customProperties(twTheme)

test('AC2: os blocos de tokens foram encontrados (globals.css e paleta do Tailwind)', () => {
  for (const [nome, bloco] of Object.entries({ themeVars, rootVars, darkVars, twVars })) {
    assert.ok(Object.keys(bloco).length > 5, `bloco ${nome} vazio: o seletor mudou?`)
  }
})

function token(ref: string): string {
  const [kind, name] = ref.split(/:(.+)/)
  const source = { theme: themeVars, root: rootVars, dark: darkVars, tw: { ...twVars, ...themeVars } }[kind]
  if (!source) return ref
  const key = kind === 'theme' || kind === 'tw' ? `--color-${name}` : name
  const value = source[key]
  assert.ok(value, `token ausente: ${ref}`)
  return resolveCssVar(value, source)
}

const BG = {
  claroPagina: 'root:--bg-main',
  claroAlt: 'root:--bg-alt',
  claroCard: '#FFFFFF',
  claroSlate50: 'tw:slate-50',
  escuroPagina: 'dark:--bg-main',
  escuroFerramentas: '#0A1628',
  escuroCard: 'dark:--card-bg',
  escuroAlt: 'dark:--bg-alt',
  escuroLinhaAlt: '#132952',
  escuroAuth: '#0A0A0C',
} as const
type Fundo = keyof typeof BG
const CLAROS: Fundo[] = ['claroPagina', 'claroAlt', 'claroCard', 'claroSlate50']
const ESCUROS: Fundo[] = ['escuroPagina', 'escuroFerramentas', 'escuroCard', 'escuroAlt', 'escuroLinhaAlt', 'escuroAuth']

type Alvo = keyof typeof WCAG_MIN_CONTRAST
interface Par { uso: string; fg: string; bg: string; alvo: Alvo }

const color = (ref: string) => parseColor(token(ref))
const bgHex = (ref: string) => toHex(compositeOver(color(ref), parseColor('#FFFFFF')))
const tint = (ref: string, alpha: number, over: string) =>
  toHex(compositeOver({ ...color(ref), a: alpha }, color(over)))

function pares(): Par[] {
  const out: Par[] = []
  // 1. texto secundário: o utilitário text-muted lê --text-muted nos dois temas
  for (const b of CLAROS) out.push({ uso: `text-muted claro sobre ${b}`, fg: 'root:--text-muted', bg: BG[b], alvo: 'normal' })
  for (const b of ESCUROS) out.push({ uso: `text-muted escuro sobre ${b}`, fg: 'dark:--text-muted', bg: BG[b], alvo: 'normal' })
  // 2. dourado como texto no claro (gold-700) e na pastilha bg-gold-400/10 e /20
  for (const b of CLAROS) out.push({ uso: `text-gold-700 sobre ${b}`, fg: 'theme:gold-700', bg: BG[b], alvo: 'normal' })
  out.push({ uso: 'text-gold-700 sobre bg-gold-400/10 (página)', fg: 'theme:gold-700', bg: tint('theme:gold-400', 0.1, BG.claroPagina), alvo: 'normal' })
  out.push({ uso: 'text-gold-700 sobre bg-gold-400/20 (cartão)', fg: 'theme:gold-700', bg: tint('theme:gold-400', 0.2, BG.claroCard), alvo: 'normal' })
  for (const b of ESCUROS) out.push({ uso: `dark:text-gold-400 sobre ${b}`, fg: 'theme:gold-400', bg: BG[b], alvo: 'normal' })
  // 3. .text-gradient-brand: TODAS as paradas, título grande (3:1), nos dois temas
  const brandClaro = gradientStops(findRuleBody(css, '.text-gradient-brand') ?? '')
  const brandEscuro = gradientStops(findRuleBody(css, '.dark .text-gradient-brand') ?? '')
  assert.equal(brandClaro.length, 3, '.text-gradient-brand com 3 paradas')
  assert.ok(brandEscuro.length >= 2, '.dark .text-gradient-brand precisa existir (AC5)')
  assert.equal(findRuleBody(css, '.dark .text-gradient-clinical'), findRuleBody(css, '.dark .text-gradient-brand'))
  for (const s of brandClaro) for (const b of ['claroPagina', 'claroAlt'] as const) out.push({ uso: `gradiente claro ${s} sobre ${b}`, fg: s, bg: BG[b], alvo: 'grande' })
  for (const s of brandEscuro) for (const b of ['escuroPagina', 'escuroFerramentas', 'escuroCard'] as const) out.push({ uso: `gradiente escuro ${s} sobre ${b}`, fg: s, bg: BG[b], alvo: 'grande' })
  // 4. badges de estágio do IRISStagingModel (texto sobre pastilha clara; escuro sobre *-500/20)
  for (const c of ['emerald', 'amber', 'orange', 'red']) {
    out.push({ uso: `${c}-800 sobre ${c}-100`, fg: `tw:${c}-800`, bg: bgHex(`tw:${c}-100`), alvo: 'normal' })
    out.push({ uso: `${c}-700 sobre ${c}-100`, fg: `tw:${c}-700`, bg: bgHex(`tw:${c}-100`), alvo: 'normal' })
    const card = tint(`tw:${c}-950`, 0.4, BG.escuroFerramentas)
    out.push({ uso: `${c}-200 sobre ${c}-500/20 (cartão do resultado)`, fg: `tw:${c}-200`, bg: tint(`tw:${c}-500`, 0.2, card), alvo: 'normal' })
    out.push({ uso: `${c}-200 sobre ${c}-500/20 (#0F2244)`, fg: `tw:${c}-200`, bg: tint(`tw:${c}-500`, 0.2, BG.escuroCard), alvo: 'normal' })
  }
  // pastilhas de /ferramentas (T12) e "Login vet" no escuro
  for (const [fundo, texto] of [['emerald-400', 'emerald-800'], ['sky-400', 'sky-700'], ['amber-400', 'amber-800']]) {
    out.push({ uso: `${texto} sobre ${fundo}/10`, fg: `tw:${texto}`, bg: tint(`tw:${fundo}`, 0.1, BG.claroPagina), alvo: 'normal' })
  }
  out.push({ uso: 'dark:text-sky-300 sobre #203A5C', fg: 'tw:sky-300', bg: '#203A5C', alvo: 'normal' })
  // 5. cabeçalho das tabelas evolutivas: text-white/80 sobre brand-500 e brand-600 (T16)
  for (const b of ['theme:brand-500', 'theme:brand-600']) out.push({ uso: `white/80 sobre ${b}`, fg: 'rgba(255, 255, 255, 0.8)', bg: b, alvo: 'normal' })
  // FreeChartsView: chip com --text-heading sobre o cartão; rótulos Mín/Máx (T17, T18)
  out.push({ uso: 'chip --text-heading claro', fg: 'root:--text-heading', bg: BG.claroCard, alvo: 'normal' })
  out.push({ uso: 'chip --text-heading escuro', fg: 'dark:--text-heading', bg: BG.escuroCard, alvo: 'normal' })
  for (const t of ['amber-700', 'red-700']) out.push({ uso: `${t} sobre cartão claro`, fg: `tw:${t}`, bg: BG.claroCard, alvo: 'normal' })
  for (const t of ['amber-300', 'red-300']) out.push({ uso: `${t} sobre cartão escuro`, fg: `tw:${t}`, bg: BG.escuroCard, alvo: 'normal' })
  // 6. achados da renderização
  out.push({ uso: 'rodapé do Footer rgba(220,235,255,.72) sobre --bg-alt escuro', fg: 'rgba(220, 235, 255, 0.72)', bg: BG.escuroAlt, alvo: 'normal' })
  out.push({ uso: 'rodapé do Footer sobre #0F2244', fg: 'rgba(220, 235, 255, 0.72)', bg: BG.escuroCard, alvo: 'normal' })
  out.push({ uso: 'branco sobre teal-700', fg: '#FFFFFF', bg: 'tw:teal-700', alvo: 'normal' })
  out.push({ uso: 'teal-700 sobre página', fg: 'tw:teal-700', bg: BG.claroPagina, alvo: 'normal' })
  out.push({ uso: 'red-700 sobre red-50', fg: 'tw:red-700', bg: bgHex('tw:red-50'), alvo: 'normal' })
  for (const [bg, alpha] of [['#0C0E16', 0.7], ['#1A1C24', 0.7], ['#15161E', 0.7], ['#1A3A6B', 0.7]] as const) {
    out.push({ uso: `ProductDemo white/70 sobre ${bg}`, fg: `rgba(255, 255, 255, ${alpha})`, bg, alvo: 'normal' })
  }
  // 7. Field: erro, borda do controle e anel de foco
  for (const b of ['claroCard', 'claroPagina'] as const) {
    out.push({ uso: `erro red-700 sobre ${b}`, fg: 'tw:red-700', bg: BG[b], alvo: 'normal' })
    out.push({ uso: `borda red-600 sobre ${b}`, fg: 'tw:red-600', bg: BG[b], alvo: 'ui' })
    out.push({ uso: `borda slate-500 sobre ${b}`, fg: 'tw:slate-500', bg: BG[b], alvo: 'ui' })
    out.push({ uso: `--focus-ring claro sobre ${b}`, fg: 'root:--focus-ring', bg: BG[b], alvo: 'ui' })
  }
  for (const b of ['escuroCard', 'escuroFerramentas', 'escuroPagina'] as const) {
    out.push({ uso: `erro red-300 sobre ${b}`, fg: 'tw:red-300', bg: BG[b], alvo: 'normal' })
    out.push({ uso: `borda red-400 sobre ${b}`, fg: 'tw:red-400', bg: BG[b], alvo: 'ui' })
    out.push({ uso: `borda white/40 sobre ${b}`, fg: 'rgba(255, 255, 255, 0.4)', bg: BG[b], alvo: 'ui' })
    out.push({ uso: `--focus-ring escuro sobre ${b}`, fg: 'dark:--focus-ring', bg: BG[b], alvo: 'ui' })
  }
  // 8. tabela evolutiva /lab: fora da faixa
  out.push({ uso: 'red-700 sobre red-50/70', fg: 'tw:red-700', bg: tint('tw:red-50', 0.7, BG.claroCard), alvo: 'normal' })
  out.push({ uso: 'blue-600 sobre blue-50/70', fg: 'tw:blue-600', bg: tint('tw:blue-50', 0.7, BG.claroCard), alvo: 'normal' })
  out.push({ uso: 'anel ring-brand-400 sobre cartão claro', fg: 'theme:brand-400', bg: BG.claroCard, alvo: 'ui' })
  out.push({ uso: 'anel ring-brand-400 sobre cartão escuro', fg: 'theme:brand-400', bg: BG.escuroCard, alvo: 'ui' })
  // 9. citação do blog (prose quotes) usa --text-muted
  out.push({ uso: 'prose quotes claro', fg: resolveCssVar(customProperties(findRuleBody(css, '.prose-vet') ?? '')['--tw-prose-quotes'] ?? '', rootVars), bg: BG.claroPagina, alvo: 'normal' })
  // 10. IRIS (UX-001 do QA gate): botão "Classificar" e botões pressionados de Espécie/Linguagem.
  // Preenchimento contra o cartão (1.4.11) e texto contra o preenchimento (1.4.3), nos dois temas.
  for (const [fill, texto] of [['theme:brand-600', '#FFFFFF'], ['theme:brand-500', '#FFFFFF'], ['tw:slate-800', '#FFFFFF']] as const) {
    out.push({ uso: `IRIS botão ${fill} sobre cartão claro`, fg: fill, bg: BG.claroCard, alvo: 'ui' })
    out.push({ uso: `IRIS texto ${texto} sobre ${fill}`, fg: texto, bg: fill, alvo: 'normal' })
  }
  out.push({ uso: 'IRIS botão dark:bg-brand-300 sobre cartão escuro', fg: 'theme:brand-300', bg: BG.escuroCard, alvo: 'ui' })
  out.push({ uso: 'IRIS texto dark:text-brand-800 sobre brand-300', fg: 'theme:brand-800', bg: 'theme:brand-300', alvo: 'normal' })
  out.push({ uso: 'IRIS texto dark:text-brand-800 sobre brand-200 (hover)', fg: 'theme:brand-800', bg: 'theme:brand-200', alvo: 'normal' })
  return out
}

test('AC2-AC6: todo par da especificação passa no alvo WCAG 2.1 AA (1.4.3 e 1.4.11) com os tokens de globals.css', () => {
  const lista = pares()
  assert.ok(lista.length >= 90, `lista de pares encolheu: ${lista.length}`)
  const reprovados = lista
    .map((p) => ({ ...p, razao: contrastRatio(color(p.fg), color(p.bg)) }))
    .filter((p) => p.razao < WCAG_MIN_CONTRAST[p.alvo])
    .map((p) => `${p.uso}: ${round(p.razao)}:1 < ${WCAG_MIN_CONTRAST[p.alvo]}:1`)
  assert.deepEqual(reprovados, [])
})

test('AC3: --text-muted não é token morto: o utilitário text-muted lê o token que troca com o tema', () => {
  assert.equal(themeInline['--color-muted'], 'var(--text-muted)')
  assert.notEqual(rootVars['--text-muted'], darkVars['--text-muted'])
  assert.equal(customProperties(findRuleBody(css, '.prose-vet') ?? '')['--tw-prose-quotes'], 'var(--text-muted)')
})

test('AC3: superfície clara fixa (.surface-light) usa os mesmos tokens claros do :root', () => {
  const surface = customProperties(findRuleBody(css, '.surface-light') ?? '')
  assert.equal(surface['--text-muted'], rootVars['--text-muted'])
  assert.equal(surface['--focus-ring'], rootVars['--focus-ring'])
})

test('AC5: superfícies claras no tema escuro mantêm o gradiente azul (passa no claro), não o dourado', () => {
  const claro = gradientStops(findRuleBody(css, '.text-gradient-brand') ?? '')
  for (const selector of ['.dark .surface-light .text-gradient-brand', '.dark main.bg-science-50:not([class*="dark:bg-"]) .text-gradient-brand']) {
    assert.deepEqual(gradientStops(findRuleBody(css, selector) ?? ''), claro, selector)
  }
})

test('AC3/D1: a paleta slate-* do Tailwind não é sobrescrita no @theme do projeto', () => {
  for (const scope of [themeVars, themeInline]) {
    assert.deepEqual(Object.keys(scope).filter((name) => name.startsWith('--color-slate-')), [])
  }
})

test('AC4: dourado como texto no claro usa o tom existente da paleta (gold-700 = sand-700)', () => {
  assert.ok(themeVars['--color-gold-700'], '--color-gold-700 precisa existir no @theme')
  assert.equal(themeVars['--color-gold-700']?.toUpperCase(), themeVars['--color-sand-700']?.toUpperCase())
})

// ── AC5/AC2 (Onda 4): .text-gradient-sky, todas as paradas, nos dois temas ──
// Uso único: "especializada" no <h1> do hero da home (48 a 72 px, negrito: alvo 3:1).
// O fundo do hero é estilo inline (sem variante .dark): é o mesmo nos dois temas.
// Pior ponto (especificação, seção 1.7): cada parada do fundo do hero com o pico da
// aurora (.aurora-light::before) por cima.

const homePage = readFileSync(resolve(webRoot, 'src/app/page.tsx'), 'utf8')

function heroBackgrounds(): string[] {
  const hero = homePage.match(/<section\b[^>]*?style=\{\{\s*background:\s*'(linear-gradient\([^']*\))',?\s*\}\}\s*aria-labelledby="hero-heading"/)
  assert.ok(hero, 'fundo do hero (style inline com aria-labelledby="hero-heading") não encontrado')
  const stops = gradientStops(`background: ${hero[1]};`)
  assert.ok(stops.length >= 2, 'fundo do hero com paradas hex')
  const aurora = (findRuleBody(css, '.aurora-light::before') ?? '').match(/rgba\([^)]*\)/)?.[0]
  assert.ok(aurora, '.aurora-light::before sem cor de pico')
  const peak = parseColor(aurora)
  return [...stops, ...stops.map((stop) => toHex(compositeOver(peak, parseColor(stop))))]
}

test('AC5/AC2: .text-gradient-sky passa 3:1 em todas as paradas sobre o fundo do hero (com a aurora), claro e escuro', () => {
  assert.match(homePage, /className="text-gradient-sky"/, 'uso do .text-gradient-sky no hero mudou: rever o fundo medido')
  const sky = gradientStops(findRuleBody(css, '.text-gradient-sky') ?? '')
  assert.equal(sky.length, 3, '.text-gradient-sky com 3 paradas')
  // Mesmo par nos dois temas: nenhuma variante escura do gradiente nem do fundo do hero.
  assert.equal(findRuleBody(css, '.dark .text-gradient-sky'), null)
  const fundos = heroBackgrounds()
  assert.ok(fundos.length >= 6)
  const reprovados: string[] = []
  for (const tema of ['claro', 'escuro'] as const) {
    for (const stop of sky) {
      for (const fundo of fundos) {
        const razao = contrastRatio(parseColor(stop), parseColor(fundo))
        if (razao < WCAG_MIN_CONTRAST.grande) reprovados.push(`${tema}: ${stop} sobre ${fundo}: ${round(razao)}:1`)
      }
    }
  }
  assert.deepEqual(reprovados, [])
})

function round(value: number) {
  return Math.round(value * 100) / 100
}
