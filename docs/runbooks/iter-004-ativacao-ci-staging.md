# Runbook ITER-004: ativação do CI, da proteção da `main`, do staging, do E2E autenticado, do drift e do deploy da Edge Function

- **Story:** [`ITER-004`](../stories/ITER-004.testes-e-ci-de-verdade.md) (AC14a, AC15a, AC16a, AC17a, AC18a, AC21)
- **Escrito por:** @devops (Gage), 2026-12-02
- **Estado:** tudo **pronto no repositório e dormente**. Nada foi ativado: nenhum segredo, variável, Environment, ruleset ou projeto foi criado por agente.
- **Pré-condição geral:** story `ITER-004` em `Done` **e** confirmação explícita do dono para cada passo. Agentes não recebem credenciais (invariante 6 de `.claude/CLAUDE.md`); o dono cria segredos e variáveis direto no painel do GitHub e do Supabase e **nunca** cola valores em arquivo, ticket ou chat.
- **Sem PII:** as evidências coladas em `docs/STATUS.md` são nomes de checks, contagens e booleanos. Nada de e-mail, nome, ref, chave ou path de storage.

---

## 0. Ordem de ativação (resumo)

| # | Passo | AC | Depende de | Quem |
|---|---|---|---|---|
| 1 | Push da branch e PR para a `main`; CI unificado roda e fica verde **pelo menos uma vez** (de preferência em 2 execuções seguidas) | AC12, AC19, AC20 | story `Done` | @devops (push/PR) |
| 2 | Proteção da `main` pelo ruleset `.github/rulesets/main.json` | AC16a | passo 1 verde e estável | dono, com @devops |
| 3 | Criar o staging (projeto Supabase separado, D4) e o Environment `staging` | AC15a | decisão D4/D5 | dono |
| 4 | E2E autenticado local no CI (`E2E_AUTH_LOCAL_ENABLED=true`) | AC14a (a) | passo 1 | dono (só uma variável) |
| 5 | E2E autenticado hospedado (Environment `e2e-staging`) | AC14a (b) | passo 3 | dono |
| 6 | Drift de schema em staging; depois, se autorizado, em produção | AC18a | passo 3; role somente leitura | dono |
| 7 | Deploy da Edge Function `parse-laudo` por workflow: staging primeiro; **produção só depois das migrations da `ITER-002` e da `ITER-003` em produção** | AC17a | passo 3; runbooks `iter-002`/`iter-003` concluídos | dono aprova o Environment |

Os passos 3 a 7 são independentes entre si depois do 3, exceto a dependência dura do 7 (produção) com as migrations pendentes.

---

## 1. O que existe no repositório

| Workflow | Gatilho | Estado | Jobs (`name:` exato) |
|---|---|---|---|
| `.github/workflows/ci.yml` | push e PR para `main`/`develop`, `workflow_dispatch` | **ativo** no primeiro push | `Quality Gates`, `Build`, `Database Contract`, `Database Types`, `Edge Runtime Contract`, `E2E Public`, `E2E Smoke (chromium-tablet-smoke)`, `E2E Smoke (firefox-smoke)`, `E2E Smoke (webkit-smoke)`; dormentes: `E2E Authenticated (local)`, `E2E Authenticated (hosted) gate`, `E2E Authenticated (hosted)` |
| `.github/workflows/staging.yml` | só `workflow_dispatch` | dormente (`STAGING_ENABLED`) | `Staging gate`, `Staging apply` |
| `.github/workflows/deploy-edge-function.yml` | só `workflow_dispatch` (`target`: staging/production) | dormente (`EDGE_DEPLOY_ENABLED`) | `Edge deploy gate`, `Edge deploy verify`, `Edge deploy (<alvo>)` |
| `.github/workflows/schema-drift.yml` | `schedule` (segunda, 09:00 UTC) e `workflow_dispatch` | dormente (`DRIFT_ENABLED`) | `Schema drift (<alvo>)` |
| `.github/workflows/supabase-keep-alive.yml` | `schedule` | ativo, **sem mudança** | `Keep Supabase Active` |

`node.js.yml` deixou de existir (fundido em `ci.yml`). Os checks antigos `build` e `Smoke <projeto>` não aparecem mais.

### 1.1 Checks obrigatórios da `main` (lista exata, AC16/AC20)

São os `name:` dos jobs de `ci.yml`, com a matriz expandida. Os mesmos estão em `.github/rulesets/main.json`, e o guardrail `web/tests/unit/guardrails/ci-workflows.test.ts` falha se divergirem:

