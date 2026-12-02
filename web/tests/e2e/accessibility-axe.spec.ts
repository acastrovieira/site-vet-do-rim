import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { AXE_TAGS, expectDocumentTheme, expectNoAxeViolations, emulateColorScheme, type ColorScheme } from './axe-utils'
import { createFreePatientWithExams } from './free-lab-utils'

/**
 * ITER-005 (AC26; D8): axe (WCAG 2.0 A/AA e 2.1 A/AA) nas páginas e estados
 * públicos, nos temas claro e escuro. Grupo `public` de tests/e2e-groups.json.
 *
 * - Alvo: 0 violações. Exceção só por regra + página em `axe-exceptions.json`.
 * - Estados dinâmicos são alcançados pela interface (IRIS com resultado e com
 *   erro, formulários com erro, planilha com paciente e exames criados pela UI).
 * - Sem `bypassCSP`: `/auth/**` roda sob a CSP com nonce (classe A).
 * - Texto com `background-clip: text` (gradiente): o axe não mede (devolve
 *   "incomplete"); a cobertura desse texto é do teste `a11y-contrast-tokens`
 *   (AC2) e da sonda `scripts/a11y-contrast-probe.mjs`.
 * - Dados sintéticos, sem PII. O relatório traz regra e seletor, nunca o que foi
 *   digitado.
 */

type State = {
  id: string
  path: string
  /** Leva a página ao estado (depois do `goto`). */
  reach?: (page: Page) => Promise<void>
  /** Sem a preferência de cookies gravada (banner visível). */
  withConsentBanner?: boolean
}

async function scrollThrough(page: Page) {
  // Conteúdo com `whileInView` (framer-motion) só aparece depois de rolar.
  await page.evaluate(async () => {
    const step = Math.max(200, Math.floor(window.innerHeight * 0.8))
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y)
      await new Promise((resolve) => setTimeout(resolve, 60))
    }
    window.scrollTo(0, 0)
  })
}

async function fillIrisStage3(page: Page) {
  await page.getByRole('button', { name: 'Gato', exact: true }).click()
  await page.locator('#creatinina').fill('3.2')
  await page.locator('#sdma').fill('30')
  await page.locator('#upc').fill('0.7')
  await page.locator('#pressao').fill('165')
  await page.getByRole('button', { name: /Classificar faixa de estadiamento IRIS/i }).click()
  const result = page.getByTestId('iris-resultado')
  await expect(result.getByRole('heading', { level: 2, name: 'Estágio 3' })).toBeVisible()
  await expect(result.getByTestId('iris-aviso')).toBeVisible()
  await expect(page.locator('#iris-anuncio')).toContainText('Estágio 3')
}

const STATES: State[] = [
  { id: '/', path: '/', reach: scrollThrough },
  { id: '/#banner-de-cookies', path: '/', withConsentBanner: true },
  { id: '/ferramentas', path: '/ferramentas', reach: scrollThrough },
  { id: '/ferramentas/estadiamento-iris#vazio', path: '/ferramentas/estadiamento-iris' },
  { id: '/ferramentas/estadiamento-iris#resultado-estagio-3', path: '/ferramentas/estadiamento-iris', reach: fillIrisStage3 },
  {
    id: '/ferramentas/estadiamento-iris#erro',
    path: '/ferramentas/estadiamento-iris',
    reach: async (page) => {
      await page.getByRole('button', { name: /Classificar faixa de estadiamento IRIS/i }).click()
      await expect(page.locator('#creatinina')).toHaveAttribute('aria-invalid', 'true')
    },
  },
  {
    id: '/ferramentas/controle-de-peso#vazio',
    path: '/ferramentas/controle-de-peso',
  },
  {
    id: '/ferramentas/controle-de-peso#erro',
    path: '/ferramentas/controle-de-peso',
    reach: async (page) => {
      await page.getByRole('button', { name: /Registrar (primeiro )?peso/i }).first().click()
      await page.getByRole('button', { name: /Salvar Registro/i }).click()
      await expect(page.locator('#nomePaciente')).toHaveAttribute('aria-invalid', 'true')
    },
  },
  {
    id: '/ferramentas/injuria-renal-aguda#anonimo',
    path: '/ferramentas/injuria-renal-aguda',
    reach: async (page) => {
      const anonymousGate = page.getByRole('heading', { name: /Acesso restrito a profissionais/i })
      const validationErrorGate = page.getByRole('heading', { name: /Não foi possível validar seu acesso/i })
      await expect(anonymousGate.or(validationErrorGate)).toBeVisible({ timeout: 12_000 })
    },
  },
  { id: '/ferramentas/planilha-laboratorial#vazia', path: '/ferramentas/planilha-laboratorial' },
  {
    id: '/ferramentas/planilha-laboratorial#tabela',
    path: '/ferramentas/planilha-laboratorial',
    reach: async (page) => {
      await createFreePatientWithExams(page)
      await page.getByRole('tab', { name: /Laboratorial/ }).click()
      const scroller = page.locator('[aria-label^="Planilha evolutiva"]')
      await expect(scroller).toBeVisible()
      await expect(scroller.locator('tbody tr').first()).toBeVisible()
    },
  },
  {
    id: '/ferramentas/planilha-laboratorial#graficos',
    path: '/ferramentas/planilha-laboratorial',
    reach: async (page) => {
      await createFreePatientWithExams(page)
      await page.getByRole('tab', { name: /Gráficos/ }).click()
      const figure = page.getByRole('figure', { name: /Creatinina/ })
      await expect(figure).toBeVisible()
      await figure.locator('summary', { hasText: 'Ver dados do gráfico' }).click()
      await expect(figure.getByRole('table')).toBeVisible()
    },
  },
  {
    id: '/ferramentas/planilha-laboratorial#avancado',
    path: '/ferramentas/planilha-laboratorial',
    reach: async (page) => {
      await createFreePatientWithExams(page)
      await page.getByRole('tab', { name: /Avançado/ }).click()
      await expect(page.getByRole('tab', { name: /Avançado/ })).toHaveAttribute('aria-selected', 'true')
    },
  },
  { id: '/ferramentas/dieta-renal', path: '/ferramentas/dieta-renal' },
  { id: '/ferramentas/fluidoterapia', path: '/ferramentas/fluidoterapia' },
  { id: '/ferramentas/reposicao-eletrolitica', path: '/ferramentas/reposicao-eletrolitica' },
  { id: '/blog', path: '/blog' },
  { id: '/blog/estadiamento-iris-doenca-renal-cronica', path: '/blog/estadiamento-iris-doenca-renal-cronica' },
  { id: '/legal/privacidade', path: '/legal/privacidade' },
  { id: '/auth/login', path: '/auth/login' },
  { id: '/auth/cadastro#vazio', path: '/auth/cadastro' },
  {
    id: '/auth/cadastro#erro',
    path: '/auth/cadastro',
    reach: async (page) => {
      // Envio que passa a validação nativa e cai na política de senha: estado de
      // erro renderizado (o envio vazio só mostra o balão nativo, fora do DOM).
      await page.locator('input[name="full_name"]').fill('Pessoa Sintética')
      await page.locator('input[name="email"]').fill('pessoa.sintetica@example.test')
      await page.locator('select[name="role"]').selectOption('tutor')
      await page.locator('input[name="password"]').fill('senhasemnumeroX')
      await page.getByRole('button', { name: /Criar conta/i }).click()
      await expect(page.getByRole('alert').filter({ hasText: /senha|Preencha/i })).toBeVisible()
    },
  },
  { id: '/auth/recuperar-senha', path: '/auth/recuperar-senha' },
]

