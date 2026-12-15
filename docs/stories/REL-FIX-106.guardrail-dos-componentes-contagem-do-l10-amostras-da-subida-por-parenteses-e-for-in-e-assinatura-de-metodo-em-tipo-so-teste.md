# REL-FIX-106 — Guardrail dos componentes depois da `REL-FIX-089`: o `AC4` conta mais trechos do L10 (2), duas amostras da subida da atribuição desestruturada (parênteses e `for-in`) e a "assinatura de método" dita "em tipo" (só teste)

**Status:** Done (2026-12-15; PR #179, `f32e1c0`)
**Tipo:** só teste e comentário de teste (SDC) · **Data:** 2026-12-15
**Origem:** item **B-141** de `docs/plano-conclusao-2026-12.md:191` (linha que começa com `| B-141 |`): quatro pontos, três deles pendências low do gate da `REL-FIX-089` (`docs/qa/gates/REL-FIX-089-guardrail-dos-componentes-carregador-por-apelido-amostras-custos-e-espalhamento-de-objeto-so-teste.yml`): `TEST-RF89-01`, `TEST-RF89-02` e `DOC-RF89-02`; o quarto, o carregador por apelido de `module`, vem do `@po` da B-130.
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** 0,1 d (a do plano; palpite, não medido; vale para o corte proposto em "Tamanho").
**Dependência:** B-130 (`REL-FIX-089`, no `main`; a cabeça `39f2df0` a contém, e contém também a `REL-FIX-101`, B-139).
**Árvore do levantamento:** worktree `wt-b141`, branch `local/b141`, base `39f2df0` (`origin/main`). Último commit do arquivo de teste: `e3bf4c2` (a `REL-FIX-101`).
**Numeração:** `REL-FIX-106` indicada pelo orquestrador; linha nova do plano **B-173** reservada para esta story (ver "Tamanho"); a **B-165** fica sem uso (D5).
**Sem banco, sem migration, sem E2E, sem tela, sem `web/src`, sem `.github/`, sem `supabase/` e sem `.aiox-core/`.** Muda um arquivo de código: `web/tests/unit/guardrails/erros-nos-componentes.test.ts`.
**Como foi conferido:** leitura mais **execução**. Cópias `git archive HEAD` fora da árvore (`.../scratchpad/sm-b141/`: `base` e `work` (a cabeça, sem mudança; `work` serve aos mutantes), `cand` (a cabeça com o texto proposto), `plant` (plantio em `src/components/zz/`)), `web/node_modules` por link só nas cópias, Node v22.23.5. Sonda: cópia do arquivo de teste com um trecho no fim que chama `errorUseProblems` sobre fontes dadas (só na cópia). Mutante: troca de texto que falha se o trecho não casar como dito; roda o arquivo mais `guardrails-sem-import` (45 testes na base). Duas profundidades, ditas ao lado do número: **arquivo** (`node --experimental-strip-types --test`) e **suíte** (`npm test` do `web/`).

## Problema

### Em linguagem simples

O projeto tem um teste que lê o código dos componentes como texto e recusa o que poderia esconder o carregador de módulos do Node (o `require`), porque por ele alguém poderia carregar a biblioteca `react-error-boundary`, proibida nos componentes (ela mostraria o motivo do erro na tela). A `REL-FIX-089` deu a esse teste amostras e declarou, num comentário, o que ele recusa de propósito mesmo sendo inofensivo ("custos"). O `@qa` dela achou quatro pontos em que o teste está certo, mas **ninguém confere**, ou em que o comentário é impreciso:

1. O comentário lista os custos com exemplos, mas o teste só confere que **seis** trechos estão no comentário; tirar três dos exemplos deixa tudo verde. É como uma etiqueta de aviso que pode perder frases sem que ninguém note.
2. A regra que reconhece "atribuição por desestruturação" sobe por parênteses e por `for-in`; se alguém estragar uma dessas duas subidas, a suíte continua verde, porque nenhuma amostra passa por elas (as duas formas nem compilam, mas o alarme as recusa hoje, e é isso que fica sem prova).
3. O comentário diz "assinatura de método" sem dizer que é a do **tipo** (interface e tipo literal); o método de classe de mesmo nome passa.
4. Há uma forma que o alarme **deixa passar** e que entrega o carregador: guardar o `module` num apelido (`const m = module`) e usar `m.require`. Hoje o comentário só a menciona de passagem. Consertar isso é regra nova (seguir o apelido), então a story **não mexe nisso agora**: vai para a linha B-173 (ver "Tamanho").

### No código (lido na cabeça `39f2df0`)

| O quê | Onde (`web/tests/unit/guardrails/erros-nos-componentes.test.ts`) | Fato |
|---|---|---|
| L10 (2), custos aceitos | `:17` (uma linha física) | traz `const { require: r } = rules`, `porque a regra não lê de onde vem o valor` e `a ligação chamada require (const { require } = props)` e diz "assinatura de método, acessor (get require(), set require(v)) e membro de enum" |
| Termos do L10 (2) | `:1885` | `RF89_L10_TERMS` com 6 trechos; `:1948-1954` (`REL-FIX-089 AC4`) confere que cada um aparece **uma** vez no L10 |
| Subida da atribuição | `:467-476` (`assignmentTarget`) | sobe por `ts.isParenthesizedExpression`, array, espalhamento, objeto e propriedade; termina em `=` ou em `for-of`/`for-in` |
| Amostras da subida | `:1902-1908` (`AC1` da 089: 3a a 3d, 4a a 4c) | sem parênteses entre o array e o objeto; só `for-of`, nenhuma de `for-in` com a subida |
| Custos fixados como acusados | `:1933-1945` (`AC3` da 089: c1 a c9) | c6 é a assinatura de método **em interface**; não há amostra em tipo literal |
| Apelido de `module` | `:482-485` | o receptor só é reconhecido se, depois de `unwrap`, for o identificador `module` |

## Estado de hoje, medido (cada ponto da linha reproduz)

**Base** (cabeça `39f2df0`, cópia): arquivo **42 testes** (`grep -c '^test('`), mais `guardrails-sem-import` **45/45**; suíte **2714 testes, 0 falhas**, "Piso de cobertura: OK." (`npm test`, cópia sem mudança). A linha do plano cita bases antigas (`e3b035d`: suíte 2459; `da1476b`); **2714 é o número de hoje**. Cópia `cand` (o texto proposto): arquivo 42 testes, 45/45; suíte **2714/2714** (base + 0), "Piso de cobertura: OK."; `tsc --noEmit` 0; `eslint src/ scripts/ tests/` 0; `check:migrations` PASS (45).

### Ponto (1): o apelido de `module` (reproduz; vai para a B-173)

Plantio em `src/components/zz/` (cópia `plant`): `tsc --noEmit` **0**, `eslint` **0**, JavaScript emitido em CommonJS com alvos ES2017 e ES2022 **entregando o módulo** (o `node:path` voltou com `sep` igual ao de `require('node:path')`); `errorUseProblems` sobre as mesmas fontes: **0 problemas** em cada.

| Forma (texto exato, arquivo `.ts`) | Guardrail hoje | Node ES2017 e ES2022 |
|---|---|---|
| `const m = module` / `const load = m.require.bind(m)` / `export const a1 = load('node:path')` | 0 | entrega |
| `const m = module` / `export const a2 = m.require.call(m, 'node:path')` | 0 | entrega |
| `export class K { go() { const m = module; return m.require.bind(m) } }` e `new K().go()('node:path')` (em método) | 0 | entrega |
| `export class K { loaded: unknown; set go(v: string) { const m = module; this.loaded = m.require.bind(m)(v) } }` e `k.go = 'node:path'` (em `set` de outro nome) | 0 | entrega |
| `const m = module` / `export enum E { go = (m.require.bind(m)('node:path') as { sep: string }).sep.length }` (em membro de enum de outro nome) | 0 | entrega |
| `export interface L { require: (id: string) => unknown }` / `const m = module` / `export const a6: L = { require: m.require.bind(m) }` (na propriedade `require`) | 0 | entrega |

As cinco formas que entregam por `require` com o **nome** `require` (`const { require: r } = m`, `get require()` que o devolve, `set require(v)` que o guarda, membro de enum `require` com inicializador, `interface Loader { require(id: string): unknown }` que o tipa) dão **1 problema cada** hoje (sonda sobre as cinco): acusadas só pelo nome ou pela desestruturação, como a linha diz. Falso positivo de uma regra que siga o apelido: `= module` (ligação de `module` a outro nome) em **0 linhas** de `web/src`, `web/tests`, `web/scripts` e `web/e2e`, fora do próprio arquivo de teste (regex `(=|,|\()\s*module\s*($|[,;)\]}])`); `require` como identificador só em `web/src/lib/lab/export-xlsx.ts`, fora do alcance do guardrail.

### Pontos (2), (3) e (4): reproduzem

| Id | Ponto da linha | Troca (cópia `work`, base) | Hoje, arquivo + `guardrails-sem-import` (45) |
|---|---|---|---|
| M2a | (2) `TEST-RF89-01` | no L10, `const { require: r } = rules` passa a `const { require: r } = rule#` | **vivo**, 0/45 |
| M2b | (2) | no L10, `porque a regra não lê de onde vem o valor` passa a `...o valo#` | **vivo**, 0/45 |
| M2c | (2) | no L10, `a ligação chamada require (const { require } = props)` passa a `...= prop#)` | **vivo**, 0/45 |
| M3a | (3) `TEST-RF89-02` | `assignmentTarget` sem `ts.isParenthesizedExpression(top.parent) \|\|` | **vivo**, 0/45 |
| M3b | (3) | `assignmentTarget` sem `\|\| ts.isForInStatement(parent)` (fica só `for-of`) | **vivo**, 0/45 |

(3), as testemunhas, plantadas com o texto exato das amostras propostas (`3e` e `3f`): `errorUseProblems` dá **1 problema cada** (`LOADER_PROBLEM`, na linha 2 e na 3); `tsc --noEmit` dá **TS2364** (3e) e **TS2491** (3f); o JavaScript emitido (ES2017 e ES2022): 3e dá **SyntaxError** no Node (`[({ require: box.r })] = [module]`); 3f **roda sem erro** e `box.r` fica `undefined`.

(4): `export class C { require(a: string): string; require(a: number): number; require(a: unknown) { return a } }` (sobrecarga sem corpo), `export abstract class C { abstract require(id: string): unknown }` e `export declare class C { require(id: string): unknown }`: **0 problemas** cada, como o método com corpo (`REL-FIX-089 AC3` l6). `export interface I { require(id: string): unknown }` e `export type T = { require(id: string): unknown }`: **1 problema** cada.

### Mutantes vizinhos, medidos (para a regra de parada)

- Da subida (`assignmentTarget` e a regra da propriedade, 10 trocas na cópia `work` e na `cand`): 9 morrem 1/45 ou mais, nos dois; **1 vivo nos dois**: trocar `(ts.isPropertyAssignment(top.parent) && top.parent.initializer === top)` por `(ts.isPropertyAssignment(top.parent))`, 0/45. Pela gramática o filho de uma `PropertyAssignment` que é objeto literal só pode ser o inicializador (o nome nunca é objeto literal), então a troca não muda a saída: **equivalente por leitura, não provado por execução**. Não é da linha; fica fora (regra de parada).
- Do comentário do L10 (2) (17 trechos amostrados na cópia `work`, cada um com a última letra trocada por `#`): **15 de 17 vivos** (0/45), 2 mortos (`get require(), set require(v)` e `REL-FIX-089, B-130`, que já são termos do `AC4`). A família "frase do L10 sem prova" é aberta; a story prova o que a linha pede, não o L10 (2) inteiro (D4).

### Divergências da linha B-141 do plano

1. A linha foi medida em `e3b035d` e `da1476b`; **tudo reproduz em `39f2df0`**: (1) as seis formas (0 problemas, `tsc` 0, `eslint` 0, entregam), (2) três mutantes vivos, (3) dois vivos, (4) a sobrecarga, o método abstrato e o de `declare class` passam. Sem número a trocar, só a suíte: **2714** hoje (a linha traz 2463 e 2459 de bases antigas).
2. A linha diz que o `for-in` "dá chaves"; medido: 3f **roda e deixa `box.r` sem valor** (a chave `a` não tem propriedade `require`). Mesmo sentido, dito pelo que se mediu.
3. O plano fala em "contar no `AC4` também esses trechos (ou o L10 (2) inteiro por trecho)": medido, o L10 (2) inteiro por trecho tem **15 de 17** frases vivas; a story escolhe a primeira alternativa mais um trecho novo (D4).
4. A linha trata quatro pontos como um item; a story entrega três e move o (1) (regra nova) para a B-173.

## Sobreposição com as linhas vizinhas (B-155, B-156 e B-161)

Lidas as três linhas do plano (`:202`, `:203` e `:207`) e a `REL-FIX-101`: **nenhum ponto da B-141 está coberto por elas, e a B-141 não repete nada delas**.

| Linha | O que cobre | Mesmo ponto da B-141? |
|---|---|---|
| B-155 | pacote em tipo de importação, expressão regular e texto JSX (regra da `REL-FIX-088`, L11) | não: é L11 e `RF88`, e é sobre o **nome do pacote**, não sobre o carregador por apelido |
| B-156 | pacote repassado a um ajudante do projeto (`load(pacote)`, L11) | não: o ajudante recebe o texto, o apelido de `module` entrega o **carregador** (L10 (2)) |
| B-161 | amostras de texto cru em `RF88_ARGS`, caminho por `node_modules` e `String.raw` (L11) | não: mesma família, outra regra e outro trecho |

**Fusão: nenhuma proposta** (nada se repete). O que existe é **colisão de texto no mesmo arquivo**: o L10 é a linha física `:17` e o L11 é a `:18`, **adjacentes**; B-155, B-156 e B-161 editam o L11 e a B-141 edita o L10. Conferido em repositório de teste: duas ramificações que mudam linhas vizinhas dão `CONFLICT (content)` no merge. Os demais trechos não se tocam (`RF88_ARGS` e `L11_TERMS` ficam a mais de dez linhas de `RF89_L10_TERMS`). Quem mesclar depois rebasa o L10 ou o L11 (o orquestrador); o `@dev` mede de novo o numstat após o rebase (D6).

## Valor

Três coisas que hoje qualquer refator desligaria sem a suíte notar passam a ter prova: três frases do L10 (2), a subida por parênteses e a subida por `for-in` (cinco mutantes vivos, ver adiante), e o comentário passa a dizer qual "assinatura de método" reprova. Não muda o que o guardrail aceita ou recusa: nenhum arquivo real de hoje muda de resultado. A forma que passa de verdade (o apelido de `module`) ganha linha própria (B-173), com as seis formas medidas.

## Tamanho: corte proposto (decisão do `@po`)

| Corte | Pontos | Natureza | Onde fica |
|---|---|---|---|
| **Agora, esta story (REL-FIX-106, B-141)** | (2), (3), (4) | só amostra, comentário e contagem; **nenhuma regra nova**; 5 mutantes vivos hoje (3 de comentário, 2 de código) e 2 de comentário que só existem com o texto novo | `REL-FIX-106` |
| **Linha nova B-173** | (1) | regra nova (seguir o apelido de `module`); só depois reduzir os custos do L10 (2); ou manter declarado | texto proposto abaixo |

Motivo: a linha já admite "ou seguem declarados" para (1). Seguir o apelido muda a regra e reabre o ataque de classe (as famílias de guardrail têm histórico de várias rodadas de gate, segundo o roteiro do orquestrador; não recontado aqui); caso real: 0 linhas hoje. Fazer (2), (3) e (4) é só amostra e contagem: nenhum mutante de código precisa de regra nova para morrer. Se o `@po` preferir fechar o (1) agora, é story própria (a B-141 já pedia isso como "só depois reduzir os custos").

**Recomendação por ponto, com o custo (falso positivo em edição legítima futura):**

| Ponto | Recomendação | Custo |
|---|---|---|
| (1) apelido de `module` | **manter declarado, linha B-173** (seguir o apelido só se o dono quiser) | uma regra que siga o apelido pode reprovar uso legítimo de `module` por outro nome; hoje 0 linhas, mas falso positivo possível; reduzir os custos do L10 (2) sem a regra abre burla (`get require()` que devolve o apelido) |
| (2) contagem | **contar 5 trechos a mais** (3 da linha, 1 do ponto (4), 1 da segunda frase editada) | uma edição legítima futura do L10 (2) que tire um desses trechos obriga a mexer no `AC4`; a alternativa "L10 (2) inteiro por trecho" tem 15 de 17 frases vivas hoje e é família aberta |
| (3) subida | **duas amostras acusadas** (3e e 3f) | nenhum: são strings no teste; o `tsc` as recusa e o Node não entrega, e o teste diz isso; a alternativa "declarar equivalente" deixa dois mutantes vivos sem prova |
| (4) assinatura de método | **dizer "em tipo (interface e tipo literal)"** e fixar o tipo literal por amostra (c6b) | nenhum; a alternativa "acusar também a sobrecarga" é regra nova e custo de falso positivo (método de classe legítimo chamado `require`) |

## Comportamento esperado

Nenhuma mudança de comportamento do guardrail nem do produto. `erros-nos-componentes.test.ts` **não ganha teste novo** (arquivo 42; suíte igual à base do `main` no momento, 2714 hoje); ganha **três amostras acusadas** (`3e`, `3f` no `AC1` da 089; `c6b` no `AC3` da 089, de 12 para 14 e de 9 para 10 fontes acusadas), **cinco trechos** na contagem do `AC4` da 089 (de 6 para 11) e **duas frases** do L10 (2) com "em tipo". Nenhuma asserção existente é removida ou afrouxada (ver AC5).

## Desenho

Texto aplicado em cópia (`cand`), diff contra a base: **+8 −2** (`git diff --no-index --numstat`); `tsc` 0; `eslint` 0; arquivo 45/45 (com `guardrails-sem-import`); suíte **2714/2714**, "Piso de cobertura: OK.". O diff exato é o do `@po`; o desenho do `@sm`, quatro trocas (cada trecho casa **uma** vez no arquivo, conferido na cópia):

1. L10 (linha `:17`), duas frases: `o nome require em assinatura de método, acessor (get require(), set require(v)) e membro de enum, porque` passa a `o nome require em assinatura de método em tipo (interface e tipo literal), acessor (get require(), set require(v)) e membro de enum, porque`; e `isentar o nome em assinatura de método, acessor ou membro de enum deixaria passar` passa a `isentar o nome em assinatura de método em tipo, acessor ou membro de enum deixaria passar`.
2. `RF89_L10_TERMS` (`:1885`): de 6 para 11 trechos, texto exato na seção "Amostras e frases".
3. `AC1` da 089: três linhas novas (um comentário e `3e`, `3f`) antes da `4a`.
4. `AC3` da 089: uma linha nova (`c6b`) antes da `c7`.

**Linhas removidas (+8 −2), cada uma endurece ou preserva:**

| Linha removida | Troca | Efeito |
|---|---|---|
| `:17` (L10) | só as duas frases de "assinatura de método" ganham "em tipo (…)"; nada sai do texto | **preserva** o que o comentário afirma e o torna mais exato; os `AC4` da 083, da 088 e da 089 seguem verdes (seus termos continuam no L10) |
| `:1885` (`RF89_L10_TERMS`) | a linha vira 3 (a mesma, mais duas) | **endurece**: superconjunto (os 6 trechos antigos ficam, mais 5); cada trecho novo aparece exatamente uma vez no L10 (conferido por script) |

## Critérios de Aceitação

Cada AC cita o subitem da linha B-141 ou o achado do gate de onde sai.

- **AC1 (B-141 (3); TEST-RF89-02).** `3e` e `3f` entram no `AC1` da 089 (`assertAccused` com `LOADER_PROBLEM`), texto exato na seção "Amostras e frases". Hoje (sonda, com a regra): **1 problema cada**, do `LOADER_PROBLEM`. Os mutantes M3a e M3b morrem (cada um, **1 de 45**, no `AC1` da 089).
- **AC2 (B-141 (2); TEST-RF89-01).** `RF89_L10_TERMS` passa a trazer `const { require: r } = rules`, `porque a regra não lê de onde vem o valor` e `a ligação chamada require (const { require } = props)`; cada trecho aparece **uma** vez no L10 (o `AC4` da 089 já exige). Os mutantes M2a, M2b e M2c morrem (**1 de 45** cada, no `AC4` da 089).
- **AC3 (B-141 (4); DOC-RF89-02).** O L10 (2) diz "assinatura de método em tipo (interface e tipo literal)" e "isentar o nome em assinatura de método em tipo"; os dois trechos entram em `RF89_L10_TERMS`; `c6b` fixa a assinatura em tipo literal como acusada (1 problema hoje, `LOADER_PROBLEM`). Os mutantes M4a e M4b (tirar `tipo literal` do primeiro trecho; tirar `em tipo` do segundo) morrem (**1 de 45**, no `AC4` da 089).
- **AC4 (B-141 (1); decisão do `@po`: B-173).** O apelido de `module` **não** entra: nenhuma regra muda, nenhuma amostra do apelido entra. As seis formas medidas e o texto do plano ficam na linha B-173 (seção "Textos propostos para o plano"). Se o `@po` mandar declarar o (1) no L10 (D3), este AC é trocado por: o L10 (2) diz que o apelido passa, com ponteiro para a B-173, e uma amostra limpa no `AC3` da 089 fixa as formas.
- **AC5 (nenhum teste afrouxado).** `grep -c '^test('` do arquivo **42 antes e depois**; os 42 nomes iguais e na mesma ordem; nenhum `.skip(`, `.todo(` nem `.only(`; todas as linhas de `assertAccused` e `assertClean` existentes iguais (só **crescem**: fontes acusadas do `AC1` da 089 de 12 para 14, do `AC3` de 9 para 10); `RF89_L10_TERMS` de 6 para 11 (os 6 antigos intactos e na mesma ordem); a única asserção cujo conjunto de entrada muda é o `AC4` da 089, **mais forte** (superconjunto de termos); `REL-FIX-083 AC4` e `REL-FIX-088 AC4` verdes sem edição de asserção.
- **AC6.** Arquivos reais de hoje passando sem edição: `web/src`, `web/package.json` e os dois `package-lock.json` sem diff; `REL-FIX-027 AC8/AC10` (a varredura real) verde; `guardrails-sem-import` verde.
- **AC7 (gate).** `npm run lint`, `npm run typecheck` e `npm test` verdes da raiz; suíte **base + 0** (2714 sobre `39f2df0`; no CI vale a base do `main` no momento, mais 0; nenhum teste novo); "Piso de cobertura: OK."; `npm run check:migrations` verde. `git diff --name-only` contra `39f2df0`: o arquivo de teste e a story; `web/src` e `.github/` sem diff.
- **AC8 (higiene).** Dados sintéticos, sem PII; nenhum caractere invisível literal no arquivo nem na story (varredura Unicode Cf, Zs fora do espaço comum, e CR).

## Amostras e frases

### Diff do teste (texto aplicado em `cand`; o `@po` fixa o texto exato)

Troca 2, letra a letra (a linha `:1885` vira três):

```ts
const RF89_L10_TERMS = ['espalhamento de array ou de objeto', 'const m = module; const { require: r } = m', 'set require(v)', 'get require() que o devolve', 'REL-FIX-089', 'B-130',
  'const { require: r } = rules', 'porque a regra não lê de onde vem o valor', 'a ligação chamada require (const { require } = props)', 'assinatura de método em tipo (interface e tipo literal)',
  'isentar o nome em assinatura de método em tipo, acessor ou membro de enum']
```

Troca 3, antes da linha `4a` do `AC1` da 089 (dentro da lista de `assertAccused`):

```ts
    // 3e e 3f: o `tsc` recusa as duas (TS2364 e TS2491) e o Node não entrega o carregador (3e dá SyntaxError; 3f roda e deixa box.r sem valor); acusadas mesmo assim, como as irmãs 3a a 3d.
    ['3e [({ require: box.r })] = [module]', RF41_MODULE, `${RF89_BOX};[({ require: box.r })] = [module]\nexport const m = box.r?.(${RF89_PKG})\n`],
    ['3f for ({ require: box.r } in o)', RF41_MODULE, `${RF89_BOX}const o = { a: 1 }\nfor ({ require: box.r } in o) break\nexport const m = box.r?.(${RF89_PKG})\n`],
```

Troca 4, antes da linha `c7` do `AC3` da 089 (dentro de `assertAccused`):

```ts
    ['c6b assinatura de método require(campo) em tipo literal', RF41_MODULE, 'export type Regras = { require(campo: string): boolean }\n'],
```

Texto de 3e e 3f como o guardrail lê (`RF89_BOX` é `const box: { r?: (id: string) => unknown } = {}` com quebra de linha e `RF89_PKG` é `'react-error-boundary'`):

```text
3e: const box: { r?: (id: string) => unknown } = {}
    ;[({ require: box.r })] = [module]
    export const m = box.r?.('react-error-boundary')
3f: const box: { r?: (id: string) => unknown } = {}
    const o = { a: 1 }
    for ({ require: box.r } in o) break
    export const m = box.r?.('react-error-boundary')
```

### Frases de comentário (rascunho para o `@po` fixar o texto exato; cada uma conferida por execução)

| # | Onde | Frase (rascunho) | Verdade conferida por |
|---|---|---|---|
| F1 | comentário antes de `3e` (no `AC1` da 089) | `3e e 3f: o `tsc` recusa as duas (TS2364 e TS2491) e o Node não entrega o carregador (3e dá SyntaxError; 3f roda e deixa box.r sem valor); acusadas mesmo assim, como as irmãs 3a a 3d.` | plantio com o texto exato das duas: `tsc --noEmit` dá TS2364 (3e) e TS2491 (3f); o JavaScript emitido (ES2017 e ES2022): 3e `SyntaxError`, 3f sai com código 0 e `m` fica `undefined`; as duas dão 1 problema do `LOADER_PROBLEM` na sonda |
| F2 | L10 (2), custos aceitos | `o nome require em assinatura de método em tipo (interface e tipo literal), acessor (get require(), set require(v)) e membro de enum` | `c6` (interface) e `c6b` (tipo literal): 1 problema cada; sonda: interface e tipo literal com `require(id: string): unknown` dão 1 problema |
| F3 | L10 (2), o motivo dos custos | `isentar o nome em assinatura de método em tipo, acessor ou membro de enum deixaria passar uma forma que entrega o carregador pelo apelido de module (get require() que o devolve)` | a forma de `get require()` que devolve o apelido passa se o nome for isento (1d e 1e do `AC1` da 089 só caem pelo nome); medida pela `REL-FIX-089` e reconferida: `get require()` e a interface dão 1 problema cada, só pelo nome |
| F4 | `RF89_L10_TERMS` | sem mudança no comentário `/** Trechos que o L10 (2) tem de trazer (cada um aparece uma vez no L10). */` | os 11 trechos aparecem exatamente uma vez no L10 (script sobre o cabeçalho de `cand`) |
| F5 | rótulo de `c6b` | `c6b assinatura de método require(campo) em tipo literal` | executado: 1 problema |

Nenhuma frase usa "todo", "sempre" nem "nenhum" (rascunho conferido por busca).

### Mutantes que `@dev` e `@qa` devem matar

Aplicar sobre a base (cópia `work`) para ver o vivo e sobre o arquivo com as trocas (`cand`) para ver o morto, um por vez; as trocas de L10 casam dentro do cabeçalho (primeira ocorrência), a de código casa uma vez. Arquivo mais `guardrails-sem-import`, **45 testes**:

| Id | Troca | Hoje (base) | Com a story | Quem mata |
|---|---|---|---|---|
| M2a | no L10, `const { require: r } = rules` com o último `s` trocado por `#` | **vivo**, 0/45 | **1/45** | `AC4` da 089 (termo novo) |
| M2b | no L10, `porque a regra não lê de onde vem o valor` com o último `r` trocado por `#` | **vivo**, 0/45 | **1/45** | `AC4` da 089 (termo novo) |
| M2c | no L10, `a ligação chamada require (const { require } = props)` com o `s` de `props` trocado por `#` | **vivo**, 0/45 | **1/45** | `AC4` da 089 (termo novo) |
| M3a | `assignmentTarget` sem `ts.isParenthesizedExpression(top.parent) \|\|` | **vivo**, 0/45 | **1/45** | `AC1` da 089 (`3e`) |
| M3b | `assignmentTarget` sem `\|\| ts.isForInStatement(parent)` (só `for-of`) | **vivo**, 0/45 | **1/45** | `AC1` da 089 (`3f`) |
| M4a | no L10, `tipo literal` do primeiro trecho com o último `l` trocado por `#` | não existe | **1/45** | `AC4` da 089 |
| M4b | no L10, `em tipo` da segunda frase com o último `o` trocado por `#` | não existe | **1/45** | `AC4` da 089 |

Sem mutante de código que a `c6b` mate sozinha (a regra do nome `require` em assinatura é uma só; interface e tipo literal passam pelo mesmo caminho); `c6b` fixa a frase F2.

### Regra de parada do gate (proposta do `@sm`; a fixada é a da seção "Validação do `@po`")

Proposta: o gate para quando, na cabeça, (a) os 7 mutantes acima morrem (1/45 cada) e os 5 vivos hoje (M2a a M2c, M3a, M3b) estavam vivos na base, (b) o diff só tem as quatro trocas (numstat `8 2` sobre `39f2df0`, ou o do rebase, D6), (c) os 42 testes e a contagem "base + 0" não mudam, (d) nenhuma frase F1 a F3 é falsa por execução e (e) `lint`, `typecheck` e `test` ficam verdes. **Não reabrem esta story**: burla da classe (forma do carregador que passe) e frase do L10 (2) fora dos 11 trechos contados com mutante vivo (15 de 17 amostradas hoje) e o mutante equivalente da subida (`initializer === top`): vão para a B-173 ou ficam registrados no gate. Frase falsa por execução volta ao `@dev` uma vez.

## Textos propostos para o plano (o `@sm` não edita o plano; uma linha física cada, 7 barras)

Linha nova, texto fixado pelo `@po` (a B-173 entra no plano no mesmo PR da B-141, D5; a **B-165 não é proposta**):

```text
| B-173 | Guardrail `web/tests/unit/guardrails/erros-nos-componentes.test.ts` depois da `REL-FIX-106` (B-141), só teste: o carregador obtido por um apelido de `module` passa no guardrail; no L10 (2) aparece só como ".require como valor em outro receptor" e, no custo, como `const m = module; const { require: r } = m`. Medido pelo `@sm` da B-141 em cópia de `39f2df0` (plantio em `src/components/zz/` com `tsc --noEmit` 0 e `eslint` 0, JavaScript em CommonJS com alvos ES2017 e ES2022 entregando o módulo, `errorUseProblems` com 0 problemas em cada): `const m = module; const load = m.require.bind(m)` e `load(pacote)`; `m.require.call(m, pacote)`; o mesmo apelido dentro de um método, de um `set` de outro nome e de um membro de enum de outro nome; e numa propriedade `require: (id: string) => unknown`. É por ele que o L10 (2) mantém reprovados, como custo, a desestruturação de `require` de qualquer objeto e o nome `require` em assinatura de método em tipo, acessor e membro de enum: isentá-los deixaria passar `const { require: r } = m`, `get require()` que o devolve e a interface que o tipa (1 problema cada hoje, só pelo nome; reconferido pelo `@po` da B-141: `get require()` que devolve o apelido dá 1 e o mesmo acessor com outro nome dá 0). Caso real hoje: 0 (`= module` em 0 linhas de `web/src`, `web/tests`, `web/scripts` e `web/e2e`, fora do arquivo de teste; medido pelo `@sm`). Conserto candidato: seguir o apelido no arquivo (`const m = module`, sem reatribuição) e tratar `m` como `module` no receptor e na desestruturação, e só depois reduzir os custos do L10 (2); ou manter declarado, com as formas medidas como amostra limpa no `REL-FIX-089 AC3` e a frase do L10 (2) dizendo que passam. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-141 (REL-FIX-106) | 0,1 d (palpite, não medido) | `const m = module` com `m.require` como valor e `const { require: r } = m` reprovam, ou seguem declarados no L10 (2) com amostra limpa; se algum custo do L10 (2) for reduzido, as formas que entregam o carregador pelo apelido seguem acusadas; zero ocorrências no código de hoje, sem exceção nova; sem teste existente afrouxado; `lint`, `typecheck` e `test` verdes |
```

Prefixo fixado pelo `@po` para a linha B-141 (o orquestrador o põe antes do texto atual, que segue sem edição; a linha completa, numa linha física com 7 barras, está em `/tmp/claude-0/s/944647417887/scratchpad/po-b141/plano-linhas.txt`, fora do repositório):

```text
| B-141 | **Implementada pela REL-FIX-106 nos pontos (2), (3) e (4)** (PR {PR}, merge {merge}, CI do PR {CI}; story `REL-FIX-106`; corte do `@po`: entram (2), (3) e (4); o (1) segue declarado no L10 (2), como o critério desta linha admite, e a regra que seguiria o apelido passa para a B-173; mudam só `web/tests/unit/guardrails/erros-nos-componentes.test.ts` (+8 −2 sobre `39f2df0`; vale o numstat do `@dev` depois de rebase) e a story; `web/src` sem diff; sem teste novo (arquivo 42, suíte igual à base do `main` mais 0); o `AC4` da `REL-FIX-089` passa de 6 para 11 trechos do L10 (2), `3e` e `3f` entram no `AC1` e `c6b` no `AC3` da 089; os 5 mutantes vivos na base (M2a a M2c, M3a, M3b) morrem 1/45 cada, e os 2 de comentário do texto novo (M4a, M4b) também; a troca `initializer === top` da subida segue viva e equivalente só por leitura, registrada no gate). Texto original da linha: (continua com o texto atual da linha, sem edição)
```

Conferido por script: a linha `| B-173 |` tem **7 barras**, uma linha física, sem barra dentro do texto; o prefixo da `| B-141 |` tem 2 barras (as de abertura) e **não tem barra no texto**, de modo que a linha completa, com o texto original depois dele, segue com 7.

## Tarefas

- [x] `@po` valida o corte (D1 a D7), fixa o texto exato das frases F1 a F3 e a regra de parada (seção "Validação do `@po`").
- [x] `@dev` escreve primeiro as amostras `3e`, `3f` e `c6b` e os 5 termos novos, e mede o vermelho: M3a e M3b vivos sem as amostras, M2a a M2c vivos sem os termos; depois mede os 7 mortos com o texto.
- [x] `@dev` aplica as quatro trocas do diff (sem teste novo; arquivo 42, suíte base + 0).
- [x] `@dev` mede os 7 mutantes da tabela (falhas/total por mutante) e roda `lint`, `typecheck`, `test` e `check:migrations` da raiz.
- [x] `@dev` confere F1 a F3 por execução (plantio e sonda) e atualiza a File List.
- [ ] Orquestrador refaz o numstat depois do rebase, se as linhas B-155, B-156 ou B-161 entrarem primeiro (D6).

## Riscos

- **Colisão com B-155, B-156 e B-161** no L10/L11 (linhas `:17` e `:18`, adjacentes): conflito de merge, não de comportamento; rebase do orquestrador (D6).
- **Contagem por trecho fraca ou frágil**: cada trecho novo é "exatamente uma vez" (o `AC4` da 089 já exige); uma edição legítima futura do L10 que reescreva um desses trechos obriga a mexer no teste (é o preço de provar o comentário; D4).
- **Família de comentário aberta**: 15 de 17 frases do L10 (2) amostradas estão vivas; o gate pode achar outra e pedir mais um termo. A regra de parada a registra sem reabrir a story.
- **Mutante equivalente da subida** (`initializer === top`): vivo nos dois, não é da linha; o gate pode listá-lo; a regra de parada o cobre.
- **Ponteiro `B-173`** só existe se o plano ganhar a linha; nenhum comentário novo cita o número (nenhuma frase F1 a F3 aponta linha do plano), então a story não depende dele (D5).

## Fora de escopo

- Seguir o apelido de `module` (ponto (1)) ou reduzir os custos do L10 (2): B-173.
- Acusar a sobrecarga sem corpo, o método abstrato ou o método de `declare class` chamados `require` (D3): regra nova com falso positivo possível.
- O mutante equivalente da subida e as demais frases do L10 (2) vivas: regra de parada.
- Mexer em `web/src`, em outro guardrail, em `.github/` ou no L11 (linha das B-155, B-156 e B-161).

## Não conferido

- **CI** e Node 22.18.0 do CI (aqui v22.23.5); CodeRabbit (só no WSL do dono).
- **Turbopack**/`next build` sobre as formas plantadas: só `tsc`, `eslint` e Node (CommonJS emitido pelo `tsc`).
- Que a troca `(ts.isPropertyAssignment(top.parent))` seja equivalente: é leitura da gramática, sem prova por execução.
- As 15 frases vivas do L10 (2): amostra de 17 trocas, não o L10 inteiro.
- Cópia `work` e `cand` com `node_modules` por link e máquina compartilhada: tempos não valem como medida.
- Estimativa de 0,1 d (palpite do plano).
- `eslint` sobre os arquivos plantados com `3e` e `3f`: **não medido pelo `@sm`**; medido depois pelo `@po` (ver "Validação do `@po`": `eslint` 0 nas 30 amostras da 089 plantadas).

## Decisões abertas para o `@po`

| # | Decisão | Proposta do `@sm` | Motivo |
|---|---|---|---|
| D1 | Corte: o que entra | **(2), (3) e (4)** agora; (1) na B-173 | (1) é regra nova e reabre ataque de classe; os outros três são só amostra e contagem, com 5 mutantes vivos hoje |
| D2 | (3): amostras ou declarar equivalente | **amostras** `3e` e `3f` acusadas, com a frase F1 | a linha admite as duas; as amostras matam M3a e M3b por 2 linhas, e a regra não depende do `typecheck` (o `typecheck` pode mudar) |
| D3 | (4): só dizer "em tipo" ou também fixar o que passa | **só "em tipo (interface e tipo literal)"** mais `c6b`; declarar que o método de classe passa (frase no L10 mais amostra limpa) fica de fora | menos frases novas para o gate provar; o `AC3` l6 já mostra que o método de classe com corpo passa; a sobrecarga, o abstrato e o de `declare class` passam hoje (0 problemas medidos) e podem entrar com 3 amostras se o `@po` quiser |
| D4 | (2): quantos trechos contar | **os 3 da linha mais 2 do ponto (4)** (5 novos) | a linha pede os 3; os 2 do ponto (4) evitam criar frase nova sem prova; o L10 (2) inteiro por trecho tem 15 de 17 frases vivas e é família aberta |
| D5 | Linhas novas do plano | **B-173** com o texto acima; **B-165 não** | o (1) é o único ponto que sai; o resto cabe na story; nenhum comentário novo aponta linha do plano |
| D6 | Ordem de merge e rebase | **uma story por vez**; quem entrar depois rebasa o L10/L11 e o `@dev` mede de novo o numstat | o L10 e o L11 são linhas físicas vizinhas (`:17` e `:18`): conflito de merge confirmado em repositório de teste |
| D7 | Frases e regra de parada | **fixar F1 a F3** e a regra de parada proposta | pedido do orquestrador: texto exato e regra de parada para o gate |

## Invariantes respeitados

Só teste e comentário de teste. Nada em `web/src`, `.github/`, `supabase/`, `.aiox-core/` nem `.claude/CLAUDE.md`. Sem PII (amostras sintéticas). Sem service role, sem cron, sem produção. Migrations intactas. Artigo IV: cada AC rastreia a um subitem da B-141 ou a um achado `TEST-RF89-0x` / `DOC-RF89-02`; as frases que vão para o `main` são verdadeiras por execução (tabela F1 a F5).

## File List

- `web/tests/unit/guardrails/erros-nos-componentes.test.ts` (as quatro trocas do diff: duas frases do L10, a lista `RF89_L10_TERMS`, as amostras `3e` e `3f` e a amostra `c6b`; nenhum teste novo)
- `docs/stories/REL-FIX-106.guardrail-dos-componentes-contagem-do-l10-amostras-da-subida-por-parenteses-e-for-in-e-assinatura-de-metodo-em-tipo-so-teste.md` (esta story)

Previsto pelo `@sm`: `git diff --numstat 39f2df0` no arquivo de teste dá `8 2` (medido na cópia `cand`); nenhum outro arquivo de código.

Medido pelo `@dev` na árvore depois do `git apply`: `git diff --numstat 39f2df0` no arquivo de teste dá `8 2`; nenhum outro arquivo de código.

## Validação do `@sm` (`story-draft-checklist`)

| Seção | Resultado | Nota |
|---|---|---|
| 1. Meta e contexto | PASS | meta, origem (B-141, `TEST-RF89-01`, `TEST-RF89-02`, `DOC-RF89-02`), dependência (B-130 no `main`) e valor claros |
| 2. Guia técnico | PASS | arquivo, linhas, trocas e mutantes medidos em cópia |
| 3. Referências | PASS | plano `:191`, `:202`, `:203` e `:207`, gate da 089, L10 `:17`, `assignmentTarget` `:467`, `AC4` `:1948` conferidos na cabeça |
| 4. Auto-contenção | PARTIAL | corte, D3 e D4 e o texto exato das frases são decisão do `@po` |
| 5. Testabilidade | PASS | cada AC com mutante e números medidos (7 mutantes: 5 vivos hoje e mortos com o texto; M4a e M4b só existem com ele) |

Resultado: **READY para o `@po`** (GO condicionado a D1 a D7). Hash e contagens só de saída de comando desta sessão.

## Validação do `@po` (Pax, 2026-12-15)

**Veredito: GO, 10/10.** Conferido por execução em cópias `git archive` de `1bea6dd` fora da árvore (`/tmp/claude-0/s/944647417887/scratchpad/po-b141/`: `base`, `cand` com o diff abaixo, `plant` com as amostras plantadas), `node_modules` por link só nas cópias, Node v22.23.5. Ferramentas do `@po` escritas à parte (não reaproveitam as do `@sm`).

### Checklist de 10 pontos

| # | Ponto | Resultado | Evidência |
|---|---|---|---|
| 1 | Título claro | PASS | diz o arquivo, os três pontos e "só teste" |
| 2 | Descrição completa | PASS | "Problema" em linguagem simples e no código, com linhas da cabeça |
| 3 | ACs testáveis | PASS | AC1 a AC3 com mutante e número; reproduzidos (tabela abaixo) |
| 4 | Escopo dentro/fora | PASS | "Tamanho", "Fora de escopo"; (1) vai para a B-173 |
| 5 | Dependências | PASS | B-130 no `main`; colisão com B-155, B-156 e B-161 no L10/L11 (D6) |
| 6 | Estimativa | PASS | 0,1 d, dita como palpite |
| 7 | Valor | PASS | 5 mutantes vivos na base passam a morrer |
| 8 | Riscos | PASS | colisão, família de comentário aberta, mutante equivalente |
| 9 | Definição de pronto | PASS | AC5 a AC8 e a regra de parada abaixo |
| 10 | Alinhamento com o plano | PASS | cada AC rastreia a B-141 (2), (3), (4) ou a `TEST-RF89-01`, `TEST-RF89-02`, `DOC-RF89-02`; o critério da B-141 admite "seguem declarados" para o (1), e o L10 (2) já o declara (".require como valor em outro receptor") |

### Decisões D1 a D7

| # | Decisão do `@po` | Motivo |
|---|---|---|
| D1 | **Aceito o corte**: (2), (3) e (4) agora; (1) segue declarado no L10 (2) e a regra que seguiria o apelido vai para a B-173 | o (1) pede regra nova; o critério da B-141 se cumpre por "seguem declarados" sem mudar texto; as seis formas do apelido dão 0 problemas na base (sonda do `@po`), então nada piora |
| D2 | **Amostras `3e` e `3f`**, com a frase F1 | o guardrail lê a árvore sintática do TypeScript, sem checagem de tipos; amostra que o `tsc` recusa já tem precedente no mesmo teste: a vizinha `4c` dá **TS2501** duas vezes (plantio do `@po`) e está no `AC1` da 089 desde o commit `c686af2` (B-130, `git log -S`); as 30 amostras da 089 plantadas dão `tsc` só em `3e` (TS2364), `3f` (TS2491) e `4c` (TS2501 x2), e `eslint` 0. Declarar equivalente deixaria dois mutantes vivos; a amostra é mais forte e a F1 diz que não compila |
| D3 | **Só "em tipo (interface e tipo literal)" mais `c6b`**; sem frase nem amostra para a sobrecarga, o abstrato e o `declare class` | o texto passa a dizer o que reprova (critério da B-141 (4)); sonda do `@po`: sobrecarga 0, abstrato 0, `declare class` 0, método de classe 0, interface 1, tipo literal 1; uma frase sobre o que passa seria uma frase nova sem termo contado. O comentário acima de `c6` ("O nome require em assinatura de método, acessor e membro de enum segue reprovando") fica como está: "assinatura de método" ali é a `MethodSignature` do TypeScript, que só existe em tipo, e a frase é verdadeira |
| D4 | **5 trechos novos** (6 para 11) | os 3 da linha e os 2 trechos novos do (4); conferido: os 11 aparecem 1 vez cada no L10 da cópia `cand`, e os 6 antigos ficam intactos e na mesma ordem |
| D5 | **B-173 entra no mesmo PR; B-165 sem uso**; ponteiro em comentário: o diff não cita B-173 nem outra linha do plano | regra do orquestrador: ponteiro só para linha que exista ou entre no mesmo PR; aqui não há ponteiro, e a B-173 entra junto |
| D6 | **Uma story por vez**; quem entrar depois rebasa o L10 ou o L11; o `@dev` refaz o numstat e o `@qa` aplica a regra de parada sobre o numstat do rebase | linhas físicas `:17` e `:18` vizinhas (conflito confirmado pelo `@sm`; não reproduzido pelo `@po`) |
| D7 | **F1 a F3 fixadas como estão no diff** (texto do `@sm`, sem troca) e a regra de parada abaixo | cada frase conferida por execução (tabela F) |

**As duas linhas removidas (−2):** `:17` (L10) só **ganha** texto, duas inserções (`" em tipo (interface e tipo literal)"` e `" em tipo"`; conferido por `difflib` sobre a linha da base e da `cand`), então **preserva** tudo o que dizia e os `AC4` da 083, 088 e 089 seguem verdes; `:1885` (`RF89_L10_TERMS`) vira um **superconjunto** (6 antigos na mesma ordem, mais 5), então **endurece**. Afora essas duas, as linhas da base seguem iguais na `cand` (script). Nenhum teste afrouxa: 42 nomes de `test(` iguais e na mesma ordem (`diff` dos `grep '^test('`), 0 `.skip(`/`.todo(`/`.only(`.

### Frases, reconferidas por execução

| # | Frase | Execução do `@po` | Resultado |
|---|---|---|---|
| F1 | comentário antes de `3e` | plantio das amostras do `AC1` da 089 na cópia `plant`: `tsc --noEmit` dá TS2364 (`3e`) e TS2491 (`3f`); JavaScript emitido por `tsc --module commonjs`, alvos ES2017 e ES2022: `3e` dá `SyntaxError: Invalid destructuring assignment target`, `3f` carrega sem erro e `m` fica `undefined`; controle `3a` chama o carregador (`MODULE_NOT_FOUND` do pacote, fora do `node_modules`) | verdadeira |
| F2 | "assinatura de método em tipo (interface e tipo literal), acessor (...) e membro de enum" no L10 (2) | sonda `errorUseProblems`: interface 1, tipo literal 1; `c6` e `c6b` verdes no arquivo | verdadeira |
| F3 | "isentar o nome em assinatura de método em tipo, acessor ou membro de enum deixaria passar uma forma que entrega o carregador pelo apelido de module (get require() que o devolve)" | sonda: `get require()` que devolve o apelido dá 1; o mesmo acessor chamado `go` dá 0; interface `Loader` que tipa o apelido dá 1 | verdadeira |

### Mutantes, rodados pelo `@po` (arquivo mais `guardrails-sem-import`, 45 testes; troca no cabeçalho para L10, casamento único no arquivo para código)

| Id | Base (`1bea6dd`) | `cand` (com o diff) | Teste que falha |
|---|---|---|---|
| M2a | 0/45 (vivo) | 1/45 | `REL-FIX-089 AC4` |
| M2b | 0/45 (vivo) | 1/45 | `REL-FIX-089 AC4` |
| M2c | 0/45 (vivo) | 1/45 | `REL-FIX-089 AC4` |
| M3a | 0/45 (vivo) | 1/45 | `REL-FIX-089 AC1` |
| M3b | 0/45 (vivo) | 1/45 | `REL-FIX-089 AC1` |
| M4a | não se aplica (trecho casa 0 vezes no cabeçalho) | 1/45 | `REL-FIX-089 AC4` |
| M4b | não se aplica (trecho casa 0 vezes no cabeçalho) | 1/45 | `REL-FIX-089 AC4` |
| `initializer === top` removido | 0/45 (vivo) | 0/45 (vivo) | nenhum |

Sem mutante: 45/45 nas duas cópias. O `initializer === top`: equivalente **por leitura** (filho de `PropertyAssignment` que não é o `initializer` só pode ser nome de propriedade); apoio por execução, não prova: varredura de 487 arquivos `.ts`/`.tsx`/`.js`/`.mjs`/`.cjs` de `web/src`, `web/tests` e `web/scripts` encontrou como filho não-`initializer` só `Identifier`, `StringLiteral`, `ComputedPropertyName` e literal numérico.

### Gate na cópia `cand`

`npm run lint` 0, `npm run typecheck` 0, `npm test` **2714/2714** contra **2714** da base (**base + 0**), "Piso de cobertura: OK." nas duas, `npm run check:migrations` PASS (45). Varredura de invisíveis (Cf, Zs fora de U+0020, CR) no arquivo da `cand` e na story: 0.

### Texto exato

Diff: `/tmp/claude-0/s/944647417887/scratchpad/po-b141/REL-FIX-106.diff` (SHA-256 `b974a01c528411d2fe8749eab7302b177553664e8413af225e9358631af7f3fa`), `git apply --check` limpo sobre `1bea6dd`, numstat `8 2`. Arquivo resultante (`git apply` numa cópia nova): SHA-256 `c58ca09a379f026006fb1409e9d9237f8e2365b660bb348ef902108fd2c2795f`, igual ao da cópia `cand` do `@sm`. As linhas novas do diff não trazem "todo", "sempre" nem "nenhum" (busca por palavra).

### Regra de parada do gate do `@qa`

1. **Confere (e para se tudo passar):** numstat do arquivo de teste `8 2` sobre `39f2df0` (ou o do rebase, D6) e SHA-256 do arquivo igual a `c58ca09a…2795f` sem rebase; os 7 mutantes (M2a a M2c, M3a, M3b, M4a, M4b) a 1/45 na cabeça e M2a a M2c, M3a, M3b a 0/45 na base; 42 nomes de `test(` iguais; F1 a F3 verdadeiras por execução; `lint`, `typecheck`, `test` (base + 0, "Piso de cobertura: OK.") e `check:migrations` verdes; `git diff --name-only 39f2df0` com o arquivo de teste, a story e, se o orquestrador já a pôs, a linha do plano.
2. **Vira linha nova, sem iteração:** forma que entregue o carregador e passe no guardrail (burla de classe; vai à B-173 se for pelo apelido de `module`, senão linha nova); frase do L10 (2) fora dos 11 trechos com mutante vivo; o mutante `initializer === top`; amostra nova que o `@qa` sugira para outra subida já coberta; o comentário acima de `c6` (D3).
3. **Itera (volta ao `@dev`):** frase F1, F2 ou F3 falsa por execução; um dos 7 mutantes vivo na cabeça; teste existente afrouxado (nome, asserção ou termo antigo removido); diff fora do arquivo de teste e da story (salvo a linha do plano); gate vermelho.
4. **Máximo de iterações: 1.** Se a segunda rodada do `@qa` ainda achar item do passo 3, o gate fica FAIL e volta ao orquestrador, sem terceira rodada.

### Não conferido pelo `@po`

- CI e Node 22.18.0 do CI (aqui v22.23.5); CodeRabbit.
- O conflito de merge entre L10 e L11 (D6): **não reproduzido**.
- Das seis formas do apelido (ponto (1), B-173): `errorUseProblems` 0 em cada **reproduzido**; `tsc` 0, `eslint` 0 e entrega no Node: **não reproduzido** (número do `@sm`).
- `= module` em 0 linhas e `require` como identificador só em `export-xlsx.ts`: **não reproduzido**.
- Os 15 de 17 trechos vivos do L10 (2) e os 10 mutantes vizinhos da subida: **não reproduzido** (o `@po` rodou só o `initializer === top`).
- Equivalência do `initializer === top`: leitura mais varredura, sem prova.
- `next build`/Turbopack sobre as amostras plantadas.
- O `@po` não aplicou o diff na árvore (cabe ao `@dev`).

## Registro do `@dev`

Dex (`@dev`), 2026-12-15, modo YOLO, worktree `wt-b141`, branch `local/b141` sobre `419b7d2`. Cópias `git archive` fora da árvore em `/tmp/claude-0/s/944647417887/scratchpad/dev-b141/` (`base` = `419b7d2`; `cand` = `419b7d2` mais o diff), cada uma com `web/node_modules` por link; Node v22.23.5. Nenhum link nem arquivo de experimento na árvore.

| Passo | Resultado medido |
|---|---|
| SHA-256 do diff do `@po` | `b974a01c528411d2fe8749eab7302b177553664e8413af225e9358631af7f3fa` (confere) |
| `git apply` na raiz | OK (`--check` limpo); `git diff --numstat` e `git diff --numstat 39f2df0`: `8 2` só no arquivo de teste |
| SHA-256 do arquivo resultante | `c58ca09a379f026006fb1409e9d9237f8e2365b660bb348ef902108fd2c2795f` (confere); base `0ca63693…` |
| Testes do arquivo | `grep -c '^test('` 42 antes e 42 depois; os 42 nomes iguais e na mesma ordem (`diff` vazio); 0 `.skip(`/`.todo(`/`.only(`; linhas com `assertAccused`/`assertClean` iguais (`diff` vazio); arquivo mais `guardrails-sem-import` 45/45 na `base` e na `cand` |
| `npm test` | `base` 2714/2714 e `cand` 2714/2714, 0 falhas, "Piso de cobertura: OK." nas duas (base + 0) |
| `npm run lint` / `npm run typecheck` (`cand`) | exit 0 / exit 0 |
| `npm run check:migrations` (`cand`) | exit 0, "Migration integrity PASS: 45 active file(s)" |
| Vermelho na `base` (sem o diff) | M2a, M2b, M2c, M3a, M3b vivos, 0/45 cada; M4a e M4b não se aplicam (0 casamentos no L10) |
| Mutantes com o diff (`cand`) | 7 de 7 mortos, 1/45 cada: M2a, M2b, M2c, M4a, M4b no `REL-FIX-089 AC4`; M3a, M3b no `REL-FIX-089 AC1` |
| F1 (plantio na cópia, `tsc` 0 `--module commonjs --target es2022`) | `3e`: TS2364 e, no Node, `SyntaxError: Invalid destructuring assignment target`; `3f`: TS2491 e, no Node, roda com `m` `undefined`; controle `3a`: `MODULE_NOT_FOUND` (chama o carregador) |
| F2 / F3 | `c6`, `c6b`, `1d` e `1e` verdes no arquivo (acusadas com `LOADER_PROBLEM`) |
| Caracteres invisíveis (Cf, Zs fora de U+0020, CR) | 0 no arquivo de teste e 0 na story |

Script dos mutantes: `/tmp/claude-0/s/944647417887/scratchpad/dev-b141-tools/mut.py` (L10: troca a primeira ocorrência dentro da linha `// L10.`; código: troca que casa exatamente uma vez no arquivo; restaura o arquivo no fim; SHA-256 conferido depois).

**Desvios:** nenhum no texto do diff.

**Não conferido pelo `@dev`:** a parte contrafactual da F3 (isentar o nome deixaria passar) por mutante de código; o mutante `initializer === top`; CI (Node 22.18.0); CodeRabbit (só no WSL do dono); conflito com B-155, B-156 e B-161 (D6).

## QA Results

**Gate: CONCERNS (não bloqueante, iteração 0, sem retorno ao `@dev`).** Quinn (`@qa`), 2026-12-15, cabeça `db62526`, base `39f2df0`. Arquivo de gate: `docs/qa/gates/REL-FIX-106-guardrail-dos-componentes-contagem-do-l10-amostras-da-subida-por-parenteses-e-for-in-e-assinatura-de-metodo-em-tipo-so-teste.yml`. Cópias `git archive` em `/tmp/claude-0/s/944647417887/scratchpad/qa-b141/`, ferramentas próprias em `/tmp/claude-0/s/944647417887/scratchpad/qa-b141-tools/` (nenhum script de outro agente reaproveitado); Node v22.23.5.

**Regra de parada do `@po`, passo 1 (conferido por execução):**

| Item | Medido pelo `@qa` |
|---|---|
| SHA-256 do arquivo de teste | `c58ca09a379f026006fb1409e9d9237f8e2365b660bb348ef902108fd2c2795f` (igual ao fixado) |
| numstat sobre `39f2df0` | arquivo de teste `8 2`, story `417 0`; `web/src`, `.github/`, `supabase/`, `.aiox-core/`, `.claude/` sem diff |
| Testes do arquivo | 42 na base e na cabeça, nomes iguais e na mesma ordem; 0 `.skip(`/`.todo(`/`.only(`; arquivo mais `guardrails-sem-import` 45/45 nos dois |
| Mutantes da tabela | cabeça: M2a, M2b, M2c, M4a, M4b 1/45 (`REL-FIX-089 AC4`); M3a, M3b 1/45 (`REL-FIX-089 AC1`). Base: M2a a M3b 0/45 (vivos); M4a, M4b não se aplicam |
| F1 | verdadeira: `tsc` TS2364 (3e) e TS2491 (3f); Node (CommonJS ES2017 e ES2022): 3e `SyntaxError`, 3f roda com `m` `undefined`; sonda 1 `LOADER_PROBLEM` cada |
| F2 | verdadeira: interface 1, tipo literal 1, método de classe 0 (sonda) |
| F3 | verdadeira, **inclusive a contrafactual**: com o nome isento em assinatura de método, `get`, `set` e membro de enum (mutante Q3), a `1d` dá 0 problemas, `tsc` 0 e entrega o módulo no Node (ES2017 e ES2022); hoje a `1d` dá 1 e o mesmo acessor chamado `go` dá 0 |
| Gate local (worktree) | `lint` 0, `typecheck` 0, `npm test` 2714/2714 (base `39f2df0` 2714/2714: **base + 0**), "Piso de cobertura: OK." nos dois, `check:migrations` PASS (45) |

**Passo 2 (linha nova, sem iteração):** `TEST-RF106-01` (low): `[{ require: box.r } as never] = [module]`, com `satisfies object` e com `!` dão 0 problemas na cabeça e na base (não é regressão); o `tsc` recusa (TS2364), mas com `// @ts-expect-error` a forma de `as never` plantada em `src/components/zz/` passa em `tsc`, `eslint` e na varredura real, e entrega o módulo no Node. Vai para a linha nova **B-148**. `OBS-RF106-01` (low, texto da story): "Sem mutante de código que a `c6b` mate sozinha" não vale: isentar o nome só em assinatura de método de tipo literal fica vivo na base (0/45) e só a `c6b` o mata (1/45; sem ela, 0/45). O mutante `initializer === top` segue vivo (0/45 nos dois), equivalente só por leitura.

**Passo 3:** nada acionado. **Mutantes próprios:** 11 trocas (regra e teste), resultados no gate.

**Condições:** rebase e CI com base do `main` + 0 (COND-RF106-01); B-173 no plano no mesmo PR (COND-RF106-02). Linhas propostas em `closure_proposals` do gate: `linha_b_141`, `linha_b_173` (sem mudança) e `linha_b_148` (nova; números livres B-148, B-160, B-163, B-165).

**Não conferido pelo `@qa`:** CI e Node 22.18.0; SHA-256 do diff do `@po` (só o do arquivo); equivalência do `initializer === top`; as seis formas do apelido da B-173, `= module` em 0 linhas e os 15 de 17 trechos vivos (não reproduzidos); conflito com B-155, B-156 e B-161; `next build`/Turbopack sobre a forma de `TEST-RF106-01` e a suíte inteira com o plantio; `<T>` não sondado; CodeRabbit (só no WSL do dono).

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-15 | 0.5 | Renumeração: a linha nova do plano para o apelido de `module` passa do número 164 para **B-173** em toda a story e no gate (chave `linha_b_173`), porque outra sessão já pôs no plano do `main` uma linha com o número 164 e outro assunto (Cron Jobs "Legacy" da Vercel); nada mais muda | Quinn (`@qa`), a pedido do orquestrador |
| 2026-12-15 | 0.4 | Gate do `@qa`: CONCERNS não bloqueante (iteração 0); passo 1 da regra de parada conferido por execução (arquivo `c58ca09a…`, numstat `8 2`, 7 mutantes mortos e 5 vivos na base, F1 a F3 verdadeiras com a contrafactual da F3, 2714 base + 0); `TEST-RF106-01` e `OBS-RF106-01` para a linha nova B-148; seção QA Results | Quinn (`@qa`) |
| 2026-12-15 | 0.3 | `@dev`: diff do `@po` aplicado (arquivo `c58ca09a…`, numstat `8 2`); gate verde (2714, base + 0); 7 mutantes mortos, 5 vivos na base; F1 conferida por plantio; Status InReview | Dex (`@dev`) |
| 2026-12-15 | 0.2 | Validação do `@po`: GO 10/10, Status Ready; D1 a D7 decididas; diff exato fixado (SHA-256 `b974a01c…`; arquivo `c58ca09a…`), mutantes e gate reconferidos por execução (suíte base + 0), F1 a F3 verdadeiras; regra de parada fixada (máximo 1 iteração); linhas B-141 e B-173 fixadas; `eslint` das amostras 3e e 3f medido (0) | Pax (`@po`) |
| 2026-12-15 | 0.1 | Rascunho (Draft) da `REL-FIX-106`, item B-141 do plano, sobre `39f2df0`: corte (2), (3), (4); (1) para a B-173; protótipo em cópia (+8 −2), 7 mutantes medidos, suíte 2714 (base + 0) | River (`@sm`) |
| 2026-12-15 | 0.6 | Status: InReview → Done. PR #179 mesclado (`f32e1c0`); CI do PR run `49555859900` (cabeça `30b393c`), tentativa 1: 11 jobs success e 1 skipped, 2718 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed no Chromium tablet e no WebKit; no Firefox, 2 passed e 1 flaky (teste da B-26, `free lab prevents silent loss...`, `Test timeout of 60000ms exceeded`, passou na repetição; teste que o PR não toca, registrado na B-26 como 11ª ocorrência); CI do `main`, run `49557896783` (`f32e1c0`), tentativa 1, 11 jobs success e 1 skipped, 2718 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores, sem repetição; deployment de Production `8569547879` success. Total do CI do PR = base do `main` (2718) + 0. Sobras nas linhas B-148 e B-173 do plano. No CI do PR, o teste da B-26 (que este PR não toca) precisou de uma repetição no Firefox; mesclado pela regra de merge do dono e registrado na B-26 | Orquestrador |
