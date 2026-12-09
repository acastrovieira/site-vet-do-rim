#!/usr/bin/env node
// OPS-002 (E-06): decide quais backups apagar (retenção por quantidade).
//
// Uso:   node retention.mjs --keep <N> [--protect <nome>] < lista-de-nomes.txt
// Entrada (stdin): um nome de arquivo por linha (saída de `rclone lsf`).
// Saída  (stdout): um nome por linha: os que DEVEM ser apagados. Nunca apaga nome fora do padrão.
//
// Regras: mantém os N mais recentes (pelo carimbo no nome); nunca apaga o arquivo
// protegido (o que acabou de ser enviado); aborta se a conta não fecha.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export const BACKUP_NAME = /^vetdorim-supabase_(\d{4}-\d{2}-\d{2}T\d{6}Z)\.tar\.gz\.age$/

/**
 * @param {string[]} names
 * @param {{ keep: number, protect?: string | null }} options
 * @returns {{ keep: string[], remove: string[], ignored: string[] }}
 */
export function planRetention(names, { keep, protect = null }) {
  if (!Number.isInteger(keep) || keep < 1) {
    throw new Error('keep precisa ser um inteiro >= 1')
  }
  const valid = []
  const ignored = []
  for (const raw of names) {
    const name = raw.trim()
    if (name === '') continue
    const match = BACKUP_NAME.exec(name)
    if (match) valid.push({ name, stamp: match[1] })
    else ignored.push(name)
  }
  const unique = [...new Map(valid.map((v) => [v.name, v])).values()]
  unique.sort((a, b) => (a.stamp < b.stamp ? 1 : a.stamp > b.stamp ? -1 : 0))
  const kept = unique.slice(0, keep).map((v) => v.name)
  const remove = unique.slice(keep).map((v) => v.name)
  if (protect && remove.includes(protect)) {
    throw new Error(`o arquivo protegido ${protect} estaria na lista para apagar (relógio ou nome fora de ordem)`)
  }
  if (kept.length + remove.length !== unique.length) {
    throw new Error('a conta de retenção não fecha')
  }
  return { keep: kept, remove, ignored }
}

function parseArgs(argv) {
  const args = { keep: NaN, protect: null }
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--keep') args.keep = Number(argv[++i])
    else if (argv[i] === '--protect') args.protect = argv[++i] ?? null
    else throw new Error(`argumento desconhecido: ${argv[i]}`)
  }
  return args
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const { keep, protect } = parseArgs(process.argv.slice(2))
    const input = readFileSync(0, 'utf8').split('\n')
    const plan = planRetention(input, { keep, protect })
    for (const name of plan.ignored) process.stderr.write(`ignorado (fora do padrão): ${name}\n`)
    process.stderr.write(`mantidos: ${plan.keep.length}; a apagar: ${plan.remove.length}\n`)
    for (const name of plan.remove) process.stdout.write(`${name}\n`)
  } catch (error) {
    process.stderr.write(`erro: ${error instanceof Error ? error.message : String(error)}\n`)
    process.exit(1)
  }
}
