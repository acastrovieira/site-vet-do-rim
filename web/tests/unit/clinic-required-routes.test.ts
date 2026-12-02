import assert from 'node:assert/strict'
import test from 'node:test'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '../../src/types/database.ts'
import { authorizeClinicalRoute } from '../../src/lib/server-authorization.ts'
import {
  resetSecurityTelemetryForTests,
  setSecurityEventSinkForTests,
} from '../../src/lib/security-telemetry.ts'
import { clinicTables, createFakeSupabase, SYNTHETIC } from './support/fake-supabase.ts'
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
