import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import test from 'node:test'
import ts from 'typescript'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '../../src/types/database.ts'
import { authorizeClinicalRoute } from '../../src/lib/server-authorization.ts'
import {
  resetSecurityTelemetryForTests,
  setSecurityEventSinkForTests,
} from '../../src/lib/security-telemetry.ts'
import { clinicTables, createFakeSupabase, SYNTHETIC } from './support/fake-supabase.ts'

/**
 * ITER-003, AC11–AC13 e D4: helper único de clínica ativa nas rotas clínicas
 * e inventário de rotas que não envelhece.
 */

const webRoot = resolve(import.meta.dirname, '../..')
const NO_COOKIE = { present: false, clinicId: null }

function client(fake: ReturnType<typeof createFakeSupabase>) {
  return fake.client as SupabaseClient<Database>
}

function silenceTelemetry() {
  resetSecurityTelemetryForTests()
  setSecurityEventSinkForTests(() => undefined)
}

test('authorizeClinicalRoute: vet com membership vet ativa em clínica ativa é autorizado (controle positivo)', async () => {
  silenceTelemetry()
  const fake = createFakeSupabase({
    userId: SYNTHETIC.userA,
    tables: clinicTables({
      userId: SYNTHETIC.userA,
      memberships: [{ clinic_id: SYNTHETIC.clinicA, role: 'vet' }],
      clinics: [{ id: SYNTHETIC.clinicA }],
    }),
  })
  assert.deepEqual(
    await authorizeClinicalRoute(client(fake), { mutation: true, activeClinicCookie: NO_COOKIE }),
    {
      ok: true,
      role: 'vet',
      userId: SYNTHETIC.userA,
      clinicId: SYNTHETIC.clinicA,
      membershipRole: 'vet',
    },
  )
})

test('authorizeClinicalRoute (AC13): profiles.role = vet sem membership → 403 CLINIC_REQUIRED', async () => {
  silenceTelemetry()
  const fake = createFakeSupabase({
    userId: SYNTHETIC.userA,
    tables: clinicTables({ userId: SYNTHETIC.userA, profileRole: 'vet' }),
  })
  assert.deepEqual(
    await authorizeClinicalRoute(client(fake), { mutation: true, activeClinicCookie: NO_COOKIE }),
    { ok: false, code: 'CLINIC_REQUIRED', status: 403 },
  )
})

test('authorizeClinicalRoute: profiles.role = admin não é bypass de tenancy', async () => {
  silenceTelemetry()
  const fake = createFakeSupabase({
    userId: SYNTHETIC.userA,
    tables: clinicTables({ userId: SYNTHETIC.userA, profileRole: 'admin' }),
  })
  assert.deepEqual(
    await authorizeClinicalRoute(client(fake), { mutation: false, activeClinicCookie: NO_COOKIE }),
    { ok: false, code: 'CLINIC_REQUIRED', status: 403 },
  )
})

test('authorizeClinicalRoute (D6/T-RT-2): membership recepcao → 403 CLINIC_REQUIRED', async () => {
  silenceTelemetry()
  const fake = createFakeSupabase({
    userId: SYNTHETIC.userA,
    tables: clinicTables({
      userId: SYNTHETIC.userA,
      memberships: [{ clinic_id: SYNTHETIC.clinicA, role: 'recepcao' }],
      clinics: [{ id: SYNTHETIC.clinicA }],
    }),
  })
  assert.deepEqual(
    await authorizeClinicalRoute(client(fake), { mutation: false, activeClinicCookie: NO_COOKIE }),
    { ok: false, code: 'CLINIC_REQUIRED', status: 403 },
  )
})

test('authorizeClinicalRoute: membership em clínica suspensa ou membership inativa → CLINIC_REQUIRED', async () => {
  silenceTelemetry()
  const suspended = createFakeSupabase({
    userId: SYNTHETIC.userA,
    tables: clinicTables({
      userId: SYNTHETIC.userA,
      memberships: [{ clinic_id: SYNTHETIC.clinicA, role: 'vet' }],
      clinics: [{ id: SYNTHETIC.clinicA, status: 'suspended' }],
    }),
  })
  assert.deepEqual(
    await authorizeClinicalRoute(client(suspended), { mutation: false, activeClinicCookie: NO_COOKIE }),
    { ok: false, code: 'CLINIC_REQUIRED', status: 403 },
  )

  const inactive = createFakeSupabase({
    userId: SYNTHETIC.userA,
    tables: clinicTables({
      userId: SYNTHETIC.userA,
      memberships: [{ clinic_id: SYNTHETIC.clinicA, role: 'vet', status: 'inactive' }],
      clinics: [{ id: SYNTHETIC.clinicA }],
    }),
  })
  assert.deepEqual(
    await authorizeClinicalRoute(client(inactive), { mutation: false, activeClinicCookie: NO_COOKIE }),
    { ok: false, code: 'CLINIC_REQUIRED', status: 403 },
  )
})

