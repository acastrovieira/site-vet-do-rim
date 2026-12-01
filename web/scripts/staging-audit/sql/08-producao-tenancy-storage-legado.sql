-- ITER-000 / AC1 (e)(f)(g) - Conferencia de producao: policies de
-- storage.objects, clinicas/memberships e indicios de compartilhamento do
-- projeto Supabase com o app legado (vet-do-rim-analise-laboratorial, que
-- declara apenas public.profiles e public.subscriptions).
--
-- Somente catalogo e contagens agregadas. Nenhum nome de clinica, e-mail,
-- id de usuario ou caminho de arquivo e devolvido. Os textos de policy sao
-- expressoes do catalogo (nao contem dados de linha). Nomes de tabela,
-- coluna, funcao e bucket sao metadados de schema; mesmo assim UUIDs e
-- e-mails sao mascarados nas listas, e literais longos, numeros longos e
-- JWTs sao mascarados nas expressoes de policy.
--
-- Limitacao conhecida: P-09.5 compara funcoes de public so pelo NOME, nao
-- pela assinatura (uma sobrecarga legada com nome igual a uma funcao do repo
-- nao aparece). O bloco de funcoes do 02 (P-10.b) compensa, listando todas
-- as assinaturas com SECURITY DEFINER e privilegios de EXECUTE.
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
    pg_catalog.to_regclass('public.clinics') IS NOT NULL
      AND pg_catalog.to_regclass('public.clinic_memberships') IS NOT NULL
      AND pg_catalog.has_table_privilege(pg_catalog.to_regclass('public.clinics'), 'SELECT') IS TRUE
      AND pg_catalog.has_table_privilege(pg_catalog.to_regclass('public.clinic_memberships'), 'SELECT') IS TRUE
      AS tenancy_ok,
    pg_catalog.to_regclass('public.profiles') IS NOT NULL
      AND pg_catalog.has_table_privilege(pg_catalog.to_regclass('public.profiles'), 'SELECT') IS TRUE
      AS profiles_ok,
    pg_catalog.to_regclass('public.subscriptions') IS NOT NULL
      AND pg_catalog.has_table_privilege(pg_catalog.to_regclass('public.subscriptions'), 'SELECT') IS TRUE
      AS subscriptions_ok,
    pg_catalog.to_regclass('storage.buckets') IS NOT NULL
      AND pg_catalog.has_schema_privilege(pg_catalog.to_regnamespace('storage'), 'USAGE') IS TRUE
      AND pg_catalog.has_table_privilege(pg_catalog.to_regclass('storage.buckets'), 'SELECT') IS TRUE
      AS buckets_ok
),
raw AS (
  SELECT
    pg_catalog.query_to_xml(
      CASE WHEN ctx.tenancy_ok THEN
        'SELECT count(*) AS total,'
        || ' count(*) FILTER (WHERE c.status = ''active'') AS ativas,'
        || ' count(*) FILTER (WHERE c.status = ''suspended'') AS suspensas,'
        || ' count(*) FILTER (WHERE c.status = ''active'' AND NOT EXISTS (SELECT 1 FROM public.clinic_memberships AS m'
        || ' WHERE m.clinic_id = c.id AND m.role = ''clinic_admin'' AND m.status = ''active'')) AS ativas_sem_admin,'
        || ' count(*) FILTER (WHERE c.status = ''active'' AND NOT EXISTS (SELECT 1 FROM public.clinic_memberships AS m'
        || ' WHERE m.clinic_id = c.id AND m.status = ''active'')) AS ativas_sem_membro'
        || ' FROM public.clinics AS c'
      ELSE 'SELECT NULL::bigint AS total' END,
      false, true, ''
    ) AS clinics_x,
    pg_catalog.query_to_xml(
      CASE WHEN ctx.tenancy_ok THEN
        'SELECT count(*) AS total,'
        || ' count(*) FILTER (WHERE role = ''clinic_admin'' AND status = ''active'') AS admin_ativo,'
        || ' count(*) FILTER (WHERE role = ''clinic_admin'' AND status <> ''active'') AS admin_inativo,'
        || ' count(*) FILTER (WHERE role = ''vet'' AND status = ''active'') AS vet_ativo,'
        || ' count(*) FILTER (WHERE role = ''vet'' AND status <> ''active'') AS vet_inativo,'
        || ' count(*) FILTER (WHERE role = ''recepcao'' AND status = ''active'') AS recepcao_ativo,'
        || ' count(*) FILTER (WHERE role = ''recepcao'' AND status <> ''active'') AS recepcao_inativo,'
        || ' count(*) FILTER (WHERE role NOT IN (''clinic_admin'', ''vet'', ''recepcao'')) AS outros,'
        || ' count(DISTINCT user_id) AS usuarios'
        || ' FROM public.clinic_memberships'
      ELSE 'SELECT NULL::bigint AS total' END,
      false, true, ''
    ) AS memberships_x,
    pg_catalog.query_to_xml(
      CASE WHEN ctx.tenancy_ok AND ctx.profiles_ok THEN
        'SELECT count(*) AS n FROM public.profiles AS p'
        || ' WHERE p.role IN (''vet'', ''admin'')'
        || ' AND NOT EXISTS (SELECT 1 FROM public.clinic_memberships AS m'
        || ' WHERE m.user_id = p.id AND m.status = ''active'')'
      ELSE 'SELECT NULL::bigint AS n' END,
      false, true, ''
    ) AS sem_membership_x,
    pg_catalog.query_to_xml(
      CASE WHEN ctx.subscriptions_ok THEN
        'SELECT count(*) AS n FROM public.subscriptions'
      ELSE 'SELECT NULL::bigint AS n' END,
      false, true, ''
    ) AS subscriptions_x,
    pg_catalog.query_to_xml(
      CASE WHEN ctx.buckets_ok THEN
        'SELECT count(*) AS n,'
        || ' string_agg(id || CASE WHEN public THEN '' (publico)'' ELSE '''' END, '', '' ORDER BY id) AS ids'
        || ' FROM storage.buckets WHERE id <> ''laudos'''
      ELSE 'SELECT NULL::bigint AS n' END,
      false, true, ''
    ) AS buckets_x
  FROM ctx
),
v AS (
  SELECT
    (pg_catalog.xpath('/row/total/text()', clinics_x))[1]::text AS cl_total,
    (pg_catalog.xpath('/row/ativas/text()', clinics_x))[1]::text AS cl_ativas,
    (pg_catalog.xpath('/row/suspensas/text()', clinics_x))[1]::text AS cl_suspensas,
    (pg_catalog.xpath('/row/ativas_sem_admin/text()', clinics_x))[1]::text AS cl_sem_admin,
    (pg_catalog.xpath('/row/ativas_sem_membro/text()', clinics_x))[1]::text AS cl_sem_membro,
    (pg_catalog.xpath('/row/total/text()', memberships_x))[1]::text AS m_total,
    (pg_catalog.xpath('/row/admin_ativo/text()', memberships_x))[1]::text AS m_admin_ativo,
    (pg_catalog.xpath('/row/admin_inativo/text()', memberships_x))[1]::text AS m_admin_inativo,
    (pg_catalog.xpath('/row/vet_ativo/text()', memberships_x))[1]::text AS m_vet_ativo,
    (pg_catalog.xpath('/row/vet_inativo/text()', memberships_x))[1]::text AS m_vet_inativo,
    (pg_catalog.xpath('/row/recepcao_ativo/text()', memberships_x))[1]::text AS m_recepcao_ativo,
    (pg_catalog.xpath('/row/recepcao_inativo/text()', memberships_x))[1]::text AS m_recepcao_inativo,
    (pg_catalog.xpath('/row/outros/text()', memberships_x))[1]::text AS m_outros,
    (pg_catalog.xpath('/row/usuarios/text()', memberships_x))[1]::text AS m_usuarios,
    (pg_catalog.xpath('/row/n/text()', sem_membership_x))[1]::text AS p_sem_membership,
    (pg_catalog.xpath('/row/n/text()', subscriptions_x))[1]::text AS sub_linhas,
    (pg_catalog.xpath('/row/n/text()', buckets_x))[1]::text AS b_outros_n,
    (pg_catalog.xpath('/row/ids/text()', buckets_x))[1]::text AS b_outros_ids
  FROM raw
),
storage_policies AS (
  SELECT
    p.policyname::text AS policyname,
    p.cmd::text AS cmd,
    p.roles::text AS roles,
    p.permissive::text AS permissive,
    m.qual,
    m.with_check,
    -- Esperada = nome na allowlist + comando certo + so authenticated + expressao
    -- com bucket 'laudos' e private.can_access_reserved_laudo_object
    -- (20260718120000_laudo_upload_reservation.sql, policies reserved_*).
    p.roles::text = '{authenticated}'
      AND (
        (
          p.policyname = 'reserved_upload_laudos'
          AND p.cmd = 'INSERT'
          AND COALESCE(p.with_check, '') LIKE '%can_access_reserved_laudo_object%'
          AND COALESCE(p.with_check, '') LIKE '%''laudos''%'
        )
        OR (
          p.policyname = 'reserved_read_laudos'
          AND p.cmd = 'SELECT'
          AND COALESCE(p.qual, '') LIKE '%can_access_reserved_laudo_object%'
          AND COALESCE(p.qual, '') LIKE '%''laudos''%'
        )
      ) AS esperada
  FROM pg_catalog.pg_policies AS p
  CROSS JOIN LATERAL (
    -- Mascara, nesta ordem: JWT, UUID, e-mail, literal com mais de 24
    -- caracteres e sequencia numerica longa. 'laudos' (curto) continua visivel.
    SELECT
      max(z.t) FILTER (WHERE src.k = 'q') AS qual,
      max(z.t) FILTER (WHERE src.k = 'c') AS with_check
    FROM (VALUES ('q', p.qual), ('c', p.with_check)) AS src(k, raw)
    CROSS JOIN LATERAL (
      SELECT pg_catalog.regexp_replace(
        pg_catalog.regexp_replace(
          pg_catalog.regexp_replace(
            src.raw,
            'eyJ[A-Za-z0-9_-]{10,}(\.[A-Za-z0-9_-]+)*', '<jwt>', 'g'
          ),
          '[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}', '<uuid>', 'g'
        ),
        '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '<email>', 'g'
      ) AS m1
    ) AS a
    CROSS JOIN LATERAL (
      -- Quebra o texto em literais e trechos fora de literal, na ordem, e
      -- troca so os literais com mais de 24 caracteres por '<lit>'.
      SELECT pg_catalog.string_agg(
        CASE
          WHEN r.m[1] LIKE '''%' AND pg_catalog.length(r.m[1]) > 26 THEN '''<lit>'''
          ELSE r.m[1]
        END,
        '' ORDER BY r.ord
      ) AS m2
      FROM pg_catalog.regexp_matches(a.m1, '''(?:[^'']|'''')*''|[^'']+', 'g')
        WITH ORDINALITY AS r(m, ord)
    ) AS b
    CROSS JOIN LATERAL (
      SELECT pg_catalog.regexp_replace(b.m2, '[0-9][0-9./ -]{7,}[0-9]', '<num>', 'g') AS t
    ) AS z
  ) AS m
  WHERE p.schemaname = 'storage'
    AND p.tablename = 'objects'
),
known_relations(relname) AS (
  -- Todas as tabelas de public declaradas em supabase/migrations/
  VALUES
    ('profiles'), ('tutores'), ('pets'), ('colaboradores'), ('laudos_pdf'),
    ('triagens'), ('follow_ups'), ('clinics'), ('clinic_memberships'),
    ('exam_result_items'), ('pet_death_events')
),
known_profile_columns(attname) AS (
  -- Colunas de public.profiles declaradas em supabase/migrations/
  VALUES
    ('id'), ('role'), ('full_name'), ('document'), ('created_at'),
    ('ai_quota_limit'), ('ai_quota_used'), ('ai_quota_reset_date'),
    ('phone'), ('address')
),
known_functions(proname) AS (
  -- Funcoes de public declaradas em supabase/migrations/ (inclui as ja removidas)
  VALUES
    ('abandon_laudo_upload'), ('claim_laudo_ia'), ('consume_clinical_rate_limit'),
    ('current_user_is_admin'), ('current_user_is_vet_or_admin'), ('finalize_laudo_ia'),
    ('handle_new_user'), ('handle_updated_at'), ('increment_ai_quota'),
    ('populate_exam_result_items'), ('prevent_profile_privilege_escalation'),
    ('purge_old_claim_events'), ('record_pet_death'), ('recover_expired_laudo_claims'),
    ('refund_laudo_ia'), ('reserve_laudo_upload'), ('set_updated_at')
),
unknown_relations AS (
  SELECT c.relname::text AS relname, c.relkind
  FROM pg_catalog.pg_class AS c
  JOIN pg_catalog.pg_namespace AS n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relkind IN ('r', 'p', 'v', 'm', 'f')
    AND c.relname NOT IN (SELECT k.relname FROM known_relations AS k)
    AND NOT EXISTS (
      SELECT 1 FROM pg_catalog.pg_depend AS d
      WHERE d.classid = 'pg_catalog.pg_class'::regclass
        AND d.objid = c.oid
        AND d.deptype = 'e'
    )
),
unknown_profile_columns AS (
  SELECT a.attname::text AS attname
  FROM pg_catalog.pg_attribute AS a
  WHERE a.attrelid = pg_catalog.to_regclass('public.profiles')
    AND a.attnum > 0
    AND NOT a.attisdropped
    AND a.attname NOT IN (SELECT k.attname FROM known_profile_columns AS k)
),
unknown_functions AS (
  SELECT DISTINCT p.proname::text AS proname
  FROM pg_catalog.pg_proc AS p
  JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.proname NOT IN (SELECT k.proname FROM known_functions AS k)
    AND NOT EXISTS (
      SELECT 1 FROM pg_catalog.pg_depend AS d
      WHERE d.classid = 'pg_catalog.pg_proc'::regclass
        AND d.objid = p.oid
        AND d.deptype = 'e'
    )
),
resultados AS (
  SELECT -1 AS ordem, 'P-08.0'::text AS check_id,
    'contexto: o papel atual enxerga todas as linhas (ignora RLS); senao as contagens deste arquivo nao valem'::text AS verificacao,
    ctx.bypass_rls::text AS resultado, 'true'::text AS esperado,
    CASE WHEN ctx.bypass_rls THEN 'OK' ELSE 'FALHA' END AS status
  FROM ctx

  UNION ALL
  SELECT 0, 'P-07.1',
    'RLS habilitada em storage.objects',
    COALESCE((
      SELECT c.relrowsecurity::text FROM pg_catalog.pg_class AS c
      WHERE c.oid = pg_catalog.to_regclass('storage.objects')
    ), 'tabela ausente') AS resultado,
    'true'::text AS esperado,
    CASE WHEN (
      SELECT c.relrowsecurity FROM pg_catalog.pg_class AS c
      WHERE c.oid = pg_catalog.to_regclass('storage.objects')
    ) IS TRUE THEN 'OK' ELSE 'FALHA' END AS status

  UNION ALL
  SELECT 1, 'P-07.2',
    'policies em storage.objects: total | fora do padrao (nome, comando, papel ou expressao) | esperadas presentes',
    (SELECT count(*) FROM storage_policies)::text
      || ' | ' || (SELECT count(*) FROM storage_policies WHERE NOT esperada)::text
      || ' | ' || (SELECT count(*) FROM storage_policies WHERE esperada)::text,
    '2 | 0 | 2',
    CASE WHEN (SELECT count(*) FROM storage_policies WHERE NOT esperada) = 0
      AND (SELECT count(*) FROM storage_policies WHERE esperada) = 2
      THEN 'OK' ELSE 'ATENCAO' END

  UNION ALL
  SELECT 2, 'P-07.3',
    'policy: ' || sp.policyname,
    'cmd=' || sp.cmd || '; roles=' || sp.roles || '; ' || sp.permissive
      || '; using=' || COALESCE(pg_catalog.left(sp.qual, 300), '-')
      || '; check=' || COALESCE(pg_catalog.left(sp.with_check, 300), '-'),
    CASE sp.policyname
      WHEN 'reserved_upload_laudos' THEN 'cmd=INSERT; roles={authenticated}; bucket laudos + can_access_reserved_laudo_object'
      WHEN 'reserved_read_laudos' THEN 'cmd=SELECT; roles={authenticated}; bucket laudos + can_access_reserved_laudo_object'
      ELSE 'nao deveria existir'
    END,
    CASE WHEN sp.esperada THEN 'INFO' ELSE 'ATENCAO' END
  FROM storage_policies AS sp

  UNION ALL
  SELECT 10, 'P-08.1', 'clinicas: total | ativas | suspensas',
    COALESCE(v.cl_total || ' | ' || v.cl_ativas || ' | ' || v.cl_suspensas, 'indisponivel'),
    'informativo', CASE WHEN v.cl_total IS NULL THEN 'FALHA' ELSE 'INFO' END
  FROM v

  UNION ALL
  SELECT 11, 'P-08.2',
    'memberships ativas|inativas: clinic_admin | vet | recepcao | outros papeis | usuarios distintos',
    COALESCE(v.m_admin_ativo || '/' || v.m_admin_inativo
      || ' | ' || v.m_vet_ativo || '/' || v.m_vet_inativo
      || ' | ' || v.m_recepcao_ativo || '/' || v.m_recepcao_inativo
      || ' | ' || v.m_outros || ' | ' || v.m_usuarios, 'indisponivel'),
    'outros papeis = 0',
    CASE WHEN v.m_total IS NULL THEN 'FALHA' WHEN v.m_outros::bigint = 0 THEN 'INFO' ELSE 'ATENCAO' END
  FROM v

  UNION ALL
  SELECT 12, 'P-08.3', 'clinicas ativas sem clinic_admin ativo',
    COALESCE(v.cl_sem_admin, 'indisponivel'),
    '0',
    CASE WHEN v.cl_sem_admin IS NULL THEN 'FALHA' WHEN v.cl_sem_admin::bigint = 0 THEN 'OK' ELSE 'ATENCAO' END
  FROM v

  UNION ALL
  SELECT 13, 'P-08.4', 'clinicas ativas sem nenhum membro ativo',
    COALESCE(v.cl_sem_membro, 'indisponivel'),
    '0',
    CASE WHEN v.cl_sem_membro IS NULL THEN 'FALHA' WHEN v.cl_sem_membro::bigint = 0 THEN 'OK' ELSE 'ATENCAO' END
  FROM v

  UNION ALL
  SELECT 14, 'P-08.5', 'perfis vet/admin sem nenhuma membership ativa',
    COALESCE(v.p_sem_membership, 'indisponivel'),
    '0',
    CASE WHEN v.p_sem_membership IS NULL THEN 'FALHA' WHEN v.p_sem_membership::bigint = 0 THEN 'OK' ELSE 'ATENCAO' END
  FROM v

  UNION ALL
  SELECT 20, 'P-09.1', 'tabela public.subscriptions (do app legado) existe',
    (pg_catalog.to_regclass('public.subscriptions') IS NOT NULL)::text,
    'false',
    CASE WHEN pg_catalog.to_regclass('public.subscriptions') IS NULL THEN 'OK' ELSE 'ATENCAO' END

  UNION ALL
  SELECT 21, 'P-09.2', 'linhas em public.subscriptions | policies nela',
    COALESCE(v.sub_linhas, 'n/a')
      || ' | ' || (SELECT count(*) FROM pg_catalog.pg_policies
                   WHERE schemaname = 'public' AND tablename = 'subscriptions')::text,
    'n/a | 0',
    CASE WHEN pg_catalog.to_regclass('public.subscriptions') IS NULL THEN 'OK' ELSE 'ATENCAO' END
  FROM v

  UNION ALL
  SELECT 22, 'P-09.3', 'tabelas/views em public que nenhuma migration deste repo declara',
    (SELECT count(*) FROM unknown_relations)::text
      || COALESCE(': ' || pg_catalog.left((
        SELECT pg_catalog.regexp_replace(pg_catalog.regexp_replace(
          pg_catalog.string_agg(u.relname || '(' || u.relkind::text || ')', ', ' ORDER BY u.relname),
          '[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}', '<uuid>', 'g'),
          '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '<email>', 'g')
        FROM unknown_relations AS u
      ), 600), ''),
    '0',
    CASE WHEN EXISTS (SELECT 1 FROM unknown_relations) THEN 'ATENCAO' ELSE 'OK' END

  UNION ALL
  SELECT 23, 'P-09.4', 'colunas de public.profiles que nenhuma migration deste repo declara',
    (SELECT count(*) FROM unknown_profile_columns)::text
      || COALESCE(': ' || (
        SELECT pg_catalog.regexp_replace(pg_catalog.regexp_replace(
          pg_catalog.string_agg(u.attname, ', ' ORDER BY u.attname),
          '[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}', '<uuid>', 'g'),
          '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '<email>', 'g')
        FROM unknown_profile_columns AS u
      ), ''),
    '0',
    CASE WHEN EXISTS (SELECT 1 FROM unknown_profile_columns) THEN 'ATENCAO' ELSE 'OK' END

  UNION ALL
  SELECT 24, 'P-09.5', 'funcoes em public que nenhuma migration deste repo declara (fora de extensoes)',
    (SELECT count(*) FROM unknown_functions)::text
      || COALESCE(': ' || pg_catalog.left((
        SELECT pg_catalog.regexp_replace(pg_catalog.regexp_replace(
          pg_catalog.string_agg(u.proname, ', ' ORDER BY u.proname),
          '[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}', '<uuid>', 'g'),
          '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '<email>', 'g')
        FROM unknown_functions AS u
      ), 600), ''),
    '0',
    CASE WHEN EXISTS (SELECT 1 FROM unknown_functions) THEN 'ATENCAO' ELSE 'OK' END

  UNION ALL
  SELECT 25, 'P-09.6', 'buckets de storage alem de laudos',
    COALESCE(v.b_outros_n || COALESCE(': ' || pg_catalog.regexp_replace(pg_catalog.regexp_replace(
      v.b_outros_ids,
      '[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}', '<uuid>', 'g'),
      '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '<email>', 'g'), ''), 'storage.buckets ilegivel'),
    '0',
    CASE WHEN v.b_outros_n IS NULL THEN 'FALHA' WHEN v.b_outros_n::bigint = 0 THEN 'OK' ELSE 'ATENCAO' END
  FROM v
)
SELECT check_id, verificacao, resultado, esperado, status
FROM resultados
ORDER BY ordem, verificacao;
-- <<< ATE AQUI

ROLLBACK;
