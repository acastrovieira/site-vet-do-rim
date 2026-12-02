#!/usr/bin/env node
// ITER-004 (AC13): roda um grupo da lista única de E2E (`tests/e2e-groups.json`).
//
// Uso (de dentro de web/):
//   node scripts/run-e2e-group.mjs <grupo> [argumentos extras do Playwright]
//   node scripts/run-e2e-group.mjs <grupo> --list    # só imprime os specs
//
// Sem `--project` nos extras, usa os projects do grupo. Grupos com
// `runner: "cycle-scripts"` (autenticados) não rodam por aqui: eles precisam dos
// ciclos `scripts/e2e-*-cycle.mjs`, que criam e removem os usuários sintéticos.
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { WEB_ROOT, compareGroupsWithDisk, getGroup, listSpecFiles, loadE2eGroups, specPathsForGroup } from './lib/e2e-groups.mjs'

const [groupName, ...extra] = process.argv.slice(2)
if (!groupName || groupName.startsWith('-')) {
  console.error('Uso: node scripts/run-e2e-group.mjs <grupo> [--list] [argumentos do Playwright]')
  process.exit(2)
}

const manifest = loadE2eGroups()
const group = getGroup(groupName, manifest)
const { ungrouped, missing } = compareGroupsWithDisk(manifest, listSpecFiles())
if (ungrouped.length > 0 || missing.length > 0) {
  console.error(`tests/e2e-groups.json desatualizado. Sem grupo: ${ungrouped.join(', ') || '-'}; inexistentes: ${missing.join(', ') || '-'}.`)
  process.exit(1)
}

const specs = specPathsForGroup(groupName, manifest)
if (extra.includes('--list')) {
  console.log(specs.join('\n'))
  process.exit(0)
}

if (group.runner === 'cycle-scripts') {
  console.error(`O grupo "${groupName}" roda pelos ciclos scripts/e2e-*-cycle.mjs (usuários sintéticos), não por aqui.`)
  process.exit(2)
}

const playwrightCli = join(WEB_ROOT, 'node_modules', '@playwright', 'test', 'cli.js')
if (!existsSync(playwrightCli)) {
  console.error('Playwright não instalado: rode npm ci em web/.')
  process.exit(1)
}

const hasProject = extra.some((arg) => arg === '--project' || arg.startsWith('--project='))
const projectArgs = hasProject ? [] : group.projects.map((project) => `--project=${project}`)
const args = [playwrightCli, 'test', ...specs, ...projectArgs, ...extra]

console.log(`> playwright test [grupo ${groupName}: ${specs.length} specs] ${[...projectArgs, ...extra].join(' ')}`)
const result = spawnSync(process.execPath, args, { cwd: WEB_ROOT, stdio: 'inherit', env: process.env })
if (result.error) throw result.error
process.exit(result.status ?? 1)
