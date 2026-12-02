import { expect, test, type Page } from '@playwright/test'
import { createFreePatientWithExams } from './free-lab-utils'

/**
 * ITER-005 (AC28): teclado e árvore de acessibilidade nas páginas públicas.
 * Grupo `public` de tests/e2e-groups.json. Complementa, sem repetir:
 * - tools-functional.spec.ts (IRIS: Enter/Espaço alternam aria-pressed, erro da
 *   creatinina com foco, região viva vazia antes e preenchida depois);
 * - weight-history-safety.spec.ts (controle de peso: foco no primeiro inválido,
 *   aria-describedby e resumo);
 * - lab-free-graficos.spec.ts (gráficos: aria-pressed dos chips e tabela de dados);
 * - accessibility-navigation.spec.ts (link de pular, menu móvel com Escape).
 * O diálogo de confirmação (AC28 e) é do grupo autenticado (lab-acessivel.spec.ts).
 * Ordem esperada: especificação ITER-005, seção 7.2.
 */

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('vetdorim_analytics_consent', 'declined'))
})

/** Descrição curta e estável do elemento focado (papel + nome), sem conteúdo digitado. */
async function focusedLabel(page: Page) {
  return page.evaluate(() => {
    const element = document.activeElement as HTMLElement | null
    if (!element || element === document.body) return 'body'
    if (element.id) return `#${element.id}`
    const name = element.getAttribute('aria-label') ?? element.textContent?.replace(/\s+/g, ' ').trim() ?? ''
    // Emojis decorativos (aria-hidden) entram no textContent: tira o que não é letra.
    return `${element.tagName.toLowerCase()}:${name.replace(/^[^\p{L}\p{N}]+/u, '').slice(0, 60)}`
  })
}

async function tabSequence(page: Page, presses: number, key = 'Tab') {
  const sequence: string[] = []
  for (let i = 0; i < presses; i += 1) {
    await page.keyboard.press(key)
    sequence.push(await focusedLabel(page))
  }
  return sequence
}

/** Tab até o alvo receber foco (no máximo `limit` vezes); devolve quantos Tabs. */
async function tabUntilFocused(page: Page, target: import('@playwright/test').Locator, limit = 60) {
  for (let i = 1; i <= limit; i += 1) {
    await page.keyboard.press('Tab')
    if (await target.evaluate((element) => element === document.activeElement)) return i
  }
  throw new Error(`alvo não alcançado por Tab em ${limit} passos`)
}

/** Todo id de aria-describedby existe e o conjunto contém o texto esperado. */
async function expectDescribedBy(page: Page, selector: string, expectedText: RegExp) {
  const described = await page.locator(selector).evaluate((element) => {
    const ids = (element.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean)
    return ids.map((id) => ({ id, exists: !!document.getElementById(id), text: document.getElementById(id)?.textContent?.trim() ?? '' }))
  })
  expect(described.length, `${selector} sem aria-describedby`).toBeGreaterThan(0)
  expect(described.filter((item) => !item.exists).map((item) => item.id), `${selector}: ids inexistentes em aria-describedby`).toEqual([])
  expect(described.map((item) => item.text).join(' ')).toMatch(expectedText)
}

