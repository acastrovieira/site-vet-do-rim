# REL-FIX-022 — Mensagens de erro das rotas (`web/src/app/**`) com acento (parte 2 da B-59)

**Status:** Draft
**Tipo:** correção de mensagem (SDC) · **Data:** 2026-12-07 · **Validação:** pendente do `@po`
**Origem:** item **B-63** do plano (linha em `closure_proposals.b_63` do gate `docs/qa/gates/REL-FIX-021-mensagens-de-erro-compartilhadas-em-src-lib-com-acento.yml`; o plano em si ainda não tem a linha: o orquestrador a cola), parte 2 da **B-59** (D1 da `REL-FIX-021`: duas stories, a das rotas vem depois da dos módulos compartilhados). Nasceu da decisão D6 da `REL-FIX-019` (`INFO-RF19-01`). Critério da linha: texto de cada ponto fixado por igualdade do corpo inteiro, teste de texto nas rotas que hoje só conferem status e `code`, teste de handler para `concluir`, guardrail com os 20 arquivos, `lint`, `typecheck` e `test` verdes com o piso de cobertura.
**Executor:** @dev · **Gate:** @qa · **Estimativa:** P, **0,6 dia** (o plano diz 0,5 d; o levantamento acrescentou: teste de handler novo para `concluir`, três ajustes do guardrail que a linha não previa, entre eles um falso positivo achado aqui, e testes de texto em 11 rotas; ver D7). Sem banco, sem migration, sem E2E novo.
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
3. **Palavras novas e homógrafos (INFO-RF21-01, D6).** Acrescentar à lista, **sem homógrafo conhecido**: `usuarios?`, `interpretacao`, `automatica`, `solicitacao`, `formularios?`, `lancar`, `lancados`, `extraidos`, `simbolos?`. Medido: com elas, os 20 arquivos acentuados dão 0 problemas, e as palavras acentuadas já existem em `lab-submission.ts:52` (`formulário`), `reviewed-result.ts:222-223` (`lançados`, `extraídos`), `ai-review.ts:342` (`símbolos`) e `:373` (`Solicitação`), que passam a ser vigiadas; `usuario`, `interpretacao`, `automatica`, `lancar` não aparecem hoje (ficam como rede de segurança).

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
3. **AC3 (`active-clinic`: R7):** cota negada → 429 `{ ok: false, error: 'Muitas alterações de clínica em sequência. Aguarde e tente novamente.', code: 'RATE_LIMITED' }` com `Retry-After: 17`; falha inesperada (cliente do usuário que lança) → 500 `{ ok: false, error: 'Erro interno ao processar a clínica ativa', code: 'INTERNAL_ERROR' }`, com um único `console.error` cujo argumento é só `{ name }` (sem mensagem do erro).
4. **AC4 (`concluir`: R8; arquivo novo `web/tests/unit/auth-redefinir-senha-concluir.test.ts`):** handler real com o harness, sem tocar a lógica: sem cookie marcador → 403 `{ ok: false, error: 'Recuperação não autorizada', code: 'RECOVERY_NOT_AUTHORIZED' }`; cookie e `origin` de outro host → 403 `Origem não autorizada` `ORIGIN_NOT_ALLOWED`; cookie e sem sessão → 401 `{ ok: false, error: 'Não foi possível concluir a recuperação', code: 'UNAUTHENTICATED' }`; erro ao ler `profiles` → 503 mesmo texto, `AUTHORIZATION_UNAVAILABLE`; papel fora de `admin`/`vet`/`tutor` → 403 mesmo texto, `FORBIDDEN`; cliente do usuário que lança → 503 mesmo texto, `RECOVERY_COMPLETION_UNAVAILABLE`. **Em todos:** `Referrer-Policy: no-referrer`, `Cache-Control` privado (`no-store`) e `Set-Cookie` limpando `vetdorim_recovery_verified` (`Path=/auth/redefinir-senha`, `Max-Age=0`); os **três textos de R8.3 e R8.5 são idênticos entre si** (asserção explícita: nenhum depende do `code` nem da existência da conta). Caminho feliz (`vet` → 200 `redirectTo: '/lab'`; `tutor` → `/portal`) fixado sem mudança. **R8.4** (`Destino de recuperação inválido`, 500 `INVALID_RECOVERY_DESTINATION`) é coberto só pelo guardrail e pelo comparador do `@qa` (D3).
5. **AC5 (`pets` e `pets/[id]`: R9, R10):** `deepEqual` do corpo e do status, **em cada rota**: `tutor_id` que não é UUID → 400 `Tutor inválido`; espécie fora de `ESPECIES` → 400 `Espécie inválida`; `status_paciente` fora de `STATUS` → 400 `Status inválido`; `status_paciente: 'obito'` → 409 `DEATH_WORKFLOW_UNAVAILABLE` com `O registro de óbito exige fluxo clínico dedicado com confirmação transacional.` (POST, R9.5) e `O registro de óbito exige o fluxo transacional dedicado.` (PATCH, R10.7); `PATCH /api/pets/nao-uuid` → 400 `ID de paciente inválido`; rótulos, com valor que não é texto (`especie: 1`, `raca: 1`) → 400 `Espécie inválido` e `Raça inválido`; com texto vazio (`especie: '  '`) → `Espécie é obrigatório`; com 33 e 121 caracteres → `Espécie excede o limite permitido` e `Raça excede o limite permitido`. Controle de contrato: `especie: 'suino'`, `'reptil'` e `status_paciente: 'em_tratamento'` seguem **aceitos** (chamam a RPC).
6. **AC6 (`tutores` e `tutores/[id]`: R11, R12):** `POST /api/tutores`: `email: 'sem-arroba'` → 400 `Email inválido`; `estado: '1a'` → 400 `Estado inválido`; `endereco: 1` → 400 `Endereço inválido`; `endereco` com 256 caracteres → 400 `Endereço excede o limite permitido`. `PATCH /api/tutores/nao-uuid` → 400 `ID de tutor inválido`; `PATCH` com `email: 'sem-arroba'` → 400 `Email inválido` (com **E** maiúsculo, é o texto de `:138`, não o rótulo da chave) e `estado: '1a'` → `Estado inválido`. **Rótulo da chave (R12 `:119-132`) segundo D1:** opção A (recomendada): um teste de **contrato** fixa o que sai hoje (`PATCH` com `endereco: 1` → 400 `endereco inválido`, com `e` minúsculo e sem acento), para o resíduo ficar registrado e não mudar sem ninguém ver; opção B1: `endereço inválido` e `endereço excede o limite permitido`.
7. **AC7 (nada mais muda):** nenhum `status`, `code`, ordem de verificação, log (`console.*`), evento de segurança, cabeçalho (`Retry-After`, `Cache-Control`, `Referrer-Policy`), cookie, cota ou escrita muda. Prova: (a) o `git diff` das 12 rotas contém **apenas** troca de texto de literal de mensagem ou de rótulo (nenhuma linha de lógica; o `@qa` confere linha a linha e com comparador de NFD: cada linha nova sem diacríticos é igual à antiga, exceto R6.4, que só acrescenta `nesta tentativa`); (b) os testes existentes que conferem status, `code` e logs passam **sem edição**, fora das linhas da tabela "Dependências"; (c) os valores de enum, chaves e `code` do ponto 4 de "Comportamento esperado" seguem iguais; (d) nenhuma mensagem ecoa valor digitado (um valor sentinela em `email`, `endereco`, `especie` não aparece no corpo).
8. **AC8 (guardrail estendido):** o arquivo `mensagens-de-erro-com-acento.test.ts` passa a (a) listar os **20** arquivos (`assert.equal(ARQUIVOS.length, 20)`; falha se algum não existir); (b) ignorar o primeiro argumento de `.select(...)` por AST (ajuste 1), com teste do detector (`.select('id, nome, especie, raca')` passa; `foo('Nao autenticado')` reprova); (c) reprovar `referencia` **sempre**, removendo antes só a frase `não referencia` seguida de ` página` (ajuste 2), com teste do detector que **reprova** `Valor não referencia válida`, `Faixa de referencia 1 inválida`, `Selecione: nao referencia` e `Lançamento manual nao referencia pagina de PDF` e **aceita** `Lançamento manual não referencia página de PDF`; (d) incluir as palavras novas do ajuste 3, com teste do detector que reprova uma amostra de cada (`Solicitacao`, `formulario`, `usuarios`) e aceita as acentuadas; (e) manter a regra (d) original (espaço ou maiúscula Unicode), o cabeçalho exato, só `node:*` e `typescript`, NFC e o **controle positivo por arquivo** (cada um dos 20 tem ao menos uma mensagem acentuada). **Falha antes da correção:** 41 trechos em 12 arquivos (mais nenhum nos 8 de `src/lib`). **Limite declarado:** só protege os 20 arquivos; a chave `'endereco'` de `tutores/[id]:119-132`, comentário e texto montado de variável não são pegos.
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