test('authorizeClinicalRoute (T-ISO-10): mutação com cookie de clínica inválido → 403, sem cair na primeira membership', async () => {
  silenceTelemetry()
  const tables = clinicTables({
    userId: SYNTHETIC.userA,
    memberships: [{ clinic_id: SYNTHETIC.clinicA, role: 'vet' }],
    clinics: [{ id: SYNTHETIC.clinicA }],
  })

  // Cookie aponta para clínica B, onde o usuário não tem membership.
  const foreign = createFakeSupabase({ userId: SYNTHETIC.userA, tables })
  assert.deepEqual(
    await authorizeClinicalRoute(client(foreign), {
      mutation: true,
      activeClinicCookie: { present: true, clinicId: SYNTHETIC.clinicB },
    }),
    { ok: false, code: 'CLINIC_REQUIRED', status: 403 },
  )

  // Cookie presente mas malformado.
  const malformed = createFakeSupabase({ userId: SYNTHETIC.userA, tables })
  assert.deepEqual(
    await authorizeClinicalRoute(client(malformed), {
      mutation: true,
      activeClinicCookie: { present: true, clinicId: null },
    }),
    { ok: false, code: 'CLINIC_REQUIRED', status: 403 },
  )

  // Leitura com o mesmo cookie inválido cai na primeira membership ativa
  // (mesma regra do layout de /lab, que mostra essa clínica na tela).
  const read = createFakeSupabase({ userId: SYNTHETIC.userA, tables })
  const readResult = await authorizeClinicalRoute(client(read), {
    mutation: false,
    activeClinicCookie: { present: true, clinicId: SYNTHETIC.clinicB },
  })
  assert.equal(readResult.ok, true)
  assert.equal(readResult.ok && readResult.clinicId, SYNTHETIC.clinicA)
})

test('authorizeClinicalRoute: cookie válido escolhe a clínica do cookie entre várias memberships', async () => {
  silenceTelemetry()
  const fake = createFakeSupabase({
    userId: SYNTHETIC.userA,
    tables: clinicTables({
      userId: SYNTHETIC.userA,
      memberships: [
        { clinic_id: SYNTHETIC.clinicA, role: 'vet' },
        { clinic_id: SYNTHETIC.clinicB, role: 'clinic_admin' },
      ],
      clinics: [{ id: SYNTHETIC.clinicA }, { id: SYNTHETIC.clinicB }],
    }),
  })
  const result = await authorizeClinicalRoute(client(fake), {
    mutation: true,
    activeClinicCookie: { present: true, clinicId: SYNTHETIC.clinicB },
  })
  assert.deepEqual(result, {
    ok: true,
    role: 'vet',
    userId: SYNTHETIC.userA,
    clinicId: SYNTHETIC.clinicB,
    membershipRole: 'clinic_admin',
  })
})

test('authorizeClinicalRoute: profiles.role continua barreira adicional (tutor com membership vet → FORBIDDEN)', async () => {
  silenceTelemetry()
  const fake = createFakeSupabase({
    userId: SYNTHETIC.userA,
    tables: clinicTables({
      userId: SYNTHETIC.userA,
      profileRole: 'tutor',
      memberships: [{ clinic_id: SYNTHETIC.clinicA, role: 'vet' }],
      clinics: [{ id: SYNTHETIC.clinicA }],
    }),
  })
  assert.deepEqual(
    await authorizeClinicalRoute(client(fake), { mutation: true, activeClinicCookie: NO_COOKIE }),
    { ok: false, code: 'FORBIDDEN', status: 403 },
  )
  assert.equal(
    fake.calls.some((call) => call.kind === 'from' && call.table === 'clinic_memberships'),
    false,
  )
})

test('authorizeClinicalRoute: sem sessão → 401 sem consultar memberships; erro de consulta → 503', async () => {
  silenceTelemetry()
  const anonymous = createFakeSupabase({ userId: null })
  assert.deepEqual(
    await authorizeClinicalRoute(client(anonymous), { mutation: true, activeClinicCookie: NO_COOKIE }),
    { ok: false, code: 'UNAUTHENTICATED', status: 401 },
  )
  assert.equal(anonymous.calls.some((call) => call.kind === 'from'), false)

  for (const table of ['clinic_memberships', 'clinics']) {
    const failing = createFakeSupabase({
      userId: SYNTHETIC.userA,
      tables: clinicTables({
        userId: SYNTHETIC.userA,
        memberships: [{ clinic_id: SYNTHETIC.clinicA, role: 'vet' }],
        clinics: [{ id: SYNTHETIC.clinicA }],
      }),
      tableErrors: { [table]: { code: '08006', message: 'connection failure' } },
    })
    assert.deepEqual(
      await authorizeClinicalRoute(client(failing), { mutation: true, activeClinicCookie: NO_COOKIE }),
      { ok: false, code: 'AUTHORIZATION_UNAVAILABLE', status: 503 },
    )
  }
})

