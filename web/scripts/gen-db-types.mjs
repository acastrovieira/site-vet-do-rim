#!/usr/bin/env node
// ITER-004 (AC10): gera os tipos do Supabase a partir do replay LOCAL das
// migrations. Sem segredo, sem projeto remoto, sem tocar produção.
//
// Uso (de dentro de web/):
//   npm run gen:types                 # usa o banco local já com o replay feito
//   npm run gen:types -- --reset      # supabase db start + db reset --local --no-seed antes
//   npm run gen:types -- --check      # não escreve; sai 1 se o arquivo divergir
//   npm run gen:types -- --out <arq>  # caminho relativo a web/ (padrão abaixo)
//
// Pré-requisitos: Docker ativo e a Supabase CLI na MESMA versão do CI no PATH
// (ou em SUPABASE_CLI). A CLI de `web/node_modules` pode estar em outra versão;
// o script recusa versão diferente para a saída ser determinística.
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import {
  DEFAULT_TYPES_OUTPUT,
  PINNED_SUPABASE_CLI_VERSION,
  buildGenTypesArgs,
  normalizeGeneratedTypes,
  parseCliVersion,
} from './lib/db-types.mjs'

const webRoot = resolve(import.meta.dirname, '..')
const repoRoot = resolve(webRoot, '..')
const argv = process.argv.slice(2)

function option(name) {
  const index = argv.indexOf(name)
  if (index === -1) return null
  const value = argv[index + 1]
  if (!value || value.startsWith('--')) {
    console.error(`${name} exige um valor.`)
    process.exit(2)
  }
  return value
}

const known = new Set(['--reset', '--check', '--out'])
for (const arg of argv) {
  if (arg.startsWith('--') && !known.has(arg)) {
    console.error(`Opção desconhecida: ${arg}`)
    process.exit(2)
  }
}

const cli = process.env.SUPABASE_CLI || 'supabase'
const outPath = resolve(webRoot, option('--out') ?? DEFAULT_TYPES_OUTPUT)
if (!outPath.startsWith(`${webRoot}/`)) {
  console.error('--out precisa ficar dentro de web/.')
  process.exit(2)
}

function runCli(args, { capture = false } = {}) {
  const result = spawnSync(cli, args, {
    cwd: repoRoot,
    encoding: 'utf8',
    stdio: capture ? ['ignore', 'pipe', 'inherit'] : 'inherit',
    maxBuffer: 64 * 1024 * 1024,
  })
  if (result.error) {
    console.error(`Não foi possível executar "${cli}": ${result.error.message}`)
    process.exit(1)
  }
  if (result.status !== 0) {
    console.error(`"${cli} ${args.join(' ')}" saiu com status ${result.status}.`)
    process.exit(result.status ?? 1)
  }
  return result.stdout ?? ''
}

const version = parseCliVersion(runCli(['--version'], { capture: true }))
if (version !== PINNED_SUPABASE_CLI_VERSION) {
  console.error(
    `Supabase CLI ${version ?? 'desconhecida'} encontrada; a geração exige ${PINNED_SUPABASE_CLI_VERSION} `
      + '(a mesma do CI). Instale essa versão ou aponte SUPABASE_CLI para ela.',
  )
  process.exit(1)
}

if (argv.includes('--reset')) {
  runCli(['--workdir', repoRoot, 'db', 'start'])
  runCli(['--workdir', repoRoot, 'db', 'reset', '--local', '--no-seed'])
}

const generated = normalizeGeneratedTypes(runCli(buildGenTypesArgs(repoRoot), { capture: true }))
const displayPath = relative(repoRoot, outPath)

if (argv.includes('--check')) {
  const current = existsSync(outPath) ? readFileSync(outPath, 'utf8') : null
  if (current !== generated) {
    console.error(
      current === null
        ? `${displayPath} não existe: rode "npm --prefix web run gen:types" e commite o arquivo.`
        : `${displayPath} diverge do schema das migrations: rode "npm --prefix web run gen:types" e commite.`,
    )
    process.exit(1)
  }
  console.log(`${displayPath} confere com o schema das migrations.`)
} else {
  mkdirSync(dirname(outPath), { recursive: true })
  writeFileSync(outPath, generated)
  console.log(`Tipos gerados em ${displayPath} (Supabase CLI ${version}).`)
}
