# REL-FIX-121 — Legenda da tabela evolutiva da ficha do paciente: o contraste efetivo já passa de 4,5:1 nos dois modos (a conta de 2,63:1 usou a cor errada); fixar texto e cor com teste (só teste)

**Status:** InReview (2026-12-15; GO 9/10 do `@po`, Opção A; implementada pelo `@dev`, aguarda gate do `@qa`)
**Tipo:** só teste (SDC) · **Data:** 2026-12-15
**Origem:** item **B-169** de `docs/plano-conclusao-2026-12.md:219` (linha que começa com `| B-169 |`), aberta pela `REL-FIX-109` (`docs/stories/REL-FIX-109.tabela-evolutiva-valor-sem-unidade-marcado-na-propria-celula.md`, seção "3. Estilo e contraste" e "Texto proposto para o plano").
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** 0,1 d (a do plano; palpite, não medido).
**Dependência:** B-54 (`REL-FIX-109`, no `main`).
**Base:** `main` em `c0cd651`; `npm test` na raiz do worktree: **2755 testes, 2755 pass, 0 fail**, "Piso de cobertura: OK." (medido hoje; o número de `regras-comuns.md` é de outra base).
**Sem banco, sem migration, sem E2E, sem tela, sem `.github/`, sem `supabase/`, sem `.aiox-core/`.** Muda no máximo um arquivo de teste novo; nenhuma linha de `web/src`.
**Como foi conferido:** leitura (arquivo:linha) mais execução fora da árvore: (a) o auxiliar do projeto `web/tests/unit/support/contrast.ts` (`loadProjectTheme`) sobre `web/src/app/globals.css` e a paleta instalada do Tailwind; (b) o CSS compilado de verdade pelo `@tailwindcss/postcss` do projeto sobre `globals.css`, em pasta fora da árvore (`/tmp/claude-0/s/944647417887/scratchpad/b169-css/`). `web/node_modules` por link temporário, removido antes do commit. Nenhum navegador.

## Problema

### Em linguagem simples

Embaixo da tabela de exames da ficha do paciente há uma fileira de explicações pequenas ("Acima da referência", "Abaixo da referência", "Subindo", "Descendo", "Estável", e, quando existe, "sem unidade"). A linha B-169 dizia que esse texto cinza era claro demais para ler (2,63:1, abaixo do mínimo de 4,5:1 que a norma de acessibilidade pede para letra pequena).

**Essa conta usou a cor errada.** O 2,63:1 é o da cor "cinza 400" da paleta do Tailwind sobre branco. Mas este projeto, desde a `ITER-005` (AC2), **troca** essa cinza por outra, mais escura, só quando é usada como cor de letra (`web/src/app/globals.css:86-93`). A cor que o usuário realmente vê hoje na legenda, medida com as cores lidas do próprio repositório, é:

- **Modo claro:** cinza-azulado `#53647D` sobre o fundo da página `#F5F8FF`: **5,66:1** (sobre branco, 6,02:1). Passa.
- **Modo escuro:** azul-acinzentado `#7A9BC8` sobre o fundo `#0C1E3D`: **5,79:1**. Passa.

Ou seja: **hoje a legenda já é legível pela norma** nos dois modos, e o que a B-169 pedia (contraste de pelo menos 4,5:1) **já está atendido sem mudar nada na tela**. O que falta é só uma **trava**: nenhum teste hoje prende a cor da legenda; se alguém trocar a classe por uma mais clara (ou tirar a troca de cor do tema), o contraste volta a falhar e nada avisa. Esta story não muda como a tela parece: ela acrescenta o teste que avisa.

### Técnico

O componente (`web/src/components/lab/LabEvolutionTable.tsx:200`) escreve a legenda com `text-[11px] text-slate-400 dark:text-science-400`. Duas camadas de cor decidem o que aparece:

1. `globals.css:92` (`@theme`): `--text-color-slate-400: var(--text-muted)`. No Tailwind 4 a utilidade `text-*` procura `--text-color-*` antes de `--color-*`, então `text-slate-400` vira `--text-muted`: `#53647D` no claro (`globals.css:100-107`, `:root`), `#90A1B9` no escuro (`globals.css:682`, `.dark`).
2. `dark:text-science-400` (`web/src/components/lab/LabEvolutionTable.tsx:200`) usa `--color-science-400 = #7A9BC8` (`globals.css:62`); não há `--text-color-science-400`, então a troca não o alcança. No escuro essa regra vence a de `text-slate-400` (mesma especificidade, vem depois no CSS compilado).

O 2,63:1 da `REL-FIX-109` (`docs/stories/REL-FIX-109...md:278`, `:300`, `:333`) é `--color-slate-400` da paleta (`#90A1B9`) sobre branco: confere com a conta abaixo (2,63:1), mas esse não é o valor aplicado à letra no claro.

## Medidas (hoje, `c0cd651`)

### Fundo real atrás da legenda