test('authorizeClinicalRoute registra CLINIC_REQUIRED na telemetria sem identificadores', async () => {
  resetSecurityTelemetryForTests()
  const lines: string[] = []
  setSecurityEventSinkForTests((_severity, line) => lines.push(line))
  const fake = createFakeSupabase({
    userId: SYNTHETIC.userA,
    tables: clinicTables({ userId: SYNTHETIC.userA }),
  })
  await authorizeClinicalRoute(client(fake), {
    mutation: true,
    activeClinicCookie: { present: true, clinicId: SYNTHETIC.clinicB },
  })
  assert.equal(lines.length, 1)
  assert.match(lines[0], /"code":"CLINIC_REQUIRED"/)
  assert.doesNotMatch(lines[0], new RegExp(`${SYNTHETIC.userA}|${SYNTHETIC.clinicB}`))
  setSecurityEventSinkForTests(null)
})

// ---------------------------------------------------------------------------
// AC12: inventário de rotas. Toda `route.ts` de `web/src/app` precisa estar
// classificada aqui; rota nova sem classificação reprova. Revisão adversarial
// ADV-02: as asserções valem para CADA handler exportado (análise pela AST do
// TypeScript, sem depender de aspas, ordem ou primeira ocorrência).
// ---------------------------------------------------------------------------

const HTTP_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'] as const
type HttpMethod = (typeof HTTP_METHODS)[number]

/** `mutation` de cada handler clínico (valor exigido em authorizeClinicalRoute). */
type ClinicalHandlers = Partial<Record<HttpMethod, { mutation: boolean }>>

type RouteClass =
  | { kind: 'clinical'; handlers: ClinicalHandlers; serviceRole?: string }
  | {
      kind: 'cron' | 'health' | 'clinic-selection' | 'auth'
      why: string
      handlers: HttpMethod[]
      /** Justificativa obrigatória para importar o cliente service role. */
      serviceRole?: string
      /** Tabelas que a rota pode ler/escrever com `.from('<literal>')`. */
      tables?: string[]
      /** RPCs que a rota pode chamar com `.rpc('<literal>')`. */
      rpcs?: string[]
    }

const MUTATION = { mutation: true }
const READ = { mutation: false }
const CLINICAL_SERVICE_ROLE = 'escrita/leitura via RPC service role só depois de authorizeClinicalRoute (D1)'

