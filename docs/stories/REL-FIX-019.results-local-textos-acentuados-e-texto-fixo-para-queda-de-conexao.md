# REL-FIX-019 — `results-local`: textos acentuados, "nesta tentativa" alinhado e texto fixo para a queda de conexão

**Status:** Draft
**Tipo:** correção de mensagem (SDC) · **Data:** 2026-12-07 · **Validação:** pendente (`@po`)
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

Contagem: 13 literais próprios na rota (linhas 1 a 13 acima). **6 mudam pelo plano** (linhas 5, 7, 8, 10 e 13, as cinco sem acento citadas, mais a 11, o tutor sem "nesta tentativa") e **2 mudam por achado** (linhas 1 e 4, a decidir em D2). Total proposto: 8 textos; os outros 5 próprios (2, 3, 6, 9, 12) ficam como estão, mais o 16.

**O que a tela faz** (`web/src/components/lab/LocalExtractionReview.tsx`; por leitura, não executado em navegador):

| Caso | Onde | O que aparece no alerta (`:231-236`) |
|---|---|---|
| Resposta com `error` (qualquer status não-2xx) | `:160-162` lança `Error(body?.error ...)`; `:165-167` faz `setError(reason.message)` | o `error` do servidor, **tal como vem** (hoje, os sem acento) |
| Resposta sem JSON (ex.: 502 do proxy com HTML): `sent.json().catch(() => null)` em `:158` deixa `body = null` | `:160-162` | texto fixo em português `Não foi possível salvar os valores revisados.` (`:161`) |
| Resposta 2xx com `ok: true` mas sem `data` | `:160-162` | o mesmo texto fixo acima |
| **`fetch` rejeita** (queda de conexão, DNS, aborto) | `:152` rejeita dentro do `submit`; o `catch` de `:165-167` faz `setError(reason.message)` | **`reason.message` cru do navegador**: `TypeError`, "Failed to fetch" (Chrome/Edge), "NetworkError when attempting to fetch resource." (Firefox), "Load failed" (Safari) |

Prova do que o `catch` recebe: por execução no Node 24 (`node -e "fetch('http://127.0.0.1:1').catch(e=>console.log(e.name+' | '+e.message))"`) a saída é `TypeError | fetch failed`; o `catch` de `:165-167` usa `reason instanceof Error ? reason.message : ...`, e `TypeError` é `Error`, logo o texto do navegador vai para a tela. Os três textos de navegador acima são do conhecimento geral do `@sm` e **não foram executados** em navegador (não conferido). Não há `AbortController` neste envio (nenhum `signal`, `:152-157`), então o único `reason` que não é o `Error` lançado em `:161` é o do `fetch` ou do `submit`.

Efeitos que valem para o texto novo da rede (por leitura): o `catch` faz `setPhase('review')` e não zera rascunho, seleção nem confirmação (`:165-167`); o botão volta a ficar habilitado (`canSaveLocalReview`, `local-review.ts:61-68`); o submissor **mantém a chave de idempotência depois de falha** (`lab-submission.ts:100-111`, só troca a chave em sucesso; prova: `frontend-safety.test.ts:1137-1175`); a RPC é idempotente pela chave (`route.ts:173-179`). Logo: reenviar depois da queda é seguro e não duplica. Mas, na queda de rede, **o servidor pode ter gravado e a resposta se perdeu**: o texto **não pode dizer "nada foi salvo"** (ver D3).

### Textos que a tela de outros lugares já usa para rede (para alinhar o tom, D4)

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

### Texto fixo da queda de conexão (proposta; D3 para o `@po`/dono)

> `Não foi possível confirmar o salvamento: a conexão falhou. Seus valores continuam na tela. Verifique a conexão e tente salvar de novo: o mesmo envio não será duplicado.`

