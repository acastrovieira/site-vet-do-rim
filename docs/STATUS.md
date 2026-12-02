# STATUS — Vet do Rim

> **Fonte única de estado do projeto.** Se outro documento contradiz este, vale este. Atualize aqui (com data e evidência) em vez de escrever status em outros arquivos.

- **Última atualização:** 2026-12-02 (story `ITER-005` de volta ao QA depois das correções do gate FAIL da iteração 1: §1 com `main` `a67c640` e a branch da Sprint 5, §4 com a decisão #3 registrada e as pendências do dono do IRIS, §5 com pendências técnicas e débitos da Sprint 5; evidências de produção continuam as de 2026-12-01, P-01 a P-10.b)
- **Índice da documentação:** [`docs/README.md`](README.md) · **Plano vigente:** [`docs/plano-iteracao-2026-12.md`](plano-iteracao-2026-12.md)

## 1. Repositório

| Item | Estado |
|---|---|
| `main` | `a67c640` (2026-12-02, merge do PR #31; inclui as Sprints 0 a 4 e as 44 migrations). Fonte: `origin/main` local em 2026-12-02 |
| Branch de trabalho | `claude/vigilant-ride-mvsuc5` (Sprint 5 / `ITER-005`, e a story `LAB-FIX-001`), commits sobre `a67c640`, publicados em `origin/claude/vigilant-ride-mvsuc5`. **Sem PR aberto e sem merge:** o merge da `ITER-005` aguarda os 3 pontos do dono sobre o IRIS |
| Gates (2026-12-02, branch da `ITER-004`, local) | `npm run lint` OK (agora `src/`, `scripts/` e `tests/`) · `npm run typecheck` OK · `npm test` **663/663** OK (por glob, com cobertura e piso final; reexecutado pelo @qa em `134fe2e`; os demais gates abaixo foram medidos em `1536316`, e o delta seguinte não toca `supabase/`, `web/src` nem E2E) · `check:migrations` PASS (44) · `check:edge` PASS · `audit:staging` OK · `build` OK · `check:predeploy` OK (Playwright 78 passed, 4 skipped pré-existentes por credencial). Cobertura: `src/lib/**` 91,51% linhas / 91,22% branches / 93,41% funções; `src/app/api/**` 21/21 rotas carregadas, 92,39% linhas / 79,55% branches / 94,55% funções; base em `525aaa3`: `src/lib/**` 86,37% e `src/app/api/**` 17,06% de linhas ([estratégia](qa/estrategia-de-testes-e-cobertura.md)). CI remoto: run `46903089618` (`1536316`) com failure só no job dormente "E2E Authenticated (local)" (REL-001, corrigido em `134fe2e`); run `46905488168` (`134fe2e`, `workflow_dispatch`): **tentativa 1 `cancelled`** (11 jobs ok, inclusive o local pulando com warning; "E2E Smoke (webkit-smoke)" estourou os 20 min na instalação do WebKit por apt lento do runner, REL-004) e **tentativa 2 `success`** (`rerun-failed-jobs`: webkit-smoke 3 passed; os 9 checks obrigatórios success) |
| Gates da `ITER-005` | **QA gate CONCERNS (iteração 2, 2026-12-02, @qa)** em `577cf2e`, branch `claude/vigilant-ride-mvsuc5`, **sem merge**. Iteração 1 foi FAIL (DOC-001, N1), corrigido. Reexecutado pelo @qa na iteração 2: lint e typecheck OK; test **746/746** com o piso (`src/lib/**` 92,09/91,76/94,33); check:migrations PASS (44); build OK (rotas iguais à linha de base, menos `/ferramentas/calculadora-tfg`, que virou 308); `check:predeploy` exit 0 (Playwright **153 passed, 4 skipped**, 0 failed; axe 46 estados sem exceção; teclado 22). Ciclos locais na iteração 1: upload-ia 8/2 e lab-crud 1/1, os vermelhos por B1 e B2 (LAB-FIX-001); `/lab/pacientes` renderizado fica "não verificado" até B1 estar no `main`. Invariantes clínicas, de CSP e de banco intactas. Itens baixos abertos: TEST-002, DOC-002, UX-003 e os da iteração 1. Detalhes no [gate](qa/gates/ITER-005-acessibilidade-e-ux.yml) |
| Gates da `ITER-003` | **QA gate CONCERNS (iteração 3, 2026-12-02, @qa)**: re-gate do ajuste pós-gate pelas decisões do dono de 2026-12-02, com security scan; story em `Done` (pronta em local/CI; **nada aplicado em produção**). Iteração 1: FAIL (E2E de OCR sob a CSP, corrigido). Iteração 2: CONCERNS. Iteração 3: lint e typecheck OK, test 442/442, check:migrations (44), check:edge, `check:predeploy` exit 0 (Playwright 78 passed, 4 skipped pré-existentes de `auth.spec.ts` por credencial, 0 failed); `supabase/` sem mudança (pgTAP 16/529 da iteração 2). CSP híbrida verificada com `next start` e Playwright: uma CSP por resposta, páginas públicas cacheáveis e iguais com e sem sessão, navegação suave para a área logada recarrega com nonce, 0 violações; 13 mutações, 12 detectadas. Novos itens baixos: CSP-404, TEST-004, SEC-003, DOC-005. CI remoto só depois do push; cache de borda e pepper no Preview (runbook §4.5/§4.6). Detalhes em "QA Results" da [story](stories/ITER-003.blindagem-e-isolamento.md) e em [`qa/gates/ITER-003-blindagem-e-isolamento.yml`](qa/gates/ITER-003-blindagem-e-isolamento.yml) |
| Auditoria geral | **61/100** — [`relatorios/auditoria-geral-2026-12-01.md`](relatorios/auditoria-geral-2026-12-01.md) |
| Migrations **no repositório** | **44** em `supabase/migrations/` (última: `20261202120600`), **todas no `main`** (`a67c640`, conferido com `git ls-tree`): 31 até a blindagem/óbito (`20261119120000`) + 6 da `ITER-002` (`20261201120000`–`20261201120500`) + 7 da `ITER-003` (`20261202120000`–`20261202120600`; a sétima traz as correções de banco da revisão adversarial). A Sprint 5 não muda `supabase/`. Protegidas por `supabase/migration-integrity.json` (`npm run check:migrations`: PASS com 44, 2026-12-02). Estar no `main` **não** é estar em produção: ver a linha seguinte |
| Migrations **aplicadas em produção** | **31** (última `20261119120000`), atestado em 2026-12-01 (P-01). As 13 seguintes (6 da `ITER-002` + 7 da `ITER-003`) **não** têm evidência de aplicação; ver §2 |
| Sprint 0 | **Concluída** em 2026-12-01 — [`stories/ITER-000.verdade-producao-base-documental.md`](stories/ITER-000.verdade-producao-base-documental.md) (Done) |
| Sprint 1 | **InReview** — [`stories/ITER-001.integridade-dado-clinico.md`](stories/ITER-001.integridade-dado-clinico.md): código no `main` (PR #28); aguarda o dono assinar os golden cases |
| Sprint 2 | **Done no repositório** — [`stories/ITER-002.fluxo-laudo-ia.md`](stories/ITER-002.fluxo-laudo-ia.md) e [`ITER-002.1`](stories/ITER-002.1.reenvio-laudo-e-refund.md) no `main`; **não aplicada em produção** (runbook [`runbooks/iter-002-aplicacao-producao.md`](runbooks/iter-002-aplicacao-producao.md), aguardando o dono) |
| Sprint 3 | **Done em local/CI** (2026-12-02, QA gate CONCERNS na iteração 3, re-gate do ajuste pós-gate: CSP híbrida, página de indisponibilidade no 503 com alerta de limiar 1, runbook com caminho A e D14 pendente). **Não aplicada em produção**; o `db push` espera D14 — [`stories/ITER-003.blindagem-e-isolamento.md`](stories/ITER-003.blindagem-e-isolamento.md): banco (Onda 1, 7 migrations), app (Onda 2), runbook de produção [`runbooks/iter-003-aplicacao-producao.md`](runbooks/iter-003-aplicacao-producao.md) e alertas (Onda 3) e revisão adversarial com correções (Onda 4) prontos na branch; nada aplicado em produção |
| Sprint 4 | **Done em local/CI** (2026-12-02, `@qa *qa-gate` CONCERNS na iteração 2, [gate](qa/gates/ITER-004-testes-e-ci-de-verdade.yml); iteração 1 FAIL por REL-001, corrigido em `134fe2e` com guardrail). **Nada ativado pelo dono; nada em produção.** Gates locais verdes (lint, typecheck, test 663/663 com piso final; migrations, edge, audit, build e predeploy 78/4/0 medidos em `1536316`). CI real: run `46905488168` (`134fe2e`): tentativa 1 `cancelled` (instalação do WebKit lenta no runner, REL-004) e tentativa 2 `success`. Piso de cobertura final: `src/lib/**` 90/90/92, `src/app/api/**` 91/78/93 — [`stories/ITER-004.testes-e-ci-de-verdade.md`](stories/ITER-004.testes-e-ci-de-verdade.md): testes por glob com cobertura e piso, handlers das 21 rotas executados, motores de fluidoterapia e eletrólitos extraídos com caracterização, tipos do banco gerados pela CLI (fonte única) e 0 casts `as unknown as` em `web/src`, workflow único e workflows de staging, deploy da Edge Function e drift **prontos e dormentes**. Ativação (proteção da `main`, staging, segredos, E2E autenticado hospedado, deploy da função, drift) pelo runbook [`runbooks/iter-004-ativacao-ci-staging.md`](runbooks/iter-004-ativacao-ci-staging.md), só com confirmação do dono. Follow-ups abertos (não bloqueantes): REL-004 (medium, @devops; timeout/retry/cache na instalação de navegador, antes de tornar os E2E checks obrigatórios), REQ-001, REQ-002 (medium, @dev), CLIN-001 (medium, @po + veterinário) e os low REL-002, TEST-001, TEST-002, MNT-001, MNT-002, MNT-003, REL-003, DOC-001 |
| Sprint 5 | **Done em local/CI, sem merge** (2026-12-02, `@qa *qa-gate` CONCERNS na iteração 2, [gate](qa/gates/ITER-005-acessibilidade-e-ux.yml)). Story: [`stories/ITER-005.acessibilidade-e-ux.md`](stories/ITER-005.acessibilidade-e-ux.md). Entregas: contraste medido e testado, `Field` único, tela única de IRIS aberta com aviso (decisão #3 do dono), funil coerente, lab acessível, axe no E2E público e no autenticado. **O merge continua bloqueado até o dono responder os 3 pontos do IRIS** (aviso, textos por estágio, teto de creatinina; §4), porque o merge publica em produção. Nada em produção |

## 2. Produção

- **Último estado atestado:** 2026-12-01, pacote somente leitura da `ITER-000` — **as 31 migrations que o repositório tinha naquela data estão aplicadas em produção**, sem versões extras (P-01). A anterior era a reconciliação de 2026-11-04 ([`relatorios/reconciliacao-producao-2026-11-04.md`](relatorios/reconciliacao-producao-2026-11-04.md)).
- **`20261118120000`** (blindagem) e **`20261119120000`** (óbito): **aplicadas e com objetos conferidos** (P-02, P-03). P0-6 encerrado.
- **Volume em produção (2026-12-01):** 10 perfis (2 vet/admin), 1 clínica, 3 laudos — operação piloto.
- Edge Function `parse-laudo`: v11 publicada em 2026-11-05 (mesma fonte). Nada verificado depois disso.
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
| 2026-12-02 | **Decisão #3 (estadiamento IRIS, estágios 2 a 4): resultado aberto, com aviso.** Não exige conta profissional nem conta de nenhum tipo. Aplicada na `ITER-005` (tela única de IRIS sem gate, aviso junto do resultado). O dono **não** ditou a redação do aviso, os textos por estágio nem o teto de creatinina: os três seguem em "Pendentes do dono" e bloqueiam o merge da `ITER-005` | Dono |
| 2026-12-02 | **PROD-2 (ITER-003, D14) pendente de identificação:** o dono não sabe qual das duas memberships `vet` vira `clinic_admin`; até decidir, as permissões ficam como estão e o `db push` da `ITER-003` não começa. Ver pendência D14 abaixo. | Dono |

### Pendentes do dono

Fonte: [plano, "Decisões pendentes do dono"](plano-iteracao-2026-12.md).

| # | Decisão | Bloqueia |
|---|---|---|
| 4 | Prazos de retenção de laudos e cadastros | Sprint 7 |
| 5 | Quais funções do legado valem trazer | Sprint 8 |
| ITER-005 D5 (1) | **Texto do aviso do IRIS.** Proposta de 5 frases já existentes no site, com a origem de cada uma (especificação, seção 3.5); provisório em `web/src/lib/iris-staging-content.ts` | **O merge** da `ITER-005` (o merge publica em produção) |
| ITER-005 D5 (2) | **Textos por estágio do IRIS:** manter os da antiga tela `IRISStagingModel` (provisório) ou trocar pelos de `lib/tfg-calculator.ts` (especificação, seção 3.6) | **O merge** da `ITER-005` |
| ITER-005 D5 (3) | **Teto de creatinina do IRIS:** hoje qualquer valor > 0 (provisório); alternativa: 0–30 mg/dL, como a tela antiga (especificação, seção 9) | **O merge** da `ITER-005` |
| ITER-005 telemetria | Ciência: o campo `requires_auth` saiu do evento `iris_staging_used` (PostHog); painéis que o usem perdem o campo | Nada |
| ITER-005 AC29 / AC27 | Executar o roteiro de leitor de tela ([`qa/roteiro-leitor-de-tela-iter-005.md`](qa/roteiro-leitor-de-tela-iter-005.md)) e, quando quiser, ativar `vars.E2E_AUTH_LOCAL_ENABLED` no CI; o resultado vem para este arquivo | Nada (fora do Done da `ITER-005`) |
| ITER-003 D14 | Qual membership vira `clinic_admin` (PROD-2). **Falta:** o dono rodar a consulta somente leitura do runbook ITER-003 §3.0 (devolve `clinic_id` + `user_id`, clínica, papel, status e data de cada membership ativa), comparar o `user_id` em *Authentication* → *Users* (sem copiar e-mail ou nome para documento ou conversa) e designar uma membership. Até lá, permissões inalteradas | **Aplicação** da `ITER-003` em produção (runbook, passo 3 e, por consequência, o `db push` do passo 5) |
| ITER-003 D15 | Confirmar, passo a passo, PROD-3 (`DROP` de `public.subscriptions` e `public.current_user_is_admin()`), PROD-4 (bucket `assets`) e V-02 (projeto legado na Vercel) | Só a execução de cada passo (runbook, passo 11) |
| ITER-003 D7 | Captcha: Turnstile ou hCaptcha, conta e chaves | Só a ativação (código dormente) |
| ITER-003 D8 | Proteção contra senha vazada: disponível no plano? Se não, aceitar o risco | Só a ativação |
| ITER-003 D9 | SMTP próprio: provedor, domínio remetente, SPF/DKIM/DMARC | Só a elevação dos limites de e-mail |
| ITER-003 D11 | Destino do log drain e do alerta (conta, custo, quem recebe) | O alerta real, inclusive a condição "equipe recebe alerta" da falha fechada do login (decisão de 2026-12-02) |
| ITER-003 D13 | Rotacionar a service role depois de retirá-la do GitHub | Só a rotação (a retirada do segredo não espera) |
| ITER-003 `/auth/cadastro` | Confirmar o desvio conservador do @dev: `/auth/cadastro` (antes estática) ficou na classe com nonce, por coletar senha | Nada (reversível) |
| ITER-003 D6 | Produto: a recepção deve cadastrar tutor/paciente pelo app? (hoje não pode; com a `ITER-003` também perde a escrita direta pela Data API) | Nada; mudança de produto futura |

## 5. Pendências técnicas e débitos

Registro sem ação em produção. Severidade e responsável sugerido entre parênteses.

### 5.1 Follow-ups e stories abertas

| ID | Item | Origem | Estado |
|---|---|---|---|
| `LAB-FIX-001` | **B1:** a lista de `/lab/pacientes` mostra "Não foi possível carregar os pacientes" (embed ambíguo `tutores(nome)`, `PGRST201`, com as duas FKs entre `pets` e `tutores` que estão entre as 31 migrations aplicadas). **Lista de pacientes provavelmente quebrada em produção — não verificado.** **B2:** `PacienteForm` recusa pesos válidos (`min`/`step`). **B4:** E2E de óbito espera 422; a rota responde 409 desde a `ITER-003`. (alta; @dev) | Ciclo `lab-crud` da `ITER-005` | **Ready** — [`stories/LAB-FIX-001.lista-pacientes-embed-e-peso-do-formulario.md`](stories/LAB-FIX-001.lista-pacientes-embed-e-peso-do-formulario.md). Enquanto B1 não estiver no `main`, o estado `/lab/pacientes` do axe autenticado (AC27 da `ITER-005`) fica "não verificado" |
| CSP-404 | Rota inexistente sob prefixo da classe A (`/lab/...`, `/auth/...`, inclusive variantes de caixa como `/LAB`) cai no 404 global estático, sem a CSP com nonce. Corrigir exige rota pega-tudo por prefixo ou 404 dinâmico, e as duas mexem na classificação de CSP e no cache das públicas (baixa; @dev com @architect) | QA Results da `ITER-003`; fora da `ITER-005` por decisão do @po (D12, AC25) | Aberto |
| ITER-005 REQ-001 | Texto "Freemium" restante: o selo "Ferramenta gratuita · Freemium" de `web/src/app/ferramentas/planilha-laboratorial/page.tsx:54` e a meta description "recursos freemium" de `web/src/app/ferramentas/page.tsx:11` (texto de SEO). O @po aprovou "Sem cadastro" só para `FerramentasShowcase` e o `access` da planilha em `/ferramentas` (AC22) (baixa; @po decide) | QA gate da `ITER-005` | Aberto, decisão do @po |
| ITER-005 `app/lab/layout.tsx` | O layout do `/lab` ainda repete `role !== 'vet' && role !== 'admin'` em vez do helper `isProfessionalRole` (o AC22 cobria só `VetOnlyGate` e a página da IRA) (baixa; @po) | Dev Agent Record da `ITER-005`, Onda 2 | Aberto |

### 5.2 Débitos da Sprint 5 para a Sprint 6 (design system e contidas)

Registrados pela `ITER-005` (AC19, AC31). Nenhum foi corrigido na Sprint 5.

| Débito | Medida | Responsável sugerido |
|---|---|---|
| `text-slate-400` sem `dark:` fora do limite de D1 (paleta não sobrescrita) | Antes **169 ocorrências em 47 arquivos** (`a67c640`); agora **47 em 10 arquivos** (comando da seção 6 da [especificação](ux/ITER-005-especificacao-acessibilidade-e-ux.md), de `web/`, 2026-12-02). Total com `dark:`: 193 → 51. Restantes: as 3 calculadoras contidas (18), `lab/tutores/[id]/page` (7), `ProfileForm` (7 ícones decorativos `aria-hidden`), `lab/tutores/page` (5), `auth/redefinir-senha` (`ResetForm` 3, `page` 1), `LaudoUploader` (2), `auth/confirmar` (2) | @ux-design-expert + @dev |
| Atraso artificial de 500 ms em `DietaRenalCalculator.tsx:233` (calculadora contida, não renderizada; D3) | 1 `setTimeout` | @dev (com a mudança das contidas para trás de flag) |
| `requiresAuth` sem consumidor em `web/src/lib/tfg-calculator.ts:35,171` (e as asserções de `clinical-homologation-gates.test.ts:70,83`); `calcularTFG`/`STAGE_META` da lib sem consumidor de interface | Busca: nenhum componente lê `requiresAuth` (guardrail da `ITER-005`) | @dev + homologação clínica (mexe em lib clínica) |
| `text-science-600` sem token definido em `web/src/components/marketing/AnimatedStats.tsx:49` (achado da Onda 0) | `--color-science-600` não existe no `@theme` | @ux-design-expert + @dev |
| Texto sobre foto e sobre fundo em gradiente da home (selo e legenda da foto do especialista, citação, cartão sobre a foto; o AC31 inclui o Header/Footer no mesmo grupo) que o axe deixa em `incomplete` e a sonda marca "fundo incerto" | Sonda renderizada (`web/scripts/a11y-contrast-probe.mjs`, 2026-12-02): home **9** itens no tema claro (5 com fundo incerto) e **5** no escuro (4 com fundo incerto). Revisão visual do @qa no gate: legível mas fraco. **Sem número de contraste afirmado** | @ux-design-expert |
| Avatar com a inicial do usuário no `LabShell` (`text-gold-400` sobre `bg-gold-400/10`, `web/src/components/lab/LabShell.tsx:214`) | Não apontado pelo axe; não medido | @ux-design-expert + @dev |
| Tema escuro da home: ícones decorativos dos cartões de diferenciais e os "check" da seção "Formação" quase invisíveis (UX-002). O check usa `stroke="#1A3A6B"` inline sobre o fundo dourado translúcido de `.dark .check-icon-bg`; corrigir pede decisão de desenho (cor do traço no escuro), não troca de classe | Decorativos (`aria-hidden`), sem perda de informação | @ux-design-expert |
| Banner de cookies a 390 px cobre o botão "Salvar Paciente" do modal da planilha até ser dispensado (pré-existente) | Revisão visual do @qa | @ux-design-expert |
| Botões primários `teal-700` no tema escuro (`ControlePesoTool`; o mesmo padrão está no botão do `ManualExamForm`, não medido renderizado): preenchimento `teal-700` contra o cartão `#0F2244` dá 2,94:1, abaixo de 3:1 (1.4.11); o texto branco (5,36:1) passa. Achado durante a correção do UX-001 da `ITER-005`; fora do pedido daquele ciclo | `web/src/lib/a11y-contrast.ts`, 2026-12-02 | @ux-design-expert |

## 6. Como atualizar este arquivo

1. Troque "PENDENTE" pelo resultado resumido e preencha a data. Sem PII, sem segredos.
2. Mudou o estado de `main`, dos gates ou de produção? Atualize as seções 1 e 2 com a fonte (commit, relatório ou runbook).
3. P0 corrigido: remova da seção 3 citando a story que o fechou.
