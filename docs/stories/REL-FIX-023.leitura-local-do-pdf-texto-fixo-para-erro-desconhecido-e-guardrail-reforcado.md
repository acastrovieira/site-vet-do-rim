# REL-FIX-023 — Leitura local do PDF: texto fixo para erro desconhecido, guardrail do AC9 reforçado e resposta com `error` vazio

**Status:** Draft
**Tipo:** correção de mensagem e de teste (SDC) · **Data:** 2026-12-07
**Origem:** item **B-60** de `docs/plano-conclusao-2026-12.md:120`; D6 da `REL-FIX-019` (`docs/stories/REL-FIX-019.results-local-textos-acentuados-e-texto-fixo-para-queda-de-conexao.md`); achados **TEST-RF19-01** e **TEST-RF19-02** do gate `docs/qa/gates/REL-FIX-019-results-local-textos-acentuados-e-texto-fixo-para-queda-de-conexao.yml` (as burlas B6, B7 e B8 estão em `mutations`, `:116-118`).
**Executor:** @dev · **Gate:** @qa · **Estimativa:** P. O plano diz 0,25 d; o levantamento aponta cerca de **0,5 d** (ver "Estimativa"). Sem banco, sem migration, sem E2E novo.
**Dependência:** B-40 (`REL-FIX-019`, Done, mesclada). Árvore do levantamento: base `1c67568` (= `origin/main`), tudo conferido por leitura; **nada foi executado** (nem `npm test`) neste levantamento.

## Problema

### Em linguagem simples

Na tela de revisão local (a que lê o PDF no próprio navegador, sem IA paga), quando a leitura do PDF falha por um motivo que não é o usuário cancelar, a tela mostra o texto do erro **como ele veio**. Se o erro é do próprio sistema (por exemplo, "PDF com mais de 20 páginas"), o texto está em português e é correto. Se o erro vem da biblioteca de PDF ou do OCR, o texto vem em inglês e pode trazer detalhe interno ("Invalid PDF structure.", "No password given", "Setting up fake worker failed: ..."). O fluxo de foto e o salvamento (corrigido na `REL-FIX-019`) já não fazem isso.

Além disso, a `REL-FIX-019` deixou dois pontos pequenos em aberto, que esta story fecha: o teste que impede o texto cru no salvamento ainda pode ser contornado por reescritas intencionais (TEST-RF19-01), e uma resposta do servidor com `error` vazio deixa o alerta vazio (TEST-RF19-02).

### No código (conferido por leitura em `1c67568`)

**1. O defeito: o `catch` da extração** (`web/src/components/lab/LocalExtractionReview.tsx:87-99`, dentro de `extract()`, `:72-103`):

```
:87  } catch (reason) {
:88    if (photoImage) {
:89      // AC15: mensagens fixas; o texto bruto do erro nunca chega à tela.
:90      const aborted = reason instanceof DOMException && reason.name === 'AbortError'
:91      setPhase(aborted ? 'idle' : 'error')
:92      setError(photoErrorMessage(reason))
:93    } else if (reason instanceof DOMException && reason.name === 'AbortError') {
:94      setPhase('idle')
:95      setError('Extração cancelada. O PDF não foi alterado.')
:96    } else {
:97      setPhase('error')
:98      setError(reason instanceof Error ? reason.message : 'Não foi possível ler o PDF localmente.')
:99    }
```

- `:98` é o defeito: qualquer `Error` (do extrator **ou de terceiros**) mostra `reason.message`; só um motivo que não seja `Error` (por exemplo, uma string) cai no texto fixo `Não foi possível ler o PDF localmente.`
- `:95` é o texto exato do cancelamento: `Extração cancelada. O PDF não foi alterado.` (fase volta a `idle`).
- O alerta é `{error && (<div role="alert">…<p>{error}</p>…)}` (`:236-241`). Em fase `error` o botão `Extrair parâmetros gratuitamente` volta a aparecer (`:204-214`): "tentar de novo" existe na tela.
- Só o componente chama `extractLocalDraftFromPdf` (`grep` em `web/src` e `web/tests`: nenhum outro consumidor; `LaudoUploader.tsx:726` apenas monta o componente). Não há teste que fixe o texto de erro do extrator (`grep` dos seis textos em `web/tests`: nada) e `web/tests/e2e/local-extraction-auth.spec.ts` não confere texto de erro.

**2. O salvamento, já tratado pela `REL-FIX-019`** (`LocalExtractionReview.tsx:146-174`; funções em `web/src/lib/lab/local-extraction/local-review.ts`):

- `:163-165`: `if (!response.ok || !body?.ok || !body.data) { throw new LocalSaveResponseError(localSaveResponseMessage(body)) }`.
- `:168-173`: `catch (reason) { setPhase('review'); setError(localSaveFailureMessage(reason)) }`.
- `local-review.ts:114` `LOCAL_SAVE_UNCONFIRMED_MESSAGE`; `:117-122` classe `LocalSaveResponseError`; `:125-127` `localSaveResponseMessage(body)` = `body?.error ?? LOCAL_SAVE_FALLBACK_MESSAGE`; `:135-138` `localSaveFailureMessage(reason)` decide por `instanceof LocalSaveResponseError`.

**3. As mensagens próprias do extrator** (`web/src/lib/lab/local-extraction/pdf-extractor.client.ts`). São **seis**, todas lançadas como `new Error(...)` comum (nenhuma classe própria), todas em português:

