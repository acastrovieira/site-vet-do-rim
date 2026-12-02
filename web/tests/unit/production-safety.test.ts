import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import test from 'node:test'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '../../src/types/database.ts'
import {
  calcularTFG,
  getProteinuriaSubstage,
  getStageByCreatinine,
  getStageBySdma,
} from '../../src/lib/tfg-calculator.ts'
import { gradeAKI } from '../../src/lib/aki-grading.ts'
import { exportarCSV, type RegistroPeso } from '../../src/lib/peso-controller.ts'
import {
  assertDeletedIds,
  assertNoRows,
  assertRemovedCount,
  assertRows,
  assertValidCleanupRunId,
  deleteAuthUsersAndVerify,
  matchesExactE2EUser,
  runCleanupSteps,
  verifyAuthUsersAbsent,
} from '../../scripts/lib/e2e-cleanup-match.mjs'
import { assertLocalSupabaseTarget, assertSupabaseTarget } from '../../scripts/lib/supabase-target.mjs'
import {
  isRoleAuthorized,
  isRoleAuthorizedForRedirect,
  requiresAuthentication,
  safeInternalRedirectPath,
} from '../../src/lib/route-authorization.ts'
import { assertServerQuerySucceeded } from '../../src/lib/server-query-safety.ts'
import {
  getBoundedTimeoutMs,
  getReadinessChecks,
  hasValidBearerSecret,
  isConfiguredSupabasePublicKey,
  isConfiguredSupabaseUrl,
  isReady,
  parseHttpsHealthUrl,
} from '../../src/lib/operational-health.ts'
import {
  getRemoteReadinessTimeoutMs,
  parseRemoteReadinessArgs,
  safeEnvSourceLabel,
} from '../../scripts/lib/readiness-safety.mjs'
import { authorizeServerRoles } from '../../src/lib/server-authorization.ts'
import { getPostBySlug } from '../../src/lib/blog.ts'
import {
  detectTrend,
  resolveLaudoChronology,
  sortLaudosChronologically,
  transformLaudosToEvolution,
  type ResultadoIA,
} from '../../src/lib/lab/transform-laudo-data.ts'
import {
  resolveReferenceSpecies,
} from '../../src/lib/lab/reference-values.ts'
import {
  expiredRecoveryCookieOptions,
  isRecoveryCompletionPayload,
  isRecoveryDestination,
  isVerifiedRecoveryExchange,
  recoveryCookieOptions,
} from '../../src/lib/auth-recovery.ts'

test('IRIS 2026 uses species-specific creatinine boundaries', () => {
  assert.equal(getStageByCreatinine(1.39, 'cao'), 1)
  assert.equal(getStageByCreatinine(1.4, 'cao'), 2)
  assert.equal(getStageByCreatinine(2.8, 'cao'), 2)
  assert.equal(getStageByCreatinine(2.81, 'cao'), 3)
  assert.equal(getStageByCreatinine(5, 'cao'), 3)
  assert.equal(getStageByCreatinine(5.01, 'cao'), 4)

  assert.equal(getStageByCreatinine(1.59, 'gato'), 1)
  assert.equal(getStageByCreatinine(1.6, 'gato'), 2)
})

test('IRIS 2026 uses species-specific SDMA and UPC boundaries', () => {
  assert.equal(getStageBySdma(25, 'gato'), 2)
  assert.equal(getStageBySdma(26, 'gato'), 3)
  assert.equal(getStageBySdma(38, 'gato'), 3)
  assert.equal(getStageBySdma(39, 'gato'), 4)
  assert.equal(getStageBySdma(35, 'cao'), 2)
  assert.equal(getStageBySdma(36, 'cao'), 3)
  assert.equal(getStageBySdma(54, 'cao'), 3)
  assert.equal(getStageBySdma(55, 'cao'), 4)

  assert.equal(getProteinuriaSubstage(0.4, 'gato'), 'borderline')
  assert.equal(getProteinuriaSubstage(0.41, 'gato'), 'proteinurico')
  assert.equal(getProteinuriaSubstage(0.5, 'cao'), 'borderline')
  assert.equal(getProteinuriaSubstage(0.51, 'cao'), 'proteinurico')
})

