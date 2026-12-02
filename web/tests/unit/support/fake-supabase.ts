/**
 * Duble de teste do cliente Supabase para os testes de rota/handler (ITER-003).
 *
 * Só dados sintéticos. Suporta o subconjunto do query builder usado pelas
 * rotas clínicas: `from(t).select().eq().in().order().limit()` com término em
 * `maybeSingle()`, `single()` ou `await` direto, e `rpc(nome, args)`.
 * Registra cada chamada para provar ordem e ausência de efeitos colaterais.
 */

type Row = Record<string, unknown>
type RpcResult = { data: unknown; error: { code?: string; message?: string; details?: string; hint?: string } | null }

export type FakeSupabaseOptions = {
  userId?: string | null
  authError?: unknown
  tables?: Record<string, Row[]>
  tableErrors?: Record<string, { code?: string; message?: string }>
  rpc?: (name: string, args: Record<string, unknown> | undefined) => RpcResult | Promise<RpcResult>
}

export type FakeSupabaseCall =
  | { kind: 'from'; table: string; filters: Array<[string, string, unknown]> }
  | { kind: 'rpc'; name: string; args: Record<string, unknown> | undefined }
  | { kind: 'getUser' }

export type FakeSupabase = {
  client: unknown
  calls: FakeSupabaseCall[]
  rpcCalls: () => Array<{ name: string; args: Record<string, unknown> | undefined }>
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
    calls.push({ kind: 'from', table, filters })
    let limit: number | null = null

    const result = () => {
      const tableError = options.tableErrors?.[table]
      if (tableError) return { data: null, error: tableError }
      const rows = applyFilters(tables[table] ?? [], filters)
      return { data: limit === null ? rows : rows.slice(0, limit), error: null }
    }

    const chain = {
      select: () => chain,
      eq: (column: string, value: unknown) => {
        filters.push(['eq', column, value])
        return chain
      },
      in: (column: string, value: unknown) => {
        filters.push(['in', column, value])
        return chain
      },
      order: () => chain,
      limit: (value: number) => {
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
    }
    return chain
  }

  const client = {
    auth: {
      getUser: async () => {
        calls.push({ kind: 'getUser' })
        if (options.authError) return { data: { user: null }, error: options.authError }
        return { data: { user: options.userId ? { id: options.userId } : null }, error: null }
      },
    },
    from: (table: string) => builder(table),
    rpc: async (name: string, args?: Record<string, unknown>) => {
      calls.push({ kind: 'rpc', name, args })
      if (!options.rpc) return { data: null, error: { code: 'PGRST202', message: 'rpc not stubbed' } }
      return options.rpc(name, args)
    },
  }

  return {
    client,
    calls,
    rpcCalls: () => calls.flatMap((call) => (call.kind === 'rpc' ? [{ name: call.name, args: call.args }] : [])),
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
