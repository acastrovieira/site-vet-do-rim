# Runbook ITER-002 — Aplicação em produção do fluxo de laudo por IA (parte de banco)

**Story:** `docs/stories/ITER-002.fluxo-laudo-ia.md` (AC16)
**Para quem:** @devops (Gage), com o dono acompanhando.
**Escrito por:** @data-engineer (Dara), 2026-12-01; revisado após a revisão do squad db-sage. A parte de Edge Function e cron está marcada para o @dev completar.

> **Pré-condição absoluta:** a story está `Done` (QA gate registrado) **e** o dono confirmou explicitamente a janela de aplicação. Sem isso, nada deste runbook é executado. Nenhum agente recebe credenciais de produção; quem aplica é o @devops com o acesso do dono.

## 0. O que muda no banco

| Ordem | Migration | O que faz | Escreve dados? |
|---|---|---|---|
| 1 | `20261201120000_iter002_laudo_ia_schema.sql` | Status `aguardando_revisao`; colunas `reviewed_at`, `reviewed_by` (FK para `auth.users`), `resultado_ia_original` em `laudos_pdf`; ciclo de cota no claim; evento `recovery_failed`; default de `ai_quota_reset_date`; tabela privada `lab_result_submissions` | Não (só DDL) |
| 2 | `20261201120100_iter002_quota_reset_backfill.sql` | Preenche `ai_quota_reset_date` dos perfis nulos (`now() + 30 dias`) sem tocar em `ai_quota_used`; carimba o ciclo de claims abertos | **Sim** (`profiles`, `laudo_ia_claims`) |
| 3 | `20261201120200_iter002_laudo_ia_claim_lifecycle.sql` | Nova versão de `claim_laudo_ia`, `refund_laudo_ia`, `finalize_laudo_ia`; helper de devolução de cota; reaper `recover_expired_laudo_claims(p_limit)` | Não |
| 4 | `20261201120300_iter002_review_and_transactional_results.sql` | RPCs `confirm_laudo_ia_review`, `save_local_laudo_result`, `create_manual_lab_exam` | Não |
| 5 | `20261201120400_iter002_reaper_lint_fix.sql` | Ajuste sem efeito de comportamento no reaper | Não |
| 6 | `20261201120500_iter002_review_fixes.sql` | Correções da revisão db-sage: RPC `reject_laudo_ia_review`; validação estrita da revisão; regra de autoria no claim; número do ciclo de cota (`profiles.ai_quota_cycle_seq`, `laudo_ia_claims.quota_cycle_seq`); FORCE RLS em `lab_result_submissions`; **guarda que aborta** se sobrar CHECK antiga incompatível | **Sim**, mínimo: carimba `quota_cycle_seq` em claims abertos (hoje 0) |

Nenhuma migration contém `DROP TABLE`, `TRUNCATE` ou remoção de coluna. Há `DROP FUNCTION` apenas da assinatura antiga sem argumentos de `recover_expired_laudo_claims()` (o tipo de retorno mudou; nada a chamava).

**Locks (curtos; rode fora de horário de uso):**
- Migration 1: recria a CHECK de `laudos_pdf.status` (pede `ACCESS EXCLUSIVE` em `laudos_pdf` e valida a tabela, que tem poucas linhas) e adiciona a coluna `reviewed_by REFERENCES auth.users`. Criar essa FK pede `SHARE ROW EXCLUSIVE` em **`auth.users`** pelo tempo do comando: durante esse instante, logins, cadastros e atualizações de sessão que gravam em `auth.users` esperam. Com `lock_timeout` padrão do `db push` isso é da ordem de milissegundos; se houver uso, aguarde.
- Migration 6: `ADD COLUMN ... DEFAULT 0` em `profiles` (só metadado no Postgres 11+, `ACCESS EXCLUSIVE` breve em `profiles`).

## 1. Pré-checagens (somente leitura)

