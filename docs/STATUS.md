# STATUS — Vet do Rim

> **Fonte única de estado do projeto.** Se outro documento contradiz este, vale este. Atualize aqui (com data e evidência) em vez de escrever status em outros arquivos.

- **Última atualização:** 2026-12-04, noite. Story `OPS-001` (Sprint A do plano de conclusão), tarefa A-10: seção 1 reescrita em tabelas curtas, com `main` em `dd392a3`, a auditoria de 2026-12-04 (73/100) e os vereditos de gate que estavam desatualizados. **Evidência nova de produção em 2026-12-04 (A-01, linhas V-03 e P-11 da seção 2.1):** a Vercel publica o `main` (`dd392a3`) e o banco tem **37** migrations (as 6 da `ITER-002` aplicadas, as 7 da `ITER-003` não). O app publicado chama funções da `ITER-003` que o banco não tem (seção 3.2). As demais evidências continuam as de 2026-12-01 (P-01 a P-10.b)
- **Índice da documentação:** [`docs/README.md`](README.md) · **Planos vigentes:** [`docs/plano-iteracao-2026-12.md`](plano-iteracao-2026-12.md) (Sprints 0 a 8) e [`docs/plano-conclusao-2026-12.md`](plano-conclusao-2026-12.md) (o que falta, Sprints A a G)

## 1. Repositório

Resumo curto. O detalhe de cada gate (commits, runs de CI, contagens por iteração) está na story e no arquivo de gate indicados; o texto longo que ficava aqui foi preservado em [`_archive/STATUS-secao-1-historico-ate-2026-12-04.md`](_archive/STATUS-secao-1-historico-ate-2026-12-04.md).

### 1.1 Estado geral