1. `Quality Gates`
2. `Build`
3. `Database Contract`
4. `Database Types` (drift de tipos quebra o build: AC10/AC20)
5. `Edge Runtime Contract`
6. `E2E Public`
7. `E2E Smoke (chromium-tablet-smoke)`
8. `E2E Smoke (firefox-smoke)`
9. `E2E Smoke (webkit-smoke)`

**Fora da lista, de propósito:** `E2E Authenticated (local)` (entra na lista depois de ativado e estável, ver §6), `E2E Authenticated (hosted) gate`/`E2E Authenticated (hosted)` (só roda em push na `main` ou dispatch; nunca bloqueia PR) e os workflows dormentes.

---

## 2. Segredos, variáveis e Environments (só nomes; valores nunca saem do painel)

Criados pelo dono em *Settings → Secrets and variables → Actions* (repositório) ou em *Settings → Environments → <nome>* (Environment). Todos os workflows falham fechado ou pulam com aviso quando o item falta.

### 2.1 Variáveis de repositório (`vars.*`)

| Nome | Valor esperado | Usado por | Passo |
|---|---|---|---|
| `E2E_AUTH_LOCAL_ENABLED` | `true` para ligar | `ci.yml` → `E2E Authenticated (local)` | 4 |
| `E2E_HOSTED_ENABLED` | `true` para ligar | `ci.yml` → `E2E Authenticated (hosted) gate` | 5 |
| `STAGING_ENABLED` | `true` para ligar | `staging.yml` | 3 |
| `EDGE_DEPLOY_ENABLED` | `true` para ligar | `deploy-edge-function.yml` | 7 |
| `EDGE_DEPLOY_PRODUCTION_PRECONDITION` | exatamente `ITER-002-e-ITER-003-aplicadas-em-producao`, **só depois** de colar em `docs/STATUS.md` a evidência das 13 migrations em produção | `deploy-edge-function.yml` (alvo `production`) | 7 |
| `DRIFT_ENABLED` | `true` para ligar | `schema-drift.yml` | 6 |
| `DRIFT_PRODUCTION_ENABLED` | `true` só com autorização do dono para ler produção | `schema-drift.yml` (alvo `production`) | 6 |
| `STAGING_PROJECT_REF` | ref do projeto de staging | `staging.yml`, `deploy-edge-function.yml`, `ci.yml` (hospedado) | 3 |
| `PRODUCTION_PROJECT_REF` | ref de produção (usado **só para recusar**: os workflows de staging/E2E abortam se o ref de staging for igual a ele) | os mesmos | 3 |

### 2.2 Segredos de repositório (`secrets.*`)

| Nome | O que é | Usado por | Passo |
|---|---|---|---|
| `DRIFT_STAGING_DATABASE_URL` | conexão `postgresql://` da role **somente leitura** do staging (§7) | `schema-drift.yml` | 6 |
| `DRIFT_PRODUCTION_DATABASE_URL` | idem, produção (só com autorização) | `schema-drift.yml` | 6 |
| `CRON_SECRET`, `SITE_URL` | já existentes (keep-alive); **sem mudança** | `supabase-keep-alive.yml` | — |

### 2.3 Environments

| Environment | Proteção recomendada | Segredos | Variáveis | Usado por |
|---|---|---|---|---|
| `staging` | sem revisor obrigatório; *Deployment branches*: `main` e branches protegidas | `SUPABASE_ACCESS_TOKEN` (token **com escopo só do projeto de staging**), `STAGING_DB_PASSWORD` | `SUPABASE_PROJECT_REF` (= ref de staging) | `staging.yml`, `deploy-edge-function.yml` (alvo staging) |
| `production` | **revisor obrigatório = dono**; *Deployment branches*: só `main` | `SUPABASE_ACCESS_TOKEN` (token com escopo só do projeto de produção e só a permissão de Edge Functions de que o deploy precisa) | `SUPABASE_PROJECT_REF` (= ref de produção) | `deploy-edge-function.yml` (alvo production) |
| `e2e-staging` | sem revisor (roda após merge); *Deployment branches*: só `main` | `STAGING_ANON_KEY`, `STAGING_SERVICE_ROLE_KEY` (do projeto de **staging**, nunca de produção) | `STAGING_MUTATION_CONFIRMATION` = `CONFIRM_STAGING_MUTATION:<ref-de-staging>` | `ci.yml` → `E2E Authenticated (hosted)` |

