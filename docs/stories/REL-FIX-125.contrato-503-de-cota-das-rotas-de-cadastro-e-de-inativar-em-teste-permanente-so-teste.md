# REL-FIX-125 — Contrato 503 de cota indisponível das rotas de cadastro de tutor e de paciente e de edição do paciente em teste permanente: `POST /api/tutores`, `POST /api/pets` e `PATCH /api/pets/[id]` (só teste)

**Status:** Draft (2026-12-15)
**Tipo:** só teste (SDC) · **Data:** 2026-12-15
**Origem:** item **B-146** de `docs/plano-conclusao-2026-12.md:196` (linha que começa com `| B-146 |`), aberta pelo gate da `REL-FIX-063` (B-101), achado low `TEST-RF63-01` (`docs/qa/gates/REL-FIX-063-*.yml`, `issues`), levado para a B-146 pela decisão D2 do `@po` da `REL-FIX-097` (B-116).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** 0,1 d (a do plano; palpite, não medido).
**Dependência:** nenhuma (a coluna do plano diz "—"). As rotas e o arquivo de teste não mudam nesta story.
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

## Decisões abertas para o `@po` (o `@sm` mediu, não escolheu)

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

Nenhuma mudança do produto. O arquivo de teste ganha um contrato (P1 por padrão do desenho; o `@po` fixa). Suíte: base do `main` mais o número de testes novos (P1: mais 1, 2809 sobre `1617445`; Ext: mais 0).

## Critérios de Aceitação

- **AC1 (nenhum teste afrouxado).** Os 20 testes existentes do arquivo seguem com os mesmos nomes e na mesma ordem; nenhuma linha existente de asserção é removida nem enfraquecida (`git diff --numstat` do arquivo: **0 linhas removidas** em A, C, D, E e F; em B só linhas acrescentadas); nenhum `.skip(`, `.todo(` nem `.only(` novo.
- **AC2 (o contrato, nas rotas da linha).** Para `POST /api/tutores`, `POST /api/pets` e `PATCH /api/pets/[id]`, com `setup({ rateLimit: 'unavailable' })`: `status` 503; `ok` falso; `code` `RATE_LIMIT_UNAVAILABLE`; `error` igual a "Não foi possível validar o limite da operação."; `serviceClientsCreated()` 0; `ctx.service.rpcCalls()` vazio; e, se D4 mantiver, as RPCs do cliente do usuário são exatamente `['consume_clinical_rate_limit']`. Cada asserção leva o rótulo da rota para a falha dizer qual rota quebrou.
- **AC3 (Q8 e Q9).** Aplicados em cópia da cabeça, Q8 e Q9 **falham** o arquivo (hoje vivos: 20/20 cada na base). Registrar o resultado de cada um e o número de testes que falham.
- **AC4 (a regra do pedido).** Nenhum mutante que morre na base vive na cabeça: T-client, T-scope, P-drop, P-status, P-client, P-write, I-client e TI-client seguem mortos (medida por `tools/runmut.sh` sobre a lista dos 29, comparando base e cabeça). O `@dev` refaz a lista inteira na cabeça final.
- **AC5 (forma válida).** O teste não reprova nenhuma forma da lista "reprova (declaradas)" além das que o `@po` aceitou em D2 a D4; o `@dev` registra a lista final de formas que reprova e de formas que não reprova.
- **AC6 (rotas intactas).** `web/src` sem diff (`git diff --name-only` contra `1617445` dá só o arquivo de teste e a story); as três rotas e a quarta com o mesmo SHA-256.
- **AC7 (gate).** `npm run lint`, `npm run typecheck` e `npm test` verdes da raiz; suíte **base do `main` mais os testes novos** (P1: 2809 sobre `1617445`); "Piso de cobertura: OK."; `npm run check:migrations` verde.
- **AC8 (higiene).** Dados sintéticos, sem PII (`SYNTHETIC.*`, "Pet Sintetico", "Tutor Sintetico"); nenhum caractere invisível literal no arquivo de teste nem na story (Cf, Zs fora de U+0020, CR).

## Textos para o plano

O `@po` ainda não escolheu D1 a D5. As linhas abaixo são **propostas** (uma linha física, 6 colunas, 7 barras; conferido por script), para o orquestrador trocar `{PR}`, `{merge}` e `{CI}` quando a story estiver Done. Os números da B-146 são os do protótipo **P1**; mudam com as decisões.

**B-146 (fechamento):**

```text
| B-146 | **Implementada pela REL-FIX-125** (PR {PR}, merge {merge}, CI {CI}; story `REL-FIX-125`, GO do `@po`; muda só `web/tests/unit/iter003-tutores-pets-routes.test.ts` (+23 −0, um teste novo, sem editar nem tirar teste existente) e a story; `web/src` sem diff; suíte 2809 (base `1617445` 2808 mais 1)): para `POST /api/tutores`, `POST /api/pets` e `PATCH /api/pets/[id]`, contador de cota indisponível dá 503 com `ok` falso, `code` `RATE_LIMIT_UNAVAILABLE` e `error` "Não foi possível validar o limite da operação.", zero cliente service role, zero RPC do service role e só `consume_clinical_rate_limit` no cliente do usuário; Q8 e Q9 do gate da `REL-FIX-063` (vivos na base: 2808 de 2808 na suíte) morrem; dos 29 mutantes medidos, 23 morrem na cabeça (os 8 que já morriam na base entre eles); vivos e declarados na story: corpo do 503 com campo a mais, escopo do contador nas duas rotas de pets e a rota `PATCH /api/tutores/[id]` (fora da linha). Os números valem para o protótipo P1 da story; mudam conforme as decisões D1 a D5 do `@po`. Texto original da linha: Contrato 503 de cota das rotas de cadastro e de inativar em teste permanente (TEST-RF63-01, low, gate da `REL-FIX-063`), só teste: em `web/tests/unit/iter003-tutores-pets-routes.test.ts`, para `POST /api/tutores`, `POST /api/pets` e `PATCH /api/pets/[id]`, cota indisponível dá 503 com `code` `RATE_LIMIT_UNAVAILABLE`, `error` exato da rota, zero cliente service role e zero RPC de gravação (hoje `:225-237` só confere o 503 de `POST /api/pets` e o cliente service role, sem `code` nem `error`). Nenhuma rota muda. Baixa prioridade. Origem: `REL-FIX-097` (D2 do `@po`) | `@sm` `@po` `@dev` `@qa` | — | 0,1 d (palpite) | Os três contratos prendem status, `code`, `error` e a ausência de gravação; os mutantes Q8 e Q9 do gate da `REL-FIX-063` morrem; nenhum teste existente afrouxado; `lint`, `typecheck` e `test` verdes |
```

