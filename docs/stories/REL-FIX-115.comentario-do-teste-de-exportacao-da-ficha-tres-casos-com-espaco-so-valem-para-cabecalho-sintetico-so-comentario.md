# REL-FIX-115 — Teste da exportação da ficha: comentário dizendo que os três casos com espaço nas pontas só valem para cabeçalho sintético (só comentário)

**Status:** Draft (`@sm`, 2026-12-15)
**Tipo:** só comentário de teste (SDC) · **Data:** 2026-12-15
**Origem:** item **B-170** de `docs/plano-conclusao-2026-12.md:220` (linha que começa com `| B-170 |`), achado low **OBS-RF111-01** do gate da `REL-FIX-111`: `docs/qa/gates/REL-FIX-111-exportacao-da-ficha-avisa-arquivo-parcial-pelos-cabecalhos-x-export.yml` (`issues:` linha 138; `severity: low`, `blocking: false`, `recommendation` na linha 149).
**Executor:** `@dev` · **Gate:** `@qa` · **Validação:** `@po` · **Estimativa:** 0,05 d (a do plano; palpite, mantido).
**Dependência:** B-78 (`REL-FIX-111`) no `main`; está (o arquivo e o gate existem na base).
**Árvore do levantamento:** worktree `wt-b170`, branch `local/b170`, base `bd946b29b9bfbb85930f410852ad4938f99d3ca3` (`main` de hoje). Sem push.
**Numeração:** `REL-FIX-115` indicada pelo orquestrador. **Nenhuma linha nova do plano** (as reservadas B-179 e B-180 não são necessárias; ver "Perguntas ao dono").
**Sem banco, sem migration, sem E2E, sem tela, sem `web/src`, sem `.github/`, sem `supabase/`, sem `.aiox-core/` e sem `.claude/`.** Muda um arquivo: `web/tests/unit/lab-export-download.test.ts`, só comentário.
**Como foi conferido:** leitura mais **execução** em cópia `git archive HEAD` fora da árvore (`/tmp/claude-0/s/944647417887/scratchpad/m170`), com `web/node_modules` por link só na cópia (a árvore não recebeu link), Node v22.23.5. Scripts e saídas ficam no scratchpad (não versionados). **Navegador não conferido** (só o Node).

## Problema

### Em linguagem simples (para o dono)

Na ficha do paciente, depois de baixar a planilha, a tela pode avisar que o arquivo saiu incompleto. Esse aviso lê dois "recados" que o servidor manda junto com o arquivo (cabeçalhos `X-Export-Truncated` e `X-Export-Skipped`). O teste dessa leitura (`REL-FIX-111`) tem uma lista de recados **inválidos** que a tela tem de ignorar. Três itens dessa lista são recados com **espaço sobrando no começo ou no fim** (` 3`, `3 ` e `total=250; limit=200 `).

O gate do `@qa` mediu que, num recado de verdade (objeto `Headers` do próprio Node, o mesmo tipo que o navegador usa), o espaço das pontas **é cortado antes de chegar ao código**: `" 3 "` chega como `"3"` e a tela mostra o aviso. Os três itens só são "inválidos" no teste porque o teste usa um recado de mentira (um `Map` simples) que devolve o texto cru. Não há risco: o servidor nunca manda espaço nas pontas (`web/src/app/api/lab/export/route.ts:224-227`), e `"3"` é um número válido. O problema é de **leitura do teste**: quem lê a lista pode achar que o navegador entrega esses três casos com espaço e que a tela os recusa. Esta story só **escreve no teste** que esses três casos valem para recado sintético. Nenhum teste muda, nenhum é removido ou afrouxado.

### No código (lido na base `bd946b2`)

