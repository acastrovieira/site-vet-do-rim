// Guardrails textuais: este arquivo lê código, SQL, YAML ou JSON como texto e NÃO executa
// código de `src/`. Não conta para a cobertura (ITER-004 AC3, AC6).
// Não importa nada de `src/`, `scripts/` nem `supabase/functions/` em tempo de execução
// (só `node:*` e `typescript` para AST); conferido por guardrails-sem-import.test.ts.
// Tema: selo de status do paciente com rótulo único e compartilhado (LAB-FIX-014, B-46).
// Casam por texto, sem número de linha. Os valores do CHECK, as classes de cor e as opções do
// formulário estão escritos à mão aqui; o teste do mapa (tests/unit/status-paciente.test.ts)
// fixa a mesma lista de cinco valores do lado do módulo.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import test from 'node:test'

const webRoot = resolve(import.meta.dirname, '../../..')
const repoRoot = resolve(webRoot, '..')
const srcDir = resolve(webRoot, 'src')
const migrationsDir = resolve(repoRoot, 'supabase/migrations')

const MODULO = 'src/lib/lab/status-paciente.ts'
const EXPORT_FORMAT = 'src/lib/lab/export-format.ts'
const LISTA = 'src/app/lab/pacientes/page.tsx'
const FICHA_PACIENTE = 'src/app/lab/pacientes/[petId]/page.tsx'
const FICHA_TUTOR = 'src/app/lab/tutores/[id]/TutorPetActions.tsx'
const FORMULARIO = 'src/app/lab/pacientes/novo/PacienteForm.tsx'

const CHECK_MIGRATION = '20260531000000_full_schema_setup.sql'
const VALORES_CHECK = ['ativo', 'em_tratamento', 'alta', 'inativo', 'obito']
const ATUALIZAR_JUNTOS =
  'mudou o CHECK de status_paciente: atualize juntos src/lib/lab/status-paciente.ts, ' +
  'tests/unit/status-paciente.test.ts e este guardrail (LAB-FIX-014, AC2)'

const read = (rel: string) => readFileSync(resolve(webRoot, rel), 'utf8')
const collapse = (text: string) => text.replace(/\s+/g, ' ')

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) return walk(full)
    return /\.tsx?$/.test(name) ? [full] : []
  })
}

const srcFiles = walk(srcDir)
  .map((full) => relative(webRoot, full).split('\\').join('/'))
  .sort()

// ---------------------------------------------------------------------------
// AC2: os cinco valores do CHECK, em uma única migration
// ---------------------------------------------------------------------------

const stripSqlComments = (sql: string) => sql.replace(/--[^\n]*/g, '')
const CHECK_RE = /CHECK\s*\(\s*status_paciente\s+IN\s*\(([^)]*)\)\s*\)/gi

const migrations = readdirSync(migrationsDir)
  .filter((name) => name.endsWith('.sql'))
  .sort()
  .map((name) => ({ name, sql: stripSqlComments(readFileSync(resolve(migrationsDir, name), 'utf8')) }))

