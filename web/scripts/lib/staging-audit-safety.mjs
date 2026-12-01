import { assertSupabaseTarget } from './supabase-target.mjs'

const MUTATING_SQL = /\b(?:insert|update|delete|merge|create|alter|drop|truncate|grant|revoke|copy|call|do|vacuum|analyze|reindex|cluster|refresh|comment|security\s+label)\b/i
// Commands that write, take locks, change session state or run prepared/dynamic statements.
const EXTRA_MUTATING_SQL = /\b(?:into|lock|reset|notify|listen|unlisten|prepare|execute|deallocate|discard)\b|\bfor\s+(?:no\s+key\s+)?(?:update|share|key\s+share)\b/i
// Functions with side effects. Checked against the text WITH literals so that
// SQL hidden inside strings (dynamic SQL such as query_to_xml) is also seen.
const SIDE_EFFECT_FUNCTION = /\b(?:nextval|setval|set_config|pg_advisory\w*|pg_try_advisory\w*|pg_terminate_backend|pg_cancel_backend|pg_notify|pg_reload_conf|dblink\w*|lo_\w+|pg_file_write|pg_switch_wal)\s*\(/i
// Project business functions must never be invoked by an audit. Checked
// against the text WITHOUT literals: to_regprocedure('public.record_pet_death(...)')
// is a catalog lookup and must not trigger.
const BUSINESS_FUNCTION_CALL = /\b(?:claim_laudo_ia|finalize_laudo_ia|refund_laudo_ia|recover_expired_laudo_claims|record_pet_death|increment_ai_quota|reserve_laudo_upload|abandon_laudo_upload|consume_clinical_rate_limit|purge_old_claim_events|populate_exam_result_items)\s*\(/i
const ALLOWED_SET = /^set\s+local\s+(?:statement_timeout|lock_timeout)\s*=\s*''\s*;/i
const DOLLAR_QUOTE = /\$[A-Za-z_]*\$/
const PREFIXED_STRING = /(?:\b[eEbBxX]|\bU&)''/
const PSQL_META_COMMAND = /^\s*\\/m
const POOLER_HOST = /^(?:[a-z0-9-]+\.)+pooler\.supabase\.com$/
const RELEASE_GATE_CONTRACT = 'vetdorim-release-gate-v1'
const SELECTION_START = /^[ \t]*-- >>> SELECIONE DAQUI[^\r\n]*$/m
const SELECTION_END = /^[ \t]*-- <<< AT[EÉ] AQUI[^\r\n]*$/m

/**
 * Minimal SQL lexer for audit files.
 * - code: comments removed, literals kept.
 * - stripped: comments removed, every literal replaced by ''.
 * - literals: unescaped literal values with their offset in `stripped`.
 */
export function scanSql(source) {
  let code = ''
  let stripped = ''
  const literals = []
  let i = 0
  while (i < source.length) {
    const ch = source[i]
    const next = source[i + 1]
    if (ch === '-' && next === '-') {
      while (i < source.length && source[i] !== '\n' && source[i] !== '\r') i += 1
      code += ' '
      stripped += ' '
      continue
    }
    if (ch === '/' && next === '*') {
      const end = source.indexOf('*/', i + 2)
      if (end === -1) throw new Error('Unterminated block comment.')
      i = end + 2
      code += ' '
      stripped += ' '
      continue
    }
    if (ch === "'") {
      let j = i + 1
      let value = ''
      for (;;) {
        if (j >= source.length) throw new Error('Unterminated string literal.')
        if (source[j] === "'") {
          if (source[j + 1] === "'") {
            value += "'"
            j += 2
            continue
          }
          break
        }
        value += source[j]
        j += 1
      }
      literals.push({ value, strippedStart: stripped.length })
      code += source.slice(i, j + 1)
      stripped += "''"
      i = j + 1
      continue
    }
    code += ch
    stripped += ch
    i += 1
  }
  return { code, stripped, literals }
}

function findDisallowedSet(stripped) {
  const setWord = /\bset\b/gi
  let match
  while ((match = setWord.exec(stripped)) !== null) {
    if (!ALLOWED_SET.test(stripped.slice(match.index))) return true
  }
  return false
}

/**
 * Returns the reason a scanned SQL fragment is forbidden, or null.
 * `allowSetLocal` permits only SET LOCAL statement_timeout/lock_timeout.
 */
export function findForbiddenSql(scan, { allowSetLocal = true } = {}) {
  const { code, stripped } = scan
  if (MUTATING_SQL.test(stripped)) return 'mutating or privileged SQL statement'
  if (EXTRA_MUTATING_SQL.test(stripped)) return 'locking, session-changing or dynamic-execution statement'
  if (SIDE_EFFECT_FUNCTION.test(code)) return 'function with side effects'
  if (BUSINESS_FUNCTION_CALL.test(stripped)) return 'call to a project business function'
  if (DOLLAR_QUOTE.test(stripped)) return 'dollar-quoted string'
  if (PREFIXED_STRING.test(stripped)) return 'escape/bit/unicode string literal'
  if (allowSetLocal ? findDisallowedSet(stripped) : /\bset\b/i.test(stripped)) {
    return 'SET other than SET LOCAL statement_timeout/lock_timeout'
  }
  if (PSQL_META_COMMAND.test(stripped)) return 'psql meta-command'
  return null
}

function closingIndex(stripped, openIndex) {
  let depth = 0
  for (let k = openIndex; k < stripped.length; k += 1) {
    if (stripped[k] === '(') depth += 1
    else if (stripped[k] === ')') {
      depth -= 1
      if (depth === 0) return k
    }
  }
  return -1
}

function firstArgumentEnd(stripped, openIndex) {
  let depth = 0
  for (let k = openIndex; k < stripped.length; k += 1) {
    const c = stripped[k]
    if (c === '(') depth += 1
    else if (c === ')') {
      depth -= 1
      if (depth === 0) return k
    } else if (c === ',' && depth === 1) return k
  }
  return -1
}

/**
 * Dynamic SQL passed to query_to_xml(...) must be built only from string
 * literals; every branch must start with 'SELECT ', contain no ';' and pass
 * the same forbidden-pattern checks as the file itself.
 */
export function findForbiddenDynamicSql(scan) {
  const { stripped, literals } = scan
  const call = /\bquery_to_xml\s*\(/gi
  let match
  while ((match = call.exec(stripped)) !== null) {
    const open = match.index + match[0].length - 1
    if (closingIndex(stripped, open) === -1) return 'unbalanced query_to_xml call'
    const end = firstArgumentEnd(stripped, open)
    const argLiterals = literals.filter((l) => l.strippedStart > open && l.strippedStart < end)
    if (argLiterals.length === 0) return 'query_to_xml argument must be a string literal'
    for (const literal of argLiterals) {
      const before = stripped.slice(open, literal.strippedStart).trimEnd()
      const startsBranch = before === '(' || /\b(?:then|else)$/i.test(before)
      if (startsBranch && !/^SELECT\s/.test(literal.value)) {
        return "query_to_xml literal must start with 'SELECT '"
      }
      if (!startsBranch && !before.endsWith('||')) {
        return 'query_to_xml literal must start a CASE branch or be concatenated'
      }
      if (literal.value.includes(';')) return 'query_to_xml literal must not contain ;'
    }
    let dynamic
    try {
      dynamic = scanSql(argLiterals.map((l) => l.value).join(''))
    } catch {
      return 'query_to_xml literal is not valid SQL text'
    }
    const reason = findForbiddenSql(dynamic, { allowSetLocal: false })
    if (reason) return `dynamic SQL: ${reason}`
  }
  return null
}

/** Text between "-- >>> SELECIONE DAQUI" and "-- <<< ATE AQUI", or null. */
export function extractEditorSelection(source) {
  const start = SELECTION_START.exec(source)
  if (!start) return null
  const rest = source.slice(start.index + start[0].length)
  const end = SELECTION_END.exec(rest)
  if (!end) throw new Error('Selection start marker without end marker.')
  return rest.slice(0, end.index)
}

/** The block the owner runs with "Run selected" outside BEGIN/ROLLBACK. */
export function assertEditorSelectionSafe(block, label = 'SQL editor selection') {
  const scan = scanSql(block)
  const body = scan.stripped.trim()
  if (!/^(?:with|select)\b/i.test(body)) {
    throw new Error(`${label} must start with WITH or SELECT.`)
  }
  if ((body.match(/;/g) ?? []).length > 1) {
    throw new Error(`${label} must contain a single statement.`)
  }
  const reason = findForbiddenSql(scan, { allowSetLocal: false }) ?? findForbiddenDynamicSql(scan)
  if (reason) throw new Error(`${label} contains a ${reason}.`)
  return true
}

export function parseStagingAuditArgs(args) {
  const allowed = new Set(['--plan', '--remote-read-only'])
  const unknown = args.find((arg) => !allowed.has(arg))
  if (unknown) throw new Error(`Unknown argument: ${unknown}`)
  if (args.includes('--plan') && args.includes('--remote-read-only')) {
    throw new Error('Choose either --plan or --remote-read-only.')
  }

  return {
    runRemote: args.includes('--remote-read-only'),
  }
}

export function assertReadOnlySql(source, label = 'SQL audit file') {
  let scan
  try {
    scan = scanSql(source)
  } catch (error) {
    throw new Error(`${label}: ${error instanceof Error ? error.message : 'unparseable SQL'}`)
  }
  const normalized = scan.stripped.trim()
  if (!/^BEGIN\s+TRANSACTION\s+READ\s+ONLY\s*;/i.test(normalized)) {
    throw new Error(`${label} must start with BEGIN TRANSACTION READ ONLY.`)
  }
  if (!/ROLLBACK\s*;\s*$/i.test(normalized)) {
    throw new Error(`${label} must end with ROLLBACK.`)
  }
  if (PSQL_META_COMMAND.test(normalized)) {
    throw new Error(`${label} must not contain psql meta-commands.`)
  }
  const reason = findForbiddenSql(scan) ?? findForbiddenDynamicSql(scan)
  if (reason) {
    throw new Error(`${label} contains a ${reason}.`)
  }

  return true
}

export function assertStagingAuditConnection({
  projectRef,
  supabaseUrl,
  environment,
  confirmation,
  dbHost,
  dbUser,
  dbName,
  dbPort,
}) {
  assertSupabaseTarget({ projectRef, supabaseUrl })

  if (environment !== 'staging') {
    throw new Error('The catalog audit is restricted to SUPABASE_ENVIRONMENT=staging.')
  }

  const expectedConfirmation = `CONFIRM_STAGING_READ_ONLY:${projectRef}`
  if (confirmation !== expectedConfirmation) {
    throw new Error(`Set STAGING_AUDIT_CONFIRMATION=${expectedConfirmation}.`)
  }

  const directHost = `db.${projectRef}.supabase.co`
  const isDirect = dbHost === directHost
  const isPooler = POOLER_HOST.test(dbHost)
  if (!isDirect && !isPooler) {
    throw new Error('SUPABASE_DB_HOST must be the project direct host or an official Supabase pooler.')
  }

  const expectedUser = isDirect ? 'postgres' : `postgres.${projectRef}`
  if (dbUser !== expectedUser) {
    throw new Error(`SUPABASE_DB_USER must be ${expectedUser} for the selected host.`)
  }

  if (dbName !== 'postgres') {
    throw new Error('SUPABASE_DB_NAME must be postgres for this audit.')
  }

  const allowedPorts = isDirect ? new Set(['5432']) : new Set(['5432', '6543'])
  if (!allowedPorts.has(String(dbPort))) {
    throw new Error('SUPABASE_DB_PORT is not valid for the selected Supabase host.')
  }

  return {
    projectRef,
    dbHost,
    dbUser,
    dbName,
    dbPort: String(dbPort),
  }
}

export function redactAuditDiagnostic(value, secrets = []) {
  let redacted = String(value ?? '')
  for (const secret of secrets) {
    if (secret) redacted = redacted.replaceAll(secret, '[REDACTED]')
  }
  return redacted
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[REDACTED_EMAIL]')
    .slice(0, 2_000)
}

export function parseStagingReleaseGateOutput(value) {
  const lines = String(value ?? '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)

  let gate = null
  for (const line of lines) {
    if (!line.startsWith('{') || !line.endsWith('}')) continue

    try {
      const candidate = JSON.parse(line)
      if (candidate?.contract === RELEASE_GATE_CONTRACT) gate = candidate
    } catch {
      // Other psql output is untrusted diagnostic text, not a gate contract.
    }
  }

  if (!gate) throw new Error('Release gate output is missing its machine-readable contract.')
  if (typeof gate.passed !== 'boolean' || !Array.isArray(gate.checks)) {
    throw new Error('Release gate output has an invalid shape.')
  }

  for (const check of gate.checks) {
    if (
      typeof check?.checkId !== 'string'
      || typeof check.severity !== 'string'
      || typeof check.passed !== 'boolean'
      || typeof check.expectation !== 'string'
    ) {
      throw new Error('Release gate output contains an invalid check entry.')
    }
  }

  return gate
}
