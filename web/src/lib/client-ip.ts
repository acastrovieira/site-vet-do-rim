import { isIP } from 'node:net'

/**
 * IP do cliente para rate limit (ITER-003, D10, T-RL-2/A8).
 *
 * Só confia num cabeçalho quando a aplicação roda na Vercel (`VERCEL=1`,
 * variável de sistema da plataforma). Lá, usa `x-real-ip`, que a borda da
 * Vercel define com o IP de quem abriu a conexão (o mesmo valor que a
 * plataforma põe em `x-forwarded-for`, sobrescrevendo o enviado pelo cliente).
 * `x-forwarded-for` não é lido: fora da Vercel ele é do cliente, e atrás de
 * proxy pode vir encadeado.
 *
 * Fora da Vercel (local, CI, outro host) a chave é fixa (`unknown`): nenhum
 * cabeçalho enviado pelo cliente muda o balde. Valor ausente ou que não é IP
 * válido também vira `unknown` (balde compartilhado, mais restritivo).
 *
 * Não verificado nesta sessão contra a documentação viva da Vercel (rede de
 * saída bloqueada); o runbook da ITER-003 traz a conferência em preview.
 */
export const UNKNOWN_CLIENT_IP = 'unknown'

export type ClientIpEnv = { VERCEL?: string }

export function resolveClientIp(
  request: Request,
  env: ClientIpEnv = process.env as ClientIpEnv,
): string {
  if (env.VERCEL !== '1') return UNKNOWN_CLIENT_IP

  const raw = request.headers.get('x-real-ip')?.trim()
  if (!raw || raw.length > 45) return UNKNOWN_CLIENT_IP
  if (isIP(raw) === 0) return UNKNOWN_CLIENT_IP
  return raw.toLowerCase()
}
