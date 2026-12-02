// ITER-005 (AC23): teclado nos fluxos públicos alterados, só com `page.keyboard` nos passos
// verificados (o `focus()` inicial só posiciona o ponto de partida; nenhum `click()`).
// Verificações K1…K7 de docs/qa/plano-axe-ITER-005.md §5:
//   K1 ordem de foco (IRIS) · K2 Enter/Espaço em aria-pressed · K3 foco visível com contraste
//   do indicador ≥ 3:1 (WCAG 1.4.11) · K4 foco no primeiro inválido + resumo em role="status"
//   · K5 seletor e alternativa textual dos gráficos · K6 diálogos públicos · K7 árvore de
//   acessibilidade (toMatchAriaSnapshot).
// Complementa iris-unificada.spec.ts (K2, K4 e K7 da IRIS já estão lá).
// Dados sintéticos (`Thor E2E`, `Rex E2E`, `Tutor E2E`); nada digitado vai para relatório.
import { expect, test, type Locator, type Page } from '@playwright/test'

import { THEMES, prepareA11yPage, type Theme } from './a11y-scenarios'

const IRIS = '/ferramentas/estadiamento-iris'
const PESO = '/ferramentas/controle-de-peso'
const PLANILHA = '/ferramentas/planilha-laboratorial'
const IRA = '/ferramentas/injuria-renal-aguda'

type Focused = { tag: string; role: string | null; name: string; id: string; top: number; left: number }
type Indicator = { kind: 'none' | 'auto' | 'outline' | 'ring'; width: number; ratio: number | null; detail: string }

async function open(page: Page, route: string, theme: Theme = 'light') {
  await prepareA11yPage(page, theme, { id: 'teclado', route })
  await page.goto(route)
  await expect(page.locator('h1').first()).toBeVisible()
}

/** Descreve o elemento focado: papel/nome aproximados e posição na página. */
function describeFocused(page: Page): Promise<Focused> {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement
    const rect = el.getBoundingClientRect()
    const labelledBy = el.getAttribute('aria-labelledby')
    const byIds = labelledBy
      ? labelledBy.split(/\s+/).map((id) => document.getElementById(id)?.textContent?.trim() ?? '').join(' ')
      : ''
    const labelFor = el.id ? document.querySelector(`label[for="${CSS.escape(el.id)}"]`)?.textContent?.trim() : ''
    const name = (el.getAttribute('aria-label') ?? (byIds || labelFor || el.textContent || '')).replace(/\s+/g, ' ').trim()
    return {
      tag: el.tagName.toLowerCase(),
      role: el.getAttribute('role'),
      name,
      id: el.id,
      top: rect.top + window.scrollY,
      left: rect.left + window.scrollX,
    }
  })
}

/**
 * K3: indicador de foco do elemento ativo. `auto` = anel nativo do navegador (Chromium desenha
 * anel de duas cores, contrastante por construção); `outline`/`ring` têm a cor comparada com o
 * fundo adjacente (ancestral composto e, se houver, o `ring-offset`), exigindo ≥ 3:1.
 */
