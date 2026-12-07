import assert from 'node:assert/strict'
import test from 'node:test'
import {
  FunctionsFetchError,
  FunctionsHttpError,
  FunctionsRelayError,
} from '@supabase/supabase-js'
import {
  getMutationErrorCopy,
  isMutationOutcomeAmbiguous,
  requestJsonMutation,
} from '../../src/lib/client-mutation.ts'
import {
  ApiPayloadTooLargeError,
  ApiUnsupportedMediaTypeError,
  ApiValidationError,
  assertAllowedKeys,
  readJsonObject,
  requiredText,
  safeErrorSummary,
} from '../../src/lib/api-validation.ts'
import { serializeJsonLd } from '../../src/lib/json-ld.ts'
import {
  deletePatient,
  EXAMS_KEY,
  FREE_LAB_STATE_KEY,
  FreeLabStorageError,
  getFreeLabSnapshot,
  getPatients,
  parseExamsStorage,
  parsePatientsStorage,
  PATIENTS_KEY,
  saveExam,
  savePatient,
} from '../../src/lib/lab-free/storage.ts'
import { FREE_LAB_LIMITS } from '../../src/lib/lab-free/types.ts'
import {
  getLabReferenceStatus,
  parseLabNumber,
} from '../../src/lib/lab-free/reference-status.ts'
import { isUuid } from '../../src/lib/identifiers.ts'
import {
  boundedTotalPages,
  listPageRange,
  MAX_LIST_PAGE,
  parseListPage,
} from '../../src/lib/list-pagination.ts'
import {
  resolveTutorSelection,
  TUTOR_SELECTION_LIMIT,
} from '../../src/lib/lab/tutor-selection.ts'
import {
  getAnalyticsConsent,
  isAnalyticsAllowedPath,
  setAnalyticsConsent,
} from '../../src/lib/analytics-consent.ts'
import { isSafeSupabasePublicKey } from '../../src/lib/env.ts'
import {
  assertCivilDate,
  compareCivilDatesDescending,
  formatCivilDate,
} from '../../src/lib/civil-date.ts'
import { resolveLaudoFunctionFailure } from '../../src/lib/lab/function-error.ts'
import { createIdempotentSubmitter } from '../../src/lib/lab/lab-submission.ts'

function installMockLocalStorage(
  initial: Record<string, string> = {},
  options: {
    failGet?: boolean
    failGetCalls?: number[]
    failSetCalls?: number[]
    beforeSet?: (call: number, key: string, values: Map<string, string>) => void
    afterSet?: (call: number, key: string, values: Map<string, string>) => void
  } = {},
) {
  const values = new Map(Object.entries(initial))
  let setCalls = 0
  let getCalls = 0
  const storage = {
    get length() { return values.size },
    clear() { values.clear() },
    getItem(key: string) {
      getCalls += 1
      if (options.failGet || options.failGetCalls?.includes(getCalls)) {
        throw new DOMException('Blocked', 'SecurityError')
      }
      return values.get(key) ?? null
    },
    key(index: number) { return [...values.keys()][index] ?? null },
    removeItem(key: string) { values.delete(key) },
    setItem(key: string, value: string) {
      setCalls += 1
      options.beforeSet?.(setCalls, key, values)
      if (options.failSetCalls?.includes(setCalls)) {
        throw new DOMException('Quota exceeded', 'QuotaExceededError')
      }
      values.set(key, value)
      options.afterSet?.(setCalls, key, values)
    },
  } satisfies Storage
  const windowDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'window')
  const storageDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const navigatorDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  let lockTail = Promise.resolve()
  const locks = {
    async request(...args: unknown[]) {
      const callback = args.at(-1) as () => unknown | Promise<unknown>
      const previous = lockTail
      let release!: () => void
      lockTail = new Promise<void>((resolve) => { release = resolve })
      await previous
      try {
        return await callback()
      } finally {
        release()
      }
    },
  }
  Object.defineProperty(globalThis, 'window', { configurable: true, value: {} })
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage })
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { locks } })

  return {
    values,
    get setCalls() { return setCalls },
    get getCalls() { return getCalls },
    restore() {
      if (windowDescriptor) Object.defineProperty(globalThis, 'window', windowDescriptor)
      else Reflect.deleteProperty(globalThis, 'window')
      if (storageDescriptor) Object.defineProperty(globalThis, 'localStorage', storageDescriptor)
      else Reflect.deleteProperty(globalThis, 'localStorage')
      if (navigatorDescriptor) Object.defineProperty(globalThis, 'navigator', navigatorDescriptor)
      else Reflect.deleteProperty(globalThis, 'navigator')
    },
  }
}

test('analytics consent fails closed when browser storage is unavailable', () => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window')
  let dispatchedEvents = 0

  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      localStorage: {
        getItem: () => { throw new DOMException('blocked', 'SecurityError') },
        setItem: () => { throw new DOMException('blocked', 'SecurityError') },
        removeItem: () => { throw new DOMException('blocked', 'SecurityError') },
      },
      dispatchEvent: () => {
        dispatchedEvents += 1
        return true
      },
    },
  })

  try {
    assert.equal(getAnalyticsConsent(), 'declined')
    assert.doesNotThrow(() => setAnalyticsConsent('accepted'))
    assert.equal(getAnalyticsConsent(), 'declined')
    assert.equal(dispatchedEvents, 1)
  } finally {
    if (originalWindow) {
      Object.defineProperty(globalThis, 'window', originalWindow)
    } else {
      Reflect.deleteProperty(globalThis, 'window')
    }
  }
})

test('civil dates remain stable across time zones and reject impossible dates', () => {
  assert.equal(
    formatCivilDate('2026-01-15', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }),
    '15/01/2026',
  )
  assert.equal(compareCivilDatesDescending('2026-01-01', '2026-02-01'), 1)
  assert.doesNotThrow(() => assertCivilDate('2024-02-29'))
  assert.throws(() => assertCivilDate('2026-02-29'), /Invalid civil date/)
  assert.throws(() => assertCivilDate('15/01/2026'), /Invalid civil date/)
})

