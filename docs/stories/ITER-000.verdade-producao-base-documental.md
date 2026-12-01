# Story ITER-000: Verdade de producao e base documental (Sprint 0)

## Status

Ready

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
- [ ] Criar `web/scripts/staging-audit/sql/06-*.sql` e seguintes cobrindo os itens (a) a (g) do AC1, somente leitura, so catalogo e contagens agregadas
- [ ] Rodar `web/tests/unit/staging-audit-safety.test.ts` e ajustar ate passar
- [ ] Redigir o runbook de execucao e o formato de colagem dos resultados (AC2)

### Squad cyber-chief
- [ ] Revisao adversarial do pacote completo (`01` a `05` e `06+`): sem escrita, sem DDL, sem PII, sem paths nem conteudo clinico (AC3)
- [ ] Registrar achados e correcoes no Dev Agent Record (AC3)

### @architect
- [ ] Escrever `docs/STATUS.md` com campos de evidencia "pendente" (AC4)
- [ ] Inventariar cada arquivo de `docs/` na raiz (manter/arquivar, com motivo) (AC5)
- [ ] Reescrever `docs/README.md` como indice, incluindo o inventario (AC5)
- [ ] Mover (sem apagar) os docs marcados "arquivar" para `docs/_archive/` e corrigir links nos docs ativos (AC5)
- [ ] Corrigir ADR-001 e ADR-004 ao estado real, citando evidencia arquivo:linha para cada divergencia (AC5)
- [ ] Enxugar `.claude/CLAUDE.md` mantendo regras essenciais do AIOX (AC6)
- [ ] Marcar `supabase/migrations_staged/` e `supabase/tests_staged/` como SUPERSEDED (AC7)
- [ ] Incluir o checklist manual de paineis Vercel/Supabase no runbook (AC2)

### @qa
- [ ] Executar `npm run check:migrations`, `npm run lint`, `npm run typecheck`, `npm test` e `graphify update .` (AC7, AC8)
- [ ] Verificar links relativos nos docs ativos e registrar o resultado em QA Results (AC5)
- [ ] Confirmar que nenhum arquivo foi apagado (so movido para `docs/_archive/` ou marcado SUPERSEDED)
- [ ] `*qa-gate` e registrar veredito em QA Results (AC8)

### @devops
- [ ] Apos o gate, commit/push/PR conforme autoridade exclusiva

### Dono (humano)
- [ ] Rodar o pacote no SQL Editor e colar resultados em `docs/STATUS.md` (AC9)
- [ ] Conferir paineis Vercel e Supabase pelo checklist (AC9)
- [ ] Decidir sobre arquivar o repo legado (AC9)
- [ ] Remover `drive-manager` se publicada (AC9)

## Riscos

- Consulta que vaze PII ou escreva dados: mitigado pelo teste de seguranca e pela revisao cyber-chief.
- Resultados mostrarem migrations nao aplicadas: tratar em story propria; nao aplicar aqui.
- Legado compartilhando Supabase: pode exigir decisao de isolamento em sprint posterior.

## Complexidade

M (2-3 dias de agente, mais tempo do dono para colar evidencias).

## Dev Agent Record

## File List

## QA Results

## Change Log

| Data | Versao | Descricao | Autor |
|------|--------|-----------|-------|
| 2026-12-01 | 0.1 | Story criada em Draft a partir da Sprint 0 do plano de iteracao | @sm (River) |
| 2026-12-01 | 0.2.0 | Validated GO (9/10) — Status: Draft → Ready. Ajustes: secao Dependencias; restricao explicita de arquivar sem apagar; AC1 reaproveita `01`-`05` e exige envelope READ ONLY/ROLLBACK; AC3 cobre pacote completo; AC4 separa parte de repositorio da evidencia de producao; AC5 com inventario, criterio de links e evidencia nas ADRs; AC7 preserva `.staged`; AC8 inclui check:migrations e graphify; Definicao de pronto (InReview ate AC9) | @po (Pax) |
