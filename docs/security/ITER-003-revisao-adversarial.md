# ITER-003 — Revisão adversarial defensiva (cyber-chief, Onda 4)

**Data:** 2026-12-02
**Revisor:** squad cyber-chief (revisão adversarial antes do QA gate)
**Alvo:** `git diff 34a5e17..HEAD` (HEAD `925dee7`), story `docs/stories/ITER-003.blindagem-e-isolamento.md`
**Autorização:** dono do projeto, 2026-12-02 — testes defensivos somente no código e no ambiente local/CI. Nenhum host externo nem produção foi tocado.
**Status do relatório:** CONCLUÍDO (ver Veredito)

## Escopo e método

- Leitura do diff e das 6 migrations `20261202120000`–`120500`, rotas `web/src/app/api/**` e `web/src/app/auth/**`, libs de segurança, Edge Function `parse-laudo`, workflows, runbook.
- Experimentos SQL no banco local (Supabase CLI, só serviço de banco), em transação com `ROLLBACK`, com JWT sintético via `set_config('request.jwt.claims', ...)` + `SET ROLE authenticated|anon|service_role`.
- Testes HTTP contra `next start` local com envs placeholder.
- Mutações: um arquivo por vez, teste, `git checkout -- <arquivo>` imediato.

Legenda de status: **[EXP]** confirmado por experimento; **[LEIT]** confirmado por leitura; **[HIP]** hipótese não confirmada.

## Achados

| ID | Sev. | Componente | Resumo | Status |
|---|---|---|---|---|
| ADV-01 | BAIXO | DB / trigger admin | Duas transações `REPEATABLE READ` concorrentes removem os dois últimos admins; clínica ativa fica com 0 admin | [EXP] |
| ADV-02 | MÉDIO | Teste de inventário de rotas (AC12) | Segundo handler sem helper num `route.ts` clínico passa no teste e no `npm test` | [EXP] |
| ADV-03 | MÉDIO | CSP / matcher do proxy | `/favicon.icoX`, `/robots.txtX` etc. saem como HTML 404 **sem CSP** e fora do proxy | [EXP] |
| ADV-04 | MÉDIO | Rate limit sem sessão | Balde global `unknown` (DoS de login se o IP não resolver), IPv6 /128 por chave, 503 no PKCE sem pepper/contador | [EXP]/[LEIT]/[HIP] |
| ADV-05 | BAIXO | CSP transição | `CSP_REPORT_ONLY=1` (com `unsafe-inline` imposto) sem guarda/sinal se esquecido em produção | [LEIT] |
| ADV-06 | BAIXO | Preflight de storage | Normalização remove espaço dentro de literal; corpo do helper `can_access_reserved_laudo_object` não verificado | [EXP] |
| ADV-07 | BAIXO | `next.config.ts` imagens | `remotePatterns` com `*.supabase.co` sem uso: proxy de imagem aberto | [LEIT]/[HIP] |
| ADV-08 | BAIXO | RPCs tutor/pet | Texto obrigatório só com `\t\n` ou zero-width aceito (`btrim` só tira espaço) | [EXP] |
| ADV-09 | INFO | Vários | `X-Forwarded-Host` na origem estrita; DETAIL ecoa chave; rollback sem aviso explícito; helper de storage executável | [EXP]/[LEIT] |

**Contagem:** CRÍTICO 0 · ALTO 0 · MÉDIO 3 (ADV-02, ADV-03, ADV-04) · BAIXO 5 (ADV-01, ADV-05, ADV-06, ADV-07, ADV-08) · INFO 1 grupo (ADV-09, 4 itens).

### Detalhes

#### ADV-01 — Trigger "clínica ativa exige admin" contornável por duas transações concorrentes em `REPEATABLE READ`

