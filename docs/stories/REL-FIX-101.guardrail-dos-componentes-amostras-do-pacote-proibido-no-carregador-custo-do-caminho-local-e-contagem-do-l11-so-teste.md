# REL-FIX-101 — Guardrail dos componentes depois da `REL-FIX-088`: três amostras que faltavam (template com escape, 2º argumento, chamada opcional), o custo do caminho local fixado e declarado, e o `AC4` que conta cada trecho do L11 (só teste)

**Status:** Draft
**Tipo:** só teste e comentário de teste (SDC) · **Data:** 2026-12-15
**Origem:** item **B-139** de `docs/plano-conclusao-2026-12.md:189` (linha que começa com `| B-139 |`): quatro formas que passam e três pendências low do gate da `REL-FIX-088` (`docs/qa/gates/REL-FIX-088-guardrail-dos-componentes-pacote-proibido-dentro-de-expressao-no-argumento-do-carregador-so-teste.yml`): `TEST-RF88-01`, `TEST-RF88-02` e `TEST-RF88-03`.
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** 0,1 d (a do plano; palpite, não medido; vale para o corte proposto em "Tamanho").
**Dependência:** B-128 (`REL-FIX-088`, no `main`; a cabeça `d7eba56` o contém).
**Árvore do levantamento:** worktree `wt-b139`, branch `local/b139`, base `d7eba56` (`origin/main`). Último commit do arquivo de teste: `c686af2`.
**Numeração:** `REL-FIX-101` indicada pelo orquestrador; linhas novas do plano **B-155** e **B-156** reservadas para esta story (ver "Tamanho").
**Sem banco, sem migration, sem E2E, sem tela, sem `web/src`, sem `.github/`, sem `supabase/` e sem `.aiox-core/`.** Muda um arquivo de código: `web/tests/unit/guardrails/erros-nos-componentes.test.ts`.
**Como foi conferido:** leitura mais **execução**. Cópias `git archive HEAD` fora da árvore (`.../scratchpad/sm-b139/`: `base`, `cand` com o texto proposto, `proto` com protótipos de regra, `plant` com plantio em `src/components/zz/`, `nr` com a regra da `REL-FIX-088` retirada), `web/node_modules` por link só nas cópias, Node v22.23.5. Sonda: cópia do arquivo de teste com um trecho no fim que chama `errorUseProblems` sobre fontes dadas (só na cópia). Mutante: troca de texto que falha se o trecho não casar exatamente uma vez; roda o arquivo mais `guardrails-sem-import` (45 testes na base). Duas profundidades, ditas ao lado do número: **arquivo** (`node --experimental-strip-types --test`) e **suíte** (`npm test` do `web/`).

## Problema

### Em linguagem simples

O projeto proíbe a biblioteca `react-error-boundary` nos componentes (ela mostraria o motivo do erro na tela). Um teste lê o código como texto e reprova quem tentar carregar essa biblioteca, mesmo escondida dentro de uma conta (`import(cond ? 'react-error-boundary' : './x')`). Esse teste foi escrito na `REL-FIX-088`. O `@qa` dela achou três pontos em que o teste está certo, mas **ninguém confere**: se alguém estragar a regra num desses três pontos, a suíte continua verde. É como um alarme que toca, mas sem teste que prove que ele toca em três portas. Há um quarto ponto: o alarme já recusa o nome da biblioteca quando ele aparece como pedaço de um endereço local, e o comentário do teste não diz isso. E há as formas que o alarme **deixa passar** (quatro, listadas no plano): nenhuma existe no código de hoje; a story propõe **não mexer no alarme agora** e deixá-las declaradas (ver "Tamanho").

### No código (lido na cabeça `d7eba56`)

| O quê | Onde (`web/tests/unit/guardrails/erros-nos-componentes.test.ts`) | Fato |
|---|---|---|
| Regra do pacote em expressão | `:377` (em `errorUseProblems`) | `if (ts.isCallExpression(node) && loaded && !ts.isStringLiteralLike(loaded) && [node.arguments[0], ...descendants(node.arguments[0])].some((part) => (ts.isStringLiteral(part) \|\| ts.isTemplateLiteralToken(part)) && isForbiddenBoundaryModule(part.text))) problems.push(...)`; o texto lido é `part.text` (o cozido), a regra vale para toda chamada que `loaderCall` aceita, tenha 1 ou mais argumentos, comum ou opcional |
| Chamadores das amostras | `:1773` | `RF88_CALLEES = ['import', 'require', 'module.require', '(require)', 'x.require']` (5) |
| Formas do 1º argumento | `:1775-1809` | `RF88_ARGS` com 33 formas (a1 a a33) |
| Limites declarados | `:18` (L11) | custos aceitos: o pacote lido e descartado e o template que monta outro nome; ficam fora: ajudante, tipo de importação, expressão regular e texto JSX (todos com `B-139`) |
| AC4 da 088 | `:1859-1870` | `for (const term of [18 termos…]) assert.ok(l11.includes(term))`: só a presença |