| Item | Estado | Fonte |
|---|---|---|
| `main` | **`e5db55a`** (2026-12-05, merge do PR #41: `REL-FIX-001`). Antes, no mesmo dia: `d9f1bba` (PR #40, `LAB-FIX-002`; CI: 12 success, 1 skipped) e `8bb3c22` (PR #39, `AUTH-FIX-001`). CI do PR #41 no commit testado (`134a590`): 12 checks success, 1 skipped; nos três jobs "E2E Smoke" (Chromium, Firefox, WebKit) os 3 testes passaram na primeira tentativa, sem repetição | `git fetch origin main` e `gh api …/commits/<sha>/check-runs` e log dos jobs, 2026-12-05 |
| Nota da auditoria | **73/100** (era 61 em 2026-12-01) | [`relatorios/auditoria-geral-2026-12-04.md`](relatorios/auditoria-geral-2026-12-04.md) |
| Gates locais (2026-12-04, sobre `dd392a3`) | `lint` OK · `typecheck` OK · `test` **918/918** com piso (`src/lib/**` 93,62 / 93,11 / 95,12; `src/app/api/**` 91,72 / 85,12 / 95,35) · `build` OK · `check:migrations` PASS (45) · `check:edge` PASS · `npm audit --omit=dev` 0. **Não rodados:** E2E, pgTAP, `check:predeploy` literal | sessão da auditoria de 2026-12-04 |
| Migrations no repositório | **45** (última `20261204120000`), protegidas por `supabase/migration-integrity.json` | `npm run check:migrations` |
| Migrations em produção | **45**, as mesmas do repositório (última `20261204120000`; `ITER-003` e peso aplicados em 2026-12-05, P-15 e P-19). Histórico: eram 37 em 2026-12-04 (última `20261201120500`; `iter002 = 6`, `iter003 = 0`; P-11). As 6 da `ITER-002` estão aplicadas, **sem registro de quem aplicou nem da verificação pós-aplicação** (runbook ITER-002 §3). **8 pendentes:** 7 da `ITER-003` e 1 do peso (`LAB-FIX-001`) | §2.1, P-11 |
| Commit publicado na Vercel | **`e5db55a`** (status da Vercel no commit: *Deployment has completed*, 2026-12-05; **comportamento novo da `LAB-FIX-002` e da `REL-FIX-001` ainda não conferido pelo dono em produção**). Antes: `d9f1bba` (*Deployment has completed*) e `8bb3c22` (*Deployment has completed*; comportamento novo conferido pelo dono no domínio de produção, V-06). Antes: `dd392a3` em *Production* (V-03, 2026-12-04), igual ao `main` daquela data. O painel informa que a produção é atualizada a cada push no `main` (publicação automática confirmada). **App da `ITER-003` sobre banco sem a `ITER-003`:** ver seção 3.2 | §2.1, V-03 |
| Trabalho em curso | Sprint A do plano de conclusão, story `OPS-001` | [`plano-conclusao-2026-12.md`](plano-conclusao-2026-12.md) |

### 1.2 Sprints do plano de iteração

| Sprint | Story | Estado | O que falta |
|---|---|---|---|
| 0 | [`ITER-000`](stories/ITER-000.verdade-producao-base-documental.md) | **Done** (2026-12-01) | — |
| 1 | [`ITER-001`](stories/ITER-001.integridade-dado-clinico.md) | **InReview**; código no `main` (PR #28) | Dono assinar os golden cases |
| 2 | [`ITER-002`](stories/ITER-002.fluxo-laudo-ia.md), [`ITER-002.1`](stories/ITER-002.1.reenvio-laudo-e-refund.md) | **Done no repositório**; **sem evidência de aplicação em produção** (31 migrations atestadas em 2026-12-01, seção 2) | Runbook [`iter-002-aplicacao-producao.md`](runbooks/iter-002-aplicacao-producao.md) (dono) |
| 3 | [`ITER-003`](stories/ITER-003.blindagem-e-isolamento.md) | **Done em local/CI**, gate CONCERNS (iteração 3, [gate](qa/gates/ITER-003-blindagem-e-isolamento.yml)); **sem evidência de aplicação em produção** (31 migrations atestadas em 2026-12-01, seção 2) | D14, depois o runbook [`iter-003-aplicacao-producao.md`](runbooks/iter-003-aplicacao-producao.md); itens baixos CSP-404, TEST-004, SEC-003, DOC-005 |
| 4 | [`ITER-004`](stories/ITER-004.testes-e-ci-de-verdade.md) | **Done**, no `main` (PR #31), gate CONCERNS (iteração 2, [gate](qa/gates/ITER-004-testes-e-ci-de-verdade.yml)); workflows prontos e **dormentes** | Ativação pelo runbook [`iter-004-ativacao-ci-staging.md`](runbooks/iter-004-ativacao-ci-staging.md) (dono). Follow-ups: REL-004, REQ-001, REQ-002, CLIN-001 (medium) e os low REL-002, TEST-001, TEST-002, MNT-001 a 003, REL-003, DOC-001 |
| 5 | [`ITER-005`](stories/ITER-005.acessibilidade-e-ux.md) | **Done**, no `main` (PR #32), gate CONCERNS (iteração 3, [gate](qa/gates/ITER-005-acessibilidade-e-ux.yml)) | **AC24a [Dono]** ([roteiro de leitor de tela](qa/roteiro-leitor-de-tela-ITER-005.md)); decisões UPC = 0, pares P1–P6, revisão visual. Follow-ups: **CLIN-009 (high), parcial**: fechado para controle de peso e IRA (`a0b6b1f`, conferido pelo `@qa` em 2026-12-05, teste que falha antes e passa depois nos 4 campos; registro no gate, `c9f1446`); idade em anos e meses do `PacienteForm` do `/lab` corrigida na story [`LAB-FIX-002`](stories/LAB-FIX-002.idade-do-paciente-so-inteiro.md) (gate CONCERNS sem achado high, [gate](qa/gates/LAB-FIX-002-idade-do-paciente-so-inteiro.yml); os 4 achados do gate corrigidos em seguida pelo `@dev`, **sem nova passagem do `@qa`**; mesclada no `main` pelo PR #40, `d9f1bba`, 2026-12-05; conferência do dono no `/lab` em produção ainda não registrada); **pendência do dono (A-09):** o caso de navegador com login (`lab-crud.spec.ts`) nunca rodou, só roda com o job autenticado do CI ativo; Dieta, Fluidoterapia e Reposição legado seguem contidas até a homologação; lacuna low: nenhum E2E digita vírgula na IRA com sessão. **REL-005 (high)**: corrigido na story [`REL-FIX-001`](stories/REL-FIX-001.perda-silenciosa-de-rascunho-entre-abas-na-planilha.md) (causa raiz: a aba que recebe o Web Lock pode ler cópia antiga do `localStorage`; gate CONCERNS na 2ª rodada, sem achado que bloqueie, [gate](qa/gates/REL-FIX-001-perda-silenciosa-de-rascunho-entre-abas-na-planilha.yml); o TEST-RF1-05 do gate foi fechado depois pelo `@dev`, **sem nova passagem do `@qa`**; mesclada no `main` pelo PR #41, `e5db55a`, 2026-12-05; no CI do PR os três jobs "E2E Smoke" passaram na primeira tentativa em Chromium, Firefox e WebKit, **uma execução só**, o que não prova estabilidade ao longo do tempo); resíduo low no backlog (B-12), TEST-005 (medium), low CLIN-010, DOC-007, SEC-004, A11Y-005, DOC-006. `/lab` cortado para a `ITER-005.1` |
| 6 | [`ITER-006`](stories/ITER-006.limpeza-e-design-system.md) | **Done**, no `main` (PR #34), gate PASS ([gate](qa/gates/ITER-006-limpeza-e-design-system.yml)) | `ITER-006.1` e `ITER-006.2` a redigir; coerência `ide.configs` × `ideSync` no `core-config.yaml`; referências a `.codex/` no `AGENTS.md` da raiz; `.git` de ≈ 45 MB (reescrita de histórico só com decisão do dono) |
| 7 | — | Não iniciada (LGPD e operação) | Decisão #4 (retenção) |
| 8 | — | Não planejada em detalhe (produto) | Decisão #5 |

### 1.3 Stories fora das sprints

| Story | Estado | O que falta |
|---|---|---|
| [`HOMOL-001`](stories/HOMOL-001.homologacao-reposicao-eletrolitica.md) (Reposição Eletrolítica) | **InProgress.** Gate técnico **parcial PASS** na iteração 2 ([gate](qa/gates/HOMOL-001-homologacao-reposicao-eletrolitica.yml), construção até a Onda E). Calculadora **contida**: `ClinicalReviewNotice` + `noindex`, interface nova não montada | Onda D (AC25 a AC31), fora do gate parcial: fontes, golden e textos assinados pelo dono, termo, D-acesso e D-indexação. A B6 e as 16 perguntas já foram respondidas pelo dono em 2026-12-03 ([respostas](clinical/eletrolitos/respostas-do-dono-2026-12-03-rodada-final.md)). Fluidoterapia, Dieta e magnésio seguem contidos |
| [`HOMOL-001.2`](stories/HOMOL-001.2.complementos-reposicao-eletrolitica.md) (complementos, `eletrolitos-1.2.2`) | Gate **PASS** na iteração 3 ([gate](qa/gates/HOMOL-001.2-complementos-reposicao-eletrolitica.yml), 2026-12-04). Campo Status da story ainda em "Ready for Review": a transição para Done técnico é do @po. **O dono confirmou a 1.2.2** em 2026-12-04 (commit `d2f4989`) | **Dono (AC22):** pergunta 1 (27,2 do cloreto e Plasma-Lyte), referência completa das fontes novas, arranjo dos e-mails e plantão, decisões de desenho, BM03 e dados formais da assinatura. A marcação formal (termo, `assinado: true`) é da Onda D. [`PARA-O-DONO.md`](clinical/eletrolitos/PARA-O-DONO.md) ainda pede "confirmo a 1.2.2": atualizar |
| [`LAB-FIX-001`](stories/LAB-FIX-001.peso-do-paciente-virgula-e-tres-casas.md) (peso com vírgula e 3 casas) | **Done técnico**, no `main` (PR #36), gate CONCERNS ([gate](qa/gates/LAB-FIX-001-peso-do-paciente.yml)). Migration `20261204120000` **sem evidência de aplicação em produção** (31 atestadas em 2026-12-01): até lá o banco arredonda a terceira casa | **Dono:** AC7 (conferir no celular) e AC8 (migration, por último, pelo [runbook](runbooks/lab-fix-001-aplicacao-producao.md)). Medium: TEST-LF-01, REL-LF-05. Re-review do @qa nos ajustes DOC-LF-07 a 09. Revisão do runbook pelo @data-engineer e pelo @devops; tela ainda não verificada no navegador |
| [`SITE-001`](stories/SITE-001.assinatura-anderflow-labs.md) (assinatura Anderflow Labs) | **Done**, gate PASS ([gate](qa/gates/SITE-001-assinatura-anderflow-labs.yml)), código em `63f3393` | Conferência visual de `/lab` e `/portal` pelo dono depois de publicar; low TEST-SITE-01 e 02 |
| [`LAB-ING-002`](stories/LAB-ING-002.entrada-por-foto.md) (entrada por foto) | **Done** | — |
| A redigir (@sm) | `ITER-005.1` (a11y do `/lab`), `ITER-006.1` (tokens, tema escuro, tabela evolutiva compartilhada), `ITER-006.2` (corte do `parse-laudo`, com prova de Deno), `HOMOL-001.1` (bomba separada de potássio, [insumo](clinical/eletrolitos/HOMOL-001.1-requisitos-do-dono-bomba-separada.md)) | — |

## 2. Produção

- **Último estado atestado:** 2026-12-01, pacote somente leitura da `ITER-000` — **as 31 migrations que o repositório tinha naquela data estão aplicadas em produção**, sem versões extras (P-01). A anterior era a reconciliação de 2026-11-04 ([`relatorios/reconciliacao-producao-2026-11-04.md`](relatorios/reconciliacao-producao-2026-11-04.md)).
- **`20261118120000`** (blindagem) e **`20261119120000`** (óbito): **aplicadas e com objetos conferidos** (P-02, P-03). P0-6 encerrado.
- **Volume em produção (2026-12-01):** 10 perfis (2 vet/admin), 1 clínica, 3 laudos — operação piloto.
- Edge Function `parse-laudo`: v11 publicada em 2026-11-05 (mesma fonte). Nada verificado depois disso.
- **Repositório × produção (2026-12-05, depois dos PRs #40 e #41):** `main` em `e5db55a` (Vercel: *Deployment has completed*); idade do paciente (`LAB-FIX-002`) e planilha entre abas (`REL-FIX-001`) mescladas, sem conferência do dono em produção; defeito do link de e-mail (P-18) corrigido e conferido em produção com token de teste (V-06). Seguem pendentes: Edge Function `parse-laudo` (adendo §5.4), `CRON_SECRET` e laudo preso (`prod1_preso = 1`), painel do Auth (§8.1), CSP, bucket `assets`, teste com link real de e-mail. O texto a seguir descreve o estado anterior.
- **Repositório × produção (2026-12-05, depois da P-19):** produção e repositório têm as mesmas **45** migrations. Pendências da janela: Edge Function `parse-laudo` (adendo §5.4), defeito do link de e-mail (P-18, story `AUTH-FIX-001`), validação das variáveis novas, painel do Auth (§8.1), CSP, laudo preso (`prod1_preso = 1`). O texto a seguir descreve o estado anterior.
- **Repositório × produção (2026-12-04, depois da A-01):** produção tem **37** migrations (P-11), o repositório **45**. São **8 pendentes**: 7 da `ITER-003` e 1 da `LAB-FIX-001`. A linha abaixo, escrita antes da conferência, supunha 31.
- **Repositório × produção (2026-12-04):** o repositório tem **45** migrations (última `20261204120000`, peso do paciente); produção atestada segue em 31. São **14 pendentes**, na ordem: 6 da `ITER-002`, 7 da `ITER-003`, 1 da `LAB-FIX-001` ([runbook](runbooks/lab-fix-001-aplicacao-producao.md), por último).
- **Repositório × produção (2026-12-02):** o repositório tem 44 migrations (última `20261202120600`); produção atestada tem 31. As 13 pendentes (6 da `ITER-002` + 7 da `ITER-003`) só entram pelos runbooks [`iter-002-aplicacao-producao.md`](runbooks/iter-002-aplicacao-producao.md) e [`iter-003-aplicacao-producao.md`](runbooks/iter-003-aplicacao-producao.md), nessa ordem, com confirmação do dono. **Não verificado:** qual commit está publicado hoje na Vercel (se o `main` com o código da `ITER-002` já foi implantado sem as migrations dela); o passo 1.2 do runbook da `ITER-003` confere.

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
| V-03 | Vercel: commit em *Production* (A-01, runbook ITER-003 §1.2) | **`dd392a3`** (igual ao `main`), implantado em 2026-12-04. O painel informa que a produção é atualizada por push no `main`. Conferido pelo dono no painel | 2026-12-04 |
| P-11 | Bloco P1 de `iter-003-producao.sql` (somente leitura) | `ultima_migration = 20261201120500`, `iter002 = 6`, `iter003 = 0`. As 6 migrations da `ITER-002` estão aplicadas; **não há registro** de quando, por quem, nem da verificação pós-aplicação (runbook ITER-002 §3), do deploy da Edge Function ou da execução do cron | 2026-12-04 |
| P-12 | Verificação pós-aplicação da `ITER-002` (runbook ITER-002 §3, somente leitura) | 14 de 15 colunas no esperado: `iter002 = 6`; perfis com reset nulo `0`; contador negativo `0`; `default_reset_ok`, `check_status_ok`, `reaper_nova_assinatura`, `rpcs_novas_existem`, `submissions_force_rls` = `true`; claims abertos sem ciclo `0`; EXECUTE indevido `0`; claims vencidos `0`; falhas do reaper em 24 h `0`; laudos em revisão `0`; laudos por IA concluídos sem revisão `0`. **Fora do esperado:** `prod1_preso = 1` (o laudo do PROD-1 ainda não foi destravado pelo cron). P0-5 (reset nulo) está resolvido no banco; P0-3, P0-4 e PROD-1 só fecham depois da execução do cron | 2026-12-05 |
| P-13 | Bloco P2 de `iter-003-producao.sql` (pré-checagem da `ITER-003`) | `clinicas_ativas = 1`, `ativas_sem_admin = 1`, `recepcao_ativas = 0`, `policies_storage_objects = 2`, `helper_storage_existe = true`, `clinical_actor_role_existe = true`, `tabela_rate_limit_anonimo_ja_existe = false`, `rpc_create_tutor_ja_existe = false`. Conforme o esperado antes do passo 3 | 2026-12-05 |
| P-14 | Verificador `09-iter003-blindagem.sql` (antes do `db push`) | I3-01 `OK` (nenhuma divergência), I3-02 `OK`, I3-04 `OK` (20 colunas): o `db push` não aborta por M1, M3 ou M7. I3-03 `1 de 1 ativas` (esperado até a D14). I3-05 `6 de 6`, I3-06 `0 de 7`. I3-07: 10 privilégios de escrita direta de `authenticated` nas 5 tabelas (a M5 remove). I3-08 a I3-10b = `0`. I3-11 e I3-12 `sim` (legado, passo 11.1). **I3-13: bucket `assets` existe, público, com `objetos = 1`** (a S-06 registrava o bucket vazio): o passo 11.2 vai parar; o dono confere o que é o objeto. I3-14: `subscriptions` só tem dependências próprias (2 CHECKs e 1 policy), sem FKs. I3-15: nenhuma dependência de `current_user_is_admin()` | 2026-12-05 |
| V-04 | Vercel: nomes das variáveis de ambiente (só nomes; runbook ITER-003 §4.1) | Existem em *Production*: `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (as duas últimas também em Preview) e outras seis do Supabase e do site. **Não existem:** `RATE_LIMIT_IP_PEPPER` (rotas de link de e-mail respondem 503 mesmo depois da migration M6), **`CRON_SECRET`** (as rotas de cron respondem 503 e não executam: o reaper da `ITER-002` nunca rodou em produção, o que explica `prod1_preso = 1` na P-12; **P0-4 segue aberto em produção**) e `CSP_REPORT_ONLY` (a CSP com nonce está imposta desde a publicação, sem fase de transição) | 2026-12-05 |
| P-15 | **Aplicação da `ITER-003` em produção** (E7 e E8 do [adendo](runbooks/ops-001-adendo-janela-iter-003.md) §5; executado pelo dono no SQL Editor, com o bloco gerado `runbooks/sql/ops-001-iter003-7-migrations.sql`) | Conferência final do bloco: `iter003_aplicadas = 7`, `ultima_migration = 20261202120600`. A E7 (bloco P3, promoção da membership da D14) antecedeu: o bloco da M1 aborta se houver clínica ativa sem `clinic_admin`, e não abortou (a saída `ativas_sem_admin = 0` do P3 não foi colada na conversa). **Pendente:** verificador `09` e bloco P5 (pós-checagens), conferências do app (§6.2), migration do peso, Edge Function. Variáveis `CRON_SECRET` e `RATE_LIMIT_IP_PEPPER`: o dono informou tê-las criado e feito *Redeploy*; validação pelo teste do link ainda não registrada | 2026-12-05 |
| P-16 | Verificador `09-iter003-blindagem.sql` **depois** da aplicação (pós-checagem, runbook ITER-003 §12.1) | Conforme: I3-01 `OK` (nenhuma divergência), I3-02 `OK`, I3-03 `0 de 1 ativas` `OK`, I3-04 `OK`; I3-05 `6 de 6`; I3-06 `7 de 7`; I3-07 `nenhum`; I3-08 `2`; I3-09 `20`; I3-10 `5`; I3-10b `2`. Como antes da janela e fora do escopo dela: I3-11 e I3-12 `sim` (legado, PROD-3); I3-13 `existe=1, publico=1, objetos=1` (bucket `assets`, PROD-4); I3-14 com 2 constraints e 1 policy próprias de `subscriptions`, sem FKs; I3-15 nenhuma | 2026-12-05 |
| P-17 | Bloco P5 de `iter-003-producao.sql` (pós-checagem complementar) | Conforme: `storage_drift = 0`, `ativas_sem_admin = 0`, `authenticated_executa_create_tutor = false`, `anon_executa_rate_limit = false`, `authenticated_insere_tutores = false`, `service_role_le_guarda_admin = false`; `janelas_rate_limit_anonimo = 0` (o contador sem login ainda não foi chamado depois da M6) | 2026-12-05 |
| P-18 | Conferência do app depois da `ITER-003` (runbook §6.2, itens 2 e 5; feita pelo dono no navegador, domínio de produção) | Item 2: `/lab` abriu com a lista de pacientes. Item 5: **defeito de código encontrado.** O botão de `/auth/confirmar` responde **403 "Request rejected"** (evento `csrf_rejected`). Causa reproduzida localmente no commit `dd392a3` com navegador real: as páginas de `/auth` saem com `Referrer-Policy: no-referrer` (`web/next.config.ts`), o que faz o navegador enviar `Origin: null` no envio do formulário, e `isStrictSameOriginPost` (`web/src/lib/auth-email-confirmation.ts`) recusa `Origin: null` antes de olhar `Sec-Fetch-Site`. **Efeito em produção:** todo link de e-mail (recuperar senha, confirmar e-mail, convite, link mágico) falha em qualquer navegador desde a publicação da `ITER-003`; login por senha não é afetado. Os testes unitários simulam os cabeçalhos e não há teste de ponta a ponta desse clique. Correção exige mudança de código (story nova). O teste do pepper por esta rota fica impossível até a correção; alternativa: `/auth/callback?code=…`, que chama o contador antes de tudo | 2026-12-05 |
| P-19 | Migration do peso (`20261204120000`, `LAB-FIX-001`) e papel da conta do dono, conferidos por consulta somente leitura depois da aplicação (bloco gerado `runbooks/sql/ops-001-peso-1-migration.sql`, que aborta se contagem, soma dos pesos ou permissões da coluna mudarem) | `ultima_migration = 20261204120000`; `tipo_do_peso = numeric(6,3)`; membership ativa da conta do dono (D14) com papel `clinic_admin`. **Produção e repositório com as mesmas 45 migrations.** A saída da conferência final do próprio bloco (`6` e `3`) não foi colada na conversa; o tipo da coluna confirma o mesmo fato | 2026-12-05 |
| V-05 | Variável `RATE_LIMIT_IP_PEPPER` e contador sem login em *Production* (teste alternativo ao do adendo §4, por causa do defeito P-18): o dono abriu `/auth/callback?code=<valor de teste>` no domínio de produção | Resposta: redirecionamento para `/auth/login?error=callback` (tela de login com o aviso de link não concluído). A rota chama o contador antes de tratar o `code` e responde 503 se o pepper, a service role ou a função `consume_anonymous_rate_limit` faltarem: não respondeu 503, logo os três funcionam. **Não validado por este teste:** `CRON_SECRET` (confere-se pela execução do cron) | 2026-12-05 |
| V-06 | Correção do defeito P-18 em *Production* (story `AUTH-FIX-001`, PR #39, `main` em `8bb3c22`): o dono abriu `/auth/confirmar?token_hash=<valor de teste>&type=recovery` no domínio de produção, em navegador de celular, e acionou o botão | Resposta: página "Recuperar senha" do site com o aviso "Este link é inválido, expirou ou já foi utilizado. Solicite um novo link abaixo." Não houve mais o 403 "Request rejected". **Não testado:** link real de e-mail (convite, confirmação ou recuperação com token válido) | 2026-12-05 |

Resultado que revele migration não aplicada ou bloqueador de segurança **não** é corrigido nesta tabela: vira story própria (ver `ITER-000`, Definição de pronto).

## 3. Pendências P0 abertas

Fonte: [auditoria 2026-12-01, seção 3](relatorios/auditoria-geral-2026-12-01.md). Sprint de correção conforme o plano.

| # | Achado | Sprint |
|---|---|---|
| ~~P0-1~~ | ~~Faixa de referência com "até" vira valor do paciente~~ — corrigido na Sprint 1 (ITER-001, no `main`) | 1 |
| ~~P0-2~~ | ~~Lançamento manual lê milhar pt-BR como decimal~~ — corrigido na Sprint 1 (`12.500` agora é recusado com mensagem, decisão D3) | 1 |
| P0-3 | Laudo por IA trava após falha recuperável e prende 1 unidade de cota | 2 |
| P0-4 | `recover_expired_laudo_claims` não é chamada por nada | 2 |
| P0-5 | Cota mensal de IA nunca renova (`ai_quota_reset_date` nulo) — **confirmado em produção: 10/10 perfis** (P-04) | 2 |
| ~~P0-6~~ | ~~`20261118120000` e `20261119120000` sem evidência em produção~~ — **encerrado:** aplicadas (P-01 a P-03) | 0 |

### 3.1 Achados novos da conferência de produção (2026-12-01)

| # | Achado | Evidência | Sprint |
|---|---|---|---|
| PROD-1 | 1 laudo preso em `processando` sem claim; a recuperação automática não o alcança | P-05.2, P-06.1 | 2 |
| PROD-2 | Clínica ativa sem `clinic_admin` (só 2 vets); bloqueia a regra planejada "clínica ativa exige admin" | P-08.3 | 3 (escrita em produção com runbook) |
| PROD-3 | Banco compartilhado com o app legado: `public.subscriptions` (1 linha) e `public.current_user_is_admin()` (SECURITY DEFINER, `search_path=public`, executável por `anon`), ambos fora do repositório | P-09.1–3, P-10.b | 3 (remover após confirmar S-02/S-03 e dependências) |
| PROD-4 | Bucket público `assets` não declarado pelo repositório | P-09.6, S-06 | conteúdo (logo antiga) excluído pelo dono; remover o bucket vazio na 3 |

**Sprint 3 (2026-12-02):** PROD-2, PROD-3, PROD-4 e V-02 (exclusão do projeto legado na Vercel) têm passo pronto no runbook [`iter-003-aplicacao-producao.md`](runbooks/iter-003-aplicacao-producao.md) (passos 3 e 11). **Continuam abertos** até o dono executar o runbook e colar aqui as evidências da seção 14 dele.

### 3.2 Achado da A-01 (2026-12-04): app novo sobre banco sem a ITER-003

Evidência: V-03 e P-11 (seção 2.1). O commit publicado (`dd392a3`) contém o merge da `ITER-003` (`525aaa3`, 2026-12-02) e o banco tem `iter003 = 0`. Leitura **pelo código do repositório, não testada em produção**:

| O que | Efeito esperado em produção | Fonte no código |
|---|---|---|
| Criar ou editar tutor e paciente | Falha: as rotas chamam `create_tutor`, `update_tutor`, `create_pet` e `update_pet`, criadas só pela migration `20261202120300`; não há caminho alternativo | `web/src/app/api/tutores/route.ts`, `web/src/app/api/pets/[id]/route.ts` |
| Links de e-mail (confirmação de cadastro, recuperação de senha) e login por provedor externo | Resposta 503 de indisponibilidade: o contador `consume_anonymous_rate_limit` só existe depois da `20261202120500` (falha fechada) | `web/src/app/auth/callback/route.ts`, `web/src/app/auth/confirmar/verificar/route.ts` |
| Login por e-mail e senha | Não passa por essas rotas | `web/src/components/auth/LoginForm.tsx` |
| Laudo: envio, leitura, revisão, lançamento manual | As funções da `ITER-002` existem no banco (`iter002 = 6`); a verificação pós-aplicação não está registrada | runbook ITER-002 §3 |
| Peso com 3 casas | O banco arredonda a terceira casa até a migration `20261204120000` | runbook LAB-FIX-001 §2 |

**Não verificado:** se algum usuário já encontrou esses erros; qual versão da Edge Function `parse-laudo` está publicada; se a variável `RATE_LIMIT_IP_PEPPER` existe na Vercel. **Decisão pendente do dono:** voltar o app para o último commit anterior à `ITER-003` (`34a5e17`) até a janela dela, ou seguir direto para a janela da `ITER-003` (ponto 16 da story `OPS-001`).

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
| 2026-12-02 | **CSP híbrida (ITER-003, D12 revista):** nonce só na área logada e nas páginas de autenticação que coletam credencial; páginas públicas voltam a ser estáticas, com cache de borda, e CSP compatível com conteúdo estático (sem nonce). Verificação: duas requisições à mesma página pública reutilizam o HTML em cache; duas requisições autenticadas recebem nonces diferentes (local feito; cache de borda real no Preview, runbook ITER-003 §4.6). | Dono |
| 2026-12-02 | **Falha fechada do login aceita (ITER-003, SEC-001/ADV-04c):** `/auth/callback` e `/auth/confirmar/verificar` respondem 503 se o contador estiver indisponível ou faltar `RATE_LIMIT_IP_PEPPER`. Condições: segredo validado antes de promover o deploy (runbook §4.5); alerta à equipe se ocorrer em produção (evento `distributed_rate_limit_unavailable`, limiar 1; depende do log drain, D11); usuário vê página de indisponibilidade temporária em português. | Dono |
| 2026-12-02 | **ITER-002 antes da ITER-003 (caminho A, D16):** as 6 migrations da `ITER-002` vão em janela própria, validadas pelo runbook dela; só depois as 7 da `ITER-003`. Caminho B (mesma janela) não escolhido. | Dono |
| 2026-12-02 | **Decisão #3 do plano (D1 da ITER-005): ramo A.** O resultado dos estágios IRIS 2–4 fica **aberto com aviso** de que deve ser confirmado pelo médico-veterinário, sem barreira de cadastro nesse ponto; o funil deixa de oferecer "criar conta" para desbloquear conduta. Alternativa descartada: só com conta profissional. Registrada pelo @po na validação da [`ITER-005`](stories/ITER-005.acessibilidade-e-ux.md). | Dono |
| 2026-12-02 | **IRIS, zero em campo opcional (ITER-005, CLIN-005/CLIN-006):** em SDMA, UPC e pressão arterial, zero digitado mostra "Resultado não é válido" e não classifica; campo em branco é "não avaliado". Negativo e não numérico seguem a regra do zero. Implementado em `web/src/lib/iris-staging.ts`; motor sem mudança. | Dono |
| 2026-12-02 | **PROD-2 (ITER-003, D14) pendente de identificação:** o dono não sabe qual das duas memberships `vet` vira `clinic_admin`; até decidir, as permissões ficam como estão e o `db push` da `ITER-003` não começa. Ver pendência D14 abaixo. | Dono |
| 2026-12-05 | **D14 decidida:** a membership que vira `clinic_admin` é a da conta do dono (identificada pela consulta somente leitura do runbook ITER-003 §3.0; os identificadores não são registrados aqui). O dono escreveu "D14 confirmo" na conversa. A promoção (bloco P3) acontece na janela, passo E7 do [adendo](runbooks/ops-001-adendo-janela-iter-003.md) | Dono |

### Pendentes do dono

Fonte: [plano, "Decisões pendentes do dono"](plano-iteracao-2026-12.md).

| # | Decisão | Bloqueia |
|---|---|---|
| 4 | Prazos de retenção de laudos e cadastros | Sprint 7 |
| 5 | Quais funções do legado valem trazer | Sprint 8 |
| ~~ITER-003 D14~~ | ~~Qual membership vira `clinic_admin` (PROD-2)~~ — **decidida em 2026-12-05** (ver "Registradas") | — |
| ITER-003 D15 | Confirmar, passo a passo, PROD-3 (`DROP` de `public.subscriptions` e `public.current_user_is_admin()`), PROD-4 (bucket `assets`) e V-02 (projeto legado na Vercel) | Só a execução de cada passo (runbook, passo 11) |
| ITER-003 D7 | Captcha: Turnstile ou hCaptcha, conta e chaves | Só a ativação (código dormente) |
| ITER-003 D8 | Proteção contra senha vazada: disponível no plano? Se não, aceitar o risco | Só a ativação |
| ITER-003 D9 | SMTP próprio: provedor, domínio remetente, SPF/DKIM/DMARC | Só a elevação dos limites de e-mail |
| ITER-003 D11 | Destino do log drain e do alerta (conta, custo, quem recebe) | O alerta real, inclusive a condição "equipe recebe alerta" da falha fechada do login (decisão de 2026-12-02) |
| ITER-003 D13 | Rotacionar a service role depois de retirá-la do GitHub | Só a rotação (a retirada do segredo não espera) |
| ITER-003 `/auth/cadastro` | Confirmar o desvio conservador do @dev: `/auth/cadastro` (antes estática) ficou na classe com nonce, por coletar senha | Nada (reversível) |
| ITER-003 D6 | Produto: a recepção deve cadastrar tutor/paciente pelo app? (hoje não pode; com a `ITER-003` também perde a escrita direta pela Data API) | Nada; mudança de produto futura |

## 5. Como atualizar este arquivo

1. Troque "PENDENTE" pelo resultado resumido e preencha a data. Sem PII, sem segredos.
2. Mudou o estado de `main`, dos gates ou de produção? Atualize as seções 1 e 2 com a fonte (commit, relatório ou runbook).
3. P0 corrigido: remova da seção 3 citando a story que o fechou.