| Linha | Condição | Texto exato |
|---|---|---|
| `:53` | `file.type !== 'application/pdf'` | `Apenas arquivos PDF são aceitos.` |
| `:54` | tamanho `<= 0` ou `> 10 MB` | `O PDF deve ter no máximo 10 MB.` |
| `:66` | primeiros 5 bytes não são `%PDF-` | `O arquivo selecionado não possui assinatura PDF válida.` |
| `:86` | `numPages < 1` ou `> MAX_PAGES` (20, `:14`) | `` `O PDF deve ter entre 1 e ${MAX_PAGES} páginas.` `` → `O PDF deve ter entre 1 e 20 páginas.` |
| `:109` | sem texto digital útil e `numPages > MAX_OCR_PAGES` (10, `:15`) | `` `O PDF parece escaneado. O OCR local aceita até ${MAX_OCR_PAGES} páginas por vez.` `` → `O PDF parece escaneado. O OCR local aceita até 10 páginas por vez.` |
| `:132` | `canvas.getContext('2d', …)` devolve `null` | `Não foi possível preparar a página para OCR.` |

- O cancelamento não é mensagem: `assertNotAborted` (`ocr-worker.client.ts:22-24`) lança `new DOMException('Operação cancelada', 'AbortError')`, chamado em `pdf-extractor.client.ts:55`, `:91`, `:119`, `:141` e em `ocr-worker.client.ts:41` e `:68`.
- `LaudoUploader.tsx:171-193` já recusa antes, com textos próprios (`Apenas arquivos PDF são aceitos.`, `Arquivo inválido ou muito grande. Máximo: 10 MB.`, assinatura). Por isso `:53`, `:54` e `:66` do extrator são defesa em profundidade; **não provei** que sejam inalcançáveis pela tela (o extrator recebe também o `pdfFile` gerado da foto, e esse caminho não foi seguido até o fim). Os três que a pessoa vê de verdade são `:86`, `:109` e `:132`.
- O arquivo é `*.client.ts`: o piso de cobertura exclui `src/lib/**/*.client.ts` (`web/tests/coverage-floor.json`, escopo `src/lib/**`, `excluir`, motivo "navegador/Worker/WASM"). Uma classe ou função definida ali **não** conta para o piso (93 linhas, 92 branches, 92 funções).

**4. O padrão do fluxo de foto** (`web/src/lib/lab/local-extraction/photo-intake.ts`):

- `:77-85` `class PhotoIntakeError extends Error` com `code`; a mensagem vem da tabela `PHOTO_ERROR_MESSAGES` (`:56-75`), por código.
- `:93-97` `photoErrorMessage(reason, fallback = 'PHOTO_OCR_FAILED')`: `instanceof PhotoIntakeError` → texto da tabela; `isAbortError` → `PHOTO_CANCELLED` (`Leitura cancelada. Nenhum valor foi salvo.`); qualquer outro → texto do `fallback`. Nunca repassa `reason.message`.
- `:99-103` `isAbortError` decide por `name === 'AbortError'` (não por `instanceof DOMException`).
- `image-extractor.client.ts:94-96` e `:158-161`: o fluxo de foto **embrulha** o erro de terceiros em `PhotoIntakeError` dentro do extrator (`PHOTO_ENCODE_FAILED`, `PHOTO_OCR_FAILED`); o fluxo de PDF não embrulha nada.
- Teste existente: `web/tests/unit/photo-intake.test.ts:534-551` (sentinelas, `photoErrorMessage`).

**5. Que erros de terceiros chegam à tela do PDF, e por onde.** Hoje todo `Error` que não seja `AbortError` DOM chega ao `:98` e mostra o `message`. Caminhos que **provei** pelo código (o texto exato é de `pdfjs-dist@6.2.108` e `tesseract.js@7.0.0` em `web/node_modules`, versões de `web/package.json:56` e `:62`):

| Caminho | Como chega ao `:98` | Texto (provado no fonte da biblioteca) |
|---|---|---|
| `loadingTask.promise` (`pdf-extractor.client.ts:82`) rejeita com erro do pdf.js | `await` sem `try` local; o `try` de `:84` só começa depois. Erros de worker passam por `wrapReason` (`pdf.mjs:8585-8605`) e viram `PasswordException`, `InvalidPDFException`, `ResponseException`, `UnknownErrorException` (subclasses de `BaseException`, `pdf.mjs:415-420`, cujo protótipo é `new Error()`, logo `instanceof Error` é verdadeiro) | `No password given` (`pdf.worker.mjs:38791`, PDF protegido por senha); `Invalid PDF structure.` (`pdf.worker.mjs:58708`, PDF corrompido) |
| Worker do pdf.js não sobe (`getDocument`, `:75-81`) | `pdf.mjs:16162` rejeita com `new Error(\`Setting up fake worker failed: "${reason.message}".\`)` | `Setting up fake worker failed: "…".` (embute o texto de outro erro) |
| `pdf.getPage`, `getTextContent`, `page.render(...).promise` (`:96`, `:97`, `:124`, `:133`) | sem `try` local; rejeição de pdf.js chega como as classes acima | texto da biblioteca (o que cada chamada rejeita **não** foi enumerado) |
| `worker.recognize(canvas)` (`:134`) | `tesseract.js` rejeita a promessa com `data` (`createWorker.js:210-211`), e o worker envia `err.toString()` (`worker-script/index.js:314`, `:442`, `:473`, `:484`, `:530`): **string, não `Error`** | por isso, hoje, cai no texto fixo de `:98` (`Não foi possível ler o PDF localmente.`), não no texto cru. O `reason.message` não vaza por aqui; o que a nova função fizer com string precisa manter isso |
| `openLocalOcrSession` (`ocr-worker.client.ts:35-76`) | `createWorker` (`:43`) e `worker.setParameters` (`:64`) rejeitam como acima; o `catch` de `:69-76` só relança (`throw reason`) | idem (string do tesseract) |