const ROUTE_INVENTORY: Record<string, RouteClass> = {
  'api/lab/export/route.ts': { kind: 'clinical', handlers: { GET: READ } },
  'api/lab/pacientes/[petId]/exames-manuais/route.ts': {
    kind: 'clinical',
    handlers: { POST: MUTATION },
    serviceRole: CLINICAL_SERVICE_ROLE,
  },
  'api/laudos/[id]/abandon/route.ts': {
    kind: 'clinical',
    handlers: { POST: MUTATION },
    serviceRole: 'remoção do objeto reservado no storage depois da RPC autorizada',
  },
  'api/laudos/[id]/results-local/route.ts': {
    kind: 'clinical',
    handlers: { POST: MUTATION },
    serviceRole: CLINICAL_SERVICE_ROLE,
  },
  'api/laudos/[id]/review/reject/route.ts': {
    kind: 'clinical',
    handlers: { POST: MUTATION },
    serviceRole: CLINICAL_SERVICE_ROLE,
  },
  'api/laudos/[id]/review/route.ts': { kind: 'clinical', handlers: { POST: MUTATION }, serviceRole: CLINICAL_SERVICE_ROLE },
  'api/laudos/[id]/status/route.ts': { kind: 'clinical', handlers: { GET: READ } },
  'api/laudos/reserve/route.ts': { kind: 'clinical', handlers: { POST: MUTATION } },
  'api/pets/[id]/obito/route.ts': { kind: 'clinical', handlers: { POST: MUTATION }, serviceRole: CLINICAL_SERVICE_ROLE },
  'api/pets/[id]/route.ts': { kind: 'clinical', handlers: { PATCH: MUTATION }, serviceRole: CLINICAL_SERVICE_ROLE },
  'api/pets/route.ts': { kind: 'clinical', handlers: { POST: MUTATION }, serviceRole: CLINICAL_SERVICE_ROLE },
  'api/tutores/[id]/route.ts': { kind: 'clinical', handlers: { PATCH: MUTATION }, serviceRole: CLINICAL_SERVICE_ROLE },
  'api/tutores/route.ts': { kind: 'clinical', handlers: { POST: MUTATION }, serviceRole: CLINICAL_SERVICE_ROLE },
  'api/cron/cleanup-storage/route.ts': {
    kind: 'cron',
    why: 'agendada pela Vercel; exige CRON_SECRET (invariante 4)',
    handlers: ['GET'],
  },
  'api/cron/keep-alive/route.ts': {
    kind: 'cron',
    why: 'agendada; exige CRON_SECRET',
    handlers: ['GET'],
    serviceRole: 'chave service role só no fetch REST de profiles (keep-alive), depois do CRON_SECRET',
  },
  'api/cron/purge-claim-events/route.ts': {
    kind: 'cron',
    why: 'agendada; exige CRON_SECRET',
    handlers: ['GET'],
    serviceRole: 'RPC de manutenção sem dado por clínica, depois do CRON_SECRET',
    rpcs: ['purge_old_claim_events'],
  },
  'api/cron/recover-laudo-claims/route.ts': {
    kind: 'cron',
    why: 'agendada; exige CRON_SECRET',
    handlers: ['GET'],
    serviceRole: 'RPC de manutenção de claims expirados, depois do CRON_SECRET',
    rpcs: ['recover_expired_laudo_claims'],
  },
  'api/health/route.ts': { kind: 'health', why: 'liveness pública sem dado clínico', handlers: ['GET'] },
  'api/health/readiness/route.ts': { kind: 'health', why: 'readiness sem dado clínico', handlers: ['GET'] },
  'api/health/security/route.ts': {
    kind: 'health',
    why: 'snapshot agregado de telemetria, sem PII',
    handlers: ['GET'],
  },
  'api/lab/active-clinic/route.ts': {
    kind: 'clinic-selection',
    why: 'escolhe a clínica ativa; valida a membership pedida, não pode exigir uma clínica já ativa',
    handlers: ['POST', 'DELETE'],
    tables: ['clinic_memberships', 'clinics'],
  },
  'auth/callback/route.ts': {
    kind: 'auth',
    why: 'callback PKCE do Supabase Auth, sem sessão prévia',
    handlers: ['GET'],
    serviceRole: 'só o contador sem sessão consume_anonymous_rate_limit (AC20)',
  },
  'auth/confirmar/verificar/route.ts': {
    kind: 'auth',
    why: 'POST do link de e-mail, sem sessão prévia',
    handlers: ['POST'],
    serviceRole: 'só o contador sem sessão consume_anonymous_rate_limit (AC20)',
  },
  'auth/redefinir-senha/concluir/route.ts': {
    kind: 'auth',
    why: 'troca de senha da própria conta, sem dado clínico',
    handlers: ['POST'],
  },
}

/** Tabelas com `clinic_id` em `public` (lidas dos tipos gerados): dado por clínica. */
function clinicScopedTables() {
  const types = readFileSync(resolve(webRoot, 'src/types/database.ts'), 'utf8')
  const publicSchema = types.slice(types.indexOf('public: {'))
  const tablesBlock = publicSchema.slice(publicSchema.indexOf('Tables: {'), publicSchema.indexOf('Views: {'))
  const tables: string[] = []
  for (const match of tablesBlock.matchAll(/\n {6}(\w+): \{\n {8}Row: \{([\s\S]*?)\n {8}\}/g)) {
    if (/\bclinic_id\b/.test(match[2])) tables.push(match[1])
  }
  return tables
}

function listRouteFiles(directory: string): string[] {
  const files: string[] = []
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) files.push(...listRouteFiles(path))
    else if (entry.isFile() && entry.name === 'route.ts') files.push(path)
  }
  return files
}

const appRoot = resolve(webRoot, 'src/app')
const discoveredRoutes = listRouteFiles(appRoot)
  .map((path) => relative(appRoot, path).replaceAll('\\', '/'))
  .sort()

// --- análise estática pela AST do TypeScript --------------------------------

type CallSite = { pos: number; text: string; kind: 'data' | 'helper' | 'failure' | 'other'; node: ts.CallExpression }

type RouteAnalysis = {
  handlers: Map<string, ts.FunctionDeclaration>
  /** Exportações de método HTTP que não são `export function` (não inspecionáveis). */
  opaqueExports: string[]
  importsServiceModule: boolean
  sourceFile: ts.SourceFile
}

const SERVICE_MODULE = /(^|\/)lib\/supabase\/service(\.ts)?$/
const REQUEST_BODY_METHODS = new Set(['json', 'formData', 'text', 'arrayBuffer', 'blob'])
const NON_DATA_FROM_RECEIVERS = new Set(['Buffer', 'Array', 'Object', 'Uint8Array'])