test('AC2 a: há um único CHECK (status_paciente IN (...)) nas migrations, com os cinco valores', () => {
  assert.ok(migrations.length > 20, 'varredura de supabase/migrations vazia ou quebrada')
  const ocorrencias = migrations.flatMap(({ name, sql }) =>
    [...sql.matchAll(CHECK_RE)].map((match) => ({ name, lista: match[1] })),
  )
  assert.equal(ocorrencias.length, 1, ATUALIZAR_JUNTOS)
  const [{ name, lista }] = ocorrencias
  assert.equal(name, CHECK_MIGRATION, ATUALIZAR_JUNTOS)
  const valores = lista.split(',').map((item) => item.replace(/['"\s]/g, ''))
  assert.equal(valores.length, VALORES_CHECK.length, ATUALIZAR_JUNTOS)
  assert.deepEqual([...valores].sort(), [...VALORES_CHECK].sort(), ATUALIZAR_JUNTOS)
})

test('AC2 b: nenhuma outra migration cria ou troca CHECK/CONSTRAINT sobre status_paciente', () => {
  const problemas = migrations
    .filter(({ name }) => name !== CHECK_MIGRATION)
    .flatMap(({ name, sql }) =>
      sql
        .split(';')
        .filter((instrucao) => /status_paciente/i.test(instrucao) && /\b(CHECK|CONSTRAINT)\b/i.test(instrucao))
        .map(() => name),
    )
  assert.deepEqual(problemas, [], ATUALIZAR_JUNTOS)
})

// ---------------------------------------------------------------------------
// AC4: um único mapa de status do paciente em todo web/src
// ---------------------------------------------------------------------------

test('AC4: a varredura de web/src alcança .ts e .tsx, inclusive o módulo e a exceção nomeada', () => {
  assert.ok(srcFiles.length > 100, 'varredura de web/src vazia ou quebrada')
  for (const rel of [MODULO, EXPORT_FORMAT, LISTA, FICHA_PACIENTE, FICHA_TUTOR, FORMULARIO]) {
    assert.ok(srcFiles.includes(rel), `${rel} fora da varredura`)
  }
})

test('AC4 a: STATUS_LABELS só é declarado em export-format.ts', () => {
  const declara = /\b(?:const|let|var)\s+STATUS_LABELS\b/
  // Exceção nomeada: o STATUS_LABELS de export-format.ts rotula o status de referência de exame
  // (`status_ref`), outro conceito; não é o mapa de status do paciente.
  assert.match(read(EXPORT_FORMAT), declara, 'a exceção nomeada deixou de existir: revise o guardrail')
  const fora = srcFiles.filter((rel) => rel !== EXPORT_FORMAT && declara.test(read(rel)))
  assert.deepEqual(fora, [], 'cópia de STATUS_LABELS: use src/lib/lab/status-paciente.ts')
})

test('AC4 b: STATUS_PACIENTE_LABELS só é declarado no módulo compartilhado', () => {
  const declara = /\b(?:const|let|var)\s+STATUS_PACIENTE_LABELS\b/
  assert.match(read(MODULO), declara)
  const fora = srcFiles.filter((rel) => rel !== MODULO && declara.test(read(rel)))
  assert.deepEqual(fora, [])
})

test('AC4 c: os rótulos "Em tratamento" e "Óbito" só existem como literal no módulo', () => {
  const literal = /(['"`])(?:Em tratamento|Óbito)\1/
  assert.match(read(MODULO), literal)
  const fora = srcFiles.filter((rel) => rel !== MODULO && literal.test(read(rel).normalize('NFC')))
  assert.deepEqual(fora, [], 'rótulo de status do paciente fora de src/lib/lab/status-paciente.ts')
})

test('AC4: as três telas e o formulário importam de @/lib/lab/status-paciente', () => {
  const importa = (nome: string) =>
    new RegExp(`import\\s*\\{[^}]*\\b${nome}\\b[^}]*\\}\\s*from\\s*'@/lib/lab/status-paciente'`)
  assert.match(read(LISTA), importa('statusLabel'), LISTA)
  assert.match(read(FICHA_PACIENTE), importa('statusPaciente'), FICHA_PACIENTE)
  assert.match(read(FICHA_TUTOR), importa('statusPaciente'), FICHA_TUTOR)
  assert.match(read(FORMULARIO), importa('statusLabel'), FORMULARIO)
})

// ---------------------------------------------------------------------------
// AC5, AC6, AC8: selo da lista de pacientes
// ---------------------------------------------------------------------------

const COR_RESERVA_LISTA = 'bg-slate-50 text-slate-500 dark:bg-white/10 dark:text-science-300'

function seloDaLista(): { className: string; conteudo: string } {
  const lista = read(LISTA)
  const selos = [...lista.matchAll(/<span className=\{`([^`]*statusColors\[[^`]*)`\}>([\s\S]*?)<\/span>/g)]
  assert.equal(selos.length, 1, 'selo de status da lista não encontrado (ou duplicado)')
  return { className: selos[0][1], conteudo: selos[0][2].trim() }
}

test('AC5/AC6: o selo da lista desenha statusLabel(pet.status_paciente), nunca o valor cru', () => {
  const { conteudo } = seloDaLista()
  assert.equal(conteudo, '{statusLabel(pet.status_paciente)}')
  assert.doesNotMatch(read(LISTA), /\{\s*(?:pet|p)\.status_paciente\s*\}/, 'valor cru do banco como texto na lista')
})

test('AC5: o selo da lista não tem capitalize; a coluna Espécie continua com capitalize', () => {
  const { className } = seloDaLista()
  assert.doesNotMatch(className, /\bcapitalize\b/)
  const especie = read(LISTA).match(/<td className="([^"]*)">\{pet\.especie\}<\/td>/)
  assert.ok(especie, 'coluna Espécie não encontrada')
  assert.match(especie[1], /\bcapitalize\b/, 'a remoção do capitalize é só no selo (espécie é da B-47)')
})

test('AC8: classe do selo da lista indexada pelo valor do banco, com a reserva de hoje', () => {
  const { className } = seloDaLista()
  assert.equal(
    className,
    `inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold \${statusColors[pet.status_paciente] ?? '${COR_RESERVA_LISTA}'}`,
  )
})

test('AC8: statusColors da lista mantém as cinco classes de hoje (D2, cores não mudam)', () => {
  const bloco = read(LISTA).match(/const statusColors: Record<string, string> = \{([\s\S]*?)\n\s*\}/)
  assert.ok(bloco, 'statusColors não encontrado na lista')
  const entradas = Object.fromEntries([...bloco[1].matchAll(/(\w+):\s*'([^']*)'/g)].map((m) => [m[1], m[2]]))
  assert.deepEqual(entradas, {
    ativo: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300',
    em_tratamento: 'bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300',
    alta: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300',
    inativo: 'bg-slate-50 text-slate-500 dark:bg-white/10 dark:text-science-300',
    obito: 'bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300',
  })
})

// ---------------------------------------------------------------------------
// AC7 b: fichas do paciente e do tutor
// ---------------------------------------------------------------------------

const seloFicha = (padding: string) =>
  `<span className={\`text-xs font-semibold ${padding} py-0.5 rounded-full \${statusInfo.color}\`}> {statusInfo.label} </span>`

for (const [rel, selos] of [
  [FICHA_PACIENTE, [seloFicha('px-2.5'), seloFicha('px-2')]],
  [FICHA_TUTOR, [seloFicha('px-2.5')]],
] as const) {
  test(`AC7 b: ${rel} calcula statusInfo por statusPaciente e mantém o JSX dos selos`, () => {
    const fonte = read(rel)
    const atribuicoes = [...fonte.matchAll(/\bstatusInfo\s*=\s*([^\n]*)/g)].map((m) => m[1].trim())
    assert.deepEqual(atribuicoes, ['statusPaciente(pet.status_paciente)'])
    assert.doesNotMatch(fonte, /STATUS_PACIENTE_LABELS/, 'consulta inline ao mapa: use statusPaciente()')
    const plano = collapse(fonte)
    for (const selo of selos) assert.ok(plano.includes(selo), `selo mudou: ${selo}`)
    assert.equal(plano.split('{statusInfo.label}').length - 1, selos.length)
  })
}

// ---------------------------------------------------------------------------
// AC10: módulo puro, sem import e sem diretiva
// ---------------------------------------------------------------------------

test('AC10: o módulo não importa nada e não tem diretiva', () => {
  const modulo = read(MODULO)
  assert.doesNotMatch(modulo, /^\s*import\b/m, 'import no módulo')
  assert.doesNotMatch(modulo, /\bimport\s*\(/, 'import() no módulo')
  assert.doesNotMatch(modulo, /\brequire\s*\(/, 'require no módulo')
  assert.doesNotMatch(modulo, /^\s*export\s[^\n]*\bfrom\s*['"]/m, 'reexportação no módulo')
  assert.doesNotMatch(modulo, /^\s*['"]use (?:client|server)['"]/m, 'diretiva no módulo')
  assert.doesNotMatch(modulo, /server-only/, 'server-only no módulo')
  assert.doesNotMatch(modulo, /^\s*(?:export\s+)?(?:const\s+)?(?:enum|namespace)\s/m, 'sintaxe TS não apagável')
  assert.match(modulo, /^export type StatusPaciente = /m)
  assert.match(modulo, /^export const STATUS_PACIENTE_LABELS: Readonly<Record<StatusPaciente, /m)
  assert.match(modulo, /^export function statusPaciente\(valor: string \| null \| undefined\)/m)
  assert.match(modulo, /^export function statusLabel\(valor: string \| null \| undefined\): string/m)
  assert.match(modulo, /Object\.hasOwn\(STATUS_PACIENTE_LABELS, /, 'consulta ao mapa sem proteção de protótipo')
})

// ---------------------------------------------------------------------------
// AC13: formulário de cadastro
// ---------------------------------------------------------------------------

test('AC13: o formulário mantém as quatro opções, na ordem, sem obito, com rótulo de statusLabel', () => {
  const form = read(FORMULARIO)
  assert.doesNotMatch(form, /['"`]obito['"`]/, 'obito não é opção de cadastro (a RPC recusa)')
  const bloco = form.match(/const statusOptions = \[([\s\S]*?)\n\]/)
  assert.ok(bloco, 'statusOptions não encontrado')
  const entradas = bloco[1].match(/\{[^}]*\}/g) ?? []
  const valores = entradas.map((entrada) => {
    const m = entrada.match(/^\{ value: '([a-z_]+)', label: statusLabel\('([a-z_]+)'\) \}$/)
    assert.ok(m, `opção fora do formato { value, label: statusLabel(value) }: ${entrada}`)
    assert.equal(m[1], m[2], `rótulo de outro valor: ${entrada}`)
    return m[1]
  })
  assert.deepEqual(valores, ['ativo', 'em_tratamento', 'alta', 'inativo'])
  const plano = collapse(form)
  assert.ok(plano.includes('id="status_paciente" name="status_paciente" defaultValue="ativo"'))
  assert.ok(plano.includes('<option key={s.value} value={s.value}>{s.label}</option>'))
})
