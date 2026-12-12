# REL-FIX-084 — Testes da leitura de `extracao_local.items`: a fixture ganha uma entrada com as chaves dos métodos de lista (`forEach`, `some`, `reduce`, `flatMap`, `every`, `findLast`, `findIndex` e outros) (só testes)

**Status:** Draft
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

Fecha o `TEST-RF71-01`: as reescritas sem `Array.isArray` deixam de passar em silêncio, para a família inteira de métodos de lista e não só para os dois do gate. Nenhum dado é exposto hoje; o ganho é impedir que um refator reintroduza a queda da ficha ou da exportação para dado antigo.

## Comportamento esperado

Nenhuma mudança de comportamento do produto. `FORMATOS_NAO_LISTA` passa de 14 para 15 entradas (desenho B); as 14 de hoje ficam como estão e na mesma ordem (nunca afrouxar teste existente). A entrada nova vai logo depois de `items com chave filter`.

## Desenho

**Alternativas medidas** (colunas da tabela acima):

| | Desenho | Prós | Contras |
|---|---|---|---|
| A | duas entradas `forEach` e `some` (o mínimo do plano), +4 testes | mata QA3 e QA5; padrão já usado nas 14 | **deixa vivas seis reescritas medidas** (`reduce`, `flatMap`, `every`, `findLast`, `findIndex`); o achado volta no próximo gate |
| **B** | **uma entrada com 21 chaves escritas à mão**, +2 testes | mata todas as medidas; lista revisável, igual em qualquer versão do Node; +2 testes só | uma chave esquecida deixa um método vivo (lista explícita); falha de uma reescrita não diz qual chave a derrubou (a mensagem do `TypeError` diz) |
| C | uma entrada com as chaves geradas por `Object.getOwnPropertyNames(Array.prototype)` (só funções, sem `constructor`), +2 testes | cobre métodos novos sozinha | o conteúdo da fixture varia com a versão do Node (local `22.23.5`, CI `22.18.0`); mais difícil de ler; um `toString` como chave próprio estranha mensagens de erro; mesmo resultado medido que B |

**Recomendação: B**, mais um comentário na fixture dizendo que as chaves são os métodos de leitura de `Array.prototype` e que um método novo se acrescenta à mão (ver D1). As 21 chaves: `find`, `map`, `filter` (repetem as três entradas de hoje; as entradas antigas ficam), `forEach`, `some`, `every`, `reduce`, `reduceRight`, `flatMap`, `flat`, `slice`, `at`, `entries`, `values`, `keys`, `findIndex`, `findLast`, `findLastIndex`, `includes`, `indexOf`, `join`, todas com valor `'x'`.

Em `web/tests/unit/support/laudo-items-nao-lista.ts`, logo depois da linha de `items com chave filter` (`:33`), uma linha nova e o comentário da lista citando a entrada:

```ts
['items com chaves de métodos de lista', { reviewed: true, items: { find: 'x', map: 'x', filter: 'x', forEach: 'x', some: 'x', every: 'x', reduce: 'x', reduceRight: 'x', flatMap: 'x', flat: 'x', slice: 'x', at: 'x', entries: 'x', values: 'x', keys: 'x', findIndex: 'x', findLast: 'x', findLastIndex: 'x', includes: 'x', indexOf: 'x', join: 'x' } }],
```

Rótulo único, entre aspas simples, sem aspa interna (vira nome de teste). Os dois consumidores não mudam. Esperado literal: a mesma linha de "laudo sem evidência local" que as outras entradas já exigem (`SEM_EVIDENCIA`, `LINHA_CSV_*`).

## Critérios de Aceitação

