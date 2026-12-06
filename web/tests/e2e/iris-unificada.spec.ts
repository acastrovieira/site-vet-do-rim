// ITER-005 Onda 4: tela única de estadiamento IRIS e funil alinhado à política de papéis.
// AC21 (redirecionamento 308 e rota única), AC20 (ramo A: resultado aberto com aviso),
// AC19 (nenhum convite de cadastro com promessa profissional: IRIS e planilha gratuita),
// AC11 (nomes acessíveis, aria-pressed, região viva desde o primeiro render, teclado),
// AC8 na IRIS (foco no primeiro inválido e resumo) e AC16 (resultado síncrono).
// Dados sintéticos; nenhum texto digitado vai para relatório.
import { expect, test, type Page } from '@playwright/test'

const IRIS = '/ferramentas/estadiamento-iris'
const NOTICE = 'O resultado precisa ser confirmado pelo médico-veterinário.'

test.beforeEach(async ({ page }) => {
  await page.route(/example\.supabase\.co/, (route) => route.abort())
  await page.addInitScript(() => {
    localStorage.setItem('vetdorim_analytics_consent', 'declined')
  })
})

const speciesButton = (page: Page, name: 'Cão' | 'Gato') => page.getByRole('button', { name, exact: true })
const creatinine = (page: Page) => page.getByRole('textbox', { name: /^Creatinina sérica \(mg\/dL\)/ })
const submit = (page: Page) => page.getByRole('button', { name: 'Classificar faixa de estadiamento IRIS' })
const liveRegion = (page: Page) => page.locator('main p.sr-only[role="status"][aria-live="polite"]')
const resultHeading = (page: Page) => page.getByRole('heading', { level: 2, name: /^Estágio [1-4] — / })

// LAB-FIX-003 (TEST-005, D9): textos clínicos LITERAIS do cartão de resultado, copiados de
// `STAGE_META` em src/components/ferramentas/IRISStagingModel.tsx. Não importar nem
// recalcular: mudar um texto clínico exige atualizar este bloco (trava desejada).
const STAGE_TEXT = {
  1: {
    sub: 'Não Azotêmico',
    tutorDesc: 'A função renal ainda está relativamente preservada. Alterações precoces podem ser detectadas pelos exames antes de qualquer sintoma aparecer.',
    signsTutor: 'Geralmente ausentes',
    firstTutorRec: 'Leve o resultado ao veterinário antes de mudar dieta ou medicação',
  },
  2: {
    sub: 'Azotemia Leve',
    tutorDesc: 'A função renal está reduzida, mas muitos pets ainda parecem saudáveis. Pode haver aumento na ingestão de água e na produção de urina.',
    signsTutor: 'Possível aumento na sede e na urina',
    firstTutorRec: 'Agende avaliação veterinária para confirmar e contextualizar o resultado',
  },
  3: {
    sub: 'Azotemia Moderada',
    tutorDesc: 'A função renal está comprometida de forma significativa. Sintomas como náusea, perda de apetite e cansaço podem afetar a qualidade de vida.',
    signsTutor: 'Náusea, perda de apetite, perda de peso, letargia',
    firstTutorRec: 'Procure avaliação veterinária em curto prazo',
  },
  4: {
    sub: 'Azotemia Grave',
    tutorDesc: 'A função renal está gravemente comprometida. Seu pet precisa de cuidados intensivos. Converse com o veterinário sobre as melhores opções de conforto e qualidade de vida.',
    signsTutor: 'Vômitos frequentes, prostração, possível recusa alimentar',
    firstTutorRec: 'Procure atendimento veterinário imediato, especialmente se houver vômitos ou prostração',
  },
} as const
// Estágio 3 na linguagem do veterinário (mesma origem).
const STAGE_3_VET = {
  vetDesc: 'Faixa de azotemia moderada. Correlacionar com sinais clínicos, tendência e complicações.',
  signsVet: 'Síndrome urêmica inicial; anemia, hiperfosfatemia',
  firstVetRec: 'Avaliar complicações e tendência dos marcadores',
}

