# REL-FIX-011 — Falha do banco ao ler o pet vira 503 `LOOKUP_FAILED` (e não 404) na exportação e no `results-local`

**Status:** Draft
**Tipo:** correção de confiabilidade (SDC) · **Data:** 2026-12-06 · **Validação:** pendente (@po)
**Origem:** item B-17 de `docs/plano-conclusao-2026-12.md:77` ("REL-002 (low, `ITER-004`): falha do banco ao ler o pet vira 404 em `lab/export` e em `results-local` (`PET_NOT_FOUND`); mapear para 503 `LOOKUP_FAILED` com log só do código e atualizar os testes `[ACHADO-1]`/`[ACHADO-3]`"; critério do plano: "Achado fechado no gate"). Achado REL-002 em `docs/qa/gates/ITER-004-testes-e-ci-de-verdade.yml:318-328` (severity low, owner @dev, `status: open`, não bloqueante). Registrado como fora de escopo na `LAB-FIX-003` (`docs/stories/LAB-FIX-003.*.md:45`, `:111`, `:195`) para a Parte A não crescer.
**Executor:** @dev · **Gate:** @qa · **Estimativa:** P, 0,5 dia. Sem banco, sem migration, sem E2E novo, sem mudança de tela.

## Problema

Duas rotas leem o pet com o cliente da sessão do usuário (RLS) e tratam **falha da consulta** e **pet inexistente** como a mesma coisa, um 404. Para o usuário, um incidente do banco vira "o paciente não existe", e nada é registrado.

1. **Exportação** — `web/src/app/api/lab/export/route.ts:97-102`:

   ```
   const { data: pet } = await supabase.from('pets').select('nome, especie')
     .eq('id', petId).eq('clinic_id', authorization.clinicId).maybeSingle()
   if (!pet) return privateApiJson({ error: 'Pet não encontrado.' }, { status: 404 })   // :104-106
   ```

   O `error` da consulta **nem é lido** (`:97`). Falha do banco cai em `!pet` e responde 404 com o corpo `{ error: 'Pet não encontrado.' }`, sem log. É a única leitura em `web/src/app/api/**` que descarta o `error` (conferido por `grep` de `const { data… } = await` sem `error`: 1 ocorrência).
2. **`results-local`** — `web/src/app/api/laudos/[id]/results-local/route.ts:113-121`:

   ```
   const { data: pet, error: petError } = await supabase.from('pets')…maybeSingle()
   if (petError || !pet) return privateApiJson({ ok: false, error: 'Paciente nao encontrado', code: 'PET_NOT_FOUND' }, { status: 404 })
   ```

   O `error` é lido, mas fundido com `!pet` no mesmo 404 `PET_NOT_FOUND`, sem log. A leitura do laudo logo acima (`:76-85`) e a do tutor logo abaixo (`:123-138`) já distinguem e devolvem 503 `LOOKUP_FAILED`.

Ambas são de leitura da clínica já autorizada: nada é gravado errado (diferente do REQ-002 do tutor, corrigido na `LAB-FIX-003`). O dano é a mensagem enganosa ("paciente não encontrado") e o incidente escondido. O achado diz o mesmo: "Não vaza dado; induz o usuário a erro e esconde incidente" (`ITER-004-…yml:322-325`).

## Valor

Quem exporta ou salva um resultado durante uma falha do banco passa a ver "tente de novo" em vez de "paciente não encontrado", e a operação ganha um log com o código do erro para detectar o incidente. Fecha o REL-002 (low) que a `LAB-FIX-003` deixou aberto de propósito.

## O que já existe (conferido no código, 2026-12-06)

### Modelo a copiar

`POST /api/lab/pacientes/[petId]/exames-manuais`, `web/src/app/api/lab/pacientes/[petId]/exames-manuais/route.ts:76-90` (pet) e `:92-107` (tutor):

