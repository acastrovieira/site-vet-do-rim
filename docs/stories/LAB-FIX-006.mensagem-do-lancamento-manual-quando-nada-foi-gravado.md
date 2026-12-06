# LAB-FIX-006 — Lançamento manual: dizer "nada foi salvo" quando o servidor garante que nada foi gravado (`LOOKUP_FAILED`)

**Status:** Done (2026-12-06; mesclada pelo PR #64, merge `51e1327`; gate do `@qa` CONCERNS sem bloqueio; CI do PR, run `47678673235` (`pull_request`, cabeça `3d7c712`, tentativa 1): 12 jobs success e 1 skipped; "E2E Public" 174 passed e 4 skipped, os três "E2E Smoke" 3 passed cada, sem teste instável nem repetido; nenhum artefato `playwright-*`. **Pendência nomeada: AC8, prova em navegador com sessão real, do dono.**)
**Tipo:** correção de texto de erro no cliente (SDC) · **Data:** 2026-12-06 · **Validação:** GO 9/10 (@po, 2026-12-06; ver "Validação do @po")
**Origem:** item B-16 de `docs/plano-conclusao-2026-12.md:76` ("Mensagem do lançamento manual quando o servidor afirma que nada foi gravado (`LOOKUP_FAILED`, 503): hoje aparece "Não foi possível confirmar o salvamento", que sugere dúvida; trocar por texto que diga que nada foi salvo e peça novo envio, sem afetar os outros casos ambíguos (rede, tempo esgotado)"; critério: "Teste do texto por código de erro; casos ambíguos mantêm a mensagem atual"). Decisão D4 da `LAB-FIX-003` (`docs/stories/LAB-FIX-003.exportacao-avisa-descarte-exame-manual-falha-fechado-e-testes-do-cartao-iris.md`, D4 e "Riscos", "Mensagem do cliente após o 503"), que adiou o texto.
**Executor:** @dev · **Gate:** @qa · **Estimativa:** P, 0,25 dia (como no plano). Sem banco, sem API, sem migration, sem E2E.

## Problema

Quando a leitura do paciente ou do tutor falha no banco, a rota do lançamento manual responde 503 `LOOKUP_FAILED` **antes de qualquer gravação** (`web/src/app/api/lab/pacientes/[petId]/exames-manuais/route.ts:83-86` e `:100-106`). O formulário (`web/src/components/lab/ManualExamForm.tsx:190-196`) trata todo 503 como "resultado incerto" e mostra a mesma frase de dúvida:

> Não foi possível confirmar o salvamento. Envie de novo: o mesmo lançamento não será duplicado.

Para o `LOOKUP_FAILED` isso é impreciso: o servidor **sabe** que nada foi gravado. A frase de dúvida faz a pessoa conferir a planilha à procura de um exame que não existe. A mensagem é segura (leva a reenviar), mas diz menos do que se sabe.

## O que existe hoje (conferido no código, 2026-12-06)

**Respostas da rota** (`exames-manuais/route.ts`) e certeza de "nada gravado". A gravação do exame é uma só chamada, `service.rpc('create_manual_lab_exam', ...)` em `:117-125`. Tudo que sai antes dela não gravou exame. (O contador de cota, `consumeClinicalRateLimit`, `:57`, é consumido antes; não é dado clínico.)

| Resposta | Onde | Nada gravado? | Como o cliente trata hoje |
|---|---|---|---|
| 400 `VALIDATION` (id inválido, corpo, chave) | `:25-27`, `:49`, `:149` | Sim, antes da RPC | Não ambíguo (status < 500): mostra `result.error` |
| 401/403/503 de autorização (`UNAUTHENTICATED`, `FORBIDDEN`, `CLINIC_REQUIRED`, `AUTHORIZATION_UNAVAILABLE`) | `:52-53`; `web/src/lib/server-authorization.ts:65,77,94,138,183,217` | Sim, antes da RPC | 401/403: erro do servidor. **503 `AUTHORIZATION_UNAVAILABLE`: mensagem de dúvida** |
| 403 `CSRF_REJECTED`, 413 `PAYLOAD_TOO_LARGE`, 415 `UNSUPPORTED_MEDIA_TYPE` | `:55`, `:72`, `:140-148` | Sim, antes da RPC | Não ambíguo: `result.error` |
| 429 `RATE_LIMITED` | `:58-63` | Sim | Não ambíguo: `result.error` |
| **503 `RATE_LIMIT_UNAVAILABLE`** | `:64-69` | **Sim, antes da RPC** | **Mensagem de dúvida** |
| 404 `PET_NOT_FOUND` (pet não existe na clínica) | `:87-89` | Sim | `result.error` |
| **503 `LOOKUP_FAILED` (pet)** | `:83-86` | **Sim, antes de `createServiceClient` (`:117`) e da RPC** | **Mensagem de dúvida** (alvo desta story) |
| **503 `LOOKUP_FAILED` (tutor)** | `:100-106` | **Sim, idem** (LAB-FIX-003 AC8) | **Mensagem de dúvida** (alvo desta story) |
| 409/404/413/400 vindos da RPC (`IDEMPOTENCY_CONFLICT`, `PET_NOT_FOUND`, `PAYLOAD_TOO_LARGE`, `VALIDATION`) | `:128-131`; `web/src/lib/lab/lab-submission.ts:47-62` | A RPC recusou com erro controlado; **não conferido** o corpo SQL da RPC | Não ambíguo: `result.error` |
| **503 `SAVE_FAILED`** (erro desconhecido da RPC, ou RPC sem linha) | `:128-131`; `lab-submission.ts:63-65` | **Incerto**: não há como provar pelo código que a transação não confirmou antes de a resposta falhar | Mensagem de dúvida (**deve continuar**) |
| **500 `INTERNAL`** (qualquer exceção, inclusive depois da RPC) | `:150-151` | **Incerto** | Mensagem de dúvida (**deve continuar**) |
| 200/201 | `:135-138` | Gravado | Sucesso |

**Casos que só existem no cliente** (`web/src/lib/client-mutation.ts`): `TIMEOUT` (15 s, `:17`, `:33`, `:88`) e `NETWORK` (`:88`): a requisição pode ter chegado e gravado; `INVALID_RESPONSE` (corpo que não é JSON ou sem `ok` booleano, `:47-60`; sucesso sem `id` UUID, `:71-77`): idem. Todos incertos, mensagem de dúvida (**deve continuar**).

**Onde a mensagem é escolhida.** `ManualExamForm.tsx:190-196`, dentro de `handleSubmit` (componente `'use client'`), como ternário inline: `isMutationOutcomeAmbiguous(result)` (`client-mutation.ts:100-107`: `TIMEOUT`, `NETWORK`, `INVALID_RESPONSE` ou `status >= 500`) escolhe a frase de dúvida; senão mostra `result.error ?? 'Não foi possível salvar o lançamento manual.'`. **Não existe função pura**: a escolha está no componente e não é testável sem DOM (sem jsdom no projeto). O catch de `:205-206` mostra `error.message`; `requestJsonMutation` não lança, então é caminho residual (não alterado).

**Por que não usar o texto do servidor.** O 503 do tutor já traz "Nada foi salvo: tente salvar de novo." (`route.ts:103`), mas o do paciente traz `'Nao foi possivel verificar o paciente'` sem acento e sem dizer que nada foi salvo (`:85`). A mensagem do cliente tem de ser uma só, escrita no cliente, escolhida pelo **código**.

**Estado do formulário na falha.** `resetForm()` e `setIsOpen(false)` só rodam no sucesso (`ManualExamForm.tsx:199-204`); o formulário continua aberto com os valores. A chave de idempotência é mantida depois de falha (`lab-submission.ts:78-79`), então reenviar devolve o mesmo exame se uma tentativa anterior tiver gravado (a RPC devolve `disposition: 'already_applied'` com o mesmo `laudo_id`, `supabase/migrations/20261201120300_iter002_review_and_transactional_results.sql:447-462`; a rota responde 200, `route.ts:134-137`). Isso é o que torna "envie de novo" seguro.

**Testes que já existem.**
- Nenhum teste referencia o texto "Não foi possível confirmar o salvamento" (`grep` no repositório: só `ManualExamForm.tsx:193`). A mensagem hoje não tem teste.
- `web/tests/unit/frontend-safety.test.ts:1137-1185` (LAB-FIX-003 AC11): `isMutationOutcomeAmbiguous({ ok: false, code: 'LOOKUP_FAILED', status: 503 })` é `true`, e a chave é mantida. **Fica intacto** e protege contra tornar o `LOOKUP_FAILED` "não ambíguo".
- `web/tests/unit/frontend-safety.test.ts:343-361`: classificação de ambíguos (`TIMEOUT`, `NETWORK`, `INVALID_RESPONSE`, `REQUEST_FAILED` 503).
- `web/tests/unit/guardrails/ui-e-textos.test.ts:668-682`: ordem do `resetForm()` e que o ramo de erro contém `isMutationOutcomeAmbiguous(result)` (`:681`). **Esta story mantém essa chamada no componente** (ver "Comportamento esperado"), então o guardrail não precisa mudar.
- `web/tests/unit/api-handlers-lab.test.ts:665-715`: contrato da rota (503 `LOOKUP_FAILED` do pet e do tutor, `SAVE_FAILED`, sem detalhe interno). Intacto.

## Comportamento esperado

Uma função pura escolhe, entre as mensagens de resultado incerto, qual mostrar: `manualExamAmbiguousMessage(result: ClientMutationResult): string`.

- `result.code === 'LOOKUP_FAILED'` → **texto novo**.
- Qualquer outro código → **texto atual, literal, sem mudança de uma letra**.

**Texto atual (permanece para todos os outros casos ambíguos):**

`Não foi possível confirmar o salvamento. Envie de novo: o mesmo lançamento não será duplicado.`

**Texto novo (proposta, D1):**

`Nada foi salvo nesta tentativa: o sistema não conseguiu consultar o cadastro agora. Os valores continuam no formulário. Envie de novo: o mesmo lançamento não será duplicado.`

Por que "nesta tentativa": a chave de idempotência é a mesma depois de falha (`lab-submission.ts:78-79`). Se uma tentativa anterior tiver dado `TIMEOUT` (talvez gravou) e a seguinte voltar `LOOKUP_FAILED`, o servidor só garante que **esta** requisição não gravou. A frase "nada foi salvo" sem esse limite seria falsa nesse caso. O fecho "o mesmo lançamento não será duplicado" continua verdadeiro enquanto a pessoa reenvia no mesmo formulário aberto (mesma chave) e é o que impede o exame em duplicidade; ele é mantido de propósito.

A escolha é pelo **código**, não pelo status: o 503 também é o status do `SAVE_FAILED` (incerto), de `AUTHORIZATION_UNAVAILABLE` e de `RATE_LIMIT_UNAVAILABLE` (D2, D4).

No componente, o ternário continua: `isMutationOutcomeAmbiguous(result) ? manualExamAmbiguousMessage(result) : result.error ?? 'Não foi possível salvar o lançamento manual.'`. Os casos não ambíguos não mudam. `isMutationOutcomeAmbiguous` não muda.

**Tabela código → mensagem (esperados escritos à mão no teste):**

| # | Entrada (`code`, `status`) | Mensagem |
|---|---|---|
| 1 | `LOOKUP_FAILED`, 503 | NOVA |
| 2 | `SAVE_FAILED`, 503 | ATUAL |
| 3 | `INTERNAL`, 500 | ATUAL |
| 4 | `TIMEOUT`, sem status | ATUAL |
| 5 | `NETWORK`, sem status | ATUAL |
| 6 | `INVALID_RESPONSE`, 503 | ATUAL |
| 7 | `INVALID_RESPONSE`, 201 (sucesso sem `id`) | ATUAL |
| 8 | `AUTHORIZATION_UNAVAILABLE`, 503 | ATUAL (D2) |
| 9 | `RATE_LIMIT_UNAVAILABLE`, 503 | ATUAL (D2) |
| 10 | `REQUEST_FAILED`, 503 (corpo sem `code`) | ATUAL |

## Critérios de aceite

- [x] AC1. `export function manualExamAmbiguousMessage(result: ClientMutationResult): string` em `web/src/lib/lab/manual-entry-input.ts` (D3), pura, sem import de runtime novo (só `import type { ClientMutationResult } from '../client-mutation.ts'`). Devolve o texto novo se e somente se `result.code === 'LOOKUP_FAILED'`; senão o texto atual. Sem decidir por `status`, por `error` nem por `isMutationOutcomeAmbiguous`.
- [x] AC2. Para cada uma das **10 linhas** da tabela, a função devolve exatamente (`assert.strictEqual`) o texto da coluna "Mensagem", com os **dois textos escritos por extenso, à mão, no teste** (não importados do código; lição do TEST-005 da LAB-FIX-003: oráculo copiado do código não prova nada).
- [x] AC3. Em `ManualExamForm.tsx:190-196` a frase literal sai do componente e a escolha passa a ser `isMutationOutcomeAmbiguous(result) ? manualExamAmbiguousMessage(result) : result.error ?? 'Não foi possível salvar o lançamento manual.'`, com o import acrescentado ao de `@/lib/lab/manual-entry-input` (`:9`). O resto de `handleSubmit` fica intacto; o guardrail `ui-e-textos.test.ts:668-682` continua verde sem edição. Guardrail de fonte novo no arquivo do AC2 (técnica de `ui-e-textos.test.ts`: `readFileSync` + `assert.match`/`doesNotMatch`): o componente contém `manualExamAmbiguousMessage(result)` dentro do ramo `isMutationOutcomeAmbiguous(result) ?` e não contém mais "confirmar o salvamento" nem "Nada foi salvo".
- [x] AC4. **Cadeia real com o cliente HTTP** (sem DOM): com `requestJsonMutation` e um `fetcher` falso (como `frontend-safety.test.ts:1146-1165`), a mensagem final (`isMutationOutcomeAmbiguous(r) ? manualExamAmbiguousMessage(r) : r.error`) é: NOVA para resposta 503 com corpo `{ ok: false, code: 'LOOKUP_FAILED', error: <texto do servidor> }` (os dois textos do servidor: o do pet, sem acento, e o do tutor); ATUAL para 503 `SAVE_FAILED`; ATUAL para `fetcher` que rejeita com `AbortError` (`TIMEOUT`, `timeoutMs` pequeno) e com `TypeError` (`NETWORK`); ATUAL para 503 com corpo não JSON (`INVALID_RESPONSE`); e o texto do servidor para 409 `IDEMPOTENCY_CONFLICT` (não ambíguo, caminho intocado).
- [x] AC5. **Falha antes, passa depois**, em três tempos, com saída registrada na story: (i) só o arquivo de teste novo contra a árvore atual: falha ao carregar (export `manualExamAmbiguousMessage` inexistente); (ii) função implementada e componente **ainda antigo**: AC2 e AC4 passam, o guardrail do AC3 reprova (registrar); (iii) componente ligado: tudo verde.
- [x] AC6. **Mutações mortas**, uma a uma, desfeita cada uma e `git status --short` conferido, em tabela (mutação, teste que pegou). Funções e componente: M1 rede e tempo esgotado (`TIMEOUT`, `NETWORK`) também recebem o texto novo; M2 `LOOKUP_FAILED` devolve o texto atual (função sem o ramo); M3 decide por `status === 503` em vez do código (então `SAVE_FAILED` 503, `AUTHORIZATION_UNAVAILABLE` e `RATE_LIMIT_UNAVAILABLE` recebem o novo); M4 decide por `status >= 500` (`INTERNAL` e `INVALID_RESPONSE` recebem o novo); M5 texto novo sem "Nada foi salvo" ou sem o fecho "não será duplicado"; M6 texto atual alterado em uma palavra; M7 o componente volta à frase inline (não usa a função); M8 o componente usa a função também no ramo não ambíguo (mostraria o texto de dúvida ou o novo para 400/409); M9 `isMutationOutcomeAmbiguous` passa a tratar `LOOKUP_FAILED` como não ambíguo (cai no `result.error` do servidor, sem acento no caso do pet): morta por `frontend-safety.test.ts:1138`; M10 a função decide pelo texto do servidor (`result.error` contendo "Nada foi salvo") em vez do código (o 503 do pet, sem essa frase, ficaria com o texto atual); M11 texto novo sem "nesta tentativa" (a frase passaria a afirmar mais do que o servidor garante, ver D1 da validação). Mutação viva: o @dev registra por quê e o @qa decide.
- [x] AC7. **Sem efeito colateral.** `git diff --name-only` lista só os arquivos da "File List" (nada em `supabase/`, `web/src/app/api/`, `web/src/lib/client-mutation.ts`, `web/src/lib/lab/lab-submission.ts`, `web/src/proxy.ts`, `web/src/lib/server-authorization.ts`, `web/tests/e2e/`, `web/tests/unit/guardrails/`); nenhum `console.*` novo; sem migration; sem PII em teste, log ou texto (dados sintéticos; o texto novo não cita nome, tutor nem paciente); nenhum `skip`, `todo`, `only`, `fixme`, `timeout` ou `retries` alterado ou acrescentado (o `timeoutMs` do AC4 é argumento de `requestJsonMutation` num teste novo, não configuração do runner).
- [ ] AC8 [Dono, A-09]. **Pendência nomeada, não bloqueia o Done.** Prova em navegador com sessão real: forçar a falha de leitura do tutor (ou do paciente) no lançamento manual e ver o texto novo no alerta, com os valores ainda no formulário; forçar `TIMEOUT` ou rede fora do ar e ver o texto atual. Feita na A-09 (E2E autenticado, `docs/runbooks/iter-004-ativacao-ci-staging.md`) ou por conferência manual registrada pelo dono. Nenhum agente marca este item sem execução real. Precedente: AC11 da `LAB-FIX-004`, AC18 da `LAB-FIX-003`.
- [x] AC9. Gate de saída na raiz: `npm run lint`, `npm run typecheck` e `npm test` verdes, com a contagem de testes antes e depois registrada (o total cresce pelo arquivo novo; nenhum teste existente some).

## Definição de pronto

AC1 a AC7 e AC9 marcados com evidência na story (saídas dos três tempos, tabela de mutações, `git diff --name-only`); AC8 fica aberto como pendência do dono até a A-09, e isso aparece no registro do @dev e no gate do @qa. "Coberto" sem execução real não conta.

## Decisões para o @po (cada uma com a recomendação do @sm)

1. **D1, texto novo.** Proposta: `Nada foi salvo nesta tentativa: o sistema não conseguiu consultar o cadastro agora. Os valores continuam no formulário. Envie de novo: o mesmo lançamento não será duplicado.` Pontos de redação que o @po pode ajustar sem mexer em código além da constante e do teste: "nesta tentativa" (necessário, ver acima; sem ele a frase pode ser falsa depois de um tempo esgotado anterior), "o cadastro" (cobre paciente e tutor sem jargão) e o fecho de segurança (não pode sair: é ele que diz que reenviar não duplica). **Recomendação: o texto proposto.**
2. **D2, escopo: só `LOOKUP_FAILED` ou também os outros 503 que o código prova anteriores à gravação?** Conferido: `AUTHORIZATION_UNAVAILABLE` (`route.ts:52-53`) e `RATE_LIMIT_UNAVAILABLE` (`:64-69`) também respondem antes de qualquer gravação e hoje mostram a mesma frase de dúvida. O plano só pede `LOOKUP_FAILED`, e o texto novo diz "consultar o cadastro", que não descreve esses dois. **Recomendação: só `LOOKUP_FAILED`** (escopo do plano, sem texto novo por causa). Se o @po quiser, linha de backlog: "mensagem própria para `AUTHORIZATION_UNAVAILABLE` e `RATE_LIMIT_UNAVAILABLE` no lançamento manual" (0,25 d). Esses dois ficam com o texto atual, e a tabela os trava (linhas 8 e 9) para ninguém ampliar sem querer.
3. **D3, onde mora a função.** Opções: `web/src/lib/lab/manual-entry-input.ts` (já importado pelo formulário, módulo só do lançamento manual, testado em `manual-entry-input.test.ts`) ou `web/src/lib/lab/lab-submission.ts` (compartilhado com `results-local`). **Recomendação: `manual-entry-input.ts`**: o texto é do formulário manual; `lab-submission.ts` serve também ao fluxo de revisão do PDF, que tem outro texto. Teste em arquivo novo, para não misturar com o existente.
4. **D4, o que decide a mensagem: o código, e só o código.** Status 503 é compartilhado com casos incertos (`SAVE_FAILED`, `AUTHORIZATION_UNAVAILABLE`, `RATE_LIMIT_UNAVAILABLE`); o texto do servidor muda entre pet e tutor e não é contrato de interface. **Recomendação: `result.code === 'LOOKUP_FAILED'`**, sem exigir status (a rota só emite esse código com 503; o filtro `isMutationOutcomeAmbiguous` já está antes). A M3 e a M10 provam isso.
5. **D5, a rota não muda.** Nenhum fato do código exige mudar a rota (o código `LOOKUP_FAILED` já a distingue de `SAVE_FAILED`). Se o @po quiser alinhar o texto do servidor do paciente (`route.ts:85`, sem acento) ao do tutor, é mudança de rota e de teste de contrato (`api-handlers-lab.test.ts:665-675`), **fora desta story**; o cliente não usa esse texto.
6. **D6, sem E2E.** O projeto não renderiza `ManualExamForm` em teste de unidade (sem DOM) e o E2E autenticado só roda na A-09. A prova é a cadeia do AC4 mais o guardrail de fonte do AC3; a de navegador fica no AC8. Declarado como limite.

## Dependências

- Nenhuma story bloqueante. Parte da `LAB-FIX-003` (concluída), que criou o `LOOKUP_FAILED` da rota.
- AC8 depende da A-09 (`docs/plano-conclusao-2026-12.md`, dono).
- **Coordenação:** o B-15 (`LAB-FIX-005`) mexe em `web/src/app/lab/pacientes/[petId]/page.tsx`, `web/src/lib/lab/transform-laudo-data.ts` e `web/src/lib/lab/export-selection.ts`. Esta story **não toca nenhum deles**. A `page.tsx` do paciente só importa `ManualExamForm` (guardrail `ui-e-textos.test.ts:587-590`); a interface do componente (`ManualExamFormProps`) não muda.

## Tarefas

1. Escrever o arquivo de teste (tabela literal do AC2, cadeia do AC4, guardrail do AC3) e registrar a falha de carga contra a árvore atual — AC5(i).
2. Implementar `manualExamAmbiguousMessage` em `manual-entry-input.ts` e registrar o tempo intermediário — AC1, AC5(ii).
3. Ligar no `ManualExamForm.tsx` — AC3.
4. Registrar o tempo final — AC5(iii).
5. Prova por mutação — AC6.
6. Gates, `git diff --name-only` e registro na story — AC7, AC9.

## Riscos

- **Afirmar "nada foi salvo" quando pode ter sido** (tentativa anterior incerta): mitigado pelo "nesta tentativa" e pelo fecho "o mesmo lançamento não será duplicado" (mesma chave, `lab-submission.ts:78-79`). Se a pessoa recarregar a página, a chave muda; esse risco já existe hoje com a frase atual e não é alterado.
- **Ampliar o texto novo a casos incertos** (`SAVE_FAILED`, `INTERNAL`, rede, tempo esgotado): é o erro que a story existe para evitar; coberto pelas linhas 2 a 10 da tabela e pelas M1, M3, M4.
- **Mudança de texto visível sem prova em navegador** (AC8).
- **`LOOKUP_FAILED` vindo de outra rota:** o código também existe em `laudos/[id]/...` (`results-local/route.ts:84,135`, `review/route.ts:85`, `review/reject/route.ts:65`, `status/route.ts:41`), mas `ManualExamForm` só chama `exames-manuais`. Os outros clientes dessas rotas não são alterados. Se um dia o formulário manual chamar outra rota, o texto continua correto só se a rota também falhar antes de gravar.
- **Respostas geradas antes da rota** (por exemplo pelo `web/src/proxy.ts` ou pela hospedagem): não conferido. Se vierem como 503 com código próprio ou sem JSON, caem na frase atual (`INVALID_RESPONSE`/outro código), nunca no texto novo.

## Fora de escopo

- Mudar a rota `exames-manuais`, o `client-mutation.ts` ou `isMutationOutcomeAmbiguous`.
- Mensagem do fluxo de revisão do PDF (`LocalExtractionReview.tsx`): não conferida nesta story.
- Mensagens próprias para `AUTHORIZATION_UNAVAILABLE` e `RATE_LIMIT_UNAVAILABLE` (D2), texto do servidor do paciente (D5).
- Banco, migration, produção, autorização, cron, CI, E2E.

## Limites de verificação (declarados)

- Prova só por unidade e por leitura do fonte; **sem prova em navegador** do alerta renderizado (AC8, A-09).
- Não conferido: o corpo SQL de `create_manual_lab_exam` (se todos os erros controlados revertem a transação); respostas do proxy antes da rota; o tratamento de erro de `LocalExtractionReview.tsx`.
- Leitor de tela e celular reais: o alerta já é `role="alert"` (`ManualExamForm.tsx:250-256`), sem mudança de marcação; não verificados.
- CodeRabbit só no WSL do dono: não executado.

## Dev Notes (conferido no código, 2026-12-06)

- Convenção de teste: `node:test`, import de `../../src/lib/...ts` (`web/tests/unit/manual-entry-input.test.ts`); o runner descobre `tests/unit/*.test.ts` por glob (`web/scripts/run-unit-tests.mjs`), então o arquivo novo entra sozinho. Nome sugerido: `web/tests/unit/lancamento-manual-mensagem-erro.test.ts`.
- Cadeia do AC4: copiar a técnica de `frontend-safety.test.ts:1146-1165` (`Response` com `Content-Type: application/json`, `fetcher` tipado `as typeof fetch`).
- Dados sintéticos: sem nomes; o texto não tem dado do paciente.
- Invariantes tocadas: 7 (sem PII). Nenhuma outra (sem tenancy, service role, cron, migration).
- Execução dos gates: da raiz, `npm run lint`, `npm run typecheck`, `npm test`.

## File List

| Arquivo | Mudança |
|---|---|
| `web/src/lib/lab/manual-entry-input.ts` | `manualExamAmbiguousMessage(result)` e os dois textos; só `import type` novo |
| `web/src/components/lab/ManualExamForm.tsx` | import; ternário de `:190-196` usa a função no ramo ambíguo |
| `web/tests/unit/lancamento-manual-mensagem-erro.test.ts` | novo: tabela de 10 linhas, cadeia com `requestJsonMutation`, guardrail de fonte |
| `docs/stories/LAB-FIX-006.mensagem-do-lancamento-manual-quando-nada-foi-gravado.md` | status, checkboxes, File List, Dev Agent Record, Change Log |

Nenhum dos três arquivos do B-15 (`pacientes/[petId]/page.tsx`, `transform-laudo-data.ts`, `export-selection.ts`) é tocado.

## Registro do @sm

- Rascunho redigido pelo @sm (River) em 2026-12-06 a partir de `docs/plano-conclusao-2026-12.md:76`, da D4 da `LAB-FIX-003` e do código citado. Modelo de formato: `LAB-FIX-004`.
- `[AUTO-DECISION]` Mensagem escolhida pelo código, só `LOOKUP_FAILED` → o plano pede só esse caso e os outros 503 pré-gravação têm causa diferente (reason: escopo e honestidade do texto; D2, D4).
- `[AUTO-DECISION]` Função pura em `manual-entry-input.ts` e `isMutationOutcomeAmbiguous` mantido no componente → o guardrail `ui-e-textos.test.ts:681` segue válido sem editar teste existente (reason: menor diff, nenhum guardrail alterado).
- `[AUTO-DECISION]` "Nesta tentativa" no texto → uma tentativa anterior incerta com a mesma chave pode ter gravado (reason: não afirmar o que o servidor não garante).
- Fato do código que contraria o plano: o plano trata `LOOKUP_FAILED` como o caso em que "o servidor afirma que nada foi gravado"; o código mostra que **também** `AUTHORIZATION_UNAVAILABLE` e `RATE_LIMIT_UNAVAILABLE` (503) respondem antes de qualquer gravação (D2). E o "teste do texto por código de erro" parte do zero: hoje não há função pura nem teste da mensagem.
- Não conferido: execução de qualquer teste, build ou E2E (story em rascunho); corpo SQL da RPC; proxy; `LocalExtractionReview.tsx`.

## Validação do @po (Pax, 2026-12-06)

**Veredito: GO, 9/10.** Status Draft → Ready.

### Checklist de 10 pontos (`validate-next-story`)

| # | Ponto | Nota | Observação |
|---|---|---|---|
| 1 | Título e objetivo claros | 1 | Um problema, um texto, um código de erro |
| 2 | Descrição completa (problema, estado atual) | 1 | Tabela de respostas da rota conferida linha a linha (abaixo) |
| 3 | Critérios de aceite testáveis | 1 | AC1 a AC7 e AC9 com oráculo escrito à mão e prova por mutação; AC8 nomeado como pendência do dono |
| 4 | Escopo dentro e fora definido | 1 | "Fora de escopo" e File List fechados; AC7 lista o que não pode aparecer no diff |
| 5 | Dependências mapeadas | 1 | LAB-FIX-003 concluída; A-09 só para o AC8; coordenação com B-15 sem arquivo em comum |
| 6 | Estimativa compatível | 1 | P, 0,25 d, igual ao plano |
| 7 | Valor claro | 1 | Tira a busca por um exame inexistente sem afrouxar os casos incertos |
| 8 | Riscos documentados | 1 | Inclui o caso da tentativa anterior incerta; resíduo aceito abaixo |
| 9 | Critério de pronto | 1 | DoD exige evidência de execução; AC8 aberto declarado |
| 10 | Alinhamento com plano, épico e fatos do código | 0,5 | Um fato errado no rascunho: o reenvio devolve `disposition: 'already_applied'` (SQL), não `'replayed'` (que só existe num mock de `api-handlers-lab.test.ts:659`). Corrigido na seção "Estado do formulário". Sem efeito nos ACs |

Total 9,5, arredondado para 9 por conservadorismo.

### Fatos conferidos no código (worktree em `cfd1461`)

- **As duas respostas `LOOKUP_FAILED` vêm antes da única gravação.** `web/src/app/api/lab/pacientes/[petId]/exames-manuais/route.ts:83-86` (pet) e `:100-106` (tutor) retornam antes de `createServiceClient()` (`:117`) e da RPC `create_manual_lab_exam` (`:118-125`). Nada depois da RPC devolve esse código: o ramo de erro da RPC usa `mapLabSubmissionError` (`:128-131`), cujos códigos são `VALIDATION`, `NOT_FOUND`, `PET_NOT_FOUND`, `STATE_CONFLICT`, `PATH_MISMATCH`, `IDEMPOTENCY_CONFLICT`, `PAYLOAD_TOO_LARGE` e `SAVE_FAILED` (`web/src/lib/lab/lab-submission.ts:32-69`), e o `catch` geral (`:139-151`) só emite `CSRF_REJECTED`, `PAYLOAD_TOO_LARGE`, `UNSUPPORTED_MEDIA_TYPE`, `VALIDATION` e `INTERNAL`. Antes da RPC só há escrita do contador de cota (`:57`), que não é exame.
- **Nenhum outro caminho do formulário devolve `LOOKUP_FAILED`.** `grep` em `web/src`: o código aparece só nesta rota e em `web/src/app/api/laudos/[id]/{review,review/reject,status,results-local}/route.ts`; `ManualExamForm.tsx:184` chama apenas `/api/lab/pacientes/${petId}/exames-manuais`. `web/src/proxy.ts` e `web/src/lib/supabase/` não contêm o código. Respostas da hospedagem antes da rota: não conferido (se existirem, não trazem esse código e caem no texto atual).
- **Chave de idempotência e tentativa anterior incerta (ponto do @sm): o cenário é possível e o reenvio não duplica.** A chave só muda depois de sucesso (`lab-submission.ts:100-116`, `key = newKey()` só se `isSuccess`); o formulário cria o submitter uma vez (`ManualExamForm.tsx:119`) e não chama `submitter.reset()` (nem em "Limpar campos", `:394-397`, nem em `resetForm`, `:140-145`). Logo: tentativa 1 com `TIMEOUT` pode ter confirmado no banco; tentativa 2, mesma chave, pode voltar `LOOKUP_FAILED` (a leitura do pet acontece antes da RPC). Na tentativa 3, mesma chave, a RPC trava pela chave (`pg_advisory_xact_lock`, migration `20261201120300_iter002_review_and_transactional_results.sql:439-445`), encontra a submissão e devolve o mesmo `laudo_id` com `already_applied` (`:447-462`); se o conteúdo mudou (valores editados, ou dados do pet/tutor alterados entre as tentativas, pois o hash cobre `p_result`, `:431-437`), devolve `idempotency_conflict` → 409 com texto próprio. Em nenhum dos casos cria segundo exame. Por isso a frase **não pode** dizer "nada foi salvo" sem limite: só "nesta tentativa" é garantido.
- **Resíduo aceito (não muda o texto):** no cenário acima, se a pessoa ler "Nada foi salvo nesta tentativa" e **abandonar** a página sem reenviar, o exame da tentativa 1 existe e ela pode achar que não. Raro (exige confirmação no banco com resposta perdida, seguida de falha de leitura do cadastro, seguida de abandono); a planilha do paciente mostra o exame ao recarregar; e o texto manda reenviar, o que resolve os dois casos. Se a pessoa recarregar a página, a chave muda e o risco de duplicar já existe hoje com a frase atual (não alterado).
- **Onde a mensagem é escolhida e cobertura atual.** Ternário em `ManualExamForm.tsx:190-196`, frase literal em `:193`. `grep` por "confirmar o salvamento" no repositório (`.ts`/`.tsx`, sem `node_modules`): só `ManualExamForm.tsx:193`. Nenhum teste cobre a frase atual. O guardrail `ui-e-textos.test.ts:668-682` exige `isMutationOutcomeAmbiguous(result)` no ramo de erro, compatível com o AC3. `frontend-safety.test.ts:1137-1176` trava `LOOKUP_FAILED` como ambíguo (M9).
- **`AUTHORIZATION_UNAVAILABLE` (503) e `RATE_LIMIT_UNAVAILABLE` (503) também antes de gravar:** `server-authorization.ts:77-82,133-138` e `route.ts:52-53`; `route.ts:64-69`. Confirmado.
- **Não conferido:** execução de testes (story sem código); renderização no navegador; `LocalExtractionReview.tsx`.

### Decisões

- **D1, texto.** Aprovado o texto proposto, sem mudança, porque é verdadeiro no pior caso conferido acima ("nesta tentativa"), diz o que fazer e mantém a garantia de não duplicar, que é o que o código assegura.
  - Texto novo (só `LOOKUP_FAILED`), literal: `Nada foi salvo nesta tentativa: o sistema não conseguiu consultar o cadastro agora. Os valores continuam no formulário. Envie de novo: o mesmo lançamento não será duplicado.`
  - Texto atual, que permanece para todos os outros casos ambíguos, literal: `Não foi possível confirmar o salvamento. Envie de novo: o mesmo lançamento não será duplicado.`
  - "Os valores continuam no formulário" conferido: `resetForm()` e `setIsOpen(false)` só no sucesso (`ManualExamForm.tsx:199-204`), e o alerta fica dentro do formulário aberto (`:250-256`). Acrescentada a mutação M11 (texto sem "nesta tentativa") no AC6.
- **D2, escopo.** Só `LOOKUP_FAILED`, porque é o que o plano pede e "consultar o cadastro" não descreve falha de autorização nem de cota; os outros dois ficam com o texto atual, travados pelas linhas 8 e 9 da tabela. Vale linha de backlog (B-38, baixa prioridade), texto abaixo.
- **D3, local da função.** `web/src/lib/lab/manual-entry-input.ts`, porque já é o módulo puro do formulário manual e já é importado por ele (`ManualExamForm.tsx:9`); `lab-submission.ts` é compartilhado com `results-local`.
- **D4, critério.** Só `result.code === 'LOOKUP_FAILED'`, porque o status 503 é compartilhado com `SAVE_FAILED` (incerto) e o texto do servidor difere entre pet e tutor; M3 e M10 provam.
- **D5, rota intocada.** A rota já distingue o caso pelo código; alinhar o texto do servidor do pet (`route.ts:85`, sem acento) não muda o que a pessoa vê depois desta story e não vale linha própria (pode entrar de carona na B-17, que já mexe em `LOOKUP_FAILED` de rotas de laboratório).
- **D6, sem E2E.** Aceito, porque não há DOM nos testes de unidade e o E2E autenticado só roda na A-09; a prova é AC2 + AC3 + AC4 e o navegador fica no AC8 (dono).

### ACs alterados

- AC6: acrescentada a M11 (texto novo sem "nesta tentativa"). Nenhum outro AC mudou.
- Seção "Estado do formulário na falha": `disposition` corrigido de `'replayed'` para `'already_applied'`, com a linha da migration.

### Texto proposto para o plano (`docs/plano-conclusao-2026-12.md`)

**B-16 (substitui a descrição atual):** Mensagem do lançamento manual quando o servidor afirma que nada foi gravado (`LOOKUP_FAILED`, 503). Story `LAB-FIX-006` (GO 9/10, Ready). Função pura `manualExamAmbiguousMessage` em `web/src/lib/lab/manual-entry-input.ts`, escolhida só pelo código: `LOOKUP_FAILED` passa a mostrar "Nada foi salvo nesta tentativa: o sistema não conseguiu consultar o cadastro agora. Os valores continuam no formulário. Envie de novo: o mesmo lançamento não será duplicado."; todos os outros casos ambíguos (rede, tempo esgotado, resposta inválida, `SAVE_FAILED`, `INTERNAL`, `AUTHORIZATION_UNAVAILABLE`, `RATE_LIMIT_UNAVAILABLE`) mantêm "Não foi possível confirmar o salvamento. Envie de novo: o mesmo lançamento não será duplicado." "Nesta tentativa" é obrigatório: uma tentativa anterior com tempo esgotado, mesma chave, pode ter gravado; o reenvio não duplica (RPC devolve o mesmo exame ou 409). Prova em navegador fica com o dono na A-09 | `@dev` `@qa` | LAB-FIX-003 | 0,25 d | Tabela de 10 códigos com textos escritos à mão no teste; cadeia com `requestJsonMutation`; 11 mutações mortas; lint, typecheck e test verdes

**B-38 (nova, baixa prioridade):** Lançamento manual, mensagem própria para `AUTHORIZATION_UNAVAILABLE` e `RATE_LIMIT_UNAVAILABLE` (503): os dois respondem antes de qualquer gravação (`exames-manuais/route.ts:52-53` e `:64-69`), mas o formulário mostra "Não foi possível confirmar o salvamento", que sugere dúvida. Avaliar texto que diga que nada foi salvo nesta tentativa e peça para aguardar e reenviar, escolhido pelo código, sem afetar os casos incertos (origem: D2 da `LAB-FIX-006`). Fazer só depois da B-16 mesclada, estendendo `manualExamAmbiguousMessage` | `@sm` `@po` `@dev` `@qa` | B-16 | 0,25 d | Teste do texto por código; `SAVE_FAILED`, `INTERNAL`, rede e tempo esgotado mantêm a mensagem atual; `LOOKUP_FAILED` mantém o texto da B-16

## Dev Agent Record (@dev, Dex, 2026-12-06)

Worktree `wt-b16`, branch `local/b16`, base `4fbcdca`. Modo YOLO. Node v22.23.5; `npm ci` em `web/`.

**Commits**
- `e628081` test(lab): mensagem do lançamento manual por código de erro, falhando [LAB-FIX-006]
- `f25efe3` fix(lab): manualExamAmbiguousMessage escolhe o texto pelo código LOOKUP_FAILED [LAB-FIX-006]
- `466d08f` fix(lab): lançamento manual mostra 'nada foi salvo nesta tentativa' no LOOKUP_FAILED [LAB-FIX-006]

**IDS:** REUSE do módulo `manual-entry-input.ts` (D3) e da técnica de `fetcher` falso de `frontend-safety.test.ts:1146-1165` e de leitura de fonte de `ui-e-textos.test.ts`; CREATE só do arquivo de teste novo (D3 pede arquivo próprio).

**AC5, três tempos** (`node --test tests/unit/lancamento-manual-mensagem-erro.test.ts`, em `web/`)
- (i) só o teste, árvore em `4fbcdca`: `SyntaxError: The requested module '../../src/lib/lab/manual-entry-input.ts' does not provide an export named 'manualExamAmbiguousMessage'` → `tests 1, pass 0, fail 1` (falha ao carregar, motivo certo).
- (ii) função implementada, componente antigo: `tests 19, pass 18, fail 1`; reprovou só `LAB-FIX-006 AC3: o formulário usa manualExamAmbiguousMessage só no ramo ambíguo e não tem a frase inline` (primeira asserção: import ausente).
- (iii) componente ligado: o arquivo novo + `frontend-safety.test.ts` + `guardrails/ui-e-textos.test.ts`: `tests 85, pass 85, fail 0` (guardrail `ui-e-textos.test.ts:668-682` verde sem edição).

**AC6, mutações** (uma por vez, aplicada por script descartável fora do repositório, rodando os três arquivos acima; revertida com `git checkout` e `git status --short` vazio depois de cada uma)

| Mutação | Resultado | Teste(s) que pegaram |
|---|---|---|
| M1 `TIMEOUT`/`NETWORK` recebem o texto novo | Morta (4) | AC2 linhas 4 e 5; AC4 tempo esgotado e rede |
| M2 função sem o ramo `LOOKUP_FAILED` | Morta (4) | AC2 linha 1; AC1 código; AC4 pet e tutor |
| M3 decide por `status === 503` | Morta (8) | AC2 linhas 2, 6, 8, 9, 10; AC1; AC4 `SAVE_FAILED` e não JSON |
| M4 decide por `status >= 500` | Morta (9) | AC2 linhas 2, 3, 6, 8, 9, 10; AC1; AC4 `SAVE_FAILED` e não JSON |
| M5a texto novo sem "Nada foi salvo" | Morta (4) | AC2 linha 1; AC1; AC4 pet e tutor |
| M5b texto novo sem o fecho "o mesmo lançamento não será duplicado" | Morta (4) | idem M5a |
| M6 texto atual com uma palavra trocada ("confirmar" → "verificar") | Morta (14) | AC2 linhas 2 a 10; AC1; AC4 `SAVE_FAILED`, tempo, rede, não JSON |
| M7 componente volta à frase inline | Morta (1) | AC3 guardrail |
| M8 componente usa a função também no ramo não ambíguo | Morta (1) | AC3 guardrail |
| M9 `isMutationOutcomeAmbiguous` trata `LOOKUP_FAILED` como não ambíguo | Morta (3) | `frontend-safety.test.ts` LAB-FIX-003 AC11; AC4 pet e tutor |
| M10 decide por `result.error` contendo "Nada foi salvo" | Morta (3) | AC2 linha 1; AC1; AC4 pet (o do tutor contém a frase e passa, como previsto) |
| M11 texto novo sem "nesta tentativa" | Morta (4) | AC2 linha 1; AC1; AC4 pet e tutor |

Nenhuma mutação viva. Árvore limpa ao fim (`git status --short` vazio).

**AC7:** `git diff --name-only 4fbcdca` (antes do commit desta story) = `web/src/components/lab/ManualExamForm.tsx`, `web/src/lib/lab/manual-entry-input.ts`, `web/tests/unit/lancamento-manual-mensagem-erro.test.ts` (mais esta story). Diff: +187/-2 (`ManualExamForm.tsx` +2/-2, `manual-entry-input.ts` +18/-0, teste +167/-0). Nenhum `console.*`, `skip`, `only`, `todo`, `fixme`, `retries` ou config de teste acrescentado (o único `timeoutMs: 5` é argumento de `requestJsonMutation`); sem migration; dados sintéticos (UUIDs de zeros, sem nome). O módulo só ganhou `import type`.

**AC9, gate na raiz:** `npm run lint` saída 0; `npm run typecheck` saída 0; `npm test` saída 0, 92 arquivos, `tests 1054, pass 1054, fail 0, skipped 0, todo 0` (base 1035; +19 do arquivo novo; nenhum teste existente removido). Piso de cobertura: verificado pelo próprio `npm test` (saída 0).

**Não executado / pendente:** AC8 (navegador com sessão real, dono, A-09); CodeRabbit (só no WSL do dono); E2E; build do Next (`npm run build`) não executado (fora do gate da story).

## QA Results

**Gate:** CONCERNS, sem bloqueio · **Revisor:** Quinn (@qa) · **Data:** 2026-12-06 · **Revisão:** base `4fbcdca`, head `672f7a9` · **Arquivo:** `docs/qa/gates/LAB-FIX-006-mensagem-do-lancamento-manual-quando-nada-foi-gravado.yml`

- **ATENÇÃO, sem prova de navegador:** o texto visível do alerta muda. A renderização não foi vista com sessão real. Fica com o dono no AC8, na A-09 (EVID-LF6-02).
- **A frase nova, parte por parte, conferida no código:**
  - "Nada foi salvo nesta tentativa": **verdadeira**. Os únicos `LOOKUP_FAILED` saem de `exames-manuais/route.ts:83-86` e `:100-106`, antes de `createServiceClient` (`:117`) e da RPC (`:118-125`). Antes deles, a única escrita é o contador de cota (`route.ts:57`), que não é exame. O cliente lê o código do corpo JSON e só quando o corpo tem `ok` booleano (`client-mutation.ts:54-68`). `proxy.ts` não devolve JSON com `code`. Páginas de erro da hospedagem caem em `INVALID_RESPONSE`, ou seja, no texto atual (não executado).
  - "Os valores continuam no formulário": **verdadeira**. O ramo de erro retorna antes de `resetForm()` e de `setIsOpen(false)` (`ManualExamForm.tsx:190-203`).
  - "Envie de novo": **verdadeira**. `finally setSubmitting(false)` (`:207-208`) e `pending = null` (`lab-submission.ts:111-113`).
  - "O mesmo lançamento não será duplicado": **condicional**. A chave é mantida depois da falha (`lab-submission.ts:109`; o formulário nunca chama `reset()`). Com os mesmos dados, a RPC devolve `already_applied` com o mesmo exame se uma tentativa anterior gravou, ou cria um só (migration `20261201120300`, `:439-462`, `:474-529`). Com os dados alterados, devolve 409 `IDEMPOTENCY_CONFLICT` se uma tentativa anterior gravou, ou cria um só. Recarregar a página troca a chave. Esse risco já existia e está declarado em "Riscos" (INFO-LF6-03).
- **Antes/depois, refeito em checkout descartável da base:**
  - Na base, o teste novo falha ao carregar: o export `manualExamAmbiguousMessage` não existe.
  - Com a função e o componente antigo: 18/19, e só o guardrail do AC3 reprova.
  - Na cabeça: 19/19.
- **Mutações do @qa (20, desfeitas uma a uma com a árvore limpa conferida):**
  - **16 mortas:** `LOOKUP_FAILED` com o texto antigo; rede ou tempo esgotado com o texto novo; decisão por `status === 503` e por `>= 500`; texto sem "nesta tentativa", sem o fecho ou sem "Os valores continuam"; `SAVE_FAILED` com o texto novo; componente sem `isMutationOutcomeAmbiguous` antes (3 formas); componente com o texto inline (2 formas); decisão por `result.error`; texto atual alterado; `isMutationOutcomeAmbiguous` tratando `LOOKUP_FAILED` como não ambíguo.
  - **4 vivas:** a comparação do código sem igualdade exata (`toUpperCase`, `includes('LOOKUP_FAILED')`, `includes('LOOKUP')`, `startsWith('LOOKUP')`). Hoje equivalem ao código, porque nenhuma rota emite código parecido, mas o "somente se" do AC1 não está travado.
- **Achados:**
  - TEST-LF6-01 (low, aberto): as 4 mutações vivas acima. Recomendação ao @dev, só no teste: duas entradas escritas à mão esperando o texto atual, `code: 'lookup_failed'` e `code: 'LOOKUP_FAILED_PARTIAL'`. Pode ir de carona na B-38.
  - EVID-LF6-02 (medium, aberto, dono): AC8.
  - INFO-LF6-03 (info, aceito): a troca de chave ao recarregar e o consumo de cota, já descritos acima.
- **Regressão e invariantes:**
  - Do componente, só mudam as linhas 9 e 193. O ramo não ambíguo, o sucesso, o `catch` e o `finally` estão idênticos.
  - O `import type` sai na compilação, sem ciclo (`client-mutation.ts` só importa `identifiers.ts`).
  - Sem `console.*`, sem PII, sem migration, rota intocada, nenhum `skip`/`only`/`todo`/`retries`/config novo.
  - Os textos batem letra por letra com a D1 do @po.
- **Gates reexecutados na raiz:** `npm run lint` exit 0; `npm run typecheck` exit 0; `npm test` 1054/1054, 0 fail, 0 skipped. A base dá 1035/1035.
- **File List e checkboxes:** batem com `git diff --name-only 4fbcdca..HEAD`. O AC8 continua desmarcado, como deve.
- **Status:** `[AUTO-DECISION]` não alterado pelo @qa, porque a missão limita a edição a esta seção. Com CONCERNS, a story pode ir de InReview para Done depois do merge, e o AC8 fica aberto com o dono.
- **Não executado:**
  - AC8, no navegador.
  - Respostas reais da hospedagem.
  - A RPC em banco: o reenvio foi lido no SQL, não executado.
  - Build, E2E e CI.
  - CodeRabbit (só no WSL do dono), diagnóstico SYNAPSE e checklist-runner.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-06 | 0.1 | Rascunho criado a partir do B-16. Status: Draft | @sm (River) |
| 2026-12-06 | 0.2 | Validada: GO 9/10, Status Ready. D1 a D6 decididas (texto proposto aprovado sem mudança; só `LOOKUP_FAILED`; B-38 proposta). Correção factual: `already_applied` em vez de `replayed`. AC6 ganha M11 | @po (Pax) |
| 2026-12-06 | 0.3 | Implementada: `manualExamAmbiguousMessage`, componente ligado, 19 testes novos, M1 a M11 mortas, gates verdes (1054). Status InReview; AC8 aberto (dono, A-09) | @dev (Dex) |
| 2026-12-06 | 0.4 | QA gate CONCERNS (sem bloqueio): TEST-LF6-01 low, EVID-LF6-02 medium (AC8, dono), INFO-LF6-03; seção QA Results | @qa (Quinn) |
| 2026-12-06 | 0.5 | `TEST-LF6-01` fechado antes do PR com três linhas a mais na tabela de testes (igualdade exata do código). PR #64 mesclado (`51e1327`); CI do PR: run `47678673235` (`pull_request`, cabeça `3d7c712`, tentativa 1): 12 jobs success e 1 skipped; "E2E Public" 174 passed e 4 skipped, os três "E2E Smoke" 3 passed cada, sem teste instável nem repetido; nenhum artefato `playwright-*`. CI do `main` no push `51e1327`: run `47679286723` success na primeira tentativa (12 jobs success e 1 skipped; "E2E Public" 174 passed e 4 skipped; os três "E2E Smoke" 3 passed cada; sem teste instável); Vercel "Deployment has completed". Anotação da D4 colada no gate da `LAB-FIX-003`. Status: Done, com o AC8 pendente do dono | orquestrador (@devops) |
