import { defineConfig, devices, type ReporterDescription } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const port = Number(process.env.PORT ?? 3000)
const host = process.env.PLAYWRIGHT_HOST ?? 'localhost'
const localChromiumChannel = process.env.PLAYWRIGHT_CHANNEL ?? (process.env.CI ? undefined : 'chrome')

// ITER-004 (AC13): os specs de cada grupo vêm da lista única
// `tests/e2e-groups.json` (a mesma que o CI e o check:predeploy usam).
type E2eGroups = { groups: Record<string, { specs: string[] }> }
const e2eGroups = JSON.parse(
  readFileSync(resolve(__dirname, 'tests/e2e-groups.json'), 'utf8'),
) as E2eGroups

function specRegex(groupName: string, only?: string[]) {
  const specs = e2eGroups.groups[groupName]?.specs.filter((spec) => !only || only.includes(spec))
  if (!specs || specs.length === 0) throw new Error(`tests/e2e-groups.json: grupo "${groupName}" vazio ou ausente.`)
  const alternatives = specs.map((spec) => spec.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  return new RegExp(`(^|[\\\\/])(${alternatives.join('|')})$`)
}

const crossBrowserSmoke = specRegex('cross-browser')
const authenticatedLocalExtraction = specRegex('authenticated-local', ['local-extraction-auth.spec.ts'])
const useProductionServer = process.env.PLAYWRIGHT_USE_PRODUCTION_SERVER === '1'
const reuseExistingServer = process.env.PLAYWRIGHT_REUSE_EXISTING_SERVER === '0'
  ? false
  : !process.env.CI

// ITER-004 (AC14): com PLAYWRIGHT_JSON_REPORT, grava também um relatório JSON
// (contagem de executados/pulados para o resumo do job; só títulos de teste).
const jsonReport: ReporterDescription[] = process.env.PLAYWRIGHT_JSON_REPORT
  ? [['json', { outputFile: process.env.PLAYWRIGHT_JSON_REPORT }]]
  : []

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 30_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  retries: process.env.CI ? 2 : 0,
  reporter: [
    ...(process.env.CI ? [['github'], ['html', { open: 'never' }]] as ReporterDescription[] : [['list']] as ReporterDescription[]),
    ...jsonReport,
  ],
  use: {
    baseURL: `http://${host}:${port}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'off',
  },
  webServer: {
    command: useProductionServer
      ? `npm run start -- --hostname ${host} --port ${port}`
      : `npm run dev -- --hostname ${host} --port ${port}`,
    url: `http://${host}:${port}`,
    reuseExistingServer,
    timeout: 120_000,
  },
  projects: [
    {
      name: 'chromium',
      testIgnore: crossBrowserSmoke,
      use: {
        ...devices['Desktop Chrome'],
        ...(localChromiumChannel ? { channel: localChromiumChannel } : {}),
      },
    },
    {
      name: 'chromium-tablet-smoke',
      testMatch: crossBrowserSmoke,
      use: {
        browserName: 'chromium',
        ...(localChromiumChannel ? { channel: localChromiumChannel } : {}),
        viewport: { width: 768, height: 1024 },
        deviceScaleFactor: 1,
        hasTouch: true,
        isMobile: true,
      },
    },
    {
      name: 'firefox-smoke',
      testMatch: crossBrowserSmoke,
      use: {
        ...devices['Desktop Firefox'],
        browserName: 'firefox',
      },
    },
    {
      name: 'webkit-smoke',
      testMatch: crossBrowserSmoke,
      use: {
        ...devices['Desktop Safari'],
        browserName: 'webkit',
      },
    },
    {
      name: 'chromium-mobile-auth',
      testMatch: authenticatedLocalExtraction,
      use: {
        ...devices['Pixel 5'],
        browserName: 'chromium',
        ...(localChromiumChannel ? { channel: localChromiumChannel } : {}),
      },
    },
    {
      name: 'chromium-tablet-auth',
      testMatch: authenticatedLocalExtraction,
      use: {
        browserName: 'chromium',
        ...(localChromiumChannel ? { channel: localChromiumChannel } : {}),
        viewport: { width: 768, height: 1024 },
        deviceScaleFactor: 1,
        hasTouch: true,
        isMobile: true,
      },
    },
    {
      name: 'webkit-auth',
      testMatch: authenticatedLocalExtraction,
      use: {
        ...devices['Desktop Safari'],
        browserName: 'webkit',
      },
    },
  ],
})