- `if (petError) { console.error('[POST /api/lab/pacientes/:petId/exames-manuais] pet lookup failed', { code: petError.code }); return privateApiJson({ ok: false, error: 'Nao foi possivel verificar o paciente', code: 'LOOKUP_FAILED' }, { status: 503 }) }` e, separado, `if (!pet) … 404 PET_NOT_FOUND`.
- Log: um único `console.error` com o prefixo da rota e o objeto `{ code }`. Sem id, sem nome, sem `message`, `details` nem `hint`.
- Cabeçalhos: o corpo sai por `privateApiJson` (`web/src/lib/server-api-response.ts:14-21`), que fixa `Cache-Control: private, no-store, no-cache, max-age=0, must-revalidate`, `Expires: 0` e `Pragma: no-cache`. **Nenhum 503 de `LOOKUP_FAILED` do repositório manda `Retry-After`** (os `Retry-After` de `web/src/app/api/**` são todos de 429; `grep` de `Retry-After`). O modelo não usa; esta story também não.
- Mesmo padrão em `laudos/[id]/review/route.ts:83-86`, `review/reject/route.ts:65`, `status/route.ts:41` e `results-local/route.ts:82-85` (laudo): 503 `LOOKUP_FAILED`, mensagem sem acento ("Nao foi possivel verificar o laudo"). A mensagem do tutor (`results-local/route.ts:132-137`, `exames-manuais/route.ts:101-106`) tem acento porque o cliente a **mostra** (ver "Efeito no cliente").

### Leituras com o defeito (levantamento para o @po)

| # | Rota | Leitura | `arquivo:linha` | Resposta hoje | Resposta proposta | Proposta para a story |
|---|---|---|---|---|---|---|
| 1 | `GET /api/lab/export` | pet (`pets`, cliente da sessão, `.maybeSingle()`) | `route.ts:97-106` | Falha do banco: **404** `{ error: 'Pet não encontrado.' }`, sem log. Pet ausente ou escondido pela RLS: o mesmo 404 | Falha: **503** `LOOKUP_FAILED` + log do código. Pet ausente/RLS: 404 **inalterado** | **Entra** (ACHADO-1) |
| 2 | `POST /api/laudos/[id]/results-local` | pet (`pets`, cliente da sessão, `.maybeSingle()`) | `route.ts:113-121` | Falha do banco: **404** `PET_NOT_FOUND`, sem log. Pet ausente/RLS: o mesmo 404 | Falha: **503** `LOOKUP_FAILED` + log do código, antes do tutor, do cliente de serviço, do storage e da RPC. Pet ausente/RLS: 404 **inalterado** | **Entra** (ACHADO-3) |
| 3 | `GET /api/lab/export` | laudos (`laudos_pdf`) | `route.ts:110-122` | Falha: **500** `{ error: 'Erro ao buscar dados.' }`, com log `[Export] query_error { code }`. Não é 404, não esconde o incidente; só destoa do 503 | Mantém | **Fora** (D2): não é o defeito do achado; já tem log e teste (`api-handlers-lab.test.ts`, "falha do banco nos laudos → 500") |
| 4 | `POST /api/laudos/[id]/results-local` | objeto no storage (`service.storage…list`, cliente de serviço) | `route.ts:142-150` | `storageError` **ou** objeto ausente: **409** `PDF_NOT_FOUND` ("O PDF ainda nao foi confirmado"), sem log. Falha do storage vira "PDF não confirmado" | Mantém | **Fora** (D3): mesmo tipo de defeito (falha vira resposta enganosa), mas é o storage com service role, depois de autorizar, com outra semântica (409, o cliente pode reenviar o PDF); vira linha de backlog |
| 5 | `POST /api/laudos/[id]/results-local` | tutor (`tutores`) | `route.ts:123-138` | Falha: 503 `LOOKUP_FAILED` (já corrigido pela `LAB-FIX-003`) | Mantém | Nada a fazer (já feito) |
| 6 | `POST /api/laudos/[id]/results-local` | laudo (`laudos_pdf`) | `route.ts:76-88` | Falha: 503 `LOOKUP_FAILED` (certo); ausente/de outra clínica: 404 `NOT_FOUND` | Mantém | Nada a fazer |
| 7 | `POST /api/laudos/[id]/results-local` | tutor nulo **sem** erro | `route.ts:158` (`tutor?.nome ?? ''`) | Grava `tutor: ''` (drift de schema; resíduo declarado no gate `LAB-FIX-003`) | Mantém | **Fora**: não é falha de consulta; já registrado como resíduo |

Não existe leitura de **clínica** nestas duas rotas: a clínica vem de `authorizeClinicalRoute` (`export/route.ts:77`, `results-local/route.ts:53`), que já devolve 503 por `authorizationFailureJson` (`web/src/lib/server-api-response.ts:23-40`).