## Estado de hoje, medido (cada ponto da linha reproduz)

**Base** (cabeça `d7eba56`, cópia): arquivo **42 testes** (`grep -c '^test('`), mais `guardrails-sem-import` **45/45**; suíte **2680 testes, 0 falhas**, "Piso de cobertura: OK." (cópia da base com o texto proposto, sem teste novo); `tsc --noEmit` 0 e `eslint` do arquivo 0 (estes dois medidos na cópia com o texto proposto, `cand`).

**Pontos (1) a (4): passam hoje** (sonda sobre `errorUseProblems`; nenhum problema em cada):

| Ponto | Amostra (texto exato do arquivo `.ts`, exceto (4) em `.tsx`) | Hoje |
|---|---|---|
| (1) ajudante | `const load = (p: string) => import(p)` e `export const m = load('react-error-boundary')` | `[]` |
| (1) ajudante | o mesmo com `require(p)`; com `function load(p: string) { return import(p) }`; e `export const m = pick('react-error-boundary')` | `[]` nas três |
| (2) tipo de importação | `export type T = import('react-error-boundary').ErrorBoundary` e `export type U = typeof import('react-error-boundary')` | `[]` |
| (3) expressão regular | `export const m = import(/react-error-boundary/.source)` | `[]` |
| (4) texto JSX | `export const m = import(String((<>react-error-boundary</>).props.children))` (em `.tsx`) | `[]` |

Plantio com `typecheck` e `lint`: só os pontos (5) e (6), ver "Não conferido". Os pontos (1) a (4) não foram replantados por esta story (a linha traz a medição do `@qa` da `REL-FIX-088` em `26cb366`; **não conferido** aqui).

**Pontos (5) e (6): a regra está certa hoje; o que falta é amostra** (a sonda dá exatamente **um** `LOADER_ARGUMENT_PROBLEM` em cada):

| Id | Amostra (texto exato) | Hoje |
|---|---|---|
| (5a) template cru | `` export const m = import(`react-error-boundar\u{79}${''}`) `` | 1 problema da regra; **sem amostra** |
| (5b) 2 argumentos | `export const m = import(cond ? 'react-error-boundary' : './x', {})` | 1 problema; **sem amostra** |
| (5c) chamada opcional | `export const m = require?.(cond ? 'react-error-boundary' : './x')` e `export const m = module.require?.(cond ? 'react-error-boundary' : './x')` | 1 problema cada; **sem amostra** |
| (6a) caminho local, template | `` export const m = import(`./${'react-error-boundary'}-docs`) `` | 1 problema (custo **não listado** no L11) |
| (6b) caminho local, concatenação | `export const m = import('./x/' + 'react-error-boundary')` | 1 problema (custo **não listado** no L11) |

**Mutantes vivos hoje** (cada um sozinho, arquivo mais `guardrails-sem-import`, **45 testes, 0 falhas**):

| Id | Achado | De | Para | Hoje |
|---|---|---|---|---|
| M5a | TEST-RF88-01 | `isForbiddenBoundaryModule(part.text)` (na regra, `:377`) | `isForbiddenBoundaryModule(ts.isTemplateLiteralToken(part) ? part.rawText ?? part.text : part.text)` | **vivo**, 0/45 |
| M5b | TEST-RF88-01 | `if (ts.isCallExpression(node) && loaded && !ts.isStringLiteralLike(loaded) &&` | `if (ts.isCallExpression(node) && node.arguments.length === 1 && loaded && !ts.isStringLiteralLike(loaded) &&` | **vivo**, 0/45 |
| M5c | TEST-RF88-01 | o mesmo `De` | `if (ts.isCallExpression(node) && !node.questionDotToken && loaded && !ts.isStringLiteralLike(loaded) &&` | **vivo**, 0/45 |
| M7a1, M7a2 | TEST-RF88-03 | uma das duas ocorrências de `LOADER_ARGUMENT_PROBLEM` dentro do L11, com o último `M` trocado por `#` | | **vivos**, 0/45 cada |
| M7b1, M7b2, M7b3 | TEST-RF88-03 | uma das três ocorrências de `B-139` dentro do L11, com o último `9` trocado por `#` | | **vivos**, 0/45 cada |

**Ponto (7): contagem no L11, medida.** `LOADER_ARGUMENT_PROBLEM` aparece **2** vezes e `B-139` **3**; os outros 17 termos do `AC4` aparecem **1** vez cada (script sobre o cabeçalho do arquivo). O `AC4` da `REL-FIX-088` só confere `l11.includes(term)`.

