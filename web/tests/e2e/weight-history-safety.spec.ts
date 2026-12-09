import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

const STORAGE_KEY = 'vetdorim:peso-historico'

test.describe('weight history safety', () => {
  test('does not mix different patients in charts or trend comparisons', async ({ page }) => {
    await page.addInitScript(
      ({ key, registros }) => localStorage.setItem(key, JSON.stringify(registros)),
      {
        key: STORAGE_KEY,
        registros: [
          {
            id: 'mia-1',
            nomePaciente: 'Mia',
            especie: 'gato',
            pesoKg: 4.2,
            ecc: 5,
            data: '2026-07-15',
            criadoEm: 3,
          },
          {
            id: 'thor-2',
            nomePaciente: 'Thor',
            especie: 'cao',
            pesoKg: 10.5,
            ecc: 5,
            data: '2026-07-14',
            criadoEm: 2,
          },
          {
            id: 'thor-1',
            nomePaciente: 'Thor',
            especie: 'cao',
            pesoKg: 10,
            ecc: 5,
            data: '2026-07-01',
            criadoEm: 1,
          },
        ],
      },
    )

    await page.goto('/ferramentas/controle-de-peso')

    await expect(page.getByText(/Thor · Cão · últimos 2 registros/)).toBeVisible()
    const miaRow = page.locator('div.divide-y > div').filter({ hasText: 'Mia' })
    await expect(miaRow).toHaveCount(1)
    await expect(miaRow).not.toContainText('%')
  })

  test('requires a patient name and rejects future dates', async ({ page }) => {
    await page.goto('/ferramentas/controle-de-peso')
    await page.getByRole('button', { name: 'Registrar Peso' }).click()

    const dateInput = page.getByLabel('Data (obrigatório)', { exact: true })
    await expect(page.getByLabel('Nome do paciente (obrigatório)', { exact: true })).toHaveAttribute('required', '')
    await dateInput.fill('2999-01-01')
    await page.getByRole('button', { name: 'Salvar Registro' }).click()

    await expect(page.getByText('Informe o nome do paciente')).toBeVisible()
    await expect(page.getByText('A data não pode estar no futuro')).toBeVisible()
  })

  test('warns instead of silently replacing a corrupted local history', async ({ page }) => {
    await page.addInitScript((key) => localStorage.setItem(key, '{invalid-json'), STORAGE_KEY)
    await page.goto('/ferramentas/controle-de-peso')

    const warning = page.getByRole('alert').filter({
      hasText: 'O histórico local precisa de atenção',
    })
    await expect(warning).toContainText('O histórico local precisa de atenção')
    await expect(warning).toContainText('não pôde ser lido')
  })
})

// REL-FIX-037 (B-85): falha de armazenamento ao excluir e ao "Limpar tudo", provada em
// navegador. Preparo: relógio falso antes do goto (D7: espera fixa deixa passar um
// efeito que apaga o aviso depois dela), 30 registros sintéticos semeados por
// addInitScript e, só depois de a lista aparecer (N13), Storage.prototype.setItem ou
// removeItem sobrescrito para lançar. O aviso tem de ficar visível e legível (caixa do
// texto do motivo medida: R10 e R11 passam em toBeVisible do bloco), a confirmação fica
// aberta para tentar de novo, e cada falha insere o aviso de novo na página.
const TITULO_AVISO = 'O histórico local precisa de atenção'
const TEXTO_GRAVACAO =
  'O navegador não permitiu salvar o histórico. Verifique o espaço disponível e as configurações de armazenamento antes de tentar novamente.'
const TEXTO_APAGAR =
  'O navegador não permitiu apagar o histórico. Verifique as configurações de armazenamento antes de tentar novamente.'
const TOTAL = 30
const LIXEIRA = /^Solicitar remoção do registro/

type MetodoStorage = 'setItem' | 'removeItem'

function registrosSinteticos() {
  return Array.from({ length: TOTAL }, (_, i) => ({
    id: `sint-${String(i).padStart(2, '0')}`,
    nomePaciente: `Paciente sintético ${i + 1}`,
    especie: 'gato',
    pesoKg: 4 + i / 100,
    ecc: 5,
    data: '2026-01-01',
    criadoEm: 1000 + i,
  }))
}

