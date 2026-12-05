import { safeInternalRedirectPath } from './route-authorization.ts'
import { recordSecurityEvent } from './security-telemetry.ts'

/**
 * Link de e-mail com página intermediária (ITER-003, AC17/AC18, T-AU-1..4).
 *
 * O GET da página só renderiza um formulário com `token_hash`, `type` e `next`
 * em campos ocultos; nada consome o token. Só o POST (mesma origem estrita)
 * chama `verifyOtp`. A decisão fica nesta função pura para ser testada sem o
 * runtime do Next; o handler (`app/auth/confirmar/verificar/route.ts`) só
 * injeta as dependências e traduz o resultado em resposta.
 */

export const EMAIL_CONFIRMATION_PATH = '/auth/confirmar'
export const EMAIL_CONFIRMATION_VERIFY_PATH = '/auth/confirmar/verificar'

export const EMAIL_OTP_TYPES = [
  'recovery',
  'signup',
  'email_change',
  'magiclink',
  'invite',
  'email',
] as const

export type EmailOtpType = (typeof EMAIL_OTP_TYPES)[number]

const EMAIL_OTP_TYPE_SET: ReadonlySet<string> = new Set(EMAIL_OTP_TYPES)
const TOKEN_HASH_PATTERN = /^[A-Za-z0-9_-]{8,512}$/
const MAX_FORM_BYTES = 4 * 1024

export function isEmailOtpType(value: unknown): value is EmailOtpType {
  return typeof value === 'string' && EMAIL_OTP_TYPE_SET.has(value)
}

export type EmailConfirmationParams = {
  tokenHash: string
  type: EmailOtpType
  /** Caminho interno saneado ou '' (cai no destino padrão do papel). */
  next: string
}

type ParamSource = { get(name: string): string | null }

export function parseEmailConfirmationParams(params: ParamSource): EmailConfirmationParams | null {
  const tokenHash = params.get('token_hash')
  const type = params.get('type')
  if (!tokenHash || !TOKEN_HASH_PATTERN.test(tokenHash)) return null
  if (!isEmailOtpType(type)) return null
  return { tokenHash, type, next: safeInternalRedirectPath(params.get('next')) }
}

/**
 * URL da página intermediária a partir de um link com `token_hash` (link novo
 * que caiu em outro caminho ou link antigo para `/auth/callback`). Só os três
 * parâmetros conhecidos passam adiante; `next` é saneado.
 */
export function emailConfirmationRedirectUrl(source: { origin: string; searchParams: URLSearchParams }) {
  const target = new URL(EMAIL_CONFIRMATION_PATH, source.origin)
  const tokenHash = source.searchParams.get('token_hash')
  const type = source.searchParams.get('type')
  const next = safeInternalRedirectPath(source.searchParams.get('next'))
  if (tokenHash) target.searchParams.set('token_hash', tokenHash)
  if (type) target.searchParams.set('type', type)
  if (next) target.searchParams.set('next', next)
  return target
}

/**
 * Host esperado da origem estrita. Revisão adversarial ADV-09 (INFO-a): o
 * `x-forwarded-host` vem antes do `host`. Avaliado e mantido, sem env nova:
 *
 * - Não há fonte de configuração confiável para o host: `NEXT_PUBLIC_SITE_URL`
 *   tem padrões divergentes no código (`www.` em robots/sitemap, sem `www.` no
 *   layout) e não cobre os domínios de preview da Vercel; fixá-la quebraria o
 *   link de e-mail em preview ou no domínio alternativo.
 * - O cabeçalho só decide contra clientes que NÃO são navegador: um navegador
 *   não envia `x-forwarded-host` num POST de formulário, e um `fetch`
 *   cross-site com esse cabeçalho exige preflight CORS, que a rota não
 *   aprova; além disso `Sec-Fetch-Site` (cabeçalho proibido ao script) é
 *   conferido ANTES e recusa `cross-site`/`same-site`. Um cliente não
 *   navegador que forja os dois cabeçalhos só age em nome próprio (não há
 *   sessão de vítima a sequestrar), e ainda passa pelo rate limit.
 * - Na Vercel, a borda define `x-forwarded-host` com o host requisitado
 *   (premissa de plataforma NÃO verificada nesta sessão, sem rede externa;
 *   mesma premissa do `x-real-ip`, runbook §4.4).
 */
function expectedHost(request: Request) {
  const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim()
  const hostHeader = request.headers.get('host')?.trim()
  if (forwardedHost) return forwardedHost.toLowerCase()
  if (hostHeader) return hostHeader.toLowerCase()
  try {
    return new URL(request.url).host.toLowerCase()
  } catch {
    return ''
  }
}

/**
 * Mesma origem ESTRITA (T-AU-2, login-CSRF): exige `Origin` igual ao host ou
 * `Sec-Fetch-Site: same-origin`.
 *
 * `Origin: null` (AUTH-FIX-001): as páginas de `/auth` saem com
 * `Referrer-Policy: no-referrer` e, por isso, o navegador envia
 * `Origin: null` no POST de formulário da própria página. Esse valor só é
 * aceito quando `Sec-Fetch-Site` é exatamente `same-origin` (cabeçalho que o
 * script não consegue definir); `Origin: null` sem `Sec-Fetch-Site` continua
 * recusado.
 *
 * Recusa: `Sec-Fetch-Site` diferente de `same-origin` (com ou sem `Origin`
 * válido), `Origin` de outro host, `Origin: null` sem `Sec-Fetch-Site:
 * same-origin`, ausência de `Origin` e de `Sec-Fetch-Site`, ou só `Referer`.
 */
