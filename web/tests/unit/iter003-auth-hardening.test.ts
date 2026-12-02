import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'
import {
  CAPTCHA_REQUIRED_MESSAGE,
  captchaScriptUrl,
  resolveCaptchaConfig,
  resolveCaptchaGate,
  withCaptchaToken,
} from '../../src/lib/captcha.ts'
import {
  PASSWORD_MIN_LENGTH,
  PASSWORD_REQUIREMENTS_HINT,
  passwordPolicyError,
} from '../../src/lib/password-policy.ts'

// ITER-003 (AC14 a AC16, D5, D7). Sem MFA (decisão do dono).

const webRoot = resolve(import.meta.dirname, '../..')
const repoRoot = resolve(webRoot, '..')

/** Lê `chave = valor` de uma seção TOML exata (parser mínimo, só o necessário). */
function tomlSection(source: string, section: string) {
  const lines = source.split(/\r?\n/)
  const values = new Map<string, string>()
  let current: string | null = null
  for (const raw of lines) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue
    const header = line.match(/^\[([^\]]+)\]$/)
    if (header) {
      current = header[1].trim()
      continue
    }
    if (current !== section) continue
    const pair = line.match(/^([A-Za-z0-9_]+)\s*=\s*(.+)$/)
    if (pair) values.set(pair[1], pair[2].trim())
  }
  return values
}

const config = readFileSync(resolve(repoRoot, 'supabase/config.toml'), 'utf8')

test('[consistência] config.toml keeps the D5 Auth posture for local/CI', () => {
  const auth = tomlSection(config, 'auth')
  assert.equal(auth.get('minimum_password_length'), String(PASSWORD_MIN_LENGTH))
  assert.ok(Number(auth.get('minimum_password_length')) >= 10)
  assert.equal(auth.get('password_requirements'), '"lower_upper_letters_digits"')
  assert.equal(auth.get('enable_anonymous_sign_ins'), 'false')

  const email = tomlSection(config, 'auth.email')
  assert.equal(email.get('enable_confirmations'), 'true')
  assert.equal(email.get('double_confirm_changes'), 'true')
  assert.equal(email.get('secure_password_change'), 'true')
  assert.ok(Number(email.get('otp_expiry')) > 0 && Number(email.get('otp_expiry')) <= 1800)
  assert.equal(email.get('max_frequency'), '"60s"')

  // AC16: nenhum limite de e-mail é elevado antes do SMTP próprio.
  const rateLimit = tomlSection(config, 'auth.rate_limit')
  assert.ok(Number(rateLimit.get('email_sent')) <= 2)
  assert.equal(tomlSection(config, 'auth.email.smtp').size, 0, 'SMTP fica comentado até D9')
  assert.match(config, /^# \[auth\.email\.smtp\]$/m)
  assert.match(config, /^# pass = "env\(SUPABASE_AUTH_SMTP_PASSWORD\)"$/m)

  // MFA fora de escopo (decisão do dono): nenhum fator habilitado aqui.
  for (const factor of ['totp', 'phone', 'web_authn']) {
    const section = tomlSection(config, `auth.mfa.${factor}`)
    assert.notEqual(section.get('enroll_enabled'), 'true', factor)
    assert.notEqual(section.get('verify_enabled'), 'true', factor)
  }
})

test('password policy mirrors config.toml with Portuguese messages', () => {
  assert.equal(PASSWORD_MIN_LENGTH, 10)
  assert.match(PASSWORD_REQUIREMENTS_HINT, /10 caracteres/)
  assert.match(PASSWORD_REQUIREMENTS_HINT, /maiúscula/)
  assert.equal(passwordPolicyError('Abcdefghi1'), null)
  assert.equal(passwordPolicyError('Senha-Forte-2026'), null)
  assert.match(passwordPolicyError('Abcdefgh1') ?? '', /10 caracteres/)
  assert.match(passwordPolicyError('abcdefghij1') ?? '', /maiúscula/)
  assert.match(passwordPolicyError('ABCDEFGHIJ1') ?? '', /minúscula/)
  assert.match(passwordPolicyError('Abcdefghijk') ?? '', /número/)
  assert.match(passwordPolicyError('A'.repeat(64) + 'a1' + 'x'.repeat(70)) ?? '', /128/)
  assert.equal(passwordPolicyError(''), passwordPolicyError('a'))
})

test('captcha stays dormant without the public site key and sends the token when configured', () => {
  assert.equal(resolveCaptchaConfig({}), null)
  assert.equal(resolveCaptchaConfig({ NEXT_PUBLIC_CAPTCHA_PROVIDER: 'turnstile' }), null)
  assert.equal(resolveCaptchaConfig({ NEXT_PUBLIC_CAPTCHA_SITE_KEY: '0x4AAAAAAAsynthetic' }), null)
  assert.equal(resolveCaptchaConfig({ NEXT_PUBLIC_CAPTCHA_PROVIDER: 'recaptcha', NEXT_PUBLIC_CAPTCHA_SITE_KEY: '0x4AAAAAAAsynthetic' }), null)
  assert.equal(resolveCaptchaConfig({ NEXT_PUBLIC_CAPTCHA_PROVIDER: 'turnstile', NEXT_PUBLIC_CAPTCHA_SITE_KEY: 'bad key"' }), null)
  const turnstile = resolveCaptchaConfig({ NEXT_PUBLIC_CAPTCHA_PROVIDER: 'Turnstile', NEXT_PUBLIC_CAPTCHA_SITE_KEY: '0x4AAAAAAAsynthetic' })
  assert.deepEqual(turnstile, { provider: 'turnstile', siteKey: '0x4AAAAAAAsynthetic' })
  assert.match(captchaScriptUrl('turnstile'), /^https:\/\/challenges\.cloudflare\.com\//)
  assert.match(captchaScriptUrl('hcaptcha'), /^https:\/\/js\.hcaptcha\.com\//)

  // Sem variável: nenhuma exigência e nenhuma chave nova nas opções.
  const dormant = resolveCaptchaGate(null, 'ignored')
  assert.deepEqual(dormant, { ok: true })
  assert.ok(dormant.ok)
  assert.deepEqual(withCaptchaToken({ emailRedirectTo: 'x' }, dormant), { emailRedirectTo: 'x' })
  assert.equal('captchaToken' in withCaptchaToken({}, dormant), false)

  // Com variável: token obrigatório e enviado.
  assert.deepEqual(resolveCaptchaGate(turnstile, null), { ok: false, message: CAPTCHA_REQUIRED_MESSAGE })
  assert.deepEqual(resolveCaptchaGate(turnstile, '   '), { ok: false, message: CAPTCHA_REQUIRED_MESSAGE })
  const active = resolveCaptchaGate(turnstile, 'tok-123')
  assert.deepEqual(active, { ok: true, captchaToken: 'tok-123' })
  assert.deepEqual(withCaptchaToken({ emailRedirectTo: 'x' }, active as { ok: true; captchaToken?: string }), {
    emailRedirectTo: 'x',
    captchaToken: 'tok-123',
  })
})