A legenda é o último filho do `<div className="space-y-3">` do componente (`LabEvolutionTable.tsx:112`, legenda `:199-224`), **fora** da tabela e sem fundo próprio. Subindo: `<div id="evolucao-laboratorial" className="scroll-mt-6">` (`web/src/app/lab/pacientes/[petId]/page.tsx:350`, sem fundo) → `<div className="space-y-6">` (`:194`, sem fundo) → `<main id="main-content" ... className="mx-auto w-full min-w-0 max-w-6xl flex-1 p-6 lg:p-8">` (`web/src/components/lab/LabShell.tsx:283`, sem fundo) → `<div className="flex min-h-screen w-full min-w-0 overflow-x-hidden">` (`LabShell.tsx:159`, sem fundo) → `<body className="min-h-full flex flex-col transition-colors duration-300">` (`web/src/app/layout.tsx:93`, sem fundo em classe) → `body { background: var(--bg-main) }` (`globals.css:125-126`) e `html { background-color: var(--bg-main) }` (`globals.css:119-121`). A página do Lab não é `.ilha-clara` (`grep ilha-clara web/src`: só três páginas de `ferramentas`), então a troca do escuro vale.

| Modo | Fundo | Origem (arquivo:linha) |
|---|---|---|
| Claro | `--bg-main` = `#F5F8FF` | `globals.css:101` |
| Escuro | `--bg-main` = `#0C1E3D` | `globals.css:677` (`.dark`) |

### Contraste atual (WCAG 2.x; script do projeto, valores truncados a duas casas como em `iter005-contraste-texto.test.ts`)

| Cor | Valor | Sobre claro `#F5F8FF` | Sobre branco `#FFFFFF` | Sobre escuro `#0C1E3D` |
|---|---|---|---|---|
| `slate-400` da paleta (`--color-slate-400`; conta antiga da 109) | `#90A1B9` | 2,47 | **2,63** | 6,29 |
| `text-slate-400` efetivo no claro (`--text-muted`) | `#53647D` | **5,66** | 6,02 | 2,74 (não é usada no escuro) |
| `dark:text-science-400` efetivo no escuro (`--color-science-400`) | `#7A9BC8` | 2,68 (não usada no claro) | 2,85 | **5,79** |

O CSS compilado confirma a cadeia: `.text-slate-400 { color: var(--text-color-slate-400) }`, `--text-color-slate-400: var(--text-muted)` (`globals.css:92`) e `.dark\:text-science-400:where(.dark, .dark *) { color: var(--color-science-400) }` vem depois (`out.css` compilado, linhas 2909-2911, 221 e 5488-5491; em `globals.css` a declaração é a linha 92).

### O que só um navegador confirmaria

- Que a classe `dark` está mesmo no `<html>` quando o veterinário usa o modo escuro (o provedor de tema `NonceDocumentTheme`, `web/src/components/providers/DocumentTheme.tsx`, não foi executado).
- A cor final pintada na tela (suavização, `transition-colors duration-300` do `<body>`, perfis de cor do monitor) e o fundo exato de pixel; a conta usa os valores declarados no CSS.
- Leitura real em celular/sol; a conta é só razão de luminância.

## Candidatas de cor já existentes na paleta (para o caso de o `@po` ou o `@ux-design-expert` querer mais margem; **não há mudança proposta**)

Como a cor efetiva já passa, **nenhuma troca é necessária** para cumprir o 4,5:1 da B-169. Por completude, valores medidos pelo mesmo script para tokens que já existem em `globals.css` (letra, nenhum token novo):

| Token (letra) | Valor | Claro `#F5F8FF` | Branco | Escuro `#0C1E3D` | Passa nos dois modos? |
|---|---|---|---|---|---|
| `text-slate-400` + `dark:text-science-400` (hoje) | `#53647D` / `#7A9BC8` | 5,66 | 6,02 | 5,79 | sim |
| `text-slate-400` + `dark:text-slate-400` (escuro vira `--text-muted` = `#90A1B9`) | `#53647D` / `#90A1B9` | 5,66 | 6,02 | 6,29 | sim (um pouco mais de margem no escuro) |
| `text-slate-500` + `dark:text-science-400` | `#53647D` / `#7A9BC8` (`globals.css:92`, mesmo `--text-muted`) | 5,66 | 6,02 | 5,79 | sim, **igual a hoje** (slate-500 também aponta para `--text-muted`) |
| `science-500` (letra) | `#4F72A6` no claro | 4,60 | 4,89 | 3,38 (no escuro vale `science-400`, 5,79) | sim, com margem menor no claro |

Cores da paleta usadas **direto** sem a troca (`--color-slate-500` `#62748E`, `--color-science-500` `#4F72A6` fora da troca) não são candidatas melhores: `slate-500` da paleta dá 4,48 no `--bg-main` claro (abaixo de 4,5). Não escolho cor: a decisão, se houver, é do `@ux-design-expert`/`@po`.

**Pergunta ao dono:** nenhuma. A aparência não muda (nenhuma classe muda). Se o `@po` preferir **escurecer** a legenda para ter folga maior, isso muda a aparência e seria decisão do dono; não está nesta story.