1. Rode o pacote de conferência da ITER-000 (`web/scripts/staging-audit/sql/06`, `07` e `08`) pelo procedimento de `docs/runbooks/iter-000-conferencia-producao.md`. Compare com `docs/STATUS.md`: nada pode ter mudado de forma inesperada desde P-04, P-05 e P-06.
2. **Contagens.** No SQL Editor de **produção**, rode a consulta abaixo (transação somente leitura; devolve uma linha com contagens e booleanos, nenhum dado identificável):

```sql
BEGIN TRANSACTION READ ONLY;
SET LOCAL statement_timeout = '15s';
SELECT
  (SELECT max(version) FROM supabase_migrations.schema_migrations) AS ultima_migration,
  (SELECT count(*) FROM supabase_migrations.schema_migrations WHERE version >= '20261201120000') AS iter002_ja_aplicadas,
  (SELECT count(*) FROM public.profiles) AS perfis_total,
  (SELECT count(*) FROM public.profiles WHERE ai_quota_reset_date IS NULL) AS perfis_reset_nulo,
  (SELECT count(*) FROM public.profiles WHERE ai_quota_used IS NULL OR ai_quota_limit IS NULL) AS perfis_cota_nao_configurada,
  (SELECT count(*) FROM public.profiles WHERE ai_quota_used >= ai_quota_limit) AS perfis_cota_esgotada,
  (SELECT count(*) FROM public.profiles WHERE ai_quota_used < 0) AS perfis_contador_negativo,
  (SELECT count(*) FROM private.laudo_ia_claims WHERE quota_state = 'reserved') AS claims_abertos,
  (SELECT count(*) FROM private.laudo_ia_claims WHERE state = 'processing' AND lease_expires_at <= now()) AS claims_lease_vencida,
  (SELECT count(*) FROM private.laudo_ia_claims WHERE state = 'retryable_error') AS claims_retryable,
  (SELECT count(*) FROM public.laudos_pdf l WHERE l.status = 'processando'
     AND NOT EXISTS (SELECT 1 FROM private.laudo_ia_claims c WHERE c.laudo_id = l.id
       AND c.state IN ('processing','retryable_error') AND c.quota_state = 'reserved')) AS laudos_processando_sem_claim,
  (SELECT count(*) FROM public.laudos_pdf l WHERE l.status = 'processando' AND l.updated_at <= now() - interval '15 minutes'
     AND NOT EXISTS (SELECT 1 FROM private.laudo_ia_claims c WHERE c.laudo_id = l.id
       AND c.state IN ('processing','retryable_error') AND c.quota_state = 'reserved')) AS prod1_ociosos_15min,
  (SELECT count(*) FROM public.laudos_pdf WHERE status NOT IN ('pendente','processando','concluido','erro','abandonado')) AS laudos_status_fora_do_check,
  (SELECT count(*) FROM public.laudos_pdf WHERE status = 'concluido' AND origem_resultado = 'pdf_ia') AS laudos_ia_concluidos_d7,
  (SELECT count(*) FROM public.laudos_pdf) AS laudos_total,
  (pg_catalog.to_regclass('private.lab_result_submissions') IS NOT NULL) AS tabela_submissions_ja_existe,
  EXISTS (SELECT 1 FROM pg_catalog.pg_attribute WHERE attrelid = 'public.profiles'::regclass
          AND attname = 'ai_quota_cycle_seq' AND NOT attisdropped) AS coluna_cycle_seq_ja_existe;
ROLLBACK;
```

