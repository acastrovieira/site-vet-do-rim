// ITER-004 (AC10): geração de tipos do banco e gate de drift.
// Executa `scripts/lib/db-types.mjs`, `scripts/gen-db-types.mjs` (com uma CLI
// falsa, sem Docker e sem rede) e `scripts/check-generated-file-drift.mjs`
// contra um repositório git descartável: prova de que o gate falha quando o
// arquivo commitado diverge (nada disso toca o repositório real).
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import test from 'node:test'
import {
  GENERATED_HEADER,
  PINNED_SUPABASE_CLI_VERSION,
  assertLocalOnlyArgs,
  buildGenTypesArgs,
  normalizeGeneratedTypes,
  parseCliVersion,
} from '../../scripts/lib/db-types.mjs'

const webRoot = resolve(import.meta.dirname, '../..')
const genScript = resolve(webRoot, 'scripts/gen-db-types.mjs')
const driftScript = resolve(webRoot, 'scripts/check-generated-file-drift.mjs')

const RAW_CLI_OUTPUT = '﻿\r\nexport type Json = string | number  \r\n\r\nexport type Database = {\r\n  public: {\r\n    Tables: { pets: { Row: { id: string } } }\t\r\n  }\r\n}\r\n\r\n\r\n'

test('normaliza a saída da CLI: sem BOM, LF, sem espaço no fim, uma quebra final e cabeçalho fixo', () => {
  const normalized = normalizeGeneratedTypes(RAW_CLI_OUTPUT)
  assert.ok(normalized.startsWith(GENERATED_HEADER))
  assert.equal(normalized.includes('\r'), false)
  assert.equal(normalized.includes('﻿'), false)
  assert.equal(/[ \t]$/m.test(normalized), false)
  assert.ok(normalized.endsWith('}\n'))
  assert.equal(normalized.endsWith('\n\n'), false)
  assert.equal(normalized.split('ARQUIVO GERADO').length - 1, 1)
  assert.doesNotMatch(normalized, /\d{4}-\d{2}-\d{2}/, 'cabeçalho sem data: saída determinística')
})

test('normalização é idempotente e independe do final de linha de origem', () => {
  const once = normalizeGeneratedTypes(RAW_CLI_OUTPUT)
  assert.equal(normalizeGeneratedTypes(once), once)
  assert.equal(normalizeGeneratedTypes(RAW_CLI_OUTPUT.replace(/\r\n/g, '\n')), once)
})

test('recusa saída sem "export type Database" (erro da CLI não vira arquivo)', () => {
  assert.throws(() => normalizeGeneratedTypes('Error: cannot connect to Docker\n'), /export type Database/)
  assert.throws(() => normalizeGeneratedTypes(''), /export type Database/)
})

test('argumentos da CLI são só locais; flags remotas são recusadas', () => {
  const args = buildGenTypesArgs('/repo')
  assert.deepEqual(args, ['--workdir', '/repo', 'gen', 'types', 'typescript', '--local', '--schema', 'public'])
  for (const remote of [['--linked'], ['--project-id', 'x'], ['--db-url=postgres://x'], ['--project-ref', 'x']]) {
    assert.throws(() => assertLocalOnlyArgs([...args, ...remote]), /remoto recusado/)
  }
  assert.throws(() => assertLocalOnlyArgs(['gen', 'types', 'typescript']), /--local/)
  assert.throws(() => buildGenTypesArgs(''), /workdir/)
})

test('lê a versão da CLI', () => {
  assert.equal(parseCliVersion('2.107.0\n'), '2.107.0')
  assert.equal(parseCliVersion('supabase version 2.115.0'), '2.115.0')
  assert.equal(parseCliVersion('nada'), null)
  assert.match(PINNED_SUPABASE_CLI_VERSION, /^\d+\.\d+\.\d+$/)
})

function makeFakeCli(dir: string) {
  const cliPath = join(dir, 'fake-supabase.mjs')
  writeFileSync(
    cliPath,
    [
      '#!/usr/bin/env node',
      "import { appendFileSync } from 'node:fs'",
      'const args = process.argv.slice(2)',
      "appendFileSync(process.env.FAKE_CLI_LOG, JSON.stringify(args) + '\\n')",
      "if (args.includes('--version')) { process.stdout.write(process.env.FAKE_CLI_VERSION + '\\n'); process.exit(0) }",
      "if (args.includes('gen')) { process.stdout.write(process.env.FAKE_CLI_OUTPUT); process.exit(0) }",
      'process.exit(0)',
      '',
    ].join('\n'),
  )
  chmodSync(cliPath, 0o755)
  return cliPath
}

function runGen(args: string[], env: Record<string, string>) {
  return spawnSync(process.execPath, [genScript, ...args], {
    cwd: webRoot,
    encoding: 'utf8',
    env: { ...process.env, ...env },
  })
}

