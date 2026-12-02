#!/usr/bin/env node
// ITER-004 (AC14): resume um relatório JSON do Playwright (PLAYWRIGHT_JSON_REPORT)
// em contagens de executados, pulados, falhos e instáveis, mais a lista dos
// testes pulados (arquivo e título, que são texto do código; nada de dado de
// execução). Escreve no terminal e, no GitHub Actions, em $GITHUB_STEP_SUMMARY.
//
// Uso: node scripts/e2e-report-summary.mjs <relatorio.json> [--title <texto>]
import { appendFileSync, existsSync, readFileSync } from 'node:fs'

const argv = process.argv.slice(2)
const titleIndex = argv.indexOf('--title')
const title = titleIndex === -1 ? 'E2E' : argv[titleIndex + 1]
const file = argv.find((arg, index) => !arg.startsWith('--') && index !== titleIndex + 1)

function emit(markdown) {
  console.log(markdown)
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${markdown}\n`)
}

if (!file || !existsSync(file)) {
  emit(`### ${title}\n\nRelatório do Playwright não encontrado: nenhum teste foi executado neste job.\n`)
  process.exit(0)
}

const report = JSON.parse(readFileSync(file, 'utf8'))
const stats = report.stats ?? {}
const skipped = []

function walk(suite, path) {
  const here = suite.title ? [...path, suite.title] : path
  for (const spec of suite.specs ?? []) {
    for (const t of spec.tests ?? []) {
      const status = t.status ?? t.results?.at(-1)?.status
      if (status === 'skipped') skipped.push(`${spec.file ?? here[0] ?? ''} › ${[...here.slice(1), spec.title].join(' › ')} [${t.projectName ?? ''}]`)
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
if (skipped.length > 0) {
  lines.push('<details><summary>Testes pulados (motivo no próprio teste: falta de credencial/alvo)</summary>', '')
  for (const entry of skipped) lines.push(`- ${entry}`)
  lines.push('', '</details>', '')
}
emit(lines.join('\n'))
