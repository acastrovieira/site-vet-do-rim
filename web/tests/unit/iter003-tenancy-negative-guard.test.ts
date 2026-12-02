import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

// ITER-003 AC2: o teste negativo Vet A x Vet B (pgTAP) nao pode sumir nem
// esvaziar em silencio. O CI descobre todo arquivo de supabase/tests/
// (`supabase test db --local`); esta guarda falha se o arquivo for removido,
// perder o plan( fixo, deixar de trocar de papel de banco ou deixar de citar
// as tabelas e os casos da matriz (docs/security/ITER-003-threat-model.md §3).

const repoRoot = resolve(import.meta.dirname, '../..', '..')
const negativeTestPath = resolve(repoRoot, 'supabase/tests/tenancy_negative_test.sql')

const MATRIX_TABLES = [
  'tutores',
  'pets',
  'triagens',
  'follow_ups',
  'colaboradores',
  'laudos_pdf',
  'exam_result_items',
  'clinic_memberships',
  'clinics',
  'storage.objects',
]

function readNegativeTest(): string {
  assert.ok(existsSync(negativeTestPath), 'supabase/tests/tenancy_negative_test.sql precisa existir (AC1/AC2)')
  return readFileSync(negativeTestPath, 'utf8')
}

test('ITER-003 AC2: teste negativo Vet A x Vet B existe e declara plan( fixo', () => {
  const sql = readNegativeTest()
  const plan = /SELECT plan\((\d+)\);/.exec(sql)
  assert.ok(plan, 'o arquivo declara SELECT plan(N);')
  // Piso: a matriz tem ~90 asserções; um plano muito menor indica esvaziamento.
  assert.ok(Number(plan[1]) >= 80, `plan(${plan?.[1]}) abaixo do piso da matriz`)
  assert.match(sql, /^BEGIN;/m)
  assert.match(sql, /^ROLLBACK;/m)
  assert.match(sql, /SELECT \* FROM finish\(\);/)
})

test('ITER-003 AC2: o teste troca de papel de banco de verdade (authenticated e anon)', () => {
  const sql = readNegativeTest()
  assert.match(sql, /SET LOCAL ROLE authenticated;/)
  assert.match(sql, /SET LOCAL ROLE anon;/)
  assert.match(sql, /SET LOCAL ROLE service_role;/)
  assert.match(sql, /request\.jwt\.claims/)
  // Personas da matriz: Vet A, Vet B, recepcao, sem membership, inativa, suspensa.
  for (const persona of ['VA', 'VB', 'RA', 'SM', 'MI', 'CS', 'anon']) {
    assert.ok(sql.includes(persona), `persona ${persona} citada`)
  }
})

test('ITER-003 AC2: o teste cita todas as tabelas da matriz e os casos (a)-(h)', () => {
  const sql = readNegativeTest()
  for (const table of MATRIX_TABLES) {
    assert.ok(sql.includes(table), `tabela da matriz citada: ${table}`)
  }
  for (const item of ['AC1(a)', 'AC1(b)', 'AC1(c)', 'AC1(d)', 'AC1(e)', 'AC1(f)', 'AC1(g)', 'AC1(h)', 'AC10(c)']) {
    assert.ok(sql.includes(item), `caso da matriz citado: ${item}`)
  }
  for (const rpc of ['claim_laudo_ia', 'confirm_laudo_ia_review', 'create_tutor', 'reserve_laudo_upload']) {
    assert.ok(sql.includes(rpc), `RPC exercitada: ${rpc}`)
  }
  // Controle positivo para nao passar vazio.
  assert.match(sql, /controle positivo de ESCRITA/)
  assert.match(sql, /lives_ok\(/)
  assert.match(sql, /throws_ok\(/)
})

test('ITER-003 AC3: o teste novo nao usa nomes da cadeia superada (.staged)', () => {
  const sql = readNegativeTest()
  for (const superseded of [
    'private.enforce_tenant_row(',
    'private.assert_active_clinic_has_admin',
    'storage_laudos_select_exact_record',
    'storage_laudos_insert_exact_record',
  ]) {
    assert.ok(!sql.includes(superseded), `nome superado ausente: ${superseded}`)
  }
})

test('ITER-003: testes pgTAP irmaos da Onda 1 existem', () => {
  for (const file of [
    'storage_policy_allowlist_test.sql',
    'active_clinic_admin_test.sql',
    'direct_write_closure_test.sql',
    'anonymous_rate_limit_test.sql',
  ]) {
    const path = resolve(repoRoot, 'supabase/tests', file)
    assert.ok(existsSync(path), `supabase/tests/${file} existe`)
    assert.match(readFileSync(path, 'utf8'), /SELECT plan\(\d+\);/, `${file} declara plan(`)
  }
  // AC5: o teste da trigger forca a checagem adiada.
  const trigger = readFileSync(resolve(repoRoot, 'supabase/tests/active_clinic_admin_test.sql'), 'utf8')
  assert.match(trigger, /SET CONSTRAINTS public\.ctrg_clinics_active_requires_admin, public\.ctrg_memberships_keep_active_admin IMMEDIATE/)
})