/**
 * Cartão de resultado: o contêiner mais externo do título do resultado que NÃO contém a
 * seção "Progressão" (que mostra os textos dos quatro estágios o tempo todo). Sem classe CSS.
 */
const resultCard = (page: Page) =>
  page.locator('main div')
    .filter({ has: resultHeading(page) })
    .filter({ hasNot: page.getByRole('heading', { level: 2, name: 'Progressão da Doença Renal Crônica' }) })
    .first()

async function stage(page: Page, species: 'Cão' | 'Gato', values: { creat: string; sdma?: string; upc?: string; pas?: string }) {
  await speciesButton(page, species).click()
  await creatinine(page).fill(values.creat)
  await page.getByRole('textbox', { name: /^SDMA/ }).fill(values.sdma ?? '')
  await page.getByRole('textbox', { name: /^Razão UPC/ }).fill(values.upc ?? '')
  await page.getByRole('textbox', { name: /^Pressão arterial sistólica/ }).fill(values.pas ?? '')
  await submit(page).click()
}

test.describe('IRIS unificada (ITER-005 Onda 4)', () => {
  test('AC21: /ferramentas/calculadora-tfg responde 308 para a rota sobrevivente, preservando a query', async ({ request, page }) => {
    const response = await request.get('/ferramentas/calculadora-tfg?origem=e2e', { maxRedirects: 0 })
    expect(response.status()).toBe(308)
    expect(response.headers()['location']).toMatch(/^(https?:\/\/[^/]+)?\/ferramentas\/estadiamento-iris\?origem=e2e$/)

    await page.goto('/ferramentas/calculadora-tfg')
    await expect(page).toHaveURL(/\/ferramentas\/estadiamento-iris$/)
    await expect(page.getByRole('heading', { level: 1, name: /Estadiamento IRIS da DRC/ })).toBeVisible()
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/ferramentas\/estadiamento-iris$/)
  })

  test('AC20/AC19: estágios 2 a 4 abertos para visitante, com aviso e sem convite de cadastro', async ({ page }) => {
    await page.goto(IRIS)
    const main = page.locator('main')
    const cases = [
      { species: 'Cão' as const, values: { creat: '2.0' }, title: 'Estágio 2 — DRC Leve' },
      { species: 'Gato' as const, values: { creat: '3.5', sdma: '30', upc: '0.7', pas: '165' }, title: 'Estágio 3 — DRC Moderada' },
      { species: 'Cão' as const, values: { creat: '6.0' }, title: 'Estágio 4 — DRC Grave (Uremia)' },
    ]
    for (const c of cases) {
      await stage(page, c.species, c.values)
      await expect(resultHeading(page)).toHaveText(c.title)
      // Aviso dentro do resultado (o subtítulo da página tem a frase dentro de um texto maior).
      await expect(main.getByText(NOTICE, { exact: true })).toBeVisible()
      // Resultado completo: observações da lib, monitoramento, próximos passos e métricas.
      await expect(page.getByRole('heading', { name: 'Observações para interpretação — IRIS 2026' })).toBeVisible()
      await expect(
        page.getByText('Confirmar DRC em paciente estável e adequadamente hidratado; este resultado isolado não estabelece diagnóstico.'),
      ).toBeVisible()
      await expect(page.getByText('Defina o intervalo de monitoramento com o veterinário responsável.')).toBeVisible()
      await expect(page.getByText('Próximos passos', { exact: true })).toBeVisible()
      // Nada de barreira ou convite condicionado ao resultado.
      await expect(page.getByText(/Ver estadiamento completo|Criar conta|conta gratuita|prontuário/i)).toHaveCount(0)
      await expect(main.locator('a[href^="/auth/cadastro"]')).toHaveCount(0)
      await expect(main.locator('a[href="/lab"]')).toHaveCount(0)
    }
    // Subestágios (motor): gato, UPC 0,7 e PAS 165.
    await stage(page, 'Gato', { creat: '3.5', sdma: '30', upc: '0.7', pas: '165' })
    await expect(resultHeading(page)).toHaveText('Estágio 3 — DRC Moderada')
    await expect(page.getByText(/^Proteinúria: Proteinúrico/)).toBeVisible()
    await expect(page.getByText(/^PA: Hipertenso/)).toBeVisible()
    await expect(page.getByText('Pressão arterial:', { exact: false }).first()).toBeVisible()
  })

  test('AC11: nomes acessíveis pelo rótulo, aria-pressed e região viva montada desde o primeiro render', async ({ page }) => {
    await page.goto(IRIS)
    await expect(liveRegion(page)).toHaveCount(1)
    await expect(liveRegion(page)).toHaveText('')

    // Campos nomeados pelo rótulo (não pelo placeholder) e com a dica associada.
    await expect(creatinine(page)).toHaveAccessibleDescription(/IRIS 2026: cão < 1,4 · gato < 1,6 no estágio 1/)
    await expect(page.getByRole('textbox', { name: /^SDMA \(µg\/dL\)$/ })).toHaveAccessibleDescription(/Normal: < 18/)
    await expect(page.getByRole('textbox', { name: /^Razão UPC \(proteína\/creatinina urinária\)$/ })).toBeVisible()
    await expect(page.getByRole('textbox', { name: /^Pressão arterial sistólica \(mmHg\)$/ })).toBeVisible()
    await expect(page.getByRole('textbox', { name: '0,00' })).toHaveCount(0)

    // Botões de escolha: nome sem emoji, aria-pressed coerente; espécie sem valor padrão.
    await expect(speciesButton(page, 'Cão')).toHaveAttribute('aria-pressed', 'false')
    await expect(speciesButton(page, 'Gato')).toHaveAttribute('aria-pressed', 'false')
    await expect(page.getByRole('button', { name: 'Tutor', exact: true })).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByRole('button', { name: 'Veterinário', exact: true })).toHaveAttribute('aria-pressed', 'false')
    await expect(page.getByRole('group', { name: /^Espécie/ })).toBeVisible()
    await expect(page.getByRole('group', { name: /^Linguagem/ })).toBeVisible()

    await expect(page.locator('form')).toMatchAriaSnapshot(`
      - group /Espécie/:
        - button "Cão" [pressed=false]
        - button "Gato" [pressed=false]
      - group /Linguagem/:
        - button "Tutor" [pressed=true]
        - button "Veterinário" [pressed=false]
      - textbox /Creatinina sérica \\(mg\\/dL\\)/
      - textbox /SDMA/
      - textbox /Razão UPC/
      - textbox /Pressão arterial sistólica \\(mmHg\\)/
      - button "Classificar faixa de estadiamento IRIS"
    `)
  })

  test('AC11/AC16: só teclado, resultado síncrono anunciado na região viva', async ({ page }) => {
    await page.goto(IRIS)
    await speciesButton(page, 'Gato').focus()
    await page.keyboard.press('Space')
    await expect(speciesButton(page, 'Gato')).toHaveAttribute('aria-pressed', 'true')
    await expect(speciesButton(page, 'Cão')).toHaveAttribute('aria-pressed', 'false')

    // Ordem do Tab: Gato → Tutor → Veterinário → creatinina.
    await page.keyboard.press('Tab')
    await expect(page.getByRole('button', { name: 'Tutor', exact: true })).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(page.getByRole('button', { name: 'Veterinário', exact: true })).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('button', { name: 'Veterinário', exact: true })).toHaveAttribute('aria-pressed', 'true')
    await page.keyboard.press('Tab')
    await expect(creatinine(page)).toBeFocused()
    await page.keyboard.type('3.5')
    await page.keyboard.press('Enter')

    await expect(resultHeading(page)).toHaveText('Estágio 3 — DRC Moderada')
    await expect(page.getByText('Pontos de avaliação', { exact: true })).toBeVisible()
    await expect(liveRegion(page)).toHaveText(`Estágio 3 — DRC Moderada, via creatinina. ${NOTICE}`)
    await expect(page.getByText(/Calculando/)).toHaveCount(0)
    await expect(page.locator('main [aria-current="true"]').filter({ hasText: 'Estágio 3' }).first()).toBeVisible()

    // Trocar a linguagem não esvazia; mudar um campo esvazia resultado e região viva.
    await page.getByRole('button', { name: 'Tutor', exact: true }).click()
    await expect(resultHeading(page)).toBeVisible()
    await creatinine(page).fill('1.0')
    await expect(resultHeading(page)).toHaveCount(0)
    await expect(liveRegion(page)).toHaveText('')
    await expect(page.getByText('Insira a creatinina sérica para calcular o estadiamento')).toBeVisible()
  })

  test('AC8 na IRIS: envio vazio foca o primeiro inválido e resume os erros', async ({ page }) => {
    await page.goto(IRIS)
    await creatinine(page).focus()
    await page.keyboard.press('Enter')

    await expect(speciesButton(page, 'Cão')).toBeFocused()
    await expect(page.getByText('Selecione a espécie')).toBeVisible()
    await expect(page.getByText('Creatinina inválida (0–30 mg/dL)')).toBeVisible()
    await expect(creatinine(page)).toHaveAttribute('aria-invalid', 'true')
    await expect(creatinine(page)).toHaveAccessibleDescription(/Creatinina inválida \(0–30 mg\/dL\)/)
    await expect(page.locator('form [role="status"]')).toHaveText('2 campos com erro: Espécie, Creatinina sérica (mg/dL).')
    await expect(liveRegion(page)).toHaveText('')

    await page.keyboard.press('Space')
    await expect(page.getByText('Selecione a espécie')).toHaveCount(0)
    await creatinine(page).fill('2.4')
    await expect(creatinine(page)).not.toHaveAttribute('aria-invalid', 'true')
    await expect(page.getByText('Creatinina inválida (0–30 mg/dL)')).toHaveCount(0)
  })

  // CLIN-007 (QA gate): com type="number" o Chrome descartava a vírgula — "1,5" virava 15
  // (Estágio 4) e "0,05" no UPC virava 5 (Proteinúrico). Digitação real, tecla a tecla.
  test('CLIN-007: vírgula decimal digitada dá o mesmo resultado que ponto', async ({ page }) => {
    // REL-FIX-003: a região de anúncio é preenchida no quadro seguinte ao envio
    // (requestAnimationFrame); por isso asserções com espera e texto literal, nunca leitura crua.
    const textoEstagio2 = `Estágio 2 — DRC Leve, via creatinina. ${NOTICE}`
    await page.goto(IRIS)
    await speciesButton(page, 'Cão').click()
    const upc = page.getByRole('textbox', { name: /Razão UPC/ })

    await creatinine(page).pressSequentially('1,5')
    await upc.pressSequentially('0,05')
    await expect(creatinine(page)).toHaveValue('1,5')
    await upc.press('Enter')
    await expect(liveRegion(page), 'região de anúncio depois do envio com vírgula').toHaveText(textoEstagio2)
    await expect(page.getByRole('heading', { name: /Estágio 2/ })).toBeVisible()
    await expect(page.getByRole('heading', { name: /Estágio 4/ })).toHaveCount(0)
    await expect(page.getByText('Proteinúria: Não Proteinúrico')).toBeVisible()

    // Editar os campos invalida o 1º resultado: só o 2º envio pode voltar a preencher a região.
    await creatinine(page).fill('1.5')
    await upc.fill('0.05')
    await expect(liveRegion(page), 'editar um campo esvazia a região de anúncio antes do 2º envio').toHaveText('')
    await expect(resultHeading(page), 'editar um campo invalida o resultado antes do 2º envio').toHaveCount(0)
    await upc.press('Enter')
    await expect(page.getByRole('heading', { name: /Estágio 2/ })).toBeVisible()
    await expect(page.getByText('Proteinúria: Não Proteinúrico')).toBeVisible()
    await expect(liveRegion(page), 'região de anúncio depois do envio com ponto').toHaveText(textoEstagio2)
  })

  // CLIN-008 (QA gate): entrada malformada não pode virar "não avaliado" em silêncio.
  test('CLIN-008: entrada malformada em campo opcional é erro no campo', async ({ page }) => {
    await page.goto(IRIS)
    await speciesButton(page, 'Gato').click()
    await creatinine(page).fill('2')
    const upc = page.getByRole('textbox', { name: /Razão UPC/ })
    for (const bad of ['1e', '--5', '-', '1,5,2']) {
      await upc.fill(bad)
      await upc.press('Enter')
      await expect(upc, bad).toHaveAttribute('aria-invalid', 'true')
      await expect(upc, bad).toHaveAccessibleDescription(/Resultado não é válido/)
      await expect(liveRegion(page), bad).toHaveText('')
    }
  })

  // Decisão clínica do dono (2026-12-02): zero digitado em campo opcional é resultado
  // inválido; campo em branco é "não avaliado".
  test('decisão do dono: UPC, SDMA ou pressão igual a zero é inválido; em branco é não avaliado', async ({ page }) => {
    await page.goto(IRIS)
    await speciesButton(page, 'Gato').click()
    await creatinine(page).fill('3.5')
    const upc = page.getByRole('textbox', { name: /Razão UPC/ })
    const sdma = page.getByRole('textbox', { name: /SDMA/ })
    const pressao = page.getByRole('textbox', { name: /Pressão arterial sistólica/ })

    await upc.fill('0')
    await upc.press('Enter')
    await expect(upc).toBeFocused()
    await expect(upc).toHaveAttribute('aria-invalid', 'true')
    await expect(upc).toHaveAccessibleDescription(/Resultado não é válido/)
    await expect(page.locator('form [role="status"]')).toHaveText(/1 campo com erro: Razão UPC/)
    await expect(liveRegion(page)).toHaveText('')
    await expect(page.getByRole('heading', { name: /Estágio 3/ })).toHaveCount(0)

    await upc.fill('')
    await sdma.fill('0')
    await pressao.fill('0')
    await pressao.press('Enter')
    await expect(sdma).toBeFocused()
    await expect(sdma).toHaveAccessibleDescription(/Resultado não é válido/)
    await expect(pressao).toHaveAccessibleDescription(/Resultado não é válido/)
    await expect(page.getByRole('heading', { name: /Estágio 3/ })).toHaveCount(0)

    await sdma.fill('')
    await pressao.fill('')
    await pressao.press('Enter')
    await expect(page.getByRole('heading', { name: /Estágio 3/ })).toBeVisible()
    await expect(page.getByText('Resultado não é válido')).toHaveCount(0)
    await expect(page.getByText(/Não avaliad[oa]/).first()).toBeVisible()
  })

  // LAB-FIX-003 AC12 (TEST-005, mutações M6 a M6d): o cartão mostra o STAGE_META do próprio estágio.
  const STAGE_CREATININE = { 1: '1.0', 2: '2.0', 3: '3.5', 4: '6.0' } as const
  for (const n of [1, 2, 3, 4] as const) {
    test(`LAB-FIX-003 AC12: cartão do estágio ${n} (cão) mostra só os textos do próprio estágio`, async ({ page }) => {
      await page.goto(IRIS)
      await stage(page, 'Cão', { creat: STAGE_CREATININE[n] })
      await expect(resultHeading(page)).toHaveText(new RegExp(`^Estágio ${n} — `))
      const card = resultCard(page)
      const expected = STAGE_TEXT[n]
      await expect(card.getByText(expected.sub, { exact: true })).toBeVisible()
      await expect(card.getByText(expected.tutorDesc, { exact: true })).toBeVisible()
      await expect(card).toContainText(`Sinais clínicos: ${expected.signsTutor}`)
      await expect(card.getByRole('listitem').first()).toHaveText(expected.firstTutorRec)
      // Ausência sensível a maiúsculas e exata (string, não regex): a descrição do motor no
      // cartão usa "Azotemia leve/moderada/grave" em minúscula.
      for (const other of [1, 2, 3, 4] as const) {
        if (other === n) continue
        await expect(card, `sub do estágio ${other}`).not.toContainText(STAGE_TEXT[other].sub)
      }
    })
  }

  // LAB-FIX-003 AC13 (TEST-005, mutações M5 a M5d): linguagem tutor/veterinário no cartão.
  test('LAB-FIX-003 AC13: estágio 3 (gato) troca título, descrição, sinais e recomendações pela linguagem', async ({ page }) => {
    await page.goto(IRIS)
    await stage(page, 'Gato', { creat: '3.5', sdma: '30' })
    await expect(resultHeading(page)).toHaveText('Estágio 3 — DRC Moderada')
    const card = resultCard(page)
    const tutor = STAGE_TEXT[3]

    const expectTutor = async () => {
      await expect(card.getByText('Próximos passos', { exact: true })).toBeVisible()
      await expect(card.getByText('Pontos de avaliação', { exact: true })).toHaveCount(0)
      await expect(card.getByText(tutor.firstTutorRec, { exact: true })).toBeVisible()
      await expect(card.getByText(STAGE_3_VET.firstVetRec, { exact: true })).toHaveCount(0)
      await expect(card.getByText(tutor.tutorDesc, { exact: true })).toBeVisible()
      await expect(card.getByText(STAGE_3_VET.vetDesc, { exact: true })).toHaveCount(0)
      await expect(card).toContainText(`Sinais clínicos: ${tutor.signsTutor}`)
      await expect(card).not.toContainText(STAGE_3_VET.signsVet)
    }

    await expectTutor()

    // Sem reenviar: o resultado permanece e só a linguagem muda.
    await page.getByRole('button', { name: 'Veterinário', exact: true }).click()
    await expect(resultHeading(page)).toHaveText('Estágio 3 — DRC Moderada')
    await expect(card.getByText('Pontos de avaliação', { exact: true })).toBeVisible()
    await expect(card.getByText('Próximos passos', { exact: true })).toHaveCount(0)
    await expect(card.getByText(STAGE_3_VET.firstVetRec, { exact: true })).toBeVisible()
    await expect(card.getByText(tutor.firstTutorRec, { exact: true })).toHaveCount(0)
    await expect(card.getByText(STAGE_3_VET.vetDesc, { exact: true })).toBeVisible()
    await expect(card.getByText(tutor.tutorDesc, { exact: true })).toHaveCount(0)
    await expect(card).toContainText(`Sinais clínicos: ${STAGE_3_VET.signsVet}`)
    await expect(card).not.toContainText(tutor.signsTutor)

    await page.getByRole('button', { name: 'Tutor', exact: true }).click()
    await expectTutor()
  })
})

