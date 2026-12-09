# REL-FIX-063: Cadastro de tutor e de paciente e inativar paciente: quando a verificação do limite de operações está indisponível, a tela diz isso e deixa tentar de novo

**Status:** Done (2026-12-09; mesclada pelo PR #128, merge `4de1224`; gate do `@qa` PASS; CI do PR: run `48291791210` (`pull_request`, cabeça `f93378b`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2217 testes, `src/lib/**` 95.06%, 94.40% e 94.87% contra o piso 93/92/92 e `src/app/api/**` 93.95%, 91.94% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 221 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** correção de texto e de trava do formulário (SDC) · **Data:** 2026-12-09
**Origem:** item **B-101** de `docs/plano-conclusao-2026-12.md:154` (aberto pela decisão D2 da `REL-FIX-046`, B-55).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** **0,15 d** (a da linha, mantida pelo `@po` na D5; os três componentes não precisam mudar).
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
- **Título (fixado pelo `@po`, D1):** `Verificação do limite indisponível`. A proposta do `@sm` (`Limite de operações temporariamente indisponível`) fica rejeitada: ver D1.

### Efeito no piso de cobertura

`web/src/lib/client-mutation.ts` está em `src/lib/**` (piso 93/92/92 em `web/tests/coverage-floor.json`). A mudança acrescenta 1 comparação de código e 1 ramo de texto, todos executados pelos testes novos (AC1 e AC2). **Não medi a cobertura atual**; o `@dev` registra a saída de "Piso de cobertura".

### Limites do desenho

- Decide pelo **código**, que vem do corpo da resposta (`client-mutation.ts:65`). Camada fora do repositório que forjasse esse código num 5xx depois de gravar não foi conferida (Risco 1).
- Não há teste de DOM nos testes unitários: a prova da trava é por **guardrail de fonte** (já existente, `REL-FIX-046` AC4/AC5/AC6) mais uma **tabela de comportamento** sobre as funções reais (AC4). O que a pessoa vê na tela fica com o dono (AC13).

## Critérios de Aceitação

1. **AC1 (texto da cota pela cadeia real, tutor e paciente):** no arquivo de teste `web/tests/unit/cadastro-autorizacao-indisponivel.test.ts` (ampliado; ver AC7), `requestJsonMutation` com `fetcher` falso devolvendo **503** e o corpo `{ ok: false, error: 'Não foi possível validar o limite da operação.', code: 'RATE_LIMIT_UNAVAILABLE' }` (corpo exato das rotas) → `getMutationErrorCopy(result, 'tutor')` **e** `(result, 'paciente')` devolvem, por `assert.strictEqual` com literais escritos à mão (não importados), mensagem `O sistema não conseguiu verificar o limite de operações agora. Tente novamente em instantes.` e título `Verificação do limite indisponível` (D1). Mensagem e título **não** contêm `duplicad`, `Confira a lista`, `cadastro` nem `Nada foi salvo`, e são **idênticos** para tutor e paciente. **(`@po`)** O teste também prende que o título e a mensagem da cota são diferentes dos da autorização e de `Confirmação pendente`. O corpo é o de `PATCH /api/pets/[id]` também (a rota diz o mesmo texto de `error`).
2. **AC2 (decide só pelo código, igualdade exata):** o mesmo texto da AC1 com status 503, 500, 502 e **sem status**, e com `error` do servidor vazio, ausente ou qualquer. `isMutationRefusedBeforeWrite` é **verdadeiro** só para `AUTHORIZATION_UNAVAILABLE` e `RATE_LIMIT_UNAVAILABLE` com `ok: false`, e **falso** para `rate_limit_unavailable`, `RATE_LIMIT_UNAVAILABLE_X`, `X_RATE_LIMIT_UNAVAILABLE`, `RATE_LIMIT`, `RATE_LIMITED`, `LOOKUP_FAILED`, `SAVE_FAILED`, `INTERNAL`, `DATABASE`, `FORBIDDEN`, `UNAUTHENTICATED`, para esses dois códigos com espaço nas pontas e para `ok: true` com qualquer um dos dois. O texto da autorização (`AUTHORIZATION_UNAVAILABLE`) **não muda** e continua com o mesmo `assert.strictEqual` do AC1 da `REL-FIX-046`, sem edição. **Guardrail de fonte** em `web/src/lib/client-mutation.ts`: o predicado na forma esperada (regex sobre o fonte) e a **contagem exata** de cada literal de código (no desenho recomendado: `'AUTHORIZATION_UNAVAILABLE'` 1 vez e `'RATE_LIMIT_UNAVAILABLE'` 2 vezes, no predicado e na escolha do texto); se o `@dev` escolher outro desenho, a contagem é a do desenho, fixada com `strictEqual` (nunca "pelo menos") e registrada no Dev Agent Record. Mata o ramo morto ou duplicado. **(`@po`)** A contagem é do literal entre aspas simples (como o guardrail da `REL-FIX-046` faz hoje); o comentário do predicado cita os códigos entre crases, que não contam. Medido no protótipo do `@po`: `'RATE_LIMIT_UNAVAILABLE'` 2 e `'AUTHORIZATION_UNAVAILABLE'` 1. A regex do predicado aceita a quebra de linha que o `@dev` escolher, mas exige os dois `===` e o `!result.ok`.
3. **AC3 (os outros ambíguos mantêm "Confirmação pendente"; controle que passa antes e depois):** pela cadeia real, para tutor e paciente, continuam com título `Confirmação pendente` e a mensagem de hoje (literais à mão): 500 `DATABASE`; 500 `INTERNAL`; 503 corpo HTML (`INVALID_RESPONSE`); 503 JSON sem `code` (`REQUEST_FAILED`); 502 JSON sem `code`; `fetcher` que lança `AbortError` (`TIMEOUT`) e `TypeError` (`NETWORK`); 503 com `code` `rate_limit_unavailable`, `RATE_LIMIT_UNAVAILABLE_X` e `RATE_LIMIT`; e, como controle do que **não** é ambíguo, 429 `RATE_LIMITED` continua com o texto padrão (`Erro ao salvar tutor`/`Erro ao salvar paciente`). `isMutationOutcomeAmbiguous` devolve o mesmo que hoje para **todas** as entradas, e **continua verdadeiro** para 503 `RATE_LIMIT_UNAVAILABLE` e para 503 `AUTHORIZATION_UNAVAILABLE` (o lançamento manual depende disso).
4. **AC4 (trava liberada só para os dois códigos, prova de comportamento sobre as funções reais):** tabela no teste novo que avalia, sobre `requestJsonMutation` + `isMutationOutcomeAmbiguous` + `isMutationRefusedBeforeWrite`, a expressão exata `isMutationOutcomeAmbiguous(r) && !isMutationRefusedBeforeWrite(r)` (a mesma dos componentes): **falso** para 503 `RATE_LIMIT_UNAVAILABLE` e 503 `AUTHORIZATION_UNAVAILABLE`; **verdadeiro** para 500 `DATABASE`, 500 `INTERNAL`, 503 sem `code`, 503 HTML, `TIMEOUT` e `NETWORK`; **falso** (sem trava) para 400 `VALIDATION`, 403 `FORBIDDEN` e 401 `UNAUTHENTICATED`, que já não eram ambíguos. Mais: os guardrails de fonte da `REL-FIX-046` AC4 e AC5 (forma exata da condição de trava em `TutorForm.tsx`, `PacienteForm.tsx` e `handleExcluirPet`) passam **sem edição**.
5. **AC5 (inativar paciente consistente):** o texto da cota chega ao modal de inativar por `getMutationErrorCopy(result, 'paciente')` (AC1) e a condição de `handleExcluirPet` é a mesma de hoje (guardrail da `REL-FIX-046` AC5, sem edição); para `STATE_CONFLICT` e para os demais ambíguos o comportamento de hoje fica.
6. **AC6 (intocados):** `git diff` **não** toca `web/src/app/lab/**` (os três componentes), `web/src/app/api/**` (rotas), `server-authorization.ts`, `server-api-response.ts`, `server-rate-limit.ts`, `ManualExamForm.tsx`, `lab/manual-entry-input.ts`, `supabase/`, `web/tests/e2e/`, `docs/plano-conclusao-2026-12.md` nem `.aiox-core/`. Passam **sem edição**: `lancamento-manual-mensagem-erro`, `server-error-text`, `frontend-safety`, `mensagens-de-erro-compartilhadas`, `guardrails/ui-e-textos`, `guardrails/rotas-e-autorizacao`, `api-handlers-pets-obito` e `api-handlers-lab`. O guardrail do óbito (`REL-FIX-046` AC6: condição de trava do óbito inalterada e sem `isMutationRefusedBeforeWrite` no corpo de `handleRegistrarObito`) passa sem edição.
7. **AC7 (testes existentes que mudam: lista fechada):** só estes quatro pontos, cada um editado para a nova verdade e **não apagado nem enfraquecido** (o caso da cota **move** de "pendente" para "texto da cota", com a mesma entrada):
   - `cadastro-autorizacao-indisponivel.test.ts`, AC2 (comportamento): `RATE_LIMIT_UNAVAILABLE` sai da lista de falsos e passa à de verdadeiros (`:110`);
   - `cadastro-autorizacao-indisponivel.test.ts`, AC2 (guardrail de fonte do literal único e da forma do predicado, `:125-133`): contagens e regex do AC2 desta story;
   - `cadastro-autorizacao-indisponivel.test.ts`, AC3 (`:137-139`): o caso `503 RATE_LIMIT_UNAVAILABLE` sai da lista "pendente" (vai para o AC1 desta story);
   - `obito-error-vazio.test.ts:171`: a linha `[503, 'RATE_LIMIT_UNAVAILABLE', PENDENTE]` passa a esperar o título e a mensagem da cota (a escolha do óbito com `error` vazio chama `getMutationErrorCopy`; a condição de trava do óbito não muda). **(`@po`, D3)** O esperado é uma constante nova no próprio arquivo, com os literais escritos à mão, junto das vizinhas (`GERAL`, `PENDENTE` e as demais), com comentário que cite a `REL-FIX-063`; a linha não é apagada nem trocada por outro código.
   O cabeçalho do arquivo é atualizado para citar a `REL-FIX-063`. O `@dev` registra a lista final; qualquer outro teste que caia é achado para o `@po`, não edição silenciosa. **(`@po`, medido)** Com o protótipo do `@po`, `npm test` **completo** dá 2207 pass e **4 fail**, exatamente estes quatro (base: 2211/2211).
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
| M13 | Mensagem ou título diferente para tutor e para paciente (por exemplo, com "cadastro" ou "lista") | AC1 (idênticos) |
| M14 | Predicado sem `!result.ok` | AC2 (`ok: true` com os códigos) |
| M15 | `isMutationOutcomeAmbiguous` falso para `RATE_LIMIT_UNAVAILABLE` (em vez de crescer o predicado) | AC3 (continua verdadeiro) e `lancamento-manual-mensagem-erro` (linha 9, "LAB-FIX-013"), `server-error-text` (`AMBIGUO_COTA`) |
| M16 | Em `TutorForm`, em `PacienteForm` ou em `handleExcluirPet` (cada um sozinho): `\|\|` no lugar do `&&` da trava, ou tirar `&& !isMutationRefusedBeforeWrite(result)` | Guardrails de fonte da `REL-FIX-046` AC4 e AC5 (forma exata, sem edição) |
| M17 | Óbito (`TutorPetActions.tsx:117`) ganha `&& !isMutationRefusedBeforeWrite(result)` | `REL-FIX-046` AC6 e `obito-error-vazio` ("REL-FIX-035 AC4 (c)") |
| M18 | Deixar o ramo antigo da autorização duplicado além do novo | AC2 (contagem exata dos literais) |
| M19 | Trocar `RATE_LIMIT_UNAVAILABLE` por `AUTHORIZATION_UNAVAILABLE` no predicado (cota sai, autorização fica) | AC1, AC2 |
| M20 | Nas rotas, em cópia: chamar a RPC de gravação antes de `consumeClinicalRateLimit` | AC12 (sonda das rotas; o `@qa` repete); nenhum mutante de rota entra no diff |
| M21 (`@po`) | Título da cota trocado (o da autorização, `Confirmação pendente`, a proposta antiga `Limite de operações temporariamente indisponível`, caixa diferente) | AC1 (`strictEqual` do título) |

## Tarefas (ordem TDD)

- [x] **1. Decisões do `@po`** (D1 a D5), em especial o título da D1. Feito na validação (2026-12-09); ver "Decisões do `@po`".
- [x] **2. Testes primeiro (vermelhos).** Em `web/tests/unit/cadastro-autorizacao-indisponivel.test.ts`: acrescentar AC1, AC2 e AC4 desta story e editar os três pontos do AC7; em `obito-error-vazio.test.ts`, a linha `:171` com a constante nova (D3). Rodar e registrar os vermelhos esperados (AC1, AC2, AC4, AC7) e os verdes (AC3, AC6).
- [x] **3. Biblioteca.** `client-mutation.ts`: predicado com os dois códigos, ramo de texto da cota, comentário do predicado; nada mais.
- [x] **4. Conferir sem editar** os testes do AC6 (lista de arquivos) e o guardrail do óbito.
- [x] **5. Sonda das rotas (AC12; registro, não entra no diff).** Repetir, em cópia fora da árvore, a prova de "503 de cota não grava" nas três rotas.
- [x] **6. Mutantes** M1 a M20 (AC8) e **falha antes, passa depois** (AC9), registrados.
- [x] **7. Gate** (AC10): da raiz, `npm run lint`, `npm run typecheck`, `npm test`; conferir o piso de cobertura.
- [x] **8. Story.** Checkboxes, File List real, Change Log; o `@qa` registra o AC13 como pendência do dono.

## Riscos

1. **Código lido do corpo.** Se uma camada fora do repositório devolver 5xx com esse `code` depois de uma gravação, a tela diria "tente novamente" e a pessoa poderia reenviar. Mitigação: o repositório não tem tal camada (`web/src/proxy.ts` não emite o código); o texto da cota **não afirma** que nada foi salvo; o pior efeito é um tutor ou paciente duplicado, visível na lista e sem desfazer pelo sistema (sem idempotência).
2. **O texto do dono é mais curto que o da autorização.** Não diz "nesta tentativa" nem que os dados continuam na tela, embora a trava seja liberada (a pessoa não perde o que digitou). É o texto decidido; vira a D2 só para o `@po` confirmar que é isso mesmo.
3. **Óbito com `error` vazio.** O ramo novo daria "Tente novamente em instantes" num caso em que o óbito ainda trava (condição do óbito não muda). O servidor real nunca manda `error` vazio para este código (executado: manda o texto da rota); o caso é sintético (`REL-FIX-033`/`035`). Mesma decisão aceita na `REL-FIX-046` (Risco 4). Efeito colateral real, **fora do escopo**: com o texto do servidor, o óbito ainda trava num 503 de cota, embora a rota recuse antes de gravar; o óbito é fluxo clínico irreversível e não está na linha B-101 (D3: vira a linha nova **B-116**, proposta abaixo).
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

## Não conferido (registro do `@sm`; o `@po` rodou `npm test` completo, `tsc` e `eslint` do arquivo com o protótipo: ver "Validação do `@po`")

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

## Decisões abertas para o `@po` (propostas do `@sm`; histórico, decididas em "Decisões do `@po`")

- **D1: título da cota.** `Limite de operações temporariamente indisponível` (recomendado, no padrão do título da autorização), a alternativa curta `Limite de operações indisponível`, ou outro? A mensagem é a do dono e não muda.
- **D2: mensagem sem "nesta tentativa" e sem "os dados continuam".** O `@sm` recomenda manter o texto do dono como está (decisão registrada). Confirmar que o `@po` não quer reabrir com o dono para acrescentar essas duas frases (a tela do cadastro fica mais curta que a da autorização).
- **D3: `obito-error-vazio.test.ts:171`.** Editar a linha para esperar o texto da cota (recomendado; o óbito com texto real do servidor não passa por aqui) ou excluir o óbito do ramo novo? E abrir ou não um item novo para o óbito travar num 503 de cota (hoje trava, embora a rota recuse antes de gravar; fora desta linha)? O `@sm` recomenda editar a linha e deixar o óbito para o `@po` priorizar.
- **D4: um predicado para os dois códigos** (Opção A, recomendada) ou predicado separado (Opção C, não recomendada, 0,3 d e três componentes)?
- **D5: estimativa.** Manter os 0,15 d da linha (recomendado: biblioteca e testes, sem componentes). Se a D3 pedir o óbito, vira outra story.

## Estimativa

0,15 d (testes 0,07, biblioteca 0,02, mutantes e sonda 0,03, gate 0,03). Opção C: 0,3 d.

## Texto proposto para o plano (do `@sm`; substituído pelo do `@po`, abaixo)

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

## Validação do `@po` (2026-12-09, Pax)

**Decisão: GO, 9/10. Status: Draft → Ready.** Régua: a linha B-101 do plano e a decisão escrita do dono de 2026-12-08 (texto exato da mensagem, sem o fecho "não será duplicado"; título não decidido pelo dono). As "Decisões do `@po`" abaixo prevalecem.

**Checklist de 10 pontos**

| # | Ponto | Resultado | Observação |
|---|---|---|---|
| 1 | Título claro | OK | Diz as três telas, o caso (verificação do limite indisponível) e o efeito (a tela diz e deixa tentar de novo). Longo, mas sem ambiguidade. |
| 2 | Descrição completa | OK | Linguagem simples e código com arquivo:linha; reconferidos em `603e4cd`: `client-mutation.ts:101-108` (ambíguo), `:117-119` (predicado), `:121-139` (texto); rotas `pets/route.ts:48-52`, `tutores/route.ts:74-78`, `pets/[id]/route.ts:57-61`, mesmo corpo nas três; trava em `TutorForm.tsx:84`, `PacienteForm.tsx:119`, `TutorPetActions.tsx:172`; óbito em `:117` sem o predicado; `getMutationErrorCopy` chamado só em `TutorPetActions.tsx:132` e `:182`, `TutorForm.tsx:88` e `PacienteForm.tsx:123`; nenhum chamador de `PATCH /api/tutores/[id]` em `web/src`. |
| 3 | ACs testáveis | OK depois de ajuste | AC1 com o título fixado (D1) e título idêntico para tutor e paciente; AC2 com a regra da contagem (aspas simples, comentário entre crases não conta); AC7 com a constante nova do óbito (D3) e a medição da suíte inteira. |
| 4 | Escopo dentro e fora | OK | Só `client-mutation.ts` e dois arquivos de teste; componentes, rotas, óbito e lançamento manual fora. O óbito que trava vira B-116 (D3). |
| 5 | Dependências | OK | B-55 (`REL-FIX-046`) Done e no `main` (`e450a74`). |
| 6 | Estimativa | OK | 0,15 d mantida (D5). Palpite, não medido; o protótipo e a suíte inteira cabem folgados. |
| 7 | Valor | OK | Tira a dúvida falsa e a trava com perda do que foi digitado numa falha de segundos, em três telas reais. |
| 8 | Riscos | OK | Código lido do corpo, texto curto do dono, resíduo do óbito, trava liberada só para dois códigos: todos declarados e com mutante. |
| 9 | Critério de pronto | OK | Vermelho antes e verde depois (AC9), 21 mutantes, lista fechada de testes que mudam (AC7), gate da raiz e piso (AC10), sonda repetida pelo `@qa` (AC12), navegador com o dono (AC13). |
| 10 | Alinhamento e veracidade | Parcial | Tudo o que é decisivo confere por execução (abaixo). Faltas do rascunho: o título ficou aberto (o AC1 dependia dele) e a contagem de literais do AC2 não dizia o que conta; o controle de `POST /api/tutores` foi feito com corpo inválido (400). Corrigido no AC1, no AC2 e na sonda do `@po` (201 com corpo válido). |

**Executor e gate:** `@dev` executa, `@qa` faz o gate e repete a sonda (AC12); story de biblioteca de cliente e testes, sem `@architect` nem `@data-engineer`. CodeRabbit: o CLI roda só no WSL do dono; não exigido (mesma prática das stories anteriores do plano).

**Conferido por execução** (cópia `git archive HEAD` de `603e4cd` fora da árvore, `web/node_modules` por ligação simbólica; Node 22.23.5; dados sintéticos; scripts e saídas em `/tmp/claude-0/s/933048846366/scratchpad/po-b101/`, não versionados; a cópia foi apagada no fim)

1. **As três rotas recusam antes de gravar.** Sonda própria com os handlers reais e o harness de `iter003-tutores-pets-routes.test.ts` (RPC `consume_clinical_rate_limit` com erro `08006`): `POST /api/tutores`, `POST /api/pets` e `PATCH /api/pets/[id]` (`status_paciente: 'inativo'`) dão **503** com `{"ok":false,"error":"Não foi possível validar o limite da operação.","code":"RATE_LIMIT_UNAVAILABLE"}`, **0** cliente service role criado, **0** RPC de gravação, só a RPC de cota. Controles com a cota liberada e corpo válido: **201** (`create_tutor`), **201** (`create_pet`) e **200** (`update_pet`), 1 cliente service role e 1 RPC de gravação cada. O óbito (fora de escopo) já tem a mesma prova na suíte: `api-handlers-pets-obito.test.ts:253-267` (503, `assertNothingWritten`), verde na base.
2. **A cadeia de hoje cai em "Confirmação pendente".** Com o corpo exato de cada rota num `fetcher` falso de 503: `requestJsonMutation` dá `code=RATE_LIMIT_UNAVAILABLE status=503`, ambíguo **sim**, predicado **não**, condição de trava dos componentes **verdadeira**; `getMutationErrorCopy` dá `Confirmação pendente` com "Confira a lista de tutores" (tutor) e "Confira a lista de pacientes" (paciente).
3. **Base:** `npm test` completo exit 0, **2211/2211**, "Piso de cobertura: OK." (`client-mutation.ts` 96,36% linhas, 95,83% ramos, 100% funções).
4. **Protótipo do desenho (Opção A, com o título da D1), só em `client-mutation.ts`:** a cadeia passa a dar predicado **sim**, trava **falsa** e o título e a mensagem da cota, iguais para tutor e paciente, nas três rotas. `npm test` **completo**: 2211 testes, **2207 pass e 4 fail**, piso OK (`client-mutation.ts` 96,51%, 95,74%, 100%). Os quatro que caem são exatamente os do AC7: `REL-FIX-046 AC2` (comportamento), `REL-FIX-046 AC2` (guardrail do literal e da forma do predicado), `REL-FIX-046 AC3` (controle "pendente") e `REL-FIX-035 AC2` (linha `:171` do óbito). Nenhum outro. `tsc --noEmit` exit 0; `eslint src/lib/client-mutation.ts` exit 0. Contagem no fonte: `'RATE_LIMIT_UNAVAILABLE'` 2, `'AUTHORIZATION_UNAVAILABLE'` 1.
5. **Mutantes que a story diz que testes existentes matam** (sobre o protótipo; `cadastro-autorizacao-indisponivel`, `obito-error-vazio`, `lancamento-manual-mensagem-erro` e `server-error-text`; protótipo: 102 pass e os 4 fail esperados):
   - **M15** (`isMutationOutcomeAmbiguous` falso para a cota): 7 fail, 3 a mais que o protótipo: `REL-FIX-046 AC3` (`isMutationOutcomeAmbiguous` não muda), `LAB-FIX-013 AC4` (503 da cota no lançamento manual) e `REL-FIX-033 AC4` (ramo ambíguo do lançamento manual). **Morto**, como a story diz.
   - **M17** (óbito ganha `&& !isMutationRefusedBeforeWrite(result)`): 6 fail, 2 a mais: `REL-FIX-046 AC6` (óbito intocado) e `REL-FIX-035 AC4 (c)`. **Morto**, como a story diz.
   Os demais mutantes dependem dos testes novos e ficam com o `@dev` e o `@qa` (AC8).

`[AUTO-DECISION]` Título da cota → `Verificação do limite indisponível` (motivo: curto, neutro e fiel à mensagem do dono, que fala em verificar o limite; ver D1).
`[AUTO-DECISION]` Óbito que trava num 503 de cota → fora desta story, linha nova B-116 (motivo: não vem de graça pelo predicado; ver D3).
`[AUTO-DECISION]` Mensagem do dono intocada, sem reabrir com o dono (motivo: decisão escrita; a trava liberada já preserva o que foi digitado; ver D2).

## Decisões do `@po` (prevalecem sobre D1 a D5 do `@sm`)

- **D1. Título: `Verificação do limite indisponível`.** Curto e neutro, e diz a mesma coisa que a mensagem do dono ("não conseguiu verificar o limite"). A proposta `Limite de operações temporariamente indisponível` fica rejeitada: pode ser lida como "o limite acabou" ou "a operação está bloqueada", o que é outro caso (429 `RATE_LIMITED`, com texto próprio); "temporariamente" já está dito em "Tente novamente em instantes". O título não veio do dono; se o dono quiser outro, muda só o literal do AC1 e do AC7 (M21 protege).
- **D2. Mensagem do dono como está, caractere por caractere:** `O sistema não conseguiu verificar o limite de operações agora. Tente novamente em instantes.` Sem "nesta tentativa", sem "os dados continuam", sem "não será duplicado". Não se reabre com o dono: a decisão é escrita e a trava liberada já mantém os dados na tela.
- **D3. Óbito.** (a) `obito-error-vazio.test.ts:171` é editada para esperar o título e a mensagem da cota, numa constante nova escrita à mão (AC7). É caso sintético: o servidor real sempre manda texto para este código, e o óbito usa `result.error` primeiro. Mesmo resíduo aceito na `REL-FIX-046` (D4 do `@po`). (b) **O óbito que trava num 503 de cota não entra.** Não vem de graça pelo predicado: a condição do óbito (`TutorPetActions.tsx:117`) não usa `isMutationRefusedBeforeWrite`, e mudá-la exige editar o componente e dois guardrails existentes que hoje proíbem exatamente isso (`REL-FIX-046 AC6` e `REL-FIX-035 AC4 (c)`, medido no M17), num fluxo clínico irreversível em que o dono decidiu "sem textos próprios no óbito" (`REL-FIX-035`). Vira a linha nova **B-116** (texto abaixo), a priorizar pelo orquestrador com o dono.
- **D4. Um predicado para os dois códigos (Opção A).** A Opção C fica rejeitada (0,3 d, três componentes e três guardrails da `REL-FIX-046` sem ganho). A forma exata do `if` dentro do ramo do predicado fica com o `@dev`, presa pelo AC1, pelo AC2 e pela contagem de literais.
- **D5. Estimativa: 0,15 d**, mantida. Palpite, não medido: uma função de biblioteca e testes; o protótipo do `@po` mostrou que só os quatro testes listados mudam.

## Texto proposto para o plano (do `@po`; substitui o do `@sm`)

Linha B-101 inteira, para o orquestrador (6 colunas, 7 barras):

| B-101 | Cadastro de tutor e de paciente e inativar paciente, `RATE_LIMIT_UNAVAILABLE` (503) também cai em "Confirmação pendente" e trava o formulário, embora as três rotas respondam antes de gravar (`pets/route.ts:48-52`, `tutores/route.ts:74-78` e `PATCH /api/pets/[id]` em `pets/[id]/route.ts:57-61`; executado na `REL-FIX-046` e refeito na `REL-FIX-063` pelo `@sm` e pelo `@po`: 503, zero cliente service role, zero gravação). Estender `isMutationRefusedBeforeWrite` ao código da cota (os três pontos de trava já usam o predicado e não mudam) e dar texto próprio: mensagem decidida pelo dono em 2026-12-08, "O sistema não conseguiu verificar o limite de operações agora. Tente novamente em instantes.", sem o fecho "não será duplicado" (as rotas não têm idempotência: dois POST, dois registros; executado); título "Verificação do limite indisponível" (decisão do `@po`). Story `REL-FIX-063` (Ready, GO 9/10). O óbito que ainda trava num 503 de cota fica na B-116. Origem: `REL-FIX-046` (D2) | `@sm` `@po` `@dev` `@qa` | B-55 | 0,15 d | Teste com `status: 503` real pela cadeia `requestJsonMutation` para tutor e paciente com título e mensagem exatos; os outros ambíguos mantêm "Confirmação pendente"; trava liberada só para os dois códigos (tabela sobre as funções reais e guardrails de forma exata da `REL-FIX-046` sem edição); só os quatro testes existentes da lista fechada mudam; óbito e lançamento manual intocados; `lint`, `typecheck` e `test` verdes |

Linha nova B-116, proposta para o orquestrador (6 colunas, 7 barras; o plano não é tocado por esta story):

| B-116 | Registro de óbito, um 503 `RATE_LIMIT_UNAVAILABLE` trava o modal (`TutorPetActions.tsx:117`: trava quando o resultado é ambíguo ou `STATE_CONFLICT`, sem `isMutationRefusedBeforeWrite`) até recarregar a página, perdendo data, motivo e observações, embora `POST /api/pets/[id]/obito` recuse antes de gravar (cota em `obito/route.ts:50-61`, antes de `createServiceClient()` em `:117`; executado em `api-handlers-pets-obito.test.ts:253-267` e na sonda do `@sm` da `REL-FIX-063`). `AUTHORIZATION_UNAVAILABLE` tem a mesma ordem por leitura (`:44`), não executado. Decidir com o dono se o óbito, fluxo clínico irreversível, deixa de travar nesses dois códigos, mantendo o texto do servidor (`REL-FIX-035`: sem textos próprios no óbito); exige mudar o `REL-FIX-046 AC6` e o `REL-FIX-035 AC4 (c)`. Origem: `REL-FIX-063` (D3 do `@po`) | `@sm` `@po` `@dev` `@qa` | B-101 | 0,2 d (palpite) | Decisão do dono registrada; se aprovada, 503 de cota e de autorização no óbito sem trava, com o texto do servidor; os demais ambíguos do óbito e o `STATE_CONFLICT` continuam travando; guardrails do óbito atualizados por decisão, não apagados; `lint`, `typecheck` e `test` verdes |

## Dev Agent Record (`@dev`, Dex, 2026-12-09)

**Implementação:** `00289c4` (`fix(cadastro): …`), sobre `a6b4dbd`. Modo YOLO, TDD. Opção A (D4), título da D1, mensagem do dono caractere por caractere (D2). Evidências fora da árvore, não versionadas: `/tmp/claude-0/s/933048846366/scratchpad/dev-b101/` (saídas de `npm test` base, vermelho e verde, laço de mutantes, sonda das rotas, `lint`, `typecheck`, `check:migrations`). Toda mutação foi feita numa cópia `git archive` (de `git stash create`) fora da árvore, com `web/node_modules` por ligação simbólica; a cópia foi apagada no fim. Node 22.23.5.

### Desenho escolhido (forma do `if`, D4)

- `isMutationRefusedBeforeWrite`: `return !result.ok && (result.code === 'AUTHORIZATION_UNAVAILABLE' || result.code === 'RATE_LIMIT_UNAVAILABLE')`, igualdade exata, sem `status` nem `error`. Comentário do predicado atualizado para os dois códigos e a razão (as três rotas respondem antes de criar o cliente service role).
- `getMutationErrorCopy`: dentro do ramo do predicado, `if (result.code === 'RATE_LIMIT_UNAVAILABLE')` devolve o título e a mensagem da cota; senão, o texto da autorização, sem mudar uma letra. Ramo do ambíguo e demais intocados; `isMutationOutcomeAmbiguous` intocada.
- **Contagem de literais (AC2), fixada com `strictEqual`:** `'AUTHORIZATION_UNAVAILABLE'` **1** e `'RATE_LIMIT_UNAVAILABLE'` **2** (a do desenho recomendado). A mais, um guardrail novo prende cada texto de recusa antes de gravar (título e mensagem da cota e da autorização) a **1** ocorrência (mata o ramo duplicado pelo predicado, M18b, que não mexe nos literais de código).

### Testes novos (`cadastro-autorizacao-indisponivel.test.ts`)

`REL-FIX-063 AC1` (cadeia real com o corpo exato das três rotas, `POST /api/tutores`, `POST /api/pets`, `PATCH /api/pets/[id]`, e a entrada que saiu do AC3 da `REL-FIX-046`; título e mensagem por `strictEqual` com literais à mão; idênticos para tutor e paciente; sem `duplicad`, `Confira a lista`, `cadastro`, `Nada foi salvo`; diferentes da autorização e do pendente), `REL-FIX-063 AC2` (503, 500, 502 e sem status, `error` vazio, ausente, qualquer e o da rota; a lista de falsos do AC2 com o texto da rota da cota no `error`; espaço nas pontas dos dois códigos; `ok: true`; texto da autorização intacto), `REL-FIX-063 AC2` (guardrail dos textos), `REL-FIX-063 AC3` (controles "pendente" e 429 texto padrão), `REL-FIX-063 AC3` (`isMutationOutcomeAmbiguous`, tabela com o valor de antes) e `REL-FIX-063 AC4` (tabela da trava). O AC5 fica coberto pelo AC1 (`'paciente'`, corpo do `PATCH`) mais o guardrail da `REL-FIX-046` AC5 sem edição.

### AC7: lista final dos testes existentes que mudaram (só estes quatro)

1. `REL-FIX-046 AC2` (comportamento): `RATE_LIMIT_UNAVAILABLE` saiu da lista de falsos e passou a verdadeiro (com e sem status). O resto do teste não muda.
2. `REL-FIX-046 AC2` (guardrail de fonte): renomeado para `REL-FIX-046 AC2 (REL-FIX-063 AC2): literais de código contados em client-mutation.ts e predicado na forma exata`; contagens 1 e 2 e regex com os dois `===` e o `!result.ok`.
3. `REL-FIX-046 AC3` (controle "pendente"): o caso `503 RATE_LIMIT_UNAVAILABLE` saiu da lista e foi, com a mesma entrada, para o `REL-FIX-063 AC1`.
4. `obito-error-vazio.test.ts`, linha `[503, 'RATE_LIMIT_UNAVAILABLE', …]` (era a `:171`, agora a `:175`): espera a constante nova `COTA_INDISPONIVEL`, escrita à mão junto das vizinhas, com comentário que cita a `REL-FIX-063` (D3).

Cabeçalho de `cadastro-autorizacao-indisponivel.test.ts` atualizado para citar a `REL-FIX-063`. Nenhum outro teste caiu.

### AC9: falha antes, passa depois

| Momento | `npm test` (da raiz) | Falhas |
|---|---|---|
| Base (`a6b4dbd`, sem mudança) | 2211 testes, **2211 pass**, 0 fail, exit 0, "Piso de cobertura: OK." | nenhuma |
| Testes novos e editados contra o código de hoje | 2217 testes, **2210 pass, 7 fail**, exit 1 | `REL-FIX-046 AC2` (comportamento), `REL-FIX-046 AC2 (REL-FIX-063 AC2)` (guardrail), `REL-FIX-063 AC1`, `REL-FIX-063 AC2` (comportamento), `REL-FIX-063 AC2` (textos), `REL-FIX-063 AC4` e `REL-FIX-035 AC2` (óbito, linha da cota). Os controles `REL-FIX-063 AC3` (os dois), `REL-FIX-046 AC1`, `AC3`, `AC4`, `AC5` e `AC6` passam. |
| Depois da biblioteca (`00289c4`) | 2217 testes, **2217 pass**, 0 fail, exit 0, "Piso de cobertura: OK." | nenhuma |

### AC6: conferidos sem edição

Com a biblioteca nova: `cadastro-autorizacao-indisponivel`, `obito-error-vazio`, `lancamento-manual-mensagem-erro`, `server-error-text`, `frontend-safety`, `mensagens-de-erro-compartilhadas`, `guardrails/ui-e-textos`, `guardrails/rotas-e-autorizacao`, `api-handlers-pets-obito` e `api-handlers-lab`: 301 testes, 301 pass. O guardrail do óbito (`REL-FIX-046 AC6`) passa sem edição. `git diff a6b4dbd` não toca `web/src/app/**`, `server-*.ts`, `ManualExamForm.tsx`, `manual-entry-input.ts`, `supabase/`, `.github/`, `web/tests/e2e/`, `web/tests/coverage-floor.json`, `docs/plano-conclusao-2026-12.md` nem `.aiox-core/`.

### AC8: mutantes (cópia fora da árvore, um por vez, restaurado com `git checkout` e `git status --short` limpo entre eles)

Arquivos de teste rodados em cada mutante: `cadastro-autorizacao-indisponivel`, `obito-error-vazio`, `lancamento-manual-mensagem-erro` e `server-error-text` (112 testes, todos verdes na cópia sem mutação). **46 mutantes, 46 mortos, 0 vivos, nenhum equivalente.**

| # | Variantes | Resultado e testes que caem (principais) |
|---|---|---|
| M1 | cota fora do predicado | morto (6): `REL-FIX-046 AC2` (os dois), `REL-FIX-063 AC1`, `AC2`, `AC4`, `REL-FIX-035 AC2` |
| M2 | ramo da cota depois do ambíguo | morto (3): `REL-FIX-063 AC1`, `AC2`, `REL-FIX-035 AC2` |
| M3 | cota com o texto da autorização | morto (4): `REL-FIX-063 AC1`, `AC2` (os dois), `REL-FIX-035 AC2` |
| M4 | autorização com o texto da cota | morto (4): `REL-FIX-046 AC1`, `AC2`, `REL-FIX-063 AC2` (os dois) |
| M5 | `status === 503` no predicado; `status === 503` na escolha do texto | mortos (6 e 4): `REL-FIX-046 AC3`, `REL-FIX-063 AC3`, `AC4`; `REL-FIX-046 AC1`, `AC2` |
| M6 | `status >= 500` no predicado; na escolha do texto | mortos (7 e 4): inclui `REL-FIX-063 AC3` e `AC4`; `REL-FIX-046 AC1`, `AC2` |
| M7 | `includes('RATE_LIMIT')`, `includes` do código inteiro, `startsWith`, `toUpperCase()`, `trim()` | mortos (3, 3, 3, 3 e 2): `REL-FIX-063 AC2` (comportamento) e o guardrail da forma |
| M8 | `endsWith('_UNAVAILABLE')` | morto (3): `REL-FIX-046 AC2` e `REL-FIX-063 AC2` (`X_RATE_LIMIT_UNAVAILABLE`, `X_AUTHORIZATION_UNAVAILABLE`) |
| M9 | `RATE_LIMITED` no predicado | morto (3): `REL-FIX-063 AC2`, `AC3` (429) |
| M10 | predicado pelo `error` ("limite"); texto pelo `error` | mortos (3 e 3): `REL-FIX-063 AC2`, `AC3` |
| M11 | texto da cota para `TIMEOUT`; `NETWORK`; `INVALID_RESPONSE` | mortos (3 cada): `REL-FIX-046 AC3`, `REL-FIX-063 AC3`, guardrail dos textos |
| M12 | sem "Tente novamente em instantes."; "limite de requisições"; "Nada foi salvo."; "não será duplicado"; "!" no fim | mortos (4 cada): `REL-FIX-063 AC1`, `AC2`, `REL-FIX-035 AC2` |
| M13 | mensagem com a entidade; título com "cadastro" só para tutor | mortos (4 e 2): `REL-FIX-063 AC1` (idênticos), `AC2` |
| M14 | predicado sem `!result.ok` | morto (3): `REL-FIX-046 AC2`, `REL-FIX-063 AC2` (`ok: true`) |
| M15 | `isMutationOutcomeAmbiguous` falso para a cota | morto (5): `REL-FIX-046 AC3`, `REL-FIX-063 AC3`, `LAB-FIX-013 AC4`, `REL-FIX-033 AC4`, guardrail |
| M16 | `TutorForm`, `PacienteForm`, `handleExcluirPet`, cada um sozinho: `\|\|` no lugar do `&&`; sem o predicado | mortos (6 variantes, 1 cada): `REL-FIX-046 AC4` (formulários) e `AC5` (inativar), sem edição |
| M17 | óbito ganha `&& !isMutationRefusedBeforeWrite(result)` | morto (2): `REL-FIX-046 AC6`, `REL-FIX-035 AC4 (c)` |
| M18 | ramo antigo da autorização duplicado com o literal; duplicado pelo predicado | mortos (2 cada): guardrail das contagens e `REL-FIX-063 AC2` (textos) |
| M19 | `RATE_LIMIT_UNAVAILABLE` trocado por `AUTHORIZATION_UNAVAILABLE` no predicado | morto (6): `REL-FIX-046 AC2`, `REL-FIX-063 AC1`, `AC2`, `AC4` |
| M20 | RPC de gravação (`create_tutor`, `create_pet`, `update_pet`) antes de `consumeClinicalRateLimit`, uma rota por vez | mortos (3): sonda das rotas (cliente service role 1 e RPC de gravação 1 com a cota indisponível) |
| M21 | título da autorização; `Confirmação pendente`; `Limite de operações temporariamente indisponível`; caixa diferente | mortos (4 cada): `REL-FIX-063 AC1` (`strictEqual` do título) |

### AC12 (sonda das rotas, registro do `@dev`; o `@qa` repete)

Sonda do `@po` (`po-b101/sonda.test.ts.txt`) copiada para a cópia fora da árvore, com o código desta story: `POST /api/tutores`, `POST /api/pets` e `PATCH /api/pets/[id]` (`status_paciente: 'inativo'`) com a cota indisponível dão **503** `RATE_LIMIT_UNAVAILABLE`, **0** cliente service role, **0** RPC de gravação, só `consume_clinical_rate_limit`; pela cadeia, ambíguo sim, recusado sim, **trava falsa**, título e mensagem da cota iguais para tutor e paciente. Controles com a cota liberada: **201**, **201** e **200**, 1 cliente e 1 RPC de gravação cada. Nada disso entra no diff.

### AC10: gate local (da raiz do worktree)

| Comando | Resultado |
|---|---|
| `npm run lint` | exit 0 |
| `npm run typecheck` | exit 0 |
| `npm test` | exit 0; **2211 → 2217** testes (+6), 0 fail; "Piso de cobertura: OK." |
| `npm run check:migrations` | exit 0, "Migration integrity PASS: 45 active file(s)" |

Cobertura: `client-mutation.ts` 96,36% linhas, 95,83% ramos, 100% funções (base) → **96,53%, 96,00%, 100%**; `src/lib/**` 95,05/94,40/94,87 → **95,06/94,40/94,87** (piso 93/92/92). `web/tests/coverage-floor.json` não mudou.

### AC11 e invariantes

Só dados sintéticos; o texto novo não ecoa dado da pessoa; nenhum log novo. Nenhum caractere invisível nem emoji literal nos três arquivos do diff nem nesta story (varredura com a classe do `REL-FIX-035 AC9` mais `\p{Extended_Pictographic}`: 0 achados).

### Pendências e desvios

- **AC13** (navegador: texto, ausência da faixa, botão de volta a "Salvar tutor"/"Salvar paciente"): não visto pelo `@dev`; fica com o dono, a registrar pelo `@qa`.
- **Desvio de numeração:** a linha do óbito citada como `:171` está agora na `:175`, porque a constante nova (D3) entrou junto das vizinhas, quatro linhas acima.
- **A mais do que a story pede, dentro do AC2:** o guardrail da contagem dos textos (1 ocorrência de cada título e mensagem de recusa antes de gravar) e os códigos `Rate_Limit_Unavailable` e `AUTHORIZATION_UNAVAILABLE` com espaço nas pontas na lista de falsos. Nenhum código de produção a mais.
- CodeRabbit não rodado (CLI só no WSL do dono; mesma prática das stories anteriores).

### File List (real)

| Arquivo | Mudança |
|---|---|
| `web/src/lib/client-mutation.ts` | predicado com os dois códigos; ramo de texto da cota dentro do ramo do predicado; comentário do predicado |
| `web/tests/unit/cadastro-autorizacao-indisponivel.test.ts` | cabeçalho; três pontos da `REL-FIX-046` editados (AC7); testes novos `REL-FIX-063` AC1, AC2 (dois), AC3 (dois) e AC4 |
| `web/tests/unit/obito-error-vazio.test.ts` | constante `COTA_INDISPONIVEL` (com comentário) e a linha do óbito com a cota (AC7, D3) |
| `docs/stories/REL-FIX-063.cota-indisponivel-no-cadastro-de-tutor-e-paciente.md` | Status, tarefas, Dev Agent Record, Change Log |

## Change Log

| Data | Autor | Mudança |
|---|---|---|
| 2026-12-09 | `@sm` (River) | Rascunho (Draft) a partir da linha B-101 do plano e da decisão do dono de 2026-12-08 (texto exato da cota). Execução: 503 antes de gravar nas três rotas (e no óbito), falta de idempotência, cadeia real de hoje, protótipo do desenho em cópia fora da árvore (4 testes existentes mudam; os componentes não). Aguarda `@po`. |
| 2026-12-09 | `@po` (Pax) | Validação GO 9/10, Draft → Ready. Refeito por execução: as três rotas dão 503 sem cliente service role nem gravação (controles 201, 201 e 200); a cadeia de hoje dá "Confirmação pendente" com trava; protótipo com `npm test` completo derruba só os quatro testes do AC7 (2207/2211), `tsc` e `eslint` 0; M15 e M17 mortos por testes existentes. D1 a D5 decididas (título `Verificação do limite indisponível`; mensagem do dono intocada; óbito: linha `:171` editada e trava do óbito para a nova B-116; Opção A; 0,15 d). AC1, AC2 e AC7, mutantes (M13, M21), tarefas e texto da linha B-101 ajustados; linha B-116 proposta. |
| 2026-12-09 | `@dev` (Dex) | Implementada em `00289c4` (Opção A): predicado com os dois códigos e ramo de texto da cota em `client-mutation.ts`; testes da `REL-FIX-063` (AC1 a AC4) e os quatro pontos do AC7. Vermelho 2210/2217 (7 fail esperados), verde 2217/2217, piso OK; 46 mutantes mortos (M1 a M21); sonda das rotas refeita; `lint`, `typecheck` e `check:migrations` verdes. Ready → Ready for Review; aguarda o gate do `@qa` (AC12 repetido e AC13 do dono). |
| 2026-12-09 | 1.0 | PR #128 mesclado (`4de1224`); CI do PR: run `48291791210` (`pull_request`, cabeça `f93378b`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2217 testes, `src/lib/**` 95.06%, 94.40% e 94.87% contra o piso 93/92/92 e `src/app/api/**` 93.95%, 91.94% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 221 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `48293358672` (`push`, `4de1224`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 2217 testes, "Piso de cobertura: OK."; Vercel: deployment de Production `8408129609` success (11:38 UTC) e Preview `8408138045` success no commit. Plano atualizado (B-101 Concluída; linha nova B-116, óbito); anotação de fechamento no gate da REL-FIX-046. Status: Done | orquestrador (@devops) |

## QA Results

### Review Date: 2026-12-09

### Reviewed By: Quinn (`@qa`)

Gate independente na cabeça `bbb2e05` contra a base `a6b4dbd` (story validada). Tudo em cópias fora da árvore (`git archive`, apagadas no fim); roteiros, sonda e saídas próprios em `/tmp/claude-0/s/933048846366/scratchpad/qa-b101/` e `qa-scripts-b101/`. A árvore do worktree não foi mutada.

- **Escopo:** em `web/src` só `client-mutation.ts`; `.github/`, `supabase/`, `coverage-floor.json`, componentes, rotas, E2E, `.aiox-core/` e o plano intocados. Linhas removidas: só o predicado e o comentário antigos e os quatro pontos da lista fechada do AC7, cada um movido para a nova verdade com a mesma entrada (justificativa linha a linha no gate). Nenhum `.only`/`.skip`/`.todo`, nenhum caractere invisível nem emoji; título e mensagem conferidos por pontos de código (mensagem do dono caractere por caractere, NFC).
- **As rotas não gravam (AC12):** sonda própria (harness de `iter003`, corpos e código de erro próprios): `POST /api/tutores`, `POST /api/pets` e `PATCH /api/pets/[id]` com a cota indisponível dão 503 `RATE_LIMIT_UNAVAILABLE`, zero cliente service role, zero RPC de gravação; a resposta real, pela cadeia `requestJsonMutation`, dá trava falsa e o título "Verificação do limite indisponível" com a mensagem do dono; a nova tentativa com a cota de volta grava uma vez (201, 201, 200).
- **Comportamento:** os outros ambíguos continuam em "Confirmação pendente" com trava; 429 com o texto padrão; `isMutationOutcomeAmbiguous` igual; texto de `AUTHORIZATION_UNAVAILABLE` sem mudança (REL-FIX-046 AC1 sem edição).
- **Vermelho e verde:** com a biblioteca da base, 7 falhas (as mesmas do `@dev`), controles verdes; na cabeça, 2217/2217.
- **Ataque:** 35 mutantes. Os 23 da amostra da story (M1 a M21, M7 com três variantes) morrem; dos 12 próprios, 9 morrem nos testes ligados (ramo fora do predicado, ramo exige 503, ramo por negação equivalente, NBSP e NFD na mensagem, mensagem trocada, `REQUEST_FAILED` no predicado, inativar sem o predicado, `ok: true` aceito), Q8 e Q9 (rotas: cota ignorada no `POST /api/tutores`, código errado no `PATCH`) morrem só pela sonda e passam a suíte inteira (TEST-RF63-01), e Q12 (inativar fecha o modal na recusa) passa a suíte inteira, `eslint` e `tsc` (TEST-RF63-02, o TEST-RF46-02 ainda aberto).
- **Gate local (raiz do worktree):** `lint` 0, `typecheck` 0, `npm test` 2217/2217 (`src/lib/**` 95.06/94.40/94.87; `src/app/api/**` 93.95/91.94/95.12; `client-mutation.ts` 96.53/96.00/100; "Piso de cobertura: OK."), `check:migrations` PASS (45 ativos).
- **Desvios do `@dev`:** aceitos (linha do óbito na `:175`; guardrail renomeado sem afrouxar; guardrail extra dos textos, único que mata o ramo duplicado; códigos com caixa e espaços na lista de falsos).
- **Achados:** TEST-RF63-01 e TEST-RF63-02 (low, não bloqueiam), INFO-RF63-01, INFO-RF63-02 (B-114/B-115 ausentes no plano de `e450a74`), DOC-RF63-01. Condições: COND-RF63-01 (CI do PR verde na cabeça mesclada) e COND-RF63-02 (AC13 no navegador com o dono, junto da A-09; não bloqueia o merge).
- `[AUTO-DECISION]` Status não alterado (Ready for Review) → a missão proíbe marcar Done (motivo: instrução explícita); o orquestrador põe Done depois do merge.

### Gate Status

Gate: PASS → docs/qa/gates/REL-FIX-063-cota-indisponivel-no-cadastro-de-tutor-e-paciente.yml
