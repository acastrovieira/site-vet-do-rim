# REL-FIX-027 — Revisão da leitura por IA: texto fixo para queda de conexão ao confirmar ou descartar, `error` vazio, alinhamento do lançamento manual e guardrail por AST em `web/src/components/**` (B-65)

**Status:** Draft (2026-12-07; rascunho do `@sm` sobre a base `5d72932`, aguardando validação do `@po`)
**Tipo:** correção de mensagem e de teste (SDC) · **Data:** 2026-12-07
**Origem:** item **B-65** de `docs/plano-conclusao-2026-12.md:125`, que nasceu como achado fora de escopo da `REL-FIX-023` (B-60): "Achado fora de escopo do `@sm`" em `docs/stories/REL-FIX-023.leitura-local-do-pdf-texto-fixo-para-erro-desconhecido-e-guardrail-reforcado.md`; achados **TEST-RF23-02** e **INFO-RF23-01** do gate `docs/qa/gates/REL-FIX-023-leitura-local-do-pdf-texto-fixo-para-erro-desconhecido-e-guardrail-reforcado.yml`.
**Executor:** @dev · **Gate:** @qa · **Estimativa:** o plano diz 0,25 d; **proposta do `@sm`: 0,5 d** (motivo na D8). Sem banco, sem migration, sem rota, sem E2E novo.
**Dependência:** B-60 (`REL-FIX-023`, Done, mesclada). Árvore do levantamento: `main` em `5d72932`. Tudo abaixo foi conferido **por leitura** nesta árvore; a única execução foi um trecho de Node avulso, fora da árvore, que copia a expressão do componente (ver "Em linguagem simples"). **`npm test`, pgTAP, navegador e CI não foram rodados.**

## Problema

### Em linguagem simples

Depois que a IA lê o laudo, o veterinário revisa os valores e aperta **Confirmar revisão e incluir na evolução** ou **Rejeitar leitura da IA**. Se a internet cai nesse momento, a tela mostra um aviso vermelho com o texto que o **navegador** escreveu, em inglês e sem explicação (o texto exato muda de navegador para navegador; não conferi nenhum deles). Pior: o aviso não diz o que o veterinário precisa saber, que é **se a confirmação chegou a ser gravada ou não**. A internet pode cair depois de o servidor gravar e antes de a resposta voltar; aí a revisão já está gravada e a tela fala como se tivesse falhado.

Há ainda um defeito parecido, mais raro: se o servidor responder com `error` vazio, o aviso **some** e a pessoa fica sem saber por que nada aconteceu; com `error` só de espaços, aparece uma caixa vermelha em branco.

A boa notícia, conferida no código das rotas (item "Idempotência"): **repetir a confirmação com os mesmos valores, ou repetir o descarte, é seguro**; o servidor responde "já feito" e não grava duas vezes. Por isso o texto novo pode e deve dizer "não foi possível confirmar se foi registrado; confirme de novo", e **não** pode dizer "nada foi gravado".

Segundo defeito do mesmo tipo, no resto do site: o teste que deveria impedir esse tipo de texto cru ainda tem furos (achados do `@qa` na `REL-FIX-023`), então esta story também cria uma verificação que cobre **todos** os componentes, não só uma tela.

### No código (conferido por leitura em `5d72932`)

**1. O defeito: os dois `catch`** (`web/src/components/lab/AiResultReview.tsx`):

```
:63   try {
:64     const response = await fetch(`/api/laudos/${laudoId}/review`, { ... })       // sem tratamento próprio
:70     const body = await response.json().catch(() => null) as ConfirmBody
:71     if (!response.ok || !body?.ok) {
:72       throw new Error(body?.error ?? 'Não foi possível confirmar a revisão. Tente novamente.')
:73     }
:74     onConfirmed(body.data ?? null)
:75   } catch (reason) {
:76     setPhase('review')
:77     setError(reason instanceof Error ? reason.message : 'Não foi possível confirmar a revisão. Tente novamente.')
:78   } finally { inFlightRef.current = false }
...
:93   try {
:94     const response = await fetch(`/api/laudos/${laudoId}/review/reject`, { ... })
:99     const body = await response.json().catch(() => null) as { ok?: boolean; error?: string } | null
:100    if (!response.ok || !body?.ok) {
:101      throw new Error(body?.error ?? 'Não foi possível descartar a leitura. Tente novamente.')
:103    onRejected()
:104  } catch (reason) {
:105    setPhase('review')
:106    setError(reason instanceof Error ? reason.message : 'Não foi possível descartar a leitura. Tente novamente.')
```

O alerta é `{error && (<div role="alert">…<p>{error}</p>…)}` (`:175-180`). Depois da falha, a fase volta a `review` (`:76`, `:105`), `confirmed` **não** é zerado no `catch` (só `updateItem` o zera, `:54`), então o botão de confirmar (`disabled={disabled || busy || !confirmed || check.selectedCount === 0}`, `:185`) e o de rejeitar (`disabled={disabled || busy}`, `:197`) voltam a ficar habilitados e os valores seguem na tela; `inFlightRef` volta a `false` no `finally` (`:78-80`, `:107-109`).

**O que a pessoa vê hoje em cada caminho.** Tabela montada **copiando a expressão de `:70-77`** para um script avulso (`/tmp/claude-0/s/414586641564/scratchpad/sm-b65/hoje.mjs`, fora da árvore; o componente em si não foi renderizado nem executado) e rodando com as entradas abaixo. Sentinelas sintéticas, sem dado real.

| Caminho | Entrada | Mostra hoje no alerta |
|---|---|---|
| Queda de conexão (o `fetch` rejeita; para o navegador é `TypeError`, **não conferido em navegador**) | `new TypeError('SENTINELA_NAVEGADOR')` | `SENTINELA_NAVEGADOR` (o texto cru) |
| Exceção em `onConfirmed`/`onRejected` (`:74`, `:103`, dentro do `try`, **depois** de o servidor ter gravado) | `new Error('SENTINELA_CALLBACK')` | `SENTINELA_CALLBACK` |
| Algo lançado que não é `Error` | `'SENTINELA'` | reserva: `Não foi possível confirmar a revisão. Tente novamente.` |
| Servidor com `error` com texto | `{ ok:false, error:'Laudo não encontrado.' }` | `Laudo não encontrado.` (**intencional**, segue) |
| `error` vazio | `{ ok:false, error:'' }` | **nada**: `setError('')`, o alerta some (`'' && …` é falso) |
| `error` só de espaços | `{ ok:false, error:'   ' }` | caixa vermelha em branco |
| `error` não string (cast; a rota não emite) | `123`, `false`, `{}`, `['x','y']` | `123`, `false`, `[object Object]`, `x,y` |
| `error` ausente | `{ ok:false }` | reserva (acima) |
| Resposta que não é JSON (HTML de 502 ou de redirecionamento) | `.json()` rejeita, `:70` vira `null` | reserva (acima); **não vaza texto**, mas é o mesmo texto para "gravou" e "não gravou" |

O descartar tem a mesma tabela, com a reserva `Não foi possível descartar a leitura. Tente novamente.` (`:101`, `:106`). Quem consome: `LaudoUploader.tsx:774-790` (`onConfirmed` recebe `reviewed`; `onRejected` põe a tela em erro) e `AiReviewStandalone.tsx:21-29` (`router.push` e `router.refresh`). O único teste que toca o componente é a leitura por texto `rotas-e-autorizacao.test.ts:677-690` (procura `review/reject`, `já consumiu 1 análise`, `consome outra análise`, `window.confirm(`); **nenhum teste fixa os textos de `:72`, `:77`, `:101`, `:106`**.

