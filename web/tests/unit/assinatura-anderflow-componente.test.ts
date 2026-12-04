// Story SITE-001 (AC1 a AC4, AC6, AC10, AC16): componente da assinatura "Desenvolvido por
// Anderflow Labs" renderizado com o React real (`renderToStaticMarkup`) e contraste do TEXTO
// medido em cada fundo real onde ela aparece. O símbolo (SVG do kit, menta #70CBB9) nunca é
// recolorido: as razões dele ficam registradas aqui, sem limiar (imagem decorativa, `alt=""`).
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import test from 'node:test'

import { SITE_SIGNATURE } from '../../src/lib/site-signature.ts'
import { type Rgb, contrastRatio, loadProjectTheme, over, parseColor, truncate2 } from './support/contrast.ts'
import { carregarTsx, renderizar } from './support/render/render.ts'

const webRoot = resolve(import.meta.dirname, '../..')
const modulo = await carregarTsx('components/ui/AnderflowSignature.tsx')
const HTML = renderizar(modulo.AnderflowSignature)

test('constante única: valores literais do kit v2 do dono', () => {
  assert.deepEqual(
    { ...SITE_SIGNATURE },
    {
      lead: 'Desenvolvido por',
      name: 'Anderflow Labs',
      href: 'https://anderflow.com',
      target: '_blank',
      rel: 'noopener noreferrer',
      ariaLabel: 'Desenvolvido por Anderflow Labs — abre em nova aba',
      title: 'Visitar Anderflow Labs — abre em nova aba',
      symbolSrc: '/brand/anderflow-af-fluido-symbol-mint.svg',
      symbolWidth: 40,
      symbolHeight: 28,
    },
  )
  // WCAG 2.5.3: o nome acessível contém o texto visível, na mesma ordem.
  assert.ok(SITE_SIGNATURE.ariaLabel.startsWith(`${SITE_SIGNATURE.lead} ${SITE_SIGNATURE.name}`))
})

test('AC3/AC4/AC16: um único <a> simples, nova aba segura, nome acessível e title do kit', () => {
  assert.equal((HTML.match(/<a\b/g) ?? []).length, 1)
  assert.match(HTML, /^<a\b/)
  assert.match(HTML, /<\/a>$/)
  assert.match(HTML, /\shref="https:\/\/anderflow\.com"/)
  assert.match(HTML, /\starget="_blank"/)
  const rel = /\srel="([^"]+)"/.exec(HTML)?.[1].split(/\s+/) ?? []
  assert.ok(rel.includes('noopener') && rel.includes('noreferrer'), `rel incompleto: ${rel.join(' ')}`)
  assert.match(HTML, /\saria-label="Desenvolvido por Anderflow Labs — abre em nova aba"/)
  assert.match(HTML, /\stitle="Visitar Anderflow Labs — abre em nova aba"/)
})

test('AC2/AC16: símbolo antes do texto, os dois textos exatos e nada além', () => {
  const imgs = HTML.match(/<img\b[^>]*>/g) ?? []
  assert.equal(imgs.length, 1)
  const img = imgs[0]
  assert.match(img, /\ssrc="\/brand\/anderflow-af-fluido-symbol-mint\.svg"/)
  assert.match(img, /\salt=""/)
  assert.match(img, /\swidth="40"/)
  // `loading="lazy"`: o React 19 não emite <link rel="preload"> do símbolo (fica no fim da página).
  assert.match(img, /\sloading="lazy"/)
  assert.doesNotMatch(HTML, /<link\b/)
  assert.doesNotMatch(img, /_next\/image|srcset/i)
  assert.ok(HTML.indexOf('<img') < HTML.indexOf('>Desenvolvido por<'), 'o símbolo vem antes do texto')

  const textos = HTML.replace(/<[^>]+>/g, '\n').split('\n').map((t) => t.trim()).filter(Boolean)
  assert.deepEqual(textos, ['Desenvolvido por', 'Anderflow Labs'])
  // Texto visível como o navegador/axe o lê: com espaço entre as linhas, contido no nome acessível.
  const visivel = HTML.replace(/<[^>]+>/g, '')
  assert.equal(visivel, 'Desenvolvido por Anderflow Labs')
  assert.ok(SITE_SIGNATURE.ariaLabel.includes(visivel))
})

test('AC2: medidas do kit em classes (sem atributo style)', () => {
  const classesDe = (re: RegExp) => new Set((re.exec(HTML)?.[1] ?? '').split(/\s+/))
  const a = classesDe(/^<a\b[^>]*\sclass="([^"]+)"/)
  for (const c of ['inline-flex', 'items-center', 'flex-wrap', 'gap-2.5', 'max-w-full', 'min-h-11', 'box-border', 'py-2', 'leading-[1.4]', 'rounded', 'no-underline', 'text-inherit', 'print:hidden']) {
    assert.ok(a.has(c), `<a> sem ${c}`)
  }
  const img = classesDe(/<img\b[^>]*\sclass="([^"]+)"/)
  for (const c of ['block', 'w-10', 'h-auto', 'shrink-0', 'grow-0', 'basis-10', 'border-0']) assert.ok(img.has(c), `<img> sem ${c}`)
  assert.match(HTML, /class="block min-w-0 \[overflow-wrap:anywhere\]"/)
  assert.match(HTML, /class="block text-\[11px\] font-normal">Desenvolvido por</)
  assert.match(HTML, /class="block text-\[14px\] font-semibold underline underline-offset-\[3px\]">Anderflow Labs</)
  // AC5: nenhum filtro, máscara, recorte ou recoloração do símbolo.
  assert.doesNotMatch(HTML, /filter|mask|object-cover|object-fill|fill-|clip|grayscale|invert|hue-rotate/)
})

