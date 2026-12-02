#!/usr/bin/env node
// Medição de contraste WCAG 2.1 (critérios 1.4.3 e 1.4.11) dos pares de cor da
// especificação UX da ITER-005 (docs/ux/ITER-005-especificacao-acessibilidade-e-ux.md).
//
// Uso (de web/):
//   node scripts/a11y-contrast.mjs            # tabela markdown, antes e depois
//   node scripts/a11y-contrast.mjs --json     # mesma medição em JSON
//
// Lê os valores ATUAIS direto de src/app/globals.css (tokens do @theme, :root e
// .dark) e da paleta do Tailwind instalada (node_modules/tailwindcss/theme.css,
// valores oklch convertidos para sRGB de 8 bits como o navegador pinta). Os
// valores PROPOSTOS são os da especificação (bloco PROPOSTA abaixo). Cores com
// alfa são compostas sobre o fundo indicado antes de medir.
//
// Fórmula (WCAG 2.x): canal linear c<=0.04045 ? c/12.92 : ((c+0.055)/1.055)^2.4
// (o limiar 0.03928 do texto original dá o mesmo resultado em 8 bits);
// L = 0.2126 R + 0.7152 G + 0.0722 B; razão = (Lmax + 0.05) / (Lmin + 0.05).
//
// Saída != 0 se algum par "depois" ficar abaixo do alvo. Não é teste de CI:
// o teste do AC2 (função pura em src/lib + tests/unit) é entregável do @dev.
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const webRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const css = readFileSync(resolve(webRoot, 'src/app/globals.css'), 'utf8')
const twTheme = readFileSync(resolve(webRoot, 'node_modules/tailwindcss/theme.css'), 'utf8')

// ── Cor ─────────────────────────────────────────────────────────────────────
function parseHex(hex) {
  const h = hex.replace('#', '')
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h
  return { r: parseInt(full.slice(0, 2), 16), g: parseInt(full.slice(2, 4), 16), b: parseInt(full.slice(4, 6), 16), a: 1 }
}

function oklchToRgb(l, c, hDeg) {
  const h = (hDeg * Math.PI) / 180
  const A = c * Math.cos(h)
  const B = c * Math.sin(h)
  const l_ = l + 0.3963377774 * A + 0.2158037573 * B
  const m_ = l - 0.1055613458 * A - 0.0638541728 * B
  const s_ = l - 0.0894841775 * A - 1.291485548 * B
  const L3 = l_ ** 3
  const M3 = m_ ** 3
  const S3 = s_ ** 3
  const lin = [
    4.0767416621 * L3 - 3.3077115913 * M3 + 0.2309699292 * S3,
    -1.2684380046 * L3 + 2.6097574011 * M3 - 0.3413193965 * S3,
    -0.0041960863 * L3 - 0.7034186147 * M3 + 1.707614701 * S3,
  ]
  const gamma = (x) => {
    const v = Math.min(1, Math.max(0, x))
    return v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055
  }
  const [r, g, b] = lin.map((x) => Math.round(gamma(x) * 255))
  return { r, g, b, a: 1 }
}

function parseColor(value) {
  const v = value.trim()
  if (v.startsWith('#')) return parseHex(v)
  let m = v.match(/^rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/)
  if (m) {
    const a = m[4] === undefined ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4])
    return { r: +m[1], g: +m[2], b: +m[3], a }
  }
  m = v.match(/^oklch\(\s*([\d.]+)%\s+([\d.]+)\s+([\d.]+)\s*\)$/)
  if (m) return oklchToRgb(parseFloat(m[1]) / 100, parseFloat(m[2]), parseFloat(m[3]))
  throw new Error(`Cor não reconhecida: ${value}`)
}

function withAlpha(color, alpha) {
  return { ...color, a: color.a * alpha }
}

function over(top, bottom) {
  const a = top.a
  return {
    r: Math.round(top.r * a + bottom.r * (1 - a)),
    g: Math.round(top.g * a + bottom.g * (1 - a)),
    b: Math.round(top.b * a + bottom.b * (1 - a)),
    a: 1,
  }
}

