// Guardrails textuais: este arquivo lê código, SQL, YAML ou JSON como texto e NÃO executa
// código de `src/`. Não conta para a cobertura (ITER-004 AC3, AC6).
// Não importa nada de `src/`, `scripts/` nem `supabase/functions/` em tempo de execução
// (só `node:*` e `typescript` para AST); conferido por guardrails-sem-import.test.ts.
// Tema: mensagens de erro da revisão local (leitura do PDF e salvamento), por AST (REL-FIX-023).
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'
import ts from 'typescript'

const webRoot = resolve(import.meta.dirname, '../../..')
const read = (path: string) => readFileSync(resolve(webRoot, path), 'utf8')

const COMPONENT = 'src/components/lab/LocalExtractionReview.tsx'
const EXTRACTOR = 'src/lib/lab/local-extraction/pdf-extractor.client.ts'
const ERROR_MODULE = 'src/lib/lab/local-extraction/pdf-extraction-error.ts'
const LAUDOS_PAGE = 'src/app/lab/pacientes/[petId]/laudos/page.tsx'

// ---------------------------------------------------------------------------
// Utilitários de AST (o verificador vive aqui e recebe o texto da fonte, para
// ser exercitado contra o fonte real e contra fontes alteradas, AC9).
// ---------------------------------------------------------------------------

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

/** Texto do nó sem espaços nem quebras de linha (quebra de linha não burla a comparação). */
const flat = (node: ts.Node) => node.getText().replace(/\s+/g, '')

function functionsNamed(root: ts.Node, name: string) {
  return descendants(root).filter(
    (node): node is ts.FunctionDeclaration => ts.isFunctionDeclaration(node) && node.name?.text === name,
  )
}

function callsTo(nodes: ts.Node[], name: string) {
  return nodes.filter(
    (node): node is ts.CallExpression =>
      ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === name,
  )
}

function memberName(expression: ts.Expression) {
  if (ts.isPropertyAccessExpression(expression)) return expression.name.text
  if (ts.isElementAccessExpression(expression) && ts.isStringLiteralLike(expression.argumentExpression)) {
    return expression.argumentExpression.text
  }
  return null
}

function methodCalls(nodes: ts.Node[], name: string) {
  return nodes.filter(
    (node): node is ts.CallExpression => ts.isCallExpression(node) && memberName(node.expression) === name,
  )
}

function receiverOf(call: ts.CallExpression) {
  const callee = call.expression
  return ts.isPropertyAccessExpression(callee) || ts.isElementAccessExpression(callee) ? callee.expression : null
}

/** Acesso a `message` como propriedade (`x.message`, `x?.message`, `x['message']`) ou por desestruturação. */
function messageReads(nodes: ts.Node[]) {
  return nodes.filter((node) => {
    if (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) return memberName(node) === 'message'
    if (ts.isBindingElement(node)) {
      const key = node.propertyName ?? node.name
      return (ts.isIdentifier(key) || ts.isStringLiteralLike(key)) && key.text === 'message'
    }
    return false
  })
}

function bindingNames(name: ts.BindingName): string[] {
  if (ts.isIdentifier(name)) return [name.text]
  return name.elements.flatMap((element) => (ts.isBindingElement(element) ? bindingNames(element.name) : []))
}

function newExpressionsOf(nodes: ts.Node[], className: string) {
  return nodes.filter(
    (node): node is ts.NewExpression =>
      ts.isNewExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === className,
  )
}

function instanceofChecks(nodes: ts.Node[], className: string) {
  return nodes.filter(
    (node) =>
      ts.isBinaryExpression(node)
      && node.operatorToken.kind === ts.SyntaxKind.InstanceOfKeyword
      && ts.isIdentifier(node.right)
      && node.right.text === className,
  )
}

function namedImports(sf: ts.SourceFile, moduleName: string) {
  const names: Array<{ imported: string; local: string; typeOnly: boolean }> = []
  for (const statement of sf.statements) {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) continue
    if (statement.moduleSpecifier.text !== moduleName) continue
    const bindings = statement.importClause?.namedBindings
    if (!bindings || !ts.isNamedImports(bindings)) continue
    for (const element of bindings.elements) {
      names.push({
        imported: (element.propertyName ?? element.name).text,
        local: element.name.text,
        typeOnly: statement.importClause?.isTypeOnly === true || element.isTypeOnly,
      })
    }
  }
  return names
}

/** Nomes declarados no arquivo (função, classe, variável, parâmetro não conta). */
function declaredNames(sf: ts.SourceFile) {
  const names: string[] = []
  for (const node of descendants(sf)) {
    if ((ts.isFunctionDeclaration(node) || ts.isClassDeclaration(node)) && node.name) names.push(node.name.text)
    if (ts.isVariableDeclaration(node)) names.push(...bindingNames(node.name))
  }
  return names
}