test.describe('teclado e árvore de acessibilidade (AC28)', () => {
  test('IRIS: ordem de Tab da seção 7.2, do link de pular ao botão, e saída para o rodapé', async ({ page }) => {
    await page.goto('/ferramentas/estadiamento-iris')
    const sequence = await tabSequence(page, 17)
    expect(sequence).toEqual([
      'a:Pular para o conteúdo principal',
      'a:Vet do Rim — Nefrologia e Urologia Veterinária — Início',
      'a:Blog Científico',
      'a:Ferramentas',
      'a:Lab Evolution',
      expect.stringMatching(/^button:Mudar para modo (escuro|claro)$/),
      'a:Entrar',
      'button:Cão',
      'button:Gato',
      'button:Tutor',
      'button:Veterinário',
      '#creatinina',
      '#sdma',
      '#upc',
      '#pressao',
      'button:Classificar faixa de estadiamento IRIS',
      // Resultado ainda ausente: o próximo foco já é o rodapé.
      'a:Vet do Rim — Nefrologia e Urologia Veterinária — Início',
    ])
  })

  test('IRIS: árvore de acessibilidade dos controles (nome, papel, estado) antes e depois de alternar', async ({ page }) => {
    await page.goto('/ferramentas/estadiamento-iris')
    const form = page.locator('form').filter({ has: page.locator('#creatinina') })

    await expect(form).toMatchAriaSnapshot(`
      - group "Espécie":
        - button "Cão" [pressed]
        - button "Gato"
      - group "Linguagem":
        - button "Tutor" [pressed]
        - button "Veterinário"
      - spinbutton "Creatinina sérica (mg/dL) (obrigatório)"
      - spinbutton "SDMA (μg/dL) (opcional)"
      - spinbutton "Razão P:C Urinária (UPC) (opcional)"
      - spinbutton "Pressão arterial sistólica (mmHg) (opcional)"
      - button "Classificar faixa de estadiamento IRIS"
    `)
    // Região viva montada e vazia antes do resultado.
    await expect(page.locator('#iris-anuncio')).toMatchAriaSnapshot('- status')
    await expect(page.locator('#iris-anuncio')).toHaveAttribute('aria-live', 'polite')

    await page.getByRole('button', { name: 'Gato', exact: true }).focus()
    await page.keyboard.press('Space')
    await page.getByRole('button', { name: 'Veterinário', exact: true }).focus()
    await page.keyboard.press('Enter')
    await expect(form).toMatchAriaSnapshot(`
      - group "Espécie":
        - button "Cão"
        - button "Gato" [pressed]
      - group "Linguagem":
        - button "Tutor"
        - button "Veterinário" [pressed]
    `)
  })

  test('IRIS: do início ao resultado só pelo teclado; resumo na região viva e estágio atual marcado', async ({ page }) => {
    await page.goto('/ferramentas/estadiamento-iris')
    await tabUntilFocused(page, page.getByRole('button', { name: 'Gato', exact: true }))
    await page.keyboard.press('Space')
    await page.keyboard.press('Tab') // Tutor
    await page.keyboard.press('Tab') // Veterinário
    await page.keyboard.press('Enter')
    await page.keyboard.press('Tab')
    await expect(page.locator('#creatinina')).toBeFocused()
    await page.keyboard.type('3.2')
    await page.keyboard.press('Tab')
    await page.keyboard.type('30')
    await page.keyboard.press('Tab')
    await page.keyboard.type('0.7')
    await page.keyboard.press('Tab')
    await page.keyboard.type('165')
    await page.keyboard.press('Tab')
    await expect(page.getByRole('button', { name: /Classificar faixa de estadiamento IRIS/i })).toBeFocused()
    await page.keyboard.press('Enter')

    const status = page.locator('#iris-anuncio')
    await expect(status).toMatchAriaSnapshot(`
      - status: /Estágio 3 — Azotemia Moderada/
    `)
    const result = page.getByTestId('iris-resultado')
    await expect(result.getByRole('heading', { level: 2, name: 'Estágio 3' })).toBeVisible()
    await expect(result.getByTestId('iris-aviso')).toBeVisible()
    await expect(page.locator('[aria-current="true"]').filter({ hasText: 'Estágio 3' })).toContainText('Estágio atual')
    // O resultado não rouba o foco: ele continua no botão que o gerou.
    await expect(page.getByRole('button', { name: /Classificar faixa de estadiamento IRIS/i })).toBeFocused()
  })

  test('IRIS: envio inválido por Enter leva o foco à creatinina e a descrição aponta para ids existentes', async ({ page }) => {
    await page.goto('/ferramentas/estadiamento-iris')
    await tabUntilFocused(page, page.getByRole('button', { name: /Classificar faixa de estadiamento IRIS/i }))
    await page.keyboard.press('Enter')
    await expect(page.locator('#creatinina')).toBeFocused()
    await expect(page.locator('#creatinina')).toHaveAttribute('aria-invalid', 'true')
    await expectDescribedBy(page, '#creatinina', /Insira a creatinina sérica/)
    // Os campos opcionais também apontam só para ids que existem (dica).
    for (const id of ['#sdma', '#upc', '#pressao']) await expectDescribedBy(page, id, /Normal/)
  })

  test('planilha: tabela evolutiva rolável alcançada por Tab e rolada pelas setas (viewport estreito)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/ferramentas/planilha-laboratorial')
    await createFreePatientWithExams(page)
    await page.getByRole('tab', { name: /Laboratorial/ }).click()

    // AC15 (Onda 4): o nome só é exposto com o papel de região.
    const scroller = page.getByRole('region', { name: /^Planilha evolutiva; deslize horizontalmente/ })
    await expect(scroller).toBeVisible()
    const overflow = await scroller.evaluate((element) => element.scrollWidth - element.clientWidth)
    expect(overflow, 'a tabela precisa transbordar no viewport estreito para o teste valer').toBeGreaterThan(0)

    await page.getByRole('tab', { name: /Laboratorial/ }).focus()
    await tabUntilFocused(page, scroller, 20)
    await expect(scroller).toBeFocused()
    const before = await scroller.evaluate((element) => element.scrollLeft)
    for (let i = 0; i < 6; i += 1) await page.keyboard.press('ArrowRight')
    await expect.poll(() => scroller.evaluate((element) => element.scrollLeft)).toBeGreaterThan(before)
    for (let i = 0; i < 12; i += 1) await page.keyboard.press('ArrowLeft')
    await expect.poll(() => scroller.evaluate((element) => element.scrollLeft)).toBe(0)
  })

  test('planilha: abas por setas, chips de parâmetro e "Ver dados do gráfico" alcançados por Tab', async ({ page }) => {
    await page.goto('/ferramentas/planilha-laboratorial')
    await createFreePatientWithExams(page)

    // Abas: padrão de tablist (setas movem entre abas).
    const labTab = page.getByRole('tab', { name: /Laboratorial/ })
    await labTab.click()
    await labTab.focus()
    await page.keyboard.press('ArrowRight')
    const chartsTab = page.getByRole('tab', { name: /Gráficos/ })
    await expect(chartsTab).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(chartsTab).toHaveAttribute('aria-selected', 'true')

    const chip = page.getByRole('group', { name: 'Parâmetros' }).getByRole('button', { name: 'Creatinina' })
    // Os gráficos carregam sob demanda: espera o painel antes de percorrer.
    await expect(chip).toBeVisible()
    await chartsTab.focus()
    await tabUntilFocused(page, chip, 20)
    await expect(chip).toHaveAttribute('aria-pressed', 'true')

    const summary = page.locator('summary', { hasText: 'Ver dados do gráfico' }).first()
    await tabUntilFocused(page, summary, 20)
    await page.keyboard.press('Enter')
    await expect(page.getByRole('table', { name: 'Creatinina: valores por data' })).toBeVisible()
  })

  test('menu do Header no viewport móvel: ordem de Tab, árvore e foco no primeiro link', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/')
    const sequence = await tabSequence(page, 4)
    expect(sequence).toEqual([
      'a:Pular para o conteúdo principal',
      'a:Vet do Rim — Nefrologia e Urologia Veterinária — Início',
      expect.stringMatching(/^button:Mudar para modo (escuro|claro)$/),
      'button:Abrir menu',
    ])
    await expect(page.getByRole('button', { name: 'Abrir menu' })).toHaveAttribute('aria-expanded', 'false')
    await page.keyboard.press('Enter')

    const nav = page.getByRole('navigation', { name: 'Navegação mobile' })
    await expect(nav).toMatchAriaSnapshot(`
      - navigation "Navegação mobile":
        - link "Blog Científico"
        - link "Ferramentas"
        - link "Lab Evolution"
        - link "Entrar"
    `)
    await expect(nav.getByRole('link', { name: 'Blog Científico' })).toBeFocused()
    expect(await tabSequence(page, 3)).toEqual(['a:Ferramentas', 'a:Lab Evolution', 'a:Entrar'])
    await expect(page.getByRole('button', { name: /(Abrir|Fechar) menu/ })).toHaveAttribute('aria-expanded', 'true')
  })
})

