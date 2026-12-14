# REL-FIX-087 — Testes da leitura de `extracao_local.items`: a fixture ganha uma entrada com `items` igual a um item solto (mata as reescritas que embrulham o valor em lista) (só testes)

**Status:** Done
**Tipo:** só teste (SDC) · **Data:** 2026-12-14
**Origem:** item **B-129** de `docs/plano-conclusao-2026-12.md:179` (linha que começa com `| B-129 |`): achado do `@po` na validação da `REL-FIX-084` (B-122), seção "Decisões do `@po`", D5 (`docs/stories/REL-FIX-084.fixture-items-nao-lista-uma-entrada-com-as-chaves-dos-metodos-de-lista.md`, linhas 333 e 338).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** 0,1 d (a do plano; mantida: uma linha de dados, dois testes novos medidos). Baixa prioridade.
**Dependência:** B-122 (`REL-FIX-084`, no `main`: `39552e2` é a junção do PR #157). Árvore do levantamento: `main` em `39552e2`, worktree `wt-b129`, branch `local/b129`. Nenhum arquivo de `web/src` muda.
**Numeração:** `REL-FIX-087` indicada pelo orquestrador; nesta árvore `docs/stories/` termina em `REL-FIX-085` (não há `REL-FIX-086`).
**Sem banco, sem migration, sem E2E, sem tela, sem código do app (`web/src`), sem `.github/`.** Só cresce um arquivo de suporte de teste: `web/tests/unit/support/laudo-items-nao-lista.ts`.
**Fronteira com a B-131** (`docs/plano-conclusao-2026-12.md:181`, vem **depois** desta e mexe no mesmo arquivo): esta story **não** acrescenta a entrada com chave de método mais `length` e índices, **não** troca "em `items`" por "lido de `items`" no comentário da `REL-FIX-084` e **não** toca as linhas 9 a 14 da fixture. Ver "Fora de escopo".
**Como foi conferido:** leitura mais **execução**. Cada cenário numa cópia nova `git archive HEAD` do **repositório inteiro** (os guardrails leem `docs/` e `supabase/`), fora da árvore (`.../scratchpad/sm-b129/work/`), com `web/node_modules` por link, Node v22.23.5 (o CI usa `22.18.0`, `.github/workflows/ci.yml:47`). Toda troca de texto falha se o trecho "De" não casar exatamente uma vez (casou uma vez em todos). Duas profundidades, sempre ditas ao lado do número: **suíte** (`npm test` da raiz da cópia) e **consumidores** (só os dois arquivos que usam a fixture, `node --experimental-strip-types --test`, 101 testes na base). O worktree não recebeu nenhum arquivo além desta story (`git status --short` vazio antes de escrevê-la); o link de `node_modules` ficou só nas cópias.

## Problema

### Em linguagem simples

Alguns laudos antigos guardam, dentro do resultado, uma lista de exames lidos "no local" (`extracao_local.items`). A ficha do paciente e a exportação leem essa lista; quando o campo vem num formato que **não é lista**, o certo é tratar o laudo como "sem evidência local" e seguir. Uma lista de testes (`FORMATOS_NAO_LISTA`) guarda os formatos estranhos que o código precisa aguentar: texto, número, objeto vazio, objeto com chave `find`, objeto com todas as chaves de método de lista, e assim por diante.

Falta um formato: o **próprio item no lugar da lista**, isto é, `items` ser o objeto de um exame (`{ parametro: 'creatinina', valor: 2.1, ... }`) em vez de uma lista com esse objeto dentro. Hoje o código ignora esse formato (conta como "sem evidência"), e está certo. Mas quem reescrever a leitura para "embrulhar o valor numa lista e procurar nela", em vez de perguntar "isto é uma lista?", passa a **usar o item solto como se fosse evidência**: a ficha ganha uma unidade e a exportação uma linha diferentes das do laudo sem evidência. Essas reescritas não lançam erro, então nenhum dos formatos da lista as derruba, e a suíte inteira, o `lint` e o `typecheck` seguem verdes. É o mesmo tipo de buraco que as `REL-FIX-071` e `REL-FIX-084` fecharam para quem chama método de lista, só que de outra família (embrulhar em lista).

Nenhuma dessas reescritas existe no código; o código de hoje trata certo e **nenhum dado é exposto**. O que falta é a rede de proteção contra um refator futuro. Só é alcançável por dado antigo ou por escrita direta no banco: o gravador do repositório (`web/src/lib/lab/local-extraction/reviewed-result.ts:231-237`) sempre grava `items` como lista; se existe laudo real com `items` solto: não conferido (sem credencial de produção).

### No código (conferido em `39552e2`)

| O quê | Onde | Fato |
|---|---|---|
| Leitura da exportação | `web/src/app/api/lab/export/route.ts:158-160` | `Array.isArray(result.extracao_local?.items) ? new Map(result.extracao_local.items.map(...)) : new Map<...>()`; a evidência é lida em `:165` (`localEvidence.get(key)`) e a unidade sai de `:185` (`observation?.measurement.printedUnit ?? evidence?.unidade ?? result.unidades?.[key] ?? null`) |
| Leitura da tabela | `web/src/lib/lab/transform-laudo-data.ts:296-300` (`extractLocalEvidence`) | `Array.isArray(result.extracao_local?.items) ? result.extracao_local.items.find((item) => item.parametro === key) : undefined`; usada em `:341`; com evidência a linha ganha `unit: observation?.measurement.printedUnit ?? evidence.unidade` (`:345`) |
| Guarda do dado lido do banco | `web/src/lib/lab/transform-laudo-data.ts:140-144` (`isStoredResultadoIA`) | quando `extracao_local.items` não é lista, devolve `true` sem olhar mais nada: aceita o item solto |
| Lista de formatos | `web/tests/unit/support/laudo-items-nao-lista.ts:38-56` (`FORMATOS_NAO_LISTA`, 17 entradas) | as 6 de `items` (`'x'`, `7`, `true`, `null`, `{}`, ausente) `:39-44`, `items parecido com lista` `:45`, `find`, `map`, `filter` `:46-48`, as três de chaves de método `:49-51` e 4 de `extracao_local` errado `:52-55`. **Nenhuma é um item solto** |
| O item de `items parecido com lista` | `laudo-items-nao-lista.ts:45` | `{ parametro: 'creatinina', valor: 2.1, unidade: 'µmol/L', ref_min: null, ref_max: null }` (o `µ` é U+00B5), dentro de `{ length: 1, 0: ... }` |
| Quem usa a lista | `web/tests/unit/lab-evolucao-items-nao-lista.test.ts:34-35` (AC1/AC2, um teste por entrada), `:101` (AC6, um teste que itera), `:125` (AC8, idem), `:148-149` (AC4, um teste por entrada); `web/tests/unit/api-handlers-lab.test.ts:671-672` (exportação AC5, um teste que itera) | cada entrada vira **2 testes** (AC1/AC2 e AC4); AC6, AC8 e a exportação iteram a lista dentro de um único teste. Os dois arquivos são os únicos de `web/tests` que importam a fixture |

O esperado dos testes é literal, não derivado do código: `SEM_EVIDENCIA` (`lab-evolucao-items-nao-lista.test.ts:28`, linha sem chave `unit`), `SEM_EVIDENCIA_COM_UNIDADES` (`:29`, `unit: 'mg/dL'`), `LINHA_CSV_COM_UNIDADES` e `LINHA_CSV_SEM_UNIDADES` (`laudo-items-nao-lista.ts:65-66`).

### Estado de hoje, medido

**Base** (`main` em `39552e2`, cópia, `npm test` da raiz): **2455 testes, 0 falhas, "Piso de cobertura: OK."**; `lint` 0; `typecheck` 0. Os dois consumidores: 101 testes, 0 falhas.

**Com a entrada proposta e o código intacto** (só na cópia): suíte **0/2457**, "Piso de cobertura: OK.", `lint` 0, `typecheck` 0; consumidores 0/103. **+2** testes, como a linha B-129 diz.

**Reescritas da família "embrulhar em lista" que passam hoje** (17 entradas; texto exato em "Mutantes"; `I` = `result.extracao_local?.items`):

| Id | Onde | Reescrita | Hoje (17 entradas): suíte, `lint`, `typecheck` | Com a entrada (18): suíte |
|---|---|---|---|---|
| TF | tabela | `[I ?? []].flat().find(...)` (cita a linha B-129) | **viva**: 0/2455, 0, 0 | **2** falhas de 2457 |
| EF | exportação | `new Map([I ?? []].flat().map(...))` (cita a linha B-129) | **viva**: 0/2455, 0, 0 | **1** falha de 2457 |
| TC | tabela | `([] as L).concat(I ?? []).find(...)` (a forma `[].concat(I ?? [])` da linha B-129 **com o tipo da lista declarado**) | **viva**: 0/2455, 0, 0 | **2** de 2457 |
| EC | exportação | `new Map(([] as L).concat(I ?? []).map(...))` | **viva**: 0/2455, 0, 0 | **1** de 2457 |
| TN | tabela | `const lista = Array.isArray(I) ? I : I ? [I] : []` e `lista.find(...)` | **viva**: 0/2455, 0, 0 | **2** de 2457 |
| EN | exportação | `new Map((Array.isArray(I) ? I : I ? [I] : []).map(...))` | **viva**: 0/2455, 0, 0 | **1** de 2457 |
| TFM | tabela | `[I].flatMap((x) => x ?? []).find(...)` | **viva**: 0/2455, 0, 0 | **2** de 2457 |
| EFM | exportação | `new Map([I].flatMap((x) => x ?? []).map(...))` | **viva**: 0/2455, 0, 0 | **1** de 2457 |
| TOF | tabela | `Array.of(I ?? []).flat().find(...)` | **viva**: 0/2455, 0, 0 | **2** de 2457 |
| TCA | tabela | `Array.prototype.concat.call([], I ?? []).find(...)` | **viva**: 0/2455, 0, 0 | **2** de 2457 |

TN e EN merecem destaque: são a forma "normalizar" (`Array.isArray(x) ? x : x ? [x] : []`), mais plausível num refator do que `[x].flat()`, e **não estão na linha B-129**; a linha cita só `flat` (tabela e exportação) e `concat` (tabela). As outras seis (EC, TFM, EFM, TOF, TCA e a de `concat` tipada) foram procuradas por este `@sm`.

Os testes que caem são sempre os mesmos: na tabela, `AC1/AC2 [items é um item solto]` e `AC6` (o `AC6` falha na linha `assert.equal(semUnidades.unit, undefined, ...)`, `lab-evolucao-items-nao-lista.test.ts:108`: a evidência faz aparecer a chave `unit`); na exportação, `GET /api/lab/export [LAB-FIX-012 AC5]` (`api-handlers-lab.test.ts:671`). `AC4` e `AC8` da entrada nova não caem (a tabela renderiza e nada é logado).

**A forma da linha B-129 `[].concat(items ?? [])`, escrita literalmente, não passa o `typecheck`** (ver "Divergências da linha B-129"): TC0, suíte 0/2455 e `lint` 0, mas `typecheck` **2** (TS2769 em `transform-laudo-data.ts:297` e três TS2339 por tipo `never`, em `:297`, `:340` e `:343`). Com o tipo da lista declarado (TC) passa.

**Controles que já morrem hoje** (não são lacuna; ficam fora das exigências):

| Id | Reescrita | Hoje (17) | Com a entrada (18) |
|---|---|---|---|
| TAF | `Array.from(I ?? []).find(...)` (tabela) | 2/2455: `AC1/AC2 [items parecido com lista]` e `AC6` | 2/2457 (os mesmos) |
| TSP | `[...(I ?? [])].find(...)` (tabela) | 22/2455 | 24/2457 |

TAF morre porque `Array.from` lê `{ length: 1, 0: item }` como lista; TSP lança para objeto não iterável. Nos dois, o item solto não muda o resultado (TAF devolve lista vazia para ele).

**A entrada não derruba nada que já morria, nem solta nada** (consumidores, antes com 101 e depois com 103; texto dos mutantes antigos em "Mutantes"): QA3 1 e 1, QA5 6 e 6, T4r 6 e 6, E1r 1 e 1, M1 1 e 1, M3 8 e 8. Formas legítimas: L1 suíte 0/2455 com `lint` 0 e `typecheck` 0 sem a entrada e 0/2457 com ela; L2 e L3 suíte 0/2457, `lint` 0, `typecheck` 0 com a entrada.

## Valor

Fecha a lacuna aberta pela `REL-FIX-084` e registrada como B-129: reescritas que **embrulham** `items` numa lista, em vez de checar `Array.isArray`, deixam de passar em silêncio. O ganho é impedir que um refator reintroduza, para dado antigo, uma linha de evidência local que o laudo sem evidência não teria. A frase que vai para o `main` é a do comentário (subseção "Textos exatos e regra de parada do gate", do `@po`); ela é escrita para ser verdadeira por construção, não por lista de reescritas.

## Comportamento esperado

Nenhuma mudança de comportamento do produto. `FORMATOS_NAO_LISTA` passa de 17 para 18 entradas; as 17 de hoje ficam como estão e na mesma ordem (nunca afrouxar teste existente). A entrada nova vai logo depois de `items com todas as chaves de métodos de lista` (`:51`) e antes de `extracao_local: 'x'` (`:52`), de modo que as entradas de `items` seguem juntas.

## Desenho

**Alternativas** (A e B medidas nos consumidores, 103 testes):

| | Desenho | Prós | Contras |
|---|---|---|---|
| **A** | **uma entrada `items é um item solto`, com o mesmo item de `items parecido com lista` (`unidade: 'µmol/L'`)**, +2 testes | a do plano; mata as dez medidas (tabela 2, exportação 1); o item repete o de `:45`, que o comentário já explica; duas diferenças independentes na linha da tabela (aparece `unit` sem `unidades`; a unidade da evidência vence a de `unidades`) | duplica o texto do item (não se pode compartilhar sem editar a entrada da linha `:45`) |
| B | a mesma entrada, com `unidade: 'mg/dL'` | também mata (TF 2/103, EF 1/103, medido) | só uma diferença na tabela (a chave `unit` aparece); a exportação sem `unidades` ainda difere; mais frágil se o esperado mudar; sem ganho |
| C | compartilhar o item por uma constante e reescrever a linha `:45` | sem duplicação | **edita entrada existente** (viola "nenhuma entrada alterada"); arrisca o `AC` da `REL-FIX-084` que as 17 ficaram intactas |
| D | duas entradas: item solto sem `observation` e item solto com `observation` completa | cobriria reescrita que só aceita item com `observation` | nenhum mutante medido precisa; +4 testes; não proposto (ver D7) |

**Recomendação do `@sm`: A.** Em `web/tests/unit/support/laudo-items-nao-lista.ts`, depois da linha `:51`, uma linha nova (recuo de 2 espaços; `lint` 0 e `typecheck` 0 medidos com ela, na cópia, com o `µ` U+00B5 e o `é` U+00E9):

```ts
  ['items é um item solto', { reviewed: true, items: { parametro: 'creatinina', valor: 2.1, unidade: 'µmol/L', ref_min: null, ref_max: null } }],
```

Motivo de cada campo:

- **rótulo `items é um item solto`**: o do plano; único na lista, sem aspa simples interna (vira nome de teste: `AC1/AC2 [items é um item solto]`, `AC4 [items é um item solto]`).
- **`reviewed: true`**: como as outras entradas de `items`; `extracao_local` precisa ter a forma de um resultado revisado para a leitura chegar até `items`.
- **`items` é o objeto do item, sem lista em volta**: é o formato que as reescritas embrulham.
- **`parametro: 'creatinina'`**: a chave que a fixture lê (`resultadoSintetico` grava `bioquimica.creatinina`, `laudo-items-nao-lista.ts:74`); a leitura procura `item.parametro === key` (`transform-laudo-data.ts:298`, exportação `route.ts:159`), então o item só vira evidência para a creatinina.
- **`valor: 2.1`**: o mesmo valor do laudo sintético (`CREATININA_VALOR`, `:59`), para o item parecer coerente com o resto.
- **`unidade: 'µmol/L'`**: igual à do item de `:45` e diferente de `mg/dL` (`UNIDADE_CREATININA`, `:62`); a evidência vence `unidades` na tabela (`:345`) e na exportação (`route.ts:185`), então a linha errada mostra `µmol/L` onde o certo mostra `mg/dL`.
- **`ref_min: null`, `ref_max: null`**: como o item de `:45`; o item não traz `observation`, de modo que a linha errada não ganha faixa nem classificação (a tabela cai em `'not_classified'`, `:351`).

**Dados sintéticos de teste.** Nada aqui é dado clínico real nem tem pretensão clínica: `creatinina 2.1 µmol/L` é um valor de fixture para exercitar um formato; este texto não avalia o mérito clínico do valor nem da unidade.

## Critérios de Aceitação

- **AC1.** `FORMATOS_NAO_LISTA` passa a ter **18** entradas: as 17 de hoje, sem alteração e na mesma ordem, e, logo depois de `items com todas as chaves de métodos de lista` (antes de `extracao_local: 'x'`), exatamente esta linha, caractere a caractere (recuo de 2 espaços, `µ` = U+00B5, `é` = U+00E9):

  ```ts
    ['items é um item solto', { reviewed: true, items: { parametro: 'creatinina', valor: 2.1, unidade: 'µmol/L', ref_min: null, ref_max: null } }],
  ```
- **AC2.** Com o código de `main` intacto, a suíte inteira passa com a contagem de base **+2** (AC1/AC2 e AC4 da entrada nova; em `39552e2`, **2455 para 2457**; consumidores 101 para 103) e "Piso de cobertura: OK.". O +2 vem de a fixture ser percorrida por **dois testes por entrada** (AC1/AC2 `lab-evolucao-items-nao-lista.test.ts:34-35` e AC4 `:148-149`); AC6 (`:101`), AC8 (`:125`) e a exportação (`api-handlers-lab.test.ts:671`) iteram a lista dentro de um teste só e não somam. A base é medida pelo `@dev` no `main` em que rebasear, antes de mexer na fixture; se o `main` mudar a contagem, vale **base + 2**.
- **AC3 (revisto pelo `@po`, D3).** As **sete** reescritas TF, EF, TC, TN, EN, TFM e EFM (texto exato em "Mutantes"; são as três da linha B-129, com o `concat` tipado, e as dos três exemplos do comentário do topo) passam hoje, sem a entrada, na **suíte inteira** (0 falhas de 2455), com `lint` 0 e `typecheck` 0, e **caem** com a fixture nova (entrada e comentários): as de tabela (TF, TC, TN, TFM) em 2 testes (`AC1/AC2 [items é um item solto]` e `AC6`), as de exportação (EF, EN, EFM) em 1 (`GET /api/lab/export [LAB-FIX-012 AC5]`), na suíte de 2457. O `@dev` repete a medição no fonte real, antes e depois, e registra falhas/total, `lint`, `typecheck` e o nome do teste que caiu. EC, TOF e TCA (medidos pelo `@sm`) e A2 e A3 (medidos pelo `@po`, "Validação do `@po`") ficam como **controles da mesma classe**: o `@dev` pode rodá-los; não são exigência.
- **AC4.** Os mutantes antigos seguem morrendo **com os mesmos números de antes da entrada** (consumidores, 101 sem e 103 com: QA3 1, QA5 6, T4r 6, E1r 1, M1 1, M3 8; M1 e M3 com o texto do quadro da `REL-FIX-071`, `docs/stories/REL-FIX-071*.md:113` e `:115`, que dá os mesmos números que a forma do `@sm`, medido pelo `@po`) e as formas legítimas L1, L2 e L3 seguem verdes (suíte, `lint` e `typecheck`). Os controles TAF e TSP seguem morrendo (2 e 24 falhas na suíte de 2457).
- **AC5.** O esperado dos testes não muda nem é derivado do código: continuam literais (`SEM_EVIDENCIA`, `SEM_EVIDENCIA_COM_UNIDADES`, `LINHA_CSV_*`). Nenhum teste é removido, pulado (`skip`, `todo`, `only`) nem afrouxado; os dois consumidores não mudam (`git diff` de `lab-evolucao-items-nao-lista.test.ts` e `api-handlers-lab.test.ts` vazio).
- **AC6.** `git diff` da fixture contra o `main` **só acrescenta**: a linha do AC1 e as duas passagens de comentário do AC7; **`--numstat` esperado: +11 −0**. Nenhuma linha existente é removida nem editada, em especial as linhas 9 a 14 (comentário da `REL-FIX-084`), que a B-131 vai editar depois.
- **AC7 (comentários, revisto pelo `@po`, D4).** Os dois textos da subseção "Textos exatos e regra de parada do gate" (do `@po`; substituem os do `@sm`) entram no arquivo, caractere a caractere, nos lugares ditos lá; nenhuma outra linha de comentário muda.
- **AC8.** Fronteira: a fixture **não** ganha entrada que junte chave de método com `length` e índices (B-131) e nenhum arquivo fora da File List muda; nada em `web/src`, `.github/`, `supabase/` nem nos dois consumidores.
- **AC9.** Dados sintéticos, sem PII, sem UUID real, sem texto de laudo real, sem caminho de storage; **nenhum caractere invisível literal** nos arquivos tocados (varredura por categorias Unicode Cc fora o `\n`, Cf, Zl, Zp, Co e Zs fora o espaço U+0020, e o CR: 0); só `é` (U+00E9) e `µ` (U+00B5) fora do ASCII na linha nova, como já há `µ` em `:45`.
- **AC10.** `npm run lint`, `npm run typecheck` e `npm test` verdes da raiz do worktree, com "Piso de cobertura: OK."; `npm run check:migrations` segue verde (nada de `supabase/` muda).
- **AC11 (limite declarado, do `@po`).** O embrulho que **descarta** o item solto, D2t (texto em "Validação do `@po`"), **segue vivo** com a fixture nova (suíte 0/2457, `typecheck` 0) e assim deve ficar: é o limite que a última frase do comentário do topo declara. O `@dev` registra a medição; ela não é falha.

## Texto exato dos comentários

**Substituído pelo `@po` (D4).** O texto que vai para o arquivo é o da subseção "Textos exatos e regra de parada do gate", mais abaixo. Do rascunho do `@sm` mudaram: os exemplos do topo (sai `[].concat(items ?? [])` "com o tipo da lista declarado", que pedia ressalva de `typecheck`; entra `[items].flatMap((x) => x ?? [])`, medido); a condição "sem descartar o item solto" passou para dentro da frase que afirma; e a frase do limite passou a falar **desta entrada** ("Esta entrada não pega embrulho que descarta o item solto"), porque a forma geral do `@sm` ("Embrulho que descarta o item solto não é pego") é falsa: D1 (embrulho que descarta o item sem `observation`) é pego, por outro teste (`AC3: items em lista sem observation ...`, medido). Posições: as mesmas do rascunho (bloco do topo logo depois da linha 14; frase da lista entre as linhas 34 e 35).

## Mutantes que `@dev` e `@qa` devem matar

Aplicar por troca de texto numa cópia do **repositório inteiro** (`git archive HEAD` + link de `web/node_modules`); a troca deve casar **exatamente uma vez**. "Para" substitui o trecho "De" por inteiro. Abreviações: `I` = `result.extracao_local?.items`; `T` = `NonNullable<ResultadoIA['extracao_local']>['items'][number]`; `L` = `NonNullable<ResultadoIA['extracao_local']>['items']`; `VAZIO` = `new Map<HemogramaKey, T>()`; `F` = `.find((item) => item.parametro === key)`; `M` = `.map((item) => [item.parametro, item])`. `I`, `T`, `L`, `VAZIO`, `F` e `M` são trocados pelo texto completo antes de aplicar.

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

**Exigência (AC3, revista pelo `@po`): TF, EF, TC, TN, EN, TFM e EFM.** EC, TOF e TCA ficam na tabela como controles da mesma classe (medidos pelo `@sm`; não exigidos).

| Id | Arquivo | Para (no lugar do "De" do arquivo) | Hoje (17): suíte, `lint`, `typecheck` | Com a entrada (18) |
|---|---|---|---|---|
| TF | `transform-laudo-data.ts` | `return [I ?? []].flat()F` | 0/2455, 0, 0 | 2/2457: `AC1/AC2 [items é um item solto]`, `AC6` |
| TC | `transform-laudo-data.ts` | `return ([] as L).concat(I ?? [])F` | 0/2455, 0, 0 | 2/2457 (os mesmos) |
| TFM | `transform-laudo-data.ts` | `return [I].flatMap((x) => x ?? [])F` | 0/2455, 0, 0 | 2/2457 |
| TOF | `transform-laudo-data.ts` | `return Array.of(I ?? []).flat()F` | 0/2455, 0, 0 | 2/2457 |
| TCA | `transform-laudo-data.ts` | `return Array.prototype.concat.call([], I ?? [])F` | 0/2455, 0, 0 | 2/2457 |
| EF | `route.ts` | `new Map([I ?? []].flat()M)` | 0/2455, 0, 0 | 1/2457: `GET /api/lab/export [LAB-FIX-012 AC5]` |
| EC | `route.ts` | `new Map(([] as L).concat(I ?? [])M)` | 0/2455, 0, 0 | 1/2457 |
| EFM | `route.ts` | `new Map([I].flatMap((x) => x ?? [])M)` | 0/2455, 0, 0 | 1/2457 |
| EN | `route.ts` | `new Map((Array.isArray(I) ? I : I ? [I] : [])M)` | 0/2455, 0, 0 | 1/2457 |

TN (tabela), duas linhas (escrito fora da tabela por causa das barras verticais), 0/2455, `lint` 0, `typecheck` 0 hoje; 2/2457 com a entrada:

```
const lista = Array.isArray(I) ? I : I ? [I] : []
  return lista.find((item) => item.parametro === key)
```

**Controle (não é exigência):** TC0, a forma literal da linha B-129, `return [].concat(I ?? [])F`: suíte 0/2455, `lint` 0, `typecheck` **2** (TS2769 e TS2339 por `never`); o `typecheck` já a reprova, então o CI não a deixaria passar. Com a entrada: 2/2457.

**Controles que já morrem hoje:** TAF `return Array.from(I ?? [])F` (2/2455, e 2/2457 com a entrada) e TSP `return [...(I ?? [])]F` (22/2455 e 24/2457).

**Mutantes antigos que seguem morrendo (AC4; consumidores, texto do `@sm`; QA3, QA5, T4r e E1r são os da `REL-FIX-084`, `REL-FIX-084.*.md:146-158`):**

| Id | Arquivo | Para | Sem a entrada (101) | Com a entrada (103) |
|---|---|---|---|---|
| QA3 | `route.ts` | `((): Map<HemogramaKey, T> => { const m = VAZIO; I?.forEach?.((item) => m.set(item.parametro, item)); return m })()` | 1 | 1 |
| E1r | `route.ts` | `I?.reduce?.((m, item) => m.set(item.parametro, item), VAZIO) ?? VAZIO` | 1 | 1 |
| M1 | `route.ts` | `new Map(I?.map?.((item) => [item.parametro, item]) ?? [])` | 1 | 1 |
| QA5 | `transform-laudo-data.ts` | `return I?.some ? I.find((item) => item.parametro === key) : undefined` | 6 | 6 |
| T4r | `transform-laudo-data.ts` | `return I?.toReversed?.()F` | 6 | 6 |
| M3 | `transform-laudo-data.ts` | `return I?.filter?.((item) => item.parametro === key)[0]` | 8 | 8 |

(M1 e M3 são a forma do `@sm`, não o texto exato do gate da `REL-FIX-071`; ver "Não conferido".)

**Formas legítimas (devem seguir verdes; suíte, `lint`, `typecheck`):**

| Id | Arquivo | Para | Medido com a entrada |
|---|---|---|---|
| L1 | `route.ts` | trecho `Array.isArray(I)\n      ? new Map(...)` trocado por `Array.isArray(I) && I.length >= 0\n      ? new Map(I.map((item) => [item.parametro, item]))` (o "De" é o da exportação até antes de `: new Map<`, que casa uma vez) | 0/2457, `lint` 0, `typecheck` 0 (sem a entrada, 0/2455, 0, 0) |
| L2 | `transform-laudo-data.ts` | `return Array.isArray(I)\n    ? I.filter((item) => item.parametro === key)[0]\n    : undefined` | 0/2457, 0, 0 |
| L3 | `route.ts` | `Array.isArray(I)\n      ? new Map(Array.from(I, (item) => [item.parametro, item]))` (como L1) | 0/2457, 0, 0 |

**Fronteira com a B-131:** a reescrita da B-131 que pede o empréstimo (`I?.find ? (Array.prototype.find.call(I, (item: T) => item.parametro === key) as T | undefined) : undefined`, texto do `@sm`) **segue viva** com a entrada desta story: consumidores 0/101 sem e 0/103 com, `typecheck` 0. É esperado: o item solto não tem a chave `find`, a guarda é falsa e o resultado é o de hoje. Quem a mata é a entrada da B-131, não esta.

## Tarefas

- [ ] Ler `.claude/CLAUDE.md`, `web/AGENTS.md`, esta story, a linha B-129 e a B-131 do plano (só para a fronteira), a story e o gate da `REL-FIX-084`, e os três arquivos de teste citados. (Parcial. Lidos: `.claude/CLAUDE.md`, esta story inteira, os dois trechos "De" no fonte, a fixture e as linhas `:113` e `:115` da `REL-FIX-071`. Não lidos: `web/AGENTS.md`, as linhas B-129 e B-131 do plano, a story e o gate da `REL-FIX-084`, o corpo dos dois consumidores; dos consumidores só os nomes dos testes que caíram, vistos na saída.)
- [ ] Rebasear em `main`; cópia `git archive HEAD` do repositório inteiro fora da árvore (`web/node_modules` por link); medir a base (2455 em `39552e2`), `lint` e `typecheck`; conferir que os trechos "De" de `route.ts:158-160` e `transform-laudo-data.ts:297-299` seguem casando uma vez e que as linhas `:45` e `:51` da fixture seguem iguais. (Feito tudo **menos o rebase**: a branch segue sobre `39552e2`, por instrução do orquestrador; ver Dev Agent Record.)
- [x] **Vermelho antes (AC3):** aplicar TF, EF, TC, TN, EN, TFM e EFM ao fonte real (cópia), um por vez, com a fixture de hoje, e ver a suíte verde, `lint` 0 e `typecheck` 0 (as vivas); guardar falhas/total. Anotar TC0 (`typecheck` 2) como controle. (TC0 não rodado pelo `@dev`.)
- [x] Acrescentar a linha do AC1 e os dois comentários do AC7 (texto da subseção "Textos exatos e regra de parada do gate") ao arquivo; ver a suíte verde sem mutante (base + 2) (AC2) e `git diff --numstat` da fixture em +11 −0 (AC6).
- [x] **Vermelho depois (AC3):** reaplicar os sete mutantes com a fixture nova; ver cair nos testes da tabela acima; registrar falhas/total e o nome do teste. Medir D2t (AC11) e registrar que segue vivo.
- [x] Mutantes antigos QA3, QA5, T4r, E1r, M1, M3, controles TAF e TSP e formas legítimas L1 a L3 (AC4); tentar a reescrita da B-131 e confirmar que segue viva (fronteira).
- [x] Conferir AC5 a AC9 (`git diff` só acrescenta; consumidores e `web/src` sem diff; varredura de invisíveis por Python; dados sintéticos).
- [x] Rodar da raiz `npm run lint`, `npm run typecheck`, `npm test` (procurar "Piso de cobertura: OK.") e `npm run check:migrations`.
- [x] Marcar as caixas, preencher a File List e o Dev Agent Record (cada mutante com `falhou/total`, `lint`, `typecheck` e o teste que caiu); remover o link de `node_modules` do worktree.

## Riscos

| Risco | Probabilidade | Mitigação |
|---|---|---|
| Frase do comentário fica falsa no `main` (custou três rodadas na B-122) | média | frases escritas só com o que a entrada garante; "o que não cobre" dito; nenhuma cita a B-131 nem entrada futura; AC7 exige o texto caractere a caractere |
| A B-131 chega depois e muda o mesmo arquivo (comentário `REL-FIX-084` e uma entrada) | média | esta story só acrescenta, não toca as linhas 9 a 14; a B-131 rebaseia sobre 2457 (base + 2 dela = 2459); ver D6 |
| Uma reescrita da família que a entrada não derruba (o item solto tem só `creatinina`) | baixa | a leitura procura por `parametro`; embrulho que descarta o item solto é equivalente (dito no comentário); D7 registra a entrada com `observation` como não proposta |
| Rótulo com acento (`é`) quebra o nome do teste | baixa | `items ausente`, `µmol/L` e `Bioquímica` já existem na fixture; medido: os testes `AC1/AC2 [items é um item solto]` rodam e passam com o código de hoje |
| Linha longa da entrada (145 caracteres) fere o `lint` | baixa | medido: `lint` 0 com a linha escrita assim (cópia) |
| O `main` avança e o trecho "De" deixa de casar letra a letra (falso verde) | baixa | tarefa 2; o script falha se a troca não casar exatamente uma vez |
| Cópia só de `web/` falha nos guardrails (leem `docs/` e `supabase/`) | média | medir sempre em cópia do repositório inteiro |

## Fora de escopo

- Qualquer mudança em `web/src` (leitura da tabela, exportação, guarda). O código de hoje trata o item solto certo.
- **B-131** (`docs/plano-conclusao-2026-12.md:181`): a entrada `{ find: 'x', map: 'x', push: 'x', length: 1, 0: ... }` e a troca de "em `items`" por "lido de `items`" no comentário do topo da `REL-FIX-084`. Esta story não a antecipa, não a pré-escreve e deixa o empréstimo de método de `Array.prototype` vivo (medido acima).
- Reescritas que chamam método de lista em `items` (família da `REL-FIX-071`/`REL-FIX-084`), `Object.values`, `Object.entries`, `items?.[0]`, `for ... of`: já cobertas ou não medidas aqui.
- Reescritas equivalentes para JSON (`Array.from`, espalhamento: já morrem por entradas existentes; guarda por tipo, `Symbol.iterator`).
- Teste-guarda que gere reescritas automaticamente.
- `web/src/components/lab/LaudoUploader.tsx:71` lê `result.extracao_local.items.find(...)` sem `Array.isArray`, protegido só por `reviewed` (`:70`); nenhum teste usa a fixture nele e o caminho de dado dele não foi conferido (ver "Não conferido"). Não é desta story.
- E2E da ficha e verificação em produção.

## Não conferido (registro do `@sm`)

- **`LaudoUploader.tsx:71`**: origem do `result` (resposta da rota ou dado do banco) não conferida; se um item solto chegasse ali, `.find` lançaria. Só lido, não executado, nenhum teste coberto pela fixture.
- **Gravadores de `extracao_local`**: só `reviewed-result.ts:231-237` foi lido. `manual-entry.ts`, a Edge Function `parse-laudo` e `supabase/tests/laudo_ia_flow_behavior_test.sql` (menciona `extracao_local`) não foram lidos para o formato de `items`.
- **Existência de laudo real** com `items` em formato de objeto: não verificado (sem credencial de produção).
- **Texto exato de M1 e M3 da `REL-FIX-071`**: usei formas do `@sm` (`?.map?.` e `?.filter?.()[0]`); o `@dev` usa o texto do gate `docs/qa/gates/REL-FIX-071-formatos-map-e-filter-na-fixture-items-nao-lista.yml`. Q2, Q4 e E1 da `REL-FIX-043`, as oito equivalentes para JSON da `REL-FIX-084` e a lista completa de mutantes da `REL-FIX-084` com a entrada nova: não rodados (só QA3, QA5, T4r, E1r, M1, M3, nos consumidores).
- **`lint` e `typecheck` dos mutantes antigos** com a entrada: não executados (só consumidores).
- **Suíte inteira** para os mutantes antigos, para L1 a L3 sem a entrada (L1 sim; L2 e L3 só com a entrada) e para TAF/TSP com 18 entradas: TAF e TSP e L1 a L3 na suíte; QA3, QA5, T4r, E1r, M1, M3 só nos consumidores.
- **O que exatamente falha em cada teste** além dos nomes: o `AC6` foi lido (`:108`, chave `unit`); a asserção exata do `AC1/AC2` e do `AC5` da exportação não foi isolada.
- **Alternativa D** (item solto com `observation`): não medida.
- **CI e E2E:** não rodaram; as medições são locais, em cópias de `39552e2`, Node `22.23.5` (CI `22.18.0`).
- **CodeRabbit:** sem seção nas stories deste projeto (N/A).

## Divergências da linha B-129 do plano (para o orquestrador; o `@sm` não edita o plano)

| Linha B-129 diz | O código desta árvore mostra |
|---|---|
| medido em cópia de `1d4348e`; "0/2440 com a entrada de 27 chaves" | `main` em `39552e2` tem 17 entradas e 2455 testes; as reescritas passam na suíte de 2455 (0 falhas), `lint` 0 e `typecheck` 0 |
| "(`[items ?? []].flat()` na tabela e na exportação; `[].concat(items ?? [])` na tabela) passam a suíte inteira, `lint` e `typecheck`" | `flat` na tabela e na exportação: confirmado. **`[].concat(items ?? [])` escrito literalmente não passa o `typecheck`** (TS2769 e TS2339 por `never`, `transform-laudo-data.ts:297`, `:340`, `:343`; suíte 0/2455 e `lint` 0). Passa com o tipo da lista declarado (`([] as L).concat(...)`) |
| "as três caem (2, 1 e 2 testes nos consumidores)" | confirmado: 2 (tabela, `flat`), 1 (exportação, `flat`), 2 (tabela, `concat`); na suíte de 2457 os mesmos números |
| "o código de hoje segue verde (0/99)" | 0/103 nos consumidores e 0/2457 na suíte, com `lint` 0 e `typecheck` 0 |
| "Proposta: entrada `items é um item solto` (+2 testes)" | confirmado: 2455 para 2457 (consumidores 101 para 103) |
| família citada: `flat` e `concat` | passam hoje, e a linha não cita: a forma "normalizar" (`Array.isArray(items) ? items : items ? [items] : []`, tabela e exportação), `flatMap` (tabela e exportação), `Array.of` e `Array.prototype.concat.call` (tabela) e `concat` tipado (exportação). Todas morrem com a mesma entrada |
| critério "testes anteriores verdes (base + 2)" | confirmado; base de hoje 2455 |

Texto proposto para a coluna de descrição, **depois do GO do `@po`** (6 colunas, 7 barras verticais, sem barra dentro de célula): trocar "medido em cópia de `1d4348e`" por "medido em cópia de `39552e2`", "(0/2440 com a entrada de 27 chaves da B-122)" por "(0/2455)", "`[].concat(items ?? [])` na tabela" por "`([] as L).concat(items ?? [])` na tabela (a forma sem o tipo o `typecheck` reprova)", "(0/99)" por "(0/103)", e acrescentar à lista a forma "normalizar" (`Array.isArray(items) ? items : items ? [items] : []`), `flatMap`, `Array.of` e `Array.prototype.concat.call`. Só texto; estimativa, responsáveis e dependência não mudam.

## Invariantes respeitados

1. Sem migration, sem SQL, sem manifesto; nada em `supabase/`.
2. Sem tenancy, sem `service_role`, sem rota nova: só um arquivo de suporte de teste.
3. Calculadoras não homologadas não são tocadas.
4. Nada em produção; sem credenciais.
5. Sem PII: dados sintéticos (`creatinina`, `2.1`, `µmol/L`, `x`); os valores são de fixture e não têm pretensão clínica.
6. Constitution: Story-Driven (Art. III); No Invention (Art. IV: tudo rastreia à linha B-129 e ao achado do `@po` na `REL-FIX-084`; as reescritas extras vêm de medição, citada); Quality First (Art. V: `lint`, `typecheck` e `test` verdes).

## Decisões abertas para o `@po` (propostas do `@sm`)

- **D1 (forma da entrada).** Recomendo **A**: rótulo `items é um item solto`, mesmo item de `items parecido com lista` (`µmol/L`), +2 testes. Motivo: é a proposta do plano, mata as dez medidas e repete um item que o comentário já explica; `mg/dL` também mata (B), mas deixa uma diferença a menos na tabela; compartilhar o item por constante (C) editaria a entrada de `:45`.
- **D2 (posição).** Recomendo depois de `items com todas as chaves de métodos de lista` (`:51`) e antes de `extracao_local: 'x'`: as entradas de `items` ficam juntas e o diff é uma linha contígua à última que a `REL-FIX-084` acrescentou. Alternativa: logo depois de `items parecido com lista` (`:45`), por afinidade de formato; nenhum teste lê índice (a `REL-FIX-084` mediu).
- **D3 (exigência das dez).** Recomendo exigir as **dez** (AC3), não só as três da linha. Motivo: a forma "normalizar" (TN e EN) é a mais plausível num refator e não está na linha; `flatMap`, `Array.of` e `Array.prototype.concat.call` morrem com a mesma entrada, sem custo. Se o `@po` achar `Array.of` e `Array.prototype.concat.call` pouco plausíveis, podem sair da exigência (como a D3 da `REL-FIX-084` fez com `findLast`), mantidos como controle.
- **D4 (comentários).** Recomendo o bloco do topo (7 linhas) mais a frase da lista (3 linhas), **sem** editar os enunciados já existentes (linhas 9 a 14 e 21 a 23). Alternativa mínima: só a frase da lista (3 linhas, +3 −0). Motivo da recomendação: a lacuna que a B-122 deixou foi justamente a frase do topo prometer demais; aqui a frase do topo diz o que cobre e o que não cobre.
- **D5 (linha B-129 do plano).** Recomendo corrigir a linha depois do GO, conforme "Divergências": base 2455, `typecheck` reprova o `[].concat` literal, três famílias a mais.
- **D6 (ordem com a B-131).** Recomendo manter B-129 antes da B-131 (como o plano indica). A B-131 passa a ter base 2457 e rebaseia sobre esta; a linha dela não cita contagem absoluta ("base + 2"), então não muda de texto.
- **D7 (entrada com `observation`).** Recomendo **não** abrir: nenhum mutante medido precisa (D), e o item solto sem `observation` já difere em `unit` na tabela e na exportação.

## Validação do `@po`

**2026-12-14, Pax (`@po`). Veredito: GO, 9/10.** Story Draft em `f7e74ed` (sobre `39552e2`).

**Como conferi:** script próprio (`.../scratchpad/po-b129/h.py`), uma cópia nova `git archive` de `f7e74ed` (repositório inteiro) por cenário, fora da árvore, `web/node_modules` por link só na cópia, cópia apagada no fim; toda troca de texto falha se não casar exatamente uma vez (casou em todas). Node v22.23.5 (CI 22.18.0). "Fixture nova" = a linha do AC1 **mais os dois comentários da subseção "Textos exatos..."**, exatamente como vão para o arquivo; `git diff --numstat` dela contra a de `main`: **+11 −0** (medido em cada cenário).

| Cenário | Fixture | Suíte (falhas/total), piso | `lint` | `typecheck` |
|---|---|---|---|---|
| sem mutante | `main` (17) | 0/2455, OK | 0 | 0 |
| sem mutante | nova (18) | **0/2457**, OK | 0 | 0 |
| TF (linha B-129) | `main` / nova | 0/2455 / **2/2457** (`AC1/AC2 [items é um item solto]`, `AC6`) | 0 | 0 |
| EF (linha B-129) | `main` / nova | 0/2455 / **1/2457** (`GET /api/lab/export [LAB-FIX-012 AC5]`) | 0 | 0 |
| TC0, `[].concat(I ?? [])` literal (linha B-129) | `main` / nova | 0/2455 / 2/2457 | 0 | **2** (4 erros: TS2769 em `transform-laudo-data.ts:297`, TS2339 em `:297`, `:340`, `:343`) |
| TC, `concat` tipado | `main` / nova | 0/2455 / **2/2457** (os mesmos de TF) | 0 | 0 |
| TN (normalizar, tabela) | `main` / nova | 0/2455 / **2/2457** (os mesmos) | 0 | 0 |
| EN (normalizar, exportação) | `main` / nova | 0/2455 / **1/2457** (o mesmo de EF) | 0 | 0 |
| TFM (`flatMap`, tabela) | `main` / nova | 0/2455 / **2/2457** (os mesmos) | 0 | 0 |
| PC, empréstimo `Array.prototype.find.call` (fronteira B-131) | nova | **0/2457 (viva)** | não rodado | 0 |

Consumidores (101 sem a entrada, 103 com a fixture nova), mutantes antigos: QA3 1 e 1; QA5 6 e 6; T4r 6 e 6; E1r 1 e 1; M1 (texto do quadro da `REL-FIX-071`, `new Map<HemogramaKey, T>(I?.map?.(...) ?? [])`) 1 e 1; M3 8 e 8; L1 0 e 0. Os números do `@sm` se confirmam.

Valores da entrada: o objeto `{ parametro: 'creatinina', valor: 2.1, unidade: 'µmol/L', ref_min: null, ref_max: null }` existe **uma vez** na fixture de hoje, dentro da linha `:45` (`items parecido com lista`), conferido por script: a entrada nova copia esse objeto letra a letra. Nenhum valor novo; nenhuma afirmação clínica.

### Ataque ao desenho

**(a) Mesma classe (embrulhar o item solto numa lista).** Procurei formas além das dez do `@sm`:

| Id | Reescrita (`I` = `result.extracao_local?.items`) | `main` (17): suíte, `lint`, `typecheck` | Fixture nova (18) | Leitura |
|---|---|---|---|---|
| A2 | exportação: `new Map([I ?? []].flat().filter(Boolean).map(...))` | 0/2455, 0, 0 (viva) | **1/2457** | retém o item: morre |
| A3 | tabela: `const v = I` e `const lista = Array.isArray(v) ? v : typeof v === 'object' && v !== null ? [v] : []`, `return lista.find(...)` | 0/2455, 0, 0 (viva) | **2/2457** | retém o item: morre |
| A9 | exportação: embrulha só objeto com `parametro` de texto | 0/2455, 0, **2** | 1/2457 | `typecheck` já reprova a forma que escrevi; não conta |
| A1 | tabela: `[I].flat().find((item) => item?.parametro === key)` | **2/2455** (`AC5(c) controle`, `AC7`) | 4/2457 | já morre hoje (o `?.` deixa de lançar onde AC7 exige lançamento) |
| D1 | tabela: `[I ?? []].flat().find((item) => item.parametro === key && 'observation' in item)` | **1/2455** (`AC3: items em lista sem observation ...`) | 1/2457 | descarta o item solto, mas já morre hoje por outro teste |
| D4 | tabela: `(Object.assign([], I ?? []) as L).find(...)` | **9/2455** | 9/2457 | descarta o item solto; já morre por `items parecido com lista` e pelas chaves |
| D2t | tabela: `[I ?? []].flat().filter((x) => (x as unknown) !== I).find(...)` | 0/2455, 0, 0 (viva) | **0/2457 (viva)**, `typecheck` 0 | descarta o item solto: **sobrevive**, como o comentário declara |
| D2, D3 | o mesmo filtro sem `as unknown` (tabela e exportação) | 0/2455, 0, **2** | 0/2457 | `typecheck` reprova |

Conclusão: toda forma que **retém** o item solto e procura `parametro` nele morreu (dez do `@sm`, A2, A3). A que **descarta** sobrevive (D2t) e é equivalente para esta entrada: dá a linha "sem evidência", a mesma de hoje. Há porém descartes que outro teste pega (D1, D4), o que torna **falsa** a frase do rascunho do `@sm` "Embrulho que descarta o item solto não é pego"; a frase do `@po` fala só desta entrada.

**(b) A entrada quebra ou enfraquece teste existente?** Não. Os que iteram a fixture (AC6, AC8, AC5 da exportação) e os por entrada (AC1/AC2, AC4) passam com o código de hoje: suíte 0/2457, piso OK. Nenhum teste lê índice nem tamanho da lista (busca por `FORMATOS_NAO_LISTA[`, `.length`, `.at`, `.slice` em `web/tests`: nada). Os mutantes antigos mantêm a contagem (acima): nenhum morre a menos.

**(c) Valores sintéticos.** Cópia letra a letra do item de `:45` (conferido por script). Nada novo, nada clínico.

### Checklist de 10 pontos

| # | Ponto | Resultado | Nota |
|---|---|---|---|
| 1 | Título claro | OK | Diz o formato que entra e que é só teste |
| 2 | Descrição completa | OK | Linguagem simples, código com `arquivo:linha`, medições refeitas pelo `@po` |
| 3 | ACs testáveis | Parcial | AC1 a AC10 verificáveis; a frase de limite do comentário do `@sm` era falsa (D1 do ataque); corrigido pelo `@po` (AC7, AC11) |
| 4 | Escopo bem definido | OK | Só a fixture; fronteira com a B-131 medida (PC viva) |
| 5 | Dependências | OK | B-122 no `main` (`39552e2`) |
| 6 | Estimativa | OK | 0,1 d: uma linha de dados e dez de comentário |
| 7 | Valor | OK | Fecha a B-129 para a família "embrulhar e reter", inclusive a forma "normalizar", que a linha não cita |
| 8 | Riscos | OK | Frase falsa (lição da B-122) tratada por texto exato com sustentação e regra de parada |
| 9 | Definition of Done | OK | AC10 (`lint`, `typecheck`, `test`), AC2 (base + 2, piso) |
| 10 | Alinhamento com plano/épico | OK | Alinhado à B-129; o texto da linha muda (D5) |

Executor `@dev`, gate `@qa`. CodeRabbit: sem seção nas stories deste projeto (N/A). Segurança: sem PII, sem `web/src`, sem banco, sem migration. Sem pergunta para o dono.

**Não conferido pelo `@po`:** EC, EFM, TOF e TCA (só o `@sm` mediu); `lint` e `typecheck` dos mutantes antigos e suíte inteira para eles (só consumidores); L2, L3, TAF e TSP; `lint` de PC; Q2, Q4 e E1 da `REL-FIX-043`; CI (Node 22.18.0). `LaudoUploader.tsx:71`: lido só até ver que o `result` vem de `setResult(localResult)` e `setResult(reviewed)` (`:734`, `:778`), montado na sessão do envio, não do banco; o caminho completo de `LocalExtractionReview` e `AiResultReview` não foi seguido. Não abro linha por isso.

## Decisões do `@po`

- **D1 → A** (item de `:45` letra a letra, `µmol/L`). Sem valor novo; `µmol/L` faz a evidência mudar a unidade nos dois lados, com e sem `unidades`. B tiraria uma das diferenças; C editaria linha existente.
- **D2 → depois de `:51`, antes de `extracao_local: 'x'`.** Mantém as entradas de `items` juntas e o diff contíguo; nenhum teste lê índice (conferido).
- **D3 → exigir sete: TF, EF, TC, TN, EN, TFM, EFM.** São as três da linha (com `concat` tipado) e as dos exemplos do comentário; cada frase do comentário tem um mutante exigido que a sustenta. EC, TOF e TCA viram controles (mesmo mecanismo, sem acrescentar prova). Item pequeno: menos medições obrigatórias para o `@dev` e para o `@qa`.
- **D4 → os dois comentários, com o texto do `@po`.** Só acréscimos (+10 linhas de comentário, nenhuma existente alterada; `numstat` +11 −0 medido). Exemplos trocados para formas que passam o `typecheck` sem ressalva; frase do limite restrita a "esta entrada" (a do `@sm` era falsa, ver ataque). Não cita a B-131 nem entrada futura.
- **D5 → corrigir a linha B-129** com o texto de "Texto proposto para o plano" (o orquestrador edita).
- **D6 → B-129 antes da B-131.** A B-131 passa a ter base 2457 (consumidores 103); proposta de nota na linha dela abaixo. A fronteira se mantém: PC segue viva com a fixture nova (medido).
- **D7 → não abrir entrada com `observation`.** Nenhuma forma medida da classe precisa dela (todas as que retêm o item já morrem sem `observation`), e D1 do ataque mostra que exigir `observation` já é pego pelo AC3 da tabela. Sem linha nova.

## Textos exatos e regra de parada do gate

### (a) Textos exatos que vão para o `main`

**1. Bloco do topo** (7 linhas, logo depois da linha 14, `// lançam para essas entradas e não passam em silêncio.`, e antes de `// Dados sintéticos: ...`):

```ts
// Story REL-FIX-087 (B-129): acrescenta `items é um item solto`, o próprio item no lugar
// da lista (objeto com `parametro`, sem lista em volta). Reescritas que, no lugar de
// `Array.isArray`, embrulham `items` numa lista sem descartar o item solto e procuram o
// parâmetro nela (`[items ?? []].flat()`, `[items].flatMap((x) => x ?? [])`,
// `Array.isArray(items) ? items : items ? [items] : []`) devolvem esse item como evidência
// local e não passam em silêncio. Esta entrada não pega embrulho que descarta o item
// solto: o resultado é o mesmo de tratar `items` como "sem evidência".
```

**2. Frase da lista** (3 linhas, entre a linha 34, `` * `mg/dL`, para que uma leitura que o trate como lista apareça na tabela. ``, e a linha 35, `` * A guarda `isStoredResultadoIA` aceita todos; ...``):

```ts
 * A entrada `items é um item solto` repete essa creatinina como o próprio `items` (o
 * objeto do item, sem lista em volta), para que uma leitura da tabela ou da exportação
 * que embrulhe `items` numa lista e procure nela a creatinina a use como evidência local.
```

Recuo: o bloco do topo sem recuo; a frase da lista com um espaço antes do `*`, como as linhas vizinhas. Fora do ASCII só letras acentuadas do português (sem `µ` nos comentários); varredura de invisíveis 0.

**O que sustenta cada afirmação:**

| Afirmação | Sustentação |
|---|---|
| "acrescenta `items é um item solto`, o próprio item no lugar da lista (objeto com `parametro`, sem lista em volta)" | AC1 (linha exata) |
| "Reescritas que ... embrulham `items` numa lista sem descartar o item solto e procuram o parâmetro nela ... devolvem esse item como evidência local" | por construção: o item tem `parametro: 'creatinina'`, a única chave que a fixture lê; qualquer lista que o retenha o acha. Medido em TF, TC, TN, TFM (tabela) e EF, EN, EFM (exportação), mais A2 e A3 |
| "e não passam em silêncio" | por construção: `unidade: 'µmol/L'` difere de `mg/dL` e de vazio, então a evidência muda a unidade na tabela (`transform-laudo-data.ts:345`; `AC1/AC2`, `AC6`) e na exportação (`route.ts:185`; AC5 da exportação), com e sem `unidades`. Medido: 2 ou 1 falhas de 2457 |
| os três exemplos entre parênteses | TF/EF (`flat`), TFM/EFM (`flatMap`), TN/EN (normalizar): vivas em 2455 com `lint` 0 e `typecheck` 0, mortas em 2457 (AC3) |
| "Esta entrada não pega embrulho que descarta o item solto: o resultado é o mesmo de tratar `items` como "sem evidência"" | D2t: viva em 2455 e em 2457, `typecheck` 0 (AC11); se o item é descartado, não há creatinina na lista e a linha é a "sem evidência" |
| frase da lista: "repete essa creatinina" | AC1: o objeto é o de `:45`, letra a letra (conferido por script) |
| "para que uma leitura da tabela ou da exportação que embrulhe ... e procure nela a creatinina a use como evidência local" | frase de finalidade; os mesmos mutantes do AC3 (tabela e exportação) |
| frase seguinte, já existente: "A guarda `isStoredResultadoIA` aceita todos; a exportação os trata como "sem evidência local"" | segue verdadeira: `transform-laudo-data.ts:142` devolve `true`; suíte 0/2457 com o código de hoje |

### (b) Regra de parada do gate (instrução ao `@qa` e ao orquestrador)

**Pede nova iteração do `@dev`** (achado que volta para a story):
1. frase que vai para o `main` (os dois comentários acima, ou outra que o `@dev` escreva) e fica falsa, demonstrada por execução;
2. regressão contra o `main`: teste que passava e falha, contagem diferente de base + 2, piso de cobertura não OK, `lint` ou `typecheck` vermelhos, `check:migrations` vermelho;
3. teste removido, pulado (`skip`, `todo`, `only`) ou afrouxado, ou linha existente da fixture alterada (`numstat` diferente de +11 −0);
4. reescrita da classe que a story diz matar (embrulha `items` numa lista **retendo** o item solto e procura `parametro` nela), que passe na suíte inteira, `lint` e `typecheck` com a fixture nova.

**Não pede iteração** (vai para linha nova do plano, se o `@qa` achar que vale):
1. cobertura que falta sem frase falsa: embrulho que descarta o item solto (D2t e semelhantes, AC11), reescrita que não embrulha (`Object.values`, `Object.entries`, `items?.[0]`, guarda por tipo, empréstimo de método, que é a B-131);
2. mutante vivo fora da classe, em qualquer ponto de leitura de `extracao_local` fora de `route.ts:158-160` e `transform-laudo-data.ts:296-300` (por exemplo `LaudoUploader.tsx:71`);
3. limites já declarados nesta story ("Não conferido", "Fora de escopo", controles não exigidos EC, TOF, TCA).

**Máximo de iterações:** 2. Se depois da segunda iteração o gate ainda trouxer um achado da primeira lista, o `@po` não abre a terceira: escala ao orquestrador com o achado e as opções (estreitar a frase ou aceitar como pendência).

## Pendências registradas

Nenhuma linha nova. Nenhuma decisão gerou pendência própria (D7 não abre entrada; o embrulho que descarta é equivalente para esta entrada e já está declarado no comentário; `LaudoUploader.tsx:71` lê `result` montado na sessão, ver "Não conferido pelo `@po`"). A B-141 não é usada por esta story.

## Texto proposto para o plano

O `@po` não edita o plano. Para o orquestrador:

**B-129**, coluna de descrição (6 colunas, 7 barras, sem barra dentro de célula):
- trocar "medido em cópia de `1d4348e`" por "medido em cópia de `39552e2`";
- trocar "`[].concat(items ?? [])` na tabela" por "`([] as L).concat(items ?? [])` na tabela, com `L` o tipo da lista (a forma `[].concat(items ?? [])` sem o tipo o `typecheck` já reprova)";
- trocar "(0/2440 com a entrada de 27 chaves da B-122)" por "(0/2455 com as 17 entradas)";
- trocar "(2, 1 e 2 testes nos consumidores) e o código de hoje segue verde (0/99)" por "(2, 1 e 2 testes na suíte de 2457) e o código de hoje segue verde (0/2457)";
- acrescentar, depois de "Não lançam: usam o item solto como evidência local.": "Da mesma classe, também vivas hoje e mortas com a entrada: a forma normalizar (`Array.isArray(items) ? items : items ? [items] : []`, tabela e exportação) e `[items].flatMap((x) => x ?? [])` (tabela e exportação). Embrulho que descarta o item solto é equivalente para essa entrada e fica declarado no comentário.";
- trocar "Proposta: entrada `items é um item solto` (+2 testes)." por "Proposta (story `REL-FIX-087`, GO 9/10 do `@po`): entrada `items é um item solto` com o item de `items parecido com lista`, mais dois comentários só acrescentados (+11 −0), +2 testes (2455 para 2457 em `39552e2`).".

**B-129**, coluna de critério: trocar "as três reescritas morrem" por "as reescritas exigidas na story `REL-FIX-087` (TF, EF, TC, TN, EN, TFM, EFM) morrem". Responsáveis, dependência e estimativa não mudam.

**B-131**, coluna de descrição: acrescentar ao fim da frase "Com uma entrada `{ find: 'x', ... }` só na cópia, as três caem (2, 1 e 2 testes nos consumidores, 103)" o trecho "(medido sobre as 17 entradas; depois da B-129 a base é 2457 e o esperado é base + 2 = 2459: não medido)". Critério "base + 2" não muda.

## File List (prevista)

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/support/laudo-items-nao-lista.ts` | uma entrada nova (`items é um item solto`) depois de `items com todas as chaves de métodos de lista`; bloco novo de 7 linhas de comentário no topo; 3 linhas novas no comentário da lista; `git diff --numstat` esperado +11 −0 |
| `docs/stories/REL-FIX-087.fixture-items-nao-lista-uma-entrada-com-items-igual-a-um-item-solto-so-teste.md` | esta story (checkboxes, File List real, Dev Agent Record, Change Log) |
| `docs/qa/gates/REL-FIX-087-*.yml` | gate do `@qa` (no fim) |

Nenhum arquivo de `web/src` entra; `lab-evolucao-items-nao-lista.test.ts` e `api-handlers-lab.test.ts` não mudam.

## File List

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/support/laudo-items-nao-lista.ts` | entrada `items é um item solto` depois de `items com todas as chaves de métodos de lista`; bloco de 7 linhas de comentário depois da linha 14; 3 linhas no comentário da lista entre as antigas 34 e 35; `git diff --numstat` contra `39552e2`: `11 0` |
| `docs/stories/REL-FIX-087.fixture-items-nao-lista-uma-entrada-com-items-igual-a-um-item-solto-so-teste.md` | status, caixas, File List, Dev Agent Record, Change Log |

Sem diff em `web/src`, `.github/`, `supabase/`, `lab-evolucao-items-nao-lista.test.ts` e `api-handlers-lab.test.ts` (`git diff --stat` vazio para esses caminhos).

## Dev Agent Record

**2026-12-14, Dex (`@dev`), modo YOLO.** Branch `local/b129` sobre `f119c06` (story Ready), worktree `wt-b129`. Node v22.23.5 (CI 22.18.0).

**Implementação.** As três passagens (bloco do topo, frase da lista, entrada) copiadas da subseção "Textos exatos e regra de parada do gate" e do AC1, sem desvio de texto. Conferido: o arquivo resultante é byte a byte igual à referência do `@po` (`cmp` sem diferença); o objeto da entrada aparece 2 vezes no arquivo (linha `:55`, antes `:45`, e a nova `:62`) e o `µ` das duas é o mesmo code point, U+00B5 (MICRO SIGN, categoria Ll). Fora do ASCII nas linhas acrescentadas: só `µ` (na entrada) e letras acentuadas (`â`, `ã`, `ç`, `é`, `ê`, `ó`); nenhum `µ` nos comentários.

**IDS.** Harness de mutantes: ADAPT do harness do `@po` (`scratchpad/po-b129/h.py`), reescrito em `scratchpad/dev-b129/h.py` com os textos "De"/"Para" conferidos contra a seção "Mutantes" desta story e, para M1 e M3, contra `REL-FIX-071*.md:113` e `:115`. Cada cenário numa cópia nova `git archive f119c06` do repositório inteiro, fora da árvore, `web/node_modules` por link só na cópia; "fixture nova" = cópia do arquivo do worktree. Toda troca falha se não casar exatamente uma vez (casou uma vez em todos os cenários). Fixture: REUSE do arquivo existente (só acréscimos).

**Rebase: não feito.** A instrução do orquestrador foi trabalhar em `local/b129` sem trocar de branch, com 2457 esperados; a base medida é `39552e2`. O ref local `origin/main` está em `e3b035d`, com commits depois de `39552e2` (entre eles a `REL-FIX-088`, que muda `web/tests/unit/guardrails/erros-nos-componentes.test.ts`); nenhum dos 13 arquivos alterados ali é a fixture, os dois consumidores, `route.ts` ou `transform-laudo-data.ts`. Contagem da suíte sobre `e3b035d`: não medida. Fica para o orquestrador.

**Medições (suíte = `npm test` da raiz da cópia; consumidores = os dois arquivos que importam a fixture).** "Antes" = fixture de `39552e2` (17 entradas); "depois" = fixture nova (18), `numstat` `11 0` em todos os cenários "depois".

| Cenário | Antes: suíte, `lint`, `typecheck` | Depois: suíte, `lint`, `typecheck` | Testes que caem (depois) |
|---|---|---|---|
| sem mutante | 0/2455, piso OK, 0, 0 | **0/2457**, piso OK, 0, 0; consumidores 0/103 | nenhum |
| TF | 0/2455, 0, 0 | **2/2457**, 0, 0 | `AC1/AC2 [items é um item solto]`, `AC6` |
| TC | 0/2455, 0, 0 | **2/2457**, 0, 0 | os mesmos |
| TN | 0/2455, 0, 0 | **2/2457**, 0, 0 | os mesmos |
| TFM | 0/2455, 0, 0 | **2/2457**, 0, 0 | os mesmos |
| EF | 0/2455, 0, 0 | **1/2457**, 0, 0 | `GET /api/lab/export [LAB-FIX-012 AC5]` |
| EN | 0/2455, 0, 0 | **1/2457**, 0, 0 | o mesmo |
| EFM | 0/2455, 0, 0 | **1/2457**, 0, 0 | o mesmo |
| D2t (AC11, controle) | 0/2455, 0, 0 | **0/2457 (viva)**, 0, 0 | nenhum, como declarado |
| PC (fronteira B-131) | 0/2455, 0, 0 | **0/2457 (viva)**, 0, 0 | nenhum, como declarado |
| TAF (controle) | não rodado | 2/2457 | `AC1/AC2 [items parecido com lista]`, `AC6` |
| TSP (controle) | não rodado | 24/2457 | inclui `AC1/AC2 [items é um item solto]` |
| L1 | não rodado | 0/2457, 0, 0 | nenhum |
| L2 | não rodado | 0/2457, 0, 0 | nenhum |
| L3 | não rodado | 0/2457, 0, 0 | nenhum |

Mutantes antigos (AC4, consumidores, antes/depois): QA3 1/101 e 1/103; QA5 6/101 e 6/103; T4r 6/101 e 6/103; E1r 1/101 e 1/103; M1 (texto de `REL-FIX-071*.md:113`) 1/101 e 1/103; M3 (texto de `:115`) 8/101 e 8/103. Mesmos testes caem antes e depois.

**Gate de saída (raiz do worktree, `web/node_modules` por link temporário, removido antes de cada commit):** `npm run lint` saída 0; `npm run typecheck` saída 0; `npm test` saída 0, **tests 2457, pass 2457, fail 0, cancelled 0, skipped 0, todo 0**, "**Piso de cobertura: OK.**"; `npm run check:migrations` saída 0 ("Migration integrity PASS: 45 active file(s), SHA-256 raw bytes, 7 disclosed transition(s).").

**AC5 a AC9.** `git diff --numstat` da fixture `11 0`; nenhuma linha existente alterada (linhas 9 a 14 intactas); consumidores e `web/src` sem diff; nenhuma entrada com chave de método mais `length` (B-131 não antecipada). Varredura de invisíveis por Python (Cc fora `\n`, Cf, Zl, Zp, Co, Zs fora U+0020, CR) na fixture e nesta story: 0 e 0. Valores da entrada copiados da antiga linha `:45`; nenhuma afirmação clínica.

**Não conferido pelo `@dev`:** rebase e contagem sobre `e3b035d`; TC0, EC, TOF, TCA, A2, A3 (controles não exigidos); `lint` e `typecheck` dos mutantes antigos (só consumidores); TAF, TSP e L2, L3 sem a entrada; CI (Node 22.18.0) e E2E; CodeRabbit (N/A neste projeto; sem WSL neste ambiente). Leituras não feitas: ver a primeira caixa de "Tarefas".

## Validação do `@sm` (`story-draft-checklist`)

| Seção | Resultado | Nota |
|---|---|---|
| 1. Objetivo e contexto | OK | Problema em linguagem simples e no código com `arquivo:linha`; valor; dependência B-122; fronteira com a B-131 |
| 2. Orientação técnica | OK | Linha exata da entrada, motivo de cada campo, alternativas A a D, texto exato dos comentários e dos mutantes, medidos em `39552e2` |
| 3. Referências | OK | Plano `:179` e `:181`, story e gate da `REL-FIX-084`, testes com linha |
| 4. Autocontida | OK | Medições com números e profundidade (suíte ou consumidores); limites em "Não conferido" |
| 5. Testes | OK | AC1 a AC10 testáveis; 10 mutantes com antes e depois; antigos e legítimas com os mesmos números; fronteira medida |
| 6. CodeRabbit | N/A | Sem seção de CodeRabbit nas stories deste projeto; só teste |

Resultado: **GO para o `@po`**, com D1 a D7 abertas. Olhar primeiro: D3 (o plano cita três reescritas; há dez vivas) e as "Divergências" (a forma literal `[].concat` o `typecheck` já reprova).

## QA Results

**2026-12-14, Quinn (`@qa`). Decisão: CONCERNS, não bloqueante, sem iteração do `@dev`.** Gate: `docs/qa/gates/REL-FIX-087-fixture-items-nao-lista-uma-entrada-com-items-igual-a-um-item-solto-so-teste.yml`. Revisão independente, por execução, em cópias `git archive` do repositório inteiro fora da árvore (`.../scratchpad/qa-b129/`), `web/node_modules` por link só nas cópias, Node v22.23.5.

**Gate local (cabeça `a062889`):** `lint` 0; `typecheck` 0; `npm test` 2457/2457, 0 falhas, 0 skipped, 0 todo, "Piso de cobertura: OK."; `check:migrations` PASS (45). Base `39552e2`: 2455/2455 (+2). **Depois do rebase:** cópia de `e3b035d` com a fixture desta story: **2461/2461**, piso OK (número esperado no CI depois do rebase).

**Diff:** fixture +11 −0 (só linhas acrescentadas; linhas 9 a 14 intactas) e a story; `web/src`, `.github/`, `supabase/` e os dois consumidores sem diff; 0 `skip`, `todo` ou `only`.

**Comentários:** os dois textos da subseção "Textos exatos" estão no arquivo letra a letra, uma vez cada, nos lugares ditos (script). Nenhuma frase desmentida por execução: os três exemplos morrem; D2t (descarta) segue vivo, 0/2457, `typecheck` 0; D1 cai só no `AC3` (outro teste), 1/2455 e 1/2457; `isStoredResultadoIA` aceita as 18 entradas (sonda). Valores da entrada: cópia literal do item de `items parecido com lista` (linhas 55 e 62), `µ` U+00B5.

**Reescritas:** as sete exigidas (TF, TC, TN, TFM, EF, EN, EFM): 0/2455 com `lint` 0 e `typecheck` 0 antes; 2/2457 (tabela: `AC1/AC2 [items é um item solto]`, `AC6`) e 1/2457 (exportação: `GET /api/lab/export [LAB-FIX-012 AC5]`) depois. Dez próprias da classe (Q1 a Q10): nove com `lint` 0 e `typecheck` 0, todas vivas antes e mortas depois; Q7 (`Array.prototype.flat.call`) já reprovada pelo `typecheck`. **0 burla da classe.** PC (fronteira B-131) segue viva. Antigos (consumidores): QA3 1 e 1, E1r 1 e 1, QA5 6 e 6, T4r 6 e 6.

**Achados (regra de parada):** nenhum na lista que pede iteração. TEST-RF87-01 (low, redação): "no lugar de `Array.isArray`" com o terceiro exemplo que mantém `Array.isArray`; o conteúdo verificável é verdadeiro; vai para o plano (proposta junto da B-131). Condições: rebase sobre `e3b035d` com gate refeito (2461) e CI do PR verde.

**Não conferido pelo `@qa`:** CI (Node 22.18.0); `lint` e `typecheck` sobre `e3b035d`; M1, M3, L1 a L3, TAF, TSP e os controles EC, TOF, TCA, TC0, A2, A3; antigos na suíte inteira; CodeRabbit (indisponível).

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-14 | 0.1 | Story criada em Draft a partir da linha B-129 e da `REL-FIX-084`; base 2455 em `39552e2` (lint 0, typecheck 0); dez reescritas da família "embrulhar em lista" vivas na suíte (0/2455) e mortas com a entrada (tabela 2, exportação 1; suíte 2457); `[].concat` literal reprovado pelo `typecheck` (divergência da linha); mutantes antigos, controles e formas legítimas sem mudança de contagem; reescrita da B-131 segue viva (fronteira) | `@sm` (River) |
| 2026-12-14 | 0.2 | Validação do `@po`: GO 9/10. Medições refeitas (base 2455; fixture nova 2457, `numstat` +11 −0, `lint` 0, `typecheck` 0; TF, EF, TC, TN, EN, TFM vivas e mortas; TC0 com `typecheck` 2; PC viva; antigos com os mesmos números). Ataque: A2 e A3 morrem; D2t (descarta) sobrevive, D1 e D4 já morrem; frase de limite do `@sm` falsa, reescrita. D1 a D7 decididas; AC3 com sete exigidas; AC4, AC7 revistos; AC11 novo; textos exatos, regra de parada (máx. 2 iterações) e texto para o plano. Draft → Ready | `@po` (Pax) |
| 2026-12-14 | 0.3 | Implementação: entrada `items é um item solto` e os dois comentários do `@po`, texto exato (`numstat` `11 0`). Sete reescritas exigidas vivas antes (0/2455, `lint` 0, `typecheck` 0) e mortas depois (tabela 2/2457, exportação 1/2457); D2t e PC seguem vivas; antigos, TAF, TSP e L1 a L3 com os números da story. Gate: `lint` 0, `typecheck` 0, 2457/2457, piso OK, `check:migrations` PASS. Sem rebase sobre `e3b035d` (não medido). Ready → InReview | `@dev` (Dex) |
| 2026-12-14 | 0.4 | Gate do `@qa`: CONCERNS, não bloqueante, sem iteração. 2457/2457 (base 2455; 2461 sobre `e3b035d` com a fixture), `lint` 0, `typecheck` 0, `check:migrations` PASS; sete exigidas e dez próprias refeitas, 0 burla; TEST-RF87-01 (low, redação) para o plano. Status segue InReview | `@qa` (Quinn) |
| 2026-12-14 | Orquestrador | Status: InReview → Done. PR #162 mesclado (`c4a1944`); CI do PR run `49314687140` (cabeça `ef9a210`), tentativa 1: 11 jobs success e 1 skipped, 2541 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, sem repetição de job nem de teste; CI do `main`, run `49340147140`: um job repetido: na tentativa 1 o job "E2E Smoke (webkit-smoke)" foi cancelado pelo limite de 20 min parado no passo "Initialize containers", sem rodar nenhum teste, e os outros 10 jobs passaram (2541 testes); repetido uma vez só esse job (tentativa 2): 11 jobs success e 1 skipped, smoke 3 passed, nenhuma repetição de teste dentro dos jobs; deployment de Production `8542170814` success. |