function stringLiterals(nodes: ts.Node[]) {
  return nodes.filter((node): node is ts.StringLiteralLike => ts.isStringLiteralLike(node)).map((node) => node.text)
}

// ---------------------------------------------------------------------------
// AC8 — `saveReviewedResults` (reforço do AC9 da REL-FIX-019, TEST-RF19-01)
// ---------------------------------------------------------------------------

function saveProblems(source: string): string[] {
  const sf = parse('LocalExtractionReview.tsx', source)
  const functions = functionsNamed(sf, 'saveReviewedResults')
  if (functions.length !== 1 || !functions[0].body) return ['(0) saveReviewedResults não encontrada ou duplicada']
  const nodes = descendants(functions[0].body)
  const problems: string[] = []

  // (a) exatamente uma classe controlada, com a mensagem montada pela função testada.
  const controlled = newExpressionsOf(nodes, 'LocalSaveResponseError')
  if (controlled.length !== 1) problems.push(`(a) ${controlled.length} new LocalSaveResponseError, esperado 1`)
  for (const node of controlled) {
    const args = node.arguments ?? []
    if (args.length !== 1 || flat(args[0]) !== 'localSaveResponseMessage(body)') {
      problems.push(`(a) argumento de LocalSaveResponseError: ${args.map(flat).join(',')}`)
    }
  }
  if (newExpressionsOf(nodes, 'Error').length > 0) problems.push('(a) new Error( em saveReviewedResults')

  // (b) nenhum acesso a `message`, de nenhum identificador.
  for (const node of messageReads(nodes)) problems.push(`(b) acesso a message: ${flat(node)}`)

  // (c) uma só `.catch(`, a de hoje; nenhuma `.then(`; um só `catch`.
  const catchCalls = methodCalls(nodes, 'catch')
  if (catchCalls.length !== 1) problems.push(`(c) ${catchCalls.length} chamadas .catch(, esperado 1`)
  for (const call of catchCalls) {
    const receiver = receiverOf(call)
    const [callback] = call.arguments
    const ok = receiver !== null
      && flat(receiver) === 'sent.json()'
      && call.arguments.length === 1
      && ts.isArrowFunction(callback)
      && callback.parameters.length === 0
      && callback.body.kind === ts.SyntaxKind.NullKeyword
    if (!ok) problems.push(`(c) .catch( fora da forma sent.json().catch(() => null): ${flat(call)}`)
  }
  if (methodCalls(nodes, 'then').length > 0) problems.push('(c) .then( em saveReviewedResults')
  const clauses = nodes.filter(ts.isCatchClause)
  if (clauses.length !== 1) problems.push(`(c) ${clauses.length} blocos catch, esperado 1`)

  // (d) nada converte em texto o parâmetro de um `catch` ou de um callback de `.catch(`.
  const errorNames = new Set<string>()
  for (const clause of clauses) {
    if (clause.variableDeclaration) bindingNames(clause.variableDeclaration.name).forEach((n) => errorNames.add(n))
  }
  for (const call of catchCalls) {
    for (const argument of call.arguments) {
      if (ts.isArrowFunction(argument) || ts.isFunctionExpression(argument)) {
        for (const parameter of argument.parameters) bindingNames(parameter.name).forEach((n) => errorNames.add(n))
      }
    }
  }
  const stringifiers = nodes.filter((node) => {
    if (ts.isTemplateExpression(node) || ts.isTaggedTemplateExpression(node)) return true
    if (!ts.isCallExpression(node)) return false
    const callee = node.expression
    return (ts.isIdentifier(callee) && callee.text === 'String')
      || ['toString', 'toLocaleString'].includes(memberName(callee) ?? '')
      || flat(callee) === 'JSON.stringify'
  })
  for (const node of stringifiers) {
    const touchesError = descendants(node).some((inner) => ts.isIdentifier(inner) && errorNames.has(inner.text))
    if (touchesError) problems.push(`(d) motivo do erro convertido em texto: ${flat(node)}`)
  }

  // (e) e (f) o catch: um setError por nó de chamada, e `reason` só como argumento dele.
  if (clauses.length === 1) {
    const [clause] = clauses
    const parameter = clause.variableDeclaration?.name
    if (!parameter || !ts.isIdentifier(parameter) || parameter.text !== 'reason') {
      problems.push('(e) catch sem o parâmetro reason')
    }
    const inside = descendants(clause.block)
    const setErrors = callsTo(inside, 'setError')
    if (setErrors.length !== 1) problems.push(`(e) ${setErrors.length} setError( no catch, esperado 1`)
    const argument = setErrors.length === 1 && setErrors[0].arguments.length === 1 ? setErrors[0].arguments[0] : null
    if (!argument || flat(argument) !== 'localSaveFailureMessage(reason)') {
      problems.push(`(e) argumento de setError no catch: ${setErrors.map((call) => call.arguments.map(flat).join(',')).join(' | ')}`)
    }
    const references = inside.filter((node) => ts.isIdentifier(node) && node.text === 'reason')
    const allowed = argument && ts.isCallExpression(argument) ? argument.arguments[0] : null
    if (references.length !== 1 || references[0] !== allowed) {
      problems.push(`(e) ${references.length} usos de reason no catch, esperado só localSaveFailureMessage(reason)`)
    }
    const phases = callsTo(inside, 'setPhase').map((call) => call.arguments.map(flat).join(','))
    if (phases.length !== 1 || phases[0] !== "'review'") problems.push(`(f) setPhase no catch: ${phases.join(' | ')}`)
    for (const node of inside) {
      if (ts.isIdentifier(node) && ['setDraft', 'setConfirmed'].includes(node.text)) problems.push(`(f) ${node.text} no catch`)
      if (ts.isPropertyAccessExpression(node) && flat(node) === 'submitter.reset') problems.push('(f) submitter.reset no catch')
    }
  }

  // (a) do AC9 antigo: função, classe e montagem vêm do módulo puro testado.
  const fromLocalReview = namedImports(sf, '@/lib/lab/local-extraction/local-review').map((name) => name.imported)
  for (const name of ['localSaveFailureMessage', 'LocalSaveResponseError', 'localSaveResponseMessage']) {
    if (!fromLocalReview.includes(name)) problems.push(`(a) ${name} não importado de local-review`)
  }
  return problems
}

