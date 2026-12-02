import { expect, test, type Locator, type Page } from '@playwright/test'
import { expectLabArea, expectPatientListLoaded, getE2ECredentials, loginWithSupabaseCredentials } from './auth-utils'
import { expectDocumentTheme, expectNoAxeViolations, emulateColorScheme, type ColorScheme } from './axe-utils'

/**
 * ITER-005 (AC27; D8): axe (WCAG 2.0 A/AA e 2.1 A/AA) na área logada, temas
 * claro e escuro. Grupo `authenticated-local` de tests/e2e-groups.json: roda só
 * pelo ciclo `scripts/e2e-upload-ia-cycle.mjs --local --local-extraction`
 * (usuário vet, clínica, tutor e pet sintéticos no stack Supabase LOCAL; tudo
 * removido no fim). Dormente no CI até vars.E2E_AUTH_LOCAL_ENABLED.
 *
 * - Sem `bypassCSP`: a área logada roda sob a CSP com nonce (classe A); o axe é
 *   injetado por avaliação do Playwright, não por `<script>`.
 * - Exceções: as mesmas regras de `axe-exceptions.json` (regra + página).
 * - Estados: seção 7.1 da especificação (L1 a L8), inclusive o `ConfirmDialog`
 *   aberto e o toast de aviso persistente.
 * - Sem PII: só dados sintéticos do ciclo; o relatório lista regra e seletor.
 */

const vetCredentials = getE2ECredentials('vet')
const petId = process.env.E2E_UPLOAD_PET_ID

function digitalLabPdf() {
  // Mesmo PDF sintético de lab-acessivel.spec.ts (texto digital; leitura local, sem IA).
  return Buffer.from(`%PDF-1.4
1 0 obj
<< /Type /Catalog /Pages 2 0 R >>
endobj
2 0 obj
<< /Type /Pages /Kids [3 0 R] /Count 1 >>
endobj
3 0 obj
<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>
endobj
4 0 obj
<< /Length 182 >>
stream
BT
/F1 12 Tf
72 720 Td
(Laboratorio: E2E A11y) Tj
0 -18 Td
(Data coleta: 24/08/2026) Tj
0 -18 Td
(Creatinina 1,9 mg/dL Ref. 0,5 - 1,8) Tj
0 -18 Td
(Ureia 70 mg/dL Ref. 21 - 60) Tj
ET
endstream
endobj
5 0 obj
<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>
endobj
xref
0 6
0000000000 65535 f
0000000009 00000 n
0000000058 00000 n
0000000115 00000 n
0000000241 00000 n
0000000474 00000 n
trailer
<< /Size 6 /Root 1 0 R >>
startxref
544
%%EOF`)
}

async function login(page: Page, theme: ColorScheme) {
  await emulateColorScheme(page, theme)
  await loginWithSupabaseCredentials(page, vetCredentials!, '/lab')
  await expectLabArea(page)
  await expectDocumentTheme(page, theme)
}

/**
 * O toast entra com animação de opacidade (o framer-motion mantém a opacidade
 * mesmo com `prefers-reduced-motion`): espera o fim para o axe não medir a cor
 * no meio do esmaecimento.
 */
async function waitForOpaque(locator: Locator) {
  await expect.poll(() => locator.evaluate((element) => {
    let opacity = 1
    for (let node: Element | null = element; node; node = node.parentElement) {
      opacity *= Number.parseFloat(getComputedStyle(node).opacity || '1')
    }
    return opacity
  })).toBe(1)
}

async function visit(page: Page, path: string, theme: ColorScheme) {
  await page.goto(path)
  await expectDocumentTheme(page, theme)
  await expect(page.locator('h1').first()).toBeVisible()
}

