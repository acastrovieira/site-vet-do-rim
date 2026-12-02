import { expect, type Page } from '@playwright/test'

export type E2ECredentials = {
  email: string
  password: string
}

export type E2ERole = 'admin' | 'vet' | 'tutor'

export function getE2ECredentials(role?: E2ERole): E2ECredentials | null {
  const prefix = role ? `E2E_${role.toUpperCase()}` : 'E2E_SUPABASE'
  const email = process.env[`${prefix}_EMAIL`]
  const password = process.env[`${prefix}_PASSWORD`]

  if (!email || !password) {
    if (role === 'vet') {
      const fallbackEmail = process.env.E2E_SUPABASE_EMAIL
      const fallbackPassword = process.env.E2E_SUPABASE_PASSWORD
      if (fallbackEmail && fallbackPassword) return { email: fallbackEmail, password: fallbackPassword }
    }
    return null
  }

  return { email, password }
}

export async function loginWithSupabaseCredentials(
  page: Page,
  credentials: E2ECredentials,
  redirectTo = '/lab'
) {
  await page.addInitScript(() => {
    window.localStorage.setItem('vetdorim_cookies_accepted', 'true')
  })
  await page.goto(`/auth/login?redirectTo=${encodeURIComponent(redirectTo)}`)

  await page.getByLabel(/email/i).fill(credentials.email)
  await page.getByLabel(/^Senha$/i).fill(credentials.password)
  await page.getByRole('button', { name: /^Entrar(?: com e-mail)?$/i }).click()
}

export async function expectProtectedArea(page: Page) {
  await expect(page).toHaveURL(/\/(?:lab|portal)(?:[/?#]|$)/)

  if (page.url().includes('/portal')) {
    await expect(page.getByRole('heading', { name: /portal|acesso|lab evolution/i }).first()).toBeVisible()
    return
  }

  await expect(page.getByRole('heading', { name: /bom dia|boa tarde|boa noite|dashboard/i }).first()).toBeVisible()
  await expect(page.getByRole('navigation', { name: /menu principal/i })).toBeVisible()
}

export async function expectLabArea(page: Page) {
  await expect(page).toHaveURL(/\/lab(?:[/?#]|$)/)
  const desktopNavigation = page.getByRole('navigation', { name: /menu principal/i })
  if (await desktopNavigation.isVisible()) return
  await expect(page.getByRole('button', { name: /Abrir menu/i })).toBeVisible()
}

export const PATIENT_LIST_LOAD_ERROR = 'Não foi possível carregar os pacientes'

/**
 * ITER-005 (AC27, nota do @po 0.12): prova que `/lab/pacientes` renderizou a
 * lista (tabela ou estado vazio) e NÃO a tela de erro da consulta. Sem isso, o
 * axe e as asserções de ausência passavam medindo a tela de erro. Enquanto o
 * defeito B1 (embed ambíguo `tutores(nome)`, PGRST201; story própria) não
 * estiver corrigido, esta asserção falha com a mensagem abaixo, de propósito.
 */
export async function expectPatientListLoaded(page: Page) {
  const list = page.getByRole('table', { name: 'Lista de pacientes', exact: true })
  const empty = page.getByText(/^Nenhum paciente (?:cadastrado|encontrado)$/)
  const loadError = page.getByText(PATIENT_LIST_LOAD_ERROR, { exact: true })

  await expect(list.or(empty).or(loadError).first()).toBeVisible()
  await expect(
    loadError,
    `/lab/pacientes mostrou "${PATIENT_LIST_LOAD_ERROR}": a consulta da lista falhou. `
      + 'Defeito B1 (embed ambíguo tutores(nome), PGRST201; story própria, fora da ITER-005). '
      + 'O estado /lab/pacientes do AC27 fica "não verificado" até B1 estar no main.',
  ).toHaveCount(0)
  await expect(list.or(empty).first()).toBeVisible()
  return list
}

export async function expectTutorPortal(page: Page) {
  await expect(page).toHaveURL(/\/portal(?:[/?#]|$)/)
  await expect(page.getByRole('heading', { name: /portal do tutor|ola/i })).toBeVisible()
}
