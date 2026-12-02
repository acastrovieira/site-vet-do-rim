# STATUS — Vet do Rim

> **Fonte única de estado do projeto.** Se outro documento contradiz este, vale este. Atualize aqui (com data e evidência) em vez de escrever status em outros arquivos.

- **Última atualização:** 2026-12-02 (aplicação da `ITER-002` em produção, evidências A-01 a A-08)
- **Índice da documentação:** [`docs/README.md`](README.md) · **Plano vigente:** [`docs/plano-iteracao-2026-12.md`](plano-iteracao-2026-12.md)

## 1. Repositório

| Item | Estado |
|---|---|
| `main` | `34a5e17` (2026-12-02, inclui Sprints 0, 1 e 2 e a entrada por foto, via PRs #27, #28 e #29) |
| Branch de trabalho | `claude/practical-albattani-qnh8nn` (Sprint 0 / `ITER-000`) |
| Gates (2026-12-01) | `npm run lint` OK · `npm run typecheck` OK · `npm test` **258/258** OK (após merge do `main` com a Sprint 1). Build e E2E não executados |
| Auditoria geral | **61/100** — [`relatorios/auditoria-geral-2026-12-01.md`](relatorios/auditoria-geral-2026-12-01.md) |
| Migrations no repositório | 37 em `supabase/migrations/` (última: `20261201120500`), protegidas por `supabase/migration-integrity.json` |
| CI no `main` (`34a5e17`) | 7 de 7 jobs verdes: Quality Gates, Database Contract, Edge Runtime Contract, build e 3 smokes |
| Sprint 0 | **Concluída** em 2026-12-01 — [`stories/ITER-000.verdade-producao-base-documental.md`](stories/ITER-000.verdade-producao-base-documental.md) (Done) |
| Sprint 1 | **InReview** — [`stories/ITER-001.integridade-dado-clinico.md`](stories/ITER-001.integridade-dado-clinico.md): código no `main` (PR #28); aguarda o dono assinar os golden cases |
| Sprint 2 | **Aplicada em produção** em 2026-12-02 — [`stories/ITER-002.fluxo-laudo-ia.md`](stories/ITER-002.fluxo-laudo-ia.md) e [`stories/ITER-002.1.reenvio-laudo-e-refund.md`](stories/ITER-002.1.reenvio-laudo-e-refund.md) (Done, QA gate CONCERNS). Evidências na seção 2.2 |
| Entrada por foto | **No ar, sem liberação formal** — [`stories/LAB-ING-002.entrada-por-foto.md`](stories/LAB-ING-002.entrada-por-foto.md) (Done, CONCERNS). Foi publicada junto com o PR #29; as condições L1 (golden cases da Sprint 1 assinados) e L2 (teste em aparelho real) seguem pendentes |

## 2. Produção

- **Último estado atestado:** 2026-12-02 — **as 37 migrations do repositório estão aplicadas e registradas em produção** (31 atestadas em 2026-12-01 pela `ITER-000`, P-01, mais as 6 da `ITER-002`, seção 2.2). A anterior era a reconciliação de 2026-11-04 ([`relatorios/reconciliacao-producao-2026-11-04.md`](relatorios/reconciliacao-producao-2026-11-04.md)).
- **`20261118120000`** (blindagem) e **`20261119120000`** (óbito): **aplicadas e com objetos conferidos** (P-02, P-03). P0-6 encerrado.
- **Volume em produção (2026-12-01):** 10 perfis (2 vet/admin), 1 clínica, 3 laudos — operação piloto.
- Edge Function `parse-laudo`: **v13** publicada em 2026-12-02 00:24 UTC a partir de `d10f7e2` (arquivos conferidos por tamanho contra o commit), com bundling no servidor (`--use-api`). Antes dela estava a v12, de 2026-11-20, cuja publicação não tinha sido registrada (o repositório só registrava a v11, de 2026-11-05).
- App: deploy de produção da Vercel concluído para `34a5e17` em 2026-12-02.

### 2.1 Evidências de produção

Execução: runbook [`runbooks/iter-000-conferencia-producao.md`](runbooks/iter-000-conferencia-producao.md). O dono roda as consultas (somente leitura) e os painéis, e cola aqui **apenas** contagens, booleanos e nomes de objetos — nunca PII, chaves, e-mails ou paths de storage.

| ID | Verificação | Resultado | Data |
|---|---|---|---|
| P-01 | Migrations aplicadas em produção × as 31 do repositório | **OK** — 31 de 31 aplicadas; nenhuma versão extra; última `20261119120000`. | 2026-12-01 |
| P-02 | Objetos da `20261118120000` presentes | **OK** — FORCE RLS em `profiles`; `clinic_id` NOT NULL 6/6; `profiles_select_own` presente e a antiga ausente; `authenticated` sem INSERT/UPDATE/DELETE em `laudos_pdf`; índices/constraint e trigger de óbito presentes. | 2026-12-01 |
| P-03 | Objetos da `20261119120000` presentes (`record_pet_death`, `pet_death_events`) | **OK** — `pet_death_events` com RLS forçada; `record_pet_death` (public e private) executável só por `service_role`; trigger append-only e policy presentes. | 2026-12-01 |
| P-04 | Cota de IA: `profiles` com `ai_quota_reset_date` nulo (contagem) | **ATENÇÃO — P0-5 confirmado:** 10 de 10 perfis (2 de 2 vet/admin) com `ai_quota_reset_date` nulo. Nenhum perfil com cota esgotada hoje; nenhum com cota mal configurada. Papel da consulta ignora RLS (P-04.0 OK). | 2026-12-01 |
| P-05 | Laudos por status (contagem; em especial `processando`) | **ATENÇÃO:** 3 laudos (0 pendente, 1 processando, 1 concluído, 1 erro). **1 laudo preso em `processando`** há mais de 30 min, sem claim associado (hipótese não confirmada: resquício do fluxo anterior ao controle de claims). | 2026-12-01 |
| P-06 | Claims de IA presos (`retryable_error`/`processing` com lease vencida) | **OK** — 0 claims no banco; nenhuma cota presa. Função de recuperação existe, mas **pg_cron ausente/ilegível**: nada a agenda (confirma P0-4). | 2026-12-01 |
| P-07 | Policies de `storage.objects` | **OK** — RLS em `storage.objects`; só `reserved_upload_laudos` (INSERT) e `reserved_read_laudos` (SELECT), ambas `{authenticated}`, bucket `laudos` + `can_access_reserved_laudo_object` restrito a vet/clinic_admin. | 2026-12-01 |
| P-08 | Número de clínicas e de memberships `clinic_admin` | **ATENÇÃO:** 1 clínica ativa; 2 memberships `vet` ativas; **0 `clinic_admin`** (clínica sem administrador). Nenhum vet/admin sem membership. | 2026-12-01 |
| P-09 | Indícios do app legado no banco (ex.: `to_regclass('public.subscriptions')`) | **ATENÇÃO — banco compartilhado com o legado:** `public.subscriptions` existe (1 linha, 1 policy), não declarada por nenhuma migration. **Bucket público `assets`** não declarado pelo repositório (conteúdo não verificado). Nenhuma coluna ou função extra em `public` por nome. | 2026-12-01 |
| P-10 | Bloqueadores de segurança (grants, SECURITY DEFINER, policies — pacote `01`–`05`) | **OK após ajuste do verificador** — 11/12 passaram de primeira; a SEC-010 acusou só `service_role_insert_profile` (`{service_role}`, `WITH CHECK true`), que não abre acesso a cliente. SEC-010 passou a ignorar policies exclusivas do `service_role` (validado em Postgres local: ainda reprova `true` para `authenticated`). | 2026-12-01 |
| P-10.b | Funções SECURITY DEFINER e quem pode executá-las (bloco do `02`) | **ATENÇÃO (drift baixo):** nenhuma função executável por `PUBLIC`; todas as SECURITY DEFINER com `search_path` fixo. Porém existe `public.current_user_is_admin()` — SECURITY DEFINER, `search_path=public`, executável por `anon` e `authenticated` — que o repositório **remove** em `20260624000100:86`. Provável resquício/uso do legado (`subscriptions`). `consume_clinical_rate_limit` com `search_path` não vazio (já conhecido). | 2026-12-01 |
| V-01 | Vercel: projetos e domínios | **OK** — 2 projetos: o deste site (`web-sepia-eta-30.vercel.app`, última implantação = merge do PR #26 em 20/11, ou seja, `main` `6af9705`) e o do legado. O domínio próprio não aparece na captura; não verificado qual projeto o atende, mas o legado não tem produção. | 2026-12-01 |
| V-02 | Vercel: legado publicado? `vetdorim.com.br/lab_evolution` aponta para ele? | **OK** — `vet-do-rim-analise-laboratorial` existe na Vercel **sem implantação em produção** (último commit 14/05); `/lab_evolution` não está no ar (dono). Excluir o projeto na Sprint 3 para eliminar implantações de preview. | 2026-12-01 |
| S-01 | Supabase: project ref deste site | **OK** — `ycclyzoslirpnnwgzrqx` (URL confirmada pelo dono). | 2026-12-01 |
| S-02 | Supabase: ref igual ao do legado (`ycclyzoslirpnnwgzrqx`)? | **SIM — mesmo projeto do legado.** O ref coincide com o do `.env.example` do app antigo; confirma P-09 (banco compartilhado). | 2026-12-01 |
| S-03 | Supabase: Edge Functions publicadas (`parse-laudo`, `drive-manager`) | **OK** — só `parse-laudo` publicada; `drive-manager` (do legado) **não existe** no projeto. | 2026-12-01 |
| S-04 | Supabase: configuração de Auth (painel × `supabase/config.toml`) | Confirmação de e-mail **mantida**; MFA **não será adotado** (decisão do dono). Configuração de e-mail a melhorar na Sprint 3. | 2026-12-01 |
| S-06 | Supabase: conteúdo do bucket público `assets` (só imagens institucionais ou há dado de paciente/tutor?) | **Resolvido pelo dono:** continha só uma logo antiga, já excluída. Bucket `assets` (público) segue existindo vazio — remover na Sprint 3. | 2026-12-01 |
| S-05 | Supabase: backups (existência, retenção, último restore testado) | **Sem backup acessível ao dono** no plano Free. Backup lógico agendado entra na Sprint 7. | 2026-12-01 |

Resultado que revele migration não aplicada ou bloqueador de segurança **não** é corrigido nesta tabela: vira story própria (ver `ITER-000`, Definição de pronto).

### 2.2 Aplicação da ITER-002 em produção (2026-12-02)

Runbook: [`runbooks/iter-002-aplicacao-producao.md`](runbooks/iter-002-aplicacao-producao.md). Aplicado pelo dono no SQL Editor, uma migration por vez, com registro manual em `supabase_migrations.schema_migrations` (o SQL Editor não registra); ordem banco → Edge Function → app. Só contagens e booleanos abaixo.

| ID | Verificação | Resultado |
|---|---|---|
| A-01 | Pré-checagem de contagens | **OK** — última migration `20261119120000`; 0 da ITER-002 aplicadas; 10 de 10 perfis com reset nulo; 0 perfis com cota esgotada ou contador negativo; 0 claims abertos, vencidos ou `retryable_error`; 1 laudo `processando` sem claim (PROD-1); 0 status fora da CHECK; 3 laudos. `laudos_ia_concluidos_d7 = 0` (o runbook esperava 1: o laudo `concluido` não veio da IA) |
| A-02 | Nomes das CHECKs de status e de evento | **OK** — exatamente `laudos_pdf_status_check` e `laudo_ia_claim_events_event_code_check`, com as definições esperadas |
| A-03 | Migration 1 (`…120000`, schema) | **OK** — registrada; CHECK aceita `aguardando_revisao`; 3 colunas de revisão; `lab_result_submissions` criada; 3 laudos |
| A-04 | Migration 2 (`…120100`, backfill) | **OK** — 0 perfis com reset nulo; 10 de 10 com ciclo de 30 dias; 0 esgotados; 0 contador negativo |
| A-05 | Migrations 3 a 6 e verificação pós-migration | **OK** — 6 de 6 registradas; reaper com a assinatura nova; RPCs novas existem (confirmar, rejeitar, salvar local, lançamento manual); FORCE RLS em `lab_result_submissions`; 0 claims abertos sem ciclo; **0 funções executáveis por `anon`/`authenticated`**; 3 laudos |
| A-06 | Edge Function | **OK** — `parse-laudo` ACTIVE, versão 13 |
| A-07 | App | **OK** — PR #29 incorporado (`34a5e17`); deploy de produção concluído; `CRON_SECRET` existe (confirmado pelo dono, valor não verificado) |
| A-08 | Verificação antes da primeira execução do cron | **OK para este ponto** — 0 claims vencidos; 0 falhas de recuperação; 0 laudos em revisão; laudos por status: `concluido=1`, `erro=1`, `processando=1`. O laudo de PROD-1 ainda está preso, como esperado antes do cron |

**Ainda não verificado em produção:**

- Primeira execução do cron `recover-laudo-claims` (agendado para 06:30 UTC diariamente; o dono não localizou a tela de Cron Jobs para disparar à mão). Depois dela, o esperado é `laudo_preso = 0` e 1 laudo em `erro` com `stale_processing_recovered`.
- Nenhuma leitura por IA, revisão, rejeição, reenvio ou lançamento manual foi exercitada em produção depois da aplicação.
- Nenhum backup foi feito antes da aplicação (plano Free, S-05). O estado anterior do que foi escrito está registrado em A-01.

## 3. Pendências P0 abertas

Fonte: [auditoria 2026-12-01, seção 3](relatorios/auditoria-geral-2026-12-01.md). Sprint de correção conforme o plano.

| # | Achado | Sprint |
|---|---|---|
| ~~P0-1~~ | ~~Faixa de referência com "até" vira valor do paciente~~ — corrigido na Sprint 1 (ITER-001, no `main`) | 1 |
| ~~P0-2~~ | ~~Lançamento manual lê milhar pt-BR como decimal~~ — corrigido na Sprint 1 (`12.500` agora é recusado com mensagem, decisão D3) | 1 |
| P0-3 | Laudo por IA trava após falha recuperável e prende 1 unidade de cota — **correção aplicada em produção** (banco, Edge Function v13 e app, seção 2.2); fica aberto até uma leitura por IA real ser exercitada em produção | 2 |
| P0-4 | `recover_expired_laudo_claims` não é chamada por nada — **rota de cron publicada e agendada** (diária, 06:30 UTC); fica aberto até a primeira execução ser conferida | 2 |
| ~~P0-5~~ | ~~Cota mensal de IA nunca renova (`ai_quota_reset_date` nulo)~~ — **encerrado** em 2026-12-02: 0 de 10 perfis com reset nulo, 10 de 10 com ciclo de 30 dias (A-04) | 2 |
| ~~P0-6~~ | ~~`20261118120000` e `20261119120000` sem evidência em produção~~ — **encerrado:** aplicadas (P-01 a P-03) | 0 |

### 3.1 Achados novos da conferência de produção (2026-12-01)

| # | Achado | Evidência | Sprint |
|---|---|---|---|
| PROD-1 | 1 laudo preso em `processando` sem claim — a recuperação agora o alcança (cron); **ainda preso** até a primeira execução (A-08) | P-05.2, P-06.1, A-08 | 2 |
| PROD-2 | Clínica ativa sem `clinic_admin` (só 2 vets); bloqueia a regra planejada "clínica ativa exige admin" | P-08.3 | 3 (escrita em produção com runbook) |
| PROD-3 | Banco compartilhado com o app legado: `public.subscriptions` (1 linha) e `public.current_user_is_admin()` (SECURITY DEFINER, `search_path=public`, executável por `anon`), ambos fora do repositório | P-09.1–3, P-10.b | 3 (remover após confirmar S-02/S-03 e dependências) |
| PROD-4 | Bucket público `assets` não declarado pelo repositório | P-09.6, S-06 | conteúdo (logo antiga) excluído pelo dono; remover o bucket vazio na 3 |

## 4. Decisões

### Registradas

| Data | Decisão | Quem |
|---|---|---|
| 2026-12-01 | **Projeto único:** a evolução acontece só neste repositório. `acastrovieira/vet-do-rim-analise-laboratorial` é **legado**. | Dono |
| 2026-12-01 | **Decisão #6:** arquivar `acastrovieira/vet-do-rim-analise-laboratorial`. O proxy desta sessão bloqueia a mudança de configuração do repositório; o arquivamento é feito pelo dono em Settings → Danger Zone. | Dono |
| 2026-12-01 | **Sem MFA.** Manter a confirmação de e-mail e melhorar sua configuração. Risco aceito: conta de veterinário protegida só por senha (mitigar com requisitos de senha, proteção contra senha vazada e captcha). | Dono |
| 2026-12-01 | **Plano Free do Supabase:** sem backup pelo painel; adotar backup lógico agendado (Sprint 7). | Dono |
| 2026-12-01 | **Faixas de ureia/creatinina (D1 da ITER-001):** nenhuma faixa fixa; vale a faixa impressa no laudo. O SQL de `populate_exam_result_items` fica para a Sprint 2. | Dono |
| 2026-12-01 | **Δ creatinina na IRA (D2 da ITER-001):** ≥ 0,3 mg/dL em 48 h. | Dono |

### Pendentes do dono

Fonte: [plano, "Decisões pendentes do dono"](plano-iteracao-2026-12.md).

| # | Decisão | Bloqueia |
|---|---|---|
| 3 | Resultado dos estágios IRIS 2–4: aberto com aviso ou só com conta profissional | Sprint 5 |
| 4 | Prazos de retenção de laudos e cadastros | Sprint 7 |
| 5 | Quais funções do legado valem trazer | Sprint 8 |

## 5. Como atualizar este arquivo

1. Troque "PENDENTE" pelo resultado resumido e preencha a data. Sem PII, sem segredos.
2. Mudou o estado de `main`, dos gates ou de produção? Atualize as seções 1 e 2 com a fonte (commit, relatório ou runbook).
3. P0 corrigido: remova da seção 3 citando a story que o fechou.