- **AC1.** `FORMATOS_NAO_LISTA` passa a ter 15 entradas: as 14 de hoje, sem alteração e na mesma ordem, e a nova `items com chaves de métodos de lista`, dentro de `extracao_local` com `reviewed: true`, logo depois de `items com chave filter`, com as 21 chaves da seção "Desenho" e valor `'x'`. (Se o `@po` escolher o desenho A ou C na D1, o AC1 muda de acordo.)
- **AC2.** Com o código de `main` intacto, a suíte inteira passa com a contagem de base **+2** (AC1/AC2 e AC4 da entrada nova; em `1d4348e`, 2438 para 2440; consumidores 95 para 97) e "Piso de cobertura: OK.". A base é medida pelo `@dev` no `main` em que rebasear, antes de mexer na fixture.
- **AC3.** Os mutantes QA3, QA5, E1r, E2f, E3e, T1l e T2i (texto exato em "Mutantes") passam hoje sem a entrada nova (verde, `typecheck` 0) e **caem** com ela: QA3 em 1 teste, QA5 em 4, E1r, E2f e E3e em 1 cada (o de exportação AC5), T1l e T2i em 4 cada. O `@dev` repete a medição no fonte real, antes e depois, na **suíte inteira**, e registra falhas/total. T3r entra como extra (4 falhas depois).
- **AC4.** Teste de remoção: sem cada uma das chaves `forEach`, `some`, `reduce`, `flatMap`, `every`, `findLast` e `findIndex` (uma por vez, as outras 20 mantidas), o mutante correspondente volta a viver (0 falhas). As chaves são necessárias.
- **AC5.** M1 e M3 da `REL-FIX-071` seguem morrendo (1 e 6 falhas, a contagem de M3 sobe de 4 para 6) e as formas legítimas L1, L2 e L3 (texto exato em "Mutantes") seguem verdes (suíte, `lint` e `typecheck`). M2 da `REL-FIX-071` também deve seguir morrendo (1 falha esperada, **não medido** por esta story; ver "Não conferido").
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

- [ ] Ler `.claude/CLAUDE.md`, `web/AGENTS.md`, esta story, o gate da `REL-FIX-071` (`mutations.proprias_do_qa`, `issues`) e os três arquivos de teste citados.
- [ ] Rebasear em `main`; cópia `git archive HEAD` do repositório inteiro fora da árvore (`web/node_modules` por link); medir a base (2438 em `1d4348e`), `lint` e `typecheck`; se o `main` tiver mudado `export/route.ts`, `transform-laudo-data.ts` ou a fixture, conferir que os trechos "De" ainda casam uma vez.
- [ ] **Vermelho antes (AC3):** aplicar QA3, QA5, E1r, E2f, E3e, T1l, T2i (e T3r) ao fonte real (cópia), um por vez, com a fixture de hoje, e ver a suíte verde e `typecheck` 0 (os vivos); guardar falhas/total, `lint` e `typecheck`.
- [ ] Acrescentar a entrada (AC1) e ajustar o comentário de `laudo-items-nao-lista.ts`; ver a suíte verde sem mutante (base + 2) (AC2).
- [ ] **Vermelho depois (AC3):** reaplicar os mutantes com a fixture nova; ver cair nos testes da tabela acima; registrar falhas/total e o nome do teste.
- [ ] Teste de remoção (AC4): tirar cada uma das 7 chaves e confirmar que o mutante correspondente volta a viver; devolver a chave.
- [ ] M1, M2, M3 (da `REL-FIX-071`) e L1, L2, L3 (AC5); mutantes antigos com a fixture de 15 (Q2, Q4, E1 da `REL-FIX-043`, ver story): devem seguir morrendo.
- [ ] Conferir AC6 a AC9 (`git diff` só acrescenta na fixture; consumidores e `web/src` sem diff; `rg` dos invisíveis; dados sintéticos).
- [ ] Rodar da raiz `npm run lint`, `npm run typecheck`, `npm test` (procurar "Piso de cobertura: OK.").
- [ ] Marcar as caixas, preencher a File List e o Dev Agent Record (cada mutante com `falhou/total`, `lint`, `typecheck` e o teste que caiu).

## Riscos

