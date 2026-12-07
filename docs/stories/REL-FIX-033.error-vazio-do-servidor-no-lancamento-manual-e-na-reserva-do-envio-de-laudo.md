# REL-FIX-033 — `error` vazio do servidor no lançamento manual e na reserva do envio de laudo: o alerta não some nem aparece em branco (B-73)

**Status:** Draft
**Tipo:** correção de borda em tela (SDC), código de aplicação pequeno · **Data:** 2026-12-07
**Origem:** item **B-73** de `docs/plano-conclusao-2026-12.md:131`, que nasceu da **D10** da `REL-FIX-027` (`docs/stories/REL-FIX-027.revisao-da-leitura-por-ia-texto-fixo-para-queda-de-conexao-e-guardrail-dos-componentes.md`, decisão "D10 — `error` vazio nos outros envios do lab: não entra; vira a linha B-73").
**Executor:** @dev · **Gate:** @qa · **Estimativa:** **0,15 d** (a do plano; ver D8). Sem banco, sem migration, sem rota, sem E2E novo, sem texto novo para quem atende.
**Dependência:** B-65 (`REL-FIX-027`, Done, mesclada). Árvore do levantamento: `main` em `e7370a4`. Tudo abaixo foi conferido **por leitura** nesta árvore; as execuções foram (a) um script avulso fora da árvore que chama as funções reais `requestJsonMutation`, `isMutationOutcomeAmbiguous` e `manualExamAmbiguousMessage` e copia a expressão da reserva (`/tmp/claude-0/s/414586641564/scratchpad/sm-b73/hoje.mts`), e (b) um rascunho do desenho numa **cópia** da árvore (`.../sm-b73/arvore`), descartável, onde rodei os testes ligados ao assunto. **O `npm test` inteiro, o navegador, o pgTAP e o CI não foram rodados.**

## Problema

### Em linguagem simples

Quem atende na clínica lança um exame à mão ou envia o PDF de um laudo. O sistema pergunta ao servidor; se o servidor recusa, ele devolve um texto de aviso (por exemplo, "Paciente não encontrado.") e a tela o mostra numa caixa vermelha. Se o servidor recusar **sem texto nenhum** (o campo do aviso chega vazio), a tela se comporta mal de dois jeitos:

- aviso **vazio** (`''`): a caixa vermelha **não aparece**, e a pessoa fica sem saber por que nada aconteceu;
- aviso só com **espaços**: aparece uma caixa vermelha **em branco**.

Em ambos os casos o certo é mostrar a frase de reserva que as duas telas já têm ("Não foi possível salvar o lançamento manual." e "Não foi possível enviar o PDF. Verifique sua conexão e tente novamente."). **Nenhuma rota emite isso hoje** (conferido abaixo): o efeito prático hoje é nenhum; esta story fecha uma borda para que uma rota futura, um proxy ou uma regressão não deixem a tela muda.

### No código (conferido por leitura em `e7370a4`)

**1. Lançamento manual** (`web/src/components/lab/ManualExamForm.tsx`):

```
:187  const result = await submitter.submit((idempotencyKey) => requestJsonMutation(`/api/lab/pacientes/${petId}/exames-manuais`, ...), (outcome) => outcome.ok)
:195  if (!result.ok) {
:196    setErrorMessage(
:197      isMutationOutcomeAmbiguous(result)
:198        ? manualExamAmbiguousMessage(result)
:199        : result.error ?? 'Não foi possível salvar o lançamento manual.',
:255  {errorMessage && ( <div role="alert" ...>{errorMessage}</div> )}
```

`result.error` vem de `web/src/lib/client-mutation.ts:66`: `error: typeof data.error === 'string' ? data.error : undefined`. Esse `typeof` já manda `null`, número, objeto e lista para `undefined` (e então para a reserva por `??`), mas **aceita `''` e só espaços**; `'' ?? reserva` é `''` (o `??` só troca `null`/`undefined`), então `setErrorMessage('')` e o alerta some por causa do `&&` de `:255`; com espaços o alerta aparece em branco.

**2. Reserva do envio de laudo** (`web/src/components/lab/LaudoUploader.tsx`):

```
:383  if (reserveRes.status === 401) { throw new LaudoUserError('Sessão expirada. Faça login novamente.') }
:386  if (!reserveRes.ok || !reserveBody?.ok || !reserveBody.laudoId || !reserveBody.storagePath) {
:387    throw new LaudoUserError(
:388      typeof reserveBody?.error === 'string' ? reserveBody.error : GENERIC_UPLOAD_ERROR,
:417  setErrorMsg(err instanceof LaudoUserError ? err.message : GENERIC_UPLOAD_ERROR)
:871  {errorMsg && ( <div role="alert" ...><p>{errorMsg}</p> ...
```