**Falso positivo medido de qualquer regra nova.** `errorUseProblems` sobre os 428 arquivos `.ts` e `.tsx` de `web/src`, `web/tests`, `web/scripts` e `web/e2e` (429 com a cópia da sonda): `react-error-boundary` em **0** linhas de `web/src`; `web/package.json`, `web/package-lock.json` e `package-lock.json` com 0 ocorrências do nome.

## Valor

O alarme do pacote proibido passa a ter prova nos três pontos em que hoje qualquer refator da regra o desligaria sem a suíte notar (oito mutantes vivos hoje, ver adiante), e o comentário de limites (L11) passa a dizer tudo o que o código faz. Não muda o que o guardrail aceita ou recusa: nenhum arquivo real de hoje muda de resultado.

## Tamanho: corte proposto (decisão do `@po`)

A linha B-139 junta **sete pontos** de três tipos diferentes. As famílias de guardrail já custaram três rodadas de gate cada; cada regra nova convida o `@qa` a procurar uma burla da classe. Proposta do `@sm`:

| Corte | Pontos | Natureza | Onde fica |
|---|---|---|---|
| **Agora, esta story (REL-FIX-101, B-139)** | (5), (6), (7) | só amostra, comentário e contagem; **nenhuma regra nova**; 5 mutantes de comentário e 3 de código morrem | `REL-FIX-101` |
| **Linha nova B-155** | (2), (3), (4) | três regras pequenas na mesma linha `:377` (`ImportTypeNode`, corpo da expressão regular, `JsxText`); cada uma move uma amostra do `AC3` da 088 de "limpo" para "acusado" | texto proposto abaixo |
| **Linha nova B-156** | (1) | regra larga: ler o pacote em qualquer chamada, não só nas carregadoras; muda três testes que existem | texto proposto abaixo |

Motivo do corte: (1) a (4) já estão **declaradas** no L11 e fixadas por amostra limpa (`AC3`, l4, l5, l7, l8), e a linha admite "manter declarado"; **nenhum caso existe hoje** (0 de 428 arquivos); reprovar cada forma é regra nova, com ataque de burla da classe próprio. Medido em protótipo (cópia `proto`, **não é o texto a aplicar**, só prova de custo):

| Protótipo | Mexe em | Testes que existem e passam a falhar (arquivo, 42 testes) | Falso positivo em 428 arquivos |
|---|---|---|---|
| (2)+(3)+(4) | `:377` (`.some`: `ts.isRegularExpressionLiteral` com o texto entre as barras e `ts.isJsxText` com `trim()`) mais uma regra `ts.isImportTypeNode` com `isLiteralTypeNode` | **1**: `AC3` da 088 (as amostras l5, l7 e l8 passam a ser acusadas; só elas) | 0 (fora o próprio arquivo de teste, fora do alcance do guardrail) |
| (1) | uma regra nova: chamada que não é carregadora com o pacote em qualquer argumento | **3**: `AC2` da 088 (c8 `pick(cond ? pacote : './x')`), `AC3` da 088 (l4) e `AC2` da 089 (lista exata de problemas com `r(pacote)`) | 0 em `src`; mais um problema por chamada em mais casos |

Se o `@po` preferir fechar (2), (3) e (4) já, o protótipo cabe nesta story (custo: três amostras mudam de "limpo" para "acusado", o L11 muda e o `AC4` muda); **a recomendação do `@sm` é não fazer**. O (1) deve ficar fora por tocar três testes de outras stories.

Recomendação por ponto, com o custo (falso positivo em edição legítima futura):

| Ponto | Recomendação | Custo |
|---|---|---|
| (1) ajudante | **manter declarado** (B-156 só se o dono quiser) | reprovar em qualquer chamada acusaria texto legítimo do pacote em chamada de outro tipo (por exemplo um `t('react-error-boundary')` num componente de documentação): hoje 0, mas é falso positivo possível |
| (2) tipo de importação | reprovar na B-155 | nenhum caso legítimo conhecido; `typecheck` já barra com TS2307 enquanto o pacote não está instalado (dito pela linha; **não replantado** aqui) |
| (3) expressão regular | reprovar na B-155 só quando o corpo da regex é o nome do pacote | `/react\-error-boundary/` (escape) segue passando e fica declarado |
| (4) texto JSX | reprovar na B-155 só quando o texto do JSX (sem espaços nas pontas) é o nome do pacote | texto com entidade (`&#x72;eact-…`) segue passando e fica declarado |
| (5) três amostras | **fazer agora** (esta story) | nenhum: só amostra |
| (6) caminho local | **fixar como acusado e declarar no L11** (esta story) | nenhum: já é acusado hoje; a alternativa (isentar o caminho local) é regra nova, com risco de abrir burla (a amostra `'./x/' + pacote` deixaria passar `'./' + pacote`) |
| (7) contagem | **mínimo por termo** (esta story) | uma edição legítima futura do L11 que tire uma ocorrência obriga a mexer no `AC4`; a alternativa "contagem exata" quebra também ao acrescentar |

