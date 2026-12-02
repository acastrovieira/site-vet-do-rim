-- ITER-003 — SQL de ROLLBACK de banco (anexo do runbook de aplicação da
-- ITER-003; insumo SQL entregue pelo @data-engineer na Onda 1).
--
-- !!! AVISO: ESTE ROLLBACK REABRE A ESCRITA DIRETA PELA DATA API !!!
-- A seção M5 devolve INSERT/UPDATE por coluna a `authenticated` nas cinco
-- tabelas clínicas (inclui `recepcao` e `clinic_id` gravável sob RLS): reabre
-- o achado P1 da auditoria (escrita direta). A seção M2 remove a regra
-- "clínica ativa exige clinic_admin": a PROD-2 deixa de ser imposta pelo
-- banco. A seção M1/M7 remove o preflight de storage (drift de policies e do
-- helper). Só rode sabendo disso; registre o incidente e planeje o
-- forward-fix que fecha de novo.
--
-- Reverter SÓ a M5 (caso provável de incidente: app antigo precisando gravar
-- direto): copie apenas o bloco "===== M5" para a migration nova. As RPCs,
-- a regra de admin, o drift e a M7 continuam valendo; o aviso acima vale
-- igual para a escrita direta.
--
-- USO SOMENTE EM INCIDENTE e com confirmação explícita do dono. Prefira
-- forward-fix. Antes de rodar:
--   1. Volte o app (rotas tutores/pets, auth/confirmar, active-clinic) para a
--      versão anterior à ITER-003. O app antigo grava tutores/pets direto pela
--      Data API (por isso a seção M5 devolve os GRANTs) e não chama as RPCs.
--   2. Aplique este arquivo como MIGRATION NOVA (copie para
--      supabase/migrations/<timestamp>_iter003_rollback.sql, registre no
--      manifesto, revise e aplique pelo fluxo normal). Não rode solto no SQL
--      Editor.
--   3. Depois, rode web/scripts/staging-audit/sql/09-iter003-blindagem.sql:
--      I3-07 volta a listar a escrita direta, I3-08 = 0, I3-10 = 0,
--      I3-10b = 1 (só a tabela de guarda fica).
--
-- Testado localmente em 2026-12-02 (replay das 43 migrations + este arquivo
-- + checagens de catálogo; banco restaurado com supabase db reset).
-- Retestado em 2026-12-02 com as 44 migrations (inclui M7 = 20261202120600):
-- aplicado com ON_ERROR_STOP; 09 mostrou I3-07 = 10 grants de escrita
-- direta, I3-08 = 0, I3-10 = 0, I3-10b = 1; as 5 funções private
-- substituídas/criadas pela M7 removidas; banco restaurado com db reset.
--
-- O que este SQL faz (M1..M7 = 20261202120000..120600):
--   M7: (20261202120600, revisão adversarial) as funções que ela substituiu
--       (enforce_active_clinic_admin, storage_policy_drift,
--       tenant_payload_text, assert_tenant_payload_keys) já são removidas
--       pelas seções M4, M2 e M1; a seção M7 remove o normalizador
--       private.sql_squash_outside_literals.
--   M6: remove as funções do contador sem sessão e restaura
--       public.consume_clinical_rate_limit (cópia sem alteração do corpo de
--       20261118120000; o escopo active_clinic_switch deixa de existir).
--   M5: devolve a authenticated os GRANTs por coluna de INSERT/UPDATE nas
--       cinco tabelas (cópia de 20261118120000_security_audit_total_hardening.sql:606-650).
--       As policies de INSERT/UPDATE nunca foram removidas.
--   M4: remove as RPCs create/update de tutor e pet e seus helpers.
--   M2: remove as duas constraint triggers e a função da regra "clínica ativa
--       exige admin".
--   M1: remove as funções de checagem de drift de storage.objects.
--
-- O que NÃO é revertido (por desenho):
--   * M3 (CHECKs de tamanho): ficam. Têm os mesmos limites das rotas antigas,
--     então não quebram o app anterior. Remover CHECK é reversível, mas não há
--     ganho; se o dono quiser, ALTER TABLE ... DROP CONSTRAINT chk_<tabela>_<coluna>_len.
--   * A tabela private.clinic_admin_guard (M7) fica: sem GRANT a ninguém,
--     só (clinic_id, version), sem dado de negócio; sem a trigger da M2
--     ninguém grava nela. Remover tabela exige aprovação do dono
--     (DROP TABLE private.clinic_admin_guard;).
--   * A tabela private.anonymous_rate_limit_windows fica (sem GRANT a ninguém,
--     só contadores com hash). Remover tabela exige aprovação do dono.
--   * Dados gravados pelas RPCs (tutores/pets criados ou editados) ficam: são
--     linhas válidas do mesmo formato.