Caminhos que existem no código mas cujo **texto ou ocorrência não provei** ("não provado"): falha do `import('pdfjs-dist')` (`:69`) e do `import('tesseract.js')` (`ocr-worker.client.ts:40`) — o `await import` não tem `try`, então a rejeição do carregador do bundler chega ao `:98`, mas o texto do carregador **não** foi conferido; falta de memória em `new Uint8Array(await file.arrayBuffer())` (`:58`) ou na renderização — o `await` não tem `try`, então um `RangeError` ou `DOMException` do navegador chegaria ao `:98`, mas **não provei** que o navegador o lance nem com que texto; `NotReadableError` ao ler o arquivo (`file.arrayBuffer()`) — mesmo caso. O cancelamento por terceiros (`AbortException` do pdf.js, `pdf.mjs:451-455`, `name === 'AbortException'`) não casa com `AbortError`; **não provei** que algum caminho do código atual o entregue ao `catch`.

**6. O mesmo defeito fora deste componente** (observado por `grep`, **não conferido a fundo**, fora de escopo): `web/src/components/lab/ManualExamForm.tsx:206` e `web/src/components/lab/AiResultReview.tsx:77` e `:106` mostram `reason instanceof Error ? reason.message : '…'`. Ver "Fora de escopo".

## Valor

A pessoa que lê um PDF protegido por senha ou corrompido deixa de ver "No password given" ou "Invalid PDF structure." e passa a ver um texto em português dizendo o que fazer. Nenhum detalhe interno de biblioteca chega à tela. Os guardrails que protegem a tela de salvamento deixam de poder ser contornados por reescrita simples, e o alerta deixa de sumir quando o servidor devolve `error` vazio.

## Comportamento esperado

### Texto fixo para erro desconhecido (proposta do `@sm`, a decidir na D2)

`Não foi possível ler este PDF neste aparelho. Tente de novo ou lance o exame manualmente, mais abaixo nesta página.`

Conferido antes de prometer: (i) "Tente de novo": em fase `error` o botão `Extrair parâmetros gratuitamente` reaparece (`LocalExtractionReview.tsx:204-214`); (ii) "lance o exame manualmente, mais abaixo nesta página": `LocalExtractionReview` só é montado por `LaudoUploader`, que só aparece em `web/src/app/lab/pacientes/[petId]/laudos/page.tsx:142`, e `ManualExamForm` ("Lançar Exame Manualmente", botão `+ Lançar exame manual`, `ManualExamForm.tsx:220` e `:235`) está na mesma página logo depois (`page.tsx:145`). **Não prometo foto**: a foto é outro modo de entrada, escolhido antes; não conferi que dê para trocar o PDF por foto a partir desta tela. Sem "nada foi salvo" (a extração não grava nada; o texto não precisa afirmar isso), sem `—` nem `–`, sem `fetch`, `error`, `failed`, `network`.

### Demais textos

- Cancelamento: **igual a hoje**, `Extração cancelada. O PDF não foi alterado.`, fase `idle`.
- As seis mensagens próprias do extrator: **iguais palavra por palavra** (tabela do item 3), fase `error`.
- Fluxo de foto: **não muda** (`photoErrorMessage`, `:88-92`).
- Salvamento: textos de hoje; só muda o caso do `error` vazio (D4).

### Forma (proposta, opção A da D1)

Arquivo novo **fora de `*.client.ts`**, `web/src/lib/lab/local-extraction/pdf-extraction-error.ts` (sob o piso de `src/lib/**`), com: `PdfExtractionErrorCode` (seis códigos), tabela `PDF_EXTRACTION_ERROR_MESSAGES` com os seis textos, `class PdfExtractionError extends Error` (como `PhotoIntakeError`), as constantes `PDF_MAX_PAGES = 20` e `PDF_MAX_OCR_PAGES = 10` (usadas nos dois lugares), o texto fixo, e a função pura `pdfExtractionFailure(reason): { cancelled: boolean; message: string }`. O extrator passa a lançar `new PdfExtractionError('CODIGO')` nas seis condições, sem mudar nenhuma condição. O componente chama a função no `catch` e decide a fase por `cancelled`. Nomes e arquivo são sugestão; o `@dev` pode ajustar se os ACs seguirem verdadeiros.

## Critérios de Aceitação

Todos os literais são escritos **à mão** nos testes, nunca importados do código de produção. Dados sintéticos; sentinelas como `SENTINELA_INTERNA_pdf`.