Observações:
- Tokens com escopo por projeto e permissão existem na Supabase (fonte: documentação oficial, guia "Personal access tokens", `apps/docs/content/guides/platform/personal-access-tokens.mdx` do repositório `supabase/supabase`, conferido em 2026-12-02). A CLI lê `SUPABASE_ACCESS_TOKEN` do ambiente, como os workflows fazem.
- A service role de **produção** continua fora do GitHub (ITER-003, D13). O E2E hospedado usa a service role do **staging**, que só tem dados sintéticos.
- Referenciar um Environment inexistente num job faz o GitHub criá-lo sem proteção. Por isso todo job com `environment:` só roda depois de um job "gate" que exige a variável de ativação; crie o Environment (com a proteção acima) **antes** de ligar a variável.

---

## 3. Passo 1: primeira execução do CI unificado (AC12, AC19, AC20)

Sem painel. O @devops faz o push e abre o PR (autoridade exclusiva), com confirmação do dono.

**Conferir no PR:**
1. Aparecem os 9 checks da §1.1 (mais os 3 dormentes, que terminam verdes com aviso "PULADO").
2. `Quality Gates`: resumo de cobertura no *Summary* do job (tabela por escopo) e artefato `coverage` com `lcov.info` e `coverage-summary.md`.
3. `Build`: artefato `web-build` (só `.next` sem cache e `public/vendor/tesseract`).
4. `E2E Public`: resumo com executados/pulados; os 4 casos autenticados de `auth.spec.ts` aparecem como **pulados** (por falta de credencial, esperado).
5. `Database Types`: verde. Se ficar vermelho, baixe o artefato `database-types`, compare com `web/src/types/database.generated.ts` e regenere localmente com `npm run gen:types` (Docker + Supabase CLI 2.107.0); o diff mostra o que mudou no schema.

**Riscos conhecidos da primeira execução (não verificados fora do GitHub):**
- `E2E Smoke (...)` passou a rodar contra o build de produção (`next start`), não mais contra `npm run dev` (D11). Uma falha aqui que não existia antes é diferença real entre dev e produção: investigar, não voltar ao dev sem registrar.
- `fs.globSync`/`path.matchesGlob` do runner de testes são experimentais no Node 22; o CI fixa 22.18.0 (localmente medido em 22.23.5).

**Rollback:** reverter o commit do workflow (o `node.js.yml` volta pelo histórico do Git). Não há estado fora do repositório.

---

## 4. Passo 2: proteção da `main` (AC16a, D6)

**Pré-condição:** os 9 checks da §1.1 rodaram verdes ao menos uma vez com esses nomes exatos. Marcar como obrigatório um check que nunca rodou trava todo PR em "Expected — Waiting for status".

**Regras do ruleset (`.github/rulesets/main.json`):**
- alvo: branch padrão (`~DEFAULT_BRANCH`);
- PR obrigatório, **0 aprovações** (ver alerta D6), descarta aprovação antiga em novo push, conversas resolvidas;
- os 9 checks obrigatórios, com branch atualizada (`strict_required_status_checks_policy: true`);
- sem push direto, sem force-push (`non_fast_forward`), sem apagar a branch (`deletion`);
- `bypass_actors` vazio (ninguém contorna, nem administradores).

> **Alerta D6 (committer único).** Há um único committer humano. Exigir 1 aprovação **trava o fluxo**: o GitHub não deixa o autor aprovar o próprio PR. Por isso o ruleset vem com `required_approving_review_count: 0`: a proteção vem dos checks obrigatórios e do PR obrigatório, não de revisão humana. Se um segundo revisor entrar no projeto, suba para 1.
>
> **Conflito com a prática atual de `git push -f origin main`.** A configuração de agentes do framework cita force-push direto na `main` para o app na Vercel. Com este ruleset, **push direto e force-push na `main` passam a ser recusados**; o caminho vira PR + merge (a Vercel continua publicando a partir do merge na `main`). O dono decide: (a) aplicar o ruleset como está e abandonar o force-push (recomendado: é o que o plano pede, "PR com checks obrigatórios"); ou (b) incluir um *bypass actor* (por exemplo o papel de administrador do repositório) com modo "pull request only" ou "always", o que enfraquece a garantia. Registrar a escolha em `docs/STATUS.md` §4.

