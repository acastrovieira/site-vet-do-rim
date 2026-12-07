# REL-FIX-022 — Mensagens de erro das rotas (`web/src/app/**`) com acento (parte 2 da B-59)

**Status:** Done (2026-12-07; mesclada pelo PR #86, merge `81d5110`; gate do `@qa` PASS; CI do PR: run `47828187495` (`pull_request`, cabeça `562d06e`, tentativa 1): 12 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 1410 testes, `src/lib/**` 94.35%, 94.00% e 94.32% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.67% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 188 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** correção de mensagem (SDC) · **Data:** 2026-12-07 · **Validação:** GO 9/10 do `@po` (Pax, 2026-12-07; ver "Validação do @po" e "Decisões do @po")
**Origem:** item **B-63** do plano (linha em `closure_proposals.b_63` do gate `docs/qa/gates/REL-FIX-021-mensagens-de-erro-compartilhadas-em-src-lib-com-acento.yml`; o plano em si ainda não tem a linha: o orquestrador a cola), parte 2 da **B-59** (D1 da `REL-FIX-021`: duas stories, a das rotas vem depois da dos módulos compartilhados). Nasceu da decisão D6 da `REL-FIX-019` (`INFO-RF19-01`). Critério da linha: texto de cada ponto fixado por igualdade do corpo inteiro, teste de texto nas rotas que hoje só conferem status e `code`, teste de handler para `concluir`, guardrail com os 20 arquivos, `lint`, `typecheck` e `test` verdes com o piso de cobertura.
**Executor:** @dev · **Gate:** @qa · **Estimativa:** P, **0,6 dia** (aceita pelo `@po`, D7; o plano diz 0,5 d; o levantamento acrescentou: teste de handler novo para `concluir`, três ajustes do guardrail que a linha não previa, entre eles um falso positivo achado aqui, e testes de texto em 11 rotas; ver D7). Sem banco, sem migration, sem E2E novo.
**Dependência:** B-59 (`REL-FIX-021`, gate PASS, base desta branch: `local/b59` em `413b501`, que parte de `82c729c` = `origin/main` do levantamento). **Rebase depois do merge da B-59:** `frontend-safety.test.ts` e `lancamento-manual-mensagem-erro.test.ts:113` são tocados pelas duas (a mesma linha tem um texto de cada parte). Não toca `results-local/route.ts` (B-58) nem `supabase/`.

## Problema

### Em linguagem simples

A `REL-FIX-021` acentuou as frases que moram nos módulos compartilhados. Sobram as frases escritas **dentro das próprias rotas**: "Laudo invalido", "Nao foi possivel verificar o laudo", "Paciente nao encontrado", "Este laudo nao esta aguardando revisao", "Muitas alteracoes de clinica em sequencia", "Recuperacao nao autorizada". Algumas aparecem na tela da revisão da IA, no envio do laudo e no lançamento manual; outras só a API devolve. Hoje o mesmo alerta pode juntar uma frase acentuada (do módulo) com um rótulo sem acento (da rota): "Especie é obrigatório". Num sistema clínico isso parece erro de digitação. A correção é só de grafia: nenhuma palavra, pontuação, status ou `code` muda. A única mudança de palavras é o texto do tutor no lançamento manual, que passa a dizer "nesta tentativa" como o texto irmão da `results-local`.

### No código (conferido nesta árvore, `413b501`; as 12 rotas não mudaram desde `82c729c`: `git diff 82c729c -- web/src/app` vazio)

**Como li.** (1) Cada um dos 42 pontos do gate foi relido com `sed -n` na linha e conferido com o contexto (status, `code`, helper `badRequest`/`validationError`/`privateApiJson`). (2) Varredura própria por **árvore sintática** (pacote `typescript` de `web/node_modules`; scripts descartáveis em `/tmp/claude-0/s/414586641564/scratchpad/sm22/`, fora do repositório) de **todo** `web/src/app/**` (`.ts` e `.tsx`): (a) todo literal ASCII com espaço (1258 trechos; li os de `route.ts` e `auth/**` um a um e filtrei os de páginas por uma lista de palavras); (b) todo literal, com ou sem acento, que contenha uma lista larga de palavras portuguesas sem acento (`nao`, `invalid*`, `clinic*`, `obito`, `especie`, `raca`, `endereco`, `usuario`, `codigo`, `voce`... cerca de 100 palavras). (3) `grep` por `use server` (nenhum arquivo: não há ação de servidor em `web/src`). (4) Os 12 arquivos de produção foram passados pelo detector do guardrail da `REL-FIX-021` (cópia fiel, em script descartável), antes e depois de uma cópia acentuada em `/tmp`, para provar o que o guardrail estendido pegaria.

**Resultado: 42 pontos em 12 arquivos, os mesmos do gate, nas mesmas linhas.** Diferenças em relação ao gate: **nenhuma de contagem ou de linha**; duas de classificação: (i) `exames-manuais/route.ts:96` já tem acento; a mudança é só a palavra "nesta tentativa" (não é ponto que o detector acuse), então o detector acusa **41** dos 42; (ii) o detector acusa um 42º trecho que **não** é ponto de mensagem: `exames-manuais/route.ts:71`, a lista de colunas de `.select('id, tutor_id, nome, especie, raca, ...')` (tem espaço, logo é tratada como mensagem). Falso positivo tratado em "Guardrail". Convenção: "Tela" diz por onde o texto chega a uma pessoa; **NT** = não chega à tela. Todos os 400 de `badRequest`/`validationError` são 400 `VALIDATION`.

**Chaves da coluna "Tela" (todas por leitura; nenhuma executada em navegador):**

| Sigla | Tela | Como mostra o texto |
|---|---|---|
| AI | `AiResultReview.tsx` (`review`, `review/reject`) | `:72` e `:101` lançam com `body?.error`; `:77` e `:106` fazem `setError(reason.message)` |
| UP | `LaudoUploader.tsx` (`reserve`) | `:383-385`: 401 usa texto próprio; `:386-389`: qualquer outro erro mostra `reserveBody.error` |
| ME | `ManualExamForm.tsx` (`exames-manuais`) | `:191-194`: mostra `result.error` **só** se o desfecho não é ambíguo; status 500 ou mais (`client-mutation.ts:100-107`) troca o texto do servidor por `manualExamAmbiguousMessage` (escolhido pelo `code`); `client-mutation.ts:27` lê `data.error` |
| NT | nenhuma | ver a coluna de cada rota |

#### R1 — `web/src/app/api/laudos/[id]/review/route.ts` (4 pontos)

| # | Linha | Status · `code` | Texto hoje → novo | Tela |
|---|---|---|---|---|
| R1.1 | `:49` (`validationError`) | 400 · `VALIDATION` | `Laudo invalido` → `Laudo inválido` | AI; só com id de URL que não é UUID (a página manda o id do banco) |
| R1.2 | `:85` | 503 · `LOOKUP_FAILED` | `Nao foi possivel verificar o laudo` → `Não foi possível verificar o laudo` | AI |
| R1.3 | `:88` | 404 · `NOT_FOUND` | `Laudo nao encontrado` → `Laudo não encontrado` | AI |
| R1.4 | `:108` | 409 · `STATE_CONFLICT` | `Este laudo nao esta aguardando revisao` → `Este laudo não está aguardando revisão` | AI |

Em R1.4, o primeiro "Este" é pronome e **não** ganha acento; só o "está" verbo (precedente: D3 da `REL-FIX-021`).

#### R2 — `.../laudos/[id]/review/reject/route.ts` (3 pontos)

| # | Linha | Status · `code` | Texto hoje → novo | Tela |
|---|---|---|---|---|
| R2.1 | `:33` | 400 · `VALIDATION` | `Laudo invalido` → `Laudo inválido` | AI (`:101`, `:106`) |
| R2.2 | `:65` | 503 · `LOOKUP_FAILED` | `Nao foi possivel verificar o laudo` → `Não foi possível verificar o laudo` | AI |
| R2.3 | `:68` | 404 · `NOT_FOUND` | `Laudo nao encontrado` → `Laudo não encontrado` | AI |

#### R3 a R5 — `abandon`, `status`, `reserve`

| # | Arquivo e linha | Status · `code` | Texto hoje → novo | Tela |
|---|---|---|---|---|
| R3.1 | `laudos/[id]/abandon/route.ts:34` | 400 · `VALIDATION` | `Laudo invalido` → `Laudo inválido` | NT (`LaudoUploader.tsx:302-311` ignora o texto) |
| R4.1 | `laudos/[id]/status/route.ts:25` | 400 · `VALIDATION` | `Laudo invalido` → `Laudo inválido` | NT (`laudo-reanalysis.ts:288-306` só olha o status HTTP; 404 vira `laudo: null`) |
| R4.2 | `:41` | 503 · `LOOKUP_FAILED` | `Nao foi possivel verificar o laudo` → `Não foi possível verificar o laudo` | NT |
| R4.3 | `:45` | 404 · `NOT_FOUND` | `Laudo nao encontrado` → `Laudo não encontrado` | NT |
| R5.1 | `laudos/reserve/route.ts:59` (`badRequest`) | 400 · `VALIDATION` | `Paciente invalido` → `Paciente inválido` | UP (`:386-389`) |

#### R6 — `.../lab/pacientes/[petId]/exames-manuais/route.ts` (4 pontos)

| # | Linha | Status · `code` | Texto hoje → novo | Tela |
|---|---|---|---|---|
| R6.1 | `:42` (`validationError`) | 400 · `VALIDATION` | `Paciente invalido` → `Paciente inválido` | ME (400 não é ambíguo) |
| R6.2 | `:78` | 503 · `LOOKUP_FAILED` | `Nao foi possivel verificar o paciente` → `Não foi possível verificar o paciente` | **NT**: 503 é ambíguo, o formulário mostra o texto de `manualExamAmbiguousMessage` (`NOVA`) |
| R6.3 | `:81` | 404 · `PET_NOT_FOUND` | `Paciente nao encontrado` → `Paciente não encontrado` | ME (404 não é ambíguo) |
| R6.4 | `:96` | 503 · `LOOKUP_FAILED` | `Não foi possível consultar o cadastro do tutor. Nada foi salvo: tente salvar de novo.` → `Não foi possível consultar o cadastro do tutor. Nada foi salvo nesta tentativa: tente salvar de novo.` | **NT** (503 ambíguo, igual a R6.2) |

#### R7 — `.../lab/active-clinic/route.ts` (2 pontos)

| # | Linha | Status · `code` | Texto hoje → novo | Tela |
|---|---|---|---|---|
| R7.1 | `:36` (`rateLimitedResponse`, com `Retry-After`) | 429 · `RATE_LIMITED` | `Muitas alteracoes de clinica em sequencia. Aguarde e tente novamente.` → `Muitas alterações de clínica em sequência. Aguarde e tente novamente.` | NT (`ClinicSwitcher.tsx:72-78` só olha `code === 'UNAUTHENTICATED'`) |
| R7.2 | `:59` (`handleMutationException`) | 500 · `INTERNAL_ERROR` | `Erro interno ao processar a clinica ativa` → `Erro interno ao processar a clínica ativa` | NT |

#### R8 — `web/src/app/auth/redefinir-senha/concluir/route.ts` (5 pontos; rota de autenticação)

Todas as respostas passam por `completionJson`: `Referrer-Policy: no-referrer`, `Cache-Control` privado e **limpam o cookie do marcador** (`expiredRecoveryCookieOptions`). Nada disso muda.

| # | Linha | Status · `code` | Texto hoje → novo | Tela |
|---|---|---|---|---|
| R8.1 | `:38` | 403 · `RECOVERY_NOT_AUTHORIZED` (sem o cookie marcador) | `Recuperacao nao autorizada` → `Recuperação não autorizada` | NT |
| R8.2 | `:46` | 403 · `ORIGIN_NOT_ALLOWED` | `Origem nao autorizada` → `Origem não autorizada` | NT |
| R8.3 | `:56` | `authorization.status` · `authorization.code` (401 `UNAUTHENTICATED`, 403 `FORBIDDEN`, 503 `AUTHORIZATION_UNAVAILABLE`: `server-authorization.ts:64-94`) | `Nao foi possivel concluir a recuperacao` → `Não foi possível concluir a recuperação` | NT |
| R8.4 | `:64` | 500 · `INVALID_RECOVERY_DESTINATION` | `Destino de recuperacao invalido` → `Destino de recuperação inválido` | NT |
| R8.5 | `:72` (`catch`) | 503 · `RECOVERY_COMPLETION_UNAVAILABLE` | `Nao foi possivel concluir a recuperacao` → `Não foi possível concluir a recuperação` | NT |

**NT confirmado por leitura:** `ResetForm.tsx:108-119` só usa `completionPayload.redirectTo` quando `completionResponse.ok`; o texto de erro nunca é lido. **R8.3 e R8.5 são o mesmo texto** (duas cópias). **R8.4 é inalcançável com dado válido:** `roleHome` (`route-authorization.ts:83-87`) devolve `/portal` para `tutor` e `/lab` para `vet` e `admin`, e `authorizeServerRoles(['admin','vet','tutor'])` só devolve um desses três papéis; `isRecoveryDestination` aceita `/lab` e `/portal`. É um ramo defensivo (ver D3).

#### R9 — `.../api/pets/route.ts` (6 pontos; POST)

| # | Linha | Status · `code` | Texto hoje → novo | Tela |
|---|---|---|---|---|
| R9.1 | `:69` (rótulo de `requiredText`) | 400 · `VALIDATION` | `'Especie'` → `'Espécie'` (sai em `Espécie inválido`, `Espécie é obrigatório`, `Espécie excede o limite permitido`) | NT (`PacienteForm.tsx:125-132` escolhe por `code`) |
| R9.2 | `:70` (rótulo de `optionalText`) | 400 · `VALIDATION` | `'Raca'` → `'Raça'` (sai em `Raça inválido`, `Raça excede o limite permitido`) | NT |
| R9.3 | `:78` | 400 · `VALIDATION` | `Tutor invalido` → `Tutor inválido` | NT |
| R9.4 | `:79` | 400 · `VALIDATION` | `Especie invalida` → `Espécie inválida` | NT |
| R9.5 | `:84` | 409 · `DEATH_WORKFLOW_UNAVAILABLE` | `O registro de obito exige fluxo clinico dedicado com confirmacao transacional.` → `O registro de óbito exige fluxo clínico dedicado com confirmação transacional.` | NT (é o mesmo texto de `tenant-write-rpc.ts`, já acentuado pela B-59) |
| R9.6 | `:90` | 400 · `VALIDATION` | `Status invalido` → `Status inválido` | NT |

#### R10 — `.../api/pets/[id]/route.ts` (7 pontos; PATCH)

| # | Linha | Status · `code` | Texto hoje → novo | Tela |
|---|---|---|---|---|
| R10.1 | `:41` | 400 · `VALIDATION` | `ID de paciente invalido` → `ID de paciente inválido` | NT (`TutorPetActions.tsx:171-187` escolhe por `code`; o `id` vem do banco) |
| R10.2 | `:93` | 400 · `VALIDATION` | `Tutor invalido` → `Tutor inválido` | NT |
| R10.3 | `:99` (rótulo) | 400 · `VALIDATION` | `'Especie'` → `'Espécie'` | NT |
| R10.4 | `:100` | 400 · `VALIDATION` | `Especie invalida` → `Espécie inválida` | NT |
| R10.5 | `:104` (rótulo) | 400 · `VALIDATION` | `'Raca'` → `'Raça'` | NT |
| R10.6 | `:110` | 400 · `VALIDATION` | `Status invalido` → `Status inválido` | NT |
| R10.7 | `:116` | 409 · `DEATH_WORKFLOW_UNAVAILABLE` | `O registro de obito exige o fluxo transacional dedicado.` → `O registro de óbito exige o fluxo transacional dedicado.` | NT (a tela só manda `inativo`) |

#### R11 e R12 — `tutores/route.ts` (3) e `tutores/[id]/route.ts` (3)

| # | Linha | Status · `code` | Texto hoje → novo | Tela |
|---|---|---|---|---|
| R11.1 | `tutores/route.ts:105` (rótulo de `optionalText`) | 400 · `VALIDATION` | `'Endereco'` → `'Endereço'` (sai em `Endereço inválido`, `Endereço excede o limite permitido`) | NT (`TutorForm.tsx:80-87` escolhe por `code`) |
| R11.2 | `:109` | 400 · `VALIDATION` | `Email invalido` → `Email inválido` | NT |
| R11.3 | `:110` | 400 · `VALIDATION` | `Estado invalido` → `Estado inválido` | NT |
| R12.1 | `tutores/[id]/route.ts:74` | 400 · `VALIDATION` | `ID de tutor invalido` → `ID de tutor inválido` | NT (**a rota PATCH de tutor não tem cliente em `web/src`**: `grep` por `api/tutores` acha só o `POST` do `TutorForm.tsx:80`; o único `PATCH` de cliente, `TutorPetActions.tsx:171-173`, é de `pets/[id]`) |
| R12.2 | `:138` | 400 · `VALIDATION` | `Email invalido` → `Email inválido` | NT |
| R12.3 | `:139` | 400 · `VALIDATION` | `Estado invalido` → `Estado inválido` | NT |

**26 textos distintos nos 42 pontos** (várias cópias: `Laudo invalido` em 4 rotas, `Nao foi possivel verificar o laudo` e `Laudo nao encontrado` em 3, `Paciente invalido`, `Tutor invalido`, `Especie invalida`, `Status invalido`, `Email invalido`, `Estado invalido` e os rótulos `Especie` e `Raca` em 2, e o texto de `concluir` em 2). **Cada cópia precisa de teste próprio na sua rota**: um teste de uma rota não prende a cópia de outra.

### Varredura própria: o que apareceu além dos 42

| Achado | Entra? | Motivo |
|---|---|---|
| `tutores/[id]/route.ts:119-132`: o rótulo de `optionalText(body[field], field, ...)` é a **chave** do campo (`email`, `cpf`, `cep`, `endereco`, `cidade`, `estado`); só `endereco` precisa de acento (`endereco inválido`, `endereco excede o limite permitido`) | **Decisão do `@po` (D1)** | Código e opções na seção "Rótulo da chave em `tutores/[id]`" |
| `lab/export/route.ts:173` `'indisponivel'` | **Não** | Valor de dado (`status_ref`) mapeado por `STATUS_LABELS` para `'—'` em `export-csv.ts:44` e `export-xlsx.ts:59`; fixado por `lab-export-output.test.ts:208` e `:295`; não é mensagem e acentuar quebraria o contrato |
| `lab/export/route.ts:100` `'nome, especie'` e `exames-manuais/route.ts:71` / `results-local/route.ts:109` (`.select('id, ..., especie, raca, ...')`) | **Não** (nomes de coluna) | São colunas do banco; o detector as trata como mensagem (tem espaço): falso positivo tratado no guardrail (D4) |
| `ESPECIES` (`'suino'`, `'reptil'`...) e `STATUS` (`'obito'`, `'em_tratamento'`) em `pets/route.ts:26-27` e `pets/[id]/route.ts:31`, comparação `=== 'obito'` (`pets/route.ts:80`, `pets/[id]/route.ts:112`) | **Não** | Valores de enum gravados no banco (contrato, como `'obito'` na B-59); minúsculas sem espaço, o detector os ignora |
| `api/cron/keep-alive/route.ts` (15 pontos) | **Não** | Já decidido na `REL-FIX-021` (resposta de cron lida por monitoramento, rota sob `CRON_SECRET`, fixada por `api-handlers-cron.test.ts:289-290`, `:323-324`); a varredura confirmou os mesmos 15 trechos e nada novo em `cleanup-storage`, `purge-claim-events`, `recover-laudo-claims` |
| `api/health/**`, `auth/callback`, `auth/confirmar/verificar`: `Too many requests`, `Request rejected`, `Security telemetry unavailable...` | **Não** | Inglês de propósito (resposta de infraestrutura), sem acento a pôr; não é defeito desta classe |
| Comentários sem acento (por exemplo `abandon/route.ts:25-28`, `ResetForm.tsx:122`) | **Não** | Comentário de código, não texto de tela; o guardrail não os vigia (limite declarado) |
| Páginas e componentes de `web/src/app/**` (`.tsx`) | **Nada novo** | Nenhum literal de texto sem acento em páginas e componentes de `app/` pela lista larga (a lista, não a leitura de cada página; limite declarado); `LaudoUploader.tsx:41` (WhatsApp) é de `components/`, linha B-64 |
| `Acesso negado`, `Erro interno inesperado`, `Muitas operações em sequência...`, `Não foi possível validar o limite...` | **Não** | Já corretos |

**Resultado da varredura: nenhum ponto novo de mensagem de tela; um achado de rótulo (D1) e um falso positivo de guardrail (D4).**

### Texto do tutor do lançamento manual (R6.4)

Texto hoje, `exames-manuais/route.ts:96`:

> `Não foi possível consultar o cadastro do tutor. Nada foi salvo: tente salvar de novo.`

Texto irmão de referência, `results-local/route.ts:138` (B-40, já em `origin/main`; `git merge-base --is-ancestor 6af72e3 origin/main` confere):

> `Não foi possível consultar o cadastro do tutor. Nada foi salvo nesta tentativa: tente salvar de novo.`

**Texto novo de R6.4 (letra a letra, igual ao irmão):** `Não foi possível consultar o cadastro do tutor. Nada foi salvo nesta tentativa: tente salvar de novo.` É a **única mudança de palavras** da story (só entram as três palavras "nesta tentativa"; o `status` 503, o `code` `LOOKUP_FAILED` e a ordem seguem). Não chega à tela do lançamento manual (503 é ambíguo e o formulário mostra o texto próprio, `lancamento-manual-mensagem-erro.test.ts:21`); vale para quem consome a API e para a coerência com a `results-local`. Os irmãos de R6.2 (`Não foi possível verificar o paciente`) **não** ganham "nesta tentativa" (decisão de redação fora desta story).

### Rótulo da chave em `tutores/[id]` (decisão aberta D1)

Código (`tutores/[id]/route.ts:119-132`):

```ts
for (const field of ['email', 'cpf', 'cep', 'endereco', 'cidade', 'estado'] as const) {
  if (body[field] !== undefined) {
    const maxLength = field === 'email' ? 254 : field === 'endereco' ? 255 : ... // 32 no padrão
    const parsedValue = optionalText(body[field], field, maxLength)   // `field` é o rótulo
    ...
    if (field === 'email' && value && !EMAIL_RE.test(value)) return badRequest('Email invalido')   // :138, com maiúscula
```

O rótulo que entra no texto é a chave crua: `email inválido`, `cpf inválido`, `cep inválido`, `endereco inválido`, `cidade inválido`, `estado inválido` (e `... excede o limite permitido`), em minúsculas, **diferente** do `POST /api/tutores`, que passa `Email`, `CPF`, `CEP`, `Endereco`, `Cidade`, `Estado`. Só `endereco` perde o acento. Quem chega a essa mensagem: quem chama `PATCH /api/tutores/:id` com `endereco` que não é texto (`endereço inválido`) ou com mais de 255 caracteres; **a rota não tem cliente em `web/src`** (conferido por `grep`; o gate/`@sm` da parte 1 disse o mesmo). Nenhum teste fixa o texto (o `PATCH` de tutor só é testado em `iter003-tutores-pets-routes.test.ts:206-221` e `:290-301`).

| Opção | O que muda | Tamanho / risco |
|---|---|---|
| **A. Deixar como está e registrar** (recomendada) | Nada no código. Registrar em "Fora de escopo" e no fechamento da B-63: `endereco inválido` / `endereco excede o limite permitido` na `PATCH` de tutor, sem cliente | 0 linhas; risco 0; o guardrail não pega (a chave é literal minúsculo sem espaço, regra (d)); o `@po` aceita o resíduo ou abre linha própria |
| **B1. Troca pontual** | `optionalText(body[field], field === 'endereco' ? 'endereço' : field, maxLength)` (1 linha de lógica, nenhum literal de mensagem novo além de `'endereço'`) | ~0,05 d; muda **uma expressão**, não só literal: o AC "o diff só troca literal" ganha uma exceção declarada; risco baixo (a ordem tipo/limite não muda; as outras chaves seguem iguais); precisa de 2 testes (`endereço inválido`, `endereço excede o limite permitido`) |
| **B2. Mapa de rótulos** | `const ROTULOS = { email: 'Email', cpf: 'CPF', ..., endereco: 'Endereço' }` e `optionalText(body[field], ROTULOS[field], ...)` | ~8 linhas; **muda palavras** (`email` vira `Email`: caixa) e o texto de 6 campos; contraria "só acento" e a regra de não mudar palavras; só com decisão do `@po` e do dono; risco médio (6 mensagens novas, 6 testes) |

Recomendação do `@sm`: **A**. O ganho é nulo hoje (sem cliente), B1 abre exceção ao "só literal" e B2 muda texto; o rótulo certo entra junto com a pendência de concordância P-1 da `REL-FIX-021` (decisão do dono), que reescreve os rótulos de todo modo.

### Dependências por texto exato (tudo que quebra se o texto mudar)

**Código de cliente que decide pelo texto das mensagens das rotas: nenhum.** `grep` em `web/src` (`.includes(`, `.startsWith(`, `.match(`, `===`/`!==` sobre `error`, `message`) nas 12 rotas: os clientes escolhem por `code` ou por status e só **mostram** o texto (AI, UP, ME). `ResetForm.tsx:108-119` não lê o texto de `concluir`. Fora de `web/`, `supabase/functions/**` não cita estes textos; os docs que os citam são só stories (`LAB-FIX-006`, `REL-FIX-018`, `REL-FIX-021`).

**Testes (`web/tests/**`), reconferidos nesta árvore** (a B-59 mexeu em `lancamento-manual-mensagem-erro.test.ts` e `frontend-safety.test.ts`, em outras linhas). Tipo A = compara o texto de produção; B = texto usado como **entrada fingida** de servidor (a lógica decide pelo `code`).

| Arquivo | Linha | Tipo | Texto hoje | Ponto |
|---|---|---|---|---|
| `tests/unit/api-handlers-lab.test.ts` | `:933` | A (`deepEqual` do corpo, rota real) | `Não foi possível consultar o cadastro do tutor. Nada foi salvo: tente salvar de novo.` | R6.4 |
| `tests/unit/lancamento-manual-mensagem-erro.test.ts` | `:81` | B | `Nao foi possivel verificar o paciente` | R6.2 |
| | `:86` | B (código `SAVE_FAILED`) | `Nada foi salvo: tente salvar de novo.` | só alinhamento com R6.4 (ver D2) |
| | `:113` | B (terceiro texto da lista; os dois primeiros a B-59 já acentuou) | `Nada foi salvo: tente salvar de novo.` | idem |
| | `:144` | B | `Nao foi possivel verificar o paciente` | R6.2 |
| | `:153` | B | `Não foi possível consultar o cadastro do tutor. Nada foi salvo: tente salvar de novo.` | R6.4 |
| | `:142` (título) | C | `(texto do servidor sem acento)` | cita texto sem acento |
| `tests/unit/frontend-safety.test.ts` | `:1146` | B (corpo fingido) | texto do tutor sem "nesta tentativa" | R6.4 (INFO-RF19-01) |
| | `:1164` | A (`deepEqual` do que o cliente devolve) | idem | R6.4 |

**Total: 8 linhas em 3 arquivos mais 1 título.** Sem dependência de texto (conferido): `lancamento-manual-mensagem-erro.test.ts:221` (`Servico indisponivel`, corpo fingido de proxy/CDN sem `code`, não é texto de rota; **fica**), os de cron e `lab-export-output.test.ts`. **Nenhum teste unitário nem E2E fixa hoje o texto dos outros 38 pontos** (`grep` dos textos antigos em `web/tests`: só as linhas acima; `tests/e2e/public-flows.spec.ts:79-92` confere só `code` e cabeçalhos de `concluir`). **Nenhum guardrail por fonte** (`tests/unit/guardrails/**`) procura estes literais; os que leem `concluir` como texto (`scripts-workflows-e2e.test.ts:192-212`, `rotas-e-autorizacao.test.ts:140`) conferem lógica (`marker !== ...`, `authorizeServerRoles`, `roleHome`), não mensagem.

### Rotas sem teste de texto hoje (o que cada rota tem de teste)

Nenhuma das 12 tem teste de **texto** além de R6.4. O que existe, por rota (`api-handlers-laudos.test.ts`, `api-handlers-lab.test.ts`, `iter003-tutores-pets-routes.test.ts`):

| Rota | Ponto | Teste de status/`code` hoje | Falta para fixar o texto |
|---|---|---|---|
| `review` | R1.1 `:49` | `api-handlers-laudos.test.ts:381` só status 400 | caso novo |
| | R1.2 `:85` | `:468-473` só status 503 | caso novo |
| | R1.3 `:88` | `:455-459` só status 404 | caso novo |
| | R1.4 `:108` | `:461-465` status 409 e `STATE_CONFLICT` | `deepEqual` do corpo |
| `review/reject` | R2.1 | `:515-519` só status 400 | caso novo |
| | R2.2, R2.3 | `:534-551` só status 503 e 404 | casos novos |
| `abandon` | R3.1 | `:196-201` só status 400 | caso novo |
| `status` | R4.1 | `:298-314` só status 400 | caso novo |
| | R4.2, R4.3 | `:330-345` status e `code` (404 `NOT_FOUND`, 503 `LOOKUP_FAILED`) | `deepEqual` do corpo |
| `reserve` | R5.1 | `:121-136` caso `pet_id não UUID` só status 400 | caso novo |
| `exames-manuais` | R6.1 | `api-handlers-lab.test.ts:781-783` só status 400 | caso novo |
| | R6.2 | `:836-843` status 503 e `LOOKUP_FAILED` | `deepEqual` do corpo |
| | R6.3 | `:758-768` status 404 e `PET_NOT_FOUND` | `deepEqual` do corpo |
| | R6.4 | `:924-940` **texto fixado** (tipo A) | editar |
| `active-clinic` | R7.1 | `:186` status 429 e `RATE_LIMITED` | `deepEqual` do corpo |
| | R7.2 | **nenhum** (o ramo `INTERNAL_ERROR` de `handleMutationException` não é exercitado; `grep INTERNAL_ERROR tests` vazio) | caso novo (ver Dev Notes 5) |
| `concluir` | R8.1 a R8.5 | **nenhum teste de handler**; só E2E `public-flows.spec.ts:79-92` (403 anônimo, por `code`) | arquivo novo (ver abaixo) |
| `pets` (POST) | R9.1 a R9.4, R9.6 | **nenhum** (só `:339-341`: status 409 e `code` de R9.5) | casos novos |
| | R9.5 | `iter003-tutores-pets-routes.test.ts:339-341` | `deepEqual` do corpo |
| `pets/[id]` (PATCH) | R10.1 a R10.6 | **nenhum** | casos novos |
| | R10.7 | **nenhum** (só o mapeamento do banco em `:514`, outro texto) | caso novo |
| `tutores` (POST) | R11.1 a R11.3 | **nenhum** (`:206-221` só `Nome é obrigatório`) | casos novos |
| `tutores/[id]` (PATCH) | R12.1 a R12.3 | **nenhum** | casos novos |

**`concluir` por unidade, sem tocar a lógica (viabilidade medida por execução, fora do repositório, em `/tmp/claude-0/s/414586641564/scratchpad/sm22/probe.test.ts`):** o harness existente basta. `register('./support/route-module-hooks.mjs', import.meta.url)` troca `@/lib/supabase/server` pelo duble (`fake-supabase-server.ts`, que devolve `globalThis.__routeTestUserClient`) e mapeia `next/server`; `setupClinical({ userId, profileRole, tableErrors })` (`route-test-harness.ts:200`) monta `auth.getUser()` e a tabela `profiles` que `authorizeServerRoles` lê; o pedido é `new NextRequest(url, { method: 'POST', headers: { cookie: 'vetdorim_recovery_verified=1', origin } })` (a rota usa `request.cookies` e `request.nextUrl.origin`). Resultado do probe contra o código de hoje: sem cookie → 403 `RECOVERY_NOT_AUTHORIZED` com `Referrer-Policy: no-referrer` e `Set-Cookie: vetdorim_recovery_verified=; Path=/auth/redefinir-senha; Max-Age=0; HttpOnly; SameSite=strict`; origem de outro host → 403 `ORIGIN_NOT_ALLOWED`; `userId: null` → 401 `UNAUTHENTICATED`; `tableErrors: { profiles }` → 503 `AUTHORIZATION_UNAVAILABLE`; `profileRole: 'recepcao'` → 403 `FORBIDDEN`; `vet` → 200 `{ ok: true, redirectTo: '/lab' }`; `tutor` → 200 `/portal`; `globalThis.__routeTestUserClient = undefined` (o duble lança "user client not configured") → 503 `RECOVERY_COMPLETION_UNAVAILABLE`. **Quatro dos cinco textos (R8.1, R8.2, R8.3 nos três status, R8.5) são exercitáveis sem mock novo e sem tocar a lógica; R8.4 não** (D3). Para importar `NextRequest`, o probe usou o caminho absoluto de `node_modules/next/server.js`; a forma `await import('next/server')` depois do `register` **não foi executada por mim** (o `@dev` confere; o hook troca `next/server` por `next/server.js`).

## Guardrail: estender o da `REL-FIX-021`

Arquivo existente: `web/tests/unit/guardrails/mensagens-de-erro-com-acento.test.ts` (lista de 8, `assert.equal(ARQUIVOS.length, 8)`, `:19-28` e `:107`). Um só guardrail, lista fechada de **20**: os 8 de `src/lib/**` mais os 12 desta story:

`src/app/api/laudos/[id]/review/route.ts`, `.../review/reject/route.ts`, `.../laudos/[id]/abandon/route.ts`, `.../laudos/[id]/status/route.ts`, `src/app/api/laudos/reserve/route.ts`, `src/app/api/lab/pacientes/[petId]/exames-manuais/route.ts`, `src/app/api/lab/active-clinic/route.ts`, `src/app/auth/redefinir-senha/concluir/route.ts`, `src/app/api/pets/route.ts`, `src/app/api/pets/[id]/route.ts`, `src/app/api/tutores/route.ts`, `src/app/api/tutores/[id]/route.ts`.

**Medido nesta árvore** (detector copiado do guardrail, script descartável): sobre as 12 rotas sem correção, **41 trechos de mensagem** reprovados nos 41 pontos acentuáveis (o 42º, R6.4, já tem acento) **mais** o falso positivo de `exames-manuais/route.ts:71`; sobre uma cópia acentuada em `/tmp`, **0** problemas depois dos três ajustes abaixo; os 8 de `src/lib/**` seguem com 0.

**Três ajustes (cada um com teste do detector):**

1. **Falso positivo achado aqui (`.select('...')`, D4).** A regra (d) trata como mensagem todo literal com espaço, e a lista de colunas de `.select('id, tutor_id, nome, especie, raca, idade_anos, ...')` (`exames-manuais/route.ts:71`) tem espaço e as palavras `especie` e `raca` da lista. Sem ajuste, a rota **não consegue** entrar no guardrail depois de acentuada. Ajuste proposto: `ignorado(node)` passa a ignorar o **primeiro argumento de uma chamada cujo método se chama `select`** (`ts.isCallExpression(pai) && ts.isPropertyAccessExpression(pai.expression) && pai.expression.name.text === 'select' && pai.arguments[0] === node`), por AST, sem lista de exceções por arquivo (D8 da `REL-FIX-021` preservada). Teste do detector: `supabase.from('pets').select('id, nome, especie, raca')` **passa**; `foo('Nao autenticado')` e `x.select('a').y('Nao autenticado')` **reprovam** (a regra vale só para o argumento do `select`). Limite declarado: mensagem sem acento passada a um método `select` não é pega (nunca é mensagem).
2. **TEST-RF21-01 (isenção do verbo `referencia`).** Hoje a lista tem `(?<!n[aã]o )referencia` (exceção por **olhar atrás**), que deixa passar `Valor não referencia válida`. **A recomendação do gate (`(?<!n[aã]o )referencia(?! p[aá]gina)`) não fecha o furo: testado aqui, `Valor não referencia válida` continua passando**, porque as duas condições se somam como "ou" (passa se vier depois de "não " **ou** antes de " página"). Ajuste proposto: tirar `(?<!...)` da lista (`referencia` reprova **sempre**) e, antes de testar o texto, **remover só a frase do verbo**: `texto.replace(/\bnão referencia(?= página\b)/giu, 'não')`. Verificado por execução (script descartável): reprova `Valor não referencia válida`, `Faixa de referencia 1 inválida`, `Selecione: nao referencia`, `Lançamento manual nao referencia pagina de PDF`; aceita `Lançamento manual não referencia página de PDF` (AC6 da `REL-FIX-021`). Limite declarado: o substantivo na frase exata `não referencia página` passaria (o verbo é legítimo ali).
3. **Palavras novas e homógrafos (INFO-RF21-01, D6).** Acrescentar à lista, **sem homógrafo conhecido**: `usuarios?`, `interpretacao`, `automatica`, `solicitacao`, `formularios?`, `lancar`, `lancados`, `extraidos`, `simbolos?`. Medido: com elas, os 20 arquivos acentuados dão 0 problemas, e as palavras acentuadas já existem em `lab-submission.ts:52` (`formulário`), `reviewed-result.ts:222-223` (`lançados`, `extraídos`), `ai-review.ts:342` (`símbolos`) e `:373` (`Solicitação`), que passam a ser vigiadas; `usuario`, `interpretacao`, `automatica`, `lancar` não aparecem hoje (ficam como rede de segurança). **Correção do `@po`:** as quatro também têm hoje forma acentuada nos 20 arquivos (`usuário`, `interpretação`, `automática` em `reviewed-result.ts:222-223`; `lançar` em `lab-submission.ts:52`), logo passam a ser vigiadas já; a forma **sem** acento de nenhuma das 9 aparece nos 20 arquivos (conferido por `grep -i -w`).

**Homógrafos verbais, decisão proposta caso a caso** (todos continuam na lista, **sem isenção**: falha fechada, o texto de mensagem usa o substantivo ou o adjetivo; nenhum aparece como verbo nos 20 arquivos, medido):

| Palavra | Verbo sem acento existe? | Proposta |
|---|---|---|
| `referencia` | sim (`não referencia página`) | **única com isenção, restrita à frase** (ajuste 2) |
| `evidencia` | sim (`evidenciar`, "o valor evidencia...") | manter reprovando; se um dia o verbo for preciso, isenção por frase, com teste |
| `invalida` | sim (`invalidar`, "isto invalida o laudo") | manter; é o homógrafo mais provável de aparecer; mesma regra (isenção por frase com teste quando o caso real surgir) |
| `invalido` | só 1ª pessoa (`eu invalido`), improvável | manter |
| `pagina` | sim (`paginar`), improvável | manter |
| `contem` | não é verbo correto sem acento no uso de mensagem (`contém`) | manter |
| `sequencia`, `clinica` | verbos raros (`sequenciar`, `clinicar`) | manter |

## Valor

Quem usa o `/lab` lê português correto nos alertas de revisão da IA, envio do laudo e lançamento manual, e quem consome a API lê o mesmo; a regra "texto de mensagem tem acento" passa a ser **guardada por teste** nas 12 rotas (hoje nenhuma das 38 mensagens fora de R6.4 tem asserção de texto), e a rota de redefinição de senha ganha o primeiro teste de handler. Nenhum comportamento muda: mesmos status, mesmos `code`, mesma ordem de checagens, mesmos logs e cabeçalhos.

## Comportamento esperado

1. **Regra única:** acentuar texto por texto; não muda `status`, `code`, ordem das verificações, log, cabeçalho, cookie, palavras nem pontuação. **Exceções, ambas já decididas na parte 1:** a crase (não ocorre nas rotas) e os **rótulos** passados a `requiredText`/`optionalText` (`Espécie`, `Raça`, `Endereço`), que são parte do texto final (D4 da `REL-FIX-021`). **Única mudança de palavras:** "nesta tentativa" em R6.4.
2. **Pontuação como hoje:** `Laudo inválido` segue **sem ponto** nas rotas (e `Laudo inválido.` com ponto nos módulos); `Muitas alterações de clínica em sequência. Aguarde e tente novamente.` segue com os dois pontos finais.
3. **Concordância como hoje (P-1):** `Espécie inválido`, `Raça inválido`, `Endereço inválido` (rótulo feminino com adjetivo masculino do auxiliar) ficam como estão; corrigir exige mudar a assinatura dos auxiliares (lógica) e é decisão do dono.
4. **O que não se acentua** (contrato): valores de `ESPECIES` e `STATUS` (`'suino'`, `'reptil'`, `'obito'`), o `=== 'obito'`, os `code` (`LOOKUP_FAILED`, `DEATH_WORKFLOW_UNAVAILABLE`...), os nomes de coluna dos `.select(...)`, as chaves de `assertAllowedKeys` (`'endereco'`, `'raca'`, `'especie'`), `'indisponivel'` do export, o cookie `vetdorim_recovery_verified`.
5. **Autenticação (`concluir`):** só o acento muda. Os três textos de falha de autorização (R8.3) continuam **iguais entre si** e genéricos; o `code` (que já distingue 401/403/503) não muda; nenhuma mensagem passa a depender de a conta existir ou de qual papel ela tem.
6. **Sem PII:** nenhuma mensagem passa a conter valor digitado, nome, e-mail, CPF, telefone, id ou path; as partes dinâmicas continuam só o rótulo fixo. Nenhum `console.*` novo.
7. **Texto novo:** são os da coluna "novo" das tabelas R1 a R12, letra a letra, em **NFC**.

## Critérios de Aceitação

Dados sintéticos do harness. Todos os literais esperados são escritos **à mão** no teste, nunca importados do código de produção. Testes novos com `deepEqual` do **corpo inteiro** e do status (`{ ok: false, error, code }`), nunca `match` de fragmento. "Falha antes da correção" quer dizer: o teste novo falha contra o código de `413b501` (as 12 rotas iguais às de `82c729c`).

1. **AC1 (laudos: R1 a R5):** `deepEqual` do corpo e do status, um caso por ponto e **por rota**: `review` sem UUID → 400 `{ ok: false, error: 'Laudo inválido', code: 'VALIDATION' }`; `review` com erro de leitura → 503 `Não foi possível verificar o laudo` `LOOKUP_FAILED`; laudo de outra clínica → 404 `Laudo não encontrado` `NOT_FOUND`; laudo com `status: 'pendente'` → 409 `Este laudo não está aguardando revisão` `STATE_CONFLICT`; `review/reject`: 400 `Laudo inválido`, 503 `Não foi possível verificar o laudo`, 404 `Laudo não encontrado`; `abandon`: 400 `Laudo inválido`; `status`: 400 `Laudo inválido` `VALIDATION`, 503 `Não foi possível verificar o laudo` `LOOKUP_FAILED`, 404 `Laudo não encontrado` `NOT_FOUND`; `reserve` com `pet_id` que não é UUID → 400 `Paciente inválido` `VALIDATION`. Os casos que já existem só por status (tabela "Rotas sem teste de texto") passam a comparar o corpo inteiro.
2. **AC2 (`exames-manuais`: R6):** `petId` que não é UUID → 400 `Paciente inválido` `VALIDATION` (antes de qualquer consulta); erro de leitura de `pets` → 503 `Não foi possível verificar o paciente` `LOOKUP_FAILED`; paciente de outra clínica → 404 `Paciente não encontrado` `PET_NOT_FOUND`; erro de leitura de `tutores` → 503 `{ ok: false, error: 'Não foi possível consultar o cadastro do tutor. Nada foi salvo nesta tentativa: tente salvar de novo.', code: 'LOOKUP_FAILED' }`, **igual** (`deepEqual`) ao corpo de `results-local` para o tutor (`api-handlers-laudos.test.ts:892`), com a gravação não feita e o log só com o código (como `api-handlers-lab.test.ts:924-940` hoje).
3. **AC3 (`active-clinic`: R7):** cota negada → 429 `{ ok: false, error: 'Muitas alterações de clínica em sequência. Aguarde e tente novamente.', code: 'RATE_LIMITED' }` com `Retry-After: 17`; falha inesperada (cliente do usuário que lança) → 500 `{ ok: false, error: 'Erro interno ao processar a clínica ativa', code: 'INTERNAL_ERROR' }`, com um único `console.error` cujos argumentos são o rótulo fixo da rota (`'[POST /api/lab/active-clinic]'`) e `safeErrorSummary(err)`, isto é, só `{ name }` (`api-validation.ts:232-235`; sem mensagem do erro). Ajuste do `@po`: o texto anterior dizia "argumento é só `{ name }`"; são dois argumentos.
4. **AC4 (`concluir`: R8; arquivo novo `web/tests/unit/auth-redefinir-senha-concluir.test.ts`):** handler real com o harness, sem tocar a lógica: sem cookie marcador → 403 `{ ok: false, error: 'Recuperação não autorizada', code: 'RECOVERY_NOT_AUTHORIZED' }`; cookie e `origin` de outro host → 403 `Origem não autorizada` `ORIGIN_NOT_ALLOWED`; cookie e sem sessão → 401 `{ ok: false, error: 'Não foi possível concluir a recuperação', code: 'UNAUTHENTICATED' }`; erro ao ler `profiles` → 503 mesmo texto, `AUTHORIZATION_UNAVAILABLE`; papel fora de `admin`/`vet`/`tutor` → 403 mesmo texto, `FORBIDDEN`; cliente do usuário que lança → 503 mesmo texto, `RECOVERY_COMPLETION_UNAVAILABLE`. **Em todos:** `Referrer-Policy: no-referrer`, `Cache-Control` privado (`no-store`) e `Set-Cookie` limpando `vetdorim_recovery_verified` (`Path=/auth/redefinir-senha`, `Max-Age=0`); os **três textos de R8.3 e R8.5 são idênticos entre si** (asserção explícita: nenhum depende do `code` nem da existência da conta). Caminho feliz (`vet` → 200 `redirectTo: '/lab'`; `tutor` → `/portal`) fixado sem mudança. **R8.4** (`Destino de recuperação inválido`, 500 `INVALID_RECOVERY_DESTINATION`) é coberto só pelo guardrail e pelo comparador do `@qa` (D3).
5. **AC5 (`pets` e `pets/[id]`: R9, R10):** `deepEqual` do corpo e do status, **em cada rota**: `tutor_id` que não é UUID → 400 `Tutor inválido`; espécie fora de `ESPECIES` → 400 `Espécie inválida`; `status_paciente` fora de `STATUS` → 400 `Status inválido`; `status_paciente: 'obito'` → 409 `DEATH_WORKFLOW_UNAVAILABLE` com `O registro de óbito exige fluxo clínico dedicado com confirmação transacional.` (POST, R9.5) e `O registro de óbito exige o fluxo transacional dedicado.` (PATCH, R10.7); `PATCH /api/pets/nao-uuid` → 400 `ID de paciente inválido`; rótulos, com valor que não é texto (`especie: 1`, `raca: 1`) → 400 `Espécie inválido` e `Raça inválido`; com texto vazio (`especie: '  '`) → `Espécie é obrigatório`; com 33 e 121 caracteres → `Espécie excede o limite permitido` e `Raça excede o limite permitido`. Controle de contrato: `especie: 'suino'`, `'reptil'` e `status_paciente: 'em_tratamento'` seguem **aceitos** (chamam a RPC).
6. **AC6 (`tutores` e `tutores/[id]`: R11, R12):** `POST /api/tutores`: `email: 'sem-arroba'` → 400 `Email inválido`; `estado: '1a'` → 400 `Estado inválido`; `endereco: 1` → 400 `Endereço inválido`; `endereco` com 256 caracteres → 400 `Endereço excede o limite permitido`. `PATCH /api/tutores/nao-uuid` → 400 `ID de tutor inválido`; `PATCH` com `email: 'sem-arroba'` → 400 `Email inválido` (com **E** maiúsculo, é o texto de `:138`, não o rótulo da chave) e `estado: '1a'` → `Estado inválido`. **Rótulo da chave (R12 `:119-132`), D1 decidida = A:** um teste de **contrato**, com título que diga "resíduo D1 da REL-FIX-022, rótulo da chave sem acento, sem cliente", fixa o que sai hoje nos dois textos: `PATCH` com `endereco: 1` → 400 `{ ok: false, error: 'endereco inválido', code: 'VALIDATION' }` e `endereco` com 256 caracteres → 400 `endereco excede o limite permitido` (com `e` minúsculo e sem acento), para o resíduo ficar registrado e não mudar sem ninguém ver. Nenhuma linha de `:119-132` muda.
7. **AC7 (nada mais muda):** nenhum `status`, `code`, ordem de verificação, log (`console.*`), evento de segurança, cabeçalho (`Retry-After`, `Cache-Control`, `Referrer-Policy`), cookie, cota ou escrita muda. Prova: (a) o `git diff` das 12 rotas contém **apenas** troca de texto de literal de mensagem ou de rótulo (nenhuma linha de lógica; o `@qa` confere linha a linha e com comparador de NFD: cada linha nova sem diacríticos é igual à antiga, exceto R6.4, que só acrescenta `nesta tentativa`); (b) os testes existentes que conferem status, `code` e logs passam **sem edição**, fora das linhas da tabela "Dependências"; (c) os valores de enum, chaves e `code` do ponto 4 de "Comportamento esperado" seguem iguais; (d) nenhuma mensagem ecoa valor digitado (um valor sentinela em `email`, `endereco`, `especie` não aparece no corpo).
8. **AC8 (guardrail estendido):** o arquivo `mensagens-de-erro-com-acento.test.ts` passa a (a) listar os **20** arquivos (`assert.equal(ARQUIVOS.length, 20)`; falha se algum não existir); (b) ignorar o primeiro argumento de `.select(...)` por AST (ajuste 1; D4: só quando o pai é `CallExpression` cujo `expression` é `PropertyAccessExpression` de nome `select`, o nó é `arguments[0]` e é `StringLiteral` ou `NoSubstitutionTemplateLiteral`), com teste do detector: **passa** `supabase.from('pets').select('id, nome, especie, raca')`; **reprovam** `foo('Nao autenticado')`, `select('Nao autenticado')` (função solta, não método), `x.select('a').y('Nao autenticado')`, `x.select('id', 'Nao autenticado')` (segundo argumento) e `` x.select(`Nao ${a} autenticado`) `` (template com substituição); (c) reprovar `referencia` **sempre**, removendo antes só a frase `não referencia` seguida de ` página` (ajuste 2), com teste do detector que **reprova** `Valor não referencia válida`, `Faixa de referencia 1 inválida`, `Selecione: nao referencia`, `Lançamento manual nao referencia pagina de PDF` e `Lançamento manual não referencia páginas` (a isenção exige a palavra `página` inteira) e **aceita** `Lançamento manual não referencia página de PDF` e `NÃO referencia página` (caixa); o comentário do guardrail troca o texto da isenção antiga (`:31-34`) pela regra nova e declara o limite (o substantivo na frase exata `não referencia página` passa); (d) incluir as palavras novas do ajuste 3, com teste do detector que reprova uma amostra de cada (`Solicitacao`, `formulario`, `usuarios`) e aceita as acentuadas; (e) manter a regra (d) original (espaço ou maiúscula Unicode), o cabeçalho exato, só `node:*` e `typescript`, NFC e o **controle positivo por arquivo** (cada um dos 20 tem ao menos uma mensagem acentuada). **Falha antes da correção:** 41 trechos em 12 arquivos (mais nenhum nos 8 de `src/lib`). **Limite declarado:** só protege os 20 arquivos; a chave `'endereco'` de `tutores/[id]:119-132`, comentário e texto montado de variável não são pegos.
9. **AC9 (testes consumidores):** as 8 linhas e o título da tabela "Dependências" passam a usar o texto novo, escrito à mão; nenhuma asserção é removida ou afrouxada; os textos de entrada fingida (tipo B) seguem provando "decide só pelo `code`" (cada laço já usa dois textos de servidor); `lancamento-manual-mensagem-erro.test.ts:221` **não muda**. Nenhum teste importa ou lê literal de produção (`grep` do `@qa` por import de mensagem).
10. **AC10 (falha antes, passa depois):** o `@dev` registra no Dev Agent Record a saída dos testes dos AC1 a AC6, AC8 e AC9 **falhando** contra `413b501` e **passando** depois, e a saída do AC7 (b) verde nos dois momentos.
11. **AC11 (gate):** da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes, com o piso de `web/tests/coverage-floor.json` respeitado ("Piso de cobertura: OK."; `src/app/api/**` não pode ficar abaixo de 91/84/94, `src/lib/**` abaixo de 93/92/92; linha de base da B-59: `src/lib/**` 94,29/93,94/94,13 e `src/app/api/**` 92,45/87,22/95,12; a rota `concluir` está em `src/app/auth`, fora dos dois escopos). `npm run check:migrations` segue verde (sem migration).
12. **AC12 (mutações):** cada mutação da tabela abaixo derruba ao menos um teste; sobrevivente vira teste novo ou é declarada equivalente com o motivo.

## Mutações que `@dev` e `@qa` devem matar (AC12)

| # | Mutação | Teste que deve cair |
|---|---|---|
| M1 | Desacentuar de novo, **um por um**, cada um dos 42 pontos, inclusive **cada cópia** do mesmo texto na sua rota (`Laudo inválido` em `review`, `reject`, `abandon`, `status`; `Não foi possível verificar o laudo` em `review`, `reject`, `status`; `Laudo não encontrado` em 3; `Paciente inválido` em `reserve` e `exames-manuais`; `Tutor inválido`, `Espécie inválida`, `Status inválido` em `pets` e `pets/[id]`; `Email inválido`, `Estado inválido` em `tutores` e `tutores/[id]`; os rótulos `Espécie` e `Raça` nas duas rotas de pet; as duas cópias de `Não foi possível concluir a recuperação`) | AC1 a AC6 (cada rota tem o seu); R8.4 só o guardrail (AC8) |
| M2 | **Acento parcial:** `Não foi possivel verificar o laudo`; `Este laudo não esta aguardando revisão`; `Muitas alterações de clinica em sequência`; `O registro de óbito exige fluxo clinico dedicado com confirmação transacional` | AC1, AC3, AC5 (texto inteiro) |
| M3 | Trocar o `status` de um ponto tocado (400 vira 422 em R1.1; 404 vira 400 em R1.3; 409 vira 400 em R1.4; 503 vira 500 em R6.4; 429 vira 503 em R7.1; 403 vira 401 em R8.1; 500 vira 503 em R7.2) | AC1 a AC4 |
| M4 | Trocar o `code` (`LOOKUP_FAILED` vira `NOT_FOUND`; `PET_NOT_FOUND` vira `NOT_FOUND`; `RECOVERY_NOT_AUTHORIZED` vira `FORBIDDEN`; `ORIGIN_NOT_ALLOWED` vira `RECOVERY_NOT_AUTHORIZED`; `DEATH_WORKFLOW_UNAVAILABLE` vira `STATE_CONFLICT`) | AC1 a AC5 |
| M5 | Mudar uma palavra além do acento (`consultar` vira `buscar`; `nesta tentativa` vira `nesta operação` ou some; `Aguarde` vira `Espere`; `verificar` vira `consultar`) | AC1 a AC4 (texto inteiro) |
| M6 | Mexer na pontuação (pôr ponto em `Laudo inválido`; tirar o ponto final de `Aguarde e tente novamente.`; tirar o ponto de `... fluxo transacional dedicado.`) | AC1, AC3, AC5 |
| M7 | Reordenar verificações: em `concluir`, origem antes do cookie marcador; `authorizeServerRoles` antes da checagem de origem; em `pets` POST, `status === 'obito'` antes da espécie (`:79` e `:80`) ou `STATUS.has` antes de `obito`; em `pets/[id]`, `ESPECIES.has` antes de `requiredText`; em `exames-manuais`, ler o tutor antes do paciente | AC4, AC5 (casos com dois erros ao mesmo tempo, como espécie inválida e `obito`) e AC7 (b) |
| M8 | Acentuar contrato por engano: `'suino'` vira `'suíno'`, `'reptil'` vira `'réptil'` em `ESPECIES`; `'obito'` vira `'óbito'` em `STATUS` ou na comparação; `code` com acento; `'Endereco'` virar chave acentuada em `assertAllowedKeys` (`'endereço'`) | AC5 (espécies e status aceitos), AC6, AC7 (c); o guardrail **não** reprova (minúsculas sem espaço) |
| M9 | Ecoar o valor digitado (`${field} inválido: ${valor}` em `Email inválido`; `Estado inválido (${estado})`) | AC7 (d) |
| M10 | `concluir`: o texto de R8.3 passa a depender de `authorization.code` (por exemplo `Conta não encontrada` no 401); trocar um dos três textos; ou deixar de limpar o cookie / tirar `Referrer-Policy` em um ramo | AC4 (os três textos iguais; cabeçalhos e cookie em todos os ramos) |
| M11 | `.select(...)` com o texto de mensagem sem acento, e a regra do `.select` ampliada para **qualquer** chamada (todo literal passado a uma função seria ignorado) | AC8 (b) (o teste do detector exige que `foo('Nao autenticado')` reprove) |
| M12 | Guardrail: isenção do verbo volta a ser o `(?<!n[aã]o )referencia` ou a sugerida pelo gate `(?<!n[aã]o )referencia(?! p[aá]gina)`; ou a frase isenta passa a aceitar qualquer palavra depois | AC8 (c) (`Valor não referencia válida` reprova) |
| M13 | Guardrail: lista de arquivos volta a 8, perde um dos 12, ou um arquivo é renomeado/esvaziado | AC8 (a), (e) (existência e controle positivo) |
| M14 | Guardrail: palavra nova removida da lista (`solicitacao`, `formulario`) ou regra (d) removida (todo literal varrido, reprovaria `'obito'`, `'especie'`, chaves) | AC8 (d); o teste do detector exige que chave e token passem |
| M15 | Letra acentuada em forma decomposta (`a` + U+0303) em um texto de rota | AC8 (e) (NFC) |
| M16 | Acentuar só no teste: texto novo no teste, código sem mudança; ou o teste passa a importar/ler o texto de produção | AC10 (vermelho registrado); o `@qa` confere por `grep` |
| M17 | Rótulo da chave de `tutores/[id]` (D1): com a opção A, trocar `field` por `'Endereço'` ou acentuar a chave; com B1, desfazer a troca | AC6 |
| M18 | `INTERNAL_ERROR` de `active-clinic`: devolver `error.message` em vez do texto fixo (vazar detalhe) ou logar o erro inteiro | AC3 (corpo e argumento do `console.error`) |

Mutantes equivalentes, se houver, são declarados com o motivo.

## Tarefas

- [x] 1. Reproduzir o vermelho: escrever à mão os testes dos AC1 a AC6, AC8 e AC9 com os textos novos (arquivo novo `web/tests/unit/mensagens-de-erro-das-rotas.test.ts` para AC1 a AC3, AC5, AC6; `auth-redefinir-senha-concluir.test.ts` para AC4); rodar contra `413b501` e guardar a saída (AC10).
- [x] 2. Rotas de laudo: `review`, `review/reject`, `abandon`, `status`, `reserve`: trocar só os literais de R1 a R5 (AC1).
- [x] 3. `exames-manuais` e `active-clinic`: R6 (com "nesta tentativa") e R7 (AC2, AC3).
- [x] 4. `auth/redefinir-senha/concluir`: R8 (AC4).
- [x] 5. `pets`, `pets/[id]`, `tutores`, `tutores/[id]`: R9 a R12 e o rótulo de D1 (AC5, AC6).
- [x] 6. Atualizar os testes consumidores (AC9): `api-handlers-lab.test.ts:933`, `lancamento-manual-mensagem-erro.test.ts:81`, `:86`, `:113`, `:144`, `:153` e título `:142`, `frontend-safety.test.ts:1146`, `:1164`.
- [x] 7. Guardrail: lista de 20, regra do `.select`, isenção do verbo por frase, palavras novas e testes do detector (AC8); conferir que passa só depois das tarefas 2 a 5.
- [x] 8. Rodar, da raiz, `npm run lint`, `npm run typecheck`, `npm test`, `npm run check:migrations`; registrar contagem de testes e cobertura antes e depois (AC11).
- [x] 9. Preparar para o `@qa` as mutações M1 a M18 (comando e diff de cada uma), rodar e registrar (AC12).
- [x] 10. `git diff --name-only`, File List, Dev Agent Record, Change Log (AC7).

## Riscos

1. **Rota de autenticação (`concluir`).** É a única que não é de dado clínico e a única de autenticação. O risco é uma mensagem passar a revelar se uma conta existe ou qual papel ela tem. Conferido: a rota **não recebe e-mail nem identificador**; o texto de R8.3 é o mesmo para 401, 403 e 503 e o `code` (que já distingue os três hoje) não muda; só o acento muda. AC4 prova a igualdade dos textos e AC7 (a), M10 matam a regressão.
2. **R8.4 sem teste de execução (D3).** O ramo é inalcançável com papel válido; fica protegido só pelo guardrail e pelo comparador do `@qa`. Risco baixo: o texto é uma frase curta e o guardrail reprova qualquer volta sem acento.
3. **Mensagem de duas origens no mesmo alerta, até agora.** Depois desta story, `Espécie é obrigatório` (rótulo da rota + frase do módulo, já acentuada pela B-59) fica inteiro com acento. Resta só a concordância de gênero (`Espécie inválido`), pendência P-1.
4. **Cópia faltando.** 26 textos em 42 pontos: quem acentua um texto e esquece uma cópia não quebra nada se o teste for de outra rota. Por isso AC1 a AC6 exigem caso **por rota** e M1 desacentua cópia por cópia.
5. **Guardrail:** falso positivo (`.select`) e furo do verbo corrigidos aqui; continuam os limites declarados da `REL-FIX-021` (D8).
6. **Conflito com a B-59.** `frontend-safety.test.ts` e `lancamento-manual-mensagem-erro.test.ts:113` são tocados pelas duas. Se a B-59 for mesclada primeiro (ordem decidida), o rebase é de linhas diferentes; se não for, a B-63 não pode ser aberta (o guardrail estende o arquivo da B-59).
7. **E2E fora do gate local.** Nenhum E2E é editado por esta story (nenhum fixa o texto das rotas), mas o CI do PR roda `public-flows.spec.ts:79-92` (só `code` e cabeçalhos de `concluir`): deve seguir verde. Condição de CI do PR, como na `REL-FIX-021`.

## Decisões abertas para o @po (propostas do `@sm`; decididas em "Decisões do @po")

- **D1 — Rótulo da chave em `tutores/[id]/route.ts:119-132`** (`endereco inválido`). Opções A/B1/B2 na seção própria. **Recomendação: A** (deixar, registrar e fixar o texto de hoje por teste de contrato), porque a rota não tem cliente, B1 abre exceção ao "só literal" e B2 muda palavras (caixa). Se o `@po` escolher B1, o diff de lógica é uma expressão (`field === 'endereco' ? 'endereço' : field`) e o AC7 (a) ganha essa exceção por escrito; se escolher B2, é decisão do dono (muda 6 textos).
- **D2 — Textos de entrada fingida de R6.4** (`lancamento-manual-mensagem-erro.test.ts:86` e `:113`, terceiro texto, `Nada foi salvo: tente salvar de novo.`). **Recomendação: atualizar** para `Nada foi salvo nesta tentativa: tente salvar de novo.` (é o texto novo da rota; a prova "decide só pelo `code`" não muda). Se o `@po` preferir deixar, esses dois ficam como estão (já acentuados) e `:153`, `:933`, `:1146`, `:1164` mudam mesmo assim.
- **D3 — R8.4 sem teste de execução.** O ramo `Destino de recuperação inválido` só roda se `roleHome` devolver destino fora de `/lab` e `/portal`, o que o código atual impede; testá-lo exigiria trocar `roleHome` no teste (mock de módulo que o runner não habilita, ou fake novo no hook compartilhado, que afetaria outros testes) ou mexer na lógica. **Recomendação: aceitar** cobertura só por guardrail e comparador do `@qa`, e declarar o resíduo no gate.
- **D4 — Falso positivo do guardrail (`.select`).** **Recomendação:** ignorar o primeiro argumento de `.select(...)` por AST (ajuste 1), sem lista de exceções. Alternativa: ignorar literais que parecem lista de colunas (`/^[a-z_]\w*(, [a-z_]\w*)*$/`), que por forma deixaria passar uma mensagem em minúsculas separada por vírgulas (`nao, obrigatorio`); preferi a regra por AST por ser exata.
- **D5 — Como fechar TEST-RF21-01.** **Recomendação:** remover só a frase `não referencia` + ` página` antes de testar (ajuste 2). A sugestão literal do gate não fecha o furo (evidência: `Valor não referencia válida` continua passando com ela); registrar isso no gate da B-63.
- **D6 — Palavras novas e homógrafos (INFO-RF21-01).** **Recomendação:** as 9 palavras novas entram; os 7 homógrafos ficam na lista sem isenção, e só `referencia` tem isenção, restrita à frase (tabela no guardrail). Se o `@po` quiser isenção também para `invalida` (verbo `invalidar`), é por frase e com teste, quando o caso real aparecer.
- **D7 — Estimativa: 0,6 d** (plano: 0,5 d). Razão: arquivo de teste novo para `concluir` com 7 cenários e cabeçalhos; testes de texto em 11 rotas (um caso por ponto e por cópia, 41 dos 42 pontos mais os casos de rótulo e de contrato); três ajustes do guardrail com testes do detector; M1 a M18. O `@po` ajusta a linha B-63 do plano (0,5 d → 0,6 d) ou mantém 0,5 d e aceita menos casos por cópia.
- **D8 — Nada da varredura entra além dos 42.** `export:173`, enums, cron e comentários ficam de fora (tabela "Varredura própria"); o único achado de rótulo é D1. Confirmar.

## Validação do @po (Pax, 2026-12-07, worktree `wt-b63`, branch `local/b63` em `f003a4b`, árvore `web/src/app` igual a `82c729c`)

**Veredito: GO, 9/10.** Status Draft → Ready. D1 a D8 fechadas em "Decisões do @po" (abaixo). **Integridade do arquivo conferida antes de editar:** `git status --porcelain` vazio; o arquivo era igual a `git show HEAD:<caminho>`; 442 linhas, termina em LF, sem CR, nenhum título de seção repetido, nada truncado. Ajustes feitos nesta validação (todos no Change Log): AC3 (o `console.error` tem dois argumentos: rótulo da rota e `{ name }`); AC6 com D1 = A (teste de contrato dos dois textos do rótulo da chave); AC8 (b) com a forma exata da regra do `.select` e cinco casos do detector (D4); AC8 (c) com `não referencia páginas` reprovando, `NÃO referencia página` aceito e o comentário do guardrail atualizado (D5); correção factual no ajuste 3 do guardrail (as 9 palavras novas já têm forma acentuada nos 20 arquivos); "Fora de escopo" e File List com D1 = A; texto da linha B-63 para o plano. Nenhuma decisão em aberto para o `@dev`.

### Checklist de 10 pontos (`validate-next-story`)

| # | Ponto | Nota | Observação |
|---|---|---|---|
| 1 | Título e objetivo claros | 1 | Acentuar 42 pontos de mensagem em 12 rotas de `web/src/app/**` e estender o guardrail da parte 1; nada de comportamento muda |
| 2 | Descrição completa (problema, estado atual) | 1 | Os **42** pontos conferidos pelo `@po` linha a linha (lista abaixo), com status e `code`; varredura do `@sm` com o falso positivo do `.select` e o achado D1 |
| 3 | Critérios de aceite testáveis | 1 | Texto novo letra a letra por rota e por cópia, `deepEqual` do corpo e do status, vermelho antes, 18 mutações; AC3, AC6 e AC8 precisados nesta validação |
| 4 | Escopo dentro e fora definido | 1 | Dentro: 12 rotas, 3 testes consumidores, 2 arquivos de teste novos, o guardrail. Fora, com destino: B-64 (WhatsApp), P-1 (concordância), cron, export, enums, D1 (resíduo registrado) |
| 5 | Dependências mapeadas | 1 | B-59 na base (`413b501`, gate PASS); conflito de linhas com a B-59 nomeado; `origin/main` (`1c67568`) difere de `82c729c` só em `coverage-floor.test.ts` e no script (`git diff --stat 82c729c origin/main -- web/src/app web/tests/unit`), nada desta story; `results-local` (B-58) não é tocada |
| 6 | Estimativa compatível | 1 | 0,6 d aceita (D7): cerca de 50 casos novos, arquivo de handler novo para `concluir`, três ajustes do guardrail com testes do detector, M1 a M18; a parte 1 levou 0,75 d para 76 pontos |
| 7 | Valor claro | 1 | Português correto nos alertas da revisão da IA, do envio do laudo e do lançamento manual; a regra passa a ser guardada por teste nas 12 rotas; primeiro teste de handler da rota de redefinição de senha |
| 8 | Riscos documentados | 1 | 7 riscos com tratamento; o `@po` acrescentou o rebase em caso de merge por squash da B-59 (abaixo) |
| 9 | Critério de pronto | 1 | AC10 (vermelho e verde registrados), AC11 (gate e piso), AC12 (M1 a M18) |
| 10 | Alinhamento com plano e com o código | 0 | A linha B-63 do gate diz 0,5 d, "acentuar exige mapa de rótulos" e propõe uma regex para o TEST-RF21-01 que não fecha o furo; tudo resolvido por D1, D5, D7 e pelo texto ajustado da linha. Ponto inteiro a menos porque nenhuma tela foi vista em navegador (fica com o dono, A-09) e porque a story trazia duas imprecisões factuais (AC3, ajuste 3), já corrigidas |

Total 9.

### O que o `@po` conferiu no código (árvore `413b501`/`f003a4b`; `web/src/app` igual a `82c729c`)

- **Os 42 pontos, nos 12 arquivos, por leitura com linha (`sed -n`), não só amostra:** R1.1 a R1.4 (`review/route.ts:49`, `:85`, `:88`, `:108`), R2.1 a R2.3 (`reject/route.ts:33`, `:65`, `:68`), R3.1 (`abandon/route.ts:34`), R4.1 a R4.3 (`status/route.ts:25`, `:41`, `:45`), R5.1 (`reserve/route.ts:59`), R6.1 a R6.4 (`exames-manuais/route.ts:42`, `:78`, `:81`, `:96`), R7.1 e R7.2 (`active-clinic/route.ts:36`, `:59`), R8.1 a R8.5 (`concluir/route.ts:38`, `:46`, `:56`, `:64`, `:72`), R9.1 a R9.6 (`pets/route.ts:69`, `:70`, `:78`, `:79`, `:84`, `:90`), R10.1 a R10.7 (`pets/[id]/route.ts:41`, `:93`, `:99`, `:100`, `:104`, `:110`, `:116`), R11.1 a R11.3 (`tutores/route.ts:105`, `:109`, `:110`), R12.1 a R12.3 (`tutores/[id]/route.ts:74`, `:138`, `:139`). Texto de hoje igual ao da story em todos. **Status e `code` conferidos** na própria linha ou no auxiliar: `validationError` (`review/route.ts:31-33`, `exames-manuais/route.ts:25-27`) e `badRequest` (`reserve:22-24`, `pets:29-31`, `pets/[id]:33-35`, `tutores:55-57`, `tutores/[id]:66-68`, `active-clinic:28-30`) dão 400 `VALIDATION`; `review:85` 503 `LOOKUP_FAILED`, `:88` 404 `NOT_FOUND`, `:107-110` 409 `STATE_CONFLICT`; `reject:33` 400, `:65` 503, `:68` 404; `abandon:34` 400; `status:25`, `:41`, `:45` 400/503/404; `exames-manuais:78` 503 `LOOKUP_FAILED`, `:81` 404 `PET_NOT_FOUND`, `:95-98` 503 `LOOKUP_FAILED` com log só de `{ code }`; `active-clinic:32-41` 429 `RATE_LIMITED` com `Retry-After`, `:56-61` 500 `INTERNAL_ERROR` depois de `console.error` com `safeErrorSummary`; `pets:80-89` e `pets/[id]:112-120` 409 `DEATH_WORKFLOW_UNAVAILABLE`.
- **`concluir` inteira (76 linhas):** só os 5 literais mudam. Ordem: cookie marcador (`:35-41`), origem (`:43-49`), `authorizeServerRoles` (`:53-59`), destino (`:61-67`), sucesso (`:69`), `catch` (`:70-75`); toda resposta passa por `completionJson` (`:16-28`: `Referrer-Policy: no-referrer` e cookie expirado). A rota **não recebe e-mail nem identificador** (só cookie, cabeçalho `origin` e a sessão). R8.3 usa o **mesmo** texto para os três `code` de `authorizeServerRoles` (`server-authorization.ts:55-97`: 401 `UNAUTHENTICATED` sem sessão, 503 `AUTHORIZATION_UNAVAILABLE` se `profiles` falha, 403 `FORBIDDEN` se o papel não é `admin`/`vet`/`tutor`), e R8.5 repete esse texto; o `code` já distingue os casos hoje e não muda; nenhum caso fala de conta existente ou de papel. O cliente (`ResetForm.tsx:108-118`) só lê `redirectTo` quando `ok`; o texto de erro nunca é lido. **D3 conferida:** `parseAppRole` (`route-authorization.ts:89-91`) só devolve `admin`/`vet`/`tutor`, `authorizeServerRoles` só dá `ok` com um deles, `roleHome` (`:83-87`) devolve `/portal` ou `/lab` para esses três, e `RECOVERY_DESTINATIONS` é `['/lab', '/portal']` (`auth-recovery.ts:4`, `:29-32`): R8.4 é inalcançável sem mudar `roleHome` ou a lista.
- **Testes que fixam o texto hoje:** `api-handlers-lab.test.ts:933`; `lancamento-manual-mensagem-erro.test.ts:81`, `:86`, `:113` (terceiro texto), `:142` (título), `:144`, `:153`; `frontend-safety.test.ts:1146`, `:1164`. Todas conferem. `grep` dos textos antigos em `web/tests` (unit e e2e): nenhum outro; `:221` (`Servico indisponivel`) é corpo de proxy sem `code` e fica; `api-handlers-cron.test.ts:323-324` é do cron (fora). `grep INTERNAL_ERROR web/tests`: vazio (R7.2 sem teste hoje, confirmado).
- **Nenhum cliente decide pelo texto:** `grep` em `web/src` por `.includes(`/`.startsWith(`/`.match(` e `===`/`!==` sobre `error`/`message`: só `LoginForm.tsx:135` e `RecoverForm.tsx:66` (Supabase Auth), `laudo-reanalysis.ts:221` (texto da Edge Function), `tenant-write-rpc.ts:64`, `:77` (token do banco). As telas só mostram: `AiResultReview.tsx:72`, `:77`, `:101`, `:106`, `LaudoUploader.tsx:383-389`, `ManualExamForm.tsx:191-195` com `isMutationOutcomeAmbiguous` (`client-mutation.ts:100-107`, status 500 ou mais é ambíguo). Afirmação **confirmada**.
- **R6.4:** comparação por script (bytes, NFC) entre `exames-manuais/route.ts:96`, `results-local/route.ts:138` e o texto novo da story: o novo é **idêntico** ao irmão (também em `origin/main` `1c67568`), e o irmão sem ` nesta tentativa` é igual ao texto de hoje; é a única mudança de palavras.
- **D1:** `tutores/[id]/route.ts:119-140` lido; `optionalText(body[field], field, maxLength)` (`:132`) com `optionalText` em `api-validation.ts:194-204`. Clientes: `grep "api/tutores"` fora de `src/app/api` só acha `TutorForm.tsx:80` (POST); o único `method: 'PATCH'` de `web/src` é `TutorPetActions.tsx:173`, para `/api/pets/${pet.id}`. A PATCH de tutor **não tem cliente**.
- **D4, D5, D6:** os `.select('...')` com espaço nas 12 rotas são `review:78`, `reject:58`, `status:34`, `exames-manuais:71`, `active-clinic:90`, `:119`; só `exames-manuais:71` tem palavra da lista (`especie`, `raca`). Regexes executadas por script (`node`): com a de hoje e com a sugerida pelo gate, `Valor não referencia válida` passa; com a remoção da frase, reprova, e `Lançamento manual não referencia página de PDF` passa. `grep -i -w` dos 7 homógrafos nos 20 arquivos: só os próprios defeitos (adjetivo/substantivo sem acento nas mensagens), dois comentários (`api-validation.ts:223`, `abandon/route.ts:28`) e a chave de propriedade `pagina:` (`reviewed-result.ts:259`, ignorada pelo detector); **nenhum uso como verbo**.
- **D8:** `lab/export/route.ts:167-173` produz `status_ref` com `baixo`/`alto`/`normal`/`indisponivel`; a rota só gera CSV ou XLSX (`:58-67`, `:223`, `:240`), e os dois passam o valor por `STATUS_LABELS` (`export-csv.ts:44`, `export-xlsx.ts:59`), que mapeia `indisponivel` para `—` (`export-format.ts:84`); `lab-export-output.test.ts:295` fixa o mapa e `:208` usa o valor como entrada. A palavra **nunca aparece** no arquivo exportado: é contrato de dado, não texto visível. Sem B-68.
- **Piso de cobertura:** `web/tests/coverage-floor.json` só tem os escopos `src/lib/**` e `src/app/api/**`; `src/app/auth` não está em nenhum. O teste novo de `concluir` não muda nenhum número do piso (o piso não muda nesta story); ele só pode **subir** a medida de `src/lib/**` (exercita `auth-recovery.ts`, `server-authorization.ts`, `route-authorization.ts`), e os casos novos de `src/app/api/**` (por exemplo o ramo `INTERNAL_ERROR` de `active-clinic`) só sobem a medida de lá.

**Não conferido pelo `@po`:** nenhuma tela em navegador; `lint`, `typecheck` e `npm test` não rodados (validação só de leitura e scripts descartáveis em `/tmp/claude-0/s/414586641564/scratchpad/`); o probe de `concluir` do `@sm` não foi refeito (conferi só que `setupClinical` está em `route-test-harness.ts:200`, `setCookies` usa `getSetCookie()` em `:313-315`, o duble lança sem `__routeTestUserClient` em `fake-supabase-server.ts:2-3` e o hook mapeia `next/server` em `route-module-hooks.mjs:22`).

## Decisões do @po (2026-12-07)

- **D1 — A.** Deixar `tutores/[id]/route.ts:119-132` como está, registrar o resíduo e fixá-lo por teste de contrato (AC6, os dois textos). Razões: a PATCH de tutor não tem cliente em `web/src` (conferido); B1 põe uma expressão de lógica numa story cujo AC7 (a) é "só literal" e acentuaria só um de seis rótulos que estão todos fora do padrão (minúsculos: `cpf inválido`, `cidade inválido`), deixando o contrato tão inconsistente quanto antes; B2 muda palavras e caixa (decisão do dono). O conserto certo é o mapa de rótulos, que é o mesmo trabalho da pendência P-1 (rótulos e concordância). **Onde fica anotado:** na própria linha B-63 (texto abaixo, "Resíduo aceito") e no gate da B-63; se o dono abrir linha para a P-1, o resíduo vai junto dela (não ganha linha própria).
- **D2 — Atualizar** `lancamento-manual-mensagem-erro.test.ts:86` e o terceiro texto de `:113` para `Nada foi salvo nesta tentativa: tente salvar de novo.`. Razão: são entradas fingidas que imitam o servidor; com a rota mudada, deixá-las com o texto velho faria o teste descrever uma resposta que não existe mais. A prova "decide só pelo `code`" não muda (cada laço já usa textos diferentes). Mesma linha do D6 da `REL-FIX-021`.
- **D3 — Aceitar R8.4 sem teste de execução.** Conferido que é inalcançável (ver acima). Testá-lo exigiria trocar `roleHome` (mock de módulo ou fake novo no hook compartilhado) ou mexer na lógica, as duas coisas piores que o resíduo. Coberto pelo guardrail (reprova qualquer volta sem acento em `concluir`) e pelo comparador de NFD do `@qa` (AC7 (a)); o gate da B-63 declara o resíduo.
- **D4 — Regra por AST, estreita.** Ignorar só o **primeiro** argumento de uma chamada de **método** chamado `select` (`x.select(...)`), e só se for literal sem substituição (`StringLiteral` ou `NoSubstitutionTemplateLiteral`). Sem lista de exceções por arquivo (D8 da `REL-FIX-021`). O furo que a isenção abre: uma mensagem passada como primeiro argumento a um método `select` passaria; nas 20 listas o único `select` é o do Supabase (lista de colunas), e mensagem nunca vai ali; declarado como limite. A alternativa por forma (`/^[a-z_]\w*(, [a-z_]\w*)*$/`) é recusada: isentaria mensagem minúscula separada por vírgula em qualquer posição. Teste do detector obrigatório com os cinco casos do AC8 (b) (função solta, outro método encadeado, segundo argumento e template com substituição **reprovam**).
- **D5 — Fechar TEST-RF21-01 pela remoção da frase.** Tirar `(?<!n[aã]o )` da lista (`referencia` reprova sempre) e, antes de testar cada trecho, remover só `não referencia` seguido de ` página` (`/\bnão referencia(?= página\b)/giu` → `não`). Razão: o `@sm` mediu e o `@po` refez por execução que a regex do gate (`(?<!n[aã]o )referencia(?! p[aá]gina)`) deixa passar `Valor não referencia válida` (as duas condições funcionam como "ou"). Teste do detector com os dois lados (AC8 (c)). O gate da B-63 registra que a recomendação do gate anterior foi trocada e por quê.
- **D6 — As 9 palavras entram; os 7 homógrafos ficam sem isenção (falha fechada).** Conferido que nenhum dos 20 arquivos usa hoje essas formas como verbo. Isenção nova, se um dia for precisa, é por frase e com teste (como D5), nunca por olhar atrás.
- **D7 — 0,6 d.** O plano diz 0,5 d; a story acrescenta o arquivo de handler de `concluir` (7 cenários com cabeçalhos e cookie), testes por cópia em 11 rotas, os três ajustes do guardrail com testes do detector e M1 a M18. A linha B-63 ajustada leva 0,6 d.
- **D8 — Confirmado: nada além dos 42.** `lab/export/route.ts:173` (`'indisponivel'`) é contrato de dado: nunca aparece no CSV nem no XLSX (vira `—`); enums, chaves, `code`, nomes de coluna, cron e comentários ficam como estão. **Sem linha B-68.**

### Pendências registradas (não ampliam esta story)

- **Resíduo D1** (rótulo da chave na PATCH de tutor): anotado na linha B-63; vai com a P-1 se o dono abrir linha para ela.
- **P-1** (concordância dos auxiliares de validação, da `REL-FIX-021`) segue com o dono; esta story acrescenta a ela `Espécie inválido`, `Raça inválido`, `Endereço inválido` (rótulos das rotas, agora acentuados).

### Perguntas para o dono

1. **(não bloqueante)** Aceita o resíduo D1 (`endereco inválido` na PATCH de tutor, sem cliente, fixado por teste de contrato) até a P-1? Se quiser o conserto antes, é a opção B2 (mapa de rótulos, muda caixa de 6 textos) e pede linha própria; o orquestrador dá o próximo número livre.
2. **(não bloqueante)** A pergunta 1 da `REL-FIX-021` (a P-1 vira linha do plano?) continua aberta e agora carrega também o D1.

### Texto proposto para o plano (o orquestrador cola; o `@po` não edita o plano)

**Linha B-63** (substitui o texto de `closure_proposals.b_63` do gate da `REL-FIX-021`; vai depois da B-62, ou logo depois da última B-6x):

| B-63 | Mensagens sem acento nas rotas (`web/src/app/**`), **parte 2 da B-59** (story `REL-FIX-022`, GO 9/10 do `@po`; a parte 1, os módulos compartilhados de `web/src/lib/**`, é a `REL-FIX-021`). 42 pontos em 12 arquivos, reconferidos pelo `@sm` e pelo `@po` em `413b501` (rotas iguais às de `82c729c`): `laudos/[id]/review` (`:49`, `:85`, `:88`, `:108`), `review/reject` (`:33`, `:65`, `:68`), `abandon` (`:34`), `status` (`:25`, `:41`, `:45`), `laudos/reserve` (`:59`), `lab/pacientes/[petId]/exames-manuais` (`:42`, `:78`, `:81` e o tutor sem "nesta tentativa" em `:96`), `lab/active-clinic` (`:36`, `:59`), `auth/redefinir-senha/concluir` (`:38`, `:46`, `:56`, `:64`, `:72`), `pets` (`:69`, `:70`, `:78`, `:79`, `:84`, `:90`), `pets/[id]` (`:41`, `:93`, `:99`, `:100`, `:104`, `:110`, `:116`), `tutores` (`:105`, `:109`, `:110`) e `tutores/[id]` (`:74`, `:138`, `:139`). Acentuar texto por texto, sem mudar status, `code`, ordem, log, cabeçalho, cookie, palavras nem pontuação (`Laudo inválido` segue sem ponto nas rotas; rótulos `Espécie`, `Raça`, `Endereço` acentuados com o gênero como hoje, pendência P-1), e alinhar "nesta tentativa" no tutor do lançamento manual, igual ao texto irmão de `results-local/route.ts:138` (e os literais de `web/tests/unit/frontend-safety.test.ts:1146`, `:1164` e `lancamento-manual-mensagem-erro.test.ts:86`, `:113`). Na rota de autenticação `concluir` só o acento muda: o mesmo texto genérico para 401, 403 e 503, e nenhum texto passa a depender de a conta existir ou do papel. Resíduo aceito (D1): o rótulo que vem da chave em `tutores/[id]/route.ts:119-132` segue `endereco inválido` e `endereco excede o limite permitido` (PATCH sem cliente em `web/src`; acentuar exige lógica), fixado por teste de contrato e corrigido junto da P-1 se o dono a abrir. O guardrail da `REL-FIX-021` (`web/tests/unit/guardrails/mensagens-de-erro-com-acento.test.ts`) passa a listar também os 12 arquivos (um só guardrail, 20 arquivos) e recebe: o primeiro argumento literal de um método `.select(...)` ignorado por AST (falso positivo da lista de colunas de `exames-manuais/route.ts:71`); TEST-RF21-01 fechado tirando o olhar atrás da lista (`referencia` reprova sempre) e removendo antes do teste só a frase "não referencia" seguida de " página" (a regex sugerida no gate não fecha o furo); as palavras novas `usuario`, `interpretacao`, `automatica`, `solicitacao`, `formulario`, `lancar`, `lancados`, `extraidos`, `simbolos`; os homógrafos verbais (`evidencia`, `sequencia`, `pagina`, `contem`, `clinica`, `invalida`, `invalido`) ficam na lista sem isenção, falha fechada (INFO-RF21-01). Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-59 (rebase depois do merge dela: `frontend-safety.test.ts` e `lancamento-manual-mensagem-erro.test.ts:113` são tocados pelas duas) | 0,6 d | Nenhum `status` ou `code` muda; texto de cada ponto fixado por igualdade do corpo inteiro, em cada rota e em cada cópia, inclusive os que hoje fixam o texto (`api-handlers-lab.test.ts:933`, `lancamento-manual-mensagem-erro.test.ts:81`, `:86`, `:113`, `:144`, `:153`, `frontend-safety.test.ts:1146`, `:1164`); teste de handler novo para `concluir` (seis falhas e o caminho feliz, com `Referrer-Policy`, `Cache-Control` e o cookie marcador limpo em todas; `Destino de recuperação inválido`, ramo inalcançável com papel válido, só pelo guardrail); guardrail com os 20 arquivos verde e teste do detector reprovando "Valor não referencia válida" e aceitando "Lançamento manual não referencia página de PDF"; `lint`, `typecheck` e `test` verdes com o piso de cobertura |

**B-68:** não há (D8).

### Riscos julgados pelo `@po`

- **Rota de autenticação (`concluir`):** aceito. Conferido que só os 5 literais mudam, que a rota não recebe identificador de conta e que o texto genérico é o mesmo para 401, 403 e 503 (o `code`, que já distingue, não muda). AC4 exige a igualdade dos três textos e os cabeçalhos e o cookie em todos os ramos; M10 mata a regressão; o `@qa` confere `concluir` linha a linha.
- **Teste de handler novo para `concluir`:** aceito, usando só o suporte existente (`route-module-hooks.mjs`, `setupClinical`, `setCookies`), sem tocar a lógica nem o hook compartilhado. Não muda número do piso (`src/app/auth` fora dos escopos de `coverage-floor.json`; o arquivo não é editado); a medida de `src/lib/**` e `src/app/api/**` só pode subir. Se `await import('next/server')` não carregar `NextRequest` no runner (não executado pelo `@sm` nem pelo `@po`), o `@dev` usa o mesmo caminho que o hook resolve (`next/server.js`) e registra no Dev Agent Record; não é desvio.
- **26 textos em 42 pontos:** aceito com AC1 a AC6 por rota e M1 cópia a cópia (inclusive as duas cópias de `concluir`). O `@qa` confere no comparador que cada uma das 42 linhas mudou.
- **Dependência da B-59:** a B-63 parte de `local/b59` (`413b501`). Se a B-59 entrar no `main` por **squash**, o rebase da B-63 precisa ser `git rebase --onto origin/main 413b501` (senão reaplica os commits da B-59 e conflita em `frontend-safety.test.ts`, `lancamento-manual-mensagem-erro.test.ts:113` e no guardrail); se entrar por merge comum, o rebase direto basta. Isso é do `@devops`; a B-63 não abre PR antes do merge da B-59.
- **Invariante 7 (sem PII):** conferido. As partes dinâmicas dos 42 pontos são só os rótulos fixos (`'Especie'`, `'Raca'`, `'Endereco'`, a chave `field`); nenhum valor digitado, id, e-mail ou path entra em mensagem; o único `console.*` tocado nos testes (`active-clinic`, R7.2) loga só `{ name }`; o log de R6.4 leva só `{ code }`. AC7 (d), M9 e M18 guardam isso.

## Dev Notes conferidas no código

1. **Padrão dos testes de rota:** `register('./support/route-module-hooks.mjs', import.meta.url)` e as funções de `tests/unit/support/route-test-harness.ts`: `setupClinical`, `jsonRequest`, `getRequest`, `idParams`, `petIdParams`, `readJson`, `assertNothingWritten`, `assertNoInternalDetail`, `assertLogsClean`, `IDS`, `sentinelError`, `resetRouteTestState`/`restoreRouteTestState` (como `mensagens-de-erro-compartilhadas.test.ts:44-58` da B-59). O runner usa `--experimental-strip-types` (`scripts/run-unit-tests.mjs`): sem enum nem parâmetro de propriedade.
2. **Linhas de tabelas e rows que o harness já monta:** em `api-handlers-laudos.test.ts` (`reviewInput`, `rejectInput`, `abandonInput`, `reserveInput`, `reviewLaudo`, `statusRow`; locais ao arquivo, **não exportados**: o `@dev` copia o que precisa para o arquivo novo ou os reutiliza no próprio arquivo) e em `api-handlers-lab.test.ts` (`setupManual`, `manualBody`, `postManual`, `selectClinic`, `twoClinics`). `iter003-tutores-pets-routes.test.ts` tem `setup`, `tutorBody`, `petBody`, `captureTelemetry`.
3. **Como disparar cada texto** (todos já têm o caminho no teste de hoje, só falta o corpo): `Laudo inválido` = `idParams('nao-uuid')` (a rota responde 400 **antes** de `createClient`); `Não foi possível verificar o laudo` = `tableErrors: { laudos_pdf: sentinelError() }`; `Laudo não encontrado` = `laudos_pdf` da clínica B; `Este laudo não está aguardando revisão` = `reviewLaudo({ status: 'pendente' })`; `Paciente inválido` (reserve) = `{ pet_id: 'abc' }`; `Muitas alterações...` = `rateLimit: 'limited'`. `Tutor inválido` = `tutor_id: 'nao-uuid'` (texto de até 36 caracteres); `Estado inválido` = `estado: '1a'` (`'XYZ'` cairia antes em `Estado excede o limite permitido`, limite 2); `Email inválido` = `email: 'sem-arroba'`; `Espécie inválida` = `especie: 'xyz'`; `Status inválido` = `status_paciente: 'xyz'`.
4. **Ordem das validações em `pets` POST** (relevante para M7): `requiredText` de nome, tutor, espécie, `optionalText` de raça, números, status → `isUuid(tutorId)` (`:78`) → `ESPECIES.has` (`:79`) → `statusPaciente === 'obito'` (`:80`) → `STATUS.has` (`:90`).
5. **`active-clinic` 500:** o `catch` chama `handleMutationException`, que loga `console.error('[POST /api/lab/active-clinic]', safeErrorSummary(err))` (só `{ name }`). Para disparar sem tocar a lógica, `globalThis.__routeTestUserClient = undefined` antes do pedido faz o duble de `createClient` lançar (`fake-supabase-server.ts`); `iter003-tutores-pets-routes.test.ts:27` e `:76` já acessam `__routeTestUserClient` por esse caminho.
6. **`concluir`:** `request` é `NextRequest`; usar `new NextRequest(url, { method: 'POST', headers })` com `cookie: 'vetdorim_recovery_verified=1'`; ler `Set-Cookie` com `response.headers.getSetCookie()` (como `setCookies` do harness). O guardrail `rotas-e-autorizacao.test.ts:140` já classifica a rota como `auth`; **`concluir` não está em `src/app/api/**`**, logo não entra no inventário de handlers (`inventario-handlers-de-rota.test.ts`) nem no piso de cobertura, mas o teste novo vale igual.
7. **Guardrail:** reaproveitar `trechosDeMensagem`/`problemasDeAcento`/`ignorado` do arquivo existente; `ignorado` (`:55-67`) é onde entra o `.select`; o cabeçalho das duas primeiras linhas é exigido por `guardrails-sem-import.test.ts:13` e `:58-64`; só `node:*` e `typescript` (`:50-56`).
8. **Texto de rota sem acento em comentário:** não mexer (fora de escopo). Gravar em UTF-8 sem BOM, LF.

## Limites de verificação

- **Nada foi visto em navegador com sessão.** AI, UP e ME foram analisados por **leitura do código** (colunas "Tela"); nenhum foi executado. A conferência visual com sessão clínica e com cada falha provocada **fica com o dono**, no item **A-09** do plano (E2E autenticado hospedado e ativação do CI), e não bloqueia o gate. R6.2 e R6.4 **não chegam** à tela do lançamento manual (503 ambíguo); não há o que ver lá.
- **O que só roda no CI:** o E2E (`public-flows.spec.ts:79-92`, que confere `concluir` por `code` e cabeçalhos, e `api-security.spec.ts`, que não muda nesta story); nenhum E2E é editado aqui. O CI do PR confirma que eles seguem verdes.
- **"Não chega à tela" é por `grep` e leitura**, não por execução: vale para os clientes que existem hoje em `web/src`. `PATCH /api/tutores/:id` não tem cliente **hoje**.
- **A varredura de literais não acha** texto montado por concatenação, literal que atravessa linhas ou palavra que sem acento ainda é palavra válida; o guardrail herda esses limites e só vigia 20 arquivos.
- **Probe de `concluir`, detector e simulação do guardrail** foram feitos em scripts descartáveis fora do repositório; o `@dev` os refaz em teste de verdade. A forma `await import('next/server')` depois do `register` e o `NextRequest` dentro do runner do projeto **não foram executados por mim** (o probe usou o caminho absoluto de `next/server.js`).
- **`lint`, `typecheck` e `npm test`** não foram rodados neste levantamento (só leitura e scripts de varredura); a linha de base é a do gate da B-59 (1301/1301, piso OK).
- **Nenhum dado de produção, banco ou storage foi consultado** (invariante 6).

## Fora de escopo

- **B-64:** texto do WhatsApp em `LaudoUploader.tsx:40-42` (componente, não rota).
- **Concordância de gênero** dos auxiliares de validação (`Espécie inválido`, `Referência mínima 1 inválido`...): pendência **P-1** da `REL-FIX-021`, decisão do dono.
- `lab/export/route.ts:173` (`'indisponivel'`, valor de dado), cron `keep-alive` (15 pontos), `api/health/**` e rotas de auth em inglês, `blog.ts`, `supabase/service.ts`, `lab-free/storage.ts`, Edge Function `parse-laudo`, `parameter-catalog.ts` (aliases sem acento de propósito): como na `REL-FIX-021`.
- Rótulo da chave em `tutores/[id]/route.ts:119-132` (D1 decidida = A): `endereco inválido` e `endereco excede o limite permitido` na `PATCH` de tutor, sem cliente em `web/src`; resíduo registrado na linha B-63 e fixado por teste de contrato (AC6); corrige-se junto com a pendência P-1 (rótulos e concordância), se o dono a abrir.
- Mudar a pontuação para igualar `Laudo inválido` (rotas) a `Laudo inválido.` (módulos); alinhar "nesta tentativa" nos outros 503 (`Não foi possível verificar o paciente`...); corrigir o formato `email inválido` (minúsculo) da `PATCH`; qualquer mudança de comportamento.
- `TEST-RF19-01` e `TEST-RF19-02` (B-60); autorização, tenancy, RLS, migrations, `supabase/`, cron, CI, `web/tests/coverage-floor.json`, calculadoras.
- Auditar produção (nenhuma consulta a banco ou storage reais; invariante 6).

## Não conferido

- Se o `ManualExamForm`, o `AiResultReview` ou o `LaudoUploader` mostram de fato o `error` de 400/404/409 em um navegador real (só por leitura).
- Se `await import('next/server')` depois do `register` do harness carrega `NextRequest` dentro do runner do projeto (o probe usou o caminho absoluto).
- `lint`, `typecheck` e `npm test` na árvore desta branch (não rodados nesta sessão).
- Conteúdo de páginas `.tsx` de `web/src/app/**` além da lista de palavras da varredura (não li cada página).
- Se o `main` mudou desde `82c729c` nos arquivos desta story: `origin/main` desta cópia (`1c67568`) contém B-40; não comparei os 12 arquivos com ele um a um além do `git diff 82c729c -- web/src/app` vazio.

## Invariantes respeitados

1. Sem PII em mensagem, log, evento ou relatório (AC7 (d), M9, M18). 2. Nenhuma mudança de autorização, tenancy ou cliente de serviço: `concluir` e as rotas clínicas só trocam texto; nenhuma verificação muda de lugar (AC7, M7, M10). 3. Migrations e `supabase/` intocados. 4. Cron intocado (invariante 4). 5. Calculadoras fora de escopo (invariante 5). 6. Nada em produção, nenhuma consulta a dados reais (invariante 6).

## File List (prevista)

| Arquivo | Mudança |
|---|---|
| `docs/stories/REL-FIX-022.mensagens-de-erro-das-rotas-em-src-app-com-acento.md` | Esta story |
| `web/src/app/api/laudos/[id]/review/route.ts` | (`@dev`) 4 pontos (R1) |
| `web/src/app/api/laudos/[id]/review/reject/route.ts` | (`@dev`) 3 pontos (R2) |
| `web/src/app/api/laudos/[id]/abandon/route.ts` | (`@dev`) 1 ponto (R3) |
| `web/src/app/api/laudos/[id]/status/route.ts` | (`@dev`) 3 pontos (R4) |
| `web/src/app/api/laudos/reserve/route.ts` | (`@dev`) 1 ponto (R5) |
| `web/src/app/api/lab/pacientes/[petId]/exames-manuais/route.ts` | (`@dev`) 4 pontos (R6, com "nesta tentativa") |
| `web/src/app/api/lab/active-clinic/route.ts` | (`@dev`) 2 pontos (R7) |
| `web/src/app/auth/redefinir-senha/concluir/route.ts` | (`@dev`) 5 pontos (R8) |
| `web/src/app/api/pets/route.ts` | (`@dev`) 6 pontos (R9) |
| `web/src/app/api/pets/[id]/route.ts` | (`@dev`) 7 pontos (R10) |
| `web/src/app/api/tutores/route.ts` | (`@dev`) 3 pontos (R11) |
| `web/src/app/api/tutores/[id]/route.ts` | (`@dev`) 3 pontos (R12); `:119-132` não muda (D1 = A) |
| `web/tests/unit/mensagens-de-erro-das-rotas.test.ts` | (`@dev`) novo: AC1 a AC3, AC5, AC6 |
| `web/tests/unit/auth-redefinir-senha-concluir.test.ts` | (`@dev`) novo: AC4 |
| `web/tests/unit/guardrails/mensagens-de-erro-com-acento.test.ts` | (`@dev`) lista de 20, `.select`, isenção do verbo, palavras novas, testes do detector (AC8) |
| `web/tests/unit/api-handlers-lab.test.ts` | (`@dev`) `:933` |
| `web/tests/unit/lancamento-manual-mensagem-erro.test.ts` | (`@dev`) `:81`, `:86`, `:113`, `:144`, `:153`, título `:142` |
| `web/tests/unit/frontend-safety.test.ts` | (`@dev`) `:1146`, `:1164` |

Não tocados: `results-local/route.ts` e `local-review.ts` (B-58, B-60), os 8 módulos de `web/src/lib/**` da B-59, `web/src/components/**`, `web/tests/e2e/**`, `supabase/`, `web/tests/coverage-floor.json`, `package.json`, `docs/plano-conclusao-2026-12.md`, gates.

## Registro do @sm (River, 2026-12-07)

**Insumos lidos:** `REL-FIX-021` (story, "Fora de escopo" com a tabela por rota, "Decisões do @po" D1 a D9), o gate `REL-FIX-021-...yml` (`closure_proposals.b_63`, TEST-RF21-01, INFO-RF21-01), `web/AGENTS.md`, `.claude/CLAUDE.md`, o guardrail e os testes citados, as 12 rotas e os clientes. Não existe `accumulated-context.md` neste repositório (conferido por `find`); a coerência com as stories vizinhas vem da `REL-FIX-021` e do gate.

**[AUTO-DECISION]** Escopo = os 42 pontos da B-63, sem acréscimo → sim (razão: a varredura própria de todo `web/src/app/**` não achou outro texto de tela sem acento; o achado do rótulo vira D1).
**[AUTO-DECISION]** R6.4 recebe só "nesta tentativa" e o texto fica igual ao irmão da `results-local` → sim (razão: é a mudança de palavras que a linha B-63 permite; o texto irmão já está em `origin/main`).
**[AUTO-DECISION]** Rótulo de `tutores/[id]:119-132` → opção A recomendada, decisão ao `@po` (razão: sem cliente em `web/src`; B1 abre exceção ao "só literal"; B2 muda palavras).
**[AUTO-DECISION]** Testes novos de texto num arquivo novo (`mensagens-de-erro-das-rotas.test.ts`) em vez de espalhar por `api-handlers-laudos`, `api-handlers-lab` e `iter003` → sim (razão: menos conflito com o rebase da B-59 e um só lugar para as asserções novas; os três arquivos existentes só recebem as edições de texto da tabela).
**[AUTO-DECISION]** Guardrail: regra do `.select` por AST em vez de lista de exceções, e isenção do verbo por remoção da frase (razão: D8 da `REL-FIX-021` proíbe lista de exceções; a sugestão do gate foi testada e não fecha o furo).
**[AUTO-DECISION]** R8.4 sem teste de execução → proposto aceitar (razão: ramo inalcançável com papel válido; testá-lo exigiria mudar a lógica ou o hook compartilhado).
**[AUTO-DECISION]** Estimativa 0,6 d (razão: arquivo de teste novo de handler, três ajustes de guardrail e testes por cópia; ver D7).

**Checklist `story-draft-checklist` (aplicada pelo `@sm` ao final; modo YOLO):**

| Seção | Resultado | Observação |
|---|---|---|
| 1. Objetivo e contexto | PASS | origem na B-63 e na D1 da `REL-FIX-021`; dependência da B-59 e ordem explícitas; valor claro |
| 2. Guia técnico | PASS | 12 arquivos com `arquivo:linha`, status e `code`; padrões e funções do harness indicados; como disparar cada texto |
| 3. Referências | PASS | referências com linha; o que importa da `REL-FIX-021` e do gate está resumido aqui |
| 4. Autossuficiência | PASS | regra, exceções, o que não se acentua, rotas de auth e casos de borda (dois erros ao mesmo tempo, cópias, ramo inalcançável) declarados |
| 5. Testes | PASS | 12 ACs com texto novo por extenso, 18 mutações, vermelho/verde, gate e piso; limites de verificação declarados |
| 6. CodeRabbit (habilitado em `core-config.yaml`) | PARTIAL | tipo: Backend/API (textos de mensagem), `@dev` primário; o skill depende de WSL e **não roda neste ambiente Linux** (mesma nota da `REL-FIX-021`); sem seção própria, como nas stories vizinhas |

**Prontidão: READY para o `@po`** (clareza 8/10: o que mais pode causar dúvida é D1, D3 e D5, que dependem de decisão; os 42 pontos estão completos e conferidos). **Perguntas que o `@dev` poderia ter:** como disparar cada texto (Dev Notes 3), como testar `concluir` e `INTERNAL_ERROR` sem mock novo (Dev Notes 5 e 6, e o probe descrito), por que o guardrail não pode usar a regex do gate (D5).

## Dev Agent Record (Dex, @dev, 2026-12-07)

**Modo:** YOLO, TDD. Worktree `wt-b63`, branch `local/b63`, cabeça inicial `ec9ed9b` (sobre `local/b59` em `413b501`). Evidências locais, fora do repositório (scratchpad da sessão, `dev-b63/`): `vermelho-rotas-tap.txt`, `vermelho-guardrail-tap.txt`, `vermelho-npm-test.txt`, `vermelho-lint.txt`, `vermelho-typecheck.txt`, `verde-npm-test.txt`, `verde-lint.txt`, `verde-typecheck.txt`, `verde-check-migrations.txt`, `verde-build.txt`, `final-npm-test.txt`, `final-lint.txt`, `final-typecheck.txt`, `final-check-migrations.txt`, `mutacoes-saida.txt`, `mutacoes-resultado.json`, `scripts/mutacoes.py`, `scripts/comparador-nfd.py`.

### Commits

| Hash | Título |
|---|---|
| `88c5f28` | test(api): mensagens das rotas com acento, vermelho [B-63] |
| `431f37c` | fix(api): mensagens de erro das rotas com acento [B-63] |
| `eb660d9` | test(api): reforço por mutação das colunas do select de exames-manuais [B-63] |
| (este) | docs(story): REL-FIX-022 implementada, aguardando gate do @qa [B-63] |

### Implementação

- **42 pontos em 12 arquivos**, rota por rota, conferidos contra as tabelas R1 a R12 (4 + 3 + 1 + 3 + 1 + 4 + 2 + 5 + 6 + 7 + 3 + 3). `git diff ec9ed9b --stat -- web/src`: 12 arquivos, 42 inserções, 42 remoções. Em `concluir` só os 5 literais mudaram. `tutores/[id]/route.ts:119-132` intocado (D1 = A). `lab/export/route.ts` e `results-local/route.ts` intocados.
- **AC7 (a), conferido por script** (`comparador-nfd.py ec9ed9b`): 42 linhas trocadas; cada linha nova, sem diacríticos (NFD menos marcas combinantes), é **idêntica** à antiga, exceto a de R6.4, que só acrescenta ` nesta tentativa`; todas em NFC. Como `status`, `code`, nomes de cabeçalho, de cookie e de coluna são ASCII, a igualdade sem diacríticos prova que nenhum deles mudou; a contagem dos `code`/`status` que aparecem nas linhas trocadas é a mesma dos dois lados.
- **AC7 (b):** no vermelho, os únicos testes existentes que falharam foram os da tabela "Dependências" (só `api-handlers-lab.test.ts:924`, tipo A); todos os outros testes existentes que conferem status, `code` e logs passaram sem edição nos dois momentos.
- **R8 (`concluir`):** `await import('next/server')` depois do `register` do harness carrega `NextRequest` (o hook troca por `next/server.js`): o "não conferido" do `@sm`/`@po` ficou conferido por execução. `Set-Cookie` exato: `vetdorim_recovery_verified=; Path=/auth/redefinir-senha; Max-Age=0; HttpOnly; SameSite=strict`; `Cache-Control` exato: `private, no-store, no-cache, max-age=0, must-revalidate`. Cobertura da rota: 93,42 % de linhas; as linhas sem cobertura são `:63-67`, o ramo R8.4 (D3).
- IDS: REUSE do harness (`route-module-hooks.mjs`, `setupClinical`, `jsonRequest`, `getRequest`, `readJson`, `setCookies`, `assertNothingWritten`, `assertNoInternalDetail`, `assertLogsClean`, `logs`) e do detector do guardrail da parte 1; ADAPT do guardrail (lista de 20, regra do `.select`, isenção por frase, 9 palavras) e dos 3 testes consumidores; CREATE só dos dois arquivos previstos na File List. As linhas de tabela (`reviewLaudo`, `manualPet`...) foram copiadas para o arquivo novo, como as Dev Notes 2 permitem (não são exportadas).
- [AUTO-DECISION] Testes que fixavam o texto antigo (tarefa 6, AC9) entraram no commit **vermelho**, junto dos testes novos, e não depois da correção → assim o commit da correção só toca `web/src` e o vermelho mostra também a linha tipo A (`api-handlers-lab.test.ts:924`) caindo pelo motivo certo.
- [AUTO-DECISION] AC2, "igual ao corpo de `results-local`": o teste de R6.4 roda também o handler real de `results-local` com a mesma falha de `tutores` e compara os dois corpos por `deepEqual`, além do literal escrito à mão.

### Critérios de aceitação

| AC | Situação | Onde |
|---|---|---|
| AC1 | Cumprido: 12 casos, um por ponto e por rota (R1.1 a R5.1) | `mensagens-de-erro-das-rotas.test.ts` |
| AC2 | Cumprido: R6.1 a R6.4; R6.4 igual ao corpo de `results-local`, nada gravado, log só com `{ code }` | idem |
| AC3 | Cumprido: 429 com `Retry-After: 17`; 500 `INTERNAL_ERROR` com um único `console.error('[POST /api/lab/active-clinic]', { name: 'Error' })` | idem |
| AC4 | Cumprido: R8.1, R8.2, R8.3 (401, 503, 403, e 403 sem perfil), R8.5, os textos de R8.3/R8.5 idênticos, cabeçalhos e cookie em todos os ramos, caminho feliz `vet`/`admin` → `/lab`, `tutor` → `/portal`; R8.4 só guardrail (D3) | `auth-redefinir-senha-concluir.test.ts` |
| AC5 | Cumprido: `pets` (11 casos, incluindo 2 de ordem) e `pets/[id]` (10 casos), controles `suino`/`reptil`/`em_tratamento` aceitos | `mensagens-de-erro-das-rotas.test.ts` |
| AC6 | Cumprido: `tutores` (4), `tutores/[id]` (3) e o contrato do resíduo D1 (`endereco inválido`, `endereco excede o limite permitido`) | idem |
| AC7 | Cumprido: (a) comparador; (b) acima; (c) controles de contrato e, depois do reforço, os nomes de coluna do `.select` de `exames-manuais`; (d) valor sentinela em `email`, `estado`, `endereco`, `especie`, `status_paciente` não aparece no corpo | idem e script |
| AC8 | Cumprido: (a) 20 arquivos, sem repetição; (b) regra D4 e o teste do detector (os 5 casos que reprovam, a lista de colunas e um template sem substituição que passam); (c) D5 com 6 reprovados e 3 aceitos, comentário trocado; (d) as 9 palavras, cada uma com par sem/com acento; (e) regra (d), cabeçalho, só `node:*` e `typescript`, NFC e controle positivo nos 20 | guardrail |
| AC9 | Cumprido: 8 linhas e 1 título, escritos à mão; `:221` intocado; nenhum teste importa texto de produção | 3 arquivos |
| AC10 | Cumprido: vermelho e verde abaixo | evidências |
| AC11 | Cumprido: gate abaixo | evidências |
| AC12 | Cumprido: 125 mutações, todas mortas depois do reforço | abaixo |

### Testes (AC10)

- **Vermelho** (testes de `88c5f28` contra o código de `ec9ed9b`, rotas iguais às de `82c729c`): `npm test` com **1357 testes, 1305 passam, 52 falham**: 46 dos 49 testes de `mensagens-de-erro-das-rotas.test.ts` (os 3 que passam são os controles de contrato, o contrato D1 e o AC7 (d), que devem passar nos dois momentos), 3 dos 4 de `auth-redefinir-senha-concluir.test.ts` (passa o caminho feliz, sem mudança), 2 do guardrail e `api-handlers-lab.test.ts:924` (tipo A). **Todas pelo texto:** em cada falha o `diff` do `deepEqual` mostra só a linha `error` (texto sem acento contra o acentuado; R6.4 sem "nesta tentativa"); nenhuma diferença de `status` nem de `code` (conferido por `grep` na saída TAP). O guardrail acusa **41 trechos em 12 arquivos** (4, 3, 1, 3, 1, 3, 2, 5, 6, 7, 3, 3), **0** nos 8 de `src/lib/**`, e o falso positivo do `.select` de `exames-manuais:71` não aparece; o controle positivo cai em `status/route.ts` (nenhuma mensagem acentuada antes da correção). `lint` e `typecheck` verdes no vermelho.
- **Testes do detector (AC8 (b) a (d))** passam nos dois momentos (testam o detector, que é o próprio guardrail); a prova de que eles caem com o detector antigo está nas mutações M11, M12 (inclusive a regra de olhar atrás da parte 1, M12a) e M14.
- **Verde** (`431f37c`): 1357/1357. Depois do reforço (`eb660d9`): **1358/1358**.

### Mutações (AC12)

`scripts/mutacoes.py`: cada mutação aplicada sozinha, testes de rota (9 arquivos) e guardrail rodados separadamente, arquivo restaurado por `git checkout`, `git status --porcelain` vazio conferido depois de cada uma. Para M1 só conta como morta se um **teste de rota** cair (o guardrail é registrado à parte); para M11 a M14 só conta o guardrail.

| Grupo | Mortas/total | Observação |
|---|---|---|
| M1 (desacentuar cada um dos 42 pontos, cópia por cópia) | 42/42 | 40 por teste de rota **e** guardrail; R6.4 só por teste de rota (já tinha acento); R8.4 só pelo guardrail (D3) |
| M2 (acento parcial, 4) | 4/4 | `não esta aguardando` morre só por teste de rota (`esta` é palavra válida, limite declarado do guardrail) |
| M3 (status, 7), M4 (`code`, 5), M5 (palavra, 5), M6 (pontuação, 3) | 20/20 | |
| M7 (ordem, 6) | 6/6 | origem antes do marcador, autorização antes da origem, óbito antes da espécie, `STATUS.has` antes do óbito, `ESPECIES.has` antes de `requiredText`, tutor lido antes do paciente |
| M8 (contrato acentuado, 6) | 6/6 | `suíno`, `réptil`, `óbito` no `STATUS` e na comparação, `code` acentuado, chave `'endereço'` |
| M9 (eco, 2), M10 (`concluir`, 4), M15 (NFD), M17 (D1, 2), M18 (2) | 11/11 | |
| M11 (`.select`, 5) | 5/5 | M11a (mensagem sem acento como 1º argumento de `.select`) **não é pega pelo guardrail** (limite declarado D4); morre só pelo teste de reforço, e só porque o `.select` mutado é o de `exames-manuais` |
| M12 (isenção do verbo, 4), M13 (lista, 4), M14 (palavras e regra (d), 9) | 17/17 | |
| D1 a D14 (próprias) | 14/14 | `code` de R12.1, status de R10.7, R5.1 e R4.3, coluna acentuada no `.select` (D4), rótulo `endereço` na D1, `Referrer-Policy` e `Cache-Control` de `concluir`, `Retry-After`, R6.4 sem "nesta tentativa", `petId` no log de R6.4, campo extra no corpo de R8.3, `Email` minúsculo na PATCH, caso do detector removido |

**Primeira rodada: 125 mutações, 123 mortas, 2 vivas.** Vivas: D4 (acentuar `especie`/`raca` no `.select` de `exames-manuais`: o dublê do Supabase não projeta colunas) e M11a (limite declarado). **Reforço** em `eb660d9` (teste dos nomes de coluna pedidos a `pets` e `tutores`); na segunda rodada D4 e M11a morreram. **Resultado final: 125/125 mortas; nenhuma equivalente.** M16 (acento só no teste) é de processo: provada pelo vermelho; `grep` dos testes novos: só importam handlers de rota e o harness, nenhum literal de mensagem de `src/`.

### Gate local (AC11), da raiz do worktree, em `eb660d9`

- `npm run lint`: verde. `npm run typecheck`: verde. `npm run check:migrations`: PASS (45 arquivos). `npm run build` em `web/`: verde (rodado em `431f37c`; o commit seguinte só toca teste).
- `npm test`: **1358 testes, 1358 passam** (base da B-59: 1301; +57: 50 de `mensagens-de-erro-das-rotas.test.ts`, 4 de `auth-redefinir-senha-concluir.test.ts`, 3 do guardrail). `src/lib/**` **94,31 / 93,95 / 94,27** (piso 93/92/92; base 94,29/93,94/94,13); `src/app/api/**` **93,92 / 91,67 / 95,12** (piso 91/84/94; base 92,45/87,22/95,12). **Piso de cobertura: OK.** `web/tests/coverage-floor.json` não foi editado.

### Desvios em relação à story

1. **Quarto commit** (`eb660d9`, reforço por mutação), como na `REL-FIX-021`.
2. **Casos a mais do que os ACs pedem** (nenhum afrouxa o pedido): em `concluir`, marcador com outro valor, `profileRole: null` (403 `FORBIDDEN`), cada falha repetida com `origin` igual ao da rota, `admin` no caminho feliz; em `pets`, dois casos de ordem com dois erros ao mesmo tempo (M7); o reforço dos nomes de coluna (AC7 (c)); conferência de NFC no corpo de cada resposta.
3. **`Cache-Control` do AC4** fixado pelo valor exato, não só por `no-store` (mais estrito).

### Não conferido

- **E2E:** nenhum E2E foi rodado (sem navegador aqui; só no CI). `grep` dos 26 textos antigos em `web/tests/e2e/`: nenhum; o único acerto, `Especie` em `upload-ia.spec.ts:29`, é conteúdo de PDF sintético (`(Especie: canino) Tj`), não texto de rota. `public-flows.spec.ts:79-92` confere só status, `code`, cabeçalhos e cookie de `concluir`, que não mudaram; deve seguir verde no CI do PR.
- Nenhuma tela vista em navegador (A-09).
- CodeRabbit: depende de WSL, indisponível neste ambiente Linux; não rodado.
- Literal sem acento fora da lista: varredura por `git show HEAD:` das 12 rotas achou só chaves, enums, a comparação `=== 'obito'` e a lista de colunas do `.select` (contrato, fora de escopo); nenhum texto de mensagem novo.

## File List

| Arquivo | Mudança |
|---|---|
| `docs/stories/REL-FIX-022.mensagens-de-erro-das-rotas-em-src-app-com-acento.md` | Status, tarefas, Dev Agent Record, File List, Change Log |
| `web/src/app/api/laudos/[id]/review/route.ts` | 4 pontos (R1) |
| `web/src/app/api/laudos/[id]/review/reject/route.ts` | 3 pontos (R2) |
| `web/src/app/api/laudos/[id]/abandon/route.ts` | 1 ponto (R3) |
| `web/src/app/api/laudos/[id]/status/route.ts` | 3 pontos (R4) |
| `web/src/app/api/laudos/reserve/route.ts` | 1 ponto (R5) |
| `web/src/app/api/lab/pacientes/[petId]/exames-manuais/route.ts` | 4 pontos (R6, com "nesta tentativa") |
| `web/src/app/api/lab/active-clinic/route.ts` | 2 pontos (R7) |
| `web/src/app/auth/redefinir-senha/concluir/route.ts` | 5 pontos (R8) |
| `web/src/app/api/pets/route.ts` | 6 pontos (R9) |
| `web/src/app/api/pets/[id]/route.ts` | 7 pontos (R10) |
| `web/src/app/api/tutores/route.ts` | 3 pontos (R11) |
| `web/src/app/api/tutores/[id]/route.ts` | 3 pontos (R12); `:119-132` sem mudança (D1 = A) |
| `web/tests/unit/mensagens-de-erro-das-rotas.test.ts` | Novo: AC1 a AC3, AC5 a AC7 e o reforço |
| `web/tests/unit/auth-redefinir-senha-concluir.test.ts` | Novo: AC4 |
| `web/tests/unit/guardrails/mensagens-de-erro-com-acento.test.ts` | Lista de 20, regra do `.select`, isenção por frase, 9 palavras, comentário, testes do detector (AC8) |
| `web/tests/unit/api-handlers-lab.test.ts` | `:933` |
| `web/tests/unit/lancamento-manual-mensagem-erro.test.ts` | `:81`, `:86`, `:113`, `:144`, `:153`, título `:142` |
| `web/tests/unit/frontend-safety.test.ts` | `:1146`, `:1164` |

## Change Log

| Data | Autor | Mudança |
|---|---|---|
| 2026-12-07 | River (@sm) | Draft inicial: 42 pontos reconferidos em `413b501`, varredura própria de `web/src/app/**`, D1 a D8 para o `@po` |
| 2026-12-07 | Pax (@po) | Validação: GO 9/10, Status Draft → Ready. D1 a D8 decididas (D1 = A, resíduo fixado por teste de contrato; D2 atualizar; D3 aceitar; D4 regra estreita por AST; D5 remoção da frase; D6 sem isenção; D7 0,6 d; D8 nada além dos 42, sem B-68). Ajustes: AC3 (dois argumentos do `console.error`), AC6 (contrato dos dois textos de D1), AC8 (b) (forma da regra e cinco casos do detector), AC8 (c) (`páginas` reprova, caixa aceita, comentário do guardrail), correção factual no ajuste 3 do guardrail, "Fora de escopo" e File List com D1 = A, título de "Decisões abertas". Seções novas: "Validação do @po" e "Decisões do @po" (pendências, perguntas, texto da linha B-63, riscos julgados) |
| 2026-12-07 | Dex (@dev) | Implementada por TDD: 42 pontos acentuados nas 12 rotas (diff só de acento e "nesta tentativa" em R6.4, conferido por script), testes novos por rota e por cópia, teste de handler de `concluir`, contrato do resíduo D1, guardrail com 20 arquivos (D4, D5, D6), 8 linhas e 1 título atualizados; vermelho 52 falhas só pelo texto, verde 1358/1358, piso OK; 125 mutações, 125 mortas depois de um reforço (colunas do `.select`). Status: Ready → Ready for Review |
| 2026-12-07 | 1.0 | PR #86 mesclado (`81d5110`); CI do PR: run `47828187495` (`pull_request`, cabeça `562d06e`, tentativa 1): 12 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 1410 testes, `src/lib/**` 94.35%, 94.00% e 94.32% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.67% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 188 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `47829421514` (`push`, `81d5110`, tentativa 1): 12 jobs success e 1 skipped, sem repetição de teste, 1410 testes, "Piso de cobertura: OK."; Vercel no commit: *Deployment has completed*. Plano atualizado (B-63 Concluída; com ela a B-59 fica completa); anotações de fechamento nos gates da REL-FIX-021 e da REL-FIX-019. Os hashes citados acima são anteriores ao rebase e ficam como histórico; valem os do gate e do PR. Status: Done | orquestrador (@devops) |

## QA Results

**Gate: PASS** (Quinn, `@qa`, 2026-12-07; base `ec9ed9b`, cabeça revisada `616750d`). Arquivo: `docs/qa/gates/REL-FIX-022-mensagens-de-erro-das-rotas-em-src-app-com-acento.yml`. Status da story não alterado (o orquestrador põe Done depois do merge).

**Condições:** COND-RF22-01, CI do PR verde na cabeça mesclada, inclusive os E2E (`public-flows.spec.ts:79-92`, `api-security.spec.ts`); COND-RF22-02, a B-59 mesclada antes e esta branch rebaseada sobre o `main` (com `--onto origin/main 413b501` se a B-59 entrar por squash), com o gate local refeito depois do rebase.

**O que o `@qa` conferiu por conta própria** (scripts e evidências fora do repositório, em `/tmp/claude-0/s/414586641564/scratchpad/qa-b63/`):

- **Escopo:** `git diff ec9ed9b..HEAD` com 19 arquivos, exatamente a File List; em `web/src` só as 12 rotas, +42/−42; nada em `web/src/lib/**`, `supabase/`, `coverage-floor.json`, `package.json`, E2E; `tutores/[id]/route.ts:119-132`, `lab/export/route.ts` e `results-local/route.ts` intocados.
- **Só acento:** comparador próprio (Node, blobs por `git show`): 42 linhas; cada linha nova sem diacríticos igual à antiga, exceto `exames-manuais/route.ts:96`, que só acrescenta " nesta tentativa" e é byte a byte igual a `results-local/route.ts:138`; NFC, sem NBSP nem combinante; número de linhas de cada arquivo igual. Leitura de revisor das 42 trocas e de todos os literais ASCII das 12 rotas: **nenhum acento errado ou faltando**; nenhum acento em `code`, enum, chave, coluna, cabeçalho ou cookie.
- **`concluir`:** lida inteira antes e depois; só os 5 literais mudam; o mesmo texto genérico para 401, 403 e 503 (e para o `catch`); `Referrer-Policy`, `Cache-Control` e cookie marcador limpos em todos os ramos por `completionJson`. D3 conferida no código (ramo `:62-67` inalcançável com papel válido) e aceita.
- **Vermelho e verde:** testes da cabeça sobre o `web/src` de `ec9ed9b` (cópia exportada): 52 falhas no conjunto de 10 arquivos, todas só na linha `error` (nenhuma de `status` ou `code`); guardrail com 41 trechos em 12 arquivos e 0 em `src/lib`. Verde 1358/1358. Os 31 textos acentuados dos AC1 a AC6 aparecem letra a letra nos testes; nenhum teste importa texto de produção. As edições dos 3 testes consumidores são só troca de texto.
- **Mutações:** as 125 do `@dev` reexecutadas, 125 mortas; 80 do `@qa` (42 geradas do diff, uma por ponto, e 38 de outra natureza: acento trocado, textos e `code` trocados entre ramos, ordem, cookie, `Retry-After`, ponto final, maiúscula, NFD, "nesta tentativa" em outro texto, invisíveis, log, guardrail). Cada um dos 42 pontos derruba teste da sua rota, exceto R8.4 (só guardrail, D3); R6.4 só por teste de rota (confirmado). Vivas: Q05 (R8.4 com acento no lugar errado, INFO-RF22-01) e Q13 (ordem tutor/espécie no PATCH de pet, TEST-RF22-01); Q38 equivalente por construção.
- **Guardrail:** 20 arquivos, regra `guardrails-sem-import` verde, parte 1 verde nos 8 de `src/lib`. Burlas que passam ficam todas dentro dos limites declarados (D4: primeiro argumento literal de método `select`, inclusive `.select?.()`, `x?.select()`, `x.select<T>()` e objeto que não é Supabase; D5: o substantivo na frase exata "não referencia página"). Quebra de linha, dois espaços e NBSP na frase reprovam (falha fechada). TEST-RF21-01 e INFO-RF21-01 tratados.
- **Gate local (cabeça `616750d`):** `lint` 0, `typecheck` 0, `npm test` 1358/1358, `src/lib/**` 94,31/93,95/94,27, `src/app/api/**` 93,92/91,67/95,12, "Piso de cobertura: OK.", `check:migrations` PASS, `build` verde. O salto de `src/app/api/**` vem só dos testes novos exercitando rotas (por arquivo: `active-clinic`, `exames-manuais`, `review`, `pets/[id]`, `tutores/[id]` e ramos de outras); nenhum número do piso editado.
- **Segurança:** sem PII; log de R6.4 segue só com `{ code }`, R7.2 só com rótulo e `{ name }`; nenhuma mudança de autorização; nenhum código de cliente, servidor ou Edge Function compara o texto destas mensagens.

**Achados:** TEST-RF22-01 (low, não bloqueante: ordem dos blocos `tutor_id` e `especie` do PATCH de pet sem caso com dois erros; anterior à story); INFO-RF22-01 (R8.4 só pelo guardrail; acento no lugar errado escaparia); INFO-RF22-02 (burlas dentro dos limites declarados); INFO-RF22-03 (dependência da B-59 e rebase). Sem B-68.

**Não executado:** E2E e CI do PR; navegador com sessão (A-09); CodeRabbit (sem WSL); typecheck das mutações; R8.4 por execução (D3).
