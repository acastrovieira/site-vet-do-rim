# REL-FIX-011 — Falha do banco ao ler o pet vira 503 `LOOKUP_FAILED` (e não 404) na exportação e no `results-local`

**Status:** Done (2026-12-06; mesclada pelo PR #65, merge `42b202a`; gate do `@qa` CONCERNS sem bloqueio, com `TEST-RF11-01` e `DOC-RF11-02` fechados antes do PR; CI do PR, run `47680172050` (`pull_request`, cabeça `fba503a`, tentativa 1): 12 jobs success e 1 skipped; "E2E Public" 174 passed e 4 skipped, os três "E2E Smoke" 3 passed cada, sem teste instável nem repetido; nenhum artefato `playwright-*`. **Sem prova contra banco real: a conferência em produção fica com o dono, A-09.**)
**Tipo:** correção de confiabilidade (SDC) · **Data:** 2026-12-06 · **Validação:** GO 9/10 (@po, 2026-12-06; ver "Validação do @po")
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

- `if (petError)`: `console.error('[Export] pet_lookup_failed', { code: petError.code || 'UNKNOWN' })` (mesmo prefixo e estilo de `[Export] query_error`, `:120`) e `privateApiJson({ ok: false, error: 'Não foi possível consultar o paciente. Tente novamente em instantes.', code: 'LOOKUP_FAILED' }, { status: 503 })`.
- `if (!pet)` separado depois, **idêntico** ao de hoje: 404, `{ error: 'Pet não encontrado.' }`.
- Ordem: o 503 sai antes da consulta a `laudos_pdf` e da montagem do arquivo. A autorização, o `sec-fetch-site`, a validação de parâmetros e o contador de cota (`:43-95`) não mudam.

### `POST /api/laudos/[id]/results-local` (pet, `route.ts:113-121`)

- Separar `petError` de `!pet`.
- `if (petError)`: `console.error('[POST /api/laudos/:id/results-local] pet lookup failed', { code: petError.code || 'UNKNOWN' })` e `privateApiJson({ ok: false, error: 'Não foi possível consultar o cadastro do paciente. Nada foi salvo nesta tentativa: tente salvar de novo.', code: 'LOOKUP_FAILED' }, { status: 503 })`, **antes** da leitura do tutor, de `createServiceClient()` (`:140`), do storage (`:142`) e da RPC (`:161`).
- `if (!pet)`: 404 `PET_NOT_FOUND` com o **mesmo corpo de hoje** (`{ ok: false, error: 'Paciente nao encontrado', code: 'PET_NOT_FOUND' }`); a mensagem sem acento do 404 **não** é mexida aqui (D5).

### Cabeçalhos

Os dois 503 saem por `privateApiJson` (no-store, igual ao modelo). Sem `Retry-After` (o modelo não usa; D4).

### Log

Uma linha por falha, só o objeto `{ code }` com o `code` do erro do banco, com `|| 'UNKNOWN'` (e não `??`): o `postgrest-js` instalado (2.105.4) devolve `code: ""` (texto vazio) quando o `fetch` falha (queda de rede, tempo esgotado), e `??` deixaria passar o vazio (decisão do @po na validação). Nada de `petError` inteiro, `message`, `details`, `hint`, id do pet, id do tutor, id do laudo, nome do arquivo ou nome do pet.

## Critérios de Aceitação

1. **AC1 — exportação, falha da consulta.** Com `pets` falhando, `GET /api/lab/export` responde **503** com o corpo exato `{ ok: false, error: 'Não foi possível consultar o paciente. Tente novamente em instantes.', code: 'LOOKUP_FAILED' }`, sem consultar `laudos_pdf` e sem `Content-Disposition`.
2. **AC2 — `results-local`, falha da consulta.** Com `pets` falhando, `POST /api/laudos/[id]/results-local` responde **503** com o corpo exato `{ ok: false, error: 'Não foi possível consultar o cadastro do paciente. Nada foi salvo nesta tentativa: tente salvar de novo.', code: 'LOOKUP_FAILED' }`, **sem** ler `tutores`, **sem** criar o cliente de serviço, **sem** tocar no storage e **sem** chamar RPC (`assertNothingWritten`).
3. **AC3 — 404 de pet inexistente inalterado.** Pet ausente (sem `error`) devolve 404 com o corpo de hoje em ambas as rotas: export `{ error: 'Pet não encontrado.' }`; `results-local` `{ ok: false, error: 'Paciente nao encontrado', code: 'PET_NOT_FOUND' }`. Pet de outra clínica / escondido pela RLS devolve o **mesmo** 404, byte a byte, que o pet inexistente (sem oráculo de existência). O teste de `lab/export` de outra clínica (`api-handlers-lab.test.ts:280-292`) continua verde sem edição; o de `results-local` é novo (AC8).
4. **AC4 — testes `[ACHADO-1]` e `[ACHADO-3]` reescritos.** Os dois passam a afirmar o contrato novo (AC1 e AC2, mais AC5), com título sem "(esperado …)" e sem o comentário "Comportamento atual fixado, NÃO o desejado". Os rótulos `[ACHADO-1]` e `[ACHADO-3]` ficam no título (rastreio).
5. **AC5 — log só do código.** Em cada rota, depois da falha, `logs` tem **exatamente uma** linha: `error ["[Export] pet_lookup_failed",{"code":"XX000"}]` e `error ["[POST /api/laudos/:id/results-local] pet lookup failed",{"code":"XX000"}]`; `assertLogsClean` com a PII sintética (`Pet Sintetico`, `Tutor Sintetico`, `IDS.petA`, `IDS.tutorA`, `IDS.laudoA`) e `assertNoInternalDetail` no corpo (sem a sentinela, sem `relation`/`violates`). **AC5b (acrescentado pelo @po):** em cada rota, um teste com `tableErrors: { pets: sentinelError('') }` (falha sem código, como a de rede) afirma o mesmo 503 e a linha de log com `{"code":"UNKNOWN"}`.
6. **AC6 — sucesso inalterado.** Os testes de sucesso existentes de `lab/export` (CSV, XLSX, truncamento, período, laudos ilegíveis) e de `results-local` (gravação, reenvio idempotente, tutor 503 da `LAB-FIX-003`) continuam verdes **sem edição**. O 500 de `laudos_pdf` da exportação (`{ error: 'Erro ao buscar dados.' }`) não muda.
7. **AC7 — falha antes, passa depois.** O @dev registra a execução dos dois testes reescritos (e do novo 404 de `results-local`) contra a árvore **sem** a mudança (AC1, AC2, AC5, AC5b reprovam: recebem 404 sem log; o 404 novo passa) e depois com ela (todos verdes), com o comando e a saída resumida no Dev Agent Record.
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
    | M10 | Remover o acento da mensagem de `results-local`, o "Nada foi salvo" ou o "nesta tentativa" | `deepEqual` do corpo (AC2) |
    | M11 | Responder o 404 de pet ausente com `error` no corpo ou outra mensagem | AC3 (deepEqual dos dois 404) |
    | M12 | Descartar de novo o `error` em `export/route.ts:97` (voltar a `{ data: pet }`) | `[ACHADO-1]` |
    | M13 | Trocar `petError.code \|\| 'UNKNOWN'` por `petError.code ?? 'UNKNOWN'` (ou por `petError.code`) em cada rota | teste do código vazio (AC5b) |

    Mutantes equivalentes, se houver, são declarados com o motivo.

## Tarefas

- [x] 1. Reescrever `[ACHADO-1]` em `web/tests/unit/api-handlers-lab.test.ts:522-534` e `[ACHADO-3]` em `web/tests/unit/api-handlers-laudos.test.ts:766-778` para o contrato novo, e acrescentar o teste do 404 de `results-local` (AC8). Acrescentar o teste do código vazio em cada rota (AC5b). Rodar contra a árvore atual e registrar a falha (AC4, AC5, AC5b, AC7, AC8).
- [x] 2. `web/src/app/api/lab/export/route.ts`: ler `error` da consulta do pet, 503 `LOOKUP_FAILED` com log do código, `!pet` separado e inalterado (AC1, AC3, AC5).
- [x] 3. `web/src/app/api/laudos/[id]/results-local/route.ts`: separar `petError` de `!pet`, 503 antes do tutor/serviço/storage/RPC (AC2, AC3, AC5).
- [x] 4. Rodar os dois arquivos de teste, depois `npm run lint`, `npm run typecheck`, `npm test` na raiz (AC6, AC10).
- [x] 5. Preparar para o @qa as mutações da AC11 (comando e diff de cada uma), registrar o resultado (AC11).
- [x] 6. `git diff --name-only`, File List, Dev Agent Record, Change Log (AC9).

## Riscos

- **Exportação mostra JSON cru no 503.** O botão é um link; o 503 leva o usuário para uma página de JSON (como já ocorre com 404 e 500). Não perde dado, mas é feio. Não resolvido aqui (D6).
- **Mensagem do 503 vira texto de tela só em `results-local`.** Por isso leva acento e "Nada foi salvo" (que é verdade: a rota falha antes de qualquer escrita, AC2). Se alguém reordenar a rota e o 503 passar a sair depois de uma escrita, a mensagem fica falsa; `assertNothingWritten` (M7) guarda isso.
- **Oráculo de existência.** Mitigado pela regra única: só `error` vira 503, e o 503 não depende do id pedido. A AC3 prende que "outra clínica" e "inexistente" dão a mesma resposta.
- **Arquivos de outros itens.** Esta story não toca nenhum dos arquivos em andamento de B-15 (`pacientes/[petId]/page.tsx`, `transform-laudo-data.ts`, `export-selection.ts`) nem de B-16 (`manual-entry-input.ts`, `ManualExamForm.tsx`). `export/route.ts` **importa** `transform-laudo-data` e `export-selection` (`:7-21`), mas só os consome; sem conflito textual. Se a B-15 mudar a assinatura de algum import usado por `export/route.ts`, o conflito seria no import, não nas linhas desta story.
- **Falta de prova com banco real.** Sem Docker/Supabase aqui, a falha do banco é simulada pelo harness (`tableErrors`). Não conferido: o `error.code` real que o PostgREST devolve em cada falha (queda de conexão pode vir sem `code` ou com `code` vazio; por isso `|| 'UNKNOWN'`, decisão D8 do @po).

## Fora de escopo

- Linhas 3, 4 e 7 da tabela de leituras (D2, D3), a mensagem sem acento dos 404 e dos 503 sem acento de outras rotas (D5), e o tratamento de erro dos links de exportação na tela (D6).
- Autorização, tenancy, RLS, migrations, cron, CI, E2E.
- Qualquer mudança de tela, de `LocalExtractionReview.tsx` ou de `page.tsx` do paciente.

## Limites de verificação (declarados)

- Prova só por teste de unidade com banco simulado; **sem** sessão real nem banco (A-09, dono, cobre o E2E autenticado).
- O efeito no cliente é por leitura do código (`arquivo:linha` acima); **nenhum teste de navegador** foi escrito ou executado para o 503.
- Não conferido: teste de `frontend-safety.test.ts`/`ui-e-textos.test.ts` para o 503 de `results-local` (citado no gate da `LAB-FIX-003`, não reaberto aqui); leituras de listas em rotas sem `.maybeSingle()`. (A execução dos testes de unidade foi feita depois, pelo @dev e pelo @qa: ver Dev Agent Record e QA Results.)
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
| `web/tests/unit/api-handlers-lab.test.ts` | `[ACHADO-1]` reescrito para 503; teste novo do código vazio (AC5b) |
| `web/tests/unit/api-handlers-laudos.test.ts` | `[ACHADO-3]` reescrito para 503; testes novos do 404 de pet ausente (AC8) e do código vazio (AC5b) |
| `docs/qa/gates/ITER-004-testes-e-ci-de-verdade.yml` | (QA) `closed_…` do REL-002 depois do gate, no formato do REQ-002 — **não tocado pelo @dev** |
| `docs/stories/REL-FIX-011.falha-do-banco-ao-ler-o-pet-vira-503-na-exportacao-e-no-results-local.md` | status, checkboxes, File List, Dev Agent Record, Change Log |

Arquivos efetivamente alterados pelo @dev (`git diff --numstat 9e3d72b`): `web/src/app/api/lab/export/route.ts` (+10/-1), `web/src/app/api/laudos/[id]/results-local/route.ts` (+10/-1), `web/tests/unit/api-handlers-lab.test.ts` (+30/-7; `[ACHADO-1]` reescrito e teste AC5b novo), `web/tests/unit/api-handlers-laudos.test.ts` (+40/-6; `[ACHADO-3]` reescrito, testes AC5b e AC8 novos) e esta story.

## Registro do @sm

- Rascunho redigido pelo @sm (River) em 2026-12-06 a partir de `docs/plano-conclusao-2026-12.md:77`, do gate `ITER-004` (REL-002) e do código citado. Modelos de formato: `LAB-FIX-004` e `LAB-FIX-003`.
- `[AUTO-DECISION]` 503 sem `Retry-After` → nenhum `LOOKUP_FAILED` do repositório o usa (reason: consistência com o modelo; não inventar valor).
- `[AUTO-DECISION]` Mensagem com acento e "Nada foi salvo" só em `results-local`; mensagem curta de nova tentativa na exportação → o cliente de `results-local` exibe o `error` do servidor, o da exportação é uma navegação (reason: `LocalExtractionReview.tsx:160-166`; `page.tsx:371-383`).
- `[AUTO-DECISION]` Teste novo do 404 de `results-local` entra na story → sem ele a mutação "dado nulo vira 503" sobrevive (reason: AC11/M3).
- `[AUTO-DECISION]` Linhas 3, 4 e 7 da tabela ficam fora → não são falha de consulta virando 404 (reason: o achado é só o pet; decisão final é do @po, D2/D3).
- Não conferido: execução de qualquer teste, build ou E2E (story em rascunho); testes de cliente do 503; leituras de lista nas demais rotas; `error.code` real do PostgREST.

## Validação do @po (Pax, 2026-12-06)

**Veredito: GO, 9/10.** Status Draft → Ready.

### Checklist de 10 pontos (`validate-next-story`)

| # | Ponto | Nota | Observação |
|---|---|---|---|
| 1 | Título e objetivo claros | 1 | Um defeito, duas leituras, um código de erro |
| 2 | Descrição completa (problema, estado atual) | 1 | Linhas conferidas no código (abaixo); tabela de leituras fecha o que entra e o que fica fora |
| 3 | Critérios de aceite testáveis | 1 | Corpos literais, linha de log literal, prova por mutação (M1 a M13) |
| 4 | Escopo dentro e fora definido | 1 | "Fora de escopo" e File List fechados; D2, D3, D5 e D6 viram decisão ou linha de backlog |
| 5 | Dependências mapeadas | 1 | Nenhuma; sem arquivo em comum com `local/b15` e `local/b16` (`git diff --stat 6612683...local/b15` e `...local/b16` nos 2 arquivos de rota, nos 2 de teste e em `LocalExtractionReview.tsx`: vazio) |
| 6 | Estimativa compatível | 1 | P, 0,5 d, igual ao plano; o AC5b soma 2 testes curtos |
| 7 | Valor claro | 1 | Incidente do banco deixa de parecer "paciente não existe" e passa a ser registrado |
| 8 | Riscos documentados | 1 | Oráculo de existência, ordem de escrita, JSON cru na exportação |
| 9 | Critério de pronto | 1 | AC7 (falha antes, passa depois), AC10 (gate), AC11 (mutações) |
| 10 | Alinhamento com plano, achado e fatos do código | 0,5 | Dois ajustes: o texto "Nada foi salvo" sem "nesta tentativa" podia ser falso depois de uma tentativa anterior incerta (coerência com a `LAB-FIX-006`); e `?? 'UNKNOWN'` não cobre o código vazio que o `postgrest-js` devolve na falha de rede. Corrigidos nos ACs |

Total 9,5, arredondado para 9.

### Fatos conferidos no código (worktree em `6612683`)

- **As duas leituras.** `web/src/app/api/lab/export/route.ts:97-106`: desestrutura só `{ data: pet }` (o `error` é descartado) e `if (!pet)` responde 404 `{ error: 'Pet não encontrado.' }` sem log. `web/src/app/api/laudos/[id]/results-local/route.ts:113-121`: lê `petError`, mas `if (petError || !pet)` responde o mesmo 404 `PET_NOT_FOUND` sem log. Modelo: `web/src/app/api/lab/pacientes/[petId]/exames-manuais/route.ts:83-89` (503 com `console.error(..., { code: petError.code })`, depois `if (!pet)` 404). Confirmado.
- **Sem oráculo de existência.** No `postgrest-js` instalado (`web/node_modules/@supabase/postgrest-js`, 2.105.4, `dist/index.cjs:359-371`), `.maybeSingle()` com 0 linhas devolve `data: null, error: null`; o único erro gerado pelo próprio cliente é `PGRST116` quando vêm **mais de uma** linha. As duas consultas filtram por `id`, que é `PRIMARY KEY` de `public.pets` (`supabase/migrations/20260531000000_full_schema_setup.sql:88`), mais `clinic_id`: no máximo 1 linha, então o `PGRST116` não acontece. Linha escondida pela RLS (`pets_select_active_member`, `20260823234842_sprint0_security_forward_hardening.sql:164-173`, `USING private.has_clinic_role(clinic_id, …)`) simplesmente não volta: 0 linhas, sem erro, 404. Id malformado não chega ao banco: a exportação valida `isUuid(petId)` antes (`export/route.ts:61-63`) e em `results-local` o id vem do próprio laudo (`laudo.pet_id`, `:116`). Logo o 503 só sai quando o banco ou a rede falham, e não depende do id pedido. Não conferido: se `private.has_clinic_role` pode lançar erro para alguma linha específica (o argumento é o `clinic_id` da linha, e o filtro já restringe à clínica autorizada).
- **"Nada foi salvo" é verdade nesta requisição.** Em `results-local` o ponto do 503 (`:119`) vem antes do tutor (`:123`), de `createServiceClient()` (`:140`), do storage (`:142-144`) e da RPC `save_local_laudo_result` (`:161`); antes dele só há leituras com o cliente da sessão e o contador de cota (`:58`). `assertNothingWritten` (`web/tests/unit/support/route-test-harness.ts:257-262`) prova: nenhum cliente de serviço, nenhuma RPC, nenhum storage.
- **Cliente.** `web/src/components/lab/LocalExtractionReview.tsx:160-167`: qualquer resposta não ok lança `Error(body?.error …)`; o `catch` faz `setPhase('review')` e `setError(...)`, sem tocar em `draft` nem na seleção; o alerta (`:231-236`) aparece em qualquer fase. A chave de idempotência é criada uma vez (`:55`), nunca é zerada (`submitter.reset()` não é chamado no componente; `grep`) e só muda depois de sucesso (`web/src/lib/lab/lab-submission.ts:100-116`). Reenvio seguro: com a mesma chave a RPC devolve o mesmo resultado (`results-local/route.ts:92-93`, laudo `concluido` segue até a RPC, que responde `already_applied`).
- **Por que "nesta tentativa".** O `fetch` de `LocalExtractionReview.tsx:152-157` não tem tempo limite; se a conexão cair depois que a RPC confirmou, o cliente mostra erro e mantém a chave. A tentativa seguinte pode voltar o 503 do pet, e o servidor só garante que **esta** requisição não gravou. É o mesmo raciocínio aprovado na `LAB-FIX-006` (commit `6f8a1dc`, D1). Daí o texto final abaixo.
- **Log sem dado pessoal.** O `code` vem do JSON de erro do PostgREST (SQLSTATE de 5 caracteres ou `PGRST…`) ou é vazio/ausente: na falha de `fetch` o cliente monta `code: ""` (`dist/index.cjs:297` e `:312-327`); em resposta não-JSON, `{ message: body }` sem `code` (`:386`). Nenhum desses traz nome, id ou conteúdo. A `message`, os `details` e o `hint` (onde o banco põe texto livre e, na falha de rede, a pilha) **não** são logados (AC5, M5, M6). O vazio motivou o `|| 'UNKNOWN'` (AC5b, M13).
- **Testes de hoje.** `web/tests/unit/api-handlers-lab.test.ts:522-534` (`[ACHADO-1]`): afirma 404, corpo `{ error: 'Pet não encontrado.' }`, nenhuma consulta a `laudos_pdf` e `logs.length === 0`. `web/tests/unit/api-handlers-laudos.test.ts:766-778` (`[ACHADO-3]`): afirma 404, `code === 'PET_NOT_FOUND'`, `assertNoInternalDetail`, `assertNothingWritten`; nada sobre log. `api-handlers-lab.test.ts:280-292` (outra clínica → 404) mata a M4. `sentinelError(code = 'XX000')` aceita o código como argumento (`route-test-harness.ts:38-43`), o que permite o AC5b sem mexer no harness.
- **Não conferido:** execução de qualquer teste (story sem código); renderização no navegador; o `code` real devolvido pelo PostgREST de produção em cada tipo de falha.

### Decisões

- **D1, corpo do 503 da exportação.** `{ ok: false, error, code: 'LOOKUP_FAILED' }`, sem mexer nos outros corpos da rota, porque o plano exige o código e é o formato do modelo.
- **D2, `laudos_pdf` da exportação (500).** Fora: não é 404, já loga o código e tem teste; não vale linha de backlog (só destoa no número do status).
- **D3, storage em `results-local` (409 `PDF_NOT_FOUND`).** Fora desta story, com linha de backlog B-39 (texto abaixo), porque é o cliente de serviço e outra semântica (o usuário pode reenviar o PDF).
- **D4, `Retry-After`.** Não enviar, porque nenhum 503 `LOOKUP_FAILED` do repositório envia e o valor seria inventado.
- **D5, acento das mensagens existentes.** Não mexer aqui; linha B-40 (texto abaixo) para acentuar as mensagens que a tela de `results-local` mostra e alinhar o "nesta tentativa" da mensagem do tutor.
- **D6, exportação mostra JSON cru.** Fora; linha B-41 (texto abaixo), com prova em navegador.
- **D7, lote.** Story própria, porque a B-10 (`LAB-FIX-003`) já está fechada.
- **Acrescentada pelo @po, D8, código vazio no log.** `|| 'UNKNOWN'` em vez de `?? 'UNKNOWN'` nas duas rotas, com AC5b e M13, porque o `postgrest-js` instalado devolve `code: ""` na falha de rede.

### Textos finais (literais)

- Exportação, 503: `Não foi possível consultar o paciente. Tente novamente em instantes.`
- `results-local`, 503: `Não foi possível consultar o cadastro do paciente. Nada foi salvo nesta tentativa: tente salvar de novo.`
- Os dois 404 ficam como estão: `Pet não encontrado.` (exportação) e `Paciente nao encontrado` (`results-local`, acento fica para a B-40).

### Resíduo aceito

Na mesma tela, a mensagem do tutor (`results-local/route.ts:135`, "Nada foi salvo: tente salvar de novo.") fica sem "nesta tentativa" até a B-40. Mudar aqui editaria 4 literais em 3 arquivos de teste (`api-handlers-lab.test.ts:704`, `api-handlers-laudos.test.ts:755`, `frontend-safety.test.ts:1146` e `:1164`) e a rota `exames-manuais`, fora do achado REL-002.

### Observação (não vira linha própria)

Uma queda de conexão no `fetch` de `LocalExtractionReview.tsx:152-157` mostra o texto do erro do navegador (`reason.message`, `:167`), em inglês, porque o `catch` não separa erro de rede de resposta do servidor. Fica registrada dentro da B-40.

### ACs que mudaram

- AC2 (texto com "nesta tentativa"); AC5 ganhou o AC5b (código vazio → `UNKNOWN`); AC7 inclui o AC5b; AC11: M10 inclui "nesta tentativa", M13 nova; Tarefa 1 inclui o AC5b; "Comportamento esperado" e "Log" com `|| 'UNKNOWN'`.

### Texto proposto para o plano

**B-17 (substitui a descrição atual):** REL-002 (low, `ITER-004`): falha do banco ao ler o pet vira 404 em `lab/export` e em `results-local`. Story `REL-FIX-011` (GO 9/10, Ready). Só `error` da consulta vira 503 `LOOKUP_FAILED` (pet ausente ou escondido pela RLS continua no mesmo 404), com log só do código (vazio ou ausente vira `UNKNOWN`); exportação: "Não foi possível consultar o paciente. Tente novamente em instantes."; `results-local`, antes de qualquer escrita: "Não foi possível consultar o cadastro do paciente. Nada foi salvo nesta tentativa: tente salvar de novo."; `[ACHADO-1]`/`[ACHADO-3]` reescritos, teste novo do 404 de `results-local` e do código vazio | `@dev` `@qa` | — | 0,5 d | Achado fechado no gate; testes falham antes e passam depois; M1 a M13 mortas; `lint`, `typecheck` e `test` verdes |

**B-28:** continua correta como está escrita (mesma rota e mesmo arquivo de teste; a dependência da B-17 é só para evitar conflito em `api-handlers-lab.test.ts`). A B-17 não muda os corpos `{ error }` nem os cabeçalhos que a B-28 trata.

**B-39 (nova, baixa prioridade):** `results-local`: falha do storage vira 409 `PDF_NOT_FOUND` ("O PDF ainda nao foi confirmado no armazenamento"), sem log (`web/src/app/api/laudos/[id]/results-local/route.ts:142-150`, `storageError || !objects…`). Separar a falha do storage (503 com log só do código, nada gravado) do objeto ausente (409 inalterado), mesmo padrão da `REL-FIX-011` (origem: D3 da `REL-FIX-011`) | `@sm` `@po` `@dev` `@qa` | B-17 | 0,25 d | Teste que falha antes e passa depois com erro do storage; objeto ausente segue 409 com o mesmo corpo; `lint`, `typecheck` e `test` verdes |

**B-40 (nova, baixa prioridade):** Textos que a tela de `results-local` mostra: `LocalExtractionReview.tsx:160-167` exibe o `error` do servidor, e várias mensagens da rota estão sem acento ("Paciente nao encontrado", "Laudo nao encontrado", "Este laudo nao esta mais pendente", "Caminho do laudo invalido", "O PDF ainda nao foi confirmado no armazenamento"); a mensagem do tutor no `LOOKUP_FAILED` diz "Nada foi salvo" sem "nesta tentativa" (a da `REL-FIX-011` já diz); queda de conexão mostra o texto em inglês do navegador (`:167`). Acentuar, alinhar "nesta tentativa" e dar texto fixo à falha de rede, atualizando os literais dos testes (origem: D5 da `REL-FIX-011`) | `@sm` `@po` `@dev` `@qa` | B-17 | 0,25 d | Testes com os literais novos; nenhuma mudança de status ou `code`; `lint`, `typecheck` e `test` verdes |

**B-41 (nova, baixa prioridade):** Exportação na ficha do paciente: "Baixar CSV" e "Baixar Excel" são links simples (`web/src/app/lab/pacientes/[petId]/page.tsx:371-383`); qualquer erro (400, 404, 429, 500, 503) leva o usuário a uma página com JSON cru. Trocar por download via `fetch` com aviso na própria ficha, sem mudar a rota (origem: D6 da `REL-FIX-011`) | `@ux-design-expert` `@sm` `@po` `@dev` `@qa` | B-15, B-17 | 0,5 d | Prova em navegador do aviso em 404 e 503 e do download no caminho feliz; `lint`, `typecheck` e `test` verdes |

## Dev Agent Record (Dex, @dev, 2026-12-06)

Worktree `local/b17` a partir de `9e3d72b`. Node v22.23.5; `npm ci` em `web/`.

### Commits

- `ac16200` test(lab): `[ACHADO-1]`/`[ACHADO-3]` afirmam 503 LOOKUP_FAILED; 404 de pet ausente e código vazio [REL-FIX-011]
- `aca2fff` fix(lab): falha do banco ao ler o pet vira 503 LOOKUP_FAILED na exportação e no results-local [REL-FIX-011]
- (este registro) docs(story)

### Implementação

- `export/route.ts`: a consulta passa a desestruturar `error: petError`; `if (petError)` loga `['[Export] pet_lookup_failed', { code: petError.code || 'UNKNOWN' }]` e responde por `privateApiJson` 503 `{ ok: false, error: 'Não foi possível consultar o paciente. Tente novamente em instantes.', code: 'LOOKUP_FAILED' }`; o `if (!pet)` 404 `{ error: 'Pet não encontrado.' }` ficou idêntico, logo depois. Nada antes (CSRF, parâmetros, autorização, cota) nem depois (laudos, montagem) mudou.
- `results-local/route.ts`: `if (petError || !pet)` virou `if (petError)` 503 (log `['[POST /api/laudos/:id/results-local] pet lookup failed', { code: petError.code || 'UNKNOWN' }]`, corpo literal da AC2) seguido de `if (!pet)` com o 404 `PET_NOT_FOUND` de hoje, sem alteração. O 503 sai antes do tutor, de `createServiceClient()`, do storage e da RPC.
- Sem `Retry-After` (D4), sem migration, sem `supabase/`, filtros `clinic_id` e autorização intocados (AC9).

### AC7 — falha antes, passa depois

Comando (dos dois arquivos): `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --test --test-reporter=spec tests/unit/api-handlers-lab.test.ts tests/unit/api-handlers-laudos.test.ts` (em `web/`).

- Antes (testes em `ac16200`, rotas de `9e3d72b`): `tests 72, pass 68, fail 4`. Reprovam os 4 esperados — `[ACHADO-1]`, AC5b da exportação, `[ACHADO-3]`, AC5b de `results-local` — todos com `AssertionError: 404 !== 503` (recebem o 404 antigo). O teste novo do 404 (AC8) passa, como previsto.
- Depois (`aca2fff`): `tests 72, pass 72, fail 0`.

### AC10 — gate (da raiz do worktree)

- `npm run lint`: exit 0. `npm run typecheck`: exit 0.
- `npm test`: exit 0, `tests 1054, pass 1054, fail 0, skipped 0, todo 0` (base 1051 + 3 testes novos); "Piso de cobertura: OK".
- `npm run check:predeploy`: não executado (não exigido).

### AC11 — mutações

Aplicadas uma por vez por script descartável (fora do repositório), rodando os dois arquivos de teste, revertidas com `git checkout` (árvore limpa após cada uma). Onde a mutação tem mais de uma forma ou vale para as duas rotas, foram rodadas variantes.

| Mut. | Variante | Resultado | Teste que matou |
|---|---|---|---|
| M1 | 503→404 em export | morta | `[ACHADO-1]`, AC5b export |
| M2 | 503→404 em results-local | morta | `[ACHADO-3]`, AC5b results-local |
| M3 | `if (petError \|\| !pet)` → 503 (results-local) | morta | AC8 (404 de pet ausente) |
| M4 | o mesmo em export | morta | "outra clínica → 404" (`api-handlers-lab.test.ts`, sem edição) |
| M5 | log do `petError` inteiro: a) export, b) results-local | mortas | `deepEqual` da linha de log / `assertLogsClean` |
| M6 | a) `message` no log (export); b) `petId: laudo.pet_id` (results-local); c) `petId` (export) | mortas | `deepEqual` da linha de log |
| M7 | a) só o bloco `petError` depois do tutor; b) só o bloco depois de `createServiceClient()`; c) bloco `petError`+`!pet` depois de `createServiceClient()` (com `pet?.tutor_id`); d) bloco `petError`+`!pet` depois do tutor, antes do serviço | mortas | a/b: o `!pet` 404 dispara antes (morta pelo status, não pelo `assertNothingWritten`); c/d: `[ACHADO-3]` — em d, `fromCalls('tutores').length` `1 !== 0` |
| M8 | a) só o bloco `petError` depois de `laudos_pdf`; b) bloco `petError`+`!pet` depois de `laudos_pdf` | mortas | a: status (o `!pet` 404 dispara antes); b: `[ACHADO-1]`/AC5b e "outra clínica" |
| M9 | a) `code: 'PET_NOT_FOUND'` (export); b) sem `code` (results-local); c) sem `ok` (export) | mortas | `deepEqual` do corpo |
| M10 | a) sem acento; b) sem "Nada foi salvo nesta tentativa"; c) sem "nesta tentativa" | mortas | `deepEqual` do corpo (AC2) |
| M11 | a) 404 de export com `ok`/`code`; b) 404 de results-local com outra mensagem | mortas | a: "outra clínica"; b: AC8 |
| M12 | export volta a `{ data: pet }` sem o bloco `petError` | morta | `[ACHADO-1]`, AC5b export |
| M13 | `??` em vez de `\|\|`: a) export, b) results-local; só `petError.code`: c) export, d) results-local | mortas | AC5b da rota |