- **Componente:** `supabase/migrations/20261202120100_iter003_active_clinic_requires_admin.sql` (`private.enforce_active_clinic_admin`).
- **Descrição:** a função trava a linha da clínica com `FOR UPDATE` e depois conta admins com `NOT EXISTS`. Em `READ COMMITTED` cada comando PL/pgSQL tira snapshot novo depois do lock, então a segunda transação vê a remoção da primeira e falha (o comentário da migration só considerou esse nível). Em `REPEATABLE READ` o snapshot é o do início da transação: o `FOR UPDATE` espera o lock, mas a linha da clínica não foi **modificada** pela outra transação, então não há erro de serialização e o `NOT EXISTS` ainda enxerga o admin que a outra transação já removeu. As duas transações fazem commit e a clínica ativa fica com **0** admins. Em `SERIALIZABLE` o SSI detecta e cancela a segunda (resiste).
- **Reprodução (banco local, dados sintéticos):** clínica sintética ativa com 2 memberships `clinic_admin` ativas; duas sessões `psql` em paralelo:
  ```
  T1: BEGIN ISOLATION LEVEL REPEATABLE READ; SELECT count(*) FROM public.clinic_memberships WHERE clinic_id = '<C>';
  T2: BEGIN ISOLATION LEVEL REPEATABLE READ; SELECT count(*) FROM public.clinic_memberships WHERE clinic_id = '<C>';
  T1: UPDATE public.clinic_memberships SET status = 'inactive' WHERE clinic_id = '<C>' AND user_id = '<admin1>';
  T2: UPDATE public.clinic_memberships SET status = 'inactive' WHERE clinic_id = '<C>' AND user_id = '<admin2>';
  T1: COMMIT;   -- ok
  T2: COMMIT;   -- ok  (esperado: active_clinic_requires_admin)
  SELECT count(*) ... role = 'clinic_admin' AND status = 'active';  -- 0, clinics.status = 'active'
  ```
  Mesmo roteiro com `READ COMMITTED`: T2 falha com `active_clinic_requires_admin` (resiste). Com `SERIALIZABLE`: T2 falha com `could not serialize access` (resiste). Script: dois `psql` alimentados por FIFO.
- **Impacto:** quebra o invariante de PROD-2 (clínica ativa sem admin) sem erro. Exploração exige duas transações concorrentes em `REPEATABLE READ` com privilégio de `UPDATE`/`DELETE` em `clinic_memberships`: `authenticated` não tem (resiste), só `service_role`/`postgres` (operador, script de manutenção, futura RPC/rota de gestão de equipe, ou PostgREST se alguma função declarar `default_transaction_isolation`). Hoje não há caminho de app; por isso BAIXO, mas a afirmação T-ADM-2 da migration ("a segunda falha") é falsa fora de `READ COMMITTED`.
- **Correção (@data-engineer, migration nova — a `120100` não foi publicada, mas a invariante 1 manda não editar; editar no lugar só com decisão explícita do @po e atualização do manifesto):** na função, transformar o lock em conflito de escrita, p.ex. `UPDATE public.clinics SET atualizado_em = atualizado_em WHERE id = v_clinic_id` (em RR/SERIALIZABLE gera `could not serialize access due to concurrent update` na segunda), ou recusar com erro se `current_setting('transaction_isolation') <> 'read committed'`. Acrescentar pgTAP/registro do teste de corrida em RR (o pgTAP atual não cobre concorrência).
- **Status:** [EXP] confirmado por experimento.

#### ADV-02 — Inventário de rotas (AC12) não pega um segundo handler sem o helper num arquivo já classificado

- **Componente:** `web/tests/unit/clinic-required-routes.test.ts` (teste "AC11/AC12: rota clínica usa authorizeClinicalRoute antes de ...").
- **Descrição:** o teste usa `source.indexOf(...)` (primeira ocorrência) para conferir que `authorizeClinicalRoute(...)` vem antes de `createServiceClient()`, `.rpc(`, `readJsonObject(` etc. Um handler novo (`GET`, `DELETE`) acrescentado **depois** do handler existente no mesmo `route.ts` não é inspecionado: a primeira ocorrência de cada chamada continua depois do helper do primeiro handler. Também não exige que cada `export async function` tenha seu próprio helper. Nas classes não clínicas (`auth`, `health`, `clinic-selection`) a única barreira é a regex `\.from\('(tutores|pets|laudos_pdf|triagens|follow_ups)'\)`, que não pega aspas duplas, template string, `.rpc('create_pet'...)`, `exam_result_items`, `pet_death_events` nem `createServiceClient()`.
- **Reprodução (mutação M1, revertida na hora):** acrescentado ao fim de `web/src/app/api/pets/route.ts`:
  ```ts
  export async function GET() {
    const service = createServiceClient()
    const { data } = await service.from('pets').select('*')
    return privateApiJson({ ok: true, data })
  }
  ```
  `node --experimental-strip-types --test tests/unit/clinic-required-routes.test.ts` → `# pass 13 / # fail 0`; `npm test` completo → `# pass 420 / # fail 0`. Arquivo restaurado com `git checkout --`.
