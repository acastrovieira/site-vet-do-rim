#!/usr/bin/env node
// ITER-004 (AC10): gate de drift de arquivo gerado. Depois de regenerar o
// arquivo, falha se ele não estiver versionado ou se `git diff --exit-code`
// mostrar diferença em relação ao commit. Usado pelo job "Database Types".
//
// Uso: node scripts/check-generated-file-drift.mjs <caminho> [--cwd <dir>]
//   <caminho> é relativo ao diretório atual (ou a --cwd).
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'

const argv = process.argv.slice(2)
let cwd = process.cwd()
const files = []
for (let index = 0; index < argv.length; index += 1) {
  if (argv[index] === '--cwd') {
    cwd = resolve(argv[index + 1] ?? '.')
    index += 1
  } else {
    files.push(argv[index])
  }
}

if (files.length !== 1 || files[0].startsWith('--')) {
  console.error('Uso: node scripts/check-generated-file-drift.mjs <caminho> [--cwd <dir>]')
  process.exit(2)
}
const [file] = files

function git(args) {
  return spawnSync('git', args, { cwd, encoding: 'utf8' })
}

const tracked = git(['ls-files', '--error-unmatch', '--', file])
if (tracked.status !== 0) {
  console.error(
    `::error file=${file}::${file} não está versionado. Baixe o artefato do job, `
      + 'confira e commite o arquivo gerado (ou rode "npm --prefix web run gen:types" com Docker e a CLI fixada).',
  )
  process.exit(1)
}

const diff = git(['diff', '--exit-code', '--', file])
if (diff.status !== 0) {
  console.error(
    `::error file=${file}::${file} diverge do schema das migrations. `
      + 'Regenere com "npm --prefix web run gen:types" e commite o resultado.',
  )
  const lines = diff.stdout.split('\n')
  console.error(lines.slice(0, 200).join('\n'))
  if (lines.length > 200) console.error(`... (${lines.length - 200} linhas omitidas)`)
  process.exit(1)
}

console.log(`${file}: sem diferença em relação ao commit.`)