- `web/tests/unit/lab-export-download.test.ts` (735 linhas, 33 testes): `cabecalhosExport` (`:548`, JSDoc `:547` "Cabeçalhos sintéticos: só os dois X-Export-*, sem diferença de maiúsculas no nome") monta um `Map` e devolve `{ get }` com busca por `name.toLowerCase()`, sem aparar o valor. `fakeResponse` (`:62`) faz o mesmo para os testes que passam por `runExportDownload`.
- Os três casos: `'total=250; limit=200 '` em `TRUNCATED_INVALIDOS` (`:555`, item na `:560`); `' 3'` e `'3 '` em `SKIPPED_INVALIDOS` (`:576`, itens nas `:584` e `:585`). Usados nos testes `REL-FIX-111 AC2` (cabeçalho inválido de `X-Export-Truncated` e de `X-Export-Skipped`).
- O módulo lido: `web/src/lib/lab/export-download.ts`: `POSITIVE_INTEGER = /^[1-9][0-9]*$/` e `TRUNCATED_HEADER = /^total=([0-9]+); limit=([0-9]+)$/` recusam espaço nas pontas; `exportPartialNotice` (`:166`) lê `headers.get(...)`. O módulo **não** apara; quem apara é o `Headers` do Fetch. Nada disso muda.
- A rota monta os dois cabeçalhos só no 200: `route.ts:224-227` (`truncationHeaders`; `:225` `X-Export-Truncated`, `:226` `X-Export-Skipped`). Conferido: a rota nunca coloca espaço nas pontas (`total=${totalLaudos}; limit=${EXPORT_LAUDO_LIMIT}` e `String(skippedLaudos)`).

## Estado de hoje, medido (cada afirmação da linha B-170)

Medido na cópia `m170` (`git archive` da base), com uma sonda temporária chamando `exportPartialNotice` com `Headers` reais e com o `Map` sintético do próprio teste (a sonda foi apagada da cópia; não está na árvore).

| # | Afirmação da linha B-170 | Medida | Reproduzido |
|---|---|---|---|
| E1 | com `Headers` reais o valor chega aparado: `X-Export-Skipped` `" 3 "` vira `"3"` e gera o aviso | `Headers` real: `" 3 "` -> aviso de 3 ilegíveis ("Arquivo pronto, mas incompleto. 3 laudos concluídos não pud..."); `Map` sintético: `null` | sim |
| E2 | `" 3"` e `"3 "` só são inválidos com o `Map` sintético | `Headers` real: os dois dão o aviso de 3 ilegíveis; `Map`: os dois dão `null` | sim |
| E3 | `"total=250; limit=200 "` só é inválido com o `Map` sintético | `Headers` real: dá o aviso de truncamento ("Arquivo pronto, mas parcial. Só entraram os 200 laudos mais..."); `Map`: `null` | sim |
| E4 | efeito do aparo nos testes | trocar o `Map` de `cabecalhosExport` por `new Headers()` na cópia: 33 testes, **31 passam e 2 falham**, os dois `REL-FIX-111 AC2` de valores inválidos (`X-Export-Truncated` e `X-Export-Skipped`). Cópia restaurada depois | sim (resultado novo; a linha não o cita) |
| E5 | "sem risco: a rota nunca manda espaço, `route.ts:224-227`" | `route.ts:225-226` monta `total=<n>; limit=<n>` e `String(n)`; sem espaço nas pontas | sim (leitura) |
| E6 | linha cita `route.ts:224-227` | `:224` abre `truncationHeaders`, `:225-226` os dois cabeçalhos, `:227` fecha | sim |
| E7 | base do teste: 33 testes no arquivo | `node --test tests/unit/lab-export-download.test.ts` na cópia: 33 pass, 0 fail | sim |

Medida a mais, útil para a redação (não está na linha): com `Headers` real, **TAB** nas pontas também é aparado (`"\t3"` e `"3\t"` dão o aviso); **NBSP** (U+00A0) nas pontas **não** é aparado (`"\u00a03"` e `"3\u00a0"` dão `null`). Por isso o comentário fala só de espaço comum e TAB e não generaliza para "espaço em branco".

## Valor

O arquivo `lab-export-download.test.ts` é a prova de que a ficha só avisa com cabeçalho bem-formado. A lista de inválidos descreve, para três itens, um caso que o navegador não produz; sem o comentário, o próximo `@dev` pode (a) "corrigir" o módulo para recusar espaço e quebrar o aviso que hoje funciona com valor aparado, ou (b) achar que a tela recusa `" 3 "` no uso real. O comentário fecha essa leitura errada ao custo de zero risco de código.

## Comportamento esperado

- `web/tests/unit/lab-export-download.test.ts` muda **só em comentário**: nenhuma asserção, amostra, lista, nome de teste ou helper muda; nenhum teste é removido, pulado ou afrouxado.
- O comentário diz, com o texto da seção "Texto do comentário (proposta)", que os três itens (`' 3'`, `'3 '`, `'total=250; limit=200 '`) só são inválidos para cabeçalho sintético (o `Map` de `cabecalhosExport`/`fakeResponse`), que o `Headers` do Fetch apara espaço nas pontas, e que a rota nunca manda espaço.
- `web/src`, rota, componente e demais testes ficam sem diff.

