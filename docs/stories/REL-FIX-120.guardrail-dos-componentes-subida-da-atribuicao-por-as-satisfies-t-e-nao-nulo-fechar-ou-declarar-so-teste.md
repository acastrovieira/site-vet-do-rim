# REL-FIX-120 — Guardrail dos componentes depois da `REL-FIX-116`: a subida do alvo de atribuição desestruturada não passa por `as`, `satisfies`, `<T>` nem `!`; fechar (subir os quatro embrulhos) ou declarar no L10 (2) com amostras limpas (só teste)

**Status:** Done (2026-12-15; PR #193, `20fcb39`)
**Tipo:** só teste e comentário de teste (SDC) · **Data:** 2026-12-15
**Origem:** item **B-148** de `docs/plano-conclusao-2026-12.md:198` (linha que começa com `| B-148 |`), aberta pelo gate da `REL-FIX-106` (B-141), achados low `TEST-RF106-01` e `OBS-RF106-01` (`docs/qa/gates/REL-FIX-106-guardrail-dos-componentes-contagem-do-l10-amostras-da-subida-por-parenteses-e-for-in-e-assinatura-de-metodo-em-tipo-so-teste.yml`, `issues`; story `docs/stories/REL-FIX-106.guardrail-dos-componentes-contagem-do-l10-amostras-da-subida-por-parenteses-e-for-in-e-assinatura-de-metodo-em-tipo-so-teste.md`).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** 0,05 d (a do plano; palpite, não medido).
**Dependência:** B-141 (`REL-FIX-106`, Done) e B-173 (`REL-FIX-116`, Done, no `main`: o arquivo de teste já tem o trecho do apelido de `module` no L10 (2) e as amostras `l7` e `l7b`).
**Árvore do levantamento:** worktree `wt-b148`, branch `local/b148`, base `c0cd651` (`origin/main`, merge do PR #189). Último commit do arquivo de teste: `cf7dccc` (a `REL-FIX-116`); SHA-256 do arquivo na base `4ec446760ddaad8c65e93dc69c89a6c9f81c91fd89764d70ca9fb1a9c15d5754` (igual ao que a 116 fixou).
**Numeração:** `REL-FIX-120` indicada pelo orquestrador; linhas novas do plano, se houver, a partir da **B-188** (ver "Textos para o plano").
**Sem banco, sem migration, sem E2E, sem tela, sem `web/src`, sem `.github/`, sem `supabase/` e sem `.aiox-core/`.** Muda um arquivo de código: `web/tests/unit/guardrails/erros-nos-componentes.test.ts`.
**Escolha do `@po`: Opção A (fechar)**, com texto exato, mutantes e regra de parada em "Decisão do `@po`". O `@sm` mediu as duas saídas sem escolher (seções "Decisões abertas para o `@po`" e "Mutantes, lista candidata", mantidas como registro).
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

## Decisões abertas para o `@po` (registro do `@sm`; resolvidas em "Decisão do `@po`")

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

## Decisão do `@po` (2026-12-15): Opção A, fechar

**Decisão: Opção A** (a subida de `assignmentTarget` passa a ler `as`, `satisfies`, `<T>` e `!`). A Opção B **não** será feita; nenhuma linha nova do plano é necessária (a B-188 do `@sm` fica sem uso).

**Por quê, com medida** (refeita pelo `@po` com scripts próprios em cópias `git archive` de `c0cd651`, em `/tmp/claude-0/s/944647417887/scratchpad/po-b148/`: `base`, `candA`, `candB`, `pBase`, `pA`, `pB` (cópias com a sonda), `plant`; scripts em `po-b148/tools/`: `apply.py`, `mkcases.py`, `tail.ts`, `mut.py`, `gates.sh`; Node v22.23.5):

1. **Fecha tudo o que foi sondado.** Sonda (`errorUseProblems` sobre 66 fontes, `po-b148/tools/cases.json`): das **22** formas com embrulho no alvo (F1 a F4 do `@sm` e G1 a G18, entre elas 14 com o mesmo desenho das G1 a G14 do `@sm` mais quatro do `@po`: G15 `(<never>{ require: box.r }) = module`, G16 `[{ require: box.r }! as never] = [module]`, G17 `({ a: { require: box.r } satisfies object } = { a: module })`, G18 `[{ require: box.r } as const] = [module]`), **22 dão 0 problemas na base e 1 cada na A**; na B, 0 cada. Controle `3a`: 1 nas três.
2. **Não reprova forma válida.** As mesmas 66 fontes plantadas em `src/components/zz/` da cópia `plant` (pacote trocado por `node:path`) e `tsc --noEmit -p tsconfig.json`: as **22 formas embrulhadas são recusadas pelo `tsc`** (TS2364 em 18; G5 TS2491; G8 TS2701; G11 TS2322 e TS2487; G12 TS2405); as **43 formas válidas** (as 17 V1 a V17 do `@sm` e 26 do `@po`, W1 a W25 e W13b: `as const` em valor, padrão com valor padrão embrulhado em array, em atalho e em propriedade, `[obj as T][0] = v`, `(obj as T).require = v`, `(obj)!.require = v`, `??=`, atribuição encadeada, seta que devolve `(obj) as const`, `for-of` com padrão e valor padrão embrulhado, `(x as T) = obj as const`, `x! = <T>obj`, propriedade de classe com `satisfies`, parâmetro com valor padrão, `export default obj satisfies`, padrão aninhado com valor padrão embrulhado, `[x = <T>obj] = []`, `({ k: y = obj as const } = …)`, `for-in` sobre objeto embrulhado, lista `as const`, ternário, chave computada no destino, `return obj satisfies T`, e em `.tsx` o atributo JSX `{ require: true } as const` e o espalhamento JSX com `satisfies`) **compilam sem erro e dão 0 problemas na base, na A e na B**. Varredura real (`REL-FIX-027 AC8/AC10`) sobre o plantio: na base acusa só o controle (`c00`); na A acusa o controle e os 22 embrulhados (`c00` a `c22`) e **nenhum dos 43 válidos** (`c23` a `c65`). (No plantio, `REL-FIX-027 AC20 (d) (iv)` falha igual na base e na A; é efeito do plantio, não da regra.)
3. **Custo baixo e sem perda.** `lint` exit 0, `typecheck` exit 0, `npm test` **2755/2755** (0 fail, 0 skipped, 0 todo), "Piso de cobertura: OK.", `check:migrations` PASS (46 arquivos ativos), na cópia `candA`; a cópia `base` dá os mesmos números (2755). Nenhum mutante que morre na base vive na A (tabela adiante).
4. A B deixaria aberta, só declarada, uma porta que fecha com 2 linhas de regra e sem falso positivo medido.

**Correção ao candidato A do `@sm`:** o candidato (+10 −3, `88596c6d…`) deixava o JSDoc de `assignmentTarget` (`:466`) dizendo "subindo parênteses, array, espalhamento e objetos aninhados", incompleto depois da mudança. O texto fixado atualiza também esse comentário: **+11 −4**. A Opção B do `@sm` foi reaplicada pelo meu script e confere (+8 −2, `8aa0b86f…`), só como referência.

### Texto exato (fixado)

- Arquivo: `web/tests/unit/guardrails/erros-nos-componentes.test.ts`, sobre `c0cd651` (SHA-256 da base `4ec446760ddaad8c65e93dc69c89a6c9f81c91fd89764d70ca9fb1a9c15d5754`). O `main` em `a9ab7ad` não toca o arquivo (`git diff --stat c0cd651 a9ab7ad -- <arquivo>` vazio).
- `git diff --numstat`: **`11	4`**.
- SHA-256 do arquivo final: **`ef4543c907e7efeebef294b329588f5ac353855b8dfefae7b5e0c39834074cd4`**.
- SHA-256 das 15 linhas `+`/`-` (vale depois de rebase, enquanto nenhuma delas mudar): **`d12838dfbaf0ccff6e4ecae7c66852f4baa01a2107768d6daa640ddcc953160c`**, com `git diff -U0 <base> -- web/tests/unit/guardrails/erros-nos-componentes.test.ts | grep -E '^[+-]' | grep -vE '^(\+\+\+|---) ' | sha256sum`.
- Contagens esperadas: `grep -c '^test('` **42** (igual); arquivo mais `guardrails-sem-import` **45/45**; `RF89_L10_TERMS` de **12 para 13** trechos; `REL-FIX-089 AC1` com **4 amostras a mais** (`m1` a `m4`); suíte **base do `main` + 0** (2755 sobre `c0cd651`); `web/src` sem diff.
- Trecho novo do L10 (2) (`:17`), contado no `AC4`: **`o alvo embrulhado também reprova`**. A frase da subida fica: `na atribuição, o objeto literal alvo de =, de for-of ou de for-in, subindo parênteses, as, satisfies, <T> e ! (REL-FIX-120, B-148: o alvo embrulhado também reprova), array, espalhamento de array ou de objeto e objetos aninhados`.
- JSDoc de `assignmentTarget`: `/** O objeto literal é alvo de atribuição: subindo parênteses, as, satisfies, <T>, !, array, espalhamento e objetos aninhados, chega ao left de = ou ao initializer de for-of/for-in. */`.
- Comentário das amostras: `// m1 a m4: o alvo embrulhado em as, satisfies, ! ou <T> (o tsc recusa, TS2364; só com // @ts-expect-error compila) é acusado como as irmãs 3a a 3f (B-148).` (ordem dos embrulhos igual à das amostras `m1` a `m4`).

Diff completo (aplicável com `git apply` na raiz sobre `c0cd651`; conferido com `git apply --check` no worktree):

```diff
diff --git a/web/tests/unit/guardrails/erros-nos-componentes.test.ts b/web/tests/unit/guardrails/erros-nos-componentes.test.ts
--- a/web/tests/unit/guardrails/erros-nos-componentes.test.ts
+++ b/web/tests/unit/guardrails/erros-nos-componentes.test.ts
@@ -14,7 +14,7 @@
 // L7. Fora do alcance: src/app/api/**, src/lib/**, src/proxy.ts, src/types/**, src/content/**.
 // L8. Nome de fronteira (getDerivedStateFromError, componentDidCatch) ou o pacote react-error-boundary montados em tempo de execução (concatenação, variável não literal) ficam fora, como no L4; ler ou chamar esses nomes fora de chave de classe reprova também em uso legítimo (super.componentDidCatch), falha fechado (REL-FIX-041, decisão do @po).
 // L9. A REL-FIX-070 (B-96) fecha quatro formas; onde ampliar, regra por regra: (1) pacote proibido com o texto embrulhado ou carregado por require como membro, também com a chamada entre parênteses: ampliar a lista de embrulhos de unwrap (parênteses, as, satisfies, <T>, !) e o nome require em loaderCall; o pacote em si não se amplia, adotá-lo exige story com regra própria (L6); (2) parâmetro this na frente dos parâmetros das fronteiras de classe: realParameters (só o this sai); (3) uso do erro no valor padrão de um parâmetro: nada a ampliar, a leitura das fronteiras (classe e Next) é da função inteira, menos nó de tipo (typeOnly, TEST-RF70-02: anotação de parâmetro ou de retorno, typeof, genérico, assinatura em tipo literal, como reset: (error?: Error) => void, não é uso, porque tipo não existe em execução); expressão dentro de as, satisfies e <T>, a classe em extends e a instanciação f<T> continuam lidas; (4) chave error repetida no padrão da fronteira do Next: todo elemento error é vigiado, e a chave computada sem nome de texto falha fechado (L10). Os usos permitidos continuam sendo B1 a B3 e a lista ERROR_CONSUMERS (U5). Continuam fora: nome ou pacote montado em tempo de execução (L8) e qualquer valor dinâmico.
-// L10. A REL-FIX-083 (B-119) fecha três formas; onde ampliar, regra por regra: (1) chave computada sem nome de texto no padrão da fronteira do Next ([('error')], ['error' as const], ['err' + 'or'], [K]) falha fechado com NEXT_COMPUTED_KEY_PROBLEM, sem adivinhar o nome: staticName continua lendo só literal de texto; custo aceito: chave montada de outro nome (['re' + 'set']) também reprova; (2) carregador de módulo por apelido falha fechado com LOADER_PROBLEM: require (identificador ou literal de texto) fora de posição de nome e fora da chamada direta (subindo parênteses, as, satisfies, <T> e !), createRequire (identificador ou literal de texto) em qualquer posição, module.require como valor (receptor por unwrap), a propriedade require desestruturada em declaração e em atribuição (const { require: r } = module, ({ require: r } = module), for ({ require: r } of …); na atribuição, o objeto literal alvo de =, de for-of ou de for-in, subindo parênteses, array, espalhamento de array ou de objeto e objetos aninhados) e require ou import com argumento espalhado; custos aceitos: typeof require, require.resolve, chave de objeto createRequire, o literal de texto require ou createRequire fora de posição de nome (x['require']), desestruturar a propriedade require de qualquer objeto, em declaração ou atribuição (function Field({ require: isRequired }), const { require: r } = rules), a ligação chamada require (const { require } = props) e o nome require em assinatura de método em tipo (interface e tipo literal), acessor (get require(), set require(v)) e membro de enum, porque a regra não lê de onde vem o valor: ler só module deixaria passar const m = module; const { require: r } = m, e isentar o nome em assinatura de método em tipo, acessor ou membro de enum deixaria passar uma forma que entrega o carregador pelo apelido de module (get require() que o devolve) (REL-FIX-089, B-130); ampliar a lista de embrulhos em directCallee ou o receptor module; ficam fora, declarados: .require como valor em outro receptor (process.mainModule.require, Module.prototype.require.call), o apelido de module (REL-FIX-116, B-173: const m = module; const load = m.require.bind(m) e load(pacote) passam, como m.require.call(m, pacote); const { require: r } = m e o acessor get require() que devolve o apelido reprovam só pelo nome), o pacote em variável (L8) e carregador obtido sem nomear require nem createRequire (Module._load, __non_webpack_require__, globalThis.require, process.getBuiltinModule; L4); o pacote dentro de uma expressão no argumento da chamada direta (import(true ? pacote : './x')) não fica mais fora: reprova com LOADER_ARGUMENT_PROBLEM (L11, B-128); (3) typeof error (ou typeof info, typeof error.name) como anotação inteira de parâmetro ou de retorno e o predicado error is Error passam (R-L15, R-L18), porque typeOnly pula esses nós de tipo; mudar typeOnly exige manter RF83_LEGIT limpo.
+// L10. A REL-FIX-083 (B-119) fecha três formas; onde ampliar, regra por regra: (1) chave computada sem nome de texto no padrão da fronteira do Next ([('error')], ['error' as const], ['err' + 'or'], [K]) falha fechado com NEXT_COMPUTED_KEY_PROBLEM, sem adivinhar o nome: staticName continua lendo só literal de texto; custo aceito: chave montada de outro nome (['re' + 'set']) também reprova; (2) carregador de módulo por apelido falha fechado com LOADER_PROBLEM: require (identificador ou literal de texto) fora de posição de nome e fora da chamada direta (subindo parênteses, as, satisfies, <T> e !), createRequire (identificador ou literal de texto) em qualquer posição, module.require como valor (receptor por unwrap), a propriedade require desestruturada em declaração e em atribuição (const { require: r } = module, ({ require: r } = module), for ({ require: r } of …); na atribuição, o objeto literal alvo de =, de for-of ou de for-in, subindo parênteses, as, satisfies, <T> e ! (REL-FIX-120, B-148: o alvo embrulhado também reprova), array, espalhamento de array ou de objeto e objetos aninhados) e require ou import com argumento espalhado; custos aceitos: typeof require, require.resolve, chave de objeto createRequire, o literal de texto require ou createRequire fora de posição de nome (x['require']), desestruturar a propriedade require de qualquer objeto, em declaração ou atribuição (function Field({ require: isRequired }), const { require: r } = rules), a ligação chamada require (const { require } = props) e o nome require em assinatura de método em tipo (interface e tipo literal), acessor (get require(), set require(v)) e membro de enum, porque a regra não lê de onde vem o valor: ler só module deixaria passar const m = module; const { require: r } = m, e isentar o nome em assinatura de método em tipo, acessor ou membro de enum deixaria passar uma forma que entrega o carregador pelo apelido de module (get require() que o devolve) (REL-FIX-089, B-130); ampliar a lista de embrulhos em directCallee ou o receptor module; ficam fora, declarados: .require como valor em outro receptor (process.mainModule.require, Module.prototype.require.call), o apelido de module (REL-FIX-116, B-173: const m = module; const load = m.require.bind(m) e load(pacote) passam, como m.require.call(m, pacote); const { require: r } = m e o acessor get require() que devolve o apelido reprovam só pelo nome), o pacote em variável (L8) e carregador obtido sem nomear require nem createRequire (Module._load, __non_webpack_require__, globalThis.require, process.getBuiltinModule; L4); o pacote dentro de uma expressão no argumento da chamada direta (import(true ? pacote : './x')) não fica mais fora: reprova com LOADER_ARGUMENT_PROBLEM (L11, B-128); (3) typeof error (ou typeof info, typeof error.name) como anotação inteira de parâmetro ou de retorno e o predicado error is Error passam (R-L15, R-L18), porque typeOnly pula esses nós de tipo; mudar typeOnly exige manter RF83_LEGIT limpo.
 // L11. A REL-FIX-088 (B-128) estende a regra (1) do L9: react-error-boundary (ou subcaminho dele) como literal de texto ou como pedaço de template (cabeça, meio ou cauda de template com substituição) em qualquer ponto do 1º argumento de import(), require() ou x.require() reprova com LOADER_ARGUMENT_PROBLEM, seja em condicional, vírgula, ||, ??, array, objeto, chamada de função, função invocada na hora, template ou anotação de tipo (v as 'react-error-boundary'); um problema desta regra por chamada, e só quando o argumento, sem os embrulhos de unwrap, não é um literal de texto (o literal sozinho segue com o motivo da REL-FIX-041 AC4, e a REL-FIX-070 AC5 exige um só); onde ampliar: a regra de LOADER_ARGUMENT_PROBLEM em errorUseProblems (ao lado de loaded e moduleSpec) e loaderCall; custos aceitos: reprova também o pacote lido e descartado ((pacote, './ok')), o template cuja cabeça é o pacote mas que monta outro nome (`react-error-boundary${'-x'}`) e o pacote como pedaço de um caminho local (`./${'react-error-boundary'}-docs`, './x/' + 'react-error-boundary'), e dá um problema por chamada quando uma chamada carregadora está dentro de outra (import(import(pacote))); ficam fora, declarados: o 2º argumento (import(x, { with: … })), o pacote repassado a um ajudante do projeto (const load = (p) => import(p) e load(pacote); B-156), o pacote em tipo de importação sem chamada (import(pacote).ErrorBoundary em posição de tipo; B-155), o nome em expressão regular ou em texto JSX (/react-error-boundary/.source; B-155), o texto do pacote fora do 1º argumento (em variável, enum ou objeto declarados antes) e o pacote montado em tempo de execução (L8).
 import assert from 'node:assert/strict'
 import { readdirSync, readFileSync, statSync } from 'node:fs'
@@ -464,10 +464,11 @@ function errorUseProblems(file: string, source: string): string[] {
     return ts.isCallExpression(top.parent) && top.parent.expression === top
   }
   const loaderBad = (node: ts.Node) => problems.push(`${file}:${lineOf(node)}: ${LOADER_PROBLEM}`)
-  /** O objeto literal é alvo de atribuição: subindo parênteses, array, espalhamento e objetos aninhados, chega ao left de = ou ao initializer de for-of/for-in. */
+  /** O objeto literal é alvo de atribuição: subindo parênteses, as, satisfies, <T>, !, array, espalhamento e objetos aninhados, chega ao left de = ou ao initializer de for-of/for-in. */
   const assignmentTarget = (literal: ts.ObjectLiteralExpression) => {
     let top: ts.Node = literal
-    while (ts.isParenthesizedExpression(top.parent) || ts.isArrayLiteralExpression(top.parent) || ts.isSpreadElement(top.parent)
+    while (ts.isParenthesizedExpression(top.parent) || ts.isAsExpression(top.parent) || ts.isSatisfiesExpression(top.parent)
+      || ts.isTypeAssertionExpression(top.parent) || ts.isNonNullExpression(top.parent) || ts.isArrayLiteralExpression(top.parent) || ts.isSpreadElement(top.parent)
       || ts.isSpreadAssignment(top.parent)
       || ts.isObjectLiteralExpression(top.parent) || (ts.isPropertyAssignment(top.parent) && top.parent.initializer === top)) top = top.parent
     const parent = top.parent
@@ -1885,7 +1886,8 @@ test('REL-FIX-088 AC4: o comentário de limites diz o que a REL-FIX-088 fecha e
 const RF89_L10_TERMS = ['espalhamento de array ou de objeto', 'const m = module; const { require: r } = m', 'set require(v)', 'get require() que o devolve', 'REL-FIX-089', 'B-130',
   'const { require: r } = rules', 'porque a regra não lê de onde vem o valor', 'a ligação chamada require (const { require } = props)', 'assinatura de método em tipo (interface e tipo literal)',
   'isentar o nome em assinatura de método em tipo, acessor ou membro de enum',
-  'const load = m.require.bind(m) e load(pacote) passam']
+  'const load = m.require.bind(m) e load(pacote) passam',
+  'o alvo embrulhado também reprova']
 const RF89_PKG = "'react-error-boundary'"
 /** Destino das atribuições desestruturadas (membro de objeto, para o prefer-const do lint ficar quieto). */
 const RF89_BOX = 'const box: { r?: (id: string) => unknown } = {}\n'
@@ -1912,6 +1914,11 @@ test('REL-FIX-089 AC1: o carregador por apelido falha fechado também na chave d
     ['4a ({ ...{ require: box.r } } = module)', RF41_MODULE, `${RF89_BOX};({ ...{ require: box.r } } = module)\nexport const m = box.r?.(${RF89_PKG})\n`],
     ['4b for ({ ...{ require: box.r } } of [module])', RF41_MODULE, `${RF89_BOX}for ({ ...{ require: box.r } } of [module]) break\nexport const m = box.r?.(${RF89_PKG})\n`],
     ['4c [{ ...{ ...{ require: box.r } } }] = [module]', RF41_MODULE, `${RF89_BOX};[{ ...{ ...{ require: box.r } } }] = [module]\nexport const m = box.r?.(${RF89_PKG})\n`],
+    // m1 a m4: o alvo embrulhado em as, satisfies, ! ou <T> (o tsc recusa, TS2364; só com // @ts-expect-error compila) é acusado como as irmãs 3a a 3f (B-148).
+    ['m1 [{ require: box.r } as never] = [module]', RF41_MODULE, `${RF89_BOX};[{ require: box.r } as never] = [module]\nexport const m = box.r?.(${RF89_PKG})\n`],
+    ['m2 [{ require: box.r } satisfies object] = [module]', RF41_MODULE, `${RF89_BOX};[{ require: box.r } satisfies object] = [module]\nexport const m = box.r?.(${RF89_PKG})\n`],
+    ['m3 [{ require: box.r }!] = [module]', RF41_MODULE, `${RF89_BOX};[{ require: box.r }!] = [module]\nexport const m = box.r?.(${RF89_PKG})\n`],
+    ['m4 [<never>{ require: box.r }] = [module]', RF41_MODULE, `${RF89_BOX};[<never>{ require: box.r }] = [module]\nexport const m = box.r?.(${RF89_PKG})\n`],
   ], LOADER_PROBLEM)
 })
 
```

### Mutantes, lista fechada (medida pelo `@po`)

Arquivo mais `guardrails-sem-import` (45 testes), uma troca por vez dentro de `assignmentTarget` (ou no L10, MA5 e MA6), `po-b148/tools/mut.py` (restaura e confere o SHA-256). Base = `c0cd651`; A = o texto fixado.

| Id | Troca | Base | A | Quem mata na A |
|---|---|---|---|---|
| Q9 | sem `ts.isSpreadAssignment(top.parent)` | 1/45 | 1/45 | `REL-FIX-089 AC1` |
| Q10 | sem `ts.isArrayLiteralExpression(top.parent)` | 1/45 | 1/45 | `REL-FIX-089 AC1` |
| Q10b | sem `ts.isSpreadElement(top.parent)` | 1/45 | 1/45 | `REL-FIX-089 AC1` |
| Q11 | sem `&& parent.left === top` | 3/45 | 3/45 | `REL-FIX-083 AC2`, `REL-FIX-088 AC2`, `REL-FIX-089 AC3` |
| Q12 | sem `ts.isParenthesizedExpression(top.parent)` (na subida do alvo) | 1/45 | 1/45 | `REL-FIX-089 AC1` |
| Q13 | sem `ts.isObjectLiteralExpression(top.parent)` | 1/45 | 1/45 | `REL-FIX-089 AC1` |
| Q14 | sem `ts.isForInStatement(parent)` | 1/45 | 1/45 | `REL-FIX-089 AC1` |
| Q15 | sem `ts.isForOfStatement(parent)` | 2/45 | 2/45 | `REL-FIX-083 AC2`, `REL-FIX-089 AC1` |
| Q16 | sem `parent.operatorToken.kind === ts.SyntaxKind.EqualsToken &&` | 1/45 | 1/45 | `REL-FIX-089 AC3` |
| Q17 | sem `\|\| (ts.isPropertyAssignment(top.parent) && top.parent.initializer === top)` | 1/45 | 1/45 | `REL-FIX-089 AC1` |
| Q18 | sem `&& parent.initializer === top` (no `for`) | 1/45 | 1/45 | `REL-FIX-089 AC3` |
| Q1 | sem `&& top.parent.initializer === top` (na propriedade) | 0/45 (vivo) | 0/45 (vivo) | ninguém; equivalente por leitura (nenhum nó da subida pode ser o `name` de uma `PropertyAssignment`); já registrado no gate da 106 (`OBS-RF106-02`) e na linha B-141; fora do critério por não morrer na base |
| MA1 | sem `ts.isAsExpression(top.parent)` | não se aplica | 1/45 | `REL-FIX-089 AC1`; pela sonda, só `m1` entre as amostras (F1 volta a 0) |
| MA2 | sem `ts.isSatisfiesExpression(top.parent)` | não se aplica | 1/45 | `REL-FIX-089 AC1`; só `m2` (F2) |
| MA3 | sem `ts.isTypeAssertionExpression(top.parent)` | não se aplica | 1/45 | `REL-FIX-089 AC1`; só `m4` (F4) |
| MA4 | sem `ts.isNonNullExpression(top.parent)` | não se aplica | 1/45 | `REL-FIX-089 AC1`; só `m3` (F3) |
| MA5 | sem ` (REL-FIX-120, B-148: o alvo embrulhado também reprova)` no L10 | não se aplica | 1/45 | `REL-FIX-089 AC4` |
| MA6 | o trecho contado duplicado no L10 | não se aplica | 1/45 | `REL-FIX-089 AC4` |

Sem mutante: 0/45 nas duas árvores. "Só `m1`" etc. vem da sonda com o mutante aplicado (entre F1 a F4, só a forma da amostra volta a 0), não de remover a amostra.

### Regra de parada (gate do `@qa`)

- O `@dev` aplica o diff acima **sem mudar uma letra** e confere o SHA-256 `ef4543c9…` (sobre `c0cd651`) ou, depois de rebase, o SHA-256 `d12838df…` das 15 linhas `+`/`-`. Se um rebase (B-161, B-181, B-182) mudar uma das linhas tocadas (a `:17` é a mais provável), o `@dev` **para e devolve ao `@po`**, sem reescrever o texto.
- O `@qa` reprova (FAIL) se: SHA-256 ou numstat diferentes do fixado; arquivo diferente de 42 testes ou suíte diferente de base + 0; algum Q da tabela com resultado diferente da base; algum MA vivo; alguma das 43 formas válidas acusada ou alguma das 22 embrulhadas limpa (sonda com `po-b148/tools/cases.json`); `lint`, `typecheck`, `test` ou `check:migrations` vermelhos; caractere invisível.
- **No máximo 2 iterações do `@dev`.** Se a 2ª iteração ainda reprovar, a story volta a Draft para o `@po`, sem 3ª iteração.

### Linha B-148 de fechamento (o orquestrador troca `{PR}`, `{merge}` e `{CI}`; uma linha física, 7 barras)

```text
| B-148 | **Implementada pela REL-FIX-120 (decisão do `@po`: fechar; a subida de `assignmentTarget` passa a ler `as`, `satisfies`, `<T>` e `!`)** (PR {PR}, merge {merge}, CI {CI}; story `REL-FIX-120`, GO do `@po`; muda só `web/tests/unit/guardrails/erros-nos-componentes.test.ts` (+11 −4, SHA-256 `ef4543c907e7efeebef294b329588f5ac353855b8dfefae7b5e0c39834074cd4` sobre `c0cd651`; depois de rebase vale o SHA-256 das 15 linhas + e − fixado na story) e a story; `web/src` sem diff; sem teste novo (arquivo 42, suíte igual à base do `main` mais 0; 2755 sobre `c0cd651`); quatro amostras acusadas no `REL-FIX-089 AC1` (`m1` a `m4`: `as never`, `satisfies object`, `!`, `<never>`), o trecho novo do L10 (2) conta no `AC4` (de 12 para 13 trechos) e o JSDoc de `assignmentTarget` acompanha; das 22 formas embrulhadas sondadas (todas recusadas pelo `tsc`), 22 passam a reprovar e 0 de 43 formas válidas mudam; mutantes de `assignmentTarget` com o resultado da base e os quatro dos embrulhos mortos (1/45 cada); o ponto (2), OBS-RF106-01, fica registrado como correção de texto na story, sem edição da story da `REL-FIX-106`). Texto original da linha: Guardrail `web/tests/unit/guardrails/erros-nos-componentes.test.ts` depois da `REL-FIX-106` (B-141), só teste, achados low do gate do `@qa` (`docs/qa/gates/REL-FIX-106-guardrail-dos-componentes-contagem-do-l10-amostras-da-subida-por-parenteses-e-for-in-e-assinatura-de-metodo-em-tipo-so-teste.yml`), medidos em cópias `git archive` de `db62526` e de `39f2df0`: (1) TEST-RF106-01: a subida de `assignmentTarget` (L10 (2)) passa por parênteses, array, espalhamento e objetos aninhados, mas não por `as`, `satisfies` nem `!`; `[{ require: box.r } as never] = [module]`, `[{ require: box.r } satisfies object] = [module]` e `[{ require: box.r }!] = [module]` dão 0 problemas em `errorUseProblems` na cabeça e na base (não é regressão); o `tsc` recusa as três (TS2364), mas a de `as never` com `// @ts-expect-error` na linha de cima, plantada em `src/components/zz/` de cópia da cabeça, dá `tsc --noEmit -p tsconfig.json` 0, `eslint` 0 e passa na varredura real do arquivo (42/42), e o JavaScript emitido em CommonJS (ES2017 e ES2022) entrega o módulo (`node:path` no lugar do pacote); o L10 (2) não diz que a subida passa por esses embrulhos (nenhuma frase falsa); (2) OBS-RF106-01: a story diz "sem mutante de código que a `c6b` mate sozinha", mas isentar o nome `require` só em assinatura de método de tipo literal fica vivo na base (0/45) e morre na cabeça só pela `c6b` (1/45; sem a `c6b`, 0/45); só texto da story. Caso real hoje: 0 (`require:` em 0 linhas de `web/src`; `@ts-expect-error` em 0 linhas de `web/src`). Conserto candidato: (1) subir também `as`, `satisfies`, `<T>` e `!` em `assignmentTarget`, com as três como amostras acusadas no `REL-FIX-089 AC1` e o trecho no L10 (2) contado no `AC4`, ou declarar no L10 (2) que a forma passa e depende do `typecheck`; (2) nada no código, a story fica como registro. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-141 (REL-FIX-106) | 0,05 d (palpite, não medido) | as três formas reprovam com `LOADER_PROBLEM` e ganham amostra no `REL-FIX-089 AC1`, ou ficam declaradas no L10 (2) com amostra limpa; zero ocorrências no código de hoje, sem exceção nova; nenhum teste existente afrouxado; `lint`, `typecheck` e `test` verdes |
```

Nenhuma linha nova (B-188 em diante): as variantes sondadas fecham todas na A, o Q1 já está registrado (gate da 106 e linha B-141) e o ponto (2) cabe nesta story.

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

Nenhuma mudança do produto. `erros-nos-componentes.test.ts` **não ganha teste novo** (arquivo 42; suíte igual à base do `main` no momento, **base + 0**; 2755 sobre `c0cd651`). Opção A (escolhida): quatro amostras acusadas no `REL-FIX-089 AC1` (`m1` a `m4`), um trecho no L10 (2) e em `RF89_L10_TERMS` (12 → 13), o `while` de `assignmentTarget` com quatro condições a mais e o JSDoc dele atualizado (+11 −4).

## Critérios de Aceitação

- **AC1 (nenhum teste afrouxado).** `grep -c '^test('` do arquivo **42 antes e depois**; os 42 nomes iguais e na mesma ordem; nenhum `.skip(`, `.todo(` nem `.only(` novo; as linhas existentes de `assertAccused` e `assertClean` iguais (as listas só **crescem**); `RF89_L10_TERMS` com os 12 antigos intactos e na mesma ordem; `REL-FIX-083 AC4`, `REL-FIX-088 AC4` e `REL-FIX-089 AC2` verdes sem edição de asserção; nenhuma regra de `errorUseProblems` muda além da saída escolhida (A: só o `while` de `assignmentTarget`; B: nenhuma).
- **AC2 (arquivos reais).** `web/src`, `web/package.json` e os dois `package-lock.json` sem diff; `REL-FIX-027 AC8/AC10` (a varredura real) verde; `guardrails-sem-import` verde; nenhum arquivo real muda de resultado (0 ocorrências hoje).
- **AC3 (gate).** `npm run lint`, `npm run typecheck` e `npm test` verdes da raiz; suíte **base do `main` + 0** (2755 sobre `c0cd651`); "Piso de cobertura: OK."; `npm run check:migrations` verde. `git diff --name-only` contra a base: o arquivo de teste e a story; `web/src` e `.github/` sem diff.
- **AC4 (higiene).** Dados sintéticos, sem PII; nenhum caractere invisível literal no arquivo nem na story (Cf, Zs fora de U+0020, CR).
- **AC5 (o texto do `@po` entra exatamente).** O diff da seção "Decisão do `@po`" entra sem mudança: numstat `11 4` e SHA-256 do arquivo `ef4543c907e7efeebef294b329588f5ac353855b8dfefae7b5e0c39834074cd4` sobre `c0cd651` (depois de rebase, SHA-256 das 15 linhas `+`/`-` igual a `d12838dfbaf0ccff6e4ecae7c66852f4baa01a2107768d6daa640ddcc953160c`); o trecho `o alvo embrulhado também reprova` aparece uma vez no L10 (2) e uma vez em `RF89_L10_TERMS` (12 → 13).
- **AC6 (Opção A, escolhida; B-148 "subir também `as`, `satisfies`, `<T>` e `!`").** `assignmentTarget` sobe também por `as`, `satisfies`, `<T>` e `!` (uma linha do `while` vira duas) e o JSDoc dele diz isso; F1 a F4 entram como `m1` a `m4` no `REL-FIX-089 AC1` com `LOADER_PROBLEM`; o L10 (2) diz que a subida do alvo passa por esses embrulhos.
- **AC7 (Opção B).** Não se aplica: a B não foi escolhida e nenhuma amostra limpa `l8` entra.
- **AC8 (mutantes, a regra do pedido).** Nenhum mutante que morre na base `c0cd651` vive na cabeça: Q9 a Q18 (com Q10b) com **o mesmo** resultado da base da tabela "Mutantes, lista fechada" (1, 1, 1, 3, 1, 1, 1, 2, 1, 1, 1 /45, na ordem Q9, Q10, Q10b, Q11, Q12, Q13, Q14, Q15, Q16, Q17, Q18); MA1 a MA6 mortos na cabeça, 1/45 cada; Q1 segue vivo (0/45) nas duas, registrado.
- **AC9 (sem falso positivo, sem brecha).** Sonda com `po-b148/tools/cases.json` na cabeça: as 43 formas válidas (V1 a V17, W1 a W25 e W13b) com **0** problemas; as 22 formas embrulhadas (F1 a F4, G1 a G18) com 1 problema (`LOADER_PROBLEM`) cada; o controle `3a` com 1.
- **AC10 (ponto (2), registro).** A seção "Ponto (2): OBS-RF106-01" permanece na story com os três números (0/45, 1/45, 0/45); a story da `REL-FIX-106` sem diff.

## Mutantes, lista candidata do `@sm` (registro; a lista fechada está em "Decisão do `@po`")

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

## Textos para o plano

A linha B-148 de fechamento fixada pelo `@po` está em "Decisão do `@po`" (uma linha física, 7 barras, `{PR}`, `{merge}` e `{CI}` para o orquestrador). Os três candidatos do `@sm` (B-148 se A com +10 −3, B-148 se B, B-188 se B) ficam **superados** e foram retirados desta seção para não haver duas linhas da B-148: os números deles eram do candidato A sem o JSDoc. Nenhuma linha nova a partir da B-188.

## Tarefas

- [x] `@po` escolhe a opção (A), fixa o texto exato (diff, numstat `11 4`, SHA-256), a lista fechada de mutantes e a regra de parada.
- [x] `@dev` escreve primeiro as quatro amostras `m1` a `m4` (a última hunk do diff) e confere que, sem a regra, `REL-FIX-089 AC1` falha (as quatro dão 0 na base); depois aplica o resto do diff (AC5, AC6).
- [x] `@dev` confere o SHA-256 fixado, mede Q9 a Q18, Q1 e MA1 a MA6 (AC8), roda a sonda (AC9) e `lint`, `typecheck`, `test` e `check:migrations` da raiz (AC3); varre invisíveis (AC4); atualiza a File List.
- [ ] Orquestrador refaz o `numstat` e o SHA-256 das linhas `+`/`-` depois do rebase, se a B-161, a B-181 ou a B-182 entrarem primeiro (regra de parada).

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
- (`@po`) O `tsc` sobre G1 a G18 foi rodado pelo `@po` (22 de 22 recusadas, códigos na "Decisão do `@po`"); `eslint`, Node e `// @ts-expect-error` **não** foram rodados pelo `@po` sobre as G nem sobre F1 a F4 (o plantio com comentário e a entrega do módulo são medidas do `@sm`, não refeitas).
- (`@po`) As 43 formas válidas são as que o `@sm` e o `@po` imaginaram; não é prova de que nenhuma forma válida passa a reprovar. Por leitura, a A só muda o resultado quando o objeto literal com `require` sobe por embrulho até o lado esquerdo de `=` ou o `initializer` de `for-of`/`for-in`, e as 22 formas desse desenho foram recusadas pelo `tsc`.
- (`@po`) A suíte no `main` atual (`a9ab7ad`, 2777 segundo o orquestrador) não foi rodada; só conferi que o arquivo de teste não muda entre `c0cd651` e `a9ab7ad`.
- (`@po`) A falha de `REL-FIX-027 AC20 (d) (iv)` no plantio (igual na base e na A) não foi investigada.
- (`@po`) Colisão real de rebase com B-161, B-181 e B-182: não medida (regra de parada cobre).

## Perguntas ao dono

Nenhuma bloqueante (sem valor clínico nem produção). Informativa: se o dono preferir não ter o teste acusando nada que o `tsc` já recusa, a Opção B basta; se preferir a defesa em camadas, a Opção A.

## Invariantes respeitados

Só teste e comentário de teste. Nada em `web/src`, `.github/`, `supabase/`, `.aiox-core/` nem `.claude/CLAUDE.md`; `docs/plano-conclusao-2026-12.md` e `docs/STATUS.md` sem edição. Sem PII (amostras sintéticas). Migrations intactas. Artigo IV: cada AC rastreia a linha B-148 ("subir também `as`, `satisfies`, `<T>` e `!` ... ou declarar no L10 (2)") e o gate da 106 (`TEST-RF106-01`, `OBS-RF106-01`); as frases que podem ir para o `main` são verdadeiras por execução (F-A e F-B).

## File List

Real (`@dev`, Opção A; `git diff --name-only c0cd651` dá só estes dois):

- `web/tests/unit/guardrails/erros-nos-componentes.test.ts` (commit `9cdd1a0`; o diff fixado: L10 (2), JSDoc e `while` de `assignmentTarget`, um trecho em `RF89_L10_TERMS`, quatro amostras `m1` a `m4`; nenhum teste novo)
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

## Validação do `@po` (`validate-next-story`, 10 pontos)

| # | Ponto | Resultado | Nota |
|---|---|---|---|
| 1 | Título claro | PASS | diz o arquivo, os quatro embrulhos, as duas saídas e "só teste" |
| 2 | Descrição do problema | PASS | "Em linguagem simples" para o dono e a tabela do código com linhas da base |
| 3 | AC testáveis | PASS | AC5 a AC9 reescritos pelo `@po` com SHA-256, numstat, mutantes e sonda medidos |
| 4 | Escopo dentro e fora | PASS | um arquivo de teste e a story; B-161, B-181, B-182 e `web/src` fora |
| 5 | Dependências | PASS | B-141 e B-173 Done; colisão textual com B-161, B-181 e B-182 mapeada, com regra de parada |
| 6 | Estimativa | PARTIAL | 0,05 d, palpite do plano, não medido |
| 7 | Valor | PASS | fecha a última porta conhecida da subida sem falso positivo medido |
| 8 | Riscos | PASS | listados; o da A ("embrulho que a subida não conhece") segue como não conferido |
| 9 | Critério de pronto | PASS | gate local, SHA-256, mutantes, sonda e regra de parada com no máximo 2 iterações |
| 10 | Alinhamento com a origem | PASS | B-148 pede "subir também `as`, `satisfies`, `<T>` e `!` ... ou declarar"; a A é a primeira saída; o gate da 106 (`TEST-RF106-01`, `OBS-RF106-01`) atendido |

**Resultado: GO, 9/10.** Medidas do `@sm` refeitas com scripts próprios e confirmadas (base 2755; B `8 2` e `8aa0b86f…` iguais; F1 a F4 com 0 na base; mutantes Q9 a Q16 e Q1 com os mesmos números). Correções do `@po`: JSDoc de `assignmentTarget` incluído no texto (+11 −4 no lugar de +10 −3), sonda ampliada (22 formas embrulhadas e 43 válidas, com `tsc`), mutantes Q17 e Q18 acrescentados, linha B-148 refeita com os números finais e candidatos superados retirados. `[AUTO-DECISION]` A ou B → A (razão: fecha 22 de 22 formas sondadas, todas recusadas pelo `tsc`, sem mudar 43 formas válidas; custo 2 linhas de regra; suíte base + 0).

## Dev Agent Record

**Agente:** Dex (`@dev`), 1ª iteração. Worktree `wt-b148`, branch `local/b148`, sobre `b380cee` (base do arquivo `c0cd651`). Node v22.23.5. Scripts próprios em `/tmp/claude-0/s/944647417887/scratchpad/dev-b148/tools/` (`extract.py`, `run.py`, `inv.py`); cópias `git archive HEAD` fora da árvore em `dev-b148/base` (sem mudança) e `dev-b148/head` (o diff aplicado), cada uma com link próprio para `web/node_modules`. De `po-b148/` só li os dados de `tools/cases.json`.

**Aplicação (AC5).** O diff foi extraído da seção "Texto exato (fixado)" por script (`extract.py`; SHA-256 do diff extraído `581a7ae2…`, igual ao de `po-b148/A-final.diff`) e aplicado com `git apply`, sem edição à mão. Medido no worktree: SHA-256 do arquivo `ef4543c907e7efeebef294b329588f5ac353855b8dfefae7b5e0c39834074cd4`; `git diff --numstat` `11	4`; SHA-256 das 15 linhas `+`/`-` `d12838dfbaf0ccff6e4ecae7c66852f4baa01a2107768d6daa640ddcc953160c`. Todos iguais ao fixado.

**Primeiro as amostras.** Numa cópia só com a última hunk (as amostras `m1` a `m4`, sem a regra), o arquivo dá 41/42: falha `REL-FIX-089 AC1`, acusando `m1` (o `assertAccused` para na primeira amostra não acusada). Que as quatro dão 0 na base vem da sonda (F1 a F4, abaixo).

**Contagens (AC1, AC5).** `grep -c '^test('` 42 na base e na cabeça, nomes iguais e na mesma ordem (`diff` vazio); nenhum `.skip(`, `.todo(` nem `.only(` nas linhas `+`; `RF89_L10_TERMS` de 12 para 13 (o último é `o alvo embrulhado também reprova`); o trecho aparece 2 vezes no arquivo (L10 (2) e a lista).

**Mutantes (AC8), `run.py`, arquivo mais `guardrails-sem-import`, uma troca por vez, SHA-256 restaurado e conferido a cada troca.** Sem mutante: 0/45 nas duas. Base e cabeça iguais: Q9 1, Q10 1, Q10b 1, Q11 3, Q12 1, Q13 1, Q14 1, Q15 2, Q16 1, Q17 1, Q18 1 (/45), com os mesmos testes que matam da tabela do `@po`; Q1 0/45 nas duas (vivo, registrado). Na cabeça: MA1, MA2, MA3, MA4, MA5 e MA6 1/45 cada (MA1 a MA4 por `REL-FIX-089 AC1`; MA5 e MA6 por `REL-FIX-089 AC4`). Sonda com o mutante: MA1 volta F1 a 0, MA2 volta F2, MA3 volta F4, MA4 volta F3; as outras três F e o controle seguem com 1.

**Sonda (AC9), `run.py`, 66 fontes de `cases.json`** (cópia do arquivo com um trecho no fim que chama `errorUseProblems`, gravada na cópia e apagada em seguida). Base: controle `3a` 1; as 22 embrulhadas (F1 a F4, G1 a G18) 0 cada; as 43 válidas (SV1 a SV17, W1 a W25, W13b) 0 cada. Cabeça: controle 1; as 22 embrulhadas 1 cada, todas com `LOADER_PROBLEM`; as 43 válidas 0 cada.

**Gate da raiz (AC3), no worktree, com link temporário de `web/node_modules` (removido antes do commit):** `npm run lint` exit 0; `npm run typecheck` exit 0; `npm test` exit 0, tests 2755, pass 2755, fail 0, cancelled 0, skipped 0, todo 0, "Piso de cobertura: OK." (base + 0, igual aos 2755 do `@po` sobre `c0cd651`); `npm run check:migrations` exit 0, "Migration integrity PASS: 46 active file(s)".

**Higiene (AC2, AC4).** `git diff --name-only c0cd651`: o arquivo de teste e esta story; `web/src`, `.github/`, `package.json` e lockfiles sem diff. Varredura de invisíveis (`inv.py`: Cf, Zs fora de U+0020, Zl, Zp, U+0085, CR) no arquivo de teste e nesta story: 0.

**Decisões.** `[AUTO-DECISION]` Um commit para o teste e outro para a story? → sim (razão: padrão do repositório, `test(...)` e `docs(story)` separados). `[AUTO-DECISION]` Trailer `Co-Authored-By` → o do lembrete do sistema da sessão (aceito pelo orquestrador). Nenhuma adaptação do texto fixado; 1 iteração.

**Não conferido (`@dev`).** CI e Node 22.18.0; CodeRabbit (só no WSL do dono); `tsc`, `eslint` e plantio das formas da sonda (medidas do `@po`, não refeitas); a suíte no `main` atual (`a9ab7ad`) e rebase sobre B-161, B-181 e B-182; a falha individual de `m2` a `m4` sem a regra (só a sonda F2 a F4 com 0 na base, porque o `assertAccused` para em `m1`).

## QA Results

**Revisor:** Quinn (`@qa`), 2026-12-15. **Gate: CONCERNS (não bloqueante; aprova com ressalva, sem retorno ao `@dev`).** Arquivo: `docs/qa/gates/REL-FIX-120-guardrail-dos-componentes-subida-da-atribuicao-por-as-satisfies-t-e-nao-nulo-fechar-ou-declarar-so-teste.yml`. Status fica InReview (o Done é do orquestrador depois do merge).

**Regra de parada: nenhum item de FAIL acionado.** Medido pelo `@qa` com scripts próprios (`/tmp/claude-0/s/944647417887/scratchpad/qa-b148/tools/`), em cópias `git archive` de `c0cd651` e `db66110`:

- SHA-256 do arquivo `ef4543c9…` e das 15 linhas `+`/`-` `d12838df…` iguais ao fixado; `numstat` `11 4`; as 15 linhas do diff da story iguais às do `git diff`; 42 testes com os mesmos nomes e ordem; `RF89_L10_TERMS` com 13 trechos, cada um 1 vez no L10.
- Mutantes: Q9 a Q18 (com Q10b) iguais na base e na cabeça (1, 1, 1, 3, 1, 1, 1, 2, 1, 1, 1 /45, mesmos testes); Q1 vivo nas duas; MA1 a MA6 1/45. Nenhum mutante que morre na base vive na cabeça.
- Sonda: com o `cases.json` do `@po`, 22 embrulhadas 0 na base e 1 na cabeça, 43 válidas 0 nas duas; `tsc` sobre as 66 plantadas: 22 de 22 embrulhadas com erro, 0 de 43 válidas. Formas próprias: 19 de 20 embrulhadas (parênteses misturados, `as` encadeado, `satisfies` + `!`, valor padrão, `for-of`/`for-in` sem parênteses, embrulho acima do array) acusadas na cabeça; a 20ª e a E5 são erro de sintaxe; 21 válidas próprias com `tsc` 0 e 0 problemas. Instanciação pós-fixa `{…}<never>` escapa, mas não roda (`tsc` emite JS inválido; o Node recusa). Varredura de 248 arquivos de `web/src`: base e cabeça idênticas, 0 `LOADER_PROBLEM`.
- Da raiz (worktree, link temporário removido): `lint` 0, `typecheck` 0, `npm test` 2755/2755 (base `c0cd651` também 2755, rodada pelo `@qa`), "Piso de cobertura: OK.", `check:migrations` PASS (46). Invisíveis: 0.

**Achados (low, linha nova B-189 proposta no gate):** TEST-RF120-01, os quatro mutantes que aceitam o embrulho só colado no objeto literal ficam vivos (0/45), porque `m1` a `m4` não têm embrulho acima do array; DOC-RF120-01, o comentário das amostras diz "só com // @ts-expect-error compila", mas o `tsc` sozinho também aceita `// @ts-ignore` e `// @ts-nocheck` (o `eslint` do projeto recusa os dois). O L10 (2) e o JSDoc de `assignmentTarget` não têm frase falsa nem mais larga que o medido.

**Condições:** rebase com o SHA-256 das 15 linhas refeito e CI verde (base do `main` + 0); B-148 e B-189 no plano no mesmo PR. Não conferido: CI e Node 22.18.0, suíte no `main` atual, `next build`, `eslint`/Node sobre as formas da sonda (só `tsc`), CodeRabbit.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-15 | 0.1 | Rascunho (Draft) da `REL-FIX-120`, item B-148 do plano, sobre `c0cd651`: as duas saídas da linha medidas (A `10 3`, B `8 2`; suíte 2755, base + 0, nas duas), sem escolha; mutantes candidatos, ponto (2) OBS-RF106-01 registrado, textos de linha B-148 (A e B) e B-188 (só se B) propostos | River (`@sm`) |
| 2026-12-15 | 0.2.0 | Validated GO (9/10) — Status: Draft → Ready. Decisão do `@po`: Opção A (fechar), diff fixado (+11 −4, SHA-256 `ef4543c9…`; o JSDoc de `assignmentTarget` entra), lista fechada de mutantes (Q9 a Q18, Q1, MA1 a MA6), sonda de 22 embrulhadas e 43 válidas, regra de parada (máximo 2 iterações do `@dev`), linha B-148 de fechamento; sem linha nova | Pax (`@po`) |
| 2026-12-15 | 0.3.0 | Implementada (`@dev`, 1ª iteração): diff fixado aplicado por `git apply` sem mudança (SHA-256 `ef4543c9…`, numstat `11 4`, linhas `+`/`-` `d12838df…`), commit `9cdd1a0`; mutantes Q9 a Q18 iguais à base, Q1 vivo nas duas, MA1 a MA6 mortos; sonda 22/22 acusadas e 43/43 limpas; `lint`, `typecheck`, `test` (2755, base + 0) e `check:migrations` verdes. Status: Ready → InReview | Dex (`@dev`) |
| 2026-12-15 | 0.4.0 | Gate do `@qa`: CONCERNS não bloqueante (regra de parada sem FAIL; SHA-256, numstat `11 4`, 42 testes, 13 trechos, Q9 a Q18 iguais à base, MA1 a MA6 mortos, sonda 22/22 e 43/43, suíte 2755 base + 0, `lint`, `typecheck`, `check:migrations` verdes); achados low TEST-RF120-01 e DOC-RF120-01 na linha nova B-189 proposta no gate; Status segue InReview | Quinn (`@qa`) |
| 2026-12-15 | 1.0.0 | Status: InReview → Done. PR #193 mesclado (`20fcb39`); CI do PR run `49640567418` (cabeça `5a44d3c`), tentativa 1: 11 jobs success e 1 skipped, 2779 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores, sem repetição; CI do `main`, run `49642560007` (`20fcb39`), tentativa 1, 11 jobs success e 1 skipped, 2779 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores, sem repetição; deployment de Production `8580441841` success. Total do CI do PR = base do `main` (2779) + 0. O status `Vercel` do commit do PR ficou `failure` por limite da conta (mais de 100 deployments no dia), sem Preview; o CI do repositório não depende do Preview e o PR só muda teste e documento. Sobra na linha B-189 do plano | Orquestrador |
