# REL-FIX-021 — Mensagens de erro compartilhadas (`web/src/lib/**`) com acento (parte 1 da B-59)

**Status:** Done (2026-12-07; mesclada pelo PR #84, merge `adf4b02`; gate do `@qa` PASS; CI do PR: run `47821965864` (`pull_request`, cabeça `a5b081a`, tentativa 1): 12 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 1334 testes, `src/lib/**` 94.30%, 93.95% e 94.15% contra o piso 93/92/92 e `src/app/api/**` 92.45%, 87.22% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 188 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** correção de mensagem (SDC) · **Data:** 2026-12-07 · **Validação:** GO 9/10 do `@po` (2026-12-07; ver "Validação do @po" e "Decisões do @po")
**Origem:** item **B-59** de `docs/plano-conclusao-2026-12.md:119` ("Mensagens sem acento fora da `results-local` (origem: D6 da `REL-FIX-019`). (1) Compartilhadas, que chegam a várias telas: `authorizationFailureJson` ..., as classes de `web/src/lib/api-validation.ts` ..., a chave de envio (`web/src/lib/lab/lab-submission.ts:26`) e a validação do resultado local (`web/src/lib/lab/local-extraction/reviewed-result.ts` ...); (2) os mesmos textos nas rotas vizinhas ... e `web/src/lib/lab/laudo-reservation.ts` ... Acentuar texto por texto, sem mudar status, `code`, palavras nem pontuação ... Pode virar duas stories (compartilhadas; rotas). Baixa prioridade"; critério do plano: "Testes com os literais novos escritos à mão, inclusive os que hoje fixam o texto sem acento ...; nenhuma mudança de status ou `code`; `lint`, `typecheck` e `test` verdes"). Nasceu da decisão **D6** da `REL-FIX-019` (gate PASS, mesclada; `INFO-RF19-01` do gate).
**Recorte:** esta story é a **parte 1 de 2** da B-59, proposta no "Levantamento" e em D1: tudo o que mora em `web/src/lib/**` (as "compartilhadas" e o que o levantamento achou além da linha). A **parte 2** (as 12 rotas em `web/src/app/**`, inclusive o tutor do lançamento manual sem "nesta tentativa") está descrita em "Fora de escopo", com texto de linha de plano pronto. Se o `@po` escolher uma story só (D1, opção a), as duas partes se juntam e a estimativa passa a 1 d.
**Executor:** @dev · **Gate:** @qa · **Estimativa:** P, **0,75 dia para esta parte** (revista pelo `@po` na D7: 76 trocas, um caso de teste por mensagem, guardrail por árvore sintática e as mutações M1 a M21 ponto a ponto; a proposta do `@sm` era 0,5 d, ver "Estimativa" em "Registro do @sm": o plano estimou 0,5 d para a linha inteira; o levantamento achou 118 pontos, dos quais a linha cita, pelo nome ou por `grep`, cerca de 83; as duas partes somam cerca de 1 d). Sem banco, sem migration, sem E2E novo.
**Dependência:** B-40 (`REL-FIX-019`, na base). Árvore do levantamento: `82c729c` (= `origin/main`). Não toca `results-local/route.ts`, logo não conflita com a B-58.

## Problema

### Em linguagem simples

Quando algo falha numa tela clínica, o servidor devolve uma frase e a tela a mostra tal como veio. Parte dessas frases sai **sem acento**: "Nao autenticado", "Sessao expirada. Faca login novamente.", "Paciente nao encontrado.", "Chave de envio invalida. Recarregue a pagina...". Num sistema clínico isso parece erro de digitação e faz a pessoa duvidar do resto. O mesmo defeito, que a `REL-FIX-019` corrigiu na `results-local`, está nos módulos compartilhados que as outras rotas usam. Aparece, por exemplo, no alerta do `results-local`, no painel de revisão da IA, no upload do PDF, no lançamento manual e no aviso de registro de óbito (às vezes na mesma frase: "Data do óbito e obrigatorio").

### No código (conferido por leitura em `82c729c`, literal por literal)

**Como li.** (1) `grep` pelas palavras da linha B-59 em `web/src/app/api/**`, `web/src/app/auth/**` e `web/src/lib/**`; (2) varredura própria por literais de texto (aspas simples, duplas e crase, de uma linha) com palavras sem acento: `nao`, `invalid[oa]`, `obrigatori[oa]`, `requisicao`, `autorizac`, `clinica`, `possivel`, `parametro`, `permissao`, `sessao`, `usuario`, `codigo`, `numero`, `periodo`, `indisponivel`, `ja`, `esta`, e mais as terminações `-cao/-coes/-ncia/-ario/-ico/-ivel/-avel`; (3) a mesma varredura por **árvore sintática** (pacote `typescript`, só para ver quais literais um guardrail pegaria); (4) leitura de cada achado com contexto. Os scripts são descartáveis e não ficam no repositório. **Limite da varredura:** literais de texto que atravessam linhas, textos montados por concatenação e palavras que sem acento ainda são palavras válidas (`faca`, `esta`, `e`, `a`) só entraram por leitura. A varredura de `web/src/components/**` achou só `LaudoUploader.tsx:41` (texto de WhatsApp) e três falsos positivos (`IRACalculator.tsx:186`, `LocalExtractionReview.tsx:230`, `ReviewFields.tsx:16`, que já estão corretos).

**Resultado:** **118 pontos** em 20 arquivos de produção: **76 em `web/src/lib/**` (8 arquivos; esta story)** e **42 em `web/src/app/**` (12 arquivos; parte 2)**. Fora da B-59, achei mais 24 pontos que **não** recomendo tocar (ver "Fora de escopo"). Convenção das tabelas: "Tela" diz por onde o texto chega a uma pessoa (função de cliente e linha); **NT** = não chega à tela; os 400 abaixo são `ApiValidationError`, que as rotas devolvem como 400 `VALIDATION` (`results-local/route.ts:199`, `review/route.ts:158`, `exames-manuais/route.ts:142`).

**Chaves da coluna "Tela" (todas por leitura; nenhuma foi executada em navegador):**

| Sigla | Tela | Como mostra o texto |
|---|---|---|
| RL | `LocalExtractionReview.tsx` (`results-local`) | `:164` lança com `body?.error`; `:172` faz `setError(localSaveFailureMessage(reason))`, que devolve o `error` do servidor (`local-review.ts`, `REL-FIX-019`) |
| AI | `AiResultReview.tsx` (`review` e `review/reject`) | `:72`/`:77` e `:101`/`:106`: `body?.error` vira o alerta |
| UP | `LaudoUploader.tsx` (`reserve`) | `:383-385`: 401 usa texto próprio fixo; `:386-389`: qualquer outro erro mostra `reserveBody.error` |
| ME | `ManualExamForm.tsx` (`exames-manuais`) | `:191-194`: mostra `result.error` **só** se o desfecho **não** é ambíguo; com status 500 ou mais (`client-mutation.ts:100-107`) o texto do servidor é trocado por texto próprio escolhido pelo `code` (`manual-entry-input.ts:169-180`) |
| TP | `TutorPetActions.tsx` (`pets/[id]/obito`) | `:130-135`: toast com `result.error` |
| NT | nenhuma | `abandon` (`LaudoUploader.tsx:302-311` ignora o texto), `status` (`laudo-reanalysis.ts:288-306` só olha o status HTTP), `active-clinic` (`ClinicSwitcher.tsx:75` só olha o `code`), `tutores`/`pets` (`TutorForm.tsx:87`, `PacienteForm.tsx:132`, `TutorPetActions.tsx:137` e `:187` usam `getMutationErrorCopy`, que escolhe pelo `code`); `<a href>` do export (`pacientes/[petId]/page.tsx:372`, `:379`) mostraria o JSON cru numa aba (não conferido) |

#### L1 — `authorizationFailureJson` (`web/src/lib/server-api-response.ts:28-36`; 4 literais)

Chamada em 14 rotas (todas as de `laudos/**`, `lab/active-clinic`, `lab/export`, `lab/pacientes/[petId]/exames-manuais`, `pets`, `pets/[id]`, `pets/[id]/obito`, `tutores`, `tutores/[id]`). Os statuses vêm de `server-authorization.ts:26-27`, `:167-168`.

| # | Linha | Status | `code` | Texto hoje | Tela |
|---|---|---|---|---|---|
| L1.1 | `:29` | 401 | `UNAUTHENTICATED` | `Nao autenticado` | RL, AI, ME, TP (UP usa texto próprio no 401) |
| L1.2 | `:31` | 403 | `FORBIDDEN` | `Acesso nao autorizado` | RL, AI, UP, ME, TP |
| L1.3 | `:33` | 403 | `CLINIC_REQUIRED` | `Clinica ativa nao confirmada` | RL, AI, UP, ME, TP |
| L1.4 | `:34` | 503 | `AUTHORIZATION_UNAVAILABLE` | `Nao foi possivel validar a autorizacao` | RL, AI, UP, TP; ME **não** (503 é ambíguo, o texto vira `AUTORIZACAO` de `manual-entry-input.ts:173-175`) |

#### L2 — `web/src/lib/api-validation.ts` (10 pontos, 8 textos)

| # | Linha | Status | `code` | Texto hoje | Tela |
|---|---|---|---|---|---|
| L2.1 | `:21` (`ApiPayloadTooLargeError`) | 413 | `PAYLOAD_TOO_LARGE` | `Corpo da requisicao excede o limite permitido` | RL, AI, ME, UP, TP quando o corpo passa do limite |
| L2.2 | `:27` (`ApiCsrfError`, texto padrão) | 403 | `CSRF_REJECTED` | `Origem da requisicao nao autorizada` | RL, AI, UP, ME, TP |
| L2.3 | `:93` | 400 | `VALIDATION` | `Limite de corpo invalido` | NT: só acontece se uma rota passar `maxBytes` inválido; nenhuma passa. Sem cobertura hoje (`lcov`: `api-validation.ts` `:93-94`) |
| L2.4 | `:150` | 400 | `VALIDATION` | `JSON invalido` | todas as telas que enviam corpo |
| L2.5 | `:166` (`assertAllowedKeys`) | 400 | `VALIDATION` | `JSON contem campos nao permitidos` | idem |
| L2.6 | `:185`, `:200`, `:221` (3 pontos) | 400 | `VALIDATION` | `${field} invalido` | RL, AI, ME, UP, TP conforme o rótulo |
| L2.7 | `:189` | 400 | `VALIDATION` | `${field} e obrigatorio` | TP (ex.: `Data do óbito e obrigatorio`, `Motivo clínico do óbito e obrigatorio`, rótulos de `pet-death.ts:43-59`); RL/ME/UP |
| L2.8 | `:227` | 400 | `VALIDATION` | `${field} aceita no maximo ${decimals} casas decimais` | NT (peso só em `pets`/`tutores`, que usam texto por `code`) |

Já corretos no arquivo e **que não mudam**: `:14` (`Content-Type deve ser application/json`), `:154` (`JSON deve ser um objeto`), `:190` e `:202` (`${field} excede o limite permitido`).

#### L3 — chave de envio (`web/src/lib/lab/lab-submission.ts:26`; 1 literal)

| # | Linha | Status | `code` | Texto hoje | Tela |
|---|---|---|---|---|---|
| L3.1 | `:26` | 400 | `VALIDATION` | `Chave de envio invalida. Recarregue a pagina e tente novamente.` | RL e ME, só se o cliente perder a chave (o cliente sempre a envia: `createIdempotentSubmitter`) |

`mapLabSubmissionError` (`:46-68`) do mesmo arquivo já está acentuado.

#### L4 — `web/src/lib/lab/local-extraction/reviewed-result.ts` (18 pontos: 14 mensagens e 4 rótulos)

Alimenta o `results-local` (RL) por `parseReviewedLocalExtractionPayload` e o lançamento manual (ME) por `parseItem` (exportada). Todos são 400 `VALIDATION`. `${index + 1}` é o número do item; nenhum valor digitado é ecoado.

| # | Linha | Texto hoje | Observação |
|---|---|---|---|
| L4.1 | `:26` | `${field} invalido` | `field` = `Referencia minima N` e `Referencia maxima N` (rótulos L4.8 e L4.9) |
| L4.2 | `:34` | `${field} invalida` | `field` = `Data de coleta`, `Data do resultado` |
| L4.3 | `:41` | `Origem da extracao invalida` | |
| L4.4 | `:54` | `Meio de captura invalido` | |
| L4.5 | `:76` | `Item ${index + 1} invalido` | |
| L4.6 | `:85` | `Parametro ${index + 1} invalido` | |
| L4.7 | `:93` | `Valor ${index + 1} invalido` | |
| L4.8 | `:101` (rótulo) | `Referencia minima ${index + 1}` | aparece em `:26` |
| L4.9 | `:102` (rótulo) | `Referencia maxima ${index + 1}` | aparece em `:26` |
| L4.10 | `:98` | `Evidencia do valor ${index + 1} invalida` | testado só por regex sem acento (ver "Dependências por texto exato") |
| L4.11 | `:104` | `Faixa de referencia ${index + 1} invalida` | |
| L4.12 | `:106` (rótulo) | `Texto da referencia ${index + 1}` | aparece em `api-validation.ts:200` (`... invalido`) |
| L4.13 | `:108` | `Evidencia da referencia ${index + 1} ausente` | |
| L4.14 | `:119` | `Evidencia da referencia ${index + 1} invalida` | |
| L4.15 | `:124` | `Pagina ${index + 1} invalida` | |
| L4.16 | `:144` | `Selecione entre 1 e 25 parametros revisados` | |
| L4.17 | `:149` | `Cada parametro pode ser salvo apenas uma vez` | |
| L4.18 | `:157` (rótulo) | `Laboratorio` | aparece em `api-validation.ts:185`/`:200` e `:190`/`:202` |

Não mudam (já corretos ou sem acento a pôr): `Texto do valor ${index + 1}` (`:95`), `Unidade ${index + 1}` (`:131`), `Data de coleta` e `Data do resultado` (`:158`, `:159`). Cobertura hoje: as linhas `:26-27`, `:34-35`, `:76-77`, `:93-94`, `:104-105`, `:108-109`, `:124-125` e `:144-145` **não têm teste** (`lcov` de `npm test` em `82c729c`).

#### L5 — `web/src/lib/lab/manual-entry.ts` (7 pontos; **não está na linha B-59 pelo nome**, mas é a validação do lançamento manual que a linha cita pela rota)

400 `VALIDATION`, tela ME.

| # | Linha | Texto hoje |
|---|---|---|
| L5.1 | `:30` | `${field} invalida` (`requiredCivilDate`; `field` = `Data de coleta`, `:70`) |
| L5.2 | `:38` | `${field} invalida` (`optionalCivilDate`; `field` = `Data do resultado`, `:71`) |
| L5.3 | `:55` | `Informe entre 1 e 25 parametros` |
| L5.4 | `:61` | `Lancamento manual nao referencia pagina de PDF` |
| L5.5 | `:64` | `Cada parametro pode ser lancado apenas uma vez` |
| L5.6 | `:73` | `Data do resultado anterior a data de coleta` (crase; D5) |
| L5.7 | `:83` (rótulo) | `Laboratorio` |

Não mudam: `Data de coleta no futuro` (`:78`), `Data do resultado no futuro` (`:79`).

#### L6 — `web/src/lib/lab/ai-review.ts` (9 pontos; **fora da linha pelo nome**, usado pela rota `review`)

400 `VALIDATION`, tela AI (`AiResultReview.tsx:72`, `:77`). Rótulo do analito vem do catálogo (`Creatinina`, já acentuado).

| # | Linha | Texto hoje |
|---|---|---|
| L6.1 | `:213` | `${field} invalida` (`Data de coleta`, `Data do resultado`, `:265-266`) |
| L6.2 | `:225` | `Valores revisados invalidos` |
| L6.3 | `:226` | `Unidades invalidas` |
| L6.4 | `:234` | `Valor de ${analyte.label} invalido` |
| L6.5 | `:243` | `Unidade de ${analyte.label} invalida` (valor que não é texto) |
| L6.6 | `:246` | `Unidade de ${analyte.label} invalida` (longa demais ou com caractere de controle) |
| L6.7 | `:268` | `Data do resultado anterior a data de coleta` (crase; D5) |
| L6.8 | `:274` (rótulo) | `Laboratorio` |
| L6.9 | `:296` | `Resultado da IA indisponivel para revisao` |

Não mudam: `Analito desconhecido` (`:231`, `:242`), `Confirme ao menos um analito` (`:253`, `:344`), `Informe a unidade de ...` (`:257`), os textos de `mapConfirmReviewError` (`:353-371`, já acentuados). **Não acentuar** a chave `'laboratorio'` de `REVIEWED_RESULT_KEYS` (`:286`; contrato do JSON gravado, fixado por `iter002-laudo-ia-flow.test.ts:178`).

#### L7 — `web/src/lib/lab/laudo-reservation.ts` (11 pontos; citado na linha)

Tela: `reserve` → UP (`:383-389`); `abandon` → NT.

| # | Linha | Função | Status | `code` | Texto hoje | Tela |
|---|---|---|---|---|---|---|
| L7.1 | `:24` | reserva | 404 | `NOT_FOUND` | `Paciente nao encontrado.` | UP |
| L7.2 | `:29` | reserva | 409 | `TENANT_NOT_READY` | `Esta clinica ainda nao esta pronta para reservar laudos.` | UP |
| L7.3 | `:41` | reserva | 401 | `UNAUTHENTICATED` | `Sessao expirada. Faca login novamente.` | NT (`LaudoUploader.tsx:383-385` usa o próprio) |
| L7.4 | `:44` | reserva | 400 | `VALIDATION` | `Paciente invalido.` | UP |
| L7.5 | `:47` | reserva | 500 | `DATABASE` | `Nao foi possivel reservar o envio do laudo agora.` | UP |
| L7.6 | `:58` | abandono | 404 | `NOT_FOUND` | `Laudo nao encontrado.` | NT |
| L7.7 | `:63` | abandono | 409 | `TENANT_NOT_READY` | `Esta clinica ainda nao esta pronta para esta operacao.` | NT |
| L7.8 | `:70` | abandono | 409 | `STATE_CONFLICT` | `Este laudo ja avancou de etapa e nao pode mais ser descartado por aqui.` | NT |
| L7.9 | `:75` | abandono | 401 | `UNAUTHENTICATED` | `Sessao expirada. Faca login novamente.` | NT |
| L7.10 | `:78` | abandono | 400 | `VALIDATION` | `Laudo invalido.` | NT |
| L7.11 | `:81` | abandono | 500 | `DATABASE` | `Nao foi possivel desistir do envio do laudo agora.` | NT |

Não muda: `:36` (429 `RESERVATION_LIMIT`, já correto). Os `value.includes('pet_not_found')` etc. são tokens do banco: **não mexer**.

#### L8 — `web/src/lib/tenant-write-rpc.ts` (16 pontos; **fora da linha pelo nome**: ela diz "só por `grep`, `tutores` e `pets`", e este módulo é onde as duas rotas buscam o texto)

Tela: **NT** (as telas de tutor e paciente escolhem pelo `code`; `pets/[id]` PATCH só tem o cliente que inativa, `TutorPetActions.tsx:170-187`). Também sem teste de texto hoje (`iter003-tutores-pets-routes.test.ts:500-521` confere status e `code`). Mapeamento: `22023`/`23514`/`23503`/`22P02` → 400 `VALIDATION` (`:117-119`); `23505` → 409 `CONFLICT` (`:120-122`); qualquer outro → 500 `DATABASE` (`:135`).

| # | Linha | Status | `code` | Texto hoje |
|---|---|---|---|---|
| L8.1 a L8.4 | `:39`, `:44`, `:49`, `:54` | 400 | `VALIDATION` | `Dados invalidos para criar tutor.` / `... atualizar tutor.` / `... criar paciente.` / `... atualizar paciente.` |
| L8.5 a L8.8 | `:40`, `:45`, `:50`, `:55` | 500 | `DATABASE` | `Nao foi possivel criar o tutor.` / `... atualizar o tutor.` / `... criar o paciente.` / `... atualizar o paciente.` |
| L8.9 | `:41` | 409 | `CONFLICT` | `Tutor ja cadastrado com estes dados.` (só `create_tutor`; os outros três conflitos já estão corretos) |
| L8.10 | `:83` | 403 | `CLINIC_REQUIRED` | `Clinica ativa nao confirmada` |
| L8.11 | `:86` | 404 | `NOT_FOUND` | `Tutor nao encontrado.` |
| L8.12 | `:89` | 404 | `NOT_FOUND` | `Paciente nao encontrado.` |
| L8.13 | `:91` | 404 | `NOT_FOUND` | `Registro nao encontrado.` |
| L8.14 | `:98` | 409 | `DEATH_WORKFLOW_UNAVAILABLE` | `O registro de obito exige fluxo clinico dedicado com confirmacao transacional.` |
| L8.15 | `:106` | 409 | `STATE_CONFLICT` | `O paciente foi alterado por outra operacao. Atualize a tela antes de tentar novamente.` |
| L8.16 | `:113` | 409 | `DEATH_STATUS_IMMUTABLE` | `O status de obito exige um fluxo auditavel de correcao.` |

### Dependências por texto exato (tudo que quebra se o texto mudar)

**Código de cliente que decide pelo texto: nenhum** nos 76 pontos. Conferi por `grep` em `web/src` (`.includes(`, `.startsWith(`, `.match(`, `===`/`!==` sobre `error`, `message`, `serviceError`, `reason`): os clientes de `exames-manuais`, `results-local`, `review`, `reserve`, `tutores`, `pets` e `obito` escolhem por `code` ou por status (`client-mutation.ts:100-107`, `manual-entry-input.ts:169-180`, `getMutationErrorCopy`), e só **mostram** o texto. A única comparação por texto em `web/src` é de **outra origem**: `laudo-reanalysis.ts:199`, `:221` e `:224` leem o texto da Edge Function `parse-laudo` (`Limite de análises gratuitas atingido...`, `EDGE_LAUDO_NOT_FOUND_MESSAGE` de `:111`, ambos já acentuados), que esta story não toca. Os `includes('pet_not_found')`, `includes('invalid_request')` etc. de `laudo-reservation.ts` e `pet-death.ts` comparam **token do banco em inglês**, não mensagem, e **não podem** ser acentuados.

**Testes** (`web/tests/**`). Tipo A = compara o texto de produção (`assert.equal`/`deepEqual`/regex); B = texto usado como **entrada fingida** de servidor (a lógica decide pelo `code`); C = título ou comentário.

| Arquivo | Linhas | Tipo | Texto | Ponto |
|---|---|---|---|---|
| `tests/e2e/api-security.spec.ts` | `:32` | A | `Nao autenticado` | L1.1 (Playwright; **fora** do gate local) |
| `tests/unit/laudo-reservation-contracts.test.ts` | `:19` | A | `Paciente nao encontrado.` | L7.1 |
| `tests/unit/iter002-laudo-ia-flow.test.ts` | `:200`, `:201` | A (regex) | `/invalida/` | L6.6 (o ramo de L6.5, unidade que não é texto, não tem teste hoje) |
| | `:203` | A (regex) | `/invalido/` | L6.4 |
| | `:204` | A (regex) | `/nao permitidos/` | L2.5 |
| | `:261`, `:262` | A (regex) | `/Chave de envio invalida/` | L3.1 |
| `tests/unit/frontend-safety.test.ts` | `:437`, `:450`, `:451` | A | `Nome e obrigatorio` | L2.7 |
| `tests/unit/api-validation-optional-number.test.ts` | `:13`, `:14`, `:47`, `:48`, `:52`, `:75`, `:76`, `:79` | A | `Peso atual invalido`, `Peso atual aceita no maximo 3 casas decimais`, `Idade em anos invalido`, `Campo X aceita no maximo N casas decimais` | L2.6, L2.8 |
| | `:122` | C | título com `"invalido"` | |
| `tests/unit/iter003-tutores-pets-routes.test.ts` | `:220` | A | `Nome e obrigatorio` | L2.7 |
| | `:376`, `:377` | A | `Peso atual aceita no maximo 3 casas decimais`, `Peso atual invalido` | L2.6, L2.8 |
| | `:438`, `:448`, `:487` | C | títulos com `"aceita no maximo ..."` e `"Peso atual invalido"` | |
| `tests/unit/local-extraction.test.ts` | `:136` | A (regex `i`) | `/Evidencia da referencia/i` | L4.14 |
| | `:236` (o `@sm` escreveu `:237`; corrigido pelo `@po`) | A (regex) | `/anterior a data de coleta/` | L5.6 |
| | `:241` | A (regex) | `/pagina de PDF/` | L5.4 |
| | `:246` | A (regex) | `/Evidencia do valor/` | L4.10 |
| | `:250` | A (regex) | `/Parametro/` | L4.6 |
| | `:272` | A (regex) | `/Origem da extracao invalida/` | L4.3 |
| `tests/unit/manual-entry-input.test.ts` | `:122`, `:123`, `:124`, `:136` | A (regex) | `/Evidencia do valor 1 invalida/` | L4.10 |
| `tests/unit/photo-intake.test.ts` | `:510` | A (regex) | `/Meio de captura invalido\|Origem da extracao invalida/` | L4.4, L4.3 |
| `tests/unit/lancamento-manual-mensagem-erro.test.ts` | `:107`, `:113`, `:199` | B | `Nao foi possivel validar a autorizacao` | L1.4 |
| | `:197` | C | título "(texto do servidor sem acento)" | |

Sem dependência de texto (conferido): `/apenas uma vez/` (`local-extraction.test.ts:257`, sem acento a pôr), `Acesso negado`, `Erro interno inesperado`. **Nenhum guardrail por fonte** (`tests/unit/guardrails/**`) procura estes literais (`grep` dos textos antigos e novos). Os literais de rotas (parte 2) que os testes fixam (`api-handlers-lab.test.ts:933`, `frontend-safety.test.ts:1146` e `:1164`, `lancamento-manual-mensagem-erro.test.ts:81`, `:86`, `:113`, `:144`, `:153`) ficam na parte 2.

Total desta parte: **36 linhas em 10 arquivos de teste** (mais 5 títulos: `lancamento-manual-mensagem-erro.test.ts:197`, `api-validation-optional-number.test.ts:122`, `iter003-tutores-pets-routes.test.ts:438`, `:448` e `:487`). Das 36 linhas, 33 comparam texto de produção (tipo A) e 3 usam o texto como entrada fingida (tipo B: `lancamento-manual-mensagem-erro.test.ts:107`, `:113`, `:199`). Os pontos sem teste algum hoje são a maioria dos 76 (as 8 faixas de `reviewed-result.ts` acima, `laudo-reservation.ts` fora de `:24`, `tenant-write-rpc.ts` inteiro, `api-validation.ts:21`, `:27`, `:93`, `:150`, `authorizationFailureJson` por unidade).

### Linha de base medida (`82c729c`, árvore limpa)

`npm test` (do `web/`, `node scripts/run-unit-tests.mjs`): **1276 testes, 1276 passam**; `src/lib/**` 94,11 / 93,36 / 94,13 (piso 93/92/92); `src/app/api/**` 92,10 / 86,83 / 95,12 (piso 91/84/94); "Piso de cobertura: OK." Os testes novos desta story cobrem linhas hoje descobertas (as listadas em L2.3 e L4), logo a cobertura só sobe. `lint` e `typecheck` não rodados neste levantamento (não conferido).

## Valor

Quem usa o `/lab` lê a mesma mensagem em português correto em todos os fluxos que passam pelos módulos compartilhados, e a regra "texto de mensagem tem acento" passa a ser **guardada por teste** nos 8 arquivos (hoje qualquer um desacentua de novo sem que nada quebre: a maioria destes literais não tem asserção). Nenhum comportamento muda: mesmos status, mesmos `code`, mesma ordem de checagens, mesmos logs.

## Comportamento esperado

1. **Regra única:** acentuar texto por texto. Não muda `status`, `code`, ordem das verificações, log, palavras nem pontuação. **Exceções, ambas só de grafia (D5, D4):** a crase em "anterior à data" (L5.6, L6.7) e os rótulos de campo passados como argumento (`Laboratório`, `Referência mínima N`...), que são parte do texto final.
2. **Concordância de gênero fica como hoje:** o texto genérico `${field} invalido` continua no masculino e `${field} invalida` no feminino; o rótulo acentuado faz, por exemplo, `Referência mínima 1 inválido` e `Laboratório inválido`. Corrigir a concordância exige mudar a assinatura dos auxiliares (lógica) e **não é** desta story (D4).
3. **O que não se acentua** (contrato, não mensagem): chaves do JSON gravado (`'laboratorio'`, `'interpretacao_ia'`, `'serie_vermelha'`... em `ai-review.ts:284-287`), tokens do banco em `includes(...)` (`pet_not_found`, `invalid_request`, `tenant_not_ready`...), valores de enum (`'obito'`), nomes de coluna. Textos e rótulos que o `catalog` já traz acentuados ficam como estão.
4. **Sem PII:** nenhuma mensagem passa a conter valor digitado, nome, e-mail, CPF, telefone, path de storage ou conteúdo clínico. As partes dinâmicas continuam sendo só número do item e rótulo fixo. Nenhum `console.*` novo.
5. **Texto novo:** são os dos ACs 1 a 9, letra a letra. Unicode em **NFC** (caractere acentuado pré-composto, não letra + acento combinante), no código e nos testes (AC11 confere).

## Critérios de Aceitação

Dados sintéticos do harness. Todos os literais esperados são escritos **à mão** no teste, nunca importados do código de produção. Testes novos com `deepEqual`/`equal` do texto inteiro (nunca `match` de fragmento). "Falha antes da correção" quer dizer: o teste novo falha contra o código de `82c729c`.

1. **AC1 (L1, `authorizationFailureJson`):** devolve, com `assert.deepEqual` do JSON inteiro e o mesmo status, (a) `UNAUTHENTICATED` → 401 `{ ok: false, error: 'Não autenticado', code: 'UNAUTHENTICATED' }`; (b) `FORBIDDEN` → 403 `error: 'Acesso não autorizado'`; (c) `CLINIC_REQUIRED` → 403 `error: 'Clínica ativa não confirmada'`; (d) `AUTHORIZATION_UNAVAILABLE` → 503 `error: 'Não foi possível validar a autorização'`; os cabeçalhos privados (`Cache-Control: private, no-store, no-cache, max-age=0, must-revalidate`, `Expires: 0`, `Pragma: no-cache`) seguem iguais. Como o arquivo importa `next/server` (um `import` direto sob `node:test` falha: conferido), o teste usa os hooks do harness (`register('./support/route-module-hooks.mjs', import.meta.url)`, como `api-handlers-laudos.test.ts:33`) ou uma rota que já o carrega. O E2E `api-security.spec.ts:32` passa a esperar `Não autenticado` (não roda no gate local; ver "Limites de verificação").
2. **AC2 (L2.1 a L2.5, classes e leitura do JSON):** (a) `new ApiPayloadTooLargeError().message` é `Corpo da requisição excede o limite permitido`, com `name` `ApiPayloadTooLargeError`, e uma rota que o recebe segue em 413 `PAYLOAD_TOO_LARGE`; (b) `new ApiCsrfError().message` é `Origem da requisição não autorizada`, `new ApiCsrfError('x').message` é `x` (o parâmetro continua valendo) e uma origem cruzada segue em 403 `CSRF_REJECTED`; (c) `ApiUnsupportedMediaTypeError` segue `Content-Type deve ser application/json` (415 `UNSUPPORTED_MEDIA_TYPE`); (d) `readJsonObject` com corpo `{` lança `JSON inválido`, com corpo `[]` lança `JSON deve ser um objeto` (sem mudança), com `maxBytes` 0 e **sem** cabeçalho `content-length` lança `Limite de corpo inválido` (ajuste do `@po`: com `content-length` maior que `maxBytes`, `readJsonObject` lança antes `ApiPayloadTooLargeError`, `api-validation.ts:136-141`; um `new Request` do Node não põe `content-length` sozinho, conferido por execução); (e) `assertAllowedKeys` com chave extra lança `JSON contém campos não permitidos`. Falha antes da correção.
3. **AC3 (L2.6 a L2.8, auxiliares de campo):** com rótulo neutro `Campo X`: `requiredText(1, 'Campo X', 10)` → `Campo X inválido`; `requiredText('', ...)` e um valor só de caracteres invisíveis → `Campo X é obrigatório`; texto acima do limite → `Campo X excede o limite permitido` (igual a hoje); `optionalText(1, ...)` → `Campo X inválido`; `optionalNumber` fora de tipo, de faixa ou não inteiro → `Campo X inválido`; com casas demais → `Campo X aceita no máximo 3 casas decimais`; a ordem tipo/finitude, faixa, inteiro, casas segue igual (`api-validation-optional-number.test.ts:122`). Pela rota: `POST /api/tutores` sem nome → 400 `{ ok: false, error: 'Nome é obrigatório', code: 'VALIDATION' }`; `POST /api/pets` com `peso_atual` 4.1255 → `Peso atual aceita no máximo 3 casas decimais`, e com texto → `Peso atual inválido`.
4. **AC4 (L3.1, chave de envio):** `takeIdempotencyKey` sem chave e com chave que não é UUID lança `ApiValidationError` com `Chave de envio inválida. Recarregue a página e tente novamente.`
5. **AC5 (L4, `reviewed-result.ts`; 400 `VALIDATION` em todos):** cada mensagem tem **um caso de teste próprio** que a dispara sozinha, com `error` igual a: L4.1 `Referência mínima 1 inválido` (`referenceMin` fora de tipo) e `Referência máxima 1 inválido`; L4.2 `Data de coleta inválida` e `Data do resultado inválida`; L4.3 `Origem da extração inválida`; L4.4 `Meio de captura inválido`; L4.5 `Item 1 inválido`; L4.6 `Parâmetro 1 inválido`; L4.7 `Valor 1 inválido`; L4.10 `Evidência do valor 1 inválida`; L4.11 `Faixa de referência 1 inválida`; L4.12 `Texto da referência 1 inválido`; L4.13 `Evidência da referência 1 ausente`; L4.14 `Evidência da referência 1 inválida`; L4.15 `Página 1 inválida`; L4.16 `Selecione entre 1 e 25 parâmetros revisados`; L4.17 `Cada parâmetro pode ser salvo apenas uma vez`; L4.18 `Laboratório inválido`. Os testes de regex de `local-extraction.test.ts`, `manual-entry-input.test.ts` e `photo-intake.test.ts` (tabela "Dependências") passam a usar o texto com acento. Falha antes da correção; cobre as faixas hoje descobertas.
6. **AC6 (L5, `manual-entry.ts`; 400 `VALIDATION`):** `Informe entre 1 e 25 parâmetros`; `Lançamento manual não referencia página de PDF`; `Cada parâmetro pode ser lançado apenas uma vez`; `Data de coleta inválida` (sem data de coleta) e `Data do resultado inválida`; `Data do resultado anterior à data de coleta`; `Laboratório inválido`. `Data de coleta no futuro` e `Data do resultado no futuro` seguem iguais.
7. **AC7 (L6, `ai-review.ts`; 400 `VALIDATION`):** `Data de coleta inválida` e `Data do resultado inválida`; `Valores revisados inválidos`; `Unidades inválidas`; `Valor de Creatinina inválido`; `Unidade de Creatinina inválida` **nos dois ramos** (`:243`: unidade que não é texto; `:246`: unidade com 33 caracteres e outra com caractere de controle, como `iter002-laudo-ia-flow.test.ts:200-201`); `Data do resultado anterior à data de coleta`; `Laboratório inválido`; `Resultado da IA indisponível para revisão` (`applyAiReview` com resultado que não é objeto). `Analito desconhecido` e `Confirme ao menos um analito` seguem iguais.
8. **AC8 (L7, `laudo-reservation.ts`):** `assert.deepEqual` do objeto inteiro `{ status, error, code }` de cada ramo: `pet_not_found` → 404 `Paciente não encontrado.` `NOT_FOUND`; `tenant_not_ready` (reserva) → 409 `Esta clínica ainda não está pronta para reservar laudos.` `TENANT_NOT_READY`; `unauthenticated` (reserva e abandono) → 401 `Sessão expirada. Faça login novamente.` `UNAUTHENTICATED`; `invalid_request` (reserva) → 400 `Paciente inválido.` `VALIDATION`; desconhecido ou nulo (reserva) → 500 `Não foi possível reservar o envio do laudo agora.` `DATABASE`; `laudo_not_found` → 404 `Laudo não encontrado.` `NOT_FOUND`; `tenant_not_ready` (abandono) → 409 `Esta clínica ainda não está pronta para esta operação.` `TENANT_NOT_READY`; `invalid_laudo_state` → 409 `Este laudo já avançou de etapa e não pode mais ser descartado por aqui.` `STATE_CONFLICT`; `invalid_request` (abandono) → 400 `Laudo inválido.` `VALIDATION`; desconhecido ou nulo (abandono) → 500 `Não foi possível desistir do envio do laudo agora.` `DATABASE`. `reservation_limit_exceeded` segue 429 `RESERVATION_LIMIT` com o texto de hoje. `laudo-reservation-contracts.test.ts:19` usa `Paciente não encontrado.`.
9. **AC9 (L8, `tenant-write-rpc.ts`):** `deepEqual` de `{ status, code, error }` para: (a) `22023` com token qualquer em cada uma das 4 RPCs → 400 `VALIDATION` com `Dados inválidos para criar tutor.`, `Dados inválidos para atualizar tutor.`, `Dados inválidos para criar paciente.`, `Dados inválidos para atualizar paciente.`; (b) erro desconhecido nas 4 → 500 `DATABASE` com `Não foi possível criar o tutor.`, `Não foi possível atualizar o tutor.`, `Não foi possível criar o paciente.`, `Não foi possível atualizar o paciente.`; (c) `23505` em `create_tutor` → 409 `CONFLICT` `Tutor já cadastrado com estes dados.` (os outros três conflitos, já corretos, ficam fixados como estão); (d) `P0002`: `clinic_not_found` → 403 `CLINIC_REQUIRED` `Clínica ativa não confirmada`; `tutor_not_found` → 404 `NOT_FOUND` `Tutor não encontrado.`; `pet_not_found` → 404 `Paciente não encontrado.`; outro token → 404 `Registro não encontrado.`; (e) `22023` com `death_workflow_required` → 409 `DEATH_WORKFLOW_UNAVAILABLE` `O registro de óbito exige fluxo clínico dedicado com confirmação transacional.` (e continua **antes** do 400 genérico); (f) `P0001` com `state_conflict` → 409 `STATE_CONFLICT` `O paciente foi alterado por outra operação. Atualize a tela antes de tentar novamente.`; com `death_status_immutable` → 409 `DEATH_STATUS_IMMUTABLE` `O status de óbito exige um fluxo auditável de correção.`; (g) `42501` segue 500 `INTERNAL` `Erro interno inesperado` e o evento `privileged_rpc_denied`; o log de `tenantWriteLogFields` segue só com `code` e `message` quando é token.
10. **AC10 (nada mais muda):** nenhum `status`, `code`, ordem de verificação, log (`console.*`), evento de segurança, cabeçalho, cota ou escrita muda. Prova: (a) o `git diff` dos 8 arquivos de produção contém **apenas** troca de texto de literal de mensagem ou rótulo (nenhuma linha de lógica; o `@qa` confere linha a linha); (b) os testes existentes que conferem status, `code` e logs passam **sem edição**, exceto as linhas da tabela "Dependências"; (c) um teste confere que uma mensagem com parte dinâmica não ecoa o valor: `requiredText` e `optionalNumber` com um valor sentinela (`'SENTINELA_PII_123'`, `Number.NaN`) devolvem só o rótulo e a frase; (d) as chaves e tokens do ponto 3 de "Comportamento esperado" seguem iguais (o `iter002-laudo-ia-flow.test.ts:178` já fixa as chaves de `REVIEWED_RESULT_KEYS`).
11. **AC11 (guardrail que impede a volta do texto sem acento):** arquivo novo em `web/tests/unit/guardrails/` (nome a critério, por exemplo `mensagens-de-erro-com-acento.test.ts`), que (a) começa com a linha de cabeçalho exata de `guardrails-sem-import.test.ts:13` (`// Guardrails textuais: este arquivo lê código, SQL, YAML ou JSON como texto e NÃO executa`) e contém a frase "Não conta para a cobertura (ITER-004 AC3, AC6)." (exigidas pelo teste de `:58-64`, que o `@dev` copia dos guardrails vizinhos) e **só importa `node:*` e `typescript`**, nunca código de `src/` (teste de `:50-56`); (b) lê como texto uma **lista fechada** dos 8 arquivos da File List e falha se algum não existir; (c) percorre a árvore sintática (`typescript`) e examina o texto de cada literal (`StringLiteral`, `NoSubstitutionTemplateLiteral` e as partes `TemplateHead/Middle/Tail`), ignorando especificadores de `import`/`export`, nomes de propriedade e argumentos de acesso por colchetes; (d) **só trata como mensagem o literal que contém espaço ou começa com letra maiúscula**, maiúscula em Unicode (`/^\p{Lu}/u`, para que um texto que comece com `É` ou `Á` também seja examinado; ajuste do `@po`) (cobre `Nao autenticado`, ` invalido` das partes de template, `Laboratorio`; deixa passar `'laboratorio'`, `'invalid_request'`, `'obito'`, `'pet_not_found'`, que são chaves e tokens sem espaço e em minúsculas, **sem lista de exceções por arquivo**); (e) reprova se o texto casar com uma **lista fechada de palavras** sem acento (com `\b`, sem diferenciar maiúscula): `nao`, `invalid[oa]s?`, `obrigatori[oa]s?`, `requisic(ao|oes)`, `autorizac(ao|oes)`, `clinic[ao]s?`, `possiv(el|eis)`, `parametros?`, `paginas?`, `maximo`, `minimo`, `maxima`, `minima`, `sessao`, `extracao`, `referencia`, `evidencia`, `lancamento`, `lancado`, `operacao`, `confirmacao`, `correcao`, `recuperacao`, `alteracoes`, `sequencia`, `obito`, `auditavel`, `indisponiv(el|eis)`, `revisao`, `laboratorio`, `endereco`, `raca`, `especie`, `contem`, `avancou`, `ja`, `servico`, mais as frases `Faca login` e `anterior a data`; **não** inclui palavras que sem acento ainda são palavras (`esta`, `e`, `a`, `faca` sozinha), por isso `Faca login` entra só como frase; (f) confere que todo texto de mensagem dos 8 arquivos está em **NFC** (`texto.normalize('NFC') === texto`); (g) tem **controle positivo**: a varredura acha pelo menos um literal acentuado em cada um dos 8 arquivos (para um arquivo esvaziado ou uma varredura quebrada não passar); (h) tem **teste do detector** com fonte sintética escrita no próprio teste: reprova `'Nao autenticado'`, `` `${x} invalido` `` e `'Laboratorio'`, e aceita `'Não autenticado'`, `'laboratorio'`, `'invalid_request'` e `'pet_not_found'`. Falha antes da correção nos 76 pontos (a varredura de levantamento por árvore sintática acha 81 trechos de literal nos 76 pontos, porque cada texto de template tem mais de um trecho; acha ainda um 82º, a chave `'laboratorio'` de `ai-review.ts:286`, que a regra (d) deixa passar). **Limite declarado:** só protege os 8 arquivos; mensagem sem acento num arquivo novo não é pega (D8).
12. **AC12 (testes consumidores):** todas as linhas da tabela "Dependências por texto exato" passam a usar o texto novo, escrito à mão; os títulos de `lancamento-manual-mensagem-erro.test.ts:197` e de `api-validation-optional-number.test.ts:122` e `iter003-tutores-pets-routes.test.ts:438`, `:448`, `:487`, e o comentário de `api-validation-optional-number.test.ts:49` (que cita o texto `"invalido"`; acrescentado pelo `@po`), deixam de citar texto sem acento; nenhuma asserção é removida ou afrouxada (um `match` de fragmento só pode virar `match` do texto novo, ou `equal` do texto inteiro). Nenhum teste importa ou lê literal de produção (`grep` do `@qa` por import de mensagem).
13. **AC13 (falha antes, passa depois):** o `@dev` registra no Dev Agent Record a saída dos testes dos AC1 a AC9, AC11 e AC12 **falhando** contra o código de `82c729c` e **passando** depois, e a saída do AC10 (b) verde nos dois momentos.
14. **AC14 (gate):** da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes, com o piso de `web/tests/coverage-floor.json` respeitado ("Piso de cobertura: OK."; `src/lib/**` não pode ficar abaixo de 93/92/92; linha de base 94,11/93,36/94,13). `npm run check:migrations` segue verde por não haver migration.
15. **AC15 (mutações):** cada mutação da tabela abaixo derruba ao menos um teste; sobrevivente vira teste novo ou é declarada equivalente com o motivo.

## Mutações que `@dev` e `@qa` devem matar (AC15)

| # | Mutação | Teste que deve cair |
|---|---|---|
| M1 | Desacentuar de novo, **um por um**, cada um dos 4 textos de L1 | AC1 |
| M2 | Idem, cada um dos 8 textos de L2; nos 3 pontos de `${field} invalido` (`:185`, `:200`, `:221`) desacentuar só um | AC2, AC3 |
| M3 | Idem L3 (a frase inteira e só "página" ou só "inválida") | AC4 |
| M4 | Idem L4: cada uma das 14 mensagens e cada um dos 4 rótulos (`Referência mínima`, `Referência máxima`, `Texto da referência`, `Laboratório`) | AC5 |
| M5 | Idem L5 e L6, inclusive só um dos dois pontos de `Unidade de ${label} invalida` (`:243`, `:246`) e só um dos dois de "anterior à data" (`manual-entry.ts:73`, `ai-review.ts:268`) | AC6, AC7 |
| M6 | Idem L7 (11 pontos), inclusive só uma das duas cópias de `Sessão expirada. Faça login novamente.` e só uma das duas de `Esta clínica ainda não está pronta ...` | AC8 |
| M7 | Idem L8 (16 pontos), inclusive só um dos quatro de cada família (`Dados inválidos para ...`, `Não foi possível ...`) | AC9 |
| M8 | **Acento parcial:** acentuar só uma palavra de um texto que tem várias (`Não foi possivel validar a autorizacao`; `Esta clínica ainda nao está pronta ...`) | AC1, AC8 (comparação do texto inteiro) |
| M9 | Trocar o `status` de qualquer resposta tocada (401 vira 403 em L1.1; 404 vira 400 em L7.1; 409 vira 400 em L7.8; 413 vira 400 em L2.1) | AC1, AC2, AC8, AC9 |
| M10 | Trocar o `code` (`CLINIC_REQUIRED` vira `FORBIDDEN`; `TENANT_NOT_READY` vira `STATE_CONFLICT`; `DEATH_WORKFLOW_UNAVAILABLE` vira `CONFLICT`; `CSRF_REJECTED` vira `VALIDATION`) | AC1, AC2, AC8, AC9 |
| M11 | Mudar uma palavra além do acento (`pronta` vira `preparada`; `Informe` vira `Selecione`; `Origem` vira `Fonte`) | AC5 a AC8 (texto inteiro) |
| M12 | Mexer na pontuação (pôr ponto em `Laudo inválido`; tirar o ponto de `Paciente não encontrado.`; tirar o ponto de `Chave de envio inválida.`) | AC4, AC8, AC9 |
| M13 | Reordenar verificações: em `requiredText` testar `obrigatório` antes do tipo; em `optionalNumber` testar casas antes de inteiro; em `mapReserveLaudoUploadError` testar `invalid_request` antes de `pet_not_found`; em `mapTenantWriteRpcError` testar `23505` antes de `22023` ou `death_workflow_required` depois do 400 genérico | AC3, AC8, AC9, AC10 (b) |
| M14 | Acentuar contrato por engano: `'laboratorio'` ou `'interpretacao_ia'` em `REVIEWED_RESULT_KEYS`; `includes('pet_not_found')` com acento; o enum `'obito'` | `iter002-laudo-ia-flow.test.ts:178`, AC8/AC9 (os tokens do banco continuam disparando), AC11 (d) não reprova chave minúscula sem espaço |
| M15 | Ecoar o valor digitado na mensagem (`${field} inválido: ${String(value)}`) | AC10 (c) |
| M16 | `ApiCsrfError` passa a ignorar o parâmetro `message` | AC2 (b) |
| M17 | Acentuar só no teste: texto novo no teste, código sem mudança; ou o teste passa a importar/ler o texto de produção | AC13 (vermelho registrado); o `@qa` confere por `grep` |
| M18 | Reintroduzir texto sem acento em cada um dos 8 arquivos: literal inteiro, parte de template (` invalido`), rótulo (`Laboratorio`), a 2ª frase de um texto composto (`... Recarregue a pagina ...`) | AC11 (e), (h) |
| M19 | Letra acentuada em forma decomposta (`a` + U+0303) em um texto | AC11 (f) |
| M20 | Esvaziar um dos 8 arquivos ou renomeá-lo | AC11 (b), (g) |
| M21 | Guardrail: a regra (d) deixa de existir (todo literal é varrido), o que passaria a reprovar a chave `'laboratorio'` e o token `'pet_not_found'` | AC11 (h) (o teste do detector exige que ambos passem) |

Mutantes equivalentes, se houver, são declarados com o motivo.

## Tarefas

- [x] 1. Reproduzir o vermelho: escrever à mão os testes dos AC1 a AC9 e AC12 com os textos novos; rodar contra `82c729c` e guardar a saída (AC13).
- [x] 2. `web/src/lib/server-api-response.ts`, `web/src/lib/api-validation.ts`, `web/src/lib/lab/lab-submission.ts`: trocar só os literais de L1 a L3 (AC1 a AC4).
- [x] 3. `web/src/lib/lab/local-extraction/reviewed-result.ts`, `web/src/lib/lab/manual-entry.ts`, `web/src/lib/lab/ai-review.ts`: trocar só os literais e rótulos de L4 a L6 (AC5 a AC7).
- [x] 4. `web/src/lib/lab/laudo-reservation.ts` e `web/src/lib/tenant-write-rpc.ts`: trocar só os literais de L7 e L8 (AC8, AC9).
- [x] 5. Atualizar os testes consumidores da tabela "Dependências" (AC12), inclusive o E2E `api-security.spec.ts:32` e os títulos.
- [x] 6. Guardrail novo (AC11), com o teste do detector; conferir que passa só depois da tarefa 4.
- [x] 7. Rodar, da raiz, `npm run lint`, `npm run typecheck`, `npm test`, `npm run check:migrations`; registrar contagem de testes e cobertura antes e depois (AC14).
- [x] 8. Preparar para o `@qa` as mutações M1 a M21 (comando e diff de cada uma), rodar e registrar (AC15).
- [x] 9. `git diff --name-only`, File List, Dev Agent Record, Change Log (AC10).

## Riscos

1. **Texto de duas origens no mesmo alerta, até a parte 2.** Enquanto a parte 2 não entrar, rótulos passados pelas rotas (`Especie`, `Raca`, `Endereco`) continuam sem acento dentro de frases acentuadas por esta story (por exemplo `Especie é obrigatório`). É aceito: cada parte vira um PR próprio, e a parte 2 acerta os rótulos.
2. **Gênero.** `Referência mínima 1 inválido` e `Laboratório inválido` ficam no masculino por causa do auxiliar genérico (D4). Não é regressão (hoje é `Referencia minima 1 invalido`), mas parece estranho a um leitor atento.
3. **Mensagens sem teste hoje.** A maioria dos 76 pontos não tem asserção; quem desacentuar não quebra nada. Os ACs fecham isso ponto a ponto e o guardrail (AC11) fecha o resto; o `@qa` confere por mutação (M1 a M8).
4. **Falso positivo do guardrail.** O guardrail pode reprovar texto legítimo se alguém precisar de uma palavra que sem acento é palavra válida, ou de uma chave com espaço ou maiúscula. A lista é fechada e **sem lista de exceções**, para não virar buraco; se aparecer um caso real, a mudança é no guardrail, com revisão. `web/src/lib/lab/local-extraction/parameter-catalog.ts` tem **aliases sem acento de propósito** (`proteinas totais`, `leucocitos`, `fosforo inorganico`...: são formas normalizadas para casar com OCR): o guardrail **não pode** varrer `src/lib/**` inteiro (D8).
5. **Piso de cobertura.** Esta story só acrescenta testes (cobre linhas hoje descobertas). Se o `@dev` extrair função nova em `src/lib/**`, ela precisa de cobertura 100% (o piso é 93/92/92).
6. **E2E fora do gate local.** `api-security.spec.ts:32` é editado mas só roda no CI/E2E (Playwright com servidor). Se o CI do PR o reprovar, é o literal; o `@qa` confere por leitura que o texto bate com AC1 (a).
7. **Conflito com a parte 2 e com a B-58.** A parte 2 e esta mexem em testes diferentes na maior parte, mas `frontend-safety.test.ts` (esta: `:437-451`; parte 2: `:1146`, `:1164`) e `lancamento-manual-mensagem-erro.test.ts` (esta: `:107`, `:113`, `:199`; parte 2: `:81`, `:86`, `:113`, `:144`, `:153`) são tocados pelas duas, em linhas diferentes. Rebasear antes do PR. A B-58 só edita `results-local/route.ts`, que nenhuma das duas partes toca.

## Decisões abertas para o @po (propostas do `@sm`; decididas em "Decisões do @po")

- **D1 — Recorte.** (a) uma story só; (b) duas: **parte 1 = `src/lib/**` (esta, REL-FIX-021)**, **parte 2 = `src/app/**` (REL-FIX-022)**. Números: (a) 118 pontos em 20 arquivos de produção, 11 arquivos de teste existentes a editar (44 linhas), guardrail para 20 arquivos, testes novos de texto para as rotas que hoje só conferem status e `code` (e um teste de handler para `concluir`, que não tem nenhum), estimativa 1 d, **um** PR. (b) parte 1 = 76 pontos, 8 arquivos de produção, 10 arquivos de teste (36 linhas), 0,5 d; parte 2 = 42 pontos, 12 arquivos, 3 arquivos de teste existentes (8 linhas) mais testes novos nas rotas, 0,5 d; **dois** PRs, cada um com um ciclo `@sm`-`@po`-`@dev`-`@qa`-`@devops`. **Recomendação: (b).** Razões: o revisor confere texto por texto, e 118 literais numa só revisão aumentam a chance de acento errado passar; a parte 1 é independente (não depende de rota nenhuma) e é a que alcança várias telas, então entra primeiro; cada parte tem um guardrail de lista fechada do tamanho certo; um defeito numa parte não segura a outra. Custo de (b): um ciclo de story a mais. Se o `@po` escolher (a), esta story absorve a seção "Fora de escopo, parte 2" e o guardrail passa a listar os 20 arquivos.
- **D2 — Entram `ai-review.ts`, `manual-entry.ts` e `tenant-write-rpc.ts`?** A linha B-59 não os cita pelo nome (o `ai-review.ts` e o `manual-entry.ts` são a validação das rotas `review` e `exames-manuais`, que ela cita; o `tenant-write-rpc.ts` é de onde `tutores` e `pets` tiram o texto, que ela cita "só por `grep`"). **Recomendação: entram** (32 dos 76 pontos): são `src/lib/**`, a mesma classe de defeito, e deixá-los de fora faria o guardrail por pasta nascer com buraco. Se recusar, saem os grupos L5, L6 e L8, AC6, AC7, AC9 e as linhas correspondentes da tabela; a parte 1 cai para 44 pontos em 5 arquivos.
- **D3 — Só acentuar, pontuação e palavras como hoje.** Mesma decisão D1 da `REL-FIX-019`: `Laudo invalido.` (com ponto, nos módulos de `laudo-reservation.ts`) e `Laudo invalido` (sem ponto, nas rotas) continuam diferentes entre si. Alinhar a pontuação é outra mudança.
- **D4 — Rótulos e gênero.** Rótulos de campo passados como argumento (`Laboratório`, `Referência mínima N`, `Texto da referência N`) são acentuados porque aparecem no texto final; o gênero do adjetivo (`... inválido` para rótulo feminino) **não** é corrigido, porque exige mudar a assinatura de `requiredText`/`optionalText`/`optionalNumber` e dos auxiliares de data (lógica). **Recomendação:** só acentuar, e abrir linha de plano só se o dono se incomodar com `Referência mínima 1 inválido`.
- **D5 — Crase.** `Data do resultado anterior a data de coleta` vira `... anterior à data de coleta` (L5.6 e L6.7). É acento (a → à), não troca de palavra; sem a crase o texto fica errado mesmo com tudo acentuado. **Recomendação: entra.** Se recusar, os dois textos ficam como hoje e saem do guardrail (`anterior a data`).
- **D6 — Os testes que usam o texto antigo como entrada fingida** (`lancamento-manual-mensagem-erro.test.ts:107`, `:113`, `:199`; tipo B). Eles seguiriam verdes sem edição (a lógica decide pelo `code`), mas a linha do plano manda atualizar e o título diz "texto do servidor sem acento". **Recomendação: atualizar** para o texto novo; o caso "decide só pelo código" continua provado porque cada caso já testa dois textos de servidor diferentes.
- **D7 — Estimativa.** O plano deu 0,5 d para a linha inteira. O levantamento achou 118 pontos: a linha cita, pelo nome ou por `grep`, cerca de 83; os outros 35 são de grupos que ela não cita (rotas `reserve` e `active-clinic`, `ai-review.ts`, `manual-entry.ts`, `tenant-write-rpc.ts`), e a rota `concluir` não tem teste de handler. **Proposta:** 0,5 d para cada parte (1 d no total); o `@po` ajusta a linha B-59 do plano para refletir.
- **D8 — Alcance do guardrail.** **Recomendação:** lista fechada (8 arquivos aqui, 12 rotas na parte 2), sem lista de exceções. Alternativa: varrer `src/lib/**` e `src/app/api/**` inteiros com uma lista de exceções por motivo (`parameter-catalog.ts` com aliases sem acento de propósito; `lab-free/storage.ts` e `blog.ts` e `supabase/service.ts` e `keep-alive/route.ts`, que têm texto sem acento fora desta story); pega arquivo novo, mas a lista de exceções vira o ponto fraco e o `@qa` tem de manter a lista junto da próxima story.
- **D9 — Quem fecha TEST-RF19-01 e TEST-RF19-02** (gate da `REL-FIX-019`, "na B-60 ou na B-59"). Ambos são do componente `LocalExtractionReview.tsx` e de `local-review.ts`, que esta story não toca. **Recomendação: B-60** (que mexe no mesmo componente). Fica fora daqui.

## Validação do @po (Pax, 2026-12-07, worktree `wt-b59` em `edd6f32`, árvore `web/` igual a `82c729c`)

**Veredito: GO, 9/10.** Status Draft → Ready. D1 a D9 fechadas em "Decisões do @po" (abaixo). Ajustes feitos nesta validação (todos marcados no Change Log): estimativa 0,5 d → 0,75 d (D7); AC2 (d) com a condição do `content-length`; AC11 (d) com maiúscula em Unicode; AC12 com o comentário `api-validation-optional-number.test.ts:49`; linha da tabela "Dependências" `local-extraction.test.ts:237` → `:236`; a linha `B-59b` do `@sm` trocada pelos textos B-59 (ajustada), B-63 e B-64. Nenhuma decisão em aberto para o `@dev`.

### Checklist de 10 pontos (`validate-next-story`)

| # | Ponto | Nota | Observação |
|---|---|---|---|
| 1 | Título e objetivo claros | 1 | Acentuar 76 textos de 8 módulos compartilhados; nada de comportamento muda |
| 2 | Descrição completa (problema, estado atual) | 1 | Levantamento conferido pelo `@po` (amostra de 49 pontos abaixo e varredura própria por árvore sintática dos 8 arquivos inteiros): 76 pontos, nenhum faltando, nenhum a mais |
| 3 | Critérios de aceite testáveis | 1 | Texto novo letra a letra, `deepEqual` com status e `code`, um caso por mensagem, vermelho antes, mutações; dois ACs precisados (AC2 (d), AC11 (d)) |
| 4 | Escopo dentro e fora definido | 1 | Dentro: 8 arquivos de `src/lib/**`. Fora, com destino: rotas (B-63), WhatsApp (B-64), cron, `blog.ts`, `service.ts`, `lab-free/storage.ts`, Edge Function, `parameter-catalog.ts`, concordância (pendência P-1) |
| 5 | Dependências mapeadas | 1 | B-40 na base; B-58 não conflita (só `results-local/route.ts`); `main` mudou desde `82c729c` só em `coverage-floor.mjs` e no teste dele (`git diff 82c729c origin/main -- web/`), nada desta story; ordem com a parte 2 decidida (D1) |
| 6 | Estimativa compatível | 0,5 | 0,5 d do `@sm` subestima: 76 trocas, cerca de 80 asserções novas, guardrail com teste do detector e M1 a M21 ponto a ponto (a `REL-FIX-019` levou 0,25 d para 8 textos e 84 mutações). Revista para 0,75 d (D7) |
| 7 | Valor claro | 1 | Português correto nas telas `results-local`, revisão da IA, upload, lançamento manual e óbito; regra guardada por teste nos 8 arquivos |
| 8 | Riscos documentados | 1 | 7 riscos com tratamento; o `@po` acrescentou a concordância como pendência P-1 e o limite do guardrail (D8) |
| 9 | Critério de pronto | 1 | AC13 (vermelho e verde registrados), AC14 (gate e piso), AC15 (M1 a M21) |
| 10 | Alinhamento com plano e com o código | 0,5 | A linha B-59 não cita `manual-entry.ts`, `ai-review.ts` e `tenant-write-rpc.ts` pelo nome e estima 0,5 d para o todo; resolvido por D1, D2, D7 e pelo texto ajustado da linha. Meio ponto a menos porque nenhuma tela foi vista em navegador (fica com o dono, A-09) |

Total 9.

### O que o `@po` conferiu no código (árvore `82c729c`)

- **Amostra de 49 dos 76 pontos, nos 8 arquivos, por leitura com linha:** L1.1 a L1.4 (`server-api-response.ts:29`, `:31`, `:33`, `:34`, com os `code` de `:28`, `:30`, `:32`); L2.1 (`:21`), L2.2 (`:27`, parâmetro com valor padrão), L2.3 (`:93`, condição `!Number.isSafeInteger(maxBytes) || maxBytes <= 0` em `:92`), L2.4 (`:150`), L2.5 (`:166`), L2.6 (`:185`, `:200`, `:221`), L2.7 (`:189`), L2.8 (`:227`); L3.1 (`lab-submission.ts:26`); L4.1, L4.2, L4.3, L4.6, L4.8, L4.9, L4.10, L4.12, L4.16, L4.18 (`reviewed-result.ts:26`, `:34`, `:41`, `:85`, `:101`, `:102`, `:98`, `:106`, `:144`, `:157`); L5.3, L5.4, L5.6, L5.7 (`manual-entry.ts:55`, `:61`, `:73`, `:83`); L6.4, L6.5, L6.6, L6.9 e a chave `'laboratorio'` (`ai-review.ts:234`, `:243`, `:246`, `:296`, `:286`); L7.1 a L7.11 inteiros com status e `code` (`laudo-reservation.ts:24` a `:81`); L8.1, L8.9, L8.10, L8.14, L8.16 (`tenant-write-rpc.ts:39`, `:41`, `:83`, `:98`, `:113`) com o mapeamento de status de `:79-135`. Tudo bate letra a letra, linha a linha, com status e `code`.
- **Varredura própria dos 8 arquivos inteiros** (script descartável do `@po` com o pacote `typescript` de `web/node_modules`, fora do repositório): listei **todos** os literais com espaço ou maiúscula inicial e li um por um. Nenhum literal de mensagem sem acento ficou fora dos 76 pontos; os que ficam como estão (`Content-Type deve ser application/json`, `JSON deve ser um objeto`, `Texto do valor`, `Unidade`, `Data de coleta no futuro`, `Analito desconhecido`, `Informe a unidade de`, os de `mapLabSubmissionError` e `mapConfirmReviewError`) estão certos. Rodando o detector exatamente como o AC11 (e) o descreve: **81 trechos de mensagem reprovados e 1 trecho fora da regra (d), a chave `'laboratorio'` de `ai-review.ts:286`**, como a story diz. Nenhum `code` (`CLINIC_REQUIRED`, `TENANT_NOT_READY`, `DEATH_WORKFLOW_UNAVAILABLE`...) é reprovado: o `_` conta como letra de palavra para `\b`, então `clinic[ao]` não casa com `CLINIC_`.
- **Nenhum cliente decide pelo texto destas mensagens.** `grep` em `web/src` por `.includes(`/`.startsWith(`/`.match(`/`.test(` e `===`/`!==` sobre `error`/`message`: só aparecem `LoginForm.tsx:135` e `RecoverForm.tsx:63`, `:66` (texto do Supabase Auth, em inglês), `laudo-reanalysis.ts:221`, `:224` (texto da Edge Function, já acentuado), `pets/[id]/obito/route.ts:75` (`row-level` do Postgres) e `tenant-write-rpc.ts:64`, `:77` (token do banco). `grep` dos textos antigos em `web/src` fora dos 8 arquivos: só as rotas da parte 2 e `blog.ts`. Fora de `web/`, nenhum doc, runbook, SQL ou YAML cita os textos (só o plano e as stories). Afirmação central de risco **confirmada**.
- **Testes que fixam o texto:** as 36 linhas em 10 arquivos conferem, com uma correção de linha (`local-extraction.test.ts:236`, não `:237`). `grep` amplo nos testes achou ainda o comentário `api-validation-optional-number.test.ts:49` (cita `"invalido"`; entra no AC12) e o comentário `local-extraction.test.ts:238` (prosa sem acento, não cita mensagem; fica). O resto dos acertos do `grep` é chave de dado (`extracao_local`, `referencia_texto`), texto de PDF sintético do E2E (`local-extraction-auth.spec.ts:24`) ou da parte 2.
- **E2E `api-security.spec.ts:32`:** `toEqual` do corpo inteiro para 10 mutações anônimas (`:3-14`); as 10 rotas devolvem o 401 por `authorizationFailureJson` (conferido em `results-local`, `reserve`, `abandon`, `active-clinic`, `obito`, `tutores`, `export`), e o texto antigo só existe em `server-api-response.ts`; logo a troca de `:32` é uma só e consistente com o AC1 (a).
- **Telas (amostra):** `AiResultReview.tsx:72`, `:101` (`body?.error`), `LaudoUploader.tsx:383-389` (401 com texto próprio; resto mostra `reserveBody.error`), `ManualExamForm.tsx:194` (`result.error` fora do caso ambíguo; `client-mutation.ts:101-107` trata status 500 ou mais como ambíguo), `TutorPetActions.tsx:130-135` (`result.error`). Batem com a coluna "Tela".
- **Fora de escopo (amostra):** `supabase/service.ts:21`, `lab-free/storage.ts:208`, `:271` (`console.warn`), `blog.ts:35`, `:58`, `keep-alive/route.ts:55`, `:122`, `:138` conferidos. `LaudoUploader.tsx:40-42` é o `href` do botão "Falar com suporte" (`:887`): **chega ao usuário** (texto pronto no WhatsApp).
- **Rótulos com acento já existentes que se juntam às frases novas:** `pet-death.ts:43`, `:53`, `:58`, `:59` passam `Data do óbito`, `Motivo clínico do óbito`, `Observações clínicas`, `Confirmação do nome do paciente` (ver P-1).

## Decisões do @po (2026-12-07)

- **D1 — Duas stories: (b).** Parte 1 = esta (`REL-FIX-021`, B-59, `src/lib/**`, 76 pontos em 8 arquivos); parte 2 = `REL-FIX-022`, linha nova **B-63** (`src/app/**`, 42 pontos em 12 arquivos). Cada uma vira um PR. Razões: revisão texto por texto de 118 literais num só PR é onde acento errado passa; a parte 1 não depende de rota e alcança mais telas; cada guardrail nasce do tamanho do seu PR. **Ordem:** a B-63 vem **depois** da B-59 (não "em qualquer ordem"): ela estende o mesmo guardrail (AC11) com os 12 arquivos em vez de criar um segundo, e as duas tocam `frontend-safety.test.ts` e `lancamento-manual-mensagem-erro.test.ts:113` (a mesma linha tem um texto de cada parte). Textos das linhas em "Texto proposto para o plano".
- **D2 — Entram `manual-entry.ts`, `ai-review.ts` e `tenant-write-rpc.ts` (32 pontos).** São a validação das rotas que a linha B-59 cita (`exames-manuais`, `review`) e a fonte do texto de `tutores` e `pets` (que ela cita por `grep`); mesma classe de defeito; deixá-los fora obrigaria uma terceira story para os mesmos módulos e deixaria `Laboratorio`/`parametro` sem acento na mesma tela em que `reviewed-result.ts` já estaria corrigido. A linha B-59 ajustada passa a citá-los.
- **D3 — Só acento.** Palavras, pontuação, ordem e maiúsculas como hoje. `Laudo inválido.` (com ponto, `laudo-reservation.ts:78`) e `Laudo inválido` (sem ponto, rotas da parte 2) continuam diferentes. Atenção para o `@dev`: em `Esta clínica ainda não está pronta ...` (L7.2, L7.7) o primeiro `Esta` é pronome e **não** ganha acento; só o segundo (`está`); `e obrigatório` vira `é obrigatório` (L2.7) e `ja` vira `já` (L7.8, L8.9). Os textos finais são os dos AC1 a AC9, que já seguem isso.
- **D4 — Rótulos acentuados; gênero como hoje.** Exceções à regra "só o literal da mensagem", texto por texto (todas só de grafia, nenhuma palavra nova): `Referencia minima ${n}` → `Referência mínima ${n}` (`reviewed-result.ts:101`), `Referencia maxima ${n}` → `Referência máxima ${n}` (`:102`), `Texto da referencia ${n}` → `Texto da referência ${n}` (`:106`), `Laboratorio` → `Laboratório` (`reviewed-result.ts:157`, `manual-entry.ts:83`, `ai-review.ts:274`). A concordância (`Referência mínima 1 inválido`) **não** muda aqui: exige mudar a assinatura dos auxiliares (lógica). Vira a pendência **P-1** (abaixo), sem ampliar o escopo.
- **D5 — Crase entra:** `Data do resultado anterior a data de coleta` → `Data do resultado anterior à data de coleta` (`manual-entry.ts:73`, `ai-review.ts:268`). Razão: "anterior" rege a preposição "a", e "data" pede o artigo "a"; a contração se escreve "à". É acento grave, não palavra nova nem pontuação, logo cabe na regra da linha B-59. Sem ela o texto continua errado depois de uma story cujo objetivo é português correto. A frase `anterior a data` fica no guardrail (AC11 (e)).
- **D6 — Atualizar os testes de entrada fingida** (`lancamento-manual-mensagem-erro.test.ts:107`, `:113`, `:199`) e o título de `:197`. A prova "decide só pelo `code`" continua, porque cada laço já usa dois textos de servidor diferentes (`:107`, `:113`). Em `:113` só o primeiro texto muda nesta story; o terceiro (`Nada foi salvo: tente salvar de novo.`) é da B-63.
- **D7 — Estimativa: 0,75 d para esta parte e 0,5 d para a B-63** (1,25 d no total, contra 0,5 d do plano). Razão da parte 1 no ponto 6 do checklist. A parte 2 tem menos pontos, mas precisa de teste de texto em rotas que hoje só conferem status e `code` e de um teste de handler para `concluir` (sem nenhum hoje; viabilidade com o harness não conferida pelo `@sm`): 0,5 d com esse risco declarado na linha.
- **D8 — Guardrail de lista fechada, sem lista de exceções (recomendação do `@sm` aceita), com o ajuste da maiúscula Unicode no AC11 (d).** Razões: varrer `src/lib/**` inteiro reprovaria os aliases sem acento de propósito de `parameter-catalog.ts` e os textos fora de escopo (`blog.ts`, `service.ts`, `lab-free/storage.ts`), e a lista de exceções viraria o ponto fraco. Falso positivo conferido: com a regra (d), chaves e tokens minúsculos sem espaço (`'laboratorio'`, `'obito'`, `'pet_not_found'`, `'invalid_request'`) passam, e os `code` em maiúsculas não casam (ver "O que o `@po` conferiu"). **O que o guardrail deixa de vigiar (limite aceito e declarado):** arquivo novo ou qualquer outro arquivo de `src/lib/**`; comentários; texto que vira mensagem sem ser literal (montado de variável); palavras que sem acento ainda são palavras (`esta`, `e`, `a`, `faca` sozinha); palavras fora da lista fechada; literal de mensagem em minúsculas e sem espaço. A B-63 estende a lista com os 12 arquivos no mesmo guardrail (D1).
- **D9 — `TEST-RF19-01` e `TEST-RF19-02` ficam na B-60.** A linha B-60 do plano já os traz (`docs/plano-conclusao-2026-12.md:120`, conferido); esta story não toca `LocalExtractionReview.tsx` nem `local-review.ts`.
- **Fora das duas partes (confirmado):** cron `keep-alive` (resposta lida por monitoramento, rota sob `CRON_SECRET`, fixada por `api-handlers-cron.test.ts`; não chega a pessoa pela UI), `blog.ts` (erros de build; `:80-88` não conferido se algum chega a uma página), `supabase/service.ts:21` (configuração do servidor), `lab-free/storage.ts:208`, `:271` (`console.warn` no navegador), `supabase/functions/parse-laudo/**` (Edge Function, corte previsto na D-03), `parameter-catalog.ts` (não mexer). **Corrigido:** `LaudoUploader.tsx:40-42` chega ao usuário e ganha linha própria, **B-64** (não cabe na B-63, que é de rotas de `src/app/**` com guardrail próprio; é um texto de componente, não mensagem de erro de API).

### Pendências registradas (não ampliam esta story)

- **P-1 — Concordância nos auxiliares de validação.** Depois desta story, textos corretos de acento mas estranhos de concordância podem chegar a quem usa: `Referência mínima 1 inválido`, `Referência máxima 1 inválido` (lançamento manual e `results-local`), `Data do óbito é obrigatório` e `Confirmação do nome do paciente é obrigatório` (toast do registro de óbito, rótulos de `pet-death.ts:43`, `:59`, que já têm acento; hoje saem `... e obrigatorio`), `Observações clínicas inválido` (`pet-death.ts:58`, só com valor que não é texto), `Campo aceita no máximo 1 casas decimais` (número; peso usa 3, não chega à tela). Não é regressão: hoje são os mesmos textos sem acento. Se algum desses chega de fato à tela com o formulário atual (validação do lado do cliente antes do envio) **não foi conferido**. Corrigir exige mudar a assinatura de `requiredText`/`optionalText`/`optionalNumber` e dos auxiliares de data (gênero e número do rótulo) ou reescrever as frases: é lógica e é redação, logo é decisão do dono (pergunta 1).

### Perguntas para o dono

1. **(não bloqueante)** A pendência P-1 (concordância) vira linha própria do plano? Se sim, prefere frases neutras (por exemplo `Preencha: Data do óbito`) ou concordância pelo gênero do rótulo? O `@po` não numerou a linha; se o dono quiser, o orquestrador dá o próximo número livre.
2. **(não bloqueante)** Na B-64, o texto pronto do WhatsApp fica só acentuado (`Olá! ... Não enviarei dados do paciente por aqui.`) ou o dono quer revisar a redação (por exemplo, trocar "Lab Evolution" pelo nome atual do produto)? A linha B-64 foi escrita como "só acento"; outra redação é decisão do dono.

### Texto proposto para o plano (o orquestrador cola; o `@po` não edita o plano)

**Linha B-59 ajustada** (substitui a atual, `docs/plano-conclusao-2026-12.md:119`):

| B-59 | Mensagens sem acento fora da `results-local`, parte 1: módulos compartilhados de `web/src/lib/**` (story `REL-FIX-021`, GO 9/10 do `@po`; origem: D6 da `REL-FIX-019`; a parte 2, as rotas de `web/src/app/**`, é a B-63). 76 pontos em 8 arquivos, conferidos em `82c729c`: `authorizationFailureJson` (`web/src/lib/server-api-response.ts:29-34`), as classes e auxiliares de `web/src/lib/api-validation.ts` (10 pontos), a chave de envio (`web/src/lib/lab/lab-submission.ts:26`), a validação do resultado local (`web/src/lib/lab/local-extraction/reviewed-result.ts`, 18), do lançamento manual (`web/src/lib/lab/manual-entry.ts`, 7) e da revisão da IA (`web/src/lib/lab/ai-review.ts`, 9), os erros da reserva e do abandono do laudo (`web/src/lib/lab/laudo-reservation.ts`, 11) e das escritas de tutor e paciente (`web/src/lib/tenant-write-rpc.ts`, 16). Acentuar texto por texto, sem mudar status, `code`, ordem, log, palavras nem pontuação; exceções só de grafia: crase em "anterior à data" e rótulos de campo acentuados (`Laboratório`, `Referência mínima`...); a concordância de gênero fica como hoje. Guardrail novo de lista fechada com os 8 arquivos. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-40 | 0,75 d | Testes com os literais novos escritos à mão, por igualdade do texto inteiro, um caso por mensagem, inclusive os que hoje fixam o texto sem acento (`laudo-reservation-contracts.test.ts:19`, `iter002-laudo-ia-flow.test.ts:200-204` e `:261-262`, `api-validation-optional-number.test.ts`, `local-extraction.test.ts`, `lancamento-manual-mensagem-erro.test.ts:107`, `:113`, `:199` e o E2E `api-security.spec.ts:32`); nenhuma mudança de status ou `code`; guardrail verde; `lint`, `typecheck` e `test` verdes com o piso de cobertura |

**Linha nova B-63** (logo depois da B-62):

| B-63 | Mensagens sem acento nas rotas (`web/src/app/**`), **parte 2 da B-59** (story `REL-FIX-022`; a parte 1, os módulos compartilhados de `web/src/lib/**`, é a `REL-FIX-021`). 42 pontos em 12 arquivos, levantados pelo `@sm` em `82c729c` (a conferir de novo pelo `@sm` da parte 2): `laudos/[id]/review` (`:49`, `:85`, `:88`, `:108`), `review/reject` (`:33`, `:65`, `:68`), `abandon` (`:34`), `status` (`:25`, `:41`, `:45`), `laudos/reserve` (`:59`), `lab/pacientes/[petId]/exames-manuais` (`:42`, `:78`, `:81` e o tutor sem "nesta tentativa" em `:96`), `lab/active-clinic` (`:36`, `:59`), `auth/redefinir-senha/concluir` (`:38`, `:46`, `:56`, `:64`, `:72`), `pets` (`:69`, `:70`, `:78`, `:79`, `:84`, `:90`), `pets/[id]` (`:41`, `:93`, `:99`, `:100`, `:104`, `:110`, `:116`), `tutores` (`:105`, `:109`, `:110`) e `tutores/[id]` (`:74`, `:138`, `:139`). Acentuar texto por texto, sem mudar status, `code`, ordem, log, palavras nem pontuação (`Laudo inválido` segue sem ponto nas rotas), e alinhar "nesta tentativa" no tutor do lançamento manual (e os literais sintéticos de `web/tests/unit/frontend-safety.test.ts:1146` e `:1164`). Decidir na story o rótulo que vem da chave em `tutores/[id]/route.ts:119-132` (`endereco invalido`; acentuar exige mapa de rótulos). O guardrail da `REL-FIX-021` passa a listar também os 12 arquivos (um só guardrail). Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-59 (rebase depois do merge dela: `frontend-safety.test.ts` e `lancamento-manual-mensagem-erro.test.ts:113` são tocados pelas duas) | 0,5 d | Nenhum `status` ou `code` muda; texto de cada ponto fixado por igualdade do corpo inteiro, inclusive os que hoje fixam o texto (`api-handlers-lab.test.ts:933`, `lancamento-manual-mensagem-erro.test.ts:81`, `:86`, `:113`, `:144`, `:153`), teste de texto nas rotas que hoje só conferem status e `code` e teste de handler para `concluir` (hoje sem nenhum); guardrail com os 20 arquivos verde; `lint`, `typecheck` e `test` verdes com o piso de cobertura |

**Linha nova B-64** (logo depois da B-63):

| B-64 | Texto pronto do WhatsApp no botão "Falar com suporte" do envio de laudo (`web/src/components/lab/LaudoUploader.tsx:40-42`, usado em `:887`, no alerta de falha do envio) sai sem acento: "Ola! Tive uma falha ao processar um laudo no Lab Evolution e preciso de suporte. Nao enviarei dados do paciente por aqui."; quem clica vê o texto na caixa do WhatsApp e o envia ao suporte. Acentuar só "Olá" e "Não", sem mudar palavras, pontuação, o número nem o `encodeURIComponent` (o botão flutuante do site já usa "Olá!", `web/src/components/marketing/WhatsAppFloat.tsx:22`) (origem: validação da `REL-FIX-021` pelo `@po`). Baixa prioridade | `@sm` `@po` `@dev` `@qa` | — | 0,1 d | Teste que falha antes e passa depois e compara por igualdade o texto decodificado do link ("Olá! Tive uma falha ao processar um laudo no Lab Evolution e preciso de suporte. Não enviarei dados do paciente por aqui."); domínio e número do link iguais aos de hoje; `lint`, `typecheck` e `test` verdes |

### Riscos julgados pelo `@po`

- **E2E fora do gate local** (`api-security.spec.ts:32`): aceito. É um `toEqual` do corpo inteiro e o texto vem de um único literal (`server-api-response.ts:29`); o AC1 (a) prova o mesmo texto no gate local pelo harness. O `@qa` confere `:32` por leitura contra AC1 (a), e o CI do PR roda o E2E (condição do PR, como na `REL-FIX-019`).
- **Invariante 7 (sem PII):** conferido. As partes dinâmicas dos 76 pontos são só `${index + 1}`, `${field}` (rótulo fixo do código), `${analyte.label}` (catálogo) e `${decimals}` (constante da rota); nenhum valor digitado, nome, e-mail ou path entra em mensagem; nenhum `console.*` é tocado. AC10 (c) e M15 guardam isso.
- **Nenhum `status`/`code` muda:** AC10 (a) exige diff só de literal; M9, M10 e M13 matam troca de status, de `code` e de ordem. Os `includes(...)`/`token ===` de `laudo-reservation.ts` e `tenant-write-rpc.ts` comparam tokens do banco e ficam como estão (M14).
- **Texto de duas origens no mesmo alerta até a B-63** (risco 1 do `@sm`): aceito pela ordem B-59 antes da B-63.

## Dev Notes conferidas no código

1. **Padrão dos testes de lib:** `node:test` com import relativo com extensão (`../../src/lib/lab/laudo-reservation.ts`, como `laudo-reservation-contracts.test.ts:4-6`). O runner usa `--experimental-strip-types` (`web/scripts/run-unit-tests.mjs`): nada de sintaxe só de TypeScript que não possa ser removida (enum, parâmetro de propriedade).
2. **Rotas:** `register('./support/route-module-hooks.mjs', import.meta.url)` e `route-test-harness.ts` (`setupClinical`, `jsonRequest`, `readJson`, `IDS`, `SENTINEL`), como em `api-handlers-laudos.test.ts:1-33`. `server-api-response.ts` **não carrega sem os hooks** (`Cannot find module '.../next/server'`: conferido por execução).
3. **Casos de teste prontos no harness:** `iter003-tutores-pets-routes.test.ts:214-221` (nome obrigatório) e `:376-377` (peso); `api-handlers-laudos.test.ts:56-59` e `:300-302` cobrem 401/403 de `authorizationFailureJson` só por status e `code` (conferi esses; os de `api-handlers-lab.test.ts` não li um a um).
4. **`.ts` com imports relativos em `src/lib`:** os arquivos desta story importam com extensão (`'./security-telemetry.ts'`); não trocar por `@/` nem mexer em `import`.
5. **Dados que não se acentuam** (listados no ponto 3 de "Comportamento esperado"): em `laudo-reservation.ts` e `tenant-write-rpc.ts` os `includes('...')` e `token === '...'` comparam tokens em inglês do banco.
6. **Mensagens com parte dinâmica:** só número de item (`${index + 1}`) e rótulo fixo; `${analyte.label}` vem do catálogo (`Creatinina`, `Hemácias`...). Nada de valor do usuário.
7. **Guardrail:** existe precedente de varredura por árvore sintática em `guardrails/guardrails-sem-import.test.ts:20-47` (percorre nós com `ts.createSourceFile`). O mesmo arquivo exige, para todo `*.test.ts` em `guardrails/`, a primeira linha de `:13` e a frase "Não conta para a cobertura (ITER-004 AC3, AC6)." (`:58-64`) e proíbe `import` de código de `src/` (`:50-56`; só `node:*` e `typescript` passam, `:14`). `web/node_modules/typescript` está instalado (o guardrail já o importa).
8. **Cobertura:** hoje descobertas e que os testes novos cobrem: `api-validation.ts:38-42` (`resolveExpectedHost`, não é desta story), `:93-94`, `reviewed-result.ts:26-27`, `:34-35`, `:76-77`, `:93-94`, `:104-105`, `:108-109`, `:124-125`, `:144-145`, `manual-entry.ts:38-39`, `ai-review.ts:213-214`, `tenant-write-rpc.ts:91-92`.
9. **CRLF/encoding:** gravar em UTF-8 sem BOM, LF; os arquivos já têm acento em comentários e outros textos (`web/src/lib/lab/laudo-reanalysis.ts`, `manual-entry-input.ts`), então o formato é o mesmo.

## Limites de verificação

- **Nada foi visto em navegador com sessão.** O alerta do `results-local`, o painel de revisão da IA, o upload, o lançamento manual e o toast de óbito foram analisados por **leitura do código** (colunas "Tela"); nenhum foi executado. A conferência visual dos textos novos com sessão clínica e com cada falha provocada **fica com o dono**, no item **A-09** do plano (E2E autenticado hospedado e ativação do CI), e não bloqueia o gate.
- **E2E `api-security.spec.ts:32` não roda no gate local** (Playwright com servidor, `npm run test:e2e`): é editado por leitura e provado pelo CI do PR.
- **"Não chega à tela" é por `grep` e leitura**, não por execução: a coluna NT vale para os clientes que existem hoje em `web/src`. `<a href>` do export mostraria o JSON na aba: não conferido.
- **A varredura de literais não acha** texto montado por concatenação, literal que atravessa linhas ou palavra que sem acento ainda é palavra válida; o guardrail (AC11) herda esses limites e só vigia 8 arquivos.
- **`lint` e `typecheck`** não foram rodados neste levantamento; só `npm test` (linha de base acima).
- **Nenhum dado de produção, banco ou storage foi consultado** (invariante 6).

## Fora de escopo

**Parte 2 da B-59 (proposta de story `REL-FIX-022`, `src/app/**`, 42 pontos em 12 arquivos; levantamento conferido em `82c729c`).** Não entra nesta story; o `@sm` da parte 2 parte desta tabela e confere de novo. Todos os `catch` das rotas continuam devolvendo o `error.message` das classes de `api-validation.ts` (esta story) e `ApiValidationError` dos módulos de L4 a L6.

| Arquivo | Linhas (texto hoje → novo) | Status / `code` | Tela |
|---|---|---|---|
| `app/api/laudos/[id]/review/route.ts` | `:49` `Laudo invalido` → `Laudo inválido`; `:85` `Nao foi possivel verificar o laudo` → `Não foi possível verificar o laudo`; `:88` `Laudo nao encontrado` → `Laudo não encontrado`; `:108` `Este laudo nao esta aguardando revisao` → `Este laudo não está aguardando revisão` | 400 `VALIDATION`; 503 `LOOKUP_FAILED`; 404 `NOT_FOUND`; 409 `STATE_CONFLICT` | AI (`AiResultReview.tsx:72`, `:77`) |
| `app/api/laudos/[id]/review/reject/route.ts` | `:33`, `:65`, `:68` (mesmos três textos) | 400, 503, 404 | AI (`:101`, `:106`) |
| `app/api/laudos/[id]/abandon/route.ts` | `:34` `Laudo invalido` | 400 `VALIDATION` | NT |
| `app/api/laudos/[id]/status/route.ts` | `:25`, `:41`, `:45` (mesmos três) | 400, 503, 404 | NT |
| `app/api/laudos/reserve/route.ts` | `:59` `Paciente invalido` → `Paciente inválido` | 400 `VALIDATION` | UP |
| `app/api/lab/pacientes/[petId]/exames-manuais/route.ts` | `:42` `Paciente invalido`; `:78` `Nao foi possivel verificar o paciente`; `:81` `Paciente nao encontrado`; **`:96`** `... Nada foi salvo: tente salvar de novo.` → `... Nada foi salvo nesta tentativa: tente salvar de novo.` (único ponto de palavras novas) | 400; 503 `LOOKUP_FAILED`; 404 `PET_NOT_FOUND`; 503 `LOOKUP_FAILED` | ME só no 400 e no 404 (os dois 503 são ambíguos: o texto vira o de `manualExamAmbiguousMessage`) |
| `app/api/lab/active-clinic/route.ts` | `:36` `Muitas alteracoes de clinica em sequencia. Aguarde e tente novamente.` → `Muitas alterações de clínica em sequência. Aguarde e tente novamente.`; `:59` `Erro interno ao processar a clinica ativa` → `... clínica ativa` | 429 `RATE_LIMITED`; 500 `INTERNAL_ERROR` | NT |
| `app/auth/redefinir-senha/concluir/route.ts` | `:38` `Recuperacao nao autorizada` → `Recuperação não autorizada`; `:46` `Origem nao autorizada` → `Origem não autorizada`; `:56` e `:72` `Nao foi possivel concluir a recuperacao` → `Não foi possível concluir a recuperação`; `:64` `Destino de recuperacao invalido` → `Destino de recuperação inválido` | 403 `RECOVERY_NOT_AUTHORIZED`; 403 `ORIGIN_NOT_ALLOWED`; `authorization.status` com `authorization.code`; 503 `RECOVERY_COMPLETION_UNAVAILABLE`; 500 `INVALID_RECOVERY_DESTINATION` | NT (`ResetForm.tsx:109-117` só lê `redirectTo`); **sem teste de handler hoje** (só E2E `public-flows.spec.ts:79-92` por `code`) |
| `app/api/pets/route.ts` | rótulos `:69` `Especie` e `:70` `Raca`; `:78` `Tutor invalido`; `:79` `Especie invalida`; `:84` `O registro de obito exige fluxo clinico dedicado com confirmacao transacional.`; `:90` `Status invalido` | 400 `VALIDATION`; 409 `DEATH_WORKFLOW_UNAVAILABLE` | NT |
| `app/api/pets/[id]/route.ts` | `:41` `ID de paciente invalido`; `:93` `Tutor invalido`; rótulos `:99` `Especie`, `:104` `Raca`; `:100` `Especie invalida`; `:110` `Status invalido`; `:116` `O registro de obito exige o fluxo transacional dedicado.` | 400; 409 `DEATH_WORKFLOW_UNAVAILABLE` | NT |
| `app/api/tutores/route.ts` | rótulo `:105` `Endereco`; `:109` `Email invalido`; `:110` `Estado invalido` | 400 `VALIDATION` | NT |
| `app/api/tutores/[id]/route.ts` | `:74` `ID de tutor invalido`; `:138` `Email invalido`; `:139` `Estado invalido` | 400 `VALIDATION` | NT |

Pontos da parte 2: `review` 4, `reject` 3, `abandon` 1, `status` 3, `reserve` 1, `exames-manuais` 4, `active-clinic` 2, `concluir` 5, `pets` 6, `pets/[id]` 7, `tutores` 3, `tutores/[id]` 3 = **42**. Testes a editar na parte 2: `api-handlers-lab.test.ts:933`, `frontend-safety.test.ts:1146` e `:1164` (o literal sintético da `INFO-RF19-01`), `lancamento-manual-mensagem-erro.test.ts:81`, `:86`, `:113`, `:144`, `:153`; testes novos de texto para as rotas que só conferem status e `code` (`api-handlers-laudos.test.ts` para `review`, `reject`, `abandon`, `status`, `reserve`; `api-handlers-lab.test.ts` para `active-clinic`; `iter003-tutores-pets-routes.test.ts` para `pets` e `tutores`) e um teste de handler novo para `concluir`. **Limite a decidir na parte 2:** em `tutores/[id]/route.ts:119-132` o rótulo vem da **chave** (`email`, `cpf`, `cep`, `endereco`, `cidade`, `estado`) e produz `endereco invalido`; acentuar exige um mapa de rótulos (lógica) e a rota PATCH de tutor não tem cliente em `web/src`: recomendo deixar como risco declarado.

**Texto de linha de plano para a parte 2:** a proposta do `@sm` (numerada `B-59b`) foi substituída pelo `@po`: a parte 2 é a **B-63**, e os textos finais das linhas B-59 (ajustada), B-63 e B-64 estão em "Decisões do @po", subseção "Texto proposto para o plano". O orquestrador cola de lá; nem o `@sm` nem o `@po` editam o plano.

**Achados fora da B-59 que recomendo deixar de fora** (24 pontos; nenhum chega a uma pessoa pela UI; o `@po` decide se algum vira linha):

- `web/src/app/api/cron/keep-alive/route.ts` (15 pontos: `:55`, `:122`, `:131`, `:138`, `:143`, `:171`, `:179`, `:184`, `:189`, `:210`, `:218`, `:223`, `:238`, `:254`, `:262`): a resposta da rota de cron lida por monitoramento, com `Servico indisponivel por configuracao incompleta.`, `Banco indisponivel`, `... nao configurada. Query real impossivel.`; fixados por `api-handlers-cron.test.ts:323-324`. Rota protegida por `CRON_SECRET` (invariante 4): a rota não é tocada aqui.
- `web/src/lib/blog.ts:35`, `:58`, `:80`, `:85`, `:88` (5): exceções lançadas na construção do blog (build), nunca em resposta a usuário.
- `web/src/lib/supabase/service.ts:21` (1): erro de configuração do servidor.
- `web/src/lib/lab-free/storage.ts:208`, `:271` (2): `console.warn` do navegador na área gratuita.
- `web/src/components/lab/LaudoUploader.tsx:41` (1): texto de WhatsApp (`Ola! ... Nao enviarei dados do paciente por aqui.`), de componente, fora das pastas da B-59. Dado que é texto que **chega ao usuário**, vale uma linha própria (sugestão do `@sm`; não conferi onde é exibido). **Decidido pelo `@po`:** linha própria **B-64** (texto em "Decisões do @po"); o link é o botão "Falar com suporte" do alerta de erro do envio (`LaudoUploader.tsx:887`, conferido).
- `supabase/functions/parse-laudo/contracts.ts` (texto `obrigatorio`; `parse-laudo-contracts.test.ts:162` e `:167` fixam `data civil invalida`): Edge Function, fora de `web/src` e com corte previsto no plano; não conferi o conteúdo além do `grep`.
- `web/src/lib/lab/local-extraction/parameter-catalog.ts`: aliases sem acento **de propósito** (normalização de OCR). **Não mexer.**
- `TEST-RF19-01` e `TEST-RF19-02` (gate da `REL-FIX-019`): do componente `results-local`; recomendados para a B-60 (D9).
- Mudar a pontuação para igualar `Laudo invalido` (rotas) a `Laudo inválido.` (módulos); corrigir concordância de gênero; trocar o cliente HTTP; qualquer mudança de comportamento.
- Autorização, tenancy, RLS, migrations, `supabase/`, cron, CI, `web/tests/coverage-floor.json`, calculadoras.
- Auditar produção (nenhuma consulta a banco ou storage reais; invariante 6).

## Não conferido

- Se o `ManualExamForm` ou outro cliente mostra de fato o `error` de 400 na tela em um navegador real (só por leitura).
- Se a rota `concluir` pode ser exercitada por um teste de handler com o harness atual (`authorizeServerRoles` e `createClient` falsos): é problema da parte 2.
- Texto mostrado pelo `<a href>` de export quando falha (JSON cru na aba; só inferido).
- `lint` e `typecheck` na árvore atual.
- Conteúdo de `supabase/functions/parse-laudo/**` além do `grep`.

## Invariantes respeitados

1. Sem PII em mensagem, log, evento ou relatório (AC10 (c), M15). 2. Nenhuma mudança de autorização, tenancy ou cliente de serviço: `authorizationFailureJson` só muda o texto; nenhuma verificação muda de lugar (AC10, M13). 3. Migrations e `supabase/` intocados. 4. Cron intocado (invariante 4). 5. Calculadoras fora de escopo (invariante 5). 6. Nada em produção, nenhuma consulta a dados reais (invariante 6).

## File List (prevista)

| Arquivo | Mudança |
|---|---|
| `docs/stories/REL-FIX-021.mensagens-de-erro-compartilhadas-em-src-lib-com-acento.md` | Esta story |
| `web/src/lib/server-api-response.ts` | (`@dev`) 4 literais (L1) |
| `web/src/lib/api-validation.ts` | (`@dev`) 10 pontos (L2) |
| `web/src/lib/lab/lab-submission.ts` | (`@dev`) 1 literal (L3) |
| `web/src/lib/lab/local-extraction/reviewed-result.ts` | (`@dev`) 18 pontos (L4) |
| `web/src/lib/lab/manual-entry.ts` | (`@dev`) 7 pontos (L5) |
| `web/src/lib/lab/ai-review.ts` | (`@dev`) 9 pontos (L6) |
| `web/src/lib/lab/laudo-reservation.ts` | (`@dev`) 11 pontos (L7) |
| `web/src/lib/tenant-write-rpc.ts` | (`@dev`) 16 pontos (L8) |
| `web/tests/e2e/api-security.spec.ts` | (`@dev`) `:32` |
| `web/tests/unit/laudo-reservation-contracts.test.ts` | (`@dev`) `:19`; casos novos do AC8 |
| `web/tests/unit/iter002-laudo-ia-flow.test.ts` | (`@dev`) `:200`, `:201`, `:203`, `:204`, `:261`, `:262` |
| `web/tests/unit/frontend-safety.test.ts` | (`@dev`) `:437`, `:450`, `:451` |
| `web/tests/unit/api-validation-optional-number.test.ts` | (`@dev`) `:13`, `:14`, `:47`, `:48`, `:52`, `:75`, `:76`, `:79`, título `:122`, comentário `:49` (acrescentado pelo `@po`, AC12) |
| `web/tests/unit/iter003-tutores-pets-routes.test.ts` | (`@dev`) `:220`, `:376`, `:377`, títulos `:438`, `:448`, `:487` |
| `web/tests/unit/local-extraction.test.ts` | (`@dev`) `:136`, `:236`, `:241`, `:246`, `:250`, `:272` |
| `web/tests/unit/manual-entry-input.test.ts` | (`@dev`) `:122`, `:123`, `:124`, `:136` |
| `web/tests/unit/photo-intake.test.ts` | (`@dev`) `:510` |
| `web/tests/unit/lancamento-manual-mensagem-erro.test.ts` | (`@dev`) `:107`, `:113`, `:199`, título `:197` |
| `web/tests/unit/` (arquivo novo ou existente, a escolher pelo `@dev`) | (`@dev`) testes novos dos AC1 a AC10 (L1, L2.1 a L2.5, L3 a L8) |
| `web/tests/unit/guardrails/mensagens-de-erro-com-acento.test.ts` | (`@dev`) guardrail novo (AC11) |

Não tocados: `results-local/route.ts` e `local-review.ts` (B-58, B-60), as 12 rotas de `web/src/app/**`, `parameter-catalog.ts`, `web/src/components/**`, `web/src/lib/lab/pet-death.ts`, `supabase/`, `web/tests/coverage-floor.json`, `package.json`, `docs/plano-conclusao-2026-12.md`.

## Registro do @sm (River, 2026-12-07)

**Insumos lidos:** linha B-59 inteira (`docs/plano-conclusao-2026-12.md:119`), `REL-FIX-019` (story e gate `docs/qa/gates/REL-FIX-019-...yml`, `INFO-RF19-01` e `closure_proposals.b_59`), `web/AGENTS.md`, `.claude/CLAUDE.md`, `web/tests/coverage-floor.json`. Não existe `accumulated-context.md` neste repositório (conferido por `find`); a coerência entre histórias vem de `REL-FIX-019` e do gate.

**[AUTO-DECISION]** Recorte (uma ou duas stories) → duas, esta é a parte 1 (`src/lib/**`) (razão: 118 pontos num só PR é revisão por texto de alto risco; a parte 1 é independente e alcança várias telas; D1 devolve a escolha ao `@po`).
**[AUTO-DECISION]** `ai-review.ts`, `manual-entry.ts` e `tenant-write-rpc.ts` entram na parte 1 → sim (razão: `src/lib/**`, mesma classe de defeito, o guardrail por pasta ficaria com buraco; D2).
**[AUTO-DECISION]** Crase em "anterior à data" e rótulos acentuados entram; concordância de gênero não → (razão: crase e rótulos são só acento do texto final; gênero exige lógica; D4, D5).
**[AUTO-DECISION]** Guardrail com lista fechada de arquivos e regra "literal com espaço ou maiúscula", sem lista de exceções → (razão: `parameter-catalog.ts` tem aliases sem acento de propósito e `ai-review.ts:286` tem a chave `'laboratorio'`; D8).
**[AUTO-DECISION]** Itens fora da B-59 (cron, blog, service.ts, lab-free, WhatsApp, Edge) → não entram (razão: não chegam à UI, ou são de outro dono; `@po` decide linha própria).

**Estimativa:** 0,5 d para esta parte (plano: 0,5 d para a linha inteira, que cita cerca de 83 dos 118 pontos; os outros 35 são de grupos que ela não cita; ver D7).

**Checklist `story-draft-checklist` (aplicada pelo `@sm` ao final; modo YOLO):**

| Seção | Resultado | Observação |
|---|---|---|
| 1. Objetivo e contexto | PASS | origem na linha B-59 e na D6 da `REL-FIX-019`, dependência B-40 explícita, valor claro |
| 2. Guia técnico | PASS | 8 arquivos de produção com `arquivo:linha`, status e `code`; padrões de teste e hooks do harness indicados |
| 3. Referências | PASS | referências com linha; o que importa de `REL-FIX-019` está resumido aqui |
| 4. Autossuficiência | PASS | regra, exceções (crase, rótulos, gênero), o que não se acentua e casos de borda declarados |
| 5. Testes | PASS | 15 ACs com texto novo por extenso, 21 mutações, vermelho/verde, gate e piso; limites de verificação declarados |
| 6. CodeRabbit (habilitado em `core-config.yaml:208-209`) | PARTIAL | tipo: Backend/API (textos de mensagem), `@dev` primário, pré-commit em modo leve; o skill depende de WSL e **não roda neste ambiente Linux** (mesma nota da `REL-FIX-019`); sem seção própria, como nas stories vizinhas |

**Prontidão: READY para o `@po`** (clareza 8/10: o que mais pode causar dúvida é D1/D2/D8, que dependem de decisão; a lista de 76 pontos está completa para o escopo escolhido). **Perguntas que o `@dev` poderia ter:** como carregar `server-api-response.ts` sob `node:test` (resposta em "Dev Notes", 2); como disparar sozinhos cada um dos 14 textos de `reviewed-result.ts` (a ordem das validações é a do arquivo; `:76-124`); se um texto novo de rótulo sai com a concordância certa (resposta: não, D4).

## Dev Agent Record (Dex, @dev, 2026-12-07)

**Modo:** YOLO, TDD. Worktree `local/b59`, base `82c729c`, cabeça inicial `d15b79c`. Evidências locais, fora do repositório (scratchpad da sessão, `dev-b59/`): `vermelho.txt`, `vermelho-falhas.txt`, `npm-test-vermelho.txt`, `verde-afetados.txt`, `npm-test.txt`, `lint.txt`, `typecheck.txt`, `migrations.txt`, `build.txt`, `mutacoes.py`, `mutacoes.txt`, `mutacoes.json`, `mutacoes-reforco.txt`, `confere-diff.py`, `acentua-producao.py`, `atualiza-testes.py`, `varre-fora.mjs`.

### Commits

| Hash | Título |
|---|---|
| `2f58eea` | test(api): mensagens compartilhadas de src/lib com acento, vermelho [B-59] |
| `8ee6983` | fix(api): mensagens de erro compartilhadas de src/lib com acento [B-59] |
| `ec637a1` | test(api): reforço por mutação das mensagens compartilhadas [B-59] |
| (este) | docs(story): REL-FIX-021 implementada, aguardando gate do @qa [B-59] |

### Implementação

- 76 pontos trocados nos 8 arquivos, um arquivo por vez, conferidos contra as tabelas L1 a L8 (4 + 10 + 1 + 18 + 7 + 9 + 11 + 16). `git diff 82c729c --stat -- web/src`: 8 arquivos, 76 inserções, 76 remoções.
- **AC10 (a), conferido por script** (`confere-diff.py`): para cada uma das 76 linhas trocadas, a linha nova sem os diacríticos (NFD menos marcas combinantes) é **idêntica** à linha antiga, e a nova está em NFC. Logo nenhum `status`, `code`, condição, ordem, `console.*`, chave, token ou pontuação mudou; a crase da D5 (`à` → `a`) também passa por essa regra.
- Não acentuados (contrato): `'laboratorio'`/`'interpretacao_ia'` de `REVIEWED_RESULT_KEYS`, os `includes('...')`/`token === '...'` de `laudo-reservation.ts` e `tenant-write-rpc.ts`, todos os `code`. O pronome `Esta` de L7.2/L7.7 ficou sem acento (D3).
- IDS: REUSE do padrão do harness (`register('./support/route-module-hooks.mjs')`, `setupClinical`, `jsonRequest`, `readJson`, `hasEvent`) e do detector por árvore sintática de `guardrails-sem-import.test.ts`; ADAPT dos 10 testes consumidores; CREATE só de `mensagens-de-erro-compartilhadas.test.ts` (AC1 a AC10) e do guardrail (AC11), previstos na File List.
- [AUTO-DECISION] Testes novos dos AC1 a AC10 num arquivo só, `web/tests/unit/mensagens-de-erro-compartilhadas.test.ts` (a File List deixa a escolha ao `@dev`; um arquivo carrega os hooks uma vez).
- [AUTO-DECISION] Regex dos testes consumidores: os `match` de fragmento viraram regex **ancorada no texto inteiro**, `/^ApiValidationError: <texto novo>$/` (o `assert.throws` com regex compara com `String(error)`, que traz o nome da classe; conferido por execução). Mais estrito que o fragmento, nunca mais frouxo (AC12).

### Desvios em relação à story

1. **Guardrail, palavra `referencia` (AC11 (e)).** O texto novo exigido pelo AC6, `Lançamento manual não referencia página de PDF`, usa `referencia` como **verbo**, que não tem acento; a lista fechada do AC11 (e) o reprovaria (conferido: o guardrail ficou vermelho só nessa linha depois da correção). Ajuste mínimo, sem lista de exceções por arquivo: o padrão virou `(?<!n[aã]o )referencia` (depois de "não" é o verbo; em qualquer outra posição é o substantivo e reprova). O teste do detector (AC11 (h)) fixa os dois lados: aceita `Lançamento manual não referencia página de PDF` e reprova `Faixa de referencia ` e `Selecione: nao referencia`. A contagem do vermelho continua 81 trechos. Cabe no risco 4 ("a mudança é no guardrail, com revisão"): o `@qa` confere.
2. **AC3, "POST /api/tutores sem nome".** Sem o campo `nome`, o código de hoje (e de depois) devolve `Nome inválido` (o tipo vem antes do "obrigatório", ordem que esta story não muda). `Nome é obrigatório` sai com nome vazio ou só de invisíveis, que é o caso de `iter003-tutores-pets-routes.test.ts:214-221` citado nas Dev Notes. Os dois ficaram fixados: o teste existente (invisíveis → `Nome é obrigatório`) e um teste novo de rota (sem `nome` → `Nome inválido`).
3. **Um quarto commit** (`ec637a1`, reforço por mutação), como na `REL-FIX-019`.

### Testes (AC13)

- **Vermelho** (testes de `2f58eea` contra o código de `82c729c`; `src/` reposto por `git checkout` só para a medição): nos 12 arquivos afetados, **223 testes, 183 passam, 40 falham**, todas pelo texto (o `actual` é o texto sem acento; a falha do AC11 (g) é `server-api-response.ts` sem nenhuma mensagem acentuada). O guardrail acusa **81 trechos** nos 76 pontos, como a story previa, e deixa passar a chave `'laboratorio'`. `npm test` inteiro no vermelho: **1299, 1259 passam, 40 falham**, e as 40 são exatamente as mesmas (`diff` dos nomes vazio): nenhum teste fora da lista quebrou (AC10 (b)).
- Os 3 testes de entrada fingida da D6 (`lancamento-manual-mensagem-erro.test.ts:107`, `:113`, `:199`) passam nos dois momentos, como deve ser (a lógica decide pelo `code`).
- **Verde** (depois de `8ee6983`): nos 12 arquivos, 223/223.
- Literais dos testes conferidos em NFC e sem caractere combinante (script); a forma decomposta do teste do detector está escrita como escape `̃`.

### Mutações (AC15)

132 mutações, cada uma aplicada sozinha, testes dos 12 arquivos, arquivo restaurado; `git status --porcelain` vazio ao fim. Para as 97 que mexem em texto ou contrato, o guardrail também rodou sozinho.

| Grupo | Mortas/total | Observação |
|---|---|---|
| M1 a M7 (desacentuar cada um dos 76 pontos, ocorrência por ocorrência) | 76/76 | o guardrail sozinho também mata as 76 |
| M3 parciais, M8, M18, M19 | 10/10 | idem guardrail |
| M9 (status), M10 (`code`), M11 (palavra), M12 (pontuação), M15 (eco), M16 (`ApiCsrfError`) | 17/17 | M9/M10 de 413 e CSRF mutados na rota `tutores` só durante o teste |
| M13 (ordem) | 4/5 | viva: `23505` antes de `22023` em `mapTenantWriteRpcError`, **equivalente** (um `code` não pode ser os dois; os ramos são disjuntos) |
| M14 (contrato acentuado) | 4/5 → 5/5 | viva na 1ª rodada: `'laboratorio'` de `REVIEWED_RESULT_KEYS` (a chave é regravada depois por `reviewed.laboratorio = payload.laboratory`, e `iter002:178` ordena as chaves); reforçada em `ec637a1` (chave acentuada vinda do banco não entra), morta na 2ª. O guardrail não pega M14 nem P3, por desenho (AC11 (d)) |
| M20 (esvaziar/renomear), M21 (regra (d), `\p{Lu}`, NFC, partes de template no detector) | 6/6 | só guardrail |
| P1 a P13 (próprias: crase trocada por agudo, `Está` no pronome, token acentuado, `code`/status trocados no abandono, maiúscula a mais, espaço duplo, palavra trocada, conflito já correto alterado, só a cedilha de `Faça`, `Nào`, rótulo `Data da coleta`) | 13/13 | |

M17 (acento só no teste) é de processo: provada pelo vermelho; nenhum teste importa ou lê texto de produção (o único leitor de `src/` como texto é o guardrail, por desenho). Resultado final: **131 mortas, 1 equivalente declarada.**

### Gate local (AC14), da raiz do worktree

- `npm run lint`: verde (0 problemas). `npm run typecheck`: verde. `npm run check:migrations`: PASS (45 arquivos). `npm run build` em `web/`: verde.
- `npm test`: **1301 testes, 1301 passam** (base 1276; +25: 21 do arquivo novo, contando os 2 do reforço, e 4 do guardrail). `src/lib/**` 94,29 / 93,94 / 94,13 (piso 93/92/92; base 94,11/93,36/94,13); `src/app/api/**` 92,45 / 87,22 / 95,12 (piso 91/84/94). **Piso de cobertura: OK.** Os 8 arquivos: `server-api-response.ts`, `laudo-reservation.ts`, `manual-entry.ts`, `tenant-write-rpc.ts` 100/100/100; `reviewed-result.ts` 100/98,95/100; `lab-submission.ts` 100/100/88,89; `ai-review.ts` 97,08/85,71/100; `api-validation.ts` 94,89/91,84/94,12 (as linhas não cobertas, `:38-42`, `:60-61`, `:138-142`, não são desta story).

### Não conferido

- **E2E `web/tests/e2e/api-security.spec.ts:32`**: linha trocada para `Não autenticado`, **não rodada** (Playwright com servidor, fora do gate local); fica para o CI do PR. O texto vem de um único literal (`server-api-response.ts:29`), provado pelo AC1 (a) no gate local.
- Nenhuma tela vista em navegador (A-09).
- CodeRabbit: o skill depende de WSL, indisponível neste ambiente Linux; não rodado.
- Varredura informativa de `src/lib/**` fora dos 8 arquivos com o mesmo detector: só `blog.ts` (5 trechos), `lab-free/storage.ts` (2) e `supabase/service.ts` (1), todos já listados em "Fora de escopo"; nada novo.

## File List

| Arquivo | Mudança |
|---|---|
| `docs/stories/REL-FIX-021.mensagens-de-erro-compartilhadas-em-src-lib-com-acento.md` | Status, tarefas, Dev Agent Record, File List, Change Log |
| `web/src/lib/server-api-response.ts` | 4 literais (L1) |
| `web/src/lib/api-validation.ts` | 10 pontos (L2) |
| `web/src/lib/lab/lab-submission.ts` | 1 literal (L3) |
| `web/src/lib/lab/local-extraction/reviewed-result.ts` | 18 pontos (L4) |
| `web/src/lib/lab/manual-entry.ts` | 7 pontos (L5) |
| `web/src/lib/lab/ai-review.ts` | 9 pontos (L6) |
| `web/src/lib/lab/laudo-reservation.ts` | 11 pontos (L7) |
| `web/src/lib/tenant-write-rpc.ts` | 16 pontos (L8) |
| `web/tests/unit/mensagens-de-erro-compartilhadas.test.ts` | Novo: AC1 a AC10 |
| `web/tests/unit/guardrails/mensagens-de-erro-com-acento.test.ts` | Novo: guardrail AC11 com teste do detector |
| `web/tests/e2e/api-security.spec.ts` | `:32` (não rodado) |
| `web/tests/unit/laudo-reservation-contracts.test.ts` | `:19` |
| `web/tests/unit/iter002-laudo-ia-flow.test.ts` | `:200`, `:201`, `:203`, `:204`, `:261`, `:262` |
| `web/tests/unit/frontend-safety.test.ts` | `:437`, `:450`, `:451` |
| `web/tests/unit/api-validation-optional-number.test.ts` | `:13`, `:14`, `:47`, `:48`, `:49` (comentário), `:52`, `:75`, `:76`, `:79`, título `:122` |
| `web/tests/unit/iter003-tutores-pets-routes.test.ts` | `:220`, `:376`, `:377`, títulos `:438`, `:448`, `:487` |
| `web/tests/unit/local-extraction.test.ts` | `:136`, `:236`, `:241`, `:246`, `:250`, `:272` |
| `web/tests/unit/manual-entry-input.test.ts` | `:122`, `:123`, `:124`, `:136` |
| `web/tests/unit/photo-intake.test.ts` | `:510` |
| `web/tests/unit/lancamento-manual-mensagem-erro.test.ts` | `:107`, `:113`, `:199`, título `:197` |

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-07 | 0.1 | Rascunho a partir da linha B-59 e da D6 da `REL-FIX-019`: levantamento de 118 pontos (76 em `src/lib/**`, 42 em `src/app/**`) conferido em `82c729c`, literal por literal, com status, `code` e tela; lista das dependências por texto exato (36 linhas em 10 arquivos de teste, nenhum cliente que decida por texto); proposta de duas stories com números e recomendação; esta é a parte 1 (compartilhadas) com ACs 1 a 15, mutações M1 a M21, guardrail de lista fechada, decisões D1 a D9 para o `@po`, e a parte 2 em "Fora de escopo" com linha de plano pronta | `@sm` (River) |
| 2026-12-07 | 0.2 | Validated GO (9/10) — Status: Draft → Ready. Seções "Validação do @po" e "Decisões do @po" (D1 a D9, pendência P-1, perguntas ao dono, textos das linhas B-59 ajustada, B-63 e B-64). Ajustes: estimativa 0,5 d → 0,75 d (D7); AC2 (d) só sem `content-length`; AC11 (d) com maiúscula Unicode; AC12 e File List com o comentário `api-validation-optional-number.test.ts:49`; `local-extraction.test.ts:237` → `:236` (tabela e File List); a linha `B-59b` do `@sm` trocada por ponteiro para a B-63 | `@po` (Pax) |
| 2026-12-07 | 0.3 | Implementada por TDD: 76 pontos acentuados nos 8 arquivos (diff só de acento, conferido por script), testes novos dos AC1 a AC10, guardrail AC11 de lista fechada com teste do detector, 10 testes consumidores atualizados; vermelho 40 falhas pelo texto, verde 1301/1301, piso OK; 132 mutações, 131 mortas e 1 equivalente declarada; desvios: `referencia` verbo no guardrail, leitura do AC3 "sem nome", quarto commit de reforço. Status: Ready → Ready for Review | `@dev` (Dex) |
| 2026-12-07 | 1.0 | PR #84 mesclado (`adf4b02`); CI do PR: run `47821965864` (`pull_request`, cabeça `a5b081a`, tentativa 1): 12 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 1334 testes, `src/lib/**` 94.30%, 93.95% e 94.15% contra o piso 93/92/92 e `src/app/api/**` 92.45%, 87.22% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 188 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `47823801065` (`push`, `adf4b02`, tentativa 1): 12 jobs success e 1 skipped, sem repetição de teste, 1334 testes, "Piso de cobertura: OK."; Vercel no commit: *Deployment has completed*. Plano atualizado (B-59 Concluída na parte 1; linhas B-63 e B-64 novas); anotação de fechamento no gate da REL-FIX-019. Os hashes citados acima são anteriores ao rebase e ficam como histórico; valem os do gate e do PR. Status: Done | orquestrador (@devops) |

## QA Results

### Review Date: 2026-12-07

### Reviewed By: Quinn (@qa)

**Veredito: PASS**, com a condição COND-RF21-01 (CI do PR verde na cabeça mesclada, inclusive o E2E `web/tests/e2e/api-security.spec.ts`). Cabeça revisada `167a204`, base `82c729c`. Evidências fora do repositório (scratchpad da sessão, `qa-b59/`); scripts do `@qa`, não os do `@dev`.

- **Escopo:** o diff tem só os 21 arquivos da File List; em `web/src`, só os 8 de `src/lib` (+76/-76); nada em `src/app/**`, `supabase/`, `coverage-floor.json`, `package.json`.
- **Só acento:** comparador próprio: 76 linhas, 76 literais, 117 palavras; cada linha nova sem diacríticos é idêntica à antiga; tudo em NFC, sem NBSP nem caractere combinante. Lidas as 76 trocas como revisor de português: **nenhum acento errado ou faltando**; "Esta" pronome e "esta operação" sem acento, "está" só onde é verbo, "referencia" verbo sem acento, crase só nos dois pontos da D5; chaves, tokens, enum e `code` intactos.
- **TDD refeito:** testes de `2f58eea` sobre o `src` de `82c729c`: 223 testes, 40 falhas, todas por texto (o guardrail acusa 81 trechos em 76 linhas); testes da cabeça: 225, 41 falhas (a mais é o teste novo do AC3 pela rota, também por texto); verde 225/225. Os 67 textos acentuados dos AC1 a AC9 aparecem letra a letra nos testes (teste contra AC, não contra produção); nenhum teste importa ou lê mensagem de produção fora do guardrail.
- **Testes existentes:** só troca de texto; as regex ancoradas `/^ApiValidationError: <texto>$/` são mais estritas que os fragmentos. O E2E `:32` bate com o que `authorizationFailureJson` devolve nas 10 rotas (não rodado).
- **Mutações do `@qa`:** 124, 123 mortas, 1 equivalente (`23505` antes de `22023`: condições disjuntas, sem efeito colateral). Os 76 pontos morrem pelos testes sem o guardrail **e** pelo guardrail sozinho; 30 próprias (acento trocado, crase, NFD, NBSP, ponto, maiúscula, `code`/status/texto trocados entre ramos, tokens acentuados) mortas.
- **Gate local:** `lint` 0, `typecheck` 0, `npm test` 1301/1301, `src/lib/**` 94,29/93,94/94,13, `src/app/api/**` 92,45/87,22/95,12, "Piso de cobertura: OK.", `check:migrations` PASS, `build` verde. A subida de `src/app/api/**` vem só do teste novo (sem ele volta a 92,10/86,83/95,12; delta só em `tutores/route.ts`: 413, CSRF e 400 sem nome).
- **Dependência por texto:** nenhuma comparação com o texto destas mensagens em `web/src`, `web/tests/e2e` ou `supabase/functions`.
- **Desvios do `@dev`:** (1) isenção do verbo "referencia" no guardrail aceita, com TEST-RF21-01 (low: o substantivo sem acento logo depois de "não " passa); (2) AC3 "sem nome" aceito: o código devolve "Nome inválido" sem o campo e "Nome é obrigatório" com nome vazio ou invisível, ambos testados, ordem intacta (DOC-RF21-01, info: redação do AC); (3) quarto commit e reescrita local do commit vermelho sem problema de processo (INFO-RF21-02).
- **Achados:** TEST-RF21-01 (low), DOC-RF21-01, INFO-RF21-01 (limites medidos do guardrail e homógrafos), INFO-RF21-02 (info). Nenhum bloqueante; os ajustes do guardrail vão para a B-63.
- **Não executado:** E2E e CI do PR; navegador com sessão (A-09); CodeRabbit (WSL); typecheck das mutações.

[AUTO-DECISION] Status não alterado (Ready for Review) → a missão proíbe marcar Done e limita o `@qa` a esta seção (motivo: instrução explícita; o orquestrador põe Done depois do merge).

### Gate Status

Gate: PASS → docs/qa/gates/REL-FIX-021-mensagens-de-erro-compartilhadas-em-src-lib-com-acento.yml