O `typeof` de `:388` também manda não-string para `GENERIC_UPLOAD_ERROR` (`:44`) e aceita `''` e espaços. `LaudoUserError('')` leva `setErrorMsg('')` (`:417`) e `setStatus('error')` (`:418`): a tela vai para o estado de erro **sem nenhum alerta** (o `&&` de `:871`). Com espaços, caixa em branco com o parágrafo de apoio embaixo.

**3. Nenhuma rota emite `error` vazio hoje** (por leitura; produção não consultada):

- `web/src/app/api/lab/pacientes/[petId]/exames-manuais/route.ts`: textos literais em `:26` (`validationError`), `:53`, `:59`, `:78`, `:81`, `:96`; `:124` usa `mapLabSubmissionError` (`web/src/lib/lab/lab-submission.ts:52-68`, só literais com texto); `:134-144` usam `error.message` de `ApiCsrfError`, `ApiPayloadTooLargeError`, `ApiUnsupportedMediaTypeError` (`web/src/lib/api-validation.ts:12-30`, mensagens fixas) e de `ApiValidationError` (todas as chamadas que li são literais ou modelos com texto fixo, por exemplo `` `${field} inválido` ``; **não li uma por uma as de `web/src/lib/lab/**` e `web/src/lib/lab/pet-death.ts`**); a autorização vem de `authorizationFailureJson` (`web/src/lib/server-api-response.ts:23-38`, quatro textos fixos).
- `web/src/app/api/laudos/reserve/route.ts`: `:22-23` (`badRequest`), `:45`, `:51`, `:59`, `:68` com `mapReserveLaudoUploadError` (`web/src/lib/lab/laudo-reservation.ts:20-47`, só literais), `:85`, `:91`, `:97`, `:101` (`err.message` das mesmas classes), `:103`.

**4. Quem chama `requestJsonMutation`** (`web/src/lib/client-mutation.ts:27`), para medir o alcance de mexer ali (ver "Desenho"):

| Chamador | Lê `result.error`? |
|---|---|
| `web/src/components/lab/ManualExamForm.tsx:188` | sim, `:199` |
| `web/src/app/lab/tutores/[id]/TutorPetActions.tsx:103` (registrar óbito) | **sim**, `:123` (conflito de estado) e `:125-128` (`result.error ? {...message: result.error}`) |
| `web/src/app/lab/tutores/[id]/TutorPetActions.tsx:163` (inativar) | não (`getMutationErrorCopy`, `:180`) |
| `web/src/app/lab/tutores/novo/TutorForm.tsx:80` | não (`getMutationErrorCopy`, `:87`) |
| `web/src/app/lab/pacientes/novo/PacienteForm.tsx:126` | não (`getMutationErrorCopy`, `:133`) |
| `web/src/components/lab/ClinicSwitcher.tsx:66` | não (só `result.ok` e `result.code`) |

`getMutationErrorCopy` (`client-mutation.ts:112-165`) e `manualExamAmbiguousMessage` (`web/src/lib/lab/manual-entry-input.ts:169-180`) leem só `code`/`status`, nunca `error`.

### Reprodução por execução (o que cada envio mostra **hoje**)

Script `hoje.mts` (fora da árvore): para o lançamento manual, chama a `requestJsonMutation` **real** com um `fetch` falso (`HTTP 409`, `code: 'VALIDATION'`) e aplica a escolha de `ManualExamForm.tsx:197-199`; para a reserva, copia a expressão de `LaudoUploader.tsx:388`. O componente em si não foi renderizado. Entradas sintéticas.

| `error` do servidor | Lançamento manual (HTTP 409) mostra hoje | Reserva do laudo mostra hoje |
|---|---|---|
| `''` | `''` (**alerta some**) | `''` (**alerta some**, tela em erro sem aviso) |
| `'   '`, `'\n\t'`, `'\u00A0'` | o próprio espaço (**caixa em branco**) | o próprio espaço (**caixa em branco**) |
| `'\u200B'` (invisível) | `'\u200B'` (caixa aparece, vazia à vista) | `'\u200B'` (idem) |
| `null`, ausente, `123`, `0`, `false`, `{}`, `['x','y']` | reserva do lançamento manual (já correto, pelo `typeof` de `client-mutation.ts:66`) | `GENERIC_UPLOAD_ERROR` (já correto, pelo `typeof` de `:388`) |
| `'409'` | `'409'` | `'409'` |
| `'  texto  '` | `'  texto  '` (sem aparar) | `'  texto  '` |
| `'Paciente não encontrado.'` | igual | igual |

Com `HTTP 503` (qualquer `error`, inclusive `''`), o lançamento manual cai no ramo ambíguo: `Não foi possível confirmar o salvamento. Envie de novo: o mesmo lançamento não será duplicado.` (`manual-entry-input.ts:179`). **Esse ramo não depende de `error` e fica como está.**

O que é defeito hoje: só as linhas `''` e "só espaços/quebras/`\u00A0`" (invisíveis como `\u200B` ficam como a regra decidida da `REL-FIX-023` e da `REL-FIX-027`: voltam como vieram).

### Divergência entre a linha B-73 e o código