test('Edge Function failures support legacy and non-2xx Supabase responses', async () => {
  const legacy = await resolveLaudoFunctionFailure(null, {
    success: false,
    error: 'Este laudo já foi processado anteriormente.',
  })
  assert.equal(legacy.serviceError, 'Este laudo já foi processado anteriormente.')
  assert.equal(legacy.outcomeUnknown, false)

  const forbidden = await resolveLaudoFunctionFailure(
    new FunctionsHttpError(new Response(JSON.stringify({
      success: false,
      error: 'Acesso negado.',
    }), {
      status: 403,
      headers: { 'Content-Type': 'application/json' },
    })),
    null,
  )
  assert.equal(forbidden.serviceError, 'Acesso negado.')
  assert.equal(forbidden.status, 403)
  assert.equal(forbidden.outcomeUnknown, false)

  const unavailable = await resolveLaudoFunctionFailure(
    new FunctionsHttpError(new Response('not-json', {
      status: 503,
      headers: { 'Content-Type': 'text/plain' },
    })),
    null,
  )
  assert.equal(unavailable.serviceError, undefined)
  assert.equal(unavailable.outcomeUnknown, true)

  assert.equal(
    (await resolveLaudoFunctionFailure(new FunctionsFetchError(new Error('private')), null)).outcomeUnknown,
    true,
  )
  assert.equal(
    (await resolveLaudoFunctionFailure(new FunctionsRelayError(new Response()), null)).outcomeUnknown,
    true,
  )
})

test('analytics and public Supabase configuration fail closed around sensitive data', () => {
  assert.equal(isAnalyticsAllowedPath('/ferramentas/estadiamento-iris'), true)
  assert.equal(isAnalyticsAllowedPath('/auth/login'), false)
  assert.equal(isAnalyticsAllowedPath('/lab/pacientes?q=Rex'), false)
  assert.equal(isAnalyticsAllowedPath('/portal'), false)

  const jwtHeader = 'eyJhbGciOiJIUzI1NiJ9'
  const anonPayload = globalThis.btoa(JSON.stringify({ role: 'anon' })).replaceAll('=', '')
  const servicePayload = globalThis.btoa(JSON.stringify({ role: 'service_role' })).replaceAll('=', '')
  assert.equal(isSafeSupabasePublicKey(`${jwtHeader}.header.${anonPayload}`), false)
  assert.equal(isSafeSupabasePublicKey(`${jwtHeader}.${anonPayload}.signature`), true)
  assert.equal(isSafeSupabasePublicKey(`${jwtHeader}.${servicePayload}.signature`), false)
  assert.equal(isSafeSupabasePublicKey(`sb_secret_${'a'.repeat(24)}`), false)
  assert.equal(isSafeSupabasePublicKey(`sb_publishable_${'a'.repeat(24)}`), true)
})

test('server error summaries omit provider messages and PII', () => {
  const summary = safeErrorSummary(new Error('private SQL detail for tutor@example.test'))
  assert.deepEqual(summary, { name: 'Error' })
  assert.doesNotMatch(JSON.stringify(summary), /private|tutor@example\.test|SQL/i)
})

test('client mutation accepts a valid success response', async () => {
  const createdId = '9b91b5d8-9337-4e8f-9f4a-a8f337df9920'
  const result = await requestJsonMutation('/api/test', { nome: 'Thor' }, {
    fetcher: (async () => new Response(
      JSON.stringify({ ok: true, id: createdId }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    )) as typeof fetch,
  })

  assert.deepEqual(result, {
    ok: true,
    id: createdId,
    code: 'OK',
    status: 200,
  })
})

test('client mutation forwards an explicit PATCH without changing the safe default', async () => {
  const createdId = '9b91b5d8-9337-4e8f-9f4a-a8f337df9920'
  const methods: Array<string | undefined> = []
  const fetcher = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    methods.push(init?.method)
    return new Response(
      JSON.stringify({ ok: true, id: createdId }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    )
  }) as typeof fetch

  await requestJsonMutation('/api/test', {}, { fetcher })
  await requestJsonMutation('/api/test', {}, { fetcher, method: 'PATCH' })

  assert.deepEqual(methods, ['POST', 'PATCH'])
})

test('client mutation rejects a false success response without a created ID', async () => {
  const result = await requestJsonMutation('/api/test', { nome: 'Thor' }, {
    fetcher: (async () => new Response(
      JSON.stringify({ ok: true }),
      { status: 201, headers: { 'Content-Type': 'application/json' } },
    )) as typeof fetch,
  })

  assert.deepEqual(result, {
    ok: false,
    code: 'INVALID_RESPONSE',
    status: 201,
  })
})

test('client mutation rejects malformed created identifiers', async () => {
  for (const id of [' ', '../route', 'record-id', '00000000-0000-0000-0000-000000000000']) {
    const result = await requestJsonMutation('/api/test', { nome: 'Thor' }, {
      fetcher: (async () => new Response(
        JSON.stringify({ ok: true, id }),
        { status: 201, headers: { 'Content-Type': 'application/json' } },
      )) as typeof fetch,
    })
    assert.equal(result.ok, false)
    assert.equal(result.code, 'INVALID_RESPONSE')
  }
})

test('client mutation fails closed on a non-JSON response', async () => {
  const result = await requestJsonMutation('/api/test', {}, {
    fetcher: (async () => new Response('<html>gateway error</html>', {
      status: 502,
      headers: { 'Content-Type': 'text/html' },
    })) as typeof fetch,
  })

  assert.deepEqual(result, {
    ok: false,
    code: 'INVALID_RESPONSE',
    status: 502,
  })
})

test('client mutation distinguishes timeout from a network failure', async () => {
  const timeoutResult = await requestJsonMutation('/api/test', {}, {
    timeoutMs: 5,
    fetcher: ((_: RequestInfo | URL, init?: RequestInit) => new Promise<Response>((_, reject) => {
      init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')))
    })) as typeof fetch,
  })
  assert.equal(timeoutResult.code, 'TIMEOUT')

  const networkResult = await requestJsonMutation('/api/test', {}, {
    fetcher: (async () => { throw new TypeError('network detail') }) as typeof fetch,
  })
  assert.equal(networkResult.code, 'NETWORK')
  assert.equal(networkResult.error, undefined)
})

