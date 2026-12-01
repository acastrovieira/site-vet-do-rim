# Runbook ITER-002 — Aplicação em produção do fluxo de laudo por IA (parte de banco)

**Story:** `docs/stories/ITER-002.fluxo-laudo-ia.md` (AC16)
**Para quem:** @devops (Gage), com o dono acompanhando.
**Escrito por:** @data-engineer (Dara), 2026-12-01. A parte de Edge Function e cron está marcada para o @dev completar.

> **Pré-condição absoluta:** a story está `Done` (QA gate registrado) **e** o dono confirmou explicitamente a janela de aplicação. Sem isso, nada deste runbook é executado. Nenhum agente recebe credenciais de produção; quem aplica é o @devops com o acesso do dono.

## 0. O que muda no banco

| Ordem | Migration | O que faz | Escreve dados? |
|---|---|---|---|
| 1 | `20261201120000_iter002_laudo_ia_schema.sql` | Novo status `aguardando_revisao`; colunas `reviewed_at`, `reviewed_by`, `resultado_ia_original` em `laudos_pdf`; ciclo de cota no claim; evento `recovery_failed`; default de `ai_quota_reset_date`; tabela privada `lab_result_submissions` | Não (só DDL) |
| 2 | `20261201120100_iter002_quota_reset_backfill.sql` | Preenche `ai_quota_reset_date` dos perfis com valor nulo (`now() + 30 dias`), sem tocar em `ai_quota_used`; carimba o ciclo em claims abertos | **Sim** (`profiles`, `laudo_ia_claims`) |
| 3 | `20261201120200_iter002_laudo_ia_claim_lifecycle.sql` | Nova versão de `claim_laudo_ia`, `refund_laudo_ia`, `finalize_laudo_ia`; helper interno de devolução de cota; reaper `recover_expired_laudo_claims(p_limit)` | Não |
| 4 | `20261201120300_iter002_review_and_transactional_results.sql` | RPCs `confirm_laudo_ia_review`, `save_local_laudo_result`, `create_manual_lab_exam` (+ wrappers `public`) | Não |
| 5 | `20261201120400_iter002_reaper_lint_fix.sql` | Ajuste sem efeito de comportamento no reaper (aviso do `db lint`) | Não |

Nenhuma migration contém `DROP TABLE`, `TRUNCATE` ou remoção de coluna. Há `DROP FUNCTION` apenas da assinatura antiga sem argumentos de `recover_expired_laudo_claims()` (o tipo de retorno mudou; nada a chamava).

**Locks:** a migration 1 recria o CHECK de `laudos_pdf.status` e adiciona CHECKs em tabelas privadas pequenas; isso pede `ACCESS EXCLUSIVE` por um instante e valida a tabela (poucas linhas em produção). Rode fora de horário de uso.

## 1. Pré-checagens (somente leitura)

1. Rode o pacote de conferência da ITER-000 (`web/scripts/staging-audit/sql/06`, `07` e `08`), pelo procedimento de `docs/runbooks/iter-000-conferencia-producao.md`. Compare com `docs/STATUS.md`: nada pode ter mudado de forma inesperada desde P-04, P-05 e P-06.
2. No SQL Editor de **produção**, rode a consulta abaixo. Ela abre transação somente leitura, devolve uma linha com **contagens e booleanos** e nenhum dado identificável.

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
  (pg_catalog.to_regclass('private.lab_result_submissions') IS NOT NULL) AS tabela_submissions_ja_existe;