function focusIndicator(page: Page): Promise<Indicator> {
  return page.evaluate(async () => {
    // Espera as transições do elemento focado (ex.: `transition-all` em links) terminarem.
    const active = document.activeElement as HTMLElement | null
    await Promise.all((active?.getAnimations() ?? []).map((animation) => animation.finished.catch(() => undefined)))
    const canvas = document.createElement('canvas')
    canvas.width = 1
    canvas.height = 1
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!
    const rgba = (color: string): [number, number, number, number] => {
      ctx.clearRect(0, 0, 1, 1)
      ctx.fillStyle = 'rgba(0,0,0,0)'
      ctx.fillStyle = color
      ctx.fillRect(0, 0, 1, 1)
      const d = ctx.getImageData(0, 0, 1, 1).data
      return [d[0], d[1], d[2], d[3] / 255]
    }
    const lum = ([r, g, b]: number[]) => {
      const c = [r, g, b].map((v) => {
        const s = v / 255
        return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
    }
    const ratio = (a: number[], b: number[]) => {
      const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m)
      return Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100
    }
    const blend = (top: number[], bottom: number[]) => [0, 1, 2].map((i) => top[i] * top[3] + bottom[i] * (1 - top[3]))
    /** Fundo sólido efetivo a partir de `start` (compõe camadas semitransparentes). */
    const backgroundFrom = (start: Element | null) => {
      const layers: number[][] = []
      for (let node = start; node; node = node.parentElement) {
        const color = rgba(getComputedStyle(node).backgroundColor)
        if (color[3] > 0) layers.push(color)
        if (color[3] >= 0.99) break
      }
      let base = [255, 255, 255]
      for (const layer of layers.reverse()) base = blend(layer, base)
      return base
    }

    const el = document.activeElement as HTMLElement
    const cs = getComputedStyle(el)
    const outer = backgroundFrom(el.parentElement)
    if (cs.outlineStyle === 'auto') return { kind: 'auto', width: parseFloat(cs.outlineWidth), ratio: null, detail: 'anel nativo' }
    if (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) {
      const color = rgba(cs.outlineColor)
      return { kind: 'outline', width: parseFloat(cs.outlineWidth), ratio: ratio(blend(color, outer), outer), detail: cs.outlineColor }
    }
    // box-shadow: separa as sombras no nível de topo (cores podem ter vírgulas entre parênteses).
    const shadows: string[] = []
    let depth = 0
    let current = ''
    for (const ch of cs.boxShadow) {
      if (ch === '(') depth++
      if (ch === ')') depth--
      if (ch === ',' && depth === 0) {
        shadows.push(current.trim())
        current = ''
      } else current += ch
    }
    if (current.trim() && current.trim() !== 'none') shadows.push(current.trim())
    const parsed = shadows
      .map((shadow) => {
        const colorMatch = /^(\w+\([^)]*\)|#[0-9a-f]+|\w+)/i.exec(shadow)
        const lengths = [...shadow.replace(colorMatch?.[0] ?? '', '').matchAll(/(-?[\d.]+)px/g)].map((m) => parseFloat(m[1]))
        return { color: rgba(colorMatch?.[0] ?? 'transparent'), blur: lengths[2] ?? 0, spread: lengths[3] ?? 0, inset: /\binset\b/.test(shadow) }
      })
      .filter((s) => s.color[3] > 0 && s.spread > 0 && s.blur === 0)
      .sort((a, b) => b.spread - a.spread)
    if (parsed.length === 0) return { kind: 'none', width: 0, ratio: null, detail: `outline ${cs.outlineStyle}; box-shadow ${cs.boxShadow}` }
    const ring = parsed[0]
    const offset = parsed[1]
    const adjacent = ring.inset ? backgroundFrom(el) : outer
    const ringColor = blend(ring.color, adjacent)
    const ratios = [ratio(ringColor, adjacent)]
    if (offset) ratios.push(ratio(ringColor, blend(offset.color, adjacent)))
    return { kind: 'ring', width: ring.spread - (offset?.spread ?? 0), ratio: Math.min(...ratios), detail: cs.boxShadow }
  })
}

async function expectVisibleFocus(page: Page, label: string) {
  const indicator = await focusIndicator(page)
  const focused = await describeFocused(page)
  const where = `${label}: <${focused.tag}#${focused.id}> "${focused.name.slice(0, 60)}" (${indicator.detail.slice(0, 400)})`
  expect(indicator.kind, `foco visível em ${where}`).not.toBe('none')
  if (indicator.kind !== 'auto') {
    expect(indicator.width, `espessura do indicador em ${where}`).toBeGreaterThanOrEqual(2)
    expect(indicator.ratio ?? 0, `contraste do indicador em ${where}`).toBeGreaterThanOrEqual(3)
  }
}

/** Tab até `target` (no máximo `max` passos), conferindo foco visível em cada parada. */
async function tabUntil(page: Page, target: Locator, max: number, label: string): Promise<Focused[]> {
  const path: Focused[] = []
  for (let i = 0; i < max; i++) {
    await page.keyboard.press('Tab')
    path.push(await describeFocused(page))
    await expectVisibleFocus(page, `${label} (Tab ${i + 1})`)
    if (await target.evaluate((el) => el === document.activeElement)) return path
  }
  throw new Error(`${label}: ${max} Tabs sem alcançar o alvo; percurso: ${path.map((f) => f.name.slice(0, 30)).join(' → ')}`)
}


// ---------------------------------------------------------------------------
// IRIS (K1, K3; K2/K4/K7 complementares em iris-unificada.spec.ts)
// ---------------------------------------------------------------------------

test.describe('teclado: estadiamento IRIS', () => {
  for (const theme of THEMES) {
    test(`K1/K3: ordem de foco do skip link ao botão de envio, com foco visível [${theme}]`, async ({ page }) => {
      await open(page, IRIS, theme)
      const skip = page.getByRole('link', { name: 'Pular para o conteúdo principal' })
      await page.keyboard.press('Tab')
      await expect(skip).toBeFocused()
      await expectVisibleFocus(page, 'skip link')

      // Navegação do cabeçalho → primeiro controle do formulário.
      const cao = page.getByRole('button', { name: 'Cão', exact: true })
      await tabUntil(page, cao, 40, 'cabeçalho até Espécie')

      const expected: Locator[] = [
        page.getByRole('button', { name: 'Gato', exact: true }),
        page.getByRole('button', { name: 'Tutor', exact: true }),
        page.getByRole('button', { name: 'Veterinário', exact: true }),
        page.getByRole('spinbutton', { name: /^Creatinina sérica/ }),
        page.getByRole('spinbutton', { name: /^SDMA/ }),
        page.getByRole('spinbutton', { name: /^Razão UPC/ }),
        page.getByRole('spinbutton', { name: /^Pressão arterial sistólica/ }),
        page.getByRole('button', { name: 'Classificar faixa de estadiamento IRIS' }),
      ]
      let previous = await describeFocused(page)
      for (const [index, locator] of expected.entries()) {
        await page.keyboard.press('Tab')
        await expect(locator, `passo ${index + 1} da ordem do formulário`).toBeFocused()
        await expectVisibleFocus(page, `formulário IRIS passo ${index + 1}`)
        const now = await describeFocused(page)
        // Ordem visual: o foco desce, ou avança à direita na mesma linha da grade (campos lado a lado
        // podem ter o controle alguns pixels acima quando o rótulo do vizinho quebra em duas linhas).
        const sameRowToTheRight = now.left > previous.left && now.top >= previous.top - 48
        expect(now.top >= previous.top - 2 || sameRowToTheRight, `foco subiu de "${previous.name}" para "${now.name}"`).toBe(true)
        previous = now
      }

      // Shift+Tab volta na ordem inversa.
      await page.keyboard.press('Shift+Tab')
      await expect(expected[6]).toBeFocused()
    })
  }

  test('K2/K4: envio válido por Enter não move o foco; resultado e resumo vazio', async ({ page }) => {
    await open(page, IRIS)
    await page.getByRole('button', { name: 'Cão', exact: true }).focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('button', { name: 'Cão', exact: true })).toHaveAttribute('aria-pressed', 'true')
    await page.keyboard.press('Tab')
    await page.keyboard.press('Tab')
    await page.keyboard.press('Tab')
    await page.keyboard.press('Tab')
    const creat = page.getByRole('spinbutton', { name: /^Creatinina sérica/ })
    await expect(creat).toBeFocused()
    await page.keyboard.type('2.0')
    await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { level: 2, name: 'Estágio 2 — DRC Leve' })).toBeVisible()
    await expect(creat).toBeFocused()
    await expect(page.locator('form [role="status"]')).toHaveText('')
    await expect(page.locator('form [aria-invalid="true"]')).toHaveCount(0)
  })
})