export function isStrictSameOriginPost(request: Request) {
  const secFetchSite = request.headers.get('sec-fetch-site')?.trim().toLowerCase()
  if (secFetchSite && secFetchSite !== 'same-origin') return false

  const origin = request.headers.get('origin')?.trim()
  if (origin) {
    if (origin.toLowerCase() === 'null') return secFetchSite === 'same-origin'
    const host = expectedHost(request)
    try {
      return Boolean(host) && new URL(origin).host.toLowerCase() === host
    } catch {
      return false
    }
  }
  return secFetchSite === 'same-origin'
}

export type RateLimitDecision =
  | { allowed: true }
  | { allowed: false; retryAfterSeconds: number; unavailable?: never }
  | { allowed: false; unavailable: true; retryAfterSeconds?: never }

export type EmailConfirmationDeps = {
  /**
   * Limite por cliente: memória por instância + contador distribuído sem
   * sessão (ITER-003 AC20, D10, escopo `auth_confirm`). Indisponível → 503.
   */
  checkRateLimit: () => Promise<RateLimitDecision>
  /** Única chamada que consome o token. */
  verifyOtp: (input: { token_hash: string; type: EmailOtpType }) => Promise<{ error: unknown }>
}

export type EmailConfirmationOutcome =
  | { kind: 'redirect'; path: string; recovery: boolean }
  | { kind: 'session'; explicitNext: string; allowConfirmedWithoutSession: boolean }
  | { kind: 'error'; status: 403 | 413 | 415 | 503; retryAfterSeconds?: never }
  | { kind: 'error'; status: 429; retryAfterSeconds: number }

const LOGIN_ERROR = { kind: 'redirect', path: '/auth/login?error=callback', recovery: false } as const

class FormTooLargeError extends Error {}

async function readBoundedForm(request: Request) {
  const declared = Number(request.headers.get('content-length') ?? '')
  if (Number.isFinite(declared) && declared > MAX_FORM_BYTES) throw new FormTooLargeError()
  if (!request.body) return new URLSearchParams()
  const reader = request.body.getReader()
  const decoder = new TextDecoder()
  let total = 0
  let raw = ''
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.byteLength
      if (total > MAX_FORM_BYTES) {
        await reader.cancel().catch(() => undefined)
        throw new FormTooLargeError()
      }
      raw += decoder.decode(value, { stream: true })
    }
    raw += decoder.decode()
  } finally {
    reader.releaseLock()
  }
  return new URLSearchParams(raw)
}

/**
 * Ordem: mesma origem → rate limit → tipo/tamanho do corpo → campos →
 * `verifyOtp`. Nenhum token, e-mail ou erro do provedor é registrado.
 */
export async function decideEmailConfirmation(
  request: Request,
  deps: EmailConfirmationDeps,
): Promise<EmailConfirmationOutcome> {
  if (!isStrictSameOriginPost(request)) {
    recordSecurityEvent({
      event: 'csrf_rejected',
      status: 403,
      layer: 'api',
      scope: 'auth_confirm',
      code: 'CSRF_REJECTED',
    })
    return { kind: 'error', status: 403 }
  }

  const rateLimit = await deps.checkRateLimit()
  if (!rateLimit.allowed) {
    // Falha fechada: sem contador não há verifyOtp (ITER-003, AC20).
    if (rateLimit.unavailable) return { kind: 'error', status: 503 }
    return { kind: 'error', status: 429, retryAfterSeconds: rateLimit.retryAfterSeconds }
  }

  const contentType = request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase()
  if (contentType !== 'application/x-www-form-urlencoded') {
    return { kind: 'error', status: 415 }
  }

  let form: URLSearchParams
  try {
    form = await readBoundedForm(request)
  } catch (error) {
    if (error instanceof FormTooLargeError) return { kind: 'error', status: 413 }
    return LOGIN_ERROR
  }

  const params = parseEmailConfirmationParams(form)
  if (!params) return LOGIN_ERROR

  let failed: boolean
  try {
    const { error } = await deps.verifyOtp({ token_hash: params.tokenHash, type: params.type })
    failed = Boolean(error)
  } catch {
    failed = true
  }

  if (failed) {
    // AC21: só o fato e o escopo; nunca token, tipo de erro, e-mail ou mensagem.
    recordSecurityEvent({
      event: 'auth_confirm_failed',
      status: 303,
      layer: 'auth',
      scope: 'auth_confirm',
      code: 'AUTH_CONFIRM_FAILED',
    })
  }

  if (params.type === 'recovery') {
    return failed
      ? { kind: 'redirect', path: '/auth/recuperar-senha?error=link_expirado', recovery: false }
      : { kind: 'redirect', path: '/auth/redefinir-senha', recovery: true }
  }
  if (failed) return LOGIN_ERROR
  return {
    kind: 'session',
    explicitNext: params.next,
    allowConfirmedWithoutSession: params.type === 'email_change',
  }
}
