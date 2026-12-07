// Guardrails textuais: este arquivo lê código, SQL, YAML ou JSON como texto e NÃO executa
// código de `src/`. Não conta para a cobertura (ITER-004 AC3, AC6).
// Não importa nada de `src/`, `scripts/` nem `supabase/functions/` em tempo de execução
// (só `node:*` e `typescript` para AST); conferido por guardrails-sem-import.test.ts.
// Tema: exportação da ficha do paciente por `fetch`, com aviso de texto fixo (LAB-FIX-016, AC11).
//
// Limites declarados: a prova é por fonte, não por tela (o clique real fica no E2E do AC15);
// comentários contam como texto nas regras textuais (falha fechado).
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'
import ts from 'typescript'

const webRoot = resolve(import.meta.dirname, '../../..')
const read = (path: string) => readFileSync(resolve(webRoot, path), 'utf8')

const MODULE = 'src/lib/lab/export-download.ts'
const COMPONENT = 'src/components/lab/ExportDownloadLinks.tsx'
const PAGE = 'src/app/lab/pacientes/[petId]/page.tsx'
const ROUTE = 'src/app/api/lab/export/route.ts'

function parse(file: string, source: string) {
  const kind = file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  return ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, kind)
}

function descendants(root: ts.Node): ts.Node[] {
  const out: ts.Node[] = []
  const visit = (node: ts.Node) => {
    out.push(node)
    ts.forEachChild(node, visit)
  }
  ts.forEachChild(root, visit)
  return out
}

/** Diretivas do prólogo (`'use client'`, `'use server'`, `'use strict'`...). */
function directives(sf: ts.SourceFile) {
  const out: string[] = []
  for (const statement of sf.statements) {
    if (!ts.isExpressionStatement(statement) || !ts.isStringLiteral(statement.expression)) break
    out.push(statement.expression.text)
  }
  return out
}

/** Trechos de texto proibidos em qualquer lugar da fonte. */
function forbiddenText(source: string, needles: readonly string[]) {
  return needles.filter((needle) => source.includes(needle)).map((needle) => `contém ${needle}`)
}

const MODULE_FORBIDDEN = ['.message', 'statusText', 'console.', '.json(', '.text('] as const
const COMPONENT_FORBIDDEN = ['console.', '.message', 'statusText', '.json(', '.text(', '.focus(', 'role="alert"'] as const

/** AC11 (a): módulo puro sem import, sem diretiva e sem leitura de texto cru. */
function moduleProblems(source: string): string[] {
  const sf = parse(MODULE, source)
  const problems = forbiddenText(source, MODULE_FORBIDDEN)
  if (directives(sf).length > 0) problems.push('diretiva no módulo puro')
  for (const node of descendants(sf)) {
    if (ts.isImportDeclaration(node) || ts.isImportEqualsDeclaration(node)) problems.push('import no módulo puro')
    if (ts.isExportDeclaration(node) && node.moduleSpecifier) problems.push('reexportação no módulo puro')
    if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) problems.push('import() no módulo puro')
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'require') problems.push('require no módulo puro')
  }
  return problems
}

