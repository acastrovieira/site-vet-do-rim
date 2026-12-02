// ITER-004 (AC18): checagem de drift de schema, somente leitura. Executa as
// funções puras de `scripts/lib/schema-drift.mjs` e o script sem credencial
// (falha fechada). A execução contra Postgres real fica no workflow dormente.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import test from 'node:test'
import {
  compareMigrationVersions,
  driftVerdict,
  formatDriftReport,
  manifestMigrationVersions,
  parsePackStatuses,
  parseRemoteVersions,
  psqlEnvFromUrl,
  repoMigrationVersions,
} from '../../scripts/lib/schema-drift.mjs'

const webRoot = resolve(import.meta.dirname, '../..')
const repoRoot = resolve(webRoot, '..')

test('versões do repositório e do manifesto de integridade coincidem', () => {
  const repo = repoMigrationVersions(resolve(repoRoot, 'supabase/migrations'))
  const manifest = manifestMigrationVersions(resolve(repoRoot, 'supabase/migration-integrity.json'))
  assert.ok(repo.length >= 44)
  assert.deepEqual(repo, manifest)
  assert.deepEqual(repo, [...repo].sort())
})

test('lê só versões de 14 dígitos da saída do psql; qualquer outra linha é recusada', () => {
  assert.deepEqual(parseRemoteVersions('20260531000000\n20260531000050\n\n20260531000050\n'), ['20260531000000', '20260531000050'])
  assert.deepEqual(parseRemoteVersions(''), [])
  assert.throws(() => parseRemoteVersions('20260531000000\nBEGIN\n'), /Saída inesperada/)
  assert.throws(() => parseRemoteVersions('2026|nome'), /Saída inesperada/)
})

test('compara repositório × alvo: pendentes, desconhecidas e manifesto', () => {
  const repo = ['20260101000000', '20260102000000', '20260103000000']
  const comparison = compareMigrationVersions({
    repo,
    manifest: repo,
    remote: ['20260101000000', '20991231000000'],
  })
  assert.deepEqual(comparison.pending, ['20260102000000', '20260103000000'])
  assert.deepEqual(comparison.unknown, ['20991231000000'])
  assert.deepEqual(comparison.notInManifest, [])
  assert.deepEqual(comparison.manifestOnly, [])

  assert.equal(driftVerdict(comparison).ok, false)
  assert.equal(driftVerdict(comparison, { allowPending: true }).ok, false, 'versão desconhecida nunca é tolerada')

  const onlyPending = compareMigrationVersions({ repo, manifest: repo, remote: ['20260101000000'] })
  assert.equal(driftVerdict(onlyPending).ok, false)
  assert.equal(driftVerdict(onlyPending, { allowPending: true }).ok, true)

  const equal = compareMigrationVersions({ repo, manifest: repo, remote: repo })
  assert.equal(driftVerdict(equal).ok, true)

  const manifestDrift = compareMigrationVersions({ repo, manifest: repo.slice(0, 2), remote: repo })
  assert.deepEqual(manifestDrift.notInManifest, ['20260103000000'])
  assert.equal(driftVerdict(manifestDrift).ok, false)
})

test('relatório só traz versões e contagens', () => {
  const comparison = compareMigrationVersions({ repo: ['20260101000000'], manifest: ['20260101000000'], remote: [] })
  const report = formatDriftReport({
    target: 'staging',
    comparison,
    verdict: driftVerdict(comparison),
    counts: { repo: 1, manifest: 1, remote: 0 },
  })
  assert.match(report, /### Drift de schema: staging/)
  assert.match(report, /\| 1 \| 1 \| 0 \| 1 \| 0 \|/)
  assert.match(report, /DRIFT/)
})

test('URL de conexão vira variáveis PG* com transação somente leitura e TLS por padrão', () => {
  const env = psqlEnvFromUrl('postgresql://drift_ro:s%40nha@db.example.test:6543/postgres')
  assert.equal(env.PGHOST, 'db.example.test')
  assert.equal(env.PGPORT, '6543')
  assert.equal(env.PGUSER, 'drift_ro')
  assert.equal(env.PGPASSWORD, 's@nha')
  assert.equal(env.PGDATABASE, 'postgres')
  assert.equal(env.PGSSLMODE, 'require')
  assert.match(env.PGOPTIONS, /default_transaction_read_only=on/)
  assert.throws(() => psqlEnvFromUrl('https://db.example.test'), /postgresql/)
  assert.throws(() => psqlEnvFromUrl('não é url'), /inválida/)
  assert.throws(() => psqlEnvFromUrl('postgresql://db.example.test/postgres'), /usuário/)
})

test('lê o status das linhas de um pacote do staging-audit', () => {
  const rows = parsePackStatuses('P-01.1|Migrations|31|31|OK\nP-02.1|FORCE RLS|f|t|FALHA\nlinha solta\nP-03|x|y|z|DESCONHECIDO\n')
  assert.deepEqual(rows, [
    { checkId: 'P-01.1', status: 'OK' },
    { checkId: 'P-02.1', status: 'FALHA' },
  ])
})

test('sem DRIFT_DATABASE_URL o script falha fechado e não executa nada', () => {
  const result = spawnSync(process.execPath, ['scripts/schema-drift-check.mjs'], {
    cwd: webRoot,
    encoding: 'utf8',
    env: { ...process.env, DRIFT_DATABASE_URL: '' },
  })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /DRIFT_DATABASE_URL ausente/)

  const badPack = spawnSync(process.execPath, ['scripts/schema-drift-check.mjs', '--sql', '../../package.json'], {
    cwd: webRoot,
    encoding: 'utf8',
    env: { ...process.env, DRIFT_DATABASE_URL: '' },
  })
  assert.equal(badPack.status, 2)
})
