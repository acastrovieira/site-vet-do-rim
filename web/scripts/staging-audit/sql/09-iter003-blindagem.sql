-- ITER-003 / AC27 (e AC6, AC8, AC26) - Verificador SOMENTE LEITURA da
-- blindagem da Sprint 3. Serve de pre-checagem (antes do db push) e de
-- pos-checagem (depois), conforme docs/runbooks/iter-003-producao.sql.
--
-- Somente catalogo e contagens agregadas. Nenhum nome de pessoa, e-mail, id
-- de usuario, path de storage ou conteudo clinico e devolvido: so nomes de
-- objetos de schema (policies, tabelas, colunas, buckets) e numeros.
--
-- O SQL Editor do Supabase mostra apenas o resultado do ULTIMO comando. Para
-- ver a tabela, destaque somente o bloco entre os marcadores
-- ">>> SELECIONE DAQUI" e "<<< ATE AQUI" e use "Run selected".
-- Saida: (check_id, verificacao, resultado, esperado, status)
-- status: OK | ATENCAO | FALHA | INFO
-- "Pare" do runbook: qualquer FALHA em I3-01..I3-04 antes do db push.
BEGIN TRANSACTION READ ONLY;
SET LOCAL statement_timeout = '15s';
SET LOCAL lock_timeout = '3s';