1. A linha pede teste para "não string usa a reserva". **Isso já é verdade hoje nos dois envios** (tabela acima: `typeof` em `client-mutation.ts:66` e em `LaudoUploader.tsx:388`). Esses casos entram como **caracterização** (passam antes e depois); só `''` e espaços são vermelhos antes.
2. A linha manda "sem mudar `manualExamAmbiguousMessage`, `MANUAL_EXAM_UNKNOWN_OUTCOME_MESSAGE`, os textos de reserva nem as rotas", mas **não avisa** que o guardrail `web/tests/unit/guardrails/erros-nos-componentes.test.ts:1093` fixa por texto, em `ManualExamForm.tsx`, **exatamente uma** ocorrência de `result.error ?? 'Não foi possível salvar o lançamento manual.'`. Trocar essa expressão por uma chamada de função **quebra o AC12 da `REL-FIX-027`** (medido: ver "Desenho"). Isso decide o desenho e é por que a story exige "sem edição do guardrail".
3. Os números de linha da linha B-73 (`ManualExamForm.tsx:196-199`, `client-mutation.ts:66`, `LaudoUploader.tsx:387-389`) **continuam certos** em `e7370a4`; o alerta do lançamento manual está em `:255` (a `REL-FIX-027` o citava em `:250`).

## Valor

Quem atende nunca fica diante de uma tela muda ou de uma caixa vermelha vazia quando o servidor responde sem texto. Sem mudar nenhum texto que a pessoa lê hoje.

## Comportamento esperado

Regra única (a mesma da D4 da `REL-FIX-023`, `web/src/lib/lab/local-extraction/local-review.ts:129-132`, e da D3 da `REL-FIX-027`, `web/src/lib/lab/ai-review-failure.ts:37-39`): o `error` do servidor só é mostrado se for `typeof error === 'string' && error.trim() !== ''`, **com o texto original, sem aparar**; qualquer outro caso usa a reserva do envio. Caracteres invisíveis (`\u200B`, `\u200C`, `\u200D`, `\u2060`, `\u00AD`, `\u3164`, `\u2800`) **voltam como vieram** (INFO-RF23-01, decidido na D3 da `REL-FIX-027`).

| Envio | Reserva (letra a letra, **não muda**) |
|---|---|
| Lançamento manual | `Não foi possível salvar o lançamento manual.` |
| Reserva do envio de laudo | `Não foi possível enviar o PDF. Verifique sua conexão e tente novamente.` |

## Desenho proposto (e alternativas)

**Recomendada (A): módulo puro novo `web/src/lib/lab/server-error-text.ts`, com duas funções, e dois usos de uma linha.**

```ts
// só import type de ../client-mutation.ts; sem 'use client', console, fetch
export function usableServerErrorText(value: unknown): string | undefined
  // string com conteúdo: devolve o original; qualquer outro caso: undefined
export function withUsableServerError(result: ClientMutationResult): ClientMutationResult
  // error sem texto utilizável vira undefined; o resto do resultado, igual; não altera o objeto recebido
```

- `ManualExamForm.tsx:187`: `const result = withUsableServerError(await submitter.submit(...))`. A linha `:199` (`result.error ?? '...'`) **não muda**, então a âncora de `erros-nos-componentes.test.ts:1093` segue com exatamente uma ocorrência; o ramo ambíguo (`:197-198`) segue lendo só `code`/`status`.
- `LaudoUploader.tsx:388`: `usableServerErrorText(reserveBody?.error) ?? GENERIC_UPLOAD_ERROR` no lugar do `typeof`.
- Nenhum chamador de `client-mutation.ts` muda; rotas, textos e `client-mutation.ts` ficam com diff vazio.

**Medido no rascunho** (cópia da árvore, descartável; três linhas de componente e o módulo acima): os 7 arquivos de teste ligados ao assunto (`erros-nos-componentes`, `lancamento-manual-mensagem-erro`, `rotas-e-autorizacao`, `ui-e-textos`, `leitura-local-erros`, `guardrails-sem-import`, `frontend-safety`) dão **166/166 sem editar nenhum**, os mesmos 166/166 da base; `eslint` dos três arquivos e `tsc --noEmit` sem saída de erro. Rodando o `depois.mts` (mesmo script, funções do rascunho): `''`, espaços, `\n\t` e `\u00A0` passam a mostrar a reserva em cada envio; `'409'`, `'  texto  '` e `'Paciente não encontrado.'` voltam inalterados; o `HTTP 503` segue no ramo ambíguo.

**Alternativas curtas:**

