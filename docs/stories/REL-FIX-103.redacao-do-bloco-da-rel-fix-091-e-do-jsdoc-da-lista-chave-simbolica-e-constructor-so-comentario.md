# REL-FIX-103 — Redação do bloco da `REL-FIX-091` e do JSDoc de `FORMATOS_NAO_LISTA`: a frase "guardam pela presença de uma chave de método" passa a falar das 36 chaves, e o JSDoc passa a dizer "chave de texto, fora `constructor`, `toString` e `toLocaleString`" (só comentário)

**Status:** Draft
**Tipo:** só comentário de teste (SDC) · **Data:** 2026-12-15
**Origem:** item **B-143** de `docs/plano-conclusao-2026-12.md` (linha que começa com `| B-143 |`): achado `TEST-RF91-01` (low, redação) do gate da `REL-FIX-091` (`docs/qa/gates/REL-FIX-091-fixture-items-nao-lista-uma-entrada-com-chaves-de-metodo-length-e-indice-so-teste.yml`, `issues:`).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** 0,05 d (a do plano). Baixa prioridade.
**Dependência:** B-131 (`REL-FIX-091`), no `main`.
**Árvore do levantamento:** worktree `wt-b143`, branch `local/b143`, base `6860232` (`origin/main`).
**Numeração:** `REL-FIX-103` indicada pelo orquestrador; linha nova reservada: **B-158** (ver "Decisões abertas", D3).
**Sem banco, sem migration, sem E2E, sem tela, sem `web/src`, sem `.github/`, sem `supabase/`, sem `.aiox-core/`.** Muda um arquivo de código: `web/tests/unit/support/laudo-items-nao-lista.ts`, **só comentário**.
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

Nenhuma mudança de comportamento nem de contagem: nenhuma entrada, nenhum teste, nenhuma asserção muda. Suíte da base **2705** (igual antes e depois); consumidores 105.

## Desenho

| | Desenho | Prós | Contras |
|---|---|---|---|
| **A** | **só as duas trocas de redação (recomendado)**: F1 no bloco, F2 no JSDoc | o que a linha pede; 3 linhas físicas mudam; mensurável por byte | a guarda por `Symbol.iterator` fica sem menção expressa |
| B | A + uma frase nova no bloco declarando que a guarda por `Symbol.iterator` dá o mesmo resultado do código (como as linhas `:34-36` fazem para a guarda que exige método chamável) | o leitor vê a equivalência | frase extra a provar; toca mais linhas; nesta família, texto extra custou rodadas de gate |
| C | A + entrada nova de fixture que derrube a guarda simbólica | fecharia a classe | **impossível por dado**: a fixture é JSON-like e não tem chave simbólica; `Symbol.iterator` em texto e lista é o que o código também usa; a linha pede "sem entrada nova" |

Recomendação do `@sm`: **A** (a linha). Custo de A: nenhum falso positivo possível (só comentário); o risco é de texto, e é coberto pela regra de parada do gate abaixo.

## Frases novas (rascunho para o `@po` fixar caractere a caractere)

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

- **AC1 (B-143, bloco).** `laudo-items-nao-lista.ts:30` passa a ser exatamente a linha de F1; nenhuma outra linha do bloco `:27-36` muda.
- **AC2 (B-143, JSDoc).** `:50-51` passam a ser exatamente as duas linhas de F2; nenhuma outra linha do JSDoc muda.
- **AC3 (nada muda além da redação).** `git diff` do arquivo: **só linhas de comentário**, numstat `3 3`; nenhuma entrada de `FORMATOS_NAO_LISTA`, constante nem função muda; os dois consumidores sem diff; `web/src`, `.github/`, `supabase/` e `.aiox-core/` sem diff (`git diff --name-only`: o arquivo e a story).
- **AC4 (contagens).** Base + 0: `npm test` **2705/2705** (a base do `main` no momento), consumidores 105/105, "Piso de cobertura: OK."; sem teste removido, pulado ou afrouxado (`git diff` sem `skip`/`todo`/`only`); `lint`, `typecheck`, `npm test` e `check:migrations` verdes; `guardrails-sem-import` verde.
- **AC5 (sem invisíveis, sem PII).** Varredura por Python (Cf, Zs fora de U+0020, CR) no arquivo e na story: 0 (o arquivo já tem `µ`, `…` e `—` de antes; não entra caractere novo fora do ASCII além de acentos). Dados sintéticos.
- **AC6 (nenhuma frase falsa no `main`).** Cada afirmação de F1 e F2 reproduz pelas linhas 4 e 5 da tabela "Reprodução"; o `@qa` as refaz.

