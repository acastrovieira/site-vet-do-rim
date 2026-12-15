-- ============================================================================
-- REL-FIX-107 (B-137): private.populate_exam_result_items grava só números
-- ============================================================================
-- Decisão do dono D17 (docs/stories/ITER-001.integridade-dado-clinico.md):
-- o histórico guarda só os números, sem interpretação. A versão vigente da
-- função (20260830000000_sprint0_tenancy_fks_rls_and_remediation.sql:854-1009)
-- gravava, junto de cada valor, uma faixa de referência por espécie digitada
-- no próprio SQL e sem fonte no repositório, uma unidade fixa e um status
-- calculado a partir dessa faixa.
--
-- Esta migration troca só o corpo da função:
--   * grava laudo_id, clinic_id, pet_id, parametro, categoria, valor,
--     especie (do cadastro do pet) e data_coleta;
--   * não grava ref_min, ref_max, status_ref nem unidade (ficam NULL; D3);
--   * no ON CONFLICT (laudo_id, parametro) regrava valor, especie,
--     data_coleta e extracted_at e põe NULL em ref_min, ref_max, status_ref
--     e unidade da linha regravada (D2).
--
-- Assinatura, retorno, dono, SECURITY DEFINER, search_path vazio, bloco de
-- autorização, validações e mapeamento de espécie são cópia literal da versão
-- vigente. O invólucro public.populate_exam_result_items(uuid) não muda.
--
-- Nenhuma linha existente de public.exam_result_items é alterada por esta
-- migration (sem comandos de dados). Nada no repositório chama a função
-- (ADR-005). Rollback: migration nova que restaura o corpo anterior, só com
-- decisão do dono (docs/runbooks/rel-fix-107-aplicacao-producao.md).
-- ============================================================================

BEGIN;