// REL-FIX-012 (B-18): o quadro de animação agendado no envio não pode repor na região de
// anúncio o texto de um resultado já invalidado (edição de campo, troca de espécie).
// Retenção de quadro instalada SÓ nestes casos (D1, AC7(a)): enquanto ligada, o
// `requestAnimationFrame` da página guarda o callback e devolve um id único e diferente de
// zero; o `cancelAnimationFrame` substituto remove o callback retido com aquele id (fiel ao
// cancelamento, AC7(b)) e delega ao original nos demais casos. Asserções só sobre a região
// viva e o título do resultado enquanto a retenção existir (AC7(d)).
type FrameHold = { hold: () => void; release: () => void; settled: () => boolean }
type WindowWithFrameHold = Window & { __irisFrameHold: FrameHold }

const TEXTO_ESTAGIO_2 = `Estágio 2 — DRC Leve, via creatinina. ${NOTICE}`

async function installFrameHold(page: Page) {
  await page.addInitScript(() => {
    const nativeRequest = window.requestAnimationFrame.bind(window)
    const nativeCancel = window.cancelAnimationFrame.bind(window)
    const held = new Map<number, FrameRequestCallback>()
    let holding = false
    // Faixa própria de ids, longe dos ids reais do navegador: cancelar um id real nunca
    // remove um callback retido, e vice-versa.
    let nextHeldId = 1_000_000_000
    let released = 0
    let ran = 0
    window.requestAnimationFrame = (callback: FrameRequestCallback) => {
      if (!holding) return nativeRequest(callback)
      nextHeldId += 1
      held.set(nextHeldId, callback)
      return nextHeldId
    }
    window.cancelAnimationFrame = (id: number) => {
      if (held.delete(id)) return
      nativeCancel(id)
    }
    const frameHold: FrameHold = {
      hold: () => {
        holding = true
      },
      // Desliga a retenção e devolve os callbacks ainda retidos a quadros reais.
      release: () => {
        holding = false
        const pending = [...held.values()]
        held.clear()
        released += pending.length
        for (const callback of pending) {
          nativeRequest((time) => {
            try {
              callback(time)
            } finally {
              ran += 1
            }
          })
        }
      },
      settled: () => ran === released,
    }
    ;(window as unknown as WindowWithFrameHold).__irisFrameHold = frameHold
  })
}