test('legacy calculator returns IRIS staging without inventing a GFR value', () => {
  const result = calcularTFG({
    species: 'gato',
    creatininaMgDl: 2.4,
    sdmaMcgDl: 26,
  })
  assert.equal(result.stage, 3)
  assert.equal('tfgEstimadaMin' in result, false)
  assert.equal('tfgEstimadaMax' in result, false)
})

test('AKI urine output is a subgrade and never upgrades creatinine grade', () => {
  const result = gradeAKI({
    creatinineMgDl: 2,
    urineOutputStatus: 'oliguria',
    hasClinicalEvidence: true,
  })
  assert.deepEqual(result, { grade: 2, urineSubgrade: 'O', deltaMgDl: undefined })
})

test('AKI requires evidence and respects the official reported ranges', () => {
  assert.equal(gradeAKI({
    creatinineMgDl: 1.5,
    urineOutputStatus: 'normal',
    hasClinicalEvidence: false,
  }), null)

  assert.equal(gradeAKI({
    creatinineMgDl: 1.6,
    urineOutputStatus: 'normal',
    hasClinicalEvidence: true,
  }), null)

  assert.equal(gradeAKI({
    creatinineMgDl: 1.7,
    urineOutputStatus: 'normal',
    hasClinicalEvidence: true,
  })?.grade, 2)

  assert.equal(gradeAKI({
    creatinineMgDl: 1.29,
    previousCreatinineMgDl: 1,
    intervalHours: 48,
    urineOutputStatus: 'nao_avaliado',
    hasClinicalEvidence: false,
  }), null)

  // ITER-001/D2 (2026-12-01): o critério passou de "> 0,3" para "≥ 0,3".
  // Golden cases completos em aki-delta-golden.test.ts.
  assert.equal(gradeAKI({
    creatinineMgDl: 1.3,
    previousCreatinineMgDl: 1,
    intervalHours: 48,
    urineOutputStatus: 'nao_avaliado',
    hasClinicalEvidence: false,
  })?.grade, 1)

  assert.equal(gradeAKI({
    creatinineMgDl: 1.31,
    previousCreatinineMgDl: 1,
    intervalHours: 48,
    urineOutputStatus: 'nao_avaliado',
    hasClinicalEvidence: false,
  })?.grade, 1)
})

test('E2E cleanup only accepts a suite-specific exact identity', () => {
  assert.equal(
    matchesExactE2EUser(
      'e2e-vet-labcrud-20260716123045@example.test',
      'labcrud-20260716123045',
      'labcrud',
    ),
    true,
  )
  assert.equal(
    matchesExactE2EUser(
      'real-labcrud-20260716123045@example.test',
      'labcrud-20260716123045',
      'labcrud',
    ),
    false,
  )
  assert.throws(() => assertValidCleanupRunId('123', 'labcrud'))
  assert.throws(() => assertValidCleanupRunId('uploadia-20260716123045', 'labcrud'))
})

test('E2E cleanup verifies deletions and detects residues', () => {
  assert.doesNotThrow(() => assertDeletedIds('pets', ['pet-2', 'pet-1'], [
    { id: 'pet-1' },
    { id: 'pet-2' },
  ]))
  assert.throws(() => assertDeletedIds('pets', ['pet-1', 'pet-2'], [{ id: 'pet-1' }]))
  assert.doesNotThrow(() => assertRemovedCount('storage', 2, [{ name: 'a' }, { name: 'b' }]))
  assert.throws(() => assertRemovedCount('storage', 2, [{ name: 'a' }]))
  assert.doesNotThrow(() => assertNoRows('pets', []))
  assert.throws(() => assertNoRows('pets', [{ id: 'residue' }]))
  assert.throws(() => assertRows('pets', null))
})

test('E2E cleanup runs every step and propagates cleanup failures', async () => {
  const calls: string[] = []

  await assert.rejects(
    runCleanupSteps([
      ['first', async () => {
        calls.push('first')
        throw new Error('remote cleanup failed')
      }],
      ['second', () => {
        calls.push('second')
      }],
    ]),
    /Cleanup step "first" failed: remote cleanup failed/,
  )
  assert.deepEqual(calls, ['first', 'second'])

  const primaryError = new Error('Playwright failed')
  await assert.rejects(
    runCleanupSteps([
      ['cleanup', () => {
        throw new Error('residue found')
      }],
    ], { primaryError }),
    (error: unknown) => {
      assert.ok(error instanceof AggregateError)
      assert.equal(error.errors[0], primaryError)
      assert.match(error.errors[1].message, /Cleanup step "cleanup" failed/)
      return true
    },
  )
})