Todas mortas (27 variantes). Nenhum mutante equivalente identificado. Observação para o @qa: M7a/M7b/M8a, como escritas, são mortas pelo 404 de `!pet` (o `data` é nulo quando há erro), não pela asserção de ordem; as variantes c/d e M8b movem os dois blocos e provam a asserção de ordem.

### Decisões e limites

- `[AUTO-DECISION]` Os testes 503 afirmam também `fromCalls('tutores').length === 0` em `results-local` → a AC2 pede "sem ler `tutores`" e `assertNothingWritten` não cobre leitura (reason: sem isso M7d sobreviveria).
- `[AUTO-DECISION]` Teste AC1 afirma `content-disposition` nulo → AC1 pede "sem `Content-Disposition`".
- Não executado: CodeRabbit (só no WSL do dono), `check:predeploy`, E2E, banco real, navegador. Não conferido: `code` real do PostgREST em produção.
- Nenhum `skip`, `only`, `timeout`, `retries` ou configuração de teste alterados. Gate da ITER-004 não editado (fechamento do REL-002 é do @qa).
- Nenhuma divergência entre story e código encontrada; linhas citadas conferem com `9e3d72b`.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-06 | 0.1 | Rascunho a partir do item B-17 do plano (REL-002) | River (@sm) |
| 2026-12-06 | 0.2 | Validada pelo @po: GO 9/10, Status Ready; D1 a D7 decididas, D8 nova (código vazio no log vira `UNKNOWN`); texto de `results-local` com "nesta tentativa"; AC5b e M13 novos; linhas B-39, B-40 e B-41 propostas | Pax (@po) |
| 2026-12-06 | 0.3 | Implementada: 503 `LOOKUP_FAILED` nas duas leituras do pet, testes `[ACHADO-1]`/`[ACHADO-3]` reescritos, AC5b e AC8 novos; falha antes/passa depois registrada; M1 a M13 mortas; `lint`, `typecheck`, `npm test` (1054) verdes; Status InReview | Dex (@dev) |
| 2026-12-06 | 1.0 | `TEST-RF11-01` (cabeçalhos dos 503) e `DOC-RF11-02` (três trechos desta story) fechados antes do PR. PR #65 mesclado (`42b202a`); CI do PR: run `47680172050` (`pull_request`, cabeça `fba503a`, tentativa 1): 12 jobs success e 1 skipped; "E2E Public" 174 passed e 4 skipped, os três "E2E Smoke" 3 passed cada, sem teste instável nem repetido; nenhum artefato `playwright-*`. CI do `main` no push `42b202a`: run `47680927598` success na primeira tentativa (12 jobs success e 1 skipped; "E2E Public" 174 passed e 4 skipped; os três "E2E Smoke" 3 passed cada; sem teste instável); Vercel "Deployment has completed". REL-002 fechado no gate da `ITER-004`. Linhas B-39, B-40 e B-41 criadas no plano. Status: Done | orquestrador (@devops) |