test('client mutation identifies outcomes that are unsafe to resend blindly', () => {
  for (const result of [
    { ok: false, code: 'TIMEOUT' },
    { ok: false, code: 'NETWORK' },
    { ok: false, code: 'INVALID_RESPONSE', status: 201 },
    { ok: false, code: 'REQUEST_FAILED', status: 503 },
  ]) {
    assert.equal(isMutationOutcomeAmbiguous(result), true)
  }

  for (const result of [
    { ok: true, code: 'OK', status: 201 },
    { ok: false, code: 'VALIDATION', status: 400 },
    { ok: false, code: 'FORBIDDEN', status: 403 },
    { ok: false, code: 'DATABASE_CONFLICT', status: 409 },
  ]) {
    assert.equal(isMutationOutcomeAmbiguous(result), false)
  }
})

test('ambiguous mutation feedback requires verification instead of a blind retry', () => {
  const copy = getMutationErrorCopy({
    ok: false,
    code: 'TIMEOUT',
  }, 'tutor')

  assert.equal(copy.title, 'Confirmação pendente')
  assert.match(copy.message, /confira a lista de tutores/i)
  assert.doesNotMatch(copy.message, /tente novamente/i)
})

test('authorization feedback never exposes infrastructure instructions', () => {
  const copy = getMutationErrorCopy({
    ok: false,
    code: 'RLS_DENIED',
    error: 'Supabase Dashboard -> Policies',
  }, 'paciente')

  assert.equal(copy.title, 'Acesso não autorizado')
  assert.match(copy.message, /não tem permissão/i)
  assert.doesNotMatch(copy.message, /supabase|polic/i)

  const forbiddenCopy = getMutationErrorCopy({
    ok: false,
    code: 'FORBIDDEN',
  }, 'tutor')
  assert.equal(forbiddenCopy.title, copy.title)

  const unavailableCopy = getMutationErrorCopy({
    ok: false,
    code: 'AUTHORIZATION_UNAVAILABLE',
  }, 'paciente')
  assert.match(unavailableCopy.message, /permiss[aã]o n[aã]o p[oô]de ser confirmada/i)
  assert.doesNotMatch(unavailableCopy.message, /database|supabase|rls/i)
})

test('API JSON validation rejects null, arrays and oversized text', async () => {
  for (const payload of ['null', '[]']) {
    await assert.rejects(
      readJsonObject(new Request('https://example.test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
      })),
      ApiValidationError,
    )
  }

  assert.throws(() => requiredText('x'.repeat(121), 'Nome', 120), ApiValidationError)
})

test('requiredText (QA REQ-002): valor sem caractere visível é obrigatório vazio, como private.tenant_payload_text', () => {
  const invisibleOnly = [
    '\u200B',
    '\u200C\u200D',
    '\u2060',
    '\u00AD',
    '\uFEFF',
    '\u034F',
    '\u061C',
    '\u115F\u1160\u3164\uFFA0',
    '\u180E',
    '\u200E\u200F',
    '\u202A\u202E',
    '\u2061\u206F',
    '\u2800',
    '\uFFF9\uFFFB',
    '\u{E0001}\u{E007F}',
    '\u0001\u001F\u007F\u009F',
    ' \u00A0\u2000\u3000\u200B ',
  ]
  for (const value of invisibleOnly) {
    assert.throws(
      () => requiredText(value, 'Nome', 120),
      (error: unknown) => error instanceof ApiValidationError && error.message === 'Nome é obrigatório',
      `sem caractere visível: ${JSON.stringify(value)}`,
    )
  }
  // Controle positivo: com ao menos um caractere visível o valor segue como antes
  // (trim nas pontas, invisíveis internos preservados — o banco faz o mesmo).
  assert.equal(requiredText('  Rex  ', 'Nome', 120), 'Rex')
  assert.equal(requiredText('\u200BRex', 'Nome', 120), '\u200BRex')
  assert.equal(requiredText('Ana\u00ADMaria', 'Nome', 120), 'Ana\u00ADMaria')
  assert.equal(requiredText('José', 'Nome', 120), 'José')
  assert.equal(requiredText('2026-12-02', 'Data do óbito', 10), '2026-12-02')
  assert.equal(requiredText('\u732B', 'Nome', 120), '\u732B')
  assert.equal(requiredText('\u{1F436}', 'Nome', 120), '\u{1F436}')
  assert.throws(() => requiredText('', 'Nome', 120), /^ApiValidationError: Nome é obrigatório$/)
  assert.throws(() => requiredText('   ', 'Nome', 120), /^ApiValidationError: Nome é obrigatório$/)
})

test('API JSON validation cancels an oversized streamed body before buffering it all', async () => {
  let pulls = 0
  let cancelled = false
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      pulls += 1
      if (pulls > 20) {
        controller.close()
        return
      }
      controller.enqueue(new Uint8Array(8 * 1024).fill(65))
    },
    cancel() {
      cancelled = true
    },
  })
  const request = new Request('https://example.test', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: stream,
    duplex: 'half',
  } as RequestInit & { duplex: 'half' })

  await assert.rejects(readJsonObject(request), ApiPayloadTooLargeError)
  assert.equal(cancelled, true)
  assert.ok(pulls < 20)
})

test('API JSON validation enforces a JSON media type', async () => {
  await assert.rejects(
    readJsonObject(new Request('https://example.test', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: '{"nome":"Thor"}',
    })),
    ApiUnsupportedMediaTypeError,
  )

  const parsed = await readJsonObject(new Request('https://example.test', {
    method: 'POST',
    headers: { 'Content-Type': 'application/problem+json; charset=utf-8' },
    body: '{"nome":"Thor"}',
  }))
  assert.deepEqual(parsed, { nome: 'Thor' })
})

test('API payload contracts reject unknown fields instead of ignoring typos', () => {
  assert.doesNotThrow(() => assertAllowedKeys({ nome: 'Thor' }, ['nome']))
  assert.throws(
    () => assertAllowedKeys({ nome: 'Thor', nomme: 'typo' }, ['nome']),
    ApiValidationError,
  )
})

