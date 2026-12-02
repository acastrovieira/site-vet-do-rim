-- ITER-003 (Sprint 3) — M2: clinica ativa exige clinic_admin (AC5, AC6, D3).
--
-- Duas CONSTRAINT TRIGGERs adiaveis (DEFERRABLE INITIALLY DEFERRED) chamam
-- private.enforce_active_clinic_admin():
--   * public.clinics: AFTER INSERT OR UPDATE OF status, quando NEW.status =
--     'active' (criar clinica ativa ou reativar clinica suspensa);
--   * public.clinic_memberships: AFTER UPDATE OR DELETE, quando a linha ANTIGA
--     era clinic_admin ativo (remover, desativar, rebaixar ou mover de
--     clinica o admin).
-- A checagem roda no COMMIT (ou em SET CONSTRAINTS ... IMMEDIATE): criar a
-- clinica e o primeiro admin na mesma transacao continua possivel.
--
-- Regras (D3):
--   * SEM bypass por SESSION_USER nem por request.jwt.claim.role: vale para
--     postgres, service_role e qualquer papel.
--   * SEM aborto sobre dados existentes: a clinica padrao 'active' sem admin
--     criada por 20260718100100:114-116 existe em todo replay; esta migration
--     nao a toca e nao inventa admin (mesma regra de 20260718100100:145-151).
--     A trigger protege so mudancas futuras. Em producao, o runbook exige
--     ativas_sem_admin = 0 (PROD-2) ANTES do db push (AC6).
--   * Promover um vet a clinic_admin (passo de PROD-2) nao dispara a trigger de
--     membership (a linha antiga nao era admin), entao continua possivel
--     depois desta migration.
--   * A funcao trava a linha da clinica (FOR UPDATE) antes de contar admins:
--     duas transacoes concorrentes que removem cada uma um dos dois ultimos
--     admins sao serializadas e a segunda falha (T-ADM-2).
--   * Nome diferente do da cadeia superada (private.assert_active_clinic_has_admin).

BEGIN;

CREATE OR REPLACE FUNCTION private.enforce_active_clinic_admin()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_clinic_id uuid;
  v_status text;
BEGIN
  IF TG_TABLE_SCHEMA = 'public' AND TG_TABLE_NAME = 'clinics' THEN
    v_clinic_id := NEW.id;
  ELSIF TG_TABLE_SCHEMA = 'public' AND TG_TABLE_NAME = 'clinic_memberships' THEN
    v_clinic_id := OLD.clinic_id;
  ELSE
    RAISE EXCEPTION USING ERRCODE = '39P01', MESSAGE = 'unexpected_trigger_table';
  END IF;

  SELECT c.status
  INTO v_status
  FROM public.clinics AS c
  WHERE c.id = v_clinic_id
  FOR UPDATE;

  IF NOT FOUND OR v_status IS DISTINCT FROM 'active' THEN
    RETURN NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.clinic_memberships AS m
    WHERE m.clinic_id = v_clinic_id
      AND m.role = 'clinic_admin'
      AND m.status = 'active'
  ) THEN
    RAISE EXCEPTION USING
      ERRCODE = '23514',
      MESSAGE = 'active_clinic_requires_admin';
  END IF;

  RETURN NULL;
END;
$function$;

ALTER FUNCTION private.enforce_active_clinic_admin() OWNER TO postgres;
REVOKE ALL ON FUNCTION private.enforce_active_clinic_admin()
  FROM PUBLIC, anon, authenticated, service_role;

CREATE CONSTRAINT TRIGGER ctrg_clinics_active_requires_admin
  AFTER INSERT OR UPDATE OF status ON public.clinics
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW
  WHEN (NEW.status = 'active')
  EXECUTE FUNCTION private.enforce_active_clinic_admin();

CREATE CONSTRAINT TRIGGER ctrg_memberships_keep_active_admin
  AFTER UPDATE OR DELETE ON public.clinic_memberships
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW
  WHEN (OLD.role = 'clinic_admin' AND OLD.status = 'active')
  EXECUTE FUNCTION private.enforce_active_clinic_admin();

COMMIT;
