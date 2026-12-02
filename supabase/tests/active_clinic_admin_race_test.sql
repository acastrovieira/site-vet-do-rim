-- ITER-003 (Sprint 3) — ADV-01: corrida real entre DUAS SESSOES que removem
-- cada uma um dos dois ultimos clinic_admin de uma clinica ativa.
--
-- pgTAP roda numa sessao so; a corrida exige duas. Este teste abre duas
-- conexoes reais com dblink (extensao criada DENTRO da transacao do teste e
-- desfeita no ROLLBACK final) e conduz o roteiro passo a passo:
--   T1: BEGIN <nivel>; SELECT (snapshot)   T2: BEGIN <nivel>; SELECT (snapshot)
--   T1: UPDATE admin1 -> inactive          T2: UPDATE admin2 -> inactive
--   T1: COMMIT (ok)                        T2: COMMIT (deve falhar)
-- REPEATABLE READ: antes de 20261202120600 o COMMIT de T2 passava e a clinica
-- ficava ativa com 0 admin; depois, falha com 40001 (conflito de escrita na
-- linha de private.clinic_admin_guard). READ COMMITTED: falha com 23514
-- active_clinic_requires_admin. SERIALIZABLE: falha com 40001 (SSI).
--
-- As fixtures precisam ser COMMITADAS para as duas sessoes enxergarem: uma
-- terceira conexao (race_setup) cria e remove os dados sinteticos (UUIDs
-- fixos com prefixo c7/70, nenhum dado real), no inicio (idempotente) e no fim.
--
-- Conexao: host = inet_server_addr() (a conexao do pg_prove chega pela rede
-- do Docker, onde o pg_hba exige senha, que o dblink exige de nao superusuario);
-- senha = a padrao do banco LOCAL do Supabase CLI (postgres). Nao e credencial
-- de ambiente real; este teste so roda no banco local/CI.
--
-- Clinicas: R (RR), Q (RC), Z (SERIALIZABLE), P (RR sem corrida: controle).

BEGIN;
SELECT plan(15);

SELECT ok(
  (SELECT c.relrowsecurity AND c.relforcerowsecurity
          AND pg_get_userbyid(c.relowner) = 'postgres'
          AND NOT has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE')
          AND NOT has_table_privilege('authenticated', c.oid, 'SELECT,INSERT,UPDATE,DELETE')
          AND NOT has_table_privilege('service_role', c.oid, 'SELECT,INSERT,UPDATE,DELETE')
   FROM pg_class AS c
   WHERE c.oid = to_regclass('private.clinic_admin_guard')),
  'ADV-01: private.clinic_admin_guard existe, RLS + FORCE, dono postgres, sem privilegio para papel de API'
);

CREATE EXTENSION IF NOT EXISTS dblink WITH SCHEMA extensions;

CREATE FUNCTION pg_temp.race_conninfo() RETURNS text
LANGUAGE sql STABLE AS $$
  SELECT pg_catalog.format(
    'host=%s port=%s dbname=%s user=postgres password=postgres application_name=iter003_admin_race',
    COALESCE(pg_catalog.host(pg_catalog.inet_server_addr()), '127.0.0.1'),
    COALESCE(pg_catalog.inet_server_port(), 5432),
    pg_catalog.current_database()
  );
$$;

CREATE FUNCTION pg_temp.race_cleanup_sql() RETURNS text
LANGUAGE sql IMMUTABLE AS $$
  SELECT $sql$
    BEGIN;
    DELETE FROM public.clinics WHERE id IN (
      'c7000000-0000-4000-8000-0000000000a1',
      'c7000000-0000-4000-8000-0000000000a2',
      'c7000000-0000-4000-8000-0000000000a3',
      'c7000000-0000-4000-8000-0000000000a4');
    DELETE FROM auth.users WHERE id IN (
      '70000000-0000-4000-8000-0000000000a1', '70000000-0000-4000-8000-0000000000a2',
      '70000000-0000-4000-8000-0000000000b1', '70000000-0000-4000-8000-0000000000b2',
      '70000000-0000-4000-8000-0000000000c1', '70000000-0000-4000-8000-0000000000c2',
      '70000000-0000-4000-8000-0000000000d1', '70000000-0000-4000-8000-0000000000d2');
    COMMIT;
  $sql$;
