import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'
import {
  assertEditorSelectionSafe,
  assertReadOnlySql,
  extractEditorSelection,
  findForbiddenDynamicSql,
  scanSql,
  assertStagingAuditConnection,
  parseStagingAuditArgs,
  parseStagingReleaseGateOutput,
  redactAuditDiagnostic,
} from '../../scripts/lib/staging-audit-safety.mjs'

test('staging audit defaults to a network-free plan', () => {
  assert.deepEqual(parseStagingAuditArgs([]), { runRemote: false })
  assert.deepEqual(parseStagingAuditArgs(['--plan']), { runRemote: false })
  assert.deepEqual(parseStagingAuditArgs(['--remote-read-only']), { runRemote: true })
  assert.throws(() => parseStagingAuditArgs(['--apply']))
  assert.throws(() => parseStagingAuditArgs(['--plan', '--remote-read-only']))
})

test('staging audit SQL is transactionally read-only and rollback-only', () => {
  assert.equal(assertReadOnlySql(
    'BEGIN TRANSACTION READ ONLY; SELECT 1; ROLLBACK;',
  ), true)
  assert.throws(() => assertReadOnlySql('SELECT 1;'))
  assert.throws(() => assertReadOnlySql(
    'BEGIN TRANSACTION READ ONLY; UPDATE public.profiles SET role = role; ROLLBACK;',
  ))
  assert.throws(() => assertReadOnlySql(
    'BEGIN TRANSACTION READ ONLY;\n\\include unsafe.sql\nROLLBACK;',
  ))
})

test('every committed staging audit SQL passes the offline safety verifier', () => {
  const sqlDirectory = resolve(import.meta.dirname, '../../scripts/staging-audit/sql')
  const files = readdirSync(sqlDirectory).filter((name) => name.endsWith('.sql'))
  assert.ok(files.length >= 3)

  for (const file of files) {
    assert.equal(
      assertReadOnlySql(readFileSync(resolve(sqlDirectory, file), 'utf8'), file),
      true,
    )
  }
})

const wrap = (body: string) => `BEGIN TRANSACTION READ ONLY;\n${body}\nROLLBACK;`
const auditSqlDirectory = resolve(import.meta.dirname, '../../scripts/staging-audit/sql')
const auditSqlFiles = () => readdirSync(auditSqlDirectory).filter((name) => name.endsWith('.sql'))

test('audit SQL verifier rejects side-effect functions even inside literals', () => {
  const calls = [
    "SELECT nextval('s')",
    "SELECT setval('s', 1)",
    "SELECT set_config('role', 'x', true)",
    'SELECT pg_advisory_lock(1)',
    'SELECT pg_try_advisory_xact_lock(1)',
    'SELECT pg_terminate_backend(1)',
    'SELECT pg_cancel_backend(1)',
    "SELECT pg_notify('c', 'x')",
    'SELECT pg_reload_conf()',
    "SELECT dblink_exec('x')",
    "SELECT lo_import('/etc/passwd')",
    "SELECT pg_file_write('f', 'x', false)",
    'SELECT pg_switch_wal()',
  ]
  for (const call of calls) {
    assert.throws(() => assertReadOnlySql(wrap(`${call};`)), /side effects/, call)
  }
  assert.throws(
    () => assertReadOnlySql(wrap("SELECT query_to_xml('SELECT nextval(''s'')', false, true, '');")),
    /side effects/,
  )
})

test('audit SQL verifier rejects locking, session and dynamic-execution statements', () => {
  const statements = [
    'SELECT 1 INTO TEMP t;',
    'LOCK TABLE public.profiles;',
    'RESET ALL;',
    "NOTIFY c, 'x';",
    'LISTEN c;',
    'PREPARE q AS SELECT 1;',
    'EXECUTE q;',
    'DISCARD ALL;',
    'SELECT 1 FROM public.profiles FOR UPDATE;',
    'SELECT 1 FROM public.profiles FOR SHARE;',
    'SELECT 1 FROM public.profiles FOR NO KEY UPDATE;',
  ]
  for (const statement of statements) {
    assert.throws(() => assertReadOnlySql(wrap(statement)), /locking|mutating/, statement)
  }
})

test('audit SQL verifier rejects project business function calls but not catalog lookups', () => {
  const functions = [
    'claim_laudo_ia', 'finalize_laudo_ia', 'refund_laudo_ia', 'recover_expired_laudo_claims',
    'record_pet_death', 'increment_ai_quota', 'reserve_laudo_upload', 'abandon_laudo_upload',
    'consume_clinical_rate_limit', 'purge_old_claim_events', 'populate_exam_result_items',
  ]
  for (const fn of functions) {
    assert.throws(() => assertReadOnlySql(wrap(`SELECT public.${fn} ();`)), /business function/, fn)
  }
  assert.equal(assertReadOnlySql(wrap(
    "SELECT pg_catalog.to_regprocedure('public.record_pet_death(uuid,uuid,uuid,date,text,text)') IS NOT NULL;",
  )), true)
  assert.throws(
    () => assertReadOnlySql(wrap("SELECT query_to_xml('SELECT private.recover_expired_laudo_claims()', false, true, '');")),
    /business function/,
  )
})