**2. `ManualExamForm.tsx`: o mesmo padrão, hoje inalcançável por rede.** `:205-207`: `catch (error) { setErrorMessage(error instanceof Error ? error.message : 'Não foi possível salvar o lançamento manual.') }`. O `try` (`:181-204`) chama `submitter.submit(... requestJsonMutation(...))`. `requestJsonMutation` (`web/src/lib/client-mutation.ts:27-93`) devolve objeto em toda falha de rede, de tempo e de JSON: o `catch` de `:85-89` devolve `{ ok:false, code:'TIMEOUT'|'NETWORK' }` e o `finally` (`:90-92`) só limpa o temporizador; só `new AbortController()` e `setTimeout` (`:32-33`) ficam fora do `try`, e nenhum lança na prática. `createIdempotentSubmitter` (`web/src/lib/lab/lab-submission.ts:87-117`) só repassa. Sobram exceções depois do sucesso (`resetForm`, `router.refresh`, `:199-204`): sem texto de terceiro conhecido, **não provei** que lancem. O tratamento de rede **já existe** (`isMutationOutcomeAmbiguous` e `manualExamAmbiguousMessage`, `:193-195`, `web/src/lib/lab/manual-entry-input.ts:169-180`, cujo texto de reserva é `Não foi possível confirmar o salvamento. Envie de novo: o mesmo lançamento não será duplicado.`).

### Levantamento (o que o guardrail reprovaria hoje)

Varredura por AST (`typescript`, script avulso `/tmp/claude-0/s/414586641564/scratchpad/sm-b65/scan.mjs`, fora da árvore) sobre os **62** arquivos `.ts`/`.tsx` de `web/src/components/**`: para cada `catch (x)` e cada callback de `.catch(`/`.then(` com parâmetro, todas as referências a `x`. Conferido também por `grep` (`instanceof Error`, `.message`, `console.`, `String(`): mesmo conjunto.

**Leituras de `.message` do motivo do erro (5):**

| # | Arquivo:linha | Forma | Chega à tela? | O que o guardrail faria |
|---|---|---|---|---|
| 1 | `web/src/components/lab/AiResultReview.tsx:77` | `reason instanceof Error ? reason.message : '…'` | sim; texto cru do navegador ou do servidor | reprova; vira `aiReviewFailureMessage` |
| 2 | `web/src/components/lab/AiResultReview.tsx:106` | idem | sim | reprova |
| 3 | `web/src/components/lab/ManualExamForm.tsx:206` | idem | sim, mas inalcançável por rede (item 2) | reprova; alinhar |
| 4 | `web/src/components/ferramentas/ControlePesoTool.tsx:258-260` | `error instanceof Error ? error.message : '…'` | sim; **hoje só texto em português** de `web/src/lib/peso-controller.ts` (`:116`, `:119`, `:123` com `ultimoErroStorage` de `:86-87`/`:98-99`, `:125-127`); o erro cru do `localStorage` é engolido em `:85-88` e `:97-101` | reprova; **não está no plano** (D5) |
| 5 | `web/src/components/lab/LaudoUploader.tsx:417` | `err instanceof LaudoUserError ? err.message : GENERIC_UPLOAD_ERROR` | sim; classe **controlada** declarada no próprio arquivo (`:46-51`); os quatro `new LaudoUserError(` são texto fixo, `photoErrorMessage(...)` ou `error` do servidor (`:361`, `:384`, `:387-389`, `:406`) | **não reprova** (classe própria; ver "regra da classe controlada", AC9) |

**`console.*` com o motivo do erro (4 chamadas que citam a variável do `catch`; 1 passa o motivo):**

| # | Arquivo:linha | O que loga | Observação |
|---|---|---|---|
| 1 | `web/src/components/auth/LoginForm.tsx:92` | `console.error('Google OAuth error:', err)`: **o objeto do erro inteiro** | só fora de produção (`:91`); **não está no plano** (D6); reprova |
| 2 | `LoginForm.tsx:180-182` | só `loginError.name` | não reprova |
| 3 | `web/src/components/lab/LaudoUploader.tsx:413-415` | só `err.name` | não reprova |
| 4 | `LaudoUploader.tsx:514-516` | só `err.name` | não reprova |

**Outros usos do motivo, sem texto cru na tela (conferidos, seguem):** `LocalExtractionReview.tsx:91` (`reason instanceof DOMException`, `reason.name`), `:93`, `:97`, `:173` (as funções puras da `REL-FIX-019` e da `REL-FIX-023`); `LaudoUploader.tsx:245` e `:361` (`photoErrorMessage`); `FreeLabApp.tsx:103` (`storageErrorCopy`, função local); em `FreePatientList.tsx:97-103`, `FreeEvolutionTable.tsx:79-85`, `FreeExamForm.tsx:173-178`, `FreePatientForm.tsx:113-118`: `isBlockingFreeLabStorageError(error)`, `onStorageError(error)` (propriedade de callback), `getFreeLabMutationErrorCopy(error)`, `error instanceof FreeLabStorageError` e `error.code`. `FreeDashboard.tsx:10` (`.then((mod) => …)`) é `import()` dinâmico, não é erro. **Nenhum `.catch(` de componente usa o parâmetro** (todos `() => null` ou `() => undefined`). `LocalExtractionReview.tsx` **não** tem `console.*`; o "aceita `console.error(reason)`" da linha B-65 é o furo do **guardrail** da `REL-FIX-023` (Q18, TEST-RF23-02), não um `console` existente.

**Resumo para o dimensionamento:** o padrão pedido pelo plano (`instanceof Error ? … .message`) tem **4 ocorrências em 3 arquivos** (o plano cita 3 ocorrências em 2 arquivos); o `console.*` com o motivo tem **1** (`LoginForm.tsx:92`), que o plano não cita. Com a regra proposta na D4, o guardrail reprovaria hoje **5 pontos em 4 arquivos** (`AiResultReview.tsx` x2, `ManualExamForm.tsx`, `ControlePesoTool.tsx`, `LoginForm.tsx`) e deixaria passar `LaudoUploader.tsx:417` (classe controlada). Fora de `web/src/components/**` (`web/src/app/error.tsx:22`, `global-error.tsx:15`, `auth/recuperar-senha/RecoverForm.tsx:54-66`): apareceram em `grep` e **não foram lidos**; fora de escopo.

### Idempotência: o que acontece se a pessoa repetir depois de uma queda

**Confirmar** (`web/src/app/api/laudos/[id]/review/route.ts`):

- `:106-111` deixa passar `aguardando_revisao` **e** `concluido` (comentário de `:104-105`: "se já foi revisado, ela responde `already_confirmed`"); qualquer outro status dá 409 `Este laudo não está aguardando revisão`.
- `:113` `applyAiReview(laudo.resultado_ia, payload)` monta o resultado revisado a partir do que está **gravado**; o teste `web/tests/unit/iter002-laudo-ia-flow.test.ts:181-184` prova que repetir a mesma revisão sobre o já confirmado gera o mesmo objeto.
- RPC `private.confirm_laudo_ia_review` (`supabase/migrations/20261201120500_iter002_review_fixes.sql:872-970`): laudo `concluido` de origem IA com `reviewed_at` (`:933-943`); se `resultado_ia = v_final`, devolve `already_confirmed` e **não** faz `UPDATE` (`:948-951`); se difere, `review_conflict` (`:953`), que a rota mapeia para 409 `Este laudo já foi revisado com outros valores. Recarregue a página.` (`web/src/lib/lab/ai-review.ts:354-355`). Só o primeiro envio grava (`:955-968`).
- Resposta da repetição: `{ ok:true, disposition:'already_confirmed', data:null }` (`route.ts:140-147`; teste de handler `web/tests/unit/api-handlers-laudos.test.ts:435-438`). O componente chama `onConfirmed(null)` (`AiResultReview.tsx:74`); `LaudoUploader.tsx:774-780` trata `null` (não põe `result`, mas `setStatus('done')` e `router.refresh()`).
- Cada repetição consome o limite de taxa (`route.ts:59`); excedido, o servidor devolve o texto próprio (`:62`), que passa como texto do servidor.

**Descartar** (`web/src/app/api/laudos/[id]/review/reject/route.ts`, comentário `:27` "Idempotente."): RPC `private.reject_laudo_ia_review` (`...review_fixes.sql:986-1062`): `erro` com `review_rejected` devolve `already_rejected` (`:1039-1041`); qualquer outro status que não seja `aguardando_revisao` dá `invalid_laudo_state` (`:1044-1046`) → 409 `Este laudo não está aguardando revisão.` (`ai-review.ts:371-372`); só o primeiro grava (`:1048-1060`). Resposta da repetição: `{ ok:true, disposition:'already_rejected' }` (`reject/route.ts:99`).