- **Impacto:** a promessa do AC12 ("rota clínica ... sem o helper reprova") vale só para o primeiro handler de cada arquivo. Uma regressão que exponha leitura de todas as clínicas via service role passaria no gate. Sem brecha ativa hoje (cada arquivo clínico tem um único handler, conferido por leitura).
- **Correção (@dev):** no teste, separar o fonte por `export (async )?function (GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)` e aplicar as asserções a cada handler; exigir que rota clínica só exporte handlers listados no inventário (ex.: `{ kind: 'clinical', handlers: ['POST'] }`); nas classes não clínicas, proibir `createServiceClient()` exceto em allowlist explícita (`auth/*` só para `consume_anonymous_rate_limit`, crons) e ampliar a regex de tabelas clínicas para aspas `'"\``.
- **Status:** [EXP] confirmado por mutação.

#### ADV-03 — Respostas HTML sem nenhuma CSP em caminhos que começam com os prefixos excluídos do `matcher`

- **Componente:** `web/src/proxy.ts:211-213` (`matcher`) × `web/next.config.ts` (`PROXY_EXCLUDED_STATIC_SOURCES`).
- **Descrição:** o lookahead negativo do matcher não ancora o fim dos nomes de arquivo (`favicon\\.ico`, `robots\\.txt`, `sitemap\\.xml`, `apple-touch-icon\\.png`, `favicon\\.png`, `icon-192\\.png`, `icon-512\\.png`, `_next/image`). Qualquer caminho que **comece** com esses nomes (`/favicon.icoX`, `/robots.txt.bak`, `/favicon.ico/qualquer`) é excluído do proxy, mas o `next.config.ts` só aplica a CSP estática ao caminho **exato**. Resultado: a resposta (página 404 HTML do app, com 16 `<script>`) sai **sem `Content-Security-Policy`** e sem passar pelo proxy (sem nonce, sem o `Cache-Control` privado, sem a checagem de rota). `vendor/`, `images/` e `logo/` têm a barra e não são afetados.
- **Reprodução (`next start` local, envs placeholder do CI):**
  ```
  curl -s -D - -o /dev/null http://127.0.0.1:3399/favicon.icoX      → 404, text/html, nenhum header Content-Security-Policy
  curl ... /robots.txtX, /sitemap.xmlX, /favicon.pngX, /icon-192.pngX, /apple-touch-icon.pngX, /_next/imageX, /favicon.ico/lab → idem
  curl ... /nao-existe  → 404 COM CSP de nonce (controle)
  curl ... /favicon.ico → 200 com a CSP estática (controle)
  ```
- **Impacto:** viola o critério do AC24 ("nenhuma resposta sem CSP"/cobertura das rotas excluídas). Hoje a página 404 não reflete entrada do usuário, então não há XSS conhecido; mas qualquer página futura cujo caminho comece com um desses nomes (ex.: `/icon-512.png-preview`, rota dinâmica que capture `/favicon.ico/...`) ficaria sem CSP e **fora do proxy de autenticação**. `iter003-csp-headers.test.ts` diz manter matcher e lista em sincronia, mas não pegou.
- **Correção (@dev):** ancorar cada alternativa do matcher (`favicon\\.ico$`, `robots\\.txt$`, ..., `_next/image$`) ou, mais simples, aplicar no `next.config.ts` a CSP estática também por regex de prefixo equivalente; acrescentar ao teste um caso que gere caminhos "prefixo + sufixo" e exija exatamente uma CSP.
- **Status:** [EXP] confirmado por experimento HTTP.

#### ADV-04 — Rate limit sem sessão: balde global quando o IP não resolve e chave por IPv6 completo