**B-198 (só se D5 = fora):**

```text
| B-198 | Contrato 503 de cota de `PATCH /api/tutores/[id]` (`tutores/[id]/route.ts:90-95`) em teste permanente, só teste, em `web/tests/unit/iter003-tutores-pets-routes.test.ts`: a rota tem o mesmo bloco das três da B-146 e hoje nenhum teste do repositório a cobre com cota indisponível (mutantes TI-drop, TI-code e TI-text vivos na base; o protótipo P2 da `REL-FIX-125` mata os três com uma linha a mais na lista de rotas, +24 −0 no total). Só entra como linha se o `@po` deixar a rota fora da `REL-FIX-125` (D5). Baixa prioridade. Origem: `REL-FIX-125` (D5 do `@po`) | `@sm` `@po` `@dev` `@qa` | B-146 | 0,05 d (palpite) | `PATCH /api/tutores/[id]` com cota indisponível dá 503 `RATE_LIMIT_UNAVAILABLE` com o `error` da rota, sem cliente service role nem RPC de gravação; TI-drop, TI-code e TI-text morrem; nenhum teste existente afrouxado; `lint`, `typecheck` e `test` verdes |
```

**B-199 (só se D3 = fora):**

```text
| B-199 | Escopo do contador de cota das rotas `POST /api/pets` e `PATCH /api/pets/[id]` em teste permanente, só teste, em `web/tests/unit/iter003-tutores-pets-routes.test.ts`: `iter003` só confere o escopo (`p_scope`) de `POST /api/tutores` (`:273`); trocar `pets_mutation` por `tutores_mutation` nas duas rotas de pets passa a suíte inteira (mutantes P-scope e I-scope vivos na base e no P1; o protótipo P1s da `REL-FIX-125` mata os dois, +23 −0). Só entra como linha se o `@po` deixar o escopo fora da `REL-FIX-125` (D3). Baixa prioridade. Origem: `REL-FIX-125` (D3 do `@po`) | `@sm` `@po` `@dev` `@qa` | B-146 | 0,05 d (palpite) | O escopo consumido por `POST /api/pets` e por `PATCH /api/pets/[id]` é `pets_mutation`; P-scope e I-scope morrem; nenhum teste existente afrouxado; `lint`, `typecheck` e `test` verdes |
```

Nenhuma outra linha nova. Fica sem linha: T-extra (campo extra no corpo do 503), por ser decisão de estilo do teste (D2), sem forma concreta própria além do `deepEqual` já medido.

## Tarefas

- [ ] `@po` decide D1 a D7 e fixa o diff final (numstat, SHA-256) e a lista de mutantes.
- [ ] `@dev` escreve primeiro o teste e confere que, **com Q8 e Q9 aplicados em cópia**, ele falha (o vermelho da story); depois confere que passa na base.
- [ ] `@dev` mede os 29 mutantes na cabeça final (AC3, AC4), roda `lint`, `typecheck`, `test` e `check:migrations` da raiz (AC7), varre invisíveis (AC8) e atualiza a File List.
- [ ] `@qa` refaz Q8 e Q9 e a lista, e confere que `web/src` não mudou (AC6).

## Riscos

- **Texto exato preso em teste.** O `error` do 503 é conferido por igualdade; um ajuste de redação legítimo exige mexer no teste (e no teste do óbito, que já prende o mesmo texto). Declarado em AC2 e em D2.
- **Conferência dos nomes das RPCs do usuário (D4).** Reprova uma RPC a mais legítima no cliente do usuário antes do 503.
- **Dublê não lança para RPC desconhecida do cliente do usuário.** Sem a conferência dos nomes, uma gravação indevida por esse cliente não aparece (T-uwrite, P-uwrite, I-uwrite vivos no P1n).
- **Colisão de merge** com qualquer story que mexa no mesmo arquivo de teste: conferência do `numstat` depois de rebase. Não medi sobreposição com outras linhas do plano.

## Fora de escopo

- Qualquer mudança em `web/src` (as rotas ficam como estão), em `.github/`, em `supabase/` e em outros arquivos de teste.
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

Prevista (o `@dev` confirma; esta story não altera o arquivo):

- `web/tests/unit/iter003-tutores-pets-routes.test.ts` (o contrato 503 de cota; forma conforme D1 a D5)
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

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-15 | 0.1 | Rascunho (Draft) da `REL-FIX-125`, item B-146 do plano, sobre `1617445`: medidas refeitas (suíte 2808; arquivo 20 testes; Q8 e Q9 ainda vivos, cada um na suíte inteira), cinco protótipos medidos (P1 +23 −0, suíte 2809), 29 mutantes, decisões D1 a D7 sem escolha, linhas B-146, B-198 e B-199 propostas | River (`@sm`) |