## Mutantes que `@dev` e `@qa` devem matar

Nenhum: não há teste novo. O `@qa` **refaz** (não é para matar): (a) a varredura das 36 chaves, tabela e exportação, 72 mortas; (b) QSYM e a guarda `Symbol.unscopables` seguem **vivas** (0/2705 e 0/105), e isso **não** é achado: é o que F1 e F2 deixam de afirmar.

## Tarefas

- [ ] `@po` fixa F1 e F2 (ou outra redação) e a regra de parada do gate.
- [ ] `@dev` aplica as duas trocas por script (troca de texto que casa exatamente uma vez) e confere `diff` de 3 linhas.
- [ ] `@dev` roda `lint`, `typecheck`, `npm test`, `check:migrations`; registra 2705 e o piso.
- [ ] `@dev` varre o arquivo por caracteres invisíveis.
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

- `web/tests/unit/support/laudo-items-nao-lista.ts` (3 linhas de comentário: `:30`, `:50`, `:51`)
- `docs/stories/REL-FIX-103.redacao-do-bloco-da-rel-fix-091-e-do-jsdoc-da-lista-chave-simbolica-e-constructor-so-comentario.md` (esta story)

## Decisões abertas para o `@po`

- **D1 (declarar a guarda simbólica no bloco?)** Proposta: **não** (desenho A). Motivo: a linha pede "só redação"; a frase F1 já deixa de afirmar o que não é garantido; texto extra é o que mais custou rodadas de gate. Se o `@po` quiser (desenho B), o texto precisa dizer "`Symbol.iterator` e `Symbol.unscopables`" (medido: ambas vivas) e entra como AC a mais.
- **D2 (AC9 da `REL-FIX-091`, DOC-RF91-01)?** Proposta: **fora** desta story. Motivo: story Done; o gate registra o defeito e não muda arquivo do `main`. Se o `@po` quiser, vai numa linha nova **B-158** (abaixo), não aqui.
- **D3 (B-158)?** Proposta: **não abrir** a B-158 se D1 e D2 forem "não"; ela fica livre. Se o `@po` quiser a guarda simbólica declarada ou o AC9 corrigido, linha sugerida (6 colunas, 7 barras, uma linha física):

```
| B-158 | Texto do AC9 da `REL-FIX-091` (DOC-RF91-01, `docs/stories/REL-FIX-091.*.md`: o `µ` aparece também no comentário do bloco novo e o `—` já existia no arquivo) e, se o `@po` decidir, frase no bloco da `REL-FIX-091` declarando que a guarda por `Symbol.iterator` e por `Symbol.unscopables` dá o mesmo resultado do código para qualquer valor JSON (medido na `REL-FIX-103`: 0/2705 e 0/105). Só redação. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-143 | 0,05 d | os textos dizem só o que a fixture garante; base + 0; `lint`, `typecheck` e `test` verdes |
```
- **D4 (regra de parada do gate)?** Proposta: o gate só pede iteração se (1) F1 ou F2 estiver diferente do texto fixado, ou outra linha do arquivo mudar (`numstat` diferente de `3 3`); (2) frase de F1 ou F2 falsa por execução; (3) contagem diferente de 2705/105 ou lint/typecheck/test vermelho. **Não** pede iteração por QSYM, `Symbol.unscopables` ou qualquer reescrita por chave simbólica viva (declaradas), nem por `length`.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-15 | 0.1 | Draft: reprodução do TEST-RF91-01, rascunho de F1 e F2 com prova por execução, decisões D1 a D4 | `@sm` |