$$;

CREATE FUNCTION pg_temp.active_admins(p_clinic uuid) RETURNS bigint
LANGUAGE sql STABLE AS $$
  SELECT count(*) FROM public.clinic_memberships AS m
  WHERE m.clinic_id = p_clinic AND m.role = 'clinic_admin' AND m.status = 'active';
$$;

SELECT lives_ok(
  $$SELECT extensions.dblink_connect('race_setup', pg_temp.race_conninfo()),
           extensions.dblink_connect('race_t1', pg_temp.race_conninfo()),
           extensions.dblink_connect('race_t2', pg_temp.race_conninfo())$$,
  'tres conexoes reais abertas por dblink (setup, T1, T2)'
);

-- Fixtures commitadas (limpeza idempotente antes).
SELECT extensions.dblink_exec('race_setup', pg_temp.race_cleanup_sql());
SELECT extensions.dblink_exec('race_setup', $sql$
  BEGIN;
  INSERT INTO auth.users (id, aud, role) VALUES
    ('70000000-0000-4000-8000-0000000000a1', 'authenticated', 'authenticated'),
    ('70000000-0000-4000-8000-0000000000a2', 'authenticated', 'authenticated'),
    ('70000000-0000-4000-8000-0000000000b1', 'authenticated', 'authenticated'),
    ('70000000-0000-4000-8000-0000000000b2', 'authenticated', 'authenticated'),
    ('70000000-0000-4000-8000-0000000000c1', 'authenticated', 'authenticated'),
    ('70000000-0000-4000-8000-0000000000c2', 'authenticated', 'authenticated'),
    ('70000000-0000-4000-8000-0000000000d1', 'authenticated', 'authenticated'),
    ('70000000-0000-4000-8000-0000000000d2', 'authenticated', 'authenticated');
  INSERT INTO public.clinics (id, nome, status) VALUES
    ('c7000000-0000-4000-8000-0000000000a1', 'Clinica Sintetica Corrida R', 'active'),
    ('c7000000-0000-4000-8000-0000000000a2', 'Clinica Sintetica Corrida Q', 'active'),
    ('c7000000-0000-4000-8000-0000000000a3', 'Clinica Sintetica Corrida Z', 'active'),
    ('c7000000-0000-4000-8000-0000000000a4', 'Clinica Sintetica Corrida P', 'active');
  INSERT INTO public.clinic_memberships (clinic_id, user_id, role) VALUES
    ('c7000000-0000-4000-8000-0000000000a1', '70000000-0000-4000-8000-0000000000a1', 'clinic_admin'),
    ('c7000000-0000-4000-8000-0000000000a1', '70000000-0000-4000-8000-0000000000a2', 'clinic_admin'),
    ('c7000000-0000-4000-8000-0000000000a2', '70000000-0000-4000-8000-0000000000b1', 'clinic_admin'),
    ('c7000000-0000-4000-8000-0000000000a2', '70000000-0000-4000-8000-0000000000b2', 'clinic_admin'),
    ('c7000000-0000-4000-8000-0000000000a3', '70000000-0000-4000-8000-0000000000c1', 'clinic_admin'),
    ('c7000000-0000-4000-8000-0000000000a3', '70000000-0000-4000-8000-0000000000c2', 'clinic_admin'),
    ('c7000000-0000-4000-8000-0000000000a4', '70000000-0000-4000-8000-0000000000d1', 'clinic_admin'),
    ('c7000000-0000-4000-8000-0000000000a4', '70000000-0000-4000-8000-0000000000d2', 'clinic_admin');
  COMMIT;
$sql$);

