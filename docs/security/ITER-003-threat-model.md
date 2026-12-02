# ITER-003 — Threat model e especificação de implementação (Onda 0)

- **Story:** [`docs/stories/ITER-003.blindagem-e-isolamento.md`](../stories/ITER-003.blindagem-e-isolamento.md) (AC29, parte "antes")
- **Autor:** squad cyber-chief, 2026-12-02. Trabalho defensivo, só código e ambiente local/CI deste projeto.
- **Base factual:** migrations até `20261201120500` (37 arquivos). Policies, grants, funções e triggers foram conferidos no **banco local** com as 37 migrations aplicadas (`supabase_migrations.schema_migrations`: 37, última `20261201120500`), por consultas somente leitura a `pg_policies`, `information_schema.*_privileges`, `pg_proc`, `pg_trigger` e `pg_constraint`, e por três transações locais com `ROLLBACK` (troca de papel para `authenticated`/`anon`). Nada foi executado contra produção.
- **Sem PII, sem segredos.** Identificadores de teste são UUIDs sintéticos.

Legenda de códigos usados na matriz e nos testes:

| Código | Significado no Postgres | Como afirmar no pgTAP |
|---|---|---|
| `OK-A` | operação permitida, só sobre linhas da clínica A | `results_eq`/`is(count)` |
| `0` | sem erro, 0 linhas visíveis/afetadas (filtro de RLS `USING`) | `is_empty` / contagem antes e depois |
| `PRIV` | `42501` "permission denied for table/function" (falta de GRANT) | `throws_ok(..., '42501')` |
| `RLS` | `42501` "new row violates row-level security policy" (`WITH CHECK`) | `throws_ok(..., '42501')` |
| `FK` | `23503` (FK composta de mesma clínica) | `throws_ok(..., '23503')` |
| `NF` | `P0002` com mensagem `*_not_found` (sem revelar existência) | `throws_ok(..., 'P0002', 'laudo_not_found')` |

---

## 1. Ativos e fronteiras de confiança

### 1.1 Ativos

| Ativo | Onde vive | Sensibilidade |
|---|---|---|
| Cadastro de tutor (nome, CPF, telefone, e-mail, endereço) | `public.tutores` | PII (LGPD) |
| Pacientes, triagens, acompanhamentos, óbitos | `public.pets`, `triagens`, `follow_ups`, `pet_death_events` | dado clínico |
| Laudos (PDF) e resultados | bucket `laudos` (`storage.objects`), `public.laudos_pdf`, `exam_result_items` | dado clínico |
| Vínculo de equipe e papéis | `public.clinic_memberships`, `clinics`, `colaboradores` | autorização |
| Sessão e tokens de e-mail | cookies `sb-*`, `token_hash` em links | credencial |
| Chave `service_role`, `CRON_SECRET`, chave do provedor de IA | Vercel, Supabase (Edge), GitHub Actions | segredo |
| Cota de IA e contadores de rate limit | `profiles.ai_quota_*`, `private.clinical_rate_limit_windows` | custo |

### 1.2 Fronteiras

```
[Navegador] --(cookies sb-*, HTTPS)--> [Proxy Next: web/src/proxy.ts]
     |                                      |
     |  (chave anon + JWT do usuário)       v
     +-----> [Data API/PostgREST, schema public]   [Rotas web/src/app/api/*]
     +-----> [Supabase Auth] (login, cadastro,       |  cliente do usuário (RLS)
     |        recuperação: chamados do navegador)    |  service role só após autorizar
     +-----> [Storage: bucket laudos] (upload/leitura direta, policies)
     +-----> [Edge Function parse-laudo] (JWT do usuário)
[Vercel Cron] --(CRON_SECRET)--> /api/cron/*
[GitHub Actions] --(CRON_SECRET; hoje também SERVICE_ROLE)--> site / REST
[Painéis Supabase/Vercel] -- só o dono (fora de escopo de código; via runbook)
```

| # | Fronteira | Quem cruza | Controle vigente (verificado) |
|---|---|---|---|
| F1 | Navegador → proxy | qualquer um | `proxy.ts:45-139`: sessão para `/lab`, `/portal`, `/admin`; papel por `profiles.role` só para roteamento de página; matcher exclui estáticos (`:142-144`) |
| F2 | Navegador → Data API (anon key pública) | qualquer um com a anon key; usuário com JWT | Só `public` exposto (`config.toml:13`). `anon`: nenhum privilégio em tabela de `public`. `authenticated`: `SELECT` nas 11 tabelas e `INSERT`/`UPDATE` **por coluna** em `tutores`, `pets`, `triagens`, `follow_ups`, `colaboradores`, `profiles` (só `UPDATE`). RLS com FORCE nas 11 tabelas |
| F3 | Navegador → Storage | usuário com JWT | Só `reserved_upload_laudos` (INSERT) e `reserved_read_laudos` (SELECT), `TO authenticated`, via `private.can_access_reserved_laudo_object` (`20260718120000:425-451`). Sem policy de UPDATE/DELETE |
| F4 | Navegador → rotas `/api` | usuário com cookie | `authorizeClinicAccess` (`server-authorization.ts:106-140`), `assertSameOriginMutation` (`api-validation.ts:68-89`), `consume_clinical_rate_limit` |
| F5 | Rota → banco com service role | servidor | `createServiceClient` (`lib/supabase/service.ts:16-27`), hoje em 8 rotas, sempre após autorizar |
| F6 | Navegador → Edge Function | usuário com JWT | `parse-laudo/index.ts`: papel por `profiles.role`, limite por instância (`:639-643`), contador distribuído **falha aberto** (`:645-660`) |
| F7 | Agendadores → `/api/cron/*` | Vercel Cron, GitHub Actions | `CRON_SECRET` (`web/src/lib/cron-auth.ts`) |
| F8 | E-mail → `/auth/callback` | qualquer cliente que faça GET no link (inclusive scanner) | `verifyOtp` em GET (`auth/callback/route.ts:123-147`); limite em memória (`:106`) |
| F9 | GitHub Actions → Supabase REST | job agendado | `SUPABASE_SERVICE_ROLE_KEY` no GitHub (`supabase-keep-alive.yml:28`, uso em `:61-79`) |
| F10 | App legado → mesmo banco | projeto legado (S-02) | nenhum; objetos fora do repositório (`public.subscriptions`, `public.current_user_is_admin()`, bucket `assets`) |

### 1.3 Premissas que os testes precisam conhecer

1. **`session_user` no pgTAP é `postgres`** (conferido: `SET LOCAL ROLE authenticated` muda `current_user`, não `session_user`). As triggers `private.enforce_tenant_row_immutability`, `private.prevent_direct_pet_death_transition` e `public.prevent_profile_privilege_escalation` retornam cedo quando `SESSION_USER IN ('postgres', ...)` ou `request.jwt.claim.role = 'service_role'`. **Logo, no pgTAP essas triggers nunca bloqueiam.** O que bloqueia `UPDATE ... SET clinic_id` no teste é a falta de GRANT de coluna (`PRIV`), não a trigger. Nenhuma asserção do AC1 pode depender dessas triggers. **Consequência para o D3:** a trigger nova **não pode** ter bypass por `SESSION_USER = 'postgres'`, senão o pgTAP nunca a exercita.
2. **Caminho `service_role` pula as triggers de imutabilidade e de óbito** (mesmo bypass). Toda RPC nova executada por `service_role` (D1) tem de impor por conta própria: `clinic_id` e `created_by` vindos do servidor e nunca alteráveis, proibição de `status_paciente = 'obito'`/`data_obito` fora do fluxo de óbito.
3. `auth.uid()` lê `request.jwt.claim.sub` ou `request.jwt.claims->>'sub'`. Para o AC1: `SET LOCAL ROLE authenticated` + `set_config('request.jwt.claims', '{"sub":"<uuid>","role":"authenticated"}', true)`; `RESET ROLE` entre personas.
4. `anon` em tabela de `public` dá **erro** (`PRIV`), não conjunto vazio (conferido). Em `storage.objects` o `anon` tem GRANT de tabela (padrão da plataforma), então SELECT dá `0` e INSERT dá `RLS`.
5. `UPDATE`/`DELETE` em `storage.objects` por `authenticated`: não há policy, então o resultado é **0 linhas afetadas, sem erro**. O teste afirma a contagem antes e depois, não `throws_ok`.
6. `handle_new_user` cria `profiles.role = 'tutor'` para todo usuário novo (inclusive os do pgTAP). Para testes de rota que precisam de `profiles.role = 'vet'`, a fixture altera o papel como `postgres`.
7. A clínica padrão `00000000-0000-4000-8000-00000000c11c` (`active`, sem admin) existe em todo replay (`20260718100100:114-116`) — conferido no banco local.