**Cruzamentos que a tela pode produzir** (todos devolvem texto do servidor, sem tela errada): confirmar depois de o descarte ter chegado → 409 `Este laudo não está aguardando revisão.`; descartar depois de a confirmação ter chegado → o mesmo 409 (a confirmação **não** é desfeita); confirmar de novo **com valores editados** depois de a primeira ter chegado → `review_conflict`.

**O que isso permite afirmar no texto fixo:** (i) "não foi possível **confirmar se** foi registrado" é verdade nos dois casos (gravou ou não gravou); (ii) "confirme de novo" é seguro, **para os mesmos valores**; (iii) **não** se pode dizer "nada foi gravado" nem "tente novamente" sem o aviso de que pode já estar registrado; (iv) a promessa depende do servidor: está provada por `iter002-laudo-ia-flow.test.ts:181-184`, `api-handlers-laudos.test.ts:435-438` (só a confirmação) e pgTAP `supabase/tests/laudo_ia_flow_behavior_test.sql:371` (`already_confirmed`) e `:1053` (`already_rejected`). **Não rodei o pgTAP.** O descarte repetido **não** tem teste de handler, só pgTAP (`:1053`).

## Valor

Quem perde a internet na hora de confirmar ou descartar vê um texto em português que diz o que é verdade (não deu para saber se foi registrado), o que fazer (conferir a conexão e repetir) e que repetir não duplica nem desfaz nada. O alerta deixa de sumir ou de aparecer vazio. E nenhum componente do site pode voltar a mostrar o texto cru de um erro, nem logar o motivo do erro, sem derrubar um teste.

## Comportamento esperado (propostas do `@sm`; decisões na seção própria)

### Forma (D1, D2)

Arquivo novo **fora de `*.client.ts`** e sem `'use client'`, `web/src/lib/lab/ai-review-failure.ts` (sob o piso de `src/lib/**`: `web/tests/coverage-floor.json` só exclui `src/lib/**/*.client.ts`, `supabase/{client,server,service}.ts` e `types.ts`), com:

- `AiReviewAction = 'confirm' | 'reject'`;
- `AI_REVIEW_FALLBACK_MESSAGE: Record<AiReviewAction, string>` (as reservas de hoje, letra a letra);
- `AI_REVIEW_UNCONFIRMED_MESSAGE: Record<AiReviewAction, string>` (texto fixo novo);
- `class AiReviewResponseError extends Error` (resposta do servidor chegou e não confirmou; padrão de `LocalSaveResponseError`, `web/src/lib/lab/local-extraction/local-review.ts:117-122`);
- `aiReviewResponseMessage(action, body: unknown): string`;
- `aiReviewFailureMessage(action, reason: unknown): string`: `instanceof AiReviewResponseError` e mensagem com conteúdo → a mensagem; qualquer outro motivo → texto fixo da ação. Nunca repassa `reason.message` de outra coisa.

O componente fica: `throw new AiReviewResponseError(aiReviewResponseMessage('confirm', body))` (e `'reject'`) e `setError(aiReviewFailureMessage('confirm', reason))` (e `'reject'`). `onConfirmed`/`onRejected` **ficam dentro do `try`** (D9).

### Textos (escritos letra a letra)

Confirmar, queda de conexão ou qualquer motivo que não seja resposta do servidor:

`Não foi possível confirmar se a revisão foi registrada. Os valores continuam na tela. Verifique a conexão e confirme de novo: repetir a mesma revisão não a registra duas vezes.`

Descartar:

`Não foi possível confirmar se a leitura foi descartada. Verifique a conexão e rejeite de novo: repetir o descarte não altera o que já foi feito.`

Reservas (resposta do servidor sem `error` utilizável; **iguais às de hoje**, `AiResultReview.tsx:72`, `:101`):

- confirmar: `Não foi possível confirmar a revisão. Tente novamente.`
- descartar: `Não foi possível descartar a leitura. Tente novamente.`

Conferido antes de prometer: (i) "Os valores continuam na tela": o `catch` não zera `items`, `metadata` nem `confirmed` (`:75-77`; `updateItem` `:52-55` é o único que zera `confirmed`); (ii) "confirme de novo": o botão volta habilitado (`:185`) e `inFlightRef` volta a `false` (`:78-80`); no descarte, repetir pede de novo a janela `window.confirm` (`:85-89`), o que o texto não contradiz; (iii) "repetir ... não a registra duas vezes" e "não altera o que já foi feito": idempotência provada no item acima, **para os mesmos valores**; com valores editados o servidor responde o texto próprio de `review_conflict`, que segue como texto do servidor; (iv) nenhum texto afirma "nada foi gravado", "não foi gravada" nem "falhou"; sem `—` nem `–`, sem `fetch`, `error`, `failed`, `network`, `Failed`, `Load failed`. **Não conferi em navegador** que o aviso apareça junto dos botões habilitados.

### Texto do servidor e `error` vazio (D3)

`aiReviewResponseMessage(action, body)` devolve `body.error` **somente** se `body` é objeto e `error` é `string` com algum caractere que não seja espaço para `trim()` (`trim() !== ''`), **como veio** (sem aparar); qualquer outro caso (corpo `null`, sem `error`, `null`, `''`, só espaços ou quebras, não string) devolve a reserva da ação. Mesma regra da D4 da `REL-FIX-023` (`local-review.ts:125-128`). Proposta para INFO-RF23-01: **a mesma regra, sem tratar caracteres invisíveis** (U+200B, U+200C, U+200D, U+2060, U+00AD, U+3164, U+2800 voltam como vieram), prendendo isso por teste para que mudar seja decisão consciente (D3).

### Lançamento manual (D7)

`ManualExamForm.tsx:206`: troca `error instanceof Error ? error.message : '…'` por **texto fixo**, sem ler o motivo. Proposta de texto (verdadeira nos dois casos, gravou ou não, porque o único caminho possível é exceção depois do sucesso):

`Não foi possível confirmar o lançamento. Confira a planilha evolutiva antes de lançar de novo.`

Alternativa (a de menor mudança): `Não foi possível salvar o lançamento manual.` (o texto de reserva de hoje, `:206`), que pode **mentir** se a exceção vier depois do sucesso (`resetForm` já limpou o formulário, `:199`). O termo "planilha evolutiva" já aparece no texto de sucesso (`:201`). A constante mora em `web/src/lib/lab/manual-entry-input.ts` (módulo puro, onde já está `manualExamAmbiguousMessage`) ou no módulo novo (D1).

### Guardrail por AST (D4)

Arquivo de guardrail **novo**, `web/tests/unit/guardrails/erros-nos-componentes.test.ts` (cabeçalho obrigatório de `guardrails-sem-import.test.ts:58-64`; só importa `node:*` e `typescript`, `:14`), para **não tocar** `leitura-local-erros.test.ts` (B-67). O verificador vive no arquivo e recebe o texto da fonte, para ser exercitado contra o fonte real e contra fontes alteradas. Varre **todo** `web/src/components/**/*.{ts,tsx}` (hoje 62) e **falha** se a varredura achar menos de 40 arquivos (não passa vazio). Detalhe em AC8 a AC11.

## Critérios de Aceitação

Todos os literais são escritos **à mão** nos testes, nunca importados do código de produção. Dados sintéticos; sentinelas como `SENTINELA_INTERNA_rede`.

