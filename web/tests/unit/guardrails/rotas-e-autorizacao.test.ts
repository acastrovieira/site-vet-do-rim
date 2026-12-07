// Guardrails textuais: este arquivo lê código, SQL, YAML ou JSON como texto e NÃO executa
// código de `src/`. Não conta para a cobertura (ITER-004 AC3, AC6).
// Não importa nada de `src/`, `scripts/` nem `supabase/functions/` em tempo de execução
// (só `node:*` e `typescript` para AST); conferido por guardrails-sem-import.test.ts.
// Tema: rotas de API, autorização, rate limit e inventário de rotas por AST.
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import test from 'node:test'
import ts from 'typescript'

// Diretório `tests/unit`: os caminhos relativos dos testes movidos continuam válidos.
const testsUnitDir = resolve(import.meta.dirname, '..')

// ---------------------------------------------------------------------------
// Origem: tests/unit/clinic-required-routes.test.ts
// ---------------------------------------------------------------------------

/**
 * ITER-003, AC11–AC13 e D4: helper único de clínica ativa nas rotas clínicas
 * e inventário de rotas que não envelhece.
 */

const webRoot = resolve(testsUnitDir, '../..')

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

/** Tabelas com `clinic_id` em `public` (lidas dos tipos GERADOS pela CLI, ITER-004 AC10): dado por clínica. */
function clinicScopedTables() {
  const types = readFileSync(resolve(webRoot, 'src/types/database.generated.ts'), 'utf8')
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

// ---------------------------------------------------------------------------
// Origem: tests/unit/iter002-laudo-ia-flow.test.ts
// ---------------------------------------------------------------------------

const read = (path: string) => readFileSync(resolve(webRoot, path), 'utf8')

test('AC3: rota de cron valida o segredo antes do service role e está agendada', () => {
  const route = read('src/app/api/cron/recover-laudo-claims/route.ts')
  const rateIndex = route.indexOf('checkIpRateLimit(request')
  const authIndex = route.indexOf('authorizeCronRequest(')
  const eventIndex = route.indexOf("event: 'cron_auth_failed'")
  const serviceIndex = route.indexOf('createServiceClient()')
  assert.ok(rateIndex > 0 && authIndex > rateIndex && eventIndex > authIndex && serviceIndex > eventIndex)
  assert.match(route, /process\.env\.CRON_SECRET/)
  assert.match(route, /\.rpc\('recover_expired_laudo_claims', \{\s*p_limit: LAUDO_CLAIM_RECOVERY_BATCH,?\s*\}\)/)
  assert.match(route, /OPERATIONAL_NO_STORE_HEADERS/)
  // Sem PII: a resposta só tem contagens e carimbo de tempo.
  assert.doesNotMatch(route, /laudo_id|storage_path|clinic_id|nome/)

  const vercel = JSON.parse(read('vercel.json')) as { crons?: Array<{ path?: string; schedule?: string }> }
  const cron = vercel.crons?.find((entry) => entry.path === '/api/cron/recover-laudo-claims')
  assert.ok(cron, 'rota agendada no vercel.json')
  // Diário: aceito em qualquer plano da Vercel (Hobby só aceita 1x/dia).
  assert.match(cron.schedule ?? '', /^\d{1,2} \d{1,2} \* \* \*$/)
})

/** Conjunto E (ITER-006, AC9): módulos de `src/lib/lab` que recebem o código da rota de export. */
const EXPORT_LIB_MODULES = [
  'src/lib/lab/export-selection.ts',
  'src/lib/lab/export-format.ts',
  'src/lib/lab/export-csv.ts',
  'src/lib/lab/export-xlsx.ts',
] as const

test('AC10: todos os consumidores de status leem só concluido (evolução, página, export)', () => {
  const evolutionTable = read('src/components/lab/LabEvolutionTable.tsx')
  const patientPage = read('src/app/lab/pacientes/[petId]/page.tsx')
  const exportRoute = read('src/app/api/lab/export/route.ts')
  const transform = read('src/lib/lab/transform-laudo-data.ts')
  // ITER-006 (AC9, T6a.4): o código movido da rota de export continua sob a
  // mesma proibição. Lista fixa, e `read` falha se algum módulo faltar.
  const exportModules = EXPORT_LIB_MODULES.map(read)

  assert.match(evolutionTable, /laudos\.filter\(isLaudoInEvolution\)/)
  assert.match(patientPage, /laudos\.some\(isLaudoInEvolution\)/)
  assert.match(exportRoute, /\.eq\('status', EVOLUTION_LAUDO_STATUS\)/)
  assert.match(transform, /laudos\.filter\(isLaudoInEvolution\)/)
  for (const source of [evolutionTable, patientPage, exportRoute, transform, ...exportModules]) {
    assert.doesNotMatch(source, /status === 'concluido'|\.eq\('status', 'concluido'\)|aguardando_revisao'\s*\|\|/)
  }

  // Lista de laudos mostra o estado com rótulo claro e ação "Revisar".
  for (const path of ['src/app/lab/pacientes/[petId]/page.tsx', 'src/app/lab/pacientes/[petId]/laudos/page.tsx']) {
    const source = read(path)
    assert.match(source, /aguardando_revisao: \{ label: 'Aguardando revisão'/)
    assert.match(source, /laudos\/\$\{laudo\.id\}\/revisao/)
    assert.match(source, />\s*Revisar\s*</)
  }
})

test('AC12/D4: results-local e exames-manuais gravam só pela RPC transacional', () => {
  const localRoute = read('src/app/api/laudos/[id]/results-local/route.ts')
  const manualRoute = read('src/app/api/lab/pacientes/[petId]/exames-manuais/route.ts')

  assert.match(localRoute, /takeIdempotencyKey\(body\)/)
  assert.match(localRoute, /\.rpc\('save_local_laudo_result'/)
  assert.match(localRoute, /p_idempotency_key: idempotencyKey/)
  assert.match(manualRoute, /takeIdempotencyKey\(body\)/)
  assert.match(manualRoute, /\.rpc\('create_manual_lab_exam'/)
  assert.match(manualRoute, /p_idempotency_key: idempotencyKey/)
  // Reenvio com a mesma chave após sucesso precisa chegar à RPC.
  assert.match(localRoute, /laudo\.status !== 'pendente' && laudo\.status !== 'concluido'/)

  for (const source of [localRoute, manualRoute]) {
    assert.doesNotMatch(source, /populate_exam_result_items/)
    assert.doesNotMatch(source, /\.from\('laudos_pdf'\)\s*\.(?:update|insert)\(/)
    assert.doesNotMatch(source, /crypto\.randomUUID\(\)/)
  }

  // Os formulários geram a chave uma vez e bloqueiam duplo envio.
  for (const path of ['src/components/lab/LocalExtractionReview.tsx', 'src/components/lab/ManualExamForm.tsx']) {
    const source = read(path)
    assert.match(source, /useState\(\(\) => createIdempotentSubmitter\(\)\)/)
    assert.match(source, /submitter\.inFlight/)
    assert.match(source, /idempotencyKey/)
  }
})

test('REL-FIX-019 AC9: salvar valores conferidos usa a mensagem segura e não mostra o texto cru do erro', () => {
  const source = read('src/components/lab/LocalExtractionReview.tsx')
  const start = source.indexOf('async function saveReviewedResults')
  const end = source.indexOf("if (phase === 'saved')", start)
  assert.ok(start >= 0 && end > start, 'saveReviewedResults não encontrado')
  const body = source.slice(start, end)
  const catchStart = body.indexOf('} catch (reason) {')
  assert.ok(catchStart >= 0, 'catch (reason) não encontrado')
  const catchBlock = body.slice(catchStart)

  // (a) função, classe e montagem vêm do módulo puro testado.
  const importMatch = source.match(/import\s*\{([^}]*)\}\s*from '@\/lib\/lab\/local-extraction\/local-review'/)
  assert.ok(importMatch, 'import de local-review ausente')
  for (const name of ['localSaveFailureMessage', 'LocalSaveResponseError', 'localSaveResponseMessage']) {
    assert.match(importMatch[1], new RegExp(`\\b${name}\\b`), `${name} não importado de local-review`)
  }
  // (b) o motivo é passado à função; nenhum outro setError no catch.
  assert.deepEqual(catchBlock.match(/setError\([^\n]*\)/g), ['setError(localSaveFailureMessage(reason))'])
  // (c) resposta não ok lança a classe controlada com a mensagem montada pela função testada.
  assert.match(body, /throw new LocalSaveResponseError\(localSaveResponseMessage\(body\)\)/)
  assert.doesNotMatch(body, /throw new Error\(/)
  // (d) nada de texto cru do erro na tela.
  assert.doesNotMatch(body, /reason\.message/)
  assert.doesNotMatch(body, /setError\([^\n]*\.message/)
  // (e) os valores continuam na tela e a chave de idempotência é mantida.
  assert.match(catchBlock, /setPhase\('review'\)/)
  assert.doesNotMatch(catchBlock, /setDraft|setConfirmed|submitter\.reset/)
})

test('A1: tela avisa o custo da rejeição e a lista rotula review_rejected', () => {
  const review = read('src/components/lab/AiResultReview.tsx')
  assert.match(review, /review\/reject/)
  assert.match(review, /já consumiu 1 análise/)
  assert.match(review, /consome outra análise/)
  assert.match(review, /window\.confirm\(/)

  for (const path of ['src/app/lab/pacientes/[petId]/page.tsx', 'src/app/lab/pacientes/[petId]/laudos/page.tsx']) {
    const source = read(path)
    assert.match(source, /(?:erro_ia|erroIa) === 'review_rejected'/)
    assert.match(source, /Leitura da IA rejeitada/)
    assert.match(source, /status, erro_ia, (?:vet_id, created_by, )?created_at/)
  }
})

// ---------------------------------------------------------------------------
// Origem: tests/unit/iter003-auth-email-confirmation.test.ts
// ---------------------------------------------------------------------------

const repoRoot = resolve(webRoot, '..')

test('verifyOtp is never called outside the POST handler (GET of callback and page never consume tokens)', () => {
  const files = {
    callback: 'web/src/app/auth/callback/route.ts',
    page: 'web/src/app/auth/confirmar/page.tsx',
    verify: 'web/src/app/auth/confirmar/verificar/route.ts',
    proxy: 'web/src/proxy.ts',
    lib: 'web/src/lib/auth-email-confirmation.ts',
  }
  const read = (path: string) => readFileSync(resolve(repoRoot, path), 'utf8')

  assert.doesNotMatch(read(files.callback), /verifyOtp/)
  assert.doesNotMatch(read(files.page), /verifyOtp|createClient|supabase/i)
  assert.doesNotMatch(read(files.proxy), /verifyOtp/)

  const verify = read(files.verify)
  assert.match(verify, /export async function POST\(/)
  assert.doesNotMatch(verify, /export (?:async )?function (?:GET|HEAD|PUT|PATCH|DELETE)\b/)
  assert.match(verify, /verifyOtp/)
  assert.match(verify, /decideEmailConfirmation\(/)
  // AC20 (bloco 2c): o ponto de extensão foi preenchido pelo contador
  // distribuído sem sessão, com falha fechada.
  assert.doesNotMatch(verify, /TODO\(ITER-003 AC20\)/)
  assert.match(verify, /checkAuthRouteRateLimit\(/)

  // A única chamada a verifyOtp em web/src fica no handler POST.
  assert.doesNotMatch(read(files.lib), /auth\.verifyOtp\(|supabase/i)

  const callback = read(files.callback)
  assert.match(callback, /tokenHash/)
  assert.match(callback, /emailConfirmationRedirectUrl\(/)
  assert.match(callback, /exchangeCodeForSession/, 'o PKCE por code permanece')

  const proxy = read(files.proxy)
  assert.match(proxy, /emailConfirmationRedirectUrl\(request\.nextUrl\)/)
  assert.match(proxy, /EMAIL_CONFIRMATION_PATH/)
})

test('the intermediate page renders a POST form under /auth with noindex and no token logging', () => {
  const page = readFileSync(resolve(webRoot, 'src/app/auth/confirmar/page.tsx'), 'utf8')
  assert.match(page, /method="post"/)
  assert.match(page, /action=\{EMAIL_CONFIRMATION_VERIFY_PATH\}/)
  assert.match(page, /type="hidden" name="token_hash"/)
  assert.match(page, /type="hidden" name="type"/)
  assert.match(page, /type="hidden" name="next"/)
  assert.match(page, /index: false/)
  for (const file of [
    'src/app/auth/confirmar/page.tsx',
    'src/app/auth/confirmar/verificar/route.ts',
    'src/lib/auth-email-confirmation.ts',
    'src/lib/auth-callback.ts',
    'src/app/auth/callback/route.ts',
  ]) {
    const source = readFileSync(resolve(webRoot, file), 'utf8')
    assert.doesNotMatch(source, /console\.(?:log|info|warn|error|debug)/, file)
    assert.doesNotMatch(source, /error\.message/, file)
  }
  const nextConfig = readFileSync(resolve(webRoot, 'next.config.ts'), 'utf8')
  assert.match(nextConfig, /X-Robots-Tag/)
})

// ---------------------------------------------------------------------------
// Origem: tests/unit/iter003-auth-hardening.test.ts
// ---------------------------------------------------------------------------

/** Lê `chave = valor` de uma seção TOML exata (parser mínimo, só o necessário). */
function tomlSection(source: string, section: string) {
  const lines = source.split(/\r?\n/)
  const values = new Map<string, string>()
  let current: string | null = null
  for (const raw of lines) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue
    const header = line.match(/^\[([^\]]+)\]$/)
    if (header) {
      current = header[1].trim()
      continue
    }
    if (current !== section) continue
    const pair = line.match(/^([A-Za-z0-9_]+)\s*=\s*(.+)$/)
    if (pair) values.set(pair[1], pair[2].trim())
  }
  return values
}

const config = readFileSync(resolve(repoRoot, 'supabase/config.toml'), 'utf8')

test('config.toml wires every branded email template that exists on disk', () => {
  for (const [kind, file] of [
    ['confirmation', 'confirmation.html'],
    ['recovery', 'recovery.html'],
    ['magic_link', 'magic_link.html'],
    ['invite', 'invite.html'],
    ['email_change', 'email_change.html'],
  ] as const) {
    const section = tomlSection(config, `auth.email.template.${kind}`)
    assert.equal(section.get('content_path'), `"./supabase/templates/${file}"`, kind)
    assert.match(section.get('subject') ?? '', /^".+"$/, `${kind} precisa de subject`)
    assert.ok(existsSync(resolve(repoRoot, 'supabase/templates', file)), file)
  }
})

test('captcha secret never lives in the repository or in a public variable', () => {
  const captcha = tomlSection(config, 'auth.captcha')
  if (captcha.size > 0) {
    assert.match(captcha.get('secret') ?? '', /^"env\([A-Z0-9_]+\)"$/)
  }
  assert.match(config, /^# secret = "env\(SUPABASE_AUTH_CAPTCHA_SECRET\)"$/m)
  const sources = [
    'src/lib/captcha.ts',
    'src/components/auth/CaptchaWidget.tsx',
    'src/components/auth/LoginForm.tsx',
    'src/components/auth/CadastroForm.tsx',
    'src/app/auth/recuperar-senha/RecoverForm.tsx',
  ].map((file) => readFileSync(resolve(webRoot, file), 'utf8')).join('\n')
  assert.doesNotMatch(sources, /NEXT_PUBLIC_[A-Z_]*SECRET|CAPTCHA_SECRET/)
})

test('signup and reset forms enforce the shared policy (min 10, mixed case, digit)', () => {
  const sources = {
    cadastro: readFileSync(resolve(webRoot, 'src/components/auth/CadastroForm.tsx'), 'utf8'),
    reset: readFileSync(resolve(webRoot, 'src/app/auth/redefinir-senha/ResetForm.tsx'), 'utf8'),
    resetPage: readFileSync(resolve(webRoot, 'src/app/auth/redefinir-senha/page.tsx'), 'utf8'),
  }
  for (const name of ['cadastro', 'reset'] as const) {
    const source = sources[name]
    assert.match(source, /passwordPolicyError\(password\)/, name)
    assert.match(source, /minLength=\{PASSWORD_MIN_LENGTH\}/, name)
    assert.doesNotMatch(source, /minLength=\{8\}|length < 8|Mínimo 8|mínimo 8/, name)
  }
  assert.match(sources.resetPage, /PASSWORD_REQUIREMENTS_HINT/)
  assert.doesNotMatch(sources.resetPage, /mínimo 8/)
})

test('login, signup and recovery pass captchaToken through the gate in all three Auth calls', () => {
  const forms = {
    login: ['src/components/auth/LoginForm.tsx', /signInWithPassword\(\{[\s\S]*?options: withCaptchaToken\(\{\}, captchaGate\)/],
    cadastro: ['src/components/auth/CadastroForm.tsx', /signUp\(\{[\s\S]*?options: withCaptchaToken\(\{[\s\S]*?\}, captchaGate\)/],
    recover: ['src/app/auth/recuperar-senha/RecoverForm.tsx', /resetPasswordForEmail\([\s\S]*?withCaptchaToken\(\{[\s\S]*?redirectTo,?[\s\S]*?\}, captchaGate\)/],
  } as const
  for (const [name, [file, callPattern]] of Object.entries(forms)) {
    const source = readFileSync(resolve(webRoot, file), 'utf8')
    assert.match(source, /const captchaGate = resolveCaptchaGate\(captchaConfig, captchaToken\)/, name)
    assert.match(source, /if \(!captchaGate\.ok\)/, name)
    assert.match(source, callPattern, name)
    assert.match(source, /\{captchaConfig && \(\s*<CaptchaWidget/, `${name}: widget só com variável`)
    assert.match(source, /publicCaptchaConfig\(\)/, name)
  }

  const widget = readFileSync(resolve(webRoot, 'src/components/auth/CaptchaWidget.tsx'), 'utf8')
  assert.match(widget, /^'use client'/)
  assert.match(widget, /captchaScriptUrl\(/)
  assert.doesNotMatch(widget, /dangerouslySetInnerHTML|eval\(|new Function/)
})

// ---------------------------------------------------------------------------
// Origem: tests/unit/iter003-distributed-rate-limit.test.ts
// ---------------------------------------------------------------------------

test('rotas de autenticação usam o contador distribuído (sem TODO pendente)', () => {
  const webRoot = resolve(testsUnitDir, '../..')
  for (const [path, scope] of [
    ['src/app/auth/callback/route.ts', 'authCallback'],
    ['src/app/auth/confirmar/verificar/route.ts', 'authConfirm'],
  ] as const) {
    const source = readFileSync(resolve(webRoot, path), 'utf8')
    assert.match(source, new RegExp(`checkAuthRouteRateLimit\\(\\s*request,\\s*ANONYMOUS_RATE_LIMIT_SCOPES\\.${scope}`))
    assert.match(source, /createClient: createServiceClient/)
    assert.doesNotMatch(source, /TODO\(ITER-003 AC20\)/)
    assert.doesNotMatch(source, /checkIpRateLimit\(/, `${path}: a camada de memória entra pelo helper`)
  }
  const lib = readFileSync(resolve(webRoot, 'src/lib/auth-email-confirmation.ts'), 'utf8')
  assert.doesNotMatch(lib, /TODO\(ITER-003 AC20\)/)
  const distributed = readFileSync(resolve(webRoot, 'src/lib/distributed-ip-rate-limit.ts'), 'utf8')
  assert.doesNotMatch(distributed, /console\.(log|warn|error|info)/, 'só telemetria allowlisted')
  assert.doesNotMatch(distributed, /NEXT_PUBLIC_/)
})

// ---------------------------------------------------------------------------
// Origem: tests/unit/iter003-parse-laudo-rate-limit.test.ts
// ---------------------------------------------------------------------------

test('AC19: index.ts usa a decisão pura e responde 503 antes do corpo, do claim, do download e do provedor', () => {
  const index = readFileSync(
    resolve(testsUnitDir, '../../../supabase/functions/parse-laudo/index.ts'),
    'utf8',
  )
  const decision = index.indexOf('decideDistributedRateLimit(')
  const unavailable = index.indexOf('distributedRateLimitUnavailableResponse()')
  assert.ok(decision > 0, 'decisão no index')
  assert.ok(unavailable > decision, 'resposta 503')
  assert.match(index, /console\.warn\("\[parse-laudo\] event=distributed_rate_limit_unavailable"\)/)
  for (const later of [
    'readRequestBody(req)',
    '.rpc("claim_laudo_ia"',
    'supabase.storage',
    'await callGemini(',
    'await callOpenAI(',
  ]) {
    const position = index.indexOf(later)
    assert.ok(position > unavailable, `${later} precisa vir depois da falha fechada`)
  }
  // O bloco inline antigo (falha aberta) saiu.
  assert.doesNotMatch(index, /rlRows\?\.\[0\] && rlRows\[0\]\.allowed === false/)
  assert.doesNotMatch(index, /if \(rlError\) \{\s*console\.warn/)
})

// ---------------------------------------------------------------------------
// Origem: tests/unit/iter003-tutores-pets-routes.test.ts
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Contrato estático (D1): nenhuma escrita direta sobra em web/src.
// ---------------------------------------------------------------------------

function listSources(directory: string): string[] {
  const files: string[] = []
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) files.push(...listSources(path))
    else if (/\.(ts|tsx)$/.test(entry.name)) files.push(path)
  }
  return files
}

test('D1: nenhum .from(tutores|pets).insert/update/upsert em web/src; as 4 rotas usam createServiceClient depois do helper', () => {
  const webRoot = resolve(testsUnitDir, '../..')
  for (const file of listSources(resolve(webRoot, 'src'))) {
    const source = readFileSync(file, 'utf8')
    assert.doesNotMatch(
      source,
      /\.from\(\s*['"](tutores|pets)['"]\s*\)\s*\.(insert|update|upsert|delete)\(/,
      `${file}: escrita direta em tutores/pets`,
    )
  }
  for (const [path, rpc] of [
    ['src/app/api/tutores/route.ts', 'create_tutor'],
    ['src/app/api/tutores/[id]/route.ts', 'update_tutor'],
    ['src/app/api/pets/route.ts', 'create_pet'],
    ['src/app/api/pets/[id]/route.ts', 'update_pet'],
  ] as const) {
    const source = readFileSync(resolve(webRoot, path), 'utf8')
    const rpcName = rpc
    const helper = source.indexOf('authorizeClinicalRoute(supabase, { mutation: true })')
    const rateLimit = source.indexOf('consumeClinicalRateLimit(')
    const service = source.indexOf('createServiceClient()')
    const rpcIndex = source.indexOf(`.rpc('${rpcName}'`)
    assert.ok(helper > 0 && rateLimit > helper && service > rateLimit && rpcIndex > service, `${path}: ordem`)
    assert.match(source, /p_clinic_id: authorization\.clinicId/)
    assert.match(source, /p_actor_user_id: authorization\.userId/)
    assert.doesNotMatch(source, /error\??\.(details|hint)/, `${path}: não lê details/hint`)
  }
})

// ---------------------------------------------------------------------------
// Origem: tests/unit/lab-export-selection.test.ts
// ---------------------------------------------------------------------------

const route = readFileSync(
  resolve(testsUnitDir, '../../src/app/api/lab/export/route.ts'),
  'utf8',
)

test('ITER-001 AC8: the notice reaches the file, the file name and a response header', () => {
  assert.match(route, /exportTruncationNotice\(/)
  assert.match(route, /sortExportItemsMostRecentFirst\(/)
  assert.match(route, /buildCsv\(items, truncationNotice\)/)
  assert.match(route, /buildXlsx\(items, pet\.nome, truncationNotice\)/)
  assert.match(route, /_parcial/)
  assert.match(route, /'X-Export-Truncated'/)
})

test('ITER-006 AC9 (T6a.9): módulos do export são puros; acesso a dados, autorização e cota ficam na rota', () => {
  // O inventário AST de autorização só enxerga `route.ts`: uma consulta movida
  // para `src/lib/lab/export-*.ts` escaparia dele. Os módulos novos não podem
  // tocar banco, cliente Supabase nem contador de cota.
  // `Buffer.from(` (montagem do ZIP) não é acesso a dados.
  const forbidden = /(?<!Buffer)\.from\(|\.rpc\(|createClient|createServiceClient|consumeClinicalRateLimit|supabase/
  assert.match("const { data } = await db.from('pets')", forbidden, 'autoteste da regex: .from(')
  assert.match("await client.rpc('x')", forbidden, 'autoteste da regex: .rpc(')
  assert.doesNotMatch("Buffer.from(xml, 'utf8')", forbidden, 'autoteste da regex: Buffer.from é permitido')
  for (const path of ['src/lib/lab/export-format.ts', 'src/lib/lab/export-csv.ts', 'src/lib/lab/export-xlsx.ts']) {
    assert.ok(existsSync(resolve(webRoot, path)), `${path} ausente`)
    assert.doesNotMatch(readFileSync(resolve(webRoot, path), 'utf8'), forbidden, path)
  }
  // A rota segue importando os construtores e os chama com a assinatura de antes.
  assert.match(route, /from '@\/lib\/lab\/export-csv'/)
  assert.match(route, /from '@\/lib\/lab\/export-xlsx'/)
  assert.doesNotMatch(route, /function buildCsv|function buildXlsx|function escapeCsvCell|function escapeXml|PARAM_LABELS/)
})

// ---------------------------------------------------------------------------
// Origem: tests/unit/multi-clinic-switcher.test.ts
// ---------------------------------------------------------------------------

test('multi-clinic endpoint, lab shell, and RSC pages enforce fail-closed cookie switching contracts', () => {
  const webRoot = resolve(testsUnitDir, '../..')

  const routeSource = readFileSync(resolve(webRoot, 'src/app/api/lab/active-clinic/route.ts'), 'utf8')
  const switcherSource = readFileSync(resolve(webRoot, 'src/components/lab/ClinicSwitcher.tsx'), 'utf8')
  const labShellSource = readFileSync(resolve(webRoot, 'src/components/lab/LabShell.tsx'), 'utf8')
  const labLayoutSource = readFileSync(resolve(webRoot, 'src/app/lab/layout.tsx'), 'utf8')
  const labContextSource = readFileSync(resolve(webRoot, 'src/lib/server-lab-context.ts'), 'utf8')
  const labPageSource = readFileSync(resolve(webRoot, 'src/app/lab/page.tsx'), 'utf8')
  const patientPageSource = readFileSync(resolve(webRoot, 'src/app/lab/pacientes/[petId]/page.tsx'), 'utf8')

  assert.match(routeSource, /authorizeServerRoles\(supabase, \['vet', 'admin'\]\)/)
  assert.match(routeSource, /assertSameOriginMutation\(request\)/)
  // ITER-003 (D10): troca de clínica tem sessão, então usa o contador
  // distribuído por usuário (escopo active_clinic_switch), não o de memória.
  assert.match(routeSource, /consumeClinicalRateLimit\(supabase, CLINICAL_RATE_LIMIT_SCOPES\.activeClinicSwitch\)/)
  assert.doesNotMatch(routeSource, /checkIpRateLimit\(request, 'active_clinic_switch'/)
  assert.ok(
    routeSource.indexOf('consumeClinicalRateLimit(') < routeSource.indexOf('readJsonObject('),
    'rate limit antes do corpo',
  )
  assert.match(routeSource, /code: 'RATE_LIMIT_UNAVAILABLE'/)
  assert.match(routeSource, /assertAllowedKeys\(body, \['clinic_id'\]\)/)
  assert.match(routeSource, /isUuid\(clinicId\)/)
  assert.match(routeSource, /code: 'NOT_FOUND'/)
  assert.match(routeSource, /code: 'AUTHORIZATION_UNAVAILABLE'/)
  assert.match(routeSource, /ACTIVE_CLINIC_COOKIE_NAME/)
  assert.match(routeSource, /export async function DELETE/)

  assert.match(switcherSource, /switchInFlightRef\.current/)
  assert.match(switcherSource, /requestJsonMutation\(\s*'\/api\/lab\/active-clinic'/)
  assert.match(switcherSource, /aria-label="Clínica ativa"/)
  assert.match(switcherSource, /resolvePostClinicSwitchPath/)
  assert.doesNotMatch(switcherSource, /useEffect/)

  assert.match(labShellSource, /<ClinicSwitcher/)
  assert.match(labShellSource, /fetch\('\/api\/lab\/active-clinic', \{ method: 'DELETE' \}\)/)
  assert.match(labLayoutSource, /listActiveUserClinics\(supabase, user\.id\)/)
  assert.match(labLayoutSource, /readActiveClinicCookie\(\)/)
  assert.match(labContextSource, /readActiveClinicCookie\(\)/)
  assert.match(labPageSource, /requireLabClinicContext\('\/lab'\)/)
  assert.match(patientPageSource, /readActiveClinicCookie\(\)/)
})

// ---------------------------------------------------------------------------
// Origem: tests/unit/parse-laudo-contracts.test.ts
// ---------------------------------------------------------------------------

// AUDIT-001 Fase 2 (Tarefas 2.2/2.3): parse-laudo/index.ts e um arquivo Deno —
// nao e importado/executado no test runner do Node (sem Deno no sandbox; a
// validacao Deno roda no CI). Por isso este contrato e estatico/textual sobre
// o fonte, no mesmo espirito do teste existente em production-safety.test.ts,
// mas focado especificamente no contrato das RPCs transacionais
// (supabase/migrations/20260718110000_laudo_claim_finalize_refund.sql) e na
// proveniencia da IA gravada por finalize_laudo_ia.
test('parse-laudo edge function calls claim/finalize/refund RPCs and never the old quota/status pattern', () => {
  const source = readFileSync(
    resolve(testsUnitDir, '../../../supabase/functions/parse-laudo/index.ts'),
    'utf8',
  )
  const dbTypes = readFileSync(
    resolve(testsUnitDir, '../../../supabase/functions/parse-laudo/database.types.ts'),
    'utf8',
  )

  // Presenca das tres RPCs transacionais (claim reserva cota ANTES da chamada
  // externa; finalize grava resultado+proveniencia+consumo; refund compensa).
  assert.match(source, /\.rpc\("claim_laudo_ia",/)
  assert.match(source, /\.rpc\("finalize_laudo_ia",/)
  assert.match(source, /\.rpc\("refund_laudo_ia",/)

  // Ausencia total do padrao antigo: SELECT de cota, update manual de status/
  // erro_ia/resultado_ia e increment_ai_quota no fim do fluxo feliz.
  assert.doesNotMatch(source, /increment_ai_quota/)
  assert.doesNotMatch(source, /ai_quota_used|ai_quota_limit/)
  assert.doesNotMatch(source, /\.update\(\{\s*status:/)
  assert.doesNotMatch(source, /\.in\("status", \["pendente", "erro"\]\)/)

  // idempotency_key e gerada uma vez por requisicao (nao reaproveitada entre
  // chamadas nem lida do body do cliente).
  assert.match(source, /const idempotencyKey = crypto\.randomUUID\(\)/)
  assert.equal(source.match(/crypto\.randomUUID\(\)/g)?.length, 1)
  assert.doesNotMatch(source, /body\??\.idempotencyKey|idempotencyKey:\s*body/)

  // refund_laudo_ia nunca e chamado antes de activeClaim existir: a unica
  // chamada a refund no arquivo fica dentro do bloco guardado por
  // `if (supabase && activeClaim)`. ITER-002.1 (AC4): o alvo passou a ser a
  // chamada de `confirmRefund(` (que executa o rpc e confere a disposicao);
  // continua exigida uma unica ocorrencia, depois da guarda. O literal do rpc
  // segue unico e dentro da mesma guarda (lambda injetada em confirmRefund).
  const guardIndex = source.indexOf('if (supabase && activeClaim)')
  const confirmIndex = source.indexOf('await confirmRefund(')
  const refundIndex = source.indexOf('.rpc("refund_laudo_ia",')
  assert.ok(guardIndex >= 0 && confirmIndex > guardIndex)
  assert.equal(source.match(/confirmRefund\(/g)?.length, 1)
  assert.ok(refundIndex > confirmIndex)
  assert.equal(source.match(/\.rpc\("refund_laudo_ia",/g)?.length, 1)

  // PROMPT_VERSION versionado localmente e presente na proveniencia gravada
  // por finalize_laudo_ia.
  assert.match(source, /const PROMPT_VERSION = "2026-08-29\.1"/)
  assert.match(source, /p_provenance: provenance/)
  assert.match(source, /prompt_version: PROMPT_VERSION/)
  assert.match(source, /pdf_sha256: input\.pdfSha256/)
  assert.match(source, /pdf_bytes: input\.pdfBytes/)
  assert.match(source, /schema_name: HEMOGRAMA_SCHEMA\.name/)
  assert.match(source, /schema_version: HEMOGRAMA_SCHEMA\.version/)

  // Todo error_code enviado a refund vem de um classificador tipado (nunca de
  // string livre), e a allowlist fechada da migration 20260718110000 esta
  // espelhada em database.types.ts.
  assert.match(source, /p_error_code: classified\.code/)
  const allowlist = [
    'provider_timeout',
    'provider_rate_limited',
    'provider_unavailable',
    'provider_rejected',
    'storage_missing',
    'invalid_pdf',
    'invalid_provider_response',
    'invalid_result_schema',
    'result_too_large',
    'worker_crashed',
    'internal_processing_error',
    'attempts_exhausted',
  ]
  for (const code of allowlist) {
    assert.match(dbTypes, new RegExp(`"${code}"`))
  }
  // Nenhum error_code fora da allowlist deve ser produzido pelo classificador:
  // todo `new ProviderFailure(..., "codigo", true|false)` no arquivo usa um dos
  // 12 codigos (o token imediatamente antes do retryable boolean).
  const providerFailureCodes = [...source.matchAll(/"([a-z_]+)"\s*,\s*(?:true|false)/g)]
    .map((match) => match[1])
  assert.ok(providerFailureCodes.length > 0)
  for (const code of providerFailureCodes) {
    assert.ok(allowlist.includes(code), `error_code fora da allowlist: ${code}`)
  }
})

test('parse-laudo accepts only the current clinic-scoped storage contract', () => {
  const source = readFileSync(
    resolve(testsUnitDir, '../../../supabase/functions/parse-laudo/index.ts'),
    'utf8',
  )

  // ITER-002.1 (D1/AC7): o path canônico deixou de ser conferido na Edge
  // antes do claim (resposta distinguível para terceiros); quem confere é
  // claim_laudo_ia (`path_mismatch`, depois de autorizar), e o download usa o
  // bucket/path devolvidos pelo claim. Execução coberta nos testes AC7.
  assert.doesNotMatch(source, /expectedStoragePath/)
  assert.match(source, /\.from\(claimResult\.storage_bucket\)\s*\.download\(claimResult\.storage_path\)/)
  assert.doesNotMatch(source, /storage_path\.startsWith\(`\$\{user\.id\}\//)
})

test('ITER-002: parse-laudo usa a chave da requisição no finalize/refund, prazo global e revisão', () => {
  const source = readFileSync(
    resolve(testsUnitDir, '../../../supabase/functions/parse-laudo/index.ts'),
    'utf8',
  )
  const contracts = readFileSync(
    resolve(testsUnitDir, '../../../supabase/functions/parse-laudo/contracts.ts'),
    'utf8',
  )

  // Chave por requisição, registrada no activeClaim e reusada em finalize/refund.
  assert.match(source, /idempotencyKey,\n\s+claimId: claimResult\.claim_id/)
  assert.equal(source.match(/p_idempotency_key: activeClaim\.idempotencyKey/g)?.length, 2)

  // Prazo criado antes do claim; download e provedor sob o prazo; corte do finalize.
  const deadlineIndex = source.indexOf('const deadline = createDeadline(PROVIDER_BUDGET_MS)')
  const claimIndex = source.indexOf('.rpc("claim_laudo_ia",')
  assert.ok(deadlineIndex > 0 && deadlineIndex < claimIndex)
  assert.match(source, /withDeadline\(\s*supabase\.storage/)
  assert.match(source, /callGemini\(geminiKey, modelUsed, base64Pdf, fileName, deadline\)/)
  assert.match(source, /callOpenAI\(openaiKey, modelUsed, base64Pdf, fileName, deadline\)/)
  const cutoffIndex = source.indexOf('if (!canFinalizeWithinLease(deadline))')
  const finalizeIndex = source.indexOf('.rpc("finalize_laudo_ia",')
  assert.ok(cutoffIndex > 0 && cutoffIndex < finalizeIndex)
  assert.doesNotMatch(source, /AbortSignal\.timeout\(30_000\)/)

  // AC9: nada de ler só parts[0].
  assert.doesNotMatch(source, /parts\[0\]/)
  assert.match(source, /maxOutputTokens: MAX_OUTPUT_TOKENS/)
  assert.match(source, /max_output_tokens: MAX_OUTPUT_TOKENS/)

  // AC10 + D4: resposta indica revisão; populate_exam_result_items saiu.
  assert.match(source, /reviewRequired: true,\n\s+laudoStatus: "aguardando_revisao"/)
  assert.doesNotMatch(source, /\.rpc\(\s*"populate_exam_result_items"/)

  // Todo error_code produzido em contracts.ts está na allowlist do banco.
  const allowlist = new Set([
    'provider_timeout', 'provider_rate_limited', 'provider_unavailable', 'provider_rejected',
    'storage_missing', 'invalid_pdf', 'invalid_provider_response', 'invalid_result_schema',
    'result_too_large', 'worker_crashed', 'internal_processing_error', 'attempts_exhausted',
  ])
  const codes = [...contracts.matchAll(/"([a-z_]+)"\s*,\s*(?:true|false)\s*,?\s*\)/g)].map((match) => match[1])
  assert.ok(codes.length >= 10)
  for (const code of codes) assert.ok(allowlist.has(code), `error_code fora da allowlist: ${code}`)
})

// ---------------------------------------------------------------------------
// Origem: tests/unit/security-telemetry.test.ts
// ---------------------------------------------------------------------------

test('security telemetry endpoint and parse-laudo Edge logs maintain operational contracts', () => {
  const routeSource = readFileSync(
    resolve(webRoot, 'src/app/api/health/security/route.ts'),
    'utf8',
  )
  assert.match(routeSource, /CRON_SECRET/)
  assert.match(routeSource, /hasValidBearerSecret/)
  assert.match(routeSource, /checkIpRateLimit/)
  assert.match(routeSource, /OPERATIONAL_NO_STORE_HEADERS/)
  assert.match(routeSource, /getSecurityTelemetrySnapshot/)

  const edgeSource = readFileSync(
    resolve(webRoot, '../supabase/functions/parse-laudo/index.ts'),
    'utf8',
  )
  assert.match(edgeSource, /event=authorization_unavailable/)
  assert.match(edgeSource, /event=rate_limit_exceeded/)
})

// ---------------------------------------------------------------------------
// Origem: tests/unit/iter002-laudo-ia-flow.test.ts (metade textual de teste dividido)
// ---------------------------------------------------------------------------

test('AC11: usuário de outra clínica e confirmação repetida [guardrail]', () => {
  const route = read('src/app/api/laudos/[id]/review/route.ts')
  // Autoriza por clínica no servidor, com CSRF e limite, antes do service role.
  // ITER-003 (AC11): helper único de clínica ativa (membership vet/clinic_admin).
  const authIndex = route.indexOf("authorizeClinicalRoute(supabase, { mutation: true })")
  const csrfIndex = route.indexOf('assertSameOriginMutation(request)')
  const clinicFilterIndex = route.indexOf(".eq('clinic_id', authorization.clinicId)")
  const serviceIndex = route.indexOf('createServiceClient()')
  assert.ok(authIndex > 0 && csrfIndex > authIndex && clinicFilterIndex > csrfIndex && serviceIndex > clinicFilterIndex)
  assert.match(route, /consumeClinicalRateLimit/)
  assert.match(route, /p_clinic_id: authorization\.clinicId/)
  assert.match(route, /p_actor_user_id: authorization\.userId/)
  // Nunca usa o resultado inteiro vindo do cliente.
  assert.match(route, /applyAiReview\(laudo\.resultado_ia, payload\)/)
  // Repetição: `concluido` segue para a RPC, que responde already_confirmed.
  assert.match(route, /laudo\.status !== 'aguardando_revisao' && laudo\.status !== 'concluido'/)
  assert.match(route, /disposition: outcome\.disposition/)
})
test('A1: rejeição autoriza por clínica antes do service role e é idempotente [guardrail]', () => {
  const route = read('src/app/api/laudos/[id]/review/reject/route.ts')
  const authIndex = route.indexOf("authorizeClinicalRoute(supabase, { mutation: true })")
  const csrfIndex = route.indexOf('assertSameOriginMutation(request)')
  const clinicFilterIndex = route.indexOf(".eq('clinic_id', authorization.clinicId)")
  const serviceIndex = route.indexOf('createServiceClient()')
  assert.ok(authIndex > 0 && csrfIndex > authIndex && clinicFilterIndex > csrfIndex && serviceIndex > clinicFilterIndex)
  assert.match(route, /consumeClinicalRateLimit/)
  assert.match(route, /\.rpc\('reject_laudo_ia_review', \{\s*p_clinic_id: authorization\.clinicId,\s*p_actor_user_id: authorization\.userId,\s*p_laudo_id: id,?\s*\}\)/)
  assert.doesNotMatch(route, /readJsonObject|request\.json\(/, 'sem corpo: só o id da URL')
})

// ---------------------------------------------------------------------------
// Origem: tests/unit/lab-export-selection.test.ts (metade textual de teste dividido)
// ---------------------------------------------------------------------------

test('ITER-001 AC8: export keeps the most recent reports, not the 200 oldest [guardrail]', () => {
  // Antes: .order('created_at', { ascending: true }).limit(200) — com mais de
  // 200 laudos, os exames mais novos ficavam fora do arquivo, sem aviso.
  assert.doesNotMatch(route, /ascending:\s*true/)
  assert.match(route, /\.order\('created_at', \{ ascending: false \}\)/)
  assert.match(route, /\.limit\(EXPORT_LAUDO_LIMIT\)/)
  assert.match(route, /count: 'exact'/)
})