| | Onde mora a regra | Alcance | Por que não |
|---|---|---|---|
| B | dentro de `requestJsonMutation` (`client-mutation.ts:66`: `error: usableServerErrorText(data.error)`) | uma linha no manual, mas **muda todos os chamadores**: no **óbito** (`TutorPetActions.tsx:123`, `:125-128`) `''` e espaços deixariam de dar toast vazio/branco e passariam a `getMutationErrorCopy`/texto de conflito; os outros quatro não leem `error` e não mudam | amplia a story a uma ação clínica (óbito) que ela não prometeu e não testa; a reserva do laudo (que não usa `requestJsonMutation`) precisaria da função de qualquer jeito. Vira a **B-84** (D7) |
| C | reaproveitar `localSaveResponseMessage` (`local-review.ts:129-132`) ou `aiReviewResponseMessage` (`ai-review-failure.ts:47-52`) | nenhum | as duas devolvem **a reserva delas** (texto de outro envio) e `ai-review-failure.ts` não pode ganhar `import` (AC7 da `REL-FIX-027`: módulo sem import, preso por guardrail). Não dá para reusar sem mudar texto ou guardrail |
| D | trocar a expressão de `:199` por uma chamada (`usableServerErrorText(result.error) ?? '...'`) | só o componente | **quebra** `erros-nos-componentes.test.ts:1093` (medido: 15 de 16 verdes; falha o "AC12: o catch do lançamento manual…"); exigiria editar o guardrail, vetado aqui |

Efeito de manter **três cópias** da regra (A não refatora as duas existentes): custo aceito (refatorar mexeria em `local-review.ts` e `ai-review-failure.ts`, fora de escopo); a deriva é pega por um **teste de equivalência** (AC13) que roda as três com as mesmas entradas.

**Como o guardrail aceita:** as duas chamadas não usam variável de `catch` nem `.catch(` (a lista fechada do AC8 da `REL-FIX-027` não é tocada); `LaudoUserError` continua recebendo o resultado de uma expressão, como diz o limite L2 do próprio guardrail (`erros-nos-componentes.test.ts:9`: "o error do servidor … é a B-73"); `result` não é variável de erro. Medido no rascunho (166/166).

## Critérios de Aceitação

Todos os literais são escritos **à mão** nos testes, nunca importados do código de produção; invisíveis **só por escape** (`\u200B`, etc.). Dados sintéticos.

1. **AC1 (a regra, função pura):** `usableServerErrorText(valor)` devolve **o mesmo texto, sem aparar**, para `'409'`, `'x'`, `'!!!'`, `'Paciente não encontrado.'`, `'  texto com espaços nas pontas  '`, `'\u200B'`, `'\u200C'`, `'\u200D'`, `'\u2060'`, `'\u00AD'`, `'\u3164'`, `'\u2800'` (invisíveis voltam como vieram, com comentário no teste citando INFO-RF23-01); e `undefined` para `''`, `'   '`, `'\n\t'`, `'\u00A0'`, `'\u2003'`, `'\uFEFF'`, `null`, `undefined`, e (por cast, só no teste) `123`, `0`, `false`, `true`, `{}`, `['x','y']`, `Symbol('x')`.
2. **AC2 (`withUsableServerError`):** com `error` utilizável devolve o resultado **sem mudança de valor** (`deepEqual`); com `''` ou espaços devolve o mesmo resultado com `error === undefined` e **todos os outros campos iguais** (`ok`, `code`, `status`, `id`); `ok: true` sem `error` passa igual; o objeto recebido **não é alterado**.
3. **AC3 (lançamento manual, fluxo real das funções puras):** com a `requestJsonMutation` real e `fetch` falso (`HTTP 409`, `code: 'VALIDATION'`; repetir com `HTTP 404`, `code: 'PET_NOT_FOUND'`), a mensagem final calculada como em `ManualExamForm.tsx:197-199` (`isMutationOutcomeAmbiguous(r) ? manualExamAmbiguousMessage(r) : r.error ?? RESERVA`, com `r = withUsableServerError(resultado)`) é, letra a letra:

   | `error` do servidor | Mensagem final |
   |---|---|
   | `''`, `'   '`, `'\n\t'`, `'\u00A0'`, `'\u2003'`, `'\uFEFF'` | `Não foi possível salvar o lançamento manual.` |
   | ausente, `null`, `123`, `0`, `false`, `{}`, `['x','y']` | `Não foi possível salvar o lançamento manual.` (caracterização: já é assim hoje) |
   | `'409'` | `409` |
   | `'  texto com espaços nas pontas  '` | `  texto com espaços nas pontas  ` |
   | `'Paciente não encontrado.'` | `Paciente não encontrado.` |
   | `'\u200B'` | `\u200B` (como veio) |