test('audit SQL verifier only accepts SET LOCAL statement_timeout and lock_timeout', () => {
  assert.equal(assertReadOnlySql(wrap("SET LOCAL statement_timeout = '15s';\nSET LOCAL lock_timeout = '3s';\nSELECT 1;")), true)
  for (const statement of [
    "SET statement_timeout = '15s';",
    "SET LOCAL role = 'authenticated';",
    "SET search_path = 'public';",
    'SET SESSION AUTHORIZATION DEFAULT;',
    "SET LOCAL statement_timeout = 0;",
  ]) {
    assert.throws(() => assertReadOnlySql(wrap(statement)), /SET/, statement)
  }
})

test('audit SQL verifier rejects dollar quoting and escape strings', () => {
  assert.throws(() => assertReadOnlySql(wrap('SELECT $x$ text $x$;')), /dollar/)
  assert.throws(() => assertReadOnlySql(wrap("SELECT E'\\'';")))
})

test('query_to_xml dynamic SQL must be literal SELECT branches without semicolons', () => {
  assert.equal(assertReadOnlySql(wrap(
    "SELECT query_to_xml(CASE WHEN true THEN 'SELECT count(*) AS n' || ' FROM public.profiles WHERE role = ''vet''' ELSE 'SELECT NULL::bigint AS n' END, false, true, '');",
  )), true)
  assert.throws(() => assertReadOnlySql(wrap("SELECT query_to_xml('WITH x AS (SELECT 1) SELECT 1', false, true, '');")), /SELECT/)
  assert.throws(() => assertReadOnlySql(wrap("SELECT query_to_xml('SELECT 1; SELECT 2', false, true, '');")), /;/)
  assert.throws(() => assertReadOnlySql(wrap("SELECT query_to_xml(c.q, false, true, '') FROM c;")), /string literal/)
  assert.throws(() => assertReadOnlySql(wrap("SELECT query_to_xml('SELECT 1 FROM t FOR UPDATE', false, true, '');")), /dynamic SQL/)
  assert.throws(() => assertReadOnlySql(wrap("SELECT query_to_xml('SELECT 1' || format('x'), false, true, '');")))
})

