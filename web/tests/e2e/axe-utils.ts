import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import AxeBuilder from '@axe-core/playwright'
import { expect, type Page, type TestInfo } from '@playwright/test'

/**
 * ITER-005 (AC26, AC27; D8): varredura do axe nos E2E de acessibilidade.
 *
 * - Pacote: `@axe-core/playwright` (versão exata em package.json). O axe é
 *   injetado pelo Playwright por avaliação no contexto da página (protocolo do
 *   navegador), sem `<script>` no DOM: funciona sob a CSP com nonce de `/auth/**`
 *   e da área logada sem `bypassCSP` e sem afrouxar a CSP (conferido em
 *   `/auth/login`; o teste "CSP ativa" do spec público prova que a CSP continua
 *   barrando script inline sem nonce na mesma página em que o axe roda).
 * - Tags: WCAG 2.0 A/AA e 2.1 A/AA. Nada de `disableRules`.
 * - Exceções: só por regra + página (+ tema opcional) em `axe-exceptions.json`,
 *   com motivo e dono. Exceção que não casa com nenhuma violação real faz o teste
 *   falhar (não pode ficar esquecida).
 * - O relatório lista regra, impacto, seletor e o resumo do axe; **nunca** o HTML
 *   do nó nem conteúdo digitado.
 */

export const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] as const

export type ColorScheme = 'light' | 'dark'

type AxeException = {
  rule: string
  page: string
  theme?: ColorScheme
  reason: string
  owner: string
  story: string
}

type ExceptionsFile = { $comment?: string; exceptions: AxeException[] }

const exceptionsFile = JSON.parse(
  readFileSync(resolve(__dirname, 'axe-exceptions.json'), 'utf8'),
) as ExceptionsFile

export function loadAxeExceptions(): AxeException[] {
  if (!Array.isArray(exceptionsFile.exceptions)) throw new Error('axe-exceptions.json: "exceptions" precisa ser uma lista')
  for (const entry of exceptionsFile.exceptions) {
    for (const key of ['rule', 'page', 'reason', 'owner', 'story'] as const) {
      if (typeof entry[key] !== 'string' || entry[key].trim() === '') {
        throw new Error(`axe-exceptions.json: entrada sem "${key}" (${JSON.stringify(entry)})`)
      }
    }
    if (entry.rule === '*' || entry.page === '*') throw new Error('axe-exceptions.json: exceção global é proibida (AC26)')
  }
  return exceptionsFile.exceptions
}

export type AxeFinding = {
  rule: string
  impact: string
  targets: string[]
  summary: string
}

function sanitizeSummary(summary: string | undefined): string {
  // O resumo do axe descreve a falha (cores, razão, atributo); corta para não
  // virar despejo de conteúdo. Não inclui `node.html`.
  return (summary ?? '').replace(/\s+/g, ' ').trim().slice(0, 240)
}

/**
 * Roda o axe na página atual e falha com a lista de violações (fora das
 * exceções versionadas). `pageId` é o identificador estável do estado (ex.:
 * `/ferramentas/estadiamento-iris#resultado-estagio-3`).
 */
export async function expectNoAxeViolations(
  page: Page,
  testInfo: TestInfo,
  pageId: string,
  theme: ColorScheme,
) {
  const results = await new AxeBuilder({ page }).withTags([...AXE_TAGS]).analyze()

  const exceptions = loadAxeExceptions().filter(
    (entry) => entry.page === pageId && (!entry.theme || entry.theme === theme),
  )
  const usedExceptions = new Set<AxeException>()

  const findings: AxeFinding[] = []
  for (const violation of results.violations) {
    const exception = exceptions.find((entry) => entry.rule === violation.id)
    if (exception) {
      usedExceptions.add(exception)
      continue
    }
    for (const node of violation.nodes) {
      findings.push({
        rule: violation.id,
        impact: node.impact ?? violation.impact ?? 'unknown',
        targets: node.target.map((target) => String(target)),
        summary: sanitizeSummary(node.failureSummary),
      })
    }
  }

  const incomplete = results.incomplete.map((item) => ({
    rule: item.id,
    nodes: item.nodes.length,
    targets: item.nodes.slice(0, 5).map((node) => node.target.map(String).join(' ')),
  }))

  const slug = pageId.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'raiz'
  await testInfo.attach(`axe-${theme}-${slug}.json`, {
    contentType: 'application/json',
    body: JSON.stringify({
      page: pageId,
      theme,
      engine: results.testEngine.version,
      tags: AXE_TAGS,
      violations: findings,
      excepted: [...usedExceptions].map(({ rule, reason }) => ({ rule, reason })),
      incomplete,
      passes: results.passes.map((item) => item.id),
    }, null, 2),
  })
  if (incomplete.length > 0) {
    testInfo.annotations.push({
      type: 'axe-incomplete',
      description: incomplete.map((item) => `${item.rule} (${item.nodes})`).join(', '),
    })
  }

  const unusedExceptions = exceptions.filter((entry) => !usedExceptions.has(entry))
  expect(
    unusedExceptions.map(({ rule, page: exceptionPage, theme: exceptionTheme }) => `${rule} @ ${exceptionPage}${exceptionTheme ? ` (${exceptionTheme})` : ''}`),
    'exceções do axe sem violação correspondente: remova de axe-exceptions.json',
  ).toEqual([])

  const report = findings
    .map((item) => `- [${item.impact}] ${item.rule} :: ${item.targets.join(' ')} :: ${item.summary}`)
    .join('\n')
  // `expect.soft`: num teste com vários estados (área logada), todos são
  // varridos e relatados; o teste falha no fim se algum tiver violação.
  expect.soft(findings, `axe (${pageId}, tema ${theme}): ${findings.length} violação(ões)\n${report}`).toEqual([])
}

/** Tema pelo `prefers-color-scheme` (o tema padrão do site é `system`). */
export async function emulateColorScheme(page: Page, theme: ColorScheme) {
  await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
}

/** Espera o tema do documento acompanhar a preferência emulada. */
export async function expectDocumentTheme(page: Page, theme: ColorScheme) {
  if (theme === 'dark') await expect(page.locator('html')).toHaveClass(/(^|\s)dark(\s|$)/)
  else await expect(page.locator('html')).not.toHaveClass(/(^|\s)dark(\s|$)/)
}