## QA Results

### Review Date: 2026-12-06

### Reviewed By: Quinn (@qa)

**Decisão: CONCERNS, sem bloqueio.** Base `9e3d72b`, cabeça `3819365`, branch `local/b17`. Tudo refeito pelo @qa de forma independente; scripts e evidências ficaram fora do repositório.

- **Segurança.** O código, o `postgrest-js` instalado (2.105.4, chamado com `fetch` falso) e uma sonda nos handlers reais rodada em cópias da base e da cabeça confirmam os pontos abaixo.
  - O 404 de pet inexistente, de outra clínica e de membro de outra clínica continua idêntico byte a byte ao da base, em corpo e cabeçalhos.
  - O 503 só sai com `error` não nulo e não depende do id. `.maybeSingle()` devolve 0 linhas sem erro; `PGRST116` exige 2 linhas, o que é impossível com PK + `clinic_id`. `has_clinic_role` é SQL sem `RAISE`.
  - Com `pets` falhando, quem não tem acesso recebe o mesmo 401, 403, 429 ou 400 da base, sem ler `pets`.
  - Em `results-local`, o 503 sai antes do tutor, do cliente de serviço, do storage e da RPC.
  - O log tem só o código, por exemplo `{"code":"XX000"}`, ou `UNKNOWN` quando o código vem vazio.
  - Os cabeçalhos dos 503 são iguais aos do modelo `exames-manuais`.