---

## 2. Ameaças por superfície (STRIDE resumido) → controle → prova

Severidade: impacto × probabilidade no estado atual do repositório. "Prova" é o teste que fica no CI.

### 2.1 Isolamento entre clínicas (AC1–AC3, AC10)

| ID | Ameaça (STRIDE) | Estado atual | Controle exigido | Prova |
|---|---|---|---|---|
| T-ISO-1 | Vet A lê dado da clínica B pela Data API (I) | Mitigado por RLS + `has_clinic_role`; **não provado por teste comportamental** | manter | pgTAP AC1(b): `is_empty` como Vet A em cada tabela filtrando por linhas de B; controle positivo `OK-A` |
| T-ISO-2 | `INSERT` com `clinic_id` de outra clínica (T/E) | `WITH CHECK has_clinic_role(clinic_id, …)` | manter (ou fechar por D1) | `throws_ok` `RLS` (vigente) ou `PRIV` (D1 = i) |
| T-ISO-3 | `UPDATE` trocando `clinic_id`/`created_by` (T) | sem GRANT de coluna → `PRIV`; trigger de imutabilidade só em produção (ver 1.3.1) | manter; RPC do D1 não aceita essas chaves | `throws_ok` `PRIV`; para a RPC, `throws_ok` `22023` com chave proibida |
| T-ISO-4 | Referência cruzada (`pets.tutor_id`, `triagens.pet_id`, `follow_ups.triagem_id`, `colaboradores.supabase_uid`, `laudos_pdf.vet_id`) para objeto de B (T) | FKs compostas de mesma clínica (`fk_pets_tutor_same_clinic`, `fk_triagens_pet_same_clinic`, `fk_follow_ups_triagem_same_clinic`, `fk_colaboradores_membership_same_clinic` NOT VALID mas vale para linhas novas, `fk_laudos_pdf_vet_membership` NOT VALID idem) | manter | `throws_ok` `FK` (vigente) |
| T-ISO-5 | Usuário sem membership / membership inativa / clínica suspensa acessa (E) | `has_clinic_role` exige `c.status='active'` e `m.status='active'` | manter | AC1(e): `is_empty` em todas as tabelas; exceção esperada: a própria linha em `clinic_memberships` (ver matriz) |
| T-ISO-6 | Membership revogada no meio da sessão (E) | RLS e rotas reavaliam a cada requisição (sem cache) | manter; helper do AC11 não pode cachear membership | pgTAP: mesmo usuário, `UPDATE clinic_memberships SET status='inactive'` como `postgres`, depois `is_empty` como ele na mesma transação |
| T-ISO-7 | RPC `SECURITY DEFINER` chamada direto pela Data API (E) | wrappers `public.*` do contrato ITER-002 executáveis só por `service_role`; `private` não exposto | manter; funções novas seguem o padrão | AC1(h): `throws_ok` `PRIV` como `authenticated` e `anon`; como `service_role` com laudo de B → `NF` |
| T-ISO-8 | `service_role` com `p_actor_user_id` de outra clínica (servidor comprometido ou bug) (E) | `private.clinical_actor_role` e checagem de laudo na clínica | manter | AC1(h): `service_role`, `p_clinic_id` = A, laudo de B → `laudo_not_found`; `p_clinic_id` = B, ator Vet A → `laudo_not_found` |
| T-ISO-9 | Teste negativo que passa vazio (repúdio do controle) | — | controle positivo no mesmo arquivo; guarda de existência (AC2); prova de regressão | `web/tests/unit/` exige arquivo, `plan(` e nomes das tabelas |
| T-ISO-10 | Cookie de clínica ativa forjado (S/E) | `resolveActiveClinicResult` revalida membership ativa e clínica ativa (`server-clinic-context.ts:45-73`) | manter. **Achado (médio):** se o cookie aponta para clínica inválida, o código cai silenciosamente na primeira membership ativa (`:75-90`): uma mutação pode cair em clínica diferente da que o usuário vê na tela | Recomendo, no helper do AC11, que **mutação** com cookie presente e inválido responda 403 `CLINIC_REQUIRED` em vez de cair na primeira; teste de unidade do helper |

### 2.2 Storage e clínica ativa exige admin (AC4–AC6)

| ID | Ameaça | Estado atual | Controle exigido | Prova |
|---|---|---|---|---|
| T-STO-1 | Policy extra em `storage.objects` (criada à mão no painel ou pelo legado) abre leitura/escrita (I/T) | nenhuma verificação (só o verificador `08`) | D2: função de checagem + migration que aborta + pgTAP permanente | AC4 (ver §4.1, M1) |
| T-STO-2 | Policy aprovada com **nome** certo e **corpo** trocado (`USING (true)`) (T) | — | a checagem compara também `cmd`, `roles`, `permissive` e presença de `private.can_access_reserved_laudo_object` e `bucket_id = 'laudos'` | pgTAP: em transação, `DROP POLICY` + `CREATE POLICY reserved_read_laudos … USING (true)` → checagem acusa |
| T-STO-3 | Vet A grava/lê objeto com path da clínica B ou de reserva inexistente (T/I) | `can_access_reserved_laudo_object` exige path canônico de um `laudos_pdf` acessível | manter | AC1(g): `throws_ok` `RLS` no INSERT; `is_empty` no SELECT |
| T-STO-4 | Bucket público `assets` (legado) (I) | existe em produção, vazio (S-06) | runbook PROD-4 | verificador `08` + pós-checagem |
| T-ADM-1 | Clínica ativa fica sem administrador (ninguém consegue gerir equipe; operações de recuperação travam) (D) | sem trigger; produção com 0 admin (PROD-2) | D3 | AC5 (ver §4.1, M2) |
| T-ADM-2 | Duas transações concorrentes removem, cada uma, um dos dois últimos admins (T) | — | a função trava a linha da clínica (`SELECT … FOR UPDATE`) antes de contar | revisão de código + teste de unidade SQL não determinístico não exigido; registrar como requisito verificável por leitura |
| T-ADM-3 | Migration aborta em produção ou no replay por clínica ativa sem admin (D) | replay tem clínica padrão sem admin | D3: sem aborto; trigger só protege mudanças futuras; runbook verifica `ativas_sem_admin = 0` antes | replay verde (`supabase db reset`) |

### 2.3 Escrita direta pela Data API (AC7–AC10)