/** AC11 (b): componente cliente sem catch com variável, sem .catch(, sem texto cru, sem foco e sem disabled. */
function componentProblems(source: string): string[] {
  const sf = parse(COMPONENT, source)
  const problems = forbiddenText(source, COMPONENT_FORBIDDEN)
  if (source.split('\n')[0] !== "'use client'") problems.push("'use client' fora da primeira linha")
  if (!source.includes('new AbortController()')) problems.push('sem AbortController')
  let abortOnUnmount = false
  let busyGuard = false
  let preventDefault = false
  let discardAfterAbort = false
  let releasedInFinally = false
  let anchors = 0
  let anchorsWithAriaDisabled = 0
  for (const node of descendants(sf)) {
    if (ts.isCatchClause(node) && node.variableDeclaration) problems.push('catch com variável')
    if ((ts.isPropertyAccessExpression(node) && node.name.text === 'catch')
      || (ts.isElementAccessExpression(node) && ts.isStringLiteralLike(node.argumentExpression) && node.argumentExpression.text === 'catch')) {
      problems.push('.catch(')
    }
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === 'then') {
      problems.push('.then(')
    }
    if (ts.isJsxAttribute(node) && ts.isIdentifier(node.name) && node.name.text === 'disabled') problems.push('atributo disabled')
    // Desmontar aborta: useEffect cuja limpeza chama .abort().
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'useEffect') {
      const [effect] = node.arguments
      if (effect && (ts.isArrowFunction(effect) || ts.isFunctionExpression(effect))
        && descendants(effect).some((inner) => (ts.isArrowFunction(inner) || ts.isFunctionExpression(inner))
          && inner !== effect && /\.abort\(\)/.test(inner.getText()))) {
        abortOnUnmount = true
      }
    }
    // Um download por vez: retorno antecipado quando já há download (guarda em useRef).
    if (ts.isIfStatement(node) && /^\w+Ref\.current$/.test(node.expression.getText()) && ts.isReturnStatement(node.thenStatement)) {
      busyGuard = true
    }
    if (ts.isCallExpression(node) && node.expression.getText() === 'event.preventDefault') preventDefault = true
    // Resultado que chega depois do aborto é descartado antes de qualquer estado.
    if (ts.isIfStatement(node) && /^\w+\.signal\.aborted$/.test(node.expression.getText()) && ts.isReturnStatement(node.thenStatement)) {
      discardAfterAbort = true
    }
    // O finally libera a guarda e o estado de ocupado (senão a ficha nunca mais baixa).
    if (ts.isTryStatement(node) && node.finallyBlock) {
      const released = node.finallyBlock.getText().replace(/\s+/g, '')
      if (/\w+Ref\.current=false/.test(released) && released.includes('setBusy(false)')) releasedInFinally = true
    }
    if (ts.isJsxOpeningElement(node) && node.tagName.getText() === 'a') {
      anchors += 1
      if (node.attributes.properties.some((attribute) => ts.isJsxAttribute(attribute) && attribute.name.getText() === 'aria-disabled')) {
        anchorsWithAriaDisabled += 1
      }
    }
  }
  if (!discardAfterAbort) problems.push('sem descarte do resultado depois do aborto (if (x.signal.aborted) return)')
  if (!releasedInFinally) problems.push('finally não libera a guarda (xRef.current = false) e setBusy(false)')
  if (anchors !== 2 || anchorsWithAriaDisabled !== 2) problems.push(`links com aria-disabled: ${anchorsWithAriaDisabled} de ${anchors} (esperado 2 de 2)`)
  if (!abortOnUnmount) problems.push('desmontar não aborta (useEffect sem limpeza com .abort())')
  if (!busyGuard) problems.push('sem guarda de um download por vez (if (xRef.current) return)')
  if (!preventDefault) problems.push('sem event.preventDefault()')
  if (!source.includes('useRef')) problems.push('sem useRef')
  return problems
}

/** AC11 (c) e AC13: a ficha continua Server Component. */
function pageProblems(source: string): string[] {
  const sf = parse(PAGE, source)
  return directives(sf).includes('use client') ? ["'use client' na ficha"] : []
}

/** Altera uma cópia da fonte e falha se o trecho não existir (o teste nunca roda sobre fonte igual). */
function mutate(source: string, from: string, to: string) {
  assert.ok(source.includes(from), `trecho não encontrado para a alteração: ${from}`)
  const changed = source.replace(from, to)
  assert.notEqual(changed, source)
  return changed
}

test('LAB-FIX-016 AC11: fontes reais passam nas três regras', () => {
  assert.deepEqual(moduleProblems(read(MODULE)), [])
  assert.deepEqual(componentProblems(read(COMPONENT)), [])
  assert.deepEqual(pageProblems(read(PAGE)), [])
})

test('LAB-FIX-016 AC11 (a): cada alteração do módulo puro é acusada', () => {
  const source = read(MODULE)
  const anchor = 'export function exportDownloadUrl('
  const cases: Array<[string, string]> = [
    ['import', `import { x } from './x'\n${source}`],
    ['import de tipo', `import type { X } from './x'\n${source}`],
    ["'use client'", `'use client'\n${source}`],
    ["'use server'", `'use server'\n${source}`],
    ['.message', mutate(source, anchor, `const m = (e: Error) => e.message\n${anchor}`)],
    ['statusText', mutate(source, anchor, `const s = (r: { statusText: string }) => r.statusText\n${anchor}`)],
    ['console.', mutate(source, anchor, `console.info('x')\n${anchor}`)],
    ['.json(', mutate(source, anchor, `const j = (r: Response) => r.json()\n${anchor}`)],
    ['.text(', mutate(source, anchor, `const t = (r: Response) => r.text()\n${anchor}`)],
    ['import()', mutate(source, anchor, `const d = () => import('./x')\n${anchor}`)],
    ['reexportação', `${source}\nexport { y } from './y'\n`],
  ]
  for (const [label, changed] of cases) {
    assert.ok(moduleProblems(changed).length > 0, `${label}: não acusado`)
  }
})