BEGIN;

-- ===== M6 ===================================================================
DROP FUNCTION IF EXISTS public.consume_anonymous_rate_limit(text, text);
DROP FUNCTION IF EXISTS private.consume_anonymous_rate_limit(text, text);
DROP FUNCTION IF EXISTS private.purge_anonymous_rate_limit_windows(interval);

-- Copiado de 20261118120000_security_audit_total_hardening.sql (corpo vigente
-- antes da ITER-003), sem alteração.
CREATE OR REPLACE FUNCTION public.consume_clinical_rate_limit(p_scope text)
RETURNS TABLE(allowed boolean, retry_after_seconds integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'private', 'auth'
AS $function$
DECLARE
  v_actor_user_id uuid := auth.uid();
  v_limit integer;
  v_window_seconds integer;
  v_window_started_at timestamptz;
  v_request_count integer;
  v_now timestamptz := clock_timestamp();
BEGIN
  IF v_actor_user_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '28000', MESSAGE = 'unauthenticated';
  END IF;

  IF random() < 0.05 THEN
    DELETE FROM private.clinical_rate_limit_windows
    WHERE window_started_at < v_now - interval '5 minutes';
  END IF;

  CASE p_scope
    WHEN 'laudo_reserve' THEN v_limit := 10; v_window_seconds := 60;
    WHEN 'laudo_abandon' THEN v_limit := 10; v_window_seconds := 60;
    WHEN 'laudo_local_extraction' THEN v_limit := 20; v_window_seconds := 60;
    WHEN 'laudo_ai_parse' THEN v_limit := 5; v_window_seconds := 60;
    WHEN 'lab_export' THEN v_limit := 30; v_window_seconds := 60;
    WHEN 'pets_mutation' THEN v_limit := 30; v_window_seconds := 60;
    WHEN 'tutores_mutation' THEN v_limit := 30; v_window_seconds := 60;
    WHEN 'profile_mutation' THEN v_limit := 10; v_window_seconds := 60;
    ELSE RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_rate_limit_scope';
  END CASE;

  INSERT INTO private.clinical_rate_limit_windows AS rate_limit (
    scope, actor_user_id, window_started_at, request_count
  ) VALUES (p_scope, v_actor_user_id, v_now, 1)
  ON CONFLICT (scope, actor_user_id) DO UPDATE
  SET
    window_started_at = CASE
      WHEN rate_limit.window_started_at + make_interval(secs => v_window_seconds) <= v_now THEN v_now
      ELSE rate_limit.window_started_at
    END,
    request_count = CASE
      WHEN rate_limit.window_started_at + make_interval(secs => v_window_seconds) <= v_now THEN 1
      ELSE rate_limit.request_count + 1
    END
  RETURNING rate_limit.window_started_at, rate_limit.request_count
  INTO v_window_started_at, v_request_count;

  IF v_request_count <= v_limit THEN
    RETURN QUERY SELECT true, 0;
    RETURN;
  END IF;

  RETURN QUERY SELECT
    false,
    GREATEST(1, CEIL(EXTRACT(EPOCH FROM (
      (v_window_started_at + make_interval(secs => v_window_seconds)) - v_now
    )))::integer);
END;
$function$;

-- ===== M5 ===================================================================
-- !!! REABRE A ESCRITA DIRETA (achado P1 da auditoria): authenticated volta a
-- ter INSERT/UPDATE por coluna nas 5 tabelas, inclusive recepcao e clinic_id
-- gravável sob RLS. Só com confirmação explícita do dono. !!!
-- Copiado de 20261118120000_security_audit_total_hardening.sql:606-650.
GRANT INSERT (
  clinic_id, created_by, nome, cpf, telefone, email,
  cep, endereco, cidade, estado, lgpd_aceito_em
) ON TABLE public.tutores TO authenticated;

GRANT UPDATE (
  nome, cpf, telefone, email, cep, endereco,
  cidade, estado, lgpd_aceito_em, atualizado_em
) ON TABLE public.tutores TO authenticated;

GRANT INSERT (
  clinic_id, created_by, tutor_id, nome, especie, raca,
  idade_anos, idade_meses, peso_atual, status_paciente
) ON TABLE public.pets TO authenticated;

GRANT UPDATE (
  tutor_id, nome, especie, raca, idade_anos, idade_meses,
  peso_atual, status_paciente, atualizado_em
) ON TABLE public.pets TO authenticated;

GRANT INSERT (
  clinic_id, created_by, pet_id, tutor_id, status, observacoes
) ON TABLE public.triagens TO authenticated;

GRANT UPDATE (
  pet_id, tutor_id, status, observacoes, atualizado_em
) ON TABLE public.triagens TO authenticated;

GRANT INSERT (
  clinic_id, created_by, triagem_id, opt_out, canal, scheduled_at, sent_at
) ON TABLE public.follow_ups TO authenticated;

GRANT UPDATE (
  opt_out, canal, scheduled_at, sent_at, atualizado_em
) ON TABLE public.follow_ups TO authenticated;

GRANT INSERT (
  clinic_id, created_by, supabase_uid, nome, email, cargo,
  nivel_acesso, crmv, telefone, ativo, termos_aceitos_em
) ON TABLE public.colaboradores TO authenticated;

GRANT UPDATE (
  supabase_uid, nome, email, cargo, nivel_acesso,
  crmv, telefone, ativo, termos_aceitos_em, atualizado_em
) ON TABLE public.colaboradores TO authenticated;

-- ===== M4 ===================================================================
DROP FUNCTION IF EXISTS public.update_pet(uuid, uuid, uuid, jsonb, text);
DROP FUNCTION IF EXISTS private.update_pet(uuid, uuid, uuid, jsonb, text);
DROP FUNCTION IF EXISTS public.create_pet(uuid, uuid, jsonb);
DROP FUNCTION IF EXISTS private.create_pet(uuid, uuid, jsonb);
DROP FUNCTION IF EXISTS public.update_tutor(uuid, uuid, uuid, jsonb);
DROP FUNCTION IF EXISTS private.update_tutor(uuid, uuid, uuid, jsonb);
DROP FUNCTION IF EXISTS public.create_tutor(uuid, uuid, jsonb);
DROP FUNCTION IF EXISTS private.create_tutor(uuid, uuid, jsonb);
DROP FUNCTION IF EXISTS private.pet_payload_tutor(jsonb, uuid);
DROP FUNCTION IF EXISTS private.pet_payload_status(jsonb);
DROP FUNCTION IF EXISTS private.pet_payload_especie(jsonb);
DROP FUNCTION IF EXISTS private.assert_tutor_field_formats(text, text, text);
DROP FUNCTION IF EXISTS private.tenant_payload_number(jsonb, text, numeric, numeric, boolean);
DROP FUNCTION IF EXISTS private.tenant_payload_text(jsonb, text, boolean, integer);
DROP FUNCTION IF EXISTS private.assert_tenant_payload_keys(jsonb, text[]);
DROP FUNCTION IF EXISTS private.assert_service_role_request();

-- ===== M2 ===================================================================
-- !!! A PROD-2 (clínica ativa exige clinic_admin) deixa de ser imposta. !!!
DROP TRIGGER IF EXISTS ctrg_memberships_keep_active_admin ON public.clinic_memberships;
DROP TRIGGER IF EXISTS ctrg_clinics_active_requires_admin ON public.clinics;
DROP FUNCTION IF EXISTS private.enforce_active_clinic_admin();

-- ===== M1 ===================================================================
DROP FUNCTION IF EXISTS private.assert_storage_policy_allowlist();
DROP FUNCTION IF EXISTS private.storage_policy_drift();

-- ===== M7 ===================================================================
-- Depois do M1: storage_policy_drift (removida acima) usava o normalizador.
DROP FUNCTION IF EXISTS private.sql_squash_outside_literals(text);

COMMIT;
