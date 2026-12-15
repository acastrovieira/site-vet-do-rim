// Story REL-FIX-121 (B-169): legenda da tabela evolutiva da ficha do paciente
// (`src/components/lab/LabEvolutionTable.tsx`). O 2,63:1 da REL-FIX-109 era a cor
// slate-400 da paleta sobre branco; a cor aplicada à letra passa pela troca da ITER-005
// (AC2: `--text-color-slate-400` em `src/app/globals.css`) e já mede 4,5:1 ou mais nos
// dois modos. Este teste fixa o texto da legenda e calcula, com as cores reais do tema
// (tests/unit/support/contrast.ts), o contraste da cor de letra de cada rótulo sobre o
// fundo real, `--bg-main` (a legenda não tem fundo próprio no componente e o contêiner
// `#evolucao-laboratorial` da ficha também não). Nenhum valor de cor é copiado para cá.
//
// Passam sem editar o teste (formas válidas): trocar a classe de cor por outra que meça
// 4,5:1 ou mais (ex.: `text-slate-500`, `dark:text-slate-400`), tirar o `dark:` (vale a
// classe sem variante), pôr a cor em cada rótulo em vez do contêiner, trocar o tamanho
// (também arbitrário, com ou sem entrelinha: `text-[11px]/4`, `text-[.6875rem]`) ou o
// elemento HTML. Param com mensagem, de propósito, e pedem o par medido aqui: cor por
// `style`, cor arbitrária (`text-[#...]`, `text-(...)`), opacidade na cor (`/80`),
// opacidade no rótulo ou em volta dele (`opacity-*` com ou sem variante, `style` com
// opacity), duas cores de letra da mesma variante no mesmo elemento (quem vence é a
// ordem do CSS compilado, que o teste não lê), variante que não seja `dark:`, rótulo sem
// cor de letra no componente (herdaria a da página, que o teste não lê) e fundo próprio
// (`bg-*`) em volta do rótulo. Trocar, tirar ou reordenar rótulo é decisão de texto:
// edite a lista abaixo na mesma story. Não coberto: a ficha passar a pôr a tabela num
// cartão com fundo (o teste não lê a página), token de cor redefinido em seletor que não
// seja exatamente `.dark` (ex.: `html.dark`; support/contrast.ts só lê esse) e o que só o
// navegador mostra. Limiar 4,5:1: docs/ux/especificacao-contraste-e-field.md.
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import test from 'node:test'

import { type Rgb, type Theme, contrastRatio, loadProjectTheme, toHex, truncate2 } from './support/contrast.ts'
import { SEM_EXTRACAO_LOCAL, laudoSintetico } from './support/laudo-items-nao-lista.ts'
import { carregarTsx, renderizar } from './support/render/render.ts'

const webRoot = resolve(import.meta.dirname, '../..')
const theme = loadProjectTheme(webRoot)
const { LabEvolutionTable } = await carregarTsx('components/lab/LabEvolutionTable.tsx')

const NORMAL_TEXT = 4.5
/** Rótulos da legenda, nesta ordem, escritos à mão (o componente não é oráculo). */
const ROTULOS = ['Acima da referência', 'Abaixo da referência', 'Subindo', 'Descendo', 'Estável']

interface No {
  tag: string
  attrs: string
  classes: string[]
  pai: No | null
  filhos: (No | string)[]
}

const VAZIOS = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'])

/** Árvore do HTML estático do React (atributos já escapados, sem `>` dentro de aspas). */
function arvore(html: string): No {
  const raiz: No = { tag: '#raiz', attrs: '', classes: [], pai: null, filhos: [] }
  let atual = raiz
  for (const m of html.matchAll(/<(\/?)([a-zA-Z][\w-]*)([^>]*?)(\/?)>|([^<]+)/g)) {
    if (m[5] !== undefined) {
      atual.filhos.push(m[5])
      continue
    }
    const [, fecha, tag, attrs, auto] = m
    if (fecha) {
      assert.equal(atual.tag, tag, `HTML desbalanceado em </${tag}>`)
      atual = atual.pai!
      continue
    }
    const classe = /\sclass="([^"]*)"/.exec(attrs)?.[1] ?? ''
    const no: No = { tag, attrs, classes: classe.split(/\s+/).filter(Boolean), pai: atual, filhos: [] }
    atual.filhos.push(no)
    if (!auto && !VAZIOS.has(tag.toLowerCase())) atual = no
  }
  assert.equal(atual, raiz, 'HTML desbalanceado no fim')
  return raiz
}

/** Elementos em ordem de documento. */
function* elementos(no: No): Generator<No> {
  for (const filho of no.filhos) {
    if (typeof filho === 'string') continue
    yield filho
    yield* elementos(filho)
  }
}

/** O elemento que tem o rótulo como texto próprio (filho de texto direto). Exatamente um. */
function elementoDoRotulo(raiz: No, rotulo: string): No {
  const achados = [...elementos(raiz)].filter((no) =>
    no.filhos.some((filho) => typeof filho === 'string' && filho.trim() === rotulo),
  )
  assert.equal(achados.length, 1, `rótulo "${rotulo}": ${achados.length} elementos com esse texto próprio`)
  return achados[0]
}

const ehCor = (token: string) =>
  theme.lookup(`--text-color-${token}`, 'light') !== undefined || theme.lookup(`--color-${token}`, 'light') !== undefined

