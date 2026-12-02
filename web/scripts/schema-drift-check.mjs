#!/usr/bin/env node
// ITER-004 (AC18, D9): checagem de drift de schema, SOMENTE LEITURA.
// Compara as versões em supabase_migrations.schema_migrations do banco alvo com
// supabase/migrations/ e supabase/migration-integrity.json. Opcionalmente roda
// pacotes somente leitura de scripts/staging-audit/sql/ e falha em status FALHA.
//
// Uso (de dentro de web/):
//   DRIFT_DATABASE_URL=... DRIFT_TARGET=staging node scripts/schema-drift-check.mjs
//     [--allow-pending] [--sql 09-iter003-blindagem.sql ...]
//
// DRIFT_DATABASE_URL: conexão de uma role SOMENTE LEITURA criada pelo dono.
// Nunca é impressa nem passada na linha de comando (vira PG* para o psql).
// Sem DRIFT_DATABASE_URL: sai 1 com mensagem (falha fechada).
import { spawnSync } from 'node:child_process'
import { appendFileSync, existsSync } from 'node:fs'
import { basename, resolve } from 'node:path'
import {
  compareMigrationVersions,
  driftVerdict,
  formatDriftReport,
  manifestMigrationVersions,
  parsePackStatuses,
  parseRemoteVersions,
  psqlEnvFromUrl,
  repoMigrationVersions,
} from './lib/schema-drift.mjs'

const webRoot = resolve(import.meta.dirname, '..')
const repoRoot = resolve(webRoot, '..')
const packDir = resolve(webRoot, 'scripts/staging-audit/sql')
const argv = process.argv.slice(2)

const allowPending = argv.includes('--allow-pending')
const packs = []
for (let index = 0; index < argv.length; index += 1) {
  const arg = argv[index]
  if (arg === '--allow-pending') continue
  if (arg === '--sql') {
    const name = argv[index + 1]
    if (!name || basename(name) !== name || !/^\d{2}-[a-z0-9-]+\.sql$/.test(name) || !existsSync(resolve(packDir, name))) {
      console.error('--sql exige o nome de um arquivo existente de scripts/staging-audit/sql/.')
      process.exit(2)
    }
    packs.push(name)
    index += 1
    continue
  }
  console.error(`Opção desconhecida: ${arg}`)
  process.exit(2)
}

const target = (process.env.DRIFT_TARGET || 'alvo-nao-informado').replace(/[^a-z0-9-]/gi, '').slice(0, 40)
const databaseUrl = process.env.DRIFT_DATABASE_URL
if (!databaseUrl) {
  console.error('DRIFT_DATABASE_URL ausente: checagem de drift não executada (configure a credencial somente leitura).')
  process.exit(1)
}

let pgEnv
try {
  pgEnv = psqlEnvFromUrl(databaseUrl)
} catch (error) {
  console.error(error.message)
  process.exit(1)
}

function psql(args, input) {
  const result = spawnSync('psql', ['-X', '-q', '-v', 'ON_ERROR_STOP=1', '-At', ...args], {
    encoding: 'utf8',
    input,
    env: { ...process.env, DRIFT_DATABASE_URL: '', ...pgEnv },
    maxBuffer: 16 * 1024 * 1024,
  })
  if (result.error) {
    console.error(`Não foi possível executar psql: ${result.error.message}`)
    process.exit(1)
  }
  if (result.status !== 0) {
    // stderr do psql pode citar host/usuário; mostramos só a primeira linha sem a URL.
    const firstLine = (result.stderr || '').split('\n')[0].replaceAll(pgEnv.PGHOST, '<host>').replaceAll(pgEnv.PGUSER, '<role>')
    console.error(`psql falhou (status ${result.status}): ${firstLine}`)
    process.exit(1)
  }
  return result.stdout
}

function parseOrExit(parse, output) {
  try {
    return parse(output)
  } catch (error) {
    console.error(error.message)
    process.exit(1)
  }
}

const remote = parseOrExit(parseRemoteVersions, psql([], [
  'BEGIN TRANSACTION READ ONLY;',
  // Só a coluna "version"; nunca "statements" nem "name".
  'SELECT version FROM supabase_migrations.schema_migrations ORDER BY version;',
  'ROLLBACK;',
  '',
].join('\n')))

const repo = repoMigrationVersions(resolve(repoRoot, 'supabase/migrations'))
const manifest = manifestMigrationVersions(resolve(repoRoot, 'supabase/migration-integrity.json'))
const comparison = compareMigrationVersions({ repo, manifest, remote })
const verdict = driftVerdict(comparison, { allowPending })

let report = formatDriftReport({
  target,
  comparison,
  verdict,
  counts: { repo: repo.length, manifest: manifest.length, remote: remote.length },
})

let packFailed = false
for (const pack of packs) {
  const rows = parsePackStatuses(psql(['-F', '|', '-f', resolve(packDir, pack)]))
  const idsWith = (status) => [...new Set(rows.filter((row) => row.status === status).map((row) => row.checkId))]
  const failed = idsWith('FALHA')
  const attention = idsWith('ATENCAO')
  if (rows.length === 0 || failed.length > 0) packFailed = true
  report += [
    `#### Pacote \`${pack}\``,
    '',
    rows.length === 0
      ? 'Nenhuma linha de status lida: tratado como falha.'
      : `${rows.length} checagens; FALHA: ${failed.map((id) => `\`${id}\``).join(', ') || '-'}; ATENCAO: ${attention.map((id) => `\`${id}\``).join(', ') || '-'}.`,
    '',
  ].join('\n')
}

console.log(report)
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${report}\n`)
process.exit(verdict.ok && !packFailed ? 0 : 1)