test('Auth E2E cleanup attempts every deletion and aggregates sanitized failures', async () => {
  const users = [
    { id: 'auth-admin-id', email: 'e2e-admin-20260717123045@example.test', role: 'admin' },
    { id: 'auth-vet-id', email: 'e2e-vet-20260717123045@example.test', role: 'vet' },
    { id: 'auth-tutor-id', email: 'e2e-tutor-20260717123045@example.test', role: 'tutor' },
  ]
  const deleteCalls: string[] = []
  const listCalls: number[] = []
  const privateProviderDetail = 'private provider detail for secret@example.test'
  const authAdmin = {
    deleteUser: async (id: string) => {
      deleteCalls.push(id)
      return id === 'auth-vet-id'
        ? { data: null, error: new Error(privateProviderDetail) }
        : { data: null, error: null }
    },
    listUsers: async ({ page }: { page: number; perPage: number }) => {
      listCalls.push(page)
      return {
        data: {
          users: page === 1
            ? [{ id: 'unrelated-id', email: users[1].email }]
            : [],
          nextPage: null,
        },
        error: null,
      }
    },
  }

  await assert.rejects(
    deleteAuthUsersAndVerify(authAdmin, users, {
      isExpectedUser: (user: { email: string }) => user.email.endsWith('@example.test'),
    }),
    (error: unknown) => {
      assert.ok(error instanceof AggregateError)
      assert.equal(error.errors.length, 2)
      assert.match(error.errors[0].message, /deleteUser failed for E2E vet/)
      assert.match(error.errors[1].message, /1 matching email/)
      assert.doesNotMatch(String(error), /private provider detail|secret@example\.test/)
      return true
    },
  )

  assert.deepEqual(deleteCalls, users.map((user) => user.id))
  assert.deepEqual(listCalls, [1])
})

test('Auth E2E cleanup verifies every page by both user ID and email', async () => {
  const users = [
    { id: 'expected-id', email: 'e2e-admin-20260717123045@example.test', role: 'admin' },
  ]
  const pages: number[] = []
  const authAdmin = {
    listUsers: async ({ page }: { page: number; perPage: number }) => {
      pages.push(page)
      return page === 1
        ? {
            data: {
              users: [{ id: 'unrelated-id', email: 'other@example.test' }],
              nextPage: 2,
            },
            error: null,
          }
        : {
            data: {
              users: [{ id: users[0].id, email: 'replacement@example.test' }],
              nextPage: null,
            },
            error: null,
          }
    },
  }

  await assert.rejects(
    verifyAuthUsersAbsent(authAdmin, users),
    /1 matching ID\(s\) and 0 matching email\(s\)/,
  )
  assert.deepEqual(pages, [1, 2])
})

test('CSV export escapes quotes, newlines and spreadsheet formulas', () => {
  const row: RegistroPeso = {
    id: 'test',
    nomePaciente: '=HYPERLINK("https://invalid.test")',
    especie: 'cao',
    pesoKg: 10,
    ecc: 5,
    data: '2026-07-16',
    observacoes: 'linha 1\n"linha 2"',
    criadoEm: 0,
  }
  const csv = exportarCSV([row])
  assert.match(csv, /"'=HYPERLINK\(""https:\/\/invalid\.test""\)"/)
  assert.match(csv, /"linha 1 ""linha 2"""/)
})

test('remote mutation scripts require an explicit matching staging target', () => {
  const projectRef = 'abcdefghijklmnopqrst'
  const supabaseUrl = `https://${projectRef}.supabase.co`

  assert.deepEqual(assertSupabaseTarget({
    projectRef,
    supabaseUrl,
    environment: 'staging',
    mutationConfirmation: `CONFIRM_STAGING_MUTATION:${projectRef}`,
    requireMutationConfirmation: true,
  }), { projectRef, supabaseUrl })

  assert.throws(() => assertSupabaseTarget({
    projectRef,
    supabaseUrl: 'https://different-project.supabase.co',
  }))
  assert.throws(() => assertSupabaseTarget({
    projectRef,
    supabaseUrl,
    environment: 'production',
    mutationConfirmation: `CONFIRM_STAGING_MUTATION:${projectRef}`,
    requireMutationConfirmation: true,
  }))
  assert.throws(() => assertSupabaseTarget({
    projectRef,
    supabaseUrl,
    environment: 'staging',
    requireMutationConfirmation: true,
  }))
})