| ID | Ameaça | Estado atual | Controle exigido | Prova |
|---|---|---|---|---|
| T-DW-1 | Conta comprometida grava texto gigante em `tutores`/`pets`/… contornando a validação das rotas (D/T) | sem `CHECK` de tamanho; GRANT de INSERT/UPDATE por coluna | D1 = (i): revogar INSERT/UPDATE de `authenticated` + `CHECK` de tamanho como segunda barreira | AC8(a): `PRIV` direto; `23514` via RPC com texto acima do limite |
| T-DW-2 | Rajada de escritas pela Data API sem rate limit (D) | rotas limitam; Data API não | D1 = (i): caminho direto deixa de existir | AC8(b): `has_table_privilege('authenticated', t, 'INSERT')` e `has_any_column_privilege(..., 'INSERT'/'UPDATE')` falsos nas 5 tabelas |
| T-DW-3 | `recepcao` escreve `tutores`/`pets` pela Data API, rota não aceita (E, inconsistência) | policy aceita `recepcao` | D6 + D1: perde o caminho direto como todos; RPC não aceita `recepcao` | AC10(c): asserção explícita como `recepcao` (antes: `OK-A`; depois: `PRIV`); RPC como `service_role` com ator `recepcao` → `NF` |
| T-DW-4 | RPC de escrita (service role) pula as triggers de imutabilidade e de óbito (E) | — | RPC impõe as regras (ver 1.3.2) | pgTAP da RPC: patch com `clinic_id`, `created_by`, `status_paciente='obito'`, `data_obito` → `22023` |
| T-DW-5 | Mass assignment no patch (chaves não previstas) (T) | rotas têm `assertAllowedKeys` | RPC com lista fechada de chaves | pgTAP: chave desconhecida → `22023` |

### 2.4 Clínica ativa nas rotas (AC11–AC13)

| ID | Ameaça | Estado atual | Controle exigido | Prova |
|---|---|---|---|---|
| T-RT-1 | `profiles.role = 'vet'` sem membership chama rota clínica (E) | `authorizeClinicAccess` devolve `clinicId: null` sem bloquear (`server-authorization.ts:97-105`); 6 rotas não checam | helper único → 403 `CLINIC_REQUIRED` | teste de unidade AC13 |
| T-RT-2 | Membership `recepcao` passa nas rotas que só checam `clinicId` (E) | as 7 rotas com `CLINIC_REQUIRED` só testam `!authorization.clinicId` (ex.: `laudos/[id]/status/route.ts:31`) | helper exige `membershipRole ∈ {vet, clinic_admin}` | teste de unidade com `membershipRole: 'recepcao'` |
| T-RT-3 | Contador de rate limit ou cota consumido antes de negar por clínica (D) | `pets`, `tutores`, `reserve`, `export` consomem antes (`export/route.ts:84-90`) | ordem: autenticar → papel → clínica → (CSRF) → rate limit → corpo → mutação | teste de unidade: mock do contador não chamado quando 403 |
| T-RT-4 | Rota nova esquece o helper (E) | — | inventário de rotas (AC12) | teste de unidade AC12 |
| T-RT-5 | Páginas RSC de `/lab` com `activeClinic` nulo (I) | não verificado (fora de escopo) | revisão adversarial (Onda 4) | registrar disposição |

### 2.5 Autenticação e link de e-mail (AC14–AC18)