4. **AC4 (ramo ambíguo intacto):** com `HTTP 503`, `HTTP 500`, `code: 'TIMEOUT'`, `'NETWORK'` e `'INVALID_RESPONSE'`, cada um com `error: ''` **e** com `error: 'texto'`, a mensagem final é a de `manualExamAmbiguousMessage` do código, igual à de hoje (`LOOKUP_FAILED`, `AUTHORIZATION_UNAVAILABLE`, `RATE_LIMIT_UNAVAILABLE` e a genérica `Não foi possível confirmar o salvamento. Envie de novo: o mesmo lançamento não será duplicado.`, cada uma por literal escrito à mão no teste); `MANUAL_EXAM_UNKNOWN_OUTCOME_MESSAGE` igual a `Não foi possível saber se o lançamento foi salvo. Confira a planilha evolutiva antes de lançar de novo.`; `manual-entry-input.ts` e o `catch` de `ManualExamForm.tsx:210-211` sem diff.
5. **AC5 (reserva do envio de laudo, função):** `usableServerErrorText(valor) ?? GENERIC_UPLOAD_ERROR` (com o literal `Não foi possível enviar o PDF. Verifique sua conexão e tente novamente.` escrito no teste) dá a reserva para `''`, espaços, `\n\t`, `\u00A0`, `null`, ausente, `123`, `{}`, `['x','y']`, e devolve inalterado `'409'`, `'  texto  '`, `'Sessão expirada. Faça login novamente.'`, `'Limite de reservas pendentes para este paciente foi atingido. Conclua ou aguarde antes de tentar novamente.'`.
6. **AC6 (os componentes usam a função; prova por fonte, falhando se não achar o trecho):** em `ManualExamForm.tsx`, **exatamente uma** `withUsableServerError(await submitter.submit(`, import de `@/lib/lab/server-error-text`, e a expressão `result.error ?? 'Não foi possível salvar o lançamento manual.'` ainda **exatamente uma vez**; em `LaudoUploader.tsx`, **exatamente uma** `usableServerErrorText(reserveBody?.error) ?? GENERIC_UPLOAD_ERROR`, import do mesmo módulo, e **nenhum** `typeof reserveBody?.error`. O texto de `GENERIC_UPLOAD_ERROR` (`:44`) e a reserva do manual não mudam.
7. **AC7 (sem log novo, invariante 7):** o diff não acrescenta nenhuma linha com `console.`; o módulo novo não tem `console`, `fetch`, `'use client'` nem `import` que não seja `import type`; nenhum texto de `error` do servidor vai para log, evento ou relatório.
8. **AC8 (guardrail intacto):** `web/tests/unit/guardrails/erros-nos-componentes.test.ts` e todo arquivo de teste existente com diff **vazio** e verdes; nenhuma exceção nova na lista de usos, de classes controladas ou de limites.
9. **AC9 (rotas e cliente de rede intactos):** `git diff --stat -- web/src/app/api web/src/lib/client-mutation.ts web/src/lib/lab/manual-entry-input.ts supabase` vazio; nenhum `status` nem `code` mudam.
10. **AC10 (deriva das três cópias da regra):** para as mesmas entradas do AC1, `usableServerErrorText(e) !== undefined` é equivalente a `localSaveResponseMessage({ ok: false, error: e }) !== LOCAL_SAVE_FALLBACK_MESSAGE` e a `aiReviewResponseMessage('confirm', { ok: false, error: e }) !== AI_REVIEW_FALLBACK_MESSAGE.confirm`.
11. **AC11 (gate):** `npm run lint`, `npm run typecheck` e `npm test` verdes, com a linha **"Piso de cobertura: OK."**. O arquivo novo está em `src/lib/**` (escopo do piso de `web/tests/coverage-floor.json`: 93 linhas, 92 branches, 92 funções; sem exclusão que o alcance) e **entra na conta**: com os ACs 1 e 2 ele fica em 100% de linhas, branches e funções, então o agregado sobe uma fração e o piso não corre risco; sem o AC2 a função `withUsableServerError` ficaria sem cobertura e **puxaria o agregado para baixo**. `npm run check:migrations` sem mudança.
12. **AC12 (sem caractere invisível literal):** `grep -nP '[\x{200B}-\x{200D}\x{2060}\x{00AD}\x{3164}\x{2800}\x{00A0}\x{2003}\x{FEFF}]'` sobre o módulo novo, o teste novo, `ManualExamForm.tsx`, `LaudoUploader.tsx`, esta story e o gate do `@qa` não acha nada (os invisíveis dos testes estão escritos por escape).

## Mutantes que `@dev` e `@qa` devem matar

| # | Mutação | Morta por |
|---|---|---|
| M1 | tirar `.trim()` de `usableServerErrorText` | AC1 (`'   '`) |
| M2 | devolver `value.trim()` | AC1 (`'  texto com espaços nas pontas  '`) |
| M3 | tirar o `typeof` (aceitar não string) | AC1 (`123`, `{}`, `['x','y']`, `Symbol`) |
| M4 | tratar invisíveis como vazio (por exemplo `/[\u200B\u2060]/` no `trim`) | AC1 (`'\u200B'`) |
| M5 | trocar `!== ''` por `.length > 1` | AC1 (`'x'`) |
| M6 | `withUsableServerError` devolve o resultado sem mexer | AC2, AC3 (`''`) |
| M7 | `withUsableServerError` zera `error` sempre | AC2, AC3 (`'409'`) |
| M8 | `withUsableServerError` perde `code`/`status`/`ok` (devolve só `{ error }`) | AC2, AC4 |
| M9 | `withUsableServerError` altera o objeto recebido | AC2 |
| M10 | remover o `withUsableServerError(` de `ManualExamForm.tsx:187` | AC6 |
| M11 | `LaudoUploader.tsx:388` volta ao `typeof` | AC6 |
| M12 | `LaudoUploader.tsx:388` usa `GENERIC_AI_ERROR` ou texto do manual como reserva | AC6, AC5 |
| M13 | aplicar a regra só quando `ok` for `true` (ramo errado) | AC3 |
| M14 | texto de `GENERIC_UPLOAD_ERROR` ou reserva do manual alterado em uma letra | AC3, AC5, AC6 |
| M15 | `console.error(result.error)` acrescentado | AC7 |
| M16 | `??` trocado por `\|\|` em `:388` | **equivalente** (a função só devolve `undefined` ou texto não vazio): declarar |

