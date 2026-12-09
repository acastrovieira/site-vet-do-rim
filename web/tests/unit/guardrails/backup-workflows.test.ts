// Guardrails textuais: este arquivo lê código, SQL, YAML ou JSON como texto e NÃO executa
// código de `src/`. Não conta para a cobertura (ITER-004 AC3, AC6).
// Não importa nada de `src/`, `scripts/` nem `supabase/functions/` em tempo de execução
// (só `node:*` e `typescript` para AST); conferido por guardrails-sem-import.test.ts.
// Tema: backup lógico diário do Supabase (OPS-002, E-06), cifrado e enviado ao Google Drive, em repositório PÚBLICO.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const repoRoot = resolve(import.meta.dirname, '../../../..')
const read = (path: string) => readFileSync(resolve(repoRoot, path), 'utf8')
const backup = read('.github/workflows/backup-supabase.yml')
const restore = read('.github/workflows/backup-restore-test.yml')
const dumpScript = read('web/scripts/backup/dump-supabase.sh')
const packScript = read('web/scripts/backup/pack-and-encrypt.sh')
const restoreScript = read('web/scripts/backup/restore-check.sh')
const both = [['backup-supabase.yml', backup], ['backup-restore-test.yml', restore]] as const

test('OPS-002: backup diário de madrugada em BRT (cron em UTC) e disparo manual', () => {
  assert.match(backup, /^ {4}- cron: '17 6 \* \* \*'$/m, '06:17 UTC = 03:17 em America/Sao_Paulo')
  assert.match(backup, /^ {2}workflow_dispatch:$/m)
  assert.match(restore, /^ {4}- cron: '43 7 5 \* \*'$/m, 'teste mensal, dia 5, 04:43 BRT')
})

test('OPS-002: repositório público, o dump nunca vira artefato, cache nem commit', () => {
  for (const [file, source] of both) {
    assert.doesNotMatch(source, /upload-artifact|actions\/cache|git (push|commit)|gh release/, `${file} publicaria dados`)
    assert.doesNotMatch(source, /set -x|set -o xtrace|--debug|-vv/, `${file} liga rastreio que vazaria segredo no log público`)
    assert.doesNotMatch(source, /cat .*(\.sql|row-counts)/, `${file} imprime conteúdo do dump`)
    assert.match(source, /^permissions:\n {2}contents: read$/m)
  }
})

test('OPS-002: só os segredos esperados, e a chave privada do age não existe no GitHub', () => {
  const used = new Set([...(backup + restore).matchAll(/secrets\.([A-Z][A-Z0-9_]*)/g)].map((m) => m[1]))
  assert.deepEqual([...used].sort(), [
    'BACKUP_AGE_RECIPIENT',
    'GDRIVE_CLIENT_ID',
    'GDRIVE_CLIENT_SECRET',
    'GDRIVE_TOKEN',
    'HEALTHCHECK_PING_URL',
    'SUPABASE_DB_URL',
    'SUPABASE_STORAGE_S3_ACCESS_KEY_ID',
    'SUPABASE_STORAGE_S3_ENDPOINT',
    'SUPABASE_STORAGE_S3_REGION',
    'SUPABASE_STORAGE_S3_SECRET_ACCESS_KEY',
  ])
  assert.doesNotMatch(backup + restore + packScript, /AGE-SECRET-KEY-1[A-Z0-9]{10}/, 'chave privada do age no repositório')
  assert.match(packScript, /AGE-SECRET-KEY-\*\) .*PRIVADA/, 'o script recusa chave privada colada no segredo')
})

test('OPS-002: cifra antes de sair do runner e confere o cabeçalho do age', () => {
  assert.match(packScript, /age -r "\$AGE_RECIPIENT" -o "\$enc" "\$tar_path"/)
  assert.match(packScript, /age-encryption\.org\/v1/)
  assert.ok(backup.indexOf('Compactar e cifrar com age') < backup.indexOf('Enviar ao Google Drive'))
  assert.doesNotMatch(backup, /rclone (copy|copyto|sync|move)[^\n]*\/dump\b[^\n]*gdrive|DRIVE_REMOTE[^\n]*\/dump/, 'envio do dump em texto puro')
})