**Dimensionamento do mesmo padrão no restante de `web/src/app/api` (só lista, não é proposta):** há 14 chamadas `.from('…')` e 12 `.maybeSingle()` nas rotas; todas, **exceto a linha 1**, leem o `error`. Nenhuma outra transforma falha de banco em 404: `lab/active-clinic/route.ts:94-108` e `:122-` (503 `AUTHORIZATION_UNAVAILABLE`), `laudos/[id]/review`, `review/reject`, `status` (503 `LOOKUP_FAILED`), `lab/pacientes/[petId]/exames-manuais` (503), `pets/[id]/obito/route.ts:71-98` (500 `DATABASE` ou 403 `RLS_DENIED`, com log do código; é outro formato, não 404). Leituras de rotas que não usam `.maybeSingle()` (listas): **não conferidas**.

### Os testes `[ACHADO-1]` e `[ACHADO-3]` travam o comportamento atual

- `web/tests/unit/api-handlers-lab.test.ts:522-534`, `[ACHADO-1]`, título "falha do banco ao ler o pet vira 404 "Pet não encontrado" (esperado: 5xx)". Prepara `tableErrors: { pets: sentinelError() }` e afirma: status **404**; corpo `deepEqual { error: 'Pet não encontrado.' }`; `assertNoInternalDetail(text)`; **nenhuma** consulta a `laudos_pdf` (`fromCalls('laudos_pdf').length === 0`); `logs.length === 0` ("a falha nem é registrada em log"). O comentário `:523-525` diz "Comportamento atual fixado, NÃO o desejado".
- `web/tests/unit/api-handlers-laudos.test.ts:766-778`, `[ACHADO-3]`, título "falha do banco ao ler o pet vira 404 PET_NOT_FOUND (esperado: 503 sem detalhe)". Prepara `{ ...localInput(), tableErrors: { pets: sentinelError() } }` e afirma: status **404**; `code === 'PET_NOT_FOUND'`; `assertNoInternalDetail(text)`; `assertNothingWritten(ctx)`. Não afirma nada sobre log.
- O 404 de pet **inexistente** em `lab/export` já tem teste: `api-handlers-lab.test.ts:280-292` (membro de outra clínica; 404, corpo `{ error: 'Pet não encontrado.' }`, filtros `id` + `clinic_id` da clínica ativa, nenhuma consulta a `laudos_pdf`). Em `results-local` **não há** teste do 404 de pet ausente (o único `PET_NOT_FOUND` é o do `[ACHADO-3]`; `grep` em `web/tests`): a story cria um.
- Depois da correção os dois afirmam o 503 (ver AC4 e AC8); os títulos perdem "(esperado …)" e "Comportamento atual fixado, NÃO o desejado".
- Ferramentas de teste já existentes: `sentinelError` (`web/tests/unit/support/route-test-harness.ts:38`), `assertNoInternalDetail` (`:299`), `assertLogsClean` (`:306`), `assertNothingWritten` (`:257`), `logs` (`:132`). O padrão de "uma única linha de log, só com o código" está em `api-handlers-lab.test.ts:698-712` e `api-handlers-laudos.test.ts:748-762`.

### Efeito no cliente (o que a tela mostra hoje e depois)