- [ ] 1. Reproduzir o vermelho: escrever à mão os testes dos AC1 a AC6, AC8 e AC9 com os textos novos (arquivo novo `web/tests/unit/mensagens-de-erro-das-rotas.test.ts` para AC1 a AC3, AC5, AC6; `auth-redefinir-senha-concluir.test.ts` para AC4); rodar contra `413b501` e guardar a saída (AC10).
- [ ] 2. Rotas de laudo: `review`, `review/reject`, `abandon`, `status`, `reserve`: trocar só os literais de R1 a R5 (AC1).
- [ ] 3. `exames-manuais` e `active-clinic`: R6 (com "nesta tentativa") e R7 (AC2, AC3).
- [ ] 4. `auth/redefinir-senha/concluir`: R8 (AC4).
- [ ] 5. `pets`, `pets/[id]`, `tutores`, `tutores/[id]`: R9 a R12 e o rótulo de D1 (AC5, AC6).
- [ ] 6. Atualizar os testes consumidores (AC9): `api-handlers-lab.test.ts:933`, `lancamento-manual-mensagem-erro.test.ts:81`, `:86`, `:113`, `:144`, `:153` e título `:142`, `frontend-safety.test.ts:1146`, `:1164`.
- [ ] 7. Guardrail: lista de 20, regra do `.select`, isenção do verbo por frase, palavras novas e testes do detector (AC8); conferir que passa só depois das tarefas 2 a 5.
- [ ] 8. Rodar, da raiz, `npm run lint`, `npm run typecheck`, `npm test`, `npm run check:migrations`; registrar contagem de testes e cobertura antes e depois (AC11).
- [ ] 9. Preparar para o `@qa` as mutações M1 a M18 (comando e diff de cada uma), rodar e registrar (AC12).
- [ ] 10. `git diff --name-only`, File List, Dev Agent Record, Change Log (AC7).