- **Componente:** `web/src/lib/client-ip.ts`, `web/src/lib/distributed-ip-rate-limit.ts`, `web/src/lib/ip-rate-limit.ts`, rotas `auth/callback` e `auth/confirmar/verificar`.
- **Descrição:** (a) fora da Vercel (`VERCEL !== '1'`) ou com `x-real-ip` ausente/inválido, **todos** os clientes caem na chave `unknown`: `auth_callback` = 20/min e `auth_confirm` = 10/min **globais** (memória e banco). Um único cliente não autenticado com `curl` (que forja `Origin`/`Sec-Fetch-Site` à vontade) esgota o balde e bloqueia login PKCE/OAuth e confirmação de e-mail de todos os usuários (DoS de autenticação). Na Vercel isso só ocorre se o cabeçalho deixar de vir. (b) A chave usa o endereço IPv6 inteiro: um cliente com um /64 tem 2^64 chaves, contornando o limite por IP e criando uma linha por requisição (medido: 50 000 chaves distintas = 14 MB, purgadas em ~5 min a 5% de chance por chamada). (c) Contador indisponível ou pepper ausente → 503 em `/auth/callback` também para o `code` PKCE: medido localmente (`GET /auth/callback?code=x` → 503 com `RATE_LIMIT_PEPPER_MISSING`). É a falha fechada pedida pelo AC20, mas o raio é "ninguém entra pelo callback" enquanto o banco ou a variável faltar.
- **Reprodução:** (a) por leitura de `resolveClientIp` (`env.VERCEL !== '1' → 'unknown'`) e pelo teste existente que prova o balde único; (b) SQL como `service_role`: 50 000 chamadas a `public.consume_anonymous_rate_limit('auth_confirm', encode(sha256(g::text::bytea),'hex'))` → 50 000 linhas, 7 s, 14 MB (em transação com `ROLLBACK`); (c) `next start` sem `RATE_LIMIT_IP_PEPPER`: `curl -s -o /dev/null -w '%{http_code}' 'http://127.0.0.1:3399/auth/callback?code=x'` → `503`.
- **Impacto:** disponibilidade de autenticação (não confidencialidade). O `token_hash` não é viável por força bruta, então o limite protege sobretudo contra carga. Risco real em produção depende de a Vercel sempre preencher `x-real-ip` e de ignorar o valor do cliente — **não verificado** (o próprio código e o runbook §4.4 dizem isso; não testei por ser host externo).
- **Correção (@dev):** (1) chavear IPv6 pelo prefixo /64 (normalizar antes do HMAC); (2) quando o IP for `unknown` em produção (`VERCEL_ENV=production`), registrar evento crítico e usar limite global mais alto (ou só a camada em memória) para não transformar uma falha de cabeçalho em DoS total; (3) considerar não aplicar o contador distribuído ao ramo `code` do callback (PKCE exige o verificador no cookie do mesmo navegador; o risco de abuso é baixo) ou degradar para memória nesse ramo. Decisão de trade-off é do dono; registrar em D10.
- **Status:** (a) [LEIT], (b) e (c) [EXP]; comportamento real da Vercel [HIP] não verificado.

#### ADV-05 — `CSP_REPORT_ONLY=1` esquecido em produção não tem guarda nem sinal

- **Componente:** `web/src/lib/security-headers.ts` (`isCspReportOnly`, `buildTransitionalEnforcedPolicy`), runbook §4.1/§8.4.
- **Descrição:** com `CSP_REPORT_ONLY=1`, a política **imposta** volta a ter `'unsafe-inline'` em `script-src` (equivalente à CSP antiga); só a política com nonce fica em `-Report-Only`. Não há limite de tempo, aviso de inicialização, evento de telemetria nem campo em `/api/health/security` que denuncie o modo. A única barreira é humana (runbook §8.4 e conferência §12). O runbook manda **criar** a variável em Production no passo 4, ou seja, o estado inseguro é o padrão até alguém lembrar de apagá-la.
- **Reprodução:** leitura; `resolveCspResponseHeaders({ env: { CSP_REPORT_ONLY: '1', ... }, kind: 'document' })` devolve `Content-Security-Policy` com `script-src 'self' 'unsafe-inline' ...` (coberto pelo próprio `iter003-csp-headers.test.ts`).
- **Impacto:** se esquecida, todo o ganho do AC22 (sem `unsafe-inline` em scripts) fica anulado em produção sem ninguém perceber.
- **Correção (@dev):** expor `cspMode: 'enforced' | 'transitional'` em `/api/health/security` (já protegido por `CRON_SECRET`) e/ou `console.warn` com evento allowlisted a cada boot em `VERCEL_ENV=production`; opcionalmente exigir `CSP_REPORT_ONLY_UNTIL=<data>` e ignorar o modo depois da data. Acrescentar ao runbook §12 a conferência do header real (`curl -sI` e procurar `unsafe-inline` em `script-src`).
- **Status:** [LEIT].

#### ADV-06 — Preflight de storage: brechas residuais da comparação textual

- **Componente:** `supabase/migrations/20261202120000_iter003_storage_policy_preflight.sql` (`private.storage_policy_drift`).
- **Descrição:** (a) a normalização remove **todo** espaço, inclusive dentro de literais: uma policy aprovada reescrita com `bucket_id = 'lau dos'` passa como idêntica; (b) a autorização real está em `private.can_access_reserved_laudo_object`, cujo corpo não é verificado: substituí-lo por `SELECT true` não gera drift; (c) policies em outras tabelas do schema `storage` (ex.: `storage.buckets` para `anon`) não geram drift (decisão D2.4 registrada; ficam no `09`).
- **Reprodução (em transação, `ROLLBACK`):** `DROP POLICY reserved_read_laudos ...; CREATE POLICY reserved_read_laudos ... USING ((bucket_id = 'lau dos'::text) AND private.can_access_reserved_laudo_object(...))` → `storage_policy_drift()` vazio; `CREATE OR REPLACE FUNCTION private.can_access_reserved_laudo_object(...) ... AS $$ SELECT true $$` → vazio.
- **Impacto:** baixo: (a) só altera o bucket, ainda com o helper; (b) exige privilégio de dono de função (operador/app legado com `postgres`). Mas o objetivo declarado ("pegar policy aprovada reescrita com corpo frouxo") não cobre a função da qual a policy depende.
- **Correção (@data-engineer, migration nova):** normalizar espaço só fora de literais (ou comparar `pg_get_expr` de `pg_policy.polqual` sem normalização, pois o texto é canônico) e incluir no drift um hash (`md5(pg_get_functiondef(...))`) de `private.can_access_reserved_laudo_object`, com o valor esperado fixado no pgTAP.
- **Status:** [EXP].