test('LAB-FIX-016 AC11 (b): cada alteração do componente é acusada', () => {
  const source = read(COMPONENT)
  const anchor = 'event.preventDefault()'
  const cases: Array<[string, string]> = [
    ["'use client' fora da primeira linha", mutate(source, "'use client'\n", "\n'use client'\n")],
    ["sem 'use client'", mutate(source, "'use client'\n", '')],
    ['sem AbortController', source.replaceAll('new AbortController()', 'null as unknown as AbortController')],
    ['catch (e)', mutate(source, anchor, `${anchor}\n    try { void 0 } catch (e) { void e }`)],
    ['catch ({ message })', mutate(source, anchor, `${anchor}\n    try { void 0 } catch ({ name }) { void name }`)],
    ['.catch(', mutate(source, anchor, `${anchor}\n    void Promise.resolve().catch(() => null)`)],
    ["['catch'](", mutate(source, anchor, `${anchor}\n    void Promise.resolve()['catch'](() => null)`)],
    ['.then(', mutate(source, anchor, `${anchor}\n    void Promise.resolve().then(() => null)`)],
    ['console.', mutate(source, anchor, `${anchor}\n    console.info('x')`)],
    ['.message', mutate(source, anchor, `${anchor}\n    void ({ message: '' }).message`)],
    ['statusText', mutate(source, anchor, `${anchor}\n    void ({ statusText: '' }).statusText`)],
    ['.json(', mutate(source, anchor, `${anchor}\n    void ({ json: () => 0 }).json()`)],
    ['.text(', mutate(source, anchor, `${anchor}\n    void ({ text: () => 0 }).text()`)],
    ['.focus(', mutate(source, anchor, `${anchor}\n    event.currentTarget.focus()`)],
    ['role="alert"', mutate(source, 'role="status"', 'role="alert"')],
    ['atributo disabled', mutate(source, 'aria-disabled=', 'disabled={busy} aria-disabled=')],
    ['sem preventDefault', source.replace(anchor, 'void event')],
    ['sem guarda de um download por vez', source.replace(/if \(\w+Ref\.current\) return\n/, '')],
    ['desmontar não aborta', source.replace(/\.abort\(\)/g, '.signal')],
    ['sem descarte depois do aborto', mutate(source, '      if (controller.signal.aborted) return\n', '')],
    ['finally sem liberar a guarda', mutate(source, '        busyRef.current = false\n', '')],
    ['finally sem setBusy(false)', mutate(source, '        setBusy(false)\n', '')],
    ['um link sem aria-disabled', mutate(source, "          href={exportDownloadUrl(petId, 'xlsx')}\n          aria-disabled={busy ? 'true' : undefined}\n", "          href={exportDownloadUrl(petId, 'xlsx')}\n")],
    ['terceiro link', mutate(source, '      </div>\n      <div\n', '        <a href="#">x</a>\n      </div>\n      <div\n')],
  ]
  for (const [label, changed] of cases) {
    assert.notEqual(changed, source, `${label}: alteração não aplicada`)
    assert.ok(componentProblems(changed).length > 0, `${label}: não acusado`)
  }
})

test('LAB-FIX-016 AC11 (c): a ficha com use client é acusada', () => {
  const source = read(PAGE)
  assert.ok(pageProblems(`'use client'\n${source}`).length > 0)
  assert.ok(pageProblems(`"use client";\n${source}`).length > 0)
})

test('LAB-FIX-016 AC5: a rota de exportação continua montando a mesma URL de download (âncora de leitura)', () => {
  // A rota não muda nesta story; o diff vazio é conferido pelo git. Aqui só a âncora de leitura
  // que o componente depende: o nome do arquivo sai de Content-Disposition com filename="...".
  const route = read(ROUTE)
  assert.ok(route.includes('Content-Disposition'))
  assert.ok(route.includes('attachment; filename="'))
})