SELECT is(
  pg_temp.active_admins('c7000000-0000-4000-8000-0000000000a1')
    + pg_temp.active_admins('c7000000-0000-4000-8000-0000000000a2')
    + pg_temp.active_admins('c7000000-0000-4000-8000-0000000000a3')
    + pg_temp.active_admins('c7000000-0000-4000-8000-0000000000a4'),
  8::bigint,
  'fixtures commitadas visiveis: 4 clinicas ativas com 2 admins cada'
);

-- ---------------------------------------------------------------------------
-- REPEATABLE READ (ADV-01): a segunda transacao precisa falhar.
-- ---------------------------------------------------------------------------
SELECT extensions.dblink_exec('race_t1', 'BEGIN ISOLATION LEVEL REPEATABLE READ');
SELECT * FROM extensions.dblink('race_t1',
  $q$SELECT count(*) FROM public.clinic_memberships WHERE clinic_id = 'c7000000-0000-4000-8000-0000000000a1'$q$)
  AS t(n bigint);
SELECT extensions.dblink_exec('race_t2', 'BEGIN ISOLATION LEVEL REPEATABLE READ');
SELECT * FROM extensions.dblink('race_t2',
  $q$SELECT count(*) FROM public.clinic_memberships WHERE clinic_id = 'c7000000-0000-4000-8000-0000000000a1'$q$)
  AS t(n bigint);
SELECT extensions.dblink_exec('race_t1', $q$UPDATE public.clinic_memberships SET status = 'inactive'
  WHERE clinic_id = 'c7000000-0000-4000-8000-0000000000a1' AND user_id = '70000000-0000-4000-8000-0000000000a1'$q$);
SELECT extensions.dblink_exec('race_t2', $q$UPDATE public.clinic_memberships SET status = 'inactive'
  WHERE clinic_id = 'c7000000-0000-4000-8000-0000000000a1' AND user_id = '70000000-0000-4000-8000-0000000000a2'$q$);

SELECT lives_ok(
  $$SELECT extensions.dblink_exec('race_t1', 'COMMIT')$$,
  'RR: T1 remove um dos dois admins e faz COMMIT'
);

SELECT throws_ok(
  $$SELECT extensions.dblink_exec('race_t2', 'COMMIT')$$,
  '40001', NULL,
  'ADV-01 RR: T2 remove o outro admin em paralelo; COMMIT falha com erro de serializacao'
);

SELECT is(
  pg_temp.active_admins('c7000000-0000-4000-8000-0000000000a1'),
  1::bigint,
  'ADV-01 RR: a clinica ativa termina com 1 admin (nunca 0)'
);

-- ---------------------------------------------------------------------------
-- READ COMMITTED: a segunda transacao ve a remocao e falha com a regra.
-- ---------------------------------------------------------------------------
SELECT extensions.dblink_exec('race_t1', 'BEGIN ISOLATION LEVEL READ COMMITTED');
SELECT extensions.dblink_exec('race_t2', 'BEGIN ISOLATION LEVEL READ COMMITTED');
SELECT extensions.dblink_exec('race_t1', $q$UPDATE public.clinic_memberships SET status = 'inactive'
  WHERE clinic_id = 'c7000000-0000-4000-8000-0000000000a2' AND user_id = '70000000-0000-4000-8000-0000000000b1'$q$);
SELECT extensions.dblink_exec('race_t2', $q$DELETE FROM public.clinic_memberships
  WHERE clinic_id = 'c7000000-0000-4000-8000-0000000000a2' AND user_id = '70000000-0000-4000-8000-0000000000b2'$q$);

SELECT lives_ok(
  $$SELECT extensions.dblink_exec('race_t1', 'COMMIT')$$,
  'RC: T1 desativa um admin e faz COMMIT'
);

SELECT throws_ok(
  $$SELECT extensions.dblink_exec('race_t2', 'COMMIT')$$,
  '23514', NULL,
  'RC: T2 remove o ultimo admin em paralelo; COMMIT falha com active_clinic_requires_admin'
);