- **Exportação.** Os botões "Baixar CSV" e "Baixar Excel" são **links `<a href>` simples** para `/api/lab/export?petId=…&format=csv|xlsx` (`web/src/app/lab/pacientes/[petId]/page.tsx:371-383`), sem `download`, sem `fetch`, sem `requestJsonMutation`. Quando a rota responde 404 ou 503 com JSON, o navegador **navega** para essa resposta e mostra o JSON cru (`{"error":"Pet não encontrado."}` hoje; o novo corpo do 503 depois), saindo da ficha do paciente. Não há formulário nem dado digitado na página que se perca; o "Voltar" do navegador retorna à ficha. A tela não trata o status. Esse tratamento ruim de qualquer erro de exportação é anterior e **não muda** aqui (ver D6). O único `fetch` de `lab/export` no repositório é o E2E `web/tests/e2e/local-extraction-auth.spec.ts:105-113`, que só afirma `ok` no caminho feliz (não afetado), e `api-security.spec.ts:39-41` (401 sem sessão).
- **`results-local`.** O único cliente é `web/src/components/lab/LocalExtractionReview.tsx:152-158`, com `fetch` direto (não `requestJsonMutation`) dentro de `createIdempotentSubmitter` (`:55`). Se `!response.ok || !body?.ok || !body.data`, lança `Error(body?.error ?? 'Não foi possível salvar os valores revisados.')` (`:160-162`); o `catch` faz `setPhase('review')` e `setError(mensagem)` (`:164-166`). Ou seja, **a tela mostra o texto `error` do servidor, para qualquer status**: hoje o 404 mostra "Paciente nao encontrado" (sem acento, enganoso); o 503 novo mostrará a mensagem nova. O formulário volta para a revisão com o rascunho (`draft`) e a seleção intactos (`:164-166` não zera nada) e o submissor mantém a chave de idempotência depois de falha (contrato de `lab-submission.ts:73-81`: "depois de falha a chave é mantida, e o reenvio reaproveita a mesma"). Logo o 503 **não perde dados digitados** e o reenvio é seguro. Como a rota falha antes do cliente de serviço, do storage e da RPC, nada foi gravado, e a mensagem deve dizer isso (como a do tutor, `:135`). Por isso a mensagem desta rota leva acento e o texto "Nada foi salvo".
- Provas de contrato do cliente já existentes: `web/tests/unit/frontend-safety.test.ts` e `web/tests/unit/guardrails/ui-e-textos.test.ts` (citadas no gate da `LAB-FIX-003`, `ITER-004-…yml:312-314`); **não reconferidas** nesta redação.

## Comportamento esperado

### Regra única

Só a **falha da consulta** (`error` não nulo do cliente Supabase) vira 503. Dado nulo **sem** erro continua 404. Com RLS, "pet não existe" e "pet de outra clínica / escondido pela RLS" continuam indistinguíveis (404, mesmo corpo, mesmo cabeçalho); o 503 não depende do valor pedido e não revela existência (o 503 sai só quando o banco falha, igual para qualquer id).

### `GET /api/lab/export` (pet, `route.ts:97-106`)

- `if (petError)`: `console.error('[Export] pet_lookup_failed', { code: petError.code ?? 'UNKNOWN' })` (mesmo prefixo e estilo de `[Export] query_error`, `:120`) e `privateApiJson({ ok: false, error: 'Não foi possível consultar o paciente. Tente novamente em instantes.', code: 'LOOKUP_FAILED' }, { status: 503 })`.
- `if (!pet)` separado depois, **idêntico** ao de hoje: 404, `{ error: 'Pet não encontrado.' }`.
- Ordem: o 503 sai antes da consulta a `laudos_pdf` e da montagem do arquivo. A autorização, o `sec-fetch-site`, a validação de parâmetros e o contador de cota (`:43-95`) não mudam.

### `POST /api/laudos/[id]/results-local` (pet, `route.ts:113-121`)

- Separar `petError` de `!pet`.
- `if (petError)`: `console.error('[POST /api/laudos/:id/results-local] pet lookup failed', { code: petError.code ?? 'UNKNOWN' })` e `privateApiJson({ ok: false, error: 'Não foi possível consultar o cadastro do paciente. Nada foi salvo: tente salvar de novo.', code: 'LOOKUP_FAILED' }, { status: 503 })`, **antes** da leitura do tutor, de `createServiceClient()` (`:140`), do storage (`:142`) e da RPC (`:161`).
- `if (!pet)`: 404 `PET_NOT_FOUND` com o **mesmo corpo de hoje** (`{ ok: false, error: 'Paciente nao encontrado', code: 'PET_NOT_FOUND' }`); a mensagem sem acento do 404 **não** é mexida aqui (D5).

### Cabeçalhos

Os dois 503 saem por `privateApiJson` (no-store, igual ao modelo). Sem `Retry-After` (o modelo não usa; D4).

### Log

Uma linha por falha, só o objeto `{ code }` com o `code` do erro do banco (`?? 'UNKNOWN'`, como `pets/[id]/obito/route.ts:90-92`). Nada de `petError` inteiro, `message`, `details`, `hint`, id do pet, id do tutor, id do laudo, nome do arquivo ou nome do pet.

## Critérios de Aceitação