/** Liga a retenção imediatamente antes do envio (AC7(a)). */
async function holdFrames(page: Page) {
  await page.evaluate(() => (window as unknown as WindowWithFrameHold).__irisFrameHold.hold())
}

/**
 * Libera os quadros retidos e espera por condição (AC7(c)): todos os callbacks liberados
 * terminaram e mais dois quadros reais passaram. Sem espera por tempo fixo.
 */
async function releaseFrames(page: Page) {
  await page.evaluate(() => (window as unknown as WindowWithFrameHold).__irisFrameHold.release())
  await expect
    .poll(() => page.evaluate(() => (window as unknown as WindowWithFrameHold).__irisFrameHold.settled()))
    .toBe(true)
  await page.evaluate(
    () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  )
}

async function submitStage2WithHeldFrame(page: Page) {
  await installFrameHold(page)
  await page.goto(IRIS)
  await speciesButton(page, 'Cão').click()
  await creatinine(page).fill('2.0')
  await holdFrames(page)
  await submit(page).click()
  await expect(resultHeading(page)).toHaveText('Estágio 2 — DRC Leve')
  await expect(liveRegion(page), 'região de anúncio vazia enquanto o quadro está retido').toHaveText('')
}

test.describe('REL-FIX-012: quadro de anúncio retido não repõe resultado invalidado', () => {
  test('REL-FIX-012 AC1: editar a creatinina antes do quadro não repõe o anúncio do resultado invalidado', async ({ page }) => {
    await submitStage2WithHeldFrame(page)

    await creatinine(page).fill('6.0')
    await expect(liveRegion(page), 'região de anúncio depois da edição').toHaveText('')
    await expect(resultHeading(page), 'resultado depois da edição').toHaveCount(0)

    await releaseFrames(page)
    await expect(liveRegion(page), 'região de anúncio depois da liberação do quadro').toHaveText('')
    await expect(resultHeading(page), 'resultado depois da liberação do quadro').toHaveCount(0)
  })

  test('REL-FIX-012 AC2: trocar a espécie antes do quadro não repõe o anúncio do resultado invalidado', async ({ page }) => {
    await submitStage2WithHeldFrame(page)

    await speciesButton(page, 'Gato').click()
    await expect(liveRegion(page), 'região de anúncio depois da troca de espécie').toHaveText('')
    await expect(resultHeading(page), 'resultado depois da troca de espécie').toHaveCount(0)

    await releaseFrames(page)
    await expect(liveRegion(page), 'região de anúncio depois da liberação do quadro').toHaveText('')
    await expect(resultHeading(page), 'resultado depois da liberação do quadro').toHaveCount(0)
  })

  test('REL-FIX-012 AC4: dois envios iguais seguidos esvaziam e repõem o anúncio nas duas vezes', async ({ page }) => {
    await installFrameHold(page)
    await page.goto(IRIS)
    await speciesButton(page, 'Cão').click()
    await creatinine(page).fill('2.0')

    for (const envio of [1, 2]) {
      await holdFrames(page)
      await submit(page).click()
      await expect(resultHeading(page), `resultado do envio ${envio}`).toHaveText('Estágio 2 — DRC Leve')
      await expect(liveRegion(page), `região de anúncio esvaziada no envio ${envio}`).toHaveText('')

      await releaseFrames(page)
      await expect(liveRegion(page), `região de anúncio reposta no envio ${envio}`).toHaveText(TEXTO_ESTAGIO_2)
      await expect(resultHeading(page), `resultado depois da liberação no envio ${envio}`).toHaveCount(1)
    }
  })

  test('REL-FIX-012 AC5: controle sem edição, o quadro liberado anuncia o resultado', async ({ page }) => {
    await submitStage2WithHeldFrame(page)

    await releaseFrames(page)
    await expect(liveRegion(page), 'região de anúncio depois da liberação do quadro').toHaveText(TEXTO_ESTAGIO_2)
    await expect(resultHeading(page), 'resultado depois da liberação do quadro').toHaveCount(1)
  })
})