// ---------------------------------------------------------------------------
// Controle de peso (K3, K4, menu do ECC)
// ---------------------------------------------------------------------------

test.describe('teclado: controle de peso', () => {
  test('K4: envio vazio por Enter foca o primeiro inválido; resumo em role="status"; correção limpa o erro', async ({ page }) => {
    await open(page, PESO)
    await page.getByRole('button', { name: /Registrar primeiro peso/i }).focus()
    await page.keyboard.press('Enter')
    const nome = page.getByRole('textbox', { name: /^Nome do paciente/ })
    await expect(nome).toBeVisible()

    const salvar = page.getByRole('button', { name: /Salvar Registro/i })
    await tabUntil(page, salvar, 20, 'formulário de peso até Salvar')
    await page.keyboard.press('Enter')

    await expect(nome).toBeFocused()
    await expectVisibleFocus(page, 'primeiro inválido (peso)')
    await expect(nome).toHaveAttribute('aria-invalid', 'true')
    const describedBy = (await nome.getAttribute('aria-describedby')) ?? ''
    expect(describedBy.split(/\s+/)).toContain('nomePaciente-erro')
    await expect(page.locator('#nomePaciente-erro')).toBeVisible()
    const summary = page.locator('form [role="status"]')
    await expect(summary).toHaveText(/^\d+ campos com erro: Nome do paciente, .*Espécie.*Peso atual \(kg\).*Escore de Condição Corporal \(ECC\)\.$/)
    // O ECC (botão) não recebe aria-invalid (não admitido em button), mas o erro fica descrito.
    await expect(page.getByRole('button', { name: /^Escore de Condição Corporal/ })).toHaveAccessibleDescription(/.+/)

    await page.keyboard.type('Thor E2E')
    await expect(nome).not.toHaveAttribute('aria-invalid', 'true')
    await expect(page.locator('#nomePaciente-erro')).toHaveCount(0)
  })

  test('menu do ECC: abre, escolhe e fecha só com teclado; ECC vira o primeiro inválido quando é o único faltante', async ({ page }) => {
    await open(page, PESO)
    await page.getByRole('button', { name: /Registrar primeiro peso/i }).focus()
    await page.keyboard.press('Enter')
    const nome = page.getByRole('textbox', { name: /^Nome do paciente/ })
    await expect(nome).toBeVisible()
    await nome.focus()
    await page.keyboard.type('Thor E2E')
    // Data já vem preenchida; espécie por teclado (select nativo) e peso.
    // O campo de data tem quatro paradas de Tab no Chromium (dia, mês, ano e o botão do calendário).
    await tabUntil(page, page.getByRole('combobox', { name: /^Espécie/ }), 8, 'até Espécie')
    await page.keyboard.press('ArrowDown')
    await expect(page.getByRole('combobox', { name: /^Espécie/ })).toHaveValue('cao')
    await page.keyboard.press('Tab')
    await expect(page.getByRole('spinbutton', { name: /^Peso atual/ })).toBeFocused()
    await page.keyboard.type('11.2')

    // Envio sem ECC: o foco vai ao botão do ECC (primeiro e único inválido).
    await page.getByRole('button', { name: /Salvar Registro/i }).focus()
    await page.keyboard.press('Enter')
    const ecc = page.getByRole('button', { name: /^Escore de Condição Corporal/ })
    await expect(ecc).toBeFocused()
    await expect(page.locator('form [role="status"]')).toHaveText('1 campo com erro: Escore de Condição Corporal (ECC).')

    // Abre com Enter, percorre as opções com Tab, escolhe com Enter.
    await expect(ecc).toHaveAttribute('aria-expanded', 'false')
    await page.keyboard.press('Enter')
    await expect(ecc).toHaveAttribute('aria-expanded', 'true')
    const ideal = page.getByRole('button', { name: /^ECC 5 — Ideal/ })
    await tabUntil(page, ideal, 9, 'opções do ECC')
    await page.keyboard.press('Enter')
    await expect(ecc).toHaveAttribute('aria-expanded', 'false')
    await expect(ecc).toHaveAccessibleName(/^Escore de Condição Corporal \(ECC\).*ECC 5 — Ideal/)

    // Envio válido por teclado: registro salvo.
    await page.getByRole('button', { name: /Salvar Registro/i }).focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('button', { name: /Exportar CSV/i })).toBeVisible()
    await expect(page.getByText('Thor E2E').first()).toBeVisible()
  })
})

