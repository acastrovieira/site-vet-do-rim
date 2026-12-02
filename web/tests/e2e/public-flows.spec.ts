import { expect, test } from '@playwright/test'

const publicRoutes = [
  '/',
  '/blog',
  '/blog/estadiamento-iris-doenca-renal-cronica',
  '/blog/taxa-filtracao-glomerular-veterinaria',
  '/blog/manejo-nutricional-doenca-renal',
  '/ferramentas',
  '/ferramentas/controle-de-peso',
  '/ferramentas/dieta-renal',
  '/ferramentas/estadiamento-iris',
  '/ferramentas/planilha-laboratorial',
  '/legal/privacidade',
  '/legal/termos',
  '/auth/login',
  '/auth/cadastro',
  '/auth/recuperar-senha',
  '/portal',
]

const publicEntryRoutes = [
  '/',
  '/blog',
  '/ferramentas',
  '/legal/privacidade',
  '/legal/termos',
  '/portal',
]

async function expectNoHorizontalOverflow(page: import('@playwright/test').Page) {
  const hasOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1
  )
  expect(hasOverflow).toBe(false)
}

async function expectNoFrameworkOverlay(page: import('@playwright/test').Page) {
  const bodyText = await page.locator('body').innerText()
  expect(bodyText).not.toMatch(/Runtime Error|Build Error|Unhandled Runtime Error|Application error/i)
}

test.describe('public routes and CTA integrity', () => {
  for (const route of publicRoutes) {
    test(`${route} renders a stable public screen`, async ({ page }) => {
      await page.goto(route)

      await expect(page.locator('body')).toBeVisible()
      await expect(page.locator('h1').first()).toBeVisible()
      await expectNoFrameworkOverlay(page)
      await expectNoHorizontalOverflow(page)
    })
  }

  test('home primary CTAs route to live public destinations', async ({ page }) => {
    await page.goto('/')

    await expect(page.getByRole('link', { name: /Consultar faixas IRIS/i }).first()).toHaveAttribute(
      'href',
      '/ferramentas/estadiamento-iris'
    )
    const heroCta = page.locator('#hero-cta-primary')
    await expect(heroCta).toBeVisible()
    expect(await heroCta.evaluate((element) => getComputedStyle(element).display)).toMatch(/flex/)
    await expect(heroCta).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
    await expect(page.getByRole('link', { name: /Blog científico/i }).first()).toHaveAttribute('href', '/blog')
    await expect(page.getByRole('link', { name: /Ver todas as ferramentas/i })).toHaveAttribute('href', '/ferramentas')
    await expect(page.getByRole('link', { name: /Entrar no Lab Evolution/i })).toHaveAttribute('href', '/auth/login')
    await expect(page.getByRole('link', { name: /Acessar gratuitamente/i })).toHaveCount(0)
  })

  test('password reset page rejects a direct unverified visit', async ({ page }) => {
    await page.goto('/auth/redefinir-senha')

    await expect(page.getByText('Link de recuperação inválido ou expirado.', { exact: true })).toBeVisible()
    await expect(page.locator('input[type="password"]')).toHaveCount(0)
    await expectNoFrameworkOverlay(page)
  })

  test('password recovery completion rejects an anonymous request and clears its marker', async ({ request }) => {
    const response = await request.post('/auth/redefinir-senha/concluir')

    expect(response.status()).toBe(403)
    expect(response.headers()['cache-control']).toContain('no-store')
    expect(response.headers()['referrer-policy']).toBe('no-referrer')
    const setCookie = response.headers()['set-cookie'] ?? ''
    expect(setCookie).toContain('vetdorim_recovery_verified=')
    expect(setCookie).toMatch(/Max-Age=0/i)
    expect(setCookie).toMatch(/Path=\/auth\/redefinir-senha/i)
    await expect(response.json()).resolves.toMatchObject({
      ok: false,
      code: 'RECOVERY_NOT_AUTHORIZED',
    })
  })

  test('public entry pages do not expose broken internal links', async ({ page, request, baseURL }) => {
    test.setTimeout(60_000)
    const checked = new Set<string>()

    for (const route of publicEntryRoutes) {
      await page.goto(route)

      const hrefs = await page.locator('a[href]').evaluateAll((links) =>
        links
          .map((link) => link.getAttribute('href') ?? '')
          .filter((href) =>
            href.length > 0 &&
            !href.startsWith('#') &&
            !href.startsWith('mailto:') &&
            !href.startsWith('tel:') &&
            !href.startsWith('https://wa.me') &&
            !href.startsWith('https://www.instagram.com') &&
            !href.startsWith('https://www.iris-kidney.com')
          )
      )

      for (const href of hrefs) {
        const target = href.startsWith('http') ? href : new URL(href, baseURL).toString()
        const sameOrigin = baseURL ? target.startsWith(baseURL) : href.startsWith('/')
        const current = new URL(route, baseURL).toString()
        if (target === current) continue
        if (!sameOrigin || checked.has(target)) continue

        checked.add(target)
        const response = await request.get(target, { maxRedirects: 0, timeout: 15_000 })
        expect(response.status(), `${route} links to ${href}`).toBeLessThan(400)
      }
    }
  })

  // ITER-005, AC24 (SEC-003 da ITER-003): da página pública (classe B, CSP
  // estática) para /auth e /lab (classe A, CSP com nonce) a navegação é de
  // documento, sem prefetch nem busca RSC da classe A.
  test('header "Entrar" opens a new document and no RSC request for the authenticated area leaves the public page', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    const classA = /^\/(auth|lab|portal|dashboard|admin)(\/|$)/
    const rscToClassA: string[] = []
    const documentsToLogin: string[] = []
    page.on('request', (req) => {
      const url = new URL(req.url())
      const isRsc = url.searchParams.has('_rsc') || req.headers()['rsc'] === '1'
      if (isRsc && classA.test(url.pathname)) rscToClassA.push(url.pathname)
      if (req.resourceType() === 'document' && url.pathname === '/auth/login') documentsToLogin.push(url.pathname)
    })

    await page.goto('/')
    await page.waitForLoadState('networkidle')
    const nav = page.getByRole('navigation', { name: 'Navegação principal' })
    await nav.getByRole('link', { name: 'Lab Evolution', exact: true }).hover()
    const entrar = nav.getByRole('link', { name: 'Entrar', exact: true })
    await entrar.hover()
    await page.waitForLoadState('networkidle')
    expect(rscToClassA, 'prefetch/RSC da classe A a partir de página pública').toEqual([])

    await Promise.all([page.waitForURL(/\/auth\/login/), entrar.click()])
    await expect(page.locator('h1').first()).toBeVisible()
    expect(documentsToLogin.length, 'clique em Entrar precisa gerar requisição de documento').toBeGreaterThanOrEqual(1)
    // Já dentro de /auth/login (classe A), o prefetch A→A (ex.: /auth/cadastro) é permitido;
    // o que não pode é a própria navegação ter ido por RSC.
    expect(rscToClassA.filter((path) => path === '/auth/login' || path.startsWith('/lab'))).toEqual([])
  })
})
