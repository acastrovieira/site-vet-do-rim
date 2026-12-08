#!/usr/bin/env bash
# OPS-002 (E-06): dump lógico do Supabase em três arquivos (roles, schema, dados),
# na ordem e com as flags da documentação oficial do Supabase
# ("Backup and Restore using the CLI" e "Automated backups using GitHub Actions").
#
# Uso:   dump-supabase.sh <diretório de saída>
# Env:   SUPABASE_DB_URL  string do *Session pooler* (porta 5432), com a senha do banco.
#                         O runner do GitHub só tem IPv4; a conexão direta é IPv6.
#
# O repositório é PÚBLICO: este script nunca imprime a URL, a senha, o host nem
# conteúdo de tabela. Mensagens de erro do pg_dump passam por `sanitize`.
set -euo pipefail
set +x

out="${1:?uso: dump-supabase.sh <diretório de saída>}"
: "${SUPABASE_DB_URL:?SUPABASE_DB_URL ausente (segredo do GitHub)}"

mkdir -p "$out"
err="$(mktemp)"
trap 'rm -f "$err"' EXIT

sanitize() {
  sed -E \
    -e 's#postgres(ql)?://[^[:space:]]+#postgres://***#g' \
    -e 's#(at )"[^"]*"#\1"***"#g' \
    -e 's#[A-Za-z0-9.-]+\.supabase\.(com|co)#***#g' \
    -e 's#[0-9]{1,3}(\.[0-9]{1,3}){3}#***#g' \
    -e 's#[a-z0-9]{20}#<ref>#g'
}

fail() {
  echo "::error::$1"
  if [ -s "$err" ]; then
    echo "--- últimas linhas do erro (filtradas) ---"
    tail -n 30 "$err" | sanitize
  fi
  exit 1
}

# 0. Conectividade e versão do servidor (falha cedo e com mensagem clara).
ver="$(psql "$SUPABASE_DB_URL" -X -A -t -q -v ON_ERROR_STOP=1 -c 'show server_version_num' 2>"$err")" \
  || fail "Não foi possível conectar ao banco. Confira o segredo SUPABASE_DB_URL: use a string do Session pooler (IPv4), com a senha atual."
ver="$(printf '%s' "$ver" | tr -d '[:space:]')"
case "$ver" in
  ''|*[!0-9]*) fail "Resposta inesperada ao consultar a versão do Postgres." ;;
esac
if [ "$ver" -ge 180000 ]; then
  fail "O servidor é Postgres 18 ou mais novo (server_version_num=$ver); o pg_dump da CLI fixada é o 17. Atualize a CLI e o major_version em supabase/config.toml antes de continuar."
fi
printf '%s\n' "$ver" > "$out/server_version_num.txt"

dump() {
  local file="$1"
  shift
  : > "$err"
  if ! supabase db dump --db-url "$SUPABASE_DB_URL" -f "$out/$file" "$@" 2>"$err"; then
    fail "Falha ao gerar $file."
  fi
  [ -s "$out/$file" ] || fail "O arquivo $file saiu vazio."
}

# 1. roles, 2. schema, 3. dados (COPY), nessa ordem. As duas exclusões evitam o erro
# "permission denied for table buckets_vectors" na restauração (documentação do Supabase).
dump roles.sql --role-only
dump schema.sql
dump data.sql --data-only --use-copy -x storage.buckets_vectors -x storage.vector_indexes

# 4. Sanidade: as tabelas centrais do app precisam estar no schema e no COPY.
for t in tutores pets laudos_pdf exam_result_items clinics clinic_memberships profiles; do
  grep -Eq "CREATE TABLE (IF NOT EXISTS )?\"?public\"?\.\"?${t}\"?" "$out/schema.sql" \
    || fail "schema.sql não contém a tabela public.${t}. O dump não é confiável."
  grep -Eq "^COPY \"?public\"?\.\"?${t}\"? " "$out/data.sql" \
    || fail "data.sql não contém o COPY de public.${t}. O dump não é confiável."
done

# 5. Contagem de linhas por tabela, lida do próprio data.sql (só números, nenhum dado).
awk '
  /^COPY / { name=$2; n=0; inside=1; next }
  inside && /^\\\.$/ { print name "\t" n; inside=0; next }
  inside { n++ }
' "$out/data.sql" > "$out/row-counts.tsv"
[ -s "$out/row-counts.tsv" ] || fail "Não foi possível contar as linhas do data.sql."

echo "Dump concluído: roles.sql, schema.sql, data.sql ($(wc -l < "$out/row-counts.tsv") tabelas com COPY)."