## Decisão do `@po` (2026-12-15): Opção A

A premissa da B-169 foi **medida de novo pelo `@po`, com script próprio** (ver "Validação do `@po`"), e está errada: a cor aplicada à legenda já passa de 4,5:1 nos dois modos. Fica a **Opção A**: um teste novo que prende o texto da legenda e calcula o contraste da cor de letra de cada rótulo sobre o fundo real, sem mudar nenhuma linha de `web/src`. A Opção B (fechar sem código) foi recusada porque hoje nenhum teste pega a legenda: uma troca de classe para uma cor mais clara passaria calada.

**Mudança do `@po` sobre o rascunho do `@sm`:** o AC3 original prendia as classes `text-slate-400`, `dark:text-science-400` e `text-[11px]` por literal. Isso reprovaria formas válidas e plausíveis (por exemplo `dark:text-slate-400`, 6,29:1, ou `text-xs`) sem que o teste declarasse. O teste fixado abaixo prende o **texto** (rótulos e ordem) e o **contraste calculado** da cor efetiva; não prende classe nem tamanho. O AC4 (ligação com a troca do tema) virou consequência do cálculo: tirar a troca derruba o contraste (mutante M4). O mutante M3 do rascunho (tirar `dark:text-science-400`) passa a ser forma válida (V3) e deve sobreviver.

## Escopo

**Dentro:** a legenda (`web/src/components/lab/LabEvolutionTable.tsx:199-229`): os cinco rótulos fixos e a cor de letra deles nos dois modos. Um arquivo de teste novo, `web/tests/unit/lab-evolucao-legenda-contraste.test.ts`, com o texto exato fixado abaixo.

**Fora:** qualquer mudança de classe, cor, tamanho ou texto em `web/src`; `globals.css`; a linha condicional "sem unidade" (cor própria, coberta pela `REL-FIX-109`); os outros textos do componente (medidos pelo `@po` abaixo, sem achado novo); os `text-slate-300` de `:270` e `:326` (abaixo de 4,5:1 no claro, resíduo já declarado da B-07, `ITER-005.1`); o plano e o `STATUS.md` (texto proposto vai no fim desta story).

## Critérios de aceite

- [x] **AC1 (texto).** Dado o componente renderizado com um laudo sintético sem classificação (`laudoSintetico('laudo-sintetico-b169', SEM_EXTRACAO_LOCAL)`), quando o teste procura cada rótulo `Acima da referência`, `Abaixo da referência`, `Subindo`, `Descendo`, `Estável` como texto próprio de um elemento, então cada um aparece em exatamente um elemento e nessa ordem de documento.
- [x] **AC2 (claro).** Dado o mesmo render, quando o teste resolve a cor de letra de cada rótulo no modo claro (ancestral mais próximo com classe `text-<cor>` sem variante, valor por `theme.textColor` de `web/tests/unit/support/contrast.ts`, que segue `--text-color-*` antes de `--color-*`), então a razão truncada em duas casas sobre `--bg-main` claro é ≥ 4,5:1 (hoje 5,66).
- [x] **AC3 (escuro).** Idem no escuro, com `dark:text-<cor>` vencendo a classe sem variante no mesmo elemento, sobre `--bg-main` escuro: ≥ 4,5:1 (hoje 5,79).
- [x] **AC4 (parada declarada).** Cor por `style`, cor arbitrária (`text-[#…]`, `text-(…)`), opacidade (`/NN`), variante de cor que não seja `dark:`, rótulo sem cor de letra no componente e fundo próprio (`bg-*` ou `style` com `background`) em volta do rótulo fazem o teste falhar com mensagem que pede o par medido; as formas válidas V1 a V5 passam sem editar o teste.
- [x] **AC5 (nada mais muda).** `git diff --numstat c0cd651..HEAD -- web` mostra só `155	0	web/tests/unit/lab-evolucao-legenda-contraste.test.ts`; o `sha256sum` do arquivo é `7bddfd4cac6ecede903b73bd645981b309625c7404e07837f70bb84fc870a675`.
- [x] **AC6 (gate).** Da raiz do worktree: `npm run lint`, `npm run typecheck` verdes; `npm test` com **2758 testes, 2758 pass, 0 fail** (base 2755 + 3) e "Piso de cobertura: OK."; `npm run check:migrations` PASS; nenhum teste existente removido nem afrouxado.

## Texto exato do teste (fixado pelo `@po`)

Arquivo novo `web/tests/unit/lab-evolucao-legenda-contraste.test.ts` (o diff completo é o arquivo inteiro como adição: numstat `155	0`; 155 linhas, termina com uma quebra de linha; `sha256sum` `7bddfd4cac6ecede903b73bd645981b309625c7404e07837f70bb84fc870a675`). Copie o bloco abaixo sem alterar nada, nem comentários; se o `sha256sum` não bater, não ajuste à mão: volte ao `@po`.

