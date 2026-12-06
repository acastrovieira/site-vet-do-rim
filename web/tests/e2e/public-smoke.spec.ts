import { expect, test } from '@playwright/test'

test.describe('public website smoke', () => {
  test('privacy banner offers a real analytics opt-out', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.removeItem('vetdorim_analytics_consent')
      localStorage.removeItem('vetdorim_cookies_accepted')
    })
    await page.goto('/')

    await expect(page.getByRole('button', { name: /Somente necessários/i })).toBeVisible()
    await expect(page.getByRole('button', { name: /Aceitar analytics/i })).toBeVisible()
    await page.getByRole('button', { name: /Somente necessários/i }).click()

    await expect(page.getByRole('button', { name: /Aceitar analytics/i })).toHaveCount(0)
    await expect(page.evaluate(() => localStorage.getItem('vetdorim_analytics_consent'))).resolves.toBe('declined')
  })

  test('home renders primary navigation and CTAs', async ({ page }) => {
    if (test.info().retry === 0) throw new Error('sabotagem REL-FIX-007: só na 1ª tentativa')
    await page.goto('/')

    await expect(page).toHaveTitle(/Nefrologia|Veterin/i)
    await expect(page.getByRole('heading', { name: /Nefrologia|Urologia/i }).first()).toBeVisible()
    await expect(page.getByRole('link', { name: /Entrar|Login/i }).first()).toBeVisible()
    await expect(page.getByRole('link', { name: /Ferramentas/i }).first()).toBeVisible()
  })

  test('auth pages render usable forms without submitting credentials', async ({ page }) => {
    await page.goto('/auth/login')
    await expect(page.getByRole('heading', { name: /Entrar|Login/i })).toBeVisible()
    await expect(page.getByLabel(/email/i)).toBeVisible()
    await expect(page.getByRole('textbox', { name: /^Senha$/i })).toBeVisible()

    await page.goto('/auth/cadastro')
    await expect(page.getByRole('heading', { name: /Criar|Cadastro|Conta/i })).toBeVisible()
    await expect(page.getByLabel(/nome/i)).toBeVisible()
    await expect(page.getByLabel(/perfil/i)).toBeVisible()
  })

  // SITE-001 (AC7, AC8, AC14, AC17a): assinatura do kit do dono, uma vez por tela, link seguro em
  // nova aba, símbolo carregado. O destino externo nunca é acessado (sem clique aqui; o clique com
  // destino interceptado fica nas evidências do AC14).
  for (const path of ['/', '/ferramentas', '/ferramentas/estadiamento-iris', '/blog', '/legal/privacidade', '/auth/login', '/rota-inexistente-site-001']) {
    test(`development signature on ${path}`, async ({ page }) => {
      await page.goto(path)
      const signature = page.getByRole('link', { name: 'Desenvolvido por Anderflow Labs — abre em nova aba' })
      await expect(signature).toHaveCount(1)
      await signature.scrollIntoViewIfNeeded()
      await expect(signature).toBeVisible()
      await expect(signature).toHaveAttribute('href', 'https://anderflow.com')
      await expect(signature).toHaveAttribute('target', '_blank')
      const rel = (await signature.getAttribute('rel'))?.split(/\s+/) ?? []
      expect(rel).toEqual(expect.arrayContaining(['noopener', 'noreferrer']))
      const symbol = signature.locator('img')
      await expect(symbol).toHaveAttribute('src', '/brand/anderflow-af-fluido-symbol-mint.svg')
      await expect.poll(() => symbol.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBeGreaterThan(0)
      const box = await signature.boundingBox()
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(44)
    })
  }

  test('tools directory links to a public clinical calculator', async ({ page }) => {
    await page.goto('/ferramentas')
    await expect(page.getByRole('heading', { name: /Ferramentas/i })).toBeVisible()

    await page.getByRole('link', { name: /Estadiamento IRIS/i }).first().click()
    await expect(page).toHaveURL(/\/ferramentas\/estadiamento-iris/)
    await expect(page.getByRole('heading', { name: /Estadiamento IRIS/i })).toBeVisible()
  })
})
