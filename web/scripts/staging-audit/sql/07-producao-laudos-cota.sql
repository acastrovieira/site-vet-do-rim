-- ITER-000 / AC1 (c)(d) - Conferencia de producao: cota mensal de IA (P0-5),
-- laudos presos e claims de IA com lease vencida (P0-4).
--
-- Somente contagens agregadas. Nenhuma coluna identificavel (id, nome, e-mail,
-- storage_path, resultado_ia, erro_ia) e devolvida.
--
-- As contagens usam leitura dinamica protegida (query_to_xml) apenas com
-- SELECT count(*): se uma tabela/coluna nao existir em producao, a linha
-- mostra "indisponivel" em vez de derrubar a consulta inteira.
--
-- O SQL Editor do Supabase mostra apenas o resultado do ULTIMO comando. Para
-- ver a tabela, destaque somente o bloco entre os marcadores
-- ">>> SELECIONE DAQUI" e "<<< ATE AQUI" e use "Run selected".
-- Saida: (check_id, verificacao, resultado, esperado, status)
-- status: OK | ATENCAO | FALHA | INFO
-- Runbook: docs/runbooks/iter-000-conferencia-producao.md
BEGIN TRANSACTION READ ONLY;
SET LOCAL statement_timeout = '15s';
SET LOCAL lock_timeout = '3s';

