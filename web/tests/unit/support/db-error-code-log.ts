/**
 * REL-FIX-053 (B-100): o campo `code` do erro do banco chega cru do JSON da
 * resposta (`@supabase/postgrest-js` entrega o `error` sem conferir), e cada
 * ponto de log das rotas deve gravar `{ code: safeLogCode(<erro>.code) }`.
 *
 * Aqui ficam a lista de casos (o mesmo `code` para os 20 pontos) e a captura
 * crua do `console.error`: a asserção do log compara com `deepEqual` a lista
 * inteira de chamadas, com os argumentos como a rota os passou (nada de
 * `includes` nem do `logs` serializado do harness, que deixam mutantes vivos).
 * Valores sintéticos, sem id, nome ou path real; todo literal de string deste
 * arquivo é ASCII (controle ou letra fora do ASCII, se um dia entrar numa
 * amostra, vai por escape `\u`).
 */
import assert from 'node:assert/strict'
import { logs, resetRouteTestState } from './route-test-harness.ts'

/** Rótulo do caso, valor do campo `code` no erro do banco, `code` esperado no log. */
export type DbErrorCodeCase = readonly [label: string, code: unknown, expected: string]

export const DB_ERROR_CODE_CASES: ReadonlyArray<DbErrorCodeCase> = [
  // Códigos legítimos do Postgres e do PostgREST: saem iguais (AC3).
  ['23505', '23505', '23505'],
  ['PGRST116', 'PGRST116', 'PGRST116'],
  // Ausente, nulo e vazio (AC4, D2 do @po).
  ['ausente', undefined, 'UNKNOWN'],
  ['null', null, 'UNKNOWN'],
  ['vazio', '', 'UNKNOWN'],
  // Forma estranha (AC2).
  ['300 caracteres', 'X'.repeat(300), 'UNKNOWN'],
  ['path de arquivo', 'Object not found: clinics/AAAA/laudos/BBBB/original.pdf', 'UNKNOWN'],
  ['texto livre', 'falha geral do gateway', 'UNKNOWN'],
  ['objeto', { detail: 'texto livre', nested: { a: 1 } }, 'UNKNOWN'],
  ['lista', ['a', 'b'], 'UNKNOWN'],
  ['number 500', 500, 'UNKNOWN'],
]

/**
 * Cópia do erro com outro `code` (ausente quando `undefined`). O cast local
 * `as never` deixa passar valor não string sem mexer no harness (D5 da
 * `REL-FIX-045`).
 */
export function withDbErrorCode(error: Record<string, unknown>, code: unknown): never {
  const copy: Record<string, unknown> = { ...error }
  if (code === undefined) delete copy.code
  else copy.code = code
  return copy as never
}

/** Troca o `console.error` só durante `fn` e devolve as chamadas com os argumentos crus. */
export async function captureConsoleError<T>(fn: () => Promise<T>): Promise<{ value: T; calls: unknown[][] }> {
  const calls: unknown[][] = []
  const previous = console.error
  console.error = (...args: unknown[]) => {
    calls.push(args)
  }
  try {
    return { value: await fn(), calls }
  } finally {
    console.error = previous
  }
}

/** O que o ponto responde hoje (caracterizado antes da troca) e a etiqueta do log. */
export type DbErrorCodePoint = { label: string; status: number; body: unknown }

/**
 * Roda os casos num ponto: estado zerado a cada caso, mesmo status e mesmo
 * corpo de hoje, exatamente uma chamada de `console.error` igual a
 * `[etiqueta, { code: esperado }]` e nenhuma outra linha de log.
 */
export async function assertDbErrorCodePoint(
  point: DbErrorCodePoint,
  run: (code: unknown) => Promise<Response>,
): Promise<void> {
  for (const [label, code, expected] of DB_ERROR_CODE_CASES) {
    resetRouteTestState()
    const { value: response, calls } = await captureConsoleError(() => run(code))
    assert.equal(response.status, point.status, `${label}: status`)
    assert.deepEqual(await response.json(), point.body, `${label}: corpo`)
    assert.deepEqual(calls, [[point.label, { code: expected }]], `${label}: argumentos crus do console.error`)
    assert.deepEqual(logs, [], `${label}: nenhuma outra linha de log`)
  }
}