SELECT is(
  pg_temp.active_admins('c7000000-0000-4000-8000-0000000000a2'),
  1::bigint,
  'RC: a clinica ativa termina com 1 admin'
);

-- ---------------------------------------------------------------------------
-- SERIALIZABLE: SSI ou o conflito de escrita cancelam a segunda.
-- ---------------------------------------------------------------------------
SELECT extensions.dblink_exec('race_t1', 'BEGIN ISOLATION LEVEL SERIALIZABLE');
SELECT * FROM extensions.dblink('race_t1',
  $q$SELECT count(*) FROM public.clinic_memberships WHERE clinic_id = 'c7000000-0000-4000-8000-0000000000a3'$q$)
  AS t(n bigint);
SELECT extensions.dblink_exec('race_t2', 'BEGIN ISOLATION LEVEL SERIALIZABLE');
SELECT * FROM extensions.dblink('race_t2',
  $q$SELECT count(*) FROM public.clinic_memberships WHERE clinic_id = 'c7000000-0000-4000-8000-0000000000a3'$q$)
  AS t(n bigint);
SELECT extensions.dblink_exec('race_t1', $q$UPDATE public.clinic_memberships SET status = 'inactive'
  WHERE clinic_id = 'c7000000-0000-4000-8000-0000000000a3' AND user_id = '70000000-0000-4000-8000-0000000000c1'$q$);
SELECT extensions.dblink_exec('race_t2', $q$UPDATE public.clinic_memberships SET status = 'inactive'
  WHERE clinic_id = 'c7000000-0000-4000-8000-0000000000a3' AND user_id = '70000000-0000-4000-8000-0000000000c2'$q$);

SELECT lives_ok(
  $$SELECT extensions.dblink_exec('race_t1', 'COMMIT')$$,
  'SERIALIZABLE: T1 faz COMMIT'
);

SELECT throws_ok(
  $$SELECT extensions.dblink_exec('race_t2', 'COMMIT')$$,
  '40001', NULL,
  'SERIALIZABLE: T2 falha com erro de serializacao'
);

-- ---------------------------------------------------------------------------
-- Controle: RR sem corrida (resta outro admin) continua aceito.
-- ---------------------------------------------------------------------------
SELECT extensions.dblink_exec('race_t1', 'BEGIN ISOLATION LEVEL REPEATABLE READ');
SELECT extensions.dblink_exec('race_t1', $q$UPDATE public.clinic_memberships SET role = 'vet'
  WHERE clinic_id = 'c7000000-0000-4000-8000-0000000000a4' AND user_id = '70000000-0000-4000-8000-0000000000d1'$q$);

SELECT lives_ok(
  $$SELECT extensions.dblink_exec('race_t1', 'COMMIT')$$,
  'RR sem corrida: rebaixar um admin quando resta outro continua aceito (sem falso positivo)'
);

SELECT is(
  pg_temp.active_admins('c7000000-0000-4000-8000-0000000000a4'),
  1::bigint,
  'RR sem corrida: 1 admin restante'
);

-- ---------------------------------------------------------------------------
-- Limpeza dos dados commitados e das conexoes.
-- ---------------------------------------------------------------------------
SELECT lives_ok(
  $$SELECT extensions.dblink_exec('race_setup', pg_temp.race_cleanup_sql())$$,
  'limpeza: dados sinteticos commitados removidos'
);

SELECT is(
  (SELECT count(*) FROM public.clinics WHERE id::text LIKE 'c7000000-0000-4000-8000-0000000000a_')
    + (SELECT count(*) FROM auth.users WHERE id::text LIKE '70000000-0000-4000-8000-0000000000__'),
  0::bigint,
  'limpeza: nenhuma clinica/usuario sintetico do teste de corrida ficou no banco'
);

SELECT extensions.dblink_disconnect('race_t1');
SELECT extensions.dblink_disconnect('race_t2');
SELECT extensions.dblink_disconnect('race_setup');

SELECT * FROM finish();
ROLLBACK;
