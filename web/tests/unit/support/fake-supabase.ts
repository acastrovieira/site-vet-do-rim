/**
 * Duble de teste do cliente Supabase para os testes de rota/handler (ITER-003,
 * ampliado na ITER-004 AC5).
 *
 * Só dados sintéticos. Suporta o subconjunto do query builder usado pelas
 * rotas: `from(t).select(cols, { count }).eq().in().order().limit()` com
 * término em `maybeSingle()`, `single()` ou `await` direto; `rpc(nome, args)`;
 * e `storage.from(bucket).{list,remove}`. Registra cada chamada para provar
 * ordem, filtros e ausência de efeitos colaterais.
 *
 * Falha fechado (estratégia §4.2, regra 4): qualquer método que a rota chame e
 * que o duble não implemente LANÇA erro, em vez de devolver sucesso silencioso.
 */

type Row = Record<string, unknown>
// `status`/`statusCode`: campos do `StorageError` do storage-js (REL-FIX-018).
type FakeError = {
  code?: string; message?: string; details?: string; hint?: string; name?: string; status?: number; statusCode?: string
}
type RpcResult = { data: unknown; error: FakeError | null }
export type StorageResult = { data: unknown; error: FakeError | null }
export type StorageMethod = 'list' | 'remove'

export type FakeSupabaseOptions = {
  userId?: string | null
  authError?: unknown
  tables?: Record<string, Row[]>
  tableErrors?: Record<string, FakeError>
  /** `count` devolvido quando o select pede `{ count: 'exact' }` (padrão: linhas filtradas). */
  tableCounts?: Record<string, number>
  rpc?: (name: string, args: Record<string, unknown> | undefined) => RpcResult | Promise<RpcResult>
  storage?: (bucket: string, method: StorageMethod, args: unknown[]) => StorageResult | Promise<StorageResult>
}

export type FakeSupabaseCall =
  | {
    kind: 'from'
    table: string
    filters: Array<[string, string, unknown]>
    /** `select`, `order` e `limit` na ordem em que a rota chamou. */
    modifiers: Array<[string, ...unknown[]]>
  }
  | { kind: 'rpc'; name: string; args: Record<string, unknown> | undefined }
  | { kind: 'getUser' }
  | { kind: 'storage'; bucket: string; method: StorageMethod; args: unknown[] }

export type FakeSupabase = {
  client: unknown
  calls: FakeSupabaseCall[]
  rpcCalls: () => Array<{ name: string; args: Record<string, unknown> | undefined }>
  storageCalls: () => Array<{ bucket: string; method: StorageMethod; args: unknown[] }>
  fromCalls: (table?: string) => Array<Extract<FakeSupabaseCall, { kind: 'from' }>>
}

/** Propriedades que o runtime consulta sozinho (await, JSON, inspeção) e não são chamadas da rota. */
const RUNTIME_PROBES = new Set(['then', 'toJSON', 'constructor', 'asymmetricMatch', 'nodeType', '$$typeof'])

/** Envolve um objeto do duble: propriedade inexistente acessada pela rota lança erro. */
export function failClosed<T extends object>(target: T, label: string): T {
  return new Proxy(target, {
    get(object, property, receiver) {
      if (typeof property === 'symbol' || Object.hasOwn(object, property) || RUNTIME_PROBES.has(property)) {
        return Reflect.get(object, property, receiver)
      }
      throw new Error(`fake supabase: ${label}.${property} não implementado`)
    },
  })
}

function applyFilters(rows: Row[], filters: Array<[string, string, unknown]>) {
  return rows.filter((row) => filters.every(([op, column, value]) => {
    if (op === 'eq') return row[column] === value
    if (op === 'in') return Array.isArray(value) && value.includes(row[column])
    return true
  }))
}

