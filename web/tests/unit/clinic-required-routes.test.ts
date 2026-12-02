import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import test from 'node:test'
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
// classificada aqui; rota nova sem classificação reprova.
// ---------------------------------------------------------------------------

type RouteClass =
  | { kind: 'clinical'; mutation: boolean }
  | { kind: 'cron'; why: string }
  | { kind: 'health'; why: string }
  | { kind: 'clinic-selection'; why: string }
  | { kind: 'auth'; why: string }

const ROUTE_INVENTORY: Record<string, RouteClass> = {
  'api/lab/export/route.ts': { kind: 'clinical', mutation: false },
  'api/lab/pacientes/[petId]/exames-manuais/route.ts': { kind: 'clinical', mutation: true },
  'api/laudos/[id]/abandon/route.ts': { kind: 'clinical', mutation: true },
  'api/laudos/[id]/results-local/route.ts': { kind: 'clinical', mutation: true },
  'api/laudos/[id]/review/reject/route.ts': { kind: 'clinical', mutation: true },
  'api/laudos/[id]/review/route.ts': { kind: 'clinical', mutation: true },
  'api/laudos/[id]/status/route.ts': { kind: 'clinical', mutation: false },
  'api/laudos/reserve/route.ts': { kind: 'clinical', mutation: true },
  'api/pets/[id]/obito/route.ts': { kind: 'clinical', mutation: true },
  'api/pets/[id]/route.ts': { kind: 'clinical', mutation: true },
  'api/pets/route.ts': { kind: 'clinical', mutation: true },
  'api/tutores/[id]/route.ts': { kind: 'clinical', mutation: true },
  'api/tutores/route.ts': { kind: 'clinical', mutation: true },
  'api/cron/cleanup-storage/route.ts': { kind: 'cron', why: 'agendada pela Vercel; exige CRON_SECRET (invariante 4)' },
  'api/cron/keep-alive/route.ts': { kind: 'cron', why: 'agendada; exige CRON_SECRET' },
  'api/cron/purge-claim-events/route.ts': { kind: 'cron', why: 'agendada; exige CRON_SECRET' },
  'api/cron/recover-laudo-claims/route.ts': { kind: 'cron', why: 'agendada; exige CRON_SECRET' },
  'api/health/route.ts': { kind: 'health', why: 'liveness pública sem dado clínico' },
  'api/health/readiness/route.ts': { kind: 'health', why: 'readiness sem dado clínico' },
  'api/health/security/route.ts': { kind: 'health', why: 'snapshot agregado de telemetria, sem PII' },
  'api/lab/active-clinic/route.ts': {
    kind: 'clinic-selection',
    why: 'escolhe a clínica ativa; valida a membership pedida, não pode exigir uma clínica já ativa',
  },
  'auth/callback/route.ts': { kind: 'auth', why: 'callback PKCE do Supabase Auth, sem sessão prévia' },
  'auth/confirmar/verificar/route.ts': { kind: 'auth', why: 'POST do link de e-mail, sem sessão prévia' },
  'auth/redefinir-senha/concluir/route.ts': { kind: 'auth', why: 'troca de senha da própria conta, sem dado clínico' },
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

test('AC12: toda route.ts de src/app está classificada no inventário (rota nova reprova)', () => {
  assert.ok(discoveredRoutes.length >= 24, 'inventário vazio ou varredura quebrada')
  const unclassified = discoveredRoutes.filter((path) => !Object.hasOwn(ROUTE_INVENTORY, path))
  assert.deepEqual(unclassified, [], `rotas sem classificação: ${unclassified.join(', ')}`)
  const stale = Object.keys(ROUTE_INVENTORY).filter((path) => !discoveredRoutes.includes(path))
  assert.deepEqual(stale, [], `inventário cita rota inexistente: ${stale.join(', ')}`)
})

test('AC11/AC12: rota clínica usa authorizeClinicalRoute antes de corpo, rate limit, cota e service role', () => {
  for (const [path, classification] of Object.entries(ROUTE_INVENTORY)) {
    if (classification.kind !== 'clinical') continue
    const source = readFileSync(join(appRoot, path), 'utf8')
    const call = `authorizeClinicalRoute(supabase, { mutation: ${classification.mutation} })`
    const helperIndex = source.indexOf(call)
    assert.ok(helperIndex > 0, `${path}: precisa chamar ${call}`)
    assert.doesNotMatch(source, /authorizeClinicAccess\(|authorizeServerRoles\(/, `${path}: helper antigo`)
    assert.doesNotMatch(source, /authorization\.clinicId \?/, `${path}: condicional de clinic_id`)
    assert.doesNotMatch(source, /if \(authorization\.clinicId\)/, `${path}: condicional de clinic_id`)
    assert.doesNotMatch(source, /'CLINIC_REQUIRED'/, `${path}: bloco repetido em vez do helper`)
    assert.match(source, /authorizationFailureJson\(authorization\)/, `${path}: resposta única de falha`)
    for (const later of [
      'consumeClinicalRateLimit(',
      'readJsonObject(',
      'request.json(',
      'request.formData(',
      'createServiceClient()',
      '.rpc(',
    ]) {
      const index = source.indexOf(later)
      if (index !== -1) assert.ok(index > helperIndex, `${path}: ${later} antes do helper`)
    }
  }
})

test('AC12: rotas não clínicas mantêm o controle da sua classe', () => {
  for (const [path, classification] of Object.entries(ROUTE_INVENTORY)) {
    const source = readFileSync(join(appRoot, path), 'utf8')
    if (classification.kind === 'cron') {
      assert.match(source, /process\.env\.CRON_SECRET/, `${path}: cron sem CRON_SECRET`)
      assert.match(
        source,
        /authorizeCronRequest\(|hasValidBearerSecret\(/,
        `${path}: cron sem comparação do segredo`,
      )
    }
    if (classification.kind !== 'clinical') {
      assert.ok(classification.why.length > 10, `${path}: justificativa obrigatória`)
      assert.doesNotMatch(source, /\.from\('(tutores|pets|laudos_pdf|triagens|follow_ups)'\)/, `${path}: dado clínico fora de rota clínica`)
    }
  }
})