## Desenho

**Opção fixada (A): só comentário, dois pontos.** Um bloco curto acima de `TRUNCATED_INVALIDOS` (`:555`), que vale para as duas listas, e uma linha de remissão ao lado dos itens `' 3'` e `'3 '` em `SKIPPED_INVALIDOS`, para o leitor que cai direto nela. Comentário entre itens de array não muda nenhum token.

### Texto do comentário (proposta do `@sm`; o `@dev` pode ajustar a redação, não o conteúdo)

Bloco acima de `const TRUNCATED_INVALIDOS`:

```ts
// REL-FIX-115 (B-170, achado OBS-RF111-01): os três itens com espaço nas pontas ('total=250; limit=200 '
// aqui; ' 3' e '3 ' em SKIPPED_INVALIDOS) só são inválidos para cabeçalho sintético: o Map de
// cabecalhosExport e de fakeResponse devolve o texto cru. Com `Headers` reais (Node v22.23.5) o valor
// chega aparado nas pontas (espaço comum e TAB; NBSP não), e ' 3 ' chega como '3' e gera o aviso. Num
// fetch real esses três casos não chegam com espaço, e a rota nunca manda espaço
// (web/src/app/api/lab/export/route.ts:224-227). Ficam aqui por defesa do módulo, que recusa o espaço
// quando ele chega; navegador não conferido.
```

Linha ao lado dos dois itens de `SKIPPED_INVALIDOS`:

```ts
  // Só inválidos com cabeçalho sintético (ver o comentário acima de TRUNCATED_INVALIDOS).
  ' 3',
  '3 ',
```

Frases a conferir por execução (cada uma é medida desta story, linhas E1 a E3 e a "medida a mais"): "só inválidos para cabeçalho sintético"; "com `Headers` reais o valor chega aparado (espaço comum e TAB; NBSP não)"; "`' 3 '` chega como `'3'` e gera o aviso"; "a rota nunca manda espaço (`route.ts:224-227`)". A frase "navegador não conferido" mantém o limite honesto da medida (só o Node).

**Alternativa (B): teste novo com `Headers` reais** (base + 1 ou mais): prova em vez de comentário, mas o plano pede explicitamente "comentário no teste sem mudar asserção". Recusada: fora do escopo da linha; ver pergunta 1 ao dono.
**Alternativa (C): remover os três itens da lista.** Recusada: a linha proíbe teste removido ou afrouxado, e os itens ainda guardam o módulo contra regressão para cabeçalho que chegue com espaço.

## Critérios de Aceitação

1. **AC1 (só comentário).** O diff de `web/tests/unit/lab-export-download.test.ts` contra a base tem só linhas de comentário adicionadas (0 linhas removidas; `git diff --numstat` com segunda coluna 0); a saída do TypeScript com `removeComments: true` e a lista de tokens do `createScanner` (sem trivia) são iguais às da base; o arquivo continua com 33 testes e os mesmos 33 nomes.
2. **AC2 (o comentário cita os três casos e diz o motivo).** O comentário nomeia `' 3'`, `'3 '` e `'total=250; limit=200 '`, diz que só valem para cabeçalho sintético (o `Map`), que o `Headers` do Fetch apara espaço nas pontas, que a rota nunca manda espaço (`route.ts:224-227`) e que o navegador não foi conferido.
3. **AC3 (frases verdadeiras por execução).** Em cópia `git archive`, com `Headers` reais: `" 3"`, `"3 "` e `" 3 "` em `X-Export-Skipped` dão o aviso de 3 ilegíveis e `"total=250; limit=200 "` em `X-Export-Truncated` dá o aviso de truncamento; com o `Map` do teste, os quatro dão `null`. TAB nas pontas também é aparado e NBSP não é, se o comentário disser isso.
4. **AC4 (nenhum teste afrouxado).** Arquivo **33 de 33** (base 33); suíte **base + 0** (base informada pelo orquestrador: **2748** testes no commit `bd946b2`; resultado esperado: 2748); as duas listas, as asserções e os helpers iguais byte a byte fora dos comentários; os três itens continuam nas listas.
5. **AC5 (invariantes do gate).** `npm run lint` 0, `npm run typecheck` 0, `npm test` verde com "Piso de cobertura: OK.", `npm run check:migrations` sem alteração; `web/src`, `supabase/`, `.github/` e demais testes sem diff; só o teste e esta story mudam (mais o gate do `@qa`).
6. **AC6 (sem invisíveis).** O teste e a story passam na varredura Python (Unicode Cf, Zs fora de U+0020 e CR). O comentário escreve NBSP como texto (`NBSP`, `\u00a0` entre crases no comentário é só texto ASCII), nunca o caractere.

