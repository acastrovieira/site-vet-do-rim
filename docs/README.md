# Documentação — índice

- **Estado do projeto:** [`STATUS.md`](STATUS.md) é a fonte única (produção, migrations, gates, pendências, decisões). Nenhum outro documento substitui o que está lá.
- **Planos vigentes:** [`plano-iteracao-2026-12.md`](plano-iteracao-2026-12.md) (Sprints 0 a 8), a partir da [auditoria geral de 2026-12-01](relatorios/auditoria-geral-2026-12-01.md), e [`plano-conclusao-2026-12.md`](plano-conclusao-2026-12.md) (o que falta, Sprints A a G), a partir da [auditoria geral de 2026-12-04](relatorios/auditoria-geral-2026-12-04.md). O `STATUS.md` lista os dois como vigentes.
- **Histórico:** documentos superados ficam em [`_archive/`](_archive/README.md). São registro do que se sabia na época e não autorizam nada.
- Índice reescrito em 2026-12-01 pela story `ITER-000` (o índice anterior apontava para o NO-GO de julho como estado vigente).

## Regra para operações remotas

Nada é aplicado em produção (migration, deploy, exclusão, teste com dados reais) sem runbook ativo deste índice e confirmação explícita do dono. Ambientes de homologação seguem o gate de [`runbooks/staging-homologacao-e2e-runbook.md`](runbooks/staging-homologacao-e2e-runbook.md) (projeto declarado, `SUPABASE_ENVIRONMENT=staging`, confirmação vinculada ao project ref, dados sintéticos e limpeza verificável).

## Documentos ativos