## Comportamento esperado

Nenhuma mudança de comportamento do guardrail nem do produto. `erros-nos-componentes.test.ts` **não ganha teste novo** (arquivo 42 e suíte 2680, ambos iguais à base); ganha **amostras** nas duas tabelas do `AC1` da 088 (`RF88_CALLEES` de 5 para 7; `RF88_ARGS` de 33 para 37; 165 para 259 fontes acusadas) e muda o `AC4` da 088 de presença para contagem mínima. Três linhas de comentário e o L11 mudam de texto. Nenhuma asserção existente é removida ou afrouxada (ver AC5).

## Desenho

Texto aplicado em cópia (`cand`), diff contra a base: **+15 −7** (`git diff --no-index --numstat`); `tsc` 0; `eslint` 0; arquivo 45/45 (com `guardrails-sem-import`); suíte **2680/2680**, "Piso de cobertura: OK.". O diff exato é o do `@po`; o desenho do `@sm`:

1. `RF88_CALLEES` ganha `'require?.'` e `'module.require?.'` (o texto antes do parêntese), o que dá a chamada opcional (M5c) em **todas** as formas.
2. `RF88_ARGS` ganha `a34` (cabeça de template com o `y` escrito como escape, M5a), `a35` (condicional com um 2º argumento, M5b), `a36` e `a37` (o custo do caminho local, (6)).
3. O L11 ganha, entre os custos aceitos, o pacote como pedaço de um caminho local; os três `B-139` do L11 apontam para a linha que ficará com cada ponto (B-155 e B-156, ver Decisão aberta D1), e os rótulos l7 e l8 do `AC3` acompanham.
4. O `AC4` da 088 troca a lista de termos por uma tabela `[termo, mínimo]` com o que o L11 traz hoje.

Alternativa ao item 3, se o `@po` não quiser mexer nos ponteiros: deixar `B-139` no L11 (a contagem mínima do `AC4` fica `['B-139', 3]`); o custo é o texto apontar para um item que a linha do plano já fechou.

## Critérios de Aceitação

Cada AC cita o subitem da linha B-139 ou o achado do gate de onde sai.

- **AC1 (B-139 (5); TEST-RF88-01).** As três amostras entram na tabela do `AC1` da 088 (`RF88_ARGS` e `RF88_CALLEES`), cada uma contra **todos** os chamadores: texto exato na seção "Amostras e frases". Hoje (sonda, com a regra): cada amostra nova dá **exatamente um** `LOADER_ARGUMENT_PROBLEM` e nenhum outro problema (**259 de 259** fontes do produto `RF88_ARGS` × `RF88_CALLEES`); sem a regra da 088 (cópia `nr`), **0 de 259** com problema (a frase do comentário "todas passavam antes da REL-FIX-088" segue verdadeira). Os mutantes M5a, M5b e M5c morrem (cada um, 1 de 45, no `AC1` da 088).
- **AC2 (B-139 (6); TEST-RF88-02).** `a36` e `a37` entram em `RF88_ARGS` com a palavra "custo aceito, L11" no rótulo, e o L11 passa a dizer o custo (frase na seção "Amostras e frases"). Hoje cada uma já dá 1 problema; o AC fixa o comportamento como acusado. O mutante M6 (tirar `caminho local` do L11, trocando o último `l` por `#`) morre no `AC4` da 088.
- **AC3 (B-139 (7); TEST-RF88-03).** O `AC4` da 088 confere cada trecho do L11 por **contagem mínima** (a tabela `L11_TERMS` com o que o L11 traz hoje: `LOADER_ARGUMENT_PROBLEM` 2, `B-155` 2, `B-156` 1, os outros 1). Os mutantes M7a1, M7a2, M7b1, M7b2 e M7c (uma ocorrência tirada, cada um) morrem (1 de 45, no `AC4` da 088).
- **AC4 (B-139 (1) a (4); decisão do `@po`: manter declarado, ou entra).** O texto de (1) a (4) segue declarado no L11 (com os ponteiros novos, D1); as amostras l4, l5, l7 e l8 do `AC3` da 088 **seguem limpas** e passam sem edição de fonte; só os rótulos l7 e l8 mudam (`B-139` para `B-155`). Se o `@po` mandar fechar (2), (3) e (4) agora, este AC é trocado por três AC próprios (ver "Tamanho").
- **AC5 (nenhum teste afrouxado).** `grep -c '^test('` do arquivo **42 antes e depois**; os 42 nomes iguais e na mesma ordem; nenhum `.skip(`, `.todo(` nem `.only(`; todas as linhas de `assertAccused` e `assertClean` existentes iguais (a lista `RF88_CALLEES` e `RF88_ARGS` só **cresce**; contagem de fontes do `AC1` da 088: 165 para 259); `REL-FIX-070 AC5` e os outros testes da 088 verdes sem edição; a única asserção que muda é a do `AC4` da 088, de `includes(term)` para `contagem >= mínimo`, **mais forte** (todo mínimo é 1 ou mais).
- **AC6.** Arquivos reais de hoje passando sem edição: `web/src`, `web/package.json` e os dois `package-lock.json` sem diff; `REL-FIX-027 AC8/AC10` (a varredura real) verde; `guardrails-sem-import` verde.
- **AC7 (gate).** `npm run lint`, `npm run typecheck` e `npm test` verdes da raiz; suíte **2680** (a base de hoje; nenhum teste novo); "Piso de cobertura: OK."; `npm run check:migrations` verde. `git diff --name-only` contra `d7eba56`: o arquivo de teste e a story; `web/src` e `.github/` sem diff.
- **AC8 (higiene).** Dados sintéticos, sem PII; o escape `\u{79}` entra como **barra invertida e `u{79}` escritos**, nenhum caractere invisível literal no arquivo (varredura Unicode Cf, Zs e CR).