/** Token de cor de letra da classe (`text-slate-400` -> `slate-400`); `null` se não for cor. */
function tokenDeCor(classe: string): { variante: string | null; token: string } | null {
  const m = /^(?:(.+):)?text-(.+)$/.exec(classe)
  if (!m) return null
  const [, variante = null, valor] = m
  if (/^\[(\d+|\d*\.\d+)(px|rem|em|%)\](\/.+)?$/.test(valor)) return null // tamanho arbitrário: text-[11px], text-[.6875rem]/4
  if (/^[[(]/.test(valor)) assert.fail(`cor de letra em forma não prevista: ${classe} (meça o par e declare aqui)`)
  const [token, opacidade] = valor.split('/')
  if (!ehCor(token)) return null // tamanho (text-xs), alinhamento (text-center) etc.
  if (opacidade !== undefined) assert.fail(`opacidade na cor de letra não prevista: ${classe} (meça o par e declare aqui)`)
  if (variante !== null && variante !== 'dark') assert.fail(`variante de cor não prevista: ${classe} (meça o par e declare aqui)`)
  return { variante, token }
}

/** Cor de letra efetiva no modo: o ancestral mais próximo com cor de letra; no escuro, `dark:` vence. */
function corDeLetra(no: No, modo: Theme): { cor: Rgb; classe: string } {
  for (let atual: No | null = no; atual && atual.tag !== '#raiz'; atual = atual.pai) {
    assert.ok(!/\sstyle="[^"]*color/.test(atual.attrs), `cor por style não prevista em <${atual.tag}> (meça o par e declare aqui)`)
    const cores = atual.classes.map(tokenDeCor).filter((c) => c !== null)
    for (const variante of [null, 'dark']) {
      const iguais = cores.filter((c) => c.variante === variante).map((c) => c.token)
      assert.ok(iguais.length <= 1, `duas cores de letra em <${atual.tag}>: ${iguais.join(', ')} (meça o par e declare aqui)`)
    }
    const escolhida =
      (modo === 'dark' ? cores.find((c) => c.variante === 'dark') : undefined) ?? cores.find((c) => c.variante === null)
    if (escolhida) {
      const classe = `${escolhida.variante ? `${escolhida.variante}:` : ''}text-${escolhida.token}`
      return { cor: theme.textColor(escolhida.token, modo), classe }
    }
  }
  assert.fail(`sem cor de letra no componente para o modo ${modo}`)
}

/** A legenda não tem fundo próprio: nenhum ancestral do rótulo, dentro do componente, pinta fundo. */
function assertSemFundoProprio(no: No) {
  for (let atual: No | null = no; atual && atual.tag !== '#raiz'; atual = atual.pai) {
    const fundos: string[] = atual.classes.filter((c) => /^(?:.+:)?bg-/.test(c))
    assert.deepEqual(fundos, [], `fundo próprio em volta da legenda não previsto (meça o par e declare aqui)`)
    assert.ok(!/\sstyle="[^"]*background/.test(atual.attrs), `fundo por style em volta da legenda não previsto`)
  }
}

/** Opacidade no rótulo ou em volta dele clareia a letra sobre o fundo; o teste não compõe. */
function assertSemOpacidade(no: No) {
  for (let atual: No | null = no; atual && atual.tag !== '#raiz'; atual = atual.pai) {
    const opacidades: string[] = atual.classes.filter((c) => /^(?:.+:)?opacity-/.test(c))
    assert.deepEqual(opacidades, [], `opacidade em volta da legenda não prevista (meça o par e declare aqui)`)
    assert.ok(!/\sstyle="[^"]*opacity/.test(atual.attrs), `opacidade por style em volta da legenda não prevista`)
  }
}

const html = renderizar(LabEvolutionTable, {
  laudos: [laudoSintetico('laudo-sintetico-b169', SEM_EXTRACAO_LOCAL)],
  especie: 'canino',
})
const raiz = arvore(html)

test('B-169: a legenda tem os cinco rótulos, cada um uma vez, nesta ordem', () => {
  const ordem = [...elementos(raiz)]
  const posicoes = ROTULOS.map((rotulo) => ordem.indexOf(elementoDoRotulo(raiz, rotulo)))
  assert.deepEqual(posicoes, [...posicoes].sort((a, b) => a - b), `ordem dos rótulos: ${posicoes.join(', ')}`)
})

for (const modo of ['light', 'dark'] as const) {
  test(`B-169: cor de letra de cada rótulo da legenda ≥ 4,5:1 sobre --bg-main (${modo === 'light' ? 'claro' : 'escuro'})`, () => {
    const fundo = theme.cssVar('--bg-main', modo)
    for (const rotulo of ROTULOS) {
      const no = elementoDoRotulo(raiz, rotulo)
      assertSemFundoProprio(no)
      assertSemOpacidade(no)
      const { cor, classe } = corDeLetra(no, modo)
      const razao = truncate2(contrastRatio(cor, fundo))
      assert.ok(
        razao >= NORMAL_TEXT,
        `"${rotulo}" (${modo}): ${classe} = ${toHex(cor)} sobre --bg-main ${toHex(fundo)} = ${razao}:1 < ${NORMAL_TEXT}:1`,
      )
    }
  })
}