| Coluna | Esperado | Se não for |
|---|---|---|
| `ultima_migration` | `20261119120000` | **Pare**: produção não está no estado que o repositório supõe |
| `iter002_ja_aplicadas` | `0` | **Pare** e investigue (aplicação parcial anterior) |
| `perfis_reset_nulo` | igual a `perfis_total` (hoje 10 de 10, P-04) | Anote; o backfill só toca os nulos |
| `perfis_cota_esgotada` | `0` | Se > 0, avise o dono: esses perfis continuam esgotados até 30 dias depois da aplicação (o backfill não zera contador) |
| `perfis_contador_negativo` | `0` | **Pare** |
| `claims_abertos`, `claims_lease_vencida`, `claims_retryable` | `0` (P-06) | Anote; o reaper os trata depois do deploy do cron |
| `laudos_processando_sem_claim` / `prod1_ociosos_15min` | `1` / `1` (PROD-1) | Anote; é o que a verificação pós-aplicação acompanha |
| `laudos_status_fora_do_check` | `0` | **Pare**: a CHECK nova falharia |
| `laudos_ia_concluidos_d7` | `1` (P-05) | Informativo (D7, pendente do dono; não é alterado) |
| `tabela_submissions_ja_existe`, `coluna_cycle_seq_ja_existe` | `false` | **Pare** e investigue |

3. **CHECKs de status e de evento (B7).** A migration 1 remove a CHECK pelo nome (`DROP CONSTRAINT IF EXISTS laudos_pdf_status_check` e `…event_code_check`). Se em produção o nome for outro, o `IF EXISTS` passa em silêncio e a CHECK antiga continua bloqueando `aguardando_revisao`: todo `finalize` falharia e viraria `worker_crashed`. A migration 6 aborta a aplicação inteira nesse caso (`iter002_incompatible_laudos_pdf_status_check` / `iter002_incompatible_claim_event_code_check`), mas confira antes. A consulta abaixo devolve só nomes e definições de constraints, sem dados:

```sql
BEGIN TRANSACTION READ ONLY;
SET LOCAL statement_timeout = '15s';
SELECT
  c.conrelid::regclass::text AS tabela,
  c.conname AS constraint_name,
  pg_catalog.pg_get_constraintdef(c.oid) AS definicao
FROM pg_catalog.pg_constraint AS c
WHERE c.contype = 'c'
  AND (
    (c.conrelid = 'public.laudos_pdf'::regclass
      AND EXISTS (SELECT 1 FROM pg_catalog.unnest(c.conkey) AS k(attnum)
                  JOIN pg_catalog.pg_attribute AS a ON a.attrelid = c.conrelid AND a.attnum = k.attnum
                  WHERE a.attname = 'status'))
    OR (c.conrelid = 'private.laudo_ia_claim_events'::regclass
      AND EXISTS (SELECT 1 FROM pg_catalog.unnest(c.conkey) AS k(attnum)
                  JOIN pg_catalog.pg_attribute AS a ON a.attrelid = c.conrelid AND a.attnum = k.attnum
                  WHERE a.attname = 'event_code'))
  )
ORDER BY 1, 2;
ROLLBACK;
```

**Critério para seguir:** exatamente 2 linhas: `laudos_pdf | laudos_pdf_status_check | CHECK ((status = ANY (ARRAY['pendente'::text, 'processando'::text, 'concluido'::text, 'erro'::text, 'abandonado'::text])))` e `private.laudo_ia_claim_events | laudo_ia_claim_events_event_code_check | CHECK ((event_code = ANY (ARRAY['claimed'::text, ..., 'attempts_exhausted'::text])))`. **Qualquer outro nome, linha a mais ou linha a menos: pare** e chame o @data-engineer (é preciso uma migration que remova a constraint pelo nome real).

4. **Backup.** Confirme que o backup diário do Supabase do dia existe (Dashboard → Database → Backups) e guarde as saídas acima (estado anterior em contagens). **Não** crie tabelas de backup no banco.

## 2. Ordem de aplicação — janela única OBRIGATÓRIA

**Migrations, Edge Function e app sobem na mesma janela, sem intervalo de uso entre eles.** Não é opcional. Entre a migration e os deploys, o sistema fica num estado incoerente:

| Sintoma (Edge Function e app antigos sobre o banco novo) | Causa |
|---|---|
| A leitura por IA responde `success: true`, mas o laudo **some da evolução**, dos gráficos e do export | `finalize_laudo_ia` grava `aguardando_revisao`, e a evolução só lê `concluido` |
| O laudo aparece com o rótulo "Aguardando extração" e **não há botão de saída** | A UI antiga não conhece `aguardando_revisao`; não há tela de revisão |
| Reenviar o laudo mostra "Não foi possível processar o laudo agora" | `claim_laudo_ia` devolve a disposição nova `awaiting_review`, que a Edge antiga não conhece |
| Log `[parse-laudo] event=exam_items_population_failed` | `populate_exam_result_items` exige `concluido` e falha com `laudo_not_concluded` (inofensivo; D4) |

Sequência:

1. Avise os usuários da janela; peça que não enviem laudos para leitura por IA durante ela.
2. **Migrations** (as 6, na ordem da tabela), pelo fluxo usual do @devops: `supabase db push` para o projeto de produção a partir do commit aprovado. Antes, confira com `supabase migration list` que só essas 6 aparecem como pendentes. Se a migration 6 abortar com `iter002_incompatible_*`, a transação dela é desfeita; as 1–5 já aplicadas são compatíveis com o código antigo, exceto pelos sintomas acima: **não suba os deploys**, mantenha a janela aberta e chame o @data-engineer.
3. **Verificação pós-migration** (seção 3, itens "logo após").
4. **[@dev completa: deploy da Edge Function `parse-laudo` (D1 chave por requisição + reaproveitamento, D2 orçamento ≤ 120 s, AC9, disposição `awaiting_review`), variável `CRON_SECRET` no Vercel e cron do Vercel da rota de recuperação de claims (AC3); deploy do app com a tela de revisão (confirmar e rejeitar, AC11/A1), as rotas `results-local`/`exames-manuais` usando as RPCs novas (AC12) e sem chamadas a `populate_exam_result_items` (D4)]**
5. **Laudos que caíram em `aguardando_revisao` durante a janela:** depois do deploy do app eles aparecem na tela de revisão. O veterinário confirma (vai para `concluido`, sem nova cobrança) ou rejeita (vai para `erro`, pode reenviar com nova reserva). Contagem em `laudos_em_revisao_info` (seção 3). Não corrija esses laudos por SQL.
6. **Verificação após a primeira execução do cron** (seção 3, itens "após o cron").

**Pacote de conferência:** a linha `P-06.6` de `web/scripts/staging-audit/sql/07-producao-laudos-cota.sql` procurava a assinatura antiga `recover_expired_laudo_claims()`; confira que a versão do commit aplicado já procura `(integer)` (o @dev está ajustando). Na dúvida, use `reaper_nova_assinatura` abaixo.

## 3. Verificação pós-aplicação (somente leitura)

