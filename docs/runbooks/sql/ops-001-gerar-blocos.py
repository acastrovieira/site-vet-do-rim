#!/usr/bin/env python3
"""Gera os blocos SQL da janela da ITER-003 (story OPS-001) para colar no SQL Editor.

Uso:  python3 docs/runbooks/sql/ops-001-gerar-blocos.py <raiz-do-repo> <pasta-de-saida> <commit>

Por que não é só "colar a migration": as 37 migrations de produção foram aplicadas
colando SQL no painel e registrando (version, name) à mão. Este gerador mantém esse
caminho, mas tira dele o que depende de atenção humana:

  1. TRANSPORTE À PROVA DE COLAGEM. O corpo de cada migration (o que fica entre o
     BEGIN; e o COMMIT; do arquivo, lido de `git show <commit>:<arquivo>`) vai em
     base64. Motivo: a 20261202120600 tem caracteres Unicode invisíveis (U+00A0,
     U+2028, U+FEFF...) dentro de uma regex, e navegador, chat ou editor podem
     trocá-los ao colar sem que a migration falhe. Em base64 só passa ASCII.
  2. INTEGRIDADE. Antes de executar, o bloco confere o sha256 do texto decodificado
     com o sha256 calculado aqui. Colagem cortada ou alterada aborta sem aplicar nada.
  3. ORDEM. Cada bloco só roda se a última migration registrada for a anterior.
  4. RETOMADA. Migration já registrada é pulada: se o bloco parar no meio, cola-se
     o mesmo bloco de novo.
  5. REGISTRO. O INSERT em supabase_migrations.schema_migrations fica na mesma
     transação da migration e copia a coluna `statements` da linha anterior (assim
     vale o mesmo formato das 37 linhas existentes, seja NULL ou vazio).
  6. PRÉ-CONDIÇÃO da ITER-003 (AC6): os blocos M1 e M2 abortam se houver clínica
     ativa sem clinic_admin ativo (bloco P3 não executado).
  7. lock_timeout de 5 s por transação: se alguma tabela estiver presa, a migration
     aborta inteira em vez de travar as leituras do app.
  8. Só no bloco do peso: fotografa contagem de pacientes, contagem com peso, soma dos
     pesos em gramas e permissões da coluna antes e depois do ALTER, e aborta se
     mudarem (é a comparação LF-01 antes/depois do runbook LAB-FIX-001, feita pelo
     próprio bloco). Uma view sobre a coluna (LF-02) faz o ALTER falhar sozinho.

O gerador prova, por assert, que cabeçalho + BEGIN; + corpo + COMMIT; é o arquivo
original, byte a byte.
"""
import base64, hashlib, pathlib, re, subprocess, sys, textwrap

repo = pathlib.Path(sys.argv[1]); out = pathlib.Path(sys.argv[2]); commit = sys.argv[3]
PREV0 = '20261201120500'
ITER003 = ['20261202120000', '20261202120100', '20261202120200', '20261202120300',
           '20261202120400', '20261202120500', '20261202120600']
PESO = '20261204120000'
PRECOND = {'20261202120000', '20261202120100'}  # blocos que conferem o P3

names = subprocess.run(['git', '-C', str(repo), 'ls-tree', '--name-only', commit, 'supabase/migrations/'],
                       check=True, capture_output=True, text=True).stdout.split()


def source(version):
    hits = [n for n in names if pathlib.PurePosixPath(n).name.startswith(version + '_')]
    assert len(hits) == 1, hits
    raw = subprocess.run(['git', '-C', str(repo), 'show', '%s:%s' % (commit, hits[0])],
                         check=True, capture_output=True).stdout
    return hits[0], raw


def body_of(raw):
    """Devolve o trecho executável: o que está entre BEGIN; e COMMIT; (ou o arquivo todo)."""
    text = raw.decode('utf-8')
    assert '\r' not in text
    lines = text.split('\n')
    begins = [i for i, l in enumerate(lines) if l == 'BEGIN;']
    commits = [i for i, l in enumerate(lines) if l == 'COMMIT;']
    if not begins and not commits:
        return text
    assert len(begins) == 1 and len(commits) == 1, (begins, commits)
    b, c = begins[0], commits[0]
    head = lines[:b]
    assert all(l.strip() == '' or l.startswith('--') for l in head), 'comando antes do BEGIN'
    assert all(l.strip() == '' for l in lines[c + 1:]), 'texto depois do COMMIT'
    body = '\n'.join(lines[b + 1:c]) + '\n'
    assert '\n'.join(head + ['BEGIN;']) + '\n' + body + 'COMMIT;\n' == text.rstrip('\n') + '\n'
    return body