**Aplicar (dono, ou @devops com confirmação explícita):**
- Painel: *Settings → Rules → Rulesets → New ruleset → Import a ruleset* → `.github/rulesets/main.json` → conferir → *Create*.
- Ou CLI (só o @devops, com confirmação): `gh api -X POST repos/<owner>/<repo>/rulesets --input .github/rulesets/main.json`.
- Opcional (endurecimento): no painel, em cada check obrigatório, fixar a origem em "GitHub Actions" para que só o Actions satisfaça o check.

**Verificar (AC16a):** abrir um PR de teste com uma mudança descartável que quebra um teste (por exemplo, um `assert` invertido numa branch que nunca será mesclada) e confirmar que o botão de merge fica bloqueado por esse check. Fechar o PR sem merge e apagar a branch. Evidência para `docs/STATUS.md`: nomes dos checks exigidos e "merge bloqueado: sim", sem captura com dados pessoais.

**Rollback:** *Settings → Rules → Rulesets → main protegida (ITER-004)* → *Enforcement status: Disabled* (ou apagar o ruleset). Via CLI: `gh api repos/<owner>/<repo>/rulesets` para achar o id e `gh api -X DELETE repos/<owner>/<repo>/rulesets/<id>`.

---

## 5. Passo 3: staging (AC15a, D4, D5)

Procedimento completo em [`staging-supabase.md`](staging-supabase.md): criar o projeto, os Environments `staging` e `e2e-staging`, as variáveis, aplicar as migrations pelo workflow (`dry_run` primeiro) e o que nunca apontar para ele.

**Verificar:** execução do `staging.yml` com `dry_run=true` lista as migrations pendentes; com `dry_run=false`, `supabase migration list --linked` mostra as 44 (ou mais) do repositório. Evidência: contagem de migrations em staging.

**Rollback:** `STAGING_ENABLED` diferente de `true` desliga o workflow; o projeto de staging pode ser pausado ou apagado no painel sem efeito em produção.

---

## 6. Passo 4 e 5: E2E autenticado (AC14a, D7)

**Recomendação D7: (c) os dois, com (a) obrigatório e (b) opcional.**
- (a) **Stack local efêmero no runner** (`E2E Authenticated (local)`): sem segredo, sem custo, sem dado real; `supabase start` sobe Auth, REST e Storage em `127.0.0.1`, os ciclos `scripts/e2e-auth-rls-cycle.mjs --local` e `e2e-lab-crud-cycle.mjs --local` criam e removem usuários sintéticos (`@example.test`) e recusam qualquer alvo que não seja loopback (`assertLocalSupabaseTarget`). Ativação: variável `E2E_AUTH_LOCAL_ENABLED=true`. Depois de 3 execuções verdes seguidas, o dono pode incluir `E2E Authenticated (local)` nos checks obrigatórios (editar `.github/rulesets/main.json` e a lista do guardrail no mesmo PR).
- (b) **Projeto de teste hospedado** (`E2E Authenticated (hosted)`): cobre o que o stack local não cobre (Auth real hospedado, e-mail/SMTP e configuração do painel). Exige o staging do passo 3 e o Environment `e2e-staging`; só roda em push na `main` ou dispatch, um de cada vez (`concurrency`), nunca em PR. Ativação: `E2E_HOSTED_ENABLED=true`.

**Não verificado aqui:** o job local não foi executado fora do GitHub (o stack completo precisa de várias imagens e de navegadores); a primeira execução é a prova. Os ciclos imprimem o e-mail sintético criado (`e2e-<papel>-<data>@example.test`), que não é PII.

**Verificar:** resumo do job com executados e pulados por spec; nenhum usuário `e2e-*` sobra no alvo (os ciclos conferem resíduos e falham se sobrar).

**Rollback:** variável diferente de `true` (o job volta a pular com aviso).

---

## 7. Passo 6: drift de schema (AC18a, D9)

**Recomendação D9:** versões aplicadas × repositório (`web/scripts/schema-drift-check.mjs`, via `psql`, sem Docker) como checagem padrão, mais os pacotes somente leitura de `web/scripts/staging-audit/sql/` quando atualizados (o `06-...sql` ainda lista as 31 migrations de 2026-12-01; o `09-iter003-blindagem.sql` confere objetos da `ITER-003`). Não usar `supabase db diff --linked` (exige credencial com mais poder e Docker). Alvo: staging sempre; produção só com `DRIFT_PRODUCTION_ENABLED=true`.

