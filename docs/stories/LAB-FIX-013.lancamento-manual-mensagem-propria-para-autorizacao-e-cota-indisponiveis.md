# LAB-FIX-013 — Lançamento manual: mensagem própria quando a autorização ou a cota estão indisponíveis (nada foi salvo)

**Status:** Done (2026-12-07; mesclada pelo PR #78, merge `b5579ad`; gate do `@qa` PASS na reconferência; CI do PR: run `47726927285` (`pull_request`, cabeça `a430b68`, tentativa 1): 12 jobs success e 1 skipped, sem repetição de teste; "Quality Gates" com 1262 testes, `src/lib/**` 94.10%, 93.34% e 94.11% contra o piso 93/92/92 e `src/app/api/**` 91.97%, 86.58% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 178 passed e 4 skipped; "E2E Smoke" 3 passed em cada um dos três navegadores. Falta o dono conferir o texto no navegador, AC11.)
**Tipo:** correção de mensagem (SDC) · **Data:** 2026-12-06 · **Validação:** GO 9/10 (`@po`, 2026-12-06; ver "Validação do @po" e "Decisões do @po")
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
| 3 | **`AUTHORIZATION_UNAVAILABLE`** | **503** | `:45-46`; origem em `web/src/lib/server-authorization.ts:74-83` (falha ao ler `profiles`) e `:208-218` (falha ao listar as clínicas ativas da pessoa: leitura de `clinic_memberships` ou de `clinics`, `web/src/lib/server-clinic-context.ts:126-134` e `:138-144`; terceira origem acrescentada pelo `@po`) | **Não** (ver abaixo) | **Sim** |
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

> **Decidido pelo `@po` (D1 a D3):** Alternativa A, com um ajuste ("sua permissão" em vez de "a sua permissão"). Literais finais nos AC1 e em "Decisões do @po". As alternativas abaixo ficam como registro.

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

1. **AC1 (texto novo por código, literais finais do `@po`):** comparação por igualdade estrita (`assert.strictEqual`) com as constantes escritas **à mão** no teste (não importadas do código):
   - `manualExamAmbiguousMessage({ ok: false, code: 'AUTHORIZATION_UNAVAILABLE', status: 503 })` devolve exatamente
     `Nada foi salvo nesta tentativa: o sistema não conseguiu confirmar sua permissão agora. Os valores continuam no formulário. Aguarde um pouco e envie de novo: o mesmo lançamento não será duplicado.`
   - `manualExamAmbiguousMessage({ ok: false, code: 'RATE_LIMIT_UNAVAILABLE', status: 503 })` devolve exatamente
     `Nada foi salvo nesta tentativa: o sistema não conseguiu verificar o limite de lançamentos agora. Os valores continuam no formulário. Aguarde um pouco e envie de novo: o mesmo lançamento não será duplicado.`
   - Os dois textos são diferentes entre si (M3) e diferentes do texto da B-16 e do texto de dúvida.
2. **AC2 (decide só pelo código):** com o mesmo código, a mensagem não muda se o status for 500 ou ausente, nem muda se o `error` do servidor for outro texto (por exemplo `Nao foi possivel validar a autorizacao` e `Não foi possível validar o limite de lançamento.`); com outro código (`SAVE_FAILED`, `INTERNAL`) e `error` do servidor contendo "autorizacao", "limite" ou "Nada foi salvo", a mensagem continua a de dúvida (mesmo padrão do AC1 da B-16). Igualdade exata: `authorization_unavailable` e `rate_limit_unavailable` (minúsculas), `AUTHORIZATION_UNAVAILABLE_X`, `RATE_LIMIT_UNAVAILABLE_X`, `AUTHORIZATION` e `RATE_LIMIT` seguem com o texto de dúvida; `RATE_LIMITED` não chega à função pelo formulário (429 não é ambíguo), mas, chamada direto, também devolve o texto de dúvida.
3. **AC3 (controles inalterados, tabela escrita à mão):** a tabela de `web/tests/unit/lancamento-manual-mensagem-erro.test.ts:28-43` mantém **todas** as linhas e só as linhas 8 e 9 trocam o esperado de `ATUAL` para o texto novo; continuam com `ATUAL`: `SAVE_FAILED` 503, `INTERNAL` 500, `TIMEOUT`, `NETWORK`, `INVALID_RESPONSE` 503 e 201, `REQUEST_FAILED` 503 e as três linhas de igualdade exata de `LOOKUP_FAILED`; `LOOKUP_FAILED` 503 continua com `NOVA` (texto da B-16 idêntico, comparado por igualdade com o literal acima).
4. **AC4 (cadeia real com o cliente HTTP):** como nas linhas `:85-138` do teste atual, com `requestJsonMutation` + `isMutationOutcomeAmbiguous` + função: resposta 503 com corpo `{ ok: false, error: 'Nao foi possivel validar a autorizacao', code: 'AUTHORIZATION_UNAVAILABLE' }` (texto do servidor de `server-api-response.ts:34`, sem acento) e 503 com `{ …, error: 'Não foi possível validar o limite de lançamento.', code: 'RATE_LIMIT_UNAVAILABLE' }` (`route.ts:59`) resultam, cada um, no seu texto novo do AC1; **503 com corpo HTML (`INVALID_RESPONSE`), 503 JSON sem `code` (`REQUEST_FAILED`) e 502 JSON sem `code` (`REQUEST_FAILED`)** continuam com o texto de dúvida (risco do proxy/CDN, D5); `SAVE_FAILED`, `INTERNAL` 500, tempo esgotado (`AbortError`), rede (`TypeError`) e `LOOKUP_FAILED` (pet e tutor) continuam como hoje.
5. **AC5 (prova de rota: autorização indisponível não grava; D6):** teste novo em `web/tests/unit/api-handlers-lab.test.ts` (ao lado de `:669-686` e `:815-826`) para `POST exames-manuais`, um caso por origem da falha, **`profiles`, `clinic_memberships` e `clinics`** (`tableErrors: { [tabela]: sentinelError() }`, com `resetRouteTestState()` entre os casos, como em `:153-170`): responde 503 com `code: 'AUTHORIZATION_UNAVAILABLE'`; `assertNoInternalDetail` no corpo; `ctx.rateLimitCalls()` vazio; nenhuma leitura de `pets` nem de `tutores` (`ctx.user.fromCalls(...)` vazio); `assertNothingWritten(ctx)`; evento `authorization_unavailable` registrado (`hasEvent`). **Conferido pelo `@po`:** o harness atual já permite (`route-test-harness.ts:183,214` repassa `tableErrors` ao cliente do usuário; `fake-supabase.ts:87` aplica o erro por tabela); um teste descartável com exatamente essas asserções passou nas três origens e o controle (erro só em `tutores`) falhou, como devia. Nenhuma mudança no harness é necessária. O caso de cota já existe (`:815-826`) e não é duplicado.
6. **AC6 (formulário e rota intocados):** o guardrail de fonte do formulário (`lancamento-manual-mensagem-erro.test.ts:152-170`) passa sem edição; `git diff` não toca `ManualExamForm.tsx`, `client-mutation.ts`, a rota `exames-manuais/route.ts`, `server-authorization.ts`, `server-rate-limit.ts`, `supabase/` nem `web/tests/e2e/`. O texto e o comentário de `manualExamAmbiguousMessage` são atualizados (o comentário de `:156-166` hoje diz "só `LOOKUP_FAILED` diz que nada foi salvo").
7. **AC7 (mutações mortas, registro no Dev Agent Record):** cada mutação da seção "Mutações a matar" derruba pelo menos um teste; mutação que sobreviver vira teste novo ou é declarada equivalente. Cada uma é desfeita antes da próxima e `git status --short` é conferido.
8. **AC8 (falha antes, passa depois):** o `@dev` registra a saída de `npm test` com os testes novos e a tabela editada **falhando** contra a função sem a mudança (linhas 8 e 9, AC1, AC4) e **passando** depois.
9. **AC9 (gate de saída):** da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes; piso de cobertura de `web/tests/coverage-floor.json` respeitado (a mudança fica em `src/lib/lab/manual-entry-input.ts`, escopo `src/lib/**`; todo ramo novo tem teste que o executa).
10. **AC10 (sem PII):** testes só com dados sintéticos (UUIDs de teste, "Pet Sintetico"); os textos novos não ecoam nome, valor lançado nem identificador; nenhum log novo.
11. **AC11 (prova em navegador, do dono):** o texto novo não foi visto no navegador pelo `@dev` nem pelo `@qa`; fica com o dono junto da A-09, **como na B-16 (AC8 da `LAB-FIX-006`)**. Forçar `AUTHORIZATION_UNAVAILABLE` ou `RATE_LIMIT_UNAVAILABLE` em produção não é possível sem derrubar o banco; o dono confere por leitura do texto no código ou em ambiente de teste. Declarado como pendência, não como falha da story.

## Tarefas

- [x] **1. Decisão D1.** Fixada pelo `@po` (Alternativa A ajustada; literais no AC1).
- [x] **2. Função.** `web/src/lib/lab/manual-entry-input.ts:167-172`: acrescentar os ramos por igualdade exata de código, na ordem `LOOKUP_FAILED`, `AUTHORIZATION_UNAVAILABLE`, `RATE_LIMIT_UNAVAILABLE`, padrão; atualizar o comentário de `:156-166` (AC1, AC2, AC6).
- [x] **3. Tabela e testes da função.** Em `web/tests/unit/lancamento-manual-mensagem-erro.test.ts`: constantes novas escritas à mão ao lado de `NOVA` e `ATUAL` (`:19-20`); linhas 8 e 9 da tabela trocam o esperado; linhas novas de igualdade exata (as seis do AC2); teste de "decide só pelo código" para os dois códigos novos; cabeçalho do arquivo (`:1-5`) e comentário da tabela (`:25`, "10 linhas") atualizados (AC1 a AC3).
- [x] **4. Cadeia real.** Testes novos do AC4 no mesmo arquivo, no padrão de `:85-138` (503 `AUTHORIZATION_UNAVAILABLE`, 503 `RATE_LIMIT_UNAVAILABLE`, 503 HTML, 503 JSON sem `code`, 502 JSON sem `code`).
- [x] **5. Prova de rota.** Teste de `POST exames-manuais` com `AUTHORIZATION_UNAVAILABLE` nas três origens (`profiles`, `clinic_memberships`, `clinics`) em `web/tests/unit/api-handlers-lab.test.ts` (AC5). Como o teste prova uma afirmação que já é verdadeira, ele passa antes e depois; o AC8 não se aplica a ele, e a prova de que morde é a M13.
- [x] **6. Falha antes, passa depois** (AC8) e **mutações** (AC7), registradas no Dev Agent Record.
- [x] **7. Gate** (AC9): `npm run lint`, `npm run typecheck`, `npm test`, da raiz; conferir o piso de cobertura.
- [x] **8. Story.** Marcar checkboxes, File List, Change Log; o `@qa` registra no gate o AC11 como pendência do dono. (`@dev`: checkboxes, File List, Dev Agent Record e Change Log feitos; o registro do AC11 no gate fica com o `@qa`.)

## Mutações a matar (`@dev` e `@qa`)

| # | Mutação | Teste que deve cair |
|---|---|---|
| M1 | Remover o ramo de `AUTHORIZATION_UNAVAILABLE` (volta ao texto de dúvida) | linha 8 da tabela, AC1, AC4 |
| M2 | Remover o ramo de `RATE_LIMIT_UNAVAILABLE` | linha 9, AC1, AC4 |
| M3 | Trocar os dois textos novos entre si, ou dar o mesmo texto aos dois códigos | AC1 (texto escrito à mão por código) |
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
| M15 | Na rota (só em cópia): chamar `consumeClinicalRateLimit` antes de `authorizeClinicalRoute` | AC5 (`ctx.rateLimitCalls()` vazio) |
| M16 | Na rota (só em cópia): inserir uma leitura de `pets` (por exemplo `supabase.from('pets').select('id').eq('id', petId).maybeSingle()`) antes de `authorizeClinicalRoute` | AC5 (nenhuma leitura de `pets`) |
| M17 | Trocar `RATE_LIMIT_UNAVAILABLE` por `RATE_LIMITED` na condição do ramo da cota | linha 9, AC1, AC4 (`RATE_LIMIT_UNAVAILABLE` volta ao texto de dúvida) e AC2 (`RATE_LIMITED` chamado direto) |

Mutações da rota (M13, M15, M16) são feitas em cópia de trabalho e desfeitas antes da próxima; nenhuma entra no diff (AC6).

## Riscos

1. **503 de proxy ou CDN sem `code`** (hospedagem fora do ar, gateway): vira `INVALID_RESPONSE` (corpo não JSON) ou `REQUEST_FAILED` (JSON sem `code`) e **deve continuar ambíguo**: nesse caso o sistema não sabe se o pedido chegou à rota. A escolha pelo código exato garante isso; o AC4 trava os cenários. Risco residual: um intermediário que devolva JSON com `code: 'AUTHORIZATION_UNAVAILABLE'` forjado não existe no repositório (`proxy.ts` não emite o código; julgamento completo em "Validação do @po", item "Risco de outra camada"); a configuração da hospedagem fora do repositório não foi conferida.
2. **Tentativa anterior incerta:** se um envio anterior deu tempo esgotado (talvez gravou) e o reenvio vem com `AUTHORIZATION_UNAVAILABLE`, o servidor garante só que **esta** requisição não gravou. Por isso "nesta tentativa" é obrigatório; não é permitido encurtar o texto para "Nada foi salvo." (M11). O reenvio não duplica (RPC idempotente pela chave; lido no SQL na B-16, não executado em banco). Exceção que já existia: recarregar a página troca a chave.
3. **"Nada foi salvo" e o contador de cota:** o contador pode ter sido incrementado (item 2 do Levantamento). Não é dado clínico nem visível; D4 pede confirmação do `@po`.
4. **Texto de dois sentidos para o mesmo conforto:** o pedido de "aguardar" é novo em relação à B-16. Se a indisponibilidade durar, a pessoa reenviará e verá o mesmo texto; não há contagem nem `Retry-After` (o 503 não manda o cabeçalho). Aceito, fora de escopo.
5. **Coluna do plano defasada:** os números de linha da B-38 (`:52-53`, `:64-69`) já não batem com a rota atual (`:45-46`, `:57-62`). Esta story usa os atuais; o `@po` pode atualizar a linha do plano.
6. **Acoplamento de teste ao texto:** cada alteração de redação futura exige editar o literal escrito à mão (intencional, lição do TEST-005).
7. **Outras telas com `AUTHORIZATION_UNAVAILABLE`:** `getMutationErrorCopy` (`client-mutation.ts:109-143`, formulários de tutor e paciente) tem mensagem própria para o mesmo código, mas no ramo ambíguo antes dele; é outro formulário e não é tocado aqui (ver "Fora de escopo").

## Decisões abertas para o @po (propostas do `@sm`; decididas em "Decisões do @po")

- **D1 — Texto.** Alternativa A (dois textos), B (um texto "verificação de segurança") ou C (um texto sem causa)? O `@sm` recomenda **A**. Fixar também se o pedido deve dizer "Aguarde um pouco" (proposto) ou "Aguarde alguns instantes".
- **D2 — Um texto ou dois.** Se não for A, qual dos dois códigos usa qual texto compartilhado? Na B ou C os dois códigos dividem o mesmo ramo.
- **D3 — "Aguarde" no texto.** A B-16 não pede espera; o plano desta linha pede. Confirmar que a diferença entre os dois textos é aceitável, ou se `LOOKUP_FAILED` (B-16) deve ganhar o pedido de espera em outra linha (fora desta story; mexeria no texto que o dono ainda vai conferir na A-09).
- **D4 — "Nada foi salvo" com cota.** Confirmar que "nada foi salvo" se refere ao lançamento do exame e que o incremento do contador de cota (`private.clinical_rate_limit_windows`) em `RATE_LIMIT_UNAVAILABLE` não obriga a uma redação mais cautelosa.
- **D5 — Outros códigos.** Pergunta, sem ampliar escopo: `SAVE_FAILED` (503) e `INTERNAL` (500) podem esconder "nada salvo" (exceção antes de `createServiceClient()`, RPC que desfaz), mas a rota não distingue antes e depois da RPC. Abrir linha futura para a rota devolver códigos distintos, ou manter a dúvida? O `@sm` recomenda **manter** (o critério do plano manda manter e a prova exigiria mexer na rota).
- **D6 — AC5.** Aceitar o teste de rota novo para `AUTHORIZATION_UNAVAILABLE` dentro desta story (recomendado, porque o texto depende dessa afirmação e hoje não há prova na rota) ou tirar para uma linha própria?

## Validação do @po (Pax, 2026-12-06, árvore `3e9a600` sobre `cf57a70`)

**Veredito: GO, 9/10.** Status Draft → Ready.

### Checklist de 10 pontos (`validate-next-story`)

| # | Ponto | Nota | Observação |
|---|---|---|---|
| 1 | Título e objetivo claros | 1 | Um formulário, dois códigos, um texto por código; título e objetivo da B-38 mantidos |
| 2 | Descrição completa (problema, estado atual) | 1 | Tabela de respostas da rota conferida linha a linha (abaixo); estado atual reexecutado |
| 3 | Critérios de aceite testáveis | 1 | Depois dos ajustes: AC1 com os literais finais e igualdade estrita; AC2 com seis linhas de igualdade exata; AC5 com as três origens |
| 4 | Escopo dentro e fora definido | 1 | AC6 lista o que não pode aparecer no diff; achado fora do escopo vira B-55 |
| 5 | Dependências mapeadas | 1 | B-16 mesclada (conferido na linha do plano `:76`); sem banco, sem migration |
| 6 | Estimativa compatível | 1 | P, 0,25 d, igual ao plano |
| 7 | Valor claro | 1 | Tira a dúvida falsa em duas recusas que acontecem antes de gravar, sem afrouxar os casos incertos |
| 8 | Riscos documentados | 1 | Inclui tentativa anterior incerta, contador de cota e respostas de outras camadas (julgado abaixo) |
| 9 | Critério de pronto | 1 | AC7 a AC9 exigem evidência de execução; AC11 declarado como pendência do dono |
| 10 | Alinhamento com plano e fatos do código | 0,5 | Fatos do `@sm` conferem, com duas lacunas: a terceira origem de `AUTHORIZATION_UNAVAILABLE` (leitura de `clinics`) não estava listada, e o AC5 deixava em aberto se o harness permitia o teste (permite). Corrigidos acima. Números de linha do plano defasados (já apontados pelo `@sm`; a linha "Implementada" abaixo usa os atuais) |

Total 9,5, arredondado para 9 por conservadorismo.

### Fatos conferidos no código

- **Rota `web/src/app/api/lab/pacientes/[petId]/exames-manuais/route.ts`.** `AUTHORIZATION_UNAVAILABLE` só sai em `:45-46` (via `authorizationFailureJson`, `web/src/lib/server-api-response.ts:23-39`, que devolve `failure.status`, 503). `RATE_LIMIT_UNAVAILABLE` só sai em `:57-61`. A única gravação de exame é a RPC `create_manual_lab_exam` em `:111-118`, depois de `createServiceClient()` em `:110`. Nenhum ponto depois de `:110` emite esses dois códigos: o erro da RPC passa por `mapLabSubmissionError` (`:120-124`) e o `catch` (`:132-144`) só emite `CSRF_REJECTED`, `PAYLOAD_TOO_LARGE`, `UNSUPPORTED_MEDIA_TYPE`, `VALIDATION` e `INTERNAL`.
- **Dentro de `authorizeClinicalRoute`** (`web/src/lib/server-authorization.ts:200-237`): só leituras. `supabase.auth.getUser()` (`:59-62`), `profiles` (`:68-72`), cookie da clínica (`:207`; `web/src/lib/server-active-clinic.ts:18-28`, só leitura), `listActiveUserClinics` (`:208`; `web/src/lib/server-clinic-context.ts:122-163`, lê `clinic_memberships` em `:126-132` e `clinics` em `:138-142`). Os três pontos de falha (`:74-83`, e `:209-218` cobrindo as duas leituras de `server-clinic-context.ts:134` e `:144`) chamam `recordSecurityEvent` (`web/src/lib/security-telemetry.ts:231-269`), que só incrementa contadores em memória e escreve uma linha de log sem identificadores; nada vai ao banco.
- **Dentro da RPC de cota** (`web/src/lib/server-rate-limit.ts:26-43`; SQL vigente `supabase/migrations/20261202120500_iter003_anonymous_rate_limit.sql:188-254`, a última migration que redefine a função): escreve só em `private.clinical_rate_limit_windows` (`INSERT … ON CONFLICT DO UPDATE`, `:227-241`) e, com 5% de chance, apaga janelas antigas da mesma tabela (`:209-212`). Não toca em laudo, paciente, tutor nem auditoria clínica. Escopo da rota: `laudo_local_extraction`, 20 por 60 s (`:217`), compartilhado com `results-local`, `review` e `review/reject`.
- **Texto e chamador.** `manualExamAmbiguousMessage` em `web/src/lib/lab/manual-entry-input.ts:167-172`; único chamador `web/src/components/lab/ManualExamForm.tsx:191-195` (import em `:9`), dentro do ramo `isMutationOutcomeAmbiguous(result)`; `resetForm()` só no sucesso (`:199`). `isMutationOutcomeAmbiguous` em `web/src/lib/client-mutation.ts:100-107` (qualquer `status >= 500` é ambíguo); o código vem do corpo (`:65`), corpo não JSON ou sem `ok` booleano vira `INVALID_RESPONSE` (`:43-60`).
- **Testes que fixam os textos hoje.** `web/tests/unit/lancamento-manual-mensagem-erro.test.ts:19-20` (literais), `:28-43` (tabela; linhas 8 e 9 em `:36-37` travam os dois códigos no texto de dúvida), `:51-62`, `:85-146`, `:152-170`; `web/tests/unit/api-handlers-lab.test.ts:669-686` (401/403 da rota), `:815-826` (cota indisponível, nada lido nem escrito), `:153-170` (`AUTHORIZATION_UNAVAILABLE` da rota `active-clinic`). Nenhum E2E cita os textos.
- **Reexecução do texto por código** (teste descartável fora do repositório, comando `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --test`, a partir de `web/`): `AUTHORIZATION_UNAVAILABLE` 503, `RATE_LIMIT_UNAVAILABLE` 503, `SAVE_FAILED` 503, `INTERNAL` 500, `NETWORK`, `TIMEOUT`, `INVALID_RESPONSE` 503, `REQUEST_FAILED` 503 e 502 devolvem `Não foi possível confirmar o salvamento. Envie de novo: o mesmo lançamento não será duplicado.`; `LOOKUP_FAILED` 503 devolve o texto da B-16; `UNAUTHENTICATED` 401 e `RATE_LIMITED` 429 não são ambíguos. Igual ao relatado pelo `@sm`.
- **Ponto "não conferido" do `@sm` (harness).** Conferido: `web/tests/unit/support/route-test-harness.ts:173-241` aceita `tableErrors` e o repassa ao cliente do usuário (`:214`); `web/tests/unit/support/fake-supabase.ts:87` devolve o erro na tabela pedida. Teste descartável de rota com falha em `profiles`, `clinic_memberships` e `clinics`: 503 `AUTHORIZATION_UNAVAILABLE` nas três, sem chamada ao contador, sem leitura de `pets`/`tutores`, `assertNothingWritten` verde, evento registrado; controle com erro só em `tutores` falhou como devia. O `@dev` não precisa mudar o harness.

### Risco de outra camada (item pedido pelo orquestrador)

Pergunta: um 503 com `code` `AUTHORIZATION_UNAVAILABLE` ou `RATE_LIMIT_UNAVAILABLE` pode chegar ao formulário vindo de outra camada **depois** de uma gravação?

- **`web/src/proxy.ts` não emite esses códigos, nem antes nem depois do handler.** O proxy roda antes do roteamento. Para `/api/lab/...` ele nem consulta a sessão: `requiresAuthentication` só cobre `/lab`, `/portal`, `/dashboard` e `/admin` (`web/src/lib/route-authorization.ts:3,65-71`), e `/api/lab/...` não começa por `/lab/`; o proxy então devolve `NextResponse.next` (`proxy.ts:148`) e só acrescenta cabeçalhos de CSP (`:88-93`, `:111`). As únicas respostas próprias do proxy são redirecionamentos (`:123`, `:128`, `:183-190`, `:203`, `:207`) e um 400 em texto puro (`:139`), todos **antes** do handler, nenhum com corpo JSON nem com esses códigos; no cliente viram `INVALID_RESPONSE` ou redirecionamento seguido, e continuam com o texto de dúvida. O proxy não tem como reescrever o corpo da resposta do handler.
- `web/next.config.ts:58-66` só redireciona `/ferramentas/calculadora-tfg`; `web/vercel.json` só tem cabeçalhos de cache de estáticos e crons. `grep` em `web/src`: os dois códigos só aparecem nas rotas de API, em `server-authorization.ts`, `server-rate-limit.ts`, `distributed-ip-rate-limit.ts` (limitador por IP, usado só por `auth/callback` e `auth/confirmar/verificar`) e em `client-mutation.ts` (leitura).
- **Julgamento:** dentro do repositório, nenhuma camada pode devolver esses códigos depois de uma gravação; dentro da rota, os dois saem antes de `:110`. O texto novo é verdadeiro para **esta** requisição. Resíduo não conferido: a hospedagem (fora do repositório) reexecutar sozinha um POST que já gravou e a segunda execução cair num desses códigos. Mesmo nesse caso improvável o texto não leva a erro de dado: diz "nesta tentativa" e manda reenviar, e o reenvio com a mesma chave devolve o mesmo exame (`already_applied`) em vez de criar outro (SQL lido na `LAB-FIX-006`). Aceito, sem mudança de texto.

## Decisões do @po

- **D1, texto: Alternativa A, dois textos, cada um nomeia a causa.** Razão: mantém a forma do texto da B-16 ("Nada foi salvo nesta tentativa: o sistema não conseguiu … agora."), que o dono já vai conferir na A-09; usa palavras do dia a dia da clínica ("permissão", "limite de lançamentos"); a tela de cadastro já usa "sua permissão não pôde ser confirmada" para o mesmo código (`client-mutation.ts:138`), e a mensagem de 429 já fala em "lançamentos em sequência" (`route.ts:53`). A B ("verificação de segurança") é vaga e pode assustar; a C perde a coerência com a B-16. Ajuste: "sua permissão" em vez de "a sua permissão" (mais curto, igual ao texto já existente). "Aguarde um pouco" em vez de "Aguarde alguns instantes" (mais simples). Sem travessão, sem inglês, sem código técnico. Literais finais, caractere por caractere:
  - `AUTHORIZATION_UNAVAILABLE`: `Nada foi salvo nesta tentativa: o sistema não conseguiu confirmar sua permissão agora. Os valores continuam no formulário. Aguarde um pouco e envie de novo: o mesmo lançamento não será duplicado.`
  - `RATE_LIMIT_UNAVAILABLE`: `Nada foi salvo nesta tentativa: o sistema não conseguiu verificar o limite de lançamentos agora. Os valores continuam no formulário. Aguarde um pouco e envie de novo: o mesmo lançamento não será duplicado.`
  - "Verificar o limite" (e não "o limite foi atingido") deixa claro que a falha é da conferência, não da pessoa; quem atingiu o limite de verdade recebe o 429, que não passa por esta função.
- **D2, um texto ou dois: dois**, um ramo por código, por igualdade exata (consequência da D1). Ordem dos ramos: `LOOKUP_FAILED`, `AUTHORIZATION_UNAVAILABLE`, `RATE_LIMIT_UNAVAILABLE`, padrão (Tarefa 2).
- **D3, "Aguarde" só nos textos novos.** Aceita a diferença em relação à B-16. Razão: o plano desta linha pede para aguardar (indisponibilidade de autorização ou do contador costuma durar alguns segundos e reenviar no mesmo instante tende a repetir a falha); o texto da B-16 fica idêntico, como manda o critério do plano, e já está com o dono para conferência (A-09). Sem linha nova para mudar o texto da B-16; se o dono pedir a mesma espera ali, vira linha própria depois da A-09.
- **D4, "nada foi salvo" com o contador de cota: continua verdadeiro e seguro.** Razão: (1) "salvo", para quem lê, é o lançamento do exame; o contador é um registro técnico interno, sem dado clínico, sem identificador do paciente, invisível na tela, e não é algo que a pessoa tentou salvar. (2) Na maioria dos casos o contador nem fica gravado: quando a função do banco falha, a transação é desfeita; ele só fica gravado se a função concluiu e a resposta se perdeu ou veio em formato inesperado (`server-rate-limit.ts:33`). (3) O pior efeito é esta tentativa contar como uma das 20 permitidas por minuto; se a pessoa chegar ao limite, recebe a mensagem própria do 429 ("Muitos lançamentos em sequência. Aguarde e tente novamente."). Nenhuma redação mais cautelosa se justifica.
- **D5, outros casos: confirmado, com um acréscimo.** `SAVE_FAILED` (503), `INTERNAL` (500), rede (`NETWORK`), tempo esgotado (`TIMEOUT`) e qualquer 5xx sem `code` continuam com o texto de dúvida. O acréscimo: 5xx de proxy/CDN chega ao formulário de dois jeitos, corpo não JSON ou sem `ok` booleano (`INVALID_RESPONSE`, `client-mutation.ts:43-60`) e JSON com `ok: false` sem `code` (`REQUEST_FAILED`, `:65`); os dois ficam na dúvida, e o AC4 passa a travar também um 502 sem `code`. Razão: nesses casos o sistema não sabe se a gravação aconteceu (`SAVE_FAILED` e `INTERNAL` podem vir depois da RPC; rede e tempo esgotado podem perder a resposta de uma gravação concluída). Separar na rota códigos de "antes" e "depois" da RPC não vale linha própria agora: o ganho é pequeno (casos raros) e exige mexer na rota.
- **D6, teste de rota do `AUTHORIZATION_UNAVAILABLE`: dentro desta story (AC5).** Razão: o texto novo afirma que nada foi salvo, e hoje não há prova na rota para esse código (só para a cota); o harness já permite o teste sem mudança (conferido); custo pequeno e o escopo continua "só teste". Inclui as três origens (`profiles`, `clinic_memberships`, `clinics`).

### Achado fora do escopo (linha nova B-55, baixa prioridade)

Nos formulários de cadastro de tutor e de paciente, `getMutationErrorCopy` tem um ramo próprio para `AUTHORIZATION_UNAVAILABLE` ("Autorização temporariamente indisponível", `web/src/lib/client-mutation.ts:135-140`) que nunca é alcançado com uma resposta real: as rotas devolvem esse código sempre com 503 (`server-api-response.ts:36-39`; `pets/route.ts:36-37`, `tutores/route.ts:62-63`), e o ramo ambíguo (`client-mutation.ts:113-119`) vem antes. Reexecutado: com `status: 503` sai "Confirmação pendente … Confira a lista de tutores antes de iniciar outra tentativa."; só sem status sai o texto próprio. Não afeta esta story (outro formulário, outro texto) e não é corrigido aqui. Texto da linha em "Texto proposto para o plano".

## Fora de escopo

- Mudar a rota `exames-manuais`, `server-authorization.ts`, `server-rate-limit.ts`, `client-mutation.ts`, `isMutationOutcomeAmbiguous` ou o formulário.
- Mudar o texto de `LOOKUP_FAILED` (B-16), o texto de dúvida ou os textos do servidor (sem acento nas rotas).
- Códigos distintos para antes e depois da RPC em `SAVE_FAILED` e `INTERNAL` (D5).
- `Retry-After` nas respostas 503, contagem regressiva ou reenvio automático.
- Mensagens dos formulários de tutor e paciente (`getMutationErrorCopy`), incluindo o ramo inalcançável de `AUTHORIZATION_UNAVAILABLE` (linha nova B-55).
- Mudar o texto da B-16 para também pedir espera (D3).
- Banco, migration, E2E, qualquer prova em navegador (AC11, do dono).

## Texto proposto para o plano (`docs/plano-conclusao-2026-12.md`)

O plano não é tocado nesta story nem pelo `@dev`; o orquestrador troca a linha B-38 e acrescenta a B-55 nos momentos indicados. Campos entre colchetes são preenchidos com os dados reais.

**Versão "Implementada (story `LAB-FIX-013`), aguardando CI do PR e merge":**

| B-38 | **Implementada (story `LAB-FIX-013`), aguardando CI do PR e merge.** Lançamento manual, mensagem própria para `AUTHORIZATION_UNAVAILABLE` e `RATE_LIMIT_UNAVAILABLE` (503): os dois respondem antes de qualquer gravação (`exames-manuais/route.ts:45-46` e `:57-61`; números de linha atualizados), e o formulário mostrava "Não foi possível confirmar o salvamento", que sugere dúvida. `manualExamAmbiguousMessage` (`web/src/lib/lab/manual-entry-input.ts`) passa a escolher pelo código exato (decisões D1 a D6 do `@po`, GO 9/10): `AUTHORIZATION_UNAVAILABLE` mostra "Nada foi salvo nesta tentativa: o sistema não conseguiu confirmar sua permissão agora. Os valores continuam no formulário. Aguarde um pouco e envie de novo: o mesmo lançamento não será duplicado."; `RATE_LIMIT_UNAVAILABLE` mostra "Nada foi salvo nesta tentativa: o sistema não conseguiu verificar o limite de lançamentos agora. Os valores continuam no formulário. Aguarde um pouco e envie de novo: o mesmo lançamento não será duplicado."; `LOOKUP_FAILED` mantém o texto da B-16; `SAVE_FAILED`, `INTERNAL`, rede, tempo esgotado, resposta inválida e 5xx sem código mantêm o texto de dúvida. Teste de rota novo prova que `AUTHORIZATION_UNAVAILABLE` (falha em `profiles`, `clinic_memberships` ou `clinics`) não chama a cota, não lê o paciente e não grava. [testes: n antes, n depois; M1 a M17 mortas]. Prova em navegador fica com o dono na A-09 | `@sm` `@po` `@dev` `@qa` | B-16 | 0,25 d | Teste do texto por código; `SAVE_FAILED`, `INTERNAL`, rede e tempo esgotado mantêm a mensagem atual; `LOOKUP_FAILED` mantém o texto da B-16 |

**Versão "Concluída"** (o orquestrador troca os campos entre colchetes pelos reais):

| B-38 | **Concluída em [data]** (story `LAB-FIX-013` Done, GO 9/10; mesclada pelo PR #[n], `[sha]`; CI do PR, run `[id]` (`pull_request`, cabeça `[sha]`, tentativa [n]): [n] jobs success e [n] skipped; CI do `main` no push `[sha]`: run `[id]` [resultado]; gate do `@qa` [PASS/CONCERNS]. **Falta o dono conferir o texto no navegador (AC11).**) Lançamento manual, mensagem própria para `AUTHORIZATION_UNAVAILABLE` e `RATE_LIMIT_UNAVAILABLE` (503), escolhida pelo código exato em `manualExamAmbiguousMessage`: "Nada foi salvo nesta tentativa: o sistema não conseguiu confirmar sua permissão agora. Os valores continuam no formulário. Aguarde um pouco e envie de novo: o mesmo lançamento não será duplicado." e "Nada foi salvo nesta tentativa: o sistema não conseguiu verificar o limite de lançamentos agora. Os valores continuam no formulário. Aguarde um pouco e envie de novo: o mesmo lançamento não será duplicado."; `LOOKUP_FAILED` mantém o texto da B-16; `SAVE_FAILED`, `INTERNAL`, rede, tempo esgotado, resposta inválida e 5xx sem código mantêm "Não foi possível confirmar o salvamento. Envie de novo: o mesmo lançamento não será duplicado." Teste de rota prova que `AUTHORIZATION_UNAVAILABLE` não grava. Prova em navegador fica com o dono na A-09 | `@sm` `@po` `@dev` `@qa` | B-16 | 0,25 d | Teste do texto por código; `SAVE_FAILED`, `INTERNAL`, rede e tempo esgotado mantêm a mensagem atual; `LOOKUP_FAILED` mantém o texto da B-16 |

**B-55 (nova, baixa prioridade; acrescentar junto com a versão "Implementada" da B-38):**

| B-55 | Cadastro de tutor e de paciente, ramo inalcançável de `AUTHORIZATION_UNAVAILABLE` em `getMutationErrorCopy` (`web/src/lib/client-mutation.ts:135-140`, "Autorização temporariamente indisponível … Aguarde e tente novamente."): as rotas devolvem esse código sempre com 503 (`server-api-response.ts:36-39`; `pets/route.ts:36-37`, `tutores/route.ts:62-63`), e o ramo ambíguo (`client-mutation.ts:113-119`) vem antes, então a pessoa lê "Confirmação pendente … Confira a lista antes de iniciar outra tentativa" (reproduzido por execução em 2026-12-06; só sem status o texto próprio aparece). Achado do `@po` na validação da `LAB-FIX-013`. Decidir entre mostrar o texto próprio (as duas rotas autorizam antes de gravar) ou remover o ramo morto; atenção: conferir antes se as rotas de tutor e paciente têm idempotência (o comentário de `client-mutation.ts:95-99` diz que não), porque o fecho "não será duplicado" do lançamento manual não pode ser copiado sem essa prova | `@sm` `@po` `@dev` `@qa` | B-38 | 0,25 d | Teste com `status: 503` real pela cadeia `requestJsonMutation` para tutor e paciente; os outros casos ambíguos mantêm "Confirmação pendente"; `lint`, `typecheck` e `test` verdes |

## File List (prevista; real na tabela seguinte)

| Arquivo | Mudança |
|---|---|
| `docs/stories/LAB-FIX-013.lancamento-manual-mensagem-propria-para-autorizacao-e-cota-indisponiveis.md` | Esta story (`@sm`, `@po`; `@dev`: tarefas, File List, Dev Agent Record, Change Log, status) |
| `web/src/lib/lab/manual-entry-input.ts` | (`@dev`) `manualExamAmbiguousMessage` com os ramos novos; comentário atualizado |
| `web/tests/unit/lancamento-manual-mensagem-erro.test.ts` | (`@dev`) constantes novas, linhas 8 e 9 trocadas, linhas de igualdade exata, cadeia real com o cliente HTTP |
| `web/tests/unit/api-handlers-lab.test.ts` | (`@dev`) teste de `POST exames-manuais` com `AUTHORIZATION_UNAVAILABLE` (AC5) |
| `docs/qa/gates/LAB-FIX-013-*.yml` | (`@qa`) gate; AC11 como pendência do dono |
| `docs/plano-conclusao-2026-12.md` | (`@po`/`@devops`, depois da decisão e do merge) linha B-38; não tocado pelo `@dev` |

Não tocados: `web/src/components/lab/ManualExamForm.tsx`, `web/src/lib/client-mutation.ts`, `web/src/app/api/lab/pacientes/[petId]/exames-manuais/route.ts`, `web/src/lib/server-authorization.ts`, `web/src/lib/server-rate-limit.ts`, `supabase/`, `web/tests/e2e/`, `web/tests/coverage-floor.json`.

### File List real (`@dev`, `git diff c8ea1b5 --stat`)

| Arquivo | Mudança |
|---|---|
| `docs/stories/LAB-FIX-013.lancamento-manual-mensagem-propria-para-autorizacao-e-cota-indisponiveis.md` | Status, tarefas, File List, Dev Agent Record, Change Log |
| `web/src/lib/lab/manual-entry-input.ts` | `manualExamAmbiguousMessage`: ramos `AUTHORIZATION_UNAVAILABLE` e `RATE_LIMIT_UNAVAILABLE` por igualdade exata, depois de `LOOKUP_FAILED`; comentário atualizado |
| `web/tests/unit/lancamento-manual-mensagem-erro.test.ts` | Constantes `AUTORIZACAO` e `COTA` escritas à mão; linhas 8 e 9 trocadas; linhas 14 a 19 de igualdade exata; testes AC1 e AC2 da LAB-FIX-013; cadeia real (503 dos dois códigos, 500 `INTERNAL`, 503 e 502 JSON sem `code`); cabeçalho e comentário da tabela |
| `web/tests/unit/api-handlers-lab.test.ts` | Teste de `POST exames-manuais` com `AUTHORIZATION_UNAVAILABLE` nas três origens (AC5); iteração 2 (gate TEST-LF13-01): exceção na RPC de gravação ou na leitura da resposta → 500 `INTERNAL`, e nenhum erro da RPC emite os dois códigos de "nada salvo" |

Iteração 2 (`1c64b12`): só `web/tests/unit/lancamento-manual-mensagem-erro.test.ts` (linhas 20 a 24 da tabela, TEST-LF13-03; guardrail de fonte do `submitter.reset()`, TEST-LF13-02) e `web/tests/unit/api-handlers-lab.test.ts`. `git diff c8ea1b5 -- web/src` idêntico ao de `b5022f8` (conferido com `cmp`).

`web/src/lib/client-mutation.ts`, `web/src/app/api/**`, `ManualExamForm.tsx`, `server-authorization.ts`, `server-rate-limit.ts`, `supabase/`, `web/tests/e2e/` e `web/tests/coverage-floor.json`: sem diff (conferido com `git diff c8ea1b5 -- web/src/lib/client-mutation.ts web/src/app/api`, vazio, e `--stat`).

## Dev Agent Record

**Agente:** `@dev` (Dex), modo YOLO, 2026-12-06. Worktree `local/b38` sobre `c0c6647` (base `origin/main` `c8ea1b5`). Evidências fora do repositório em `/tmp/claude-0/s/414586641564/scratchpad/dev-b38/`.

### Commits

- `ab68560` `test(lab)`: testes novos e as linhas 8 e 9 da tabela (vermelho).
- `cecc72f` `fix(lab)`: os dois ramos novos em `manualExamAmbiguousMessage` (verde).
- `docs(story)`: este registro.

### Decisões e desvios

- **Tarefa 4, "503 HTML":** o teste existente `LAB-FIX-006 AC4: 503 com corpo não JSON (INVALID_RESPONSE) → texto atual` já trava esse cenário exatamente (corpo `<html>`, 503, `INVALID_RESPONSE`, texto de dúvida); não foi duplicado. Novos na cadeia: 503 `AUTHORIZATION_UNAVAILABLE`, 503 `RATE_LIMIT_UNAVAILABLE`, 500 `INTERNAL` (o AC4 cita `INTERNAL` 500 e a cadeia ainda não o tinha), 503 e 502 JSON sem `code` (`REQUEST_FAILED`, com `status` conferido).
- **Nome dos testes da tabela:** o título gerado passou de `texto novo`/`texto atual` para uma função `label` que distingue os quatro textos; nenhuma asserção mudou além das linhas 8 e 9.
- **`RATE_LIMITED` chamado direto** (AC2) ficou no teste `LAB-FIX-013 AC2`, não na tabela.
- **Mutações de rota (M13, M15, M16):** feitas numa cópia da rota e do arquivo de teste fora do worktree (`dev-b38/mut/rota-copia/`, apagada a cada rodada; a cópia do teste importa a rota copiada e resolve `@/` pelo mesmo `route-module-hooks.mjs`). Controle: a cópia sem mutação passa 44/44.
- Nenhum log novo, nenhum dado real; testes com UUIDs de teste e "Pet Sintetico" do harness.

### AC8, falha antes e passa depois

- Arquivo isolado, de `web/` (`node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --test tests/unit/lancamento-manual-mensagem-erro.test.ts`): no commit `ab68560`, 35 testes, 29 passam, **6 falham**, todos com `actual` igual ao texto de dúvida e `expected` igual a um dos dois literais novos: linhas 8 e 9, `LAB-FIX-013 AC1`, `LAB-FIX-013 AC2`, `LAB-FIX-013 AC4` 503 `AUTHORIZATION_UNAVAILABLE` e 503 `RATE_LIMIT_UNAVAILABLE`. Em `cecc72f`: 35/35.
- `tests/unit/api-handlers-lab.test.ts`: 44/44 nos dois commits (o teste do AC5 caracteriza comportamento existente; a prova de que morde são M13, M15 e M16).
- `npm test` da raiz com a função de antes (`git checkout ab68560 -- web/src/lib/lab/manual-entry-input.ts`, depois restaurada): 1224 testes, 1218 passam, 6 falham (os mesmos 6). Depois da correção: 1224/1224.

### AC7, mutações (uma por vez; `git checkout --` e `git status --short` limpo depois de cada uma)

| # | Mutação aplicada | Resultado | Testes que caíram (resumo) |
|---|---|---|---|
| M1 | Remove o ramo `AUTHORIZATION_UNAVAILABLE` | morta | linha 8, AC1, AC2, AC4 503 autorização |
| M2 | Remove o ramo `RATE_LIMIT_UNAVAILABLE` | morta | linha 9, AC1, AC2, AC4 503 cota |
| M3a | Troca os dois textos entre si | morta | linhas 8 e 9, AC1, AC2, AC4 dos dois códigos |
| M3b | Dá o texto da autorização aos dois códigos | morta | linha 9, AC1, AC2, AC4 503 cota |
| M4 | Ramo da autorização por `status === 503` | morta | linhas 2, 6, 9, 10 a 19, AC1 da B-16, AC1 e AC2, AC4 `SAVE_FAILED`, HTML, cota e 503 sem `code` (20) |
| M5 | Ramo da autorização por `status >= 500` | morta | as de M4 mais linha 3, AC4 500 `INTERNAL` e 502 sem `code` (23) |
| M6 | Ramos por `result.error` (`/autoriza\|Nada foi salvo/i`, `/limite/i`) | morta | linhas 8 e 9, AC1 da B-16, AC1 e AC2 |
| M7a | `code.includes('AUTHORIZATION')` | morta | linhas 16 e 18 |
| M7b | `code.startsWith('RATE_LIMIT')` | morta | linhas 17 e 19, AC2 (`RATE_LIMITED` direto) |
| M7c | `code.toUpperCase() === ...` nos dois ramos | morta | linhas 14 e 15 |
| M7d | `'RATE_LIMIT_UNAVAILABLE'.includes(code)` | morta | linha 19 |
| M8 | `TIMEOUT` e `NETWORK` no ramo da autorização | morta | linhas 4 e 5, AC4 tempo esgotado e rede |
| M9 | `SAVE_FAILED` e `INTERNAL` no ramo da cota | morta | linhas 2 e 3, AC1 da B-16, AC2, AC4 `SAVE_FAILED` e `INTERNAL` |
| M10a | Muda o texto da B-16 (tira "agora") | morta | linha 1, AC1 da B-16, AC4 pet e tutor |
| M10b | `LOOKUP_FAILED` cai no ramo da autorização | morta | linha 1, AC1 da B-16, AC4 pet e tutor |
| M11a | Tira "nesta tentativa" do texto da autorização | morta | linha 8, AC1, AC2, AC4 |
| M11b | Tira "Os valores continuam no formulário." do texto da cota | morta | linha 9, AC1, AC2, AC4 |
| M11c | Tira o pedido de aguardar do texto da autorização | morta | linha 8, AC1, AC2, AC4 |
| M12 | `switch` sem `LOOKUP_FAILED` e sem `default` (retorno `undefined`) | morta | todas as linhas de `ATUAL` e `NOVA` (28) |
| M13 | Rota (cópia): RPC `create_manual_lab_exam` antes da autorização | morta | AC5 ("profiles cliente service role criado", `assertNothingWritten`) e mais 11 testes da rota |
| M14a | Formulário: `result.error ?? manualExamAmbiguousMessage(result)` no ramo ambíguo | morta | guardrail `LAB-FIX-006 AC3` |
| M14b | Formulário: chama a função fora do ramo ambíguo | morta | guardrail `LAB-FIX-006 AC3` |
| M15 | Rota (cópia): `consumeClinicalRateLimit` antes da autorização | morta | AC5 ("profiles: contador de cota chamado") e mais 3 |
| M16 | Rota (cópia): leitura de `pets` antes da autorização | morta | AC5 ("profiles: paciente lido") e mais 3 |
| M17 | `RATE_LIMITED` no lugar de `RATE_LIMIT_UNAVAILABLE` | morta | linha 9, AC1, AC2, AC4 503 cota |
| X1 (`@dev`) | Ramo da autorização exige também `status === 503` | morta | `LAB-FIX-013 AC2` (500 e sem status) |
| X2 (`@dev`) | `client-mutation.ts`: corpo sem `code` vira `RATE_LIMIT_UNAVAILABLE` em vez de `REQUEST_FAILED` | morta | AC4 503 e 502 JSON sem `code` |

Nenhuma sobrevivente; nenhuma equivalente declarada. Script e saídas: `dev-b38/mut/run.py`, `dev-b38/mut/resumo.txt`, um `.log` por mutação.

### AC9, gate local (raiz do worktree, depois de `cecc72f`)

- `npm run lint`: verde. `npm run typecheck`: verde. `npm run check:migrations`: "Migration integrity PASS: 45 active file(s)".
- `npm test`: 1224 testes, 1224 passam (base `c8ea1b5`: 1210, informado pelo orquestrador e não reexecutado; +13 no arquivo de mensagem, +1 na rota).
- Cobertura (linhas/branches/funções contra o piso): `src/lib/**` 94.06%/93.34%/93.97% (piso 93/92/92); `src/app/api/**` 91.86%/86.40%/95.12% (piso 91/84/94). "**Piso de cobertura: OK.**"

### Não conferido

- Prova em navegador (AC11, do dono).
- CI do PR (sem push nesta etapa).
- Suíte da base `c8ea1b5` reexecutada (o 1210 vem do orquestrador).
- CodeRabbit (não disponível neste ambiente).

### Iteração 2: achados do gate (2026-12-07, cabeça `b5022f8`)

Só testes; `web/src` sem diff novo. Evidências em `/tmp/claude-0/s/414586641564/scratchpad/dev-b38/it2/` (script de mutação em `dev-b38/scripts/mut-it2.py`).

- **TEST-LF13-01 (medium):** dois testes de rota em `api-handlers-lab.test.ts`. (1) A RPC `create_manual_lab_exam` lança, e a RPC responde mas a leitura da linha lança (exceção depois da gravação): 500, corpo exatamente `{ ok: false, error: 'Erro interno inesperado', code: 'INTERNAL' }`, sem `AUTHORIZATION_UNAVAILABLE` nem `RATE_LIMIT_UNAVAILABLE`, sem detalhe interno, uma RPC chamada, log só com `{ name: 'Error' }`. (2) Todos os ramos de `mapLabSubmissionError` (as oito mensagens conhecidas, mensagem com espaço, vazia, igual a um dos dois códigos e erro genérico) e as respostas sem erro e sem linha: nenhuma emite os dois códigos. Cobertura de `exames-manuais/route.ts` passou de 95.21/89.74 para 97.26/92.50 (linhas 143 a 145 agora cobertas).
- **TEST-LF13-03 (low):** linhas 20 a 24 da tabela: `' AUTHORIZATION_UNAVAILABLE'`, `'AUTHORIZATION_UNAVAILABLE '`, `'RATE_LIMIT_UNAVAILABLE '`, `' RATE_LIMIT_UNAVAILABLE'` e `' LOOKUP_FAILED '` → texto de dúvida.
- **TEST-LF13-02 (low):** coube no padrão de guardrail de fonte que já existe no arquivo (`LAB-FIX-006 AC3`): teste novo confere que, em `handleSubmit`, nada antes do `resetForm()` do sucesso nem o `catch` do envio chama `submitter.reset()` (nem `.reset()`). Sem teste de renderização.
- Nenhum teste existente alterado ou afrouxado (só o comentário da tabela, que agora conta as cinco linhas novas).

Mutações (uma por vez, nos dois arquivos de teste; `git checkout -- web/src` e `git status --short` vazio depois de cada uma):

| # | Mutação | Antes (gate) | Agora | Teste que cai |
|---|---|---|---|---|
| Q18 | `catch` da rota responde 503 `AUTHORIZATION_UNAVAILABLE` | viva | morta | `POST exames-manuais [LAB-FIX-013, TEST-LF13-01]: exceção na RPC de gravação ou depois dela` |
| Q18b (`@dev`) | `catch` da rota responde 503 `RATE_LIMIT_UNAVAILABLE` | não testada | morta | o mesmo |
| Q10 | `trimEnd()` no código da autorização | viva | morta | linha 21 |
| Q11 | `trim()` no código da cota | viva | morta | linhas 22 e 23 |
| Q15 | `submitter.reset()` no ramo de erro do formulário | viva | morta | `LAB-FIX-013 (gate TEST-LF13-02)` |

Gate local (raiz do worktree, depois de `1c64b12`): `npm run lint` e `npm run typecheck` verdes; `npm run check:migrations` "Migration integrity PASS: 45 active file(s)"; `npm test` 1232/1232 (antes 1224; +6 no arquivo de mensagem, +2 na rota); `src/lib/**` 94.06%/93.34%/93.97% (piso 93/92/92), `src/app/api/**` 91.97%/86.58%/95.12% (piso 91/84/94); "**Piso de cobertura: OK.**". Arquivos isolados: mensagem 41/41, rota 46/46.

Não conferido nesta iteração: CI do PR, CodeRabbit, suíte inteira com cada mutação (rodadas só nos dois arquivos de teste, que bastam para matar; o `@qa` reconfere).

## Limites de verificação (declarados)

- Tudo por leitura de código e pela execução isolada de `manualExamAmbiguousMessage` e `isMutationOutcomeAmbiguous`; nada contra banco real. A afirmação "o reenvio com a mesma chave não duplica" vem do SQL lido na `LAB-FIX-006`, não executado aqui.
- Não conferi: se o harness de `web/tests/unit/support/route-test-harness.ts` aceita falha de `profiles` por `tableErrors` (AC5); a configuração da hospedagem (se algum intermediário devolve corpo JSON com esses códigos); a suíte completa e a cobertura (a story não implementa código). (`@po`: o harness foi conferido e aceita, inclusive `clinic_memberships` e `clinics`; ver "Validação do @po".)
- Prova em navegador: não feita (AC11).
- `@po`, não conferido: a configuração da hospedagem fora do repositório (se reexecuta um POST por conta própria ou se devolve corpo JSON com esses códigos); a suíte completa, `lint`, `typecheck` e cobertura (a story não tem código; os testes descartáveis do `@po` rodaram fora do repositório e não entram no diff); se as rotas de tutor e paciente têm idempotência (só relevante para a B-55).

## QA Results

### Reconferência (iteração 2): **Gate: PASS** (`@qa`, Quinn, 2026-12-07; cabeça `fd42f97` sobre `33929ce`, depois do rebase)

Arquivo: `docs/qa/gates/LAB-FIX-013-lancamento-manual-mensagem-propria-para-autorizacao-e-cota-indisponiveis.yml` (`iteration: 2`; correspondência de hashes do rebase no bloco `rebase`).

- **Escopo:** `git diff e79192e fd42f97` só toca a story e os dois arquivos de teste; `web/src` sem diff novo; `git diff 33929ce -- web/src` continua só `manual-entry-input.ts` (+11/-3). Nos testes, só acréscimos (as 2 linhas removidas são comentário). `api-handlers-lab.test.ts` íntegro depois do rebase: nenhum teste do `main` sumiu, os da `LAB-FIX-012` (B-37) presentes e verdes (48/48).
- **TEST-LF13-01, fechada:** o `catch` da rota está travado em 500 `INTERNAL` com o corpo exato (exceção na RPC e na leitura da resposta dela), e nenhum erro da RPC emite os dois códigos. Q18 e a variante com `RATE_LIMIT_UNAVAILABLE` morrem pelo teste novo; Q18 morre também na suíte inteira (1262: 1261/1). Mutações novas do `@qa` (catch → `SAVE_FAILED`, `mapLabSubmissionError` devolvendo os códigos de "nada salvo", resposta sem linha → `AUTHORIZATION_UNAVAILABLE`): mortas. Viva só um ramo escrito de propósito para `TypeError` (INFO-LF13-07).
- **TEST-LF13-03, fechada:** Q10, Q11, `trimStart` nos dois ramos e `toUpperCase` em cada ramo: mortas.
- **TEST-LF13-02, fechada:** o guardrail de fonte mata `submitter.reset()` no erro, `submitter?.reset()`, reset no `finally` e no `catch`. Passam formas ofuscadas (`submitter['reset']()`, reset desestruturado, função auxiliar fora de `handleSubmit`), INFO-LF13-08. Falso positivo só ruidoso (renomear `handleSubmit` para arrow ou trocar `!result.ok`), igual aos guardrails que já existem.
- **Mutações da reconferência:** 23 por script próprio (5 refeitas, 15 novas, 3 sondas de falso positivo): 16 mortas, 4 vivas (INFO).
- **Gate local:** `lint`, `typecheck` e `check:migrations` (45) verdes; `npm test` 1262/1262 (base `33929ce` medida: 1240; +22); `src/lib/**` 94.10/93.34/94.11 (piso 93/92/92), `src/app/api/**` 91.97/86.58/95.12 (piso 91/84/94); "Piso de cobertura: OK.".
- **Condições:** COND-LF13-02 cumprida; COND-LF13-01 (CI do PR verde na primeira tentativa) aberta para o `@devops`.
- **Documentação:** esta story ainda cita hashes e números de antes do rebase no Dev Agent Record e no Change Log do `@dev` (INFO-LF13-09). O campo "[testes: n antes, n depois]" da linha B-38 fica "1240 antes, 1262 depois" (texto em `closure_proposals.plano` do gate); a B-55 não muda.
- **Pendente do dono:** AC11 (navegador, A-09) e INFO-LF13-04. **Não conferido:** banco real, hospedagem, build, E2E, CI do PR, CodeRabbit, mutações vivas na suíte inteira.

### Primeira rodada (iteração 1)

**Gate: CONCERNS** (`@qa`, Quinn, 2026-12-07; cabeça `bf833c6` sobre `c8ea1b5`, hashes de antes do rebase). Arquivo: `docs/qa/gates/LAB-FIX-013-lancamento-manual-mensagem-propria-para-autorizacao-e-cota-indisponiveis.yml`. Nenhum achado bloqueia.

- **Escopo:** o diff é só a story, `manual-entry-input.ts` (dois ramos por igualdade exata e o comentário) e os dois testes; formulário, `client-mutation.ts`, rotas, `supabase/` e `coverage-floor.json` sem diff. Nos testes, só as linhas 8 e 9 da tabela mudam o esperado; nenhuma asserção antiga removida ou afrouxada.
- **Literais:** iguais ao AC1 caractere por caractere (script com code points; sem travessão, espaço duplo nem caractere invisível); textos da B-16 e de dúvida idênticos aos de `c8ea1b5`.
- **"Nada foi salvo nesta tentativa" é verdade?** Sim, para esta requisição: os emissores de `AUTHORIZATION_UNAVAILABLE` (leituras de `profiles`, `clinic_memberships` e `clinics`) e de `RATE_LIMIT_UNAVAILABLE` (contador) saem antes de `createServiceClient()` e da RPC de gravação; depois dela, só `mapLabSubmissionError` e o `catch`, que não emitem esses códigos. Outros emissores em `web/src` não chegam ao formulário (ele só chama `exames-manuais`); o proxy não consulta sessão nesse caminho (executado). Os valores continuam no formulário (`resetForm()` só no sucesso) e a chave de idempotência é mantida no reenvio (submitter; RPC com lock e `already_applied`, lida no SQL, não executada em banco).
- **TDD:** em `ab68560`, 6 vermelhos pelo texto de dúvida (35: 29/6; `npm test` 1224: 1218/6); AC5 e controles verdes; em `cecc72f`, tudo verde. Base `c8ea1b5`: 1210.
- **Mutações:** 46 por script próprio (27 da story e do `@dev`, 19 do `@qa`): 41 mortas, 1 viva equivalente (ordem dos ramos), 4 vivas que são lacunas de regressão em código fora do diff: **TEST-LF13-01** (medium: o `catch` da rota pode passar a responder `AUTHORIZATION_UNAVAILABLE` sem nenhum teste cair, e aí o formulário diria "Nada foi salvo" num caso incerto), **TEST-LF13-02** (low: o formulário poderia trocar a chave de idempotência no erro), **TEST-LF13-03** (low: espaço em volta do código). Recomendado fechar TEST-LF13-01 antes do PR, só com teste.
- **AC5:** as três origens com todas as asserções; controles (erro só em `tutores` ou só em `pets`) falham como devem.
- **B-55:** reproduzida por execução (503 real cai em "Confirmação pendente"; só sem status sai o texto próprio). Linhas B-38 e B-55 fiéis ao código; B-38 com 1210 antes e 1224 depois.
- **Gate local:** `lint`, `typecheck` e `check:migrations` verdes; `npm test` 1224/1224; `src/lib/**` 94.06/93.34/93.97 (piso 93/92/92), `src/app/api/**` 91.86/86.40/95.12 (piso 91/84/94); "Piso de cobertura: OK.".
- **Condições:** COND-LF13-01 (CI do PR verde na primeira tentativa); COND-LF13-02 (TEST-LF13-01 fechado com teste e reconferido, ou linha própria no plano).
- **Pendente do dono:** AC11 (navegador, A-09) e as perguntas de redação de INFO-LF13-04. A story não traz perguntas explícitas ao dono além da D3 e do AC11.
- **Não conferido:** banco real, hospedagem fora do repositório, build, E2E e CI do PR, CodeRabbit.

## Change Log

| Data | Autor | Mudança |
|---|---|---|
| 2026-12-06 | `@sm` (River) | Rascunho (Draft) a partir da linha B-38 do plano e da D2 da `LAB-FIX-006`. Levantamento por leitura de código em `cf57a70`; estado atual reproduzido por execução isolada. Aguarda `@po`. |
| 2026-12-06 | `@po` (Pax) | Validada: GO 9/10, Status Draft → Ready. D1 a D6 decididas (Alternativa A com ajuste; dois textos; "Aguarde" só nos novos; contador de cota não muda o texto; D5 confirmada com 502 sem código no AC4; AC5 dentro, com as três origens). AC1 com os literais finais; AC2 com seis linhas de igualdade exata; AC5 com harness conferido por teste descartável; M3 sem condição e M15 a M17 novas. Terceira origem de `AUTHORIZATION_UNAVAILABLE` (`clinics`) acrescentada. Risco de outra camada julgado (proxy não emite os códigos). Texto do plano (B-38 "Implementada" e "Concluída") e linha nova B-55. |
| 2026-12-06 | `@dev` (Dex) | Implementada: testes primeiro (`ab68560`, 6 vermelhos pelo texto de dúvida), correção mínima em `manualExamAmbiguousMessage` (`cecc72f`), M1 a M17 e duas extras mortas, gate local verde (1224 testes, piso de cobertura OK). Status Ready → Ready for Review. |
| 2026-12-07 | `@qa` (Quinn) | Gate CONCERNS, sem bloqueio: TDD e 46 mutações refeitos (41 mortas, 1 equivalente, 4 lacunas de regressão fora do diff, TEST-LF13-01 a 03); traço "nada foi salvo" verdadeiro; gate local verde (1224/1224, piso OK). Seção "QA Results" e gate `docs/qa/gates/LAB-FIX-013-*.yml`. |
| 2026-12-07 | `@dev` (Dex) | Achados do gate corrigidos só com testes (`1c64b12`): TEST-LF13-01 (catch da rota travado em 500 `INTERNAL`; nenhum erro da RPC emite os códigos de "nada salvo"), TEST-LF13-03 (código com espaço cai na dúvida) e TEST-LF13-02 (guardrail de fonte do `submitter.reset()`). Q18, Q10, Q11 e Q15 agora mortas; gate local verde (1232/1232, piso OK). Aguarda reconferência do `@qa`. |
| 2026-12-07 | `@qa` (Quinn) | Reconferência do gate (iteração 2), PASS: TEST-LF13-01 a 03 fechadas por execução (Q18, Q10, Q11 e Q15 mortas; Q18 também na suíte inteira); 23 mutações da reconferência (16 mortas, 4 vivas ofuscadas em INFO, 3 sondas); gate local verde (1262/1262, base `33929ce` 1240, piso OK). COND-LF13-02 cumprida; COND-LF13-01 (CI do PR) aberta. Só "QA Results" e esta linha. |
| 2026-12-07 | 1.0 | PR #78 mesclado (`b5579ad`); CI do PR: run `47726927285` (`pull_request`, cabeça `a430b68`, tentativa 1): 12 jobs success e 1 skipped, sem repetição de teste; "Quality Gates" com 1262 testes, `src/lib/**` 94.10%, 93.34% e 94.11% contra o piso 93/92/92 e `src/app/api/**` 91.97%, 86.58% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 178 passed e 4 skipped; "E2E Smoke" 3 passed em cada um dos três navegadores. CI do `main`, run `47727646644` (`push`, `b5579ad`, tentativa 1): 12 jobs success e 1 skipped, sem repetição de teste, 1262 testes, "Piso de cobertura: OK."; Vercel no commit: *Deployment has completed*. Plano atualizado (B-38 Concluída; linha B-55 nova); anotações de fechamento nos gates da LAB-FIX-006 e da LAB-FIX-003. Os hashes citados nesta story antes desta linha são anteriores ao rebase (INFO-LF13-09 do gate); valem os do gate e do PR. Status: Done | orquestrador (@devops) |