````ts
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
// ou o elemento HTML. Param com mensagem, de propósito, e pedem o par medido aqui:
// cor por `style`, cor arbitrária (`text-[#...]`, `text-(...)`), opacidade (`/80`),
// variante que não seja `dark:`, rótulo sem cor de letra no componente (herdaria a da
// página, que o teste não lê) e fundo próprio (`bg-*`) em volta do rótulo. Trocar,
// tirar ou reordenar rótulo é decisão de texto: edite a lista abaixo na mesma story.
// Não coberto: a ficha passar a pôr a tabela num cartão com fundo (o teste não lê a
// página) e o que só o navegador mostra. Limiar 4,5:1: docs/ux/especificacao-contraste-e-field.md.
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
  if (/^\[\d+(\.\d+)?(px|rem|em|%)\]$/.test(valor)) return null // tamanho arbitrário, ex. text-[11px]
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
      const { cor, classe } = corDeLetra(no, modo)
      const razao = truncate2(contrastRatio(cor, fundo))
      assert.ok(
        razao >= NORMAL_TEXT,
        `"${rotulo}" (${modo}): ${classe} = ${toHex(cor)} sobre --bg-main ${toHex(fundo)} = ${razao}:1 < ${NORMAL_TEXT}:1`,
      )
    }
  })
}
````

Medido pelo `@po` em cópia `git archive` de `2a47430` fora da árvore (`/tmp/claude-0/s/944647417887/scratchpad/po-b169/src`, com link para `web/node_modules`): `npm run lint` e `npm run typecheck` exit 0; `npm test` com o arquivo: 2758 testes, 2758 pass, 0 fail, "Piso de cobertura: OK."; sem o arquivo: 2755, 2755 pass; `npm run check:migrations` PASS (46 arquivos ativos).

## Mutantes medidos (lista fechada; o `@qa` repete em cópia fora da árvore)

Cada mutante é uma única troca de texto em `web/src/components/lab/LabEvolutionTable.tsx` (C) ou `web/src/app/globals.css` (G), rodando só `node --test tests/unit/lab-evolucao-legenda-contraste.test.ts` dentro de `web/`. Resultado medido pelo `@po` (3 testes por rodada):

| # | Mutação | Resultado medido | Motivo |
|---|---|---|---|
| M1 | C: legenda `text-slate-400` → `text-slate-300` | morre (2 pass, 1 fail) | claro 1,39:1 |
| M2 | C: `dark:text-science-400` → `dark:text-science-700` | morre (2/1) | escuro 1,86:1 |
| M3 | C: legenda `text-slate-400` → `text-science-400` (cor de antes da `ITER-005`) | morre (2/1) | claro 2,68:1 |
| M4 | G: remover `--text-color-slate-400: var(--text-muted);` (`:92`) | morre (2/1) | claro 2,47:1 (`#90A1B9`) |
| M5 | G: `:root --text-muted: #53647D` → `#90A1B9` | morre (2/1) | claro 2,47:1 |
| M6 | G: `:root --bg-main: #F5F8FF` → `#0C1E3D` (trocar o fundo, claro) | morre (2/1) | claro 2,74:1 |
| M7 | G: `.dark --bg-main: #0C1E3D` → `#F5F8FF` (trocar o fundo, escuro) | morre (2/1) | escuro 2,68:1 |
| M8 | G: `--color-science-400: #7A9BC8` → `#2B4A7A` | morre (2/1) | escuro 1,86:1 |
| M9 | C: rótulo `Estável` → `Estavel` | morre (0/3) | `rótulo "Estável": 0 elementos` |
| M10 | C: trocar o texto de `Subindo` com o de `Descendo` | morre (2/1) | `ordem dos rótulos: 37, 39, 45, 41, 49` |
| M11 | C: remover o `<span>` de `Descendo` | morre (0/3) | rótulo ausente |
| M12 | C: acrescentar `bg-white dark:bg-white/5` ao contêiner da legenda | morre (1/2) | `fundo próprio em volta da legenda não previsto` |
| M13 | C: `text-slate-400` → `text-[#90A1B9]` | morre (1/2) | `cor de letra em forma não prevista` |
| M14 | C: `text-slate-400` → `text-slate-400/60` | morre (1/2) | `opacidade na cor de letra não prevista` |
| M15 | C: `style={{ color: '#90A1B9' }}` no contêiner | morre (1/2) | `cor por style não prevista` |

Formas válidas (devem **passar**; medidas pelo `@po`):

| # | Mudança | Resultado medido |
|---|---|---|
| V1 | `dark:text-science-400` → `dark:text-slate-400` (escuro 6,29) | passa (3/0) |
| V2 | `text-slate-400` → `text-slate-500` (mesmo `--text-muted`) | passa (3/0) |
| V3 | tirar `dark:text-science-400` (vale `--text-muted` escuro, 6,29) | passa (3/0) |
| V4 | `text-[11px]` → `text-xs` | passa (3/0) |
| V5 | `dark:text-science-400` → `dark:text-science-500` (no escuro vira `science-400`) | passa (3/0) |
| V8 | tirar as cores do contêiner e pôr `text-slate-400 dark:text-science-400` em cada `<span className="flex items-center gap-1.5">` | passa (3/0) |
| V9 | contêiner `<div>` → `<p>` | passa (3/0) |

