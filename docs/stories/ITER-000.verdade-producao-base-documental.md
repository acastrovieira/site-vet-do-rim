# Story ITER-000: Verdade de producao e base documental (Sprint 0)

## Status

Done — AC1 a AC8 aprovados pelo @qa (CONCERNS); AC9 confirmado no re-gate de 2026-12-01.

**Executor:** @aiox-master orquestrando @data-engineer, squad cyber-chief, @architect, @qa, @devops.
**Fonte:** `docs/plano-iteracao-2026-12.md` (Sprint 0) e `docs/relatorios/auditoria-geral-2026-12-01.md` (P0-4, P0-5, P0-6).

## Story

**Como** dono do produto Vet do Rim,
**quero** um pacote de consultas somente leitura para conferir o que realmente esta em producao, e uma base documental com fonte unica de estado,
**para que** as proximas sprints partam de fatos verificados e nenhum documento ativo contradiga outro.

## Contexto

- A producao nao e atestada desde 2026-11-04 (a reconciliacao atesta ate a migration `20261104000000`).
- As migrations `20261118120000` (blindagem) e `20261119120000` (obito) nao tem evidencia de aplicacao, mas o codigo em `main` ja chama `record_pet_death` (P0-6).
- A cota mensal de IA pode nunca renovar se `ai_quota_reset_date` for nulo (P0-5); laudos presos dependem de `recover_expired_laudo_claims`, que nada chama (P0-4). O estado real dos dados em producao nao foi verificado.
- O repositorio legado `acastrovieira/vet-do-rim-analise-laboratorial` pode compartilhar projeto Supabase (ref `ycclyzoslirpnnwgzrqx` no `.env.example` de la) e dominio (`vetdorim.com.br/lab_evolution`) com este site; a Edge Function `drive-manager` pode estar publicada.
- Documentos ativos se contradizem (README, ADR-001, ADR-004, docs obsoletos).

## Restricoes explicitas

- Nada e aplicado em producao. Nenhuma migration e criada ou executada.
- Todas as consultas sao somente leitura e retornam apenas catalogo e contagens agregadas. E proibido retornar PII: nomes, e-mails, CPF, telefones, paths de storage ou conteudo clinico.
- O dono roda as consultas no SQL Editor do Supabase e cola o resultado; nenhum agente recebe credenciais de producao.
- Sem `git push`, PR ou alteracao de MCP fora de @devops.
- Nenhum arquivo do repositorio e apagado nesta story: documento obsoleto ou artefato superado e **arquivado** (movido para `docs/_archive/` ou marcado SUPERSEDED no lugar), nunca removido.
- A remocao da Edge Function `drive-manager` (AC9), se publicada, e acao do dono no painel do Supabase, fora do escopo dos agentes; nao e exclusao de arquivo do repositorio.

## Dependencias

- Nenhuma story previa (Sprint 0 nao depende de outra sprint no plano).
- Pacote existente `web/scripts/staging-audit/sql/01` a `05` e o verificador `web/scripts/lib/staging-audit-safety.mjs` (reaproveitados, nao duplicados).
- Acesso do dono ao SQL Editor do Supabase e aos paineis Vercel/Supabase (somente para AC9).
- Decisao do dono #6 (arquivar o repositorio legado) bloqueia apenas o "Done".
- Sprints 2 e 3 dependem do resultado desta story.

## Criterios de aceitacao