test('gen:types com CLI falsa: escreve a saída normalizada, só com --local, e --check confere', () => {
  const dir = mkdtempSync(join(tmpdir(), 'gen-types-'))
  const outRelative = `node_modules/.cache/gen-db-types-test-${process.pid}/database.generated.ts`
  try {
    const log = join(dir, 'calls.log')
    const env = {
      SUPABASE_CLI: makeFakeCli(dir),
      FAKE_CLI_LOG: log,
      FAKE_CLI_VERSION: PINNED_SUPABASE_CLI_VERSION,
      FAKE_CLI_OUTPUT: RAW_CLI_OUTPUT,
    }
    const write = runGen(['--out', outRelative], env)
    assert.equal(write.status, 0, write.stderr)
    const written = readFileSync(resolve(webRoot, outRelative), 'utf8')
    assert.equal(written, normalizeGeneratedTypes(RAW_CLI_OUTPUT))

    const calls = readFileSync(log, 'utf8').trim().split('\n').map((line) => JSON.parse(line) as string[])
    const genCall = calls.find((call) => call.includes('gen'))
    assert.ok(genCall?.includes('--local'))
    assert.equal(calls.some((call) => call.some((arg) => /linked|project-id|db-url|project-ref/.test(arg))), false)

    const check = runGen(['--check', '--out', outRelative], env)
    assert.equal(check.status, 0, check.stderr)

    writeFileSync(resolve(webRoot, outRelative), written.replace('id: string', 'id: number'))
    const drifted = runGen(['--check', '--out', outRelative], env)
    assert.equal(drifted.status, 1)
    assert.match(drifted.stderr, /diverge do schema/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
    rmSync(resolve(webRoot, `node_modules/.cache/gen-db-types-test-${process.pid}`), { recursive: true, force: true })
  }
})

test('gen:types recusa CLI em versão diferente da fixada no CI e --out fora de web/', () => {
  const dir = mkdtempSync(join(tmpdir(), 'gen-types-'))
  try {
    const env = {
      SUPABASE_CLI: makeFakeCli(dir),
      FAKE_CLI_LOG: join(dir, 'calls.log'),
      FAKE_CLI_VERSION: '2.115.0',
      FAKE_CLI_OUTPUT: RAW_CLI_OUTPUT,
    }
    const wrongVersion = runGen(['--check'], env)
    assert.equal(wrongVersion.status, 1)
    assert.match(wrongVersion.stderr, new RegExp(`exige ${PINNED_SUPABASE_CLI_VERSION.replaceAll('.', '\\.')}`))
    assert.equal(readFileSync(join(dir, 'calls.log'), 'utf8').includes('"gen"'), false)

    const outside = runGen(['--out', '../fora.ts'], env)
    assert.equal(outside.status, 2)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

function git(cwd: string, args: string[]) {
  const result = spawnSync('git', args, { cwd, encoding: 'utf8' })
  assert.equal(result.status, 0, `git ${args.join(' ')}: ${result.stderr}`)
}

function runDrift(cwd: string, file: string) {
  return spawnSync(process.execPath, [driftScript, file, '--cwd', cwd], { encoding: 'utf8' })
}

test('gate de drift: falha sem arquivo versionado, passa igual ao commit, falha com coluna adulterada', () => {
  const repo = mkdtempSync(join(tmpdir(), 'types-drift-'))
  try {
    git(repo, ['init', '-q'])
    git(repo, ['config', 'user.email', 'ci@example.test'])
    git(repo, ['config', 'user.name', 'CI'])
    git(repo, ['config', 'commit.gpgsign', 'false'])
    mkdirSync(join(repo, 'web/src/types'), { recursive: true })
    const file = 'web/src/types/database.generated.ts'
    const content = normalizeGeneratedTypes(RAW_CLI_OUTPUT)
    writeFileSync(join(repo, file), content)

    const untracked = runDrift(repo, file)
    assert.equal(untracked.status, 1)
    assert.match(untracked.stderr, /não está versionado/)

    git(repo, ['add', file])
    git(repo, ['commit', '-q', '-m', 'tipos'])
    const clean = runDrift(repo, file)
    assert.equal(clean.status, 0, clean.stderr)

    // Simula a regeneração depois de uma migration que muda o tipo de uma coluna.
    writeFileSync(join(repo, file), content.replace('id: string', 'id: number'))
    const drifted = runDrift(repo, file)
    assert.equal(drifted.status, 1)
    assert.match(drifted.stderr, /diverge do schema/)
    assert.match(drifted.stderr, /\+.*id: number/)

    writeFileSync(join(repo, file), content)
    assert.equal(runDrift(repo, file).status, 0)
  } finally {
    rmSync(repo, { recursive: true, force: true })
  }
})