/** Abre a ferramenta com 30 registros e, se pedido, faz o método do Storage lançar. */
async function abrirComHistorico(page: Page, metodo?: MetodoStorage) {
  const errosDaPagina: string[] = []
  page.on('pageerror', (error) => errosDaPagina.push(error.name))
  await page.clock.install()
  await page.addInitScript(
    ({ key, registros }) => localStorage.setItem(key, JSON.stringify(registros)),
    { key: STORAGE_KEY, registros: registrosSinteticos() },
  )
  await page.goto('/ferramentas/controle-de-peso')
  // N13: a semeadura terminou (30 linhas) antes de o método passar a lançar.
  await expect(page.getByRole('button', { name: LIXEIRA })).toHaveCount(TOTAL)
  if (metodo) {
    await page.evaluate((nome) => {
      const proto = Storage.prototype as unknown as Record<string, unknown>
      const janela = window as unknown as { __storageOriginal?: unknown }
      janela.__storageOriginal = proto[nome]
      proto[nome] = function recusa() {
        throw new DOMException('recusado no teste', 'SecurityError')
      }
    }, metodo)
  }
  return errosDaPagina
}

async function liberarStorage(page: Page, metodo: MetodoStorage) {
  await page.evaluate((nome) => {
    const proto = Storage.prototype as unknown as Record<string, unknown>
    proto[nome] = (window as unknown as { __storageOriginal?: unknown }).__storageOriginal
  }, metodo)
}

const gravado = (page: Page) => page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY)
const avisoDoHistorico = (page: Page) => page.getByRole('alert').filter({ hasText: TITULO_AVISO })
const linhas = (page: Page) => page.locator('div.divide-y > div')

/** Visível e legível: o bloco está visível e o parágrafo do motivo tem caixa de texto real. */
async function esperarAvisoLegivel(page: Page, texto: string) {
  const aviso = avisoDoHistorico(page)
  await expect(aviso).toBeVisible()
  await expect(aviso).toContainText(TITULO_AVISO)
  const motivo = aviso.getByText(texto, { exact: true })
  await expect(motivo).toBeVisible()
  const caixa = await motivo.boundingBox()
  expect(caixa, 'o parágrafo do motivo tem caixa').not.toBeNull()
  expect(caixa?.width ?? 0).toBeGreaterThan(50)
  expect(caixa?.height ?? 0).toBeGreaterThan(10)

  // REL-FIX-068 (B-94): toBeVisible e a caixa não veem opacidade, recorte, texto
  // transparente, deslocamento para fora da tela nem aria-hidden no filho do bloco.
  // Rolagem para o centro e sem animação: no rodapé a faixa de cookies cobre o motivo
  // e a rolagem suave deixa a caixa em movimento na hora da medida.
  const medida = await motivo.evaluate((paragrafo) => {
    paragrafo.scrollIntoView({ block: 'center', behavior: 'instant' })
    const retangulo = paragrafo.getBoundingClientRect()
    const noCentro = document.elementFromPoint(
      retangulo.left + retangulo.width / 2,
      retangulo.top + retangulo.height / 2,
    )
    let opacidade = 1
    for (let el: Element | null = paragrafo; el; el = el.parentElement) {
      opacidade *= Number(getComputedStyle(el).opacity)
      if (el.getAttribute('role') === 'alert') break
    }
    // Alfa independente da sintaxe (rgb, oklch, color(), transparent): pinta a cor
    // computada num canvas 1 x 1 e lê o pixel. Cor que o canvas recusa dá -1.
    const cor = getComputedStyle(paragrafo).color
    const contexto = document.createElement('canvas').getContext('2d')
    let alfa = -1
    if (contexto) {
      const sentinela = '#010203'
      contexto.fillStyle = sentinela
      contexto.fillStyle = cor
      if (contexto.fillStyle !== sentinela) {
        contexto.fillRect(0, 0, 1, 1)
        alfa = contexto.getImageData(0, 0, 1, 1).data[3]
      }
    }
    return { centroNoMotivo: noCentro !== null && paragrafo.contains(noCentro), opacidade, cor, alfa }
  })
  expect(medida.centroNoMotivo, 'AC1: o centro do motivo mostra o próprio motivo (nem recortado, nem fora da tela, nem coberto)').toBe(true)
  expect(medida.opacidade, 'AC2: a opacidade acumulada do motivo até o bloco role="alert" é maior que 0,5').toBeGreaterThan(0.5)
  expect(medida.alfa, `AC3: a cor do texto do motivo não é transparente (cor computada ${medida.cor})`).toBeGreaterThan(0)
  await expect(aviso, 'AC4: a árvore de acessibilidade expõe o alerta com o título e o motivo').toMatchAriaSnapshot(`
    - alert:
      - paragraph: ${JSON.stringify(TITULO_AVISO)}
      - paragraph: ${JSON.stringify(texto)}
  `)
}