1. **AC1 (erro desconhecido mostra o texto fixo):** `pdfExtractionFailure(reason).message` devolve **exatamente** `Não foi possível ler este PDF neste aparelho. Tente de novo ou lance o exame manualmente, mais abaixo nesta página.` (texto da D2) e `cancelled` é `false` para cada um destes motivos: `new Error('Invalid PDF structure.')`; `Object.assign(new Error('No password given'), { name: 'PasswordException' })`; `new Error('Setting up fake worker failed: "SENTINELA_INTERNA_pdf".')`; `new TypeError('Failed to fetch dynamically imported module: SENTINELA_INTERNA_pdf')`; `new RangeError('Array buffer allocation failed')`; `new DOMException('SENTINELA_INTERNA_pdf', 'NotReadableError')`; a string `'Error: SENTINELA_INTERNA_pdf'` (forma que o tesseract rejeita); `{ message: 'SENTINELA_INTERNA_pdf' }`; `undefined`; `null`. Em todos, a mensagem não contém `SENTINELA`, `Invalid`, `password`, `worker`, `Failed`, `Array buffer` (por `doesNotMatch`, `i`).
2. **AC2 (mensagens próprias seguem iguais):** para cada um dos seis códigos, `pdfExtractionFailure(new PdfExtractionError(código)).message` é, letra a letra, o texto da tabela do item 3 (`Apenas arquivos PDF são aceitos.`; `O PDF deve ter no máximo 10 MB.`; `O arquivo selecionado não possui assinatura PDF válida.`; `O PDF deve ter entre 1 e 20 páginas.`; `O PDF parece escaneado. O OCR local aceita até 10 páginas por vez.`; `Não foi possível preparar a página para OCR.`) e `cancelled` é `false`. Os números 20 e 10 estão **escritos à mão** no teste (não vêm das constantes).
3. **AC3 (cancelamento):** `new DOMException('Operação cancelada', 'AbortError')` → `{ cancelled: true, message: 'Extração cancelada. O PDF não foi alterado.' }`. Um objeto `{ name: 'AbortError' }` segue a decisão D3. `new Error('SENTINELA')` com `name = 'AbortException'` (nome do pdf.js) **não** é cancelamento: recebe o texto fixo do AC1.
4. **AC4 (a classe controlada se reconhece só por `instanceof`):** um `Error` comum com `name = 'PdfExtractionError'` e `code = 'PDF_NOT_PDF'`, e um objeto `{ name: 'PdfExtractionError', message: 'SENTINELA_INTERNA_pdf', code: 'PDF_NOT_PDF' }`, recebem o texto fixo do AC1 (não o da tabela). Uma `PdfExtractionError` com código fora da tabela (por cast, só no teste) também recebe o texto fixo.
5. **AC5 (o extrator só lança a classe, com código literal):** guardrail por fonte (AST, ver AC8) lê `pdf-extractor.client.ts` e confere: seis `new PdfExtractionError(` cujo único argumento é um literal de string, na ordem dos seis códigos do item 3; **nenhum** `new Error(`; **nenhum** acesso a `.message`; **nenhum** `catch` ou `.catch(`; as seis condições de hoje seguem escritas como hoje (`file.type !== 'application/pdf'`, `file.size <= 0 || file.size > MAX_PDF_BYTES`, `!isPdfSignature`, `pdf.numPages < 1 || pdf.numPages > MAX_PAGES` (ou a constante equivalente), `pdf.numPages > MAX_OCR_PAGES`, `!context`).
6. **AC6 (o componente usa a função na extração, prova por fonte):** guardrail por fonte (AST) isola `extract()` em `LocalExtractionReview.tsx` e confere: (a) a função e a classe vêm de `@/lib/lab/local-extraction/pdf-extraction-error`; (b) o `catch (reason)` tem **um só** `setError(` na ramificação do PDF, com argumento exato derivado da função (`pdfExtractionFailure(reason).message` ou a variável que a recebe); (c) **nenhum** acesso `.message` em `extract()`; (d) **nenhum** `reason instanceof Error`; (e) a ramificação da foto segue com `photoErrorMessage(reason)` e `setPhase(aborted ? 'idle' : 'error')`; (f) o texto `Não foi possível ler o PDF localmente.` e o literal do cancelamento **não** estão mais no componente (vivem na função testada).
7. **AC7 (TEST-RF19-02, `error` vazio):** conforme a D4 (recomendação: tratar vazio e só espaços como ausente): `localSaveResponseMessage({ ok: false, error: '' })`, `localSaveResponseMessage({ ok: false, error: '   ' })` e `localSaveResponseMessage({ ok: false, error: '\n\t' })` devolvem `Não foi possível salvar os valores revisados.`; `error` ausente, `null` e o corpo `null` seguem devolvendo esse texto; um `error` com texto (`Laudo não encontrado`) segue **inalterado, letra a letra**; e a mensagem final mostrada por `localSaveFailureMessage(new LocalSaveResponseError(localSaveResponseMessage({ ok: false, error: '' })))` não é vazia. O resultado nunca é string vazia.
8. **AC8 (guardrail do AC9 da `REL-FIX-019` reforçado, TEST-RF19-01):** o teste `REL-FIX-019 AC9` (`web/tests/unit/guardrails/rotas-e-autorizacao.test.ts:648-675`) é **mantido** e ganha (no mesmo arquivo ou em novo, sempre sem importar código de `src/`, só `node:*` e `typescript`, regra de `guardrails-sem-import.test.ts`) uma prova **estrutural por AST** de `saveReviewedResults`: (a) **exatamente uma** `new LocalSaveResponseError(` em todo o corpo da função, com argumento exato `localSaveResponseMessage(body)`; (b) **nenhum** acesso a propriedade chamado `message` em todo o corpo (nem em `cause`, `err`, `e`, nem em `reason`); (c) **nenhuma** chamada `.catch(`, `.then(` com rejeição, nem segundo `catch` (um só `CatchClause` na função); (d) **nenhum** `String(`, `.toString(`, `JSON.stringify(` nem template literal (`` ` ``) cujo conteúdo use `reason`, `cause`, `e`, `err`; (e) **um só** `setError(` dentro do `catch`, contado por nó de chamada (não por regex de linha), com argumento exato `localSaveFailureMessage(reason)`, e **toda** referência ao identificador `reason` dentro do `catch` é esse argumento (nenhum outro uso); (f) as demais condições do teste atual (`setPhase('review')`, nada de `setDraft`/`setConfirmed`/`submitter.reset` no `catch`) seguem. O teste **falha** (não passa vazio) se a função, o `catch` ou a classe não forem encontrados.
9. **AC9 (as burlas B6, B7 e B8 caem):** o teste de AC8 falha, uma a uma, para as reescritas do gate (`mutations`, `:116-118`), aplicadas em cópia do componente: **B6** `fetch(...).catch((cause: Error) => { throw new LocalSaveResponseError(cause.message) })` dentro do envio; **B7** `fetch(...).catch((cause: unknown) => { throw new LocalSaveResponseError(String(cause)) })` dentro do envio; **B8** no `catch`, depois do `setError` correto, `if (reason instanceof TypeError) setError(⏎ String(reason))` (quebra de linha). Cada uma é um teste do próprio guardrail, que roda o verificador sobre uma **string de fonte alterada** (a lógica do verificador vive no arquivo de guardrail, como função local, e é chamada com o fonte real e com o fonte alterado; não importa código de produção).
10. **AC10 (módulo novo sob as regras dos módulos locais):** `pdf-extraction-error.ts` entra na lista do guardrail `AC12/AC4` de `web/tests/unit/guardrails/ui-e-textos.test.ts:613-630` (sem `fetch(`, `XMLHttpRequest`, `console.*`, `openai|gemini|cdn.jsdelivr|unpkg`); `guardrails-sem-import.test.ts` e `csp-e-headers.test.ts:258-304` seguem verdes sem edição de lógica.
11. **AC11 (invariantes e escopo):** sem PII em log, evento ou relatório (nenhum `console.*` novo; o texto fixo não carrega dado do erro nem nome de arquivo); nenhuma mudança de autorização, tenancy, RLS ou cliente de serviço; nenhum `supabase/`, `package.json`, `web/tests/coverage-floor.json`, rota de API ou calculadora; nenhum comportamento do fluxo de foto muda; `git diff --name-only` mostra só os arquivos da File List.
12. **AC12 (falha antes, passa depois):** o `@dev` registra no Dev Agent Record a saída dos testes de AC1 a AC10 **falhando** contra o código sem a mudança e **passando** depois. O teste do AC1 deve falhar antes especificamente porque a tela mostraria `reason.message` (o `:98` atual).
13. **AC13 (gate):** da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes, e o piso de `web/tests/coverage-floor.json` respeitado (`Piso de cobertura: OK.`): a lógica nova mora em `src/lib/**` fora de `*.client.ts` e é coberta por AC1 a AC4 e AC7.
14. **AC14 (mutações):** ver a tabela; cada uma derruba ao menos um teste; sobrevivente vira teste novo ou é declarada equivalente com o motivo.

## Mutações que `@dev` e `@qa` devem matar (AC14)

| # | Mutação | Teste que deve cair |
|---|---|---|
| M1 | Em `pdfExtractionFailure`, devolver `reason.message` quando `reason instanceof Error` (volta ao `:98`) | AC1 |
| M2 | Devolver `String(reason)` ou `${reason}` para motivo que não é `Error` (string do tesseract, `undefined`, `null`) | AC1 |
| M3 | Usar o texto antigo `Não foi possível ler o PDF localmente.` como reserva | AC1 |
| M4 | Alterar o texto fixo (tirar acento, trocar "Tente de novo", tirar "manualmente", trocar por texto com `error` ou `failed`) | AC1 |
| M5 | Para `PdfExtractionError`, devolver o texto fixo em vez do da tabela | AC2 |
| M6 | Alterar cada uma das seis mensagens (uma mutação por texto: acento, pontuação, `20` → `10`, `10` → `20`) | AC2 |
| M7 | Trocar `instanceof PdfExtractionError` por checagem de `name` ou de presença de `code` | AC4 |
| M8 | Aceitar código fora da tabela (devolver `undefined`/vazio em vez do texto fixo) | AC4 |
| M9 | Tratar `AbortException` (pdf.js) como cancelamento | AC3 |
| M10 | Cancelamento devolve `cancelled: false`, ou o texto do cancelamento muda, ou erro desconhecido devolve `cancelled: true` | AC3 |
| M11 | No componente, voltar a `setError(reason instanceof Error ? reason.message : '…')` | AC6 (c, d, f) |
| M12 | No componente, segundo `setError(` com quebra de linha no `catch` da extração | AC6 (b) |
| M13 | No extrator, trocar um `new PdfExtractionError('CODIGO')` por `new Error('texto')`; ou lançar `new PdfExtractionError(cause.message)`; ou envolver chamada de terceiros em `try/catch` que relança com `.message` | AC5 |
| M14 | No extrator, mudar uma das seis condições (por exemplo, `> MAX_PAGES` para `>= MAX_PAGES`) | AC5 |
| M15 | Mudar `PDF_MAX_PAGES` ou `PDF_MAX_OCR_PAGES` (20, 10) sem mudar o texto, ou o contrário | AC2, AC5 |
| M16 | Em `localSaveResponseMessage`, voltar a `body?.error ?? FALLBACK` (vazio passa) | AC7 |
| M17 | Tratar `''` como ausente mas não `'   '` (sem `trim`) | AC7 |
| M18 | Devolver o `error` já aparado (`trim`) em vez do texto original quando há texto | AC7 |
| M19 | **B6** do gate (envolver o `fetch` com `.catch` + `new LocalSaveResponseError(cause.message)`) | AC8, AC9 |
| M20 | **B7** do gate (`String(cause)`) | AC8, AC9 |
| M21 | **B8** do gate (`setError(` com quebra de linha depois do correto) | AC8, AC9 |
| M22 | Segunda `new LocalSaveResponseError(` com qualquer argumento, ou template literal `` `${reason}` `` no `catch` | AC8 |
| M23 | Renomear `saveReviewedResults` ou o `catch` de modo que o guardrail "não encontre" o trecho: o teste tem de **falhar**, não passar vazio | AC8 |
| M24 | Tirar `pdf-extraction-error.ts` da lista de `ui-e-textos.test.ts` e pôr um `console.log` nele: o teste da lista tem de pegar | AC10 |
| M25 | `phase`: cancelamento deixa a tela em `error` (em vez de `idle`), ou erro desconhecido deixa em `idle` | AC6 (e a decisão por `cancelled`) |

## Tarefas

- [ ] 1. Reproduzir o vermelho: escrever à mão os testes de AC1 a AC4 e AC7 e rodá-los contra a base (a função ainda não existe; a prova do vermelho de AC1 é o `:98` atual, que repassa `reason.message`); guardar a saída (AC12).
- [ ] 2. Criar `web/src/lib/lab/local-extraction/pdf-extraction-error.ts` (classe, tabela, constantes, texto fixo, `pdfExtractionFailure`), sem `fetch`, `console.*` nem `'use client'` (AC1 a AC4, AC10).
- [ ] 3. `pdf-extractor.client.ts`: trocar só as seis construções `new Error(...)` por `new PdfExtractionError('CODIGO')` e usar as constantes compartilhadas, sem mudar condição nem ordem (AC5).
- [ ] 4. `LocalExtractionReview.tsx`: o ramo de PDF do `catch` de `extract()` usa `pdfExtractionFailure`; fase `idle` se `cancelled`, `error` se não (AC6). Nenhuma outra linha muda.
- [ ] 5. `local-review.ts`: `localSaveResponseMessage` trata vazio e só espaços como ausente (AC7, conforme D4).
- [ ] 6. Guardrails por AST (AC5, AC6, AC8, AC9) e atualização da lista de `ui-e-textos.test.ts` (AC10); incluir o teste do verificador contra as fontes alteradas B6, B7 e B8.
- [ ] 7. Rodar, da raiz, `npm run lint`, `npm run typecheck`, `npm test`; registrar cobertura antes e depois (AC13).
- [ ] 8. Preparar para o `@qa` as mutações M1 a M25 (comando e diff de cada uma), rodar e registrar (AC14).
- [ ] 9. `git diff --name-only`, File List, Dev Agent Record, Change Log (AC11).

## Como testar sem navegador

- **Função pura em `src/lib/**`** (padrão da `REL-FIX-019`: `local-review-save-message.test.ts`; e de foto: `photo-intake.test.ts:534-551`): a decisão do texto (AC1 a AC4) e do `error` vazio (AC7) é testada com `node:test`, sem DOM. É o que sustenta o piso de cobertura, porque `*.client.ts` está excluído.
- **Componente (`'use client'`) por fonte**: o harness de render (`web/tests/unit/support/render/render.ts`) usa `renderToStaticMarkup` (só o primeiro render, conforme a D5 da `REL-FIX-019`), que não dispara `extract()`. A prova de que o componente usa a função é estrutural (AC6, AC8, AC9), nos guardrails.
- **Regra dos guardrails:** não importam código de produção (`guardrails-sem-import.test.ts`: só `node:*` e `typescript`; `typescript` já é permitido para AST). O verificador do AC8 vive no próprio arquivo de guardrail e recebe o texto da fonte, inclusive o alterado (AC9).
- **Limite declarado:** prova por fonte confere a forma, não o comportamento na tela. Reescritas que mudem o significado sem tocar nos nós conferidos (por exemplo, alterar `localSaveFailureMessage` por dentro) são pegas pelos testes da função, não pelo guardrail.
- **Fica para o dono, em navegador** (junto da A-09, como a D5 da `REL-FIX-019`): PDF protegido por senha, PDF corrompido, PDF com mais de 20 páginas, PDF escaneado com mais de 10 páginas, cancelamento durante a leitura, e conferir que o alerta mostra o texto novo (e que o botão "Extrair parâmetros gratuitamente" e o "+ Lançar exame manual" estão visíveis, para a promessa do texto). Nada disso foi provado aqui.

## Riscos

1. **O texto promete "lance o exame manualmente, mais abaixo nesta página".** Só vale enquanto `ManualExamForm` ficar na mesma página que `LaudoUploader` (`laudos/page.tsx:142-145`). Se a ordem mudar, o texto mente. Mitigação: AC1 fixa o texto; o dono confere na prova em navegador; o `@po` pode optar pelo texto sem localização (D2, alternativa B).
2. **Classe de erro com `code` e tabela é mais código que `new Error('texto')` numa subclasse** (D1). O ganho é testar as seis mensagens como função pura; o custo é mover as constantes `20` e `10` para o módulo novo. Risco de divergência entre o texto da tabela e a condição de `pdf-extractor.client.ts`, coberto por AC5 e M15.
3. **Cancelamento por terceiros não provado.** Se o pdf.js ou o tesseract entregarem cancelamento com outro nome, a tela mostra o texto fixo de erro (seguro, não vaza), não "Extração cancelada". Aceito; só a prova em navegador mostra se acontece.
4. **Guardrail por AST ainda é prova por fonte.** Quem quiser burlar com intenção (por exemplo, por uma função auxiliar fora de `saveReviewedResults`) ainda pode; os ACs 8 e 9 fecham as três burlas conhecidas e as variantes diretas, não toda reescrita possível.
5. **`error` vazio é decisão de produto** (D4): trocar o texto vazio por reserva muda o que a pessoa vê quando o servidor devolve `error: ''`. A rota atual não emite `error` vazio (gate, `:125-127`), então o efeito prático hoje é nenhum; é fechar uma borda.
6. **Conflito textual com a B-59.** Ver "Fora de escopo" (sem sobreposição de arquivo conferida pelo texto da linha, branches não comparadas).

## Decisões abertas para o @po (propostas do `@sm`)

- **D1 — Forma da correção.** **Opção A (recomendada):** módulo novo `pdf-extraction-error.ts` fora de `*.client.ts`, com `PdfExtractionError` por **código** e tabela de textos (espelha `PhotoIntakeError` e `PHOTO_ERROR_MESSAGES`), mais função pura `pdfExtractionFailure`; decide por `instanceof`, como na `REL-FIX-019`. Prós: as seis mensagens ficam sob o piso e testadas por unidade (AC2); o extrator só lança códigos literais, fácil de guardar por AST (AC5); um só lugar para o texto. Contras: mexe nas seis linhas do extrator e move `MAX_PAGES` e `MAX_OCR_PAGES`. **Opção B:** `class PdfExtractionError extends Error` com a mensagem livre (`new PdfExtractionError('texto')`), textos continuam em `pdf-extractor.client.ts`. Prós: diff menor no extrator. Contras: os seis textos seguem num arquivo excluído do piso e **sem teste de unidade** (só guardrail por fonte); mensagem livre permite `new PdfExtractionError(cause.message)` (nova burla do tipo B6). **Opção C:** o extrator **embrulha** erro de terceiros em `PdfExtractionError('PDF_READ_FAILED')` (como `image-extractor.client.ts:94-96` e `:158-161`) e o componente não decide nada além de `instanceof`. Prós: padrão idêntico ao da foto. Contras: o `try/catch` entra no arquivo sem cobertura, e uma exceção fora dos `await` embrulhados escapa; o texto cru continuaria a chegar se algum caminho faltar. **Recomendação: A** (a decisão fica numa função pura testada; o componente e o extrator ficam finos).
- **D2 — Texto fixo.** **Recomendação (A):** `Não foi possível ler este PDF neste aparelho. Tente de novo ou lance o exame manualmente, mais abaixo nesta página.` Alternativa (B), sem apontar o lugar: `Não foi possível ler este PDF neste aparelho. Tente de novo ou lance o exame manualmente.` Alternativa (C), mais curta: `Não foi possível ler este PDF. Tente de novo.` (não oferece caminho). É texto de produto; decisão do `@po` ou do dono.
- **D3 — Como reconhecer cancelamento.** **Recomendação:** pela mesma regra de `photoErrorMessage` (`isAbortError`, por `name === 'AbortError'`), para os dois fluxos decidirem igual; hoje o PDF usa `instanceof DOMException` (`:93`) e a foto usa as duas formas (`:90` para a fase, `isAbortError` para o texto). Alternativa: manter `instanceof DOMException && name === 'AbortError'`. Em ambos, `AbortException` do pdf.js não é cancelamento (AC3).
- **D4 — `error` vazio (TEST-RF19-02).** **Recomendação:** vazio, só espaços e quebras de linha contam como ausente e usam `Não foi possível salvar os valores revisados.`; texto com conteúdo segue inalterado (sem `trim` no que se mostra). Alternativa: prender a semântica atual (`''` mostra vazio) com um teste, sem mudar o código; pior para quem usa (alerta que some). Decidir também se `error` que não é string (número, objeto) passa a usar a reserva: a **recomendação** é sim (`typeof error === 'string'`); hoje o gate registrou que a sonda mostra o mesmo texto para `''`, número, objeto, `null`, array e `false` (achado TEST-RF19-02 do gate), e só `null`/ausente usam a reserva.
- **D5 — Guardrail por AST ou por regex mais forte.** **Recomendação:** AST (`typescript` já é permitido em guardrails). Alternativa: só endurecer as regex como o gate sugeriu (uma `new LocalSaveResponseError(`, `doesNotMatch(/\.message\b/)` e `String(…)`, contar `setError(`); mais barato, mas regex ainda é frágil a quebra de linha e a nomes novos de variável.
- **D6 — Estimativa.** Manter 0,25 d do plano, ou 0,5 d (recomendação do `@sm`: módulo novo, seis linhas no extrator, AST com três burlas e 25 mutações).

## Fora de escopo

- **B-59** (mensagens sem acento fora da `results-local`): fica em outra branch. Conferido pelo texto da linha `:119` do plano: ela lista `reviewed-result.ts`, `server-api-response.ts`, `api-validation.ts`, `lab-submission.ts`, rotas `review`, `review/reject`, `abandon`, `status`, `exames-manuais`, `laudo-reservation.ts`, `tutores`, `pets`, `auth/redefinir-senha/concluir`, e os testes `lancamento-manual-mensagem-erro.test.ts`, `laudo-reservation-contracts.test.ts:19`, `iter002-laudo-ia-flow.test.ts:261-262`, `frontend-safety.test.ts:1164`. **Nenhum desses é tocado por esta story** e esta story não toca `reviewed-result.ts`; **não há sobreposição de arquivo** pelo texto das duas linhas. Não comparei as branches. Uma sobreposição possível é só de arquivo de **guardrail** (`rotas-e-autorizacao.test.ts`, `ui-e-textos.test.ts`) se a B-59 também mexer neles: conflito textual, não de lógica.
- **B-61** (piso de cobertura, `web/scripts/lib/coverage-floor.mjs`): sem relação.
- Mesmo defeito em **outros componentes** (observado por `grep`, não conferido a fundo): `ManualExamForm.tsx:206`, `AiResultReview.tsx:77` e `:106` (`reason instanceof Error ? reason.message : '…'`). Candidatos a linha nova do plano; o `@po` decide.
- Mudar o fluxo de foto, o extrator de foto, `photoErrorMessage` ou `PHOTO_ERROR_MESSAGES`; botão novo; trocar PDF por foto a partir desta tela; tradução das mensagens da biblioteca.
- Trocar o cliente HTTP do salvamento, timeout ou `AbortController` no envio.
- Autorização, tenancy, RLS, migrations, `supabase/`, cron, CI, E2E, `web/tests/coverage-floor.json`, calculadoras.
- Auditar produção (nenhuma consulta a banco ou storage reais; invariante 6).

## Não conferido

- O texto exato do erro de carregamento dinâmico (`import('pdfjs-dist')`, `import('tesseract.js')`) e de falta de memória no navegador; só provei que o código não os captura localmente.
- O que `pdf.getPage`, `getTextContent` e `page.render` rejeitam em cada falha (enumerei os tipos de exceção do pdf.js, não cada chamada).
- Se algum caminho do código atual entrega `AbortException` ao `catch` (não provado).
- Se a foto pode ser trocada por PDF (ou o contrário) a partir da tela de revisão; por isso o texto não menciona foto.
- Se `:53`, `:54` e `:66` do extrator são alcançáveis pela tela (o `LaudoUploader` recusa antes; o `pdfFile` gerado da foto não foi seguido).
- Cobertura numérica atual do piso e se a suíte está verde na base: nada foi executado neste levantamento.
- O comportamento em navegador real (ver "Como testar sem navegador").

## Invariantes respeitados

1. Sem PII em log, evento ou relatório: nenhum log novo; o texto é fixo e não carrega nome de arquivo nem conteúdo do laudo. 2. Nenhuma mudança de autorização ou tenancy; nenhuma rota tocada. 3. Migrations intocadas. 4. Calculadoras fora de escopo (invariante 5). 5. Nada em produção (invariante 6). 6. Sem `console.*` novo (guardrail `ui-e-textos.test.ts:613`).

## File List (prevista)

| Arquivo | Mudança |
|---|---|
| `docs/stories/REL-FIX-023.leitura-local-do-pdf-texto-fixo-para-erro-desconhecido-e-guardrail-reforcado.md` | Esta story |
| `web/src/lib/lab/local-extraction/pdf-extraction-error.ts` | (`@dev`) novo: classe, tabela, constantes, texto fixo, `pdfExtractionFailure` |
| `web/src/lib/lab/local-extraction/pdf-extractor.client.ts` | (`@dev`) só as seis construções `new Error(` viram `new PdfExtractionError('CODIGO')`; constantes compartilhadas |
| `web/src/components/lab/LocalExtractionReview.tsx` | (`@dev`) só o ramo de PDF do `catch` de `extract()` (`:93-99`) |
| `web/src/lib/lab/local-extraction/local-review.ts` | (`@dev`) `localSaveResponseMessage` trata vazio como ausente (D4) |
| `web/tests/unit/pdf-extraction-error.test.ts` (novo) e `web/tests/unit/local-review-save-message.test.ts` | (`@dev`) AC1 a AC4 e AC7 |
| `web/tests/unit/guardrails/rotas-e-autorizacao.test.ts` | (`@dev`) AC5, AC6, AC8, AC9 (ou arquivo de guardrail novo, mesma regra de import) |
| `web/tests/unit/guardrails/ui-e-textos.test.ts` | (`@dev`) AC10: módulo novo na lista de `:613-630` |
| `docs/plano-conclusao-2026-12.md` | (orquestrador/`@devops`, depois do merge) linha B-60 |

Não tocados: `reviewed-result.ts`, `lab-submission.ts`, `photo-intake.ts`, `image-extractor.client.ts`, `ocr-worker.client.ts`, rotas de API, `LaudoUploader.tsx`, `supabase/`, `web/tests/coverage-floor.json`, `package.json`.

## Estimativa

0,25 d no plano. O levantamento mostra mais trabalho que "só trocar uma linha": módulo novo com 6 códigos, seis linhas no extrator, ramo do componente, ajuste de `localSaveResponseMessage`, guardrail por AST com três reescritas de teste (B6, B7, B8) e 25 mutações. Proposta: **0,5 d** (P). Se o `@po` escolher a opção B da D1 e a regex mais forte da D5, volta perto de 0,25 d.

## Dev Agent Record

(a preencher pelo `@dev`)

## QA Results

(a preencher pelo `@qa`)

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-07 | 0.1 | Rascunho a partir do item B-60 do plano e dos achados TEST-RF19-01, TEST-RF19-02 e DOC-RF19-01 da `REL-FIX-019`: levantamento com `arquivo:linha` do `catch` da extração, das seis mensagens do extrator, do padrão de foto e dos caminhos de erro de terceiros (provados e não provados), opções D1 a D6, ACs, mutações M1 a M25 | River (@sm) |