function hasExportModifier(node: ts.Node) {
  return (ts.getModifiers(node as ts.HasModifiers) ?? []).some((m) => m.kind === ts.SyntaxKind.ExportKeyword)
}

function analyzeRoute(path: string): RouteAnalysis {
  const source = readFileSync(join(appRoot, path), 'utf8')
  const sourceFile = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
  const handlers = new Map<string, ts.FunctionDeclaration>()
  const opaqueExports: string[] = []
  let importsServiceModule = false

  for (const statement of sourceFile.statements) {
    if (ts.isImportDeclaration(statement) && ts.isStringLiteral(statement.moduleSpecifier)) {
      if (SERVICE_MODULE.test(statement.moduleSpecifier.text)) importsServiceModule = true
    }
    if (ts.isFunctionDeclaration(statement) && hasExportModifier(statement) && statement.name) {
      if ((HTTP_METHODS as readonly string[]).includes(statement.name.text)) {
        handlers.set(statement.name.text, statement)
      }
    }
    if (ts.isVariableStatement(statement) && hasExportModifier(statement)) {
      for (const declaration of statement.declarationList.declarations) {
        if (ts.isIdentifier(declaration.name) && (HTTP_METHODS as readonly string[]).includes(declaration.name.text)) {
          opaqueExports.push(`export const ${declaration.name.text}`)
        }
      }
    }
    if (ts.isExportDeclaration(statement)) {
      if (!statement.exportClause) opaqueExports.push('export *')
      else if (ts.isNamedExports(statement.exportClause)) {
        for (const element of statement.exportClause.elements) {
          if ((HTTP_METHODS as readonly string[]).includes(element.name.text)) {
            opaqueExports.push(`export { ${element.name.text} }`)
          }
        }
      }
    }
    if (ts.isExportAssignment(statement)) opaqueExports.push('export default')
  }

  // `import('…/supabase/service')` dinâmico também conta como uso do módulo.
  const visit = (node: ts.Node) => {
    if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments.some((arg) => !ts.isStringLiteralLike(arg) || SERVICE_MODULE.test(arg.text))
    ) {
      importsServiceModule = true
    }
    ts.forEachChild(node, visit)
  }
  visit(sourceFile)
  return { handlers, opaqueExports, importsServiceModule, sourceFile }
}

/**
 * Nome da função chamada. `plain`: chamada direta (`f()`); senão método, com
 * `receiver` = identificador do objeto ou `null` se for expressão complexa
 * (`a.b.from()`, `(x as T).from()`, `client().from()`).
 */
function calleeName(call: ts.CallExpression): { plain: boolean; receiver: string | null; name: string } | null {
  let callee: ts.Expression = call.expression
  while (ts.isNonNullExpression(callee) || ts.isParenthesizedExpression(callee)) callee = callee.expression
  if (ts.isIdentifier(callee)) return { plain: true, receiver: null, name: callee.text }
  if (ts.isPropertyAccessExpression(callee)) {
    const receiver = ts.isIdentifier(callee.expression) ? callee.expression.text : null
    return { plain: false, receiver, name: callee.name.text }
  }
  if (ts.isElementAccessExpression(callee) && ts.isStringLiteralLike(callee.argumentExpression)) {
    return { plain: false, receiver: null, name: callee.argumentExpression.text }
  }
  return null
}

/** Chamada que lê corpo, consome cota ou toca banco/storage/service role. */
function isDataAccess(call: ts.CallExpression) {
  const callee = calleeName(call)
  if (!callee) return false
  if (callee.plain) {
    return ['createServiceClient', 'consumeClinicalRateLimit', 'readJsonObject'].includes(callee.name)
  }
  if (callee.name === 'from') return !NON_DATA_FROM_RECEIVERS.has(callee.receiver ?? '')
  if (callee.name === 'rpc' || callee.name === 'storage') return true
  if (callee.receiver === 'request' && REQUEST_BODY_METHODS.has(callee.name)) return true
  return false
}

function collectCalls(root: ts.Node): ts.CallExpression[] {
  const calls: ts.CallExpression[] = []
  const visit = (node: ts.Node) => {
    if (ts.isCallExpression(node)) calls.push(node)
    ts.forEachChild(node, visit)
  }
  visit(root)
  return calls.sort((a, b) => a.getStart() - b.getStart())
}

function literalArgument(call: ts.CallExpression): string | null {
  const [first] = call.arguments
  return first && ts.isStringLiteralLike(first) ? first.text : null
}