#### ADV-07 — `images.remotePatterns` ainda aceita `*.supabase.co`

- **Componente:** `web/next.config.ts` (`images.remotePatterns`).
- **Descrição:** o AC23 trocou o curinga da CSP pelo host exato, mas o otimizador de imagens do Next continua aceitando `https://*.supabase.co/storage/v1/object/**`. O app só usa `next/image` com arquivos locais (`VetDoRimLogo.tsx`); o padrão remoto não tem uso. Com ele, `/_next/image?url=https://<qualquer-projeto>.supabase.co/storage/v1/object/public/...` faz o servidor buscar e servir, sob o domínio do site, imagem de qualquer projeto Supabase de terceiros (proxy de imagem aberto, custo de otimização na conta do dono).
- **Reprodução:** leitura. Não exercitado: exigiria buscar host externo (fora da autorização).
- **Correção (@dev):** remover `remotePatterns` ou derivá-lo do host exato de `NEXT_PUBLIC_SUPABASE_URL` (mesma função `resolveSupabaseCspOrigin`), com teste.
- **Status:** [LEIT]; impacto de abuso [HIP].

#### ADV-08 — RPCs de escrita aceitam texto obrigatório só com tab/quebra de linha ou caractere invisível

- **Componente:** `supabase/migrations/20261202120300_iter003_tutores_pets_write_rpc.sql` (`private.tenant_payload_text`).
- **Descrição:** `btrim()` sem segundo argumento remove só espaço (U+0020). `{"nome": "\t\n"}` e `{"nome": "​"}` passam como `nome` obrigatório. A rota (`requiredText`, JS `.trim()`) recusa `\t\n`, então pelo app só o zero-width passa; pelo caminho service role direto passam os dois. Contrato da RPC mais fraco que o da rota que ela diz espelhar.
- **Reprodução (service_role, em transação):** `SELECT disposition FROM public.create_tutor('<clínica A>', '<admin A>', jsonb_build_object('nome', E'\t\n', 'telefone', '1'))` → `created`; idem com `U&'\200B'` → `created`.
- **Impacto:** integridade/usabilidade (registro com nome invisível); sem quebra de isolamento.
- **Correção (@data-engineer, migration nova):** `btrim(v, E' \t\n\r ​﻿')` ou recusar valor sem caractere visível (`v !~ '[[:graph:]]'`).
- **Status:** [EXP].

#### ADV-09 — Pontos informativos

- **INFO-a (origem estrita confia em `X-Forwarded-Host`):** `isStrictSameOriginPost` compara `Origin` com `x-forwarded-host` antes de `host`. `curl -X POST -H 'Origin: https://evil.test' -H 'X-Forwarded-Host: evil.test' .../auth/confirmar/verificar` passa da checagem (chegou ao rate limit, 503 local). Navegador não envia `X-Forwarded-Host` em POST de formulário e manda `Sec-Fetch-Site: cross-site` (recusado: 403 medido), então não há login-CSRF por navegador; só documenta que a checagem depende da borda sobrescrever o cabeçalho. [EXP]
- **INFO-b (`unknown_field` ecoa a chave do cliente no DETAIL):** `DETAIL` = até 64 caracteres da chave enviada (ex.: uma chave com e-mail). As rotas não leem `details` (`tenant-write-rpc.ts`) e `assertAllowedKeys` recusa antes; risco só se um chamador futuro registrar o erro inteiro. [EXP]
- **INFO-c (rollback reabre superfícies sem lista explícita):** `docs/runbooks/iter-003-rollback.sql` devolve INSERT/UPDATE por coluna a `authenticated` (inclui `recepcao` e `clinic_id` gravável sob RLS) e remove a regra de admin e o drift de storage num bloco único. O cabeçalho descreve o que faz, mas não diz em uma linha "isto reabre o achado P1 da auditoria e a PROD-2 deixa de ser imposta". Sugestão (@data-engineer): acrescentar essa linha de aviso e a opção de reverter só M5 (o caso provável de incidente). [LEIT]
- **INFO-d (helper `can_access_reserved_laudo_object` executável por `authenticated`):** pré-existente; devolve só booleano e recusa objeto de outra clínica (medido `f` para Vet B). [EXP]

