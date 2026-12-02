// Verificador do piso de cobertura (ITER-004, AC3).
//
// Uso (de web/): node scripts/check-coverage-floor.mjs [--config <json>] [--lcov <lcov.info>] [--summary <md>]
// Padrões: tests/coverage-floor.json, o caminho `lcov` do próprio arquivo, e
// coverage/coverage-summary.md. Sai com código 1 se houver violação, se faltar
// escopo no lcov, se o lcov não existir ou se a configuração for inválida.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  checkCoverageFloorHistory,
  evaluateCoverage,
  formatCoverageReport,
  parseLcov,
  validateCoverageFloorConfig,
} from './lib/coverage-floor.mjs'

const webRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')

function argValue(name) {
  const index = process.argv.indexOf(name)
  if (index === -1) return undefined
  const value = process.argv[index + 1]
  if (!value || value.startsWith('--')) {
    console.error(`Argumento ${name} exige um valor.`)
    process.exit(1)
  }
  return value
}

function main() {
  const configPath = resolve(webRoot, argValue('--config') ?? 'tests/coverage-floor.json')
  let config
  try {
    config = validateCoverageFloorConfig(JSON.parse(readFileSync(configPath, 'utf8')))
  } catch (error) {
    console.error(`Piso de cobertura: ${error instanceof Error ? error.message : String(error)}`)
    return 1
  }

  const historyProblems = checkCoverageFloorHistory(config)
  if (historyProblems.length > 0) {
    console.error('Piso de cobertura: historico inconsistente.')
    for (const problem of historyProblems) console.error(`- ${problem}`)
    return 1
  }

  const lcovPath = resolve(webRoot, argValue('--lcov') ?? config.lcov)
  if (!existsSync(lcovPath)) {
    console.error('Piso de cobertura: lcov não encontrado; rode `npm test` antes.')
    return 1
  }

  const result = evaluateCoverage({
    config,
    lcovRecords: parseLcov(readFileSync(lcovPath, 'utf8'), webRoot),
    webRoot,
  })
  const report = formatCoverageReport(result, config)
  console.log(`\n${report}`)

  const summaryPath = resolve(webRoot, argValue('--summary') ?? 'coverage/coverage-summary.md')
  mkdirSync(dirname(summaryPath), { recursive: true })
  writeFileSync(summaryPath, report)

  return result.ok ? 0 : 1
}

process.exit(main())