1. **AC1 (queda de conexão e exceção mostram o texto fixo, nunca `reason.message`):** `aiReviewFailureMessage('confirm', reason)` devolve **exatamente** o texto de confirmar da seção "Textos" e `aiReviewFailureMessage('reject', reason)` o de descartar, para cada um destes motivos: `new TypeError('SENTINELA_INTERNA_rede')`; `new TypeError('Failed to fetch')`; `new TypeError('Load failed')`; `new TypeError('NetworkError when attempting to fetch resource.')`; `new Error('SENTINELA_INTERNA_callback')` (exceção de `onConfirmed`); `new DOMException('SENTINELA_INTERNA_rede', 'NetworkError')`; `new DOMException('x', 'AbortError')`; `Object.assign(new Error('SENTINELA_INTERNA_rede'), { name: 'AiReviewResponseError' })` (só `instanceof` conta); o objeto `{ name: 'AiReviewResponseError', message: 'SENTINELA_INTERNA_rede' }`; a string `'SENTINELA_INTERNA_rede'`; `undefined`; `null`; `42`. Em todos, a mensagem não contém `SENTINELA`, `Failed`, `Load`, `NetworkError`, `fetch` (`doesNotMatch`, `i`).
2. **AC2 (o texto não afirma o que o código não prova):** os dois textos fixos `doesNotMatch` `/nada foi|não foi (registrad|descartad|gravad|salv)|falhou|erro/i` e **casam** `/confirmar se/` e `/de novo/`; o de confirmar contém `Os valores continuam na tela.`; o de descartar **não** contém `valores`. Sem `—`, `–`, `fetch`, `network`, `failed`.
3. **AC3 (o texto do servidor segue letra a letra):** `aiReviewResponseMessage(ação, { ok:false, error })` devolve `error` **inalterado** para `Laudo não encontrado.`, `Este laudo já foi revisado com outros valores. Recarregue a página.`, `'409'`, `'!!!'`, `'  texto com espaços nas pontas  '` (sem aparar), `'x'`, e o texto de `Muitas confirmações em sequência. Aguarde e tente novamente.`; e `aiReviewFailureMessage(ação, new AiReviewResponseError(aiReviewResponseMessage(ação, corpo)))` devolve o mesmo texto. Vale para `'confirm'` e `'reject'`.
4. **AC4 (`error` vazio, só espaços ou não string usa a reserva da ação):** para `''`, `'   '`, `'\n\t'`, `' '`, `' '`, `'﻿'`, corpo `null`, corpo sem `error`, `error: null`, e (por cast, só no teste) `123`, `0`, `false`, `true`, `{}`, `['x','y']`: a resposta é a reserva da ação **letra a letra** (`Não foi possível confirmar a revisão. Tente novamente.` / `Não foi possível descartar a leitura. Tente novamente.`), nunca `'123'`, `'false'`, `'[object Object]'`, `'x,y'`, e **nunca string vazia**. Corpo que não é objeto (`'texto'`, `42`, `[]`) também devolve a reserva. Uma `AiReviewResponseError` construída direto com mensagem vazia ou só espaços (`new AiReviewResponseError('')`, `'   '`) faz `aiReviewFailureMessage` devolver a reserva da ação (a função não confia na classe). **Invisíveis (D3, proposta A):** `'​'`, `'‌'`, `'‍'`, `'⁠'`, `'­'`, `'ㅤ'`, `'⠀'` voltam **como vieram** (teste com comentário `INFO-RF23-01: decisão da D3`; se o `@po` escolher a alternativa, este caso inverte).
5. **AC5 (a classe se reconhece só por `instanceof`):** com código ou nome igual, mas sem ser instância, o resultado é o texto fixo (AC1 já cobre `name`); `AiReviewResponseError` carrega `name === 'AiReviewResponseError'`; subclasse de `AiReviewResponseError` também vale; `Error` comum nunca devolve a própria mensagem.
6. **AC6 (o componente usa a função, prova por fonte):** guardrail por AST sobre `AiResultReview.tsx`, falhando (não passando vazio) se `confirmReview`, `rejectReading`, o `catch`, o `finally` ou os imports não forem achados: (a) **exatamente duas** chamadas a `fetch(` no arquivo, uma dentro de cada função, e **nenhuma** outra função do arquivo chama `fetch`; (b) **exatamente duas** `new AiReviewResponseError(` (uma por função), com argumento exato `aiReviewResponseMessage('confirm', body)` e `aiReviewResponseMessage('reject', body)` (comparado sem espaços nem quebras); **nenhuma** `new Error(`; (c) cada `catch` tem **um só** `setError(` (contado por nó), com argumento exato `aiReviewFailureMessage('confirm', reason)` / `aiReviewFailureMessage('reject', reason)`, e **toda** referência ao identificador `reason` dentro do `catch` é esse argumento (a regra geral do AC9 vale além disso); (d) **nenhum** acesso `message` (nem `['message']`, nem desestruturação) no arquivo todo; (e) `aiReviewFailureMessage`, `aiReviewResponseMessage` e `AiReviewResponseError` são importados de `@/lib/lab/ai-review-failure` com nome importado igual ao local, **não** há declaração local com esses nomes e **nenhum** deles é importado de outro módulo (TEST-RF23-01); (f) o `catch` chama `setPhase('review')` e **não** chama `setConfirmed`, `setItems`, `setMetadata` nem `setAttempted`; o `finally` faz `inFlightRef.current = false` (as promessas "os valores continuam na tela" e "confirme de novo"); (g) o alerta continua `{error && (` sem referência a `phase`, e o atributo `disabled` do botão de confirmar e do de rejeitar **não** referencia `error` (TEST-RF23-03); (h) nenhum `Promise.allSettled`, nenhum `.then(` e nenhum `.catch(` com parâmetro; as únicas `.catch(` são as de hoje, `response.json().catch(() => null)`, sem parâmetro e com corpo `null` (`:70`, `:99`); (i) os textos literais antigos `Não foi possível confirmar a revisão. Tente novamente.` e `Não foi possível descartar a leitura. Tente novamente.` **não** estão mais no componente (vivem no módulo testado); (j) o guardrail `A1` de `rotas-e-autorizacao.test.ts:677-690` segue **sem edição** e verde.
7. **AC7 (o módulo novo é puro):** guardrail por AST sobre `ai-review-failure.ts`: sem `'use client'`, sem `import` nem `import()` de nenhum módulo, sem `console`, `fetch`, `XMLHttpRequest`, `sendBeacon`, `WebSocket`; arquivo não termina em `.client.ts`.
8. **AC8 (guardrail geral: nenhum componente lê o texto do motivo do erro):** o verificador, rodado sobre todos os arquivos de `web/src/components/**` (hoje 62), considera **variável de erro** o parâmetro de cada `catch`, inclusive desestruturado, e o primeiro parâmetro de callback de `.catch(` e `.then(`. Reprova, para cada variável de erro `x` (também por `x?.`, `x!`, `(x as T)`, `<T>x`, parênteses): (a) leitura de `message`, `stack` ou `cause` por ponto, por `['message']` ou por desestruturação (`const { message } = x`, `catch ({ message })`); (b) acesso por chave **não literal** (`x[chave]`, `x['mes' + 'sage']`); (c) conversão em texto: `String(x)`, `` `${x}` ``, `'' + x`, `x + ''`, `x.toString()`, `x.toLocaleString()`, `JSON.stringify(x)`, `Object.prototype.toString.call(x)`, template com tag; (d) **alias**: `const y = x`, `let y = x as Error`, atribuição a outro nome (a regra vale também para `y`); (e) `Promise.allSettled` e qualquer leitura de `.reason`/`.message` de resultado de promessa. **Isenção única:** leitura de `.message` quando é a consequência de `x instanceof C ? x.message : …` (ou do ramo `if (x instanceof C)`), com `C` identificador que **não** é construtor global de erro (`Error`, `TypeError`, `RangeError`, `SyntaxError`, `EvalError`, `ReferenceError`, `URIError`, `AggregateError`, `DOMException`) e que é **declarado como `class C extends Error` no mesmo arquivo ou importado de `@/lib/**`**; hoje isso isenta só `LaudoUploader.tsx:417` (`LaudoUserError`). A isenção **não** vale para `new C(x.message)` nem para `C` declarado fora dessas duas origens.
9. **AC9 (guardrail geral: nenhum `console.*` com o motivo do erro):** reprova toda chamada `console.*` (por ponto ou por `['…']` literal) em `web/src/components/**` cujos argumentos referenciem uma variável de erro, **exceto** a leitura de `x.name` como valor de propriedade de objeto literal (`{ type: x instanceof Error ? x.name : 'UnknownError' }`, a forma de `LoginForm.tsx:180-182` e `LaudoUploader.tsx:413-415`, `:514-516`). Reprova também `console.error(x)`, `console.error('texto', x)`, `console.error({ erro: x })`, `console.error(x.name)` fora de objeto literal, e `console.*` cujo argumento é alias de `x` (AC8 d). **Fecha o furo Q18/TEST-RF23-02** para `LocalExtractionReview.tsx` sem editar o guardrail da `REL-FIX-023`.
10. **AC10 (zero ocorrências, falha antes e passa depois):** o verificador sobre `web/src/components/**` devolve **lista vazia** depois da mudança. Antes dela, o mesmo teste, rodado contra a base `5d72932`, **falha** com exatamente os cinco pontos do levantamento (`AiResultReview.tsx:77` e `:106`, `ManualExamForm.tsx:206`, `ControlePesoTool.tsx:258-260`, `LoginForm.tsx:92`), e `LaudoUploader.tsx:417` **não** aparece. O `@dev` registra a saída dos dois estados no Dev Agent Record.
11. **AC11 (o verificador cai nas burlas):** cada reescrita abaixo, aplicada **em memória** sobre o fonte real de um componente (função `mutate`, como `leitura-local-erros.test.ts:436`, nunca em arquivo), faz o verificador devolver ao menos um problema; **mínimo de 28 reescritas**, cada uma com nome: `.message` com quebra de linha; `['message']`; `x?.message`; `(x as Error).message`; `(<Error>x).message`; `x!.message`; `const { message } = x`; `catch ({ message })`; `x.stack`; `x.cause`; `x[k]`; `x['mes' + 'sage']`; `String(x)`; `` `${x}` ``; `'' + x`; `x.toString()`; `JSON.stringify(x)`; `const y = x; y.message`; `let y: unknown; y = x; String(y)`; `Promise.allSettled` com `.reason`; `.catch((cause) => setError(String(cause)))` no `fetch` (B6 da `REL-FIX-019`); `.catch((cause: unknown) => { throw new …(String(cause)) })` (B7); `.then(undefined, (r) => setError(String(r)))`; `console.error(x)`; `console.error('t', x)`; `console.error({ erro: x })`; `console.error(x.name)`; `const show = setError; show(String(x))` (Q17); `new LaudoUserError(x.message)`. E **não** devem cair (o verificador **não** pode ficar apertado demais): `x instanceof LaudoUserError ? x.message : '…'` com a classe declarada no arquivo; `{ type: x instanceof Error ? x.name : 'UnknownError' }` em `console.error`; `x.name === 'AbortError'`; `x instanceof DOMException`; `photoErrorMessage(x)`; `setError(aiReviewFailureMessage('confirm', x))`. E **caem** `x instanceof TypeError ? x.message : '…'`, `x instanceof DOMException ? x.message : '…'` e `x instanceof Shadow ? x.message : '…'` com `Shadow` importado de fora de `@/lib/**` ou não declarado.
12. **AC12 (lançamento manual alinhado):** `ManualExamForm.tsx` mostra no `catch` **o texto fixo** da D7 (letra a letra, escrito à mão no teste) e **nenhum** acesso a `error.message`; um teste de unidade cobre a constante se ela morar em `src/lib/**`; o guardrail do AC8 passa sobre o arquivo. O comportamento das demais saídas do formulário (`manualExamAmbiguousMessage`, `result.error ?? '…'`) fica **intacto**.
13. **AC13 (`ControlePesoTool` e `LoginForm`, D5 e D6):** conforme decidido: (D5, proposta) `web/src/lib/peso-controller.ts` passa a lançar `class RegistroPesoError extends Error` nos cinco pontos que chegam à tela (`:116`, `:119`, `:123`, `:125-127` e o de `escreverStorage`) **com os mesmos textos letra a letra**, e `ControlePesoTool.tsx:258-260` usa `error instanceof RegistroPesoError ? error.message : '<o texto de hoje>'`; os testes existentes de `peso-controller` seguem verdes **sem edição**; (D6, proposta) `LoginForm.tsx:92` passa a logar só o tipo, como `:180-182`: `{ type: err instanceof Error ? err.name : 'UnknownError' }`, mantendo a guarda `process.env.NODE_ENV !== 'production'`.
14. **AC14 (invariantes e escopo):** sem PII em log, evento ou relatório (o texto fixo não carrega dado do erro, nem id de laudo, nem nome de arquivo; nenhum `console.*` novo; `LoginForm.tsx:92` **deixa** de logar o objeto do erro); nenhuma mudança de autorização, tenancy, RLS, cliente de serviço, rota de API, `supabase/`, `package.json`, `web/tests/coverage-floor.json`, calculadora ou fluxo da `LocalExtractionReview`; `git diff --name-only` mostra só a File List; a janela `window.confirm` e os textos de custo de `AiResultReview.tsx:85-89` e `:203-205` seguem **idênticos**.
15. **AC15 (falha antes, passa depois):** o `@dev` registra a saída dos testes de AC1 a AC13 **falhando** contra o código sem a mudança e **passando** depois; o teste de AC1 deve falhar antes especificamente porque a tela mostraria `reason.message` (`:77`, `:106`); AC4 falha antes porque `''` some e `'   '` aparece em branco.
16. **AC16 (gate):** da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes, com o piso de `web/tests/coverage-floor.json` respeitado (`Piso de cobertura: OK.`): a lógica nova mora em `src/lib/**` fora de `*.client.ts` e é coberta por AC1 a AC5 (e por AC12/AC13 no que for `src/lib/**`); `ai-review-failure.ts` com 100% de linhas, branches e funções. `guardrails-sem-import.test.ts` segue verde sem edição.
17. **AC17 (mutações):** ver a tabela (M1 a M38); cada uma derruba ao menos um teste; sobrevivente vira teste novo ou é declarada equivalente com o motivo.

