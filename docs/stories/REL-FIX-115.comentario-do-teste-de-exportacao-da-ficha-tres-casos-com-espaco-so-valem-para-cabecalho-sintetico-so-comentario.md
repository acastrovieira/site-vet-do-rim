# REL-FIX-115 — Teste da exportação da ficha: comentário dizendo que os três casos com espaço nas pontas só valem para cabeçalho sintético (só comentário)

**Status:** Done (2026-12-15; PR #188, `e57ef9e`)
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

### Texto do comentário (proposta do `@sm`; SUBSTITUÍDA pelo texto fixado do `@po`, seção "Texto fixado do comentário", abaixo; o `@dev` não ajusta a redação)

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

1. **AC1 (só comentário).** O diff de `web/tests/unit/lab-export-download.test.ts` contra a base tem só linhas de comentário adicionadas (0 linhas removidas; `git diff --numstat` com segunda coluna 0); a saída do TypeScript com `removeComments: true` e a lista de tokens são iguais às da base; o arquivo continua com 33 testes e os mesmos 33 nomes. **Correção do `@po`:** a lista de tokens sai das folhas da AST (`ts.createSourceFile` e `getChildren` recursivo, sem `EndOfFileToken`), não do `createScanner` cru: medido que o `createScanner` sem `reScanTemplateToken` lê errado os template literals do arquivo e engole comentários dentro de um token, dando "diferente" falso (504 tokens dos dois lados, primeira diferença no token 477); pelas folhas da AST, 6124 e 6124, iguais, 0 erro de parse. O arquivo final é o da seção "Texto fixado do comentário" (SHA-256 fixado lá).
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
| S1 | AC1: `git diff --numstat` (adições, 0 remoções) e igualdade de tokens (folhas da AST, ver AC1) e de `removeComments` com a base | iguais |
| S2 | AC3: `exportPartialNotice` com `Headers` reais e com o `Map` sintético para `' 3'`, `'3 '`, `' 3 '`, `'total=250; limit=200 '` (e TAB e NBSP, se citados) | `Headers`: avisos; `Map`: `null` (reproduz E1 a E3) |
| S3 | Controle da frase: trocar o `Map` de `cabecalhosExport` por `new Headers()` | 31 de 33 passam, os dois `REL-FIX-111 AC2` de valores inválidos falham (reproduz E4); prova que o comentário descreve um fato que o teste de hoje esconde |

Se o `@qa` quiser um mutante, o único com sentido é o de **conteúdo**: mudar o texto do comentário para uma frase falsa (por exemplo "a rota manda espaço") e conferir que o gate reprova **por revisão**, não por teste. Não é mutante de código e não entra na contagem.

## Tarefas (ordem TDD; aqui o "teste" é a conferência por execução)

- [x] T1. Na cópia da base, refazer S2 e S3 e confirmar E1 a E4 (vermelho esperado: nenhum; o comentário ainda não existe). Feito na cópia `git archive` da cabeça do `@dev` (`008d762`), como pede a lista fechada de sondas do `@po`; o módulo e os helpers são os da base (só o comentário difere). Ver Dev Agent Record.
- [x] T2. Inserir o comentário (bloco acima de `TRUNCATED_INVALIDOS` e a linha de remissão em `SKIPPED_INVALIDOS`) em `web/tests/unit/lab-export-download.test.ts`; nada mais.
- [x] T3. Conferir S1 (numstat só adições, tokens e `removeComments` iguais, 33 testes e nomes iguais).
- [x] T4. Rodar `lint`, `typecheck`, `npm test` (2748, "Piso de cobertura: OK."), `check:migrations`.
- [x] T5. Varrer o teste e a story com Python (Cf, Zs fora de U+0020, CR) antes do commit.
- [x] T6. Atualizar a File List e o Change Log; entregar ao `@qa`.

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

## File List

- `web/tests/unit/lab-export-download.test.ts` (modificado pelo `@dev`; só comentário: 8 linhas acima de `TRUNCATED_INVALIDOS` e 1 linha em `SKIPPED_INVALIDOS`; 9 adicionadas, 0 removidas)
- `docs/stories/REL-FIX-115.comentario-do-teste-de-exportacao-da-ficha-tres-casos-com-espaco-so-valem-para-cabecalho-sintetico-so-comentario.md` (esta story: tarefas, File List, Dev Agent Record, Change Log e Status)
- (do `@qa`, depois) `docs/qa/gates/REL-FIX-115-*.yml`

## Texto proposto para o plano (não editado pelo `@sm`; SUBSTITUÍDO pela seção "Texto proposto para o plano (`@po`)", abaixo)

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

## Validação do `@po`

**Veredito: GO, 9/10.** Confiança alta. Conferido por leitura na cabeça `3293494` (base `bd946b2` + esta story) e por execução numa cópia `git archive HEAD` fora da árvore (`web/node_modules` por link só na cópia; a árvore não recebeu link), Node v22.23.5. O ponto perdido: AC1 mandava comparar tokens pelo `createScanner` cru, método que dá "diferente" falso neste arquivo (corrigido no AC1 e na S1); e a proposta deixava o `@dev` ajustar a redação (agora o texto é fixo).

| # | Ponto | Resultado |
|---|---|---|
| 1 | Template e campos (Status, Origem, Executor, Gate, File List, Change Log) | PASS |
| 2 | Caminhos e linhas citados | PASS (`plano:220` linha B-170; gate da `REL-FIX-111` `:138` `id: OBS-RF111-01` e `:149` `recommendation`; teste com 735 linhas, `:62` `fakeResponse`, `:547` JSDoc, `:548` `cabecalhosExport`, `:555` `TRUNCATED_INVALIDOS`, `:560` item com espaço, `:576` `SKIPPED_INVALIDOS`, `:584` e `:585` os dois itens; `export-download.ts:126` e `:128` as duas regex, `:166` `exportPartialNotice`; `route.ts:224` abre `truncationHeaders`, `:225` e `:226` os dois cabeçalhos, `:227` fecha; tudo por `grep -n` e `sed -n` na cabeça) |
| 3 | UI/tela | N/A (só comentário de teste) |
| 4 | ACs mensuráveis | PASS após correção do AC1 (método dos tokens) |
| 5 | Instruções de teste | PASS (sondas S1 a S3, lista fechada abaixo; mutante de código não cabe) |
| 6 | Segurança e LGPD | PASS (sem `web/src`, sem PII, sem produção) |
| 7 | Tarefas em ordem | PASS |
| 8 | CodeRabbit | N/A (não usado neste fluxo) |
| 9 | Anti-alucinação | PASS (E1 a E7 e TAB/NBSP reproduzidos; 2748 agora medido; um item "não conferido" do `@sm` fechado por execução) |
| 10 | Prontidão do `@dev` | PASS (texto, âncoras, diff e SHA-256 fixados) |

### Releitura do `@po` (por execução, cópia `git archive` da cabeça `3293494`)

| Fato afirmado | Medido |
|---|---|
| Arquivo de teste na base | SHA-256 `2474592f8e336916a813300d5844eaacd1303c8f731a8d57039ebbb46b05d83e` (igual ao de `git show bd946b2:web/tests/unit/lab-export-download.test.ts`); `node --test`: 33 testes, 33 pass, 0 fail |
| E1 a E3: `exportPartialNotice` com `new Headers()` e com `new Response(...).headers` | `' 3'`, `'3 '` e `' 3 '` em `X-Export-Skipped`: aviso "Arquivo pronto, mas incompleto. 3 laudos concluídos não pude..." nos dois, `get` devolve `"3"`; `'total=250; limit=200 '` em `X-Export-Truncated`: aviso "Arquivo pronto, mas parcial. Só entraram os 200 laudos mais...", `get` devolve `"total=250; limit=200"`; com `Map` igual ao do teste: os quatro dão `null` |
| TAB e NBSP | `'\t3'` e `'3\t'`: aviso com `Headers` e com `Response`, `null` com `Map`; `'\u00a03'` e `'3\u00a0'`: `null` nos três (o `get` devolve o valor com o NBSP) |
| E4 (S3): `cabecalhosExport` com `new Headers()` | 33 testes, 31 pass, 2 fail: `not ok 27` e `not ok 28`, os dois `REL-FIX-111 AC2` de valores inválidos (`expected: ~`, `actual:` o aviso de truncamento e o de 3 ilegíveis) |
| Item "não conferido" do `@sm` (`fakeResponse` tem o mesmo efeito) | **Fechado por execução:** só `fakeResponse` com `new Headers()` (e `get` sem `toLowerCase`), `cabecalhosExport` intacto: 33 testes, 31 pass, 2 fail, os mesmos `not ok 27` e `not ok 28`. Por isso o comentário cita os dois helpers |
| Arquivo com o texto fixado (abaixo) | 744 linhas; `git diff --no-index --numstat`: `9 0`; folhas da AST 6124 e 6124, iguais, 0 erro de parse; `removeComments` igual; 33 nomes de teste iguais; `node --test`: 33 pass, 0 fail; `npx eslint` no arquivo: 0; varredura Cf, Zs fora de U+0020 e CR: 0 |
| Gate com o texto fixado (cópia) | `npm run lint` 0; `npm run typecheck` 0; `npm test` 0: 2748 testes, 2748 pass, 0 fail, "Piso de cobertura: OK."; `npm run check:migrations` 0: "Migration integrity PASS: 46 active file(s)" |
| Base da suíte (cópia com o arquivo da base restaurado, `cmp` igual ao de `bd946b2`) | `npm test`: 2748 testes, 2748 pass, 0 fail, "Piso de cobertura: OK." (base + 0 confirmado) |
| `createScanner` cru (método antigo do AC1) | 504 e 504 tokens, mas "diferentes": primeira diferença no token 477, um template literal lido como um token só que inclui comentários do arquivo; método trocado no AC1 |

## Decisões do `@po`

- **D1: texto do comentário fixado pelo `@po`, letra por letra** (seção abaixo). Ajustes sobre a proposta do `@sm`: (a) saiu "Num fetch real esses três casos não chegam com espaço", que generaliza a medida do Node para o fetch em geral; fica só o medido ("Com Headers reais (Node v22.23.5)") e "Navegador não conferido (só o Node)"; (b) "o Map de cabecalhosExport e o de fakeResponse devolvem" (plural; os dois medidos, ver Releitura); (c) a rota é citada também pelo nome `truncationHeaders`, que sobrevive se o número de linha mudar; (d) sem crases dentro do comentário, para não confundir com template literal.
- **D2: escopo só comentário.** A pergunta 1 do `@sm` ao dono (teste novo com `Headers` reais) fica fora desta story e não bloqueia; se o dono pedir, vira a B-179.
- **D3: método dos tokens do AC1 corrigido** (folhas da AST), por medida.
- **D4: B-179 e B-180 não usadas** por esta story.

## Texto fixado do comentário (o `@dev` copia letra por letra)

**Âncora 1:** inserir as 8 linhas abaixo **imediatamente antes** da linha `const TRUNCATED_INVALIDOS: readonly string[] = [` (na base, `:555`; a linha em branco `:554` fica acima do bloco). Coluna 1, sem recuo, cada linha começa com `// `:

```ts
// REL-FIX-115 (B-170, achado OBS-RF111-01): os três itens com espaço nas pontas
// ('total=250; limit=200 ' aqui; ' 3' e '3 ' em SKIPPED_INVALIDOS) só são inválidos
// com cabeçalho sintético: o Map de cabecalhosExport e o de fakeResponse devolvem o
// texto cru. Com Headers reais (Node v22.23.5) o valor chega aparado nas pontas
// (espaço comum e TAB; NBSP não): ' 3 ' chega como '3' e gera o aviso. A rota nunca
// manda espaço (truncationHeaders em web/src/app/api/lab/export/route.ts:224-227).
// Os três ficam por defesa do módulo, que recusa o espaço quando ele chega.
// Navegador não conferido (só o Node).
```

**Âncora 2:** inserir a linha abaixo **entre** `  'abc',` e `  ' 3',` de `SKIPPED_INVALIDOS` (na base, entre `:583` e `:584`), com 2 espaços de recuo:

```ts
  // Só inválidos com cabeçalho sintético (ver o comentário acima de TRUNCATED_INVALIDOS).
```

Nada mais muda no arquivo. Fim de linha LF; o NBSP é escrito como a palavra `NBSP`, nunca o caractere.

**Diff esperado** (contra a base `bd946b2`; números de linha do hunk medidos na cópia):

```diff
@@ -552,6 +552,14 @@
   return { get: (name: string) => headers.get(name.toLowerCase()) ?? null }
 }
 
+// REL-FIX-115 (B-170, achado OBS-RF111-01): os três itens com espaço nas pontas
+// ('total=250; limit=200 ' aqui; ' 3' e '3 ' em SKIPPED_INVALIDOS) só são inválidos
+// com cabeçalho sintético: o Map de cabecalhosExport e o de fakeResponse devolvem o
+// texto cru. Com Headers reais (Node v22.23.5) o valor chega aparado nas pontas
+// (espaço comum e TAB; NBSP não): ' 3 ' chega como '3' e gera o aviso. A rota nunca
+// manda espaço (truncationHeaders em web/src/app/api/lab/export/route.ts:224-227).
+// Os três ficam por defesa do módulo, que recusa o espaço quando ele chega.
+// Navegador não conferido (só o Node).
 const TRUNCATED_INVALIDOS: readonly string[] = [
   '',
   'total=250',
@@ -581,6 +589,7 @@
   '1.5',
   '1e2',
   'abc',
+  // Só inválidos com cabeçalho sintético (ver o comentário acima de TRUNCATED_INVALIDOS).
   ' 3',
   '3 ',
   '9007199254740992',
```

**SHA-256 esperado** de `web/tests/unit/lab-export-download.test.ts` depois da mudança: `aa5746cc4be8daf68dfb0a1006b8c8dcae31b44488741862f1e3240670a9edb5` (744 linhas; base: `2474592f8e336916a813300d5844eaacd1303c8f731a8d57039ebbb46b05d83e`, 735 linhas). Hash diferente é falha do AC1/AC2, sem discussão de redação.

## Sondas (lista fechada; substitui mutantes)

Todas em cópia `git archive` da cabeça do `@dev`, nunca na árvore. Nenhuma outra sonda é exigida para o veredito.

| Id | Sonda | Resultado exigido |
|---|---|---|
| S1 | `sha256sum` do teste; `git diff --numstat` contra a base; folhas da AST (`createSourceFile` + `getChildren`) e `transpileModule` com `removeComments: true`, base contra cabeça; nomes `test('...')` | SHA-256 `aa5746cc...a9edb5` exato; `9 0`; folhas iguais (6124), `removeComments` igual, 33 nomes iguais |
| S2 | `exportPartialNotice` com `new Headers()` e com `Map` igual ao do teste para `' 3'`, `'3 '`, `' 3 '` (Skipped), `'total=250; limit=200 '` (Truncated), `'\t3'`, `'3\t'`, `'\u00a03'`, `'3\u00a0'` (Skipped) | `Headers`: aviso nos seis primeiros, `null` nos dois NBSP; `Map`: `null` nos oito |
| S3 | Na cópia: (a) `cabecalhosExport` com `new Headers()`; (b) separado, só `fakeResponse` com `new Headers()`; restaurar depois | (a) e (b): 33 testes, 31 pass, 2 fail, só os dois `REL-FIX-111 AC2` de valores inválidos |

## Regra de parada para o gate do `@qa`

- **Confere:** (1) S1 a S3; (2) `git diff --name-only` contra a base do PR: só o teste, esta story e o gate; (3) `web/src`, `supabase/`, `.github/`, `.aiox-core/` e os demais testes sem diff; (4) `lint` 0, `typecheck` 0, `npm test` base + 0 (2748 em `bd946b2`; no CI vale a base do `main` do momento + 0) com "Piso de cobertura: OK.", `check:migrations` PASS; (5) varredura de invisíveis no teste, na story e no gate.
- **Volta ao `@dev`** só se: SHA-256 do teste diferente do fixado; qualquer linha removida ou token alterado (S1); arquivo fora da lista do item (2) com diff; total diferente de base + 0; `lint`, `typecheck`, `test` ou `check:migrations` vermelho; invisível não proposital; File List ou Change Log da story faltando.
- **Vira linha nova, sem iteração (low, não bloqueia):** S2 ou S3 com resultado diferente do exigido no Node do CI ou em outra versão do Node (o comentário descreve Node v22.23.5; a correção do texto vai para a B-180); pedido de teste novo com `Headers` reais (B-179, pergunta 1); prova em navegador (já é a B-174); qualquer preferência de redação.
- **Máximo:** 2 iterações do `@dev`. Se a segunda falhar, o `@qa` registra FAIL e devolve ao `@po`, sem terceira.
- **Teto do veredito:** PASS (nada pendente) ou CONCERNS (só achados da lista "linha nova"). Não cabe WAIVED. Sem prova em navegador, o veredito não afirma comportamento de navegador.

## Texto proposto para o plano (`@po`)

Fechamento da linha B-170 (tabela B), uma linha física, 6 colunas e 7 barras; marcadores `{PR}`, `{merge}` e `{CI}` a preencher pelo orquestrador depois do merge. Substitui a linha inteira:

```
| B-170 | **Implementada pela `REL-FIX-115`** (GO 9/10 do `@po` em 2026-12-15; PR {PR}, merge {merge}, CI {CI}): comentário de 9 linhas em `web/tests/unit/lab-export-download.test.ts` (8 acima de `TRUNCATED_INVALIDOS`, 1 em `SKIPPED_INVALIDOS`) dizendo que `' 3'`, `'3 '` e `'total=250; limit=200 '` só são inválidos com cabeçalho sintético (o `Map` de `cabecalhosExport` e de `fakeResponse`); medido pelo `@po` no Node v22.23.5: `Headers` real apara espaço comum e TAB nas pontas e não apara NBSP, e trocar o `Map` de qualquer um dos dois helpers por `Headers` derruba os dois testes `REL-FIX-111 AC2` de valores inválidos (31 de 33); só comentário (9 linhas adicionadas, 0 removidas, tokens iguais), `npm test` 2748 → 2748 (base + 0). Navegador não conferido (B-174). Texto anterior da linha: Achado low OBS-RF111-01 do gate do `@qa` da `REL-FIX-111` (B-78), só comentário de teste: com `Response` e `Headers` reais (Node v22.23.5) o valor do cabeçalho chega aparado, e `X-Export-Skipped` " 3 " vira "3" e gera o aviso; os casos " 3", "3 " e "total=250; limit=200 " do AC2 só são inválidos com o `Map` sintético de `web/tests/unit/lab-export-download.test.ts`. Sem risco (a rota nunca manda espaço, `route.ts:224-227`). Ação proposta: comentário no teste dizendo que esses três casos só valem para cabeçalho sintético. Navegador não conferido. Baixa prioridade | `@dev` `@qa` | B-78 | 0,05 d (palpite) | Comentário no teste sem mudar asserção; nenhum teste removido ou afrouxado; `lint`, `typecheck` e `test` verdes |
```

Nenhuma linha nova agora. Reservadas, só se o gatilho acontecer: B-179 (teste novo com `Headers` reais, se o dono pedir) e B-180 (texto do comentário a corrigir se o Node do CI medir diferente).

## Não conferido pelo `@po`

- Navegador e runtime da Vercel: não medidos (só Node v22.23.5 local).
- Node do CI: não conferido; as frases do comentário valem para a versão medida e dizem qual é.
- `Headers` com LF e CR no valor: não medido (o comentário não cita).
- `npm test` sobre o `main` depois de outros merges: não conferido; o total vale para `bd946b2`.
- O `@po` não aplicou o comentário na árvore (só na cópia); a cópia `po170` e os scripts ficam no scratchpad, fora do repositório.

## Dev Agent Record

**Agente:** `@dev` (Dex), 2026-12-15. Worktree `wt-b170`, branch `local/b170`, cabeça de partida `bd27018`. Node v22.23.5. Sem push.

**Aplicação do comentário.** Gravado por script Python que lê os dois blocos `ts` da seção "Texto fixado do comentário" desta story e insere o primeiro (8 linhas) imediatamente antes de `const TRUNCATED_INVALIDOS: readonly string[] = [` e o segundo (1 linha) entre `  'abc',` e `  ' 3',`. Nenhum ajuste de redação. Resultado: SHA-256 `aa5746cc4be8daf68dfb0a1006b8c8dcae31b44488741862f1e3240670a9edb5` (igual ao fixado), 744 linhas, `git diff --numstat`: `9 0`. Commit `008d762`.

**Sondas** (cópia `git archive` de `008d762` fora da árvore, `web/node_modules` por link só na cópia; cópia e scripts no scratchpad, não versionados):

| Id | Resultado medido | Exigido |
|---|---|---|
| S1 | SHA-256 `aa5746cc...a9edb5`; `git diff --numstat bd946b2 HEAD` no teste: `9 0`; folhas da AST 6124 e 6124, iguais, 0 erro de parse dos dois lados; `transpileModule` com `removeComments: true` igual; nomes `test('...')` 33 e 33, iguais; `node --test` no arquivo: 33 testes, 33 pass, 0 fail | atendido |
| S2 | `new Headers()`: `' 3'`, `'3 '`, `' 3 '`, `'\t3'`, `'3\t'` em `X-Export-Skipped` dão "Arquivo pronto, mas incompleto. 3 laudos concluídos não pude..."; `'total=250; limit=200 '` em `X-Export-Truncated` dá "Arquivo pronto, mas parcial. Só entraram os 200 laudos mais..."; `'\u00a03'` e `'3\u00a0'` dão `null`. `Map` igual ao do teste: `null` nos oito | atendido |
| S3 | (a) `cabecalhosExport` com `new Headers()`: 33 testes, 31 pass, 2 fail (`not ok 27` e `not ok 28`, os dois `REL-FIX-111 AC2` de valores inválidos de `X-Export-Truncated` e de `X-Export-Skipped`); (b) só `fakeResponse` com `new Headers()`, `cabecalhosExport` intacto: 33, 31 pass, 2 fail, os mesmos `not ok 27` e `not ok 28`. Cópia restaurada depois de cada uma (`cmp` igual) | atendido |

**Gate local** (raiz do worktree, com link temporário de `web/node_modules`, removido antes do commit da story): `npm run lint` 0; `npm run typecheck` 0; `npm test` 0: 2748 testes, 2748 pass, 0 fail, "Piso de cobertura: OK." (base 2748 + 0); `npm run check:migrations` 0: "Migration integrity PASS: 46 active file(s)".

**Varredura de invisíveis** (Python: Unicode Cf, Zs fora de U+0020, CR) no teste e nesta story: 0 ocorrências.

**Ocorrência de ambiente:** na primeira tentativa do gate, `web/node_modules` já existia no worktree como diretório (só com `.cache` vazio), e o `ln -s` criou o link dentro dele; `lint`, `typecheck` e `test` falharam por `ERR_MODULE_NOT_FOUND`/`TS2307` (pacotes não achados). Removi o link interno, o `.cache` vazio e o diretório vazio, recriei o link no lugar certo e rodei o gate de novo (resultado acima). Não sei quem criou o diretório (as datas só mostram 16:38, horário da minha execução). Nenhum arquivo versionado envolvido.

**Não conferido pelo `@dev`:** navegador e runtime da Vercel; Node do CI; `Headers` com LF e CR; CodeRabbit (não usado neste fluxo); o T1 foi refeito na cópia da cabeça do `@dev`, não numa cópia separada da base `bd946b2` (o módulo e os helpers não mudaram; só o comentário).

## QA Results

**Revisor:** `@qa` (Quinn), 2026-12-15. **Veredito: PASS** (iteração 0, sem retorno ao `@dev`). Gate: `docs/qa/gates/REL-FIX-115-comentario-do-teste-de-exportacao-da-ficha-tres-casos-com-espaco-so-valem-para-cabecalho-sintetico-so-comentario.yml`. Cabeça revista `0f8d51e` (código `008d762`), base `bd946b2`. Execução só em cópias `git archive` fora da árvore (`web/node_modules` por link só nas cópias), Node v22.23.5; scripts próprios no scratchpad, nenhum do `@dev` ou do `@po` reaproveitado.

| Item da regra de parada | Medido pelo `@qa` | Resultado |
|---|---|---|
| SHA-256 do teste | `aa5746cc4be8daf68dfb0a1006b8c8dcae31b44488741862f1e3240670a9edb5`, 744 linhas | igual ao fixado |
| S1 | `git diff --numstat`: `9 0`; as 9 linhas começam com `//`; folhas da AST 6124 e 6124, iguais, 0 erro de parse; `removeComments` igual; 33 e 33 nomes `test()`, iguais | OK |
| S2 | `new Headers()` e `new Response().headers`: `' 3'`, `'3 '`, `' 3 '`, `'\t3'`, `'3\t'` dão o aviso de 3 ilegíveis, `'total=250; limit=200 '` dá o aviso de truncamento, os dois NBSP dão `null`; `Map` igual ao do teste: `null` nos oito | OK |
| S3 | (a) `cabecalhosExport` com `Headers`: 33, 31 pass, 2 fail (`not ok 27` e `28`, os dois `REL-FIX-111 AC2` de inválidos); (b) só `fakeResponse` com `Headers`: o mesmo; arquivo restaurado (`cmp` igual) | OK |
| Arquivos no diff | só o teste e a story (mais este gate); `web/src`, `supabase/`, `.github/`, `.aiox-core/`, `.claude/` e demais testes: 0 arquivo | OK |
| Gate | cabeça: `lint` 0, `typecheck` 0, `npm test` 0 com 2748 testes, 2748 pass, 0 fail, "Piso de cobertura: OK.", `check:migrations` "Migration integrity PASS: 46 active file(s)"; base `bd946b2`: `npm test` 2748, 2748 pass | base + 0 |
| Invisíveis e PII | Cf, Zs fora de U+0020 e CR no teste e na story: 0; e-mail, CPF, telefone, path de storage nas linhas adicionadas: 0 | OK |
| File List e Change Log | presentes e iguais ao diff | OK |

**O comentário contra o código (não só contra o texto fixado):** `fakeResponse` (`:62`) e `cabecalhosExport` (`:548`) usam `Map` com `get(name.toLowerCase())`, sem aparar; o `Headers` do Node apara espaço comum e TAB e não NBSP (S2); `route.ts:224` abre `truncationHeaders`, `:225` monta `total=${totalLaudos}; limit=${EXPORT_LAUDO_LIMIT}` e `:226` `String(skippedLaudos)`, `:227` fecha, sem espaço nas pontas; `export-download.ts` usa regex ancoradas sem `trim`, então recusa o espaço quando ele chega. As frases batem.

**Linha B-170 do `@po`** conferida por script contra `docs/plano-conclusao-2026-12.md:220`: uma linha física, 7 barras, 6 colunas; colunas 1, 3 a 6 iguais às atuais; "Texto anterior da linha" igual à coluna 2 atual; `{PR}`, `{merge}` e `{CI}` uma vez cada. Copiada sem mudança no gate (`closure_proposals.linha_b_170`). Nenhuma linha nova (B-179 e B-180 não usadas).

**Não conferido pelo `@qa`:** navegador e runtime da Vercel; Node do CI; `Headers` com LF e CR; `lint`, `typecheck` e `check:migrations` na base (só `npm test` na base); CodeRabbit (CLI só no WSL do dono).

**Status:** mantido InReview ([AUTO-DECISION] o `@qa` edita só QA Results e Change Log; o orquestrador põe Done depois do merge).


## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-15 | 0.1 | Draft: story da B-170 (achado low OBS-RF111-01 da `REL-FIX-111`), só comentário de teste; medida em cópia `git archive` da base `bd946b2`; sondas no lugar de mutantes. | `@sm` (River) |
| 2026-12-15 | 0.2 | Validated GO (9/10) — Status: Draft → Ready. AC1 e S1 com tokens pelas folhas da AST (o `createScanner` cru dá diferença falsa, medido); texto do comentário fixado letra por letra com âncoras, diff e SHA-256; sondas S1 a S3 em lista fechada; regra de parada do gate; linha B-170 para o plano; 2748 medido na base e com o comentário. | `@po` (Pax) |
| 2026-12-15 | 0.3 | Implementado: comentário fixado pelo `@po` aplicado por script (9 linhas adicionadas, 0 removidas; SHA-256 `aa5746cc...a9edb5` igual ao fixado); sondas S1 a S3 atendidas; gate local verde (lint 0, typecheck 0, `npm test` 2748/2748 com "Piso de cobertura: OK.", `check:migrations` PASS); varredura de invisíveis 0. Status: Ready → InReview. | `@dev` (Dex) |
| 2026-12-15 | 0.4 | QA gate PASS (iteração 0, sem retorno ao `@dev`): SHA-256 do teste igual ao fixado; S1 a S3 refeitas com script próprio em cópias `git archive`; `npm test` 2748 na base e 2748 na cabeça, piso OK; lint, typecheck e `check:migrations` verdes; 0 invisível; gate em `docs/qa/gates/REL-FIX-115-*.yml`. Status mantido InReview. | `@qa` (Quinn) |
| 2026-12-15 | 0.5 | Status: InReview → Done. PR #188 mesclado (`e57ef9e`); CI do PR run `49603921414` (cabeça `1951a44`), tentativa 1: 11 jobs success e 1 skipped, 2755 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores, sem repetição; CI do `main`, run `49605959003` (`e57ef9e`), tentativa 1, 11 jobs success e 1 skipped, 2755 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores, sem repetição; **deployment de Production não ocorreu**: o status `Vercel` do commit ficou `failure` com a mensagem "Deployment rate limited — retry in 24 hours." (terceira retenção seguida, depois dos PRs #186 e #187); a produção segue no deployment `8574180264` (`ddc6099`), e os PRs #186, #187 e #188 só mudam teste e documento. Total do CI do PR = base do `main` (2755) + 0. Só comentário de teste; nenhum código de produto mudou | Orquestrador |
