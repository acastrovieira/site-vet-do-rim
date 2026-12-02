import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const webRoot = resolve(import.meta.dirname, '../..')
const templatesDir = resolve(webRoot, '../supabase/templates')

const expectations = [
  ['recovery.html', 'recovery'],
  ['confirmation.html', 'signup'],
  ['email_change.html', 'email_change'],
  ['magic_link.html', 'magiclink'],
  ['invite.html', 'invite'],
] as const

test('auth email templates are branded Vet do Rim and link only to the intermediate confirmation page', () => {
  for (const [file, type] of expectations) {
    const html = readFileSync(resolve(templatesDir, file), 'utf8')
    assert.match(html, /Vet do Rim/)
    assert.match(html, /vetdorim\.com\.br/)
    assert.ok(
      html.includes(`{{ .SiteURL }}/auth/confirmar?token_hash={{ .TokenHash }}&type=${type}`),
      `${file} deve usar token_hash com type=${type} na página intermediária (ITER-003, AC18)`,
    )
    assert.doesNotMatch(html, /\/auth\/callback/, `${file} nao pode apontar para o callback GET`)
    assert.doesNotMatch(html, /supabase\.co/i, `${file} nao pode expor supabase.co`)
    assert.doesNotMatch(html, /ConfirmationURL/, `${file} nao pode usar ConfirmationURL`)
    assert.doesNotMatch(html, /<script/i)
  }
})

test('email token hashes are verified only by the POST handler with an allowlist and without leaking provider errors', () => {
  const callback = readFileSync(resolve(webRoot, 'src/app/auth/callback/route.ts'), 'utf8')
  const confirmation = readFileSync(resolve(webRoot, 'src/lib/auth-email-confirmation.ts'), 'utf8')
  const verify = readFileSync(resolve(webRoot, 'src/app/auth/confirmar/verificar/route.ts'), 'utf8')
  const shared = readFileSync(resolve(webRoot, 'src/lib/auth-callback.ts'), 'utf8')

  for (const type of ['recovery', 'signup', 'email_change', 'magiclink', 'invite', 'email']) {
    assert.match(confirmation, new RegExp(`'${type}'`))
  }
  assert.match(confirmation, /EMAIL_OTP_TYPE_SET\.has\(value\)/)
  assert.doesNotMatch(callback, /verifyOtp/)
  assert.match(verify, /auth\.verifyOtp\(\{ token_hash, type \}\)/)
  assert.match(shared, /notice=email_confirmado/)
  for (const source of [callback, confirmation, verify, shared]) {
    assert.doesNotMatch(source, /error\.message|console\.(?:error|warn|log)/)
  }
})

test('password recovery classifies email cooldown and rate limit errors', () => {
  const form = readFileSync(
    resolve(webRoot, 'src/app/auth/recuperar-senha/RecoverForm.tsx'),
    'utf8',
  )

  assert.match(form, /over_email_send_rate_limit/)
  assert.match(form, /only request this after/)
  assert.match(form, /60 segundos/)
})
