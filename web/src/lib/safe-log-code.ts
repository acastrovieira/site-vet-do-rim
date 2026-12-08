// REL-FIX-045 (B-58): código vindo de serviço externo (ex.: `statusCode` do
// storage, lido do JSON de erro sem tipo nem tamanho garantidos) só vai ao log
// se tiver forma de código. O `typeof` vem antes do `test`, que converteria
// lista, número ou objeto em texto (e lançaria num `toString` que lança).
const SAFE_LOG_CODE_RE = /^[A-Za-z0-9_.-]{1,32}$/

/** Código de log: só string curta no alfabeto do código; qualquer outra coisa vira 'UNKNOWN'. */
export function safeLogCode(value: unknown): string {
  return typeof value === 'string' && SAFE_LOG_CODE_RE.test(value) ? value : 'UNKNOWN'
}
