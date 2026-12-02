#!/usr/bin/env node
// Sonda de contraste RENDERIZADO (ITER-005, Onda 0). Complementa
// scripts/a11y-contrast.mjs medindo a cor computada de texto e do fundo
// efetivo (camadas com alfa compostas, opacidade dos ancestrais aplicada ao
// texto) nas páginas públicas do AC26, nos temas claro e escuro.
//
// Pré-requisito: app servida (ex.: `npx next start -p 3100` depois de
// `npm run build` com os placeholders públicos do CI).
// Uso (de web/):
//   node scripts/a11y-contrast-probe.mjs [baseUrl] [saida.json]
//   PW_CHROMIUM=/caminho/do/chrome node scripts/a11y-contrast-probe.mjs
//
// Conversão de cor: o próprio navegador (canvas 2D) converte qualquer cor
// computada (oklch, color-mix, rgba) para sRGB de 8 bits. Limites: fundo com
// background-image (gradiente ou imagem) entre o texto e a primeira camada
// opaca é marcado `fundoIncerto`; texto com preenchimento transparente
// (background-clip: text) é medido parada a parada do gradiente.
// Não imprime conteúdo digitado: só páginas públicas, dados sintéticos.
import { writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright')

const baseUrl = process.argv[2] ?? 'http://localhost:3100'
const outFile = process.argv[3]

const PAGES = [
  { path: '/' },
  { path: '/ferramentas' },
  { path: '/ferramentas/estadiamento-iris' },
  {
    path: '/ferramentas/estadiamento-iris',
    state: 'resultado estágio 3 (gato)',
    async act(page) {
      await page.getByRole('button', { name: /Gato/ }).click()
      const inputs = page.locator('input[type=number]')
      await inputs.nth(0).fill('3.2')
      await inputs.nth(1).fill('30')
      await inputs.nth(2).fill('0.7')
      await inputs.nth(3).fill('165')
    },
  },
  { path: '/ferramentas/calculadora-tfg' },
  {
    path: '/ferramentas/calculadora-tfg',
    state: 'resultado estágio 3 com gate (gato)',
    async act(page) {
      await page.selectOption('#species', 'gato')
      await page.fill('#creatinina', '3.2')
      await page.fill('#sdma', '30')
      await page.fill('#upc', '0.7')
      await page.fill('#pressao', '165')
      await page.getByRole('button', { name: /Classificar/ }).click()
      await page.waitForTimeout(1200)
    },
  },
  { path: '/ferramentas/controle-de-peso' },
  {
    path: '/ferramentas/controle-de-peso',
    state: 'formulário com erro de campo',
    async act(page) {
      await page.getByRole('button', { name: /Registrar Peso/ }).first().click()
      await page.getByRole('button', { name: /Salvar Registro/ }).click()
      await page.waitForTimeout(300)
    },
  },
  { path: '/ferramentas/injuria-renal-aguda' },
  { path: '/ferramentas/planilha-laboratorial' },
  { path: '/ferramentas/dieta-renal' },
  { path: '/ferramentas/fluidoterapia' },
  { path: '/ferramentas/reposicao-eletrolitica' },
  { path: '/blog' },
  { path: '/blog/estadiamento-iris-doenca-renal-cronica' },
  { path: '/legal/privacidade' },
  { path: '/auth/login' },
  { path: '/auth/cadastro' },
  { path: '/auth/recuperar-senha' },
]

const WATCH = /(?:^|\s)((?:dark:)?text-(?:slate-[34]00|gold-[46]00(?:\/\d+)?|science-[345]00|white\/[0-9]+)|text-gradient-[a-z]+)(?=\s|$)/g

function inPage(watchSource) {
  const watch = new RegExp(watchSource, 'g')
  const cv = document.createElement('canvas')
  cv.width = 1
  cv.height = 1
  const cx = cv.getContext('2d', { willReadFrequently: true })
  const toRgba = (css) => {
    cx.clearRect(0, 0, 1, 1)
    cx.fillStyle = 'rgba(0,0,0,0)'
    cx.fillStyle = css
    cx.fillRect(0, 0, 1, 1)
    const d = cx.getImageData(0, 0, 1, 1).data
    return [d[0], d[1], d[2], d[3] / 255]
  }
  const over = (t, b) => [0, 1, 2].map((i) => Math.round(t[i] * t[3] + b[i] * (1 - t[3]))).concat(1)
  const lum = (c) => {
    const f = (v) => {
      const s = v / 255
      return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
    }
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2])
  }
  const ratio = (a, b) => {
    const x = lum(a)
    const y = lum(b)
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
  }
  const hex = (c) => '#' + c.slice(0, 3).map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase()

  // Fundo efetivo: sobe até a primeira camada opaca (cor opaca, ou gradiente com
  // todas as paradas opacas) e compõe de baixo para cima. Gradiente vira um
  // conjunto de candidatos (um por parada); a razão usada é a PIOR entre eles.
  const STOP = /(?:rgba?|oklch|oklab|lab|lch|color|hsla?)\([^()]*(?:\([^()]*\)[^()]*)*\)|#[0-9a-fA-F]{3,8}\b/g
  function background(el) {
    const chain = []
    let uncertain = null
    for (let node = el; node && node.nodeType === 1; node = node.parentElement) {
      const cs = getComputedStyle(node)
      const color = toRgba(cs.backgroundColor)
      let stops = null
      const img = cs.backgroundImage
      if (img && img !== 'none' && !(node === el && cs.webkitBackgroundClip === 'text')) {
        if (/url\(/.test(img)) uncertain = 'imagem'
        if (/gradient\(/.test(img)) stops = (img.match(STOP) || []).map(toRgba)
      }
      chain.push({ color, stops })
      const opaque = color[3] >= 0.999 || (stops && stops.length > 0 && stops.every((s) => s[3] >= 0.999))
      if (opaque) break
    }
    let candidates = [[255, 255, 255, 1]]
    for (let i = chain.length - 1; i >= 0; i--) {
      const { color, stops } = chain[i]
      if (color[3] > 0) candidates = candidates.map((c) => over(color, c))
      if (stops && stops.length) {
        const next = []
        for (const s of stops) for (const c of candidates) next.push(over(s, c))
        const seenKeys = new Set()
        candidates = next.filter((c) => {
          const k = c.join(',')
          if (seenKeys.has(k)) return false
          seenKeys.add(k)
          return true
        }).slice(0, 24)
        uncertain = uncertain ?? 'gradiente (pior parada)'
      }
    }
    return { candidates, uncertain }
  }

  const out = []
  const all = document.querySelectorAll('body *')
  for (const el of all) {
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 0)
    if (!own) continue
    const rect = el.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) continue
    const cs = getComputedStyle(el)
    if (cs.visibility !== 'visible' || cs.display === 'none') continue
    if (el.closest('.sr-only, [hidden], script, style, noscript')) continue
    let opacity = 1
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) opacity *= parseFloat(getComputedStyle(n).opacity)
    if (opacity === 0) continue
    const size = parseFloat(cs.fontSize)
    const weight = parseInt(cs.fontWeight, 10)
    const large = size >= 24 || (size >= 18.66 && weight >= 700)
    const target = large ? 3 : 4.5
    const { candidates, uncertain } = background(el)
    const cls = typeof el.className === 'string' ? el.className : ''
    const tokens = [...cls.matchAll(watch)].map((m) => m[1])
    const ariaHidden = Boolean(el.closest('[aria-hidden="true"]'))
    const fill = toRgba(cs.webkitTextFillColor)
    if (fill[3] === 0 && cs.webkitBackgroundClip === 'text') {
      const stops = (cs.backgroundImage.match(/(?:rgba?|oklch|oklab|color)\([^)]*\)|#[0-9a-fA-F]{3,8}/g) || []).map(toRgba)
      const parentBgs = background(el.parentElement).candidates
      for (const s of stops) {
        let worst = null
        for (const pb of parentBgs) {
          const r = ratio(over(s, pb), pb)
          if (!worst || r < worst.r) worst = { r, pb }
        }
        out.push({ kind: 'gradiente', tokens, fg: hex(s), bg: hex(worst.pb), ratio: +worst.r.toFixed(2), target: large ? 3 : 4.5, large, ariaHidden, cls: cls.slice(0, 240), text: el.textContent.trim().slice(0, 24) })
      }
      continue
    }
    const color = toRgba(cs.color)
    color[3] *= opacity
    let worst = null
    for (const bg of candidates) {
      const fg = over(color, bg)
      const r = ratio(fg, bg)
      if (!worst || r < worst.r) worst = { r, fg, bg }
    }
    out.push({ kind: 'texto', tokens, fg: hex(worst.fg), bg: hex(worst.bg), uncertain, ratio: +worst.r.toFixed(2), target, large, ariaHidden, cls: cls.slice(0, 240), text: el.textContent.trim().slice(0, 24) })
  }
  return { isDark: document.documentElement.classList.contains('dark'), out }
}

