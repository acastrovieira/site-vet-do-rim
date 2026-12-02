// ITER-004 (AC18, D9): comparação somente leitura entre as migrations do
// repositório e as versões aplicadas num banco alvo (staging; produção só com
// autorização do dono). Funções puras + montagem do ambiente do psql.
import { readdirSync, readFileSync } from 'node:fs'

const MIGRATION_FILE = /^(\d{14})_[a-z0-9_]+\.sql$/
const VERSION = /^\d{14}$/

export function repoMigrationVersions(migrationsDir) {
  return readdirSync(migrationsDir)
    .map((name) => name.match(MIGRATION_FILE)?.[1])
    .filter(Boolean)
    .sort()
}

export function manifestMigrationVersions(manifestPath) {
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
  return (manifest.migrations ?? [])
    .map((entry) => String(entry.file).match(MIGRATION_FILE)?.[1])
    .filter(Boolean)
    .sort()
}

/** Lê a saída de `psql -At` (uma versão por linha); recusa qualquer outra coisa. */
export function parseRemoteVersions(output) {
  const versions = String(output).split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
  const invalid = versions.find((version) => !VERSION.test(version))
  if (invalid !== undefined) {
    throw new Error('Saída inesperada ao ler supabase_migrations.schema_migrations (esperado só versões de 14 dígitos).')
  }
  return [...new Set(versions)].sort()
}

export function compareMigrationVersions({ repo, manifest, remote }) {
  const repoSet = new Set(repo)
  const remoteSet = new Set(remote)
  const manifestSet = new Set(manifest)
  return {
    // No repositório e ainda não aplicadas no alvo.
    pending: repo.filter((version) => !remoteSet.has(version)),
    // Aplicadas no alvo e ausentes do repositório: drift de verdade.
    unknown: remote.filter((version) => !repoSet.has(version)),
    // Repositório × manifesto de integridade (deveriam ser iguais; check:migrations cobre).
    notInManifest: repo.filter((version) => !manifestSet.has(version)),
    manifestOnly: manifest.filter((version) => !repoSet.has(version)),
  }
}

export function driftVerdict(comparison, { allowPending = false } = {}) {
  const problems = []
  if (comparison.unknown.length > 0) problems.push('versões aplicadas no alvo que não existem no repositório')
  if (comparison.notInManifest.length > 0 || comparison.manifestOnly.length > 0) {
    problems.push('repositório e supabase/migration-integrity.json divergem')
  }
  if (comparison.pending.length > 0 && !allowPending) problems.push('migrations do repositório ainda não aplicadas no alvo')
  return { ok: problems.length === 0, problems }
}

export function formatDriftReport({ target, comparison, verdict, counts }) {
  const list = (items) => (items.length === 0 ? '-' : items.map((item) => `\`${item}\``).join(', '))
  return [
    `### Drift de schema: ${target}`,
    '',
    `| Repositório | Manifesto | Aplicadas no alvo | Pendentes | Desconhecidas no alvo |`,
    '|---:|---:|---:|---:|---:|',
    `| ${counts.repo} | ${counts.manifest} | ${counts.remote} | ${comparison.pending.length} | ${comparison.unknown.length} |`,
    '',
    `- Pendentes (no repositório, não aplicadas): ${list(comparison.pending)}`,
    `- Desconhecidas (aplicadas, fora do repositório): ${list(comparison.unknown)}`,
    `- Fora do manifesto: ${list(comparison.notInManifest)}; só no manifesto: ${list(comparison.manifestOnly)}`,
    '',
    verdict.ok ? '**Resultado: sem drift.**' : `**Resultado: DRIFT** (${verdict.problems.join('; ')}).`,
    '',
  ].join('\n')
}

/**
 * Converte a URL de conexão (segredo) em variáveis PG* para o psql, sem
 * colocá-la na linha de comando. Força transação somente leitura e timeouts.
 */
export function psqlEnvFromUrl(databaseUrl) {
  let url
  try {
    url = new URL(databaseUrl)
  } catch {
    throw new Error('DRIFT_DATABASE_URL inválida (esperado postgresql://...).')
  }
  if (url.protocol !== 'postgresql:' && url.protocol !== 'postgres:') {
    throw new Error('DRIFT_DATABASE_URL precisa usar o esquema postgresql://.')
  }
  if (!url.hostname || !url.username) {
    throw new Error('DRIFT_DATABASE_URL precisa de host e usuário (a role somente leitura).')
  }
  const database = decodeURIComponent(url.pathname.replace(/^\//, '')) || 'postgres'
  return {
    PGHOST: url.hostname,
    PGPORT: url.port || '5432',
    PGUSER: decodeURIComponent(url.username),
    PGPASSWORD: decodeURIComponent(url.password),
    PGDATABASE: database,
    PGSSLMODE: url.searchParams.get('sslmode') ?? 'require',
    PGAPPNAME: 'vetdorim-schema-drift',
    PGOPTIONS: '-c default_transaction_read_only=on -c statement_timeout=15000 -c lock_timeout=3000',
    PGCONNECT_TIMEOUT: '15',
  }
}

/** Interpreta a saída `psql -At -F '|'` de um pacote do staging-audit. */
export function parsePackStatuses(output) {
  const rows = []
  for (const line of String(output).split(/\r?\n/)) {
    const cells = line.split('|')
    if (cells.length < 5) continue
    const status = cells[cells.length - 1].trim()
    if (!['OK', 'ATENCAO', 'FALHA', 'INFO'].includes(status)) continue
    rows.push({ checkId: cells[0].trim(), status })
  }
  return rows
}
