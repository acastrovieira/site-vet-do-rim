#!/usr/bin/env node
// ITER-004 (AC14): resume um relatório JSON do Playwright (PLAYWRIGHT_JSON_REPORT)
// em contagens de executados, pulados, falhos e instáveis, mais a lista dos
// testes pulados (arquivo e título, que são texto do código). Escreve no terminal
// e, no GitHub Actions, em $GITHUB_STEP_SUMMARY.
//
// REL-FIX-006 (B-24): quando alguma tentativa não é aprovada (failed, timedOut,
// interrupted; inclui teste `flaky`, que deixa o job verde), acrescenta a seção
// "Tentativas que falharam" com arquivo:linha e UMA linha de erro por entrada de
// `results[].errors[]` (no máximo 3 por tentativa). É o único dado de execução
// publicado, e de propósito só a primeira linha, sem códigos ANSI, cortada em 200
// caracteres e escapada: o resumo é público e não pode levar `Call log`,
// `Expected`/`Received` nem texto de página. Em estouro de tempo, a entrada
// "Test timeout of …" não tem location; usa spec.file:spec.line (via
// config.rootDir) e a entrada seguinte traz a linha da ação pendente.
// Com $GITHUB_OUTPUT, escreve `failed_attempts=true|false` (condição do upload do
// rastro no ci.yml). Relatório ausente: mensagem, exit 0, sem a saída. Relatório
// ilegível: mensagem, exit 1, sem a saída.
//
// Uso: node scripts/e2e-report-summary.mjs <relatorio.json> [--title <texto>]
import { appendFileSync, existsSync, readFileSync } from 'node:fs'
import { basename, isAbsolute, relative, resolve } from 'node:path'

const argv = process.argv.slice(2)
const titleIndex = argv.indexOf('--title')
const title = titleIndex === -1 ? 'E2E' : argv[titleIndex + 1]
const file = argv.find((arg, index) => !arg.startsWith('--') && index !== titleIndex + 1)

const FAILED_ATTEMPT = new Set(['failed', 'timedOut', 'interrupted'])
const MAX_ERRORS_PER_ATTEMPT = 3
const MAX_MESSAGE_LENGTH = 200

function emit(markdown) {
  console.log(markdown)
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${markdown}\n`)
}

if (!file || !existsSync(file)) {
  emit(`### ${title}\n\nRelatório do Playwright não encontrado: nenhum teste foi executado neste job.\n`)
  process.exit(0)
}

let report
try {
  report = JSON.parse(readFileSync(file, 'utf8'))
} catch {
  report = undefined
}
if (!report || typeof report !== 'object') {
  // Sem ecoar o conteúdo: a mensagem do JSON.parse cita trechos do arquivo.
  emit(`### ${title}\n\nRelatório do Playwright ilegível (JSON inválido).\n`)
  process.exit(1)
}

const stats = report.stats ?? {}
const rootDir = typeof report.config?.rootDir === 'string' ? report.config.rootDir : undefined
const skipped = []
const failedAttempts = []

// Texto que vem do teste ou do Playwright: nada de coluna de tabela, código nem HTML.
const escapeMarkdown = (text) => text.replaceAll('|', '\\|').replaceAll('`', '\\`').replaceAll('<', '&lt;')

function firstErrorLine(error) {
  const raw = typeof error?.message === 'string' ? error.message : String(error?.value ?? '')
  const line = raw.replace(/\u001b\[[0-9;]*m/g, '').split('\n').map((part) => part.trim()).find(Boolean) ?? '(sem mensagem)'
  const cut = line.length > MAX_MESSAGE_LENGTH ? `${line.slice(0, MAX_MESSAGE_LENGTH - 1)}…` : line
  return escapeMarkdown(cut)
}

// Caminho relativo a web/ (cwd do script no CI); fora de web/, só o nome do arquivo.
function displayPath(path) {
  const rel = relative(process.cwd(), resolve(path))
  return rel.startsWith('..') || isAbsolute(rel) ? basename(path) : rel
}

function specLocation(spec, here) {
  const specFile = spec.file ?? here[0]
  if (!specFile) return '?'
  const shown = rootDir ? displayPath(resolve(rootDir, specFile)) : specFile
  return spec.line ? `${shown}:${spec.line}` : shown
}

function errorLocation(error, fallback) {
  const location = error?.location
  return location?.file && location.line ? `${displayPath(location.file)}:${location.line}` : fallback
}

function collectFailedAttempts(spec, t, here) {
  const results = t.results ?? []
  const where = specLocation(spec, here)
  const outcome = t.status === 'flaky' ? 'flaky' : t.status === 'unexpected' ? 'falhou' : (t.status ?? '?')
  results.forEach((result, index) => {
    if (!FAILED_ATTEMPT.has(result?.status)) return
    const errors = Array.isArray(result.errors) && result.errors.length > 0 ? result.errors : [result.error]
    const name = [...here.slice(1), spec.title].join(' › ')
    const attempt = (Number.isInteger(result.retry) ? result.retry : index) + 1
    failedAttempts.push(escapeMarkdown(`- ${where} › ${name} [${t.projectName ?? ''}]`) + ` · tentativa ${attempt}/${results.length} · ${outcome}`)
    for (const error of errors.slice(0, MAX_ERRORS_PER_ATTEMPT)) {
      failedAttempts.push(`  - ${escapeMarkdown(errorLocation(error, where))} · ${firstErrorLine(error)}`)
    }
    if (errors.length > MAX_ERRORS_PER_ATTEMPT) failedAttempts.push(`  - (+${errors.length - MAX_ERRORS_PER_ATTEMPT} erros)`)
  })
}

function walk(suite, path) {
  const here = suite.title ? [...path, suite.title] : path
  for (const spec of suite.specs ?? []) {
    for (const t of spec.tests ?? []) {
      const status = t.status ?? t.results?.at(-1)?.status
      if (status === 'skipped') skipped.push(`${spec.file ?? here[0] ?? ''} › ${[...here.slice(1), spec.title].join(' › ')} [${t.projectName ?? ''}]`)
      collectFailedAttempts(spec, t, here)
    }
  }
  for (const child of suite.suites ?? []) walk(child, here)
}
for (const suite of report.suites ?? []) walk(suite, [])

const lines = [
  `### ${title}`,
  '',
  '| Executados (ok) | Falhos | Instáveis | Pulados |',
  '|---:|---:|---:|---:|',
  `| ${stats.expected ?? 0} | ${stats.unexpected ?? 0} | ${stats.flaky ?? 0} | ${stats.skipped ?? 0} |`,
  '',
]
if (failedAttempts.length > 0) {
  lines.push('#### Tentativas que falharam', '')
  lines.push(...failedAttempts)
  lines.push('')
}
if (skipped.length > 0) {
  lines.push('<details><summary>Testes pulados (motivo no próprio teste: falta de credencial/alvo)</summary>', '')
  for (const entry of skipped) lines.push(`- ${entry}`)
  lines.push('', '</details>', '')
}
emit(lines.join('\n'))

if (process.env.GITHUB_OUTPUT) {
  appendFileSync(process.env.GITHUB_OUTPUT, `failed_attempts=${failedAttempts.length > 0}\n`)
}
