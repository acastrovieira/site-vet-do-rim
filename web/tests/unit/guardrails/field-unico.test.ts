// Guardrails textuais: este arquivo lê código, SQL, YAML ou JSON como texto e NÃO executa
// código de `src/`. Não conta para a cobertura (ITER-004 AC3, AC6).
// Não importa nada de `src/`, `scripts/` nem `supabase/functions/` em tempo de execução
// (só `node:*` e `typescript` para AST); conferido por guardrails-sem-import.test.ts.
// Tema: componente `Field` único e regras jsx-a11y nos formulários migrados (ITER-005, AC10 e AC11).
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import test from 'node:test'

const webRoot = resolve(import.meta.dirname, '../../..')
const SHARED_FIELD = 'src/components/ui/Field.tsx'

/**
 * Lista de exceção VERSIONADA E FECHADA (AC10, D3): definições locais de
 * `Field`/`InputField` que continuam existindo. Só as três calculadoras
 * contidas (D3, saem na Sprint 6) e, temporariamente, `TFGCalculator`, que a
 * Onda 2 remove (AC21) — a Onda 2 tira esta linha. Mudar a lista exige o @po.
 */
const LOCAL_FIELD_EXCEPTIONS = new Map<string, string>([
  ['src/components/ferramentas/DietaRenalCalculator.tsx', 'InputField'],
  ['src/components/ferramentas/FluidoterapiaCalculator.tsx', 'Field'],
  ['src/components/ferramentas/ReposicaoEletroliticaCalculator.tsx', 'Field'],
  ['src/components/ferramentas/TFGCalculator.tsx', 'InputField'], // TEMPORÁRIA: sai com a tela única de IRIS (Onda 2, AC21)
])

const CONTAINED_CALCULATORS = [
  'src/components/ferramentas/DietaRenalCalculator.tsx',
  'src/components/ferramentas/FluidoterapiaCalculator.tsx',
  'src/components/ferramentas/ReposicaoEletroliticaCalculator.tsx',
]

/** Formulários migrados na Onda 1 (AC8). A tela única de IRIS entra na Onda 2. */
const MIGRATED = [
  'src/components/ferramentas/IRACalculator.tsx',
  'src/components/ferramentas/ControlePesoTool.tsx',
  'src/components/lab/ManualExamForm.tsx',
  'src/components/lab/ReviewFields.tsx',
  'src/app/lab/pacientes/novo/PacienteForm.tsx',
  'src/app/lab/tutores/novo/TutorForm.tsx',
  'src/app/lab/perfil/ProfileForm.tsx',
  'src/app/lab/tutores/[id]/TutorPetActions.tsx',
]

const LOCAL_DEFINITION = /\b(?:function|const|let|var|class)\s+(Field|InputField)\b/g

function sourceFiles(dir: string): string[] {
  const out: string[] = []
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) out.push(...sourceFiles(full))
    else if (/\.(tsx?|jsx?)$/.test(name)) out.push(relative(webRoot, full).split('\\').join('/'))
  }
  return out
}

const read = (file: string) => readFileSync(resolve(webRoot, file), 'utf8')

test('AC10: nenhuma definição local de Field/InputField fora do componente compartilhado e da lista de exceção', () => {
  const found = new Map<string, string[]>()
  for (const file of [...sourceFiles(resolve(webRoot, 'src/components')), ...sourceFiles(resolve(webRoot, 'src/app'))]) {
    if (file === SHARED_FIELD) continue
    const names = [...read(file).matchAll(LOCAL_DEFINITION)].map((m) => m[1])
    if (names.length) found.set(file, names)
  }
  const unexpected = [...found].filter(([file, names]) => names.some((n) => LOCAL_FIELD_EXCEPTIONS.get(file) !== n))
  assert.deepEqual(unexpected, [], 'use <Field> de @/components/ui/Field (ITER-005, AC10)')
  // Lista fechada: exceção que deixou de existir sai da lista (não vira passe livre).
  for (const [file, name] of LOCAL_FIELD_EXCEPTIONS) {
    assert.deepEqual(found.get(file), [name], `exceção desatualizada: ${file}`)
  }
})

test('AC10: o componente compartilhado existe e exporta Field com render-prop, useId e aria-describedby', () => {
  const source = read(SHARED_FIELD)
  assert.match(source, /^'use client'/)
  assert.match(source, /export function Field\(/)
  assert.match(source, /useId\(\)/)
  assert.match(source, /children\(control\)/)
  assert.match(source, /htmlFor=\{id\}/)
  assert.doesNotMatch(source, /\b(headers|cookies)\(\)|dangerouslySetInnerHTML|<script/)
})

test('AC7/AC8: os formulários migrados usam o Field compartilhado', () => {
  for (const file of MIGRATED) {
    assert.match(read(file), /from '@\/components\/ui\/Field'/, file)
  }
})

test('AC10: label-has-associated-control (e as jsx-a11y da especificação) como erro nos arquivos migrados', () => {
  const config = read('eslint.config.mjs')
  const block = config.slice(config.indexOf('ITER-005 AC10'))
  assert.match(block, /"jsx-a11y\/label-has-associated-control": \["error"/)
  for (const rule of ['alt-text', 'aria-props', 'aria-proptypes', 'aria-unsupported-elements', 'role-has-required-aria-props', 'role-supports-aria-props']) {
    assert.match(block, new RegExp(`"jsx-a11y/${rule}": "error"`), rule)
  }
  for (const file of [SHARED_FIELD, ...MIGRATED]) {
    // `[` em caminho de glob do ESLint precisa ser escapado como `[[]`.
    assert.ok(block.includes(`"${file.replace('[id]', '[[]id]')}"`), `eslint.config.mjs sem ${file}`)
  }
})

test('AC11 (D3): as calculadoras contidas não importam o Field nem o hook de foco', () => {
  for (const file of CONTAINED_CALCULATORS) {
    const source = read(file)
    assert.doesNotMatch(source, /@\/components\/ui\/Field|useFocusFirstInvalid/, file)
  }
})

test('AC11 (D3): o stub de react do harness de caracterização continua exportando só useState', () => {
  const stub = read('tests/unit/support/characterization/stubs/react.mjs')
  const exported = [...stub.matchAll(/export\s+(?:function|const|let)\s+(\w+)/g)].map((m) => m[1])
  assert.ok(!exported.includes('useId'), 'o stub não pode ganhar useId (AC11)')
})