test('JSON-LD serialization cannot terminate its script element', () => {
  const serialized = serializeJsonLd({ title: '</script><script>alert(1)</script>' })
  assert.doesNotMatch(serialized, /<|>|&/)
  assert.match(serialized, /\\u003c\/script\\u003e/)
  assert.deepEqual(JSON.parse(serialized), { title: '</script><script>alert(1)</script>' })
})

test('production CSP excludes eval and direct browser access to the AI provider', async () => {
  // ITER-003 (AC24): a CSP vem da fonte única (security-headers.ts), não de vercel.json.
  const { buildContentSecurityPolicy, STATIC_ASSET_CONTENT_SECURITY_POLICY } = await import('../../src/lib/security-headers.ts')
  const csp = buildContentSecurityPolicy({
    nonce: 'dGVzdC1ub25jZS0xMjM0NTY=',
    env: { NODE_ENV: 'production', NEXT_PUBLIC_SUPABASE_URL: 'https://abcdefghijklmnopqrst.supabase.co' },
  })

  for (const policy of [csp, STATIC_ASSET_CONTENT_SECURITY_POLICY]) {
    assert.doesNotMatch(policy, /'unsafe-eval'|api\.openai\.com/)
    assert.match(policy, /object-src 'none'/)
  }
})

test('route identifiers and list pages reject malformed or unsafe values', () => {
  assert.equal(isUuid('9b91b5d8-9337-4e8f-9f4a-a8f337df9920'), true)
  assert.equal(isUuid('not-a-uuid'), false)
  assert.equal(isUuid('00000000-0000-0000-0000-000000000000'), false)

  assert.equal(parseListPage(undefined, 25), 1)
  assert.equal(parseListPage(['2', '3'], 25), 1)
  assert.equal(parseListPage('2suffix', 25), 1)
  assert.equal(parseListPage('1e3', 25), 1)
  assert.equal(parseListPage('0', 25), 1)
  assert.equal(parseListPage(String(MAX_LIST_PAGE), 25), MAX_LIST_PAGE)
  assert.equal(parseListPage(String(MAX_LIST_PAGE + 1), 25), 1)
  assert.equal(parseListPage(String(Number.MAX_SAFE_INTEGER), 25), 1)
  assert.deepEqual(listPageRange(3, 25), { firstRow: 50, lastRow: 74 })
  assert.deepEqual(listPageRange(Number.MAX_SAFE_INTEGER, 25), { firstRow: 0, lastRow: 24 })
  assert.deepEqual(listPageRange(1, 0), { firstRow: 0, lastRow: 0 })
  assert.equal(boundedTotalPages((MAX_LIST_PAGE + 1) * 25, 25), MAX_LIST_PAGE)
  assert.equal(parseListPage(String(boundedTotalPages((MAX_LIST_PAGE + 1) * 25, 25) + 1), 25), 1)
})

test('tutor selection proves the 201-record boundary without guessing an owner', () => {
  const tutors = Array.from({ length: TUTOR_SELECTION_LIMIT + 1 }, (_, index) => ({
    id: `tutor-${index + 1}`,
    nome: `Tutor ${index + 1}`,
  }))

  const withoutSelection = resolveTutorSelection(tutors)
  assert.equal(withoutSelection.selectionRequiresTutorFlow, true)
  assert.equal(withoutSelection.tutores.length, TUTOR_SELECTION_LIMIT)

  const requestedTutor = { id: 'tutor-outside-window', nome: 'Tutor selecionado' }
  const withExactSelection = resolveTutorSelection(
    tutors,
    requestedTutor.id,
    requestedTutor,
  )
  assert.equal(withExactSelection.selectionRequiresTutorFlow, false)
  assert.equal(withExactSelection.safeDefaultTutorId, requestedTutor.id)
  assert.deepEqual(withExactSelection.tutores, [requestedTutor])

  const unknownSelection = resolveTutorSelection(tutors, 'unknown-tutor', null)
  assert.equal(unknownSelection.selectionRequiresTutorFlow, true)
  assert.equal(unknownSelection.safeDefaultTutorId, undefined)

  const boundaryTutor = tutors[TUTOR_SELECTION_LIMIT]
  const boundarySelection = resolveTutorSelection(tutors, boundaryTutor.id, null)
  assert.equal(boundarySelection.selectionRequiresTutorFlow, false)
  assert.equal(boundarySelection.safeDefaultTutorId, boundaryTutor.id)
  assert.deepEqual(boundarySelection.tutores, [boundaryTutor])
})

test('free lab storage accepts only complete patient and exam records', () => {
  const patient = {
    id: 'patient-1',
    petName: 'Rex',
    species: 'Canino',
    breed: '',
    sex: 'Macho',
    birthDate: '',
    tutorName: 'Maria',
    createdAt: '2026-07-17T12:00:00.000Z',
  }
  const exam = {
    id: 'exam-1',
    patientId: patient.id,
    examDate: '2026-07-17',
    labName: 'Laboratório',
    parameters: [{ name: 'Creatinina', value: '1.2', unit: 'mg/dL' }],
    createdAt: '2026-07-17T12:30:00.000Z',
  }

  assert.deepEqual(parsePatientsStorage(JSON.stringify([patient])), [patient])
  assert.deepEqual(parseExamsStorage(JSON.stringify([exam])), [exam])
})

test('free lab storage fails closed on malformed or structurally invalid records', () => {
  const originalWarn = console.warn
  const warnings: string[] = []
  console.warn = (message?: unknown) => warnings.push(String(message))

  try {
    assert.deepEqual(parsePatientsStorage('{invalid-json'), [])
    assert.deepEqual(parsePatientsStorage(JSON.stringify({ id: 'not-an-array' })), [])
    assert.deepEqual(parsePatientsStorage(JSON.stringify([{ id: 'incomplete' }])), [])
    assert.deepEqual(parseExamsStorage(JSON.stringify([{
      id: 'exam-1',
      patientId: 'patient-1',
      examDate: '2026-07-17',
      labName: 'Laboratório',
      parameters: [{ name: 'Creatinina', value: 1.2, unit: 'mg/dL' }],
      createdAt: '2026-07-17T12:30:00.000Z',
    }])), [])
  } finally {
    console.warn = originalWarn
  }

  assert.equal(warnings.length, 4)
  assert.ok(warnings.every((warning) => !warning.includes('invalid-json')))
})

