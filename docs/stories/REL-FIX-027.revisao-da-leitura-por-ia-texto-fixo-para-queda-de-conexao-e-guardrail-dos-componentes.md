# REL-FIX-027 — Revisão da leitura por IA: texto fixo para queda de conexão ao confirmar ou descartar, `error` vazio, alinhamento do lançamento manual e guardrail por AST em `web/src/components/**` (B-65)

**Status:** Done (2026-12-07; mesclada pelo PR #91, merge `e30e002`; gate do `@qa` CONCERNS na iteração 1 e PASS na iteração 2; CI do PR: run `47863226838` (`pull_request`, cabeça `258446e`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 1649 testes, `src/lib/**` 94.62%, 94.07% e 94.62% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.65% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 188 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** correção de mensagem e de teste (SDC) · **Data:** 2026-12-07
**Origem:** item **B-65** de `docs/plano-conclusao-2026-12.md:125`, que nasceu como achado fora de escopo da `REL-FIX-023` (B-60): "Achado fora de escopo do `@sm`" em `docs/stories/REL-FIX-023.leitura-local-do-pdf-texto-fixo-para-erro-desconhecido-e-guardrail-reforcado.md`; achados **TEST-RF23-02** e **INFO-RF23-01** do gate `docs/qa/gates/REL-FIX-023-leitura-local-do-pdf-texto-fixo-para-erro-desconhecido-e-guardrail-reforcado.yml`.
**Executor:** @dev · **Gate:** @qa · **Estimativa:** o plano diz 0,25 d; **0,5 d** (proposta do `@sm`, registrada pelo `@po` na D8). Sem banco, sem migration, sem rota, sem E2E novo.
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

### Textos (escritos letra a letra; **finais pela D2 do `@po`**, que substituem a proposta do `@sm`)

Confirmar, queda de conexão ou qualquer motivo que não seja resposta do servidor:

`Não foi possível saber se a revisão foi registrada. Os valores continuam na tela. Verifique a conexão e confirme de novo: a revisão não será registrada duas vezes.`

Descartar (sem promessa sobre a repetição; motivo na D2):

`Não foi possível saber se a leitura foi descartada. Verifique a conexão e rejeite de novo.`

Proposta original do `@sm` (rejeitada pela D2, registrada para rastreio): "Não foi possível confirmar se a revisão foi registrada. … repetir a mesma revisão não a registra duas vezes." e "Não foi possível confirmar se a leitura foi descartada. … repetir o descarte não altera o que já foi feito."

Reservas (resposta do servidor sem `error` utilizável; **iguais às de hoje**, `AiResultReview.tsx:72`, `:101`):

- confirmar: `Não foi possível confirmar a revisão. Tente novamente.`
- descartar: `Não foi possível descartar a leitura. Tente novamente.`

Conferido antes de prometer: (i) "Os valores continuam na tela": o `catch` não zera `items`, `metadata` nem `confirmed` (`:75-77`; `updateItem` `:52-55` é o único que zera `confirmed`); (ii) "confirme de novo": o botão volta habilitado (`:185`) e `inFlightRef` volta a `false` (`:78-80`); no descarte, repetir pede de novo a janela `window.confirm` (`:85-89`), o que o texto não contradiz; (iii) "repetir ... não a registra duas vezes" e "não altera o que já foi feito": idempotência provada no item acima, **para os mesmos valores**; com valores editados o servidor responde o texto próprio de `review_conflict`, que segue como texto do servidor; (iv) nenhum texto afirma "nada foi gravado", "não foi gravada" nem "falhou"; sem `—` nem `–`, sem `fetch`, `error`, `failed`, `network`, `Failed`, `Load failed`. **Não conferi em navegador** que o aviso apareça junto dos botões habilitados.

### Texto do servidor e `error` vazio (D3)

`aiReviewResponseMessage(action, body)` devolve `body.error` **somente** se `body` é objeto e `error` é `string` com algum caractere que não seja espaço para `trim()` (`trim() !== ''`), **como veio** (sem aparar); qualquer outro caso (corpo `null`, sem `error`, `null`, `''`, só espaços ou quebras, não string) devolve a reserva da ação. Mesma regra da D4 da `REL-FIX-023` (`local-review.ts:125-128`). Proposta para INFO-RF23-01: **a mesma regra, sem tratar caracteres invisíveis** (U+200B, U+200C, U+200D, U+2060, U+00AD, U+3164, U+2800 voltam como vieram), prendendo isso por teste para que mudar seja decisão consciente (D3).

### Lançamento manual (D7)

`ManualExamForm.tsx:206`: troca `error instanceof Error ? error.message : '…'` por **texto fixo**, sem ler o motivo. **Texto final (D7 do `@po`)**, verdadeiro nos dois casos, gravou ou não:

`Não foi possível saber se o lançamento foi salvo. Confira a planilha evolutiva antes de lançar de novo.`

(Proposta do `@sm`, rejeitada só pela palavra: `Não foi possível confirmar o lançamento. Confira a planilha evolutiva antes de lançar de novo.`; "confirmar" ali tem dois sentidos.)

Alternativa (a de menor mudança): `Não foi possível salvar o lançamento manual.` (o texto de reserva de hoje, `:206`), que pode **mentir** se a exceção vier depois do sucesso (`resetForm` já limpou o formulário, `:199`). O termo "planilha evolutiva" já aparece no texto de sucesso (`:201`). A constante mora em `web/src/lib/lab/manual-entry-input.ts` (módulo puro, onde já está `manualExamAmbiguousMessage`) ou no módulo novo (D1).

### Guardrail por AST (D4)

Arquivo de guardrail **novo**, `web/tests/unit/guardrails/erros-nos-componentes.test.ts` (cabeçalho obrigatório de `guardrails-sem-import.test.ts:58-64`; só importa `node:*` e `typescript`, `:14`), para **não tocar** `leitura-local-erros.test.ts` (B-67). O verificador vive no arquivo e recebe o texto da fonte, para ser exercitado contra o fonte real e contra fontes alteradas. Varre **todo** `web/src/components/**/*.{ts,tsx}` (hoje 62) e **falha** se a varredura achar menos de 40 arquivos (não passa vazio). **Regra decidida pelo `@po` (D4): lista fechada de usos da variável de erro** (falha fechado), não a lista de formas proibidas proposta pelo `@sm`; detalhe em AC8 a AC11 e o ataque que motivou a troca em "Validação do @po".

## Critérios de Aceitação

Todos os literais são escritos **à mão** nos testes, nunca importados do código de produção. Dados sintéticos; sentinelas como `SENTINELA_INTERNA_rede`.

1. **AC1 (queda de conexão e exceção mostram o texto fixo, nunca `reason.message`):** `aiReviewFailureMessage('confirm', reason)` devolve **exatamente** o texto de confirmar da seção "Textos" e `aiReviewFailureMessage('reject', reason)` o de descartar, para cada um destes motivos: `new TypeError('SENTINELA_INTERNA_rede')`; `new TypeError('Failed to fetch')`; `new TypeError('Load failed')`; `new TypeError('NetworkError when attempting to fetch resource.')`; `new Error('SENTINELA_INTERNA_callback')` (exceção de `onConfirmed`); `new DOMException('SENTINELA_INTERNA_rede', 'NetworkError')`; `new DOMException('x', 'AbortError')`; `Object.assign(new Error('SENTINELA_INTERNA_rede'), { name: 'AiReviewResponseError' })` (só `instanceof` conta); o objeto `{ name: 'AiReviewResponseError', message: 'SENTINELA_INTERNA_rede' }`; a string `'SENTINELA_INTERNA_rede'`; `undefined`; `null`; `42`. Em todos, a mensagem não contém `SENTINELA`, `Failed`, `Load`, `NetworkError`, `fetch` (`doesNotMatch`, `i`).
2. **AC2 (o texto não afirma o que o código não prova):** os dois textos fixos são comparados por **igualdade** com os literais finais da seção "Textos" (escritos à mão no teste), `doesNotMatch` `/nada foi|não foi (registrad|descartad|gravad|salv)|falhou|erro|requisição|idempotent/i` e **casam** `/^Não foi possível saber se /` e `/de novo/`; o de confirmar contém `Os valores continuam na tela.` e `não será registrada duas vezes`; o de descartar **não** contém `valores`, `duas vezes` nem `não altera` (D2: sem promessa). Sem `—`, `–`, `fetch`, `network`, `failed`. As reservas também ficam diferentes dos textos fixos (nenhum dos dois textos fixos começa com `Não foi possível confirmar a revisão` nem com `Não foi possível descartar a leitura`).
3. **AC3 (o texto do servidor segue letra a letra):** `aiReviewResponseMessage(ação, { ok:false, error })` devolve `error` **inalterado** para `Laudo não encontrado.`, `Este laudo já foi revisado com outros valores. Recarregue a página.`, `'409'`, `'!!!'`, `'  texto com espaços nas pontas  '` (sem aparar), `'x'`, e o texto de `Muitas confirmações em sequência. Aguarde e tente novamente.`; e `aiReviewFailureMessage(ação, new AiReviewResponseError(aiReviewResponseMessage(ação, corpo)))` devolve o mesmo texto. Vale para `'confirm'` e `'reject'`.
4. **AC4 (`error` vazio, só espaços ou não string usa a reserva da ação):** para `''`, `'   '`, `'\n\t'`, `'\u00A0'`, `'\u2003'`, `'\uFEFF'`, corpo `null`, corpo sem `error`, `error: null`, e (por cast, só no teste) `123`, `0`, `false`, `true`, `{}`, `['x','y']`: a resposta é a reserva da ação **letra a letra** (`Não foi possível confirmar a revisão. Tente novamente.` / `Não foi possível descartar a leitura. Tente novamente.`), nunca `'123'`, `'false'`, `'[object Object]'`, `'x,y'`, e **nunca string vazia**. Corpo que não é objeto (`'texto'`, `42`, `[]`) também devolve a reserva. Uma `AiReviewResponseError` construída direto com mensagem vazia ou só espaços (`new AiReviewResponseError('')`, `'   '`) faz `aiReviewFailureMessage` devolver a reserva da ação (a função não confia na classe). **Invisíveis (D3 decidida: A):** `'\u200B'`, `'\u200C'`, `'\u200D'`, `'\u2060'`, `'\u00AD'`, `'\u3164'`, `'\u2800'` voltam **como vieram** (teste com comentário `INFO-RF23-01: decisão da D3 da REL-FIX-027`; escreva cada um por escape `\u200B`, `\u200C`, `\u200D`, `\u2060`, `\u00AD`, `\u3164`, `\u2800`, para o caso ser legível no diff). Os três brancos não ASCII da lista acima também por escape: `'\u00A0'`, `'\u2003'`, `'\uFEFF'`.
5. **AC5 (a classe se reconhece só por `instanceof`):** com código ou nome igual, mas sem ser instância, o resultado é o texto fixo (AC1 já cobre `name`); `AiReviewResponseError` carrega `name === 'AiReviewResponseError'`; subclasse de `AiReviewResponseError` também vale; `Error` comum nunca devolve a própria mensagem.
6. **AC6 (o componente usa a função, prova por fonte):** guardrail por AST sobre `AiResultReview.tsx`, falhando (não passando vazio) se `confirmReview`, `rejectReading`, o `catch`, o `finally` ou os imports não forem achados: (a) **exatamente duas** chamadas a `fetch(` no arquivo, uma dentro de cada função, e **nenhuma** outra função do arquivo chama `fetch`; (b) **exatamente duas** `new AiReviewResponseError(` (uma por função), com argumento exato `aiReviewResponseMessage('confirm', body)` e `aiReviewResponseMessage('reject', body)` (comparado sem espaços nem quebras); **nenhuma** `new Error(`; (c) cada `catch` tem **um só** `setError(` (contado por nó), com argumento exato `aiReviewFailureMessage('confirm', reason)` / `aiReviewFailureMessage('reject', reason)`, e **toda** referência ao identificador `reason` dentro do `catch` é esse argumento (a regra geral do AC9 vale além disso); (d) **nenhum** acesso `message` (nem `['message']`, nem desestruturação) no arquivo todo; (e) `aiReviewFailureMessage`, `aiReviewResponseMessage` e `AiReviewResponseError` são importados de `@/lib/lab/ai-review-failure` com nome importado igual ao local, **não** há declaração local com esses nomes e **nenhum** deles é importado de outro módulo (TEST-RF23-01); (f) o `catch` chama `setPhase('review')` e **não** chama `setConfirmed`, `setItems`, `setMetadata` nem `setAttempted`; o `finally` faz `inFlightRef.current = false` (as promessas "os valores continuam na tela" e "confirme de novo"); (g) há **exatamente dois** alertas `{error && (` (o de hoje, no ramo com valores, e o novo do ramo sem valores, AC19), ambos sem referência a `phase`, com `role="alert"` e `{error}` dentro; o atributo `disabled` do botão de confirmar e do de rejeitar **não** referencia `error` (TEST-RF23-03); (h) nenhum `Promise.allSettled`, nenhum `.then(` e nenhum `.catch(` com parâmetro; as únicas `.catch(` são as de hoje, `response.json().catch(() => null)`, sem parâmetro e com corpo `null` (`:70`, `:99`); (i) os textos literais antigos `Não foi possível confirmar a revisão. Tente novamente.` e `Não foi possível descartar a leitura. Tente novamente.` **não** estão mais no componente (vivem no módulo testado); (j) o guardrail `A1` de `rotas-e-autorizacao.test.ts:677-690` segue **sem edição** e verde.
7. **AC7 (o módulo novo é puro):** guardrail por AST sobre `ai-review-failure.ts`: sem `'use client'`, sem `import` nem `import()` de nenhum módulo, sem `console`, `fetch`, `XMLHttpRequest`, `sendBeacon`, `WebSocket`; arquivo não termina em `.client.ts`.
8. **AC8 (guardrail geral: lista fechada de usos da variável de erro; D4 do `@po`).** O verificador, rodado sobre todos os arquivos de `web/src/components/**` (hoje 62; falha com menos de 40), considera **variável de erro**: (i) o parâmetro de cada `catch`; (ii) o primeiro parâmetro de função literal passada a `.catch(`; (iii) o primeiro parâmetro de `storageErrorCopy` (função de `FreeLabApp.tsx`) e da função dentro de `const handleStorageFailure = useCallback(…)` (mesmo arquivo), que recebem o erro dos filhos por `onStorageError`; o verificador **falha** se não achar essas duas em `FreeLabApp.tsx`. Cada referência a uma variável de erro `x` (comparada por nome no corpo do escopo, inclusive em funções aninhadas; sombra de nome dá falso positivo e é aceita: falha fechado) só pode ser uma destas, **sem** parênteses, `as`, `!`, `?.` nem `<T>` em volta:
   - (U1) `x instanceof C` (`x` à esquerda; `C` qualquer);
   - (U2) `x.name` ou `x.code` como operando de `===`/`!==` cujo outro lado é literal de texto (`reason.name === 'AbortError'`, `error.code === 'CONFLICT'`);
   - (U3) `x.name` como consequência de `x instanceof C ? x.name : …`, quando esse condicional é o valor de uma propriedade de objeto literal passado **diretamente** a `console.*` (a forma de `LoginForm.tsx:180-182` e `LaudoUploader.tsx:413-415`, `:514-516`);
   - (U4) `x.message` **somente** como consequência de `x instanceof C ? x.message : …`, com `C` numa **lista fechada de classes controladas**, cada uma com origem exigida: `LaudoUserError` declarada como `class LaudoUserError extends Error` no próprio arquivo (`LaudoUploader.tsx:46-51`) e `RegistroPesoError` importada com o mesmo nome de **exatamente** `@/lib/peso-controller` (D5), sem declaração local homônima; o guardrail lê `web/src/lib/peso-controller.ts` e falha se não achar `export class RegistroPesoError extends Error`. Construtor global de erro (`Error`, `TypeError`, `RangeError`, `SyntaxError`, `EvalError`, `ReferenceError`, `URIError`, `AggregateError`, `DOMException`) nunca entra na lista;
   - (U5) argumento direto de chamada cujo chamado é **identificador** de uma lista fechada, cada nome com origem exigida: importado com o mesmo nome (sem alias) e sem declaração local homônima de **exatamente** este módulo: `photoErrorMessage` de `@/lib/lab/local-extraction/photo-intake`, `pdfExtractionFailure` de `@/lib/lab/local-extraction/pdf-extraction-error`, `localSaveFailureMessage` de `@/lib/lab/local-extraction/local-review`, `aiReviewFailureMessage` de `@/lib/lab/ai-review-failure`, `isBlockingFreeLabStorageError` e `getFreeLabMutationErrorCopy` de `@/lib/lab-free/storage`; `storageErrorCopy` declarada no próprio `FreeLabApp.tsx`; `onStorageError` recebida como propriedade (não declarada nem importada).

   Qualquer outra referência **reprova**, com arquivo, linha e o conserto na mensagem ("use uma função da lista, que tem teste de unidade com texto fixo, ou inclua a função na lista com esse teste"). Reprovam também, sem depender de nome: `catch` com desestruturação; `.catch(` cujo tratador não é função literal (`.catch(setError)`) ou cuja função tem parâmetro desestruturado ou mais de um parâmetro; `.then(` com número de argumentos diferente de 1 ou com espalhamento (fecha o tratador de rejeição de `.then(a, b)`); `Promise.allSettled`; chamada por chave computada (`x['catch'](…)`, `['then']`, `['allSettled']` ou chave não literal); atributo JSX `onStorageError=` com valor que não seja `{handleStorageFailure}` em `FreeLabApp.tsx` ou `{onStorageError}` nos demais arquivos de `lab-free`. Medido pelo `@po` em protótipo fora da árvore (`/tmp/claude-0/s/414586641564/scratchpad/po-b65/proto.mjs`): sobre a base, a regra acusa **exatamente** os cinco pontos do AC10 e nada mais; com as mudanças das D5, D6 e D7 aplicadas em memória (`depois.mjs`), os três arquivos passam.
9. **AC9 (guardrail geral: nenhum `console.*` com o motivo do erro).** Consequência da lista fechada: dentro de argumento de `console.*`, a variável de erro só aparece como U1 ou U3. Reprovam `console.error(x)`, `console.error('texto', x)`, `console.error({ erro: x })`, `console.error(x.name)` fora de objeto literal e `console.*` com alias de `x`. **Fecha o furo Q18/TEST-RF23-02** em `LocalExtractionReview.tsx` sem editar o guardrail da `REL-FIX-023`. Nenhum `console.*` novo em `web/src/**` nesta story (AC14).
10. **AC10 (zero ocorrências, falha antes e passa depois):** o verificador sobre `web/src/components/**` devolve **lista vazia** depois da mudança. Antes dela, o mesmo teste, rodado contra a base `5d72932`, **falha** com exatamente os cinco pontos (`AiResultReview.tsx:77` e `:106`, `ManualExamForm.tsx:206`, `ControlePesoTool.tsx:259`, `LoginForm.tsx:92`), e `LaudoUploader.tsx:417` **não** aparece. O `@dev` registra a saída dos dois estados no Dev Agent Record.
11. **AC11 (o verificador cai nas burlas e não reprova o legítimo):** cada reescrita abaixo, aplicada **em memória** sobre o fonte real (âncora em `LocalExtractionReview.tsx`, `setError(photoErrorMessage(reason))` no ramo da foto, ou em `LaudoUploader.tsx`; função `mutate` que **falha** se a âncora não existir, como `leitura-local-erros.test.ts:436`), faz o verificador devolver ao menos um problema; **mínimo de 40 reescritas com nome**, incluindo todas estas (as 46 do protótipo do `@po`, todas caíram): `String(x)`; `` `${x}` ``; `'' + x`; `x.toString()`; `(x as Error).message`; `(x as unknown as Error).message`; `(x as Error)!.message`; `const { message: m } = x as Error`; `(x as Error)?.message`; `.cause`; `.stack`; `['message']`; `['mes' + 'sage']`; `JSON.stringify(x)`; `[x].join('')`; `Reflect.get(x, 'message')`; `const y = x; String(y)`; `const [y] = [x]`; `const h = { x }; String(h.x)`; auxiliar local `const describe = (e: unknown) => (e as Error).message; setError(describe(x))`; auxiliar importado de `@/lib/` com nome fora da lista (`describeError(x)`); sombra local de `photoErrorMessage`; `photoErrorMessage` importado de outro módulo com o original renomeado; `localSaveFailureMessage` com o mesmo nome importado de outro módulo de `@/lib/`; `RegistroPesoError` importada de outro módulo de `@/lib/`; `console.error(x)`; `console.error('t', x)`; `console.error({ erro: x })`; `console.error((x as Error).name)`; `setError(x instanceof Error ? x.name : '')`; `const show = setError; show(String(x))` (Q17); `setError(x as string)`; `throw new Error(String(x))`; `x instanceof TypeError ? x.message : '…'`; `x instanceof DOMException ? x.message : '…'`; `x instanceof Shadow ? x.message : '…'` com `Shadow` não declarado e com `Shadow` importado de `./shadow`; `catch ({ message })`; `.catch((cause) => setError(String(cause)))` (B6/Q19b); `.catch((cause: unknown) => { throw new Error(String(cause)) })` (B7); `.then(undefined, (r) => setError(String(r)))`; `.catch(setError)`; `.catch(String).then(setError)`; `['catch']((c) => …)`; `Promise.allSettled(…).then((r) => … .reason …)` (Q25); `new LaudoUserError((err as Error).message)`; `LaudoUserError` deixa de estender `Error`. E **não** caem (o verificador não pode ficar apertado demais): o fonte real de `LocalExtractionReview.tsx` e de `LaudoUploader.tsx`; `x instanceof DOMException && x.name === 'AbortError'`; `console.error('t', { type: x instanceof Error ? x.name : 'UnknownError' })`; `setError(aiReviewFailureMessage('confirm', x))` com o import certo; `x instanceof RegistroPesoError ? x.message : '…'` com o import de `@/lib/peso-controller`.
12. **AC12 (lançamento manual alinhado, D7):** `ManualExamForm.tsx` mostra no `catch` **o texto fixo** `Não foi possível saber se o lançamento foi salvo. Confira a planilha evolutiva antes de lançar de novo.` (letra a letra, escrito à mão no teste), por constante exportada de `web/src/lib/lab/manual-entry-input.ts` (nome sugerido `MANUAL_EXAM_UNKNOWN_OUTCOME_MESSAGE`), coberta em `web/tests/unit/manual-entry-input.test.ts` por igualdade; o `catch` fica **sem variável** (`} catch {`), para não deixar variável sem uso (o `eslint` de hoje acusa `'error' is defined but never used` como aviso, medido pelo `@po` em cópia). **Única edição autorizada em teste existente:** a âncora de `web/tests/unit/lancamento-manual-mensagem-erro.test.ts:272`, `handler.indexOf('} catch (error) {')`, passa a `handler.indexOf('} catch {')`; **mais nada** muda nesse arquivo (diff de uma linha, conferido pelo `@qa`; as asserções ficam iguais, não é afrouxamento). As demais saídas do formulário (`manualExamAmbiguousMessage`, `result.error ?? 'Não foi possível salvar o lançamento manual.'`) ficam **intactas** (o teste de `:240-258` segue verde sem edição).
13. **AC13 (`ControlePesoTool` e `LoginForm`, D5 e D6):** (D5) `web/src/lib/peso-controller.ts` exporta `class RegistroPesoError extends Error` (com `name === 'RegistroPesoError'`) e passa a lançá-la, **com os mesmos textos letra a letra**, nos cinco pontos que chegam à tela: `:100` (`escreverStorage`), `:116`, `:119`, `:123` e `:125-127`; o `throw new Error('Formato de histórico inválido')` de `:81` (interno, capturado em `:85`) **fica como está**; `ControlePesoTool.tsx:257-261` passa a `error instanceof RegistroPesoError ? error.message : 'Não foi possível salvar o histórico neste navegador.'` (reserva de hoje, letra a letra), com `RegistroPesoError` no import existente de `@/lib/peso-controller`. Teste novo (arquivo novo `web/tests/unit/peso-controller-erros.test.ts`) prova, para cada um dos cinco pontos, `instanceof RegistroPesoError` e a mensagem **por igualdade** com o texto de hoje (o de `:100` com `localStorage.setItem` que lança, por dublê em memória como `withMemoryLocalStorage` de `clinical-homologation-gates.test.ts`); `clinical-homologation-gates.test.ts`, `production-safety.test.ts` e `tests/e2e/weight-history-safety.spec.ts` ficam **sem edição**. Nenhuma mudança de cálculo, validação, armazenamento, `handleDeletar` nem texto da ferramenta (homologada como "Liberada" em `docs/clinical/homologacao-clinica-checklist-2026-11-19.md:16`). (D6) `LoginForm.tsx:92` passa a `console.error('Google OAuth error:', { type: err instanceof Error ? err.name : 'UnknownError' })`, mantendo a guarda `process.env.NODE_ENV !== 'production'` e o `setError` de `:94` iguais.
14. **AC14 (invariantes e escopo):** sem PII em log, evento ou relatório (o texto fixo não carrega dado do erro, nem id de laudo, nem nome de arquivo; nenhum `console.*` novo em `web/src/**`; `LoginForm.tsx:92` **deixa** de logar o objeto do erro); nenhuma mudança de autorização, tenancy, RLS, cliente de serviço, rota de API, `status`, `code`, `supabase/`, `package.json`, `web/tests/coverage-floor.json`, cálculo de ferramenta ou fluxo da `LocalExtractionReview`; `git diff --name-only` mostra só a File List; a janela `window.confirm` e os textos de custo de `AiResultReview.tsx:85-89` e `:203-205` seguem **idênticos**. Nenhum teste existente removido, pulado ou afrouxado; a **única** linha alterada em teste existente é a âncora do AC12; os demais testes novos ficam em arquivos novos ou são `test(` **acrescentados** ao fim de `api-handlers-laudos.test.ts` (AC18) e de `manual-entry-input.test.ts` (AC12).
15. **AC15 (falha antes, passa depois):** o `@dev` registra a saída dos testes de AC1 a AC13 e AC19 **falhando** contra o código sem a mudança e **passando** depois; o teste de AC1 deve falhar antes especificamente porque a tela mostraria `reason.message` (`:77`, `:106`); AC4 falha antes porque `''` some e `'   '` aparece em branco. O AC18 é teste de caracterização (prende o comportamento de hoje da rota) e **passa** na base, o que é esperado; o `@po` o rodou em cópia: verde.
16. **AC16 (gate):** da raiz, `npm run lint` (sem aviso novo), `npm run typecheck` e `npm test` verdes, com o piso de `web/tests/coverage-floor.json` respeitado (`Piso de cobertura: OK.`): a lógica nova mora em `src/lib/**` fora de `*.client.ts` e é coberta por AC1 a AC5, AC12 e AC13; `ai-review-failure.ts` com 100% de linhas, branches e funções. `guardrails-sem-import.test.ts` segue verde sem edição.
17. **AC17 (mutações):** ver a tabela (M1 a M45); cada uma derruba ao menos um teste; sobrevivente vira teste novo ou é declarada equivalente com o motivo.
18. **AC18 (descarte repetido, teste de handler; D2):** `test(` novo ao fim de `web/tests/unit/api-handlers-laudos.test.ts`: laudo da tabela já em `status: 'erro'` (o laudo depois de um descarte que chegou) e RPC dublada respondendo `[{ laudo_id, disposition: 'already_rejected' }]`: a rota devolve **200** com corpo **igual** a `{ ok: true, id: <laudo>, disposition: 'already_rejected' }`, chama `reject_laudo_ia_review` **uma** vez com clínica e ator da sessão, e não loga nada (`assertLogsClean`). Prende que a rota não barra o laudo em `erro` antes da RPC (`reject/route.ts:56-90` não confere `status`), o que sustenta o "rejeite de novo" junto com o pgTAP `laudo_ia_flow_behavior_test.sql:1053` (J4). Sonda equivalente rodada pelo `@po` em cópia da base: verde.
19. **AC19 (alerta visível sem valores lidos; D11):** quando a IA não encontrou valores (`items.length === 0`, ramo de `AiResultReview.tsx:130-133`), o mesmo alerta `{error && (<div role="alert" …><TriangleAlert … /><p>{error}</p></div>)}` (mesma marcação e classes de `:175-180`) aparece **dentro desse ramo**, logo depois do parágrafo "A IA não encontrou valores numéricos neste laudo. …"; o ramo com valores fica **idêntico** (o alerta continua entre a caixa de conferência e o botão de confirmar). Prova por AST no guardrail do AC6 (g): dois alertas, um em cada ramo do condicional `items.length === 0 ? … : …`, ambos com `{error}` e sem `phase`. Hoje, sem isso, o descarte que falha num laudo sem valores não mostra **nada** (o alerta só existe no ramo com valores, `:134-191`).

## Mutações que `@dev` e `@qa` devem matar (AC17)

| # | Mutação | Teste que deve cair |
|---|---|---|
| M1 | No componente, voltar a `setError(reason instanceof Error ? reason.message : '…')` em um dos dois `catch` | AC6 (c, d), AC8, AC10 |
| M2 | Em `aiReviewFailureMessage`, devolver `reason.message` quando `reason instanceof Error` | AC1 |
| M3 | Devolver `String(reason)` ou `` `${reason}` `` para motivo que não é `Error` | AC1 |
| M4 | Alterar o texto fixo de confirmar ou de descartar (tirar acento, trocar "de novo", trocar "saber se" por "confirmar se", trocar "foi registrada", tirar "Os valores continuam na tela.") | AC1, AC2 |
| M5 | Texto fixo que afirma "Nada foi gravado" ou "não foi registrada"; ou texto de descartar com promessa ("repetir o descarte não altera o que já foi feito", "duas vezes") | AC2 |
| M6 | Usar o texto de confirmar para `'reject'` (ou o contrário), ou a reserva de uma ação na outra | AC1, AC3, AC4 |
| M7 | Trocar `instanceof AiReviewResponseError` por checagem de `name` ou de presença de `message` | AC1, AC5 |
| M8 | `aiReviewFailureMessage` devolve a mensagem de uma `AiReviewResponseError` vazia | AC4 |
| M9 | `aiReviewResponseMessage` volta a `body?.error ?? reserva` (`''` passa) | AC4 |
| M10 | Tratar `''` como ausente mas não `'   '` (sem `trim`) | AC4 |
| M11 | Devolver o `error` já aparado em vez do original | AC3 |
| M12 | Aceitar `error` não string (`123` vira `'123'`, `{}` vira `[object Object]`) | AC4 |
| M13 | Exigir letra (`/\p{L}/u`) em vez de `trim() !== ''` (`'409'` vira reserva; TEST-RF23-05) | AC3 |
| M14 | Tratar invisíveis como vazio (`/^[\s\p{Cf}\u3164\u2800]*$/u` no lugar de `trim() === ''`; a D3 decidiu A) | AC4 |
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
| M34 | Verificador: U4 aceita `instanceof TypeError`, `instanceof DOMException`, classe importada de fora de `@/lib/` ou classe local que não estende `Error` | AC11 |
| M35 | Verificador: U3 aceita `.name` fora de objeto literal de `console.*` (ex.: `setError(x instanceof Error ? x.name : '')`), ou `console.error(x)` passa | AC9, AC11 |
| M36 | `ai-review-failure.ts` com `console.log`, `fetch`, `'use client'`, ou renomeado para `*.client.ts` | AC7, AC16 |
| M37 | Mover `onConfirmed(...)` ou `onRejected()` para fora do `try` (se a D9 mantiver dentro) | AC6 (b, c) |
| M38 | `LaudoUserError` deixa de ser classe do arquivo (isenção some) e o guardrail passa a reprovar `:417`, ou a isenção passa a cobrir `new LaudoUserError(x.message)` | AC8, AC11 |
| M39 | Verificador volta à lista de formas proibidas: aceita referência que não está em U1 a U5 (por exemplo, passa a aceitar argumento de qualquer função) | AC11 (auxiliar local `describe`, `describeError`, `[x].join`, `Reflect.get`, `setError(x as string)`) |
| M40 | Verificador: U5 aceita nome da lista importado de fora de `@/lib/`, com alias no import ou com declaração local homônima | AC11 (sombra e alias de `photoErrorMessage`) |
| M41 | Verificador: deixa de vigiar o parâmetro de `storageErrorCopy` ou de `handleStorageFailure`, ou passa quando não os acha; ou aceita `onStorageError={outraCoisa}` | AC8 (autoteste com `return String(error)` dentro de `storageErrorCopy`, `handleStorageFailure` renomeado e `onStorageError={(e) => setStorageError(String(e))}`) |
| M42 | Verificador: `.then(` com dois argumentos, `.catch(setError)`, chave computada `['catch']` ou `Promise.allSettled` passam | AC11 |
| M43 | Rota `review/reject` passa a recusar laudo em `erro` antes da RPC (409), ou a devolver `ok:false` para `already_rejected` | AC18 |
| M44 | Tirar o alerta do ramo sem valores (`items.length === 0`), ou pô-lo com `phase` na condição | AC6 (g), AC19 |
| M45 | `RegistroPesoError` não usada em um dos cinco pontos de `peso-controller.ts` (volta a `new Error`), ou texto de um deles alterado; ou `ManualExamForm` volta a `catch (error)` com texto diferente do fixo | AC13, AC12, AC10 |

## Tarefas

- [x] 1. Reproduzir o vermelho: escrever à mão os testes de AC1 a AC5 (função pura), AC6, AC7 e AC19 (componente e módulo por AST), AC8 a AC11 (guardrail geral e autotestes das burlas), AC12 e AC13; rodá-los contra a base e guardar a saída (AC15). O AC10 deve falhar na base com os cinco pontos.
- [x] 2. Criar `web/src/lib/lab/ai-review-failure.ts` (ações, reservas, textos fixos da D2, classe, `aiReviewResponseMessage`, `aiReviewFailureMessage`), sem `'use client'`, `import`, `fetch` nem `console.*` (AC1 a AC5, AC7).
- [x] 3. `AiResultReview.tsx`: os dois `throw new Error(...)` viram `throw new AiReviewResponseError(aiReviewResponseMessage(...))`; os dois `catch` usam `aiReviewFailureMessage`; o alerta também no ramo sem valores (AC19); nada mais muda (AC6, AC14).
- [x] 4. `ManualExamForm.tsx:205-206`: `} catch {` com a constante da D7 exportada de `manual-entry-input.ts` e testada em `manual-entry-input.test.ts`; a âncora de `lancamento-manual-mensagem-erro.test.ts:272` (única linha) (AC12).
- [x] 5. `peso-controller.ts` com `RegistroPesoError` nos cinco pontos e `ControlePesoTool.tsx:257-261`; teste novo `peso-controller-erros.test.ts`; `LoginForm.tsx:92` só com o tipo (AC13).
- [x] 6. Guardrail geral `erros-nos-componentes.test.ts` (AC8 a AC11) com o verificador da lista fechada, a varredura de `web/src/components/**`, as 40 ou mais reescritas em memória e os casos legítimos; conferir `guardrails-sem-import.test.ts` verde.
- [x] 7. `test(` novo ao fim de `api-handlers-laudos.test.ts` para o descarte repetido (AC18).
- [x] 8. Rodar, da raiz, `npm run lint`, `npm run typecheck`, `npm test`; registrar cobertura antes e depois (AC16).
- [x] 9. Preparar para o `@qa` as mutações M1 a M45 (comando e diff de cada uma), rodar e registrar (AC17).
- [x] 10. `git diff --name-only`, File List, Dev Agent Record, Change Log (AC14).

## Como testar sem navegador

- **Função pura em `src/lib/**`** (padrão da `REL-FIX-019` e da `REL-FIX-023`): a decisão do texto (AC1 a AC5) é testada com `node:test`, sem DOM; é o que sustenta o piso de cobertura. O harness de render (`web/tests/unit/support/render/render.ts`) só faz o primeiro render, não dispara `confirmReview`: a prova de que o componente usa a função é estrutural (AC6, AC8 a AC11).
- **Regra dos guardrails:** não importam código de produção (`guardrails-sem-import.test.ts`: só `node:*` e `typescript`). O verificador vive no arquivo de guardrail e recebe o texto da fonte, inclusive o alterado (AC11).
- **Limites declarados (revistos pelo `@po` com a lista fechada da D4):** (L1) prova por fonte confere a forma, não o comportamento na tela; (L2) o **corpo** das funções de `@/lib/` da lista do U5 não é verificado por este guardrail: hoje todas devolvem só texto fixo (lido pelo `@po`: `getFreeLabMutationErrorCopy` e `isBlockingFreeLabStorageError` em `web/src/lib/lab-free/storage.ts:60-80`; `photoErrorMessage`, `pdfExtractionFailure` e `localSaveFailureMessage` com teste de unidade das `REL-FIX-019` e `REL-FIX-023`; `aiReviewFailureMessage` com AC1 a AC5); um auxiliar **novo** em outro arquivo não escapa, porque o nome fora da lista reprova; (L3) só exceções são vigiadas: objeto de erro **devolvido como dado** (por exemplo `{ error }` do Supabase), `onerror` de `<script>`, evento `unhandledrejection` e `onError` de componente de terceiro ficam fora (hoje o único uso é comparação, `LoginForm.tsx:135`); (L4) ofuscação intencional (`globalThis['con' + 'sole']`, `eval`, INFO-RF23-03) não é pega; (L5) sombra de nome dentro do escopo dá **falso positivo** (falha fechado, aceito). `web/src/app/**` fica fora (ver "Fora de escopo").
- **Fica para o dono, em navegador** (junto da A-09; COND-RF23-02 já aberta): queda de conexão real ao confirmar e ao descartar (modo avião) e conferir o texto novo, os valores na tela e o botão habilitado; repetir e ver `already_confirmed`/`already_rejected` fecharem a revisão; ver o texto exato que cada navegador (Chrome, Firefox, Safari) mostrava antes. **Nada disso foi provado aqui.**

## Riscos

1. **A promessa "confirme de novo" depende do servidor.** Está provada por leitura das rotas e da RPC, por `iter002-laudo-ia-flow.test.ts:181-184`, `api-handlers-laudos.test.ts:435-438` e pelo pgTAP `:371` e `:1053`, mas **só a confirmação** tem teste de handler; o descarte repetido só tem pgTAP. Se alguém mudar a RPC, o texto passa a mentir. Mitigação: AC2 prende o texto; o `@qa` confere que os quatro testes existem e passam no CI. **Decisão do `@po` (D2):** o texto de descartar fica **sem** promessa e o AC18 acrescenta o teste de handler do descarte repetido; o de confirmar mantém a promessa, provada por rota, handler e pgTAP (A8 e `review_conflict` de `:371-385`).
2. **Dois textos para dois momentos diferentes.** O texto novo cobre queda de conexão **e** exceção depois do sucesso; não distingue os dois. Aceito: nos dois a pessoa não tem como saber se gravou, e o texto diz isso.
3. **Guardrail por AST é prova por fonte** (limites acima). O guardrail geral é mais largo que o da `REL-FIX-023` (62 arquivos), então tem **mais risco de falso positivo** em mudança legítima futura (INFO-RF23-05); a lista fechada da D4 é **mais** estrita que a proposta do `@sm` e aumenta esse risco de propósito (falha fechado); a mensagem de falha diz o conserto (usar função da lista ou incluí-la com teste de unidade) e o AC11 prende os usos legítimos de hoje.
4. **`error` vazio é decisão de produto** (D3); a rota atual não emite `error` vazio nem não string (todas as respostas de `review/route.ts` e `reject/route.ts` trazem literal ou `mapConfirmReviewError`/`mapRejectReviewError`), então o efeito prático hoje é nenhum; é fechar uma borda.
5. **Tocar `ControlePesoTool.tsx` e `LoginForm.tsx`** amplia a story para uma ferramenta pública (`/ferramentas`) e para o login. Mitigação: só o `catch`, a classe de erro e o log; textos e comportamento iguais; testes existentes sem edição (D5, D6). A ferramenta de peso é "Liberada" na homologação (`docs/clinical/homologacao-clinica-checklist-2026-11-19.md:16`), não é calculadora contida por `ClinicalReviewNotice` (a página `web/src/app/ferramentas/controle-de-peso/page.tsx` não tem aviso nem `noindex`, coerente com "Liberada"); nenhuma regra clínica muda.
6. **Sobreposição com outras linhas abertas.** B-64 edita `LaudoUploader.tsx:40-42`: esta story **não edita** `LaudoUploader.tsx` (só o guardrail o lê), sem conflito de arquivo. B-67 edita `leitura-local-erros.test.ts`: esta story **não** o edita (arquivo de guardrail novo). **Não comparei branches.**
7. **`onConfirmed` lançando depois de `setAiReview(null)`** (`LaudoUploader.tsx:775`) desmonta o componente; o `setError` do `catch` cairia em componente desmontado e o texto não apareceria. **Não provei** em navegador; não muda o texto.
8. **Disputa com outra aba (observação do `@po`, não provada):** se, entre a queda e a repetição, outra aba descartar e reenviar o laudo para a IA e a nova leitura chegar a `aguardando_revisao`, "rejeite de novo" na tela antiga descartaria a leitura nova (o `window.confirm` aparece de novo). Muito improvável, independe do texto e existe hoje com "Tente novamente"; é um dos motivos de o texto de descartar não prometer nada sobre a repetição.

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

## Validação do @po (Pax, 2026-12-07, `local/b65` em `1357e11`, base `5d72932`)

**Veredito: GO, 9/10.** Status Draft → Ready. D1 a D10 fechadas e uma decisão nova (D11) em "Decisões do @po"; ACs, mutações, tarefas e File List já trazem os textos e a regra finais. Nenhuma decisão em aberto para o `@dev`.

**O que o `@po` executou (fora da árvore, em `/tmp/claude-0/s/414586641564/scratchpad/po-b65/`):** cópia por `git archive HEAD` com `web/node_modules` por link; os testes de `api-handlers-laudos`, `iter002-laudo-ia-flow`, `lancamento-manual-mensagem-erro` e `clinical-homologation-gates` (109/109 verdes na base); uma sonda do AC18 (descarte repetido) acrescentada **na cópia**: verde; `eslint` na cópia com o `catch (error)` do `ManualExamForm` sem uso: 0 erros e 1 aviso novo (`'error' is defined but never used`), motivo do AC12; o `hoje.mjs` do `@sm` (mesma saída da tabela da story); o protótipo `proto.mjs` da regra da D4 sobre os 62 arquivos de hoje `burlas.mjs` com 46 reescritas e 4 casos legítimos, e `depois.mjs` com as mudanças das D5, D6 e D7 aplicadas em memória (passam; `RegistroPesoError` importada de outro módulo reprova). **Não rodados:** `npm test` inteiro, `lint`/`typecheck` da raiz, pgTAP, CI, navegador.

### Checklist de 10 pontos (`validate-next-story`)

| # | Ponto | Nota | Observação |
|---|---|---|---|
| 1 | Título e objetivo claros | 1 | Texto cru na revisão por IA, `error` vazio, alinhamento e guardrail dos componentes |
| 2 | Descrição completa | 0,5 | Levantamento conferido (abaixo), mas faltou o caminho em que o descarte que falha **não mostra nada**: laudo sem valores lidos (o alerta só existe no ramo com valores, `AiResultReview.tsx:130-191`); vira D11/AC19 |
| 3 | Critérios de aceite testáveis | 0,5 | Literais à mão, sentinelas, vermelho antes. Ajustados nesta validação: a regra de formas proibidas do AC8 deixava passar ao menos 8 reescritas (ataque abaixo); AC12 levaria a um `catch (error)` sem uso (aviso de lint) ou quebraria a âncora de `lancamento-manual-mensagem-erro.test.ts:272`; AC2 e AC4 fechados pelas D2 e D3 |
| 4 | Escopo dentro e fora | 1 | Dentro e fora listados; D5/D6 decididos; `web/src/app/**` fora com motivo |
| 5 | Dependências | 1 | B-60 mesclada; B-64 e B-67 sem arquivo comum (B-64 edita `LaudoUploader.tsx`, que esta story só lê) |
| 6 | Estimativa | 1 | 0,5 d (D8) |
| 7 | Valor | 1 | Tela em português que diz a verdade (não dá para saber se gravou) e o que fazer; guardrail que impede o retorno do defeito em todos os componentes |
| 8 | Riscos | 1 | Promessa dependente do servidor, falso positivo do guardrail, escopo em ferramenta pública; acrescentada a disputa com outra aba (risco 8) |
| 9 | Critério de pronto | 1 | AC10, AC15, AC16, AC17 (M1 a M45) |
| 10 | Alinhamento com plano e código | 1 | Divergências com a linha B-65 conferidas e corretas (4 ocorrências em 3 arquivos, não 3 em 2; `console.error` do `LoginForm`); texto do plano corrigido abaixo |

### Conferência das afirmações centrais (por leitura em `5d72932`, salvo onde dito)

- **Padrão `instanceof Error ? … .message`: 4 ocorrências em 3 arquivos, confere.** `AiResultReview.tsx:77` e `:106`, `ManualExamForm.tsx:206`, `ControlePesoTool.tsx:258-260` (leitura em `:259`); `LaudoUploader.tsx:417` usa classe própria (`LaudoUserError`, `:46-51`). `grep` de `.message` em `web/src/components` não acha outra leitura de motivo de erro (as demais são de objetos próprios: `decision.message`, `outcome.message`, `built.message`, `toast.message`, `progress?.message`, `captchaGate.message`, e a comparação `error.message === 'Invalid login credentials'` do Supabase em `LoginForm.tsx:135`).
- **`console.error` com o objeto do erro: só `LoginForm.tsx:92`, confere** (guardado por `NODE_ENV !== 'production'`, `:91`). `:180-182`, `LaudoUploader.tsx:413-415` e `:514-516` logam só `name`.
- **O que a tela mostra hoje:** a tabela da story confere com a saída do `hoje.mjs` (rodado de novo). Acréscimo do `@po`: com `items.length === 0` (`buildAiReviewItems` devolve `[]` quando a IA não leu número, `ai-review.ts:101-107`; o texto "A IA não encontrou valores numéricos neste laudo" existe para isso, `AiResultReview.tsx:130-133`), o alerta de `:175-180` não é renderizado; o descarte que falha (rede ou 409) não mostra **nada**, e o botão volta habilitado.
- **Confirmar repetido com os mesmos valores:** a rota deixa passar `concluido` (`review/route.ts:104-111`), monta o resultado do **gravado** (`:113`; `iter002-laudo-ia-flow.test.ts:181-184` prova o mesmo objeto); a RPC vigente (`20261201120500_iter002_review_fixes.sql:872-970`, última definição; `20261201120300` é anterior) devolve `already_confirmed` sem `UPDATE` (`:948-951`); a rota responde `{ ok:true, disposition:'already_confirmed', data:null }` (`route.ts:140-147`; handler `api-handlers-laudos.test.ts:435-438`); o componente chama `onConfirmed(null)` e as duas telas fecham a revisão (`LaudoUploader.tsx:774-780`, `AiReviewStandalone.tsx:21-24`). pgTAP `laudo_ia_flow_behavior_test.sql:371` (A8). **Confere.**
- **Confirmar repetido com valores editados:** RPC `review_conflict` (`:953`), nada gravado; pgTAP `:373-386` confere que o valor gravado segue o primeiro (6,2). Rota → 409 com texto próprio (`ai-review.ts:354-355`). **"A revisão não será registrada duas vezes" vale também aqui.**
- **Descartar repetido:** a rota **não** confere `status` antes da RPC (`reject/route.ts:56-90`); RPC devolve `already_rejected` para `erro`/`review_rejected` (`:1039-1041`), senão `invalid_laudo_state` (`:1044-1046`) → 409; resposta `{ ok:true, disposition:'already_rejected' }` (`reject/route.ts:99`) → `onRejected()`. pgTAP `:1053` (J4). Teste de handler: **não existia**; sonda equivalente ao AC18 rodada em cópia: verde.
- **Cruzamentos:** confirmar depois de descarte → `invalid_laudo_state` (pgTAP `:1055-1060`); descartar depois de confirmação → `invalid_laudo_state` (RPC `:1044-1046`; sem pgTAP específico, só leitura). Nenhum desfaz o que foi feito.
- **`ManualExamForm` inalcançável por rede:** confere (`client-mutation.ts:85-89` captura tudo; `lab-submission.ts:100-113` só repassa). Acréscimo: depois do sucesso, `key = newKey()` (`lab-submission.ts:109`, `crypto.randomUUID`) e `resetForm`/`router.refresh` são os únicos lançadores possíveis dentro do `try`, todos **depois** de gravar; antes do envio só `new AbortController()`/`setTimeout`. O texto da D7 é verdadeiro nos dois casos.

### Ataque ao guardrail (D4)

**Contra a regra proposta pelo `@sm` (formas proibidas, AC8 (a) a (e) do rascunho), por leitura:** passam, sem nenhuma forma listada, ao menos estas reescritas que voltam a mostrar o texto cru ou o objeto do erro: `[reason].join('')` (vira `TypeError: Failed to fetch`); `Reflect.get(reason, 'message')`; `const [y] = [reason]` (alias fora das formas (d)); `const h = { reason }; String(h.reason)` (o `String` é de `h.reason`, não de `reason`); auxiliar local no mesmo arquivo `const describe = (e: unknown) => (e as Error).message; setError(describe(reason))` (o parâmetro `e` não é variável de erro); auxiliar novo importado de `@/lib/` (`describeError(reason)`), aceito como `photoErrorMessage(x)`; `.catch(String).then(setError)` (sem parâmetro, nenhuma variável de erro nasce); `.catch((e) => setError(e))` e `setError(reason as string)` (nenhuma forma proibida; o objeto vai para a tela). Lista de formas proibidas é corrida atrás de formas: a primeira regra da `REL-FIX-023` falhou do mesmo jeito.

**Regra decidida (AC8): lista fechada de usos** (U1 a U5), tudo o mais reprova. Protótipo do `@po` (`/tmp/claude-0/s/414586641564/scratchpad/po-b65/proto.mjs`, `burlas.mjs`, saída em `burlas-out.txt`):

| Reescrita pedida pelo orquestrador | Regra do `@sm` | Lista fechada |
|---|---|---|
| `String(reason)` | pega | pega |
| template com `${reason}` | pega | pega |
| `reason.toString()` | pega | pega |
| `(reason as Error).message` | pega | pega |
| `const { message } = reason` | pega | pega |
| `reason?.message` | pega | pega |
| `.catch((e) => setError(e.message))` | pega | pega |
| `reason.cause` | pega | pega |
| `JSON.stringify(reason)` | pega | pega |
| função auxiliar em outro arquivo | **não pega** (argumento de função é permitido) | pega se o nome não estiver na lista; o **corpo** das funções da lista é limite declarado (L2), coberto pelos testes de unidade delas |
| `instanceof` de classe que herda de `Error` definida fora da lista de classes controladas | pega só se declarada fora do arquivo e de `@/lib/**` | pega (U4 é lista fechada de duas classes, cada uma com origem exata; a herança de `Error` é conferida no arquivo onde a classe é declarada) |

Resultado do protótipo: **46 de 46** reescritas caem (as 11 acima e mais 35, inclusive as 8 que passam na regra do `@sm`, B6, B7, Q17, Q18, Q19b, Q25 e as de sombra/alias do TEST-RF23-01), e **4 de 4** formas legítimas passam.

**Falsos positivos:** sobre os 62 arquivos da base, a lista fechada acusa **exatamente** os cinco pontos do AC10 (`LoginForm.tsx:92`, `ControlePesoTool.tsx:259`, `AiResultReview.tsx:77` e `:106`, `ManualExamForm.tsx:206`) e **nenhum** outro; `LaudoUploader.tsx:417`, os quatro arquivos de `lab-free` (`onStorageError(error)`, `error.code === '…'`, `getFreeLabMutationErrorCopy(error)`, `isBlockingFreeLabStorageError(error)`), `FreeLabApp.tsx:103`, `LocalExtractionReview.tsx:91-97`, `:173`, e `FreeDashboard.tsx:10` (`.then` de `import()`, um argumento) passam. O "reprovaria mais 9 pontos" da opção (B) do `@sm` não se confirma: os nove usos de `lab-free` estão cobertos por U2 e U5. Risco que fica: código legítimo **futuro** pode reprovar (INFO-RF23-05); a mensagem diz o conserto.

**Limites que ficam** (descritos em "Como testar sem navegador"): L2 corpo das funções da lista; L3 erros que não são exceção (`{ error }` do Supabase, `onerror`, `unhandledrejection`); L4 ofuscação intencional; L5 sombra de nome (falso positivo).

## Decisões do @po (2026-12-07)

- **D1 — Módulo novo `web/src/lib/lab/ai-review-failure.ts` (A).** `ai-review.ts` é do servidor (`mapConfirmReviewError`, `api-validation`); o módulo novo fica puro, sem `import` (AC7), sob o piso e com 100% de cobertura (AC16). Mesmo padrão de `pdf-extraction-error.ts` (D1 da `REL-FIX-023`).
- **D2 — Textos fixos (decididos; pergunta ao dono abaixo).** Confirmar: `Não foi possível saber se a revisão foi registrada. Os valores continuam na tela. Verifique a conexão e confirme de novo: a revisão não será registrada duas vezes.` Descartar: `Não foi possível saber se a leitura foi descartada. Verifique a conexão e rejeite de novo.` Motivos: (i) "saber se" no lugar de "confirmar se", porque "confirmar" é o nome do botão e a frase ficaria ambígua ("não foi possível confirmar… confirme de novo"); (ii) cada promessa conferida: "Os valores continuam na tela" (o `catch` não zera `items`, `metadata` nem `confirmed`, `:52-55`, `:75-77`; preso por AC6 (f)); "confirme de novo" (botão volta habilitado, `:185`, `inFlightRef` volta a `false`, `:78-80`); "a revisão não será registrada duas vezes" vale com os mesmos valores (`already_confirmed`) **e** com valores editados (`review_conflict`, nada gravado), provado por rota, teste de handler, teste de unidade e pgTAP A8 e B5; (iii) **o descarte fica sem promessa**: a promessa proposta ("não altera o que já foi feito") é vaga e não é garantida no caso de disputa com outra aba (risco 8); repetir o descarte não custa análise (o `window.confirm` de `:85-88` já diz isso), então a promessa não acrescenta nada a quem atende; mesmo assim, como o texto **manda** repetir, o AC18 acrescenta o teste de handler do descarte repetido (barato e prende a rota); (iv) curtos, sem jargão, sem "erro", "requisição" nem "idempotente"; mesma estrutura do texto da `REL-FIX-019` (`LOCAL_SAVE_UNCONFIRMED_MESSAGE`, `local-review.ts:114`). Rejeitadas: (B) do `@sm`, porque manda "consultar o laudo" em lugar não conferido; (C), porque "Tente novamente" sem aviso pode levar a pessoa a achar que nada foi gravado.
- **D3 — `error` vazio e invisíveis: (A), a mesma regra da D4 da `REL-FIX-023`.** `typeof error === 'string' && error.trim() !== ''`, devolve o original sem aparar; invisíveis voltam como vieram, presos por teste com comentário (AC4). Motivo: uma regra só no site; nenhuma rota emite esses valores; tratar invisíveis reabriria a `REL-FIX-023` sem efeito prático. INFO-RF23-01 fica **decidido**: não tratar.
- **D4 — Guardrail: lista fechada de usos (nova, substitui a (A) do `@sm`).** Motivo: a (A) deixava passar ao menos 8 reescritas (ataque acima); a lista fechada falha fechado com regra simples (cinco usos permitidos), não exige refatorar `lab-free` e não reprova nada legítimo de hoje. Arquivo de guardrail novo; **não** edita `leitura-local-erros.test.ts` (B-67). Fronteira com a B-67: para `LocalExtractionReview.tsx`, o guardrail geral reprova qualquer forma de mostrar ou logar `reason`/`cause` (inclusive `console.*`, `.then(` com tratador de rejeição, `.catch(` com tratador que não seja função literal, `Promise.allSettled` e chamada por chave computada) e prende `localSaveFailureMessage(reason)`, `photoErrorMessage(reason)` e `pdfExtractionFailure(reason)` ao import exato, sem alias nem sombra. Com isso, do TEST-RF23-02 (item 2 da B-67) sobra só a **forma estrita** pedida pelo gate (no ramo da foto, `reason` **apenas** em `photoErrorMessage(reason)` e no cálculo de `aborted`; nenhum `.catch(`/`.then(` em `extract()`), que deixa de ser necessária para impedir texto cru (por exemplo, `pdfExtractionFailure(reason)` no ramo da foto passaria, mas mostra texto fixo); do TEST-RF23-01 (item 1) saem `Promise.allSettled`, a chave não literal sobre o resultado e a sombra/alias de `localSaveFailureMessage`, e sobram as mesmas checagens para `localSaveResponseMessage` e `LocalSaveResponseError` (usadas fora do `catch`, `throw new LocalSaveResponseError(localSaveResponseMessage(body))`, onde a variável de erro não existe). Os itens (3), (4) e (5) não mudam.
- **D5 — `ControlePesoTool.tsx`: entra (A), com `RegistroPesoError` em `peso-controller.ts`.** Motivo: o guardrail nasce verde sem isenção por arquivo (isenção seria exceção permanente, com linha própria no plano e autoteste, e custo parecido); a mudança é mecânica (cinco `throw` com o mesmo texto, um `catch`), comportamento e textos iguais, testes existentes sem edição, cálculo intocado. A ferramenta é "Liberada" na homologação (`docs/clinical/homologacao-clinica-checklist-2026-11-19.md:16`) e não é contida por `ClinicalReviewNotice`/`noindex` (a página não tem nenhum dos dois, coerente com "Liberada"); invariante 5 não se aplica a uma ferramenta já homologada, e nada clínico muda. Hoje não há texto cru alcançável ali (os textos são todos do próprio módulo; o erro do `localStorage` é engolido em `:85-88` e `:97-101`), então isto é alinhamento, não conserto de defeito.
- **D6 — `LoginForm.tsx:92`: entra (A).** Uma linha, só o tipo, como `:180-182`; invariante 7.
- **D7 — `ManualExamForm.tsx:206`: texto fixo `Não foi possível saber se o lançamento foi salvo. Confira a planilha evolutiva antes de lançar de novo.`** Verdadeiro nos dois casos (antes ou depois de gravar); "planilha evolutiva" já é termo da tela (`:201`, `:223`). Rejeitadas: (B) pode mentir depois do sucesso; (C) promete "não será duplicado" depois de a chave já ter sido renovada (`lab-submission.ts:109`). Constante em `manual-entry-input.ts`, ao lado de `manualExamAmbiguousMessage`. `catch` sem variável (`} catch {`) e a âncora de uma linha em `lancamento-manual-mensagem-erro.test.ts:272` (AC12): manter `catch (error)` sem uso deixaria um aviso novo de lint (medido) e usar a variável só para calar o lint seria um uso fora da lista do AC8.
- **D8 — Estimativa: 0,5 d (registrada).** Plano diz 0,25 d.
- **D9 — `onConfirmed`/`onRejected` ficam dentro do `try` (A).** Comportamento de hoje; o texto novo é verdadeiro também para exceção do callback depois de gravar.
- **D10 — `error` vazio nos outros envios do lab: não entra; vira a linha B-73.** Conferido por leitura: `ManualExamForm.tsx:193-195` com `client-mutation.ts:66` e `LaudoUploader.tsx:387-389` deixariam o alerta sumir (`ManualExamForm.tsx:250`, `LaudoUploader.tsx:871` usam `&&`) com `error: ''`; nenhuma rota emite isso hoje. Fora do escopo da B-65 (outras telas, outro texto de reserva).
- **D11 (nova) — Alerta no laudo sem valores lidos: entra (AC19).** O descarte que falha num laudo sem valores não mostra nada hoje (o alerta só existe no ramo com valores). Sem isso, o texto fixo do descarte decidido na D2 não apareceria justamente no caso em que descartar é a única ação da tela. Menor mudança: repetir o mesmo bloco do alerta **dentro** do ramo sem valores; o ramo com valores fica idêntico (mover o alerta para fora do condicional mudaria a posição dele na tela principal).

## Decisão do `@po` sobre o gate (iteração 2)

Pax (`@po`), 2026-12-07, sobre o gate `docs/qa/gates/REL-FIX-027-revisao-da-leitura-por-ia-texto-fixo-para-queda-de-conexao-e-guardrail-dos-componentes.yml` (CONCERNS, iteração 1, não bloqueante), na cabeça `4dadaa4`. Evidências fora do repositório, em `/tmp/claude-0/s/414586641564/scratchpad/po-b65-it2/`: `copia/` (`git archive 4dadaa4`, `web/node_modules` por link); `verifier.ts` (linhas 1 a 329 do guardrail, copiadas sem editar, só com `export`); `proto.ts` (o mesmo verificador com as regras desta decisão); `run.ts` e `alcance-saida.txt` (varredura por pasta, verificador da cabeça e protótipo); `burlas.ts` e `burlas-saida.txt` (33 fontes: 27 burlas e 6 formas legítimas); os mutantes do verificador foram rodados um por vez sobre `proto.ts`, restaurado no `finally`. A árvore do worktree não foi tocada.

**Decisão:** iteração 2 **nesta story, antes do PR**, só de teste. Os quatro achados de teste entram (fechados ou declarados, um por um, abaixo); UX-RF27-01 fica como está (D3 mantida, sem mudança de app); INFO-RF27-01 fica declarado. **Nenhuma mudança em `web/src/`.** A linha **B-76 deixa de existir** (texto para o plano no fim desta seção). Status: volta a **Ready** (iteração 2).

### Achados, um por um

| Achado | Decisão | Motivo |
|---|---|---|
| **TEST-RF27-01** (medium) | **Ampliar agora** o alcance e vigiar as fronteiras de erro (AC20, AC21) | Medido: com o alcance novo, o verificador da cabeça e o protótipo acusam **zero** no código de hoje (tabela abaixo); custo só de teste. Hook e fronteira de erro são o jeito usual de escrever o próximo componente: não podem ficar sem vigia nem sem declaração. |
| **TEST-RF27-02** (low) | **Os cinco mutantes ganham autoteste** (AC23, AC20); Q-G03 segue equivalente | Regra das stories anteriores: mutante vivo vira reforço. As cinco fontes são pequenas e já conferidas: com cada mutante aplicado ao protótipo, a burla correspondente deixa de ser acusada (Q-G02, Q-G07, Q-G16 rodados; Q-G10 e Q-G12 mortos pelas âncoras e pelo plantio do AC20, por construção). |
| **TEST-RF27-03** (low) | **Fechar cinco** (`arguments`, desestruturação de `catch`/`then`, `.jsx`, `onStorageError` por espalhamento e por `createElement`); **declarar duas** (`signal.reason`, `LaudoUserError` com `await r.text()`) | As cinco fecham com regra de uma linha cada, sem nenhum falso positivo hoje (medido). `signal.reason`: fechar exigiria proibir o membro `reason` em qualquer objeto (palavra comum; regra larga para uma burla artificial). `LaudoUserError` com o corpo da resposta: é texto do servidor, assunto da B-73; fechar exigiria fixar os argumentos de `new LaudoUserError(`, que a B-73 vai mudar. |
| **TEST-RF27-04** (low) | **Corrigir agora**: escapes no teste e na linha do AC4 (corrigida nesta decisão) e um teste que impede caractere invisível literal nos arquivos desta story (AC24) | Regra do projeto: nenhum caractere invisível literal em teste, story ou gate. Comportamento idêntico; o diff fica legível. |
| **UX-RF27-01** (low) | **Manter** a D3: corpo que não é JSON usa a reserva da ação. **Sem mudança de app.** | (i) Repetir é seguro (idempotência provada; AC18 e `api-handlers-laudos.test.ts:435-438`); a reserva leva à ação segura. (ii) Corpo `null` junta casos diferentes: 502/504 de proxy (resultado desconhecido) e respostas em que o servidor certamente não gravou (por exemplo, HTML de redirecionamento ou de erro antes da rota; **não conferi** quais respostas não JSON `/api/laudos` pode dar); "Verifique a conexão" seria falso nesses. Distinguir por `status` é regra nova, AC novo e edição de teste da iteração 1 (AC4 prende a reserva para corpo `null`): custo maior que o ganho. (iii) Não vai para o plano: decisão tomada, não pendência. |
| **INFO-RF27-01** (info) | **Aceitar e declarar** (`typeof v.then === 'function'` reprova; falso positivo que falha fechado) | Nenhum uso hoje. Estreitar abriria exceção para `.then` sem chamada, superfície nova sem caso real. Declarado no comentário de limites do teste (L5). A dica "use uma função da lista" nos motivos estruturais fica como está (a mensagem diz o motivo; L5). |

### Alcance decidido para a varredura (AC20) e prova de zero acusações

**Pastas:** `web/src/components/**`, `web/src/hooks/**` e `web/src/app/**` **menos** `web/src/app/api/**`. **Extensões:** `.ts` e `.tsx` são lidos; `.js`, `.jsx`, `.mjs`, `.cjs`, `.mts` e `.cts` nessas pastas **reprovam** ("extensão de código não vigiada"); as demais (`.css`, `.png`, `.ico`) são ignoradas.

Medido pelo `@po` em cópia (`alcance-saida.txt`):

| Pasta | Arquivos | `.ts`/`.tsx` lidos | Outras extensões de código | Verificador da cabeça | Protótipo da iteração 2 |
|---|---:|---:|---:|---:|---:|
| `web/src/components/**` | 62 | 62 (61 `.tsx`, 1 `.ts`) | 0 | 0 | 0 |
| `web/src/hooks/**` | 3 | 3 (`.ts`) | 0 | 0 | 0 |
| `web/src/app/**` menos `api/` | 56 | 52 (47 `.tsx`, 5 `.ts`; mais 2 `.png`, 1 `.ico`, 1 `.css`) | 0 | 0 | 0 |
| `web/src/app/api/**` (fora) | 21 | 21 | 0 | 54 | 54 |

**`error.tsx` e `global-error.tsx` do Next existem** (`web/src/app/error.tsx`, `web/src/app/global-error.tsx`). Hoje mostram **só texto fixo** ("Algo deu errado" e a frase de cada um) e, se houver, `Ref: {error.digest}`; o `useEffect` loga só `{ digest: error.digest ?? 'unavailable', type: error.name }` e tem `[error]` como dependência. Com a regra da fronteira do Next (AC21 b), os dois passam (zero acusações) e as reescritas `error.message`, `String(error)`, `[error].join('')`, `error.name` fora de `console.*` e o objeto inteiro no log reprovam (medido).

**Fora do alcance, declarado (L7):** `web/src/app/api/**` (rotas do servidor: o mesmo verificador acusa 54 usos, o padrão de rota de comparar `error.message` do banco com texto conhecido e passar o erro a `safeErrorSummary` ou `handleMutationException`; a regra "lista fechada para a tela" não serve ao servidor; **não conferi** se outro guardrail cobre esse padrão); `web/src/lib/**`, inclusive `*.client.ts` (o `@qa` mediu 5 usos legítimos de módulo: `throw reason` e `isAbortError(reason)`; o corpo das funções de `lib` é o L2); `web/src/proxy.ts`, `web/src/types/**`, `web/src/content/**`.

### Critérios de aceitação novos (iteração 2)

Todos no arquivo `web/tests/unit/guardrails/erros-nos-componentes.test.ts`, salvo o AC24 (b). Os literais são escritos à mão. Os caracteres invisíveis aparecem sempre por escape do TypeScript (barra invertida, `u` e quatro dígitos hexadecimais).

20. **AC20 (alcance e varredura que não passa vazia):**
    (a) `scopeFiles()` (substitui `componentFiles()`) devolve, ordenados, os caminhos relativos a `web/` de todo arquivo sob `src/components`, `src/hooks` e `src/app`, exceto os que começam com `src/app/api/`; mínimos de arquivos `.ts`/`.tsx`: `src/components` ≥ 40, `src/app` ≥ 40, `src/hooks` ≥ 3 (hoje 62, 52, 3); a falha diz a pasta e o número achado.
    (b) A lista contém as âncoras `src/components/lab/AiResultReview.tsx`, `src/components/lab/LocalExtractionReview.tsx`, `src/components/lab/LaudoUploader.tsx`, `src/components/ferramentas/lab-free/FreeLabApp.tsx`, `src/components/marketing/home/home-data.ts`, `src/hooks/useFormErrorFeedback.ts`, `src/app/error.tsx` e `src/app/global-error.tsx`, e **nenhum** caminho que comece com `src/app/api/`.
    (c) `scanTree(files: string[], readSource: (file: string) => string): string[]` devolve os problemas de todos os arquivos: para `.ts`/`.tsx`, `errorUseProblems(file, readSource(file))`; para `.js`, `.jsx`, `.mjs`, `.cjs`, `.mts`, `.cts`, o problema `${file}: extensão de código não vigiada (.jsx); conserto: renomeie para .ts ou .tsx` (com a extensão achada), sem ler o arquivo; outras extensões, nada. O teste do AC8/AC10 passa a ser `scanTree(scopeFiles(), read)` com resultado **lista vazia**, mantendo as asserções que já tem.
    (d) **Plantio** (mata Q-G10, Q-G12 e Q-G13): com `files = scopeFiles()`, cada um dos três casos abaixo, rodado sozinho, faz `scanTree(files, (f) => (f === alvo ? plantado : read(f)))` devolver ao menos um problema que começa com `${alvo}:`: (i) `alvo` é o **último** elemento de `files` e `plantado` é `HOOK_SOURCE` (abaixo); (ii) `alvo` é `src/hooks/useFormErrorFeedback.ts` e `plantado` é `HOOK_SOURCE`; (iii) `alvo` é `src/app/error.tsx` e `plantado` é `mutate(read('src/app/error.tsx'), 'Ref: {error.digest}', 'Ref: {error.message}')`. E (iv) `scanTree([...files, 'src/components/x/Falso.jsx'], read)` devolve exatamente um problema, que começa com `src/components/x/Falso.jsx: extensão de código não vigiada`.

21. **AC21 (fronteiras de erro):**
    (a) **Classe:** em todo arquivo do alcance, método (`MethodDeclaration`) ou propriedade (`PropertyDeclaration`) chamado `getDerivedStateFromError` ou `componentDidCatch`: se é propriedade, o valor tem de ser função literal (senão reprova); o 1º parâmetro, se existir, é **variável de erro** (vale a lista U1 a U5 do AC8, nada mais); parâmetro desestruturado ou com `...` reprova.
    (b) **Next:** em arquivo do alcance cujo caminho casa `/^src\/app\/(?:.*\/)?(?:global-)?error\.tsx$/`, a declaração `export default function` tem de ter o 1º parâmetro desestruturado com o elemento `error` e **sem** elemento `...`; o nome local desse elemento é variável de erro, e nesse escopo, além de U1 a U5, só valem: (B1) `error.digest` (acesso direto, sem `?.`); (B2) `error.name` como valor de propriedade de objeto literal passado **diretamente** a `console.*`; (B3) `error` como elemento do array literal que é o **2º argumento** de `useEffect(`. B1 a B3 **não** valem em nenhum outro escopo. Sem essa função ou sem essa desestruturação, o verificador acusa `${file}: fronteira de erro do Next sem { error } desestruturado na função exportada por padrão` (falha fechado).
    (c) **Biblioteca:** `import` de `'react-error-boundary'` reprova (hoje ela não está em `web/package.json`; adotá-la exige story que crie a regra para `FallbackComponent` e `fallbackRender`).

22. **AC22 (burlas do TEST-RF27-03 fechadas):** em todo arquivo do alcance, reprovam, sem depender de nome de variável de erro: (a) o identificador `arguments` (fora de posição de nome de propriedade); (b) elemento de desestruturação cuja chave (ou nome, se abreviado) é `catch`, `then` ou `allSettled`; (c) `onStorageError` como chave de objeto literal (`onStorageError: f`, abreviada `{ onStorageError }` ou método); (d) `onStorageError` como membro (`.onStorageError` ou `['onStorageError']`). O atributo JSX, o parâmetro desestruturado, a assinatura de tipo e a chamada `onStorageError(error)` de `lab-free` seguem como no AC8 (o fonte real de `lab-free` passa; medido).

23. **AC23 (autotestes novos, letra a letra):** acrescentar **ao fim** de `evasions()` (todas têm de ser acusadas) e **ao fim** da lista de legítimos (nenhuma pode ser acusada) as entradas abaixo, com os auxiliares que o arquivo já tem (`read`, `mutate`, `photo`, `inExtract`) e as duas constantes novas. A contagem mínima de reescritas continua `>= 40` (passa de 74 para 101) e os nomes continuam únicos.

```ts
// Constantes novas (perto de PHOTO_ANCHOR)
const NEXT_ERROR = 'src/app/error.tsx'
const NEXT_GLOBAL_ERROR = 'src/app/global-error.tsx'
const HOOK_SOURCE = "'use client'\nimport { useState } from 'react'\nexport function useX() {\n  const [m, setM] = useState('')\n  async function run(f: () => Promise<void>) {\n    try { await f() } catch (e) { setM(e instanceof Error ? e.message : 'x') }\n  }\n  return { m, run }\n}\n"
const boundary = (body: string) => `'use client'\nimport { Component, type ReactNode } from 'react'\nexport class Fronteira extends Component<{ children: ReactNode }, { msg: string }> {\n  state = { msg: '' }\n${body}\n  render() { return this.state.msg ? <p>{this.state.msg}</p> : this.props.children }\n}\n`

// Dentro de evasions(): const err = read(NEXT_ERROR); const gerr = read(NEXT_GLOBAL_ERROR)
// Novas entradas de evasions() (todas acusadas)
['hook em src/hooks com e.message (TEST-RF27-01)', 'src/hooks/useErroX.ts', HOOK_SOURCE],
['getDerivedStateFromError com error.message', 'src/components/ui/Fronteira.tsx', boundary('  static getDerivedStateFromError(error: unknown) { return { msg: (error as Error).message } }')],
['componentDidCatch com console.error(error)', 'src/components/ui/Fronteira.tsx', boundary('  componentDidCatch(error: unknown) { console.error(error) }')],
['getDerivedStateFromError como propriedade', 'src/components/ui/Fronteira.tsx', boundary('  static getDerivedStateFromError = (error: unknown) => ({ msg: String(error) })')],
['getDerivedStateFromError desestruturado', 'src/components/ui/Fronteira.tsx', boundary('  static getDerivedStateFromError({ message }: Error) { return { msg: message } }')],
['FallbackComponent de react-error-boundary', 'src/components/ui/Queda.tsx', "import { ErrorBoundary } from 'react-error-boundary'\nexport function Q({ children }: { children: React.ReactNode }) { return <ErrorBoundary FallbackComponent={({ error }) => <p>{error.message}</p>}>{children}</ErrorBoundary> }\n"],
['error.tsx mostra error.message', NEXT_ERROR, mutate(err, 'Ref: {error.digest}', 'Ref: {error.message}')],
['error.tsx loga o objeto do erro', NEXT_ERROR, mutate(err, 'type: error.name,', 'type: error.name, error,')],
['global-error.tsx com String(error)', NEXT_GLOBAL_ERROR, mutate(gerr, 'Ref: {error.digest}', 'Ref: {String(error)}')],
['error.tsx sem desestruturar (props.error)', NEXT_ERROR, mutate(mutate(err, 'export default function GlobalError({\n  error,\n  reset,\n}: {', 'export default function GlobalError(props: {'), '}) {\n  useEffect', '}) {\n  const { error, reset } = props\n  useEffect')],
['error.tsx com ...resto', NEXT_ERROR, mutate(err, '  error,\n  reset,\n}: {', '  error,\n  ...resto\n}: {')],
['error.tsx com error.name fora de console', NEXT_ERROR, mutate(err, 'Ref: {error.digest}', 'Ref: {error.name}')],
["error.tsx com [error].join('')", NEXT_ERROR, mutate(err, 'Ref: {error.digest}', "Ref: {[error].join('')}")],
['error.tsx com useEffect e [String(error)]', NEXT_ERROR, mutate(err, '}, [error])', '}, [String(error)])')],
['x.digest fora de fronteira do Next', LOCAL_REVIEW, photo('setError(String(reason.digest))')],
['x.name em console sem instanceof fora de fronteira', LOCAL_REVIEW, photo("console.error('t', { type: reason.name }); setError(photoErrorMessage(reason))")],
['useEffect com [x] fora de fronteira', LOCAL_REVIEW, photo('useEffect(() => undefined, [reason]); setError(photoErrorMessage(reason))')],
["setError(x.name + ' ') (Q-G02)", LOCAL_REVIEW, photo("setError(reason.name + ' ')")],
['storageErrorCopy declarada em outro arquivo (Q-G07)', LOCAL_REVIEW, photo('function storageErrorCopy(e: unknown) { return String(e) }\n        setError(storageErrorCopy(reason))')],
['closure dentro do catch (Q-G16)', LOCAL_REVIEW, photo('setTimeout(() => setError(String(reason)))')],
['arguments[0] em .catch(function () {})', LOCAL_REVIEW, inExtract('void Promise.resolve().catch(function () { setError(String(arguments[0])) })')],
['const { catch: pegar } = p', LOCAL_REVIEW, inExtract('const p = Promise.resolve(); const { catch: pegar } = p; void pegar.call(p, (e: unknown) => setError(String(e)))')],
['const { then } = p', LOCAL_REVIEW, inExtract('const p = Promise.resolve(); const { then } = p; void then')],
['onStorageError por espalhamento de props', FREE_LAB_APP, mutate(app, 'onStorageError={handleStorageFailure}', '{...{ onStorageError: (e: unknown) => setStorageError(String(e)) }}')],
['onStorageError por createElement', FREE_LAB_APP, mutate(app, 'onStorageError={handleStorageFailure}', "{...{}}\n          key={String(createElement('i', { onStorageError: (e: unknown) => setStorageError(String(e)) }))}")],
['onStorageError abreviado em objeto', FREE_LAB_APP, mutate(app, 'onStorageError={handleStorageFailure}', '{...{ onStorageError }}')],
['onStorageError como membro', 'src/components/ferramentas/lab-free/FreePatientList.tsx', mutate(list, 'onStorageError(error)', 'void ({} as { onStorageError?: unknown }).onStorageError')],

// Novas entradas da lista de legítimos (nenhuma acusada)
['fonte real de error.tsx', 'src/app/error.tsx', read('src/app/error.tsx')],
['fonte real de global-error.tsx', 'src/app/global-error.tsx', read('src/app/global-error.tsx')],
['getDerivedStateFromError sem usar o erro', 'src/components/ui/Fronteira.tsx', boundary('  static getDerivedStateFromError() { return { msg: "Algo deu errado." } }')],
['componentDidCatch logando só o tipo', 'src/components/ui/Fronteira.tsx', boundary("  componentDidCatch(error: unknown) { console.error('t', { type: error instanceof Error ? error.name : 'UnknownError' }) }")],
```

`boundary` e `HOOK_SOURCE` ficam no nível do arquivo (o AC20 (d) usa `HOOK_SOURCE`). Se uma âncora de `mutate` não existir mais no fonte real, o `@dev` ajusta só a âncora e registra o desvio; a burla não muda.

24. **AC24 (nenhum caractere invisível literal; TEST-RF27-04):**
    (a) Em `web/tests/unit/ai-review-failure.test.ts`, só as linhas 100, 101, 102 e 142 mudam: cada caractere literal vira o escape do mesmo ponto de código (`'\u00A0'`, `'\u2003'`, `'\uFEFF'`; `'\u200B'`, `'\u200C'`, `'\u200D'`, `'\u2060'`, `'\u00AD'`, `'\u3164'`, `'\u2800'`), na mesma ordem. Nenhuma outra linha do arquivo muda (diff de 4 linhas). O `@dev` prova que os dois arrays têm os mesmos valores antes e depois (por exemplo, `JSON.stringify` dos pontos de código das duas versões, rodado em cópia) e registra a saída.
    (b) Teste novo no guardrail: `INVISIBLE = /[\u00A0\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180E\u2000-\u200F\u2028-\u202F\u205F-\u206F\u2800\u3000\u3164\uFEFF\uFFA0]/u` (escrito assim, por escape) não casa com nenhuma linha de: `tests/unit/ai-review-failure.test.ts`, `tests/unit/peso-controller-erros.test.ts`, `tests/unit/guardrails/erros-nos-componentes.test.ts`, `../docs/stories/REL-FIX-027.revisao-da-leitura-por-ia-texto-fixo-para-queda-de-conexao-e-guardrail-dos-componentes.md` e `../docs/qa/gates/REL-FIX-027-revisao-da-leitura-por-ia-texto-fixo-para-queda-de-conexao-e-guardrail-dos-componentes.yml` (caminhos relativos a `web/`); a falha diz arquivo, linha e o ponto de código (`U+XXXX`). Autoteste: `INVISIBLE` casa com cada um dos dez pontos `0x200B, 0x200C, 0x200D, 0x2060, 0x00AD, 0x3164, 0x2800, 0x00A0, 0x2003, 0xFEFF` (montados por `String.fromCodePoint`) e não casa com `'Não foi possível saber se a revisão foi registrada.'`. Hoje (medido pelo `@po`), o único desses arquivos com caractere da classe é `ai-review-failure.test.ts` (linhas 100 a 102 e 142); a story foi corrigida nesta decisão e o gate tem zero.

25. **AC25 (comentário de limites no teste):** logo depois do cabeçalho obrigatório (linhas 1 a 5, **sem edição**: `guardrails-sem-import.test.ts` confere), um bloco de comentário "Limites declarados (REL-FIX-027, decisão do `@po`, iteração 2)" com, em uma linha cada: **L1** prova por fonte, não por tela; **L2** o corpo das funções da lista (U5) e das classes controladas (U4) não é lido: `LaudoUserError` carrega o que `LaudoUploader.tsx` puser nela (hoje texto fixo, `photoErrorMessage(...)` ou o `error` do servidor; corpo de resposta do servidor é a B-73); **L3** só exceções são vigiadas: objeto de erro devolvido como dado (`{ error }` do Supabase, `useQuery`), eventos `error`/`unhandledrejection`, `window.onerror`, `onError` de componente de terceiro; **L4** ofuscação intencional (`globalThis['con' + 'sole']`, `eval`), atribuição de `onStorageError` por caminho que não seja objeto literal nem membro, e `AbortSignal.reason` (`controller.signal.reason` num `catch` sem parâmetro); **L5** falsos positivos aceitos (falham fechado): sombra de nome, `throw e`, auxiliar fora da lista (`isAbortError(e)`), `.catch(noop)`, `.then(ok, falha)`, `Promise.allSettled` só contando, `typeof v.then === 'function'` (INFO-RF27-01), e a dica "use uma função da lista" também nos motivos estruturais; **L6** fronteiras de erro: só as do AC21 (classe com `getDerivedStateFromError`/`componentDidCatch`, `error.tsx`/`global-error.tsx` do Next, `react-error-boundary` proibida); outra biblioteca de fronteira cai no L3; **L7** fora do alcance: `src/app/api/**`, `src/lib/**`, `src/proxy.ts`, `src/types/**`, `src/content/**`.

### Mutantes que a iteração 2 tem de matar

Cada um aplicado sozinho no arquivo do guardrail (cópia), restaurado no `finally`; morto = `node --test` do guardrail falha. Os do `@qa` com o texto de `qa-b65/mutantes-qa.py` (ajustado só se a linha mudar de forma); os N1 a N12 foram rodados pelo `@po` sobre `proto.ts` contra `burlas.ts`: todos mortos.

| Id | Mutante | Morto por |
|---|---|---|
| Q-G02 | U2 aceita qualquer operador binário | AC23 `setError(x.name + ' ')` |
| Q-G07 | `storageErrorCopy` aceita em qualquer arquivo | AC23 `storageErrorCopy` em outro arquivo |
| Q-G10 | varredura só de `.tsx` | AC20 (b) âncoras `.ts` e (d) (ii) |
| Q-G12 | varredura lê só o primeiro arquivo | AC20 (d) (i) a (iii) |
| Q-G16 | verificador não desce em função aninhada do escopo | AC23 closure no `catch`, `error.tsx` logando o objeto |
| Q-G03 | U2 aceita qualquer membro comparado com literal | **equivalente** (comparação só produz booleano), como no gate |
| N1 | B1 aceita qualquer membro de `error` na fronteira do Next | `error.message` em `error.tsx` |
| N2 | B2 aceita `error.name` em qualquer lugar | `error.name` fora de `console` |
| N3 | B3 aceita qualquer array literal | `[error].join('')` |
| N4 | B1 a B3 valem em todo escopo | `x.digest`, `x.name` em `console` sem `instanceof` e `useEffect` com `[x]` fora de fronteira |
| N5 | fronteira do Next não achada passa | `props.error` |
| N6 | sem a regra de `arguments` | `arguments[0]` |
| N7 | sem a regra de desestruturação de `catch`/`then` | `const { catch: pegar } = p` |
| N8 | sem a regra de chave `onStorageError` em objeto | espalhamento, `createElement`, abreviada |
| N9 | sem a regra de `onStorageError` como membro | `.onStorageError` |
| N10 | sem a regra de `react-error-boundary` | `FallbackComponent` |
| N11 | sem os métodos de fronteira de classe | `getDerivedStateFromError` com `error.message` |
| N12 | `...resto` aceito na fronteira do Next | `error.tsx` com `...resto` |
| N13 | alcance sem `src/app` | AC20 (b) e (d) (iii) |
| N14 | alcance sem `src/hooks` | AC20 (b) e (d) (ii) |
| N15 | alcance com `src/app/api` | AC20 (b) e o AC8/AC10 (54 acusações) |
| N16 | sem a regra de extensão | AC20 (d) (iv) |
| N17 | `INVISIBLE` sem um dos dez pontos (por exemplo, sem `\uFEFF`) | AC24 (b), autoteste |

N13 a N17 não foram rodados pelo `@po` (dependem do código do `@dev`); o `@dev` roda e registra todos.

### O que pode e o que não pode ser editado nos testes da iteração 1

- `web/tests/unit/guardrails/erros-nos-componentes.test.ts`: **pode** (1) trocar `componentFiles()` por `scopeFiles()` e acrescentar `scanTree` e as constantes do AC20; (2) no teste do AC8/AC10, usar `scanTree(scopeFiles(), read)` e acrescentar as asserções do AC20, **mantendo** o mínimo de 40 em `src/components`, as três âncoras de hoje e o `deepEqual(problems, [])`; (3) em `errorUseProblems`, só **acrescentar** regras (AC21, AC22) e o parâmetro de fronteira em `allowed`; U1 a U5, as regras estruturais de hoje, `ERROR_CONSUMERS`, as classes controladas e `FIX_HINT` **não** mudam; (4) acrescentar entradas **ao fim** de `evasions()` e da lista de legítimos, sem mudar nem tirar nenhuma; (5) acrescentar testes novos (AC20 (d), AC24 (b)) e o comentário de limites (AC25). **Não pode:** mudar o cabeçalho das linhas 1 a 5, os testes de AC6/AC19, AC6/AC17, AC7, AC12, AC13, a mensagem de falha (teste do AC8) e os tratadores de `FreeLabApp.tsx` (AC8 iii).
- `web/tests/unit/ai-review-failure.test.ts`: **só** as linhas 100, 101, 102 e 142 (AC24 (a)).
- Nenhum outro teste. **Nenhum arquivo de `web/src/`.** Isto amplia, para esta iteração, a regra do AC14 ("a única linha alterada em teste existente é a âncora do AC12"), com as autorizações acima e nada mais.

### Tarefas do `@dev` (iteração 2, ordem TDD)

- [x] 1. Contagens de antes na cabeça `4dadaa4` (ou na que receber): testes executados, `test(` e `assert.` de `erros-nos-componentes.test.ts` e de `ai-review-failure.test.ts`; `npm test` total.
- [x] 2. **Vermelho:** escrever AC23 (entradas novas), AC20 (`scopeFiles`, `scanTree`, âncoras, plantio, `.jsx`) e AC24 (b), sem mudar o verificador; rodar o guardrail e registrar. Têm de falhar: o AC11 (burlas) pelas entradas que a cabeça não acusa (as 11 do gate que passam sem declaração e as novas de fronteira, `arguments`, desestruturação e `onStorageError`); o AC20 pela extensão `.jsx` (iv); o AC24 (b) em `ai-review-failure.test.ts` (linhas 100 a 102 e 142). Q-G02, Q-G07 e Q-G16 já são acusadas na cabeça (servem para matar mutante): registrar que passam.
- [x] 3. **Verde do verificador:** regras do AC21 e AC22, extensão do AC20 (c); rodar e registrar.
- [x] 4. **AC24 (a):** escapes nas quatro linhas de `ai-review-failure.test.ts`; prova de valores iguais; o AC24 (b) fica verde.
- [x] 5. Comentário de limites (AC25).
- [x] 6. Mutantes Q-G02, Q-G07, Q-G10, Q-G12, Q-G16 e N1 a N17, um por vez, restaurados; Q-G03 equivalente; registrar.
- [x] 7. Gate local da raiz: `npm run lint` (sem aviso novo), `npm run typecheck`, `npm test` (com "Piso de cobertura: OK."); contagens de depois; `git diff --name-only 4dadaa4..HEAD` só com os dois testes e a story; File List, Dev Agent Record ("Iteração 2"), Change Log; Status Ready for Review.

**Estimativa da iteração:** 0,15 d (palpite, não medido).

### Arquivos que o `@dev` toca

`web/tests/unit/guardrails/erros-nos-componentes.test.ts`, `web/tests/unit/ai-review-failure.test.ts` (só as quatro linhas) e esta story (Dev Agent Record, File List, Change Log, Status). Nada mais.

### Texto final para o plano

**Linha B-76: deixa de existir.** O `closure_proposals.b_76` do gate da iteração 1 **não** deve ser aplicado: TEST-RF27-01 a 04 são fechados ou declarados nesta iteração; UX-RF27-01 e INFO-RF27-01 estão decididos acima.

**`closure_proposals.b_65_implementada`, ajustado** (o orquestrador preenche os campos entre `<>` com o gate da iteração 2; 6 colunas, 7 barras):

| B-65 | **Implementada em 2026-12-07, aguardando CI do PR e merge** (story `REL-FIX-027`, GO 9/10 do `@po`; gate do `@qa` <veredito da iteração 2> na iteração 2, depois do CONCERNS não bloqueante da iteração 1, cujos achados de teste o `@po` fechou ou declarou antes do PR: alcance do guardrail ampliado a `web/src/hooks/**` e a `web/src/app/**` menos `web/src/app/api/**`, fronteiras de erro vigiadas (`getDerivedStateFromError`, `componentDidCatch`, `error.tsx` e `global-error.tsx` do Next), cinco mutantes vivos mortos, burlas artificiais fechadas ou declaradas, caracteres invisíveis por escape; `npm test` <total>/<total>, piso de cobertura OK, `ai-review-failure.ts` 100%). Revisão da leitura por IA (`web/src/components/lab/AiResultReview.tsx`): queda de conexão ou exceção ao confirmar mostra "Não foi possível saber se a revisão foi registrada. Os valores continuam na tela. Verifique a conexão e confirme de novo: a revisão não será registrada duas vezes." e ao descartar "Não foi possível saber se a leitura foi descartada. Verifique a conexão e rejeite de novo.", nunca `reason.message`; o texto do servidor segue letra a letra por `AiReviewResponseError`; `error` vazio, só espaços ou não texto usa a reserva de hoje (caracteres invisíveis voltam como vieram, INFO-RF23-01 decidido); o alerta aparece também no laudo sem valores lidos; descarte repetido com teste de handler novo (`already_rejected`). Funções puras em `web/src/lib/lab/ai-review-failure.ts`. Junto: `web/src/components/lab/ManualExamForm.tsx` com texto fixo no `catch` ("Não foi possível saber se o lançamento foi salvo. Confira a planilha evolutiva antes de lançar de novo."), `web/src/components/ferramentas/ControlePesoTool.tsx` por `RegistroPesoError` de `web/src/lib/peso-controller.ts` (mesmos textos e condições) e `web/src/components/auth/LoginForm.tsx` logando só o tipo do erro; guardrail por AST `web/tests/unit/guardrails/erros-nos-componentes.test.ts` com lista fechada de usos da variável de erro em `web/src/components/**`, `web/src/hooks/**` e `web/src/app/**` menos `web/src/app/api/**` (zero ocorrências; limites declarados no próprio teste; fecha o `console.error(reason)` do ramo da foto, TEST-RF23-02). Sem prova em navegador (COND-RF27-02, com o dono, junto da A-09) | `@sm` `@po` `@dev` `@qa` | B-60 | 0,5 d (mais 0,15 d da iteração 2) | Teste que falha antes e passa depois: queda de conexão ao confirmar e ao descartar mostra o texto fixo e nunca `reason.message`, também no laudo sem valores; texto do servidor segue letra a letra; `error` vazio, só espaços ou não string usa a reserva; guardrail sem nenhuma ocorrência em `web/src/components/**`, `web/src/hooks/**` e `web/src/app/**` menos `web/src/app/api/**`, com pelo menos 40 reescritas caindo e sem falso positivo no código de hoje; nada de PII nem do motivo do erro em log; `lint`, `typecheck` e `test` verdes |

**`closure_proposals.closure_rel_fix_027.texto`, campo `residual`:** trocar "Na B-76: TEST-RF27-01 a 04 do guardrail geral." por "TEST-RF27-01 a 04 fechados ou declarados na iteração 2 da REL-FIX-027 (sem linha nova no plano)." O resto do bloco fica igual. Nas `next_steps` do gate, a linha "B-76" deixa de valer (o `@qa` ajusta no gate da iteração 2).

### Observação fora de escopo (não vira linha)

A varredura de caracteres invisíveis achou literais também em testes **de outras stories**: `web/tests/unit/mensagens-de-erro-compartilhadas.test.ts:169` (U+200B e U+FEFF), `web/tests/unit/db-types-generation.test.ts:25` e `:31` (U+FEFF), `web/tests/unit/api-handlers-lab.test.ts:560` (U+FEFF) e `web/tests/e2e/upload-ia.spec.ts:88-89` (U+00AD). **Não li** se são entradas de teste intencionais. Ficam fora desta story (nenhum teste de outra story é editado); o orquestrador decide se abre item.

### Não conferido nesta iteração

- A implementação (só o `@dev`); `lint`, `typecheck` e `npm test` não rodados pelo `@po` (nenhum arquivo da árvore mudou além desta story).
- N13 a N17 (dependem do código do `@dev`); as regras foram medidas no protótipo do `@po`, não no arquivo final.
- Quais respostas não JSON `/api/laudos/[id]/review` e `/review/reject` podem dar (base da decisão de UX-RF27-01, que não depende disso para a segurança da repetição).
- Se outro guardrail cobre o padrão de erro das rotas em `web/src/app/api/**`.
- Navegador, pgTAP e CI (como na iteração 1).

## Pendências registradas

- **B-73 (nova, D10):** `error` vazio do servidor no lançamento manual e na reserva do envio de laudo (texto da linha em "Texto proposto para o plano").
- **B-75 (nova, achado do `@po`):** no controle de peso, excluir um registro com o navegador recusando gravar lança sem `try` (`ControlePesoTool.tsx:265-269`, `handleDeletar`; `deletarPeso` → `escreverStorage`, `peso-controller.ts:97-101`): a exclusão falha sem aviso. Lido, não visto em navegador.
- **B-67 (existente):** reduzir pelo que esta story fecha (nota em "Texto proposto para o plano").
- **Prova em navegador (junto da A-09 e da COND-RF23-02):** queda de conexão real ao confirmar e ao descartar (com e sem valores lidos), texto novo, valores na tela, botões habilitados, repetição fechando a revisão. Não provado aqui.

## Perguntas para o dono

1. **Os textos novos da revisão da leitura por IA estão claros para quem atende na clínica?** Quando a internet cai na hora de confirmar, a tela vai dizer: "Não foi possível saber se a revisão foi registrada. Os valores continuam na tela. Verifique a conexão e confirme de novo: a revisão não será registrada duas vezes." Na hora de rejeitar: "Não foi possível saber se a leitura foi descartada. Verifique a conexão e rejeite de novo." E no lançamento manual, num caso raro: "Não foi possível saber se o lançamento foi salvo. Confira a planilha evolutiva antes de lançar de novo." **Até o senhor responder, valem estes textos**; a story não espera a resposta. Se quiser outra redação, ela pode mudar desde que não diga "nada foi gravado" (o sistema não tem como saber).

## Fora de escopo

- **B-67** (pendências low do guardrail da `REL-FIX-023`, `leitura-local-erros.test.ts`): esta story não edita o arquivo; o que ela fecha está na D4 (fronteira) e na nota para o plano.
- **B-64** (acentos do texto do WhatsApp em `LaudoUploader.tsx:40-42`): sem relação.
- **B-73** (`error` vazio no lançamento manual e na reserva do envio de laudo, D10) e **B-75** (exclusão no controle de peso sem aviso quando o navegador recusa gravar): linhas novas, fora desta story.
- Tempo limite ou `AbortController` no `fetch` de `AiResultReview.tsx` (hoje o envio não tem; só o navegador encerra); trocar o cliente HTTP.
- Mudar textos de rota (`review`, `review/reject`), `mapConfirmReviewError`, `mapRejectReviewError`, a RPC, o limite de taxa ou o `window.confirm`.
- `web/src/app/**` (`error.tsx:22`, `global-error.tsx:15`, `RecoverForm.tsx:54-66`: `console.*`/`.message` fora de `web/src/components/**`; só vistos por `grep`): o guardrail vale só para `web/src/components/**`, como pede a linha B-65. **Iteração 2:** o alcance passa a incluir `web/src/hooks/**` e `web/src/app/**` menos `web/src/app/api/**` (AC20), sem mudar código de `web/src/app/**`.
- `LaudoUploader.tsx` (nenhuma edição; `LaudoUserError` está na lista de classes controladas); `LocalExtractionReview.tsx` (nenhuma edição; coberto pelo guardrail novo); `handleDeletar` do controle de peso (B-75).
- Qualquer coisa de autorização, tenancy, RLS, migrations, `supabase/`, cron, CI, E2E, `web/tests/coverage-floor.json`, cálculo de ferramenta; auditar produção (invariante 6).

## Não conferido

- **Nada foi visto em navegador:** o texto exato que cada navegador mostra hoje na queda de conexão (a story supõe `TypeError` por especificação do `fetch`, sem prova aqui); os textos novos na tela; o botão de confirmar habilitado depois do aviso; a repetição fechando a revisão; o descarte sem valores lidos sem aviso (AC19, só por leitura).
- `npm test` inteiro, `npm run lint` e `npm run typecheck` da raiz, CI, CodeRabbit: **não rodados** pelo `@sm` nem pelo `@po`. O `@po` rodou, em cópia, quatro arquivos de teste (109/109 verdes), a sonda do AC18 (verde) e `eslint` sobre `web/` com a mudança do `ManualExamForm` (0 erros, 1 aviso). O protótipo do guardrail é do `@po`, não é o teste final; o `@dev` escreve o seu.
- **pgTAP não rodado**: `laudo_ia_flow_behavior_test.sql:371`, `:373-386`, `:1053` e `:1055-1060` foram lidos, não executados.
- Se alguma resposta real do servidor traz `error` vazio, só espaços ou invisíveis: pelas rotas lidas, não; produção não consultada.
- Que `resetForm`, `router.refresh` ou `crypto.randomUUID` (`ManualExamForm.tsx:199-204`, `lab-submission.ts:109`) possam lançar na prática.
- Se há outra branch aberta que toque `AiResultReview.tsx`, `ManualExamForm.tsx`, `ControlePesoTool.tsx`, `peso-controller.ts`, `LoginForm.tsx`, `api-handlers-laudos.test.ts`, `manual-entry-input.test.ts` ou `lancamento-manual-mensagem-erro.test.ts` (não comparei branches).
- Os números de linha valem para `5d72932`; o `@dev` confere de novo antes de editar.

## Invariantes respeitados

1. Sem PII em log, evento ou relatório: os textos fixos não interpolam nada (nem id de laudo, nem nome de arquivo, nem texto do erro); nenhum `console.*` novo; `LoginForm.tsx:92` deixa de logar o objeto do erro (D6). 2. Nenhuma mudança de autorização, tenancy, RLS ou cliente de serviço; nenhuma rota, `status` nem `code` tocados. 3. Migrations intocadas (a RPC só é lida). 4. Invariante 5: o controle de peso é ferramenta "Liberada" na homologação; só a classe do erro e o `catch` mudam, sem cálculo, validação nem texto (D5). 5. Nada em produção (invariante 6). 6. Nenhum teste existente removido, pulado ou afrouxado; uma âncora de uma linha autorizada (AC12).

## Dev Agent Record (Dex, `@dev`, 2026-12-07, `local/b65` sobre `5d72932`)

**Modo:** YOLO. **Commits:** `56d2817` e `a357d71` (testes, vermelho), `89b81ea` e `efb5c92` (correção, verde), `8096979` (reforço do guardrail contra mutantes vivos), e o commit desta atualização da story. Evidências fora da árvore em `/tmp/claude-0/s/414586641564/scratchpad/dev-b65/` (logs `test-antes.log`, `vermelho-*.log`, `verde-*.log`, `gate-*.log`, `mutantes.py`, `mutantes-run1.txt`, `mutantes-run2.txt`, `logs/`).

### Contagens

| Medida | Antes (`5d72932`) | Depois |
|---|---:|---|
| `npm test` (total) | 1492 (1492 pass, 0 fail) | 1519 (1519 pass, 0 fail) |
| `manual-entry-input.test.ts` | 13 | 14 (+1 `test(` ao fim, AC12) |
| `api-handlers-laudos.test.ts` | 50 | 51 (+1 `test(` ao fim, AC18) |
| `lancamento-manual-mensagem-erro.test.ts` | 41 | 41 (só a âncora de `:272`, diff de uma linha) |
| `rotas-e-autorizacao.test.ts` (A1 sem edição) | 30 | 30 |
| `leitura-local-erros.test.ts` (sem edição) | 10 | 10 |
| `guardrails-sem-import.test.ts` (sem edição) | 3 | 3 |
| `clinical-homologation-gates.test.ts` / `production-safety.test.ts` (sem edição) | 4 / 26 | 4 / 26 |
| Novos: `ai-review-failure.test.ts` / `peso-controller-erros.test.ts` / `guardrails/erros-nos-componentes.test.ts` | não existiam | 7 / 6 / 12 |

### Vermelho (contra o código da base, AC15)

- `erros-nos-componentes.test.ts`: 8 de 12 falham. O AC8/AC10 sobre os 62 arquivos de `web/src/components/**` acusa **exatamente** os cinco pontos e nada mais (`LaudoUploader.tsx:417` não aparece):
  `LoginForm.tsx:92` (`console.error('Google OAuth error:', err)`), `ControlePesoTool.tsx:259` (`error.message`), `AiResultReview.tsx:77` e `:106` (`reason.message`), `ManualExamForm.tsx:206` (`error.message`). Falham também AC6/AC19, AC6/AC17, AC7, AC8 (U4: `RegistroPesoError` ausente), AC12 e as duas partes do AC13. Passam na base (esperado): as 4 de autoteste do verificador (burlas, legítimas, mensagem de falha, tratadores de `FreeLabApp`).
- `ai-review-failure.test.ts`: o módulo não existia (`ERR_MODULE_NOT_FOUND`, 1 falha). Para mostrar o motivo pedido pelo AC15, rodei também contra um stub fora da árvore que copia a expressão de hoje (`stub-hoje-ai-review-failure.ts`: `reason instanceof Error ? reason.message : reserva` e `body?.error ?? reserva`): 4 de 7 falham; AC1 mostra `SENTINELA_INTERNA_rede` no lugar do texto fixo; AC4 devolve `''` (o alerta sumiria); AC2 e AC5 falham pelo mesmo motivo. AC3, invisíveis e "ações não se misturam" passam no stub (o texto do servidor já seguia letra a letra).
- `peso-controller-erros.test.ts`: 5 de 6 falham com "RegistroPesoError não exportada"; a asserção do texto vem **antes** e passa na base, o que prova que os cinco textos não mudaram.
- `manual-entry-input.test.ts`: o `test(` novo falha (constante ausente); os 13 de antes passam. `lancamento-manual-mensagem-erro.test.ts`: o teste da âncora falha na base (`} catch {` não existia), os outros 40 passam.
- `api-handlers-laudos.test.ts`: o AC18 passa na base (caracterização da rota, como previsto pela story).

### Verde

Todos os arquivos acima verdes depois de `89b81ea` e `efb5c92`, sem editar teste. `ai-review-failure.ts` com 100% de linhas, branches e funções.

### Mutantes (AC17), um por vez, com restauração (`python3 -I mutantes.py`)

93 mutantes, **93 mortos** na rodada final, 0 vivos, 0 equivalentes; árvore limpa depois (`git status` vazio). Cobertura das M1 a M45 da story, cada uma com uma ou mais variantes no arquivo real: M1 (a, b), M2, M3, M4 (a a e), M5 (a a c), M6 (a, b), M7 a M15, M16 a M27 (M25 a/b, M26 a/b, M27 a/b), M28 a M30 (em `LocalExtractionReview.tsx`), M31, M32 (a `ControlePesoTool`, b `LoginForm`), M33 (a caminho errado, b 39 arquivos), M34 (a construtor global, b classe sem `extends Error`, c origem fora), M35 (a `.name` fora de `console`, b `console.*` aceito), M36 (a `'use client'`, b `console.log`, c `fetch`), M37, M38 (a isenção some, b isenção cobre `new LaudoUserError(x.message)`), M39, M40 (a outra origem, b alias, c sombra), M41 (a, b, c), M42 (a `.then` com 2 args, b `.catch(setError)`, c chave computada, d `allSettled`), M43 (a 409 antes da RPC, b `ok:false` em `already_rejected`, na rota real), M44, M45 (a a d). As variantes em memória do componente (25) e do módulo (7) também estão no próprio guardrail. **Próprios (18):** O1 `trim().length > 1`; O2 sem `name` na classe; O3 corpo texto devolvido; O4 alerta antes do aviso no ramo sem valores; O5 alertas com marcação diferente; O6 `.catch((e) => e)` no `response.json()`; O7 sem `name` em `RegistroPesoError`; O8 erro interno `:81` virando `RegistroPesoError`; O9 reserva do `ControlePesoTool` alterada; O10 guarda de produção do login removida; O11 texto do login alterado; O12 U2 aceita comparação com não literal; O13 propriedade abreviada `{ x }` tratada como nome; O14 `?.` aceito em U2; O15 texto da D7 alterado; O16 sem `body !== null`; O17 `x` à direita de `instanceof`; O18 U4 aceita qualquer classe.
**Vivos na primeira rodada e reforçados em `8096979`:** M40b (nome da lista como alias de outra exportação do módulo certo), M40c (sombra declarada antes do import), O14 (`x?.name === 'AbortError'`) e O17 (`Object instanceof x`): quatro reescritas novas no autoteste do AC11; os quatro morrem.

### Guardrail

`web/tests/unit/guardrails/erros-nos-componentes.test.ts`: verificador da lista fechada U1 a U5 sobre os 62 arquivos (falha com menos de 40), 74 reescritas nomeadas em memória (todas acusadas; incluem as 46 pedidas no AC11), 8 formas legítimas (nenhuma acusada), mensagem com arquivo, linha e conserto, AC6 (a) a (i) e AC19 por AST com 25 mutações em memória, AC7, e as partes por AST de AC12 e AC13. Depois das mudanças: **zero ocorrências**, sem isenção fora da story. O cabeçalho é o de `guardrails-sem-import.test.ts`; só importa `node:*` e `typescript`.

### Gate local (da raiz do worktree)

- `npm run lint`: 0 erros, 0 avisos (nenhum aviso novo).
- `npm run typecheck`: verde.
- `npm test`: 1519/1519; `src/lib/**` linhas 94.62% (piso 93%), branches 94.07% (92%), funções 94.62% (92%); `src/app/api/**` 93.92% (91%), 91.65% (84%), 95.12% (94%); **"Piso de cobertura: OK."** (antes: `src/lib/**` 94.35/94.00/94.32; `src/app/api/**` 93.92/91.67/95.12).
- `npm run check:migrations`: PASS (45 arquivos ativos).

### Desvios e observações

1. **Vermelho do AC1 a AC5 em dois passos** (módulo ausente e stub fora da árvore que copia a expressão de hoje), porque a função pura não existia na base; o stub nunca entrou na árvore.
2. **Imports nos testes existentes:** para manter `manual-entry-input.test.ts` só com o `test(` acrescentado ao fim, a constante é importada por `import()` dentro do próprio teste (nenhuma linha antiga mudou). `peso-controller-erros.test.ts` usa `import * as peso` para que a ausência da classe falhe por teste, com o texto conferido antes.
3. **Verificador mais estrito que o protótipo do `@po`, sem falso positivo hoje:** reprova também `.catch`/`.then` acessados sem chamada direta; `storageErrorCopy` só vale em `FreeLabApp.tsx`, `onStorageError` só em `ferramentas/lab-free/` e `LaudoUserError` só em `LaudoUploader.tsx` (falha fechado).
4. **AC18:** "não loga nada" foi provado com `assertLogsClean()` (como pede o AC), que confere a sentinela; não exigi lista de logs vazia.
5. **Cobertura de `src/app/api/**` (branches 91.67% → 91.65%):** vem de `review/reject/route.ts` (96.55% → 96.43%): o teste novo percorre um caminho a mais e o V8 passa a contar um branch a mais; linhas iguais, nenhum código da rota mudou. **Tabela do terminal:** `src/lib/lab-free/storage.ts` apareceu com 79.55% de linhas numa rodada e 64.71% em outras duas, com o mesmo código (arquivo não tocado); o piso, que lê `coverage/lcov.info`, deu o mesmo número nas três (94.62%). Parece variação da junção de cobertura do Node entre processos; não investigado além disso.
6. Nenhuma mudança de AC, escopo ou título.

### Não conferido

- Navegador: queda de conexão real ao confirmar e ao descartar (com e sem valores lidos), texto novo na tela, valores e botões habilitados depois do aviso, repetição fechando a revisão; o texto exato de cada navegador. Nada disso foi visto.
- pgTAP (`laudo_ia_flow_behavior_test.sql:371`, `:1053`), CI, E2E e CodeRabbit (o comando do skill aponta para WSL, que não existe neste ambiente): não rodados.
- Se `resetForm`, `router.refresh` ou `crypto.randomUUID` lançam na prática (o texto da D7 é verdadeiro nos dois casos).
- Outras branches abertas que toquem os mesmos arquivos: não comparei.

### Iteração 2 (Dex, `@dev`, 2026-12-07, `local/b65` sobre `5a4084b`)

**Modo:** YOLO. **Commits:** `d4c2dfd` (vermelho), `e5f9632` (verde), `e17cda8` (reforço contra mutantes vivos do `@dev`) e o commit desta atualização da story. Evidências fora da árvore em `/tmp/claude-0/s/414586641564/scratchpad/dev-b65-it2/` (`contagens-antes.txt`, `contagens-depois.txt`, `test-antes.log`, `vermelho-guardrail.log`, `vermelho-burlas-por-entrada.txt`, `verde-guardrail.log`, `prova-ac24a.txt`, `mutantes.py`, `mutantes-run1.txt`, `mutantes-run2.txt`, `logs/`, `gate-*.log`). Nenhum arquivo de `web/src/` mudou: `git diff 056b42d..HEAD --stat -- web/src` vazio.

**Contagens**

| Medida | Antes (`5a4084b`) | Depois |
|---|---:|---:|
| `npm test` (total) | 1519 (1519 pass, 0 fail) | 1523 (1523 pass, 0 fail) |
| `erros-nos-componentes.test.ts`: `test(` / `assert.` | 12 / 41 | 16 / 53 |
| `ai-review-failure.test.ts`: `test(` / `assert.` | 7 / 34 | 7 / 34 (só as linhas 100, 101, 102 e 142) |
| Reescritas em `evasions()` / formas legítimas | 74 / 8 | 106 / 12 (27 + 4 do AC23; 5 de reforço) |

Testes novos no guardrail: AC20 (d) plantio, AC20 (d) (iv) `.jsx`, AC24 (b) varredura e AC24 (b) autoteste. Nenhum teste removido, pulado ou afrouxado; as linhas removidas do guardrail (8) são só as autorizadas: `componentFiles()` trocada por `scopeFiles()`, a varredura do AC8/AC10 por `scanTree(scopeFiles(), read)` (o mínimo de 40 em `src/components`, as três âncoras de hoje e o `deepEqual(problems, [])` ficam) e a assinatura e a chamada de `allowed` com o parâmetro de fronteira.

**Vermelho** (`d4c2dfd`, verificador da iteração 1): 4 de 16 testes falham. AC11: 20 das 101 reescritas passam sem acusação (as 4 de classe, `react-error-boundary`, as 8 de `error.tsx`/`global-error.tsx`, `arguments[0]`, as 2 de desestruturação e as 4 de `onStorageError`); as outras 81 são acusadas, inclusive Q-G02, Q-G07, Q-G16, o hook em `src/hooks`, `x.digest`, `x.name` em `console` sem `instanceof` e `useEffect` com `[x]` fora de fronteira (lista por entrada em `vermelho-burlas-por-entrada.txt`). AC20 (d): falha o (iii) (`error.tsx` com `error.message` não acusado); (i) e (ii) passam. AC20 (d) (iv): nenhum problema para `.jsx`. AC24 (b): `ai-review-failure.test.ts:100` U+00A0, `:101` U+2003, `:102` U+FEFF e `:142` (sete pontos). Passam (esperado): AC8/AC10 com o alcance novo (zero acusações), as formas legítimas novas e o autoteste de `INVISIBLE`.

**Verde** (`e5f9632`): 16/16 no guardrail. Verificador ampliado só por acréscimo: AC21 (a) métodos e propriedades `getDerivedStateFromError`/`componentDidCatch`, (b) fronteira do Next com B1 a B3 só no escopo do `{ error }` desestruturado da função exportada por padrão (falha fechado com a mensagem do AC21 b), (c) `import` de `react-error-boundary`; AC22 (a) a (d); AC20 (c) extensões `.js`, `.jsx`, `.mjs`, `.cjs`, `.mts`, `.cts` reprovam sem leitura. Zero acusações no alcance (`src/components` 62, `src/app` 52 e `src/hooks` 3 arquivos `.ts`/`.tsx`), sem lista de exceção nova. AC24 (a): escapes nas quatro linhas; prova em cópia (`prova-ac24a.txt`): os pontos de código das strings das linhas 100 a 102 e 142 são iguais antes e depois (`IGUAIS`). AC25: bloco de limites L1 a L7 logo depois das linhas 1 a 5 (sem edição; `guardrails-sem-import.test.ts` verde).

**Mutantes** (`python3 -I mutantes.py`, um por vez sobre cópia `git archive HEAD`, restaurados no `finally`; morto = `node --test` do guardrail falha): 50 rodados.
- Da decisão: Q-G02, Q-G07, Q-G10, Q-G12, Q-G16 e N1 a N17 (com N13 a N17), mais Q-G13: **todos mortos**. Q-G03: **vivo, equivalente** (comparação só produz booleano), como no gate.
- Próprios no código novo (14): P1 regex do Next sem `global-`; P2 B1 aceita `?.`; P3 B2 sem exigir `console.*`; P4 B3 em qualquer chamada; P5 propriedade de fronteira sem função literal aceita; P6 `onStorageError` como membro só por ponto; P7 chave abreviada aceita; P8 `.jsx` fora da lista; P9 `componentDidCatch` fora; P10 parâmetro desestruturado aceito; P11 `then` fora de `PROMISE_MEMBERS`; P12 escopo do Next sem `boundary`; P13 mensagem do invisível sem linha; P14 só `.tsx` lido. Primeira rodada: P2 a P6 **vivos**; reforçados em `e17cda8` com cinco reescritas ao fim de `evasions()`; segunda rodada: os 14 mortos. (Na primeira rodada o texto do P4 quebrava a sintaxe; foi reescrito e rodado de novo na segunda.)
- Amostra da iteração 1 no guardrail (12, textos do `@qa`): Q-G01, Q-G04, Q-G05, Q-G06, Q-G08, Q-G09, Q-G11, Q-G14, Q-G15, Q-G17, Q-G18, Q-G19: **todos mortos**.
- Total da rodada final: 49 mortos, 1 equivalente (Q-G03), 0 vivos. Cópia restaurada e árvore limpa.

**Gate local (da raiz do worktree, cabeça `e17cda8`):** `npm run lint` 0 erros, 0 avisos; `npm run typecheck` verde; `npm test` 1523/1523, `src/lib/**` 94.62/94.07/94.62 (pisos 93/92/92), `src/app/api/**` 93.92/91.65/95.12 (91/84/94), **"Piso de cobertura: OK."** (iguais aos de antes); `npm run check:migrations` PASS (45 arquivos ativos). `git diff --name-only 4dadaa4..HEAD`: os dois testes e esta story.

**Desvios e observações**
1. **Cinco reescritas além das 27 do AC23** (reforço de mutante vivo, regra da story; item (4) das edições autorizadas): a contagem passa de 74 para 106, não 101.
2. **AC20 (d) em dois testes** (plantio (i) a (iii) e o (iv) da extensão), para o vermelho mostrar cada falha; asserções como na decisão.
3. **Verificador um pouco mais estrito que o protótipo do `@po`, sem falso positivo hoje:** nome de membro/chave lido também como texto (`'onStorageError'`, `['onStorageError']`); chave `onStorageError` também em `get`/`set` de objeto literal; a fronteira do Next exige `export` **e** `default`.
4. Nenhuma âncora de `mutate` do AC23 precisou de ajuste.
5. Escapes escritos por script com o ponto de código montado por número; nenhum caractere invisível literal nos arquivos tocados (conferido pelo próprio AC24 b e por `invis.py`).

**Não conferido**
- Navegador, pgTAP, CI, E2E e CodeRabbit (o comando do skill aponta para WSL, que não existe aqui): não rodados.
- Se outro guardrail cobre o padrão de erro de `web/src/app/api/**` (L7): não li.
- Caracteres invisíveis literais em testes de outras stories (observação fora de escopo do `@po`): não tocados nem lidos.
- O diagnóstico do SYNAPSE e o `checklist-runner` anexados ao pedido não foram rodados (fora da missão).

## File List (prevista, ajustada pelo `@po`)

| Arquivo | Mudança |
|---|---|
| `docs/stories/REL-FIX-027.revisao-da-leitura-por-ia-texto-fixo-para-queda-de-conexao-e-guardrail-dos-componentes.md` | Esta story |
| `web/src/lib/lab/ai-review-failure.ts` | (`@dev`) novo: ações, reservas, textos fixos, `AiReviewResponseError`, `aiReviewResponseMessage`, `aiReviewFailureMessage` |
| `web/src/components/lab/AiResultReview.tsx` | (`@dev`) os dois `throw`, os dois `catch`, o import e o alerta no ramo sem valores (AC19) |
| `web/src/components/lab/ManualExamForm.tsx` | (`@dev`) só o `catch` de `:205-206` (`} catch {` e a constante) |
| `web/src/lib/lab/manual-entry-input.ts` | (`@dev`) a constante do texto da D7 |
| `web/src/lib/peso-controller.ts` | (`@dev`) `RegistroPesoError` nos cinco pontos |
| `web/src/components/ferramentas/ControlePesoTool.tsx` | (`@dev`) o import e o `catch` de `:256-261` |
| `web/src/components/auth/LoginForm.tsx` | (`@dev`) só o `console.error` de `:92` |
| `web/tests/unit/ai-review-failure.test.ts` (novo) | (`@dev`) AC1 a AC5 |
| `web/tests/unit/guardrails/erros-nos-componentes.test.ts` (novo) | (`@dev`) AC6 a AC11, AC19 e as partes por AST de AC12 e AC13 |
| `web/tests/unit/peso-controller-erros.test.ts` (novo) | (`@dev`) AC13 |
| `web/tests/unit/manual-entry-input.test.ts` | (`@dev`) `test(` novo ao fim (AC12) |
| `web/tests/unit/api-handlers-laudos.test.ts` | (`@dev`) `test(` novo ao fim (AC18) |
| `web/tests/unit/lancamento-manual-mensagem-erro.test.ts` | (`@dev`) **só** a âncora de `:272` (AC12) |
| `docs/plano-conclusao-2026-12.md` | (orquestrador/`@devops`, depois do merge) linha B-65, nota na B-67, linhas B-73 e B-75 (texto abaixo; B-65 ajustada e B-76 removida pela iteração 2) |

**Iteração 2 (prevista pelo `@po`):** `web/tests/unit/guardrails/erros-nos-componentes.test.ts` (AC20 a AC25, com as edições autorizadas) e `web/tests/unit/ai-review-failure.test.ts` (só as linhas 100, 101, 102 e 142, AC24 (a)), além desta story. Nenhum arquivo de `web/src/`.

**File List real (`@dev`, `git diff --name-only 5d72932..HEAD`):** exatamente os 14 arquivos da tabela acima, menos `docs/plano-conclusao-2026-12.md` (fica para o orquestrador/`@devops` depois do merge): a story; `web/src/lib/lab/ai-review-failure.ts` (novo); `web/src/components/lab/AiResultReview.tsx`; `web/src/components/lab/ManualExamForm.tsx`; `web/src/lib/lab/manual-entry-input.ts`; `web/src/lib/peso-controller.ts`; `web/src/components/ferramentas/ControlePesoTool.tsx`; `web/src/components/auth/LoginForm.tsx`; `web/tests/unit/ai-review-failure.test.ts` (novo); `web/tests/unit/guardrails/erros-nos-componentes.test.ts` (novo); `web/tests/unit/peso-controller-erros.test.ts` (novo); `web/tests/unit/manual-entry-input.test.ts` (só `test(` ao fim); `web/tests/unit/api-handlers-laudos.test.ts` (só `test(` ao fim); `web/tests/unit/lancamento-manual-mensagem-erro.test.ts` (só a âncora de `:272`).

**File List real da iteração 2 (`@dev`, `git diff --name-only 5a4084b..HEAD`):** `web/tests/unit/guardrails/erros-nos-componentes.test.ts` (AC20 a AC25 e cinco reescritas de reforço, só com as edições autorizadas), `web/tests/unit/ai-review-failure.test.ts` (só as linhas 100, 101, 102 e 142) e esta story. Nenhum arquivo de `web/src/`.

Não tocados: `rotas-e-autorizacao.test.ts` (o `A1` fica sem edição), `leitura-local-erros.test.ts`, `ui-e-textos.test.ts`, `clinical-homologation-gates.test.ts`, `production-safety.test.ts`, `tests/e2e/**`, `LaudoUploader.tsx`, `LocalExtractionReview.tsx`, `FreeLabApp.tsx` e os demais de `lab-free`, rotas de API, `ai-review.ts`, `local-review.ts`, `client-mutation.ts`, `lab-submission.ts`, `supabase/`, `package.json`, `web/tests/coverage-floor.json`.

## Estimativa

**0,5 d (P)** (D8). O plano diz 0,25 d, escrito antes de o levantamento achar a 4ª ocorrência (`ControlePesoTool`), o `console.*` de `LoginForm` e o alerta ausente no laudo sem valores.

## Texto proposto para o plano

**Linha B-65 corrigida** (6 colunas, 7 barras), para o orquestrador substituir a atual depois do merge:

| B-65 | Revisão da leitura por IA (`web/src/components/lab/AiResultReview.tsx:77` e `:106`): ao confirmar ou descartar a leitura com a conexão caída, a tela mostra o texto cru do navegador (em inglês), porque o `catch` faz `reason instanceof Error ? reason.message : '…'` e o `fetch` (`:64`, `:94`) não tem tratamento próprio; também cai ali exceção de `onConfirmed`/`onRejected`; num laudo sem valores lidos, o descarte que falha não mostra nada (o alerta só existe no ramo com valores, `:130-191`). O texto do servidor (`body?.error`, `:72`, `:101`) é intencional e segue; `error` vazio, só espaços ou não string passa a usar a reserva (D4 da `REL-FIX-023`; caracteres invisíveis voltam como vieram, INFO-RF23-01 decidido). Confirmar de novo não registra duas vezes, com os mesmos valores (`already_confirmed`) ou com outros (`review_conflict`): rota `review/route.ts:104-113`, RPC `:948-953` de `20261201120500_iter002_review_fixes.sql`, pgTAP A8 e B5; o texto fixo diz "Não foi possível saber se a revisão foi registrada. Os valores continuam na tela. Verifique a conexão e confirme de novo: a revisão não será registrada duas vezes."; o do descarte, "Não foi possível saber se a leitura foi descartada. Verifique a conexão e rejeite de novo.", sem promessa, com teste de handler novo do descarte repetido (`already_rejected`). Padrão da `REL-FIX-019` e da `REL-FIX-023`: `AiReviewResponseError` e funções puras em `web/src/lib/lab/ai-review-failure.ts`. Junto: `web/src/components/lab/ManualExamForm.tsx:206` com texto fixo (hoje inalcançável por rede: `web/src/lib/client-mutation.ts:85-89` nunca rejeita), `web/src/components/ferramentas/ControlePesoTool.tsx:259` por `RegistroPesoError` de `web/src/lib/peso-controller.ts` (mesmos textos) e `web/src/components/auth/LoginForm.tsx:92` logando só o tipo (levantamento: 4 ocorrências de `instanceof Error ? … .message` em 3 arquivos e 1 `console.error` com o objeto do erro); guardrail por AST em `web/tests/unit/guardrails/erros-nos-componentes.test.ts` com **lista fechada** de usos da variável de erro em todo `web/src/components/**` (fecha o `console.error(reason)` do ramo da foto de `LocalExtractionReview.tsx`, TEST-RF23-02). Origem: achado fora de escopo da `REL-FIX-023` (B-60); story `REL-FIX-027`. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-60 | 0,5 d | Teste que falha antes e passa depois: queda de conexão ao confirmar e ao descartar mostra o texto fixo e nunca `reason.message`, também no laudo sem valores; texto do servidor segue letra a letra; `error` vazio, só espaços ou não string usa a reserva; guardrail sem nenhuma ocorrência em `web/src/components/**`, com pelo menos 40 reescritas caindo e sem falso positivo no código de hoje; nada de PII nem do motivo do erro em log; `lint`, `typecheck` e `test` verdes |

**Nota para a linha B-67** (depois do merge desta story): o guardrail geral `erros-nos-componentes.test.ts` já reprova, em `LocalExtractionReview.tsx`, qualquer forma de mostrar ou logar o motivo do erro (inclusive `console.*`, `.then(` com tratador de rejeição, `.catch(` com tratador que não seja função literal, `Promise.allSettled`, chamada por chave computada) e prende `localSaveFailureMessage(reason)`, `photoErrorMessage(reason)` e `pdfExtractionFailure(reason)` ao import exato, sem alias nem sombra. Do item (1) (TEST-RF23-01) sobram só as checagens de nome importado, sombra e import de outro módulo para `localSaveResponseMessage` e `LocalSaveResponseError`; do item (2) (TEST-RF23-02) sobra só a forma estrita opcional (no ramo da foto, `reason` apenas em `photoErrorMessage(reason)` e no cálculo de `aborted`; nenhum `.catch(`/`.then(` em `extract()`), que já não é necessária para impedir texto cru; os itens (3), (4) e (5) seguem como estão. Estimativa da B-67 cai de 0,25 d para 0,15 d.

**Linha nova B-73** (D10), para colar depois da última linha B:

| B-73 | `error` vazio do servidor em outros dois envios do lab: no lançamento manual (`web/src/components/lab/ManualExamForm.tsx:193-195`, `result.error ?? 'Não foi possível salvar o lançamento manual.'`, com `web/src/lib/client-mutation.ts:66` aceitando qualquer texto) e na reserva do envio de laudo (`web/src/components/lab/LaudoUploader.tsx:387-389`, `typeof reserveBody?.error === 'string' ? reserveBody.error : GENERIC_UPLOAD_ERROR`), um `error: ''` faz o alerta sumir (`ManualExamForm.tsx:250`, `LaudoUploader.tsx:871` usam `&&`) e um `error` só de espaços mostra caixa em branco. Nenhuma rota emite isso hoje (efeito prático nenhum; fechar a borda). Usar a mesma regra da D4 da `REL-FIX-023` e da D3 da `REL-FIX-027` (`typeof error === 'string' && error.trim() !== ''`, texto original sem aparar; invisíveis voltam como vieram), sem mudar `manualExamAmbiguousMessage`, os textos de reserva nem as rotas (origem: D10 da `REL-FIX-027`). Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-65 | 0,15 d | Teste que falha antes e passa depois: `error` `''`, só espaços e não string usam a reserva de cada envio; texto com conteúdo (inclusive `'409'`) volta letra a letra; ramo ambíguo do lançamento manual intacto; `lint`, `typecheck` e `test` verdes |

**Linha nova B-75** (achado do `@po`), para colar depois da B-73:

| B-75 | Controle de peso (`web/src/components/ferramentas/ControlePesoTool.tsx:265-269`, `handleDeletar`): excluir um registro chama `deletarPeso` (`web/src/lib/peso-controller.ts`), que grava pelo `escreverStorage`; quando o navegador recusa gravar, `escreverStorage` lança (`:97-101`) e o `handleDeletar` não tem `try`, então a exclusão falha sem aviso (pelo código, a janela de confirmação continua aberta e o registro continua na lista; não visto em navegador). Mostrar o aviso de armazenamento que o salvar já mostra (`setErroStorage`, com `RegistroPesoError` da `REL-FIX-027`), sem mudar cálculo, validação, textos nem a homologação "Liberada" (origem: validação da `REL-FIX-027` pelo `@po`). Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-65 | 0,1 d | Teste que falha antes e passa depois: com `localStorage.setItem` que lança, excluir mostra "O navegador não permitiu salvar o histórico. Verifique o espaço disponível e as configurações de armazenamento antes de tentar novamente." e o histórico gravado não muda; guardrail `erros-nos-componentes.test.ts` verde; `lint`, `typecheck` e `test` verdes |

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-07 | 0.1 | Rascunho a partir do item B-65 do plano: problema em linguagem simples e no código (caminhos de falha com o que a tela mostra hoje, conferidos por trecho avulso fora da árvore), levantamento por AST de `web/src/components/**` (5 leituras de `.message`, 4 `console.*` citando o motivo; 5 pontos reprovados e 1 isento), idempotência de `review` e `review/reject` lida nas rotas e nas RPCs, desenho com alternativas, textos letra a letra, ACs AC1 a AC17, mutações M1 a M38, decisões D1 a D10 para o `@po`. Divergências com a linha B-65 registradas (4ª ocorrência em `ControlePesoTool`, `console.error` em `LoginForm`, estimativa) | River (@sm) |
| 2026-12-07 | 0.2 | Validação do `@po`: GO 9/10, Status Ready. D1 a D10 decididas e D11 nova (alerta no laudo sem valores lidos). Textos fixos finais (D2, D7) com "saber se" e sem promessa no descarte; teste de handler do descarte repetido (AC18). Guardrail trocado para lista fechada de usos da variável de erro (D4), depois de ataque com protótipo: a regra de formas proibidas deixava passar ao menos 8 reescritas; a lista fechada derruba 46 de 46 e não acusa nada legítimo de hoje. D5 e D6 entram (`RegistroPesoError`, `LoginForm` só com o tipo). `catch` sem variável no `ManualExamForm` e âncora de uma linha autorizada (AC12). ACs AC2, AC4, AC6 (g), AC8 a AC16 reescritos; AC18 e AC19 novos; mutações M39 a M45; tarefas, File List, riscos, limites, pendências (B-73, B-75), pergunta ao dono e texto para o plano | Pax (@po) |
| 2026-12-07 | 0.3 | Implementação do `@dev`: módulo puro `ai-review-failure.ts`, `AiResultReview.tsx` (dois `catch`, dois `throw`, alerta no ramo sem valores), `ManualExamForm.tsx` com texto fixo da D7, `RegistroPesoError` nos cinco pontos e no `ControlePesoTool`, `LoginForm` logando só o tipo; guardrail `erros-nos-componentes.test.ts` (lista fechada, 74 reescritas, 8 legítimas); vermelho e verde registrados; 93 mutantes mortos (4 vivos reforçados em commit próprio); gate local verde (1519 testes, piso OK). Status Ready for Review | Dex (@dev) |
| 2026-12-07 | 0.4 | Decisão do `@po` sobre o gate CONCERNS da iteração 1 (iteração 2, só teste): TEST-RF27-01 fechado (alcance ampliado a `web/src/hooks/**` e `web/src/app/**` menos `api/`, fronteiras de erro de classe e do Next, `react-error-boundary` proibida), TEST-RF27-02 (cinco mutantes vivos com autoteste), TEST-RF27-03 (cinco burlas fechadas, duas declaradas), TEST-RF27-04 (escapes no teste e na linha do AC4, corrigida aqui, e teste contra caractere invisível literal); UX-RF27-01 mantido (D3); INFO-RF27-01 declarado. AC20 a AC25, mutantes Q-G02, Q-G07, Q-G10, Q-G12, Q-G16 e N1 a N17, edições autorizadas, tarefas, texto do plano (B-65 ajustada, B-76 deixa de existir). Protótipo medido em cópia: zero acusações no alcance novo, 27 burlas acusadas, 6 formas legítimas passando, N1 a N12 mortos. Status Ready | Pax (@po) |
| 2026-12-07 | 0.5 | Iteração 2 implementada pelo `@dev` (só teste): alcance do guardrail em `src/components`, `src/hooks` e `src/app` menos `src/app/api`, extensões de código não vigiadas reprovam, fronteiras de erro de classe e do Next (B1 a B3), `react-error-boundary` proibida, burlas do TEST-RF27-03 fechadas, limites L1 a L7, escapes em `ai-review-failure.test.ts` e teste contra caractere invisível literal; vermelho e verde registrados; 50 mutantes (49 mortos, Q-G03 equivalente; P2 a P6 vivos na 1ª rodada reforçados em commit próprio); gate local verde (1523 testes, piso OK). Status Ready for Review | Dex (@dev) |
| 2026-12-07 | 1.0 | PR #91 mesclado (`e30e002`); CI do PR: run `47863226838` (`pull_request`, cabeça `258446e`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 1649 testes, `src/lib/**` 94.62%, 94.07% e 94.62% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.65% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 188 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `47864893825` (`push`, `e30e002`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 1649 testes, "Piso de cobertura: OK."; Vercel no commit: *Deployment has completed*. Plano atualizado (B-65 Concluída; B-67 reduzida; linhas B-73, B-75 e B-76 novas); anotação de fechamento no gate da REL-FIX-023. Os hashes citados acima são anteriores ao rebase e ficam como histórico; valem os do gate e do PR. Status: Done | orquestrador (@devops) |

## QA Results

**Gate do `@qa` (Quinn, 2026-12-07): CONCERNS, não bloqueante para o merge.** Arquivo: `docs/qa/gates/REL-FIX-027-revisao-da-leitura-por-ia-texto-fixo-para-queda-de-conexao-e-guardrail-dos-componentes.yml`. Base `ebdcab7`, cabeça `056b42d`. Evidências fora da árvore em `/tmp/claude-0/s/414586641564/scratchpad/qa-b65/`.

- **Escopo:** `git diff ebdcab7..HEAD` com os 14 arquivos da File List e nada mais (nada em `.github/`, `supabase/`, rotas, `package.json`). Testes existentes: `manual-entry-input.test.ts` e `api-handlers-laudos.test.ts` só com um `test(` ao fim (13 para 14 e 50 para 51 testes, zero linhas removidas); `lancamento-manual-mensagem-erro.test.ts` com a âncora de uma linha (41 testes antes e depois). Nenhum teste removido, pulado ou afrouxado; `guardrails-sem-import` verde.
- **Textos:** os três textos novos iguais letra a letra entre story, código e teste (bytes e sha256); reservas, textos do controle de peso e do login iguais aos da base; nenhum texto novo com motivo técnico, nome, e-mail, id ou path.
- **Comportamento (por leitura e teste):** queda de conexão e exceção mostram o texto fixo da ação; texto do servidor segue; `error` vazio, só espaços, não texto ou corpo que não é JSON usam a reserva; valores e botões continuam (AC6 f e g); alerta também no laudo sem valores (AC19). Controle de peso: mesmos cinco textos e condições, só a classe muda. Login: o que a pessoa vê não muda; o log do Google passa a ter só o tipo. Nenhum `console.*` novo; invariantes 2 e 3 não tocados.
- **Vermelho e verde refeitos:** na base com os testes da cabeça, o AC8/AC10 acusa exatamente os cinco pontos (e não `LaudoUploader.tsx:417`); com um stub próprio da expressão de hoje, 4 de 7 testes da função pura falham pelo motivo do AC15. Verde: 1519/1519.
- **Mutantes:** 27 da amostra do `@dev` (inclui M40b, M40c, O14, O17) mortos; 37 próprios: 31 mortos, 1 equivalente, 5 vivos no verificador (TEST-RF27-02).
- **Burlas próprias do guardrail:** 49; 29 acusadas, 8 passam por limite declarado (L3 e `web/src/app/**`), 1 sem vazamento, 11 passam sem declaração (TEST-RF27-01 e 03). Falsos positivos de hoje: nenhum; exceções por arquivo todas autorizadas.
- **Gate local:** `lint` 0 avisos, `typecheck` 0, `npm test` 1519/1519 em três rodadas com o piso idêntico (`src/lib/**` 94.62/94.07/94.62, `src/app/api/**` 93.92/91.65/95.12) e "Piso de cobertura: OK."; `ai-review-failure.ts` 100%; `check:migrations` PASS.
- **Achados:** TEST-RF27-01 (medium; hooks em `web/src/hooks/**`, error boundary de classe e prop `error` de fallback fora do guardrail, sem declaração; zero casos hoje), TEST-RF27-02 (low; 5 mutantes vivos), TEST-RF27-03 (low; burlas artificiais), TEST-RF27-04 (low; invisíveis literais no teste, não por escape como pede o AC4, cuja linha na story perdeu os escapes), UX-RF27-01 (low; resposta que não é JSON usa a reserva, decisão da D3), INFO-RF27-01 e 02. Pendências propostas para a linha nova B-76.
- **Condições:** COND-RF27-01 (CI do PR verde na cabeça mesclada, bloqueante); COND-RF27-02 (prova em navegador com o dono, não bloqueante).
- **Não executado:** navegador, pgTAP, CI, E2E, CodeRabbit (WSL indisponível), `npm test` inteiro na base, 66 mutações do `@dev` fora da amostra.

[AUTO-DECISION] Status não alterado (Ready for Review): o `@qa` só preenche esta seção; o orquestrador põe Done depois do merge.

### Iteração 2 (Quinn, `@qa`, 2026-12-07, cabeça `0f37bb2`)

**Gate: PASS** (iteração 1: CONCERNS). Mesmo arquivo de gate, com o registro da iteração 1 preservado e a seção `iteracao_2`. Evidências em `/tmp/claude-0/s/414586641564/scratchpad/qa-b65-it2/`.

- **Escopo:** `git diff 5a4084b..HEAD` só com esta story, `ai-review-failure.test.ts` (dois hunks, linhas 100 a 102 e 142, mesmos pontos de código depois de resolver os escapes) e `erros-nos-componentes.test.ts` (só os acréscimos autorizados; linhas 1 a 5, as 74 reescritas e os 8 legítimos da iteração 1 sem mudança; `test(` 12 para 16, `assert.` 41 para 53; nenhum skip). `web/src` sem diff desde `056b42d`.
- **Achados da iteração 1:** TEST-RF27-01 a 04 fechados com prova (alcance medido: 117 arquivos lidos, 62 em `src/components`, 3 em `src/hooks` e 52 em `src/app` menos `api`, zero acusações; os 5 mutantes vivos agora morrem; as 5 burlas fechadas reprovam e as 2 declaradas estão em L4 e L2; AC24 (b) provado plantando U+200B no gate, no teste e na story, um por vez, em cópia). UX-RF27-01 e INFO-RF27-01 aceitos como decisão do `@po`.
- **Burlas novas do `@qa`:** 27; 17 acusadas, 4 declaradas ou fora do alcance declarado (L4, L7), 3 sem vazamento, 6 passam sem declaração (TEST-RF27-05, low: fronteira do Next em `error.ts`, atribuição e acessor de `getDerivedStateFromError`/`componentDidCatch`, `info.componentStack`, reexport e `import()` de `react-error-boundary`).
- **Mutantes:** amostra do `@dev` 19/19 morta (inclui P2 a P6 e os cinco do gate); 16 próprios no código novo: 4 mortos, 1 equivalente, 11 vivos (TEST-RF27-06, low).
- **Desvios do `@dev`:** aceitos (106 reescritas, AC20 (d) em dois testes, verificador mais estrito; os falsos positivos novos falham fechado, INFO-RF27-03).
- **Gate local:** `lint` 0 avisos, `typecheck` 0, `npm test` 1523/1523 com "Piso de cobertura: OK." (`src/lib/**` 94.62/94.07/94.62, `src/app/api/**` 93.92/91.65/95.12), `ai-review-failure.ts` 100%, `check:migrations` PASS.
- **Pendências:** TEST-RF27-05 e 06 (low) propostos para a B-76, reescrita só com eles; COND-RF27-01 (CI, bloqueante) e COND-RF27-02 (navegador, não bloqueante) abertas.
- **Não executado:** navegador, pgTAP, CI, E2E, CodeRabbit; vermelho do `@dev` da iteração 2 não refeito; 31 dos 50 mutantes do `@dev` fora da amostra.
