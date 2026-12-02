// ITER-004 (AC13): leitura e validação da lista única de E2E
// (`web/tests/e2e-groups.json`). Só `node:*`: é importado também por
// `playwright.config.ts`.
import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

export const WEB_ROOT = resolve(import.meta.dirname, '../..')
export const E2E_GROUPS_FILE = resolve(WEB_ROOT, 'tests/e2e-groups.json')
export const E2E_DIR = resolve(WEB_ROOT, 'tests/e2e')

const SPEC_NAME = /^[a-z0-9][a-z0-9-]*\.spec\.ts$/
const GROUP_NAME = /^[a-z][a-z0-9-]*$/
const PROJECT_NAME = /^[a-z][a-z0-9-]*$/

export function loadE2eGroups(file = E2E_GROUPS_FILE) {
  const manifest = JSON.parse(readFileSync(file, 'utf8'))
  validateE2eGroups(manifest)
  return manifest
}

/** Lança se o manifesto estiver malformado. Não olha o disco. */
export function validateE2eGroups(manifest) {
  if (!manifest || typeof manifest !== 'object' || !manifest.groups || typeof manifest.groups !== 'object') {
    throw new Error('e2e-groups: objeto "groups" ausente.')
  }
  const names = Object.keys(manifest.groups)
  if (names.length === 0) throw new Error('e2e-groups: nenhum grupo.')
  for (const name of names) {
    if (!GROUP_NAME.test(name)) throw new Error(`e2e-groups: nome de grupo inválido "${name}".`)
    const group = manifest.groups[name]
    if (!Array.isArray(group.specs) || group.specs.length === 0) {
      throw new Error(`e2e-groups: grupo "${name}" sem specs.`)
    }
    if (!Array.isArray(group.projects) || group.projects.length === 0) {
      throw new Error(`e2e-groups: grupo "${name}" sem projects.`)
    }
    for (const spec of group.specs) {
      if (typeof spec !== 'string' || !SPEC_NAME.test(spec)) {
        throw new Error(`e2e-groups: spec inválido em "${name}": ${JSON.stringify(spec)}.`)
      }
    }
    if (new Set(group.specs).size !== group.specs.length) {
      throw new Error(`e2e-groups: spec repetido em "${name}".`)
    }
    for (const project of group.projects) {
      if (typeof project !== 'string' || !PROJECT_NAME.test(project)) {
        throw new Error(`e2e-groups: project inválido em "${name}": ${JSON.stringify(project)}.`)
      }
    }
  }
  return manifest
}

export function groupNames(manifest = loadE2eGroups()) {
  return Object.keys(manifest.groups)
}

export function getGroup(name, manifest = loadE2eGroups()) {
  const group = manifest.groups[name]
  if (!group) {
    throw new Error(`Grupo de E2E desconhecido: "${name}". Grupos: ${groupNames(manifest).join(', ')}.`)
  }
  return group
}

/** Caminhos relativos a `web/` (o que o Playwright recebe na linha de comando). */
export function specPathsForGroup(name, manifest = loadE2eGroups()) {
  return getGroup(name, manifest).specs.map((spec) => `tests/e2e/${spec}`)
}

/** Regex para `testMatch`/`testIgnore` do Playwright a partir dos specs do grupo. */
export function specRegexForGroup(name, manifest = loadE2eGroups()) {
  const alternatives = getGroup(name, manifest).specs
    .map((spec) => spec.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  return new RegExp(`(^|[\\\\/])(${alternatives.join('|')})$`)
}

export function listSpecFiles(dir = E2E_DIR) {
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.spec.ts'))
    .map((entry) => entry.name)
    .sort()
}

/** Specs do disco sem grupo e specs do manifesto que não existem no disco. */
export function compareGroupsWithDisk(manifest, specFiles) {
  const grouped = new Set(Object.values(manifest.groups).flatMap((group) => group.specs))
  const onDisk = new Set(specFiles)
  return {
    ungrouped: [...onDisk].filter((spec) => !grouped.has(spec)).sort(),
    missing: [...grouped].filter((spec) => !onDisk.has(spec)).sort(),
  }
}