// ---------------------------------------------------------------------------
// AC6 — `extract()` e a promessa do texto fixo
// ---------------------------------------------------------------------------

const UNKNOWN_TEXT = 'Não foi possível ler este PDF neste aparelho. Tente de novo ou lance o exame manualmente, mais abaixo nesta página.'

function extractProblems(source: string): string[] {
  const sf = parse('LocalExtractionReview.tsx', source)
  const problems: string[] = []

  // (a) a função vem do módulo puro; nada com o mesmo nome declarado ou importado de outro lugar.
  const fromModule = namedImports(sf, '@/lib/lab/local-extraction/pdf-extraction-error')
  if (!fromModule.some((name) => name.imported === 'pdfExtractionFailure' && name.local === 'pdfExtractionFailure' && !name.typeOnly)) {
    problems.push('(a) pdfExtractionFailure não importada de pdf-extraction-error')
  }
  const allImports = sf.statements.filter(ts.isImportDeclaration).flatMap((statement) =>
    namedImports(sf, (statement.moduleSpecifier as ts.StringLiteral).text).map((name) => ({ ...name, from: (statement.moduleSpecifier as ts.StringLiteral).text })))
  for (const name of ['pdfExtractionFailure', 'PdfExtractionError']) {
    if (declaredNames(sf).includes(name)) problems.push(`(a) ${name} declarada no componente`)
    for (const entry of allImports.filter((item) => item.local === name && item.from !== '@/lib/lab/local-extraction/pdf-extraction-error')) {
      problems.push(`(a) ${name} importada de ${entry.from}`)
    }
  }

  // (f) os textos antigos não vivem mais no componente.
  for (const text of ['Não foi possível ler o PDF localmente', 'Extração cancelada', UNKNOWN_TEXT]) {
    if (source.includes(text)) problems.push(`(f) texto no componente: ${text}`)
  }

  const functions = functionsNamed(sf, 'extract')
  if (functions.length !== 1 || !functions[0].body) return [...problems, '(0) extract() não encontrada ou duplicada']
  const nodes = descendants(functions[0].body)
  const clauses = nodes.filter(ts.isCatchClause)
  if (clauses.length !== 1) return [...problems, `(0) ${clauses.length} blocos catch em extract(), esperado 1`]
  const [clause] = clauses
  const parameter = clause.variableDeclaration?.name
  if (!parameter || !ts.isIdentifier(parameter) || parameter.text !== 'reason') problems.push('(0) catch de extract() sem o parâmetro reason')

  // (c) e (d) em toda a extract().
  for (const node of messageReads(nodes)) {
    const isTheDestructuredResult = ts.isBindingElement(node)
      && ts.isVariableDeclaration(node.parent.parent)
      && node.parent.parent.initializer !== undefined
      && flat(node.parent.parent.initializer) === 'pdfExtractionFailure(reason)'
    if (!isTheDestructuredResult) problems.push(`(c) acesso a message em extract(): ${flat(node)}`)
  }
  if (instanceofChecks(nodes, 'Error').length > 0) problems.push('(d) reason instanceof Error em extract()')

  const statements = clause.block.statements
  const branch = statements.length === 1 && ts.isIfStatement(statements[0]) ? statements[0] : null
  if (!branch || flat(branch.expression) !== 'photoImage') {
    return [...problems, '(b) catch de extract() fora da forma if (photoImage) { foto } else { PDF }']
  }
  const photo = branch.thenStatement
  const pdf = branch.elseStatement
  if (!pdf || !ts.isBlock(pdf)) return [...problems, '(g) ramo do PDF não é um else simples (segunda regra?)']

  // (e) ramo da foto segue como hoje.
  const photoNodes = descendants(photo)
  const photoErrors = callsTo(photoNodes, 'setError').map((call) => call.arguments.map(flat).join(','))
  if (photoErrors.join(' | ') !== 'photoErrorMessage(reason)') problems.push(`(e) setError na foto: ${photoErrors.join(' | ')}`)
  const photoPhases = callsTo(photoNodes, 'setPhase').map((call) => call.arguments.map(flat).join(','))
  if (photoPhases.join(' | ') !== "aborted?'idle':'error'") problems.push(`(e) setPhase na foto: ${photoPhases.join(' | ')}`)

  // (b) e (g) ramo do PDF: uma declaração, uma fase decidida por `cancelled`, um setError.
  const pdfNodes = descendants(pdf)
  const declarations = pdfNodes.filter(ts.isVariableDeclaration)
  const expectedDeclaration = '{cancelled,message}=pdfExtractionFailure(reason)'
  if (declarations.length !== 1 || flat(declarations[0]) !== expectedDeclaration) {
    problems.push(`(b) declaração no ramo do PDF: ${declarations.map(flat).join(' | ')}`)
  }
  const pdfErrors = callsTo(pdfNodes, 'setError').map((call) => call.arguments.map(flat).join(','))
  if (pdfErrors.join(' | ') !== 'message') problems.push(`(b) setError no ramo do PDF: ${pdfErrors.join(' | ')}`)
  const pdfPhases = callsTo(pdfNodes, 'setPhase').map((call) => call.arguments.map(flat).join(','))
  if (pdfPhases.join(' | ') !== "cancelled?'idle':'error'") problems.push(`(g) setPhase no ramo do PDF: ${pdfPhases.join(' | ')}`)
  const pdfReasons = pdfNodes.filter((node) => ts.isIdentifier(node) && node.text === 'reason')
  if (pdfReasons.length !== 1) problems.push(`(b) ${pdfReasons.length} usos de reason no ramo do PDF, esperado 1`)
  if (callsTo(nodes, 'pdfExtractionFailure').length !== 1) problems.push('(b) pdfExtractionFailure chamada mais de uma vez em extract()')

  // (g) nenhuma segunda regra de cancelamento fora do ramo da foto.
  const photoSet = new Set(photoNodes.concat(photo))
  const outsidePhoto = nodes.filter((node) => !photoSet.has(node))
  if (instanceofChecks(outsidePhoto, 'DOMException').length > 0) problems.push('(g) instanceof DOMException fora do ramo da foto')
  if (stringLiterals(outsidePhoto).some((text) => text.includes('AbortError'))) problems.push("(g) 'AbortError' fora do ramo da foto")

  return problems
}