1. **AC1 — exportação, falha da consulta.** Com `pets` falhando, `GET /api/lab/export` responde **503** com o corpo exato `{ ok: false, error: 'Não foi possível consultar o paciente. Tente novamente em instantes.', code: 'LOOKUP_FAILED' }`, sem consultar `laudos_pdf` e sem `Content-Disposition`.
2. **AC2 — `results-local`, falha da consulta.** Com `pets` falhando, `POST /api/laudos/[id]/results-local` responde **503** com o corpo exato `{ ok: false, error: 'Não foi possível consultar o cadastro do paciente. Nada foi salvo: tente salvar de novo.', code: 'LOOKUP_FAILED' }`, **sem** ler `tutores`, **sem** criar o cliente de serviço, **sem** tocar no storage e **sem** chamar RPC (`assertNothingWritten`).
3. **AC3 — 404 de pet inexistente inalterado.** Pet ausente (sem `error`) devolve 404 com o corpo de hoje em ambas as rotas: export `{ error: 'Pet não encontrado.' }`; `results-local` `{ ok: false, error: 'Paciente nao encontrado', code: 'PET_NOT_FOUND' }`. Pet de outra clínica / escondido pela RLS devolve o **mesmo** 404, byte a byte, que o pet inexistente (sem oráculo de existência). O teste de `lab/export` de outra clínica (`api-handlers-lab.test.ts:280-292`) continua verde sem edição; o de `results-local` é novo (AC8).
4. **AC4 — testes `[ACHADO-1]` e `[ACHADO-3]` reescritos.** Os dois passam a afirmar o contrato novo (AC1 e AC2, mais AC5), com título sem "(esperado …)" e sem o comentário "Comportamento atual fixado, NÃO o desejado". Os rótulos `[ACHADO-1]` e `[ACHADO-3]` ficam no título (rastreio).
5. **AC5 — log só do código.** Em cada rota, depois da falha, `logs` tem **exatamente uma** linha: `error ["[Export] pet_lookup_failed",{"code":"XX000"}]` e `error ["[POST /api/laudos/:id/results-local] pet lookup failed",{"code":"XX000"}]`; `assertLogsClean` com a PII sintética (`Pet Sintetico`, `Tutor Sintetico`, `IDS.petA`, `IDS.tutorA`, `IDS.laudoA`) e `assertNoInternalDetail` no corpo (sem a sentinela, sem `relation`/`violates`).
6. **AC6 — sucesso inalterado.** Os testes de sucesso existentes de `lab/export` (CSV, XLSX, truncamento, período, laudos ilegíveis) e de `results-local` (gravação, reenvio idempotente, tutor 503 da `LAB-FIX-003`) continuam verdes **sem edição**. O 500 de `laudos_pdf` da exportação (`{ error: 'Erro ao buscar dados.' }`) não muda.
7. **AC7 — falha antes, passa depois.** O @dev registra a execução dos dois testes reescritos (e do novo 404 de `results-local`) contra a árvore **sem** a mudança (AC1, AC2, AC5 reprovam: recebem 404 sem log; o 404 novo passa) e depois com ela (todos verdes), com o comando e a saída resumida no Dev Agent Record.
8. **AC8 — 404 de `results-local` com teste próprio.** Novo teste: pet ausente sem erro (`tables` sem o pet) → 404 `PET_NOT_FOUND`, corpo literal, `logs.length === 0`, `assertNothingWritten`. Sem ele a mutação M3 não é morta (ver abaixo).
9. **AC9 — invariantes.** Tenancy por `clinic_id` + membership intocada: os filtros `eq('clinic_id', authorization.clinicId)` das duas consultas (`export/route.ts:101`, `results-local/route.ts:117`) e a autorização (`authorizeClinicalRoute`) não mudam; o diff não toca `clinic_id`, `profiles.role`, nem a ordem autorizar → (cota) → ler. Service role só depois de autorizar e depois do 503 do pet (`results-local`), nunca antes. Sem migration, sem `supabase/`. Nenhum `skip`, `timeout` ou `retries` alterado em testes ou configuração.
10. **AC10 — gate de saída.** Da raiz: `npm run lint`, `npm run typecheck` e `npm test` verdes. `npm run check:predeploy` não é exigido (a story não mexe em migration, edge nem build); se o @dev o rodar, registrar.
11. **AC11 — mutações do @qa** (cada uma aplicada, teste rodado, desfeita; pelo menos as M1 a M8 mortas pela suíte):

    | Mut. | Mutação | Teste que deve matar |
    |---|---|---|
    | M1 | Trocar 503 por 404 em `export/route.ts` (falha do pet) | `[ACHADO-1]` (status e corpo) |
    | M2 | Trocar 503 por 404 em `results-local/route.ts` (falha do pet) | `[ACHADO-3]` |
    | M3 | Tratar `data` nulo (sem erro) como 503 (`if (petError \|\| !pet)` → 503) em `results-local` | teste novo do 404 (AC8) |
    | M4 | O mesmo em `export` (`if (!pet)` → 503) | `api-handlers-lab.test.ts:280-292` (outra clínica) |
    | M5 | Logar o objeto de erro inteiro (`console.error(…, petError)`) em cada rota | `assertLogsClean` e `assertNoInternalDetail` do `[ACHADO-1]`/`[ACHADO-3]`, e `deepEqual` da linha de log |
    | M6 | Logar com `message` junto do `code`, ou com `petId`/`laudo.pet_id` | `deepEqual` da linha de log e `assertLogsClean(IDS.petA, …)` |
    | M7 | 503 só depois de ler o tutor, ou depois de `createServiceClient()`/storage (`results-local`) | `assertNothingWritten` do `[ACHADO-3]` |
    | M8 | 503 só depois de consultar `laudos_pdf` (`export`) | `fromCalls('laudos_pdf').length === 0` do `[ACHADO-1]` |
    | M9 | Mudar `code` para `PET_NOT_FOUND` ou omitir `code`/`ok` no 503 | `deepEqual` do corpo (AC1, AC2) |
    | M10 | Remover o acento da mensagem de `results-local` ou o "Nada foi salvo" | `deepEqual` do corpo (AC2) |
    | M11 | Responder o 404 de pet ausente com `error` no corpo ou outra mensagem | AC3 (deepEqual dos dois 404) |
    | M12 | Descartar de novo o `error` em `export/route.ts:97` (voltar a `{ data: pet }`) | `[ACHADO-1]` |

    Mutantes equivalentes, se houver, são declarados com o motivo.

