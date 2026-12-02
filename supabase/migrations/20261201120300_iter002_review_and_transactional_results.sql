-- ITER-002 (Sprint 2) — revisao humana do resultado de IA (AC10/AC11) e
-- gravacao transacional idempotente de results-local e do lancamento manual
-- (AC12).
--
-- D5: as tres RPCs sao service_role-only (a rota Next.js autentica, aplica
-- CSRF/rate limit e so entao usa o cliente de servico) E validam membership
-- dentro da funcao (defesa em profundidade): clinica ativa, membership ativa
-- com papel vet ou clinic_admin; papel vet so age sobre laudo proprio
-- (vet_id ou created_by), clinic_admin sobre qualquer laudo da clinica.
-- Falta de acesso responde laudo_not_found/pet_not_found (sem revelar
-- existencia).
--
-- D4: nenhuma destas RPCs escreve em exam_result_items (ver
-- docs/architecture/ADR-005-exam-result-items-destino.md).

BEGIN;

-- ---------------------------------------------------------------------------
-- Helper interno: papel do ator na clinica (NULL se sem acesso clinico).
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.clinical_actor_role(
  p_clinic_id uuid,
  p_actor_user_id uuid
)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT m.role
  FROM public.clinics AS c
  JOIN public.clinic_memberships AS m
    ON m.clinic_id = c.id
  WHERE c.id = p_clinic_id
    AND c.status = 'active'
    AND m.user_id = p_actor_user_id
    AND m.status = 'active'
    AND m.role IN ('vet', 'clinic_admin')
  LIMIT 1;
$function$;

ALTER FUNCTION private.clinical_actor_role(uuid, uuid) OWNER TO postgres;
REVOKE ALL ON FUNCTION private.clinical_actor_role(uuid, uuid)
  FROM PUBLIC, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- confirm_laudo_ia_review (AC11). aguardando_revisao -> concluido.
