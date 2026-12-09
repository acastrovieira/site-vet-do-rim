# REL-FIX-063: Cadastro de tutor e de paciente e inativar paciente: quando a verificação do limite de operações está indisponível, a tela diz isso e deixa tentar de novo

**Status:** Draft (2026-12-09)
**Tipo:** correção de texto e de trava do formulário (SDC) · **Data:** 2026-12-09
**Origem:** item **B-101** de `docs/plano-conclusao-2026-12.md:154` (aberto pela decisão D2 da `REL-FIX-046`, B-55).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** **0,15 d** (a da linha; ver "Estimativa": os três componentes não precisam mudar).
**Dependência:** B-55 (`REL-FIX-046`, **Done**, mesclada pelo PR #111, `47b1831`). Árvore do levantamento: `main` em `e450a74`, worktree `wt-b101`, branch `local/b101`.
**Sem banco, sem migration, sem mudança nas rotas, sem E2E.** Muda a biblioteca `web/src/lib/client-mutation.ts` e testes. Muda texto visível ao usuário e a condição que trava o formulário depois de uma falha, esta última sem tocar nos componentes.
**Como foi conferido:** leitura do código mais **execução** (scripts e saídas em `sm-b101/` do rascunho da sessão, fora da árvore e não versionados): handlers reais de `POST /api/tutores`, `POST /api/pets`, `PATCH /api/pets/[id]` e `POST /api/pets/[id]/obito` com o harness de teste (cota indisponível injetada), a cadeia real `requestJsonMutation` → `isMutationOutcomeAmbiguous` → `isMutationRefusedBeforeWrite` → `getMutationErrorCopy`, e um protótipo do desenho em cópia `git archive HEAD` (Node v22.23.5) rodando os testes vizinhos. Nada foi aplicado na árvore.

## Decisão do dono (registrada)

Em **2026-12-08** o dono confirmou o texto exato da mensagem de cota indisponível:

> "O sistema não conseguiu verificar o limite de operações agora. Tente novamente em instantes."

Sem o fecho "não será duplicado": as rotas não têm idempotência (executado, ver abaixo). O texto vale como está: o `@dev` não o reformula, não acrescenta "Nada foi salvo nesta tentativa" nem "Os dados preenchidos continuam na tela". O **título** não veio da decisão do dono; a proposta está na D1.

## Problema

### Em linguagem simples

Quando o cadastro de um tutor, o cadastro de um paciente ou a inativação de um paciente falha porque o sistema **não conseguiu consultar o contador de limite de operações naquele instante** (falha passageira do banco), o servidor responde com certeza: "não gravei nada". A tela, porém, mostra:

> **Confirmação pendente**: Não foi possível confirmar se o cadastro foi concluído. Confira a lista de tutores antes de iniciar outra tentativa.

(para paciente, "lista de pacientes"). Isso traz os mesmos problemas que a `REL-FIX-046` removeu para a autorização:

1. **Dúvida falsa.** A pessoa vai à lista procurar um cadastro que não existe.
2. **O formulário trava.** O botão fica desligado ("Confira a lista antes de reenviar") e só volta com recarga da página, **perdendo o que foi digitado**, para uma falha que dura segundos.

A `REL-FIX-046` corrigiu isso só para `AUTHORIZATION_UNAVAILABLE` e deixou a cota de fora (D2). Esta story fecha a cota.

### No código (árvore `e450a74`)

1. `web/src/lib/client-mutation.ts:117-119`: `isMutationRefusedBeforeWrite` devolve verdadeiro **só** para `AUTHORIZATION_UNAVAILABLE`.
2. `web/src/lib/client-mutation.ts:101-108`: `isMutationOutcomeAmbiguous` devolve verdadeiro para `TIMEOUT`, `NETWORK`, `INVALID_RESPONSE` e qualquer `status >= 500`; um 503 `RATE_LIMIT_UNAVAILABLE` cai aí.
3. `web/src/lib/client-mutation.ts:121-139`: `getMutationErrorCopy` testa o predicado primeiro (`:125`, texto da autorização) e depois o ambíguo (`:132`, "Confirmação pendente"). Para `RATE_LIMIT_UNAVAILABLE` o predicado é falso e vale o ambíguo.
4. As três rotas respondem a cota indisponível sempre com **503** e o corpo `{ ok: false, error: 'Não foi possível validar o limite da operação.', code: 'RATE_LIMIT_UNAVAILABLE' }`: `web/src/app/api/pets/route.ts:48-52` (código na `:50`), `web/src/app/api/tutores/route.ts:74-78` (`:76`) e `web/src/app/api/pets/[id]/route.ts:57-61` (`:59`).
5. Os três pontos de trava **já usam o predicado**, então liberam sozinhos quando o predicado crescer: `TutorForm.tsx:84` e `PacienteForm.tsx:119` (`if (isMutationOutcomeAmbiguous(result) && !isMutationRefusedBeforeWrite(result)) {`) e `TutorPetActions.tsx:172` (inativar, `handleExcluirPet`, com o `STATE_CONFLICT`). O óbito (`TutorPetActions.tsx:117`) usa `isMutationOutcomeAmbiguous(result) || result.code === 'STATE_CONFLICT'`, sem o predicado, e **continua assim**.

Consequência de 5: **nenhum componente precisa mudar**. Estender o predicado e dar o ramo de texto na biblioteca basta para texto **e** trava (provado no protótipo, abaixo).

## Reprodução por execução

Script descartável `sm-b101/copy/web/tests/unit/repro-b101.test.ts` (cópia `git archive HEAD` de `web/` fora da árvore, `node_modules` por link; o roteiro foi apagado depois) com o harness de `web/tests/unit/iter003-tutores-pets-routes.test.ts` (cota indisponível injetada na RPC `consume_clinical_rate_limit`). Comando, a partir da cópia de `web/`: `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --test tests/unit/repro-b101.test.ts`. Saída em `sm-b101/saida-repro.txt`.

### As rotas respondem 503 antes de gravar (executado)

| Rota | Resposta com a cota indisponível | Clientes service role criados | RPCs de gravação | RPC de cota |
|---|---|---|---|---|
| `POST /api/tutores` | `503` `RATE_LIMIT_UNAVAILABLE` | 0 | 0 | 1 (`consume_clinical_rate_limit`) |
| `POST /api/pets` | `503` `RATE_LIMIT_UNAVAILABLE` | 0 | 0 | 1 |
| `PATCH /api/pets/[id]` (inativar) | `503` `RATE_LIMIT_UNAVAILABLE` | 0 | 0 | 1 |
| `POST /api/pets/[id]/obito` (fora de escopo, só para o resíduo do Risco 3) | `503` `RATE_LIMIT_UNAVAILABLE` | 0 | 0 | 1 |

Controle com a cota liberada: `POST /api/pets` 201 e `PATCH /api/pets/[id]` 200, ambos com 1 RPC de gravação (os controles de `POST /api/tutores` e do óbito devolveram 400 com o corpo mínimo do roteiro, validação anterior à gravação; o controle de tutor com corpo válido está no teste de duplicidade abaixo). Leitura confirma: a cota é consumida depois de `authorizeClinicalRoute` e do CSRF e **antes** de `createServiceClient()` (`pets/route.ts:41-53` e `:95`; `tutores/route.ts:67-79` e `:115`; `pets/[id]/route.ts:50-62` e `:135`). **Conclusão: um 503 `RATE_LIMIT_UNAVAILABLE` não grava nada naquela requisição.** O texto da cota pode ser afirmado como "não consegui verificar o limite", sem prometer mais do que isso.

### O que a pessoa lê hoje (cadeia real `requestJsonMutation`, `fetch` falso com o corpo exato da rota)

| Entrada | `isMutationOutcomeAmbiguous` | `isMutationRefusedBeforeWrite` | Título e texto |
|---|---|---|---|
| 503 `RATE_LIMIT_UNAVAILABLE` (tutor, pets e inativar, mesmo resultado) | sim | **não** | **Confirmação pendente**: Não foi possível confirmar se o cadastro foi concluído. Confira a lista de tutores antes de iniciar outra tentativa. (paciente: "lista de pacientes") |
| 503 `AUTHORIZATION_UNAVAILABLE` (já corrigido pela `REL-FIX-046`) | sim | sim | Autorização temporariamente indisponível: Nada foi salvo nesta tentativa: sua permissão não pôde ser confirmada agora. Os dados preenchidos continuam na tela. Aguarde um pouco e tente de novo. |
| 429 `RATE_LIMITED` | não | não | Erro ao salvar paciente: Não foi possível concluir o cadastro com segurança. Tente novamente em instantes. (texto padrão; não muda) |

### Sem idempotência (executado, de novo)

Dois `POST /api/tutores` idênticos devolvem **201 e 201** com **2** chamadas da RPC de gravação; dois `POST /api/pets` idênticos, **201 e 201** com **2** chamadas. (`sm-b101/saida-repro.txt`, linhas `DUP`.) Logo o fecho "não será duplicado" seria falso e **não pode** ser usado; a decisão do dono já o exclui.

### Protótipo do desenho (cópia fora da árvore)

Na cópia, só `client-mutation.ts`: predicado com os dois códigos por igualdade exata e um ramo de texto para `RATE_LIMIT_UNAVAILABLE` na frente do ramo da autorização. Resultado (`sm-b101/saida-prototipo.txt`), no protótipo, para 503 `RATE_LIMIT_UNAVAILABLE`: ambíguo sim, predicado sim (a condição de trava dos três pontos dá **falso**: formulário não trava), texto do dono. Testes vizinhos rodados na cópia (com `docs/` e `supabase/` copiados):

| Arquivo de teste | Resultado no protótipo |
|---|---|
| `frontend-safety`, `lancamento-manual-mensagem-erro`, `server-error-text`, `mensagens-de-erro-compartilhadas`, `guardrails/ui-e-textos`, `guardrails/rotas-e-autorizacao`, `api-handlers-pets-obito`, `api-handlers-lab` | 41, 41, 41, 21, 25, 30, 13 e 59 aprovados, **0 falhas**, sem edição |
| `cadastro-autorizacao-indisponivel` (`REL-FIX-046`) | 5 aprovados, **3 falhas esperadas**: AC2 (a lista de falsos tem `RATE_LIMIT_UNAVAILABLE`), AC2 (guardrail do literal e do predicado) e AC3 (controle "pendente" com `RATE_LIMIT_UNAVAILABLE`) |
| `obito-error-vazio` | 15 aprovados, **1 falha esperada**: `REL-FIX-035 AC2`, linha `[503, 'RATE_LIMIT_UNAVAILABLE', PENDENTE]` (óbito com `error` vazio chama `getMutationErrorCopy`) |

Ou seja: **quatro testes existentes precisam mudar**, todos por mudar o comportamento que a story pede; nenhum outro. O AC6 da `REL-FIX-046` ("`obito-error-vazio` passa sem edição") deixa de valer para essa única linha (D3).

## Outros chamadores de `getMutationErrorCopy` e do predicado

| Chamador | Afetado? |
|---|---|
| `TutorForm.tsx` (`POST /api/tutores`) | **Sim**: passa a mostrar o texto novo e a não travar. Sem edição do arquivo. |
| `PacienteForm.tsx` (`POST /api/pets`) | **Sim**: idem. |
| `TutorPetActions.tsx` inativar (`PATCH /api/pets/[id]`) | **Sim**: idem; o modal não trava nem faz `router.refresh()` para este código. |
| `TutorPetActions.tsx` óbito (`POST /api/pets/[id]/obito`) | **Na prática não**: a escolha do texto usa `result.error` primeiro e o servidor sempre manda texto para este código (`Não foi possível validar o limite da operação.`, executado). Só cai em `getMutationErrorCopy` com `error` vazio (caso sintético da `REL-FIX-033`/`035`). Resíduo no Risco 3. |
| `ManualExamForm.tsx` (lançamento manual) | **Não**: usa `isMutationOutcomeAmbiguous` e `manualExamAmbiguousMessage`, com texto próprio e idempotência (`LAB-FIX-013`). `isMutationOutcomeAmbiguous` não muda. |
| `ClinicSwitcher.tsx` | **Não**: usa `requestJsonMutation`, sem `getMutationErrorCopy` nem o predicado. |
| `PATCH /api/tutores/[id]` (editar tutor; `tutores/[id]/route.ts:92` também responde `RATE_LIMIT_UNAVAILABLE`) | **Sem chamador na interface**: `grep` em `web/src` não acha uso cliente dessa rota. Fora de escopo. |

## Desenho proposto

### Opções

| Opção | O que faz | Efeito para a pessoa | Custo e risco |
|---|---|---|---|
| **A (recomendada)** | `isMutationRefusedBeforeWrite` passa a valer para os **dois** códigos por igualdade exata; `getMutationErrorCopy` ganha, na frente do ramo da autorização, o ramo da cota com o texto do dono; os três pontos de trava seguem **sem edição** | Lê o texto do dono, mantém o que digitou, o botão volta a "Salvar tutor"/"Salvar paciente" e tenta de novo | 0,15 d. Muda 1 função de biblioteca e 4 testes existentes mais o teste novo. Risco: o código vem do corpo (Risco 1) |
| B | Só o texto da cota, sem soltar a trava | Lê "tente novamente" com o botão desligado e a faixa "resultado não confirmado": tela contraditória | Não recomendada (mesma razão da Opção C da `REL-FIX-046`) |
| C | Predicado separado só da cota e condição de trava `&& !a && !b` nos três componentes | Igual à A | 0,3 d; mexe em três componentes e em três guardrails de fonte da `REL-FIX-046` sem ganho. Não recomendada |

### Detalhe da Opção A

1. `web/src/lib/client-mutation.ts`: `isMutationRefusedBeforeWrite(result)` devolve `!result.ok && (result.code === 'AUTHORIZATION_UNAVAILABLE' || result.code === 'RATE_LIMIT_UNAVAILABLE')`, **igualdade exata de código**, sem olhar `status` nem `error`. Atualizar o comentário do predicado (`:109-116`, hoje só cita `AUTHORIZATION_UNAVAILABLE`) para os dois códigos e a razão (as três rotas respondem antes de criar o cliente service role).
2. `getMutationErrorCopy`: dentro do ramo do predicado (`:125`), o texto depende do código: `RATE_LIMIT_UNAVAILABLE` devolve o título e a mensagem da cota; `AUTHORIZATION_UNAVAILABLE` devolve o que devolve hoje, **sem mudar uma letra**. O ramo do ambíguo (`:132`) e os demais ficam. Forma exata do `if` fica com o `@dev`, desde que o AC1 e o AC2 passem.
3. `isMutationOutcomeAmbiguous` **não muda** (o lançamento manual e o óbito dependem de ele ser verdadeiro para este código).
4. Componentes, rotas, `ManualExamForm`, `manual-entry-input.ts`: **fora do diff**.

### Texto exato

- **Mensagem (decisão do dono, 2026-12-08, caractere por caractere):** `O sistema não conseguiu verificar o limite de operações agora. Tente novamente em instantes.`
- **Título (proposta do `@sm`, D1):** `Limite de operações temporariamente indisponível`, no padrão do título da autorização (`Autorização temporariamente indisponível`). Alternativa curta: `Limite de operações indisponível`.

### Efeito no piso de cobertura

`web/src/lib/client-mutation.ts` está em `src/lib/**` (piso 93/92/92 em `web/tests/coverage-floor.json`). A mudança acrescenta 1 comparação de código e 1 ramo de texto, todos executados pelos testes novos (AC1 e AC2). **Não medi a cobertura atual**; o `@dev` registra a saída de "Piso de cobertura".

### Limites do desenho

- Decide pelo **código**, que vem do corpo da resposta (`client-mutation.ts:65`). Camada fora do repositório que forjasse esse código num 5xx depois de gravar não foi conferida (Risco 1).
- Não há teste de DOM nos testes unitários: a prova da trava é por **guardrail de fonte** (já existente, `REL-FIX-046` AC4/AC5/AC6) mais uma **tabela de comportamento** sobre as funções reais (AC4). O que a pessoa vê na tela fica com o dono (AC13).

## Critérios de Aceitação

1. **AC1 (texto da cota pela cadeia real, tutor e paciente):** no arquivo de teste `web/tests/unit/cadastro-autorizacao-indisponivel.test.ts` (ampliado; ver AC7), `requestJsonMutation` com `fetcher` falso devolvendo **503** e o corpo `{ ok: false, error: 'Não foi possível validar o limite da operação.', code: 'RATE_LIMIT_UNAVAILABLE' }` (corpo exato das rotas) → `getMutationErrorCopy(result, 'tutor')` **e** `(result, 'paciente')` devolvem, por `assert.strictEqual` com literais escritos à mão (não importados), mensagem `O sistema não conseguiu verificar o limite de operações agora. Tente novamente em instantes.` e o título que o `@po` fixar na D1. A mensagem **não** contém `duplicad`, `Confira a lista`, `cadastro` nem `Nada foi salvo`, e é **idêntica** para tutor e paciente. O corpo é o de `PATCH /api/pets/[id]` também (a rota diz o mesmo texto de `error`).
2. **AC2 (decide só pelo código, igualdade exata):** o mesmo texto da AC1 com status 503, 500, 502 e **sem status**, e com `error` do servidor vazio, ausente ou qualquer. `isMutationRefusedBeforeWrite` é **verdadeiro** só para `AUTHORIZATION_UNAVAILABLE` e `RATE_LIMIT_UNAVAILABLE` com `ok: false`, e **falso** para `rate_limit_unavailable`, `RATE_LIMIT_UNAVAILABLE_X`, `X_RATE_LIMIT_UNAVAILABLE`, `RATE_LIMIT`, `RATE_LIMITED`, `LOOKUP_FAILED`, `SAVE_FAILED`, `INTERNAL`, `DATABASE`, `FORBIDDEN`, `UNAUTHENTICATED`, para esses dois códigos com espaço nas pontas e para `ok: true` com qualquer um dos dois. O texto da autorização (`AUTHORIZATION_UNAVAILABLE`) **não muda** e continua com o mesmo `assert.strictEqual` do AC1 da `REL-FIX-046`, sem edição. **Guardrail de fonte** em `web/src/lib/client-mutation.ts`: o predicado na forma esperada (regex sobre o fonte) e a **contagem exata** de cada literal de código (no desenho recomendado: `'AUTHORIZATION_UNAVAILABLE'` 1 vez e `'RATE_LIMIT_UNAVAILABLE'` 2 vezes, no predicado e na escolha do texto); se o `@dev` escolher outro desenho, a contagem é a do desenho, fixada com `strictEqual` (nunca "pelo menos") e registrada no Dev Agent Record. Mata o ramo morto ou duplicado.
3. **AC3 (os outros ambíguos mantêm "Confirmação pendente"; controle que passa antes e depois):** pela cadeia real, para tutor e paciente, continuam com título `Confirmação pendente` e a mensagem de hoje (literais à mão): 500 `DATABASE`; 500 `INTERNAL`; 503 corpo HTML (`INVALID_RESPONSE`); 503 JSON sem `code` (`REQUEST_FAILED`); 502 JSON sem `code`; `fetcher` que lança `AbortError` (`TIMEOUT`) e `TypeError` (`NETWORK`); 503 com `code` `rate_limit_unavailable`, `RATE_LIMIT_UNAVAILABLE_X` e `RATE_LIMIT`; e, como controle do que **não** é ambíguo, 429 `RATE_LIMITED` continua com o texto padrão (`Erro ao salvar tutor`/`Erro ao salvar paciente`). `isMutationOutcomeAmbiguous` devolve o mesmo que hoje para **todas** as entradas, e **continua verdadeiro** para 503 `RATE_LIMIT_UNAVAILABLE` e para 503 `AUTHORIZATION_UNAVAILABLE` (o lançamento manual depende disso).
4. **AC4 (trava liberada só para os dois códigos, prova de comportamento sobre as funções reais):** tabela no teste novo que avalia, sobre `requestJsonMutation` + `isMutationOutcomeAmbiguous` + `isMutationRefusedBeforeWrite`, a expressão exata `isMutationOutcomeAmbiguous(r) && !isMutationRefusedBeforeWrite(r)` (a mesma dos componentes): **falso** para 503 `RATE_LIMIT_UNAVAILABLE` e 503 `AUTHORIZATION_UNAVAILABLE`; **verdadeiro** para 500 `DATABASE`, 500 `INTERNAL`, 503 sem `code`, 503 HTML, `TIMEOUT` e `NETWORK`; **falso** (sem trava) para 400 `VALIDATION`, 403 `FORBIDDEN` e 401 `UNAUTHENTICATED`, que já não eram ambíguos. Mais: os guardrails de fonte da `REL-FIX-046` AC4 e AC5 (forma exata da condição de trava em `TutorForm.tsx`, `PacienteForm.tsx` e `handleExcluirPet`) passam **sem edição**.
5. **AC5 (inativar paciente consistente):** o texto da cota chega ao modal de inativar por `getMutationErrorCopy(result, 'paciente')` (AC1) e a condição de `handleExcluirPet` é a mesma de hoje (guardrail da `REL-FIX-046` AC5, sem edição); para `STATE_CONFLICT` e para os demais ambíguos o comportamento de hoje fica.
6. **AC6 (intocados):** `git diff` **não** toca `web/src/app/lab/**` (os três componentes), `web/src/app/api/**` (rotas), `server-authorization.ts`, `server-api-response.ts`, `server-rate-limit.ts`, `ManualExamForm.tsx`, `lab/manual-entry-input.ts`, `supabase/`, `web/tests/e2e/`, `docs/plano-conclusao-2026-12.md` nem `.aiox-core/`. Passam **sem edição**: `lancamento-manual-mensagem-erro`, `server-error-text`, `frontend-safety`, `mensagens-de-erro-compartilhadas`, `guardrails/ui-e-textos`, `guardrails/rotas-e-autorizacao`, `api-handlers-pets-obito` e `api-handlers-lab`. O guardrail do óbito (`REL-FIX-046` AC6: condição de trava do óbito inalterada e sem `isMutationRefusedBeforeWrite` no corpo de `handleRegistrarObito`) passa sem edição.
7. **AC7 (testes existentes que mudam: lista fechada):** só estes quatro pontos, cada um editado para a nova verdade e **não apagado nem enfraquecido** (o caso da cota **move** de "pendente" para "texto da cota", com a mesma entrada):
   - `cadastro-autorizacao-indisponivel.test.ts`, AC2 (comportamento): `RATE_LIMIT_UNAVAILABLE` sai da lista de falsos e passa à de verdadeiros (`:110`);
   - `cadastro-autorizacao-indisponivel.test.ts`, AC2 (guardrail de fonte do literal único e da forma do predicado, `:125-133`): contagens e regex do AC2 desta story;
   - `cadastro-autorizacao-indisponivel.test.ts`, AC3 (`:137-139`): o caso `503 RATE_LIMIT_UNAVAILABLE` sai da lista "pendente" (vai para o AC1 desta story);
   - `obito-error-vazio.test.ts:171`: a linha `[503, 'RATE_LIMIT_UNAVAILABLE', PENDENTE]` passa a esperar o título e a mensagem da cota (a escolha do óbito com `error` vazio chama `getMutationErrorCopy`; a condição de trava do óbito não muda).
   O cabeçalho do arquivo é atualizado para citar a `REL-FIX-063`. O `@dev` registra a lista final; qualquer outro teste que caia é achado para o `@po`, não edição silenciosa.
8. **AC8 (mutantes mortos, registro no Dev Agent Record):** cada mutante da seção seguinte derruba pelo menos um teste; sobrevivente vira teste novo ou é declarado equivalente. Cada um desfeito antes do próximo, `git status --short` conferido.
9. **AC9 (falha antes, passa depois):** o `@dev` registra a saída de `npm test` com os testes novos **falhando** contra o código sem a mudança (AC1, AC2, AC4) e **passando** depois; os controles do AC3 passam antes e depois.
10. **AC10 (gate de saída):** da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes; "Piso de cobertura: OK." (`src/lib/**` 93/92/92).
11. **AC11 (sem PII):** só dados sintéticos; o texto novo não ecoa nome, e-mail, CPF nem identificador; nenhum log novo.
12. **AC12 (rotas não mudam, prova repetida pelo `@qa`):** o `@qa` repete a sonda das rotas em cópia fora da árvore (3 rotas, cota indisponível: 503, zero cliente service role, zero RPC de gravação) para o Dev Agent Record; nada disso entra no diff.
13. **AC13 (prova em navegador, do dono):** o texto novo, a ausência da faixa "O resultado deste envio não pôde ser confirmado" e o botão de volta a "Salvar tutor"/"Salvar paciente" **não** foram vistos no navegador pelo `@dev` nem pelo `@qa`. Fica com o dono, junto da A-09, como na `REL-FIX-046` (AC12). Pendência, não falha da story.

## Mutantes que `@dev` e `@qa` devem matar

| # | Mutação | Teste que deve cair |
|---|---|---|
| M1 | Tirar `RATE_LIMIT_UNAVAILABLE` do predicado (volta a "Confirmação pendente" e à trava) | AC1, AC2, AC4 |
| M2 | Ramo da cota **depois** do ambíguo (nunca é alcançado) | AC1 (cadeia real com 503) |
| M3 | A cota recebe o texto da autorização ("Nada foi salvo nesta tentativa: sua permissão…") | AC1 (igualdade exata) |
| M4 | A autorização recebe o texto da cota | AC2 (texto da `REL-FIX-046`, sem edição) |
| M5 | Decidir por `status === 503` em vez do código | AC3 (503 `REQUEST_FAILED`, 503 HTML, 503 `RATE_LIMIT_UNAVAILABLE_X` recebem o texto da cota) |
| M6 | Decidir por `status >= 500` | AC3 (500 `DATABASE`, 500 `INTERNAL`) e AC4 |
| M7 | `===` trocado por `includes`/`startsWith`/sem diferenciar maiúsculas | AC2 (`rate_limit_unavailable`, `RATE_LIMIT_UNAVAILABLE_X`, `RATE_LIMIT`, espaço nas pontas) |
| M8 | Predicado por padrão de nome (`code.endsWith('_UNAVAILABLE')`) | AC2 (`LOOKUP_FAILED` não, `X_RATE_LIMIT_UNAVAILABLE`) e AC3 |
| M9 | Incluir `RATE_LIMITED` (429) no predicado | AC2 (falso para `RATE_LIMITED`) e AC3 (texto padrão do 429) |
| M10 | Decidir pelo `error` do servidor ("limite") em vez do código | AC2 (`error` qualquer, `code` outro) |
| M11 | Dar o texto da cota a `TIMEOUT`, `NETWORK` ou `INVALID_RESPONSE` | AC3 |
| M12 | Mexer no texto: tirar "Tente novamente em instantes", trocar "limite de operações", acrescentar "Nada foi salvo", "não será duplicado" ou ponto final diferente | AC1 (`strictEqual` e `doesNotMatch`) |
| M13 | Mensagem diferente para tutor e para paciente (por exemplo, com "cadastro" ou "lista") | AC1 (idêntica) |
| M14 | Predicado sem `!result.ok` | AC2 (`ok: true` com os códigos) |
| M15 | `isMutationOutcomeAmbiguous` falso para `RATE_LIMIT_UNAVAILABLE` (em vez de crescer o predicado) | AC3 (continua verdadeiro) e `lancamento-manual-mensagem-erro` (linha 9, "LAB-FIX-013"), `server-error-text` (`AMBIGUO_COTA`) |
| M16 | Em `TutorForm`, em `PacienteForm` ou em `handleExcluirPet` (cada um sozinho): `\|\|` no lugar do `&&` da trava, ou tirar `&& !isMutationRefusedBeforeWrite(result)` | Guardrails de fonte da `REL-FIX-046` AC4 e AC5 (forma exata, sem edição) |
| M17 | Óbito (`TutorPetActions.tsx:117`) ganha `&& !isMutationRefusedBeforeWrite(result)` | `REL-FIX-046` AC6 e `obito-error-vazio` ("REL-FIX-035 AC4 (c)") |
| M18 | Deixar o ramo antigo da autorização duplicado além do novo | AC2 (contagem exata dos literais) |
| M19 | Trocar `RATE_LIMIT_UNAVAILABLE` por `AUTHORIZATION_UNAVAILABLE` no predicado (cota sai, autorização fica) | AC1, AC2 |
| M20 | Nas rotas, em cópia: chamar a RPC de gravação antes de `consumeClinicalRateLimit` | AC12 (sonda das rotas; o `@qa` repete); nenhum mutante de rota entra no diff |

## Tarefas (ordem TDD)

- [ ] **1. Decisões do `@po`** (D1 a D5), em especial o título da D1.
- [ ] **2. Testes primeiro (vermelhos).** Em `web/tests/unit/cadastro-autorizacao-indisponivel.test.ts`: acrescentar AC1, AC2 e AC4 desta story e editar os três pontos do AC7; em `obito-error-vazio.test.ts`, a linha `:171`. Rodar e registrar os vermelhos esperados (AC1, AC2, AC4, AC7) e os verdes (AC3, AC6).
- [ ] **3. Biblioteca.** `client-mutation.ts`: predicado com os dois códigos, ramo de texto da cota, comentário do predicado; nada mais.
- [ ] **4. Conferir sem editar** os testes do AC6 (lista de arquivos) e o guardrail do óbito.
- [ ] **5. Sonda das rotas (AC12; registro, não entra no diff).** Repetir, em cópia fora da árvore, a prova de "503 de cota não grava" nas três rotas.
- [ ] **6. Mutantes** M1 a M20 (AC8) e **falha antes, passa depois** (AC9), registrados.
- [ ] **7. Gate** (AC10): da raiz, `npm run lint`, `npm run typecheck`, `npm test`; conferir o piso de cobertura.
- [ ] **8. Story.** Checkboxes, File List real, Change Log; o `@qa` registra o AC13 como pendência do dono.

## Riscos

1. **Código lido do corpo.** Se uma camada fora do repositório devolver 5xx com esse `code` depois de uma gravação, a tela diria "tente novamente" e a pessoa poderia reenviar. Mitigação: o repositório não tem tal camada (`web/src/proxy.ts` não emite o código); o texto da cota **não afirma** que nada foi salvo; o pior efeito é um tutor ou paciente duplicado, visível na lista e sem desfazer pelo sistema (sem idempotência).
2. **O texto do dono é mais curto que o da autorização.** Não diz "nesta tentativa" nem que os dados continuam na tela, embora a trava seja liberada (a pessoa não perde o que digitou). É o texto decidido; vira a D2 só para o `@po` confirmar que é isso mesmo.
3. **Óbito com `error` vazio.** O ramo novo daria "Tente novamente em instantes" num caso em que o óbito ainda trava (condição do óbito não muda). O servidor real nunca manda `error` vazio para este código (executado: manda o texto da rota); o caso é sintético (`REL-FIX-033`/`035`). Mesma decisão aceita na `REL-FIX-046` (Risco 4). Efeito colateral real, **fora do escopo**: com o texto do servidor, o óbito ainda trava num 503 de cota, embora a rota recuse antes de gravar; o óbito é fluxo clínico irreversível e não está na linha B-101 (D3).
4. **Liberar a trava só para dois códigos.** A trava dos demais 5xx fica como hoje (AC3, AC4, M5, M6, M8, M16). É o ponto que mais exige cuidado em revisão.
5. **Um predicado, dois efeitos** (texto e trava). Se um dia crescer de novo, os dois acompanham, o que é desejado.
6. **Acoplamento de teste ao texto.** Qualquer mudança de redação exige editar o literal escrito à mão (intencional, lição da `TEST-005`).

## Fora de escopo

- Idempotência de `create_tutor`/`create_pet` (migration, chave no payload): outra story, com `@data-engineer`.
- Trava e texto do **óbito** (`TutorPetActions.tsx:104-135`), do lançamento manual, do `ClinicSwitcher` e de qualquer outra tela.
- `PATCH /api/tutores/[id]` (sem chamador na interface) e as demais rotas que respondem `RATE_LIMIT_UNAVAILABLE` (`laudos`, `lab/exames-manuais`, `lab/active-clinic`, `lab/export`).
- Mudar `isMutationOutcomeAmbiguous`, as rotas, `server-rate-limit.ts`, `Retry-After`, reenvio automático ou contagem regressiva.
- Os textos dos outros ramos de `getMutationErrorCopy` ("Sessão expirada", "Acesso não autorizado", "Revise os dados informados", padrão, "Confirmação pendente") e o texto da autorização.
- Banco, migration, E2E, plano e gates (o orquestrador).

## Não conferido

- **Navegador:** texto na tela, faixa e botão (AC13). Nenhuma execução de componente React.
- **Hospedagem** (Vercel) reexecutar sozinha um POST que já gravou: fora do repositório.
- **Produção:** nada foi feito nem lido; o estado do que está publicado não foi conferido por esta story. Forçar a falha da cota em produção exigiria derrubar a RPC de cota.
- **Cobertura atual** de `client-mutation.ts`: não medida.
- **`npm test` da suíte inteira, `lint` e `typecheck`:** não rodados (story só de documento). Nos testes vizinhos rodados em cópia com o protótipo: números na tabela acima.
- **Protótipo:** rodado só na biblioteca, na cópia; os três componentes não foram alterados (nem precisam: ver "No código", item 5) e o comportamento do botão e da faixa vem da leitura mais a tabela do AC4.
- A coluna "Executor" do plano e a ordem exata dos jobs do CI.

## Invariantes respeitados

1. Migrations append-only: nenhuma migration tocada. 2. Tenancy: nenhuma regra de autorização muda; a recusa continua sendo do servidor (`authorizeClinicalRoute`, depois a cota), e o cliente só escolhe texto e trava. 3. Service role: nenhuma mudança; as rotas só a criam depois de autorizar e depois da cota (provado por execução acima). 4. Cron: não tocado. 5. Calculadoras: não tocadas. 6. Nada em produção. 7. Sem PII: testes sintéticos, texto sem dado do tutor ou do paciente, nenhum log novo.

## Divergências entre a linha B-101 e o código

1. **As linhas citadas mudaram um pouco:** `pets/route.ts:48-53` é hoje `:48-52` (a linha da `RATE_LIMIT_UNAVAILABLE` é a `:50`); `tutores/route.ts:74-79` é `:74-78` (`:76`); `PATCH /api/pets/[id]` está em `:57-61` (`:59`). Confere: as três respondem 503 antes de gravar (executado).
2. **A linha diz "Estender `isMutationRefusedBeforeWrite`", mas não diz que a trava é automática.** Os três pontos de trava já usam o predicado; estender o predicado já solta a trava, sem tocar nos componentes. Por isso a estimativa de 0,15 d cabe.
3. **A linha diz "trava liberada só para os dois códigos":** vale; a prova é a tabela do AC4 e os guardrails de forma exata já existentes.
4. **A linha não cita 4 testes que mudam** (três da própria `REL-FIX-046` e uma linha de `obito-error-vazio`): AC7. O AC6 da `REL-FIX-046` ("`obito-error-vazio` passa sem edição") perde uma linha.
5. **O texto sugerido na linha** ("o sistema não conseguiu verificar o limite de operações agora") foi substituído pelo texto exato confirmado pelo dono, com a segunda frase "Tente novamente em instantes.".
6. **"Depende da B-55":** a `REL-FIX-046` está Done e mesclada; a dependência está satisfeita.

## Decisões abertas para o `@po`

- **D1: título da cota.** `Limite de operações temporariamente indisponível` (recomendado, no padrão do título da autorização), a alternativa curta `Limite de operações indisponível`, ou outro? A mensagem é a do dono e não muda.
- **D2: mensagem sem "nesta tentativa" e sem "os dados continuam".** O `@sm` recomenda manter o texto do dono como está (decisão registrada). Confirmar que o `@po` não quer reabrir com o dono para acrescentar essas duas frases (a tela do cadastro fica mais curta que a da autorização).
- **D3: `obito-error-vazio.test.ts:171`.** Editar a linha para esperar o texto da cota (recomendado; o óbito com texto real do servidor não passa por aqui) ou excluir o óbito do ramo novo? E abrir ou não um item novo para o óbito travar num 503 de cota (hoje trava, embora a rota recuse antes de gravar; fora desta linha)? O `@sm` recomenda editar a linha e deixar o óbito para o `@po` priorizar.
- **D4: um predicado para os dois códigos** (Opção A, recomendada) ou predicado separado (Opção C, não recomendada, 0,3 d e três componentes)?
- **D5: estimativa.** Manter os 0,15 d da linha (recomendado: biblioteca e testes, sem componentes). Se a D3 pedir o óbito, vira outra story.

## Estimativa

0,15 d (testes 0,07, biblioteca 0,02, mutantes e sonda 0,03, gate 0,03). Opção C: 0,3 d.

## Texto proposto para o plano (`docs/plano-conclusao-2026-12.md`)

O plano não é tocado nesta story pelo `@sm`. Linha B-101 inteira, para o orquestrador (6 colunas, 7 barras):

| B-101 | Cadastro de tutor e de paciente e inativar paciente, `RATE_LIMIT_UNAVAILABLE` (503) também cai em "Confirmação pendente" e trava o formulário, embora as três rotas respondam antes de gravar (`pets/route.ts:48-52`, `tutores/route.ts:74-78` e `PATCH /api/pets/[id]` em `:57-61`; executado na `REL-FIX-046` e refeito na `REL-FIX-063`: 503, zero cliente service role, zero gravação). Estender `isMutationRefusedBeforeWrite` ao código da cota (os três pontos de trava já usam o predicado e não mudam) e dar texto próprio, decidido pelo dono em 2026-12-08: "O sistema não conseguiu verificar o limite de operações agora. Tente novamente em instantes.", sem o fecho "não será duplicado" (as rotas não têm idempotência: dois POST, dois registros; executado). Story `REL-FIX-063` (Draft). Origem: `REL-FIX-046` (D2) | `@sm` `@po` `@dev` `@qa` | B-55 | 0,15 d | Teste com `status: 503` real pela cadeia `requestJsonMutation` para tutor e paciente com o texto exato; os outros ambíguos mantêm "Confirmação pendente"; trava liberada só para os dois códigos (tabela sobre as funções reais e guardrails de forma exata da `REL-FIX-046` sem edição); quatro testes existentes editados (lista fechada); óbito e lançamento manual intocados; `lint`, `typecheck` e `test` verdes |

## File List (prevista)

| Arquivo | Mudança |
|---|---|
| `web/src/lib/client-mutation.ts` | `isMutationRefusedBeforeWrite` com os dois códigos; ramo de texto da cota dentro do ramo do predicado; comentário do predicado |
| `web/tests/unit/cadastro-autorizacao-indisponivel.test.ts` | AC1, AC2 e AC4 desta story; três pontos existentes editados (AC7); cabeçalho |
| `web/tests/unit/obito-error-vazio.test.ts` | só a linha `:171` (AC7) |
| `docs/stories/REL-FIX-063.cota-indisponivel-no-cadastro-de-tutor-e-paciente.md` | checkboxes, File List real, Dev Agent Record, Change Log |

Não tocam o diff: os três componentes, as rotas, `server-*.ts`, `ManualExamForm.tsx`, `manual-entry-input.ts`, `supabase/`, E2E, `docs/plano-conclusao-2026-12.md` (o orquestrador), `.aiox-core/`.

## Validação do `@sm` (`story-draft-checklist`)

| Seção | Resultado | Nota |
|---|---|---|
| 1. Objetivo e contexto | OK | Problema em linguagem simples e no código com arquivo:linha; decisão do dono registrada; dependência B-55 Done; 6 divergências com a linha |
| 2. Orientação técnica | OK | Três opções com custo; predicado, ramo de texto, texto exato; limites declarados; o fato de os componentes não mudarem está provado por leitura e protótipo |
| 3. Referências | OK | Linhas do código, da `REL-FIX-046` e dos testes vizinhos |
| 4. Autocontida | OK | Prova de 503 antes de gravar nas três rotas, falta de idempotência, outros chamadores, protótipo com os quatro testes que mudam, não conferido |
| 5. Testes | OK | AC1 a AC13 testáveis; 20 mutantes; ordem TDD; tabela de comportamento e guardrail de fonte para o que não roda em DOM; AC13 do dono |
| 6. CodeRabbit | N/A | Sem seção de CodeRabbit nas stories deste projeto |

Resultado: **GO para o `@po`**, com D1 a D5 abertas. Olhar primeiro a D1 (título) e a D3 (a linha do óbito e o óbito que ainda trava).

## Change Log

| Data | Autor | Mudança |
|---|---|---|
| 2026-12-09 | `@sm` (River) | Rascunho (Draft) a partir da linha B-101 do plano e da decisão do dono de 2026-12-08 (texto exato da cota). Execução: 503 antes de gravar nas três rotas (e no óbito), falta de idempotência, cadeia real de hoje, protótipo do desenho em cópia fora da árvore (4 testes existentes mudam; os componentes não). Aguarda `@po`. |