test('every query_to_xml literal in committed audit SQL starts with SELECT', () => {
  for (const file of auditSqlFiles()) {
    const scan = scanSql(readFileSync(resolve(auditSqlDirectory, file), 'utf8'))
    const call = /\bquery_to_xml\s*\(/gi
    let match: RegExpExecArray | null
    while ((match = call.exec(scan.stripped)) !== null) {
      const open = match.index + match[0].length - 1
      // End of the first argument: next comma at parenthesis depth 1.
      let depth = 0
      let end = open
      for (; end < scan.stripped.length; end += 1) {
        const c = scan.stripped[end]
        if (c === '(') depth += 1
        else if (c === ')') depth -= 1
        if ((c === ',' && depth === 1) || depth === 0) break
      }
      const branchLiterals = scan.literals.filter((literal) => {
        if (literal.strippedStart <= open || literal.strippedStart >= end) return false
        const before = scan.stripped.slice(open, literal.strippedStart).trimEnd()
        return before === '(' || /\b(?:then|else)$/i.test(before)
      })
      assert.ok(branchLiterals.length > 0, `${file}: query_to_xml without literal branch`)
      for (const literal of branchLiterals) {
        assert.match(literal.value, /^SELECT /, `${file}: ${literal.value.slice(0, 40)}`)
      }
    }
    assert.equal(findForbiddenDynamicSql(scan), null, file)
  }
})

test('every "Run selected" block is a single safe WITH/SELECT statement', () => {
  let blocks = 0
  for (const file of auditSqlFiles()) {
    const source = readFileSync(resolve(auditSqlDirectory, file), 'utf8')
    const block = extractEditorSelection(source)
    if (block === null) continue
    blocks += 1
    assert.equal(assertEditorSelectionSafe(block, file), true)
    const body = scanSql(block).stripped.trim()
    assert.match(body, /^(?:WITH|SELECT)\b/i, file)
    assert.ok((body.match(/;/g) ?? []).length <= 1, `${file}: more than one statement`)
  }
  assert.ok(blocks >= 5, 'expected selection markers in 02, 04, 06, 07 and 08')

  assert.throws(() => assertEditorSelectionSafe("SET LOCAL statement_timeout = '15s'; SELECT 1;"), /WITH or SELECT|SET/)
  assert.throws(() => assertEditorSelectionSafe('SELECT 1; SELECT 2;'), /single statement/)
  assert.throws(() => assertEditorSelectionSafe('SELECT nextval(1);'), /side effects/)
  assert.throws(() => assertEditorSelectionSafe('SELECT public.record_pet_death(NULL);'), /business function/)
  assert.throws(() => assertEditorSelectionSafe('BEGIN; SELECT 1;'), /WITH or SELECT/)
  assert.throws(() => extractEditorSelection('-- >>> SELECIONE DAQUI\nSELECT 1;'), /end marker/)
})

test('staging release summary blocks missing Data API grants', () => {
  const summary = readFileSync(
    resolve(import.meta.dirname, '../../scripts/staging-audit/sql/04-release-blocker-summary.sql'),
    'utf8',
  )

  assert.match(summary, /SEC-011-authenticated-data-api-grants/)
  assert.match(summary, /SEC-012-service-role-data-api-grants/)
  assert.match(summary, /grantee = 'authenticated'/)
  assert.match(summary, /grantee = 'service_role'/)
  assert.match(summary, /privilege_type IN \('SELECT', 'UPDATE'\)/)
  assert.match(summary, /vetdorim-release-gate-v1/)
  assert.doesNotMatch(summary, /has_function_privilege\('PUBLIC'/)
})

test('staging release gate parser fails closed on false or malformed contracts', () => {
  const failed = parseStagingReleaseGateOutput(JSON.stringify({
    contract: 'vetdorim-release-gate-v1',
    passed: false,
    checks: [{
      checkId: 'SEC-001',
      severity: 'P0',
      passed: false,
      expectation: 'tenant isolation must exist',
    }],
  }))

  assert.equal(failed.passed, false)
  assert.throws(() => parseStagingReleaseGateOutput('{}'))
  assert.throws(() => parseStagingReleaseGateOutput(JSON.stringify({
    contract: 'vetdorim-release-gate-v1',
    passed: true,
    checks: [{}],
  })))
})

test('staging connection contract rejects production, mismatches and weak confirmation', () => {
  const projectRef = 'abcdefghijklmnopqrst'
  const supabaseUrl = `https://${projectRef}.supabase.co`
  const valid = {
    projectRef,
    supabaseUrl,
    environment: 'staging',
    confirmation: `CONFIRM_STAGING_READ_ONLY:${projectRef}`,
    dbHost: `db.${projectRef}.supabase.co`,
    dbUser: 'postgres',
    dbName: 'postgres',
    dbPort: '5432',
  }

  assert.deepEqual(assertStagingAuditConnection(valid), {
    projectRef,
    dbHost: valid.dbHost,
    dbUser: 'postgres',
    dbName: 'postgres',
    dbPort: '5432',
  })
  assert.throws(() => assertStagingAuditConnection({ ...valid, environment: 'production' }))
  assert.throws(() => assertStagingAuditConnection({ ...valid, confirmation: '' }))
  assert.throws(() => assertStagingAuditConnection({ ...valid, dbHost: 'db.other.supabase.co' }))

  assert.doesNotThrow(() => assertStagingAuditConnection({
    ...valid,
    dbHost: 'aws-0-sa-east-1.pooler.supabase.com',
    dbUser: `postgres.${projectRef}`,
    dbPort: '6543',
  }))
})

test('staging audit diagnostics mask credentials and personal e-mail', () => {
  const output = redactAuditDiagnostic(
    'password=super-secret-value owner=tutor@example.test',
    ['super-secret-value'],
  )
  assert.doesNotMatch(output, /super-secret-value|tutor@example\.test/)
  assert.match(output, /\[REDACTED\]/)
  assert.match(output, /\[REDACTED_EMAIL\]/)
})

test('staging audit runner keeps credentials out of process arguments and defaults read-only', () => {
  const source = readFileSync(
    resolve(import.meta.dirname, '../../scripts/staging-audit.mjs'),
    'utf8',
  )
  const envExample = readFileSync(
    resolve(import.meta.dirname, '../../.env.example'),
    'utf8',
  )

  assert.match(source, /PGPASSWORD: password/)
  assert.match(source, /default_transaction_read_only=on/)
  assert.match(source, /if \(!runRemote\)/)
  assert.doesNotMatch(source, /['"]--password['"]/)
  assert.match(envExample, /STAGING_AUDIT_CONFIRMATION=/)
  assert.match(envExample, /SUPABASE_DB_HOST=/)
})
