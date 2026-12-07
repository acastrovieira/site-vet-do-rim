# REL-FIX-023 — Leitura local do PDF: texto fixo para erro desconhecido, guardrail do AC9 reforçado e resposta com `error` vazio

**Status:** Done (2026-12-07; mesclada pelo PR #85, merge `0cea978`; gate do `@qa` PASS; CI do PR: run `47825357446` (`pull_request`, cabeça `adc188f`, tentativa 1): 12 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 1353 testes, `src/lib/**` 94.33%, 93.98% e 94.18% contra o piso 93/92/92 e `src/app/api/**` 92.45%, 87.22% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 188 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** correção de mensagem e de teste (SDC) · **Data:** 2026-12-07
**Origem:** item **B-60** de `docs/plano-conclusao-2026-12.md:120`; D6 da `REL-FIX-019` (`docs/stories/REL-FIX-019.results-local-textos-acentuados-e-texto-fixo-para-queda-de-conexao.md`); achados **TEST-RF19-01** e **TEST-RF19-02** do gate `docs/qa/gates/REL-FIX-019-results-local-textos-acentuados-e-texto-fixo-para-queda-de-conexao.yml` (as burlas B6, B7 e B8 estão em `mutations`, `:116-118`).
**Executor:** @dev · **Gate:** @qa · **Estimativa:** P, **0,5 d** (decidido pelo `@po`, D6; o plano dizia 0,25 d: ver "Texto proposto para o plano"). Sem banco, sem migration, sem E2E novo.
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

### Texto fixo para erro desconhecido (decidido pelo `@po`, D2: a proposta do `@sm`, sem mudança)

`Não foi possível ler este PDF neste aparelho. Tente de novo ou lance o exame manualmente, mais abaixo nesta página.`

Conferido antes de prometer: (i) "Tente de novo": em fase `error` o botão `Extrair parâmetros gratuitamente` reaparece (`LocalExtractionReview.tsx:204-214`); (ii) "lance o exame manualmente, mais abaixo nesta página": `LocalExtractionReview` só é montado por `LaudoUploader`, que só aparece em `web/src/app/lab/pacientes/[petId]/laudos/page.tsx:142`, e `ManualExamForm` ("Lançar Exame Manualmente", botão `+ Lançar exame manual`, `ManualExamForm.tsx:220` e `:235`) está na mesma página logo depois (`page.tsx:145`). **Não prometo foto**: a foto é outro modo de entrada, escolhido antes; não conferi que dê para trocar o PDF por foto a partir desta tela. Sem "nada foi salvo" (a extração não grava nada; o texto não precisa afirmar isso), sem `—` nem `–`, sem `fetch`, `error`, `failed`, `network`.

### Demais textos

- Cancelamento: **igual a hoje**, `Extração cancelada. O PDF não foi alterado.`, fase `idle`, reconhecido pela **mesma regra de hoje** (`reason instanceof DOMException && reason.name === 'AbortError'`, D3), agora dentro de `pdfExtractionFailure`.
- As seis mensagens próprias do extrator: **iguais palavra por palavra** (tabela do item 3), fase `error`.
- Fluxo de foto: **não muda** (`photoErrorMessage`, `:88-92`).
- Salvamento: textos de hoje; só muda o caso do `error` vazio (D4).

### Forma (decidida pelo `@po`: opção A da D1)

Arquivo novo **fora de `*.client.ts`**, `web/src/lib/lab/local-extraction/pdf-extraction-error.ts` (sob o piso de `src/lib/**`), com: `PdfExtractionErrorCode` (seis códigos), tabela `PDF_EXTRACTION_ERROR_MESSAGES` com os seis textos, `class PdfExtractionError extends Error` (como `PhotoIntakeError`), as constantes `PDF_MAX_PAGES = 20` e `PDF_MAX_OCR_PAGES = 10` (usadas nos dois lugares), o texto fixo, e a função pura `pdfExtractionFailure(reason): { cancelled: boolean; message: string }`. O extrator passa a lançar `new PdfExtractionError('CODIGO')` nas seis condições, sem mudar nenhuma condição, e **importa** as duas constantes do módulo novo (deixa de declarar `MAX_PAGES` e `MAX_OCR_PAGES` localmente; `MAX_PDF_BYTES` fica onde está). O componente chama a função no `catch` e decide a fase por `cancelled`. Nomes de código e de identificadores são sugestão; o `@dev` pode ajustar se os ACs seguirem verdadeiros. O módulo novo não tem `'use client'`, `fetch`, `console.*` nem import de `pdfjs-dist`/`tesseract.js` (precisa carregar em `node:test`).

## Critérios de Aceitação

Todos os literais são escritos **à mão** nos testes, nunca importados do código de produção. Dados sintéticos; sentinelas como `SENTINELA_INTERNA_pdf`.

1. **AC1 (erro desconhecido mostra o texto fixo):** `pdfExtractionFailure(reason).message` devolve **exatamente** `Não foi possível ler este PDF neste aparelho. Tente de novo ou lance o exame manualmente, mais abaixo nesta página.` (texto da D2) e `cancelled` é `false` para cada um destes motivos: `new Error('Invalid PDF structure.')`; `Object.assign(new Error('No password given'), { name: 'PasswordException' })`; `new Error('Setting up fake worker failed: "SENTINELA_INTERNA_pdf".')`; `new TypeError('Failed to fetch dynamically imported module: SENTINELA_INTERNA_pdf')`; `new RangeError('Array buffer allocation failed')`; `new DOMException('SENTINELA_INTERNA_pdf', 'NotReadableError')`; a string `'Error: SENTINELA_INTERNA_pdf'` (forma que o tesseract rejeita); `{ message: 'SENTINELA_INTERNA_pdf' }`; `undefined`; `null`. Em todos, a mensagem não contém `SENTINELA`, `Invalid`, `password`, `worker`, `Failed`, `Array buffer` (por `doesNotMatch`, `i`).
2. **AC2 (mensagens próprias seguem iguais):** para cada um dos seis códigos, `pdfExtractionFailure(new PdfExtractionError(código)).message` é, letra a letra, o texto da tabela do item 3 (`Apenas arquivos PDF são aceitos.`; `O PDF deve ter no máximo 10 MB.`; `O arquivo selecionado não possui assinatura PDF válida.`; `O PDF deve ter entre 1 e 20 páginas.`; `O PDF parece escaneado. O OCR local aceita até 10 páginas por vez.`; `Não foi possível preparar a página para OCR.`) e `cancelled` é `false`. Os números 20 e 10 estão **escritos à mão** no teste (não vêm das constantes). O mesmo teste confere, com literais escritos à mão, `PDF_MAX_PAGES === 20` e `PDF_MAX_OCR_PAGES === 10` (as constantes que o extrator usa nas condições; sem isso, mudar a constante sem mudar o texto sobrevive, M15).
3. **AC3 (cancelamento, D3):** `new DOMException('Operação cancelada', 'AbortError')` → `{ cancelled: true, message: 'Extração cancelada. O PDF não foi alterado.' }`. **Não** são cancelamento (recebem o texto fixo do AC1 e `cancelled: false`): o objeto `{ name: 'AbortError' }`; `Object.assign(new Error('SENTINELA_INTERNA_pdf'), { name: 'AbortError' })`; `new Error('SENTINELA')` com `name = 'AbortException'` (nome do pdf.js); `new DOMException('SENTINELA_INTERNA_pdf', 'NotReadableError')` (já no AC1).
4. **AC4 (a classe controlada se reconhece só por `instanceof`):** um `Error` comum com `name = 'PdfExtractionError'` e `code = 'PDF_NOT_PDF'`, e um objeto `{ name: 'PdfExtractionError', message: 'SENTINELA_INTERNA_pdf', code: 'PDF_NOT_PDF' }`, recebem o texto fixo do AC1 (não o da tabela). Uma `PdfExtractionError` com código fora da tabela (por cast, só no teste) também recebe o texto fixo.
5. **AC5 (o extrator só lança a classe, com código literal):** guardrail por fonte (AST, ver AC8) lê `pdf-extractor.client.ts` e confere: seis `new PdfExtractionError(` cujo único argumento é um literal de string, na ordem dos seis códigos do item 3; **nenhum** `new Error(`; **nenhum** acesso a `.message`; **nenhum** `catch` ou `.catch(`; as seis condições de hoje seguem escritas como hoje (`file.type !== 'application/pdf'`, `file.size <= 0 || file.size > MAX_PDF_BYTES`, `!isPdfSignature`, `pdf.numPages < 1 || pdf.numPages > MAX_PAGES` (ou a constante equivalente), `pdf.numPages > MAX_OCR_PAGES` (ou a constante equivalente), `!context`); `PDF_MAX_PAGES` e `PDF_MAX_OCR_PAGES` (ou os nomes escolhidos) são **importados** de `./pdf-extraction-error.ts` e **não** há declaração local de constante de páginas no extrator (nenhum `const MAX_PAGES`, `const MAX_OCR_PAGES`, nem literal `20` ou `10` numa comparação com `numPages`).
6. **AC6 (o componente usa a função na extração, prova por fonte):** guardrail por fonte (AST) isola `extract()` em `LocalExtractionReview.tsx` e confere: (a) a função e a classe vêm de `@/lib/lab/local-extraction/pdf-extraction-error`; (b) o `catch (reason)` tem **um só** `setError(` na ramificação do PDF, com argumento exato derivado da função (`pdfExtractionFailure(reason).message` ou a variável que a recebe); (c) **nenhum** acesso `.message` em `extract()`; (d) **nenhum** `reason instanceof Error`; (e) a ramificação da foto segue com `photoErrorMessage(reason)` e `setPhase(aborted ? 'idle' : 'error')`; (f) o texto `Não foi possível ler o PDF localmente.` e o literal do cancelamento **não** estão mais no componente (vivem na função testada); (g) a fase decorre de `cancelled` (`idle` se verdadeiro, `error` se falso), sem segunda regra de cancelamento no ramo do PDF (nenhum `instanceof DOMException` nem `'AbortError'` fora da ramificação da foto); (h) a promessa do texto fixo continua verdadeira: em `web/src/app/lab/pacientes/[petId]/laudos/page.tsx`, `<LaudoUploader` aparece **antes** de `<ManualExamForm` (hoje `:142` e `:145`), e o botão `Extrair parâmetros gratuitamente` continua condicionado a `phase === 'idle' || phase === 'error'` em `LocalExtractionReview.tsx` (hoje `:204`). Se alguém mover o formulário manual ou esconder o botão em erro, o guardrail cai e o texto tem de ser revisto.
7. **AC7 (TEST-RF19-02, `error` vazio ou não string, D4):** `localSaveResponseMessage({ ok: false, error: '' })`, `localSaveResponseMessage({ ok: false, error: '   ' })` e `localSaveResponseMessage({ ok: false, error: '\n\t' })` devolvem `Não foi possível salvar os valores revisados.`; `error` ausente, `null` e o corpo `null` seguem devolvendo esse texto; `error` que **não é string** (por cast, só no teste: `123`, `false`, `{}`, `['x', 'y']`) também devolve esse texto (nunca `'123'`, `'false'`, `'[object Object]'`, `'x,y'`); um `error` com texto (`Laudo não encontrado`) segue **inalterado, letra a letra**; e a mensagem final mostrada por `localSaveFailureMessage(new LocalSaveResponseError(localSaveResponseMessage({ ok: false, error: '' })))` não é vazia. O resultado nunca é string vazia.
8. **AC8 (guardrail do AC9 da `REL-FIX-019` reforçado, TEST-RF19-01, D5):** o teste `REL-FIX-019 AC9` (`web/tests/unit/guardrails/rotas-e-autorizacao.test.ts:648-675`) é **mantido sem edição**; a prova nova vai num **arquivo de guardrail novo** (sugestão: `web/tests/unit/guardrails/leitura-local-erros.test.ts`), que abre com o cabeçalho exigido por `guardrails-sem-import.test.ts:58-64` e só importa `node:*` e `typescript` (`:14`). Ela é **estrutural por AST** (`ts.createSourceFile`, como `guardrails-sem-import.test.ts:21`) sobre `saveReviewedResults`: (a) **exatamente uma** `new LocalSaveResponseError(` em todo o corpo da função, com argumento exato `localSaveResponseMessage(body)`; (b) **nenhum** acesso a propriedade chamado `message` em todo o corpo (nem em `cause`, `err`, `e`, nem em `reason`); (c) **exatamente uma** chamada `.catch(` no corpo, a de hoje (`sent.json().catch(() => null)`, `LocalExtractionReview.tsx:161`): receptor `sent.json()`, callback **sem parâmetros** e com corpo `null`; **nenhuma** outra `.catch(`, **nenhuma** `.then(`, e um só `CatchClause` na função; (d) **nenhum** `String(`, `.toString(`, `JSON.stringify(` nem template literal (`` ` ``) cujo conteúdo referencie o parâmetro de um `catch` ou de um callback de `.catch(` (os usos de hoje, `JSON.stringify(buildLocalReviewBody(...))` em `:159` e o template da URL em `:155`, não referenciam e continuam permitidos); (e) **um só** `setError(` dentro do `catch`, contado por nó de chamada (não por regex de linha), com argumento exato `localSaveFailureMessage(reason)`, e **toda** referência ao identificador `reason` dentro do `catch` é esse argumento (nenhum outro uso); (f) as demais condições do teste atual (`setPhase('review')`, nada de `setDraft`/`setConfirmed`/`submitter.reset` no `catch`) seguem. O teste **falha** (não passa vazio) se a função, o `catch` ou a classe não forem encontrados.
9. **AC9 (as burlas B6, B7 e B8 caem):** o teste de AC8 falha, uma a uma, para as reescritas do gate (`mutations`, `:116-118`), aplicadas em cópia do componente: **B6** `fetch(...).catch((cause: Error) => { throw new LocalSaveResponseError(cause.message) })` dentro do envio; **B7** `fetch(...).catch((cause: unknown) => { throw new LocalSaveResponseError(String(cause)) })` dentro do envio; **B8** no `catch`, depois do `setError` correto, `if (reason instanceof TypeError) setError(⏎ String(reason))` (quebra de linha). Cada uma é um teste do próprio guardrail, que roda o verificador sobre uma **string de fonte alterada** (a lógica do verificador vive no arquivo de guardrail, como função local, e é chamada com o fonte real e com o fonte alterado; não importa código de produção).
10. **AC10 (módulo novo sob as regras dos módulos locais):** `pdf-extraction-error.ts` entra na lista do guardrail `AC12/AC4` de `web/tests/unit/guardrails/ui-e-textos.test.ts:613-630` (sem `fetch(`, `XMLHttpRequest`, `console.*`, `openai|gemini|cdn.jsdelivr|unpkg`); `guardrails-sem-import.test.ts` e `csp-e-headers.test.ts:258-304` seguem verdes sem edição de lógica.
11. **AC11 (invariantes e escopo):** sem PII em log, evento ou relatório (nenhum `console.*` novo; o texto fixo não carrega dado do erro nem nome de arquivo); nenhuma mudança de autorização, tenancy, RLS ou cliente de serviço; nenhum `supabase/`, `package.json`, `web/tests/coverage-floor.json`, rota de API ou calculadora; nenhum comportamento do fluxo de foto muda; `git diff --name-only` mostra só os arquivos da File List.
12. **AC12 (falha antes, passa depois):** o `@dev` registra no Dev Agent Record a saída dos testes de AC1 a AC10 **falhando** contra o código sem a mudança e **passando** depois. O teste do AC1 deve falhar antes especificamente porque a tela mostraria `reason.message` (o `:98` atual).
13. **AC13 (gate):** da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes, e o piso de `web/tests/coverage-floor.json` respeitado (`Piso de cobertura: OK.`): a lógica nova mora em `src/lib/**` fora de `*.client.ts` e é coberta por AC1 a AC4 e AC7.
14. **AC14 (mutações):** ver a tabela (M1 a M30); cada uma derruba ao menos um teste; sobrevivente vira teste novo ou é declarada equivalente com o motivo.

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
| M25 | `phase`: cancelamento deixa a tela em `error` (em vez de `idle`), ou erro desconhecido deixa em `idle` | AC6 (g) |
| M26 | (`@po`) Reconhecer cancelamento só por `name === 'AbortError'` (aceitar objeto ou `Error` comum com esse nome) ou só por `instanceof DOMException` (aceitar `NotReadableError`) | AC3 |
| M27 | (`@po`) Manter `const MAX_PAGES = 20` ou `const MAX_OCR_PAGES = 10` local no extrator (duas fontes de verdade), ou comparar `numPages` com literal | AC5 |
| M28 | (`@po`) Em `localSaveResponseMessage`, aceitar `error` não string (`123` vira `'123'`) | AC7 |
| M29 | (`@po`) Trocar `sent.json().catch(() => null)` por `.catch((cause) => …)` que use o parâmetro, ou acrescentar uma segunda `.catch(` | AC8 (c) |
| M30 | (`@po`) Mover `<ManualExamForm` para antes de `<LaudoUploader` em `laudos/page.tsx`, ou tirar `phase === 'error'` da condição do botão de extração | AC6 (h) |

## Tarefas

- [x] 1. Reproduzir o vermelho: escrever à mão os testes de AC1 a AC4 e AC7 e rodá-los contra a base (a função ainda não existe; a prova do vermelho de AC1 é o `:98` atual, que repassa `reason.message`); guardar a saída (AC12).
- [x] 2. Criar `web/src/lib/lab/local-extraction/pdf-extraction-error.ts` (classe, tabela, constantes, texto fixo, `pdfExtractionFailure`), sem `fetch`, `console.*` nem `'use client'` (AC1 a AC4, AC10).
- [x] 3. `pdf-extractor.client.ts`: trocar só as seis construções `new Error(...)` por `new PdfExtractionError('CODIGO')` e usar as constantes compartilhadas, sem mudar condição nem ordem (AC5).
- [x] 4. `LocalExtractionReview.tsx`: o ramo de PDF do `catch` de `extract()` usa `pdfExtractionFailure`; fase `idle` se `cancelled`, `error` se não (AC6). Nenhuma outra linha muda.
- [x] 5. `local-review.ts`: `localSaveResponseMessage` trata vazio e só espaços como ausente (AC7, conforme D4).
- [x] 6. Guardrails por AST (AC5, AC6, AC8, AC9) num arquivo de guardrail novo, com o cabeçalho obrigatório, e atualização da lista de `ui-e-textos.test.ts` (AC10); incluir o teste do verificador contra as fontes alteradas B6, B7 e B8.
- [x] 7. Rodar, da raiz, `npm run lint`, `npm run typecheck`, `npm test`; registrar cobertura antes e depois (AC13).
- [x] 8. Preparar para o `@qa` as mutações M1 a M30 (comando e diff de cada uma), rodar e registrar (AC14).
- [x] 9. `git diff --name-only`, File List, Dev Agent Record, Change Log (AC11).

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
6. **Conflito textual com a B-59.** Ver "Fora de escopo" e "Riscos julgados pelo @po" (sem sobreposição de arquivo pela lista da B-59; os guardrails novos desta story vão para arquivo próprio).

## Decisões abertas para o @po (propostas do `@sm`; decididas em "Decisões do @po")

- **D1 — Forma da correção.** **Opção A (recomendada):** módulo novo `pdf-extraction-error.ts` fora de `*.client.ts`, com `PdfExtractionError` por **código** e tabela de textos (espelha `PhotoIntakeError` e `PHOTO_ERROR_MESSAGES`), mais função pura `pdfExtractionFailure`; decide por `instanceof`, como na `REL-FIX-019`. Prós: as seis mensagens ficam sob o piso e testadas por unidade (AC2); o extrator só lança códigos literais, fácil de guardar por AST (AC5); um só lugar para o texto. Contras: mexe nas seis linhas do extrator e move `MAX_PAGES` e `MAX_OCR_PAGES`. **Opção B:** `class PdfExtractionError extends Error` com a mensagem livre (`new PdfExtractionError('texto')`), textos continuam em `pdf-extractor.client.ts`. Prós: diff menor no extrator. Contras: os seis textos seguem num arquivo excluído do piso e **sem teste de unidade** (só guardrail por fonte); mensagem livre permite `new PdfExtractionError(cause.message)` (nova burla do tipo B6). **Opção C:** o extrator **embrulha** erro de terceiros em `PdfExtractionError('PDF_READ_FAILED')` (como `image-extractor.client.ts:94-96` e `:158-161`) e o componente não decide nada além de `instanceof`. Prós: padrão idêntico ao da foto. Contras: o `try/catch` entra no arquivo sem cobertura, e uma exceção fora dos `await` embrulhados escapa; o texto cru continuaria a chegar se algum caminho faltar. **Recomendação: A** (a decisão fica numa função pura testada; o componente e o extrator ficam finos).
- **D2 — Texto fixo.** **Recomendação (A):** `Não foi possível ler este PDF neste aparelho. Tente de novo ou lance o exame manualmente, mais abaixo nesta página.` Alternativa (B), sem apontar o lugar: `Não foi possível ler este PDF neste aparelho. Tente de novo ou lance o exame manualmente.` Alternativa (C), mais curta: `Não foi possível ler este PDF. Tente de novo.` (não oferece caminho). É texto de produto; decisão do `@po` ou do dono.
- **D3 — Como reconhecer cancelamento.** **Recomendação:** pela mesma regra de `photoErrorMessage` (`isAbortError`, por `name === 'AbortError'`), para os dois fluxos decidirem igual; hoje o PDF usa `instanceof DOMException` (`:93`) e a foto usa as duas formas (`:90` para a fase, `isAbortError` para o texto). Alternativa: manter `instanceof DOMException && name === 'AbortError'`. Em ambos, `AbortException` do pdf.js não é cancelamento (AC3).
- **D4 — `error` vazio (TEST-RF19-02).** **Recomendação:** vazio, só espaços e quebras de linha contam como ausente e usam `Não foi possível salvar os valores revisados.`; texto com conteúdo segue inalterado (sem `trim` no que se mostra). Alternativa: prender a semântica atual (`''` mostra vazio) com um teste, sem mudar o código; pior para quem usa (alerta que some). Decidir também se `error` que não é string (número, objeto) passa a usar a reserva: a **recomendação** é sim (`typeof error === 'string'`); hoje o gate registrou que a sonda mostra o mesmo texto para `''`, número, objeto, `null`, array e `false` (achado TEST-RF19-02 do gate), e só `null`/ausente usam a reserva.
- **D5 — Guardrail por AST ou por regex mais forte.** **Recomendação:** AST (`typescript` já é permitido em guardrails). Alternativa: só endurecer as regex como o gate sugeriu (uma `new LocalSaveResponseError(`, `doesNotMatch(/\.message\b/)` e `String(…)`, contar `setError(`); mais barato, mas regex ainda é frágil a quebra de linha e a nomes novos de variável.
- **D6 — Estimativa.** Manter 0,25 d do plano, ou 0,5 d (recomendação do `@sm`: módulo novo, seis linhas no extrator, AST com três burlas e 25 mutações).

## Validação do @po (Pax, 2026-12-07, worktree em `a226293`, árvore `web/` igual a `1c67568`)

**Veredito: GO, 9/10.** Status Draft → Ready. D1 a D6 fechadas em "Decisões do @po"; os ACs, as mutações e o comportamento esperado já trazem os literais finais. Nenhuma decisão em aberto para o `@dev`.

**Integridade do arquivo (aviso de "arquivo mudou em disco" relatado pelo `@sm`):** conferida antes da validação. `git status --porcelain` vazio em `local/b60`; o arquivo lido é idêntico a `git show HEAD:<caminho>` (`diff` sem saída); 251 linhas; os 23 títulos (o H1 e 22 seções e subseções) aparecem uma vez cada, na ordem esperada (Problema → Change Log), sem seção truncada nem duplicada; a tabela de mutações tinha M1 a M25 contínuos.

### Checklist de 10 pontos (`validate-next-story`)

| # | Ponto | Nota | Observação |
|---|---|---|---|
| 1 | Título e objetivo claros | 1 | Três defeitos pequenos e nomeados: texto cru na extração do PDF, guardrail burlável (TEST-RF19-01), `error` vazio (TEST-RF19-02) |
| 2 | Descrição completa | 1 | Levantamento com `arquivo:linha` conferido pelo `@po` (abaixo): `catch` da extração, seis mensagens, padrão da foto, caminhos de terceiros com fonte da biblioteca |
| 3 | Critérios de aceite testáveis | 1 | Literais à mão, sentinelas, vermelho antes; ajustados nesta validação: AC8 (c) proibia toda `.catch(` e reprovaria o código atual (`:161`); AC2 não pegava constante mudada sem texto mudado; AC3/AC6/AC7 fechados pelas decisões |
| 4 | Escopo dentro e fora | 1 | Fora: foto, B-59, B-61, cliente HTTP, E2E; achado fora de escopo destinado (B-65) |
| 5 | Dependências | 1 | B-40 (`REL-FIX-019`) na base; B-59 em paralelo sem arquivo comum (julgado abaixo) |
| 6 | Estimativa | 1 | 0,5 d (D6), compatível com módulo novo, guardrail por AST com três fontes alteradas e 30 mutações |
| 7 | Valor | 1 | Tela em português para PDF com senha ou corrompido; borda do alerta vazio fechada |
| 8 | Riscos | 1 | Promessa de localização do texto (agora presa por AC6 (h)), forma da classe, cancelamento de terceiros, limite da prova por fonte, B-59 |
| 9 | Critério de pronto | 1 | AC12 (vermelho antes, verde depois), AC13 (gate e piso), AC14 (M1 a M30) |
| 10 | Alinhamento com plano e com o código | 0,5 | Linha B-60 coberta e ampliada sem invenção (TEST-RF19-01/02 já estavam na linha); meio ponto a menos pelo AC8 (c) que contradizia o código e pela dúvida deixada aberta sobre `:53`, `:54`, `:66`, resolvida abaixo |

Total 9,5, arredondado para 9.

### Fatos conferidos no código pelo `@po` (base `1c67568`)

- **`catch` da extração** (`LocalExtractionReview.tsx:87-99`): texto do levantamento correto letra a letra, inclusive `:93` (`instanceof DOMException && name === 'AbortError'`), `:95` e `:98`. O ramo da foto (`:88-92`) decide a fase por `instanceof DOMException` (`:90`) e o texto por `photoErrorMessage` (que usa `name`): duas regras no mesmo ramo, fora de escopo.
- **`catch` do salvamento** (`:168-173`) e `:163-165`: confere; `sent.json().catch(() => null)` existe em `:161` (motivo do ajuste do AC8 (c)).
- **Botão de tentar de novo:** `:204-214`, renderizado com `phase === 'idle' || phase === 'error'`; o alerta (`:236-241`) fica visível junto. Confirmado.
- **Lançamento manual na mesma página, abaixo:** `laudos/page.tsx:142` (`<LaudoUploader`) e `:145` (`<ManualExamForm`), sem condição; `LocalExtractionReview` só é montado por `LaudoUploader.tsx:726`, e `LaudoUploader` só aparece em `laudos/page.tsx:142` (`grep` de `<LaudoUploader` em `web/src`). Título `Lançar Exame Manualmente (Sem PDF / Custo Zero IA)` (`ManualExamForm.tsx:220`) e botão `+ Lançar exame manual` (`:235`). Confirmado. A tela não oferece trocar o PDF por foto dentro da revisão local (não há tal controle em `LocalExtractionReview.tsx`); o texto não promete foto.
- **Seis mensagens** (`pdf-extractor.client.ts`): linhas e textos exatos conferidos: `:53`, `:54`, `:66`, `:86` (template com `MAX_PAGES`, `:14` = 20), `:109` (template com `MAX_OCR_PAGES`, `:15` = 10), `:132`. Nenhum `catch` no arquivo (só `try/finally`, `:84`, `:115`). Confirmado.
- **`:53`, `:54`, `:66` pela tela (o `@sm` deixou "não provado"):** no modo foto o extrator de PDF **não** é chamado (`LocalExtractionReview.tsx:82-84` escolhe `extractLocalDraftFromImage` quando há `photoImage`; `LaudoUploader.tsx:232` define `pdfFile` junto com a foto); no modo PDF, `handleFile` (`LaudoUploader.tsx:170-196`) recusa tipo, tamanho e assinatura antes de `setPdfFile` (`:198`). Logo são defesa em profundidade, inalcançáveis pela tela de hoje; continuam iguais palavra por palavra (AC2).
- **Padrão da foto** (`photo-intake.ts`): tabela `:59-75`, `PhotoIntakeError` `:77-85`, `photoErrorMessage` `:93-97`, `isAbortError` `:99-103` por `name`. Confirmado.
- **`local-review.ts`:** `:106`, `:114`, `:117-122`, `:125-127` (`body?.error ?? FALLBACK`: vazio passa), `:135-138`. Confirmado.
- **pdf.js 6.2.108** (`web/package.json:56`; `node_modules/pdfjs-dist/package.json:3`): `BaseException.prototype = new Error()` (`build/pdf.mjs:413-421`), logo as subclasses são `instanceof Error`; `wrapReason` em `:8585-8605`; `AbortException` com `name 'AbortException'` em `:451-455`; `Setting up fake worker failed` em `:16162`; `No password given` em `build/pdf.worker.mjs:38791` (também `:58150`, `:58181`); `Invalid PDF structure.` em `:58708`. Confirmado por amostragem.
- **tesseract.js 7.0.0** (`web/package.json:62`): `createWorker.js:210-211` rejeita a promessa com `data`; `worker-script/index.js:314`, `:442`, `:473`, `:484`, `:530` enviam `err.toString()` (string). Confirmado. Detalhe a mais: sem `errorHandler`, `createWorker.js:216-218` também faz `throw Error(data)` dentro do manipulador de mensagem, fora da promessa (não chega ao `catch` da tela; vira erro não tratado no console do navegador, sem efeito no texto).
- **Guardrails:** `guardrails-sem-import.test.ts:14` permite `node:*` e `typescript`; `:58-64` exige cabeçalho em todo `*.test.ts` da pasta; `rotas-e-autorizacao.test.ts:648-675` é o AC9 da `REL-FIX-019`; `ui-e-textos.test.ts:613-630` é a lista dos módulos locais. Confirmado.
- **Piso:** `web/tests/coverage-floor.json`, `src/lib/**` 93/92/92, exclui `src/lib/**/*.client.ts`. Confirmado.
- **Gate da `REL-FIX-019`:** B6, B7, B8 em `:116-118`; análise de X2 (`error` vazio e não string) em `:119-127`. Confirmado.

### Riscos julgados pelo @po

1. **Sobreposição com a B-59 (`REL-FIX-021`, outra branch):** pelos arquivos que ela edita (guardrail novo próprio, `frontend-safety.test.ts`, `local-extraction.test.ts`, oito arquivos de `src/lib/**` com `reviewed-result.ts`), **não há arquivo comum** com a File List desta story. Para não criar um, esta story põe os guardrails novos em arquivo próprio (AC8) e só acrescenta uma linha à lista de `ui-e-textos.test.ts`. Única interação de comportamento: a B-59 muda textos que o servidor devolve em `error` e que passam por `localSaveResponseMessage`; o AC7 usa literal sintético (`Laudo não encontrado`), não um texto da rota, logo não conflita. Se as duas acabarem tocando o mesmo arquivo de guardrail, o conflito é textual (merge), não de lógica. Ordem de merge indiferente. **Não comparei as branches.**
2. **Invariante 7 (sem PII):** o texto fixo não interpola nada (nem nome de arquivo nem trecho do erro); nenhum `console.*` novo (AC10, AC11). A mudança **reduz** exposição: hoje `Setting up fake worker failed: "…"` embute texto de outro erro. Aceito.
3. **Texto das seis mensagens próprias não muda:** preso por AC2 (literais à mão, constantes conferidas) e AC5 (código literal, condições iguais); mutações M5, M6, M14, M15, M27.
4. **Cancelamento durante o OCR pode deixar a tela presa (observação lateral, não provada em navegador, fora de escopo):** o sinal de cancelamento encerra o worker (`ocr-worker.client.ts:56-61`), e o `terminate` do tesseract (`createWorker.js:188-199`, `worker/browser/terminateWorker.js`) só chama `worker.terminate()`, sem rejeitar as promessas pendentes; um `await worker.recognize(canvas)` em curso (`pdf-extractor.client.ts:134`, e `image-extractor.client.ts:148` na foto) poderia nunca terminar, deixando a fase em `extracting`. Não há teste de cancelamento em `web/tests/e2e` (`grep` de `Cancelar`/`cancelada`). Encaminhado ao orquestrador para a prova em navegador do dono (A-09); não muda esta story.

## Decisões do @po (2026-12-07)

- **D1 — Forma: opção A.** Módulo novo `pdf-extraction-error.ts` fora de `*.client.ts`, classe com **código** e tabela, função pura que decide por `instanceof`. Razões: (i) a decisão e as seis mensagens ficam sob o piso de `src/lib/**` e testadas por unidade (AC2), enquanto na B os textos ficariam num arquivo excluído do piso e só sob guardrail; (ii) o texto das seis mensagens fica preso letra a letra por teste de unidade, o que é **mais** seguro que hoje, apesar de os literais mudarem de arquivo; (iii) construtor por código fecha a burla `new PdfExtractionError(cause.message)` por tipo (o argumento é a união dos seis códigos), que na B ficaria aberta; (iv) a C põe `try/catch` em arquivo sem cobertura e deixa escapar o que não estiver embrulhado. Custo aceito: diff um pouco maior (módulo novo de ~40 linhas, seis linhas e duas constantes no extrator). Ajuste do `@po`: o extrator importa as constantes e não as declara (AC5, M27), e o teste confere os valores (AC2, M15).
- **D2 — Texto fixo:** `Não foi possível ler este PDF neste aparelho. Tente de novo ou lance o exame manualmente, mais abaixo nesta página.` Razões: curto (duas frases), português com acento, sem jargão nem detalhe interno; "neste aparelho" já é o termo da tela de foto (`PHOTO_DECODE_FAILED`, `photo-intake.ts:69`) e o cabeçalho do componente fala em "dispositivo"/"neste navegador", então não introduz palavra nova (rejeitei "localmente": é jargão e era o defeito do texto antigo); "Tente de novo" é verdade porque o botão reaparece em fase `error` (`:204`); "lance o exame manualmente, mais abaixo nesta página" é verdade porque o formulário manual está logo abaixo (`page.tsx:145`) e ecoa o título dele ("Lançar Exame Manualmente"). Não promete foto nem diz "nada foi salvo". A promessa de localização passa a ser presa por guardrail (AC6 (h), M30), o que tira o principal motivo para a alternativa B. Para PDF com senha ou corrompido, "Tente de novo" não resolve, mas o "ou" dá o caminho que resolve; distinguir esses casos exigiria decidir por nome de classe de terceiro, que esta story proíbe.
- **D3 — Cancelamento: manter `reason instanceof DOMException && reason.name === 'AbortError'`** (a regra de hoje, `:93`). Razões: a única fonte de cancelamento do fluxo do PDF é `assertNotAborted` (`ocr-worker.client.ts:22-24`), que lança exatamente `DOMException` com `AbortError`; o sinal não é repassado ao pdf.js nem ao `fetch`, então nenhum terceiro precisa ser reconhecido; `name === 'AbortError'` sozinho faria um erro de terceiro (ou um objeto) com esse nome virar "Extração cancelada. O PDF não foi alterado." com fase `idle`, escondendo uma falha real; e esta story é de texto, não deve alargar a semântica de cancelamento. A divergência com a foto (que usa as duas regras no mesmo ramo) fica registrada, fora de escopo. `DOMException` é global no Node em uso (os testes de foto já a usam em `photo-intake.test.ts`).
- **D4 — `error` vazio e não string: usam a reserva.** `localSaveResponseMessage` devolve `body.error` **somente** se for `string` com algum caractere que não seja espaço (`trim() !== ''`), e devolve o texto **original**, sem aparar; qualquer outro caso (ausente, `null`, `''`, só espaços ou quebras, número, booleano, objeto, array) devolve `Não foi possível salvar os valores revisados.`. Razões: alerta vazio é falha silenciosa; `'[object Object]'` ou `'123'` na tela é pior que a reserva; a rota hoje não emite nenhum desses casos (gate da `REL-FIX-019`, `:119-127`), então o efeito prático é só fechar a borda. AC7, M16 a M18, M28.
- **D5 — Guardrail por AST com `typescript`.** Permitido: `guardrails-sem-import.test.ts:14` (`ALLOWED_RUNTIME_MODULE = /^(node:[a-z/_]+|typescript)$/`) e o próprio arquivo já importa `typescript` (`:10`), como `inventario-handlers-de-rota.test.ts:18`. Regex mais forte continuaria frágil a quebra de linha (B8 é exatamente isso) e a nomes novos. Em arquivo novo com o cabeçalho de `:13` (exigido em `:58-64`), para não tocar os arquivos que a B-59 pode tocar. O verificador vive no arquivo de guardrail e é exercitado contra o fonte real e contra as fontes alteradas B6, B7, B8 (AC9).
- **D6 — Estimativa: 0,5 d.** Módulo novo, seis linhas e duas constantes no extrator, ramo do componente, `localSaveResponseMessage`, guardrail por AST com três fontes alteradas e 30 mutações não cabem em 0,25 d com vermelho e verde registrados. Texto da linha B-60 ajustado em "Texto proposto para o plano".

### Achado fora de escopo do `@sm` (decisão do @po): vira linha nova, **B-65**

- **`AiResultReview.tsx:77` e `:106`: defeito real.** O `try` contém `fetch` sem tratamento próprio (`:64-69`, `:94-98`); com a conexão caída o `fetch` rejeita com o `TypeError` do navegador e o `catch` mostra `reason.message` (texto em inglês do navegador). Também cai ali qualquer exceção de `onConfirmed`/`onRejected` (`:74`, `:103`). O texto do servidor (`throw new Error(body?.error ?? '…')`, `:72`, `:101`) é intencional e passa pelo mesmo caminho; `body?.error` vazio deixaria o alerta vazio (mesma borda da D4). É o mesmo defeito que a `REL-FIX-019` corrigiu no salvamento local. Não entra nesta story: é outra tela (revisão da leitura por IA), com outra rota e outra decisão de texto (a revisão tem de dizer se a confirmação pode ter sido gravada; não conferi a idempotência de `/review` e `/review/reject`), e entraria em arquivos que a B-59 toca indiretamente pelos textos das rotas `review` e `review/reject`.
- **`ManualExamForm.tsx:206`: não é defeito alcançável hoje.** O `try` (`:181-204`) chama `submitter.submit` com `requestJsonMutation` (`web/src/lib/client-mutation.ts:27-93`), que captura toda falha de rede, timeout e JSON (`:85-89`) e nunca rejeita; `createIdempotentSubmitter` (`lab-submission.ts:100-117`) só repassa. Sobram exceções do próprio código depois do sucesso (`resetForm`, `router.refresh`), sem texto de terceiro conhecido. Entra na B-65 só como alinhamento (uma linha), para que um guardrail único possa proibir o padrão em todos os componentes.
- **Texto da linha (6 colunas, 7 barras), para o orquestrador colar na tabela B do plano (a última linha B nesta base é a B-61; B-62 a B-64 não aparecem em `docs/plano-conclusao-2026-12.md` em `1c67568`, número B-65 dado pelo orquestrador):**

| B-65 | Revisão da leitura por IA (`web/src/components/lab/AiResultReview.tsx:77` e `:106`): ao confirmar ou descartar a leitura com a conexão caída, a tela mostra o texto cru do navegador (em inglês), porque o `catch` faz `reason instanceof Error ? reason.message : '…'` e o `fetch` (`:64`, `:94`) não tem tratamento próprio; também cai ali exceção de `onConfirmed`/`onRejected`. O texto do servidor (`body?.error`, `:72`, `:101`) é intencional e segue; `error` vazio ou não string passa a usar a reserva (como a D4 da `REL-FIX-023`). Dar o padrão da `REL-FIX-019`: classe controlada para a resposta do servidor e texto fixo em português para o resto, sem afirmar se a confirmação foi ou não gravada sem conferir a idempotência de `review` e `review/reject`. Junto, só alinhamento, `web/src/components/lab/ManualExamForm.tsx:206` (mesmo padrão; hoje inalcançável por rede porque `requestJsonMutation`, `web/src/lib/client-mutation.ts:85-89`, nunca rejeita) e um guardrail que proíbe `instanceof Error ? … .message` em `setError`/`setErrorMessage` de `web/src/components/**`. Origem: achado fora de escopo da `REL-FIX-023` (B-60). Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-60 | 0,25 d | Teste que falha antes e passa depois: queda de conexão ao confirmar e ao descartar mostra o texto fixo e nunca `reason.message`; texto do servidor segue letra a letra; `error` vazio usa a reserva; guardrail sem nenhuma ocorrência do padrão em `web/src/components/**`; `lint`, `typecheck` e `test` verdes |

### Perguntas para o dono (não bloqueiam)

1. O texto fixo (D2) está bom para a equipe da clínica? Alternativa sem localização, se preferir: `Não foi possível ler este PDF neste aparelho. Tente de novo ou lance o exame manualmente.` Trocar depois custa só o literal do AC1 (e o AC6 (h) pode sair).
2. Na prova em navegador (A-09), conferir também o cancelamento durante o OCR de um PDF escaneado (risco 4 acima): a tela sai de "OCR local na página…"?

### Invariantes conferidos pelo `@po`

Sem banco, migration, rota de API, autorização, tenancy ou cliente de serviço; sem calculadora; nada em produção; sem PII (texto fixo sem interpolação, nenhum log novo). Nenhuma edição em `.aiox-core/`, plano, gates ou código nesta validação.

## Fora de escopo

- **B-59** (mensagens sem acento fora da `results-local`): fica em outra branch. Conferido pelo texto da linha `:119` do plano: ela lista `reviewed-result.ts`, `server-api-response.ts`, `api-validation.ts`, `lab-submission.ts`, rotas `review`, `review/reject`, `abandon`, `status`, `exames-manuais`, `laudo-reservation.ts`, `tutores`, `pets`, `auth/redefinir-senha/concluir`, e os testes `lancamento-manual-mensagem-erro.test.ts`, `laudo-reservation-contracts.test.ts:19`, `iter002-laudo-ia-flow.test.ts:261-262`, `frontend-safety.test.ts:1164`. **Nenhum desses é tocado por esta story** e esta story não toca `reviewed-result.ts`; **não há sobreposição de arquivo** pelo texto das duas linhas. Não comparei as branches. Uma sobreposição possível é só de arquivo de **guardrail** (`rotas-e-autorizacao.test.ts`, `ui-e-textos.test.ts`) se a B-59 também mexer neles: conflito textual, não de lógica.
- **B-61** (piso de cobertura, `web/scripts/lib/coverage-floor.mjs`): sem relação.
- Mesmo padrão em **outros componentes**: `AiResultReview.tsx:77` e `:106` (defeito real) e `ManualExamForm.tsx:206` (alinhamento): conferidos e destinados à linha nova **B-65** pelo `@po` (ver "Achado fora de escopo do `@sm`"). Esta story não os toca.
- Cancelamento durante o OCR que pode deixar a tela presa em `extracting` (risco 4 de "Riscos julgados pelo @po"): observação lateral, não provada, para a prova em navegador.
- Unificar a regra de cancelamento do ramo da foto (`:90` e `isAbortError`).
- Mudar o fluxo de foto, o extrator de foto, `photoErrorMessage` ou `PHOTO_ERROR_MESSAGES`; botão novo; trocar PDF por foto a partir desta tela; tradução das mensagens da biblioteca.
- Trocar o cliente HTTP do salvamento, timeout ou `AbortController` no envio.
- Autorização, tenancy, RLS, migrations, `supabase/`, cron, CI, E2E, `web/tests/coverage-floor.json`, calculadoras.
- Auditar produção (nenhuma consulta a banco ou storage reais; invariante 6).

## Não conferido

- O texto exato do erro de carregamento dinâmico (`import('pdfjs-dist')`, `import('tesseract.js')`) e de falta de memória no navegador; só provei que o código não os captura localmente.
- O que `pdf.getPage`, `getTextContent` e `page.render` rejeitam em cada falha (enumerei os tipos de exceção do pdf.js, não cada chamada).
- Se algum caminho do código atual entrega `AbortException` ao `catch` (não provado).
- Se a foto pode ser trocada por PDF (ou o contrário) a partir da tela de revisão; por isso o texto não menciona foto. (`@po`: `LocalExtractionReview.tsx` não tem tal controle; o texto segue sem foto.)
- ~~Se `:53`, `:54` e `:66` do extrator são alcançáveis pela tela.~~ Resolvido pelo `@po`: não são, pela tela de hoje (ver "Fatos conferidos no código pelo `@po`"); seguem como defesa em profundidade.
- Cobertura numérica atual do piso e se a suíte está verde na base: nada foi executado neste levantamento.
- O comportamento em navegador real (ver "Como testar sem navegador").

## Invariantes respeitados

1. Sem PII em log, evento ou relatório: nenhum log novo; o texto é fixo e não carrega nome de arquivo nem conteúdo do laudo. 2. Nenhuma mudança de autorização ou tenancy; nenhuma rota tocada. 3. Migrations intocadas. 4. Calculadoras fora de escopo (invariante 5). 5. Nada em produção (invariante 6). 6. Sem `console.*` novo (guardrail `ui-e-textos.test.ts:613`).

## File List (real, `git diff --name-only 1c67568`)

| Arquivo | Mudança |
|---|---|
| `docs/stories/REL-FIX-023.leitura-local-do-pdf-texto-fixo-para-erro-desconhecido-e-guardrail-reforcado.md` | Esta story (tarefas, Dev Agent Record, File List, Change Log, Status) |
| `web/src/lib/lab/local-extraction/pdf-extraction-error.ts` | Novo: `PdfExtractionErrorCode`, `PDF_EXTRACTION_ERROR_MESSAGES`, `PdfExtractionError`, `PDF_MAX_PAGES`, `PDF_MAX_OCR_PAGES`, `PDF_EXTRACTION_UNKNOWN_MESSAGE`, `PDF_EXTRACTION_CANCELLED_MESSAGE`, `pdfExtractionFailure` |
| `web/src/lib/lab/local-extraction/pdf-extractor.client.ts` | Seis `new Error(...)` viram `new PdfExtractionError('CODIGO')`; `MAX_PAGES` e `MAX_OCR_PAGES` locais saem; condições iguais com as constantes importadas |
| `web/src/components/lab/LocalExtractionReview.tsx` | Import de `pdfExtractionFailure` e ramo do PDF do `catch` de `extract()` |
| `web/src/lib/lab/local-extraction/local-review.ts` | `localSaveResponseMessage` (D4) |
| `web/tests/unit/pdf-extraction-error.test.ts` | Novo: AC1 a AC4 |
| `web/tests/unit/local-review-save-message.test.ts` | Teste novo do AC7 (os testes da `REL-FIX-019` sem edição) |
| `web/tests/unit/guardrails/leitura-local-erros.test.ts` | Novo: AC5, AC6 (a a h), AC8, AC9, AC10 (módulo sem `'use client'`, import, log nem rede) e autotestes do verificador com fontes alteradas |
| `web/tests/unit/guardrails/ui-e-textos.test.ts` | AC10: uma linha na lista do `AC12/AC4` |

Nenhum outro arquivo mudou (`rotas-e-autorizacao.test.ts`, `laudos/page.tsx`, `LaudoUploader.tsx`, `AiResultReview.tsx`, `ManualExamForm.tsx`, `photo-intake.ts`, `supabase/`, `package.json` e `web/tests/coverage-floor.json` intocados). A linha do plano (B-60 ajustada e B-65 nova) segue para o orquestrador.

## File List (prevista)

| Arquivo | Mudança |
|---|---|
| `docs/stories/REL-FIX-023.leitura-local-do-pdf-texto-fixo-para-erro-desconhecido-e-guardrail-reforcado.md` | Esta story |
| `web/src/lib/lab/local-extraction/pdf-extraction-error.ts` | (`@dev`) novo: classe, tabela, constantes, texto fixo, `pdfExtractionFailure` |
| `web/src/lib/lab/local-extraction/pdf-extractor.client.ts` | (`@dev`) só as seis construções `new Error(` viram `new PdfExtractionError('CODIGO')`; constantes de páginas importadas do módulo novo (sem declaração local) |
| `web/src/components/lab/LocalExtractionReview.tsx` | (`@dev`) só o ramo de PDF do `catch` de `extract()` (`:93-99`) e o import |
| `web/src/lib/lab/local-extraction/local-review.ts` | (`@dev`) `localSaveResponseMessage` trata vazio, só espaços e não string como ausente (D4) |
| `web/tests/unit/pdf-extraction-error.test.ts` (novo) e `web/tests/unit/local-review-save-message.test.ts` | (`@dev`) AC1 a AC4 e AC7 |
| `web/tests/unit/guardrails/leitura-local-erros.test.ts` (novo; nome sugerido) | (`@dev`) AC5, AC6, AC8, AC9, com o cabeçalho de guardrail |
| `web/tests/unit/guardrails/ui-e-textos.test.ts` | (`@dev`) AC10: módulo novo na lista de `:613-630` (uma linha) |
| `docs/plano-conclusao-2026-12.md` | (orquestrador/`@devops`, depois do merge) linha B-60 e linha nova B-65 (texto em "Texto proposto para o plano" e em "Achado fora de escopo do `@sm`") |

Não tocados: `rotas-e-autorizacao.test.ts` (o AC9 da `REL-FIX-019` fica sem edição), `reviewed-result.ts`, `lab-submission.ts`, `photo-intake.ts`, `image-extractor.client.ts`, `ocr-worker.client.ts`, rotas de API, `LaudoUploader.tsx`, `laudos/page.tsx` (só lido pelo guardrail do AC6 (h)), `ManualExamForm.tsx`, `AiResultReview.tsx`, `supabase/`, `web/tests/coverage-floor.json`, `package.json`.

## Estimativa

**0,5 d (P), decidido pelo `@po` (D6).** O plano dizia 0,25 d. Trabalho: módulo novo com 6 códigos, seis linhas e duas constantes no extrator, ramo do componente, ajuste de `localSaveResponseMessage`, guardrail por AST com três fontes alteradas (B6, B7, B8) e 30 mutações.

## Texto proposto para o plano

Linha B-60 ajustada (estimativa 0,5 d e escopo decidido; 6 colunas, 7 barras), para o orquestrador substituir a atual depois do merge:

| B-60 | Leitura local do PDF (`web/src/components/lab/LocalExtractionReview.tsx:93-99`, o texto cru em `:98`): quando a extração falha por motivo que não é cancelamento, a tela mostra `reason.message` cru. As mensagens próprias de `web/src/lib/lab/local-extraction/pdf-extractor.client.ts` (`:53`, `:54`, `:66`, `:86`, `:109`, `:132`, em português) são intencionais, mas um erro da biblioteca de PDF ou do OCR chega à tela como vier (em inglês, podendo trazer detalhe interno). Dar ao fluxo de PDF o padrão do fluxo de foto (`photoErrorMessage`, `web/src/lib/lab/local-extraction/photo-intake.ts:93-97`) e da `REL-FIX-019`: classe com código e tabela das seis mensagens em módulo novo fora de `*.client.ts` (sob o piso de cobertura), função pura que decide por `instanceof`, e texto fixo "Não foi possível ler este PDF neste aparelho. Tente de novo ou lance o exame manualmente, mais abaixo nesta página." para o resto; cancelamento pela regra de hoje (origem: D6 da `REL-FIX-019`; story `REL-FIX-023`). Junto, reforçar por AST o guardrail do AC9 da `REL-FIX-019` (TEST-RF19-01) e tratar `error` vazio, só espaços ou não string na resposta do salvamento como ausente (TEST-RF19-02). Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-40 | 0,5 d | Teste que falha antes e passa depois: erro desconhecido da extração mostra o texto fixo e nunca `reason.message`; as mensagens próprias do extrator seguem iguais letra a letra; cancelamento segue "Extração cancelada. O PDF não foi alterado."; `error` vazio usa a reserva; guardrail por AST mata as burlas B6, B7 e B8 do gate da `REL-FIX-019`; `lint`, `typecheck` e `test` verdes |

## Dev Agent Record

**Agente:** Dex (`@dev`), 2026-12-07, modo YOLO. Worktree `wt-b60`, branch `local/b60`, base `1c67568`, Node 22.23.5. Sem push.

### Commits

| Hash | Mensagem |
|---|---|
| `8ec360e` | `test(lab): leitura local do PDF com texto fixo para erro desconhecido, vermelho [B-60]` |
| `71de108` | `fix(lab): leitura local do PDF mostra texto fixo para erro desconhecido [B-60]` |
| `570f51a` | `test(lab): reforço dos testes da leitura local do PDF pelas mutações [B-60]` |
| (este) | `docs(story): REL-FIX-023 implementada, aguardando gate do @qa [B-60]` |

### Decisões de implementação (dentro da D1, sem mudar AC)

- **Códigos:** `PDF_NOT_PDF`, `PDF_TOO_LARGE`, `PDF_INVALID_SIGNATURE`, `PDF_PAGE_COUNT`, `PDF_SCANNED_TOO_MANY_PAGES`, `PDF_OCR_CANVAS_UNAVAILABLE`, na ordem do extrator.
- **Código fora da tabela:** a busca usa `Object.hasOwn`, então `toString`, `constructor`, `__proto__` e `hasOwnProperty` (por cast) recebem o texto fixo, nunca um valor do protótipo (mutação D1).
- **Componente:** `const { cancelled, message } = pdfExtractionFailure(reason)`, `setPhase(cancelled ? 'idle' : 'error')`, `setError(message)`. Por desestruturação não há nenhum `.message` em `extract()` (AC6 (c) literal); o guardrail aceita só essa forma.
- **AC6 (a):** o componente importa só `pdfExtractionFailure`; a classe não é usada nele (importá-la sem uso quebraria o lint). O guardrail confere que nem a função nem a classe são declaradas no componente ou importadas de outro módulo; a origem da classe no extrator é conferida no AC5.
- **D4:** `typeof error === 'string' && error.trim() !== ''`; o texto com conteúdo volta como veio, sem aparar. A assinatura de `localSaveResponseMessage` não mudou.
- **Guardrail AC8:** além do pedido, conta como acesso a `message` também `x['message']` e `{ message } = …`, e como conversão em texto `.toLocaleString(` e template com tag. O verificador falha (não passa vazio) se não achar a função, o `catch` ou o parâmetro `reason`.

### AC12: vermelho antes, verde depois

**Vermelho** (`8ec360e`, código da base; evidência `dev-b60/01-vermelho.txt`): 75 testes nos arquivos tocados, 67 passam, 8 falham, cada um pelo motivo esperado:

- `pdf-extraction-error.test.ts` (AC1 a AC4): `ERR_MODULE_NOT_FOUND`, o módulo ainda não existe. Como a função não existe, a prova de que o AC1 falhava pelo `:98` é dupla: (i) o guardrail AC6 acusa no fonte da base `(c) acesso a message em extract(): reason.message` e `(d) reason instanceof Error em extract()`; (ii) a expressão do `:93-98` da base aplicada aos motivos do AC1 mostra na tela `Invalid PDF structure.`, `No password given`, `Setting up fake worker failed: "SENTINELA_INTERNA_pdf".`, `Failed to fetch dynamically imported module: SENTINELA_INTERNA_pdf`, `Array buffer allocation failed` e `SENTINELA_INTERNA_pdf` (`dev-b60/01b-ac1-comportamento-base.txt`).
- AC7: `error vazio`: veio `''`, esperado `Não foi possível salvar os valores revisados.`
- AC5: os seis `new Error(`, constantes não importadas, `MAX_PAGES`/`MAX_OCR_PAGES` locais com 20 e 10.
- AC6: função não importada, textos antigos no componente, `reason.message`, `instanceof Error`, ramo do PDF com segunda regra de cancelamento.
- AC10 (lista de `ui-e-textos.test.ts` e conferência do módulo): `ENOENT` do módulo novo.
- Autotestes do verificador do extrator e de `extract()`: trecho da forma nova ainda inexistente.
- **AC8 e AC9 passam contra a base**, como esperado: o código do salvamento já está certo; o que a story pede é que o guardrail pegue as burlas. Prova: a lógica do teste `REL-FIX-019 AC9` antigo, copiada sem editar o original, **passa** nas fontes alteradas B6, B7 e B8 (`dev-b60/01c-ac9-antigo-contra-burlas.txt`), e o verificador novo acusa as três (teste `AC9` e mutações M19 a M21).

**Verde** (`71de108`): 94/94 nos arquivos tocados mais `csp-e-headers.test.ts` (`dev-b60/02-verde-arquivos.txt`). Dois ajustes no próprio guardrail entre o vermelho e o verde, registrados no commit: a conferência "módulo sem pdfjs/tesseract" era por regex e acusava um comentário (passou a ser por AST: nenhum import nem `import()`); a âncora de uma fonte alterada não considerava o comentário do ramo do PDF.

### As seis mensagens próprias seguem iguais

Conferidas byte a byte (`dev-b60/06-seis-mensagens.txt`): script lê os seis `throw new Error(...)` de `git show 1c67568:web/src/lib/lab/local-extraction/pdf-extractor.client.ts`, resolve os templates com `MAX_PAGES = 20` e `MAX_OCR_PAGES = 10` lidos do mesmo fonte e compara com `PDF_EXTRACTION_ERROR_MESSAGES` do módulo novo: 6/6 iguais, mesma ordem, constantes 20 e 10. No teste, os seis textos e os números estão escritos à mão (AC2).

### AC14: mutações

Script `dev-b60/mutacoes/run-mutations.py` (cada mutação sozinha, roda os arquivos de teste tocados mais `photo-intake.test.ts`, restaura com `git checkout` e exige `git status --porcelain` vazio). 65 mutações: M1 a M30 (algumas em variantes a/b/c/d, 53 no total) e 12 do `@dev` (D1 a D12).

- Primeira rodada (`71de108`): 62 mortas, 3 vivas: **M24** (o módulo saindo da lista só é pego pela própria lista; com o módulo fora dela, o `console.log` passava), **D4** (`error` de um caractere virando reserva), **D8** (qualquer `DOMException` exceto `NotReadableError` contando como cancelamento).
- Reforço (`570f51a`): o teste AC10 do guardrail novo confere por AST que o módulo não usa `console`, `fetch`, `XMLHttpRequest`, `sendBeacon` nem `WebSocket`; AC7 ganha `error: 'x'`; AC3 ganha `DOMException` `TimeoutError`, `NetworkError` e sem nome.
- Segunda rodada: **65/65 mortas**, nenhuma morta só por âncora de autoteste (cada uma derruba ao menos um teste sobre o fonte real ou um teste de unidade). Tabela completa em `dev-b60/mutacoes/resumo.txt`. B6, B7 e B8 (M19 a M21) caem só pelo AC8 novo; o AC9 antigo não as pega.

### AC13: gate local (raiz do worktree, depois de `570f51a`)

| Comando | Resultado |
|---|---|
| `npm run lint` | verde |
| `npm run typecheck` | verde |
| `npm test` | 1306/1306 (base: 1287/1287); `Piso de cobertura: OK.` |
| `src/lib/**` | linhas 94,14% (base 94,11%), branches 93,39% (93,36%), funções 94,17% (94,13%); 84/90 arquivos carregados |
| `src/app/api/**` | 92,10% / 86,83% / 95,12% (igual à base), 21/21 |
| `pdf-extraction-error.ts` | 100% linhas, 100% branches, 100% funções |
| `local-review.ts` | 100% / 96,55% / 100% (base 100% / 96,30% / 100%) |
| `npm run check:migrations` | PASS (45 arquivos), nada tocado em `supabase/` |
| `npm run build` (em `web/`, em `71de108`; `web/src` igual depois) | verde |

### AC11 e invariantes

Sem `console.*` novo; o texto fixo não interpola nada; nenhuma rota, autorização, tenancy, RLS, migration, `package.json` ou `coverage-floor.json`. Fluxo de foto sem mudança (ramo `if (photoImage)` igual; mutação D3 prova que o guardrail o prende). `git diff --name-only 1c67568` mostra só a File List.

### Não conferido

- Nada em navegador (sem navegador aqui): PDF com senha, corrompido, com mais de 20 páginas, escaneado com mais de 10, cancelamento durante a leitura e durante o OCR, o texto no alerta e os botões visíveis. Fica para o dono (A-09).
- E2E não rodado. CodeRabbit não rodado (CLI ausente neste ambiente).
- Fora de escopo, só relato (B-65): `AiResultReview.tsx` e `ManualExamForm.tsx` não foram tocados nem relidos além do que a story já descreve.

### AC por AC

| AC | Situação | Prova |
|---|---|---|
| AC1 | cumprido | `pdf-extraction-error.test.ts` (AC1, AC1/D2); M1 a M4 |
| AC2 | cumprido | AC2 (quatro testes); M5, M6a a M6f, M15a a M15c, D2, D11, D12 |
| AC3 | cumprido | AC3; M9, M10, M26, D8 |
| AC4 | cumprido | AC4; M7, M8, D1 |
| AC5 | cumprido | guardrail AC5 e autotestes; M13, M14, M27, D5, D10 |
| AC6 | cumprido (a: ver decisão acima) | guardrail AC6 e AC6 (h) e autotestes; M11, M12, M25, M30, D3, D6, D7 |
| AC7 | cumprido | `local-review-save-message.test.ts` (AC7); M16 a M18, M28, D4 |
| AC8 | cumprido | guardrail AC8; `rotas-e-autorizacao.test.ts` sem edição |
| AC9 | cumprido | guardrail AC9 (B6, B7, B8) e AC8 (variantes); M19 a M23, M29, D9 |
| AC10 | cumprido | linha em `ui-e-textos.test.ts`; AC10 do guardrail novo; M24 |
| AC11 | cumprido | File List real |
| AC12 | cumprido | seção acima |
| AC13 | cumprido | tabela acima |
| AC14 | cumprido | 65/65 mortas |

### Evidências

`/tmp/claude-0/s/414586641564/scratchpad/dev-b60/` (fora do repositório): `00-baseline-npm-test.txt`, `01-vermelho.txt`, `01b-ac1-comportamento-base.{mjs,txt}`, `01c-ac9-antigo-contra-burlas.{mjs,txt}`, `02-verde-arquivos.txt`, `03-lint.txt`, `04-typecheck.txt`, `05-npm-test.txt`, `06-seis-mensagens.{mts,txt}`, `07-build.txt`, `08-check-migrations.txt`, `mutacoes/` (`run-mutations.py`, `resultado.json`, `resumo.txt`, `primeira-rodada.txt`, saídas `.tap`).

## QA Results

**Quinn (`@qa`), 2026-12-07. Veredito: PASS** (cabeça `8136eae`, base `1c67568`). Gate: `docs/qa/gates/REL-FIX-023-leitura-local-do-pdf-texto-fixo-para-erro-desconhecido-e-guardrail-reforcado.yml`. Status da story não alterado pelo `@qa` (o orquestrador põe Done depois do merge).

- **Escopo:** `git diff 1c67568..HEAD` igual à File List; `rotas-e-autorizacao.test.ts`, `AiResultReview.tsx`, `ManualExamForm.tsx`, `supabase/`, `package.json` e `coverage-floor.json` sem diff.
- **Seis mensagens e cancelamento, prova independente:** o extrator real da base e o da cabeça, rodados em Node com `pdfjs-dist` e `tesseract.js` trocados por stubs, mostram o mesmo texto e a mesma fase nos seis casos (com 20 e 10) e no cancelamento; seis falhas de terceiros que na base vazavam ("No password given", "Invalid PDF structure.", texto do worker, sentinelas) mostram na cabeça o texto da D2. Por AST, os seis `throw` estão na mesma ordem, condição e aninhamento.
- **Função pura:** 43 motivos sondados (subclasse no molde do pdf.js, string do tesseract, `DOMException` de outros nomes, objeto com `name: 'AbortError'`, códigos `toString`/`__proto__`/`constructor`/`valueOf`, `message` e `code` alterados depois, `cause`, `Object.create` do protótipo, getters que lançam, `Proxy`): nenhum vazamento; texto fixo igual ao da D2, byte a byte.
- **D4:** vazio, espaços (inclusive NBSP, U+2003, U+3000, BOM) e não string usam a reserva; texto com conteúdo volta sem aparar. Caracteres de largura zero (U+200B etc.) não são espaço para `trim()` e voltam como vieram: é a regra da D4 (INFO-RF23-01).
- **TDD:** vermelho refeito com os testes de `8ec360e` e de `570f51a` sobre o `web/src` da base (8 falhas cada, pelos motivos certos; AC8 e AC9 passam na base, como devem); verde 119/119 nos arquivos tocados e vizinhos.
- **Guardrail:** cabeçalho e imports dentro da regra; B6, B7 e B8 caem no novo e passam no AC9 antigo (os dois lados provados). De 40 burlas novas, 32 caem e 8 passam (sombra ou alias das funções de `local-review`, `Promise.allSettled` com chave computada, auxiliar fora da função, `.catch` na chamada do extrator, `setError` por referência e `console.error(reason)` no ramo da foto, canal lateral).
- **Mutações:** 38 do `@dev` refeitas, 38 mortas. 31 próprias do `@qa` contra a suíte inteira: 11 mortas, 5 equivalentes, 15 vivas registradas.
- **Gate local:** `lint` 0, `typecheck` 0, `npm test` 1306/1306 com "Piso de cobertura: OK." (`src/lib/**` 94,14/93,39/94,17; `src/app/api/**` 92,10/86,83/95,12; `pdf-extraction-error.ts` 100/100/100), `check:migrations` PASS, `npm run build` verde na cabeça.
- **Desvios do `@dev`:** todos aceitos (só a função importada no componente; nomes dos códigos; guardrail do AC8 mais amplo; quarto commit de reforço).
- **Achados (nenhum bloqueante):** TEST-RF23-01 a 05 (low, só teste: burlas residuais do AC8, `.catch` e ramo da foto no AC6, promessa do AC6 (h), posição e `MAX_PDF_BYTES` no AC5, D4 sem caso visível sem letra), INFO-RF23-01 a 05. Proposta de linha nova B-67 no gate.
- **Condições:** COND-RF23-01 (CI do PR verde na cabeça mesclada); COND-RF23-02 (prova em navegador com o dono, junto da A-09, não bloqueante).
- **Não executado:** navegador, E2E, CI do PR, CodeRabbit (sem WSL), 27 mutações do `@dev` não refeitas.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-07 | 0.1 | Rascunho a partir do item B-60 do plano e dos achados TEST-RF19-01, TEST-RF19-02 e DOC-RF19-01 da `REL-FIX-019`: levantamento com `arquivo:linha` do `catch` da extração, das seis mensagens do extrator, do padrão de foto e dos caminhos de erro de terceiros (provados e não provados), opções D1 a D6, ACs, mutações M1 a M25 | River (@sm) |
| 2026-12-07 | 0.2 | Validação do `@po`: GO 9/10, Status Ready. Integridade do arquivo conferida contra `HEAD`. D1 (A), D2 (texto do `@sm`), D3 (regra de hoje, `instanceof DOMException` + `AbortError`), D4 (vazio, só espaços e não string usam a reserva), D5 (AST, arquivo de guardrail novo), D6 (0,5 d). ACs ajustados: AC2 confere os valores das constantes; AC3 com os casos que não são cancelamento; AC5 exige constantes importadas; AC6 ganha (g) fase por `cancelled` e (h) promessa do texto presa (ordem em `laudos/page.tsx` e botão em fase `error`); AC7 com `error` não string; AC8 (c) corrigido (o código atual tem `sent.json().catch(() => null)` em `:161`, que a versão 0.1 proibiria) e AC8 em arquivo novo com cabeçalho. Mutações M26 a M30. `:53`, `:54`, `:66` resolvidos como inalcançáveis pela tela. Achado fora de escopo destinado à B-65 (texto pronto). Linha B-60 ajustada em "Texto proposto para o plano". Observação lateral: cancelamento durante o OCR | Pax (@po) |
| 2026-12-07 | 0.3 | Implementação por TDD (vermelho `8ec360e`, verde `71de108`, reforço por mutação `570f51a`): módulo `pdf-extraction-error.ts`, extrator por código, ramo do PDF de `extract()`, D4 em `localSaveResponseMessage`, guardrail por AST novo. Gate local verde, 65/65 mutações mortas. Status Ready for Review | Dex (@dev) |
| 2026-12-07 | 1.0 | PR #85 mesclado (`0cea978`); CI do PR: run `47825357446` (`pull_request`, cabeça `adc188f`, tentativa 1): 12 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 1353 testes, `src/lib/**` 94.33%, 93.98% e 94.18% contra o piso 93/92/92 e `src/app/api/**` 92.45%, 87.22% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 188 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `47826705034` (`push`, `0cea978`, tentativa 1): 12 jobs success e 1 skipped, sem repetição de teste, 1353 testes, "Piso de cobertura: OK."; Vercel no commit: *Deployment has completed*. Plano atualizado (B-60 Concluída; linhas B-65 e B-67 novas); anotação de fechamento no gate da REL-FIX-019. Os hashes citados acima são anteriores ao rebase e ficam como histórico; valem os do gate e do PR. Status: Done | orquestrador (@devops) |