-- >>> SELECIONE DAQUI
WITH ctx AS (
  SELECT
    COALESCE((
      SELECT r.rolbypassrls OR r.rolsuper
      FROM pg_catalog.pg_roles AS r
      WHERE r.rolname = current_user
    ), false) AS bypass_rls,
    -- profiles: tabela legivel e as 3 colunas de cota presentes
    pg_catalog.to_regclass('public.profiles') IS NOT NULL
      AND pg_catalog.has_table_privilege(pg_catalog.to_regclass('public.profiles'), 'SELECT') IS TRUE
      AND (
        SELECT count(*)
        FROM pg_catalog.pg_attribute AS a
        WHERE a.attrelid = pg_catalog.to_regclass('public.profiles')
          AND a.attname IN ('ai_quota_used', 'ai_quota_limit', 'ai_quota_reset_date', 'role')
          AND NOT a.attisdropped
      ) = 4 AS profiles_ok,
    -- laudos_pdf: tabela legivel e as colunas usadas presentes
    pg_catalog.to_regclass('public.laudos_pdf') IS NOT NULL
      AND pg_catalog.has_table_privilege(pg_catalog.to_regclass('public.laudos_pdf'), 'SELECT') IS TRUE
      AND (
        SELECT count(*)
        FROM pg_catalog.pg_attribute AS a
        WHERE a.attrelid = pg_catalog.to_regclass('public.laudos_pdf')
          AND a.attname IN ('status', 'updated_at')
          AND NOT a.attisdropped
      ) = 2 AS laudos_ok,
    pg_catalog.to_regclass('private.laudo_ia_claims') IS NOT NULL
      AND pg_catalog.has_schema_privilege(pg_catalog.to_regnamespace('private'), 'USAGE') IS TRUE
      AND pg_catalog.has_table_privilege(pg_catalog.to_regclass('private.laudo_ia_claims'), 'SELECT') IS TRUE
      AND (
        SELECT count(*)
        FROM pg_catalog.pg_attribute AS a
        WHERE a.attrelid = pg_catalog.to_regclass('private.laudo_ia_claims')
          AND a.attname IN ('state', 'quota_state', 'lease_expires_at', 'updated_at')
          AND NOT a.attisdropped
      ) = 4 AS claims_ok,
    pg_catalog.to_regclass('cron.job') IS NOT NULL
      AND pg_catalog.has_schema_privilege(pg_catalog.to_regnamespace('cron'), 'USAGE') IS TRUE
      AND pg_catalog.has_table_privilege(pg_catalog.to_regclass('cron.job'), 'SELECT') IS TRUE
      AS cron_ok
),
raw AS (
  SELECT
    pg_catalog.query_to_xml(
      CASE WHEN ctx.profiles_ok THEN
        'SELECT count(*) AS total,'
        || ' count(*) FILTER (WHERE role IN (''vet'', ''admin'')) AS total_vet_admin,'
        || ' count(*) FILTER (WHERE ai_quota_reset_date IS NULL) AS reset_nulo,'
        || ' count(*) FILTER (WHERE ai_quota_reset_date IS NULL AND role IN (''vet'', ''admin'')) AS reset_nulo_vet_admin,'
        || ' count(*) FILTER (WHERE ai_quota_used IS NULL OR ai_quota_limit IS NULL) AS cota_nao_configurada,'
        || ' count(*) FILTER (WHERE ai_quota_used >= ai_quota_limit) AS cota_esgotada,'
        || ' count(*) FILTER (WHERE ai_quota_used >= ai_quota_limit AND ai_quota_reset_date IS NULL) AS esgotada_sem_reset,'
        || ' count(*) FILTER (WHERE ai_quota_reset_date <= now()) AS ciclo_vencido'
        || ' FROM public.profiles'
      ELSE 'SELECT NULL::bigint AS total' END,
      false, true, ''
    ) AS profiles_x,
    pg_catalog.query_to_xml(
      CASE WHEN ctx.laudos_ok THEN
        'SELECT count(*) AS total,'
        || ' count(*) FILTER (WHERE status = ''pendente'') AS pendente,'
        || ' count(*) FILTER (WHERE status = ''processando'') AS processando,'
        || ' count(*) FILTER (WHERE status = ''aguardando_revisao'') AS aguardando_revisao,'
        || ' count(*) FILTER (WHERE status = ''concluido'') AS concluido,'
        || ' count(*) FILTER (WHERE status = ''erro'') AS erro,'
        || ' count(*) FILTER (WHERE status = ''abandonado'') AS abandonado,'
        || ' count(*) FILTER (WHERE status IS NULL OR status NOT IN (''pendente'', ''processando'', ''aguardando_revisao'', ''concluido'', ''erro'', ''abandonado'')) AS outros,'
        || ' count(*) FILTER (WHERE status = ''processando'' AND updated_at < now() - interval ''30 minutes'') AS processando_parado'
        || ' FROM public.laudos_pdf'
      ELSE 'SELECT NULL::bigint AS total' END,
      false, true, ''
    ) AS laudos_x,
    pg_catalog.query_to_xml(
      CASE WHEN ctx.claims_ok THEN
        'SELECT count(*) AS total,'
        || ' count(*) FILTER (WHERE state = ''processing'') AS processing,'
        || ' count(*) FILTER (WHERE state = ''retryable_error'') AS retryable_error,'
        || ' count(*) FILTER (WHERE state = ''completed'') AS completed,'
        || ' count(*) FILTER (WHERE state = ''terminal_error'') AS terminal_error,'
        || ' count(*) FILTER (WHERE quota_state = ''reserved'') AS q_reserved,'
        || ' count(*) FILTER (WHERE quota_state = ''consumed'') AS q_consumed,'
        || ' count(*) FILTER (WHERE quota_state = ''refunded'') AS q_refunded,'
        || ' count(*) FILTER (WHERE state = ''processing'' AND quota_state = ''reserved'' AND lease_expires_at < now()) AS processing_vencido,'
        || ' count(*) FILTER (WHERE state = ''retryable_error'' AND quota_state = ''reserved'' AND lease_expires_at < now()) AS retryable_vencido,'
        || ' count(*) FILTER (WHERE state = ''retryable_error'' AND quota_state = ''reserved'' AND lease_expires_at IS NULL) AS retryable_sem_lease,'
        || ' COALESCE(floor(extract(epoch FROM now() - min(updated_at) FILTER (WHERE quota_state = ''reserved'')) / 3600), 0)::bigint AS horas_reserva_mais_antiga'
        || ' FROM private.laudo_ia_claims'
      ELSE 'SELECT NULL::bigint AS total' END,
      false, true, ''
    ) AS claims_x,
    pg_catalog.query_to_xml(
      CASE WHEN ctx.cron_ok THEN
        'SELECT count(*) AS n FROM cron.job WHERE command ILIKE ''%recover_expired_laudo_claims%'''
      ELSE 'SELECT NULL::bigint AS n' END,
      false, true, ''
    ) AS cron_x
  FROM ctx
),
v AS (
  SELECT
    (pg_catalog.xpath('/row/total/text()', profiles_x))[1]::text AS p_total,
    (pg_catalog.xpath('/row/total_vet_admin/text()', profiles_x))[1]::text AS p_total_vet_admin,
    (pg_catalog.xpath('/row/reset_nulo/text()', profiles_x))[1]::text AS p_reset_nulo,
    (pg_catalog.xpath('/row/reset_nulo_vet_admin/text()', profiles_x))[1]::text AS p_reset_nulo_vet_admin,
    (pg_catalog.xpath('/row/cota_nao_configurada/text()', profiles_x))[1]::text AS p_cota_nao_configurada,
    (pg_catalog.xpath('/row/cota_esgotada/text()', profiles_x))[1]::text AS p_cota_esgotada,
    (pg_catalog.xpath('/row/esgotada_sem_reset/text()', profiles_x))[1]::text AS p_esgotada_sem_reset,
    (pg_catalog.xpath('/row/ciclo_vencido/text()', profiles_x))[1]::text AS p_ciclo_vencido,
    (pg_catalog.xpath('/row/total/text()', laudos_x))[1]::text AS l_total,
    (pg_catalog.xpath('/row/pendente/text()', laudos_x))[1]::text AS l_pendente,
    (pg_catalog.xpath('/row/processando/text()', laudos_x))[1]::text AS l_processando,
    (pg_catalog.xpath('/row/concluido/text()', laudos_x))[1]::text AS l_concluido,
    (pg_catalog.xpath('/row/erro/text()', laudos_x))[1]::text AS l_erro,
    (pg_catalog.xpath('/row/abandonado/text()', laudos_x))[1]::text AS l_abandonado,
    (pg_catalog.xpath('/row/outros/text()', laudos_x))[1]::text AS l_outros,
    (pg_catalog.xpath('/row/aguardando_revisao/text()', laudos_x))[1]::text AS l_aguardando_revisao,
    (pg_catalog.xpath('/row/processando_parado/text()', laudos_x))[1]::text AS l_processando_parado,
    (pg_catalog.xpath('/row/total/text()', claims_x))[1]::text AS c_total,
    (pg_catalog.xpath('/row/processing/text()', claims_x))[1]::text AS c_processing,
    (pg_catalog.xpath('/row/retryable_error/text()', claims_x))[1]::text AS c_retryable_error,
    (pg_catalog.xpath('/row/completed/text()', claims_x))[1]::text AS c_completed,
    (pg_catalog.xpath('/row/terminal_error/text()', claims_x))[1]::text AS c_terminal_error,
    (pg_catalog.xpath('/row/q_reserved/text()', claims_x))[1]::text AS c_q_reserved,
    (pg_catalog.xpath('/row/q_consumed/text()', claims_x))[1]::text AS c_q_consumed,
    (pg_catalog.xpath('/row/q_refunded/text()', claims_x))[1]::text AS c_q_refunded,
    (pg_catalog.xpath('/row/processing_vencido/text()', claims_x))[1]::text AS c_processing_vencido,
    (pg_catalog.xpath('/row/retryable_vencido/text()', claims_x))[1]::text AS c_retryable_vencido,
    (pg_catalog.xpath('/row/retryable_sem_lease/text()', claims_x))[1]::text AS c_retryable_sem_lease,
    (pg_catalog.xpath('/row/horas_reserva_mais_antiga/text()', claims_x))[1]::text AS c_horas_reserva,
    (pg_catalog.xpath('/row/n/text()', cron_x))[1]::text AS cron_jobs
  FROM raw
),
resultados AS (
  SELECT 0 AS ordem, 'P-04.0'::text AS check_id,
    'contexto: o papel atual enxerga todas as linhas (ignora RLS); senao as contagens saem zeradas'::text AS verificacao,
    ctx.bypass_rls::text AS resultado, 'true'::text AS esperado,
    CASE WHEN ctx.bypass_rls THEN 'OK' ELSE 'FALHA' END AS status
  FROM ctx

  UNION ALL
  SELECT 1, 'P-04.1', 'perfis (total | vet/admin)',
    COALESCE(v.p_total || ' | ' || v.p_total_vet_admin, 'indisponivel'),
    'informativo', CASE WHEN v.p_total IS NULL THEN 'FALHA' ELSE 'INFO' END
  FROM v

  UNION ALL
  SELECT 2, 'P-04.2', 'perfis com ai_quota_reset_date nulo (todos | vet/admin) - P0-5',
    COALESCE(v.p_reset_nulo || ' | ' || v.p_reset_nulo_vet_admin, 'indisponivel'),
    '0 | 0',
    CASE WHEN v.p_reset_nulo IS NULL THEN 'FALHA' WHEN v.p_reset_nulo::bigint = 0 THEN 'OK' ELSE 'ATENCAO' END
  FROM v

  UNION ALL
  SELECT 3, 'P-04.3', 'perfis com ai_quota_used >= ai_quota_limit (cota esgotada)',
    COALESCE(v.p_cota_esgotada, 'indisponivel'),
    'informativo',
    CASE WHEN v.p_cota_esgotada IS NULL THEN 'FALHA' WHEN v.p_cota_esgotada::bigint = 0 THEN 'OK' ELSE 'INFO' END
  FROM v

  UNION ALL
  SELECT 4, 'P-04.4', 'perfis com cota esgotada E reset nulo (bloqueio permanente)',
    COALESCE(v.p_esgotada_sem_reset, 'indisponivel'),
    '0',
    CASE WHEN v.p_esgotada_sem_reset IS NULL THEN 'FALHA' WHEN v.p_esgotada_sem_reset::bigint = 0 THEN 'OK' ELSE 'ATENCAO' END
  FROM v

  UNION ALL
  SELECT 5, 'P-04.5', 'perfis com ai_quota_used ou ai_quota_limit nulo (quota_not_configured)',
    COALESCE(v.p_cota_nao_configurada, 'indisponivel'),
    '0',
    CASE WHEN v.p_cota_nao_configurada IS NULL THEN 'FALHA' WHEN v.p_cota_nao_configurada::bigint = 0 THEN 'OK' ELSE 'ATENCAO' END
  FROM v

  UNION ALL
  SELECT 6, 'P-04.6', 'perfis com ciclo vencido (reset_date <= agora; zera no proximo uso)',
    COALESCE(v.p_ciclo_vencido, 'indisponivel'),
    'informativo', CASE WHEN v.p_ciclo_vencido IS NULL THEN 'FALHA' ELSE 'INFO' END
  FROM v

  UNION ALL
  SELECT 10, 'P-05.1', 'laudos_pdf por status: total | pendente | processando | concluido | erro | abandonado | outros | aguardando_revisao (ITER-002)',
    COALESCE(v.l_total || ' | ' || v.l_pendente || ' | ' || v.l_processando || ' | ' || v.l_concluido
      || ' | ' || v.l_erro || ' | ' || v.l_abandonado || ' | ' || v.l_outros
      || ' | ' || COALESCE(v.l_aguardando_revisao, '0'), 'indisponivel'),
    'outros = 0',
    CASE WHEN v.l_total IS NULL THEN 'FALHA' WHEN v.l_outros::bigint = 0 THEN 'INFO' ELSE 'ATENCAO' END
  FROM v

  UNION ALL
  SELECT 11, 'P-05.2', 'laudos em processando sem atualizacao ha mais de 30 min (presos)',
    COALESCE(v.l_processando_parado, 'indisponivel'),
    '0',
    CASE WHEN v.l_processando_parado IS NULL THEN 'FALHA' WHEN v.l_processando_parado::bigint = 0 THEN 'OK' ELSE 'ATENCAO' END
  FROM v

  UNION ALL
  SELECT 12, 'P-05.3', 'laudos em erro',
    COALESCE(v.l_erro, 'indisponivel'),
    'informativo', CASE WHEN v.l_erro IS NULL THEN 'FALHA' ELSE 'INFO' END
  FROM v

  UNION ALL
  SELECT 20, 'P-06.1', 'claims por state: total | processing | retryable_error | completed | terminal_error',
    COALESCE(v.c_total || ' | ' || v.c_processing || ' | ' || v.c_retryable_error || ' | '
      || v.c_completed || ' | ' || v.c_terminal_error, 'indisponivel'),
    'informativo', CASE WHEN v.c_total IS NULL THEN 'FALHA' ELSE 'INFO' END
  FROM v

  UNION ALL
  SELECT 21, 'P-06.2', 'claims por quota_state: reserved | consumed | refunded',
    COALESCE(v.c_q_reserved || ' | ' || v.c_q_consumed || ' | ' || v.c_q_refunded, 'indisponivel'),
    'informativo', CASE WHEN v.c_total IS NULL THEN 'FALHA' ELSE 'INFO' END
  FROM v

  UNION ALL
  SELECT 22, 'P-06.3', 'claims processing + reserved com lease vencida (cota presa) - P0-4',
    COALESCE(v.c_processing_vencido, 'indisponivel'),
    '0',
    CASE WHEN v.c_processing_vencido IS NULL THEN 'FALHA' WHEN v.c_processing_vencido::bigint = 0 THEN 'OK' ELSE 'ATENCAO' END
  FROM v

  UNION ALL
  SELECT 23, 'P-06.4', 'claims retryable_error + reserved com lease vencida | sem lease',
    COALESCE(v.c_retryable_vencido || ' | ' || v.c_retryable_sem_lease, 'indisponivel'),
    '0 | 0',
    CASE WHEN v.c_retryable_vencido IS NULL THEN 'FALHA'
      WHEN v.c_retryable_vencido::bigint = 0 AND v.c_retryable_sem_lease::bigint = 0 THEN 'OK'
      ELSE 'ATENCAO' END
  FROM v

  UNION ALL
  SELECT 24, 'P-06.5', 'idade (horas) da reserva de cota aberta mais antiga',
    COALESCE(v.c_horas_reserva, 'indisponivel'),
    'perto de 0',
    CASE WHEN v.c_horas_reserva IS NULL THEN 'FALHA' WHEN v.c_horas_reserva::bigint <= 1 THEN 'OK' ELSE 'ATENCAO' END
  FROM v

  UNION ALL
  -- ITER-002: a assinatura passou a ser recover_expired_laudo_claims(integer)
  -- (migration 20261201120200). A antiga, sem argumento, e removida por ela.
  -- Antes da aplicacao da ITER-002 o resultado esperado e ATENCAO (so a
  -- antiga existe); depois, OK.
  SELECT 25, 'P-06.6', 'funcao recover_expired_laudo_claims(integer) existe (private | public) | assinatura antiga () (private | public)',
    (pg_catalog.to_regprocedure('private.recover_expired_laudo_claims(integer)') IS NOT NULL)::text
      || ' | ' || (pg_catalog.to_regprocedure('public.recover_expired_laudo_claims(integer)') IS NOT NULL)::text
      || ' | ' || (pg_catalog.to_regprocedure('private.recover_expired_laudo_claims()') IS NOT NULL)::text
      || ' | ' || (pg_catalog.to_regprocedure('public.recover_expired_laudo_claims()') IS NOT NULL)::text,
    'true | true | false | false',
    CASE WHEN pg_catalog.to_regprocedure('private.recover_expired_laudo_claims(integer)') IS NOT NULL
      AND pg_catalog.to_regprocedure('public.recover_expired_laudo_claims(integer)') IS NOT NULL
      THEN 'OK'
      WHEN pg_catalog.to_regprocedure('private.recover_expired_laudo_claims()') IS NOT NULL
      AND pg_catalog.to_regprocedure('public.recover_expired_laudo_claims()') IS NOT NULL
      THEN 'ATENCAO'
      ELSE 'FALHA' END

  UNION ALL
  SELECT 26, 'P-06.7', 'jobs pg_cron que chamam recover_expired_laudo_claims',
    COALESCE(v.cron_jobs, 'pg_cron ausente ou ilegivel'),
    'informativo (0 confirma P0-4: nada chama a recuperacao)',
    'INFO'
  FROM v
)
SELECT check_id, verificacao, resultado, esperado, status
FROM resultados
ORDER BY ordem;
-- <<< ATE AQUI

ROLLBACK;