Parada declarada (falha de propósito, AC4): **V7**, tirar `text-slate-400 dark:text-science-400` sem pôr cor em outro lugar do componente: 1 pass, 2 fail, `sem cor de letra no componente`. Na página a legenda herdaria `--text-body` do `<html>`, que o teste não lê; quem fizer isso mede o par e edita o teste na mesma story.

**Regra de parada para o gate do `@qa`:** o veredito se decide só por (1) `sha256sum` do arquivo igual ao fixado (diferente = FAIL, volta ao `@dev`); (2) M1 a M15 morrem e V1 a V5, V8 e V9 passam, com V7 falhando pela mensagem declarada (qualquer divergência = FAIL); (3) AC5 e AC6 com os números fixados (2758 = 2755 + 3). Mutante novo que o `@qa` queira tentar é informativo: se sobreviver uma forma inválida e plausível, vira nota no gate e proposta de linha nova do plano (a partir de B-188), não FAIL desta story nem segunda rodada de mudança do teste.

## Riscos e pontos de atenção

| Risco | Tratamento |
|---|---|
| O teste vira espelho do componente | Não lê nem compara classe: calcula a cor efetiva pelo tema real; o texto é literal escrito à mão |
| Ordem `dark:` depois da classe sem variante é suposição do Tailwind | Conferida no CSS compilado pelo `@po` (`.text-slate-400` no byte 81333, `.dark\:text-science-400` no byte 153934, ambos em `@layer utilities`, mesma especificidade) |
| A ficha passar a pôr a tabela num cartão com fundo | Não coberto (o teste não lê `page.tsx`); declarado no comentário do teste |
| Laudo sintético com classificação repetiria "Acima da referência" numa célula | O dado usado não tem classificação; o AC1 exige exatamente um elemento por rótulo, então a mudança aparece em voz alta |

## Validação do `@po` (2026-12-15)

### Medida refeita com script próprio

1. **Cadeia de CSS (lida do repositório).** `LabEvolutionTable.tsx:200`: `text-[11px] text-slate-400 dark:text-science-400`. `globals.css:4`: `@custom-variant dark (&:where(.dark, .dark *))`. `globals.css:92`: `--text-color-slate-400: var(--text-muted)` no `@theme`. `globals.css:107`: `--text-muted: #53647D` (`:root`); `:682`: `#90A1B9` (`.dark`). `globals.css:62`: `--color-science-400: #7A9BC8`; não existe `--text-color-science-400` em `globals.css` (só `slate-400`, `slate-500` e `science-500`, `:92-95`, `:684`, `:704-706`). `.dark .ilha-clara` (`:703-706`) não alcança o `/lab` (a página da ficha não usa a classe).
2. **CSS compilado fora da árvore** (`@tailwindcss/postcss` do projeto sobre `globals.css`, `/tmp/claude-0/s/944647417887/scratchpad/po-b169/out.css`): `.text-slate-400 { color: var(--text-color-slate-400) }` (linha 2909), `--text-color-slate-400: var(--text-muted)` (221), `.dark\:text-science-400 { &:where(.dark, .dark *) { color: var(--color-science-400) } }` (5488-5491), depois da primeira dentro do mesmo `@layer utilities` (aberto na linha 374); `--bg-main` `#F5F8FF` (6082) e `#0C1E3D` (6650) em `@layer base`. Nenhuma regra `.dark …` de `globals.css` com `!important` ou seletor de elemento alcança a legenda (as de `:750-769` são de `.card-clinical`, `.sobre-light-content` e ícones da home).
3. **Contraste, luminância WCAG 2.x escrita à parte (sem o auxiliar) sobre os valores do CSS compilado**, truncado em duas casas: claro `#53647D`/`#F5F8FF` **5,66** (branco 6,02); escuro `#7A9BC8`/`#0C1E3D` **5,79** (se valesse `--text-muted` escuro, 6,29); conta antiga, `slate-400` da paleta (`oklch(70.4% 0.04 256.788)` → `#90A1B9`) sobre branco **2,63** (sobre `--bg-main` 2,47). O auxiliar `contrast.ts` dá os mesmos números. O achado do `@sm` confere.
4. **Fundo, contêiner a contêiner.** Único uso de `LabEvolutionTable` em `web/src`: `web/src/app/lab/pacientes/[petId]/page.tsx:357` (os demais estão em `web/tests`). Legenda (`:200`, sem `bg`) → `<div className="space-y-3">` (`:112`, sem `bg`) → `<div id="evolucao-laboratorial" className="scroll-mt-6">` (`page.tsx:350`, sem `bg`; é filho direto do `<div className="space-y-6">` de `:194`, não dos cartões `bg-white dark:bg-white/5` vizinhos) → `<main … p-6 lg:p-8>` (`LabShell.tsx:283`) → `<div className="flex min-h-screen …">` (`LabShell.tsx:159`) → `ToastProvider` (sem invólucro com fundo) → `NonceDocumentGate`/`ThemeProvider` (`DocumentTheme.tsx`; o `<main>` de `NonceDocumentGate.tsx:43` é só a tela de erro) → `PostHogProvider` → `<body>` (`layout.tsx:93`, `background: var(--bg-main)`, `globals.css:125-126`) → `<html>` (`globals.css:119-121`). Fundo efetivo: `--bg-main`.