```sql
BEGIN TRANSACTION READ ONLY;
SET LOCAL statement_timeout = '15s';
SELECT
  (SELECT count(*) FROM supabase_migrations.schema_migrations
     WHERE version IN ('20261201120000','20261201120100','20261201120200','20261201120300','20261201120400','20261201120500')) AS iter002_aplicadas_esperado_6,
  (SELECT count(*) FROM public.profiles WHERE ai_quota_reset_date IS NULL) AS perfis_reset_nulo_esperado_0,
  (SELECT count(*) FROM public.profiles WHERE ai_quota_used < 0) AS contador_negativo_esperado_0,
  (SELECT pg_get_expr(d.adbin, d.adrelid) LIKE '%30 days%' FROM pg_attrdef d JOIN pg_attribute a
     ON a.attrelid = d.adrelid AND a.attnum = d.adnum
     WHERE d.adrelid = 'public.profiles'::regclass AND a.attname = 'ai_quota_reset_date') AS default_reset_ok,
  (SELECT pg_get_constraintdef(oid) LIKE '%aguardando_revisao%' FROM pg_constraint
     WHERE conname = 'laudos_pdf_status_check' AND conrelid = 'public.laudos_pdf'::regclass) AS check_status_ok,
  (pg_catalog.to_regprocedure('public.recover_expired_laudo_claims(integer)') IS NOT NULL
   AND pg_catalog.to_regprocedure('public.recover_expired_laudo_claims()') IS NULL) AS reaper_nova_assinatura,
  (pg_catalog.to_regprocedure('public.confirm_laudo_ia_review(uuid,uuid,uuid,jsonb,jsonb)') IS NOT NULL
   AND pg_catalog.to_regprocedure('public.save_local_laudo_result(uuid,uuid,uuid,uuid,jsonb)') IS NOT NULL
   AND pg_catalog.to_regprocedure('public.create_manual_lab_exam(uuid,uuid,uuid,uuid,jsonb,text)') IS NOT NULL
   AND pg_catalog.to_regprocedure('public.reject_laudo_ia_review(uuid,uuid,uuid)') IS NOT NULL) AS rpcs_novas_existem,
  (SELECT relrowsecurity AND relforcerowsecurity FROM pg_class
     WHERE oid = 'private.lab_result_submissions'::regclass) AS submissions_force_rls,
  (SELECT count(*) FROM private.laudo_ia_claims WHERE quota_state = 'reserved'
     AND state IN ('processing','retryable_error') AND quota_cycle_seq IS NULL) AS claims_abertos_sem_ciclo_esperado_0,
  (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     CROSS JOIN (VALUES ('anon'), ('authenticated')) r(rolname)
     WHERE n.nspname IN ('public','private')
       AND p.proname IN ('claim_laudo_ia','refund_laudo_ia','finalize_laudo_ia','recover_expired_laudo_claims',
                         'confirm_laudo_ia_review','save_local_laudo_result','create_manual_lab_exam',
                         'release_laudo_ia_reservation','clinical_actor_role',
                         'reject_laudo_ia_review','validate_reviewed_laudo_result')
       AND has_function_privilege(r.rolname, p.oid, 'EXECUTE')) AS execute_indevido_esperado_0,
  (SELECT count(*) FROM private.laudo_ia_claims WHERE quota_state = 'reserved'
     AND ((state = 'processing' AND lease_expires_at <= now())
       OR (state = 'retryable_error' AND updated_at <= now() - interval '15 minutes'))) AS claims_vencidos_esperado_0_apos_cron,
  (SELECT count(*) FROM public.laudos_pdf l WHERE l.status = 'processando' AND l.updated_at <= now() - interval '15 minutes'
     AND NOT EXISTS (SELECT 1 FROM private.laudo_ia_claims c WHERE c.laudo_id = l.id
       AND c.state IN ('processing','retryable_error') AND c.quota_state = 'reserved')) AS prod1_preso_esperado_0_apos_cron,
  (SELECT count(*) FROM private.laudo_ia_claim_events WHERE event_code = 'recovery_failed'
     AND created_at > now() - interval '24 hours') AS falhas_reaper_24h_esperado_0,
  (SELECT count(*) FROM public.laudos_pdf WHERE status = 'aguardando_revisao') AS laudos_em_revisao_info,
  (SELECT count(*) FROM public.laudos_pdf WHERE status = 'concluido' AND origem_resultado = 'pdf_ia' AND reviewed_at IS NULL) AS laudos_ia_concluidos_sem_revisao_d7_info;
ROLLBACK;
```

| Coluna | Quando | Esperado |
|---|---|---|
| `iter002_aplicadas_esperado_6` | logo após | `6` |
| `perfis_reset_nulo_esperado_0`, `contador_negativo_esperado_0` | logo após | `0` |
| `default_reset_ok`, `check_status_ok`, `reaper_nova_assinatura`, `rpcs_novas_existem`, `submissions_force_rls` | logo após | `true` |
| `execute_indevido_esperado_0` | logo após | `0` (nenhuma função executável por `anon`/`authenticated`) |
| `claims_abertos_sem_ciclo_esperado_0` | logo após | `0` |
| `claims_vencidos_esperado_0_apos_cron` | após o cron | `0` |
| `prod1_preso_esperado_0_apos_cron` | após o cron | `0` (o laudo de PROD-1 voltou a `erro`, reenviável, sem mexer em cota) |
| `falhas_reaper_24h_esperado_0` | após o cron | `0`; se > 0, abra incidente (o claim com falha é retentado a cada 60 min) |
| `laudos_em_revisao_info`, `laudos_ia_concluidos_sem_revisao_d7_info` | qualquer momento | informativos |