## Tarefas

- [ ] 1. Reescrever `[ACHADO-1]` em `web/tests/unit/api-handlers-lab.test.ts:522-534` e `[ACHADO-3]` em `web/tests/unit/api-handlers-laudos.test.ts:766-778` para o contrato novo, e acrescentar o teste do 404 de `results-local` (AC8). Rodar contra a árvore atual e registrar a falha (AC4, AC5, AC7, AC8).
- [ ] 2. `web/src/app/api/lab/export/route.ts`: ler `error` da consulta do pet, 503 `LOOKUP_FAILED` com log do código, `!pet` separado e inalterado (AC1, AC3, AC5).
- [ ] 3. `web/src/app/api/laudos/[id]/results-local/route.ts`: separar `petError` de `!pet`, 503 antes do tutor/serviço/storage/RPC (AC2, AC3, AC5).
- [ ] 4. Rodar os dois arquivos de teste, depois `npm run lint`, `npm run typecheck`, `npm test` na raiz (AC6, AC10).
- [ ] 5. Preparar para o @qa as mutações da AC11 (comando e diff de cada uma), registrar o resultado (AC11).
- [ ] 6. `git diff --name-only`, File List, Dev Agent Record, Change Log (AC9).

## Riscos

- **Exportação mostra JSON cru no 503.** O botão é um link; o 503 leva o usuário para uma página de JSON (como já ocorre com 404 e 500). Não perde dado, mas é feio. Não resolvido aqui (D6).
- **Mensagem do 503 vira texto de tela só em `results-local`.** Por isso leva acento e "Nada foi salvo" (que é verdade: a rota falha antes de qualquer escrita, AC2). Se alguém reordenar a rota e o 503 passar a sair depois de uma escrita, a mensagem fica falsa; `assertNothingWritten` (M7) guarda isso.
- **Oráculo de existência.** Mitigado pela regra única: só `error` vira 503, e o 503 não depende do id pedido. A AC3 prende que "outra clínica" e "inexistente" dão a mesma resposta.
- **Arquivos de outros itens.** Esta story não toca nenhum dos arquivos em andamento de B-15 (`pacientes/[petId]/page.tsx`, `transform-laudo-data.ts`, `export-selection.ts`) nem de B-16 (`manual-entry-input.ts`, `ManualExamForm.tsx`). `export/route.ts` **importa** `transform-laudo-data` e `export-selection` (`:7-21`), mas só os consome; sem conflito textual. Se a B-15 mudar a assinatura de algum import usado por `export/route.ts`, o conflito seria no import, não nas linhas desta story.
- **Falta de prova com banco real.** Sem Docker/Supabase aqui, a falha do banco é simulada pelo harness (`tableErrors`). Não conferido: o `error.code` real que o PostgREST devolve em cada falha (queda de conexão pode vir sem `code`; por isso `?? 'UNKNOWN'`).