test('local Supabase E2E target accepts only an explicit loopback HTTP port', () => {
  assert.deepEqual(assertLocalSupabaseTarget('http://127.0.0.1:55321/'), {
    supabaseUrl: 'http://127.0.0.1:55321',
  })
  assert.deepEqual(assertLocalSupabaseTarget('http://localhost:55321/'), {
    supabaseUrl: 'http://localhost:55321',
  })
  assert.throws(() => assertLocalSupabaseTarget('https://abcdefghijklmnopqrst.supabase.co'))
  assert.throws(() => assertLocalSupabaseTarget('http://192.168.1.10:55321'))
  assert.throws(() => assertLocalSupabaseTarget('http://localhost'))
})

test('protected route authorization is exact and fails closed by role', () => {
  assert.equal(requiresAuthentication('/lab'), true)
  assert.equal(requiresAuthentication('/lab/pacientes'), true)
  assert.equal(requiresAuthentication('/laboratorio'), false)

  assert.equal(isRoleAuthorized('/admin', 'admin'), true)
  assert.equal(isRoleAuthorized('/admin', 'vet'), false)
  assert.equal(isRoleAuthorized('/lab', 'tutor'), false)
  assert.equal(isRoleAuthorized('/lab', null), false)
  assert.equal(isRoleAuthorized('/portal', 'tutor'), true)
  assert.equal(isRoleAuthorized('/portal', 'admin'), false)
})

test('post-auth redirects accept only normalized same-origin paths', () => {
  assert.equal(safeInternalRedirectPath('/lab/pacientes?tab=recentes'), '/lab/pacientes?tab=recentes')
  assert.equal(safeInternalRedirectPath('//evil.example/path'), '')
  assert.equal(safeInternalRedirectPath('/\\evil.example/path'), '')
  assert.equal(safeInternalRedirectPath('/%2f%2fevil.example/path'), '')
  assert.equal(safeInternalRedirectPath('/%5cevil.example/path'), '')
  assert.equal(safeInternalRedirectPath('https://evil.example/path'), '')
  assert.equal(safeInternalRedirectPath('/auth/callback?code=loop'), '')
  assert.equal(safeInternalRedirectPath('/auth/redefinir-senha'), '')
  assert.equal(safeInternalRedirectPath('/auth/login'), '')
  assert.equal(safeInternalRedirectPath('/lab#fragment'), '')
  assert.equal(isRoleAuthorizedForRedirect('/lab?tab=recentes', 'tutor'), false)
  assert.equal(isRoleAuthorizedForRedirect('/lab?tab=recentes', 'vet'), true)
  assert.equal(isRoleAuthorizedForRedirect('/portal?tab=perfil', 'tutor'), true)
})

test('recovery authorization accepts only the SDK recovery type and hardens its marker', () => {
  assert.equal(isVerifiedRecoveryExchange('recovery'), true)
  assert.equal(isVerifiedRecoveryExchange(null), false)
  assert.equal(isVerifiedRecoveryExchange('signup'), false)
  assert.equal(isVerifiedRecoveryExchange({ type: 'recovery' }), false)

  assert.deepEqual(recoveryCookieOptions(true), {
    httpOnly: true,
    sameSite: 'strict',
    secure: true,
    path: '/auth/redefinir-senha',
    maxAge: 600,
  })
  assert.equal(recoveryCookieOptions(false).secure, false)
  assert.deepEqual(expiredRecoveryCookieOptions(true), {
    ...recoveryCookieOptions(true),
    maxAge: 0,
  })

  assert.equal(isRecoveryDestination('/lab'), true)
  assert.equal(isRecoveryDestination('/portal'), true)
  assert.equal(isRecoveryDestination('/admin'), false)
  assert.equal(isRecoveryDestination('//example.com'), false)
  assert.equal(isRecoveryCompletionPayload({ ok: true, redirectTo: '/lab' }), true)
  assert.equal(isRecoveryCompletionPayload({ ok: true, redirectTo: '/portal' }), true)
  assert.equal(isRecoveryCompletionPayload({ ok: false, redirectTo: '/lab' }), false)
  assert.equal(isRecoveryCompletionPayload({ ok: true, redirectTo: '/auth/login' }), false)
  assert.equal(isRecoveryCompletionPayload(null), false)
})