/** Conta inserções de role="alert" com o título do aviso (o anunciador de rotas do Next também é alert). */
async function contarInsercoesDoAviso(page: Page) {
  await page.evaluate((titulo) => {
    const janela = window as unknown as { __insercoesDoAviso: number }
    janela.__insercoesDoAviso = 0
    new MutationObserver((mutacoes) => {
      for (const mutacao of mutacoes) {
        for (const no of mutacao.addedNodes) {
          if (!(no instanceof Element)) continue
          const candidatos = [no, ...no.querySelectorAll('[role="alert"]')]
          janela.__insercoesDoAviso += candidatos.filter(
            (el) => el.getAttribute('role') === 'alert' && (el.textContent ?? '').includes(titulo),
          ).length
        }
      }
    }).observe(document.body, { childList: true, subtree: true })
  }, TITULO_AVISO)
}

const insercoesDoAviso = (page: Page) =>
  page.evaluate(() => (window as unknown as { __insercoesDoAviso: number }).__insercoesDoAviso)

test.describe('REL-FIX-037: falha do armazenamento ao excluir e ao limpar tudo', () => {
  test('AC7: excluir com setItem que lança mostra o aviso legível, mantém o registro e deixa tentar de novo', async ({ page }) => {
    const errosDaPagina = await abrirComHistorico(page, 'setItem')
    const antes = await gravado(page)

    await page.getByRole('button', { name: LIXEIRA }).last().click()
    const grupo = page.getByRole('group', { name: 'Confirmar remoção' })
    const confirmar = grupo.getByRole('button', { name: 'Confirmar' })
    await confirmar.click()

    await expect(avisoDoHistorico(page)).toContainText(TEXTO_GRAVACAO)
    await page.clock.runFor(10_000)
    await esperarAvisoLegivel(page, TEXTO_GRAVACAO)
    await expect(linhas(page)).toHaveCount(TOTAL)
    await expect(page.getByRole('button', { name: LIXEIRA })).toHaveCount(TOTAL - 1)
    await expect(grupo).toBeVisible()
    await expect(confirmar).toBeEnabled()

    await confirmar.click({ timeout: 3_000 })
    await esperarAvisoLegivel(page, TEXTO_GRAVACAO)
    await page.clock.runFor(10_000)
    await esperarAvisoLegivel(page, TEXTO_GRAVACAO)
    await expect(linhas(page)).toHaveCount(TOTAL)
    expect(await gravado(page)).toBe(antes)
    expect(errosDaPagina).toEqual([])

    // D3: com o navegador liberado, tentar de novo na mesma confirmação apaga a linha.
    await liberarStorage(page, 'setItem')
    await confirmar.click({ timeout: 3_000 })
    await expect(page.getByRole('button', { name: LIXEIRA })).toHaveCount(TOTAL - 1)
    await expect(linhas(page)).toHaveCount(TOTAL - 1)
    await expect(grupo).toHaveCount(0)
    await expect(avisoDoHistorico(page)).toHaveCount(0)
    expect(JSON.parse((await gravado(page)) ?? '[]')).toHaveLength(TOTAL - 1)
    expect(errosDaPagina).toEqual([])
  })

  test('AC8: "Limpar tudo" com removeItem que lança mostra o aviso de apagar, sem erro na página, e deixa tentar de novo', async ({ page }) => {
    const errosDaPagina = await abrirComHistorico(page, 'removeItem')
    const antes = await gravado(page)

    await page.getByRole('button', { name: 'Limpar tudo' }).click()
    const apagar = page.getByRole('button', { name: 'Apagar tudo' })
    const pergunta = page.getByText(`Apagar todos os ${TOTAL} registros? Esta ação não pode ser desfeita.`)
    await apagar.click()

    await expect(avisoDoHistorico(page)).toContainText(TEXTO_APAGAR)
    expect(errosDaPagina).toEqual([])
    await expect(pergunta).toBeVisible()
    await expect(apagar).toBeEnabled()
    await expect(page.getByRole('button', { name: LIXEIRA })).toHaveCount(TOTAL)
    await expect(linhas(page)).toHaveCount(TOTAL)
    expect(await gravado(page)).toBe(antes)

    await page.clock.runFor(10_000)
    await esperarAvisoLegivel(page, TEXTO_APAGAR)
    await expect(pergunta).toBeVisible()
    await expect(apagar).toBeEnabled()

    await apagar.click({ timeout: 3_000 })
    await esperarAvisoLegivel(page, TEXTO_APAGAR)
    await page.clock.runFor(10_000)
    await esperarAvisoLegivel(page, TEXTO_APAGAR)
    await expect(pergunta).toBeVisible()
    await expect(page.getByRole('button', { name: LIXEIRA })).toHaveCount(TOTAL)
    expect(await gravado(page)).toBe(antes)
    expect(errosDaPagina).toEqual([])

    // D3 (mata P7): com o navegador liberado, tentar de novo apaga tudo.
    await liberarStorage(page, 'removeItem')
    await apagar.click({ timeout: 3_000 })
    await expect(page.getByRole('button', { name: LIXEIRA })).toHaveCount(0)
    await expect(avisoDoHistorico(page)).toHaveCount(0)
    expect(await gravado(page)).toBeNull()
    expect(errosDaPagina).toEqual([])
  })

  test('AC9: com o armazenamento normal, excluir e "Limpar tudo" funcionam como antes, sem aviso', async ({ page }) => {
    const errosDaPagina = await abrirComHistorico(page)

    await page.getByRole('button', { name: LIXEIRA }).last().click()
    await page.getByRole('group', { name: 'Confirmar remoção' }).getByRole('button', { name: 'Confirmar' }).click()
    await expect(page.getByRole('button', { name: LIXEIRA })).toHaveCount(TOTAL - 1)
    await expect(page.getByRole('group', { name: 'Confirmar remoção' })).toHaveCount(0)
    await expect(avisoDoHistorico(page)).toHaveCount(0)
    expect(JSON.parse((await gravado(page)) ?? '[]')).toHaveLength(TOTAL - 1)

    await page.getByRole('button', { name: 'Limpar tudo' }).click()
    await page.getByRole('button', { name: 'Apagar tudo' }).click()
    await expect(page.getByRole('button', { name: LIXEIRA })).toHaveCount(0)
    expect(await gravado(page)).toBeNull()
    await expect(avisoDoHistorico(page)).toHaveCount(0)
    expect(errosDaPagina).toEqual([])
  })

  test('AC10: duas falhas seguidas do mesmo "Confirmar" inserem o aviso duas vezes', async ({ page }) => {
    await abrirComHistorico(page, 'setItem')
    await contarInsercoesDoAviso(page)

    await page.getByRole('button', { name: LIXEIRA }).last().click()
    const confirmar = page.getByRole('group', { name: 'Confirmar remoção' }).getByRole('button', { name: 'Confirmar' })
    await confirmar.click()
    await expect(avisoDoHistorico(page)).toBeVisible()
    await expect.poll(() => insercoesDoAviso(page)).toBe(1)
    await confirmar.click({ timeout: 3_000 })
    await expect.poll(() => insercoesDoAviso(page)).toBe(2)
    await page.clock.runFor(1_000)
    expect(await insercoesDoAviso(page)).toBe(2)
  })

  test('AC10: duas falhas seguidas do mesmo "Apagar tudo" inserem o aviso duas vezes', async ({ page }) => {
    await abrirComHistorico(page, 'removeItem')
    await contarInsercoesDoAviso(page)

    await page.getByRole('button', { name: 'Limpar tudo' }).click()
    const apagar = page.getByRole('button', { name: 'Apagar tudo' })
    await apagar.click()
    await expect(avisoDoHistorico(page)).toBeVisible()
    await expect.poll(() => insercoesDoAviso(page)).toBe(1)
    await apagar.click({ timeout: 3_000 })
    await expect.poll(() => insercoesDoAviso(page)).toBe(2)
    await page.clock.runFor(1_000)
    expect(await insercoesDoAviso(page)).toBe(2)
  })
})