## Amostras e frases

### Diff do teste (texto aplicado em `cand`; o `@po` fixa o texto exato)

Cinco trocas, cada uma de um trecho que casa **uma vez** no arquivo (conferido na cópia):

1. `RF88_CALLEES`: de `['import', 'require', 'module.require', '(require)', 'x.require']` para `['import', 'require', 'module.require', '(require)', 'x.require', 'require?.', 'module.require?.']`.
2. Depois da linha `a33` de `RF88_ARGS`, quatro linhas novas, letra a letra:

```ts
  ['a34 cabeça de template com o y escrito como escape', "`react-error-boundar\\u{79}${''}`"],
  ['a35 condicional e um 2º argumento', `cond ? ${RF88_PKG} : './x', {}`],
  ['a36 pacote como pedaço de caminho local, em template (custo aceito, L11)', "`./${'react-error-boundary'}-docs`"],
  ['a37 pacote como pedaço de caminho local, em concatenação (custo aceito, L11)', `'./x/' + ${RF88_PKG}`],
```

3. L11: depois de `` (`react-error-boundary${'-x'}`), `` entra `o pacote como pedaço de um caminho local (`./${'react-error-boundary'}-docs`, './x/' + 'react-error-boundary') ` antes de `e dá um problema por chamada`; e os três `B-139` do L11 viram `B-156` (ajudante) e `B-155` (tipo de importação; expressão regular e texto JSX). Os rótulos `l7 o nome em expressão regular (B-139)` e `l8 o nome em texto JSX (B-139)` do `AC3` viram `(B-155)`.
4. `AC4` da 088: o `for (const term of [...]) { assert.ok(l11.includes(term), ...) }` vira:

```ts
  // Cada trecho, ao menos tantas vezes quanto o L11 traz hoje: tirar uma de várias ocorrências não pode deixar o teste verde.
  const L11_TERMS: ReadonlyArray<[string, number]> = [['REL-FIX-088', 1], ['B-128', 1], ['L9', 1], ['LOADER_ARGUMENT_PROBLEM', 2], ['loaded', 1], ['loaderCall', 1],
    ['REL-FIX-041 AC4', 1], ['REL-FIX-070 AC5', 1], ['ajudante', 1], ['tipo de importação', 1], ['2º argumento', 1], ['L8', 1], ['import(import(pacote))', 1],
    ['pedaço de template', 1], ['expressão regular', 1], ['texto JSX', 1], ['fora do 1º argumento', 1], ['B-155', 2], ['B-156', 1], ['caminho local', 1]]
  for (const [term, min] of L11_TERMS) {
    const found = l11.split(term).length - 1
    assert.ok(found >= min, `L11 com "${term}" ${found} vez(es); o mínimo é ${min}`)
  }
```

### Frases de comentário (rascunho para o `@po` fixar o texto exato; cada uma conferida por execução)

