# REL-FIX-019 — `results-local`: textos acentuados, "nesta tentativa" alinhado e texto fixo para a queda de conexão

**Status:** Done (2026-12-07; mesclada pelo PR #81, merge `82c729c`; gate do `@qa` PASS; CI do PR: run `47732082869` (`pull_request`, cabeça `a36a966`, tentativa 1): 12 jobs success e 1 skipped, sem repetição de teste; "Quality Gates" com 1276 testes, `src/lib/**` 94.11%, 93.36% e 94.13% contra o piso 93/92/92 e `src/app/api/**` 92.10%, 86.83% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 188 passed e 4 skipped; "E2E Smoke" 3 passed em cada um dos três navegadores. Falta a prova em navegador com a conexão derrubada, com o dono, A-09.)
**Tipo:** correção de mensagem (SDC) · **Data:** 2026-12-07 · **Validação:** `@po` (Pax), GO 9/10 em 2026-12-07 (ver "Validação do @po" e "Decisões do @po")
**Origem:** item **B-40** de `docs/plano-conclusao-2026-12.md:100` ("Textos que a tela de `results-local` mostra: `LocalExtractionReview.tsx` exibe o `error` do servidor, e várias mensagens da rota estão sem acento ... a mensagem do tutor no `LOOKUP_FAILED` diz 'Nada foi salvo' sem 'nesta tentativa' (a da `REL-FIX-011` já diz); queda de conexão mostra o texto em inglês do navegador. Acentuar, alinhar 'nesta tentativa' e dar texto fixo à falha de rede, atualizando os literais dos testes"; critério do plano: "Testes com os literais novos; nenhuma mudança de status ou `code`; `lint`, `typecheck` e `test` verdes"). Nasceu da decisão **D5** da `REL-FIX-011`.
**Executor:** @dev · **Gate:** @qa · **Estimativa:** P, 0,25 dia (a do plano). Sem banco, sem migration, sem E2E.
**Dependência:** B-17 (a do plano) e `REL-FIX-018` (B-39, gate PASS; a cabeça `fd6e4d3` já a contém: o 409 `PDF_NOT_FOUND` e o 503 do storage existem em `route.ts:148-162`). Árvore do levantamento: `fd6e4d3`.

## Problema

### Em linguagem simples

Quando a médica veterinária confere os valores lidos de um laudo e clica em "Salvar valores conferidos e gerar tabela", a tela mostra, num alerta amarelo, o texto que o servidor devolve. Hoje:

1. Algumas dessas mensagens vêm **sem acento** ("Laudo nao encontrado", "Este laudo nao esta mais pendente"): parecem erro de digitação num sistema clínico, e quem lê duvida do resto.
2. A mensagem de falha ao ler o tutor diz "Nada foi salvo" **sem** "nesta tentativa". A diferença importa: num reenvio com a mesma chave, uma tentativa anterior pode ter gravado; "nesta tentativa" é a forma verdadeira (as mensagens do pet e do storage já a usam).
3. Se a **internet cair** no meio do envio, a tela mostra o texto bruto do navegador, em inglês ("Failed to fetch" no Chrome; texto parecido em outros navegadores), sem dizer o que fazer nem se algo foi salvo.

### No código (conferido por leitura em `fd6e4d3`)

**Inventário das respostas `error` da rota** (`web/src/app/api/laudos/[id]/results-local/route.ts`). "Muda" = esta story altera o texto; status e `code` nunca mudam.

| # | `route.ts` | Status | `code` | Texto hoje | Muda? |
|---|---|---|---|---|---|
| 1 | `:44` | 400 | `VALIDATION` | `Laudo invalido` | sim (D2; não aparece na tela: o id vem de um UUID) |
| 2 | `:55` | 429 | `RATE_LIMITED` | `Muitas extrações em sequência. Aguarde e tente novamente.` | não (já correto) |
| 3 | `:61` | 503 | `RATE_LIMIT_UNAVAILABLE` | `Não foi possível validar o limite de extração.` | não (já correto) |
| 4 | `:78` | 503 | `LOOKUP_FAILED` | `Nao foi possivel verificar o laudo` | sim (D2; **aparece na tela**, achado além das cinco do plano) |
| 5 | `:81` | 404 | `NOT_FOUND` | `Laudo nao encontrado` | **sim** (plano) |
| 6 | `:84` | 403 | `FORBIDDEN` | `Acesso negado` | não (sem acento a pôr) |
| 7 | `:90` | 409 | `STATE_CONFLICT` | `Este laudo nao esta mais pendente` | **sim** (plano) |
| 8 | `:104` | 409 | `PATH_MISMATCH` | `Caminho do laudo invalido` | **sim** (plano) |
| 9 | `:118` | 503 | `LOOKUP_FAILED` | `Não foi possível consultar o cadastro do paciente. Nada foi salvo nesta tentativa: tente salvar de novo.` | não (`REL-FIX-011`) |
| 10 | `:123` | 404 | `PET_NOT_FOUND` | `Paciente nao encontrado` | **sim** (plano) |
| 11 | `:138` | 503 | `LOOKUP_FAILED` | `Não foi possível consultar o cadastro do tutor. Nada foi salvo: tente salvar de novo.` | **sim** ("nesta tentativa", plano) |
| 12 | `:153` | 503 | `LOOKUP_FAILED` | `Não foi possível conferir o PDF do laudo agora. Nada foi salvo nesta tentativa: aguarde um instante e tente salvar de novo.` | não (`REL-FIX-018`) |
| 13 | `:159` | 409 | `PDF_NOT_FOUND` | `O PDF ainda nao foi confirmado no armazenamento` | **sim** (plano; só o texto, status e `code` iguais à B-39) |
| 14 | `:185` | `mapped.status` | `mapped.code` | vem de `mapLabSubmissionError` (`web/src/lib/lab/lab-submission.ts:46-68`) | não (já acentuado: `Laudo não encontrado.`, `Paciente não encontrado.`, `Este laudo não está mais pendente.`, `Caminho do laudo inválido.`, ...) |
| 15 | `:191`, `:194`, `:197`, `:199` | 403 / 413 / 415 / 400 | `CSRF_REJECTED` / `PAYLOAD_TOO_LARGE` / `UNSUPPORTED_MEDIA_TYPE` / `VALIDATION` | `error.message` das classes de `web/src/lib/api-validation.ts` (`:12-28`, `:93`, `:150-166`...), da chave de envio (`lab-submission.ts:26`) e de `reviewed-result.ts` (`:26`, `:34`, `:41`, `:54`, `:76`, `:85`... `:149`) | não (compartilhadas com outras rotas; ver "Fora de escopo") |
| 16 | `:201` | 500 | `INTERNAL` | `Erro interno inesperado` | não (sem acento a pôr) |
| 17 | `:48` | 401/403/503 | do `authorizeClinicalRoute` | `authorizationFailureJson` (`web/src/lib/server-api-response.ts:28-36`: `Nao autenticado`, `Acesso nao autorizado`, `Clinica ativa nao confirmada`, `Nao foi possivel validar a autorizacao`) | não (compartilhada; ver "Fora de escopo") |

Contagem (corrigida pelo `@po`): **14 literais próprios** na rota, as linhas 1 a 13 **e a 16** (`:201`, `Erro interno inesperado`, também é literal da rota; o rascunho contava 13 e tratava o 16 à parte). **6 mudam pelo plano** (linhas 5, 7, 8, 10 e 13, as cinco sem acento citadas, mais a 11, o tutor sem "nesta tentativa") e **2 mudam por achado** (linhas 1 e 4, aceitas em D2). Total: 8 textos mudam; os outros 6 próprios (2, 3, 6, 9, 12 e 16) ficam idênticos (AC6). As linhas 14, 15 e 17 não são literais da rota.

**O que a tela faz** (`web/src/components/lab/LocalExtractionReview.tsx`; por leitura, não executado em navegador):

| Caso | Onde | O que aparece no alerta (`:231-236`) |
|---|---|---|
| Resposta com `error` (qualquer status não-2xx) | `:160-162` lança `Error(body?.error ...)`; `:165-167` faz `setError(reason.message)` | o `error` do servidor, **tal como vem** (hoje, os sem acento) |
| Resposta sem JSON (ex.: 502 do proxy com HTML): `sent.json().catch(() => null)` em `:158` deixa `body = null` | `:160-162` | texto fixo em português `Não foi possível salvar os valores revisados.` (`:161`) |
| Resposta 2xx com `ok: true` mas sem `data` | `:160-162` | o mesmo texto fixo acima |
| **`fetch` rejeita** (queda de conexão, DNS, aborto) | `:152` rejeita dentro do `submit`; o `catch` de `:165-167` faz `setError(reason.message)` | **`reason.message` cru do navegador**: `TypeError`, "Failed to fetch" (Chrome/Edge), "NetworkError when attempting to fetch resource." (Firefox), "Load failed" (Safari) |

Prova do que o `catch` recebe: por execução no Node 24 (`node -e "fetch('http://127.0.0.1:1').catch(e=>console.log(e.name+' | '+e.message))"`) a saída é `TypeError | fetch failed`; o `catch` de `:165-167` usa `reason instanceof Error ? reason.message : ...`, e `TypeError` é `Error`, logo o texto do navegador vai para a tela. Os três textos de navegador acima são do conhecimento geral do `@sm` e **não foram executados** em navegador (não conferido). Não há `AbortController` neste envio (nenhum `signal`, `:152-157`), então o único `reason` que não é o `Error` lançado em `:161` é o do `fetch` ou do `submit`.

Efeitos que valem para o texto novo da rede (por leitura): o `catch` faz `setPhase('review')` e não zera rascunho, seleção nem confirmação (`:165-167`); o botão volta a ficar habilitado (`canSaveLocalReview`, `local-review.ts:61-68`); o submissor **mantém a chave de idempotência depois de falha** (`lab-submission.ts:100-111`, só troca a chave em sucesso; prova: `frontend-safety.test.ts:1137-1175`); a RPC é idempotente pela chave (`route.ts:173-179`; no banco, `supabase/migrations/20261201120300_iter002_review_and_transactional_results.sql:272-296`; detalhes conferidos pelo `@po` em "Validação do @po"). Logo: reenviar depois da queda é seguro e não duplica. Mas, na queda de rede, **o servidor pode ter gravado e a resposta se perdeu**: o texto **não pode dizer "nada foi salvo"** (ver D3).

### Textos que a tela de outros lugares já usa para rede (para alinhar o tom, D3)

`grep` de "Verifique sua conexão" em `web/src`: `LaudoUploader.tsx:44` (`GENERIC_UPLOAD_ERROR`), `LoginForm.tsx:184`, `ProfileForm.tsx:92` etc. (frase fixa por componente). O helper `web/src/lib/client-mutation.ts:85-90` devolve só o `code: 'NETWORK'` (sem texto); o texto mora no chamador (`web/src/lib/lab/manual-entry-input.ts:166-180`, `manualExamAmbiguousMessage`). **Não há helper de texto de rede reutilizável** por este componente: ele chama `fetch` direto dentro do submissor e precisa do `data` da resposta, que `requestJsonMutation` descarta (`client-mutation.ts:79-84` só devolve `id`). Não trocar o cliente HTTP (fora de escopo).

### Testes e consumidores dos literais atuais (`grep` em `web/src`, `web/tests`, `web/tests/e2e`, `docs`)

| Literal | Onde |
|---|---|
| `O PDF ainda nao foi confirmado no armazenamento` | `route.ts:159`; `web/tests/unit/api-handlers-laudos.test.ts:705` (constante `LOCAL_PDF_NOT_FOUND`; o comentário de `:700-702` diz "a acentuação é da B-40"). Usada pelo teste de PDF ausente (AC5 da `REL-FIX-018`) |
| `Paciente nao encontrado` | `route.ts:123`; `api-handlers-laudos.test.ts:936` (`deepEqual` do corpo, teste `REL-FIX-011 AC8`). **Também** em `web/src/app/api/lab/pacientes/[petId]/exames-manuais/route.ts:81` e `web/src/lib/lab/laudo-reservation.ts:24` (`Paciente nao encontrado.`, testado em `web/tests/unit/laudo-reservation-contracts.test.ts:19`): **outras rotas, fora de escopo** |
| `Nada foi salvo: tente salvar de novo.` (tutor) | `route.ts:138`; `api-handlers-laudos.test.ts:881`. **Também** em `exames-manuais/route.ts:96` (outra rota, fora de escopo) |
| `Laudo nao encontrado`, `Este laudo nao esta mais pendente`, `Caminho do laudo invalido`, `Laudo invalido`, `Nao foi possivel verificar o laudo` | **só** em `route.ts`; **nenhum teste confere o texto** (os testes de `api-handlers-laudos.test.ts:674-693` e `:842-870` conferem status e `code`). Hoje uma regressão de texto nessas linhas passa despercebida: os ACs abaixo passam a cobri-las |
| `Failed to fetch` / texto do navegador | nenhum teste; **nenhum teste de `LocalExtractionReview.tsx`** confere texto de tela (só `guardrails/csp-e-headers.test.ts:260` e `guardrails/rotas-e-autorizacao.test.ts:640-646` leem o **fonte** do componente por regex) |
| E2E (`web/tests/e2e`) | só `api-security.spec.ts:11` cita `results-local` (401 sem sessão); nenhum literal de texto |

## Valor

Quem confere laudos lê mensagens em português correto e consistente; sabe, na falha do cadastro do tutor, que nada foi salvo **nesta tentativa**; e, quando a conexão cai, lê uma instrução clara em português (que o salvamento **não foi confirmado**, que os valores continuam na tela e que reenviar não duplica) em vez de "Failed to fetch". Nenhum comportamento muda: mesmos status, mesmos `code`, mesma ordem de checagens, mesmos logs.

## Comportamento esperado

### Textos novos da rota (acento e alinhamento; status e `code` intocados)

| # | Local | Texto novo (letra a letra) |
|---|---|---|
| 5 | `:81` | `Laudo não encontrado` |
| 7 | `:90` | `Este laudo não está mais pendente` |
| 8 | `:104` | `Caminho do laudo inválido` |
| 10 | `:123` | `Paciente não encontrado` |
| 11 | `:138` | `Não foi possível consultar o cadastro do tutor. Nada foi salvo nesta tentativa: tente salvar de novo.` |
| 13 | `:159` | `O PDF ainda não foi confirmado no armazenamento` |
| 1 | `:44` (D2) | `Laudo inválido` |
| 4 | `:78` (D2) | `Não foi possível verificar o laudo` |

Sem ponto final nos curtos, como hoje (a versão de `mapLabSubmissionError` leva ponto; D1).

### Texto fixo da falha sem resposta (decidido pelo `@po`, D3)

> `Não foi possível confirmar o salvamento. Os valores continuam na tela. Verifique a conexão e salve de novo: o mesmo envio não será duplicado.`

(letra a letra; 3 frases; sem travessão, sem inglês, sem "nada foi salvo"). Aparece no mesmo alerta (`:231-236`) **no lugar** de `reason.message` sempre que o motivo capturado **não** é o erro controlado da resposta do servidor: `fetch` rejeitado (queda de conexão, DNS, qualquer `TypeError` de rede de qualquer navegador), e também qualquer outro motivo inesperado (exceção vinda de `onSaved`, valor que não é `Error`). Por isso o texto **não afirma a causa** ("a conexão falhou" saiu da proposta do `@sm`): ele só diz o que é verdade em todos esses casos (o salvamento não foi confirmado) e o que fazer. Não aparece nunca o texto do navegador nem `reason.message` de erro não controlado.

Os demais casos ficam como estão: resposta com `error` mostra o `error` do servidor, tal como vem; resposta sem JSON ou sem `data` (ou `ok` falso sem `error`) mostra `Não foi possível salvar os valores revisados.` (`:161`).

Onde mora o texto (D4): em `web/src/lib/lab/local-extraction/local-review.ts`, no padrão já usado por `photoErrorMessage` (`web/src/lib/lab/local-extraction/photo-intake.ts:93-97`: classe própria + `instanceof` + texto fixo de reserva):

- uma classe exportada para o erro controlado da resposta (nome a critério do `@dev`, por exemplo `LocalSaveResponseError extends Error`), lançada pelo componente em `:160-162` no lugar do `new Error(...)` atual, com a mesma mensagem de hoje (`body?.error ?? 'Não foi possível salvar os valores revisados.'`);
- uma função pura exportada (por exemplo `localSaveFailureMessage(reason: unknown): string`): se `reason instanceof` a classe controlada, devolve `reason.message`; em qualquer outro caso, devolve o texto fixo acima (constante exportada, por exemplo `LOCAL_SAVE_UNCONFIRMED_MESSAGE`).
- A distinção é **só** por `instanceof` da classe controlada. É proibido decidir por `reason.name`, por `reason.message` ou por `instanceof TypeError` (um `Error` comum com o texto `Laudo não encontrado` não é controlado e recebe o texto fixo).
- O `catch` de `LocalExtractionReview.tsx:165-167` passa a ser `setPhase('review')` + `setError(localSaveFailureMessage(reason))`, nada mais: não zera rascunho, seleção nem confirmação e não chama `submitter.reset()`.
- Restrição do guardrail existente `web/tests/unit/guardrails/ui-e-textos.test.ts:613-626`: `local-review.ts` não pode conter `fetch(` (nem em comentário), `XMLHttpRequest`, `console.*` nem nomes de IA; escreva "requisição" ou "envio" nos comentários.

## Critérios de Aceitação

Dados sintéticos do harness (`IDS`, "Pet Sintetico", "Tutor Sintetico"). Todos os literais são escritos **à mão** no teste, nunca importados da rota.

1. **AC1 (acentos da rota, um por um):** `POST /api/laudos/[id]/results-local` responde, com `assert.deepEqual` do JSON inteiro (`{ ok: false, error, code }`) e o mesmo status de hoje: (a) laudo inexistente e laudo de outra clínica → 404, `{ error: 'Laudo não encontrado', code: 'NOT_FOUND' }`; (b) laudo em estado `erro` → 409, `{ error: 'Este laudo não está mais pendente', code: 'STATE_CONFLICT' }`; (c) path de outra clínica → 409, `{ error: 'Caminho do laudo inválido', code: 'PATH_MISMATCH' }`; (d) pet ausente sem erro → 404, `{ error: 'Paciente não encontrado', code: 'PET_NOT_FOUND' }`; (e) `list` do storage sem `original.pdf` → 409, `{ error: 'O PDF ainda não foi confirmado no armazenamento', code: 'PDF_NOT_FOUND' }`. Falha **antes** da correção (texto sem acento).
2. **AC2 (tutor alinhado):** falha ao ler o tutor → 503, `{ error: 'Não foi possível consultar o cadastro do tutor. Nada foi salvo nesta tentativa: tente salvar de novo.', code: 'LOOKUP_FAILED' }`; log e demais asserções do teste de `api-handlers-laudos.test.ts:872-890` iguais às de hoje.
3. **AC3 (itens de D2, aceitos pelo `@po`):** id que não é UUID (`'nao-uuid'`, como em `api-handlers-laudos.test.ts:624`) → 400, `{ error: 'Laudo inválido', code: 'VALIDATION' }`, zero chamadas ao banco; falha de leitura do laudo → 503, `{ error: 'Não foi possível verificar o laudo', code: 'LOOKUP_FAILED' }`, com a linha de log exata de hoje (`['[POST /api/laudos/:id/results-local] laudo lookup failed', { code: <código do erro sentinela> }]`, `:77`) e nada gravado.
4. **AC4 (nada mais muda na rota):** nenhum status, `code`, ordem de checagem, log (`console.error`), cabeçalho (`privateApiJson`), cota ou gravação muda. Prova: o `git diff` de `route.ts` contém **apenas** troca de literais de string dentro de `error:` (nenhuma linha de lógica); os testes existentes que conferem status, `code`, `logs`, `assertNothingWritten`, `rpcCalls` e `storageCalls` passam **sem edição** (exceto a troca de literais dos AC1 a AC3).
5. **AC5 (não regressão da B-39):** o 503 `LOOKUP_FAILED` do storage segue com o mesmo status, `code` e **o mesmo texto de hoje** (`Não foi possível conferir o PDF do laudo agora. Nada foi salvo nesta tentativa: aguarde um instante e tente salvar de novo.`), a mesma linha de log (`{ code: statusCode || 'UNKNOWN' }`) e zero RPC; o 409 `PDF_NOT_FOUND` segue 409 com o `code` `PDF_NOT_FOUND`, sem log, uma consulta ao storage e zero RPC; **só o texto do 409 ganha acento**. Os testes da `REL-FIX-018` (`api-handlers-laudos.test.ts:699-835`) passam sem edição, exceto a constante `LOCAL_PDF_NOT_FOUND` (`:703-707`) e o comentário de `:700-702`.
6. **AC6 (textos que não mudam):** os literais 2, 3, 6, 9, 12 e 16 do inventário seguem **idênticos** (`Muitas extrações em sequência. Aguarde e tente novamente.`, `Não foi possível validar o limite de extração.`, `Acesso negado`, o do pet `:118`, o do storage `:153`, `Erro interno inesperado`), cada um fixado por `deepEqual` do corpo inteiro com status e `code` (o 403 `FORBIDDEN` de "vet não autor" em `:674-693` hoje só confere status e `code`: passa a conferir o corpo). Onde já existe `deepEqual` do corpo, basta o teste existente.
7. **AC7 (falha sem resposta, texto fixo):** `localSaveFailureMessage` devolve **exatamente** `Não foi possível confirmar o salvamento. Os valores continuam na tela. Verifique a conexão e salve de novo: o mesmo envio não será duplicado.` (literal escrito à mão no teste) para cada um destes motivos: `new TypeError('Failed to fetch')`, `new TypeError('NetworkError when attempting to fetch resource.')`, `new TypeError('Load failed')`, `new TypeError('fetch failed')`, `new Error('SENTINELA_INTERNA_db')`, `new Error('Laudo não encontrado')` (Error comum com texto de servidor: não é controlado), `new DOMException('x', 'AbortError')`, `'texto solto'`, `undefined` e `null`. Em todos, o resultado **não contém** `fetch`, `Failed`, `NetworkError`, `Load failed`, `TypeError` nem `SENTINELA`. Falha antes da correção (a função não existe; o `catch` mostra `reason.message`).
8. **AC8 (erro controlado segue mostrando o servidor):** para a classe controlada, a função devolve a mensagem dela sem alteração: (a) `Laudo não encontrado` (texto de servidor) → `Laudo não encontrado`; (b) o texto de 503 do storage da `REL-FIX-018` → o mesmo texto, letra a letra; (c) a classe criada com a mensagem de reserva `Não foi possível salvar os valores revisados.` → esse texto. E um teste da forma como o componente monta a mensagem controlada (função ou trecho exportado, a critério do `@dev`, ou o próprio guardrail do AC9) prova que `body` nulo (resposta sem JSON), `ok: false` sem `error` e `ok: true` sem `data` levam a `Não foi possível salvar os valores revisados.`. Os ramos novos de `local-review.ts` ficam 100% cobertos (linhas, ramos e funções), para não baixar o piso de `src/lib/**` (93/92/92).
9. **AC9 (o componente usa a função, prova por fonte):** um guardrail por fonte (estilo `guardrails/rotas-e-autorizacao.test.ts:640-646`) lê `LocalExtractionReview.tsx`, isola o corpo de `saveReviewedResults` (do `async function saveReviewedResults` até o próximo `function`/`if (phase === 'saved')`) e confere: (a) importa a função e a classe de `@/lib/lab/local-extraction/local-review`; (b) o `catch` contém `setError(localSaveFailureMessage(reason))` (o motivo é passado; uma constante fixa no `setError` não serve); (c) o erro da resposta é lançado com `new <ClasseControlada>(` e o trecho não contém `throw new Error(`; se a montagem da mensagem controlada não for extraída para função testada (AC8), o guardrail confere o trecho literal `body?.error ?? 'Não foi possível salvar os valores revisados.'`; (d) o trecho **não** contém `reason.message` nem `.message` dentro de `setError(`; (e) o `catch` não contém `setDraft`, `setConfirmed` nem `submitter.reset`. O guardrail existente de `rotas-e-autorizacao.test.ts:640-646` (chave criada uma vez, `submitter.inFlight`) segue verde sem edição. Limite declarado: prova por fonte, sem navegador (D5).
10. **AC10 (texto fixo: conteúdo):** o literal fixo é o da D3, letra a letra; o teste confere também, por `doesNotMatch`, que ele não contém `/nada foi salvo/i`, `/[—–]/` nem `/fetch|error|network|failed/i`, e por `match` que contém `não foi possível confirmar o salvamento`, `continuam na tela`, `salve de novo` e `não será duplicado`. A promessa "não será duplicado" está comprovada no código (ver "Validação do @po": chave mantida entre tentativas, RPC idempotente pela chave e laudo já concluído recusa chave nova).
11. **AC11 (invariantes e escopo):** sem PII em log, evento ou relatório (nenhum `console.*` novo; o texto da rede é fixo e não carrega dado do erro); nenhuma mudança de autorização, tenancy, RLS ou cliente de serviço; `git diff --name-only` mostra só os arquivos da File List; nenhum arquivo de `supabase/`, nenhum `package.json`, nenhum `web/tests/coverage-floor.json`, nenhuma calculadora; `lab-submission.ts`, `client-mutation.ts`, `api-validation.ts` e `server-api-response.ts` **não mudam**.
12. **AC12 (falha antes, passa depois):** o `@dev` registra no Dev Agent Record a saída dos testes de AC1 a AC3, AC6 (corpo do 403), AC7 a AC10 **falhando** contra o código sem a mudança e **passando** depois, e a saída de AC4 a AC6 verde nos dois momentos.
13. **AC13 (gate):** da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes (mais `npm run check:migrations`, que segue verde por não haver migration); piso de `web/tests/coverage-floor.json` respeitado (a função nova é pura e coberta por AC7 e AC8).
14. **AC14 (mutações):** ver a tabela abaixo; cada uma derruba ao menos um teste; sobrevivente vira teste novo ou é declarada equivalente com o motivo.

## Mutações que `@dev` e `@qa` devem matar (AC14)

| # | Mutação | Teste que deve cair |
|---|---|---|
| M1 | Voltar um dos oito textos da rota para a forma sem acento (uma mutação por texto: `:44`, `:78`, `:81`, `:90`, `:104`, `:123`, `:159`) | AC1 (a a e) e AC3 |
| M2 | Tirar "nesta tentativa" do texto do tutor (`:138`) | AC2 |
| M3 | Trocar o status de qualquer resposta alterada (ex.: 404 de laudo vira 403; 409 do PDF vira 503) | AC1, AC3, AC5 |
| M4 | Trocar o `code` de qualquer resposta alterada (ex.: `PDF_NOT_FOUND` vira `LOOKUP_FAILED`; `NOT_FOUND` vira `PET_NOT_FOUND`) | AC1, AC3, AC5 |
| M5 | Acentuar também um texto que não deve mudar (ex.: `Acesso negado` vira `Acesso negado.`; tirar o ponto de `Erro interno inesperado`) | AC6 |
| M6 | Mudar o texto do 503 do storage ou do pet (`:153`, `:118`) | AC5, AC6 |
| M7 | Acentuar o 409 `PDF_NOT_FOUND` **e** trocar o status dele para 503 | AC1(e), AC5 |
| M8 | Reordenar as checagens (ex.: mover a conferência do storage para antes do tutor) | AC4 (testes existentes de ordem e `assertNothingWritten`) |
| M9 | Adicionar ou remover um `console.error` na rota | AC4 (`logs` exatos dos testes do pet, tutor e storage) |
| M10 | Tirar o texto fixo da falha de rede (a função volta a `reason instanceof Error ? reason.message : ...`) | AC7 |
| M11 | Mostrar `error.message` cru só quando for `TypeError` de outro formato (ex.: `Load failed`) | AC7 (os quatro textos de navegador) |
| M12 | A função devolve o texto fixo também para o erro controlado (esconde o `error` do servidor) | AC8 (a) e (b) |
| M13 | A função devolve `reason.message` para erro desconhecido (`Error('SENTINELA_INTERNA_db')`) | AC7 |
| M14 | Trocar o texto fixo por um que diga "nada foi salvo" | AC7 (literal), AC10 (`doesNotMatch(/nada foi salvo/i)`) |
| M15 | Texto fixo com palavra em inglês ou sem acento | AC7, AC10 |
| M16 | O componente deixa de usar a função (volta `setError(reason.message)` no `catch`) | AC9 (b) e (d) |
| M17 | Resposta sem JSON deixa de mostrar `Não foi possível salvar os valores revisados.` (ex.: reserva trocada ou `?? ''`) | AC8 (c) e a prova da montagem (função ou AC9 (c)) |
| M18 | O componente aplica o texto fixo sempre (`setError(LOCAL_SAVE_UNCONFIRMED_MESSAGE)` ou `localSaveFailureMessage(undefined)`), escondendo o `error` do servidor | AC9 (b) |
| M19 | O componente volta a lançar `new Error(body?.error ...)` em vez da classe controlada (o `error` do servidor passaria a virar texto fixo) | AC9 (c) |
| M20 | A função distingue o erro controlado por `reason.name`, por `reason.message` ou por `!(reason instanceof TypeError)` | AC7 (`Error('Laudo não encontrado')` comum e `Error('SENTINELA_INTERNA_db')` recebem o texto fixo) |
| M21 | Trocar status ou `code` de qualquer uma das 8 respostas alteradas, inclusive `:44` (400 vira 422; `VALIDATION` vira `NOT_FOUND`), `:78` (503 vira 500; `LOOKUP_FAILED` vira `NOT_FOUND`) e `:138` (`LOOKUP_FAILED` vira `SAVE_FAILED`) | AC1, AC2, AC3 (`deepEqual` do corpo e `equal` do status) |
| M22 | Acentuar só no teste: o literal novo escrito no teste, a rota sem mudança; ou o teste passa a importar/ler o texto da rota em vez de escrevê-lo à mão | AC12 (é o vermelho registrado); o `@qa` confere por `grep` que nenhum teste importa literal de `route.ts` nem do componente |
| M23 | O `catch` passa a zerar rascunho, seleção ou confirmação, ou chama `submitter.reset()` (quebraria "os valores continuam na tela" e "não será duplicado") | AC9 (e) |
| M24 | `local-review.ts` ganha `fetch(` (inclusive em comentário) ou `console.*` | guardrail existente `ui-e-textos.test.ts:613-626` |
| M25 | Mudar a linha de log do 503 de `:77-78` ao acentuar | AC3 (linha de log exata) |

Mutantes equivalentes, se houver, são declarados com o motivo.

## Tarefas

- [x] 1. Reproduzir o vermelho: nos testes de `api-handlers-laudos.test.ts`, escrever à mão os literais novos (AC1 a AC3, AC5 e AC6), incluindo asserções de texto para os casos que hoje só conferem status e `code` (`:674-693`, `:842-870`); rodar contra a árvore atual e guardar a saída (AC12).
- [x] 2. Escrever os testes da função de mensagem de rede (AC7, AC8, AC10) em arquivo `node:test` novo ou existente da área `local-extraction` (a escolher pelo `@dev`), vermelhos antes da correção.
- [x] 3. `web/src/app/api/laudos/[id]/results-local/route.ts`: trocar **só** os literais dos oito textos (`:44`, `:78`, `:81`, `:90`, `:104`, `:123`, `:138`, `:159`) (AC1 a AC4).
- [x] 4. `web/src/lib/lab/local-extraction/local-review.ts`: classe do erro controlado, constante do texto fixo (D3) e função pura `localSaveFailureMessage` (D4); `web/src/components/lab/LocalExtractionReview.tsx` (`:160-167`): lançar a classe controlada em `:161` e usar a função no `catch`, sem mudar fase, rascunho, seleção, confirmação nem chave de idempotência (AC7 a AC10). Sem `fetch(` nem `console.*` em `local-review.ts` (guardrail `ui-e-textos.test.ts:613-626`).
- [x] 5. Atualizar `LOCAL_PDF_NOT_FOUND` e o comentário de `api-handlers-laudos.test.ts:700-707`, e o literal de `:936` (AC5).
- [x] 6. Guardrail por fonte do componente (AC9).
- [x] 7. Rodar, da raiz, `npm run lint`, `npm run typecheck`, `npm test`, `npm run check:migrations`; registrar cobertura antes e depois (AC13).
- [x] 8. Preparar para o `@qa` as mutações M1 a M25 (comando e diff de cada uma), rodar e registrar (AC14).
- [x] 9. `git diff --name-only`, File List, Dev Agent Record, Change Log (AC11).

## Riscos

1. **O texto da rede não pode afirmar "nada foi salvo".** A queda pode acontecer depois de a RPC gravar e antes de a resposta chegar. O texto proposto diz "não foi possível confirmar" e que o reenvio não duplica (chave mantida). AC10 e M14 guardam isso.
2. **Acento em literal compartilhado.** O mesmo texto sem acento existe em outras rotas e módulos (ver "Fora de escopo"); acentuar só a `results-local` deixa o sistema com mensagens iguais em dois formatos. É aceito: o plano limita a linha à `results-local`, e as outras viram linha nova.
3. **Mensagens sem teste hoje.** Cinco dos oito literais não têm asserção de texto; quem os desacentuar de novo não quebra nada. Os ACs fecham isso, mas o `@qa` confere por mutação (M1).
4. **Conflito com trabalho em paralelo.** A B-58 (pendências low da `REL-FIX-018`) edita a mesma rota e o mesmo arquivo de teste perto de `:148-160` e `:699-835`. A B-40 só troca literais, mas pode haver conflito textual de merge; rebasear antes de abrir PR. Ordem decidida pelo `@po`: **B-40 antes da B-58** (D7).
5. **Tela sem prova em navegador.** A função de mensagem é testada, o componente por fonte; o alerta real com a conexão derrubada não é exercitado (D5). A conferência manual fica com o dono.
6. **Reenvio depois de editar valores.** Se a primeira tentativa gravou e a pessoa editar valores antes de salvar de novo, a mesma chave com conteúdo diferente volta 409 `IDEMPOTENCY_CONFLICT` com o texto já existente ("Este formulário já foi salvo com outros valores. Recarregue a página e confira a planilha antes de lançar de novo.", `lab-submission.ts:52`). Nada é duplicado (a promessa do texto fixo segue verdadeira) e a mensagem seguinte orienta. Aceito, sem AC.

## Decisões abertas para o @po (propostas do `@sm`; decididas em "Decisões do @po")

- **D1 — Redação dos textos curtos da rota.** **Recomendação:** só acentuar, sem mexer em pontuação nem em palavras (tabela "Textos novos da rota"): menor diff, nenhum risco de mudar significado. Alternativa: alinhar ao `mapLabSubmissionError` (`lab-submission.ts:55-61`), que usa ponto final (`Laudo não encontrado.`); aumenta o diff e mexe na pontuação sem pedido do plano.
- **D2 — Entram `:44` (`Laudo invalido`) e `:78` (`Nao foi possivel verificar o laudo`)?** O plano cita cinco textos "e outras"; estes dois estão na mesma rota e também sem acento (o `:78` aparece na tela num 503). **Recomendação: entram** (AC3), por serem da mesma rota, custo de duas linhas e a mesma classe de defeito; o `:44` nunca aparece na tela (o id vem de um UUID), mas deixar um texto sem acento na mesma rota seria incoerente. Se o `@po` recusar, AC3 e M1 (`:44`, `:78`) saem.
- **D3 — Texto da queda de conexão (decisão do `@po`/dono, é texto clínico-operacional).** **Recomendação:** `Não foi possível confirmar o salvamento: a conexão falhou. Seus valores continuam na tela. Verifique a conexão e tente salvar de novo: o mesmo envio não será duplicado.` Alternativas: (B) mais curto, `Sem conexão: não foi possível confirmar o salvamento. Seus valores continuam na tela; tente salvar de novo.` (não promete "não duplica"); (C) o padrão da base, `... Verifique sua conexão e tente novamente.` (`LaudoUploader.tsx:44`), que não diz nada sobre o estado do salvamento (pior aqui). Qualquer que seja, **não** dizer "nada foi salvo".
- **D4 — Onde mora o texto.** **Recomendação:** função pura em `web/src/lib/lab/local-extraction/local-review.ts` (testável por `node:test` sem navegador; precedente `photo-intake.test.ts:52`), usada pelo `catch` de `LocalExtractionReview.tsx:165-167`. Não há helper de rede reutilizável: `client-mutation.ts:85-90` devolve só o `code: 'NETWORK'`, e o texto fica no chamador (`manual-entry-input.ts:166-180`); trocar o cliente HTTP do componente para `requestJsonMutation` descartaria o `data` da resposta e é maior que esta story. Alternativa: constante inline no componente (não testável por `node:test`).
- **D5 — Como provar a tela.** **Recomendação:** (i) unitário da função pura (AC7, AC8, AC10); (ii) guardrail por fonte do componente (AC9), no estilo já usado em `guardrails/rotas-e-autorizacao.test.ts:640-646`; **sem** Playwright. O harness de render (`web/tests/unit/support/render/render.ts`) usa `renderToStaticMarkup` (só o primeiro render), então não dispara o salvamento; E2E de queda de rede exigiria sessão clínica real e não existe hoje para esta tela (`e2e/api-security.spec.ts:11` só prova 401). Alternativa: Playwright com `route.abort()` num fluxo autenticado, pedindo infraestrutura de sessão fora do 0,25 d.
- **D6 — Linhas novas do plano (itens "Fora de escopo" abaixo).** **Recomendação:** abrir uma linha para as mensagens sem acento compartilhadas (candidata B-59) e outra para o `reason.message` cru da leitura local do PDF (candidata B-60).

## Validação do @po (Pax, 2026-12-07, worktree em `1a2af6c`, árvore `web/` e `supabase/` igual a `fd6e4d3`)

**Veredito: GO, 9/10.** Status Draft → Ready. D1 a D7 fechadas em "Decisões do @po" (abaixo); os ACs, as mutações e o comportamento esperado já trazem os literais finais. Nenhuma decisão em aberto para o `@dev`.

### Checklist de 10 pontos (`validate-next-story`)

| # | Ponto | Nota | Observação |
|---|---|---|---|
| 1 | Título e objetivo claros | 1 | Três defeitos de texto, uma tela, nenhum comportamento muda |
| 2 | Descrição completa (problema, estado atual) | 1 | Inventário conferido por leitura do código pelo `@po` (abaixo); uma contagem corrigida |
| 3 | Critérios de aceite testáveis | 1 | Corpos literais com status e `code`; AC7 a AC10 reescritos nesta validação para a regra da D3/D4 (texto fixo para todo motivo não controlado; distinção só por classe) e com casos que cobrem todos os ramos da função nova |
| 4 | Escopo dentro e fora definido | 1 | Fora: textos compartilhados e rotas vizinhas (B-59), leitura local do PDF (B-60), troca de cliente HTTP, E2E |
| 5 | Dependências mapeadas | 1 | B-17 e `REL-FIX-018` (B-39) na base; ordem com a B-58 decidida (D7) |
| 6 | Estimativa compatível | 1 | P, 0,25 d: 8 literais, uma classe, uma constante, uma função de 3 linhas, um guardrail |
| 7 | Valor claro | 1 | Português correto na tela clínica; "nesta tentativa" verdadeiro; queda de conexão com instrução em vez de "Failed to fetch" |
| 8 | Riscos documentados | 1 | "Nada foi salvo", literal compartilhado, mensagens sem teste, conflito com a B-58, tela sem navegador, reenvio com valores editados (risco 6, novo) |
| 9 | Critério de pronto | 1 | AC12 (vermelho antes, verde depois), AC13 (gate e piso), AC14 (M1 a M25) |
| 10 | Alinhamento com plano e com o código | 0,5 | Ajustes feitos nesta validação: contagem de literais (14, não 13); a proposta do `@sm` para a D3 dizia "a conexão falhou" para um ramo que também recebe erros que não são de rede; a D4 deixava ao `@dev` distinguir o erro controlado "por classe/flag ou capturando o `fetch` à parte" sem proibir a distinção por texto; AC9 não provava que o motivo é passado à função. Meio ponto a menos porque o texto real dos navegadores e o alerta com a conexão derrubada seguem sem prova em navegador |

Total 9,5, arredondado para 9.

### Fatos conferidos no código pelo `@po`

- **Rota** (`web/src/app/api/laudos/[id]/results-local/route.ts`): os 14 literais próprios de `error` batem com o inventário em linha, status e `code`: `:44` (400 `VALIDATION`, via `validationError`, `:29-31`), `:55` (429), `:61` (503 `RATE_LIMIT_UNAVAILABLE`), `:78` (503 `LOOKUP_FAILED`, log em `:77`), `:81` (404), `:84` (403), `:90` (409 `STATE_CONFLICT`), `:104` (409 `PATH_MISMATCH`, evento em `:97-103`), `:118` (503), `:123` (404 `PET_NOT_FOUND`), `:138` (503), `:153` (503), `:159` (409 `PDF_NOT_FOUND`), `:201` (500 `INTERNAL`). Os textos citados na story estão letra a letra corretos.
- **Tela** (`web/src/components/lab/LocalExtractionReview.tsx`): resposta não ok, sem JSON ou sem `data` lança `new Error(body?.error ?? 'Não foi possível salvar os valores revisados.')` (`:160-162`); o `catch` (`:165-167`) faz `setPhase('review')` e `setError(reason instanceof Error ? reason.message : ...)`. `fetch` rejeitado cai nesse `catch` com o `TypeError` do navegador. O `catch` não chama `setDraft`, `setConfirmed` nem `submitter.reset`; com `phase === 'review'` o bloco `:238-315` volta a renderizar o rascunho: **"Os valores continuam na tela" é verdade**. Também cai no mesmo `catch` uma exceção de `onSaved` (`:164`) depois de um salvamento bem-sucedido: por isso a D3 não afirma a causa.
- **Promessa "o mesmo envio não será duplicado": comprovada**, por três camadas:
  1. a chave nasce uma vez por montagem do componente (`LocalExtractionReview.tsx:55`, `useState(() => createIdempotentSubmitter())`; nenhuma chamada a `reset` no componente) e é mantida depois de falha (`web/src/lib/lab/lab-submission.ts:100-111`: só troca em `:109`, quando `isSuccess` é verdadeiro; um `send` que rejeita sai pelo `finally` sem trocar); prova executável existente em `web/tests/unit/frontend-safety.test.ts:1137-1175` (`'falha mantém a chave'`, `:1168`);
  2. a rota repassa a chave sem gerar outra (`route.ts:67` e `:177`; o guardrail `rotas-e-autorizacao.test.ts:633-637` proíbe `crypto.randomUUID()` na rota) e deixa `concluido` seguir até a RPC (`route.ts:86-88`);
  3. a RPC (`supabase/migrations/20261201120300_iter002_review_and_transactional_results.sql`) serializa envios com a mesma chave (`:272-278`, `pg_advisory_xact_lock`), devolve `already_applied` sem gravar quando a chave já existe com o mesmo conteúdo (`:280-296`; o resultado montado pela rota é determinístico: `reviewed-result.ts` não usa data/hora nem id gerado), recusa com `idempotency_conflict` a mesma chave com conteúdo diferente (`:288-292`) e recusa chave nova em laudo já concluído (`invalid_laudo_state`, `:316-318`). Em nenhum caminho há segunda gravação.
- **Tom aprovado no lançamento manual:** `manualExamAmbiguousMessage` (`web/src/lib/lab/manual-entry-input.ts:169-180`): "Não foi possível confirmar o salvamento. Envie de novo: o mesmo lançamento não será duplicado." e "Os valores continuam no formulário." nas variantes. A D3 segue a mesma estrutura.
- **Precedente de texto fixo por classe:** `photoErrorMessage` (`web/src/lib/lab/local-extraction/photo-intake.ts:93-97`), usado no mesmo componente (`:85-89`, "o texto bruto do erro nunca chega à tela").
- **Guardrail que restringe `local-review.ts`:** `web/tests/unit/guardrails/ui-e-textos.test.ts:613-626` proíbe `fetch(`, `XMLHttpRequest`, `console.*` e nomes de IA no arquivo (restrição registrada em "Comportamento esperado" e na M24).
- **Testes de hoje:** `api-handlers-laudos.test.ts:622-625` (não UUID) e `:842-850` (leitura do laudo) e `:674-693` (404/403/409) conferem só status e `code`, como a story diz; `:703-707` (`LOCAL_PDF_NOT_FOUND`), `:881` (tutor) e `:936` (pet) conferem corpo.
- **Piso:** `web/tests/coverage-floor.json`, `src/lib/**` 93/92/92; `*.client.ts` excluído, `local-review.ts` **não** excluído: AC8 exige os ramos novos cobertos.

## Decisões do @po (2026-12-07)

- **D1 — Só acentuar; pontuação e palavras como hoje.** Razão: o critério do plano é "nenhuma mudança de status ou `code`" e o item pede acentuar, não reescrever; tirar ou pôr ponto final não melhora a leitura e aumenta o diff e o risco de quebrar comparações. A diferença com `mapLabSubmissionError` (com ponto) já existe hoje e não confunde quem lê. Textos finais: tabela "Textos novos da rota".
- **D2 — `:44` e `:78` entram (AC3).** Razão: mesma rota, mesma classe de defeito, nenhuma mudança de status ou `code` (critério do plano respeitado); o `:78` aparece na tela num 503 real de banco. O plano diz "várias mensagens da rota", não só as cinco citadas. AC3 passa a conferir também a linha de log do `:77` (M25).
- **D3 — Texto fixo, letra a letra:** `Não foi possível confirmar o salvamento. Os valores continuam na tela. Verifique a conexão e salve de novo: o mesmo envio não será duplicado.` Razão: (1) não diz "nada foi salvo" (a queda pode ocorrer depois da gravação); (2) "não será duplicado" está comprovado no código (fatos acima); (3) "Os valores continuam na tela" é verdade (o `catch` não zera nada); (4) tirei "a conexão falhou" da proposta do `@sm`: o mesmo ramo recebe também exceções que não são de rede (por exemplo, de `onSaved`), e o texto não pode afirmar uma causa que não sabe; "Verifique a conexão" fica como instrução, que é o caso mais comum; (5) "salve de novo" usa o verbo do botão ("Salvar valores conferidos e gerar tabela"), em vez de "tente salvar de novo"; (6) mesma estrutura e tom do texto aprovado no lançamento manual ("Não foi possível confirmar o salvamento. ... o mesmo lançamento não será duplicado."), com "Os valores continuam ..." no lugar de "Seus valores ...", como lá; (7) três frases curtas, sem jargão, sem inglês, sem travessão. Alternativas (B) e (C) do `@sm` recusadas: (B) começa por "Sem conexão", que afirma a causa; (C) não diz nada sobre o estado do salvamento.
- **D4 — Classe controlada + constante + função pura em `local-review.ts`, no padrão de `photoErrorMessage`.** Razão: o módulo já é importado pelo componente e testado por `node:test`; fica coberto pelo piso de `src/lib/**` (não é `*.client.ts`). A distinção é **só por `instanceof` da classe controlada** (regra em "Comportamento esperado"); qualquer outro motivo recebe o texto fixo. Assim não importa o formato do `TypeError` de cada navegador (M11, M20) e nenhum texto cru chega à tela. Recusada a alternativa "capturar o `fetch` à parte": deixaria a exceção de `onSaved` e outras inesperadas ainda mostrando `reason.message`.
- **D5 — Unitário da função (AC7, AC8, AC10) + guardrail por fonte do componente (AC9), sem Playwright.** Razão: coerente com as stories vizinhas (a `REL-FIX-018` provou a tela por leitura, a `LAB-FIX-013` testou `manualExamAmbiguousMessage` como função pura; `photo-intake.test.ts` testa `photoErrorMessage` e o guardrail `rotas-e-autorizacao.test.ts:640-646` prova o componente por fonte). O guardrail foi reforçado nesta validação para provar de fato que o componente deixou de mostrar `reason.message` cru: exige `setError(localSaveFailureMessage(reason))` no `catch`, a classe controlada no `throw`, ausência de `reason.message` e de reset no `catch` (AC9 (b) a (e); M16, M18, M19, M23). Limite: prova por fonte, não por execução da tela; a conferência visual com a conexão derrubada fica com o dono.
- **D6 — Duas linhas novas no plano, B-59 e B-60** (texto pronto abaixo, para o orquestrador colar logo depois da B-58; o `@po` não edita o plano).
- **D7 — Ordem: B-40 antes da B-58.** Razão: a B-40 está Ready agora e a B-58 ainda não tem story; as duas tocam a mesma região (`route.ts:151` na B-58, `:159` na B-40; testes perto de `:703-707` na B-40 e de `:745-776` na B-58). Indo primeiro, a B-40 acentua o 409 e atualiza `LOCAL_PDF_NOT_FOUND`; a B-58, depois, escreve o caso de `message` vazia e a validação do `statusCode` já sobre o literal final, sem retrabalho. Se a B-58 for implementada antes por decisão do orquestrador, o AC5 desta story passa a valer para "os testes da `REL-FIX-018` **e** da B-58 passam sem edição, exceto a constante `LOCAL_PDF_NOT_FOUND`", e o restante não muda. Em qualquer ordem: rebasear antes do PR.

### Perguntas para o dono (não bloqueiam)

1. **Redação da D3.** Escolhido por ora: `Não foi possível confirmar o salvamento. Os valores continuam na tela. Verifique a conexão e salve de novo: o mesmo envio não será duplicado.` Dúvida de palavra: "o mesmo envio" (escolhido) ou "os mesmos valores não serão gravados duas vezes". Trocar depois é só o literal e o teste.
2. **Ponto final nos textos curtos da rota (D1).** Escolhido por ora: sem ponto, como hoje. Se o dono preferir igualar a `mapLabSubmissionError` (com ponto), vira item da B-59.

### Linhas novas para o plano (D6), prontas para colar

| B-59 | Mensagens sem acento fora da `results-local` (origem: D6 da `REL-FIX-019`). (1) Compartilhadas, que chegam a várias telas: `authorizationFailureJson` (`web/src/lib/server-api-response.ts:28-36`: "Nao autenticado", "Acesso nao autorizado", "Clinica ativa nao confirmada", "Nao foi possivel validar a autorizacao"), as classes de `web/src/lib/api-validation.ts` ("Origem da requisicao nao autorizada", "Corpo da requisicao excede o limite permitido", "JSON invalido", "JSON contem campos nao permitidos", "... e obrigatorio", "... casas decimais"), a chave de envio (`web/src/lib/lab/lab-submission.ts:26`) e a validação do resultado local (`web/src/lib/lab/local-extraction/reviewed-result.ts`, "... invalido/invalida", "parametros"); (2) os mesmos textos nas rotas vizinhas: `web/src/app/api/laudos/[id]/review`, `review/reject`, `abandon` e `status`, `web/src/app/api/lab/pacientes/[petId]/exames-manuais/route.ts` (inclusive o tutor sem "nesta tentativa" em `:96`) e `web/src/lib/lab/laudo-reservation.ts`; e, só por `grep`, `tutores`, `pets` e `auth/redefinir-senha/concluir`. Acentuar texto por texto, sem mudar status, `code`, palavras nem pontuação, e alinhar "nesta tentativa" no tutor do lançamento manual. Pode virar duas stories (compartilhadas; rotas). Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-40 | 0,5 d | Testes com os literais novos escritos à mão, inclusive os que hoje fixam o texto sem acento (`lancamento-manual-mensagem-erro.test.ts`, `laudo-reservation-contracts.test.ts:19`, `iter002-laudo-ia-flow.test.ts:261-262`); nenhuma mudança de status ou `code`; `lint`, `typecheck` e `test` verdes |
| B-60 | Leitura local do PDF (`web/src/components/lab/LocalExtractionReview.tsx:93-95`): quando a extração falha por motivo que não é cancelamento, a tela mostra `reason.message` cru. As mensagens próprias de `web/src/lib/lab/local-extraction/pdf-extractor.client.ts` (`:53`, `:54`, `:66`, `:86`, `:109`, `:132`, em português) são intencionais, mas um erro da biblioteca de PDF ou do OCR chega à tela como vier (em inglês, podendo trazer detalhe interno). Dar ao fluxo de PDF o padrão do fluxo de foto (`photoErrorMessage`, `web/src/lib/lab/local-extraction/photo-intake.ts:93-97`) e da `REL-FIX-019`: classe própria para as mensagens intencionais, definida fora de `*.client.ts` (para ficar sob o piso de cobertura), e texto fixo em português para o resto (origem: D6 da `REL-FIX-019`). Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-40 | 0,25 d | Teste que falha antes e passa depois: erro desconhecido da extração mostra o texto fixo e nunca `reason.message`; as mensagens próprias do extrator seguem iguais; cancelamento segue "Extração cancelada. O PDF não foi alterado."; `lint`, `typecheck` e `test` verdes |

### Invariantes conferidos pelo `@po`

Sem PII em log, evento ou relatório (nenhum `console.*` novo; o texto fixo não carrega dado do erro; os dados dos testes são os sintéticos do harness). Nenhuma mudança de autorização, tenancy, cliente de serviço, status, `code`, ordem de checagem, log ou evento (AC4, AC11, M3, M4, M8, M9, M21, M25). Sem migration, sem `supabase/`, sem calculadora (invariante 5). Nada em produção.

## Fora de escopo

Candidatos a linha nova do plano, para o `@po` decidir (nenhum entra nesta story):

- **Mensagens sem acento compartilhadas que também chegam à tela de `results-local`:** `authorizationFailureJson` (`web/src/lib/server-api-response.ts:28-36`: `Nao autenticado`, `Acesso nao autorizado`, `Clinica ativa nao confirmada`, `Nao foi possivel validar a autorizacao`; o último tem teste em `lancamento-manual-mensagem-erro.test.ts` como "texto do servidor sem acento"); classes de `web/src/lib/api-validation.ts` (`Origem da requisicao nao autorizada` `:27`, `Content-Type deve ser application/json` `:14`, `Corpo da requisicao excede o limite permitido` `:21`, `JSON invalido`, `JSON contem campos nao permitidos` `:150-166`, `... e obrigatorio`, `... aceita no maximo ... casas decimais` `:185-227`); chave de envio (`lab-submission.ts:26`, `Chave de envio invalida. Recarregue a pagina e tente novamente.`, testada por regex em `iter002-laudo-ia-flow.test.ts:261-262`); validação do payload local (`reviewed-result.ts`, dezenas de `... invalido/invalida`, `Selecione entre 1 e 25 parametros revisados`, `Cada parametro pode ser salvo apenas uma vez` `:144-149`). Exige decidir texto por texto e atualizar vários testes: candidata a linha própria.
- **Mesmos textos em rotas vizinhas** (`web/src/app/api/laudos/**`, `web/src/app/api/lab/**`): `review/route.ts:49` (`Laudo invalido`), `:85` (`Nao foi possivel verificar o laudo`), `:88` (`Laudo nao encontrado`); `review/reject/route.ts:33`, `:65`, `:68`; `abandon/route.ts:34`; `status/route.ts:25`, `:41`, `:45`; `lab/pacientes/[petId]/exames-manuais/route.ts:42` (`Paciente invalido`), `:78` (`Nao foi possivel verificar o paciente`), `:81` (`Paciente nao encontrado`), `:96` (tutor, também sem "nesta tentativa"); `web/src/lib/lab/laudo-reservation.ts:24`, `:44`, `:47`, `:58`, `:78`, `:81` (testado em `laudo-reservation-contracts.test.ts:19`). Também fora da pasta pedida e só por `grep`: `app/auth/redefinir-senha/concluir/route.ts:56-72`, `tutores/route.ts:109-110`, `tutores/[id]/route.ts:74`, `:138-139`, `pets/route.ts:78`, `:90`, `pets/[id]/route.ts:41`, `:93`, `:110`. Não conferido: quais desses textos aparecem em tela e em quais testes.
- **`LocalExtractionReview.tsx:95`** mostra `reason.message` cru quando a **leitura local do PDF** falha (não é rede; vem do extrator no navegador). Mesma classe do defeito da tela, outro fluxo: candidata a linha própria.
- Trocar o cliente HTTP do componente para `requestJsonMutation`; botão novo; distinguir "reenviar PDF" de "tentar de novo"; timeout/`AbortController` no salvamento.
- Autorização, tenancy, RLS, migrations, `supabase/`, cron, CI, E2E, `web/tests/coverage-floor.json`, calculadoras.
- Auditar produção (nenhuma consulta a banco ou storage reais; invariante 6).

## Não conferido

- Os textos exatos de "falha de rede" de Firefox e Safari e se o `TypeError` chega ao `catch` do componente nessa forma em navegador real (por leitura do código e do Node; sem navegador neste ambiente).
- Se alguma outra tela (além de `LocalExtractionReview.tsx`) consome `results-local`: `grep` por `results-local` em `web/src` só acha o componente, o `LaudoUploader.tsx` (que o monta), `lab-submission.ts` e `local-review.ts` (comentários e tipos).
- Cobertura numérica atual do piso (não rodado: esta story é só texto de story).

## Invariantes respeitados

1. Sem PII em log, evento ou relatório (nenhum log novo; os textos são fixos). 2. Nenhuma mudança de autorização ou tenancy: a rota continua autorizando por `authorizeClinicalRoute` antes de qualquer cliente de serviço (invariante 3 do projeto). 3. Migrations intocadas. 4. Calculadoras fora de escopo (invariante 5).

## File List (prevista)

| Arquivo | Mudança |
|---|---|
| `docs/stories/REL-FIX-019.results-local-textos-acentuados-e-texto-fixo-para-queda-de-conexao.md` | Esta story |
| `web/src/app/api/laudos/[id]/results-local/route.ts` | (`@dev`) só os literais de `:44`, `:78`, `:81`, `:90`, `:104`, `:123`, `:138`, `:159` |
| `web/src/lib/lab/local-extraction/local-review.ts` | (`@dev`) função pura da mensagem de falha do salvamento |
| `web/src/components/lab/LocalExtractionReview.tsx` | (`@dev`) o `catch` de `:165-167` usa a função |
| `web/tests/unit/api-handlers-laudos.test.ts` | (`@dev`) literais novos (`:703-707`, `:881`, `:936`) e asserções de texto nos casos de `:674-693` e `:842-870` |
| `web/tests/unit/` (arquivo novo ou existente da área `local-extraction`) | (`@dev`) testes da função de mensagem (AC7, AC8, AC10) |
| `web/tests/unit/guardrails/rotas-e-autorizacao.test.ts` | (`@dev`) guardrail por fonte do componente (AC9) |
| `docs/plano-conclusao-2026-12.md` | (orquestrador/`@devops`, depois do merge) linha B-40; linhas novas B-59 e B-60 (texto pronto em "Decisões do @po") |

Não tocados: `lab-submission.ts`, `client-mutation.ts`, `api-validation.ts`, `server-api-response.ts`, `reviewed-result.ts`, outras rotas, `supabase/`, `web/tests/coverage-floor.json`.

## Dev Agent Record (Dex, @dev, 2026-12-07)

**Modo:** YOLO, TDD. Worktree `local/b40`, base `5dbc084`. Evidências locais (fora do repositório): `red.out`, `green.out`, `mutations-summary.out`, `mutate.py`, `npm-test.out`, `lint.out`, `typecheck.out`, `migrations.out`.

### Commits

| Hash | Título |
|---|---|
| `875974e` | test(laudos): textos acentuados da results-local e mensagem segura da falha de salvamento (vermelho) [B-40] |
| `40e9198` | fix(laudos): acentua textos da results-local e mostra texto fixo quando o salvamento não é confirmado [B-40] |
| `d9d096f` | test(laudos): loop 404/403/409 da results-local exige zero log (mata M9) [B-40] |
| `c0f7199` | fix(laudos): tipo do corpo aceito por localSaveResponseMessage inclui ok [B-40] |

### Implementação

- `route.ts`: só os oito literais (`:44`, `:78`, `:81`, `:90`, `:104`, `:123`, `:138`, `:159`); o diff não tem linha de lógica (AC4).
- `local-review.ts`: `LOCAL_SAVE_FALLBACK_MESSAGE` (`Não foi possível salvar os valores revisados.`), `LOCAL_SAVE_UNCONFIRMED_MESSAGE` (texto da D3), `class LocalSaveResponseError extends Error`, `localSaveResponseMessage(body)` (`body?.error ?? LOCAL_SAVE_FALLBACK_MESSAGE`) e `localSaveFailureMessage(reason)` (só `instanceof LocalSaveResponseError`; o resto vira o texto fixo). Sem `fetch(` nem `console.*`.
- `LocalExtractionReview.tsx`: `throw new LocalSaveResponseError(localSaveResponseMessage(body))` em `:164`; o `catch` faz só `setPhase('review')` e `setError(localSaveFailureMessage(reason))`. `:93-95` (B-60) intocado.
- [AUTO-DECISION] Montagem da mensagem controlada extraída para `localSaveResponseMessage` (AC8 permite "função ou trecho exportado"), testada por unitário; o guardrail do AC9 (c) confere `throw new LocalSaveResponseError(localSaveResponseMessage(body))`.
- [AUTO-DECISION] Testes da função em arquivo novo `web/tests/unit/local-review-save-message.test.ts` (Tarefa 2 deixa a escolha ao `@dev`).
- IDS: REUSE do padrão `photoErrorMessage` (classe + `instanceof` + texto fixo); ADAPT de `local-review.ts` e dos testes existentes; CREATE só o arquivo de teste novo.

### Testes (AC12)

Vermelho (testes do commit `875974e` contra a rota e o componente sem mudança), arquivo por arquivo:
- `api-handlers-laudos.test.ts`: 50 testes, 44 passam, **6 falham**: entrada inválida (`Laudo invalido` ≠ `Laudo inválido`, AC3), loop 404/403/409 (`Laudo nao encontrado`, AC1 a; o loop para no primeiro caso, e os casos `:90` e `:104` foram provados um a um pelas mutações M1), PDF ausente (`ainda nao foi`, AC1 e / AC5), leitura do laudo (`Nao foi possivel verificar`, AC3), tutor (sem "nesta tentativa", AC2), pet ausente (`Paciente nao encontrado`, AC1 d).
- `local-review-save-message.test.ts`: falha ao carregar (`does not provide an export named 'LOCAL_SAVE_FALLBACK_MESSAGE'`): AC7, AC8, AC10 vermelhos.
- `guardrails/rotas-e-autorizacao.test.ts`: 30 testes, **1 falha** (AC9).
- Verdes já no vermelho, como deve ser (AC4 a AC6): o teste novo de cota (429/503, corpo inteiro), os testes do storage da `REL-FIX-018`, do pet e do 500.

Verde (depois de `40e9198`): `api-handlers-laudos` 50/50, `local-review-save-message` 5/5, `rotas-e-autorizacao` 30/30, `ui-e-textos` 25/25, `photo-intake` 25/25, `csp-e-headers` 12/12.

Desvio de leitura do AC12: o corpo do 403 (`Acesso negado`, AC6) **não pode** falhar antes, porque o texto não muda; a asserção nova está no mesmo loop do AC1 e passa nos dois momentos (a M5 `Acesso negado.` prova que ela pega a regressão).

Literais de teste atualizados (pedidos pela story): `LOCAL_PDF_NOT_FOUND` e o comentário acima dela; tutor (`Nada foi salvo nesta tentativa`); pet ausente (`Paciente não encontrado`). Asserções acrescentadas (nenhuma removida ou afrouxada): corpo do 400 não UUID; corpo e `logs` vazios no loop 404/403/409; corpo e linha de log exata do 503 da leitura do laudo; teste novo do corpo da cota 429/503 (AC6, sem mexer no helper compartilhado `assertRateLimitDenials`).

### Mutações (AC14)

57 mutações aplicadas uma a uma (M1 a M25 exceto M22, que é de processo, várias com mais de uma variante, mais X1 a X4 minhas), cada uma restaurada com `git checkout --` e `git status --porcelain` conferido. Todas mortas, exceto:
- **M9** (log novo no ramo 404): viva na primeira rodada; teste reforçado (`logs` vazio no loop 404/403/409, commit `d9d096f`); morta na segunda.
- **X2** (`||` no lugar de `??` em `localSaveResponseMessage`): viva, **equivalente na prática**: só difere com `error: ''`, que nenhuma resposta da rota emite; a story fixa a semântica `??`.
- **M22** é de processo: provada pelo vermelho; `grep` confirma que nenhum teste importa literal de `route.ts` nem do componente (o único import da rota é o handler).

### Gate local (AC13), da raiz do worktree

- `npm run lint`: verde. `npm run typecheck`: verde. `npm run check:migrations`: PASS (45 arquivos).
- `npm test`: **1276 testes, 1276 passam** (base 1269; +7: 5 do arquivo novo, 1 guardrail AC9, 1 corpo da cota). `src/lib/**` 94,11 / 93,36 / 94,13 (piso 93/92/92); `src/app/api/**` 92,10 / 86,83 / 95,12 (piso 91/84/94). **Piso de cobertura: OK.** `local-review.ts` 100 / 96,30 / 100 (o único ramo não coberto é `?? []` de `selectedReviewItems`, `:72`, preexistente; os ramos novos estão 100% cobertos).

### AC11 (escopo)

`git diff --name-only 5dbc084` mostra só a story, `route.ts`, `local-review.ts`, `LocalExtractionReview.tsx`, `api-handlers-laudos.test.ts`, `guardrails/rotas-e-autorizacao.test.ts` e o teste novo. Nenhum `console.*` novo, nenhuma mudança em `lab-submission.ts`, `client-mutation.ts`, `api-validation.ts`, `server-api-response.ts`, `supabase/`, `package.json`, `coverage-floor.json`.

### Não conferido

- Tela em navegador real com a conexão derrubada (D5; prova por fonte e por função pura).
- CodeRabbit: o skill depende de WSL, indisponível neste ambiente Linux; não rodado.

## File List

| Arquivo | Mudança |
|---|---|
| `docs/stories/REL-FIX-019.results-local-textos-acentuados-e-texto-fixo-para-queda-de-conexao.md` | Status, tarefas, Dev Agent Record, File List, Change Log |
| `web/src/app/api/laudos/[id]/results-local/route.ts` | Oito literais de `error` acentuados/alinhados |
| `web/src/lib/lab/local-extraction/local-review.ts` | Constantes, classe `LocalSaveResponseError`, `localSaveResponseMessage`, `localSaveFailureMessage` |
| `web/src/components/lab/LocalExtractionReview.tsx` | Lança a classe controlada; `catch` usa `localSaveFailureMessage(reason)` |
| `web/tests/unit/api-handlers-laudos.test.ts` | Literais novos e asserções de corpo/log (AC1 a AC6) |
| `web/tests/unit/local-review-save-message.test.ts` | Novo: AC7, AC8, AC10 |
| `web/tests/unit/guardrails/rotas-e-autorizacao.test.ts` | Guardrail por fonte do componente (AC9) |

## QA Results

**Gate: PASS** (Quinn, `@qa`, 2026-12-07; cabeça revisada `b395344`, base `5dbc084`). Arquivo: `docs/qa/gates/REL-FIX-019-results-local-textos-acentuados-e-texto-fixo-para-queda-de-conexao.yml`.

- Escopo: só os arquivos da File List; no diff da rota, as 8 linhas trocadas são só literais de `error` (status, `code`, condições, ordem e `console.*` iguais). Testes da `REL-FIX-018` sem diff; nenhuma asserção removida ou afrouxada.
- Vermelho refeito (produção de `5dbc084`, testes da cabeça): `api-handlers-laudos` 44/50 (6 falhas pelos textos), arquivo novo falha ao carregar, `rotas-e-autorizacao` 29/30 (AC9). Os vermelhos de `:90` e `:104` provados um a um por correção parcial. Verde: 50/50, 5/5, 30/30. Desvios 1 a 3 do Dev Agent Record aceitos.
- Mutações do `@qa`: 84, 80 mortas, 4 vivas: X2 (`||`), não equivalente mas sem regressão (o comportamento de `5dbc084` é o mesmo), TEST-RF19-02, low; B6, B7 e B8 burlam o guardrail do AC9 com reescritas intencionais, TEST-RF19-01, low.
- Promessa da D3 conferida no código (catch não zera nada; chave mantida em falha; RPC idempotente).
- Gate local: `lint` 0, `typecheck` 0, `npm test` 1276/1276, `src/lib/**` 94,11/93,36/94,13, `src/app/api/**` 92,10/86,83/95,12, "Piso de cobertura: OK.", `check:migrations` PASS.
- Condição: COND-RF19-01 (CI do PR, do orquestrador). A linha B-60 desta story cita `LocalExtractionReview.tsx:93-95`; na cabeça é `:93-99` (DOC-RF19-01, info): usar a versão do gate.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-07 | 0.1 | Rascunho a partir do item B-40 do plano e da D5 da `REL-FIX-011`: inventário das respostas `error` da rota com `arquivo:linha`, o que a tela mostra em cada caso (inclusive a queda de conexão), literais em testes, ACs com os textos letra a letra, mutações M1 a M17, decisões D1 a D6 e itens fora de escopo para o `@po` | `@sm` (River) |
| 2026-12-07 | 0.2 | Validação do `@po`: GO 9/10, Draft → Ready. D1 a D7 decididas (só acentuar; `:44` e `:78` entram; texto fixo `Não foi possível confirmar o salvamento. Os valores continuam na tela. Verifique a conexão e salve de novo: o mesmo envio não será duplicado.` para todo motivo não controlado; classe controlada + constante + função pura em `local-review.ts`, distinção só por `instanceof`; unitário + guardrail por fonte reforçado; linhas B-59 e B-60 prontas; B-40 antes da B-58). Promessa de não duplicar comprovada no código (chave mantida, RPC idempotente, laudo concluído recusa chave nova). Correções: contagem de literais (14); AC3, AC6 a AC10 e AC12 reescritos; M18 a M25 novas; risco 6 novo; restrição do guardrail `ui-e-textos.test.ts:613-626` registrada | Pax (@po) |
| 2026-12-07 | 0.3 | Implementada por TDD: 8 literais da rota, classe controlada + texto fixo + função pura em `local-review.ts`, `catch` do componente usando a função; vermelho e verde registrados; 57 mutações (M9 viva na 1ª rodada, teste reforçado; X2 equivalente); gate local verde (1276 testes, piso OK). Status Ready → Ready for Review | Dex (@dev) |
| 2026-12-07 | 0.4 | Gate do `@qa`: PASS (84 mutações, 4 vivas registradas como TEST-RF19-01 e TEST-RF19-02, low; COND-RF19-01, CI do PR) | Quinn (@qa) |
| 2026-12-07 | 1.0 | PR #81 mesclado (`82c729c`); CI do PR: run `47732082869` (`pull_request`, cabeça `a36a966`, tentativa 1): 12 jobs success e 1 skipped, sem repetição de teste; "Quality Gates" com 1276 testes, `src/lib/**` 94.11%, 93.36% e 94.13% contra o piso 93/92/92 e `src/app/api/**` 92.10%, 86.83% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 188 passed e 4 skipped; "E2E Smoke" 3 passed em cada um dos três navegadores. CI do `main`, run `47732908748` (`push`, `82c729c`, tentativa 1): 12 jobs success e 1 skipped, sem repetição de teste, 1276 testes, "Piso de cobertura: OK."; Vercel no commit: *Deployment has completed*. Plano atualizado (B-40 Concluída; linhas B-59 e B-60 novas, a B-60 com o texto do gate); anotação de fechamento no gate da REL-FIX-011. Os hashes citados acima são anteriores ao rebase e ficam como histórico; valem os do gate e do PR. Status: Done | orquestrador (@devops) |
