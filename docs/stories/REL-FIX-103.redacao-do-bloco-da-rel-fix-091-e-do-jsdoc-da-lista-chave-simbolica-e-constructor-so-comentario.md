# REL-FIX-103 — Redação do bloco da `REL-FIX-091` e do JSDoc de `FORMATOS_NAO_LISTA`: a frase "guardam pela presença de uma chave de método" passa a falar das 36 chaves, e o JSDoc passa a dizer "chave de texto, fora `constructor`, `toString` e `toLocaleString`" (só comentário)

**Status:** Done (2026-12-15; PR #174, `6e7ceca`)
**Tipo:** só comentário de teste (SDC) · **Data:** 2026-12-15
**Origem:** item **B-143** de `docs/plano-conclusao-2026-12.md` (linha que começa com `| B-143 |`): achado `TEST-RF91-01` (low, redação) do gate da `REL-FIX-091` (`docs/qa/gates/REL-FIX-091-fixture-items-nao-lista-uma-entrada-com-chaves-de-metodo-length-e-indice-so-teste.yml`, `issues:`).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** 0,05 d (a do plano). Baixa prioridade.
**Dependência:** B-131 (`REL-FIX-091`), no `main`.
**Árvore do levantamento:** worktree `wt-b143`, branch `local/b143`, base `6860232` (`origin/main`).
**Numeração:** `REL-FIX-103` indicada pelo orquestrador; linha nova reservada: **B-158** (ver "Decisões abertas", D3).
**Sem banco, sem migration, sem E2E, sem tela, sem `web/src`, sem `.github/`, sem `supabase/`, sem `.aiox-core/`.** Muda um arquivo de código: `web/tests/unit/support/laudo-items-nao-lista.ts`, **só comentário** (4 linhas físicas: `:30`, `:50`, `:51`, `:64`, fixadas pelo `@po`).
**Como foi conferido:** leitura e **execução**, em cópias `git archive HEAD` fora da árvore (`.../scratchpad/sm-b143/base` e `.../ed`), `web/node_modules` por link só nas cópias, Node v22.23.5 (CI 22.18.0). Cada mutante é troca de texto que falha se o trecho "De" não casar exatamente uma vez. "Consumidores" = `web/tests/unit/lab-evolucao-items-nao-lista.test.ts` e `web/tests/unit/api-handlers-lab.test.ts` (105 testes). Evidências: `.../scratchpad/sm-b143/` (`sweep.py`, `sweep36.log`, `uniao.mts`, `qsym-npmtest.log`, `ed-test.log`).

## Problema

### Em linguagem simples

O arquivo de apoio dos testes guarda uma lista de "formatos estranhos" de um campo do laudo, e um comentário no alto explica o que cada formato protege. Dois trechos desse comentário afirmam um pouco mais do que a lista garante: um diz que uma família inteira de reescritas do código "não passa em silêncio", mas há uma reescrita dessa família, usando uma chave que o computador esconde (a chave interna de iteração), que passa; o outro diz que a lista "cobre todos os métodos" de listas fora dois, mas deixa de contar um terceiro. Nenhuma das duas reescritas muda o resultado para dado vindo do banco (por isso não é buraco de segurança nem de teste), então o conserto é só acertar a frase. Nada de clínico muda.

### No código (cabeça `6860232`)

| O quê | Onde (`web/tests/unit/support/laudo-items-nao-lista.ts`) | Texto de hoje |
|---|---|---|
| Bloco da `REL-FIX-091` | `:27-36`; a frase em `:29-31` | "...as 36 chaves de `Array.prototype` (todas `'x'`) mais `length: 1` e o índice `0`... Reescritas que guardam pela presença de uma chave de método (`items?.find ?`, `'push' in items`, `items?.filter ?`) e emprestam o método de `Array.prototype` ... leem esse item como lista ... e não passam em silêncio." |
| JSDoc da lista | `:50-51` | "Juntas, cobrem todos os métodos de `Array.prototype` fora `toString` e `toLocaleString` (que `Object.prototype` já tem)" |
| Código lido pelos dois consumidores | `web/src/lib/lab/transform-laudo-data.ts:296-300` (`Array.isArray(...) ? ....find(...) : undefined`) e `web/src/app/api/lab/export/route.ts:158-160` (`Array.isArray(...) ? new Map(....map(...)) : new Map()`) | só referência; **não muda** |

### Reprodução, medida

**Base** (`6860232`, cópia): consumidores 105/105; `npm test` da raiz **2705 testes, 0 falhas**, "Piso de cobertura: OK.".

| # | Ponto da linha B-143 | Forma aplicada | Hoje |
|---|---|---|---|
| 1 | A guarda pela chave simbólica `Symbol.iterator` passa a suíte inteira | QSYM: tabela `items?.[Symbol.iterator] ? Array.prototype.find.call(items, …) : undefined` e exportação `items?.[Symbol.iterator] ? new Map(Array.prototype.map.call(items, …)) : …`, nas duas fontes | **viva**: `npm test` **0/2705**, `lint` dos dois arquivos 0, `typecheck` 0 |
| 1b | (além da linha) outra chave simbólica de `Array.prototype`, `Symbol.unscopables` | mesma forma, com `Symbol.unscopables` | **viva**: consumidores **0/105** (suíte, `lint` e `typecheck` não medidos) |
| 2 | "Não é buraco: o mesmo resultado do código para qualquer valor JSON" | 14 valores (texto, vazio, número, booleanos, `null`, `undefined`, `{}`, objeto parecido com lista, `[]`, lista com item, `"creatinina"`, objetos de `JSON.parse`) comparando código e QSYM (`find` e `Map.get`) | **0 diferenças em 14**; só texto e lista têm `Symbol.iterator`; no texto `"creatinina"` o empréstimo não acha `parametro` (`undefined`) |
| 3 | Chaves de texto fora das 36 como guarda (`constructor`, `toString`, `toLocaleString`, `length`) | guarda `items?.['k']` com o mesmo empréstimo, tabela e exportação | **mortas**: tabela 3/105 e exportação 1/105 nas quatro (caem por `items parecido com lista`, `REL-FIX-043`) |
| 4 | O bloco "fala dessas 36" | varredura das 36 chaves (guarda `items?.['k']` + empréstimo), tabela e exportação, 72 mutantes | **0 vivas em 72**: tabela 2/105 e exportação 1/105 em todas (só testes; `lint`/`typecheck` da varredura são do gate do `@qa` da `REL-FIX-091`, não refeitos) |
| 5 | JSDoc "todos os métodos fora `toString` e `toLocaleString`" | `Object.getOwnPropertyNames(Array.prototype)` e `import` da fixture | `Array.prototype` tem **40** chaves de texto: as **36** das entradas, mais `constructor`, `toString`, `toLocaleString` (funções) e `length` (valor `0`, não função); funções próprias de texto: **39**; as duas entradas de método (27 + 9) são exatamente as 36, e a entrada `todas` é a união delas. As três funções fora existem em `Object.prototype` (`Object.hasOwn`: true, true, true). Chaves simbólicas: `Symbol.iterator` (é a mesma função de `values`) e `Symbol.unscopables` (objeto) |

**Divergências entre a linha do plano e o medido:** nenhuma de fato. Acrescenta-se que `Symbol.unscopables` é uma segunda chave simbólica na mesma situação (linha 1b), que `length` também fica fora das 36 (não é método, então a frase "todos os métodos ... com chave de texto, fora `constructor`, `toString` e `toLocaleString`" continua verdadeira) e que as guardas por `constructor`, `toString`, `toLocaleString` e `length` **morrem** (linha 3), então a lacuna é só das chaves simbólicas.

### Diagnóstico das duas frases de hoje

- Bloco (`:29-31`): **imprecisa**. Dita sem restrição, "reescritas que guardam pela presença de uma chave de método ... não passam em silêncio" é desmentida por execução pela guarda `Symbol.iterator` (linha 1). Lida junto da frase anterior (as 36 chaves), é verdadeira (linha 4).
- JSDoc (`:50-51`): **imprecisa**. "Todos os métodos de `Array.prototype` fora `toString` e `toLocaleString`" deixa `constructor` (função própria, fora das entradas) de fora da conta (linha 5).

## Valor

Os dois comentários passam a dizer só o que a fixture garante. Quem for ler a fixture daqui a um ano não conclui que ela protege contra toda reescrita por guarda de chave, nem que cobre toda função própria de `Array.prototype`.

## Comportamento esperado

Nenhuma mudança de comportamento nem de contagem: nenhuma entrada, nenhum teste, nenhuma asserção muda. Suíte: **base + 0** (na base `6860232`, 2705 antes e depois; no `main` do momento do PR vale o total dele); consumidores 105.

## Desenho

| | Desenho | Prós | Contras |
|---|---|---|---|
| **A** | **só as duas trocas de redação (recomendado)**: F1 no bloco, F2 no JSDoc | o que a linha pede; 3 linhas físicas mudam; mensurável por byte | a guarda por `Symbol.iterator` fica sem menção expressa |
| B | A + uma frase nova no bloco declarando que a guarda por `Symbol.iterator` dá o mesmo resultado do código (como as linhas `:34-36` fazem para a guarda que exige método chamável) | o leitor vê a equivalência | frase extra a provar; toca mais linhas; nesta família, texto extra custou rodadas de gate |
| C | A + entrada nova de fixture que derrube a guarda simbólica | fecharia a classe | **impossível por dado**: a fixture é JSON-like e não tem chave simbólica; `Symbol.iterator` em texto e lista é o que o código também usa; a linha pede "sem entrada nova" |

Recomendação do `@sm`: **A** (a linha). Custo de A: nenhum falso positivo possível (só comentário); o risco é de texto, e é coberto pela regra de parada do gate abaixo.

## Frases novas (rascunho para o `@po` fixar caractere a caractere)

> **Substituído pelo `@po`:** o texto que vale é o da seção "Texto fixado pelo `@po`" (F1 igual; F2 sem "todos"; F3 nova em `:64`). O rascunho abaixo fica como registro.

Diferença única por frase; o resto do comentário fica como está.

**F1, bloco da `REL-FIX-091`, `:30`** (hoje `// presença de uma chave de método (`items?.find ?`, `'push' in items`, `items?.filter ?`) e`):

```
// presença de uma dessas chaves de método (`items?.find ?`, `'push' in items`, `items?.filter ?`) e
```

"dessas" retoma "as 36 chaves de `Array.prototype`" de `:28`. Verdadeira por execução: linha 4 da tabela (72 mutantes mortos). Não diz que a guarda simbólica morre.

**F2, JSDoc da lista, `:50-51`** (hoje `cobrem todos os métodos de `Array.prototype` fora `toString` e `toLocaleString`` / `(que `Object.prototype` já tem); todas as chaves ...`):

```
 * cobrem todos os métodos de `Array.prototype` com chave de texto, fora `constructor`,
 * `toString` e `toLocaleString` (que `Object.prototype` já tem); todas as chaves têm valor `'x'` (verdadeiro e
```

Verdadeira por execução: linha 5 (36 = 39 funções de texto menos as três) e `Object.hasOwn(Object.prototype, 'constructor' | 'toString' | 'toLocaleString')` true. "Com chave de texto" exclui `Symbol.iterator` e `Symbol.unscopables`; `length` não é método.

**Aplicação medida em cópia**: as duas trocas dão `diff` de **3 linhas** (`:30`, `:50`, `:51`); consumidores e `npm test` 2705/2705 e "Piso de cobertura: OK."; `lint` 0, `typecheck` 0, `check:migrations` PASS.

**Frases que não entram**: nenhuma outra linha de comentário é tocada (as de `:34-36`, "Esta entrada não pega guarda que exige método chamável", seguem; o "todas as chaves têm valor `'x'`" de `:51-52` fala das duas entradas de método e não é tocado). O texto do AC9 da `REL-FIX-091` (DOC-RF91-01) **não** entra: a story está Done e o AC é registro histórico (D2).

## Critérios de Aceitação

- **AC1 (B-143, bloco).** `laudo-items-nao-lista.ts:30` passa a ser exatamente a linha F1 da seção "Texto fixado pelo `@po`"; nenhuma outra linha do bloco `:27-36` muda.
- **AC2 (B-143, JSDoc).** `:50-51` passam a ser exatamente as duas linhas F2 e `:64` passa a ser exatamente a linha F3 da seção "Texto fixado pelo `@po`"; nenhuma outra linha do JSDoc muda.
- **AC3 (nada muda além da redação).** `git diff` do arquivo: **só linhas de comentário**, numstat `4 4`, e o `diff` é byte a byte o da seção "Texto fixado pelo `@po`" (SHA-256 do arquivo resultante `dd88e2860bc652b8c537f32abf38d2631cf7cbb7863b5f140d6d4d63054d1645`); nenhuma entrada de `FORMATOS_NAO_LISTA`, constante nem função muda; os dois consumidores sem diff; `web/src`, `.github/`, `supabase/` e `.aiox-core/` sem diff (`git diff --name-only`: o arquivo e a story).
- **AC4 (contagens).** Base + 0: `npm test` com o mesmo total da base do `main` no momento e 0 falhas (2705/2705 sobre `6860232`), consumidores 105/105, "Piso de cobertura: OK."; sem teste removido, pulado ou afrouxado (`git diff` sem `skip`/`todo`/`only`); `lint`, `typecheck`, `npm test` e `check:migrations` verdes; `guardrails-sem-import` verde.
- **AC5 (sem invisíveis, sem PII).** Varredura por Python (Cf, Zs fora de U+0020, CR) no arquivo e na story: 0 (o arquivo já tem `µ`, `…` e `—` de antes; não entra caractere novo fora do ASCII além de acentos). Dados sintéticos.
- **AC6 (nenhuma frase falsa no `main`).** Cada afirmação de F1, F2 e F3 reproduz pelas linhas 4 e 5 da tabela "Reprodução" e pela tabela "Releitura do `@po`"; o `@qa` as refaz.

## Mutantes que `@dev` e `@qa` devem matar

Nenhum: não há teste novo. O `@qa` **refaz** (não é para matar): (a) a varredura das 36 chaves, tabela e exportação, 72 mortas; (b) QSYM e a guarda `Symbol.unscopables` seguem **vivas** (0/2705 e 0/105), e isso **não** é achado: é o que F1, F2 e F3 deixam de afirmar; (c) a guarda `items?.[Symbol.iterator] ? items.find?.(…) : undefined` (método lido de `items`) também fica viva na tabela (0/105, medido pelo `@po`) e também não é achado (ver D1).

## Tarefas

- [x] `@po` fixa F1, F2 e F3 e a regra de parada do gate.
- [x] `@dev` aplica as três trocas por script (troca de texto que casa exatamente uma vez) e confere `diff` de 4 linhas e o SHA-256 do arquivo.
- [x] `@dev` roda `lint`, `typecheck`, `npm test`, `check:migrations`; registra o total (base + 0) e o piso.
- [x] `@dev` varre o arquivo por caracteres invisíveis.
- [ ] `@qa` refaz as linhas 4 e 5 da tabela e confere que o resto do arquivo é byte a byte o de antes.

## Riscos

- Texto: F1 e F2 são frases novas que vão para o `main`; erro de redação gera iteração. Mitigado por prova por execução e pela regra de parada.
- Outra story mexer em `laudo-items-nao-lista.ts` antes do merge: rebase do orquestrador (hoje a B-143 é a única da linha que toca o arquivo; B-122/B-129/B-131 estão no `main`).

## Fora de escopo

- Entrada nova na fixture e qualquer teste novo (a linha diz "base + 0").
- Reabrir a `REL-FIX-091` para o AC9 (DOC-RF91-01): ver D2.
- Declarar a guarda simbólica no bloco (desenho B): ver D1.
- Mexer em `web/src` ou nos consumidores.

## Não conferido

- `lint` e `typecheck` dos 72 mutantes da varredura e da guarda `Symbol.unscopables` (só testes; os do `@qa` da `REL-FIX-091` valem como referência, não foram refeitos).
- Execução no CI e Node 22.18.0 do CI (aqui v22.23.5).
- Se outros ambientes de execução acrescentam métodos a `Array.prototype` (as 40 chaves valem para Node v22.23.5).
- A frase da linha do plano sobre o AC9 "se a story for reaberta": não há decisão do dono sobre reabrir.

## Invariantes respeitados

Só comentário de teste. Sem `web/src`, `.github/`, `supabase/`, `.aiox-core/`, `.claude/CLAUDE.md`, migration, service role, cron ou produção. Sem PII (dados sintéticos). Artigo IV: cada frase rastreia a uma medição da tabela.

## File List prevista

- `web/tests/unit/support/laudo-items-nao-lista.ts` (4 linhas de comentário: `:30`, `:50`, `:51`, `:64`)
- `docs/stories/REL-FIX-103.redacao-do-bloco-da-rel-fix-091-e-do-jsdoc-da-lista-chave-simbolica-e-constructor-so-comentario.md` (esta story)

## Decisões abertas para o `@po`

- **D1 (declarar a guarda simbólica no bloco?)** Proposta: **não** (desenho A). Motivo: a linha pede "só redação"; a frase F1 já deixa de afirmar o que não é garantido; texto extra é o que mais custou rodadas de gate. Se o `@po` quiser (desenho B), o texto precisa dizer "`Symbol.iterator` e `Symbol.unscopables`" (medido: ambas vivas) e entra como AC a mais.
- **D2 (AC9 da `REL-FIX-091`, DOC-RF91-01)?** Proposta: **fora** desta story. Motivo: story Done; o gate registra o defeito e não muda arquivo do `main`. Se o `@po` quiser, vai numa linha nova **B-158** (abaixo), não aqui.
- **D3 (B-158)?** Proposta: **não abrir** a B-158 se D1 e D2 forem "não"; ela fica livre. Se o `@po` quiser a guarda simbólica declarada ou o AC9 corrigido, linha sugerida (6 colunas, 7 barras, uma linha física):

```
| B-158 | Texto do AC9 da `REL-FIX-091` (DOC-RF91-01, `docs/stories/REL-FIX-091.*.md`: o `µ` aparece também no comentário do bloco novo e o `—` já existia no arquivo) e, se o `@po` decidir, frase no bloco da `REL-FIX-091` declarando que a guarda por `Symbol.iterator` e por `Symbol.unscopables` dá o mesmo resultado do código para qualquer valor JSON (medido na `REL-FIX-103`: 0/2705 e 0/105). Só redação. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-143 | 0,05 d | os textos dizem só o que a fixture garante; base + 0; `lint`, `typecheck` e `test` verdes |
```
- **D4 (regra de parada do gate)?** Proposta: o gate só pede iteração se (1) F1 ou F2 estiver diferente do texto fixado, ou outra linha do arquivo mudar (`numstat` diferente de `3 3`); (2) frase de F1 ou F2 falsa por execução; (3) contagem diferente de 2705/105 ou lint/typecheck/test vermelho. **Não** pede iteração por QSYM, `Symbol.unscopables` ou qualquer reescrita por chave simbólica viva (declaradas), nem por `length`.

## Validação do `@po`

**Veredito: GO, 8/10.** Confiança alta. Conferido por leitura e por execução em cópia `git archive` de `7f0f646` (`.../scratchpad/po-b143/base` e `.../ed`, `web/node_modules` por link só nas cópias, Node v22.23.5).

| # | Ponto | Resultado |
|---|---|---|
| 1 | Template e campos (Status, Origem, Executor, Gate, File List, Change Log) | PASS |
| 2 | Caminhos e linhas citados (`:27-36`, `:50-51`, `transform-laudo-data.ts:296-300`, `route.ts:158-160`) | PASS (conferidos por leitura) |
| 3 | UI/tela | N/A (só comentário de teste) |
| 4 | ACs mensuráveis | PASS após correção: AC1 a AC3 apontam o texto fixado, numstat `4 4` e SHA-256; AC4 sem total absoluto (base + 0) |
| 5 | Instruções de teste e mutantes a refazer | PASS (varredura de 36 x 2, QSYM, `Symbol.unscopables`) |
| 6 | Segurança e LGPD | PASS (sem `web/src`, sem PII, dados sintéticos) |
| 7 | Tarefas em ordem | PASS |
| 8 | CodeRabbit | N/A (não usado neste fluxo) |
| 9 | Anti-alucinação | PARCIAL: os números do `@sm` reproduzem, mas o corte deixou de fora `:64`, que repete a frase imprecisa (ver D1) |
| 10 | Prontidão do `@dev` | PASS após correção (texto exato, script de troca, hash) |

### Releitura do `@po` (por execução)

| Fato afirmado | Medido |
|---|---|
| `Array.prototype` tem 40 chaves de texto, 39 funções; `length` é a única não função | 40, 39, `['length']` |
| Entradas de método: 27 + 9 = 36, sem repetição; `todas` é a união; a última tem as 36 mais `0` e `length` | 27, 9, 36 distintas, união `true`, extras `['0', 'length']` |
| Fora das 36: `constructor`, `toString`, `toLocaleString`, `length`; as 36 são funções próprias de `Array.prototype` | conferido |
| As três funções fora existem em `Object.prototype` (`Object.hasOwn`); são as únicas funções de `Array.prototype` com nome em `Object.prototype` | `true`, `true`, `true`; lista `['constructor', 'toLocaleString', 'toString']` (`length`: `false`) |
| Chaves simbólicas: `Symbol.iterator` (igual a `values`) e `Symbol.unscopables` (objeto); nenhuma entrada da fixture tem chave simbólica | conferido; 0 entradas |
| Guarda `items?.['k']` + empréstimo, k nas 36 (72 mutantes) | 72 mortas: tabela 2/105, exportação 1/105 em cada uma |
| Guarda por `constructor`, `toString`, `toLocaleString`, `length` | mortas: tabela 3/105, exportação 1/105 |
| Guarda por `Symbol.iterator` e por `Symbol.unscopables` + empréstimo | vivas: 0/105 e 0/105 (tabela e exportação, só consumidores) |
| Guarda por `Symbol.iterator` ou `Symbol.unscopables` + `items.find?.(…)` lido de `items` (tabela) | vivas: 0/105 (só consumidores) |
| Arquivo com F1, F2 e F3 | `lint` 0, `typecheck` 0, `npm test` 2705/2705 (0 falhas, 0 skipped, 0 todo), "Piso de cobertura: OK.", `check:migrations` PASS; invisíveis 0 |

## Decisões do `@po`

- **D1: não declarar a guarda simbólica (desenho B rejeitado), mas o corte do `@sm` não basta.** Com a guarda simbólica viva, a frase do JSDoc em `:62-65` ("para que uma leitura que guarde pela presença de uma chave de método e empreste o método de `Array.prototype` leia esse item como lista") fica enganosa pelo mesmo motivo da `:30`: a QSYM guarda por uma chave de método (`Symbol.iterator`) e empresta o método, e **não** lê esse item como lista (0/105). Correção: F3, "uma dessas chaves de método", retomando "as 36 chaves" de `:63`. As linhas `:34-36` seguem verdadeiras. O bloco da `REL-FIX-084` (`:11-14`, "com ou sem guarda pela presença de um ou mais deles") não é tocado: "deles" são os métodos das entradas, que depois de F2 são os 36 com chave de texto; a guarda simbólica com método lido de `items` (viva, 0/105) fica fora dessa frase. A frase de `:46-47` ("uma chave para cada método ... que não altera a lista") é lida com a restrição de `:49-51` no mesmo parágrafo e não é tocada.
- **D2: AC9 da `REL-FIX-091` (DOC-RF91-01) fica fora.** Story Done, AC é registro histórico; o defeito segue registrado no gate. Não muda arquivo do `main`.
- **D3: a B-158 não é aberta.** D1 não pede frase nova e D2 não pede mudança; nada fica pendente com linha própria.
- **D4: regra de parada do gate.** Ver seção abaixo. F2 do `@sm` trocado: "todos os métodos" vira "os 36 métodos" (número medido, sem quantificador universal).

## Texto fixado pelo `@po`

Arquivo `web/tests/unit/support/laudo-items-nao-lista.ts`, cabeça `7f0f646` (SHA-256 antes: `a6a733323c245af16d872d9c9e87944784ab6f95a70abacaf5a44abcb24adbe1`; depois: `dd88e2860bc652b8c537f32abf38d2631cf7cbb7863b5f140d6d4d63054d1645`). Três trocas, cada uma casando exatamente uma vez:

- **F1, `:30`:** `// presença de uma dessas chaves de método (`items?.find ?`, `'push' in items`, `items?.filter ?`) e`
- **F2, `:50`:** ` * cobrem os 36 métodos de `Array.prototype` com chave de texto, fora `constructor`,`
- **F2, `:51`:** ` * `toString` e `toLocaleString` (que `Object.prototype` já tem); todas as chaves têm valor `'x'` (verdadeiro e`
- **F3, `:64`:** ` * leitura que guarde pela presença de uma dessas chaves de método e empreste o método de`

Diff esperado (`git diff -- web/tests/unit/support/laudo-items-nao-lista.ts`; SHA-256 desta saída inteira: `de5227da7e9c14a0e9a5d254b498fe815b39e277263fd2ad90cf8a948d6bc215`; numstat `4 4`):

```diff
diff --git a/web/tests/unit/support/laudo-items-nao-lista.ts b/web/tests/unit/support/laudo-items-nao-lista.ts
index 419a640..e794a56 100644
--- a/web/tests/unit/support/laudo-items-nao-lista.ts
+++ b/web/tests/unit/support/laudo-items-nao-lista.ts
@@ -27,7 +27,7 @@
 // Story REL-FIX-091 (B-131): acrescenta `items parecido com lista e com todas as chaves de
 // métodos de lista`: as 36 chaves de `Array.prototype` (todas `'x'`) mais `length: 1` e o
 // índice `0` com a creatinina de `items parecido com lista`. Reescritas que guardam pela
-// presença de uma chave de método (`items?.find ?`, `'push' in items`, `items?.filter ?`) e
+// presença de uma dessas chaves de método (`items?.find ?`, `'push' in items`, `items?.filter ?`) e
 // emprestam o método de `Array.prototype` em vez de lê-lo de `items`
 // (`Array.prototype.find.call(items, …)`, `Array.prototype.map.call(items, …)`) leem esse
 // item como lista (evidência local na tabela, unidade `µmol/L` na linha do CSV da
@@ -47,8 +47,8 @@
  * de `Array.prototype` que não altera a lista, e a entrada `items com chaves de
  * métodos que alteram a lista`, uma para cada método que altera (`copyWithin`,
  * `fill`, `pop`, `push`, `reverse`, `shift`, `sort`, `splice`, `unshift`). Juntas,
- * cobrem todos os métodos de `Array.prototype` fora `toString` e `toLocaleString`
- * (que `Object.prototype` já tem); todas as chaves têm valor `'x'` (verdadeiro e
+ * cobrem os 36 métodos de `Array.prototype` com chave de texto, fora `constructor`,
+ * `toString` e `toLocaleString` (que `Object.prototype` já tem); todas as chaves têm valor `'x'` (verdadeiro e
  * não chamável). Método novo de `Array.prototype` entra à mão na entrada da sua família
  * e nas entradas `items com todas as chaves de métodos de lista`, que repete as 36 num
  * objeto só (reescrita que exige chaves das duas famílias ao mesmo tempo), e `items
@@ -61,7 +61,7 @@
  * que embrulhe `items` numa lista e procure nela a creatinina a use como evidência local.
  * A entrada `items parecido com lista e com todas as chaves de métodos de lista` repete
  * essa creatinina no índice `0` de um objeto com `length: 1` e as 36 chaves, para que uma
- * leitura que guarde pela presença de uma chave de método e empreste o método de
+ * leitura que guarde pela presença de uma dessas chaves de método e empreste o método de
  * `Array.prototype` leia esse item como lista.
  * A guarda `isStoredResultadoIA` aceita todos; a exportação os trata como "sem
  * evidência local".
```

O "todas as chaves têm valor `'x'`" de `:51` é texto de antes (as entradas de método têm só valores `'x'`), não frase nova.

## Regra de parada para o gate do `@qa`

- **Confere:** (1) SHA-256 do arquivo igual a `dd88e286…1645` e numstat `4 4`; (2) `git diff --name-only` contra a base: só o arquivo e a story (e o gate); (3) releitura dos fatos da tabela "Releitura do `@po`" (contagem 40/39/36, as três em `Object.prototype`, as 72 mortas); (4) `lint`, `typecheck`, `npm test` (base + 0, "Piso de cobertura: OK."), `check:migrations`; (5) varredura de invisíveis.
- **Itera (volta ao `@dev`)** só se: o hash ou o numstat diferirem; outra linha do arquivo ou outro arquivo de código mudar; uma frase de F1, F2 ou F3 for falsa por execução; contagem diferente de base + 0, ou `lint`/`typecheck`/`test` vermelho.
- **Vira linha nova sem iteração (achado low, não bloqueia):** qualquer imprecisão de redação em linha **não** tocada por esta story (por exemplo `:11-14` ou `:46-47`); reescrita viva por chave simbólica (QSYM, `Symbol.unscopables`, método lido de `items` sob guarda simbólica), que é declarada como não achado; qualquer pedido de frase nova.
- **Máximo:** 1 iteração do `@dev`. Se a segunda rodada ainda falhar, o `@qa` registra FAIL e devolve ao `@po`, sem terceira rodada.

## Texto proposto para o plano

Linha B-143 ao fechar (uma linha física, 7 barras; marcadores `{PR}`, `{merge}`, `{CI}` a preencher pelo orquestrador):

```
| B-143 | **Concluída** ({PR}, `{merge}`; {CI}) (story `REL-FIX-103`, GO 8/10 do `@po`): só redação em `web/tests/unit/support/laudo-items-nao-lista.ts`, 4 linhas de comentário (numstat `4 4`): no bloco da `REL-FIX-091` (`:30`) e no JSDoc da última entrada (`:64`), "uma dessas chaves de método" (as 36); no JSDoc da lista (`:50-51`), "os 36 métodos de `Array.prototype` com chave de texto, fora `constructor`, `toString` e `toLocaleString` (que `Object.prototype` já tem)"; medido em Node v22.23.5: 40 chaves de texto em `Array.prototype` (39 funções e `length`), 72 guardas por chave de texto mortas, guardas por `Symbol.iterator` e `Symbol.unscopables` vivas e equivalentes para JSON (não declaradas, fora das frases); base + 0; AC9 da `REL-FIX-091` (DOC-RF91-01) fica só no gate (story Done), sem linha nova. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-131 | 0,05 d | os comentários dizem só o que a fixture garante; nenhuma entrada nem teste muda (base + 0); `lint`, `typecheck` e `test` verdes |
```

B-158: não aberta (D3).

## Não conferido pelo `@po`

- `npm test` da suíte inteira com os mutantes (QSYM 0/2705 é do `@sm`, não reproduzido); só os consumidores (105) foram refeitos.
- `lint` e `typecheck` dos mutantes (varredura, QSYM, `Symbol.unscopables`, método lido sob guarda simbólica): não reproduzidos.
- `npm test` da base sem a edição: não reproduzido (2705 medido só com a edição; o `@sm` mediu 2705 na base).
- Linha 2 da tabela "Reprodução" (14 valores JSON, 0 diferenças): não reproduzida.
- Node 22.18.0 do CI e outros ambientes: não conferidos.
- Total sobre o `main` atual (`93c9e9f`, 2710 segundo o orquestrador): não conferido.

## Dev Agent Record (`@dev`)

Executado em `local/b143` sobre `876e6e2`, árvore limpa no início. Diff do `@po` (`.../scratchpad/po-b143/b143.git.diff`) aplicado com `git apply` (sem reescrita de frase). Execução em cópias `git archive` fora da árvore (`.../scratchpad/dev-b143` com a edição, `.../scratchpad/dev-b143-base` em `876e6e2`), `web/node_modules` por link só nas cópias.

| Conferência | Medido |
|---|---|
| SHA-256 de `web/tests/unit/support/laudo-items-nao-lista.ts` | `dd88e2860bc652b8c537f32abf38d2631cf7cbb7863b5f140d6d4d63054d1645` (igual ao fixado) |
| `git diff --numstat` | `4 4` (só o arquivo) |
| `npm test`, base `876e6e2` | 2705 testes, 2705 pass, 0 fail, "Piso de cobertura: OK." |
| `npm test`, com a edição | 2705 testes, 2705 pass, 0 fail, 0 skipped, 0 todo, "Piso de cobertura: OK." (base + 0) |
| `npm run lint`, `npm run typecheck` | exit 0, exit 0 |
| `npm run check:migrations` | PASS (45 arquivos ativos) |
| Varredura de invisíveis (Cf, Zs fora de U+0020, CR) no arquivo e na story | 0 |

### File List

- `web/tests/unit/support/laudo-items-nao-lista.ts` (4 linhas de comentário: `:30`, `:50`, `:51`, `:64`)
- `docs/stories/REL-FIX-103.redacao-do-bloco-da-rel-fix-091-e-do-jsdoc-da-lista-chave-simbolica-e-constructor-so-comentario.md` (esta story: Status, tarefas, este registro, Change Log)

### Não conferido pelo `@dev`

- Os mutantes (varredura das 36, QSYM, `Symbol.unscopables`): ficam com o `@qa`, como pede a story.
- Total sobre o `main` atual e Node 22.18.0 do CI.

## QA Results

**Gate: PASS** (Quinn, `@qa`, 2026-12-15, iteração 0). Arquivo: `docs/qa/gates/REL-FIX-103-redacao-do-bloco-da-rel-fix-091-e-do-jsdoc-da-lista-chave-simbolica-e-constructor-so-comentario.yml`. Nenhum item da regra de parada acionado; sem volta ao `@dev`; nenhuma linha nova.

Medido pelo `@qa` em cópias `git archive` fora da árvore (`.../scratchpad/qa-b143/`), Node v22.23.5:

| Conferência | Medido |
|---|---|
| SHA-256 do arquivo, numstat, escopo | `dd88e286…1645` (igual); `4 4`; `git diff --numstat 6860232 059b87a`: só o arquivo e a story; as 8 linhas trocadas são comentário |
| Texto | `:30` = F1, `:50-51` = F2, `:64` = F3, caractere a caractere |
| Fatos de F2 | 40 chaves de texto em `Array.prototype`, 39 funções, `length` a única não função; entradas 27 + 9 = 36, todas funções próprias; fora: `length`, `constructor`, `toLocaleString`, `toString`; as três funções em `Object.prototype` (`true`), `length` não; simbólicas `Symbol.iterator` e `Symbol.unscopables`; nenhuma entrada com chave simbólica |
| Fatos de F1 e F3 | guarda `items?.['k']` + empréstimo, 36 chaves × tabela e exportação: 72 de 72 mortas (2/105 e 1/105); `constructor`, `toString`, `toLocaleString`, `length`: mortas (3/105, 1/105) |
| Declarados vivos (não achado) | `Symbol.iterator` e `Symbol.unscopables` com empréstimo: 0/105 tabela e exportação; com método lido de `items`: 0/105 |
| Vizinhas `:11-14` | verdadeira: 5 reescritas com método lido de `items` mortas (1 a 28/105) e guarda por cada uma das 36 + `items.find?.(…)`: 36 de 36 mortas |
| Vizinhas `:34-36` | verdadeira: `typeof items?.find === 'function'` + empréstimo 0/105 (a entrada não a pega, como a frase diz) |
| Vizinhas `:46-47` | verdadeira no parágrafo (sozinha deixa de fora as três que `:49-51` nomeia); INFO-RF103-01, sem linha nova |
| Suíte | cópia de `93c9e9f` com o arquivo: 2710/2710, 0 fail; `93c9e9f` sem mudança: 2710/2710 (base + 0); cabeça `059b87a`: 2705/2705; "Piso de cobertura: OK." nas três |
| `lint`, `typecheck`, `check:migrations` | exit 0, exit 0, PASS (45) |
| Invisíveis | 0 no arquivo e na story |

**Não conferido:** CI e Node 22.18.0; `npm test` da base `6860232`; mutantes pela suíte inteira (só os 105 dos consumidores) e `tsc`/`eslint` dos mutantes; linha 2 da tabela "Reprodução".

**Condição:** COND-RF103-01 (rebase sobre o `main` do momento, CI verde com base + 0).

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-15 | 0.1 | Draft: reprodução do TEST-RF91-01, rascunho de F1 e F2 com prova por execução, decisões D1 a D4 | `@sm` |
| 2026-12-15 | 0.2.0 | Validated GO (8/10) — Status: Draft → Ready. F3 (`:64`) acrescentada; F2 sem "todos"; D1 a D4 decididas; regra de parada e texto do plano | `@po` |
| 2026-12-15 | 0.3.0 | Implementada: diff do `@po` aplicado (SHA-256 e numstat `4 4` conferidos), base + 0 (2705), lint, typecheck e check:migrations verdes, invisíveis 0. Status: Ready → InProgress → InReview | `@dev` |
| 2026-12-15 | 0.4.0 | QA gate PASS, sem iteração (2710 → 2710 sobre `93c9e9f`; 72 guardas por chave de texto mortas; frases F1, F2, F3 e vizinhas verdadeiras). Status mantido InReview | `@qa` |
| 2026-12-15 | 0.5 | Status: InReview → Done. PR #174 mesclado (`6e7ceca`); CI do PR run `49535293607` (cabeça `d3d28ef`), tentativa 1: 11 jobs success e 1 skipped, 2714 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores, sem repetição; CI do `main`, run `49537206651` (`6e7ceca`), tentativa 1, 11 jobs success e 1 skipped, 2714 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores, sem repetição; deployment de Production `8566722723` success. Total do CI do PR = base do `main` (2714) + 0. Gate sem linha nova | Orquestrador |