function mutationFlagOf(call: ts.CallExpression): boolean | null {
  const options = call.arguments[1]
  if (!options || !ts.isObjectLiteralExpression(options)) return null
  for (const property of options.properties) {
    if (ts.isPropertyAssignment(property) && ts.isIdentifier(property.name) && property.name.text === 'mutation') {
      if (property.initializer.kind === ts.SyntaxKind.TrueKeyword) return true
      if (property.initializer.kind === ts.SyntaxKind.FalseKeyword) return false
    }
  }
  return null
}

function unwrap(expression: ts.Expression): ts.Expression {
  let current = expression
  while (ts.isParenthesizedExpression(current)) current = current.expression
  return current
}

/**
 * QA gate TEST-003: a falha do helper precisa ser tratada de forma uniforme em
 * toda rota clínica. Forma exigida, literal na AST:
 *
 *   const authorization = await authorizeClinicalRoute(supabase, { … })
 *   if (!authorization.ok) return authorizationFailureJson(authorization)
 *
 * com o `if` como o comando imediatamente seguinte à declaração, sem `else` e
 * sem condição extra (ex.: `!authorization.ok && …`), para que o retorno
 * dependa só do resultado do helper e venha antes de qualquer outro comando.
 */
function guardShapeProblems(name: string, helper: ts.CallExpression): string[] {
  const shape = `${name}: exige \`const authorization = await authorizeClinicalRoute(…)\` seguido de \`if (!authorization.ok) return authorizationFailureJson(authorization)\``
  const awaited = helper.parent
  if (!awaited || !ts.isAwaitExpression(awaited)) return [shape]
  const declaration = awaited.parent
  if (
    !declaration ||
    !ts.isVariableDeclaration(declaration) ||
    declaration.initializer !== awaited ||
    !ts.isIdentifier(declaration.name) ||
    declaration.name.text !== 'authorization'
  ) {
    return [shape]
  }
  const list = declaration.parent
  if (!ts.isVariableDeclarationList(list) || !(list.flags & ts.NodeFlags.Const) || list.declarations.length !== 1) {
    return [shape]
  }
  const statement = list.parent
  const block = statement?.parent
  if (!statement || !ts.isVariableStatement(statement) || !block || !ts.isBlock(block)) return [shape]
  const next = block.statements[block.statements.indexOf(statement) + 1]
  if (!next || !ts.isIfStatement(next) || next.elseStatement) return [shape]

  const condition = unwrap(next.expression)
  const negatesOk =
    ts.isPrefixUnaryExpression(condition) &&
    condition.operator === ts.SyntaxKind.ExclamationToken &&
    ts.isPropertyAccessExpression(unwrap(condition.operand)) &&
    (() => {
      const access = unwrap(condition.operand) as ts.PropertyAccessExpression
      return ts.isIdentifier(access.expression) && access.expression.text === 'authorization' && access.name.text === 'ok'
    })()
  if (!negatesOk) return [shape]

  let body: ts.Statement = next.thenStatement
  if (ts.isBlock(body)) {
    if (body.statements.length !== 1) return [shape]
    body = body.statements[0]
  }
  if (!ts.isReturnStatement(body) || !body.expression) return [shape]
  const returned = unwrap(body.expression)
  if (
    !ts.isCallExpression(returned) ||
    calleeName(returned)?.name !== 'authorizationFailureJson' ||
    returned.arguments.length !== 1 ||
    !ts.isIdentifier(returned.arguments[0]) ||
    returned.arguments[0].text !== 'authorization'
  ) {
    return [shape]
  }
  return []
}

/** Problemas de um handler clínico: helper primeiro, falha tratada, depois dados. */
function clinicalHandlerProblems(name: string, handler: ts.FunctionDeclaration, mutation: boolean): string[] {
  const problems: string[] = []
  if (!handler.body) return [`${name}: sem corpo`]
  const calls = collectCalls(handler.body)
  const helperCalls = calls.filter((call) => calleeName(call)?.name === 'authorizeClinicalRoute')
  if (helperCalls.length !== 1) return [`${name}: precisa chamar authorizeClinicalRoute exatamente uma vez`]
  const helper = helperCalls[0]
  const [clientArg] = helper.arguments
  if (!clientArg || !ts.isIdentifier(clientArg) || clientArg.text !== 'supabase') {
    problems.push(`${name}: authorizeClinicalRoute precisa receber o cliente de sessão \`supabase\``)
  }
  if (mutationFlagOf(helper) !== mutation) problems.push(`${name}: authorizeClinicalRoute com mutation: ${mutation}`)
  const failure = calls.find(
    (call) =>
      calleeName(call)?.name === 'authorizationFailureJson' &&
      call.getStart() > helper.getStart() &&
      call.arguments.length === 1 &&
      ts.isIdentifier(call.arguments[0]) &&
      call.arguments[0].text === 'authorization',
  )
  if (!failure) problems.push(`${name}: sem authorizationFailureJson(authorization) depois do helper`)
  problems.push(...guardShapeProblems(name, helper))
  const barrier = failure?.getStart() ?? helper.getStart()
  for (const call of calls) {
    if (call === helper || !isDataAccess(call)) continue
    if (call.getStart() < barrier) {
      problems.push(`${name}: ${call.expression.getText()}(…) antes do helper/resposta de falha`)
    }
  }
  return problems
}

