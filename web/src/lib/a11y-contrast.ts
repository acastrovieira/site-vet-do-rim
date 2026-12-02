/**
 * Razão de contraste WCAG 2.x (critérios 1.4.3 e 1.4.11) e leitura de tokens
 * de CSS (ITER-005, AC2). Funções puras, sem DOM: usadas pelo teste que lê
 * `src/app/globals.css` e falha se um par da especificação ficar reprovado.
 *
 * Fórmula: canal linear c<=0.04045 ? c/12.92 : ((c+0.055)/1.055)^2.4;
 * L = 0.2126 R + 0.7152 G + 0.0722 B; razão = (Lmax + 0.05) / (Lmin + 0.05).
 * Texto com alfa é composto sobre o fundo antes de medir.
 */

export interface Rgba {
  r: number
  g: number
  b: number
  a: number
}

/** Alvos mínimos: texto normal 4,5:1; texto grande 3:1; componente de interface 3:1. */
export const WCAG_MIN_CONTRAST = { normal: 4.5, grande: 3, ui: 3 } as const

const clampChannel = (value: number) => Math.min(255, Math.max(0, Math.round(value)))

function oklchToRgb(lightness: number, chroma: number, hueDeg: number): Rgba {
  const h = (hueDeg * Math.PI) / 180
  const A = chroma * Math.cos(h)
  const B = chroma * Math.sin(h)
  const l = (lightness + 0.3963377774 * A + 0.2158037573 * B) ** 3
  const m = (lightness - 0.1055613458 * A - 0.0638541728 * B) ** 3
  const s = (lightness - 0.0894841775 * A - 1.291485548 * B) ** 3
  const linear = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
  const [r, g, b] = linear.map((x) => {
    const v = Math.min(1, Math.max(0, x))
    return clampChannel((v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055) * 255)
  })
  return { r, g, b, a: 1 }
}

/** Aceita `#rgb`, `#rrggbb`, `rgb()/rgba()` (vírgula ou espaço, alfa em fração ou %) e `oklch(L% C H)`. */
export function parseColor(value: string): Rgba {
  const v = value.trim()
  const hex = v.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)
  if (hex) {
    const digits = hex[1].length === 3 ? hex[1].split('').map((c) => c + c).join('') : hex[1]
    return {
      r: parseInt(digits.slice(0, 2), 16),
      g: parseInt(digits.slice(2, 4), 16),
      b: parseInt(digits.slice(4, 6), 16),
      a: 1,
    }
  }
  const rgb = v.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i)
  if (rgb) {
    const alpha = rgb[4] === undefined ? 1 : rgb[4].endsWith('%') ? parseFloat(rgb[4]) / 100 : parseFloat(rgb[4])
    return { r: Number(rgb[1]), g: Number(rgb[2]), b: Number(rgb[3]), a: alpha }
  }
  const oklch = v.match(/^oklch\(\s*([\d.]+)%\s+([\d.]+)\s+([\d.]+)\s*\)$/i)
  if (oklch) return oklchToRgb(parseFloat(oklch[1]) / 100, parseFloat(oklch[2]), parseFloat(oklch[3]))
  throw new Error(`Cor não reconhecida: ${value}`)
}

/** Compõe `top` (com alfa) sobre `bottom`; o resultado é opaco. */
export function compositeOver(top: Rgba, bottom: Rgba): Rgba {
  const a = top.a
  return {
    r: clampChannel(top.r * a + bottom.r * (1 - a)),
    g: clampChannel(top.g * a + bottom.g * (1 - a)),
    b: clampChannel(top.b * a + bottom.b * (1 - a)),
    a: 1,
  }
}

export function relativeLuminance({ r, g, b }: Rgba): number {
  const lin = (channel: number) => {
    const s = channel / 255
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

/** Razão de contraste do texto `fg` (alfa composto) sobre o fundo opaco `bg`. */
export function contrastRatio(fg: Rgba, bg: Rgba): number {
  if (bg.a < 1) throw new Error('contrastRatio exige fundo opaco: componha as camadas antes')
  const text = fg.a < 1 ? compositeOver(fg, bg) : fg
  const lt = relativeLuminance(text)
  const lb = relativeLuminance(bg)
  return (Math.max(lt, lb) + 0.05) / (Math.min(lt, lb) + 0.05)
}

export function toHex({ r, g, b }: Rgba): string {
  return `#${[r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('').toUpperCase()}`
}

export interface CssRule {
  selectors: string[]
  body: string
}

/**
 * Regras "folha" do CSS (blocos sem chaves internas), com a lista de seletores
 * já separada (instruções como `@import x;` antes do seletor são ignoradas). At-rules que só contêm declarações (ex.: `@theme`) entram com o
 * próprio prelúdio como seletor. Comentários são removidos antes.
 */
export function cssRules(css: string): CssRule[] {
  const source = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const rules: CssRule[] = []
  for (const match of source.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    // Descarta declarações de at-rule sem bloco antes do seletor (`@import ...;`).
    const prelude = match[1].slice(match[1].lastIndexOf(';') + 1)
    rules.push({
      selectors: prelude.split(',').map((s) => s.trim().replace(/\s+/g, ' ')).filter(Boolean),
      body: match[2],
    })
  }
  return rules
}

/** Corpo da primeira regra cuja lista de seletores contém `selector` exatamente. */
export function findRuleBody(css: string, selector: string): string | null {
  return cssRules(css).find((rule) => rule.selectors.includes(selector))?.body ?? null
}

export function customProperties(body: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const match of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out[match[1]] = match[2].trim()
  return out
}

/** Resolve `var(--nome)` (inclusive encadeado) contra um mapa de variáveis. */
export function resolveCssVar(value: string, vars: Record<string, string>): string {
  const ref = value.trim().match(/^var\(\s*(--[\w-]+)\s*\)$/)
  if (!ref) return value.trim()
  const next = vars[ref[1]]
  if (next === undefined) throw new Error(`Variável CSS não definida: ${ref[1]}`)
  return resolveCssVar(next, vars)
}

/** Paradas `#rrggbb` do primeiro `linear-gradient(...)` do corpo, em maiúsculas. */
export function gradientStops(body: string): string[] {
  const gradient = body.match(/linear-gradient\(([^;]*)\)/)
  if (!gradient) return []
  return [...gradient[1].matchAll(/#[0-9a-f]{6}\b/gi)].map((m) => m[0].toUpperCase())
}
