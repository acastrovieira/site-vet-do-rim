// ITER-004 AC11: `as unknown as` não volta para web/src.
// Executa o ESLint real com a configuração do repositório (prova de que a regra
// falha) e confere que nenhuma exceção em src/ fica sem motivo escrito.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import test from 'node:test'

import { ESLint } from 'eslint'

const webRoot = resolve(import.meta.dirname, '../..')
const srcRoot = join(webRoot, 'src')
const eslint = new ESLint({ cwd: webRoot })

async function restrictedSyntaxMessages(code: string, filePath: string) {
  const [result] = await eslint.lintText(code, { filePath: join(webRoot, filePath) })
  return result.messages.filter((message) => message.ruleId === 'no-restricted-syntax')
}

test('AC11: o lint de src/ falha com `as unknown as` (inclusive aninhado e em .tsx)', async () => {
  const ts = await restrictedSyntaxMessages(
    'const raw: unknown = JSON.parse("{}")\nexport const value = raw as unknown as { a: number }\n',
    'src/lib/__lint-probe.ts',
  )
  assert.equal(ts.length, 1)
  assert.match(ts[0].message, /as unknown as/)
  assert.equal(ts[0].severity, 2)

  const nested = await restrictedSyntaxMessages(
    'export function f(x: number) { return { y: (x as unknown as string).length } }\n',
    'src/app/api/__lint-probe/route.ts',
  )
  assert.equal(nested.length, 1)

  const tsx = await restrictedSyntaxMessages(
    'export function C({ v }: { v: number }) { return <span>{v as unknown as string}</span> }\n',
    'src/components/__LintProbe.tsx',
  )
  assert.equal(tsx.length, 1)
})

test('AC11: a regra não acusa o que é permitido (anotação `unknown`, cast único, outra pasta)', async () => {
  assert.deepEqual(
    await restrictedSyntaxMessages(
      'export async function f(r: Response) { const body: unknown = await r.json(); return body }\n',
      'src/lib/__lint-probe.ts',
    ),
    [],
  )
  assert.deepEqual(
    await restrictedSyntaxMessages('export const v = JSON.parse("1") as unknown\n', 'src/lib/__lint-probe.ts'),
    [],
  )
  // A regra é de web/src; testes e scripts não entram no escopo do AC11.
  assert.deepEqual(
    await restrictedSyntaxMessages('export const v = 1 as unknown as string\n', 'tests/unit/__lint-probe.ts'),
    [],
  )
})

test('AC11: exceção à regra em src/ só com motivo escrito', async () => {
  const withReason = await restrictedSyntaxMessages(
    '// eslint-disable-next-line no-restricted-syntax -- motivo de exemplo\nexport const v = 1 as unknown as string\n',
    'src/lib/__lint-probe.ts',
  )
  assert.deepEqual(withReason, [])

  const files: string[] = []
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name)
      if (entry.isDirectory()) walk(full)
      else if (/\.(ts|tsx)$/.test(entry.name)) files.push(full)
    }
  }
  walk(srcRoot)

  const withoutReason: string[] = []
  for (const file of files) {
    readFileSync(file, 'utf8').split('\n').forEach((line, index) => {
      if (/eslint-disable(?:-next-line|-line)?\b[^\n]*no-restricted-syntax/.test(line) && !/no-restricted-syntax[^\n]*--\s*\S/.test(line)) {
        withoutReason.push(`${relative(webRoot, file)}:${index + 1}`)
      }
    })
  }
  assert.deepEqual(withoutReason, [])
})