| # | Onde | Frase (rascunho) | Verdade conferida por |
|---|---|---|---|
| F1 | L11 (custos aceitos) | `o pacote como pedaço de um caminho local (`./${'react-error-boundary'}-docs`, './x/' + 'react-error-boundary')`, dentro de "reprova também …" | `a36` e `a37` × 7 chamadores: 14 de 14 acusados (arquivo 45/45 em `cand`) |
| F2 | L11 (ficam fora) | `ajudante … B-156`; `tipo de importação … B-155`; `expressão regular ou em texto JSX … B-155` | depende de D1 (o plano ter as linhas B-155 e B-156 com esses pontos) |
| F3 | rótulos `l7` e `l8` | `(B-155)` | idem |
| F4 | `RF88_ARGS` | **hoje falsa depois da `a35`**: "Cada forma é o 1º argumento". Rascunho: `/** Cada forma é o texto entre os parênteses, com o pacote no 1º argumento (a35 leva também um 2º); todas passavam no guardrail antes da REL-FIX-088 (a coluna "hoje" da story). */` | "todas passavam": 0 de 259 com problema sem a regra (cópia `nr`); "pacote no 1º argumento": todas as 37 |
| F5 | `RF88_CALLEES` | sem mudança: "o texto antes do parêntese" segue verdadeira para `require?.` e `module.require?.` | sonda |
| F6 | `AC4` (`L11_TERMS`) | `// Cada trecho, ao menos tantas vezes quanto o L11 traz hoje: tirar uma de várias ocorrências não pode deixar o teste verde.` | os 5 mutantes de contagem morrem |
| F7 | mensagem do `assert.ok` | `` `L11 com "${term}" ${found} vez(es); o mínimo é ${min}` `` | executado (mensagem aparece nos mutantes) |

### Mutantes que `@dev` e `@qa` devem matar

Aplicar sobre o arquivo **com** as trocas (cópia `cand`), um por vez, a troca casando exatamente uma vez (os de L11 casam dentro do cabeçalho, pela posição da ocorrência). Medido no `cand` (arquivo e `guardrails-sem-import`, **45 testes**):

| Id | Troca | Hoje (base) | Com a story | Quem mata |
|---|---|---|---|---|
| M5a | texto cru do template (`part.rawText`) no lugar do cozido | vivo 0/45 | **1/45** | `AC1` da 088 (`a34`) |
| M5b | regra só com 1 argumento (`node.arguments.length === 1`) | vivo 0/45 | **1/45** | `AC1` da 088 (`a35`) |
| M5c | regra que pula a chamada opcional (`!node.questionDotToken`) | vivo 0/45 | **1/45** | `AC1` da 088 (`require?.`, `module.require?.`) |
| M6 | tirar `caminho local` do L11 | não existe | **1/45** | `AC4` da 088 |
| M7a1, M7a2 | tirar uma ocorrência de `LOADER_ARGUMENT_PROBLEM` do L11 | vivos 0/45 | **1/45** cada | `AC4` da 088 |
| M7b1, M7b2, M7c | tirar uma ocorrência de `B-155` (2) ou `B-156` (1) do L11 | (`B-139`: 3 vivos 0/45) | **1/45** cada | `AC4` da 088 |

Sem exclusivo natural para `a36` e `a37`: um mutante que isenta o caminho local (`!node.arguments[0].getText().includes('./')`) cai também em `a1`, que já traz `'./x'`; a amostra fixa o custo e o L11 o diz.

### Regra de parada do gate (para o `@po` fixar)

Proposta: o gate para quando, na cabeça, (a) os 9 mutantes acima morrem, (b) o diff só tem as cinco trocas, (c) os 42 testes e a contagem 2680 não mudam e (d) nenhuma frase do L11 nem dos comentários novos é falsa por execução. Achado de burla da **classe** (forma do pacote não listada que passe) vai para linha nova, **não** reabre esta story; achado de frase falsa volta ao `@dev` uma vez.

## Textos propostos para o plano (o `@sm` não edita o plano; uma linha física cada, 7 barras)