## Mutações que `@dev` e `@qa` devem matar (AC17)

| # | Mutação | Teste que deve cair |
|---|---|---|
| M1 | No componente, voltar a `setError(reason instanceof Error ? reason.message : '…')` em um dos dois `catch` | AC6 (c, d), AC8, AC10 |
| M2 | Em `aiReviewFailureMessage`, devolver `reason.message` quando `reason instanceof Error` | AC1 |
| M3 | Devolver `String(reason)` ou `` `${reason}` `` para motivo que não é `Error` | AC1 |
| M4 | Alterar o texto fixo de confirmar ou de descartar (tirar acento, trocar "de novo", tirar "confirmar se", trocar "foi registrada") | AC1, AC2 |
| M5 | Texto fixo que afirma "Nada foi gravado" ou "não foi registrada" | AC2 |
| M6 | Usar o texto de confirmar para `'reject'` (ou o contrário), ou a reserva de uma ação na outra | AC1, AC3, AC4 |
| M7 | Trocar `instanceof AiReviewResponseError` por checagem de `name` ou de presença de `message` | AC1, AC5 |
| M8 | `aiReviewFailureMessage` devolve a mensagem de uma `AiReviewResponseError` vazia | AC4 |
| M9 | `aiReviewResponseMessage` volta a `body?.error ?? reserva` (`''` passa) | AC4 |
| M10 | Tratar `''` como ausente mas não `'   '` (sem `trim`) | AC4 |
| M11 | Devolver o `error` já aparado em vez do original | AC3 |
| M12 | Aceitar `error` não string (`123` vira `'123'`, `{}` vira `[object Object]`) | AC4 |
| M13 | Exigir letra (`/\p{L}/u`) em vez de `trim() !== ''` (`'409'` vira reserva; TEST-RF23-05) | AC3 |
| M14 | Tratar invisíveis como vazio (se a D3 ficar na proposta A) ou deixar de tratar (se a D3 escolher a alternativa) | AC4 |
| M15 | Alterar uma das duas reservas | AC4 |
| M16 | Segunda `setError(` com quebra de linha no `catch` (B8 da `REL-FIX-019`) | AC6 (c) |
| M17 | `fetch(...).catch((cause) => { throw new AiReviewResponseError(cause.message) })` (B6) | AC6, AC8, AC11 |
| M18 | `.catch((cause: unknown) => { throw new … (String(cause)) })` (B7) | AC6, AC8, AC11 |
| M19 | Alias `const m = reason` seguido de `String(m)`; ou `(reason as Error).message` | AC6, AC8 |
| M20 | `reason['mes' + 'sage']` ou `catch ({ message })` | AC8 (a, b) |
| M21 | Sombra local `const aiReviewFailureMessage = (r: unknown) => String(r)` dentro da função ou no arquivo (TEST-RF23-01) | AC6 (e) |
| M22 | Alias no import (`aiReviewFailureMessage as _x`) mais função homônima de outro módulo | AC6 (e) |
| M23 | `Promise.allSettled` com `settled['rea' + 'son']` em `body.error` (Q25) | AC6 (h), AC8 (e, b) |
| M24 | Terceira `fetch(` ou auxiliar fora das duas funções que envolve o `fetch` | AC6 (a) |
| M25 | `setConfirmed(false)`, `setItems(...)` ou `setMetadata(...)` no `catch` | AC6 (f) |
| M26 | Tirar `setPhase('review')` do `catch`, ou `inFlightRef.current = false` do `finally` | AC6 (f) |
| M27 | Alerta com `{error && phase !== 'saving' && (` ou botão de confirmar com `disabled={… || error}` (Q20, Q21) | AC6 (g) |
| M28 | `console.error(reason)` no ramo da foto de `LocalExtractionReview.tsx` (Q18) | AC9 |
| M29 | `const show = setError; show(String(reason))` no ramo da foto (Q17) | AC8 (c, d), AC11 |
| M30 | `.catch((cause) => setError(String(cause)))` na chamada do extrator em `extract()` (Q19b) | AC8 |
| M31 | Voltar `ManualExamForm.tsx` para `error instanceof Error ? error.message : '…'` | AC8, AC12 |
| M32 | Voltar `ControlePesoTool.tsx` para `instanceof Error` ou `LoginForm.tsx:92` para `console.error(…, err)` | AC8, AC9, AC13 |
| M33 | Verificador: a varredura acha 0 arquivos (caminho errado) ou 39 | AC8 (mínimo de 40) |
| M34 | Verificador: a isenção aceita `instanceof TypeError`, `instanceof DOMException` ou classe importada de fora de `@/lib/**` | AC11 |
| M35 | Verificador: o `.name` passa fora de objeto literal, ou `console.error(x)` passa | AC9, AC11 |
| M36 | `ai-review-failure.ts` com `console.log`, `fetch`, `'use client'`, ou renomeado para `*.client.ts` | AC7, AC16 |
| M37 | Mover `onConfirmed(...)` ou `onRejected()` para fora do `try` (se a D9 mantiver dentro) | AC6 (b, c) |
| M38 | `LaudoUserError` deixa de ser classe do arquivo (isenção some) e o guardrail passa a reprovar `:417`, ou a isenção passa a cobrir `new LaudoUserError(x.message)` | AC8, AC11 |