test('clinical API authorization uses the persisted profile role and fails closed', async () => {
  const fakeClient = (
    userId: string | null,
    profile: { role: string } | null,
    profileError: unknown = null,
  ) => ({
    auth: {
      getUser: async () => ({
        data: { user: userId ? { id: userId } : null },
        error: null,
      }),
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: profile, error: profileError }),
        }),
      }),
    }),
  }) as unknown as SupabaseClient<Database>

  assert.deepEqual(
    await authorizeServerRoles(fakeClient(null, null), ['vet', 'admin']),
    { ok: false, code: 'UNAUTHENTICATED', status: 401 },
  )
  assert.deepEqual(
    await authorizeServerRoles(fakeClient('user-1', { role: 'tutor' }), ['vet', 'admin']),
    { ok: false, code: 'FORBIDDEN', status: 403 },
  )
  assert.deepEqual(
    await authorizeServerRoles(fakeClient('user-1', { role: 'vet' }), ['vet', 'admin']),
    { ok: true, role: 'vet', userId: 'user-1' },
  )
  assert.deepEqual(
    await authorizeServerRoles(fakeClient('user-1', null, new Error('private detail')), ['vet']),
    { ok: false, code: 'AUTHORIZATION_UNAVAILABLE', status: 503 },
  )
})

test('blog lookup rejects traversal and does not echo an unsafe slug', () => {
  const unsafeSlug = '..\\..\\private-secret'
  assert.throws(
    () => getPostBySlug(unsafeSlug),
    (error: unknown) => {
      assert.ok(error instanceof Error)
      assert.doesNotMatch(error.message, /private-secret|\.\./)
      return true
    },
  )
})

test('lab evolution ignores malformed AI sections and treats equal zeroes as stable', () => {
  const malformedResult = {
    bioquimica: { creatinina: '2.4' },
    data_coleta: '2026-07-17',
  } as unknown as ResultadoIA

  assert.doesNotThrow(() => transformLaudosToEvolution([{
    id: 'laudo-1',
    created_at: '2026-07-17T12:00:00.000Z',
    resultado_ia: malformedResult,
    status: 'concluido',
    nome_arquivo: 'laudo.pdf',
  }], 'canino'))
  assert.deepEqual(transformLaudosToEvolution([{
    id: 'laudo-1',
    created_at: '2026-07-17T12:00:00.000Z',
    resultado_ia: malformedResult,
    status: 'concluido',
    nome_arquivo: 'laudo.pdf',
  }], 'canino'), [])
  assert.equal(detectTrend([{ value: 0 }, { value: 0 }]), 'estavel')
})

