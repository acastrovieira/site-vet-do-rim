// ITER-005 (AC22): rotas e estados públicos do axe, fonte única (docs/qa/plano-axe-ITER-005.md §2,
// com o ajuste da Onda 4: os estados `tfg-*` migraram para a tela única de IRIS e
// /ferramentas/calculadora-tfg é só redirecionamento 308, provado em iris-unificada.spec.ts).
// Consumido por accessibility-axe.spec.ts. Não é spec (não termina em .spec.ts).
//
// Sem PII: dados sintéticos (`Rex E2E`, `Tutor E2E`, `Thor E2E`, e-mail `.invalid`) e
// valores clínicos fixos. O resumo do axe guarda só regra, impacto, contagem e seletor.
import { expect, type Page } from '@playwright/test'

export const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']
export const THEMES = ['light', 'dark'] as const
export type Theme = (typeof THEMES)[number]

export type A11yScenario = {
  id: string
  route: string
  /** Sem consentimento gravado: o banner de cookies aparece. */
  withCookieBanner?: boolean
  setup?: (page: Page) => Promise<void>
}

/** Tema, movimento reduzido, consentimento e rede do Supabase de placeholder, antes da navegação. */
export async function prepareA11yPage(page: Page, theme: Theme, scenario: A11yScenario) {
  await page.route(/example\.supabase\.co/, (route) => route.abort())
  await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
  await page.addInitScript(
    ({ themeValue, consent }) => {
      localStorage.setItem('theme', themeValue)
      if (consent) localStorage.setItem('vetdorim_analytics_consent', 'declined')
    },
    { themeValue: theme, consent: !scenario.withCookieBanner },
  )
}

/** Navega, espera a página e monta o estado do cenário; confere o tema aplicado em <html>. */
export async function openA11yScenario(page: Page, theme: Theme, scenario: A11yScenario) {
  await prepareA11yPage(page, theme, scenario)
  const response = await page.goto(scenario.route)
  expect(response?.status() ?? 0).toBeLessThan(400)
  await expect(page.locator('h1').first()).toBeVisible()
  if (scenario.setup) await scenario.setup(page)
  // Rola ao topo (evita "incomplete" por sobreposição do cabeçalho fixo) e confere o tema.
  await page.evaluate(() => window.scrollTo(0, 0))
  const htmlDark = await page.evaluate(() => document.documentElement.classList.contains('dark'))
  expect(htmlDark, `classe .dark em <html> no tema ${theme}`).toBe(theme === 'dark')
}

// ---------------------------------------------------------------------------
// Passos reaproveitados pelos cenários
// ---------------------------------------------------------------------------

export const IRIS_NOTICE = 'O resultado precisa ser confirmado pelo médico-veterinário.'
export const IRIS_STAGE3 = { creat: '3.5', sdma: '30', upc: '0.7', pas: '165' }

export async function submitIris(
  page: Page,
  species: 'Cão' | 'Gato',
  values: { creat: string; sdma?: string; upc?: string; pas?: string },
  expectedTitle: RegExp,
) {
  await page.getByRole('button', { name: species, exact: true }).click()
  await page.getByRole('textbox', { name: /^Creatinina sérica/ }).fill(values.creat)
  if (values.sdma) await page.getByRole('textbox', { name: /^SDMA/ }).fill(values.sdma)
  if (values.upc) await page.getByRole('textbox', { name: /^Razão UPC/ }).fill(values.upc)
  if (values.pas) await page.getByRole('textbox', { name: /^Pressão arterial sistólica/ }).fill(values.pas)
  await page.getByRole('button', { name: /Classificar faixa/i }).click()
  await expect(page.getByRole('heading', { level: 2, name: expectedTitle })).toBeVisible()
  await expect(page.getByText(IRIS_NOTICE, { exact: true })).toBeVisible()
}

export async function openWeightForm(page: Page) {
  await page.getByRole('button', { name: /Registrar primeiro peso/i }).click()
  await expect(page.locator('#nomePaciente')).toBeVisible()
}

export async function createFreePatient(page: Page) {
  await page.getByRole('button', { name: /Cadastrar Primeiro Paciente|Novo Paciente/i }).first().click()
  // Espera o foco inicial do diálogo antes de digitar e confere os valores (B-32; foco no produto: B-27).
  await expect(page.getByLabel('Nome do Pet (obrigatório)', { exact: true })).toBeFocused()
  await page.getByLabel('Nome do Pet (obrigatório)', { exact: true }).fill('Rex E2E')
  await page.getByLabel('Nome do Tutor (obrigatório)', { exact: true }).fill('Tutor E2E')
  await expect(page.getByLabel('Nome do Pet (obrigatório)', { exact: true })).toHaveValue('Rex E2E')
  await expect(page.getByLabel('Nome do Tutor (obrigatório)', { exact: true })).toHaveValue('Tutor E2E')
  await page.getByRole('button', { name: /Salvar Paciente/i }).click()
  await expect(page.getByRole('heading', { name: 'Rex E2E', exact: true })).toBeVisible()
}