export function createFakeSupabase(options: FakeSupabaseOptions = {}): FakeSupabase {
  const calls: FakeSupabaseCall[] = []
  const tables = options.tables ?? {}

  function builder(table: string) {
    const filters: Array<[string, string, unknown]> = []
    const modifiers: Array<[string, ...unknown[]]> = []
    calls.push({ kind: 'from', table, filters, modifiers })
    let limit: number | null = null
    let countRequested = false

    const result = () => {
      const tableError = options.tableErrors?.[table]
      if (tableError) return { data: null, error: tableError, count: null }
      const rows = applyFilters(tables[table] ?? [], filters)
      const count = countRequested ? (options.tableCounts?.[table] ?? rows.length) : null
      return { data: limit === null ? rows : rows.slice(0, limit), error: null, count }
    }

    const chain = failClosed({
      select: (columns?: string, selectOptions?: { count?: string }) => {
        modifiers.push(['select', columns, selectOptions])
        if (selectOptions?.count) countRequested = true
        return chain
      },
      eq: (column: string, value: unknown) => {
        filters.push(['eq', column, value])
        return chain
      },
      in: (column: string, value: unknown) => {
        filters.push(['in', column, value])
        return chain
      },
      order: (column: string, orderOptions?: unknown) => {
        modifiers.push(['order', column, orderOptions])
        return chain
      },
      limit: (value: number) => {
        modifiers.push(['limit', value])
        limit = value
        return chain
      },
      maybeSingle: async () => {
        const { data, error } = result()
        if (error) return { data: null, error }
        return { data: (data as Row[])[0] ?? null, error: null }
      },
      single: async () => {
        const { data, error } = result()
        if (error) return { data: null, error }
        const [first] = data as Row[]
        return first
          ? { data: first, error: null }
          : { data: null, error: { code: 'PGRST116', message: 'no rows' } }
      },
      then: (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) =>
        Promise.resolve(result()).then(resolve, reject),
    }, `from('${table}')`)
    return chain
  }

  function storageBucket(bucket: string) {
    const call = (method: StorageMethod) => async (...args: unknown[]) => {
      calls.push({ kind: 'storage', bucket, method, args })
      if (!options.storage) throw new Error(`fake supabase: storage.${method} sem resposta configurada`)
      return options.storage(bucket, method, args)
    }
    return failClosed({ list: call('list'), remove: call('remove') }, `storage.from('${bucket}')`)
  }

  const client = failClosed({
    auth: failClosed({
      getUser: async () => {
        calls.push({ kind: 'getUser' })
        if (options.authError) return { data: { user: null }, error: options.authError }
        return { data: { user: options.userId ? { id: options.userId } : null }, error: null }
      },
    }, 'auth'),
    from: (table: string) => builder(table),
    rpc: async (name: string, args?: Record<string, unknown>) => {
      calls.push({ kind: 'rpc', name, args })
      if (!options.rpc) return { data: null, error: { code: 'PGRST202', message: 'rpc not stubbed' } }
      return options.rpc(name, args)
    },
    storage: failClosed({ from: (bucket: string) => storageBucket(bucket) }, 'storage'),
  }, 'client')

  return {
    client,
    calls,
    rpcCalls: () => calls.flatMap((call) => (call.kind === 'rpc' ? [{ name: call.name, args: call.args }] : [])),
    storageCalls: () => calls.flatMap((call) => (
      call.kind === 'storage' ? [{ bucket: call.bucket, method: call.method, args: call.args }] : []
    )),
    fromCalls: (table?: string) => calls.flatMap((call) => (
      call.kind === 'from' && (table === undefined || call.table === table) ? [call] : []
    )),
  }
}

export const SYNTHETIC = {
  userA: '00000000-0000-4000-8000-00000000000a',
  userB: '00000000-0000-4000-8000-00000000000b',
  clinicA: '00000000-0000-4000-8000-0000000000ca',
  clinicB: '00000000-0000-4000-8000-0000000000cb',
  tutorA: '00000000-0000-4000-8000-0000000000a1',
  petA: '00000000-0000-4000-8000-0000000000a2',
} as const

/** Tabelas mínimas para `authorizeServerRoles` + `listActiveUserClinics`. */
export function clinicTables(input: {
  userId: string
  profileRole?: string | null
  memberships?: Array<{ clinic_id: string; role: string; status?: string }>
  clinics?: Array<{ id: string; status?: string }>
}): Record<string, Row[]> {
  return {
    profiles: input.profileRole === null
      ? []
      : [{ id: input.userId, role: input.profileRole ?? 'vet' }],
    clinic_memberships: (input.memberships ?? []).map((membership) => ({
      user_id: input.userId,
      status: membership.status ?? 'active',
      clinic_id: membership.clinic_id,
      role: membership.role,
    })),
    clinics: (input.clinics ?? []).map((clinic) => ({
      id: clinic.id,
      nome: 'Clinica sintetica',
      status: clinic.status ?? 'active',
    })),
  }
}
