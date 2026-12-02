import { expect, type Page } from '@playwright/test'

/**
 * ITER-005 (AC26, AC28): paciente e exames sintéticos da planilha laboratorial
 * pública criados **pela interface** (não por localStorage). Sem PII.
 */

export const FREE_LAB_PATIENT = 'Paciente Sintético'

export async function addFreeExam(page: Page, date: string, value: string) {
  await page.getByRole('button', { name: /Adicionar Exame/i }).first().click()
  const dialog = page.getByRole('dialog', { name: /exame/i })
  await expect(dialog).toBeVisible()
  await dialog.locator('#free-exam-date').fill(date)
  await dialog.getByLabel('Parâmetro 1', { exact: true }).fill('Creatinina')
  await dialog.getByLabel(/^Valor do parâmetro/).first().fill(value)
  await dialog.getByLabel(/^Unidade do parâmetro/).first().fill('mg/dL')
  await dialog.getByLabel(/^Referência mínima do parâmetro/).first().fill('0,5')
  await dialog.getByLabel(/^Referência máxima do parâmetro/).first().fill('1,4')
  await dialog.getByRole('button', { name: /Salvar Exame/i }).click()
  await expect(dialog).toBeHidden()
}

/** Paciente e 2 exames sintéticos criados pela interface (não por localStorage). */
export async function createFreePatientWithExams(page: Page) {
  await page.getByRole('button', { name: /Cadastrar Primeiro Paciente|Novo Paciente/i }).first().click()
  await page.getByLabel('Nome do Pet *', { exact: true }).fill(FREE_LAB_PATIENT)
  await page.getByLabel('Nome do Tutor *', { exact: true }).fill('Tutor Sintético')
  await page.getByRole('button', { name: /Salvar Paciente/i }).click()
  await expect(page.getByRole('heading', { name: FREE_LAB_PATIENT, exact: true })).toBeVisible()
  await addFreeExam(page, '2026-01-10', '1,2')
  await addFreeExam(page, '2026-02-10', '1,6')
}