test('free lab snapshot rejects duplicates, orphan exams and oversized fields', async () => {
  const patient = {
    id: 'patient-1',
    petName: 'Rex',
    species: 'Canino',
    breed: '',
    sex: 'Macho' as const,
    birthDate: '',
    tutorName: 'Maria',
    createdAt: '2026-07-17T12:00:00.000Z',
  }
  const exam = {
    id: 'exam-1',
    patientId: patient.id,
    examDate: '2026-07-17',
    labName: 'Laboratory',
    parameters: [{ name: 'Creatinina', value: '1.2', unit: 'mg/dL' }],
    createdAt: '2026-07-17T12:30:00.000Z',
  }

  const duplicateStorage = installMockLocalStorage({
    [PATIENTS_KEY]: JSON.stringify([patient, patient]),
    [EXAMS_KEY]: JSON.stringify([]),
  })
  try {
    await assert.rejects(
      () => getFreeLabSnapshot(),
      (error: unknown) => error instanceof FreeLabStorageError && error.code === 'CORRUPT',
    )
  } finally {
    duplicateStorage.restore()
  }

  const orphanStorage = installMockLocalStorage({
    [PATIENTS_KEY]: JSON.stringify([patient]),
    [EXAMS_KEY]: JSON.stringify([{ ...exam, patientId: 'missing-patient' }]),
  })
  try {
    await assert.rejects(
      () => getFreeLabSnapshot(),
      (error: unknown) => error instanceof FreeLabStorageError && error.code === 'CORRUPT',
    )
  } finally {
    orphanStorage.restore()
  }

  assert.deepEqual(parsePatientsStorage(JSON.stringify([{
    ...patient,
    petName: 'R'.repeat(FREE_LAB_LIMITS.patientName + 1),
  }])), [])
})

test('free lab refuses exams for unknown patients without writing storage', async () => {
  const storage = installMockLocalStorage({
    [PATIENTS_KEY]: JSON.stringify([]),
    [EXAMS_KEY]: JSON.stringify([]),
  })
  try {
    await assert.rejects(
      () => saveExam({
        id: 'exam-1',
        patientId: 'missing-patient',
        examDate: '2026-07-17',
        labName: '',
        parameters: [{ name: 'Creatinina', value: '1.2', unit: 'mg/dL' }],
        createdAt: '2026-07-17T12:30:00.000Z',
      }, 0),
      (error: unknown) => error instanceof FreeLabStorageError && error.code === 'PARENT_NOT_FOUND',
    )
    assert.equal(storage.setCalls, 0)
  } finally {
    storage.restore()
  }
})

test('every free lab mutation validates both storage collections before writing', async () => {
  const patient = {
    id: 'patient-1',
    petName: 'Rex',
    species: 'Canino',
    breed: '',
    sex: 'Macho' as const,
    birthDate: '',
    tutorName: 'Maria',
    createdAt: '2026-07-17T12:00:00.000Z',
  }
  const corruptExams = '{corrupt-exams'
  const storage = installMockLocalStorage({
    [PATIENTS_KEY]: JSON.stringify([patient]),
    [EXAMS_KEY]: corruptExams,
  })
  const originalWarn = console.warn
  console.warn = () => undefined
  try {
    await assert.rejects(
      () => savePatient({ ...patient, petName: 'Rex updated' }, 0),
      (error: unknown) => error instanceof FreeLabStorageError && error.code === 'CORRUPT',
    )
    assert.equal(storage.setCalls, 0)
    assert.equal(storage.values.get(EXAMS_KEY), corruptExams)
  } finally {
    console.warn = originalWarn
    storage.restore()
  }
})

test('free lab collection limit rejects a new patient but permits an existing update', async () => {
  const patients = Array.from({ length: FREE_LAB_LIMITS.patients }, (_, index) => ({
    id: `patient-${index}`,
    petName: `Pet ${index}`,
    species: 'Canino',
    breed: '',
    sex: 'Macho' as const,
    birthDate: '',
    tutorName: 'Maria',
    createdAt: '2026-07-17T12:00:00.000Z',
  }))
  const originalRaw = JSON.stringify(patients)
  const storage = installMockLocalStorage({
    [PATIENTS_KEY]: originalRaw,
    [EXAMS_KEY]: JSON.stringify([]),
  })
  try {
    await assert.rejects(
      () => savePatient({ ...patients[0], id: 'new-patient' }, 0),
      (error: unknown) => error instanceof FreeLabStorageError && error.code === 'WRITE_FAILED',
    )
    assert.equal(storage.setCalls, 0)
    assert.equal(storage.values.get(PATIENTS_KEY), originalRaw)

    await savePatient({ ...patients[0], petName: 'Updated pet' }, 0)
    assert.equal(storage.setCalls, 1)
    assert.equal(JSON.parse(storage.values.get(FREE_LAB_STATE_KEY) ?? '{}').patients.length, FREE_LAB_LIMITS.patients)
    assert.equal(storage.values.get(PATIENTS_KEY), originalRaw)
  } finally {
    storage.restore()
  }
})

test('free lab mutations never overwrite corrupt or unavailable storage', async () => {
  const patient = {
    id: 'patient-1',
    petName: 'Rex',
    species: 'Canino',
    breed: '',
    sex: 'Macho' as const,
    birthDate: '',
    tutorName: 'Maria',
    createdAt: '2026-07-17T12:00:00.000Z',
  }
  const corruptRaw = '{invalid-json'
  const corruptStorage = installMockLocalStorage({ [PATIENTS_KEY]: corruptRaw })
  const originalWarn = console.warn
  console.warn = () => undefined
  try {
    await assert.rejects(
      () => getPatients(),
      (error: unknown) => error instanceof FreeLabStorageError && error.code === 'CORRUPT',
    )
    await assert.rejects(
      () => savePatient(patient, 0),
      (error: unknown) => error instanceof FreeLabStorageError && error.code === 'CORRUPT',
    )
    assert.equal(corruptStorage.setCalls, 0)
    assert.equal(corruptStorage.values.get(PATIENTS_KEY), corruptRaw)
  } finally {
    console.warn = originalWarn
    corruptStorage.restore()
  }

  const unavailableStorage = installMockLocalStorage({}, { failGet: true })
  try {
    await assert.rejects(
      () => getPatients(),
      (error: unknown) => error instanceof FreeLabStorageError && error.code === 'UNAVAILABLE',
    )
  } finally {
    unavailableStorage.restore()
  }
})

