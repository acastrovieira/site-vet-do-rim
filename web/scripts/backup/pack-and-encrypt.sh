#!/usr/bin/env bash
# OPS-002 (E-06): empacota o dump (e os arquivos do Storage), compacta e cifra com `age`.
#
# Uso:   pack-and-encrypt.sh <diretório com roles.sql, schema.sql, data.sql e storage/> <diretório de saída> <nome-base>
# Env:   AGE_RECIPIENT  chave PÚBLICA do `age` (age1..., inclusive age1pq1 de ~2000 caracteres).
#        A chave privada nunca vem para cá.
#        GITHUB_RUN_ID, GITHUB_SHA (opcionais, só vão para o MANIFEST).
#
# Resultado: <saída>/<nome-base>.tar.gz.age. O texto puro é apagado ao final.
set -euo pipefail
set +x

src="${1:?uso: pack-and-encrypt.sh <origem> <saída> <nome-base>}"
dest="${2:?}"
base="${3:?}"
: "${AGE_RECIPIENT:?AGE_RECIPIENT ausente (segredo BACKUP_AGE_RECIPIENT)}"

# age1 (X25519) e age1pq1 (híbrida pós-quântica, ~2000 caracteres, padrão do age-keygen 1.4+).
# Sem teto de tamanho: a chave pública inteira segue para `age -r`.
case "$AGE_RECIPIENT" in
  age1[a-z0-9]*) ;;
  AGE-SECRET-KEY-*) echo "::error::O segredo contém uma chave PRIVADA. Apague-o e use só a chave pública (age1...)." ; exit 1 ;;
  *) echo "::error::AGE_RECIPIENT não parece uma chave pública do age (age1...)." ; exit 1 ;;
esac
if [ "${#AGE_RECIPIENT}" -lt 50 ]; then
  echo "::error::AGE_RECIPIENT curto demais para uma chave pública do age."
  exit 1
fi

for f in roles.sql schema.sql data.sql row-counts.tsv; do
  [ -s "$src/$f" ] || { echo "::error::Arquivo obrigatório ausente ou vazio: $f"; exit 1; }
done

mkdir -p "$dest"
stage="$(mktemp -d)"
trap 'rm -rf "$stage"' EXIT
pkg="$stage/$base"
mkdir -p "$pkg"

cp "$src/roles.sql" "$src/schema.sql" "$src/data.sql" "$src/row-counts.tsv" "$pkg/"
[ -f "$src/server_version_num.txt" ] && cp "$src/server_version_num.txt" "$pkg/"
if [ -d "$src/storage" ]; then
  cp -a "$src/storage" "$pkg/storage"
else
  mkdir -p "$pkg/storage"
fi

cat > "$pkg/LEIA-ME.txt" <<'TXT'
Backup lógico do Supabase do site Vet do Rim (OPS-002).
Conteúdo: roles.sql, schema.sql, data.sql (COPY), storage/<bucket>/..., MANIFEST.txt.
Restaurar, na ordem (documentação oficial do Supabase, "Backup and Restore using the CLI"):
  psql --single-transaction --variable ON_ERROR_STOP=1 \
       --file roles.sql --file schema.sql \
       --command 'SET session_replication_role = replica' \
       --file data.sql --dbname "<string de conexão do banco NOVO>"
Os arquivos do Storage (pasta storage/) não vão no dump do banco: reenvie-os ao bucket
(rclone copy, com as chaves S3 do projeto novo). Guia completo: docs/runbooks/backup-supabase.md.
TXT

{
  echo "criado_em_utc: $(date -u +%Y-%m-%dT%H:%M:%SZ)"
  echo "nome: $base"
  echo "workflow_run_id: ${GITHUB_RUN_ID:-local}"
  echo "commit_do_repositorio: ${GITHUB_SHA:-local}"
  echo "server_version_num: $(cat "$pkg/server_version_num.txt" 2>/dev/null || echo desconhecido)"
  echo "arquivos_do_storage: $(find "$pkg/storage" -type f | wc -l | tr -d ' ')"
  echo "bytes_do_storage: $(find "$pkg/storage" -type f -printf '%s\n' | awk '{s+=$1} END {print s+0}')"
  echo
  echo "# sha256 (arquivos do dump)"
  (cd "$pkg" && sha256sum roles.sql schema.sql data.sql row-counts.tsv)
  echo
  echo "# sha256 (arquivos do Storage)"
  (cd "$pkg" && find storage -type f -print0 | LC_ALL=C sort -z | xargs -0 -r sha256sum)
} > "$pkg/MANIFEST.txt"

tar_path="$stage/$base.tar.gz"
tar -C "$stage" -czf "$tar_path" "$base"

enc="$dest/$base.tar.gz.age"
age -r "$AGE_RECIPIENT" -o "$enc" "$tar_path"

# Conferência: o arquivo precisa ter o cabeçalho do age e não pode ser o tar em texto puro.
[ -s "$enc" ] || { echo "::error::Arquivo cifrado vazio."; exit 1; }
[ "$(head -c 21 "$enc")" = "age-encryption.org/v1" ] || { echo "::error::O arquivo de saída não tem o cabeçalho do age."; exit 1; }
if [ "$(head -c 2 "$enc" | od -An -tx1 | tr -d ' \n')" = "1f8b" ]; then
  echo "::error::O arquivo de saída parece um gzip em texto puro."
  exit 1
fi

echo "Arquivo cifrado: $(basename "$enc") ($(stat -c %s "$enc") bytes)"
