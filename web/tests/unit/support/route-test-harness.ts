/**
 * Apoio comum dos testes de handler de `src/app/api/**` (ITER-004, AC5).
 *
 * Regras da estratégia (`docs/qa/estrategia-de-testes-e-cobertura.md` §4.2):
 * - só dados sintéticos (UUIDs de `SYNTHETIC`/`IDS`, host `*.example.test`);
 * - sem rede: `fetch` global trocado por uma guarda que reprova o teste, e só
 *   `stubFetch` (com restauração) libera uma resposta simulada;
 * - estado global (cookies, clientes, env, limitador por IP, telemetria)
 *   restaurado por `resetRouteTestState` / `withEnv` em todo teste;
 * - erro do banco carrega a `SENTINEL`, que nunca pode aparecer na resposta.
 *
 * Este arquivo não importa nada por `@/`: os handlers são carregados pelo
 * próprio teste com `await import(...)` depois do `register()` dos hooks.
 */
import assert from 'node:assert/strict'
import { resetIpRateLimitForTests } from '../../../src/lib/ip-rate-limit.ts'
import {
  resetSecurityTelemetryForTests,
  setSecurityEventSinkForTests,
} from '../../../src/lib/security-telemetry.ts'
import {
  clinicTables,
  createFakeSupabase,
  SYNTHETIC,
  type FakeSupabase,
  type StorageMethod,
  type StorageResult,
} from './fake-supabase.ts'

export { SYNTHETIC }

export const ORIGIN = 'https://app.example.test'
export const HOST = 'app.example.test'
export const EVIL_ORIGIN = 'https://evil.example.test'

/** Erro interno simulado: nunca pode chegar ao corpo da resposta nem aos logs. */
export const SENTINEL = 'SENTINELA_INTERNA_db'
export const sentinelError = (code = 'XX000') => ({
  code,
  message: `${SENTINEL} relation "public.laudos_pdf" violates`,
  details: `${SENTINEL}_details`,
  hint: `${SENTINEL}_hint`,
})

export const IDS = {
  ...SYNTHETIC,
  petB: '00000000-0000-4000-8000-0000000000b2',
  tutorB: '00000000-0000-4000-8000-0000000000b1',
  laudoA: '00000000-0000-4000-8000-0000000000d1',
  laudoB: '00000000-0000-4000-8000-0000000000d2',
  eventA: '00000000-0000-4000-8000-0000000000e1',
  idempotencyKey: '00000000-0000-4000-8000-0000000000f1',
} as const

type Row = Record<string, unknown>
type RpcError = { code?: string; message?: string; details?: string; hint?: string }
type RpcHandler = (name: string, args: Record<string, unknown> | undefined) => { data: unknown; error: RpcError | null }

type Globals = {
  __routeTestUserClient?: unknown
  __routeTestServiceClient?: unknown
  __routeTestServiceClientCalls?: number
  __routeTestCookies?: Record<string, string>
}
const globals = globalThis as Globals

// ---------------------------------------------------------------------------
// Rede: fetch real é proibido em todo o processo de teste.
// ---------------------------------------------------------------------------

const realFetch = globalThis.fetch
/** Tentativas de rede real; o `afterEach` reprova o teste se houver alguma (mesmo que a rota engula o erro). */
const networkViolations: string[] = []
const forbiddenFetch: typeof fetch = async (input) => {
  const url = String(input instanceof Request ? input.url : input)
  networkViolations.push(url)
  throw new Error(`teste de rota tentou rede real: ${url}`)
}
globalThis.fetch = forbiddenFetch

export type FetchCall = { url: string; init: RequestInit | undefined }

/** Troca o fetch por um stub durante `fn`; volta à guarda depois, mesmo com erro. */
export async function stubFetch<T>(
  handler: (url: string, init: RequestInit | undefined) => Response | Promise<Response>,
  fn: (calls: FetchCall[]) => Promise<T>,
): Promise<T> {
  const calls: FetchCall[] = []
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = input instanceof Request ? input.url : String(input)
    calls.push({ url, init })
    return handler(url, init)
  }) as typeof fetch
  try {
    return await fn(calls)
  } finally {
    globalThis.fetch = forbiddenFetch
  }
}

/** Só para conferência: a guarda está instalada (nenhum teste usa o fetch real). */
export function fetchGuardInstalled() {
  return globalThis.fetch === forbiddenFetch && globalThis.fetch !== realFetch
}

// ---------------------------------------------------------------------------
// Variáveis de ambiente com restauração.
// ---------------------------------------------------------------------------

