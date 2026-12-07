# REL-FIX-018 — Falha do storage no `results-local` vira 503 (e não "PDF não confirmado", 409 `PDF_NOT_FOUND`)

**Status:** Done (2026-12-07; mesclada pelo PR #79, merge `5dbc084`; gate do `@qa` PASS; CI do PR: run `47728689774` (`pull_request`, cabeça `fd6e4d3`, tentativa 1): 12 jobs success e 1 skipped, sem repetição de teste; "Quality Gates" com 1269 testes, `src/lib/**` 94.10%, 93.34% e 94.11% contra o piso 93/92/92 e `src/app/api/**` 92.10%, 86.83% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 178 passed e 4 skipped; "E2E Smoke" 3 passed em cada um dos três navegadores.)
**Tipo:** correção de confiabilidade (SDC) · **Data:** 2026-12-07 · **Validação:** GO 9/10 (`@po`, 2026-12-07; ver "Validação do @po" e "Decisões do @po")
**Origem:** item **B-39** de `docs/plano-conclusao-2026-12.md:99` ("`results-local`: falha do storage vira 409 `PDF_NOT_FOUND` ... sem log (`web/src/app/api/laudos/[id]/results-local/route.ts`, condição `storageError || !objects…`). Separar a falha do storage (503 com log só do código, nada gravado) do objeto ausente (409 inalterado), mesmo padrão da `REL-FIX-011`"; critério do plano: "Teste que falha antes e passa depois com erro do storage; objeto ausente segue 409 com o mesmo corpo; `lint`, `typecheck` e `test` verdes"). Nasceu da decisão **D3** da `REL-FIX-011` (`docs/stories/REL-FIX-011.falha-do-banco-ao-ler-o-pet-vira-503-na-exportacao-e-no-results-local.md:169` e `:248`), que deixou a linha 4 da tabela de leituras (`:54`) fora para não crescer.
**Executor:** @dev · **Gate:** @qa · **Estimativa:** P, 0,25 dia (a do plano). Sem banco, sem migration, sem E2E, sem mudança de tela.
**Dependência:** `REL-FIX-011` (Done, está no `main`; é o padrão a seguir). Árvore do levantamento: `origin/main` em `33929ce`. **Fora desta story:** a **B-40** (acentos e textos da mesma rota e da tela); ver "Fora de escopo" e D7.

## Problema

### Em linguagem simples

Antes de gravar os valores conferidos de um laudo, o sistema pergunta ao armazenamento de arquivos (o "storage", onde o PDF fica guardado) se o PDF daquele laudo realmente está lá. Há três respostas possíveis, e hoje duas delas são tratadas como se fossem a mesma:

1. **O arquivo está lá.** Segue e grava.
2. **O arquivo não está lá** (nunca chegou, ou foi removido). O sistema diz "o PDF ainda não foi confirmado no armazenamento". Está certo: a pessoa precisa reenviar o PDF.
3. **O sistema não conseguiu perguntar** (o armazenamento ficou indisponível ou devolveu um erro). Hoje o sistema diz exatamente a mesma frase do caso 2, e **não registra nada** no log.

Para a médica veterinária isso importa porque a ação certa é oposta: no caso 2 ela precisa **reenviar o PDF**; no caso 3 o PDF provavelmente está lá e basta **tentar salvar de novo em instantes**, sem refazer o envio. Com a mensagem atual ela pode reenviar um arquivo que já está guardado (trabalho perdido, e a dúvida "enviei ou não?" sobre um laudo clínico) ou desistir de um laudo que estava bem. E, sem log, quem cuida do sistema não vê que o armazenamento está falhando: o incidente fica invisível, contado como "arquivo ausente".

Mesma classe do defeito da `REL-FIX-011` (falha de consulta que vira resposta enganosa); lá era o banco lendo o pet, aqui é o storage conferindo o PDF.

### No código (conferido por leitura em `33929ce`)

`web/src/app/api/laudos/[id]/results-local/route.ts:145-153`:

```
const { data: objects, error: storageError } = await service.storage
  .from('laudos')
  .list(folder, { limit: 2, search: 'original.pdf' })
if (storageError || !objects?.some((object) => object.name === 'original.pdf')) {
  return privateApiJson(
    { ok: false, error: 'O PDF ainda nao foi confirmado no armazenamento', code: 'PDF_NOT_FOUND' },
    { status: 409 },
  )
}
```

`storageError` e "objeto ausente" caem no mesmo 409, no mesmo corpo, sem `console.error`.

Ordem da rota, na ordem em que as coisas acontecem (todos os números de linha conferidos em `33929ce`; o plano e a `REL-FIX-011` citam `:142-150`, hoje deslocado para `:145-153`):

| Passo | `route.ts` | Observação |
|---|---|---|
| id é UUID | `:44` | 400 `VALIDATION` |
| sessão, papel, membership, clínica ativa | `:46-48` (`authorizeClinicalRoute`) | antes de qualquer cliente de serviço |
| CSRF (mesma origem) | `:50` | |
| cota de extração (`consumeClinicalRateLimit`, cliente da sessão) | `:52-64` | 429 / 503 `RATE_LIMIT_UNAVAILABLE`; **o contador é consumido a cada tentativa**, inclusive as que acabam em 503 (ver Riscos) |
| corpo, chave de idempotência, payload | `:66-68` | |
| laudo (`laudos_pdf`, cliente da sessão) | `:70-79` | falha: 503 `LOOKUP_FAILED` com log do código |
| laudo da clínica, autor ou `clinic_admin`, estado | `:80-93` | 404, 403, 409 `STATE_CONFLICT`; `pendente` e `concluido` seguem |
| path canônico | `:95-105` | 409 `PATH_MISMATCH` com evento de segurança |
| pet | `:107-124` | falha: 503 `LOOKUP_FAILED` (`REL-FIX-011`); ausente: 404 |
| tutor | `:126-141` | falha: 503 `LOOKUP_FAILED` (`LAB-FIX-003`) |
| **cliente de serviço** | `:143` | primeiro uso do service role (invariante 3: só depois de autorizar) |
| **consulta ao storage** | `:144-147` | `list(folder, { limit: 2, search: 'original.pdf' })` |
| **condição `storageError \|\| !objects…` e 409** | `:148-153` | o defeito |
| montagem do resultado | `:155-162` | |
| RPC `save_local_laudo_result` (única escrita) | `:164-177` | uma transação, idempotente pela chave do cliente |

Há **gravação antes** da condição? Não: antes de `:148` só há leituras com o cliente da sessão, o contador de cota (`:52`) e a criação do cliente de serviço (`:143`). Há gravação **depois**? Só a RPC (`:164`), que fica depois do retorno do 409/503. Logo "nada foi gravado" é verdade nos dois casos, e o ponto do 503 (`:148`) é seguro para a mensagem "nada foi salvo nesta tentativa".

### Reprodução por execução (2026-12-07, árvore `33929ce`)

Teste descartável fora do repositório (`/tmp/claude-0/s/414586641564/scratchpad/sm-b39/probe.test.ts`, saída em `probe.out`), importando a rota real e o harness de `web/tests/unit/support/` (fake de banco e de storage; `serviceStorage` escolhe a resposta de `list`). Comando, da pasta `web/`: `node --experimental-strip-types --test <caminho do probe>`; 5 casos, 5 passaram (o probe só mede). Dados sintéticos do harness.

| Resposta do storage (`list`) | Status | Corpo | Chamadas ao storage | RPC de serviço | Linhas de log |
|---|---|---|---|---|---|
| `data: []`, sem erro (objeto ausente) | **409** | `{"ok":false,"error":"O PDF ainda nao foi confirmado no armazenamento","code":"PDF_NOT_FOUND"}` | 1 | 0 | 0 |
| `data: [{ name: 'outro.pdf' }]`, sem erro (outro nome) | **409** | o mesmo | 1 | 0 | 0 |
| `error` de API do storage (`name: 'StorageApiError'`, `status: 500`, `statusCode: '500'`) | **409** | **o mesmo** | 1 | 0 | **0** |
| `error` sem `statusCode` (`name: 'StorageUnknownError'`, queda de rede) | **409** | **o mesmo** | 1 | 0 | **0** |
| `data: [{ name: 'original.pdf' }]` (controle) | 200 | `ok: true`, `disposition: 'saved'` | 1 | 1 | 0 |

Resposta à pergunta do plano: **sim**, hoje, com erro do storage, a rota devolve o mesmo 409 `PDF_NOT_FOUND`, sem log e sem gravar nada, byte a byte igual ao objeto ausente.

### O que o erro do storage traz (importante para o log)

O erro de `list` **não tem `code`**. Em `@supabase/storage-js` 2.105.4 (`web/node_modules/@supabase/storage-js/dist/index.d.mts:14-25` e `:37-40`), `StorageError` expõe `name`, `message`, `status` (número) e `statusCode` (texto); `StorageApiError` os preenche, e uma queda de rede vira `StorageUnknownError` com `status` e `statusCode` provavelmente `undefined` (o último ponto é **por leitura da tipagem, não executado contra o storage real**). A `message` pode conter texto do servidor e **não pode ser logada**. O padrão da `REL-FIX-011` (`{ code: petError.code || 'UNKNOWN' }`, `route.ts:116`) vem de erro do PostgREST, que tem `code`; para o storage o "código" é o `statusCode`. Precedente de log de falha de storage na base: `abandon/route.ts:96-98` loga `{ name: removeError.name }`. Não existe helper de log reutilizável: cada rota escreve seu `console.error` (`results-local/route.ts:77`, `:116`, `:136`, `:174`); `safeErrorSummary` (`web/src/lib/api-validation.ts:232-235`) só devolve o `name` de um `Error` capturado (uso no `catch` final, `:191`). Ver D3.

### O que a tela faz (por leitura; não executado em navegador)

O único chamador de `results-local` é `web/src/components/lab/LocalExtractionReview.tsx` (montado em `LaudoUploader.tsx:726-738`), com `fetch` direto dentro de `createIdempotentSubmitter` (`:151-158`):

- Se `!response.ok || !body?.ok || !body.data`, lança `Error(body?.error ?? 'Não foi possível salvar os valores revisados.')` (`:160-162`); o `catch` faz `setPhase('review')` e `setError(mensagem)` (`:165-167`). A tela mostra o texto `error` do servidor para **qualquer status** (alerta amarelo, `:231-236`); hoje o 409 e o 503 passam pelo mesmo caminho, só muda o texto.
- O rascunho (`draft`), a seleção e a confirmação (`confirmed`) **não são zerados** nesse `catch`; `canSaveLocalReview` (`local-review.ts:61-68`) volta a liberar o botão "Salvar valores conferidos e gerar tabela" (`:308-312`). A pessoa pode tentar de novo sem refazer a revisão.
- O submissor **mantém a chave de idempotência depois de falha** (`lab-submission.ts:73-81`; provado por `frontend-safety.test.ts:1137-1175`, que usa o 503 `LOOKUP_FAILED` do lançamento manual com o mesmo submissor). O reenvio é seguro: a RPC é idempotente pela chave (`results-local/route.ts:164-170`).
- Por isso o 503 novo **não precisa de mudança de tela**: a mensagem do servidor aparece onde hoje aparece o 409, e a pessoa pode tentar de novo. O que a tela não faz hoje (e fica fora): diferenciar "reenviar o PDF" de "tentar de novo" por ação; quem diferencia é o **texto** da mensagem.
- Não conferido: se o botão de reenviar o PDF (em `LaudoUploader`) fica disponível depois de um 409 de `results-local` com `laudoId` já definido (`LaudoUploader.tsx:726-738` monta o revisor com `laudoId`; o fluxo de nova reserva não foi lido nesta redação).

### Testes existentes da rota (`web/tests/unit/api-handlers-laudos.test.ts`)

- `:699-714` ("PDF ausente ou storage com erro → 409 PDF_NOT_FOUND sem gravar") **funde os dois casos**: três respostas de `list` (lista vazia; `outro.pdf`; `error` com `name: 'StorageApiError'` e `message` com a sentinela) e a mesma asserção (409, `code === 'PDF_NOT_FOUND'`, `assertNoInternalDetail`, `rpcCalls() == []`). Não afirma ausência de log nem o corpo inteiro. O terceiro caso passa a contradizer o contrato novo e **precisa ser reescrito** (sai deste teste e vira o teste do 503).
- `:643-671` caminho feliz: afirma exatamente 1 chamada `list` com `[folder, { limit: 2, search: 'original.pdf' }]` e 1 RPC; passa sem edição.
- `:673-697` (outra clínica, não autor, estado, path) usa `assertNothingWritten` e prova que o storage não é tocado antes da autorização; passa sem edição.
- `:716-744` (falha do laudo, erros da RPC), `:746-764` e `:772-814` (tutor e pet, `REL-FIX-011`, com `logs` exatos): modelo do formato do teste novo; passam sem edição.
- O que o harness permite simular (`web/tests/unit/support/route-test-harness.ts:188`, `:226-229`; `fake-supabase.ts:18-19`, `:136-142`): `serviceStorage(bucket, method, args)` devolve `{ data, error }` para `list` e `remove`; sem `serviceStorage` configurado o `list` **lança** (falha fechado). `FakeError` (`fake-supabase.ts:12`) é `{ code?, message?, details?, hint?, name? }`: **não tem `status` nem `statusCode`**. Para simular o erro real do storage o `@dev` estende o tipo (campo opcional) em `fake-supabase.ts` ou usa asserção de tipo no teste (ver File List). `assertNothingWritten` (`:257-262`) **não serve** aqui: ele exige zero cliente de serviço e zero chamada ao storage, e neste caso os dois acontecem; o teste afirma, explicitamente, zero RPC e exatamente uma chamada `list`.
- `logs` e `assertLogsClean` (`route-test-harness.ts:132`, `:306-311`) já capturam `console.*` e a ausência de sentinela e de valores sintéticos.
- Outros arquivos que citam a rota (`guardrails/rotas-e-autorizacao.test.ts:72`, `:620-640`; `guardrails/csp-e-headers.test.ts:268`; `sql-e-migrations.test.ts:48`; `scripts-workflows-e2e.test.ts:512`; `e2e/api-security.spec.ts:11`) olham fonte, cabeçalhos e 401; o `@dev` roda a suíte inteira para confirmar que nenhum quebra com o texto novo. O literal `PDF_NOT_FOUND` e o texto do 409 aparecem **só** em `route.ts:150` e em `api-handlers-laudos.test.ts:699-710` (`grep` em `web/src`, `web/tests`, `docs`; fora disso só a `REL-FIX-011` e o plano).

### Mesmo padrão em outras rotas (pergunta ao `@po`, sem ampliar o escopo)

`grep` por `.storage`, `.list(` e `storageError` em `web/src` e `supabase/functions` (2026-12-07):

| Local | O que faz com erro do storage | Mesmo defeito? |
|---|---|---|
| `results-local/route.ts:145-148` | erro = "ausente" (409) | **sim, é esta story** |
| `abandon/route.ts:93-99` | erro de `remove`: `storageCleanup = 'unconfirmed'`, log `{ name }`; "não achou" é `'not_found'` | **não**: já separa os dois |
| `revisao/page.tsx:58-62` (`createSignedUrl`) | `signed?.signedUrl ?? null`: erro e ausência dão o mesmo "sem link"; o comentário (`:53-54`) diz que é de propósito ("se falhar, a página segue sem link") | **parecido, mas deliberado** e sem efeito de gravação; sem log |
| `LaudoUploader.tsx:400-405` (`upload`) | erro → abandona a reserva e mostra mensagem genérica | não (é escrita, não conferência) |
| `supabase/functions/parse-laudo/index.ts:776-777` (`download`) | **não conferido** o que faz com o erro (Edge Function da IA, fora do escopo de leitura desta story) | **não conferido** |

Perguntas para o `@po` em D6.

## Valor

A pessoa que salva os valores de um laudo passa a saber a diferença entre "o PDF não chegou, reenvie" (409, igual a hoje) e "não consegui conferir agora, tente salvar de novo" (503, novo), sem reenviar um arquivo que já está lá. A falha do armazenamento passa a deixar rastro no log (só o código), para quem cuida do sistema ver o incidente. Nada é gravado em nenhum dos dois casos, e nenhum dado clínico entra no log.

## Comportamento esperado

### Regra única

Só o **erro devolvido pela consulta** ao storage vira 503. Objeto ausente (lista vazia, lista sem `original.pdf`, `data` ausente sem erro) continua no 409 `PDF_NOT_FOUND` de hoje, com o **mesmo corpo, byte a byte** (a acentuação dele é da B-40).

### Resposta

Dentro de `results-local/route.ts`, no ponto de `:148`, separar em dois `if`, **sem função nova**:

- `if (storageError)`: `console.error('[POST /api/laudos/:id/results-local] storage check failed', { code: storageError.statusCode || 'UNKNOWN' })` (D3) e `privateApiJson({ ok: false, error: 'Não foi possível conferir o PDF do laudo agora. Nada foi salvo nesta tentativa: aguarde um instante e tente salvar de novo.', code: 'LOOKUP_FAILED' }, { status: 503 })` (D1, D2). Sem `Retry-After` (padrão da `REL-FIX-011`, D4 de lá: nenhum 503 `LOOKUP_FAILED` do repositório o envia).
- `if (!objects?.some((object) => object.name === 'original.pdf'))`: o mesmo 409 de hoje, linha de código intocada.

O erro é checado **primeiro**: com erro, mesmo que `data` traga `original.pdf`, o resultado é 503 (nunca seguir para a RPC com consulta falha).

### Log (invariante 7)

Exatamente uma linha de `console.error` no 503, com a mensagem fixa e **só** o objeto `{ code }` (D3). **Nunca** `storageError.message`, `name` de objeto, `folder`, path, nome do arquivo, id de laudo, pet, tutor, clínica ou usuário. O 409 do objeto ausente **continua sem log** (comportamento de hoje; ausência não é falha do sistema).

## Critérios de Aceitação

Dados sintéticos do harness (`IDS`, "Pet Sintetico", "Tutor Sintetico"); erro do storage com a sentinela do harness (`SENTINELA_INTERNA_db`) na `message`.

1. **AC1 (503 com erro do storage):** com `list` devolvendo `{ data: null, error }` para cada um dos três formatos de erro — (a) `{ name: 'StorageApiError', status: 500, statusCode: '500', message: <sentinela> }`; (b) `{ name: 'StorageUnknownError', message: <sentinela> }` (sem `statusCode`, como queda de rede); (c) `{ message: <sentinela> }` (sem `name` nem código) —, `POST /api/laudos/[id]/results-local` responde **503** com o corpo exato `{ ok: false, error: 'Não foi possível conferir o PDF do laudo agora. Nada foi salvo nesta tentativa: aguarde um instante e tente salvar de novo.', code: 'LOOKUP_FAILED' }` (`assert.deepEqual` do JSON inteiro), `Cache-Control: private, no-store, no-cache, max-age=0, must-revalidate` e **sem** `Retry-After`. Falha **antes** da correção (409 `PDF_NOT_FOUND`).
2. **AC2 (nada gravado, no ponto certo):** nos três formatos do AC1, `ctx.service.rpcCalls()` é `[]`, `ctx.userWriteRpcCalls()` é `[]`, e `ctx.service.storageCalls()` é **exatamente** `[{ bucket: 'laudos', method: 'list', args: [`clinics/${IDS.clinicA}/laudos/${IDS.laudoA}`, { limit: 2, search: 'original.pdf' }] }]` (a consulta foi feita uma vez, com os mesmos argumentos de hoje; nada mais). Só a cota (`rateLimitCalls`) foi consumida, como em todo caso que passa de `:52`.
3. **AC3 (log só do código, D3):** no AC1(a), `logs` é **exatamente** `[ 'error ' + JSON.stringify(['[POST /api/laudos/:id/results-local] storage check failed', { code: '500' }]) ]` (forma do `deepEqual` de `api-handlers-laudos.test.ts:761-763`); no AC1(b) e (c), `{ code: 'UNKNOWN' }`. `assertLogsClean([...])` com a sentinela, `'Pet Sintetico'`, `'Tutor Sintetico'`, `IDS.petA`, `IDS.tutorA`, `IDS.laudoA`, `IDS.clinicA`, `IDS.userA`, `'original.pdf'` e `'clinics/'`: nenhum aparece. Código vazio (`statusCode: ''`) também vira `UNKNOWN` (mesmo critério do AC5b da `REL-FIX-011`).
4. **AC4 (corpo do 503 sem vazamento):** o texto do corpo do AC1 não contém a sentinela, `clinics/`, `original.pdf`, nem qualquer id sintético (`assertNoInternalDetail` mais `assert.ok(!text.includes(...))` para cada um).
5. **AC5 (objeto ausente segue 409, corpo idêntico ao de hoje):** com `list` devolvendo (a) `{ data: [], error: null }`, (b) `{ data: [{ name: 'outro.pdf' }], error: null }` e (c) `{ data: null, error: null }`, a resposta é **409** e o JSON é `deepEqual` a `{ ok: false, error: 'O PDF ainda nao foi confirmado no armazenamento', code: 'PDF_NOT_FOUND' }` (o corpo de hoje, medido por execução pelo `@sm` e pelo `@po` em 2026-12-07) (literal escrito à mão no teste, sem acento, como está hoje; a B-40 muda o acento depois). `logs` é `[]`; `rpcCalls()` é `[]`; exatamente uma chamada `list`. **Passa antes e depois** da correção (teste de caracterização). O caso (c) (`data` ausente sem erro) é o que o `!objects` cobre hoje; ver D5.
6. **AC6 (o erro vence a lista):** com `list` devolvendo `{ data: [{ name: 'original.pdf' }], error: <erro> }` (combinação que o cliente real não produz, fixada para prender a ordem), a resposta é 503 e a RPC não é chamada.
7. **AC7 (caminho feliz e autorização intactos):** o teste do caminho feliz (`api-handlers-laudos.test.ts:643-671`) e o de recusas anteriores (`:673-697`) passam **sem edição**: 200 com 1 `list` e 1 RPC; laudo de outra clínica, não autor, estado e path continuam respondendo antes do storage com `assertNothingWritten`. Os testes de falha do laudo, do tutor e do pet (`:716-814`) passam **sem edição**.
8. **AC8 (o teste de `:699` é reescrito, não apagado):** o teste "PDF ausente ou storage com erro" passa a cobrir **só** o objeto ausente (AC5); o caso de erro sai dele e vira os testes de AC1 a AC4. O título do teste antigo deixa de dizer "storage com erro → 409".
9. **AC9 (tela, por leitura, sem mudança de código):** `LocalExtractionReview.tsx`, `lab-submission.ts` e `LaudoUploader.tsx` **não mudam** (`git diff` não os toca). A story registra, com `arquivo:linha`, que o texto do 503 aparece no alerta da tela, que rascunho, seleção e confirmação ficam, que o botão volta a ficar habilitado e que a chave de idempotência é mantida (leituras de "O que a tela faz"). Prova automática do submissor: `frontend-safety.test.ts:1137-1175` passa sem edição. **Não há teste de navegador** para o 503 desta rota (limite declarado).
10. **AC10 (texto, acentuação e linguagem):** o texto do 503 é exatamente `Não foi possível conferir o PDF do laudo agora. Nada foi salvo nesta tentativa: aguarde um instante e tente salvar de novo.` (D2; 123 caracteres, sem travessão, sem inglês), em português correto com acentos, diz que **nada foi salvo nesta tentativa**, diz que é para **tentar salvar de novo** e **não** manda reenviar o PDF; o corpo é `deepEqual` do literal (qualquer troca de letra falha o teste).
11. **AC11 (invariantes e escopo):** o cliente de serviço continua criado só depois da autorização e dos três `lookup` (a ordem de `:143` não muda); `git diff --name-only` mostra só os arquivos da File List; nenhum arquivo de `supabase/` (sem banco, sem migration), nenhum `package.json`, nenhum `web/tests/coverage-floor.json`; a linha do 409 (`route.ts:149-152` de hoje) **não aparece no diff**.
12. **AC12 (falha antes, passa depois):** o `@dev` registra no Dev Agent Record a saída dos testes de AC1 a AC4 e AC6 **falhando** contra o código sem a mudança (`409 !== 503`) e **passando** depois, e a saída do AC5 verde nos dois momentos.
13. **AC13 (gate e cobertura):** da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes (mais `npm run check:migrations`, que deve seguir verde por não haver migration); piso de `web/tests/coverage-floor.json` respeitado em `src/app/api/**` (91/84/94 na última medida citada pela `LAB-FIX-012`, ramo e função com folga pequena): mudança **sem função nova**, ramo novo executado nos dois sentidos pelos testes. O `@dev` registra a cobertura antes e depois.
14. **AC14 (mutações, registro no Dev Agent Record):** ver "Mutações"; cada uma derruba ao menos um teste; mutação que sobreviver vira teste novo ou é declarada equivalente com o motivo.
15. **AC15 (exceção lançada pelo `list` segue no 500 de hoje; caracterização, decisão do `@po` sobre o risco b):** com `serviceStorage` que **lança** `new Error('SENTINELA_INTERNA_db')` (o harness propaga a exceção do callback, `fake-supabase.ts:136-142`), a resposta é **500** com o corpo `deepEqual` a `{ ok: false, error: 'Erro interno inesperado', code: 'INTERNAL' }`; `logs` é exatamente `[ 'error ' + JSON.stringify(['[POST /api/laudos/:id/results-local] unexpected', { name: 'Error' }]) ]`; `rpcCalls()` é `[]`; exatamente uma chamada `list`; a sentinela não aparece no corpo nem no log. **Passa antes e depois** da correção (medido pelo `@po` em 2026-12-07: 500, `INTERNAL`, log só com `name`, zero RPC). Prende que a correção não embrulha o `list` em `try/catch` nem muda o `catch` final.

## Mutações que `@dev` e `@qa` devem matar (AC14)

| # | Mutação | Teste que deve cair |
|---|---|---|
| M1 | Voltar à condição única original (`storageError \|\| !objects?.some(...)` com o 409) | AC1, AC2, AC3, AC6 |
| M2 | 503 também para objeto ausente (`!objects?.some(...)` vira 503) | AC5 (status e corpo) |
| M3 | 409 também para erro, só que agora com log | AC1 (status, corpo) |
| M4 | Trocar a ordem: checar o objeto ausente antes do erro | AC6 (erro com `original.pdf` na lista) e AC1 (`data: null` + erro cairia no 409) |
| M5 | Tratar `storageError` só quando `data` é nulo (`if (!objects && storageError)`) | AC6 |
| M6 | Logar `storageError.message` (ou `String(storageError)`) | AC3 (sentinela no log) |
| M7 | Logar o `folder` ou o path `clinics/...` | AC3 (`assertLogsClean` com `clinics/` e `IDS.*`) |
| M8 | Logar o nome do arquivo, `IDS.laudoA`, `IDS.clinicA` ou `IDS.userA` no objeto do log | AC3 |
| M9 | Logar `name` e `code` (dois campos) em vez de só o código, ou o objeto de erro inteiro | AC3 (`deepEqual` da linha exata) |
| M10 | `{ code: storageError.statusCode }` sem `\|\| 'UNKNOWN'` | AC3 (b) e (c) (`code` ausente no JSON do log) |
| M11 | `{ code: storageError.statusCode ?? 'UNKNOWN' }` (aceita texto vazio) | AC3 (`statusCode: ''`) |
| M12 | Logar no 409 do objeto ausente | AC5 (`logs` é `[]`) |
| M13 | Gravar antes de checar: chamar a RPC (ou criar o resultado e gravar) antes do `if` do storage | AC2 e AC5 (`rpcCalls`) |
| M14 | Responder 503 **depois** da RPC (mover o `if` para depois de `:164`) | AC2 (RPC chamada no 503) |
| M15 | Mudar o texto do 409 (acento, espaço, `code`) | AC5 (`deepEqual` literal) |
| M16 | Mudar o texto ou o `code` do 503 (tirar acento, "nesta tentativa", trocar `code`) | AC1 e AC10 (`deepEqual` literal) |
| M17 | Adicionar `Retry-After` ao 503 | AC1 |
| M18 | Trocar `privateApiJson` por `Response.json` no 503 (perde `no-store`) | AC1 (cabeçalho) |
| M19 | Mover a consulta ao storage (ou o 503) para antes do pet ou do tutor | AC7 (testes de pet e tutor com `assertNothingWritten`) e AC11 |
| M20 | Mudar os argumentos de `list` (limite, `search`, pasta) | AC2 e o caminho feliz (`:643-671`) |
| M21 | Engolir o erro (`catch` vazio em volta do `list`) e seguir para a RPC | AC1, AC2, AC6, AC15 |
| M22 | Embrulhar o `list` em `try/catch` que converte a exceção em 409 `PDF_NOT_FOUND` ou no 503 novo | AC15 |
| M23 | Trocar o `code` do 503 para outro valor (ex.: `STORAGE_UNAVAILABLE`) | AC1 (`deepEqual` literal) |

Mutantes equivalentes, se houver, são declarados com o motivo.

## Tarefas

- [x] 1. Estender o duble de erro (campo opcional `statusCode`/`status` em `FakeError`, `web/tests/unit/support/fake-supabase.ts:12`), sem mudar o comportamento dos testes existentes.
- [x] 2. Reescrever o teste de `api-handlers-laudos.test.ts:699-714` só para o objeto ausente (AC5, AC8) e acrescentar, vermelhos, os testes de AC1 a AC4 e AC6, modelados nos de tutor e pet (`:746-814`), mais o teste de caracterização do AC15 (verde antes e depois). Rodar contra a árvore atual e guardar a saída (AC12).
- [x] 3. `web/src/app/api/laudos/[id]/results-local/route.ts` (`:148`): separar `if (storageError)` (log só do código por D3 + 503 por D1/D2, sem função nova) do `if (!objects?.some(...))` (409 inalterado, linha de código intocada) (AC1 a AC6, AC10, AC11).
- [x] 4. Rodar `api-handlers-laudos.test.ts` e, da raiz, `npm run lint`, `npm run typecheck`, `npm test`, `npm run check:migrations`; registrar a cobertura antes e depois (AC7, AC13).
- [x] 5. Preparar para o `@qa` as mutações M1 a M23 (comando e diff de cada uma), rodar e registrar (AC14).
- [x] 6. `git diff --name-only`, File List, Dev Agent Record, Change Log (AC9, AC11).

## Riscos

1. **"Nada foi salvo" tem de continuar verdadeiro.** O 503 sai antes da RPC (`:164`) e depois de só leituras e do contador de cota. Se alguém reordenar a rota e o 503 passar a sair depois de uma escrita, a mensagem fica falsa; AC2 e M13/M14 guardam isso. A mensagem diz "nesta tentativa" de propósito: num laudo já `concluido` (reenvio com a mesma chave, `:86-93`) uma gravação **anterior** pode existir.
2. **A conferência do storage vem antes da RPC idempotente.** Num reenvio de laudo já `concluido` (duplo clique ou resposta perdida), uma falha do storage agora devolve 503 em vez de 409; antes, a mesma falha já impedia o `already_applied`. Não muda o alcance do defeito, só o texto; registrado para o `@po`.
3. **Cota consumida a cada tentativa.** O contador (`:52`) é consumido antes do storage; tentar de novo várias vezes durante uma indisponibilidade pode levar ao 429 `RATE_LIMITED`. Efeito já existente (vale também para o 409 e para os 503 do banco). Conferido pelo `@po`: 20 chamadas por 60 segundos **por usuário** (`supabase/migrations/20261202120500_iter003_anonymous_rate_limit.sql:217`, chave `scope, actor_user_id`, `:227-228`), escopo compartilhado com `exames-manuais/route.ts:50`, `review/route.ts:59` e `review/reject/route.ts:42`. Julgamento em "Decisões do @po" (risco a).
4. **O "código" do storage não é um código de banco.** `statusCode` é texto do serviço de storage (ex.: um número HTTP em texto); o valor real em produção para cada falha **não foi observado** (sem credencial, invariante 6). O `|| 'UNKNOWN'` cobre ausência; o conteúdo do `statusCode` não é PII por natureza, mas o `@qa` confere que nenhum teste põe path ou id nele.
5. **Falha que não vem em `error`.** `createServiceClient()` lança se faltar configuração (cai no `catch` final: 500 `INTERNAL` com log do `name`, `:191`), e uma exceção dentro de `list` seguiria o mesmo caminho. Conferido pelo `@po` por leitura e por execução: ver "Decisões do @po" (risco b) e AC15.
6. **Texto da tela é o do servidor.** Qualquer mudança futura em `error` do 503 muda o que a pessoa lê; por isso AC10 prende o literal.
7. **Conflito textual com a B-40.** B-39 e B-40 editam a mesma rota (a B-40 acentua o texto do 409 de `:150`) e o mesmo arquivo de teste. Ver D7.
8. **Sem prova com storage real.** O erro do storage é simulado pelo harness; sem sessão real, sem storage real, sem navegador. A conferência em produção fica com o dono (mesmo limite da `REL-FIX-011`, A-09).

## Fora de escopo

- **B-40:** acento, grafia e "nesta tentativa" nas mensagens da rota e da tela, texto fixo para queda de rede no navegador (`LocalExtractionReview.tsx:165-167`). O texto do **409** continua exatamente como está (`'O PDF ainda nao foi confirmado no armazenamento'`); o texto do **503 novo** já nasce acentuado (AC10), como o do pet na `REL-FIX-011`.
- Mudar `LocalExtractionReview.tsx`, `LaudoUploader.tsx`, `lab-submission.ts` ou qualquer tela; botão novo; distinguir ação "reenviar" de "tentar de novo" na interface (ver D4).
- Outras rotas e locais com erro de storage tratado como ausência (tabela "Mesmo padrão em outras rotas"): só perguntas em D6.
- Autorização, tenancy, RLS, migrations, `supabase/`, cron, CI, E2E, `web/tests/coverage-floor.json`.
- Criar helper de log ou de resposta compartilhado (D3).
- Auditar produção (nenhuma consulta a banco ou storage reais; invariante 6).

## Decisões abertas para o @po

**Fechadas pelo `@po` em 2026-12-07:** ver "Decisões do @po" abaixo (o texto a seguir é o rascunho do `@sm`, mantido como registro).

- **D1 — Status e `code` do 503.** **Recomendação: 503 com `code: 'LOOKUP_FAILED'`** (alternativa A), o mesmo dos três 503 vizinhos da rota (`:78`, `:118`, `:138`): o cliente da tela não ramifica por `code` (só exibe `error`; `grep` de `LOOKUP_FAILED` em `web/src` só acha rotas e `manual-entry-input.ts:161-168`, do lançamento manual, outra tela), e o plano diz "mesmo padrão da `REL-FIX-011`". Alternativa B: `code` novo `STORAGE_UNAVAILABLE`, que separa nos logs e em quem consome a API "falha do storage" de "falha do banco" (custo: um código novo no vocabulário da API, sem consumidor hoje). Status 503 nas duas (falha de dependência, tentar depois). Sem `Retry-After` (D4 da `REL-FIX-011`).
- **D2 — Texto do 503** (aparece no alerta da tela; acentuado; "nada foi salvo nesta tentativa"; não manda reenviar o PDF):
  - **A (recomendada):** `Não foi possível conferir agora se o PDF está no armazenamento. Nada foi salvo nesta tentativa: tente salvar de novo.` (mesma estrutura da mensagem do pet, `route.ts:118`).
  - **B:** `Não conseguimos confirmar o PDF neste momento. Nada foi salvo nesta tentativa; seus valores continuam na tela. Tente salvar de novo em instantes.` ("seus valores continuam na tela" é verdade por leitura, `LocalExtractionReview.tsx:165-167`, mas liga o texto do servidor ao comportamento da tela: se a tela mudar, a frase fica falsa).
  - Nas duas o corpo do 409 não muda.
- **D3 — Log: campo, valor e helper.** **Recomendação:** `{ code: storageError.statusCode || 'UNKNOWN' }`, mensagem `'[POST /api/laudos/:id/results-local] storage check failed'`, `console.error` inline, **sem helper novo** (não há helper reutilizável; a rota tem quatro `console.error` inline e `src/app/api/**` tem folga pequena de função no piso de cobertura). Alternativas: (b) `{ name: storageError.name }`, como o `abandon/route.ts:96-98` (mas `name` é o nome da classe, não o "código" que o plano pede); (c) os dois campos. A recomendação segue o texto do plano ("log só do código") e as três linhas vizinhas. Em todas, `message` fica de fora.
- **D4 — O que a tela faz.** **Recomendação: nada** (AC9): o alerta já mostra o `error` do servidor, mantém rascunho e confirmação e libera o botão, e a chave de idempotência é mantida. Alternativa: tratamento próprio na tela (por exemplo, oferecer "reenviar o PDF" só no 409), que mexe em `LocalExtractionReview.tsx`/`LaudoUploader.tsx`, pede prova em navegador e vira linha própria (`@ux-design-expert`).
- **D5 — `data` ausente sem erro (`{ data: null, error: null }`).** Hoje cai no 409 (`!objects`). **Recomendação:** manter 409 (AC5(c)); o cliente real devolve `data` ou `error`, e tratar a combinação inesperada como "ausente" é o comportamento atual. Alternativa: tratar como 503 (resposta malformada do storage), que muda o 409 de um caso que o plano diz para manter.
- **D6 — Outras rotas (só pergunta; nenhuma entra aqui).** (i) `revisao/page.tsx:58-62`: erro de `createSignedUrl` vira "sem link do PDF" sem log, por decisão escrita no comentário; quer uma linha de backlog para pelo menos logar o código? (ii) `supabase/functions/parse-laudo/index.ts:776-777`: o que acontece com falha do `download`? **Não conferido** pelo `@sm`; quer que o `@analyst` ou o `@dev` leiam e registrem? (iii) O padrão de "uma linha por local" da `REL-FIX-011` ainda vale para o que o `@po` decidir.
- **D7 — Ordem com a B-40.** As duas stories editam `results-local/route.ts` perto de `:150` e `api-handlers-laudos.test.ts` perto de `:699-714`. **Recomendação:** fazer a B-39 antes da B-40 (a B-39 mantém o texto do 409 e a B-40 o acentua com o `deepEqual` do AC5 já escrito à mão, que a B-40 atualiza); se a B-40 vier primeiro, o literal do AC5 desta story passa a ser o acentuado. O `@po` decide a ordem; a dependência no plano é só B-17 nas duas.

## Validação do @po (Pax, 2026-12-07)

**Veredito: GO, 9/10.** Status Draft → Ready. As decisões abertas acima estão fechadas em "Decisões do @po" (abaixo); os ACs e o texto do plano já trazem os literais finais.

### Checklist de 10 pontos (`validate-next-story`)

| # | Ponto | Nota | Observação |
|---|---|---|---|
| 1 | Título e objetivo claros | 1 | Um defeito, uma condição, dois resultados (503 para erro, 409 inalterado para ausente) |
| 2 | Descrição completa (problema, estado atual) | 1 | Ordem da rota e ponto do defeito conferidos pelo `@po` (abaixo); reprodução por execução confirmada |
| 3 | Critérios de aceite testáveis | 1 | Corpos literais (503 e 409), linha de log literal, cabeçalhos, chamadas exatas ao storage, M1 a M23 |
| 4 | Escopo dentro e fora definido | 1 | B-40 fora; tela fora (D4); outras rotas só registradas (D6, linha B-57) |
| 5 | Dependências mapeadas | 1 | `REL-FIX-011` no `main`; ordem com a B-40 decidida (D7) |
| 6 | Estimativa compatível | 1 | P, 0,25 d, igual ao plano; o AC15 é um teste curto de caracterização |
| 7 | Valor claro | 1 | A pessoa deixa de ser mandada reenviar um PDF que provavelmente está guardado; o incidente passa a ter log |
| 8 | Riscos documentados | 1 | "Nada foi salvo", cota, exceção do `list`, conflito com a B-40, falta de prova real |
| 9 | Critério de pronto | 1 | AC12 (falha antes, passa depois), AC13 (gate e cobertura), AC14 (mutações) |
| 10 | Alinhamento com plano, achado e fatos do código | 0,5 | Três ajustes feitos nesta validação: literais de D1 e D2 nos ACs e no plano; AC15 para a exceção do `list` (o rascunho dizia "não conferido"); risco da cota medido (20 por 60 s por usuário, escopo compartilhado). Meio ponto a menos porque o valor real de `statusCode` em produção segue não observado |

Total 9,5, arredondado para 9.

### Fatos conferidos no código pelo `@po` (worktree em `f2c46bc`, árvore igual a `33929ce` em `web/`)

- **Ordem da rota** (`web/src/app/api/laudos/[id]/results-local/route.ts`): id UUID `:44`; `authorizeClinicalRoute` `:46-48`; CSRF `:50`; cota `:52-64`; corpo e chave `:66-68`; laudo `:70-79` (503 `LOOKUP_FAILED`, log `{ code: laudoError.code }`, `:77-78`); clínica, autor, estado `:80-93`; path canônico `:95-105`; pet `:107-124`; tutor `:126-141`; `createServiceClient()` `:143`; `list` `:145-147`; condição única e 409 `:148-153`; montagem `:155-162`; RPC `save_local_laudo_result` `:164-170`, única escrita de dado clínico. Antes de `:148` só há leituras com o cliente da sessão e o contador de cota (`:52`). Confirmado: nenhuma gravação de dado clínico antes do ponto do 503 novo.
- **Os três 503 vizinhos:** laudo `:77-78` (`'Nao foi possivel verificar o laudo'`, log `{ code: laudoError.code }`); pet `:115-120` (`'Não foi possível consultar o cadastro do paciente. Nada foi salvo nesta tentativa: tente salvar de novo.'`, log `{ code: petError.code || 'UNKNOWN' }`); tutor `:135-140` (`'Não foi possível consultar o cadastro do tutor. Nada foi salvo: tente salvar de novo.'`, log `{ code: tutorError.code }`). Todos `LOOKUP_FAILED`, `privateApiJson`, sem `Retry-After`, prefixo `[POST /api/laudos/:id/results-local] <coisa> lookup failed`.
- **Erro do `list`** (`web/node_modules/@supabase/storage-js`, 2.105.4): `StorageError` declara `status: number | undefined` e `statusCode: string | undefined`, mais `name` e `message`, **sem `code`** (`dist/index.d.mts:14-26`; `StorageApiError` `:37-47`; `StorageUnknownError` `:52-55`, que guarda também `originalError`). Em `dist/index.mjs:308-320`, `statusCode` vem do JSON de erro do serviço (`err.statusCode || err.code || status`); a `message` vem do texto do serviço ou da exceção original (`_getErrorMessage`, `:287-299`): fica fora do log.
- **Tela** (`web/src/components/lab/LocalExtractionReview.tsx`): qualquer resposta não ok lança `Error(body?.error ?? 'Não foi possível salvar os valores revisados.')` (`:160-162`); o `catch` faz `setPhase('review')` e `setError(...)` (`:165-167`) sem zerar rascunho nem seleção; alerta em `:231-236`; botão "Salvar valores conferidos e gerar tabela" em `:312`, liberado por `canSaveLocalReview` (`web/src/lib/lab/local-extraction/local-review.ts:61-68`). A tela não ramifica por `code` nem por status: 409 e 503 só diferem no texto. Chave mantida depois de falha (`web/src/lib/lab/lab-submission.ts:73-81`, comentário do contrato).
- **Teste que funde os casos:** `web/tests/unit/api-handlers-laudos.test.ts:699-714`, três respostas de `list` (vazia, `outro.pdf`, `error` com `name` e `message` sentinela) e a mesma asserção 409 `PDF_NOT_FOUND` sem gravar; não afirma log. Harness: `FakeError` sem `status`/`statusCode` (`web/tests/unit/support/fake-supabase.ts:12`); o callback de storage pode devolver `{ data, error }` ou lançar (`:136-142`); `userWriteRpcCalls` exclui a RPC da cota (`route-test-harness.ts:238`); `assertNothingWritten` (`:257-262`) não serve para este caso.
- **Reexecução** (teste descartável do `@po`, fora do repositório, derivado do do `@sm`; `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --test`, 8 de 8 passaram, só medem): lista vazia, `outro.pdf`, erro `StorageApiError` 500, erro sem `statusCode`, `{ data: null, error: null }` e erro com `original.pdf` na lista → todos **409** `{"ok":false,"error":"O PDF ainda nao foi confirmado no armazenamento","code":"PDF_NOT_FOUND"}`, 1 chamada `list`, 0 RPC, 0 log, 1 chamada de cota; `list` que lança → **500** `INTERNAL`, log `["[POST /api/laudos/:id/results-local] unexpected",{"name":"Error"}]`, 0 RPC; objeto presente → 200 `saved`, 1 RPC.

## Decisões do @po (2026-12-07)

- **D1 — `code` do 503: `LOOKUP_FAILED`.** Razão: (1) o único chamador da rota (`LocalExtractionReview.tsx:151-167`) não lê `code`, só `error`; (2) `client-mutation.ts` mapeia só códigos genéricos (`UNAUTHENTICATED`, `FORBIDDEN`, `VALIDATION` etc., `web/src/lib/client-mutation.ts:103-142`) e não é usado por esta tela; (3) o único consumidor de `LOOKUP_FAILED` fora das rotas é `manualExamAmbiguousMessage` (`web/src/lib/lab/manual-entry-input.ts:168-170`), que diz "não conseguiu consultar o cadastro"; ele só serve ao lançamento manual (`exames-manuais`), então hoje **nenhuma tela mostra "cadastro" para este 503**; (4) o contrato da `LAB-FIX-006` para `LOOKUP_FAILED` é "a verificação prévia falhou antes de qualquer gravação; nada foi salvo nesta tentativa", que é exatamente o caso aqui; (5) o plano pede "mesmo padrão da `REL-FIX-011`". Código novo (`STORAGE_UNAVAILABLE`) não teria consumidor e perderia esse contrato. Cuidado registrado: se um dia a tela de `results-local` passar a usar `manualExamAmbiguousMessage`, o texto de "cadastro" ficaria errado para este caso; quem fizer isso precisa diferenciar pela origem, não pelo `code`. A distinção banco/storage fica no **log** (mensagem fixa diferente), não no `code`. Status 503, sem `Retry-After` (D4 da `REL-FIX-011`).
- **D2 — Texto do 503, literal final (123 caracteres):** `Não foi possível conferir o PDF do laudo agora. Nada foi salvo nesta tentativa: aguarde um instante e tente salvar de novo.` Razão: quem lê é médico veterinário ou atendente; "conferir o PDF do laudo" diz o que falhou sem a palavra técnica "armazenamento" e sem afirmar que o PDF sumiu; "Nada foi salvo nesta tentativa" é verdade no ponto do 503 (antes da RPC) e segue a `REL-FIX-011` e a `LAB-FIX-006` (uma tentativa anterior com a mesma chave pode ter gravado); "aguarde um instante e tente salvar de novo" diz o que fazer, não manda reenviar o PDF e espaça as tentativas (risco a). Mesma estrutura da mensagem do pet (`route.ts:118`): frase do que falhou, ponto, "Nada foi salvo nesta tentativa:", instrução. Com acento, sem travessão, sem inglês. A alternativa B do `@sm` ("seus valores continuam na tela") foi recusada: amarra o texto do servidor ao comportamento da tela.
- **D3 — Log:** exatamente `console.error('[POST /api/laudos/:id/results-local] storage check failed', { code: storageError.statusCode || 'UNKNOWN' })`, inline, sem helper novo. Razão: mesmo prefixo e mesma forma `{ code }` dos três vizinhos; o plano pede "log só do código" e, no storage, o código é o `statusCode` (o erro não tem `code`). O `statusCode` é seguro: vem do serviço de storage como código HTTP em texto ou código de erro do serviço (`index.mjs:313-318`), sem path, nome de arquivo ou id. Ficam **fora**: `message` (texto livre do serviço ou da exceção, pode trazer path ou bucket), `name`, `status`, `originalError`, `folder`, ids. `|| 'UNKNOWN'` (não `??`) cobre ausência e texto vazio, como o AC5b da `REL-FIX-011`. O 409 do objeto ausente continua sem log.
- **D4 — Tela: nenhuma mudança.** Razão: a tela já mostra o `error` do servidor, mantém rascunho, seleção, confirmação e a chave de idempotência, e libera o botão (fatos acima). Diferenciar "reenviar" de "tentar de novo" por botão exigiria prova em navegador e não é pedido pelo item.
- **D5 — `{ data: null, error: null }`: segue 409 `PDF_NOT_FOUND`.** Razão: é o comportamento de hoje (medido), o plano manda manter o objeto ausente inalterado, e o cliente real devolve `data` ou `error` (`handleOperation`, `index.mjs:471-485`). AC5(c) prende.
- **D6 — Outras rotas: nenhuma entra aqui.** (i) `supabase/functions/parse-laudo/index.ts:774-783`: erro ou ausência do `download` viram a mesma falha `storage_missing`, porém marcada como recuperável (`retryable: true`, `supabase/functions/parse-laudo/contracts.ts:331-340`; `RECOVERABLE_ERRO_IA` em `web/src/lib/lab/laudo-reanalysis.ts:29-35`) e com texto neutro "Erro ao acessar o arquivo PDF no armazenamento." (`supabase/functions/parse-laudo/contracts.ts:822-823`): não engana a pessoa, **sem linha**. Não conferido se loga. (ii) `web/src/app/lab/pacientes/[petId]/laudos/[laudoId]/revisao/page.tsx:53-61`: falha de `createSignedUrl` some em silêncio (o link "PDF original" simplesmente não aparece, `:92`), sem log e sem aviso; quem revisa a leitura da IA pode aprovar sem saber que o PDF não pôde ser aberto. Merece linha própria, baixa prioridade:

  **B-57 (nova, baixa prioridade):** Revisão do laudo lido pela IA (`web/src/app/lab/pacientes/[petId]/laudos/[laudoId]/revisao/page.tsx:53-61`): se o link temporário do PDF original não puder ser gerado (`createSignedUrl` com erro), a página segue sem o link, sem aviso e sem log; quem revisa não sabe que o PDF existia e não pôde ser aberto. Manter a página funcionando, mas mostrar um aviso curto de que o PDF não pôde ser aberto agora (recarregar a página) e registrar log só com o código do erro, sem path nem id (origem: D6 da `REL-FIX-018`). Baixa prioridade | `@ux-design-expert` (texto) `@sm` `@po` `@dev` `@qa` | — | 0,25 d | Teste que falha antes e passa depois com erro do storage: aviso visível e log só do código; com link gerado, página igual à de hoje; `lint`, `typecheck` e `test` verdes |
- **D7 — Ordem: B-39 antes da B-40, confirmada.** Razão: as duas editam `route.ts` perto de `:148-153` e `api-handlers-laudos.test.ts` perto de `:699-714`; a B-39 mantém o 409 sem acento (AC5 literal) e a B-40, depois, acentua o literal e atualiza o teste. Se a B-40 for implementada primeiro, o AC5 desta story passa a usar o literal acentuado que a B-40 aprovar, e o restante não muda.

### Riscos julgados pelo @po

- **(a) Cota consumida antes do 503.** Conferido: `laudo_local_extraction` permite 20 chamadas em 60 segundos por usuário (`supabase/migrations/20261202120500_iter003_anonymous_rate_limit.sql:217`, chave por `actor_user_id`), compartilhadas com o lançamento manual e a revisão da IA. Chegar ao 429 exige mais de 20 tentativas num minuto; com o texto da D2 ("aguarde um instante") isso é improvável num uso humano, e o 429 tem texto próprio verdadeiro ("Muitas extrações em sequência. Aguarde e tente novamente.", `route.ts:55`) e não perde rascunho. **Não muda o texto além do "aguarde um instante" e não pede AC**; fica como nota. Não mexer na ordem cota → storage (a cota protege a rota antes de qualquer consulta).
- **(b) Exceção lançada pelo `list`.** Por leitura do `storage-js` instalado, a queda de rede (`fetch` rejeitado) e a resposta não-JSON passam por `handleError` e voltam como `StorageUnknownError` em `error`, não como exceção (`index.mjs:358-370`, `:308-320`, `:471-485`); portanto cairão no 503 novo. Só uma exceção fora desse caminho (por exemplo, configuração ausente em `createServiceClient()`) chega ao `catch` final: hoje e depois, **500 `INTERNAL`**, log só com `name`, nada gravado (medido). É aceitável: é falha de configuração, não de consulta, e o log não vaza nada. Decisão: **não converter em 503**, mas prender o comportamento com o **AC15** (caracterização) e a M22, para que a correção não embrulhe o `list` em `try/catch`.

## Dev Notes (conferido no código, 2026-12-07)

- Invariantes tocadas: 3 (service role só depois de autorizar: a ordem não muda; o cliente de serviço já é criado em `:143`) e 7 (sem PII, path ou id em log: AC3/AC4). 2 (tenancy) inalterada: `clinic_id` do path vem de `authorization.clinicId` (`:95`, `:144`), não do cliente.
- O `folder` e o path são calculados a partir da autorização e do id validado (`:95`, `:144`); **nunca** vão para log nem para o corpo.
- Fixtures: `localInput()`, `saveLocal()`, `pdfStored` e `localBody` em `api-handlers-laudos.test.ts:598-615`; modelo de teste com `logs` exatos: `:746-814`.
- Execução dos gates: da raiz, `npm run lint`, `npm run typecheck`, `npm test`.

## Limites de verificação (declarados)

- Prova só por teste de unidade com storage simulado; **sem** storage real, sem banco real, sem navegador. O valor real de `statusCode` em produção **não foi observado** (invariante 6; A-09 do dono). Que a queda de rede chega como `error` (e não como exceção) foi conferido **por leitura** do `@supabase/storage-js` 2.105.4 instalado (risco b em "Decisões do @po"), não contra um storage real.
- O efeito na tela é por leitura de código (`arquivo:linha` acima); nenhum teste de navegador para o 503 desta rota.
- Não conferido: o fluxo de reenvio do PDF em `LaudoUploader` depois de um 409; se `parse-laudo` loga o erro do `download` (o que ele responde foi lido pelo `@po`, D6); testes de `ui-e-textos.test.ts` que possam citar o texto do 409 (a busca por `PDF_NOT_FOUND` e pelo texto não achou nenhum).
- CodeRabbit só no WSL do dono: não executado.

## Texto proposto para o plano

Linha B-39 em `docs/plano-conclusao-2026-12.md:99`, nos dois estados, em 6 colunas. Números de linha corrigidos: o plano e a `REL-FIX-011` citam `route.ts:142-150`, hoje `:145-153`. Os campos entre `<>` são do `@devops`/orquestrador depois do merge; o `@sm` e o `@po` não os inventam. O texto do 503 e o `code` já estão com os literais decididos pelo `@po` (D1, D2). A linha **B-57** (D6, texto em "Decisões do @po") entra no plano logo depois da B-56, em 6 colunas, no mesmo PR.

**Estado "Implementada (story `REL-FIX-018`), aguardando CI do PR e merge":**

| B-39 | **Implementada em `<data>`, aguardando CI do PR e merge** (story `REL-FIX-018`, GO `<n>`/10 do `@po`; gate do `@qa` `<veredito>`: `<n>` mutações mortas, controles verdes; `npm test` `<total>`). `results-local` (`web/src/app/api/laudos/[id]/results-local/route.ts`, `:145-153`): erro da consulta ao storage e objeto ausente caíam no mesmo 409 `PDF_NOT_FOUND`, sem log (reproduzido por execução: 409 com o mesmo corpo e zero linhas de log nos dois casos). Agora só o **erro** vira 503 `LOOKUP_FAILED` ("Não foi possível conferir o PDF do laudo agora. Nada foi salvo nesta tentativa: aguarde um instante e tente salvar de novo.") e um log com só o código do erro (`statusCode`, ou `UNKNOWN`), sem path, id nem mensagem; nada é gravado (zero RPC, uma consulta ao storage). Objeto ausente (lista vazia, outro nome, `data` ausente) segue 409 `PDF_NOT_FOUND` com o **mesmo corpo de antes**, sem log. Teste de `api-handlers-laudos.test.ts` que fundia os dois casos reescrito para só o objeto ausente; testes novos do 503, do log, da precedência do erro, do 409 e da exceção do `list` (500 inalterado) | `@dev` `@qa` | B-17 | 0,25 d | Teste que falha antes e passa depois com erro do storage; objeto ausente segue 409 com o mesmo corpo; M1 a M23 mortas; `lint`, `typecheck` e `test` verdes |

**Estado "Concluída":**

| B-39 | **Concluída em `<data>`** (story `REL-FIX-018` Done, GO `<n>`/10, gate do `@qa` `<veredito>`; mesclada pelo PR #`<n>`, `<sha>`; CI do PR, run `<id>` (`pull_request`, cabeça `<sha>`, tentativa 1): `<n>` jobs success e 1 skipped; "Quality Gates" com `<n>` testes, `src/app/api/**` `<l>`%, `<b>`% e `<f>`% contra o piso 91/84/94, "Piso de cobertura: OK."; "E2E Public" e "E2E Smoke" `<resultado>`, sem teste instável nem repetido; CI do `main` depois do merge, run `<id>` (push, `<sha>`): todo verde). `results-local`: a falha da consulta ao storage deixou de virar 409 `PDF_NOT_FOUND`; responde 503 `LOOKUP_FAILED` ("Não foi possível conferir o PDF do laudo agora. Nada foi salvo nesta tentativa: aguarde um instante e tente salvar de novo."), log só do código, nada gravado; objeto ausente segue 409 com o mesmo corpo. Sem prova contra storage real: a conferência em produção fica com o dono (A-09) | `@dev` `@qa` | B-17 | 0,25 d | Teste que falha antes e passa depois com erro do storage; objeto ausente segue 409 com o mesmo corpo; `lint`, `typecheck` e `test` verdes |

## File List

| Arquivo | Mudança prevista |
|---|---|
| `docs/stories/REL-FIX-018.falha-do-storage-no-results-local-vira-503-e-nao-pdf-nao-confirmado.md` | esta story (`@sm`, `@po`; `@dev`: tarefas, File List, Dev Agent Record, Change Log, status) |
| `web/src/app/api/laudos/[id]/results-local/route.ts` | `:148`: `if (storageError)` 503 + log só do código; `if (!objects?.some(...))` 409 inalterado. Sem função nova (`@dev`). **Feito** (`44f0cc3`): +10/−1, só esse trecho |
| `web/tests/unit/api-handlers-laudos.test.ts` | teste de `:699-714` reescrito só para objeto ausente (corpo literal, sem log); testes novos de AC1 a AC4 e AC6 (`@dev`). **Feito** (`fb25d09`): mais o teste do AC15 e o de vazamento no `console.error` |
| `web/tests/unit/support/fake-supabase.ts` | tipo `FakeError` (`:12`) com `status`/`statusCode` opcionais, para simular o erro real do storage (`@dev`; se preferir asserção de tipo no teste, este arquivo sai da lista). **Feito** (`fb25d09`): só o tipo, sem mudança de comportamento |
| `docs/qa/gates/REL-FIX-018-*.yml` | gate (`@qa`) |
| `docs/plano-conclusao-2026-12.md` | linha B-39 nos dois estados e linha nova B-57 (orquestrador/`@devops`) |

Não tocados: `web/src/components/lab/`, `web/src/lib/lab/lab-submission.ts`, `web/src/app/api/laudos/[id]/abandon/`, `web/src/app/lab/`, `supabase/` (inclusive `functions/`), `web/tests/coverage-floor.json`, `.github/`.

## Registro do @sm

- `[AUTO-DECISION]` Número `REL-FIX-018` → indicado pelo orquestrador (`REL-FIX-015` existe em outro worktree, ainda não mesclada; no `main` em `33929ce` a série vai até `-017`, sem `-015` nem `-018`) (reason: `ls docs/stories` e `grep REL-FIX-018`).
- `[AUTO-DECISION]` Recomendar `code: 'LOOKUP_FAILED'` → plano diz "mesmo padrão da `REL-FIX-011`", a tela não ramifica por `code`, e a rota já usa esse código em três 503; código novo fica como alternativa B (reason: `grep LOOKUP_FAILED` em `web/src`).
- `[AUTO-DECISION]` Log com `statusCode` e não `code` → o erro do `list` do `@supabase/storage-js` 2.105.4 não tem `code` (tem `status`/`statusCode`); o plano pede "só o código" (reason: `index.d.mts:14-25`, `:37-40`).
- `[AUTO-DECISION]` `{ data: null, error: null }` mantido no 409 → é o que o `!objects` faz hoje e o plano pede o objeto ausente inalterado (reason: `route.ts:148`).
- `[AUTO-DECISION]` Nenhuma mudança de tela proposta → a leitura mostra que a tela já exibe o `error` do servidor, mantém o rascunho e a chave, e libera o botão; mexer na tela exige prova em navegador (reason: `LocalExtractionReview.tsx:151-167`, `:231-236`; `lab-submission.ts:73-81`).
- `[AUTO-DECISION]` Sem helper de log novo → não existe um reutilizável e a mudança cabe em dois `if` sem função nova, o que protege o piso de cobertura (reason: `route.ts:77`, `:116`, `:136`, `:174`; `LAB-FIX-012`, Riscos 3).
- Números de linha do plano defasados: `route.ts:142-150` (plano e `REL-FIX-011`) é hoje `:145-153`; a `REL-FIX-011` cita a tela em `:152-167` e `:160-167`, hoje `:151-167`.
- Medição por execução com teste descartável fora do repositório (`/tmp/claude-0/s/414586641564/scratchpad/sm-b39/`); nenhum arquivo de `web/` tocado, `git status` limpo antes do commit.

## Dev Agent Record (Dex, @dev, 2026-12-07)

Worktree `local/b39` sobre `33929ce`. Commits: `fb25d09` (teste), `44f0cc3` (correção), mais este (story). Evidências fora do repositório em `/tmp/claude-0/s/414586641564/scratchpad/dev-b39/` (`red.out`, `green.out`, `mutations.out`, `mutations-summary.out`, `mutate.py`, `baseline-npm-test.out`, `gate-*.out`, `diff-checks.out`).

### Implementação

- `route.ts:148-162`: dois `if`, sem função nova. `if (storageError)` loga `console.error('[POST /api/laudos/:id/results-local] storage check failed', { code: storageError.statusCode || 'UNKNOWN' })` e responde 503 com o corpo literal da D2 e `code: 'LOOKUP_FAILED'` (D1), via `privateApiJson`, sem `Retry-After`. `if (!objects?.some(...))`: linha do 409 e corpo intocados (só a condição perdeu `storageError ||`). Ordem da rota e `createServiceClient()` inalterados (AC11).
- `fake-supabase.ts:12`: `FakeError` com `status?` e `statusCode?` opcionais; nenhum teste existente mudou de comportamento.
- `api-handlers-laudos.test.ts`: o teste de `:699` foi reescrito para só o objeto ausente (AC5, AC8: lista vazia, `outro.pdf`, `{ data: null, error: null }`; corpo `deepEqual` ao literal de hoje, `logs` vazio, zero RPC, uma chamada `list`). Novos: 4 casos de erro do storage (AC1 a AC4, AC10: (a) `StorageApiError` 500, (b) `StorageUnknownError` sem `statusCode`, (c) só `message`, e `statusCode: ''`), AC6 (erro vence `original.pdf`), invariante 7 (uma `message` com path e nome de arquivo fictícios; os argumentos capturados do `console.error` são exatamente `[[mensagem fixa, { code: '404' }]]` e nada do path, do arquivo nem da `message` aparece) e AC15 (`list` que lança segue 500 `INTERNAL`, log só com `name`).

### Falha antes, passa depois (AC12)

Comando, de `web/`: `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --test --test-reporter=spec tests/unit/api-handlers-laudos.test.ts`.

- Contra `fb25d09` com a rota de `33929ce`: 49 testes, 43 passam, 6 falham, todos com `409 !== 503` (os 4 do AC1 a AC4, o AC6 e o de vazamento). Verdes já nesse momento: AC5 (409 com o corpo de hoje), AC15 (500), caminho feliz e recusas (AC7).
- Contra `44f0cc3`: 49 de 49.

### Mutações (AC14)

Uma por vez em `route.ts`, rodando o arquivo de teste acima, restaurando com `git checkout --` e conferindo `git status --porcelain` vazio após cada uma (`mutate.py`). **36 de 36 mortas**, nenhuma equivalente.

| # | Mutação | Testes que caíram |
|---|---|---|
| M1 | condição única original (409 para erro e ausência) | AC1 a AC4 (4 casos), AC6, vazamento |
| M2 | 503 também para objeto ausente | AC5 |
| M3 | 409 para o erro, com log | AC1 a AC4, AC6, vazamento |
| M4 | ausência checada antes do erro | AC1 a AC4 (`data: null` + erro cai no 409), vazamento. **O AC6 não a derruba** (com `original.pdf` na lista a checagem de ausência não dispara); a tabela da story citava o AC6 |
| M5 | `if (!objects && storageError)` | AC6 |
| M6, M6b | logar `storageError.message` / `String(message)` | AC1 a AC4, AC6, vazamento |
| M7 | logar `folder` | AC1 a AC4, AC6, vazamento |
| M8a a M8d | logar id do laudo, `clinicId`, `userId`, `'original.pdf'` | AC1 a AC4, AC6, vazamento |
| M9a, M9b | logar `name` e `code`; logar o erro inteiro | AC3 (a, b, `''`), AC6, vazamento; o erro inteiro derruba os 4 |
| M10 | sem `\|\| 'UNKNOWN'` | AC3 (b), (c) e `statusCode: ''` |
| M11 | `??` em vez de `\|\|` | AC3 `statusCode: ''` |
| M12 | log no 409 do objeto ausente | AC5 |
| M13 | RPC antes do `if` do storage | AC1 a AC6, vazamento, caminho feliz, `clinic_admin`, LAB-FIX-008 (12 testes) |
| M14 | 503 depois da RPC | AC1 a AC4, AC6, vazamento |
| M15a, M15b | acento no 409; `code` do 409 | AC5 |
| M16a, M16b | 503 sem acento; sem "nesta tentativa" | AC1 a AC4 e AC10, AC6 |
| M17 | `Retry-After` no 503 | AC1 (4 casos) |
| M18 | `Response.json` no 503 | AC1 (4 casos, `cache-control`) |
| M19 | storage antes do pet | testes do pet e do tutor (`REL-FIX-011`, `LAB-FIX-003`), AC7 |
| M20a a M20c | `limit`, `search`, pasta do `list` | caminho feliz, AC2, AC5, AC6, AC15 (8 testes) |
| M21 | engolir o erro e seguir para a RPC | AC1 a AC4, AC6, vazamento |
| M22a, M22b | `try/catch` no `list` convertendo exceção em 409 / no 503 novo | AC15 |
| M23 | `code: 'STORAGE_UNAVAILABLE'` | AC1 a AC4, AC6 |
| X1 (extra) | logar `status` (número) em vez de `statusCode` | AC3 (a), `''`, AC6, vazamento |
| X2 (extra) | `console.warn` em vez de `console.error` | AC1 a AC4, AC6, vazamento |
| X3 (extra) | `message` do erro no corpo do 503 | AC1 a AC4 (AC4), AC6 |

### Gate e cobertura (AC13)

Da raiz do worktree, com `44f0cc3`: `npm run lint` verde; `npm run typecheck` verde; `npm test` 1247 de 1247 (base 1240: −1 teste fundido, +1 reescrito, +7 novos); `npm run check:migrations` "Migration integrity PASS: 45 active file(s)". "Piso de cobertura: OK." nos dois momentos.

| Escopo | Antes (`279e535`) linhas/ramos/funções | Depois (`44f0cc3`) | Piso |
|---|---|---|---|
| `src/lib/**` | 94.09 / 93.31 / 94.11 | 94.09 / 93.31 / 94.11 | 93 / 92 / 92 |
| `src/app/api/**` | 91.86 / 86.40 / 95.12 | 91.99 / 86.66 / 95.12 | 91 / 84 / 94 |
| `results-local/route.ts` | 96.39 / 91.07 / 100 | 98.03 / 93.44 / 100 | (sem piso próprio) |

Folga de funções da API: 1,12 ponto, igual à de antes (nenhuma função nova).

### Escopo (AC9, AC11)

- `git diff --name-only 33929ce`: esta story, `route.ts`, `api-handlers-laudos.test.ts`, `fake-supabase.ts`. `git diff 33929ce -- web/src/components web/src/lib supabase web/tests/coverage-floor.json` vazio; `package.json` intocado. A linha do 409 (`route.ts:149-152` de antes) não aparece no diff.
- Tela, por leitura em `44f0cc3` (sem mudança de código): o `error` do servidor vira `Error` em `LocalExtractionReview.tsx:160-162` e vai para o alerta (`:165-167`, `:231-236`); o `catch` não zera rascunho, seleção nem confirmação; o botão "Salvar valores conferidos e gerar tabela" (`:308-312`) volta a depender de `canSave`; a chave de idempotência é mantida depois de falha (`lab-submission.ts:73-81`). `frontend-safety.test.ts:1137` ("LAB-FIX-003 AC11") passou sem edição na suíte. Sem teste de navegador (limite declarado).

### Registro

- `[AUTO-DECISION]` `FakeError` estendido em vez de asserção de tipo no teste → mudança de uma linha de tipo, reaproveitável e sem efeito em execução (reason: Tarefa 1 e File List).
- `[AUTO-DECISION]` AC3 com `statusCode: ''` como quarto caso parametrizado (mesmo corpo, mesmas asserções) → mata a M11 sem teste à parte (reason: AC3, última frase).
- `[AUTO-DECISION]` Teste de vazamento captura os argumentos crus do `console.error` (envolvendo o duble do harness e restaurando no `finally`), além do `logs` serializado → prova direta pedida pelo orquestrador.
- Correção no próprio teste antes do commit final de teste: a primeira versão do teste de vazamento procurava `'laudos/'`, que aparece na mensagem fixa (`/api/laudos/:id`); trocado por trechos só do path fictício (`'laudos/clinics'`, `'66666666-7777'`). O vermelho foi registrado de novo depois disso.
- IDS: REUSE do harness (`setupClinical`, `logs`, `assertLogsClean`, `assertNoInternalDetail`, `SENTINEL`) e do formato dos testes do pet e do tutor; ADAPT de `FakeError`; nenhum arquivo novo no repositório.
- Não conferido: CodeRabbit (só no WSL do dono); storage real, valor real de `statusCode` em produção, navegador; E2E não rodado (fora do gate desta story).

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-07 | 0.1 | Rascunho a partir do item B-39 do plano e da D3 da `REL-FIX-011`: reprodução por execução (erro do storage, objeto ausente e controle), ordem da rota com `arquivo:linha`, o que a tela faz com 409 e 503, o que o harness permite simular, levantamento de outras rotas, ACs 1 a 14, mutações M1 a M21, decisões D1 a D7 e texto do plano em 6 colunas | River (@sm) |
| 2026-12-07 | 0.2 | Validação do `@po`: GO 9/10, Draft → Ready. D1 a D7 decididas (`LOOKUP_FAILED`; texto do 503; log `{ code: statusCode \|\| 'UNKNOWN' }`; tela sem mudança; `data` nulo sem erro segue 409; linha B-57 nova; B-39 antes da B-40). Literais nos ACs e no texto do plano; AC15 e M22/M23 novos (exceção do `list` segue 500; `code` preso); riscos da cota e da exceção julgados com `arquivo:linha` e reexecução | Pax (@po) |
| 2026-12-07 | 0.3 | Implementada: teste (`fb25d09`, 6 vermelhos por `409 !== 503`), correção (`44f0cc3`, dois `if` na rota, sem função nova), 36 mutações mortas (M1 a M23 com variantes e 3 extras), `npm test` 1247/1247, piso de cobertura OK. Status Ready for Review, aguardando gate do `@qa` | Dex (@dev) |
| 2026-12-07 | 0.4 | Gate do `@qa`: PASS (`docs/qa/gates/REL-FIX-018-falha-do-storage-no-results-local-vira-503-e-nao-pdf-nao-confirmado.yml`). Vermelho (6 por `409 !== 503`) e verde (49/49) refeitos; 60 mutações do `@qa`, 58 mortas, 1 viva equivalente e 1 viva registrada (TEST-RF18-01, low); SEC-RF18-01 (low, forma do `statusCode` não validada antes do log); `npm test` 1247/1247, piso de cobertura OK. Condição: CI do PR verde (COND-RF18-01) | Quinn (@qa) |
| 2026-12-07 | 1.0 | PR #79 mesclado (`5dbc084`); CI do PR: run `47728689774` (`pull_request`, cabeça `fd6e4d3`, tentativa 1): 12 jobs success e 1 skipped, sem repetição de teste; "Quality Gates" com 1269 testes, `src/lib/**` 94.10%, 93.34% e 94.11% contra o piso 93/92/92 e `src/app/api/**` 92.10%, 86.83% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 178 passed e 4 skipped; "E2E Smoke" 3 passed em cada um dos três navegadores. CI do `main`, run `47729509364` (`push`, `5dbc084`, tentativa 1): 12 jobs success e 1 skipped, sem repetição de teste, 1269 testes, "Piso de cobertura: OK."; Vercel no commit: *Deployment has completed*. Plano atualizado (B-39 Concluída; linhas B-57 e B-58 novas); anotação de fechamento no gate da REL-FIX-011. Os hashes citados acima são anteriores ao rebase e ficam como histórico; valem os do gate e do PR. Status: Done | orquestrador (@devops) |