test.describe('funil da planilha gratuita alinhado à política de papéis (ITER-005 AC19)', () => {
  test('nenhum convite de cadastro promete função profissional; entrada só por /auth/login', async ({ page }) => {
    await page.goto('/ferramentas/planilha-laboratorial')
    await page.evaluate(() => {
      localStorage.removeItem('vetdorim_free_patients')
      localStorage.removeItem('vetdorim_free_exams')
      localStorage.removeItem('vetdorim_free_state_v2')
    })
    await page.reload()
    const main = page.locator('main')

    await expect(page.getByText(/fazem parte do acesso profissional, em implantação\./)).toBeVisible()
    await expect(main.getByRole('link', { name: 'Já tenho conta — entrar' }).first()).toHaveAttribute('href', '/auth/login')
    await expect(main.locator('a[href^="/auth/cadastro"]')).toHaveCount(0)
    await expect(main.getByText(/conta gratuita|Criar Conta/i)).toHaveCount(0)

    await page.getByRole('button', { name: /Cadastrar Primeiro Paciente|Novo Paciente/i }).first().click()
    await expect(page.getByLabel(/^Nome do Pet/)).toBeFocused()
    await page.getByLabel(/^Nome do Pet/).fill('Rex E2E')
    await page.getByLabel(/^Nome do Tutor/).fill('Tutor E2E')
    await expect(page.getByLabel(/^Nome do Pet/)).toHaveValue('Rex E2E')
    await expect(page.getByLabel(/^Nome do Tutor/)).toHaveValue('Tutor E2E')
    await page.getByRole('button', { name: /Salvar Paciente/i }).click()
    await expect(page.getByRole('heading', { name: 'Rex E2E', exact: true })).toBeVisible()

    await page.getByRole('tab', { name: /Avançado/ }).click()
    for (const title of ['Leitura com Inteligência Artificial', 'Sincronização na Nuvem', 'Portal do Tutor', 'Gestão de Prontuários Completa']) {
      await expect(page.getByRole('heading', { name: title })).toBeVisible()
    }
    await expect(main.getByText(/Recurso do acesso profissional\. O auto cadastro profissional permanece indisponível/)).toHaveCount(4)
    await expect(main.getByRole('link', { name: 'Já tenho conta — entrar' })).toHaveCount(5)
    await expect(main.locator('a[href^="/auth/cadastro"]')).toHaveCount(0)
  })
})