## Tarefas

- [ ] 1. Reproduzir o vermelho: escrever à mão os testes de AC1 a AC5 (função pura), AC6 e AC7 (componente e módulo por AST), AC8 a AC11 (guardrail geral e autotestes das burlas) e AC12; rodá-los contra a base e guardar a saída (AC15). O AC10 deve falhar na base com os cinco pontos do levantamento.
- [ ] 2. Criar `web/src/lib/lab/ai-review-failure.ts` (ações, reservas, texto fixo, classe, `aiReviewResponseMessage`, `aiReviewFailureMessage`), sem `'use client'`, `import`, `fetch` nem `console.*` (AC1 a AC5, AC7).
- [ ] 3. `AiResultReview.tsx`: os dois `throw new Error(...)` viram `throw new AiReviewResponseError(aiReviewResponseMessage(...))`; os dois `catch` usam `aiReviewFailureMessage`; nada mais muda (AC6, AC14).
- [ ] 4. `ManualExamForm.tsx:206` com o texto fixo da D7 (constante em `manual-entry-input.ts` ou no módulo novo) (AC12).
- [ ] 5. Conforme D5 e D6: `peso-controller.ts` com `RegistroPesoError` e `ControlePesoTool.tsx`; `LoginForm.tsx:92` só com o tipo (AC13).
- [ ] 6. Guardrail geral `erros-nos-componentes.test.ts` (AC8 a AC11) com o verificador, a varredura de `web/src/components/**` e as 28 reescritas em memória; conferir `guardrails-sem-import.test.ts` verde.
- [ ] 7. Rodar, da raiz, `npm run lint`, `npm run typecheck`, `npm test`; registrar cobertura antes e depois (AC16).
- [ ] 8. Preparar para o `@qa` as mutações M1 a M38 (comando e diff de cada uma), rodar e registrar (AC17).
- [ ] 9. `git diff --name-only`, File List, Dev Agent Record, Change Log (AC14).

## Como testar sem navegador

- **Função pura em `src/lib/**`** (padrão da `REL-FIX-019` e da `REL-FIX-023`): a decisão do texto (AC1 a AC5) é testada com `node:test`, sem DOM; é o que sustenta o piso de cobertura. O harness de render (`web/tests/unit/support/render/render.ts`) só faz o primeiro render, não dispara `confirmReview`: a prova de que o componente usa a função é estrutural (AC6, AC8 a AC11).
- **Regra dos guardrails:** não importam código de produção (`guardrails-sem-import.test.ts`: só `node:*` e `typescript`). O verificador vive no arquivo de guardrail e recebe o texto da fonte, inclusive o alterado (AC11).
- **Limite declarado:** prova por fonte confere a forma, não o comportamento na tela; não pega ofuscação intencional (`globalThis['con' + 'sole']`, INFO-RF23-03) nem auxiliar fora do arquivo que receba o motivo e devolva texto cru (risco 3). Passar o motivo a uma função **permitida** (como `photoErrorMessage(x)`) não é verificado por dentro: cada uma dessas funções tem teste de unidade próprio.
- **Fica para o dono, em navegador** (junto da A-09; COND-RF23-02 já aberta): queda de conexão real ao confirmar e ao descartar (modo avião) e conferir o texto novo, os valores na tela e o botão habilitado; repetir e ver `already_confirmed`/`already_rejected` fecharem a revisão; ver o texto exato que cada navegador (Chrome, Firefox, Safari) mostrava antes. **Nada disso foi provado aqui.**

## Riscos

1. **A promessa "confirme de novo" depende do servidor.** Está provada por leitura das rotas e da RPC, por `iter002-laudo-ia-flow.test.ts:181-184`, `api-handlers-laudos.test.ts:435-438` e pelo pgTAP `:371` e `:1053`, mas **só a confirmação** tem teste de handler; o descarte repetido só tem pgTAP. Se alguém mudar a RPC, o texto passa a mentir. Mitigação: AC2 prende o texto; o `@qa` confere que os quatro testes existem e passam no CI; a D2 oferece o texto sem promessa.
2. **Dois textos para dois momentos diferentes.** O texto novo cobre queda de conexão **e** exceção depois do sucesso; não distingue os dois. Aceito: nos dois a pessoa não tem como saber se gravou, e o texto diz isso.
3. **Guardrail por AST é prova por fonte** (limites acima). O guardrail geral é mais largo que o da `REL-FIX-023` (62 arquivos), então tem **mais risco de falso positivo** em mudança legítima futura (INFO-RF23-05); a isenção da classe controlada (AC8) e a lista de formas permitidas (AC9, AC11) existem para isso.
4. **`error` vazio é decisão de produto** (D3); a rota atual não emite `error` vazio nem não string (todas as respostas de `review/route.ts` e `reject/route.ts` trazem literal ou `mapConfirmReviewError`/`mapRejectReviewError`), então o efeito prático hoje é nenhum; é fechar uma borda.
5. **Tocar `ControlePesoTool.tsx` e `LoginForm.tsx`** amplia a story para uma ferramenta pública (`/ferramentas`) e para o login. Mitigação: só o `catch` e o log; textos e comportamento iguais; testes existentes sem edição (D5, D6). Se o `@po` não quiser, a alternativa é isentar os dois por arquivo e linha no guardrail, com autoteste de que a isenção não se espalha.
6. **Sobreposição com outras linhas abertas.** B-64 edita `LaudoUploader.tsx:40-42`: esta story **não edita** `LaudoUploader.tsx` (só o guardrail o lê), sem conflito de arquivo. B-67 edita `leitura-local-erros.test.ts`: esta story **não** o edita (arquivo de guardrail novo). **Não comparei branches.**
7. **`onConfirmed` lançando depois de `setAiReview(null)`** (`LaudoUploader.tsx:775`) desmonta o componente; o `setError` do `catch` cairia em componente desmontado e o texto não apareceria. **Não provei** em navegador; não muda o texto.