const executablePath = process.env.PW_CHROMIUM || undefined
const browser = await chromium.launch({ executablePath })
const results = []
for (const theme of ['light', 'dark']) {
  const context = await browser.newContext({ colorScheme: theme, reducedMotion: 'reduce', viewport: { width: 1280, height: 900 } })
  const page = await context.newPage()
  for (const p of PAGES) {
    const label = p.state ? `${p.path} [${p.state}]` : p.path
    try {
      await page.goto(baseUrl + p.path, { waitUntil: 'networkidle', timeout: 30000 })
      await page.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += 600) {
          window.scrollTo(0, y)
          await new Promise((r) => requestAnimationFrame(() => r()))
        }
        window.scrollTo(0, 0)
      })
      if (p.act) await p.act(page)
      await page.waitForTimeout(400)
      const { isDark, out } = await page.evaluate(inPage, WATCH.source)
      results.push({ page: label, theme, isDark, items: out })
    } catch (error) {
      results.push({ page: label, theme, error: String(error).slice(0, 200) })
    }
  }
  await context.close()
}
await browser.close()

if (outFile) writeFileSync(outFile, JSON.stringify(results, null, 2))

// Resumo: por página e tema, total de nós de texto e reprovados; depois os reprovados agregados.
console.log('| Página [estado] | Tema | .dark aplicado | Nós de texto | Reprovados | Reprovados com fundo incerto |')
console.log('|---|---|---|---:|---:|---:|')
for (const r of results) {
  if (r.error) {
    console.log(`| ${r.page} | ${r.theme} | — | erro: ${r.error} | | |`)
    continue
  }
  const fails = r.items.filter((i) => i.ratio < i.target)
  console.log(`| ${r.page} | ${r.theme} | ${r.isDark} | ${r.items.length} | ${fails.length} | ${fails.filter((i) => i.uncertain).length} |`)
}
const agg = new Map()
for (const r of results) {
  if (r.error) continue
  for (const i of r.items) {
    if (i.ratio >= i.target) continue
    const key = [r.theme, i.kind, i.tokens.join(' ') || '(sem classe vigiada)', i.fg, i.bg, i.target].join('|')
    const cur = agg.get(key) ?? { theme: r.theme, kind: i.kind, tokens: i.tokens.join(' ') || '(sem classe vigiada)', fg: i.fg, bg: i.bg, target: i.target, min: Infinity, n: 0, pages: new Set(), uncertain: false, ariaHidden: false }
    cur.min = Math.min(cur.min, i.ratio)
    cur.n++
    cur.pages.add(r.page)
    cur.uncertain ||= Boolean(i.uncertain)
    cur.ariaHidden ||= i.ariaHidden
    agg.set(key, cur)
  }
}
console.log('\n| Tema | Tipo | Classes vigiadas | Texto | Fundo | Alvo | Pior razão | Ocorrências | Páginas | Observação |')
console.log('|---|---|---|---|---|---:|---:|---:|---|---|')
for (const a of [...agg.values()].sort((x, y) => x.theme.localeCompare(y.theme) || y.n - x.n)) {
  const obs = [a.uncertain ? 'fundo incerto' : '', a.ariaHidden ? 'aria-hidden' : ''].filter(Boolean).join(', ')
  console.log(`| ${a.theme} | ${a.kind} | ${a.tokens} | ${a.fg} | ${a.bg} | ${a.target}:1 | ${a.min.toFixed(2)}:1 | ${a.n} | ${[...a.pages].join(', ')} | ${obs} |`)
}
// Dourado: todas as ocorrências de text-gold-400 sem prefixo, com fundo e resultado
console.log('\n| Tema | Página | Classe | Texto | Fundo | Razão | Alvo | Resultado |')
console.log('|---|---|---|---|---|---:|---:|---|')
const seen = new Set()
for (const r of results) {
  if (r.error) continue
  for (const i of r.items) {
    if (!i.tokens.some((t) => /^text-gold-400/.test(t))) continue
    const key = `${r.theme}|${r.page.split(' ')[0]}|${i.tokens.join(' ')}|${i.fg}|${i.bg}`
    if (seen.has(key)) continue
    seen.add(key)
    console.log(`| ${r.theme} | ${r.page.split(' ')[0]} | ${i.tokens.join(' ')} | ${i.fg} | ${i.bg} | ${i.ratio.toFixed(2)}:1 | ${i.target}:1 | ${i.ratio >= i.target ? 'passa' : '**reprova**'}${i.ariaHidden ? ' (aria-hidden)' : ''} |`)
  }
}