test('OPS-002: dump na ordem e com as flags da documentação oficial; CLI fixada; sem banco de produção nos logs', () => {
  assert.match(dumpScript, /dump roles\.sql --role-only/)
  assert.match(dumpScript, /dump schema\.sql\n/)
  assert.match(dumpScript, /dump data\.sql --data-only --use-copy -x storage\.buckets_vectors -x storage\.vector_indexes/)
  assert.match(dumpScript, /--db-url "\$SUPABASE_DB_URL"/)
  assert.match(dumpScript, /sanitize\(\)/)
  assert.doesNotMatch(dumpScript, /echo[^\n]*\$SUPABASE_DB_URL|printf[^\n]*\$SUPABASE_DB_URL/)
  assert.match(restoreScript, /--single-transaction --variable ON_ERROR_STOP=1/)
  assert.match(restoreScript, /SET session_replication_role = replica/)
  assert.match(restoreScript, /\*127\.0\.0\.1\*\|\*localhost\*/, 'o teste de restauração só aceita banco local')
})

test('OPS-002: age 1.4.0 fixado com SHA-256; nenhum workflow instala age pelo apt', () => {
  assert.match(backup, /name: Instalar age e rclone \(SHA-256 conferido\)/)
  assert.doesNotMatch(backup, /rclone com SHA-256 conferido/)
  assert.match(backup, /AGE_VERSION=v1\.4\.0/)
  assert.match(backup, /AGE_SHA256=63d2f666efd5456eff86c956449ecb322f2b6eb6c5a5af4714ebb318650867cd/)
  assert.match(
    backup,
    /curl -fsSL --retry 3 -o "\$RUNNER_TEMP\/age\.tar\.gz" "https:\/\/github\.com\/FiloSottile\/age\/releases\/download\/\$\{AGE_VERSION\}\/age-\$\{AGE_VERSION\}-linux-amd64\.tar\.gz"/,
  )
  assert.match(backup, /echo "\$\{AGE_SHA256\}  \$RUNNER_TEMP\/age\.tar\.gz" \| sha256sum --check --status/)
  assert.match(backup, /tar -xzf "\$RUNNER_TEMP\/age\.tar\.gz" -C "\$RUNNER_TEMP"/)
  assert.match(
    backup,
    /sudo install -m 0755 "\$RUNNER_TEMP\/age\/age" "\$RUNNER_TEMP\/age\/age-keygen" "\$RUNNER_TEMP\/age\/age-plugin-pq" \/usr\/local\/bin\//,
  )
  assert.match(backup, /^ {10}age --version$/m)
  assert.doesNotMatch(backup, /apt-get/, 'apt não instala age')
  assert.doesNotMatch(restore, /apt-get|AGE_VERSION|FiloSottile\/age/, 'o teste de restauração não instala age')
  assert.match(packScript, /age1\[a-z0-9\]\*/)
  assert.match(packScript, /AGE-SECRET-KEY-\*/)
  assert.doesNotMatch(packScript, /\$\{#AGE_RECIPIENT\} -gt |\$\{AGE_RECIPIENT:0,/)
})

test('OPS-002: Drive só com escopo drive.file, sem lixeira, com conferência por hash', () => {
  assert.match(backup, /RCLONE_CONFIG_GDRIVE_SCOPE: drive\.file/)
  assert.match(backup, /RCLONE_CONFIG_GDRIVE_USE_TRASH: 'false'/)
  assert.match(backup, /rclone check "\$RUNNER_TEMP\/out" "\$ROOT\/daily"/)
  assert.match(backup, /RCLONE_SHA256=[0-9a-f]{64}/)
  assert.match(backup, /sha256sum --check --status/)
})

test('OPS-002: retenção 7 diários, 4 semanais e 6 mensais, com teto de segurança', () => {
  assert.match(backup, /apply daily 7\n\s+apply weekly 4\n\s+apply monthly 6/)
  assert.match(backup, /-gt 10/)
  assert.match(backup, /--protect "\$BACKUP_NAME"/)
})

test('OPS-002: falha fica visível (annotation + resumo) e o job tem timeout', () => {
  for (const [file, source] of both) {
    assert.match(source, /if: \$\{\{ failure\(\) \}\}/, `${file} sem passo de falha visível`)
    assert.match(source, /^ {4}timeout-minutes: \d+$/m, `${file} sem timeout-minutes`)
  }
})