### Outros textos do componente (medidos, sem achado em `text-slate-400`)

Mesmo auxiliar, fundos lidos do componente: `:120` cabeçalho (`--bg-main`) 5,66 / 5,79; `:104` estado vazio (cartão branco; escuro `white/5` sobre `--bg-main`) 6,02 / 5,06; `:321` coluna Unidade (branco 6,02, `slate-50` 5,75; escuro `#0F2244` 5,51, `white/[0.03]` 5,08); ícones `:266`/`:268` (limiar 3:1) 5,83 / 5,21. **`text-slate-300` (sem troca de tema):** `:270` "N parâmetros" 1,44 no claro (escuro 4,80); `:326` "por laudo"/"—" 1,48 sobre branco e 1,42 sobre `slate-50` no claro (escuro 5,51 / 5,08). Abaixo de 4,5:1, mas já é resíduo declarado (`docs/ux/especificacao-contraste-e-field.md:434`, "os usos do `/lab`: `ITER-005.1`"), item B-07 do plano (critério "axe 0 violações no `/lab`"). **Não abro linha nova.** Nota para a B-07: `web/tests/unit/lab-evolucao-valor-sem-unidade.test.ts:107` prende `text-slate-300 dark:text-science-500` na célula de referência por literal; corrigir essa cor exige editar esse teste por decisão.

### Checklist de 10 pontos

| # | Ponto | Resultado |
|---|---|---|
| 1 | Título claro e objetivo | ✅ |
| 2 | Descrição completa, em linguagem simples para o dono | ✅ |
| 3 | AC testáveis | ✅ depois da correção do `@po` (AC1 a AC6 com números medidos) |
| 4 | Escopo dentro/fora | ✅ |
| 5 | Dependências | ✅ B-54 no `main` (conferido: `c0cd651` contém a `REL-FIX-109`) |
| 6 | Estimativa | ✅ 0,1 d (palpite do plano) |
| 7 | Valor | ✅ trava contra regressão de legibilidade e fecha item com premissa errada |
| 8 | Riscos | ✅ |
| 9 | Critério de pronto | ✅ AC5/AC6, sha256 e regra de parada |
| 10 | Alinhamento com o plano | ⚠️ o critério da B-169 diz "teste que fixa o texto e a cor": o teste fixa o texto e o contraste calculado da cor, não a classe (decisão do `@po` acima, para não reprovar forma válida); a linha do plano cita `:187`, hoje `:200` |

**Nota 9/10, GO.** Executor `@dev`, gate `@qa` (diferentes). Sem segurança, PII, banco ou rota envolvidos. CodeRabbit: não aplicável neste ambiente.

## Não conferido

- Nada em navegador: que o `next-themes` põe `dark` no `<html>` no modo escuro (`DocumentTheme.tsx` não foi executado); a cor pintada de fato (suavização de fonte, `transition-colors duration-300` do `<body>`, perfil de cor do monitor); leitura real em celular ou sob sol. A conta usa só os valores declarados no CSS.
- O axe não foi rodado; os `text-slate-300` ficam com a B-07.
- Os números B-183 a B-187 não foram conferidos como reservados; segui a instrução do orquestrador (linha nova a partir de B-188) e não abri nenhuma.
- O CSS compilado pelo `@po` usou `@tailwindcss/postcss` direto, sem `next build`; não conferi se o `next build` gera a mesma ordem (o Tailwind 4 é o mesmo pacote).

## Texto proposto para o plano

Linha **B-169** de fechamento (uma linha física, 6 colunas, 7 barras; `{PR}`, `{merge}`, `{CI}` para o orquestrador preencher). Não há linha nova.

| B-169 | **Concluída pela `REL-FIX-121` (só teste; PR {PR}, merge {merge}, CI {CI}). Premissa medida e corrigida:** o 2,63:1 da `REL-FIX-109` era a cor `slate-400` da paleta (`#90A1B9`) sobre branco, mas na legenda (`web/src/components/lab/LabEvolutionTable.tsx:200`, `text-[11px] text-slate-400 dark:text-science-400`) `text-slate-400` vira `--text-muted` (`ITER-005` AC2, `web/src/app/globals.css:92`; `#53647D`, `:107`) e no escuro vence `dark:text-science-400` (`#7A9BC8`, `:62`); fundo real `--bg-main` (`#F5F8FF`, `:101`; `#0C1E3D`, `:677`), sem fundo próprio no componente nem no contêiner da ficha (`web/src/app/lab/pacientes/[petId]/page.tsx:350`). Medido sem navegador, com as cores do repositório e o CSS compilado fora da árvore: 5,66:1 no claro e 5,79:1 no escuro; nenhuma classe mudou. O teste novo `web/tests/unit/lab-evolucao-legenda-contraste.test.ts` (3 testes) fixa os cinco rótulos e a ordem e calcula o contraste da cor de cada rótulo nos dois modos; 15 mutantes medidos morrem. Os `text-slate-300` de `:270` e `:326` (1,42:1 a 1,48:1 no claro) seguem como resíduo da B-07 (`ITER-005.1`) | `@sm` `@po` `@dev` `@qa` | B-54 (`REL-FIX-109` mesclada) | 0,1 d (palpite, não medido) | contraste ≥ 4,5:1 medido no claro e no escuro sobre o fundo real da página; teste que fixa o texto e a cor; `lint`, `typecheck` e `test` verdes |