CREATE OR REPLACE FUNCTION private.populate_exam_result_items(
  p_laudo_id uuid
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_laudo         record;
  v_resultado     jsonb;
  v_rows_affected integer := 0;
  v_request_role  text := COALESCE(
    NULLIF(pg_catalog.current_setting('request.jwt.claim.role', true), ''),
    (SELECT auth.jwt() ->> 'role'),
    ''
  );
  v_raw_especie   text;
  v_especie       text;
  v_data_coleta   date;
BEGIN
  IF v_request_role <> 'service_role'
     AND SESSION_USER NOT IN ('postgres', 'supabase_admin') THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'service_role_required';
  END IF;

  IF p_laudo_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_request';
  END IF;

  SELECT l.id, l.pet_id, l.clinic_id, l.resultado_ia, l.status, l.created_at
  INTO v_laudo
  FROM public.laudos_pdf AS l
  WHERE l.id = p_laudo_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'laudo_not_found';
  END IF;

  IF v_laudo.status <> 'concluido' THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'laudo_not_concluded';
  END IF;

  v_resultado := v_laudo.resultado_ia;

  IF v_resultado IS NULL OR pg_catalog.jsonb_typeof(v_resultado) <> 'object' THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'resultado_ia_missing';
  END IF;

  SELECT
    LOWER(pg_catalog.btrim(COALESCE(p.especie, ''))),
    private.safe_parse_date(v_resultado->>'data_coleta')
  INTO v_raw_especie, v_data_coleta
  FROM public.pets AS p
  WHERE p.id = v_laudo.pet_id;

  IF NOT FOUND THEN
    v_especie := 'outro';
    v_data_coleta := private.safe_parse_date(v_resultado->>'data_coleta');
  ELSIF v_raw_especie IN ('canino', 'cao', 'cão') THEN
    v_especie := 'canino';
  ELSIF v_raw_especie IN ('felino', 'gato') THEN
    v_especie := 'felino';
  ELSE
    v_especie := 'outro';
  END IF;

  -- REL-FIX-107 (D17): só o número lido do laudo; sem faixa, sem unidade e
  -- sem status calculado.
  WITH parametros(parametro, categoria, valor) AS (
    VALUES
      -- Série Vermelha
      ('hemacias',                  'serie_vermelha',     private.safe_parse_numeric(v_resultado->'serie_vermelha'->>'hemacias')),
      ('hemoglobina',               'serie_vermelha',     private.safe_parse_numeric(v_resultado->'serie_vermelha'->>'hemoglobina')),
      ('hematocrito',               'serie_vermelha',     private.safe_parse_numeric(v_resultado->'serie_vermelha'->>'hematocrito')),
      ('vcm',                       'serie_vermelha',     private.safe_parse_numeric(v_resultado->'serie_vermelha'->>'vcm')),
      ('hcm',                       'serie_vermelha',     private.safe_parse_numeric(v_resultado->'serie_vermelha'->>'hcm')),
      ('chcm',                      'serie_vermelha',     private.safe_parse_numeric(v_resultado->'serie_vermelha'->>'chcm')),
      ('rdw',                       'serie_vermelha',     private.safe_parse_numeric(v_resultado->'serie_vermelha'->>'rdw')),
      -- Série Branca
      ('leucocitos_totais',         'serie_branca',       private.safe_parse_numeric(v_resultado->'serie_branca'->>'leucocitos_totais')),
      ('neutrofilos_segmentados',   'serie_branca',       private.safe_parse_numeric(v_resultado->'serie_branca'->>'neutrofilos_segmentados')),
      ('neutrofilos_bastoes',       'serie_branca',       private.safe_parse_numeric(v_resultado->'serie_branca'->>'neutrofilos_bastoes')),
      ('linfocitos',                'serie_branca',       private.safe_parse_numeric(v_resultado->'serie_branca'->>'linfocitos')),
      ('monocitos',                 'serie_branca',       private.safe_parse_numeric(v_resultado->'serie_branca'->>'monocitos')),
      ('eosinofilos',               'serie_branca',       private.safe_parse_numeric(v_resultado->'serie_branca'->>'eosinofilos')),
      ('basofilos',                 'serie_branca',       private.safe_parse_numeric(v_resultado->'serie_branca'->>'basofilos')),
      -- Plaquetas
      ('plaquetas_contagem',        'plaquetas',          private.safe_parse_numeric(v_resultado->'plaquetas'->>'contagem')),
      ('plaquetas_vpm',             'plaquetas',          private.safe_parse_numeric(v_resultado->'plaquetas'->>'vpm')),
      -- Bioquímica Renal
      ('ureia',                     'bioquimica_renal',   private.safe_parse_numeric(v_resultado->'bioquimica'->>'ureia')),
      ('creatinina',                'bioquimica_renal',   private.safe_parse_numeric(v_resultado->'bioquimica'->>'creatinina')),
      ('fosforo',                   'bioquimica_renal',   private.safe_parse_numeric(v_resultado->'bioquimica'->>'fosforo')),
      ('potassio',                  'bioquimica_renal',   private.safe_parse_numeric(v_resultado->'bioquimica'->>'potassio')),
      ('sodio',                     'bioquimica_renal',   private.safe_parse_numeric(v_resultado->'bioquimica'->>'sodio')),
      ('albumina',                  'bioquimica_renal',   private.safe_parse_numeric(v_resultado->'bioquimica'->>'albumina')),
      ('proteina_total',            'bioquimica_renal',   private.safe_parse_numeric(v_resultado->'bioquimica'->>'proteina_total')),
      -- Bioquímica Hepática
      ('alt_tgp',                   'bioquimica_hepatica',private.safe_parse_numeric(v_resultado->'bioquimica'->>'alt_tgp')),
      ('ast_tgo',                   'bioquimica_hepatica',private.safe_parse_numeric(v_resultado->'bioquimica'->>'ast_tgo'))
  )
  INSERT INTO public.exam_result_items (
    laudo_id, clinic_id, pet_id,
    parametro, categoria,
    valor, especie, data_coleta
  )
  SELECT
    v_laudo.id,
    v_laudo.clinic_id,
    v_laudo.pet_id,
    p.parametro, p.categoria,
    p.valor, v_especie, v_data_coleta
  FROM parametros AS p
  ON CONFLICT (laudo_id, parametro) DO UPDATE SET
    valor        = EXCLUDED.valor,
    especie      = EXCLUDED.especie,
    data_coleta  = EXCLUDED.data_coleta,
    extracted_at = now(),
    unidade      = NULL,
    ref_min      = NULL,
    ref_max      = NULL,
    status_ref   = NULL;

  GET DIAGNOSTICS v_rows_affected = ROW_COUNT;
  RETURN v_rows_affected;
END;
$function$;

ALTER FUNCTION private.populate_exam_result_items(uuid) OWNER TO postgres;
REVOKE ALL ON FUNCTION private.populate_exam_result_items(uuid)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.populate_exam_result_items(uuid)
  TO service_role;

COMMENT ON FUNCTION private.populate_exam_result_items(uuid) IS
  'REL-FIX-107 (D17): grava só números (valor, data da coleta e espécie do cadastro) em exam_result_items; sem faixa de referência, sem unidade e sem status calculado. Somente service_role. Ninguém chama a função (ADR-005).';

COMMIT;
