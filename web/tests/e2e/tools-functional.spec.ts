import { expect, test } from '@playwright/test'

const publicToolRoutes = [
  '/ferramentas',
  '/ferramentas/estadiamento-iris',
  '/ferramentas/planilha-laboratorial',
  '/ferramentas/controle-de-peso',
  '/ferramentas/dieta-renal',
]

const professionalToolRoutes = [
  '/ferramentas/injuria-renal-aguda',
]

const clinicalReviewRoutes = [
  '/ferramentas/fluidoterapia',
  '/ferramentas/reposicao-eletrolitica',
  '/ferramentas/dieta-renal',
]

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('vetdorim_analytics_consent', 'declined')
  })
})

async function expectNoHorizontalOverflow(page: import('@playwright/test').Page) {
  const hasOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1
  )
  expect(hasOverflow).toBe(false)
}

test.describe('public clinical tools', () => {
  test('tools index communicates public and professional access levels', async ({ page }) => {
    await page.goto('/ferramentas')

    await expect(page.getByRole('heading', { name: /Ferramentas de Nefrologia/i })).toBeVisible()
    await expect(page.getByText('Login vet', { exact: true })).toHaveCount(1)
    await expect(page.getByText('Entrar para acessar', { exact: true })).toHaveCount(1)
    await expect(page.getByText('Em revisão', { exact: true })).toHaveCount(3)
    await expect(page.getByText('Ver status', { exact: true })).toHaveCount(3)
    await expect(page.getByText('Sem cadastro', { exact: true })).toHaveCount(2)
    await expect(page.getByText(/8 ferramentas gratuitas|sem cadastro, sem custo|Ferramentas Clínicas Gratuitas/i)).toHaveCount(0)
    await expectNoHorizontalOverflow(page)
  })

  test('home tools section avoids promising every tool is anonymous', async ({ page }) => {
    await page.goto('/')

    await expect(page.getByRole('heading', { name: /Ferramentas públicas e profissionais/i })).toBeVisible()
    await expect(page.getByText(/ferramentas ainda não homologadas ficam indisponíveis/i)).toBeVisible()
    await expect(page.getByText(/8 ferramentas gratuitas|sem cadastro, sem custo/i)).toHaveCount(0)
    await expectNoHorizontalOverflow(page)
  })

  for (const route of [...new Set([...publicToolRoutes, ...professionalToolRoutes, ...clinicalReviewRoutes])]) {
    test(`${route} renders without layout overflow`, async ({ page }) => {
      await page.goto(route)

      await expect(page.locator('h1').first()).toBeVisible()
      await expectNoHorizontalOverflow(page)
    })
  }

  // ITER-005 Onda 4 (AC20, AC21): tela única de IRIS; estágios 2-4 abertos com aviso (ramo A).
  // 308 da rota antiga, teclado e região viva: iris-unificada.spec.ts.
  test('IRIS staging returns the full open result with substages for advanced stages', async ({ page }) => {
    await page.goto('/ferramentas/estadiamento-iris')

    await page.getByRole('button', { name: 'Gato', exact: true }).click()
    await page.locator('#creatinina').fill('2.4')
    await page.locator('#sdma').fill('25')
    await page.locator('#upc').fill('0.7')
    await page.locator('#pressao').fill('165')
    await page.getByRole('button', { name: /Classificar faixa/i }).click()

    await expect(page.getByRole('heading', { level: 2, name: 'Estágio 2 — DRC Leve' })).toBeVisible()
    await expect(page.getByText('O resultado precisa ser confirmado pelo médico-veterinário.', { exact: true })).toBeVisible()
    await expect(page.getByText(/^Proteinúria: Proteinúrico/)).toBeVisible()
    await expect(page.getByText(/^PA: Hipertenso/)).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Observações para interpretação — IRIS 2026' })).toBeVisible()
    await expect(page.getByRole('heading', { name: /Ver estadiamento completo/i })).toHaveCount(0)
    await expect(page.locator('main a[href^="/auth/cadastro"]')).toHaveCount(0)
    await expectNoHorizontalOverflow(page)
  })

  test('IRIS staging requires a species and recomputes only on submit', async ({ page }) => {
    await page.goto('/ferramentas/estadiamento-iris')

    await page.locator('#creatinina').fill('2.4')
    await page.locator('#sdma').fill('28')
    await page.getByRole('button', { name: /Classificar faixa/i }).click()
    await expect(page.getByText('Selecione a espécie')).toBeVisible()
    await expect(page.getByRole('heading', { level: 2, name: /^Estágio [1-4] — / })).toHaveCount(0)

    await page.getByRole('button', { name: 'Cão', exact: true }).click()
    await page.getByRole('button', { name: /Classificar faixa/i }).click()
    await expect(page.getByRole('heading', { level: 2, name: 'Estágio 2 — DRC Leve' })).toBeVisible()
    await expect(page.getByText('via ambos', { exact: true })).toBeVisible()
  })

  test('renal diet calculator is contained during clinical review', async ({ page }) => {
    await page.goto('/ferramentas/dieta-renal')

    await expect(page.getByRole('heading', { name: /Ferramenta temporariamente indisponível/i })).toBeVisible()
    await expect(page.getByText(/revisão independente/i).first()).toBeVisible()
    await expect(page.getByRole('button', { name: /Calcular quantidade diária/i })).toHaveCount(0)
  })

  // CLIN-009 (QA gate da ITER-005): com type="number", "4,5" kg era registrado como 45 kg.
  test('weight control reads a decimal comma as typed and rejects malformed weight', async ({ page }) => {
    await page.addInitScript(() => localStorage.removeItem('vetdorim:peso-historico'))
    await page.goto('/ferramentas/controle-de-peso')

    await page.getByRole('button', { name: /Registrar primeiro peso/i }).click()
    await page.locator('#nomePaciente').fill('Mia Virgula')
    await page.locator('#especie').selectOption('gato')
    await page.getByRole('button', { name: /Selecione o ECC/i }).click()
    await page.getByText('ECC 5 — Ideal').click()

    const peso = page.getByRole('textbox', { name: /^Peso atual/ })
    await expect(peso).toHaveAttribute('inputmode', 'decimal')
    for (const bad of ['4,5,1', '4,5kg', '0', '-4,5']) {
      await peso.fill(bad)
      await page.getByRole('button', { name: /Salvar Registro/i }).click()
      await expect(peso, bad).toHaveAttribute('aria-invalid', 'true')
      await expect(peso, bad).toHaveAccessibleDescription(/Peso inválido/)
    }

    await peso.fill('')
    await peso.pressSequentially('4,5')
    await page.getByRole('button', { name: /Salvar Registro/i }).click()

    await expect(page.getByText('Mia Virgula')).toBeVisible()
    await expect(page.getByText(/4\.50/)).toBeVisible()
    await expect(page.getByText(/45\.00/)).toHaveCount(0)
    const stored = await page.evaluate(() => localStorage.getItem('vetdorim:peso-historico'))
    expect(JSON.parse(stored ?? '[]').map((r: { pesoKg: number }) => r.pesoKg)).toEqual([4.5])
  })

  test('weight control registers a local weight entry', async ({ page }) => {
    await page.addInitScript(() => localStorage.removeItem('vetdorim:peso-historico'))
    await page.goto('/ferramentas/controle-de-peso')

    await page.getByRole('button', { name: /Registrar primeiro peso/i }).click()
    await page.locator('#nomePaciente').fill('Thor E2E')
    await page.locator('#especie').selectOption('cao')
    await page.locator('#pesoKg').fill('11.2')
    await page.getByRole('button', { name: /Selecione o ECC/i }).click()
    await page.getByText('ECC 5 — Ideal').click()
    await page.getByRole('button', { name: /Salvar Registro/i }).click()

    await expect(page.getByText('Thor E2E')).toBeVisible()
    await expect(page.getByText(/11\.20/)).toBeVisible()
    await expect(page.getByRole('button', { name: /Exportar CSV/i })).toBeVisible()
  })

  test('free lab spreadsheet creates a patient dashboard', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.addInitScript(() => {
      localStorage.removeItem('vetdorim_free_patients')
      localStorage.removeItem('vetdorim_free_exams')
      localStorage.removeItem('vetdorim_free_state_v2')
    })
    await page.goto('/ferramentas/planilha-laboratorial')

    const newPatientButton = page.getByRole('button', { name: /Cadastrar Primeiro Paciente|Novo Paciente/i }).first()
    await newPatientButton.click()

    const dialog = page.getByRole('dialog', { name: 'Novo Paciente' })
    await expect(dialog).toBeVisible()
    const petName = page.getByLabel('Nome do Pet (obrigatório)', { exact: true })
    const tutorName = page.getByLabel('Nome do Tutor (obrigatório)', { exact: true })
    await expect(petName).toBeFocused()
    await page.getByRole('button', { name: /Salvar Paciente/i }).click()
    // ITER-005 AC8: o erro fica no campo (aria-invalid + aria-describedby), o foco volta ao
    // primeiro inválido e o resumo (contagem + nomes) sai na região viva role="status".
    await expect(petName).toBeFocused()
    await expect(petName).toHaveAttribute('aria-invalid', 'true')
    await expect(petName).toHaveAccessibleDescription(/Nome do pet é obrigatório/)
    await expect(tutorName).toHaveAttribute('aria-invalid', 'true')
    await expect(tutorName).toHaveAccessibleDescription(/Nome do tutor é obrigatório/)
    await expect(dialog.getByRole('status')).toHaveText('2 campos com erro: Nome do Pet, Nome do Tutor.')
    await petName.fill('Rex')
    await expect(petName).not.toHaveAttribute('aria-invalid', 'true')
    await expect(dialog.getByText('Nome do pet é obrigatório.')).toHaveCount(0)

    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(newPatientButton).toBeFocused()

    await newPatientButton.click()
    await expect(page.getByLabel('Nome do Pet (obrigatório)', { exact: true })).toBeFocused()
    await page.getByLabel('Nome do Pet (obrigatório)', { exact: true }).fill('Rex E2E')
    await page.getByLabel('Nome do Tutor (obrigatório)', { exact: true }).fill('Maria E2E')
    await expect(page.getByLabel('Nome do Pet (obrigatório)', { exact: true })).toHaveValue('Rex E2E')
    await expect(page.getByLabel('Nome do Tutor (obrigatório)', { exact: true })).toHaveValue('Maria E2E')
    await page.getByRole('button', { name: /Salvar Paciente/i }).click()

    await expect(page.getByRole('heading', { name: 'Rex E2E', exact: true })).toBeVisible()
    await expect(page.getByText(/Seus dados ficam salvos neste navegador/i)).toBeVisible()
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow).toBeLessThanOrEqual(1)
  })

  test('free lab keeps the form open when local storage is unavailable', async ({ page }) => {
    await page.addInitScript(() => {
      const originalSetItem = Storage.prototype.setItem
      Storage.prototype.setItem = function setItem(key: string, value: string) {
        if (key === 'vetdorim_free_state_v2') {
          throw new DOMException('Storage unavailable', 'QuotaExceededError')
        }
        return originalSetItem.call(this, key, value)
      }
    })
    await page.goto('/ferramentas/planilha-laboratorial')

    await page.getByRole('button', { name: /Cadastrar Primeiro Paciente|Novo Paciente/i }).first().click()
    const dialog = page.getByRole('dialog', { name: 'Novo Paciente' })
    await expect(page.getByLabel('Nome do Pet (obrigatório)', { exact: true })).toBeFocused()
    await page.getByLabel('Nome do Pet (obrigatório)', { exact: true }).fill('Rex E2E')
    await page.getByLabel('Nome do Tutor (obrigatório)', { exact: true }).fill('Maria E2E')
    await expect(page.getByLabel('Nome do Pet (obrigatório)', { exact: true })).toHaveValue('Rex E2E')
    await expect(page.getByLabel('Nome do Tutor (obrigatório)', { exact: true })).toHaveValue('Maria E2E')
    await page.getByRole('button', { name: /Salvar Paciente/i }).click()

    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('alert')).toContainText('Não foi possível gravar no armazenamento local')
  })

  test('free lab preserves corrupt local data and blocks unsafe mutations', async ({ page }) => {
    const corruptRaw = '{malformed-local-data'
    await page.addInitScript((raw) => {
      localStorage.setItem('vetdorim_free_patients', raw)
      localStorage.setItem('vetdorim_free_exams', JSON.stringify([]))
    }, corruptRaw)

    await page.goto('/ferramentas/planilha-laboratorial')

    const protectedAlert = page.getByRole('alert').filter({ hasText: 'Dados locais protegidos' })
    await expect(protectedAlert).toContainText('Dados locais protegidos')
    await expect(protectedAlert).toContainText('original foi preservado')
    await expect(page.getByRole('button', { name: /Cadastrar Primeiro Paciente|Novo Paciente/i })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Tentar carregar novamente' })).toBeVisible()
    await expect.poll(() => page.evaluate(() => localStorage.getItem('vetdorim_free_patients')))
      .toBe(corruptRaw)
  })

  test('local storage tools hydrate cleanly when data already exists', async ({ page }) => {
    const issues: string[] = []
    page.on('console', (message) => {
      if (['error', 'warning', 'warn'].includes(message.type())) {
        const source = message.location().url
        issues.push(`${message.type()}: ${message.text()}${source ? ` (${source})` : ''}`)
      }
    })
    page.on('pageerror', (error) => issues.push(`pageerror: ${error.message}`))

    await page.addInitScript(() => {
      localStorage.setItem('vetdorim:peso-historico', JSON.stringify([
        {
          id: 'audit-weight',
          nomePaciente: 'Thor Audit',
          especie: 'cao',
          pesoKg: 10.5,
          ecc: 5,
          data: '2026-06-25',
          observacoes: '',
          criadoEm: 1782345600000,
        },
      ]))
      localStorage.setItem('vetdorim_free_patients', JSON.stringify([
        {
          id: 'audit-lab',
          petName: 'Rex Audit',
          species: 'Canino',
          breed: '',
          sex: 'Macho',
          birthDate: '',
          tutorName: 'Maria Audit',
          createdAt: '2026-06-25T00:00:00.000Z',
        },
      ]))
      localStorage.setItem('vetdorim_free_exams', JSON.stringify([]))
    })

    await page.goto('/ferramentas/controle-de-peso')
    await expect(page.getByText('Thor Audit')).toBeVisible()

    await page.goto('/ferramentas/planilha-laboratorial')
    await expect(page.getByText('Rex Audit')).toBeVisible()

    expect(issues).toEqual([])
  })
})

