# REL-FIX-091 — Testes da leitura de `extracao_local.items`: a fixture ganha uma entrada com todas as chaves de método de lista e também `length` e índice (mata a guarda por chave com método emprestado de `Array.prototype`) e os comentários do topo ficam verdadeiros com suas exceções (só testes)

**Status:** Done
**Tipo:** só teste (SDC) · **Data:** 2026-12-14
**Origem:** item **B-131** de `docs/plano-conclusao-2026-12.md:181` (linha que começa com `| B-131 |`): achado `TEST-RF84-03` (low, cobertura) do gate da `REL-FIX-084` (`docs/qa/gates/REL-FIX-084-fixture-items-nao-lista-uma-entrada-com-as-chaves-dos-metodos-de-lista.yml`, `issues:` em `:179`) e a leitura da frase do topo fixada pelo `@po` (mesmo gate `:212`, `INFO-RF84-03`; story `REL-FIX-084`, seção "A leitura da frase"). Junta o achado `TEST-RF87-01` (low, redação) do gate da `REL-FIX-087` (`docs/qa/gates/REL-FIX-087-fixture-items-nao-lista-uma-entrada-com-items-igual-a-um-item-solto-so-teste.yml`, `:152`; texto sugerido em `closure_proposals.nota_b_131_redacao`).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** 0,1 d (a do plano; mantida: uma linha de dados, dois testes novos medidos, quatro trechos de comentário). Baixa prioridade.
**Dependência:** B-122 (`REL-FIX-084`, no `main`: `39552e2`) e **B-129** (`REL-FIX-087`). Atualização do `@po` em 2026-12-14: a B-129 foi **mesclada** (PR #162; ref local `origin/main` em `c4a1944`). Conferido por `git diff d063b77 c4a1944`: a fixture, os dois consumidores, `route.ts` e `transform-laudo-data.ts` são idênticos aos de `d063b77` (só `web/tests/unit/guardrails/ci-workflows.test.ts` muda em `web/`, da B-126), então os trechos "De" das quatro edições e dos mutantes valem sem mudança. A branch desta story **não** é rebaseada pelo `@po`; o rebase é do orquestrador na integração. A linha B-131 do plano cita só a B-122 (divergência 4).
**Árvore do levantamento:** worktree `wt-b131`, branch `local/b131` criada sobre `local/b129` (`d063b77` = `e3b035d` mais a `REL-FIX-087`). O ref local `origin/main` está hoje em `711ca07`, que só mexe em `docs/` em relação a `e3b035d` (`git diff --name-only e3b035d origin/main`: oito arquivos, todos em `docs/`; as linhas B-129 e B-131 do plano são iguais nos dois, conferido por script). Nenhum arquivo de `web/src` muda.
**Numeração:** `REL-FIX-091` indicada pelo orquestrador; nesta árvore `docs/stories/` termina em `REL-FIX-088` (não há `REL-FIX-089` nem `REL-FIX-090`).
**Sem banco, sem migration, sem E2E, sem tela, sem código do app (`web/src`), sem `.github/`.** Só cresce um arquivo de suporte de teste: `web/tests/unit/support/laudo-items-nao-lista.ts`.
**Como foi conferido:** leitura mais **execução**. Cada cenário numa cópia nova `git archive HEAD` do **repositório inteiro** (os guardrails leem `docs/` e `supabase/`), fora da árvore (`.../scratchpad/sm-b131/work/`), com `web/node_modules` por link só na cópia, Node v22.23.5 (o CI usa `22.18.0`, `.github/workflows/ci.yml:47`). Toda troca de texto falha se o trecho "De" não casar exatamente uma vez (casou uma vez em todos). Duas profundidades, sempre ditas ao lado do número: **suíte** (`npm test` da raiz da cópia) e **consumidores** (só os dois arquivos que usam a fixture, `node --experimental-strip-types --test`; 103 testes na base, 105 com a entrada). O worktree não recebeu nenhum arquivo além desta story; o link de `node_modules` ficou só nas cópias. Evidências: `/tmp/claude-0/s/033409223554/scratchpad/sm-b131/` (`harness.py`, `gen.py`, `results.jsonl`, `logs/`).

## Problema

### Em linguagem simples

A ficha do paciente e a exportação leem, de alguns laudos antigos, uma lista de exames "lidos no local" (`extracao_local.items`). Quando esse campo vem num formato que **não é lista**, o certo é tratar o laudo como "sem evidência local" e seguir. Uma lista de testes (`FORMATOS_NAO_LISTA`) guarda os formatos estranhos que o código precisa aguentar: texto, número, objeto vazio, objeto com uma chave de operação de lista (`find`, `map`, ...), objeto com todas elas, o próprio item solto, e assim por diante.

Falta um formato que junta **duas coisas ao mesmo tempo**: o objeto tem **nomes de operações de lista** (`find`, `map`, `push`, ...) **e também** parece lista por dentro (tem `length` e um item na posição `0`). Hoje nenhum formato da lista faz isso: o que parece lista não tem nome de operação, e os que têm nome de operação não parecem lista. Isso deixa passar um tipo de reescrita: em vez de perguntar "isto é uma lista?" (`Array.isArray`), o código pergunta "este objeto tem a operação `find`?" e, se tem, usa a operação de lista **emprestada** (`Array.prototype.find.call(items, ...)`). Com os formatos de hoje essa reescrita devolve o mesmo que o código certo e passa em todos os testes. Com um objeto que tem os dois traços, ela lê o item solto como se fosse evidência: a ficha mostraria uma unidade e a exportação uma linha diferentes das de um laudo sem evidência. A entrada nova derruba essas reescritas.

A story também corrige a **redação** de dois comentários no topo do arquivo. Um deles promete que reescritas que "chamam um desses métodos em `items`" não passam em silêncio: a frase admite duas leituras, e o `@po` fixou a que vale ("lido de `items`"). O outro, da `REL-FIX-087`, diz "no lugar de `Array.isArray`" num exemplo que mantém `Array.isArray`. E o comentário da `REL-FIX-084` tem exceções conhecidas (reescritas equivalentes que a frase não alcança) que hoje só estão nos gates; passam para o próprio comentário.

Nenhuma dessas reescritas existe no código; o código de hoje trata certo e **nenhum dado é exposto**. O que falta é a rede de proteção contra um refator futuro. Só é alcançável por dado antigo ou por escrita direta no banco: o gravador do repositório (`web/src/lib/lab/local-extraction/reviewed-result.ts:231-237`) sempre grava `items` como lista (`payload.items.map(...)`); se existe laudo real com `items` objeto: não conferido (sem credencial de produção).

### No código (conferido na cabeça `d063b77`)

| O quê | Onde | Fato |
|---|---|---|
| Leitura da exportação | `web/src/app/api/lab/export/route.ts:158-160` | `Array.isArray(result.extracao_local?.items) ? new Map(result.extracao_local.items.map(...)) : new Map<...>()`; a evidência é lida em `:165` (`localEvidence.get(key)`) e a unidade sai de `:185` (`observation?.measurement.printedUnit ?? evidence?.unidade ?? result.unidades?.[key] ?? null`) |
| Leitura da tabela | `web/src/lib/lab/transform-laudo-data.ts:296-300` (`extractLocalEvidence`) | `Array.isArray(result.extracao_local?.items) ? result.extracao_local.items.find((item) => item.parametro === key) : undefined`; usada em `:341`; com evidência a linha ganha `unit: observation?.measurement.printedUnit ?? evidence.unidade` (`:345`) |
| Guarda do dado lido do banco | `web/src/lib/lab/transform-laudo-data.ts:139-143` (`isStoredResultadoIA`) | quando `extracao_local.items` não é lista, devolve `true` sem olhar mais nada (`:142`): aceita o objeto da entrada nova; a rota chama a guarda em `route.ts:149` |
| Lista de formatos | `web/tests/unit/support/laudo-items-nao-lista.ts:48-66` (`FORMATOS_NAO_LISTA`, **18** entradas) | as 6 de `items` (`'x'`, `7`, `true`, `null`, `{}`, ausente) `:49-54`; `items parecido com lista` `:55`; `find`, `map`, `filter` `:56-58`; as três de chaves de método `:59-61`; `items é um item solto` `:62`; 4 de `extracao_local` errado `:63-66` |
| Quem une chave de método e `length` | nenhuma entrada | conferido por script (`chk.mts`, importa a fixture): só `items parecido com lista` tem `length` e índice `0` (0 chaves de método); as três de chaves de método (27, 9 e 36 chaves) não têm `length` nem índice |
| Os 36 métodos | `Array.prototype` | `Object.getOwnPropertyNames(Array.prototype)`, só funções, fora `constructor` e o que `Object.prototype` já tem (`toString`, `toLocaleString`): **36**, os mesmos da entrada `items com todas as chaves de métodos de lista` (`:61`), na mesma ordem (conferido por script) |
| Quem usa a lista | `web/tests/unit/lab-evolucao-items-nao-lista.test.ts:34` (AC1/AC2, um teste por entrada), `:102` (AC6, um teste que itera), `:132` (AC8, idem), `:148` (AC4, um teste por entrada); `web/tests/unit/api-handlers-lab.test.ts:672` (exportação AC5, um teste que itera) | cada entrada vira **2 testes** (AC1/AC2 e AC4); AC6, AC8 e a exportação iteram dentro de um teste só. Os dois arquivos são os únicos de `web/tests` e `web/src` que citam a fixture (`grep`); nenhum teste lê a lista por índice ou tamanho (`grep` de `FORMATOS_NAO_LISTA[`, `.length`, `.at`, `.slice`: nada) |

O esperado dos testes é literal, não derivado do código: `SEM_EVIDENCIA` (`lab-evolucao-items-nao-lista.test.ts:28`), `SEM_EVIDENCIA_COM_UNIDADES` (`:29`, `unit: 'mg/dL'`), `LINHA_CSV_COM_UNIDADES` e `LINHA_CSV_SEM_UNIDADES` (`laudo-items-nao-lista.ts:76-77`).

### Estado de hoje, medido

**Base** (cabeça `d063b77`, cópia, `npm test` da raiz): **2461 testes, 0 falhas, "Piso de cobertura: OK."**; `lint` 0; `typecheck` 0; consumidores 0/103. (A linha B-131 mede 2455 com 17 entradas, em `47bceac`: divergência 1.)

**As três reescritas da linha B-131 passam hoje** (18 entradas; texto exato em "Mutantes"; `I` = `result.extracao_local?.items`):

| Id | Onde | Reescrita | Hoje: suíte, `lint`, `typecheck` | Com a entrada recomendada (19, 36 chaves) | Com a entrada do plano (19, 3 chaves) |
|---|---|---|---|---|---|
| E1T | tabela | `I?.find ? Array.prototype.find.call(I, ...) : undefined` | **viva**: suíte 0/2461, `lint` 0, `typecheck` 0 | suíte 2/2463, `lint` 0, `typecheck` 0 | suíte 2/2463 |
| E2T | tabela | `I && typeof I === 'object' && 'push' in I ? Array.prototype.find.call(I, ...) : undefined` | **viva**: suíte 0/2461, `lint` 0, `typecheck` 0 | suíte 2/2463, `lint` 0, `typecheck` 0 | suíte 2/2463 |
| EXE | exportação | `I?.map ? new Map(Array.prototype.map.call(I, ...)) : new Map()` | **viva**: suíte 0/2461, `lint` 0, `typecheck` 0 | suíte 1/2463, `lint` 0, `typecheck` 0 | suíte 1/2463 |

Os testes que caem são sempre os mesmos: na tabela, `AC1/AC2 [<rótulo da entrada nova>]` e `AC6` (falha porque a evidência faz aparecer a chave `unit` sem `unidades`, `lab-evolucao-items-nao-lista.test.ts:108`); na exportação, `GET /api/lab/export [LAB-FIX-012 AC5]` (`api-handlers-lab.test.ts:671`). O `AC4` da entrada nova não cai (a tabela renderiza e nada é logado).

**Com a entrada e o código intacto** (só na cópia): consumidores 0/105 (as duas variantes); suíte 0/2463, `lint` 0, `typecheck` 0 (variante recomendada, com os comentários propostos). **+2** testes, como a linha B-131 diz.

**O que a entrada do plano (3 chaves) deixa vivo, por execução** (consumidores, 105 testes): a mesma classe, com a guarda por outra chave de método. Varredura completa: para cada uma das 36 chaves `k`, a tabela `I?.k ? Array.prototype.find.call(I, ...) : undefined` e a exportação `I?.k ? new Map(Array.prototype.map.call(I, ...)) : new Map()`:

| Entrada | Tabela: chaves cuja guarda morre | Tabela: viva | Exportação: chaves que morrem | Exportação: viva |
|---|---|---|---|---|
| 3 chaves (plano) | 3 (`find`, `map`, `push`), 2 testes cada | **33** (0/105) | 3 (as mesmas), 1 teste cada | **33** (0/105) |
| 36 chaves (recomendada) | **36**, 2 testes cada | 0 | **36**, 1 teste cada | 0 |

Vizinhas escritas à mão (consumidores; `lint` e `typecheck` onde dito):

| Id | Reescrita | Hoje (18; 103) | 3 chaves (105) | 36 chaves (105) |
|---|---|---|---|---|
| NFILT | tabela, guarda `I?.filter`, empresta `filter` | viva | **viva** 0/105; com a variante A: suíte 0/2463, `lint` 0, `typecheck` 0 | morta 2/105 |
| NSOME | tabela, guarda `I?.some`, empresta `find` | viva | **viva** 0/105 | morta 2/105 |
| NEFILT | exportação, guarda `I?.filter`, empresta `map` | viva | **viva** 0/105 | morta 1/105 |
| NERED | exportação, guarda `I?.reduce`, empresta `map` | viva | **viva** 0/105; com a variante A: suíte 0/2463, `lint` 0, `typecheck` 0 | morta 1/105 |
| NEFE | exportação, guarda `I?.forEach`, empresta `forEach` e preenche o `Map` | viva | **viva** 0/105 | morta 1/105 |
| NINF | tabela, guarda `'find' in I`, empresta `find` | viva 0/103 | morta 2/105 | morta 2/105 |
| NEPUSH | exportação, guarda `I?.push`, empresta `map` | viva 0/103 | morta 1/105 | morta 1/105 |
| NLEN | tabela, guarda `'length' in I`, empresta `find` | **já morre**: 2/103 (a entrada `items parecido com lista`, que não tem chave de método) | 3/105 | 3/105 |

**Reescritas equivalentes, que nenhuma entrada deve derrubar** (dão o mesmo resultado do código para estas entradas, porque as chaves valem `'x'`, que não é chamável; consumidores, base / 3 chaves / 36 chaves):

| Id | Reescrita | Resultado |
|---|---|---|
| NTYP | tabela, guarda `typeof I?.find === 'function'`, empresta `find` | 0/103, 0/105, 0/105; com 36 chaves: suíte 0/2463, `lint` 0, `typecheck` 0 |
| NETYP | exportação, guarda `typeof I?.map === 'function'`, empresta `map` | 0/103 / 0/105 / 0/105 |
| XTC | exportação, `try { new Map(I?.map?.(...) ?? []) } catch { VAZIO }` | 0/103 / 0/105 / 0/105; com 36 chaves: suíte 0/2463, `lint` 0, `typecheck` 0 |
| HOW | tabela, `Object.hasOwn(Object(I), 'find') ? undefined : I?.find?.(...)` | 0/103 / 0/105 / 0/105; com 36 chaves: suíte 0/2463, `lint` 0, `typecheck` 0 |
| FCL | tabela, `I?.find?.call?.(I, ...)` | 0/103 / 0/105 / 0/105; com 36 chaves: suíte 0/2463, `lint` 0, `typecheck` 0 |
| EQ2 | tabela, `I instanceof Array ? I.find(...) : undefined` | 0/103 / 0/105 / 0/105 |
| XTT | tabela, `try { return I?.find?.(...) } catch { return undefined }` | **já morre**: 1/103 / 1/105 / 1/105 (o `AC7` exige que a lista com item malformado lance) |
| EQ3 | tabela, `typeof I?.[Symbol.iterator] === 'function' ? I.find(...) : undefined` | **já morre**: 4/103 / 4/105 / 4/105 (texto também tem `Symbol.iterator`: `items: 'x'` passa a guarda e `'x'.find` lança; não é equivalente) |

Destas, XTC, HOW e FCL são as exceções que a edição 1 declara no bloco da `REL-FIX-084`, e NTYP e NETYP as que a edição 3 declara no bloco novo (ver "Textos exatos"); EQ2 guarda por `instanceof`, que não é chamada de método lido de `items`, e fica fora das duas frases.

**Mutantes antigos e a família da B-129** (consumidores; mesmos testes caindo, mais os dois da entrada nova quando a reescrita lê da chave `'x'`):

| Id | Reescrita | Base (103) | 3 chaves (105) | 36 chaves (105) |
|---|---|---|---|---|
| QA3 | exportação, `I?.forEach?.(...)` (B-122) | 1 | 1 | 1 |
| E1r | exportação, `I?.reduce?.(...)` (B-122) | 1 | 1 | 1 |
| M1 | exportação, `I?.map?.(...)` (B-98) | 1 | 1 | 1 |
| QA5 | tabela, `I?.some ? I.find(...) : undefined` (B-122) | 6 | 6 | **8** |
| T4r | tabela, `I?.toReversed?.().find(...)` (B-122) | 6 | 6 | **8** |
| M3 | tabela, `I?.filter?.(...)[0]` (B-98) | 8 | 8 | **10** |
| Q2 | tabela, `I?.find?.(...)` (B-56) | 8 | **10** | **10** |
| Q4 | tabela, `Array.prototype.find.call(I ?? [], ...)` (B-56) | 2 | 3 | 3 |
| Q5, TAF | tabela, `Array.from(I ?? []).find(...)` | 2 | 3 | 3 |
| TSP | tabela, `[...(I ?? [])].find(...)` | 24 | 26 | 26 |
| TF, TN, TFM (B-129) | tabela, embrulhar `items` em lista | 2 | 2 | 2 |
| EF, EN, EFM (B-129) | exportação, embrulhar `items` em lista | 1 | 1 | 1 |
| D2t (B-129, AC11) | tabela, embrulho que descarta o item solto | viva 0/103 | viva 0/105 | viva 0/105 |
| L1, L2, L3 | formas legítimas atrás de `Array.isArray` | 0/103 | 0/105 | 0/105 |

A diferença para a base é sempre a entrada nova: a reescrita lê da chave `'x'` (que não é função) e lança, ou lê como lista e devolve o item. Nenhum mutante antigo passa a viver; nenhuma forma legítima cai.

## Valor

Fecha o `TEST-RF84-03` (cobertura) e a leitura da frase do topo (`INFO-RF84-03`): reescritas que **guardam pela presença de uma chave de método e emprestam o método de `Array.prototype`** deixam de passar em silêncio, para **qualquer** das 36 chaves (a linha do plano pede três). O ganho é impedir que um refator reintroduza, para dado antigo, uma linha de evidência local que o laudo sem evidência não teria. As frases que vão para o `main` são escritas para serem verdadeiras com as exceções conhecidas ditas no próprio comentário (subseção "Textos exatos"), não por lista de reescritas; é a lição das três rodadas da B-122 e do `TEST-RF87-01`.

## Comportamento esperado

Nenhuma mudança de comportamento do produto. `FORMATOS_NAO_LISTA` passa de 18 para 19 entradas; as 18 de hoje ficam como estão e na mesma ordem (nunca afrouxar teste existente). A entrada nova vai logo depois de `items é um item solto` (`:62`) e antes de `extracao_local: 'x'` (`:63`), de modo que as entradas de `items` seguem juntas. A suíte passa de base para base + 2: no `main` `c4a1944`, de 2541 para 2543; isolado em `d063b77`, de 2461 para 2463 (consumidores de 103 para 105).

## Desenho

**Alternativas** (A e B medidas nos consumidores, 105 testes, e nas três reescritas da linha em suíte, `lint` e `typecheck`):

| | Desenho | Prós | Contras |
|---|---|---|---|
| A | a do plano: `{ find: 'x', map: 'x', push: 'x', length: 1, 0: <item> }`, +2 testes | linha curta; mata as três da linha (2, 2 e 1) | deixa vivas **66** vizinhas da mesma classe (guarda por qualquer das outras 33 chaves, na tabela e na exportação; NFILT, NSOME, NEFILT, NERED e NEFE à mão): o mesmo buraco que a B-122 levou três iterações para fechar |
| **B** | **as 36 chaves (`'x'`) mais `length: 1` e `0: <item>`, +2 testes** | mata as três e as 72 da varredura; fecha a classe "guarda por presença de chave de método + empréstimo" **por construção**, como a entrada de 36 da `REL-FIX-084` fecha "chama o método lido de `items`"; mesmo +2 | linha de 688 caracteres (a de 36 chaves que já existe tem 563); um terceiro lugar onde método novo de `Array.prototype` entra à mão (o comentário da lista passa a dizer); `QA5`, `T4r` e `M3` sobem 2 falhas cada (efeito esperado) |
| C | acrescentar as chaves à entrada `items parecido com lista`, sem entrada nova | +0 testes, sem repetir o item | **edita entrada existente** (a `REL-FIX-043` e a `REL-FIX-087` mantiveram as anteriores intactas) e tira o controle que `items parecido com lista` faz sozinho (Q4, Q5 e TAF morrem por ela, sem chave de método): raciocínio, não medido |
| D | duas entradas, uma com as 27 chaves que não alteram a lista e outra com as 9 que alteram, ambas com `length` e índice | a cobertura por família | +4 testes; nenhuma reescrita medida precisa; B já cobre tudo: não medido |

**Recomendação do `@sm`: B.** Em `web/tests/unit/support/laudo-items-nao-lista.ts`, depois da linha `:62`, uma linha nova (recuo de 2 espaços; `lint` 0 e `typecheck` 0 medidos com ela, na cópia, com o `µ` U+00B5 e o `é` U+00E9):

```ts
  ['items parecido com lista e com todas as chaves de métodos de lista', { reviewed: true, items: { find: 'x', map: 'x', filter: 'x', forEach: 'x', some: 'x', every: 'x', reduce: 'x', reduceRight: 'x', flatMap: 'x', flat: 'x', slice: 'x', at: 'x', entries: 'x', values: 'x', keys: 'x', findIndex: 'x', findLast: 'x', findLastIndex: 'x', includes: 'x', indexOf: 'x', join: 'x', concat: 'x', lastIndexOf: 'x', toReversed: 'x', toSorted: 'x', toSpliced: 'x', with: 'x', copyWithin: 'x', fill: 'x', pop: 'x', push: 'x', reverse: 'x', shift: 'x', sort: 'x', splice: 'x', unshift: 'x', length: 1, 0: { parametro: 'creatinina', valor: 2.1, unidade: 'µmol/L', ref_min: null, ref_max: null } } }],
```

Motivo de cada campo:

- **rótulo `items parecido com lista e com todas as chaves de métodos de lista`**: único na lista, sem aspa simples interna (vira nome de teste: `AC1/AC2 [...]`, `AC4 [...]`); junta os dois vocabulários das vizinhas (`items parecido com lista`, `items com todas as chaves de métodos de lista`).
- **`reviewed: true`**: como as outras entradas de `items`; `extracao_local` precisa ter a forma de um resultado revisado para a leitura chegar até `items`.
- **36 chaves com valor `'x'`**: as mesmas da entrada de `:61`, na mesma ordem (conferido por script); `'x'` é verdadeiro e não chamável: guarda por presença passa, guarda por chamabilidade não.
- **`length: 1` e `0: <item>`**: o item é cópia letra a letra do de `items parecido com lista` (`:55`): `{ parametro: 'creatinina', valor: 2.1, unidade: 'µmol/L', ref_min: null, ref_max: null }`, com `µ` U+00B5. Nenhum valor novo. A leitura procura `item.parametro === key` (`transform-laudo-data.ts:298`, exportação `route.ts:159`), então o item só vira evidência para a creatinina, e `unidade: 'µmol/L'` difere de `mg/dL` e de vazio, de modo que a linha errada difere da certa na tabela (`unit` aparece, `:345`) e na exportação (`:185`), com e sem `unidades`.

**Dados sintéticos de teste.** Nada aqui é dado clínico real nem tem pretensão clínica: `creatinina 2.1 µmol/L` é valor de fixture, copiado de entrada que já existe; este texto não avalia o mérito clínico do valor nem da unidade.

**Decisão do `@po` (D1): B.** A variante A (três chaves) foi descartada: deixa vivas 66 reescritas da mesma classe (varredura do `@sm`, refeita pelo `@po` para B em "Medição do `@po`").

## Critérios de Aceitação

- **AC1.** `FORMATOS_NAO_LISTA` passa a ter **19** entradas: as 18 de hoje, sem alteração e na mesma ordem, e, logo depois de `items é um item solto` (antes de `extracao_local: 'x'`), exatamente esta linha, caractere a caractere (recuo de 2 espaços, `µ` = U+00B5, `é` = U+00E9):

  ```ts
    ['items parecido com lista e com todas as chaves de métodos de lista', { reviewed: true, items: { find: 'x', map: 'x', filter: 'x', forEach: 'x', some: 'x', every: 'x', reduce: 'x', reduceRight: 'x', flatMap: 'x', flat: 'x', slice: 'x', at: 'x', entries: 'x', values: 'x', keys: 'x', findIndex: 'x', findLast: 'x', findLastIndex: 'x', includes: 'x', indexOf: 'x', join: 'x', concat: 'x', lastIndexOf: 'x', toReversed: 'x', toSorted: 'x', toSpliced: 'x', with: 'x', copyWithin: 'x', fill: 'x', pop: 'x', push: 'x', reverse: 'x', shift: 'x', sort: 'x', splice: 'x', unshift: 'x', length: 1, 0: { parametro: 'creatinina', valor: 2.1, unidade: 'µmol/L', ref_min: null, ref_max: null } } }],
  ```
- **AC2.** Com o código de `main` intacto, a suíte inteira passa com a contagem de base **+2** (AC1/AC2 e AC4 da entrada nova; no `main` `c4a1944`, com a B-129 mesclada, **2541 para 2543**, medido pelo `@po`; isolado em `d063b77`, 2461 para 2463; consumidores 103 para 105) e "Piso de cobertura: OK.". O +2 vem de a fixture ser percorrida por **dois testes por entrada** (AC1/AC2 `lab-evolucao-items-nao-lista.test.ts:34` e AC4 `:148`); AC6 (`:102`), AC8 (`:132`) e a exportação (`api-handlers-lab.test.ts:672`) iteram a lista dentro de um teste só e não somam. A base é medida pelo `@dev` no `main` em que rebasear, antes de mexer na fixture; se o `main` mudar a contagem, vale **base + 2**.
- **AC3.** As **três** reescritas da linha B-131, E1T, E2T e EXE (texto exato em "Mutantes"), passam hoje, sem a entrada, na **suíte inteira** (0 falhas), com `lint` 0 e `typecheck` 0, e **caem** com a fixture nova (entrada e comentários): as de tabela (E1T, E2T) em 2 testes (`AC1/AC2 [items parecido com lista e com todas as chaves de métodos de lista]` e `AC6`), a de exportação (EXE) em 1 (`GET /api/lab/export [LAB-FIX-012 AC5]`). O `@dev` repete a medição no fonte real, antes e depois, e registra falhas/total, `lint`, `typecheck` e o nome do teste que caiu. **Mais quatro vizinhas** da mesma classe (D6): NFILT, NSOME (tabela, 2 testes) e NEFILT, NERED (exportação, 1 teste) passam hoje (0 falhas na suíte, `lint` 0, `typecheck` 0) e caem com a fixture nova; são as que a entrada de 3 chaves deixaria vivas. NINF, NEPUSH, NEFE e a varredura das 36 chaves ficam como controles: o `@dev` pode rodá-los; não são exigência.
- **AC4.** Os mutantes antigos seguem morrendo **nos mesmos testes de antes**, mais os dois da entrada nova quando a reescrita lê da chave `'x'` (consumidores, base 103 e com a entrada 105: QA3 1 e 1, E1r 1 e 1, M1 1 e 1, QA5 6 e 8, T4r 6 e 8, M3 8 e 10, Q2 8 e 10, Q4 2 e 3, TAF 2 e 3, TSP 24 e 26; M1 e M3 com o texto do quadro da `REL-FIX-071`); a família da B-129 segue morrendo com os mesmos números (TF, TN, TFM 2; EF, EN, EFM 1); as formas legítimas L1, L2 e L3 seguem verdes (suíte, `lint`, `typecheck`).
- **AC5.** O esperado dos testes não muda nem é derivado do código: continuam literais (`SEM_EVIDENCIA`, `SEM_EVIDENCIA_COM_UNIDADES`, `LINHA_CSV_*`). Nenhum teste é removido, pulado (`skip`, `todo`, `only`) nem afrouxado; os dois consumidores não mudam (`git diff` de `lab-evolucao-items-nao-lista.test.ts` e `api-handlers-lab.test.ts` vazio).
- **AC6.** `git diff --numstat` da fixture contra a cabeça `d063b77` (ou contra o `main` com a B-129 mesclada): **+32 −10** (a entrada, o bloco novo da edição 3 e os trechos das edições 1, 2 e 4, nenhum outro; medido pelo `@po` com o protótipo `po-b131/fixture-P.ts`). Nenhuma das 18 entradas existentes é alterada. Na variante sem a edição 2 (AC7), o esperado é **+25 −4**. `git diff --numstat` do repositório inteiro na entrega do `@dev`: a fixture com esses números e a story; nenhuma outra linha.
- **AC7 (comentários).** Os quatro textos da subseção "Textos exatos e regra de parada do gate" (a fixar pelo `@po`) entram no arquivo, caractere a caractere, nos lugares ditos lá; nenhuma outra linha de comentário muda. Se, ao rebasear, a B-129 já estiver no `main` com outro texto no bloco da `REL-FIX-087` (por exemplo, o `@po` já aplicou o `TEST-RF87-01`), a edição 2 sai e o `numstat` do AC6 é o da variante sem ela.
- **AC8.** Fronteira: a fixture não ganha outra entrada além da do AC1; nenhum arquivo fora da File List muda; nada em `web/src`, `.github/`, `supabase/` nem nos dois consumidores.
- **AC9.** Dados sintéticos, sem PII, sem UUID real, sem texto de laudo real, sem caminho de storage; **nenhum caractere invisível literal** nos arquivos tocados (varredura por categorias Unicode Cc fora o `\n`, Cf, Zl, Zp, Co e Zs fora o espaço U+0020, e o CR: 0); fora do ASCII só letras acentuadas do português, `µ` (U+00B5, só na linha da entrada, como já em `:55` e `:62`) e `…` (U+2026, que o arquivo já usa nos comentários).
- **AC10.** `npm run lint`, `npm run typecheck` e `npm test` verdes da raiz do worktree, com "Piso de cobertura: OK."; `npm run check:migrations` segue verde (nada de `supabase/` muda).
- **AC11 (limites declarados).** As reescritas equivalentes NTYP, NETYP, NTYP2, NETYP2, XTC, HOW, FCL, FAPL, FBND, NEAPL e EQ2, o embrulho que descarta o item solto (D2t, AC11 da `REL-FIX-087`) e as formas legítimas **seguem vivas** (suíte 0 falhas, `lint` 0, `typecheck` 0) com a fixture nova, e assim devem ficar: são as exceções que os comentários declaram. O `@dev` registra a medição de NTYP, NTYP2, XTC, HOW, FCL, FAPL e D2t; não é falha.

## Textos exatos e regra de parada do gate

**Fixado pelo `@po` em 2026-12-14** (D1 = B, D4 e D5 incluídas). O `@dev` escreve estes textos **caractere a caractere**; não reescreve, não reembrulha, não acrescenta frase. Se achar que um texto ficou falso no fonte real, para e devolve ao `@po` em vez de trocar por conta própria. Os blocos saem do arquivo-protótipo do `@po` (`/tmp/claude-0/s/033409223554/scratchpad/po-b131/fixture-P.ts`, que é o `sm-b131/fixture-Bf.ts` com as duas mudanças marcadas abaixo), medido em "Medição do `@po`".

### (a) Textos exatos que vão para o `main`

**Edição 1: bloco da `REL-FIX-084` (linhas 11 a 14 de hoje).** Troca "em `items`" por "lido de `items`" (a troca fixada pelo `@po` em 2026-12-13; o trecho "chamam um desses métodos em `items`" atravessa duas linhas, 11 e 12, então a busca literal da frase em uma linha só não casa) e acrescenta as exceções conhecidas.

De (4 linhas):

```ts
// juntos. Reescritas que, no lugar de `Array.isArray`, chamam um desses métodos em
// `items` (`items.find(…)`, `items?.forEach?.(…)`, `items?.sort?.()`), com ou sem
// guarda pela presença de um ou mais deles (`items?.push ?`, `'find' in items`),
// lançam para essas entradas e não passam em silêncio.
```

Para (8 linhas):

```ts
// juntos. Reescritas que, no lugar de `Array.isArray`, chamam um desses métodos lido de
// `items` (`items.find(…)`, `items?.forEach?.(…)`, `items?.sort?.()`), com ou sem
// guarda pela presença de um ou mais deles (`items?.push ?`, `'find' in items`),
// lançam para essas entradas e não passam em silêncio. Ficam de fora as que dão o mesmo
// resultado do código para essas entradas, como `try/catch` em volta da chamada na
// exportação, `items?.find?.call?.(…)` (e o mesmo com `apply` ou `bind`), guarda que
// exige método chamável (`typeof items?.find === 'function'`) e guarda pela ausência da
// chave na tabela (`Object.hasOwn(Object(items), 'find') ? undefined : items?.find?.(…)`).
```

Mudança do `@po` sobre a proposta do `@sm`: a lista de exceções passa a ser **de classe** ("as que dão o mesmo resultado do código para essas entradas") com exemplos, e não uma enumeração fechada; entram como exemplo `apply`/`bind` (FAPL, FBND) e a guarda por método chamável lendo de `items` (NTYP2, NETYP2), vivas com a fixture nova (ver "Medição do `@po`"). Sem isso, a frase "com ou sem guarda pela presença ... lançam" teria exceções não declaradas da mesma família do FCL.

**Edição 2: bloco da `REL-FIX-087` (linhas 16 a 21 de hoje), correção de redação do `TEST-RF87-01`** (a sugestão do gate foi `em vez de tratar como sem evidência o que não passa em Array.isArray, embrulham`; o terceiro exemplo, `Array.isArray(items) ? items : items ? [items] : []`, mantém `Array.isArray`, então "no lugar de `Array.isArray`" era largo demais). Os exemplos não mudam.

De (6 linhas):

```ts
// da lista (objeto com `parametro`, sem lista em volta). Reescritas que, no lugar de
// `Array.isArray`, embrulham `items` numa lista sem descartar o item solto e procuram o
// parâmetro nela (`[items ?? []].flat()`, `[items].flatMap((x) => x ?? [])`,
// `Array.isArray(items) ? items : items ? [items] : []`) devolvem esse item como evidência
// local e não passam em silêncio. Esta entrada não pega embrulho que descarta o item
// solto: o resultado é o mesmo de tratar `items` como "sem evidência".
```

Para (7 linhas):

```ts
// da lista (objeto com `parametro`, sem lista em volta). Reescritas que, em vez de tratar
// como "sem evidência" o que não passa em `Array.isArray`, embrulham `items` numa lista
// sem descartar o item solto e procuram o parâmetro nela (`[items ?? []].flat()`,
// `[items].flatMap((x) => x ?? [])`, `Array.isArray(items) ? items : items ? [items] : []`)
// devolvem esse item como evidência local e não passam em silêncio. Esta entrada não pega
// embrulho que descarta o item solto: o resultado é o mesmo de tratar `items` como
// "sem evidência".
```

**Edição 3: bloco novo da `REL-FIX-091`** (10 linhas, logo depois do bloco da `REL-FIX-087` e antes de `// Dados sintéticos: ...`):

```ts
// Story REL-FIX-091 (B-131): acrescenta `items parecido com lista e com todas as chaves de
// métodos de lista`: as 36 chaves de `Array.prototype` (todas `'x'`) mais `length: 1` e o
// índice `0` com a creatinina de `items parecido com lista`. Reescritas que guardam pela
// presença de uma chave de método (`items?.find ?`, `'push' in items`, `items?.filter ?`) e
// emprestam o método de `Array.prototype` em vez de lê-lo de `items`
// (`Array.prototype.find.call(items, …)`, `Array.prototype.map.call(items, …)`) leem esse
// item como lista (evidência local na tabela, unidade `µmol/L` na linha do CSV da
// exportação) e não passam em silêncio. Esta entrada não pega guarda que exige método
// chamável (`typeof items?.find === 'function'`): as chaves valem `'x'`, a guarda é falsa
// e o resultado é o de tratar `items` como "sem evidência".
```

Mudança do `@po`: "linha do CSV na exportação" passa a "unidade `µmol/L` na linha do CSV da exportação" (o que muda de fato: `route.ts:185` põe `evidence?.unidade` antes de `result.unidades?.[key]`, então a linha sai com `µmol/L` com e sem `unidades`); só reembrulho das três últimas linhas; continua com 10 linhas.

**Edição 4: comentário da lista (`/** Lista F ... */`).** (a) as linhas 38 e 39 de hoje passam a dizer onde método novo entra à mão; (b) uma frase nova, entre `... a use como evidência local.` (linha 44 de hoje) e `A guarda isStoredResultadoIA aceita todos ...`.

De (a) (2 linhas):

```ts
 * e na entrada `items com todas as chaves de métodos de lista`, que repete as 36 num
 * objeto só (reescrita que exige chaves das duas famílias ao mesmo tempo).
```

Para (a) (4 linhas):

```ts
 * e nas entradas `items com todas as chaves de métodos de lista`, que repete as 36 num
 * objeto só (reescrita que exige chaves das duas famílias ao mesmo tempo), e `items
 * parecido com lista e com todas as chaves de métodos de lista`, que repete as 36 junto
 * com `length` e o índice `0`.
```

Frase nova (b) (4 linhas):

```ts
 * A entrada `items parecido com lista e com todas as chaves de métodos de lista` repete
 * essa creatinina no índice `0` de um objeto com `length: 1` e as 36 chaves, para que uma
 * leitura que guarde pela presença de uma chave de método e empreste o método de
 * `Array.prototype` leia esse item como lista.
```

Recuo: os blocos de `//` sem recuo; as linhas do JSDoc com um espaço antes do `*`, como as vizinhas.

**O que sustenta cada afirmação** (medido nesta árvore; "cons" = consumidores, "suíte" = `npm test`):

| Afirmação | Sustentação |
|---|---|
| Edição 1: "chamam um desses métodos lido de `items` ... lançam para essas entradas e não passam em silêncio" | os mutantes da B-98 e da B-122 seguem morrendo com a fixture nova (QA3 1, E1r 1, M1 1, QA5 8, T4r 8, M3 10, cons); a leitura "lido de `items`" é a fixada pelo `@po` (story `REL-FIX-084`, "A leitura da frase") |
| Edição 1: "Ficam de fora as que dão o mesmo resultado do código para essas entradas, como ..." | exceção **de classe**, com exemplos; cada exemplo medido pelo `@po` vivo com a fixture nova, suíte 0/2463, `lint` 0, `typecheck` 0: XTC (`try/catch` na exportação), FCL (`call?.`), FAPL (`apply?.`, tabela), NEAPL (`apply?.`, exportação), FBND (`bind?.`), NTYP2 e NETYP2 (guarda `typeof ... === 'function'` lendo o método de `items`), HOW (`Object.hasOwn`). A frase diz "para essas entradas", não "para qualquer dado" (a equivalência geral é argumento do gate da `REL-FIX-084`, não refeito) |
| Edição 1: "`try/catch` ... na exportação" (e só nela) | o `try/catch` na tabela (XTT) **morre** (o `AC7` exige que a lista com item malformado lance); por isso a frase o limita à exportação |
| Edição 2: "em vez de tratar como "sem evidência" o que não passa em `Array.isArray`" | verdadeira para os três exemplos: o código de hoje trata como "sem evidência" o que não passa em `Array.isArray` (`transform-laudo-data.ts:297`, `route.ts:158`); `[items ?? []].flat()` e `[items].flatMap(...)` não usam `Array.isArray`, e `Array.isArray(items) ? items : items ? [items] : []` o mantém e embrulha só o ramo de fora. Os três morrem com a fixture (TF/EF, TFM/EFM, TN/EN: 2 e 1) |
| Edição 3: "guardam pela presença de uma chave de método (`items?.find ?`, `'push' in items`, `items?.filter ?`) e emprestam o método de `Array.prototype` ... leem esse item como lista ... e não passam em silêncio" | E1T e E2T 2 falhas, EXE 1 (suíte); varredura das 36 chaves: tabela 36 de 36 com 2 falhas, exportação 36 de 36 com 1 (cons); `items?.filter ?` é a NFILT (2) e NEFILT (1). Por construção: a entrada tem todas as chaves, então toda guarda por presença passa e o empréstimo lê `length: 1` e o índice `0` |
| Edição 3: "evidência local na tabela, unidade `µmol/L` na linha do CSV da exportação" | `route.ts:185` (`evidence?.unidade` antes de `result.unidades?.[key]`); `AC6` falha na linha `assert.equal(semUnidades.unit, undefined, ...)` (`:108`, a chave `unit` aparece); a exportação falha em `GET /api/lab/export [LAB-FIX-012 AC5]` (a unidade `µmol/L` muda a linha) |
| Edição 3: "Esta entrada não pega guarda que exige método chamável (`typeof items?.find === 'function'`): ... o resultado é o de tratar `items` como "sem evidência"" | NTYP e NETYP vivas (suíte 0/2463, `lint` 0, `typecheck` 0, medição do `@po`); as chaves valem `'x'`, `typeof 'x'` é `'string'`, a guarda é falsa, o resultado é `undefined`, o do código |
| Edição 4(a): "repete as 36 junto com `length` e o índice `0`" | script: as 36 chaves da entrada nova são as de `:61`, na mesma ordem; `length` e `0` presentes |
| Edição 4(b): "repete essa creatinina no índice `0` de um objeto com `length: 1` e as 36 chaves" | o objeto do item aparece 3 vezes no arquivo (`:55`, `:62` e a nova), mesmo texto, `µ` U+00B5 nas três (script) |

**Exceções conhecidas das afirmações gerais** (o que cada comentário declara ou deixa de fora): edição 1, a classe "dão o mesmo resultado do código para essas entradas" (exemplos medidos: XTC, FCL, FAPL, NEAPL, FBND, NTYP2, NETYP2, HOW), declarada; edição 2, o embrulho que descarta o item solto (D2t), que o bloco da `REL-FIX-087` já declara na última frase e continua valendo; edição 3, a guarda por método chamável (NTYP, NETYP), declarada. Fora das três afirmações, sem exceção conhecida nesta árvore: guarda por presença de qualquer chave de método com empréstimo (varredura 36 de 36, tabela e exportação).

**Variantes de `numstat`** (medidas pelo `@po` com `git diff --no-index --numstat` entre a fixture de `d063b77` e os protótipos `po-b131/fixture-P.ts` e `po-b131/fixture-Pn2.ts`):

| Variante | Quando vale | `numstat` da fixture |
|---|---|---|
| Fixada (B, edições 1 a 4) | a B-129 entra no `main` com o bloco da `REL-FIX-087` igual ao de `d063b77` | **+32 −10** |
| Sem a edição 2 | a B-129 entra no `main` com outro texto naquele bloco (AC7) | **+25 −4** |

As variantes do `@sm` para A (três chaves) e para a edição 1 só com a troca "lido de" foram descartadas pelas decisões D1 e D5 e saíram desta seção (texto delas no commit `4ceb767`).

### (b) Regra de parada do gate (instrução ao `@qa` e ao orquestrador)

**Pede nova iteração do `@dev`** (achado que volta para a story):
1. frase que vai para o `main` (os quatro textos acima; o `@dev` não escreve outra) e fica falsa, demonstrada por execução, **incluindo uma exceção que o comentário não declara** (reescrita que passa suíte, `lint` e `typecheck` e que a frase diz que lança ou que morre);
2. regressão contra o `main`: teste que passava e falha, contagem diferente de base + 2, piso de cobertura não OK, `lint` ou `typecheck` vermelhos, `check:migrations` vermelho;
3. teste removido, pulado (`skip`, `todo`, `only`) ou afrouxado, ou entrada existente da fixture alterada, ou linha de comentário alterada fora das quatro edições, ou texto das edições diferente do fixado aqui em qualquer caractere (`numstat` diferente do AC6);
4. reescrita da classe que a story diz matar (guarda pela presença de uma das 36 chaves de método mais empréstimo de `Array.prototype`, na tabela ou na exportação) que passe na suíte inteira, `lint` e `typecheck` com a fixture nova.

**Não pede iteração** (vai para linha nova do plano, se o `@qa` achar que vale):
1. cobertura que falta sem frase falsa: reescritas que não guardam por chave de método nem embrulham (`Object.values`, `Object.entries`, `items?.[0]`, `for ... of`), guarda por método chamável e as equivalentes já declaradas (NTYP, NETYP, NTYP2, NETYP2, XTC, HOW, FCL, FAPL, FBND, NEAPL, EQ2, e qualquer outra que dê o mesmo resultado do código para as entradas da fixture), o embrulho que descarta o item solto (D2t);
2. mutante vivo fora da classe, em qualquer ponto de leitura de `extracao_local` fora de `route.ts:158-160` e `transform-laudo-data.ts:296-300` (por exemplo `LaudoUploader.tsx:70-71`);
3. limites já declarados nesta story ("Não conferido", "Fora de escopo", controles não exigidos).

**Máximo de iterações:** 2. Se depois da segunda iteração o gate ainda trouxer um achado da primeira lista, o `@po` não abre a terceira: escala ao orquestrador com o achado e as opções (estreitar a frase ou aceitar como pendência).

## Mutantes que `@dev` e `@qa` devem matar

Aplicar por troca de texto numa cópia do **repositório inteiro** (`git archive HEAD` + link de `web/node_modules`); a troca deve casar **exatamente uma vez**. "Para" substitui o trecho "De" por inteiro. Abreviações: `I` = `result.extracao_local?.items`; `T` = `NonNullable<ResultadoIA['extracao_local']>['items'][number]`; `L` = `NonNullable<ResultadoIA['extracao_local']>['items']`; `VAZIO` = `new Map<HemogramaKey, T>()`; `F` = `.find((item) => item.parametro === key)`; `M` = `.map((item) => [item.parametro, item])`; `BF` = `(Array.prototype.find.call(I, (item: T) => item.parametro === key) as T | undefined)`; `BM` = `new Map(Array.prototype.map.call(I, (item: T) => [item.parametro, item]) as [HemogramaKey, T][])`. Todas são trocadas pelo texto completo antes de aplicar.

Trecho "De" da exportação (`route.ts:158-160`, 3 linhas):

```
Array.isArray(result.extracao_local?.items)
      ? new Map(result.extracao_local.items.map((item) => [item.parametro, item]))
      : new Map<HemogramaKey, NonNullable<ResultadoIA['extracao_local']>['items'][number]>()
```

Trecho "De" da tabela (`transform-laudo-data.ts:297-299`, o corpo de `extractLocalEvidence`):

```
return Array.isArray(result.extracao_local?.items)
    ? result.extracao_local.items.find((item) => item.parametro === key)
    : undefined
```

**Exigência (AC3): E1T, E2T e EXE (da linha B-131) mais NFILT, NSOME, NEFILT e NERED (vizinhas, D6).**

| Id | Arquivo | Para (no lugar do "De" do arquivo) | Hoje (18) | Com a entrada recomendada (19) |
|---|---|---|---|---|
| E1T | `transform-laudo-data.ts` | `return I?.find ? BF : undefined` | suíte 0/2461, `lint` 0, `typecheck` 0 | 2/2463: `AC1/AC2 [items parecido com lista e com todas as chaves de métodos de lista]`, `AC6` |
| E2T | `transform-laudo-data.ts` | `return I && typeof I === 'object' && 'push' in I ? BF : undefined` | 0/2461, 0, 0 | 2/2463 (os mesmos) |
| NFILT | `transform-laudo-data.ts` | `return I?.filter ? (Array.prototype.filter.call(I, (item: T) => item.parametro === key)[0] as T | undefined) : undefined` | consumidores 0/103 | 2/105 |
| NSOME | `transform-laudo-data.ts` | `return I?.some ? BF : undefined` | consumidores 0/103 | 2/105 |
| EXE | `route.ts` | `I?.map ? BM : VAZIO` | 0/2461, 0, 0 | 1/2463: `GET /api/lab/export [LAB-FIX-012 AC5]` |
| NEFILT | `route.ts` | `I?.filter ? BM : VAZIO` | consumidores 0/103 | 1/105 |
| NERED | `route.ts` | `I?.reduce ? BM : VAZIO` | consumidores 0/103 | 1/105 |

Profundidade das medições do `@sm` nestas quatro: NFILT e NERED na suíte inteira, com `lint` e `typecheck`, com a fixture da variante A (que tem as 19 entradas e, por ser um conjunto maior que o de hoje, se passa nela passa também com as 18 de hoje), e as quatro nos consumidores (hoje 0/103; com a entrada de 36 chaves 2, 2, 1 e 1). A medição de todas na suíte inteira, com `lint` e `typecheck`, antes e depois, é do `@dev` (AC3).

**Controles (não são exigência):** NEPUSH (`I?.push ? BM : VAZIO`), NINF (`I && typeof I === 'object' && 'find' in I ? BF : undefined`), NEFE (`((): Map<HemogramaKey, T> => { const m = VAZIO; if (I?.forEach) Array.prototype.forEach.call(I, (item: T) => m.set(item.parametro, item)); return m })()`) e a varredura `SWT_k` / `SWE_k` (`return I?.k ? BF : undefined` e `I?.k ? BM : VAZIO`, para cada uma das 36 chaves `k`), do `harness.py`.

**Reescritas equivalentes (devem seguir vivas, AC11):** FAPL `return I?.find?.apply?.(I, [(item: T) => item.parametro === key]) as T | undefined`; FBND `return I?.find?.bind?.(I)?.((item: T) => item.parametro === key) as T | undefined`; NTYP2 `return typeof I?.find === 'function' ? I.find((item) => item.parametro === key) : undefined`; NETYP2 (exportação) `typeof I?.map === 'function' ? new Map(I.map((item) => [item.parametro, item])) : VAZIO`; NEAPL (exportação) `new Map<HemogramaKey, T>((I?.map?.apply?.(I, [(item: T) => [item.parametro, item]]) ?? []) as [HemogramaKey, T][])`; NTYP `return typeof I?.find === 'function' ? BF : undefined`; NETYP `typeof I?.map === 'function' ? BM : VAZIO`; XTC `((): Map<HemogramaKey, T> => { try { return new Map<HemogramaKey, T>(I?.map?.((item) => [item.parametro, item]) ?? []) } catch { return VAZIO } })()`; HOW `return Object.hasOwn(Object(I), 'find') ? undefined : I?.find?.((item) => item.parametro === key)`; FCL `return I?.find?.call?.(I, (item: T) => item.parametro === key) as T | undefined`; EQ2 `return I instanceof Array ? I.find((item) => item.parametro === key) : undefined`; **Controles que já morrem hoje:** XTT `try { return I?.find?.((item) => item.parametro === key) } catch { return undefined }` e EQ3 `return typeof I?.[Symbol.iterator] === 'function' ? I.find((item) => item.parametro === key) : undefined`.

**Mutantes antigos que seguem morrendo (AC4; consumidores, texto do `@sm`):**

| Id | Arquivo | Para | Base (103) | Com a entrada (105) |
|---|---|---|---|---|
| QA3 | `route.ts` | `((): Map<HemogramaKey, T> => { const m = VAZIO; I?.forEach?.((item) => m.set(item.parametro, item)); return m })()` | 1 | 1 |
| E1r | `route.ts` | `I?.reduce?.((m, item) => m.set(item.parametro, item), VAZIO) ?? VAZIO` | 1 | 1 |
| M1 | `route.ts` | `new Map<HemogramaKey, T>(I?.map?.((item) => [item.parametro, item]) ?? [])` | 1 | 1 |
| QA5 | `transform-laudo-data.ts` | `return I?.some ? I.find((item) => item.parametro === key) : undefined` | 6 | 8 |
| T4r | `transform-laudo-data.ts` | `return I?.toReversed?.()F` | 6 | 8 |
| M3 | `transform-laudo-data.ts` | `return I?.filter?.((item) => item.parametro === key)[0]` | 8 | 10 |
| Q2 | `transform-laudo-data.ts` | `return I?.find?.((item) => item.parametro === key)` | 8 | 10 |
| Q4 | `transform-laudo-data.ts` | `return Array.prototype.find.call(I ?? [], (item: { parametro: string }) => item.parametro === key) as T \| undefined` | 2 | 3 |
| TAF | `transform-laudo-data.ts` | `return Array.from(I ?? [])F` | 2 | 3 |
| TSP | `transform-laudo-data.ts` | `return [...(I ?? [])]F` | 24 | 26 |
| TF | `transform-laudo-data.ts` | `return [I ?? []].flat()F` | 2 | 2 |
| EF | `route.ts` | `new Map([I ?? []].flat()M)` | 1 | 1 |
| TFM | `transform-laudo-data.ts` | `return [I].flatMap((x) => x ?? [])F` | 2 | 2 |
| EFM | `route.ts` | `new Map([I].flatMap((x) => x ?? [])M)` | 1 | 1 |
| D2t | `transform-laudo-data.ts` | `return [I ?? []].flat().filter((x) => (x as unknown) !== I)F` | viva 0/103 | viva 0/105 |

TN (tabela, 2 e 2) e EN (exportação, 1 e 1), da `REL-FIX-087`, com o texto do `harness.py`: TN `const lista = Array.isArray(I) ? I : I ? [I] : []` e, na linha seguinte, `return lista F` (no lugar do "De" da tabela); EN `new Map((Array.isArray(I) ? I : I ? [I] : []) M)` (no lugar do "De" da exportação).

**Formas legítimas (devem seguir verdes; suíte, `lint`, `typecheck`):** L1 (`route.ts`, `Array.isArray(I) && I.length >= 0 ? new Map(I.map(...)) : ...`: o "De" é o da exportação até antes de `: new Map<`, que casa uma vez), L2 (`return Array.isArray(I) ? I.filter((item) => item.parametro === key)[0] : undefined`) e L3 (`route.ts`, `Array.isArray(I) ? new Map(Array.from(I, (item) => [item.parametro, item]))`): consumidores 0/103 e 0/105; L1 na suíte com `lint` e `typecheck`: suíte 0/2463, `lint` 0, `typecheck` 0.

## Tarefas

- [x] Ler `.claude/CLAUDE.md`, `web/AGENTS.md`, esta story, a linha B-131 do plano, a story e o gate da `REL-FIX-084` (TEST-RF84-03, INFO-RF84-03), a story e o gate da `REL-FIX-087` (TEST-RF87-01, "Textos exatos") e os dois consumidores da fixture.
- [x] Rebasear em `main` com a B-129 mesclada; cópia `git archive HEAD` do repositório inteiro fora da árvore (`web/node_modules` por link); medir a base (2541 no `main` `c4a1944`; 2461 em `d063b77`), `lint` e `typecheck`; conferir que os trechos "De" de `route.ts:158-160` e `transform-laudo-data.ts:297-299` seguem casando uma vez, que as linhas `:61` e `:62` da fixture seguem iguais e que o bloco da `REL-FIX-087` ainda tem o texto da edição 2 (AC7).
- [x] **Vermelho antes (AC3):** aplicar E1T, E2T, EXE, NFILT, NSOME, NEFILT e NERED ao fonte real (cópia), um por vez, com a fixture de hoje, e ver a suíte verde, `lint` 0 e `typecheck` 0 (as vivas); guardar falhas/total.
- [x] Acrescentar a linha do AC1 e as quatro edições de comentário do AC7; ver a suíte verde sem mutante (base + 2, AC2) e `git diff --numstat` da fixture conforme o AC6.
- [x] **Vermelho depois (AC3):** reaplicar as sete com a fixture nova; ver cair nos testes da tabela acima; registrar falhas/total e o nome do teste.
- [x] Mutantes antigos, B-129, equivalentes e formas legítimas (AC4, AC11): refazer e registrar os números ao lado dos desta story (consumidores ou suíte, dito).
- [x] Conferir AC5 a AC9 (`git diff` só nas passagens previstas; consumidores e `web/src` sem diff; varredura de invisíveis por Python; dados sintéticos).
- [x] Rodar da raiz `npm run lint`, `npm run typecheck`, `npm test` (procurar "Piso de cobertura: OK.") e `npm run check:migrations`.
- [x] Marcar as caixas, preencher a File List e o Dev Agent Record (cada mutante com `falhou/total`, `lint`, `typecheck` e o teste que caiu); remover o link de `node_modules` do worktree.

## Riscos

| Risco | Probabilidade | Mitigação |
|---|---|---|
| Frase do comentário fica falsa no `main` (três rodadas na B-122; `TEST-RF87-01` na B-129) | média | frases escritas só com o que a entrada garante, **com as exceções conhecidas ditas no próprio comentário**; AC7 exige o texto caractere a caractere; regra de parada tem "exceção não declarada" como achado que volta |
| O `@po` muda o texto do bloco da `REL-FIX-087` antes do merge da B-129 e a edição 2 deixa de casar | baixa | AC7 e a tarefa 2: o `@dev` confere o texto antes; a variante sem a edição 2 tem `numstat` próprio |
| A guarda por outra chave de método escapa (se o `@po` escolher A) | alta com A, zero com B | D1; a varredura mostra 33 de 36 vivas com A e 0 com B |
| Linha longa da entrada (688 caracteres) fere o `lint` | baixa | medido: `lint` 0 com a linha escrita assim (cópia) |
| Método novo de `Array.prototype` (Node mais novo) entra à mão em três lugares agora | baixa | o comentário da lista (edição 4) diz os três lugares; a varredura `SWT_k` / `SWE_k` do `harness.py` refaz a conta |
| A entrada derruba teste legítimo ou equivalente | baixa | medido: L1 a L3 0/105; NTYP, NETYP, XTC, HOW, FCL e EQ2 vivas; antigos com os números da tabela |
| Rótulo com acento quebra o nome do teste | baixa | `é` já existe em rótulos da fixture (`items é um item solto`, `métodos`); medido: os testes `AC1/AC2 [...]` e `AC4 [...]` da entrada nova rodam e passam com o código de hoje |
| Cópia só de `web/` falha nos guardrails (leem `docs/` e `supabase/`) | média | medir sempre em cópia do repositório inteiro |
| O `main` avança e o trecho "De" deixa de casar letra a letra (falso verde) | baixa | tarefa 2; o script falha se a troca não casar exatamente uma vez |

## Fora de escopo

- Qualquer mudança em `web/src` (leitura da tabela, exportação, guarda). O código de hoje trata o objeto da entrada certo.
- **B-129** (`REL-FIX-087`): a entrada `items é um item solto` e o bloco que a descreve; esta story só corrige a redação de uma frase dele (edição 2) e não mexe nos exemplos.
- Reescritas que não guardam por chave de método nem embrulham: `Object.values`, `Object.entries`, `items?.[0]`, `for ... of`; reescritas equivalentes para JSON (`Array.from`, espalhamento, `instanceof`, `Symbol.iterator`, `Object.hasOwn`: já morrem por entradas existentes ou ficam vivas por equivalência, medidas acima).
- Teste-guarda que gere reescritas automaticamente (a varredura `SWT_k` / `SWE_k` é do `@sm`, em `harness.py`, não entra no repositório).
- `web/src/components/lab/LaudoUploader.tsx:70-71` lê `result.extracao_local.items.find(...)` sem `Array.isArray`, protegido só por `reviewed`; nenhum teste usa a fixture nele (ver "Não conferido"). Não é desta story.
- E2E da ficha e verificação em produção.

## Não conferido (registro do `@sm`)

- **CI e Node 22.18.0**: sem push nem PR; as medições são locais, Node v22.23.5.
- **O hash `47bceac`** da linha B-131 ("medido pelo `@qa` em cópia de `47bceac`"): não existe nesta árvore (`git cat-file -t 47bceac`: `fatal: Not a valid object name`). Não consegui conferir a base da medição original; usei `d063b77`.
- **Reescritas fora do `harness.py`**: só as listadas foram medidas; não há prova de que não exista outra reescrita da classe que passe. O argumento de "por construção" vale para guarda por presença de chave de método mais empréstimo; embrulho, `Object.values` etc. ficam de fora (declarados).
- **Varredura de 72 reescritas, NFILT, NSOME, NEFILT, NERED, NEFE, NINF, NEPUSH, EQ2, EQ3, XTT, NETYP, mutantes antigos, B-129 e L1 a L3**: só nos consumidores (105 testes), sem `lint` nem `typecheck`, exceto onde a tabela diz suíte. A medição na suíte inteira, com `lint` e `typecheck`, das sete exigidas (AC3) é do `@dev`.
- **A variante A na suíte inteira**: só E1T, E2T e EXE (suíte) e o resto nos consumidores; `lint` e `typecheck` do arquivo-protótipo da variante A não rodaram além de NFILT e NERED.
- **Se `Array.prototype` de outro Node tem outros métodos** (hoje 36 em Node v22.23.5; o CI usa 22.18.0): não medido nessa versão.
- **Gravadores de `extracao_local`**: só `reviewed-result.ts:231-237` foi lido. `manual-entry.ts`, a Edge Function `parse-laudo` e `supabase/tests/laudo_ia_flow_behavior_test.sql` não foram lidos para o formato de `items`.
- **Existência de laudo real** com `items` em formato de objeto: não verificado (sem credencial de produção).
- **`LaudoUploader.tsx:70-71`**: origem do `result` não seguida.
- **Linha B-129 do plano** (texto que a `REL-FIX-087` propõe): não editada nem conferida de novo; o plano não é editado por esta story.
- **CodeRabbit**: CLI só no WSL do dono, indisponível aqui; a story é só teste de dados e comentário. Diagnóstico SYNAPSE e `checklist-runner`: fora da missão; não executados.
- **Equivalência geral** das reescritas "equivalentes" (XTC, HOW, FCL): medida só para as 19 entradas e as dos testes; o argumento para qualquer dado é o do gate da `REL-FIX-084` (guarda `isStoredResultadoIA` descarta item malformado antes), não refeito.

## Divergências da linha B-131 do plano (para o orquestrador; o `@sm` não edita o plano)

| Linha B-131 diz | O código desta árvore mostra |
|---|---|
| "medido pelo `@qa` em cópia de `47bceac`" | hash que não existe aqui (`git cat-file`); cabeça de partida `d063b77`, `e3b035d` mais a `REL-FIX-087` |
| "com as 17 entradas ... passam a suíte inteira (0/2455)" | hoje são **18** entradas (a `REL-FIX-087` acrescentou `items é um item solto`) e a base é **2461**; as três reescritas passam 0/2461, `lint` 0, `typecheck` 0 (confirmado) |
| "as três caem (2, 1 e 2 testes nos consumidores, 103)" | os números 2, 2 e 1 confirmados (E1T 2, E2T 2, EXE 1; a linha os escreve como "2, 1 e 2", sem dizer a ordem); o total dos consumidores com a entrada é **105** (103 na base de hoje), e a suíte vai de 2461 a **2463** |
| Dependência `B-122` | também **B-129** (`REL-FIX-087`, ainda não mesclada): a fixture com as 18 entradas e o bloco de comentário da `REL-FIX-087`, que a edição 2 corrige, vêm dela |
| "trocar "chamam um desses métodos em `items`" por "chamam um desses métodos lido de `items`"" | o trecho atravessa duas linhas (a linha 11 termina em `em`, a linha 12 começa em `items`), então a busca literal em uma linha não casa; a edição é sobre as linhas 11 a 14 |
| "e citar a entrada nova" | a linha não diz onde: a citação vai no bloco novo da `REL-FIX-091` (edição 3), não no bloco da `REL-FIX-084` |
| Proposta `{ find: 'x', map: 'x', push: 'x', length: 1, 0: ... }` | mata as três (confirmado), mas deixa vivas **66** vizinhas da mesma classe (33 chaves na tabela e 33 na exportação); a entrada com as 36 chaves mata todas (varredura) com o mesmo +2. Recomendação diferente da linha (D1) |
| "L1 a L3, as reescritas equivalentes para JSON e a família da B-129 ficam como estão" | confirmado: L1 a L3 0/105; TF, TN, TFM 2 e EF, EN, EFM 1 nos consumidores; D2t viva. Mutantes antigos que leem o método de `items` sobem 2 falhas com 36 chaves (QA5, T4r, M3) e Q2 sobe 2 com as duas variantes: ver tabela |
| "Só a fixture muda" | confirmado para `web/src`; os comentários editados incluem o bloco da `REL-FIX-087` (`TEST-RF87-01`, que está no gate da B-129 e **não** na linha B-131: `closure_proposals.nota_b_131_redacao`, "opcional") |
| critério "base + 2" | confirmado: 2461 para 2463 |

Texto proposto para a coluna de descrição da B-131, **depois do GO do `@po`**: trocar "medido pelo `@qa` em cópia de `47bceac`: com as 17 entradas" por "medido em cópia de `d063b77` (`e3b035d` mais a `REL-FIX-087`): com as 18 entradas"; "(0/2455)" por "(0/2461)"; "(2, 1 e 2 testes nos consumidores, 103)" por "(2, 2 e 1 testes nos consumidores, 105)"; acrescentar a dependência B-129 na coluna própria; e, na proposta, trocar a entrada de três chaves pela de 36 (`items parecido com lista e com todas as chaves de métodos de lista`), se o `@po` aceitar a D1. Só texto; estimativa e responsáveis não mudam.

## Invariantes respeitados

1. Sem migration, sem SQL, sem manifesto; nada em `supabase/`.
2. Sem tenancy, sem `service_role`, sem rota nova: só um arquivo de suporte de teste.
3. Calculadoras não homologadas não são tocadas.
4. Nada em produção; sem credenciais.
5. Sem PII: dados sintéticos (`creatinina`, `2.1`, `µmol/L`, `x`); o valor é de fixture, copiado de entrada existente, sem pretensão clínica.
6. Constitution: Story-Driven (Art. III); No Invention (Art. IV: tudo rastreia à linha B-131, ao gate da `REL-FIX-084` e ao gate da `REL-FIX-087`; as reescritas vizinhas vêm de medição, citada); Quality First (Art. V: `lint`, `typecheck` e `test` verdes).

## Decisões abertas para o `@po` (propostas do `@sm`; decididas em "Validação do `@po`")

- **D1 (forma da entrada).** Recomendo **B** (36 chaves, `length: 1`, `0: <item>`): mata as três da linha e as 72 da varredura, com o mesmo +2. A do plano (A, três chaves) mata as três e deixa 66 vizinhas vivas; se o `@po` preferir A, ficam declaradas no comentário (variante A em "Textos exatos") e a regra de parada precisa dizer que a guarda por outra chave não pede iteração.
- **D2 (posição).** Recomendo depois de `items é um item solto` (`:62`) e antes de `extracao_local: 'x'` (`:63`): as entradas de `items` ficam juntas e o diff é contíguo à última acrescentada. Alternativa: logo depois de `items com todas as chaves de métodos de lista` (`:61`), por afinidade; nenhum teste lê índice (conferido por `grep`).
- **D3 (rótulo).** Recomendo `items parecido com lista e com todas as chaves de métodos de lista` (único; só `é` fora do ASCII; sem aspa simples). Alternativa mais curta: `items parecido com lista e com chaves de métodos`.
- **D4 (correção de redação do `TEST-RF87-01`, edição 2).** Recomendo incluir: a B-131 já edita o mesmo arquivo e o gate da B-129 pediu isso para a B-131; custo +7 −6 no `numstat`. Se a B-129 chegar ao `main` já corrigida, a edição sai.
- **D5 (exceções na frase da `REL-FIX-084`, edição 1).** Recomendo declarar no comentário as três exceções medidas (`try/catch` na exportação, `items?.find?.call?.(...)`, guarda pela ausência com `Object.hasOwn`), em vez de só trocar "em" por "lido de": a frase diz "lançam" e essas três chamam um método lido de `items` e não lançam (XTC, FCL, HOW vivas). Só a troca não esconde nada que a linha pediu, mas deixa a frase falsa ao pé da letra (o `INFO-RF84-03` já registrava o `try/catch`).
- **D6 (o que o AC3 exige).** Recomendo as três da linha mais NFILT, NSOME, NEFILT e NERED (as que só a entrada de 36 chaves mata), para que cada frase tenha reescrita exigida que a sustenta. Se o `@po` escolher A, só as três da linha.
- **D7 (ordem e rebase).** B-131 depois da B-129, como a dependência pede; o `@dev` rebaseia sobre o `main` com a `REL-FIX-087` mesclada, mede a base (2461 ou o que o `main` tiver) e usa base + 2.
- **D8 (linha B-131 do plano).** Atualizar a linha com os números desta árvore (18 entradas, 2461, 105, dependência B-129, entrada de 36 chaves se D1 for B), conforme "Divergências".

## File List (prevista; real no Dev Agent Record)

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/support/laudo-items-nao-lista.ts` | uma entrada nova (`items parecido com lista e com todas as chaves de métodos de lista`) depois de `items é um item solto`; bloco novo de 10 linhas de comentário no topo; edições de redação no bloco da `REL-FIX-084` e no da `REL-FIX-087`; duas passagens no comentário da lista; `git diff --numstat` esperado +32 −10 (+25 −4 sem a edição 2) |
| `docs/stories/REL-FIX-091.fixture-items-nao-lista-uma-entrada-com-chaves-de-metodo-length-e-indice-so-teste.md` | esta story (checkboxes, File List real, Dev Agent Record, Change Log) |
| `docs/qa/gates/REL-FIX-091-*.yml` | gate do `@qa` (no fim) |

Nenhum arquivo de `web/src` entra; `lab-evolucao-items-nao-lista.test.ts` e `api-handlers-lab.test.ts` não mudam.

## Validação do `@sm` (`story-draft-checklist`)

| Seção | Resultado | Nota |
|---|---|---|
| 1. Objetivo e contexto | PASS | Problema em linguagem simples e no código com `arquivo:linha`; valor; dependências B-122 e B-129; fronteira com a B-129 |
| 2. Orientação técnica | PASS | Linha exata da entrada, motivo de cada campo, alternativas A a D, textos exatos dos comentários com sustentação, texto dos mutantes, tudo medido em `d063b77` |
| 3. Referências | PASS | Plano `:181`, gates da `REL-FIX-084` (`:179`, `:212`) e da `REL-FIX-087` (`:152`), testes com linha |
| 4. Autocontida | PASS | Medições com números e profundidade (suíte ou consumidores); limites em "Não conferido"; a story se lê sem os gates |
| 5. Testes | PASS | AC1 a AC11 testáveis; reescritas com antes e depois; antigos, B-129 e legítimas com números; equivalentes declaradas; regra de parada |
| 6. CodeRabbit | N/A | CLI só no WSL do dono, indisponível aqui; story só de dados de teste e comentário (sem seção de CodeRabbit nas stories deste projeto) |

Resultado: **READY para o `@po`**, com D1 a D8 abertas, clareza 8 de 10. Olhar primeiro: D1 (a entrada do plano deixa 66 vizinhas vivas; recomendo a de 36 chaves, mesmo +2) e D5 (a frase da `REL-FIX-084` tem exceções que hoje só estão nos gates). Pergunta que o `@dev` faria: a edição 2 depende do texto da `REL-FIX-087` no `main` (AC7 diz o que fazer).

## Medição do `@po` (2026-12-14)

Refeita por execução, não copiada do relatório do `@sm`. Cada cenário numa cópia nova `git archive` do repositório inteiro, fora da árvore, com `web/node_modules` por link só na cópia (`/tmp/claude-0/s/033409223554/scratchpad/po-b131/`: `harness.py`, adaptado do `sm-b131/harness.py` com cinco reescritas novas; `fixture-P.ts`, protótipo com a entrada e as quatro edições fixadas; `run1.out`, `run2.out`, `run3.out`; `logs/`). Node v22.23.5. O worktree não recebeu arquivo além desta story.

| Cenário | Base | Resultado |
|---|---|---|
| fixture de hoje, sem mutante | `d063b77` | suíte 0/2461, piso OK, `lint` 0, `typecheck` 0 |
| `fixture-P.ts`, sem mutante | `d063b77` | suíte 0/2463, piso OK, `lint` 0, `typecheck` 0 |
| fixture de hoje, sem mutante | `main` `c4a1944` (B-129 mesclada) | suíte **0/2541**, piso OK, `lint` 0, `typecheck` 0 |
| `fixture-P.ts`, sem mutante | `main` `c4a1944` | suíte **0/2543**, piso OK, `lint` 0, `typecheck` 0 |
| E1T, E2T, NFILT, NSOME, fixture de hoje | `d063b77` | cada uma: suíte 0/2461, `lint` 0, `typecheck` 0 (vivas) |
| EXE, NEFILT, NERED, fixture de hoje | `d063b77` | cada uma: suíte 0/2461, `lint` 0, `typecheck` 0 (vivas) |
| E1T, E2T, NFILT, NSOME, `fixture-P.ts` | `d063b77` | cada uma: suíte 2/2463: `AC1/AC2 [items parecido com lista e com todas as chaves de métodos de lista]` e `AC6` |
| EXE, NEFILT, NERED, `fixture-P.ts` | `d063b77` | cada uma: suíte 1/2463: `GET /api/lab/export [LAB-FIX-012 AC5]` |
| NTYP, NETYP, NTYP2, NETYP2, XTC, HOW, FCL, FAPL, FBND, NEAPL, D2t, EQ2, L1, L2, L3, `fixture-P.ts` | `d063b77` | cada uma: suíte 0/2463, `lint` 0, `typecheck` 0 (vivas, como o AC11 e os comentários dizem) |
| varredura `SWT_k` e `SWE_k`, 36 chaves, `fixture-P.ts` | `d063b77` | consumidores: tabela 36 de 36 com 2/105, exportação 36 de 36 com 1/105 |
| antigos e controles, `fixture-P.ts` | `d063b77` | consumidores: QA3 1, E1r 1, M1 1, QA5 8, T4r 8, M3 10, Q2 10, Q4 3, TAF 3, TSP 26, TF 2, EF 1, TN 2, EN 1, TFM 2, EFM 1, XTT 1, EQ3 4, NINF 2, NEPUSH 1, NEFE 1, NLEN 3 (de 105); sem mutante 0/105 |
| `numstat` da fixture | `d063b77` | `fixture-P.ts` **+32 −10**; `fixture-Pn2.ts` (sem a edição 2) **+25 −4** |
| linha do AC1 | | igual, caractere a caractere, à do protótipo (688 caracteres); 36 chaves iguais às de `:61`, na mesma ordem; o objeto do item aparece 3 vezes no arquivo |

Todos os números do `@sm` que o `@po` refez bateram (E1T/E2T/EXE, vizinhas, varredura, antigos, B-129, legítimas). Profundidade: as sete do AC3, as equivalentes e L1 a L3 em suíte inteira com `lint` e `typecheck`; antigos, controles e varredura só nos consumidores. Os mutantes não foram rodados sobre `c4a1944` (o código e a fixture são os mesmos de `d063b77`, conferido por `git diff`); a variante `fixture-Pn2.ts` só teve o `numstat` medido (difere da `P` só em comentário).

## Validação do `@po` (Pax, 2026-12-14)

### Checklist de 10 pontos (`validate-next-story`, `story-lifecycle.md`)

| # | Ponto | Resultado | Nota |
|---|---|---|---|
| 1 | Título claro e objetivo | PASS | longo, mas diz o quê, por quê e "só testes" |
| 2 | Descrição completa | PASS | problema em linguagem simples e no código, com `arquivo:linha` conferidos |
| 3 | ACs testáveis | PASS | AC1 a AC11 com número, texto exato e comando; AC3 e AC11 com mutante escrito |
| 4 | Escopo (dentro e fora) | PASS | só a fixture; "Fora de escopo" e "Regra de parada" dizem o que não pede iteração |
| 5 | Dependências | PASS | B-122 e B-129 (mesclada, `c4a1944`); rebase pelo orquestrador |
| 6 | Estimativa | PASS | 0,1 d, a do plano |
| 7 | Valor | PASS | fecha `TEST-RF84-03`, `INFO-RF84-03` e `TEST-RF87-01` |
| 8 | Riscos | PASS | nove riscos com mitigação; o maior (frase falsa) com regra de parada |
| 9 | Critério de pronto | PASS | `lint`, `typecheck`, `test` com piso, base + 2, `numstat`, textos exatos |
| 10 | Alinhamento com a fonte | PARTIAL | diverge da linha B-131 em pontos medidos (36 chaves em vez de 3, base, hash `47bceac` inexistente, B-129); divergências declaradas e texto do plano proposto abaixo |

**Nota: 9/10. Decisão: GO.** Status: Draft → Ready.

Achados corrigidos pelo `@po` antes do GO (não pedem volta ao `@sm`): (1) a edição 1 enumerava três exceções e havia outras da mesma família vivas (FAPL, FBND, NEAPL, NTYP2, NETYP2, medidas): a exceção passou a ser de classe, com exemplos; (2) a edição 3 dizia "linha do CSV" sem dizer o que muda: passou a "unidade `µmol/L`"; (3) totais e base atualizados para o `main` com a B-129 (2541 → 2543); (4) `numstat` refeito: +32 −10 (era +31 −10) e +25 −4 sem a edição 2 (era +24 −4); (5) variantes descartadas saíram dos textos exatos.

CodeRabbit: CLI indisponível neste ambiente (só no WSL do dono); story só de dado de teste e comentário. Diagnóstico SYNAPSE e `checklist-runner` não executados (fora da missão de validação).

### Decisões D1 a D8

- **D1: B** (36 chaves, `length: 1`, índice `0`). Medido: mata E1T, E2T, EXE, as quatro vizinhas e as 72 da varredura; A deixaria 66 vivas. Mesmo +2.
- **D2: depois de `items é um item solto`, antes de `extracao_local: 'x'`.** Nenhum teste lê a lista por índice; a posição foi a medida no protótipo.
- **D3: `items parecido com lista e com todas as chaves de métodos de lista`.** Único, sem aspa simples, só `é` fora do ASCII; os nomes de teste aparecem certos na saída (`AC1/AC2 [...]`).
- **D4: incluir a edição 2** (`TEST-RF87-01`). O bloco da `REL-FIX-087` em `c4a1944` é igual ao de `d063b77` (conferido), então a edição casa; a variante sem ela (+25 −4) só vale se o texto mudar antes da integração.
- **D5: declarar as exceções, como classe com exemplos** (mudança do `@po` sobre a proposta do `@sm`; ver "Textos exatos").
- **D6: AC3 exige as sete** (E1T, E2T, EXE, NFILT, NSOME, NEFILT, NERED), em suíte inteira com `lint` e `typecheck`, antes e depois; medido pelo `@po`, todas vivas antes e mortas depois.
- **D7: depois da B-129**, que já está no `main` (`c4a1944`). O `@dev` parte da branch rebaseada pelo orquestrador e usa **base + 2**.
- **D8: atualizar a linha B-131 do plano** com o texto abaixo (o orquestrador aplica; o `@po` não edita o plano).

### Totais esperados

| Base | Testes antes | Depois desta story |
|---|---|---|
| isolado, `d063b77` (`e3b035d` mais a B-129, sem a B-126) | 2461 (medido) | **2463** (medido) |
| `main` `c4a1944` (B-126 e B-129 mescladas) | 2541 (medido) | **2543** (medido) |
| regra geral | base medida pelo `@dev` antes de mexer na fixture | **base + 2** |

Coerência: 2459 (`main` antes da B-126, número informado pelo orquestrador, não medido pelo `@po`) + 80 (B-126, idem) + 2 (B-129, medido: 2459 + 2 = 2461 em `d063b77`) = 2541, que é o medido em `c4a1944`; esta story soma 2.

`numstat` esperado da entrega: `web/tests/unit/support/laudo-items-nao-lista.ts` **+32 −10** (ou +25 −4 sem a edição 2) mais a story; nada em `web/src`, nos consumidores, em `supabase/` nem em `.github/`.

### Texto proposto para a linha B-131 do plano (D8; o orquestrador aplica)

Na coluna de descrição: trocar "medido pelo `@qa` em cópia de `47bceac`: com as 17 entradas" por "medido em cópia de `d063b77` (`e3b035d` mais a `REL-FIX-087`) e conferido pelo `@po`: com as 18 entradas"; "(0/2455)" por "(0/2461)"; "as três caem (2, 1 e 2 testes nos consumidores, 103)" por "as três caem (2, 2 e 1 testes: tabela, tabela e exportação; consumidores 105)"; na proposta, trocar a entrada `{ find: 'x', map: 'x', push: 'x', length: 1, 0: … }` por "a entrada `items parecido com lista e com todas as chaves de métodos de lista` (as 36 chaves de método mais `length: 1` e o índice `0`; a de três chaves deixa vivas 66 reescritas da mesma classe)" e acrescentar "e corrigir a redação do bloco da `REL-FIX-087` (`TEST-RF87-01`) e declarar no bloco da `REL-FIX-084` as reescritas que dão o mesmo resultado do código". Na coluna de dependências: "B-122, B-129". Story: `REL-FIX-091`. Estimativa, responsáveis e critério ("base + 2") não mudam; no `main` atual, 2541 → 2543.

### Linha nova do plano

Nenhuma. O que fica fora desta story é equivalência declarada nos comentários (não é buraco) ou limite já declarado. `LaudoUploader.tsx:70-71` (`reviewedUnit`, que chama `items.find` sem `Array.isArray`) lê só o `result` produzido na sessão (`setResult` em `:734`, `onSaved` da revisão local, e `:778`, `onConfirmed` da revisão da IA), não dado antigo do banco; o `@po` não seguiu o que `LocalExtractionReview` e `AiResultReview` devolvem, então isto é leitura, não prova, e não justifica linha. **B-143 fica livre.**

### Não conferido pelo `@po`

- CI e Node 22.18.0 (medições locais, Node v22.23.5); o número de métodos de `Array.prototype` no 22.18.0.
- Mutantes sobre `c4a1944` (só sem mutante, com e sem a entrada); antigos, controles e varredura em suíte inteira.
- `lint` e `typecheck` da variante sem a edição 2.
- `npm run check:migrations` (nada de `supabase/` muda).
- Gravadores de `extracao_local` além de `reviewed-result.ts:231-237`; existência de laudo real com `items` objeto (sem credencial).

## Dev Agent Record (`@dev`, Dex, 2026-12-14)

**Agente:** `@dev` (Dex), modo YOLO. **Branch:** `local/b131`, partindo de `69bae2e` (story Ready sobre o `main` `c4a1944`, B-129 mesclada). Node v22.23.5 (o CI usa 22.18.0: não rodado).

### Como foi feito

- A fixture nova foi gerada por script (`dev-b131/apply.py`) que extrai da própria story os oito blocos de "Textos exatos" e a linha do AC1 e aplica cada troca exigindo casar exatamente uma vez (casaram: edição 1, edição 2, edição 4(a), âncora da frase 4(b), âncora `extracao_local: 'x'`). O resultado é **byte a byte igual** ao protótipo do `@po` (`po-b131/fixture-P.ts`, `cmp`). Linha da entrada: 688 caracteres com o recuo.
- Trecho "De" do bloco da `REL-FIX-087` casou uma vez no `main` `c4a1944`: edição 2 aplicada (variante +32 −10).
- Mutantes: `dev-b131/harness.py` (ADAPT do `po-b131/harness.py`, só `ROOT` e acumulação dos nomes de falha), cada cenário numa cópia nova `git archive HEAD` (`69bae2e`) do repositório inteiro, fora da árvore, com `web/node_modules` por link só na cópia; troca de texto exigindo casar exatamente uma vez. 63 cenários, `dev-b131/results.jsonl`, `dev-b131/logs/`.

### AC3: vermelho antes e depois (suíte inteira, `lint`, `typecheck`, base `c4a1944`)

| Id | Antes (fixture de hoje) | Depois (fixture nova) | Testes que caíram depois |
|---|---|---|---|
| sem mutante | 0/2541, piso OK, `lint` 0, `typecheck` 0 | 0/2543, piso OK, `lint` 0, `typecheck` 0 | nenhum |
| E1T | 0/2541, `lint` 0, `typecheck` 0 (viva) | 2/2543, `lint` 0, `typecheck` 0 | `AC1/AC2 [items parecido com lista e com todas as chaves de métodos de lista]`, `AC6` |
| E2T | 0/2541, 0, 0 (viva) | 2/2543, 0, 0 | os mesmos |
| NFILT | 0/2541, 0, 0 (viva) | 2/2543, 0, 0 | os mesmos |
| NSOME | 0/2541, 0, 0 (viva) | 2/2543, 0, 0 | os mesmos |
| EXE | 0/2541, 0, 0 (viva) | 1/2543, 0, 0 | `GET /api/lab/export [LAB-FIX-012 AC5]` |
| NEFILT | 0/2541, 0, 0 (viva) | 1/2543, 0, 0 | o mesmo |
| NERED | 0/2541, 0, 0 (viva) | 1/2543, 0, 0 | o mesmo |

### AC11: equivalentes que seguem vivas (suíte inteira, fixture nova)

NTYP, NTYP2, XTC, HOW, FCL, FAPL e D2t: cada uma 0/2543, piso OK, `lint` 0, `typecheck` 0. NETYP, NETYP2, FBND, NEAPL e EQ2: não rodadas pelo `@dev` (o AC11 pede o registro das sete acima).

### AC4: antigos, B-129 e legítimas (consumidores; base 103 → fixture nova 105)

QA3 1 → 1; E1r 1 → 1; M1 1 → 1; QA5 6 → 8; T4r 6 → 8; M3 8 → 10; Q2 8 → 10; Q4 2 → 3; TAF 2 → 3; TSP 24 → 26; TF 2 → 2; TN 2 → 2; TFM 2 → 2; EF 1 → 1; EN 1 → 1; EFM 1 → 1; L1, L2, L3 0 → 0; sem mutante 0/103 → 0/105. Os testes a mais com a fixture nova são sempre `AC1/AC2 [...]` e `AC4 [...]` da entrada nova (Q4 e TAF: só `AC1/AC2`). L1 a L3 na suíte com `lint` e `typecheck`: não rodado pelo `@dev`. Controles (NINF, NEPUSH, NEFE, NLEN, XTT, EQ3, varredura `SWT_k`/`SWE_k`): não rodados (não exigidos).

### Gate de saída (raiz do worktree, link temporário de `web/node_modules`, removido depois)

| Comando | Resultado |
|---|---|
| `npm run lint` | exit 0 |
| `npm run typecheck` | exit 0 |
| `npm test` | 2543 testes, 2543 pass, 0 fail, 0 skipped, 0 todo; "Piso de cobertura: OK." |
| `npm run check:migrations` | exit 0; "Migration integrity PASS: 45 active file(s)" |

### AC5 a AC9

- `git diff --numstat 69bae2e` antes do commit da story: só `web/tests/unit/support/laudo-items-nao-lista.ts` **32 10**. Consumidores, `web/src`, `.github/`, `supabase/` sem diff.
- Invisíveis (Python; Cc fora `\n`, Cf, Zl, Zp, Co, Zs fora U+0020, CR) na fixture e nesta story: 0.
- Fora do ASCII na fixture: letras acentuadas, `…` (8, eram 4), `—` (2, já existiam) e `µ` (4: as três linhas de item e uma no comentário da edição 3).

### Observação sobre o texto exato (sem desvio)

Nenhum desvio dos textos exatos: rótulo, entrada e comentários são os da story, caractere a caractere. Registro uma tensão de redação entre dois trechos da própria story, sem mudar nada: o AC9 diz `µ` "só na linha da entrada, como já em `:55` e `:62`", mas o texto fixado da edição 3 contém "unidade `µmol/L`" num comentário (linha 33). Prevaleceu o texto fixado pelo `@po`; o caractere é U+00B5, não invisível. Fica para o `@qa`/`@po` decidir se o AC9 deve ser lido como "fora do comentário da edição 3".

### Não conferido

- CI e Node 22.18.0; CodeRabbit (CLI só no WSL do dono); diagnóstico SYNAPSE e `checklist-runner` (fora da missão).
- Equivalentes NETYP, NETYP2, FBND, NEAPL, EQ2 e a varredura das 36 chaves, nesta rodada.
- Gravadores de `extracao_local` e laudo real com `items` objeto (sem credencial).

### File List (real)

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/support/laudo-items-nao-lista.ts` | entrada nova e quatro edições de comentário; `numstat` +32 −10 |
| `docs/stories/REL-FIX-091.fixture-items-nao-lista-uma-entrada-com-chaves-de-metodo-length-e-indice-so-teste.md` | status InReview, caixas, Dev Agent Record, Change Log |

## QA Results

**Revisor:** Quinn (`@qa`), 2026-12-14. **Gate:** `docs/qa/gates/REL-FIX-091-fixture-items-nao-lista-uma-entrada-com-chaves-de-metodo-length-e-indice-so-teste.yml`. **Decisão: CONCERNS**, não bloqueante; **sem iteração do `@dev`** (nenhum achado cai na primeira lista da regra de parada).

Conferência independente, por execução, em cópias `git archive` do repositório inteiro (base `c4a1944`, cabeça `c394081`), fora da árvore, com `web/node_modules` por link só na cópia; harness e receitas do `@qa` (`/tmp/claude-0/s/033409223554/scratchpad/qa-b131/`). Node v22.23.5.

| Verificação | Resultado |
|---|---|
| Diff `c4a1944..c394081` | só a fixture (+32 −10) e a story; `web/src`, os dois consumidores, `.github/`, `supabase/`, `.aiox-core/`, `.claude/`, plano e STATUS sem diff |
| Linhas removidas | 10, todas comentário (edições 1, 2 e 4a); as 18 entradas antigas iguais e na mesma ordem; a nova na posição certa |
| Textos exatos | fixture reconstruída por script a partir da base e dos blocos da story: igual byte a byte à da cabeça; entrada de 688 caracteres; 36 chaves iguais às de `items com todas as chaves de métodos de lista` e às de `Array.prototype`; objeto do item é cópia literal (3 ocorrências) |
| Gate na cabeça | `lint` 0, `typecheck` 0, `npm test` 2543/2543 (0 fail, 0 skipped, 0 todo), "Piso de cobertura: OK.", `check:migrations` PASS (45); base `c4a1944`: 2541 (+2). No CI: base do `main` no momento + 2 |
| AC3, receitas do `@qa` | E1T, E2T, EXE, NFILT, NSOME, NEFILT, NERED: antes 0/2541, `lint` 0, `typecheck` 0 (vivas); depois tabela 2/2543 (`AC1/AC2 [items parecido com lista e com todas as chaves de métodos de lista]`, `AC6`) e exportação 1/2543 (`GET /api/lab/export [LAB-FIX-012 AC5]`) |
| Classe, além das sete | 7 reescritas próprias válidas (`Reflect.has`, `Reflect.apply`, `[].find.call`, `Function.prototype.call.call`, `slice`, `flatMap`, `Object.keys`) e a varredura das 36 chaves (72): vivas na base (0/103), mortas na cabeça (2/105 ou 1/105). Burla: 0 |
| Equivalentes (AC11) | NTYP, NETYP, NTYP2, NETYP2, XTC, HOW, FCL, FAPL, FBND, NEAPL, EQ2, D2t, L2, L3: suíte 0/2543, `lint` 0, `typecheck` 0 |
| Frases para o `main` | as quatro edições verdadeiras por execução, inclusive a classe de exceções da edição 1 (receita própria QTRY viva e coberta pela classe) e a correção do `TEST-RF87-01`; a linha do CSV sai com `µmol/L` (log do EXE) |
| Invisíveis e PII | 0 na fixture, na story e no gate; dados sintéticos |

Achados (ambos low, redação, não bloqueantes):

- **TEST-RF91-01**: a guarda pela chave simbólica `Symbol.iterator` com empréstimo de `Array.prototype` passa (0/2543, `lint` 0, `typecheck` 0). Fica fora das 36 chaves que o bloco nomeia e dá o mesmo resultado do código para qualquer valor JSON; não é frase falsa. Vai para a linha nova **B-143** (só redação).
- **DOC-RF91-01**: o AC9 diz `µ` "só na linha da entrada", mas o texto fixado da edição 3 traz "unidade `µmol/L`" num comentário, e o `—` já existia no arquivo. O defeito é do AC, não do arquivo; a correção do texto é do `@po` (proposta no gate).

Não conferido: CI e Node 22.18.0; gate sobre o `main` com a B-130 e a B-124; Q4, TAF, TSP, L1 e os controles NINF, NEPUSH, NEFE, NLEN, XTT, EQ3; CodeRabbit (CLI só no WSL do dono); diagnóstico SYNAPSE e `checklist-runner` (fora da missão).

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-14 | 0.1 | Story criada em Draft a partir da linha B-131, do `TEST-RF84-03` e `INFO-RF84-03` (gate da `REL-FIX-084`) e do `TEST-RF87-01` (gate da `REL-FIX-087`); base 2461 em `d063b77` (`lint` 0, `typecheck` 0, consumidores 103); as três reescritas da linha vivas (0/2461) e mortas com a entrada (2, 2 e 1; suíte 2463, consumidores 105); varredura das 36 chaves: a entrada do plano (3) deixa 66 vizinhas vivas, a de 36 mata todas; equivalentes declaradas; mutantes antigos, B-129 e legítimas medidos; quatro edições de comentário com texto exato e sustentação | `@sm` (River) |
| 2026-12-14 | 0.2 | Validated GO (9/10) — Status: Draft → Ready. D1 a D8 decididas (B, 36 chaves; edições 1 a 4; AC3 com sete mutantes); edição 1 com exceção de classe e exemplos medidos (FAPL, FBND, NEAPL, NTYP2, NETYP2 novos); edição 3 diz a unidade `µmol/L`; `numstat` +32 −10 (+25 −4 sem a edição 2); base no `main` `c4a1944` (B-129 mesclada) 2541 → 2543, isolado em `d063b77` 2461 → 2463, regra base + 2; medição refeita por execução; texto da linha B-131 proposto; B-143 não usada | `@po` (Pax) |
| 2026-12-14 | 0.3 | Implementada: entrada do AC1 e edições 1 a 4 (byte a byte iguais ao protótipo do `@po`), `numstat` +32 −10; AC3: as sete vivas antes (0/2541) e mortas depois (2/2543 ou 1/2543), `lint` 0, `typecheck` 0; AC11 sete equivalentes vivas (0/2543); AC4 com os números da story; gate: `lint` 0, `typecheck` 0, `npm test` 2543/0 com piso OK, `check:migrations` PASS. Status: Ready → InReview | `@dev` (Dex) |
| 2026-12-14 | 0.4 | Gate do `@qa`: CONCERNS, não bloqueante, sem iteração do `@dev`. Refeito por execução: diff só fixture (+32 −10, removidas só comentário) e story; textos iguais byte a byte; `lint` 0, `typecheck` 0, `npm test` 2543/2543 com piso OK (base 2541), `check:migrations` PASS; as sete do AC3 vivas antes e mortas depois, 7 próprias da classe e 72 da varredura mortas, equivalentes vivas. Achados low TEST-RF91-01 (chave `Symbol.iterator`, vai para a B-143) e DOC-RF91-01 (texto do AC9). Status mantido em InReview | `@qa` (Quinn) |
| 2026-12-14 | 0.5 | Status: InReview → Done. PR #165 mesclado (`a347f49`); CI do PR run `49359671562` (cabeça `d3356a4`), tentativa 1: 11 jobs success e 1 skipped, 2552 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, sem repetição de job nem de teste; CI do `main`, run `49361422601`, tentativa 1, verde, 2552 testes, sem repetição; deployment de Production `8544887699` success. TEST-RF91-01 foi para a linha B-143, criada no plano. | Orquestrador |