export async function withEnv<T>(vars: Record<string, string | undefined>, fn: () => Promise<T>): Promise<T> {
  const previous = new Map<string, string | undefined>()
  for (const [name, value] of Object.entries(vars)) {
    previous.set(name, process.env[name])
    if (value === undefined) delete process.env[name]
    else process.env[name] = value
  }
  try {
    return await fn()
  } finally {
    for (const [name, value] of previous) {
      if (value === undefined) delete process.env[name]
      else process.env[name] = value
    }
  }
}

// ---------------------------------------------------------------------------
// Telemetria, console e estado global.
// ---------------------------------------------------------------------------

export const events: string[] = []
export const logs: string[] = []
const originalConsole = { error: console.error, warn: console.warn, info: console.info, log: console.log }

/** Chamar em `beforeEach`: zera clientes, cookies, limitador por IP e telemetria; captura console. */
export function resetRouteTestState() {
  delete globals.__routeTestUserClient
  delete globals.__routeTestServiceClient
  globals.__routeTestServiceClientCalls = 0
  globals.__routeTestCookies = {}
  resetIpRateLimitForTests()
  events.length = 0
  logs.length = 0
  resetSecurityTelemetryForTests()
  setSecurityEventSinkForTests((_severity, line) => events.push(line))
  for (const level of ['error', 'warn', 'info', 'log'] as const) {
    console[level] = (...args: unknown[]) => logs.push(`${level} ${JSON.stringify(args)}`)
  }
}

/** Chamar em `afterEach`: devolve console, telemetria e fetch ao estado original. */
export function restoreRouteTestState() {
  const violations = networkViolations.splice(0)
  Object.assign(console, originalConsole)
  setSecurityEventSinkForTests(null)
  resetSecurityTelemetryForTests()
  delete globals.__routeTestUserClient
  delete globals.__routeTestServiceClient
  delete globals.__routeTestServiceClientCalls
  delete globals.__routeTestCookies
  globalThis.fetch = forbiddenFetch
  assert.deepEqual(violations, [], 'teste tentou rede real')
}

export function hasEvent(event: string, code?: string) {
  return events.some((line) => line.includes(`"event":"${event}"`) && (code === undefined || line.includes(`"code":"${code}"`)))
}

// ---------------------------------------------------------------------------
// Cenário clínico: sessão, membership, cookie, rate limit, banco e storage.
// ---------------------------------------------------------------------------

export type ClinicalSetupInput = {
  userId?: string | null
  authError?: unknown
  profileRole?: string | null
  memberships?: Array<{ clinic_id: string; role: string; status?: string }>
  clinics?: Array<{ id: string; status?: string }>
  cookieClinicId?: string
  rateLimit?: 'allowed' | 'limited' | 'unavailable'
  /** Linhas extras visíveis ao cliente do usuário (pets, laudos_pdf, tutores...). */
  tables?: Record<string, Row[]>
  tableErrors?: Record<string, RpcError>
  tableCounts?: Record<string, number>
  /** RPCs do cliente do usuário além de `consume_clinical_rate_limit`. */
  userRpc?: RpcHandler
  serviceRpc?: RpcHandler
  serviceStorage?: (bucket: string, method: StorageMethod, args: unknown[]) => StorageResult
}

export type ClinicalSetup = {
  user: FakeSupabase
  service: FakeSupabase
  serviceClientsCreated: () => number
  /** Chamadas do cliente do usuário a RPC que não é o contador de taxa. */
  userWriteRpcCalls: () => Array<{ name: string; args: Record<string, unknown> | undefined }>
  rateLimitCalls: () => Array<Record<string, unknown> | undefined>
}

