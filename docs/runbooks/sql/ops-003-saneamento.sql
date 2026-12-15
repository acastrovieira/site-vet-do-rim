-- ==========================================================================
-- OPS-003 — Passo 1 (ESCRITA): saneamento do laudo PROD-1 para 'abandonado'
-- Runbook: docs/runbooks/ops-003-saneamento-laudo-prod1.md
--
-- So rode depois dos Passos 0 e 0b conformes e da confirmacao escrita do
-- dono. Uma unica transacao. Qualquer guarda que falhe aborta tudo (nada
-- muda). Nao seleciona nem devolve nenhum dado da linha: so contagens e
-- booleanos; as impressoes digitais (md5) ficam em variaveis e nunca saem.
-- A linha alvo e escolhida pelo predicado do laco 2 do reaper
-- (20261201120400_iter002_reaper_lint_fix.sql:141-156) + violacao da
-- chk_laudos_pdf_canonical_storage_path; nunca por id digitado.
-- A restricao e recriada com a definicao EXATA de
-- 20261118120000_security_audit_total_hardening.sql:157-172 (NOT VALID).
-- ==========================================================================
BEGIN;
SET LOCAL statement_timeout = '15s';
SET LOCAL lock_timeout = '5s';
LOCK TABLE public.laudos_pdf IN ACCESS EXCLUSIVE MODE;
DO $ops003$
DECLARE
  c_md5_repo constant text := '1b92aa304b2ad4c48020686fd581ca9a';
  c_status constant text[] := ARRAY[
    'pendente', 'processando', 'aguardando_revisao', 'concluido', 'erro', 'abandonado'
  ];
  v_md5_antes text;
  v_md5_depois text;
  v_validada boolean;
  v_candidatas integer;
  v_violam integer;
  v_alvo uuid;
  v_afetadas integer;
  v_status_antes jsonb;
  v_status_depois jsonb;
  v_status_esperado jsonb;
  v_total_antes bigint;
  v_total_depois bigint;
  v_cota_antes text;
  v_cota_depois text;
  v_itens_antes bigint;
  v_itens_depois bigint;
  v_claims_antes bigint;
  v_claims_depois bigint;
  v_eventos_antes bigint;
  v_eventos_depois bigint;
  v_pets_antes bigint;
  v_pets_depois bigint;
  v_tutores_antes bigint;
  v_tutores_depois bigint;
  v_fp_alvo_antes text;
  v_fp_alvo_depois text;
  v_fp_resto_antes text;
  v_fp_resto_depois text;
  v_sqlstate text;
  v_restricao text;