## O que foi testado e resistiu

Todos com dados sintéticos (`*@example.test`, UUIDs fixos), em transação com `ROLLBACK` salvo indicação.

**Banco / tenancy [EXP]**
- Catálogo: nenhuma função `SECURITY DEFINER` em `public`/`private` sem `search_path` fixo; nenhuma função nova executável por `anon`/`authenticated` (só as pré-existentes `reserve/abandon_laudo_upload`, `has_clinic_role`, `can_access_reserved_laudo_object`, `consume_clinical_rate_limit`); `anon` sem nenhum privilégio de tabela em `public`; `authenticated` só `SELECT` nas tabelas clínicas (nenhum INSERT/UPDATE/DELETE/TRUNCATE/REFERENCES/TRIGGER; INSERT/UPDATE por coluna só em `profiles`, fora do escopo); `private.anonymous_rate_limit_windows` sem GRANT a papel de API; sequences sem uso por `anon`/`authenticated`; default privileges de `postgres` em `public` sem `anon`/`authenticated`. Grants amplos em `storage.*` e default privileges de `supabase_admin` são da plataforma (RLS governa).
- Como `authenticated` Vet B (admin da clínica B): 0 tutores/pets/clínica de A; `has_clinic_role(A)` = f; `can_access_reserved_laudo_object` de objeto de A = f; `reserve_laudo_upload(pet de A)` → `pet_not_found`; `UPDATE tutores` → 42501; `public.create_tutor`/`private.create_tutor`/`consume_anonymous_rate_limit` → `permission denied`; tabela do contador → `permission denied`.
- `recepcao` de A: lê tutores de A (decisão D6, inalterada), `UPDATE`/`INSERT` direto → 42501. Membership inativa: 0 linhas clínicas, só a própria membership. `anon`: `permission denied` em `tutores` e em `consume_clinical_rate_limit`; `storage.objects` → 0 linhas.
- RPCs como `service_role`: ator de outra clínica e `recepcao` → `clinic_not_found`; tutor de outra clínica em `create_pet`/`update_pet` → `tutor_not_found`; `update_tutor` com tutor de B via clínica A → `tutor_not_found`; `clinic_id` no payload → `forbidden_field`; objeto aninhado → `invalid_field`; payload array → `invalid_request`; 120 caracteres aceitos, 121 → `field_too_long` (DETAIL só o nome do campo, sem linha/PII); `status_paciente: "OBITO"` → `death_workflow_required`; `1e400` → `invalid_field`; papel de banco `service_role` com claim `authenticated` → `service_role_required`.
- Trigger de admin: `DELETE` de todos os admins com `SET CONSTRAINTS ALL IMMEDIATE` → negado; `TRUNCATE` por `service_role` → sem privilégio; suspender + remover admins + reativar na mesma transação → negado; `SET CONSTRAINTS ALL DEFERRED` + `COMMIT` → negado no commit; corrida em `READ COMMITTED` → segunda transação falha; em `SERIALIZABLE` → erro de serialização; promoção de `vet` a `clinic_admin` na clínica padrão sem admin (passo PROD-2) → aceita depois da migration; replay com a clínica padrão sem admin não quebra (43 migrations aplicadas, pgTAP verde).
- Preflight de storage: policy extra `RESTRICTIVE`, policy para `anon`, policy aprovada com `OR true`, policy aprovada com papel `anon` a mais e RLS desligada (como `supabase_admin`) → todas acusadas pelo nome.
- Contador sem sessão: escopo desconhecido, chave maiúscula, chave com `\n`, chave nula → 22023; 12 chamadas na mesma chave → 10 `true`, 2 `false` com `retry_after = 60`.