// ---------------------------------------------------------------------------
// IRA bloqueada (anônimo): o gate é operável por teclado
// ---------------------------------------------------------------------------

test('teclado: IRA bloqueada — entrada e links do gate alcançáveis por Tab com foco visível', async ({ page }) => {
  await open(page, IRA)
  await expect(
    page.getByRole('heading', { name: /Acesso restrito a profissionais|Não foi possível validar seu acesso/i }),
  ).toBeVisible({ timeout: 12_000 })
  const login = page.locator('main').getByRole('link', { name: /entrar/i }).first()
  await page.getByRole('link', { name: 'Pular para o conteúdo principal' }).focus()
  await page.keyboard.press('Enter')
  await tabUntil(page, login, 20, 'gate da IRA até o link de entrada')
  await expect(login).toHaveAttribute('href', '/auth/login')
})

// ---------------------------------------------------------------------------
// Planilha gratuita (K4, K5, K6)
// ---------------------------------------------------------------------------

async function clearFreeData(page: Page) {
  await page.evaluate(() => {
    localStorage.removeItem('vetdorim_free_patients')
    localStorage.removeItem('vetdorim_free_exams')
    localStorage.removeItem('vetdorim_free_state_v2')
  })
  await page.reload()
}

async function createPatientByKeyboard(page: Page) {
  const opener = page.getByRole('button', { name: /Cadastrar Primeiro Paciente/i })
  await opener.focus()
  await page.keyboard.press('Enter')
  const petName = page.getByRole('textbox', { name: /^Nome do Pet/ })
  await expect(petName).toBeFocused()
  await page.keyboard.type('Rex E2E')
  const tutor = page.getByRole('textbox', { name: /^Nome do Tutor/ })
  await tabUntil(page, tutor, 10, 'até Nome do Tutor')
  await page.keyboard.type('Tutor E2E')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Rex E2E', exact: true })).toBeVisible()
}

