# REL-FIX-084 — Testes da leitura de `extracao_local.items`: a fixture ganha uma entrada com as chaves dos métodos de lista (`forEach`, `some`, `reduce`, `flatMap`, `every`, `findLast`, `findIndex` e outros) (só testes)

**Status:** Done (2026-12-13; mesclada pelo PR #157, merge `39552e2`; gate do `@qa` da iteração 3 CONCERNS, não bloqueante; CI do PR: run `49045497854` (`pull_request`, cabeça `8787759`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2455 testes, "Piso de cobertura: OK."; "E2E Public" 226 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** só teste (SDC) · **Data:** 2026-12-12
**Origem:** item **B-122** de `docs/plano-conclusao-2026-12.md:172` (linha que começa com `| B-122 |`): achado `TEST-RF71-01` (low) de `docs/qa/gates/REL-FIX-071-formatos-map-e-filter-na-fixture-items-nao-lista.yml` (`issues:`; mutantes próprios do `@qa` QA3 e QA5 em `mutations.proprias_do_qa`).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** 0,1 d (a do plano; mantida: um arquivo, uma entrada, dois testes novos medidos). Baixa prioridade.
**Dependência:** B-98 (`REL-FIX-071`, Done, no `main`). Árvore do levantamento: `main` em `1d4348e`, worktree `wt-b122`, branch `local/b122`. Nenhum arquivo de `web/src` muda.
**Numeração:** `REL-FIX-084` indicada pelo orquestrador; nesta árvore `docs/stories/` termina em `REL-FIX-081`.
**Sem banco, sem migration, sem E2E, sem tela, sem código do app (`web/src`), sem `.github/`.** Só cresce um arquivo de suporte de teste: `web/tests/unit/support/laudo-items-nao-lista.ts`.
**Como foi conferido:** execução, não só leitura. Cópia `git archive HEAD` do **repositório inteiro** (os guardrails leem `docs/` e `supabase/`), fora da árvore, com `web/node_modules` por link, Node v22.23.5 (o CI usa `22.18.0`, `.github/workflows/ci.yml:47`). Cada cenário numa cópia nova; toda troca de texto falha se o trecho "De" não casar exatamente uma vez (casou uma vez em todos). O worktree ficou limpo (`git status --short` vazio antes de escrever esta story). Duas profundidades, sempre ditas ao lado do número: **suíte** (`npm test` da raiz da cópia) e **consumidores** (só os dois arquivos que usam a fixture, `node --experimental-strip-types --test`, 95 testes na base).

## Problema

### Em linguagem simples

Alguns laudos antigos guardam, dentro do resultado, uma lista de exames lidos "no local" (`extracao_local.items`). Quando esse campo vem num formato que não é lista, a ficha do paciente e a exportação não podem cair. Uma lista de testes (`FORMATOS_NAO_LISTA`) guarda os formatos estranhos que o código precisa aguentar. A `REL-FIX-071` acrescentou os objetos com chave `map` e `filter`, porque um "refator enxuto" que trocasse a checagem `Array.isArray` por `items?.map?.(...)` passava toda a suíte e só quebraria com um dado assim.

O gate dessa story achou que **o mesmo buraco continua aberto para os outros métodos de lista**: quem reescrever a leitura com `items?.forEach?.(...)` (exportação) ou com a guarda `items?.some ? items.find(...) : undefined` (tabela) ainda passa a suíte inteira, o `lint` e o `typecheck`, e cai (erro 500 na exportação, queda da ficha) para um objeto `{ forEach: 'x' }` ou `{ some: 'x' }`. Nenhuma das reescritas vaza dado e o código de hoje trata os dois formatos certo (medido abaixo). O que falta é a **rede de proteção**. Só alcançável por dado antigo ou escrita direta no banco (nenhum gravador do repositório produz esse formato, conferido na `LAB-FIX-012`); se existe laudo real assim: não conferido (sem credencial de produção).

**O que esta story mede de novo (e o plano não dizia):** as duas entradas `forEach` e `some` que a linha B-122 aceita como mínimo **não bastam**. Há pelo menos seis reescritas plausíveis, com `reduce`, `flatMap`, `every`, `findLast` e `findIndex`, que seguem passando com `forEach` e `some` na lista (tabela "Estado de hoje"). Por isso a proposta é **uma entrada só**, com as chaves de todos os métodos de lista usados em leitura.

### No código (conferido em `1d4348e`)

| O quê | Onde | Fato |
|---|---|---|
| Leitura da exportação | `web/src/app/api/lab/export/route.ts:158-160` | `Array.isArray(result.extracao_local?.items) ? new Map(result.extracao_local.items.map(...)) : new Map<...>()` |
| Leitura da tabela | `web/src/lib/lab/transform-laudo-data.ts:296-300` (`extractLocalEvidence`) | `Array.isArray(result.extracao_local?.items) ? result.extracao_local.items.find(...) : undefined` |
| Lista de formatos | `web/tests/unit/support/laudo-items-nao-lista.ts:23-38` (`FORMATOS_NAO_LISTA`, 14 entradas) | as 6 de `items` (`'x'`, `7`, `true`, `null`, `{}`, ausente), `items parecido com lista`, `items com chave find` (`:31`), `map` (`:32`), `filter` (`:33`) e 4 de `extracao_local` errado |
| Quem usa a lista | `web/tests/unit/lab-evolucao-items-nao-lista.test.ts:34` (AC1/AC2), `:102` (AC6), `:132` (AC8), `:148` (AC4); `web/tests/unit/api-handlers-lab.test.ts:672` (exportação, AC5) | cada entrada vira 2 testes na tabela (AC1/AC2 e AC4); AC6, AC8 e a exportação iteram a lista dentro de um único teste. Nenhum outro arquivo de `web/tests` importa a fixture (`rg`) |

### Estado de hoje, medido

**Base** (`main` em `1d4348e`, worktree, `npm test` da raiz): **2438 testes, 0 falhas, "Piso de cobertura: OK."** (cerca de 80 s). Os dois consumidores: 95 testes, 0 falhas. `lint` e `typecheck` da base: não executados nesta base (rodados nas cópias abaixo, 0 e 0).

**Reescritas plausíveis que passam hoje** (14 entradas; texto exato em "Mutantes"). Coluna "suíte" = `npm test` inteiro; "consumidores" = só os dois arquivos; "não rodado" = `lint`/`typecheck` não executados nesse cenário:

| Id | Onde | Reescrita | Hoje, 14 entradas | `lint` / `typecheck` |
|---|---|---|---|---|
| QA3 | exportação | `Map` montado com `items?.forEach?.((item) => m.set(...))` | viva, suíte 0/2438 | 0 / 0 |
| QA5 | tabela | guarda `items?.some ? items.find(...) : undefined` | viva, suíte 0/2438 | 0 / 0 |
| E1r | exportação | `items?.reduce?.((m, item) => m.set(...), new Map()) ?? new Map()` | viva, suíte 0/2438 | não rodado / 0 |
| E2f | exportação | `new Map(items?.flatMap?.((item) => [[item.parametro, item]]) ?? [])` | viva, consumidores 0/95 | não rodado / 0 |
| E3e | exportação | `items?.every ? new Map(items.map(...)) : new Map()` | viva, consumidores 0/95 | não rodado / 0 |
| T1l | tabela | `items?.findLast?.((item) => item.parametro === key)` | viva, consumidores 0/95 | não rodado / 0 |
| T2i | tabela | `findIndex` com `items[i]` | viva, consumidores 0/95 | não rodado / 0 |
| T3r | tabela | `items?.reduce?.((acc, item) => acc ?? ..., undefined)` | viva, suíte 0/2438 | 0 / **2 (falha no tipo)** |

T3r **não** é uma reescrita que o CI deixaria passar (o `typecheck` a reprova); entra só como mutante extra de suíte. T1l troca `find` por `findLast`, o que muda o resultado se houver dois itens com o mesmo `parametro` (comportamento diferente em dado válido): é um mutante de "fiação", não equivalente, mas não é o refator mais provável; fica como controle de abrangência, não como exigência.

**Reescritas que já morrem hoje** (não são lacuna): `items?.map?.(...)` (M1, 1 falha), `items?.filter?.(...)[0]` (M3, 4), `items?.includes ? ... : ...` (4), `items?.slice?.().find(...)` (4) e `typeof items?.length !== 'undefined' ? items.find(...)` (6), todas medidas nos consumidores. As strings `'x'` e os objetos já na lista as derrubam.

**Com a entrada proposta (desenho B, abaixo), tudo isso morre** e as formas legítimas seguem verdes (consumidores; `*` = também suíte inteira):

| Id | 14 entradas (hoje) | + duas entradas `forEach` e `some` (desenho A) | + 1 entrada com 21 chaves (desenho B) | + 1 entrada gerada de `Array.prototype` (desenho C) |
|---|---|---|---|---|
| total de testes (consumidores) | 95 | 99 | 97 | 97 |
| total de testes (suíte) | 2438 | 2442 (previsto: 2438 + 4, **não rodada**) | **2440\*** | **2440\*** |
| QA3 (`forEach`) | 0 vivo | 1 morto | 1 morto | 1 morto |
| QA5 (`some`) | 0 vivo | 4 morto | 4 morto | 4 morto |
| E1r (`reduce`) | 0 vivo | **0 vivo** | 1 morto (suíte: 1/2440) | 1 morto |
| E2f (`flatMap`) | 0 vivo | **0 vivo** | 1 morto | 1 morto |
| E3e (`every`) | 0 vivo | **0 vivo** | 1 morto | 1 morto |
| T1l (`findLast`) | 0 vivo | **0 vivo** | 4 morto | 4 morto |
| T2i (`findIndex`) | 0 vivo | **0 vivo** | 4 morto | 4 morto |
| T3r (`reduce`, tabela) | 0 vivo | **0 vivo** | 4 morto | 4 morto |
| M1 (`map`, exportação) | 1 morto | 1 morto | 1 morto | 1 morto |
| M3 (`filter`, tabela) | 4 morto | 4 morto | **6** morto | **6** morto |
| L1, L2, L3 (formas legítimas) | verde | verde | verde | verde |
| `lint` / `typecheck` com a fixture | n/a | não rodado | 0 / 0 (suíte 2440, "Piso de cobertura: OK.") | 0 / 0 (suíte 2440, "Piso de cobertura: OK.") |

M3 passa de 4 para 6 falhas porque a entrada nova também tem a chave `filter` (os testes AC1/AC2 e AC4 dela caem, além dos 4 de hoje).

**Cada chave da entrada B é necessária** (medido tirando uma por vez da lista de 21 e rodando o mutante dela, consumidores): sem `forEach`, QA3 volta a viver (0/97); sem `some`, QA5; sem `reduce`, E1r e T3r; sem `flatMap`, E2f; sem `every`, E3e; sem `findLast`, T1l; sem `findIndex`, T2i. Todas 0/97.

## Valor

Fecha o `TEST-RF71-01`: as reescritas sem `Array.isArray` deixam de passar em silêncio, para a família inteira de métodos de lista e não só para os dois do gate (delimitado pelo `@po` na iteração 2: reescritas que chamam um método de `Array.prototype` em `items`, com ou sem guarda pela presença de um ou mais deles; o que fica fora está em "Decisão do `@po` pós-gate, iteração 2"). Nenhum dado é exposto hoje; o ganho é impedir que um refator reintroduza a queda da ficha ou da exportação para dado antigo.

## Comportamento esperado

Nenhuma mudança de comportamento do produto. `FORMATOS_NAO_LISTA` passa de 14 para 15 entradas (desenho B); as 14 de hoje ficam como estão e na mesma ordem (nunca afrouxar teste existente). A entrada nova vai logo depois de `items com chave filter`.

## Desenho

**Alternativas medidas** (colunas da tabela acima):

| | Desenho | Prós | Contras |
|---|---|---|---|
| A | duas entradas `forEach` e `some` (o mínimo do plano), +4 testes | mata QA3 e QA5; padrão já usado nas 14 | **deixa vivas seis reescritas medidas** (`reduce`, `flatMap`, `every`, `findLast`, `findIndex`); o achado volta no próximo gate |
| **B** | **uma entrada com 21 chaves escritas à mão**, +2 testes | mata todas as medidas; lista revisável, igual em qualquer versão do Node; +2 testes só | uma chave esquecida deixa um método vivo (lista explícita); falha de uma reescrita não diz qual chave a derrubou (a mensagem do `TypeError` diz) |
| C | uma entrada com as chaves geradas por `Object.getOwnPropertyNames(Array.prototype)` (só funções, sem `constructor`), +2 testes | cobre métodos novos sozinha | o conteúdo da fixture varia com a versão do Node (local `22.23.5`, CI `22.18.0`); mais difícil de ler; um `toString` como chave próprio estranha mensagens de erro; mesmo resultado medido que B |

**Decisão do `@po` (D1): B com 27 chaves** (as 21 abaixo mais `concat`, `lastIndexOf`, `toReversed`, `toSorted`, `toSpliced` e `with`; critério e medição em "Decisões do `@po`"). O texto do `@sm` a seguir fica como registro; vale a linha do bloco de código e o AC1.

**Recomendação do `@sm`: B**, mais um comentário na fixture dizendo que as chaves são os métodos de leitura de `Array.prototype` e que um método novo se acrescenta à mão (ver D1). As 21 chaves: `find`, `map`, `filter` (repetem as três entradas de hoje; as entradas antigas ficam), `forEach`, `some`, `every`, `reduce`, `reduceRight`, `flatMap`, `flat`, `slice`, `at`, `entries`, `values`, `keys`, `findIndex`, `findLast`, `findLastIndex`, `includes`, `indexOf`, `join`, todas com valor `'x'`.

Em `web/tests/unit/support/laudo-items-nao-lista.ts`, logo depois da linha de `items com chave filter` (`:33`), uma linha nova e o comentário da lista citando a entrada e o critério das chaves ("os métodos de `Array.prototype` que não alteram a lista, fora `toString` e `toLocaleString`; método novo entra à mão"). Linha exata (27 chaves, decisão do `@po`; `lint` 0 e `typecheck` 0 medidos com ela):

```ts
['items com chaves de métodos de lista', { reviewed: true, items: { find: 'x', map: 'x', filter: 'x', forEach: 'x', some: 'x', every: 'x', reduce: 'x', reduceRight: 'x', flatMap: 'x', flat: 'x', slice: 'x', at: 'x', entries: 'x', values: 'x', keys: 'x', findIndex: 'x', findLast: 'x', findLastIndex: 'x', includes: 'x', indexOf: 'x', join: 'x', concat: 'x', lastIndexOf: 'x', toReversed: 'x', toSorted: 'x', toSpliced: 'x', with: 'x' } }],
```

Linha do `@sm` (21 chaves), **substituída** pela de cima, mantida só como registro:

```ts
['items com chaves de métodos de lista', { reviewed: true, items: { find: 'x', map: 'x', filter: 'x', forEach: 'x', some: 'x', every: 'x', reduce: 'x', reduceRight: 'x', flatMap: 'x', flat: 'x', slice: 'x', at: 'x', entries: 'x', values: 'x', keys: 'x', findIndex: 'x', findLast: 'x', findLastIndex: 'x', includes: 'x', indexOf: 'x', join: 'x' } }],
```

Rótulo único, entre aspas simples, sem aspa interna (vira nome de teste). Os dois consumidores não mudam. Esperado literal: a mesma linha de "laudo sem evidência local" que as outras entradas já exigem (`SEM_EVIDENCIA`, `LINHA_CSV_*`).

## Critérios de Aceitação

- **AC1.** `FORMATOS_NAO_LISTA` passa a ter 15 entradas: as 14 de hoje, sem alteração e na mesma ordem, e a nova `items com chaves de métodos de lista`, dentro de `extracao_local` com `reviewed: true`, logo depois de `items com chave filter`, com exatamente estas 27 chaves, todas com valor `'x'` (texto, verdadeiro e não chamável; ver D6 do `@po`): `find`, `map`, `filter`, `forEach`, `some`, `every`, `reduce`, `reduceRight`, `flatMap`, `flat`, `slice`, `at`, `entries`, `values`, `keys`, `findIndex`, `findLast`, `findLastIndex`, `includes`, `indexOf`, `join`, `concat`, `lastIndexOf`, `toReversed`, `toSorted`, `toSpliced`, `with`. Nenhuma outra chave (em especial nem `toString`, `toLocaleString`, `valueOf`, `constructor`, `__proto__` nem métodos que alteram a lista). O comentário da fixture diz o critério das chaves. *(Ajustado pelo `@po`: 21 para 27 chaves.)*
- **AC2.** Com o código de `main` intacto, a suíte inteira passa com a contagem de base **+2** (AC1/AC2 e AC4 da entrada nova; em `1d4348e`, 2438 para 2440; consumidores 95 para 97) e "Piso de cobertura: OK.". A base é medida pelo `@dev` no `main` em que rebasear, antes de mexer na fixture.
- **AC3.** Os mutantes QA3, QA5, E1r, E2f, E3e, T1l, T2i e os do `@po` E4r, T4r, T5s, T6w e T7p (texto exato em "Mutantes") passam hoje sem a entrada nova (verde, `typecheck` 0) e **caem** com ela: QA3 em 1 teste, QA5 em 4, E1r, E2f, E3e e E4r em 1 cada (o de exportação AC5), T1l, T2i, T4r, T5s, T6w e T7p em 4 cada. *(Ajustado pelo `@po`: +5 mutantes.)* O `@dev` repete a medição no fonte real, antes e depois, na **suíte inteira**, e registra falhas/total. T3r entra como extra (4 falhas depois).
- **AC4.** Teste de remoção: sem cada uma das chaves `forEach`, `some`, `reduce`, `flatMap`, `every`, `findLast`, `findIndex`, `toReversed`, `toSorted`, `with` e `toSpliced` (uma por vez, as outras 26 mantidas), o mutante correspondente (QA3, QA5, E1r, E2f, E3e, T1l, T2i, T4r, T5s, T6w, T7p) volta a viver (0 falhas). As outras 16 chaves não têm mutante medido que só elas derrubem (`concat`, `lastIndexOf`, `includes`, `indexOf`, `at`, `slice` também existem em texto e a entrada `items: 'x'` já derruba a guarda por elas); entram pelo critério, não pela necessidade medida. *(Ajustado pelo `@po`: 7 para 11 chaves.)*
- **AC5.** M1 e M3 da `REL-FIX-071` seguem morrendo (1 e 6 falhas, a contagem de M3 sobe de 4 para 6) e as formas legítimas L1, L2 e L3 (texto exato em "Mutantes") seguem verdes (suíte, `lint` e `typecheck`). M2 da `REL-FIX-071` também segue morrendo (1 falha; medido pelo `@po` nos consumidores com a entrada de 27 chaves, 1/97).
- **AC6.** Os testes anteriores seguem verdes (base + 2) e as 14 entradas de hoje seguem na lista, sem alteração, com os mesmos rótulos: `git diff` do arquivo da fixture só acrescenta (linha nova e comentário); nenhuma linha de entrada existente é removida nem editada.
- **AC7.** Os dois testes consumidores não mudam (`git diff` de `lab-evolucao-items-nao-lista.test.ts` e `api-handlers-lab.test.ts` vazio); só `laudo-items-nao-lista.ts` e esta story/gate/linha do plano mudam. Nenhum arquivo de `web/src` muda.
- **AC8.** O esperado dos testes não muda nem é derivado do código: continuam literais (`SEM_EVIDENCIA`, `SEM_EVIDENCIA_COM_UNIDADES`, `LINHA_CSV_*`).
- **AC9.** Dados sintéticos, sem PII, sem UUID real, sem texto de laudo real, sem caminho de storage; **nenhum caractere invisível literal** nos arquivos tocados (varredura por categorias Unicode Cc fora o `\n`, Cf, Zl, Zp, Co e Zs fora o espaço: 0), `x` e nomes de método em ASCII.
- **AC10.** `npm run lint`, `npm run typecheck` e `npm test` verdes da raiz do worktree.

## Mutantes que `@dev` e `@qa` devem matar

Aplicar por troca de texto numa cópia do **repositório inteiro** (`git archive HEAD` + link de `web/node_modules`); a troca deve casar **exatamente uma vez** (o script falha se casar zero ou mais de uma). "Para" substitui o trecho "De" por inteiro. Abreviações: `I` = `result.extracao_local?.items`; `VAZIO` = `new Map<HemogramaKey, NonNullable<ResultadoIA['extracao_local']>['items'][number]>()`.

Trecho "De" da exportação (`route.ts:158-160`, 3 linhas):

```
Array.isArray(result.extracao_local?.items)
      ? new Map(result.extracao_local.items.map((item) => [item.parametro, item]))
      : new Map<HemogramaKey, NonNullable<ResultadoIA['extracao_local']>['items'][number]>()
```

Trecho "De" da tabela (`transform-laudo-data.ts:296-300`, 3 linhas do corpo):

```
return Array.isArray(result.extracao_local?.items)
    ? result.extracao_local.items.find((item) => item.parametro === key)
    : undefined
```

| Id | Arquivo | Para (no lugar do "De" do arquivo) | Hoje (14) | Com B (15) |
|---|---|---|---|---|
| QA3 | `route.ts` | `((): Map<HemogramaKey, NonNullable<ResultadoIA['extracao_local']>['items'][number]> => { const m = VAZIO; I?.forEach?.((item) => m.set(item.parametro, item)); return m })()` | suíte 0/2438, `lint` 0, `tsc` 0 | 1 falha (exportação AC5) |
| E1r | `route.ts` | `I?.reduce?.((m, item) => m.set(item.parametro, item), VAZIO) ?? VAZIO` | suíte 0/2438, `tsc` 0 | 1 falha (suíte 1/2440: o mesmo teste) |
| E2f | `route.ts` | `new Map<HemogramaKey, NonNullable<ResultadoIA['extracao_local']>['items'][number]>(I?.flatMap?.((item) => [[item.parametro, item]]) ?? [])` | consumidores 0/95, `tsc` 0 | 1 falha |
| E3e | `route.ts` | `I?.every ? new Map(I.map((item) => [item.parametro, item])) : VAZIO` | consumidores 0/95, `tsc` 0 | 1 falha |
| QA5 | `transform-laudo-data.ts` | `return I?.some ? I.find((item) => item.parametro === key) : undefined` | suíte 0/2438, `lint` 0, `tsc` 0 | 4 falhas (AC1/AC2 e AC4 da entrada, AC6, AC8) |
| T1l | `transform-laudo-data.ts` | `return I?.findLast?.((item) => item.parametro === key)` | consumidores 0/95, `tsc` 0 | 4 falhas |
| T2i | `transform-laudo-data.ts` | o bloco `findIndex` logo abaixo da tabela | consumidores 0/95, `tsc` 0 | 4 falhas |
| E4r (`@po`) | `route.ts` | `new Map(I?.toReversed?.().map((item) => [item.parametro, item]) ?? [])` | consumidores 0/95, `lint` 0; `tsc` 0 (medido com a entrada de 21) | 1 falha |
| T4r (`@po`) | `transform-laudo-data.ts` | `return I?.toReversed?.().find((item) => item.parametro === key)` | **suíte 0/2438, `lint` 0, `tsc` 0** | 4 falhas (suíte 4/2440) |
| T5s (`@po`) | `transform-laudo-data.ts` | `return I?.toSorted?.().find((item) => item.parametro === key)` | consumidores 0/97 com a entrada de 21, `tsc` 0 | 4 falhas |
| T6w (`@po`) | `transform-laudo-data.ts` | `return I?.with ? I.find((item) => item.parametro === key) : undefined` | consumidores 0/97 com a entrada de 21, `tsc` 0 | 4 falhas |
| T7p (`@po`) | `transform-laudo-data.ts` | `return I?.toSpliced?.(0, 0).find((item) => item.parametro === key)` | consumidores 0/97 com a entrada de 21, `tsc` 0 | 4 falhas |
| T3r (extra) | `transform-laudo-data.ts` | `return I?.reduce?.((acc, item) => acc ?? (item.parametro === key ? item : undefined), undefined)` | suíte 0/2438, `tsc` **2** | 4 falhas |

T2i (o "Para" tem duas linhas, escrito aqui fora da tabela por causa das barras verticais):

```
const i = I?.findIndex?.((item) => item.parametro === key)
  return i === undefined || i < 0 ? undefined : I[i]
```

Em todos, `I` e `VAZIO` são trocados pelo texto completo antes de aplicar. Os falsos "verdes" por troca que não casa são evitados pelo script (casa uma vez).

**Formas legítimas (devem continuar verdes com a entrada nova; medidas nos consumidores, 0/97):**

| Id | Arquivo | Para |
|---|---|---|
| L1 | `route.ts` | `Array.isArray(I) && I.length >= 0\n      ? new Map(I.map((item) => [item.parametro, item]))\n      ` (só o trecho "De" até `: new Map<`, que casa uma vez) |
| L2 | `transform-laudo-data.ts` | `return Array.isArray(I)\n    ? I.filter((item) => item.parametro === key)[0]\n    : undefined` |
| L3 | `route.ts` | `Array.isArray(I)\n      ? new Map(Array.from(I, (item) => [item.parametro, item]))\n      ` (como L1) |

L1 a L3 não foram rodadas na suíte inteira com B (só nos consumidores, 0/97); o `@dev` as roda na suíte (AC5).

## Tarefas

- [x] Ler `.claude/CLAUDE.md`, `web/AGENTS.md`, esta story, o gate da `REL-FIX-071` (`mutations.proprias_do_qa`, `issues`) e os três arquivos de teste citados.
- [x] Rebasear em `main`; cópia `git archive HEAD` do repositório inteiro fora da árvore (`web/node_modules` por link); medir a base (2438 em `1d4348e`), `lint` e `typecheck`; se o `main` tiver mudado `export/route.ts`, `transform-laudo-data.ts` ou a fixture, conferir que os trechos "De" ainda casam uma vez.
- [x] **Vermelho antes (AC3):** aplicar QA3, QA5, E1r, E2f, E3e, T1l, T2i, E4r, T4r, T5s, T6w, T7p (e T3r) ao fonte real (cópia), um por vez, com a fixture de hoje, e ver a suíte verde e `typecheck` 0 (os vivos); guardar falhas/total, `lint` e `typecheck`.
- [x] Acrescentar a entrada (AC1) e ajustar o comentário de `laudo-items-nao-lista.ts`; ver a suíte verde sem mutante (base + 2) (AC2).
- [x] **Vermelho depois (AC3):** reaplicar os mutantes com a fixture nova; ver cair nos testes da tabela acima; registrar falhas/total e o nome do teste.
- [x] Teste de remoção (AC4): tirar cada uma das 11 chaves e confirmar que o mutante correspondente volta a viver; devolver a chave.
- [x] M1, M2, M3 (da `REL-FIX-071`) e L1, L2, L3 (AC5); mutantes antigos com a fixture de 15 (Q2, Q4, E1 da `REL-FIX-043`, ver story): devem seguir morrendo.
- [x] Conferir AC6 a AC9 (`git diff` só acrescenta na fixture; consumidores e `web/src` sem diff; `rg` dos invisíveis; dados sintéticos).
- [x] Rodar da raiz `npm run lint`, `npm run typecheck`, `npm test` (procurar "Piso de cobertura: OK.").
- [x] Marcar as caixas, preencher a File List e o Dev Agent Record (cada mutante com `falhou/total`, `lint`, `typecheck` e o teste que caiu).

**Iteração 2 (pedido do `@po` pós-gate, passos 1 a 6):**

- [x] 1. Cabeça rebaseada `72de336` (sobre o `main` `bbe792c`); trechos "De" de `route.ts` e `transform-laudo-data.ts` casam uma vez.
- [x] 2. Linha do AC11 logo depois de `items com chaves de métodos de lista`; comentário do topo e da lista conforme o AC12; nada mais na fixture, nada em `web/src`, consumidores, `.github` ou `supabase`.
- [x] 3. Medição em cópias `git archive` do repositório inteiro: base sem a entrada de 9, os oito do AC13 antes e depois, as 4 remoções do AC13 e o AC14.
- [x] 4. Gate local da raiz do worktree (`lint`, `typecheck`, `npm test` base + 4 com piso, `check:migrations`) e varredura de invisíveis.
- [x] 5. Story: caixas, File List, Dev Agent Record "Iteração 2", Change Log 0.5, Status Ready for Review.
- [x] 6. Commits locais separados (fixture e story); sem push.

**Iteração 3 (pedido do `@po` pós-gate da iteração 2, passos 1 a 6):**

- [x] 1. A partir da cabeça `c214c5a` (sobre o `main` `bbe792c`); trechos "De" de `route.ts` e `transform-laudo-data.ts` casam uma vez.
- [x] 2. Linha do AC15 logo depois de `items com chaves de métodos que alteram a lista`; os dois textos de comentário do AC16, caractere a caractere; nada mais na fixture, nada em `web/src`, consumidores, `.github` ou `supabase`.
- [x] 3. Medição em cópias `git archive` do repositório inteiro: base sem a entrada de 36, as três do AC17 antes e depois (e as duas com `&&` no `typecheck`), o AC18 inteiro na suíte.
- [x] 4. Gate local da raiz do worktree (`lint`, `typecheck`, `npm test` base + 6 com piso, `check:migrations`) e varredura de invisíveis.
- [x] 5. Story: caixas, File List, Dev Agent Record "Iteração 3", Change Log 0.7, Status Ready for Review.
- [x] 6. Commits locais separados (fixture e story); sem push; link de `node_modules` removido.

## Riscos

| Risco | Probabilidade | Mitigação |
|---|---|---|
| Uma chave esquecida na lista deixa um método vivo | média | AC4 prova a necessidade das 7 chaves medidas; o comentário da fixture manda acrescentar à mão o método novo; ver D1 (alternativa C gera a lista) |
| Chave `toString`, `valueOf`, `constructor` ou `__proto__` na entrada estranha mensagens de erro e o protótipo | baixa | ficam **fora** da lista de 27 (não são métodos de leitura de lista); AC1 fixa as 27 |
| Rótulo repetido ou com aspas quebra o nome do teste | baixa | rótulo único, sem `'` interno |
| Alguém reordena a lista e algum teste dependa da posição | baixa | nenhum consumidor usa índice (todos iteram); inserir depois de `items com chave filter` |
| Linha longa da entrada (cerca de 400 caracteres) fere o `lint` | baixa | medido: `lint` 0 com a linha escrita assim (suíte 2440, cópia) |
| O `main` avança e o trecho "De" deixa de existir letra a letra (falso verde) | baixa | tarefa 2: conferir os trechos depois do rebase; o script falha se não casar exatamente uma vez |
| Cópia só de `web/` falha nos guardrails (leem `docs/` e `supabase/`) | média | medir sempre em cópia do repositório inteiro |
| A entrada com 27 chaves esconde qual método falhou | baixa | o `TypeError` da falha nomeia o método (`... is not a function`) |

## Fora de escopo

- Qualquer mudança em `web/src` (leitura da tabela, exportação, guarda). Os formatos novos não vazam dado; o código de hoje já os trata.
- Reescritas que não chamem método de lista com a chave própria (por exemplo `Object.values(items)` ou `Object.entries(items)`), indexação (`items?.[0]`) e `for ... of`: não medidas; ver "Não conferido".
- Teste-guarda que compare a lista de chaves com `Array.prototype` (quebraria o CI em atualização de Node; ver D1).
- Divergências já aceitas dos gates da `REL-FIX-043` e da `REL-FIX-071` (A03, A05, A12, B06, B09 equivalentes para JSON; QA4 equivalente para JSON).
- E2E da ficha e verificação em produção.

## Não conferido (registro do `@sm`)

- **M2 da `REL-FIX-071`** com a entrada nova: ~~não executado~~ medido pelo `@po` (1/97, consumidores, entrada de 27 chaves).
- **L1, L2, L3 na suíte inteira** com a entrada nova: só consumidores (0/97).
- **`lint`** nos mutantes E1r, E2f, E3e, T1l e T2i: não executado (só `typecheck`).
- **Suíte inteira** para E2f, E3e, T1l e T2i: só consumidores (0/95 hoje e as falhas com B). Os consumidores são os únicos arquivos que importam a fixture, mas os mutantes mexem em `web/src`; um teste de outro arquivo poderia reprovar uma reescrita (mais conservador: nenhum reprovou nos mutantes rodados na suíte, QA3, QA5, E1r e T3r).
- **Alternativa A com a suíte inteira** (2442): previsto, não rodado; só consumidores (99).
- **Reescritas fora da família de métodos** (`Object.values`, `Object.entries`, `items?.[0]`, `for ... of`): não medidas.
- **Existência de laudo real** com `items` em formato de objeto: não verificado (sem credencial de produção).
- **CI e E2E:** não rodaram; as medições são locais, em cópias de `1d4348e`, Node `22.23.5` (CI `22.18.0`). Se a lista de chaves da alternativa C difere entre as duas versões do Node: não medido.
- **CodeRabbit:** sem seção nas stories deste projeto (N/A).

## Invariantes respeitados

1. Sem migration, sem SQL, sem manifesto; nada em `supabase/`.
2. Sem tenancy, sem `service_role`, sem rota nova: só um arquivo de suporte de teste.
3. Calculadoras não homologadas não são tocadas.
4. Nada em produção; sem credenciais.
5. Sem PII: dados sintéticos (`x` e nomes de método).
6. Constitution: Story-Driven (Art. III); No Invention (Art. IV: tudo rastreia à linha B-122 e ao gate `TEST-RF71-01`; os mutantes extras vêm de medição); Quality First (Art. V: `lint`, `typecheck` e `test` verdes).

## Decisões abertas para o `@po` (propostas do `@sm`)

- **D1 (desenho A, B ou C).** Recomendo **B** (uma entrada, 21 chaves à mão, +2 testes): é o menor que mata tudo que foi medido e não muda com a versão do Node. A (as duas entradas do plano) deixa seis reescritas vivas; C cobre método novo sozinha mas torna a fixture dependente do Node. Não proponho teste-guarda de `Array.prototype`.
- **D2 (substituir ou complementar).** Recomendo **complementar**: as entradas `find`, `map` e `filter` ficam (regra de nunca afrouxar teste existente), mesmo que a entrada nova as cubra.
- **D3 (T1l como exigência).** `findLast` troca `find` por outro comportamento em dado válido com `parametro` repetido. Recomendo manter T1l e T2i como exigência do AC3 (matam com a mesma chave, sem custo), mas aceitar do `@po` cortá-los se achar que não são "reescrita plausível".
- **D4 (linha do plano).** A linha B-122 diz "ou ao menos `forEach` e `some`". Com a medição desta story isso não basta; recomendo trocar o texto da linha para "uma entrada com as chaves dos métodos de lista usados em leitura" (mantida a estimativa 0,1 d) e o critério para citar E1r, E2f, E3e, T1l e T2i.
- **D5 (outras famílias).** Reescritas com `Object.values`, `Object.entries`, `items?.[0]` ou `for ... of` não foram medidas; recomendo **não** abrir linha nova sem uma reescrita plausível medida (como a D2 do `@po` na `REL-FIX-071`), e deixar para o próximo gate do `@qa`.

## Texto proposto para o plano (do `@sm`, substituído pelo do `@po` abaixo)

Para o orquestrador, depois do GO do `@po` (6 colunas, 7 barras verticais, sem barra dentro de célula): na linha B-122, trocar a proposta "ou ao menos `forEach` e `some`" por "uma entrada com as 21 chaves dos métodos de lista usados em leitura (`find`, `map`, `filter`, `forEach`, `some`, `every`, `reduce`, `reduceRight`, `flatMap`, `flat`, `slice`, `at`, `entries`, `values`, `keys`, `findIndex`, `findLast`, `findLastIndex`, `includes`, `indexOf`, `join`), +2 testes (2438 para 2440 em `1d4348e`); medido: `forEach`, `some`, `reduce`, `flatMap`, `every`, `findLast` e `findIndex` passam hoje e caem com a entrada". Nada mais na linha muda.

## Validação do `@po`

Validação de 2026-12-12 (Pax), task `validate-next-story.md`, modo YOLO. **GO 9/10.**

**Conferência por execução (não confiei no relato do `@sm`).** Script próprio, fora da árvore: cópia `git archive HEAD` (`d8d8106`, código igual a `1d4348e`) do **repositório inteiro** por cenário, `web/node_modules` por link, troca de texto que falha se o trecho "De" não casar exatamente uma vez (casou uma vez em todos), cópia apagada ao fim de cada cenário; nada ficou no worktree (`git status --short` vazio antes do commit). Node v22.23.5. "Consumidores" = os dois arquivos de teste da fixture; "suíte" = `npm test` da raiz da cópia.

| Cenário | Fixture | Resultado | `lint` / `typecheck` |
|---|---|---|---|
| sem mutante | 15 (27 chaves) | suíte 2440/2440, "Piso de cobertura: OK." | 0 / 0 |
| QA3 | 15 (27) | suíte 1/2440: `GET /api/lab/export [LAB-FIX-012 AC5]` | não executado |
| QA5, T1l, T2i, T3r | 15 (27) | consumidores 4/97 cada | não executado |
| M1, M2, E1r, E2f, E3e | 15 (27) | consumidores 1/97 cada | não executado |
| M3 | 15 (27) | consumidores 6/97 | não executado |
| L1, L2, L3 | 15 (27) | consumidores 0/97 (verdes) | não executado |
| **T4r** (`toReversed`, tabela) | 14 (hoje) | **suíte 0/2438 (viva)** | 0 / 0 |
| E4r (`toReversed`, exportação) | 14 | consumidores 0/95 (viva) | 0 / não executado |
| T4r, T5s, T6w, T7p, E4r | 15 (21, desenho do `@sm`) | consumidores 0/97 cada (**vivas**) | — / 0 cada |
| T4r | 15 (27) | suíte 4/2440: AC1/AC2 e AC4 `[items com chaves de métodos de lista]`, AC6, AC8 | não executado |
| T5s, T6w, T7p | 15 (27) | consumidores 4/97 cada; E4r 1/97 | não executado |
| remoção de `toReversed`, `toSorted`, `with`, `toSpliced` (uma por vez, contra T4r, T5s, T6w, T7p) | 15 (26) | consumidores 0/97 cada (volta a viver) | não executado |

**Ataque ao desenho (reescritas sem `Array.isArray`, medidas contra a entrada de 21 chaves do `@sm`):**

| Reescrita | Resultado | Leitura |
|---|---|---|
| `toReversed`, `toSorted`, `toSpliced`, `with` (T4r, T5s, T7p, T6w, E4r) | vivas | **burla real do desenho de 21**: fechada no escopo (27 chaves, D1) |
| `Object.values(items ?? {}).find(...)` (tabela) / `.map(...)` (exportação) | 3/97 e 1/97 | já morre (`items parecido com lista`), `tsc` 0 |
| `for (const item of items ?? [])` | 18/97 | já morre (`items: 7` não é iterável) |
| `items?.[0] !== undefined ? items.find(...)` | 6/97 | já morre (`items: 'x'`) |
| `items?.[Symbol.iterator] ? [...items].find(...)` | 0/97 (viva) | equivalente para JSON: de JSON só lista e texto são iteráveis, e os caracteres de um texto não têm `parametro`; não é lacuna |
| **`[items ?? []].flat().find(...)`** (tabela), **`new Map([items ?? []].flat().map(...))`** (exportação), `([] as Item[]).concat(items ?? []).find(...)` | **suíte 0/2440 com as 27 chaves, `lint` 0, `typecheck` 0** (as duas primeiras); a de `concat` 0/97 | **outra família** ("embrulhar em lista"): não chama método de `items`, então nenhuma chave a derruba; só cai com uma entrada `items` igual a um item solto (sondado só na cópia: tabela 2/99, exportação 1/99, `concat` 2/99; código de hoje 0/99). Fora do escopo desta story: **linha nova B-129** |

`Object.entries(items)`: não medido (mesmo comportamento de `Object.values` para os formatos da lista, por leitura; não executado).

**Valor `'x'` nas chaves (D6), medido contra QA3 e QA5 com a entrada de 21:**

| Valor | QA3 (`forEach?.()`) | QA5 (guarda `some ?`) | Leitura |
|---|---|---|---|
| `'x'` | 1 | 4 | mata os dois |
| `7`, `true` | 1 | 4 | mesmo efeito de `'x'` |
| `0` | 1 | **0 (viva)** | falso: a guarda pula |
| `null` | **0 (viva)** | **0 (viva)** | `?.` pula `null` e a guarda é falsa |
| função `() => undefined` | **0 (viva)** | **0 (viva)** | chamável: a reescrita roda sem erro; e função não existe em JSON (dado impossível no banco) |

`'x'` fica: verdadeiro, não chamável, representável em JSON e igual às entradas `find`, `map` e `filter` de hoje.

| # | Critério | Resultado | Nota |
|---|---|---|---|
| 1 | Título claro | OK | Diz o que muda e que é só teste |
| 2 | Descrição completa | OK | Linguagem simples, código com linha, medições em `1d4348e` (refeitas por amostra) |
| 3 | ACs testáveis | Parcial | AC1 a AC10 verificáveis, mas a lista de 21 deixava quatro métodos sem chave (burla medida); corrigido pelo `@po` (AC1, AC3, AC4) |
| 4 | Escopo bem definido | OK | Só a fixture; "Fora de escopo" explícito; família "embrulhar em lista" separada na B-129 |
| 5 | Dependências | OK | B-98 (`REL-FIX-071`) Done no `main` |
| 6 | Estimativa | OK | 0,1 d: uma linha, mais mutantes |
| 7 | Valor | OK | Fecha `TEST-RF71-01` para a família inteira de métodos que não alteram a lista |
| 8 | Riscos | OK | Falso verde por "De" que não casa coberto pelo script; chave esquecida coberta pelo critério explícito (D1) |
| 9 | Definition of Done | OK | AC10 (`lint`, `typecheck`, `test`) e AC2 (base + 2, piso) |
| 10 | Alinhamento com plano/épico | OK | Alinhado à B-122; o texto da linha muda (D4) |

Executor `@dev`, gate `@qa`. CodeRabbit: sem seção nas stories deste projeto (N/A). Segurança: sem PII, sem `web/src`, sem banco, sem migration. Sem pergunta para o dono.

**Não conferido pelo `@po`:** `lint` e `typecheck` de E1r, E2f, E3e, T1l, T2i, T5s, T6w, T7p com a fixture de 14 (os de T5s, T6w, T7p foram medidos com a de 21, onde só o `typecheck` rodou); suíte inteira para os mutantes marcados "consumidores"; T5s, T6w e T7p com a fixture de 14 exata (medidos com a de 21, que contém a de 14; a do `@dev` no "antes" é a de 14); remoção das 7 chaves do `@sm` com a lista de 27 (a lógica não muda: cada uma é a única que derruba o seu mutante; medido pelo `@sm` com 21); Q2, Q4 e E1 da `REL-FIX-043`; CI (Node 22.18.0); `Object.entries`.

## Decisões do `@po`

- **D1 → B, com 27 chaves em vez de 21.** `[AUTO-DECISION]` Critério explícito e verificável, no lugar de "métodos usados em leitura": **os métodos de `Array.prototype` que não alteram a lista, fora `toString` e `toLocaleString`** (que `Object.prototype` já tem). Motivo: com as 21 do `@sm`, `toReversed`, `toSorted`, `toSpliced` e `with` seguem vivos (T4r passa a suíte inteira, `lint` e `typecheck`); com 27, todos caem e a contagem não muda (+2). `concat` e `lastIndexOf` entram pelo critério (texto já os tem, a entrada `'x'` derruba a guarda por eles). Métodos que alteram a lista (`push`, `sort`, `reverse`, `splice`, `fill` etc.) ficam fora: uma leitura que altere `resultado_ia` não é refator plausível. A (duas entradas) deixa vivas 11 reescritas medidas; C torna a fixture dependente da versão do Node.
- **D2 → complementar.** As entradas `find`, `map` e `filter` ficam (nunca afrouxar teste existente); custo zero além da redundância.
- **D3 → manter T1l e T2i como exigência** (e os cinco do `@po`). Morrem pela mesma linha, sem custo; T1l não é equivalente (`parametro` repetido muda o resultado).
- **D4 → reescrever a linha B-122** (texto em "Texto proposto para o plano"): a proposta "ou ao menos `forEach` e `some`" não basta (medido).
- **D5 → não abrir linha para `Object.values`, `items?.[0]` e `for...of`** (medidos: já morrem com a lista de hoje) nem para `Object.entries` (não medido; mesmo caminho de `Object.values` por leitura) e `Symbol.iterator` (equivalente para JSON). **Abrir a B-129** para a família "embrulhar em lista" (`[items ?? []].flat()`, `[].concat(items ?? [])`): medida viva com as 27 chaves na suíte inteira, `lint` e `typecheck`, e é outra classe de formato (item solto), fora do título e da B-122.
- **D6 (nova) → valor `'x'` mantido** (tabela acima): `null` e função deixam QA3 e QA5 vivos; `0` deixa QA5 vivo; `7` e `true` equivalem a `'x'`.

## Pendências registradas

- **B-129** (linha nova, texto abaixo): família "embrulhar em lista" sem `Array.isArray`. Diferente das quedas desta story, essas reescritas não lançam: usam o item solto como evidência local (o teste deixa de ver a linha "sem evidência local"; o conteúdo exato da linha errada não foi inspecionado).

## Texto proposto para o plano (`@po`, substitui o do `@sm`)

**B-122**, coluna de descrição: trocar a frase "Proposta: uma entrada com as chaves dos métodos de lista usados em leitura (ou ao menos `forEach` e `some`), medida antes contra M1, M2, M3 e as duas reescritas." por "Proposta (story `REL-FIX-084`, GO 9/10 do `@po`): uma entrada com 27 chaves, os métodos de `Array.prototype` que não alteram a lista, fora `toString` e `toLocaleString`, valor `'x'`, +2 testes (2438 para 2440 em `1d4348e`); medido: além das duas, reescritas com `reduce`, `flatMap`, `every`, `findLast`, `findIndex`, `toReversed`, `toSorted`, `with` e `toSpliced` passam hoje e caem com a entrada; a família `[items ?? []].flat()` fica na B-129." Coluna de critério: trocar "as duas reescritas (`forEach` na exportação, guarda por `some` na tabela) morrem" por "as reescritas medidas na story `REL-FIX-084` (QA3, QA5, E1r, E2f, E3e, E4r, T1l, T2i, T4r, T5s, T6w, T7p) morrem". Responsáveis, dependência e estimativa (0,1 d) não mudam.

**B-129** (linha nova, 6 colunas, 7 barras, sem barra dentro de célula):

| B-129 | Testes da `LAB-FIX-012` (`web/tests/unit/support/laudo-items-nao-lista.ts`, lista `FORMATOS_NAO_LISTA`), achado do `@po` na validação da `REL-FIX-084` (B-122), medido em cópia de `1d4348e`: reescritas da leitura de `extracao_local.items` que embrulham o valor em lista em vez de checar `Array.isArray` (`[items ?? []].flat()` na tabela, `extractLocalEvidence`, e na exportação, `route.ts:158-160`; `[].concat(items ?? [])` na tabela) passam a suíte inteira (0/2440 com a entrada de 27 chaves da B-122), `lint` e `typecheck`, porque nenhum formato da lista é um item solto. Com uma entrada `items` igual a um item solto (`{ parametro: 'creatinina', valor: 2.1, unidade: 'µmol/L', ref_min: null, ref_max: null }`) só na cópia, as três caem (2, 1 e 2 testes nos consumidores) e o código de hoje segue verde (0/99). Não lançam: usam o item solto como evidência local. Só alcançável por dado antigo ou escrita direta no banco; o código de hoje trata certo. Proposta: entrada `items é um item solto` (+2 testes). Só a fixture muda. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-122 | 0,1 d | as três reescritas morrem; mutantes da B-98 e da B-122 seguem morrendo; formas legítimas atrás de `Array.isArray` seguem verdes; testes anteriores verdes (base + 2); `lint`, `typecheck` e `test` verdes |

**Totais esperados:** `npm test` 2438 (base `1d4348e`) para **2440** com a entrada; consumidores 95 para 97. Se o `main` mudar a base, vale base + 2.

## File List (prevista)

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/support/laudo-items-nao-lista.ts` | uma entrada nova (`items com chaves de métodos de lista`) logo depois de `items com chave filter`; comentário do topo e da lista citam a entrada |
| `docs/stories/REL-FIX-084.fixture-items-nao-lista-uma-entrada-com-as-chaves-dos-metodos-de-lista.md` | esta story (checkboxes, File List real, Dev Agent Record, Change Log) |
| `docs/qa/gates/REL-FIX-084-*.yml` | gate do `@qa` (no fim) |

Nenhum arquivo de `web/src` entra; `lab-evolucao-items-nao-lista.test.ts` e `api-handlers-lab.test.ts` não mudam.

## File List

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/support/laudo-items-nao-lista.ts` | iteração 1 (`3950d44`), +8 −0: entrada `items com chaves de métodos de lista` (27 chaves, valor `'x'`) logo depois de `items com chave filter`; 3 linhas no comentário do topo (REL-FIX-084) e 4 no comentário da lista (critério das chaves). Iteração 2 (`7edcab7`), +11 −6: entrada `items com chaves de métodos que alteram a lista` (9 chaves, linha do AC11) logo depois da de 27; as 3 linhas do topo (`Story REL-FIX-084 (B-122)`) viram 4 (citam as duas entradas); das 4 linhas do comentário da lista, a primeira fica e as outras 3 viram 6 (critério das duas famílias, juntas todos os métodos fora `toString` e `toLocaleString`, método novo na entrada da sua família). Iteração 3 (`658db9c`), +10 −5: entrada `items com todas as chaves de métodos de lista` (36 chaves, linha do AC15) logo depois da de 9; as 4 linhas do topo viram as 6 do AC16; a última linha da passagem do AC12 no comentário da lista vira as 3 do AC16. Contra o `main` (`bbe792c`): +18 −0 |
| `docs/stories/REL-FIX-084.fixture-items-nao-lista-uma-entrada-com-as-chaves-dos-metodos-de-lista.md` | status, caixas, File List, Dev Agent Record (iterações 1 e 2), Change Log |

O gate do `@qa` (`docs/qa/gates/REL-FIX-084-*.yml`) fica com o `@qa`.

## Dev Agent Record

**Agente:** `@dev` (Dex), modo YOLO. **Base:** `46db5ac`, já rebaseada sobre o `main` de hoje (`7db5ecb`); os trechos "De" de `route.ts:158-160` e `transform-laudo-data.ts:296-300` casam uma vez nessa base (o `main` mudou só `web/tests/unit/guardrails/dependabot.test.ts` desde `1d4348e` nos caminhos relevantes). **Commits:** `3950d44` (fixture) e o desta story.

**Harness.** Cada cenário numa cópia nova `git archive <ref>` do **repositório inteiro**, fora da árvore (scratchpad), `web/node_modules` por link; "antes" = `46db5ac` (fixture de 14), "depois" = `3950d44` (fixture de 15). Toda troca de texto (mutante e remoção de chave) falha se o trecho "De" não casar exatamente uma vez: casou uma vez em todos os cenários. `I` e `VAZIO` expandidos para o texto completo. Cópia apagada ao fim de cada cenário; nada foi plantado no worktree. Node v22.23.5. Todas as contagens abaixo são da **suíte inteira** (`npm test` da raiz da cópia), não só dos consumidores; "Piso de cobertura: OK." em todos os cenários.

**Base.** Fixture de 14: suíte 0/2440, `lint` 0, `typecheck` 0. Fixture de 15: suíte 0/**2442** (+2: AC1/AC2 e AC4 da entrada nova), `lint` 0, `typecheck` 0. Consumidores no worktree: 95 → 97.

**AC3, vermelho antes e depois** (antes: suíte, `lint` e `typecheck` em todos; depois: suíte):

| Mutante | Antes (14): suíte / `lint` / `typecheck` | Depois (15): falhas/total | Testes que caem |
|---|---|---|---|
| QA3 | 0/2440 (vivo) / 0 / 0 | **1/2442** | `GET /api/lab/export [LAB-FIX-012 AC5]: formatos não-lista de extracao_local exportam o valor como laudo sem evidência, sem aviso nem log` |
| E1r | 0/2440 (vivo) / 0 / 0 | **1/2442** | o mesmo |
| E2f | 0/2440 (vivo) / 0 / 0 | **1/2442** | o mesmo |
| E3e | 0/2440 (vivo) / 0 / 0 | **1/2442** | o mesmo |
| E4r | 0/2440 (vivo) / 0 / 0 | **1/2442** | o mesmo |
| QA5 | 0/2440 (vivo) / 0 / 0 | **4/2442** | `AC1/AC2 [items com chaves de métodos de lista]`, `AC4 [items com chaves de métodos de lista]`, `AC6`, `AC8` |
| T1l | 0/2440 (vivo) / 0 / 0 | **4/2442** | os mesmos 4 |
| T2i | 0/2440 (vivo) / 0 / 0 | **4/2442** | os mesmos 4 |
| T4r | 0/2440 (vivo) / 0 / 0 | **4/2442** | os mesmos 4 |
| T5s | 0/2440 (vivo) / 0 / 0 | **4/2442** | os mesmos 4 |
| T6w | 0/2440 (vivo) / 0 / 0 | **4/2442** | os mesmos 4 |
| T7p | 0/2440 (vivo) / 0 / 0 | **4/2442** | os mesmos 4 |
| T3r (extra) | 0/2440 / 0 / **1 erro** (TS2769, código de saída 2) | 4/2442 | os mesmos 4 |

Todas as contagens batem com o AC3. `lint` e `typecheck` de E1r, E2f, E3e, T1l, T2i, T5s, T6w e T7p (não conferidos pelo `@po`) agora medidos com a fixture de 14: 0 e 0, ou seja, são burlas plausíveis (o CI as deixaria passar). T3r segue reprovado pelo `typecheck` e não conta como burla plausível; o "2" da tabela do `@sm` é o código de saída do `tsc` (1 erro).

**AC4, remoção de chave** (fixture de 15 sem uma chave, as outras 26 mantidas, com o mutante correspondente; suíte): `forEach`+QA3, `some`+QA5, `reduce`+E1r, `flatMap`+E2f, `every`+E3e, `findLast`+T1l, `findIndex`+T2i, `toReversed`+T4r, `toSorted`+T5s, `with`+T6w, `toSpliced`+T7p: **0/2442 cada** (o mutante volta a viver). Cada uma das 11 chaves é necessária.

**AC5, mutantes antigos e formas legítimas** (fixture de 15, suíte):

| Cenário | Falhas/total | Testes que caem | `lint` / `typecheck` |
|---|---|---|---|
| M1 (`REL-FIX-071`) | 1/2442 | exportação AC5 (o mesmo de QA3) | não executado |
| M2 (`REL-FIX-071`) | 1/2442 | o mesmo | não executado |
| M3 (`REL-FIX-071`) | **6/2442** | `AC1/AC2` e `AC4` de `[items com chave filter]` e de `[items com chaves de métodos de lista]`, `AC6`, `AC8` | não executado |
| Q2 (`REL-FIX-043`) | **6/2442** | `AC1/AC2` e `AC4` de `[items com chave find]` e de `[items com chaves de métodos de lista]`, `AC6`, `AC8` | não executado |
| Q4 (`REL-FIX-043`) | 2/2442 | `AC1/AC2 [items parecido com lista]`, `AC6` | não executado |
| E1 (`REL-FIX-043`) | 1/2442 | exportação AC5 | não executado |
| L1 | 0/2442 (verde) | — | 0 / 0 |
| L2 | 0/2442 (verde) | — | 0 / 0 |
| L3 | 0/2442 (verde) | — | 0 / 0 |

Q2 sobe de 4 para 6 falhas pelo mesmo motivo de M3 (a entrada nova também tem a chave `find`); seguem morrendo.

**AC1, AC6 a AC9.** Linha da fixture idêntica, caractere a caractere, à do bloco de código do AC1 (27 chaves, na ordem do AC1, nenhuma repetida, nenhuma fora da lista). `git diff 46db5ac 3950d44`: só `laudo-items-nao-lista.ts`, +8 −0 (nenhuma linha removida ou editada; as 14 entradas intactas e na mesma ordem). `web/src`, `lab-evolucao-items-nao-lista.test.ts`, `api-handlers-lab.test.ts`, `.github/` e `supabase/` sem diff. Esperados literais intactos. Varredura Unicode (Cc fora `\n`, Cf, Zl, Zp, Co, Zs fora o espaço) na fixture e nesta story: 0; o `µ` da fixture segue U+00B5 (nenhum U+03BC). Dados sintéticos (`'x'` e nomes de método em ASCII).

**Gate local (raiz do worktree, `3950d44` + esta story):** `npm run lint` 0, `npm run typecheck` 0, `npm test` **2442/2442** (base de hoje 2440 + 2), "Piso de cobertura: OK.", `npm run check:migrations` PASS (45 arquivos ativos).

**Desvios da story:** nenhum no código. Base de hoje 2440 (não 2438 de `1d4348e`); o alvo segue base + 2. Execução interrompida por limite de uso no meio do teste de remoção; retomada de `sem-every`, com uma cópia órfã (fora da árvore) apagada e o worktree conferido limpo.

**Não conferido:** CI (Node 22.18.0) e E2E; CodeRabbit (sem seção nas stories deste projeto; a skill pede WSL); `lint`/`typecheck` dos cenários "depois" e de M1 a M3, Q2, Q4, E1 (só suíte; o código de produção mutado é o mesmo do "antes", onde os da story foram medidos); remoção das 16 chaves sem mutante próprio (fora do AC4); família "embrulhar em lista" (B-129) e `Object.entries`; existência de laudo real nesses formatos (sem credencial de produção).

### Iteração 2

**Agente:** `@dev` (Dex), modo YOLO, a partir da decisão do `@po` pós-gate. **Base:** cabeça `72de336`, rebaseada sobre o `main` `bbe792c` (suíte do `main` 2449; com a entrada de 27, 2451). Trechos "De" de `route.ts` e `transform-laudo-data.ts` casam uma vez. **Commits:** `7edcab7` (fixture) e o desta story. O alvo do AC2 revisto (base + 4) é **2453** nesta base (a story citava 2448 em `1097db7`).

**Harness.** Adaptado do `qa-b122/scripts/qa.py` do `@qa` (mesmo texto dos mutantes, das remoções e das formas legítimas; só muda o diretório de saída, T3r acrescentado e o link de `node_modules` desfeito antes de apagar a cópia). Cada cenário numa cópia nova `git archive <ref>` do **repositório inteiro**, fora da árvore, `web/node_modules` por link; toda troca falha se o trecho "De" não casar exatamente uma vez (casou uma vez em todos os 52 cenários). "Antes" = `72de336` (fixture de 15), "depois" = `7edcab7` (fixture de 16). Todas as contagens são da **suíte inteira** (`npm test` da raiz da cópia); "Piso de cobertura: OK." em todos. Node v22.23.5. Nada plantado no worktree.

**Base.** Fixture de 15 (`72de336`): suíte 0/2451, `lint` 0, `typecheck` 0. Fixture de 16 (`7edcab7`): suíte 0/**2453** (+2: `AC1/AC2` e `AC4 [items com chaves de métodos que alteram a lista]`), `lint` 0, `typecheck` 0.

**AC13, as oito reescritas do TEST-RF84-01** (texto da tabela da decisão do `@po`):

| Id | Antes (15): suíte / `lint` / `typecheck` | Depois (16): falhas/total | Testes que caem (`TypeError`) |
|---|---|---|---|
| ATsort | 0/2451 (viva) / 0 / 0 | **4/2453** | `AC1/AC2` e `AC4 [items com chaves de métodos que alteram a lista]`, `AC6`, `AC8` (`items?.sort is not a function`) |
| ATrev | 0/2451 (viva) / 0 / 0 | **4/2453** | os mesmos 4 (`items?.reverse is not a function`) |
| ATpush | 0/2451 (viva) / 0 / 0 | **4/2453** | os mesmos 4 (`items.find is not a function`) |
| ATsortg | 0/2451 (viva) / 0 / 0 | **4/2453** | os mesmos 4 (`items.find is not a function`) |
| AEsort | 0/2451 (viva) / 0 / 0 | **1/2453** | `GET /api/lab/export [LAB-FIX-012 AC5]` (`items?.sort is not a function`) |
| AErev | 0/2451 (viva) / 0 / 0 | **1/2453** | o mesmo (`items?.reverse is not a function`) |
| AEspl | 0/2451 (viva) / 0 / 0 | **1/2453** | o mesmo (`items?.splice is not a function`) |
| AEpush | 0/2451 (viva) / 0 / 0 | **1/2453** | o mesmo (`items.map is not a function`) |

**AC13, remoção** (fixture de 16 sem uma chave da entrada de 9, as outras 8 mantidas, com a reescrita correspondente; suíte): sem `push` + ATpush, sem `sort` + ATsort, sem `reverse` + ATrev, sem `splice` + AEspl: **0/2453 cada** (a reescrita volta a viver).

**AC14** (fixture de 16, suíte):

| Cenário | Falhas/total | Testes que caem | `lint` / `typecheck` |
|---|---|---|---|
| QA3, E1r, E2f, E3e, E4r | 1/2453 cada | `GET /api/lab/export [LAB-FIX-012 AC5]` | não executado |
| QA5, T1l, T2i, T4r, T5s, T6w, T7p | 4/2453 cada | `AC1/AC2` e `AC4 [items com chaves de métodos de lista]`, `AC6`, `AC8` | não executado |
| M1, M2 (`REL-FIX-071`) | 1/2453 cada | exportação AC5 | não executado |
| M3 (`REL-FIX-071`) | 6/2453 | `AC1/AC2` e `AC4` de `[items com chave filter]` e de `[items com chaves de métodos de lista]`, `AC6`, `AC8` | não executado |
| Q2 (`REL-FIX-043`) | 6/2453 | `AC1/AC2` e `AC4` de `[items com chave find]` e de `[items com chaves de métodos de lista]`, `AC6`, `AC8` | não executado |
| Q4 (`REL-FIX-043`) | 2/2453 | `AC1/AC2 [items parecido com lista]`, `AC6` | não executado |
| E1 (`REL-FIX-043`) | 1/2453 | exportação AC5 | não executado |
| L1, L2, L3 | 0/2453 cada (verdes) | — | 0 / 0 |
| ATinst, ATjson, ATtypeof, ATotos, ATctor, AEjson, AEinst, AEtypeof (INFO-RF84-01) | 0/2453 cada (verdes) | — | 0 / 0 |

As contagens dos 12 mutantes do AC3 e de M1 a M3, Q2, Q4, E1 são as mesmas da iteração 1 (a entrada de 9 não tem chave de método que não altera a lista, então não acrescenta falha a eles).

**AC11, AC12, AC6 a AC9.** 16 entradas; as 15 anteriores intactas e na mesma ordem; a linha nova é igual, caractere a caractere, à do bloco do AC11 (com o recuo de 2 espaços) e fica entre `items com chaves de métodos de lista` e `extracao_local: 'x'`. `git diff 72de336 7edcab7`: só a fixture, +11 −6; as 6 linhas removidas são só das duas passagens de comentário do AC12 (3 do topo e 3 da lista); nenhuma linha de entrada removida ou editada. `git diff bbe792c 7edcab7` da fixture: +13 −0. `web/src`, `lab-evolucao-items-nao-lista.test.ts`, `api-handlers-lab.test.ts`, `.github/` e `supabase/` sem diff contra o `main`. Esperados literais intactos. Varredura Unicode (Cc fora `\n`, Cf, Zl, Zp, Co, Zs fora o espaço) na fixture e nesta story: 0; o `µ` da fixture segue U+00B5. Dados sintéticos (`'x'` e nomes de método em ASCII).

**Gate local (raiz do worktree, `7edcab7`, `web/node_modules` por link temporário, removido ao fim):** `npm run lint` 0, `npm run typecheck` 0, `npm test` **2453/2453** (base do `main` 2449 + 4), "Piso de cobertura: OK.", `npm run check:migrations` PASS (45 arquivos ativos). `git status --short` vazio ao fim.

**Desvios:** nenhum no código. A base de contagem é a do `main` de hoje (2449, alvo 2453), não 2444/2448 de `1097db7`.

**Não conferido:** CI (Node 22.18.0) e E2E; CodeRabbit (sem WSL); `lint`/`typecheck` dos cenários "depois" dos mutantes (só suíte; o código de produção mutado é o mesmo do "antes"); remoção de `copyWithin`, `fill`, `pop`, `shift` e `unshift` (entram pelo critério, sem reescrita medida); T3r e as remoções do AC4 não refeitas nesta iteração; reescrita com `ATspl` (`splice` na tabela, já morta antes pelo gate); família B-129; laudo real nesses formatos (sem credencial de produção).

### Iteração 3

**Agente:** `@dev` (Dex), modo YOLO, a partir da decisão do `@po` pós-gate da iteração 2. **Base:** cabeça `c214c5a` sobre o `main` `bbe792c` (suíte do `main` 2449; com as entradas de 27 e 9, 2453). Trechos "De" de `route.ts` e `transform-laudo-data.ts` casam uma vez. **Commits:** `658db9c` (fixture) e o desta story.

**Harness.** O da iteração 2, com as reescritas `C2*` e `B129*` copiadas sem mudança de `qa-b122/scripts/qa.py`. Cópia nova `git archive <ref>` do **repositório inteiro** por cenário, fora da árvore, `web/node_modules` por link desfeito no fim; toda troca casou exatamente uma vez nos 53 cenários. "Antes" = `c214c5a` (fixture de 16), "depois" = `658db9c` (fixture de 17). Contagens da **suíte inteira** (`npm test` da raiz da cópia), "Piso de cobertura: OK." em todos; **nenhum cenário foi amostrado só nos consumidores**. Node v22.23.5. O lote "depois" foi interrompido uma vez por limite de tempo do processo em segundo plano; as duas cópias órfãs (AEsort, AErev) foram apagadas (link desfeito antes) e os cenários não concluídos rodaram de novo do zero. Nada plantado no worktree.

**Base.** Fixture de 16 (`c214c5a`): suíte 0/2453, `lint` 0, `typecheck` 0. Fixture de 17 (`658db9c`): suíte 0/**2455** (+2: `AC1/AC2` e `AC4 [items com todas as chaves de métodos de lista]`), `lint` 0, `typecheck` 0; consumidores 0/101 no worktree.

**AC17, as três reescritas do TEST-RF84-02:**

| Id | Antes (16): suíte / `lint` / `typecheck` | Depois (17): falhas/total | Testes que caem |
|---|---|---|---|
| C2Tpushopt | 0/2453 (viva) / 0 / 0 | **4/2455** | `AC1/AC2` e `AC4 [items com todas as chaves de métodos de lista]`, `AC6`, `AC8` |
| C2Tinpush | 0/2453 (viva) / 0 / 0 | **4/2455** | os mesmos 4 |
| C2Epushopt | 0/2453 (viva) / 0 / 0 | **1/2455** | `GET /api/lab/export [LAB-FIX-012 AC5]` |
| C2Tfindpush | `typecheck` código 2, TS2774 | `typecheck` código 2, TS2774 | sem suíte (AC17) |
| C2Emappush | `typecheck` código 2, TS2774 | `typecheck` código 2, TS2774 | sem suíte (AC17) |

(O resumo do harness conta "erros=0" nesses dois porque o padrão de contagem herdado não casa a linha; o log de cada um mostra `error TS2774` em `transform-laudo-data.ts(297,48)` e `route.ts(158,64)`.)

**AC18** (fixture de 17, suíte):

| Cenário | Falhas/total | Testes que caem | `lint` / `typecheck` |
|---|---|---|---|
| QA3, E1r, E2f, E3e, E4r (AC3) | 1/2455 cada | `GET /api/lab/export [LAB-FIX-012 AC5]` | não executado |
| QA5, T1l, T2i, T4r, T5s, T6w, T7p (AC3) | **6/2455** cada | `AC1/AC2` e `AC4` de `[items com chaves de métodos de lista]` e de `[items com todas as chaves de métodos de lista]`, `AC6`, `AC8` | não executado |
| ATsort, ATrev, ATpush, ATsortg (AC13) | **6/2455** cada | `AC1/AC2` e `AC4` de `[items com chaves de métodos que alteram a lista]` e de `[items com todas as chaves de métodos de lista]`, `AC6`, `AC8` | não executado |
| AEsort, AErev, AEspl, AEpush (AC13) | 1/2455 cada | exportação AC5 | não executado |
| M1, M2 (`REL-FIX-071`) | 1/2455 cada | exportação AC5 | não executado |
| M3 (`REL-FIX-071`) | **8/2455** | `AC1/AC2` e `AC4` de `[items com chave filter]`, `[items com chaves de métodos de lista]` e `[items com todas as chaves de métodos de lista]`, `AC6`, `AC8` | não executado |
| Q2 (`REL-FIX-043`) | **8/2455** | os mesmos de M3, com `[items com chave find]` no lugar de `[items com chave filter]` | não executado |
| Q4 (`REL-FIX-043`) | 2/2455 | `AC1/AC2 [items parecido com lista]`, `AC6` | não executado |
| E1 (`REL-FIX-043`) | 1/2455 | exportação AC5 | não executado |
| L1, L2, L3 | 0/2455 cada (verdes) | — | 0 / 0 |
| ATinst, ATjson, ATtypeof, ATotos, ATctor, AEjson, AEinst, AEtypeof, C2Tfindcall, C2Tsymiter (equivalentes para JSON) | 0/2455 cada (verdes) | — | 0 / 0 |
| B129T, B129E (`[items ?? []].flat()`, B-129 segue aberta) | 0/2455 cada (verdes) | — | 0 / 0 |

Os mutantes da tabela sobem de 4 para 6 falhas e M3/Q2 de 6 para 8 porque a entrada de 36 também tem a chave que os derruba (mais `AC1/AC2` e `AC4` dela); os da exportação seguem em 1 (um teste itera todos os formatos). Todos continuam morrendo.

**AC15, AC16, AC6 a AC9.** 17 entradas; as 16 anteriores intactas e na mesma ordem; a linha nova é igual, caractere a caractere, à do bloco do AC15 (recuo de 2 espaços), entre a entrada de 9 e `extracao_local: 'x'`; suas 36 chaves são, na ordem, as 27 seguidas das 9, sem repetição. Os dois blocos de comentário do AC16 estão na fixture caractere a caractere. `git diff c214c5a 658db9c`: só a fixture, +10 −5 (as 5 removidas: as 4 linhas do topo e a última da passagem do AC12). `git diff bbe792c 658db9c` da fixture: +18 −0. `web/src`, `lab-evolucao-items-nao-lista.test.ts`, `api-handlers-lab.test.ts`, `.github/` e `supabase/` sem diff contra o `main`. Esperados literais intactos. Varredura Unicode (Cc fora `\n`, Cf, Zl, Zp, Co, Zs fora o espaço) na fixture e nesta story: 0; `µ` U+00B5.

**Gate local (raiz do worktree, `658db9c`, `web/node_modules` por link temporário, removido ao fim):** `npm run lint` 0, `npm run typecheck` 0, `npm test` **2455/2455** (base do `main` 2449 + 6), "Piso de cobertura: OK.", `npm run check:migrations` PASS (45 arquivos ativos). `git status --short` vazio ao fim.

**Desvios:** nenhum.

**Não conferido:** CI (Node 22.18.0) e E2E; CodeRabbit (sem WSL); `lint`/`typecheck` dos cenários "depois" dos mutantes (só suíte; o código mutado é o mesmo já medido antes); remoção de chave na entrada de 36 (não pedida); T3r; laudo real nesses formatos (sem credencial de produção).

## Validação do `@sm` (`story-draft-checklist`)

| Seção | Resultado | Nota |
|---|---|---|
| 1. Objetivo e contexto | OK | Problema em linguagem simples e no código; valor; dependência B-98 |
| 2. Orientação técnica | OK | Arquivos e linhas medidos em `1d4348e`; texto exato dos mutantes e das formas legítimas; desenho com trecho e alternativas medidas |
| 3. Referências | OK | Gate da `REL-FIX-071`, linha B-122 e testes com linha |
| 4. Autocontida | OK | Medições com números; limites e não conferido declarados |
| 5. Testes | OK | AC1 a AC10 testáveis; mutantes com antes e depois; remoção isolada; formas legítimas |
| 6. CodeRabbit | N/A | Sem seção de CodeRabbit nas stories deste projeto; só teste |

Resultado: **GO para o `@po`**, com D1 a D5 abertas. Olhar primeiro: D1 (o desenho A do plano deixa seis reescritas vivas).

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-12 | 0.1 | Story criada em Draft a partir da linha B-122 e do gate da `REL-FIX-071`; base 2438 em `1d4348e`; QA3 e QA5 reproduzidos vivos (suíte, `lint`, `typecheck`); seis reescritas a mais medidas vivas com `forEach` e `some` na lista; desenho B (uma entrada, 21 chaves) mata todas; necessidade de cada chave medida | `@sm` (River) |
| 2026-12-12 | 0.2 | Validada pelo `@po` (Pax): **GO 9/10**, Draft → Ready. D1 B com 27 chaves (burla medida com 21: `toReversed`, `toSorted`, `toSpliced`, `with`); D2 complementar; D3 T1l e T2i mantidos; D4 linha B-122 reescrita; D5 sem linha para `Object.values`/`[0]`/`for...of` (já morrem), linha nova B-129 para `[items ?? []].flat()`; D6 valor `'x'` mantido (medido contra `null`, `0`, `7`, `true` e função). AC1, AC3, AC4 e AC5 ajustados; +5 mutantes (E4r, T4r, T5s, T6w, T7p); base 2438, esperado 2440 | `@po` (Pax) |
| 2026-12-12 | 0.3 | Implementada (`3950d44`): entrada de 27 chaves e comentário com o critério; base de hoje 2440 → 2442, "Piso de cobertura: OK."; 12 mutantes vivos antes (suíte, `lint` 0, `typecheck` 0) e mortos depois (1 ou 4 falhas, suíte); remoção das 11 chaves devolve cada mutante à vida; M1 a M3, Q2, Q4, E1 morrem; L1 a L3 verdes. Ready → Ready for Review | `@dev` (Dex) |
| 2026-12-12 | 0.4 | Decisão do `@po` pós-gate (CONCERNS): **iteração 2 do `@dev`**. TEST-RF84-01 deixa falsas frases da story (Valor, motivo da D1) e do comentário da fixture; D1 revista (entrada separada com as 9 chaves que alteram a lista); AC11 a AC14 novos, AC2 e AC6 ajustados para base + 4; INFO-RF84-01 e INFO-RF84-02 aceitos; B-129 sem mudança; sem B-131. Ready for Review → InProgress | `@po` (Pax) |
| 2026-12-12 | 0.5 | Iteração 2 implementada (`7edcab7`): entrada `items com chaves de métodos que alteram a lista` (9 chaves, AC11) e comentários do AC12; base de hoje 2451 (`main` 2449 + 2) → 2453, "Piso de cobertura: OK."; as oito reescritas do TEST-RF84-01 vivas antes (suíte, `lint` 0, `typecheck` 0) e mortas depois (4 ou 1 falhas, suíte); remoção de `push`, `sort`, `reverse` e `splice` devolve cada uma à vida; AC14 verde (12 mutantes do AC3, M1 a M3, Q2, Q4, E1 morrem; L1 a L3 e as 8 equivalentes para JSON verdes). InProgress → Ready for Review | `@dev` (Dex) |
| 2026-12-12 | 0.6 | Decisão do `@po` pós-gate, iteração 2 (CONCERNS): **iteração 3 do `@dev`**. TEST-RF84-02 deixa falsas a frase do comentário do topo da fixture e a do "Valor"; entrada única com as 36 chaves (AC15) e comentário do topo reescrito com afirmação que a entrada garante por construção (AC16); AC17 e AC18 novos; AC2 e AC6 para base + 6; "Valor" delimitado pelo `@po`; regra de parada para o gate 3; sem B-131. Ready for Review → InProgress | `@po` (Pax) |
| 2026-12-12 | 0.7 | Iteração 3 implementada (`658db9c`): entrada `items com todas as chaves de métodos de lista` (36 chaves, AC15) e comentários do AC16; base 2453 → 2455 (`main` 2449 + 6), "Piso de cobertura: OK."; as três reescritas do TEST-RF84-02 vivas antes (suíte, `lint` 0, `typecheck` 0) e mortas depois (4, 4 e 1 falhas, suíte); as duas com `&&` seguem reprovadas pelo `typecheck` (TS2774); AC18 verde na suíte (mutantes antigos e as oito da iteração 2 morrem; L1 a L3, equivalentes para JSON e B-129 verdes com `lint` 0 e `typecheck` 0). InProgress → Ready for Review | `@dev` (Dex) |
| 2026-12-13 | 0.8 | Decisão do `@po` pós-gate, iteração 3 (CONCERNS): **mesclar como está**. Frase do topo lida como "método lido de `items`" (empréstimo de `Array.prototype` fora dela; try/catch equivalente); TEST-RF84-03 na B-131 com a troca de redação obrigatória; B-129 sem mudança; `impl.txt` com a data da implementação corrigida (2026-12-12). Status mantido em Ready for Review | `@po` (Pax) |
| 2026-12-13 | orquestrador (`@devops`) | PR #157 mesclado (`39552e2`); CI do PR: run `49045497854` (`pull_request`, cabeça `8787759`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2455 testes, "Piso de cobertura: OK."; "E2E Public" 226 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `49046369859` (`push`, `39552e2`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 2455 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped; Vercel: deployment de Production `8504577173` success (00:34 UTC) no commit. Plano atualizado (B-122 concluída; linhas novas B-129 e B-131); anotação de fechamento no gate da REL-FIX-071; Status: Ready for Review → Done |

## QA Results

### Iteração 3

**Revisão de 2026-12-13, Quinn (`@qa`). Veredito: CONCERNS, não bloqueante; nenhum achado da categoria "volta para a story" (regra de parada do `@po`).** Gate: `docs/qa/gates/REL-FIX-084-fixture-items-nao-lista-uma-entrada-com-as-chaves-dos-metodos-de-lista.yml` (`iteration: 3`; iterações 1 e 2 preservadas no arquivo). Cabeça `47bceac`, base `bbe792c` (suíte do `main` 2449). Status mantido em Ready for Review.

**Como foi conferido:** o harness próprio do `@qa` (`qa-b122/scripts/qa.py`), "antes" = `188eaab` (16 entradas), "depois" = `47bceac` (17). Node v22.23.5. Nada plantado no worktree; o link de `node_modules` do gate local foi removido.

| Ponto | Resultado |
|---|---|
| AC15 | linha igual, caractere a caractere, à do `@po`; 36 chaves únicas = as 27 seguidas das 9, na mesma ordem; 17 entradas, as 16 anteriores intactas e na ordem |
| AC16 | os dois textos do `@po` no arquivo, caractere a caractere; nenhuma outra linha de comentário muda (diff da fixture entre iterações +10 −5, só essas passagens) |
| AC17 | as três do TEST-RF84-02: antes suíte 0/2453, `lint` 0, `typecheck` 0 (vivas); depois 4, 4 e 1 de 2455. As duas com `&&` seguem TS2774 |
| AC18 | mortos na suíte: QA3 1, T4r 6, ATpush 6, AEspl 1, M1 1, Q2 8, E1 1 (T4r, ATpush e Q2 sobem porque a entrada de 36 tem `toReversed`, `push` e `find`). Verdes: L1 a L3, `typeof … === 'function'` e `find?.call?.` (suíte, `lint` 0, `typecheck` 0); `Symbol.iterator` e os dois da B-129 (suíte); as outras equivalentes nos consumidores |
| Gate local | `lint` 0, `typecheck` 0, `npm test` **2455/2455** (2449 + 6), "Piso de cobertura: OK.", `check:migrations` PASS; fixture +18 −0 contra o `main`; `web/src`, consumidores, `.github` e `supabase` sem diff; 0 caractere invisível |

**Ataque à frase do topo e ao "Valor", com a categoria de cada caso:**

- **Volta para a story:** nenhuma. Toda reescrita medida que lê o método de `items` e o chama, com ou sem guarda por presença, cai com a entrada de 36. Também caem a guarda por ausência `!items?.push ? undefined : items.find(…)` (6), `items?.find !== undefined ?` (8) e o `try/catch` na tabela (AC7).
- **Cobertura (TEST-RF84-03, low, linha nova B-131):** a guarda por presença com o método emprestado de `Array.prototype`: `items?.find ? Array.prototype.find.call(items, …) : undefined`, a mesma com `'push' in items` e `items?.map ? new Map(Array.prototype.map.call(items, …)) : new Map()`. Passam a suíte (0/2455), `lint` e `typecheck`. Não lançam, mas leem como lista um objeto com chave de método, `length` e índices (o vazamento do Q4). Ficam fora da frase porque o método não é lido de `items`. Uma entrada `{ find: 'x', map: 'x', push: 'x', length: 1, 0: item }`, posta só na cópia, mata as três.
- **Equivalentes (inofensivas):** o `try/catch` em volta de `items?.map?.(…)` na exportação (a guarda `isStoredResultadoIA` já descarta item malformado, então o resultado é sempre o do código) e a guarda por ausência com `Object.hasOwn`. Ao pé da letra, o `try/catch` e o empréstimo tocam a palavra "chamam … em `items`". Registrado como INFO-RF84-03, para o `@po` decidir a leitura: sem mudança de texto, o `@qa` considera a frase verdadeira.
- **B-129:** segue viva, como a linha diz.

**Condições:** COND-RF84-01 (CI do PR com a base do `main` + 6 e piso OK) e COND-RF84-02 (rebase e gate local refeito). **Não executado:** CI e Node 22.18.0; parte do AC18 só nos consumidores; a sonda só nos consumidores; remoção de chave na entrada de 36; E2E; CodeRabbit.

### Iteração 2

**Revisão de 2026-12-12, Quinn (`@qa`). Veredito: CONCERNS, não bloqueante.** Gate: `docs/qa/gates/REL-FIX-084-fixture-items-nao-lista-uma-entrada-com-as-chaves-dos-metodos-de-lista.yml` (`iteration: 2`). Cabeça `275ada1`, base `bbe792c` (o `main` em `a5bd60c` só mudou documentação; suíte 2449 nos dois). Status mantido em Ready for Review.

**Como foi conferido:** o mesmo harness próprio da iteração 1 (`qa-b122/scripts/qa.py`), com os cenários novos; "antes" = `72de336` (15 entradas), "depois" = `275ada1` (16). Node v22.23.5. Nada plantado no worktree; o link de `node_modules` do gate local foi removido.

| Ponto | Resultado |
|---|---|
| AC11 | linha nova igual, caractere a caractere, à da decisão do `@po`; 16 entradas, as 15 anteriores intactas e na ordem; as 9 chaves não repetem nenhuma das 27, e as duas entradas juntas são os 36 métodos de `Array.prototype` fora `toString` e `toLocaleString` |
| AC12 | cumprido; as 6 linhas removidas são só das duas passagens de comentário. Ressalva: o comentário do topo ("… `push`, `sort`, `reverse`, `splice` etc. … não passam em silêncio") é largo para as reescritas do TEST-RF84-02 |
| AC13 | as oito do TEST-RF84-01: antes suíte 0/2451, `lint` 0, `typecheck` 0 (vivas); depois 4/2453 (tabela) e 1/2453 (exportação). Sem `push`, `sort`, `reverse` ou `splice`: 0/2453 (vivas de novo). Além do pedido: guardas por `pop`, `shift`, `unshift`, `fill` e `copyWithin` vivas antes, mortas depois e vivas sem a própria chave (consumidores) |
| AC14 | QA5 4, E4r 1, M3 6, Q4 2 (suíte); os outros mutantes antigos com as mesmas contagens antes e depois (consumidores); L1 a L3, `instanceof` e `JSON.stringify` verdes na suíte com `lint` 0 e `typecheck` 0; as outras equivalentes verdes nos consumidores |
| Gate local | `lint` 0, `typecheck` 0, `npm test` **2453/2453** (2449 + 4), "Piso de cobertura: OK.", `check:migrations` PASS; 0 caractere invisível na fixture e na story; `web/src`, consumidores, `.github` e `supabase` sem diff |

**Ataque (19 reescritas novas):** as guardas pelas cinco chaves sem remoção própria morrem; três com `&&` entre dois métodos o `typecheck` reprova (TS2774). **Três vivem** na suíte (0/2453), `lint` e `typecheck`, todas exigindo uma chave de cada família: `items?.push ? items.find?.(…) : undefined` e a guarda com `'push' in items && 'find' in items` (tabela), `new Map((items?.push ? items.map?.(…) : undefined) ?? [])` (exportação). Lançam só para objeto com `push` e `find`/`map`. Achado **TEST-RF84-02** (low, plausibilidade baixa): linha nova **B-131** (entrada com as 36 chaves, que, só na cópia, mata as três e nada legítimo, ou comentário do topo mais estreito). Equivalentes para JSON (`find?.call?.`, `Symbol.iterator`, `Object.getPrototypeOf`) seguem verdes; a família da B-129 segue viva, como a linha diz.

**Condições:** COND-RF84-01 (CI do PR com a base do `main` + 4 e piso OK) e COND-RF84-02 (rebase e gate local refeito). **Não executado:** CI e Node 22.18.0; remoção das cinco chaves extras e a sonda de 36 só nos consumidores; parte do AC14 só nos consumidores; T3r; E2E; CodeRabbit.

### Iteração 1

**Revisão de 2026-12-12, Quinn (`@qa`). Veredito: CONCERNS, não bloqueante.** Gate: `docs/qa/gates/REL-FIX-084-fixture-items-nao-lista-uma-entrada-com-as-chaves-dos-metodos-de-lista.yml`. Cabeça `64a978c`, base `1097db7` (`main` de hoje). Status mantido em Ready for Review.

**Como foi conferido:** harness próprio (não o do `@dev`), uma cópia `git archive` do repositório inteiro por cenário, fora da árvore, `web/node_modules` por link, troca que casa exatamente uma vez, cópia apagada no fim; Node v22.23.5. Nada plantado no worktree.

| Ponto | Resultado |
|---|---|
| AC1 | linha nova igual, caractere a caractere, à do bloco da story; 15 entradas, as 14 da base intactas e na mesma ordem; 27 chaves únicas, na ordem do AC1, todas `'x'`; o conjunto é exatamente o critério (38 funções de `Array.prototype`, menos as 9 que alteram a lista, menos `toString` e `toLocaleString`) |
| AC2, AC10 | gate local: `lint` 0, `typecheck` 0, `npm test` **2446/2446** (base 2444 + 2), "Piso de cobertura: OK.", `check:migrations` PASS |
| AC3 | QA3, QA5, E2f, E4r, T2i, T4r, T5s: base suíte 0/2444, `lint` 0, `typecheck` 0 (vivos); cabeça 1 ou 4 de 2446 (mortos, contagens da story). E3e, T6w vivos na base (suíte), mortos na cabeça (consumidores); E1r, T1l, T7p só nos consumidores (0/95 e 1, 4, 4 de 97) |
| AC4 | sem `forEach`, `every`, `toSorted` ou `with` (amostra de 4 das 11): suíte 0/2446, mutante vivo de novo |
| AC5 | M1, M2, M3, Q2, Q4, E1 seguem morrendo (1, 1, 6, 6, 2, 1); L1 a L3 verdes na suíte, `lint` e `typecheck` |
| AC6 a AC9 | diff da fixture +8 −0; `web/src`, consumidores, `.github` e `supabase` sem diff; esperados literais intactos; 0 caractere invisível na fixture e na story; `µ` é U+00B5 |

**Ataque (30 reescritas sem `Array.isArray`, fora de `flat`/`concat`):** 14 já morrem (`Array.from`, espalhamento, `Array.prototype.find.call`, guarda por `length`, `Object.keys`, `structuredClone`, `for...in`, guardas por `toString`/`toLocaleString`, `splice(0)` na tabela). **8 vivem** na suíte (0/2446), `lint` e `typecheck`, todas com métodos que alteram a lista: na tabela `items?.sort?.().find(…)`, `items?.reverse?.().find(…)` e guardas `items?.push ?` e `items?.sort ?`; na exportação `sort?.()`, `reverse?.()`, `splice?.(0)` e guarda por `push`. Lançam para `items` com a chave do método; `reverse` também troca o item com `parametro` repetido e altera a lista; `splice(0)` a esvazia em memória. Uma entrada separada com as 9 chaves que alteram a lista (só na cópia) mata as oito (consumidores 99) e deixa L1 a L3 verdes. Achado **TEST-RF84-01** (low), fora do que o AC1 permite: linha nova **B-NN**, não B-129. Outras 8 vivas são equivalentes para JSON (`instanceof Array`, `constructor`, `Object.prototype.toString`, `JSON.stringify(…).startsWith('[')`, `typeof … === 'function'`): INFO-RF84-01.

**Chaves sem mutante próprio:** `reduceRight`, `findLastIndex` e `values` (3 de 3 amostradas) têm reescrita plausível viva sem a chave (`lint` e `typecheck` 0 na base) e morta com ela; `includes` é peso morto medido (a entrada `'x'` já a derruba). INFO-RF84-02.

**Condições:** COND-RF84-01 (CI do PR verde com a base do `main` + 2 e piso OK) e COND-RF84-02 (rebase e gate local refeito se o `main` avançar). **Não executado:** CI e Node 22.18.0; 7 das 11 remoções do AC4; T3r; `lint`/`typecheck` de parte dos cenários (lista no gate); E2E; CodeRabbit (sem WSL).

## Decisão do `@po` pós-gate

**2026-12-12, Pax (`@po`). Decisão: (b) iteração 2 do `@dev`** (acrescentar a segunda entrada, com as 9 chaves dos métodos que alteram a lista) e novo gate do `@qa`. Não mesclar a cabeça `a3c324d` como está.

### Motivo

Critério da sprint: frase da story ou do teste que afirma estar fechado algo que o gate mostra aberto pede iteração; cobertura que falta sem frase falsa vai para linha nova. Com as oito reescritas do TEST-RF84-01 vivas, três frases que seriam mescladas ficam falsas:

| Onde | Frase | Por que fica falsa |
|---|---|---|
| Story, "Valor" | "as reescritas sem `Array.isArray` deixam de passar em silêncio, para a família inteira de métodos de lista" | `push`, `sort`, `reverse` e `splice` são métodos de lista; as oito reescritas com eles passam em silêncio (suíte, `lint`, `typecheck`) |
| Story, D1 do `@po` | "Métodos que alteram a lista (...) ficam fora: uma leitura que altere `resultado_ia` não é refator plausível." | as guardas `items?.push ? …` e `items?.sort ? …` não alteram nada (o `@qa` mediu o comportamento; conferido abaixo). E a mesma D1 aceitou como plausível a guarda `items?.with ? …` (T6w), que tem a mesma forma. O motivo não se sustenta para as guardas |
| Fixture, comentário do topo (`laudo-items-nao-lista.ts:9-11`) | "reescritas com `forEach`, `some`, `reduce`, `flatMap`, `toReversed` etc. no lugar de `Array.isArray` não passam em silêncio" | o "etc." abre a lista para qualquer método de lista; a guarda por `push` passa em silêncio. O comentário da lista (`:21-24`) diz o critério certo ("que não altera a lista"), mas o do topo não |

Não há regressão contra o `main` (só a fixture muda, +8 −0). Com a entrada nova, as três frases passam a ser verdadeiras sem reescrita de texto: as duas entradas juntas cobrem todos os métodos de `Array.prototype` fora `toString` e `toLocaleString`. O custo é uma linha de dados, +2 testes, com o efeito já medido pelo `@qa` e por mim (abaixo). Linha nova no plano (a B-131 proposta) deixaria a story mesclada com frase falsa e abriria um ciclo inteiro (Draft, validação, gate) para a mesma linha.

### O que conferi, por execução

Script próprio (`po-b122/pos.py`, fora da árvore): cópia nova `git archive HEAD` (`a3c324d`) do **repositório inteiro** por cenário, `web/node_modules` por link temporário (removido ao fim de cada cenário), troca que falha se o trecho "De" não casar exatamente uma vez (casou uma vez em todos), cópia apagada; worktree limpo antes e depois (`git status --short` vazio). Node v22.23.5.

| Cenário | Fixture | Resultado | `lint` / `typecheck` |
|---|---|---|---|
| guarda `items?.push ? items.find(…) : undefined` (tabela, `ATpush` do `@qa`) | 15 (cabeça) | **suíte 0/2446, viva**, "Piso de cobertura: OK." | 0 / 0 |
| `new Map(items?.sort?.().map(…) ?? [])` (exportação, `AEsort` do `@qa`) | 15 (cabeça) | **suíte 0/2446, viva**, "Piso de cobertura: OK." | não executado / 0 |
| sem mutante, com a entrada de 9 chaves logo depois da de 27 | 16 | suíte 0/**2448** (2446 + 2), "Piso de cobertura: OK."; consumidores 0/99 | 0 / 0 |
| guarda por `push` (tabela) | 16 | consumidores **4/99**: `AC1/AC2` e `AC4 [items com chaves de métodos que alteram a lista]`, `AC6`, `AC8` (`TypeError`) | não executado |
| `sort?.()` (exportação) | 16 | consumidores **1/99**: `GET /api/lab/export [LAB-FIX-012 AC5]` | não executado |
| `items?.reverse?.().find(…)` (tabela, `ATrev` do `@qa`) | 16 | consumidores **4/99**, os mesmos 4 da guarda por `push` | não executado |

Leitura: duas das oito confirmadas vivas na suíte inteira (uma de cada consumidor, uma guarda sem alteração); com a entrada de 9 chaves, três das oito caem e a fixture sem mutante segue verde na suíte, `lint` e `typecheck`.

**Não conferido pelo `@po`:** as outras cinco reescritas vivas e as outras cinco com a entrada de 9 (o `@qa` as mediu, consumidores 99); L1 a L3 e as equivalentes para JSON com a entrada de 9 (o `@qa` mediu nos consumidores, 0/99; não refeito); remoção de chave na entrada de 9; Node 22.18.0 (CI).

### D1 revista

**D1 → B com 27 chaves, mais uma segunda entrada com as 9 chaves dos métodos de `Array.prototype` que alteram a lista** (`copyWithin`, `fill`, `pop`, `push`, `reverse`, `shift`, `sort`, `splice`, `unshift`, valor `'x'`). Juntas, as duas entradas cobrem todos os métodos de `Array.prototype` fora `toString` e `toLocaleString` (que `Object.prototype` já tem). O motivo antigo para deixar os métodos que alteram a lista fora ("uma leitura que altere `resultado_ia` não é refator plausível") fica **retirado**: guarda por `push` ou `sort` não altera nada, e `reverse`/`sort`/`splice` também lançam para `items` objeto. Entrada **separada** (não fundir na de 27): o AC1 e a linha de 27 já gateados não mudam, e a falha diz pelo rótulo qual família caiu.

### Ajustes de AC para a iteração 2 (do `@po`)

- **AC1** não muda (a entrada de 27 fica como está, sem chave nova).
- **AC2** vira **base + 4** (2444 para **2448** em `1097db7`; consumidores 95 para 99), "Piso de cobertura: OK.".
- **AC6** vira: o `git diff` da fixture contra a base só acrescenta (agora a entrada de 27, a de 9 e o comentário).
- **AC11 (novo).** `FORMATOS_NAO_LISTA` passa a ter **16** entradas: as 15 de hoje, sem alteração e na mesma ordem, e, logo depois de `items com chaves de métodos de lista` (antes de `extracao_local: 'x'`), exatamente esta linha (recuo de 2 espaços da lista):

```ts
['items com chaves de métodos que alteram a lista', { reviewed: true, items: { copyWithin: 'x', fill: 'x', pop: 'x', push: 'x', reverse: 'x', shift: 'x', sort: 'x', splice: 'x', unshift: 'x' } }],
```

- **AC12 (novo).** O comentário da fixture diz o critério das duas entradas: a de 27 com os métodos de `Array.prototype` que não alteram a lista, a de 9 com os que alteram, juntas todos fora `toString` e `toLocaleString`; método novo de `Array.prototype` entra à mão na entrada da sua família. O comentário do topo (`Story REL-FIX-084 (B-122)`) passa a citar as duas entradas. Nenhuma linha de comentário existente é apagada que não seja dessas duas passagens; nenhuma linha de entrada existente muda.
- **AC13 (novo).** As oito reescritas do TEST-RF84-01 (texto exato em `qa-b122/scripts/qa.py`, chaves `ATsort`, `ATrev`, `ATpush`, `ATsortg`, `AEsort`, `AErev`, `AEspl`, `AEpush`; reproduzidas abaixo) passam na base sem a entrada de 9 (suíte 0, `lint` 0, `typecheck` 0) e **caem** com ela, na suíte inteira: as quatro da tabela em 4 testes cada (`AC1/AC2` e `AC4 [items com chaves de métodos que alteram a lista]`, `AC6`, `AC8`), as quatro da exportação em 1 (`GET /api/lab/export [LAB-FIX-012 AC5]`). Remoção (uma por vez, as outras 8 mantidas): sem `push`, a guarda `ATpush` volta a viver; sem `sort`, `ATsort`; sem `reverse`, `ATrev`; sem `splice`, `AEspl` (0 falhas cada). `copyWithin`, `fill`, `pop`, `shift` e `unshift` entram pelo critério.
- **AC14 (novo).** Seguem morrendo, na suíte, os 12 mutantes do AC3 e M1 a M3, Q2, Q4, E1; seguem **verdes** L1 a L3 e as reescritas equivalentes para JSON do INFO-RF84-01 (`ATinst`, `ATjson`, `ATtypeof`, `AEjson`, `AEinst`, `AEtypeof`, `ATotos`, `ATctor`); `lint`, `typecheck`, `npm test` e `check:migrations` verdes da raiz do worktree; 0 caractere invisível na fixture e na story.

Os oito "Para" (no lugar do trecho "De" do arquivo, como na seção "Mutantes"; `I` = `result.extracao_local?.items`; `F` = `(item) => item.parametro === key`; `P` = `(item) => [item.parametro, item]`; `VAZIO` como na seção "Mutantes"):

| Id | Arquivo | Para |
|---|---|---|
| ATsort | `transform-laudo-data.ts` | `return I?.sort?.().find(F)` |
| ATrev | `transform-laudo-data.ts` | `return I?.reverse?.().find(F)` |
| ATpush | `transform-laudo-data.ts` | `return I?.push ? I.find(F) : undefined` |
| ATsortg | `transform-laudo-data.ts` | `return I?.sort ? I.find(F) : undefined` |
| AEsort | `route.ts` | `new Map(I?.sort?.().map(P) ?? [])` |
| AErev | `route.ts` | `new Map(I?.reverse?.().map(P) ?? [])` |
| AEspl | `route.ts` | `new Map(I?.splice?.(0).map(P) ?? [])` |
| AEpush | `route.ts` | `I?.push ? new Map(I.map(P)) : VAZIO` |

### Pedido exato ao `@dev` (iteração 2)

1. No worktree `wt-b122`, branch `local/b122`, a partir de `a3c324d` (ou da cabeça rebaseada, se o `main` avançar além de `1097db7`; conferir que os trechos "De" de `route.ts:158-160` e `transform-laudo-data.ts:296-300` seguem iguais).
2. Em `web/tests/unit/support/laudo-items-nao-lista.ts`: acrescentar a linha do AC11 logo depois de `items com chaves de métodos de lista`; ajustar o comentário do topo e o da lista conforme o AC12. Nada mais na fixture; nada em `web/src`, nos dois consumidores, `.github` ou `supabase`.
3. Medir, em cópias `git archive` do repositório inteiro (harness como o da iteração 1): base sem a entrada de 9 (suíte, `lint`, `typecheck`), os oito do AC13 antes (suíte, `lint`, `typecheck`) e depois (suíte, falhas/total e nomes dos testes), as 4 remoções do AC13, e o AC14.
4. Gate local da raiz do worktree: `npm run lint`, `npm run typecheck`, `npm test` (base + 4, "Piso de cobertura: OK."), `npm run check:migrations`; varredura de invisíveis.
5. Na story: marcar caixas, File List (a fixture fica +N −M; dizer quais linhas de comentário mudaram), "Dev Agent Record, iteração 2" com cada cenário em falhas/total, Change Log 0.5; Status → Ready for Review. Não editar as seções do `@po` nem do `@qa`.
6. Commits locais (fixture e story separados); sem push.

### Destino de cada achado

| Achado | Destino |
|---|---|
| TEST-RF84-01 (low) | **fechado nesta story**, iteração 2 (AC11 a AC14). Sem linha nova: o texto de `po-b122/bnn.txt` não vira B-131 e o número B-131 não é usado por esta story |
| INFO-RF84-01 (info) | aceito, nenhuma ação; vira guarda no AC14 (as equivalentes para JSON seguem verdes com a entrada de 9) |
| INFO-RF84-02 (info) | aceito, nenhuma ação na fixture. Correção de registro: a frase do AC4 "as outras 16 chaves não têm mutante medido que só elas derrubem" era verdadeira quando escrita; o gate mediu depois que `reduceRight`, `findLastIndex` e `values` têm (3 de 3 amostradas). `includes` é peso morto medido e fica pelo critério (custo zero) |
| B-129 (família "embrulhar em lista") | sem mudança; texto de `po-b122/b129.txt` como escrito. A entrada de 9 não a toca (não chama método de `items`) |
| Linha B-122 (`po-b122/impl.txt`) | **não aplicar** o texto de hoje (cita "pendência low na B-NN" e a contagem 2446); o `@qa` reescreve a proposta no gate da iteração 2 |
| COND-RF84-01 e COND-RF84-02 | seguem para o gate da iteração 2, com base + 4 |

Este registro não tem autoridade do dono; nada vai a produção.

## Decisão do `@po` pós-gate, iteração 2

**2026-12-12, Pax (`@po`). Decisão: (b) iteração 3 do `@dev`**: uma entrada única com as 36 chaves **e** o comentário do topo reescrito com uma afirmação que essa entrada garante por construção; novo gate do `@qa`, com regra de parada (abaixo). Não mesclar `188eaab` como está.

### Frases que iriam para o `main`, lidas contra as três reescritas do TEST-RF84-02

| Onde | Frase | Contra `items?.push ? items.find?.(…) : undefined`, `'push' in items && 'find' in items ? …` e `new Map((items?.push ? items.map?.(…) : undefined) ?? [])` |
|---|---|---|
| Fixture, comentário do topo (`laudo-items-nao-lista.ts:9-12`) | "reescritas com `forEach`, …, `push`, `sort`, `reverse`, `splice` etc. no lugar de `Array.isArray` não passam em silêncio" | **falsa**: as três são reescritas com `push` (e `find`/`map`) no lugar de `Array.isArray` e passam em silêncio (suíte, `lint`, `typecheck`) |
| Story, "Valor" | "deixam de passar em silêncio, para a família inteira de métodos de lista" | **falsa** pelo mesmo motivo |
| Fixture, comentário da lista (`:21-27`) | "Juntas, cobrem todos os métodos de `Array.prototype` fora `toString` e `toLocaleString`" | verdadeira (fala das chaves, não das reescritas; o `@qa` conferiu em 22.23.5) |
| Story, minha D1 revista (iteração 1) | "Juntas, as duas entradas cobrem todos os métodos (...)" | verdadeira pelo mesmo motivo. Mas a frase seguinte da minha seção, "Com a entrada nova, as três frases passam a ser verdadeiras sem reescrita de texto", **ficou errada** para "Valor" e para o comentário do topo: registro aqui a correção |

Pelo critério da iteração 1 (frase que iria para o `main` e ficaria falsa pede iteração), isto é (b). A plausibilidade baixa das três reescritas pesa na severidade (low), não no critério: a frase do topo as afirma.

### O que conferi, por execução

Script próprio (`po-b122/pos2.py`): cópia nova `git archive HEAD` (`188eaab`) do repositório inteiro por cenário, `web/node_modules` por link temporário removido ao fim de cada cenário, troca que casa exatamente uma vez (casou em todos), cópia apagada; worktree limpo antes e depois. Node v22.23.5.

| Cenário | Fixture | Resultado | `lint` / `typecheck` |
|---|---|---|---|
| `return items?.push ? items.find?.(…) : undefined` (tabela, `C2Tpushopt` do `@qa`) | 16 (cabeça) | **suíte 0/2453, viva**, "Piso de cobertura: OK." | 0 / 0 |
| `new Map((items?.push ? items.map?.(…) : undefined) ?? [])` (exportação, `C2Epushopt`) | 16 | consumidores 0/99, viva | não executado |
| sem mutante, com a entrada de 36 chaves logo depois da de 9 | 17 | suíte 0/**2455** (2453 + 2), "Piso de cobertura: OK." | 0 / 0 |
| `C2Tpushopt` | 17 | consumidores **4/101**: `AC1/AC2` e `AC4 [items com todas as chaves de métodos de lista]`, `AC6`, `AC8` | não executado |
| `C2Epushopt` | 17 | consumidores **1/101**: `GET /api/lab/export [LAB-FIX-012 AC5]` | não executado |

**Não conferido pelo `@po`:** a guarda com `'push' in items && 'find' in items` (o `@qa` a mediu viva na suíte e morta com a de 36 nos consumidores); L1 a L3, equivalentes para JSON e B-129 com a entrada de 36 (o `@qa` mediu nos consumidores, 0/101); Node 22.18.0.

### Por que converge (e por que não só estreitar o comentário)

1. **Afirmação garantida por construção, não por lista.** O comentário novo do topo afirma só isto: uma reescrita que **chama** um método de `Array.prototype` em `items`, com ou sem guarda pela **presença** de um ou mais deles, lança para essas entradas. Com a entrada de 36, toda guarda por presença (verdadeiro, `in`, `?.`) é verdadeira, e toda chamada que ela deixa passar encontra `'x'`, que não é nulo (o `?.()` chama) nem chamável: `TypeError`, e os testes AC1/AC2 (tabela) e AC5 (exportação) já reprovam qualquer lançamento. Para falsificar a frase seria preciso uma reescrita dentro dela que sobrevive à entrada de 36, e não existe uma: a frase descreve exatamente o que a entrada derruba.
2. **O que fica fora da frase está nomeado** (não é lacuna da frase; se o gate quiser cobertura, é linha de plano): guarda por **ausência** (`!items?.push ? …`), guarda por **tipo** (`typeof items?.find === 'function'`, `instanceof`, `constructor`, `Object.prototype.toString`, `JSON.stringify`, `Symbol.iterator`, `Object.getPrototypeOf`, `items?.find?.call?.(…)`: equivalentes para JSON, INFO-RF84-01), reescritas que **não chamam** método de `items` (`Array.from`, espalhamento, a família da B-129).
3. **Só estreitar o comentário** também seria uma iteração (frase da fixture muda) e deixaria aberta uma lacuna já medida, cujo fechamento custa uma linha e +2 testes, com efeito medido pelo `@qa` e por mim. A B-131 abriria depois um ciclo inteiro (Draft, validação, gate) para a mesma linha. Fazer as duas coisas agora fecha o TEST-RF84-02 e não deixa linha nova.

**Regra de parada para o gate 3 (instrução ao `@qa`):** o ataque confere a frase do topo do AC16 e a do "Valor" delimitado. Reescrita que contradiz uma dessas frases é achado que volta para a story. Reescrita fora delas (os grupos do item 2, ou outra forma que não chame método de `Array.prototype` em `items` depois de guarda por presença) é cobertura, vai para linha nova do plano e não pede iteração 4.

### D1 revista (iteração 2)

**D1 → três entradas de chaves de métodos, todas com valor `'x'`**: a de 27 (não alteram a lista), a de 9 (alteram) e uma de 36 (as duas juntas). As de 27 e 9 ficam (nunca afrouxar teste existente; a falha delas diz a família pelo rótulo). A de 36 cobre a reescrita que exige chaves das duas famílias.

### Ajustes de AC para a iteração 3 (do `@po`)

- **AC1 e AC11** não mudam (as entradas de 27 e de 9 ficam como estão).
- **AC2** vira **base + 6** (2449 para **2455** em `bbe792c`; consumidores 95 para 101), "Piso de cobertura: OK.".
- **AC6** vira: o `git diff` da fixture contra o `main` só acrescenta, fora as passagens de comentário do AC12 e do AC16.
- **AC12** segue valendo para o comentário da lista; o do topo passa a ser o do AC16.
- **AC15 (novo).** `FORMATOS_NAO_LISTA` passa a ter **17** entradas: as 16 de hoje, sem alteração e na mesma ordem, e, logo depois de `items com chaves de métodos que alteram a lista` (antes de `extracao_local: 'x'`), exatamente esta linha (recuo de 2 espaços; `lint` 0 e `typecheck` 0 medidos com ela):

```ts
['items com todas as chaves de métodos de lista', { reviewed: true, items: { find: 'x', map: 'x', filter: 'x', forEach: 'x', some: 'x', every: 'x', reduce: 'x', reduceRight: 'x', flatMap: 'x', flat: 'x', slice: 'x', at: 'x', entries: 'x', values: 'x', keys: 'x', findIndex: 'x', findLast: 'x', findLastIndex: 'x', includes: 'x', indexOf: 'x', join: 'x', concat: 'x', lastIndexOf: 'x', toReversed: 'x', toSorted: 'x', toSpliced: 'x', with: 'x', copyWithin: 'x', fill: 'x', pop: 'x', push: 'x', reverse: 'x', shift: 'x', sort: 'x', splice: 'x', unshift: 'x' } }],
```

- **AC16 (novo).** O comentário do topo da story REL-FIX-084 na fixture passa a ser exatamente este (troca as 4 linhas `// Story REL-FIX-084 (B-122): …` por estas 6):

```ts
// Story REL-FIX-084 (B-122): acrescenta três entradas de `items` com chaves de
// métodos de `Array.prototype`: os que não alteram a lista, os que alteram e todos
// juntos. Reescritas que, no lugar de `Array.isArray`, chamam um desses métodos em
// `items` (`items.find(…)`, `items?.forEach?.(…)`, `items?.sort?.()`), com ou sem
// guarda pela presença de um ou mais deles (`items?.push ?`, `'find' in items`),
// lançam para essas entradas e não passam em silêncio.
```

  E, no comentário da lista, a última linha da passagem do AC12 (`* não chamável). Método novo de …`) passa a ser estas 3:

```ts
 * não chamável). Método novo de `Array.prototype` entra à mão na entrada da sua família
 * e na entrada `items com todas as chaves de métodos de lista`, que repete as 36 num
 * objeto só (reescrita que exige chaves das duas famílias ao mesmo tempo).
```

  Nenhuma outra linha de comentário muda.
- **AC17 (novo).** As três reescritas do TEST-RF84-02 (texto exato em `qa-b122/scripts/qa.py`, chaves `C2Tpushopt`, `C2Tinpush`, `C2Epushopt`) passam na base sem a entrada de 36 (suíte 0, `lint` 0, `typecheck` 0) e **caem** com ela na suíte inteira: as duas da tabela em 4 testes (`AC1/AC2` e `AC4 [items com todas as chaves de métodos de lista]`, `AC6`, `AC8`), a da exportação em 1 (`GET /api/lab/export [LAB-FIX-012 AC5]`). As duas com `&&` (`C2Tfindpush`, `C2Emappush`) seguem reprovadas pelo `typecheck` (TS2774), sem medição de suíte.
- **AC18 (novo).** Seguem morrendo, na suíte, os 12 mutantes do AC3, as oito do AC13, M1 a M3, Q2, Q4 e E1; seguem **verdes** L1 a L3, as equivalentes para JSON do INFO-RF84-01 (incluindo `C2Tfindcall`, `C2Tsymiter`) e as duas da B-129 (`[items ?? []].flat()`, tabela e exportação; a B-129 segue aberta); `lint`, `typecheck`, `npm test` e `check:migrations` verdes da raiz do worktree; 0 caractere invisível na fixture e na story.

### Pedido exato ao `@dev` (iteração 3)

1. Worktree `wt-b122`, branch `local/b122`, a partir de `188eaab` (ou da cabeça rebaseada sobre o `main` do dia; conferir que os trechos "De" de `route.ts:158-160` e `transform-laudo-data.ts:296-300` seguem iguais).
2. Em `web/tests/unit/support/laudo-items-nao-lista.ts`: a linha do AC15 e os dois textos de comentário do AC16, caractere a caractere. Nada mais na fixture; nada em `web/src`, nos dois consumidores, `.github` ou `supabase`.
3. Medir em cópias `git archive` do repositório inteiro (harness da iteração 2): base sem a entrada de 36 (suíte, `lint`, `typecheck`); as três do AC17 antes (suíte, `lint`, `typecheck`) e depois (suíte, falhas/total, nomes dos testes); o AC18 (suíte para os de exportação e tabela, pode amostrar um por grupo na suíte e o resto nos consumidores, dizendo qual).
4. Gate local da raiz do worktree: `npm run lint`, `npm run typecheck`, `npm test` (base + 6, "Piso de cobertura: OK."), `npm run check:migrations`; varredura de invisíveis.
5. Na story: caixas, File List, "Dev Agent Record, iteração 3", Change Log 0.7, Status → Ready for Review. Não editar as seções do `@po` nem do `@qa` (o "Valor" já foi delimitado pelo `@po`).
6. Commits locais (fixture e story separados); sem push; link de `node_modules` removido.

### Destino de cada achado

| Achado | Destino |
|---|---|
| TEST-RF84-01 | fechado (iteração 2, conferido pelo `@qa`) |
| TEST-RF84-02 (low) | **fechado nesta story**, iteração 3 (AC15 a AC18). Sem linha nova: o texto de `po-b122/b131.txt` não vai para o plano e o número B-131 não é usado por esta story |
| INFO-RF84-01, INFO-RF84-02 | aceitos, nenhuma ação; INFO-RF84-01 vira guarda no AC18 |
| B-129 | sem mudança (`po-b122/b129.txt` como escrito) |
| Linha B-122 (`po-b122/impl.txt`) | **não aplicar** o texto de hoje (cita "pendência low na B-131", 2453 e "duas entradas"); o `@qa` reescreve no gate 3 |
| COND-RF84-01 e COND-RF84-02 | seguem para o gate 3, com base + 6 |

Este registro não tem autoridade do dono; nada vai a produção.

## Decisão do `@po` pós-gate, iteração 3

**2026-12-13, Pax (`@po`). Decisão: (a) mesclar como está** (cabeça `e81fe52`), com a B-129 sem mudança e o TEST-RF84-03 na **B-131**, que passa a incluir a troca de redação do comentário do topo (obrigatória na linha, não opcional). Sem iteração 4.

### A leitura da frase (INFO-RF84-03)

Frase do topo (`laudo-items-nao-lista.ts:11-14`): "Reescritas que, no lugar de `Array.isArray`, chamam um desses métodos em `items` (`items.find(…)`, `items?.forEach?.(…)`, `items?.sort?.()`), com ou sem guarda pela presença de um ou mais deles (…), lançam para essas entradas e não passam em silêncio."

**Leitura que vale (fixada aqui pelo `@po`, autor do texto do AC16): o método é lido de `items`.** Motivos:
1. Os três exemplos entre parênteses são de método lido de `items` (`items.find`, `items?.forEach`, `items?.sort`); nenhum é empréstimo.
2. A justificativa que escrevi para a frase (iteração 2, "Por que converge", item 1) é "toda chamada que ela deixa passar encontra `'x'`": só faz sentido se o método é procurado em `items`. `Array.prototype.find.call(items, …)` nunca toca as chaves `'x'`.
3. O empréstimo não é família nova desta story: é a do Q4 da `REL-FIX-043` (`Array.prototype.find.call`), que a entrada `items parecido com lista` derruba e que esta story nunca disse cobrir.

Admito a ressalva: a minha própria regra de parada (iteração 2) escreveu "chame método de `Array.prototype` em `items`", que ao pé da letra alcança o empréstimo. Leio-a com o mesmo critério e pelos mesmos três motivos. Não é frase falsa, é frase que admite uma segunda leitura. Por isso a palavra "lido" entra na B-131 (que já mexe na fixture, junto com a entrada que derruba o empréstimo) e não abre uma iteração 4 só de redação.

**try/catch na exportação** (`try { new Map(items?.map?.(…) ?? []) } catch { new Map() }`): a chamada lança, como a frase diz, e a reescrita absorve. Tem o mesmo comportamento do código para todo dado que chega à rota (o `isStoredResultadoIA` descarta item malformado antes). "Passar em silêncio", nesta story desde a seção "Problema", é uma reescrita **errada** passando nos testes; uma reescrita equivalente não pode ser derrubada por teste nenhum. Fica como INFO-RF84-03, sem ação.

**`Object.hasOwn` (guarda por ausência):** fora da frase pelo item 2 da regra de parada; equivalente para JSON.

**Conclusão:** nenhuma frase que vai para o `main` é falsa na leitura acima, que agora está escrita na story que vai junto. Pela regra de parada, o TEST-RF84-03 é cobertura e vai para linha nova.

### O que conferi, por execução

Script próprio (`po-b122/pos3.py`): uma cópia nova `git archive HEAD` (`e81fe52`) do repositório inteiro por cenário, com `web/node_modules` por link temporário removido ao fim. A troca precisava casar exatamente uma vez (casou em todos) e a cópia foi apagada; o worktree ficou limpo. Node v22.23.5.

| Cenário | Fixture | Resultado | `lint` / `typecheck` |
|---|---|---|---|
| `return items?.find ? Array.prototype.find.call(items, …) as … : undefined` (tabela, `X3Tprotocall` do `@qa`) | 17 (cabeça) | **suíte 0/2455, viva**, "Piso de cobertura: OK." | 0 / 0 |
| Sem mutante, com a entrada de sonda da B-131 (`{ find: 'x', map: 'x', push: 'x', length: 1, 0: <a creatinina de items parecido com lista> }`) | 18 | consumidores 0/103 | não executado |
| Empréstimo na tabela, com a sonda | 18 | consumidores **2/103**: `AC1/AC2 [sonda emprestimo]`, `AC6` | não executado |

**Não conferido pelo `@po`:** as outras duas reescritas de empréstimo; o try/catch e o `Object.hasOwn` (medidos pelo `@qa`); a sonda na suíte, com `lint` e `typecheck`; Node 22.18.0.

### Destino de cada achado

| Achado | Destino |
|---|---|
| TEST-RF84-01, TEST-RF84-02 | fechados (iterações 2 e 3, conferidos pelo `@qa`) |
| TEST-RF84-03 (low, cobertura) | **B-131** (`po-b122/b131.txt`), com a troca "em `items`" para "lido de `items`" no comentário do topo, obrigatória na linha |
| INFO-RF84-01, INFO-RF84-02 | aceitos, nenhuma ação |
| INFO-RF84-03 | resolvido por esta leitura; redação na B-131; try/catch equivalente, sem ação |
| B-129 | sem mudança (`po-b122/b129.txt`) |
| Linha B-122 (`po-b122/impl.txt`) | texto do `@qa`, com a data da implementação corrigida para 2026-12-12 (estava 2026-12-13) e a decisão de mesclar |
| COND-RF84-01 e COND-RF84-02 | abertas, com o orquestrador e o `@devops` (base + 6) |

Este registro não tem autoridade do dono; nada vai a produção.