1. **Pacote SQL somente leitura** em `web/scripts/staging-audit/sql/` (novos arquivos `06+`) cobrindo: (a) migrations aplicadas em producao (`supabase_migrations.schema_migrations`) comparadas com as 31 do repositorio; (b) presenca dos objetos das migrations `20261118120000` e `20261119120000` (ex.: funcao `record_pet_death`, tabela `pet_death_events`); (c) contagem de `profiles` com `ai_quota_reset_date` nulo; (d) contagens de laudos em `processando` e de claims em `retryable_error`/`processing` com lease vencida; (e) policies de `storage.objects`; (f) numero de clinicas e de `clinic_admin`; (g) indicio de compartilhamento com o legado (`to_regclass('public.subscriptions')`). Grants, funcoes SECURITY DEFINER e policies ja cobertos por `01` a `05` sao reaproveitados (o runbook os inclui na ordem de execucao) em vez de reescritos. Todo arquivo novo e envolvido em `BEGIN TRANSACTION READ ONLY; ... ROLLBACK;` e passa em `web/tests/unit/staging-audit-safety.test.ts` (o teste le todos os `.sql` do diretorio). Nenhuma consulta retorna linha individual de usuario: so catalogo, booleanos e contagens.
2. **Runbook para o dono** (como executar no SQL Editor e o que colar de volta) e **checklist manual de paineis**: Vercel (projetos e dominios; se `vetdorim.com.br/lab_evolution` aponta para o legado) e Supabase (project ref deste site versus `ycclyzoslirpnnwgzrqx` do legado; Edge Functions publicadas, em especial `drive-manager`).
3. **Revisao adversarial** do pacote completo (`01` a `05` e os novos `06+`, ja que todos rodarao em producao) pelo squad cyber-chief, com garantia de somente leitura e ausencia de PII, registrada no Dev Agent Record com achados e correcoes.
4. **`docs/STATUS.md`** como fonte unica de estado, com um campo de evidencia de producao por consulta e por item do checklist de paineis, todos inicialmente "pendente". A parte de repositorio fecha com os campos "pendente"; nenhum AC de 1 a 8 depende de resultado de producao.
5. **`docs/README.md`** reescrito como indice dos docs ativos, contendo um inventario (manter/arquivar, com motivo de uma linha) de cada arquivo de `docs/` na raiz; os marcados "arquivar" sao **movidos** (nao apagados) para `docs/_archive/`; nenhum link relativo quebrado nos docs ativos (verificacao registrada em QA Results); ADR-001 e ADR-004 corrigidos ao estado real, cada divergencia corrigida citando a evidencia no codigo ou migration (arquivo:linha).
6. **`.claude/CLAUDE.md`** enxuto e especifico do produto (mapa `web/` + `supabase/`, comandos, invariantes, uso do graphify), mantendo as regras essenciais do AIOX (Constitution, autoridade de agentes, story-driven).
7. **`supabase/migrations_staged/` e `supabase/tests_staged/`** marcados como SUPERSEDED (aviso no topo do `README.md` de cada pasta apontando o que os substituiu; arquivos `.staged` preservados) sem quebrar `npm run check:migrations` nem os testes.
8. **Gates:** `npm run check:migrations`, `npm run lint`, `npm run typecheck` e `npm test` verdes; `graphify update .` executado; `@qa *qa-gate` com veredito registrado.
9. **Pendente do dono** (nao bloqueia o fechamento da parte de repositorio, mas bloqueia "Done"): colar os resultados do pacote em `docs/STATUS.md`; conferir os paineis pelo checklist; decidir sobre arquivar o repo legado; remover `drive-manager` no painel se estiver publicada.

## Definicao de pronto