/** AC6 (h): a promessa "Tente de novo ou lance o exame manualmente, mais abaixo nesta página". */
function promiseProblems(componentSource: string, pageSource: string): string[] {
  const problems: string[] = []
  const page = parse('page.tsx', pageSource)
  const tags = descendants(page)
    .filter((node): node is ts.JsxSelfClosingElement | ts.JsxOpeningElement => ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node))
    .map((node) => ({ name: node.tagName.getText(), position: node.getStart() }))
  const uploader = tags.filter((tag) => tag.name === 'LaudoUploader')
  const manual = tags.filter((tag) => tag.name === 'ManualExamForm')
  if (uploader.length !== 1 || manual.length !== 1) problems.push(`(h) ${uploader.length} LaudoUploader e ${manual.length} ManualExamForm na página, esperado 1 e 1`)
  else if (!(uploader[0].position < manual[0].position)) problems.push('(h) ManualExamForm não está depois de LaudoUploader')

  const component = parse('LocalExtractionReview.tsx', componentSource)
  const labels = descendants(component).filter((node) => ts.isJsxText(node) && node.text.includes('Extrair parâmetros gratuitamente'))
  if (labels.length !== 1) return [...problems, `(h) ${labels.length} botões "Extrair parâmetros gratuitamente", esperado 1`]
  let guard: ts.Node | undefined = labels[0].parent
  while (guard && !(ts.isBinaryExpression(guard) && guard.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken)) {
    guard = guard.parent
  }
  const condition = guard && ts.isBinaryExpression(guard) ? flat(guard.left) : ''
  if (condition !== "(phase==='idle'||phase==='error')") problems.push(`(h) condição do botão de extração: ${condition}`)
  return problems
}

// ---------------------------------------------------------------------------
// AC5 — o extrator só lança a classe, com código literal e as condições de hoje
// ---------------------------------------------------------------------------