/** Acesso a dados fora dos handlers (funções auxiliares do módulo) em rota clínica. */
function moduleLevelDataAccess(analysis: RouteAnalysis): string[] {
  const handlerNodes = new Set<ts.Node>(analysis.handlers.values())
  const found: string[] = []
  for (const statement of analysis.sourceFile.statements) {
    if (handlerNodes.has(statement)) continue
    for (const call of collectCalls(statement)) {
      if (isDataAccess(call)) found.push(call.expression.getText())
    }
  }
  return found
}

// --- testes do inventário ----------------------------------------------------

test('AC12: toda route.ts de src/app está classificada no inventário (rota nova reprova)', () => {
  assert.ok(discoveredRoutes.length >= 24, 'inventário vazio ou varredura quebrada')
  const unclassified = discoveredRoutes.filter((path) => !Object.hasOwn(ROUTE_INVENTORY, path))
  assert.deepEqual(unclassified, [], `rotas sem classificação: ${unclassified.join(', ')}`)
  const stale = Object.keys(ROUTE_INVENTORY).filter((path) => !discoveredRoutes.includes(path))
  assert.deepEqual(stale, [], `inventário cita rota inexistente: ${stale.join(', ')}`)
})

test('AC12/ADV-02: cada route.ts exporta só os handlers listados, como `export function` inspecionável', () => {
  for (const [path, classification] of Object.entries(ROUTE_INVENTORY)) {
    const analysis = analyzeRoute(path)
    assert.deepEqual(analysis.opaqueExports, [], `${path}: handler exportado fora de \`export function\``)
    const expected =
      classification.kind === 'clinical' ? Object.keys(classification.handlers) : [...classification.handlers]
    assert.deepEqual(
      [...analysis.handlers.keys()].sort(),
      expected.sort(),
      `${path}: handlers exportados diferem do inventário (handler novo precisa ser classificado)`,
    )
  }
})

