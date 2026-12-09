import { expect, test } from '@playwright/test'
import { createFreePatient } from './a11y-scenarios'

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

// ---------------------------------------------------------------------------
// REL-FIX-015 (B-23): o diálogo de cadastro não pode ficar preso em "Salvando com proteção…"
// quando a releitura disparada pelo salvamento é ultrapassada por outra (`focus`,
// `visibilitychange`, `storage`). A janela real é de milissegundos; para provar o caminho de
// código, os casos abaixo retêm `SubtleCrypto.prototype.digest` (único ponto de espera da
// releitura) por SINAL, armado no `setItem` da chave v2, sem nenhuma espera por tempo.
// A retenção vale só nestes casos (addInitScript dentro de cada teste). Dados fictícios.
// Os casos não afirmam nada sobre o aviso "Dados atualizados em outra aba" (B-50, AC9).
// ---------------------------------------------------------------------------

const FREE_LAB_STATE_KEY = 'vetdorim_free_state_v2'

type RereadHold = {
  armOnCommit: boolean
  armed: boolean
  held: Array<{ go: () => void; fail: () => void }>
  settled: number
  seen: { deletedAlert: boolean; addExamDisabled: boolean }
  release: () => number
  releaseN: (n: number) => number
  failNewest: (n: number) => number
  failOldest: (n: number) => number
}

type HoldWindow = Window & { __relFix015Hold: RereadHold }

async function installRereadHold(page: import('@playwright/test').Page) {
  await page.addInitScript((stateKey: string) => {
    const scope = window as unknown as HoldWindow
    const originalDigest = SubtleCrypto.prototype.digest
    const originalSetItem = Storage.prototype.setItem
    const hold: RereadHold = {
      armOnCommit: false,
      armed: false,
      held: [],
      settled: 0,
      seen: { deletedAlert: false, addExamDisabled: false },
      // Desarma e libera tudo, na ordem de chegada (o digest real é chamado).
      release: () => {
        hold.armed = false
        const calls = hold.held.splice(0)
        calls.forEach((call) => call.go())
        return calls.length
      },
      // Libera só as `n` mais antigas; a retenção continua armada para as próximas.
      releaseN: (n: number) => {
        const calls = hold.held.splice(0, n)
        calls.forEach((call) => call.go())
        return calls.length
      },
      // Desarma, libera as mais antigas e rejeita as `n` mais novas.
      failNewest: (n: number) => {
        hold.armed = false
        const calls = hold.held.splice(0)
        calls.forEach((call, index) => (index >= calls.length - n ? call.fail() : call.go()))
        return calls.length
      },
      // Desarma, rejeita as `n` mais antigas e libera as demais (TEST-RF15-01).
      failOldest: (n: number) => {
        hold.armed = false
        const calls = hold.held.splice(0)
        calls.forEach((call, index) => (index < n ? call.fail() : call.go()))
        return calls.length
      },
    }
    scope.__relFix015Hold = hold

    SubtleCrypto.prototype.digest = function digest(
      this: SubtleCrypto,
      ...args: Parameters<SubtleCrypto['digest']>
    ): Promise<ArrayBuffer> {
      if (!hold.armed) return originalDigest.apply(this, args)
      return new Promise<ArrayBuffer>((resolve, reject) => {
        hold.held.push({
          go: () => {
            originalDigest.apply(this, args).then(
              (value) => { hold.settled += 1; resolve(value) },
              (error: unknown) => { hold.settled += 1; reject(error) },
            )
          },
          fail: () => reject(new DOMException('Retenção do teste REL-FIX-015', 'OperationError')),
        })
      })
    }

    // Arma a retenção logo depois que a gravação confirma a chave v2: o que fica retido é a
    // releitura disparada pelo salvamento, e não outra.
    Storage.prototype.setItem = function setItem(this: Storage, key: string, value: string) {
      originalSetItem.call(this, key, value)
      if (key === stateKey && this === window.localStorage && hold.armOnCommit) {
        hold.armOnCommit = false
        hold.armed = true
      }
    }

    // Registra se, em algum instante, apareceu o alerta de "excluído em outra aba" ou o botão
    // "Adicionar Exame" desabilitado (estado antigo na tela; AC15).
    const check = () => {
      const text = document.body?.textContent ?? ''
      if (text.includes('Este paciente foi excluído em outra aba')) hold.seen.deletedAlert = true
      const addExam = Array.from(document.querySelectorAll('button'))
        .find((button) => (button.textContent ?? '').includes('Adicionar Exame'))
      if (addExam?.disabled) hold.seen.addExamDisabled = true
    }
    const watch = () => {
      new MutationObserver(check).observe(document.documentElement, {
        childList: true, subtree: true, attributes: true, characterData: true,
      })
    }
    if (document.documentElement) watch()
    else document.addEventListener('DOMContentLoaded', watch)
  }, FREE_LAB_STATE_KEY)
}