| Caminho | Propósito | Última atualização |
|---|---|---|
| [`STATUS.md`](STATUS.md) | Fonte única de estado e evidências de produção | 2026-12-14 |
| [`plano-iteracao-2026-12.md`](plano-iteracao-2026-12.md) | Sprints 0–8, agentes, comandos e decisões pendentes | 2026-12-01 |
| [`plano-conclusao-2026-12.md`](plano-conclusao-2026-12.md) | O que falta para o uso diário: Sprints A a G, 52 tarefas com agentes e squads | 2026-12-04 |
| [`relatorios/auditoria-geral-2026-12-04.md`](relatorios/auditoria-geral-2026-12-04.md) | Auditoria vigente: nota 73/100, gates executados, mapa graphify | 2026-12-04 |
| [`relatorios/auditoria-geral-2026-12-01.md`](relatorios/auditoria-geral-2026-12-01.md) | Auditoria anterior (61/100): achados P0/P1/P2 que originaram o plano de iteração | 2026-12-01 |
| [`relatorios/reconciliacao-producao-2026-11-04.md`](relatorios/reconciliacao-producao-2026-11-04.md) | Reconciliação anterior de produção (até `20261104000000`); o último atestado está no `STATUS.md` §2 (2026-12-01) | 2026-11-05 |
| [`relatorios/auditoria-cybersecurity-blindagem-2026-11-18.md`](relatorios/auditoria-cybersecurity-blindagem-2026-11-18.md) | Origem da migration de blindagem `20261118120000` | 2026-11-19 |
| [`stories/ITER-000.verdade-producao-base-documental.md`](stories/ITER-000.verdade-producao-base-documental.md) | Story da Sprint 0 (Done) | 2026-12-01 |
| [`stories/ITER-001.integridade-dado-clinico.md`](stories/ITER-001.integridade-dado-clinico.md) | Story da Sprint 1 (Done em 2026-12-14; golden cases assinados pelo dono em 2026-12-13) | 2026-12-14 |
| [`stories/ITER-003.blindagem-e-isolamento.md`](stories/ITER-003.blindagem-e-isolamento.md) | Story da Sprint 3 (Done; no `main` pelo PR #30 e migrations aplicadas em produção em 2026-12-05, `STATUS.md` P-15; runbook não encerrado; ajuste pós-gate pelas decisões do dono de 2026-12-02): isolamento entre clínicas, escrita direta, link de e-mail, rate limit, CSP, keep-alive, legado | 2026-12-02 |
| [`stories/ITER-004.testes-e-ci-de-verdade.md`](stories/ITER-004.testes-e-ci-de-verdade.md) | Story da Sprint 4 (Done local/CI, QA gate CONCERNS na iteração 2; mergeada no `main` pelo PR #31; nada ativado pelo dono): testes por glob com cobertura e piso, handlers de rota, motores extraídos, tipos gerados, workflow único, staging/deploy/drift dormentes | 2026-12-02 |
| [`stories/ITER-005.acessibilidade-e-ux.md`](stories/ITER-005.acessibilidade-e-ux.md) | Story da Sprint 5 (Done; no `main` pelo PR #32, QA gate CONCERNS): contraste nos dois temas, componente `Field`, foco no primeiro erro, tela única de IRIS (ramo A), funil alinhado à política de papéis, alternativa textual dos gráficos, axe e teclado no E2E público; o `/lab` vai para a `ITER-005.1` | 2026-12-02 |
| [`stories/ITER-006.limpeza-e-design-system.md`](stories/ITER-006.limpeza-e-design-system.md) | Story da Sprint 6 (Done, QA gate PASS; no `main` pelo PR #34): código morto e dependências órfãs, `jspdf` sob demanda, `MotionConfig` local, logos originais e pastas de outras IDEs fora do HEAD, cortes de `api/lab/export/route.ts` e `app/page.tsx`; saem para a `ITER-006.1` (tokens e tabela evolutiva) e a `ITER-006.2` (`parse-laudo`) | 2026-12-03 |
| [`architecture/cortes-iter-006.md`](architecture/cortes-iter-006.md) | Cortes e linha de base da ITER-006 (Onda 0): chunks por rota, HTML de `/`, módulos de destino e tabela asserção → arquivo dos guardrails (AC12) | 2026-12-03 |
| [`ux/especificacao-contraste-e-field.md`](ux/especificacao-contraste-e-field.md) | Especificação do @ux (ITER-005, AC1): pares de contraste medidos, tokens, `Field`, tela de IRIS e inventário dos textos clínicos | 2026-12-02 |
| [`qa/plano-axe-ITER-005.md`](qa/plano-axe-ITER-005.md) | Plano do axe e do teclado, política de exceções e linha de base de acessibilidade (ITER-005, Onda 0b) | 2026-12-02 |
| [`qa/roteiro-leitor-de-tela-ITER-005.md`](qa/roteiro-leitor-de-tela-ITER-005.md) | Roteiro de leitor de tela para o dono (ITER-005, AC24/AC24a); nenhum agente testou com leitor real | 2026-12-02 |
| [`qa/estrategia-de-testes-e-cobertura.md`](qa/estrategia-de-testes-e-cobertura.md) | Estratégia de testes, inventário, cobertura base e piso (ITER-004, AC1) | 2026-12-02 |
| [`security/ITER-003-threat-model.md`](security/ITER-003-threat-model.md) | Threat model da Sprint 3 e dependências de ordem da aplicação em produção (§6.5) | 2026-12-02 |
| [`stories/HOMOL-001.2.complementos-reposicao-eletrolitica.md`](stories/HOMOL-001.2.complementos-reposicao-eletrolitica.md) | Story dos complementos da Reposição Eletrolítica (Ready for Review, contida): soluções-base, fosfato em mL e no teto do potássio, diluição em dois campos ligados, cálcio elementar do gluconato, NaHCO₃ em mL, faixas de digitação (sem faixa do K⁺ do fluido-base, decisão do dono de 2026-12-04); motor `eletrolitos-1.2.2`; artefatos em `clinical/eletrolitos/` | 2026-12-04 |
| [`stories/SITE-001.assinatura-anderflow-labs.md`](stories/SITE-001.assinatura-anderflow-labs.md) | Story da assinatura "Desenvolvido por Anderflow Labs" (Done, QA gate PASS; no `main` pelo PR #35): ativo do kit do dono em `web/public/brand/` (SHA-256 conferido por teste), componente único no rodapé público, auth, erro, 404, `/lab` e `/portal`; evidências em [`qa/evidencias/SITE-001/`](qa/evidencias/SITE-001/) | 2026-12-04 |
| [`stories/LAB-ING-001.ingestao-segura-exames.md`](stories/LAB-ING-001.ingestao-segura-exames.md) | Contrato da fila de ingestão de exames (base do ADR-003) | 2026-08-24 |
| [`stories/LAB-EVO-001.plano-sprints-lab-evolution.md`](stories/LAB-EVO-001.plano-sprints-lab-evolution.md) | Story em andamento do Lab Evolution (status no topo pode estar desatualizado) | 2026-12-01 (aviso) |
| [`stories/AUDIT-001.production-readiness-audit.md`](stories/AUDIT-001.production-readiness-audit.md) | Rastreabilidade da auditoria de julho e seus findings | 2026-12-01 (aviso) |
| [`architecture/ADR-001-tenancy-clinica-rls.md`](architecture/ADR-001-tenancy-clinica-rls.md) | Tenancy por clínica e RLS por membership; seção 0 = estado real | 2026-12-01 |
| [`architecture/ADR-002-migration-integrity-and-drift.md`](architecture/ADR-002-migration-integrity-and-drift.md) | Migrations append-only e manifesto de integridade; adendo ITER-004 (drift por workflow) | 2026-12-02 (adendo) |
| [`architecture/ADR-003-exam-ingestion-evidence-preservation.md`](architecture/ADR-003-exam-ingestion-evidence-preservation.md) | Ingestão de exames e preservação de evidência (lido por teste) | 2026-08-24 |
| [`architecture/ADR-004-telemetry-privacy-and-metrics-framework.md`](architecture/ADR-004-telemetry-privacy-and-metrics-framework.md) | Telemetria e privacidade; seção 0 = estado real | 2026-12-14 (evidências da seção 0) |
| [`architecture/ADR-006-cabecalhos-de-seguranca-em-redirects-de-config.md`](architecture/ADR-006-cabecalhos-de-seguranca-em-redirects-de-config.md) | Aceite formal do SEC-004 (B-31): redirects de `next.config.ts` e de barra final saem sem os cabeçalhos de segurança no `next start`; causa, risco, opções ensaiadas e comando de conferência na Vercel | 2026-12-06 |
| [`architecture/command-authority-matrix.md`](architecture/command-authority-matrix.md) | Matriz de autoridade de comandos dos agentes (lido por teste) | 2026-07-18 |
| [`architecture/fase1-tenancy-implementation-spec.md`](architecture/fase1-tenancy-implementation-spec.md) | Spec histórica da Fase 1, citada por migrations imutáveis | 2026-12-01 (aviso) |
| [`architecture/drafts/tenancy/README.md`](architecture/drafts/tenancy/README.md) | Drafts SQL em quarentena (lidos por teste) | 2026-12-01 (nota) |
| [`architecture/drafts/laudos-ia/README.md`](architecture/drafts/laudos-ia/README.md) | Contrato claim/finalize/refund em quarentena (lido por teste) | 2026-12-01 (nota) |
| [`clinical/clinical-engine-revalidation-plan.md`](clinical/clinical-engine-revalidation-plan.md) | Gates para reativar motores clínicos | 2026-11-19 |
| [`clinical/homologacao-clinica-checklist-2026-11-19.md`](clinical/homologacao-clinica-checklist-2026-11-19.md) | Inventário das ferramentas e decisões veterinárias pendentes | 2026-12-01 (link) |
| [`clinical/referencias-laboratoriais-extracao-2026-08-30.md`](clinical/referencias-laboratoriais-extracao-2026-08-30.md) | Fonte da biblioteca de referências (citada por `web/scripts/build-reference-library.mjs`) | 2026-08-31 |
| [`clinical/fontes-faixas-referencia-2026-12.md`](clinical/fontes-faixas-referencia-2026-12.md) | Proveniência das faixas de referência (Sprint 1, decisão D1) | 2026-12-14 (errata do item 5 e linha da citação da IRIS) |
| [`clinical/iter-001-golden-cases-pacote-de-assinatura.md`](clinical/iter-001-golden-cases-pacote-de-assinatura.md) | Pacote de assinatura dos golden cases da `ITER-001` (B-03), assinado pelo dono em 2026-12-13, com as respostas literais | 2026-12-14 |
| [`runbooks/iter-000-conferencia-producao.md`](runbooks/iter-000-conferencia-producao.md) | Conferência de produção somente leitura + painéis (Sprint 0) | 2026-12-01 |
| [`runbooks/iter-002-aplicacao-producao.md`](runbooks/iter-002-aplicacao-producao.md) | Aplicação em produção da Sprint 2 (laudo por IA); dependência do runbook da ITER-003. Rollback em [`iter-002-rollback.sql`](runbooks/iter-002-rollback.sql). Só com confirmação do dono | 2026-12-01 |
| [`runbooks/iter-003-aplicacao-producao.md`](runbooks/iter-003-aplicacao-producao.md) | Aplicação em produção da Sprint 3 (PROD-2, `db push`, deploys, Auth, alerta, keep-alive, PROD-3/4, V-02, rollback); insumos [`iter-003-producao.sql`](runbooks/iter-003-producao.sql) e [`iter-003-rollback.sql`](runbooks/iter-003-rollback.sql). Só com confirmação do dono | 2026-12-02 |
| [`runbooks/iter-004-ativacao-ci-staging.md`](runbooks/iter-004-ativacao-ci-staging.md) | Ativação da Sprint 4 pelo dono, em ordem: CI unificado, proteção da `main` (ruleset), staging, E2E autenticado, drift e deploy da Edge Function; rollback. Só com confirmação do dono | 2026-12-02 |
| [`runbooks/lab-fix-001-aplicacao-producao.md`](runbooks/lab-fix-001-aplicacao-producao.md) | Aplicação em produção da migration `20261204120000` (peso do paciente com 3 casas, `pets.peso_atual` → `numeric(6,3)`): ordem em relação às migrations pendentes da ITER-002/003, pré-checagens e verificação somente leitura, rollback. Só com confirmação do dono | 2026-12-04 |
| [`runbooks/staging-supabase.md`](runbooks/staging-supabase.md) | Projeto de staging no Supabase (D4/D5): criação, migrations antes de produção, segredos por nome, reinício | 2026-12-02 |
| [`runbooks/staging-homologacao-e2e-runbook.md`](runbooks/staging-homologacao-e2e-runbook.md) | E2E autenticado e pgTAP em staging/local (atualizado pela ITER-004 para o CI e o runbook de staging) | 2026-12-02 |
| [`runbooks/observabilidade-alertas-seguranca.md`](runbooks/observabilidade-alertas-seguranca.md) | Eventos de segurança e alertas zero-PII; §5 log drain e regras (ITER-003) | 2026-12-02 |
| [`runbooks/fase0-auth-reconciliation-checklist.md`](runbooks/fase0-auth-reconciliation-checklist.md) | Conferência do painel de Auth × `config.toml` (alimenta S-04) | 2026-12-01 (passo 7) |
| [`runbooks/sprint-3-release-privacy-backup.md`](runbooks/sprint-3-release-privacy-backup.md) | Release, privacidade, backup e rollback (lido por teste e script) | 2026-08-24 |
| [`runbooks/atualizacao-playwright-ci.md`](runbooks/atualizacao-playwright-ci.md) | Atualização do `@playwright/test`: PR isolado pelo Dependabot e troca manual de tag e digest da imagem do CI e da tabela do guardrail (REL-FIX-010). Sem produção | 2026-12-06 |
| [`prd/VETDORIM_PRD_ECOSYSTEM.md`](prd/VETDORIM_PRD_ECOSYSTEM.md) | PRD do ecossistema (atualizado ao estado real pela F-01) | 2026-12-12 |
| [`manual-marca-vet-do-rim.md`](manual-marca-vet-do-rim.md) | Manual de identidade visual | 2026-07-06 |
| [`identidade_institucional.md`](identidade_institucional.md) | Missão, posicionamento e tom da marca | 2026-07-06 |
| [`aiox-root-config-audit-2026-07-16.md`](aiox-root-config-audit-2026-07-16.md) | Limites do AIOX vendorizado (citado por `AGENTS.md`) | 2026-07-18 |

## Inventário de 2026-12-01

### Mantidos (sem alteração de conteúdo)

| Arquivo | Motivo |
|---|---|
| `relatorios/auditoria-geral-2026-12-01.md`, `plano-iteracao-2026-12.md`, `stories/ITER-000…`, `stories/ITER-001…`, `clinical/fontes-faixas-referencia-2026-12.md` | Base da iteração atual |
| `relatorios/reconciliacao-producao-2026-11-04.md` | Única evidência de produção atestada |
| `relatorios/auditoria-cybersecurity-blindagem-2026-11-18.md` | Explica a `20261118120000`, ainda sem evidência em produção |
| `architecture/ADR-003…`, `stories/LAB-ING-001…` | Decisão vigente de ingestão; ADR-003 é lido por `clinical-data-contract.test.ts` |
| `architecture/command-authority-matrix.md` | Vigente; lido por `production-safety.test.ts` |
| `clinical/clinical-engine-revalidation-plan.md`, `clinical/referencias-laboratoriais-extracao-2026-08-30.md` | Gates clínicos vigentes; fonte da biblioteca de referências |
| `runbooks/staging-homologacao-e2e-runbook.md`, `runbooks/observabilidade-alertas-seguranca.md` | Procedimentos vigentes |
| `runbooks/sprint-3-release-privacy-backup.md` | Proposto para arquivo, **mantido**: `production-safety.test.ts:1129` e `web/scripts/verify-sprint-3-safety.mjs:29` exigem o arquivo neste caminho |
| `aiox-root-config-audit-2026-07-16.md` | Avaliado: ainda descreve o AIOX vendorizado como não homologado como gate; citado no bloco gerenciado de `AGENTS.md` |
| `manual-marca-vet-do-rim.md`, `identidade_institucional.md` | Marca, sem relação com estado |

### Atualizados

| Arquivo | O que mudou |
|---|---|
| `README.md` | Reescrito como índice (antes apontava o NO-GO de 2026-07-17 como vigente) |
| `STATUS.md` | Criado: fonte única de estado |
| `architecture/ADR-001…` | Status "implementado" + seção 0 com as migrations reais (arquivo:linha) |
| `architecture/ADR-004…` | Seção 0: `telemetry.ts`/`sanitizeEventPayload()` inexistentes, PostHog US, eventos reais (arquivo:linha) |
| `architecture/ADR-002…` | Status: reconciliação remota feita até `20261104000000` |
| `architecture/fase1-tenancy-implementation-spec.md` | Proposto para arquivo, **mantido** com aviso: citado por migrations append-only (`20260718100000:3`, `20260718100100:2`), por `web/src/` e por testes |
| `architecture/drafts/**` | Proposto para arquivo, **mantido** com nota nos READMEs: os `.sql` são lidos por `production-safety.test.ts:1180-1198` |
| `prd/…`, `stories/AUDIT-001…`, `stories/LAB-EVO-001…` | Só aviso no topo apontando para `STATUS.md` (AC e escopo são do @po) |
| `clinical/homologacao-clinica-checklist-2026-11-19.md` | Link para a auditoria de ferramentas arquivada |
| `runbooks/fase0-auth-reconciliation-checklist.md` | Passo 7 registra o resultado em `STATUS.md` (S-04) |

### Arquivados em `_archive/` (caminho espelhado)

| Arquivo | Motivo |
|---|---|
| `auditoria-production-readiness-2026-07-16.md` | NO-GO de julho; superado pelas auditorias de 11/2026 e 12/2026 |
| `auditoria-completa-plano-acao-2026-07-18.md` | Plano de ação de julho, executado ou absorvido pelo plano 2026-12 |
| `auditoria-completa-2026-09-23.md` | Auditoria de setembro; superada pela de 2026-12-01 |
| `auditoria-ferramentas-clinicas-2026-07-22.md` | Estado das calculadoras desatualizado; substituída pelo checklist de homologação de 2026-11-19 |
| `auditoria-laboratorio-release-2026-08-23.md` | Release do laboratório de agosto; superada |
| `sprint-execution-status.md`, `sprint-master-execution-plan.md` | Status e plano de sprints de julho; substituídos por `STATUS.md` e pelo plano 2026-12 |
| `production-readiness-checklist.md` | Checklist legado que remetia ao NO-GO de julho |
| `lab-crud-real-sprint.md`, `lab-crud-real-runbook.md` | Sprint de julho concluída; runbook marcado "legado em revisão" |
| `upload-ia-laudos-sprint.md`, `upload-ia-laudos-runbook.md` | Descrevem o fluxo de IA antes do claim/finalize transacional |
| `mobile-ux-runbook.md` | Validação de viewport de julho; UX será refeita na Sprint 5 |
| `auth-rls-functional-validation.md` | Teste de 2026-06-25, anterior à tenancy por clínica |
| `observability-production-runbook.md` | Substituído por `runbooks/observabilidade-alertas-seguranca.md` |
| `stories/EXECUTION_DASHBOARD.md` | Dashboard de 2026-11-04 que afirmava sprints "totalmente implementadas"; substituído por `STATUS.md` |
| `clinical/sprint-1-clinical-data-audit-2026-08-23.md` | Auditoria de agosto; absorvida pelo checklist de homologação e pela auditoria 2026-12-01 |
| `relatorios/fase0-relatorio-execucao.md`, `relatorios/fase1-relatorio-execucao.md` | Relatórios de execução de julho, fases concluídas |
| `relatorios/revisao-migrations-2026-08-30.md` | Revisão de 6 migrations já atestadas no manifesto e reconciliadas em 11/2026 |
| `relatorios/AUDITORIA-ITERACOES-2026-09-23.md` | Auditoria de setembro; superada pela de 2026-12-01 |
| `runbooks/fase0-ci-first-run.md` | Primeira execução do CI (julho), já ocorrida |
| `runbooks/fase0-auditoria-remota-runbook.md` | Substituído pelo runbook `iter-000-conferencia-producao.md` |
| `runbooks/fase1-validacao-tenancy-runbook.md` | Validação da Fase 1 de julho; estado real no ADR-001 seção 0 |
| `STATUS-secao-1-historico-ate-2026-12-04.md`, `STATUS-secao-1-e-3-historico-ate-2026-12-14.md` | Não são arquivos movidos: texto literal de linhas do `STATUS.md` trocadas por linhas curtas (tarefa A-10 em 2026-12-04; A-10 e D-11 em 2026-12-14) |