// REL-FIX-077 (B-91): o "Salvar Registro" com falha de gravação também conta a falha
// (`falhasDoHistorico`), então a segunda falha com o mesmo texto insere o aviso de novo.
// Mesmo preparo da REL-FIX-037 (relógio falso, 30 registros, setItem que lança depois da
// carga). Sem espera fixa: contagens por expect.poll e asserções que tentam de novo.
const NOVO = {
  nome: 'Paciente sintético A',
  especie: 'gato',
  peso: '4,5',
  // Rótulo do ECC 5 em ECC_DESCRICOES (src/lib/dieta-renal-calculator.ts).
  ecc: 'ECC 5 — Ideal',
}

const campoNome = (page: Page) => page.getByLabel('Nome do paciente (obrigatório)', { exact: true })
const campoEspecie = (page: Page) => page.getByLabel('Espécie (obrigatório)', { exact: true })
const campoPeso = (page: Page) => page.getByLabel('Peso atual (kg) (obrigatório)', { exact: true })
const botaoEcc = (page: Page) => page.getByRole('button', { name: /^Escore de Condição Corporal \(ECC\)/ })
const botaoSalvar = (page: Page) => page.getByRole('button', { name: 'Salvar Registro' })

/** Abre o formulário e preenche um registro válido (a data já vem com o dia de hoje). */
async function preencherRegistro(page: Page) {
  await page.getByRole('button', { name: 'Registrar Peso' }).click()
  await campoNome(page).fill(NOVO.nome)
  await campoEspecie(page).selectOption(NOVO.especie)
  await campoPeso(page).fill(NOVO.peso)
  await botaoEcc(page).click()
  await page.getByRole('button', { name: new RegExp(`^${NOVO.ecc} `) }).click()
  await expect(botaoEcc(page)).toContainText(NOVO.ecc)
}

