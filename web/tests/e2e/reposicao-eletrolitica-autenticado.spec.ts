// HOMOL-001 AC24 (b): prova de interface da Reposição Eletrolítica com sessão vet, grupo
// `authenticated-local` (DORMENTE neste ambiente: stack Supabase local com Docker e usuário
// sintético). Execução [Dono/@qa] antes da Onda D.
//
// Pula sozinho enquanto:
// - `ELETROLITOS_ESTADO` for 'blocked' (lido como texto): a página continua contida
//   (`ClinicalReviewNotice` + `noindex`) e não monta a interface nova até a Onda D (AC28);
// - não houver credencial vet (E2E_VET_* ou E2E_SUPABASE_*).
//
// Sem PII: só valores clínicos fixos dos golden (eletrolitos.golden.ts), nenhum dado de paciente.
// Os textos esperados vêm do inventário do artefato 01 (motor e apresentação).
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { THEMES, WCAG_TAGS, prepareA11yPage, type Theme } from './a11y-scenarios'
import { getE2ECredentials, loginWithSupabaseCredentials } from './auth-utils'

const ROTA = '/ferramentas/reposicao-eletrolitica'
const estado = readFileSync(resolve(__dirname, '../../src/lib/clinical/eletrolitos-state.ts'), 'utf8').match(
  /export const ELETROLITOS_ESTADO: EletrolitosEstado = '([a-z]+)'/,
)?.[1]
const credenciais = getE2ECredentials('vet')

test.skip(estado !== 'pilot' && estado !== 'released', `página contida (ELETROLITOS_ESTADO = '${estado}'): só depois da Onda D`)
test.skip(!credenciais, 'sem credencial vet (E2E_VET_EMAIL/E2E_VET_PASSWORD): grupo authenticated-local dormente')

const escapar = (texto: string) => texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const campo = (page: Page, rotulo: string) => page.getByRole('textbox', { name: new RegExp(`^${escapar(rotulo)}`) })
const resultado = (page: Page) => page.getByRole('tabpanel').getByRole('status').last()

async function abrir(page: Page, theme: Theme, aba: string) {
  await prepareA11yPage(page, theme, { id: 'reposicao-autenticada', route: ROTA })
  await loginWithSupabaseCredentials(page, credenciais!, ROTA)
  await expect(page).toHaveURL(new RegExp(`${ROTA}(?:[?#]|$)`))
  await page.getByRole('tab', { name: aba, exact: true }).click()
  await expect(page.getByRole('tab', { name: aba, exact: true })).toHaveAttribute('aria-selected', 'true')
  // AC23: a região viva existe (vazia) antes do primeiro cálculo.
  await expect(resultado(page)).toBeEmpty()
  // AC36: o aviso fixo de responsabilidade está visível antes de qualquer cálculo, em toda aba.
  await expect(page.getByRole('note').first()).toBeVisible()
  await expect(page.getByRole('note').first()).toContainText('A responsabilidade final é do médico veterinário')
}

async function calcular(page: Page) {
  await page.getByRole('button', { name: 'Calcular', exact: true }).click()
}

async function potassio(page: Page, v: { k: string; peso?: string; vazao: string; base: string }) {
  await campo(page, 'K⁺ sérico (mEq/L)').fill(v.k)
  await campo(page, 'Peso (kg)').fill(v.peso ?? '10')
  await campo(page, 'Vazão do fluido (mL/h)').fill(v.vazao)
  await campo(page, 'K⁺ do fluido-base (mEq/L)').fill(v.base)
  await page.getByRole('combobox', { name: /^Frasco \(mL\)/ }).selectOption('250')
  await page.getByRole('combobox', { name: /^Concentração do KCl/ }).selectOption('2.56')
  await calcular(page)
}

async function axeSemViolacoes(page: Page, rotulo: string) {
  await page.evaluate(() => window.scrollTo(0, 0))
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()
  expect(violations.map((v) => `${v.id} (${v.nodes.length})`), `axe: ${rotulo}`).toEqual([])
}