export async function createFreeExam(page: Page, date: string, value: string) {
  await page.getByRole('button', { name: /Adicionar Exame/i }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  // Espera o foco inicial do diálogo antes de digitar e confere os valores (B-32; foco no produto: B-27).
  await expect(page.locator('#free-exam-date')).toBeFocused()
  await page.locator('#free-exam-date').fill(date)
  await page.getByLabel('Parâmetro 1', { exact: true }).fill('Ureia')
  await page.getByLabel(/^Valor do parâmetro/).first().fill(value)
  await expect(page.locator('#free-exam-date')).toHaveValue(date)
  await expect(page.getByLabel('Parâmetro 1', { exact: true })).toHaveValue('Ureia')
  await expect(page.getByLabel(/^Valor do parâmetro/).first()).toHaveValue(value)
  await page.getByRole('button', { name: /Salvar Exame/i }).click()
  await expect(dialog).toBeHidden()
}

async function freePatientWithTwoExams(page: Page) {
  await createFreePatient(page)
  await createFreeExam(page, '2025-01-10', '45')
  await createFreeExam(page, '2025-02-10', '60')
}

async function openFreeCharts(page: Page) {
  await freePatientWithTwoExams(page)
  await page.getByRole('tab', { name: /^Gráficos/ }).click()
  await expect(page.getByText('Parâmetros', { exact: true })).toBeVisible()
}

// ---------------------------------------------------------------------------
// Cenários (plano §2, atualizado para a tela única de IRIS)
// ---------------------------------------------------------------------------

export const A11Y_SCENARIOS: A11yScenario[] = [
  { id: 'home', route: '/' },
  { id: 'home-cookie-banner', route: '/', withCookieBanner: true },
  { id: 'blog', route: '/blog' },
  // Recomendação do @qa (plano §6.6): ao menos um post, página pública de entrada.
  { id: 'blog-post', route: '/blog/estadiamento-iris-doenca-renal-cronica' },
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
    // Antigo `tfg-estagio3-gate`: o mesmo cálculo (gato, creatinina 3,5) agora abre o resultado (D1, ramo A).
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
    id: 'peso-ecc-aberto',
    route: '/ferramentas/controle-de-peso',
    setup: async (page) => {
      await openWeightForm(page)
      await page.getByRole('button', { name: /Selecione o ECC/i }).click()
      await expect(page.getByText('ECC 5 — Ideal')).toBeVisible()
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
      await expect(page.getByRole('dialog').locator('[aria-invalid="true"]').first()).toBeVisible()
    },
  },
  { id: 'planilha-paciente-criado', route: '/ferramentas/planilha-laboratorial', setup: createFreePatient },
  {
    id: 'planilha-exame-erro',
    route: '/ferramentas/planilha-laboratorial',
    setup: async (page) => {
      await createFreePatient(page)
      await page.getByRole('button', { name: /Adicionar Exame/i }).click()
      await expect(page.locator('#free-exam-date')).toBeFocused()
      await page.locator('#free-exam-date').fill('')
      await page.getByLabel('Parâmetro 1', { exact: true }).fill('Ureia')
      await page.getByLabel(/^Valor do parâmetro/).first().fill('45')
      await expect(page.locator('#free-exam-date')).toHaveValue('')
      await expect(page.getByLabel('Parâmetro 1', { exact: true })).toHaveValue('Ureia')
      await expect(page.getByLabel(/^Valor do parâmetro/).first()).toHaveValue('45')
      await page.getByRole('button', { name: /Salvar Exame/i }).click()
      await expect(page.locator('#free-exam-date')).toHaveAttribute('aria-invalid', 'true')
    },
  },
  {
    // Dois exames: aba "Laboratorial" com a tabela evolutiva gratuita, e os gates da aba avançada.
    id: 'planilha-dois-exames',
    route: '/ferramentas/planilha-laboratorial',
    setup: freePatientWithTwoExams,
  },
  {
    id: 'planilha-avancado',
    route: '/ferramentas/planilha-laboratorial',
    setup: async (page) => {
      await createFreePatient(page)
      await page.getByRole('tab', { name: /^Avançado/ }).click()
      await expect(page.getByRole('heading', { name: 'Leitura com Inteligência Artificial' })).toBeVisible()
    },
  },
  { id: 'planilha-graficos', route: '/ferramentas/planilha-laboratorial', setup: openFreeCharts },
  {
    // AC13: a alternativa textual aberta (o <details> é controle de abrir e fechar: os dois estados entram).
    id: 'planilha-graficos-tabela',
    route: '/ferramentas/planilha-laboratorial',
    setup: async (page) => {
      await openFreeCharts(page)
      await page.getByText('Ver dados do gráfico em tabela').first().click()
      await expect(page.getByRole('table').first()).toBeVisible()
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

// ---------------------------------------------------------------------------
// Resumo sem PII (só metadados técnicos do axe)
// ---------------------------------------------------------------------------

export type NodeSummary = { target: string; reason?: string; fg?: string; bg?: string; ratio?: number }
export type RuleSummary = { id: string; impact: string | null; nodes: number; targets: NodeSummary[] }
type CheckData = { messageKey?: string; fgColor?: string; bgColor?: string; contrastRatio?: number }
type AxeRuleResult = {
  id: string
  impact?: string | null
  nodes: { target: unknown[]; any: { data?: unknown }[]; all?: { data?: unknown }[]; none?: { data?: unknown }[] }[]
}

export function summarizeAxe(results: AxeRuleResult[], maxNodes = 40): RuleSummary[] {
  return results.map((rule) => ({
    id: rule.id,
    impact: rule.impact ?? null,
    nodes: rule.nodes.length,
    targets: rule.nodes.slice(0, maxNodes).map((node) => {
      const checks = [...node.any, ...(node.all ?? []), ...(node.none ?? [])]
      const data = checks.find((check) => check.data && typeof check.data === 'object')?.data as CheckData | undefined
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

/** Contagem de "incomplete" por motivo (plano §4): registrada, não reprova o spec. */
export function incompleteByReason(summary: RuleSummary[]): Record<string, number> {
  const out: Record<string, number> = {}
  for (const rule of summary) {
    for (const node of rule.targets) {
      const key = `${rule.id}:${node.reason ?? 'sem-motivo'}`
      out[key] = (out[key] ?? 0) + 1
    }
  }
  return out
}