## Tarefas

- [x] `@po`: escolher a Opção A ou B e validar (`*validate-story-draft`): Opção A, GO 9/10.
- [x] `@dev`: criar `web/tests/unit/lab-evolucao-legenda-contraste.test.ts` com o texto exato acima; conferir `sha256sum`; sem tocar `web/src`; gate do AC6.
- [x] `@qa`: aplicar a regra de parada (sha256, M1 a M15, V1 a V5, V7, V8, V9, AC5, AC6) em cópia fora da árvore.

## Dev Agent Record

**Agente:** `@dev` (Dex), 2026-12-15, modo YOLO, 1 iteração. Worktree `wt-b169`, branch `local/b169`, sobre `899b83a`.

### Implementação

- Arquivo `web/tests/unit/lab-evolucao-legenda-contraste.test.ts` extraído por script (Python) do bloco `ts` desta story (linhas 102 a 256 do arquivo da story antes desta atualização), sem edição à mão. `sha256sum`: `7bddfd4cac6ecede903b73bd645981b309625c7404e07837f70bb84fc870a675` (igual ao fixado); `wc -l`: 155; `git diff --numstat c0cd651 -- web`: `155	0	web/tests/unit/lab-evolucao-legenda-contraste.test.ts` (só esta linha). Nenhum arquivo de `web/src` mudou.
- IDS: CREATE justificado pelo texto fixado pelo `@po`; os auxiliares usados já existem (`support/contrast.ts`, `support/laudo-items-nao-lista.ts`, `support/render/render.ts`), REUSE.

### Mutantes (script próprio do `@dev`, cópia `git archive HEAD` mais o arquivo novo, fora da árvore)

Cópia em `/tmp/claude-0/s/944647417887/scratchpad/dev-b169/src` (link próprio para `web/node_modules`); cada troca é aplicada por substituição de texto com contagem conferida, roda só `node --test tests/unit/lab-evolucao-legenda-contraste.test.ts` em `web/` e restaura o original. Resultado (pass/fail de 3 testes):

| # | Resultado | Mensagem |
|---|---|---|
| base (sem mutação) | 3/0 | — |
| M1 a M8 | 2/1 cada | `< 4.5:1` |
| M9 | 0/3 | `rótulo "Estável": 0 elementos` |
| M10 | 2/1 | `ordem dos rótulos: 37, 39, 45, 41, 49` |
| M11 | 0/3 | `rótulo "Descendo": 0 elementos` |
| M12 | 1/2 | `fundo próprio em volta da legenda não previsto` |
| M13 | 1/2 | `cor de letra em forma não prevista: text-[#90A1B9]` |
| M14 | 1/2 | `opacidade na cor de letra não prevista: text-slate-400/60` |
| M15 | 1/2 | `cor por style não prevista em <div>` |
| V1 a V5, V8, V9 | 3/0 cada | — |
| V7 | 1/2 | `sem cor de letra no componente para o modo light` / `dark` |
| final (restaurado) | 3/0 | — |

Os 15 mutantes morrem, as 7 formas válidas passam e a V7 para com a mensagem declarada: igual à tabela do `@po`.

### Gate (raiz do worktree, link temporário de `web/node_modules`, removido antes do commit)

- `npm run lint`: exit 0.
- `npm run typecheck`: exit 0.
- `npm test`: exit 0; `tests 2758`, `pass 2758`, `fail 0`; "Piso de cobertura: OK." (base 2755 + 3).
- `npm run check:migrations`: exit 0; "Migration integrity PASS: 46 active file(s)".
- Nenhum teste existente removido ou afrouxado (o diff de `web` é só o arquivo novo).
- Varredura de invisíveis (Cf, Zs fora de U+0020, Zl, Zp, U+0085, CR) nos dois arquivos tocados: nenhum.
- CodeRabbit: não aplicável neste ambiente (sem WSL).

### Não conferido pelo `@dev`

- A razão exata de cada mutante M1 a M8 (a coluna "Motivo" do `@po`): conferi só que falha o teste de contraste do modo esperado com `< 4.5:1`, não o valor impresso.
- Navegador, axe e `next build`: não rodados (mesmas ressalvas da seção "Não conferido").