| ID | Ameaça | Estado atual | Controle exigido | Prova |
|---|---|---|---|---|
| T-AU-1 | Scanner/pré-visualização de e-mail faz GET no link e consome o token (D) | `verifyOtp` em GET | página intermediária; só POST verifica | teste de contrato: nenhum `verifyOtp` em ramo GET; `proxy.ts` manda `token_hash` para a página |
| T-AU-2 | Login-CSRF: atacante faz a vítima abrir link com token do atacante e a loga na conta dele (S) | GET autentica sem interação | POST com mesma origem **estrita** (exigir `Origin` ou `Sec-Fetch-Site: same-origin`; ausência dos dois → 403) | teste de unidade do handler POST com `Origin` externo, `Sec-Fetch-Site: cross-site` e sem cabeçalhos |
| T-AU-3 | Open redirect no `next` (S) | `safeInternalRedirectPath` (`route-authorization.ts:100-127`) rejeita `//`, `\`, controle, `/auth/*`, e `normalizePathname` decodifica 2 passes | preservar; o `next` atravessa a página como campo oculto e é **re-saneado no POST** | casos de teste: `//evil`, `/%2F%2Fevil`, `/%252F%252Fevil`, `/\evil`, `https://evil`, `/auth/callback`, `/lab?x=1` (aceito) |
| T-AU-4 | Token em URL vaza por Referer, histórico, analytics ou log (I) | `/auth/*` com `Referrer-Policy: no-referrer` (`next.config.ts:25-33`); PostHog desligado em `/auth` (`analytics-consent.ts:7-11`) | página nova **sob `/auth/`** (herda as duas proteções); `Cache-Control: no-store`; `X-Robots-Tag: noindex`; nenhum log com token, e-mail ou erro bruto | teste de unidade: rota sob `/auth/`; busca textual de `console.*` com `token` nos arquivos novos |
| T-AU-5 | Força bruta/credential stuffing sem MFA (S) | login direto do navegador ao Supabase (limites do Auth por IP do cliente); sem captcha | D5 (senha), captcha dormente (AC15), proteção contra senha vazada (runbook) | teste do TOML; testes do captcha |
| T-AU-6 | Cadastro aberto (`enable_signup = true`, `config.toml:183,228`) gera contas `tutor` em massa (D) | sem captcha | captcha (AC15); confirmação de e-mail ligada | mesmos |
| T-AU-7 | Chamadas de Auth feitas **pelo servidor** (`verifyOtp`, `exchangeCodeForSession` no callback) chegam ao Supabase com o IP da Vercel; o limite por IP do Auth passa a ser compartilhado por todos os usuários (D) e não protege por cliente | — | rate limit próprio por IP do cliente nessas rotas (D10) | AC20 |

### 2.6 Rate limit e Edge Function (AC19–AC21)

| ID | Ameaça | Estado atual | Controle exigido | Prova |
|---|---|---|---|---|
| T-RL-1 | Contador distribuído indisponível → Edge Function segue até o provedor de IA (D, custo) | falha aberta (`index.ts:654-655`); sem `SUPABASE_ANON_KEY`, bloco pulado (`:645-646`) | falha fechada 503, antes de baixar PDF, de `claim_laudo_ia` e do provedor; resposta vazia do RPC também conta como indisponível | função pura em `contracts.ts`, 5 casos (permitido, limitado, erro, chave ausente, linhas vazias) |
| T-RL-2 | `x-forwarded-for`/`x-real-ip` forjado troca a chave do limite a cada requisição (S) | `ip-rate-limit.ts:9-20` confia em `x-real-ip` e no primeiro item de `x-forwarded-for` | usar só o cabeçalho que a plataforma sobrescreve (Vercel: conferir na documentação qual — **não verificado aqui**); fora da Vercel (local/CI), chave fixa `unknown` | teste de unidade: com `VERCEL` ausente, cabeçalhos forjados não mudam a chave |
| T-RL-3 | Limite em memória por instância (serverless escala horizontalmente) (D) | `Map` por instância | D10: contador em Postgres sem sessão para as rotas de autenticação | pgTAP do contador + unidade da falha fechada |
| T-RL-4 | Contador sem sessão vira depósito de IP (I, LGPD) | — | guardar só HMAC-SHA256(pepper do servidor, escopo ‖ IP); nunca IP bruto | pgTAP: coluna é `bytea`/hex de 64; nenhuma coluna `inet`/texto livre |
| T-RL-5 | Chamador da Data API inunda a tabela do contador com chaves aleatórias (D) | — | RPC executável só por `service_role`; escopos em allowlist; formato da chave validado; limpeza oportunista | pgTAP: `PRIV` para `anon`/`authenticated`; `22023` para escopo e chave inválidos |
| T-RL-6 | Ataque passa despercebido (R) | telemetria em memória, sem log drain | eventos allowlisted e sem PII; runbook do log drain (AC21) | `security-telemetry.test.ts` + teste dos eventos novos |

### 2.7 CSP e headers (AC22–AC24)

| ID | Ameaça | Estado atual | Controle exigido | Prova |
|---|---|---|---|---|
| T-CSP-1 | XSS refletido/armazenado executa script inline (T/I) | `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'` | nonce por requisição, sem `'unsafe-inline'` em `script-src` | teste de unidade da função de CSP; Playwright sem violação |
| T-CSP-2 | Exfiltração para qualquer projeto `*.supabase.co` (I) | curinga em `img-src`/`connect-src` | host exato de `NEXT_PUBLIC_SUPABASE_URL`; falha fechada sem curinga | teste de unidade |
| T-CSP-3 | Duas CSPs na mesma resposta (enforce = interseção) quebram o app ou uma cópia esquecida afrouxa (T) | CSP em `next.config.ts` e literal em `vercel.json:38-41` | fonte única; nenhum `Content-Security-Policy` em `vercel.json`; nenhuma resposta com dois cabeçalhos CSP | teste de unidade em `vercel.json`; verificação local com `curl -sI` contando cabeçalhos |
| T-CSP-4 | Otimizador de imagem do Next como proxy de qualquer projeto Supabase (I, baixo) | `images.remotePatterns` com `*.supabase.co` (`next.config.ts:46-52`) | **recomendação** (não exigida por AC): restringir ao host exato | teste de unidade opcional |

### 2.8 Keep-alive e segredos de CI (AC25)

| ID | Ameaça | Estado atual | Controle exigido | Prova |
|---|---|---|---|---|
| T-CI-1 | Vazamento da `service_role` pelo GitHub (workflow alterado em PR, log, Action de terceiros) dá acesso total ao banco (E/I) | segredo injetado em `supabase-keep-alive.yml:28` e usado em `:61-79` | workflow só com `CRON_SECRET`; remover o segredo no GitHub e (D13) rotacionar | teste de unidade: workflow não cita `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_KEY` nem `/rest/v1/` |

### 2.9 Legado (AC26, AC27)

| ID | Ameaça | Estado atual | Controle exigido | Prova |
|---|---|---|---|---|
| T-LG-1 | `public.current_user_is_admin()` (SECURITY DEFINER, `search_path=public`, executável por `anon`) — sequestro de `search_path` e oráculo de papel (E/I) | existe em produção (P-10.b); o repositório já a remove (`20260624000100:86`) | runbook PROD-3, depois de V-02/arquivamento do legado | pós-checagem somente leitura |
| T-LG-2 | `public.subscriptions` com policy desconhecida (I) | 1 linha, 1 policy (P-09) | runbook PROD-3 com exportação pelo dono | verificador `08` |
| T-LG-3 | Implantações de preview do projeto legado na Vercel (I) | projeto existe (V-02) | runbook V-02 | conferência visual do dono |

---

## 3. Matriz do teste negativo Vet A × Vet B (AC1, AC10)

### 3.1 Fixtures (todas na transação, `BEGIN`/`ROLLBACK`)

| Persona | Membership | Observação |
|---|---|---|
| `VA` | `vet` ativo em A | `profiles.role` = `tutor` (padrão de `handle_new_user`); irrelevante para RLS |
| `VB` | `vet` ativo em B | |
| `AA` | `clinic_admin` ativo em A | também satisfaz a trigger do D3 |
| `AB` | `clinic_admin` ativo em B | idem |
| `RA` | `recepcao` ativo em A | D6 |
| `SM` | nenhuma | |
| `MI` | `vet` **inativo** em A | |
| `CS` | `vet` ativo na clínica S (`suspended`) | S criada já `suspended` (não dispara a trigger do D3) |
| `anon` | papel `anon`, sem claims | |

Dados: em A e em B, um tutor, um pet, uma triagem, um follow-up, um colaborador ativo e um inativo, um `laudos_pdf` `pendente` com `storage_path` canônico, um `laudos_pdf` concluído com `exam_result_items`, e um objeto em `storage.objects` (bucket `laudos`) no path do laudo concluído. Inserir como `postgres` antes de trocar de papel.

### 3.2 Tabelas (estado vigente; coluna "D1 = (i)" quando muda)

Leitura: "linhas de B" significa filtrar pelos IDs de B; "linhas de A" pelos de A.

| Tabela | Operação | VA | AA | RA | VB sobre A | SM / MI / CS | anon | Com D1 = (i) |
|---|---|---|---|---|---|---|---|---|
| `tutores`, `pets` | SELECT | `OK-A` (B: `0`) | `OK-A` | `OK-A` | `0` | `0` | `PRIV` | igual |
| | INSERT `clinic_id`=A, `created_by`=self | OK | OK | OK | `RLS` | `RLS` | `PRIV` | **`PRIV` para todos** |
| | INSERT `clinic_id`=B | `RLS` | `RLS` | `RLS` | — | `RLS` | `PRIV` | `PRIV` |
| | INSERT `created_by` = outro usuário | `RLS` | `RLS` | `RLS` | — | — | `PRIV` | `PRIV` |
| | UPDATE coluna comum, linha de A | OK | OK | OK | `0` | `0` | `PRIV` | **`PRIV`** |
| | UPDATE linha de B | `0` | `0` | `0` | — | `0` | `PRIV` | `PRIV` |
| | UPDATE `SET clinic_id`/`created_by` | `PRIV` (sem GRANT de coluna) | `PRIV` | `PRIV` | `PRIV` | `PRIV` | `PRIV` | `PRIV` |
| | DELETE | `PRIV` | `PRIV` | `PRIV` | `PRIV` | `PRIV` | `PRIV` | `PRIV` |
| `pets` | INSERT com `tutor_id` de B e `clinic_id`=A | `FK` (`fk_pets_tutor_same_clinic`) | `FK` | `FK` | — | — | — | `PRIV` direto; via RPC → `tutor_not_found` (`P0002`) |
| `triagens`, `follow_ups` | SELECT | `OK-A` | `OK-A` | **`0`** (só vet/admin) | `0` | `0` | `PRIV` | igual |
| | INSERT A | OK | OK | `RLS` | `RLS` | `RLS` | `PRIV` | `PRIV` |
| | INSERT com `pet_id`/`triagem_id` de B, `clinic_id`=A | `FK` | `FK` | — | — | — | — | `PRIV` |
| | UPDATE linha de A | OK | OK | `0` | `0` | `0` | `PRIV` | `PRIV` |
| | DELETE | `PRIV` em todos | | | | | | `PRIV` |
| `colaboradores` | SELECT | só `ativo = true` de A | todos de A (inclusive inativos) | só ativos de A | `0` | `0` | `PRIV` | igual |
| | INSERT A | `RLS` | OK | `RLS` | `RLS` | `RLS` | `PRIV` | `PRIV` |
| | INSERT com `supabase_uid` sem membership em A | — | `FK` (`fk_colaboradores_membership_same_clinic`) | — | — | — | — | `PRIV` |
| | UPDATE linha de A | `0` | OK | `0` | `0` | `0` | `PRIV` | `PRIV` |
| | DELETE | `PRIV` | `PRIV` | `PRIV` | `PRIV` | `PRIV` | `PRIV` | `PRIV` |
| `laudos_pdf`, `exam_result_items` | SELECT | `OK-A` | `OK-A` | `0` | `0` | `0` | `PRIV` | igual |
| | INSERT/UPDATE/DELETE | `PRIV` | `PRIV` | `PRIV` | `PRIV` | `PRIV` | `PRIV` | igual |
| `pet_death_events` | SELECT | `OK-A` | `OK-A` | `OK-A` | `0` | `0` | `PRIV` | igual |
| | escrita | `PRIV` | `PRIV` | `PRIV` | `PRIV` | `PRIV` | `PRIV` | igual |
| `clinic_memberships` | SELECT | **só a própria linha** | todas de A | só a própria | `0` | SM: `0`; **MI e CS: a própria linha (inativa/de clínica suspensa) é visível** pela cláusula `user_id = auth.uid()` | `PRIV` | igual |
| | INSERT/UPDATE/DELETE | `PRIV` | `PRIV` | `PRIV` | `PRIV` | `PRIV` | `PRIV` | igual |
| `clinics` | SELECT | A | A | A | `0` (vê só B) | `0` (CS não vê S) | `PRIV` | igual |
| | INSERT/UPDATE/DELETE | `PRIV` | `PRIV` | `PRIV` | `PRIV` | `PRIV` | `PRIV` | igual |
| `profiles` (complementar) | SELECT | só o próprio | idem | idem | — | idem | `PRIV` | igual |
| | UPDATE de outro perfil | `0` | `0` | `0` | — | `0` | `PRIV` | igual |
| | UPDATE `SET role`/`ai_quota_*` | `PRIV` (sem GRANT de coluna) | | | | | | igual |

### 3.3 Storage (`storage.objects`, bucket `laudos`)

| Operação | VA | AA | RA | VB | SM / MI / CS | anon |
|---|---|---|---|---|---|---|
| INSERT no path do laudo `pendente` de A (criado por VA ou com `vet_id` = VA) | OK | OK | `RLS` | `RLS` | `RLS` | `RLS` |
| INSERT no path do laudo `pendente` de B | `RLS` | `RLS` | `RLS` | OK (controle) | `RLS` | `RLS` |
| INSERT em path canônico sem reserva (`laudos_pdf` inexistente) | `RLS` | `RLS` | `RLS` | `RLS` | `RLS` | `RLS` |
| INSERT em path não canônico (`clinics/<A>/outro.pdf`, `../`) | `RLS` | `RLS` | `RLS` | `RLS` | `RLS` | `RLS` |
| SELECT objeto de A | OK | OK | `0` | `0` | `0` | `0` |
| UPDATE/DELETE de qualquer objeto | `0` linhas, sem erro | `0` | `0` | `0` | `0` | `0` |

### 3.4 RPCs

| Função | `authenticated` (VA) | `anon` | `service_role` |
|---|---|---|---|
| `public.reserve_laudo_upload(pet)` | pet de A: OK; pet de B: `NF` (`pet_not_found`); RA/SM/MI/CS: `NF` | `PRIV` | não executável (só `authenticated`) — afirmar com `has_function_privilege` |
| `public.abandon_laudo_upload(laudo)` | laudo de B: `NF` (`laudo_not_found`, `20260718120000:270,288`) | `PRIV` | idem |
| `public.consume_clinical_rate_limit(scope)` | OK | `PRIV` | — |
| `claim_laudo_ia`, `finalize_laudo_ia`, `refund_laudo_ia`, `confirm_laudo_ia_review`, `reject_laudo_ia_review`, `save_local_laudo_result`, `create_manual_lab_exam`, `record_pet_death`, `populate_exam_result_items`, `recover_expired_laudo_claims`, `purge_old_claim_events`, `increment_ai_quota` | `PRIV` | `PRIV` | `p_clinic_id`=A, ator VA, laudo/pet de B → `NF`; `p_clinic_id`=B, ator VA → `NF` (`private.clinical_actor_role` nulo; ex.: `20261201120200:416-433`); ator RA → `NF` |
| `private.*` | não exposto pela Data API (`config.toml:13`); não testar como caminho de ataque, só os privilégios | | |
| RPCs novas do D1 e do D10 | `PRIV` | `PRIV` | ver §4.1 |

Requisito do arquivo: `plan(N)` fixo; cada célula marcada acima com `PRIV`/`RLS`/`FK`/`NF` vira um `throws_ok` com SQLSTATE; cada `0` vira `is_empty`/contagem; cada `OK` vira `lives_ok` + contagem. Para comprovar AC2, a prova de regressão sugerida é remover em cópia descartável o `WITH CHECK` de `tutores_insert_active_member` (ou a policy `pets_select_active_member`) e ver o teste ficar vermelho.

---

## 4. Casos de abuso que costumam ser esquecidos

| # | Caso | Onde testar | Resultado esperado |
|---|---|---|---|
| A1 | `UPDATE ... SET clinic_id = <B>` na própria linha | pgTAP AC1 | `PRIV` |
| A2 | `INSERT` com `clinic_id` de B e `created_by` = self | pgTAP AC1 | `RLS` (vigente) / `PRIV` (D1) |
| A3 | `created_by`/`vet_id` forjado (`created_by` = outro usuário; `laudos_pdf.vet_id` de usuário sem membership) | pgTAP AC1; RPC do D1 ignora qualquer `created_by` do patch | `RLS`; `22023` na RPC |
| A4 | RPC `SECURITY DEFINER` chamada direto (`/rest/v1/rpc/claim_laudo_ia`) | pgTAP AC1(h) | `PRIV` |
| A5 | Path de storage de outra clínica, path com `..`, maiúsculas no UUID, sufixo extra | pgTAP AC1(g) | `RLS` |
| A6 | Membership revogada no meio (mesma transação/sessão) | pgTAP (T-ISO-6) e unidade do helper | acesso some na próxima instrução |
| A7 | Cookie de clínica ativa forjado com UUID de B | unidade do helper | B ignorada; para mutação, 403 `CLINIC_REQUIRED` (recomendação T-ISO-10) |
| A8 | `x-forwarded-for`/`x-real-ip` forjado para escapar do rate limit | unidade de `ip-rate-limit`/D10 | chave não muda fora da plataforma |
| A9 | Open redirect no `next` (`//evil`, `/%2F%2Fevil`, `/%252F%252Fevil`, `https:evil`, `/\evil`) | unidade do POST da página nova e do callback | redireciona para `roleHome` |
| A10 | Token de e-mail consumido por prefetch/scanner (GET, HEAD, `purpose: prefetch`) | unidade/contrato | GET e HEAD nunca chamam `verifyOtp`; página com `no-store`/`noindex` |
| A11 | POST cross-site autossubmetido (login-CSRF) | unidade do POST | 403 |
| A12 | Remover o último `clinic_admin` por DELETE, por `status='inactive'`, por `role='vet'`, por `UPDATE clinic_id` (mover a membership) | pgTAP AC5 | `23514` com `SET CONSTRAINTS ... IMMEDIATE` |
| A13 | Reativar clínica `suspended` sem admin | pgTAP AC5 | `23514` |
| A14 | Policy de storage com nome aprovado e corpo `true` | pgTAP AC4 | checagem acusa |
| A15 | Patch da RPC com `status_paciente = 'obito'` ou `data_obito` | pgTAP D1 | `22023` (o fluxo de óbito tem RPC própria) |
| A16 | Texto com 1 caractere acima do limite; texto no limite (controle) | pgTAP AC8 | `23514` / OK |
| A17 | Linhas vazias do `consume_clinical_rate_limit` na Edge Function | unidade de `contracts.ts` | 503 |
| A18 | Duas CSPs na mesma resposta | verificação local | um único cabeçalho |
| A19 | Script inline injetado em página de teste local sem nonce | Playwright local | bloqueado, violação registrada |
| A20 | `recepcao` chamando rota clínica com `profiles.role='vet'` | unidade AC11 | 403 `CLINIC_REQUIRED` |

---

## 5. Decisões técnicas (resumo; registro completo na story, Dev Agent Record)

| # | Escolha | Requisito-chave |
|---|---|---|
| D1 | (i) RPCs `service_role` para `tutores`/`pets` + `REVOKE INSERT, UPDATE` de `authenticated` nas 5 tabelas + `CHECK` de tamanho como segunda barreira | RPC revalida membership (`vet`/`clinic_admin`), lista fechada de chaves, impõe as regras das triggers puladas pelo `service_role` |
| D2 | Lista aprovada = exatamente as 2 policies de P-07, comparando nome, comando, papéis e corpo; aborta sempre (não só aviso) | função `private.storage_policy_drift()` usada pela migration e pelo pgTAP |
| D3 | Duas constraint triggers `DEFERRABLE INITIALLY DEFERRED`, sem bypass de sessão, sem aborto na migration | trava a linha da clínica antes de contar; testes com `SET CONSTRAINTS ... IMMEDIATE` |
| D4 | `profiles.role` fica como barreira adicional (AND); membership ativa com papel `vet`/`clinic_admin` é necessária | `profiles.role` sozinho nunca basta; `admin` de plataforma sem membership → 403 |
| D5 | `minimum_password_length = 10`, `password_requirements = "lower_upper_letters_digits"`, `otp_expiry = 1800`, `max_frequency = "60s"`, `enable_confirmations = true`, templates ligados | formulários do app acompanham o mínimo; produção por runbook |
| D10 | Contador em Postgres sem sessão, chave HMAC do IP, RPC só `service_role`; sem serviço externo | falha fechada nas rotas de autenticação |
| D12 | Nonce no proxy, sem `'strict-dynamic'`, `'wasm-unsafe-eval'` mantido, `style-src` com `'unsafe-inline'` (sem nonce), host exato, fonte única, Report-Only por variável no primeiro deploy | todas as páginas passam a ser dinâmicas (custo medido) |

---

## 6. Especificação de implementação por onda

### 6.1 Onda 1 — Banco (@data-engineer)

Timestamps sugeridos posteriores a `20261201120500`. Cada migration: `SET search_path` fixo nas funções, `OWNER TO postgres`, `REVOKE ALL ON FUNCTION ... FROM PUBLIC, anon, authenticated` e `GRANT` mínimo; entrada em `supabase/migration-integrity.json`; nenhum `DROP TABLE`/`TRUNCATE`/remoção de coluna.

| # | Migration sugerida | O que faz | pgTAP que prova |
|---|---|---|---|
| M1 | `20261203100000_iter003_storage_policy_preflight.sql` | Cria `private.storage_policy_drift()` (`RETURNS SETOF text`, `LANGUAGE sql STABLE`, `search_path=''`, executável só por `postgres`/`service_role`) que devolve **só nomes** de: (a) policy em `storage.objects` fora de {`reserved_upload_laudos`, `reserved_read_laudos`}; (b) policy aprovada ausente; (c) policy aprovada com `cmd`, `roles` (`{authenticated}`), `permissive` (`PERMISSIVE`) divergentes ou cujo `qual`/`with_check` não contenha `private.can_access_reserved_laudo_object` e `'laudos'`; (d) `storage.objects` sem `relrowsecurity`. Bloco `DO $$` que faz `RAISE EXCEPTION` com `string_agg` dos nomes se houver qualquer linha | `supabase/tests/storage_policy_allowlist_test.sql`: `is_empty('SELECT * FROM private.storage_policy_drift()')` (permanente); em transação: `CREATE POLICY tmp_extra ON storage.objects FOR SELECT TO authenticated USING (true)` → `isnt_empty` e `throws_ok` de um `DO` que replica o aborto; `DROP POLICY reserved_read_laudos` + recriação com `USING (true)` → `isnt_empty`; privilégios da função |
| M2 | `..._iter003_active_clinic_requires_admin.sql` | Função `private.enforce_active_clinic_admin()` (`plpgsql`, `SECURITY DEFINER`, `search_path=''`, **sem bypass por `SESSION_USER` nem por `request.jwt.claim.role`**). Para o `clinic_id` do evento (`NEW.id` em `clinics`; `OLD.clinic_id` em `clinic_memberships`): `SELECT status FROM public.clinics WHERE id = … FOR UPDATE`; se não existe ou não é `active`, retorna; se não existe membership `clinic_admin` `active`, `RAISE EXCEPTION USING ERRCODE='23514', MESSAGE='active_clinic_requires_admin'`. Duas `CREATE CONSTRAINT TRIGGER ... DEFERRABLE INITIALLY DEFERRED FOR EACH ROW`: `ctrg_clinics_active_requires_admin` em `public.clinics` `AFTER INSERT OR UPDATE OF status` `WHEN (NEW.status = 'active')`; `ctrg_memberships_keep_active_admin` em `public.clinic_memberships` `AFTER UPDATE OR DELETE` `WHEN (OLD.role = 'clinic_admin' AND OLD.status = 'active')`. Sem bloco de aborto sobre dados existentes. Nome **diferente** de `private.assert_active_clinic_has_admin` (cadeia superada) | `supabase/tests/active_clinic_admin_test.sql` (ver §6.3) |
| M3 | `..._iter003_tenant_text_limits.sql` | `CHECK (char_length(col) <= N)` `NOT VALID` seguido de `VALIDATE CONSTRAINT` nas colunas de texto livre das 5 tabelas (limites em §6.4). Nomes `chk_<tabela>_<coluna>_len` | `supabase/tests/direct_write_closure_test.sql`: por coluna, valor com N (OK como `postgres`) e N+1 (`23514`); `convalidated = true` em `pg_constraint` |
| M4 | `..._iter003_tutores_pets_write_rpc.sql` | `public.create_tutor`, `public.update_tutor`, `public.create_pet`, `public.update_pet` (wrappers `LANGUAGE sql`, `search_path=''`) → `private.*` `SECURITY DEFINER`. Assinatura padrão ITER-002: `(p_clinic_id uuid, p_actor_user_id uuid, …, p_payload jsonb)` e, em `update_pet`, `p_expected_status text`. Regras: `private.clinical_actor_role(p_clinic_id, p_actor_user_id)` não nulo, senão `P0002` (`tutor_not_found`/`pet_not_found` no update; `clinic_not_found` no create); lista fechada de chaves por tabela (mesmas de `assertAllowedKeys` das rotas), chave fora da lista → `22023`; `clinic_id` = `p_clinic_id`, `created_by` = `p_actor_user_id` no create e nunca alteráveis; tutor do pet na mesma clínica (`tutor_not_found`); `status_paciente` fora de {`ativo`,`em_tratamento`,`alta`,`inativo`} ou presença de `data_obito` → `22023`; `update_pet` só atualiza se `status_paciente = p_expected_status` quando informado (preserva a concorrência otimista de `pets/[id]/route.ts:210`). `EXECUTE` só para `service_role` | mesmo arquivo do M3: `PRIV` para `authenticated`/`anon`; controle positivo como `service_role` com ator VA; ator RA → `NF`; ator VA com `p_clinic_id` B → `NF`; tutor de B → `tutor_not_found`; chaves proibidas → `22023`; texto N+1 → `23514` |
| M5 | `..._iter003_revoke_direct_writes.sql` | `REVOKE INSERT, UPDATE ON public.tutores, public.pets, public.triagens, public.follow_ups, public.colaboradores FROM authenticated, anon` (o REVOKE de tabela remove também os GRANTs por coluna). As policies de INSERT/UPDATE **ficam** (rollback = re-GRANT; o pgTAP pega qualquer GRANT futuro) | mesmo arquivo: `NOT has_table_privilege` e `NOT has_any_column_privilege(role, tabela, 'INSERT'/'UPDATE')` para `authenticated` e `anon` nas 5 tabelas; `throws_ok` `PRIV` como VA, AA e RA (AC10(c)) |
| M6 | `..._iter003_anonymous_rate_limit.sql` | Tabela `private.anonymous_rate_limit_windows (scope text, key_hash text CHECK (key_hash ~ '^[0-9a-f]{64}$'), window_started_at timestamptz, request_count integer, PRIMARY KEY (scope, key_hash))`, RLS + FORCE, sem GRANT a `anon`/`authenticated`. `public.consume_anonymous_rate_limit(p_scope text, p_key_hash text) RETURNS TABLE(allowed boolean, retry_after_seconds integer)`, `SECURITY DEFINER`, `search_path=''`, mesma lógica de janela fixa de `consume_clinical_rate_limit`, escopos em allowlist (`auth_callback` 20/60 s, `auth_confirm` 10/60 s, `active_clinic_switch` 30/60 s se migrar), `22023` para escopo ou chave inválidos, limpeza oportunista de janelas > 5 min. `EXECUTE` só `service_role` | `supabase/tests/anonymous_rate_limit_test.sql`: janela (N permitidos, N+1 bloqueado, `retry_after >= 1`), chaves independentes, escopo/chave inválidos, `PRIV` para `anon`/`authenticated`, ausência de coluna `inet` e de texto além do hash, limpeza (linha com janela antiga some após chamada forçada; para tornar determinístico, extrair a limpeza para `private.purge_anonymous_rate_limit_windows()` e chamá-la no teste) |

Arquivo de matriz: `supabase/tests/tenancy_negative_test.sql` (AC1, AC10) — conforme §3, escrito **depois** de M5 para refletir D1 = (i); afirma também o estado de `recepcao`.

Ordem dentro da Onda 1: M1 → M2 → M3 → M4 → M5 → M6 (M4 antes de M5 para que o pgTAP da RPC exista antes de fechar a escrita direta; M3 antes de M4 para a RPC herdar os `CHECK`).

### 6.2 Onda 2 — Aplicação (@dev)

| Bloco | Arquivos | O que fazer | Testes |
|---|---|---|---|
| 2a. Clínica ativa | `web/src/lib/server-authorization.ts` (helper novo, nome a critério do @dev, ex.: `authorizeClinicalRoute`), `web/src/app/api/pets/route.ts`, `pets/[id]/route.ts`, `tutores/route.ts`, `tutores/[id]/route.ts`, `laudos/reserve/route.ts`, `lab/export/route.ts` e as 7 rotas que já usam `CLINIC_REQUIRED` | Helper = `authorizeClinicAccess` + exigência de `clinicId` e `membershipRole ∈ {vet, clinic_admin}` → senão 403 `{ ok:false, code:'CLINIC_REQUIRED' }`. Chamado **antes** de rate limit, cota e leitura de corpo. Remover os `...(authorization.clinicId ? … : {})`. Mutação com cookie de clínica presente e inválido → 403 (T-ISO-10) | `web/tests/unit/clinic-required-routes.test.ts` (inventário AC12: lista `route.ts` de `web/src/app/api/`, classifica cada um); unidade do helper: sem membership com `profiles.role='vet'` → `CLINIC_REQUIRED` (AC13); `recepcao` → 403; contador não chamado em 403 |
| 2a. D1 | as 4 rotas de `tutores`/`pets`; `web/src/lib/supabase/service.ts` (sem mudança) | Depois do helper e do rate limit (cliente do usuário), `createServiceClient().rpc('create_tutor' …)` com `p_clinic_id`/`p_actor_user_id` da sessão. Mapear `P0002` → 404, `22023`/`23514`/`23503` → 400, `42501` → 403. Remover o lookup de tutor feito na rota (a RPC faz) ou mantê-lo como leitura RLS — tanto faz, desde que a decisão final seja da RPC | contrato: as rotas não chamam mais `.from('tutores').insert/update` nem `.from('pets').insert/update` (busca textual); corpo sem `clinic_id`/`created_by`; tipos em `web/src/types/database.ts` regenerados |
| 2b. Auth e TOML | `supabase/config.toml`, `web/src/components/auth/CadastroForm.tsx:32-33,155-158`, `web/src/app/auth/redefinir-senha/ResetForm.tsx:74-75,184-218`, `redefinir-senha/page.tsx:45` | Valores do D5; `[auth.email.template.{confirmation,recovery,magic_link,invite,email_change}]` com `content_path`; bloco `[auth.email.smtp]` comentado com `pass = "env(...)"`; formulários com mínimo 10 e mensagem coerente | `web/tests/unit/auth-config-toml.test.ts` lendo o TOML (pacote `yaml` não serve; parser TOML mínimo ou regex por chave) |
| 2b. Captcha | `LoginForm.tsx:113`, `CadastroForm.tsx:44`, `RecoverForm.tsx:33`, CSP | `options.captchaToken` só quando `NEXT_PUBLIC_CAPTCHA_SITE_KEY` (nome a critério) existir; domínios do provedor na CSP só nesse caso (em `script-src` e `frame-src`, pois sem `'strict-dynamic'`) | unidade: sem variável/sem token; com variável/token nas 3 chamadas; CSP com e sem |
| 2b. Página intermediária | novo `web/src/app/auth/confirmar/page.tsx` (GET, só renderiza formulário) e `web/src/app/auth/confirmar/verificar/route.ts` (POST); `web/src/app/auth/callback/route.ts`; `web/src/proxy.ts:47-56`; `supabase/templates/*.html`; `web/tests/unit/auth-email-templates.test.ts` | GET da página: não chama Supabase; `token_hash`, `type` e `next` em campos ocultos; `Cache-Control: no-store`, `X-Robots-Tag: noindex`. POST (`application/x-www-form-urlencoded`, corpo limitado): mesma origem **estrita** (exige `Origin` igual ou `Sec-Fetch-Site: same-origin`), rate limit D10 (`auth_confirm`), `type` na allowlist atual, `verifyOtp`, cookie de recuperação e redirecionamento por papel reaproveitando `authRedirect`/`resolveSessionRedirect` (extrair para `web/src/lib/auth-callback.ts`), `next` re-saneado, resposta 303. Callback GET com `token_hash` → 303 para `/auth/confirmar?…` (compatibilidade de link antigo); ramo `code` (PKCE) intacto. `proxy.ts`: `token_hash` → `/auth/confirmar`, `code` → `/auth/callback` | contrato: nenhum `verifyOtp` fora do handler POST; unidade do POST (origem, rate limit, allowlist, `next` malicioso, sem log de token); templates apontam para `/auth/confirmar`; link antigo leva à página |
| 2c. Edge Function | `supabase/functions/parse-laudo/contracts.ts`, `index.ts:645-660`, `web/tests/unit/parse-laudo-contracts.test.ts` | `decideDistributedRateLimit({ anonKeyPresent, rpcError, rows })` → `allow` / `limited(retry)` / `unavailable`; `unavailable` → 503 com `event=distributed_rate_limit_unavailable`, antes de ler o corpo, baixar PDF, `claim_laudo_ia` e provedor | 5 casos (inclui linhas vazias) |
| 2c. Rate limit sem sessão | novo `web/src/lib/distributed-ip-rate-limit.ts`, `web/src/lib/ip-rate-limit.ts`, `auth/callback/route.ts:106`, rota POST nova, `lab/active-clinic/route.ts:71,162` (pode usar `consume_clinical_rate_limit` com escopo novo, pois tem sessão), `web/src/lib/security-telemetry.ts` | HMAC-SHA256(`RATE_LIMIT_IP_PEPPER`, escopo ‖ IP) com `node:crypto`; IP só do cabeçalho confiável da plataforma; sem pepper ou erro do RPC → 503 nas rotas de autenticação; limite em memória continua como primeira camada. Eventos novos allowlisted (`auth_confirm_failed`, `distributed_rate_limit_unavailable` etc.), sem PII | unidade: falha fechada, chave estável sob cabeçalhos forjados fora da Vercel, pepper ausente; `security-telemetry.test.ts` + eventos novos |
| 2d. CSP | `web/src/lib/security-headers.ts`, `web/src/proxy.ts`, `web/next.config.ts`, `web/vercel.json`, `web/src/app/layout.tsx` (ler `x-nonce` e passar `nonce` ao `ThemeProvider` do `next-themes`), `web/tests/unit/cybersecurity-hardening.test.ts` | Ver D12 | unidade: `buildCsp(nonce, env)` sem `'unsafe-inline'` em `script-src`, sem `*.supabase.co`, falha fechada; `vercel.json` sem headers de segurança; Playwright local sem violação e nonce diferente por requisição; `curl -sI` local: um único `Content-Security-Policy` por resposta (documento, `/_next/static/*`, `/vendor/*`, `/api/*`) |
| 2e. Keep-alive | `.github/workflows/supabase-keep-alive.yml` | Remover `SUPABASE_KEY`, o passo REST (`:61-79`) e a mensagem `:39`; falha do endpoint → `exit 1` | `web/tests/unit/keep-alive-workflow.test.ts` |

### 6.3 Roteiro do pgTAP do D3 (AC5)

1. Fixture com clínica A e `clinic_admin` AA, e clínica B com dois admins (AB1, AB2), inseridas com as triggers em modo padrão (adiado).
2. `SET CONSTRAINTS public.ctrg_clinics_active_requires_admin, public.ctrg_memberships_keep_active_admin IMMEDIATE;` — dispara retroativamente os eventos pendentes da fixture (passa porque toda clínica criada tem admin). Asserção `lives_ok` dessa instrução.
3. Negativos, cada um em `throws_ok(…, '23514', 'active_clinic_requires_admin')`: `DELETE` de AA; `UPDATE … SET status='inactive'` de AA; `UPDATE … SET role='vet'` de AA; `UPDATE … SET clinic_id = <outra>` de AA; `INSERT` de clínica nova `active` sem admin; `UPDATE clinics SET status='active'` de clínica `suspended` sem admin.
4. Positivos (`lives_ok`): remover AB1 (sobra AB2); promover um `vet` de A a `clinic_admin` (passo de PROD-2); qualquer mudança de membership em clínica `suspended`; `UPDATE clinics SET status='suspended'` de A.
5. Mesma transação: `SET CONSTRAINTS … DEFERRED;` `INSERT` clínica `active`, `INSERT` admin, `lives_ok('SET CONSTRAINTS … IMMEDIATE')`.
6. Controle "a trigger dispara de fato": `ok(EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = … AND tgdeferrable AND tginitdeferred))` e pelo menos um negativo do passo 3 — um teste que só passa por não disparar fica impossível.
7. Fixtures existentes (`laudo_ia_flow_behavior_test.sql`, `laudo_ia_resend_test.sql`) seguem verdes porque não usam `SET CONSTRAINTS` e terminam em `ROLLBACK` (o adiado nunca dispara). O `tenancy_negative_test.sql` cria admin em A e B; a clínica S nasce `suspended`.

Ressalva para o implementador: um `SET CONSTRAINTS … IMMEDIATE` dentro de `throws_ok` (subtransação) não foi testado aqui; prefira o desenho acima (modo `IMMEDIATE` antes da DML, DML dentro do `throws_ok`).

### 6.4 Limites de tamanho propostos (M3)

Iguais ou maiores que os das rotas, para a rota sempre falhar primeiro com mensagem amigável.

| Tabela | Coluna | Limite | Origem |
|---|---|---|---|
| `tutores` | `nome` | 120 | `tutores/route.ts:99` |
| | `telefone` | 32 | `:100` |
| | `email` | 254 | `:101` |
| | `cpf` | 32 | `:102` (a cifra de CPF da Sprint 7 precisará trocar este `CHECK` por migration nova) |
| | `cep` | 16 | `:103` |
| | `endereco` | 255 | `:104` |
| | `cidade` | 120 | `:105` |
| | `estado` | 2 | `:106` |
| | `lgpd_ip` | 64 | sem escritor no app; IPv6 textual cabe |
| `pets` | `nome` | 120 | `pets/route.ts:65` |
| | `especie` | 32 | `:67` |
| | `raca` | 120 | `:68` |
| `triagens` | `observacoes` | 4000 | sem escritor no app; valor de projeto |
| | `status` | 32 | idem |
| `follow_ups` | `canal` | 32 | idem |
| `colaboradores` | `nome` 120, `email` 254, `cargo` 120, `crmv` 32, `telefone` 32 | | idem, alinhado a `tutores` |

Runbook (AC8/AC27): contagem somente leitura de violadores por coluna antes do `db push`; diferente de zero → pare.

### 6.5 Dependências de ordem

1. **Onda 1 M4 antes de M5, e Onda 2 bloco "2a. D1" na mesma entrega.** Sem a rota migrada, M5 quebra cadastro e edição de tutor e paciente. No CI isso aparece só se houver teste de rota executando contra o banco (não há; Sprint 4), então o @qa confere por leitura e pelo E2E local `test:e2e:lab-crud:local` se disponível.
2. **Produção:** `db push` aplica M1–M6 de uma vez, junto com as 6 da ITER-002. Entre o `db push` e o deploy do app novo, o app antigo (escrita direta) falha ao salvar tutor/paciente. Não há corrupção, só erro de gravação. O runbook marca janela de baixo uso e executa o deploy imediatamente depois do push. Deploy do app **antes** do push também falha (RPC inexistente); não há ordem sem janela sem manter o caminho antigo, o que anularia D1.
3. **PROD-2 antes de M2** em produção (AC6). Depois de M2, promover a membership a `clinic_admin` continua possível (a trigger de membership só dispara quando a linha antiga era admin ativo).
4. **M1 em produção aborta** se o painel tiver policy extra em `storage.objects`: pré-checagem somente leitura do runbook com a mesma lógica de `private.storage_policy_drift()`; diferente de vazio → pare. Policies em outras tabelas do schema `storage` (`buckets` etc.) entram na pré-checagem como "pare", sem aborto na migration.
5. **M6 antes do bloco 2c (rate limit sem sessão)** e a variável `RATE_LIMIT_IP_PEPPER` na Vercel antes do deploy (sem ela as rotas de autenticação respondem 503 — o runbook tem de criar a variável primeiro).
6. **Templates de e-mail no painel só depois do deploy** da página intermediária (AC18).
7. **CSP:** primeiro deploy com `CSP_REPORT_ONLY=1` (D12); troca para impor só depois da verificação visual do dono no console das páginas principais.
8. **Edge Function** fechada só depois das migrations (o RPC precisa existir) e com `SUPABASE_ANON_KEY` presente no ambiente da função (conferir no painel; senão ela responde 503 a tudo).