// AC28 (f): nenhuma armadilha de teclado nas páginas do AC26. Percorre a página
// inteira com Tab até o foco sair do documento (ou voltar ao primeiro elemento);
// uma armadilha prende o foco num ciclo e esgota o limite.
const NO_TRAP_PAGES = [
  '/',
  '/ferramentas',
  '/ferramentas/estadiamento-iris',
  '/ferramentas/controle-de-peso',
  '/ferramentas/injuria-renal-aguda',
  '/ferramentas/planilha-laboratorial',
  '/ferramentas/dieta-renal',
  '/ferramentas/fluidoterapia',
  '/ferramentas/reposicao-eletrolitica',
  '/blog',
  '/blog/estadiamento-iris-doenca-renal-cronica',
  '/legal/privacidade',
  '/auth/login',
  '/auth/cadastro',
  '/auth/recuperar-senha',
]

test.describe('sem armadilha de teclado (AC28 f)', () => {
  for (const path of NO_TRAP_PAGES) {
    test(`${path}: Tab percorre a página inteira e sai`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto(path)
      await expect(page.locator('h1').first()).toBeVisible()
      const LIMIT = 400
      const seen: string[] = []
      let first: string | null = null
      let completed = false
      for (let i = 0; i < LIMIT; i += 1) {
        await page.keyboard.press('Tab')
        const current = await page.evaluate(() => {
          const element = document.activeElement
          if (!element || element === document.body || element === document.documentElement) return 'body'
          // Identidade estável do nó: caminho no DOM.
          const path: string[] = []
          let node: Element | null = element
          while (node && node !== document.body) {
            const parent: Element | null = node.parentElement
            path.unshift(String(parent ? Array.prototype.indexOf.call(parent.children, node) : 0))
            node = parent
          }
          return path.join('.')
        })
        if (current === 'body' && i > 0) { completed = true; break }
        if (first === null) first = current
        else if (current === first) { completed = true; break }
        seen.push(current)
      }
      const tail = seen.slice(-30)
      expect(
        completed,
        `foco não saiu da página em ${LIMIT} Tabs; últimos focos distintos: ${new Set(tail).size}`,
      ).toBe(true)
      expect(seen.length, 'a página precisa ter elementos focáveis').toBeGreaterThan(2)
    })
  }
})
