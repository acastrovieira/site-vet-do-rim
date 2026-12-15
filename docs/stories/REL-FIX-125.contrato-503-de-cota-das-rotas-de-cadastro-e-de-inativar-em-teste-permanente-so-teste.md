# REL-FIX-125 — Contrato 503 de cota indisponível das quatro rotas que gravam tutor e paciente em teste permanente: `POST /api/tutores`, `PATCH /api/tutores/[id]`, `POST /api/pets` e `PATCH /api/pets/[id]` (só teste)

**Status:** InReview (2026-12-15; GO do `@po`, 9/10; implementada pelo `@dev`, ver "Dev Agent Record")
**Tipo:** só teste (SDC) · **Data:** 2026-12-15
**Origem:** item **B-146** de `docs/plano-conclusao-2026-12.md:196` (linha que começa com `| B-146 |`), aberta pelo gate da `REL-FIX-063` (B-101), achado low `TEST-RF63-01` (`docs/qa/gates/REL-FIX-063-*.yml`, `issues`), levado para a B-146 pela decisão D2 do `@po` da `REL-FIX-097` (B-116).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** 0,1 d (a do plano; palpite, não medido).
**Dependência:** nenhuma (a coluna do plano diz "—"). As rotas não mudam nesta story; o arquivo de teste só ganha um teste.
**Árvore do levantamento:** worktree `wt-b146`, branch `local/b146`, base `1617445` (`main`, merge do PR #196). A regra comum cita a base `d7eba56` e 2680 testes; **a base real é `1617445`, suíte de 2808 testes** (medida abaixo). `git log --oneline -3` sobre as três rotas e o arquivo de teste lista só `aa03d5a` (merge do PR #120).
**Numeração:** `REL-FIX-125` indicada pelo orquestrador; linhas novas do plano, se houver, **B-198** e **B-199** (ver "Textos para o plano").
**Sem banco, sem migration, sem E2E, sem tela, sem `web/src`, sem `.github/`, sem `supabase/` e sem `.aiox-core/`.** Muda um arquivo de código: `web/tests/unit/iter003-tutores-pets-routes.test.ts`.
**Como foi conferido:** leitura mais **execução**, em cópias fora da árvore, em `/tmp/claude-0/s/944647417887/scratchpad/sm-b146.CAm9HI/` (criada por `mktemp -d`): `base` (`git archive HEAD` do worktree, sem mudança), `m1` a `m4` (cópias da `base` para mutantes e protótipos, no máximo 4 em paralelo), `proto/` (os cinco protótipos e os diffs), `tools/` (`mutants.py`, `runmut.sh`, `mkproto.py`, `gen_story.py`), logs `npm-test-base.log`, `suite-Q8.log`, `suite-Q9.log`, `suite-p1.log`, `lint-tc-p1.log` e as saídas `out-*.txt`. `web/node_modules` por link só nas cópias; Node v22.23.5. "Arquivo" = `node --experimental-strip-types --test tests/unit/iter003-tutores-pets-routes.test.ts` (dentro de `web/`); "suíte" = `npm test` da raiz da cópia.

## Problema

### Em linguagem simples

Para evitar que o sistema aceite cadastros sem limite, as rotas que criam tutor, criam paciente e editam paciente consultam, antes de gravar qualquer coisa, um contador de operações no banco (a "cota"). Se o contador cai (indisponível), a rota deve **recusar a operação** com o aviso "Não foi possível validar o limite da operação." e **não gravar nada**. A tela depende disso: depois da `REL-FIX-063` e da `REL-FIX-097`, ela libera o formulário e deixa o usuário tentar de novo justamente porque sabe que nada foi salvo. Se uma dessas rotas passasse a **gravar mesmo com o contador fora do ar**, ou a responder com outro código, a tela mentiria ao usuário e o cadastro poderia ser duplicado.

Hoje nenhum teste do repositório prende esse comportamento para as três rotas: duas mudanças erradas (a rota de tutor gravar mesmo sem cota; a rota de edição do paciente responder com o código de "muitas operações" em vez do de "contador indisponível") passam a suíte inteira, 2808 de 2808. Só testes descartáveis, rodados à mão em revisões anteriores, mostraram que o código está certo. Esta story põe esse contrato em um teste permanente. **Nenhuma rota muda.**

### No código (lido na base `1617445`)

| O quê | Onde | Fato |
|---|---|---|
| Bloco do 503 de cota (as três rotas da linha) | `web/src/app/api/tutores/route.ts:74-79`, `web/src/app/api/pets/route.ts:48-53`, `web/src/app/api/pets/[id]/route.ts:57-62` (o plano e a linha B-116 citam `:74-78`, `:48-52` e `:57-61`: o bloco começa nelas e fecha uma linha depois, com `}`) | `if (rateLimit.state === 'unavailable')` devolve `privateApiJson({ ok: false, error: 'Não foi possível validar o limite da operação.', code: 'RATE_LIMIT_UNAVAILABLE' }, { status: 503 })`; **o texto de `error` e o de `code` são idênticos nas três** |
| Ordem | `tutores/route.ts:74` antes do `createServiceClient()` e de `service.rpc('create_tutor', ...)`; `pets/route.ts` e `pets/[id]/route.ts` idem (`create_pet`, `update_pet`) | cota consumida pelo cliente do usuário (`consumeClinicalRateLimit(supabase, ...)`), service role só depois |
| Escopo do contador | `web/src/lib/server-rate-limit.ts:11-12` | `petsMutation: 'pets_mutation'`, `tutoresMutation: 'tutores_mutation'`; tutor usa o segundo, as duas de pets o primeiro |
| Quarta rota com o mesmo bloco, **fora da linha** | `web/src/app/api/tutores/[id]/route.ts:90-95` | mesmo texto e mesmo código; `PATCH /api/tutores/[id]` |
| Teste de hoje | `web/tests/unit/iter003-tutores-pets-routes.test.ts:225-237` | `setup({ rateLimit: 'limited' })` em `POST /api/tutores` (429, `retry-after` `17`, zero cliente service role) e `setup({ rateLimit: 'unavailable' })` em `POST /api/pets`: só `status 503` e `serviceClientsCreated() === 0`; **sem `code`, sem `error`, sem conferir as RPCs** |
| Dublê da cota | mesmo arquivo, `:59-68` | `rpc` do cliente do usuário: para `consume_clinical_rate_limit` com `unavailable` devolve `{ data: null, error: { code: '08006' } }`; para **qualquer outro nome** devolve um erro `42501` **sem lançar** (por isso uma gravação indevida pelo cliente do usuário só aparece se o teste conferir os nomes das RPCs) |

## Estado de hoje, medido (cada afirmação da linha reproduz; comandos)

Cópia `base` (`git archive HEAD | tar -x -C <pasta>`), sem mudança:

| Medida | Comando | Resultado |
|---|---|---|
| Testes do arquivo | `grep -c '^test(' web/tests/unit/iter003-tutores-pets-routes.test.ts` | **20**; 580 linhas; SHA-256 `a97cd03ef62c61588c9cf1002eaeaff04dd24f46538a4b326d1403c684f3406a` |
| Arquivo isolado | `node --experimental-strip-types --test tests/unit/iter003-tutores-pets-routes.test.ts` (em `web/`) | **20 pass, 0 fail**; `# duration_ms 373.18885` (cerca de 0,4 s com `time`) |
| Suíte | `npm test` (raiz), log `npm-test-base.log` | **2808 tests, 2808 pass, 0 fail, 0 cancelled, 0 skipped, 0 todo**; "Piso de cobertura: OK."; exit 0 |
| Q8 na suíte | mutante Q8 aplicado em `m1`, `npm test`, log `suite-Q8.log` | **2808/2808 pass, exit 0, "Piso de cobertura: OK."** (**vivo**) |
| Q9 na suíte | mutante Q9 aplicado em `m2`, `npm test`, log `suite-Q9.log` | **2808/2808 pass, exit 0, "Piso de cobertura: OK."** (**vivo**) |
| Q8 e Q9 no arquivo | `tools/runmut.sh` com `Q8` e `Q9` | **20/20 pass** cada (vivos) |

Os dois mutantes, reconstruídos do gate (`docs/qa/gates/REL-FIX-063-*.yml`, `issues` e `mutantes_de_rota`) e aplicados por `tools/mutants.py`: **Q8** = `POST /api/tutores` ignora `rateLimit.state === 'unavailable'` (apaga o bloco `:74-79`: a rota segue e grava); **Q9** = `PATCH /api/pets/[id]` responde 503 com `code: 'RATE_LIMITED'` no lugar de `RATE_LIMIT_UNAVAILABLE` (uma troca de texto em `:59`).

### O que mudou desde a medida do gate

| Item | Gate da `REL-FIX-063` | Hoje (`1617445`) |
|---|---|---|
| Suíte | 2217/2217 com Q8 e Q9 juntos vivos | **2808/2808**; Q8 e Q9 vivos, **cada um sozinho** (a medida do gate era com os dois juntos; aqui separados) |
| Linhas das rotas | `pets/route.ts:48-52`, `tutores/route.ts:74-78`, `pets/[id]/route.ts:57-61` (linha B-116 do plano) | **iguais** (conferido por `grep -n "state === 'unavailable'"`: `:74`, `:48`, `:57`) |
| Texto de `error` e `code` | "Não foi possível validar o limite da operação." e `RATE_LIMIT_UNAVAILABLE` | **iguais**, nas três e na quarta rota (`tutores/[id]/route.ts:92`) |
| Teste do óbito (modelo) | `api-handlers-pets-obito.test.ts:253-267` "já tem o teste equivalente" | hoje confere `code` e **também `error`** (`:265-267`; o comentário do teste cita a `REL-FIX-097` AC8) e `assertNothingWritten` (`:253-270`) |
| Teste de hoje em `iter003` | `:225-237` só 503 e cliente service role | **igual** (`:225-237`) |

Não medido: o `git diff` das rotas entre o commit-base do gate (`a6b4dbd`) e hoje: esse objeto não existe neste clone (`git cat-file -t a6b4dbd`: `fatal: Not a valid object name`). O que se afirma é a igualdade de linhas e de texto, por leitura e `grep`.

### Divergências da linha B-146 do plano

1. A linha diz que `:225-237` só confere o 503 de `POST /api/pets` e o cliente service role: **confere**; acrescento que o mesmo teste confere o 429 de `POST /api/tutores`.
2. A linha cita "`PATCH /api/pets/[id]`" como "inativar": a rota é um `PATCH` geral (nome, tutor, espécie, raça, idade, peso, status); "inativar" é um dos usos. O protótipo usa `{ status_paciente: 'inativo' }`. Não conferi qual chamada da tela usa a rota para inativar.
3. A linha cita três rotas; **uma quarta tem o mesmo bloco e nenhum teste** (`PATCH /api/tutores/[id]`, `tutores/[id]/route.ts:90-95`): mutantes TI-drop, TI-code e TI-text vivos na base. Decisão D5.
4. "Zero RPC de gravação": a linha não diz por qual cliente. A gravação é do service role (`create_tutor`, `create_pet`, `update_pet`), mas um desvio para o cliente do usuário passaria despercebido pelo dublê (ele não lança). Decisão D4.
5. A base da regra comum (`d7eba56`, 2680) é antiga; vale `1617445` (2808).

## Teste que já existe (não duplicar)

| Onde | O que cobre | Cobre o contrato da B-146? |
|---|---|---|
| `iter003-tutores-pets-routes.test.ts:225-237` | 429 de `POST /api/tutores`; 503 de `POST /api/pets` (status e zero cliente service role) | só em parte (503 de uma das três rotas, só `status` e cliente service role; sem `code`, `error` nem RPCs; as outras duas rotas sem teste de 503) |
| `iter003-tutores-pets-routes.test.ts:273` | `p_scope` `tutores_mutation` no **sucesso** de `POST /api/tutores` | não (escopo do sucesso; por isso T-scope morre na base) |
| `api-handlers-pets-obito.test.ts:253-270` | o mesmo contrato do 503 para `POST /api/pets/[id]/obito`: `status`, `code`, `error` e nada gravado | outra rota; **é o modelo do protótipo** |
| `cadastro-autorizacao-indisponivel.test.ts:131-132, 274-275, 289-345` e `server-error-text.test.ts:298` | o 503 `RATE_LIMIT_UNAVAILABLE` lido **pelo cliente** (`isMutationRefusedBeforeWrite`, texto na tela), com o texto da rota como constante de teste | não: não executam as rotas (por leitura dos cabeçalhos e dos trechos citados; não li os arquivos inteiros) |
| `api-handlers-lab.test.ts:1050`, `api-handlers-laudos.test.ts:95` e `:1020`, `guardrails/rotas-e-autorizacao.test.ts:1013` | o mesmo par 429/503 em outras rotas (lab, laudos, `active-clinic`) | não: outras rotas |

Nenhuma outra suíte executa as três rotas com a cota indisponível (`grep -rn "'unavailable'" web/tests/unit`, saída lida: só as linhas acima e as de outros assuntos). O protótipo **repete** duas asserções do teste de `:225-237` para `POST /api/pets` (status 503 e zero cliente service role); a repetição é do desenho com teste novo (D1) e não remove nem edita o teste existente (regra 6).

## Protótipo medido (guardado fora da árvore; não aplicado no worktree)

Cinco protótipos, gerados por `tools/mkproto.py` sobre a cópia `base`, cada um um arquivo de teste completo em `sm-b146.CAm9HI/proto/` com o diff correspondente (`*.diff`). `numstat` por `git diff --no-index --numstat`.

| Protótipo | O que é | `numstat` | Testes no arquivo | Suíte | Arquivo na base |
|---|---|---|---|---|---|
| **P1** | teste novo, 3 rotas, `status`, `ok`, `code` e `error` em campos separados, zero cliente service role, zero RPC do service role, só `consume_clinical_rate_limit` no cliente do usuário | **23 0** | 21 | **2809/2809** (`suite-p1.log`: pass, "Piso de cobertura: OK.", exit 0) | 21/21 |
| **P1s** | P1 + `p_scope` exato no lugar da conferência só dos nomes | 23 0 | 21 | não rodada | 21/21 |
| **P1x** | P1 com o corpo por `deepEqual` (`{ ok, error, code }` exatos) no lugar de três campos | 21 0 | 21 | não rodada | 21/21 |
| **P1n** | P1 **sem** a conferência dos nomes das RPCs do cliente do usuário | 22 0 | 21 | não rodada | 21/21 |
| **P2** | P1 + `PATCH /api/tutores/[id]` como quarta rota | 24 0 | 21 | não rodada | 21/21 |
| **Ext** | sem teste novo: as mesmas asserções de P1 acrescentadas ao teste existente de `:225-237` (só linhas novas, nenhuma tirada) | 19 0 | **20** | não rodada (por conta: 2808) | 20/20 |

Com o P1 aplicado em cópia: `npm run lint` exit 0 e `npm run typecheck` exit 0 (`lint-tc-p1.log`); `npm test` 2809/2809, "Piso de cobertura: OK.". `npm run check:migrations` **não** rodado (o protótipo não toca em migration).

O P1 inteiro (diff contra a base; `p1.diff`, SHA-256 do arquivo `p1.test.ts` `02d364cfb91454691b304dc402546306e1ce5fb5dea0793e3c93522b134255db`):

```diff
--- a/web/tests/unit/iter003-tutores-pets-routes.test.ts
+++ b/web/tests/unit/iter003-tutores-pets-routes.test.ts
@@ -236,6 +236,29 @@
   assert.equal(unavailable.serviceClientsCreated(), 0)
 })
 
+// REL-FIX-125 (B-146, TEST-RF63-01): contador de cota indisponível → 503 com o
+// corpo da rota, antes de qualquer cliente service role e de qualquer RPC de gravação.
+test('rotas de cadastro e de inativar: contador de cota indisponível → 503 RATE_LIMIT_UNAVAILABLE com o texto da rota, sem service role nem RPC de gravação', async () => {
+  captureTelemetry()
+  const cases: Array<[string, string, () => Promise<Response>]> = [
+    ['POST /api/tutores', 'tutores_mutation', () => tutoresRoute.POST(jsonRequest('/api/tutores', 'POST', tutorBody))],
+    ['POST /api/pets', 'pets_mutation', () => petsRoute.POST(jsonRequest('/api/pets', 'POST', petBody))],
+    ['PATCH /api/pets/[id]', 'pets_mutation', () => petRoute.PATCH(jsonRequest(`/api/pets/${SYNTHETIC.petA}`, 'PATCH', { status_paciente: 'inativo' }), idParams(SYNTHETIC.petA))],
+  ]
+  for (const [rotulo, scope, call] of cases) {
+    const ctx = setup({ rateLimit: 'unavailable' })
+    const response = await call()
+    const { body } = await readJson(response)
+    assert.equal(response.status, 503, rotulo)
+    assert.equal(body.ok, false, rotulo)
+    assert.equal(body.code, 'RATE_LIMIT_UNAVAILABLE', rotulo)
+    assert.equal(body.error, 'Não foi possível validar o limite da operação.', rotulo)
+    assert.equal(ctx.serviceClientsCreated(), 0, rotulo)
+    assert.equal(ctx.service.rpcCalls().length, 0, rotulo)
+    assert.deepEqual(ctx.user.rpcCalls().map((call) => call.name), ['consume_clinical_rate_limit'], rotulo)
+  }
+})
+
 // ---------------------------------------------------------------------------
 // Sucesso: contrato das RPCs (D1 = i).
 // ---------------------------------------------------------------------------
```

Todas as amostras são sintéticas (`tutorBody`, `petBody`, `SYNTHETIC.*` do arquivo existente; `{ status_paciente: 'inativo' }`). Nenhuma PII.

### Mutantes (29 sobre as três rotas e a quarta; 4 em paralelo; limite de 120 s por execução)

Cada mutante é uma troca única em um arquivo de rota da cópia, aplicada por `tools/mutants.py` (cada troca confere que o texto antigo aparece **uma** vez) e rodada por `tools/runmut.sh` contra o arquivo de teste indicado; "morto" = pelo menos um teste do arquivo falha; "VIVO" = `fail 0`; "n/m" = não medido. As colunas são "arquivo da base" e os cinco protótipos. Resultado por mutante nos arquivos `out-*.txt`. T-uwrite, P-uwrite e I-uwrite foram medidos só na base, no P1 e no P1n (este: os três **vivos**, 21/21).

| Id | Mutante | Base | P1 | P1s | P1x | P2 | Ext |
|---|---|---|---|---|---|---|---|
| Q8 | POST /api/tutores ignora a cota indisponível (fail-open, grava) | VIVO | morto | morto | morto | morto | morto |
| Q9 | PATCH /api/pets/[id] responde 503 com `code` `RATE_LIMITED` | VIVO | morto | morto | morto | morto | morto |
| T-code | POST /api/tutores: 503 com `code` `RATE_LIMITED` | VIVO | morto | morto | morto | morto | morto |
| T-text | POST /api/tutores: 503 com `error` "Limite indisponível." | VIVO | morto | morto | morto | morto | morto |
| T-status | POST /api/tutores: `code` certo, status 500 | VIVO | morto | morto | morto | morto | morto |
| T-client | POST /api/tutores: cria o cliente service role antes da cota | morto | morto | morto | morto | morto | morto |
| T-write | POST /api/tutores: chama `create_tutor` (service role) antes do 503 | VIVO | morto | morto | morto | morto | morto |
| T-scope | POST /api/tutores: consome `pets_mutation` no lugar de `tutores_mutation` | morto | morto | morto | morto | morto | morto |
| T-extra | POST /api/tutores: o corpo do 503 ganha um campo a mais (`detail`) | VIVO | VIVO | VIVO | morto | VIVO | VIVO |
| T-uwrite | POST /api/tutores: chama `create_tutor` pelo cliente do usuário antes do 503 | VIVO | morto | n/m | n/m | n/m | n/m |
| P-drop | POST /api/pets ignora a cota indisponível (fail-open) | morto | morto | morto | morto | morto | morto |
| P-code | POST /api/pets: 503 com `code` `RATE_LIMITED` | VIVO | morto | morto | morto | morto | morto |
| P-text | POST /api/pets: 503 com `error` "Limite indisponível." | VIVO | morto | morto | morto | morto | morto |
| P-status | POST /api/pets: `code` certo, status 500 | morto | morto | morto | morto | morto | morto |
| P-client | POST /api/pets: cria o cliente service role antes da cota | morto | morto | morto | morto | morto | morto |
| P-write | POST /api/pets: chama `create_pet` (service role) antes do 503 | morto | morto | morto | morto | morto | morto |
| P-scope | POST /api/pets: consome `tutores_mutation` no lugar de `pets_mutation` | VIVO | VIVO | morto | VIVO | VIVO | VIVO |
| P-uwrite | POST /api/pets: chama `create_pet` pelo cliente do usuário antes do 503 | VIVO | morto | n/m | n/m | n/m | n/m |
| I-drop | PATCH /api/pets/[id] ignora a cota indisponível (fail-open) | VIVO | morto | morto | morto | morto | morto |
| I-text | PATCH /api/pets/[id]: 503 com `error` "Limite indisponível." | VIVO | morto | morto | morto | morto | morto |
| I-status | PATCH /api/pets/[id]: `code` certo, status 500 | VIVO | morto | morto | morto | morto | morto |
| I-client | PATCH /api/pets/[id]: cria o cliente service role antes da cota | morto | morto | morto | morto | morto | morto |
| I-write | PATCH /api/pets/[id]: chama `update_pet` (service role) antes do 503 | VIVO | morto | morto | morto | morto | morto |
| I-scope | PATCH /api/pets/[id]: consome `tutores_mutation` no lugar de `pets_mutation` | VIVO | VIVO | morto | VIVO | VIVO | VIVO |
| I-uwrite | PATCH /api/pets/[id]: chama `update_pet` pelo cliente do usuário antes do 503 | VIVO | morto | n/m | n/m | n/m | n/m |
| TI-drop | (fora da linha) PATCH /api/tutores/[id] ignora a cota indisponível | VIVO | VIVO | VIVO | VIVO | morto | VIVO |
| TI-code | (fora da linha) PATCH /api/tutores/[id]: 503 com `code` `RATE_LIMITED` | VIVO | VIVO | VIVO | VIVO | morto | VIVO |
| TI-text | (fora da linha) PATCH /api/tutores/[id]: 503 com `error` "Limite indisponível." | VIVO | VIVO | VIVO | VIVO | morto | VIVO |
| TI-client | (fora da linha) PATCH /api/tutores/[id]: cria o cliente service role antes da cota | morto | morto | morto | morto | morto | morto |

Contagem (sobre os mesmos 26 mutantes, sem os três "uwrite"): base 8 mortos, P1 **20**, P1s 22, P1x 21, P2 23, Ext 20; sobre os 29: base 8 de 29 (nenhum dos três "uwrite"), P1 **23** de 29. Q8 e Q9: vivos na base, mortos em todos os protótipos.

**Regra do pedido, conferida:** os 8 mutantes que morrem na base (T-client, T-scope, P-drop, P-status, P-client, P-write, I-client, TI-client) **continuam mortos** em P1, P1s, P1x, P2 e Ext (conferido por script sobre os `out-*.txt`: lista vazia de "morre na base e vive na cabeça"). O que segue vivo no P1 são seis: T-extra (campo a mais no corpo), P-scope e I-scope (escopo trocado nas rotas de pets) e os três da quarta rota (TI-drop, TI-code, TI-text); cada um é uma decisão abaixo.

## Opções, com custo medido (sem escolher)

| Opção | Custo medido | O que prende | O que deixa passar |
|---|---|---|---|
| **A. Teste novo (P1)** | +23 −0 no arquivo; 1 teste a mais (21); suíte 2809 | as 3 rotas da linha: 503, `ok`, `code`, `error` exato, zero service role, zero RPC do service role e do usuário além da cota; Q8 e Q9 morrem (20 de 26) | T-extra, P-scope, I-scope, e a quarta rota |
| **B. Estender o teste de `:225-237` (Ext)** | +19 −0; **0 teste a mais** (20); suíte 2808 | o mesmo que A (20 de 26) | o mesmo que A; uma falha em outra parte do teste mascara a seguinte (o `for` aborta na primeira) |
| **C. A + corpo exato (P1x)** | +21 −0 | A mais T-extra (21 de 26) | escopo e quarta rota; **reprova** um campo novo no corpo do 503 (forma plausível, declarada) |
| **D. A + escopo (P1s)** | +23 −0 | A mais P-scope e I-scope (22 de 26); `p_scope` exato no lugar dos nomes | quarta rota, T-extra; **reprova** uma renomeação legítima do escopo (o escopo também aparece em `guardrails/csp-e-headers.test.ts:48-49` e `api-handlers-pets-obito.test.ts:174`) |
| **E. A + quarta rota (P2)** | +24 −0 | A mais TI-drop, TI-code e TI-text (23 de 26) | escopo, T-extra |
| **F. A sem a conferência dos nomes das RPCs do usuário (P1n)** | +22 −0 | os mutantes de service role; **não** pega T-uwrite, P-uwrite e I-uwrite (3 vivos) | gravação pelo cliente do usuário antes do 503; **não reprova** uma RPC a mais legítima no cliente do usuário |

Formas válidas e plausíveis que o P1 **reprova** (declaradas): trocar o texto de `error` do 503 (intencional: a linha pede "`error` exato da rota"; o texto está decidido pelo dono e repetido no óbito); trocar `code`; outro status; uma RPC a mais do cliente do usuário antes do 503. Formas que o P1 **não reprova** (por medida, mutantes vivos): campo extra no corpo; escopo trocado nas rotas de pets. Por leitura, **não medido por mutante**: cabeçalho `Retry-After` ou `Cache-Control` no 503 (o P1 não confere cabeçalho); mover a cota para depois da validação do corpo com corpo válido (continua 503).

## Decisões abertas para o `@po` (o `@sm` mediu, não escolheu; decididas em "Validação do `@po`")

- **D1 — Forma:** teste novo (A, P1: +23 −0, suíte 2809) ou estender o teste de `:225-237` (B, Ext: +19 −0, suíte 2808, sem teste novo)? A repete duas asserções existentes e mantém falhas separadas; B não cria teste, mas muda um teste existente (só acrescentando) e o `for` para na primeira falha.
- **D2 — Corpo:** campos separados (P1: `ok`, `code`, `error`) ou `deepEqual` do corpo (P1x: +21 −0; mata T-extra e reprova qualquer campo novo no 503)?
- **D3 — Escopo do contador (`p_scope`):** dentro (P1s: +23 −0, mata P-scope e I-scope, preso a `tutores_mutation` e `pets_mutation`) ou fora (então vale a linha B-199 proposta)? A linha da B-146 não pede escopo.
- **D4 — Cliente do usuário sem RPC além da cota:** manter a conferência dos nomes (P1: pega T-uwrite, P-uwrite e I-uwrite; reprova uma RPC a mais legítima no cliente do usuário) ou tirar (P1n: −1 linha, os três vivos)? A linha pede "zero RPC de gravação", sem dizer por qual cliente.
- **D5 — `PATCH /api/tutores/[id]` (quarta rota, fora da linha):** dentro (P2: +24 −0; a linha B-146 passa a citar quatro rotas) ou fora (linha B-198 proposta)?
- **D6 — Texto exato:** o `@po` fixa a combinação final de D1 a D5 com `numstat` e SHA-256. **Só medi cada protótipo isolado**; a combinação (por exemplo P1s com P1x e P2) **não foi medida**.
- **D7 — Estimativa:** manter 0,1 d (palpite) ou ajustar? O protótipo mais caro mede +24 linhas de teste e roda em cerca de 0,4 s por arquivo; não medi o tempo de escrita.

## Valor

Fecha o achado `TEST-RF63-01`: o contrato que a tela passou a assumir (a recusa por cota indisponível vem antes de qualquer gravação, com `code` e texto conhecidos) deixa de depender de sondas descartáveis. Nenhuma rota muda; nenhum arquivo real muda de resultado.

## Comportamento esperado

Nenhuma mudança do produto. O arquivo de teste ganha **um teste novo** (o 21º), com o contrato das **quatro** rotas que o arquivo importa (`:21-24`). Suíte: **2809 sobre `1617445`** (2808 mais 1), medida pelo `@po` (ver "Validação do `@po`").

## Critérios de Aceitação

- **AC1 (nenhum teste afrouxado).** Os 20 testes existentes do arquivo seguem com os mesmos nomes e na mesma ordem (a lista das linhas `^test(` só ganha uma linha, a 8ª); `git diff --numstat` do arquivo contra `1617445`: **`26 0`**; nenhum `.skip(`, `.todo(` nem `.only(`.
- **AC2 (o contrato, quatro rotas).** O arquivo final é **byte a byte** o resultado do patch fixado em "Validação do `@po`" (SHA-256 do arquivo `d2b89286bd1a996baabf89625df77d28ea48719feb075924062e833f9f29d202`, 606 linhas, 21 testes). Para `POST /api/tutores`, `PATCH /api/tutores/[id]`, `POST /api/pets` e `PATCH /api/pets/[id]`, com `setup({ rateLimit: 'unavailable' })`: `status` 503; corpo por `deepEqual` igual a `{ ok: false, error: 'Não foi possível validar o limite da operação.', code: 'RATE_LIMIT_UNAVAILABLE' }`; `serviceClientsCreated()` 0; `ctx.service.rpcCalls()` vazio; `ctx.user.rpcCalls()` por `deepEqual` igual a `[{ name: 'consume_clinical_rate_limit', args: { p_scope } }]`, com `tutores_mutation` nas duas rotas de tutor e `pets_mutation` nas duas de paciente. Cada asserção leva o rótulo da rota.
- **AC3 (Q8 e Q9).** Aplicados em cópia da cabeça: arquivo **20 pass, 1 fail** com cada um; suíte **2809 tests, 2808 pass, 1 fail**, exit 1, e o único teste que falha é o novo.
- **AC4 (a regra do pedido).** Os 39 mutantes da tabela do `@po` dão, na cabeça, o resultado da coluna "Cabeça" (38 mortos; só `T-header` vivo); **nenhum mutante que morre na base vive na cabeça**.
- **AC5 (forma válida).** O teste reprova só as formas da lista "Reprova, de propósito (declarado)" e deixa passar as da lista "Não reprova" (ambas em "Validação do `@po`"); outra forma válida e plausível reprovada é achado.
- **AC6 (rotas intactas).** `web/src` sem diff (`git diff --name-only 1617445` dá só o arquivo de teste e a story); SHA-256 das quatro rotas iguais aos de "Validação do `@po`".
- **AC7 (gate).** Da raiz: `npm run lint` exit 0, `npm run typecheck` exit 0, `npm test` **2809/2809** com "Piso de cobertura: OK.", `npm run check:migrations` PASS. Se a base do `main` mudar antes do merge, vale base do `main` mais 1.
- **AC8 (higiene).** Dados sintéticos (`SYNTHETIC.*`, "Tutor Sintetico", "Pet Sintetico", `tutorBody`, `petBody`), sem PII; nenhum caractere invisível literal (Cf, Zs fora de U+0020, CR) no arquivo de teste nem na story.

## Textos para o plano

Proposta para o orquestrador (uma linha física, 6 colunas, 7 barras; conferido por script). Trocar `{PR}`, `{merge}` e `{CI}` quando a story estiver Done. **B-198 e B-199 não são abertas**: D5 pôs a quarta rota dentro e D3 pôs o escopo dentro. Nenhuma outra linha nova: o único mutante vivo (`T-header`) não é forma errada.

**B-146 (fechamento):**

```text
| B-146 | **Implementada pela REL-FIX-125** (PR {PR}, merge {merge}, CI {CI}; story `REL-FIX-125`, GO do `@po` 9/10; muda só `web/tests/unit/iter003-tutores-pets-routes.test.ts` (+26 −0, um teste novo, 21 no arquivo, nenhum teste existente editado nem tirado; arquivo final SHA-256 `d2b89286bd1a996baabf89625df77d28ea48719feb075924062e833f9f29d202`) e a story; `web/src` sem diff; suíte 2809 (base `1617445` 2808 mais 1)): para `POST /api/tutores`, `PATCH /api/tutores/[id]`, `POST /api/pets` e `PATCH /api/pets/[id]`, contador de cota indisponível dá 503 com o corpo exato (`ok` falso, `error` "Não foi possível validar o limite da operação.", `code` `RATE_LIMIT_UNAVAILABLE`, nenhum campo a mais), zero cliente service role, zero RPC do service role e, no cliente do usuário, só `consume_clinical_rate_limit` com o `p_scope` da rota; Q8 e Q9 do gate da `REL-FIX-063` (vivos na base) derrubam o teste novo (suíte 2808 de 2809 com cada um); dos 39 mutantes medidos pelo `@po`, 38 morrem na cabeça contra 8 na base, nenhum que morre na base vive na cabeça; único vivo, declarado: `Retry-After` acrescentado ao 503 (forma que não é erro). A quarta rota e o escopo do contador entraram por decisão do `@po` (D3 e D5), por isso as linhas B-198 e B-199 propostas no rascunho não são abertas. Texto original da linha: Contrato 503 de cota das rotas de cadastro e de inativar em teste permanente (TEST-RF63-01, low, gate da `REL-FIX-063`), só teste: em `web/tests/unit/iter003-tutores-pets-routes.test.ts`, para `POST /api/tutores`, `POST /api/pets` e `PATCH /api/pets/[id]`, cota indisponível dá 503 com `code` `RATE_LIMIT_UNAVAILABLE`, `error` exato da rota, zero cliente service role e zero RPC de gravação (hoje `:225-237` só confere o 503 de `POST /api/pets` e o cliente service role, sem `code` nem `error`). Nenhuma rota muda. Baixa prioridade. Origem: `REL-FIX-097` (D2 do `@po`) | `@sm` `@po` `@dev` `@qa` | — | 0,1 d (palpite) | Os três contratos prendem status, `code`, `error` e a ausência de gravação; os mutantes Q8 e Q9 do gate da `REL-FIX-063` morrem; nenhum teste existente afrouxado; `lint`, `typecheck` e `test` verdes |
```

## Tarefas

- [x] `@po` decide D1 a D7 e fixa o diff final (numstat, SHA-256) e a lista de mutantes.
- [x] `@dev` aplica o patch fixado (`git apply`), confere o SHA-256 do arquivo e confere que, **com Q8 e Q9 aplicados em cópia**, o teste novo falha; depois confere que passa na cabeça (AC2, AC3).
- [x] `@dev` mede os 39 mutantes na cabeça (AC4), roda `lint`, `typecheck`, `test` e `check:migrations` da raiz (AC7), varre invisíveis (AC8) e atualiza a File List.
- [ ] `@qa` refaz Q8 e Q9 e a lista, confere que `web/src` não mudou (AC6) e aplica a regra de parada.

## Riscos

- **Texto exato preso em teste.** O `error` do 503 é conferido por igualdade; um ajuste de redação legítimo exige mexer no teste (e no teste do óbito, que já prende o mesmo texto). Declarado em AC2 e em D2.
- **Conferência dos nomes das RPCs do usuário (D4).** Reprova uma RPC a mais legítima no cliente do usuário antes do 503.
- **Dublê não lança para RPC desconhecida do cliente do usuário.** Sem a conferência dos nomes, uma gravação indevida por esse cliente não aparece (T-uwrite, P-uwrite, I-uwrite vivos no P1n).
- **Colisão de merge** com qualquer story que mexa no mesmo arquivo de teste: conferência do `numstat` depois de rebase. Não medi sobreposição com outras linhas do plano.

## Fora de escopo

- Qualquer mudança em `web/src` (as rotas ficam como estão), em `.github/`, em `supabase/` e em outros arquivos de teste.
- A rota `POST /api/pets/[id]/obito` (tem o mesmo contrato e já o prende em `api-handlers-pets-obito.test.ts:253-270`).
- Cabeçalhos do 503 (`Retry-After`, `Cache-Control`) e o evento de telemetria `rate_limit_unavailable`.
- O 503 de **autorização** indisponível (`AUTHORIZATION_UNAVAILABLE`): outro bloco, outra ordem (a autorização vem antes da cota).
- O 429 (cota negada) das três rotas além do que `:225-237` já confere.
- Editar o plano ou o STATUS (as linhas vão como proposta).

## Não conferido

- **CI** e Node 22.18.0 do CI (aqui v22.23.5); CodeRabbit (só no WSL do dono).
- A suíte inteira com **P1s, P1x, P1n, P2 e Ext** (rodei a suíte só com P1: 2809/2809; os outros foram medidos só no arquivo e nos mutantes; para Ext, a contagem 2808 é por conta, não medida).
- Q8 e Q9 com P1 **na suíte inteira**: medidos só no arquivo (falham); a suíte contém o arquivo, mas não rodei os dois mutantes sobre o P1 com `npm test`.
- A **combinação** de decisões (D6) e os mutantes sobre ela.
- Os mutantes de reordenação (cota depois da validação do corpo, cota depois do `createServiceClient()` no PATCH de pets além de `*-client`), de cabeçalho no 503 e de log/telemetria do `rate_limit_unavailable` (evento já testado em `server-rate-limit.test.ts` e `iter003-security-events.test.ts`; não li os dois inteiros).
- O `git diff` das rotas entre `a6b4dbd` (base do gate) e hoje: commit inexistente neste clone.
- Qual chamada da tela usa `PATCH /api/pets/[id]` para inativar (não abri `TutorPetActions.tsx` para isso).
- `cadastro-autorizacao-indisponivel.test.ts` e `server-error-text.test.ts` lidos só nos trechos citados.
- `npm run check:migrations` e o E2E: não rodados (o protótipo não toca em banco nem em tela).
- Tempo de escrita real e a estimativa de 0,1 d (palpite do plano).
- Os 29 mutantes são os que o `@sm` imaginou; outra mudança errada nas rotas pode existir.

## Perguntas ao dono

Nenhuma bloqueante (sem valor clínico, sem produção). Informativa: o contrato prende o texto "Não foi possível validar o limite da operação." tal como já está nas rotas e no óbito; se o dono quiser reescrever esse texto no futuro, o teste e o do óbito mudam juntos.

## Invariantes respeitados

Só teste. Nada em `web/src`, `.github/`, `supabase/`, `.aiox-core/` nem `.claude/`; `docs/plano-conclusao-2026-12.md` e `docs/STATUS.md` sem edição. Sem PII (amostras sintéticas). Migrations intactas. Service role só nos dublês de teste. Artigo IV: cada AC rastreia a linha B-146 e o gate da `REL-FIX-063` (`TEST-RF63-01`); nada inventado: o que não foi medido está em "Não conferido".

## File List

Confirmada pelo `@dev` (`git diff --name-only 1617445`: só estes dois arquivos):

- `web/tests/unit/iter003-tutores-pets-routes.test.ts` (modificado: um teste novo, o 8º da lista `^test(`, com o patch fixado pelo `@po`; `+26 −0`)
- `docs/stories/REL-FIX-125.contrato-503-de-cota-das-rotas-de-cadastro-e-de-inativar-em-teste-permanente-so-teste.md` (esta story)

## Validação do `@sm` (`story-draft-checklist`)

| Seção | Resultado | Nota |
|---|---|---|
| 1. Meta e contexto | PASS | meta, origem B-146 com linha, gate de origem, valor e "Problema em linguagem simples" |
| 2. Guia técnico | PASS | arquivo, linhas de rota e de teste conferidas na base `1617445`; protótipo e diff medidos |
| 3. Referências | PASS | plano `:196`, gate da `REL-FIX-063`, `REL-FIX-097`, testes vizinhos, com arquivo e linha |
| 4. Auto-contenção | PARTIAL | D1 a D7 são do `@po`; combinação de decisões não medida |
| 5. Testabilidade | PASS | ACs testáveis; 29 mutantes medidos com comando; regra "mortos na base seguem mortos" verificada nos cinco protótipos |
| 6. CodeRabbit | N/A | só roda no WSL do dono |

## Validação do `@po` (Pax, 2026-12-15)

**Veredito: GO, 9/10. Status Draft → Ready.**

**Como medi.** Pasta `/tmp/claude-0/s/944647417887/scratchpad/po-b146.MsxHQe/` (de `mktemp -d`, prefixo conferido antes de escrever). Cópias por `git archive 1617445` (e `1a47fc4` para o `main`), `web/node_modules` por link só nas cópias, Node v22.23.5. `final/` guarda o patch e o arquivo final; `tools/` guarda `mkhead.py` (gera o arquivo final e a variante de controle Hn), `mutants.py` (os 29 do `@sm` mais 10 meus) e `runmut.sh` (até 3 em paralelo, 120 s por execução); `out/` guarda os logs. "Arquivo" = `node --experimental-strip-types --test tests/unit/iter003-tutores-pets-routes.test.ts` (em `web/`); "suíte" = `npm test` da raiz da cópia.

**Base conferida.** O arquivo de teste tem o mesmo blob em `1617445` e em `1a47fc4` (`bcb1da7ede5f873d047848f07731c15c0b5ee1f9`); as quatro rotas, `server-rate-limit.ts`, `server-api-response.ts`, `support/fake-supabase.ts` e `support/route-module-hooks.mjs` têm o mesmo blob em `1617445`, `1a47fc4` e `2f0798d`. Entre `1617445` e `1a47fc4` só muda, em `web/`, `web/tests/unit/guardrails/erros-nos-componentes.test.ts`. Arquivo na base: 580 linhas, 20 testes, SHA-256 `a97cd03ef62c61588c9cf1002eaeaff04dd24f46538a4b326d1403c684f3406a`, 20/20. Suíte na base (`out/suite-base0.log`): **2808/2808**, "Piso de cobertura: OK.", exit 0.

SHA-256 das quatro rotas (AC6): `tutores/route.ts` `1f755c6a7d57ce14b72fc04bf38e6760d2ee756a1160b80b60a1d44f2a6fb415`; `tutores/[id]/route.ts` `7fd69c3e9dd6918b09e87f71a740fae54ab4dcb4dadddab57a3546d8644f7aac`; `pets/route.ts` `dad1e7ad81b7ed3b8e6684ed62697240cb0c159c79d7df1e416e18b8c986668e`; `pets/[id]/route.ts` `8a91bd7e32927257909d21de37eb159612cc2de487c887dbe4d3eb67f5d5618c` (todas em `web/src/app/api/`).

### Decisões

| D | Decisão | Medida que a sustenta |
|---|---|---|
| D1 | **Teste novo** (não estender `:225-237`) | o teste existente fica byte a byte igual (numstat `26 0`, a lista `^test(` só ganha uma linha); falhas por rota ficam no teste novo, sem misturar com o 429. Custo: +1 na suíte (2809) |
| D2 | **`deepEqual` do corpo**, contrato exato **de propósito**, declarado no comentário | mata `T-extra`, `P-extra`, `I-extra` e `TI-extra` (vivos na base e, os de campo a mais, vivos no P1). O arquivo já prende corpo exato por `deepEqual` no 400 de `VALIDATION` (`:220`) e no 201 (`:252`); acrescentar campo ao 503 passa a exigir mexer no teste (declarado em "Reprova") |
| D3 | **`p_scope` dentro** (lista exata `[{ name, args: { p_scope } }]`) | mata `P-scope`, `I-scope` e `TI-scope` (vivos na base e na variante Hn, sem a lista); `T-scope` já morria na base por `:273`, que prende `args` exatos `{ p_scope: 'tutores_mutation' }` no sucesso. Renomear escopo ou dar escopo próprio a uma rota passa a exigir mexer no teste (declarado) |
| D4 | **Conferir as RPCs do cliente do usuário** (lista exata, que já inclui o nome) | sem ela (variante Hn) ficam vivos `T-uwrite`, `P-uwrite`, `I-uwrite`, `TI-uwrite` e os três escopos de pets e de edição de tutor; com ela, todos morrem. Reprova uma RPC a mais no cliente do usuário antes do 503 (declarado) |
| D5 | **`PATCH /api/tutores/[id]` dentro** | mata `TI-drop`, `TI-code`, `TI-text`, `TI-status`, `TI-write`, `TI-scope`, `TI-extra`, `TI-uwrite` (todos vivos na base); custa uma linha na lista de casos. B-198 não é aberta |
| D6 | **Texto fixado**: o patch abaixo | combinação medida inteira (arquivo, suíte, lint, typecheck, `check:migrations`, 39 mutantes, Q8 e Q9 na suíte) |
| D7 | **0,1 d mantido** (palpite do plano) | o patch está pronto; o `@dev` aplica e mede. Tempo de escrita não medido |

### Patch fixado (aplicável com `git apply` sobre `1617445`; também aplica sobre `1a47fc4`)

- Patch: SHA-256 `9e1cab8bc72f8977fbc9a97a6a6b1016a5959ce6655e7938db6e92a95196a9d8` (cópia em `/tmp/claude-0/s/944647417887/scratchpad/po-b146.MsxHQe/final/b146.patch`).
- `numstat`: `26	0	web/tests/unit/iter003-tutores-pets-routes.test.ts`.
- Arquivo final: SHA-256 `d2b89286bd1a996baabf89625df77d28ea48719feb075924062e833f9f29d202`, **606 linhas**, **21 testes** (cópia em `/tmp/claude-0/s/944647417887/scratchpad/po-b146.MsxHQe/final/iter003-tutores-pets-routes.test.ts`). `git apply --check` limpo sobre `1617445` e sobre `1a47fc4`; o arquivo resultante é igual (`cmp`) à cópia.
- Arquivo isolado na cabeça: **21 pass, 0 fail**. Suíte na cabeça (`out/suite-head3.log`): **2809 tests, 2809 pass**, 0 fail, 0 cancelled, 0 skipped, 0 todo, "Piso de cobertura: OK.", exit 0 (**base 2808 + 1**). Suíte em `1a47fc4` com o patch (`out/suite-mainp.log`): **2809/2809**, "Piso de cobertura: OK.", exit 0.
- Na cabeça: `npm run lint` exit 0, `npm run typecheck` exit 0, `npm run check:migrations` exit 0 ("Migration integrity PASS: 46 active file(s)").
- Invisíveis (Cf, Zs fora de U+0020, CR): 0 no arquivo final e 0 no patch.

```diff
diff --git a/web/tests/unit/iter003-tutores-pets-routes.test.ts b/web/tests/unit/iter003-tutores-pets-routes.test.ts
index bcb1da7..2d90316 100644
--- a/web/tests/unit/iter003-tutores-pets-routes.test.ts
+++ b/web/tests/unit/iter003-tutores-pets-routes.test.ts
@@ -236,6 +236,32 @@ test('rotas de tutores/pets: rate limit (429/503) acontece antes do cliente serv
   assert.equal(unavailable.serviceClientsCreated(), 0)
 })
 
+// REL-FIX-125 (B-146, TEST-RF63-01): com o contador de cota indisponível, as quatro rotas
+// deste arquivo (cadastro e edição de tutor e de paciente) respondem 503 antes de criar
+// o cliente service role. O corpo é conferido inteiro de propósito (contrato exato: um
+// campo a mais reprova). As RPCs do cliente do usuário são conferidas por nome e argumento
+// porque o dublê devolve erro sem lançar para outra RPC: neste teste, só a lista exata
+// acusa uma RPC de gravação por esse cliente ou o escopo do contador trocado.
+test('rotas de tutores/pets (B-146): contador de cota indisponível → 503 RATE_LIMIT_UNAVAILABLE com o corpo exato, sem service role nem RPC de gravação', async () => {
+  captureTelemetry()
+  const cases: Array<[string, string, () => Promise<Response>]> = [
+    ['POST /api/tutores', 'tutores_mutation', () => tutoresRoute.POST(jsonRequest('/api/tutores', 'POST', tutorBody))],
+    ['PATCH /api/tutores/[id]', 'tutores_mutation', () => tutorRoute.PATCH(jsonRequest(`/api/tutores/${SYNTHETIC.tutorA}`, 'PATCH', { nome: 'Tutor Sintetico' }), idParams(SYNTHETIC.tutorA))],
+    ['POST /api/pets', 'pets_mutation', () => petsRoute.POST(jsonRequest('/api/pets', 'POST', petBody))],
+    ['PATCH /api/pets/[id]', 'pets_mutation', () => petRoute.PATCH(jsonRequest(`/api/pets/${SYNTHETIC.petA}`, 'PATCH', { status_paciente: 'inativo' }), idParams(SYNTHETIC.petA))],
+  ]
+  for (const [rotulo, scope, call] of cases) {
+    const ctx = setup({ rateLimit: 'unavailable' })
+    const response = await call()
+    const { body } = await readJson(response)
+    assert.equal(response.status, 503, rotulo)
+    assert.deepEqual(body, { ok: false, error: 'Não foi possível validar o limite da operação.', code: 'RATE_LIMIT_UNAVAILABLE' }, rotulo)
+    assert.equal(ctx.serviceClientsCreated(), 0, rotulo)
+    assert.equal(ctx.service.rpcCalls().length, 0, rotulo)
+    assert.deepEqual(ctx.user.rpcCalls(), [{ name: 'consume_clinical_rate_limit', args: { p_scope: scope } }], rotulo)
+  }
+})
+
 // ---------------------------------------------------------------------------
 // Sucesso: contrato das RPCs (D1 = i).
 // ---------------------------------------------------------------------------
```

### Texto exato dos comentários do teste, frase por frase

| Frase | Como foi verificada |
|---|---|
| "REL-FIX-125 (B-146, TEST-RF63-01):" | a linha da B-146 é `docs/plano-conclusao-2026-12.md:196`; `TEST-RF63-01` aparece no gate `docs/qa/gates/REL-FIX-063-*.yml` (grep: 10 ocorrências) |
| "com o contador de cota indisponível, as quatro rotas deste arquivo (cadastro e edição de tutor e de paciente) respondem 503" | o arquivo importa exatamente quatro rotas (`:21-24`: `tutores`, `tutores/[id]`, `pets`, `pets/[id]`; `POST` e `PATCH`); o teste passa na cabeça (21/21) e `*-status` das quatro morrem. Não diz "todas as rotas que gravam paciente": `pets/[id]/obito` também grava e fica fora (já tem o contrato no próprio teste) |
| "antes de criar o cliente service role." | `T-client`, `P-client`, `I-client`, `TI-client` (cliente criado antes da cota) morrem na cabeça; `*-write` (RPC do service role antes do 503) morrem |
| "O corpo é conferido inteiro de propósito (contrato exato: um campo a mais reprova)." | `T-extra`, `P-extra`, `I-extra`, `TI-extra` (campo `detail` a mais) morrem na cabeça e vivem na base |
| "As RPCs do cliente do usuário são conferidas por nome e argumento" | a asserção é `deepEqual` de `[{ name: 'consume_clinical_rate_limit', args: { p_scope: scope } }]` |
| "porque o dublê devolve erro sem lançar para outra RPC:" | leitura de `:59-62` (devolve `{ data: null, error: { code: '42501' } }`); medida: na variante Hn (sem a lista) os quatro `*-uwrite` ficam vivos |
| "neste teste, só a lista exata acusa uma RPC de gravação por esse cliente ou o escopo do contador trocado." | Hn: vivos `T-uwrite`, `P-uwrite`, `I-uwrite`, `TI-uwrite`, `P-scope`, `I-scope`, `TI-scope`; `T-scope` morre em Hn, mas pelo teste "POST /api/tutores chama create_tutor…" (`:243` na base; `not ok 9` na saída), não por este. Gravação em **tabela** pelo cliente do usuário (`T-uinsert`, `I-uinsert`) morre mesmo sem a lista (o dublê não implementa `insert` e a rota não devolve 503); por isso a frase diz "RPC de gravação" |

Nome do teste: `rotas de tutores/pets (B-146): contador de cota indisponível → 503 RATE_LIMIT_UNAVAILABLE com o corpo exato, sem service role nem RPC de gravação` (segue o prefixo "rotas de tutores/pets" do arquivo).

### Formas válidas e plausíveis

**Reprova, de propósito (declarado):** campo a mais no corpo do 503 (D2); outro texto de `error`, outro `code`, outro status (a linha B-146 pede `error` exato; o texto é o mesmo do óbito); renomear o escopo do contador ou dar escopo próprio a uma das rotas (D3; `:273` já prende o de `POST /api/tutores`); argumento a mais em `consume_clinical_rate_limit` ou qualquer outra RPC do cliente do usuário antes do 503 (D4); criar o cliente service role antes da cota.

**Não reprova (medido):** `Retry-After` acrescentado ao 503 (`T-header` vivo na base e na cabeça; não é erro). **Não reprova (por leitura, não medido por mutante):** `Cache-Control` e outros cabeçalhos do 503; mover a cota para depois da validação do corpo (com corpo válido o 503 continua); mudar o evento de telemetria `rate_limit_unavailable`.

### Mutantes para `@dev` e `@qa` (39; resultado do arquivo; "morto" = ao menos um teste falha)

Aplicados por `tools/mutants.py` (cada troca confere que o texto antigo aparece uma vez) e rodados por `tools/runmut.sh`; saídas `out/mut-base.txt`, `out/mut-head3.txt`, `out/mut-hn3.txt`. Os 29 primeiros são os do `@sm` (Q8 e Q9 do gate da `REL-FIX-063`); os 10 marcados com * são do `@po`.

| Id | Mutante | Base | Cabeça |
|---|---|---|---|
| Q8 | `POST /api/tutores` sem o bloco do 503 (grava) | VIVO (20/20) | morto (20 pass, 1 fail) |
| Q9 | `PATCH /api/pets/[id]`: 503 com `code` `RATE_LIMITED` | VIVO (20/20) | morto (20 pass, 1 fail) |
| T-code / T-text / T-status | `POST /api/tutores`: `code` `RATE_LIMITED` / `error` "Limite indisponível." / status 500 | VIVO | morto |
| T-client | `POST /api/tutores`: cliente service role antes da cota | morto | morto |
| T-write | `POST /api/tutores`: `create_tutor` pelo service role antes do 503 | VIVO | morto |
| T-scope | `POST /api/tutores`: escopo `pets_mutation` | morto | morto |
| T-extra | `POST /api/tutores`: campo `detail` a mais no corpo | VIVO | morto |
| T-uwrite | `POST /api/tutores`: `create_tutor` pelo cliente do usuário antes do 503 | VIVO | morto |
| T-uinsert * | `POST /api/tutores`: `insert` em `tutores` pelo cliente do usuário antes do 503 | VIVO | morto |
| T-header * | `POST /api/tutores`: `Retry-After: 30` no 503 | VIVO | **VIVO (declarado, não é erro)** |
| P-drop | `POST /api/pets` sem o bloco do 503 | morto | morto |
| P-code / P-text | `POST /api/pets`: `code` / `error` trocados | VIVO | morto |
| P-status / P-client / P-write | `POST /api/pets`: status 500 / cliente antes / `create_pet` antes | morto | morto |
| P-scope | `POST /api/pets`: escopo `tutores_mutation` | VIVO | morto |
| P-extra * | `POST /api/pets`: campo a mais | VIVO | morto |
| P-uwrite | `POST /api/pets`: `create_pet` pelo cliente do usuário | VIVO | morto |
| I-drop / I-text / I-status / I-write | `PATCH /api/pets/[id]`: sem bloco / `error` / status 500 / `update_pet` antes | VIVO | morto |
| I-client | `PATCH /api/pets/[id]`: cliente antes | morto | morto |
| I-scope | `PATCH /api/pets/[id]`: escopo `tutores_mutation` | VIVO | morto |
| I-extra * | `PATCH /api/pets/[id]`: campo a mais | VIVO | morto |
| I-uwrite | `PATCH /api/pets/[id]`: `update_pet` pelo cliente do usuário | VIVO | morto |
| I-uinsert * | `PATCH /api/pets/[id]`: `insert` em `pets` pelo cliente do usuário | VIVO | morto |
| TI-drop / TI-code / TI-text | `PATCH /api/tutores/[id]`: sem bloco / `code` / `error` | VIVO | morto |
| TI-client | `PATCH /api/tutores/[id]`: cliente antes | morto | morto |
| TI-status * / TI-write * | `PATCH /api/tutores/[id]`: status 500 / `update_tutor` pelo service role antes | VIVO | morto |
| TI-scope * | `PATCH /api/tutores/[id]`: escopo `pets_mutation` | VIVO | morto |
| TI-extra * / TI-uwrite * | `PATCH /api/tutores/[id]`: campo a mais / `update_tutor` pelo cliente do usuário | VIVO | morto |

Contagem: base **8 mortos de 39** (T-client, T-scope, P-drop, P-status, P-client, P-write, I-client, TI-client); cabeça **38 de 39** (vivo só `T-header`). **Morre na base e vive na cabeça: nenhum** (conferido por script). Controle Hn (cabeça sem a lista das RPCs do usuário): 31 de 39 (vivos: os quatro `*-uwrite`, `P-scope`, `I-scope`, `TI-scope`, `T-header`). Q8 e Q9 **na suíte** da cabeça: cada um **2809 tests, 2808 pass, 1 fail**, exit 1, "Piso de cobertura: OK.", e o único teste que falha é o novo (`out/suite-Q8-3.log`, `out/suite-Q9-3.log`).

### Regra de parada para o gate

- A varredura de mutantes é **declarada não exaustiva**. A união medida é a dos 39 acima (29 do `@sm` e 10 do `@po`) mais Q8 e Q9 na suíte inteira e o controle Hn.
- Achado **low** fora dessa união (outro mutante vivo que não seja forma errada já declarada, cabeçalho, telemetria, ordem com corpo válido) vira **linha nova no plano**, sem reabrir a story.
- **FAIL** só para: (1) caso novo errado (o teste afirma algo que a rota não faz, ou falha na base limpa); (2) comentário falso (alguma frase da tabela acima não se sustenta por medida); (3) mutante que morre na base e vive na cabeça; (4) forma válida e plausível reprovada **sem** estar em "Reprova, de propósito (declarado)".
- Divergência só de número (por exemplo `main` com outra contagem de base) não é FAIL: vale base do `main` mais 1.

### Checklist de 10 pontos

| # | Ponto | Resultado |
|---|---|---|
| 1 | Título claro | PASS (reescrito: quatro rotas, só teste) |
| 2 | Descrição completa | PASS ("Problema" em linguagem simples e no código, com linhas) |
| 3 | ACs testáveis | PASS (AC1 a AC8 com número, SHA-256 e comando) |
| 4 | Escopo dentro e fora | PASS (um arquivo de teste; fora: `web/src`, óbito, cabeçalhos, telemetria) |
| 5 | Dependências | PASS (nenhuma; base e `main` conferidos com o mesmo arquivo e as mesmas rotas) |
| 6 | Estimativa | PARTIAL (0,1 d é palpite do plano; tempo de escrita não medido) |
| 7 | Valor | PASS (fecha `TEST-RF63-01`; a tela depende de "nada gravado" no 503) |
| 8 | Riscos | PASS (texto exato, escopo exato, lista exata, colisão de merge) |
| 9 | Critério de pronto | PASS (AC7, regra de parada) |
| 10 | Alinhamento com a fonte | PASS (linha B-146 `:196`; a quarta rota e o escopo vão além da linha por decisão D3 e D5, registradas na linha proposta) |

Nota 9/10 (o ponto 6 é PARTIAL). CodeRabbit: N/A (só no WSL do dono).

### Não conferido pelo `@po`

- CI e o Node 22.18.0 do CI (aqui v22.23.5); CodeRabbit.
- Qual chamada da tela usa `PATCH /api/pets/[id]` para inativar (o caso usa `{ status_paciente: 'inativo' }`, aceito pela rota: o teste passa).
- Mutantes de cabeçalho além de `Retry-After`, de telemetria e de ordem (cota depois da validação do corpo); `server-rate-limit.test.ts` e `iter003-security-events.test.ts` não lidos.
- Diagnóstico SYNAPSE (`diagnose-synapse`) que veio anexado ao pedido: fora da missão, não rodado.
- Tempo real de escrita (D7).

## Dev Agent Record

**Agente:** Dex (`@dev`), 2026-12-15, modo YOLO. Worktree `wt-b146`, branch `local/b146`, cabeça antes da implementação `c3b2321`; Node v22.23.5. Pasta de trabalho `/tmp/claude-0/s/944647417887/scratchpad/dev-b146.AwafXx/` (de `mktemp -d`, prefixo conferido antes de escrever): `b146-from-story.patch`, `tools/mut_dev.py` (os 39 mutantes reescritos pelo `@dev`, 4 workers, 120 s por execução; cada troca exige uma ocorrência e a lista de ids é conferida contra os 39 da tabela), `tools/apply_one.py` (Q8 e Q9 para a suíte), `out/` (logs). Cópias por `git archive` fora da árvore: `base/w1..w4` (`1617445`) e `head/w1..w4` (`c3b2321` mais o patch), `web/node_modules` por link só nelas.

### Aplicação do patch (AC1, AC2, AC6)

| Medida | Resultado |
|---|---|
| Patch extraído da story (bloco `diff` de "Patch fixado") contra a cópia do `@po` | `cmp` igual; SHA-256 dos dois `9e1cab8bc72f8977fbc9a97a6a6b1016a5959ce6655e7938db6e92a95196a9d8` |
| `git apply --check` e `git apply` no worktree | limpos |
| `git diff --numstat` | `26	0	web/tests/unit/iter003-tutores-pets-routes.test.ts` |
| Arquivo final | SHA-256 `d2b89286bd1a996baabf89625df77d28ea48719feb075924062e833f9f29d202`, 606 linhas, 21 linhas `^test(`; `cmp` igual à cópia do `@po` |
| Lista `^test(` contra `1617445` | `diff` só acrescenta a 8ª linha (o teste novo); 0 `.skip(`, `.todo(` ou `.only(` |
| Arquivo isolado | base 20/20; cabeça **21 pass, 0 fail** |
| Rotas (AC6) | SHA-256 das quatro rotas no worktree, na base e na cabeça iguais aos de "Validação do `@po`"; `git diff --name-only 1617445`: só o arquivo de teste e esta story |

### Mutantes (AC3, AC4)

`tools/mut_dev.py`, saídas `out/mut-base.txt` e `out/mut-head.txt`. **Base: 8 mortos de 39** (T-client, T-scope, P-drop, P-status, P-client, P-write, I-client, TI-client). **Cabeça: 38 de 39**, vivo só `T-header` (21/21, declarado). **Morre na base e vive na cabeça: nenhum** (conferido por script). Veredito e contagens `pass`/`fail` de cada mutante iguais aos de `po-b146.MsxHQe/out/mut-base.txt` e `out/mut-head3.txt` (comparação por script: nenhuma divergência). Q8 e Q9 no arquivo da cabeça: 20 pass, 1 fail cada. Q8 e Q9 **na suíte** da cabeça (cópia `head/w1`, um de cada vez): cada um **2809 tests, 2808 pass, 1 fail**, exit 1, "Piso de cobertura: OK."; o único teste que falha é o novo (`out/suite-Q8.log`, `out/suite-Q9.log`).

Durante a rodada dos mutantes o ambiente avisou que o kernel matou um processo por falta de memória (sem dizer qual). Nenhuma linha saiu sem resumo `# pass`/`# fail` nem com `TIMEOUT`, e todas as 78 linhas coincidem com as do `@po`; não reexecutei com menos workers.

### Gate (AC7), da raiz do worktree, com link temporário de `web/node_modules` (removido antes do commit)

| Comando | Resultado |
|---|---|
| `npm run lint` | exit 0 |
| `npm run typecheck` | exit 0 |
| `npm test` | **2809 tests, 2809 pass**, 0 fail, 0 cancelled, 0 skipped, 0 todo, "Piso de cobertura: OK.", exit 0 (base 2808 + 1) |
| `npm run check:migrations` | exit 0, "Migration integrity PASS: 46 active file(s)" |

### Decisões e notas

- IDS: REUSE do patch fixado pelo `@po` (nenhuma linha escrita pelo `@dev` no arquivo de teste); o roteiro de mutantes é do `@dev`, com as trocas da tabela do `@po`.
- `[AUTO-DECISION]` Trailer do commit: o do lembrete do sistema (aceito pelo pedido do orquestrador), no lugar do da regra comum 9.
- Invisíveis (AC8): varredura por Python (Cf, Zs fora de U+0020, CR) no arquivo de teste e nesta story antes do commit: 0.
- CodeRabbit e diagnóstico SYNAPSE anexados ao pedido: não rodados (CodeRabbit só no WSL do dono; SYNAPSE fora da missão).

### Não conferido pelo `@dev`

- CI e o Node 22.18.0 do CI; CodeRabbit; E2E.
- Rodada dos mutantes com menos de 4 workers depois do aviso de falta de memória.
- Suíte inteira em `1a47fc4` (`main`) com o patch (só o `@po` mediu).

## QA Results

**Revisor:** Quinn (`@qa`), 2026-12-15, iteração 1. **Decisão: CONCERNS (não bloqueante; aprova com ressalva).** Gate: `docs/qa/gates/REL-FIX-125-contrato-503-de-cota-das-rotas-de-cadastro-e-de-inativar-em-teste-permanente-so-teste.yml`.

Medido pelo `@qa` (worktree `94e330d` e cópias `git archive` em `/tmp/claude-0/s/944647417887/scratchpad/qa-b146.GzaJZk/`; Node v22.23.5; no máximo 2 processos em paralelo):

| Item | Resultado |
|---|---|
| Arquivo de teste | SHA-256 `d2b89286bd1a996baabf89625df77d28ea48719feb075924062e833f9f29d202`, 606 linhas, `cmp` igual à cópia do `@po`; diff igual ao patch fixado (SHA-256 `9e1cab8b…`) |
| AC1 | numstat `26 0`; 20 nomes antigos iguais e na mesma ordem, o novo é a 8ª linha `^test(`; 0 `.skip(`/`.todo(`/`.only(` |
| AC6 | `git diff --name-only 1617445`: o teste e a story; `web/src` sem diff; SHA-256 das quatro rotas iguais aos da "Validação do `@po`"; arquivo, rotas e dublê com o mesmo blob em `1617445` e `1a47fc4` |
| AC7 | `lint` 0, `typecheck` 0, `npm test` 2809/2809 (0 fail, 0 skipped, 0 todo), "Piso de cobertura: OK.", `check:migrations` PASS (46) |
| AC3 | Q8 e Q9 na suíte (um por vez): 2809 tests, 2808 pass, 1 fail, exit 1; só o teste novo falha |
| Mutantes próprios | 80 (20 por rota: status, `ok`, `code`, texto, fallthrough para 429, fail-open, service role no ramo, gravação pelo service role, pelo cliente do usuário e em tabela, cota em dobro, escopo, campo a mais, e 4 formas válidas). Base 9 mortos; cabeça 64 de 64 formas erradas mortas; **morre na base e vive na cabeça: nenhum** |
| Controle sem a lista das RPCs do usuário | gravação pelo cliente do usuário viva nas quatro rotas; escopo e cota em dobro vivos em três (em `POST /api/tutores` morrem pelo teste do sucesso): a frase "neste teste, só a lista exata acusa…" é verdadeira |
| Comentário | as sete frases se sustentam por medida (ver `texto_exato.comentarios` do gate) |
| Falso positivo | `Retry-After`, chaves em outra ordem e leitura do corpo antes da cota passam; nada válido reprovado fora da lista declarada |
| AC8 | 0 invisível no teste e na story; dados sintéticos |

**Regra de parada:** nenhum dos quatro motivos de FAIL. Achado low fora da união (TEST-RF125-01): trocar `privateApiJson` por `Response.json` no 503 (sem `Cache-Control: no-store`, `Expires`, `Pragma`) passa o arquivo nas quatro rotas, base e cabeça, e a suíte inteira (2809/2809). Vira a linha nova **B-198** (texto no gate, `closure_proposals.linha_b_198`), sem reabrir a story. `linha_b_146` do gate é cópia byte a byte de "Textos para o plano" (1 linha física, 7 barras, `{PR}`/`{merge}`/`{CI}`).

**Condições:** COND-RF125-01 (rebase sobre o `main`, SHA-256 do arquivo, CI com base do `main` + 1); COND-RF125-02 (B-146 e B-198 no plano no mesmo PR).

**Não conferido pelo `@qa`:** CI e Node 22.18.0; suíte em `1a47fc4` com o patch e suíte da base (números do `@po`); os 39 mutantes pelo roteiro do `@po`/`@dev` (o `@qa` usou só os 80 próprios, das mesmas classes); validação inteira antes da cota; telemetria; CodeRabbit (só WSL do dono); diagnóstico SYNAPSE e checklist-runner anexados ao pedido (fora da missão). Status fica InReview; o Done é do orquestrador depois do merge. O checkbox da tarefa do `@qa` em "Tarefas" não foi marcado (o `@qa` só edita QA Results e Change Log).

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-15 | 0.1 | Rascunho (Draft) da `REL-FIX-125`, item B-146 do plano, sobre `1617445`: medidas refeitas (suíte 2808; arquivo 20 testes; Q8 e Q9 ainda vivos, cada um na suíte inteira), cinco protótipos medidos (P1 +23 −0, suíte 2809), 29 mutantes, decisões D1 a D7 sem escolha, linhas B-146, B-198 e B-199 propostas | River (`@sm`) |
| 2026-12-15 | 0.2.0 | Validated GO (9/10) — Status: Draft → Ready. D1 teste novo; D2 `deepEqual` do corpo; D3 `p_scope` dentro; D4 lista exata das RPCs do usuário; D5 quarta rota dentro; D6 patch fixado (+26 −0; arquivo final SHA-256 `d2b89286bd1a996baabf89625df77d28ea48719feb075924062e833f9f29d202`); D7 0,1 d. Título, ACs, Tarefas e "Textos para o plano" reescritos; 39 mutantes; suíte 2809 | Pax (`@po`) |
| 2026-12-15 | 0.3.0 | Implementada — Status: Ready → InReview. Patch fixado aplicado com `git apply` (patch e arquivo final com os SHA-256 do `@po`; numstat `26 0`; 606 linhas; 21/21); 39 mutantes refeitos por roteiro próprio (base 8, cabeça 38, nenhum que morre na base vive na cabeça); Q8 e Q9 na suíte 2808 de 2809; gate da raiz verde (suíte 2809/2809); Dev Agent Record e File List | Dex (`@dev`) |
| 2026-12-15 | 0.4.0 | QA gate CONCERNS (não bloqueante), iteração 1: SHA-256, numstat `26 0`, 21 testes, suíte 2809/2809 e gate da raiz medidos pelo `@qa`; Q8 e Q9 na suíte 2808 de 2809; 80 mutantes próprios (64 de 64 formas erradas mortas na cabeça, nenhum que morre na base vive na cabeça); achado low TEST-RF125-01 (503 sem cabeçalhos privados passa a suíte) vira B-198 proposta; status segue InReview | Quinn (`@qa`) |