Aparece no mesmo alerta (`:231-236`) quando o `fetch` rejeita, **no lugar** de `reason.message`. Não aparece nunca o texto do navegador. Os demais casos ficam como estão: resposta com `error` mostra o `error` do servidor; resposta sem JSON ou sem `data` mostra `Não foi possível salvar os valores revisados.` (`:161`).

Onde mora o texto (D4): uma função pura em `web/src/lib/lab/local-extraction/local-review.ts` (módulo já importado pelo componente e já testado por `node:test`; `photo-intake.test.ts:52` o importa), por exemplo `localSaveFailureMessage(reason)`, que recebe o motivo capturado e devolve o texto fixo da rede quando o motivo **não** é o `Error` controlado de `:161`. O `@dev` escolhe a forma de distinguir (classe/flag do erro controlado, ou capturar o `fetch` à parte), sem mudar o que o servidor devolve.

## Critérios de Aceitação

Dados sintéticos do harness (`IDS`, "Pet Sintetico", "Tutor Sintetico"). Todos os literais são escritos **à mão** no teste, nunca importados da rota.

1. **AC1 (acentos da rota, um por um):** `POST /api/laudos/[id]/results-local` responde, com `assert.deepEqual` do JSON inteiro (`{ ok: false, error, code }`) e o mesmo status de hoje: (a) laudo inexistente e laudo de outra clínica → 404, `{ error: 'Laudo não encontrado', code: 'NOT_FOUND' }`; (b) laudo em estado `erro` → 409, `{ error: 'Este laudo não está mais pendente', code: 'STATE_CONFLICT' }`; (c) path de outra clínica → 409, `{ error: 'Caminho do laudo inválido', code: 'PATH_MISMATCH' }`; (d) pet ausente sem erro → 404, `{ error: 'Paciente não encontrado', code: 'PET_NOT_FOUND' }`; (e) `list` do storage sem `original.pdf` → 409, `{ error: 'O PDF ainda não foi confirmado no armazenamento', code: 'PDF_NOT_FOUND' }`. Falha **antes** da correção (texto sem acento).
2. **AC2 (tutor alinhado):** falha ao ler o tutor → 503, `{ error: 'Não foi possível consultar o cadastro do tutor. Nada foi salvo nesta tentativa: tente salvar de novo.', code: 'LOOKUP_FAILED' }`; log e demais asserções do teste de `api-handlers-laudos.test.ts:872-890` iguais às de hoje.
3. **AC3 (itens de D2, se o `@po` aceitar):** id que não é UUID → 400, `{ error: 'Laudo inválido', code: 'VALIDATION' }`; falha de leitura do laudo → 503, `{ error: 'Não foi possível verificar o laudo', code: 'LOOKUP_FAILED' }` (log do código como hoje, `:77`). Se o `@po` recusar D2, este AC sai e os dois textos ficam fora de escopo.
4. **AC4 (nada mais muda na rota):** nenhum status, `code`, ordem de checagem, log (`console.error`), cabeçalho (`privateApiJson`), cota ou gravação muda. Prova: o `git diff` de `route.ts` contém **apenas** troca de literais de string dentro de `error:` (nenhuma linha de lógica); os testes existentes que conferem status, `code`, `logs`, `assertNothingWritten`, `rpcCalls` e `storageCalls` passam **sem edição** (exceto a troca de literais dos AC1 a AC3).
5. **AC5 (não regressão da B-39):** o 503 `LOOKUP_FAILED` do storage segue com o mesmo status, `code` e **o mesmo texto de hoje** (`Não foi possível conferir o PDF do laudo agora. Nada foi salvo nesta tentativa: aguarde um instante e tente salvar de novo.`), a mesma linha de log (`{ code: statusCode || 'UNKNOWN' }`) e zero RPC; o 409 `PDF_NOT_FOUND` segue 409 com o `code` `PDF_NOT_FOUND`, sem log, uma consulta ao storage e zero RPC; **só o texto do 409 ganha acento**. Os testes da `REL-FIX-018` (`api-handlers-laudos.test.ts:699-835`) passam sem edição, exceto a constante `LOCAL_PDF_NOT_FOUND` (`:703-707`) e o comentário de `:700-702`.
6. **AC6 (textos que não mudam):** os literais 2, 3, 6, 9, 12 e 16 do inventário seguem **idênticos** (`Muitas extrações em sequência. Aguarde e tente novamente.`, `Não foi possível validar o limite de extração.`, `Acesso negado`, o do pet `:118`, o do storage `:153`, `Erro interno inesperado`); um teste (ou os existentes) os fixa por `deepEqual`.
7. **AC7 (queda de conexão, texto fixo):** com `fetch` que rejeita com `new TypeError('Failed to fetch')`, com `new TypeError('NetworkError when attempting to fetch resource.')`, com `new TypeError('Load failed')` e com `new TypeError('fetch failed')`, a função de mensagem devolve **exatamente** o texto fixo da proposta (D3) nos quatro casos; o resultado **não contém** nenhum desses textos do navegador nem a palavra "fetch" nem `TypeError`. Falha antes da correção (o `catch` mostra `reason.message`).
8. **AC8 (os outros casos da tela seguem):** a função devolve o `error` do servidor quando a resposta tem `error` (ex.: `Laudo não encontrado`); devolve `Não foi possível salvar os valores revisados.` para resposta sem JSON e para resposta sem `data`; e **nunca** devolve `reason.message` de um erro que não seja o controlado (um `Error('SENTINELA_INTERNA_db')` lançado fora do ramo controlado não aparece na tela).
9. **AC9 (o componente usa a função, prova por fonte):** um guardrail por fonte (estilo `guardrails/rotas-e-autorizacao.test.ts:640-646`) confere que `LocalExtractionReview.tsx` importa e usa a função nova no `catch` do salvamento e que o bloco do salvamento **não** contém `reason.message` direto. Limite declarado: não há teste de navegador da tela (D5).
10. **AC10 (texto da rede: conteúdo):** o texto fixo está em português com acentos, **não** diz "nada foi salvo" (o resultado é ambíguo: o servidor pode ter gravado e a resposta se perdido), diz que os valores continuam na tela, manda tentar salvar de novo e diz que o reenvio não duplica (verdade por `lab-submission.ts:100-111` e `route.ts:173-179`), sem travessão e sem inglês.
11. **AC11 (invariantes e escopo):** sem PII em log, evento ou relatório (nenhum `console.*` novo; o texto da rede é fixo e não carrega dado do erro); nenhuma mudança de autorização, tenancy, RLS ou cliente de serviço; `git diff --name-only` mostra só os arquivos da File List; nenhum arquivo de `supabase/`, nenhum `package.json`, nenhum `web/tests/coverage-floor.json`, nenhuma calculadora; `lab-submission.ts`, `client-mutation.ts`, `api-validation.ts` e `server-api-response.ts` **não mudam**.
12. **AC12 (falha antes, passa depois):** o `@dev` registra no Dev Agent Record a saída dos testes de AC1 a AC3, AC7 e AC8 **falhando** contra o código sem a mudança e **passando** depois, e a saída de AC4 a AC6 verde nos dois momentos.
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
| M10 | Tirar o texto fixo da falha de rede (voltar a `reason instanceof Error ? reason.message : ...`) | AC7 |
| M11 | Mostrar `error.message` cru só quando for `TypeError` de outro formato (ex.: `Load failed`) | AC7 (os quatro textos de navegador) |
| M12 | A função devolve o texto da rede também para o `Error` controlado (resposta com `error` do servidor) | AC8 |
| M13 | A função devolve `reason.message` para erro desconhecido (`Error('SENTINELA_INTERNA_db')`) | AC8 |
| M14 | Trocar o texto fixo da rede por um que diga "nada foi salvo" | AC10 (`deepEqual` literal e `doesNotMatch(/nada foi salvo/i)`) |
| M15 | Texto da rede com palavra em inglês ou sem acento | AC7, AC10 |
| M16 | O componente deixa de usar a função (volta `setError(reason.message)` no `catch`) | AC9 (guardrail por fonte) |
| M17 | Resposta sem JSON deixa de mostrar `Não foi possível salvar os valores revisados.` | AC8 |

