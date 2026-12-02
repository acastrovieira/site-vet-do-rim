// ITER-005 (Onda 0b, AC22 insumo): MEDIÇÃO da linha de base do axe nas rotas e
// estados públicos do plano `docs/qa/plano-axe-ITER-005.md`, nos temas claro e
// escuro. Este spec NÃO falha por violação: ele só mede e grava um resumo.
// Por isso fica no grupo `a11y-baseline` (fora do CI) e não no `public`.
// O spec que exige zero violações (AC22) é outro, escrito na Onda 5.
//
// Uso (de dentro de web/, depois de `npm run build`):
//   A11Y_BASELINE_OUT=<dir> PLAYWRIGHT_USE_PRODUCTION_SERVER=1 \
//     node scripts/run-e2e-group.mjs a11y-baseline --workers=1
//
// Sem PII: o resumo guarda só regra, impacto, contagem de nós e seletor CSS.
// Nunca guarda `html`, `failureSummary` nem texto digitado. Dados sintéticos.
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']
const THEMES = ['light', 'dark'] as const
type Theme = (typeof THEMES)[number]

type Scenario = {
  id: string
  route: string
  /** Sem consentimento gravado: o banner de cookies aparece. */
  withCookieBanner?: boolean
  setup?: (page: Page) => Promise<void>
}

// Tela única de IRIS (ITER-005 Onda 4, D2): os antigos estados `tfg-*` migraram para
// /ferramentas/estadiamento-iris; /ferramentas/calculadora-tfg é só redirecionamento 308
// (asserção em iris-unificada.spec.ts, fora do axe).
async function submitIris(
  page: Page,
  species: 'Cão' | 'Gato',
  values: { creat: string; sdma?: string; upc?: string; pas?: string },
  expectedTitle: RegExp,
) {
  await page.getByRole('button', { name: species, exact: true }).click()
  await page.getByRole('spinbutton', { name: /^Creatinina sérica/ }).fill(values.creat)
  if (values.sdma) await page.getByRole('spinbutton', { name: /^SDMA/ }).fill(values.sdma)
  if (values.upc) await page.getByRole('spinbutton', { name: /^Razão UPC/ }).fill(values.upc)
  if (values.pas) await page.getByRole('spinbutton', { name: /^Pressão arterial sistólica/ }).fill(values.pas)
  await page.getByRole('button', { name: /Classificar faixa/i }).click()
  await expect(page.getByRole('heading', { level: 2, name: expectedTitle })).toBeVisible()
  await expect(page.getByText('O resultado precisa ser confirmado pelo médico-veterinário.', { exact: true })).toBeVisible()
}

const IRIS_STAGE3 = { creat: '3.5', sdma: '30', upc: '0.7', pas: '165' }

async function openWeightForm(page: Page) {
  await page.getByRole('button', { name: /Registrar primeiro peso/i }).click()
  await expect(page.locator('#nomePaciente')).toBeVisible()
}

async function createFreePatient(page: Page) {
  await page.getByRole('button', { name: /Cadastrar Primeiro Paciente|Novo Paciente/i }).first().click()
  await page.getByLabel('Nome do Pet (obrigatório)', { exact: true }).fill('Rex E2E')
  await page.getByLabel('Nome do Tutor (obrigatório)', { exact: true }).fill('Tutor E2E')
  await page.getByRole('button', { name: /Salvar Paciente/i }).click()
  await expect(page.getByRole('heading', { name: 'Rex E2E', exact: true })).toBeVisible()
}