## Tarefas

- [ ] 1. Confirmar de novo os números de linha e que `main` não mudou os arquivos tocados.
- [ ] 2. **Vermelho primeiro:** `web/tests/unit/server-error-text.test.ts` (ACs 1, 2, 3, 4, 5, 6, 7, 10, 12). Rodar contra a base com um **stub próprio** (`usableServerErrorText` devolve o valor se for string; `withUsableServerError` devolve o resultado) e registrar o que falha (esperado: `''` e espaços; os casos de não string e o ramo ambíguo passam antes).
- [ ] 3. Criar `web/src/lib/lab/server-error-text.ts` (puro, comentário curto com a origem: REL-FIX-033, B-73, regra da D4 da REL-FIX-023).
- [ ] 4. `ManualExamForm.tsx:187` e `LaudoUploader.tsx:388` (import + uma linha cada). Nenhuma outra edição.
- [ ] 5. Verde; rodar os mutantes M1 a M15 um por vez, restaurando; registrar no Dev Agent Record.
- [ ] 6. Gate local da raiz: `npm run lint`, `npm run typecheck`, `npm test` (conferir "Piso de cobertura: OK."), `npm run check:migrations`; `git diff --stat` sem `web/src/app/api`, `client-mutation.ts`, `manual-entry-input.ts`, `supabase`, nem teste existente (ACs 8 e 9).
- [ ] 7. File List e Change Log.

## Riscos

1. **Mudar texto visto por quem atende.** Só muda quando o servidor manda `error` vazio ou em branco (hoje: nunca); os dois textos de reserva já existem e **não** são editados (AC3, AC5, AC6, M14). Com texto de verdade, nada muda.
2. **Alcançar outros chamadores sem querer.** A recomendação (A) **não** toca `client-mutation.ts`: `TutorPetActions` (óbito), `TutorForm`, `PacienteForm` e `ClinicSwitcher` ficam como estão (AC9). Se a regra fosse para dentro de `requestJsonMutation` (alternativa B), o óbito mudaria (D7).
3. **Teste que espelha o componente.** O AC3 monta a escolha de `:197-199` fora do componente; só o AC6 (fonte) liga uma coisa à outra. Se alguém reescrever o trecho mantendo o texto do AC6 mas mudando o resto, o AC3 não vê. Aceito: o guardrail geral já vigia o `catch` e o ramo ambíguo (limite igual ao L1 da `REL-FIX-027`: sem renderizar componente).
4. **Três cópias da regra** (`local-review.ts:129-132`, `ai-review-failure.ts:37-39`, módulo novo): pode divergir; o AC10 pega.
5. **Reserva do laudo fala em "conexão"** quando o motivo foi uma resposta do servidor sem texto: é o texto de hoje e o plano proíbe mudá-lo; não é decisão desta story.

## Fora de escopo

- **Outros envios** com `error` do servidor: óbito do paciente (`TutorPetActions.tsx:123`, `:125-128`; proposto como **B-84**, D7), cadastro de tutor e de paciente, troca de clínica (não leem `error`).
- **B-75** (exclusão no controle de peso sem aviso quando o navegador recusa gravar) e **B-76** (pendências low do guardrail `erros-nos-componentes`, `docs/plano-conclusao-2026-12.md:134`): sem relação com esta story.
- Mudar `manualExamAmbiguousMessage`, `MANUAL_EXAM_UNKNOWN_OUTCOME_MESSAGE`, `GENERIC_UPLOAD_ERROR`, a reserva do manual, o `catch` de `ManualExamForm.tsx:210-211`, `requestJsonMutation`, rotas, `mapLabSubmissionError`, `mapReserveLaudoUploadError`.
- Refatorar `localSaveResponseMessage` e `aiReviewResponseMessage` para usar o módulo novo.
- Tratar caracteres invisíveis como vazio (decidido na D3 da `REL-FIX-027`).
- Autorização, tenancy, RLS, migrations, cron, CI, E2E, `web/tests/coverage-floor.json`; auditar produção (invariante 6).

## Não conferido

