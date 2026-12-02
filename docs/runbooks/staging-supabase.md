# Runbook: staging Supabase (ITER-004, AC15)

- **Story:** [`ITER-004`](../stories/ITER-004.testes-e-ci-de-verdade.md) (AC15, AC15a; decisões D4, D5)
- **Escrito por:** @devops (Gage), 2026-12-02
- **Estado:** pronto no repositório; **staging não existe ainda**. O workflow `.github/workflows/staging.yml` está dormente (`STAGING_ENABLED`).
- **Substitui, para o ambiente de staging,** as partes de criação e alvo de [`staging-homologacao-e2e-runbook.md`](staging-homologacao-e2e-runbook.md) (de 2026-11-19, defasado: 31 migrations, CLI 2.115.0). Aquele continua valendo para a matriz de comandos manuais e o modo local.
- **Ordem geral de ativação:** [`iter-004-ativacao-ci-staging.md`](iter-004-ativacao-ci-staging.md), passo 3.
- **Sem segredos e sem PII neste documento.** Valores só no painel.

---

## 1. Decisão D4: projeto separado (recomendado) × branching

**Recomendação:** um **segundo projeto Supabase no plano Free**, na mesma organização, dedicado a staging.

Por quê (fonte: documentação oficial da Supabase lida no repositório-fonte `supabase/supabase`, commit `6d8af8e`, 2026-12-02; `supabase.com` bloqueado pelo proxy deste ambiente):
- **Branching não é opção no plano Free.** `guides/platform/project-transfer/requirements.mdx` lista "Preview and persistent branches" como recurso que bloqueia a transferência quando "the target organization is on the Free Plan"; `guides/platform/manage-your-usage/branching.mdx` diz que branches são cobrados por hora de compute ("Branching Compute Hours") e **não** são cobertos pelo Spend Cap. Os guias de branching não afirmam literalmente "indisponível no Free"; a conclusão é inferência forte dessas duas páginas. A página de preços não pôde ser lida (**não verificado**).
- **Dois projetos Free ativos por organização** (`guides/platform/billing-faq.mdx`): produção + staging cabem, se a cota estiver livre (o dono confere; membros Owner/Admin contam para a cota).
- **Pausa por inatividade** (`guides/platform/free-project-pausing.mdx`): projeto Free com baixa atividade por 7 dias é pausado. Staging pausado se reativa pelo painel antes do uso; **não** criar keep-alive para staging (não há dado a preservar).

Alternativa, se o dono migrar para plano pago: branch persistente de staging. Os workflows funcionam igual (o branch tem ref e credenciais próprios); só muda o passo 2.

---

## 2. Criar o staging (dono)

1. Supabase → *New project* na mesma organização; nome sem dado pessoal (por exemplo `vetdorim-staging`); região igual à de produção; senha do banco gerada pelo painel e guardada **só** no gerenciador do dono.
2. **Nunca** importar dados de produção. Staging só recebe dados sintéticos (e-mails `@example.test`, UUIDs gerados, PDFs sintéticos).
3. Auth: mesmas configurações de segurança de produção (confirmação de e-mail, URLs de redirect apontando para `http://localhost:3000` e para preview, nunca para o domínio de produção). SMTP próprio é opcional em staging.
4. Edge Function secrets de staging: se for testar `upload-ia.spec.ts`, usar chave de provedor de IA **de teste/limitada**, nunca a de produção; sem ela, a análise por IA em staging responde erro (esperado).
5. Anotar o ref do projeto e criar no GitHub (nomes na §2 do runbook de ativação):
   - variáveis de repositório `STAGING_PROJECT_REF` e `PRODUCTION_PROJECT_REF`;
   - Environment `staging`: segredos `SUPABASE_ACCESS_TOKEN` (token com escopo só do projeto de staging) e `STAGING_DB_PASSWORD`; variável `SUPABASE_PROJECT_REF` (= ref de staging);
   - Environment `e2e-staging` (para o E2E hospedado): segredos `STAGING_ANON_KEY`, `STAGING_SERVICE_ROLE_KEY`; variável `STAGING_MUTATION_CONFIRMATION` = `CONFIRM_STAGING_MUTATION:<ref-de-staging>`.
6. Só então: variável de repositório `STAGING_ENABLED=true`.

---

## 3. Aplicar migrations em staging **antes** de produção

Sempre pelo workflow `Staging - migrations e Edge Function` (*Actions → Run workflow*, branch `main`):

1. `dry_run=true` (padrão): `supabase db push --linked --dry-run` lista o que seria aplicado. Conferir que são as migrations esperadas.
2. `dry_run=false`: aplica (`supabase db push --linked`) e mostra `supabase migration list --linked`.
3. Opcional `deploy_function=true` (com `dry_run=false`): implanta `parse-laudo` em staging.

O workflow falha fechado se faltar segredo/variável, se o ref não tiver o formato de project ref ou se o ref de staging for igual ao de produção. Roda `verify-migration-integrity.mjs --check` e `verify-edge-functions.mjs` antes de tocar o projeto.

Depois de aplicar em staging, conferir com as consultas somente leitura de `web/scripts/staging-audit/sql/` (SQL Editor do staging) e com a checagem de drift (§5). Só então seguir os runbooks de produção da iteração.

---

## 4. E2E autenticado contra staging (AC14)

- No CI: job `E2E Authenticated (hosted)` (ver runbook de ativação, §6). Ativar com `E2E_HOSTED_ENABLED=true` depois do passo 2.
- À mão (de `web/`, com as variáveis do staging no ambiente local do dono, nunca em arquivo versionado): `SUPABASE_ENVIRONMENT=staging`, `SUPABASE_PROJECT_REF`, `NEXT_PUBLIC_SUPABASE_URL=https://<ref-de-staging>.supabase.co`, `SUPABASE_MUTATION_CONFIRMATION=CONFIRM_STAGING_MUTATION:<ref-de-staging>`, chaves do staging; então `npm run test:e2e:auth-rls` e `npm run test:e2e:lab-crud`. Os ciclos recusam alvo sem confirmação explícita (`scripts/lib/supabase-target.mjs`).

---

## 5. Drift contra staging (AC18)

Criar a role `drift_reader` (SQL no runbook de ativação, §7) no staging, salvar `DRIFT_STAGING_DATABASE_URL` e ligar `DRIFT_ENABLED=true`. O workflow `Schema drift (somente leitura)` roda toda segunda às 09:00 UTC e por dispatch.

---

## 6. Destruir ou reiniciar o staging

- **Reiniciar o schema:** não há `db reset` remoto nos workflows (de propósito). Para recomeçar do zero, apagar o projeto de staging no painel e repetir a §2 (o ref muda: atualizar `STAGING_PROJECT_REF`, `SUPABASE_PROJECT_REF` do Environment, `STAGING_MUTATION_CONFIRMATION` e a URL do drift).
- **Pausar:** pelo painel (ou deixar a pausa automática do Free agir).
- **Desligar os workflows:** `STAGING_ENABLED`, `E2E_HOSTED_ENABLED` e `DRIFT_ENABLED` ≠ `true`.

---

## 7. O que nunca apontar para o staging

- Dados reais de clínica, tutor, paciente ou laudo; dumps ou backups de produção.
- Domínio de produção como URL de redirect do Auth.
- Chaves, tokens ou senha de produção (inclusive a chave do provedor de IA de produção).
- O app de produção na Vercel (as variáveis de Production da Vercel continuam apontando só para produção).
