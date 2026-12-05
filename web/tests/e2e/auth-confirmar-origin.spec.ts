import { expect, test } from '@playwright/test'

// AUTH-FIX-001 (AC1): o clique no botão de /auth/confirmar, em navegador real,
// não pode ser recusado pela checagem de origem. A página sai com
// `Referrer-Policy: no-referrer`, então o Chromium envia `Origin: null` com
// `Sec-Fetch-Site: same-origin` no POST do formulário. Sem token real e sem
// Supabase: sem o contador de rate limit, a resposta esperada é a página 503
// "Acesso temporariamente indisponível", que só aparece depois da checagem de
// origem. A ausência de `csrf_rejected` é provada no teste unitário
// (tests/unit/iter003-auth-email-confirmation.test.ts).

const TOKEN_HASH = 'pkce_0123456789abcdef0123456789abcdef'

test('o botão de /auth/confirmar passa da checagem de origem (não devolve 403)', async ({ page, context }) => {
  const sentHeaders = new Map<string, Record<string, string>>()
  const postIds = new Set<string>()
  const cdp = await context.newCDPSession(page)
  await cdp.send('Network.enable')
  cdp.on('Network.requestWillBeSent', (event) => {
    if (event.request.method === 'POST' && new URL(event.request.url).pathname === '/auth/confirmar/verificar') {
      postIds.add(event.requestId)
    }
  })
  cdp.on('Network.requestWillBeSentExtraInfo', (event) => {
    sentHeaders.set(
      event.requestId,
      Object.fromEntries(Object.entries(event.headers).map(([key, value]) => [key.toLowerCase(), String(value)])),
    )
  })

  const pageResponse = await page.goto(`/auth/confirmar?token_hash=${TOKEN_HASH}&type=recovery`)
  expect(pageResponse?.headers()['referrer-policy']).toBe('no-referrer')

  const [postResponse] = await Promise.all([
    page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname === '/auth/confirmar/verificar',
    ),
    page.getByRole('button', { name: 'Continuar para nova senha' }).click(),
  ])
  await page.waitForLoadState('domcontentloaded')

  expect(postResponse.status()).not.toBe(403)
  await expect(page.locator('body')).not.toContainText('Request rejected')
  await expect(page.getByRole('heading', { name: 'Acesso temporariamente indisponível' })).toBeVisible()

  // Pré-condição do cenário: o navegador enviou de fato `Origin: null` com
  // `Sec-Fetch-Site: same-origin` (o caso que antes recebia 403).
  const [postId] = [...postIds]
  const headers = postId ? sentHeaders.get(postId) : undefined
  expect(headers?.origin).toBe('null')
  expect(headers?.['sec-fetch-site']).toBe('same-origin')
})