## QA Results

Quinn (`@qa`), 2026-12-15, cabeça `3927918` (base `c0cd651`), iteração 0. **Gate: PASS** (`docs/qa/gates/REL-FIX-121-legenda-da-tabela-evolutiva-contraste-efetivo-ja-passa-fixar-com-teste-so-teste.yml`). Medido em cópia `git archive` fora da árvore (`/tmp/claude-0/s/944647417887/scratchpad/qa-b169/src`), com ferramentas próprias (`qa-b169/tools/compile.mjs`, `contraste.py`, `mutantes.py`).

- **Regra de parada.** (1) `sha256sum` `7bddfd4c…0a675`, 155 linhas, igual byte a byte ao bloco `ts` desta story. (2) M1 a M15 morrem (mesmos números e mensagens da tabela do `@po`); V1 a V5, V8 e V9 passam (3/0); V7 para com `sem cor de letra no componente` (1/2). (3) `git diff --numstat c0cd651 HEAD -- web`: só `155	0` do teste; `web/src` sem diff; `npm test` 2758/2758 (sem o arquivo, na cópia: 2755/2755), "Piso de cobertura: OK."; `lint` 0; `typecheck` 0; `check:migrations` PASS (46).
- **Premissa "2,63:1 estava errada": confirmada** por conta própria (WCAG e OKLCH → sRGB escritos à parte, valores lidos de `globals.css:62`, `:92`, `:101`, `:107`, `:677`, `:682`): 5,66:1 no claro, 5,79:1 no escuro; a conta antiga dá 2,63:1 com `#90A1B9` (convertido do `oklch` da paleta) sobre branco. No CSS compilado pelo `@qa`, `.dark\:text-science-400` (`:5491`) vem depois de `.text-slate-400` (`:2912`) no mesmo `@layer utilities`. Tentativas de derrubar sem sucesso: nenhum ancestral com fundo (a cadeia da story omitiu `LabShell.tsx:264`, `div flex-1 md:ml-64`, também sem fundo); único uso do componente em `page.tsx:357`; `.ilha-clara` não alcança o `/lab`; escuro só pela classe `.dark` (`next-themes`, `attribute: 'class'`); nenhuma regra fora de camada alcança a legenda.
- **Achado informativo (não FAIL, pela regra de parada):** passam no teste com contraste efetivo abaixo de 4,5:1 `opacity-60` no contêiner (2,51 claro / 2,95 escuro), `dark:opacity-50` (2,45 escuro) e `text-slate-400 text-white` no mesmo elemento (vence `.text-white`, 1,06); tamanhos válidos `text-[11px]/4` e `text-[.6875rem]` param com mensagem enganosa. Proposta de linha nova **B-188** no gate.
- **Só navegador confirmaria:** a classe `dark` no `<html>`, a cor pintada, CSS injetado em tempo de execução, axe.

## File List

- `docs/stories/REL-FIX-121.legenda-da-tabela-evolutiva-contraste-efetivo-ja-passa-fixar-com-teste-so-teste.md` (esta story)
- `web/tests/unit/lab-evolucao-legenda-contraste.test.ts` (novo, criado pelo `@dev`; 155 linhas, texto exato da story)
- `docs/qa/gates/REL-FIX-121-legenda-da-tabela-evolutiva-contraste-efetivo-ja-passa-fixar-com-teste-so-teste.yml` (gate do `@qa`)

## Change Log

| Data | Quem | O quê |
|---|---|---|
| 2026-12-15 | `@sm` (River) | Story criada em Draft a partir da B-169; medida do contraste efetivo (5,66 / 5,79) e achado de que a conta de 2,63:1 usou a cor da paleta, não a cor aplicada |
| 2026-12-15 | `@po` (Pax) | Validação GO 9/10, Draft → Ready. Medida refeita com script próprio (5,66 / 5,79 / 2,63 conferem); Opção A; AC3 e AC4 do rascunho trocados por cálculo da cor efetiva (sem prender classe); texto exato do teste (155 linhas, sha256 `7bddfd4c…0a675`), 15 mutantes e 7 formas válidas medidos, regra de parada; linha B-169 de fechamento; `text-slate-300` de `:270`/`:326` registrados como resíduo da B-07, sem linha nova |
| 2026-12-15 | `@dev` (Dex) | Teste criado com o texto exato (sha256 e numstat `155	0` conferidos); 15 mutantes morrem, V1 a V5, V8, V9 passam, V7 para com a mensagem declarada (script próprio, fora da árvore); gate verde (2758/2758, piso OK, migrations PASS); Ready → InReview |
| 2026-12-15 | `@qa` (Quinn) | Gate PASS pela regra de parada: sha256 conferido, M1 a M15 morrem, V1 a V5, V8, V9 passam, V7 para; 2758/2758 (base 2755), piso OK, lint e typecheck 0, migrations PASS; premissa refeita com script próprio (5,66 / 5,79 / 2,63); achado informativo de opacidade e conflito de cor proposto como B-188; status mantido InReview até o merge |
