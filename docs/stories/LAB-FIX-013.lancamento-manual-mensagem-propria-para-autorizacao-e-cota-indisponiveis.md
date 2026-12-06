# LAB-FIX-013 — Lançamento manual: mensagem própria quando a autorização ou a cota estão indisponíveis (nada foi salvo)

**Status:** Draft (2026-12-06; aguardando validação do `@po`)
**Tipo:** correção de mensagem (SDC) · **Data:** 2026-12-06
**Origem:** item **B-38** de `docs/plano-conclusao-2026-12.md:98` ("Lançamento manual, mensagem própria para `AUTHORIZATION_UNAVAILABLE` e `RATE_LIMIT_UNAVAILABLE` (503): os dois respondem antes de qualquer gravação (`exames-manuais/route.ts:52-53` e `:64-69`), mas o formulário mostra 'Não foi possível confirmar o salvamento', que sugere dúvida. Avaliar texto que diga que nada foi salvo nesta tentativa e peça para aguardar e reenviar, escolhido pelo código, sem afetar os casos incertos (origem: D2 da `LAB-FIX-006`). Fazer só depois da B-16 mesclada, estendendo `manualExamAmbiguousMessage`"). Critério do plano: "Teste do texto por código; `SAVE_FAILED`, `INTERNAL`, rede e tempo esgotado mantêm a mensagem atual; `LOOKUP_FAILED` mantém o texto da B-16". Decisão D2 em `docs/stories/LAB-FIX-006.mensagem-do-lancamento-manual-quando-nada-foi-gravado.md:105` (recomendou ficar só com `LOOKUP_FAILED` e abrir esta linha de backlog); anotação no gate `docs/qa/gates/LAB-FIX-006-mensagem-do-lancamento-manual-quando-nada-foi-gravado.yml:226,271`.
**Dependência:** B-16 (`LAB-FIX-006`), **mesclada** (PR #64, `51e1327`; a linha B-16 do plano marca "Concluída em 2026-12-06").
**Executor:** @dev · **Gate:** @qa · **Estimativa:** P, 0,25 dia (a do plano). Sem banco, sem migration, sem mudança na rota, sem E2E.

## Problema

Quem lança um exame à mão e clica em salvar pode receber duas respostas do servidor que dizem, com certeza, que **nada foi gravado**: o sistema não conseguiu confirmar a permissão da pessoa naquele instante (`AUTHORIZATION_UNAVAILABLE`) ou não conseguiu consultar o contador de limite de lançamentos (`RATE_LIMIT_UNAVAILABLE`). Nos dois casos a rota para antes de ler o paciente e antes de gravar o exame. Mesmo assim a tela mostra:

> Não foi possível confirmar o salvamento. Envie de novo: o mesmo lançamento não será duplicado.

Essa frase foi escrita para o caso em que o sistema **não sabe** se salvou (rede caiu, tempo esgotado, erro na hora de gravar). Para esses dois códigos ela passa dúvida onde não há dúvida: a pessoa pode ir conferir a planilha à procura de um exame que não existe, ou ficar com receio de reenviar. Na `LAB-FIX-006` (B-16) o mesmo problema foi resolvido só para `LOOKUP_FAILED` ("Nada foi salvo nesta tentativa…"); os outros dois ficaram de fora de propósito (D2) e viraram esta linha.

## Valor

A pessoa que recebe uma recusa antes da gravação passa a ler que nada foi salvo nesta tentativa e que deve esperar um pouco e enviar de novo, com o mesmo conforto que já existe para `LOOKUP_FAILED`. Os casos em que o sistema realmente não sabe (rede, tempo esgotado, resposta inválida, `SAVE_FAILED`, `INTERNAL`) continuam com a frase de dúvida, que é a verdadeira para eles.

## Levantamento (por leitura de código, árvore `cf57a70`, 2026-12-06)

### 1. A rota e cada resposta que ela devolve

Arquivo: `web/src/app/api/lab/pacientes/[petId]/exames-manuais/route.ts` (**o plano escreve `exames-manuais/route.ts:52-53` e `:64-69`; os números de linha estão defasados**: hoje a autorização é `:45-46` e a cota `:50-62`).

| # | Resposta | Status | Linha | Gravou algo antes? | Cai na mensagem de dúvida hoje? |
|---|---|---|---|---|---|
| 1 | `VALIDATION` (`petId` inválido) | 400 | `:42` | Não | Não (4xx, texto do servidor) |
| 2 | `UNAUTHENTICATED` / `FORBIDDEN` / `CLINIC_REQUIRED` | 401 / 403 | `:45-46` via `authorizationFailureJson` (`web/src/lib/server-api-response.ts:23-40`) | Não | Não |
| 3 | **`AUTHORIZATION_UNAVAILABLE`** | **503** | `:45-46`; origem em `web/src/lib/server-authorization.ts:74-83` (falha ao ler `profiles`) e `:208-218` (falha ao listar as clínicas ativas da pessoa) | **Não** (ver abaixo) | **Sim** |
| 4 | `CSRF_REJECTED` | 403 | `:48` e `:133-135` | Não | Não |
| 5 | `RATE_LIMITED` | 429 | `:51-56` | Só o contador de cota | Não |
| 6 | **`RATE_LIMIT_UNAVAILABLE`** | **503** | `:57-62` | **Não** (ver abaixo) | **Sim** |
| 7 | `PAYLOAD_TOO_LARGE` / `UNSUPPORTED_MEDIA_TYPE` / `VALIDATION` do corpo | 413 / 415 / 400 | `:65-67` e `:136-142` | Não | Não |
| 8 | `LOOKUP_FAILED` (paciente) | 503 | `:76-79` | Não | Sim, mas com o texto novo da B-16 |
| 9 | `PET_NOT_FOUND` | 404 | `:80-82` | Não | Não |
| 10 | `LOOKUP_FAILED` (tutor) | 503 | `:93-99` | Não | Sim, com o texto da B-16 |
| 11 | `createServiceClient()` e RPC `create_manual_lab_exam` (**única gravação do exame**) | — | `:110-118` | É a gravação | — |
| 12 | Erro da RPC: `IDEMPOTENCY_CONFLICT` 409, `PET_NOT_FOUND` 404, `PAYLOAD_TOO_LARGE` 413, `VALIDATION` 400, **`SAVE_FAILED` 503 (padrão)** | variável | `:120-125`; mapeamento em `web/src/lib/lab/lab-submission.ts:46-70` (`default` → 503 `SAVE_FAILED`) | Incerto para `SAVE_FAILED` | Só `SAVE_FAILED` (503) |
| 13 | Sucesso (`created` 201 / reenvio 200) | 201 / 200 | `:128-131` | Sim | Não é erro |
| 14 | `INTERNAL` (qualquer exceção não prevista) | 500 | `:143-144` | **Incerto** (a exceção pode vir antes ou depois da RPC) | Sim |

### 2. Confirmação: `AUTHORIZATION_UNAVAILABLE` e `RATE_LIMIT_UNAVAILABLE` saem antes de qualquer gravação

Caminho a caminho, lido no código (não executado contra banco):

- **`AUTHORIZATION_UNAVAILABLE`** (`route.ts:45-46`). `authorizeClinicalRoute` (`server-authorization.ts:200-237`) só faz leituras: `supabase.auth.getUser()` (`:59-62`), `select role from profiles` (`:68-72`), cookie da clínica ativa (`:207`) e `listActiveUserClinics` (`:208`). Nos dois pontos que devolvem o código (`:74-83` e `:209-218`) a única "escrita" é `recordSecurityEvent`, telemetria sem dado clínico (invariante 7). Nenhuma reserva de cota, auditoria nem RPC. A rota retorna na linha 46, antes de `assertSameOriginMutation` (`:48`), do contador (`:50`), do corpo (`:65`), do pet (`:69`) e do cliente de serviço (`:110`). O próprio comentário do helper confirma a ordem: "Deve ser chamado ANTES de CSRF, rate limit, cota, leitura do corpo e de qualquer cliente service role" (`server-authorization.ts:191-192`).
- **`RATE_LIMIT_UNAVAILABLE`** (`route.ts:57-62`). Vem de `consumeClinicalRateLimit` (`web/src/lib/server-rate-limit.ts:26-59`), que devolve `unavailable` quando a RPC `consume_clinical_rate_limit` dá erro, não devolve linha ou devolve `allowed` que não é booleano (`:33-43`). A RPC (`supabase/migrations/20261202120500_iter003_anonymous_rate_limit.sql:188-256`, versão vigente) **escreve só no contador** `private.clinical_rate_limit_windows` (`INSERT … ON CONFLICT DO UPDATE`, e uma limpeza aleatória de janelas antigas); não toca em laudo, paciente nem auditoria clínica. A rota retorna na linha 59-61, antes do corpo (`:65`), do pet (`:69`), do tutor (`:84`) e da RPC de gravação (`:111`).
- **Resultado: os dois saem antes de qualquer gravação de exame.** **Ressalva que a story registra para o `@po`:** "antes de qualquer gravação" vale para o **exame e dados clínicos**. No `RATE_LIMIT_UNAVAILABLE` o contador de cota pode ter sido incrementado (por exemplo, a função gravou e devolveu um formato inesperado), o que é invisível para a pessoa e não é dado clínico. O texto novo diz "nada foi salvo" no sentido do lançamento; ver D4.
- Os testes existentes já provam isso para a cota (`web/tests/unit/api-handlers-lab.test.ts:815-826`: `unavailable` → 503 `RATE_LIMIT_UNAVAILABLE`, `ctx.user.fromCalls('pets')` vazio e `assertNothingWritten`), mas **não existe teste da rota `exames-manuais` para `AUTHORIZATION_UNAVAILABLE`**: `api-handlers-lab.test.ts:669-686` cobre só 401 e 403, e o `AUTHORIZATION_UNAVAILABLE` testado em `:153-165` é da rota `active-clinic`. O texto novo passa a depender dessa afirmação, então esta story pede o teste (AC5).

### 3. A função que escolhe a mensagem e quem a chama

- `manualExamAmbiguousMessage(result: ClientMutationResult): string` em `web/src/lib/lab/manual-entry-input.ts:167-172`. Hoje: `result.code === 'LOOKUP_FAILED'` devolve o texto da B-16 (`:168-170`); **qualquer outro código** devolve o texto de dúvida (`:171`). O comentário `:156-166` registra que a escolha é "pelo código, nunca pelo status … nem pelo texto do servidor" e que "nesta tentativa" é obrigatório.
- Único chamador: `web/src/components/lab/ManualExamForm.tsx:191-195 (chamada em `:193`)`, dentro de `handleSubmit`: `isMutationOutcomeAmbiguous(result) ? manualExamAmbiguousMessage(result) : result.error ?? 'Não foi possível salvar o lançamento manual.'`. Import em `:9`. O resultado vai para `setErrorMessage` (`:192`); em erro o formulário **não** limpa os valores (`resetForm()` só depois de sucesso, `:199`; fixado por `web/tests/unit/guardrails/ui-e-textos.test.ts:666-680`), então "Os valores continuam no formulário" é verdadeiro.
- `isMutationOutcomeAmbiguous` (`web/src/lib/client-mutation.ts:100-107`) devolve verdadeiro para `TIMEOUT`, `NETWORK`, `INVALID_RESPONSE` ou **qualquer `status >= 500`**. Por isso os dois códigos 503 entram no ramo ambíguo e caem no texto de dúvida. Não muda nesta story.
- O código vem do corpo JSON da resposta: `client-mutation.ts:65` usa `data.code` se for texto, senão `REQUEST_FAILED`.

### 4. Estado atual reproduzido por execução

Teste descartável fora do repositório (`/tmp/claude-0/s/414586641564/scratchpad/sm-b38/repro.test.ts`, saída em `saida.txt`; comando `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --test`), chamando `isMutationOutcomeAmbiguous` e `manualExamAmbiguousMessage` com cada código:

| Entrada (`code`, `status`) | Ambíguo? | Texto devolvido hoje |
|---|---|---|
| `AUTHORIZATION_UNAVAILABLE`, 503 | sim | `Não foi possível confirmar o salvamento. Envie de novo: o mesmo lançamento não será duplicado.` |
| `RATE_LIMIT_UNAVAILABLE`, 503 | sim | idem |
| `LOOKUP_FAILED`, 503 | sim | `Nada foi salvo nesta tentativa: o sistema não conseguiu consultar o cadastro agora. Os valores continuam no formulário. Envie de novo: o mesmo lançamento não será duplicado.` |
| `SAVE_FAILED`, 503 | sim | texto de dúvida |
| `INTERNAL`, 500 | sim | texto de dúvida |
| `NETWORK` (sem status) | sim | texto de dúvida |
| `TIMEOUT` (sem status) | sim | texto de dúvida |
| `INVALID_RESPONSE`, 503 | sim | texto de dúvida |
| `REQUEST_FAILED`, 503 | sim | texto de dúvida |
| `UNAUTHENTICATED`, 401 | não | (texto do servidor) |
| `RATE_LIMITED`, 429 | não | (texto do servidor) |

### 5. Testes que fixam os textos hoje

Não há E2E que cite os textos (`grep` por "confirmar o salvamento" e "Nada foi salvo nesta" em `web/tests/e2e` não achou nada). Unitários:

| Onde | O que fixa |
|---|---|
| `web/tests/unit/lancamento-manual-mensagem-erro.test.ts:19-20` | Literais `NOVA` (B-16) e `ATUAL` (dúvida), escritos à mão |
| `:28-43` (tabela de 13 linhas), `:45-49` | **Linhas 8 e 9 (`:36-37`) travam `AUTHORIZATION_UNAVAILABLE` e `RATE_LIMIT_UNAVAILABLE` no `ATUAL`**: são as duas linhas que esta story muda de propósito |
| `:51-62` | AC1 da B-16: decide só pelo código, não pelo texto do servidor |
| `:85-146` | AC4 da B-16: cadeia real `requestJsonMutation` → `isMutationOutcomeAmbiguous` → função, para `LOOKUP_FAILED` (pet e tutor), `SAVE_FAILED`, tempo esgotado, rede, 503 não JSON e 409 |
| `:152-170` | AC3 da B-16: o formulário chama a função uma única vez, no ramo ambíguo, sem frase inline |
| `web/tests/unit/frontend-safety.test.ts:1137-1175` | `LOOKUP_FAILED` é ambíguo e a chave de idempotência é mantida até o sucesso (não muda) |
| `web/tests/unit/api-handlers-lab.test.ts:815-826` | Rota: cota `unavailable` → 503 `RATE_LIMIT_UNAVAILABLE`, nada lido nem escrito |
| `web/tests/unit/api-handlers-lab.test.ts:765-793` e `:795-813` | Rota: `LOOKUP_FAILED` e `SAVE_FAILED` (texto do servidor) |

### 6. Outros códigos "certamente nada salvo" que hoje caem na dúvida (perguntas para o `@po`, escopo não ampliado)

Percorri todas as respostas da rota (tabela do item 1). Fora os dois desta story e `LOOKUP_FAILED`:

- **Nenhum outro 503 com código próprio**: os únicos 503 da rota são `AUTHORIZATION_UNAVAILABLE`, `RATE_LIMIT_UNAVAILABLE`, `LOOKUP_FAILED` e `SAVE_FAILED`.
- **`SAVE_FAILED` (503)** e **`INTERNAL` (500)** podem esconder casos de "nada salvo" (RPC que falha e desfaz, exceção antes de `createServiceClient()` em `:110` ou antes da RPC), mas a rota não distingue, e a rede pode cair depois do commit. **Ficam como estão** (o critério do plano manda manter). Só uma separação no servidor (códigos distintos antes e depois da RPC) mudaria isso, e é outra story. Pergunta D5.
- `proxy.ts` e a camada de hospedagem não emitem esses dois códigos (`grep` em `web/src`: os dois aparecem só nas rotas e em `server-authorization.ts`/`server-rate-limit.ts`). Um 503 vindo de proxy ou CDN sem corpo JSON válido vira `INVALID_RESPONSE`, e um 503 JSON sem `code` vira `REQUEST_FAILED`; os dois continuam com o texto de dúvida (linhas 6 e 10 da tabela de hoje).

## Comportamento esperado

`manualExamAmbiguousMessage` passa a escolher, **só pelo código** (igualdade exata, como já faz para `LOOKUP_FAILED`), entre três famílias de texto: o da B-16 (`LOOKUP_FAILED`, inalterado), o novo para `AUTHORIZATION_UNAVAILABLE` e `RATE_LIMIT_UNAVAILABLE`, e o de dúvida para todo o resto. O texto do servidor e o status continuam fora da escolha. `isMutationOutcomeAmbiguous`, a rota e o formulário **não mudam**.

### Proposta de texto (para o `@po` escolher: D1)

Todas dizem que nada foi salvo **nesta tentativa** (obrigatório, pela mesma razão da B-16: uma tentativa anterior com a mesma chave pode ter gravado; o reenvio não duplica, a RPC devolve o mesmo exame ou 409), pedem para aguardar e reenviar e usam o mesmo fecho do texto da B-16.

**Alternativa A (dois textos, cada um nomeia a causa; recomendada pelo `@sm`):**

- `AUTHORIZATION_UNAVAILABLE`: `Nada foi salvo nesta tentativa: o sistema não conseguiu confirmar a sua permissão agora. Os valores continuam no formulário. Aguarde um pouco e envie de novo: o mesmo lançamento não será duplicado.`
- `RATE_LIMIT_UNAVAILABLE`: `Nada foi salvo nesta tentativa: o sistema não conseguiu verificar o limite de lançamentos agora. Os valores continuam no formulário. Aguarde um pouco e envie de novo: o mesmo lançamento não será duplicado.`

Por que a recomendo: mesma estrutura do texto da B-16 (que também nomeia a causa), a pessoa que ligar para o suporte diz qual foi a falha, e as duas causas são diferentes (permissão x contador). Custo: um ramo a mais na função e uma linha a mais na tabela de testes.

**Alternativa B (um texto só, nomeia "uma verificação"):**

`Nada foi salvo nesta tentativa: o sistema não conseguiu concluir uma verificação de segurança agora. Os valores continuam no formulário. Aguarde um pouco e envie de novo: o mesmo lançamento não será duplicado.`

Menor, um ramo só. "Verificação de segurança" é genérico e um pouco vago; a pessoa não sabe qual.

**Alternativa C (um texto só, sem causa):**

`Nada foi salvo nesta tentativa. Os valores continuam no formulário. Aguarde alguns instantes e envie de novo: o mesmo lançamento não será duplicado.`

O mais curto e sem jargão; perde a pista da causa e fica menos parecido com o texto da B-16.

Nota de coerência com a B-16: o texto da B-16 diz "Envie de novo", sem pedir espera, porque a falha de consulta do cadastro costuma passar rápido; aqui o plano manda pedir para aguardar, porque autorização e contador indisponíveis tendem a durar alguns segundos. Nenhum texto promete prazo.

### Controles: textos que NÃO mudam (literais de hoje, a citar nos testes escritos à mão)

- **Texto de dúvida (ATUAL)**, para `SAVE_FAILED` 503, `INTERNAL` 500, `NETWORK`, `TIMEOUT`, `INVALID_RESPONSE` (503 e 201), `REQUEST_FAILED` 503 e qualquer código desconhecido (inclui `lookup_failed` em minúsculas, `LOOKUP_FAILED_PARTIAL`, `LOOKUP`): `Não foi possível confirmar o salvamento. Envie de novo: o mesmo lançamento não será duplicado.`
- **Texto da B-16 (NOVA)**, para `LOOKUP_FAILED` 503: `Nada foi salvo nesta tentativa: o sistema não conseguiu consultar o cadastro agora. Os valores continuam no formulário. Envie de novo: o mesmo lançamento não será duplicado.`
- Casos não ambíguos (401, 403, 404, 409, 413, 429, 400) continuam mostrando o texto do servidor (`ManualExamForm.tsx:192-194`).

## Critérios de Aceitação

1. **AC1 (texto novo por código):** `manualExamAmbiguousMessage({ ok: false, code: 'AUTHORIZATION_UNAVAILABLE', status: 503 })` e `manualExamAmbiguousMessage({ ok: false, code: 'RATE_LIMIT_UNAVAILABLE', status: 503 })` devolvem o(s) texto(s) escolhidos pelo `@po` em D1, escritos **à mão** no teste (não importados do código), cada um contendo "Nada foi salvo nesta tentativa", "Os valores continuam no formulário" e o pedido de aguardar antes de reenviar.
2. **AC2 (decide só pelo código):** com o mesmo código, a mensagem não muda se o status for 500 ou ausente, nem muda se o `error` do servidor for outro texto; com outro código e `error: 'Nada foi salvo…'` do servidor, a mensagem continua a de dúvida (mesmo padrão do AC1 da B-16). Igualdade exata: `authorization_unavailable` (minúsculas), `AUTHORIZATION_UNAVAILABLE_X` e `RATE_LIMIT` seguem com o texto de dúvida.
3. **AC3 (controles inalterados, tabela escrita à mão):** a tabela de `web/tests/unit/lancamento-manual-mensagem-erro.test.ts:28-43` mantém **todas** as linhas e só as linhas 8 e 9 trocam o esperado de `ATUAL` para o texto novo; continuam com `ATUAL`: `SAVE_FAILED` 503, `INTERNAL` 500, `TIMEOUT`, `NETWORK`, `INVALID_RESPONSE` 503 e 201, `REQUEST_FAILED` 503 e as três linhas de igualdade exata de `LOOKUP_FAILED`; `LOOKUP_FAILED` 503 continua com `NOVA` (texto da B-16 idêntico, comparado por igualdade com o literal acima).
4. **AC4 (cadeia real com o cliente HTTP):** como nas linhas `:85-138` do teste atual, com `requestJsonMutation` + `isMutationOutcomeAmbiguous` + função: resposta 503 com corpo `{ ok: false, error: 'Nao foi possivel validar a autorizacao', code: 'AUTHORIZATION_UNAVAILABLE' }` (texto do servidor de `server-api-response.ts:34`, sem acento) e 503 com `{ …, error: 'Não foi possível validar o limite de lançamento.', code: 'RATE_LIMIT_UNAVAILABLE' }` (`route.ts:59`) resultam no texto novo; **503 com corpo HTML (`INVALID_RESPONSE`) e 503 JSON sem `code` (`REQUEST_FAILED`)** continuam com o texto de dúvida (risco do proxy/CDN); `SAVE_FAILED`, tempo esgotado (`AbortError`), rede (`TypeError`) e `LOOKUP_FAILED` (pet e tutor) continuam como hoje.
5. **AC5 (prova de rota: autorização indisponível não grava):** teste novo em `web/tests/unit/api-handlers-lab.test.ts` (ao lado de `:669-686` e `:815-826`) para `POST exames-manuais` com falha do banco ao ler `profiles` e, em outro caso, `clinic_memberships`: responde 503 com `code: 'AUTHORIZATION_UNAVAILABLE'`, `ctx.rateLimitCalls()` vazio, nenhuma leitura de `pets` e `assertNothingWritten(ctx)`. É a prova de que o texto "nada foi salvo" é verdadeiro para esse código; o `@dev` usa o mesmo padrão de `tableErrors` de `:153-165` (**não conferi** se o harness aceita falha de `profiles` por `tableErrors`; se não aceitar, usar o que o harness oferecer e registrar). O caso de cota já existe (`:815-826`) e não é duplicado.
6. **AC6 (formulário e rota intocados):** o guardrail de fonte do formulário (`lancamento-manual-mensagem-erro.test.ts:152-170`) passa sem edição; `git diff` não toca `ManualExamForm.tsx`, `client-mutation.ts`, a rota `exames-manuais/route.ts`, `server-authorization.ts`, `server-rate-limit.ts`, `supabase/` nem `web/tests/e2e/`. O texto e o comentário de `manualExamAmbiguousMessage` são atualizados (o comentário de `:156-166` hoje diz "só `LOOKUP_FAILED` diz que nada foi salvo").
7. **AC7 (mutações mortas, registro no Dev Agent Record):** cada mutação da seção "Mutações a matar" derruba pelo menos um teste; mutação que sobreviver vira teste novo ou é declarada equivalente. Cada uma é desfeita antes da próxima e `git status --short` é conferido.
8. **AC8 (falha antes, passa depois):** o `@dev` registra a saída de `npm test` com os testes novos e a tabela editada **falhando** contra a função sem a mudança (linhas 8 e 9, AC1, AC4) e **passando** depois.
9. **AC9 (gate de saída):** da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes; piso de cobertura de `web/tests/coverage-floor.json` respeitado (a mudança fica em `src/lib/lab/manual-entry-input.ts`, escopo `src/lib/**`; todo ramo novo tem teste que o executa).
10. **AC10 (sem PII):** testes só com dados sintéticos (UUIDs de teste, "Pet Sintetico"); os textos novos não ecoam nome, valor lançado nem identificador; nenhum log novo.
11. **AC11 (prova em navegador, do dono):** o texto novo não foi visto no navegador pelo `@dev` nem pelo `@qa`; fica com o dono junto da A-09, **como na B-16 (AC8 da `LAB-FIX-006`)**. Forçar `AUTHORIZATION_UNAVAILABLE` ou `RATE_LIMIT_UNAVAILABLE` em produção não é possível sem derrubar o banco; o dono confere por leitura do texto no código ou em ambiente de teste. Declarado como pendência, não como falha da story.

## Tarefas

- [ ] **1. Decisão D1.** Esperar o `@po` fixar o texto (Alternativa A, B, C ou outro) e os literais finais.
- [ ] **2. Função.** `web/src/lib/lab/manual-entry-input.ts:167-172`: acrescentar os ramos por igualdade exata de código, na ordem `LOOKUP_FAILED`, `AUTHORIZATION_UNAVAILABLE`, `RATE_LIMIT_UNAVAILABLE`, padrão; atualizar o comentário de `:156-166` (AC1, AC2, AC6).
- [ ] **3. Tabela e testes da função.** Em `web/tests/unit/lancamento-manual-mensagem-erro.test.ts`: constantes novas escritas à mão ao lado de `NOVA` e `ATUAL` (`:19-20`); linhas 8 e 9 da tabela trocam o esperado; linhas novas de igualdade exata (`authorization_unavailable`, `AUTHORIZATION_UNAVAILABLE_X`, `rate_limit_unavailable`, `RATE_LIMIT`); teste de "decide só pelo código" para os dois códigos novos; cabeçalho do arquivo (`:1-5`) atualizado (AC1 a AC3).
- [ ] **4. Cadeia real.** Testes novos do AC4 no mesmo arquivo, no padrão de `:85-138` (503 `AUTHORIZATION_UNAVAILABLE`, 503 `RATE_LIMIT_UNAVAILABLE`, 503 HTML, 503 JSON sem `code`).
- [ ] **5. Prova de rota.** Teste de `POST exames-manuais` com `AUTHORIZATION_UNAVAILABLE` em `web/tests/unit/api-handlers-lab.test.ts` (AC5).
- [ ] **6. Falha antes, passa depois** (AC8) e **mutações** (AC7), registradas no Dev Agent Record.
- [ ] **7. Gate** (AC9): `npm run lint`, `npm run typecheck`, `npm test`, da raiz; conferir o piso de cobertura.
- [ ] **8. Story.** Marcar checkboxes, File List, Change Log; o `@qa` registra no gate o AC11 como pendência do dono.

## Mutações a matar (`@dev` e `@qa`)

| # | Mutação | Teste que deve cair |
|---|---|---|
| M1 | Remover o ramo de `AUTHORIZATION_UNAVAILABLE` (volta ao texto de dúvida) | linha 8 da tabela, AC1, AC4 |
| M2 | Remover o ramo de `RATE_LIMIT_UNAVAILABLE` | linha 9, AC1, AC4 |
| M3 | Trocar os dois textos novos entre si (se D1 = Alternativa A) | AC1 (texto escrito à mão por código) |
| M4 | Decidir por `status === 503` em vez do código | `SAVE_FAILED` 503, `INVALID_RESPONSE` 503 e `REQUEST_FAILED` 503 recebem o texto novo: linhas 2, 6 e 10, AC4 |
| M5 | Decidir por `status >= 500` | `INTERNAL` 500 e os de M4 |
| M6 | Decidir por `result.error` contendo "autoriza"/"limite" ou "Nada foi salvo" | AC2 (texto do servidor não decide) |
| M7 | Trocar `===` por `includes`/`startsWith`/comparação sem diferenciar maiúsculas | linhas de igualdade exata (`authorization_unavailable`, `AUTHORIZATION_UNAVAILABLE_X`, `RATE_LIMIT`) |
| M8 | Dar o texto novo a `TIMEOUT` e `NETWORK` | linhas 4 e 5, AC4 (rede e tempo esgotado) |
| M9 | Dar o texto novo a `SAVE_FAILED` ou `INTERNAL` | linhas 2 e 3, AC4 |
| M10 | Mudar o texto da B-16 (`LOOKUP_FAILED`) ou fazer `LOOKUP_FAILED` cair no novo | linha 1, AC4 |
| M11 | Tirar "nesta tentativa", "Os valores continuam no formulário" ou o pedido de aguardar do texto novo | AC1 (texto exato) |
| M12 | Deixar o ramo `LOOKUP_FAILED` fora e usar um `switch` sem `default` (retorno `undefined`) | todas as linhas de `ATUAL` |
| M13 | Na rota: chamar a RPC de gravação antes da autorização (mutação de teste do AC5, só em cópia) | AC5 (`assertNothingWritten`) |
| M14 | No formulário: mostrar `result.error` no ramo ambíguo, ou chamar a função fora do ramo ambíguo | guardrail de fonte `:152-170` |

## Riscos

1. **503 de proxy ou CDN sem `code`** (hospedagem fora do ar, gateway): vira `INVALID_RESPONSE` (corpo não JSON) ou `REQUEST_FAILED` (JSON sem `code`) e **deve continuar ambíguo**: nesse caso o sistema não sabe se o pedido chegou à rota. A escolha pelo código exato garante isso; o AC4 trava os dois cenários. Risco residual: um intermediário que devolva JSON com `code: 'AUTHORIZATION_UNAVAILABLE'` forjado não existe no repositório (`proxy.ts` não emite o código); não conferi a configuração da hospedagem.
2. **Tentativa anterior incerta:** se um envio anterior deu tempo esgotado (talvez gravou) e o reenvio vem com `AUTHORIZATION_UNAVAILABLE`, o servidor garante só que **esta** requisição não gravou. Por isso "nesta tentativa" é obrigatório; não é permitido encurtar o texto para "Nada foi salvo." (M11). O reenvio não duplica (RPC idempotente pela chave; lido no SQL na B-16, não executado em banco). Exceção que já existia: recarregar a página troca a chave.
3. **"Nada foi salvo" e o contador de cota:** o contador pode ter sido incrementado (item 2 do Levantamento). Não é dado clínico nem visível; D4 pede confirmação do `@po`.
4. **Texto de dois sentidos para o mesmo conforto:** o pedido de "aguardar" é novo em relação à B-16. Se a indisponibilidade durar, a pessoa reenviará e verá o mesmo texto; não há contagem nem `Retry-After` (o 503 não manda o cabeçalho). Aceito, fora de escopo.
5. **Coluna do plano defasada:** os números de linha da B-38 (`:52-53`, `:64-69`) já não batem com a rota atual (`:45-46`, `:57-62`). Esta story usa os atuais; o `@po` pode atualizar a linha do plano.
6. **Acoplamento de teste ao texto:** cada alteração de redação futura exige editar o literal escrito à mão (intencional, lição do TEST-005).
7. **Outras telas com `AUTHORIZATION_UNAVAILABLE`:** `getMutationErrorCopy` (`client-mutation.ts:109-143`, formulários de tutor e paciente) tem mensagem própria para o mesmo código, mas no ramo ambíguo antes dele; é outro formulário e não é tocado aqui (ver "Fora de escopo").

## Decisões abertas para o @po

- **D1 — Texto.** Alternativa A (dois textos), B (um texto "verificação de segurança") ou C (um texto sem causa)? O `@sm` recomenda **A**. Fixar também se o pedido deve dizer "Aguarde um pouco" (proposto) ou "Aguarde alguns instantes".
- **D2 — Um texto ou dois.** Se não for A, qual dos dois códigos usa qual texto compartilhado? Na B ou C os dois códigos dividem o mesmo ramo.
- **D3 — "Aguarde" no texto.** A B-16 não pede espera; o plano desta linha pede. Confirmar que a diferença entre os dois textos é aceitável, ou se `LOOKUP_FAILED` (B-16) deve ganhar o pedido de espera em outra linha (fora desta story; mexeria no texto que o dono ainda vai conferir na A-09).
- **D4 — "Nada foi salvo" com cota.** Confirmar que "nada foi salvo" se refere ao lançamento do exame e que o incremento do contador de cota (`private.clinical_rate_limit_windows`) em `RATE_LIMIT_UNAVAILABLE` não obriga a uma redação mais cautelosa.
- **D5 — Outros códigos.** Pergunta, sem ampliar escopo: `SAVE_FAILED` (503) e `INTERNAL` (500) podem esconder "nada salvo" (exceção antes de `createServiceClient()`, RPC que desfaz), mas a rota não distingue antes e depois da RPC. Abrir linha futura para a rota devolver códigos distintos, ou manter a dúvida? O `@sm` recomenda **manter** (o critério do plano manda manter e a prova exigiria mexer na rota).
- **D6 — AC5.** Aceitar o teste de rota novo para `AUTHORIZATION_UNAVAILABLE` dentro desta story (recomendado, porque o texto depende dessa afirmação e hoje não há prova na rota) ou tirar para uma linha própria?

## Fora de escopo

- Mudar a rota `exames-manuais`, `server-authorization.ts`, `server-rate-limit.ts`, `client-mutation.ts`, `isMutationOutcomeAmbiguous` ou o formulário.
- Mudar o texto de `LOOKUP_FAILED` (B-16), o texto de dúvida ou os textos do servidor (sem acento nas rotas).
- Códigos distintos para antes e depois da RPC em `SAVE_FAILED` e `INTERNAL` (D5).
- `Retry-After` nas respostas 503, contagem regressiva ou reenvio automático.
- Mensagens dos formulários de tutor e paciente (`getMutationErrorCopy`).
- Banco, migration, E2E, qualquer prova em navegador (AC11, do dono).

## File List (prevista)

| Arquivo | Mudança |
|---|---|
| `docs/stories/LAB-FIX-013.lancamento-manual-mensagem-propria-para-autorizacao-e-cota-indisponiveis.md` | Esta story (`@sm`, `@po`; `@dev`: tarefas, File List, Dev Agent Record, Change Log, status) |
| `web/src/lib/lab/manual-entry-input.ts` | (`@dev`) `manualExamAmbiguousMessage` com os ramos novos; comentário atualizado |
| `web/tests/unit/lancamento-manual-mensagem-erro.test.ts` | (`@dev`) constantes novas, linhas 8 e 9 trocadas, linhas de igualdade exata, cadeia real com o cliente HTTP |
| `web/tests/unit/api-handlers-lab.test.ts` | (`@dev`) teste de `POST exames-manuais` com `AUTHORIZATION_UNAVAILABLE` (AC5) |
| `docs/qa/gates/LAB-FIX-013-*.yml` | (`@qa`) gate; AC11 como pendência do dono |
| `docs/plano-conclusao-2026-12.md` | (`@po`/`@devops`, depois da decisão e do merge) linha B-38; não tocado pelo `@dev` |

Não tocados: `web/src/components/lab/ManualExamForm.tsx`, `web/src/lib/client-mutation.ts`, `web/src/app/api/lab/pacientes/[petId]/exames-manuais/route.ts`, `web/src/lib/server-authorization.ts`, `web/src/lib/server-rate-limit.ts`, `supabase/`, `web/tests/e2e/`, `web/tests/coverage-floor.json`.

## Limites de verificação (declarados)

- Tudo por leitura de código e pela execução isolada de `manualExamAmbiguousMessage` e `isMutationOutcomeAmbiguous`; nada contra banco real. A afirmação "o reenvio com a mesma chave não duplica" vem do SQL lido na `LAB-FIX-006`, não executado aqui.
- Não conferi: se o harness de `web/tests/unit/support/route-test-harness.ts` aceita falha de `profiles` por `tableErrors` (AC5); a configuração da hospedagem (se algum intermediário devolve corpo JSON com esses códigos); a suíte completa e a cobertura (a story não implementa código).
- Prova em navegador: não feita (AC11).

## Change Log

| Data | Autor | Mudança |
|---|---|---|
| 2026-12-06 | `@sm` (River) | Rascunho (Draft) a partir da linha B-38 do plano e da D2 da `LAB-FIX-006`. Levantamento por leitura de código em `cf57a70`; estado atual reproduzido por execução isolada. Aguarda `@po`. |
