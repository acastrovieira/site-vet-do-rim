-- ITER-003 (Sprint 3) — AC4 / D2: allowlist PERMANENTE das policies de
-- storage.objects e prova de que a checagem acusa drift.
--
-- Permanente: is_empty(private.storage_policy_drift()) roda a cada CI, entao
-- qualquer migration futura que crie, remova ou afrouxe policy em
-- storage.objects fica vermelha aqui (nao so na migration 20261202120000).
-- Negativos: dentro desta transacao (ROLLBACK no fim) cria policy extra,
-- afrouxa o corpo e os papeis de uma policy aprovada e remove outra; a
-- funcao acusa e private.assert_storage_policy_allowlist() (a mesma chamada
-- pela migration) aborta com storage_policy_drift. Nada persiste.
-- ADV-06 (20261202120600): espaco dentro de literal deixa de ser ignorado e o
-- helper private.can_access_reserved_laudo_object (corpo, SECURITY DEFINER,
-- EXECUTE) entra no drift.

BEGIN;
SELECT plan(26);

-- ---------------------------------------------------------------------------
-- Catalogo e privilegios
-- ---------------------------------------------------------------------------
SELECT ok(
  (SELECT NOT p.prosecdef
          AND pg_get_userbyid(p.proowner) = 'postgres'
          AND coalesce(array_to_string(p.proconfig, ','), '') IN ('search_path=', 'search_path=""', 'search_path=''''')
   FROM pg_proc AS p
   WHERE p.oid = 'private.storage_policy_drift()'::regprocedure),
  'storage_policy_drift: SECURITY INVOKER, dono postgres, search_path vazio'
);

SELECT ok(
  NOT has_function_privilege('anon', 'private.storage_policy_drift()', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'private.storage_policy_drift()', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'private.assert_storage_policy_allowlist()', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'private.assert_storage_policy_allowlist()', 'EXECUTE'),
  'funcoes de drift nao sao executaveis por anon nem authenticated'
);

SELECT ok(
  has_function_privilege('service_role', 'private.storage_policy_drift()', 'EXECUTE'),
  'service_role pode consultar o drift (verificacao operacional)'
);

-- ---------------------------------------------------------------------------
-- Estado permanente: exatamente a lista aprovada.
-- ---------------------------------------------------------------------------
SELECT is_empty(
  'SELECT * FROM private.storage_policy_drift()',
  'storage.objects tem exatamente as policies aprovadas (P-07), com corpo, comando e papeis aprovados'
);

SELECT is(
  (SELECT string_agg(policyname::text || ' ' || cmd, ', ' ORDER BY policyname::text)
   FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects'),
  'reserved_read_laudos SELECT, reserved_upload_laudos INSERT',
  'conjunto de policies de storage.objects = {reserved_read_laudos SELECT, reserved_upload_laudos INSERT}'
);

SELECT lives_ok(
  'SELECT private.assert_storage_policy_allowlist()',
  'a checagem da migration passa no banco limpo'
);

-- ---------------------------------------------------------------------------
-- Negativo 1: policy extra.
-- ---------------------------------------------------------------------------
CREATE POLICY iter003_tmp_extra ON storage.objects
  FOR SELECT TO authenticated USING (true);

SELECT results_eq(
  'SELECT * FROM private.storage_policy_drift()',
  $$VALUES ('unexpected:iter003_tmp_extra'::text)$$,
  'policy extra e acusada pelo nome'
);

SELECT throws_ok(
  'SELECT private.assert_storage_policy_allowlist()',
  'P0001', 'storage_policy_drift',
  'a checagem da migration aborta com policy extra'
);

DROP POLICY iter003_tmp_extra ON storage.objects;

SELECT is_empty(
  'SELECT * FROM private.storage_policy_drift()',
  'sem a policy extra, volta a ficar limpo'
);

-- ---------------------------------------------------------------------------
-- Negativo 2: policy aprovada com nome certo e corpo frouxo.
-- ---------------------------------------------------------------------------
DROP POLICY reserved_read_laudos ON storage.objects;
CREATE POLICY reserved_read_laudos ON storage.objects
  FOR SELECT TO authenticated USING (true);

SELECT results_eq(
  'SELECT * FROM private.storage_policy_drift()',
  $$VALUES ('altered:reserved_read_laudos'::text)$$,
  'policy aprovada recriada com USING (true) e acusada'
);

ALTER POLICY reserved_read_laudos ON storage.objects
  USING (
    (bucket_id = 'laudos'
      AND private.can_access_reserved_laudo_object(name, ARRAY['vet', 'clinic_admin']::text[], false))
    OR true
  );

SELECT results_eq(
  'SELECT * FROM private.storage_policy_drift()',
  $$VALUES ('altered:reserved_read_laudos'::text)$$,
  'corpo aprovado com "OR true" anexado e acusado (comparacao exata, nao por substring)'
);

ALTER POLICY reserved_read_laudos ON storage.objects
  USING (
    bucket_id = 'laudos'
    AND private.can_access_reserved_laudo_object(name, ARRAY['vet', 'clinic_admin']::text[], false)
  );

SELECT is_empty(
  'SELECT * FROM private.storage_policy_drift()',
  'corpo aprovado restaurado: limpo de novo'
);

-- Negativo 3: papeis ampliados.
ALTER POLICY reserved_read_laudos ON storage.objects TO authenticated, anon;

SELECT results_eq(
  'SELECT * FROM private.storage_policy_drift()',
  $$VALUES ('altered:reserved_read_laudos'::text)$$,
  'policy aprovada estendida a anon e acusada'
);

ALTER POLICY reserved_read_laudos ON storage.objects TO authenticated;

-- Negativo 4: policy de upload com flag de reserva desligada (sem exigir pendente).
ALTER POLICY reserved_upload_laudos ON storage.objects
  WITH CHECK (
    bucket_id = 'laudos'
    AND private.can_access_reserved_laudo_object(name, ARRAY['vet', 'clinic_admin']::text[], false)
  );

SELECT results_eq(
  'SELECT * FROM private.storage_policy_drift()',
  $$VALUES ('altered:reserved_upload_laudos'::text)$$,
  'upload sem exigir reserva pendente e acusado'
);

ALTER POLICY reserved_upload_laudos ON storage.objects
  WITH CHECK (
    bucket_id = 'laudos'
    AND private.can_access_reserved_laudo_object(name, ARRAY['vet', 'clinic_admin']::text[], true)
  );

SELECT is_empty(
  'SELECT * FROM private.storage_policy_drift()',
  'upload restaurado: limpo de novo'
);

-- ---------------------------------------------------------------------------
-- ADV-06 (20261202120600): espaco dentro de literal e corpo do helper.
-- ---------------------------------------------------------------------------
SELECT is(
  private.sql_squash_outside_literals($$ ( bucket_id = 'lau dos'::text )  AND "a b" = x $$),
  $$(bucket_id='lau dos'::text)AND"a b"=x$$,
  'ADV-06a: normalizacao remove espaco so FORA de literais e identificadores entre aspas'
);

SAVEPOINT adv06;

ALTER POLICY reserved_read_laudos ON storage.objects
  USING (
    bucket_id = 'lau dos'
    AND private.can_access_reserved_laudo_object(name, ARRAY['vet', 'clinic_admin']::text[], false)
  );

SELECT results_eq(
  'SELECT * FROM private.storage_policy_drift()',
  $$VALUES ('altered:reserved_read_laudos'::text)$$,
  'ADV-06a: bucket reescrito com espaco dentro do literal (''lau dos'') e acusado'
);

ROLLBACK TO SAVEPOINT adv06;

CREATE OR REPLACE FUNCTION private.can_access_reserved_laudo_object(
  p_object_name text,
  p_allowed_roles text[],
  p_require_pending boolean
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$ SELECT true $fn$;

SELECT results_eq(
  'SELECT * FROM private.storage_policy_drift()',
  $$VALUES ('altered:private.can_access_reserved_laudo_object'::text)$$,
  'ADV-06b: helper de storage trocado por SELECT true e acusado (mesmo com policies intactas)'
);

SELECT throws_ok(
  'SELECT private.assert_storage_policy_allowlist()',
  'P0001', 'storage_policy_drift',
  'ADV-06b: a checagem da migration aborta com o helper frouxo'
);

ROLLBACK TO SAVEPOINT adv06;

GRANT EXECUTE ON FUNCTION private.can_access_reserved_laudo_object(text, text[], boolean) TO anon;

SELECT results_eq(
  'SELECT * FROM private.storage_policy_drift()',
  $$VALUES ('altered:private.can_access_reserved_laudo_object'::text)$$,
  'ADV-06b: helper executavel por anon e acusado'
);

ROLLBACK TO SAVEPOINT adv06;

ALTER FUNCTION private.can_access_reserved_laudo_object(text, text[], boolean) SECURITY INVOKER;

SELECT results_eq(
  'SELECT * FROM private.storage_policy_drift()',
  $$VALUES ('altered:private.can_access_reserved_laudo_object'::text)$$,
  'ADV-06b: helper sem SECURITY DEFINER e acusado'
);

ROLLBACK TO SAVEPOINT adv06;

SELECT ok(
  has_function_privilege('authenticated', 'private.can_access_reserved_laudo_object(text, text[], boolean)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'private.can_access_reserved_laudo_object(text, text[], boolean)', 'EXECUTE'),
  'ADV-09 INFO-d: helper executavel por authenticated (exigido: a policy roda como quem consulta) e nao por anon'
);

SELECT is_empty(
  'SELECT * FROM private.storage_policy_drift()',
  'ADV-06: helper e policies restaurados: limpo de novo'
);

-- Negativo 5: policy aprovada ausente.
DROP POLICY reserved_upload_laudos ON storage.objects;

SELECT results_eq(
  'SELECT * FROM private.storage_policy_drift()',
  $$VALUES ('missing:reserved_upload_laudos'::text)$$,
  'policy aprovada ausente e acusada'
);

SELECT throws_ok(
  'SELECT private.assert_storage_policy_allowlist()',
  'P0001', 'storage_policy_drift',
  'a checagem da migration aborta com policy aprovada ausente'
);

-- A saida da checagem nao carrega expressao nem dado de linha: so rotulos.
SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM private.storage_policy_drift() AS d
    WHERE d !~ '^(unexpected|missing|altered|rls_disabled):[a-z0-9_.]+$'
  ),
  'drift devolve so rotulo:nome (sem expressao)'
);

SELECT * FROM finish();
ROLLBACK;
