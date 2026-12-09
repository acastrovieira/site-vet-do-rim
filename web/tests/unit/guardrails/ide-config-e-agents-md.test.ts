// Guardrails textuais: este arquivo lê código, SQL, YAML ou JSON como texto e NÃO executa
// código de `src/`. Não conta para a cobertura (ITER-004 AC3, AC6).
// Não importa nada de `src/`, `scripts/` nem `supabase/functions/` em tempo de execução
// (só `node:*` e `typescript` para AST); conferido por guardrails-sem-import.test.ts.
// Tema: `.aiox-core/core-config.yaml` e `AGENTS.md` da raiz (REL-FIX-078, AC7). (a) cada alvo de
// `ideSync.targets` com chave em `ide.configs` tem o mesmo `enabled` (senão o `ide-sync` recria
// pastas de IDE que a ITER-006 tirou); (b) com o alvo `codex` desligado, `AGENTS.md` não aponta
// `.codex` (pasta removida). Leitura por indentação, sem parser de YAML (o pacote `yaml` não é
// permitido aqui, ver guardrails-sem-import.test.ts); só lê os dois blocos e escalares `chave: valor`.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const testsUnitDir = resolve(import.meta.dirname, '..')
const repoRoot = resolve(testsUnitDir, '../../..')

const coreConfig = readFileSync(resolve(repoRoot, '.aiox-core/core-config.yaml'), 'utf8')
const agentsMd = readFileSync(resolve(repoRoot, 'AGENTS.md'), 'utf8')

const isIgnorable = (line: string) => line.trim() === '' || /^\s*#/.test(line)
const indentOf = (line: string) => line.length - line.trimStart().length

// Linhas filhas de `key:` (que deve aparecer uma única vez com o recuo `indent` em `lines`).
function childBlock(lines: string[], key: string, indent: number): string[] | undefined {
  const escaped = key.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&')
  const header = new RegExp(`^ {${indent}}${escaped}:\\s*(#.*)?$`)
  const starts = lines.flatMap((line, index) => (header.test(line) ? [index] : []))
  if (starts.length === 0) return undefined
  assert.equal(starts.length, 1, `chave ${key} repetida no recuo ${indent}`)
  const block: string[] = []
  for (const line of lines.slice(starts[0] + 1)) {
    if (isIgnorable(line)) continue
    if (indentOf(line) <= indent) break
    block.push(line)
  }
  return block
}

// Filhos diretos de um bloco: nome da chave -> valor escalar ('' se a chave abre sub-bloco).
function directChildren(block: string[]): { indent: number; entries: Map<string, string> } {
  const indent = block.length > 0 ? indentOf(block[0]) : 0
  const entries = new Map<string, string>()
  for (const line of block) {
    if (indentOf(line) !== indent) continue
    const match = /^\s*([A-Za-z0-9_-]+):\s*([^#]*?)\s*(#.*)?$/.exec(line)
    if (match) entries.set(match[1], match[2])
  }
  return { indent, entries }
}

function readBoolean(raw: string | undefined, label: string): boolean {
  assert.ok(raw === 'true' || raw === 'false', `${label} não é true/false: ${raw}`)
  return raw === 'true'
}

const configLines = coreConfig.split(/\r?\n/)

function ideConfigs(): Map<string, boolean> {
  const ide = childBlock(configLines, 'ide', 0)
  assert.ok(ide, 'core-config.yaml sem o bloco ide:')
  const configs = childBlock(ide, 'configs', directChildren(ide).indent)
  assert.ok(configs && configs.length > 0, 'core-config.yaml sem ide.configs')
  const result = new Map<string, boolean>()
  for (const [name, raw] of directChildren(configs).entries) {
    result.set(name, readBoolean(raw, `ide.configs.${name}`))
  }
  return result
}

function ideSyncTargets(): Map<string, boolean> {
  const ideSync = childBlock(configLines, 'ideSync', 0)
  assert.ok(ideSync, 'core-config.yaml sem o bloco ideSync:')
  const targets = childBlock(ideSync, 'targets', directChildren(ideSync).indent)
  assert.ok(targets && targets.length > 0, 'core-config.yaml sem ideSync.targets')
  const { indent, entries } = directChildren(targets)
  const result = new Map<string, boolean>()
  for (const name of entries.keys()) {
    const target = childBlock(targets, name, indent)
    assert.ok(target, `ideSync.targets.${name} sem corpo`)
    const enabled = directChildren(target).entries.get('enabled')
    result.set(name, readBoolean(enabled, `ideSync.targets.${name}.enabled`))
  }
  return result
}

test('REL-FIX-078 AC7 (a): ideSync.targets[alvo].enabled === ide.configs[alvo] em todo alvo com chave nos dois', () => {
  const configs = ideConfigs()
  const targets = ideSyncTargets()
  const shared = [...targets.keys()].filter((name) => configs.has(name))
  // Controle de vacuidade: sem `claude-code` nos dois blocos a comparação não prova nada.
  assert.ok(shared.includes('claude-code'), `alvos comparados: ${shared.join(', ') || '(nenhum)'}`)
  const divergent = shared
    .filter((name) => targets.get(name) !== configs.get(name))
    .map((name) => `${name}: ideSync ${targets.get(name)} x ide.configs ${configs.get(name)}`)
  assert.deepEqual(divergent, [])
})

test('REL-FIX-078 AC7 (b): com o alvo codex desligado, AGENTS.md não aponta .codex', () => {
  const codexEnabled = ideSyncTargets().get('codex')
  if (codexEnabled === true) return
  const offending = agentsMd
    .split(/\r?\n/)
    .map((line, index) => ({ line, number: index + 1 }))
    .filter(({ line }) => line.includes('.codex'))
    .map(({ line, number }) => `AGENTS.md:${number}: ${line.trim()}`)
  assert.deepEqual(offending, [])
})