// Ordem e condições de `pdf-extractor.client.ts` em 1c67568 (:53, :54, :66, :86, :109, :132).
const EXPECTED_THROWS: ReadonlyArray<[string, string]> = [
  ['PDF_NOT_PDF', "file.type!=='application/pdf'"],
  ['PDF_TOO_LARGE', 'file.size<=0||file.size>MAX_PDF_BYTES'],
  ['PDF_INVALID_SIGNATURE', '!isPdfSignature'],
  ['PDF_PAGE_COUNT', 'pdf.numPages<1||pdf.numPages>PDF_MAX_PAGES'],
  ['PDF_SCANNED_TOO_MANY_PAGES', 'pdf.numPages>PDF_MAX_OCR_PAGES'],
  ['PDF_OCR_CANVAS_UNAVAILABLE', '!context'],
]

function enclosingIfCondition(node: ts.Node) {
  let child: ts.Node = node
  let current: ts.Node | undefined = node.parent
  while (current && !ts.isFunctionLike(current)) {
    if (ts.isIfStatement(current) && current.thenStatement === child) return flat(current.expression)
    child = current
    current = current.parent
  }
  return null
}

function extractorProblems(source: string): string[] {
  const sf = parse('pdf-extractor.client.ts', source)
  const nodes = descendants(sf)
  const problems: string[] = []

  if (functionsNamed(sf, 'extractLocalDraftFromPdf').length !== 1) problems.push('(0) extractLocalDraftFromPdf não encontrada')

  const thrown = newExpressionsOf(nodes, 'PdfExtractionError')
  const codes = thrown.map((node) => {
    const args = node.arguments ?? []
    return args.length === 1 && ts.isStringLiteral(args[0]) ? args[0].text : `<não literal: ${args.map(flat).join(',')}>`
  })
  const expectedCodes = EXPECTED_THROWS.map(([code]) => code)
  if (codes.join(',') !== expectedCodes.join(',')) problems.push(`(a) códigos lançados: ${codes.join(',')}`)
  thrown.forEach((node, index) => {
    if (!ts.isThrowStatement(node.parent)) problems.push(`(a) new PdfExtractionError fora de throw: ${flat(node)}`)
    const expected = EXPECTED_THROWS[index]?.[1]
    const condition = enclosingIfCondition(node)
    if (condition !== expected) problems.push(`(b) condição de ${codes[index]}: ${condition}`)
  })

  for (const node of nodes) {
    if (ts.isNewExpression(node) && ts.isIdentifier(node.expression) && /(Error|Exception)$/.test(node.expression.text)
      && node.expression.text !== 'PdfExtractionError') {
      problems.push(`(a) new ${node.expression.text}( no extrator`)
    }
  }
  for (const node of messageReads(nodes)) problems.push(`(a) acesso a message no extrator: ${flat(node)}`)
  if (nodes.some(ts.isCatchClause)) problems.push('(a) catch no extrator')
  if (methodCalls(nodes, 'catch').length > 0) problems.push('(a) .catch( no extrator')

  // Constantes de páginas: importadas sem apelido, nunca declaradas nem trocadas por literal.
  const imported = namedImports(sf, './pdf-extraction-error.ts').concat(namedImports(sf, './pdf-extraction-error'))
  for (const name of ['PDF_MAX_PAGES', 'PDF_MAX_OCR_PAGES', 'PdfExtractionError']) {
    if (!imported.some((entry) => entry.imported === name && entry.local === name && !entry.typeOnly)) {
      problems.push(`(c) ${name} não importado de ./pdf-extraction-error.ts`)
    }
  }
  for (const name of declaredNames(sf)) {
    if (/^(PDF_)?MAX_(OCR_)?PAGES$/.test(name) || name === 'PdfExtractionError') problems.push(`(c) ${name} declarado no extrator`)
  }
  for (const node of nodes) {
    if (ts.isVariableDeclaration(node) && node.initializer && ts.isNumericLiteral(node.initializer)
      && ['10', '20'].includes(node.initializer.text)) {
      problems.push(`(c) constante local com ${node.initializer.text}: ${flat(node)}`)
    }
    if (ts.isBinaryExpression(node) && flat(node).includes('numPages')
      && [node.left, node.right].some((side) => ts.isNumericLiteral(side) && side.text !== '1')) {
      problems.push(`(c) numPages comparado com literal: ${flat(node)}`)
    }
  }
  return problems
}

/** Altera uma cópia da fonte e falha se o trecho não existir (o teste nunca roda sobre fonte igual). */
function mutate(source: string, from: string, to: string) {
  assert.ok(source.includes(from), `trecho não encontrado para a alteração: ${from}`)
  const changed = source.replace(from, to)
  assert.notEqual(changed, source)
  return changed
}

function assertCaught(problems: string[], tag: string, label: string) {
  assert.ok(problems.length > 0, `${label}: o verificador não acusou nada`)
  assert.ok(problems.some((problem) => problem.startsWith(tag)), `${label}: esperado ${tag}, veio ${problems.join(' ; ')}`)
}

