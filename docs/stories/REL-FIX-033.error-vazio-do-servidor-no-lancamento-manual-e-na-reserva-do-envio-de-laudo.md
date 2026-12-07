# REL-FIX-033 — `error` vazio do servidor no lançamento manual e na reserva do envio de laudo: o alerta não some nem aparece em branco (B-73)

**Status:** Done (2026-12-07; mesclada pelo PR #97, merge `256e53e`; gate do `@qa` PASS na iteração 2; CI do PR: run `47924382281` (`pull_request`, cabeça `e1b934a`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 1709 testes, `src/lib/**` 94.68%, 94.16% e 94.79% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.65% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 188 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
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

Efeito de manter **três cópias** da regra (A não refatora as duas existentes): custo aceito (refatorar mexeria em `local-review.ts` e `ai-review-failure.ts`, fora de escopo); a deriva é pega por um **teste de equivalência** (AC10, comparação por valor, decisão D6 do `@po`) que roda as três com as mesmas entradas.

**Como o guardrail aceita:** as duas chamadas não usam variável de `catch` nem `.catch(` (a lista fechada do AC8 da `REL-FIX-027` não é tocada); `LaudoUserError` continua recebendo o resultado de uma expressão, como diz o limite L2 do próprio guardrail (`erros-nos-componentes.test.ts:9`: "o error do servidor … é a B-73"); `result` não é variável de erro. Medido no rascunho (166/166).

## Critérios de Aceitação

Todos os literais são escritos **à mão** nos testes, nunca importados do código de produção; invisíveis **só por escape** (`\u200B`, etc.). Dados sintéticos.

1. **AC1 (a regra, função pura):** `usableServerErrorText(valor)` devolve **o mesmo texto, sem aparar** (`strictEqual` com o literal), para `'409'`, `'x'`, `'!!!'`, `'Paciente não encontrado.'`, `'  texto com espaços nas pontas  '`, e para os invisíveis e caracteres de controle `'\u200B'`, `'\u200C'`, `'\u200D'`, `'\u200E'`, `'\u2060'`, `'\u00AD'`, `'\u180E'`, `'\u3164'`, `'\u2800'`, `'\u0000'`, `'\u0085'`, `'\u202E'`, `' \u200B '` (voltam como vieram: limite declarado **L-B73-1**, com comentário no teste citando INFO-RF23-01 e a D4 do `@po` desta story); e `undefined` para `''`, `' '`, `'   '`, `'\n\t'`, `'\r\n'`, `'\u000B\u000C'`, `'\u00A0'`, `'\u1680'`, `'\u2003'`, `'\u2028'`, `'\u2029'`, `'\u202F'`, `'\u3000'`, `'\uFEFF'`, `null`, `undefined`, e (por cast, só no teste) `123`, `0`, `false`, `true`, `{}`, `['x','y']`, `Symbol('x')`.
2. **AC2 (`withUsableServerError`):** com `error` utilizável (`'409'`, `'  texto com espaços nas pontas  '`) devolve resultado com valor igual ao recebido (`deepStrictEqual`); com `''`, `'   '` ou `'\u00A0'` devolve resultado com `r.error === undefined` e `ok`, `code`, `status` e `id` iguais aos recebidos, **conferidos campo a campo** (o teste não exige nem proíbe a chave `error` presente com valor `undefined`: `deepStrictEqual` contra um objeto sem a chave fica vetado, para não prender a implementação); `ok: true` sem `error` passa com valor igual; o objeto recebido **não é alterado** (passar um objeto congelado com `Object.freeze` e conferir que não lança e que os campos seguem iguais).
3. **AC3 (lançamento manual, fluxo real das funções puras):** com a `requestJsonMutation` real e `fetch` falso (`HTTP 409`, `code: 'VALIDATION'`; repetir com `HTTP 404`, `code: 'PET_NOT_FOUND'`), a mensagem final calculada como em `ManualExamForm.tsx:197-199` (`isMutationOutcomeAmbiguous(r) ? manualExamAmbiguousMessage(r) : r.error ?? RESERVA`, com `r = withUsableServerError(resultado)`) é, letra a letra:

   | `error` do servidor | Mensagem final |
   |---|---|
   | `''`, `'   '`, `'\n\t'`, `'\u00A0'`, `'\u2003'`, `'\u2028'`, `'\u3000'`, `'\uFEFF'` | `Não foi possível salvar o lançamento manual.` |
   | ausente, `null`, `123`, `0`, `false`, `{}`, `['x','y']` | `Não foi possível salvar o lançamento manual.` (caracterização: já é assim hoje) |
   | `'409'` | `409` |
   | `'  texto com espaços nas pontas  '` | `  texto com espaços nas pontas  ` |
   | `'Paciente não encontrado.'` | `Paciente não encontrado.` |
   | `'\u200B'`, `'\u0085'` | o próprio valor (como veio; L-B73-1) |

4. **AC4 (ramo ambíguo intacto):** com `HTTP 503`, `HTTP 500`, `code: 'TIMEOUT'`, `'NETWORK'` e `'INVALID_RESPONSE'`, cada um com `error: ''` **e** com `error: 'texto'`, a mensagem final é a de `manualExamAmbiguousMessage` do código, igual à de hoje (`LOOKUP_FAILED`, `AUTHORIZATION_UNAVAILABLE`, `RATE_LIMIT_UNAVAILABLE` e a genérica `Não foi possível confirmar o salvamento. Envie de novo: o mesmo lançamento não será duplicado.`, cada uma por literal escrito à mão no teste); `MANUAL_EXAM_UNKNOWN_OUTCOME_MESSAGE` igual a `Não foi possível saber se o lançamento foi salvo. Confira a planilha evolutiva antes de lançar de novo.`; `manual-entry-input.ts` e o `catch` de `ManualExamForm.tsx:210-211` sem diff.
5. **AC5 (reserva do envio de laudo, função):** `usableServerErrorText(valor) ?? GENERIC_UPLOAD_ERROR` (com o literal `Não foi possível enviar o PDF. Verifique sua conexão e tente novamente.` escrito no teste) dá a reserva para `''`, `'   '`, `'\n\t'`, `'\u00A0'`, `'\u3000'`, `null`, ausente, `123`, `{}`, `['x','y']`, e devolve inalterado `'409'`, `'  texto  '`, `'Sessão expirada. Faça login novamente.'`, `'Limite de reservas pendentes para este paciente foi atingido. Conclua ou aguarde antes de tentar novamente.'` e `'\u200B'` (L-B73-1). Cada valor passa antes por `JSON.parse(JSON.stringify({ ok: false, error: valor }))`, como o corpo chega de `reserveRes.json()`.
6. **AC6 (os componentes usam a função; prova por fonte com contagem exata, falhando se não achar o trecho; decisão D5 do `@po`):**
   - `ManualExamForm.tsx`: **exatamente uma** `withUsableServerError(await submitter.submit(`; **exatamente um** `submitter.submit(` e **exatamente um** `requestJsonMutation(` (nenhum segundo envio fora da função); **exatamente uma** `result.error` no arquivo, e ela está em `result.error ?? 'Não foi possível salvar o lançamento manual.'` (contada **exatamente uma vez**, como a âncora de `erros-nos-componentes.test.ts:1093`); **exatamente um** `import { withUsableServerError } from '@/lib/lab/server-error-text'`.
   - `LaudoUploader.tsx`: **exatamente uma** `usableServerErrorText(reserveBody?.error) ?? GENERIC_UPLOAD_ERROR`; **exatamente uma** `reserveBody?.error` no arquivo (a de dentro da chamada) e **nenhuma** `reserveBody.error` nem `typeof reserveBody?.error` (nenhum outro caminho leva o `error` cru a `LaudoUserError`; a prova completa dessa frase é o AC13, da iteração 2, porque as contagens deste AC sozinhas não veem desestruturação, `!`, colchete nem apelido: TEST-RF33-01); **exatamente um** `import { usableServerErrorText } from '@/lib/lab/server-error-text'`.
   - O texto de `GENERIC_UPLOAD_ERROR` (`:44`) e a reserva do manual não mudam (literais escritos à mão no teste, achados exatamente uma vez cada no fonte).
   - Limite declarado **L-B73-2**, em comentário no teste: a prova é por fonte e não distingue trecho em comentário nem renderiza o componente (mesma família do L1 e do L4 de `erros-nos-componentes.test.ts`); a regra em si é provada rodando as funções (AC1 a AC5). Contagens medidas pelo `@po` no rascunho: todas batem (ver "Validação do @po").
7. **AC7 (sem log novo, invariante 7):** o diff não acrescenta nenhuma linha com `console.`; o módulo novo não tem `console`, `fetch`, `'use client'` nem `import` que não seja `import type`; nenhum texto de `error` do servidor vai para log, evento ou relatório.
8. **AC8 (guardrail intacto):** `web/tests/unit/guardrails/erros-nos-componentes.test.ts` e todo arquivo de teste existente com diff **vazio** e verdes; nenhuma exceção nova na lista de usos, de classes controladas ou de limites.
9. **AC9 (rotas e cliente de rede intactos):** `git diff --stat -- web/src/app/api web/src/lib/client-mutation.ts web/src/lib/lab/manual-entry-input.ts supabase` vazio; nenhum `status` nem `code` mudam.
10. **AC10 (deriva das três cópias da regra, por valor; decisão D6 do `@po`):** para **todas** as entradas do AC1 (por cast onde não forem string), `usableServerErrorText(e) ?? LOCAL_SAVE_FALLBACK_MESSAGE` é **estritamente igual** a `localSaveResponseMessage({ ok: false, error: e })`, e `usableServerErrorText(e) ?? AI_REVIEW_FALLBACK_MESSAGE.confirm` é **estritamente igual** a `aiReviewResponseMessage('confirm', { ok: false, error: e })` (os dois nomes de reserva importados dos módulos deles; é o único lugar do teste em que se importa reserva de produção, porque aqui o que se compara é a regra, não o texto). Comparar o valor, e não só "deu reserva ou não", pega também uma cópia que passe a aparar o texto. Medido pelo `@po` com o rascunho: 0 divergências em 54 entradas.
11. **AC11 (gate):** `npm run lint`, `npm run typecheck` e `npm test` verdes, com a linha **"Piso de cobertura: OK."**. O arquivo novo está em `src/lib/**` (escopo do piso de `web/tests/coverage-floor.json`: 93 linhas, 92 branches, 92 funções; sem exclusão que o alcance) e **entra na conta**: com os ACs 1 e 2 ele fica em 100% de linhas, branches e funções, então o agregado sobe uma fração e o piso não corre risco; sem o AC2 a função `withUsableServerError` ficaria sem cobertura e **puxaria o agregado para baixo**. `npm run check:migrations` sem mudança.
12. **AC12 (sem caractere invisível literal):** com `LC_ALL=C.UTF-8` (sem ele o `grep -P` deste ambiente recusa `\x{}` acima de 255: medido), `grep -nP '[\x{0001}-\x{0008}\x{000B}\x{000C}\x{000E}-\x{001F}\x{007F}-\x{00A0}\x{00AD}\x{034F}\x{115F}\x{1160}\x{1680}\x{180E}\x{2000}-\x{200F}\x{2028}-\x{202F}\x{205F}-\x{206F}\x{2800}\x{3000}\x{3164}\x{FE00}-\x{FE0F}\x{FEFF}\x{FFA0}\x{E0000}-\x{E007F}]'` sobre o módulo novo, o teste novo, `ManualExamForm.tsx`, `LaudoUploader.tsx`, esta story e o gate do `@qa` não acha nada (os invisíveis e controles dos testes estão escritos por escape `\uXXXX`). Na validação do `@po`, a mesma busca dá 0 nesta story e nos dois componentes.
13. **AC13 (iteração 2, TEST-RF33-01: lista fechada de usos de `reserveBody` em `LaudoUploader.tsx`, por contagem com regex, sem AST):** no fonte inteiro de `LaudoUploader.tsx`, (a) `const reserveBody = ` aparece **exatamente uma vez**; (b) `usableServerErrorText(reserveBody?.error)` aparece **exatamente uma vez**; (c) o número de ocorrências de `/\breserveBody\b/g` é **igual** a (a) + (b) + o número de acessos a campo com nome que não seja `error`, contados por `/\breserveBody(?:\?\.|\.)(?!error\b)[A-Za-z_$][\w$]*/g`. Na cabeça `54d5759`: 8 = 1 + 1 + 6 (`?.ok`, `.laudoId`, `.storagePath`, `.laudoId`, `.storagePath`, `.bucket`). Assim, qualquer uso de `reserveBody` solto (apelido, desestruturação, `?? {}`, espalhamento, argumento de função, `as`), com `!`, com colchete, ou uma segunda leitura de `error` reprova. **Têm de cair** (cada um sozinho, num `if` novo antes do atual): B13 `const { error: erroDaReserva } = reserveBody ?? {}`; B14 `reserveBody!.error`; B15 `reserveBody?.['error']`; B17 `const corpo = reserveBody` com `corpo?.error`; `(reserveBody as { error?: string }).error`; `const copia = { ...reserveBody }` com `copia.error`; segunda `reserveBody?.error`. **Têm de passar:** ler um campo novo (`const codigoDaReserva = reserveBody?.code`); reler um campo que já existe (`reserveBody?.bucket ?? reserveBody.bucket ?? 'laudos'`); o `throw` da reserva escrito em uma linha só; um campo novo no tipo do corpo (`code?: string`). Falha fechada aceita: comentário que cite `reserveBody` solto, ou renomear a variável, exige atualizar o teste.
14. **AC14 (iteração 2, TEST-RF33-02: a expressão é o argumento de `throw new LaudoUserError(`):** `/throw new LaudoUserError\(\s*usableServerErrorText\(reserveBody\?\.error\) \?\? GENERIC_UPLOAD_ERROR,?\s*\)/g` casa **exatamente uma vez** em `LaudoUploader.tsx` (aceita quebra de linha e vírgula final, como hoje, e a forma em uma linha). **Tem de cair:** Q12 (`throw new Error(` no lugar de `throw new LaudoUserError(` na reserva).
15. **AC15 (iteração 2, TEST-RF33-03: texto longo volta inteiro):** `const LONGO = 'Paciente não encontrado. '.repeat(40)`, com `LONGO.length === 1000` conferido no teste, volta **idêntico** (`strictEqual`) em `usableServerErrorText(LONGO)`; no caminho do AC5 (depois de `JSON.parse(JSON.stringify({ ok: false, error: LONGO }))`, com `?? GENERIC_UPLOAD_ERROR`); no fluxo do AC3 (`requestJsonMutation` real com HTTP 409, `withUsableServerError`, mensagem final); e nas duas cópias antigas (`localSaveResponseMessage`, `aiReviewResponseMessage('confirm', ...)`). Em teste próprio, **fora** de `USAVEIS`, para não mudar a linha `assert.strictEqual(entradas.length, 41)` do AC10. **Têm de cair:** Q08a (corte em 100) e Q08b (corte em 300).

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
| M17 | `trim()` trocado por `trimStart()` ou `trimEnd()` | **equivalente** (um texto é só espaço se e só se um lado aparado dá `''`): declarar |
| M18 | `value.trim() !== ''` trocado por `!/^\s*$/.test(value)` | **equivalente** (o `\s` do JS é o mesmo conjunto que o `trim` remove): declarar |
| M19 | `trim()` trocado por `replace(/ /g, '')` (só o espaço comum) | AC1 (`'\n\t'`, `'\u00A0'`, `'\u3000'`) |
| M20 | `withUsableServerError` troca `error` por `''` em vez de `undefined` | AC2, AC3 (mensagem `''`) |
| M21 | segundo caminho em `LaudoUploader.tsx` que leva `reserveBody?.error` cru a `LaudoUserError` (um `if` novo antes do atual) | AC6 (`reserveBody?.error` exatamente uma); medido na sonda do `@po` |
| M22 | `ManualExamForm.tsx` guarda o resultado cru noutra variável e a mensagem lê o `error` dela | AC6 (`withUsableServerError(await submitter.submit(` e `result.error` exatamente uma); medido na sonda |
| M23 | uma das cópias existentes passa a aparar o texto devolvido (`local-review.ts:131` ou `aiReviewResponseMessage`) | AC10 (comparação por valor, `'  texto com espaços nas pontas  '`) |
| M24 | uma das cópias existentes passa a tratar `'\u200B'` como vazio | AC10 |
| M25 | trecho exigido pelo AC6 só em comentário, com o código de hoje (ou `reserveBody?.error ?? GENERIC_UPLOAD_ERROR`, sem a função) de volta | AC6 (contagens de `submitter.submit(` e de `reserveBody?.error` passam a 2); medido na sonda. Burla deliberada que ainda passe fica **declarada** (L-B73-2) |

## Tarefas

- [x] 1. Confirmar de novo os números de linha e que `main` não mudou os arquivos tocados.
- [x] 2. **Vermelho primeiro:** `web/tests/unit/server-error-text.test.ts` (ACs 1, 2, 3, 4, 5, 6, 7, 10, 12), com os comentários dos limites L-B73-1 (invisíveis e controles voltam como vieram) e L-B73-2 (prova por fonte) no topo do arquivo. Rodar contra a base com um **stub próprio** (`usableServerErrorText` devolve o valor se for string; `withUsableServerError` devolve o resultado) e registrar o que falha (esperado: `''` e espaços; os casos de não string e o ramo ambíguo passam antes).
- [x] 3. Criar `web/src/lib/lab/server-error-text.ts` (puro, comentário curto com a origem: REL-FIX-033, B-73, regra da D4 da REL-FIX-023).
- [x] 4. `ManualExamForm.tsx:187` e `LaudoUploader.tsx:388` (import + uma linha cada). Nenhuma outra edição.
- [x] 5. Verde; rodar os mutantes M1 a M15 e M19 a M25 um por vez, restaurando (M23 e M24 mexem por um instante em `local-review.ts` ou `ai-review-failure.ts` e voltam com diff vazio); declarar M16 a M18 como equivalentes; registrar no Dev Agent Record.
- [x] 6. Gate local da raiz: `npm run lint`, `npm run typecheck`, `npm test` (conferir "Piso de cobertura: OK."), `npm run check:migrations`; `git diff --stat` sem `web/src/app/api`, `client-mutation.ts`, `manual-entry-input.ts`, `supabase`, nem teste existente (ACs 8 e 9).
- [x] 7. File List e Change Log.

**Iteração 2 (decisão do `@po` sobre o gate; só teste e story):**

- [x] 8. Em `web/tests/unit/server-error-text.test.ts`, acrescentar os testes do AC13, do AC14 e do AC15, sem mudar nem remover asserção existente. Única linha existente que muda: o comentário do L-B73-2 no topo do arquivo, que passa a dizer que o segundo caminho cru na reserva é provado pelo AC13 e que ficam como limite só os casos da seção "Decisão do `@po` sobre o gate (iteração 2)" (motivo: o comentário de hoje não pode descrever um limite maior do que o real nem omitir o novo).
- [x] 9. Vermelho das regras novas: rodar cada burla e mutante listado nos AC13 a AC15 sozinho numa cópia (B13, B14, B15, B17, `as`, espalhamento, segunda `reserveBody?.error`, Q12, Q08a, Q08b), restaurando; e cada mudança legítima listada no AC13 passando. Registrar no Dev Agent Record (iteração 2).
- [x] 10. Gate local da raiz: `npm run lint`, `npm run typecheck`, `npm test` ("Piso de cobertura: OK."), `npm run check:migrations`; `git diff --stat` da iteração só com o teste e a story (nada em `web/src`, guardrails sem diff); busca do AC12 com `LC_ALL=C.UTF-8` com 0 linhas.
- [x] 11. File List, Change Log e Status Ready for Review.

## Riscos

1. **Mudar texto visto por quem atende.** Só muda quando o servidor manda `error` vazio ou em branco (hoje: nunca); os dois textos de reserva já existem e **não** são editados (AC3, AC5, AC6, M14). Com texto de verdade, nada muda.
2. **Alcançar outros chamadores sem querer.** A recomendação (A) **não** toca `client-mutation.ts`: `TutorPetActions` (óbito), `TutorForm`, `PacienteForm` e `ClinicSwitcher` ficam como estão (AC9). Se a regra fosse para dentro de `requestJsonMutation` (alternativa B), o óbito mudaria (D7).
3. **Teste que espelha o componente.** O AC3 monta a escolha de `:197-199` fora do componente; só o AC6 (fonte) liga uma coisa à outra. Se alguém reescrever o trecho mantendo o texto do AC6 mas mudando o resto, o AC3 não vê. Aceito: o guardrail geral já vigia o `catch` e o ramo ambíguo (limite igual ao L1 da `REL-FIX-027`: sem renderizar componente).
4. **Três cópias da regra** (`local-review.ts:129-132`, `ai-review-failure.ts:37-39`, módulo novo): pode divergir; o AC10 pega, por valor, em qualquer entrada do AC1 (divergência fora dessas entradas não é vista).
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

## Validação do @po (Pax, 2026-12-07, `local/b73` em `b7cf86a`, base `e7370a4`)

**Veredito: GO, 9/10.** Status Draft → Ready. D1 a D9 fechadas em "Decisões do @po"; ACs 1, 2, 3, 5, 6, 10 e 12, mutantes (M17 a M25), tarefas 2 e 5 e risco 4 ajustados. Nenhuma decisão em aberto para o `@dev`. Nenhuma pergunta para o dono.

**O que o `@po` executou (fora da árvore, em `/tmp/claude-0/s/414586641564/scratchpad/po-b73/`):** cópia por `git archive HEAD` (`arvore/`) com `web/node_modules` por link; um rascunho próprio do desenho (A) na cópia (módulo de duas funções, `import` e uma linha em cada componente; descartável, não é o do `@dev`); `npm test` inteiro da cópia (`node scripts/run-unit-tests.mjs`): **1665/1665**, "**Piso de cobertura: OK.**" (`src/lib/**` 94,53% / 94,07% / 94,62% contra 93/92/92; o módulo novo conta no escopo, 86/93 carregados, porque o rascunho não tem teste), saída em `teste-depois.out`; `tsc --noEmit` sem erro (`tsc.out` vazio); `eslint` dos três arquivos sem saída; `ataque.mts` (54 entradas, hoje e depois, com `requestJsonMutation`, `isMutationOutcomeAmbiguous` e `manualExamAmbiguousMessage` reais e as duas cópias existentes da regra; saída em `ataque.out`); `obito.mts` (escolha de `TutorPetActions.tsx:120-130` copiada, `obito.out`); `ac6.mjs` (as contagens do AC6 contra a base, o rascunho e sete mutantes, `ac6.out`). Parte dos invisíveis de `ataque.mts` ficou como caractere literal no arquivo de evidência (fora da árvore; o valor é o mesmo). **Não rodados:** `npm run lint` inteiro, `check:migrations`, `npm test` inteiro na base, navegador, CI.

### Checklist de 10 pontos (`validate-next-story`)

| # | Ponto | Nota | Observação |
|---|---|---|---|
| 1 | Título e objetivo claros | 1 | Alerta que some ou fica em branco com `error` vazio, nos dois envios nomeados pela B-73 |
| 2 | Descrição completa | 1 | Código, chamadores, rotas e reprodução conferidos (abaixo); levantamento das rotas fechado por `grep` |
| 3 | Critérios de aceite testáveis | 0,5 | Literais à mão e vermelho antes, mas: o AC6 por substring deixava vivo um segundo caminho cru (M21, M22); o AC10 comparava só "deu reserva ou não" e não pegava uma cópia que passasse a aparar; o AC1 não prendia U+2028, U+2029, U+3000 nem caracteres de controle; o AC12 falha neste ambiente sem `LC_ALL=C.UTF-8`. Todos ajustados nesta validação |
| 4 | Escopo dentro e fora | 1 | Dois envios dentro; óbito fora com motivo (D7); `client-mutation.ts`, rotas e textos sem diff |
| 5 | Dependências | 1 | B-65 mesclada (`REL-FIX-027` Done). Outras branches abertas não comparadas (não conferido) |
| 6 | Estimativa | 1 | 0,15 d (D8) |
| 7 | Valor | 1 | Tela nunca muda nem vazia quando o servidor recusa sem texto; nenhum texto novo |
| 8 | Riscos | 1 | Cinco riscos com mitigação; risco 4 ajustado ao AC10 por valor |
| 9 | Critério de pronto | 1 | AC11 (gate), mutantes M1 a M25 |
| 10 | Alinhamento com plano e código | 0,5 | Linhas da B-73 conferem; divergências com a linha registradas e certas. Ajustes: o texto proposto da B-84 descrevia mal o óbito (na recusa comum, `''` já cai em `getMutationErrorCopy`; o aviso sempre tem título) e a seção "Desenho" citava um "AC13" que não existe (corrigido para AC10) |

### Conferência das afirmações centrais (em `e7370a4`, por leitura e por execução onde dito)

- **Tabela "o que cada envio mostra hoje": confere, por execução** (`ataque.out`), e é maior do que a story dizia. Hoje, nos dois envios, qualquer `error` que o `trim` do JS reduz a `''` dá alerta sumido (`''`) ou caixa em branco: `' '`, `'   '`, `'\n\t'`, `'\r\n'`, `'\u000B\u000C'`, `'\u00A0'`, `'\u1680'`, `'\u2000'`, `'\u2003'`, `'\u200A'`, `'\u2028'`, `'\u2029'`, `'\u202F'`, `'\u205F'`, `'\u3000'`, `'\uFEFF'`; não string (`null`, ausente, `123`, `0`, `false`, `true`, `{}`, `['x','y']`) já usa a reserva; texto com conteúdo volta igual. A tabela de casos medida, hoje e depois do rascunho:

  | `error` do servidor (sintético) | Hoje (lançamento manual com HTTP 409 e reserva do laudo) | Depois do rascunho |
  |---|---|---|
  | `''` | `''`: alerta some | reserva de cada envio |
  | `' '`, `'   '`, `'\n\t'`, `'\r\n'`, `'\u000B\u000C'` | o próprio valor: caixa em branco | reserva de cada envio |
  | `'\u00A0'`, `'\u1680'`, `'\u2000'`, `'\u2003'`, `'\u200A'`, `'\u202F'`, `'\u205F'`, `'\u3000'`, `'\uFEFF'`, `'\u2028'`, `'\u2029'` | o próprio valor: caixa em branco | reserva de cada envio |
  | `'\u200B'`, `'\u200C'`, `'\u200D'`, `'\u200E'`, `'\u200F'`, `'\u2060'`, `'\u00AD'`, `'\u180E'`, `'\u3164'`, `'\u2800'`, `'\u115F'`, `'\uFFA0'`, `'\u034F'`, `'\uFE0F'`, `'\u202E'`, `'\u{E0020}'`, `'\u200B\u00A0'`, `' \u200B '` | o próprio valor (caixa sem nada legível; inferido do valor, não visto em navegador) | **igual a hoje** (L-B73-1, D4) |
  | `'\u0000'`, `'\u0001'`, `'\u001F'`, `'\u007F'`, `'\u0085'` | o próprio valor | **igual a hoje** (L-B73-1, D4) |
  | `'x'`, `'409'`, `'!!!'`, `'  texto  '`, `'Paciente não encontrado.'` | o próprio texto | o mesmo texto, letra a letra, sem aparar |
  | `null`, ausente, `123`, `0`, `false`, `true`, `{}`, `['x','y']` | reserva de cada envio | reserva de cada envio |

- **Âncora do guardrail: confere.** `erros-nos-componentes.test.ts:1093` é `assert.equal(source.split("result.error ?? 'Não foi possível salvar o lançamento manual.'").length, 2)`, ou seja, exatamente uma ocorrência em `ManualExamForm.tsx`. O desenho recomendado religa `result` em `:187` e não toca `:199`; com o rascunho, o `npm test` inteiro dá 1665/1665 sem editar teste (inclui os três arquivos que também leem `LaudoUploader.tsx` e não estavam entre os 7 rodados pelo `@sm`: `sql-e-migrations.test.ts:251`, `laudo-reservation-contracts.test.ts`, `suporte-whatsapp-com-acento.test.ts`).
- **Chamadores de `requestJsonMutation`: confere** (seis chamadas em cinco arquivos: `ManualExamForm.tsx:188`, `TutorPetActions.tsx:103` e `:163`, `TutorForm.tsx:80`, `PacienteForm.tsx:126`, `ClinicSwitcher.tsx:66`). Só o manual e o óbito leem `error`. O desenho (A) não toca `client-mutation.ts` nem importa o módulo novo fora dos dois componentes, então o óbito fica igual por construção. **Correção ao texto do óbito** (`obito.out`, com a `requestJsonMutation` real e cópia da escolha de `:120-130`, sem renderizar): no conflito de estado (`STATE_CONFLICT`), `''` e `'   '` dão o aviso com título "Situação do paciente alterada" e mensagem vazia ou em branco; na recusa comum, `''` **já** cai em `getMutationErrorCopy` (o `result.error ?` de `:125` é falso para `''`) e só `'   '` dá o título "Não foi possível registrar o óbito" com mensagem em branco. O aviso do óbito nunca fica inteiro vazio (tem título). Texto da B-84 ajustado.
- **HTTP 503: confere, por execução.** Com 503 e com 500 (`code: 'VALIDATION'`), e com 503 e `code: 'LOOKUP_FAILED'`, cada um com `error: ''` e `error: 'texto'`, a mensagem é a mesma antes e depois (ramo ambíguo; `manualExamAmbiguousMessage` lê só `code` e `status`).
- **Nenhuma rota emite `error` vazio: confere por leitura e por `grep`.** As 38 chamadas `new ApiValidationError(` em `web/src/lib/lab/**` (inclui `pet-death.ts`, `:45` e `:48`) e as 11 de `web/src/lib/api-validation.ts` têm literal ou modelo com letras fixas; isso fecha o item "não li uma por uma" do `@sm` (por padrão de busca, não chamada por chamada). Produção não consultada.

### Ataque ao desenho recomendado (A)

- **(a) Valor que ainda deixa o alerta em branco depois da mudança: existe, e fica como limite declarado.** Tudo o que o `trim` do JS remove (todos os espaços Unicode da categoria Zs, tab, VT, FF, CR, LF, U+2028, U+2029, U+FEFF) passa a dar a reserva. Ficam de fora, e voltam como vieram, os invisíveis de formatação e largura zero (U+200B a U+200F, U+2060, U+202A a U+202E, U+180E, U+00AD, U+034F, seletores de variação, marcas de etiqueta U+E0000 a U+E007F), os de glifo em branco (U+3164, U+2800, U+115F, U+FFA0) e os de controle C0 e C1 (U+0000 a U+001F menos os espaços, U+007F, U+0085). Decisão na D4 (limite L-B73-1). Nenhum deles fica **pior** do que hoje.
- **(b) Regressão em texto normal: nenhuma achada.** O rascunho devolve o valor original sem aparar: `'x'`, `'409'`, `'!!!'`, `'  texto  '` e `'Paciente não encontrado.'` saem idênticos (`ataque.out`). Só muda o que hoje já é alerta sumido ou em branco.
- **(c) Campos de `result` depois de `withUsableServerError`: nada se perde.** `submitter.submit<T>` devolve `Promise<T>` com `T = ClientMutationResult` (`lab-submission.ts:100`); a função devolve o mesmo tipo, e o resto de `handleSubmit` usa só `result.ok`, `isMutationOutcomeAmbiguous(result)` e `manualExamAmbiguousMessage(result)` (que leem `code` e `status`) e `result.error`. Medido com objeto congelado: `ok`, `code`, `status` e `id` iguais, objeto recebido intacto, objeto novo devolvido; `tsc --noEmit` sem erro. O rascunho deixa a chave `error` presente com `undefined`; o AC2 foi reescrito para conferir campo a campo e não prender esse detalhe (um `deepStrictEqual` contra objeto sem a chave reprovaria uma implementação certa).
- **(d) Três cópias da regra.** O AC10 do rascunho comparava só "deu reserva ou não": uma cópia que passasse a devolver `error.trim()` (texto aparado) passaria. Reescrito para comparar **por valor**, com todas as entradas do AC1: qualquer divergência numa dessas entradas reprova (M23, M24). Medido no rascunho: 0 divergências em 54 entradas. Divergência fora das entradas não é vista (declarado no risco 4).
- **Prova por fonte (D5), sonda `ac6.mjs`:** com as contagens do AC6 reescrito, a base reprova (6 motivos), o rascunho passa, e morrem M10, M11, M21 (segundo caminho cru na reserva), M22 (resultado cru noutra variável), M25 (trecho só em comentário com o código de hoje, nas duas telas) e um apelido local no manual. Com a versão do `@sm` (só a expressão e o `import`), M21 e M22 passavam.

## Decisões do @po

- **D1 — Onde mora a regra: (A), módulo novo `web/src/lib/lab/server-error-text.ts`.** Único lugar que serve aos dois envios sem alcançar o óbito (B) e sem `import` em `ai-review-failure.ts` (C, vetado pelo AC7 da `REL-FIX-027`). Medido: 1665/1665 sem editar teste.
- **D2 — O lançamento manual religa `result` com `withUsableServerError(await submitter.submit(...))` e não toca `:199`.** A âncora de `erros-nos-componentes.test.ts:1093` fica verde sem edição; a alternativa D a quebra (medido pelo `@sm`).
- **D3 — Duas funções.** A reserva trabalha com texto, o manual com o resultado inteiro; `withUsableServerError` usa `usableServerErrorText`.
- **D4 — Regra = `typeof value === 'string' && value.trim() !== ''`, sem nada além do `trim` do JS.** Invisíveis, glifos em branco e caracteres de controle voltam como vieram (limite **L-B73-1**, comentário no teste citando INFO-RF23-01). Motivos: é a regra das duas cópias existentes (D4 da `REL-FIX-023`, D3 da `REL-FIX-027`) e o AC10 exige que as três deem o mesmo valor; não há lista fechada e estável de "invisíveis" (formatação, glifo em branco, controle, etiquetas), e uma lista própria arriscaria engolir texto legítimo; nenhuma rota emite isso; nenhum caso fica pior do que hoje. Mudar isso seria decisão para as três cópias juntas, fora desta story. Os espaços Unicode e as quebras U+2028 e U+2029 entram no AC1 e no AC3 porque o `trim` já os cobre.
- **D5 — Prova por substring com contagem exata, sem AST, apertada.** A versão do `@sm` deixava vivos M21 e M22 (caminho cru paralelo); as contagens novas do AC6 (`submitter.submit(`, `requestJsonMutation(`, `result.error`, `reserveBody?.error`, `reserveBody.error`) os matam, medido na sonda. A regra em si é provada rodando as funções (AC1 a AC5) e o fluxo real de `requestJsonMutation` (AC3, AC4); o componente não é renderizado (L-B73-2, mesma família do L1 do guardrail). Burla deliberada que mantenha os trechos e mude o resto fica declarada; não vale AST para 0,15 d.
- **D6 — Não refatorar `local-review.ts` nem `ai-review-failure.ts`, aceito só com o AC10 por valor**, que prende as três cópias em todas as entradas do AC1. Os dois arquivos seguem com diff vazio.
- **D7 — Óbito do paciente: fora, linha nova B-84.** Outra tela (`web/src/app/lab/**`), ação sobre registro clínico, comportamento diferente (aviso com título, `''` já cai no texto de reserva na recusa comum) e teste próprio; a B-73 nomeia só os dois envios. Texto pronto em "Texto proposto para o plano".
- **D8 — Estimativa: 0,15 d**, mantida (sem AST; as contagens novas são poucas linhas no mesmo teste).
- **D9 — Pergunta ao dono: nenhuma.** Nenhum texto novo: os dois textos de reserva já existem e não mudam; só passam a aparecer onde hoje a tela fica muda ou em branco. O risco 5 (reserva do laudo fala em "conexão") é texto de hoje e não é decidido aqui.

## Pendências registradas

- **B-84** (óbito do paciente com `error` vazio ou em branco): linha nova proposta para o plano (D7).
- **L-B73-1** (invisíveis, glifos em branco e controles voltam como vieram): limite declarado, mesmo da INFO-RF23-01; sem linha no plano (mexeria nas três cópias; só se o dono ou um caso real pedir).
- **L-B73-2** (prova de uso por fonte, sem renderizar; burla deliberada não vista): limite declarado no teste.
- **Prova em navegador:** não feita; com o dono, junto da COND-RF27-02 e da A-09 (residual do bloco de fechamento).
- **Não conferido pelo `@po`:** outras branches abertas que toquem `ManualExamForm.tsx` ou `LaudoUploader.tsx`; produção; `npm run lint` inteiro e `check:migrations` (o `@dev` roda no gate).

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

Versão do `@po` (substitui a do `@sm`). O orquestrador preenche os campos entre `<>` com o gate; cada linha tem 6 colunas e 7 barras.

**Linha B-73 quando implementada** (versão do `@po` depois do gate; o orquestrador preenche os campos entre `<>`):

| B-73 | **Implementada em <data>, aguardando CI do PR e merge** (story `REL-FIX-033`, GO 9/10 do `@po`; gate do `@qa` CONCERNS na iteração 1, com o comportamento provado rodando o trecho real dos dois componentes em 692 combinações, nenhuma pior e nenhuma em branco fora do limite declarado, e os três achados de teste fechados na iteração 2, antes do PR: lista fechada de usos do corpo da reserva, que pega segundo caminho cru por desestruturação, afirmação de não nulo, colchete ou apelido (TEST-RF33-01), a expressão presa ao `throw new LaudoUserError(` (TEST-RF33-02) e texto de 1000 caracteres (TEST-RF33-03); gate da iteração 2 <veredito>; `npm test` <N>/<N>, piso de cobertura OK, `server-error-text.ts` 100%). `error` vazio do servidor nos dois envios do lab: no lançamento manual (`web/src/components/lab/ManualExamForm.tsx`, o resultado de `requestJsonMutation` passa por `withUsableServerError` e a expressão `result.error ?? 'Não foi possível salvar o lançamento manual.'` fica como estava) e na reserva do envio de laudo (`web/src/components/lab/LaudoUploader.tsx`, `usableServerErrorText(reserveBody?.error) ?? GENERIC_UPLOAD_ERROR`); `''`, só espaços (inclusive os espaços Unicode e as quebras de linha que o `trim` remove) e não texto usam a reserva de cada envio, sem texto novo; texto com conteúdo (inclusive `'409'` e com espaços nas pontas) volta letra a letra; invisíveis e caracteres de controle voltam como vieram (L-B73-1, mesma regra da INFO-RF23-01); ramo ambíguo do lançamento manual, `MANUAL_EXAM_UNKNOWN_OUTCOME_MESSAGE`, textos de reserva, `client-mutation.ts` e rotas sem diff. Regra em `web/src/lib/lab/server-error-text.ts`, igual à da D4 da `REL-FIX-023` e da D3 da `REL-FIX-027`, com teste que compara as três cópias por valor. Óbito do paciente na B-84. Sem prova em navegador (COND-RF33-03, com o dono, junto da A-09) | `@sm` `@po` `@dev` `@qa` | B-65 | 0,15 d (mais 0,05 d da iteração 2) | Teste que falha antes e passa depois: `error` `''` e só espaços usam a reserva de cada envio (não string já usava, caracterização); texto com conteúdo, inclusive `'409'` e com 1000 caracteres, volta letra a letra; ramo ambíguo intacto; as três cópias da regra dão o mesmo valor; nenhum caminho cru do corpo da reserva até o alerta; guardrail `erros-nos-componentes.test.ts` verde sem edição; `lint`, `typecheck` e `test` verdes |

**Linha nova B-84:** vale o texto de `closure_proposals.b_84` do gate da `REL-FIX-033`, sem mudança (conferido pelo `@po` na iteração 2; substitui a versão anterior desta seção).

**Linha B-86:** não é usada (nada do gate foi adiado).

**Gate que recebe o bloco de fechamento:** `docs/qa/gates/REL-FIX-027-revisao-da-leitura-por-ia-texto-fixo-para-queda-de-conexao-e-guardrail-dos-componentes.yml` (a D10 que originou a B-73 é dele; o `closure_proposals.b_73` dele fica **substituído** pela linha acima). O `@qa` escreve, no gate da `REL-FIX-033`, `closure_proposals.closure_rel_fix_033`, e o orquestrador (`@devops`), depois do merge, cola o bloco `closure_rel_fix_033` (`data`, `aplicado_por`, `itens: 'D10 da REL-FIX-027 (B-73)'`, `how`, `status`, `residual`) no **fim** do gate da `REL-FIX-027` (depois de `post_merge`), no mesmo formato do `closure_rel_fix_027` que a `REL-FIX-027` colou no fim do gate da `REL-FIX-023`; `residual`: "B-84", "L-B73-1 e L-B73-2 (limites declarados; o L-B73-2 reduzido na iteração 2)" e "prova em navegador com o dono"; o `residual` do rascunho do `@qa` que cita TEST-RF33-01 a 03 numa linha nova deixa de valer, porque os três fecham na iteração 2.

## Dev Agent Record

**Agente:** `@dev` (Dex), modo YOLO, 2026-12-07, worktree em `local/b73` (base `3293969`, que é `e7370a4` mais os dois commits da story). Evidências e scripts fora da árvore, em `/tmp/claude-0/s/414586641564/scratchpad/dev-b73/`.

### Commits

| Hash | Mensagem |
|---|---|
| `82f86d3` | `test(lab): error vazio do servidor usa o texto reserva [B-73]` (vermelho) |
| `87f53b2` | `fix(lab): error vazio do servidor usa o texto reserva no lançamento manual e na reserva do laudo [B-73]` (verde) |
| (este) | `docs(story): REL-FIX-033 implementada, aguardando gate do @qa [B-73]` |

Nenhum mutante sobrevivente exigiu reforço: não houve commit de reforço.

### Tarefa 1 (linhas)

Antes da edição, conferido em `3293969`: `ManualExamForm.tsx:187` (`submitter.submit(`), `:199` (`result.error ?? ...`), `:255` (alerta); `LaudoUploader.tsx:388` (`typeof`), `:44` (`GENERIC_UPLOAD_ERROR`). `main` não mudou esses arquivos desde `e7370a4`. Depois do `import` novo, cada linha desce uma: `ManualExamForm.tsx:188` (`withUsableServerError(await submitter.submit(`) e `:200` (expressão da reserva, idêntica); `LaudoUploader.tsx:389`.

### Contagens antes e depois

| Medida | Antes (`3293969`) | Depois (`87f53b2`) |
|---|---|---|
| `npm test` da raiz | 1665/1665, "Piso de cobertura: OK." | **1680/1680**, "**Piso de cobertura: OK.**" (+15, todos de `server-error-text.test.ts`) |
| Cobertura `src/lib/**` (linhas / branches / funções; piso 93/92/92) | 94,62% / 94,07% / 94,62%, 86/92 carregados | 94,63% / 94,11% / 94,64%, 87/93 carregados; `server-error-text.ts` 100/100/100 |
| Cobertura `src/app/api/**` (piso 91/84/94) | 93,92% / 91,65% / 95,12% | igual |
| 13 arquivos de teste ligados ao assunto (os 7 do `@sm`, mais `sql-e-migrations`, `laudo-reservation-contracts`, `suporte-whatsapp-com-acento`, `local-review-save-message`, `ai-review-failure`, `manual-entry-input`) | 227/227 | 227/227 sem edição, mais 15/15 do teste novo (242/242) |

### Vermelho e verde

- **Vermelho na árvore** (`82f86d3`, sem o módulo): o arquivo novo falha inteiro no `import` (`ERR_MODULE_NOT_FOUND` de `src/lib/lab/server-error-text.ts`).
- **Vermelho com stub próprio** (cópia `git archive`, stub com o comportamento de hoje: `usableServerErrorText` devolve o valor se for string, `withUsableServerError` devolve o resultado): **7 passam, 8 falham**. Falham AC1 (vazias: `''` devolvido), AC2 campo a campo (`''`), AC3 com 409 e com 404 (mensagem `''` no lugar da reserva), AC5 (`''`), AC6 nos dois componentes (contagem 0), AC10 (`''` contra a reserva da REL-FIX-023). Passam AC1 dos textos com conteúdo, AC2 com texto e com objeto congelado, AC4 (ramo ambíguo), AC7 e AC12.
- **Caracterização** (script `caracterizacao.mts`, cópia da base): ausente, `null`, `123`, `0`, `false`, `{}` e `['x','y']` já davam a reserva nos dois envios; `''` dava `''` e `'   '` dava `'   '` nos dois.
- **Verde** (`87f53b2`): 15/15 no teste novo; 242/242 nos ligados.

### Mutantes

Rodados um por vez numa cópia `git archive HEAD` de `87f53b2` (com `web/node_modules` por link), restaurando o arquivo depois de cada um; a cópia terminou idêntica a `HEAD` (`diff -r`). Comando de cada rodada: o teste novo mais os 13 ligados. Script `mutantes.py`, saída `mutantes.out`.

| # | Resultado | Morto por |
|---|---|---|
| M1 | morto | AC1, AC2, AC3 (409 e 404), AC5, AC10 |
| M2 | morto | AC1, AC5, AC10 |
| M3 | morto | AC1, AC5, AC10 |
| M4 (U+200B e U+2060 no `trim`) | morto | AC1, AC3, AC5, AC10 |
| M5 | morto | AC1, AC3, AC5, AC10 |
| M6 | morto | AC2, AC3 |
| M7 | morto | AC2, AC3 |
| M8 | morto | AC2, AC4 |
| M9 | morto | AC2 (campo a campo e objeto congelado) |
| M10 | morto | AC6 |
| M11 | morto | AC6 |
| M12a (`GENERIC_AI_ERROR`) e M12b (reserva do manual) | mortos | AC6 |
| M13 | morto | AC2, AC3 |
| M14a (`GENERIC_UPLOAD_ERROR` com uma letra trocada) | morto | AC6 (ver desvio 3) |
| M14b (reserva do manual com uma letra trocada) | morto | AC6, guardrail REL-FIX-027 AC12, LAB-FIX-006 AC3 |
| M15 | morto | AC6 (`result.error` passa a 2), AC7 (`console.` no componente) |
| M16 (`??` por `\|\|` em `:389`) | **equivalente em comportamento, confirmado**; morre por texto no AC6 | a função nunca devolve `''` (AC1, e o mutante próprio P4 morre); a troca só muda o trecho que o AC6 conta |
| M17a (`trimStart`) e M17b (`trimEnd`) | **vivos, equivalentes** | varredura de todos os pontos de código: 0 divergências (`equivalentes.mjs`) |
| M18 (`!/^\s*$/.test`) | **vivo, equivalente** | mesma varredura: 0 divergências |
| M19 | morto | AC1, AC2, AC3, AC5, AC10 |
| M20 | morto | AC2, AC3 |
| M21 | morto | AC6 (`reserveBody?.error` passa a 3) |
| M22 | morto | AC6 (`withUsableServerError(await submitter.submit(` passa a 0), LAB-FIX-006 AC3 |
| M23a (`local-review.ts` apara) | morto | AC10, REL-FIX-023 AC7 |
| M23b (`aiReviewResponseMessage` apara) | morto | AC10, REL-FIX-027 AC3 |
| M24a (`local-review.ts` trata U+200B como vazio) | morto | AC10 (só ele) |
| M24b (`ai-review-failure.ts` trata U+200B como vazio) | morto | AC10, REL-FIX-027 AC4 |
| M25a (manual: trecho só em comentário, código de hoje) | morto | AC6 (`submitter.submit(` passa a 2) |
| M25b (laudo: trecho em comentário e o `typeof` de hoje) | morto | AC6 |
| M25c (laudo: trecho em comentário e `reserveBody?.error ?? GENERIC_UPLOAD_ERROR`) | morto | AC6 |

Mutantes próprios do `@dev`:

| # | Mutação | Resultado |
|---|---|---|
| P1 | `withUsableServerError` devolve uma cópia (`{ ...result }`) sem tratar `error` | morto (AC2, AC3) |
| P2 | o objeto devolvido perde `id` | morto (AC2 campo a campo) |
| P3 | condição de `withUsableServerError` invertida | morto (AC2, AC3) |
| P4 | `usableServerErrorText` devolve `''` em vez de `undefined` | morto (AC1, AC2, AC3, AC5, AC10) |
| P5 | sem o atalho `result.error === undefined` (o sucesso ganha a chave `error: undefined`) | morto (AC2, `ok: true` com valor igual) |
| P6 | o objeto devolvido perde `status` | morto (AC2, AC4) |
| P7 | manual troca `??` por `\|\|` na expressão da reserva | morto (AC6, guardrail REL-FIX-027 AC12, LAB-FIX-006 AC3) |

Total: 33 rodadas da lista da story (M1 a M25 com variantes) e 7 próprias. Vivos só M17a, M17b e M18, os três declarados equivalentes na story e confirmados por varredura. Nenhum vivo não equivalente.

### Gate local (da raiz do worktree, em `87f53b2`)

- `npm run lint`: sem erro e sem aviso.
- `npm run typecheck`: sem erro.
- `npm test`: 1680/1680, 0 falha, 0 pulado; "**Piso de cobertura: OK.**"; cobertura acima.
- `npm run check:migrations`: "Migration integrity PASS: 45 active file(s)".
- AC8 e AC9: `git diff --stat 3293969 HEAD -- web/src/app/api web/src/lib/client-mutation.ts web/src/lib/lab/manual-entry-input.ts web/src/lib/lab/local-extraction/local-review.ts web/src/lib/lab/ai-review-failure.ts supabase web/tests/unit/guardrails .github` vazio; nenhum teste existente com diff.
- AC7: nenhuma linha `console.` acrescentada em `web/src` (as duas linhas do diff que citam `console.` são asserções do teste novo).
- AC12: a busca do AC12 com `LC_ALL=C.UTF-8` sobre o módulo, o teste, os dois componentes e esta story: 0 linhas.

### Desvios em relação à story

1. **Variantes de mutantes:** M12, M14, M17, M23, M24 e M25 foram rodados em duas ou três variantes (a, b, c) para cobrir cada arquivo ou cada forma descrita.
2. **M16:** a story o declara equivalente. Em comportamento ele é equivalente (confirmado), mas o teste o mata por texto, porque o AC6 conta o trecho exato `usableServerErrorText(reserveBody?.error) ?? GENERIC_UPLOAD_ERROR`. Não é reforço novo: é efeito do AC6 como a story o escreveu.
3. **M14a** morre só pelo AC6 (contagem do literal no fonte), não pelo AC3 nem pelo AC5, porque esses dois usam a reserva escrita à mão no teste e não a constante do componente (o componente não é renderizado; L-B73-2).
4. **Asserções a mais, dentro dos ACs:** AC6 também conta a declaração `const GENERIC_UPLOAD_ERROR = '...'` (exatamente uma); AC7 também conta `console.` nos dois componentes (0 no manual, 2 no `LaudoUploader`, os dois anteriores a esta story); AC4 também passa pelo fluxo real de `requestJsonMutation` para `NETWORK` e `INVALID_RESPONSE` e confere que a mensagem com e sem `withUsableServerError` é a mesma; AC10 confere que são 41 entradas.
5. **AC12 no teste** cobre módulo, teste, os dois componentes e esta story; o arquivo de gate do `@qa` ainda não existe e fica para a busca do próprio `@qa`.
6. **Escapes:** a ferramenta de escrita converteu parte dos escapes em caracteres literais no primeiro rascunho do teste; o arquivo foi normalizado por script (`escapar.py`, só caracteres invisíveis e de controle viram escape) antes do commit, e a busca do AC12 dá 0.

### Não conferido

- Navegador: nada foi visto na tela (alerta que some, caixa em branco, reserva depois da correção). Prova por função pura, pelo fluxo real de `requestJsonMutation` e por fonte (L-B73-2).
- CI do PR, CodeRabbit, pgTAP e E2E: não rodados.
- Produção: não consultada (se alguma resposta real traz `error` vazio).
- Outras branches abertas que toquem `ManualExamForm.tsx` ou `LaudoUploader.tsx`: não comparadas.
- `npm run check:predeploy`: não rodado (só os quatro comandos do gate acima).

### File List

| Arquivo | Mudança |
|---|---|
| `web/src/lib/lab/server-error-text.ts` | **novo**: `usableServerErrorText` e `withUsableServerError` (puro, só `import type`) |
| `web/tests/unit/server-error-text.test.ts` | **novo**: 15 testes na iteração 1 (ACs 1 a 7, 10 e 12; limites L-B73-1 e L-B73-2 no topo); iteração 2: mais 3 testes (AC13, AC14, AC15) e o comentário do L-B73-2 reescrito, total 18 |
| `web/src/components/lab/ManualExamForm.tsx` | `import` e `withUsableServerError(` em `:188` (a expressão de `:200` não muda) |
| `web/src/components/lab/LaudoUploader.tsx` | `import` e `:389` |
| `docs/stories/REL-FIX-033.error-vazio-do-servidor-no-lancamento-manual-e-na-reserva-do-envio-de-laudo.md` | status, tarefas, Dev Agent Record (iterações 1 e 2), File List, Change Log |

Iteração 2: nenhum arquivo em `web/src`; só o teste e esta story.

### Iteração 2 (TEST-RF33-01 a 03; AC13, AC14, AC15)

**Agente:** `@dev` (Dex), modo YOLO, 2026-12-07, sobre `ba5063f`. Evidências em `/tmp/claude-0/s/414586641564/scratchpad/dev-b73/` (`mutantes2.py`, `mutantes2.out`, `depois2-npm-test.out`).

**Commits:** `2893faa` (`test(lab): iteração 2 da prova por fonte da reserva do laudo [B-73]`) e o desta atualização da story (`docs(story): REL-FIX-033 iteração 2 implementada, aguardando gate do @qa [B-73]`).

**O que mudou no teste (tarefa 8):** três testes novos no fim de `server-error-text.test.ts`, sem mudar nem remover asserção existente; a única parte existente alterada é o comentário do L-B73-2 no topo, com o texto da decisão do `@po` (AC13 e AC14 prendem a reserva; ficam declarados B04, B06, B18 e trecho só em comentário que mantenha as contagens).

- **AC13:** `const reserveBody = ` exatamente uma; `usableServerErrorText(reserveBody?.error)` exatamente uma; ocorrências de `reserveBody` (com limite de palavra) iguais a declaração + leitura + acessos a campo que não é `error`. Na cabeça: 8 = 1 + 1 + 6 (`?.ok`, `.laudoId`, `.storagePath`, `.laudoId`, `.storagePath`, `.bucket`), como a story mede. Acrescentei também que os acessos a outros campos são mais de zero, para a regex não passar por não achar nada.
- **AC14:** a regex da story casa exatamente uma vez.
- **AC15:** `'Paciente não encontrado. '.repeat(40)`, comprimento 1000 conferido, volta idêntico na função, no caminho do AC5, no fluxo do AC3 (`requestJsonMutation` real, HTTP 409) e nas duas cópias antigas; fora de `USAVEIS` (a contagem 41 do AC10 não muda).

**Contagens:** teste novo 15 → 18; `npm test` da raiz 1680 → **1683/1683**, "**Piso de cobertura: OK.**"; cobertura sem mudança (`src/lib/**` 94,63% / 94,11% / 94,64%, 87/93; `src/app/api/**` 93,92% / 91,65% / 95,12%; `server-error-text.ts` 100/100/100).

**Vermelho das regras novas (tarefa 9):** cada caso sozinho numa cópia `git archive HEAD` de `ba5063f` com o teste novo (e `web/node_modules` por link), restaurando depois; a cópia terminou idêntica (`diff -r`). Rodados o teste novo e os 13 ligados.

| Caso | Resultado | Morto por |
|---|---|---|
| B13 desestruturação (`const { error: erroDaReserva } = reserveBody ?? {}`) | morto | AC13 |
| B14 não nulo (`reserveBody!.error`) | morto | AC13 |
| B15 colchete (`reserveBody?.['error']`) | morto | AC13 |
| B17 apelido (`const corpo = reserveBody`, `corpo?.error`) | morto | AC13 |
| `(reserveBody as { error?: string }).error` | morto | AC13 |
| espalhamento (`const copia = { ...reserveBody }`, `copia.error`) | morto | AC13 |
| segunda `reserveBody?.error` | morto | AC6 e AC13 |
| Q12 (`throw new Error(` no lugar de `throw new LaudoUserError(`) | morto | AC14 |
| Q08a (corte em 100) | morto | AC5 e AC15 |
| Q08b (corte em 300) | morto | AC15 |

Cada burla foi posta num `if (reserveRes.status === 409)` antes do `if` atual, como na sonda do `@po`.

**Mudanças legítimas que passam (18/18 e os 13 ligados verdes):** ler um campo novo (`const codigoDaReserva = reserveBody?.code`); reler `bucket` (`reserveBody?.bucket ?? reserveBody.bucket ?? 'laudos'`); o `throw` da reserva em uma linha; `code?: string` no tipo do corpo.

**Amostra dos mutantes da iteração 1 (continuam mortos):** M1, M2, M6, M9, M10, M11, M21, M23a, M25c e P5. M2 e M23a agora morrem também pelo AC15; M11, M21 e M25c também pelo AC13 (e M11 e M25c pelo AC14).

**Gate local (tarefa 10, da raiz do worktree, com o teste novo):** `npm run lint` 0; `npm run typecheck` 0; `npm test` 1683/1683, 0 falha, "**Piso de cobertura: OK.**"; `npm run check:migrations` PASS (45 arquivos). `git diff --stat ba5063f` da iteração: só `web/tests/unit/server-error-text.test.ts` e esta story; nada em `web/src`, guardrails sem diff. Busca do AC12 com `LC_ALL=C.UTF-8`: 0 linhas.

**Desvios:** (1) a asserção a mais no AC13 (acessos a outros campos mais de zero); (2) a mudança legítima "ler `reserveBody?.code`" foi medida só pelos testes: o tipo do corpo ainda não tem `code`, então ela sozinha não passaria no `tsc` sem o quarto caso (`code?: string`); `tsc` e `eslint` não foram rodados sobre as burlas nem sobre as mudanças legítimas.

**Não conferido:** navegador, CI, CodeRabbit, pgTAP, E2E, produção; mutantes da iteração 1 fora da amostra acima não foram refeitos nesta iteração.

## Change Log

| Data | Versão | Mudança |
|---|---|---|
| 2026-12-07 | 0.1 | Rascunho do `@sm` (River) sobre `main` em `e7370a4`: problema conferido por leitura e por chamada das funções reais; desenho (A) medido num rascunho em cópia (166/166 nos 7 testes ligados, sem editar nenhum); alternativas B, C e D descartadas com motivo; divergência da linha B-73 registrada (guardrail `:1093` e "não string" já correto); decisões D1 a D9 para o `@po`. Status: Draft |
| 2026-12-07 | 0.2 | Validação do `@po` (Pax): GO 9/10, Status Ready. D1 a D9 decididas. Medido em cópia: `npm test` inteiro 1665/1665 com o rascunho do desenho (A), piso OK, `tsc` e `eslint` limpos; tabela de casos medida com 54 entradas (espaços Unicode e U+2028/U+2029 entram na reserva; invisíveis e controles ficam como limite L-B73-1). AC1, AC2, AC3, AC5, AC6 (contagens que matam M21 e M22), AC10 (por valor) e AC12 (com `LC_ALL=C.UTF-8`) reescritos; mutantes M17 a M25; tarefas 2 e 5; risco 4. Texto do óbito corrigido e linha B-84 pronta; texto da B-73 para o plano |
| 2026-12-07 | 0.3 | Implementação do `@dev` (Dex): vermelho em `82f86d3` (com stub: 7 passam, 8 falham; `''` e espaços), verde em `87f53b2` (módulo `server-error-text.ts`, `import` e uma linha em cada componente). `npm test` 1665 → 1680, piso OK; `lint`, `typecheck` e `check:migrations` verdes. Mutantes: M1 a M25 com variantes e 7 próprios, todos mortos menos M17a, M17b e M18 (equivalentes, confirmados por varredura); M16 equivalente em comportamento e morto por texto no AC6. Status Ready for Review |
| 2026-12-07 | 0.4 | Decisão do `@po` (Pax) sobre o gate CONCERNS: iteração 2 agora, só teste e story. AC13 (lista fechada de usos de `reserveBody`, TEST-RF33-01), AC14 (expressão presa ao `throw new LaudoUserError(`, TEST-RF33-02) e AC15 (texto de 1000 caracteres, TEST-RF33-03) novos; frase do AC6 ligada ao AC13; tarefas 8 a 11; INFO-RF33-01 e 02 aceitos sem ação; L-B73-2 reduzido. Conferido em cópia: B13 e B15 passam hoje (31/31, `eslint` e `tsc` limpos); protótipo das regras novas passa no código de hoje, reprova as quatro burlas, `as`, espalhamento, segunda leitura, Q12 e Q08b, e aceita quatro mudanças legítimas. `b_84` do gate vale; B-86 não usada. Status Ready |
| 2026-12-07 | 0.5 | Iteração 2 do `@dev` (Dex): AC13, AC14 e AC15 em `server-error-text.test.ts` (`2893faa`), comentário do L-B73-2 reescrito, nada em `web/src`. B13, B14, B15, B17, `as`, espalhamento, segunda leitura, Q12, Q08a e Q08b mortos; as quatro mudanças legítimas passam; amostra de dez mutantes da iteração 1 segue morta. `npm test` 1680 → 1683, piso OK; `lint`, `typecheck` e `check:migrations` verdes. Status Ready for Review |
| 2026-12-07 | 1.0 | PR #97 mesclado (`256e53e`); CI do PR: run `47924382281` (`pull_request`, cabeça `e1b934a`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 1709 testes, `src/lib/**` 94.68%, 94.16% e 94.79% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.65% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 188 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `47925969426` (`push`, `256e53e`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 1709 testes, "Piso de cobertura: OK."; Vercel no commit: *Deployment has completed*. Plano atualizado (B-73 Concluída; linhas novas B-84 e B-87); anotação de fechamento no gate da REL-FIX-027. Status: Done | orquestrador (@devops) |

## QA Results

### Iteração 1

**Revisor:** Quinn (`@qa`), 2026-12-07, `local/b73` em `deeb1d5`, base `3293969`. Gate: `docs/qa/gates/REL-FIX-033-error-vazio-do-servidor-no-lancamento-manual-e-na-reserva-do-envio-de-laudo.yml`. Evidências fora da árvore, em `/tmp/claude-0/s/414586641564/scratchpad/qa-b73/` (cópias `git archive`, com `web/node_modules` por link; conferidas iguais à cabeça e à base no fim).

**Veredito: CONCERNS, não bloqueante para o merge.** O comportamento está certo e provado; o que segura o PASS é uma lacuna da prova por fonte do AC6 (TEST-RF33-01, medium), sem nenhum caso no código de hoje.

**O que o `@qa` fez, de forma independente:**

- **Escopo:** 5 arquivos, igual à File List; nos componentes, só o `import` e a expressão (no manual, a mesma expressão em duas linhas: abre e fecha o parêntese); `result.error ?? 'Não foi possível salvar o lançamento manual.'` idêntica e com uma ocorrência; diff vazio em `client-mutation.ts`, `local-review.ts`, `ai-review-failure.ts`, `manual-entry-input.ts`, `TutorPetActions.tsx`, `web/src/app/api`, guardrails, `.github`, `supabase`; nenhum teste existente tocado; nenhum texto visível novo; nenhum caractere invisível ou de controle literal (por categoria Unicode e pela busca do AC12); os casos do teste, com os escapes resolvidos, são os do AC1, na mesma ordem.
- **Comportamento no fonte real:** o trecho de cada componente foi extraído do fonte da base e da cabeça, sem tipos, e rodado com `fetch` falso e as funções reais (`requestJsonMutation`, `createIdempotentSubmitter`, `manualExamAmbiguousMessage`): 692 combinações (56 valores de `error`, HTTP 400, 404, 409, 422, 500 e 503, rede, corpo que não é JSON, 401, 200 com `ok: false`). 186 mudam, todas de alerta sumido (13) ou caixa em branco (173) para a reserva de cada envio; nenhuma piorou; nenhuma fica em branco depois, fora o L-B73-1 (invisíveis, iguais antes e depois); texto com conteúdo volta letra a letra, sem aparar; ramo ambíguo igual.
- **Vermelho e verde:** `82f86d3` falha no `import` (módulo ausente); stub próprio do `@qa` sobre a base: 7 passam, 8 falham, todos por `''`; cabeça 15/15.
- **Mutantes:** 60 (32 da story com variantes, 7 do `@dev`, 21 próprios): 49 mortos, 8 equivalentes provados (M17a, M17b, M18 e Q07 por varredura de todos os pontos de código, 1.315.038 entradas, 0 divergências; Q03, Q14, Q15, Q16 por leitura do fluxo), 3 vivos com achado.
- **Ataque ao AC6:** 16 burlas; 9 acusadas (inclusive `submitter.submit` duas vezes, resultado cru noutra variável, chamada num ramo não usado, segundo `if` com `reserveBody?.error`); 3 cabem nos limites declarados (L-B73-2; L2 do guardrail); 4 passam sem declaração (TEST-RF33-01).
- **AC10:** compara as três cópias por valor nas 41 entradas; M23a, M23b, M24a, M24b mortos.
- **Gate local na raiz:** `npm run lint` 0, `npm run typecheck` 0, `npm test` 1680/1680 com "Piso de cobertura: OK." (`src/lib/**` 94,63/94,11/94,64; `src/app/api/**` 93,92/91,65/95,12), `server-error-text.ts` 100% de linhas, branches e funções; `npm run check:migrations` PASS (45 arquivos).

**Desvios do `@dev`, julgados:** M14a morto só pelo AC6 é suficiente (o AC6 conta a constante e o texto exatamente uma vez); asserções a mais nos ACs 4, 6, 7 e 10 aceitas (a do AC7 prende os dois `console.error` antigos do `LaudoUploader`, falha fechada: INFO-RF33-01); M17a, M17b e M18 equivalentes, confirmados; M16 equivalente em comportamento e morto por texto, coerente com a D5.

**Achados:**

| Id | Severidade | Resumo |
|---|---|---|
| TEST-RF33-01 | medium | O AC6 não vê um segundo caminho cru até `LaudoUserError` escrito por desestruturação (`const { error } = reserveBody ?? {}`), `reserveBody!.error`, `reserveBody?.['error']` ou apelido do corpo; os quatro passam lint, typecheck e a suíte inteira, e com `error` `''` numa recusa 409 o alerta some. Nenhum caso hoje |
| TEST-RF33-02 | low | O AC6 não prende a expressão ao `throw new LaudoUserError(`; trocar por `throw new Error(` passa e o texto do servidor vira a reserva (já era assim na base; risco 3 aceito) |
| TEST-RF33-03 | low | Nenhuma entrada longa no AC1; cortar o texto em 300 caracteres passa (o maior texto de erro das rotas tem cerca de 150) |
| INFO-RF33-01 | info | AC7 conta exatamente 2 `console.` no `LaudoUploader` |
| INFO-RF33-02 | info | AC1 e AC10 usam 14 dos 25 brancos do `trim`; os que faltam são da mesma classe |

**Condições:** COND-RF33-01 (CI do PR verde), COND-RF33-02 (rebase sobre o `main` atual, `dfdd7ca` ou posterior, e gate local refeito antes do PR), COND-RF33-03 (navegador com o dono, não bloqueante).

**Não executado:** navegador e renderização dos componentes (o projeto não tem jsdom), CI, E2E, CodeRabbit (WSL), produção, `npm test` inteiro da base (só com o mutante Q12).

**Textos para o plano:** no gate, em `closure_proposals` (`b_73_implementada`, `b_84`, `b_nn_prova_por_fonte`, `closure_rel_fix_033`). Status da story não alterado pelo `@qa`.

### Iteração 2

**Revisor:** Quinn (`@qa`), 2026-12-07, `local/b73` em `5d6ec34`, base da iteração `54d5759`. Evidências em `/tmp/claude-0/s/414586641564/scratchpad/qa-b73/it2/` (cópia `git archive` da cabeça com `web/node_modules` por link, conferida igual à cabeça no fim).

**Veredito: PASS.** Os três achados da iteração 1 estão fechados com prova; uma pendência nova low (TEST-RF33-04), não bloqueante.

- **Escopo:** `git diff 54d5759..HEAD` só com o teste e a story; nada em `web/src`; guardrails sem diff; no teste, a única parte antiga alterada é o comentário do L-B73-2; `test(` 15 para 18, `assert.` 59 para 70, nenhuma asserção removida ou afrouxada; a contagem 41 do AC10 não muda (AC15 fora de `USAVEIS`); zero invisíveis literais no teste, na story e no gate.
- **Achados da iteração 1, refeitos em cópia:** as quatro burlas do TEST-RF33-01 (desestruturação, `!`, colchete, apelido), `as` e espalhamento caem só no AC13, a segunda `reserveBody?.error` no AC6 e no AC13 (todas com `eslint` e `tsc` limpos, então só o teste as segura); Q12 cai só no AC14; Q08b só no AC15; Q08a no AC5 e no AC15. Os 60 mutantes da iteração 1 na cabeça: 52 mortos, os mesmos 8 equivalentes, 0 vivos.
- **Mudanças legítimas com `tsc` e `eslint`:** `code?: string` no tipo; ler `reserveBody?.code` com esse tipo; reler `bucket`; `throw` em uma linha: todas passam nos testes, no `tsc` e no `eslint`. Ler `code` sem mudar o tipo passa nos testes mas o `tsc` recusa (confirma o desvio 2 do `@dev`).
- **Ataque ao AC13:** 16 burlas próprias. 13 acusadas (`Object.values`, `JSON.stringify`, colchete por concatenação, função auxiliar, `Reflect.get`, `for…in`, espaço antes do `?.`, template, `Object.assign`, desestruturação em parâmetro, renomear o corpo, e dois falsos positivos que falham fechado: o nome num comentário novo e `typeof reserveBody`). 3 passam, com o alerta em branco numa recusa 409 com `error: ''` (TEST-RF33-04, low): o JSON guardado noutro nome antes de virar `reserveBody`; `reserveBody?.valueOf()`; segunda leitura do corpo por `reserveRes.clone()`.
- **Desvio 1 do `@dev`** (acessos a outros campos mais de zero): aceito, falha fechada.
- **Gate local na raiz:** `npm run lint` 0, `npm run typecheck` 0, `npm test` 1683/1683 com "Piso de cobertura: OK." (`src/lib/**` 94,63/94,11/94,64; `src/app/api/**` 93,92/91,65/95,12), `server-error-text.ts` 100%; `npm run check:migrations` PASS (45).

| Id | Severidade | Estado |
|---|---|---|
| TEST-RF33-01 | medium | fechado (AC13) |
| TEST-RF33-02 | low | fechado (AC14) |
| TEST-RF33-03 | low | fechado (AC15) |
| INFO-RF33-01 e 02 | info | aceitos pelo `@po` |
| TEST-RF33-04 | low | aberto, linha nova proposta no gate |
| INFO-RF33-03 | info | aceito (falsos positivos que falham fechado) |

**Condições:** COND-RF33-01 (CI do PR), COND-RF33-02 (rebase sobre `dfdd7ca` ou posterior e gate refeito), COND-RF33-03 (navegador com o dono, não bloqueante). **Não executado:** navegador, CI, E2E, CodeRabbit, produção. Textos finais do plano em `closure_proposals` do gate. Status da story não alterado pelo `@qa`.

## Decisão do @po sobre o gate (iteração 2)

**Pax (`@po`), 2026-12-07, `local/b73` em `54d5759`.** Gate CONCERNS da iteração 1 lido inteiro (achados, `closure_proposals`). **Decisão: iteração 2 agora, só teste e story; nada adiado. Status Ready para o `@dev`.** A linha B-86 **não é usada**.

**O que o `@po` conferiu (fora da árvore, em `/tmp/claude-0/s/414586641564/scratchpad/po-b73/`, cópia `iter2/` por `git archive HEAD` de `54d5759`, com `web/node_modules` por link; restaurada no fim):**

- **Duas das quatro burlas, sozinhas na cópia (`aplica.mjs`):** B13 (desestruturação) e B15 (colchete), cada uma num `if (reserveRes.status === 409)` antes do atual: `server-error-text.test.ts` e `erros-nos-componentes.test.ts` verdes (31/31), `eslint` do arquivo 0, `tsc --noEmit` 0. Confere o TEST-RF33-01. Com `error: ''`, o `LaudoUserError('')` leva a `setErrorMsg('')` e o alerta some (por leitura; o `@qa` mediu em cópia).
- **Protótipo das regras novas (`prova-iter2.mjs`, saída em `prova-iter2.out`):** o código de hoje passa; reprovam B13, B14, B15, B17, `as`, espalhamento e segunda `reserveBody?.error` (AC13) e Q12 (AC14); passam as quatro mudanças legítimas do AC13.
- **As mesmas regras como teste, acrescentadas a uma cópia do arquivo de teste:** hoje 18/18; com B13, B15 e Q12, falha só o teste novo correspondente; com Q08b (corte em 300) aplicado ao módulo, falha só o AC15.

| Achado | Decisão | Motivo |
|---|---|---|
| **TEST-RF33-01** (medium) | **Iteração 2 agora: AC13** | A story existe para o alerta não ficar em branco, e o AC6 afirma "nenhum outro caminho" sem prova. Das três saídas do `@qa`, fechar agora custa o mesmo que corrigir o texto (algumas linhas no mesmo teste); alargar o L-B73-2 deixaria declaradas como limite formas usuais de escrever (desestruturação, apelido); levar para linha nova deixaria a story afirmando algo falso até lá. Coerente com a D5: continua contagem por texto e regex, sem AST. O teste conta a mais: o número de ocorrências de `reserveBody` no arquivo, que tem de ser igual a declaração + a única leitura de `error` + acessos a campo com nome que não seja `error` |
| **TEST-RF33-02** (low) | **Iteração 2 agora: AC14** | Uma regex no mesmo teste fecha o mutante Q12 (texto do servidor trocado pela reserva genérica). Anterior à story e fora do diff, mas o custo é uma linha e fecha o risco 3 nesse ponto |
| **TEST-RF33-03** (low) | **Iteração 2 agora: AC15** | Um teste com entrada de 1000 caracteres mata Q08a e Q08b; separado de `USAVEIS` para não mexer na contagem 41 do AC10 |
| **INFO-RF33-01** | **Aceito, sem ação** | Contar exatamente 2 `console.` no `LaudoUploader` falha fechado; tirar um log antigo amanhã só exige atualizar o número |
| **INFO-RF33-02** | **Aceito, sem ação** | A varredura do `@qa` (todos os pontos de código) mostra as três cópias e o `\s` do JS iguais; os brancos que faltam são da mesma classe Zs de U+2003, já presente |

**Limite L-B73-2, depois da iteração 2 (texto que o comentário do teste passa a ter):** a prova de uso é por fonte, sem renderizar o componente. Na reserva do laudo, todo uso de `reserveBody` é preso pelo AC13. Ficam declarados, por serem burla deliberada ou caminho que não passa por `reserveBody`: no manual, o resultado cru guardado dentro do callback de `submitter.submit` por `.then` e lido no alerta (B04); a leitura do `result` já limpo por desestruturação e `String()` (B06, não é caminho cru); `throw new LaudoUserError(await reserveRes.clone().text())` (B18, também L2 do guardrail `erros-nos-componentes`); trecho exigido só em comentário que ainda mantenha todas as contagens.

**Conferência da `b_84` do gate:** **vale**, e substitui a versão do `@po` em "Texto proposto para o plano". `TutorPetActions.tsx:114-130` confere na cabeça (`:114` abre `if (!result.ok || !result.id)`); "inclusive resposta 5xx com texto" confere por leitura (o ramo ambíguo só marca a verificação, e a escolha do aviso cai no `result.error ?` de `:125`); a lição do TEST-RF33-01 na B-84 é pertinente.

**Estimativa:** a B-73 passa de 0,15 d para 0,15 d mais 0,05 d da iteração 2.