BEGIN
  -- 1. A restricao existe, esta NOT VALID e tem a definicao do repositorio.
  SELECT pg_catalog.md5(pg_catalog.pg_get_constraintdef(k.oid)), k.convalidated
    INTO v_md5_antes, v_validada
  FROM pg_catalog.pg_constraint AS k
  WHERE k.conrelid = 'public.laudos_pdf'::regclass
    AND k.conname = 'chk_laudos_pdf_canonical_storage_path'
    AND k.contype = 'c';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'ops003_restricao_ausente: chk_laudos_pdf_canonical_storage_path nao existe; nada foi alterado';
  END IF;
  IF v_md5_antes IS DISTINCT FROM c_md5_repo THEN
    RAISE EXCEPTION 'ops003_restricao_diferente: definicao atual difere do repositorio; nada foi alterado';
  END IF;
  IF v_validada THEN
    RAISE EXCEPTION 'ops003_restricao_validada: a restricao ja esta validada (nenhuma linha a violaria); nada foi alterado';
  END IF;

  -- 2. Candidatas do laco 2 e quantas violam a restricao canonica.
  SELECT
    count(*),
    count(*) FILTER (WHERE (
      (l.origem_resultado = 'manual'
        AND (l.storage_path IS NULL OR l.storage_path LIKE 'manual://%'))
      OR (l.origem_resultado IN ('pdf_ia', 'pdf_local')
        AND l.storage_path = pg_catalog.format('clinics/%s/laudos/%s/original.pdf', l.clinic_id, l.id))
    ) IS FALSE)
    INTO v_candidatas, v_violam
  FROM public.laudos_pdf AS l
  WHERE l.status = 'processando'
    AND l.updated_at <= pg_catalog.now() - interval '15 minutes'
    AND NOT EXISTS (
      SELECT 1 FROM private.laudo_ia_claims AS c
      WHERE c.laudo_id = l.id
        AND c.state IN ('processing', 'retryable_error')
        AND c.quota_state = 'reserved'
    );
  IF v_candidatas <> 1 OR v_violam <> 1 THEN
    RAISE EXCEPTION 'ops003_candidatas: esperado 1 candidata e 1 violando; achado % e %; nada foi alterado',
      v_candidatas, v_violam;
  END IF;

  SELECT l.id INTO v_alvo
  FROM public.laudos_pdf AS l
  WHERE l.status = 'processando'
    AND l.updated_at <= pg_catalog.now() - interval '15 minutes'
    AND l.abandoned_at IS NULL
    AND NOT EXISTS (
      SELECT 1 FROM private.laudo_ia_claims AS c
      WHERE c.laudo_id = l.id
        AND c.state IN ('processing', 'retryable_error')
        AND c.quota_state = 'reserved'
    )
    AND ((l.origem_resultado = 'manual'
           AND (l.storage_path IS NULL OR l.storage_path LIKE 'manual://%'))
         OR (l.origem_resultado IN ('pdf_ia', 'pdf_local')
           AND l.storage_path = pg_catalog.format('clinics/%s/laudos/%s/original.pdf', l.clinic_id, l.id))
        ) IS FALSE;
  IF v_alvo IS NULL THEN
    RAISE EXCEPTION 'ops003_alvo: a candidata ja tem abandoned_at preenchido; nada foi alterado';
  END IF;

  -- 3. Fotografia antes (so numeros e md5 em variavel; nada e impresso).
  SELECT pg_catalog.jsonb_object_agg(s.st, COALESCE(n.qtd, 0))
    INTO v_status_antes
  FROM pg_catalog.unnest(c_status) AS s(st)
  LEFT JOIN (SELECT status, count(*) AS qtd FROM public.laudos_pdf GROUP BY status) AS n
    ON n.status = s.st;
  SELECT count(*) INTO v_total_antes FROM public.laudos_pdf;
  SELECT pg_catalog.md5(COALESCE(pg_catalog.string_agg(p.id::text || ':' || COALESCE(p.ai_quota_used::text, '-'),
                                                       ',' ORDER BY p.id), ''))
    INTO v_cota_antes FROM public.profiles AS p;
  SELECT count(*) INTO v_itens_antes FROM public.exam_result_items;
  SELECT count(*) INTO v_claims_antes FROM private.laudo_ia_claims;
  SELECT count(*) INTO v_eventos_antes FROM private.laudo_ia_claim_events;
  SELECT count(*) INTO v_pets_antes FROM public.pets;
  SELECT count(*) INTO v_tutores_antes FROM public.tutores;
  -- Impressao digital da linha alvo sem as colunas que o saneamento muda
  -- (status, abandoned_at, abandoned_by) e a que o trigger muda (updated_at),
  -- e das demais linhas inteiras.
  SELECT pg_catalog.md5((pg_catalog.to_jsonb(l) - ARRAY['status', 'abandoned_at', 'abandoned_by', 'updated_at'])::text)
    INTO v_fp_alvo_antes FROM public.laudos_pdf AS l WHERE l.id = v_alvo;
  SELECT pg_catalog.md5(pg_catalog.string_agg(pg_catalog.md5(pg_catalog.to_jsonb(l)::text), ',' ORDER BY l.id))
    INTO v_fp_resto_antes FROM public.laudos_pdf AS l WHERE l.id <> v_alvo;

  -- 4. Drop, update da unica linha, conferencia da linha, recriacao NOT VALID.
  ALTER TABLE public.laudos_pdf DROP CONSTRAINT chk_laudos_pdf_canonical_storage_path;

  BEGIN
    UPDATE public.laudos_pdf AS l
    SET
      status = 'abandonado',
      abandoned_at = pg_catalog.clock_timestamp(),
      abandoned_by = NULL
    WHERE l.id = v_alvo
      AND l.status = 'processando'
      AND l.abandoned_at IS NULL;
    GET DIAGNOSTICS v_afetadas = ROW_COUNT;
  EXCEPTION
    WHEN OTHERS THEN
      -- Nunca propaga MESSAGE/DETAIL originais (o DETAIL de 23514 traz a linha).
      GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_restricao = CONSTRAINT_NAME;
      RAISE EXCEPTION 'ops003_update_falhou: sqlstate=% restricao=%; nada foi alterado',
        v_sqlstate, COALESCE(NULLIF(v_restricao, ''), '-');
  END;
  IF v_afetadas <> 1 THEN
    RAISE EXCEPTION 'ops003_afetadas: esperado 1 linha alterada, foram %; nada foi alterado', v_afetadas;
  END IF;

  SELECT pg_catalog.md5((pg_catalog.to_jsonb(l) - ARRAY['status', 'abandoned_at', 'abandoned_by', 'updated_at'])::text)
    INTO v_fp_alvo_depois FROM public.laudos_pdf AS l
    WHERE l.id = v_alvo AND l.status = 'abandonado' AND l.abandoned_at IS NOT NULL AND l.abandoned_by IS NULL;
  SELECT pg_catalog.md5(pg_catalog.string_agg(pg_catalog.md5(pg_catalog.to_jsonb(l)::text), ',' ORDER BY l.id))
    INTO v_fp_resto_depois FROM public.laudos_pdf AS l WHERE l.id <> v_alvo;
  IF v_fp_alvo_depois IS NULL
     OR v_fp_alvo_depois IS DISTINCT FROM v_fp_alvo_antes
     OR v_fp_resto_depois IS DISTINCT FROM v_fp_resto_antes THEN
    RAISE EXCEPTION 'ops003_linha_alterada_alem_do_previsto: outra coluna ou outra linha mudou; nada foi alterado';
  END IF;

  ALTER TABLE public.laudos_pdf
    ADD CONSTRAINT chk_laudos_pdf_canonical_storage_path
    CHECK (
      (
        origem_resultado = 'manual'
        AND (storage_path IS NULL OR storage_path LIKE 'manual://%')
      )
      OR (
        origem_resultado IN ('pdf_ia', 'pdf_local')
        AND storage_path = pg_catalog.format(
          'clinics/%s/laudos/%s/original.pdf',
          clinic_id,
          id
        )
      )
    ) NOT VALID;

  SELECT pg_catalog.md5(pg_catalog.pg_get_constraintdef(k.oid)), k.convalidated
    INTO v_md5_depois, v_validada
  FROM pg_catalog.pg_constraint AS k
  WHERE k.conrelid = 'public.laudos_pdf'::regclass
    AND k.conname = 'chk_laudos_pdf_canonical_storage_path'
    AND k.contype = 'c';
  IF v_md5_depois IS DISTINCT FROM v_md5_antes OR v_validada IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'ops003_restricao_recriada_difere: md5 ou convalidated mudou; nada foi alterado';
  END IF;

  -- 5. Fotografia depois: so 'processando' -1 e 'abandonado' +1.
  SELECT pg_catalog.jsonb_object_agg(s.st, COALESCE(n.qtd, 0))
    INTO v_status_depois
  FROM pg_catalog.unnest(c_status) AS s(st)
  LEFT JOIN (SELECT status, count(*) AS qtd FROM public.laudos_pdf GROUP BY status) AS n
    ON n.status = s.st;
  v_status_esperado := v_status_antes
    || pg_catalog.jsonb_build_object(
         'processando', (v_status_antes ->> 'processando')::bigint - 1,
         'abandonado', (v_status_antes ->> 'abandonado')::bigint + 1);
  SELECT count(*) INTO v_total_depois FROM public.laudos_pdf;
  SELECT pg_catalog.md5(COALESCE(pg_catalog.string_agg(p.id::text || ':' || COALESCE(p.ai_quota_used::text, '-'),
                                                       ',' ORDER BY p.id), ''))
    INTO v_cota_depois FROM public.profiles AS p;
  SELECT count(*) INTO v_itens_depois FROM public.exam_result_items;
  SELECT count(*) INTO v_claims_depois FROM private.laudo_ia_claims;
  SELECT count(*) INTO v_eventos_depois FROM private.laudo_ia_claim_events;
  SELECT count(*) INTO v_pets_depois FROM public.pets;
  SELECT count(*) INTO v_tutores_depois FROM public.tutores;

  IF v_status_depois IS DISTINCT FROM v_status_esperado
     OR v_total_depois <> v_total_antes THEN
    RAISE EXCEPTION 'ops003_status: contagem por status diferente do esperado (antes %, depois %); nada foi alterado',
      v_status_antes, v_status_depois;
  END IF;
  IF v_cota_depois IS DISTINCT FROM v_cota_antes
     OR v_itens_depois <> v_itens_antes
     OR v_claims_depois <> v_claims_antes
     OR v_eventos_depois <> v_eventos_antes
     OR v_pets_depois <> v_pets_antes
     OR v_tutores_depois <> v_tutores_antes THEN
    RAISE EXCEPTION 'ops003_efeito_colateral: cota por perfil, itens, claims, eventos, pets ou tutores mudaram; nada foi alterado';
  END IF;

  RAISE NOTICE 'ops003_ok: 1 laudo abandonado; restricao recriada NOT VALID com o mesmo md5';
END
$ops003$;
COMMIT;

-- Conferencia (so leitura, depois do COMMIT). Esperado:
-- prod1_preso = 0; restricao_ok = true;
-- abandonados_sem_ator = abandonados_sem_ator_antes do Passo 0 + 1.
SELECT
  (SELECT count(*) FROM public.laudos_pdf AS l
     WHERE l.status = 'processando' AND l.updated_at <= now() - interval '15 minutes'
       AND NOT EXISTS (SELECT 1 FROM private.laudo_ia_claims AS c WHERE c.laudo_id = l.id
         AND c.state IN ('processing', 'retryable_error') AND c.quota_state = 'reserved')) AS prod1_preso,
  (SELECT md5(pg_get_constraintdef(k.oid)) = '1b92aa304b2ad4c48020686fd581ca9a' AND NOT k.convalidated
     FROM pg_constraint AS k
     WHERE k.conrelid = 'public.laudos_pdf'::regclass
       AND k.conname = 'chk_laudos_pdf_canonical_storage_path') AS restricao_ok,
  (SELECT count(*) FROM public.laudos_pdf
     WHERE status = 'abandonado' AND abandoned_at IS NOT NULL AND abandoned_by IS NULL) AS abandonados_sem_ator;
