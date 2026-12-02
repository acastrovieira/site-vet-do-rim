import { isIP } from 'node:net'
import { recordSecurityEvent } from './security-telemetry.ts'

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

export type ClientIpEnv = { VERCEL?: string; VERCEL_ENV?: string }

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

/** Os 8 grupos de 16 bits de um IPv6 válido (já conferido por `isIP`). */
function ipv6Groups(ip: string): number[] | null {
  let address = ip.toLowerCase()
  const zone = address.indexOf('%')
  if (zone !== -1) address = address.slice(0, zone)

  // Sufixo IPv4 embutido (`::ffff:203.0.113.7`) vira dois grupos de 16 bits.
  const lastColon = address.lastIndexOf(':')
  const tail = address.slice(lastColon + 1)
  if (tail.includes('.')) {
    const octets = tail.split('.').map(Number)
    if (octets.length !== 4 || octets.some((o) => !Number.isInteger(o) || o < 0 || o > 255)) return null
    address = `${address.slice(0, lastColon + 1)}${((octets[0] << 8) | octets[1]).toString(16)}:${((octets[2] << 8) | octets[3]).toString(16)}`
  }

  const halves = address.split('::')
  if (halves.length > 2) return null
  const parse = (part: string) => (part === '' ? [] : part.split(':').map((group) => Number.parseInt(group, 16)))
  const head = parse(halves[0])
  const rest = halves.length === 2 ? parse(halves[1]) : []
  const missing = 8 - head.length - rest.length
  if (halves.length === 1 ? head.length !== 8 : missing < 1) return null
  const groups = halves.length === 2 ? [...head, ...Array<number>(missing).fill(0), ...rest] : head
  if (groups.some((group) => !Number.isInteger(group) || group < 0 || group > 0xffff)) return null
  return groups
}

/**
 * Chave de rate limit a partir do IP resolvido (revisão adversarial ADV-04 b).
 *
 * - IPv4: o endereço inteiro.
 * - IPv4 mapeado em IPv6 (`::ffff:a.b.c.d`): o IPv4, para não dar ao mesmo
 *   cliente duas chaves.
 * - IPv6: o prefixo /64 canônico (`2001:db8:1:2::/64`). Um assinante recebe
 *   em geral um /64 inteiro; chavear pelo /128 daria 2^64 baldes a um único
 *   cliente (contorna o limite e enche a tabela do contador).
 * - `unknown` (ou qualquer valor não IP): inalterado.
 *
 * Aplicada antes do HMAC/hash: o endereço bruto continua sem sair do processo.
 */
export function rateLimitClientKey(ip: string): string {
  const version = isIP(ip)
  if (version === 4) return ip
  if (version !== 6) return ip
  const groups = ipv6Groups(ip)
  if (!groups) return UNKNOWN_CLIENT_IP
  const isMappedV4 = groups.slice(0, 5).every((group) => group === 0) && groups[5] === 0xffff
  if (isMappedV4) {
    return [groups[6] >> 8, groups[6] & 0xff, groups[7] >> 8, groups[7] & 0xff].join('.')
  }
  return `${groups.slice(0, 4).map((group) => group.toString(16)).join(':')}::/64`
}

// Uma requisição passa pelas duas camadas (memória e contador distribuído):
// o evento de IP não resolvido sai uma vez só por requisição.
const unresolvedReported = new WeakSet<Request>()

/**
 * IP resolvido e normalizado para a chave de rate limit. Se o IP não puder ser
 * resolvido na implantação de PRODUÇÃO da Vercel (`VERCEL_ENV=production`),
 * registra o evento crítico `client_ip_unresolved` (escopo + código fixo, sem
 * cabeçalho nem IP): o balde único `unknown` continua valendo (não há chave
 * alternativa segura), mas o problema de plataforma deixa de ser silencioso.
 * Local/CI/preview não registram (lá `unknown` é o esperado).
 */
export function resolveRateLimitClientKey(
  request: Request,
  scope: string,
  env: ClientIpEnv = process.env as ClientIpEnv,
): string {
  const ip = resolveClientIp(request, env)
  if (ip === UNKNOWN_CLIENT_IP) {
    if (env.VERCEL_ENV === 'production' && !unresolvedReported.has(request)) {
      unresolvedReported.add(request)
      recordSecurityEvent({
        event: 'client_ip_unresolved',
        status: 500,
        layer: 'rate_limit_ip',
        scope,
        code: 'CLIENT_IP_UNRESOLVED',
      })
    }
    return UNKNOWN_CLIENT_IP
  }
  return rateLimitClientKey(ip)
}