**Rotas [LEIT + EXP]**
- As 13 rotas clínicas chamam `authorizeClinicalRoute` antes de CSRF, rate limit, corpo e service role; `clinic_id`/ator vêm sempre da sessão; buscas por `petId`/`laudoId`/`tutorId` filtram por `clinic_id = authorization.clinicId`; erros das RPCs são mapeados para mensagens fixas sem `details`/`hint`; logs só com `code` e token fixo. Cookie de clínica malformado ou de clínica sem membership em mutação → 403 (teste unitário + leitura). `profiles.role = admin` sem membership → `CLINIC_REQUIRED`.
- `auth/confirmar/verificar` no `next start`: sem `Origin`/`Sec-Fetch-Site`, `Origin: null`, origem estranha, host parecido (`127.0.0.1:3399.evil.test`), `Sec-Fetch-Site: cross-site` com `Origin` igual e `same-site` → 403; `GET` → 405; `HEAD /auth/confirmar` → 200 sem consumir; `/auth/callback?token_hash=...&next=//evil.test` e `/lab?token_hash=...` → 303 para `/auth/confirmar` só com `token_hash`/`type` (o `next` malicioso cai). Sem pepper → 503 (falha fechada) com evento sem PII; nenhum token/IP no log do servidor.
- `safeInternalRedirectPath`: `//evil`, `/\evil`, `/%2f%2f`, `%2f%2f`, `/%5c`, `https:`, `javascript:`, CRLF cru e codificado, `\t`, `/../..//evil`, `#`, `/lab/../auth` → todos recusados; `/@evil.test` vira caminho interno (inofensivo em `new URL(path, request.url)`).
- Edge Function: contador chamado antes de corpo, `claim_laudo_ia`, download e IA; exceção lançada (`try/catch`) e resposta vazia caem em `unavailable` → 503.

**CSP/headers [EXP, `next start`]**
- `/`, `/auth/login`, `/lab` (307), `/nao-existe` (404), `/auth/confirmar`: exatamente uma CSP, `script-src 'self' 'nonce-…' 'wasm-unsafe-eval'` (sem `unsafe-inline`/`unsafe-eval`), `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'`, host exato do Supabase. Nonce diferente a cada requisição e igual ao de todos os `<script>` executáveis (o único sem nonce é `application/ld+json`). `/api/*` (inclusive 404): CSP `default-src 'none'`. Estáticos exatos (`/favicon.ico`, `/robots.txt`, `/_next/static/...`): CSP estática, uma só. HSTS, `nosniff`, `X-Frame-Options: DENY`, `Permissions-Policy`, `Referrer-Policy` (e `no-referrer` em `/auth/*`) presentes. Cabeçalhos `x-nonce`/CSP enviados pelo cliente são removidos pelo proxy (leitura).

**Workflow/segredos [EXP]**
- `grep` nos 102 arquivos do diff por JWT, `sb_secret_`, `sb_publishable_`, chave privada, ref de projeto real, AWS/GitHub tokens: só placeholders sintéticos (`abcdefghijklmnopqrst`, `eyJ…placeholder`) e menções em texto do runbook. `.github/workflows/*` sem `SERVICE_ROLE`; keep-alive usa só `CRON_SECRET`.

**Autenticação [LEIT]**
- `config.toml`: `enable_confirmations = true`, `minimum_password_length = 10`, `lower_upper_letters_digits`, `double_confirm_changes = true`; `password-policy.ts` espelha (10, maiúscula, minúscula, número) e é usado em cadastro e redefinição. Captcha: sem `NEXT_PUBLIC_CAPTCHA_PROVIDER` + chave válida, `resolveCaptchaConfig` devolve `null` (sem widget, sem token, sem host na CSP). Recuperação de senha com mensagem genérica.

**Runbook [LEIT]**
- Passos destrutivos (PROD-3, PROD-4, V-02) isolados no §11 com confirmação por passo; pré-checagens somente leitura antes do `db push`; PROD-2 antes da M2; pepper antes do deploy; ordem `db push` → deploy imediato justificada; rollback de banco só como migration nova revisada.

## Mutações

