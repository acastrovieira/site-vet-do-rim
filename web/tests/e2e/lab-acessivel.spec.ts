import { expect, test } from '@playwright/test'
import { expectLabArea, getE2ECredentials, loginWithSupabaseCredentials } from './auth-utils'

/**
 * ITER-005, Onda 3 (AC15, AC17, AC20; AC28 d/e no autenticado).
 * Grupo `authenticated-local` de tests/e2e-groups.json: roda só pelo ciclo
 * `scripts/e2e-upload-ia-cycle.mjs --local` (usuário e pet sintéticos, stack
 * Supabase local), dormente no CI até vars.E2E_AUTH_LOCAL_ENABLED.
 * Nenhum dado real; nada de PII nas asserções.
 */

const vetCredentials = getE2ECredentials('vet')
const petId = process.env.E2E_UPLOAD_PET_ID

function digitalLabPdf() {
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

test.describe('Lab: diálogo de confirmação, tabela evolutiva e toasts acessíveis', () => {
  test.skip(!vetCredentials || !petId, 'Set E2E_VET_EMAIL, E2E_VET_PASSWORD and E2E_UPLOAD_PET_ID.')

  test('AC20/AC15: trocar arquivo pede confirmação acessível; tabela evolutiva com cabeçalhos e rolagem por teclado', async ({ page }, testInfo) => {
    test.setTimeout(120_000)
    const nativeDialogs: string[] = []
    page.on('dialog', (dialog) => {
      nativeDialogs.push(dialog.type())
      void dialog.dismiss()
    })

    await loginWithSupabaseCredentials(page, vetCredentials!, '/lab')
    await expectLabArea(page)
    await page.goto(`/lab/pacientes/${petId}/laudos`)

    const safeProject = testInfo.project.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()
    await page.locator('#laudo-file-input').setInputFiles({
      name: `laudo-a11y-${safeProject}.pdf`,
      mimeType: 'application/pdf',
      buffer: digitalLabPdf(),
    })
    await page.getByRole('button', { name: /Extrair parâmetros gratuitamente/i }).click()
    await expect(page.getByText(/leituras? encontradas?/i)).toBeVisible({ timeout: 30_000 })
    await page.getByRole('button', { name: /Enviar PDF ao histórico/i }).click()
    await expect(page.getByText(/PDF salvo com sucesso/i)).toBeVisible({ timeout: 30_000 })

    // AC20 / AC28(e): diálogo no lugar de window.confirm.
    const trigger = page.getByRole('button', { name: 'Trocar', exact: true })
    await trigger.click()
    const dialog = page.getByRole('alertdialog', { name: 'Trocar o arquivo enviado?' })
    await expect(dialog).toBeVisible()
    await expect(dialog).toHaveAttribute('aria-modal', 'true')
    await expect(dialog).toHaveAccessibleDescription(
      'Este PDF já foi enviado. Ao trocar o arquivo, a reserva pendente será descartada e o PDF removido. Deseja continuar?',
    )
    const cancel = dialog.getByRole('button', { name: 'Cancelar' })
    const confirm = dialog.getByRole('button', { name: 'Trocar arquivo' })
    await expect(cancel).toBeFocused()
    // Foco preso: Tab e Shift+Tab circulam só entre as duas ações.
    await page.keyboard.press('Tab')
    await expect(confirm).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(cancel).toBeFocused()
    await page.keyboard.press('Shift+Tab')
    await expect(confirm).toBeFocused()
    await expect(dialog).toMatchAriaSnapshot(`
      - alertdialog "Trocar o arquivo enviado?":
        - heading "Trocar o arquivo enviado?" [level=2]
        - paragraph: /Este PDF já foi enviado/
        - button "Cancelar"
        - button "Trocar arquivo"
    `)
    // Escape cancela, o foco volta ao disparador e nada foi descartado.
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(trigger).toBeFocused()
    await expect(page.getByText(/leituras? encontradas?/i)).toBeVisible()
    expect(nativeDialogs).toEqual([])

    // Segue o fluxo: salvar e abrir a tabela evolutiva (só laudo concluído entra).
    await page.getByText(/Conferi os parâmetros selecionados/i).click()
    await page.getByRole('button', { name: /Salvar valores conferidos e gerar tabela/i }).click()
    await expect(page.getByText(/Resultados conferidos/i)).toBeVisible({ timeout: 30_000 })
    await page.getByRole('link', { name: /Ver tabela evolutiva do paciente/i }).click()

    // AC15 / AC28(d): cabeçalhos com escopo e região rolável alcançável por Tab.
    const region = page.getByRole('region', { name: 'Tabela evolutiva; deslize horizontalmente para consultar todas as datas' })
    await expect(region).toBeVisible()
    await expect(region).toHaveAttribute('tabindex', '0')
    const table = region.getByRole('table')
    await expect(table.getByRole('columnheader', { name: 'Parâmetro' })).toBeVisible()
    await expect(table.getByRole('columnheader', { name: 'Unidade' })).toBeVisible()
    await expect(table.getByRole('rowheader', { name: 'Creatinina' }).first()).toBeVisible()
    await expect(table.getByRole('button', { expanded: true }).first()).toBeVisible()

    await region.focus()
    await expect(region).toBeFocused()
    const canScroll = await region.evaluate((element) => element.scrollWidth > element.clientWidth)
    if (canScroll) {
      const before = await region.evaluate((element) => element.scrollLeft)
      await page.keyboard.press('ArrowRight')
      await page.keyboard.press('ArrowRight')
      await expect.poll(() => region.evaluate((element) => element.scrollLeft)).toBeGreaterThan(before)
    }
  })

  test('AC9: lançamento manual sem data da coleta mostra a mensagem própria, marca o campo e leva o foco a ele', async ({ page }) => {
    test.setTimeout(60_000)
    await loginWithSupabaseCredentials(page, vetCredentials!, '/lab')
    await expectLabArea(page)
    await page.goto(`/lab/pacientes/${petId}/laudos`)

    await page.getByRole('button', { name: /Lançar exame manual/i }).click()
    const manual = page.getByRole('region', { name: 'Lançamento manual de exame laboratorial' })
    const collectionDate = manual.getByLabel('Data da coleta (obrigatório)')
    await expect(collectionDate).toHaveAttribute('aria-required', 'true')
    await expect(collectionDate).toHaveJSProperty('required', false)

    // Data vazia: a validação do formulário (mesma regra de validateManualDates) responde.
    await manual.getByRole('textbox', { name: 'Creatinina', exact: true }).fill('1,8')
    await manual.getByRole('button', { name: /Salvar Exame Manual/i }).click()
    const error = page.locator('#manual-exam-erro')
    await expect(error).toHaveText('Informe a data da coleta do exame.')
    await expect(error).toHaveAttribute('role', 'alert')
    await expect(collectionDate).toHaveAttribute('aria-invalid', 'true')
    await expect(collectionDate).toHaveAttribute('aria-describedby', /manual-exam-erro/)
    await expect(collectionDate).toBeFocused()
    // Nada foi enviado: o formulário segue aberto e sem mensagem de sucesso.
    await expect(manual.getByRole('status')).toHaveCount(0)

    // Data futura continua recusada como antes (max nativo; a mesma regra do formulário).
    await expect(collectionDate).toHaveAttribute('max', /^\d{4}-\d{2}-\d{2}$/)

    // Corrigida a data, o erro da coleta some no próximo envio inválido por outro motivo.
    await collectionDate.fill('2026-01-10')
    await manual.getByRole('textbox', { name: 'Creatinina', exact: true }).fill('abc')
    await manual.getByRole('button', { name: /Salvar Exame Manual/i }).click()
    await expect(error).toContainText('Creatinina')
    await expect(collectionDate).not.toHaveAttribute('aria-invalid', 'true')
  })

  test('AC17: toast de aviso persiste além de 8 s, agrupa repetidos e é anunciado na região fixa', async ({ page }) => {
    test.setTimeout(60_000)
    await loginWithSupabaseCredentials(page, vetCredentials!, '/lab')
    await expectLabArea(page)
    await page.goto('/lab/tutores/novo')

    // Regiões vivas montadas antes de qualquer toast.
    const notifications = page.getByRole('region', { name: 'Notificações' })
    await expect(page.locator('[role="status"][aria-live="polite"][aria-atomic="true"]')).toHaveCount(1)
    await expect(page.locator('[role="alert"][aria-atomic="true"]')).toHaveCount(1)

    const submit = page.getByRole('button', { name: /Salvar tutor/i })
    await submit.click()
    await expect(notifications.getByText('Campos obrigatórios')).toBeVisible()
    await expect(page.locator('[role="alert"][aria-atomic="true"]')).toContainText('Campos obrigatórios')

    // Repetido: um cartão só, com contador.
    await submit.click()
    await expect(notifications.getByText('Campos obrigatórios')).toHaveCount(1)
    await expect(notifications.getByText('×2')).toBeVisible()

    // Persistente: o aviso continua depois dos 8 s dos tipos que expiram.
    await page.waitForTimeout(9_000)
    await expect(notifications.getByText('Campos obrigatórios')).toBeVisible()

    // Dispensar por teclado.
    const close = notifications.getByRole('button', { name: 'Fechar notificação' })
    await close.focus()
    await page.keyboard.press('Enter')
    await expect(notifications.getByText('Campos obrigatórios')).toHaveCount(0)
  })
})