## Fora de escopo

- Linhas 3, 4 e 7 da tabela de leituras (D2, D3), a mensagem sem acento dos 404 e dos 503 sem acento de outras rotas (D5), e o tratamento de erro dos links de exportação na tela (D6).
- Autorização, tenancy, RLS, migrations, cron, CI, E2E.
- Qualquer mudança de tela, de `LocalExtractionReview.tsx` ou de `page.tsx` do paciente.

## Limites de verificação (declarados)

- Prova só por teste de unidade com banco simulado; **sem** sessão real nem banco (A-09, dono, cobre o E2E autenticado).
- O efeito no cliente é por leitura do código (`arquivo:linha` acima); **nenhum teste de navegador** foi escrito ou executado para o 503.
- Não conferido: teste de `frontend-safety.test.ts`/`ui-e-textos.test.ts` para o 503 de `results-local` (citado no gate da `LAB-FIX-003`, não reaberto aqui); leituras de listas em rotas sem `.maybeSingle()`; execução de qualquer teste (story em rascunho).
- CodeRabbit só no WSL do dono: não executado.

## Decisões abertas para o @po

- **D1 — Corpo do 503 da exportação.** Hoje as respostas dessa rota têm `{ error }` sem `ok` nem `code` (`export/route.ts:62`, `:105`, `:121`), exceto o 429 (`{ error, code }`, `:82`). **Recomendação:** `{ ok: false, error, code: 'LOOKUP_FAILED' }` (igual ao modelo e ao pedido do plano, que exige o código), sem mexer nos demais corpos da rota.
- **D2 — Leitura de `laudos_pdf` da exportação (500, linha 3).** **Recomendação:** fora; não é 404, já tem log e teste; trocar 500 por 503 muda um teste que não é do achado. Se o @po preferir uniformizar, é 1 linha e 1 `assert`, +0,1 d.
- **D3 — Falha do storage em `results-local` vira 409 `PDF_NOT_FOUND` (linha 4).** **Recomendação:** fora; abrir linha de backlog (`@dev`/`@qa`, 0,25 d, "Falha do storage ou objeto ausente: separar 503 de 409; log do código"). Tem semântica própria (o usuário reenvia o PDF) e o cliente de serviço já foi criado.
- **D4 — `Retry-After` no 503.** Nenhum 503 `LOOKUP_FAILED` do repositório o envia. **Recomendação:** não enviar (consistência com o modelo; o valor seria inventado).
- **D5 — Acento e grafia.** O plano pede "mensagem em português correto". As mensagens novas levam acento (o 503 de `results-local` é exibido na tela). O 404 de `results-local` ("Paciente nao encontrado") e o 503 de `exames-manuais` ("Nao foi possivel verificar o paciente") ficam sem acento, como estão. **Recomendação:** não mexer nas existentes (muda corpo de 404 testado e fora do achado); abrir linha de backlog única para acentuar as mensagens sem acento que a tela mostra.
- **D6 — Tela da exportação.** O link leva a uma página de JSON em qualquer erro. **Recomendação:** fora; backlog `@ux-design-expert`/`@dev` (trocar o link por `fetch` com aviso na ficha), com prova em navegador. Não é parte do REL-002.
- **D7 — Lote.** O plano permite "entrar no lote da B-10"; a B-10 (`LAB-FIX-003`) já está feita e fechada. **Recomendação:** story própria, como escrita.

## Fatos do código que divergem do plano ou do achado