-- >>> SELECIONE DAQUI
WITH approved (policyname, cmd, expr_kind, expr) AS (
  -- Mesma allowlist de private.storage_policy_drift()
  -- (supabase/migrations/20261202120000_iter003_storage_policy_preflight.sql,
  -- substituida em 20261202120600_iter003_adversarial_review_fixes.sql).
  VALUES
    ('reserved_upload_laudos', 'INSERT', 'with_check',
     '((bucket_id = ''laudos''::text) AND private.can_access_reserved_laudo_object(name, ARRAY[''vet''::text, ''clinic_admin''::text], true))'),
    ('reserved_read_laudos', 'SELECT', 'qual',
     '((bucket_id = ''laudos''::text) AND private.can_access_reserved_laudo_object(name, ARRAY[''vet''::text, ''clinic_admin''::text], false))')
),
raw_txt (k, txt) AS (
  -- Textos a normalizar: expressoes das policies, allowlist e corpo do helper.
  SELECT 'q:' || p.policyname, COALESCE(p.qual, '')
  FROM pg_catalog.pg_policies AS p
  WHERE p.schemaname = 'storage' AND p.tablename = 'objects'
  UNION ALL
  SELECT 'c:' || p.policyname, COALESCE(p.with_check, '')
  FROM pg_catalog.pg_policies AS p
  WHERE p.schemaname = 'storage' AND p.tablename = 'objects'
  UNION ALL
  SELECT 'a:' || a.policyname, a.expr FROM approved AS a
  UNION ALL
  SELECT 'h:helper', COALESCE(f.prosrc, '')
  FROM pg_catalog.pg_proc AS f
  WHERE f.oid = pg_catalog.to_regprocedure('private.can_access_reserved_laudo_object(text, text[], boolean)')
),
squashed AS (
  -- Mesma normalizacao de private.sql_squash_outside_literals()
  -- (20261202120600, ADV-06): remove espaco so FORA de literais '...' e de
  -- identificadores "..."; o conteudo dos literais e preservado. Inline porque
  -- a pre-checagem roda antes de a funcao existir.
  SELECT t.k, COALESCE((
    SELECT pg_catalog.string_agg(
      CASE WHEN r.m[1] ~ '^[''"]' THEN r.m[1]
           ELSE pg_catalog.regexp_replace(r.m[1], '\s+', '', 'g') END,
      '' ORDER BY r.ord)
    FROM pg_catalog.regexp_matches(t.txt, '(''(?:[^'']|'''')*''|"(?:[^"]|"")*"|[^''"]+)', 'g')
      WITH ORDINALITY AS r(m, ord)
  ), '') AS ns
  FROM raw_txt AS t
),
cur AS (
  SELECT
    p.policyname::text AS policyname,
    p.cmd::text AS cmd,
    p.permissive::text AS permissive,
    p.roles::text[] AS roles,
    (SELECT s.ns FROM squashed AS s WHERE s.k = 'q:' || p.policyname) AS qual_ns,
    (SELECT s.ns FROM squashed AS s WHERE s.k = 'c:' || p.policyname) AS check_ns
  FROM pg_catalog.pg_policies AS p
  WHERE p.schemaname = 'storage' AND p.tablename = 'objects'
),
helper AS (
  SELECT pg_catalog.to_regprocedure('private.can_access_reserved_laudo_object(text, text[], boolean)') AS oid
),
drift AS (
  SELECT 'unexpected:' || c.policyname AS d
  FROM cur AS c
  WHERE NOT EXISTS (SELECT 1 FROM approved AS a WHERE a.policyname = c.policyname)
  UNION ALL
  SELECT 'missing:' || a.policyname
  FROM approved AS a
  WHERE NOT EXISTS (SELECT 1 FROM cur AS c WHERE c.policyname = a.policyname)
  UNION ALL
  SELECT 'altered:' || c.policyname
  FROM cur AS c
  JOIN approved AS a ON a.policyname = c.policyname
  WHERE c.cmd IS DISTINCT FROM a.cmd
    OR c.permissive IS DISTINCT FROM 'PERMISSIVE'
    OR c.roles IS DISTINCT FROM ARRAY['authenticated']::text[]
    OR (a.expr_kind = 'qual' AND (c.qual_ns IS DISTINCT FROM (SELECT s.ns FROM squashed AS s WHERE s.k = 'a:' || a.policyname) OR c.check_ns <> ''))
    OR (a.expr_kind = 'with_check' AND (c.check_ns IS DISTINCT FROM (SELECT s.ns FROM squashed AS s WHERE s.k = 'a:' || a.policyname) OR c.qual_ns <> ''))
  UNION ALL
  SELECT 'rls_disabled:storage.objects'
  FROM pg_catalog.pg_class AS r
  WHERE r.oid = pg_catalog.to_regclass('storage.objects') AND NOT r.relrowsecurity
  UNION ALL
  SELECT 'missing:private.can_access_reserved_laudo_object'
  FROM helper AS h
  WHERE h.oid IS NULL
  UNION ALL
  -- Mesma assinatura aprovada do helper que 20261202120600 (ADV-06) verifica:
  -- se divergir aqui, o db push aborta na M7.
  SELECT 'altered:private.can_access_reserved_laudo_object'
  FROM helper AS h
  JOIN pg_catalog.pg_proc AS f ON f.oid = h.oid
  JOIN pg_catalog.pg_language AS l ON l.oid = f.prolang
  WHERE pg_catalog.md5((SELECT s.ns FROM squashed AS s WHERE s.k = 'h:helper'))
          IS DISTINCT FROM 'c994368a58ad4e1aa8411eb3011360da'
    OR l.lanname IS DISTINCT FROM 'sql'
    OR f.provolatile IS DISTINCT FROM 's'
    OR NOT f.prosecdef
    OR f.prorettype IS DISTINCT FROM 'boolean'::regtype
    OR pg_catalog.pg_get_userbyid(f.proowner) IS DISTINCT FROM 'postgres'
    OR COALESCE(pg_catalog.array_to_string(f.proconfig, ','), '')
         NOT IN ('search_path=', 'search_path=""', 'search_path=''''')
    OR pg_catalog.has_function_privilege('anon', f.oid, 'EXECUTE')
    OR NOT pg_catalog.has_function_privilege('authenticated', f.oid, 'EXECUTE')
),
storage_other AS (
  SELECT pg_catalog.string_agg(p.tablename || ':' || p.policyname, ', ' ORDER BY p.tablename, p.policyname) AS names,
         count(*) AS n
  FROM pg_catalog.pg_policies AS p
  WHERE p.schemaname = 'storage' AND p.tablename <> 'objects'
),
clinic_admin AS (
  SELECT
    count(*) FILTER (WHERE c.status = 'active') AS ativas,
    count(*) FILTER (WHERE c.status = 'active' AND NOT EXISTS (
      SELECT 1 FROM public.clinic_memberships AS m
      WHERE m.clinic_id = c.id AND m.role = 'clinic_admin' AND m.status = 'active')) AS ativas_sem_admin
  FROM public.clinics AS c
),
len_limits (tbl, col, lim) AS (
  -- Mesmos limites de 20261202120200_iter003_tenant_text_limits.sql.
  VALUES
    ('tutores', 'nome', 120), ('tutores', 'telefone', 32), ('tutores', 'email', 254),
    ('tutores', 'cpf', 32), ('tutores', 'cep', 16), ('tutores', 'endereco', 255),
    ('tutores', 'cidade', 120), ('tutores', 'estado', 2), ('tutores', 'lgpd_ip', 64),
    ('pets', 'nome', 120), ('pets', 'especie', 32), ('pets', 'raca', 120),
    ('triagens', 'observacoes', 4000), ('triagens', 'status', 32),
    ('follow_ups', 'canal', 32),
    ('colaboradores', 'nome', 120), ('colaboradores', 'email', 254), ('colaboradores', 'cargo', 120),
    ('colaboradores', 'crmv', 32), ('colaboradores', 'telefone', 32)
),
len_counts AS (
  SELECT 'tutores.nome' AS col, count(*) FILTER (WHERE char_length(nome) > 120) AS n FROM public.tutores
  UNION ALL SELECT 'tutores.telefone', count(*) FILTER (WHERE char_length(telefone) > 32) FROM public.tutores
  UNION ALL SELECT 'tutores.email', count(*) FILTER (WHERE char_length(email) > 254) FROM public.tutores
  UNION ALL SELECT 'tutores.cpf', count(*) FILTER (WHERE char_length(cpf) > 32) FROM public.tutores
  UNION ALL SELECT 'tutores.cep', count(*) FILTER (WHERE char_length(cep) > 16) FROM public.tutores
  UNION ALL SELECT 'tutores.endereco', count(*) FILTER (WHERE char_length(endereco) > 255) FROM public.tutores
  UNION ALL SELECT 'tutores.cidade', count(*) FILTER (WHERE char_length(cidade) > 120) FROM public.tutores
  UNION ALL SELECT 'tutores.estado', count(*) FILTER (WHERE char_length(estado) > 2) FROM public.tutores
  UNION ALL SELECT 'tutores.lgpd_ip', count(*) FILTER (WHERE char_length(lgpd_ip) > 64) FROM public.tutores
  UNION ALL SELECT 'pets.nome', count(*) FILTER (WHERE char_length(nome) > 120) FROM public.pets
  UNION ALL SELECT 'pets.especie', count(*) FILTER (WHERE char_length(especie) > 32) FROM public.pets
  UNION ALL SELECT 'pets.raca', count(*) FILTER (WHERE char_length(raca) > 120) FROM public.pets
  UNION ALL SELECT 'triagens.observacoes', count(*) FILTER (WHERE char_length(observacoes) > 4000) FROM public.triagens
  UNION ALL SELECT 'triagens.status', count(*) FILTER (WHERE char_length(status) > 32) FROM public.triagens
  UNION ALL SELECT 'follow_ups.canal', count(*) FILTER (WHERE char_length(canal) > 32) FROM public.follow_ups
  UNION ALL SELECT 'colaboradores.nome', count(*) FILTER (WHERE char_length(nome) > 120) FROM public.colaboradores
  UNION ALL SELECT 'colaboradores.email', count(*) FILTER (WHERE char_length(email) > 254) FROM public.colaboradores
  UNION ALL SELECT 'colaboradores.cargo', count(*) FILTER (WHERE char_length(cargo) > 120) FROM public.colaboradores
  UNION ALL SELECT 'colaboradores.crmv', count(*) FILTER (WHERE char_length(crmv) > 32) FROM public.colaboradores
  UNION ALL SELECT 'colaboradores.telefone', count(*) FILTER (WHERE char_length(telefone) > 32) FROM public.colaboradores
),
mig_ctx AS (
  SELECT pg_catalog.to_regclass('supabase_migrations.schema_migrations') IS NOT NULL
    AND pg_catalog.has_table_privilege(pg_catalog.to_regclass('supabase_migrations.schema_migrations'), 'SELECT') IS TRUE
    AS mig_ok
),
mig AS (
  SELECT pg_catalog.query_to_xml(
    CASE WHEN mig_ctx.mig_ok THEN
      'SELECT count(*) FILTER (WHERE version BETWEEN ''20261201120000'' AND ''20261201120500'') AS iter002,'
      || ' count(*) FILTER (WHERE version BETWEEN ''20261202120000'' AND ''20261202120600'') AS iter003,'
      || ' max(version) AS ultima'
      || ' FROM supabase_migrations.schema_migrations'
    ELSE 'SELECT NULL::bigint AS iter002' END,
    false, true, ''
  ) AS x
  FROM mig_ctx
),
mig_v AS (
  SELECT
    (pg_catalog.xpath('/row/iter002/text()', x))[1]::text AS iter002,
    (pg_catalog.xpath('/row/iter003/text()', x))[1]::text AS iter003,
    (pg_catalog.xpath('/row/ultima/text()', x))[1]::text AS ultima
  FROM mig
),
direct_write AS (
  SELECT pg_catalog.string_agg(r || ':' || t || ':' || p, ', ' ORDER BY r, t, p) AS grants, count(*) AS n
  FROM unnest(ARRAY['authenticated', 'anon']) AS r
  CROSS JOIN unnest(ARRAY['tutores', 'pets', 'triagens', 'follow_ups', 'colaboradores']) AS t
  CROSS JOIN unnest(ARRAY['INSERT', 'UPDATE']) AS p
  WHERE pg_catalog.has_any_column_privilege(r, pg_catalog.to_regclass('public.' || t), p)
),
legacy AS (
  SELECT
    pg_catalog.to_regclass('public.subscriptions') IS NOT NULL AS subscriptions,
    pg_catalog.to_regprocedure('public.current_user_is_admin()') IS NOT NULL AS cuia,
    (SELECT count(*) FROM storage.buckets WHERE id = 'assets') AS assets_bucket,
    (SELECT count(*) FROM storage.buckets WHERE id = 'assets' AND public) AS assets_public,
    (SELECT count(*) FROM storage.objects WHERE bucket_id = 'assets') AS assets_objetos
),
legacy_deps AS (
  -- PROD-3: quem depende de public.subscriptions e de
  -- public.current_user_is_admin() (somente nomes de objetos de schema).
  SELECT
    (SELECT pg_catalog.string_agg(DISTINCT d.classid::regclass::text || ':' ||
              COALESCE(pg_catalog.pg_describe_object(d.classid, d.objid, d.objsubid), '?'), ' | ')
     FROM pg_catalog.pg_depend AS d
     WHERE d.refobjid = pg_catalog.to_regclass('public.subscriptions')
       AND d.deptype = 'n'
       AND d.classid <> 'pg_catalog.pg_class'::regclass) AS dep_subscriptions,
    (SELECT pg_catalog.string_agg(DISTINCT pg_catalog.pg_describe_object(d.classid, d.objid, d.objsubid), ' | ')
     FROM pg_catalog.pg_depend AS d
     WHERE d.refobjid = pg_catalog.to_regprocedure('public.current_user_is_admin()')
       AND d.deptype = 'n') AS dep_cuia,
    (SELECT pg_catalog.string_agg(p.schemaname || '.' || p.tablename || ':' || p.policyname, ', ')
     FROM pg_catalog.pg_policies AS p
     WHERE COALESCE(p.qual, '') || COALESCE(p.with_check, '') LIKE '%current_user_is_admin%'
       AND COALESCE(p.qual, '') || COALESCE(p.with_check, '') NOT LIKE '%private.current_user_is_admin%') AS policies_cuia,
    (SELECT pg_catalog.string_agg(c.conrelid::regclass::text || ':' || c.conname, ', ')
     FROM pg_catalog.pg_constraint AS c
     WHERE c.confrelid = pg_catalog.to_regclass('public.subscriptions')) AS fks_para_subscriptions
),
post AS (
  SELECT
    (SELECT count(*) FROM pg_catalog.pg_trigger AS t
     WHERE t.tgname IN ('ctrg_clinics_active_requires_admin', 'ctrg_memberships_keep_active_admin')
       AND t.tgdeferrable AND t.tginitdeferred AND t.tgenabled = 'O') AS triggers_admin,
    (SELECT count(*) FROM pg_catalog.pg_constraint
     WHERE conname ~ '^chk_(tutores|pets|triagens|follow_ups|colaboradores)_[a-z_]+_len$' AND convalidated) AS checks_len,
    (SELECT count(*) FROM pg_catalog.pg_proc AS p JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public'
       AND p.proname IN ('create_tutor', 'update_tutor', 'create_pet', 'update_pet', 'consume_anonymous_rate_limit')
       AND pg_catalog.has_function_privilege('service_role', p.oid, 'EXECUTE')
       AND NOT pg_catalog.has_function_privilege('authenticated', p.oid, 'EXECUTE')
       AND NOT pg_catalog.has_function_privilege('anon', p.oid, 'EXECUTE')) AS rpcs_service_only,
    (CASE WHEN pg_catalog.to_regclass('private.clinic_admin_guard') IS NOT NULL THEN 1 ELSE 0 END
     + CASE WHEN pg_catalog.to_regprocedure('private.sql_squash_outside_literals(text)') IS NOT NULL THEN 1 ELSE 0 END) AS m7_objetos
)
SELECT * FROM (
  SELECT 'I3-01' AS check_id, 'policies de storage.objects e helper can_access_reserved_laudo_object = aprovados (M1/M7 abortam se divergir)' AS verificacao,
         COALESCE((SELECT pg_catalog.string_agg(d, ', ' ORDER BY d) FROM drift), 'nenhuma divergencia') AS resultado,
         'nenhuma divergencia' AS esperado,
         CASE WHEN EXISTS (SELECT 1 FROM drift) THEN 'FALHA' ELSE 'OK' END AS status
  UNION ALL
  SELECT 'I3-02', 'policies em outras tabelas do schema storage (D2.4)',
         COALESCE(names, 'nenhuma'), 'nenhuma',
         CASE WHEN n > 0 THEN 'FALHA' ELSE 'OK' END
  FROM storage_other
  UNION ALL
  SELECT 'I3-03', 'clinicas ativas sem clinic_admin ativo (PROD-2 antes da M2)',
         ativas_sem_admin::text || ' de ' || ativas::text || ' ativas', '0',
         CASE WHEN ativas_sem_admin > 0 THEN 'FALHA' ELSE 'OK' END
  FROM clinic_admin
  UNION ALL
  SELECT 'I3-04', 'linhas acima dos limites de tamanho (M3; VALIDATE abortaria)',
         COALESCE((SELECT pg_catalog.string_agg(col || '=' || n, ', ' ORDER BY col) FROM len_counts WHERE n > 0), 'nenhuma'),
         'nenhuma (' || (SELECT count(*) FROM len_limits)::text || ' colunas conferidas)',
         CASE WHEN EXISTS (SELECT 1 FROM len_counts WHERE n > 0) THEN 'FALHA' ELSE 'OK' END
  UNION ALL
  SELECT 'I3-05', 'migrations da ITER-002 aplicadas (dependencia de ordem)',
         COALESCE(iter002, 'sem acesso') || ' de 6; ultima=' || COALESCE(ultima, '?'),
         'antes: 0 ou 6 (db push aplica pendentes em ordem); depois: 6', 'INFO'
  FROM mig_v
  UNION ALL
  SELECT 'I3-06', 'migrations da ITER-003 aplicadas',
         COALESCE(iter003, 'sem acesso') || ' de 7', 'antes: 0; depois: 7', 'INFO'
  FROM mig_v
  UNION ALL
  SELECT 'I3-07', 'INSERT/UPDATE de authenticated/anon nas 5 tabelas (M5)',
         CASE WHEN n = 0 THEN 'nenhum' ELSE n::text || ': ' || grants END,
         'antes: existe (escrita direta); depois: nenhum',
         CASE WHEN n = 0 THEN 'OK' ELSE 'INFO' END
  FROM direct_write
  UNION ALL
  SELECT 'I3-08', 'constraint triggers de clinica ativa exige admin (M2)',
         triggers_admin::text, 'antes: 0; depois: 2', 'INFO' FROM post
  UNION ALL
  SELECT 'I3-09', 'CHECKs de tamanho validados (M3)',
         checks_len::text, 'antes: 0; depois: 20', 'INFO' FROM post
  UNION ALL
  SELECT 'I3-10', 'RPCs novas executaveis so por service_role (M4, M6)',
         rpcs_service_only::text, 'antes: 0; depois: 5', 'INFO' FROM post
  UNION ALL
  SELECT 'I3-10b', 'M7 (revisao adversarial): guarda de admin e normalizador do drift de storage',
         m7_objetos::text, 'antes: 0; depois: 2', 'INFO' FROM post
  UNION ALL
  SELECT 'I3-11', 'legado: public.subscriptions existe (PROD-3)',
         CASE WHEN subscriptions THEN 'sim' ELSE 'nao' END, 'nao (depois do PROD-3)',
         CASE WHEN subscriptions THEN 'ATENCAO' ELSE 'OK' END FROM legacy
  UNION ALL
  SELECT 'I3-12', 'legado: public.current_user_is_admin() existe (PROD-3)',
         CASE WHEN cuia THEN 'sim' ELSE 'nao' END, 'nao (depois do PROD-3)',
         CASE WHEN cuia THEN 'ATENCAO' ELSE 'OK' END FROM legacy
  UNION ALL
  SELECT 'I3-13', 'legado: bucket assets (PROD-4)',
         'existe=' || assets_bucket || ', publico=' || assets_public || ', objetos=' || assets_objetos,
         'existe=0 (depois do PROD-4); antes de remover: objetos=0',
         CASE WHEN assets_bucket = 0 THEN 'OK' WHEN assets_objetos > 0 THEN 'FALHA' ELSE 'ATENCAO' END FROM legacy
  UNION ALL
  SELECT 'I3-14', 'dependencias de public.subscriptions (pg_depend, FKs)',
         COALESCE(dep_subscriptions, 'nenhuma') || ' / FKs: ' || COALESCE(fks_para_subscriptions, 'nenhuma'),
         'conferir antes do DROP do PROD-3', 'INFO' FROM legacy_deps
  UNION ALL
  SELECT 'I3-15', 'dependencias de public.current_user_is_admin() (pg_depend, policies)',
         COALESCE(dep_cuia, 'nenhuma') || ' / policies: ' || COALESCE(policies_cuia, 'nenhuma'),
         'conferir antes do DROP do PROD-3', 'INFO' FROM legacy_deps
) AS out
ORDER BY check_id;
-- <<< ATE AQUI

ROLLBACK;