| # | Arquivo mutado | Mutação | Teste | Resultado | Revertido |
|---|---|---|---|---|---|
| M1 | `web/src/app/api/pets/route.ts` | Acrescenta `GET` com `createServiceClient()` sem helper | `clinic-required-routes.test.ts` e `npm test` | **NÃO DETECTOU** (420/420) → ADV-02 | sim |
| M2 | `web/src/lib/server-authorization.ts` | Helper aceita qualquer papel de membership (`recepcao` passa) | `clinic-required-routes.test.ts` | detectou (`not ok 4`, D6/T-RT-2) | sim |
| M3 | `web/src/lib/client-ip.ts` | Confia em `x-forwarded-for` e ignora `VERCEL` | `iter003-distributed-rate-limit.test.ts` | detectou (2 falhas) | sim |
| M4 | `supabase/functions/parse-laudo/contracts.ts` | Erro do contador → `allow` (falha aberta) | `iter003-parse-laudo-rate-limit.test.ts` | detectou (`AC19: erro do contador`) | sim |
| M5 | `supabase/functions/parse-laudo/index.ts` | Remove o `return 503` do ramo `unavailable` | `npm test` | detectou (419/420) | sim |
| M6 | `web/src/lib/auth-email-confirmation.ts` | POST sem `Origin` e sem `Sec-Fetch-Site` aceito | `iter003-auth-email-confirmation.test.ts` | detectou | sim |
| M7 | `web/src/lib/security-headers.ts` | `'unsafe-inline'` junto do nonce em `script-src` | `iter003-csp-headers.test.ts` | detectou (3 falhas) | sim |
| P1 | banco (estado, não arquivo) | `ALTER POLICY tutores_select_active_member USING (true)` | `tenancy_negative_test.sql` | detectou (testes 4, 5, 42, 47, 52, 56, 59, 61...) | sim, expressão original restaurada e conferida |
| P2 | banco | `GRANT UPDATE (nome) ON public.tutores TO authenticated` | `direct_write_closure_test.sql` | detectou (4, 8) | sim, `has_column_privilege` = f |
| P3 | banco | `DISABLE TRIGGER ctrg_memberships_keep_active_admin` | `active_clinic_admin_test.sql` | detectou (1, 10-13) | sim, `tgenabled = O` |
| P4 | banco | Policy extra `zz_mut` em `storage.objects` para `anon` | `storage_policy_allowlist_test.sql` | detectou (4-7) | sim, 2 policies |
| P5 | banco | `GRANT EXECUTE consume_anonymous_rate_limit TO anon` | `anonymous_rate_limit_test.sql` | detectou (5, 8) | sim, privilégio = f |
| P6 | banco | `private.clinical_actor_role` aceita `recepcao` | `direct_write_closure_test.sql` | detectou (36, 53, 63, 79) | sim, md5 do `pg_get_functiondef` igual ao original |

Mutações de banco foram feitas no estado do banco local (não em arquivo de migration, que exigiria `db reset` a cada uma), revertidas no mesmo comando e conferidas pelo catálogo. Resultado: 12 de 13 asserções críticas provaram que detectam regressão; a única que falhou é a do inventário de rotas (ADV-02). Não há cobertura de corrida em `REPEATABLE READ` (ADV-01) nem de caminhos "prefixo + sufixo" no matcher (ADV-03).

## Riscos residuais aceitos pelo dono

- **Sem MFA** (STATUS §4, 2026-12-01): conta protegida só por senha; mitigação = política de senha (10+, classes), confirmação de e-mail, captcha dormente e proteção contra senha vazada (esta depende do plano, D8, não verificada).
- **`recepcao` lê tutores/pets pela Data API** (D6): mantido por decisão; escrita fechada por consequência de D1.
- **Falha fechada das rotas de autenticação** (AC20): contador ou pepper indisponível derruba `/auth/callback` e a confirmação de e-mail (ver ADV-04 para o raio).
- **Fase `CSP_REPORT_ONLY`** temporária com `unsafe-inline` imposto (D12), dependente de passo manual (ver ADV-05).
- **Premissas de plataforma não verificadas** (rede externa fora da autorização): Vercel sobrescreve `x-real-ip`/`x-forwarded-host`; publicação automática do `main`; injeção de `SUPABASE_ANON_KEY` na Edge Function.
- **Login-CSRF por engenharia social:** quem recebe de um atacante um link legítimo com o `token_hash` do atacante e clica no botão entra na conta do atacante. Inerente a qualquer link de e-mail; a página intermediária não piora.

## Ambiente ao final

- Banco local: `supabase db reset --local --no-seed` ao final (remove os dados sintéticos commitados para o teste de corrida); 43 migrations; mutações de banco já revertidas antes disso.
- Nenhum arquivo de produto alterado (`git status --short` mostra só este relatório e a story).

## Veredito

**Pode seguir para o QA gate, com correções recomendadas antes do Done.** Nenhum achado CRÍTICO ou ALTO: o isolamento entre clínicas (RLS, grants, RPCs, rotas) resistiu a todos os ataques diretos, e 12 de 13 asserções críticas provaram detectar regressão. Os três MÉDIOS não abrem dado clínico hoje, mas contrariam ACs da própria story e devem entrar como condição do gate: ADV-02 (AC12, teste não pega handler novo — correção só no teste), ADV-03 (AC24, resposta HTML sem CSP — correção de uma linha no matcher) e ADV-04 (AC20, decisão de trade-off do dono sobre o balde global e IPv6, mais a chave /64). Os BAIXOS podem virar pendência registrada (ADV-01 e ADV-06/ADV-08 por migration nova; ADV-05 e ADV-07 no app).

**Status do relatório:** CONCLUÍDO (2026-12-02).
