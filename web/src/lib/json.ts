import type { Json } from '../types/database.ts'

/**
 * ITER-004 (AC11): ponte tipada entre objetos de domínio (interfaces como
 * `ResultadoIA`, que o TypeScript não aceita como `Json` por não terem
 * assinatura de índice) e os argumentos `jsonb` das RPCs, sem `as unknown as`.
 *
 * Aceita exatamente o que `Json` descreve e o que `JSON.stringify` (usado pelo
 * supabase-js) serializa sem perda silenciosa: string, number, boolean, null,
 * arrays de `Json` e objetos simples cujas propriedades são `Json` ou
 * `undefined` (omitidas na serialização, como no tipo `Json`). Recusa função,
 * símbolo, bigint, `undefined` dentro de array, instância de classe (Date,
 * Map...) e referência circular.
 */
export function isJson(value: unknown): value is Json {
  return isJsonValue(value, new Set())
}

function isJsonValue(value: unknown, ancestors: Set<object>): boolean {
  if (value === null) return true
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return true
  if (typeof value !== 'object') return false

  const node: object = value
  if (ancestors.has(node)) return false
  ancestors.add(node)
  try {
    if (Array.isArray(node)) return node.every((item) => isJsonValue(item, ancestors))
    const prototype = Object.getPrototypeOf(node)
    if (prototype !== Object.prototype && prototype !== null) return false
    return Object.values(node).every((item) => item === undefined || isJsonValue(item, ancestors))
  } finally {
    ancestors.delete(node)
  }
}

/**
 * Devolve o MESMO valor (sem cópia) tipado como `Json`, ou lança `TypeError`
 * se ele não for serializável como JSON. Para dado válido o payload enviado à
 * RPC é idêntico ao de antes; para inválido, a rota cai no `catch` dela antes
 * de chamar o banco.
 */
export function toRpcJson(value: unknown): Json {
  if (!isJson(value)) throw new TypeError('Valor não serializável como JSON para a RPC')
  return value
}