A resposta da rota de cron (contagens `recovered`, `failed`, `orphans_released`) deve bater com a tabela: na primeira execução, `orphans_released = 1` (PROD-1), salvo se o laudo já tiver sido reenviado.

Cole as saídas (pré e pós, só contagens) em `docs/STATUS.md`. Só lá P0-3, P0-4, P0-5 e PROD-1 podem ser marcados como encerrados.

## 4. Rollback

Preferência: **forward-fix** (migration nova corrigindo), pelo fluxo normal de story. Reverter também exige confirmação do dono.

**SQL pronto:** `docs/runbooks/iter-002-rollback.sql`. O arquivo restaura, copiando sem alteração das migrations anteriores, `claim`/`refund` (`20261118120000:753-1434`), `finalize` (`20260718110000:671-846`) e o reaper antigo (`20260830000000:682-747`), e remove as funções novas da ITER-002. Tem uma guarda que aborta se houver laudo em `aguardando_revisao`. **Testado localmente:** aplicado sobre o replay completo, os pgTAP estruturais anteriores à ITER-002 (`laudo_transaction`, `production_safety`, `sprint0_security_forward`, `laudo_reservation`) passaram sem falha.

Procedimento: (1) volte Edge Function e app para as versões anteriores; (2) resolva no app os laudos em `aguardando_revisao` (confirmar ou rejeitar); (3) aplique o SQL como **migration nova**, registrada no manifesto, pelo fluxo normal.

| Migration | Reversível? | O que acontece no rollback |
|---|---|---|
| 6 `…120500` | Funções: sim (no SQL pronto) | `reject`/`validate` removidas; `claim` volta à versão antiga. Colunas `ai_quota_cycle_seq`/`quota_cycle_seq` e o FORCE RLS ficam (inofensivos). |
| 5 `…120400` | Sim | Coberto pela restauração do reaper antigo. |
| 4 `…120300` | Sim | RPCs removidas; `lab_result_submissions` fica (sem `DROP TABLE`). |
| 3 `…120200` | Parcial | Funções antigas restauradas. **Não revertido:** cotas já devolvidas pelo reaper/refund, laudos que o reaper devolveu a `erro`, claims encerrados. |
| 2 `…120100` (backfill) | **Não**, por desenho | Voltar `ai_quota_reset_date` a nulo reintroduz o P0-5. Nenhum contador foi alterado pelo backfill; não há cota a restituir. |
| 1 `…120000` (schema) | **Não** (fica) | Default, colunas, CHECKs ampliadas e tabela nova continuam; são compatíveis com o código antigo. Laudos já revisados mantêm `resultado_ia` com a chave `unidades`. Remover coluna/tabela exige aprovação do dono. |

## 5. Passo opcional destrutivo (D4) — NÃO executar sem confirmação do dono

A decisão D4 (`docs/architecture/ADR-005-exam-result-items-destino.md`) é **parar de escrever** em `exam_result_items`, sem remover nada. A remoção física da tabela e de `populate_exam_result_items` é opcional, fica para story própria e só acontece com confirmação explícita do dono, seguindo a seção 4 do ADR-005 (conferência somente leitura, `pg_dump` da tabela fora do Supabase, migration nova, rollback pelo dump).

## 6. O que este runbook não faz

- Não reclassifica laudos de IA já `concluido` (D7, pendente do dono).
- Não chama o reaper manualmente nem corrige laudo à mão: a recuperação de PROD-1 acontece pela rota de cron já implantada.
- Não contém credenciais nem consultas que devolvam dado pessoal.