for (const theme of THEMES) {
  test.describe(`Reposição Eletrolítica autenticada [${theme}]`, () => {
    test('potássio: faixa, teto, P1, fluido-base 0 e 4, vírgula decimal e limpeza', async ({ page }) => {
      await abrir(page, theme, 'Potássio (K⁺)')
      // ELE-G-K06: K⁺ 2,0, 10 kg a 50 mL/h (5 mL/kg/h) → 0,300 mEq/kg/h.
      await potassio(page, { k: '2,0', vazao: '50', base: '0' })
      await expect(resultado(page)).toContainText('0,300 mEq/kg/h')
      await axeSemViolacoes(page, `potássio ok [${theme}]`)
      // Qualquer mudança de campo limpa o resultado (AC21).
      await campo(page, 'K⁺ sérico (mEq/L)').fill('2,1')
      await expect(resultado(page)).toBeEmpty()
      // ELE-G-K14: K⁺ 3,0 a 18 mL/kg/h (180 mL/h) excede o teto → bloqueio, sem dose.
      await potassio(page, { k: '3,0', vazao: '180', base: '0' })
      await expect(resultado(page)).toContainText('passa de 0,5 mEq/kg/h')
      await expect(resultado(page)).not.toContainText('mEq/kg/h ·')
      await axeSemViolacoes(page, `potássio bloqueado [${theme}]`)
      // ELE-G-K12: K⁺ 5,0 → P1.
      await potassio(page, { k: '5,0', vazao: '50', base: '0' })
      await expect(resultado(page)).toContainText('igual ou acima de 5,0 mEq/L')
      // ELE-G-K19: fluido-base 4 mEq/L somado ao KCl.
      await potassio(page, { k: '3,5', vazao: '200', base: '4' })
      await expect(resultado(page)).toContainText('24,00 mEq/L')
      // Vírgula decimal: "4,5" é lido como 4,5 (faixa 3,5–5,0).
      await potassio(page, { k: '4,5', vazao: '50', base: '0' })
      await expect(resultado(page)).toContainText('0,100 mEq/kg/h')
    })

    test('potássio: erro por campo, resumo e foco no primeiro inválido', async ({ page }) => {
      await abrir(page, theme, 'Potássio (K⁺)')
      await calcular(page)
      await expect(campo(page, 'K⁺ sérico (mEq/L)')).toBeFocused()
      await expect(campo(page, 'K⁺ sérico (mEq/L)')).toHaveAttribute('aria-invalid', 'true')
      await expect(resultado(page)).toBeEmpty()
      await axeSemViolacoes(page, `potássio erro [${theme}]`)
    })

    test('bicarbonato: BE "−10" e "-10", total como total; BE 0 e +10 bloqueiam', async ({ page }) => {
      await abrir(page, theme, 'Bicarbonato (HCO₃⁻)')
      // ELE-G-B01 e I07: "−" (U+2212) e "-" (hífen) valem o mesmo.
      for (const be of ['−10', '-10']) {
        await campo(page, 'Base excess (mEq/L)').fill(be)
        await campo(page, 'Peso (kg)').fill('10')
        await calcular(page)
        await expect(resultado(page)).toContainText('de 7,5 a 15 mEq')
        await expect(resultado(page)).toContainText('Total calculado pela fórmula (100%), não é dose: 30 mEq')
        await expect(resultado(page)).not.toContainText('mL')
      }
      await axeSemViolacoes(page, `bicarbonato ok [${theme}]`)
      // ELE-G-B06 e B07: zero ou positivo bloqueia com mensagem própria, sem número.
      for (const be of ['0', '10']) {
        await campo(page, 'Base excess (mEq/L)').fill(be)
        await calcular(page)
        await expect(resultado(page)).toContainText('Base excess igual a zero ou positivo: a calculadora não calcula bicarbonato para este valor.')
      }
      await axeSemViolacoes(page, `bicarbonato bloqueado [${theme}]`)
    })

    test('cálcio: cão gluconato 1,5 e 1,6; cloreto no gato', async ({ page }) => {
      await abrir(page, theme, 'Cálcio (Ca²⁺)')
      const preencher = async (especie: 'Cão' | 'Gato', apresentacao: string, dose: string) => {
        await page.getByRole('radio', { name: especie, exact: true }).check()
        await page.getByRole('radio', { name: apresentacao, exact: true }).check()
        await campo(page, 'Cálcio ionizado (mmol/L)').fill('1')
        await campo(page, 'Peso (kg)').fill(especie === 'Cão' ? '10' : '4')
        await campo(page, 'Dose IV inicial (mL/kg)').fill(dose)
        await calcular(page)
      }
      await preencher('Cão', 'Gluconato de cálcio 10%', '1,5')
      await expect(resultado(page)).toContainText('15,00 mL')
      await axeSemViolacoes(page, `cálcio ok [${theme}]`)
      await preencher('Cão', 'Gluconato de cálcio 10%', '1,6')
      await expect(resultado(page).getByRole('heading', { name: 'Sem resultado' })).toBeVisible()
      await preencher('Gato', 'Cloreto de cálcio 10%', '0,05')
      await expect(resultado(page)).toContainText('Cloreto de cálcio 10% no gato: pendente, a calculadora não calcula.')
    })

    test('fósforo: 1,4 com os avisos; 1,5 e 3,0 sem cálculo', async ({ page }) => {
      await abrir(page, theme, 'Fósforo IV')
      const preencher = async (fosforo: string) => {
        await campo(page, 'Fósforo sérico (mg/dL)').fill(fosforo)
        await campo(page, 'Peso (kg)').fill('10')
        await calcular(page)
      }
      await preencher('1,4')
      await expect(resultado(page)).toContainText('0,2 mmol/h')
      await expect(resultado(page)).toContainText('Contraindicação de fosfato IV em paciente oligúrico ou hipercalcêmico.')
      await expect(resultado(page)).not.toContainText('0,045')
      await axeSemViolacoes(page, `fósforo ok [${theme}]`)
      await preencher('1,5')
      await expect(resultado(page)).toContainText('sem cálculo intravenoso automático')
      await preencher('3,0')
      await expect(resultado(page)).toContainText('Sem cálculo de reposição intravenosa para este valor.')
      await axeSemViolacoes(page, `fósforo sem cálculo [${theme}]`)
    })
  })
}