```text
| B-155 | Guardrail `web/tests/unit/guardrails/erros-nos-componentes.test.ts` depois da `REL-FIX-101` (B-139), só teste: o nome `react-error-boundary` inteiro no fonte passa no guardrail em três formas declaradas no L11 da `REL-FIX-088`, sem caso no código de hoje (0 de 428 arquivos): (2) em tipo de importação sem chamada (`export type T = import('react-error-boundary').ErrorBoundary` e `typeof import('react-error-boundary')`); (3) em expressão regular convertida (`import(/react-error-boundary/.source)`); (4) em texto JSX (`import(String((<>react-error-boundary</>).props.children))`, em `.tsx`). Medido pelo `@sm` da B-139 em cópia de `d7eba56`: as três dão zero problemas hoje; um protótipo (`ts.isImportTypeNode` com literal; `ts.isRegularExpressionLiteral` com o corpo entre as barras; `ts.isJsxText` com `trim()` no `.some` da regra da `REL-FIX-088`) acusa as três e só o `AC3` da `REL-FIX-088` (amostras l5, l7 e l8) passa a falhar, 0 achado em 428 arquivos. Conserto candidato: reprovar as três com motivo próprio, mover as amostras do `AC3` da 088 para acusadas junto com o trecho do L11 (`B-155`), e declarar o que segue passando (`/react\-error-boundary/` com escape; entidade em texto JSX), ou manter declarado. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-139 | 0,1 d (palpite, não medido) | cada forma de (2) a (4) reprova com motivo próprio e a amostra sai do `AC3` da 088 junto com o trecho do L11, ou segue declarada; zero ocorrências no código de hoje, sem exceção nova; nenhum teste existente afrouxado; `lint`, `typecheck` e `test` verdes |
| B-156 | Guardrail `web/tests/unit/guardrails/erros-nos-componentes.test.ts` depois da `REL-FIX-101` (B-139), só teste: o nome `react-error-boundary` repassado a um ajudante do projeto passa no guardrail (`const load = (p: string) => import(p)` e `load('react-error-boundary')`; também com `require(p)`, com `function` e com `pick('react-error-boundary')`); declarado no L11 da `REL-FIX-088`, sem caso no código de hoje. Medido pelo `@sm` da B-139 em cópia de `d7eba56`: zero problemas hoje; um protótipo (ler o pacote em argumento de qualquer chamada que `loaded` não acuse, a alternativa C da D2 da `REL-FIX-083`) acusa as quatro e faz falhar três testes que existem: `AC2` da `REL-FIX-088` (c8), `AC3` da `REL-FIX-088` (l4) e `AC2` da `REL-FIX-089` (lista exata com `r(pacote)`); custo: reprova também texto legítimo do pacote em chamada de outro tipo. Conserto candidato: a regra com motivo próprio e as três amostras ajustadas, ou manter declarado (recomendação do `@sm`). Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-139 | 0,1 d (palpite, não medido) | o ajudante reprova com motivo próprio e a amostra l4 sai do `AC3` da 088 junto com o trecho do L11, ou segue declarado; os três testes que a regra move seguem verdes com a decisão registrada; zero ocorrências no código de hoje, sem exceção nova; `lint`, `typecheck` e `test` verdes |
```

Texto proposto para a linha B-139 (reduzida pelo corte; o orquestrador decide se mantém o texto atual e marca os pontos (1) a (4) como movidos): "(5), (6) e (7) da linha atual; (1) a (4) passam para B-155 e B-156".

## Tarefas

- [ ] `@po` valida o corte (D1 a D4), fixa o texto exato das frases F1 a F7 e a regra de parada (seção "Amostras e frases").
- [ ] `@dev` escreve primeiro as amostras e a contagem e mede o vermelho: as três amostras (M5a, M5b, M5c) com o `AC1` da 088 vivos na base e mortos com o texto; o `AC4` com os 5 mutantes de comentário.
- [ ] `@dev` aplica as cinco trocas do diff (sem teste novo; arquivo 42, suíte 2680).
- [ ] `@dev` mede os 9 mutantes da tabela (falhas/total por mutante) e roda `lint`, `typecheck`, `test` e `check:migrations` da raiz.
- [ ] `@dev` confere o L11 e os comentários novos frase a frase por execução e atualiza a File List.

## Riscos

- **Burla da classe em outra forma do pacote** (entidade JSX, escape em regex, `String.raw`): o gate da 088 já classificou como burla fora da classe; vai para a linha B-155 ou B-156, não reabre esta story (regra de parada).
- **Contagem mínima fraca**: `>=` não pega um acréscimo; é o preço de não quebrar em edição legítima do L11 (D4).
- **Ponteiros `B-155` e `B-156`**: se o orquestrador não criar as duas linhas com esses números, o L11 aponta para itens que não existem (D1).
- **Outra story no mesmo arquivo** antes do merge: rebase do orquestrador (a B-141 mexe neste arquivo e vem depois; os trechos não se tocam: L10 e `RF89`).

## Fora de escopo

- Reprovar qualquer das quatro formas (1) a (4): linhas B-155 e B-156 (recomendação), ou aqui se o `@po` mandar.
- A B-141 (o carregador por apelido de `module`, L10 (2), `REL-FIX-089 AC4` e a assinatura de método): story própria, depois desta; nenhum ponto dela entrou aqui.
- Mexer em `web/src`, em outro guardrail, em `.github/` ou nas outras três pendências do gate da 088 que não estão na linha (`INFO-*`).

## Não conferido

- Que os pontos (1) a (4) passem com `typecheck` 0 e `lint` 0 e que o (2) dê TS2307: vem da linha (medido pelo `@qa` da 088 em `26cb366`); **não replantado** aqui.
- Plantio dos pontos (5) e (6) (cópia `plant`, `src/components/zz/`): `tsc --noEmit` **0**; `eslint` da pasta **1 erro**, só em `require?.(…)` solto (`@typescript-eslint/no-require-imports`, linha 2 coluna 18 do arquivo plantado); `module.require?.(…)`, `import(… , {})`, o template com escape e as duas formas do caminho local dão `eslint` 0; a varredura real (`REL-FIX-027 AC8/AC10`) acusa as seis chamadas plantadas. A linha do plano só afirma `lint` 0 para as formas com `import(` ou `module.require?.(`: a divergência está em **`require?.(` solto**, que o plano não afirma.
- Execução em CI; Node 22.18.0 do CI (aqui v22.23.5).
- Estimativa de 0,1 d (palpite do plano).
- O resultado do protótipo (1) nos três testes foi medido por nome de teste; a asserção exata do `AC2` da 089 (linha 4 da amostra `elemento da desestruturação`) vem da mensagem de falha da cópia `proto`.