## Teste e mutantes

**Contagem esperada:** base **2748** + **0** = **2748** (arquivo: 33 + 0). A contagem de 2748 é a informada pelo orquestrador e **não foi medida nesta story** (ver "Não conferido"); o `@dev` e o `@qa` medem na base e depois do diff.

**Mutantes: não cabem.** Uma mudança só de comentário não altera o comportamento de nenhum token, então nenhum mutante do código pode "morrer" por causa dela, e um mutante de comentário (apagar ou trocar o texto) não reprova nenhum teste por definição. Em vez de lista de mutantes, o gate usa três **sondas**, todas em cópia `git archive`, nunca na árvore:

| Id | Sonda | Resultado esperado |
|---|---|---|
| S1 | AC1: `git diff --numstat` (adições, 0 remoções) e igualdade de tokens e de `removeComments` com a base | iguais |
| S2 | AC3: `exportPartialNotice` com `Headers` reais e com o `Map` sintético para `' 3'`, `'3 '`, `' 3 '`, `'total=250; limit=200 '` (e TAB e NBSP, se citados) | `Headers`: avisos; `Map`: `null` (reproduz E1 a E3) |
| S3 | Controle da frase: trocar o `Map` de `cabecalhosExport` por `new Headers()` | 31 de 33 passam, os dois `REL-FIX-111 AC2` de valores inválidos falham (reproduz E4); prova que o comentário descreve um fato que o teste de hoje esconde |

Se o `@qa` quiser um mutante, o único com sentido é o de **conteúdo**: mudar o texto do comentário para uma frase falsa (por exemplo "a rota manda espaço") e conferir que o gate reprova **por revisão**, não por teste. Não é mutante de código e não entra na contagem.

## Tarefas (ordem TDD; aqui o "teste" é a conferência por execução)

- [ ] T1. Na cópia da base, refazer S2 e S3 e confirmar E1 a E4 (vermelho esperado: nenhum; o comentário ainda não existe).
- [ ] T2. Inserir o comentário (bloco acima de `TRUNCATED_INVALIDOS` e a linha de remissão em `SKIPPED_INVALIDOS`) em `web/tests/unit/lab-export-download.test.ts`; nada mais.
- [ ] T3. Conferir S1 (numstat só adições, tokens e `removeComments` iguais, 33 testes e nomes iguais).
- [ ] T4. Rodar `lint`, `typecheck`, `npm test` (2748, "Piso de cobertura: OK."), `check:migrations`.
- [ ] T5. Varrer o teste e a story com Python (Cf, Zs fora de U+0020, CR) antes do commit.
- [ ] T6. Atualizar a File List e o Change Log; entregar ao `@qa`.

## Riscos

- **Comentário que envelhece:** se alguém trocar o `Map` por `Headers` reais no helper, os dois testes `AC2` vão falhar (E4) e o comentário passa a explicar a falha. Mitigação: o comentário cita o motivo, não só o fato.
- **Generalização falsa** ("espaço em branco é aparado"): medido que NBSP não é. Mitigação: o texto fala em espaço comum e TAB.
- **Medida só no Node:** o navegador pode aparar diferente. Mitigação: o comentário diz "navegador não conferido"; a prova em navegador fica na B-174 (`REL-FIX-111`, condição aberta no plano).
- **Linha do plano ainda cita `route.ts:224-227`:** conferido, bate na base (E6); se a rota mudar, o número envelhece (risco igual ao do resto do arquivo).

## Fora de escopo

- Código, asserções, listas, helpers e nomes de teste (só comentário).
- Teste novo com `Headers` reais (alternativa B; pergunta 1).
- Mudar o módulo `export-download.ts` para aparar ou recusar espaço; mudar a rota.
- Prova em navegador (B-174).
- Plano e `docs/STATUS.md` (o `@sm` não edita; o orquestrador fecha a linha B-170 depois do merge).

## Não conferido (registro do `@sm`)

