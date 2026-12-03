// ITER-006 (AC6): prova do fluxo "Exportar PDF" da planilha laboratorial gratuita.
// Escrito ANTES da troca do import do `jspdf` (estático → `await import(...)`) e verde
// nos dois estados: cria paciente e exame pela interface e espera o evento `download`.
//
// Sem PII: dados sintéticos (`Rex E2E`, `Tutor E2E`) e valores fixos; nada é enviado
// à rede (a planilha gratuita grava só no navegador).
import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { createFreeExam, createFreePatient } from './a11y-scenarios'

test.describe('planilha laboratorial: exportar PDF', () => {
  test('gera e baixa o PDF da tabela evolutiva', async ({ page }) => {
    await page.route(/example\.supabase\.co/, (route) => route.abort())
    await page.addInitScript(() => {
      localStorage.setItem('vetdorim_analytics_consent', 'declined')
    })

    const response = await page.goto('/ferramentas/planilha-laboratorial')
    expect(response?.status() ?? 0).toBeLessThan(400)
    await expect(page.locator('h1').first()).toBeVisible()

    await createFreePatient(page)
    await createFreeExam(page, '2025-01-10', '45')
    await createFreeExam(page, '2025-02-10', '60')

    const exportButton = page.getByRole('button', { name: /Exportar PDF/i })
    await expect(exportButton).toBeVisible()

    const downloadPromise = page.waitForEvent('download')
    await exportButton.click()
    const download = await downloadPromise

    expect(download.suggestedFilename()).toMatch(/^VetDoRim_Rex_E2E_\d{4}-\d{2}-\d{2}\.pdf$/)
    const filePath = await download.path()
    const bytes = await readFile(filePath)
    expect(bytes.subarray(0, 5).toString('latin1')).toBe('%PDF-')
    expect(bytes.length).toBeGreaterThan(1_000)

    await expect(page.getByText('Não foi possível gerar o PDF neste navegador.', { exact: false })).toHaveCount(0)
  })
})
