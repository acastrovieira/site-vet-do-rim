-- ITER-003 (Sprint 3) — M4: RPCs de escrita de tutores e pets (AC7, AC9, D1).
--
-- D1 = (i): a escrita de tutores/pets sai da Data API (REVOKE em
-- 20261202120400) e passa a estas RPCs, chamadas pelas rotas com
-- createServiceClient() SO DEPOIS de autorizar no servidor (helper de clinica
-- ativa, AC11) e de consumir o rate limit do usuario.
--
-- Padrao ITER-002: wrapper public.* (LANGUAGE sql, SECURITY INVOKER,
-- search_path='') -> nucleo private.* (SECURITY DEFINER, search_path='',
-- OWNER postgres). EXECUTE so para service_role; guarda interna exige
-- request.jwt.claim.role = service_role.
--
-- Regras impostas aqui porque o caminho service_role PULA as triggers
-- private.enforce_tenant_row_immutability e
-- private.prevent_direct_pet_death_transition (premissa 1.3.2 do threat model):
--   * ator validado por private.clinical_actor_role(p_clinic_id,
--     p_actor_user_id): so vet/clinic_admin com membership e clinica ativas;
--     recepcao, sem membership, membership inativa, clinica suspensa ou
--     clinica alheia -> P0002 *_not_found (sem revelar existencia; D6);
--   * payload jsonb com lista FECHADA de chaves (as de assertAllowedKeys das
--     rotas); clinic_id, created_by, id, data_obito, criado_em e atualizado_em
--     -> 22023 forbidden_field; chave desconhecida -> 22023 unknown_field;
--   * clinic_id = p_clinic_id e created_by = p_actor_user_id no create; nunca
--     alterados no update;
--   * status_paciente 'obito' -> 22023 death_workflow_required (o obito tem RPC
--     propria, record_pet_death); pet ja em obito nao troca de status
--     (P0001 death_status_immutable);
--   * tutor do pet na mesma clinica (P0002 tutor_not_found);
--   * update_pet: p_expected_status opcional preserva a concorrencia otimista
--     de pets/[id]/route.ts (P0001 state_conflict), agora sob FOR UPDATE.
-- Limites de tamanho: os mesmos dos CHECK de 20261202120200, checados aqui
-- antes da escrita (23514 field_too_long, DETAIL = nome do campo) para que o
-- erro nunca carregue a linha com PII; o CHECK fica como segunda barreira.
-- As rotas NAO devem repassar nem registrar error.details/hint do PostgREST.

BEGIN;

-- ---------------------------------------------------------------------------
-- Helpers internos (nenhum papel de API executa).
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.assert_service_role_request()
RETURNS void
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  v_request_role text := COALESCE(
    NULLIF(pg_catalog.current_setting('request.jwt.claim.role', true), ''),
    (SELECT auth.jwt() ->> 'role'),
    ''
  );
BEGIN
  IF v_request_role <> 'service_role' THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'service_role_required';
  END IF;
END;
$function$;

ALTER FUNCTION private.assert_service_role_request() OWNER TO postgres;
REVOKE ALL ON FUNCTION private.assert_service_role_request()
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.assert_tenant_payload_keys(
  p_payload jsonb,
  p_allowed text[]
)
RETURNS void
LANGUAGE plpgsql
IMMUTABLE
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  v_key text;
BEGIN
  IF p_payload IS NULL OR pg_catalog.jsonb_typeof(p_payload) <> 'object' THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_request';
  END IF;

  FOR v_key IN SELECT k FROM pg_catalog.jsonb_object_keys(p_payload) AS k ORDER BY 1 LOOP
    IF v_key IN ('id', 'clinic_id', 'created_by', 'data_obito', 'criado_em', 'atualizado_em') THEN
      RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'forbidden_field', DETAIL = v_key;
    END IF;
    IF NOT (v_key = ANY (p_allowed)) THEN
      RAISE EXCEPTION USING
        ERRCODE = '22023',
        MESSAGE = 'unknown_field',
        DETAIL = pg_catalog.left(v_key, 64);
    END IF;
  END LOOP;
END;
$function$;

ALTER FUNCTION private.assert_tenant_payload_keys(jsonb, text[]) OWNER TO postgres;
REVOKE ALL ON FUNCTION private.assert_tenant_payload_keys(jsonb, text[])
  FROM PUBLIC, anon, authenticated, service_role;