test('free lab v2 migration is atomic and preserves the legacy snapshot on quota failure', async () => {
  const patient = {
    id: 'patient-1',
    petName: 'Rex',
    species: 'Canino',
    breed: '',
    sex: 'Macho' as const,
    birthDate: '',
    tutorName: 'Maria',
    createdAt: '2026-07-17T12:00:00.000Z',
  }
  const exam = {
    id: 'exam-1',
    patientId: patient.id,
    examDate: '2026-07-17',
    labName: 'Laboratório',
    parameters: [{ name: 'Creatinina', value: '1.2', unit: 'mg/dL' }],
    createdAt: '2026-07-17T12:30:00.000Z',
  }
  const originalPatients = JSON.stringify([patient])
  const originalExams = JSON.stringify([exam])
  const storage = installMockLocalStorage(
    { [PATIENTS_KEY]: originalPatients, [EXAMS_KEY]: originalExams },
    { failSetCalls: [1] },
  )

  try {
    await assert.rejects(
      () => deletePatient(patient.id, 0),
      (error: unknown) => error instanceof FreeLabStorageError && error.code === 'WRITE_FAILED',
    )
    assert.equal(storage.values.get(PATIENTS_KEY), originalPatients)
    assert.equal(storage.values.get(EXAMS_KEY), originalExams)
    assert.equal(storage.values.has(FREE_LAB_STATE_KEY), false)
    assert.equal(storage.setCalls, 1)
  } finally {
    storage.restore()
  }
})

test('free lab migrates legacy data into one verified v2 document without deleting the backup', async () => {
  const patient = {
    id: 'patient-1', petName: 'Rex', species: 'Canino', breed: '', sex: 'Macho' as const,
    birthDate: '', tutorName: 'Maria', createdAt: '2026-07-17T12:00:00.000Z',
  }
  const exam = {
    id: 'exam-1', patientId: patient.id, examDate: '2026-07-17', labName: 'Laboratório',
    parameters: [{ name: 'Creatinina', value: '1.2', unit: 'mg/dL' }],
    createdAt: '2026-07-17T12:30:00.000Z',
  }
  const originalPatients = JSON.stringify([patient])
  const originalExams = JSON.stringify([exam])
  const storage = installMockLocalStorage({
    [PATIENTS_KEY]: originalPatients,
    [EXAMS_KEY]: originalExams,
  })

  try {
    const committed = await savePatient({ ...patient, petName: 'Rex atualizado' }, 0)
    assert.equal(committed.revision, 1)
    assert.equal(committed.patients[0].petName, 'Rex atualizado')
    assert.deepEqual(committed.exams, [exam])
    assert.equal(storage.values.get(PATIENTS_KEY), originalPatients)
    assert.equal(storage.values.get(EXAMS_KEY), originalExams)
    const persisted = JSON.parse(storage.values.get(FREE_LAB_STATE_KEY) ?? '{}')
    assert.equal(persisted.schemaVersion, 2)
    assert.equal(persisted.revision, 1)
    assert.equal(persisted.patients[0].petName, 'Rex atualizado')
    assert.equal(storage.setCalls, 1)
  } finally {
    storage.restore()
  }
})

test('two tabs starting from one revision produce one commit and one explicit conflict', async () => {
  const base = {
    species: 'Canino', breed: '', sex: 'Macho' as const, birthDate: '', tutorName: 'Maria',
    createdAt: '2026-07-17T12:00:00.000Z',
  }
  const storage = installMockLocalStorage({
    [PATIENTS_KEY]: JSON.stringify([]),
    [EXAMS_KEY]: JSON.stringify([]),
  })

  try {
    const results = await Promise.allSettled([
      savePatient({ ...base, id: 'patient-a', petName: 'A' }, 0),
      savePatient({ ...base, id: 'patient-b', petName: 'B' }, 0),
    ])
    assert.equal(results.filter((result) => result.status === 'fulfilled').length, 1)
    const rejected = results.find((result) => result.status === 'rejected')
    assert.ok(rejected?.status === 'rejected')
    assert.ok(rejected.reason instanceof FreeLabStorageError)
    assert.equal(rejected.reason.code, 'CONFLICT')
    const snapshot = await getFreeLabSnapshot()
    assert.equal(snapshot.revision, 1)
    assert.equal(snapshot.patients.length, 1)
    assert.equal(storage.setCalls, 1)
  } finally {
    storage.restore()
  }
})

test('stale destructive intent never deletes data added after confirmation', async () => {
  const patient = {
    id: 'patient-1', petName: 'Rex', species: 'Canino', breed: '', sex: 'Macho' as const,
    birthDate: '', tutorName: 'Maria', createdAt: '2026-07-17T12:00:00.000Z',
  }
  const storage = installMockLocalStorage({
    [PATIENTS_KEY]: JSON.stringify([patient]),
    [EXAMS_KEY]: JSON.stringify([]),
  })

  try {
    await saveExam({
      id: 'exam-1', patientId: patient.id, examDate: '2026-07-17', labName: '',
      parameters: [{ name: 'Creatinina', value: '1.2', unit: 'mg/dL' }],
      createdAt: '2026-07-17T12:30:00.000Z',
    }, 0)
    await assert.rejects(
      () => deletePatient(patient.id, 0),
      (error: unknown) => error instanceof FreeLabStorageError && error.code === 'CONFLICT',
    )
    const snapshot = await getFreeLabSnapshot()
    assert.equal(snapshot.patients.length, 1)
    assert.equal(snapshot.exams.length, 1)
    assert.equal(storage.setCalls, 1)
  } finally {
    storage.restore()
  }
})

