/**
 * O que as páginas de erro do App Router podem logar e exibir
 * (`app/error.tsx`, `app/lab/error.tsx`; ITER-005, AC18).
 *
 * Só o `digest` (hash gerado pelo Next para correlacionar com o log do
 * servidor) e o nome do tipo. Nunca `message`, `stack` nem o valor lançado:
 * no Next 16 o valor vindo de Client Component pode não ser `Error` e pode
 * carregar dado de paciente.
 */

const DIGEST_PATTERN = /^[A-Za-z0-9_-]{1,64}$/
const TYPE_PATTERN = /^[A-Za-z][A-Za-z0-9_]{0,63}$/

/** Digest seguro para exibir ("Ref: …"), ou `null`. */
export function errorDigest(error: unknown): string | null {
  if (typeof error !== 'object' || error === null || !('digest' in error)) return null
  const digest = (error as { digest?: unknown }).digest
  return typeof digest === 'string' && DIGEST_PATTERN.test(digest) ? digest : null
}

function errorType(error: unknown): string {
  if (error === null) return 'null'
  if (error instanceof Error) return TYPE_PATTERN.test(error.name) ? error.name : 'Error'
  return typeof error
}

/** Contexto de log sem conteúdo: `{ digest, type }`. */
export function errorBoundaryLogContext(error: unknown): { digest: string; type: string } {
  return { digest: errorDigest(error) ?? 'unavailable', type: errorType(error) }
}
