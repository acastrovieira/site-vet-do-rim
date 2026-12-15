# REL-FIX-101 — Guardrail dos componentes depois da `REL-FIX-088`: três amostras que faltavam (template com escape, 2º argumento, chamada opcional), o custo do caminho local fixado e declarado, e o `AC4` que conta cada trecho do L11 (só teste)

**Status:** Done (2026-12-15; PR #173, `39f2df0`)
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

- [x] `@po` valida o corte (D1 a D4), fixa o texto exato das frases F1 a F7 e a regra de parada (seção "Amostras e frases").
- [x] `@dev` escreve primeiro as amostras e a contagem e mede o vermelho: as três amostras (M5a, M5b, M5c) com o `AC1` da 088 vivos na base e mortos com o texto; o `AC4` com os 5 mutantes de comentário.
- [x] `@dev` aplica as cinco trocas do diff (sem teste novo; arquivo 42, suíte 2680).
- [x] `@dev` mede os 9 mutantes da tabela (falhas/total por mutante) e roda `lint`, `typecheck`, `test` e `check:migrations` da raiz.
- [x] `@dev` confere o L11 e os comentários novos frase a frase por execução e atualiza a File List.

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

Conferido pelo `@dev`: `git diff --numstat d7eba56` no arquivo de teste dá `16 8`; nenhum outro arquivo de código.

## Validação do `@sm` (`story-draft-checklist`)

| Seção | Resultado | Nota |
|---|---|---|
| 1. Meta e contexto | PASS | meta, origem (B-139, `TEST-RF88-01` a `03`), dependência (B-128 no `main`) e valor claros |
| 2. Guia técnico | PASS | arquivo, linhas, trocas e protótipos medidos em cópia |
| 3. Referências | PASS | plano `:189`, gate da 088, L11 `:18`, regra `:377`, `AC4` `:1859` conferidos na cabeça |
| 4. Auto-contenção | PARTIAL | corte e ponteiros (D1 a D4) e o texto exato das frases são decisão do `@po` |
| 5. Testabilidade | PASS | cada AC com mutante e números medidos (9 mutantes: 8 vivos hoje e mortos com o texto; M6 só existe com ele) |

Resultado: **READY para o `@po`** (GO condicionado a D1 a D5). Hash e contagens só de saída de comando desta sessão.

## Validação do `@po`

**Veredito: GO 9/10.** Pax (`@po`), 2026-12-15, tarefa `validate-next-story` em modo autônomo, sobre `38255a3` (story Draft em cima de `d7eba56`).

**Como foi conferido.** Cópias `git archive HEAD` fora da árvore em `/tmp/claude-0/s/944647417887/scratchpad/po-b139/`: `base` (cabeça), `cand` (base com o diff do `@po`), `nr` (`cand` sem a linha da regra da `REL-FIX-088`), `pre088` (`git archive 39552e2`, o pai da `REL-FIX-088`) e `applied` (base com `git apply` do diff), cada uma com `web/node_modules` por link; Node v22.23.5. Sonda: cópia do arquivo de teste com um teste no fim que grava `errorUseProblems` das fontes `RF88_ARGS` × `RF88_CALLEES` (gerada no `cand`, rodada nas outras quatro); prova por AST (`typescript`) da frase F4; mutantes um por vez, arquivo mais `guardrails-sem-import` (45 testes), restaurados depois de cada um (`/tmp/claude-0/s/944647417887/scratchpad/po-tools/mut.py`). `npm test` da raiz em `base` e `cand`; `tsc --noEmit -p .` e `eslint` do arquivo no `cand`. Nada aplicado na árvore além desta story.

**Tabela "hoje", refeita por execução:**

| Afirmação do `@sm` | Resultado do `@po` |
|---|---|
| M5a, M5b e M5c vivos na base | **Confirmado**: 0/45 cada um |
| M7 vivos na base: 2 de `LOADER_ARGUMENT_PROBLEM` e 3 de `B-139` | **Confirmado**: 5 mutantes, 0/45 cada um (ocorrências 1 e 2 de 2; 1, 2 e 3 de 3) |
| Com o texto, os mutantes morrem | **Confirmado** no `cand`: M5a, M5b, M5c e M6a, M6b 1/45 no `REL-FIX-088 AC1`; M6, M7a1, M7a2, M7b1, M7b2 e M7c 1/45 no `REL-FIX-088 AC4` |
| 259 de 259 fontes com exatamente 1 problema | **Confirmado**: 37 formas × 7 chamadores = 259; no `cand` e na `base` (regra de hoje, sem mudança), 259 de 259 com exatamente um problema, e ele é o `LOADER_ARGUMENT_PROBLEM`; no `nr` 0 de 259 com qualquer problema; no verificador de `39552e2` (antes da `REL-FIX-088`) também 0 de 259 |
| Arquivo 42 e suíte 2680 sem mudar | **Confirmado**: `grep -c '^test('` 42 → 42, os 42 nomes iguais e na mesma ordem, 0 `.skip(`/`.todo(`/`.only(`; arquivo mais `guardrails-sem-import` 45/45 em `base` e `cand`; `npm test` 2680/2680 em `base` e 2680/2680 em `cand`, "Piso de cobertura: OK." nos dois; `tsc` 0; `eslint` do arquivo 0 |
| Contagem no L11: `LOADER_ARGUMENT_PROBLEM` 2, `B-139` 3, os outros 17 termos 1 | **Confirmado** na base; no `cand`, os 20 termos de `L11_TERMS` aparecem exatamente o mínimo de cada um (script), `B-139` 0 vezes no arquivo |
| Divergência da linha: 5 mutantes vivos no `AC4`, não 2 | **Confirmada**: a linha conta um por termo; cada ocorrência tirada é um mutante vivo (5) |

**Corte e as linhas removidas (diff do `@po`: +16 −8; o do `@sm` era +15 −7 e deixava a frase F4 falsa).** Cada linha `-` endurece ou preserva:

| Linha removida | Troca | Efeito |
|---|---|---|
| L11 | acrescenta o custo do caminho local; `B-139` → `B-156` (ajudante) e `B-155` (tipo de importação; expressão regular e texto JSX), pela D1; `((pacote, './ok')) e o template` → `((pacote, './ok')), o template` (só a enumeração) | só comentário; os 17 termos que ficam seguem presentes; o `AC4` passa a cobrar os ponteiros novos e o custo |
| `RF88_CALLEES` | 5 → 7 chamadores (`require?.`, `module.require?.`) | **endurece**: superconjunto, o `AC1` passa de 165 para 259 fontes acusadas |
| comentário de `RF88_ARGS` (F4) | "Cada forma é o 1º argumento" → "Cada forma é o texto entre os parênteses, com o pacote no 1º argumento (a35 leva também um 2º)" | só comentário; a frase antiga fica **falsa** com a a35 (AST: dois argumentos) |
| rótulos `l7` e `l8` do `REL-FIX-088 AC3` | `(B-139)` → `(B-155)` | **preserva**: só a mensagem do `assertClean`; fonte, arquivo e asserção iguais |
| `for` do `REL-FIX-088 AC4` (3 linhas) | `l11.includes(term)` → `contagem >= mínimo` | **endurece**: para os 17 termos que ficam, mínimo 1 equivale a `includes` e mínimo 2 (`LOADER_ARGUMENT_PROBLEM`) é mais forte; `B-139` (presença) → `B-155` ≥ 2 e `B-156` ≥ 1 (D1), mais `caminho local` ≥ 1 |

**Ataque.**

(a) **Amostras novas e chamadores novos: nenhuma exige comportamento fora do desenho da regra.** Prova: o verificador da base, **sem mudança na regra**, já dá exatamente um `LOADER_ARGUMENT_PROBLEM` nas 94 fontes novas (as 259). a34 depende do texto cozido (`part.text`), que é o que a regra lê; a35 põe o pacote só no 1º argumento (AST: o 2º, `{}`, não tem o pacote), então não contradiz "o 2º argumento fica fora" do L11; `require?.` e `module.require?.` são chamadas que `loaderCall` aceita (o gate da 088 já as contava entre os 11 chamadores); a36 e a37 são o custo que o L11 passa a declarar. Os mutantes que isentam o caminho local (M6a em template, M6b em concatenação) ficam vivos na base e morrem só em a36 e a37 (mensagens de falha conferidas): a36 e a37 têm, sim, mutante exclusivo (o `@sm` não tinha achado).

(b) **Frases depois da mudança.** F4 antiga é **falsa** com a a35 (por AST, a única forma com dois argumentos); a nova é verdadeira: 37 de 37 com o pacote no 1º argumento, só a35 com 2º argumento e sem o pacote nele, e "todas passavam antes da REL-FIX-088": 0 de 259 no verificador de `39552e2` e 0 de 259 no `nr`. F1 (caminho local): a36 e a37 × 7 = 14 de 14 acusados. F5 (comentário de `RF88_CALLEES`, sem mudança): "o texto antes do parêntese" vale para `require?.` e `module.require?.`. F6: verdadeira porque cada mínimo é igual à contagem de hoje (script, 20 de 20); os 6 mutantes de ocorrência morrem. Demais frases do L11 sem mudança (`import(), require() ou x.require()`, um problema por chamada, só quando o argumento não é literal): 259 de 259 com exatamente um problema. Os ponteiros `B-155` e `B-156` só são verdadeiros se o plano tiver as duas linhas no mesmo PR (condição do gate).

(c) **D1 não muda comentário que outro teste conte.** `B-139` aparece no arquivo só no L11 (3), nos rótulos l7 e l8 e na lista do `AC4` da 088 (6 no total, todos trocados pelo diff). Os testes que leem trechos que atravessam o L11 (`REL-FIX-070 AC5` e `TEST-RF70-02` a partir do L9; `REL-FIX-083` a partir do L10) só cobram presença de termos que não mudam; o `REL-FIX-089 AC4` (contagem exata) lê só o L10, que não muda. Conferido por execução: 45/45 e 2680/2680 no `cand`.

**Checklist de 10 pontos (`story-lifecycle`):**

| # | Ponto | Nota | Observação |
|---|---|---|---|
| 1 | Título claro e objetivo | 1 | os três pontos e "só teste" no título |
| 2 | Descrição completa | 1 | linguagem simples para o dono; `arquivo:linha` conferidos na cabeça |
| 3 | ACs testáveis | 1 | cada AC com fonte, mutante e contagem |
| 4 | Escopo (dentro e fora) | 1 | um arquivo de teste; corte explícito; fronteira com a B-141 |
| 5 | Dependências | 1 | B-128 no `main`; o `main` andou para `6860232` sem tocar este arquivo (`git diff --stat d7eba56 6860232 -- <arquivo>` vazio) |
| 6 | Estimativa | 1 | 0,1 d, palpite declarado |
| 7 | Valor | 1 | os 10 mutantes vivos hoje somem (7 morrem; os 3 de `B-139` viram M7b1, M7b2 e M7c, mortos), sem regra nova |
| 8 | Riscos | 1 | ponteiros, contagem mínima, rebase |
| 9 | Critério de pronto | **0** | o `AC7` fixa a suíte em 2680, mas o `main` já ganhou um arquivo de teste (`web/tests/unit/hook-migration-existente.test.ts` em `6860232`): o total certo é "base do `main` + 0"; o `AC5` dizia "a única asserção que muda é a do `AC4`" e esquecia os rótulos l7 e l8; corrigido pela D5 |
| 10 | Alinhamento com a origem | 1 | (5) e (7) fechados, (6) declarado e fixado como acusado, (1) a (4) "segue declarada", que o critério da linha admite |

**Total: 9/10, GO.** Nada bloqueia o `@dev`; as Decisões do `@po` prevalecem sobre o Desenho, os ACs e as "Amostras e frases" do `@sm`.

## Decisões do `@po` (prevalecem sobre o Desenho e os ACs)

| # | Decisão | Motivo |
|---|---|---|
| D1 | **Retargetar**: no L11, `B-139` → `B-156` (ajudante) e `B-155` (tipo de importação; expressão regular e texto JSX); rótulos l7 e l8 → `(B-155)` | depois do merge a B-139 está fechada; o ponteiro tem de levar ao item aberto que guarda o conserto; o custo (duas mensagens de rótulo) é só texto e foi conferido por execução (ataque (c)); condição: as linhas B-155 e B-156 entram no plano no mesmo PR |
| D2 | **Não** fechar (2), (3) e (4) aqui: linha nova **B-155** | regra nova convida ataque de classe próprio e move amostras do `AC3` da 088 de "limpo" para "acusado"; o critério da B-139 admite "segue declarada"; `react-error-boundary` em 0 arquivos de `web/src` (`grep -rl`) |
| D3 | **Não** fechar (1) aqui: linha nova **B-156** | regra larga (qualquer chamada), mexe em testes de outras stories (`@sm`, protótipo não reconferido pelo `@po`) e tem falso positivo possível; menor risco de iteração é ficar fora |
| D4 | **Contagem mínima** (`>=`), com cada mínimo igual à contagem de hoje | mata os 6 mutantes de ocorrência; exata quebraria a cada acréscimo legítimo do L11; o `REL-FIX-089 AC4` usa exata para o L10, divergência aceita e declarada |
| D5 | **Textos e regra de parada fixados** abaixo; o diff exato do `@po` (+16 −8) substitui o do `@sm` (+15 −7); F4 reescrita; a36 e a37 ganham mutante próprio (M6a, M6b); `AC7` passa a "suíte = base do `main` no momento + 0"; `AC5` passa a "as únicas asserções que mudam são o `for` do `AC4` da 088 (mais forte) e as mensagens de l7 e l8 (só texto)" | pedido do orquestrador; F4 ficaria falsa no `main`; o total 2680 já não é o do `main` |

`[AUTO-DECISION]` Corte → (5), (6) e (7) agora; (2) a (4) na B-155; (1) na B-156 (motivo: menor risco de iteração; nenhuma regra nova; a regra de hoje já acusa as 259 fontes).
`[AUTO-DECISION]` Ponteiros → retargetar (motivo: o ponteiro não pode levar a item fechado; o custo é só texto, sem teste que conte `B-139` fora do `AC4`).
`[AUTO-DECISION]` a36 e a37 sem mutante exclusivo (afirmação do `@sm`) → falsa; M6a e M6b entram na tabela (motivo: isentar o caminho local em template ou em concatenação cai só nelas).

## Textos exatos e regra de parada do gate

**Diff exato** (o `@dev` grava o conteúdo do bloco abaixo, da linha `diff --git` até a última, com uma quebra de linha no fim, e aplica com `git apply` na raiz). SHA-256 do diff: `b5723fa716211be7894b09325573849494c25de31258311a8d4676748e0f14e6`. SHA-256 do arquivo resultante (`web/tests/unit/guardrails/erros-nos-componentes.test.ts`): `0ca636939a22b53061bb9041cf845afc914cb77ce7e8c5601c9d414557a40821` (o da base `d7eba56`: `01ddfcc794c4edf6073d2c3f1ca19c209f6fb5f72d1607d8bf93e32e17b317ac`). `git apply --check` OK no worktree; aplicado numa cópia, igual byte a byte ao `cand`. O arquivo não muda entre `d7eba56` e `6860232`, então os dois SHA-256 valem depois do rebase.

````diff
diff --git a/web/tests/unit/guardrails/erros-nos-componentes.test.ts b/web/tests/unit/guardrails/erros-nos-componentes.test.ts
index 59f55fc..4e01826 100644
--- a/web/tests/unit/guardrails/erros-nos-componentes.test.ts
+++ b/web/tests/unit/guardrails/erros-nos-componentes.test.ts
@@ -15,7 +15,7 @@
 // L8. Nome de fronteira (getDerivedStateFromError, componentDidCatch) ou o pacote react-error-boundary montados em tempo de execução (concatenação, variável não literal) ficam fora, como no L4; ler ou chamar esses nomes fora de chave de classe reprova também em uso legítimo (super.componentDidCatch), falha fechado (REL-FIX-041, decisão do @po).
 // L9. A REL-FIX-070 (B-96) fecha quatro formas; onde ampliar, regra por regra: (1) pacote proibido com o texto embrulhado ou carregado por require como membro, também com a chamada entre parênteses: ampliar a lista de embrulhos de unwrap (parênteses, as, satisfies, <T>, !) e o nome require em loaderCall; o pacote em si não se amplia, adotá-lo exige story com regra própria (L6); (2) parâmetro this na frente dos parâmetros das fronteiras de classe: realParameters (só o this sai); (3) uso do erro no valor padrão de um parâmetro: nada a ampliar, a leitura das fronteiras (classe e Next) é da função inteira, menos nó de tipo (typeOnly, TEST-RF70-02: anotação de parâmetro ou de retorno, typeof, genérico, assinatura em tipo literal, como reset: (error?: Error) => void, não é uso, porque tipo não existe em execução); expressão dentro de as, satisfies e <T>, a classe em extends e a instanciação f<T> continuam lidas; (4) chave error repetida no padrão da fronteira do Next: todo elemento error é vigiado, e a chave computada sem nome de texto falha fechado (L10). Os usos permitidos continuam sendo B1 a B3 e a lista ERROR_CONSUMERS (U5). Continuam fora: nome ou pacote montado em tempo de execução (L8) e qualquer valor dinâmico.
 // L10. A REL-FIX-083 (B-119) fecha três formas; onde ampliar, regra por regra: (1) chave computada sem nome de texto no padrão da fronteira do Next ([('error')], ['error' as const], ['err' + 'or'], [K]) falha fechado com NEXT_COMPUTED_KEY_PROBLEM, sem adivinhar o nome: staticName continua lendo só literal de texto; custo aceito: chave montada de outro nome (['re' + 'set']) também reprova; (2) carregador de módulo por apelido falha fechado com LOADER_PROBLEM: require (identificador ou literal de texto) fora de posição de nome e fora da chamada direta (subindo parênteses, as, satisfies, <T> e !), createRequire (identificador ou literal de texto) em qualquer posição, module.require como valor (receptor por unwrap), a propriedade require desestruturada em declaração e em atribuição (const { require: r } = module, ({ require: r } = module), for ({ require: r } of …); na atribuição, o objeto literal alvo de =, de for-of ou de for-in, subindo parênteses, array, espalhamento de array ou de objeto e objetos aninhados) e require ou import com argumento espalhado; custos aceitos: typeof require, require.resolve, chave de objeto createRequire, o literal de texto require ou createRequire fora de posição de nome (x['require']), desestruturar a propriedade require de qualquer objeto, em declaração ou atribuição (function Field({ require: isRequired }), const { require: r } = rules), a ligação chamada require (const { require } = props) e o nome require em assinatura de método, acessor (get require(), set require(v)) e membro de enum, porque a regra não lê de onde vem o valor: ler só module deixaria passar const m = module; const { require: r } = m, e isentar o nome em assinatura de método, acessor ou membro de enum deixaria passar uma forma que entrega o carregador pelo apelido de module (get require() que o devolve) (REL-FIX-089, B-130); ampliar a lista de embrulhos em directCallee ou o receptor module; ficam fora, declarados: .require como valor em outro receptor (process.mainModule.require, Module.prototype.require.call), o pacote em variável (L8) e carregador obtido sem nomear require nem createRequire (Module._load, __non_webpack_require__, globalThis.require, process.getBuiltinModule; L4); o pacote dentro de uma expressão no argumento da chamada direta (import(true ? pacote : './x')) não fica mais fora: reprova com LOADER_ARGUMENT_PROBLEM (L11, B-128); (3) typeof error (ou typeof info, typeof error.name) como anotação inteira de parâmetro ou de retorno e o predicado error is Error passam (R-L15, R-L18), porque typeOnly pula esses nós de tipo; mudar typeOnly exige manter RF83_LEGIT limpo.
-// L11. A REL-FIX-088 (B-128) estende a regra (1) do L9: react-error-boundary (ou subcaminho dele) como literal de texto ou como pedaço de template (cabeça, meio ou cauda de template com substituição) em qualquer ponto do 1º argumento de import(), require() ou x.require() reprova com LOADER_ARGUMENT_PROBLEM, seja em condicional, vírgula, ||, ??, array, objeto, chamada de função, função invocada na hora, template ou anotação de tipo (v as 'react-error-boundary'); um problema desta regra por chamada, e só quando o argumento, sem os embrulhos de unwrap, não é um literal de texto (o literal sozinho segue com o motivo da REL-FIX-041 AC4, e a REL-FIX-070 AC5 exige um só); onde ampliar: a regra de LOADER_ARGUMENT_PROBLEM em errorUseProblems (ao lado de loaded e moduleSpec) e loaderCall; custos aceitos: reprova também o pacote lido e descartado ((pacote, './ok')) e o template cuja cabeça é o pacote mas que monta outro nome (`react-error-boundary${'-x'}`), e dá um problema por chamada quando uma chamada carregadora está dentro de outra (import(import(pacote))); ficam fora, declarados: o 2º argumento (import(x, { with: … })), o pacote repassado a um ajudante do projeto (const load = (p) => import(p) e load(pacote); B-139), o pacote em tipo de importação sem chamada (import(pacote).ErrorBoundary em posição de tipo; B-139), o nome em expressão regular ou em texto JSX (/react-error-boundary/.source; B-139), o texto do pacote fora do 1º argumento (em variável, enum ou objeto declarados antes) e o pacote montado em tempo de execução (L8).
+// L11. A REL-FIX-088 (B-128) estende a regra (1) do L9: react-error-boundary (ou subcaminho dele) como literal de texto ou como pedaço de template (cabeça, meio ou cauda de template com substituição) em qualquer ponto do 1º argumento de import(), require() ou x.require() reprova com LOADER_ARGUMENT_PROBLEM, seja em condicional, vírgula, ||, ??, array, objeto, chamada de função, função invocada na hora, template ou anotação de tipo (v as 'react-error-boundary'); um problema desta regra por chamada, e só quando o argumento, sem os embrulhos de unwrap, não é um literal de texto (o literal sozinho segue com o motivo da REL-FIX-041 AC4, e a REL-FIX-070 AC5 exige um só); onde ampliar: a regra de LOADER_ARGUMENT_PROBLEM em errorUseProblems (ao lado de loaded e moduleSpec) e loaderCall; custos aceitos: reprova também o pacote lido e descartado ((pacote, './ok')), o template cuja cabeça é o pacote mas que monta outro nome (`react-error-boundary${'-x'}`) e o pacote como pedaço de um caminho local (`./${'react-error-boundary'}-docs`, './x/' + 'react-error-boundary'), e dá um problema por chamada quando uma chamada carregadora está dentro de outra (import(import(pacote))); ficam fora, declarados: o 2º argumento (import(x, { with: … })), o pacote repassado a um ajudante do projeto (const load = (p) => import(p) e load(pacote); B-156), o pacote em tipo de importação sem chamada (import(pacote).ErrorBoundary em posição de tipo; B-155), o nome em expressão regular ou em texto JSX (/react-error-boundary/.source; B-155), o texto do pacote fora do 1º argumento (em variável, enum ou objeto declarados antes) e o pacote montado em tempo de execução (L8).
 import assert from 'node:assert/strict'
 import { readdirSync, readFileSync, statSync } from 'node:fs'
 import { relative, resolve } from 'node:path'
@@ -1770,8 +1770,8 @@ test('REL-FIX-083 AC4: o comentário de limites diz onde ampliar as três formas
 
 const RF88_PKG = "'react-error-boundary'"
 /** Chamadores carregadores (o texto antes do parêntese): loaderCall, depois dos embrulhos de unwrap. */
-const RF88_CALLEES = ['import', 'require', 'module.require', '(require)', 'x.require'] as const
-/** Cada forma é o 1º argumento; todas passavam no guardrail antes da REL-FIX-088 (a coluna "hoje" da story). */
+const RF88_CALLEES = ['import', 'require', 'module.require', '(require)', 'x.require', 'require?.', 'module.require?.'] as const
+/** Cada forma é o texto entre os parênteses, com o pacote no 1º argumento (a35 leva também um 2º); todas passavam no guardrail antes da REL-FIX-088 (a1 a a33: a coluna "hoje" da REL-FIX-088; a34 a a37: REL-FIX-101). */
 const RF88_ARGS: ReadonlyArray<[string, string]> = [
   ['a1 condicional com true', `true ? ${RF88_PKG} : './x'`],
   ['a2 condicional com false', `false ? './x' : ${RF88_PKG}`],
@@ -1806,6 +1806,10 @@ const RF88_ARGS: ReadonlyArray<[string, string]> = [
   ['a31 cauda de template com substituição', "`${''}react-error-boundary`"],
   ['a32 meio de template com substituição', "`${''}react-error-boundary${''}`"],
   ['a33 cabeça de template que monta outro nome (custo aceito, L11)', "`react-error-boundary${'-x'}`"],
+  ['a34 cabeça de template com o y escrito como escape', "`react-error-boundar\\u{79}${''}`"],
+  ['a35 condicional e um 2º argumento', `cond ? ${RF88_PKG} : './x', {}`],
+  ['a36 pacote como pedaço de caminho local, em template (custo aceito, L11)', "`./${'react-error-boundary'}-docs`"],
+  ['a37 pacote como pedaço de caminho local, em concatenação (custo aceito, L11)', `'./x/' + ${RF88_PKG}`],
 ]
 const rf88 = (callee: string, arg: string) => `export const m = ${callee}(${arg})\n`
 
@@ -1849,8 +1853,8 @@ test('REL-FIX-088 AC3: os limites declarados no L11 seguem passando (se algum pa
     ['l4 ajudante do projeto que repassa o texto ao import', RF41_MODULE, `const load = (p: string) => import(p)\nexport const m = load(${RF88_PKG})\n`],
     ['l5 o pacote em tipo de importação, sem chamada', RF41_MODULE, `export type T = import(${RF88_PKG}).ErrorBoundary\nexport type U = typeof import(${RF88_PKG})\n`],
     ['l6 o pacote no 2º argumento de import() (o 1º é variável)', RF41_MODULE, `export const m = import(x, { with: { t: ${RF88_PKG} } })\n`],
-    ['l7 o nome em expressão regular (B-139)', RF41_MODULE, 'export const m = import(/react-error-boundary/.source)\n'],
-    ['l8 o nome em texto JSX (B-139)', 'src/components/x/reexporta.tsx', 'export const m = import(String((<>react-error-boundary</>).props.children))\n'],
+    ['l7 o nome em expressão regular (B-155)', RF41_MODULE, 'export const m = import(/react-error-boundary/.source)\n'],
+    ['l8 o nome em texto JSX (B-155)', 'src/components/x/reexporta.tsx', 'export const m = import(String((<>react-error-boundary</>).props.children))\n'],
     ['l9 o pacote em enum declarado antes', RF41_MODULE, `enum E { P = ${RF88_PKG} }\nexport const m = import(E.P)\n`],
     ['l10 o pacote em objeto declarado antes', RF41_MODULE, `const o = { p: ${RF88_PKG} }\nexport const m = import(o.p)\n`],
   ])
@@ -1863,9 +1867,13 @@ test('REL-FIX-088 AC4: o comentário de limites diz o que a REL-FIX-088 fecha e
   const l11 = header.slice(header.indexOf('\n// L11. '))
   assert.ok(!l10.includes("import(true ? pacote : './x'), B-128)"), 'L10 (2) ainda põe o pacote em expressão entre os que ficam fora')
   assert.ok(l10.includes('não fica mais fora') && l10.includes('LOADER_ARGUMENT_PROBLEM') && l10.includes('L11'), 'L10 (2) não aponta o L11')
-  for (const term of ['REL-FIX-088', 'B-128', 'L9', 'LOADER_ARGUMENT_PROBLEM', 'loaded', 'loaderCall', 'REL-FIX-041 AC4', 'REL-FIX-070 AC5', 'ajudante',
-    'tipo de importação', '2º argumento', 'L8', 'import(import(pacote))', 'pedaço de template', 'expressão regular', 'texto JSX', 'fora do 1º argumento', 'B-139']) {
-    assert.ok(l11.includes(term), `L11 sem "${term}"`)
+  // Cada trecho, ao menos tantas vezes quanto o L11 traz hoje: tirar uma de várias ocorrências não pode deixar o teste verde.
+  const L11_TERMS: ReadonlyArray<[string, number]> = [['REL-FIX-088', 1], ['B-128', 1], ['L9', 1], ['LOADER_ARGUMENT_PROBLEM', 2], ['loaded', 1], ['loaderCall', 1],
+    ['REL-FIX-041 AC4', 1], ['REL-FIX-070 AC5', 1], ['ajudante', 1], ['tipo de importação', 1], ['2º argumento', 1], ['L8', 1], ['import(import(pacote))', 1],
+    ['pedaço de template', 1], ['expressão regular', 1], ['texto JSX', 1], ['fora do 1º argumento', 1], ['B-155', 2], ['B-156', 1], ['caminho local', 1]]
+  for (const [term, min] of L11_TERMS) {
+    const found = l11.split(term).length - 1
+    assert.ok(found >= min, `L11 com "${term}" ${found} vez(es); o mínimo é ${min}`)
   }
 })
 
````

**Frases que vão para o `main`, cada uma conferida por execução no `cand`:**

| # | Onde | Texto exato | Conferido por |
|---|---|---|---|
| F1 | L11, custos aceitos | `o pacote como pedaço de um caminho local (`./${'react-error-boundary'}-docs`, './x/' + 'react-error-boundary')` | a36 e a37 × 7 chamadores: 14 de 14 com um `LOADER_ARGUMENT_PROBLEM`; M6a e M6b mortos |
| F2 | L11, ficam fora | `load(pacote); B-156)`, `em posição de tipo; B-155)`, `(/react-error-boundary/.source; B-155)` | verdadeiro se as linhas B-155 (pontos (2), (3), (4)) e B-156 (ponto (1)) entrarem no plano no mesmo PR (D1); as formas seguem limpas (`AC3` da 088 verde) |
| F3 | rótulos l7 e l8 | `l7 o nome em expressão regular (B-155)` e `l8 o nome em texto JSX (B-155)` | idem; `assertClean` verde |
| F4 | comentário de `RF88_ARGS` | `/** Cada forma é o texto entre os parênteses, com o pacote no 1º argumento (a35 leva também um 2º); todas passavam no guardrail antes da REL-FIX-088 (a1 a a33: a coluna "hoje" da REL-FIX-088; a34 a a37: REL-FIX-101). */` | AST: 37 de 37 com o pacote no 1º argumento, só a35 com 2º e sem o pacote nele; 0 de 259 com problema no verificador de `39552e2` e no `nr` |
| F5 | comentário de `RF88_CALLEES` | sem mudança | `require?.` e `module.require?.` são o texto antes do parêntese; 259 de 259 acusadas |
| F6 | `AC4` da 088 | `// Cada trecho, ao menos tantas vezes quanto o L11 traz hoje: tirar uma de várias ocorrências não pode deixar o teste verde.` | 20 de 20 termos com contagem igual ao mínimo; M6, M7a1, M7a2, M7b1, M7b2, M7c mortos |
| F7 | mensagem do `assert.ok` | `` `L11 com "${term}" ${found} vez(es); o mínimo é ${min}` `` | executada nos mutantes de ocorrência |
| F8 | rótulos a34 a a37 | os quatro do diff | a34: cabeça de template, `\u{79}` é o `y`; a35: dois argumentos (AST); a36 e a37: caminho local que começa com `./` |

**Mutantes (cada um sozinho, arquivo mais `guardrails-sem-import`, 45 testes; a troca casa exatamente uma vez; os de L11 trocam o último caractere da ocorrência por `#`).**

| Id | Troca (sobre o arquivo com o diff) | Base `d7eba56` | Com o diff | Quem mata |
|---|---|---|---|---|
| M5a | `isForbiddenBoundaryModule(part.text)` → `isForbiddenBoundaryModule(ts.isTemplateLiteralToken(part) ? part.rawText ?? part.text : part.text)` | vivo 0/45 | 1/45 | `REL-FIX-088 AC1`, a34 |
| M5b | `if (ts.isCallExpression(node) && loaded` → `if (ts.isCallExpression(node) && node.arguments.length === 1 && loaded` (linha da regra) | vivo 0/45 | 1/45 | `REL-FIX-088 AC1`, a35 |
| M5c | o mesmo trecho → `if (ts.isCallExpression(node) && !node.questionDotToken && loaded` | vivo 0/45 | 1/45 | `REL-FIX-088 AC1`, a1 em `require?.(…)` |
| M6a | `isForbiddenBoundaryModule(part.text)` → `isForbiddenBoundaryModule(part.text) && !(ts.isTemplateSpan(part.parent) && part.parent.parent.head.text.startsWith('./'))` | vivo 0/45 | 1/45 | `REL-FIX-088 AC1`, a36 |
| M6b | `isForbiddenBoundaryModule(part.text)` → `isForbiddenBoundaryModule(part.text) && !(ts.isBinaryExpression(part.parent) && part.parent.operatorToken.kind === ts.SyntaxKind.PlusToken && ts.isStringLiteral(part.parent.left) && part.parent.left.text.startsWith('./'))` | vivo 0/45 | 1/45 | `REL-FIX-088 AC1`, a37 |
| M6 | `caminho local` (1 de 1 no L11) | não existe | 1/45 | `REL-FIX-088 AC4` |
| M7a1, M7a2 | `LOADER_ARGUMENT_PROBLEM` (1 e 2 de 2 no L11) | vivos 0/45 | 1/45 cada | `REL-FIX-088 AC4` |
| M7b1, M7b2 | `B-155` (1 e 2 de 2 no L11) | (`B-139`: 3 vivos 0/45) | 1/45 cada | `REL-FIX-088 AC4` |
| M7c | `B-156` (1 de 1 no L11) | idem | 1/45 | `REL-FIX-088 AC4` |

**Totais.** Arquivo: 42 testes antes e depois (nenhum novo); arquivo mais `guardrails-sem-import`: 45/45. Suíte: **base do `main` no momento + 0** (N = 0; medido 2680/2680 sobre `d7eba56`; o `main` em `6860232` tem um arquivo de teste a mais, não medido por mim). `AC1` da 088: 165 → 259 fontes acusadas.

### Regra de parada do gate

O `@qa` **devolve ao `@dev`** só por:
1. **Frase falsa por execução** em F1 a F8 ou em qualquer trecho do L11 depois do diff.
2. **Regressão**: teste vermelho; `lint`, `typecheck`, `npm test` ou "Piso de cobertura" falhando; total da suíte diferente de "base do `main` + 0"; diff fora do arquivo de teste e da story; SHA-256 do arquivo diferente do acima sem decisão registrada.
3. **Teste antigo afrouxado**: linha `-` além das 8 da tabela "Corte e as linhas removidas"; nome de teste mudado; `skip`/`todo`/`only`; amostra tirada de `RF88_ARGS`, `RF88_CALLEES` ou do `AC1` a `AC3` da 088; mínimo de `L11_TERMS` abaixo da contagem do L11.
4. **Mutante da tabela vivo** (M5a, M5b, M5c, M6, M6a, M6b, M7a1, M7a2, M7b1, M7b2, M7c).

**O resto vira linha nova do plano** (não reabre a story): burla da classe por forma do pacote não listada (entidade JSX, escape em regex, `String.raw` com escape), mutante fora da tabela, frase larga mas verdadeira, `require?.(…)` solto com `eslint` 1 em arquivo real, CI e CodeRabbit não executados localmente. **No máximo 2 iterações do `@dev`**; um terceiro pedido escala ao orquestrador.

## Pendências registradas

- **B-155** (nova, baixa): (2) tipo de importação, (3) expressão regular e (4) texto JSX; texto abaixo.
- **B-156** (nova, baixa): (1) ajudante; texto abaixo.
- `require?.(…)` solto dá `eslint` 1 (`no-require-imports`) quando plantado (medição do `@sm`, não refeita): sem ação; a amostra fica só como texto no teste.
- As linhas B-155 e B-156 precisam entrar no plano no mesmo PR (D1, condição do gate).

## Texto proposto para o plano

Uma linha física cada, 6 colunas, 7 barras (conferido por script). O orquestrador completa o fechamento da B-139 com o veredito do gate e os números do CI.

```text
| B-139 | **Implementada em 2026-12-15, aguardando CI do PR e merge** (story `REL-FIX-101`, GO 9/10 do `@po`; gate do `@qa` a registrar no fechamento; corte do `@po`: entram (5), (6) e (7); (1) a (4) seguem declarados no L11, que passa a apontar a B-156 para (1) e a B-155 para (2), (3) e (4); só `web/tests/unit/guardrails/erros-nos-componentes.test.ts` (+16 −8) e a story mudam, `web/src` sem diff, nenhum teste novo (arquivo 42, suíte igual à base do `main`); `RF88_CALLEES` ganha `require?.` e `module.require?.` (7) e `RF88_ARGS` ganha a34 a a37 (37): 259 fontes com exatamente um `LOADER_ARGUMENT_PROBLEM`, 0 no verificador anterior à `REL-FIX-088`; o custo do caminho local declarado no L11 e fixado como acusado (a36, a37); o `AC4` da `REL-FIX-088` conta cada trecho do L11 por mínimo igual à contagem; os 10 mutantes vivos na base (M5a a M5c, M6a, M6b, M7a1, M7a2 e os três de `B-139`) somem: 7 morrem e os de `B-139` viram M7b1, M7b2 e M7c, mortos com M6; medido pelo `@po` em cópia de `d7eba56`: `npm test` 2680/2680, "Piso de cobertura: OK."). Guardrail `web/tests/unit/guardrails/erros-nos-componentes.test.ts` depois da `REL-FIX-088` (B-128), só teste. Formas: o nome `react-error-boundary` inteiro no fonte passa no guardrail em quatro formas em que não é literal de texto nem pedaço de template no 1º argumento de uma chamada carregadora (medido em cópias de `39552e2` e `52b8298` com o protótipo da B-128; (1) medido pelo `@sm`, (3) e (4) plantados pelo `@po`; as quatro reconferidas pelo `@qa` da B-128 em cópia de `26cb366`, plantadas em `src/components/zz/`: (1), (3) e (4) com `typecheck` 0 e `lint` 0, (2) com TS2307 e `lint` 0, nenhuma acusada pela varredura real): (1) repassado a um ajudante do projeto (`const load = (p: string) => import(p)` e `load('react-error-boundary')`); (2) em tipo de importação sem chamada (`export type T = import('react-error-boundary').ErrorBoundary` e `typeof import('react-error-boundary')`; o `typecheck` só barra com TS2307 enquanto o pacote não está instalado); (3) em expressão regular convertida (`import(/react-error-boundary/.source)`); (4) em texto JSX (`import(String((<>react-error-boundary</>).props.children))`, em `.tsx`). Os quatro ficam declarados no L11 da `REL-FIX-088`, com amostra no `REL-FIX-088 AC3` (l4, l5, l7, l8). Pendências low do gate do `@qa` da `REL-FIX-088` (`docs/qa/gates/REL-FIX-088-guardrail-dos-componentes-pacote-proibido-dentro-de-expressao-no-argumento-do-carregador-so-teste.yml`): (5) TEST-RF88-01: três mutantes vivos fora da tabela por falta de amostra no `REL-FIX-088 AC1` (a regra está certa hoje e acusa as testemunhas; as três com `import(` ou `module.require?.(` plantadas, com `typecheck` 0 e `lint` 0): texto cru do template no lugar do cozido (deixa passar `` import(`react-error-boundar\u{79}${''}`) ``), regra só com um argumento (deixa passar `import(cond ? 'react-error-boundary' : './x', {})`) e regra que pula a chamada opcional (deixa passar `require?.(…)` e `module.require?.(…)`); (6) TEST-RF88-02: o `LOADER_ARGUMENT_PROBLEM` reprova também o texto do pacote como pedaço de um caminho local (`` import(`./${'react-error-boundary'}-docs`) `` e `import('./x/' + 'react-error-boundary')`, `typecheck` 0 e `lint` 0), custo que o L11 não lista entre os aceitos (a frase do L11 é verdadeira: diz que o texto em qualquer ponto reprova); (7) TEST-RF88-03: o `AC4` diz que cada termo aparece uma vez no L11, mas `LOADER_ARGUMENT_PROBLEM` aparece 2 vezes e `B-139` 3; tirar uma ocorrência de qualquer um dos dois deixa o `AC4` verde (dois mutantes vivos, só de comentário). Conserto candidato: (1) ler o pacote em argumento de qualquer chamada, pulando a que `loaded` já acusa (a alternativa C da D2 da `REL-FIX-083`), ou manter declarado; (2) reprovar `ImportTypeNode` com o pacote, ou manter declarado; (3) e (4) ler o corpo da expressão regular entre as barras e o texto JSX (o mutante M23 da `REL-FIX-088` mostra que (3) cabe numa condição), ou manter declarado; (5) as três testemunhas como amostras no `REL-FIX-088 AC1`; (6) declarar o custo no L11 ou fixá-lo como acusado; (7) conferir no `AC4` o termo por trecho (ou a contagem) em vez de só a presença. Nenhum caso existe hoje. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-128 | 0,1 d (palpite, não medido) | cada forma de (1) a (4) reprova com motivo próprio, e a amostra sai do `REL-FIX-088 AC3` junto com o trecho do L11 que a declara fora, ou segue declarada; os mutantes vivos de (5) e (7) morrem; o custo de (6) fica declarado no L11 ou deixa de existir; `REL-FIX-070 AC5` e os testes da `REL-FIX-088` sem afrouxar; zero ocorrências no código de hoje, sem exceção nova; `lint`, `typecheck` e `test` verdes |
| B-155 | Guardrail `web/tests/unit/guardrails/erros-nos-componentes.test.ts` depois da `REL-FIX-101` (B-139), só teste: o nome `react-error-boundary` inteiro no fonte passa no guardrail em três formas declaradas no L11 da `REL-FIX-088` (ponteiro `B-155`), sem caso no código de hoje (o nome em 0 arquivos de `web/src`): (2) em tipo de importação sem chamada (`export type T = import('react-error-boundary').ErrorBoundary` e `typeof import('react-error-boundary')`; o `typecheck` só barra com TS2307 enquanto o pacote não está instalado); (3) em expressão regular convertida (`import(/react-error-boundary/.source)`); (4) em texto JSX (`import(String((<>react-error-boundary</>).props.children))`, em `.tsx`). As três limpas hoje no `REL-FIX-088 AC3` (amostras l5, l7 e l8; conferido pelo `@po` da B-139 por execução em cópia de `d7eba56`). Medido pelo `@sm` da B-139 (protótipo em cópia, não reconferido pelo `@po`): `ts.isImportTypeNode` com literal, `ts.isRegularExpressionLiteral` com o corpo entre as barras e `ts.isJsxText` com `trim()` acusam as três, e só o `REL-FIX-088 AC3` passa a falhar. Conserto candidato: reprovar as três com motivo próprio, mover l5, l7 e l8 para acusadas junto com o trecho do L11 e o mínimo de `B-155` no `L11_TERMS`, e declarar o que segue passando (`/react\-error-boundary/` com escape; entidade em texto JSX); ou manter declarado. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-139 | 0,1 d (palpite, não medido) | cada forma de (2) a (4) reprova com motivo próprio e a amostra sai do `REL-FIX-088 AC3` junto com o trecho do L11, ou segue declarada; zero ocorrências no código de hoje, sem exceção nova; nenhum teste existente afrouxado; `lint`, `typecheck` e `test` verdes |
| B-156 | Guardrail `web/tests/unit/guardrails/erros-nos-componentes.test.ts` depois da `REL-FIX-101` (B-139), só teste: o nome `react-error-boundary` repassado a um ajudante do projeto passa no guardrail (`const load = (p: string) => import(p)` e `load('react-error-boundary')`); declarado no L11 da `REL-FIX-088` (ponteiro `B-156`), com amostra limpa no `REL-FIX-088 AC3` (l4), sem caso no código de hoje (o nome em 0 arquivos de `web/src`). Medido pelo `@sm` da B-139 (sonda e protótipo em cópia de `d7eba56`, não reconferidos pelo `@po`): também com `require(p)`, com `function` e com `pick('react-error-boundary')` dá zero problemas; ler o pacote em argumento de qualquer chamada que `loaded` não acuse (a alternativa C da D2 da `REL-FIX-083`) acusa as quatro e faz falhar três testes que existem: `REL-FIX-088 AC2` (c8), `REL-FIX-088 AC3` (l4) e `REL-FIX-089 AC2` (lista exata com `r(pacote)`); custo: reprova também texto legítimo do pacote em chamada de outro tipo. Conserto candidato: a regra com motivo próprio e as amostras ajustadas por decisão registrada, ou manter declarado. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-139 | 0,1 d (palpite, não medido) | o ajudante reprova com motivo próprio e a amostra l4 sai do `REL-FIX-088 AC3` junto com o trecho do L11, ou segue declarado; os testes que a regra move seguem verdes com a decisão registrada; zero ocorrências no código de hoje, sem exceção nova; `lint`, `typecheck` e `test` verdes |
```

## Não conferido (registro do `@po`)

- Os protótipos de (1) e de (2)+(3)+(4) (testes que passariam a falhar e falso positivo em 428 arquivos): números do `@sm`, não refeitos; não mudam o corte.
- Plantio em `src/components/zz/` das formas (5) e (6) e de (1) a (4) (`tsc`, `eslint`, varredura real): não refeito pelo `@po`.
- `npm test` sobre `6860232`; CI (Node 22.18.0); CodeRabbit (só no WSL do dono). Máquina compartilhada: tempos não valem como medida.

## Registro do `@dev`

Dex (`@dev`), 2026-12-15, modo YOLO, worktree `wt-b139`, branch `local/b139` sobre `0fc4f4e`. Cópias `git archive` fora da árvore em `/tmp/claude-0/s/944647417887/scratchpad/dev-b139/` (`base` = `0fc4f4e`; `cand` = `0fc4f4e` mais o diff; `main` = `6860232` mais o diff), cada uma com `web/node_modules` por link; Node v22.23.5. Nenhum link nem arquivo de experimento na árvore.

| Passo | Resultado medido |
|---|---|
| SHA-256 do diff do `@po` | `b5723fa716211be7894b09325573849494c25de31258311a8d4676748e0f14e6` (confere) |
| `git apply` na raiz | OK; `git diff --numstat`: `16 8` só no arquivo de teste |
| SHA-256 do arquivo resultante | `0ca636939a22b53061bb9041cf845afc914cb77ce7e8c5601c9d414557a40821` (confere; base `01ddfcc7…`, confere) |
| Testes do arquivo | `grep -c '^test('` 42 antes e 42 depois; os 42 nomes iguais e na mesma ordem (`diff` vazio); 0 `.skip(`/`.todo(`/`.only(`; arquivo sozinho 42/42 na base; arquivo mais `guardrails-sem-import` 45/45 na base e no `cand` |
| `npm test` (`cand`, base `d7eba56`) | 2680/2680, 0 falhas, "Piso de cobertura: OK." (base + 0) |
| `npm test` (`6860232` mais o diff) | 2705/2705, 0 falhas, "Piso de cobertura: OK." (base do `main` informada pelo orquestrador: 2705; + 0) |
| `npm run lint` / `npm run typecheck` (`cand`) | exit 0 / exit 0 |
| `npm run check:migrations` (`cand`) | exit 0, "Migration integrity PASS: 45 active file(s)" |
| Mutantes com o diff (`cand`, arquivo mais `guardrails-sem-import`) | 11 de 11 mortos, 1/45 cada: M5a, M5b, M5c, M6a, M6b no `REL-FIX-088 AC1`; M6, M7a1, M7a2, M7b1, M7b2, M7c no `REL-FIX-088 AC4` |
| Vermelho na base (mesmos mutantes, sem o diff) | M5a, M5b, M5c, M6a, M6b, M7a1, M7a2 vivos, 0/45 cada |
| L11 depois do diff | `LOADER_ARGUMENT_PROBLEM` 2, `B-155` 2, `B-156` 1, `caminho local` 1; `B-139` 0 no arquivo |
| Caracteres invisíveis (Cf, Zs fora de U+0020, CR) | 0 no arquivo de teste e 0 na story |

Script dos mutantes: `/tmp/claude-0/s/944647417887/scratchpad/dev-b139/mut.py` (troca que casa exatamente uma vez; os de L11 trocam o último caractere da N-ésima ocorrência por `#`; restaura e confere o arquivo depois de cada um).

**Desvios:** nenhum no texto do diff. A tarefa fala em "9 mutantes"; medidos os 11 da tabela do `@po` (inclui M6a e M6b).

**Não conferido pelo `@dev`:** `npm test` em `6860232` sem o diff (o 2705 da base do `main` é do orquestrador); os três mutantes de `B-139` na base (M7b do `@sm`); plantio em `src/components/zz/`; CI (Node 22.18.0); CodeRabbit (só no WSL do dono).

## QA Results

**Gate: CONCERNS (não bloqueante, iteração 0, sem retorno ao `@dev`).** Quinn (`@qa`), 2026-12-15, cabeça `ffd5eec`, base `d7eba56`. Arquivo de gate: `docs/qa/gates/REL-FIX-101-guardrail-dos-componentes-amostras-do-pacote-proibido-no-carregador-custo-do-caminho-local-e-contagem-do-l11-so-teste.yml`.

Medido pelo `@qa` (cópias `git archive` em `/tmp/claude-0/s/944647417887/scratchpad/qa-b139/`, Node v22.23.5; nada reaproveitado do `@dev`):

| Checagem | Resultado |
|---|---|
| Escopo e texto | `git diff --numstat d7eba56 ffd5eec`: teste `16 8`, story `502 0`; `web/src`, `.github/`, `supabase/`, `.aiox-core/`, `.claude/` sem diff; SHA-256 do arquivo `0ca63693…` e do diff `b5723fa7…` iguais aos fixados; diff igual byte a byte ao bloco da story |
| Nada afrouxou | 42 `test(` antes e depois, nomes e ordem iguais, 0 `skip`/`todo`/`only`; as 8 linhas removidas endurecem ou preservam; `AC4`: 17 dos 18 termos antigos seguem com mínimo 1 ou 2, `B-139` sai pela D1 (0 no arquivo) e entram `B-155` ≥ 2, `B-156` ≥ 1, `caminho local` ≥ 1; os 20 mínimos iguais à contagem do L11 |
| Mutantes da tabela | cabeça: 11 de 11 mortos, 1/45 cada (M5a, M5b, M5c, M6a, M6b no `REL-FIX-088 AC1`; M6, M7a1, M7a2, M7b1, M7b2, M7c no `AC4`); base: 10 vivos, 0/45 (M5a a M5c, M6a, M6b, M7a1, M7a2 e as três ocorrências de `B-139`) |
| Frases | F1 a F8 verdadeiras por execução: 259 de 259 fontes com exatamente um `LOADER_ARGUMENT_PROBLEM`; 0 de 259 no verificador de `39552e2`; por AST só a35 tem 2º argumento, sem o pacote; F2 e F3 dependem das linhas B-155 e B-156 no plano no mesmo PR |
| Gate local (worktree) | `lint` 0, `typecheck` 0, `check:migrations` PASS (45), `npm test` 2680/2680 com "Piso de cobertura: OK." |
| Suíte no `main` | `93c9e9f` sem mudança 2710/2710 e com o arquivo novo 2710/2710 (+ 0), "Piso de cobertura: OK." nos dois; nenhuma execução morreu com 137 |
| Invisíveis | 0 (Cf, Zs fora de U+0020, CR) no teste e na story |

Mutantes próprios: 12 mortos, Q2 equivalente, Q11 informativo; **vivos fora da tabela**: Q8 (texto cru no meio e na cauda do template) e Q9 (texto cru do literal de texto), 0/45 cada, não equivalentes (TEST-RF101-01). Sonda: o pacote por caminho de `node_modules` passa no guardrail (TS2307 hoje; igual na base; TEST-RF101-02); `String.raw` com escape é acusado sem ser o pacote em execução (OBS-RF101-01). Pela regra de parada da D5, nada disso devolve: vai para a linha nova **B-161** (texto no gate).

Condições: rebase e CI com total = base do `main` + 0 (COND-RF101-01); linhas B-155 e B-156 no plano no mesmo PR (COND-RF101-02).

Não conferido: CI e Node 22.18.0; plantio dos pontos (1) a (6) da story; protótipos de B-155 e B-156; CodeRabbit (só no WSL do dono).

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-15 | 0.1 | Draft inicial (B-139): sete pontos reproduzidos, corte proposto ((5), (6) e (7) agora; (2) a (4) em B-155; (1) em B-156), texto aplicado em cópia (arquivo 45/45, suíte 2680/2680, 9 mutantes) | River (`@sm`) |
| 2026-12-15 | 0.2 | Validada pelo `@po`: GO 9/10; corte (5), (6), (7) agora, (2) a (4) na B-155, (1) na B-156; D1 a D5; diff exato (+16 −8, SHA-256 do diff `b5723fa7…`, do arquivo `0ca63693…`), F4 reescrita, M6a e M6b novos, regra de parada; Status Draft → Ready | Pax (`@po`) |
| 2026-12-15 | 0.3 | Implementada: diff do `@po` aplicado (SHA-256 do arquivo `0ca63693…`), arquivo 42 testes, suíte 2680/2680 (base `d7eba56`) e 2705/2705 (`6860232` mais o diff), 11 de 11 mutantes mortos; Status Ready → InProgress → InReview | Dex (`@dev`) |
| 2026-12-15 | 0.4 | Gate do `@qa`: CONCERNS, não bloqueante, iteração 0; 11 de 11 mutantes da tabela mortos; `main` `93c9e9f` 2710 → 2710; achados low na linha nova B-161 | Quinn (`@qa`) |
| 2026-12-15 | 0.5 | Status: InReview → Done. PR #173 mesclado (`39f2df0`); CI do PR run `49531706431` (cabeça `53b4f99`), tentativa 1: 11 jobs success e 1 skipped, 2714 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores, sem repetição; CI do `main`, run `49533421792` (`39f2df0`), tentativa 1, 11 jobs success e 1 skipped, 2714 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores, sem repetição; deployment de Production `8566214284` success. Total do CI do PR = base do `main` (2714) + 0. Sobras do gate nas linhas B-155, B-156 e B-161 do plano | Orquestrador |
