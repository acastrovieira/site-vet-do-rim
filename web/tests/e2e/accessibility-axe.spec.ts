// ITER-005 (AC22): axe definitivo do grupo `public`. Roda as tags WCAG 2.0/2.1 A e AA
// (`wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`) em cada rota e estado de
// `a11y-scenarios.ts` (plano docs/qa/plano-axe-ITER-005.md §2, atualizado para a tela
// única de IRIS), nos temas claro e escuro, e FALHA com qualquer violação.
//
// Nenhuma regra é desligada. Exceção só pela lista versionada `a11y-exceptions.json`
// (regra × rota × estado × tema × seletor, aprovada pelo @qa; plano §3.3). A lista está
// vazia; uma exceção que não casa com nenhuma violação também reprova (exceção velha).
//
// "Incomplete" (plano §4) não reprova: a contagem por motivo vai anexada ao teste.
// O contraste de texto em gradiente é coberto pelo teste calculado do AC6.
//
// Sem PII: o relatório guarda só regra, impacto, contagem, seletor CSS e cores/razão.
// Com A11Y_REPORT_OUT=<dir>, grava um JSON por estado × tema (substitui o antigo spec de
// medição da linha de base, `accessibility-axe-baseline.spec.ts`, removido na Onda 5).
import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import {
  A11Y_SCENARIOS,
  THEMES,
  WCAG_TAGS,
  incompleteByReason,
  openA11yScenario,
  summarizeAxe,
} from './a11y-scenarios'

type A11yException = {
  rule: string
  route: string
  state: string
  theme: 'light' | 'dark' | 'both'
  selector: string
  reason: string
  evidence: string
  owner: string
  approvedBy: string
  approvedOn: string
  expires: string
}

const exceptions = (
  JSON.parse(readFileSync(resolve(__dirname, 'a11y-exceptions.json'), 'utf8')) as { exceptions: A11yException[] }
).exceptions

test.describe('axe WCAG 2.x A/AA: zero violações nas rotas públicas', () => {
  for (const theme of THEMES) {
    for (const scenario of A11Y_SCENARIOS) {
      test(`${scenario.id} [${theme}]`, async ({ page }, testInfo) => {
        test.setTimeout(60_000)
        await openA11yScenario(page, theme, scenario)

        const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()
        const violations = summarizeAxe(results.violations, 1_000)
        const incomplete = summarizeAxe(results.incomplete)

        const applicable = exceptions.filter(
          (item) => item.state === scenario.id && item.route === scenario.route && (item.theme === 'both' || item.theme === theme),
        )
        const isExcepted = (rule: string, target: string) =>
          applicable.some((item) => item.rule === rule && item.selector === target)
        const remaining = violations
          .map((rule) => ({ ...rule, targets: rule.targets.filter((node) => !isExcepted(rule.id, node.target)) }))
          .filter((rule) => rule.targets.length > 0)
        const unusedExceptions = applicable.filter(
          (item) => !violations.some((rule) => rule.id === item.rule && rule.targets.some((node) => node.target === item.selector)),
        )

        const record = {
          scenario: scenario.id,
          route: scenario.route,
          theme,
          axeVersion: results.testEngine.version,
          violations,
          incompleteByReason: incompleteByReason(incomplete),
          incomplete,
        }
        await testInfo.attach('axe-summary', { body: JSON.stringify(record, null, 2), contentType: 'application/json' })
        const outDir = process.env.A11Y_REPORT_OUT
        if (outDir) {
          mkdirSync(outDir, { recursive: true })
          writeFileSync(join(outDir, `${scenario.id}.${theme}.json`), JSON.stringify(record, null, 2))
        }

        const readable = remaining.flatMap((rule) =>
          rule.targets.map(
            (node) =>
              `${rule.id} (${rule.impact}) ${node.target}${node.ratio ? ` ${node.fg} sobre ${node.bg} = ${node.ratio}:1` : ''}`,
          ),
        )
        expect(readable, `violações do axe em ${scenario.route} [${scenario.id}, ${theme}]`).toEqual([])
        expect(unusedExceptions.map((item) => `${item.rule} ${item.selector}`), 'exceções sem violação correspondente').toEqual([])
      })
    }
  }
})
