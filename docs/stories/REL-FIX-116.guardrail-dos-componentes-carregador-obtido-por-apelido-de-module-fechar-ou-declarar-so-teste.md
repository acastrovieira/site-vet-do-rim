# REL-FIX-116 — Guardrail dos componentes depois da `REL-FIX-106`: o carregador obtido por um apelido de `module` (`const m = module; m.require.bind(m)`) passa; fechar a brecha (Opção A) ou declarar o limite com amostra limpa (Opção B) (só teste)

**Status:** Draft (2026-12-15)
**Tipo:** só teste e comentário de teste (SDC) · **Data:** 2026-12-15
**Origem:** item **B-173** de `docs/plano-conclusao-2026-12.md:223` (linha que começa com `| B-173 |`), aberta pelo gate e pela story da `REL-FIX-106` (B-141, ponto (1); `docs/stories/REL-FIX-106.guardrail-dos-componentes-contagem-do-l10-amostras-da-subida-por-parenteses-e-for-in-e-assinatura-de-metodo-em-tipo-so-teste.md`, seção "Tamanho", e `docs/qa/gates/REL-FIX-106-guardrail-dos-componentes-contagem-do-l10-amostras-da-subida-por-parenteses-e-for-in-e-assinatura-de-metodo-em-tipo-so-teste.yml`, `closure_proposals.linha_b_173`).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** 0,1 d (a do plano; palpite, não medido; Opção B é menor: ver "Custo medido das duas opções").
**Dependência:** B-141 (`REL-FIX-106`, Done, no `main`).
**Árvore do levantamento:** worktree `wt-b173`, branch `local/b173`, base `bd946b2` (`main` de hoje). Último commit do arquivo de teste: `bb2a084` (a `REL-FIX-106`); SHA-256 do arquivo na base `c58ca09a379f026006fb1409e9d9237f8e2365b660bb348ef902108fd2c2795f`, igual ao que a 106 fixou (o arquivo não mudou desde então).
**Numeração:** `REL-FIX-116` indicada pelo orquestrador; linhas novas do plano só **B-181** e **B-182** (ver "Textos propostos para o plano").
**Sem banco, sem migration, sem E2E, sem tela, sem `web/src`, sem `.github/`, sem `supabase/` e sem `.aiox-core/`.** Muda um arquivo de código: `web/tests/unit/guardrails/erros-nos-componentes.test.ts`.
**Como foi conferido:** leitura mais **execução**, em cópias `git archive HEAD` de `bd946b2` fora da árvore (`/tmp/claude-0/s/944647417887/scratchpad/sm-b173/`: `base`, `candA`, `candB`, `work2` (variante A'), `plant` com as amostras plantadas em `src/components/zz/`), `web/node_modules` por link só nas cópias, Node v22.23.5. Ferramentas próprias em `.../sm-b173/tools/` (sonda: cópia do arquivo de teste com um trecho no fim que chama `errorUseProblems` sobre fontes dadas; mutantes: troca de texto que falha se o trecho não casar como dito, restaura o arquivo no fim). "Arquivo" = o arquivo mais `guardrails-sem-import` (45 testes) com `node --experimental-strip-types --test`; "suíte" = `npm test` do `web/`.

## Problema

### Em linguagem simples

O projeto tem um teste que lê o código dos componentes como texto e recusa o que poderia esconder o carregador de módulos do Node (o `require`), porque por ele alguém poderia carregar a biblioteca `react-error-boundary`, proibida nos componentes (ela mostraria o motivo do erro na tela). O teste já recusa `module.require` quando usado como valor. Mas basta dar **outro nome** ao `module` (`const m = module`) e usar `m.require.bind(m)` para o carregador passar sem alarme, e o pacote proibido passa junto (`load('react-error-boundary')`). Isso foi medido e funciona de verdade no Node. Hoje **nenhum arquivo do projeto faz isso** (0 casos), então é uma porta aberta sem uso, não um defeito em produção.

A linha B-173 deixa duas saídas: **fechar a porta** (o teste passa a seguir o apelido dentro do arquivo) ou **dizer no cabeçalho do teste que a porta existe** e fixá-la com uma amostra que "passa", para ninguém achar que está protegida. Esta story mede o custo das duas e deixa a escolha ao `@po`.

### No código (lido na base `bd946b2`)

| O quê | Onde (`web/tests/unit/guardrails/erros-nos-componentes.test.ts`) | Fato |
|---|---|---|
| L10 (2), o comentário de limites | `:17` (uma linha física); o L11 é a `:18` | diz "module.require como valor (receptor por unwrap)" e, em "ficam fora, declarados", ".require como valor em outro receptor"; o apelido de `module` só aparece no motivo do custo ("ler só module deixaria passar `const m = module; const { require: r } = m`") |
| Receptor de `x.require` como valor | `:484` | `if (ts.isIdentifier(receiver) && receiver.text === 'module') loaderBad(node)`, com `receiver = unwrap(node.expression)` |
| Subida da atribuição (B-148 mexe aqui) | `:468-476` (`assignmentTarget`); o laço que lê os nós começa em `:477` | a Opção A insere um bloco entre `:476` e `:477` |
| Termos do L10 (2) | `:1885-1887` (`RF89_L10_TERMS`, 11 trechos); `REL-FIX-089 AC4` em `:1954` | cada trecho tem de aparecer **uma** vez no L10 |
| Amostras acusadas / limpas / custos da 089 | `AC1` `:1894` (`3e` `:1909`, `3f` `:1910`, `4a` `:1911`); `AC3` `:1926` (`l6` `:1934`, `c5` `:1944`, `c6` `:1946`) | `assertAccused` pede só que algum problema contenha o motivo; `assertClean` pede lista vazia |
| Números de linha do problema | `AC2` da 089, `:1917` | seis `deepEqual` com o array exato de problemas |

## Estado de hoje, medido (cada afirmação da linha reproduz)

**Base** `bd946b2`: arquivo **42 testes** (`grep -c '^test('`), arquivo mais `guardrails-sem-import` **45/45**; suíte **2748 testes, 0 falhas**, "Piso de cobertura: OK." (`npm test`, cópia `base`, exit 0). A linha cita a base `39f2df0` e a story da 106 cita 2714; **2748 é o número de hoje**.

Plantio em `src/components/zz/` (cópia `plant`, uma amostra por arquivo): `tsc --noEmit` **0** e `eslint src/components/zz` **0** nos 22 arquivos plantados (a1 a a6, n1 a n4, p1, p2, e1, e4 a e8, c0 a c3); JavaScript emitido por `tsc --module commonjs`, alvos ES2017 e ES2022, **entrega o módulo** (`require('node:path')` devolvido com `sep` igual a `"/"`; no enum, `E.go` vale 1, o tamanho de `sep`; na propriedade, `a6.require('node:path').sep` vale `"/"`). `errorUseProblems` sobre as mesmas fontes (sonda na cópia `base`):

| Forma (texto, arquivo `.ts`) | Problemas hoje | Opção A (cópia `candA`) |
|---|---|---|
| a1 `const m = module` / `const load = m.require.bind(m)` / `load('node:path')` | 0 | 1 |
| a2 `m.require.call(m, 'node:path')` | 0 | 1 |
| a3 o mesmo apelido dentro de um método | 0 | 1 |
| a4 dentro de um `set` de outro nome (`set go(v)`) | 0 | 1 |
| a5 num membro de enum de outro nome | 0 | 1 |
| a6 numa propriedade `require: (id: string) => unknown` do objeto | 0 | 1 |
| p1 `const load = m.require.bind(m)` e `load('react-error-boundary')` (o dano) | **0** | 1 |
| n1 `const { require: r } = m` | 1 (só pela desestruturação) | 1 |
| n2 `get require()` que devolve o apelido | 1 (só pelo nome) | 2 |
| n3 o mesmo acessor chamado `go` | **0** | 1 |
| n4 interface `Loader { require(id: string): unknown }` que tipa o apelido | 1 (só pelo nome) | 2 |
| p2 `m.require('react-error-boundary')` (chamada direta) | 1 (já reprovava, REL-FIX-041 AC4) | 1 |

Nota: formas extras sondadas, todas com 0 problemas hoje (com a Opção A: e1, e2, e3, e7, e8 e e9 dão 1; e4, e5 e e6 seguem 0): e1 `const m = module as NodeModule`, e2 `let m = module`, e3 `let m; m = module`, e7 parâmetro com valor padrão `module`, e8 `const l = m.require` e `l.call(m, …)`, e9 `m.require.bind(m)` como argumento de `.map`, e4 `const o = { m: module }` com `o.m.require.bind(o.m)`, e5 `f(module)` com `function f(n) { return n.require.bind(n) }`, e6 `const [m] = [module]`. Na cópia `plant`: e9 dá `tsc` TS2345 e e2 e e3 dão `eslint` `prefer-const` (o lint do projeto já barra essas três, e por isso não entram nos 22 arquivos plantados que dão 0); as outras formas compilam, passam o lint e entregam o módulo (a1 a a6, e1 e e4 a e8 rodadas no Node; p1 chega a pedir o pacote, `MODULE_NOT_FOUND`, ou seja, chama o carregador).

Falso positivo de uma regra que siga o apelido, no código de hoje: `= module` (regex `(=|,|\()\s*module\s*($|[,;)\]}])`) em **0 linhas** de `web/src`, `web/tests` e `web/scripts`, fora do arquivo de teste. A varredura por AST do identificador `module` fora de nome de propriedade (489 arquivos `.ts`, `.tsx`, `.js`, `.mjs`, `.cjs` de `web/src`, `web/tests`, `web/scripts`) acha **4 ocorrências, todas em `web/tests/unit/guardrails/leitura-local-erros.test.ts:477,516,517,518`**, onde `module` é uma variável de texto (nome de módulo importado), não o `module` do Node; esse arquivo está fora do alcance do guardrail (que lê `src/components`). Em `web/src`: **0**.

### Divergências da linha B-173 do plano

1. A linha foi medida em `39f2df0`; **tudo reproduz em `bd946b2`**: as seis formas (0 problemas, `tsc` 0, `eslint` 0, entregam), as cinco que reprovam só pelo nome (1 problema, com a de `get require()` chamada `go` dando 0). Só a suíte muda: **2748** hoje.
2. A linha diz "`= module` em 0 linhas de `web/src`, `web/tests`, `web/scripts` e `web/e2e`": **`web/e2e` não existe** (os E2E ficam em `web/tests/e2e`, coberto por `web/tests`). O resultado (0) vale; ver a varredura por AST acima, que acha 4 ocorrências de uma variável chamada `module` que não é o `module` do Node.
3. A linha diz que o apelido "aparece só como `.require como valor em outro receptor`" no L10 (2): conferido, e esse trecho trata de **outro receptor** (`process.mainModule.require`), não do apelido de `module`; o apelido só aparece no motivo do custo. Ou seja, o L10 (2) hoje **não diz** que `const m = module; m.require.bind(m)` passa.

## Sobreposição com as linhas B-148 e B-161 (ficam fora desta story)

Lidas as duas linhas (`docs/plano-conclusao-2026-12.md:198` e `:211`). **Nenhum ponto delas é feito aqui**; o que se sobrepõe é o **arquivo e regiões de texto vizinhas**:

| Linha | O que pede | Onde toca | Colisão com esta story |
|---|---|---|---|
| B-148 | (1) a subida de `assignmentTarget` passa por `as`, `satisfies`, `<T>` e `!`, ou declarar no L10 (2); (2) só registro | código `:468-476`; `AC1` da 089 (amostras ao lado de `3e`/`3f`); se a escolha for "declarar", o L10 (2) `:17` e `RF89_L10_TERMS` | **Opção A**: o bloco novo entra em `:476/:477`, colado em `assignmentTarget`; as amostras `5a` a `5e` entram no `AC1` ao lado de `3e`/`3f` (mesmo hunk provável); L10 `:17` e fim de `RF89_L10_TERMS` (`:1887`) mudam nas duas. **Opção B**: só L10 `:17`, fim de `RF89_L10_TERMS` e fim do `AC3`; sem código. Conflito de merge provável nas duas, e maior na A. Não medido por merge real (a B-148 não tem texto); só por distância de linhas |
| B-161 | amostras em `RF88_ARGS` (`:1775`, `a34` a `a37` em `:1809-1812`), caminho por `node_modules` e `String.raw` | L11 `:18` (adjacente física ao L10 `:17`), `RF88_ARGS`, `L11_TERMS` | só a vizinhança de linha física `:17`/`:18` (como a 106 já registrou, D6); nenhum trecho em comum |

Ordem: **esta story primeiro** (por ordem de número, como o orquestrador indicou); a B-148 e a B-161 rebaseiam depois, e o `@dev` delas mede de novo o numstat. A B-148 também pode ficar "mais fácil" depois da Opção A (o alvo de atribuição embrulhado em `as` e o apelido entram na mesma família), mas não se mede isso aqui.

## O que se escolhe: fechar ou declarar (custo medido)

**Opção A, fechar:** o guardrail passa a tratar como `module` os nomes ligados a ele **no próprio arquivo**: `const`, `let` ou `var` com inicializador `module` (subindo `as`, `satisfies`, `<T>`, `!` e parênteses, como `unwrap`), atribuição simples `m = module` e valor padrão de parâmetro `(m = module)`, repetido até o conjunto não crescer (apelido do apelido, mesmo declarado depois do uso). O receptor de `x.require` como valor é testado contra esse conjunto. É uma regra **por nome, sem escopo**.

**Opção B, declarar:** nenhuma regra muda. O L10 (2) passa a dizer que o apelido passa, com os dois exemplos medidos, e duas amostras limpas fixam isso (e viram "acusadas" no dia em que alguém fechar a brecha).

**Variante A' (medida, não proposta como desenho desta story):** reprovar o identificador `module` usado como valor em qualquer lugar que não seja receptor de acesso (`module.x`, `module['x']`) nem nome de propriedade. Fecha também array, objeto e função (`e4`, `e5`, `e6`), mas: (a) quebra **1 teste existente** na hora, o `REL-FIX-089 AC2` (`deepEqual` de dois dos seis casos, `ac2-5` e `ac2-6`, ganham um problema na linha do `module`; os outros quatro iguais), o que obriga editar asserção existente; (b) reprova também `const m = module; m.id` (medido) e, pela construção, `typeof module` (não sondado); (c) em `web/src` é 0 ocorrências. Fica para a **B-181**.

| Medida (cópias de `bd946b2`) | Opção A | Opção B |
|---|---|---|
| `numstat` do arquivo de teste (`git diff --no-index --numstat`) | **28 3** | **6 2** |
| Código de regra novo | 13 linhas em `errorUseProblems` (bloco antes do laço) e 1 linha trocada (`:484`) | nenhum |
| Amostras novas | `5a` a `5e` (acusadas, `AC1`), `l7`, `l8` (limpas, `AC3`), `c5b` (custo, `AC3`) | `l7`, `l7b` (limpas, `AC3`) |
| Trechos novos em `RF89_L10_TERMS` | 3 (de 11 para 14) | 1 (de 11 para 12) |
| `grep -c '^test('` do arquivo | 42 (igual) | 42 (igual) |
| Arquivo mais `guardrails-sem-import` | 45/45 | 45/45 |
| Suíte (`npm test`) | **2748/2748**, "Piso de cobertura: OK." (base + 0) | **2748/2748**, "Piso de cobertura: OK." (base + 0) |
| `eslint src/ scripts/ tests/` e `tsc --noEmit` | 0 e 0 | 0 e 0 |
| Formas do apelido fechadas (de 15 sondadas) | **12** (a1 a a6, e1, e2, e3, e7, e8, e9); passam ainda **3**: e4 (objeto), e5 (parâmetro de função), e6 (array) | 0 (as 15 passam) |
| O dano `load('react-error-boundary')` por apelido simples (p1) | reprova | passa, declarado |
| Custo novo | falso positivo por nome, sem escopo: `const m = module` numa função e `m.require` como valor de outro `m` (objeto comum) em outra função reprova (medido: forma `c1`, 1 problema); 0 casos em `web/src` | nenhum, mas a brecha segue aberta e declarada |
| Mutantes de código/comentário (adiante) | 12 de 12 mortos | 2 de 2 mortos (1 vivo na base) |
| Colisão provável com B-148 | maior (código ao lado de `assignmentTarget`) | menor (só texto) |

Os números da suíte da Opção A foram medidos antes de uma troca só de comentário de teste (rótulo `l7 e l8`); depois dela, arquivo mais `guardrails-sem-import` 45/45 e `eslint` do arquivo 0 (a suíte inteira não foi repetida).

**Proposta do `@sm` (a decisão é do `@po`): Opção B.** Motivos medidos: 0 caso real; a A não fecha a classe (3 de 15 formas seguem passando e o L10 teria de dizer isso do mesmo jeito, ou seja, a "declaração" é necessária nas duas); a A cria um custo novo de falso positivo por nome; a B custa 6 linhas e não toca o código perto do que a B-148 vai editar. Contra: a B deixa `load('react-error-boundary')` passar por apelido, que é a forma que o teste existe para impedir; a A a fecha para o apelido simples (as formas que um desenvolvedor escreveria sem querer). Se o dono entender que o risco real é "alguém escreve `const m = module` sem pensar", a A é a escolha.

## Valor

A: o caminho mais provável de burlar o alarme (`const m = module`, ou `let`/atribuição/valor padrão) passa a reprovar, com 12 mutantes provando cada ramo da regra. B: o limite deixa de ser silencioso: o cabeçalho diz que passa e duas amostras impedem que alguém "conserte" sem perceber que mudou o comportamento. Nas duas, nenhum arquivo real de hoje muda de resultado (A: a varredura real `REL-FIX-027 AC8/AC10` segue verde; 0 ocorrências de `module` como valor em `web/src`).

## Comportamento esperado

Nenhuma mudança do produto. `erros-nos-componentes.test.ts` **não ganha teste novo** (arquivo 42; suíte igual à base do `main` no momento, **2748 hoje, base + 0**); ganha amostras dentro de `AC1` e `AC3` da 089, trechos no `RF89_L10_TERMS` e frases no L10 (2). Se o `@po` preferir um teste novo só para o apelido (para o título dizer o que ele prova), a conta passa a base + 1 e o arquivo a 43; a story não propõe isso.

## Critérios de Aceitação

AC1 a AC4 valem para as duas opções; o `@po` mantém o bloco da opção escolhida e apaga o outro.

- **AC1 (nenhum teste afrouxado; comum).** `grep -c '^test('` do arquivo **42 antes e depois**; os 42 nomes iguais e na mesma ordem; nenhum `.skip(`, `.todo(` nem `.only(`; as linhas existentes de `assertAccused` e `assertClean` iguais (só **crescem**); `RF89_L10_TERMS` com os 11 antigos intactos e na mesma ordem; `REL-FIX-083 AC4`, `REL-FIX-088 AC4` e `REL-FIX-089 AC2` verdes sem edição de asserção.
- **AC2 (arquivos reais; comum).** `web/src`, `web/package.json` e os dois `package-lock.json` sem diff; `REL-FIX-027 AC8/AC10` (a varredura real) verde; `guardrails-sem-import` verde.
- **AC3 (gate; comum).** `npm run lint`, `npm run typecheck` e `npm test` verdes da raiz; suíte **base + 0** (2748 sobre `bd946b2`; no CI vale a base do `main` no momento, mais 0); "Piso de cobertura: OK."; `npm run check:migrations` verde. `git diff --name-only` contra `bd946b2`: o arquivo de teste e a story; `web/src` e `.github/` sem diff.
- **AC4 (higiene; comum).** Dados sintéticos, sem PII; nenhum caractere invisível literal no arquivo nem na story (Cf, Zs fora de U+0020, CR).
- **AC5-A (Opção A: a regra; B-173 "reprovam").** `5a` a `5e` entram no `AC1` da 089 (`assertAccused` com `LOADER_PROBLEM`), texto exato adiante. Hoje (base), as cinco formas equivalentes dão 0 problemas (sondadas); com a regra, 1 cada. Os mutantes MA1 a MA9 morrem (1 de 45 ou mais, cada um).
- **AC6-A (Opção A: limites e custo).** `l7` (m que não é `module`) e `l8` (apelido por array, objeto e parâmetro de função) entram no `AC3` como **limpas**; `c5b` (m de outra função) entra como **custo acusado**; o L10 (2) diz os três, e os três trechos novos entram em `RF89_L10_TERMS`. Os mutantes MA10 a MA12 morrem. Nenhum custo do L10 (2) é reduzido (n1, n2, n4 seguem acusados; `c5`, `1d`, `1e`, `c6`, `c7`, `c8`, `c9` iguais).
- **AC5-B (Opção B: declarar).** `l7` e `l7b` entram no `AC3` da 089 como **limpas** (`assertClean`), texto exato adiante; o L10 (2) diz que o apelido passa (frase F-B) e o trecho novo entra em `RF89_L10_TERMS`. O mutante MB1 morre (1 de 45) e MB2 (a regra seguir o apelido `m`) passa de **vivo (0/45 na base)** a morto (1/45, pela `l7`).
- **AC6-B (Opção B: custos intactos).** Nenhuma regra e nenhum custo do L10 (2) muda; n1, n2 e n4 seguem 1 problema; a amostra `l7` diz em comentário que vira "acusada" quando a brecha for fechada.

## Amostras, regra e frases

### Opção A: código, amostras, frases (texto aplicado em `candA`)

Bloco novo, entre o fim de `assignmentTarget` (`:476`) e o laço `for (const node of descendants(sf))` (`:477`):

```ts
  /** Nomes que valem module no arquivo: module e as ligações que o recebem (const, let, var, atribuição simples e valor padrão de parâmetro, subindo os embrulhos de unwrap), até não crescer. */
  const moduleNames = new Set<string>(['module'])
  const moduleLinks: Array<[string, string]> = []
  for (const node of descendants(sf)) {
    const target = ts.isVariableDeclaration(node) || ts.isParameter(node) ? node.name : ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken ? node.left : null
    const source = ts.isBinaryExpression(node) ? node.right : ts.isVariableDeclaration(node) || ts.isParameter(node) ? node.initializer : undefined
    const from = source && unwrap(source)
    if (target && ts.isIdentifier(target) && from && ts.isIdentifier(from)) moduleLinks.push([target.text, from.text])
  }
  for (let grew = true; grew;) {
    grew = false
    for (const [name, from] of moduleLinks) if (moduleNames.has(from) && !moduleNames.has(name)) { moduleNames.add(name); grew = true }
  }
```

Linha `:484`: `receiver.text === 'module'` passa a `moduleNames.has(receiver.text)`.

`AC1` da 089, antes da `4a`:

```ts
    // 5a a 5e: o apelido de module no arquivo, seguido por nome; 5e declara o apelido depois do uso (a cadeia fecha em mais de uma volta).
    ['5a const m = module; m.require.bind(m)', RF41_MODULE, `const m = module\nconst load = m.require.bind(m)\nexport const x = load(${RF89_PKG})\n`],
    ['5b const m = module as NodeModule', RF41_MODULE, `const m = module as NodeModule\nexport const x = m.require.call(m, ${RF89_PKG})\n`],
    ['5c let m; m = module', RF41_MODULE, `let m: NodeModule\nm = module\nexport const x = m.require.bind(m)(${RF89_PKG})\n`],
    ['5d parâmetro com valor padrão module', RF41_MODULE, `export function f(m: NodeModule = module) { return m.require.bind(m)(${RF89_PKG}) }\n`],
    ['5e apelido do apelido, declarado depois do uso', RF41_MODULE, `let b: NodeModule\nexport function init() { b = a }\nconst a = module\nexport const x = b.require.bind(b)(${RF89_PKG})\n`],
```

`AC3` da 089, no fim da lista de limpas, e antes da `c6` na lista de custos:

```ts
    // l7 e l8: m que não é module passa; o apelido que a regra não alcança (fora, declarado no L10 (2)) também passa.
    ['l7 m que não é module', RF41_MODULE, 'const m = { require: 1 }\nexport const v = m.require\n'],
    ['l8 apelido de module em array, objeto e parâmetro', RF41_MODULE,
      `const [m] = [module]\nconst o = { m: module }\nfunction f(n: NodeModule) { return n.require.bind(n) }\nexport const x = [m.require.bind(m)(${RF89_PKG}), o.m.require.bind(o.m)(${RF89_PKG}), f(module)(${RF89_PKG})]\n`],
    // (lista de custos)
    ['c5b m de outra função com m.require', RF41_MODULE, 'export function f() { const m = module; return typeof m.id }\nexport function g() { const m = { require: 1 }; return m.require }\n'],
```

`RF89_L10_TERMS`, três trechos no fim: `'seguidos por nome até não crescer'`, `'o apelido seguido sem ler o escopo'`, `'const [m] = [module], { m: module }.m, f(module)'`.

Três trocas no L10 (2) (`:17`), cada trecho novo aparece **uma** vez (conferido pelo `AC4` da 089 na cópia):

| # | Trecho da base | Passa a |
|---|---|---|
| 1 | `module.require como valor (receptor por unwrap)` | `module.require como valor (receptor por unwrap, ou um apelido de module no arquivo: const, let ou var, atribuição simples e valor padrão de parâmetro que recebem module, seguidos por nome até não crescer)` |
| 2 | `a ligação chamada require (const { require } = props) e o nome require` | `a ligação chamada require (const { require } = props), o apelido seguido sem ler o escopo (m.require em outra função, com m de outro objeto, também reprova) e o nome require` |
| 3 | `ficam fora, declarados: .require como valor em outro receptor (process.mainModule.require, Module.prototype.require.call), ` | o mesmo, mais `o apelido que não é ligação simples (const [m] = [module], { m: module }.m, f(module) com o parâmetro lido por m), ` antes de `o pacote em variável (L8)` |

Diff exato: `/tmp/claude-0/s/944647417887/scratchpad/sm-b173/out/opcaoA.diff` (SHA-256 `823828109725cdfa3cbefb1cdc1cd5149de167e43e929ca1d5a03e15754b5ed0`; caminhos `X/web/...`, `numstat` 28 3); arquivo resultante `/tmp/claude-0/s/944647417887/scratchpad/sm-b173/candA/web/tests/unit/guardrails/erros-nos-componentes.test.ts` (SHA-256 `13ce35c6e34292982422620f3f6c3e3e6fb8fa558c9ded429a91695b20ecca8a`). As linhas novas não usam "todo", "sempre" nem "nenhum" (busca por palavra).

### Opção B: amostras e frase (texto aplicado em `candB`)

`AC3` da 089, no fim da lista de limpas:

```ts
    // l7: o apelido de module entrega o carregador e passa (limite declarado no L10 (2)); só o nome require, na desestruturação e no acessor, o acusa (c5, 1d).
    ['l7 const m = module; const load = m.require.bind(m); load(pacote)', RF41_MODULE, `const m = module\nconst load = m.require.bind(m)\nexport const x = load(${RF89_PKG})\n`],
    ['l7b m.require.call(m, pacote)', RF41_MODULE, `const m = module\nexport const x = m.require.call(m, ${RF89_PKG})\n`],
```

`RF89_L10_TERMS`, um trecho no fim: `'const load = m.require.bind(m) e load(pacote) passam'`. Uma troca no L10 (2): depois de `Module.prototype.require.call), ` em "ficam fora, declarados", antes de `o pacote em variável (L8)`:

`o apelido de module (const m = module; const load = m.require.bind(m) e load(pacote) passam, como m.require.call(m, pacote); const { require: r } = m e o acessor get require() que devolve o apelido reprovam só pelo nome), `

Diff exato: `.../sm-b173/out/opcaoB.diff` (SHA-256 `c14c3dd24aea885fb4c19f03bb5b90c624ad00f768988d7f6b5405871f393028`, `numstat` 6 2); arquivo resultante `.../sm-b173/candB/web/tests/unit/guardrails/erros-nos-componentes.test.ts` (SHA-256 `cf27a5d2964c765d228cb28965609da4ecd37381215b2b4b74200119f19345e5`). Sem "todo", "sempre" nem "nenhum" nas linhas novas.

### Frases do L10 (2), com a verdade conferida por execução

| # | Opção | Frase | Verdade conferida por |
|---|---|---|---|
| F-A1 | A | "module.require como valor (receptor por unwrap, ou um apelido de module no arquivo: const, let ou var, atribuição simples e valor padrão de parâmetro que recebem module, seguidos por nome até não crescer)" | `5a` a `5e` acusadas (1 problema cada, sonda); `candA` 45/45; MA1 a MA6 e MA9 matam cada ramo |
| F-A2 | A | "o apelido seguido sem ler o escopo (m.require em outra função, com m de outro objeto, também reprova)" | forma `c5b` (`c1` na sonda): 1 problema; `c0` (`const m = { require: 1 }; m.require`, sem apelido no arquivo) dá 0 |
| F-A3 | A | "o apelido que não é ligação simples (const [m] = [module], { m: module }.m, f(module) com o parâmetro lido por m)" | `l8` limpa (0 problemas) na sonda e no `AC3`; as três entregam o módulo no Node (e4, e5 e e6 plantadas, ES2017 e ES2022) |
| F-B | B | "o apelido de module (const m = module; const load = m.require.bind(m) e load(pacote) passam, como m.require.call(m, pacote); const { require: r } = m e o acessor get require() que devolve o apelido reprovam só pelo nome)" | a1, a2, p1: 0 problemas; n1: 1 (desestruturação); n2: 1, e o mesmo acessor chamado `go` (n3) dá 0, ou seja, só o nome reprova; as três primeiras entregam o módulo (ES2017 e ES2022) |

### Mutantes, medidos (arquivo mais `guardrails-sem-import`, 45 testes; uma troca por vez; falhas/45)

**Opção A**, sobre `candA` (a base não tem o código, então "vivo na base" não se aplica a MA1 a MA9; MA7 é a regra da base com os testes novos):

| Id | Troca | Resultado | Quem mata |
|---|---|---|---|
| MA1 | `target` sem `VariableDeclaration` | 2/45 | `AC1` e `AC3` da 089 |
| MA2 | `target` sem `Parameter` | 1/45 | `AC1` (`5d`) |
| MA3 | `target` sem a atribuição `=` | 1/45 | `AC1` (`5c`) |
| MA4 | origem sem `unwrap` | 1/45 | `AC1` (`5b`) |
| MA5 | uma volta só (sem repetir até não crescer) | 1/45 | `AC1` (`5e`) |
| MA6 | sem transitividade (`from === 'module'`) | 1/45 | `AC1` (`5e`) |
| MA7 | receptor só `module` (a base) | 2/45 | `AC1` e `AC3` |
| MA8 | receptor qualquer identificador | 3/45 | `REL-FIX-083 AC2`, `REL-FIX-088 AC2`, `REL-FIX-089 AC3` |
| MA9 | origem sem `Parameter` | 1/45 | `AC1` (`5d`) |
| MA10 a MA12 | último caractere de cada um dos 3 trechos novos do L10 trocado por `#` | 1/45 cada | `REL-FIX-089 AC4` |

**Opção B**, sobre `candB`:

| Id | Troca | Base | `candB` | Quem mata |
|---|---|---|---|---|
| MB1 | último caractere do trecho novo do L10 trocado por `#` | não se aplica (o trecho não existe) | 1/45 | `REL-FIX-089 AC4` |
| MB2 | `receiver.text === 'module'` passa a `=== 'module' \|\| === 'm'` (a regra segue o apelido) | **vivo, 0/45** | 1/45 | `REL-FIX-089 AC3` (`l7`) |

### Regra de parada do gate (proposta do `@sm`; a fixada é a do `@po`)

1. **Confere e para:** `numstat` e SHA-256 do arquivo de teste iguais aos fixados (ou os do rebase, D5); os mutantes da opção escolhida na contagem acima; 42 nomes de `test(` iguais; frases da opção escolhida verdadeiras por execução; `lint`, `typecheck`, `test` (base + 0, "Piso de cobertura: OK.") e `check:migrations` verdes.
2. **Vira linha nova, sem iteração:** forma que entregue o carregador e passe (B-181); falso positivo por nome só em arquivo hipotético (B-182, se a A); frase do L10 (2) fora dos trechos contados com mutante vivo; mutante equivalente; o que a B-148 e a B-161 já cobrem.
3. **Itera (volta ao `@dev`):** frase falsa por execução; mutante da lista vivo na cabeça; teste existente afrouxado; diff fora do arquivo de teste e da story (salvo a linha do plano); gate vermelho.
4. **Máximo de iterações: 1.**

## Textos propostos para o plano (o `@sm` não edita o plano; uma linha física cada, 7 barras)

Só **B-181** e **B-182**. A B-182 só entra se o `@po` escolher a Opção A.

```text
| B-181 | Guardrail `web/tests/unit/guardrails/erros-nos-componentes.test.ts` depois da `REL-FIX-116` (B-173), só teste: o carregador obtido por um apelido de `module` que não é ligação simples passa no guardrail com a regra da Opção A e sem regra (Opção B): `const [m] = [module]` com `m.require.bind(m)`, `const o = { m: module }` com `o.m.require.bind(o.m)` e `f(module)` com `function f(n: NodeModule) { return n.require.bind(n) }` (0 problemas em `errorUseProblems` em cada; `tsc --noEmit` 0, `eslint` 0 e JavaScript em CommonJS, ES2017 e ES2022, entregando o módulo; medido pelo `@sm` em cópias de `bd946b2`). Variante medida: reprovar o identificador `module` usado como valor fora de receptor de acesso e de nome de propriedade fecha as três, mas quebra o `REL-FIX-089 AC2` (dois dos seis `deepEqual` ganham um problema na linha do `module`: obriga editar asserção existente) e reprova também `const m = module; m.id`; caso real hoje: 0 (`module` como valor em 0 ocorrências de `web/src`). Conserto candidato: seguir também array, objeto e parâmetro, ou a variante acima com o `AC2` editado por decisão do `@po`, ou manter declarado com as três como amostra limpa (`l8` da Opção A). Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-173 (REL-FIX-116) | 0,1 d (palpite, não medido) | as três formas reprovam, ou seguem declaradas no L10 (2) com amostra limpa; zero ocorrências no código de hoje, sem exceção nova; sem teste existente afrouxado (editar o `AC2` só por decisão do `@po`); `lint`, `typecheck` e `test` verdes |
```

```text
| B-182 | Guardrail `web/tests/unit/guardrails/erros-nos-componentes.test.ts` depois da `REL-FIX-116` (B-173, Opção A), só teste: o apelido de `module` é seguido por nome, sem escopo; `export function f() { const m = module; return typeof m.id }` junto com `export function g() { const m = { require: 1 }; return m.require }` reprova `g` (1 problema, `LOADER_PROBLEM`, amostra `c5b`), embora o `m` de `g` não seja `module`; custo declarado no L10 (2). Caso real hoje: 0 (`= module` em 0 linhas de `web/src`, `web/tests` e `web/scripts`, fora do arquivo de teste). Conserto candidato: resolver o nome pelo escopo (declaração mais próxima) antes de tratar como `module`; ou manter declarado. Baixíssima prioridade | `@sm` `@po` `@dev` `@qa` | B-173 (REL-FIX-116) | 0,1 d (palpite, não medido) | `g` deixa de reprovar sem abrir a forma `const m = module; m.require.bind(m)` dentro do mesmo escopo; ou segue declarado; sem teste existente afrouxado; `lint`, `typecheck` e `test` verdes |
```

Prefixos para a linha B-173 (o orquestrador o põe antes do texto atual, que segue sem edição; sem barra no prefixo, de modo que a linha completa segue com 7):

```text
Opção A: | B-173 | **Implementada pela REL-FIX-116 (Opção A: o guardrail segue o apelido de `module` no arquivo)** (PR {PR}, merge {merge}, CI do PR {CI}; story `REL-FIX-116`; muda só `web/tests/unit/guardrails/erros-nos-componentes.test.ts` (numstat do `@dev`, previsto 28 3 sobre `bd946b2`) e a story; `web/src` sem diff; sem teste novo (arquivo 42, suíte igual à base do `main` mais 0); as formas por array, objeto e parâmetro de função seguem passando e vão para a B-181; o falso positivo por nome sem escopo vai para a B-182). Texto original da linha: (continua com o texto atual da linha, sem edição)
Opção B: | B-173 | **Implementada pela REL-FIX-116 (Opção B: o limite fica declarado no L10 (2) e fixado por amostra limpa)** (PR {PR}, merge {merge}, CI do PR {CI}; story `REL-FIX-116`; muda só `web/tests/unit/guardrails/erros-nos-componentes.test.ts` (numstat do `@dev`, previsto 6 2 sobre `bd946b2`) e a story; `web/src` sem diff; sem teste novo (arquivo 42, suíte igual à base do `main` mais 0); o fechamento da brecha vai para a B-181). Texto original da linha: (continua com o texto atual da linha, sem edição)
```

(Cada prefixo acima começa com `| B-173 | `, que substitui o início da linha; "Opção A:" e "Opção B:" são rótulos desta story, não vão para o plano.)

## Tarefas

- [ ] `@po` escolhe a opção (D1), fixa o texto exato das frases e a regra de parada, e apaga da story o bloco da opção não escolhida.
- [ ] `@dev` escreve primeiro as amostras e os trechos novos e mede o vermelho (Opção A: `5a` a `5e` e `c5b` falham sem a regra, MA7; Opção B: MB2 vivo na base), depois aplica a mudança.
- [ ] `@dev` mede os mutantes da opção escolhida e roda `lint`, `typecheck`, `test` e `check:migrations` da raiz; confere as frases por execução; atualiza a File List.
- [ ] Orquestrador refaz o `numstat` depois do rebase, se B-148 ou B-161 entrarem primeiro (D5).

## Riscos

- **Colisão com B-148 e B-161** no L10 `:17`, no fim de `RF89_L10_TERMS` e nas listas do `AC1`/`AC3`: conflito de merge, não de comportamento; rebase do orquestrador (D5). Maior na Opção A (código ao lado de `assignmentTarget`).
- **Opção A não fecha a classe**: array, objeto e função seguem passando (3 de 15 formas sondadas); a frase do L10 diz isso e a B-181 guarda o resto. Um gate que ache outra forma vira linha, não iteração.
- **Opção A, falso positivo por nome**: aceito e declarado (c5b); 0 casos em `web/src`; se algum componente futuro usar `m` com outro sentido e `.require` como valor, o teste reprova (falha fechado).
- **Opção B, brecha aberta e declarada**: `load('react-error-boundary')` por apelido passa; o L10 diz; só uma revisão humana pega.
- **Contagem por trecho frágil**: uma edição legítima futura do L10 (2) que reescreva um trecho contado obriga a mexer no teste (preço de provar o comentário, como na 106).
- **`let` nas amostras `5c` e `e2`/`e3`**: o lint do projeto (`prefer-const`) já barra essas formas no código real; as amostras são texto e valem como forma que o guardrail lê.

## Fora de escopo

- As linhas **B-148** (subida por `as`, `satisfies`, `!`) e **B-161** (amostras de texto cru, caminho por `node_modules`, `String.raw`): o mesmo arquivo, outros pontos; virão depois, em sequência.
- Reduzir os custos do L10 (2) (a B-173 diz "só depois"): fica fora; `n1`, `n2` e `n4` seguem reprovando pelo nome.
- Seguir array, objeto e parâmetro de função, ou reprovar `module` como valor em qualquer lugar (variante A'): B-181.
- Resolver o apelido por escopo: B-182.
- Qualquer mudança em `web/src`, em outro guardrail, em `.github/` ou no L11.

## Não conferido

- **CI** e Node 22.18.0 do CI (aqui v22.23.5); CodeRabbit (só no WSL do dono).
- **Turbopack**/`next build` sobre as formas plantadas: só `tsc`, `eslint` e Node (CommonJS emitido pelo `tsc`); a suíte inteira com o plantio.
- `npm run check:migrations` e `npm run typecheck`/`lint` **da raiz** nas cópias com a mudança: medi `eslint src/ scripts/ tests/` e `tsc --noEmit` dentro de `web/` (0 e 0) e `npm test` de `web/`; `check:migrations` não foi rodado (a mudança não toca `supabase/`).
- A suíte inteira da Opção A depois da troca só de comentário (rótulo `l7 e l8`): só o arquivo mais `guardrails-sem-import` (45/45) e o `eslint` do arquivo.
- A colisão real de merge com B-148 e B-161 (só distância de linhas; as duas linhas não têm texto aplicado).
- Equivalentes: não procurei mutante equivalente da regra da Opção A; o mutante que tira o teste `!moduleNames.has(name)` do laço trava o laço (não foi rodado).
- Formas fora das 15 sondadas (`<T>x` na esquerda, `(m as X) = module`, `Object.assign`, `with`, objetos com `Symbol`): não sondadas; `(m as X) = module` toca a B-148.
- Que as quatro ocorrências de `module` em `leitura-local-erros.test.ts` sejam todas variável de texto: conferi as linhas `:477` (propriedade `module?: string`) e `:516-518` (variável do laço `for (const [name, module] of expected)`), não o resto do arquivo.
- Estimativa de 0,1 d (palpite do plano); a da Opção B não medi.

## Decisões abertas para o `@po`

| # | Decisão | Proposta do `@sm` | Motivo |
|---|---|---|---|
| D1 | Fechar (A) ou declarar (B) | **B** | 0 caso real; a A não fecha a classe e cria falso positivo por nome; a B custa 6 linhas. Se o dono quer o apelido simples barrado, **A** |
| D2 | Se A: aceitar o custo por nome, sem escopo (c5b, B-182) | aceitar | resolver escopo é regra maior; 0 casos em `web/src` |
| D3 | Texto exato das frases F-A1 a F-A3 ou F-B | o texto acima | conferido por execução; sem "todo", "sempre", "nenhum" |
| D4 | Teste novo (arquivo 43, base + 1) para o apelido | **não** (base + 0, como a 106) | menos superfície; as amostras vivem no `AC1` e no `AC3` |
| D5 | Ordem de merge | **esta story primeiro**; B-148 e B-161 rebaseiam e o `@dev` delas mede o `numstat` de novo | L10 `:17`/L11 `:18` vizinhos e hunks do `AC1`/`AC3` próximos |
| D6 | Linhas do plano | **B-181** (residual do apelido) e **B-182** (só se A) | texto acima; nenhum outro número |

## Invariantes respeitados

Só teste e comentário de teste. Nada em `web/src`, `.github/`, `supabase/`, `.aiox-core/` nem `.claude/CLAUDE.md`; `docs/plano-conclusao-2026-12.md` e `docs/STATUS.md` sem edição. Sem PII (amostras sintéticas). Sem service role, sem cron, sem produção. Migrations intactas. Artigo IV: cada AC rastreia a B-173 (`"reprovam, ou seguem declarados no L10 (2) com amostra limpa"`); as frases que forem para o `main` são verdadeiras por execução (tabela de frases).

## File List

Prevista (a opção escolhida define o `numstat`):

- `web/tests/unit/guardrails/erros-nos-componentes.test.ts` (A: bloco de regra, linha `:484`, `5a` a `5e`, `l7`, `l8`, `c5b`, 3 trechos e 3 trocas de L10; B: `l7`, `l7b`, 1 trecho e 1 troca de L10; nenhum teste novo)
- `docs/stories/REL-FIX-116.guardrail-dos-componentes-carregador-obtido-por-apelido-de-module-fechar-ou-declarar-so-teste.md` (esta story)

Medido pelo `@sm` nas cópias: `numstat` do arquivo de teste **28 3** (A) e **6 2** (B) sobre `bd946b2`; nenhum outro arquivo de código.

## Validação do `@sm` (`story-draft-checklist`)

| Seção | Resultado | Nota |
|---|---|---|
| 1. Meta e contexto | PASS | meta (fechar ou declarar o apelido de `module`), origem B-173 com linha, dependência (106 no `main`), valor |
| 2. Guia técnico | PASS | arquivo, linhas da base, bloco de código exato, trocas de L10 e amostras com texto; duas opções com `numstat` medido |
| 3. Referências | PASS | plano `:223`, `:198`, `:211`; story e gate da 106; `:17`, `:468-476`, `:484`, `:1885`, `:1894`, `:1926`, `:1954` conferidos na base |
| 4. Auto-contenção | PARTIAL | a escolha A ou B, o texto exato das frases e a regra de parada são decisão do `@po` (D1, D3) |
| 5. Testabilidade | PASS | cada AC com mutante e número medido; 12 mutantes (A) e 2 (B); suíte base + 0 |
| 6. CodeRabbit | N/A | condicional; só roda no WSL do dono |

Resultado: **READY para o `@po`** (GO condicionado a D1). Hash, contagens e resultados só de saída de comando desta sessão.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-15 | 0.1 | Rascunho (Draft) da `REL-FIX-116`, item B-173 do plano, sobre `bd946b2`: Opção A (seguir o apelido, `numstat` 28 3, 12 mutantes mortos) e Opção B (declarar, `numstat` 6 2, 2 mutantes mortos, 1 vivo na base); suíte 2748 (base + 0) nas duas; sobreposição com B-148 e B-161; linhas B-181 e B-182 propostas | River (`@sm`) |