test('lab evolution orders by valid collection date and labels legacy fallback', () => {
  const laudos = [
    {
      id: 'uploaded-late',
      created_at: '2026-07-20T12:00:00.000Z',
      resultado_ia: {
        bioquimica: { creatinina: 1.1 },
        data_coleta: '2026-07-01',
        data_resultado: null,
        laboratorio: null,
      } as ResultadoIA,
      status: 'concluido',
      nome_arquivo: 'early.pdf',
    },
    {
      id: 'uploaded-first',
      created_at: '2026-07-11T12:00:00.000Z',
      resultado_ia: {
        bioquimica: { creatinina: 2.2 },
        data_coleta: '2026-07-10',
        data_resultado: null,
        laboratorio: null,
      } as ResultadoIA,
      status: 'concluido',
      nome_arquivo: 'later.pdf',
    },
  ]

  assert.deepEqual(
    sortLaudosChronologically(laudos).map((laudo) => laudo.id),
    ['uploaded-late', 'uploaded-first'],
  )
  const creatinine = transformLaudosToEvolution(laudos, 'canino')
    .flatMap((group) => group.rows)
    .find((row) => row.key === 'creatinina')
  assert.deepEqual(
    creatinine?.values.map(({ laudoId, date, value }) => ({ laudoId, date, value })),
    [
      { laudoId: 'uploaded-late', date: '01/07/2026', value: 1.1 },
      { laudoId: 'uploaded-first', date: '10/07/2026', value: 2.2 },
    ],
  )

  const legacy = {
    ...laudos[0],
    id: 'invalid-legacy-date',
    created_at: '2026-01-15T01:00:00.000Z',
    resultado_ia: {
      ...laudos[0].resultado_ia,
      data_coleta: '2026-02-30',
    },
  }
  assert.deepEqual(resolveLaudoChronology(legacy), {
    sortTimestamp: Date.parse(legacy.created_at),
    uploadTimestamp: Date.parse(legacy.created_at),
    displayDate: '14/01/2026',
    source: 'upload',
  })

  const unavailable = {
    ...legacy,
    id: 'unavailable-date',
    created_at: 'not-a-timestamp',
    resultado_ia: {
      ...legacy.resultado_ia,
      data_coleta: null,
    },
  }
  assert.deepEqual(resolveLaudoChronology(unavailable), {
    sortTimestamp: Number.MAX_SAFE_INTEGER,
    uploadTimestamp: Number.MAX_SAFE_INTEGER,
    displayDate: 'Data indisponível',
    source: 'unavailable',
  })

  const sameDate = [
    { ...laudos[0], id: 'tie-b', created_at: '2026-07-20T12:00:00.000Z' },
    { ...laudos[0], id: 'tie-a', created_at: '2026-07-20T12:00:00.000Z' },
  ]
  assert.deepEqual(
    sortLaudosChronologically(sameDate).map((laudo) => laudo.id),
    ['tie-a', 'tie-b'],
  )
})

test('laboratory references never fall back across unsupported species', () => {
  assert.equal(resolveReferenceSpecies('Cão'), 'canino')
  assert.equal(resolveReferenceSpecies('felino'), 'felino')
  assert.equal(resolveReferenceSpecies('equino'), null)
  // ITER-001/D1: getRefForSpecies e as faixas legadas foram removidos.

  const equineResult = {
    bioquimica: { creatinina: 1.2 },
    data_coleta: '2026-07-17',
  } as unknown as ResultadoIA
  assert.doesNotThrow(() => transformLaudosToEvolution([{
    id: 'laudo-equino',
    created_at: '2026-07-17T12:00:00.000Z',
    resultado_ia: equineResult,
    status: 'concluido',
    nome_arquivo: 'laudo-equino.pdf',
  }], 'equino'))
})

test('server query failures expose a stable code without provider details', () => {
  const providerError = {
    message: 'private SQL detail for tutor@example.test',
    details: 'patient-id',
  }

  assert.throws(
    () => assertServerQuerySucceeded(providerError, 'PATIENT_QUERY_FAILED'),
    (error: unknown) => {
      assert.ok(error instanceof Error)
      assert.equal(error.name, 'ServerQueryError')
      assert.equal(error.message, 'PATIENT_QUERY_FAILED')
      assert.doesNotMatch(error.message, /tutor|patient-id|SQL/i)
      return true
    },
  )
  assert.doesNotThrow(() => assertServerQuerySucceeded(null, 'IGNORED'))
})

test('liveness/readiness helpers reject placeholders and malformed configuration', () => {
  const projectRef = 'abcdefghijklmnopqrst'
  const publishableKey = `sb_publishable_${'a'.repeat(24)}`
  const legacyKey = 'eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoiYW5vbiJ9.signature'

  assert.equal(isConfiguredSupabaseUrl(`https://${projectRef}.supabase.co`), true)
  assert.equal(isConfiguredSupabaseUrl('https://PROJECT_REF.supabase.co'), false)
  assert.equal(isConfiguredSupabaseUrl(`http://${projectRef}.supabase.co`), false)
  assert.equal(isConfiguredSupabaseUrl(`https://${projectRef}.supabase.co/path`), false)
  assert.equal(isConfiguredSupabasePublicKey(publishableKey), true)
  assert.equal(isConfiguredSupabasePublicKey(legacyKey), true)
  const serviceRolePayload = Buffer.from(JSON.stringify({ role: 'service_role' }))
    .toString('base64url')
  assert.equal(
    isConfiguredSupabasePublicKey(`eyJhbGciOiJIUzI1NiJ9.${serviceRolePayload}.signature`),
    false,
  )
  assert.equal(isConfiguredSupabasePublicKey('eyJ.invalid.signature'), false)
  assert.equal(isConfiguredSupabasePublicKey('replace-with-key'), false)

  const checks = getReadinessChecks({
    NEXT_PUBLIC_SUPABASE_URL: `https://${projectRef}.supabase.co`,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: publishableKey,
  })
  assert.equal(isReady(checks), true)
  assert.equal(isReady(getReadinessChecks({})), false)
})

