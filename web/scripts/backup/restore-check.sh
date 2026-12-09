#!/usr/bin/env bash
# OPS-002 (E-06): restaura um dump num Postgres TEMPORÁRIO e confere a contagem de linhas.
# Nunca aponte para o banco de produção.
#
# Uso:   restore-check.sh <diretório do dump> <string de conexão do banco temporário>
# O dump precisa ter roles.sql, schema.sql, data.sql e row-counts.tsv (gerados por dump-supabase.sh).
set -euo pipefail
set +x

dir="${1:?uso: restore-check.sh <dump> <url do banco temporário>}"
url="${2:?}"

case "$url" in
  *127.0.0.1*|*localhost*) ;;
  *) echo "::error::restore-check.sh só aceita banco local (127.0.0.1/localhost)."; exit 1 ;;
esac
for f in roles.sql schema.sql data.sql row-counts.tsv; do
  [ -s "$dir/$f" ] || { echo "::error::Faltou $f no diretório do dump."; exit 1; }
done

# Ordem e flags da documentação oficial do Supabase.
psql --single-transaction --variable ON_ERROR_STOP=1 -X -q \
  --file "$dir/roles.sql" \
  --file "$dir/schema.sql" \
  --command 'SET session_replication_role = replica' \
  --file "$dir/data.sql" \
  --dbname "$url" > /dev/null

bad=0
checked=0
while IFS=$'\t' read -r table expected; do
  # só as tabelas do schema public (as de auth/storage variam com a versão da imagem)
  case "$table" in "\"public\".\""*|public.*) ;; *) continue ;; esac
  actual="$(psql "$url" -X -A -t -q -v ON_ERROR_STOP=1 -c "select count(*) from $table" | tr -d '[:space:]')"
  checked=$((checked + 1))
  if [ "$actual" != "$expected" ]; then
    echo "::error::Contagem diferente em $table: dump=$expected restaurado=$actual"
    bad=1
  fi
done < "$dir/row-counts.tsv"

[ "$checked" -gt 0 ] || { echo "::error::Nenhuma tabela public conferida."; exit 1; }
[ "$bad" -eq 0 ] || exit 1
echo "Restauração conferida: $checked tabelas do schema public com a mesma contagem do dump."