def block(version, prev):
    path, raw = source(version)
    name = pathlib.PurePosixPath(path).stem[len(version) + 1:]
    assert re.fullmatch(r'[a-z0-9_]+', name), name
    body = body_of(raw).encode('utf-8')
    b64 = '\n'.join(textwrap.wrap(base64.b64encode(body).decode('ascii'), 76))
    assert base64.b64decode(b64) == body and '$' not in b64 and "'" not in b64
    precond = ''
    if version in PRECOND:
        precond = textwrap.dedent('''\
              IF EXISTS (SELECT 1 FROM public.clinics AS c WHERE c.status = 'active' AND NOT EXISTS (
                   SELECT 1 FROM public.clinic_memberships AS m
                   WHERE m.clinic_id = c.id AND m.role = 'clinic_admin' AND m.status = 'active')) THEN
                RAISE EXCEPTION 'ops001_precondicao: ha clinica ativa sem clinic_admin; rode o passo 1 (bloco P3) antes';
              END IF;
            ''')
    return (
        "-- " + "=" * 74 + "\n"
        "-- %s  %s\n-- origem: %s @ %s\n-- sha256 do arquivo: %s\n" % (version, name, path, commit, hashlib.sha256(raw).hexdigest())
        + "-- " + "=" * 74 + "\n"
        "BEGIN;\n"
        "SET LOCAL lock_timeout = '5s';\n"
        "DO $ops001$\n"
        "DECLARE\n"
        "  v_b64 constant text := '\n%s\n';\n" % b64 +
        "  v_raw bytea;\n"
        + ("  v_antes text;\n  v_depois text;\n" if version == PESO else "") +
        "BEGIN\n"
        "  IF EXISTS (SELECT 1 FROM supabase_migrations.schema_migrations WHERE version = '%s') THEN\n" % version +
        "    RAISE NOTICE 'ops001: % ja registrada; pulando', '" + version + "';\n"
        "    RETURN;\n"
        "  END IF;\n"
        "  IF (SELECT max(version) FROM supabase_migrations.schema_migrations) IS DISTINCT FROM '%s' THEN\n" % prev +
        "    RAISE EXCEPTION 'ops001_ordem: a ultima migration registrada nao e %s; a %s nao foi aplicada';\n" % (prev, version) +
        "  END IF;\n"
        + precond +
        "  v_raw := decode(v_b64, 'base64');\n"
        "  IF encode(sha256(v_raw), 'hex') <> '%s' THEN\n" % hashlib.sha256(body).hexdigest() +
        "    RAISE EXCEPTION 'ops001_integridade: o texto colado da %s nao confere; nada foi aplicado. Copie de novo pelo botao';\n" % version +
        "  END IF;\n"
        + (FOTO % 'v_antes' if version == PESO else '') +
        "  EXECUTE convert_from(v_raw, 'UTF8');\n"
        + (FOTO % 'v_depois' + CONFERE if version == PESO else '') +
        "  INSERT INTO supabase_migrations.schema_migrations (version, name, statements)\n"
        "  SELECT '%s', '%s', s.statements\n" % (version, name) +
        "  FROM supabase_migrations.schema_migrations AS s WHERE s.version = '%s';\n" % prev +
        "END\n"
        "$ops001$;\n"
        "COMMIT;\n")


FOTO = (
    "  SELECT count(*) || ' pacientes, ' || count(p.peso_atual) || ' com peso, soma '\n"
    "         || (coalesce(sum(p.peso_atual), 0) * 1000)::bigint || ' g, permissoes '\n"
    "         || coalesce((SELECT a.attacl::text FROM pg_catalog.pg_attribute AS a\n"
    "                      WHERE a.attrelid = 'public.pets'::regclass AND a.attname = 'peso_atual'\n"
    "                        AND NOT a.attisdropped), 'nenhuma')\n"
    "    INTO %s FROM public.pets AS p;\n")
CONFERE = (
    "  IF v_antes IS DISTINCT FROM v_depois THEN\n"
    "    RAISE EXCEPTION 'ops001_peso: os dados mudaram com a alteracao (antes: %; depois: %); nada foi aplicado', v_antes, v_depois;\n"
    "  END IF;\n")
RELOAD = "NOTIFY pgrst, 'reload schema';\n"
CONF_ITER003 = (
    "-- Conferencia (so leitura). Esperado depois das 7: 7 e 20261202120600.\n"
    "SELECT count(*) FILTER (WHERE version BETWEEN '20261202120000' AND '20261202120600') AS iter003_aplicadas,\n"
    "       max(version) AS ultima_migration\n"
    "FROM supabase_migrations.schema_migrations;\n")
CONF_PESO = (
    "-- Conferencia (so leitura). Esperado: 20261204120000, 6 e 3.\n"
    "SELECT (SELECT max(version) FROM supabase_migrations.schema_migrations) AS ultima_migration,\n"
    "       numeric_precision AS precisao, numeric_scale AS casas\n"
    "FROM information_schema.columns\n"
    "WHERE table_schema = 'public' AND table_name = 'pets' AND column_name = 'peso_atual';\n")

out.mkdir(parents=True, exist_ok=True)
prev = PREV0; blocks = []
for n, v in enumerate(ITER003, 1):
    b = block(v, prev); blocks.append(b); prev = v
    (out / ('ops-001-iter003-m%d-%s.sql' % (n, v))).write_text(b + '\n' + RELOAD + CONF_ITER003, encoding='ascii')
(out / 'ops-001-iter003-7-migrations.sql').write_text('\n'.join(blocks) + '\n' + RELOAD + CONF_ITER003, encoding='ascii')
(out / 'ops-001-peso-1-migration.sql').write_text(block(PESO, ITER003[-1]) + '\n' + RELOAD + CONF_PESO, encoding='ascii')
print('ok')