## Decisões abertas para o @po (propostas do `@sm`)

- **D1 — Onde mora a função pura.** **Recomendação (A):** módulo novo `web/src/lib/lab/ai-review-failure.ts`. Prós: `ai-review.ts` (377 linhas) é módulo do **servidor** (mapeia erros de RPC e importa `api-validation.ts`), e a classe e os textos do cliente ficam isolados, sem `import`, fáceis de guardar por AST (AC7) e de medir no piso. Contras: um arquivo a mais. **(B):** dentro de `ai-review.ts` (menos arquivos; mistura servidor e cliente e pesa na cobertura de um arquivo maior). **(C):** `local-review.ts` (rejeitada: é da revisão local, outra tela).
- **D2 — Textos fixos.** **Recomendação (A):** os da seção "Textos" (dizem que não dá para saber, prometem só o que a idempotência prova). **(B), sem promessa de repetir:** `Não foi possível confirmar se a revisão foi registrada. Os valores continuam na tela. Verifique a conexão e consulte o laudo antes de confirmar de novo.` (não afirma idempotência, mas manda a pessoa a um lugar que **não conferi** que mostre o estado). **(C):** manter só as reservas de hoje para tudo (rejeitada: continua dizendo "Tente novamente" sem avisar que pode já estar registrado). É texto de produto; decisão do `@po` ou do dono.
- **D3 — `error` vazio, só espaços, não string e invisíveis (INFO-RF23-01).** **Recomendação (A):** a regra da D4 da `REL-FIX-023` (`typeof === 'string'` e `trim() !== ''`, devolve o original), **sem** tratar invisíveis, com teste que prende o comportamento. Motivo: nenhuma resposta da rota emite isso; manter uma regra só em todo o site; tratar invisíveis exigiria mudar também `localSaveResponseMessage` (`local-review.ts:125-128`, arquivo da `REL-FIX-023`) ou aceitar duas regras diferentes. **(B):** tratar também `\p{Cf}`, U+3164 e U+2800 como vazio **aqui**, mudando `localSaveResponseMessage` junto (função auxiliar compartilhada). Custo: +1 arquivo e reabrir a regra da `REL-FIX-023`.
- **D4 — Escopo do guardrail.** **Recomendação (A):** **formas proibidas** sobre a variável de erro em todo `web/src/components/**` (AC8, AC9), com a isenção da classe controlada; fecha as burlas de TEST-RF23-01 e TEST-RF23-02 que valem para componentes. **(B):** lista **fechada** de usos permitidos da variável (só como argumento de função importada de `@/lib/**`, `instanceof`, `.name`): mais forte, mas reprovaria hoje mais 9 pontos (`onStorageError(error)` ×4, `error.code` ×4, `storageErrorCopy(error)` local em `FreeLabApp.tsx:19`) e exigiria refatorar `lab-free`. **(C):** regex mais forte (rejeitada: frágil a quebra de linha e a nomes novos, como a B8). **Fronteira com a B-67:** esta story **não** edita `leitura-local-erros.test.ts`; com a (A) ela fecha **parte** do TEST-RF23-02 (o `console.*` e o `.catch(` com parâmetro no ramo da foto e em `extract()`), mas **não** o resto da B-67 (itens 1, 3, 4 e 5; no item 2 fica faltando "o `reason` do ramo da foto só em `photoErrorMessage(reason)` e no cálculo de `aborted`"). Sugestão: depois do merge, o orquestrador reduz o item (2) da B-67.
- **D5 — `ControlePesoTool.tsx:258-260` (4ª ocorrência, fora do plano).** **Recomendação (A):** `RegistroPesoError` em `peso-controller.ts`, textos iguais, componente por `instanceof` da classe (raiz do problema, comportamento igual). **(B):** isentar o arquivo e a linha no guardrail com autoteste (menor, deixa a exceção para sempre). **(C):** trocar por texto único e perder as mensagens específicas (limite de registros, data futura): pior para quem usa. Motivo da (A): "sem nenhuma ocorrência" é o critério do plano. Custo: dois arquivos de `src` (e o piso: `peso-controller.ts` já é coberto).
- **D6 — `LoginForm.tsx:92` (`console.error(…, err)`, fora do plano).** **Recomendação (A):** logar só o tipo, como `:180-182` (uma linha, só fora de produção, invariante 7). **(B):** isentar. Motivo da (A): é o único `console.*` que passa o motivo do erro.
- **D7 — Texto do `ManualExamForm.tsx:206`.** **Recomendação (A):** `Não foi possível confirmar o lançamento. Confira a planilha evolutiva antes de lançar de novo.` (verdadeiro nos dois casos). **(B):** a reserva de hoje `Não foi possível salvar o lançamento manual.` (menor mudança; pode mentir depois do sucesso). **(C):** reusar `manualExamAmbiguousMessage` (`Não foi possível confirmar o salvamento. Envie de novo: o mesmo lançamento não será duplicado.`), **rejeitada**: depois de `resetForm` a chave de envio já foi renovada e o formulário está vazio, então "o mesmo lançamento não será duplicado" **não** seria verdade.
- **D8 — Estimativa.** O plano diz 0,25 d. **Recomendação: 0,5 d.** Motivo: módulo novo, dois componentes de `lab`, mais `ControlePesoTool`, `peso-controller` e `LoginForm` (D5 e D6), guardrail geral com 28 reescritas e 38 mutações; a `REL-FIX-023`, de escopo parecido, foi 0,5 d. Sem D5 e D6, 0,35 d.
- **D9 — `onConfirmed`/`onRejected` dentro ou fora do `try`.** **Recomendação (A):** ficam **dentro** (comportamento de hoje; o texto novo é verdadeiro nos dois casos). **(B):** fora do `try`, para que uma exceção do callback não apareça como falha de confirmação; mudaria o fluxo (exceção sem tratamento em `void confirmReview()`), maior que a story.
- **D10 — Observação fora de escopo: `error` vazio em outros lugares.** `ManualExamForm.tsx:193-195` usa `result.error ?? '…'` e `client-mutation.ts:66` só exige `typeof data.error === 'string'`: um `error: ''` mostraria texto vazio; `LaudoUploader.tsx:387-389` (`typeof reserveBody?.error === 'string' ? reserveBody.error : GENERIC_UPLOAD_ERROR`) idem. **Não conferi** como a tela renderiza cada um. **Recomendação:** não entram; registrar como linha nova do plano (candidata B-71) se o `@po` concordar.

## Fora de escopo

- **B-67** (pendências low do guardrail da `REL-FIX-023`, `leitura-local-erros.test.ts`): fica como está; esta story não edita o arquivo (ver D4, fronteira).
- **B-64** (acentos do texto do WhatsApp em `LaudoUploader.tsx:40-42`): sem relação.
- Tempo limite ou `AbortController` no `fetch` de `AiResultReview.tsx` (hoje o envio não tem; só o navegador encerra); trocar o cliente HTTP.
- Mudar textos de rota (`review`, `review/reject`), `mapConfirmReviewError`, `mapRejectReviewError`, a RPC, o limite de taxa ou o `window.confirm`.
- `web/src/app/error.tsx:22`, `global-error.tsx:15`, `RecoverForm.tsx:54-66` (`console.*`/`.message` fora de `web/src/components/**`; só vistos por `grep`).
- `LaudoUploader.tsx` (nenhuma edição; a classe `LaudoUserError` é isenta); `LocalExtractionReview.tsx` (nenhuma edição; coberto pelo guardrail novo).
- Qualquer coisa de autorização, tenancy, RLS, migrations, `supabase/`, cron, CI, E2E, `web/tests/coverage-floor.json`, calculadoras; auditar produção (invariante 6).

## Não conferido