export function setupClinical(input: ClinicalSetupInput = {}): ClinicalSetup {
  const userId = input.userId === undefined ? IDS.userA : input.userId
  const base = userId
    ? clinicTables({
      userId,
      profileRole: input.profileRole,
      memberships: input.memberships ?? [{ clinic_id: IDS.clinicA, role: 'vet' }],
      clinics: input.clinics ?? [{ id: IDS.clinicA }, { id: IDS.clinicB }],
    })
    : {}
  const user = createFakeSupabase({
    userId,
    authError: input.authError,
    tables: { ...base, ...(input.tables ?? {}) },
    tableErrors: input.tableErrors,
    tableCounts: input.tableCounts,
    rpc: (name, args) => {
      if (name === 'consume_clinical_rate_limit') {
        const state = input.rateLimit ?? 'allowed'
        if (state === 'unavailable') return { data: null, error: sentinelError('08006') }
        return { data: [{ allowed: state === 'allowed', retry_after_seconds: 17 }], error: null }
      }
      if (input.userRpc) return input.userRpc(name, args)
      return { data: null, error: { code: '42501', message: 'unexpected user rpc' } }
    },
  })
  const service = createFakeSupabase({
    rpc: input.serviceRpc ?? (() => ({ data: null, error: { code: '42501', message: 'service rpc not stubbed' } })),
    storage: input.serviceStorage,
  })
  globals.__routeTestUserClient = user.client
  globals.__routeTestServiceClient = service.client
  globals.__routeTestServiceClientCalls = 0
  globals.__routeTestCookies = input.cookieClinicId ? { vetdorim_active_clinic: input.cookieClinicId } : {}
  return {
    user,
    service,
    serviceClientsCreated: () => globals.__routeTestServiceClientCalls ?? 0,
    userWriteRpcCalls: () => user.rpcCalls().filter((call) => call.name !== 'consume_clinical_rate_limit'),
    rateLimitCalls: () => user.rpcCalls().filter((call) => call.name === 'consume_clinical_rate_limit').map((call) => call.args),
  }
}

/** Cron/health: só o cliente de serviço (nunca deve ser criado antes da autorização). */
export function setupServiceOnly(serviceRpc?: RpcHandler) {
  const service = createFakeSupabase({
    rpc: serviceRpc ?? (() => ({ data: null, error: { code: '42501', message: 'service rpc not stubbed' } })),
  })
  globals.__routeTestServiceClient = service.client
  globals.__routeTestServiceClientCalls = 0
  return { service, serviceClientsCreated: () => globals.__routeTestServiceClientCalls ?? 0 }
}

/**
 * Negação: nenhum efeito. Nenhum cliente service role criado, nenhuma RPC de
 * escrita (do usuário ou de serviço), nenhuma chamada ao storage.
 */
export function assertNothingWritten(ctx: ClinicalSetup, label = '') {
  assert.equal(ctx.serviceClientsCreated(), 0, `${label} cliente service role criado`)
  assert.deepEqual(ctx.service.rpcCalls(), [], `${label} RPC de serviço chamada`)
  assert.deepEqual(ctx.service.storageCalls(), [], `${label} storage chamado`)
  assert.deepEqual(ctx.userWriteRpcCalls(), [], `${label} RPC do usuário chamada`)
}

// ---------------------------------------------------------------------------
// Requisições e respostas.
// ---------------------------------------------------------------------------

export function jsonRequest(
  path: string,
  method: 'POST' | 'PATCH' | 'DELETE',
  body?: unknown,
  options: { origin?: string | null; secFetchSite?: string; contentType?: string; rawBody?: string } = {},
) {
  const headers: Record<string, string> = { host: HOST }
  if (options.origin !== null) headers.origin = options.origin ?? ORIGIN
  if (options.secFetchSite) headers['sec-fetch-site'] = options.secFetchSite
  const hasBody = body !== undefined || options.rawBody !== undefined
  if (hasBody) headers['content-type'] = options.contentType ?? 'application/json'
  return new Request(`${ORIGIN}${path}`, {
    method,
    headers,
    body: options.rawBody ?? (body === undefined ? undefined : JSON.stringify(body)),
  })
}

export function getRequest(path: string, headers: Record<string, string> = {}) {
  return new Request(`${ORIGIN}${path}`, { method: 'GET', headers: { host: HOST, ...headers } })
}

export const idParams = (id: string) => ({ params: Promise.resolve({ id }) })
export const petIdParams = (petId: string) => ({ params: Promise.resolve({ petId }) })

export async function readJson(response: Response) {
  const text = await response.text()
  return { text, body: JSON.parse(text) as Record<string, unknown> }
}

/** Corpo sem sentinela, sem stack, sem nome de tabela/SQL, sem `details`/`hint`. */
export function assertNoInternalDetail(text: string, label = '') {
  assert.doesNotMatch(text, new RegExp(SENTINEL), `${label} vazou a sentinela`)
  assert.doesNotMatch(text, /\n\s+at\s/, `${label} vazou stack`)
  assert.doesNotMatch(text, /laudos_pdf|clinic_memberships|public\.|relation|violates/, `${label} vazou detalhe do banco`)
}

/** Logs capturados sem a sentinela (mensagem, details, hint) nem os valores extras (PII sintética, segredos). */
export function assertLogsClean(extra: string[] = []) {
  const joined = logs.join('\n')
  for (const secret of [SENTINEL, ...extra]) {
    assert.ok(!joined.includes(secret), `log vazou ${secret}`)
  }
}

export function setCookies(response: Response) {
  return response.headers.getSetCookie()
}