- A contagem **2748** da suíte na base `bd946b2`: é a do orquestrador; `npm test` completo não foi rodado nesta story (só o arquivo `lab-export-download.test.ts`, 33 de 33, na cópia).
- `npm run lint`, `npm run typecheck`, `check:migrations` e o piso de cobertura: não rodados (a story não muda código; o `@dev` e o `@qa` rodam).
- Navegador: não conferido (só Node v22.23.5). O Fetch de outros navegadores e do ambiente da Vercel não foi medido.
- Comportamento de `Headers` com LF e CR no valor: não medido (o comentário não os cita).
- Dependência por leitura apenas: que `fakeResponse` (`:62`) tem o mesmo efeito do `Map` de `cabecalhosExport` nos testes que passam por `runExportDownload` (mesma estrutura de `Map` lida; a troca medida em E4 foi só em `cabecalhosExport`).

## Perguntas ao dono (linguagem simples)

1. A linha B-170 pede só um comentário no teste, e a story faz só isso. Você quer, em vez disso (ou além), um teste novo que use o recado de verdade (`Headers`) e prove que `" 3 "` vira o aviso? Sem resposta, a story fica só com o comentário (o teste novo seria outra linha do plano, B-179, e mais testes na contagem). Pergunta de preferência, não bloqueia o merge desta story.

Nenhuma outra decisão ficou ao dono: a linha B-170 já diz a ação (comentário), o limite (nada removido, nada afrouxado) e os gates.

## Divergências entre a linha B-170 do plano e o código desta árvore

Nenhuma encontrada: os três casos, os números `route.ts:224-227` e o arquivo citado batem com a base `bd946b2` (E1 a E7). Um acréscimo medido que a linha não traz: TAB também é aparado e NBSP não (usado só para não generalizar o comentário).

## File List (prevista)

- `web/tests/unit/lab-export-download.test.ts` (só comentário: bloco acima de `TRUNCATED_INVALIDOS` e uma linha em `SKIPPED_INVALIDOS`)
- `docs/stories/REL-FIX-115.comentario-do-teste-de-exportacao-da-ficha-tres-casos-com-espaco-so-valem-para-cabecalho-sintetico-so-comentario.md` (esta story: marcar tarefas, File List e Change Log)
- (do `@qa`, depois) `docs/qa/gates/REL-FIX-115-*.yml`

## Texto proposto para o plano (não editado pelo `@sm`)

Fechamento da linha B-170, depois do merge, em uma linha física com 6 colunas e 7 barras (marcadores `{PR}`, `{merge}` e `{CI}` a preencher pelo orquestrador). Proposta de acréscimo ao texto atual, no fim da coluna 1, antes da coluna de responsáveis:

`**Implementada pela `REL-FIX-115`** (PR {PR}, merge {merge}, CI {CI}): comentário em `web/tests/unit/lab-export-download.test.ts` dizendo que `' 3'`, `'3 '` e `'total=250; limit=200 '` só são inválidos para cabeçalho sintético; `Headers` real apara espaço comum e TAB e não apara NBSP (Node v22.23.5; navegador não conferido); só comentário, `npm test` base + 0.`

Nenhuma linha nova (B-179 e B-180 não usadas).

## Checklist do `@sm` (story-draft-checklist, resumo)

| Item | Resultado |
|---|---|
| Objetivo e contexto claros, com fonte e linha | OK (B-170 `plano:220`; gate `:138` e `:149`; teste `:547-585`) |
| ACs testáveis e ligados à linha B-170 | OK (AC1 a AC6; "nenhum teste removido ou afrouxado" = AC1 e AC4) |
| Escopo mínimo, dentro e fora | OK |
| Medida própria das afirmações da linha | OK (E1 a E7, mais TAB e NBSP) |
| Decisão do dono deixada em aberto, sem decidir | OK (pergunta 1, preferência, não bloqueia) |
| Sem invenção (número só de comando ou arquivo citado) | OK; 2748 marcado como do orquestrador, não medido |
| Mutantes | Não cabem (comentário); sondas S1 a S3 no lugar |
| Sem PII, sem dado clínico | OK |

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-15 | 0.1 | Draft: story da B-170 (achado low OBS-RF111-01 da `REL-FIX-111`), só comentário de teste; medida em cópia `git archive` da base `bd946b2`; sondas no lugar de mutantes. | `@sm` (River) |
