import { expect, test } from '@playwright/test'

/**
 * ITER-005, Onda 3 (AC16; D14): alternativa textual dos gráficos da planilha
 * laboratorial pública. Grupo `public` de tests/e2e-groups.json.
 *
 * Dados sintéticos gravados nas chaves legadas (o app migra para o formato
 * atual na carga, como em tools-functional.spec.ts). Sem PII.
 */

const PATIENT = {
  id: 'e2e-grafico',
  petName: 'Bidu Gráfico',
  species: 'Canino',
  breed: '',
  sex: 'Macho',
  birthDate: '',
  tutorName: 'Tutor Sintético',
  createdAt: '2026-01-01T00:00:00.000Z',
}

const EXAMS = [
  {
    id: 'e2e-grafico-1',
    patientId: PATIENT.id,
    examDate: '2026-01-10',
    labName: '',
    parameters: [{ name: 'Creatinina', value: '1,2', unit: 'mg/dL', refMin: '0,5', refMax: '1,4' }],
    createdAt: '2026-01-10T00:00:00.000Z',
  },
  {
    id: 'e2e-grafico-2',
    patientId: PATIENT.id,
    examDate: '2026-02-10',
    labName: '',
    parameters: [{ name: 'Creatinina', value: '1,6', unit: 'mg/dL', refMin: '0,5', refMax: '1,4' }],
    createdAt: '2026-02-10T00:00:00.000Z',
  },
]

test.describe('planilha laboratorial: gráficos com alternativa textual (AC16)', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(({ patient, exams }) => {
      localStorage.removeItem('vetdorim_free_state_v2')
      localStorage.setItem('vetdorim_free_patients', JSON.stringify([patient]))
      localStorage.setItem('vetdorim_free_exams', JSON.stringify(exams))
    }, { patient: PATIENT, exams: EXAMS })
  })

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`gráfico nomeado, descrito e com tabela de dados por teclado (${colorScheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme })
      await page.goto('/ferramentas/planilha-laboratorial')

      await page.getByRole('button', { name: `Abrir paciente ${PATIENT.petName}` }).click()
      await page.getByRole('tab', { name: /Gráficos/ }).click()

      // Seletor de parâmetros: grupo nomeado e estado por aria-pressed (T17).
      const selector = page.getByRole('group', { name: 'Parâmetros' })
      const chip = selector.getByRole('button', { name: 'Creatinina' })
      await expect(chip).toHaveAttribute('aria-pressed', 'true')

      // Nome e descrição acessíveis do gráfico: só fatos dos dados.
      const figure = page.getByRole('figure', { name: /Creatinina/ })
      await expect(figure).toBeVisible()
      await expect(figure).toHaveAccessibleDescription(
        '2 valores entre 2026-01-10 e 2026-02-10. Linhas de referência: mínimo 0,5, máximo 1,4.',
      )

      // Tabela recolhível, aberta pelo teclado.
      const summary = figure.locator('summary', { hasText: 'Ver dados do gráfico' })
      await summary.focus()
      await expect(summary).toBeFocused()
      await page.keyboard.press('Enter')
      const table = figure.getByRole('table', { name: 'Creatinina: valores por data' })
      await expect(table).toBeVisible()
      await expect(table.getByRole('columnheader', { name: 'Data' })).toBeVisible()
      await expect(table.getByRole('columnheader', { name: 'Valor (mg/dL)' })).toBeVisible()
      await expect(table.getByRole('row', { name: /2026-01-10\s+1,2/ })).toBeVisible()
      await expect(table.getByRole('row', { name: /2026-02-10\s+1,6/ })).toBeVisible()
      await expect(table.getByRole('rowheader', { name: '2026-02-10' })).toBeVisible()
      await expect(figure.getByText('Referência: mín. 0,5; máx. 1,4')).toBeVisible()

      // Desmarcar o parâmetro pelo teclado tira o gráfico e o estado acompanha.
      await chip.focus()
      await page.keyboard.press('Space')
      await expect(chip).toHaveAttribute('aria-pressed', 'false')
      await expect(page.getByRole('figure', { name: /Creatinina/ })).toHaveCount(0)
      await expect(page.getByText('Selecione ao menos um parâmetro acima.')).toBeVisible()
    })
  }
})
