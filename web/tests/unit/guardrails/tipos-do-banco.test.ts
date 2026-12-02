// Guardrails textuais: este arquivo lê código, SQL, YAML ou JSON como texto e NÃO executa
// código de `src/`. Não conta para a cobertura (ITER-004 AC3, AC6).
// Não importa nada de `src/`, `scripts/` nem `supabase/functions/` em tempo de execução
// (só `node:*` e `typescript` para AST); conferido por guardrails-sem-import.test.ts.
// Tema: tipos do banco como fonte única gerada pela CLI (ITER-004 AC10, AC11).
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import test from 'node:test'

const webRoot = resolve(import.meta.dirname, '../../..')
const repoRoot = resolve(webRoot, '..')
const typesFile = resolve(webRoot, 'src/types/database.ts')
const types = readFileSync(typesFile, 'utf8')

function listSource(dir: string): string[] {
  const files: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) files.push(...listSource(full))
    else if (/\.(ts|tsx)$/.test(entry.name)) files.push(full)
  }
  return files
}

test('AC10: database.ts deriva do arquivo gerado e não redeclara tabelas nem RPCs', () => {
  assert.match(types, /from '\.\/database\.generated\.ts'/)
  assert.match(types, /export type Database = \{/)
  assert.match(types, /Omit<GeneratedPublic, 'Functions'>/)
  // Nenhum bloco de tabela/linha/RPC escrito à mão.
  assert.doesNotMatch(types, /\bTables:\s*\{/)
  assert.doesNotMatch(types, /\bRow:\s*\{/)
  assert.doesNotMatch(types, /\bInsert:\s*\{/)
  assert.doesNotMatch(types, /\bReturns:\s*\{/)
  // O cabeçalho antigo ("escritos a mao", "NAO sao gerados") saiu.
  assert.doesNotMatch(types, /escritos a m[aã]o|NAO sao gerados/i)
})

test('AC10: só database.ts importa o arquivo gerado (ponto único `@/types/database`)', () => {
  const importers = listSource(resolve(webRoot, 'src'))
    .filter((file) => file !== typesFile)
    .filter((file) => /database\.generated/.test(readFileSync(file, 'utf8')))
    .map((file) => relative(webRoot, file))
  assert.deepEqual(importers, [])
})

test('AC10: cada argumento ampliado para `| null` é `DEFAULT NULL` numa migration', () => {
  const block = types.slice(types.indexOf('type NullDefaultArgs = {'), types.indexOf('type AcceptNull'))
  const entries = [...block.matchAll(/(\w+): ArgName<'(\w+)', '(\w+)'>/g)].map((m) => ({ key: m[1], fn: m[2], arg: m[3] }))
  assert.ok(entries.length >= 1, 'NullDefaultArgs não encontrado')

  const migrationsDir = resolve(repoRoot, 'supabase/migrations')
  const migrations = readdirSync(migrationsDir)
    .filter((name) => name.endsWith('.sql'))
    .map((name) => readFileSync(join(migrationsDir, name), 'utf8'))

  for (const { key, fn, arg } of entries) {
    assert.equal(key, fn, `${key}: chave e ArgName divergem`)
    const declaresNullDefault = migrations.some((sql) => {
      const start = sql.search(new RegExp(`FUNCTION\\s+public\\.${fn}\\s*\\(`, 'i'))
      if (start === -1) return false
      const signature = sql.slice(start, sql.indexOf(')', sql.indexOf('(', start)) + 1)
      return new RegExp(`\\b${arg}\\s+\\w+\\s+DEFAULT\\s+NULL\\b`, 'i').test(signature)
    })
    assert.ok(declaresNullDefault, `${fn}.${arg} não é DEFAULT NULL em public.${fn}`)
  }
})