test('cron authorization, health target and timeouts fail closed', () => {
  const secret = 'a'.repeat(32)
  assert.equal(hasValidBearerSecret(`Bearer ${secret}`, secret), true)
  assert.equal(hasValidBearerSecret(`Bearer ${secret}x`, secret), false)
  assert.equal(hasValidBearerSecret(`Bearer ${'x'.repeat(5000)}`, secret), false)
  assert.equal(hasValidBearerSecret(`Bearer ${'a'.repeat(16)}`, 'a'.repeat(16)), false)
  assert.equal(hasValidBearerSecret(null, secret), false)

  assert.equal(parseHttpsHealthUrl('https://health.example.test/status'), 'https://health.example.test/status')
  assert.equal(parseHttpsHealthUrl('http://health.example.test/status'), null)
  assert.equal(parseHttpsHealthUrl('https://user:pass@health.example.test/status'), null)
  assert.equal(parseHttpsHealthUrl('https://health.example.test/status#secret'), null)

  assert.equal(getBoundedTimeoutMs('1000'), 1000)
  assert.equal(getBoundedTimeoutMs('10001'), 5000)
  assert.equal(getBoundedTimeoutMs('not-a-number'), 5000)
})

test('remote readiness is local-only unless the explicit flag is present [comportamento]', () => {
  assert.deepEqual(parseRemoteReadinessArgs([]), { allowRemote: false })
  assert.deepEqual(parseRemoteReadinessArgs(['--remote']), { allowRemote: true })
  assert.throws(() => parseRemoteReadinessArgs(['--apply']))
  assert.equal(getRemoteReadinessTimeoutMs('15000'), 15000)
  assert.equal(getRemoteReadinessTimeoutMs('15001'), 5000)

  const sourceLabel = safeEnvSourceLabel(
    resolve(process.cwd(), '../.env.local'),
    process.cwd(),
  )
  assert.equal(sourceLabel, 'repo/.env.local')
  assert.doesNotMatch(sourceLabel, /Users|acast/i)

})

test('git publication hook rejects command-scoped agent spoofing', () => {
  const hook = resolve(
    import.meta.dirname,
    '../../../.claude/hooks/enforce-git-push-authority.cjs',
  )
  const agentKeys = [
    'AIOX_ACTIVE_AGENT',
    'AIOX_AGENT',
    'ACTIVE_AGENT',
    'CLAUDE_AGENT_NAME',
    'CLAUDE_CODE_AGENT',
    'AIOX_CURRENT_AGENT',
  ]
  const baseEnv = { ...process.env }
  for (const key of agentKeys) delete baseEnv[key]

  const invoke = (command: string, activeAgent?: string) => {
    const env = { ...baseEnv }
    if (activeAgent) env.AIOX_ACTIVE_AGENT = activeAgent
    return spawnSync(process.execPath, [hook], {
      encoding: 'utf8',
      env,
      input: JSON.stringify({ tool_input: { command } }),
    })
  }

  const spoofed = invoke('AIOX_ACTIVE_AGENT=devops git push origin main')
  assert.equal(spoofed.status, 0)
  assert.match(spoofed.stdout, /"permissionDecision":"deny"/)

  const unknown = invoke('git push origin main')
  assert.equal(unknown.status, 0)
  assert.match(unknown.stdout, /"permissionDecision":"deny"/)

  const trusted = invoke('git push origin main', 'devops')
  assert.equal(trusted.status, 0)
  assert.equal(trusted.stdout, '')
})