**Criar a role somente leitura (dono, no SQL Editor do projeto alvo; a senha é gerada e guardada só no painel/segredo):**

```sql
-- Role dedicada à checagem de drift: só lê a coluna "version" do histórico de migrations.
CREATE ROLE drift_reader LOGIN PASSWORD '<gerada-pelo-dono>';
ALTER ROLE drift_reader SET default_transaction_read_only = on;
GRANT USAGE ON SCHEMA supabase_migrations TO drift_reader;
GRANT SELECT (version) ON supabase_migrations.schema_migrations TO drift_reader;
```

- A role **não** é criada por migration (teria senha no repositório); é configuração do dono, como os segredos.
- Montar a URL `postgresql://drift_reader:<senha>@<host>:<porta>/postgres` a partir da string de conexão mostrada no painel do projeto (o formato do usuário no pooler pode exigir sufixo do projeto; seguir o painel) e salvar como `DRIFT_STAGING_DATABASE_URL` (ou `DRIFT_PRODUCTION_DATABASE_URL`).
- O script nunca imprime a URL, passa a conexão ao `psql` por variáveis `PG*` (não pela linha de comando), força `default_transaction_read_only=on`, `statement_timeout` e TLS (`sslmode=require` por padrão) e só lê `version`.

**Verificar:** `Schema drift (staging)` por dispatch. Com staging em dia: "sem drift". Em produção hoje (31 aplicadas, 44 no repositório) o resultado esperado é **DRIFT com 13 pendentes** até os runbooks da `ITER-002`/`ITER-003`; use `allow_pending=true` para conferir só que não há versão desconhecida. Evidência: contagens da tabela do resumo.

**Rollback:** `DRIFT_ENABLED` diferente de `true`; `DROP ROLE drift_reader;` no alvo; apagar o segredo.

---

## 8. Passo 7: deploy da Edge Function `parse-laudo` (AC17a, D8)

> **NÃO ATIVAR PARA PRODUÇÃO antes de as migrations da `ITER-002` e da `ITER-003` estarem aplicadas em produção** (runbooks [`iter-002-aplicacao-producao.md`](iter-002-aplicacao-producao.md) e [`iter-003-aplicacao-producao.md`](iter-003-aplicacao-producao.md)). A função do repositório depende das RPCs e do contador dessas migrations: sem elas, responde 503 em toda análise. O workflow recusa produção enquanto `EDGE_DEPLOY_PRODUCTION_PRECONDITION` não tiver o valor exato da §2.1.

**Recomendação D8:** só `workflow_dispatch`, com aprovação do Environment `production` pelo dono; **não** automático em cada merge (a função muda raramente, e o deploy precisa coincidir com a janela das migrations e do app descrita nos runbooks). Staging primeiro, sempre.

**Executar:** *Actions → Deploy Edge Function parse-laudo → Run workflow* (branch `main`) → `target=staging` → conferir → repetir com `target=production` dentro da janela do runbook da iteração; aprovar o Environment quando o GitHub pedir. O workflow roda `verify-edge-functions.mjs` e o mesmo `deno check` + bundle do `Edge Runtime Contract` antes do deploy e confere que o `SUPABASE_PROJECT_REF` do Environment bate com o alvo.

**Verificar:** Supabase → *Edge Functions* → `parse-laudo`: versão com a data do deploy; o resumo do job mostra o commit. Evidência: alvo, commit e data.

**Rollback:** o workflow só implanta produção a partir da `main`; o caminho é reverter a mudança da função por PR (`git revert`) e rodar o workflow de novo. Se não houver tempo para PR, usar o comando manual de contingência dos runbooks `iter-002`/`iter-003`: `git checkout <commit-anterior> -- supabase/functions/parse-laudo` numa cópia de trabalho e `supabase functions deploy parse-laudo --project-ref <ref>`. Para desligar o caminho automatizado: `EDGE_DEPLOY_ENABLED` diferente de `true`.

---

## 9. O que NÃO fazer