// ---------------------------------------------------------------------------
// Testes sobre o fonte real
// ---------------------------------------------------------------------------

test('REL-FIX-023 AC8: salvar valores conferidos, por AST, não mostra nem converte o texto cru do erro', () => {
  assert.deepEqual(saveProblems(read(COMPONENT)), [])
})

test('REL-FIX-023 AC6: extract() usa pdfExtractionFailure e decide a fase por cancelled', () => {
  assert.deepEqual(extractProblems(read(COMPONENT)), [])
})

test('REL-FIX-023 AC6 (h): o botão de tentar de novo aparece em erro e o lançamento manual fica abaixo', () => {
  assert.deepEqual(promiseProblems(read(COMPONENT), read(LAUDOS_PAGE)), [])
})

test('REL-FIX-023 AC5: o extrator lança só PdfExtractionError com código literal, nas condições de hoje', () => {
  assert.deepEqual(extractorProblems(read(EXTRACTOR)), [])
})

test('REL-FIX-023 AC10: o módulo de erros do PDF não é de cliente e não importa nada', () => {
  const source = read(ERROR_MODULE)
  const sf = parse('pdf-extraction-error.ts', source)
  assert.doesNotMatch(source, /^\s*['"]use client['"]/)
  assert.deepEqual(sf.statements.filter(ts.isImportDeclaration).map(flat), [])
  // Nem import dinâmico (pdfjs-dist, tesseract.js): o módulo carrega em node:test.
  const nodes = descendants(sf)
  assert.deepEqual(nodes.filter((node) => ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword).map(flat), [])
  // Sem log nem rede, conferido aqui também (não só pela lista de ui-e-textos.test.ts, M24).
  const forbidden = nodes.filter((node) => ts.isIdentifier(node)
    && ['console', 'fetch', 'XMLHttpRequest', 'sendBeacon', 'WebSocket'].includes(node.text))
  assert.deepEqual(forbidden.map((node) => node.parent.getText()), [])
})

// ---------------------------------------------------------------------------
// AC9 e mutações da story: o verificador acusa fontes alteradas
// ---------------------------------------------------------------------------

const SEND_END = 'idempotencyKey)),\n        })\n'
const SAVE_CATCH_ERROR = 'setError(localSaveFailureMessage(reason))\n'

test('REL-FIX-023 AC9: as burlas B6, B7 e B8 do gate da REL-FIX-019 caem', () => {
  const source = read(COMPONENT)
  const b6 = mutate(source, SEND_END, "idempotencyKey)),\n        }).catch((cause: Error) => { throw new LocalSaveResponseError(cause.message) })\n")
  assertCaught(saveProblems(b6), '(b)', 'B6')
  assertCaught(saveProblems(b6), '(a)', 'B6')
  assertCaught(saveProblems(b6), '(c)', 'B6')

  const b7 = mutate(source, SEND_END, "idempotencyKey)),\n        }).catch((cause: unknown) => { throw new LocalSaveResponseError(String(cause)) })\n")
  assertCaught(saveProblems(b7), '(d)', 'B7')
  assertCaught(saveProblems(b7), '(a)', 'B7')

  const b8 = mutate(source, SAVE_CATCH_ERROR, `${SAVE_CATCH_ERROR}      if (reason instanceof TypeError) setError(\n        String(reason))\n`)
  assertCaught(saveProblems(b8), '(e)', 'B8')
  assertCaught(saveProblems(b8), '(d)', 'B8')
})

test('REL-FIX-023 AC8: outras reescritas do salvamento caem (M22, M23, M29 e variantes)', () => {
  const source = read(COMPONENT)
  const cases: Array<[string, string, string]> = [
    ['M22 segunda classe controlada', mutate(source, "      setPhase('saved')\n", "      if (!body.data) throw new LocalSaveResponseError('Sem dados')\n      setPhase('saved')\n"), '(a)'],
    ['M22 template com reason no catch', mutate(source, SAVE_CATCH_ERROR, `${SAVE_CATCH_ERROR}      const detalhe = \`\${reason}\`\n      void detalhe\n`), '(d)'],
    ['M23 função renomeada', source.replaceAll('saveReviewedResults', 'salvarValoresConferidos'), '(0)'],
    ['M23 função virou arrow', mutate(source, 'async function saveReviewedResults() {', 'const saveReviewedResults = async () => {'), '(0)'],
    ['M23 catch renomeado', mutate(source, '} catch (reason) {\n      // REL-FIX-019', '} catch (motivo) {\n      void motivo\n      // REL-FIX-019'), '(e)'],
    ['M23 catch removido', mutate(mutate(source, '    } catch (reason) {\n      // REL-FIX-019', '    } finally {\n      // REL-FIX-019'), SAVE_CATCH_ERROR, 'setError(null)\n'), '(c)'],
    ['M29 .catch com parâmetro usado', mutate(source, 'sent.json().catch(() => null)', 'sent.json().catch((cause) => ({ error: String(cause) }))'), '(c)'],
    ['M29 segunda .catch', mutate(source, 'sent.json().catch(() => null)', 'sent.json().catch(() => null).catch(() => null)'), '(c)'],
    ['.then no envio', mutate(source, 'sent.json().catch(() => null)', 'sent.json().then((value) => value, () => null)'), '(c)'],
    ['desestruturação de message', mutate(source, SAVE_CATCH_ERROR, `const { message } = reason as Error\n      ${SAVE_CATCH_ERROR}      void message\n`), '(b)'],
    ["reason['message']", mutate(source, SAVE_CATCH_ERROR, "setError(localSaveFailureMessage(reason) || (reason as Error)['message'])\n"), '(b)'],
    ['reason.toString()', mutate(source, SAVE_CATCH_ERROR, `${SAVE_CATCH_ERROR}      setError(reason.toString())\n`), '(d)'],
    ['JSON.stringify(reason)', mutate(source, SAVE_CATCH_ERROR, 'setError(JSON.stringify(reason))\n'), '(d)'],
    ['setError com outro argumento', mutate(source, SAVE_CATCH_ERROR, "setError(reason instanceof LocalSaveResponseError ? localSaveFailureMessage(reason) : 'x')\n"), '(e)'],
    ['setPhase do catch trocado', mutate(source, "      setPhase('review')\n      setError(localSaveFailureMessage", "      setPhase('error')\n      setError(localSaveFailureMessage"), '(f)'],
    ['submitter.reset no catch', mutate(source, SAVE_CATCH_ERROR, `${SAVE_CATCH_ERROR}      submitter.reset()\n`), '(f)'],
    ['setDraft no catch', mutate(source, SAVE_CATCH_ERROR, `${SAVE_CATCH_ERROR}      setDraft(null)\n`), '(f)'],
    ['new Error no envio', mutate(source, 'throw new LocalSaveResponseError(localSaveResponseMessage(body))', 'throw new Error(localSaveResponseMessage(body))'), '(a)'],
    ['import de outro módulo', mutate(source, "} from '@/lib/lab/local-extraction/local-review'", "} from '@/lib/lab/local-extraction/local-review-copia'"), '(a)'],
  ]
  for (const [label, altered, tag] of cases) assertCaught(saveProblems(altered), tag, label)
})

const PDF_BRANCH = "        const { cancelled, message } = pdfExtractionFailure(reason)\n        setPhase(cancelled ? 'idle' : 'error')\n        setError(message)\n"

test('REL-FIX-023 AC6: reescritas do ramo do PDF em extract() caem (M11, M12, M25 e variantes)', () => {
  const source = read(COMPONENT)
  const cases: Array<[string, string, string]> = [
    ['M11 volta ao texto cru', mutate(source, PDF_BRANCH, "        setPhase('error')\n        setError(reason instanceof Error ? reason.message : 'Não foi possível ler o PDF localmente.')\n"), '(c)'],
    ['M11 (d) instanceof Error', mutate(source, PDF_BRANCH, "        setPhase('error')\n        setError(reason instanceof Error ? reason.message : 'Não foi possível ler o PDF localmente.')\n"), '(d)'],
    ['M11 (f) texto antigo', mutate(source, PDF_BRANCH, "        setPhase('error')\n        setError(reason instanceof Error ? reason.message : 'Não foi possível ler o PDF localmente.')\n"), '(f)'],
    ['M12 segundo setError com quebra', mutate(source, PDF_BRANCH, `${PDF_BRANCH}        setError(\n          String(reason))\n`), '(b)'],
    ['M25 cancelamento em error', mutate(source, "setPhase(cancelled ? 'idle' : 'error')", "setPhase(cancelled ? 'error' : 'idle')"), '(g)'],
    ['M25 fase fixa', mutate(source, "setPhase(cancelled ? 'idle' : 'error')", "setPhase('error')"), '(g)'],
    ['segunda regra de cancelamento', mutate(source, '      } else {\n        // REL-FIX-023', "      } else if (reason instanceof DOMException && reason.name === 'AbortError') {\n        setPhase('idle')\n        setError('Extração cancelada. O PDF não foi alterado.')\n      } else {\n        // REL-FIX-023"), '(g)'],
    ['message da classe lido direto', mutate(source, 'setError(message)', 'setError(pdfExtractionFailure(reason).message)'), '(c)'],
    ['função importada de outro módulo', mutate(source, "from '@/lib/lab/local-extraction/pdf-extraction-error'", "from '@/lib/lab/local-extraction/photo-intake'"), '(a)'],
    ['função local com o mesmo nome', `${source}\nfunction pdfExtractionFailure(reason: unknown) { return { cancelled: false, message: String(reason) } }\n`, '(a)'],
    ['foto passa a mostrar texto cru', mutate(source, 'setError(photoErrorMessage(reason))', 'setError(reason instanceof Error ? reason.message : photoErrorMessage(reason))'), '(c)'],
    ['foto muda a fase', mutate(source, "setPhase(aborted ? 'idle' : 'error')", "setPhase('error')"), '(e)'],
    ['extract renomeada', source.replaceAll('extract()', 'extrair()').replace('async function extract(', 'async function extrair('), '(0)'],
    ['texto fixo copiado no componente', mutate(source, PDF_BRANCH, `${PDF_BRANCH}        void '${UNKNOWN_TEXT}'\n`), '(f)'],
  ]
  for (const [label, altered, tag] of cases) assertCaught(extractProblems(altered), tag, label)
})

test('REL-FIX-023 AC6 (h): mover o formulário manual ou esconder o botão em erro cai (M30)', () => {
  const component = read(COMPONENT)
  const page = read(LAUDOS_PAGE)
  const uploaderLine = '      <LaudoUploader petId={petId} />\n'
  const manualLine = '      <ManualExamForm petId={petId} petSpecies={pet.especie} />\n'
  const swapped = mutate(mutate(page, uploaderLine, '@@UPLOADER@@'), manualLine, uploaderLine).replace('@@UPLOADER@@', manualLine)
  assertCaught(promiseProblems(component, swapped), '(h)', 'M30 ordem trocada')
  const withoutManual = mutate(page, manualLine, '')
  assertCaught(promiseProblems(component, withoutManual), '(h)', 'formulário manual removido')
  const hidden = mutate(component, "(phase === 'idle' || phase === 'error') && (", "phase === 'idle' && (")
  assertCaught(promiseProblems(hidden, page), '(h)', 'M30 botão escondido em erro')
})

test('REL-FIX-023 AC5: reescritas do extrator caem (M13, M14, M27 e variantes)', () => {
  const source = read(EXTRACTOR)
  const cases: Array<[string, string, string]> = [
    ['M13 new Error com texto', mutate(source, "throw new PdfExtractionError('PDF_NOT_PDF')", "throw new Error('Apenas arquivos PDF são aceitos.')"), '(a) new Error('],
    ['M13 código vindo de message', mutate(source, 'const pdf = await loadingTask.promise\n', "const pdf = await loadingTask.promise.catch((cause: Error) => { throw new PdfExtractionError(cause.message as never) })\n"), '(a) .catch('],
    ['M13 try/catch que relança message', mutate(source, 'const pdf = await loadingTask.promise\n', "let pdf\n  try { pdf = await loadingTask.promise } catch (cause) { throw new TypeError(String(cause)) }\n"), '(a) catch no extrator'],
    ['M14 >= no limite de páginas', mutate(source, 'pdf.numPages > PDF_MAX_PAGES', 'pdf.numPages >= PDF_MAX_PAGES'), '(b)'],
    ['M14 condição do OCR', mutate(source, 'pdf.numPages > PDF_MAX_OCR_PAGES', 'pdf.numPages >= PDF_MAX_OCR_PAGES'), '(b)'],
    ['M14 condição do tipo', mutate(source, "file.type !== 'application/pdf'", "!file.type.endsWith('pdf')"), '(b)'],
    ['M27 constante local', mutate(source, 'const MAX_PDF_BYTES', 'const MAX_PAGES = 20\nconst MAX_PDF_BYTES'), '(c)'],
    ['M27 constante local com outro nome', mutate(source, 'const MAX_PDF_BYTES', 'const LIMITE = 10\nconst MAX_PDF_BYTES'), '(c)'],
    ['M27 literal na comparação', mutate(source, 'pdf.numPages > PDF_MAX_OCR_PAGES', 'pdf.numPages > 10'), '(c)'],
    ['constante importada com apelido', mutate(source, '  PDF_MAX_PAGES,\n', '  PDF_MAX_PAGES as LIMITE_PAGINAS,\n'), '(c)'],
    ['ordem dos códigos trocada', mutate(mutate(source, "PdfExtractionError('PDF_NOT_PDF')", '@@A@@'), "PdfExtractionError('PDF_TOO_LARGE')", "PdfExtractionError('PDF_NOT_PDF')").replace('@@A@@', "PdfExtractionError('PDF_TOO_LARGE')"), '(a)'],
    ['código em variável', mutate(source, "throw new PdfExtractionError('PDF_OCR_CANVAS_UNAVAILABLE')", "throw new PdfExtractionError(canvasCode)"), '(a)'],
    ['acesso a message', mutate(source, 'return digitalDraft\n', 'return { ...digitalDraft, warnings: [(digitalDraft as unknown as Error).message] }\n'), '(a) acesso a message'],
  ]
  for (const [label, altered, tag] of cases) assertCaught(extractorProblems(altered), tag, label)
})