-- p_reviewed_result: objeto completo revisado (mesmo formato de resultado_ia).
-- p_units: objeto { "<analito>": "<unidade>" }. Analito = chave numerica das
-- secoes serie_vermelha, serie_branca, bioquimica; em plaquetas a chave e
-- prefixada ("plaquetas_contagem", "plaquetas_vpm"), como no catalogo local.
-- Todo analito com valor numerico precisa de unidade nao vazia (texto livre,
-- ate 32 caracteres; sem normalizacao clinica — dependencia da Sprint 1).
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.confirm_laudo_ia_review(
  p_clinic_id uuid,
  p_actor_user_id uuid,
  p_laudo_id uuid,
  p_reviewed_result jsonb,
  p_units jsonb
)
RETURNS TABLE (
  disposition text,
  laudo_id uuid
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_role text;
  v_laudo record;
  v_section record;
  v_item record;
  v_unit_key text;
  v_unit text;
  v_units_clean jsonb := '{}'::jsonb;
  v_analytes integer := 0;
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_request_role text := COALESCE(
    NULLIF(pg_catalog.current_setting('request.jwt.claim.role', true), ''),
    (SELECT auth.jwt() ->> 'role'),
    ''
  );
BEGIN
  IF v_request_role <> 'service_role' THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'service_role_required';
  END IF;

  IF p_clinic_id IS NULL
    OR p_actor_user_id IS NULL
    OR p_laudo_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_request';
  END IF;

  v_role := private.clinical_actor_role(p_clinic_id, p_actor_user_id);
  IF v_role IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'laudo_not_found';
  END IF;

  SELECT l.id, l.status, l.vet_id, l.created_by, l.resultado_ia,
         l.resultado_ia_original, l.reviewed_at
  INTO v_laudo
  FROM public.laudos_pdf AS l
  WHERE l.id = p_laudo_id
    AND l.clinic_id = p_clinic_id
  FOR UPDATE;

  IF NOT FOUND
    OR (
      v_role <> 'clinic_admin'
      AND v_laudo.vet_id IS DISTINCT FROM p_actor_user_id
      AND v_laudo.created_by IS DISTINCT FROM p_actor_user_id
    ) THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'laudo_not_found';
  END IF;

  -- Idempotencia: confirmacao repetida nao altera nada.
  IF v_laudo.status = 'concluido' AND v_laudo.reviewed_at IS NOT NULL THEN
    RETURN QUERY SELECT 'already_confirmed'::text, v_laudo.id;
    RETURN;
  END IF;

  -- D7: 'concluido' legado (sem revisao) e qualquer outro estado nao mudam.
  IF v_laudo.status <> 'aguardando_revisao' THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'invalid_laudo_state';
  END IF;

  IF p_reviewed_result IS NULL
    OR pg_catalog.jsonb_typeof(p_reviewed_result) <> 'object' THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_reviewed_result';
  END IF;

  IF pg_catalog.octet_length(p_reviewed_result::text) > 262144 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'result_too_large';
  END IF;

  IF p_units IS NULL OR pg_catalog.jsonb_typeof(p_units) <> 'object' THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_units';
  END IF;

  IF pg_catalog.octet_length(p_units::text) > 8192 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_units';
  END IF;

  FOR v_section IN
    SELECT s.key, s.value
    FROM pg_catalog.jsonb_each(p_reviewed_result) AS s
    WHERE s.key IN ('serie_vermelha', 'serie_branca', 'plaquetas', 'bioquimica')
      AND pg_catalog.jsonb_typeof(s.value) = 'object'
  LOOP
    FOR v_item IN
      SELECT i.key, i.value
      FROM pg_catalog.jsonb_each(v_section.value) AS i
      WHERE pg_catalog.jsonb_typeof(i.value) = 'number'
    LOOP
      v_unit_key := CASE
        WHEN v_section.key = 'plaquetas' THEN 'plaquetas_' || v_item.key
        ELSE v_item.key
      END;

      IF pg_catalog.jsonb_typeof(p_units -> v_unit_key) IS DISTINCT FROM 'string' THEN
        RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'missing_unit', DETAIL = v_unit_key;
      END IF;

      v_unit := pg_catalog.btrim(p_units ->> v_unit_key);

      IF v_unit = '' THEN
        RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'missing_unit', DETAIL = v_unit_key;
      END IF;

      IF pg_catalog.char_length(v_unit) > 32 OR v_unit ~ '[[:cntrl:]]' THEN
        RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_units', DETAIL = v_unit_key;
      END IF;

      v_units_clean := v_units_clean || pg_catalog.jsonb_build_object(v_unit_key, v_unit);
      v_analytes := v_analytes + 1;
    END LOOP;
  END LOOP;

  IF v_analytes = 0 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'empty_reviewed_result';
  END IF;

  UPDATE public.laudos_pdf AS l
  SET
    resultado_ia_original = COALESCE(l.resultado_ia_original, l.resultado_ia),
    resultado_ia = p_reviewed_result || pg_catalog.jsonb_build_object('unidades', v_units_clean),
    status = 'concluido',
    erro_ia = NULL,
    reviewed_at = v_now,
    reviewed_by = p_actor_user_id
  WHERE l.id = p_laudo_id
    AND l.clinic_id = p_clinic_id
    AND l.status = 'aguardando_revisao';

  RETURN QUERY SELECT 'confirmed'::text, p_laudo_id;
END;
$function$;

ALTER FUNCTION private.confirm_laudo_ia_review(uuid, uuid, uuid, jsonb, jsonb) OWNER TO postgres;
REVOKE ALL ON FUNCTION private.confirm_laudo_ia_review(uuid, uuid, uuid, jsonb, jsonb)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.confirm_laudo_ia_review(uuid, uuid, uuid, jsonb, jsonb)
  TO service_role;

-- ---------------------------------------------------------------------------
-- save_local_laudo_result (AC12): results-local em uma transacao.
-- pendente -> concluido (resultado ja revisado no dispositivo).
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.save_local_laudo_result(
  p_clinic_id uuid,
  p_actor_user_id uuid,
  p_laudo_id uuid,
  p_idempotency_key uuid,
  p_result jsonb
)
RETURNS TABLE (
  disposition text,
  laudo_id uuid
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_role text;
  v_laudo record;
  v_submission record;
  v_request_hash text;
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_request_role text := COALESCE(
    NULLIF(pg_catalog.current_setting('request.jwt.claim.role', true), ''),
    (SELECT auth.jwt() ->> 'role'),
    ''
  );
BEGIN
  IF v_request_role <> 'service_role' THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'service_role_required';
  END IF;

  IF p_clinic_id IS NULL
    OR p_actor_user_id IS NULL
    OR p_laudo_id IS NULL
    OR p_idempotency_key IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_request';
  END IF;

  IF p_result IS NULL OR pg_catalog.jsonb_typeof(p_result) <> 'object' THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_result';
  END IF;

  IF pg_catalog.octet_length(p_result::text) > 262144 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'result_too_large';
  END IF;

  v_role := private.clinical_actor_role(p_clinic_id, p_actor_user_id);
  IF v_role IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'laudo_not_found';
  END IF;

  v_request_hash := pg_catalog.encode(
    pg_catalog.sha256(pg_catalog.convert_to(
      p_laudo_id::text || '|' || p_result::text,
      'UTF8'
    )),
    'hex'
  );

  -- Serializa envios com a mesma chave (duplo clique concorrente).
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(
      'results_local|' || p_clinic_id::text || '|' || p_actor_user_id::text
        || '|' || p_idempotency_key::text,
      0
    )
  );

  SELECT s.laudo_id, s.request_sha256
  INTO v_submission
  FROM private.lab_result_submissions AS s
  WHERE s.clinic_id = p_clinic_id
    AND s.actor_user_id = p_actor_user_id
    AND s.operation = 'results_local'
    AND s.idempotency_key = p_idempotency_key;

  IF FOUND THEN
    IF v_submission.laudo_id <> p_laudo_id
      OR v_submission.request_sha256 <> v_request_hash THEN
      RAISE EXCEPTION USING ERRCODE = '23505', MESSAGE = 'idempotency_conflict';
    END IF;

    RETURN QUERY SELECT 'already_applied'::text, v_submission.laudo_id;
    RETURN;
  END IF;

  SELECT l.id, l.status, l.vet_id, l.created_by, l.storage_path
  INTO v_laudo
  FROM public.laudos_pdf AS l
  JOIN public.pets AS p
    ON p.id = l.pet_id
   AND p.clinic_id = l.clinic_id
  WHERE l.id = p_laudo_id
    AND l.clinic_id = p_clinic_id
  FOR UPDATE OF l;

  IF NOT FOUND
    OR (
      v_role <> 'clinic_admin'
      AND v_laudo.vet_id IS DISTINCT FROM p_actor_user_id
    ) THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'laudo_not_found';
  END IF;

  IF v_laudo.status <> 'pendente' THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'invalid_laudo_state';
  END IF;

  IF v_laudo.storage_path IS DISTINCT FROM pg_catalog.format(
    'clinics/%s/laudos/%s/original.pdf',
    p_clinic_id,
    p_laudo_id
  ) THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'path_mismatch';
  END IF;

  UPDATE public.laudos_pdf AS l
  SET
    resultado_ia = p_result,
    status = 'concluido',
    erro_ia = NULL,
    tipo_exame = 'laboratorial_local',
    origem_resultado = 'pdf_local',
    reviewed_at = v_now,
    reviewed_by = p_actor_user_id
  WHERE l.id = p_laudo_id
    AND l.clinic_id = p_clinic_id
    AND l.status = 'pendente';

  INSERT INTO private.lab_result_submissions (
    clinic_id,
    actor_user_id,
    operation,
    idempotency_key,
    laudo_id,
    request_sha256
  )
  VALUES (
    p_clinic_id,
    p_actor_user_id,
    'results_local',
    p_idempotency_key,
    p_laudo_id,
    v_request_hash
  );

  RETURN QUERY SELECT 'applied'::text, p_laudo_id;
END;
$function$;

ALTER FUNCTION private.save_local_laudo_result(uuid, uuid, uuid, uuid, jsonb) OWNER TO postgres;
REVOKE ALL ON FUNCTION private.save_local_laudo_result(uuid, uuid, uuid, uuid, jsonb)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.save_local_laudo_result(uuid, uuid, uuid, uuid, jsonb)
  TO service_role;

-- ---------------------------------------------------------------------------
-- create_manual_lab_exam (AC12): lancamento manual em uma transacao.
-- Cria o laudo ja 'concluido' (valores digitados e conferidos pelo usuario).
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.create_manual_lab_exam(
  p_clinic_id uuid,
  p_actor_user_id uuid,
  p_pet_id uuid,
  p_idempotency_key uuid,
  p_result jsonb,
  p_laboratory text DEFAULT NULL
)
RETURNS TABLE (
  disposition text,
  laudo_id uuid
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_role text;
  v_submission record;
  v_request_hash text;
  v_laboratory text;
  v_laudo_id uuid;
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_request_role text := COALESCE(
    NULLIF(pg_catalog.current_setting('request.jwt.claim.role', true), ''),
    (SELECT auth.jwt() ->> 'role'),
    ''
  );
BEGIN
  IF v_request_role <> 'service_role' THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'service_role_required';
  END IF;

  IF p_clinic_id IS NULL
    OR p_actor_user_id IS NULL
    OR p_pet_id IS NULL
    OR p_idempotency_key IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_request';
  END IF;

  IF p_result IS NULL OR pg_catalog.jsonb_typeof(p_result) <> 'object' THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_result';
  END IF;

  IF pg_catalog.octet_length(p_result::text) > 262144 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'result_too_large';
  END IF;

  v_laboratory := NULLIF(pg_catalog.btrim(p_laboratory), '');
  IF v_laboratory IS NOT NULL
    AND (pg_catalog.char_length(v_laboratory) > 120 OR v_laboratory ~ '[[:cntrl:]]') THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_request';
  END IF;

  v_role := private.clinical_actor_role(p_clinic_id, p_actor_user_id);
  IF v_role IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'pet_not_found';
  END IF;

  v_request_hash := pg_catalog.encode(
    pg_catalog.sha256(pg_catalog.convert_to(
      p_pet_id::text || '|' || COALESCE(v_laboratory, '') || '|' || p_result::text,
      'UTF8'
    )),
    'hex'
  );

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(
      'manual_entry|' || p_clinic_id::text || '|' || p_actor_user_id::text
        || '|' || p_idempotency_key::text,
      0
    )
  );

  SELECT s.laudo_id, s.request_sha256
  INTO v_submission
  FROM private.lab_result_submissions AS s
  WHERE s.clinic_id = p_clinic_id
    AND s.actor_user_id = p_actor_user_id
    AND s.operation = 'manual_entry'
    AND s.idempotency_key = p_idempotency_key;

  IF FOUND THEN
    IF v_submission.request_sha256 <> v_request_hash THEN
      RAISE EXCEPTION USING ERRCODE = '23505', MESSAGE = 'idempotency_conflict';
    END IF;

    RETURN QUERY SELECT 'already_applied'::text, v_submission.laudo_id;
    RETURN;
  END IF;

  PERFORM 1
  FROM public.pets AS p
  WHERE p.id = p_pet_id
    AND p.clinic_id = p_clinic_id
  FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'pet_not_found';
  END IF;

  v_laudo_id := pg_catalog.gen_random_uuid();

  INSERT INTO public.laudos_pdf (
    id,
    pet_id,
    vet_id,
    clinic_id,
    created_by,
    storage_path,
    origem_resultado,
    nome_arquivo,
    tipo_exame,
    status,
    resultado_ia,
    erro_ia,
    reviewed_at,
    reviewed_by
  )
  VALUES (
    v_laudo_id,
    p_pet_id,
    p_actor_user_id,
    p_clinic_id,
    p_actor_user_id,
    NULL,
    'manual',
    CASE
      WHEN v_laboratory IS NOT NULL THEN 'Lançamento manual - ' || v_laboratory
      ELSE 'Lançamento manual'
    END,
    'laboratorial_manual',
    'concluido',
    p_result,
    NULL,
    v_now,
    p_actor_user_id
  );

  INSERT INTO private.lab_result_submissions (
    clinic_id,
    actor_user_id,
    operation,
    idempotency_key,
    laudo_id,
    request_sha256
  )
  VALUES (
    p_clinic_id,
    p_actor_user_id,
    'manual_entry',
    p_idempotency_key,
    v_laudo_id,
    v_request_hash
  );

  RETURN QUERY SELECT 'created'::text, v_laudo_id;
END;
$function$;

ALTER FUNCTION private.create_manual_lab_exam(uuid, uuid, uuid, uuid, jsonb, text) OWNER TO postgres;
REVOKE ALL ON FUNCTION private.create_manual_lab_exam(uuid, uuid, uuid, uuid, jsonb, text)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.create_manual_lab_exam(uuid, uuid, uuid, uuid, jsonb, text)
  TO service_role;

-- ---------------------------------------------------------------------------
-- Wrappers da Data API (PostgREST expoe so public). SECURITY INVOKER: o
-- privilegio efetivo e o EXECUTE de service_role na funcao private.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.confirm_laudo_ia_review(
  p_clinic_id uuid,
  p_actor_user_id uuid,
  p_laudo_id uuid,
  p_reviewed_result jsonb,
  p_units jsonb
)
RETURNS TABLE (
  disposition text,
  laudo_id uuid
)
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT *
  FROM private.confirm_laudo_ia_review(
    p_clinic_id,
    p_actor_user_id,
    p_laudo_id,
    p_reviewed_result,
    p_units
  );
$function$;

ALTER FUNCTION public.confirm_laudo_ia_review(uuid, uuid, uuid, jsonb, jsonb) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.confirm_laudo_ia_review(uuid, uuid, uuid, jsonb, jsonb)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.confirm_laudo_ia_review(uuid, uuid, uuid, jsonb, jsonb)
  TO service_role;

CREATE OR REPLACE FUNCTION public.save_local_laudo_result(
  p_clinic_id uuid,
  p_actor_user_id uuid,
  p_laudo_id uuid,
  p_idempotency_key uuid,
  p_result jsonb
)
RETURNS TABLE (
  disposition text,
  laudo_id uuid
)
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT *
  FROM private.save_local_laudo_result(
    p_clinic_id,
    p_actor_user_id,
    p_laudo_id,
    p_idempotency_key,
    p_result
  );
$function$;

ALTER FUNCTION public.save_local_laudo_result(uuid, uuid, uuid, uuid, jsonb) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.save_local_laudo_result(uuid, uuid, uuid, uuid, jsonb)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.save_local_laudo_result(uuid, uuid, uuid, uuid, jsonb)
  TO service_role;

CREATE OR REPLACE FUNCTION public.create_manual_lab_exam(
  p_clinic_id uuid,
  p_actor_user_id uuid,
  p_pet_id uuid,
  p_idempotency_key uuid,
  p_result jsonb,
  p_laboratory text DEFAULT NULL
)
RETURNS TABLE (
  disposition text,
  laudo_id uuid
)
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT *
  FROM private.create_manual_lab_exam(
    p_clinic_id,
    p_actor_user_id,
    p_pet_id,
    p_idempotency_key,
    p_result,
    p_laboratory
  );
$function$;

ALTER FUNCTION public.create_manual_lab_exam(uuid, uuid, uuid, uuid, jsonb, text) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.create_manual_lab_exam(uuid, uuid, uuid, uuid, jsonb, text)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.create_manual_lab_exam(uuid, uuid, uuid, uuid, jsonb, text)
  TO service_role;

COMMIT;