Mutantes equivalentes, se houver, são declarados com o motivo.

## Tarefas

- [ ] 1. Reproduzir o vermelho: nos testes de `api-handlers-laudos.test.ts`, escrever à mão os literais novos (AC1 a AC3, AC5 e AC6), incluindo asserções de texto para os casos que hoje só conferem status e `code` (`:674-693`, `:842-870`); rodar contra a árvore atual e guardar a saída (AC12).
- [ ] 2. Escrever os testes da função de mensagem de rede (AC7, AC8, AC10) em arquivo `node:test` novo ou existente da área `local-extraction` (a escolher pelo `@dev`), vermelhos antes da correção.
- [ ] 3. `web/src/app/api/laudos/[id]/results-local/route.ts`: trocar **só** os literais dos oito textos (`:44`, `:78`, `:81`, `:90`, `:104`, `:123`, `:138`, `:159`) (AC1 a AC4).
- [ ] 4. `web/src/lib/lab/local-extraction/local-review.ts`: função pura da mensagem de falha do salvamento (D4); `web/src/components/lab/LocalExtractionReview.tsx` (`:160-167`): usar a função no `catch`, sem mudar fase, rascunho, seleção, confirmação nem chave de idempotência (AC7 a AC10).
- [ ] 5. Atualizar `LOCAL_PDF_NOT_FOUND` e o comentário de `api-handlers-laudos.test.ts:700-707`, e o literal de `:936` (AC5).
- [ ] 6. Guardrail por fonte do componente (AC9).
- [ ] 7. Rodar, da raiz, `npm run lint`, `npm run typecheck`, `npm test`, `npm run check:migrations`; registrar cobertura antes e depois (AC13).
- [ ] 8. Preparar para o `@qa` as mutações M1 a M17 (comando e diff de cada uma), rodar e registrar (AC14).
- [ ] 9. `git diff --name-only`, File List, Dev Agent Record, Change Log (AC11).