async function createFreeExam(page: Page, date: string, value: string) {
  await page.getByRole('button', { name: /Adicionar Exame/i }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await page.locator('#free-exam-date').fill(date)
  await page.getByLabel('Parâmetro 1', { exact: true }).fill('Ureia')
  await page.getByLabel(/^Valor do parâmetro/).first().fill(value)
  await page.getByRole('button', { name: /Salvar Exame/i }).click()
  await expect(dialog).toBeHidden()
}

const SCENARIOS: Scenario[] = [
  { id: 'home', route: '/' },
  { id: 'home-cookie-banner', route: '/', withCookieBanner: true },
  { id: 'blog', route: '/blog' },
  { id: 'ferramentas', route: '/ferramentas' },
  { id: 'iris-carga', route: '/ferramentas/estadiamento-iris' },
  {
    id: 'iris-erro',
    route: '/ferramentas/estadiamento-iris',
    setup: async (page) => {
      await page.getByRole('button', { name: /Classificar faixa/i }).click()
      await expect(page.getByText('Selecione a espécie')).toBeVisible()
      await expect(page.getByText('Creatinina inválida (0–30 mg/dL)')).toBeVisible()
    },
  },
  {
    id: 'iris-estagio1',
    route: '/ferramentas/estadiamento-iris',
    setup: (page) => submitIris(page, 'Cão', { creat: '1.0' }, /^Estágio 1 — /),
  },
  {
    id: 'iris-estagio3-tutor',
    route: '/ferramentas/estadiamento-iris',
    setup: async (page) => {
      await submitIris(page, 'Cão', IRIS_STAGE3, /^Estágio 3 — /)
      await expect(page.getByRole('button', { name: 'Tutor', exact: true })).toHaveAttribute('aria-pressed', 'true')
    },
  },
  {
    id: 'iris-estagio3-veterinario',
    route: '/ferramentas/estadiamento-iris',
    setup: async (page) => {
      await submitIris(page, 'Cão', IRIS_STAGE3, /^Estágio 3 — /)
      await page.getByRole('button', { name: 'Veterinário', exact: true }).click()
      await expect(page.getByText('Pontos de avaliação', { exact: true })).toBeVisible()
    },
  },
  {
    // Substitui `tfg-estagio3-gate`: o mesmo cálculo (gato, creatinina 3,5) agora abre o resultado (D1, ramo A).
    id: 'iris-estagio3-gato',
    route: '/ferramentas/estadiamento-iris',
    setup: (page) => submitIris(page, 'Gato', { creat: '3.5' }, /^Estágio 3 — /),
  },
  {
    id: 'ira-bloqueada',
    route: '/ferramentas/injuria-renal-aguda',
    setup: async (page) => {
      await expect(
        page.getByRole('heading', { name: /Acesso restrito a profissionais|Não foi possível validar seu acesso/i }),
      ).toBeVisible({ timeout: 12_000 })
    },
  },
  { id: 'peso-carga', route: '/ferramentas/controle-de-peso' },
  {
    id: 'peso-erro',
    route: '/ferramentas/controle-de-peso',
    setup: async (page) => {
      await openWeightForm(page)
      await page.getByRole('button', { name: /Salvar Registro/i }).click()
      await expect(page.locator('#nomePaciente-erro')).toBeVisible()
    },
  },
  {
    id: 'peso-resultado',
    route: '/ferramentas/controle-de-peso',
    setup: async (page) => {
      await openWeightForm(page)
      await page.locator('#nomePaciente').fill('Thor E2E')
      await page.locator('#especie').selectOption('cao')
      await page.locator('#pesoKg').fill('11.2')
      await page.getByRole('button', { name: /Selecione o ECC/i }).click()
      await page.getByText('ECC 5 — Ideal').click()
      await page.getByRole('button', { name: /Salvar Registro/i }).click()
      await expect(page.getByRole('button', { name: /Exportar CSV/i })).toBeVisible()
    },
  },
  { id: 'planilha-carga', route: '/ferramentas/planilha-laboratorial' },
  {
    id: 'planilha-paciente-erro',
    route: '/ferramentas/planilha-laboratorial',
    setup: async (page) => {
      await page.getByRole('button', { name: /Cadastrar Primeiro Paciente|Novo Paciente/i }).first().click()
      await page.getByRole('button', { name: /Salvar Paciente/i }).click()
      await expect(page.getByRole('dialog').getByRole('alert')).toBeVisible()
    },
  },
  { id: 'planilha-paciente-criado', route: '/ferramentas/planilha-laboratorial', setup: createFreePatient },
  {
    id: 'planilha-exame-erro',
    route: '/ferramentas/planilha-laboratorial',
    setup: async (page) => {
      await createFreePatient(page)
      await page.getByRole('button', { name: /Adicionar Exame/i }).click()
      await page.locator('#free-exam-date').fill('')
      await page.getByLabel('Parâmetro 1', { exact: true }).fill('Ureia')
      await page.getByLabel(/^Valor do parâmetro/).first().fill('45')
      await page.getByRole('button', { name: /Salvar Exame/i }).click()
      await expect(page.locator('#free-exam-error')).toBeVisible()
    },
  },
  {
    id: 'planilha-dois-exames',
    route: '/ferramentas/planilha-laboratorial',
    setup: async (page) => {
      await createFreePatient(page)
      await createFreeExam(page, '2025-01-10', '45')
      await createFreeExam(page, '2025-02-10', '60')
    },
  },
  {
    id: 'planilha-graficos',
    route: '/ferramentas/planilha-laboratorial',
    setup: async (page) => {
      await createFreePatient(page)
      await createFreeExam(page, '2025-01-10', '45')
      await createFreeExam(page, '2025-02-10', '60')
      await page.getByRole('tab', { name: 'Gráficos' }).click()
      await expect(page.getByText('Parâmetros', { exact: true })).toBeVisible()
    },
  },
  { id: 'login-carga', route: '/auth/login' },
  {
    id: 'login-erro',
    route: '/auth/login',
    setup: async (page) => {
      await page.locator('form').getByRole('button', { name: /^Entrar/ }).first().click()
      await expect(page.getByRole('alert').first()).toBeVisible()
    },
  },
  { id: 'cadastro-carga', route: '/auth/cadastro' },
  {
    id: 'cadastro-erro',
    route: '/auth/cadastro',
    setup: async (page) => {
      // O envio vazio só mostra a validação nativa do navegador (reportValidity),
      // que o axe não vê; o estado de erro da aplicação vem da política de senha.
      await page.locator('input[name="full_name"]').fill('Tutor E2E')
      await page.locator('input[name="email"]').fill('tutor-e2e@example.invalid')
      await page.locator('input[name="password"]').fill('abcdefghijk')
      await page.locator('form button[type="submit"]').first().click()
      await expect(page.getByRole('alert').first()).toBeVisible()
    },
  },
  { id: 'contida-dieta-renal', route: '/ferramentas/dieta-renal' },
  { id: 'contida-fluidoterapia', route: '/ferramentas/fluidoterapia' },
  { id: 'contida-reposicao-eletrolitica', route: '/ferramentas/reposicao-eletrolitica' },
]

// Só metadados técnicos do axe (seletor, motivo, cores e razão de contraste).
type NodeSummary = { target: string; reason?: string; fg?: string; bg?: string; ratio?: number }
type RuleSummary = { id: string; impact: string | null; nodes: number; targets: NodeSummary[] }
type CheckData = { messageKey?: string; fgColor?: string; bgColor?: string; contrastRatio?: number }

function summarize(
  results: { id: string; impact?: string | null; nodes: { target: unknown[]; any: { data?: unknown }[] }[] }[],
): RuleSummary[] {
  return results.map((rule) => ({
    id: rule.id,
    impact: rule.impact ?? null,
    nodes: rule.nodes.length,
    targets: rule.nodes.slice(0, 40).map((node) => {
      const data = node.any.find((check) => check.data && typeof check.data === 'object')?.data as
        | CheckData
        | undefined
      return {
        target: node.target.map(String).join(' >> '),
        ...(data?.messageKey ? { reason: data.messageKey } : {}),
        ...(data?.fgColor ? { fg: data.fgColor } : {}),
        ...(data?.bgColor ? { bg: data.bgColor } : {}),
        ...(typeof data?.contrastRatio === 'number' && data.contrastRatio > 0 ? { ratio: data.contrastRatio } : {}),
      }
    }),
  }))
}

test.describe('a11y baseline (medição, não falha por violação)', () => {
  for (const theme of THEMES) {
    for (const scenario of SCENARIOS) {
      test(`${scenario.id} [${theme}]`, async ({ page }, testInfo) => {
        test.setTimeout(60_000)
        await page.route(/example\.supabase\.co/, (route) => route.abort())
        await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
        await page.addInitScript(
          ({ themeValue, consent }) => {
            localStorage.setItem('theme', themeValue)
            if (consent) localStorage.setItem('vetdorim_analytics_consent', 'declined')
          },
          { themeValue: theme as Theme, consent: !scenario.withCookieBanner },
        )

        const response = await page.goto(scenario.route)
        expect(response?.status() ?? 0).toBeLessThan(400)
        await expect(page.locator('h1').first()).toBeVisible()
        if (scenario.setup) await scenario.setup(page)
        await page.waitForTimeout(300)

        const htmlDark = await page.evaluate(() => document.documentElement.classList.contains('dark'))
        const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()

        const record = {
          scenario: scenario.id,
          route: scenario.route,
          theme,
          htmlDark,
          axeVersion: results.testEngine.version,
          violations: summarize(results.violations),
          incomplete: summarize(results.incomplete),
        }

        await testInfo.attach('axe-summary', {
          body: JSON.stringify(record, null, 2),
          contentType: 'application/json',
        })
        const outDir = process.env.A11Y_BASELINE_OUT
        if (outDir) {
          mkdirSync(outDir, { recursive: true })
          writeFileSync(join(outDir, `${scenario.id}.${theme}.json`), JSON.stringify(record, null, 2))
        }
      })
    }
  }
})
