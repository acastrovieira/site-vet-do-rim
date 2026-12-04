// HOMOL-001, decisão do @qa C0/D-T5 (2) e A11Y-ELE-01: axe WCAG 2.x A/AA sobre o HTML do
// SERVIDOR da interface nova da Reposição Eletrolítica, com o CSS do build, nos 2 temas, para o
// primeiro render de cada módulo e para os estados com resultado e com bloqueio.
//
// Complementa, NÃO substitui, o spec autenticado (`reposicao-eletrolitica-autenticado.spec.ts`,
// AC24 b, com a página montada, hidratação e interação reais). Aqui não há hidratação nem
// interação: o HTML vem de `react-dom/server` e é posto numa página mínima com o CSS que o build
// serve para `/ferramentas/reposicao-eletrolitica` (que continua contida: nenhuma página monta o
// componente). A página mínima repete a moldura da rota: `<main class="ilha-clara bg-science-50">`.
//
// Sem PII: só valores clínicos fixos dos golden (eletrolitos.golden.ts), com o estado `pilot`
// passado pelo teste ao motor (como os testes unitários fazem). O resumo guarda só regra e contagem.
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'

import { THEMES, WCAG_TAGS } from './a11y-scenarios'

const ROTA = '/ferramentas/reposicao-eletrolitica'

type EstadoHtml = { nome: string; tipo: 'inicial' | 'ok' | 'blocked'; html: string }

/**
 * HTML dos estados, renderizado pelo React real num processo à parte (o carregador do Playwright
 * transforma JSX para teste de componente): `tests/unit/support/render/estados-eletrolitos.ts`.
 */
function estadosDoServidor(): EstadoHtml[] {
  const script = resolve(__dirname, '../unit/support/render/estados-eletrolitos.ts')
  const saida = spawnSync(process.execPath, [script], { encoding: 'utf8' })
  if (saida.status !== 0) throw new Error(`render dos estados falhou (status ${saida.status})`)
  return JSON.parse(saida.stdout) as EstadoHtml[]
}

const ESTADOS = estadosDoServidor()

/** CSS que o build serve para a rota contida (todas as folhas linkadas pela página). */
async function cssDoBuild(page: Page): Promise<string> {
  const resposta = await page.goto(ROTA)
  expect(resposta?.status() ?? 0).toBeLessThan(400)
  const hrefs = await page.locator('link[rel="stylesheet"]').evaluateAll((links) => links.map((l) => (l as HTMLLinkElement).href))
  expect(hrefs.length, 'folhas de estilo da rota').toBeGreaterThan(0)
  const folhas = await Promise.all(hrefs.map(async (href) => (await page.request.get(href)).text()))
  return folhas.join('\n')
}

test.describe('Reposição Eletrolítica: axe sobre o HTML do servidor com o CSS do build (C0/D-T5)', () => {
  test('a rota continua contida (a interface nova não está no HTML servido)', async ({ page }) => {
    await page.goto(ROTA)
    await expect(page.getByRole('tab', { name: 'Potássio (K⁺)' })).toHaveCount(0)
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/)
  })

  for (const theme of THEMES) {
    test(`0 violações nos ${ESTADOS.length} estados [${theme}]`, async ({ page }) => {
      expect(ESTADOS.filter((e) => e.tipo === 'ok').length).toBeGreaterThanOrEqual(4)
      expect(ESTADOS.filter((e) => e.tipo === 'blocked').length).toBeGreaterThanOrEqual(4)
      // A11Y-ELE-04 (QA da HOMOL-001.2): os estados CONDICIONAIS do formulário entram no axe (taxa do
      // fosfato, campos de diluição do fosfato e do bicarbonato, confirmação de faixa, erros novos).
      const formularios = ESTADOS.filter((e) => e.tipo === 'inicial').map((e) => e.html)
      // 1.2.2 (AC12; revogação 3): a confirmação de faixa existe no BE, no cálcio ionizado e no fósforo;
      // o K⁺ do fluido-base não tem faixa, e nenhum estado mostra a caixa dele nem o TXT-GER-11.
      expect(formularios.filter((h) => /type="checkbox"/.test(h)).length, 'confirmação de faixa').toBeGreaterThanOrEqual(3)
      for (const campo of ['baseExcess', 'caIonizado', 'fosforoSerico']) {
        expect(formularios.some((h) => h.includes(`name="${campo}Confirmado"`)), `confirmação de ${campo}`).toBe(true)
      }
      expect(formularios.some((h) => /name="fosfatoTaxa"/.test(h) && /name="kFluidoBase"/.test(h) && !/type="checkbox"/.test(h)), 'potássio sem caixa').toBe(true)
      for (const { nome, html: corpo } of ESTADOS) expect(corpo, nome).not.toMatch(/kFluidoBaseConfirmado|suplementada/)
      expect(formularios.some((h) => /name="fosfatoTaxa"/.test(h)), 'taxa do fosfato').toBe(true)
      expect(formularios.some((h) => /name="diluente"/.test(h) && /name="volumeFinal"/.test(h)), 'diluição do fosfato').toBe(true)
      expect(formularios.some((h) => /name="diluente25"/.test(h) && /name="volumeFinal50"/.test(h)), 'diluição do bicarbonato').toBe(true)
      expect(formularios.filter((h) => /aria-invalid="true"/.test(h)).length, 'erros de campo').toBeGreaterThanOrEqual(6)
      const css = await cssDoBuild(page)
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
      const resumo: string[] = []
      for (const { nome, html: corpo, tipo } of ESTADOS) {
        if (tipo !== 'inicial') expect(corpo, nome).toMatch(tipo === 'ok' ? />Resultado<\/h2>/ : />Sem resultado<\/h2>/)
        await page.setContent(
          `<!doctype html><html lang="pt-BR" class="${theme === 'dark' ? 'dark' : ''}"><head><title>Reposição Eletrolítica (axe)</title>` +
            `<style>${css}</style></head><body><main id="main-content" class="ilha-clara min-h-screen bg-science-50">` +
            `<h1 class="text-slate-900">Reposição Eletrolítica</h1><div class="mx-auto max-w-3xl">${corpo}</div></main></body></html>`,
        )
        const { violations } = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()
        for (const v of violations) resumo.push(`${nome}: ${v.id} (${v.nodes.length})`)
      }
      expect(resumo, `axe [${theme}]`).toEqual([])
    })
  }
})