- **Parte de repositorio fechada:** AC1 a AC8 atendidos e `@qa *qa-gate` com veredito PASS/CONCERNS/WAIVED registrado. A story fica em `InReview` com a nota "aguardando evidencia do dono (AC9)".
- **Done:** AC9 cumprido (nenhum campo "pendente" em `docs/STATUS.md`, decisao #6 registrada) e @qa confirma em QA Results; so entao @qa move o Status para `Done`. Resultados que revelem migrations nao aplicadas nao reabrem esta story: viram story propria.

## Fora de escopo

- Aplicar migrations, corrigir P0-4/P0-5 ou qualquer alteracao de producao (sprints seguintes).
- Alteracao de codigo de aplicacao.

## Decisoes do dono relacionadas

| # | Decisao | Bloqueia |
|---|---|---|
| 6 | Arquivar o repositorio `vet-do-rim-analise-laboratorial` | Done desta story |

## Tasks / Subtasks

### @data-engineer
- [x] Criar `web/scripts/staging-audit/sql/06-*.sql` e seguintes cobrindo os itens (a) a (g) do AC1, somente leitura, so catalogo e contagens agregadas
- [x] Rodar `web/tests/unit/staging-audit-safety.test.ts` e ajustar ate passar
- [x] Redigir o runbook de execucao e o formato de colagem dos resultados (AC2)

### Squad cyber-chief
- [x] Revisao adversarial do pacote completo (`01` a `05` e `06+`): sem escrita, sem DDL, sem PII, sem paths nem conteudo clinico (AC3)
- [x] Registrar achados e correcoes no Dev Agent Record (AC3)

### @architect
- [x] Escrever `docs/STATUS.md` com campos de evidencia "pendente" (AC4)
- [x] Inventariar cada arquivo de `docs/` na raiz (manter/arquivar, com motivo) (AC5)
- [x] Reescrever `docs/README.md` como indice, incluindo o inventario (AC5)
- [x] Mover (sem apagar) os docs marcados "arquivar" para `docs/_archive/` e corrigir links nos docs ativos (AC5)
- [x] Corrigir ADR-001 e ADR-004 ao estado real, citando evidencia arquivo:linha para cada divergencia (AC5)
- [x] Enxugar `.claude/CLAUDE.md` mantendo regras essenciais do AIOX (AC6)
- [x] Marcar `supabase/migrations_staged/` e `supabase/tests_staged/` como SUPERSEDED (AC7)
- [x] Incluir o checklist manual de paineis Vercel/Supabase no runbook (AC2)

### @qa
- [x] Executar `npm run check:migrations`, `npm run lint`, `npm run typecheck`, `npm test` e `graphify update .` (AC7, AC8)
- [x] Verificar links relativos nos docs ativos e registrar o resultado em QA Results (AC5)
- [x] Confirmar que nenhum arquivo foi apagado (so movido para `docs/_archive/` ou marcado SUPERSEDED)
- [x] `*qa-gate` e registrar veredito em QA Results (AC8)

### @devops
- [x] Apos o gate, commit/push/PR conforme autoridade exclusiva

### Dono (humano)
- [x] Rodar o pacote no SQL Editor e colar resultados em `docs/STATUS.md` (AC9)
- [x] Conferir paineis Vercel e Supabase pelo checklist (AC9)
- [x] Decidir sobre arquivar o repo legado (AC9) — decidido: arquivar (2026-12-01); execução no GitHub pelo dono
- [x] Remover `drive-manager` se publicada (AC9) — não publicada (S-03, 2026-12-01)

## Riscos

- Consulta que vaze PII ou escreva dados: mitigado pelo teste de seguranca e pela revisao cyber-chief.
- Resultados mostrarem migrations nao aplicadas: tratar em story propria; nao aplicar aqui.
- Legado compartilhando Supabase: pode exigir decisao de isolamento em sprint posterior.

## Complexidade

M (2-3 dias de agente, mais tempo do dono para colar evidencias).

## Dev Agent Record

- **@data-engineer:** pacote 06–08 com saída consolidada `(check_id, verificacao, resultado, esperado, status)` e marcadores para "Run selected"; blocos P-10 marcados em 02 e 04; o 05 fica fora (seleciona e-mails e IDs). Sintaxe validada em Postgres 16 local descartável (banco vazio e stub), apagado depois; nada rodou em banco do projeto.
- **Squad cyber-chief (AC3):** APROVADO COM AJUSTES, sem achado Alto. Ajustes aplicados: M1 checagem de RLS no 08 (P-08.0); M2 seção 0 do runbook reescrita; M3 máscara de JWT, números longos e literais longos nas policies; M4 verificador endurecido (lexer próprio, SQL dinâmico em `query_to_xml`, funções de negócio, SET restrito, teste do bloco "Run selected"); B1 `proconfig` mascarado; B3 colunas checadas em `pg_attribute`; B4 P-07.2 confere papel, comando e expressão; B5 limitação de sobrecarga registrada; B6 texto do runbook. Testes 198 → 206.
- **@architect:** `STATUS.md`, `README.md` como índice, 24 docs arquivados (nada apagado), ADR-001/002/004 corrigidos com arquivo:linha, avisos no PRD, AUDIT-001 e LAB-EVO-001, `.claude/CLAUDE.md` 356 → 106 linhas com marcadores AIOX preservados. Não movidos por serem lidos por testes, scripts ou migrations: `runbooks/sprint-3-release-privacy-backup.md`, `architecture/drafts/**`, `architecture/fase1-tenancy-implementation-spec.md`, `aiox-root-config-audit-2026-07-16.md`.
- **Follow-ups registrados:** `.claude/rules/` com caminhos de outros projetos (`handoff-consolidation.md`, `coderabbit-integration.md`, `tool-examples.md`, `ids-principles.md`); decidir PostHog US × EU (LGPD); lint não cobre `web/scripts` e `web/tests` (Sprint 4); comentário em `server-authorization.ts:94-99` sobre membership a verificar na Sprint 3.

- **Evidências de produção (2026-12-01, coladas pelo dono):** P-01 a P-10.b registradas em `docs/STATUS.md` §2.1. P0-6 encerrado (31/31 migrations aplicadas). P0-5 confirmado (10/10 perfis com reset nulo). Novos achados PROD-1 a PROD-4 em `docs/STATUS.md` §3.1. A SEC-010 do `04` acusava a policy `service_role_insert_profile` (falso positivo); passou a ignorar policies exclusivas do `service_role`, validado em Postgres local descartável (reprova `true` para `authenticated`, aprova só `service_role`). Faltam os itens de painel V-01, V-02, S-01 a S-06.

## File List

- Criados: `docs/STATUS.md`, `docs/_archive/README.md`, `docs/runbooks/iter-000-conferencia-producao.md`, `web/scripts/staging-audit/sql/06-producao-migrations-objetos.sql`, `web/scripts/staging-audit/sql/07-producao-laudos-cota.sql`, `web/scripts/staging-audit/sql/08-producao-tenancy-storage-legado.sql`
- Alterados: `.claude/CLAUDE.md`, `docs/README.md`, `docs/architecture/ADR-001-tenancy-clinica-rls.md`, `docs/architecture/ADR-002-migration-integrity-and-drift.md`, `docs/architecture/ADR-004-telemetry-privacy-and-metrics-framework.md`, `docs/architecture/drafts/laudos-ia/README.md`, `docs/architecture/drafts/tenancy/README.md`, `docs/architecture/fase1-tenancy-implementation-spec.md`, `docs/clinical/homologacao-clinica-checklist-2026-11-19.md`, `docs/prd/VETDORIM_PRD_ECOSYSTEM.md`, `docs/runbooks/fase0-auth-reconciliation-checklist.md`, `docs/stories/AUDIT-001.production-readiness-audit.md`, `docs/stories/LAB-EVO-001.plano-sprints-lab-evolution.md`, `supabase/migrations_staged/README.md`, `supabase/tests_staged/README.md`, `web/scripts/lib/staging-audit-safety.mjs`, `web/tests/unit/staging-audit-safety.test.ts`, `web/scripts/staging-audit/sql/02-access-control.sql`, `web/scripts/staging-audit/sql/04-release-blocker-summary.sql` (marcadores; SEC-010 ignora policies exclusivas do `service_role`)
- Movidos para `docs/_archive/` (24): 5 auditorias antigas da raiz, 3 status/planos de sprint, 7 sprints e runbooks antigos, `stories/EXECUTION_DASHBOARD.md`, `clinical/sprint-1-clinical-data-audit-2026-08-23.md`, 4 relatórios, 3 runbooks de fase 0/1 (lista completa em `docs/README.md`)

## QA Results

### QA Gate 2026-12-01 — @qa (Quinn) — parte de repositorio (AC1 a AC8)

**Veredito: CONCERNS** (aprovado com observacoes). Nenhum achado de severidade alta. Revisado o working tree (commit `a515bc6` + 7 arquivos ainda nao commitados, ver Q-01). AC9 pendente por definicao (dono). Status → `InReview` conforme a Definicao de pronto desta story (que prevalece sobre a regra geral PASS → Done de `story-lifecycle.md`).

**Gates executados**

| Gate | Resultado |
|---|---|
| `npm run lint` (web) | exit 0 |
| `npm run typecheck` (web) | exit 0 |
| `npm test` (web) | 206/206 pass, 0 fail |
| `npm run audit:staging` | exit 0; 8 arquivos `01`–`08` verificados offline |
| `npm run check:migrations` | PASS: 31 ativas, SHA-256, 7 transicoes declaradas |
| Links relativos (`checklinks.py`) | files=34, relative_links=151, **broken=0** |
| Nada apagado | `git diff --name-status a515bc6~1`: 0 `D` no repositorio inteiro; 24 `R100` para `docs/_archive/` |
| `.staged` intocados | `git diff 6af9705 --stat -- supabase/migrations_staged supabase/tests_staged`: so os 2 `README.md` (+38 linhas) |
| `graphify update .` | exit 0; `graphify-out/` confirmado ignorado pelo git |
| CodeRabbit | nao executado (CLI so em WSL, indisponivel neste ambiente) |

**7 checks do gate**

| # | Check | Resultado |
|---|---|---|
| 1 | Code review | OK — SQL legivel, saida padronizada `(check_id, verificacao, resultado, esperado, status)`, leitura dinamica so com literais fixos em `query_to_xml` |
| 2 | Testes | OK — 206 pass; teste de "Run selected" (`staging-audit-safety.test.ts:176`) e de literais de `query_to_xml` (`:135`, `:146`) |
| 3 | Criterios de aceite | OK — AC1 a AC8 atendidos (tabela abaixo); AC9 pendente do dono |
| 4 | Regressoes | OK — sem codigo de aplicacao alterado; check:migrations e testes verdes |
| 5 | Performance | OK — `statement_timeout` 15s / `lock_timeout` 3s em `06`–`08`; so catalogo e `count(*)` |
| 6 | Seguranca | OK — somente leitura, sem PII; 05 explicitamente proibido no runbook |
| 7 | Documentacao | OK com observacoes (Q-02, Q-04, Q-05) |

**AC por AC**

| AC | Situacao | Evidencia |
|---|---|---|
| 1 | Atendido | (a) `06-…sql:19-127`; (b) `06-…sql:128-330`; (c) `07-…sql:70,74`; (d) `07-…sql:84-89,104-106`; (e) `08-…sql:129-194,262-297`; (f) `08-…sql:55-81,306-335`; (g) `08-…sql:44-46,338-350`. Envelope READ ONLY/ROLLBACK em `06:14/342`, `07:17/278`, `08:24/406`. Blocos "Run selected" lidos linha a linha: so catalogo, booleanos e contagens; expressoes de policy mascaradas (`08:157-190`); nenhuma coluna identificavel. `01`–`05` reaproveitados (runbook §3.4–3.5) |
| 2 | Atendido | Runbook `docs/runbooks/iter-000-conferencia-producao.md`: §0 seguranca e "pare se" (linhas 10-30), **NAO rode o 05** (linha 29), passo a passo leigo (§1-§2), formato de colagem (§5), checklist Vercel V-01/V-02 e Supabase S-01..S-05 (linhas 146-166) |
| 3 | Atendido | Dev Agent Record (linha do cyber-chief): APROVADO COM AJUSTES, sem Alto; ajustes conferidos no codigo (ex.: B1 `proconfig` mascarado em `02-access-control.sql:38-45`; M1 `08:255-258`; M3 `08:157-190`) |
| 4 | Atendido | `docs/STATUS.md:32-48` — P-01..P-10, V-01, V-02, S-01..S-05 todos PENDENTE |
| 5 | Atendido | `docs/README.md:46-101` inventario manter/atualizar/arquivar com motivo; 24 movidos (R100); links broken=0; ADR-001/004 com arquivo:linha (amostra conferida: `20260718100000…:45`, `20261118120000…:506`, `PostHogProvider.tsx:30,36`, `TFGCalculator.tsx:288-292` — corretas) |
| 6 | Atendido | `.claude/CLAUDE.md` (106 linhas): todos os ~35 caminhos citados existem; scripts raiz `lint/typecheck/test/check:predeploy/check:migrations/audit:staging` existem em `package.json`; Constitution, autoridade de agentes e story-driven preservados |
| 7 | Atendido | Aviso SUPERSEDED no topo de `supabase/migrations_staged/README.md:1-20` e `supabase/tests_staged/README.md:1-17`; `.staged` intocados; check:migrations PASS |
| 8 | Atendido | Gates acima verdes; `graphify update .` executado; este gate registrado |
| 9 | Pendente (dono) | Nao e falha da parte de repositorio |

**Achados**

| ID | Severidade | Categoria | Descricao | Recomendacao |
|---|---|---|---|---|
| Q-01 | Media (pre-push) | process | 7 arquivos com ajustes do cyber-chief ainda **nao commitados** (`02`, `07`, `08`, `staging-audit-safety.mjs`, teste, runbook, esta story). Este gate vale para o working tree; o commit `a515bc6` sozinho nao contem M1–M4/B1 | Commitar os 7 arquivos antes do push (@dev commit, @devops push) |
| Q-02 | Baixa | docs | Checkboxes de Tasks/Subtasks todos desmarcados apesar do trabalho feito; Status nao passou por InProgress/InReview antes do gate | @dev marcar os itens concluidos (exceto @devops e Dono) |
| Q-03 | Baixa | security | "Run selected" roda fora do `BEGIN TRANSACTION READ ONLY` | Aceito: bloco e um unico SELECT verificado pelo teste `:176`; runbook §0 explica. Sem acao |
| Q-04 | Baixa | docs | Runbook §5 pede colar **P-10.b** (bloco do 02), mas `docs/STATUS.md` nao tem linha P-10.b (so P-10 "pacote 01–05") | Adicionar subcampo P-10.b em STATUS.md ou citar P-10.b na linha P-10 |
| Q-05 | Baixa | docs | Runbook §2 passo 1 manda abrir o arquivo "no GitHub": so funciona apos o push/merge | Garantir push antes de o dono executar, ou indicar a branch |
| Q-06 | Info | tests | Lint nao cobre `web/scripts` e `web/tests` (follow-up ja registrado para Sprint 4) | — |

### Re-gate AC9 — 2026-12-01 — @qa (Quinn)

**Veredito: AC9 cumprido. Status: InReview → Done**, conforme a Definicao de pronto (nenhum campo "pendente" em `docs/STATUS.md`, decisao #6 registrada). Revisado o working tree: `f9d8291` mais `docs/STATUS.md` (V-01/V-02) e `docs/plano-iteracao-2026-12.md` (Sprints 2 e 3), ainda nao commitados (ver Q-08).

| # | Verificacao | Resultado |
|---|---|---|
| 1 | `docs/STATUS.md` §2.1 sem "PENDENTE" | OK. Unica ocorrencia e a instrucao da linha 101 (§5). 17 linhas (P-01..P-10.b, V-01, V-02, S-01..S-06), todas datadas 2026-12-01. Sem PII, chaves, e-mails ou paths de storage; so contagens, booleanos, nomes de objetos, project ref e URL publica `*.vercel.app` |
| 2 | Decisao #6 e tasks do Dono | OK com ressalva. Decisao #6 em `docs/STATUS.md:83`; tasks "decidir arquivar" e "remover `drive-manager`" marcadas. As tasks "rodar o pacote" e "conferir paineis" (linhas 100-101) seguem `[ ]`, embora a evidencia esteja completa (Q-07) |
| 3 | Mudancas de producao encaminhadas, nao corrigidas aqui | OK. P0-5 → Sprint 2 (STATUS §3; plano Sprint 2 item 10, backfill); PROD-1 → Sprint 2 (STATUS §3.1; plano item 9); PROD-2, PROD-3, PROD-4 e V-02 → Sprint 3 (STATUS §3.1; plano Sprint 3 item 10, com runbook e execucao pelo dono). Nenhuma migration criada; `git diff --stat -- web/` vazio |
| 4 | Gates | `npm test`: 206 pass / 0 fail; `npm run audit:staging`: AUDIT_OK; `npm run check:migrations`: PASS, 31 ativas, exit 0 |
| 5 | SEC-010 (`04-release-blocker-summary.sql`, commit `0ee568e`) | OK. O unico filtro novo e `roles <> ARRAY['service_role']::name[]`: exclui so as policies cujo papel e exatamente `{service_role}`. `{authenticated}`, `{anon}`, `{public}` e combinacoes como `{service_role,authenticated}` continuam reprovando com predicado `true` |

**Achados**

| ID | Severidade | Categoria | Descricao | Recomendacao |
|---|---|---|---|---|
| Q-07 | Baixa | docs | Tasks do Dono "Rodar o pacote" e "Conferir paineis" (linhas 100-101) seguem `[ ]` com a evidencia ja registrada. Nao fazem parte da Definicao de pronto; o @qa nao edita checkboxes | @dev marca as duas |
| Q-08 | Media (pre-push) | process | V-01/V-02 em `docs/STATUS.md` e os itens 9-10 (Sprint 2) e 10 (Sprint 3) em `docs/plano-iteracao-2026-12.md` estao apenas no working tree | Commitar junto com esta story antes do push (@dev commit, @devops push) |

[AUTO-DECISION] Checkboxes do Dono desmarcados bloqueiam o Done? → Nao (motivo: a Definicao de pronto exige so STATUS sem "pendente" e a decisao #6 registrada, e as duas condicoes estao cumpridas; registrado como Q-07).

## Change Log

| Data | Versao | Descricao | Autor |
|------|--------|-----------|-------|
| 2026-12-01 | 0.1 | Story criada em Draft a partir da Sprint 0 do plano de iteracao | @sm (River) |
| 2026-12-01 | 0.2.0 | Validated GO (9/10) — Status: Draft → Ready. Ajustes: secao Dependencias; restricao explicita de arquivar sem apagar; AC1 reaproveita `01`-`05` e exige envelope READ ONLY/ROLLBACK; AC3 cobre pacote completo; AC4 separa parte de repositorio da evidencia de producao; AC5 com inventario, criterio de links e evidencia nas ADRs; AC7 preserva `.staged`; AC8 inclui check:migrations e graphify; Definicao de pronto (InReview ate AC9) | @po (Pax) |
| 2026-12-01 | 0.3.0 | QA gate da parte de repositorio: CONCERNS (AC1–AC8 atendidos, gates verdes, links broken=0, nada apagado; achados Q-01..Q-06 baixa/media). Status: Ready → InReview, aguardando evidencia do dono (AC9) | @qa (Quinn) |
| 2026-12-01 | 0.3.1 | Achados do gate: Q-01 resolvido no commit `acd1adb`; Q-02 tasks concluidas marcadas; Q-04 linha P-10.b no STATUS; Q-05 runbook aponta a branch `claude/practical-albattani-qnh8nn` | @aiox-master (Orion) |
| 2026-12-01 | 0.3.2 | Decisao #6 registrada: arquivar o repo legado. Arquivamento via API bloqueado pelo proxy da sessao; dono executa em Settings → Danger Zone | @aiox-master (Orion) |
| 2026-12-01 | 0.3.3 | Evidencias P-01 a P-10.b registradas no STATUS; SEC-010 ajustada (falso positivo de service_role); achados PROD-1 a PROD-4; S-06 (bucket `assets`) adicionado ao checklist | @aiox-master (Orion) |
| 2026-12-01 | 0.3.4 | Respostas do dono: S-01/S-02 (mesmo projeto do legado), S-04 (sem MFA, manter confirmacao de e-mail), S-05 (plano Free sem backup), S-06 (logo antiga excluida). Pendentes: S-03, V-01, V-02 | @aiox-master (Orion) |
| 2026-12-01 | 0.3.5 | S-03: so `parse-laudo` publicada; `drive-manager` inexistente. Pendentes: V-01, V-02 | @aiox-master (Orion) |
| 2026-12-01 | 0.4.0 | Re-gate AC9: STATUS §2.1 sem "pendente", decisao #6 registrada, mudancas de producao encaminhadas para as Sprints 2 e 3, gates verdes, SEC-010 sem afrouxar para papeis de cliente. Status: InReview → Done. Achados Q-07 (checkboxes do Dono) e Q-08 (commit pre-push) | @qa (Quinn) |