| Risco | Probabilidade | Mitigação |
|---|---|---|
| Uma chave esquecida na lista deixa um método vivo | média | AC4 prova a necessidade das 7 chaves medidas; o comentário da fixture manda acrescentar à mão o método novo; ver D1 (alternativa C gera a lista) |
| Chave `toString`, `valueOf`, `constructor` ou `__proto__` na entrada estranha mensagens de erro e o protótipo | baixa | ficam **fora** da lista de 21 (não são métodos de leitura de lista); AC1 fixa as 21 |
| Rótulo repetido ou com aspas quebra o nome do teste | baixa | rótulo único, sem `'` interno |
| Alguém reordena a lista e algum teste dependa da posição | baixa | nenhum consumidor usa índice (todos iteram); inserir depois de `items com chave filter` |
| Linha longa da entrada (cerca de 400 caracteres) fere o `lint` | baixa | medido: `lint` 0 com a linha escrita assim (suíte 2440, cópia) |
| O `main` avança e o trecho "De" deixa de existir letra a letra (falso verde) | baixa | tarefa 2: conferir os trechos depois do rebase; o script falha se não casar exatamente uma vez |
| Cópia só de `web/` falha nos guardrails (leem `docs/` e `supabase/`) | média | medir sempre em cópia do repositório inteiro |
| A entrada com 21 chaves esconde qual método falhou | baixa | o `TypeError` da falha nomeia o método (`... is not a function`) |

## Fora de escopo

- Qualquer mudança em `web/src` (leitura da tabela, exportação, guarda). Os formatos novos não vazam dado; o código de hoje já os trata.
- Reescritas que não chamem método de lista com a chave própria (por exemplo `Object.values(items)` ou `Object.entries(items)`), indexação (`items?.[0]`) e `for ... of`: não medidas; ver "Não conferido".
- Teste-guarda que compare a lista de chaves com `Array.prototype` (quebraria o CI em atualização de Node; ver D1).
- Divergências já aceitas dos gates da `REL-FIX-043` e da `REL-FIX-071` (A03, A05, A12, B06, B09 equivalentes para JSON; QA4 equivalente para JSON).
- E2E da ficha e verificação em produção.

## Não conferido (registro do `@sm`)

- **M2 da `REL-FIX-071`** (`'map' in items ? new Map(items.map(...))`) com a entrada nova: não executado; usa a chave `map`, que a entrada tem, e M1 (também `map`) morre (1). Fica para o `@dev`.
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

## Texto proposto para o plano

Para o orquestrador, depois do GO do `@po` (6 colunas, 7 barras verticais, sem barra dentro de célula): na linha B-122, trocar a proposta "ou ao menos `forEach` e `some`" por "uma entrada com as 21 chaves dos métodos de lista usados em leitura (`find`, `map`, `filter`, `forEach`, `some`, `every`, `reduce`, `reduceRight`, `flatMap`, `flat`, `slice`, `at`, `entries`, `values`, `keys`, `findIndex`, `findLast`, `findLastIndex`, `includes`, `indexOf`, `join`), +2 testes (2438 para 2440 em `1d4348e`); medido: `forEach`, `some`, `reduce`, `flatMap`, `every`, `findLast` e `findIndex` passam hoje e caem com a entrada". Nada mais na linha muda.

## File List (prevista)

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/support/laudo-items-nao-lista.ts` | uma entrada nova (`items com chaves de métodos de lista`) logo depois de `items com chave filter`; comentário do topo e da lista citam a entrada |
| `docs/stories/REL-FIX-084.fixture-items-nao-lista-uma-entrada-com-as-chaves-dos-metodos-de-lista.md` | esta story (checkboxes, File List real, Dev Agent Record, Change Log) |
| `docs/qa/gates/REL-FIX-084-*.yml` | gate do `@qa` (no fim) |

Nenhum arquivo de `web/src` entra; `lab-evolucao-items-nao-lista.test.ts` e `api-handlers-lab.test.ts` não mudam.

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