## Riscos

1. **O texto da rede não pode afirmar "nada foi salvo".** A queda pode acontecer depois de a RPC gravar e antes de a resposta chegar. O texto proposto diz "não foi possível confirmar" e que o reenvio não duplica (chave mantida). AC10 e M14 guardam isso.
2. **Acento em literal compartilhado.** O mesmo texto sem acento existe em outras rotas e módulos (ver "Fora de escopo"); acentuar só a `results-local` deixa o sistema com mensagens iguais em dois formatos. É aceito: o plano limita a linha à `results-local`, e as outras viram linha nova.
3. **Mensagens sem teste hoje.** Cinco dos oito literais não têm asserção de texto; quem os desacentuar de novo não quebra nada. Os ACs fecham isso, mas o `@qa` confere por mutação (M1).
4. **Conflito com trabalho em paralelo.** A B-58 (pendências low da `REL-FIX-018`) edita a mesma rota e o mesmo arquivo de teste perto de `:148-160` e `:699-835`. A B-40 só troca literais, mas pode haver conflito textual de merge; rebasear antes de abrir PR.
5. **Tela sem prova em navegador.** A função de mensagem é testada, o componente por fonte; o alerta real com a conexão derrubada não é exercitado (D5). A conferência manual fica com o dono.

## Decisões abertas para o @po