test.describe('axe: páginas e estados públicos (AC26)', () => {
  for (const theme of ['light', 'dark'] as const satisfies readonly ColorScheme[]) {
    for (const state of STATES) {
      test(`${state.id} [${theme}]`, async ({ page }, testInfo) => {
        if (!state.withConsentBanner) {
          await page.addInitScript(() => localStorage.setItem('vetdorim_analytics_consent', 'declined'))
        }
        await emulateColorScheme(page, theme)
        await page.goto(state.path)
        await expectDocumentTheme(page, theme)
        await expect(page.locator('h1').first()).toBeVisible()
        if (state.reach) await state.reach(page)
        await expectNoAxeViolations(page, testInfo, state.id, theme)
      })
    }
  }

  test('a CSP com nonce continua ativa em /auth/login enquanto o axe roda (sem bypassCSP)', async ({ page }) => {
    const response = await page.goto('/auth/login')
    const csp = response?.headers()['content-security-policy'] ?? ''
    expect(csp).toMatch(/script-src [^;]*'nonce-/)
    expect(csp).not.toMatch(/script-src [^;]*'unsafe-inline'/)

    // A injeção do axe não depende de script inline: o axe roda e avalia regras.
    const results = await new AxeBuilder({ page }).withTags([...AXE_TAGS]).analyze()
    expect(results.passes.length, 'o axe precisa ter avaliado regras na página').toBeGreaterThan(10)

    // E a CSP continua barrando script inline sem nonce na mesma página.
    const inlineRan = await page.evaluate(() => new Promise<boolean>((resolve) => {
      const marker = '__iter005_inline_probe__'
      const script = document.createElement('script')
      script.textContent = `window.${marker} = true`
      document.head.appendChild(script)
      setTimeout(() => resolve((window as unknown as Record<string, unknown>)[marker] === true), 100)
    }))
    expect(inlineRan, 'script inline sem nonce não pode executar sob a CSP da classe A').toBe(false)
  })

  // Limite conhecido do axe (verificado em 2026-12-02, axe 4.14.1): texto com
  // `background-clip: text` cai em "incomplete" ("background gradient"), nunca em
  // violação. A cobertura desse texto é do teste `a11y-contrast-tokens` (AC2) e
  // da sonda `scripts/a11y-contrast-probe.mjs`. Se este teste falhar, o axe passou
  // a medir o gradiente: revise a cobertura (e este comentário).
  test('o axe não mede texto com background-clip: text (coberto pelo AC2, não pelo axe)', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('vetdorim_analytics_consent', 'declined'))
    await page.goto('/ferramentas/estadiamento-iris')
    const marked = await page.evaluate(() => {
      let count = 0
      for (const element of document.querySelectorAll('h1 *, h1')) {
        const style = getComputedStyle(element)
        if (style.backgroundClip === 'text' && element.textContent?.trim()) {
          element.setAttribute('data-axe-clip', String(count))
          count += 1
        }
      }
      return count
    })
    expect(marked, 'o título do IRIS usa texto em gradiente').toBeGreaterThan(0)

    const results = await new AxeBuilder({ page }).include('[data-axe-clip]').withRules(['color-contrast']).analyze()
    expect(results.violations).toEqual([])
    const incomplete = results.incomplete.find((item) => item.id === 'color-contrast')
    expect(incomplete?.nodes.length ?? 0, 'texto em gradiente fica como "incomplete" no axe').toBeGreaterThan(0)
  })
})