test('AC4: foco visível com o contorno do projeto (2 px, afastamento 2 px) na cor do texto', () => {
  for (const c of ['focus-visible:outline-2', 'focus-visible:outline-offset-2', 'focus-visible:outline-current']) {
    assert.ok(HTML.includes(c), `sem ${c}`)
  }
})

test('AC16: sem script, iframe, svg inline, style, on*, data-* de rastreio', () => {
  assert.doesNotMatch(HTML, /<script|<iframe|<svg/i)
  assert.doesNotMatch(HTML, /\sstyle=/)
  assert.doesNotMatch(HTML, /\son[a-z]+=/i)
  assert.doesNotMatch(HTML, /\sdata-[a-z-]+=/i)
  assert.doesNotMatch(HTML, /utm_|\?|posthog/i)
})

// ---------------------------------------------------------------------------
// AC6 e AC10: contraste do TEXTO por fundo real (fórmula WCAG de support/contrast.ts)
// ---------------------------------------------------------------------------

const tema = loadProjectTheme(webRoot)
const SIMBOLO = parseColor('#70CBB9') // preenchimento único do SVG do kit
const MARINHO = [parseColor('#0F2244'), parseColor('#091530')] as const // gradiente do Footer
// Cor que o Footer dá à linha da assinatura (a mesma dos textos do rodapé).
const corRodape = (fundo: Rgb) => over(parseColor('#DCEBFF'), 0.72, fundo)
// Cor da faixa do copyright, que a assinatura NÃO herda (registrada para o @qa).
const corFaixa = (fundo: Rgb) => over(parseColor('#C8E6D7'), 0.28, fundo)

type Caso = { onde: string; texto: Rgb; fundo: Rgb }
const casos: Caso[] = [
  // Footer público (inclui 404 e ferramentas): marinho nos dois temas.
  ...MARINHO.map((fundo, i) => ({ onde: `Footer ${i === 0 ? '#0F2244' : '#091530'}`, texto: corRodape(fundo), fundo })),
  // Auth: texto herdado do <html> (--text-body por tema). login/cadastro: science-50 | #0A0A0C;
  // confirmar/recuperar/redefinir: gradiente science-50→white | #0C1E3D→#091530.
  ...['#F5F8FF', '#FFFFFF'].map((hex) => ({ onde: `auth claro ${hex}`, texto: tema.cssVar('--text-body', 'light'), fundo: parseColor(hex) })),
  ...['#0A0A0C', '#0C1E3D', '#091530'].map((hex) => ({ onde: `auth escuro ${hex}`, texto: tema.cssVar('--text-body', 'dark'), fundo: parseColor(hex) })),
  // Área logada (LabShell sobre o fundo do body) e portal: --bg-main por tema.
  { onde: 'lab/portal claro', texto: tema.cssVar('--text-body', 'light'), fundo: tema.cssVar('--bg-main', 'light') },
  { onde: 'lab/portal escuro', texto: tema.cssVar('--text-body', 'dark'), fundo: tema.cssVar('--bg-main', 'dark') },
  // error.tsx: fundo science-50 nos dois temas; o encaixe fixa text-science-700.
  { onde: 'error.tsx', texto: tema.textColor('science-700', 'dark'), fundo: tema.paletteColor('science-50') },
  // global-error.tsx: estilos inline.
  { onde: 'global-error.tsx', texto: parseColor('#475569'), fundo: parseColor('#f8fafc') },
]

test('AC6/AC10: texto da assinatura com pelo menos 4,5:1 em cada fundo real', () => {
  const medidas: string[] = []
  for (const { onde, texto, fundo } of casos) {
    const razao = contrastRatio(texto, fundo)
    medidas.push(`${onde}: texto ${truncate2(razao)}:1, símbolo ${truncate2(contrastRatio(SIMBOLO, fundo))}:1`)
    assert.ok(razao >= 4.5, `${onde}: ${truncate2(razao)}:1 < 4,5:1`)
    // AC4: o contorno de foco usa a cor do texto, logo também passa de 3:1.
    assert.ok(razao >= 3)
  }
  // Controle positivo: a cor da faixa do copyright reprovaria (por isso a assinatura não a herda).
  for (const fundo of MARINHO) assert.ok(contrastRatio(corFaixa(fundo), fundo) < 4.5)
  // error.tsx no tema escuro: a cor herdada (#ACC5E7) reprovaria sobre science-50.
  assert.ok(contrastRatio(tema.cssVar('--text-body', 'dark'), tema.paletteColor('science-50')) < 4.5)
  // Registro (sem limiar): o símbolo original fica abaixo de 3:1 nos fundos claros, por decisão do dono.
  assert.ok(contrastRatio(SIMBOLO, parseColor('#FFFFFF')) < 3)
  assert.equal(medidas.length, casos.length)
})