test('patient deletion and exam creation cannot produce an orphan record', async () => {
  const patient = {
    id: 'patient-1', petName: 'Rex', species: 'Canino', breed: '', sex: 'Macho' as const,
    birthDate: '', tutorName: 'Maria', createdAt: '2026-07-17T12:00:00.000Z',
  }
  const storage = installMockLocalStorage({
    [PATIENTS_KEY]: JSON.stringify([patient]),
    [EXAMS_KEY]: JSON.stringify([]),
  })

  try {
    await deletePatient(patient.id, 0)
    await assert.rejects(
      () => saveExam({
        id: 'exam-1', patientId: patient.id, examDate: '2026-07-17', labName: '',
        parameters: [{ name: 'Creatinina', value: '1.2', unit: 'mg/dL' }],
        createdAt: '2026-07-17T12:30:00.000Z',
      }, 0),
      (error: unknown) => error instanceof FreeLabStorageError && error.code === 'PARENT_NOT_FOUND',
    )
    const snapshot = await getFreeLabSnapshot()
    assert.deepEqual(snapshot.patients, [])
    assert.deepEqual(snapshot.exams, [])
    assert.equal(storage.setCalls, 1)
  } finally {
    storage.restore()
  }
})

test('post-write verification failure is reported as ambiguous and never rolled back blindly', async () => {
  const patient = {
    id: 'patient-1', petName: 'Rex', species: 'Canino', breed: '', sex: 'Macho' as const,
    birthDate: '', tutorName: 'Maria', createdAt: '2026-07-17T12:00:00.000Z',
  }
  const originalPatients = JSON.stringify([patient])
  const originalExams = JSON.stringify([])
  const storage = installMockLocalStorage(
    { [PATIENTS_KEY]: originalPatients, [EXAMS_KEY]: originalExams },
    {
      afterSet: (_call, key, values) => {
        if (key === FREE_LAB_STATE_KEY) values.set(key, '{"interleaved":true}')
      },
    },
  )

  try {
    await assert.rejects(
      () => savePatient({ ...patient, petName: 'Novo nome' }, 0),
      (error: unknown) => error instanceof FreeLabStorageError && error.code === 'OUTCOME_UNKNOWN',
    )
    assert.equal(storage.values.get(PATIENTS_KEY), originalPatients)
    assert.equal(storage.values.get(EXAMS_KEY), originalExams)
    assert.equal(storage.values.get(FREE_LAB_STATE_KEY), '{"interleaved":true}')
    assert.equal(storage.setCalls, 1)
  } finally {
    storage.restore()
  }
})

test('legacy writes after v2 cutover are detected without changing the canonical document', async () => {
  const patient = {
    id: 'patient-1', petName: 'Rex', species: 'Canino', breed: '', sex: 'Macho' as const,
    birthDate: '', tutorName: 'Maria', createdAt: '2026-07-17T12:00:00.000Z',
  }
  const storage = installMockLocalStorage({
    [PATIENTS_KEY]: JSON.stringify([patient]),
    [EXAMS_KEY]: JSON.stringify([]),
  })

  try {
    await savePatient({ ...patient, petName: 'Rex v2' }, 0)
    const canonical = storage.values.get(FREE_LAB_STATE_KEY)
    storage.values.set(PATIENTS_KEY, JSON.stringify([{ ...patient, petName: 'Aba antiga' }]))
    await assert.rejects(
      () => getFreeLabSnapshot(),
      (error: unknown) => error instanceof FreeLabStorageError && error.code === 'LEGACY_CONFLICT',
    )
    assert.equal(storage.values.get(FREE_LAB_STATE_KEY), canonical)
    assert.equal(storage.setCalls, 1)
  } finally {
    storage.restore()
  }
})

test('free lab mutations fail closed when cross-tab locking is unavailable', async () => {
  const patient = {
    id: 'patient-1', petName: 'Rex', species: 'Canino', breed: '', sex: 'Macho' as const,
    birthDate: '', tutorName: 'Maria', createdAt: '2026-07-17T12:00:00.000Z',
  }
  const storage = installMockLocalStorage({
    [PATIENTS_KEY]: JSON.stringify([]),
    [EXAMS_KEY]: JSON.stringify([]),
  })
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: {} })

  try {
    await assert.rejects(
      () => savePatient(patient, 0),
      (error: unknown) => error instanceof FreeLabStorageError && error.code === 'LOCK_UNAVAILABLE',
    )
    assert.equal(storage.setCalls, 0)
  } finally {
    storage.restore()
  }
})

test('laboratory references classify only complete numeric evidence', () => {
  assert.equal(parseLabNumber('1,8'), 1.8)
  // ITER-001/AC2: parser numérico único; notação científica deixou de ser aceita
  // (fica sem classificação em vez de ser interpretada).
  assert.equal(parseLabNumber('-2.5e-2'), null)
  assert.equal(parseLabNumber('-2,5'), -2.5)
  assert.equal(parseLabNumber('1.8 mg/dL'), null)
  assert.equal(parseLabNumber('1,2.3'), null)

  assert.equal(getLabReferenceStatus({ name: 'Creatinina', value: '1,8', unit: 'mg/dL' }), 'unavailable')
  assert.equal(getLabReferenceStatus({ name: 'Creatinina', value: '1,8', unit: 'mg/dL', refMin: '0,5', refMax: '1,4' }), 'abnormal')
  assert.equal(getLabReferenceStatus({ name: 'Creatinina', value: '1,2', unit: 'mg/dL', refMin: '0,5', refMax: '1,4' }), 'normal')
  assert.equal(getLabReferenceStatus({ name: 'Creatinina', value: '1,2', unit: 'mg/dL', refMin: '2', refMax: '1' }), 'unavailable')
})