- O plano e a `LAB-FIX-003` (`:118`) dizem "lab/export (route.ts:95-104)" e "`route.ts:102-104`, a consulta nem lê o `error`"; hoje a consulta está em `:97-102` e o 404 em `:104-106` (linhas deslocadas por mudanças posteriores). O defeito é o mesmo.
- O achado e o título do `[ACHADO-3]` dizem "sem log"; correto, mas o teste `[ACHADO-3]` **não afirma** a ausência de log (só `[ACHADO-1]` afirma, `:533`).
- O plano diz que o 404 de `results-local` é `PET_NOT_FOUND` "em `results-local`"; é a combinação `petError || !pet` (`:119`), isto é, o `error` **é lido**, só que fundido. Em `lab/export` o `error` nem é lido.
- Não existe teste do 404 de pet ausente em `results-local`; o plano pede só atualizar `[ACHADO-1]`/`[ACHADO-3]`, mas sem o teste novo (AC8) a mutação M3 sobrevive.

## Dev Notes (conferido no código, 2026-12-06)

- Ordem atual de `results-local`: autoriza (`:53`), CSRF (`:56`), cota (`:58-70`), corpo (`:72-74`), laudo (`:76-88`), vínculo vet/admin (`:89-91`), estado (`:94-99`), path (`:101-111`), **pet (`:113-121)**, tutor (`:123-138`), cliente de serviço (`:140`), storage (`:142-150`), resultado (`:152-159`), RPC (`:161-174`). O 503 do pet entra no ponto de `:119`.
- Ordem atual de `export`: CSRF (`:43-53`), parâmetros (`:55-73`), autoriza (`:77`), cota (`:79-95`), **pet (`:97-106)**, laudos (`:110-122`).
- Fixtures: `exportTables()` e `doExport()` em `api-handlers-lab.test.ts`; `localInput()` e `saveLocal()` em `api-handlers-laudos.test.ts`. Dados sintéticos (`Pet Sintetico`, `Tutor Sintetico`).
- Invariantes tocadas: 2 (tenancy inalterada), 3 (service role depois de autorizar) e 7 (sem PII em logs). Nenhuma outra.
- Execução dos gates: da raiz, `npm run lint`, `npm run typecheck`, `npm test`.

## File List

| Arquivo | Mudança |
|---|---|
| `web/src/app/api/lab/export/route.ts` | Ler `error` do pet; 503 `LOOKUP_FAILED` + log do código; `!pet` separado (404 inalterado) |
| `web/src/app/api/laudos/[id]/results-local/route.ts` | Separar `petError` de `!pet`; 503 `LOOKUP_FAILED` + log do código antes do tutor |
| `web/tests/unit/api-handlers-lab.test.ts` | `[ACHADO-1]` reescrito para 503 |
| `web/tests/unit/api-handlers-laudos.test.ts` | `[ACHADO-3]` reescrito para 503; teste novo do 404 de pet ausente |
| `docs/qa/gates/ITER-004-testes-e-ci-de-verdade.yml` | (QA) `closed_…` do REL-002 depois do gate, no formato do REQ-002 |
| `docs/stories/REL-FIX-011.falha-do-banco-ao-ler-o-pet-vira-503-na-exportacao-e-no-results-local.md` | status, checkboxes, File List, Dev Agent Record, Change Log |

## Registro do @sm

- Rascunho redigido pelo @sm (River) em 2026-12-06 a partir de `docs/plano-conclusao-2026-12.md:77`, do gate `ITER-004` (REL-002) e do código citado. Modelos de formato: `LAB-FIX-004` e `LAB-FIX-003`.
- `[AUTO-DECISION]` 503 sem `Retry-After` → nenhum `LOOKUP_FAILED` do repositório o usa (reason: consistência com o modelo; não inventar valor).
- `[AUTO-DECISION]` Mensagem com acento e "Nada foi salvo" só em `results-local`; mensagem curta de nova tentativa na exportação → o cliente de `results-local` exibe o `error` do servidor, o da exportação é uma navegação (reason: `LocalExtractionReview.tsx:160-166`; `page.tsx:371-383`).
- `[AUTO-DECISION]` Teste novo do 404 de `results-local` entra na story → sem ele a mutação "dado nulo vira 503" sobrevive (reason: AC11/M3).
- `[AUTO-DECISION]` Linhas 3, 4 e 7 da tabela ficam fora → não são falha de consulta virando 404 (reason: o achado é só o pet; decisão final é do @po, D2/D3).
- Não conferido: execução de qualquer teste, build ou E2E (story em rascunho); testes de cliente do 503; leituras de lista nas demais rotas; `error.code` real do PostgREST.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-06 | 0.1 | Rascunho a partir do item B-17 do plano (REL-002) | River (@sm) |
