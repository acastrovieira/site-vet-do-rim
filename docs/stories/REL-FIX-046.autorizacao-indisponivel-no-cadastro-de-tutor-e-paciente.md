# REL-FIX-046 — Cadastro de tutor e de paciente: quando a autorização está indisponível, a tela diz que nada foi salvo e deixa tentar de novo

**Status:** Done (2026-12-08; mesclada pelo PR #111, merge `47b1831`; gate do `@qa` PASS; CI do PR: run `47985543487` (`pull_request`, cabeça `c34ff22`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2038 testes, `src/lib/**` 94.93%, 94.37% e 95.03% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.64% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 193 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** correção de texto e de trava do formulário (SDC) · **Data:** 2026-12-08
**Origem:** item **B-55** de `docs/plano-conclusao-2026-12.md:115` (achado do `@po` na validação da `LAB-FIX-013`, "Achado fora do escopo" daquela story).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** **0,4 d** (D5 do `@po`; a linha dizia 0,25 d). Só o texto, sem a trava, seria 0,25 d, mas deixaria a tela contraditória (ver "Problema", item 3).
**Dependência:** B-38 (`LAB-FIX-013`, **Done**, mesclada no `b5579ad`). Árvore do levantamento: `main` em `6e867d3`, worktree `wt-b55`, branch `local/b55`.
**Sem banco, sem migration, sem mudança nas rotas, sem E2E.** Muda texto visível ao usuário e a condição que trava o formulário depois de uma falha.
**Como foi conferido:** leitura do código mais **execução** (scripts e saídas em `sm-b55/` do rascunho da sessão, fora da árvore e não versionados): cadeia real `requestJsonMutation` → `isMutationOutcomeAmbiguous` → `getMutationErrorCopy`; handlers reais de `POST /api/tutores` e `POST /api/pets` com o harness de teste; protótipo do desenho em cópia `git archive HEAD` (Node v22.23.5), rodando os testes vizinhos. Nada foi aplicado na árvore.

## Problema

### Em linguagem simples

Quando o cadastro de um tutor ou de um paciente falha porque o sistema **não conseguiu confirmar a permissão da pessoa naquele instante** (uma falha passageira ao consultar o banco), o servidor responde com certeza: "não gravei nada". O código do app já tem um aviso próprio para isso ("Autorização temporariamente indisponível … Aguarde e tente novamente"). Esse aviso **nunca aparece**: outra regra, mais acima, trata toda falha de servidor (erro 5xx) como "não sei se salvou" e mostra no lugar:

> **Confirmação pendente** — Não foi possível confirmar se o cadastro foi concluído. Confira a lista de tutores antes de iniciar outra tentativa.

Isso traz três problemas para quem está no consultório:

1. **Dúvida falsa.** A pessoa vai à lista procurar um cadastro que não existe.
2. **O formulário trava.** Depois dessa mensagem o botão fica desligado ("Confira a lista antes de reenviar") e só volta com recarga da página, **perdendo o que foi digitado**. Para uma falha que dura segundos, é um custo alto.
3. **Só trocar o texto não basta.** Se a mensagem passasse a dizer "nada foi salvo, tente de novo" e o botão continuasse desligado com a faixa "o resultado não pôde ser confirmado", a tela se contradiria. A correção precisa tratar o texto **e** a trava juntos.

### No código (árvore `6e867d3`)

1. `web/src/lib/client-mutation.ts:100-107`: `isMutationOutcomeAmbiguous` devolve verdadeiro para `TIMEOUT`, `NETWORK`, `INVALID_RESPONSE` e **qualquer `status >= 500`**.
2. `web/src/lib/client-mutation.ts:113-119`: `getMutationErrorCopy` testa esse ramo **primeiro** e devolve "Confirmação pendente".
3. `web/src/lib/client-mutation.ts:135-140`: o ramo `AUTHORIZATION_UNAVAILABLE` ("Autorização temporariamente indisponível … O cadastro foi bloqueado porque sua permissão não pôde ser confirmada. Aguarde e tente novamente.") fica **depois**, e só é alcançado se o resultado não for ambíguo, isto é, com status menor que 500 ou ausente.
4. As rotas devolvem esse código **sempre com 503**: `web/src/lib/server-api-response.ts:36-39` (`status: failure.status`; as três origens em `web/src/lib/server-authorization.ts:80-82`, `:136-138` e `:215-217` devolvem `status: 503`), chamado em `web/src/app/api/pets/route.ts:36-37` e `web/src/app/api/tutores/route.ts:62-63`.
5. Quando o resultado é ambíguo, os formulários também **travam** e mostram uma faixa:
   - `web/src/app/lab/tutores/novo/TutorForm.tsx:83-86` (`releaseSubmission = false`, `setRequiresVerification(true)`), faixa em `:276-287`, botão em `:298` (`disabled={submissionLocked || isPending}`) e `:306-307` ("Confira a lista antes de reenviar");
   - `web/src/app/lab/pacientes/novo/PacienteForm.tsx:129-132`, faixa em `:360`, botão em `:382` e `:390`;
   - `web/src/app/lab/tutores/[id]/TutorPetActions.tsx:171-175` (inativar paciente) e `:116-120` (óbito): mesma condição.

## Reprodução por execução

Script descartável `sm-b55/repro.test.ts` (fora da árvore), chamando a cadeia real `requestJsonMutation` com um `fetch` falso que devolve o corpo exato da rota (`{ ok: false, error: 'Não foi possível validar a autorização', code: 'AUTHORIZATION_UNAVAILABLE' }`), `getMutationErrorCopy` e `isMutationOutcomeAmbiguous`. Comando, a partir de `web/`: `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --test <arquivo>`. Saída em `sm-b55/saida-repro.txt`.

### O que a pessoa lê hoje

| Entrada (resposta da rota) | Ambíguo? | Título e texto (tutor; para paciente troca "tutores" por "pacientes") |
|---|---|---|
| `AUTHORIZATION_UNAVAILABLE`, **503** | sim | **Confirmação pendente** · Não foi possível confirmar se o cadastro foi concluído. Confira a lista de tutores antes de iniciar outra tentativa. |
| `RATE_LIMIT_UNAVAILABLE`, 503 | sim | idem (ver "Divergências", item 2) |
| `DATABASE`, 500 e `INTERNAL`, 500 | sim | idem (correto: pode ter gravado) |
| `REQUEST_FAILED` (503 sem `code`) | sim | idem (correto: pode ser proxy) |
| `FORBIDDEN`, 403 | não | Acesso não autorizado · Sua conta não tem permissão … |
| `UNAUTHENTICATED`, 401 | não | Sessão expirada · Entre novamente … Os dados preenchidos continuam no formulário. |
| `AUTHORIZATION_UNAVAILABLE` **sem status** ou com status menor que 500 (200, 499) | não | **Autorização temporariamente indisponível** · O cadastro foi bloqueado porque sua permissão não pôde ser confirmada. Aguarde e tente novamente. |

O texto próprio só aparece com entrada que o servidor real **não** produz (é o que `web/tests/unit/frontend-safety.test.ts:391-396` usa: `{ ok: false, code: 'AUTHORIZATION_UNAVAILABLE' }` sem status). Para tutor e para paciente o resultado é o mesmo, só muda o rótulo da lista.

## As rotas gravam antes de autorizar? Têm idempotência?

### Autorização antes de gravar (leitura e execução)

- **Leitura.** `POST /api/tutores`: `authorizeClinicalRoute` em `:62-63`, CSRF `:65`, cota `:67-79`, corpo `:81`, só então `createServiceClient()` e a RPC `create_tutor` (`:115-132`). `POST /api/pets`: autorização `:36-37`, CSRF `:39`, cota `:41-53`, corpo `:55`, `createServiceClient()` e `create_pet` em `:95-109`. As origens de `AUTHORIZATION_UNAVAILABLE` só **leem** (`profiles`, `clinic_memberships`, `clinics`; `server-authorization.ts:68-83`, `:207-218`), e a única escrita é telemetria sem dado clínico (`recordSecurityEvent`).
- **Execução** (`sm-b55/saida-rotas.txt`; copia o harness de `web/tests/unit/iter003-tutores-pets-routes.test.ts` com `tableErrors`, em cópia fora da árvore): com erro injetado em **`profiles`**, em **`clinic_memberships`** e em **`clinics`**, os dois handlers respondem `503 AUTHORIZATION_UNAVAILABLE`, com **zero** clientes service role criados, **zero** chamadas à RPC de gravação e zero RPC de cota. Com a cota indisponível, `503 RATE_LIMIT_UNAVAILABLE` também com zero cliente service role e zero gravação. Total: 3 origens x 2 rotas, mais 2 da cota, todas sem gravação.
- **Conclusão:** um 503 `AUTHORIZATION_UNAVAILABLE` **não grava** nada naquela requisição. O texto "nada foi salvo nesta tentativa" é verdadeiro.

### Idempotência: **não existe** (o comentário de `client-mutation.ts:95-99` está certo)

- **Leitura.** `create_tutor` e `create_pet` (`supabase/migrations/20261202120300_iter003_tutores_pets_write_rpc.sql:223-292` e `:536-596`) fazem `INSERT` simples, sem chave de idempotência no payload, sem `ON CONFLICT` e sem consulta prévia. O payload aceita só os campos do cadastro (`assert_tenant_payload_keys`). Os únicos índices únicos achados em `tutores`/`pets` são por `(clinic_id, id)`, que não impedem duas linhas com os mesmos dados.
- **Execução** (`saida-rotas.txt`): dois `POST` idênticos em sequência devolvem **201 e 201** e chamam a RPC de gravação **duas vezes**, com payloads iguais e sem nenhum campo de chave.
- **Consequência para o texto.** O fecho "o mesmo lançamento não será duplicado" da `LAB-FIX-013` **não pode ser copiado**: aqui reenviar uma tentativa que **tinha** gravado cria um duplicado. O texto novo só pode afirmar o que o servidor garante: **esta** tentativa não gravou ("nesta tentativa", obrigatório).

### Um 503 de autorização pode ter gravado algo?

Não **nesta** requisição (acima). Dois resíduos, declarados:

1. **Tentativa anterior incerta na mesma tela.** Se um envio anterior deu tempo esgotado ou erro 5xx (talvez gravou), o formulário **continua travado** por `releaseSubmission = false` (não volta sem recarregar), então a pessoa não chega a reenviar na mesma tela. Quem recarrega a página já foi mandada conferir a lista. Isso só vale enquanto a trava dessas falhas incertas for mantida (AC4 e mutante M10).
2. **Repetição automática pela hospedagem** de um POST que já gravou, caindo depois em `AUTHORIZATION_UNAVAILABLE`: não conferido (fora do repositório; ver "Não conferido"). Sem idempotência, o efeito seria um duplicado de tutor ou paciente, recuperável pela lista.

## Outros chamadores de `getMutationErrorCopy`

`grep` em `web/src` (`getMutationErrorCopy`): três arquivos, quatro chamadas.

| Chamador | Linha | Afetado por mover o ramo? |
|---|---|---|
| `web/src/app/lab/tutores/novo/TutorForm.tsx` | `:87` (`'tutor'`) | **Sim**: é o caso do B-55. |
| `web/src/app/lab/pacientes/novo/PacienteForm.tsx` | `:133` (`'paciente'`) | **Sim**: idem. |
| `web/src/app/lab/tutores/[id]/TutorPetActions.tsx` (**inativar** paciente, `PATCH /api/pets/[id]`) | `:181` | **Sim.** Com o ramo na frente, a pessoa passa a ler "nada foi salvo, tente de novo" enquanto a condição `:171` ainda trava o modal e faz `router.refresh()`. Precisa do mesmo ajuste de trava (AC5). A rota `PATCH /api/pets/[id]` autoriza antes de gravar (`pets/[id]/route.ts:45`, RPC `update_pet` em `:136`; **lido, não executado**). |
| `TutorPetActions.tsx` (**óbito**, `POST /api/pets/[id]/obito`) | `:131` | **Não, na prática**: a escolha `:124-131` usa `result.error` primeiro, e o servidor sempre manda texto para esse código (`server-api-response.ts:34`); só cai em `getMutationErrorCopy` com `error` vazio (caso sintético da `REL-FIX-033`/`REL-FIX-035`, `web/tests/unit/obito-error-vazio.test.ts`). Fica **fora do escopo**; o AC6 fixa que o óbito continua como está. |

Também usam `requestJsonMutation`/`isMutationOutcomeAmbiguous` sem chamar `getMutationErrorCopy`: `ManualExamForm.tsx` (lançamento manual, `LAB-FIX-013`; **não pode mudar**: ele depende de `isMutationOutcomeAmbiguous` verdadeiro para estes códigos e tem idempotência) e `ClinicSwitcher.tsx` (`requestJsonMutation` em `:66`, sem os dois). Por isso **`isMutationOutcomeAmbiguous` não muda**.

## Desenho proposto

### Opções

| Opção | O que faz | Efeito para a pessoa | Custo e risco |
|---|---|---|---|
| **A (recomendada)** | Novo predicado `isMutationRefusedBeforeWrite`, por **código exato**; `getMutationErrorCopy` testa esse predicado **antes** do ramo ambíguo, com o texto novo; os três pontos de trava (`TutorForm`, `PacienteForm`, inativar) passam a **não travar** quando o predicado é verdadeiro; o ramo antigo `:135-140` sai | Lê "nada foi salvo nesta tentativa", mantém o que digitou, o botão volta a "Salvar tutor" e tenta de novo | 0,4 d. Muda 3 componentes e 1 função de biblioteca. Risco: o código de erro é lido do corpo (ver "Riscos") |
| B | Só remover o ramo morto `:135-140` | Nada muda na tela: continua "Confirmação pendente", continua travado | 0,1 d. Tira código morto e o teste `frontend-safety.test.ts:391-396` muda. **Mantém a dúvida falsa e a perda do que foi digitado** |
| C | Só reordenar o ramo (texto próprio na frente), sem mexer na trava | Lê "nada foi salvo, tente de novo" **com o botão desligado e a faixa "resultado não confirmado"** | 0,25 d. **Não recomendada**: tela contraditória (Problema, item 3) |

O `@sm` recomenda **A**. A **B** é aceitável se o `@po` entender que a perda do digitado numa falha passageira é tolerável; nesse caso a story vira só "remover o ramo morto" e metade deste documento cai.

### Detalhe da Opção A

1. `web/src/lib/client-mutation.ts`: nova função exportada `isMutationRefusedBeforeWrite(result)`: `!result.ok && result.code === 'AUTHORIZATION_UNAVAILABLE'`, **igualdade exata de código** (como `manualExamAmbiguousMessage` na `LAB-FIX-013`), sem olhar `status` nem `error`. `isMutationOutcomeAmbiguous` **não muda**.
2. **Ordem dos ramos** de `getMutationErrorCopy`: (1) `isMutationRefusedBeforeWrite`; (2) ambíguo ("Confirmação pendente"); (3) `UNAUTHENTICATED`; (4) `RLS_DENIED`/`FORBIDDEN`; (5) `VALIDATION`; (6) padrão. O ramo `AUTHORIZATION_UNAVAILABLE` da posição antiga **sai**; ele não pode ficar duplicado.
3. **Os outros casos ambíguos mantêm "Confirmação pendente" e a trava**: `TIMEOUT`, `NETWORK`, `INVALID_RESPONSE`, `DATABASE` 500, `INTERNAL` 500, qualquer 5xx sem `code` ou com outro `code` (inclui `RATE_LIMIT_UNAVAILABLE` nesta story; ver D2), `authorization_unavailable` em minúsculas, `AUTHORIZATION_UNAVAILABLE_X`, `AUTHORIZATION`.
4. Nos três pontos de trava (`TutorForm.tsx:83`, `PacienteForm.tsx:129`, `TutorPetActions.tsx:171` do inativar), a condição passa de `isMutationOutcomeAmbiguous(result)` para `isMutationOutcomeAmbiguous(result) && !isMutationRefusedBeforeWrite(result)`. A forma preserva o texto `isMutationOutcomeAmbiguous(result)` que os guardrails de fonte já procuram (`web/tests/unit/guardrails/ui-e-textos.test.ts:352`, `:383`). Com isso o formulário libera (`releaseSubmission` fica verdadeiro, o `finally` zera `submitInFlightRef` e `setSubmissionLocked(false)`), a faixa não aparece e o botão continua "Salvar tutor"/"Salvar paciente".
5. **O óbito (`TutorPetActions.tsx:116`) não muda.**

### Texto exato proposto (decisão D1 do `@po`)

- **Título** (igual ao de hoje): `Autorização temporariamente indisponível`
- **Mensagem:** `Nada foi salvo nesta tentativa: sua permissão não pôde ser confirmada agora. Os dados preenchidos continuam na tela. Aguarde um pouco e tente de novo.`

Por quê: (a) "Nada foi salvo nesta tentativa" é a frase da `LAB-FIX-013`, com o qualificador obrigatório; (b) mantém "sua permissão não pôde ser confirmada", que o teste atual `frontend-safety.test.ts:395` já procura (`/permiss[aã]o n[aã]o p[oô]de ser confirmada/`); (c) "na tela" (e não "no formulário") vale também para o modal de inativar; (d) sem "cadastro", que não serve ao inativar; (e) **sem** "não será duplicado" (não há idempotência); (f) sem travessão, sem inglês, sem código técnico. Alternativa curta se o `@po` preferir: `Nada foi salvo nesta tentativa. Aguarde um pouco e tente de novo.`

**Fica sem conferência em navegador:** o texto na tela, a faixa que não aparece e o botão que volta. Forçar `AUTHORIZATION_UNAVAILABLE` em produção não é possível sem derrubar o banco; o dono confere por leitura do texto no código ou em ambiente de teste (AC11), como na `LAB-FIX-013`.

### Efeito no piso de cobertura

`web/src/lib/client-mutation.ts` está no escopo `src/lib/**` de `web/tests/coverage-floor.json` (sem exclusão), piso 93/92/92 (linhas, branches, funções). A mudança troca 1 ramo por 1 ramo e acrescenta 1 função pequena com 3 ramos de decisão; todos executados pelos testes novos (AC1 a AC3), então a cobertura **não deve cair** e pode subir 1 ramo morto. Os componentes (`src/app/lab/**`) ficam fora dos dois escopos. **Não medi a cobertura atual**; o `@dev` registra a saída de "Piso de cobertura".

### Limites do desenho

- Decide pelo **código**, que vem do corpo da resposta (`client-mutation.ts:65`). Um intermediário que forjasse esse código num 5xx depois de gravar não existe no repositório (`web/src/proxy.ts` não emite o código; análise da `LAB-FIX-013`, "Risco de outra camada"); a hospedagem fora do repositório não foi conferida.
- Não testa o componente React (não há teste de DOM nos testes unitários): a prova da trava é por **guardrail de fonte** nos três arquivos e por leitura; o comportamento visível fica com o dono (AC11).
- Não toca `ManualExamForm`, `isMutationOutcomeAmbiguous`, as rotas, o óbito, a cota nem o banco.

## Critérios de Aceitação

1. **AC1 (texto próprio pela cadeia real, tutor e paciente):** em teste novo (arquivo novo `web/tests/unit/cadastro-autorizacao-indisponivel.test.ts`), `requestJsonMutation` com `fetcher` falso devolvendo **503** e o corpo `{ ok: false, error: 'Não foi possível validar a autorização', code: 'AUTHORIZATION_UNAVAILABLE' }` (texto de `server-api-response.ts:34`) → `getMutationErrorCopy(result, 'tutor')` **e** `(result, 'paciente')` devolvem **exatamente**, comparados por `assert.strictEqual` com literais escritos à mão no teste (não importados): título `Autorização temporariamente indisponível` e mensagem `Nada foi salvo nesta tentativa: sua permissão não pôde ser confirmada agora. Os dados preenchidos continuam na tela. Aguarde um pouco e tente de novo.` (ou o literal que o `@po` fixar na D1). A mensagem **não** contém `duplicad`, `Confira a lista` nem `cadastro`.
2. **AC2 (decide só pelo código, igualdade exata):** o mesmo texto com status 503, 500, 502 ou **sem status**, e com `error` do servidor vazio, ausente ou qualquer; `isMutationRefusedBeforeWrite` é falso para `authorization_unavailable` (minúsculas), `AUTHORIZATION_UNAVAILABLE_X`, `AUTHORIZATION`, `RATE_LIMIT_UNAVAILABLE` (nesta story), `SAVE_FAILED`, `INTERNAL`, `DATABASE`, `FORBIDDEN`, e verdadeiro só para o código exato com `ok: false`. `isMutationRefusedBeforeWrite({ ok: true, … })` é falso. **(`@po`)** Guardrail de fonte: em `web/src/lib/client-mutation.ts` o literal `'AUTHORIZATION_UNAVAILABLE'` aparece **exatamente uma vez** (no predicado); mata o M14, que nenhum teste de comportamento mata (ramo antigo morto).
3. **AC3 (os outros casos ambíguos mantêm "Confirmação pendente"):** pela cadeia real, para tutor e paciente, continuam com título `Confirmação pendente` e a mensagem de hoje (literais à mão): 503 `RATE_LIMIT_UNAVAILABLE`; 500 `DATABASE`; 500 `INTERNAL`; 503 corpo HTML (`INVALID_RESPONSE`); 503 JSON sem `code` (`REQUEST_FAILED`); 502 JSON sem `code`; `fetcher` que lança `AbortError` (`TIMEOUT`) e `TypeError` (`NETWORK`). `isMutationOutcomeAmbiguous` devolve o mesmo que hoje para **todas** as entradas de `frontend-safety.test.ts:341-360` e continua verdadeiro para `AUTHORIZATION_UNAVAILABLE` com 503 (a função não muda; a `LAB-FIX-013` depende disso).
4. **AC4 (trava dos formulários, guardrail de fonte nos três arquivos):** em `TutorForm.tsx`, `PacienteForm.tsx` e no handler de inativar de `TutorPetActions.tsx`, a condição que faz `releaseSubmission = false` / `releaseMutation = false` e `setRequiresVerification(true)` tem **exatamente a forma** `if (isMutationOutcomeAmbiguous(result) && !isMutationRefusedBeforeWrite(result)) {` seguida de `releaseSubmission = false` e `setRequiresVerification(true)` (regex sobre o fonte, tolerando só espaço em branco entre os itens; lido por análise do fonte, como em `ui-e-textos.test.ts:383-388`), e `releaseSubmission = false` continua aparecendo **duas** vezes em cada formulário (falha incerta e sucesso). **(`@po`)** "Contém os dois nomes" **não basta**: medido, o mutante com `||` no lugar de `&&` (trava todo erro que não seja este código, inclusive `VALIDATION` e `FORBIDDEN`) passa nesse guardrail fraco e só morre com a forma exata (M17); os guardrails já existentes (`/isMutationOutcomeAmbiguous\(result\)/`, `setSubmissionLocked(true)`, `if (releaseSubmission)`, `Confira a lista antes de reenviar`) passam **sem edição**.
5. **AC5 (inativar paciente consistente):** o handler de inativar passa a ler o texto novo **e** a não travar o modal nem chamar `router.refresh()` para esse código; para os demais ambíguos, e para `STATE_CONFLICT`, o comportamento de hoje fica (AC4). **(`@po`)** Guardrail de fonte só no corpo de `handleExcluirPet`, forma exata `if ((isMutationOutcomeAmbiguous(result) && !isMutationRefusedBeforeWrite(result)) || result.code === 'STATE_CONFLICT') {` seguida de `releaseMutation = false`, com os parênteses (a forma sem eles é equivalente em JavaScript, mas fica proibida para a regra ser lida sem saber precedência; mudar a forma muda o teste junto).
6. **AC6 (óbito e lançamento manual intocados):** `git diff` não toca `ManualExamForm.tsx`, `lab/manual-entry-input.ts`, as rotas (`web/src/app/api/**`), `server-authorization.ts`, `server-api-response.ts`, `supabase/` nem `web/tests/e2e/`. `web/tests/unit/obito-error-vazio.test.ts`, `lancamento-manual-mensagem-erro.test.ts` e `server-error-text.test.ts` passam **sem edição**; o handler de óbito (`TutorPetActions.tsx:116-131`) tem a condição e a escolha de `copy` idênticas às de hoje (o guardrail de fonte do `obito-error-vazio.test.ts` compara a escolha por `toString`). **(`@po`)** O teste novo também prende, no corpo de `handleRegistrarObito`, a condição `if (isMutationOutcomeAmbiguous(result) || result.code === 'STATE_CONFLICT') {` seguida de `releaseMutation = false`, e a **ausência** de `isMutationRefusedBeforeWrite` nesse corpo.
7. **AC7 (teste existente que muda):** `frontend-safety.test.ts:391-396` continua passando (a regex `/permiss[aã]o n[aã]o p[oô]de ser confirmada/` casa com o texto novo); se o `@po` trocar o texto da D1 e a regex deixar de casar, o teste é atualizado no mesmo commit. O `@dev` não apaga nem enfraquece nenhum teste.
8. **AC8 (mutantes mortos, registro no Dev Agent Record):** cada mutante da seção seguinte derruba pelo menos um teste; sobrevivente vira teste novo ou é declarado equivalente. Cada um desfeito antes do próximo, `git status --short` conferido.
9. **AC9 (falha antes, passa depois):** o `@dev` registra a saída de `npm test` com os testes novos **falhando** contra o código sem a mudança (AC1, AC2, AC4, AC5) e **passando** depois; os testes do AC3 passam antes e depois (controles).
10. **AC10 (gate de saída):** da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes; "Piso de cobertura: OK." (`src/lib/**` 93/92/92).
11. **AC11 (sem PII):** só dados sintéticos; o texto novo não ecoa nome, e-mail, CPF nem identificador; nenhum log novo.
12. **AC12 (prova em navegador, do dono):** o texto novo, a ausência da faixa "O resultado deste envio não pôde ser confirmado" e o botão de volta a "Salvar tutor"/"Salvar paciente" **não** foram vistos no navegador pelo `@dev` nem pelo `@qa`. Fica com o dono, junto da A-09, como na `LAB-FIX-013` (AC11). Pendência, não falha da story.

## Mutantes que `@dev` e `@qa` devem matar

| # | Mutação | Teste que deve cair |
|---|---|---|
| M1 | Remover o ramo novo de `getMutationErrorCopy` (volta "Confirmação pendente") | AC1 |
| M2 | Pôr o ramo novo **depois** do ambíguo (o estado de hoje) | AC1 (cadeia real com 503) |
| M3 | Decidir por `status === 503` em vez do código | AC3 (`REQUEST_FAILED` 503, `INVALID_RESPONSE` 503 e `RATE_LIMIT_UNAVAILABLE` 503 recebem o texto novo) |
| M4 | Decidir por `status >= 500` | AC3 (`DATABASE` 500, `INTERNAL` 500) |
| M5 | `===` trocado por `includes`/`startsWith`/sem diferenciar maiúsculas | AC2 (`authorization_unavailable`, `AUTHORIZATION_UNAVAILABLE_X`, `AUTHORIZATION`) |
| M6 | Incluir `RATE_LIMIT_UNAVAILABLE` no predicado (se a D2 mantiver fora) | AC2 e AC3 |
| M7 | Dar o texto novo a `TIMEOUT` e `NETWORK` | AC3 |
| M8 | Decidir pelo `error` do servidor ("autorização") | AC2 (`error` qualquer, `code` outro) |
| M9 | Tirar "nesta tentativa", "Os dados preenchidos continuam na tela" ou o pedido de aguardar do texto; ou pôr "não será duplicado" | AC1 (igualdade exata e `doesNotMatch`) |
| M10 | Em `TutorForm`, em `PacienteForm` ou em inativar (cada um sozinho): tirar `&& !isMutationRefusedBeforeWrite(result)` (a trava volta) | AC4 (um mutante por arquivo) |
| M11 | Em um dos três: aplicar a exclusão **sem** `isMutationOutcomeAmbiguous(result) &&` (libera a trava de **todos** os 5xx) | AC4 |
| M12 | Mexer no óbito (`TutorPetActions.tsx:116`) para não travar | AC6 (guardrail de fonte do `obito-error-vazio.test.ts`) |
| M13 | Mudar `isMutationOutcomeAmbiguous` para falso nos dois códigos de indisponibilidade | AC3 (a `LAB-FIX-013` e `server-error-text.test.ts` quebram) |
| M14 | Deixar o ramo antigo `:135-140` além do novo (duplicado) | AC2, guardrail do literal único (`@po`: sem ele, sobrevive a toda a suíte, medido) |
| M15 | Trocar `AUTHORIZATION_UNAVAILABLE` por `UNAUTHENTICATED` ou `FORBIDDEN` no predicado | AC2 e AC1 |
| M16 | Nas rotas, em cópia: chamar a RPC de gravação antes de `authorizeClinicalRoute` | sonda das rotas (ver Tarefa 6; o `@qa` repete) |
| M17 (`@po`) | Em `TutorForm`, em `PacienteForm` ou em inativar (cada um sozinho): `OU` lógico no lugar do `&&` da trava | AC4 e AC5 (forma exata); sobrevive ao guardrail "contém os dois nomes" |
| M18 (`@po`) | Predicado sem `!result.ok` | AC2 (`ok: true` com o código) |
| M19 (`@po`) | Lançamento manual: excluir `AUTHORIZATION_UNAVAILABLE` do ramo ambíguo de `ManualExamForm.tsx` | `lancamento-manual-mensagem-erro.test.ts` (teste existente, "LAB-FIX-006 AC3") e AC6 (diff) |
| M20 (`@po`) | Óbito ganha a exclusão na condição de trava | AC6 (guardrail novo) e `obito-error-vazio.test.ts` ("REL-FIX-035 AC4 (c)") |

Mutantes de rota (M16) só em cópia de trabalho; nenhum entra no diff (AC6).

## Tarefas (ordem TDD)

- [x] **1. Decisões do `@po`** (D1 a D6) e, se a Opção B for escolhida, reduzir a story (só remover o ramo e ajustar `frontend-safety.test.ts:391-396`).
- [x] **2. Testes primeiro (vermelhos).** Criar `web/tests/unit/cadastro-autorizacao-indisponivel.test.ts` com AC1, AC2 e AC3 (literais à mão) e os guardrails de fonte do AC4, AC5 e AC6. Rodar e registrar os vermelhos esperados (AC1, AC2, AC4, AC5) e os verdes (AC3, AC6).
- [x] **3. Biblioteca.** `client-mutation.ts`: `isMutationRefusedBeforeWrite`, ramo na frente, ramo antigo removido; comentário de `isMutationOutcomeAmbiguous` (`:95-99`) mantido e uma linha apontando o predicado novo.
- [x] **4. Formulários.** A condição de trava em `TutorForm.tsx`, `PacienteForm.tsx` e no inativar de `TutorPetActions.tsx` (AC4, AC5); nada mais nesses arquivos.
- [x] **5. Rodar** `frontend-safety`, `obito-error-vazio`, `lancamento-manual-mensagem-erro`, `server-error-text`, `mensagens-de-erro-compartilhadas` e `guardrails/ui-e-textos` sem edição (AC6, AC7).
- [x] **6. Sonda das rotas (para o registro, não entra no diff).** Repetir, em cópia fora da árvore, a prova de "503 de autorização e de cota não grava" nas duas rotas (`sm-b55/` tem o roteiro), para o Dev Agent Record.
- [x] **7. Mutantes** M1 a M16 (AC8) e **falha antes, passa depois** (AC9), registrados.
- [x] **8. Gate** (AC10): da raiz, `npm run lint`, `npm run typecheck`, `npm test`; conferir o piso de cobertura.
- [x] **9. Story.** Checkboxes, File List real, Change Log; o `@qa` registra o AC12 como pendência do dono.

## Riscos

1. **Código lido do corpo.** Se uma camada fora do repositório devolver 5xx com esse `code` depois de uma gravação, a tela diria "nada foi salvo". Mitigação: o repositório não tem tal camada; texto com "nesta tentativa"; o pior efeito é um tutor ou paciente duplicado, visível na lista. Sem idempotência isso não é desfeito pelo sistema.
2. **Liberar a trava só para este código.** A trava dos demais 5xx fica como hoje (AC3, AC4, M10/M11). É o ponto que mais exige cuidado em revisão.
3. **Dois efeitos num só predicado.** O mesmo `isMutationRefusedBeforeWrite` decide o texto e a trava; se um dia ele crescer (D2, B-101), os dois acompanham, o que é desejado.
4. **Óbito com `error` vazio.** O ramo novo daria "tente de novo" num caso em que o óbito ainda trava. O servidor real nunca manda `error` vazio para este código; o caso é sintético (REL-FIX-033/035). Aceito e fixado no AC6; se o `@po` preferir fechar, aplicar a mesma exclusão ao óbito vira decisão separada (óbito é fluxo clínico irreversível; não recomendado aqui).
5. **Acoplamento de teste ao texto.** Qualquer mudança de redação exige editar o literal escrito à mão (intencional, lição da `TEST-005`).
6. **Texto "Os dados preenchidos continuam na tela"** é verdadeiro porque a trava libera sem recarregar; se o AC4 falhar em produção, o texto vira falso. Daí o AC12 com o dono.

## Fora de escopo

- Idempotência de `create_tutor`/`create_pet` (migration, chave no payload, retorno `already_applied`): outra story, com `@data-engineer`.
- `RATE_LIMIT_UNAVAILABLE` em tutor e paciente (verificado: também 503 antes de gravar): fica para a **B-101** se o `@po` não a incluir (D2).
- Trava e texto do **óbito** (`TutorPetActions.tsx:104-135`), do lançamento manual, do `ClinicSwitcher` e de qualquer outra tela.
- Mudar `isMutationOutcomeAmbiguous`, as rotas, `server-authorization.ts`, `Retry-After`, reenvio automático ou contagem regressiva.
- Os textos dos outros ramos de `getMutationErrorCopy` ("Sessão expirada", "Acesso não autorizado", "Revise os dados informados", padrão) e a palavra "cadastro" no texto de "Confirmação pendente" quando o chamador é o inativar.
- Banco, migration, E2E.

## Não conferido

- **Navegador:** texto na tela, faixa e botão (AC12). Nenhuma execução de componente React.
- **Hospedagem** (Vercel) reexecutar sozinha um POST que já gravou: fora do repositório.
- **Produção:** nada foi feito; forçar o erro exigiria derrubar a leitura de `profiles`/`clinic_memberships`/`clinics`.
- ~~**`PATCH /api/pets/[id]` (inativar) autoriza antes de gravar:** lido, não executado.~~ **Executado pelo `@po`** (ver "Decisões do `@po`", conferência): 503 de autorização (3 origens) e de cota sem cliente service role nem `update_pet`; controle 200 com `update_pet`.
- **Cobertura atual** de `client-mutation.ts`: não medida.
- **`npm test` da suíte inteira, `lint` e `typecheck`:** não rodados nesta árvore (story só de documento). Nos testes vizinhos rodados em cópia com o protótipo (`frontend-safety`, `mensagens-de-erro-compartilhadas`, `lancamento-manual-mensagem-erro`): 41, 21 e 41 aprovados, 0 falhas. `obito-error-vazio`, `server-error-text` e `ui-e-textos` tiveram 1 falha cada **só porque a cópia tem apenas `web/` (sem `docs/`)**: os mesmos arquivos passam na árvore sem protótipo (16, 41 e 25 aprovados).
- **Protótipo** do desenho: rodado em cópia só na biblioteca; os três componentes **não** foram alterados no protótipo.
- A coluna "Executor" do plano, a ordem exata dos jobs do CI e a numeração REL-FIX-046 (indicada pelo orquestrador).

## Invariantes respeitados

1. Migrations append-only: nenhuma migration tocada. 2. Tenancy: nenhuma regra de autorização muda; a recusa continua sendo do servidor (`authorizeClinicalRoute`), e o cliente só escolhe o texto e a trava. 3. Service role: nenhuma mudança; as rotas já só a criam depois de autorizar (provado por execução acima). 4. Cron: não tocado. 5. Calculadoras: não tocadas. 6. Nada em produção. 7. Sem PII: testes sintéticos, texto sem dado do tutor ou do paciente, nenhum log novo.

## Divergências entre a linha B-55 e o código

1. **A linha trata só do texto; o formulário também trava.** O ramo ambíguo não só mostra "Confirmação pendente": desliga o botão, mostra a faixa e exige recarga. Escolher "mostrar o texto próprio" sem a trava deixa a tela contraditória (Opção C). Isso muda a estimativa (0,25 d para 0,4 d).
2. **`RATE_LIMIT_UNAVAILABLE` tem o mesmo problema** nas duas rotas (`pets/route.ts:48-53`, `tutores/route.ts:74-79`, 503 antes de gravar, executado) e não está na linha. Não incluído por padrão; D2.
3. **Há um terceiro chamador afetado:** o inativar paciente (`TutorPetActions.tsx:181`), que a linha não cita. O óbito não é afetado na prática.
4. **O texto antigo diz "cadastro"** ("O cadastro foi bloqueado…"), o que não serve ao inativar; o texto proposto não usa a palavra.
5. **Linhas do plano conferem** (`client-mutation.ts:135-140`, `:113-119`, `:95-99`; `server-api-response.ts:36-39`; `pets/route.ts:36-37`; `tutores/route.ts:62-63`). A linha "Executor" cita `@sm @po @dev @qa`; está certa.
6. **"Depende da B-38":** a `LAB-FIX-013` está Done e mesclada; a dependência está satisfeita.

## Decisões abertas para o `@po` (propostas do `@sm`; decididas em "Decisões do `@po`", que prevalece)

- **D1 — Opção e texto.** A (recomendada), B (só remover o ramo morto) ou C (não recomendada)? Se A: o texto proposto, ou a alternativa curta (`Nada foi salvo nesta tentativa. Aguarde um pouco e tente de novo.`), ou outro? O título "Autorização temporariamente indisponível" fica?
- **D2 — `RATE_LIMIT_UNAVAILABLE`.** Incluir já (mesma lógica, mesmo predicado, texto próprio "o sistema não conseguiu verificar o limite de operações agora"; +0,1 d) ou abrir a **B-101**? O `@sm` recomenda **B-101**, para esta story ficar no que a B-55 diz.
- **D3 — Inativar paciente.** Incluir o ajuste de trava e texto (recomendado, AC5) ou tirar o inativar da `getMutationErrorCopy` nova? Sem o ajuste, a tela do inativar contradiz o texto.
- **D4 — Óbito com `error` vazio.** Aceitar o resíduo do Risco 4 (recomendado) ou estender a exclusão ao óbito?
- **D5 — Estimativa.** 0,4 d (recomendado, Opção A) em vez dos 0,25 d da linha?
- **D6 — Decidir por código exato ou por código mais 503.** O `@sm` recomenda só código (igual à `LAB-FIX-013`); exigir 503 também fecharia o caso de um 500 com esse código forjado, ao custo de divergir daquela regra.

## Estimativa

0,4 d com a Opção A (testes 0,15, biblioteca 0,05, três componentes 0,1, mutantes e gate 0,1). Opção C: 0,25 d. Opção B: 0,1 d.

## Texto proposto para o plano (`docs/plano-conclusao-2026-12.md`) (versão do `@sm`; substituída pela versão do `@po`, no fim)

O plano não é tocado nesta story pelo `@sm`. Se a D2 abrir a B-101, a linha nova seria:

| B-101 | Cadastro de tutor e de paciente, `RATE_LIMIT_UNAVAILABLE` (503) também cai em "Confirmação pendente" e trava o formulário, embora as duas rotas respondam antes de gravar (`pets/route.ts:48-53`, `tutores/route.ts:74-79`; executado na `REL-FIX-046`). Estender `isMutationRefusedBeforeWrite` e dar texto próprio ("o sistema não conseguiu verificar o limite de operações agora"), sem copiar o fecho "não será duplicado" (as rotas não têm idempotência). Origem: `REL-FIX-046` (D2) | `@sm` `@po` `@dev` `@qa` | B-55 | 0,15 d | Teste com `status: 503` real pela cadeia `requestJsonMutation` para tutor e paciente; os outros ambíguos mantêm "Confirmação pendente"; `lint`, `typecheck` e `test` verdes |

## File List (prevista)

| Arquivo | Mudança |
|---|---|
| `web/src/lib/client-mutation.ts` | `isMutationRefusedBeforeWrite`; ramo novo antes do ambíguo; ramo antigo removido |
| `web/src/app/lab/tutores/novo/TutorForm.tsx` | condição de trava (`:83`) |
| `web/src/app/lab/pacientes/novo/PacienteForm.tsx` | condição de trava (`:129`) |
| `web/src/app/lab/tutores/[id]/TutorPetActions.tsx` | condição de trava do **inativar** (`:171`); óbito intocado |
| `web/tests/unit/cadastro-autorizacao-indisponivel.test.ts` | **novo** (AC1 a AC6) |
| `web/tests/unit/frontend-safety.test.ts` | **não muda** (`@po`: com o texto da D1, 41 aprovados e 0 falhas, medido em cópia) |
| `docs/stories/REL-FIX-046.autorizacao-indisponivel-no-cadastro-de-tutor-e-paciente.md` | checkboxes, File List real, Dev Agent Record, Change Log |

Não tocam o diff: rotas, `server-authorization.ts`, `ManualExamForm.tsx`, `manual-entry-input.ts`, `supabase/`, E2E, `docs/plano-conclusao-2026-12.md` (o orquestrador).

## Validação do `@sm` (`story-draft-checklist`)

| Seção | Resultado | Nota |
|---|---|---|
| 1. Objetivo e contexto | OK | Problema em linguagem simples e no código com arquivo:linha; dependência B-38 Done; 6 divergências com a linha |
| 2. Orientação técnica | OK | Três opções com custo; predicado, ordem dos ramos, três pontos de trava, texto exato; limites declarados |
| 3. Referências | OK | Linhas do código, da `LAB-FIX-013` (análise de outra camada) e dos testes vizinhos |
| 4. Autocontida | OK | Tabela do estado medido, prova de autorização antes de gravar e de falta de idempotência, outros chamadores, não conferido |
| 5. Testes | OK | AC1 a AC12 testáveis; 16 mutantes; ordem TDD; guardrail de fonte para o que não roda em DOM; AC12 do dono |
| 6. CodeRabbit | N/A | Sem seção de CodeRabbit nas stories deste projeto |

Resultado: **GO para o `@po`**, com D1 a D6 abertas. Olhar primeiro a divergência 1 (a trava do formulário) e a D1 (Opção A, B ou C).

## Decisões do `@po`

**Validação de 2026-12-08 (Pax).** Esta seção prevalece sobre o resto do documento. Evidências fora da árvore, não versionadas: `po-b55/` do rascunho da sessão (`saida-rotas-po.txt`, `saida-repro-po.txt`, `saida-mutantes-po.txt`, cópia `git archive HEAD` com o protótipo da Opção A e o teste proposto `po-proposta-b55.test.ts`). Node v22, `node --experimental-strip-types --test`.

### Checklist de 10 pontos

| # | Ponto | Nota | Observação |
|---|---|---|---|
| 1 | Título | 1 | Diz o efeito para a pessoa (nada salvo, tentar de novo) |
| 2 | Descrição | 1 | Linguagem simples mais arquivo:linha; os três problemas (dúvida falsa, trava, tela contraditória) conferem com o código |
| 3 | ACs testáveis | 0,5 | AC4 fraco ("contém os dois nomes"): o mutante com `OU` no lugar do `&&` sobrevive (medido). Corrigido abaixo (forma exata); M14 sobrevivia a tudo, fechado com guardrail do literal único |
| 4 | Escopo | 1 | Óbito, lançamento manual, rotas, `isMutationOutcomeAmbiguous` e banco fora; cota declarada (D2) |
| 5 | Dependências | 1 | B-38 Done (`LAB-FIX-013`, mesclada em `b5579ad`), conferido no plano e na story |
| 6 | Estimativa | 1 | 0,4 d coerente com 1 função, 3 condições, 1 arquivo de teste e 20 mutantes |
| 7 | Valor | 1 | Evita procura falsa na lista e perda do que foi digitado numa falha passageira |
| 8 | Riscos | 1 | Código lido do corpo, trava só para um código, óbito com `error` vazio: todos declarados |
| 9 | Critério de pronto | 1 | AC9 (vermelho antes, verde depois), AC10 (gate), AC12 (navegador com o dono) |
| 10 | Alinhamento com o plano | 0,5 | A linha B-55 não cita a trava nem o inativar; a estimativa muda. Linha corrigida abaixo |

**Nota: 9/10. GO.** Status: **Ready**.

### Conferência por execução (refeita pelo `@po`)

1. **Texto de hoje.** Cadeia real `requestJsonMutation` (`fetch` falso, 503, corpo `{ ok: false, error: 'Não foi possível validar a autorização', code: 'AUTHORIZATION_UNAVAILABLE' }`) e `getMutationErrorCopy`: tutor e paciente leem "Confirmação pendente · Não foi possível confirmar se o cadastro foi concluído. Confira a lista de tutores (pacientes) antes de iniciar outra tentativa.", com `isMutationOutcomeAmbiguous` verdadeiro (trava). Igual para 503 `RATE_LIMIT_UNAVAILABLE`. Confere com a tabela do `@sm`.
2. **Rotas não gravam num 503 de autorização nem de cota.** Harness de `iter003-tutores-pets-routes.test.ts` em cópia: erro injetado em `profiles`, `clinic_memberships` e `clinics` para `POST /api/tutores`, `POST /api/pets` **e `PATCH /api/pets/[id]` (inativar, que o `@sm` só tinha lido)**: 9 de 9 respondem 503 `AUTHORIZATION_UNAVAILABLE` com `error` "Não foi possível validar a autorização" (não vazio), zero cliente service role, zero RPC de gravação. Cota indisponível: 3 de 3 respondem 503 `RATE_LIMIT_UNAVAILABLE` sem gravar. Controles: 201 `create_tutor`, 201 `create_pet`, 200 `update_pet`.
3. **Sem idempotência.** Dois `POST` iguais: 201/201 e duas gravações com argumentos idênticos, em tutor e em paciente. Confere: o fecho "não será duplicado" não pode ser copiado.
4. **Efeito da trava** (leitura; não há teste de DOM): com o resultado ambíguo, `releaseSubmission = false` e `setRequiresVerification(true)` deixam o botão desligado, a faixa "O resultado deste envio não pôde ser confirmado" e o rótulo "Confira a lista antes de reenviar" até recarregar a página. Os campos não são controlados nem limpos (nenhum `reset`), então, ao liberar, o que foi digitado fica na tela. No inativar, o modal só fecha no sucesso e o campo de confirmação do nome fica preenchido.
5. **Protótipo da Opção A em cópia** (biblioteca **e** os três componentes, que o `@sm` não tinha alterado): teste proposto vermelho na base (AC1, AC2, AC4, AC5) e verde no protótipo; `frontend-safety` 41/0, `obito-error-vazio` 16/0, `lancamento-manual-mensagem-erro` 41/0, `server-error-text` 41/0, `mensagens-de-erro-compartilhadas` 21/0, `guardrails/ui-e-textos` 25/0, sem editar nenhum deles.

### Mutantes do `@po` contra a Opção A (20, cada um desfeito antes do próximo, cópia limpa conferida)

| Mutante | Resultado | Quem mata |
|---|---|---|
| Predicado por prefixo (`startsWith('AUTHORIZATION')`) | morto | AC2 |
| Predicado por `includes` | morto | AC2 |
| Predicado sem diferenciar maiúsculas | morto | AC2, AC3 |
| Predicado por `status === 503` | morto | AC2, AC3, `frontend-safety`, `obito-error-vazio` |
| Predicado por `status >= 500` | morto | AC2, AC3, `frontend-safety`, `obito-error-vazio` |
| Predicado sem `!result.ok` | morto | AC2 (só pelo caso `ok: true`) |
| Predicado pelo `error` ("autoriza") | morto | AC2, AC3, `frontend-safety` |
| Predicado incluindo `RATE_LIMIT_UNAVAILABLE` | morto | AC2, AC3, `obito-error-vazio` |
| Ramo novo depois do ambíguo | morto | AC1, AC2 |
| Trava do tutor sem o `&&` (só `!isMutationRefusedBeforeWrite`) | morto | AC4, `ui-e-textos` |
| Trava do tutor com `OU` no lugar do `&&` | morto **só pela forma exata**; sobrevive ao guardrail "contém os dois nomes" | AC4 corrigido |
| Trava do paciente sem a exclusão | morto | AC4 |
| Trava do paciente com `OU` no lugar do `&&` | morto **só pela forma exata** | AC4 corrigido |
| Inativar sem a exclusão | morto | AC5 |
| Inativar sem o `&&` | morto | AC5 |
| Óbito ganha a exclusão | morto | AC6 novo, `obito-error-vazio` ("REL-FIX-035 AC4 (c)") |
| Lançamento manual afetado (exclui o código do ramo ambíguo de `ManualExamForm`) | morto | `lancamento-manual-mensagem-erro` ("LAB-FIX-006 AC3") |
| `isMutationOutcomeAmbiguous` falso para o código | morto | AC3, `lancamento-manual-mensagem-erro` ("LAB-FIX-013 AC4"), `server-error-text` |
| Texto sem "nesta tentativa" | morto | AC1, AC2 |
| Ramo antigo mantido além do novo | **sobrevive a toda a suíte** (código morto) | guardrail do literal único, acrescentado ao AC2 |

### Divergências 1 a 5 do `@sm`

1. **Confere.** A trava segue `isMutationOutcomeAmbiguous` nos três pontos (`TutorForm.tsx:83`, `PacienteForm.tsx:129`, `TutorPetActions.tsx:171`); só o texto deixaria a tela contraditória.
2. **Confere, por execução**, em tutor, paciente e também no inativar (`PATCH`): 503 `RATE_LIMIT_UNAVAILABLE` antes de gravar.
3. **Confere.** Quatro chamadas de `getMutationErrorCopy` em três arquivos; o inativar é afetado. O óbito só chega lá com `error` vazio, e o servidor real sempre manda texto para este código (medido: "Não foi possível validar a autorização").
4. **Confere.** "O cadastro foi bloqueado…" não serve ao inativar.
5. **Confere.** `client-mutation.ts:95-99`, `:113-119`, `:135-140`; `server-api-response.ts:36-39`; `pets/route.ts:36-37`; `tutores/route.ts:62-63`; Executor `@sm @po @dev @qa`.

### D1 a D6

- **D1 — Opção A, com o texto proposto pelo `@sm`, sem mudança.** Título `Autorização temporariamente indisponível`; mensagem `Nada foi salvo nesta tentativa: sua permissão não pôde ser confirmada agora. Os dados preenchidos continuam na tela. Aguarde um pouco e tente de novo.` Motivo: cada frase é garantida pelo código medido. "Nada foi salvo nesta tentativa" vale para as três rotas (9 de 9 sem gravação); "Os dados preenchidos continuam na tela" vale porque a trava libera sem recarregar e os campos não são limpos (AC4, AC5); "agora" e "aguarde" dizem que é passageiro sem prometer prazo; não promete "não será duplicado" (não há idempotência) nem cita código técnico. Mantém a regex de `frontend-safety.test.ts:395`. A alternativa curta perde a informação que mais tranquiliza (os dados continuam); a B só remove código morto e deixa a dúvida falsa e a perda do digitado; a C deixa a tela contraditória.
- **D2 — `RATE_LIMIT_UNAVAILABLE` fora; abrir a B-101.** Motivo: o defeito é real (executado nas três rotas), mas o texto da D1 fala de permissão e não serve para a cota; incluir pediria um segundo texto e outra decisão, fora da linha B-55. A B-101 estende o mesmo predicado depois desta story.
- **D3 — Inativar incluído (AC5).** Motivo: com o ramo novo na frente, o inativar passaria a ler "tente de novo" com o modal travado; a rota `PATCH` recusa antes de gravar (executado).
- **D4 — Aceitar o resíduo do óbito; o óbito não muda.** Conferido: o handler do óbito fica com condição e escolha de `copy` idênticas (AC6, agora com guardrail novo), e o óbito **não ganha texto próprio**, como decidiu o dono na `REL-FIX-035` ("sem textos próprios no óbito; os avisos gerais ficam como estão"). O único efeito possível é no aviso geral, e só com `error` vazio, que nenhuma rota manda para este código (medido). Estender a exclusão ao óbito contrariaria essa decisão e mexeria num fluxo irreversível.
- **D5 — 0,4 d.** Os guardrails a mais do `@po` (forma exata, literal único, óbito) cabem nos 0,15 d de testes.
- **D6 — Só o código exato, sem exigir 503.** Motivo: é a regra da `LAB-FIX-013` (`manual-entry-input.ts:173`) e do resto de `getMutationErrorCopy`; nenhuma rota do repositório emite este código com 500, e exigir 503 criaria duas regras para o mesmo código. O risco de camada externa fica no Risco 1.

### Mudanças feitas pelo `@po` nesta story

- Status Ready; estimativa 0,4 d no cabeçalho.
- AC2: guardrail do literal `'AUTHORIZATION_UNAVAILABLE'` único em `client-mutation.ts` (mata o M14).
- AC4: forma exata da condição em vez de "contém os dois nomes"; contagem de `releaseSubmission = false`.
- AC5: forma exata, com parênteses, só no corpo de `handleExcluirPet`.
- AC6: guardrail novo da condição do óbito e da ausência do predicado novo no `handleRegistrarObito`.
- Mutantes M17 a M20 acrescentados; M14 passa a ter teste.
- "Não conferido": o `PATCH` do inativar foi executado.
- File List: `frontend-safety.test.ts` não muda (medido).

## Texto proposto para o plano (versão do `@po`)

Substitui a seção do `@sm`. Seis colunas, sete barras. O orquestrador aplica; o `@po` não edita o plano.

**Linha B-55 corrigida** (trava, inativar, estimativa e pronto quando):

| B-55 | Cadastro de tutor e de paciente (e inativar paciente), `AUTHORIZATION_UNAVAILABLE` (503) cai em "Confirmação pendente" e trava o formulário, embora as rotas recusem antes de gravar: o ramo próprio de `getMutationErrorCopy` (`web/src/lib/client-mutation.ts:135-140`) fica atrás do ramo ambíguo (`:113-119`), e a trava (`TutorForm.tsx:83`, `PacienteForm.tsx:129`, inativar em `TutorPetActions.tsx:171`) segue o mesmo ramo. Story `REL-FIX-046` (GO 9/10 do `@po`): predicado `isMutationRefusedBeforeWrite` por código exato, ramo na frente com o texto "Nada foi salvo nesta tentativa: …", trava liberada só para esse código; `isMutationOutcomeAmbiguous`, rotas, óbito e lançamento manual intocados. As rotas não têm idempotência (dois POST, dois registros; executado), então sem o fecho "não será duplicado". Achado do `@po` na validação da `LAB-FIX-013` | `@sm` `@po` `@dev` `@qa` | B-38 | 0,4 d | Teste com `status: 503` real pela cadeia `requestJsonMutation` para tutor e paciente com o texto novo exato; os outros casos ambíguos mantêm "Confirmação pendente"; guardrail de fonte da trava na forma exata nos três pontos e do óbito intocado; `lint`, `typecheck` e `test` verdes |

**Linha nova B-101:**

| B-101 | Cadastro de tutor e de paciente e inativar paciente, `RATE_LIMIT_UNAVAILABLE` (503) também cai em "Confirmação pendente" e trava o formulário, embora as três rotas respondam antes de gravar (`pets/route.ts:48-53`, `tutores/route.ts:74-79` e `PATCH /api/pets/[id]`; executado na validação da `REL-FIX-046`). Estender `isMutationRefusedBeforeWrite` e dar texto próprio de cota (sugestão: "o sistema não conseguiu verificar o limite de operações agora"), sem o fecho "não será duplicado" (as rotas não têm idempotência). Origem: `REL-FIX-046` (D2) | `@sm` `@po` `@dev` `@qa` | B-55 | 0,15 d | Teste com `status: 503` real pela cadeia `requestJsonMutation` para tutor e paciente; os outros ambíguos mantêm "Confirmação pendente"; trava liberada só para os dois códigos; `lint`, `typecheck` e `test` verdes |

## Dev Agent Record

**Agente:** `@dev` (Dex) · **Data:** 2026-12-08 · **Modo:** YOLO com TDD · **Árvore:** worktree `wt-b55`, branch `local/b55`, sobre `main` `fea3791` · Node v22.23.5. Evidências fora da árvore, não versionadas: `dev-b55/` do rascunho da sessão (saídas, cópia de trabalho `dev-b55/copy`, roteiro `dev-b55/bin/mut.py`).

### Commits

| Hash | Mensagem |
|---|---|
| `62bedad` | `test(cadastro): …` testes da story, vermelhos na base |
| `71ae535` | `fix(cadastro): …` predicado, ramo na frente, ramo antigo removido, três travas |
| (este) | `docs(story): REL-FIX-046 implementada, aguardando gate do @qa` |

### Implementação

- `client-mutation.ts`: `isMutationRefusedBeforeWrite(result)` = `!result.ok && result.code === 'AUTHORIZATION_UNAVAILABLE'` (código exato, sem `status` nem `error`; D6). Em `getMutationErrorCopy` é o primeiro ramo, com o texto da D1, literal. O ramo antigo (`'O cadastro foi bloqueado …'`) saiu. `isMutationOutcomeAmbiguous` sem mudança de código; o comentário dela ganhou uma linha apontando o predicado novo (Tarefa 3).
- `TutorForm.tsx` e `PacienteForm.tsx`: `if (isMutationOutcomeAmbiguous(result) && !isMutationRefusedBeforeWrite(result)) {` e o import do predicado; nada mais.
- `TutorPetActions.tsx`: só o `handleExcluirPet` (inativar) passa a `if ((isMutationOutcomeAmbiguous(result) && !isMutationRefusedBeforeWrite(result)) || result.code === 'STATE_CONFLICT') {`, mais o import. `handleRegistrarObito` (óbito) intocado (D4).
- Teste novo `web/tests/unit/cadastro-autorizacao-indisponivel.test.ts`, 8 testes: AC1; AC2 (comportamento) e AC2 (literal único, dentro do predicado, forma exata); AC3 (cadeia real com 11 casos ambíguos, controles) e AC3 (`isMutationOutcomeAmbiguous` igual, inclusive verdadeiro para `AUTHORIZATION_UNAVAILABLE` 503); AC4; AC5; AC6. Literais escritos à mão. O predicado é lido pelo namespace do módulo para o arquivo carregar na base e os controles rodarem antes da implementação (com a função ausente, os testes que a usam falham por `typeof !== 'function'`).

### AC9: vermelho antes, verde depois

- **Base** (`fea3791`, sem o teste novo): `npm test` 1976 testes, 1976 aprovados, 0 falhas, "Piso de cobertura: OK.".
- **Vermelho** (teste novo contra o código da base, em cópia): `npm test` 1984 testes, 1979 aprovados, **5 falhas**, exatamente AC1, AC2 (comportamento), AC2 (literal único no predicado), AC4 e AC5 (motivo: título "Confirmação pendente" no lugar do novo; predicado ausente; forma da trava ausente). AC3 (2 testes) e AC6 passaram: controles.
- **Verde** (`71ae535`): o arquivo novo 8/8; vizinhos sem edição: `frontend-safety` 41/0, `obito-error-vazio` 16/0, `lancamento-manual-mensagem-erro` 41/0, `server-error-text` 41/0, `mensagens-de-erro-compartilhadas` 21/0, `guardrails/ui-e-textos` 25/0 (AC6, AC7; `frontend-safety.test.ts` não mudou).

### Sonda das rotas (Tarefa 6; não entra no diff)

Roteiro do `@po` (`po-probe-b55`) rodado na cópia com o código implementado: `POST /api/tutores`, `POST /api/pets` e `PATCH /api/pets/[id]`, com erro injetado em `profiles`, `clinic_memberships` e `clinics`: 9 de 9 respondem 503 `AUTHORIZATION_UNAVAILABLE` ("Não foi possível validar a autorização"), zero cliente service role, zero RPC de gravação. Cota indisponível: 3 de 3 respondem 503 `RATE_LIMIT_UNAVAILABLE` sem gravar. Controles 201/201/200 com `create_tutor`, `create_pet`, `update_pet`. Sem idempotência: dois `POST` iguais, 201/201 e duas gravações, em tutor e em paciente.

### AC8: mutantes (cópia fora da árvore, um por vez, restaurada com `git checkout` e `git status --short` limpo após cada um)

Suíte por mutante: o arquivo novo, `frontend-safety`, `obito-error-vazio`, `lancamento-manual-mensagem-erro`, `server-error-text`, `mensagens-de-erro-compartilhadas`, `guardrails/ui-e-textos`, `iter003-tutores-pets-routes` e a sonda das rotas (215 testes). Coluna "falhas" = falhas/testes.

| # | Mutação | Resultado | Falhas | Quem mata |
|---|---|---|---|---|
| M1 | Sem o ramo novo | morto | 3/215 | AC1, AC2, `frontend-safety` |
| M2 | Ramo novo depois do ambíguo | morto | 2/215 | AC1, AC2 |
| M3 | Predicado por `status === 503` | morto | 5/215 | AC2, AC2 literal, AC3, `frontend-safety`, `obito-error-vazio` |
| M4 | Predicado por `status >= 500` | morto | 5/215 | idem M3 |
| M5 | `includes` / `startsWith` / sem caixa (3 mutantes) | mortos | 3/215 cada | AC2, AC2 literal, AC3 |
| M6 | Predicado inclui `RATE_LIMIT_UNAVAILABLE` | morto | 4/215 | AC2, AC2 literal, AC3, `obito-error-vazio` |
| M7 | Predicado inclui `TIMEOUT` e `NETWORK` | morto | 3/215 | AC2 literal, AC3, `frontend-safety` |
| M8 | Predicado pelo `error` ("autoriza") | morto | 4/215 | AC2, AC2 literal, AC3, `frontend-safety` |
| M9 | Sem "nesta tentativa" / sem "Os dados preenchidos continuam na tela" / sem "Aguarde um pouco" / com "não será duplicado" (4 mutantes) | mortos | 2/215 cada | AC1, AC2 |
| M10 | Trava sem a exclusão: tutor / paciente / inativar (3 mutantes) | mortos | 1/215 cada | AC4 (tutor, paciente), AC5 (inativar) |
| M11 | Trava só com `!isMutationRefusedBeforeWrite`: tutor / paciente / inativar | mortos | 2, 2, 1/215 | AC4 e `ui-e-textos`; AC5 |
| M12 | Óbito deixa de travar nos ambíguos | morto | 1/215 | AC6 |
| M13 | `isMutationOutcomeAmbiguous` falso para os dois códigos de indisponibilidade | morto | 6/215 | AC3 (2), `obito-error-vazio`, `lancamento-manual-mensagem-erro` (LAB-FIX-013 AC4, 2), `server-error-text` |
| M14 | Ramo antigo mantido além do novo | morto | 1/215 | AC2 literal único |
| M15 | Predicado por `UNAUTHENTICATED` / `FORBIDDEN` (2 mutantes) | mortos | 5/215 cada | AC1, AC2, AC2 literal, `frontend-safety`, `obito-error-vazio` |
| M16 | RPC de gravação antes de `authorizeClinicalRoute`: `POST tutores` / `POST pets` / `PATCH pets/[id]` (3 mutantes, só na cópia) | mortos | 10, 13, 11/215 | `iter003-tutores-pets-routes` e a sonda |
| M17 | `OU` no lugar do `&&`: tutor / paciente / inativar | mortos | 1/215 cada | AC4 (tutor, paciente), AC5 (inativar) |
| M18 | Predicado sem `!result.ok` | morto | 2/215 | AC2 (`ok: true`), AC2 literal |
| M19 | `ManualExamForm` exclui o código do ramo ambíguo | morto | 1/215 | `lancamento-manual-mensagem-erro` (LAB-FIX-006 AC3) |
| M20 | Óbito ganha a exclusão | morto | 2/215 | AC6, `obito-error-vazio` (REL-FIX-035 AC4 (c)) |

36 mutantes (M1 a M20 com as variantes), **36 mortos, 0 sobreviventes**; nenhum precisou de reforço nem de declaração de equivalência.

### AC10: gate local (raiz do worktree, depois de `71ae535`)

- `npm run lint`: verde. `npm run typecheck`: verde.
- `npm test`: **1984 testes, 1984 aprovados, 0 falhas** (base 1976; +8 do arquivo novo). "**Piso de cobertura: OK.**"
  - `src/lib/**`: linhas 94,93% (piso 93), branches 94,36% (92), funções 95,03% (92); base 94,92/94,35/95,02.
  - `src/app/api/**`: 93,92% / 91,65% / 95,12% (pisos 91/84/94), igual à base.
  - `client-mutation.ts`: 96,36% linhas, 95,83% branches, 100% funções (base 96,08/95,35/100); linhas não cobertas 55-60, as mesmas de antes.
- `npm run check:migrations`: PASS (45 arquivos ativos).
- `git diff origin/main -- web/src`: só `client-mutation.ts`, `TutorForm.tsx`, `PacienteForm.tsx`, `TutorPetActions.tsx`. `.github/` e `supabase/` sem diff; `web/tests/e2e/`, rotas, `ManualExamForm.tsx`, `manual-entry-input.ts`, `server-authorization.ts`, `server-api-response.ts` e `coverage-floor.json` intocados (AC6).
- Caracteres invisíveis literais (categorias Unicode Cf, Cc fora de `\n`/`\t`, Zl, Zp e espaços diferentes do comum) nos arquivos do diff: 0, conferido por script.

### AC11 e AC12

- Só dados sintéticos; o texto novo não ecoa nome, e-mail, CPF nem identificador; nenhum log novo; nenhum service role novo.
- AC12 (texto na tela, faixa ausente, botão de volta a "Salvar tutor"/"Salvar paciente"): **não** visto em navegador pelo `@dev`. Pendência do dono.

### Decisões e desvios

- [AUTO-DECISION] Guardrail do literal único (AC2) → além de contar 1 ocorrência, exige que ela esteja no corpo de `isMutationRefusedBeforeWrite` na forma exata (motivo: o AC2 diz "no predicado"; na base o literal já aparecia uma vez, no ramo antigo, e só a contagem passaria na base).
- [AUTO-DECISION] Guardrails do AC5 e do AC6 também prendem `setRequiresVerification(true)` e `router.refresh()` logo após `releaseMutation = false` (motivo: é o corpo da trava que o AC5 descreve; sem custo para o óbito, que não muda).
- AC3 vai além da lista mínima: inclui `authorization_unavailable` 503, `AUTHORIZATION_UNAVAILABLE_X` 503 e `AUTHORIZATION` 503 pela cadeia real (itens da "Opção A", ponto 3).
- Tarefa 7 pedia M1 a M16; foram rodados M1 a M20 (os do `@po` incluídos).
- Nenhum teste existente editado, pulado ou afrouxado.

### File List (real)

| Arquivo | Mudança |
|---|---|
| `web/src/lib/client-mutation.ts` | `isMutationRefusedBeforeWrite`; ramo novo antes do ambíguo; ramo antigo removido; uma linha no comentário de `isMutationOutcomeAmbiguous` |
| `web/src/app/lab/tutores/novo/TutorForm.tsx` | import e condição de trava |
| `web/src/app/lab/pacientes/novo/PacienteForm.tsx` | import e condição de trava |
| `web/src/app/lab/tutores/[id]/TutorPetActions.tsx` | import e condição de trava do inativar; óbito intocado |
| `web/tests/unit/cadastro-autorizacao-indisponivel.test.ts` | novo (AC1 a AC6, 8 testes) |
| `docs/stories/REL-FIX-046.autorizacao-indisponivel-no-cadastro-de-tutor-e-paciente.md` | Status, tarefas, Dev Agent Record, Change Log |

## Change Log

| Data | Autor | Mudança |
|---|---|---|
| 2026-12-08 | `@sm` (River) | Rascunho (Draft) a partir da linha B-55 do plano e do achado do `@po` na `LAB-FIX-013`. Reprodução por execução da cadeia real, prova por leitura e execução de que as rotas autorizam antes de gravar e não têm idempotência, protótipo do desenho em cópia fora da árvore. Aguarda `@po`. |
| 2026-12-08 | `@po` (Pax) | Validada: GO 9/10, Status Ready. Conferência por execução (texto de hoje, 3 rotas incluindo o `PATCH` do inativar sem gravação num 503 de autorização ou de cota, falta de idempotência, protótipo da Opção A com os três componentes). 20 mutantes próprios; AC2, AC4, AC5 e AC6 endurecidos (forma exata da trava, literal único, óbito preso); M17 a M20. D1 a D6 decididas (A com o texto do `@sm`; B-101 aberta). Texto do plano: B-55 corrigida e B-101 nova. |
| 2026-12-08 | `@dev` (Dex) | Implementada (Opção A, D1 a D6). TDD: 5 vermelhos na base (AC1, AC2 x2, AC4, AC5), verdes depois; 36 mutantes (M1 a M20 com variantes) mortos; gate local: lint, typecheck, `npm test` 1984/1984, piso de cobertura OK, migrations PASS. Status Ready for Review; AC12 com o dono. |
| 2026-12-08 | 1.0 | PR #111 mesclado (`47b1831`); CI do PR: run `47985543487` (`pull_request`, cabeça `c34ff22`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2038 testes, `src/lib/**` 94.93%, 94.37% e 95.03% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.64% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 193 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `47986351312` (`push`, `47b1831`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 2038 testes, "Piso de cobertura: OK."; Vercel no commit: *Deployment rate limited — retry in 24 hours* (04:24 UTC), sem publicação; **produção segue em `6e867d3`, sem esta mudança de texto e de trava do cadastro nem a mudança de log do PR #109**; o preview do PR #111 publicou às 04:18. Plano atualizado (B-55 Concluída; linha nova B-101); anotação de fechamento no gate da LAB-FIX-013. Status: Done | orquestrador (@devops) |

## QA Results

### Review Date: 2026-12-08

### Reviewed By: Quinn (`@qa`)

Gate independente na cabeça `74bfbc1` contra a base `7992d4f` (story validada). Tudo em cópia fora da árvore, em `/tmp/claude-0/s/933048846366/scratchpad/qa-b55/` (roteiros, sonda e saídas próprios). A árvore do worktree não foi mutada.

- **Escopo:** em `web/src` só os 4 arquivos da File List; rotas, `ManualExamForm`, `manual-entry-input.ts`, `server-authorization.ts`, `server-api-response.ts`, `.github/`, `supabase/`, E2E e `coverage-floor.json` intocados; em `web/tests` só o arquivo novo (nenhum teste removido ou mudado). O óbito ficou idêntico e sem texto próprio (decisão do dono). Nenhum caractere invisível literal nem PII.
- **As rotas não gravam:** sonda própria com os handlers reais: erro em `profiles`, `clinic_memberships` e `clinics` nas três rotas (`POST /api/tutores`, `POST /api/pets`, `PATCH /api/pets/[id]`) dá 9 de 9 respostas 503 `AUTHORIZATION_UNAVAILABLE` sem cliente service role nem gravação; a resposta real, pela cadeia `requestJsonMutation`, dá o texto novo e não trava. "Nada foi salvo nesta tentativa" é verdadeiro. Cota indisponível continua em "Confirmação pendente" (B-101).
- **Vermelho e verde:** com o código da base, 5 falhas em 1984 (AC1, AC2 x2, AC4, AC5), controles AC3 e AC6 verdes; na cabeça, 1984/1984.
- **Ataque:** os 34 mutantes da story (M1 a M20 com variantes) morrem. 21 próprios: 14 mortos; 7 passam a suíte inteira, `lint` e `typecheck`, todos com código acrescentado de propósito: 5 só com escrita ofuscada (`!true`, `!false`, sombra local, apelido no import; as formas simples morrem), Q15 (inativar fecha o modal na recusa, TEST-RF46-02) e Q19 (lançamento manual, protegido pelo diff, INFO-RF46-03).
- **Gate local (raiz do worktree):** `lint` 0, `typecheck` 0, `npm test` 1984/1984 (`src/lib/**` 94.93/94.36/95.03; `src/app/api/**` 93.92/91.65/95.12; `client-mutation.ts` 96.36/95.83/100; "Piso de cobertura: OK."), `check:migrations` PASS.
- **Desvios do `@dev`:** aceitos (literal dentro do predicado, `setRequiresVerification(true)` e `router.refresh()` presos no AC5 e no AC6, três casos a mais no AC3, predicado lido pelo namespace).
- **Achados:** TEST-RF46-01 e TEST-RF46-02 (low), INFO-RF46-03, INFO-RF46-04 (redação, para o dono), DOC-RF46-01. Condições: COND-RF46-01 (CI do PR verde na cabeça mesclada) e COND-RF46-02 (AC12 no navegador com o dono, junto da A-09; não bloqueia o merge).
- `[AUTO-DECISION]` Status não alterado (Ready for Review) → a missão proíbe marcar Done (motivo: instrução explícita); o orquestrador põe Done depois do merge.

### Gate Status

Gate: PASS → docs/qa/gates/REL-FIX-046-autorizacao-indisponivel-no-cadastro-de-tutor-e-paciente.yml