- **Nada foi visto em navegador:** o texto exato que cada navegador mostra hoje na queda de conexão (a story supõe `TypeError` por especificação do `fetch`, sem prova aqui); os textos novos na tela; o botão de confirmar habilitado depois do aviso; a repetição fechando a revisão.
- `npm test`, `npm run lint`, `npm run typecheck`, CI, CodeRabbit: **não rodados** neste levantamento. O script `hoje.mjs` copia a expressão do componente; não executa o componente. O script `scan.mjs` mede referências por AST, não passa por `lint`.
- **pgTAP não rodado**: `laudo_ia_flow_behavior_test.sql:371` e `:1053` foram lidos, não executados. Se a repetição com `already_confirmed` realmente devolve `data:null` na tela do `LaudoUploader` sem efeito colateral, foi lido (`:774-780`), não visto.
- Se alguma resposta real do servidor traz `error` vazio, só espaços ou invisíveis: pelas rotas lidas, não; produção não consultada.
- Que `resetForm` e `router.refresh` (`ManualExamForm.tsx:199-204`) possam lançar.
- O que `web/src/app/**` (`error.tsx`, `global-error.tsx`, `RecoverForm.tsx`) registra em log: só `grep`.
- Se há outra branch aberta que toque `AiResultReview.tsx`, `ManualExamForm.tsx`, `ControlePesoTool.tsx` ou `LoginForm.tsx` (não comparei branches).
- Os números de linha de `web/src/components/**` valem para `5d72932`; o `@dev` confere de novo antes de editar.

## Invariantes respeitados

1. Sem PII em log, evento ou relatório: o texto fixo não interpola nada (nem id de laudo, nem nome de arquivo, nem texto do erro); nenhum `console.*` novo; `LoginForm.tsx:92` deixa de logar o objeto do erro (D6). 2. Nenhuma mudança de autorização, tenancy, RLS ou cliente de serviço; nenhuma rota tocada. 3. Migrations intocadas (a RPC só é lida). 4. Calculadoras fora de escopo (invariante 5); `ControlePesoTool` só tem o `catch` alterado, sem mudar cálculo nem `ClinicalReviewNotice`. 5. Nada em produção (invariante 6). 6. Sem `console.*` novo.

## File List (prevista)

| Arquivo | Mudança |
|---|---|
| `docs/stories/REL-FIX-027.revisao-da-leitura-por-ia-texto-fixo-para-queda-de-conexao-e-guardrail-dos-componentes.md` | Esta story |
| `web/src/lib/lab/ai-review-failure.ts` | (`@dev`) novo: ações, reservas, texto fixo, `AiReviewResponseError`, `aiReviewResponseMessage`, `aiReviewFailureMessage` |
| `web/src/components/lab/AiResultReview.tsx` | (`@dev`) só os dois `throw`, os dois `catch` e o import |
| `web/src/components/lab/ManualExamForm.tsx` | (`@dev`) só o `catch` de `:205-207` |
| `web/src/lib/lab/manual-entry-input.ts` | (`@dev`, se a constante morar aqui; D7) |
| `web/src/lib/peso-controller.ts` e `web/src/components/ferramentas/ControlePesoTool.tsx` | (`@dev`, se D5 = A) `RegistroPesoError` e o `catch` de `:256-261` |
| `web/src/components/auth/LoginForm.tsx` | (`@dev`, se D6 = A) só o `console.error` de `:92` |
| `web/tests/unit/ai-review-failure.test.ts` (novo) | (`@dev`) AC1 a AC5 |
| `web/tests/unit/guardrails/erros-nos-componentes.test.ts` (novo) | (`@dev`) AC6 a AC11, AC12 (parte por AST), AC13 (parte por AST), autotestes das reescritas |
| teste da constante do lançamento manual e, se D5 = A, do `RegistroPesoError` | (`@dev`) AC12, AC13 (nome conforme o arquivo de teste vizinho existente) |
| `docs/plano-conclusao-2026-12.md` | (orquestrador/`@devops`, depois do merge) linha B-65 e nota na B-67 (texto abaixo) |

Não tocados: `rotas-e-autorizacao.test.ts` (o guardrail `A1` fica sem edição), `leitura-local-erros.test.ts`, `LaudoUploader.tsx`, `LocalExtractionReview.tsx`, rotas de API, `ai-review.ts`, `local-review.ts` (salvo D3 = B), `client-mutation.ts`, `supabase/`, `package.json`, `web/tests/coverage-floor.json`.

## Estimativa

**0,5 d (P), proposta do `@sm` (D8).** O plano diz 0,25 d, escrito antes de o levantamento achar a 4ª ocorrência (`ControlePesoTool`) e o `console.*` de `LoginForm`.

## Texto proposto para o plano

Linha B-65 ajustada (6 colunas, 7 barras), para o orquestrador substituir a atual depois do merge:

| B-65 | Revisão da leitura por IA (`web/src/components/lab/AiResultReview.tsx:77` e `:106`): ao confirmar ou descartar a leitura com a conexão caída, a tela mostra o texto cru do navegador (em inglês), porque o `catch` faz `reason instanceof Error ? reason.message : '…'` e o `fetch` (`:64`, `:94`) não tem tratamento próprio; também cai ali exceção de `onConfirmed`/`onRejected`. O texto do servidor (`body?.error`, `:72`, `:101`) é intencional e segue; `error` vazio, só espaços ou não string passa a usar a reserva (como a D4 da `REL-FIX-023`). Repetir a confirmação (mesmos valores) ou o descarte é idempotente (`review/route.ts:106-111`, RPC `:948-953` e `:1039-1041` de `20261201120500_iter002_review_fixes.sql`), então o texto fixo diz "não foi possível confirmar se foi registrado ... confirme de novo", nunca "nada foi gravado". Padrão da `REL-FIX-019` e da `REL-FIX-023`: `AiReviewResponseError` e funções puras em `web/src/lib/lab/ai-review-failure.ts` (fora de `*.client.ts`, sob o piso). Junto: alinhamento de `web/src/components/lab/ManualExamForm.tsx:206` (hoje inalcançável por rede: `web/src/lib/client-mutation.ts:85-89` nunca rejeita), de `web/src/components/ferramentas/ControlePesoTool.tsx:258-260` e de `web/src/components/auth/LoginForm.tsx:92` (levantamento: 4 ocorrências de `instanceof Error ? … .message` em 3 arquivos e 1 `console.error` com o objeto do erro), e guardrail por AST em `web/tests/unit/guardrails/erros-nos-componentes.test.ts` que proíbe ler o texto do motivo do erro e logar o motivo em todo `web/src/components/**` (fecha o `console.error(reason)` do ramo da foto de `LocalExtractionReview.tsx`, TEST-RF23-02). Origem: achado fora de escopo da `REL-FIX-023` (B-60); story `REL-FIX-027`. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-60 | 0,5 d | Teste que falha antes e passa depois: queda de conexão ao confirmar e ao descartar mostra o texto fixo e nunca `reason.message`; texto do servidor segue letra a letra; `error` vazio, só espaços ou não string usa a reserva; guardrail sem nenhuma ocorrência em `web/src/components/**` e com 28 reescritas caindo; nada de PII nem do motivo do erro em log; `lint`, `typecheck` e `test` verdes |

Nota para a linha B-67 (depois do merge desta story): o item (2) (TEST-RF23-02) perde "proibir `.catch(` e `.then(` em `extract()`" e "`console.*`" no ramo da foto, já cobertos pelo guardrail geral; sobra "`reason` fora de `photoErrorMessage(reason)` e do cálculo de `aborted`".

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-07 | 0.1 | Rascunho a partir do item B-65 do plano: problema em linguagem simples e no código (caminhos de falha com o que a tela mostra hoje, conferidos por trecho avulso fora da árvore), levantamento por AST de `web/src/components/**` (5 leituras de `.message`, 4 `console.*` citando o motivo; 5 pontos reprovados e 1 isento), idempotência de `review` e `review/reject` lida nas rotas e nas RPCs, desenho com alternativas, textos letra a letra, ACs AC1 a AC17, mutações M1 a M38, decisões D1 a D10 para o `@po`. Divergências com a linha B-65 registradas (4ª ocorrência em `ControlePesoTool`, `console.error` em `LoginForm`, estimativa) | River (@sm) |
