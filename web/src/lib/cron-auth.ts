import { hasValidBearerSecret } from './operational-health.ts'

/** Tamanho mínimo do `CRON_SECRET` aceito pelas rotas de cron. */
export const CRON_SECRET_MIN_LENGTH = 32

export type CronAuthorizationResult =
  | { ok: true }
  | { ok: false; reason: 'misconfigured'; status: 503 }
  | { ok: false; reason: 'unauthorized'; status: 401 }

/**
 * Decide, sem efeitos colaterais, se uma chamada de cron pode prosseguir.
 * Mesmo contrato de `purge-claim-events`: segredo ausente ou com menos de 32
 * caracteres => 503 (nada executa); cabeçalho `Authorization: Bearer` ausente
 * ou diferente => 401. A comparação é em tempo constante (`hasValidBearerSecret`).
 */
export function authorizeCronRequest(
  authorizationHeader: string | null,
  cronSecret: string | undefined,
): CronAuthorizationResult {
  if (!cronSecret || cronSecret.length < CRON_SECRET_MIN_LENGTH) {
    return { ok: false, reason: 'misconfigured', status: 503 }
  }
  if (!hasValidBearerSecret(authorizationHeader, cronSecret)) {
    return { ok: false, reason: 'unauthorized', status: 401 }
  }
  return { ok: true }
}

export interface LaudoClaimRecoveryCounts {
  recovered: number
  failed: number
  orphansReleased: number
}

function count(value: unknown): number | null {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null
}

/**
 * Normaliza o retorno de `recover_expired_laudo_claims(p_limit)` —
 * `(recovered, failed, orphans_released)` — em contagens. Qualquer outra forma
 * é tratada como resposta inválida (null). Nunca repassa outro campo.
 */
export function parseLaudoClaimRecoveryRows(data: unknown): LaudoClaimRecoveryCounts | null {
  const row = Array.isArray(data) ? data[0] : data
  if (!row || typeof row !== 'object') return null
  const record = row as Record<string, unknown>
  const recovered = count(record.recovered)
  const failed = count(record.failed)
  const orphansReleased = count(record.orphans_released)
  if (recovered === null || failed === null || orphansReleased === null) return null
  return { recovered, failed, orphansReleased }
}

/** Lote por execução (a função aceita 1..500). */
export const LAUDO_CLAIM_RECOVERY_BATCH = 100
