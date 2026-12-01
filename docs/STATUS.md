# STATUS — Vet do Rim

> **Fonte única de estado do projeto.** Se outro documento contradiz este, vale este. Atualize aqui (com data e evidência) em vez de escrever status em outros arquivos.

- **Última atualização:** 2026-12-01 (story `ITER-000`, @architect)
- **Índice da documentação:** [`docs/README.md`](README.md) · **Plano vigente:** [`docs/plano-iteracao-2026-12.md`](plano-iteracao-2026-12.md)

## 1. Repositório

| Item | Estado |
|---|---|
| `main` | `6af9705` (2026-12-01) |
| Branch de trabalho | `claude/practical-albattani-qnh8nn` (Sprint 0 / `ITER-000`) |
| Gates (2026-12-01) | `npm run lint` OK · `npm run typecheck` OK · `npm test` **198/198** OK. Build e E2E não executados |
| Auditoria geral | **61/100** — [`relatorios/auditoria-geral-2026-12-01.md`](relatorios/auditoria-geral-2026-12-01.md) |
| Migrations no repositório | 31 em `supabase/migrations/` (última: `20261119120000`), protegidas por `supabase/migration-integrity.json` |
| Sprint em andamento | Sprint 0 — [`stories/ITER-000.verdade-producao-base-documental.md`](stories/ITER-000.verdade-producao-base-documental.md) |

## 2. Produção

- **Último estado atestado:** reconciliação de 2026-11-04 — histórico de produção igual ao repositório **até a migration `20261104000000`** (29 versões). Fonte: [`relatorios/reconciliacao-producao-2026-11-04.md`](relatorios/reconciliacao-producao-2026-11-04.md).
- **`20261118120000`** (blindagem de segurança): **sem evidência de aplicação**.
- **`20261119120000`** (fluxo de óbito, `record_pet_death`): **sem evidência de aplicação** — o código em `main` já chama a função (P0-6).
- Edge Function `parse-laudo`: v11 publicada em 2026-11-05 (mesma fonte). Nada verificado depois disso.

### 2.1 Evidências de produção

Execução: runbook [`runbooks/iter-000-conferencia-producao.md`](runbooks/iter-000-conferencia-producao.md). O dono roda as consultas (somente leitura) e os painéis, e cola aqui **apenas** contagens, booleanos e nomes de objetos — nunca PII, chaves, e-mails ou paths de storage.

| ID | Verificação | Resultado | Data |
|---|---|---|---|
| P-01 | Migrations aplicadas em produção × as 31 do repositório | PENDENTE — aguardando execução do runbook docs/runbooks/iter-000-conferencia-producao.md | — |
| P-02 | Objetos da `20261118120000` presentes | PENDENTE — aguardando execução do runbook docs/runbooks/iter-000-conferencia-producao.md | — |
| P-03 | Objetos da `20261119120000` presentes (`record_pet_death`, `pet_death_events`) | PENDENTE — aguardando execução do runbook docs/runbooks/iter-000-conferencia-producao.md | — |
| P-04 | Cota de IA: `profiles` com `ai_quota_reset_date` nulo (contagem) | PENDENTE — aguardando execução do runbook docs/runbooks/iter-000-conferencia-producao.md | — |
| P-05 | Laudos por status (contagem; em especial `processando`) | PENDENTE — aguardando execução do runbook docs/runbooks/iter-000-conferencia-producao.md | — |
| P-06 | Claims de IA presos (`retryable_error`/`processing` com lease vencida) | PENDENTE — aguardando execução do runbook docs/runbooks/iter-000-conferencia-producao.md | — |
| P-07 | Policies de `storage.objects` | PENDENTE — aguardando execução do runbook docs/runbooks/iter-000-conferencia-producao.md | — |
| P-08 | Número de clínicas e de memberships `clinic_admin` | PENDENTE — aguardando execução do runbook docs/runbooks/iter-000-conferencia-producao.md | — |
| P-09 | Indícios do app legado no banco (ex.: `to_regclass('public.subscriptions')`) | PENDENTE — aguardando execução do runbook docs/runbooks/iter-000-conferencia-producao.md | — |
| P-10 | Bloqueadores de segurança (grants, SECURITY DEFINER, policies — pacote `01`–`05`) | PENDENTE — aguardando execução do runbook docs/runbooks/iter-000-conferencia-producao.md | — |
| P-10.b | Funções SECURITY DEFINER e quem pode executá-las (bloco do `02`) | PENDENTE — aguardando execução do runbook docs/runbooks/iter-000-conferencia-producao.md | — |
| V-01 | Vercel: projetos e domínios | PENDENTE — aguardando execução do runbook docs/runbooks/iter-000-conferencia-producao.md | — |
| V-02 | Vercel: legado publicado? `vetdorim.com.br/lab_evolution` aponta para ele? | PENDENTE — aguardando execução do runbook docs/runbooks/iter-000-conferencia-producao.md | — |
| S-01 | Supabase: project ref deste site | PENDENTE — aguardando execução do runbook docs/runbooks/iter-000-conferencia-producao.md | — |
| S-02 | Supabase: ref igual ao do legado (`ycclyzoslirpnnwgzrqx`)? | PENDENTE — aguardando execução do runbook docs/runbooks/iter-000-conferencia-producao.md | — |
| S-03 | Supabase: Edge Functions publicadas (`parse-laudo`, `drive-manager`) | PENDENTE — aguardando execução do runbook docs/runbooks/iter-000-conferencia-producao.md | — |
| S-04 | Supabase: configuração de Auth (painel × `supabase/config.toml`) | PENDENTE — aguardando execução do runbook docs/runbooks/iter-000-conferencia-producao.md | — |
| S-05 | Supabase: backups (existência, retenção, último restore testado) | PENDENTE — aguardando execução do runbook docs/runbooks/iter-000-conferencia-producao.md | — |