/** O formulário segue aberto com os valores digitados. */
async function esperarFormularioPreenchido(page: Page) {
  await expect(botaoSalvar(page)).toBeVisible()
  await expect(campoNome(page)).toHaveValue(NOVO.nome)
  await expect(campoEspecie(page)).toHaveValue(NOVO.especie)
  await expect(campoPeso(page)).toHaveValue(NOVO.peso)
  await expect(botaoEcc(page)).toContainText(NOVO.ecc)
}

test.describe('REL-FIX-077: falha do armazenamento ao salvar um registro', () => {
  test('AC2: duas falhas seguidas do "Salvar Registro" inserem o aviso duas vezes, legível, sem gravar e com o formulário aberto', async ({ page }) => {
    const errosDaPagina = await abrirComHistorico(page, 'setItem')
    const antes = await gravado(page)
    await preencherRegistro(page)
    await contarInsercoesDoAviso(page)

    await botaoSalvar(page).click()
    await expect(avisoDoHistorico(page)).toBeVisible()
    await expect.poll(() => insercoesDoAviso(page)).toBe(1)
    await esperarAvisoLegivel(page, TEXTO_GRAVACAO)
    expect(await gravado(page)).toBe(antes)
    await esperarFormularioPreenchido(page)
    expect(errosDaPagina).toEqual([])

    await botaoSalvar(page).click({ timeout: 3_000 })
    await expect.poll(() => insercoesDoAviso(page)).toBe(2)
    await esperarAvisoLegivel(page, TEXTO_GRAVACAO)
    await page.clock.runFor(1_000)
    expect(await insercoesDoAviso(page)).toBe(2)
    expect(await gravado(page)).toBe(antes)
    await expect(linhas(page)).toHaveCount(TOTAL)
    await esperarFormularioPreenchido(page)
    expect(errosDaPagina).toEqual([])
  })

  test('AC3: depois das falhas, validação reprovada não insere o aviso e salvar com o armazenamento liberado grava e tira o aviso', async ({ page }) => {
    const errosDaPagina = await abrirComHistorico(page, 'setItem')
    await preencherRegistro(page)
    await contarInsercoesDoAviso(page)

    await botaoSalvar(page).click()
    await expect(avisoDoHistorico(page)).toBeVisible()
    await expect.poll(() => insercoesDoAviso(page)).toBeGreaterThanOrEqual(1)
    await botaoSalvar(page).click({ timeout: 3_000 })
    await esperarAvisoLegivel(page, TEXTO_GRAVACAO)
    await page.clock.runFor(1_000)
    // Asserções relativas a k (D4 do @po): o valor absoluto depois das duas falhas é do AC2.
    const k = await insercoesDoAviso(page)

    // (a) Validação reprovada não é falha de armazenamento: erro do campo, aviso na tela, k igual.
    await campoNome(page).fill('')
    await botaoSalvar(page).click({ timeout: 3_000 })
    await expect(page.getByText('Informe o nome do paciente')).toBeVisible()
    await expect(avisoDoHistorico(page)).toBeVisible()
    await page.clock.runFor(1_000)
    expect(await insercoesDoAviso(page)).toBe(k)

    // (b) Armazenamento liberado: o registro entra, o aviso some, o formulário fecha, k igual.
    await campoNome(page).fill(NOVO.nome)
    await liberarStorage(page, 'setItem')
    await botaoSalvar(page).click({ timeout: 3_000 })
    await expect(linhas(page)).toHaveCount(TOTAL + 1)
    await expect(page.getByRole('button', { name: LIXEIRA })).toHaveCount(TOTAL + 1)
    await expect(botaoSalvar(page)).toHaveCount(0)
    await expect(avisoDoHistorico(page)).toHaveCount(0)
    expect(JSON.parse((await gravado(page)) ?? '[]')).toHaveLength(TOTAL + 1)
    await page.clock.runFor(1_000)
    expect(await insercoesDoAviso(page)).toBe(k)
    expect(errosDaPagina).toEqual([])
  })
})