ROLLBACK;
```

**Valores esperados para seguir:**

| Coluna | Esperado | Se não for |
|---|---|---|
| `ultima_migration` | `20261119120000` | Pare: produção não está no estado que o repositório supõe |
| `iter002_ja_aplicadas` | `0` | Pare e investigue (aplicação parcial anterior) |
| `perfis_reset_nulo` | igual a `perfis_total` (hoje 10 de 10, P-04) | Anote; o backfill só toca os nulos |
| `perfis_cota_esgotada` | `0` | Se > 0, avise o dono: esses perfis continuam esgotados até 30 dias após a aplicação (o backfill não zera contador) |
| `perfis_contador_negativo` | `0` | Pare |
| `claims_abertos`, `claims_lease_vencida`, `claims_retryable` | `0` (P-06) | Anote; o reaper os tratará após o deploy do cron |
| `laudos_processando_sem_claim` / `prod1_ociosos_15min` | `1` / `1` (PROD-1) | Anote o valor; é o que a verificação pós-aplicação acompanha |
| `laudos_status_fora_do_check` | `0` | Pare: o novo CHECK falharia |
| `laudos_ia_concluidos_d7` | `1` (P-05) | Informativo (D7, pendente do dono; não é alterado) |
| `tabela_submissions_ja_existe` | `false` | Pare e investigue |

3. Backup: confirme que o backup diário do Supabase do dia existe (Dashboard → Database → Backups). Para o backfill, registre também o resultado da consulta acima (é o estado anterior em contagens). **Não** crie tabelas de backup no banco.

## 2. Ordem de aplicação

1. **Migrations** (todas as 5, na ordem da tabela), pelo fluxo usual do @devops: `supabase db push` apontando para o projeto de produção, a partir do commit aprovado. Confira antes, com `supabase migration list`, que só essas 5 aparecem como pendentes.
2. **Verificação pós-migration** (seção 3, itens marcados "logo após").
3. **[@dev completa: deploy da Edge Function `parse-laudo` (D1 chave por requisição + reaproveitamento, D2 orçamento ≤ 120 s, AC9), variável `CRON_SECRET` no Vercel e cron do Vercel da rota de recuperação de claims (AC3); deploy do app com a tela de revisão (AC11), as rotas `results-local`/`exames-manuais` usando as RPCs novas (AC12) e sem chamadas a `populate_exam_result_items` (D4)]**
4. **Verificação após a primeira execução do cron** (seção 3, itens marcados "após o cron").

**Janela de compatibilidade.** Entre o passo 1 e o deploy do app, a Edge Function antiga continua funcionando contra o banco novo (assinaturas iguais), mas laudos lidos pela IA passam a ficar em `aguardando_revisao` e só aparecem na evolução depois da confirmação, que exige a tela nova. Faça os passos 1 a 3 na mesma janela; se houver atraso no deploy do app, avise os usuários de que laudos novos ficarão "aguardando revisão". As rotas antigas de `results-local` e lançamento manual continuam funcionando (gravam direto, como hoje) até o deploy do app.

**Atenção ao pacote de conferência:** depois da aplicação, a linha `P-06.6` de `web/scripts/staging-audit/sql/07-producao-laudos-cota.sql` procura a assinatura antiga `recover_expired_laudo_claims()` e passará a mostrar a função como ausente. O esperado agora é `recover_expired_laudo_claims(integer)`; use o item `reaper_nova_assinatura` abaixo até o @dev atualizar o script.

## 3. Verificação pós-aplicação (somente leitura)

```sql
BEGIN TRANSACTION READ ONLY;
SET LOCAL statement_timeout = '15s';
SELECT
  (SELECT count(*) FROM supabase_migrations.schema_migrations
     WHERE version IN ('20261201120000','20261201120100','20261201120200','20261201120300','20261201120400')) AS iter002_aplicadas_esperado_5,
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
   AND pg_catalog.to_regprocedure('public.create_manual_lab_exam(uuid,uuid,uuid,uuid,jsonb,text)') IS NOT NULL) AS rpcs_novas_existem,
  (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     CROSS JOIN (VALUES ('anon'), ('authenticated')) r(rolname)
     WHERE n.nspname IN ('public','private')
       AND p.proname IN ('claim_laudo_ia','refund_laudo_ia','finalize_laudo_ia','recover_expired_laudo_claims',
                         'confirm_laudo_ia_review','save_local_laudo_result','create_manual_lab_exam',
                         'release_laudo_ia_reservation','clinical_actor_role')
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
| `iter002_aplicadas_esperado_5` | logo após | `5` |
| `perfis_reset_nulo_esperado_0` | logo após | `0` |
| `contador_negativo_esperado_0` | logo após | `0` |
| `default_reset_ok`, `check_status_ok`, `reaper_nova_assinatura`, `rpcs_novas_existem` | logo após | `true` |
| `execute_indevido_esperado_0` | logo após | `0` (nenhuma função executável por `anon`/`authenticated`) |
| `claims_vencidos_esperado_0_apos_cron` | após o cron | `0` |
| `prod1_preso_esperado_0_apos_cron` | após o cron | `0` (o laudo de PROD-1 voltou a `erro`, reenviável, sem mexer em cota) |
| `falhas_reaper_24h_esperado_0` | após o cron | `0`; se > 0, abra incidente (o claim com falha é repetido a cada 60 min) |
| `laudos_em_revisao_info`, `laudos_ia_concluidos_sem_revisao_d7_info` | qualquer momento | informativos |

A resposta da rota de cron (contagens `recovered`, `failed`, `orphans_released`) deve ser coerente com a tabela: na primeira execução, `orphans_released = 1` (PROD-1), salvo se o laudo já tiver sido reenviado.

Cole as duas saídas (pré e pós) em `docs/STATUS.md` (só contagens). Só lá P0-3, P0-4, P0-5 e PROD-1 podem ser marcados como encerrados.

## 4. Rollback por migration

Preferência: **forward-fix** (migration nova corrigindo), pelo fluxo normal de story. As reversões abaixo existem para incidente grave e também exigem confirmação do dono.

| Migration | Reversível? | Como |
|---|---|---|
| 5 `…120400` | Sim, sem efeito | Não é preciso reverter (comportamento idêntico ao da 3). |
| 4 `…120300` | Sim | Primeiro volte o app para a versão anterior (rotas antigas). Depois, migration nova com `DROP FUNCTION` de `public/private.confirm_laudo_ia_review`, `save_local_laudo_result`, `create_manual_lab_exam` e `private.clinical_actor_role`. A tabela `lab_result_submissions` fica (sem `DROP TABLE`); é inofensiva. |
| 3 `…120200` | Parcial | Migration nova com o corpo antigo, copiado sem alteração, de `private.refund_laudo_ia` e `private.claim_laudo_ia` (`20261118120000_security_audit_total_hardening.sql`, a partir das linhas 753 e 971, respectivamente) e de `private.finalize_laudo_ia` (`20260718110000_laudo_claim_finalize_refund.sql:671`); `DROP FUNCTION public/private.recover_expired_laudo_claims(integer)` e recriação da versão sem argumentos de `20260830000000_…sql:682-747`. **Não reversível:** laudos já em `aguardando_revisao` continuam nesse status (a versão antiga do claim os trata como `already_processing`; precisam da tela de revisão ou de story própria); claims já encerrados pelo reaper e cotas já devolvidas não "voltam". Volte também a Edge Function antiga **antes**. |
| 2 `…120100` (backfill) | **Não** (por desenho) | Voltar `ai_quota_reset_date` a nulo reintroduziria o P0-5. O estado anterior está registrado em contagens na pré-checagem. Nenhum contador foi alterado pelo backfill, então não há cota a restituir. |
| 1 `…120000` (schema) | Parcial | O default de `ai_quota_reset_date` pode ser removido (`ALTER COLUMN … DROP DEFAULT`). O CHECK de status só volta à lista antiga se não houver laudo em `aguardando_revisao`; o CHECK de eventos só volta se não houver evento `recovery_failed`. Colunas e tabela novas **não** são removidas (remoção de coluna/tabela exige aprovação do dono). |

## 5. Passo opcional destrutivo (D4) — NÃO executar sem confirmação do dono

A decisão D4 (`docs/architecture/ADR-005-exam-result-items-destino.md`) é **parar de escrever** em `exam_result_items`, sem remover nada. A remoção física da tabela e de `populate_exam_result_items` é opcional, fica para story própria e só acontece com confirmação explícita do dono, seguindo a seção 4 do ADR-005 (conferência somente leitura, `pg_dump` da tabela fora do Supabase, migration nova, rollback pelo dump).

## 6. O que este runbook não faz

- Não reclassifica laudos de IA já `concluido` (D7, pendente do dono).
- Não chama o reaper manualmente nem corrige dado de laudo à mão: a recuperação de PROD-1 acontece pela rota de cron já implantada.
- Não contém credenciais nem consultas que devolvam dado pessoal.
