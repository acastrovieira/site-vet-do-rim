// Auxiliar do teste de contraste calculado (ITER-005, AC6).
//
// Lê as cores REAIS do projeto — `src/app/globals.css` (`@theme`, `:root`, `.dark`,
// gradientes de texto, regras de ilha clara) e a paleta instalada do Tailwind v4
// (`node_modules/tailwindcss/theme.css`, em OKLCH) — e calcula a razão de contraste
// WCAG 2.x. Vive em `tests/unit/support/` (não em `src/lib`) para não entrar no piso de
// cobertura. Núcleo do cálculo: Apêndice A de docs/ux/especificacao-contraste-e-field.md.
//
// Não importa nada de `src/`: só `node:*`.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

export type Rgb = readonly [number, number, number]
export type Theme = 'light' | 'dark'
/** `dark-island`: tema escuro dentro de um contêiner marcado com a classe de ilha clara. */
export type Scope = Theme | 'dark-island'

export const ISLAND_CLASS = 'ilha-clara'

// ---------------------------------------------------------------------------
// Cor: parsing, OKLCH -> sRGB, composição, luminância e razão
// ---------------------------------------------------------------------------

export function oklchToSrgb(L: number, C: number, H: number): Rgb {
  const h = (H * Math.PI) / 180
  const a = C * Math.cos(h)
  const b = C * Math.sin(h)
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  const lin = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
  const [r, g, bl] = lin.map((value) => {
    const v = Math.min(1, Math.max(0, value))
    return Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055))
  })
  return [r, g, bl]
}

export function parseColor(input: string): Rgb {
  const value = input.trim()
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value)
  if (hex) {
    const digits = hex[1].length === 3 ? [...hex[1]].map((c) => c + c).join('') : hex[1]
    return [0, 2, 4].map((i) => Number.parseInt(digits.slice(i, i + 2), 16)) as unknown as Rgb
  }
  const oklch = /^oklch\(\s*([\d.]+)%\s+([\d.]+)\s+([\d.]+)\s*\)$/i.exec(value)
  if (oklch) return oklchToSrgb(Number(oklch[1]) / 100, Number(oklch[2]), Number(oklch[3]))
  throw new Error(`cor não reconhecida: ${input}`)
}

/** Composição em sRGB codificado (como o navegador pinta camadas com alfa). */
export function over(fg: Rgb, alpha: number, bg: Rgb): Rgb {
  return fg.map((v, i) => v * alpha + bg[i] * (1 - alpha)) as unknown as Rgb
}

const channel = (v: number) => {
  const c = v / 255
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

export function luminance([r, g, b]: Rgb): number {
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}

export function contrastRatio(x: Rgb, y: Rgb): number {
  const [hi, lo] = [luminance(x), luminance(y)].sort((p, q) => q - p)
  return (hi + 0.05) / (lo + 0.05)
}

/** Truncado em duas casas, como na especificação (4,499 vira 4,49). */
export function truncate2(n: number): number {
  return Math.floor(n * 100) / 100
}

export function toHex(rgb: Rgb): string {
  return `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase()}`
}

export type GradientStop = { color: Rgb; at: number }

/** Menor razão entre o fundo e cada uma das `samples` amostras do gradiente (interpolação sRGB). */
export function gradientMinRatio(stops: readonly GradientStop[], bg: Rgb, samples = 201): number {
  let min = Number.POSITIVE_INFINITY
  for (let i = 0; i < samples; i++) {
    const t = i / (samples - 1)
    let k = 0
    while (k < stops.length - 2 && t > stops[k + 1].at) k++
    const a = stops[k]
    const b = stops[k + 1]
    const span = b.at - a.at
    const f = span === 0 ? 0 : Math.min(1, Math.max(0, (t - a.at) / span))
    const sample = a.color.map((v, j) => v + (b.color[j] - v) * f) as unknown as Rgb
    min = Math.min(min, contrastRatio(sample, bg))
  }
  return min
}

// ---------------------------------------------------------------------------
// CSS: parser mínimo de blocos (seletor aninhado + declarações)
// ---------------------------------------------------------------------------

export type CssRule = { path: string[]; selector: string; decls: Map<string, string> }

function stripComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, '')
}

export function parseCssRules(source: string): CssRule[] {
  const css = stripComments(source)
  const rules: CssRule[] = []
  const stack: { selector: string; body: string }[] = []
  let buffer = ''
  for (const ch of css) {
    if (ch === '{') {
      stack.push({ selector: buffer.trim().replace(/\s+/g, ' '), body: '' })
      buffer = ''
    } else if (ch === '}') {
      const block = stack.pop()
      if (!block) throw new Error('CSS com chave fechando sem abrir')
      block.body += buffer
      buffer = ''
      const decls = new Map<string, string>()
      for (const part of block.body.split(';')) {
        const idx = part.indexOf(':')
        if (idx <= 0) continue
        const prop = part.slice(0, idx).trim()
        if (!/^-{0,2}[a-z][\w-]*$/i.test(prop)) continue
        decls.set(prop, part.slice(idx + 1).trim())
      }
      rules.push({ path: stack.map((s) => s.selector), selector: block.selector, decls })
    } else if (ch === ';') {
      // Fora de bloco (`@import ...;`, `@custom-variant ...;`): instrução descartada.
      if (stack.length > 0) stack[stack.length - 1].body += `${buffer};`
      buffer = ''
    } else {
      buffer += ch
    }
  }
  return rules
}

const selectorList = (selector: string) => selector.split(',').map((s) => s.trim())

// ---------------------------------------------------------------------------
// Tema do projeto
// ---------------------------------------------------------------------------