## Riscos

1. **Rota de autenticação (`concluir`).** É a única que não é de dado clínico e a única de autenticação. O risco é uma mensagem passar a revelar se uma conta existe ou qual papel ela tem. Conferido: a rota **não recebe e-mail nem identificador**; o texto de R8.3 é o mesmo para 401, 403 e 503 e o `code` (que já distingue os três hoje) não muda; só o acento muda. AC4 prova a igualdade dos textos e AC7 (a), M10 matam a regressão.
2. **R8.4 sem teste de execução (D3).** O ramo é inalcançável com papel válido; fica protegido só pelo guardrail e pelo comparador do `@qa`. Risco baixo: o texto é uma frase curta e o guardrail reprova qualquer volta sem acento.
3. **Mensagem de duas origens no mesmo alerta, até agora.** Depois desta story, `Espécie é obrigatório` (rótulo da rota + frase do módulo, já acentuada pela B-59) fica inteiro com acento. Resta só a concordância de gênero (`Espécie inválido`), pendência P-1.
4. **Cópia faltando.** 26 textos em 42 pontos: quem acentua um texto e esquece uma cópia não quebra nada se o teste for de outra rota. Por isso AC1 a AC6 exigem caso **por rota** e M1 desacentua cópia por cópia.
5. **Guardrail:** falso positivo (`.select`) e furo do verbo corrigidos aqui; continuam os limites declarados da `REL-FIX-021` (D8).
6. **Conflito com a B-59.** `frontend-safety.test.ts` e `lancamento-manual-mensagem-erro.test.ts:113` são tocados pelas duas. Se a B-59 for mesclada primeiro (ordem decidida), o rebase é de linhas diferentes; se não for, a B-63 não pode ser aberta (o guardrail estende o arquivo da B-59).
7. **E2E fora do gate local.** Nenhum E2E é editado por esta story (nenhum fixa o texto das rotas), mas o CI do PR roda `public-flows.spec.ts:79-92` (só `code` e cabeçalhos de `concluir`): deve seguir verde. Condição de CI do PR, como na `REL-FIX-021`.