- Apontar qualquer E2E mutante (ciclos `e2e-*-cycle.mjs`, `E2E Authenticated (hosted)`) para produção. Os workflows recusam se o ref de staging for igual a `PRODUCTION_PROJECT_REF`; não contornar.
- Colocar a service role, o token ou a senha de **produção** em `e2e-staging`, `staging` ou em segredo de repositório.
- Ativar o deploy da Edge Function em produção antes das migrations da `ITER-002` e da `ITER-003` (ver §8).
- Marcar como obrigatório um check que ainda não rodou verde e estável, ou renomear job de `ci.yml` sem atualizar `.github/rulesets/main.json` no mesmo PR.
- Usar `supabase db push`, `migration repair` ou `db diff` contra produção a partir destes workflows (ADR-002, Decisão 7). O `staging.yml` só aceita o ref de staging.
- Criar a role de drift com mais do que `SELECT (version)` "para facilitar".
- Ligar uma variável de ativação antes de criar o Environment correspondente com a proteção da §2.3.

---

## 10. Rollback geral

| Item | Desfazer |
|---|---|
| CI unificado | reverter o commit; `node.js.yml` volta pelo Git |
| Proteção da `main` | desativar ou apagar o ruleset (§4) |
| Staging | `STAGING_ENABLED` ≠ `true`; pausar/apagar o projeto de staging |
| E2E autenticado | `E2E_AUTH_LOCAL_ENABLED`/`E2E_HOSTED_ENABLED` ≠ `true` |
| Drift | `DRIFT_ENABLED` ≠ `true`; `DROP ROLE drift_reader`; apagar segredo |
| Deploy da função | `EDGE_DEPLOY_ENABLED` ≠ `true`; voltar ao comando manual dos runbooks; redeploy do commit anterior |

---

## 11. Evidências para `docs/STATUS.md` (depois de cada passo)

- Passo 1: URL do run não é necessária; registrar "CI unificado verde em <data>, 9 checks" e a cobertura do resumo.
- Passo 2: "ruleset ativo; checks exigidos: <lista §1.1>; PR de teste bloqueado: sim; aprovações exigidas: 0; bypass: nenhum (ou a escolha do D6)".
- Passo 3: "staging criado (projeto separado); migrations aplicadas: N".
- Passos 4/5: "E2E autenticado local/hospedado: executados X, pulados Y".
- Passo 6: "drift staging: sem drift / N pendentes; produção: N pendentes, 0 desconhecidas".
- Passo 7: "parse-laudo: deploy por workflow em <alvo>, commit <sha curto>, data".

---

## 12. Decisões do dono (recomendações do @devops com fonte)

| # | Recomendação | Fonte |
|---|---|---|
| D4 | **Projeto Supabase separado no plano Free** como staging, não branching. O branching não serve ao plano Free: a documentação oficial diz que branches de preview e persistentes **bloqueiam a transferência de um projeto para uma organização no Free Plan** e que o uso de branches é cobrado por hora de compute e não é coberto pelo Spend Cap. A organização Free tem direito a **dois projetos Free ativos** (produção + staging cabem), e projeto Free é pausado após 7 dias de baixa atividade (staging parado pode ser pausado; reativar pelo painel antes de usar). Custo: zero no Free; o dono confirma que a cota de 2 projetos está livre. | Documentação oficial da Supabase, lida no repositório-fonte `supabase/supabase` (commit `6d8af8e`, 2026-12-02; o site `supabase.com` estava bloqueado pelo proxy deste ambiente): `guides/platform/project-transfer/requirements.mdx` (tabela "Features that block a transfer"), `guides/platform/manage-your-usage/branching.mdx`, `guides/platform/billing-faq.mdx` ("two active free projects"), `guides/platform/free-project-pausing.mdx`. **Não verificado:** a página de preços em si e se o plano atual da organização mudou. |
| D5 | Environments `staging`, `production` e `e2e-staging` com os nomes da §2; tokens da CLI com escopo por projeto; service role de produção fora do GitHub. | §2; `personal-access-tokens.mdx` (mesma fonte) |
| D6 | PR obrigatório, 0 aprovações, 9 checks obrigatórios, sem bypass, sem force-push; decidir explicitamente o abandono do force-push na `main`. | §4; GitHub não permite o autor aprovar o próprio PR |
| D7 | (c): local obrigatório depois de estável; hospedado opcional, só pós-merge. | §6 |
| D8 | Só `workflow_dispatch` + aprovação do Environment `production`; staging primeiro; produção só depois das migrations pendentes. | §8; runbooks `iter-002`/`iter-003` |
| D9 | Versões aplicadas × repositório via `psql` com role `drift_reader` só `SELECT (version)`; pacotes SQL somente leitura quando atualizados; staging sempre, produção só autorizada. | §7; ADR-002 (adendo ITER-004) |