test('ITER-004 AC11: o documento v2 do localStorage passa por guarda de tipo; inválido continua CORRUPT e nunca é sobrescrito', async () => {
  const patient = {
    id: 'patient-1',
    petName: 'Rex',
    species: 'Canino',
    breed: '',
    sex: 'Macho' as const,
    birthDate: '',
    tutorName: 'Tutor Sintetico',
    createdAt: '2026-07-17T12:00:00.000Z',
  }
  // Gera um documento v2 válido pelo próprio fluxo de escrita.
  const seed = installMockLocalStorage({ [PATIENTS_KEY]: JSON.stringify([]), [EXAMS_KEY]: JSON.stringify([]) })
  let validRaw: string
  try {
    await savePatient(patient, 0)
    validRaw = seed.values.get(FREE_LAB_STATE_KEY) ?? ''
  } finally {
    seed.restore()
  }
  const valid = JSON.parse(validRaw)
  assert.equal(valid.revision, 1)

  // Dado válido: leitura igual à de antes.
  const ok = installMockLocalStorage({ [PATIENTS_KEY]: '[]', [EXAMS_KEY]: '[]', [FREE_LAB_STATE_KEY]: validRaw })
  try {
    const snapshot = await getFreeLabSnapshot()
    assert.deepEqual(snapshot.patients, [patient])
    assert.deepEqual(snapshot.exams, [])
  } finally {
    ok.restore()
  }

  const cases: Array<[string, unknown, 'CORRUPT' | 'UNSUPPORTED_VERSION']> = [
    ['paciente com campo inválido', { ...valid, patients: [{ ...patient, sex: 'X' }] }, 'CORRUPT'],
    ['paciente nulo', { ...valid, patients: [null] }, 'CORRUPT'],
    ['exame sem parâmetros', { ...valid, exams: [{ id: 'e1', patientId: patient.id, examDate: '2026-07-17', labName: '', parameters: [], createdAt: patient.createdAt }] }, 'CORRUPT'],
    ['revisão zero', { ...valid, revision: 0 }, 'CORRUPT'],
    ['revisão não inteira', { ...valid, revision: 1.5 }, 'CORRUPT'],
    ['impressão digital curta', { ...valid, legacyFingerprint: { patients: 'abc', exams: 'abc' } }, 'CORRUPT'],
    ['pacientes não é array', { ...valid, patients: {} }, 'CORRUPT'],
    ['documento é array', [valid], 'CORRUPT'],
    ['versão futura', { ...valid, schemaVersion: 3 }, 'UNSUPPORTED_VERSION'],
  ]
  for (const [label, document, code] of cases) {
    const raw = JSON.stringify(document)
    const storage = installMockLocalStorage({ [PATIENTS_KEY]: '[]', [EXAMS_KEY]: '[]', [FREE_LAB_STATE_KEY]: raw })
    try {
      await assert.rejects(
        () => getFreeLabSnapshot(),
        (error: unknown) => error instanceof FreeLabStorageError && error.code === code,
        label,
      )
      await assert.rejects(
        () => savePatient({ ...patient, petName: 'Rex 2' }, 1),
        (error: unknown) => error instanceof FreeLabStorageError && error.code === code,
        label,
      )
      assert.equal(storage.setCalls, 0, `${label}: não pode gravar`)
      assert.equal(storage.values.get(FREE_LAB_STATE_KEY), raw, `${label}: documento preservado`)
    } finally {
      storage.restore()
    }
  }
})

// ---------------------------------------------------------------------------
// LAB-FIX-003 AC11: o 503 LOOKUP_FAILED do lançamento manual (tutor não lido)
// não faz a pessoa perder o que digitou. Reaproveita o caso 503 genérico acima
// e o teste do submitter (`iter002-laudo-ia-flow.test.ts`, AC12); aqui a cadeia
// inteira com a resposta real da rota. A ordem do `resetForm()` no componente
// é conferida por leitura do fonte em `guardrails/ui-e-textos.test.ts`.
// ---------------------------------------------------------------------------

test('LAB-FIX-003 AC11: 503 LOOKUP_FAILED é ambíguo (mensagem de reenvio seguro) e a chave de idempotência é mantida até o sucesso', async () => {
  assert.equal(isMutationOutcomeAmbiguous({ ok: false, code: 'LOOKUP_FAILED', status: 503 }), true)

  let counter = 0
  const submitter = createIdempotentSubmitter(() => `00000000-0000-4000-8000-00000000000${++counter}`)
  const sentKeys: string[] = []
  const responses = [
    new Response(JSON.stringify({
      ok: false,
      error: 'Não foi possível consultar o cadastro do tutor. Nada foi salvo nesta tentativa: tente salvar de novo.',
      code: 'LOOKUP_FAILED',
    }), { status: 503, headers: { 'Content-Type': 'application/json' } }),
    new Response(JSON.stringify({ ok: true, id: '00000000-0000-4000-8000-0000000000d1', disposition: 'created' }), {
      status: 201,
      headers: { 'Content-Type': 'application/json' },
    }),
  ]
  const fetcher = (async (_url: RequestInfo | URL, init?: RequestInit) => {
    sentKeys.push(JSON.parse(String(init?.body)).idempotencyKey)
    return responses.shift() as Response
  }) as typeof fetch
  const send = (idempotencyKey: string) => requestJsonMutation('/api/lab/pacientes/x/exames-manuais', { idempotencyKey }, { fetcher })

  const failed = await submitter.submit(send, (outcome) => outcome.ok)
  assert.deepEqual(failed, {
    ok: false,
    code: 'LOOKUP_FAILED',
    error: 'Não foi possível consultar o cadastro do tutor. Nada foi salvo nesta tentativa: tente salvar de novo.',
    status: 503,
  })
  assert.equal(isMutationOutcomeAmbiguous(failed), true, 'o formulário mostra a mensagem de reenvio seguro')
  assert.equal(submitter.key, '00000000-0000-4000-8000-000000000001', 'falha mantém a chave')

  const retried = await submitter.submit(send, (outcome) => outcome.ok)
  assert.equal(retried.ok, true)
  assert.deepEqual(sentKeys, ['00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001'], 'reenvio com a mesma chave')
  assert.equal(submitter.key, '00000000-0000-4000-8000-000000000002', 'só o sucesso troca a chave')
})