export type ProjectTheme = ReturnType<typeof loadProjectTheme>

export function loadProjectTheme(webRoot: string) {
  const globalsCss = readFileSync(resolve(webRoot, 'src/app/globals.css'), 'utf8')
  const tailwindCss = readFileSync(resolve(webRoot, 'node_modules/tailwindcss/theme.css'), 'utf8')
  const rules = parseCssRules(globalsCss)
  const tailwindRules = parseCssRules(tailwindCss)

  // @theme: o do projeto sobrepõe a paleta do Tailwind (ex.: sky-*, que o projeto redefine).
  const themeVars = new Map<string, string>()
  for (const rule of tailwindRules) {
    if (rule.selector.startsWith('@theme')) for (const [k, v] of rule.decls) if (k.startsWith('--')) themeVars.set(k, v)
  }
  for (const rule of rules) {
    if (rule.selector.startsWith('@theme')) for (const [k, v] of rule.decls) if (k.startsWith('--')) themeVars.set(k, v)
  }

  const varsFor = (match: (selector: string) => boolean) => {
    const vars = new Map<string, string>()
    for (const rule of rules) {
      if (rule.selector.startsWith('@')) continue
      if (!selectorList(rule.selector).some(match)) continue
      for (const [k, v] of rule.decls) if (k.startsWith('--')) vars.set(k, v)
    }
    return vars
  }
  const rootVars = varsFor((s) => s === ':root')
  const darkVars = varsFor((s) => s === '.dark')
  const islandVars = varsFor((s) => s === `.dark .${ISLAND_CLASS}`)

  /** Camadas de variáveis do mais específico para o menos, por escopo. */
  const layers = (scope: Scope): Map<string, string>[] => {
    if (scope === 'light') return [rootVars, themeVars]
    if (scope === 'dark') return [darkVars, rootVars, themeVars]
    return [islandVars, darkVars, rootVars, themeVars]
  }

  const lookup = (name: string, scope: Scope): string | undefined => {
    for (const layer of layers(scope)) {
      const value = layer.get(name)
      if (value !== undefined) return value
    }
    return undefined
  }

  const resolveValue = (value: string, scope: Scope, depth = 0): string => {
    if (depth > 10) throw new Error(`ciclo de var(): ${value}`)
    const ref = /^var\(\s*(--[\w-]+)\s*\)$/.exec(value.trim())
    if (!ref) return value.trim()
    const next = lookup(ref[1], scope)
    if (next === undefined) throw new Error(`variável não definida: ${ref[1]} (${scope})`)
    return resolveValue(next, scope, depth + 1)
  }

  /** Valor de uma variável CSS (ex.: `--bg-main`) no escopo. */
  const cssVar = (name: string, scope: Scope): Rgb => {
    const value = lookup(name, scope)
    if (value === undefined) throw new Error(`variável não definida: ${name} (${scope})`)
    return parseColor(resolveValue(value, scope))
  }

  /** Cor de fundo/borda/anel: utilidades que caem em `--color-*` (ex.: `slate-50`, `white`). */
  const paletteColor = (token: string, scope: Scope = 'light'): Rgb => cssVar(`--color-${token}`, scope)

  /**
   * Cor de TEXTO da utilidade `text-{token}` no Tailwind v4: procura primeiro o namespace
   * `--text-color-*` e só depois `--color-*` (o mecanismo do AC2 depende disso).
   */
  const textColor = (token: string, scope: Scope): Rgb => {
    const name = `--text-color-${token}`
    return lookup(name, scope) !== undefined ? cssVar(name, scope) : paletteColor(token, scope)
  }

  /** Paradas do gradiente de texto da classe (ex.: `text-gradient-brand`) no escopo. */
  const textGradient = (className: string, scope: Scope): GradientStop[] => {
    const plain = `.${className}`
    const candidates: [number, string][] = []
    for (const rule of rules) {
      const background = rule.decls.get('background') ?? rule.decls.get('background-image')
      if (!background?.includes('linear-gradient')) continue
      for (const sel of selectorList(rule.selector)) {
        if (sel === plain) candidates.push([0, background])
        else if (scope !== 'light' && sel === `.dark ${plain}`) candidates.push([1, background])
        else if (scope === 'dark-island' && sel.startsWith(`.dark .${ISLAND_CLASS} `) && sel.endsWith(plain)) {
          candidates.push([2, background])
        } else if (scope === 'dark-island' && /:is\(/.test(sel) && sel.startsWith(`.dark .${ISLAND_CLASS}`) && sel.includes(plain)) {
          candidates.push([2, background])
        }
      }
    }
    if (candidates.length === 0) throw new Error(`gradiente não encontrado: ${plain}`)
    // Maior especificidade vence; empate: a regra que vem depois no arquivo.
    const best = candidates.reduce((acc, cur) => (cur[0] >= acc[0] ? cur : acc))
    const stops = [...best[1].matchAll(/(#[0-9a-f]{3,6})\s+([\d.]+)%/gi)].map((m) => ({
      color: parseColor(m[1]),
      at: Number(m[2]) / 100,
    }))
    if (stops.length < 2) throw new Error(`gradiente sem paradas legíveis: ${best[1]}`)
    return stops
  }

  /** Declaração de uma classe de componente simples (ex.: `.badge-clinical`). */
  const classDecl = (className: string, prop: string): string => {
    for (const rule of rules) {
      if (selectorList(rule.selector).includes(`.${className}`) && rule.decls.has(prop)) return rule.decls.get(prop)!
    }
    throw new Error(`.${className} sem ${prop}`)
  }

  return { globalsCss, rules, cssVar, paletteColor, textColor, textGradient, classDecl, lookup }
}