test.describe('axe: área logada (AC27)', () => {
  test.skip(!vetCredentials || !petId, 'Set E2E_VET_EMAIL, E2E_VET_PASSWORD and E2E_UPLOAD_PET_ID.')

  for (const theme of ['light', 'dark'] as const satisfies readonly ColorScheme[]) {
    test(`páginas e formulários do /lab [${theme}]`, async ({ page }, testInfo) => {
      test.setTimeout(120_000)
      await login(page, theme)

      await visit(page, '/lab', theme)
      await expectNoAxeViolations(page, testInfo, '/lab', theme)

      await visit(page, '/lab/pacientes/novo', theme)
      await expectNoAxeViolations(page, testInfo, '/lab/pacientes/novo#vazio', theme)
      await page.getByRole('button', { name: /Salvar paciente/i }).click()
      await expect(page.locator('[aria-invalid="true"]').first()).toBeVisible()
      await expectNoAxeViolations(page, testInfo, '/lab/pacientes/novo#erro', theme)

      // Formulário de tutor com erro: também mostra o toast de aviso persistente.
      await visit(page, '/lab/tutores/novo', theme)
      await page.getByRole('button', { name: /Salvar tutor/i }).click()
      const toastText = page.getByRole('region', { name: 'Notificações' }).getByText('Campos obrigatórios')
      await expect(toastText).toBeVisible()
      await waitForOpaque(toastText)
      await expectNoAxeViolations(page, testInfo, '/lab/tutores/novo#erro-e-toast', theme)

      await visit(page, '/lab/perfil', theme)
      await expectNoAxeViolations(page, testInfo, '/lab/perfil', theme)

      // Lançamento manual aberto e enviado com valor inválido (erro associado ao campo).
      await visit(page, `/lab/pacientes/${petId}/laudos`, theme)
      await page.getByRole('button', { name: /Lançar exame manual/i }).click()
      const manual = page.getByRole('region', { name: 'Lançamento manual de exame laboratorial' })
      // AC9 (Onda 4): a data da coleta vazia é tratada pela validação do próprio
      // formulário (sem `required` nativo): mensagem própria associada ao campo.
      await manual.getByRole('button', { name: /Salvar Exame Manual/i }).click()
      await expect(page.locator('#manual-exam-erro')).toBeVisible()
      await expect(manual.getByLabel('Data da coleta (obrigatório)')).toHaveAttribute('aria-invalid', 'true')
      await expectNoAxeViolations(page, testInfo, '/lab/pacientes/[petId]/laudos#lancamento-manual-sem-data', theme)
      // Data sintética válida + valor inválido leva ao erro do parâmetro.
      await manual.getByLabel('Data da coleta (obrigatório)').fill('2026-01-10')
      await manual.getByRole('textbox', { name: 'Creatinina', exact: true }).fill('abc')
      await manual.getByRole('button', { name: /Salvar Exame Manual/i }).click()
      await expect(page.locator('#manual-exam-erro')).toBeVisible()
      await expect(manual.getByRole('textbox', { name: 'Creatinina', exact: true })).toHaveAttribute('aria-invalid', 'true')
      await expectNoAxeViolations(page, testInfo, '/lab/pacientes/[petId]/laudos#lancamento-manual-erro', theme)
    })

    // Estado separado (nota do @po 0.12): o axe só mede `/lab/pacientes` depois de
    // provar que a lista renderizou com a linha do paciente sintético e sem a tela
    // "Não foi possível carregar os pacientes". Enquanto o defeito B1 (embed ambíguo
    // `tutores(nome)`, PGRST201; story própria) não estiver no main, este teste
    // falha com mensagem explícita e o estado fica "não verificado" no gate, sem
    // derrubar os demais estados do /lab. Não usar skip/fixme aqui.
    test(`/lab/pacientes: lista renderizada (sem a tela de erro; B1) [${theme}]`, async ({ page }, testInfo) => {
      test.setTimeout(60_000)
      await login(page, theme)
      await visit(page, '/lab/pacientes', theme)
      const patientList = await expectPatientListLoaded(page)
      await expect(patientList).toBeVisible()
      await expect(
        patientList.getByRole('row').filter({ has: page.locator(`a[href="/lab/pacientes/${petId}"]`) }),
      ).toBeVisible()
      await expectNoAxeViolations(page, testInfo, '/lab/pacientes', theme)
    })

    test(`revisor de leitura, diálogo de confirmação e tabela evolutiva [${theme}]`, async ({ page }, testInfo) => {
      test.setTimeout(180_000)
      page.on('dialog', (dialog) => void dialog.dismiss())
      await login(page, theme)
      await visit(page, `/lab/pacientes/${petId}/laudos`, theme)

      await page.locator('#laudo-file-input').setInputFiles({
        name: `laudo-axe-${theme}.pdf`,
        mimeType: 'application/pdf',
        buffer: digitalLabPdf(),
      })
      await page.getByRole('button', { name: /Extrair parâmetros gratuitamente/i }).click()
      await expect(page.getByText(/leituras? encontradas?/i)).toBeVisible({ timeout: 30_000 })
      await expectNoAxeViolations(page, testInfo, '/lab/pacientes/[petId]/laudos#revisor', theme)

      await page.getByRole('button', { name: /Enviar PDF ao histórico/i }).click()
      await expect(page.getByText(/PDF salvo com sucesso/i)).toBeVisible({ timeout: 30_000 })
      await page.getByRole('button', { name: 'Trocar', exact: true }).click()
      const dialog = page.getByRole('alertdialog', { name: 'Trocar o arquivo enviado?' })
      await expect(dialog).toBeVisible()
      await expectNoAxeViolations(page, testInfo, '/lab/pacientes/[petId]/laudos#confirmacao-aberta', theme)
      await page.keyboard.press('Escape')
      await expect(dialog).toBeHidden()

      await page.getByText(/Conferi os parâmetros selecionados/i).click()
      await page.getByRole('button', { name: /Salvar valores conferidos e gerar tabela/i }).click()
      await expect(page.getByText(/Resultados conferidos/i)).toBeVisible({ timeout: 30_000 })
      await page.getByRole('link', { name: /Ver tabela evolutiva do paciente/i }).click()
      await expect(page.getByRole('region', { name: /Tabela evolutiva/ })).toBeVisible()
      await expectDocumentTheme(page, theme)
      await expectNoAxeViolations(page, testInfo, '/lab/pacientes/[petId]#tabela-evolutiva', theme)
    })
  }
})