function luminance({ r, g, b }) {
  const lin = (c) => {
    const s = c / 255
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

function ratio(fg, bg) {
  const a = luminance(fg)
  const b = luminance(bg)
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}

const toHex = ({ r, g, b }) => `#${[r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('').toUpperCase()}`

// ── Tokens lidos do CSS ─────────────────────────────────────────────────────
function block(source, selectorRegex) {
  const m = source.match(selectorRegex)
  if (!m) throw new Error(`Bloco não encontrado: ${selectorRegex}`)
  return m[1]
}
function vars(text) {
  const out = {}
  for (const m of text.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out[m[1]] = m[2].trim()
  return out
}
const themeVars = vars(block(css, /@theme\s*\{([\s\S]*?)\n\}/))
const rootVars = vars(block(css, /:root\s*\{([\s\S]*?)\}/))
const darkVars = vars(block(css, /\.dark\s*\{\s*(--bg-main[\s\S]*?)\}/))
const twVars = vars(twTheme)
const gradientBrand = css.match(/\.text-gradient-brand\s*\{\s*background:\s*linear-gradient\(([^)]*)\)/)
if (!gradientBrand) throw new Error('.text-gradient-brand não encontrado')
const gradientGold = css.match(/\.text-gradient-gold,\s*\.dark \.dark\\:text-gradient-gold\s*\{\s*background:\s*linear-gradient\(([^)]*)\)/)
if (!gradientGold) throw new Error('.text-gradient-gold não encontrado')
const stops = (g) => [...g.matchAll(/#[0-9A-Fa-f]{6}/g)].map((m) => m[0].toUpperCase())

/** Resolve referência: `#hex`, `rgba(...)`, `theme:gold-400`, `root:--text-muted`, `dark:--text-muted`, `tw:slate-400`. */
function resolveRef(ref) {
  const [kind, name] = ref.includes(':') && !/^(rgba?|oklch)\(/.test(ref) ? ref.split(/:(.+)/) : [null, ref]
  if (kind === 'theme') return parseColor(themeVars[`--color-${name}`])
  if (kind === 'root') return parseColor(rootVars[name])
  if (kind === 'dark') return parseColor(darkVars[name])
  // Paleta do Tailwind com as sobrescritas do @theme do projeto (ex.: sky-*), como o build gera
  if (kind === 'tw') return parseColor(themeVars[`--color-${name}`] ?? twVars[`--color-${name}`])
  return parseColor(ref)
}

// ── Fundos de página reais (conferidos por leitura e por renderização) ───────
const BG = {
  claroPagina: 'root:--bg-main', // #F5F8FF: html/body e bg-science-50 das ferramentas
  claroAlt: 'root:--bg-alt', // #EBF1FC
  claroCard: '#FFFFFF',
  claroSlate50: 'tw:slate-50',
  escuroPagina: 'dark:--bg-main', // #0C1E3D (html/body, planilha)
  escuroFerramentas: '#0A1628', // dark:bg-[#0A1628] em calculadora-tfg, estadiamento-iris, controle-de-peso
  escuroCard: 'dark:--card-bg', // #0F2244
  escuroAlt: 'dark:--bg-alt', // #091530
  escuroLinhaAlt: '#132952', // célula fixa das linhas pares da tabela do /lab
  escuroAuth: '#0A0A0C', // dark:bg-[#0A0A0C] em /auth/*
}

// ── PROPOSTA (especificação, seção 1) ───────────────────────────────────────
const PROPOSTA = {
  mutedClaro: '#4A6A9C', // novo valor de --text-muted no :root (era #7A9BC8)
  mutedEscuro: 'dark:--text-muted', // #6F98D1 mantido
  ouroTextoClaro: 'theme:sand-700', // #6B5318, já existe na paleta; alias gold-700
  gradienteEscuro: stops(gradientGold[1]), // .dark .text-gradient-brand passa a usar as paradas douradas já existentes
}

// alvo: 'normal' 4.5, 'grande' 3 (>= 24 px ou >= 18,66 px negrito), 'ui' 3 (1.4.11)
const ALVO = { normal: 4.5, grande: 3, ui: 3 }

const pares = []
function par(grupo, uso, fgRef, bgRef, alvo, momento, alpha = 1) {
  const bg = resolveRef(BG[bgRef] ?? bgRef)
  const fgRaw = resolveRef(fgRef)
  const fg = over(withAlpha(fgRaw, alpha), bg)
  const r = ratio(fg, bg)
  pares.push({ grupo, uso, momento, fg: toHex(fg) + (alpha < 1 ? ` (${toHex(fgRaw)} a ${Math.round(alpha * 100)}%)` : ''), bg: `${toHex(bg)} (${bgRef})`, alvo, minimo: ALVO[alvo], razao: Math.round(r * 100) / 100, passa: r >= ALVO[alvo] })
}

const claros = ['claroPagina', 'claroAlt', 'claroCard', 'claroSlate50']
const escuros = ['escuroPagina', 'escuroFerramentas', 'escuroCard', 'escuroAlt', 'escuroLinhaAlt', 'escuroAuth']

// 1. Texto secundário
for (const b of claros) par('1. texto secundário', '--text-muted claro / text-slate-400', 'root:--text-muted', b, 'normal', 'antes')
for (const b of claros) par('1. texto secundário', 'text-slate-400 (Tailwind 4.3)', 'tw:slate-400', b, 'normal', 'antes')
for (const b of claros) par('1. texto secundário', 'novo text-muted claro', PROPOSTA.mutedClaro, b, 'normal', 'depois')
for (const b of escuros) par('1. texto secundário', 'dark:text-science-400 (#7A9BC8)', 'theme:science-400', b, 'normal', 'antes')
for (const b of escuros) par('1. texto secundário', 'dark:text-science-500 (/auth)', 'theme:science-500', b, 'normal', 'antes')
for (const b of escuros) par('1. texto secundário', 'dark:text-white/40 (/blog)', '#FFFFFF', b, 'normal', 'antes', 0.4)
for (const b of escuros) par('1. texto secundário', 'novo text-muted escuro (= --text-muted escuro)', PROPOSTA.mutedEscuro, b, 'normal', 'depois')

// 2. Dourado como texto no tema claro
for (const b of claros) par('2. dourado claro', 'text-gold-400', 'theme:gold-400', b, 'normal', 'antes')
for (const b of claros) par('2. dourado claro', 'text-gold-600', 'theme:gold-600', b, 'normal', 'antes')
for (const b of claros) par('2. dourado claro', 'novo text-gold-700 (= sand-700)', PROPOSTA.ouroTextoClaro, b, 'normal', 'depois')
// pastilha dourada: texto sobre bg-gold-400/10 (ou /20) composto sobre o fundo claro
for (const [b, alpha] of [['claroPagina', 0.1], ['claroCard', 0.2]]) {
  const tint = over(withAlpha(resolveRef('theme:gold-400'), alpha), resolveRef(BG[b]))
  par('2. dourado claro', `pastilha: texto sobre bg-gold-400/${alpha * 100} em ${b}`, 'theme:gold-400', toHex(tint), 'normal', 'antes')
  par('2. dourado claro', `pastilha: novo text-gold-700 sobre bg-gold-400/${alpha * 100} em ${b}`, PROPOSTA.ouroTextoClaro, toHex(tint), 'normal', 'depois')
}
for (const b of escuros) par('2. dourado escuro (controle)', 'dark:text-gold-400', 'theme:gold-400', b, 'normal', 'antes')

// 3. Gradiente da marca (título grande: alvo 3:1 em cada parada)
const brandStops = stops(gradientBrand[1])
for (const s of brandStops) for (const b of ['claroPagina', 'claroAlt']) par('3. .text-gradient-brand', `parada ${s} (tema claro)`, s, b, 'grande', 'antes')
for (const s of brandStops) for (const b of ['escuroPagina', 'escuroFerramentas']) par('3. .text-gradient-brand', `parada ${s} (tema escuro)`, s, b, 'grande', 'antes')
for (const s of brandStops) for (const b of ['claroPagina', 'claroAlt']) par('3. .text-gradient-brand', `parada ${s} (tema claro, mantida)`, s, b, 'grande', 'depois')
for (const s of PROPOSTA.gradienteEscuro) for (const b of ['escuroPagina', 'escuroFerramentas', 'escuroCard']) par('3. .text-gradient-brand', `escuro: parada dourada ${s}`, s, b, 'grande', 'depois')

// 4. Badges e pastilhas (valores de src; fundos com alfa compostos sobre o cartão real)
const tw = (n) => `tw:${n}`
for (const c of ['emerald', 'amber', 'orange', 'red']) {
  par('4. badges IRIS', `${c}: text-${c}-800 sobre bg-${c}-100 (claro)`, tw(`${c}-800`), toHex(resolveRef(tw(`${c}-100`))), 'normal', 'antes')
  par('4. badges IRIS', `${c}: text-${c}-700 sobre bg-${c}-100 (claro, subestágio)`, tw(`${c}-700`), toHex(resolveRef(tw(`${c}-100`))), 'normal', 'antes')
  // escuro: bg-<c>-500/20 sobre bg-<c>-950/40 sobre #0A1628 (cartão do resultado na página)
  const card = over(withAlpha(resolveRef(tw(`${c}-950`)), 0.4), resolveRef(BG.escuroFerramentas))
  const pill = over(withAlpha(resolveRef(tw(`${c}-500`)), 0.2), card)
  par('4. badges IRIS', `${c}: dark:text-${c}-200 sobre bg-${c}-500/20 (cartão)`, tw(`${c}-200`), toHex(pill), 'normal', 'antes')
  // cartões de progressão (sem resultado): bg-white / dark:bg-[#0F2244]
  const pill2 = over(withAlpha(resolveRef(tw(`${c}-500`)), 0.2), resolveRef(BG.escuroCard))
  par('4. badges IRIS', `${c}: dark:text-${c}-200 sobre bg-${c}-500/20 (cartão #0F2244)`, tw(`${c}-200`), toHex(pill2), 'normal', 'antes')
}
// TFGCalculator (sai com a unificação, AC21): número branco sobre bg-<c>-500
for (const c of ['emerald', 'amber', 'orange', 'red']) par('4. badges TFG (removido no AC21)', `texto branco sobre bg-${c}-500 (text-lg negrito = grande)`, '#FFFFFF', toHex(resolveRef(tw(`${c}-500`))), 'grande', 'antes')

// 5. Outros pares nas páginas do AC26/AC27 achados na leitura
const headerBrand500 = resolveRef('theme:brand-500')
const headerBrand600 = resolveRef('theme:brand-600')
for (const [nome, bg] of [['brand-500', headerBrand500], ['brand-600', headerBrand600]]) {
  par('5. cabeçalho das tabelas evolutivas', `text-white/40 (laboratório) sobre ${nome}`, '#FFFFFF', toHex(bg), 'normal', 'antes', 0.4)
  par('5. cabeçalho das tabelas evolutivas', `text-white/60 (Unidade, Ref., Tend.) sobre ${nome}`, '#FFFFFF', toHex(bg), 'normal', 'antes', 0.6)
  par('5. cabeçalho das tabelas evolutivas', `proposta text-white/80 sobre ${nome}`, '#FFFFFF', toHex(bg), 'normal', 'depois', 0.8)
}
const darkPalette = ['#7DC4F9', '#5eead4', '#D8C8A4', '#fca5a5', '#c4b5fd', '#f9a8d4', '#2dd4bf', '#fdba74']
const lightPalette = ['#1A2E5A', '#0d9488', '#8E7020', '#dc2626', '#7c3aed', '#db2777', '#0f766e', '#ea580c']
// Chip selecionado hoje: texto branco sobre a cor do parâmetro. Proposta: chip com fundo do cartão, texto
// --text-heading do tema, borda e amostra na cor do parâmetro (a amostra é objeto gráfico, medido abaixo como
// "linha") e estado por aria-pressed + ícone de seleção, não só por cor.
for (const p of lightPalette) par('5. FreeChartsView', `claro: chip, texto branco sobre ${p}`, '#FFFFFF', p, 'normal', 'antes')
for (const p of darkPalette) par('5. FreeChartsView', `escuro: chip, texto branco sobre ${p}`, '#FFFFFF', p, 'normal', 'antes')
par('5. FreeChartsView', 'claro: chip proposto, --text-heading sobre cartão branco', 'root:--text-heading', 'claroCard', 'normal', 'depois')
par('5. FreeChartsView', 'escuro: chip proposto, --text-heading sobre cartão #0F2244', 'dark:--text-heading', 'escuroCard', 'normal', 'depois')
// Linha do gráfico contra o fundo do cartão (objeto gráfico, 1.4.11). Sem "depois": a alternativa em
// dados (D14) torna a linha não essencial; registrado para o @dev não piorar.
for (const p of lightPalette) par('5. FreeChartsView', `claro: linha ${p} sobre cartão branco`, p, 'claroCard', 'ui', 'antes')
for (const p of darkPalette) par('5. FreeChartsView', `escuro: linha ${p} sobre cartão #0F2244`, p, 'escuroCard', 'ui', 'antes')
// Rótulos "Mín"/"Máx" das linhas de referência (texto de 10 px)
par('5. FreeChartsView', 'rótulo "Mín" #f59e0b sobre cartão branco', '#f59e0b', 'claroCard', 'normal', 'antes')
par('5. FreeChartsView', 'rótulo "Máx" #ef4444 sobre cartão branco', '#ef4444', 'claroCard', 'normal', 'antes')
par('5. FreeChartsView', 'rótulo "Mín" #f59e0b sobre cartão #0F2244', '#f59e0b', 'escuroCard', 'normal', 'antes')
par('5. FreeChartsView', 'rótulo "Máx" #ef4444 sobre cartão #0F2244', '#ef4444', 'escuroCard', 'normal', 'antes')
par('5. FreeChartsView', 'proposta "Mín" amber-700 sobre cartão branco', 'tw:amber-700', 'claroCard', 'normal', 'depois')
par('5. FreeChartsView', 'proposta "Máx" red-700 sobre cartão branco', 'tw:red-700', 'claroCard', 'normal', 'depois')
par('5. FreeChartsView', 'proposta "Mín" amber-300 sobre cartão #0F2244', 'tw:amber-300', 'escuroCard', 'normal', 'depois')
par('5. FreeChartsView', 'proposta "Máx" red-300 sobre cartão #0F2244', 'tw:red-300', 'escuroCard', 'normal', 'depois')
// Toast (área logada): fundos quase opacos; medido sobre o fundo de página claro. Passa hoje: sem mudança de cor.
const toastBgs = { error: 'rgba(20, 8, 8, 0.97)', success: 'rgba(4, 16, 10, 0.97)', warning: 'rgba(18, 14, 4, 0.97)', info: 'rgba(4, 10, 20, 0.97)' }
for (const [tipo, bgc] of Object.entries(toastBgs)) {
  const bg = toHex(over(parseColor(bgc), resolveRef(BG.claroPagina)))
  par('5. toast (sem mudança)', `${tipo}: mensagem rgba(255,255,255,.55)`, '#FFFFFF', bg, 'normal', 'antes', 0.55)
  par('5. toast (sem mudança)', `${tipo}: ícone do botão fechar rgba(255,255,255,.4) (1.4.11)`, '#FFFFFF', bg, 'ui', 'antes', 0.4)
}

// 6. Achados da sonda renderizada (scripts/a11y-contrast-probe.mjs) fora das classes do Contexto
for (const b of ['claroPagina', 'claroAlt']) par('6. achados da renderização', `text-slate-500 (intro das páginas, ${b})`, 'tw:slate-500', b, 'normal', 'antes')
for (const b of ['claroPagina', 'claroAlt']) par('6. achados da renderização', `proposta text-muted (${b})`, PROPOSTA.mutedClaro, b, 'normal', 'depois')
par('6. achados da renderização', 'rodapé do Footer rgba(200,230,215,.28) sobre #091530', 'rgba(200, 230, 215, 0.28)', 'escuroAlt', 'normal', 'antes')
par('6. achados da renderização', 'proposta: mesma cor dos links do Footer rgba(220,235,255,.72)', 'rgba(220, 235, 255, 0.72)', 'escuroAlt', 'normal', 'depois')
par('6. achados da renderização', 'proposta: mesma cor dos links do Footer rgba(220,235,255,.72) sobre #0F2244', 'rgba(220, 235, 255, 0.72)', 'escuroCard', 'normal', 'depois')
par('6. achados da renderização', 'botão branco sobre bg-teal-600 (controle-de-peso)', '#FFFFFF', 'tw:teal-600', 'normal', 'antes')
par('6. achados da renderização', 'proposta botão branco sobre bg-teal-700', '#FFFFFF', 'tw:teal-700', 'normal', 'depois')
par('6. achados da renderização', 'link text-teal-600 sobre bg-main (controle-de-peso)', 'tw:teal-600', 'claroPagina', 'normal', 'antes')
par('6. achados da renderização', 'proposta link text-teal-700 sobre bg-main', 'tw:teal-700', 'claroPagina', 'normal', 'depois')
par('6. achados da renderização', 'pastilha text-red-600 sobre bg-red-50 (IRA)', 'tw:red-600', 'tw:red-50', 'normal', 'antes')
par('6. achados da renderização', 'proposta text-red-700 sobre bg-red-50', 'tw:red-700', 'tw:red-50', 'normal', 'depois')
for (const [c, alpha] of [['emerald', 0.1], ['sky', 0.1], ['amber', 0.1]]) {
  const tint = toHex(over(withAlpha(resolveRef(`tw:${c}-400`), alpha), resolveRef(BG.claroPagina)))
  const fgAntes = c === 'amber' ? 'tw:amber-600' : `tw:${c}-400`
  par('6. achados da renderização', `pastilha /ferramentas: ${fgAntes.slice(3)} sobre bg-${c}-400/10`, fgAntes, tint, 'normal', 'antes')
  const depois = c === 'sky' ? 'sky-700' : `${c}-800` // sky-700 é o tom mais escuro da escala do projeto
  par('6. achados da renderização', `proposta: ${depois} sobre bg-${c}-400/10`, `tw:${depois}`, tint, 'normal', 'depois')
}

// pastilha "Login vet" no escuro: bg-sky-400/10 sobre o cartão (fundo efetivo medido pela sonda: #203A5C)
par('6. achados da renderização', 'escuro: pastilha text-sky-400 sobre #203A5C (medido pela sonda)', 'tw:sky-400', '#203A5C', 'normal', 'antes')
par('6. achados da renderização', 'escuro: proposta dark:text-sky-300 sobre #203A5C', 'tw:sky-300', '#203A5C', 'normal', 'depois')

// ProductDemo (home): mock escuro nos dois temas; fundos efetivos medidos pela sonda
for (const [bg, alpha] of [['#0C0E16', 0.3], ['#1A1C24', 0.3], ['#15161E', 0.4], ['#1A3A6B', 0.45]]) {
  par('6. achados da renderização', `ProductDemo: text-white/${Math.round(alpha * 100)} sobre ${bg}`, '#FFFFFF', bg, 'normal', 'antes', alpha)
  par('6. achados da renderização', `ProductDemo: proposta text-white/70 sobre ${bg}`, '#FFFFFF', bg, 'normal', 'depois', 0.7)
}

// 7. Estados do Field e foco visível (contrato da especificação, seção 2 e 3)
for (const b of ['claroCard', 'claroPagina']) {
  par('7. Field e foco', `erro text-red-600 (atual) sobre ${b}`, 'tw:red-600', b, 'normal', 'antes')
  par('7. Field e foco', `erro proposto text-red-700 sobre ${b}`, 'tw:red-700', b, 'normal', 'depois')
  par('7. Field e foco', `borda de erro border-red-600 sobre ${b} (1.4.11)`, 'tw:red-600', b, 'ui', 'depois')
  par('7. Field e foco', `borda padrão border-slate-200 sobre ${b} (1.4.11; informativo)`, 'tw:slate-200', b, 'ui', 'antes')
  par('7. Field e foco', `candidata rejeitada border-slate-400 sobre ${b} (1.4.11)`, 'tw:slate-400', b, 'ui', 'antes')
  par('7. Field e foco', `borda proposta do controle border-slate-500 sobre ${b} (1.4.11)`, 'tw:slate-500', b, 'ui', 'depois')
  par('7. Field e foco', `anel de foco brand-500 sobre ${b}`, 'theme:brand-500', b, 'ui', 'depois')
}
for (const b of ['escuroCard', 'escuroFerramentas', 'escuroPagina']) {
  par('7. Field e foco', `erro dark:text-red-400 (atual) sobre ${b}`, 'tw:red-400', b, 'normal', 'antes')
  par('7. Field e foco', `erro proposto dark:text-red-300 sobre ${b}`, 'tw:red-300', b, 'normal', 'depois')
  par('7. Field e foco', `borda de erro dark:border-red-400 sobre ${b} (1.4.11)`, 'tw:red-400', b, 'ui', 'depois')
  par('7. Field e foco', `borda padrão dark:border-white/10 sobre ${b} (1.4.11; informativo)`, '#FFFFFF', b, 'ui', 'antes', 0.1)
  par('7. Field e foco', `borda proposta do controle dark:border-white/40 sobre ${b} (1.4.11)`, '#FFFFFF', b, 'ui', 'depois', 0.4)
  par('7. Field e foco', `anel de foco gold-400 sobre ${b}`, 'theme:gold-400', b, 'ui', 'depois')
}

// 8. Tabela evolutiva do /lab (AC15) e anel do contêiner rolável
for (const c of ['red', 'blue']) {
  const cell = toHex(over(withAlpha(resolveRef(`tw:${c}-50`), 0.7), resolveRef(BG.claroCard)))
  par('8. tabela evolutiva /lab', `valor fora da faixa text-${c}-600 sobre bg-${c}-50/70`, `tw:${c}-600`, cell, 'normal', 'antes')
  const tom = c === 'red' ? 'red-700' : 'blue-600' // blue-600 já passa: mantém
  par('8. tabela evolutiva /lab', `depois: text-${tom} sobre bg-${c}-50/70`, `tw:${tom}`, cell, 'normal', 'depois')
}
par('8. tabela evolutiva /lab', 'anel focus-visible ring-brand-400 sobre cartão branco', 'theme:brand-400', 'claroCard', 'ui', 'depois')
par('8. tabela evolutiva /lab', 'anel focus-visible ring-brand-400 sobre cartão #0F2244', 'theme:brand-400', 'escuroCard', 'ui', 'depois')

// ── Saída ───────────────────────────────────────────────────────────────────
if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ tokensLidos: { mutedClaro: rootVars['--text-muted'], mutedEscuro: darkVars['--text-muted'], gradienteBrand: brandStops, gradienteGold: PROPOSTA.gradienteEscuro }, pares }, null, 2))
} else {
  console.log(`Tokens lidos de globals.css: --text-muted claro ${rootVars['--text-muted']}, escuro ${darkVars['--text-muted']}; .text-gradient-brand ${brandStops.join(' > ')}; .text-gradient-gold ${PROPOSTA.gradienteEscuro.join(' > ')}; slate-400 do Tailwind = ${toHex(resolveRef('tw:slate-400'))}`)
  let grupo = ''
  for (const p of pares) {
    if (p.grupo !== grupo) {
      grupo = p.grupo
      console.log(`\n### ${grupo}\n\n| Momento | Uso | Texto | Fundo | Alvo | Razão | Resultado |\n|---|---|---|---|---:|---:|---|`)
    }
    console.log(`| ${p.momento} | ${p.uso} | ${p.fg} | ${p.bg} | ${p.minimo}:1 | ${p.razao.toFixed(2)}:1 | ${p.passa ? 'passa' : '**reprova**'} |`)
  }
}
const reprovadosDepois = pares.filter((p) => p.momento === 'depois' && !p.passa)
if (reprovadosDepois.length > 0) {
  console.error(`\n${reprovadosDepois.length} par(es) PROPOSTO(S) abaixo do alvo.`)
  process.exitCode = 1
}
