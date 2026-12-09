-- Verificação SOMENTE LEITURA do estado da ITER-003 no banco (OPS-002 / Parte 1).
-- Como usar: Supabase > SQL Editor > cole tudo > Run. Só há SELECT; nada é alterado.
-- Resultado esperado quando a ITER-003 está aplicada: a coluna `ok` é `true` em todas as linhas.
-- Não imprime dado de paciente, tutor, e-mail nem segredo.

-- 1) Migrations registradas (as 7 da ITER-003 + peso). Esperado: 8 linhas.
SELECT 'migration ' || v.version AS item,
       (m.version IS NOT NULL)   AS ok
FROM (VALUES
  ('20261202120000'), ('20261202120100'), ('20261202120200'), ('20261202120300'),
  ('20261202120400'), ('20261202120500'), ('20261202120600'), ('20261204120000')
) AS v(version)
LEFT JOIN supabase_migrations.schema_migrations m ON m.version = v.version

UNION ALL
-- 2) Funções de escrita (M4) e de rate limit (M6), por nome no schema public
SELECT 'function public.' || f.nome,
       EXISTS (
         SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
         WHERE n.nspname = 'public' AND p.proname = f.nome
       )
FROM (VALUES
  ('create_tutor'), ('update_tutor'), ('create_pet'), ('update_pet'),
  ('consume_anonymous_rate_limit')
) AS f(nome)

UNION ALL
-- 3) M5: o papel `authenticated` NÃO pode mais inserir nem atualizar direto nas 5 tabelas
SELECT 'sem INSERT/UPDATE direto: ' || t.nome,
       NOT has_table_privilege('authenticated', t.nome, 'INSERT')
       AND NOT has_table_privilege('authenticated', t.nome, 'UPDATE')
FROM (VALUES
  ('public.tutores'), ('public.pets'), ('public.triagens'),
  ('public.follow_ups'), ('public.colaboradores')
) AS t(nome)

UNION ALL
-- 4) M3: limites de tamanho (CHECK) em tutores
SELECT 'check ' || c.nome,
       EXISTS (SELECT 1 FROM pg_constraint WHERE conname = c.nome)
FROM (VALUES ('chk_tutores_nome_len'), ('chk_tutores_telefone_len'), ('chk_tutores_email_len')) AS c(nome)

ORDER BY 1;