-- Texto do payload: string ou null. Espacos nas pontas sao removidos; string
-- vazia vira NULL (igual a optionalText das rotas). Obrigatorio ausente/vazio
-- -> 22023 invalid_field. Acima do limite -> 23514 field_too_long (DETAIL =
-- nome do campo); o CHECK da tabela continua como segunda barreira.
CREATE OR REPLACE FUNCTION private.tenant_payload_text(
  p_payload jsonb,
  p_key text,
  p_required boolean,
  p_max_length integer
)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  v_type text := pg_catalog.jsonb_typeof(p_payload -> p_key);
  v_value text;
BEGIN
  IF v_type IS NULL OR v_type = 'null' THEN
    v_value := NULL;
  ELSIF v_type = 'string' THEN
    v_value := NULLIF(pg_catalog.btrim(p_payload ->> p_key), '');
  ELSE
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_field', DETAIL = p_key;
  END IF;

  IF p_required AND v_value IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_field', DETAIL = p_key;
  END IF;

  -- Mesmo limite do CHECK da tabela, checado ANTES do INSERT/UPDATE: o erro
  -- de CHECK do Postgres traria a linha inteira no DETAIL ("Failing row
  -- contains ..."), com PII; aqui o DETAIL e so o nome do campo.
  IF v_value IS NOT NULL AND pg_catalog.char_length(v_value) > p_max_length THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'field_too_long', DETAIL = p_key;
  END IF;

  RETURN v_value;
END;
$function$;

ALTER FUNCTION private.tenant_payload_text(jsonb, text, boolean, integer) OWNER TO postgres;
REVOKE ALL ON FUNCTION private.tenant_payload_text(jsonb, text, boolean, integer)
  FROM PUBLIC, anon, authenticated, service_role;

-- Numero do payload dentro de [min, max]; inteiro quando p_integer. null ou
-- ausente -> NULL.
CREATE OR REPLACE FUNCTION private.tenant_payload_number(
  p_payload jsonb,
  p_key text,
  p_min numeric,
  p_max numeric,
  p_integer boolean
)
RETURNS numeric
LANGUAGE plpgsql
IMMUTABLE
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  v_type text := pg_catalog.jsonb_typeof(p_payload -> p_key);
  v_value numeric;
BEGIN
  IF v_type IS NULL OR v_type = 'null' THEN
    RETURN NULL;
  END IF;
  IF v_type <> 'number' THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_field', DETAIL = p_key;
  END IF;

  v_value := (p_payload ->> p_key)::numeric;
  IF v_value < p_min
    OR v_value > p_max
    OR (p_integer AND v_value <> pg_catalog.trunc(v_value)) THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_field', DETAIL = p_key;
  END IF;

  RETURN v_value;
END;
$function$;

ALTER FUNCTION private.tenant_payload_number(jsonb, text, numeric, numeric, boolean) OWNER TO postgres;
REVOKE ALL ON FUNCTION private.tenant_payload_number(jsonb, text, numeric, numeric, boolean)
  FROM PUBLIC, anon, authenticated, service_role;

-- Validacoes de formato dos campos de tutor (mesmas regras das rotas, depois
-- da normalizacao que a rota ja faz: CPF so digitos, UF maiuscula).
CREATE OR REPLACE FUNCTION private.assert_tutor_field_formats(
  p_email text,
  p_cpf text,
  p_estado text
)
RETURNS void
LANGUAGE plpgsql
IMMUTABLE
SECURITY INVOKER
SET search_path = ''
AS $function$
BEGIN
  IF p_email IS NOT NULL AND p_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_field', DETAIL = 'email';
  END IF;
  IF p_cpf IS NOT NULL AND p_cpf !~ '^[0-9]{11}$' THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_field', DETAIL = 'cpf';
  END IF;
  IF p_estado IS NOT NULL AND p_estado !~ '^[A-Z]{2}$' THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_field', DETAIL = 'estado';
  END IF;
END;
$function$;

ALTER FUNCTION private.assert_tutor_field_formats(text, text, text) OWNER TO postgres;
REVOKE ALL ON FUNCTION private.assert_tutor_field_formats(text, text, text)
  FROM PUBLIC, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- create_tutor
-- Chaves: nome*, telefone*, email, cpf, cep, endereco, cidade, estado,
-- lgpd_aceito (boolean; true grava lgpd_aceito_em = now()).
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.create_tutor(
  p_clinic_id uuid,
  p_actor_user_id uuid,
  p_payload jsonb
)
RETURNS TABLE (
  disposition text,
  tutor_id uuid
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_role text;
  v_id uuid;
  v_email text;
  v_cpf text;
  v_estado text;
  v_lgpd_type text;
BEGIN
  PERFORM private.assert_service_role_request();

  IF p_clinic_id IS NULL OR p_actor_user_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_request';
  END IF;

  v_role := private.clinical_actor_role(p_clinic_id, p_actor_user_id);
  IF v_role IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'clinic_not_found';
  END IF;

  PERFORM private.assert_tenant_payload_keys(
    p_payload,
    ARRAY['nome', 'telefone', 'email', 'cpf', 'cep', 'endereco', 'cidade', 'estado', 'lgpd_aceito']
  );

  v_lgpd_type := pg_catalog.jsonb_typeof(p_payload -> 'lgpd_aceito');
  IF v_lgpd_type IS NOT NULL AND v_lgpd_type NOT IN ('boolean', 'null') THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_field', DETAIL = 'lgpd_aceito';
  END IF;

  v_email := private.tenant_payload_text(p_payload, 'email', false, 254);
  v_cpf := private.tenant_payload_text(p_payload, 'cpf', false, 32);
  v_estado := pg_catalog.upper(private.tenant_payload_text(p_payload, 'estado', false, 2));
  PERFORM private.assert_tutor_field_formats(v_email, v_cpf, v_estado);

  INSERT INTO public.tutores AS t (
    nome, telefone, email, cpf, cep, endereco, cidade, estado,
    lgpd_aceito_em, clinic_id, created_by
  )
  VALUES (
    private.tenant_payload_text(p_payload, 'nome', true, 120),
    private.tenant_payload_text(p_payload, 'telefone', true, 32),
    v_email,
    v_cpf,
    private.tenant_payload_text(p_payload, 'cep', false, 16),
    private.tenant_payload_text(p_payload, 'endereco', false, 255),
    private.tenant_payload_text(p_payload, 'cidade', false, 120),
    v_estado,
    CASE WHEN v_lgpd_type = 'boolean' AND (p_payload ->> 'lgpd_aceito')::boolean
      THEN pg_catalog.now() ELSE NULL END,
    p_clinic_id,
    p_actor_user_id
  )
  RETURNING t.id INTO v_id;

  RETURN QUERY SELECT 'created'::text, v_id;
END;
$function$;

ALTER FUNCTION private.create_tutor(uuid, uuid, jsonb) OWNER TO postgres;
REVOKE ALL ON FUNCTION private.create_tutor(uuid, uuid, jsonb)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.create_tutor(uuid, uuid, jsonb)
  TO service_role;

CREATE OR REPLACE FUNCTION public.create_tutor(
  p_clinic_id uuid,
  p_actor_user_id uuid,
  p_payload jsonb
)
RETURNS TABLE (
  disposition text,
  tutor_id uuid
)
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT *
  FROM private.create_tutor(p_clinic_id, p_actor_user_id, p_payload);
$function$;

ALTER FUNCTION public.create_tutor(uuid, uuid, jsonb) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.create_tutor(uuid, uuid, jsonb)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.create_tutor(uuid, uuid, jsonb)
  TO service_role;

-- ---------------------------------------------------------------------------
-- update_tutor
-- Chaves: nome, telefone, email, cpf, cep, endereco, cidade, estado. So as
-- chaves presentes sao alteradas; null limpa campo opcional.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.update_tutor(
  p_clinic_id uuid,
  p_actor_user_id uuid,
  p_tutor_id uuid,
  p_payload jsonb
)
RETURNS TABLE (
  disposition text,
  tutor_id uuid
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_role text;
  v_current public.tutores%ROWTYPE;
  v_email text;
  v_cpf text;
  v_estado text;
BEGIN
  PERFORM private.assert_service_role_request();

  IF p_clinic_id IS NULL OR p_actor_user_id IS NULL OR p_tutor_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_request';
  END IF;

  v_role := private.clinical_actor_role(p_clinic_id, p_actor_user_id);
  IF v_role IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'tutor_not_found';
  END IF;

  PERFORM private.assert_tenant_payload_keys(
    p_payload,
    ARRAY['nome', 'telefone', 'email', 'cpf', 'cep', 'endereco', 'cidade', 'estado']
  );
  IF p_payload = '{}'::jsonb THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'empty_update';
  END IF;

  SELECT t.*
  INTO v_current
  FROM public.tutores AS t
  WHERE t.id = p_tutor_id
    AND t.clinic_id = p_clinic_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'tutor_not_found';
  END IF;

  v_email := CASE WHEN p_payload ? 'email'
    THEN private.tenant_payload_text(p_payload, 'email', false, 254) ELSE v_current.email END;
  v_cpf := CASE WHEN p_payload ? 'cpf'
    THEN private.tenant_payload_text(p_payload, 'cpf', false, 32) ELSE v_current.cpf END;
  v_estado := CASE WHEN p_payload ? 'estado'
    THEN pg_catalog.upper(private.tenant_payload_text(p_payload, 'estado', false, 2))
    ELSE v_current.estado END;
  PERFORM private.assert_tutor_field_formats(
    CASE WHEN p_payload ? 'email' THEN v_email END,
    CASE WHEN p_payload ? 'cpf' THEN v_cpf END,
    CASE WHEN p_payload ? 'estado' THEN v_estado END
  );

  UPDATE public.tutores AS t
  SET
    nome = CASE WHEN p_payload ? 'nome'
      THEN private.tenant_payload_text(p_payload, 'nome', true, 120) ELSE t.nome END,
    telefone = CASE WHEN p_payload ? 'telefone'
      THEN private.tenant_payload_text(p_payload, 'telefone', true, 32) ELSE t.telefone END,
    email = v_email,
    cpf = v_cpf,
    cep = CASE WHEN p_payload ? 'cep'
      THEN private.tenant_payload_text(p_payload, 'cep', false, 16) ELSE t.cep END,
    endereco = CASE WHEN p_payload ? 'endereco'
      THEN private.tenant_payload_text(p_payload, 'endereco', false, 255) ELSE t.endereco END,
    cidade = CASE WHEN p_payload ? 'cidade'
      THEN private.tenant_payload_text(p_payload, 'cidade', false, 120) ELSE t.cidade END,
    estado = v_estado
  WHERE t.id = p_tutor_id
    AND t.clinic_id = p_clinic_id;

  RETURN QUERY SELECT 'updated'::text, p_tutor_id;
END;
$function$;

ALTER FUNCTION private.update_tutor(uuid, uuid, uuid, jsonb) OWNER TO postgres;
REVOKE ALL ON FUNCTION private.update_tutor(uuid, uuid, uuid, jsonb)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.update_tutor(uuid, uuid, uuid, jsonb)
  TO service_role;

CREATE OR REPLACE FUNCTION public.update_tutor(
  p_clinic_id uuid,
  p_actor_user_id uuid,
  p_tutor_id uuid,
  p_payload jsonb
)
RETURNS TABLE (
  disposition text,
  tutor_id uuid
)
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT *
  FROM private.update_tutor(p_clinic_id, p_actor_user_id, p_tutor_id, p_payload);
$function$;

ALTER FUNCTION public.update_tutor(uuid, uuid, uuid, jsonb) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.update_tutor(uuid, uuid, uuid, jsonb)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.update_tutor(uuid, uuid, uuid, jsonb)
  TO service_role;

-- ---------------------------------------------------------------------------
-- Campos de pet compartilhados por create/update.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.pet_payload_especie(p_payload jsonb)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  v_especie text := pg_catalog.lower(private.tenant_payload_text(p_payload, 'especie', true, 32));
BEGIN
  IF v_especie NOT IN ('canino', 'felino', 'equino', 'bovino', 'suino', 'ave', 'roedor', 'reptil', 'outro') THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_field', DETAIL = 'especie';
  END IF;
  RETURN v_especie;
END;
$function$;

ALTER FUNCTION private.pet_payload_especie(jsonb) OWNER TO postgres;
REVOKE ALL ON FUNCTION private.pet_payload_especie(jsonb)
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.pet_payload_status(p_payload jsonb)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  v_status text := pg_catalog.lower(private.tenant_payload_text(p_payload, 'status_paciente', false, 32));
BEGIN
  IF v_status IS NULL THEN
    RETURN NULL;
  END IF;
  IF v_status = 'obito' THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'death_workflow_required';
  END IF;
  IF v_status NOT IN ('ativo', 'em_tratamento', 'alta', 'inativo') THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_field', DETAIL = 'status_paciente';
  END IF;
  RETURN v_status;
END;
$function$;

ALTER FUNCTION private.pet_payload_status(jsonb) OWNER TO postgres;
REVOKE ALL ON FUNCTION private.pet_payload_status(jsonb)
  FROM PUBLIC, anon, authenticated, service_role;

-- Tutor informado no payload: UUID valido e da mesma clinica.
CREATE OR REPLACE FUNCTION private.pet_payload_tutor(p_payload jsonb, p_clinic_id uuid)
RETURNS uuid
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  v_text text := private.tenant_payload_text(p_payload, 'tutor_id', true, 36);
  v_tutor_id uuid;
BEGIN
  IF v_text !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_field', DETAIL = 'tutor_id';
  END IF;
  v_tutor_id := v_text::uuid;

  PERFORM 1
  FROM public.tutores AS t
  WHERE t.id = v_tutor_id
    AND t.clinic_id = p_clinic_id
  FOR KEY SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'tutor_not_found';
  END IF;

  RETURN v_tutor_id;
END;
$function$;

ALTER FUNCTION private.pet_payload_tutor(jsonb, uuid) OWNER TO postgres;
REVOKE ALL ON FUNCTION private.pet_payload_tutor(jsonb, uuid)
  FROM PUBLIC, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- create_pet
-- Chaves: nome*, tutor_id*, especie*, raca, idade_anos (0-40 inteiro),
-- idade_meses (0-11 inteiro), peso_atual (0.01-250), status_paciente
-- (ativo | em_tratamento | alta | inativo; padrao ativo).
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.create_pet(
  p_clinic_id uuid,
  p_actor_user_id uuid,
  p_payload jsonb
)
RETURNS TABLE (
  disposition text,
  pet_id uuid
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_role text;
  v_id uuid;
  v_tutor_id uuid;
  v_especie text;
  v_status text;
BEGIN
  PERFORM private.assert_service_role_request();

  IF p_clinic_id IS NULL OR p_actor_user_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_request';
  END IF;

  v_role := private.clinical_actor_role(p_clinic_id, p_actor_user_id);
  IF v_role IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'clinic_not_found';
  END IF;

  PERFORM private.assert_tenant_payload_keys(
    p_payload,
    ARRAY['nome', 'tutor_id', 'especie', 'raca', 'idade_anos', 'idade_meses', 'peso_atual', 'status_paciente']
  );

  v_status := COALESCE(private.pet_payload_status(p_payload), 'ativo');
  v_especie := private.pet_payload_especie(p_payload);
  v_tutor_id := private.pet_payload_tutor(p_payload, p_clinic_id);

  INSERT INTO public.pets AS p (
    nome, tutor_id, especie, raca, idade_anos, idade_meses, peso_atual,
    status_paciente, clinic_id, created_by
  )
  VALUES (
    private.tenant_payload_text(p_payload, 'nome', true, 120),
    v_tutor_id,
    v_especie,
    private.tenant_payload_text(p_payload, 'raca', false, 120),
    private.tenant_payload_number(p_payload, 'idade_anos', 0, 40, true)::integer,
    private.tenant_payload_number(p_payload, 'idade_meses', 0, 11, true)::integer,
    private.tenant_payload_number(p_payload, 'peso_atual', 0.01, 250, false),
    v_status,
    p_clinic_id,
    p_actor_user_id
  )
  RETURNING p.id INTO v_id;

  RETURN QUERY SELECT 'created'::text, v_id;
END;
$function$;

ALTER FUNCTION private.create_pet(uuid, uuid, jsonb) OWNER TO postgres;
REVOKE ALL ON FUNCTION private.create_pet(uuid, uuid, jsonb)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.create_pet(uuid, uuid, jsonb)
  TO service_role;

CREATE OR REPLACE FUNCTION public.create_pet(
  p_clinic_id uuid,
  p_actor_user_id uuid,
  p_payload jsonb
)
RETURNS TABLE (
  disposition text,
  pet_id uuid
)
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT *
  FROM private.create_pet(p_clinic_id, p_actor_user_id, p_payload);
$function$;

ALTER FUNCTION public.create_pet(uuid, uuid, jsonb) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.create_pet(uuid, uuid, jsonb)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.create_pet(uuid, uuid, jsonb)
  TO service_role;

-- ---------------------------------------------------------------------------
-- update_pet
-- Mesmas chaves do create, todas opcionais (so as presentes mudam).
-- p_expected_status (opcional): se informado e diferente do status atual ->
-- P0001 state_conflict. Pet em obito nao troca de status (P0001
-- death_status_immutable); demais campos de pet em obito seguem editaveis,
-- como hoje (a trigger de obito so barra transicao de status/data_obito).
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.update_pet(
  p_clinic_id uuid,
  p_actor_user_id uuid,
  p_pet_id uuid,
  p_payload jsonb,
  p_expected_status text DEFAULT NULL
)
RETURNS TABLE (
  disposition text,
  pet_id uuid
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_role text;
  v_current public.pets%ROWTYPE;
  v_status text;
  v_especie text;
  v_tutor_id uuid;
BEGIN
  PERFORM private.assert_service_role_request();

  IF p_clinic_id IS NULL OR p_actor_user_id IS NULL OR p_pet_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_request';
  END IF;

  v_role := private.clinical_actor_role(p_clinic_id, p_actor_user_id);
  IF v_role IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'pet_not_found';
  END IF;

  PERFORM private.assert_tenant_payload_keys(
    p_payload,
    ARRAY['nome', 'tutor_id', 'especie', 'raca', 'idade_anos', 'idade_meses', 'peso_atual', 'status_paciente']
  );
  IF p_payload = '{}'::jsonb THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'empty_update';
  END IF;

  -- Valida status antes de travar a linha: obito pedido -> 22023.
  IF p_payload ? 'status_paciente' THEN
    v_status := private.pet_payload_status(p_payload);
    IF v_status IS NULL THEN
      RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_field', DETAIL = 'status_paciente';
    END IF;
  END IF;

  SELECT p.*
  INTO v_current
  FROM public.pets AS p
  WHERE p.id = p_pet_id
    AND p.clinic_id = p_clinic_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'pet_not_found';
  END IF;

  IF p_expected_status IS NOT NULL
    AND v_current.status_paciente IS DISTINCT FROM p_expected_status THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'state_conflict';
  END IF;

  IF v_status IS NOT NULL AND v_current.status_paciente = 'obito' THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'death_status_immutable';
  END IF;

  IF p_payload ? 'especie' THEN
    v_especie := private.pet_payload_especie(p_payload);
  END IF;
  IF p_payload ? 'tutor_id' THEN
    v_tutor_id := private.pet_payload_tutor(p_payload, p_clinic_id);
  END IF;

  UPDATE public.pets AS p
  SET
    nome = CASE WHEN p_payload ? 'nome'
      THEN private.tenant_payload_text(p_payload, 'nome', true, 120) ELSE p.nome END,
    tutor_id = COALESCE(v_tutor_id, p.tutor_id),
    especie = COALESCE(v_especie, p.especie),
    raca = CASE WHEN p_payload ? 'raca'
      THEN private.tenant_payload_text(p_payload, 'raca', false, 120) ELSE p.raca END,
    idade_anos = CASE WHEN p_payload ? 'idade_anos'
      THEN private.tenant_payload_number(p_payload, 'idade_anos', 0, 40, true)::integer
      ELSE p.idade_anos END,
    idade_meses = CASE WHEN p_payload ? 'idade_meses'
      THEN private.tenant_payload_number(p_payload, 'idade_meses', 0, 11, true)::integer
      ELSE p.idade_meses END,
    peso_atual = CASE WHEN p_payload ? 'peso_atual'
      THEN private.tenant_payload_number(p_payload, 'peso_atual', 0.01, 250, false)
      ELSE p.peso_atual END,
    status_paciente = COALESCE(v_status, p.status_paciente)
  WHERE p.id = p_pet_id
    AND p.clinic_id = p_clinic_id;

  RETURN QUERY SELECT 'updated'::text, p_pet_id;
END;
$function$;

ALTER FUNCTION private.update_pet(uuid, uuid, uuid, jsonb, text) OWNER TO postgres;
REVOKE ALL ON FUNCTION private.update_pet(uuid, uuid, uuid, jsonb, text)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.update_pet(uuid, uuid, uuid, jsonb, text)
  TO service_role;

CREATE OR REPLACE FUNCTION public.update_pet(
  p_clinic_id uuid,
  p_actor_user_id uuid,
  p_pet_id uuid,
  p_payload jsonb,
  p_expected_status text DEFAULT NULL
)
RETURNS TABLE (
  disposition text,
  pet_id uuid
)
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT *
  FROM private.update_pet(p_clinic_id, p_actor_user_id, p_pet_id, p_payload, p_expected_status);
$function$;

ALTER FUNCTION public.update_pet(uuid, uuid, uuid, jsonb, text) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.update_pet(uuid, uuid, uuid, jsonb, text)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.update_pet(uuid, uuid, uuid, jsonb, text)
  TO service_role;

COMMIT;