## Decisões abertas para o @po

- **D1 — Rótulo da chave em `tutores/[id]/route.ts:119-132`** (`endereco inválido`). Opções A/B1/B2 na seção própria. **Recomendação: A** (deixar, registrar e fixar o texto de hoje por teste de contrato), porque a rota não tem cliente, B1 abre exceção ao "só literal" e B2 muda palavras (caixa). Se o `@po` escolher B1, o diff de lógica é uma expressão (`field === 'endereco' ? 'endereço' : field`) e o AC7 (a) ganha essa exceção por escrito; se escolher B2, é decisão do dono (muda 6 textos).
- **D2 — Textos de entrada fingida de R6.4** (`lancamento-manual-mensagem-erro.test.ts:86` e `:113`, terceiro texto, `Nada foi salvo: tente salvar de novo.`). **Recomendação: atualizar** para `Nada foi salvo nesta tentativa: tente salvar de novo.` (é o texto novo da rota; a prova "decide só pelo `code`" não muda). Se o `@po` preferir deixar, esses dois ficam como estão (já acentuados) e `:153`, `:933`, `:1146`, `:1164` mudam mesmo assim.
- **D3 — R8.4 sem teste de execução.** O ramo `Destino de recuperação inválido` só roda se `roleHome` devolver destino fora de `/lab` e `/portal`, o que o código atual impede; testá-lo exigiria trocar `roleHome` no teste (mock de módulo que o runner não habilita, ou fake novo no hook compartilhado, que afetaria outros testes) ou mexer na lógica. **Recomendação: aceitar** cobertura só por guardrail e comparador do `@qa`, e declarar o resíduo no gate.
- **D4 — Falso positivo do guardrail (`.select`).** **Recomendação:** ignorar o primeiro argumento de `.select(...)` por AST (ajuste 1), sem lista de exceções. Alternativa: ignorar literais que parecem lista de colunas (`/^[a-z_]\w*(, [a-z_]\w*)*$/`), que por forma deixaria passar uma mensagem em minúsculas separada por vírgulas (`nao, obrigatorio`); preferi a regra por AST por ser exata.
- **D5 — Como fechar TEST-RF21-01.** **Recomendação:** remover só a frase `não referencia` + ` página` antes de testar (ajuste 2). A sugestão literal do gate não fecha o furo (evidência: `Valor não referencia válida` continua passando com ela); registrar isso no gate da B-63.
- **D6 — Palavras novas e homógrafos (INFO-RF21-01).** **Recomendação:** as 9 palavras novas entram; os 7 homógrafos ficam na lista sem isenção, e só `referencia` tem isenção, restrita à frase (tabela no guardrail). Se o `@po` quiser isenção também para `invalida` (verbo `invalidar`), é por frase e com teste, quando o caso real aparecer.
- **D7 — Estimativa: 0,6 d** (plano: 0,5 d). Razão: arquivo de teste novo para `concluir` com 7 cenários e cabeçalhos; testes de texto em 11 rotas (um caso por ponto e por cópia, 41 dos 42 pontos mais os casos de rótulo e de contrato); três ajustes do guardrail com testes do detector; M1 a M18. O `@po` ajusta a linha B-63 do plano (0,5 d → 0,6 d) ou mantém 0,5 d e aceita menos casos por cópia.
- **D8 — Nada da varredura entra além dos 42.** `export:173`, enums, cron e comentários ficam de fora (tabela "Varredura própria"); o único achado de rótulo é D1. Confirmar.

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
- Rótulo da chave em `tutores/[id]/route.ts:119-132`, se o `@po` escolher a opção A (D1).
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
| `web/src/app/api/tutores/[id]/route.ts` | (`@dev`) 3 pontos (R12); `:119-132` só se D1 for B1 |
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

## Change Log

| Data | Autor | Mudança |
|---|---|---|
| 2026-12-07 | River (@sm) | Draft inicial: 42 pontos reconferidos em `413b501`, varredura própria de `web/src/app/**`, D1 a D8 para o `@po` |