test.describe('professional clinical tools gates', () => {
  for (const route of professionalToolRoutes) {
    test(`${route} fails closed without validated professional access`, async ({ page }) => {
      await page.goto(route)

      const anonymousGate = page.getByRole('heading', { name: /Acesso restrito a profissionais/i })
      const validationErrorGate = page.getByRole('heading', { name: /Não foi possível validar seu acesso/i })
      await expect(anonymousGate.or(validationErrorGate)).toBeVisible({ timeout: 12_000 })

      if (await anonymousGate.isVisible()) {
        await expect(page.getByRole('link', { name: /Ver situação do acesso profissional/i })).toBeVisible()
        await expect(page.getByRole('link', { name: /Já tenho conta/i })).toBeVisible()
      } else {
        await expect(page.getByRole('button', { name: /Tentar novamente/i })).toBeVisible()
        await expect(page.getByRole('link', { name: /Entrar novamente/i })).toBeVisible()
      }
      await expectNoHorizontalOverflow(page)
    })
  }

  for (const route of clinicalReviewRoutes) {
    test(`${route} contains unreviewed clinical outputs`, async ({ page }) => {
      await page.goto(route)

      await expect(page.getByRole('heading', { name: /Ferramenta temporariamente indisponível/i })).toBeVisible()
      await expect(page.getByText(/homologação clínica formal pelo médico-veterinário responsável/i)).toBeVisible()
    })
  }
})
