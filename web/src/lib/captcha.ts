/**
 * Captcha do Supabase Auth, pronto e dormente (ITER-003, AC15).
 *
 * O provedor (D7) é decisão do dono. O código aceita os dois provedores que o
 * Supabase Auth suporta (`hcaptcha` e `turnstile`) e só ativa quando as DUAS
 * variáveis públicas existem e são válidas. Sem elas, nada muda na tela nem nas
 * chamadas de Auth. O `secret` do provedor nunca entra no app: vai só ao painel
 * do Supabase pelo runbook.
 */

export type CaptchaProvider = 'turnstile' | 'hcaptcha'

export type CaptchaConfig = {
  provider: CaptchaProvider
  siteKey: string
}

export type CaptchaEnv = {
  NEXT_PUBLIC_CAPTCHA_PROVIDER?: string
  NEXT_PUBLIC_CAPTCHA_SITE_KEY?: string
}

const SITE_KEY_PATTERN = /^[A-Za-z0-9_-]{8,128}$/

export function resolveCaptchaConfig(env: CaptchaEnv): CaptchaConfig | null {
  const provider = env.NEXT_PUBLIC_CAPTCHA_PROVIDER?.trim().toLowerCase()
  const siteKey = env.NEXT_PUBLIC_CAPTCHA_SITE_KEY?.trim()
  if (provider !== 'turnstile' && provider !== 'hcaptcha') return null
  if (!siteKey || !SITE_KEY_PATTERN.test(siteKey)) return null
  return { provider, siteKey }
}

/**
 * Configuração lida no navegador. As variáveis `NEXT_PUBLIC_*` são embutidas no
 * build; por isso a leitura precisa ser literal (`process.env.NOME`).
 */
export function publicCaptchaConfig(): CaptchaConfig | null {
  return resolveCaptchaConfig({
    NEXT_PUBLIC_CAPTCHA_PROVIDER: process.env.NEXT_PUBLIC_CAPTCHA_PROVIDER,
    NEXT_PUBLIC_CAPTCHA_SITE_KEY: process.env.NEXT_PUBLIC_CAPTCHA_SITE_KEY,
  })
}

/** Origens que a CSP precisa liberar quando o captcha está ativo. */
export function captchaCspSources(config: CaptchaConfig | null) {
  if (!config) return { script: [], frame: [], style: [], connect: [] }
  if (config.provider === 'turnstile') {
    const origin = 'https://challenges.cloudflare.com'
    return { script: [origin], frame: [origin], style: [], connect: [] }
  }
  const origins = ['https://hcaptcha.com', 'https://*.hcaptcha.com']
  return { script: origins, frame: origins, style: origins, connect: origins }
}

export function captchaScriptUrl(provider: CaptchaProvider) {
  return provider === 'turnstile'
    ? 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    : 'https://js.hcaptcha.com/1/api.js?render=explicit&recaptchacompat=off'
}

export type CaptchaGate =
  | { ok: true; captchaToken?: string }
  | { ok: false; message: string }

export const CAPTCHA_REQUIRED_MESSAGE =
  'Conclua a verificação de segurança antes de continuar.'

/**
 * Decide o que entra em `options.captchaToken` nas chamadas de Auth.
 * Sem captcha configurado: nenhum token (comportamento atual). Com captcha:
 * o token é obrigatório e vai junto da chamada.
 */
export function resolveCaptchaGate(
  config: CaptchaConfig | null,
  token: string | null | undefined,
): CaptchaGate {
  if (!config) return { ok: true }
  const value = token?.trim()
  if (!value) return { ok: false, message: CAPTCHA_REQUIRED_MESSAGE }
  return { ok: true, captchaToken: value }
}

/** Acrescenta `captchaToken` às opções da chamada só quando houver token. */
export function withCaptchaToken<T extends Record<string, unknown>>(
  options: T,
  gate: Extract<CaptchaGate, { ok: true }>,
): T & { captchaToken?: string } {
  return gate.captchaToken ? { ...options, captchaToken: gate.captchaToken } : options
}