- **D1 — Redação dos textos curtos da rota.** **Recomendação:** só acentuar, sem mexer em pontuação nem em palavras (tabela "Textos novos da rota"): menor diff, nenhum risco de mudar significado. Alternativa: alinhar ao `mapLabSubmissionError` (`lab-submission.ts:55-61`), que usa ponto final (`Laudo não encontrado.`); aumenta o diff e mexe na pontuação sem pedido do plano.
- **D2 — Entram `:44` (`Laudo invalido`) e `:78` (`Nao foi possivel verificar o laudo`)?** O plano cita cinco textos "e outras"; estes dois estão na mesma rota e também sem acento (o `:78` aparece na tela num 503). **Recomendação: entram** (AC3), por serem da mesma rota, custo de duas linhas e a mesma classe de defeito; o `:44` nunca aparece na tela (o id vem de um UUID), mas deixar um texto sem acento na mesma rota seria incoerente. Se o `@po` recusar, AC3 e M1 (`:44`, `:78`) saem.
- **D3 — Texto da queda de conexão (decisão do `@po`/dono, é texto clínico-operacional).** **Recomendação:** `Não foi possível confirmar o salvamento: a conexão falhou. Seus valores continuam na tela. Verifique a conexão e tente salvar de novo: o mesmo envio não será duplicado.` Alternativas: (B) mais curto, `Sem conexão: não foi possível confirmar o salvamento. Seus valores continuam na tela; tente salvar de novo.` (não promete "não duplica"); (C) o padrão da base, `... Verifique sua conexão e tente novamente.` (`LaudoUploader.tsx:44`), que não diz nada sobre o estado do salvamento (pior aqui). Qualquer que seja, **não** dizer "nada foi salvo".
- **D4 — Onde mora o texto.** **Recomendação:** função pura em `web/src/lib/lab/local-extraction/local-review.ts` (testável por `node:test` sem navegador; precedente `photo-intake.test.ts:52`), usada pelo `catch` de `LocalExtractionReview.tsx:165-167`. Não há helper de rede reutilizável: `client-mutation.ts:85-90` devolve só o `code: 'NETWORK'`, e o texto fica no chamador (`manual-entry-input.ts:166-180`); trocar o cliente HTTP do componente para `requestJsonMutation` descartaria o `data` da resposta e é maior que esta story. Alternativa: constante inline no componente (não testável por `node:test`).
- **D5 — Como provar a tela.** **Recomendação:** (i) unitário da função pura (AC7, AC8, AC10); (ii) guardrail por fonte do componente (AC9), no estilo já usado em `guardrails/rotas-e-autorizacao.test.ts:640-646`; **sem** Playwright. O harness de render (`web/tests/unit/support/render/render.ts`) usa `renderToStaticMarkup` (só o primeiro render), então não dispara o salvamento; E2E de queda de rede exigiria sessão clínica real e não existe hoje para esta tela (`e2e/api-security.spec.ts:11` só prova 401). Alternativa: Playwright com `route.abort()` num fluxo autenticado, pedindo infraestrutura de sessão fora do 0,25 d.
- **D6 — Linhas novas do plano (itens "Fora de escopo" abaixo).** **Recomendação:** abrir uma linha para as mensagens sem acento compartilhadas (candidata B-59) e outra para o `reason.message` cru da leitura local do PDF (candidata B-60).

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
| `docs/plano-conclusao-2026-12.md` | (`@po`/`@devops`, depois do merge) linha B-40 |

Não tocados: `lab-submission.ts`, `client-mutation.ts`, `api-validation.ts`, `server-api-response.ts`, `reviewed-result.ts`, outras rotas, `supabase/`, `web/tests/coverage-floor.json`.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-07 | 0.1 | Rascunho a partir do item B-40 do plano e da D5 da `REL-FIX-011`: inventário das respostas `error` da rota com `arquivo:linha`, o que a tela mostra em cada caso (inclusive a queda de conexão), literais em testes, ACs com os textos letra a letra, mutações M1 a M17, decisões D1 a D6 e itens fora de escopo para o `@po` | `@sm` (River) |
