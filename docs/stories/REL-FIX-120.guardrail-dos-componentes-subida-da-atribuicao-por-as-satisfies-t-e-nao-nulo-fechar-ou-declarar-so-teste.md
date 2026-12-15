# REL-FIX-120 — Guardrail dos componentes depois da `REL-FIX-116`: a subida do alvo de atribuição desestruturada não passa por `as`, `satisfies`, `<T>` nem `!`; fechar (subir os quatro embrulhos) ou declarar no L10 (2) com amostras limpas (só teste)

**Status:** Draft (2026-12-15)
**Tipo:** só teste e comentário de teste (SDC) · **Data:** 2026-12-15
**Origem:** item **B-148** de `docs/plano-conclusao-2026-12.md:198` (linha que começa com `| B-148 |`), aberta pelo gate da `REL-FIX-106` (B-141), achados low `TEST-RF106-01` e `OBS-RF106-01` (`docs/qa/gates/REL-FIX-106-guardrail-dos-componentes-contagem-do-l10-amostras-da-subida-por-parenteses-e-for-in-e-assinatura-de-metodo-em-tipo-so-teste.yml`, `issues`; story `docs/stories/REL-FIX-106.guardrail-dos-componentes-contagem-do-l10-amostras-da-subida-por-parenteses-e-for-in-e-assinatura-de-metodo-em-tipo-so-teste.md`).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** 0,05 d (a do plano; palpite, não medido).
**Dependência:** B-141 (`REL-FIX-106`, Done) e B-173 (`REL-FIX-116`, Done, no `main`: o arquivo de teste já tem o trecho do apelido de `module` no L10 (2) e as amostras `l7` e `l7b`).
**Árvore do levantamento:** worktree `wt-b148`, branch `local/b148`, base `c0cd651` (`origin/main`, merge do PR #189). Último commit do arquivo de teste: `cf7dccc` (a `REL-FIX-116`); SHA-256 do arquivo na base `4ec446760ddaad8c65e93dc69c89a6c9f81c91fd89764d70ca9fb1a9c15d5754` (igual ao que a 116 fixou).
**Numeração:** `REL-FIX-120` indicada pelo orquestrador; linhas novas do plano, se houver, a partir da **B-188** (ver "Textos para o plano").
**Sem banco, sem migration, sem E2E, sem tela, sem `web/src`, sem `.github/`, sem `supabase/` e sem `.aiox-core/`.** Muda um arquivo de código: `web/tests/unit/guardrails/erros-nos-componentes.test.ts`.
**A escolha entre as duas saídas da linha é do `@po`; esta story mede as duas e não escolhe** (ver "Decisões abertas para o `@po`").
**Como foi conferido:** leitura mais **execução**, em cópias `git archive HEAD` de `c0cd651` fora da árvore, em `/tmp/claude-0/s/944647417887/scratchpad/sm-b148/`: `base` (sem mudança), `candA` e `candB` (as duas saídas aplicadas por script próprio, `tools/apply.py`), `mutBase`, `mutA`, `mutB` (cópias dos mutantes), `old106` (`39f2df0`), `noc6b` (a base sem a `c6b`), `plant` (plantio em `src/components/zz/`); `web/node_modules` por link só nas cópias; Node v22.23.5. "Arquivo" = o arquivo mais `guardrails-sem-import` (45 testes) com `node --experimental-strip-types --test`; "suíte" = `npm test`. Sonda: cópia do arquivo de teste com um trecho no fim que chama `errorUseProblems` sobre fontes dadas (só na cópia).

## Problema

### Em linguagem simples

O projeto tem um teste que lê o código dos componentes como texto e recusa o que poderia esconder o carregador de módulos do Node (o `require`), porque por ele alguém poderia carregar a biblioteca `react-error-boundary`, proibida nos componentes (ela mostraria o motivo do erro na tela). Uma das formas que o teste reconhece é a "desestruturação por atribuição" do `require` (`[{ require: box.r }] = [module]`): ele procura o objeto `{ require: ... }` e sobe por fora dele (parênteses, lista, espalhamento, objetos aninhados) para ver se aquele objeto está do lado esquerdo de um `=` ou de um `for`.

A subida **não atravessa quatro embrulhos de tipo do TypeScript** (`as`, `satisfies`, `<T>` e o `!`). Se alguém escrever `[{ require: box.r } as never] = [module]`, o teste não vê nada (0 problemas), embora o carregador seja entregue. Isso foi medido e funciona de verdade no Node. Duas coisas amenizam: (1) o compilador do projeto (`tsc`, o `typecheck`) **recusa** a forma (erro TS2364), então só passa se alguém escrever, na linha de cima, um comentário `// @ts-expect-error` que manda o compilador calar; (2) hoje **nenhum arquivo do projeto faz isso** (0 casos). É uma porta aberta sem uso, não um defeito em produção.

A linha B-148 deixa duas saídas: **fechar a porta** (o teste passa a subir também pelos quatro embrulhos, com uma amostra acusada para cada) ou **dizer no cabeçalho do teste que a porta existe** e fixá-la com amostras que "passam", para ninguém achar que está protegida. Esta story mede as duas; a escolha é do `@po`.

Há ainda um segundo ponto, só de texto: a story da `REL-FIX-106` diz que nenhum mutante de código é morto só pela amostra `c6b`; isso não vale (ver "Ponto (2): OBS-RF106-01"). Nada muda no teste por causa dele.

### No código (lido na base `c0cd651`)

| O quê | Onde (`web/tests/unit/guardrails/erros-nos-componentes.test.ts`) | Fato |
|---|---|---|
| Subida do alvo de atribuição | `:468-476` (`assignmentTarget`); o laço que lê os nós começa em `:477`; o uso em `:488` | o `while` sobe por `isParenthesizedExpression`, `isArrayLiteralExpression`, `isSpreadElement`, `isSpreadAssignment`, `isObjectLiteralExpression` e `PropertyAssignment` com `initializer === top`; termina em `=` (com `parent.left === top`) ou em `for-of`/`for-in` (com `parent.initializer === top`) |
| Subida da chamada direta (modelo) | `:460-465` (`directCallee`) | sobe por parênteses, `as`, `satisfies`, `<T>` e `!` (a lista de embrulhos de `unwrap`); a subida do alvo de atribuição não tem esses quatro |
| L10 (2), o comentário de limites | `:17` (uma linha física); o L11 é a `:18` | a frase da subida do alvo: "na atribuição, o objeto literal alvo de =, de for-of ou de for-in, subindo parênteses, array, espalhamento de array ou de objeto e objetos aninhados"; a expressão "subindo parênteses, as, satisfies, <T> e !" aparece **uma vez**, mas na frase da chamada direta ("fora da chamada direta"), não na do alvo; o texto não diz que a subida do alvo passa por esses embrulhos (nenhuma frase falsa) |
| Termos do L10 (2) | `:1885-1888` (`RF89_L10_TERMS`, 12 trechos); `REL-FIX-089 AC4` em `:1958` | cada trecho tem de aparecer **uma** vez no L10 |
| Amostras acusadas da subida | `REL-FIX-089 AC1` `:1895`; `3a` a `3f` em `:1905-1911`, `4a` a `4c` em `:1912-1914` | `assertAccused` pede só que algum problema contenha o motivo |
| Amostras limpas e custos | `REL-FIX-089 AC3` `:1927`; `l6` `:1935`, `l7` e `l7b` `:1938-1939`; `c5` `:1948`, `c6b` `:1951` | `assertClean` pede lista vazia |
| Números de linha do problema | `REL-FIX-089 AC2`, `:1918` | seis `deepEqual` com o array exato de problemas |

## Estado de hoje, medido (cada afirmação da linha reproduz)

**Base** `c0cd651`: arquivo **42 testes** (`grep -c '^test('`), arquivo mais `guardrails-sem-import` **45/45** (45 pass, 0 fail); suíte **2755 testes, 2755 pass, 0 fail, 0 skipped, 0 todo**, "Piso de cobertura: OK.", `npm test` exit 0 na cópia `base` (log `sm-b148/npm-test-base.log`). A linha cita as bases `db62526` e `39f2df0` (2714 testes) e a regra comum cita 2680; **2755 é o número de `c0cd651`**; o `main` do dia muda de novo (vale "base do `main` + 0").

Sonda (`errorUseProblems` com o módulo de teste `src/components/x/reexporta.ts`, a fonte com `const box: { r?: (id: string) => unknown } = {}`, a linha da forma e `export const m = box.r?.('react-error-boundary')`), na base `c0cd651`, com a regra de hoje, com a Opção A aplicada e com a Opção B aplicada (a B só muda texto e amostras: o resultado é o da base):

| Forma (texto, arquivo `.ts`) | Problemas hoje | Opção A | Opção B |
|---|---|---|---|
| controle `[{ require: box.r }] = [module]` (`3a`) e `[({ require: box.r })] = [module]` (`3e`) | 1 cada | 1 cada | 1 cada |
| F1 `[{ require: box.r } as never] = [module]` | **0** | 1 | 0 |
| F2 `[{ require: box.r } satisfies object] = [module]` | **0** | 1 | 0 |
| F3 `[{ require: box.r }!] = [module]` | **0** | 1 | 0 |
| F4 `[<never>{ require: box.r }] = [module]` (a linha cita `<T>` no conserto; o gate da 106 não sondou) | **0** | 1 | 0 |
| G1 a G14: dois embrulhos (`as unknown as never`), embrulho dentro de parênteses, no objeto aninhado, em `for-of`, em `for-in`, no espalhamento de array e de objeto, com chave de texto `'require'`, e o embrulho **direto** no alvo (`({ require: box.r } as never) = module`, `({ require: box.r })! = module`, `for (({ require: box.r } as never) of [module])`, `for (({ require: box.r } satisfies object) in o)`) | **0 cada (14 de 14)** | 1 cada (14 de 14) | 0 cada |

Fontes das 20 formas em `sm-b148/tools/cases1.json`; resultado em `sm-b148/out1-mutBase.json`, `out1-mutA.json`, `out1-mutB.json`.

**Plantio** em `src/components/zz/` da cópia `plant` (uma forma por arquivo, pacote trocado por `node:path`):

- sem comentário, `tsc --noEmit -p tsconfig.json`: **TS2364** nas quatro (`as never`, `satisfies object`, `!`, `<never>`), "The left-hand side of an assignment expression must be a variable or a property access";
- com `// @ts-expect-error TS2364` na linha de cima: `tsc --noEmit` **0** (as quatro), `eslint src/components/zz` **0** (exit 0) e `erros-nos-componentes.test.ts` **45/45** com os arquivos plantados na árvore (a varredura real `REL-FIX-027 AC8/AC10` não acusa);
- JavaScript emitido por `tsc --module commonjs`, alvos **ES2017 e ES2022**, rodado no Node: as cinco fontes plantadas (as quatro com comentário e a de `as never` sem comentário, emitida com erro) entregam o módulo (`node:path`, `sep` igual a `"/"`);
- com a regra da Opção A no teste, a mesma varredura real **acusa** as cinco fontes plantadas (`LOADER_PROBLEM`, uma por arquivo).

**Caso real:** `require:` em **0** linhas de `web/src` (`grep -rnE "require\s*:" web/src`); `'require':` com aspas em 0; `@ts-expect-error` em **0** linhas de `web/src` (e `@ts-ignore` em 0); `= module` (regex `(=|,|\()\s*module\s*($|[,;)\]}])`) em **0** linhas de `web/src`, `web/tests` e `web/scripts` fora do arquivo de teste; varredura por AST (script próprio `tools/scan.mjs`, 248 arquivos em `web/src` e 492 em `web/src`, `web/tests` e `web/scripts`): **0** objetos literais que a subida alargada (A) alcançaria só por embrulho, **0** propriedades `require` e, em `web/src`, **0** ocorrências do identificador `module` fora de nome de propriedade (somando `web/tests` e `web/scripts` a varredura achou 9, que não classifiquei: o guardrail lê `src/`).

### Divergências da linha B-148 do plano

1. A linha foi medida em `db62526` e `39f2df0`; **tudo reproduz em `c0cd651`** (tabela acima). Só a suíte (2714 → 2755) e o arquivo (o L10 (2) ganhou o trecho do apelido de `module` e a `RF89_L10_TERMS` passou de 11 para 12 trechos, pela `REL-FIX-116`) mudam.
2. A linha cita `[{ require: box.r }!] = [module]` e diz que o `tsc` recusa as três (TS2364): **confere** para as três e para a quarta (`<never>`), medido sem comentário.
3. A linha diz que a forma de `as never` com `// @ts-expect-error` passa em `tsc`, `eslint` e na varredura real, e entrega o módulo em CommonJS ES2017 e ES2022: **confere**, e vale também para `satisfies`, `!` e `<never>` (plantio acima). O gate da 106 não rodou `<T>`; aqui rodou.
4. A linha diz "`@ts-expect-error` em 0 linhas de `web/src`" e "`require:` em 0 linhas": **confere** (0 e 0).

## Sobreposição com outras linhas (ficam fora desta story)

Lidas as linhas B-161 (`docs/plano-conclusao-2026-12.md:211`), B-181 e B-182 (`:229` e `:230`). **Nenhum ponto delas é feito aqui.** O que se sobrepõe é o arquivo e linhas de texto vizinhas:

| Linha | O que pede | Onde toca | Colisão |
|---|---|---|---|
| B-161 | amostras do pacote por caminho de `node_modules` e `String.raw`, mutantes do texto cru (`RF88_ARGS`, `a34` a `a37`) | L11 `:18` (vizinha física da `:17`), `RF88_ARGS`, `L11_TERMS` | **Nenhum trecho em comum.** Só a vizinhança `:17`/`:18` (o git pode marcar conflito por linhas adjacentes). Colisão real: não reproduzida |
| B-181 | seguir o apelido de `module` por nome; hoje declarado pela 116 | `:17` (o trecho do apelido), `RF89_L10_TERMS`, lista de limpas do `REL-FIX-089 AC3` (`l7`, `l7b`) | **Textual:** as duas opções desta story mexem na mesma linha física `:17` e no fim de `RF89_L10_TERMS`; a Opção B acrescenta amostras limpas no mesmo `AC3`, ao lado de `l7` e `l7b`. De sentido, não: o alvo de atribuição embrulhado não é o apelido de `module` |
| B-182 | o apelido de `module` que não é ligação simples | `:17`, `RF89_L10_TERMS`, `AC3` | igual à B-181 |

Ordem: a `REL-FIX-116` já está no `main`; esta story e as da B-161, B-181 e B-182 rebaseiam entre si, e o `@dev` mede de novo o numstat.

## Decisões abertas para o `@po` (a story não escolhe)

Critério herdado do pedido: o guardrail não pode ter frase falsa, e um guardrail novo não pode reprovar forma válida e plausível sem declarar.

| Medida (cópias de `c0cd651`) | Opção A (fechar: subir por `as`, `satisfies`, `<T>`, `!`) | Opção B (declarar no L10 (2)) |
|---|---|---|
| `numstat` do arquivo de teste (`git diff --no-index --numstat`) | **10 3** | **8 2** |
| SHA-256 do arquivo candidato | `88596c6dbbbc61be2d1bee09e656091ab17cb44a6860b71a4b4e61b850347e7e` | `8aa0b86fa61517fbad6f60240b7417dfed9489490e297f50b8b9f9f24950612f` |
| Código de regra novo | uma linha do `while` de `assignmentTarget` trocada por duas (−1 +2) | nenhum |
| Formas da tabela acima fechadas (F1 a F4 e G1 a G14) | 18 de 18 (1 problema cada) | 0 (as 18 passam, declaradas) |
| Falso positivo novo sobre as 17 formas válidas plausíveis V1 a V17 (embrulho no valor, no argumento, em declaração, no lado direito da atribuição, em `for` sem alvo; fontes em `tools/cases2.json`) | **nenhum** (0 de 17) | nenhum (0 de 17) |
| Frase falsa no L10 (2) | não | não (o trecho novo é verdadeiro por execução: F-B adiante) |
| Caso real hoje | 0 | 0 |
| Arquivo, suíte, `lint`, `typecheck`, `check:migrations` | 42 testes; 45/45; **2755/2755** (base + 0), "Piso de cobertura: OK."; `lint` exit 0; `typecheck` exit 0; `check:migrations` PASS (46 arquivos ativos) | 42 testes; 45/45; **2755/2755** (base + 0), "Piso de cobertura: OK."; `lint` exit 0; `typecheck` exit 0; `check:migrations` PASS (46 arquivos ativos) |
| O que a A passa a reprovar | por leitura, só alvo de atribuição com embrulho, que o `tsc` recusa (TS2364) ou que só compila com `@ts-expect-error`; medido apenas por V1 a V17 (0 mudam de resultado) | não se aplica |
| O que fica aberto depois | nada nas formas medidas; o embrulho que a subida não conhece (outro nó de tipo) passa | as 18 formas passam (declaradas); só o `tsc` e a revisão humana as seguram; revisão humana é a única barreira se alguém escrever `// @ts-expect-error` |
| Colisão com B-181 e B-182 | `:17` e fim de `RF89_L10_TERMS` (textual) | `:17`, fim de `RF89_L10_TERMS` e lista de limpas do `AC3` (textual) |

**Texto de cada saída, como candidato medido** (o `@po` fixa o texto exato; os rótulos e as frases são candidatos):

*Opção A.* (1) Na única ocorrência de `subindo parênteses, array, espalhamento de array ou de objeto e objetos aninhados`, trocar por `subindo parênteses, as, satisfies, <T> e ! (REL-FIX-120, B-148: o alvo embrulhado também reprova), array, espalhamento de array ou de objeto e objetos aninhados` (insere `, as, satisfies, <T> e ! (REL-FIX-120, B-148: o alvo embrulhado também reprova)` depois de `subindo parênteses`). (2) O `while` de `assignmentTarget`:

```diff
@@ -469,3 +469,4 @@
     let top: ts.Node = literal
-    while (ts.isParenthesizedExpression(top.parent) || ts.isArrayLiteralExpression(top.parent) || ts.isSpreadElement(top.parent)
+    while (ts.isParenthesizedExpression(top.parent) || ts.isAsExpression(top.parent) || ts.isSatisfiesExpression(top.parent)
+      || ts.isTypeAssertionExpression(top.parent) || ts.isNonNullExpression(top.parent) || ts.isArrayLiteralExpression(top.parent) || ts.isSpreadElement(top.parent)
       || ts.isSpreadAssignment(top.parent)
@@ -1887,3 +1888,4 @@
   'isentar o nome em assinatura de método em tipo, acessor ou membro de enum',
-  'const load = m.require.bind(m) e load(pacote) passam']
+  'const load = m.require.bind(m) e load(pacote) passam',
+  'o alvo embrulhado também reprova']
 const RF89_PKG = "'react-error-boundary'"
@@ -1914,2 +1916,7 @@
     ['4c [{ ...{ ...{ require: box.r } } }] = [module]', RF41_MODULE, `${RF89_BOX};[{ ...{ ...{ require: box.r } } }] = [module]\nexport const m = box.r?.(${RF89_PKG})\n`],
+    // m1 a m4: o alvo embrulhado em as, satisfies, <T> ou ! (o tsc recusa, TS2364; só com // @ts-expect-error compila) é acusado como as irmãs 3a a 3f (B-148).
+    ['m1 [{ require: box.r } as never] = [module]', RF41_MODULE, `${RF89_BOX};[{ require: box.r } as never] = [module]\nexport const m = box.r?.(${RF89_PKG})\n`],
+    ['m2 [{ require: box.r } satisfies object] = [module]', RF41_MODULE, `${RF89_BOX};[{ require: box.r } satisfies object] = [module]\nexport const m = box.r?.(${RF89_PKG})\n`],
+    ['m3 [{ require: box.r }!] = [module]', RF41_MODULE, `${RF89_BOX};[{ require: box.r }!] = [module]\nexport const m = box.r?.(${RF89_PKG})\n`],
+    ['m4 [<never>{ require: box.r }] = [module]', RF41_MODULE, `${RF89_BOX};[<never>{ require: box.r }] = [module]\nexport const m = box.r?.(${RF89_PKG})\n`],
   ], LOADER_PROBLEM)
```

(a linha do `while` da base fica partida em duas; números de linha da base `c0cd651`.)

*Opção B.* (1) Na única ocorrência de `reprovam só pelo nome), o pacote em variável (L8)`, inserir logo depois de `reprovam só pelo nome), ` (com o espaço) o texto, que termina em vírgula e um espaço U+0020:

```text
o alvo da atribuição desestruturada embrulhado em as, satisfies, <T> ou ! (REL-FIX-120, B-148: [{ require: box.r } as never] = [module] passa; o tsc recusa a forma (TS2364) e só com // @ts-expect-error na linha de cima ela compila), 
```

(2) Termo e amostras limpas:

```diff
@@ -1887,3 +1887,4 @@
   'isentar o nome em assinatura de método em tipo, acessor ou membro de enum',
-  'const load = m.require.bind(m) e load(pacote) passam']
+  'const load = m.require.bind(m) e load(pacote) passam',
+  'o alvo da atribuição desestruturada embrulhado em as, satisfies, <T> ou !']
 const RF89_PKG = "'react-error-boundary'"
@@ -1939,2 +1940,7 @@
     ['l7b m.require.call(m, pacote)', RF41_MODULE, `const m = module\nexport const x = m.require.call(m, ${RF89_PKG})\n`],
+    // l8 a l8d: o alvo embrulhado em as, satisfies, <T> ou ! passa (limite declarado no L10 (2), B-148); o tsc recusa (TS2364); viram acusadas se a subida passar a ler os embrulhos.
+    ['l8 [{ require: box.r } as never] = [module]', RF41_MODULE, `${RF89_BOX};[{ require: box.r } as never] = [module]\nexport const m = box.r?.(${RF89_PKG})\n`],
+    ['l8b [{ require: box.r } satisfies object] = [module]', RF41_MODULE, `${RF89_BOX};[{ require: box.r } satisfies object] = [module]\nexport const m = box.r?.(${RF89_PKG})\n`],
+    ['l8c [{ require: box.r }!] = [module]', RF41_MODULE, `${RF89_BOX};[{ require: box.r }!] = [module]\nexport const m = box.r?.(${RF89_PKG})\n`],
+    ['l8d [<never>{ require: box.r }] = [module]', RF41_MODULE, `${RF89_BOX};[<never>{ require: box.r }] = [module]\nexport const m = box.r?.(${RF89_PKG})\n`],
   ])
```

**Perguntas objetivas ao `@po`:**

1. A ou B? A medida favorece A em cobertura (fecha 18 de 18, sem falso positivo nas 17 válidas plausíveis, +2 linhas de código); B é só texto e amostras (+8 −2) e deixa a porta aberta e dita. A não cria falso positivo nas 17 formas válidas medidas (por leitura, só reprova o que o `tsc` já recusa).
2. Se A: o `AC4` conta mais um trecho (12 → 13); decidir os rótulos `m1` a `m4` e se as formas G1 a G14 (embrulho duplo, aninhado, em `for`, direto no alvo) entram como amostras (nesta story só as quatro de F1 a F4 são amostra; as G acusam por serem a mesma subida).
3. Se B: registrar a Opção A inteira (desenho e custo medidos acima) em linha nova **B-188** (texto proposto adiante).
4. Fixar o texto exato (SHA-256 e numstat), os mutantes e a regra de parada, como na 106 e na 116.

## Ponto (2): OBS-RF106-01 (só texto, sem mudança de código nem de teste)

A story da `REL-FIX-106` (`docs/stories/REL-FIX-106.guardrail-dos-componentes-contagem-do-l10-amostras-da-subida-por-parenteses-e-for-in-e-assinatura-de-metodo-em-tipo-so-teste.md:211`) diz: "Sem mutante de código que a `c6b` mate sozinha (a regra do nome `require` em assinatura é uma só; interface e tipo literal passam pelo mesmo caminho)". **Isso não vale.** Medido (script próprio `tools/mut.py`, uma troca por vez, arquivo mais `guardrails-sem-import`, 45 testes): o mutante **Q2** (isentar o nome `require` só em assinatura de método de **tipo literal**: em `isNamePosition`, acrescentar `(ts.isMethodSignature(parent) && ts.isTypeLiteralNode(parent.parent))`):

| Árvore | Falhas/45 | Quem mata |
|---|---|---|
| `39f2df0` (a base da 106) | **0/45** (vivo) | — |
| `c0cd651` (hoje, com a `c6b`) | **1/45** | `REL-FIX-089 AC3` (a `c6b`) |
| `c0cd651` sem a linha da `c6b` (cópia `noc6b`; arquivo 45/45 sem mutante) | **0/45** (vivo) | — |

Ou seja, a `c6b` é a única amostra que mata esse mutante, o que **vale mais** do que a story da 106 diz. Esta story só registra a correção: a story da 106 (Done) **não é editada**, e o gate dela já registra a observação (`OBS-RF106-01`, severidade low, "nada no código; fica registrado"). O mutante `initializer === top` (`OBS-RF106-02` do mesmo gate) segue vivo na base e na cabeça (0/45 nas duas opções, abaixo): equivalente só por leitura, não provado por execução.

## Valor

Fecha a última forma conhecida da subida do alvo de atribuição que entrega o carregador sem que o teste fale (Opção A), ou a torna dita e fixada por amostra (Opção B), com o `@ts-expect-error` explicado ao leitor do cabeçalho. Nenhum arquivo real muda de resultado (0 ocorrências em `web/src`).

## Comportamento esperado

Nenhuma mudança do produto. `erros-nos-componentes.test.ts` **não ganha teste novo** (arquivo 42; suíte igual à base do `main` no momento, **base + 0**; 2755 sobre `c0cd651`). Opção A: quatro amostras acusadas no `REL-FIX-089 AC1`, um trecho no L10 (2) e em `RF89_L10_TERMS` (12 → 13), o `while` de `assignmentTarget` com quatro condições a mais. Opção B: quatro amostras limpas no `REL-FIX-089 AC3`, um trecho no L10 (2) e em `RF89_L10_TERMS` (12 → 13), nenhum código de regra.

## Critérios de Aceitação

- **AC1 (nenhum teste afrouxado).** `grep -c '^test('` do arquivo **42 antes e depois**; os 42 nomes iguais e na mesma ordem; nenhum `.skip(`, `.todo(` nem `.only(` novo; as linhas existentes de `assertAccused` e `assertClean` iguais (as listas só **crescem**); `RF89_L10_TERMS` com os 12 antigos intactos e na mesma ordem; `REL-FIX-083 AC4`, `REL-FIX-088 AC4` e `REL-FIX-089 AC2` verdes sem edição de asserção; nenhuma regra de `errorUseProblems` muda além da saída escolhida (A: só o `while` de `assignmentTarget`; B: nenhuma).
- **AC2 (arquivos reais).** `web/src`, `web/package.json` e os dois `package-lock.json` sem diff; `REL-FIX-027 AC8/AC10` (a varredura real) verde; `guardrails-sem-import` verde; nenhum arquivo real muda de resultado (0 ocorrências hoje).
- **AC3 (gate).** `npm run lint`, `npm run typecheck` e `npm test` verdes da raiz; suíte **base do `main` + 0** (2755 sobre `c0cd651`); "Piso de cobertura: OK."; `npm run check:migrations` verde. `git diff --name-only` contra a base: o arquivo de teste e a story; `web/src` e `.github/` sem diff.
- **AC4 (higiene).** Dados sintéticos, sem PII; nenhum caractere invisível literal no arquivo nem na story (Cf, Zs fora de U+0020, CR).
- **AC5 (a escolha do `@po` entra exatamente).** O texto fixado pelo `@po` entra **exatamente**: SHA-256 do arquivo final e numstat iguais aos fixados (os candidatos medidos: A `10 3`, B `8 2`); o trecho novo aparece uma vez no L10 (2) e uma vez em `RF89_L10_TERMS`.
- **AC6 (opção A, se escolhida; B-148 "subir também `as`, `satisfies`, `<T>` e `!`").** As formas F1 a F4 viram amostras acusadas com `LOADER_PROBLEM` no `REL-FIX-089 AC1`; o L10 (2) diz que a subida do alvo passa por esses embrulhos.
- **AC7 (opção B, se escolhida; B-148 "declarar no L10 (2)").** As formas F1 a F4 viram amostras limpas no `REL-FIX-089 AC3`; o L10 (2) diz que a subida do alvo **não** passa por esses embrulhos, que o `tsc` recusa a forma (TS2364) e que só `// @ts-expect-error` a compila.
- **AC8 (mutantes, a regra do pedido).** Nenhum mutante que morre na base `c0cd651` pode viver na cabeça: os mutantes de `assignmentTarget` Q9 a Q16 (tabela adiante) com o **mesmo** resultado da base (1/45, 1/45, 1/45, 3/45, 1/45, 1/45, 1/45, 2/45, 1/45); os mutantes próprios da saída escolhida morrem na cabeça, 1/45 cada, e os da B vivem na base (0/45 cada).
- **AC9 (sem falso positivo).** As 17 formas válidas e plausíveis V1 a V17 seguem com **0** problemas na cabeça (sonda); o guardrail novo (A) só acusa o que o `tsc` recusa ou o que só compila com `@ts-expect-error`.
- **AC10 (ponto (2), registro).** A seção "Ponto (2): OBS-RF106-01" permanece na story com os três números (0/45, 1/45, 0/45); a story da `REL-FIX-106` sem diff.

## Mutantes, lista candidata (o `@po` fixa a lista fechada)

Arquivo mais `guardrails-sem-import` (45 testes), uma troca por vez, medidos pelo `@sm` com `tools/mut.py` (restaura o arquivo no fim e confere o SHA-256). "Base" = `c0cd651` (cópia `mutBase`); "A" e "B" = as cabeças candidatas (cópias `mutA` e `mutB`).

**Comuns (mutantes de `assignmentTarget`; morrem na base e têm de morrer igual na cabeça):**

| Id | Troca em `assignmentTarget` | Base | A | B | Quem mata |
|---|---|---|---|---|---|
| Q9 | sem `ts.isSpreadAssignment(top.parent)` | 1/45 | 1/45 | 1/45 | `REL-FIX-089 AC1` |
| Q10 | sem `ts.isArrayLiteralExpression(top.parent)` | 1/45 | 1/45 | 1/45 | `REL-FIX-089 AC1` |
| Q10b | sem `ts.isSpreadElement(top.parent)` | 1/45 | 1/45 | 1/45 | `REL-FIX-089 AC1` |
| Q11 | sem `parent.left === top` | 3/45 | 3/45 | 3/45 | `REL-FIX-083 AC2`, `REL-FIX-088 AC2`, `REL-FIX-089 AC3` |
| Q12 | sem `ts.isParenthesizedExpression(top.parent)` | 1/45 | 1/45 | 1/45 | `REL-FIX-089 AC1` |
| Q13 | sem `ts.isObjectLiteralExpression(top.parent)` (aninhado) | 1/45 | 1/45 | 1/45 | `REL-FIX-089 AC1` |
| Q14 | sem `ts.isForInStatement(parent)` | 1/45 | 1/45 | 1/45 | `REL-FIX-089 AC1` |
| Q15 | sem `ts.isForOfStatement(parent)` | 2/45 | 2/45 | 2/45 | `REL-FIX-083 AC2`, `REL-FIX-089 AC1` |
| Q16 | sem `parent.operatorToken.kind === ts.SyntaxKind.EqualsToken` | 1/45 | 1/45 | 1/45 | `REL-FIX-089 AC3` |
| Q1 | sem `top.parent.initializer === top` (propriedade) | **0/45 (vivo)** | 0/45 | 0/45 | ninguém (equivalente por leitura, não provado por execução; `OBS-RF106-02`; fica fora do critério AC8 por não morrer na base) |

**Opção A (se escolhida):**

| Id | Troca | Base | Cabeça A | Quem mata |
|---|---|---|---|---|
| MA1 | sem `ts.isAsExpression(top.parent)` na subida | não se aplica (a base não tem o código) | 1/45 | `REL-FIX-089 AC1` (`m1`) |
| MA2 | sem `ts.isSatisfiesExpression(top.parent)` | não se aplica | 1/45 | `REL-FIX-089 AC1` (`m2`) |
| MA3 | sem `ts.isTypeAssertionExpression(top.parent)` | não se aplica | 1/45 | `REL-FIX-089 AC1` (`m4`) |
| MA4 | sem `ts.isNonNullExpression(top.parent)` | não se aplica | 1/45 | `REL-FIX-089 AC1` (`m3`) |
| MA5 | tirar o trecho novo do L10 (2) | não se aplica | 1/45 | `REL-FIX-089 AC4` |
| MA6 | trecho novo duplicado no L10 (2) | não se aplica | 1/45 | `REL-FIX-089 AC4` |

**Opção B (se escolhida):**

| Id | Troca | Base | Cabeça B | Quem mata |
|---|---|---|---|---|
| MB1 | a subida passa também por `as` (código da A, só `as`) | **0/45 (vivo)** | 1/45 | `REL-FIX-089 AC3` (`l8`) |
| MB2 | a subida passa também por `satisfies` | **0/45 (vivo)** | 1/45 | `REL-FIX-089 AC3` (`l8b`) |
| MB3 | a subida passa também por `<T>` | **0/45 (vivo)** | 1/45 | `REL-FIX-089 AC3` (`l8d`) |
| MB4 | a subida passa também por `!` | **0/45 (vivo)** | 1/45 | `REL-FIX-089 AC3` (`l8c`) |
| MB5 | tirar o trecho novo do L10 (2) | não se aplica | 1/45 | `REL-FIX-089 AC4` |
| MB6 | trecho novo duplicado no L10 (2) | não se aplica | 1/45 | `REL-FIX-089 AC4` |

A coluna "Quem mata" das linhas MA1 a MA4 e MB1 a MB4 vem do nome do teste que falhou (1/45 em `REL-FIX-089 AC1` e `AC3`); **qual amostra** (`m1` a `m4`, `l8` a `l8d`) mata cada um é leitura, não medida (as amostras individuais não foram removidas uma a uma). Um mutante de MA2 que quebrou a sintaxe numa primeira tentativa (troca mal escrita, `1/4`) foi descartado e refeito; o resultado acima é o da troca correta.

### Frases candidatas, com a verdade conferida por execução

| # | Frase | Verdade conferida por |
|---|---|---|
| F-B | (B) "o alvo da atribuição desestruturada embrulhado em as, satisfies, <T> ou ! (...: [{ require: box.r } as never] = [module] passa; o tsc recusa a forma (TS2364) e só com // @ts-expect-error na linha de cima ela compila)" | F1 a F4: 0 problemas na base; `tsc` TS2364 nas quatro sem comentário e `tsc` 0 com `// @ts-expect-error TS2364`; `eslint` 0; Node entrega o módulo (plantio) |
| F-A | (A) "subindo parênteses, as, satisfies, <T> e ! (...: o alvo embrulhado também reprova)" | F1 a F4 e G1 a G14: 1 problema (`LOADER_PROBLEM`) cada na cópia `mutA`; V1 a V17: 0 |

## Textos para o plano (uma linha física cada, 7 barras; o orquestrador troca `{PR}`, `{merge}` e `{CI}`)

Proposta; o `@po` fixa a linha da opção escolhida. O texto original da linha (coluna 2) segue sem edição depois de "Texto original da linha:", e as colunas 3 a 6 são as originais.

Linha **B-148**, se a escolha for **A (fechar)**:

```text
| B-148 | **Implementada pela REL-FIX-120 (decisão do `@po`: fechar; a subida de `assignmentTarget` passa a ler `as`, `satisfies`, `<T>` e `!`)** (PR {PR}, merge {merge}, CI {CI}; story `REL-FIX-120`, GO do `@po`; muda só `web/tests/unit/guardrails/erros-nos-componentes.test.ts` (candidato medido +10 −3 e SHA-256 `88596c6dbbbc61be2d1bee09e656091ab17cb44a6860b71a4b4e61b850347e7e` sobre `c0cd651`; vale o numstat do `@dev` depois de rebase) e a story; `web/src` sem diff; sem teste novo (arquivo 42, suíte igual à base do `main` mais 0; 2755 sobre `c0cd651`); quatro amostras acusadas no `REL-FIX-089 AC1` (`as never`, `satisfies object`, `!`, `<never>`) e o trecho novo no L10 (2) conta no `AC4` (de 12 para 13); o ponto (2), OBS-RF106-01, fica registrado como correção de texto na story, sem edição da story da `REL-FIX-106`). Texto original da linha: Guardrail `web/tests/unit/guardrails/erros-nos-componentes.test.ts` depois da `REL-FIX-106` (B-141), só teste, achados low do gate do `@qa` (`docs/qa/gates/REL-FIX-106-guardrail-dos-componentes-contagem-do-l10-amostras-da-subida-por-parenteses-e-for-in-e-assinatura-de-metodo-em-tipo-so-teste.yml`), medidos em cópias `git archive` de `db62526` e de `39f2df0`: (1) TEST-RF106-01: a subida de `assignmentTarget` (L10 (2)) passa por parênteses, array, espalhamento e objetos aninhados, mas não por `as`, `satisfies` nem `!`; `[{ require: box.r } as never] = [module]`, `[{ require: box.r } satisfies object] = [module]` e `[{ require: box.r }!] = [module]` dão 0 problemas em `errorUseProblems` na cabeça e na base (não é regressão); o `tsc` recusa as três (TS2364), mas a de `as never` com `// @ts-expect-error` na linha de cima, plantada em `src/components/zz/` de cópia da cabeça, dá `tsc --noEmit -p tsconfig.json` 0, `eslint` 0 e passa na varredura real do arquivo (42/42), e o JavaScript emitido em CommonJS (ES2017 e ES2022) entrega o módulo (`node:path` no lugar do pacote); o L10 (2) não diz que a subida passa por esses embrulhos (nenhuma frase falsa); (2) OBS-RF106-01: a story diz "sem mutante de código que a `c6b` mate sozinha", mas isentar o nome `require` só em assinatura de método de tipo literal fica vivo na base (0/45) e morre na cabeça só pela `c6b` (1/45; sem a `c6b`, 0/45); só texto da story. Caso real hoje: 0 (`require:` em 0 linhas de `web/src`; `@ts-expect-error` em 0 linhas de `web/src`). Conserto candidato: (1) subir também `as`, `satisfies`, `<T>` e `!` em `assignmentTarget`, com as três como amostras acusadas no `REL-FIX-089 AC1` e o trecho no L10 (2) contado no `AC4`, ou declarar no L10 (2) que a forma passa e depende do `typecheck`; (2) nada no código, a story fica como registro. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-141 (REL-FIX-106) | 0,05 d (palpite, não medido) | as três formas reprovam com `LOADER_PROBLEM` e ganham amostra no `REL-FIX-089 AC1`, ou ficam declaradas no L10 (2) com amostra limpa; zero ocorrências no código de hoje, sem exceção nova; nenhum teste existente afrouxado; `lint`, `typecheck` e `test` verdes |
```

Linha **B-148**, se a escolha for **B (declarar)**:

```text
| B-148 | **Implementada pela REL-FIX-120 (decisão do `@po`: declarar; a subida de `assignmentTarget` segue sem ler `as`, `satisfies`, `<T>` e `!`, dito no L10 (2) e fixado por quatro amostras limpas)** (PR {PR}, merge {merge}, CI {CI}; story `REL-FIX-120`, GO do `@po`; muda só `web/tests/unit/guardrails/erros-nos-componentes.test.ts` (candidato medido +8 −2 e SHA-256 `8aa0b86fa61517fbad6f60240b7417dfed9489490e297f50b8b9f9f24950612f` sobre `c0cd651`; vale o numstat do `@dev` depois de rebase) e a story; `web/src` sem diff; sem teste novo (arquivo 42, suíte igual à base do `main` mais 0; 2755 sobre `c0cd651`); quatro amostras limpas no `REL-FIX-089 AC3` (`as never`, `satisfies object`, `!`, `<never>`) e o trecho novo no L10 (2) conta no `AC4` (de 12 para 13); subir os quatro embrulhos (fecha 18 de 18 formas sondadas, sem falso positivo nas 17 válidas medidas) vai para a B-188; o ponto (2), OBS-RF106-01, fica registrado como correção de texto na story, sem edição da story da `REL-FIX-106`). Texto original da linha: Guardrail `web/tests/unit/guardrails/erros-nos-componentes.test.ts` depois da `REL-FIX-106` (B-141), só teste, achados low do gate do `@qa` (`docs/qa/gates/REL-FIX-106-guardrail-dos-componentes-contagem-do-l10-amostras-da-subida-por-parenteses-e-for-in-e-assinatura-de-metodo-em-tipo-so-teste.yml`), medidos em cópias `git archive` de `db62526` e de `39f2df0`: (1) TEST-RF106-01: a subida de `assignmentTarget` (L10 (2)) passa por parênteses, array, espalhamento e objetos aninhados, mas não por `as`, `satisfies` nem `!`; `[{ require: box.r } as never] = [module]`, `[{ require: box.r } satisfies object] = [module]` e `[{ require: box.r }!] = [module]` dão 0 problemas em `errorUseProblems` na cabeça e na base (não é regressão); o `tsc` recusa as três (TS2364), mas a de `as never` com `// @ts-expect-error` na linha de cima, plantada em `src/components/zz/` de cópia da cabeça, dá `tsc --noEmit -p tsconfig.json` 0, `eslint` 0 e passa na varredura real do arquivo (42/42), e o JavaScript emitido em CommonJS (ES2017 e ES2022) entrega o módulo (`node:path` no lugar do pacote); o L10 (2) não diz que a subida passa por esses embrulhos (nenhuma frase falsa); (2) OBS-RF106-01: a story diz "sem mutante de código que a `c6b` mate sozinha", mas isentar o nome `require` só em assinatura de método de tipo literal fica vivo na base (0/45) e morre na cabeça só pela `c6b` (1/45; sem a `c6b`, 0/45); só texto da story. Caso real hoje: 0 (`require:` em 0 linhas de `web/src`; `@ts-expect-error` em 0 linhas de `web/src`). Conserto candidato: (1) subir também `as`, `satisfies`, `<T>` e `!` em `assignmentTarget`, com as três como amostras acusadas no `REL-FIX-089 AC1` e o trecho no L10 (2) contado no `AC4`, ou declarar no L10 (2) que a forma passa e depende do `typecheck`; (2) nada no código, a story fica como registro. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-141 (REL-FIX-106) | 0,05 d (palpite, não medido) | as três formas reprovam com `LOADER_PROBLEM` e ganham amostra no `REL-FIX-089 AC1`, ou ficam declaradas no L10 (2) com amostra limpa; zero ocorrências no código de hoje, sem exceção nova; nenhum teste existente afrouxado; `lint`, `typecheck` e `test` verdes |
```

Linha nova **B-188**, **só se a escolha for B** (registra a Opção A medida e não escolhida):

```text
| B-188 | Guardrail `web/tests/unit/guardrails/erros-nos-componentes.test.ts` depois da `REL-FIX-120` (B-148), só teste: o alvo de atribuição desestruturada embrulhado em `as`, `satisfies`, `<T>` ou `!` passa no guardrail e fica declarado no L10 (2), com quatro amostras limpas no `REL-FIX-089 AC3` (decisão do `@po` da B-148: declarar). Opção medida e não escolhida (cópia `git archive` de `c0cd651`): o `while` de `assignmentTarget` passa também por `isAsExpression`, `isSatisfiesExpression`, `isTypeAssertionExpression` e `isNonNullExpression` (uma linha trocada por duas); das 18 formas sondadas que dão 0 problemas hoje (as quatro e 14 variantes: dois embrulhos, em parênteses, em objeto aninhado, em `for-of`, em `for-in`, em espalhamento, com chave de texto e embrulho direto no alvo) fecha 18, com 1 problema cada; 0 de 17 formas válidas plausíveis passam a reprovar; `lint`, `typecheck` e `test` verdes (2755, base mais 0), numstat +10 −3; mutantes de `assignmentTarget` com o mesmo resultado da base. Caso real hoje: 0 (`require:` em 0 linhas de `web/src`; `@ts-expect-error` em 0 linhas de `web/src`). Conserto candidato: aplicar essa regra, reescrever o trecho do L10 (2) e passar as quatro amostras de limpas a acusadas por decisão do `@po`. Baixíssima prioridade | `@sm` `@po` `@dev` `@qa` | B-148 (REL-FIX-120) | 0,05 d (palpite, não medido) | as quatro formas reprovam com `LOADER_PROBLEM` (amostras acusadas no `REL-FIX-089 AC1`) e o trecho do L10 (2) reescrito e contado no `REL-FIX-089 AC4`; zero ocorrências no código de hoje, sem exceção nova; sem teste existente afrouxado; `lint`, `typecheck` e `test` verdes |
```

Se a escolha for A, nenhuma linha nova é necessária (a B-188 fica sem uso).

## Tarefas

- [ ] `@po` escolhe a opção (A ou B), fixa o texto exato (SHA-256 e numstat), os mutantes e a regra de parada.
- [ ] `@dev` escreve primeiro as quatro amostras e mede MA1 a MA4 (A) ou MB1 a MB4 (B): vivos na base (B) e mortos com elas.
- [ ] `@dev` aplica o trecho do L10 (2) e o termo novo, confere o SHA-256 fixado (AC5), mede Q9 a Q16 e Q1, e roda `lint`, `typecheck`, `test` e `check:migrations` da raiz; varre invisíveis; atualiza a File List.
- [ ] Orquestrador refaz o `numstat` depois do rebase, se a B-161, a B-181 ou a B-182 entrarem primeiro.

## Riscos

- **Opção B: brecha aberta e declarada.** `[{ require: box.r } as never] = [module]` com `// @ts-expect-error` passa; o L10 (2) diz; só revisão humana pega. 0 casos hoje; `@ts-expect-error` em 0 linhas de `web/src`.
- **Opção A: o guardrail passa a acusar o embrulho em alvo de atribuição.** Só o que o `tsc` já recusa; 0 formas válidas plausíveis afetadas nas 17 medidas. Não medido: embrulho que a subida não conhece.
- **Colisão com B-161, B-181 e B-182** na `:17`, no fim de `RF89_L10_TERMS` e (B) na lista de limpas do `AC3`: conflito de merge, não de comportamento; rebase.
- **Contagem por trecho frágil:** uma edição legítima futura do L10 (2) que reescreva o trecho contado obriga a mexer no teste (preço de provar o comentário, como na 106 e na 116).

## Fora de escopo

- As linhas **B-161**, **B-181** e **B-182**: o mesmo arquivo, outros pontos.
- Qualquer mudança em `web/src`, em regra de `errorUseProblems` além da subida do alvo (A), em outro guardrail, em `.github/` ou no L11.
- Editar a story da `REL-FIX-106` (Done) ou o plano (a linha vai como proposta).
- Seguir o apelido de `module` por nome (B-181) e o apelido que não é ligação simples (B-182).

## Não conferido

- **CI** e Node 22.18.0 do CI (aqui v22.23.5); CodeRabbit (só no WSL do dono).
- G1 a G14: só `errorUseProblems`; `tsc`, `eslint` e Node **não** rodaram sobre elas (o plantio foi de F1 a F4 e da forma de `as never` sem comentário); a afirmação "o `tsc` recusa" vale medida para F1 a F4.
- `next build`/Turbopack (SWC) sobre as formas plantadas; a suíte inteira com o plantio na árvore (só o arquivo e `guardrails-sem-import`).
- `@ts-expect-error` **sem** descrição: o `eslint` foi rodado só com a descrição `TS2364`.
- Colisão real de merge com B-161, B-181 e B-182 (sem texto aplicado delas); só leitura.
- Equivalência do mutante `initializer === top` (Q1): não provada por execução.
- O plano `:198` e as linhas B-183 a B-187: números livres só conferidos no plano de `c0cd651` (a última linha B é a B-182).
- As 17 formas V1 a V17 cobrem o que o `@sm` imaginou como plausível; outra forma válida com embrulho junto de `require:` pode existir.

## Perguntas ao dono

Nenhuma bloqueante (sem valor clínico nem produção). Informativa: se o dono preferir não ter o teste acusando nada que o `tsc` já recusa, a Opção B basta; se preferir a defesa em camadas, a Opção A.

## Invariantes respeitados

Só teste e comentário de teste. Nada em `web/src`, `.github/`, `supabase/`, `.aiox-core/` nem `.claude/CLAUDE.md`; `docs/plano-conclusao-2026-12.md` e `docs/STATUS.md` sem edição. Sem PII (amostras sintéticas). Migrations intactas. Artigo IV: cada AC rastreia a linha B-148 ("subir também `as`, `satisfies`, `<T>` e `!` ... ou declarar no L10 (2)") e o gate da 106 (`TEST-RF106-01`, `OBS-RF106-01`); as frases que podem ir para o `main` são verdadeiras por execução (F-A e F-B).

## File List

Prevista (`@dev`, depois da escolha do `@po`):

- `web/tests/unit/guardrails/erros-nos-componentes.test.ts` (quatro amostras, um trecho em `RF89_L10_TERMS` e um no L10 (2); na A, também o `while` de `assignmentTarget`; nenhum teste novo)
- `docs/stories/REL-FIX-120.guardrail-dos-componentes-subida-da-atribuicao-por-as-satisfies-t-e-nao-nulo-fechar-ou-declarar-so-teste.md` (esta story)

## Validação do `@sm` (`story-draft-checklist`)

| Seção | Resultado | Nota |
|---|---|---|
| 1. Meta e contexto | PASS | meta, origem B-148 com linha, dependências, valor |
| 2. Guia técnico | PASS | arquivo e linhas da base, as duas opções com `numstat`, SHA-256 e código medidos |
| 3. Referências | PASS | plano `:198`, `:211`, `:229`, `:230`; gate e story da 106; story da 116; linhas do arquivo conferidas |
| 4. Auto-contenção | PARTIAL | escolha A ou B, texto exato, lista fechada de mutantes e regra de parada são decisão do `@po` |
| 5. Testabilidade | PASS | mutantes e números medidos; critério "nenhum mutante da base vive na cabeça" medido para Q9 a Q16 |
| 6. CodeRabbit | N/A | só roda no WSL do dono |

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-15 | 0.1 | Rascunho (Draft) da `REL-FIX-120`, item B-148 do plano, sobre `c0cd651`: as duas saídas da linha medidas (A `10 3`, B `8 2`; suíte 2755, base + 0, nas duas), sem escolha; mutantes candidatos, ponto (2) OBS-RF106-01 registrado, textos de linha B-148 (A e B) e B-188 (só se B) propostos | River (`@sm`) |