## Divergências da linha B-139 do plano (para o orquestrador; o `@sm` não edita o plano)

1. A linha diz que o `AC4` "tem dois mutantes vivos"; medido: **cinco** (duas ocorrências de `LOADER_ARGUMENT_PROBLEM` e três de `B-139`).
2. A linha diz "(7) … `B-139` 3"; hoje confere (3 no L11, 6 no arquivo todo: mais dois rótulos e um termo do `AC4`).
3. `require?.(…)` solto dá `eslint` 1 (`no-require-imports`); a linha afirma `lint` 0 só para as formas com `import(` e `module.require?.(`: **sem divergência**, mas a amostra solta existe no `AC1` (texto, fora de `src`).
4. Numeração: o plano termina em B-145; a story usa B-155 e B-156 reservados pelo orquestrador.
5. Corte proposto: a linha trata os sete pontos como um item; a story entrega (5), (6) e (7) e move (1) a (4).

## Decisões abertas para o `@po`

| # | Decisão | Proposta do `@sm` | Motivo |
|---|---|---|---|
| D1 | Ponteiros do L11 e rótulos l7 e l8 | **retargetar** para B-155 (tipo de importação, expressão regular, texto JSX) e B-156 (ajudante) | depois do merge a B-139 está fechada e o texto "B-139" apontaria para um item que já não contém esses pontos; custo: a story edita rótulos de amostras existentes (só texto do rótulo) |
| D2 | Fechar (2), (3) e (4) nesta story | **não** (linha B-155) | regra nova convida ataque de classe; a linha admite "manter declarado"; 0 casos hoje |
| D3 | Fechar (1) | **não** (linha B-156, ou manter declarado) | regra larga, mexe em três testes de outras stories, falso positivo possível |
| D4 | Contagem do `AC4` | **mínimo** (`>=`) | exata quebra em acréscimo legítimo; o `AC4` da 089 usa exata (`=== 1`) para termos únicos, divergência declarada |
| D5 | Frases e regra de parada | fixar o texto de F1 a F7 e a regra de parada proposta | pedido do orquestrador: texto exato e regra de parada para o gate |

## Invariantes respeitados

Só teste e comentário de teste. Nada em `web/src`, `.github/`, `supabase/`, `.aiox-core/` nem `.claude/CLAUDE.md`. Sem PII (amostras sintéticas). Sem service role, sem cron, sem produção. Migrations intactas. Artigo IV: cada AC rastreia a um subitem da B-139 ou a um achado `TEST-RF88-0x`; as frases que vão para o `main` são verdadeiras por execução (tabela F1 a F7).

## File List

- `web/tests/unit/guardrails/erros-nos-componentes.test.ts` (as cinco trocas do diff: duas listas, quatro amostras, o L11 e o `AC4` da 088; nenhum teste novo)
- `docs/stories/REL-FIX-101.guardrail-dos-componentes-amostras-do-pacote-proibido-no-carregador-custo-do-caminho-local-e-contagem-do-l11-so-teste.md` (esta story)

## Validação do `@sm` (`story-draft-checklist`)

| Seção | Resultado | Nota |
|---|---|---|
| 1. Meta e contexto | PASS | meta, origem (B-139, `TEST-RF88-01` a `03`), dependência (B-128 no `main`) e valor claros |
| 2. Guia técnico | PASS | arquivo, linhas, trocas e protótipos medidos em cópia |
| 3. Referências | PASS | plano `:189`, gate da 088, L11 `:18`, regra `:377`, `AC4` `:1859` conferidos na cabeça |
| 4. Auto-contenção | PARTIAL | corte e ponteiros (D1 a D4) e o texto exato das frases são decisão do `@po` |
| 5. Testabilidade | PASS | cada AC com mutante e números medidos (9 mutantes: 8 vivos hoje e mortos com o texto; M6 só existe com ele) |

Resultado: **READY para o `@po`** (GO condicionado a D1 a D5). Hash e contagens só de saída de comando desta sessão.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-15 | 0.1 | Draft inicial (B-139): sete pontos reproduzidos, corte proposto ((5), (6) e (7) agora; (2) a (4) em B-155; (1) em B-156), texto aplicado em cópia (arquivo 45/45, suíte 2680/2680, 9 mutantes) | River (`@sm`) |