- **Navegador:** nada foi visto na tela (alerta que some, caixa em branco, reserva depois do conserto, `LaudoUploader` em `status: 'error'` sem alerta). Tudo por leitura e por chamada das funções puras.
- `npm test` inteiro, `npm run lint` e `npm run typecheck` da raiz, CI, CodeRabbit: **não rodados**. Só rodei os 7 arquivos de teste ligados ao assunto (166/166, base e rascunho), `eslint` dos três arquivos e `tsc --noEmit` no rascunho. O rascunho é do `@sm`; o `@dev` escreve o seu.
- Se alguma resposta real traz `error` vazio, em branco ou invisível: pelas rotas lidas, não; **produção não consultada**. Não li uma por uma as mensagens das chamadas `new ApiValidationError(` em `web/src/lib/lab/**` e `web/src/lib/lab/pet-death.ts` (as que vi têm texto fixo).
- Se outra branch aberta toca `ManualExamForm.tsx` ou `LaudoUploader.tsx` (não comparei branches).
- Os números de linha valem para `e7370a4`; o `@dev` confere de novo antes de editar.
- Quais respostas não JSON ou com `error` de tipo estranho um proxy real devolveria (a story fecha a borda pela regra, não por caso observado).

## Invariantes respeitados

1. Sem PII em log, evento ou relatório: o módulo novo não loga nem lê nada além do valor recebido; nenhum `console.*` novo (AC7). 2. Nenhuma mudança de autorização, tenancy, RLS nem cliente de serviço; nenhuma rota, `status` ou `code` tocados. 3. Migrations intocadas. 4. Invariante 5: nenhuma calculadora tocada. 5. Nada em produção (invariante 6). 6. Nenhum teste existente removido, pulado, afrouxado ou editado (AC8).

## Decisões abertas para o @po (propostas do @sm)

- **D1 — Onde mora a regra.** Proposta: **(A)** módulo novo `web/src/lib/lab/server-error-text.ts`. Motivo: único lugar que serve aos dois envios sem alcançar `TutorPetActions` (B) nem exigir `import` em `ai-review-failure.ts` (C, vetado pelo AC7 da `REL-FIX-027`). Alternativas B, C e D na seção "Desenho".
- **D2 — Como o lançamento manual consome.** Proposta: **religar `result`** com `withUsableServerError(await submitter.submit(...))` e não tocar `:199`. Motivo: a âncora de `erros-nos-componentes.test.ts:1093` fica verde sem edição; trocar a expressão (D) a quebra (medido).
- **D3 — Duas funções ou uma.** Proposta: duas (`usableServerErrorText` e `withUsableServerError`; esta usa a primeira). Motivo: a reserva do laudo trabalha com texto, o manual com o resultado inteiro; uma só obrigaria um dos dois a se adaptar.
- **D4 — Invisíveis.** Proposta: **não tratar** (voltam como vieram), preso por teste com comentário. Motivo: mesma regra da `REL-FIX-023` e da `REL-FIX-027` (D3); uma regra só no site.
- **D5 — Prova de que o componente usa a função.** Proposta: **substring com contagem exata** (AC6), no estilo de `lancamento-manual-mensagem-erro.test.ts:265-280`, e não AST. Motivo: são duas linhas fixas, e o guardrail geral por AST já vigia o resto; AST custaria mais que a própria correção.
- **D6 — Não refatorar as duas cópias existentes** da regra; só o teste de equivalência (AC10). Motivo: mexer em `local-review.ts` e `ai-review-failure.ts` está fora do que a linha B-73 manda.
- **D7 — Óbito do paciente.** `TutorPetActions.tsx:123` e `:125-128` têm a mesma borda (conflito com `error: ''` mostra aviso vazio; `'   '` mostra aviso em branco; lido, **não executado**). Proposta: **fora desta story**, linha nova **B-84** (texto abaixo). Motivo: o plano fala em "outros dois envios", o óbito é ação sobre registro clínico, e o conserto cabe em uma linha (`withUsableServerError(result)`) com o módulo desta story já pronto.
- **D8 — Estimativa.** Proposta: manter **0,15 d** do plano (módulo de 8 linhas, duas linhas de componente, um arquivo de teste). Se o `@po` quiser a prova por AST (D5), subir para 0,3 d.
- **D9 — Pergunta ao dono.** Nenhuma: nenhum texto visto por quem atende muda.

## File List (prevista)

| Arquivo | Mudança |
|---|---|
| `web/src/lib/lab/server-error-text.ts` | **novo** (puro) |
| `web/tests/unit/server-error-text.test.ts` | **novo** (ACs 1 a 7, 10, 12) |
| `web/src/components/lab/ManualExamForm.tsx` | import e `withUsableServerError(` em `:187` |
| `web/src/components/lab/LaudoUploader.tsx` | import e `:388` |
| `docs/stories/REL-FIX-033.error-vazio-do-servidor-no-lancamento-manual-e-na-reserva-do-envio-de-laudo.md` | esta story (checkboxes, File List, Dev Agent Record) |
| `docs/qa/gates/REL-FIX-033-error-vazio-do-servidor-no-lancamento-manual-e-na-reserva-do-envio-de-laudo.yml` | gate do `@qa` |