test('AC11/AC12/ADV-02: cada handler clínico chama authorizeClinicalRoute antes de corpo, cota, banco e service role', () => {
  for (const [path, classification] of Object.entries(ROUTE_INVENTORY)) {
    if (classification.kind !== 'clinical') continue
    const analysis = analyzeRoute(path)
    const source = analysis.sourceFile.getFullText()
    assert.doesNotMatch(source, /authorizeClinicAccess\(|authorizeServerRoles\(/, `${path}: helper antigo`)
    assert.doesNotMatch(source, /authorization\.clinicId \?/, `${path}: condicional de clinic_id`)
    assert.doesNotMatch(source, /if \(authorization\.clinicId\)/, `${path}: condicional de clinic_id`)
    assert.doesNotMatch(source, /['"`]CLINIC_REQUIRED['"`]/, `${path}: bloco repetido em vez do helper`)
    for (const [method, handler] of analysis.handlers) {
      const spec: { mutation: boolean } | undefined = classification.handlers[method as HttpMethod]
      assert.ok(spec, `${path}: ${method} fora do inventário`)
      assert.deepEqual(clinicalHandlerProblems(method, handler, spec.mutation), [], path)
    }
    assert.deepEqual(
      moduleLevelDataAccess(analysis),
      [],
      `${path}: acesso a dados fora dos handlers (função auxiliar escapa da ordem do helper)`,
    )
  }
})

test('AC12/ADV-02: cliente service role só em rotas da allowlist justificada', () => {
  for (const [path, classification] of Object.entries(ROUTE_INVENTORY)) {
    const analysis = analyzeRoute(path)
    if (classification.serviceRole) {
      assert.ok(classification.serviceRole.length > 10, `${path}: justificativa de service role`)
      assert.ok(
        analysis.importsServiceModule || /process\.env\.SUPABASE_SERVICE_ROLE_KEY/.test(analysis.sourceFile.getFullText()),
        `${path}: allowlist de service role obsoleta`,
      )
    } else {
      assert.equal(
        analysis.importsServiceModule,
        false,
        `${path}: importa @/lib/supabase/service sem estar na allowlist`,
      )
    }
    const source = analysis.sourceFile.getFullText()
    if (!classification.serviceRole) {
      assert.doesNotMatch(source, /createServiceClient|SUPABASE_SERVICE_ROLE_KEY/, `${path}: service role fora da allowlist`)
    }
  }
})

test('AC12/ADV-02: rotas não clínicas mantêm o controle da sua classe e não tocam dado por clínica', () => {
  const clinicTablesList = clinicScopedTables()
  for (const table of ['tutores', 'pets', 'laudos_pdf', 'exam_result_items', 'pet_death_events']) {
    assert.ok(clinicTablesList.includes(table), `tipos gerados sem ${table}: varredura quebrada`)
  }
  for (const [path, classification] of Object.entries(ROUTE_INVENTORY)) {
    if (classification.kind === 'clinical') continue
    const analysis = analyzeRoute(path)
    const source = analysis.sourceFile.getFullText()
    if (classification.kind === 'cron') {
      assert.match(source, /process\.env\.CRON_SECRET/, `${path}: cron sem CRON_SECRET`)
      assert.match(source, /authorizeCronRequest\(|hasValidBearerSecret\(/, `${path}: cron sem comparação do segredo`)
    }
    assert.ok(classification.why.length > 10, `${path}: justificativa obrigatória`)
    const allowedTables = new Set(classification.tables ?? [])
    const allowedRpcs = new Set(classification.rpcs ?? [])
    for (const call of collectCalls(analysis.sourceFile)) {
      const callee = calleeName(call)
      if (!callee || callee.plain) continue
      if (callee.name === 'from' && !NON_DATA_FROM_RECEIVERS.has(callee.receiver ?? '')) {
        const table = literalArgument(call)
        assert.ok(table !== null, `${path}: .from() com argumento não literal`)
        assert.ok(allowedTables.has(table), `${path}: .from('${table}') fora da allowlist da rota`)
        if (classification.kind !== 'clinic-selection') {
          assert.ok(!clinicTablesList.includes(table), `${path}: dado clínico (${table}) fora de rota clínica`)
        }
      }
      if (callee.name === 'rpc') {
        const rpc = literalArgument(call)
        assert.ok(rpc !== null, `${path}: .rpc() com argumento não literal`)
        assert.ok(allowedRpcs.has(rpc), `${path}: .rpc('${rpc}') fora da allowlist da rota`)
      }
      if (callee.name === 'storage') assert.fail(`${path}: storage fora de rota clínica`)
    }
  }
})

test('TEST-003: guarda do helper exige retorno imediato e só dependente de !authorization.ok (mutações sintéticas)', () => {
  const handlerOf = (body: string) => {
    const source = `export async function POST() {\n  const supabase = await createClient()\n${body}\n  await supabase.rpc('x')\n}\n`
    const file = ts.createSourceFile('synthetic.ts', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
    const handler = file.statements.find(ts.isFunctionDeclaration)
    assert.ok(handler)
    return clinicalHandlerProblems('POST', handler, true)
  }
  const call = 'await authorizeClinicalRoute(supabase, { mutation: true })'
  // Controle positivo: as duas formas aceitas.
  assert.deepEqual(handlerOf(`  const authorization = ${call}\n  if (!authorization.ok) return authorizationFailureJson(authorization)`), [])
  assert.deepEqual(
    handlerOf(`  const authorization = ${call}\n  if (!authorization.ok) { return authorizationFailureJson(authorization) }`),
    [],
  )
  const mutants: Record<string, string> = {
    'condição extra': `  const authorization = ${call}\n  if (!authorization.ok && Math.random() > 2) return authorizationFailureJson(authorization)`,
    'condição sem negação': `  const authorization = ${call}\n  if (authorization.ok) return authorizationFailureJson(authorization)`,
    'resultado não verificado': `  const authorization = ${call}\n  authorizationFailureJson(authorization)`,
    'retorno sem return': `  const authorization = ${call}\n  if (!authorization.ok) authorizationFailureJson(authorization)`,
    'comando entre helper e guarda': `  const authorization = ${call}\n  console.log('x')\n  if (!authorization.ok) return authorizationFailureJson(authorization)`,
    'guarda com else': `  const authorization = ${call}\n  if (!authorization.ok) return authorizationFailureJson(authorization)\n  else console.log('x')`,
    'bloco com dois comandos': `  const authorization = ${call}\n  if (!authorization.ok) { console.log('x'); return authorizationFailureJson(authorization) }`,
    'resultado descartado': `  ${call}\n  const authorization = { ok: true }\n  if (!authorization.ok) return authorizationFailureJson(authorization)`,
    'let em vez de const': `  let authorization = ${call}\n  if (!authorization.ok) return authorizationFailureJson(authorization)`,
    'outro nome': `  const auth = ${call}\n  if (!auth.ok) return authorizationFailureJson(auth)`,
  }
  for (const [label, body] of Object.entries(mutants)) {
    assert.notDeepEqual(handlerOf(body), [], `mutação não detectada: ${label}`)
  }
})
