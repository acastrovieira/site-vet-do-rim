# REL-FIX-053 — Rotas: o código do erro do banco só vai para o log se tiver forma de código (20 pontos em 11 rotas), e as duas pendências low do gate da `REL-FIX-045`

**Status:** Done (2026-12-08; mesclada pelo PR #116, merge `4b362e3`; gate do `@qa` PASS; CI do PR: run `48034699805` (`pull_request`, cabeça `825ee81`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2163 testes, `src/lib/**` 94.96%, 94.41% e 95.06% contra o piso 93/92/92 e `src/app/api/**` 93.95%, 91.94% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 193 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** correção pequena de rotas (log) + testes (SDC) · **Data:** 2026-12-08
**Origem:** item **B-100** de `docs/plano-conclusao-2026-12.md:153` (origem: D3 do `@po` na `REL-FIX-045`, mesma classe do SEC-RF18-01 da `REL-FIX-018`); mais **TEST-RF45-01** e **DOC-RF45-01** (low) do gate `docs/qa/gates/REL-FIX-045-codigo-do-storage-validado-no-log-do-results-local.yml` (`issues`; o gate da `REL-FIX-018` os repassa para a B-100, `:370`).
**Executor:** `@dev` (rotas e testes) e `@qa` (mutações e gate) · **Estimativa:** **0,5 d** (a da linha B-100; palpite, não medido; ver "Estimativa e divisão": a troca é mecânica, o custo está nos testes por ponto).
**Dependência:** `REL-FIX-045` (B-58), Done e no `main` (`web/src/lib/safe-log-code.ts`). Árvore do levantamento: `main` em `0e81668`, Node 22.23.5.
**Numeração:** `REL-FIX-053` indicada pelo orquestrador.
**Sem banco, sem migration, sem E2E, sem tela.** Muda 11 arquivos de rota em `web/src/app/api/**` (uma expressão por ponto, mais um `import` por arquivo) e `web/tests/unit`. **Nenhum texto visível, status HTTP, corpo ou cabeçalho muda.** O que muda é só o conteúdo de uma linha de log em caso anormal (e, em dois casos de borda, o valor logado quando o código vem ausente ou vazio; ver D2).

## Problema

### Em linguagem simples (para o dono)

Quando o servidor fala com o banco de dados e o banco responde com erro (por exemplo ao consultar um laudo, salvar um exame ou registrar óbito), a rota escreve **uma linha no registro técnico (log)** com o **código do erro**, para a equipe saber o que aconteceu. O código normal é curto: `23505`, `42501`, `PGRST116`.

O problema é que a rota **não confere que aquilo é mesmo um código curto**. A biblioteca que fala com o banco (`@supabase/postgrest-js`) pega o texto que o servidor respondeu, lê como JSON e entrega ao nosso código como "o erro", sem conferir nada. Se algo no meio do caminho (um gateway, um proxy) responder com um JSON esquisito no campo `code`, **o que vier vai inteiro para o log**: um texto longo, um endereço de arquivo (path), uma lista, um objeto. O log deve ter só código, nunca endereço de arquivo nem conteúdo (regra do projeto: sem dado pessoal em log, invariante 7).

A `REL-FIX-045` já resolveu isso para o código do **storage** (arquivos) e criou a função `safeLogCode`, que só deixa passar um código curto (letras, números, `_`, `.`, `-`, até 32 caracteres) e põe `UNKNOWN` em todo o resto. Esta story aplica a mesma função nos **20 pontos** de log do código do **banco**, e fecha duas pendências pequenas de teste e documentação que o controle de qualidade deixou na `REL-FIX-045`.

Nada muda para quem usa o site. Não há defeito visível hoje: é uma porta de segurança no log, de baixa prioridade.

### No código (conferido em `0e81668`)

`@supabase/postgrest-js` 2.105.4, `web/node_modules/@supabase/postgrest-js/dist/index.mjs:373`: `error = JSON.parse(body)` para toda resposta não ok, e o objeto é devolvido como `error` sem conferir `code` (`:388-391`). O tipo é só da declaração.

São **20 pontos em 11 arquivos**, todos `console.error` com `{ code: <expressão do erro> }`. As linhas abaixo são as de hoje; a linha B-100 as dá em `f1d4375`. Três famílias, pela forma da expressão:

- **A, `X.code` direto (8 pontos):** `undefined` vai ao log como `{ code: undefined }` (o `JSON.stringify` do harness o omite); qualquer outro valor vai cru.
- **B, `X?.code ?? 'UNKNOWN'` (10 pontos):** só `null` e `undefined` caem em `UNKNOWN`; `''`, texto longo, objeto, lista e número vão crus.
- **C, `X.code || 'UNKNOWN'` (2 pontos):** só valor "falso" cai em `UNKNOWN`; texto longo, objeto, lista e número (diferente de zero) vão crus.

| # | Rota (`web/src/app/api/...`) | Linha hoje | Expressão hoje | Fam. | Etiqueta do log (fica igual) | Status de hoje |
|---|---|---|---|---|---|---|
| P01 | `laudos/[id]/results-local/route.ts` | `:78` | `laudoError.code` | A | `[POST /api/laudos/:id/results-local] laudo lookup failed` | 503 |
| P02 | idem | `:117` | `petError.code \|\| 'UNKNOWN'` | C | `... pet lookup failed` | 503 |
| P03 | idem | `:137` | `tutorError.code` | A | `... tutor lookup failed` | 503 |
| P04 | idem | `:184` | `saveError?.code ?? 'UNKNOWN'` | B | `... save failed` | 503 |
| P05 | `laudos/[id]/review/route.ts` | `:84` | `laudoError.code` | A | `[POST /api/laudos/:id/review] laudo lookup failed` | 503 |
| P06 | idem | `:126` | `rpcError?.code ?? 'UNKNOWN'` | B | `... RPC failed` | 503 |
| P07 | `laudos/[id]/review/reject/route.ts` | `:64` | `laudoError.code` | A | `[POST /api/laudos/:id/review/reject] laudo lookup failed` | 503 |
| P08 | idem | `:94` | `rpcError?.code ?? 'UNKNOWN'` | B | `... RPC failed` | 503 |
| P09 | `laudos/[id]/abandon/route.ts` | `:62` | `error?.code ?? 'UNKNOWN'` | B | `[POST /api/laudos/:id/abandon]` | 500 |
| P10 | `laudos/reserve/route.ts` | `:65` | `error?.code ?? 'UNKNOWN'` | B | `[POST /api/laudos/reserve]` | 500 |
| P11 | `laudos/[id]/status/route.ts` | `:40` | `error.code` | A | `[GET /api/laudos/:id/status] lookup failed` | 503 |
| P12 | `pets/[id]/obito/route.ts` | `:86` | `petLookupError.code ?? 'UNKNOWN'` | B | `[POST /api/pets/:id/obito] Pet lookup failed` | 500 |
| P13 | idem | `:129` | `rpcError?.code ?? 'UNKNOWN'` | B | `[POST /api/pets/:id/obito] RPC failed` | 500 |
| P14 | `lab/pacientes/[petId]/exames-manuais/route.ts` | `:77` | `petError.code` | A | `[POST /api/lab/pacientes/:petId/exames-manuais] pet lookup failed` | 503 |
| P15 | idem | `:94` | `tutorError.code` | A | `... tutor lookup failed` | 503 |
| P16 | idem | `:122` | `saveError?.code ?? 'UNKNOWN'` | B | `... save failed` | 503 |
| P17 | `lab/export/route.ts` | `:109` | `petError.code \|\| 'UNKNOWN'` | C | `[Export] pet_lookup_failed` | 503 |
| P18 | idem | `:131` | `queryError.code` | A | `[Export] query_error` | 500 |
| P19 | `cron/purge-claim-events/route.ts` | `:56` | `error.code ?? 'UNKNOWN'` | B | `[GET /api/cron/purge-claim-events]` | 503 |
| P20 | `cron/recover-laudo-claims/route.ts` | `:75` | `error.code ?? 'UNKNOWN'` | B | `[GET /api/cron/recover-laudo-claims]` | 503 |

Nos pontos P12 e P13 (`obito`) o `console.error` começa na linha anterior (`:85`, `:128`) e o `code:` está na linha da tabela. A `obito` também **decide** por `petLookupError.code === '42501'` (`:74`) e `rpcError?.code === '42501'` (`:132`); essas comparações **não** são log e **não mudam** (ver Fora de escopo).

**Quase nenhum ponto tem teste do conteúdo do log hoje:** só P01, P02 (dois testes), P03, P15 e P17 (dois testes) têm asserção sobre a linha (`api-handlers-laudos.test.ts:912, :954, :980, :994`; `api-handlers-lab.test.ts:769, :783, :1040`; `mensagens-de-erro-das-rotas.test.ts:243`), sempre com `XX000` ou vazio. Os outros **15 pontos** só são exercitados com `assertLogsClean` (que olha o texto do `SENTINEL`), nunca com um `code` estranho. Trocar a expressão em qualquer um deles não deixa nenhum teste vermelho hoje.

## Reprodução por execução (2026-12-08, Node 22.23.5, `0e81668`, cópia `git archive HEAD` fora da árvore)

Scripts e saídas em `/tmp/claude-0/s/933048846366/scratchpad/sm-b100/`: `repro-before.out` (180 linhas: 20 pontos x 9 valores), `repro-after.out` (a mesma matriz com a troca aplicada), `apply-fix.py` (a troca, em cópia), `base-test.out` e `fix-test.out` (suíte inteira antes e depois). A reprodução é um teste temporário **acrescentado à cópia** dos quatro arquivos de rota existentes (`api-handlers-laudos`, `-lab`, `-pets-obito`, `-cron`), com o harness real (`support/route-test-harness.ts`, `fake-supabase.ts`, rota real, `sentinelError()` com o campo `code` trocado). O `console.error` é capturado como **argumentos crus** (como no teste `invariante 7` de `api-handlers-laudos.test.ts:804`) e mostrado com `util.inspect`. Dados sintéticos; nada contra banco real; a árvore do worktree não foi editada.

### 1. O que cada ponto loga hoje (os 20 pontos, 9 valores de `code`)

Em **todos os 20 pontos** o resultado foi o mesmo por valor (os 20 respondem o mesmo status de antes e **uma** linha de log):

| `error.code` entregue | O que vai ao log hoje |
|---|---|
| `'23505'` (legítimo) | `{ code: '23505' }` |
| `'PGRST116'` (legítimo) | `{ code: 'PGRST116' }` |
| ausente (`undefined`) | `{ code: undefined }` em 8 pontos (família A: o log perde o campo); `{ code: 'UNKNOWN' }` nos outros 12 |
| `''` | `{ code: '' }` em 18 pontos; `{ code: 'UNKNOWN' }` só em P02 e P17 (família C) |
| 300 vezes `X` | `{ code: 'XXXX... (300 caracteres)' }`, **inteiro**, nos 20 |
| `'Object not found: clinics/AAAA/laudos/BBBB/original.pdf'` (sintético) | o **path inteiro**, nos 20 |
| objeto `{ detail: 'texto livre', nested: { a: 1 } }` | `{ code: { detail: 'texto livre', nested: { a: 1 } } }`, nos 20 |
| lista `['a', 'b']` | `{ code: [ 'a', 'b' ] }`, nos 20 |
| número `500` | `{ code: 500 }`, nos 20 |

Das 140 combinações (20 pontos x 7 valores fora do legítimo) **126 saem cruas** (100 de texto longo, path, objeto, lista e número; 8 de `undefined` perdido; 18 de `''`); as outras 14 já caíam em `UNKNOWN`. Os dois valores legítimos passam intactos, como devem.

Famílias, uma rota de cada (saída de `repro-before.out`):

| Ponto (família) | status | `'23505'` | 300 `X` | path sintético | objeto | `''` |
|---|---|---|---|---|---|---|
| P11 `status :40` (A) | 503 | `'23505'` | 300 caracteres | path inteiro | objeto inteiro | `''` |
| P10 `reserve :65` (B) | 500 | `'23505'` | 300 caracteres | path inteiro | objeto inteiro | `''` |
| P02 `results-local :117` (C) | 503 | `'23505'` | 300 caracteres | path inteiro | objeto inteiro | `'UNKNOWN'` |
| P19 `cron purge :56` (B, cron) | 503 | `'23505'` | 300 caracteres | path inteiro | objeto inteiro | `''` |

Leitura honesta: no Node, o `util.inspect` já escapa quebra de linha e caractere de controle, então "linha forjada" não aparece como linha separada neste caminho (a `REL-FIX-045` mediu o mesmo). O que passa sem barreira é **tamanho, texto livre (inclusive path), objeto, lista e número**. Não medi como o transporte de log da Vercel serializa o segundo argumento (limite declarado).

### 2. A mesma matriz com a troca aplicada (em cópia)

Troca por `safeLogCode(<mesma expressão sem o `??`/`||`>)` nos 20 pontos e um `import` por arquivo (`apply-fix.py`). `repro-after.out`: nos 20 pontos, os sete valores estranhos e `undefined`/`''` viram `{ code: 'UNKNOWN' }`; `'23505'` e `'PGRST116'` seguem iguais; **status HTTP e número de linhas de log idênticos aos de antes nos 180 casos** (`diff` de `repro-before.out` contra `repro-after.out` nas colunas de ponto, valor, status e linhas: vazio).

### 3. Suíte e gate com a troca aplicada (cópia, sem teste novo)

`npm run lint` saída 0; `npm run typecheck` saída 0; `npm test` **2141/2141** com a troca, e **2141/2141** na base (`base-test.out`, `fix-test.out`): **nenhum teste existente fixa `{ code: undefined }` nem `''`**, então a mudança de borda do D2 não quebra nada. "Piso de cobertura: OK." nos dois.

### 4. Piso de cobertura (base `0e81668`, medido; com a troca e sem teste novo)

| Escopo | Linhas | Branches | Funções | Piso (linhas/branches/funções) |
|---|---|---|---|---|
| `src/lib/**` (91/97 arquivos), base e com a troca | 94,96% | 94,41% | 95,06% | 93 / 92 / 92 |
| `src/app/api/**` (21/21 rotas), **base** | 93,92% | 91,64% | 95,12% | 91 / 84 / 94 |
| `src/app/api/**`, com a troca | 93,95% | 91,94% | 95,12% | 91 / 84 / 94 |

A troca **não cria função** (só substitui expressões), então a folga de funções de `src/app/api/**` (1,12 ponto) não é tocada; os 12 operadores `??` e `||` somem (10 pontos da família B e 2 da C), e as branches **sobem** 0,30 ponto. `src/lib/**` não muda. Os testes novos só somam cobertura. **`tests/coverage-floor.json` não muda.**

### 5. A forma de teste proposta, medida (cópia `copy-assert`, descartável)

Para provar que a forma de teste do AC2 e do AC3 acusa a falha e não é frágil, escrevi na cópia (base limpa) **um teste por ponto** com laço de 10 casos rotulados (os 9 acima mais um texto com espaço), asserindo status e os **argumentos crus** do `console.error`:

- **Antes da troca: 20 de 20 testes vermelhos** (os 11 de `laudos`, 5 de `lab`, 2 de `obito`, 2 de `cron`). O primeiro caso vermelho em P11 é `ausente` (`+ code: undefined`); em P19 é `vazio` (`+ code: ''`); os de forma estranha (300 `X`, path, objeto, lista, número) ficam vermelhos nos 20.
- **Depois da troca: 20 de 20 verdes.**
- **Mutantes de ponto, um por vez** (reverter só aquela expressão à forma de hoje, `copy-assert`): **20 de 20 mortos, e cada um mata exatamente o teste do próprio ponto** (`pass=10 fail=1` nos de `laudos`, `4/1` em `lab`, `1/1` em `obito` e `cron`).
- **Mutante da função:** `safeLogCode` com a regra de `tenantWriteLogFields` (`/^[0-9A-Z]{5}$/`, que recusaria `PGRST116`) mata os 20 pela amostra `'PGRST116'`; função que devolve sempre `'UNKNOWN'` mata os 20 pela amostra `'23505'`.

Isto é medição de desenho em cópia; o código e os testes de verdade são do `@dev`.

### 6. TEST-RF45-01 e DOC-RF45-01 por execução (cópia)

- **TEST-RF45-01:** com `typeof value === 'string' || value instanceof String` no lugar do `typeof` (o mutante Q05 do gate), `safe-log-code.test.ts` fica **37/37 verde** (vivo). Com a amostra `new String('500')` acrescentada a `RECUSADOS`, o mutante morre (**1 vermelho em 39**: `objeto String("500")`); sem o mutante, **39/39 verdes** (a função de hoje já devolve `'UNKNOWN'` para os dois objetos). **Só `new String('500')` mata o Q05**; `new String('a/b')` também devolve `'UNKNOWN'` com o Q05 (a regex o recusa), então ele é controle simétrico previsto na linha, não mata mutante adicional que eu tenha medido.
- **DOC-RF45-01:** `rg -nP "^\s*\['[^']*', '[^']*[^\x00-\x7F]" web/tests/unit/safe-log-code.test.ts` acha exatamente as duas amostras literais, `:59` (`'café'`) e `:60` (`'<U+FF15 U+FF10 U+FF10>'`, dígitos de largura total), contra o comentário `:10` ("caracteres de controle e não ASCII só por escape `\u`").

## Outros pontos que logam o mesmo tipo de valor (conferidos; só os 20 entram)

`grep` de `console.*` com `code`, `.code}` e `error.code` em `web/src/app/api/**` e `web/src/lib/**`, e dos `console.*` fora da API:

- **Já validados, não entram:** `tenantWriteLogFields` (`web/src/lib/tenant-write-rpc.ts:62-69`), usado por `tutores/route.ts:136`, `tutores/[id]/route.ts:160`, `pets/route.ts:113` e `pets/[id]/route.ts:146`: `code` só passa se casar `/^[0-9A-Z]{5}$/` e a `message` só como token. **Regra diferente da `safeLogCode`** (5 caracteres: recusaria `PGRST116`); fica como está (D6). `results-local/route.ts:152` (`safeLogCode(storageError.statusCode)`, `REL-FIX-045`) e `lib/lab/laudo-pdf-link.ts:27` (`REL-FIX-049`) já usam a função.
- **Não vêm do JSON do serviço, não entram:** `abandon/route.ts:100` (`removeError.name`: o `storage-js` 2.105.4 fixa o `name` na própria classe, `dist/index.mjs:79, :107, :122`); `safeErrorSummary` (só `error.name` de um `Error`); `keep-alive` (`response.status` numérico e `error.name`); `export/route.ts:203` e `recover-laudo-claims/route.ts:85` (literais `RESULT_MALFORMED`, `INVALID_RESPONSE`); `recordSecurityEvent` (literais; `security-telemetry.ts:239` já valida).
- **Fora de `src/app/api`:** `RecoverForm.tsx:54` (`error.code ?? 'unknown'`, **cliente**, console do navegador, só fora de produção, código do Supabase Auth); `error.tsx` e `global-error.tsx` (só `digest` e `error.name`). Nenhuma outra rota ou página de servidor loga `error.code`.
- **Comparações, não log:** `obito/route.ts:74` e `:132` decidem por `'42501'`; não são tocadas.

Conclusão: **os 20 pontos da linha B-100 são exatamente os que faltam**; nenhum ponto novo entra.

## Valor

- Fecha a classe "valor desconhecido de serviço vira linha de log" nos 20 pontos que restam do banco, com a função que já existe (a `REL-FIX-045` a criou para isto). Sem função nova, sem arquivo novo de produção.
- Dá, pela primeira vez, teste do **conteúdo** do log em 15 dos 20 pontos.
- Fecha o único mutante vivo (Q05) e a incoerência de comentário da `REL-FIX-045`.
- Custo: 20 expressões trocadas e 10 `import`, testes. Sem risco de tela, corpo, status ou cabeçalho.

## Desenho (proposta do `@sm`; a decisão é do `@po`)

**Em cada um dos 20 pontos, o valor de `code` do `console.error` passa a ser `safeLogCode(<erro>.code)`**, sem mais nada:

- família A: `{ code: laudoError.code }` vira `{ code: safeLogCode(laudoError.code) }`;
- família B: `{ code: rpcError?.code ?? 'UNKNOWN' }` vira `{ code: safeLogCode(rpcError?.code) }` (a função já devolve `'UNKNOWN'` para `undefined`);
- família C: `{ code: petError.code || 'UNKNOWN' }` vira `{ code: safeLogCode(petError.code) }`.

Um `import { safeLogCode } from '@/lib/safe-log-code'` por arquivo, com imports absolutos (Artigo VI); `results-local` **já importa** (`:24`, da `REL-FIX-045`), então são **10 `import` novos**, não 11. Medido em cópia: `lint` e `typecheck` saída 0. **Etiqueta, outros campos do objeto de log, ordem das chamadas, status, corpo e cabeçalhos não mudam.** Nenhuma condição muda (`if (laudoError)`, `if (rpcError || !outcome)`, `rpcError?.code === '42501'`...). A função não é tocada.

Por que `safeLogCode` e não a regra de `tenantWriteLogFields`: a linha manda reusar a `safeLogCode`; a regra de 5 caracteres recusaria `PGRST116` (8 caracteres), código legítimo do PostgREST que a linha exige manter (mutante medido: mata os 20 pontos).

### Forma do teste (por família de arquivo, com justificativa)

- **Um teste por ponto** (20 testes), cada um com um **laço de casos rotulados**: `'23505'` e `'PGRST116'` (saem iguais); `undefined`, `null` (D2 do `@po`), `''`, 300 caracteres, path sintético, texto com espaço, objeto, lista, número `500` (viram `'UNKNOWN'`). Em cada caso: **status** de hoje, **corpo** de hoje (`deepEqual` do literal que o ponto devolve hoje, medido antes da troca, caracterização) e os **argumentos crus** do `console.error` iguais a `[etiqueta, { code: esperado }]` (exatamente uma chamada). O rótulo de cada caso vai em toda asserção, para o vermelho apontar o valor.
- **Um teste por ponto, não por rota:** as rotas com vários pontos (`results-local` tem 4) precisam de um teste por ponto para o mutante "reverter só aquele ponto" morrer sozinho (medido: 20/20, cada um no seu teste). Um teste por ponto e por valor (200) não ganha nada e custa tempo de suíte.
- **Onde:** nos quatro arquivos que já têm o harness e os auxiliares de cada rota (`api-handlers-laudos.test.ts`, `api-handlers-lab.test.ts`, `api-handlers-pets-obito.test.ts`, `api-handlers-cron.test.ts`), **só com acréscimo**; os valores e a captura crua num **arquivo novo** `web/tests/unit/support/db-error-code-log.ts` (lista de casos e `captureConsoleError`). O harness (`route-test-harness.ts`, `fake-supabase.ts`) **não muda**; o `code` não string entra por cast local `as never` no erro devolvido (precedente D5 da `REL-FIX-045`; `sentinelError(code)` recebe só string). Alternativa: um único arquivo novo de teste (D4).
- **Cron:** os dois pontos rodam dentro de `withEnv({ CRON_SECRET })` com o `Authorization` que o arquivo já usa (`AUTH`); o caminho de autorização não é tocado.

## O que já existe e fica como está

- Corpo, status, cabeçalhos e texto de erro de toda rota; ordem das consultas; `recordSecurityEvent`; as comparações `'42501'` da `obito`; as condições de `if`.
- Os testes existentes **sem edição** (incluindo os que fixam `XX000`, `UNKNOWN` e as etiquetas). Só acréscimo.
- A regra de `tenantWriteLogFields` e as quatro rotas que a usam.
- O `safe-log-code.ts` (função e regex). Só o **teste** dele ganha amostras e escapes.

## Critérios de Aceitação

1. **AC1 (os 20 pontos usam a função):** o `console.error` de cada ponto da tabela (P01 a P20, identificado pela **etiqueta**, não pelo número de linha) grava `{ code: safeLogCode(<erro>.code) }`; nenhum outro campo, etiqueta, condição, status ou corpo muda. `git diff -U0 0e81668 -- web/src` mostra, por arquivo de rota, uma linha removida e uma adicionada por ponto, mais um `import { safeLogCode } from '@/lib/safe-log-code'` em cada um dos 10 arquivos que ainda não o têm (`results-local` não ganha `import`); nenhuma outra linha de `web/src`. `safe-log-code.ts` sem diff.
2. **AC2 (forma estranha vira `UNKNOWN`, por ponto):** para cada um dos 20 pontos, com `code` = 300 caracteres, path sintético, texto com espaço, objeto, lista e número `500`: **mesmo status e mesmo corpo de hoje** e argumentos crus do `console.error` iguais a `[etiqueta, { code: 'UNKNOWN' }]`, uma só chamada; o valor bruto não aparece em nenhum argumento nem em `logs`. Um teste por ponto. **A asserção do log é `deepEqual` da lista inteira de chamadas capturadas cruas** (`[[etiqueta, { code: esperado }]]`), com `console.error` trocado no próprio teste: não vale `includes` sobre texto (deixa vivos M-A4 e M-A5, medido pelo `@po`) nem `deepEqual` só do `logs` serializado do harness (deixa vivo M-PO6, medido); `assertLogsClean` sozinho não mata nenhum ponto (0 de 20 vermelhos na base, medido).
3. **AC3 (código legítimo continua no log):** nos mesmos 20 pontos, `'23505'` e `'PGRST116'` saem iguais (`{ code: '23505' }`, `{ code: 'PGRST116' }`). Prova que a validação não virou "sempre `UNKNOWN`" nem a regra de 5 caracteres.
4. **AC4 (ausente, nulo e vazio, D2):** nos 20 pontos, `code` ausente, `code: null` e `code: ''` saem `{ code: 'UNKNOWN' }` (hoje: `{ code: undefined }` em 8 pontos, `{ code: null }` nos mesmos 8 da família A e `''` em 18; medido pelo `@po`). Os testes existentes seguem verdes sem edição (medido: 2141/2141 com a troca).
5. **AC5 (status e corpo iguais, caracterizados):** em cada ponto o status e o corpo (`deepEqual` do literal) do caso de hoje não mudam; vale para os onze valores de AC2 a AC4. Os literais são medidos **antes** da troca (tarefa 3) e entram no teste.
6. **AC6 (nada afrouxado):** `git diff -U0 0e81668 -- web/tests/unit` só tem `+` nos quatro arquivos de rota e em `safe-log-code.test.ts`, **exceto** a troca das duas amostras do AC8 (única linha removida admitida, descrita lá); `support/` só ganha o arquivo novo; nenhum `skip`, `todo` ou `only`; a contagem sobe pelo menos 22 (20 testes de ponto e as 2 amostras do AC7).
7. **AC7 (TEST-RF45-01):** `RECUSADOS` de `safe-log-code.test.ts` ganha `new String('500')` e `new String('a/b')`, ambos `'UNKNOWN'` sem lançar, cada um com rótulo próprio. O mutante Q05 (`typeof value === 'string' || value instanceof String`) fica vermelho (hoje 37/37 verde; com a amostra, 1 vermelho em 39, medido).
8. **AC8 (DOC-RF45-01):** as amostras `'café'` e `'<U+FF15 U+FF10 U+FF10>'` passam a `'caf\u00e9'` e `'\uFF15\uFF10\uFF10'` (escape `\u`; os bytes de hoje são U+00E9 pré-composto e U+FF15 U+FF10 U+FF10, conferidos com `od`, então os valores ficam iguais); o comando da seção 6 da reprodução (`rg -nP "^\s*\['[^']*', '[^']*[^\x00-\x7F]"`) não acha nada em `safe-log-code.test.ts`; os rótulos e o comentário não mudam (a frase passa a ser verdadeira). O Dev Agent Record da `REL-FIX-045` (Done) **não** é editado.
9. **AC9 (reprodução fecha, por execução):** em cópia `git archive HEAD` fora da árvore, com os testes novos e as rotas **de hoje**: ficam vermelhos exatamente os 20 testes de ponto (AC2 em todos; AC4 em 18) e os dois novos de `safe-log-code.test.ts` ficam verdes com a função de hoje (a função já está certa) e vermelhos só sob o Q05; com a troca, **todos verdes**. Anotar `pass/tests` e o nome de cada teste vermelho.
10. **AC10 (mutantes):** cada mutante da tabela abaixo, **um por vez**, em cópia `git archive HEAD` fora da árvore, deixa vermelho o teste indicado (e, nos de ponto, só ele), exceto o equivalente declarado. Registrar `pass/tests` e o teste que falhou; `git status --porcelain` limpo depois de cada um.
11. **AC11 (gate de saída):** da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes, com "Piso de cobertura: OK."; `tests/coverage-floor.json` **não** muda; `src/app/api/**` e `src/lib/**` não ficam abaixo do piso nem das medidas da base (esperado: api 93,95 / 91,94 / 95,12 ou mais; lib 94,96 / 94,41 / 95,06 ou mais); `check:predeploy` recomendado. `git diff --stat` mostra só os arquivos da File List.
12. **AC12 (cron e autorização intocados):** nos dois crons, o diff é só o `import` e a linha `code:`; o ramo `CRON_UNAUTHORIZED`/401, a leitura de `CRON_SECRET` e os testes existentes de `api-handlers-cron.test.ts` ficam sem edição e verdes. Nenhum `createServiceClient()` novo nem movido em nenhuma rota.
13. **AC13 (sem invisível, sem PII):** nenhum arquivo tocado tem caractere invisível ou de controle literal (`rg -nP` da `REL-FIX-031`, AC10); controles e não ASCII das **amostras** só por escape `\u`; amostras sintéticas (nenhum id, nome ou path real); nenhum `console.*` novo em código de produção.

## Mutantes que `@dev` e `@qa` devem matar

| Id | Mutante (um por vez) | Quem mata |
|---|---|---|
| M-P01 a M-P20 | reverter **só** o ponto Pnn à forma de hoje (`X.code`, `X?.code ?? 'UNKNOWN'` ou `X.code \|\| 'UNKNOWN'`) | o teste do próprio ponto (AC2; medido 20/20, um vermelho cada, os outros verdes) |
| M-A1 | `safeLogCode` com `/^[0-9A-Z]{5}$/` (regra de `tenantWriteLogFields`) | amostra `'PGRST116'` (AC3), nos 20 pontos |
| M-A2 | `safeLogCode` devolve sempre `'UNKNOWN'` | amostra `'23505'` (AC3), nos 20 |
| M-A3 | o ponto passa `safeLogCode(x.message)`, `x.details` ou `x.hint` no lugar de `x.code` | amostras legítimas (AC3): o `message` do `sentinelError` não é código |
| M-A4 | o ponto mantém o valor bruto em outro campo (`{ code: safeLogCode(...), raw: x.code }`) | `deepEqual` do objeto cru (AC2) |
| M-A5 | segundo `console.error` no mesmo ponto | "exatamente uma chamada" (AC2) |
| M-A6 | etiqueta, status ou corpo alterados no ponto | `deepEqual` da etiqueta, status e corpo (AC2, AC5) |
| M-A7 | `safeLogCode` aplicado só à família B (ou só à A, ou só à C) | os testes dos pontos das outras famílias (AC2, AC4) |
| M-A8 | `?? 'UNKNOWN'` mantido por fora (`safeLogCode(x.code) ?? 'UNKNOWN'`) | nenhum teste distingue: **equivalente** (a função nunca devolve nulo); declarar |
| M-F1 | Q05: `typeof value === 'string' \|\| value instanceof String` | `new String('500')` (AC7; medido 1 vermelho em 39) |
| M-F2 | amostra do AC8 revertida a literal | o comando `rg` do AC8 (não é teste de unidade) |
| M-PO1 | `String(<erro>.code)` no lugar de `safeLogCode` nos 20 pontos | AC2 nos 20 (medido pelo `@po`: 20 vermelhos, mais 2 testes existentes da `REL-FIX-011` AC5b) |
| M-PO2 | `safeLogCode` aplicado ao erro inteiro (`safeLogCode(laudoError)`) | AC3 nos 20 (sempre `UNKNOWN`; medido: 20 vermelhos) |
| M-PO3 | um ponto esquecido (P07, P17 ou P20, um por vez) | só o teste do ponto (medido: 1 vermelho cada) |
| M-PO4 | função só com `typeof value === 'string' && value !== ''` (sem a regex) | AC2 nos 20 (medido) |
| M-PO5 | regex sem teto (`{1,}`) | AC2, caso de 300 caracteres, nos 20 (medido) |
| M-PO6 | ponto loga `{ code: Object(safeLogCode(x.code)) }` (objeto `String` com o mesmo texto) | só a asserção sobre os argumentos crus (AC2); o `deepEqual` do `logs` serializado e o `includes` deixam vivo (medido em P11) |
| M-PO7 | `safeLogCode(x.message)` no lugar de `x.code` (= M-A3) | AC3 do ponto (medido em P05) |

Equivalentes: M-A8 (acima; medido pelo `@po` em P04: 229/229). M-F1 fica vivo nos testes de rota (os casos de rota não têm objeto `String`) e morre só no `safe-log-code.test.ts` (AC7); esperado. A comparação `=== '42501'` da `obito` trocada por `safeLogCode(x.code) === '42501'` também é equivalente em comportamento (para código estranho dá `'UNKNOWN' !== '42501'`, como o bruto); **não entra** nesta story e o `@dev` não a toca.

## Tarefas (TDD)

- [x] Ler `.claude/CLAUDE.md`, `web/AGENTS.md`, esta story inteira, as 11 rotas nos pontos da tabela, `safe-log-code.ts` e seu teste, `support/route-test-harness.ts` e o gate da `REL-FIX-045` (TEST-RF45-01, DOC-RF45-01) e o da `REL-FIX-018` (SEC-RF18-01).
- [x] Cópia `git archive HEAD` fora da árvore (`web/node_modules` por link); medir a base: `npm test` (2141/2141 em `0e81668`), `lint`, `typecheck`, cobertura dos dois escopos.
- [x] **Caracterizar (antes de tudo):** para cada ponto, medir com a rota de hoje o status e o corpo de um erro do banco (usar o `code` `XX000` do `sentinelError`) e escrevê-los como literais no teste (AC5).
- [x] **Vermelho (rotas):** criar `support/db-error-code-log.ts` e os 20 testes de ponto nos quatro arquivos; com as rotas de hoje, ver vermelhos exatamente os 20 (AC2; AC4 em 18) e verdes os casos legítimos (AC3). Anotar o nome dos vermelhos.
- [x] **Vermelho (função):** acrescentar `new String('500')` e `new String('a/b')` a `RECUSADOS`; ver verde com a função de hoje; ver o Q05 vermelho em cópia (AC7).
- [x] **Verde:** trocar os 20 pontos (e 10 `import`); ver tudo verde. Trocar as duas amostras do AC8 por escape; rodar o `rg`.
- [x] Aplicar M-P01 a M-P20, M-A1 a M-A7, M-F1 e M-PO1 a M-PO7 em cópia, um por vez, restaurando e conferindo com `cmp`; registrar `pass/tests` e o teste vermelho; justificar M-A8.
- [x] Conferir AC1, AC6, AC12 e AC13 (`git diff -U0`, contagens, `rg` dos invisíveis).
- [x] Da raiz: `npm run lint`, `npm run typecheck`, `npm test` ("Piso de cobertura: OK."); conferir os dois escopos contra as medidas da base e `coverage-floor.json` sem diff.
- [x] Marcar as caixas, preencher a File List e o Dev Agent Record.

## Riscos

1. **Falso `UNKNOWN`.** Um código legítimo fora do alfabeto viraria `UNKNOWN` e a equipe perderia a pista. Os códigos do Postgres (5 caracteres de `0-9A-Z`) e do PostgREST (`PGRST` e dígitos) estão no alfabeto; o sentido é o seguro. Mesmo risco da `REL-FIX-045`.
2. **Mudança de valor logado nos casos de borda (D2).** `code` ausente deixa de ser `{ code: undefined }` (8 pontos), `null` deixa de ser `{ code: null }` (os mesmos 8), `''` deixa de ser `''` (18 pontos) e `0` deixa de ser `0` (18 pontos): todos viram `'UNKNOWN'` (medido pelo `@po`). Se algum alerta ou consulta de log filtra por `code` vazio ou ausente, muda. **Não encontrei nenhuma** (nada no repositório lê esse log; não conferi o painel da Vercel).
3. **Teste que passa pela razão errada.** Um valor que vira `UNKNOWN` por exceção passaria se só se olhasse `logs` serializado (que também omite `undefined`); por isso o AC2 pede os argumentos crus e o AC10 o teste que falhou.
4. **Passar valor não string pelo harness.** `sentinelError(code)` e o `FakeError` declaram `code?: string`; o cast local `as never` não toca o harness (precedente D5 da `REL-FIX-045`).
5. **Conflito de linha com outras stories.** `results-local` e `export` foram tocadas há pouco (`REL-FIX-045`, `REL-FIX-051`; a linha `:130` do `export` virou `:131`): os ACs se ancoram na **etiqueta** do log, não na linha, e o `@dev` rebaseia antes de começar.
6. **Contagem de testes** muda sozinha se outra story entrar antes: o AC6 usa "pelo menos".
7. **Escopo de 0,5 d.** A troca é mecânica (feita em cópia por script, `apply-fix.py`); o custo está nos 20 testes de ponto, que são tabela. Ver divisão abaixo.

## Estimativa e divisão

**0,5 d, mantida** (a da linha): troca dos 20 pontos e 10 `import` (cerca de 0,1 d), 20 testes de ponto com um auxiliar compartilhado em quatro arquivos (cerca de 0,25 d; a forma já foi escrita e rodada em cópia, ver "A forma de teste proposta, medida"), mais as duas pendências low, mutantes e gate (cerca de 0,15 d). É palpite, não medição.

Se o `@po` ou o `@dev` achar que passa de 0,5 d, a divisão natural é por família de arquivo de teste: **B-109 = `lab` (P14 a P18) + `pets/obito` (P12, P13) + os dois crons (P19, P20)**, e a B-100 fica com as rotas de `laudos/` (P01 a P11) mais TEST-RF45-01 e DOC-RF45-01. Não recomendo dividir: o auxiliar de teste é um só e a segunda metade é a mais barata. Sem texto de linha para a B-109 agora (só se a D3 mandar).

## Fora de escopo

- `supabase/`, migrations, `.github/`, `.aiox-core/`, `web/tests/coverage-floor.json`, telas, `web/tests/unit/support/route-test-harness.ts` e `fake-supabase.ts`.
- `tenantWriteLogFields` e as quatro rotas que o usam (`tutores`, `pets`): já validam, com regra própria (D6).
- As comparações `=== '42501'` e qualquer decisão da `obito`; os `message`, `details` e `hint` dos erros (nenhum vai ao log hoje).
- `RecoverForm.tsx` e os componentes de cliente (console do navegador, só fora de produção).
- Mudar a regra da `safeLogCode`, o texto, o status ou o corpo de qualquer resposta, a autorização das rotas e o `CRON_SECRET`.
- Prova com banco ou gateway reais e com o transporte de log da Vercel.

## Não conferido

- **Que valor um gateway ou proxy real entrega** em `code`: só a leitura do `postgrest-js` 2.105.4 (`dist/index.mjs:373`) e o harness. Sem credencial (invariante 6).
- **Como o log do segundo argumento é serializado na Vercel** (objetos aninhados, corte de tamanho): só `util.inspect` do Node 22.23.5.
- **Se algum alerta ou painel filtra o log por `code` vazio ou ausente** (D2): nada no repositório; o painel da Vercel não foi consultado.
- Que **só** esses 20 pontos logam código de banco em produção: provado por `grep` em `web/src` no `0e81668`, não por execução.
- `check:predeploy`, CI do PR e E2E: não rodados nesta fase (só story).
- Plataformas além de Linux e Node 22.23.5; versões futuras do `postgrest-js`.

## Conferência em produção (o que o dono precisa fazer)

**Nada visível para o usuário muda:** mesmo status, mesmo texto, mesmo corpo, mesmos cabeçalhos; nenhuma tela é tocada. A única diferença é o **conteúdo de uma linha de log** em caso anormal (código estranho, ausente ou vazio vira `UNKNOWN`).

- Depois do merge: o gate normal (CI do PR e do `main`, "Piso de cobertura: OK.", Vercel *Deployment has completed*). Sem runbook novo e sem passo manual. A mudança de log só entra em produção no próximo deploy aceito.
- Opcional e **fora desta story**: a prova com gateway real não bloqueia o Done.

## Invariantes respeitados

Conferidos contra `.claude/CLAUDE.md`: (1) **migrations append-only**: nenhuma tocada; (2) **tenancy por `clinic_id` e membership**: nenhuma autorização, filtro `.eq('clinic_id', ...)` ou ordem de consulta muda; (3) **service role só depois de autorizar**: nenhum `createServiceClient()` novo nem movido (AC12); (4) **cron exige `CRON_SECRET`**: os dois crons só trocam a linha do `code:` e ganham um `import`; o ramo 401 e a leitura do segredo ficam intocados (AC12); (5) **calculadoras não homologadas**: não tocadas; (6) **nada em produção sem runbook**: só código e teste, sem credencial; (7) **sem PII em logs**: é exatamente o que a story reforça (o log só leva código curto, nunca path, id, nome ou mensagem; as amostras são sintéticas).

## File List (prevista)

- `web/src/app/api/laudos/[id]/results-local/route.ts` (4 linhas de log; **sem** `import` novo)
- `web/src/app/api/laudos/[id]/review/route.ts` (2 linhas; `import`)
- `web/src/app/api/laudos/[id]/review/reject/route.ts` (2 linhas; `import`)
- `web/src/app/api/laudos/[id]/abandon/route.ts` (1 linha; `import`)
- `web/src/app/api/laudos/reserve/route.ts` (1 linha; `import`)
- `web/src/app/api/laudos/[id]/status/route.ts` (1 linha; `import`)
- `web/src/app/api/pets/[id]/obito/route.ts` (2 linhas; `import`)
- `web/src/app/api/lab/pacientes/[petId]/exames-manuais/route.ts` (3 linhas; `import`)
- `web/src/app/api/lab/export/route.ts` (2 linhas; `import`)
- `web/src/app/api/cron/purge-claim-events/route.ts` (1 linha; `import`)
- `web/src/app/api/cron/recover-laudo-claims/route.ts` (1 linha; `import`)
- `web/tests/unit/support/db-error-code-log.ts` (novo: casos e captura crua)
- `web/tests/unit/api-handlers-laudos.test.ts`, `api-handlers-lab.test.ts`, `api-handlers-pets-obito.test.ts`, `api-handlers-cron.test.ts` (20 testes de ponto; só acréscimo)
- `web/tests/unit/safe-log-code.test.ts` (AC7 e AC8)
- `docs/stories/REL-FIX-053.codigo-do-erro-do-banco-validado-no-log-das-rotas.md` (esta story: caixas, File List, Dev Agent Record, Change Log, Status)
- no fim, pelo orquestrador e pelo `@qa`: `docs/qa/gates/REL-FIX-053-...yml`, anotação de fechamento no gate da `REL-FIX-045` (TEST-RF45-01 e DOC-RF45-01) e `docs/plano-conclusao-2026-12.md` (B-100 com o texto proposto abaixo)

Nenhum arquivo de `supabase/`, `.github/`, `.aiox-core/`, `web/tests/coverage-floor.json`, `web/src/lib/` nem do harness (`support/route-test-harness.ts`, `support/fake-supabase.ts`) muda.

## Divergências entre a linha B-100 e o código (conferidas em `0e81668`)

1. **Linhas de `lab/export`:** a linha diz `:108` e `:130`; hoje são `:109` e `:131` (a `REL-FIX-051` acrescentou uma linha). As de `results-local` (`:78`, `:117`, `:137`, `:184`) e todas as outras coincidem com a linha; os crons e a `obito` também.
2. **`results-local` já importa a `safeLogCode`** (`:24`, da `REL-FIX-045`): são 10 `import` novos em 11 arquivos, não 11.
3. **"Teste que falha antes e passa depois em cada rota: `code` fora do padrão (texto longo, path, objeto)":** confirmado nos 20 (e também lista e número `500`). Mas a linha **não diz** que `code` ausente e `''` também mudam de valor (8 e 18 pontos): vira o AC4 e a D2. Em P02 e P17 o `''` já era `UNKNOWN`.
4. **A linha só pensa em texto longo, path e objeto:** o `||` (P02, P17) deixa passar também lista e número diferente de zero; medido.
5. **Quase nenhum ponto tem teste do log:** 15 dos 20 não têm asserção alguma sobre a linha de log (a linha diz "em cada rota" como se houvesse base); os testes são todos novos.
6. **TEST-RF45-01:** só `new String('500')` mata o Q05 (medido); `new String('a/b')` não mata mutante adicional medido.
7. **DOC-RF45-01:** são `:59` e `:60` de `safe-log-code.test.ts` (`'café'`, `'<U+FF15 U+FF10 U+FF10>'`); o comentário é o `:10`. O Dev Agent Record da `REL-FIX-045` repete a frase; ele está Done e **não é editado**.
8. **Total de testes:** a base é **2141** (a `REL-FIX-045` registrou 2017/2024).
9. **Famílias de expressão:** a linha trata os 20 como um só padrão; são três (A `X.code`, B `?? 'UNKNOWN'`, C `|| 'UNKNOWN'`), e a troca em cada uma remove o `??` ou o `||`.
10. **Rotas que já validam e a linha não menciona:** `tutores`/`pets` (4 chamadas, `tenantWriteLogFields`, regra de 5 caracteres) ficam fora.

## Decisões abertas para o `@po` (propostas do `@sm`)

- **D1 (função):** `safeLogCode` da `REL-FIX-045` nos 20 pontos, **recomendado** (a linha o manda; mantém `PGRST116`), contra reusar a regra de `tenantWriteLogFields` (`/^[0-9A-Z]{5}$/`, recusaria `PGRST116`).
- **D2 (ausente e vazio):** `code` ausente e `''` passam a `'UNKNOWN'` em todos os pontos (uma regra só, **recomendado**; muda o valor logado em 8 e 18 pontos, sem teste existente que o fixe) ou preservar o valor de hoje nesses dois casos (exigiria `code ?? ...` por fora e contraria a função).
- **D3 (estimativa e divisão):** manter **0,5 d** numa só story (**recomendado**) ou dividir em B-100 (`laudos/`, 11 pontos, mais as duas pendências) e **B-109** (`lab`, `obito`, crons, 9 pontos).
- **D4 (onde ficam os testes):** nos quatro arquivos de rota que já têm o harness e os auxiliares, mais um auxiliar novo em `support/` (**recomendado**) ou um único arquivo novo que reimporta as rotas (duplica auxiliares de cada arquivo).
- **D5 (forma):** um teste por ponto com laço rotulado de casos (**recomendado**) ou um teste por ponto e por valor (cerca de 200).
- **D6 (`tenantWriteLogFields`):** as quatro rotas de `tutores` e `pets` ficam como estão, com regra própria de 5 caracteres (**recomendado**, fora de escopo) ou entram numa story futura que unifique as duas regras (nenhuma linha nova agora).
- **D7 (DOC-RF45-01):** trocar as duas amostras por escape `\u` (**recomendado**) ou reescrever o comentário `:10` para dizer que só controles entram por escape. O Dev Agent Record da `REL-FIX-045` não é editado em nenhum dos dois.
- **D8 (piso de cobertura):** `coverage-floor.json` sem mudança (**recomendado**; a troca não cria função e os testes só somam) ou entrada nova.

## Validação do `@po` (Pax, 2026-12-08)

**Veredito: GO, 9/10.** Status Draft → Ready. As decisões abertas acima estão fechadas em "Decisões do `@po`" (abaixo), que prevalecem; AC2, AC4, AC5, AC6, AC8, a forma do teste, a tabela de mutantes, a tarefa dos mutantes e o risco 2 já foram ajustados nesta validação.

### Checklist de 10 pontos (`validate-next-story`)

| # | Ponto | Nota | Observação |
|---|---|---|---|
| 1 | Título e objetivo claros | 1 | Uma expressão por ponto, 20 pontos, mais duas pendências low nomeadas |
| 2 | Descrição completa (problema, estado atual) | 1 | Reprodução refeita pelo `@po` por execução (abaixo); confere ponto a ponto |
| 3 | Critérios de aceite testáveis | 0,5 | Literais, argumentos crus, `deepEqual` do corpo. Ajustes: AC8 dizia que as amostras passavam ao mesmo literal (sem o escape escrito); AC6 contava 20 e são 22; AC4 sem `null` (muda em 8 pontos, medido); AC2 não proibia o auxiliar por `includes` nem a asserção só sobre `logs` serializado, que deixam mutantes vivos (medido) |
| 4 | Escopo dentro e fora definido | 1 | 20 pontos, 10 `import`; `tenantWriteLogFields`, comparações `'42501'`, harness e `RecoverForm` fora |
| 5 | Dependências mapeadas | 1 | B-58 (`REL-FIX-045`) Done no `main`; `safe-log-code.ts` presente em `a24c9c0` |
| 6 | Estimativa compatível | 1 | 0,5 d: a troca é mecânica (o `@po` a aplicou por script, `lint` e `typecheck` 0); o custo está nos 20 testes, que são uma tabela com um auxiliar |
| 7 | Valor claro | 1 | Fecha a classe nos 20 pontos do banco e o único mutante vivo da `REL-FIX-045`; nada visível muda |
| 8 | Riscos documentados | 1 | Falso `UNKNOWN`, borda do D2, teste pela razão errada, harness tipado, conflito de linha, contagem |
| 9 | Critério de pronto | 1 | AC9 (vermelho antes, verde depois), AC10 (mutantes), AC11 (gate e cobertura), AC12 (cron), AC13 (invisíveis) |
| 10 | Alinhamento com plano, gate e código | 0,5 | Linhas, famílias, divergências e grep conferem; meio ponto a menos porque o D2 e o risco 2 diziam "dois casos de borda" (ausente e vazio) e a medição mostra também `null` (8 pontos) e `0` (18) mudando de valor |

Total 9.

### Fatos conferidos pelo `@po` por execução (cópias `git archive HEAD` de `a24c9c0` fora da árvore, `web/node_modules` por link, Node 22.23.5)

Scripts e saídas em `/tmp/claude-0/s/933048846366/scratchpad/po-b100/` (`scripts/fix.py`, a troca escrita pelo `@po` sem reusar a do `@sm`; `scripts/zzpo.ts` e `probe-base.jsonl`/`probe-fix.jsonl`, a sonda; `scripts/zzdesign.ts`, `scripts/runmut.py` e `mutants.out`, o desenho de teste e os mutantes). A árvore do worktree não foi editada além desta story.

- **Reprodução, os 20 pontos e 14 valores de `code`** (os 9 do `@sm` mais `'XX000'`, texto com espaço, `null`, `0` e `new String('500')`), com captura de **todas** as chamadas de `console.error`, `warn`, `log` e `info` em argumentos crus, status, corpo e cabeçalhos. Amostra por família, base: P11 (A) loga `{ code: undefined }`, `{ code: null }`, `''`, o path inteiro e o objeto inteiro; P10 (B) e P19 (B, cron) logam `''`, path e objeto crus e `UNKNOWN` para ausente e `null`; P02 (C) loga path e objeto crus e `UNKNOWN` para ausente, `null` e `''`. Com a troca: tudo fora da forma vira `{ code: 'UNKNOWN' }` nos 20.
- **Nada além do valor do log muda:** nos 336 casos (20 pontos x 14 valores, mais 2 crons x 14 sem `Authorization` válido e 2 x 14 sem `CRON_SECRET`), **status, corpo, cabeçalhos, etiqueta e número de linhas de log são idênticos** entre base e troca (`scripts/cmp.py`: 0 diferenças); cada ponto grava exatamente uma linha nos dois lados; nenhum argumento com a troca contém o `SENTINEL`, o path ou o texto longo.
- **Códigos legítimos:** `'23505'`, `'PGRST116'` e `'XX000'` saem iguais nos 20 pontos, base e troca.
- **Mudança de valor por valor (pontos que mudam):** 300 caracteres, path, texto com espaço, objeto, lista, número `500` e objeto `String`: 20; `''` e `0`: 18 (a família C já dava `UNKNOWN`); ausente e `null`: 8 (família A).
- **Crons:** sem `Authorization` válido, 401 `Unauthorized` e nenhuma linha de log; sem `CRON_SECRET`, 503 `CRON_SECRET não configurado.`; iguais na base e com a troca. O diff dos dois crons é só o `import` e a linha `code:`.
- **Troca limpa:** 11 arquivos, 30 linhas `+` e 20 `-` (20 pontos e 10 `import`; `results-local` já importa em `:24`); `tsc --noEmit` saída 0 e `eslint src/app/api` saída 0 na cópia. Suíte inteira (2141) não refeita pelo `@po`: não decide a validação; fica no AC11.
- **`grep` refeito** (`code:` não literal e `console.*` com `.code`, `.message`, `.details`, `.hint`, `.status` em `web/src`, e `supabase/functions`): exatamente os 20 pontos; fora deles só `tenantWriteLogFields` (4 rotas, regra própria), `safeLogCode` já aplicada (`results-local :152`, `laudo-pdf-link.ts :27`), literais, `safeErrorSummary`, `RecoverForm.tsx` (cliente) e `parse-laudo` (`classified.code`, código interno classificado). Nenhum ponto novo.
- **TEST-RF45-01 e DOC-RF45-01:** `safe-log-code.test.ts` de hoje 37/37 com e sem o Q05. Com `new String('500')` e `new String('a/b')` e as duas amostras em escape: 39/39 com a função de hoje; sob o Q05, 38/39 (vermelho só `objeto String("500")`). Só com `new String('a/b')`, o Q05 fica vivo (38/38). Depois do escape, o `rg` do AC8 não acha nada; antes, acha `:59` e `:60`. Os bytes de hoje são `c3 a9` (U+00E9 pré-composto) e `ef bc 95`, `ef bc 90`, `ef bc 90` (U+FF15 U+FF10 U+FF10).

### Desenho de teste atacado pelo `@po` (cópia `mut/`, 80 testes descartáveis: 20 pontos x 4 formas)

Formas: **cru** (a da story: `console.error` trocado no teste, `deepEqual` da lista de chamadas, status e corpo literal); **`includes`** (auxiliar que só confere que o texto do `logs` contém a etiqueta e o esperado); **serializado** (`deepEqual` do `logs` do harness, que passa por `JSON.stringify`, sem captura crua); **limpo** (status, corpo e `assertLogsClean`, a forma dos testes de hoje). Cada mutante um por vez; `src` restaurado e conferido com `diff -r` depois de cada um.

| Mutante | Cru | `includes` | Serializado | Limpo |
|---|---|---|---|---|
| base (rotas de hoje) | 20 vermelhos | 20 | 20 | **0** |
| troca aplicada | 0 (229/229) | 0 | 0 | 0 |
| `String(code)` nos 20 | 20 | 20 | 20 | 0 |
| `safeLogCode` no erro inteiro | 20 | 20 | 20 | 0 |
| ponto esquecido (P07, P17, P20, um por vez) | 1, só o do ponto | 1 | 1 | 0 |
| regex de 5 caracteres (`/^[0-9A-Z]{5}$/`) | 20 (por `PGRST116`) | 20 | 20 | 0 |
| regex sem teto `{1,}` | 20 | 20 | 20 | 0 |
| função só `typeof` e não vazio | 20 | 20 | 20 | 0 |
| P11 mantém o bruto em `raw` (M-A4) | 1 | **vivo** | 1 | 0 |
| P10 com segundo `console.error` (M-A5) | 1 | **vivo** | 1 | 0 |
| P05 `safeLogCode(message)` (M-A3) | 1 | 1 | 1 | 0 |
| P11 loga `Object(safeLogCode(...))` (M-PO6) | 1 | **vivo** | **vivo** | 0 |
| P04 `safeLogCode(...) ?? 'UNKNOWN'` (M-A8) | vivo, equivalente | vivo | vivo | 0 |
| Q05 na função (M-F1) | vivo nas rotas; morre só no AC7 | vivo | vivo | 0 |

Conclusão: a forma crua da story mata tudo o que deve; o auxiliar por `includes` e a asserção só sobre o `logs` serializado são fracos (AC2 agora os proíbe); a forma dos testes de hoje não mata nada, o que confirma que os 20 testes são novos e necessários.

### Divergências do `@sm` conferidas

1. Linhas do `export` `:109` e `:131` (a linha diz `:108`, `:130`): **confirmada** por `grep`. As outras 18 coincidem.
2. `results-local` já importa a `safeLogCode` (`:24`): **confirmada**; 10 `import` novos.
3. Ausente e `''` mudam de valor (8 e 18 pontos): **confirmada, e incompleta**: `null` (8, família A) e `0` (18, famílias A e B) também mudam; e o objeto `String` (20). Corrigido no AC4, no risco 2 e na D2.
4. `||` deixa passar lista e número: **confirmada** (P02 e P17 logam lista e `500` crus).
5. Só 5 de 20 pontos têm asserção do log (P01, P02, P03, P15, P17): **confirmada** por `grep` das etiquetas em `web/tests/unit`.
6. Só `new String('500')` mata o Q05: **confirmada** (só com `'a/b'`, 38/38 sob o Q05).
7. DOC-RF45-01 em `:59`, `:60`, comentário `:10`: **confirmada**; o Dev Agent Record da `REL-FIX-045` não se edita.
8. Base 2141 testes: **não refeita** pelo `@po` (não decisiva; AC6 e AC11 usam "pelo menos" e a medição do `@dev`).
9. Três famílias de expressão: **confirmada** (8 A, 10 B, 2 C).
10. `tutores` e `pets` com `tenantWriteLogFields`: **confirmada** (4 chamadas, regra `/^[0-9A-Z]{5}$/`).

## Decisões do `@po` (2026-12-08; prevalecem)

- **D1 — `safeLogCode` nos 20 pontos.** Razão: a linha B-100 manda; a regra de 5 caracteres recusa `PGRST116` (medido: mata os 20 pontos pela amostra legítima).
- **D2 — Uma regra só: tudo fora da forma vira `'UNKNOWN'`, inclusive ausente, `null`, `''` e `0`.** Razão: preservar `undefined` ou `''` exigiria lógica por fora da função e contraria a `REL-FIX-045`; nenhum teste existente fixa esses valores (2141/2141 do `@sm`), nada no repositório lê o log por `code` vazio. `null` entra na lista de casos do teste (AC4), porque a família A o loga cru hoje (8 pontos, medido) e é o valor que um JSON de erro traz com mais naturalidade.
- **D3 — Não dividir; 0,5 d mantida. Sem B-109.** Razão: a troca é um script de 20 substituições (`lint` e `typecheck` 0 na cópia), o auxiliar de teste é um só e o desenho já rodou nos 20 pontos; dividir duplicaria auxiliar, gate e revisão.
- **D4 — Testes nos quatro arquivos de rota que já têm o harness, mais `web/tests/unit/support/db-error-code-log.ts`.** Razão: reaproveita os auxiliares de cada rota sem duplicá-los; o harness não muda. Medido pelo `@po` com essa mesma disposição.
- **D5 — Um teste por ponto, com laço rotulado de 11 casos** (`'23505'`, `'PGRST116'`, ausente, `null`, `''`, 300 caracteres, path sintético, texto com espaço, objeto, lista, `500`). Razão: o mutante de ponto mata só o teste do ponto (medido: P07, P17, P20 com 1 vermelho cada); 220 testes não ganhariam mutante morto. Asserção crua obrigatória (AC2), por causa do M-PO6, M-A4 e M-A5.
- **D6 — `tenantWriteLogFields` fica como está, fora de escopo; nenhuma linha nova.** Razão: já valida; unificar as regras mudaria o log de 4 rotas sem achado que o peça.
- **D7 — Trocar as duas amostras por `'café'` e `'５００'`; o comentário `:10` não muda.** Razão: torna verdadeira a frase existente sem mexer em valor (bytes conferidos); o `rg` do AC8 prende a regressão.
- **D8 — `tests/coverage-floor.json` não muda.** Razão: a troca não cria função e remove 12 operadores; os testes só somam cobertura (medição do `@sm`, base 93,92 / 91,64 / 95,12 em `src/app/api/**`).

Ajustes feitos nesta validação: Status; forma do teste (caso `null`); AC2 (asserção crua obrigatória, por quê); AC4 (`null`); AC5 (onze valores); AC6 (pelo menos 22); AC8 (escapes escritos e bytes conferidos; referência ao comando); mutantes M-PO1 a M-PO7 e nota de equivalentes; tarefa dos mutantes; risco 2. Estimativa, File List e o resto ficam como o `@sm` escreveu (a File List já prevê `support/db-error-code-log.ts` e os quatro arquivos de rota).

## Texto proposto para o plano

Linha **B-100** inteira (6 colunas) em `docs/plano-conclusao-2026-12.md:153`, **na versão do `@po`** (prevalece sobre o rascunho do `@sm`: acrescenta o GO, `null` e `0` na borda e a asserção crua). Nenhuma linha nova (D3: sem B-109). O `@po` não edita o plano; o orquestrador aplica. Muda o que a conferência de `0e81668` achou (linhas do `export`, 10 `import`, famílias, ausente e vazio, testes de log que não existem, TEST-RF45-01 e DOC-RF45-01 medidos) e acrescenta a story:

| B-100 | Rotas (`web/src/app/api/**`), código do erro do banco no log sem conferir a forma (story `REL-FIX-053`, GO 9/10 do `@po`; origem: D3 do `@po` na `REL-FIX-045`, mesma classe do SEC-RF18-01): o `@supabase/postgrest-js` 2.105.4 entrega como `error` o JSON da resposta de erro sem conferir (`dist/index.mjs:373`), então um proxy ou gateway que responda JSON com `code` em texto livre, lista, número ou objeto leva isso ao log (medido nos 20 pontos: texto de 300 caracteres, path, objeto, lista e número saem inteiros; 126 de 140 combinações cruas). Vinte pontos em onze arquivos (linhas em `0e81668`): `laudos/[id]/results-local` `:78`, `:117`, `:137`, `:184`; `laudos/[id]/review` `:84`, `:126`; `laudos/[id]/review/reject` `:64`, `:94`; `laudos/[id]/abandon` `:62`; `laudos/reserve` `:65`; `laudos/[id]/status` `:40`; `pets/[id]/obito` `:86`, `:129`; `lab/pacientes/[petId]/exames-manuais` `:77`, `:94`, `:122`; `lab/export` `:109`, `:131`; `cron/purge-claim-events` `:56`; `cron/recover-laudo-claims` `:75`. Trocar a expressão de cada um por `safeLogCode(<erro>.code)` (função da `REL-FIX-045` em `web/src/lib/safe-log-code.ts`; 10 `import` novos, `results-local` já importa); status, corpo e etiqueta do log não mudam; `code` ausente, `null`, `''` e `0` passam a `UNKNOWN` (8, 8, 18 e 18 pontos; nenhum teste existente os fixa); status, corpo, cabeçalhos, etiqueta e número de linhas de log iguais nos 336 casos medidos pelo `@po`, inclusive o 401 e o 503 de `CRON_SECRET` dos crons. Só 5 dos 20 pontos têm teste do conteúdo do log hoje. Junto, pendências low do gate da `REL-FIX-045`: TEST-RF45-01 (amostras `new String('500')` e `new String('a/b')` no `safe-log-code.test.ts`; só a primeira mata o mutante que aceita objeto `String`, hoje 37/37 verde) e DOC-RF45-01 (`'café'` e `'<U+FF15 U+FF10 U+FF10>'` literais em `:59` e `:60` do teste, contra o comentário "não ASCII só por escape"; trocar por `\u`). Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-58 | 0,5 d | Teste que falha antes e passa depois em cada um dos 20 pontos: `code` fora do padrão (texto longo, path, objeto, lista, número) vira `UNKNOWN` no log, com o mesmo status e corpo de hoje; código do Postgres ou do PostgREST (`23505`, `PGRST116`) continua no log; ausente, `null` e vazio viram `UNKNOWN`; asserção sobre os argumentos crus do `console.error` (não `includes`, não só o log serializado); reverter qualquer ponto deixa vermelho o teste dele; o mutante que aceita objeto `String` na `safeLogCode` fica vermelho; `lint`, `typecheck` e `test` verdes, `coverage-floor.json` sem mudança |

## Registro do `@sm`

Lista de conferência `story-draft-checklist` (seções 1 a 5; a 6, CodeRabbit, é condicional e as stories deste projeto não a usam): (1) objetivo, origem e dependências: sim; (2) arquivos, interfaces e exceções: sim (20 pontos com linha atual, 10 `import`, o auxiliar novo de teste e por quê, a regra de `tenantWriteLogFields` fora); (3) ACs testáveis e rastreáveis (AC2 ao SEC-RF18-01, AC7 ao TEST-RF45-01, AC8 ao DOC-RF45-01), com a divergência do ausente e vazio explicada; (4) tarefas em ordem TDD (caracterizar, vermelho, verde, mutantes, gate): sim; (5) riscos, fora de escopo e não conferido: sim. Não existe `accumulated-context.md` neste repositório; a coerência com as vizinhas vem da `REL-FIX-045` (formato, função e as decisões D3 e D5), da `REL-FIX-018` e do gate. Reprodução e medição de desenho em cópias `git archive HEAD` fora da árvore (`sm-b100/copy`, `copy-fix`, `copy-base`, `copy-assert`); a árvore do worktree não foi editada além desta story. `[AUTO-DECISION]` `safeLogCode` nos 20 pontos (reason: a linha manda e a regra de 5 caracteres perderia `PGRST116`); `[AUTO-DECISION]` não editar o plano, só propor o texto (reason: o orquestrador aplica); `[AUTO-DECISION]` ancorar os ACs na etiqueta do log e não na linha (reason: `results-local` e `export` mudaram duas vezes nesta semana); `[AUTO-DECISION]` manter 0,5 d sem dividir (reason: a troca é mecânica e o auxiliar de teste é um só; divisão descrita na D3).

## Dev Agent Record (Dex, `@dev`, 2026-12-08)

**Agente:** Dex (`@dev`), modo YOLO, TDD. Worktree na branch `local/b100`, rebaseada sobre o `main` `0e81668`; Node 22.23.5. Saídas em `/tmp/claude-0/s/933048846366/scratchpad/dev-b100/` (`base-test.out`, `red-*.tap`, `red-summary.txt`, `green-*.tap`, `apply-fix.py`, `runmut.py`, `mutants.out`, `mutants-result.json`, `check-chars.py`, `gate-*.out`, `predeploy.out`). Toda mutação em cópia `git archive HEAD` mais o diff da troca (`dev-b100/mut`), fora da árvore, `web/node_modules` por link; `src` e `tests` restaurados de referências intocadas e conferidos com `diff -r` vazio antes e depois de cada mutante.

### Commits

| Hash | Mensagem |
|---|---|
| `454c88e` | `test(api)`: vermelho, os 20 testes de ponto, o auxiliar `support/db-error-code-log.ts` e as duas amostras `new String(...)` (AC7) |
| `db7b3a3` | `fix(api)`: `safeLogCode` nos 20 pontos (10 `import`) e as duas amostras do AC8 por escape `\u` |
| (este) | `docs(story)`: este registro |

### Base, caracterização, vermelho e verde (por execução)

- **Base `0e81668`:** `npm test` **2141/2141**, "Piso de cobertura: OK." (`src/lib/**` 91/97, 94,96 / 94,41 / 95,06; `src/app/api/**` 21/21, 93,92 / 91,64 / 95,12). Confere com o levantamento.
- **Caracterização (AC5):** os literais de status e corpo dos 20 pontos foram lidos nas rotas de hoje e conferidos por execução na cópia com as rotas de hoje e a asserção do log trocada só por "uma linha, com a etiqueta": **208/208** nos cinco arquivos, ou seja, os 11 casos dos 20 pontos já respondem hoje o status e o corpo escritos no teste (e uma só linha de log com a etiqueta).
- **Vermelho (rotas de hoje, testes novos):** nos cinco arquivos, **188/208**; vermelhos **exatamente os 20 testes `REL-FIX-053 P01` a `P20`**, todos na asserção `argumentos crus do console.error` (status e corpo verdes). Primeiro caso vermelho por família: A (P01, P03, P05, P07, P11, P14, P15, P18) em `ausente`; B (P04, P06, P08, P09, P10, P12, P13, P16, P19, P20) em `vazio`; C (P02, P17) em `300 caracteres`. AC4 vermelho em 18 pontos (A e B), AC2 nos 20; os casos legítimos (`23505`, `PGRST116`, os dois primeiros do laço) passaram antes do vermelho em todos. Os dois novos de `safe-log-code.test.ts` ficam verdes com a função de hoje (39/39).
- **Verde (com a troca):** os quatro arquivos de rota 73/73, 59/59, 13/13, 24/24; `safe-log-code.test.ts` 39/39.

### Mutantes (um por vez, em cópia; `pass/tests` dos cinco arquivos, 208 testes)

| Id | Mutante | Resultado | Quem matou |
|---|---|---|---|
| M-P01 a M-P20 | reverter só o ponto Pnn à expressão de hoje | **20 mortos**, 207/208 cada | só o teste `REL-FIX-053 Pnn` do próprio ponto |
| M-A1 | regex `/^[0-9A-Z]{5}$/` | morto 176/208 | os 20 de ponto (`PGRST116`) e 12 existentes (REL-FIX-045 AC1, REL-FIX-018) |
| M-A2 | sempre `'UNKNOWN'` | morto 171/208 | os 20 de ponto (`23505`) e 17 existentes |
| M-A3 / M-PO7 | P05 `safeLogCode(laudoError.message)` | morto 207/208 | só P05 (`23505`) |
| M-A3 | P11 `safeLogCode(error.details)` | morto 206/208 | P11 e um existente do `status` |
| M-A3 | P19 `safeLogCode(error.hint)` | morto 207/208 | só P19 |
| M-A4 | P11 `{ code: safeLogCode(...), raw: error.code }` | morto 207/208 | só P11 (`deepEqual` cru) |
| M-A5 | P10 com segundo `console.error` | morto 207/208 | só P10 (uma só chamada) |
| M-A6 | P14 etiqueta / P18 status 503 / P18 corpo | mortos 207 / 206 / 206 de 208 | P14; P18 e o existente "falha do banco nos laudos → 500" |
| M-A7 | só família A / só B / só C | mortos 196 / 198 / 190 de 208 | os 12 / 10 / 18 pontos das outras famílias, exatamente |
| M-A8 | P04 `safeLogCode(...) ?? 'UNKNOWN'` | **vivo, equivalente** (208/208) | a função tem retorno `string` e nunca devolve `null` nem `undefined`; o `??` nunca dispara |
| M-F1 | Q05 (`typeof ... \|\| value instanceof String`) | morto 207/208 | só `safe-log-code` `objeto String("500")` (AC7); vivo nos testes de rota, como previsto |
| M-F2 | amostra `'café'` de volta ao literal | morto | o `rg` do AC8 acha a linha 59 (não é teste de unidade) |
| M-PO1 | `String(<erro>.code)` nos 20 | morto 186/208 | os 20 de ponto e 2 existentes (REL-FIX-011 AC5b) |
| M-PO2 | `safeLogCode(<erro>)` nos 20 | morto 170/208 | os 20 de ponto e 18 existentes |
| M-PO3 | esquece P07 / P17 / P20 | mortos 207/208 cada | só o teste do ponto |
| M-PO4 | `typeof value === 'string' && value !== ''` | morto 165/208 | os 20 de ponto e 23 existentes |
| M-PO5 | regex `{1,}` | morto 184/208 | os 20 de ponto (300 caracteres) e 4 existentes |
| M-PO6 | P11 `{ code: Object(safeLogCode(...)) }` | morto 207/208 | só P11 (asserção crua) |

Vivos não equivalentes: **nenhum**; nenhum reforço foi preciso. Equivalente: só M-A8, o já declarado pelo `@po`.

### Gate local (raiz do worktree, depois do `fix`)

- `npm run lint` saída 0; `npm run typecheck` saída 0; `npm run check:migrations` saída 0 ("Migration integrity PASS: 45 active file(s)").
- `npm test`: **2163/2163** (base 2141, **+22**: 20 de ponto e 2 amostras; 0 `skipped`, 0 `todo`), "**Piso de cobertura: OK.**"; `src/lib/**` 91/97, 94,96 / 94,41 / 95,06 (igual à base); `src/app/api/**` 21/21, **93,95 / 91,94 / 95,12** (base 93,92 / 91,64 / 95,12; piso 91 / 84 / 94). `tests/coverage-floor.json` sem diff.
- `npm run check:predeploy` (recomendado) saída 0, "Predeploy check completed.": cadeia de suprimentos, migrations, edge functions, auditoria, `lint`, `typecheck`, `npm test` 2163/2163 com "Piso de cobertura: OK.", `build` e E2E Playwright 193 passed, 4 skipped.
- AC1: `git diff -U0 origin/main -- web/src` = 11 arquivos de rota, **30 `+` e 20 `-`** (20 pontos e 10 `import`; `results-local` sem `import` novo); `web/src/lib/` sem diff.
- AC6: `git diff -U0 origin/main -- web/tests` só com `+`, exceto as duas linhas das amostras do AC8; `support/` só ganha `db-error-code-log.ts`; harness e `fake-supabase.ts` sem diff; nenhum `skip`, `todo` nem `only`.
- AC12: o diff dos dois crons é só o `import` e a linha `code:`; nenhum `createServiceClient` no diff; os testes existentes de `api-handlers-cron.test.ts` sem edição e verdes.
- AC13 e `.github`/`supabase`: `git diff origin/main -- .github supabase .aiox-core` vazio. `check-chars.py`: nenhum caractere invisível ou de controle literal nas 738 linhas acrescentadas (web e docs) e no arquivo novo; todo literal de string do arquivo novo `support/db-error-code-log.ts` é ASCII; o `rg` do AC8 não acha nada em `safe-log-code.test.ts`. Amostras sintéticas; nenhum `console.*` novo em produção.

### Decisões e desvios

- `[AUTO-DECISION]` A asserção crua mora no auxiliar `assertDbErrorCodePoint` (em `support/db-error-code-log.ts`), chamado por cada teste de ponto: troca o `console.error` só durante a chamada da rota e compara com `deepEqual` a lista inteira de chamadas (`[[etiqueta, { code }]]`), mais status, corpo literal e `logs` vazio (nenhuma outra linha de `warn`, `info` ou `log`) (reason: um só lugar para a forma do AC2; os mutantes de ponto seguem matando só o teste do ponto, medido).
- `[AUTO-DECISION]` Rótulos dos casos e amostras do arquivo novo só em ASCII (`'path de arquivo'`, `'texto livre'`, `'number 500'`); os corpos literais e os títulos dos testes ficam nos quatro arquivos de rota existentes, em português com acento, como os testes vizinhos (reason: o briefing pede o arquivo novo sem não ASCII literal; o AC13 só exige escape para as amostras, e os corpos são o texto da rota, não amostra).
- `[AUTO-DECISION]` O `import` novo entra depois do último `import` de cada rota (reason: mudança mínima, sem reordenar linhas que não são da story).
- `[AUTO-DECISION]` Além do pedido, M-A3 também em `details` (P11) e `hint` (P19), e M-A6 em etiqueta, status e corpo separados (reason: a tabela os cita juntos; medir cada um custa pouco).
- Achado fora de escopo, não tocado: `api-handlers-lab.test.ts:660` (no `main`) tem um BOM (U+FEFF) literal dentro de uma regex (`/^<BOM>/`); não é desta story nem foi editado.
- Sem desvio de número: a base desta árvore é 2141, como o levantamento.

### File List (implementada)

- `web/src/app/api/laudos/[id]/results-local/route.ts` (P01 a P04; sem `import` novo)
- `web/src/app/api/laudos/[id]/review/route.ts` (P05, P06; `import`)
- `web/src/app/api/laudos/[id]/review/reject/route.ts` (P07, P08; `import`)
- `web/src/app/api/laudos/[id]/abandon/route.ts` (P09; `import`)
- `web/src/app/api/laudos/reserve/route.ts` (P10; `import`)
- `web/src/app/api/laudos/[id]/status/route.ts` (P11; `import`)
- `web/src/app/api/pets/[id]/obito/route.ts` (P12, P13; `import`)
- `web/src/app/api/lab/pacientes/[petId]/exames-manuais/route.ts` (P14 a P16; `import`)
- `web/src/app/api/lab/export/route.ts` (P17, P18; `import`)
- `web/src/app/api/cron/purge-claim-events/route.ts` (P19; `import`)
- `web/src/app/api/cron/recover-laudo-claims/route.ts` (P20; `import`)
- `web/tests/unit/support/db-error-code-log.ts` (novo: casos, `withDbErrorCode`, `captureConsoleError`, `assertDbErrorCodePoint`)
- `web/tests/unit/api-handlers-laudos.test.ts` (P01 a P11), `api-handlers-lab.test.ts` (P14 a P18), `api-handlers-pets-obito.test.ts` (P12, P13), `api-handlers-cron.test.ts` (P19, P20): só acréscimo
- `web/tests/unit/safe-log-code.test.ts` (AC7: duas amostras; AC8: duas amostras por escape)
- `docs/stories/REL-FIX-053.codigo-do-erro-do-banco-validado-no-log-das-rotas.md` (esta story)

## QA Results

Quinn (`@qa`), 2026-12-08. **Gate: PASS.** Arquivo: `docs/qa/gates/REL-FIX-053-codigo-do-erro-do-banco-validado-no-log-das-rotas.yml`. Revisado `9a6e9de..7452711` em cópias `git archive` fora da árvore (rascunho `qa-b100/`, não versionado); o worktree não recebeu mutação.

- **Escopo e segurança:** em `web/src` só as 11 rotas da File List, 30 linhas `+` e 20 `-` (20 pontos e 10 `import`); `web/src/lib`, `.github`, `supabase`, `coverage-floor.json`, E2E, harness e `fake-supabase.ts` sem diff. Crons só com o `import` e a linha `code:`; `CRON_SECRET`, 401 e 503 intocados; nenhum `createServiceClient` no diff. Nos 20 pontos o log leva só `{ code: safeLogCode(...) }` (nada de `message`, `details`, `hint`, path, id ou erro inteiro). `grep` refeito: não há 21º ponto. Nos testes, as únicas linhas removidas são as duas amostras do AC8. 0 caractere invisível nas 419 linhas acrescentadas.
- **Vermelho e verde:** testes da cabeça sobre as rotas de `9a6e9de`: 188/208, vermelhos exatamente os 20 testes de ponto, todos na asserção dos argumentos crus (8 em `ausente`, 10 em `vazio`, 2 em `300 caracteres`); cabeça 258/258 nos seis arquivos.
- **Mutantes:** todos os da story refeitos um por vez; mortos, cada mutante de ponto só no teste do próprio ponto, salvo o equivalente M-A8. 20 próprios de código: 19 mortos; **1 vivo** (Q12, validador escrito à mão num ponto no lugar da `safeLogCode`, que deixa passar texto em forma de e-mail) com `npm test` 2163/2163, `lint` sem erro e `typecheck` 0: **TEST-RF53-01 (low)**, sem caminho no código entregue (os 20 pontos chamam a `safeLogCode`, AC1). 5 mutantes do auxiliar de teste mostram que a asserção crua é a única barreira dos 20 pontos (INFO-RF53-01).
- **Gate local:** `lint` 0, `typecheck` 0, `npm test` 2163/2163 (+22), "Piso de cobertura: OK.", `src/app/api/**` 93,95 / 91,94 / 95,12 (base 93,92 / 91,64 / 95,12), `src/lib/**` 94,96 / 94,41 / 95,06 (igual à base), `check:migrations` PASS.
- **Desvios do `@dev`:** aceitos (não ASCII só em comentários do auxiliar; acentos nos títulos e corpos dos arquivos de rota; asserção crua centralizada em `assertDbErrorCodePoint`).
- **Condição:** COND-RF53-01 (CI do PR verde na cabeça mesclada). Navegador: nada a conferir. Sem linha nova no plano.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-08 | 0.1 | Rascunho (Draft) a partir do item B-100: 20 pontos conferidos no código de hoje (11 arquivos, 3 famílias de expressão; 2 linhas do `export` deslocadas), reprodução por execução (126 de 140 combinações cruas; troca em cópia: 180 casos com o mesmo status, suíte 2141/2141, lint e typecheck 0), forma de teste medida em cópia (20/20 vermelhos antes, 20/20 verdes depois, 20/20 mutantes de ponto mortos um a um), TEST-RF45-01 e DOC-RF45-01 medidos, 13 ACs, 8 decisões para o `@po` | River (`@sm`) |
| 2026-12-08 | 0.2 | Validated GO (9/10) — Status: Draft → Ready. Reprodução refeita (20 pontos x 14 valores, 336 casos: status, corpo, cabeçalhos, etiqueta e linhas de log iguais; `23505` e `PGRST116` iguais; crons 401 e 503 intocados); `grep` refeito (só os 20); desenho atacado com 14 mutantes em 4 formas de teste (`includes` e serializado fracos); TEST-RF45-01 e DOC-RF45-01 medidos; D1 a D8 decididas (sem B-109); AC2, AC4, AC5, AC6, AC8, mutantes M-PO1 a M-PO7, tarefa e risco 2 ajustados; texto do plano revisto | Pax (`@po`) |
| 2026-12-08 | 0.3 | Implementada (TDD) — Status: Ready → Ready for Review. `454c88e` vermelho (os 20 testes de ponto, 188/208 nos cinco arquivos), `db7b3a3` troca nos 20 pontos e AC8; mutantes todos mortos salvo o equivalente M-A8; gate local: lint e typecheck 0, `npm test` 2163/2163 (+22), "Piso de cobertura: OK.", `check:migrations` PASS, `check:predeploy` saída 0; Dev Agent Record e File List | Dex (`@dev`) |
| 2026-12-08 | 1.0 | PR #116 mesclado (`4b362e3`); CI do PR: run `48034699805` (`pull_request`, cabeça `825ee81`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2163 testes, `src/lib/**` 94.96%, 94.41% e 95.06% contra o piso 93/92/92 e `src/app/api/**` 93.95%, 91.94% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 193 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `48036112677` (`push`, `4b362e3`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 2163 testes, "Piso de cobertura: OK."; Vercel no commit: *Deployment has completed* (10:06 UTC, ambiente Production): **este merge publicou a produção em `4b362e3`, levando junto as mudanças dos PRs #109 e #111 a #115**, que estavam retidas por *Deployment rate limited*; o preview do PR #116 publicou (Ready). Plano atualizado (B-100 Concluída; sem linha nova); anotação de fechamento no gate da REL-FIX-045. Status: Done | orquestrador (@devops) |