**Não tocar:** `web/src/lib/client-mutation.ts`, `web/src/lib/lab/manual-entry-input.ts`, `web/src/app/api/**`, `web/src/app/lab/**`, `web/tests/unit/guardrails/**` e qualquer teste existente, `web/tests/coverage-floor.json`, `supabase/`, `docs/plano-conclusao-2026-12.md` (o orquestrador aplica o texto abaixo), `.aiox-core/`.

## Texto proposto para o plano

**Linha B-73 quando implementada** (o orquestrador preenche os campos entre `<>` com o gate; 6 colunas, 7 barras):

| B-73 | **Implementada em <data>, aguardando CI do PR e merge** (story `REL-FIX-033`, GO <n>/10 do `@po`; gate do `@qa` <veredito>; `npm test` <N>/<N>, piso de cobertura OK). `error` vazio do servidor nos dois envios do lab: no lançamento manual (`web/src/components/lab/ManualExamForm.tsx`, `result` passa por `withUsableServerError`, a expressão `result.error ?? 'Não foi possível salvar o lançamento manual.'` fica como estava) e na reserva do envio de laudo (`web/src/components/lab/LaudoUploader.tsx`, `usableServerErrorText(reserveBody?.error) ?? GENERIC_UPLOAD_ERROR`); `''`, só espaços e não texto usam a reserva de cada envio, texto com conteúdo (inclusive `'409'` e com espaços nas pontas) volta letra a letra, caracteres invisíveis voltam como vieram; ramo ambíguo do lançamento manual, `MANUAL_EXAM_UNKNOWN_OUTCOME_MESSAGE`, textos de reserva e rotas sem diff. Regra em `web/src/lib/lab/server-error-text.ts`, igual à da D4 da `REL-FIX-023` e da D3 da `REL-FIX-027`. Sem prova em navegador | `@sm` `@po` `@dev` `@qa` | B-65 | 0,15 d | Teste que falha antes e passa depois: `error` `''` e só espaços usam a reserva de cada envio (não string já usava); texto com conteúdo, inclusive `'409'`, volta letra a letra; ramo ambíguo intacto; guardrail `erros-nos-componentes.test.ts` verde sem edição; `lint`, `typecheck` e `test` verdes |

**Linha nova, só se o `@po` aceitar a D7** (próximo número livre: **B-84**; 6 colunas, 7 barras):

| B-84 | `error` vazio do servidor no registro de óbito do paciente (`web/src/app/lab/tutores/[id]/TutorPetActions.tsx:123` e `:125-128`, `result.error` vindo de `requestJsonMutation`): `''` mostra aviso vazio e só espaços mostra aviso em branco, no conflito de estado e na recusa comum. Nenhuma rota emite isso hoje (efeito prático nenhum; fechar a borda). Usar `withUsableServerError` da `REL-FIX-033`, sem mudar `client-mutation.ts` nem os textos (origem: D7 da `REL-FIX-033`). Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-73 | 0,1 d | Teste que falha antes e passa depois: `error` `''` e só espaços usam o texto de reserva do conflito e `getMutationErrorCopy`; texto com conteúdo volta letra a letra; `lint`, `typecheck` e `test` verdes |

**Gate que recebe o bloco de fechamento:** `docs/qa/gates/REL-FIX-027-revisao-da-leitura-por-ia-texto-fixo-para-queda-de-conexao-e-guardrail-dos-componentes.yml` (a D10 que originou a B-73 é dele; o `closure_proposals.b_73` dele fica **substituído** por esta linha). O `@qa` escreve, no gate da `REL-FIX-033`, `closure_proposals.closure_rel_fix_033`, e o orquestrador (`@devops`), depois do merge, cola o bloco `closure_rel_fix_033` (`data`, `aplicado_por`, `itens: 'D10 da REL-FIX-027 (B-73)'`, `how`, `status`, `residual`) no **fim** do gate da `REL-FIX-027` (depois de `post_merge`), no mesmo formato do `closure_rel_fix_027` que a `REL-FIX-027` colou no fim do gate da `REL-FIX-023`; `residual`: "B-84, se aceita" e "prova em navegador com o dono".

## Change Log

| Data | Versão | Mudança |
|---|---|---|
| 2026-12-07 | 0.1 | Rascunho do `@sm` (River) sobre `main` em `e7370a4`: problema conferido por leitura e por chamada das funções reais; desenho (A) medido num rascunho em cópia (166/166 nos 7 testes ligados, sem editar nenhum); alternativas B, C e D descartadas com motivo; divergência da linha B-73 registrada (guardrail `:1093` e "não string" já correto); decisões D1 a D9 para o `@po`. Status: Draft |

## QA Results

(vazio; preenchido pelo `@qa`)