- **Antes/depois.** Antes: 72 testes, 4 fail, todos com `404 !== 503`; o AC8 passa. Depois: 72/72.
- **Gate da raiz.** `lint` 0, `typecheck` 0, `npm test` 1054/1054 com piso (a base dá 1051/1051), `check:migrations` PASS. Na comparação dos nomes de teste base × cabeça, só os 2 testes reescritos mudaram de nome e entraram 3 novos. Nada sumiu e nenhum teste ficou mais fraco.
- **Mutações.** 35 de 37 morrem (M1 a M13 em variantes, além de M15 e M16). A observação do @dev sobre M7/M8 procede: as asserções de ordem ficam provadas pelas variantes que movem os dois blocos. **Sobrevivem M14a e M14b:** responder o 503 sem `privateApiJson`, ou seja, sem `no-store`, não reprova nenhum teste, nem na suíte inteira.
- **Cliente.** Por leitura de código: `LocalExtractionReview` mostra o texto do 503, mantém o rascunho e mantém a chave de idempotência. "Nada foi salvo nesta tentativa" é verdade, porque antes do 503 só há leituras e o contador de cota. Nos links de exportação, o 503 mostra JSON cru, como o 404 de antes (D6, B-41).
- **Achados.**
  - TEST-RF11-01 (low): nenhum teste prende os cabeçalhos dos dois 503. Correção: 2 asserções de `cache-control`.
  - DOC-RF11-02 (low): "Riscos" ainda cita `??`; a tabela da File List está partida; "Limites de verificação" está desatualizado.
  - INFO-RF11-03 (low, aceito): o 503 consome cota, como o 503 do tutor.
- **Não executado.** Banco real e RLS real, navegador, E2E, build, `check:predeploy`, CI, CodeRabbit.
- `[AUTO-DECISION]` Status e Change Log não alterados → só a seção QA Results é da alçada do @qa nesta missão (reason: restrição explícita; o orquestrador muda para Done, que CONCERNS permite).
- O texto de fechamento do REL-002 do gate ITER-004 está pronto em `closures_for_origin_gates` (não editado aqui).

### Gate Status

Gate: CONCERNS → docs/qa/gates/REL-FIX-011-falha-do-banco-ao-ler-o-pet-vira-503-na-exportacao-e-no-results-local.yml