function collectPageErrors(page: import('@playwright/test').Page) {
  const errors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console.error: ${message.text()}`)
  })
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))
  return errors
}

const heldCount = (page: import('@playwright/test').Page) =>
  page.evaluate(() => (window as unknown as HoldWindow).__relFix015Hold.held.length)

const settledCount = (page: import('@playwright/test').Page) =>
  page.evaluate(() => (window as unknown as HoldWindow).__relFix015Hold.settled)

async function armOnCommit(page: import('@playwright/test').Page) {
  await page.evaluate(() => { (window as unknown as HoldWindow).__relFix015Hold.armOnCommit = true })
}

async function releaseAll(page: import('@playwright/test').Page) {
  await page.evaluate(() => (window as unknown as HoldWindow).__relFix015Hold.release())
}

async function expectHeld(page: import('@playwright/test').Page, count: number, message: string) {
  await expect.poll(() => heldCount(page), { message }).toBe(count)
}

type RereadTrigger = 'focus' | 'storage' | 'visibilitychange'

async function fireTrigger(page: import('@playwright/test').Page, trigger: RereadTrigger) {
  if (trigger === 'visibilitychange') {
    // AC4: o ouvinte só relê com a aba visível; sem isso o caso falharia por outro motivo.
    expect(
      await page.evaluate(() => document.visibilityState),
      'pré-condição do AC4: a aba precisa estar visível para o visibilitychange reler',
    ).toBe('visible')
  }
  await page.evaluate(({ kind, stateKey }) => {
    if (kind === 'focus') window.dispatchEvent(new Event('focus'))
    else if (kind === 'visibilitychange') document.dispatchEvent(new Event('visibilitychange'))
    else window.dispatchEvent(new StorageEvent('storage', { key: stateKey, storageArea: localStorage }))
  }, { kind: trigger, stateKey: FREE_LAB_STATE_KEY })
}

async function openFreeLab(page: import('@playwright/test').Page) {
  await page.goto('/ferramentas/planilha-laboratorial')
  await expect(page.getByRole('button', { name: /Cadastrar Primeiro Paciente|Novo Paciente/i }).first()).toBeVisible()
}

async function fillSondaPatient(page: import('@playwright/test').Page) {
  await page.getByRole('button', { name: /Cadastrar Primeiro Paciente|Novo Paciente/i }).first().click()
  const dialog = page.getByRole('dialog', { name: 'Novo Paciente' })
  // Espera o foco inicial antes de digitar e confere os valores (B-32; foco no produto: B-27).
  await expect(page.getByLabel('Nome do Pet (obrigatório)', { exact: true })).toBeFocused()
  await page.getByLabel('Nome do Pet (obrigatório)', { exact: true }).fill('Pet Sonda')
  await page.getByLabel('Nome do Tutor (obrigatório)', { exact: true }).fill('Tutor Sonda')
  await expect(page.getByLabel('Nome do Pet (obrigatório)', { exact: true })).toHaveValue('Pet Sonda')
  await expect(page.getByLabel('Nome do Tutor (obrigatório)', { exact: true })).toHaveValue('Tutor Sonda')
  return dialog
}

async function fillUreiaExam(page: import('@playwright/test').Page) {
  await page.getByRole('button', { name: /Adicionar Exame/i }).click()
  const dialog = page.getByRole('dialog', { name: 'Adicionar Exame Laboratorial' })
  await expect(dialog).toBeVisible()
  // Mesma espera de foco e conferência de valores de `createFreeExam` (a11y-scenarios.ts).
  await expect(page.locator('#free-exam-date')).toBeFocused()
  await page.locator('#free-exam-date').fill('2025-01-10')
  await page.getByLabel('Parâmetro 1', { exact: true }).fill('Ureia')
  await page.getByLabel(/^Valor do parâmetro/).first().fill('45')
  await expect(page.locator('#free-exam-date')).toHaveValue('2025-01-10')
  await expect(page.getByLabel('Parâmetro 1', { exact: true })).toHaveValue('Ureia')
  await expect(page.getByLabel(/^Valor do parâmetro/).first()).toHaveValue('45')
  return dialog
}

async function expectPatientDashboardWithoutStaleState(page: import('@playwright/test').Page) {
  await expect(page.getByRole('heading', { name: 'Pet Sonda', exact: true })).toBeVisible()
  await expect(page.getByText('Este paciente foi excluído em outra aba')).toHaveCount(0)
  const seen = await page.evaluate(() => (window as unknown as HoldWindow).__relFix015Hold.seen)
  expect(seen, 'nenhum instante com alerta de "excluído" nem "Adicionar Exame" desabilitado')
    .toEqual({ deletedAlert: false, addExamDisabled: false })
}

// AC8: depois de recarregar, um registro só (lido como o smoke das duas abas lê) e a lista com
// um só paciente com o nome do caso.
async function expectSingleRecordAfterReload(
  page: import('@playwright/test').Page,
  petName: string,
  exams: number,
) {
  await page.reload()
  await expect(page.getByRole('button', { name: /^Abrir paciente / })).toHaveCount(1)
  await expect(page.getByRole('button', { name: `Abrir paciente ${petName}`, exact: true })).toBeVisible()
  const stored = await page.evaluate((stateKey) => {
    const raw = localStorage.getItem(stateKey)
    if (!raw) return null
    const state = JSON.parse(raw) as { patients?: unknown[]; exams?: unknown[] }
    return { patients: state.patients?.length, exams: state.exams?.length }
  }, FREE_LAB_STATE_KEY)
  expect(stored).toEqual({ patients: 1, exams })
}

test.describe('REL-FIX-015 diálogo de cadastro com a releitura ultrapassada', () => {
  const patientTriggers: Array<{ trigger: RereadTrigger; ac: string }> = [
    { trigger: 'focus', ac: 'AC2' },
    { trigger: 'storage', ac: 'AC3' },
    { trigger: 'visibilitychange', ac: 'AC4' },
  ]

  for (const { trigger, ac } of patientTriggers) {
    test(`${ac}: paciente fecha quando a releitura do salvamento é ultrapassada por ${trigger}`, async ({ page }) => {
      const errors = collectPageErrors(page)
      await installRereadHold(page)
      await openFreeLab(page)
      const dialog = await fillSondaPatient(page)

      await armOnCommit(page)
      await dialog.getByRole('button', { name: 'Salvar Paciente' }).click()
      await expectHeld(page, 2, 'releitura do salvamento retida (2 digest)')
      await fireTrigger(page, trigger)
      await expectHeld(page, 4, 'releitura nova começou (ultrapassagem)')
      await releaseAll(page)

      await expect(dialog, 'o diálogo "Novo Paciente" fecha depois da gravação').toBeHidden()
      await expectPatientDashboardWithoutStaleState(page)
      await expectSingleRecordAfterReload(page, 'Pet Sonda', 0)
      expect(errors).toEqual([])
    })
  }

  test('AC5: exame fecha quando a releitura do salvamento é ultrapassada por focus', async ({ page }) => {
    const errors = collectPageErrors(page)
    await installRereadHold(page)
    await openFreeLab(page)
    await createFreePatient(page)
    const dialog = await fillUreiaExam(page)

    await armOnCommit(page)
    await dialog.getByRole('button', { name: /Salvar Exame/i }).click()
    await expectHeld(page, 2, 'releitura do salvamento retida (2 digest)')
    await fireTrigger(page, 'focus')
    await expectHeld(page, 4, 'releitura nova começou (ultrapassagem)')
    await releaseAll(page)

    await expect(dialog, 'o diálogo "Adicionar Exame Laboratorial" fecha depois da gravação').toBeHidden()
    await expect(page.getByRole('rowheader', { name: /Ureia/ })).toBeVisible()
    await expectSingleRecordAfterReload(page, 'Rex E2E', 1)
    expect(errors).toEqual([])
  })

  test('AC6: controle do paciente, retenção sem gatilho fecha o diálogo', async ({ page }) => {
    const errors = collectPageErrors(page)
    await installRereadHold(page)
    await openFreeLab(page)
    const dialog = await fillSondaPatient(page)

    await armOnCommit(page)
    await dialog.getByRole('button', { name: 'Salvar Paciente' }).click()
    await expectHeld(page, 2, 'releitura do salvamento retida (2 digest)')
    await releaseAll(page)

    await expect(dialog).toBeHidden()
    await expectPatientDashboardWithoutStaleState(page)
    await expectSingleRecordAfterReload(page, 'Pet Sonda', 0)
    expect(errors).toEqual([])
  })

  test('AC6: controle do exame, retenção sem gatilho fecha o diálogo', async ({ page }) => {
    const errors = collectPageErrors(page)
    await installRereadHold(page)
    await openFreeLab(page)
    await createFreePatient(page)
    const dialog = await fillUreiaExam(page)

    await armOnCommit(page)
    await dialog.getByRole('button', { name: /Salvar Exame/i }).click()
    await expectHeld(page, 2, 'releitura do salvamento retida (2 digest)')
    await releaseAll(page)

    await expect(dialog).toBeHidden()
    await expect(page.getByRole('rowheader', { name: /Ureia/ })).toBeVisible()
    await expectSingleRecordAfterReload(page, 'Rex E2E', 1)
    expect(errors).toEqual([])
  })

  test('AC15: paciente em cadeia de releituras só fecha quando a mais recente aplica', async ({ page }) => {
    const errors = collectPageErrors(page)
    await installRereadHold(page)
    await openFreeLab(page)
    const dialog = await fillSondaPatient(page)

    await armOnCommit(page)
    await dialog.getByRole('button', { name: 'Salvar Paciente' }).click()
    await expectHeld(page, 2, 'releitura do salvamento retida (2 digest)')
    await fireTrigger(page, 'focus')
    await expectHeld(page, 4, 'releitura nova começou (ultrapassagem)')

    // Libera só a releitura do salvamento e espera os 2 digest liberados resolverem.
    await page.evaluate(() => (window as unknown as HoldWindow).__relFix015Hold.releaseN(2))
    await expect.poll(() => settledCount(page), { message: 'digest da releitura do salvamento resolvidos' }).toBe(2)
    await expect(dialog, 'o diálogo espera a releitura mais recente').toBeVisible()
    await expect(page.getByText('Este paciente foi excluído em outra aba')).toHaveCount(0)

    await fireTrigger(page, 'focus')
    await expectHeld(page, 4, 'a releitura anterior e a nova retidas')
    await releaseAll(page)

    await expect(dialog, 'o diálogo "Novo Paciente" fecha depois da releitura mais recente').toBeHidden()
    await expectPatientDashboardWithoutStaleState(page)
    await expectSingleRecordAfterReload(page, 'Pet Sonda', 0)
    expect(errors).toEqual([])
  })

  test('AC16: paciente com a releitura mais nova falhando mostra a tela bloqueante e o formulário não volta', async ({ page }) => {
    const errors = collectPageErrors(page)
    await installRereadHold(page)
    await openFreeLab(page)
    const dialog = await fillSondaPatient(page)

    await armOnCommit(page)
    await dialog.getByRole('button', { name: 'Salvar Paciente' }).click()
    await expectHeld(page, 2, 'releitura do salvamento retida (2 digest)')
    await fireTrigger(page, 'focus')
    await expectHeld(page, 4, 'releitura nova começou (ultrapassagem)')
    await page.evaluate(() => (window as unknown as HoldWindow).__relFix015Hold.failNewest(2))

    const protectedAlert = page.getByRole('alert').filter({ hasText: 'Dados locais protegidos' })
    await expect(protectedAlert).toBeVisible()
    await expect(dialog).toBeHidden()

    await page.getByRole('button', { name: 'Tentar carregar novamente' }).click()
    await expect(protectedAlert).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Abrir paciente Pet Sonda', exact: true })).toBeVisible()
    await expect(dialog, 'o diálogo "Novo Paciente" não reaparece depois de recarregar os dados').toHaveCount(0)

    await expectSingleRecordAfterReload(page, 'Pet Sonda', 0)
    expect(errors).toEqual([])
  })

  // TEST-RF15-01: a releitura do salvamento, já ultrapassada, falha (ramo catch) e a mais nova
  // aplica; o salvamento precisa esperar a mais nova em vez de devolver falso.
  test('TEST-RF15-01: exame fecha quando a releitura ultrapassada do salvamento falha e a mais nova aplica', async ({ page }) => {
    const errors = collectPageErrors(page)
    await installRereadHold(page)
    await openFreeLab(page)
    await createFreePatient(page)
    const dialog = await fillUreiaExam(page)

    await armOnCommit(page)
    await dialog.getByRole('button', { name: /Salvar Exame/i }).click()
    await expectHeld(page, 2, 'releitura do salvamento retida (2 digest)')
    await fireTrigger(page, 'focus')
    await expectHeld(page, 4, 'releitura nova começou (ultrapassagem)')
    await page.evaluate(() => (window as unknown as HoldWindow).__relFix015Hold.failOldest(2))

    await expect(dialog, 'o diálogo "Adicionar Exame Laboratorial" fecha depois da releitura mais nova').toBeHidden()
    await expect(page.getByRole('rowheader', { name: /Ureia/ })).toBeVisible()
    await expect(page.getByRole('alert').filter({ hasText: 'Dados locais protegidos' })).toHaveCount(0)
    await expectSingleRecordAfterReload(page, 'Rex E2E', 1)
    expect(errors).toEqual([])
  })

  test('TEST-RF15-01: paciente fecha quando a releitura ultrapassada do salvamento falha e a mais nova aplica', async ({ page }) => {
    const errors = collectPageErrors(page)
    await installRereadHold(page)
    await openFreeLab(page)
    const dialog = await fillSondaPatient(page)

    await armOnCommit(page)
    await dialog.getByRole('button', { name: 'Salvar Paciente' }).click()
    await expectHeld(page, 2, 'releitura do salvamento retida (2 digest)')
    await fireTrigger(page, 'focus')
    await expectHeld(page, 4, 'releitura nova começou (ultrapassagem)')
    await page.evaluate(() => (window as unknown as HoldWindow).__relFix015Hold.failOldest(2))

    await expect(dialog, 'o diálogo "Novo Paciente" fecha depois da gravação').toBeHidden()
    await expect(page.getByRole('alert').filter({ hasText: 'Dados locais protegidos' })).toHaveCount(0)
    await expectPatientDashboardWithoutStaleState(page)
    await expectSingleRecordAfterReload(page, 'Pet Sonda', 0)
    expect(errors).toEqual([])
  })
})

// ---------------------------------------------------------------------------
// REL-FIX-047 (B-50): salvar ou excluir na própria aba não pode mostrar "Dados atualizados em
// outra aba". O gatilho (`focus`, `visibilitychange` ou `storage` sintético) é disparado logo
// depois do `setItem` da chave v2, por microtarefa ou `setTimeout(0)`, sem esperar relógio
// (janela 1); a janela 2 usa a retenção por sinal da REL-FIX-015. A contagem do aviso é
// afirmada depois do estado final (diálogo fechado e dashboard ou lista visível): o aviso nasce
// na mesma aplicação que abre o dashboard. Dados fictícios.
// ---------------------------------------------------------------------------

const OTHER_TAB_NOTICE = 'Dados atualizados em outra aba'
const OTHER_TAB_NOTICE_FULL = /Dados atualizados em outra aba\. Esta tela foi recarregada às \d{2}:\d{2}\./

type CommitTrigger = 'none' | 'focus' | 'focus-timeout' | 'visibilitychange' | 'storage'

type CommitTriggerWindow = Window & {
  __relFix047CommitTrigger: { arm: () => void; fired: number }
}

// Arma, na próxima gravação da chave v2, o gatilho pedido. Só a gravação armada dispara, uma vez.
async function installCommitTrigger(page: import('@playwright/test').Page, trigger: CommitTrigger) {
  await page.addInitScript(({ stateKey, kind }) => {
    const scope = window as unknown as CommitTriggerWindow
    const originalSetItem = Storage.prototype.setItem
    let armed = false
    const state = { arm: () => { armed = true }, fired: 0 }
    scope.__relFix047CommitTrigger = state
    const fire = () => {
      state.fired += 1
      if (kind === 'visibilitychange') document.dispatchEvent(new Event('visibilitychange'))
      else if (kind === 'storage') window.dispatchEvent(new StorageEvent('storage', { key: stateKey, storageArea: localStorage }))
      else window.dispatchEvent(new Event('focus'))
    }
    Storage.prototype.setItem = function setItem(this: Storage, key: string, value: string) {
      originalSetItem.call(this, key, value)
      if (key !== stateKey || this !== window.localStorage || !armed) return
      armed = false
      if (kind === 'none') return
      if (kind === 'focus-timeout') setTimeout(fire, 0)
      else queueMicrotask(fire)
    }
  }, { stateKey: FREE_LAB_STATE_KEY, kind: trigger })
}

async function armCommitTrigger(page: import('@playwright/test').Page) {
  await page.evaluate(() => { (window as unknown as CommitTriggerWindow).__relFix047CommitTrigger.arm() })
}

async function expectTriggerFired(page: import('@playwright/test').Page, trigger: CommitTrigger) {
  const fired = await page.evaluate(() => (window as unknown as CommitTriggerWindow).__relFix047CommitTrigger.fired)
  expect(fired, 'pré-condição: o gatilho disparou uma vez depois da gravação armada').toBe(trigger === 'none' ? 0 : 1)
}

async function expectNoOtherTabNotice(page: import('@playwright/test').Page) {
  await expect(
    page.getByRole('status').filter({ hasText: OTHER_TAB_NOTICE }),
    'aviso "Dados atualizados em outra aba" depois de gravar na própria aba',
  ).toHaveCount(0)
}

async function openSondaPatientWithExam(page: import('@playwright/test').Page) {
  const patientDialog = await fillSondaPatient(page)
  await patientDialog.getByRole('button', { name: 'Salvar Paciente' }).click()
  await expect(patientDialog).toBeHidden()
  await expect(page.getByRole('heading', { name: 'Pet Sonda', exact: true })).toBeVisible()
  const examDialog = await fillUreiaExam(page)
  await examDialog.getByRole('button', { name: /Salvar Exame/i }).click()
  await expect(examDialog).toBeHidden()
  await expect(page.getByRole('rowheader', { name: /Ureia/ })).toBeVisible()
}

test.describe('REL-FIX-047 aviso de outra aba depois de gravar na própria aba', () => {
  const patientTriggers: Array<{ trigger: CommitTrigger; label: string }> = [
    { trigger: 'none', label: 'controle sem gatilho' },
    { trigger: 'focus', label: 'focus em microtarefa' },
    { trigger: 'focus-timeout', label: 'focus em setTimeout(0)' },
    { trigger: 'visibilitychange', label: 'visibilitychange em microtarefa' },
    { trigger: 'storage', label: 'storage sintético em microtarefa' },
  ]

  for (const { trigger, label } of patientTriggers) {
    test(`AC1: salvar paciente sem aviso de outra aba (${label})`, async ({ page }) => {
      const errors = collectPageErrors(page)
      await installCommitTrigger(page, trigger)
      await openFreeLab(page)
      const dialog = await fillSondaPatient(page)

      await armCommitTrigger(page)
      await dialog.getByRole('button', { name: 'Salvar Paciente' }).click()

      await expect(dialog).toBeHidden()
      await expect(page.getByRole('heading', { name: 'Pet Sonda', exact: true })).toBeVisible()
      await expectTriggerFired(page, trigger)
      await expectNoOtherTabNotice(page)
      expect(errors).toEqual([])
    })
  }

  const retentionCases: Array<{ trigger: RereadTrigger; record: 'paciente' | 'exame' }> = [
    { trigger: 'focus', record: 'paciente' },
    { trigger: 'storage', record: 'paciente' },
    { trigger: 'visibilitychange', record: 'paciente' },
    { trigger: 'focus', record: 'exame' },
  ]

  for (const { trigger, record } of retentionCases) {
    test(`AC2: salvar ${record} com a releitura ultrapassada por ${trigger} sem aviso de outra aba`, async ({ page }) => {
      const errors = collectPageErrors(page)
      await installRereadHold(page)
      await openFreeLab(page)
      if (record === 'exame') await createFreePatient(page)
      const dialog = record === 'exame' ? await fillUreiaExam(page) : await fillSondaPatient(page)

      await armOnCommit(page)
      await dialog.getByRole('button', { name: record === 'exame' ? /Salvar Exame/i : 'Salvar Paciente' }).click()
      await expectHeld(page, 2, 'releitura do salvamento retida (2 digest)')
      await fireTrigger(page, trigger)
      await expectHeld(page, 4, 'releitura nova começou (ultrapassagem)')
      await releaseAll(page)

      await expect(dialog).toBeHidden()
      if (record === 'exame') await expect(page.getByRole('rowheader', { name: /Ureia/ })).toBeVisible()
      else await expect(page.getByRole('heading', { name: 'Pet Sonda', exact: true })).toBeVisible()
      await expectNoOtherTabNotice(page)
      expect(errors).toEqual([])
    })
  }

  test('AC3: salvar exame sem aviso de outra aba (focus em microtarefa)', async ({ page }) => {
    const errors = collectPageErrors(page)
    await installCommitTrigger(page, 'focus')
    await openFreeLab(page)
    await createFreePatient(page)
    const dialog = await fillUreiaExam(page)

    await armCommitTrigger(page)
    await dialog.getByRole('button', { name: /Salvar Exame/i }).click()

    await expect(dialog).toBeHidden()
    await expect(page.getByRole('rowheader', { name: /Ureia/ })).toBeVisible()
    await expectTriggerFired(page, 'focus')
    await expectNoOtherTabNotice(page)
    expect(errors).toEqual([])
  })

  test('AC3: excluir paciente sem aviso de outra aba (focus em microtarefa)', async ({ page }) => {
    const errors = collectPageErrors(page)
    await installCommitTrigger(page, 'focus')
    await openFreeLab(page)
    const patientDialog = await fillSondaPatient(page)
    await patientDialog.getByRole('button', { name: 'Salvar Paciente' }).click()
    await expect(page.getByRole('heading', { name: 'Pet Sonda', exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Voltar para pacientes' }).click()
    await page.getByRole('button', { name: 'Excluir paciente Pet Sonda', exact: true }).click()
    const confirm = page.getByRole('dialog')
    await expect(confirm).toBeVisible()

    await armCommitTrigger(page)
    await confirm.getByRole('button', { name: 'Excluir', exact: true }).click()

    await expect(confirm).toBeHidden()
    await expect(page.getByRole('button', { name: 'Abrir paciente Pet Sonda', exact: true })).toHaveCount(0)
    await expect(page.getByRole('button', { name: /Cadastrar Primeiro Paciente/i })).toBeVisible()
    await expectTriggerFired(page, 'focus')
    await expectNoOtherTabNotice(page)
    expect(errors).toEqual([])
  })

  test('AC3: excluir exame sem aviso de outra aba (focus em microtarefa)', async ({ page }) => {
    const errors = collectPageErrors(page)
    await installCommitTrigger(page, 'focus')
    await openFreeLab(page)
    await openSondaPatientWithExam(page)
    await page.getByRole('button', { name: 'Excluir exame de 2025-01-10', exact: true }).click()
    const confirm = page.getByRole('dialog')
    await expect(confirm).toBeVisible()

    await armCommitTrigger(page)
    await confirm.getByRole('button', { name: 'Excluir', exact: true }).click()

    await expect(confirm).toBeHidden()
    await expect(page.getByRole('rowheader', { name: /Ureia/ })).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Pet Sonda', exact: true })).toBeVisible()
    await expectTriggerFired(page, 'focus')
    await expectNoOtherTabNotice(page)
    expect(errors).toEqual([])
  })

  // AC4: aviso verdadeiro entre duas abas do mesmo contexto, com os eventos do navegador (sem
  // `dispatchEvent` do teste). No caso (b) a aba A já gravou o mesmo documento antes (token
  // próprio da revisão 1) e a aba B grava a revisão 2.
  for (const aWritesFirst of [false, true]) {
    const label = aWritesFirst ? '(b) A gravou antes no mesmo documento' : '(a) A só abriu a planilha'
    test(`AC4: a outra aba mostra o aviso verdadeiro e a que gravou não ${label}`, async ({ context, page: pageA }) => {
      const errors = collectPageErrors(pageA)
      await context.addInitScript(() => {
        localStorage.setItem('vetdorim_analytics_consent', 'declined')
      })
      await openFreeLab(pageA)
      if (aWritesFirst) {
        await createFreePatient(pageA)
        await pageA.getByRole('button', { name: 'Voltar para pacientes' }).click()
        await expect(pageA.getByRole('button', { name: 'Abrir paciente Rex E2E', exact: true })).toBeVisible()
      }

      const pageB = await context.newPage()
      const errorsB = collectPageErrors(pageB)
      await openFreeLab(pageB)
      const dialog = await fillSondaPatient(pageB)
      await dialog.getByRole('button', { name: 'Salvar Paciente' }).click()
      await expect(dialog).toBeHidden()
      await expect(pageB.getByRole('heading', { name: 'Pet Sonda', exact: true })).toBeVisible()

      await expect(pageA.getByRole('status').filter({ hasText: OTHER_TAB_NOTICE_FULL })).toBeVisible()
      await expect(pageA.getByRole('button', { name: 'Abrir paciente Pet Sonda', exact: true })).toBeVisible()
      await expectNoOtherTabNotice(pageB)
      expect(errors).toEqual([])
      expect(errorsB).toEqual([])
    })
  }

  // AC10 (TEST-RF15-02 da REL-FIX-015): roteiro do AC16 com as quatro leituras retidas
  // rejeitadas. A releitura ultrapassada do salvamento não pode abrir o dashboard depois de
  // "Tentar carregar novamente": a tela volta à lista.
  test('AC10: com as duas releituras falhando, "Tentar carregar novamente" mostra a lista e não o dashboard', async ({ page }) => {
    const errors = collectPageErrors(page)
    await installRereadHold(page)
    await openFreeLab(page)
    const dialog = await fillSondaPatient(page)

    await armOnCommit(page)
    await dialog.getByRole('button', { name: 'Salvar Paciente' }).click()
    await expectHeld(page, 2, 'releitura do salvamento retida (2 digest)')
    await fireTrigger(page, 'focus')
    await expectHeld(page, 4, 'releitura nova começou (ultrapassagem)')
    await page.evaluate(() => (window as unknown as HoldWindow).__relFix015Hold.failNewest(4))

    const protectedAlert = page.getByRole('alert').filter({ hasText: 'Dados locais protegidos' })
    await expect(protectedAlert).toBeVisible()
    await expect(dialog).toBeHidden()

    await page.getByRole('button', { name: 'Tentar carregar novamente' }).click()
    await expect(protectedAlert).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Abrir paciente Pet Sonda', exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Pet Sonda', exact: true })).toHaveCount(0)
    await expect(dialog).toHaveCount(0)

    await expectSingleRecordAfterReload(page, 'Pet Sonda', 0)
    expect(errors).toEqual([])
  })
})

// REL-FIX-052 (B-27), AC8: o foco inicial do diálogo (timer de `useAccessibleDialog`) não pode
// tirar a pessoa do campo que ela já escolheu. Sonda sintética: um MutationObserver da página
// foca o campo no instante em que ele entra no DOM, antes do timer, como fazem ditado, leitor
// de tela e extensão que preenche formulário. Não é toque humano; cobre o mecanismo.
async function focusOnInsertion(page: import('@playwright/test').Page, selector: string) {
  await page.evaluate((sel) => {
    const observer = new MutationObserver(() => {
      const element = document.querySelector<HTMLElement>(sel)
      if (!element) return
      element.focus()
      observer.disconnect()
    })
    observer.observe(document.body, { childList: true, subtree: true })
  }, selector)
}

/** Deixa o timer do foco inicial (agendado na montagem do diálogo) disparar antes de digitar. */
async function letInitialFocusTimerRun(page: import('@playwright/test').Page) {
  await page.evaluate(() => new Promise<void>((done) => {
    requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done, 0)))
  }))
}

test.describe('REL-FIX-052 foco inicial do diálogo não rouba o campo escolhido', () => {
  test('AC8 (1): paciente com Nome do Tutor focado antes do foco inicial fica com o texto inteiro', async ({ page }) => {
    await openFreeLab(page)
    await focusOnInsertion(page, '#free-tutor-name')
    await page.getByRole('button', { name: /Cadastrar Primeiro Paciente|Novo Paciente/i }).first().click()
    await expect(page.getByRole('dialog', { name: 'Novo Paciente' })).toBeVisible()
    await letInitialFocusTimerRun(page)

    await page.keyboard.type('Tutor Teste', { delay: 40 })
    await expect(page.getByLabel('Nome do Tutor (obrigatório)', { exact: true })).toHaveValue('Tutor Teste')
    await expect(page.getByLabel('Nome do Pet (obrigatório)', { exact: true })).toHaveValue('')
  })

  test('AC8 (2): exame com Parâmetro 1 focado antes do foco inicial fica com as letras e a data intacta', async ({ page }) => {
    await openFreeLab(page)
    await createFreePatient(page)
    await focusOnInsertion(page, 'input[aria-label="Parâmetro 1"]')
    await page.getByRole('button', { name: /Adicionar Exame/i }).click()
    await expect(page.getByRole('dialog', { name: 'Adicionar Exame Laboratorial' })).toBeVisible()
    const examDate = await page.locator('#free-exam-date').inputValue()
    await letInitialFocusTimerRun(page)

    await page.keyboard.type('Ureia', { delay: 40 })
    await expect(page.getByLabel('Parâmetro 1', { exact: true })).toHaveValue('Ureia')
    await expect(page.locator('#free-exam-date')).toHaveValue(examDate)
  })

  test('AC8 (3): exame com Valor do parâmetro focado antes do foco inicial fica com os dígitos e a data intacta', async ({ page }) => {
    await openFreeLab(page)
    await createFreePatient(page)
    await focusOnInsertion(page, 'input[aria-label^="Valor do parâmetro"]')
    await page.getByRole('button', { name: /Adicionar Exame/i }).click()
    await expect(page.getByRole('dialog', { name: 'Adicionar Exame Laboratorial' })).toBeVisible()
    const examDate = await page.locator('#free-exam-date').inputValue()
    await letInitialFocusTimerRun(page)

    await page.keyboard.type('1503', { delay: 40 })
    await expect(page.getByLabel(/^Valor do parâmetro/).first()).toHaveValue('1503')
    await expect(page.locator('#free-exam-date')).toHaveValue(examDate)
  })

  test('AC3: sem toque, o foco inicial vai ao primeiro campo dos dois diálogos', async ({ page }) => {
    await openFreeLab(page)
    const newPatientButton = page.getByRole('button', { name: /Cadastrar Primeiro Paciente|Novo Paciente/i }).first()
    await newPatientButton.click()
    await expect(page.getByLabel('Nome do Pet (obrigatório)', { exact: true })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog', { name: 'Novo Paciente' })).toBeHidden()

    await createFreePatient(page)
    await page.getByRole('button', { name: /Adicionar Exame/i }).click()
    await expect(page.locator('#free-exam-date')).toBeFocused()
  })

  test('AC4: raiz do diálogo focada antes do foco inicial não conta, o foco vai ao primeiro campo', async ({ page }) => {
    await openFreeLab(page)
    await focusOnInsertion(page, '[role="dialog"]')
    await page.getByRole('button', { name: /Cadastrar Primeiro Paciente|Novo Paciente/i }).first().click()
    await expect(page.getByRole('dialog', { name: 'Novo Paciente' })).toBeVisible()
    await expect(page.getByLabel('Nome do Pet (obrigatório)', { exact: true })).toBeFocused()
  })
})


// ---------------------------------------------------------------------------
// REL-FIX-057 (B-108, TEST-RF47-01): voltar para a aba (`focus` ou `visibilitychange`) sem
// nenhuma gravação nesta carga da página não mostra "Dados atualizados em outra aba". Cadastrar
// e RECARREGAR: depois de recarregar o registro de tokens próprios está vazio, então só a
// comparação com o último token aplicado (`FreeLabApp.tsx`) impede o aviso. Sem recarregar, o
// token da gravação própria esconderia a falta dessa comparação. Dados fictícios.
// ---------------------------------------------------------------------------

type DigestWindow = Window & { __relFix057Digests: { settled: number } }

// Conta as leituras do armazenamento (cada leitura chama `digest` duas vezes): `settled` sobe
// só depois de a promessa resolver, antes de o app continuar.
async function installDigestCounter(page: import('@playwright/test').Page) {
  await page.addInitScript(() => {
    const scope = window as unknown as DigestWindow
    const counter = { settled: 0 }
    scope.__relFix057Digests = counter
    const originalDigest = SubtleCrypto.prototype.digest
    SubtleCrypto.prototype.digest = function digest(
      this: SubtleCrypto,
      ...args: Parameters<SubtleCrypto['digest']>
    ): Promise<ArrayBuffer> {
      return originalDigest.apply(this, args).finally(() => { counter.settled += 1 })
    }
  })
}

const settledDigests = (page: import('@playwright/test').Page) =>
  page.evaluate(() => (window as unknown as DigestWindow).__relFix057Digests.settled)

async function expectNoNoticeWithoutWrite(page: import('@playwright/test').Page) {
  await expect(
    page.getByRole('status').filter({ hasText: OTHER_TAB_NOTICE }),
    'aviso "Dados atualizados em outra aba" ao voltar para a aba sem nenhuma gravação',
  ).toHaveCount(0)
}

test.describe('REL-FIX-057 voltar para a aba sem gravação não mostra aviso de outra aba', () => {
  const returnTriggers: RereadTrigger[] = ['focus', 'visibilitychange']

  for (const trigger of returnTriggers) {
    test(`AC1: cadastrar, recarregar e disparar ${trigger} sem gravar não mostra o aviso`, async ({ page }) => {
      const errors = collectPageErrors(page)
      await installDigestCounter(page)
      await openFreeLab(page)
      await createFreePatient(page)
      await page.reload()
      await expect(page.getByRole('button', { name: 'Abrir paciente Rex E2E', exact: true })).toBeVisible()
      await expectNoNoticeWithoutWrite(page)
      const settledBefore = await settledDigests(page)

      await fireTrigger(page, trigger)

      // Pré-condição: a releitura disparada pelo gatilho chegou ao fim (duas chamadas de `digest`
      // por leitura); só então a contagem 0 vale. Duas voltas de quadro e um `setTimeout(0)`
      // deixam o React aplicar o que a releitura decidiu.
      await expect.poll(() => settledDigests(page), {
        message: `pré-condição: ${trigger} provocou uma releitura`,
      }).toBeGreaterThanOrEqual(settledBefore + 2)
      await page.evaluate(() => new Promise<void>((done) => {
        requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done, 0)))
      }))
      await expectNoNoticeWithoutWrite(page)
      await expect(page.getByRole('button', { name: 'Abrir paciente Rex E2E', exact: true })).toBeVisible()
      expect(errors).toEqual([])
    })
  }
})

// ---------------------------------------------------------------------------
// REL-FIX-059 (B-111, TEST-RF57-01 a 03 e M18 da REL-FIX-057): o aviso VERDADEIRO "Dados
// atualizados em outra aba" e o segundo retorno à aba. Quatro roteiros: (1) A grava as revisões
// 1 a 9 e B grava a 10 (a revisão passa de um para dois dígitos); (2) A cadastra e fica no
// dashboard, B cadastra (o token aplicado de A não pode ser limpo ao cadastrar); (3) três
// gatilhos seguidos depois de recarregar, cada um com a pré-condição de que a releitura terminou;
// (4) aviso verdadeiro só pelo `focus` ou `visibilitychange`, com os eventos `storage` de A
// engolidos (aba suspensa). Dados fictícios.
// ---------------------------------------------------------------------------

type StorageSeenWindow = Window & { __relFix059StorageSeen: { count: number } }

const storedRevision = (page: import('@playwright/test').Page) =>
  page.evaluate((stateKey) => {
    const raw = localStorage.getItem(stateKey)
    return raw ? (JSON.parse(raw) as { revision: number }).revision : 0
  }, FREE_LAB_STATE_KEY)

async function declineAnalyticsConsent(context: import('@playwright/test').BrowserContext) {
  await context.addInitScript(() => {
    localStorage.setItem('vetdorim_analytics_consent', 'declined')
  })
}

// Aba suspensa simulada: o ouvinte de captura engole todo evento `storage` antes do ouvinte da
// planilha (registrado depois, na fase de bolha) e conta quantos chegaram.
async function swallowStorageEvents(page: import('@playwright/test').Page) {
  await page.addInitScript(() => {
    const seen = { count: 0 }
    ;(window as unknown as StorageSeenWindow).__relFix059StorageSeen = seen
    window.addEventListener('storage', (event) => {
      seen.count += 1
      event.stopImmediatePropagation()
    }, true)
  })
}

const swallowedStorageEvents = (page: import('@playwright/test').Page) =>
  page.evaluate(() => (window as unknown as StorageSeenWindow).__relFix059StorageSeen.count)

async function expectOtherTabNotice(page: import('@playwright/test').Page) {
  await expect(
    page.getByRole('status').filter({ hasText: OTHER_TAB_NOTICE_FULL }),
    'aviso verdadeiro "Dados atualizados em outra aba" depois de a outra aba gravar',
  ).toBeVisible()
}

test.describe('REL-FIX-059 aviso verdadeiro de outra aba e segundo retorno à aba', () => {
  test('AC1: A grava as revisões 1 a 9 e B grava a 10; A mostra o aviso', async ({ context, page: pageA }) => {
    test.slow() // nove gravações pela tela (cerca de 2 s cada); o limite de 30 s do arquivo não basta
    const errors = collectPageErrors(pageA)
    await declineAnalyticsConsent(context)
    await openFreeLab(pageA)
    await openSondaPatientWithExam(pageA)
    for (let revision = 3; revision <= 9; revision += 1) {
      const dialog = await fillUreiaExam(pageA)
      await dialog.getByRole('button', { name: /Salvar Exame/i }).click()
      await expect(dialog).toBeHidden()
      await expect.poll(() => storedRevision(pageA), { message: `pré-condição: A gravou a revisão ${revision}` }).toBe(revision)
    }
    await expectNoOtherTabNotice(pageA)

    const pageB = await context.newPage()
    const errorsB = collectPageErrors(pageB)
    await openFreeLab(pageB)
    await expect(pageB.getByRole('button', { name: 'Abrir paciente Pet Sonda', exact: true })).toBeVisible()
    await createFreePatient(pageB)
    expect(await storedRevision(pageB), 'pré-condição: B gravou a revisão 10').toBe(10)

    await expectOtherTabNotice(pageA)
    await pageA.getByRole('button', { name: 'Voltar para pacientes' }).click()
    await expect(pageA.getByRole('button', { name: 'Abrir paciente Rex E2E', exact: true })).toBeVisible()
    await expectNoOtherTabNotice(pageB)
    expect(errors).toEqual([])
    expect(errorsB).toEqual([])
  })

  test('AC2: A cadastra e fica no dashboard, B cadastra; A mostra o aviso', async ({ context, page: pageA }) => {
    const errors = collectPageErrors(pageA)
    await declineAnalyticsConsent(context)
    await openFreeLab(pageA)
    await createFreePatient(pageA)
    expect(await storedRevision(pageA), 'pré-condição: A gravou a revisão 1').toBe(1)
    await expectNoOtherTabNotice(pageA)

    const pageB = await context.newPage()
    const errorsB = collectPageErrors(pageB)
    await openFreeLab(pageB)
    await expect(pageB.getByRole('button', { name: 'Abrir paciente Rex E2E', exact: true })).toBeVisible()
    const dialog = await fillSondaPatient(pageB)
    await dialog.getByRole('button', { name: 'Salvar Paciente' }).click()
    await expect(dialog).toBeHidden()
    expect(await storedRevision(pageB), 'pré-condição: B gravou a revisão 2').toBe(2)

    await expectOtherTabNotice(pageA)
    await pageA.getByRole('button', { name: 'Voltar para pacientes' }).click()
    await expect(pageA.getByRole('button', { name: 'Abrir paciente Pet Sonda', exact: true })).toBeVisible()
    await expectNoOtherTabNotice(pageB)
    expect(errors).toEqual([])
    expect(errorsB).toEqual([])
  })

  const returnTriggers: RereadTrigger[] = ['focus', 'visibilitychange']

  for (const trigger of returnTriggers) {
    test(`AC3: cadastrar, recarregar e disparar ${trigger} três vezes sem gravar não mostra o aviso`, async ({ page }) => {
      const errors = collectPageErrors(page)
      await installDigestCounter(page)
      await openFreeLab(page)
      await createFreePatient(page)
      await page.reload()
      await expect(page.getByRole('button', { name: 'Abrir paciente Rex E2E', exact: true })).toBeVisible()
      await expectNoNoticeWithoutWrite(page)

      for (const returnNumber of [1, 2, 3]) {
        const settledBefore = await settledDigests(page)
        await fireTrigger(page, trigger)
        await expect.poll(() => settledDigests(page), {
          message: `pré-condição: o ${returnNumber}º ${trigger} provocou uma releitura`,
        }).toBeGreaterThanOrEqual(settledBefore + 2)
        await page.evaluate(() => new Promise<void>((done) => {
          requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done, 0)))
        }))
        await expectNoNoticeWithoutWrite(page)
      }
      await expect(page.getByRole('button', { name: 'Abrir paciente Rex E2E', exact: true })).toBeVisible()
      expect(errors).toEqual([])
    })
  }

  for (const trigger of returnTriggers) {
    test(`AC4: com os eventos storage de A engolidos, só o ${trigger} traz o aviso verdadeiro`, async ({ context, page: pageA }) => {
      const errors = collectPageErrors(pageA)
      await declineAnalyticsConsent(context)
      await swallowStorageEvents(pageA)
      await installDigestCounter(pageA)
      await openFreeLab(pageA)

      const pageB = await context.newPage()
      const errorsB = collectPageErrors(pageB)
      await openFreeLab(pageB)
      const dialog = await fillSondaPatient(pageB)
      await dialog.getByRole('button', { name: 'Salvar Paciente' }).click()
      await expect(dialog).toBeHidden()
      expect(await storedRevision(pageB), 'pré-condição: B gravou a revisão 1').toBe(1)

      await expect.poll(() => swallowedStorageEvents(pageA), {
        message: 'pré-condição: o evento storage da gravação de B chegou a A e foi engolido',
      }).toBeGreaterThanOrEqual(1)
      const settledBefore = await settledDigests(pageA)
      await expectNoNoticeWithoutWrite(pageA)
      await expect(pageA.getByRole('button', { name: 'Abrir paciente Pet Sonda', exact: true })).toHaveCount(0)

      await fireTrigger(pageA, trigger)

      await expect.poll(() => settledDigests(pageA), {
        message: `pré-condição: ${trigger} provocou uma releitura em A`,
      }).toBeGreaterThanOrEqual(settledBefore + 2)
      await expectOtherTabNotice(pageA)
      await expect(pageA.getByRole('button', { name: 'Abrir paciente Pet Sonda', exact: true })).toBeVisible()
      await expectNoOtherTabNotice(pageB)
      expect(errors).toEqual([])
      expect(errorsB).toEqual([])
    })
  }
})

// ---------------------------------------------------------------------------
// REL-FIX-065 (B-113, TEST-RF59-01 a 03): o aviso VERDADEIRO "Dados atualizados em outra aba" em
// três situações que o bloco `REL-FIX-059` não cobre: (1) a outra aba grava só um exame (sem
// paciente novo); (2) A exclui um paciente na lista e a outra aba cadastra; (3) o aviso fica ao
// trocar de tela (D5 da `REL-FIX-047`: uma vez mostrado, fica até recarregar). Dados fictícios.
// ---------------------------------------------------------------------------

test.describe('REL-FIX-065 aviso verdadeiro de outra aba sem paciente novo, depois de excluir e ao trocar de tela', () => {
  test('AC1: B grava só um exame (sem paciente novo); A, na lista, mostra o aviso', async ({ context, page: pageA }) => {
    const errors = collectPageErrors(pageA)
    await declineAnalyticsConsent(context)
    await openFreeLab(pageA)
    await createFreePatient(pageA)
    await pageA.getByRole('button', { name: 'Voltar para pacientes' }).click()
    await expect(pageA.getByRole('button', { name: 'Abrir paciente Rex E2E', exact: true })).toBeVisible()
    await expect.poll(() => storedRevision(pageA), { message: 'pré-condição: A gravou a revisão 1' }).toBe(1)
    await expectNoOtherTabNotice(pageA)

    const pageB = await context.newPage()
    const errorsB = collectPageErrors(pageB)
    await openFreeLab(pageB)
    await pageB.getByRole('button', { name: 'Abrir paciente Rex E2E', exact: true }).click()
    await expect(pageB.getByRole('heading', { name: 'Rex E2E', exact: true })).toBeVisible()
    const dialog = await fillUreiaExam(pageB)
    await dialog.getByRole('button', { name: /Salvar Exame/i }).click()
    await expect(dialog).toBeHidden()
    await expect(pageB.getByRole('rowheader', { name: /Ureia/ })).toBeVisible()
    await expect.poll(() => storedRevision(pageB), { message: 'pré-condição: B gravou a revisão 2 (só um exame)' }).toBe(2)

    await expectOtherTabNotice(pageA)
    await expect(pageA.getByRole('button', { name: 'Abrir paciente Rex E2E', exact: true })).toBeVisible()
    await expectNoOtherTabNotice(pageB)
    expect(errors).toEqual([])
    expect(errorsB).toEqual([])
  })

  test('AC2: A exclui um paciente na lista e B cadastra; A mostra o aviso', async ({ context, page: pageA }) => {
    const errors = collectPageErrors(pageA)
    await declineAnalyticsConsent(context)
    await openFreeLab(pageA)
    await createFreePatient(pageA)
    await pageA.getByRole('button', { name: 'Voltar para pacientes' }).click()
    await pageA.getByRole('button', { name: 'Excluir paciente Rex E2E', exact: true }).click()
    const confirm = pageA.getByRole('dialog')
    await expect(confirm).toBeVisible()
    await confirm.getByRole('button', { name: 'Excluir', exact: true }).click()
    await expect(confirm).toBeHidden()
    await expect(pageA.getByRole('button', { name: /Cadastrar Primeiro Paciente/i })).toBeVisible()
    await expect.poll(() => storedRevision(pageA), { message: 'pré-condição: A gravou a revisão 2 (exclusão)' }).toBe(2)
    await expectNoOtherTabNotice(pageA)

    const pageB = await context.newPage()
    const errorsB = collectPageErrors(pageB)
    await openFreeLab(pageB)
    const dialog = await fillSondaPatient(pageB)
    await dialog.getByRole('button', { name: 'Salvar Paciente' }).click()
    await expect(dialog).toBeHidden()
    await expect.poll(() => storedRevision(pageB), { message: 'pré-condição: B gravou a revisão 3' }).toBe(3)

    await expectOtherTabNotice(pageA)
    await expect(pageA.getByRole('button', { name: 'Abrir paciente Pet Sonda', exact: true })).toBeVisible()
    await expectNoOtherTabNotice(pageB)
    expect(errors).toEqual([])
    expect(errorsB).toEqual([])
  })

  test('AC3: o aviso verdadeiro continua na tela ao abrir paciente e ao voltar para a lista', async ({ context, page: pageA }) => {
    const errors = collectPageErrors(pageA)
    await declineAnalyticsConsent(context)
    await openFreeLab(pageA)
    await createFreePatient(pageA)
    await pageA.getByRole('button', { name: 'Voltar para pacientes' }).click()
    await expect(pageA.getByRole('button', { name: 'Abrir paciente Rex E2E', exact: true })).toBeVisible()
    await expectNoOtherTabNotice(pageA)

    const pageB = await context.newPage()
    const errorsB = collectPageErrors(pageB)
    await openFreeLab(pageB)
    const dialog = await fillSondaPatient(pageB)
    await dialog.getByRole('button', { name: 'Salvar Paciente' }).click()
    await expect(dialog).toBeHidden()
    await expect.poll(() => storedRevision(pageB), { message: 'pré-condição: B gravou a revisão 2' }).toBe(2)

    await expectOtherTabNotice(pageA)
    // Abrir paciente (handleSelectPatient) não apaga o aviso.
    await pageA.getByRole('button', { name: 'Abrir paciente Rex E2E', exact: true }).click()
    await expect(pageA.getByRole('heading', { name: 'Rex E2E', exact: true })).toBeVisible()
    await expectOtherTabNotice(pageA)
    // Voltar para a lista (handleBack) também não apaga o aviso.
    await pageA.getByRole('button', { name: 'Voltar para pacientes' }).click()
    await expect(pageA.getByRole('button', { name: 'Abrir paciente Pet Sonda', exact: true })).toBeVisible()
    await expectOtherTabNotice(pageA)
    expect(errors).toEqual([])
    expect(errorsB).toEqual([])
  })
})