async function addExamByKeyboard(page: Page, date: string, value: string) {
  const opener = page.getByRole('button', { name: /Adicionar Exame/i })
  await opener.focus()
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog')
  const examDate = page.locator('#free-exam-date')
  await expect(examDate).toBeFocused()
  await examDate.fill(date)
  const param = dialog.getByRole('textbox', { name: 'Parâmetro 1', exact: true })
  await tabUntil(page, param, 15, 'até Parâmetro 1')
  await page.keyboard.type('Ureia')
  await page.keyboard.press('Tab')
  await expect(dialog.getByRole('textbox', { name: /^Valor do parâmetro/ }).first()).toBeFocused()
  await page.keyboard.type(value)
  await dialog.getByRole('button', { name: /Salvar Exame/i }).focus()
  await page.keyboard.press('Enter')
  await expect(dialog).toBeHidden()
  await expect(opener).toBeFocused()
}

test.describe('teclado: planilha gratuita', () => {
  test('K4/K6: diálogo de paciente — foco inicial, erro no primeiro inválido, Tab preso, Escape devolve o foco', async ({ page }) => {
    await open(page, PLANILHA)
    await clearFreeData(page)
    const opener = page.getByRole('button', { name: /Cadastrar Primeiro Paciente/i })
    await opener.focus()
    await page.keyboard.press('Enter')
    const dialog = page.getByRole('dialog', { name: 'Novo Paciente' })
    await expect(dialog).toBeVisible()
    const petName = dialog.getByRole('textbox', { name: /^Nome do Pet/ })
    await expect(petName).toBeFocused()

    // Envio vazio por Enter no campo: foco fica no primeiro inválido (o próprio Nome do Pet).
    await page.keyboard.press('Enter')
    await expect(petName).toBeFocused()
    await expect(petName).toHaveAttribute('aria-invalid', 'true')
    await expect(petName).toHaveAccessibleDescription(/Nome do pet é obrigatório/)
    await expect(dialog.locator('[role="status"]')).toHaveText(/^\d+ campos com erro: Nome do Pet, .*Nome do Tutor\.$/)

    // Preenche o primeiro: no próximo envio o foco vai ao Nome do Tutor (primeiro inválido restante).
    await page.keyboard.type('Rex E2E')
    await expect(petName).not.toHaveAttribute('aria-invalid', 'true')
    await dialog.getByRole('button', { name: /Salvar Paciente/i }).focus()
    await page.keyboard.press('Enter')
    const tutor = dialog.getByRole('textbox', { name: /^Nome do Tutor/ })
    await expect(tutor).toBeFocused()
    await expectVisibleFocus(page, 'primeiro inválido (paciente)')
    await expect(dialog.locator('[role="status"]')).toHaveText('1 campo com erro: Nome do Tutor.')

    // Tab preso: 25 Tabs não saem do diálogo.
    for (let i = 0; i < 25; i++) {
      await page.keyboard.press('Tab')
      expect(await dialog.evaluate((el) => el.contains(document.activeElement)), `Tab ${i + 1} saiu do diálogo`).toBe(true)
    }
    await page.keyboard.press('Shift+Tab')
    expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true)

    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(opener).toBeFocused()
  })

  test('K4/K6: diálogo de exame — data vazia foca o campo; Escape devolve o foco ao acionador', async ({ page }) => {
    await open(page, PLANILHA)
    await clearFreeData(page)
    await createPatientByKeyboard(page)

    const opener = page.getByRole('button', { name: /Adicionar Exame/i })
    await opener.focus()
    await page.keyboard.press('Enter')
    const dialog = page.getByRole('dialog', { name: 'Adicionar Exame Laboratorial' })
    const examDate = dialog.locator('#free-exam-date')
    await expect(examDate).toBeFocused()
    await examDate.fill('')
    const param = dialog.getByRole('textbox', { name: 'Parâmetro 1', exact: true })
    await tabUntil(page, param, 15, 'diálogo de exame até Parâmetro 1')
    await page.keyboard.type('Ureia')
    await page.keyboard.press('Tab')
    await page.keyboard.type('45')
    await dialog.getByRole('button', { name: /Salvar Exame/i }).focus()
    await page.keyboard.press('Enter')

    await expect(examDate).toBeFocused()
    await expect(examDate).toHaveAttribute('aria-invalid', 'true')
    await expect(dialog.locator('[role="status"]')).toHaveText(/^1 campo com erro: Data do Exame/)

    for (let i = 0; i < 30; i++) {
      await page.keyboard.press('Tab')
      expect(await dialog.evaluate((el) => el.contains(document.activeElement)), `Tab ${i + 1} saiu do diálogo`).toBe(true)
    }
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(opener).toBeFocused()
  })

  test('K5/K7: abas, seletor aria-pressed e alternativa textual dos gráficos só com teclado', async ({ page }) => {
    await open(page, PLANILHA)
    await clearFreeData(page)
    await createPatientByKeyboard(page)
    await addExamByKeyboard(page, '2025-01-10', '45')
    await addExamByKeyboard(page, '2025-02-10', '60')

    // Abas: o nome começa pelo texto visível; setas movem entre abas (padrão tablist).
    const labTab = page.getByRole('tab', { name: /^Laboratorial/ })
    await labTab.focus()
    await expect(labTab).toHaveAttribute('aria-selected', 'true')
    await page.keyboard.press('ArrowRight')
    const chartsTab = page.getByRole('tab', { name: /^Gráficos/ })
    await expect(chartsTab).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(chartsTab).toHaveAttribute('aria-selected', 'true')
    await expectVisibleFocus(page, 'aba Gráficos')

    const group = page.getByRole('group', { name: 'Parâmetros' })
    const ureia = group.getByRole('button', { name: 'Ureia', exact: true })
    await expect(ureia).toBeVisible()
    await tabUntil(page, ureia, 10, 'aba até o seletor de parâmetros')
    await expect(ureia).toHaveAttribute('aria-pressed', 'true')
    await expect(group).toMatchAriaSnapshot(`
      - group "Parâmetros":
        - button "Ureia" [pressed]
    `)

    // Alternativa textual: <summary> alcançável por Tab, abre com Enter, mostra os mesmos dados.
    const summary = page.locator('summary', { hasText: 'Ver dados do gráfico em tabela' })
    await tabUntil(page, summary, 10, 'seletor até a alternativa textual')
    await page.keyboard.press('Enter')
    const table = page.getByRole('table', { name: /^Ureia/ })
    await expect(table).toBeVisible()
    await expect(table.getByRole('columnheader')).toHaveText([/^Data do exame$/, /^Valor/, /^Situação$/])
    await expect(table.getByRole('row')).toHaveCount(3)
    await expect(table.getByRole('cell', { name: '45', exact: true })).toBeVisible()
    await expect(table.getByRole('cell', { name: '60', exact: true })).toBeVisible()

    // Espaço no seletor desmarca: gráfico e tabela somem juntos; Enter marca de novo.
    await ureia.focus()
    await page.keyboard.press('Space')
    await expect(ureia).toHaveAttribute('aria-pressed', 'false')
    await expect(page.getByRole('table', { name: /^Ureia/ })).toHaveCount(0)
    await expect(page.getByText('Selecione ao menos um parâmetro acima.')).toBeVisible()
    await page.keyboard.press('Enter')
    await expect(ureia).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('summary', { hasText: 'Ver dados do gráfico em tabela' })).toBeVisible()
  })
})