Resultado que revele migration não aplicada ou bloqueador de segurança **não** é corrigido nesta tabela: vira story própria (ver `ITER-000`, Definição de pronto).

## 3. Pendências P0 abertas

Fonte: [auditoria 2026-12-01, seção 3](relatorios/auditoria-geral-2026-12-01.md). Sprint de correção conforme o plano.

| # | Achado | Sprint |
|---|---|---|
| P0-1 | Faixa de referência com "até" vira valor do paciente (`text-parser.ts:127`) | 1 |
| P0-2 | Lançamento manual lê milhar pt-BR como decimal (`12.500` → 12,5) | 1 |
| P0-3 | Laudo por IA trava após falha recuperável e prende 1 unidade de cota | 2 |
| P0-4 | `recover_expired_laudo_claims` não é chamada por nada | 2 |
| P0-5 | Cota mensal de IA nunca renova (`ai_quota_reset_date` nulo) — dado de produção em P-04 | 2 |
| P0-6 | `20261118120000` e `20261119120000` sem evidência em produção — conferência em P-01 a P-03 | 0 |

## 4. Decisões

### Registradas

| Data | Decisão | Quem |
|---|---|---|
| 2026-12-01 | **Projeto único:** a evolução acontece só neste repositório. `acastrovieira/vet-do-rim-analise-laboratorial` é **legado**. | Dono |
| 2026-12-01 | **Decisão #6:** arquivar `acastrovieira/vet-do-rim-analise-laboratorial`. O proxy desta sessão bloqueia a mudança de configuração do repositório; o arquivamento é feito pelo dono em Settings → Danger Zone. | Dono |

### Pendentes do dono

Fonte: [plano, "Decisões pendentes do dono"](plano-iteracao-2026-12.md).

| # | Decisão | Bloqueia |
|---|---|---|
| 1 | Faixas de referência de ureia e creatinina por espécie | Sprint 1 |
| 2 | Δ creatinina na IRA: `>` 0,3 ou `≥` 0,3 | Sprint 1 |
| 3 | Resultado dos estágios IRIS 2–4: aberto com aviso ou só com conta profissional | Sprint 5 |
| 4 | Prazos de retenção de laudos e cadastros | Sprint 7 |
| 5 | Quais funções do legado valem trazer | Sprint 8 |

## 5. Como atualizar este arquivo

1. Troque "PENDENTE" pelo resultado resumido e preencha a data. Sem PII, sem segredos.
2. Mudou o estado de `main`, dos gates ou de produção? Atualize as seções 1 e 2 com a fonte (commit, relatório ou runbook).
3. P0 corrigido: remova da seção 3 citando a story que o fechou.
