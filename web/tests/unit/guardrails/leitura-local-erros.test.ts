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
  // REL-FIX-031 AC1 (TEST-RF23-01): uma só ligação de cada nome, o import sem alias de local-review.
  problems.push(...bindingProblems(COMPONENT, source, SAVE_BINDINGS))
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

  // REL-FIX-031 AC2 (TEST-RF23-02, D2): nenhuma .catch( em extract().
  problems.push(...extractCatchProblems(source))
  // REL-FIX-031 AC14 (TEST-RF31-02): setError(null) antes do try e setError(message) direto no else.
  problems.push(...extractStateProblems(source))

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
  // REL-FIX-031 AC3 (TEST-RF23-03): (k) botão, (l) alerta e (m) página, com o caminho até o return (D8).
  problems.push(...promiseGuardProblems(componentSource, pageSource))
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
  // REL-FIX-031 AC4 (TEST-RF23-04): posição do throw do OCR e MAX_PDF_BYTES de 10 MB.
  problems.push(...orderAndSizeProblems(EXTRACTOR, source))
  return problems
}

// ---------------------------------------------------------------------------
// REL-FIX-031 (B-67): reforços TEST-RF23-01 a 04 do gate da REL-FIX-023.
// Cada problema: `(tag) arquivo:linha: o que foi achado; conserto: ...`, com no
// máximo 90 caracteres do código achado (nunca o arquivo). Falha fechada: o que
// não é achado vira problema, nunca `[]`.
// ---------------------------------------------------------------------------

const LOCAL_REVIEW_MODULE = '@/lib/lab/local-extraction/local-review'

/** AC1 (D4 do @po): os três nomes que `saveProblems` já confere, todos de local-review. */
const SAVE_BINDINGS: ReadonlyArray<readonly [string, string]> = [
  ['localSaveFailureMessage', LOCAL_REVIEW_MODULE],
  ['LocalSaveResponseError', LOCAL_REVIEW_MODULE],
  ['localSaveResponseMessage', LOCAL_REVIEW_MODULE],
]

function lineOf(node: ts.Node) {
  const sf = node.getSourceFile()
  return sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1
}

/** Até 90 caracteres do código achado, numa linha só. */
const excerpt = (node: ts.Node) => node.getText().replace(/\s+/g, ' ').trim().slice(0, 90)

function finding(tag: string, file: string, node: ts.Node | null, found: string, fix: string) {
  return `(${tag}) ${file}:${node ? lineOf(node) : 1}: ${found}; conserto: ${fix}`
}

type NameBinding = {
  node: ts.Node
  /** Import nomeado: módulo, nome importado e se é só de tipo. Qualquer outra ligação fica sem `module`. */
  module?: string
  imported?: string
  typeOnly?: boolean
}

/**
 * Toda ligação de `name` no arquivo: import nomeado (pelo nome local), import padrão,
 * import de namespace, função, classe (declaração ou expressão nomeada), variável
 * (inclusive desestruturada e a do `catch`) e parâmetro.
 */
function bindingsOf(sf: ts.SourceFile, name: string): NameBinding[] {
  const found: NameBinding[] = []
  for (const node of descendants(sf)) {
    if (ts.isImportSpecifier(node) && node.name.text === name) {
      let declaration: ts.Node = node
      while (!ts.isImportDeclaration(declaration)) declaration = declaration.parent
      const specifier = declaration.moduleSpecifier
      found.push({
        node,
        module: ts.isStringLiteral(specifier) ? specifier.text : specifier.getText(),
        imported: (node.propertyName ?? node.name).text,
        typeOnly: declaration.importClause?.isTypeOnly === true || node.isTypeOnly,
      })
    } else if ((ts.isImportClause(node) || ts.isNamespaceImport(node)) && node.name?.text === name) {
      found.push({ node })
    } else if ((ts.isFunctionDeclaration(node) || ts.isClassDeclaration(node) || ts.isFunctionExpression(node)
      || ts.isClassExpression(node)) && node.name?.text === name) {
      found.push({ node })
    } else if ((ts.isVariableDeclaration(node) || ts.isParameter(node)) && bindingNames(node.name).includes(name)) {
      found.push({ node })
    }
  }
  return found
}

/** AC1 (TEST-RF23-01), tag (n): cada nome tem uma só ligação, o import nomeado sem alias, de `module`, não `import type`. */
function bindingProblems(file: string, source: string, expected: ReadonlyArray<readonly [string, string]>): string[] {
  const sf = parse(file, source)
  const problems: string[] = []
  for (const [name, module] of expected) {
    const fix = `deixe só import { ${name} } from '${module.split('/').pop()}', sem alias nem tipo`
    const isTheImport = (binding: NameBinding) => binding.module === module && binding.imported === name && binding.typeOnly === false
    const found = bindingsOf(sf, name)
    if (found.length === 1 && isTheImport(found[0])) continue
    if (found.length === 0) {
      problems.push(finding('n', file, null, `${name} sem nenhuma ligação no arquivo`, fix))
      continue
    }
    const wrong = found.filter((binding) => !isTheImport(binding))
    for (const binding of wrong.length > 0 ? wrong : found.slice(1)) {
      const what = binding.module === undefined
        ? excerpt(binding.node)
        : `import de '${binding.module.split('/').pop()}'${binding.imported === name ? '' : ` com alias (importa ${binding.imported})`}${binding.typeOnly ? ' só de tipo' : ''}`
      problems.push(finding('n', file, binding.node, `${name}: ${found.length} ligação(ões); esta: ${what}`, fix))
    }
  }
  return problems
}

/** AC2 (TEST-RF23-02, reduzido pela D2 do @po), tag (i): nenhuma chamada `.catch(` em `extract()`. */
function extractCatchProblems(source: string): string[] {
  const sf = parse(COMPONENT, source)
  const functions = functionsNamed(sf, 'extract')
  if (functions.length !== 1 || !functions[0].body) {
    return [finding('0', COMPONENT, null, `${functions.length} funções extract() com corpo, esperado 1`, 'mantenha uma só extract() ou ajuste este guardrail na mesma mudança')]
  }
  return methodCalls(descendants(functions[0].body), 'catch').map((call) => finding('i', COMPONENT, call,
    `.catch( em extract(): ${excerpt(call)}`,
    'tire o .catch(; a falha da leitura tem de chegar ao catch de extract() (texto fixo e botão)'))
}

const CONDITIONAL_OPERATORS: ReadonlySet<ts.SyntaxKind> = new Set([
  ts.SyntaxKind.AmpersandAmpersandToken,
  ts.SyntaxKind.BarBarToken,
  ts.SyntaxKind.QuestionQuestionToken,
])

const isConditional = (node: ts.Node) => ts.isConditionalExpression(node)
  || (ts.isBinaryExpression(node) && CONDITIONAL_OPERATORS.has(node.operatorToken.kind))

/** D8 do @po: condicionais ancestrais (`&&`, `||`, `??`, `?:`) do nó até o `return`; null se não há `return`. */
function conditionsUpToReturn(node: ts.Node): ts.Node[] | null {
  const found: ts.Node[] = []
  for (let current = node.parent; current; current = current.parent) {
    if (ts.isReturnStatement(current)) return found
    if (isConditional(current)) found.push(current)
  }
  return null
}

const conditionText = (node: ts.Node) => {
  if (ts.isConditionalExpression(node)) return flat(node.condition)
  return ts.isBinaryExpression(node) ? flat(node.left) : flat(node)
}

/** DOC-RF31-01: o operador da condição achada, para a mensagem do (l). */
const conditionOperator = (node: ts.Node) => {
  if (ts.isConditionalExpression(node)) return '?:'
  return ts.isBinaryExpression(node) ? node.operatorToken.getText() : node.getText().slice(0, 10)
}

function nearestAnd(node: ts.Node) {
  for (let current = node.parent; current; current = current.parent) {
    if (ts.isBinaryExpression(current) && current.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken) return current
  }
  return null
}

const BUTTON_CONDITION = "(phase==='idle'||phase==='error')"

/** AC3 (TEST-RF23-03): (k) botão de extração, (l) alerta, (m) as duas tags da página fora de condição. */
function promiseGuardProblems(componentSource: string, pageSource: string): string[] {
  const problems: string[] = []
  const component = parse(COMPONENT, componentSource)
  const componentNodes = descendants(component)

  // (k) nenhum atributo do botão depende de phase ou error; uma só condição acima dele, a do (h).
  const labels = componentNodes.filter((node) => ts.isJsxText(node) && node.text.includes('Extrair parâmetros gratuitamente'))
  let button: ts.Node | undefined = labels.length === 1 ? labels[0].parent : undefined
  while (button && !(ts.isJsxElement(button) && button.openingElement.tagName.getText() === 'button')) button = button.parent
  if (labels.length !== 1 || !button || !ts.isJsxElement(button)) {
    problems.push(finding('k', COMPONENT, labels[0] ?? null, `${labels.length} textos "Extrair parâmetros gratuitamente" dentro de <button>, esperado 1`,
      'mantenha um só <button> com esse texto ou ajuste este guardrail na mesma mudança'))
  } else {
    for (const attribute of button.openingElement.attributes.properties) {
      const uses = [attribute, ...descendants(attribute)].filter((node) => ts.isIdentifier(node) && ['phase', 'error'].includes(node.text))
      if (uses.length > 0) {
        problems.push(finding('k', COMPONENT, attribute, `atributo do botão de extração usa ${(uses[0] as ts.Identifier).text}: ${excerpt(attribute)}`,
          'o botão fica ativo e visível em idle e em erro; não use phase nem error nos atributos dele'))
      }
    }
    // AC15 (S08): um só onClick, com uma só chamada a extract() (o "tente de novo" da mensagem de erro).
    const clicks = button.openingElement.attributes.properties
      .filter((attribute) => ts.isJsxAttribute(attribute) && attribute.name.getText() === 'onClick')
    const retries = clicks.length === 1 ? callsTo([clicks[0], ...descendants(clicks[0])], 'extract') : []
    if (clicks.length !== 1 || retries.length !== 1) {
      problems.push(finding('k', COMPONENT, clicks[0] ?? button, `onClick do botão de extração não chama extract() uma vez: ${clicks[0] ? excerpt(clicks[0]) : 'sem onClick'}`,
        'o botão é o "tente de novo": onClick={() => void extract()}, chamando extract() direto'))
    }
    const conditions = conditionsUpToReturn(labels[0])
    const fix = `deixe o botão só sob ${BUTTON_CONDITION} && (`
    if (conditions === null || conditions.length !== 1) {
      const seen = conditions === null ? 'sem return' : conditions.map(conditionText).join(' e ').slice(0, 90)
      problems.push(finding('k', COMPONENT, button, `${conditions?.length ?? 0} condições acima do botão até o return, esperada 1: ${seen}`, fix))
    } else if (conditionText(conditions[0]) !== BUTTON_CONDITION || !ts.isBinaryExpression(conditions[0])
      || conditions[0].operatorToken.kind !== ts.SyntaxKind.AmpersandAmpersandToken) {
      problems.push(finding('k', COMPONENT, button, `condição do botão até o return: ${excerpt(conditions[0]).slice(0, 60)}`, fix))
    }
  }

  // (l) o alerta: um só {error} dentro de elemento, sob exatamente uma condição, `error && (`.
  const shown = componentNodes.filter((node) => ts.isJsxExpression(node) && node.expression !== undefined
    && ts.isIdentifier(node.expression) && node.expression.text === 'error' && ts.isJsxElement(node.parent))
  if (shown.length !== 1) {
    problems.push(finding('l', COMPONENT, shown[1] ?? null, `${shown.length} lugares que mostram {error}, esperado 1 (o <p>{error}</p> do alerta)`,
      'mostre o erro num só <p>{error}</p> dentro do alerta'))
  } else {
    const conditions = conditionsUpToReturn(shown[0])
    const guard = nearestAnd(shown[0])
    const fix = 'o alerta aparece sempre que há erro: deixe-o só sob {error && ('
    if (conditions === null || conditions.length !== 1) {
      const seen = conditions === null ? 'sem return' : conditions.map(conditionText).join(' e ').slice(0, 90)
      problems.push(finding('l', COMPONENT, shown[0], `${conditions?.length ?? 0} condições acima do alerta até o return, esperada 1: ${seen}`, fix))
    } else if (!guard || guard !== conditions[0] || flat(guard.left) !== 'error') {
      problems.push(finding('l', COMPONENT, shown[0], `condição do alerta usa ${conditionOperator(conditions[0])} sobre ${conditionText(conditions[0]).slice(0, 80)}; esperada error && (`, fix))
    }
    // AC15 (S07): entre o <p>{error}</p> e a condição, um elemento com role="alert" (texto literal).
    let announced = false
    for (let current: ts.Node = shown[0].parent; current && !isConditional(current) && !ts.isReturnStatement(current); current = current.parent) {
      if (ts.isJsxElement(current) && current.openingElement.attributes.properties.some((attribute) => ts.isJsxAttribute(attribute)
        && attribute.name.getText() === 'role' && attribute.initializer !== undefined && ts.isStringLiteral(attribute.initializer)
        && attribute.initializer.text === 'alert')) announced = true
    }
    if (!announced) {
      problems.push(finding('l', COMPONENT, shown[0], 'alerta sem role="alert" entre o <p>{error}</p> e a condição',
        'mantenha role="alert" no elemento do alerta, para o leitor de tela anunciar o erro'))
    }
  }

  // (m) LaudoUploader e ManualExamForm direto no JSX da página, sem condição.
  const page = parse(LAUDOS_PAGE, pageSource)
  const pageNodes = descendants(page)
  for (const name of ['LaudoUploader', 'ManualExamForm']) {
    const tags = pageNodes.filter((node) => (ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) && node.tagName.getText() === name)
    if (tags.length === 0) problems.push(finding('m', LAUDOS_PAGE, null, `<${name}> não encontrado na página`, `mantenha <${name}> direto no JSX da página`))
    for (const tag of tags) {
      for (let current = tag.parent; current && !ts.isFunctionLike(current); current = current.parent) {
        if (ts.isJsxExpression(current) || ts.isConditionalExpression(current) || ts.isBinaryExpression(current)) {
          problems.push(finding('m', LAUDOS_PAGE, current, `<${name}> sob condição: ${excerpt(current)}`,
            `o texto de erro promete o lançamento manual abaixo; deixe <${name}> direto no JSX, sem condição`))
          break
        }
      }
    }
  }
  return problems
}

const MAX_PDF_BYTES_EXPECTED = 10 * 1024 * 1024

/** (e): valor de `MAX_PDF_BYTES` pela AST, sem eval: só literal numérico, parênteses e `*`. */
function bytesValue(node: ts.Expression): number | null {
  if (ts.isNumericLiteral(node)) return Number(node.text)
  if (ts.isParenthesizedExpression(node)) return bytesValue(node.expression)
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.AsteriskToken) {
    const left = bytesValue(node.left)
    const right = bytesValue(node.right)
    return left === null || right === null ? null : left * right
  }
  return null
}

/** AC4 (TEST-RF23-04): (d) o throw do OCR entre `return digitalDraft` e `openLocalOcrSession(`; (e) 10 MB. */
function orderAndSizeProblems(file: string, source: string): string[] {
  const sf = parse(file, source)
  const problems: string[] = []

  const functions = functionsNamed(sf, 'extractLocalDraftFromPdf')
  const body = functions.length === 1 ? functions[0].body : undefined
  if (!body) {
    problems.push(finding('d', file, null, `${functions.length} extractLocalDraftFromPdf com corpo, esperado 1`, 'mantenha a função ou ajuste este guardrail na mesma mudança'))
  } else {
    const nodes = descendants(body)
    const anchors: Array<[string, ts.Node[]]> = [
      ['return digitalDraft', nodes.filter((node) => ts.isReturnStatement(node) && node.expression !== undefined
        && ts.isIdentifier(node.expression) && node.expression.text === 'digitalDraft')],
      ["throw de 'PDF_SCANNED_TOO_MANY_PAGES'", newExpressionsOf(nodes, 'PdfExtractionError').filter((node) => {
        const args = node.arguments ?? []
        return args.length === 1 && ts.isStringLiteral(args[0]) && args[0].text === 'PDF_SCANNED_TOO_MANY_PAGES'
      })],
      ['openLocalOcrSession(', callsTo(nodes, 'openLocalOcrSession')],
    ]
    for (const [label, found] of anchors) {
      if (found.length !== 1) {
        problems.push(finding('d', file, found[1] ?? null, `${found.length} ${label} em extractLocalDraftFromPdf, esperado 1`, 'mantenha um só; ou ajuste este guardrail na mesma mudança'))
      }
    }
    if (anchors.every(([, found]) => found.length === 1)) {
      const [returned, thrown, ocr] = anchors.map(([, found]) => found[0])
      if (!(returned.getStart() < thrown.getStart() && thrown.getStart() < ocr.getStart())) {
        problems.push(finding('d', file, thrown, `throw do OCR fora do lugar (return digitalDraft :${lineOf(returned)}, OCR :${lineOf(ocr)})`,
          'o limite de páginas do OCR vale só para PDF sem texto: throw depois do return digitalDraft e antes do OCR'))
      }
    }
  }

  const declarations = descendants(sf).filter((node): node is ts.VariableDeclaration =>
    ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === 'MAX_PDF_BYTES')
  if (declarations.length !== 1) {
    problems.push(finding('e', file, declarations[1] ?? null, `${declarations.length} declarações de MAX_PDF_BYTES, esperado 1`, 'declare MAX_PDF_BYTES uma vez, valendo 10 * 1024 * 1024'))
  } else {
    const [declaration] = declarations
    const value = declaration.initializer ? bytesValue(declaration.initializer) : null
    if (value === null) {
      problems.push(finding('e', file, declaration, `não consegui calcular MAX_PDF_BYTES: ${excerpt(declaration)}`, 'escreva o valor só com números, parênteses e *, como 10 * 1024 * 1024'))
    } else if (value !== MAX_PDF_BYTES_EXPECTED) {
      problems.push(finding('e', file, declaration, `MAX_PDF_BYTES vale ${value}, esperado ${MAX_PDF_BYTES_EXPECTED} (10 MB)`, 'volte a 10 * 1024 * 1024; mudar o limite exige mudar este teste junto'))
    }
  }
  return problems
}

/** AC14 (TEST-RF31-02 e S16): (p) o aviso anterior é limpo antes do try; (q) o ramo do PDF sempre mostra a mensagem. */
function extractStateProblems(source: string): string[] {
  const sf = parse(COMPONENT, source)
  const functions = functionsNamed(sf, 'extract')
  if (functions.length !== 1 || !functions[0].body) {
    return [finding('0', COMPONENT, null, `${functions.length} funções extract() com corpo, esperado 1`, 'mantenha uma só extract() ou ajuste este guardrail na mesma mudança')]
  }
  const body = functions[0].body
  const problems: string[] = []

  // (p) exatamente um `setError(null)` como instrução direta de extract(), antes do try.
  const tryIndex = body.statements.findIndex(ts.isTryStatement)
  const resetFix = 'limpe o aviso anterior com setError(null) no início de extract(), antes do try'
  if (tryIndex < 0) {
    problems.push(finding('p', COMPONENT, functions[0], 'extract() sem try no corpo', resetFix))
  } else {
    const resets = body.statements.slice(0, tryIndex)
      .filter((statement) => ts.isExpressionStatement(statement) && flat(statement.expression) === 'setError(null)')
    if (resets.length !== 1) {
      problems.push(finding('p', COMPONENT, body.statements[tryIndex], `${resets.length} setError(null) antes do try de extract(), esperado 1`, resetFix))
    }
  }

  // (q) um só `setError(message)`, instrução direta do else de `if (photoImage)` no catch.
  const shows = callsTo(descendants(body), 'setError').filter((call) => call.arguments.length === 1 && flat(call.arguments[0]) === 'message')
  const showFix = 'no ramo do PDF, setError(message) como instrução direta do else, sem if, ternário nem &&'
  if (shows.length !== 1) {
    problems.push(finding('q', COMPONENT, shows[1] ?? null, `${shows.length} setError(message) em extract(), esperado 1`, showFix))
  } else {
    const statement = shows[0].parent
    const block = statement.parent
    const branch = block?.parent
    const direct = ts.isExpressionStatement(statement) && statement.expression === shows[0] && ts.isBlock(block)
      && branch !== undefined && ts.isIfStatement(branch) && branch.elseStatement === block && flat(branch.expression) === 'photoImage'
      && ts.isBlock(branch.parent) && ts.isCatchClause(branch.parent.parent)
    if (!direct) problems.push(finding('q', COMPONENT, shows[0], `setError(message) fora do lugar: ${excerpt(statement)}`, showFix))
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

// ---------------------------------------------------------------------------
// REL-FIX-031 (B-67): autotestes dos reforços sobre amostras sintéticas (letra a
// letra da story) e sobre o fonte real alterado por `mutate()`.
// ---------------------------------------------------------------------------

/** AC7: forma da mensagem, no máximo 300 caracteres, nenhuma linha longa do fonte despejada. */
function assertFindingShape(problems: string[], tags: string[], files: string[], sources: string[], label: string) {
  const longLines = sources.flatMap((source) => source.split('\n')).map((line) => line.trim()).filter((line) => line.length >= 120)
  for (const problem of problems.filter((item) => tags.some((tag) => item.startsWith(tag)))) {
    const shape = /^\((\w+)\) (\S+):(\d+): (.+); conserto: (.+)$/.exec(problem)
    assert.ok(shape, `${label}: mensagem fora da forma (tag) arquivo:linha: achado; conserto: ...: ${problem}`)
    assert.ok(files.includes(shape[2]), `${label}: arquivo ${shape[2]} fora de ${files.join(', ')}`)
    assert.ok(problem.length <= 300, `${label}: mensagem com ${problem.length} caracteres`)
    for (const line of longLines) assert.ok(!problem.includes(line), `${label}: a mensagem despeja uma linha do fonte`)
  }
}

function assertCaughtName(problems: string[], tag: string, name: string, label: string) {
  assertCaught(problems, tag, label)
  assert.ok(problems.some((problem) => problem.startsWith(tag) && problem.includes(name)), `${label}: ${tag} sem citar ${name}: ${problems.join(' ; ')}`)
}

/**
 * Variante do fonte real trocando o texto de um nó achado pela AST, não por trecho fixo. Só nos
 * três pontos que as equivalentes R11, R12 e R20 mudam: aplicadas ao fonte, elas não derrubam este
 * autoteste por âncora (AC11). Sobre o fonte de hoje, o resultado é o mesmo texto do `mutate()` da
 * story (conferido abaixo sempre que o trecho da story existe no fonte).
 */
function replaceNode(source: string, node: ts.Node | undefined, text: string, label: string) {
  assert.ok(node, `${label}: nó não encontrado para a alteração`)
  return source.slice(0, node.getStart()) + text + source.slice(node.getEnd())
}

/**
 * AC16 (TEST-RF31-01): só compara com o `mutate()` da story quando o nó trocado tem exatamente o
 * texto original da story (refatoração legítima em volta dele não derruba o autoteste) e o trecho de
 * contexto existe; mensagem curta, sem despejar o arquivo.
 */
function sameAsStory(source: string, variant: string, node: ts.Node | undefined, original: string, from: string, to: string, label: string) {
  if (node?.getText() === original && source.includes(from)) {
    assert.ok(variant === mutate(source, from, to), `${label}: variante difere do mutate() da story (${original})`)
  }
  return variant
}

/** O operando do `await` da chamada do extrator do PDF em `extract()` (hoje `extractLocalDraftFromPdf(file, options)`). */
function withPdfCall(source: string, tail: string, label: string) {
  const extract = functionsNamed(parse(COMPONENT, source), 'extract')[0]
  const call = extract ? callsTo(descendants(extract), 'extractLocalDraftFromPdf')[0] : undefined
  let operand: ts.Node | undefined = call
  while (operand && !ts.isAwaitExpression(operand.parent) && !ts.isFunctionLike(operand.parent)) operand = operand.parent
  assert.ok(operand && ts.isAwaitExpression(operand.parent), `${label}: a chamada do PDF não está sob await em extract(); ajuste este autoteste`)
  const variant = replaceNode(source, operand, `${call?.getText() ?? ''}${tail}`, label)
  return sameAsStory(source, variant, operand, 'extractLocalDraftFromPdf(file, options)', ': await extractLocalDraftFromPdf(file, options)\n', `: await extractLocalDraftFromPdf(file, options)${tail}\n`, label)
}

/** O inicializador de `aborted` no ramo da foto de `extract()`. */
function withAborted(source: string, text: string, label: string) {
  const extract = functionsNamed(parse(COMPONENT, source), 'extract')[0]
  const declaration = extract ? descendants(extract).find((node): node is ts.VariableDeclaration =>
    ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === 'aborted') : undefined
  const variant = replaceNode(source, declaration?.initializer, text, label)
  const original = "reason instanceof DOMException && reason.name === 'AbortError'"
  return sameAsStory(source, variant, declaration?.initializer, original, original, text, label)
}

/** O inicializador de `MAX_PDF_BYTES` no extrator. */
function withMaxPdfBytes(source: string, text: string, label: string) {
  const declaration = descendants(parse(EXTRACTOR, source)).find((node): node is ts.VariableDeclaration =>
    ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === 'MAX_PDF_BYTES')
  const variant = replaceNode(source, declaration?.initializer, text, label)
  return sameAsStory(source, variant, declaration?.initializer, '10 * 1024 * 1024', 'const MAX_PDF_BYTES = 10 * 1024 * 1024', `const MAX_PDF_BYTES = ${text}`, label)
}

const A1 = `import { localSaveFailureMessage, localSaveResponseMessage, LocalSaveResponseError } from '@/lib/lab/local-extraction/local-review'
export function Tela() {
  async function salvar() {
    throw new LocalSaveResponseError(localSaveResponseMessage(null))
  }
  return localSaveFailureMessage(salvar)
}
`
const A1_IMPORT = "import { localSaveFailureMessage, localSaveResponseMessage, LocalSaveResponseError } from '@/lib/lab/local-extraction/local-review'"
const A1_SAVE = '  async function salvar() {'

test('REL-FIX-031 AC1 (TEST-RF23-01): os três nomes do salvamento têm uma só ligação, o import sem alias de local-review', () => {
  assert.deepEqual(bindingProblems(COMPONENT, A1, SAVE_BINDINGS), [], 'A1')
  assert.deepEqual(bindingProblems(COMPONENT, read(COMPONENT), SAVE_BINDINGS), [], 'fonte real')
  const samples: Array<[string, string, string]> = [
    ['E1', mutate(A1, A1_IMPORT, "import { localSaveFailureMessage, localSaveResponseMessage as _semUso, LocalSaveResponseError } from '@/lib/lab/local-extraction/local-review'\nimport { localSaveResponseMessage } from '@/lib/lab/local-extraction/outro'"), 'localSaveResponseMessage'],
    ['E2', mutate(A1, A1_SAVE, `${A1_SAVE}\n    const localSaveResponseMessage = (corpo: unknown) => String(corpo)`), 'localSaveResponseMessage'],
    ['E3', mutate(A1, A1_SAVE, `${A1_SAVE}\n    class LocalSaveResponseError extends Error {}`), 'LocalSaveResponseError'],
    ['E4', mutate(A1, A1_SAVE, '  async function salvar(localSaveFailureMessage: (motivo: unknown) => string) {'), 'localSaveFailureMessage'],
    ['E5', mutate(A1, `${A1_IMPORT}\n`, `${A1_IMPORT}\nfunction localSaveResponseMessage(corpo: unknown) { return String(corpo) }\n`), 'localSaveResponseMessage'],
    ['E6', mutate(A1, A1_IMPORT, "import { localSaveFailureMessage, localSaveResponseMessage } from '@/lib/lab/local-extraction/local-review'\nimport type { LocalSaveResponseError } from '@/lib/lab/local-extraction/local-review'"), 'LocalSaveResponseError'],
    ['E7', mutate(A1, A1_IMPORT, "import { localSaveFailureMessage, LocalSaveResponseError } from '@/lib/lab/local-extraction/local-review'"), 'localSaveResponseMessage'],
    ['E8', mutate(A1, A1_IMPORT, "import { localSaveFailureMessage, localSaveFailureMessage as localSaveResponseMessage, LocalSaveResponseError } from '@/lib/lab/local-extraction/local-review'"), 'localSaveResponseMessage'],
  ]
  for (const [label, altered, name] of samples) {
    const problems = bindingProblems(COMPONENT, altered, SAVE_BINDINGS)
    assertCaughtName(problems, '(n)', name, label)
    assertFindingShape(problems, ['(n)'], [COMPONENT], [altered], label)
  }

  // Fonte real alterado: o verificador do AC8 (`saveProblems`, o mesmo do teste sobre o fonte real) acusa (n).
  const source = read(COMPONENT)
  const outro = "import { createIdempotentSubmitter }"
  const mutants: Array<[string, string, string]> = [
    ['R01', mutate(source, '    type SaveBody =', '    const localSaveResponseMessage = (b: unknown) => String(b)\n    type SaveBody ='), 'localSaveResponseMessage'],
    ['R02', mutate(source, '    type SaveBody =', '    class LocalSaveResponseError extends Error {}\n    type SaveBody ='), 'LocalSaveResponseError'],
    ['R03', mutate(mutate(source, '  localSaveResponseMessage,\n', '  localSaveResponseMessage as _semUso,\n'), outro, `import { localSaveResponseMessage } from '@/lib/lab/local-extraction/outro'\n${outro}`), 'localSaveResponseMessage'],
    ['R04', mutate(mutate(source, '  LocalSaveResponseError,\n', '  LocalSaveResponseError as _SemUso,\n'), outro, `import { LocalSaveResponseError } from '@/lib/lab/local-extraction/outro'\n${outro}`), 'LocalSaveResponseError'],
    ['R05', mutate(mutate(source, '  localSaveFailureMessage,\n', '  localSaveFailureMessage as _semUso,\n'), outro, `import { localSaveFailureMessage } from '@/lib/lab/local-extraction/outro'\n${outro}`), 'localSaveFailureMessage'],
    ['R06', mutate(source, 'export function LocalExtractionReview(', 'function localSaveResponseMessage(b: unknown) { return String(b) }\n\nexport function LocalExtractionReview('), 'localSaveResponseMessage'],
    ['R07', mutate(source, 'export function LocalExtractionReview(', 'function localSaveFailureMessage(r: unknown) { return String(r) }\n\nexport function LocalExtractionReview('), 'localSaveFailureMessage'],
    ['R08', mutate(source, '  async function saveReviewedResults() {', '  async function saveReviewedResults(localSaveResponseMessage: (b: unknown) => string = (b) => String(b)) {'), 'localSaveResponseMessage'],
    ['Q23', mutate(source, '    type SaveBody =', '    const localSaveFailureMessage = (r: unknown) => String(r)\n    type SaveBody ='), 'localSaveFailureMessage'],
  ]
  // AC17 (TEST-RF31-04): E9 do Reforço 1, expressão de função nomeada (segura a V02).
  const e9 = mutate(A1, A1_SAVE, `${A1_SAVE}\n    const montar = function localSaveResponseMessage(corpo: unknown) { return String(corpo) }\n    void montar`)
  assertCaughtName(bindingProblems(COMPONENT, e9, SAVE_BINDINGS), '(n)', 'localSaveResponseMessage', 'E9')
  assertFindingShape(bindingProblems(COMPONENT, e9, SAVE_BINDINGS), ['(n)'], [COMPONENT], [e9], 'E9')
  for (const [label, altered, name] of mutants) {
    const problems = saveProblems(altered)
    assertCaughtName(problems, '(n)', name, label)
    assertFindingShape(problems, ['(n)'], [COMPONENT], [altered], label)
  }
})

const A2 = `async function extract() {
  try {
    const extracted = photoImage
      ? await extractLocalDraftFromImage(photoImage, options)
      : await extractLocalDraftFromPdf(file, options)
    setDraft(extracted)
  } catch (reason) {
    if (photoImage) {
      const aborted = reason instanceof DOMException && reason.name === 'AbortError'
      setPhase(aborted ? 'idle' : 'error')
      setError(photoErrorMessage(reason))
    } else {
      const { cancelled, message } = pdfExtractionFailure(reason)
      setPhase(cancelled ? 'idle' : 'error')
      setError(message)
    }
  }
}
`
const A2_PDF_CALL = 'await extractLocalDraftFromPdf(file, options)'

test('REL-FIX-031 AC2 (TEST-RF23-02): nenhuma .catch( em extract(); .then( de um argumento e a regra da foto ficam de fora (D2)', () => {
  assert.deepEqual(extractCatchProblems(A2), [], 'A2')
  assert.deepEqual(extractCatchProblems(mutate(A2, A2_PDF_CALL, `${A2_PDF_CALL}.then((valor) => valor)`)), [], 'OK1')
  assert.deepEqual(extractCatchProblems(read(COMPONENT)), [], 'fonte real')
  const samples: Array<[string, string, string]> = [
    ['E1', mutate(A2, A2_PDF_CALL, `${A2_PDF_CALL}.catch(() => null)`), '(i)'],
    ['E2', mutate(A2, A2_PDF_CALL, `${A2_PDF_CALL}.catch((cause: unknown) => { setError(String(cause)); return null as never })`), '(i)'],
    ['E3', mutate(A2, 'async function extract() {', 'async function extrair() {'), '(0)'],
  ]
  for (const [label, altered, tag] of samples) {
    const problems = extractCatchProblems(altered)
    assertCaught(problems, tag, label)
    assertFindingShape(problems, ['(i)', '(0)'], [COMPONENT], [altered], label)
  }

  // Fonte real alterado: o verificador do AC6 (`extractProblems`) acusa (i); R11 e R12 seguem aceitos.
  const source = read(COMPONENT)
  const mutants: Array<[string, string]> = [
    ['R10', withPdfCall(source, '.catch(() => null) as LocalExtractionDraft', 'R10')],
    ['Q19', withPdfCall(source, '.catch((cause: unknown) => { setError(String(cause)); return null as unknown as LocalExtractionDraft })', 'Q19')],
    ['Q19b', withPdfCall(source, '.catch((cause: unknown) => { setError(String(cause)); return null as never })', 'Q19b')],
  ]
  for (const [label, altered] of mutants) {
    const problems = extractProblems(altered)
    assertCaught(problems, '(i)', label)
    assertFindingShape(problems, ['(i)'], [COMPONENT], [altered], label)
  }
  assert.deepEqual(extractProblems(withPdfCall(source, '.then((valor) => valor)', 'R11')), [], 'R11 (equivalente)')
  assert.deepEqual(extractProblems(withAborted(source, "reason instanceof DOMException && reason.name === 'TimeoutError'", 'R12')), [], 'R12 (residual declarado, D2)')
})

const A3C = `export function Tela() {
  const [phase, setPhase] = useState('idle')
  const [error, setError] = useState(null)
  return (
    <section>
      {(phase === 'idle' || phase === 'error') && (
        <button type="button" onClick={() => void extract()} disabled={disabled}>
          Extrair parâmetros gratuitamente
        </button>
      )}
      {error && (
        <div role="alert">
          <p>{error}</p>
        </div>
      )}
    </section>
  )
}
`
const A3P = `export default function Pagina() {
  return (
    <div>
      <LaudoUploader petId={petId} />
      <ManualExamForm petId={petId} petSpecies={pet.especie} />
    </div>
  )
}
`
const A3C_BUTTON = "      {(phase === 'idle' || phase === 'error') && (\n        <button type=\"button\" onClick={() => void extract()} disabled={disabled}>\n          Extrair parâmetros gratuitamente\n        </button>\n      )}\n"
const A3C_ALERT = '      {error && (\n        <div role="alert">\n          <p>{error}</p>\n        </div>\n      )}\n'
const UPLOADER_TAG = '      <LaudoUploader petId={petId} />'
const MANUAL_TAG = '      <ManualExamForm petId={petId} petSpecies={pet.especie} />'
const OTHER_BLOCK_OPEN = "      {phase !== 'error' && (<>\n"
const OTHER_BLOCK_CLOSE = '      </>)}\n'

test('REL-FIX-031 AC3 (TEST-RF23-03): botão sem phase nem error nos atributos, alerta sob error && (, uma condição cada (D8), página sem condição', () => {
  assert.deepEqual(promiseProblems(A3C, A3P), [], 'A3c e A3p')
  const samples: Array<[string, string, string, string]> = [
    ['E1', mutate(A3C, 'disabled={disabled}', "disabled={disabled || phase === 'error'}"), A3P, '(k)'],
    ['E2', mutate(A3C, 'disabled={disabled}', 'disabled={disabled || error !== null}'), A3P, '(k)'],
    ['E3', mutate(A3C, 'disabled={disabled}', "disabled={disabled} hidden={phase === 'error'}"), A3P, '(k)'],
    ['E4', mutate(A3C, '      {error && (', "      {error && phase !== 'error' && ("), A3P, '(l)'],
    ['E5', mutate(A3C, '<p>{error}</p>', '<p>{String(error)}</p>'), A3P, '(l)'],
    ['E6', A3C, mutate(A3P, MANUAL_TAG, '      {false && <ManualExamForm petId={petId} petSpecies={pet.especie} />}'), '(m)'],
    ['E7', A3C, mutate(A3P, UPLOADER_TAG, '      {pet && <LaudoUploader petId={petId} />}'), '(m)'],
    ['E8', A3C, mutate(A3P, MANUAL_TAG, '      {pet.especie ? <ManualExamForm petId={petId} petSpecies={pet.especie} /> : null}'), '(m)'],
    ['E9', mutate(A3C, A3C_ALERT, `${OTHER_BLOCK_OPEN}${A3C_ALERT}${OTHER_BLOCK_CLOSE}`), A3P, '(l)'],
    ['E10', mutate(A3C, A3C_BUTTON, `${OTHER_BLOCK_OPEN}${A3C_BUTTON}${OTHER_BLOCK_CLOSE}`), A3P, '(k)'],
    // Amostras do @dev (mutantes do verificador): falha fechada sem <button> e sem a tag na página, e
    // condição fora de chaves no JSX (só ?: ou só &&) ou chaves sem condição em volta da tag.
    ['E11 (dev)', mutate(mutate(A3C, '<button type="button"', '<span role="button"'), '</button>', '</span>'), A3P, '(k)'],
    ['E12 (dev)', A3C, mutate(mutate(A3P, '  return (\n', '  return pet ? (\n'), '\n  )\n}', '\n  ) : null\n}'), '(m)'],
    ['E13 (dev)', A3C, mutate(A3P, '  return (\n', '  return pet && (\n'), '(m)'],
    ['E14 (dev)', A3C, mutate(A3P, MANUAL_TAG, '      {mostrarSe(pet, <ManualExamForm petId={petId} petSpecies={pet.especie} />)}'), '(m)'],
    ['E15 (dev)', A3C, mutate(A3P, `${MANUAL_TAG}\n`, ''), '(m)'],
    // AC17 (TEST-RF31-04 e DOC-RF31-01): ?: e || no caminho da D8 (seguram V06 e V05) e alerta sob ternário.
    ['E16', mutate(A3C, A3C_ALERT, `      {phase === 'error' ? null : (<>\n${A3C_ALERT}${OTHER_BLOCK_CLOSE}`), A3P, '(l)'],
    ['E17', mutate(A3C, A3C_BUTTON, `      {oculto || (<>\n${A3C_BUTTON}${OTHER_BLOCK_CLOSE}`), A3P, '(k)'],
    ['E18', mutate(mutate(A3C, '      {error && (', '      {error ? ('), '        </div>\n      )}\n', '        </div>\n      ) : null}\n'), A3P, '(l)'],
  ]
  for (const [label, componentSource, pageSource, tag] of samples) {
    const problems = promiseProblems(componentSource, pageSource)
    assertCaught(problems, tag, label)
    assertFindingShape(problems, ['(k)', '(l)', '(m)'], [COMPONENT, LAUDOS_PAGE], [componentSource, pageSource], label)
  }
  // E10: o (h) de hoje segue aprovando; quem acusa é a contagem de condições do (k).
  assert.ok(!promiseProblems(samples[9][1], A3P).some((problem) => problem.startsWith('(h)')), 'E10 não cai no (h)')
  // E18 (DOC-RF31-01): a mensagem do (l) diz o operador achado e o esperado, sem se contradizer.
  const e18 = promiseProblems(samples[17][1], A3P).filter((problem) => problem.startsWith('(l)'))
  assert.ok(e18.some((problem) => problem.includes('?:') && problem.includes('error && (')), `E18: mensagem sem o operador ?: e sem error && (: ${e18.join(' ; ')}`)
  assert.ok(e18.every((problem) => !problem.includes('esperada error,')), `E18: mensagem contraditória: ${e18.join(' ; ')}`)

  // Fonte real alterado: `promiseProblems` (o mesmo do teste sobre o fonte real) acusa a tag de cada mutante.
  const component = read(COMPONENT)
  const page = read(LAUDOS_PAGE)
  const buttonFrom = '          disabled={disabled}\n          className="flex min-h-11 w-full items-center'
  const alertFrom = '      {error && (\n        <div className="flex items-start gap-2 rounded-xl border border-amber-200'
  const mutants: Array<[string, string, string, string]> = [
    ['Q20', mutate(component, buttonFrom, "          disabled={disabled || phase === 'error'}\n          className=\"flex min-h-11 w-full items-center"), page, '(k)'],
    ['R14', mutate(component, buttonFrom, '          disabled={disabled || error !== null}\n          className="flex min-h-11 w-full items-center'), page, '(k)'],
    ['R15', mutate(component, buttonFrom, "          disabled={disabled}\n          hidden={phase === 'error'}\n          className=\"flex min-h-11 w-full items-center"), page, '(k)'],
    ['Q21', mutate(component, alertFrom, "      {error && phase !== 'error' && (\n        <div className=\"flex items-start gap-2 rounded-xl border border-amber-200"), page, '(l)'],
    ['R16', mutate(component, alertFrom, "      {error && phase !== 'saving' && (\n        <div className=\"flex items-start gap-2 rounded-xl border border-amber-200"), page, '(l)'],
    ['Q22', component, mutate(page, MANUAL_TAG, '      {false && <ManualExamForm petId={petId} petSpecies={pet.especie} />}'), '(m)'],
    ['R17', component, mutate(page, UPLOADER_TAG, '      {pet && <LaudoUploader petId={petId} />}'), '(m)'],
    ['R18', component, mutate(page, MANUAL_TAG, '      {pet.especie ? <ManualExamForm petId={petId} petSpecies={pet.especie} /> : null}'), '(m)'],
  ]
  for (const [label, componentSource, pageSource, tag] of mutants) {
    const problems = promiseProblems(componentSource, pageSource)
    assertCaught(problems, tag, label)
    assertFindingShape(problems, ['(k)', '(l)', '(m)'], [COMPONENT, LAUDOS_PAGE], [componentSource, pageSource], label)
  }
})

const A4 = `import { PDF_MAX_OCR_PAGES, PdfExtractionError } from './pdf-extraction-error.ts'
const MAX_PDF_BYTES = 10 * 1024 * 1024
export async function extractLocalDraftFromPdf(file: File) {
  const pdf = await abrir(file)
  const digitalDraft = ler(pdf)
  if (digitalDraft.items.length > 0) {
    return digitalDraft
  }
  if (pdf.numPages > PDF_MAX_OCR_PAGES) {
    throw new PdfExtractionError('PDF_SCANNED_TOO_MANY_PAGES')
  }
  const ocr = await openLocalOcrSession(file, pdf.numPages)
  return ocr
}
`
const A4_OCR_BLOCK = "  if (pdf.numPages > PDF_MAX_OCR_PAGES) {\n    throw new PdfExtractionError('PDF_SCANNED_TOO_MANY_PAGES')\n  }\n"
const A4_DIGITAL = '  const digitalDraft = ler(pdf)\n'
const A4_OCR = '  const ocr = await openLocalOcrSession(file, pdf.numPages)\n'

test('REL-FIX-031 AC4 (TEST-RF23-04): throw do OCR entre return digitalDraft e openLocalOcrSession(, MAX_PDF_BYTES de 10 MB pela AST', () => {
  assert.deepEqual(orderAndSizeProblems(EXTRACTOR, A4), [], 'A4')
  assert.deepEqual(orderAndSizeProblems(EXTRACTOR, mutate(A4, '10 * 1024 * 1024', '10_485_760')), [], 'OK2')
  // AC17 (TEST-RF31-04): parênteses no cálculo seguem aceitos (segura a V09).
  assert.deepEqual(orderAndSizeProblems(EXTRACTOR, mutate(A4, '10 * 1024 * 1024', '(10 * 1024) * 1024')), [], 'OK3')
  assert.deepEqual(orderAndSizeProblems(EXTRACTOR, read(EXTRACTOR)), [], 'fonte real')
  const samples: Array<[string, string, string]> = [
    ['E1', mutate(mutate(A4, A4_OCR_BLOCK, ''), A4_DIGITAL, `${A4_OCR_BLOCK}${A4_DIGITAL}`), '(d)'],
    ['E2', mutate(mutate(A4, A4_OCR_BLOCK, ''), A4_OCR, `${A4_OCR}${A4_OCR_BLOCK}`), '(d)'],
    ['E3', mutate(A4, '10 * 1024 * 1024', '20 * 1024 * 1024'), '(e)'],
    ['E4', mutate(A4, 'const MAX_PDF_BYTES = 10 * 1024 * 1024', 'const LIMITE = 10 * 1024 * 1024\nconst MAX_PDF_BYTES = LIMITE'), '(e)'],
    ['E5', mutate(A4, 'const MAX_PDF_BYTES = 10 * 1024 * 1024\n', ''), '(e)'],
    // Amostra do @dev (mutante do verificador): sem o `return digitalDraft`, falha fechada.
    ['E6 (dev)', mutate(A4, '    return digitalDraft\n', '    return { ...digitalDraft }\n'), '(d)'],
  ]
  for (const [label, altered, tag] of samples) {
    const problems = orderAndSizeProblems(EXTRACTOR, altered)
    assertCaught(problems, tag, label)
    assertFindingShape(problems, ['(d)', '(e)'], [EXTRACTOR], [altered], label)
  }

  // Fonte real alterado: `extractorProblems` (o mesmo do teste sobre o fonte real) acusa; R20 segue aceito.
  const source = read(EXTRACTOR)
  const ocrBlock = "    if (pdf.numPages > PDF_MAX_OCR_PAGES) {\n      throw new PdfExtractionError('PDF_SCANNED_TOO_MANY_PAGES')\n    }\n\n"
  const digital = "    const digitalDraft = parseLocalLabText(digitalPages, 'pdf-text')\n"
  const ocr = '    const ocr = await openLocalOcrSession(options, pdf.numPages)\n'
  const mutants: Array<[string, string, string]> = [
    ['Q12', mutate(mutate(source, ocrBlock, ''), digital, `${ocrBlock}${digital}`), '(d)'],
    ['R21', mutate(source, `${ocrBlock}${ocr}`, `${ocr}${ocrBlock}`), '(d)'],
    ['Q13', withMaxPdfBytes(source, '20 * 1024 * 1024', 'Q13'), '(e)'],
    ['R19', withMaxPdfBytes(source, '10 * 1024 * 1000', 'R19'), '(e)'],
    ['R22', withMaxPdfBytes(source, '5 * 1024 * 1024', 'R22'), '(e)'],
  ]
  for (const [label, altered, tag] of mutants) {
    const problems = extractorProblems(altered)
    assertCaught(problems, tag, label)
    assertFindingShape(problems, ['(d)', '(e)'], [EXTRACTOR], [altered], label)
  }
  assert.deepEqual(extractorProblems(withMaxPdfBytes(source, '10_485_760', 'R20')), [], 'R20 (equivalente)')
})

const A5 = A2.replace('async function extract() {\n', 'async function extract() {\n  setError(null)\n')

test('REL-FIX-031 AC14 (TEST-RF31-02): extract() limpa o aviso anterior antes do try e o ramo do PDF sempre mostra a mensagem', () => {
  assert.notEqual(A5, A2)
  assert.deepEqual(extractStateProblems(A5), [], 'A5')
  assert.deepEqual(extractStateProblems(mutate(A5, "      setPhase(cancelled ? 'idle' : 'error')\n      setError(message)\n", "      setError(message)\n      setPhase(cancelled ? 'idle' : 'error')\n")), [], 'OK1 (forma do S01)')
  assert.deepEqual(extractStateProblems(read(COMPONENT)), [], 'fonte real')
  const samples: Array<[string, string, string]> = [
    ['E1', A2, '(p)'],
    ['E2', mutate(A5, '      setError(message)\n', '      if (!cancelled) setError(message)\n'), '(q)'],
    ['E3', mutate(A5, 'async function extract() {', 'async function extrair() {'), '(0)'],
    // Amostras do @dev (mutantes do verificador): segundo setError(message) e extract() sem try.
    ['E4 (dev)', mutate(A5, '      setError(message)\n', '      setError(message)\n      setError(message)\n'), '(q)'],
    ['E5 (dev)', 'async function extract() {\n  setError(null)\n  setDraft(await extractLocalDraftFromPdf(file, options))\n}\n', '(p)'],
  ]
  for (const [label, altered, tag] of samples) {
    const problems = extractStateProblems(altered)
    assertCaught(problems, tag, label)
    assertFindingShape(problems, ['(p)', '(q)', '(0)'], [COMPONENT], [altered], label)
  }

  // Fonte real alterado: o verificador do AC6 (`extractProblems`, o mesmo do teste sobre o fonte real) acusa.
  const source = read(COMPONENT)
  const reset = "    setPhase('extracting')\n    setError(null)\n    setConfirmed(false)\n"
  const mutants: Array<[string, string, string]> = [
    ['S02', mutate(source, reset, "    setPhase('extracting')\n    setConfirmed(false)\n"), '(p)'],
    ['S02b', mutate(mutate(source, reset, "    setPhase('extracting')\n    setConfirmed(false)\n"), '      setDraft(extracted)\n', '      setDraft(extracted)\n      setError(null)\n'), '(p)'],
    ['S16', mutate(source, '        setError(message)\n', '        if (!cancelled) setError(message)\n'), '(q)'],
  ]
  for (const [label, altered, tag] of mutants) {
    const problems = extractProblems(altered)
    assertCaught(problems, tag, label)
    assertFindingShape(problems, ['(p)', '(q)'], [COMPONENT], [altered], label)
  }
})

/**
 * O atributo `onClick` do botão de extração, achado pela AST: a refatoração equivalente OK4
 * (`onClick={() => { void extract() }}`) aplicada ao fonte não derruba este autoteste por âncora.
 */
function withRetryClick(source: string, text: string, label: string) {
  const label0 = descendants(parse(COMPONENT, source)).find((node) => ts.isJsxText(node) && node.text.includes('Extrair parâmetros gratuitamente'))
  const button = label0?.parent
  const click = button && ts.isJsxElement(button)
    ? button.openingElement.attributes.properties.find((attribute) => ts.isJsxAttribute(attribute) && attribute.name.getText() === 'onClick')
    : undefined
  const variant = replaceNode(source, click, text, label)
  return sameAsStory(source, variant, click, 'onClick={() => void extract()}', '          onClick={() => void extract()}\n', `          ${text}\n`, label)
}

test('REL-FIX-031 AC15 (TEST-RF31-03): o botão de extração chama extract() e o alerta tem role="alert"', () => {
  assert.deepEqual(promiseProblems(mutate(A3C, 'onClick={() => void extract()}', 'onClick={() => { void extract() }}'), A3P), [], 'OK4')
  const samples: Array<[string, string, string]> = [
    ['E19', mutate(A3C, 'onClick={() => void extract()}', 'onClick={() => void cancelar()}'), '(k)'],
    ['E20', mutate(A3C, '<div role="alert">', '<div>'), '(l)'],
    // Amostra do @dev (mutante do verificador): role com outro valor não anuncia o erro.
    ['E21 (dev)', mutate(A3C, '<div role="alert">', '<div role="status">'), '(l)'],
  ]
  for (const [label, altered, tag] of samples) {
    const problems = promiseProblems(altered, A3P)
    assertCaught(problems, tag, label)
    assertFindingShape(problems, ['(k)', '(l)'], [COMPONENT], [altered], label)
  }

  // Fonte real alterado: `promiseProblems` (o mesmo do teste sobre o fonte real) acusa.
  const component = read(COMPONENT)
  const page = read(LAUDOS_PAGE)
  const mutants: Array<[string, string, string]> = [
    ['S08', withRetryClick(component, 'onClick={cancelExtraction}', 'S08'), '(k)'],
    ['S07', mutate(component, ' dark:text-amber-200" role="alert">', ' dark:text-amber-200">'), '(l)'],
  ]
  for (const [label, altered, tag] of mutants) {
    const problems = promiseProblems(altered, page)
    assertCaught(problems, tag, label)
    assertFindingShape(problems, ['(k)', '(l)'], [COMPONENT], [altered, page], label)
  }
})

// ---------------------------------------------------------------------------
// REL-FIX-038 (B-86): o aviso de erro da leitura local não pode ser apagado,
// escondido nem travado (TEST-RF31-05 e 06 do gate da REL-FIX-031). Regras novas,
// por acréscimo, com as tags (p), (q), (l) e (k) e a forma de `finding()`.
// Limite declarado (AC6): esconder por classe CSS (N03, N11), o abort() extra no
// onClick (N07), await pendente no catch (B11) e indireção por variável local.
// ---------------------------------------------------------------------------

/** Verdadeiro se há uma função entre o nó e `root` (sem contar `root`). */
function insideNestedFunction(node: ts.Node, root: ts.Node) {
  for (let current = node.parent; current && current !== root; current = current.parent) {
    if (ts.isFunctionLike(current)) return true
  }
  return false
}

function isWithin(node: ts.Node, root: ts.Node | undefined) {
  for (let current: ts.Node | undefined = node; current; current = current.parent) if (current === root) return true
  return false
}

/** Nome da função declarada mais próxima, para a mensagem. */
function ownerName(node: ts.Node) {
  for (let current = node.parent; current; current = current.parent) {
    if (ts.isFunctionDeclaration(current) && current.name) return `${current.name.text}()`
  }
  return 'o componente'
}

const ERROR_CALL_FIX = 'use só setError(null) antes do try de extract(), as duas mensagens do catch e as duas do salvamento'

/** AC1 (TEST-RF31-05, D2 do @po), tag (p): lista fechada de chamadas a `setError` no componente inteiro. */
function errorCallProblems(source: string): string[] {
  const sf = parse(COMPONENT, source)
  const functions = functionsNamed(sf, 'extract')
  if (functions.length !== 1 || !functions[0].body) {
    return [finding('p', COMPONENT, null, `${functions.length} funções extract() com corpo, esperado 1`, 'mantenha uma só extract() ou ajuste este guardrail na mesma mudança')]
  }
  const extract = functions[0]
  const body = functions[0].body
  const tryIndex = body.statements.findIndex(ts.isTryStatement)
  const extractCatches = descendants(body).filter((node): node is ts.CatchClause => ts.isCatchClause(node) && !insideNestedFunction(node, body))
  const saves = functionsNamed(sf, 'saveReviewedResults')
  const saveBody = saves.length === 1 ? saves[0].body : undefined
  const problems: string[] = []
  const seen = new Map<string, number>()

  for (const node of descendants(sf)) {
    if (!ts.isIdentifier(node) || node.text !== 'setError') continue
    const parent = node.parent
    // A ligação do useState: `const [error, setError] = useState(...)`.
    const declaration = parent.parent?.parent
    if (ts.isBindingElement(parent) && parent.name === node && ts.isArrayBindingPattern(parent.parent)
      && declaration && ts.isVariableDeclaration(declaration) && declaration.initializer !== undefined
      && ts.isCallExpression(declaration.initializer) && flat(declaration.initializer.expression) === 'useState') continue
    if (!ts.isCallExpression(parent) || parent.expression !== node) {
      problems.push(finding('p', COMPONENT, node, `setError usado fora de chamada direta em ${ownerName(node)}: ${excerpt(parent)}`,
        'chame setError(...) direto; sem alias, argumento, propriedade nem retorno'))
      continue
    }
    const text = flat(parent)
    let place: string | null = null
    if (isWithin(parent, extract) && !insideNestedFunction(parent, body)) {
      const statement = parent.parent
      if (text === 'setError(null)' && ts.isExpressionStatement(statement) && statement.parent === body
        && tryIndex >= 0 && body.statements.indexOf(statement) < tryIndex) place = 'reset'
      else if (['setError(message)', 'setError(photoErrorMessage(reason))'].includes(text)
        && extractCatches.some((clause) => isWithin(parent, clause))) place = text
    } else if (saveBody && isWithin(parent, saveBody) && !insideNestedFunction(parent, saveBody)
      && ['setError(null)', 'setError(localSaveFailureMessage(reason))'].includes(text)) {
      place = `save ${text}`
    }
    if (place === null) {
      problems.push(finding('p', COMPONENT, parent, `${excerpt(parent)} em ${ownerName(parent)}, fora da lista fechada`, ERROR_CALL_FIX))
      continue
    }
    const count = (seen.get(place) ?? 0) + 1
    seen.set(place, count)
    if (count > 1) problems.push(finding('p', COMPONENT, parent, `${excerpt(parent)} repetido em ${ownerName(parent)}`, ERROR_CALL_FIX))
  }
  const resets = seen.get('reset') ?? 0
  if (resets !== 1) {
    problems.push(finding('p', COMPONENT, tryIndex >= 0 ? body.statements[tryIndex] : extract, `${resets} setError(null) direto antes do try de extract(), esperado 1`, ERROR_CALL_FIX))
  }
  return problems
}

/** AC3 (TEST-RF31-06, D4 do @po), tag (q): nenhum `return` nem `throw` em catch de extract(), fora de função aninhada. */
function catchExitProblems(source: string): string[] {
  const sf = parse(COMPONENT, source)
  const functions = functionsNamed(sf, 'extract')
  if (functions.length !== 1 || !functions[0].body) {
    return [finding('q', COMPONENT, null, `${functions.length} funções extract() com corpo, esperado 1`, 'mantenha uma só extract() ou ajuste este guardrail na mesma mudança')]
  }
  const body = functions[0].body
  const problems: string[] = []
  for (const clause of descendants(body).filter(ts.isCatchClause)) {
    if (insideNestedFunction(clause, body)) continue
    for (const node of descendants(clause.block)) {
      if ((ts.isReturnStatement(node) || ts.isThrowStatement(node)) && !insideNestedFunction(node, clause.block)) {
        problems.push(finding('q', COMPONENT, node, `saída antes do aviso no catch de extract(): ${excerpt(node)}`,
          'sem return nem throw no catch de extract(); toda falha chega a setError(...) e ao botão'))
      }
    }
  }
  return problems
}

const HIDING_ATTRIBUTES: ReadonlyArray<string> = ['hidden', 'aria-hidden', 'inert', 'style']
const LIVE_VALUES: ReadonlyArray<string> = ['assertive', 'polite']

/** D3 do @po: atributos que escondem, calam ou travam um elemento; `names` são identificadores proibidos no valor. */
function hidingAttributeProblems(tag: string, element: ts.JsxOpeningLikeElement, where: string, names: ReadonlyArray<string>, live: boolean, fix: string) {
  const problems: string[] = []
  for (const attribute of element.attributes.properties) {
    if (ts.isJsxSpreadAttribute(attribute)) {
      problems.push(finding(tag, COMPONENT, attribute, `atributo espalhado em ${where}: ${excerpt(attribute)}`, fix))
      continue
    }
    const name = attribute.name.getText()
    const value = attribute.initializer
    const usesName = [attribute, ...descendants(attribute)].find((node) => ts.isIdentifier(node) && names.includes(node.text))
    if (HIDING_ATTRIBUTES.includes(name)) {
      problems.push(finding(tag, COMPONENT, attribute, `atributo ${name} em ${where}: ${excerpt(attribute)}`, fix))
    } else if (live && name === 'aria-live' && !(value !== undefined && ts.isStringLiteral(value) && LIVE_VALUES.includes(value.text))) {
      problems.push(finding(tag, COMPONENT, attribute, `aria-live fora de "assertive" ou "polite" em ${where}: ${excerpt(attribute)}`, fix))
    } else if (usesName) {
      problems.push(finding(tag, COMPONENT, attribute, `atributo de ${where} usa ${(usesName as ts.Identifier).text}: ${excerpt(attribute)}`, fix))
    }
  }
  return problems
}

/** AC2 (TEST-RF31-05, D3 do @po), tag (l): nada esconde nem cala o alerta entre o <p>{error}</p> (inclusive) e a condição. */
function alertHidingProblems(source: string): string[] {
  const sf = parse(COMPONENT, source)
  const shown = descendants(sf).filter((node) => ts.isJsxExpression(node) && node.expression !== undefined
    && ts.isIdentifier(node.expression) && node.expression.text === 'error' && ts.isJsxElement(node.parent))
  if (shown.length !== 1) {
    return [finding('l', COMPONENT, shown[1] ?? null, `${shown.length} lugares que mostram {error}, esperado 1 (o <p>{error}</p> do alerta)`,
      'mostre o erro num só <p>{error}</p> dentro do alerta')]
  }
  const fix = 'o alerta fica visível e anunciado em erro: sem hidden, aria-hidden, inert, style, espalhado nem phase'
  const problems: string[] = []
  for (let current: ts.Node = shown[0].parent; current && !isConditional(current) && !ts.isReturnStatement(current); current = current.parent) {
    if (ts.isJsxElement(current)) {
      const where = `<${current.openingElement.tagName.getText()}> do alerta`
      problems.push(...hidingAttributeProblems('l', current.openingElement, where, ['phase'], true, fix))
    }
  }
  return problems
}

/** D8 do @po: só identificadores (fora undefined, NaN e Infinity), `!`, `&&`, `||`, `??` e parênteses. */
function plainDisabledExpression(expression: ts.Expression): boolean {
  if (ts.isIdentifier(expression)) return !['undefined', 'NaN', 'Infinity'].includes(expression.text)
  if (ts.isParenthesizedExpression(expression)) return plainDisabledExpression(expression.expression)
  if (ts.isPrefixUnaryExpression(expression) && expression.operator === ts.SyntaxKind.ExclamationToken) return plainDisabledExpression(expression.operand)
  if (ts.isBinaryExpression(expression) && CONDITIONAL_OPERATORS.has(expression.operatorToken.kind)) {
    return plainDisabledExpression(expression.left) && plainDisabledExpression(expression.right)
  }
  return false
}

/** AC4 (TEST-RF31-06, D3 e D8 do @po), tag (k): o botão de extração não fica travado nem escondido. */
function retryButtonProblems(source: string): string[] {
  const sf = parse(COMPONENT, source)
  const labels = descendants(sf).filter((node) => ts.isJsxText(node) && node.text.includes('Extrair parâmetros gratuitamente'))
  let button: ts.Node | undefined = labels.length === 1 ? labels[0].parent : undefined
  while (button && !(ts.isJsxElement(button) && button.openingElement.tagName.getText() === 'button')) button = button.parent
  if (labels.length !== 1 || !button || !ts.isJsxElement(button)) {
    return [finding('k', COMPONENT, labels[0] ?? null, `${labels.length} textos "Extrair parâmetros gratuitamente" dentro de <button>, esperado 1`,
      'mantenha um só <button> com esse texto ou ajuste este guardrail na mesma mudança')]
  }
  const problems: string[] = []
  const opening = button.openingElement
  for (const attribute of opening.attributes.properties) {
    if (!ts.isJsxAttribute(attribute) || attribute.name.getText() !== 'disabled') continue
    const value = attribute.initializer
    const expression = value !== undefined && ts.isJsxExpression(value) ? value.expression : undefined
    const usesProp = expression !== undefined && [expression, ...descendants(expression)].some((node) => ts.isIdentifier(node) && node.text === 'disabled')
    if (!expression || !plainDisabledExpression(expression) || !usesProp) {
      problems.push(finding('k', COMPONENT, attribute, `disabled do botão de extração fora da forma: ${excerpt(attribute)}`,
        'disabled só com identificadores, !, &&, || e ??, incluindo a prop disabled, como disabled={disabled}'))
    }
  }
  problems.push(...hidingAttributeProblems('k', opening, '<button> de extração', [], false,
    'o botão fica visível e ativo em idle e em erro: sem hidden, aria-hidden, inert, style nem atributo espalhado'))
  return problems
}

/** REL-FIX-038: insere `text` numa posição achada pela AST (os mutantes do fonte real não usam trecho de texto). */
function insertAt(source: string, position: number | undefined, text: string, label: string) {
  assert.ok(position !== undefined && position >= 0, `${label}: ponto de inserção não encontrado pela AST`)
  return source.slice(0, position) + text + source.slice(position)
}

/** Pontos do fonte real usados pelos mutantes e pelas refatorações da REL-FIX-038, achados pela AST. */
function rf38Points(source: string) {
  const sf = parse(COMPONENT, source)
  const nodes = descendants(sf)
  const extract = functionsNamed(sf, 'extract')[0]
  const statements = extract?.body?.statements ?? ts.factory.createNodeArray<ts.Statement>()
  const tryStatement = statements.find(ts.isTryStatement)
  const finallyStatements = tryStatement?.finallyBlock?.statements
  const direct = (text: string) => statements.find((statement) => ts.isExpressionStatement(statement) && flat(statement.expression) === text)
  const showMessage = extract ? callsTo(descendants(extract), 'setError').find((call) => flat(call) === 'setError(message)') : undefined
  const cancelStatements = functionsNamed(sf, 'cancelExtraction')[0]?.body?.statements
  const effect = nodes.find((node): node is ts.ExpressionStatement => ts.isExpressionStatement(node)
    && ts.isCallExpression(node.expression) && flat(node.expression.expression) === 'useEffect')
  const shown = nodes.find((node) => ts.isJsxExpression(node) && node.expression !== undefined
    && ts.isIdentifier(node.expression) && node.expression.text === 'error' && ts.isJsxElement(node.parent))
  const paragraph = shown && ts.isJsxElement(shown.parent) ? shown.parent : undefined
  const attributeOf = (element: ts.JsxOpeningLikeElement | undefined, name: string) => element?.attributes.properties
    .find((attribute): attribute is ts.JsxAttribute => ts.isJsxAttribute(attribute) && attribute.name.getText() === name)
  let alert: ts.Node | undefined = paragraph
  while (alert && !(ts.isJsxElement(alert) && attributeOf(alert.openingElement, 'role')?.getText() === 'role="alert"')) alert = alert.parent
  const alertElement = alert && ts.isJsxElement(alert) ? alert : undefined
  const icon = alertElement?.children.find((child): child is ts.JsxSelfClosingElement => ts.isJsxSelfClosingElement(child))
  const label = nodes.find((node) => ts.isJsxText(node) && node.text.includes('Extrair parâmetros gratuitamente'))
  let button: ts.Node | undefined = label?.parent
  while (button && !(ts.isJsxElement(button) && button.openingElement.tagName.getText() === 'button')) button = button.parent
  const buttonOpening = button && ts.isJsxElement(button) ? button.openingElement : undefined
  return {
    finallyEnd: finallyStatements?.[finallyStatements.length - 1]?.getEnd(),
    afterTry: tryStatement?.getEnd(),
    beforeShow: showMessage && ts.isExpressionStatement(showMessage.parent) ? showMessage.parent.getStart() : undefined,
    afterCancel: cancelStatements?.[cancelStatements.length - 1]?.getEnd(),
    afterEffect: effect?.getEnd(),
    reset: direct('setError(null)'),
    afterConfirm: direct('setConfirmed(false)')?.getEnd(),
    paragraphTag: paragraph?.openingElement.tagName.getEnd(),
    alertFirst: alertElement?.openingElement.attributes.properties[0]?.getStart(),
    afterRole: attributeOf(alertElement?.openingElement, 'role')?.getEnd(),
    iconClass: attributeOf(icon, 'className'),
    disabled: attributeOf(buttonOpening, 'disabled'),
    afterType: attributeOf(buttonOpening, 'type')?.getEnd(),
  }
}

const A5_END = '    }\n  }\n}\n'
const A5_FINALLY = mutate(A5, A5_END, '    }\n  } finally {\n    liberar()\n  }\n}\n')
const A5_RELEASE = '    liberar()\n'
const A5_CATCH = '  } catch (reason) {\n'

test('REL-FIX-038 AC1 (TEST-RF31-05): setError só nas cinco chamadas conhecidas, sempre como chamada direta (N06, N12, B01 a B03, B13)', () => {
  assert.deepEqual(errorCallProblems(read(COMPONENT)), [], 'fonte real')
  assert.deepEqual(errorCallProblems(A5), [], 'A5')
  assert.deepEqual(errorCallProblems(A5_FINALLY), [], 'A5 com finally')
  assert.deepEqual(errorCallProblems(mutate(A5, "      setPhase(cancelled ? 'idle' : 'error')\n      setError(message)\n", "      setError(message)\n      setPhase(cancelled ? 'idle' : 'error')\n")), [], 'OK1 (forma do S01)')
  const save = 'function saveReviewedResults() {\n  setError(null)\n  try {\n    enviar()\n  } catch (reason) {\n    setError(localSaveFailureMessage(reason))\n  }\n}\n'
  assert.deepEqual(errorCallProblems(`const [error, setError] = useState(null)\n${A5}${save}`), [], 'OK2 (useState e salvamento)')
  const samples: Array<[string, string]> = [
    ['N06 finally', mutate(A5_FINALLY, A5_RELEASE, `${A5_RELEASE}    setError(null)\n`)],
    ['N12 finally', mutate(A5_FINALLY, A5_RELEASE, `${A5_RELEASE}    if (phase === 'error') setError(null)\n`)],
    ["setError('') no finally", mutate(A5_FINALLY, A5_RELEASE, `${A5_RELEASE}    setError('')\n`)],
    ['setError(() => null) no finally', mutate(A5_FINALLY, A5_RELEASE, `${A5_RELEASE}    setError(() => null)\n`)],
    ['setError(null) depois do try', mutate(A5, A5_END, '    }\n  }\n  setError(null)\n}\n')],
    ['setError(null) no catch', mutate(A5, '      setError(message)\n', '      setError(message)\n      setError(null)\n')],
    ['B01 alias no finally', mutate(A5_FINALLY, A5_RELEASE, `${A5_RELEASE}    const limpar = setError\n    limpar(null)\n`)],
    ['B02b useEffect', `${A5}useEffect(() => { if (phase === 'error') queueMicrotask(() => setError(null)) }, [phase])\n`],
    ['B03 queueMicrotask no finally', mutate(A5_FINALLY, A5_RELEASE, `${A5_RELEASE}    queueMicrotask(() => setError(null))\n`)],
    ['B13 cancelExtraction', `${A5}function cancelExtraction() {\n  controllerRef.current?.abort()\n  setError(null)\n}\n`],
  ]
  for (const [label, altered] of samples) {
    const problems = errorCallProblems(altered)
    assertCaught(problems, '(p)', label)
    assertFindingShape(problems, ['(p)'], [COMPONENT], [altered], label)
  }

  // Fonte real alterado pela AST: o verificador do teste sobre o fonte real acusa (p).
  const source = read(COMPONENT)
  const at = rf38Points(source)
  const mutants: Array<[string, string]> = [
    ['N06', insertAt(source, at.finallyEnd, '\n      setError(null)', 'N06')],
    ['N12', insertAt(source, at.finallyEnd, "\n      if (phase === 'error') setError(null)", 'N12')],
    ['N06b', insertAt(source, at.finallyEnd, "\n      setError('')", 'N06b')],
    ['N06c', insertAt(source, at.finallyEnd, '\n      setError(() => null)', 'N06c')],
    ['N06d', insertAt(source, at.afterTry, '\n    setError(null)', 'N06d')],
    ['B01', insertAt(source, at.finallyEnd, '\n      const limpar = setError\n      limpar(null)', 'B01')],
    ['B02', insertAt(source, at.afterEffect, "\n  useEffect(() => { if (phase === 'error') setError(null) }, [phase])", 'B02')],
    ['B02b', insertAt(source, at.afterEffect, "\n  useEffect(() => { if (phase === 'error') queueMicrotask(() => setError(null)) }, [phase])", 'B02b')],
    ['B03', insertAt(source, at.finallyEnd, '\n      queueMicrotask(() => setError(null))', 'B03')],
    ['B13', insertAt(source, at.afterCancel, '\n    setError(null)', 'B13')],
  ]
  for (const [label, altered] of mutants) {
    const problems = errorCallProblems(altered)
    assertCaught(problems, '(p)', label)
    assertFindingShape(problems, ['(p)'], [COMPONENT], [altered], label)
  }
})

test('REL-FIX-038 AC2 (TEST-RF31-05): nada esconde nem cala o alerta entre o <p>{error}</p> e a condição (N02, N02b, N08, B04x a B06, B12)', () => {
  // AC6: esconder por classe CSS (N03, N11) não é visto aqui; limite declarado (Riscos 3, D5).
  assert.deepEqual(alertHidingProblems(read(COMPONENT)), [], 'fonte real')
  assert.deepEqual(alertHidingProblems(A3C), [], 'A3C')
  const alert = '<div role="alert">'
  const good: Array<[string, string]> = [
    ['aria-live="assertive"', '<div role="alert" aria-live="assertive">'],
    ['aria-live="polite"', '<div role="alert" aria-live="polite">'],
    ['className sem hidden', '<div className="rounded-xl border" role="alert">'],
    ['id', '<div role="alert" id="erro-leitura-local">'],
    ['data-testid', '<div role="alert" data-testid="erro-leitura">'],
  ]
  for (const [label, text] of good) assert.deepEqual(alertHidingProblems(mutate(A3C, alert, text)), [], label)
  const samples: Array<[string, string]> = [
    ['hidden', mutate(A3C, alert, '<div role="alert" hidden>')],
    ["hidden={phase === 'error'}", mutate(A3C, alert, "<div role=\"alert\" hidden={phase === 'error'}>")],
    ['aria-hidden="true"', mutate(A3C, alert, '<div role="alert" aria-hidden="true">')],
    ['{...props}', mutate(A3C, alert, '<div role="alert" {...props}>')],
    ['hidden no <p>', mutate(A3C, '<p>{error}</p>', '<p hidden>{error}</p>')],
    ['style', mutate(A3C, alert, "<div role=\"alert\" style={{ display: 'none' }}>")],
    ['inert', mutate(A3C, alert, '<div role="alert" inert>')],
    ['aria-live="off"', mutate(A3C, alert, '<div role="alert" aria-live="off">')],
    ['className com phase', mutate(A3C, alert, "<div role=\"alert\" className={phase === 'error' ? 'x' : 'y'}>")],
  ]
  for (const [label, altered] of samples) {
    const problems = alertHidingProblems(altered)
    assertCaught(problems, '(l)', label)
    assertFindingShape(problems, ['(l)'], [COMPONENT], [altered], label)
  }

  const source = read(COMPONENT)
  const at = rf38Points(source)
  const mutants: Array<[string, string]> = [
    ['N02', insertAt(source, at.afterRole, ' hidden', 'N02')],
    ['N02b', insertAt(source, at.afterRole, " hidden={phase === 'error'}", 'N02b')],
    ['N08', insertAt(source, at.afterRole, ' aria-hidden="true"', 'N08')],
    ['B04x', insertAt(source, at.alertFirst, "style={{ display: 'none' }} ", 'B04x')],
    ['B05x', insertAt(source, at.alertFirst, 'inert ', 'B05x')],
    ['B06', insertAt(source, at.afterRole, ' aria-live="off"', 'B06')],
    ['B12', insertAt(source, at.paragraphTag, ' hidden', 'B12')],
  ]
  for (const [label, altered] of mutants) {
    const problems = alertHidingProblems(altered)
    assertCaught(problems, '(l)', label)
    assertFindingShape(problems, ['(l)'], [COMPONENT], [altered], label)
  }
})

test('REL-FIX-038 AC3 (TEST-RF31-06): nenhum return nem throw no catch de extract(), fora de função aninhada (N10)', () => {
  // AC6: um await pendente no catch (B11) não é visto aqui; limite declarado (Riscos 9).
  assert.deepEqual(catchExitProblems(read(COMPONENT)), [], 'fonte real')
  assert.deepEqual(catchExitProblems(A5), [], 'A5')
  assert.deepEqual(catchExitProblems(mutate(A5, A5_CATCH, `${A5_CATCH}    void [1].map((x) => { return x })\n`)), [], 'return em função aninhada')
  const samples: Array<[string, string]> = [
    ['N10 if (cancelled) return', mutate(A5, '      setError(message)\n', '      if (cancelled) return\n      setError(message)\n')],
    ['N10b return antes do if (photoImage)', mutate(A5, A5_CATCH, `${A5_CATCH}    if (error) return\n`)],
    ['throw no catch', mutate(A5, A5_CATCH, `${A5_CATCH}    throw reason\n`)],
    ['return no ramo da foto', mutate(A5, '      setError(photoErrorMessage(reason))\n', '      return\n')],
  ]
  for (const [label, altered] of samples) {
    const problems = catchExitProblems(altered)
    assertCaught(problems, '(q)', label)
    assertFindingShape(problems, ['(q)'], [COMPONENT], [altered], label)
  }

  const source = read(COMPONENT)
  const n10 = insertAt(source, rf38Points(source).beforeShow, 'if (cancelled) return\n        ', 'N10')
  assertCaught(catchExitProblems(n10), '(q)', 'N10')
  assertFindingShape(catchExitProblems(n10), ['(q)'], [COMPONENT], [n10], 'N10')
})

test('REL-FIX-038 AC4 (TEST-RF31-06): o botão de extração não fica travado nem escondido (N01, N01b, B07 a B09, B10x)', () => {
  // AC6: um abort() extra no onClick (N07) não é visto aqui; limite declarado (Riscos 3).
  assert.deepEqual(retryButtonProblems(read(COMPONENT)), [], 'fonte real')
  assert.deepEqual(retryButtonProblems(A3C), [], 'A3C')
  const disabled = 'disabled={disabled}'
  assert.deepEqual(retryButtonProblems(mutate(A3C, disabled, 'disabled={disabled || ocupado}')), [], 'disabled || ocupado')
  assert.deepEqual(retryButtonProblems(mutate(A3C, disabled, 'disabled={disabled || !emUso}')), [], 'disabled || !emUso')
  assert.deepEqual(retryButtonProblems(mutate(A3C, ` ${disabled}`, '')), [], 'sem disabled (fora do escopo)')
  const samples: Array<[string, string]> = [
    ['disabled', mutate(A3C, disabled, 'disabled')],
    ['disabled={true}', mutate(A3C, disabled, 'disabled={true}')],
    ['disabled="true"', mutate(A3C, disabled, 'disabled="true"')],
    ['disabled={disabled || true}', mutate(A3C, disabled, 'disabled={disabled || true}')],
    ['disabled={Boolean(1)}', mutate(A3C, disabled, 'disabled={Boolean(1)}')],
    ['disabled={ocupado}', mutate(A3C, disabled, 'disabled={ocupado}')],
    ['disabled={disabled || undefined}', mutate(A3C, disabled, 'disabled={disabled || undefined}')],
    ['{...{ disabled: true }}', mutate(A3C, disabled, '{...{ disabled: true }}')],
    ['hidden no botão', mutate(A3C, disabled, `${disabled} hidden`)],
    ['inert no botão', mutate(A3C, disabled, `${disabled} inert`)],
    ['style no botão', mutate(A3C, disabled, `${disabled} style={{ display: 'none' }}`)],
    ['aria-hidden no botão', mutate(A3C, disabled, `${disabled} aria-hidden="true"`)],
  ]
  for (const [label, altered] of samples) {
    const problems = retryButtonProblems(altered)
    assertCaught(problems, '(k)', label)
    assertFindingShape(problems, ['(k)'], [COMPONENT], [altered], label)
  }

  const source = read(COMPONENT)
  const at = rf38Points(source)
  const mutants: Array<[string, string]> = [
    ['N01', replaceNode(source, at.disabled, 'disabled', 'N01')],
    ['N01b', replaceNode(source, at.disabled, 'disabled={true}', 'N01b')],
    ['B07', replaceNode(source, at.disabled, 'disabled={disabled || true}', 'B07')],
    ['B08', replaceNode(source, at.disabled, 'disabled={Boolean(1)}', 'B08')],
    ['B09', replaceNode(source, at.disabled, '{...{ disabled: true }}', 'B09')],
    ['B10x', insertAt(source, at.afterType, '\n          hidden', 'B10x')],
  ]
  for (const [label, altered] of mutants) {
    const problems = retryButtonProblems(altered)
    assertCaught(problems, '(k)', label)
    assertFindingShape(problems, ['(k)'], [COMPONENT], [altered], label)
  }
})

test('REL-FIX-038 AC5 (TEST-RF31-06): amostras que seguram os mutantes W02, W03, W08 e W10 dos verificadores antigos', () => {
  const samples: Array<[string, string, string, (source: string) => string[]]> = [
    ['EW02 setError(null) só depois do try', mutate(A2, A5_END, '    }\n  }\n  setError(null)\n}\n'), '(p)', extractStateProblems],
    ['EW03 setError com texto antes do try', mutate(A2, 'async function extract() {\n', "async function extract() {\n  setError('aviso')\n"), '(p)', extractStateProblems],
    ['EW08a extractAll()', mutate(A3C, 'onClick={() => void extract()}', 'onClick={() => void extractAll()}'), '(k)', (source) => promiseProblems(source, A3P)],
    ["EW08b cancelar('extract')", mutate(A3C, 'onClick={() => void extract()}', "onClick={() => void cancelar('extract')}"), '(k)', (source) => promiseProblems(source, A3P)],
    ['EW10 role="alert" acima da condição', mutate(mutate(A3C, '<section>', '<section role="alert">'), '<div role="alert">', '<div>'), '(l)', (source) => promiseProblems(source, A3P)],
  ]
  for (const [label, altered, tag, check] of samples) {
    const problems = check(altered)
    assertCaught(problems, tag, label)
    assertFindingShape(problems, [tag], [COMPONENT], [altered], label)
  }
})

test('REL-FIX-038 AC10 (TEST-RF31-05 e 06): refatorações legítimas do fonte real, pela AST, não reprovam nos verificadores novos', () => {
  const rf38Problems = (source: string) => [...errorCallProblems(source), ...catchExitProblems(source), ...alertHidingProblems(source), ...retryButtonProblems(source)]
  const source = read(COMPONENT)
  assert.deepEqual(rf38Problems(source), [], 'fonte real')
  const at = rf38Points(source)
  assert.ok(at.iconClass && at.reset, 'ícone do alerta ou reset de extract() não achados pela AST; ajuste este autoteste')
  const moved = insertAt(source, at.afterConfirm, '\n    setError(null)', 'reset depois de setConfirmed(false)')
  const variants: Array<[string, string]> = [
    ['sm:hidden no ícone do alerta', replaceNode(source, at.iconClass, at.iconClass.getText().replace(/"$/, ' sm:hidden"'), 'ícone')],
    ['aria-live="assertive" no alerta', insertAt(source, at.afterRole, ' aria-live="assertive"', 'aria-live')],
    ['disabled || ocupado', replaceNode(source, at.disabled, 'disabled={disabled || ocupado}', 'ocupado')],
    ['disabled || !emUso', replaceNode(source, at.disabled, 'disabled={disabled || !emUso}', 'emUso')],
    ['reset depois de setConfirmed(false)', replaceNode(moved, at.reset, '', 'reset')],
    ['OK4 onClick em bloco', withRetryClick(source, 'onClick={() => { void extract() }}', 'OK4')],
    ['id no alerta', insertAt(source, at.afterRole, ' id="erro-leitura-local"', 'id')],
    ['data-testid no alerta', insertAt(source, at.afterRole, ' data-testid="erro-leitura"', 'data-testid')],
  ]
  for (const [label, altered] of variants) {
    assert.notEqual(altered, source, label)
    assert.deepEqual(rf38Problems(altered), [], label)
  }
})

// ---------------------------------------------------------------------------
// REL-FIX-069 (B-93): o que sobra do gate da REL-FIX-038 (TEST-RF38-01 a 04). Verificadores
// novos, por acréscimo, com as tags (l), (k) e (r) e a forma de `finding()`: (l) e (k) pelo
// caminho até o return (tag fixa e lista positiva de atributos), (k) pelo nome no disabled do
// botão e (r) lista fechada de setPhase no componente inteiro.
// Limite declarado (AC6): esconder por classe CSS (N03, N11), className condicional com error
// (Q15), abort() extra no onClick (N07) e await pendente no catch (B11, Q28).
// ---------------------------------------------------------------------------

/** D2.1: atributos aceitos em todo elemento do caminho (mais `data-*`); o botão aceita também os de BUTTON_ATTRIBUTES. */
const PATH_ATTRIBUTES: ReadonlyArray<string> = ['className', 'role', 'id', 'key', 'aria-live', 'aria-atomic', 'aria-describedby', 'aria-labelledby', 'aria-label']
const BUTTON_ATTRIBUTES: ReadonlyArray<string> = ['type', 'onClick', 'disabled']
const ANCESTOR_TAGS: ReadonlyArray<string> = ['section', 'div']

/** D2.1: elementos JSX de `start` (inclusive) até o `return`, passando pelas condições; o fragmento é neutro. */
function jsxPathUpToReturn(start: ts.JsxElement): ts.JsxElement[] | null {
  const path: ts.JsxElement[] = [start]
  for (let current = start.parent; current; current = current.parent) {
    if (ts.isReturnStatement(current)) return path
    if (ts.isJsxElement(current)) path.push(current)
  }
  return null
}

type PathRule = { tag: string; where: string; tags: ReadonlyArray<string>; extra: ReadonlyArray<string>; phase: boolean; fix: string }

/** D2.1: tag fixa e lista positiva de atributos num elemento do caminho; `phase` no valor reprova se `rule.phase`. */
function pathElementProblems(element: ts.JsxElement, rule: PathRule): string[] {
  const problems: string[] = []
  const opening = element.openingElement
  const name = opening.tagName.getText()
  const at = `<${name}> ${rule.where}`
  if (!rule.tags.includes(name)) {
    problems.push(finding(rule.tag, COMPONENT, opening, `${at}, esperado <${rule.tags.join('> ou <')}>: ${excerpt(opening)}`, rule.fix))
  }
  for (const attribute of opening.attributes.properties) {
    if (ts.isJsxSpreadAttribute(attribute)) {
      problems.push(finding(rule.tag, COMPONENT, attribute, `atributo espalhado em ${at}: ${excerpt(attribute)}`, rule.fix))
      continue
    }
    const attributeName = attribute.name.getText()
    const value = attribute.initializer
    if (!attributeName.startsWith('data-') && !PATH_ATTRIBUTES.includes(attributeName) && !rule.extra.includes(attributeName)) {
      problems.push(finding(rule.tag, COMPONENT, attribute, `${attributeName} fora da lista em ${at}: ${excerpt(attribute)}`, rule.fix))
    } else if (attributeName === 'aria-live' && !(value !== undefined && ts.isStringLiteral(value) && LIVE_VALUES.includes(value.text))) {
      problems.push(finding(rule.tag, COMPONENT, attribute, `aria-live fora de "assertive" ou "polite" em ${at}: ${excerpt(attribute)}`, rule.fix))
    } else if (rule.phase && descendants(attribute).some((node) => ts.isIdentifier(node) && node.text === 'phase')) {
      problems.push(finding(rule.tag, COMPONENT, attribute, `atributo de ${at} usa phase: ${excerpt(attribute)}`, PHASE_VALUE_FIX))
    }
  }
  return problems
}

const ALERT_PATH_FIX = 'tire o que esconde o alerta ou amplie PATH_ATTRIBUTES/ANCESTOR_TAGS na mesma mudança'
const BUTTON_PATH_FIX = 'destrave ou amplie BUTTON_ATTRIBUTES/PATH_ATTRIBUTES/ANCESTOR_TAGS na mesma mudança'
/** REL-FIX-081 AC4: conserto próprio do phase no valor de atributo do caminho do alerta (não é lista a ampliar). */
const PHASE_VALUE_FIX = 'o alerta não pode depender de phase: tire phase do valor do atributo'

/** AC1 e AC2 (TEST-RF38-01 e 02, D2.1), tag (l): do <p>{error}</p> até o return, cada elemento com tag e atributos da lista. */
function alertPathProblems(source: string): string[] {
  const sf = parse(COMPONENT, source)
  const shown = descendants(sf).filter((node) => ts.isJsxExpression(node) && node.expression !== undefined
    && ts.isIdentifier(node.expression) && node.expression.text === 'error' && ts.isJsxElement(node.parent))
  if (shown.length !== 1 || !ts.isJsxElement(shown[0].parent)) {
    return [finding('l', COMPONENT, shown[1] ?? null, `${shown.length} lugares que mostram {error}, esperado 1 (o <p>{error}</p> do alerta)`,
      'mostre o erro num só <p>{error}</p> dentro do alerta')]
  }
  const path = jsxPathUpToReturn(shown[0].parent)
  if (path === null) return [finding('l', COMPONENT, shown[0], 'o <p>{error}</p> não está sob um return', ALERT_PATH_FIX)]
  return path.flatMap((element, index) => pathElementProblems(element, {
    tag: 'l',
    where: ['no parágrafo do alerta', 'no alerta'][index] ?? 'acima do alerta',
    tags: [['p'], ['div']][index] ?? ANCESTOR_TAGS,
    extra: [],
    phase: true,
    fix: ALERT_PATH_FIX,
  }))
}

/** O <button> com o texto "Extrair parâmetros gratuitamente", ou o problema (k) se não há exatamente um. */
function retryButton(sf: ts.SourceFile): ts.JsxElement | string {
  const labels = descendants(sf).filter((node) => ts.isJsxText(node) && node.text.includes('Extrair parâmetros gratuitamente'))
  let button: ts.Node | undefined = labels.length === 1 ? labels[0].parent : undefined
  while (button && !(ts.isJsxElement(button) && button.openingElement.tagName.getText() === 'button')) button = button.parent
  if (labels.length !== 1 || !button || !ts.isJsxElement(button)) {
    return finding('k', COMPONENT, labels[0] ?? null, `${labels.length} textos "Extrair parâmetros gratuitamente" dentro de <button>, esperado 1`,
      'mantenha um só <button> com esse texto ou ajuste este guardrail na mesma mudança')
  }
  return button
}

/** AC1 e AC2 (TEST-RF38-01 e 02, D2.1), tag (k): do <button> de extração até o return, cada elemento com tag e atributos da lista. */
function retryPathProblems(source: string): string[] {
  const button = retryButton(parse(COMPONENT, source))
  if (typeof button === 'string') return [button]
  const path = jsxPathUpToReturn(button)
  if (path === null) return [finding('k', COMPONENT, button, 'o <button> de extração não está sob um return', BUTTON_PATH_FIX)]
  return path.flatMap((element, index) => pathElementProblems(element, {
    tag: 'k',
    where: index === 0 ? 'de extração' : 'acima do botão',
    tags: index === 0 ? ['button'] : ANCESTOR_TAGS,
    extra: index === 0 ? BUTTON_ATTRIBUTES : [],
    phase: false,
    fix: BUTTON_PATH_FIX,
  }))
}

/** D2.2: nomes ligados no arquivo (import, função, classe, variável, desestruturação e parâmetro). */
function namesBoundInFile(sf: ts.SourceFile) {
  const names = new Set<string>()
  for (const node of descendants(sf)) {
    if ((ts.isImportSpecifier(node) || ts.isNamespaceImport(node)) && node.name) names.add(node.name.text)
    else if (ts.isImportClause(node) && node.name) names.add(node.name.text)
    else if ((ts.isFunctionDeclaration(node) || ts.isClassDeclaration(node)) && node.name) names.add(node.name.text)
    else if (ts.isVariableDeclaration(node) || ts.isParameter(node)) for (const name of bindingNames(node.name)) names.add(name)
  }
  return names
}

/** Identificador usado como valor (não o nome depois do ponto nem a chave de objeto). */
const isValueIdentifier = (node: ts.Node): node is ts.Identifier => ts.isIdentifier(node)
  && !(ts.isPropertyAccessExpression(node.parent) && node.parent.name === node)
  && !(ts.isPropertyAssignment(node.parent) && node.parent.name === node)

/** AC3 (TEST-RF38-03, D2.2), tag (k): o disabled do botão não usa nome ligado no arquivo além da prop disabled. */
function disabledNameProblems(source: string): string[] {
  const sf = parse(COMPONENT, source)
  const button = retryButton(sf)
  if (typeof button === 'string') return [button]
  const bound = namesBoundInFile(sf)
  const problems: string[] = []
  for (const attribute of button.openingElement.attributes.properties) {
    if (!ts.isJsxAttribute(attribute) || attribute.name.getText() !== 'disabled' || attribute.initializer === undefined) continue
    const names = new Set(descendants(attribute.initializer).filter(isValueIdentifier).map((node) => node.text))
    for (const name of names) {
      if (name === 'disabled' || !bound.has(name)) continue
      problems.push(finding('k', COMPONENT, attribute, `disabled do botão de extração usa ${name}, ligado neste arquivo: ${excerpt(attribute)}`,
        'deixe disabled={disabled}; o botão fica ativo em idle e em erro'))
    }
  }
  return problems
}

/** D2.3: os sete lugares de `setPhase`, um de cada (função, lugar e texto sem espaços). */
const PHASE_PLACES: ReadonlyArray<readonly [string, 'antes' | 'try' | 'catch', string]> = [
  ['extract', 'antes', "setPhase('extracting')"],
  ['extract', 'try', "setPhase('review')"],
  ['extract', 'catch', "setPhase(aborted?'idle':'error')"],
  ['extract', 'catch', "setPhase(cancelled?'idle':'error')"],
  ['saveReviewedResults', 'antes', "setPhase('saving')"],
  ['saveReviewedResults', 'try', "setPhase('saved')"],
  ['saveReviewedResults', 'catch', "setPhase('review')"],
]
const PHASE_WHERE = { antes: 'antes do try', try: 'no try', catch: 'no catch' } as const
const PHASE_CALL_FIX = 'use só os sete setPhase de hoje, fora do finally, ou amplie PHASE_PLACES na mesma mudança'

/** Lugar de uma chamada em `fn` (antes do try, no try ou no catch do primeiro try do corpo), fora de função aninhada. */
function phasePlace(call: ts.CallExpression, fn: ts.FunctionDeclaration): 'antes' | 'try' | 'catch' | null {
  const body = fn.body
  if (!body || !isWithin(call, body) || insideNestedFunction(call, body)) return null
  const tryIndex = body.statements.findIndex(ts.isTryStatement)
  const tryStatement = tryIndex >= 0 ? body.statements[tryIndex] as ts.TryStatement : undefined
  const statement = call.parent
  if (tryStatement && ts.isExpressionStatement(statement) && statement.parent === body && body.statements.indexOf(statement) < tryIndex) return 'antes'
  if (tryStatement && isWithin(call, tryStatement.tryBlock)) return 'try'
  if (tryStatement?.catchClause && isWithin(call, tryStatement.catchClause)) return 'catch'
  return null
}

/** AC4 (TEST-RF38-04, D2.3), tag (r): lista fechada de chamadas a `setPhase` no componente inteiro. */
function phaseCallProblems(source: string): string[] {
  const sf = parse(COMPONENT, source)
  const owners = new Map<string, ts.FunctionDeclaration>()
  for (const name of ['extract', 'saveReviewedResults']) {
    const functions = functionsNamed(sf, name)
    if (functions.length !== 1 || !functions[0].body) {
      return [finding('r', COMPONENT, null, `${functions.length} funções ${name}() com corpo, esperado 1`, 'mantenha uma só ou ajuste este guardrail na mesma mudança')]
    }
    owners.set(name, functions[0])
  }
  const problems: string[] = []
  const seen = new Map<string, number>()
  for (const node of descendants(sf)) {
    if (!ts.isIdentifier(node) || node.text !== 'setPhase') continue
    const parent = node.parent
    // A ligação do useState: `const [phase, setPhase] = useState(...)`.
    const declaration = parent.parent?.parent
    if (ts.isBindingElement(parent) && parent.name === node && ts.isArrayBindingPattern(parent.parent)
      && declaration && ts.isVariableDeclaration(declaration) && declaration.initializer !== undefined
      && ts.isCallExpression(declaration.initializer) && flat(declaration.initializer.expression) === 'useState') continue
    if (!ts.isCallExpression(parent) || parent.expression !== node) {
      problems.push(finding('r', COMPONENT, node, `setPhase usado fora de chamada direta em ${ownerName(node)}: ${excerpt(parent)}`,
        'chame setPhase(...) direto; sem alias, argumento, propriedade nem retorno'))
      continue
    }
    const text = flat(parent)
    const place = PHASE_PLACES.find(([name, where, expected]) => {
      const owner = owners.get(name)
      return expected === text && owner !== undefined && phasePlace(parent, owner) === where
    })
    if (!place) {
      problems.push(finding('r', COMPONENT, parent, `${excerpt(parent)} em ${ownerName(parent)}, fora da lista fechada`, PHASE_CALL_FIX))
      continue
    }
    const key = place.join(' ')
    const count = (seen.get(key) ?? 0) + 1
    seen.set(key, count)
    if (count > 1) problems.push(finding('r', COMPONENT, parent, `${excerpt(parent)} repetido em ${ownerName(parent)}`, PHASE_CALL_FIX))
  }
  for (const place of PHASE_PLACES) {
    if (seen.has(place.join(' '))) continue
    const [name, where, expected] = place
    problems.push(finding('r', COMPONENT, owners.get(name) ?? null, `falta ${expected} ${PHASE_WHERE[where]} de ${name}()`, PHASE_CALL_FIX))
  }
  return problems
}

/** REL-FIX-069: envolve o texto de um nó achado pela AST (os wrappers dos mutantes ficam em linhas próprias). */
function wrapNode(source: string, node: ts.Node | undefined, open: string, close: string, label: string) {
  assert.ok(node, `${label}: nó não encontrado para envolver`)
  return source.slice(0, node.getStart()) + open + node.getText() + close + source.slice(node.getEnd())
}

/** REL-FIX-069: troca a tag de abertura e a de fechamento de um elemento achado pela AST. */
function retagElement(source: string, element: ts.JsxElement | undefined, open: string, close: string, label: string) {
  assert.ok(element, `${label}: elemento não encontrado para trocar a tag`)
  const opening = element.openingElement.tagName
  const closing = element.closingElement.tagName
  return source.slice(0, opening.getStart()) + open + source.slice(opening.getEnd(), closing.getStart()) + close + source.slice(closing.getEnd())
}

/** Pontos do fonte real usados pelos mutantes e pelas refatorações da REL-FIX-069, achados pela AST. */
function rf69Points(source: string) {
  const sf = parse(COMPONENT, source)
  const nodes = descendants(sf)
  const shown = nodes.find((node) => ts.isJsxExpression(node) && node.expression !== undefined
    && ts.isIdentifier(node.expression) && node.expression.text === 'error' && ts.isJsxElement(node.parent))
  const paragraph = shown && ts.isJsxElement(shown.parent) ? shown.parent : undefined
  let alert: ts.Node | undefined = paragraph?.parent
  while (alert && !ts.isJsxElement(alert)) alert = alert.parent
  const label = nodes.find((node) => ts.isJsxText(node) && node.text.includes('Extrair parâmetros gratuitamente'))
  let button: ts.Node | undefined = label?.parent
  while (button && !(ts.isJsxElement(button) && button.openingElement.tagName.getText() === 'button')) button = button.parent
  const blockOf = (node: ts.Node | undefined) => {
    let current = node?.parent
    while (current && !ts.isJsxExpression(current)) current = current.parent
    return current
  }
  let root: ts.Node | undefined = button
  for (let current = button?.parent; current && !ts.isReturnStatement(current); current = current.parent) {
    if (ts.isJsxElement(current)) root = current
  }
  const alertElement = alert && ts.isJsxElement(alert) ? alert : undefined
  const buttonElement = button && ts.isJsxElement(button) ? button : undefined
  const attributeOf = (element: ts.JsxOpeningLikeElement | undefined, name: string) => element?.attributes.properties
    .find((attribute): attribute is ts.JsxAttribute => ts.isJsxAttribute(attribute) && attribute.name.getText() === name)
  const extract = functionsNamed(sf, 'extract')[0]
  const cancelledPhase = extract ? callsTo(descendants(extract), 'setPhase').find((call) => flat(call) === "setPhase(cancelled?'idle':'error')") : undefined
  return {
    alert: alertElement,
    alertBlock: blockOf(alertElement),
    alertAttributes: alertElement?.openingElement.attributes,
    paragraphTag: paragraph?.openingElement.tagName.getEnd(),
    paragraphEnd: paragraph?.openingElement.getEnd(),
    buttonBlock: blockOf(buttonElement),
    buttonTag: buttonElement?.openingElement.tagName.getEnd(),
    section: root && ts.isJsxElement(root) ? root : undefined,
    sectionTag: root && ts.isJsxElement(root) ? root.openingElement.tagName.getEnd() : undefined,
    describedBy: attributeOf(buttonElement?.openingElement, 'type')?.getEnd(),
    cancelledPhase,
  }
}

const rf69PathProblems = (source: string) => [...alertPathProblems(source), ...retryPathProblems(source)]
const rf69Problems = (source: string) => [...rf69PathProblems(source), ...disabledNameProblems(source), ...phaseCallProblems(source)]

/** Confere cada tag esperada e a forma da mensagem (AC9). */
function assertTags(problems: string[], tags: string[], altered: string, label: string) {
  for (const tag of tags) assertCaught(problems, tag, label)
  assertFindingShape(problems, ['(l)', '(k)', '(r)'], [COMPONENT], [altered], label)
}

const A3C_BUTTON_BLOCK = "      {(phase === 'idle' || phase === 'error') && (\n"
const A3C_ALERT_BLOCK = '      {error && (\n'
const BLOCK_END = '      )}\n'
/** Envolve o bloco do alerta ou do botão do A3C num elemento, em linhas próprias. */
function aroundA3C(block: 'alert' | 'button', open: string, close: string) {
  const text = block === 'alert' ? A3C_ALERT : A3C_BUTTON
  assert.ok(text.startsWith(block === 'alert' ? A3C_ALERT_BLOCK : A3C_BUTTON_BLOCK) && text.endsWith(BLOCK_END))
  return mutate(A3C, text, `      ${open}\n${text}      ${close}\n`)
}

test('REL-FIX-069 AC1 (TEST-RF38-01): (l) e (k) sobem até o return; nada acima do alerta nem do botão esconde ou trava (Q22 a Q27)', () => {
  // AC6: esconder por classe CSS (N03, N11) segue sem prova aqui; limite declarado (D5).
  const source = read(COMPONENT)
  assert.deepEqual(rf69PathProblems(source), [], 'fonte real')
  assert.deepEqual(rf69PathProblems(A3C), [], 'A3C')
  assert.deepEqual(rf69PathProblems(aroundA3C('alert', '<div className="space-y-2">', '</div>')), [], 'div em volta do alerta')
  assert.deepEqual(rf69PathProblems(aroundA3C('button', '<div className="space-y-2">', '</div>')), [], 'div em volta do botão')
  const samples: Array<[string, string, string[]]> = [
    ['<div hidden> no alerta', aroundA3C('alert', '<div hidden>', '</div>'), ['(l)']],
    ['hidden no <section>', mutate(A3C, '<section>', '<section hidden>'), ['(l)', '(k)']],
    ['<div inert> no botão', aroundA3C('button', '<div inert>', '</div>'), ['(k)']],
    ['<fieldset disabled> no botão', aroundA3C('button', '<fieldset disabled>', '</fieldset>'), ['(k)']],
    ['<div aria-hidden> no alerta', aroundA3C('alert', '<div aria-hidden="true">', '</div>'), ['(l)']],
    ['<div aria-hidden> no botão', aroundA3C('button', '<div aria-hidden="true">', '</div>'), ['(k)']],
    ['aria-hidden no <section>', mutate(A3C, '<section>', '<section aria-hidden="true">'), ['(l)', '(k)']],
    ['<div style> no alerta', aroundA3C('alert', "<div style={{ display: 'none' }}>", '</div>'), ['(l)']],
    ['<div style> no botão', aroundA3C('button', "<div style={{ display: 'none' }}>", '</div>'), ['(k)']],
    ['style no <section>', mutate(A3C, '<section>', "<section style={{ display: 'none' }}>"), ['(l)', '(k)']],
    ['<div inert> no alerta', aroundA3C('alert', '<div inert>', '</div>'), ['(l)']],
    ['inert no <section>', mutate(A3C, '<section>', '<section inert>'), ['(l)', '(k)']],
    ['espalhado acima do alerta', aroundA3C('alert', '<div {...{ hidden: true }}>', '</div>'), ['(l)']],
    ['espalhado acima do botão', aroundA3C('button', '<div {...{ inert: true }}>', '</div>'), ['(k)']],
    ['espalhado no <section>', mutate(A3C, '<section>', '<section {...props}>'), ['(l)', '(k)']],
    ['<details> no alerta', aroundA3C('alert', '<details>', '</details>'), ['(l)']],
    ['<details> no botão', aroundA3C('button', '<details>', '</details>'), ['(k)']],
  ]
  for (const [label, altered, tags] of samples) assertTags(rf69PathProblems(altered), tags, altered, label)

  // Fonte real alterado pela AST (wrapper em linhas próprias): o verificador do teste sobre o fonte real acusa.
  const at = rf69Points(source)
  const aroundAlert = (open: string, close: string, label: string) => wrapNode(source, at.alertBlock, `${open}\n      `, `\n      ${close}`, label)
  const aroundButton = (open: string, close: string, label: string) => wrapNode(source, at.buttonBlock, `${open}\n      `, `\n      ${close}`, label)
  const mutants: Array<[string, string, string[]]> = [
    ['Q22', aroundAlert('<div hidden>', '</div>', 'Q22'), ['(l)']],
    ['Q22b', aroundAlert('<div aria-hidden="true">', '</div>', 'Q22b'), ['(l)']],
    ['Q22c', aroundAlert("<div style={{ display: 'none' }}>", '</div>', 'Q22c'), ['(l)']],
    ['Q22d', aroundAlert('<div inert>', '</div>', 'Q22d'), ['(l)']],
    ['Q22e', aroundAlert('<details>', '</details>', 'Q22e'), ['(l)']],
    ['Q22f', aroundAlert('<div {...{ hidden: true }}>', '</div>', 'Q22f'), ['(l)']],
    ['Q23', insertAt(source, at.sectionTag, ' hidden', 'Q23'), ['(l)', '(k)']],
    ['Q23b', insertAt(source, at.sectionTag, ' inert', 'Q23b'), ['(l)', '(k)']],
    ['Q23c', insertAt(source, at.sectionTag, " style={{ display: 'none' }}", 'Q23c'), ['(l)', '(k)']],
    ['Q23d', insertAt(source, at.sectionTag, ' aria-hidden="true"', 'Q23d'), ['(l)', '(k)']],
    ['Q24', aroundButton('<div inert>', '</div>', 'Q24'), ['(k)']],
    ['Q24b', aroundButton('<div hidden>', '</div>', 'Q24b'), ['(k)']],
    ['Q24c', aroundButton('<div aria-hidden="true">', '</div>', 'Q24c'), ['(k)']],
    ['Q24d', aroundButton("<div style={{ display: 'none' }}>", '</div>', 'Q24d'), ['(k)']],
    ['Q25', aroundButton('<fieldset disabled>', '</fieldset>', 'Q25'), ['(k)']],
    ['Q25b', aroundButton('<fieldset disabled={true}>', '</fieldset>', 'Q25b'), ['(k)']],
    ['Q25c', aroundButton('<fieldset disabled={!disabled}>', '</fieldset>', 'Q25c'), ['(k)']],
    ['Q25e', retagElement(source, at.section, 'fieldset disabled', 'fieldset', 'Q25e'), ['(l)', '(k)']],
    ['Q26w', aroundButton('<details>', '</details>', 'Q26w'), ['(k)']],
    ['Q27', aroundButton('<div {...{ inert: true }}>', '</div>', 'Q27'), ['(k)']],
  ]
  for (const [label, altered, tags] of mutants) {
    assert.notEqual(altered, source, label)
    assertTags(rf69PathProblems(altered), tags, altered, label)
  }
})

test('REL-FIX-069 AC2 (TEST-RF38-02): lista positiva de atributos e tag fixa no alerta, no <p> e no botão (Q01 a Q04, Q11, Q12, Q17 a Q19)', () => {
  // AC6: className condicional com error (Q15) é classe CSS; limite declarado (D5).
  const source = read(COMPONENT)
  assert.deepEqual(rf69PathProblems(source), [], 'fonte real')
  const alert = '<div role="alert">'
  const button = '<button type="button"'
  const good: Array<[string, string]> = [
    ['aria-live="assertive" no alerta', mutate(A3C, alert, '<div role="alert" aria-live="assertive">')],
    ['aria-atomic no alerta', mutate(A3C, alert, '<div role="alert" aria-atomic="true">')],
    ['aria-describedby no alerta', mutate(A3C, alert, '<div role="alert" aria-describedby="dica">')],
    ['id no alerta', mutate(A3C, alert, '<div role="alert" id="erro-leitura-local">')],
    ['data-testid no alerta', mutate(A3C, alert, '<div role="alert" data-testid="erro-leitura">')],
    ['className sm:hidden no alerta', mutate(A3C, alert, '<div className="p-3 sm:hidden" role="alert">')],
    ['aria-live="polite" no botão', mutate(A3C, button, `${button} aria-live="polite"`)],
    ['aria-atomic no botão', mutate(A3C, button, `${button} aria-atomic="true"`)],
    ['aria-describedby no botão', mutate(A3C, button, `${button} aria-describedby="dica"`)],
    ['id no botão', mutate(A3C, button, `${button} id="extrair-local"`)],
    ['data-testid no botão', mutate(A3C, button, `${button} data-testid="extrair"`)],
    ['className sm:hidden no botão', mutate(A3C, button, `${button} className="w-full sm:hidden"`)],
  ]
  for (const [label, altered] of good) assert.deepEqual(rf69PathProblems(altered), [], label)
  const samples: Array<[string, string, string]> = [
    ['onClickCapture no botão', mutate(A3C, button, `${button} onClickCapture={(event) => event.stopPropagation()}`), '(k)'],
    ['ref no botão', mutate(A3C, button, `${button} ref={(node) => { if (node) node.disabled = true }}`), '(k)'],
    ['popover no botão', mutate(A3C, button, `${button} popover="auto"`), '(k)'],
    ['aria-busy no botão', mutate(A3C, button, `${button} aria-busy="true"`), '(k)'],
    ['onClickCapture no alerta', mutate(A3C, alert, '<div role="alert" onClickCapture={(event) => event.stopPropagation()}>'), '(l)'],
    ['ref no alerta', mutate(A3C, alert, '<div role="alert" ref={(node) => node?.remove()}>'), '(l)'],
    ['popover no alerta', mutate(A3C, alert, '<div role="alert" popover="auto">'), '(l)'],
    ['aria-busy no alerta', mutate(A3C, alert, '<div role="alert" aria-busy="true">'), '(l)'],
    ['ref no <p>', mutate(A3C, '<p>{error}</p>', "<p ref={(node) => { if (node) node.textContent = '' }}>{error}</p>"), '(l)'],
    ['onClickCapture no <p>', mutate(A3C, '<p>{error}</p>', '<p onClickCapture={(event) => event.stopPropagation()}>{error}</p>'), '(l)'],
    ['alerta como <details>', mutate(mutate(A3C, alert, '<details role="alert">'), '        </div>\n      )}\n', '        </details>\n      )}\n'), '(l)'],
    ['alerta como <dialog>', mutate(mutate(A3C, alert, '<dialog role="alert">'), '        </div>\n      )}\n', '        </dialog>\n      )}\n'), '(l)'],
  ]
  for (const [label, altered, tag] of samples) {
    const problems = rf69PathProblems(altered)
    assertTags(problems, [tag], altered, label)
  }

  const at = rf69Points(source)
  const atRf38 = rf38Points(source)
  const mutants: Array<[string, string, string]> = [
    ['Q01', insertAt(source, atRf38.afterRole, ' popover="auto"', 'Q01'), '(l)'],
    ['Q02', insertAt(source, atRf38.afterRole, ' ref={(node) => node?.remove()}', 'Q02'), '(l)'],
    ['Q03', retagElement(source, at.alert, 'details', 'details', 'Q03'), '(l)'],
    ['Q04', retagElement(source, at.alert, 'dialog', 'dialog', 'Q04'), '(l)'],
    ['Q11', insertAt(source, atRf38.afterType, '\n          onClickCapture={(event) => event.stopPropagation()}', 'Q11'), '(k)'],
    ['Q12', insertAt(source, atRf38.afterType, '\n          ref={(node) => { if (node) node.disabled = true }}', 'Q12'), '(k)'],
    ['Q17', insertAt(source, atRf38.afterRole, ' aria-busy="true"', 'Q17'), '(l)'],
    ['Q18', insertAt(source, at.paragraphTag, " ref={(node) => { if (node) node.textContent = '' }}", 'Q18'), '(l)'],
    ['Q18b', insertAt(source, at.paragraphTag, " onClickCapture={(event) => event.stopPropagation()} ref={(node) => { if (node) node.textContent = '' }}", 'Q18b'), '(l)'],
    ['Q19', insertAt(source, atRf38.afterType, '\n          popover="auto"', 'Q19'), '(k)'],
    ['Q22g', wrapNode(source, at.alertBlock, '<div ref={(node) => node?.remove()}>\n      ', '\n      </div>', 'Q22g'), '(l)'],
  ]
  for (const [label, altered, tag] of mutants) {
    assert.notEqual(altered, source, label)
    assertTags(rf69PathProblems(altered), [tag], altered, label)
  }
})

test('REL-FIX-069 AC3 (TEST-RF38-03): o disabled do botão não usa nome declarado no arquivo além da prop disabled (Q13, Q14)', () => {
  // AC6: um abort() extra no onClick (N07) segue sem prova aqui; limite declarado (D5).
  const source = read(COMPONENT)
  assert.deepEqual(disabledNameProblems(source), [], 'fonte real')
  assert.deepEqual(disabledNameProblems(A3C), [], 'A3C')
  const disabled = 'disabled={disabled}'
  // PO-3: o A3C de hoje não declara file, draft nem laudoId; as amostras erradas declaram pela assinatura.
  const signed = mutate(A3C, 'export function Tela() {', 'export function Tela({ disabled, file, draft, laudoId }) {')
  assert.deepEqual(disabledNameProblems(signed), [], 'assinatura com disabled={disabled}')
  const good: Array<[string, string]> = [
    ['disabled={(disabled)}', mutate(A3C, disabled, 'disabled={(disabled)}')],
    ['disabled={!!disabled}', mutate(A3C, disabled, 'disabled={!!disabled}')],
    ['disabled || ocupado', mutate(A3C, disabled, 'disabled={disabled || ocupado}')],
    ['disabled || !emUso', mutate(A3C, disabled, 'disabled={disabled || !emUso}')],
  ]
  for (const [label, altered] of good) assert.deepEqual(disabledNameProblems(altered), [], label)
  const declared = mutate(mutate(A3C, disabled, 'disabled={bloqueado}'), "  const [error, setError] = useState(null)\n",
    "  const [error, setError] = useState(null)\n  const bloqueado = disabled || phase === 'error'\n")
  const samples: Array<[string, string, string]> = [
    ['disabled || !!file', mutate(signed, disabled, 'disabled={disabled || !!file}'), 'file'],
    ['disabled || !draft', mutate(signed, disabled, 'disabled={disabled || !draft}'), 'draft'],
    ['disabled || !laudoId', mutate(signed, disabled, 'disabled={disabled || !laudoId}'), 'laudoId'],
    ['disabled={bloqueado} com const', declared, 'bloqueado'],
  ]
  for (const [label, altered, name] of samples) {
    const problems = disabledNameProblems(altered)
    assertCaughtName(problems, '(k)', name, label)
    assertFindingShape(problems, ['(k)'], [COMPONENT], [altered], label)
  }

  const at = rf38Points(source)
  const mutants: Array<[string, string, string]> = [
    ['Q13', replaceNode(source, at.disabled, 'disabled={disabled || !!file}', 'Q13'), 'file'],
    ['Q14', replaceNode(source, at.disabled, 'disabled={disabled || !draft}', 'Q14'), 'draft'],
    ['Q14b', replaceNode(source, at.disabled, 'disabled={disabled || !photoImage}', 'Q14b'), 'photoImage'],
    ['Q14c', replaceNode(source, at.disabled, 'disabled={disabled || !laudoId}', 'Q14c'), 'laudoId'],
  ]
  for (const [label, altered, name] of mutants) {
    const problems = disabledNameProblems(altered)
    assertCaughtName(problems, '(k)', name, label)
    assertFindingShape(problems, ['(k)'], [COMPONENT], [altered], label)
  }
})

/** PO-4: base curta com extract() e saveReviewedResults() e os sete setPhase da D2.3, um de cada. */
const A69 = `export function Tela() {
  const [phase, setPhase] = useState('idle')
  const [error, setError] = useState(null)
  useEffect(() => () => liberar(), [])
  async function extract() {
    setPhase('extracting')
    setError(null)
    try {
      setDraft(await extractLocalDraftFromPdf(file, options))
      setPhase('review')
    } catch (reason) {
      if (photoImage) {
        const aborted = reason instanceof DOMException && reason.name === 'AbortError'
        setPhase(aborted ? 'idle' : 'error')
        setError(photoErrorMessage(reason))
      } else {
        const { cancelled, message } = pdfExtractionFailure(reason)
        setPhase(cancelled ? 'idle' : 'error')
        setError(message)
      }
    } finally {
      liberar()
    }
  }
  async function saveReviewedResults() {
    setPhase('saving')
    setError(null)
    try {
      await enviar()
      setPhase('saved')
    } catch (reason) {
      setPhase('review')
      setError(localSaveFailureMessage(reason))
    }
  }
  return null
}
`
const A69_RELEASE = '      liberar()\n'
const A69_EFFECT = '  useEffect(() => () => liberar(), [])\n'

test('REL-FIX-069 AC4 (TEST-RF38-04): setPhase só nos sete lugares conhecidos, sempre como chamada direta (Q09 a Q09e)', () => {
  // AC6: await pendente no catch (B11, Q28) não é setPhase e segue sem prova aqui; limite declarado (D5).
  const source = read(COMPONENT)
  assert.deepEqual(phaseCallProblems(source), [], 'fonte real')
  assert.deepEqual(phaseCallProblems(A69), [], 'A69')
  const samples: Array<[string, string, string]> = [
    ['setPhase((current) => ...) no finally', mutate(A69, A69_RELEASE, `${A69_RELEASE}      setPhase((current) => current === 'error' ? 'saving' : current)\n`), 'setPhase((current) =>'],
    ["setPhase('extracting') no finally", mutate(A69, A69_RELEASE, `${A69_RELEASE}      setPhase('extracting')\n`), "setPhase('extracting')"],
    ["queueMicrotask(() => setPhase('extracting')) no finally", mutate(A69, A69_RELEASE, `${A69_RELEASE}      queueMicrotask(() => setPhase('extracting'))\n`), "setPhase('extracting')"],
    ['setPhase num useEffect', mutate(A69, A69_EFFECT, `${A69_EFFECT}  useEffect(() => { if (phase === 'error') setPhase('saving') }, [phase])\n`), "setPhase('saving')"],
    ["setPhase('review') no finally", mutate(A69, A69_RELEASE, `${A69_RELEASE}      setPhase('review')\n`), "setPhase('review')"],
    ['alias de setPhase', mutate(A69, A69_RELEASE, `${A69_RELEASE}      const f = setPhase\n      f('idle')\n`), 'f = setPhase'],
    ["setPhase(cancelled ? 'idle' : 'saving') no catch", mutate(A69, "setPhase(cancelled ? 'idle' : 'error')", "setPhase(cancelled ? 'idle' : 'saving')"), "setPhase(cancelled ? 'idle' : 'saving')"],
    ["setPhase('review') repetido no try", mutate(A69, "      setPhase('review')\n    } catch", "      setPhase('review')\n      setPhase('review')\n    } catch"), 'repetido'],
  ]
  for (const [label, altered, cited] of samples) {
    const problems = phaseCallProblems(altered)
    assertCaughtName(problems, '(r)', cited, label)
    assertFindingShape(problems, ['(r)'], [COMPONENT], [altered], label)
  }
  const missing = mutate(A69, "      setPhase('saved')\n", '')
  const missingProblems = phaseCallProblems(missing)
  assertCaughtName(missingProblems, '(r)', "falta setPhase('saved')", "um setPhase a menos")
  assertFindingShape(missingProblems, ['(r)'], [COMPONENT], [missing], 'um setPhase a menos')

  const at = rf38Points(source)
  const mutants: Array<[string, string]> = [
    ['Q09', insertAt(source, at.finallyEnd, "\n      setPhase((current) => current === 'error' ? 'saving' : current)", 'Q09')],
    ['Q09b', insertAt(source, at.finallyEnd, "\n      queueMicrotask(() => setPhase('extracting'))", 'Q09b')],
    ['Q09c', insertAt(source, at.finallyEnd, "\n      setPhase('review')", 'Q09c')],
    ['Q09d', insertAt(source, at.afterEffect, "\n  useEffect(() => { if (phase === 'error') queueMicrotask(() => setPhase('saving')) }, [phase])", 'Q09d')],
    ['Q09e', replaceNode(source, rf69Points(source).cancelledPhase, "setPhase(cancelled ? 'idle' : 'saving')", 'Q09e')],
  ]
  for (const [label, altered] of mutants) {
    const problems = phaseCallProblems(altered)
    assertCaught(problems, '(r)', label)
    assertFindingShape(problems, ['(r)'], [COMPONENT], [altered], label)
  }
})

test('REL-FIX-069 AC5: refatorações legítimas do fonte real, pela AST, não reprovam nos verificadores novos', () => {
  // AC6: aceitar className qualquer (sm:hidden) é o outro lado do limite declarado de N03, N11 e Q15 (D5).
  const source = read(COMPONENT)
  assert.deepEqual(rf69Problems(source), [], 'fonte real')
  const at = rf69Points(source)
  const atRf38 = rf38Points(source)
  assert.ok(atRf38.iconClass && atRf38.reset && at.alertAttributes, 'ícone, reset ou atributos do alerta não achados pela AST; ajuste este autoteste')
  const roleFirst = at.alertAttributes.properties.map((attribute) => attribute.getText()).sort((a, b) => Number(b.startsWith('role')) - Number(a.startsWith('role'))).join(' ')
  const moved = insertAt(source, atRf38.afterConfirm, '\n    setError(null)', 'reset depois de setConfirmed(false)')
  const variants: Array<[string, string]> = [
    ['aria-live="assertive" no alerta', insertAt(source, atRf38.afterRole, ' aria-live="assertive"', 'aria-live')],
    ['aria-atomic="true" no alerta', insertAt(source, atRf38.afterRole, ' aria-atomic="true"', 'aria-atomic')],
    ['id no alerta', insertAt(source, atRf38.afterRole, ' id="erro-leitura-local"', 'id')],
    ['data-testid no alerta', insertAt(source, atRf38.afterRole, ' data-testid="erro-leitura"', 'data-testid')],
    ['className no <p>', insertAt(source, at.paragraphTag, ' className="min-w-0"', 'className no p')],
    ['aria-describedby no botão', insertAt(source, at.describedBy, '\n          aria-describedby="local-extraction-title"', 'aria-describedby')],
    ['disabled={(disabled)}', replaceNode(source, atRf38.disabled, 'disabled={(disabled)}', 'parênteses')],
    ['disabled={!!disabled}', replaceNode(source, atRf38.disabled, 'disabled={!!disabled}', '!!')],
    ['disabled || ocupado', replaceNode(source, atRf38.disabled, 'disabled={disabled || ocupado}', 'ocupado')],
    ['disabled || !emUso', replaceNode(source, atRf38.disabled, 'disabled={disabled || !emUso}', 'emUso')],
    ['OK4 onClick em bloco', withRetryClick(source, 'onClick={() => { void extract() }}', 'OK4')],
    ['sm:hidden no ícone do alerta', replaceNode(source, atRf38.iconClass, atRf38.iconClass.getText().replace(/"$/, ' sm:hidden"'), 'ícone')],
    ['role antes de className no alerta', replaceNode(source, at.alertAttributes, roleFirst, 'ordem')],
    ['id no <section>', insertAt(source, at.sectionTag, ' id="extracao-local"', 'id no section')],
    ['<div className="space-y-2"> em volta do alerta', wrapNode(source, at.alertBlock, '<div className="space-y-2">\n      ', '\n      </div>', 'div no alerta')],
    ['<div className="space-y-2"> em volta do botão', wrapNode(source, at.buttonBlock, '<div className="space-y-2">\n      ', '\n      </div>', 'div no botão')],
    ['fragmento em volta do alerta (PO-5)', wrapNode(source, at.alertBlock, '<>\n      ', '\n      </>', 'fragmento no alerta')],
    ['fragmento em volta do botão (PO-5)', wrapNode(source, at.buttonBlock, '<>\n      ', '\n      </>', 'fragmento no botão')],
    ['reset depois de setConfirmed(false)', replaceNode(moved, atRf38.reset, '', 'reset')],
  ]
  for (const [label, altered] of variants) {
    assert.notEqual(altered, source, label)
    assert.deepEqual(rf69Problems(altered), [], label)
  }
})

// ---------------------------------------------------------------------------
// REL-FIX-081 (B-118): o que sobra do gate da REL-FIX-069 (TEST-RF69-01 a 03 e MNT-RF69-01).
// Três verificadores novos, por acréscimo, chamados só pelos testes REL-FIX-081 e REL-FIX-099 (fora de
// rf69PathProblems e de rf69Problems): componentReturnProblems, (l) e (k), o return do alerta e
// do botão é o do próprio componente; styleInjectionProblems, (l), sem <style>, <link> nem
// dangerouslySetInnerHTML; disabledPropOnlyProblems, (k), no disabled só o nome disabled, ligado
// só como parâmetro do componente. Mutantes montados uma vez, pela AST, a partir do fonte real.
// Limites declarados (AC6), seguem sem prova: S05 (document.createElement('style') num efeito),
// CSS global, ajudante ou estilo importado de outro arquivo, esconder por classe (N03, N11),
// e embrulho do componente fora do arquivo (na página); o onClick que retorna cedo (C02) é preso
// pela REL-FIX-099. disabledPropOnlyProblems é mais estrito que disabledNameProblems (aceita só o nome
// disabled, ligado no arquivo ou não) e é usado sobre o fonte real, onde o tsc recusa nome solto;
// as amostras antigas com disabled || ocupado seguem aceitas pelo verificador antigo.
// Custo declarado: componente em const, memo ou forwardRef (já cai hoje pela REL-FIX-031 AC1) e
// return antecipado novo, como if (!file) return null, reprovam; a mensagem diz o que ampliar.
// ---------------------------------------------------------------------------

/** AC1: o componente da revisão local; renomear exige ajustar esta constante na mesma mudança. */
const REVIEW_COMPONENT = 'LocalExtractionReview'
/** AC1 (d): condições (sem espaços) dos `if` cujo `return` antecipado o componente aceita, uma vez cada; hoje só a tela de salvo. */
const COMPONENT_RETURNS: ReadonlyArray<string> = ["phase==='saved'"]
/** AC1 (c): nós aceitos entre o <p>{error}</p> ou o <button> e o return, além de &&, ||, ?? e ternário (`isConditional`). */
const RETURN_PATH_KINDS: ReadonlyArray<ts.SyntaxKind> = [
  ts.SyntaxKind.JsxElement,
  ts.SyntaxKind.JsxFragment,
  ts.SyntaxKind.JsxExpression,
  ts.SyntaxKind.ParenthesizedExpression,
]
/** AC2: tags que trazem folha de estilo para dentro do componente. */
const STYLE_TAGS: ReadonlyArray<string> = ['style', 'link']

const EXPORT_FIX = 'deixe uma só export function do componente, sem reexportar, ou ajuste REVIEW_COMPONENT na mesma mudança'
const OWNER_FIX = 'deixe o alerta e o botão no return do componente, sem ajudante, ou ajuste REVIEW_COMPONENT na mesma mudança'
const RETURN_PATH_FIX = 'só JSX, parênteses e condição até o return, ou amplie RETURN_PATH_KINDS na mesma mudança'
const EARLY_RETURN_FIX = 'tire o return antecipado ou amplie COMPONENT_RETURNS na mesma mudança'
const STYLE_FIX = 'tire a tag; estilo só por className, ou amplie STYLE_TAGS na mesma mudança'
const INNER_HTML_FIX = 'tire o dangerouslySetInnerHTML; HTML cru pode trazer <style> que esconde o aviso ou o botão'
const DISABLED_PROP_FIX = 'deixe disabled={disabled}, só a prop de REVIEW_COMPONENT; ajuste este guardrail na mesma mudança'
const LAST_RETURN_FIX = 'deixe o alerta e o botão só no último return do componente; o return de COMPONENT_RETURNS não os traz'

/** Nome de uma função para a mensagem: declarada, expressão nomeada, método ou arrow em `const`; senão "função anônima". */
function functionLabel(fn: ts.Node) {
  if ((ts.isFunctionDeclaration(fn) || ts.isFunctionExpression(fn) || ts.isMethodDeclaration(fn)) && fn.name) return `${fn.name.getText()}()`
  if (fn.parent && ts.isVariableDeclaration(fn.parent) && ts.isIdentifier(fn.parent.name)) return `${fn.parent.name.text}()`
  return 'função anônima'
}

/** O <p>{error}</p> do alerta, ou o problema (l) se não há exatamente um. */
function alertParagraph(sf: ts.SourceFile): ts.JsxElement | string {
  const shown = descendants(sf).filter((node) => ts.isJsxExpression(node) && node.expression !== undefined
    && ts.isIdentifier(node.expression) && node.expression.text === 'error' && ts.isJsxElement(node.parent))
  if (shown.length !== 1 || !ts.isJsxElement(shown[0].parent)) {
    return finding('l', COMPONENT, shown[1] ?? null, `${shown.length} lugares que mostram {error}, esperado 1 (o <p>{error}</p> do alerta)`,
      'mostre o erro num só <p>{error}</p> dentro do alerta')
  }
  return shown[0].parent
}

/** AC1 (TEST-RF69-01), tags (l) e (k): o return do alerta e do botão é o do próprio componente. */
function componentReturnProblems(source: string, componentName: string): string[] {
  const sf = parse(COMPONENT, source)
  const both = (node: ts.Node | null, found: string, fix: string) => ['l', 'k'].map((tag) => finding(tag, COMPONENT, node, found, fix))
  // (a) exatamente uma `export function componentName` com corpo, sem reexportação com esse nome.
  const declarations = functionsNamed(sf, componentName)
  const component = declarations.length === 1 ? declarations[0] : undefined
  if (!component?.body) {
    return both(declarations[1] ?? declarations[0] ?? null, `${declarations.length} declarações function ${componentName} com corpo, esperado 1`, EXPORT_FIX)
  }
  const problems: string[] = []
  if (!component.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword)) {
    problems.push(...both(component, `function ${componentName} sem export`, EXPORT_FIX))
  }
  for (const node of descendants(sf)) {
    if (ts.isExportSpecifier(node) && node.name.text === componentName) problems.push(...both(node, `reexportação: export { ${excerpt(node)} }`, EXPORT_FIX))
  }
  // (b) e (c): do nó sobe até o return (ou até a primeira função); o dono do return é a declaração.
  const targets: Array<[string, string, ts.JsxElement | string]> = [['l', 'alerta', alertParagraph(sf)], ['k', 'botão', retryButton(sf)]]
  for (const [tag, what, start] of targets) {
    if (typeof start === 'string') {
      problems.push(start)
      continue
    }
    const between: ts.Node[] = []
    let returned: ts.ReturnStatement | undefined
    let owner: ts.Node | undefined
    for (let current = start.parent; current; current = current.parent) {
      if (ts.isReturnStatement(current)) {
        returned = current
        owner = current.parent
        while (owner && !ts.isFunctionLike(owner)) owner = owner.parent
        break
      }
      if (ts.isFunctionLike(current)) {
        owner = current
        break
      }
      if (!RETURN_PATH_KINDS.includes(current.kind) && !isConditional(current)) between.push(current)
    }
    if (!returned || owner !== component) {
      const found = !owner
        ? `o ${what} não está sob um return`
        : `o ${what} está ${returned ? 'no return de' : 'em'} ${functionLabel(owner)}, fora do return de ${componentName}()`
      problems.push(finding(tag, COMPONENT, owner ?? start, found, OWNER_FIX))
      continue
    }
    // REL-FIX-099 AC2 (X01): o return dono do alerta e do botão é também o último comando do componente.
    if (returned !== component.body.statements[component.body.statements.length - 1]) {
      const condition = enclosingIfCondition(returned)
      const where = condition === null ? 'num return' : `no return de if (${condition})`
      problems.push(finding(tag, COMPONENT, returned, `o ${what} está ${where}, não no último comando de ${componentName}()`, LAST_RETURN_FIX))
      continue
    }
    for (const node of between) {
      problems.push(finding(tag, COMPONENT, node, `${ts.SyntaxKind[node.kind]} entre o ${what} e o return: ${excerpt(node)}`, RETURN_PATH_FIX))
    }
  }
  // (d) return do componente (fora de função aninhada) só no último comando e nos `if` de COMPONENT_RETURNS.
  const statements = component.body.statements
  const used = new Set<string>()
  for (const node of descendants(component.body)) {
    if (!ts.isReturnStatement(node) || node === statements[statements.length - 1] || insideNestedFunction(node, component)) continue
    const condition = enclosingIfCondition(node)
    if (condition !== null && COMPONENT_RETURNS.includes(condition) && !used.has(condition)) {
      used.add(condition)
      continue
    }
    const statement = statements.find((item) => isWithin(node, item)) ?? node
    problems.push(...both(node, `return antecipado em ${componentName}(): ${excerpt(statement)}`, EARLY_RETURN_FIX))
  }
  return problems
}

/** AC2 (TEST-RF69-02), tag (l): nenhuma folha de estilo nem HTML cru no componente. */
function styleInjectionProblems(source: string): string[] {
  const problems: string[] = []
  for (const node of descendants(parse(COMPONENT, source))) {
    if ((ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) && STYLE_TAGS.includes(node.tagName.getText())) {
      problems.push(finding('l', COMPONENT, node, `<${node.tagName.getText()}> no componente pode esconder o aviso por seletor: ${excerpt(node)}`, STYLE_FIX))
    } else if (ts.isJsxAttribute(node) && node.name.getText() === 'dangerouslySetInnerHTML') {
      problems.push(finding('l', COMPONENT, node, `dangerouslySetInnerHTML no componente: ${excerpt(node)}`, INNER_HTML_FIX))
    }
  }
  return problems
}

/** AC3 (TEST-RF69-03), tag (k): no disabled do botão só o nome disabled, ligado só como parâmetro do componente. */
function disabledPropOnlyProblems(source: string, componentName: string): string[] {
  const sf = parse(COMPONENT, source)
  const problems: string[] = []
  const button = retryButton(sf)
  if (typeof button === 'string') problems.push(button)
  else {
    for (const attribute of button.openingElement.attributes.properties) {
      if (!ts.isJsxAttribute(attribute) || attribute.name.getText() !== 'disabled' || attribute.initializer === undefined) continue
      const names = new Set(descendants(attribute.initializer).filter(isValueIdentifier).map((node) => node.text))
      for (const name of names) {
        if (name !== 'disabled') problems.push(finding('k', COMPONENT, attribute, `disabled do botão de extração usa ${name}: ${excerpt(attribute)}`, DISABLED_PROP_FIX))
      }
    }
  }
  const declarations = functionsNamed(sf, componentName)
  for (const binding of bindingsOf(sf, 'disabled')) {
    const node = binding.node
    if (ts.isParameter(node) && declarations.length === 1 && node.parent === declarations[0]) continue
    // REL-FIX-099 AC3 (TEST-RF81-06): cita o elemento disabled do padrão, não o padrão inteiro.
    const element = descendants(node).find((item) => ts.isBindingElement(item) && ts.isIdentifier(item.name) && item.name.text === 'disabled')
    const where = ts.isParameter(node) ? `parâmetro de ${functionLabel(node.parent)}: ${excerpt(element ?? node.name)}` : excerpt(node)
    problems.push(finding('k', COMPONENT, node, `disabled ligado fora dos parâmetros de ${componentName}(), ${where}`, DISABLED_PROP_FIX))
  }
  return problems
}

/** REL-FIX-099 AC1 (C02): textos (sem espaços) aceitos no onClick do botão de extração; hoje só chamar extract(). */
const RETRY_CLICKS: ReadonlyArray<string> = ['()=>voidextract()', '()=>{voidextract()}', '()=>{voidextract();}']
const RETRY_CLICK_FIX = 'o clique só chama extract(), como () => void extract(), ou amplie RETRY_CLICKS na mesma mudança'

/** REL-FIX-099 AC1 (C02), tag (k): um só onClick no botão de extração, com o texto em RETRY_CLICKS. */
function retryClickProblems(source: string): string[] {
  const button = retryButton(parse(COMPONENT, source))
  if (typeof button === 'string') return [button]
  const clicks = button.openingElement.attributes.properties
    .filter((attribute): attribute is ts.JsxAttribute => ts.isJsxAttribute(attribute) && attribute.name.getText() === 'onClick')
  if (clicks.length !== 1) {
    return [finding('k', COMPONENT, clicks[1] ?? button, `${clicks.length} onClick no botão de extração, esperado 1`, RETRY_CLICK_FIX)]
  }
  const value = clicks[0].initializer
  const expression = value && ts.isJsxExpression(value) ? value.expression : undefined
  if (expression && RETRY_CLICKS.includes(flat(expression))) return []
  return [finding('k', COMPONENT, clicks[0], `onClick do botão de extração fora de RETRY_CLICKS: ${excerpt(clicks[0])}`, RETRY_CLICK_FIX)]
}

const rf81Problems = (source: string) => [
  ...componentReturnProblems(source, REVIEW_COMPONENT),
  ...styleInjectionProblems(source),
  ...disabledPropOnlyProblems(source, REVIEW_COMPONENT),
  ...retryClickProblems(source),
]

/** REL-FIX-081: aplica trocas [início, fim, texto] achadas pela AST no fonte real, da última para a primeira. */
function editAt(source: string, edits: Array<[number | undefined, number | undefined, string]>, label: string) {
  let out = source
  for (const [start, end, text] of [...edits].sort((a, b) => (b[0] ?? 0) - (a[0] ?? 0))) {
    assert.ok(start !== undefined && end !== undefined && start <= end, `${label}: ponto não encontrado pela AST`)
    out = out.slice(0, start) + text + out.slice(end)
  }
  assert.notEqual(out, source, label)
  return out
}

/** Pontos do fonte real usados pelos mutantes e pelas refatorações da REL-FIX-081, achados pela AST. */
function rf81Points(source: string) {
  const sf = parse(COMPONENT, source)
  const at = rf69Points(source)
  const component = functionsNamed(sf, REVIEW_COMPONENT)[0]
  const statements = component?.body?.statements
  const last = statements?.[statements.length - 1]
  const parameter = component?.parameters[0]
  const disabledElement = parameter && ts.isObjectBindingPattern(parameter.name)
    ? parameter.name.elements.find((element) => element.name.getText() === 'disabled')
    : undefined
  const shown = descendants(sf).find((node) => ts.isJsxExpression(node) && node.expression !== undefined
    && ts.isIdentifier(node.expression) && node.expression.text === 'error' && ts.isJsxElement(node.parent))
  const blockExpression = (block: ts.Node | undefined) => block && ts.isJsxExpression(block) ? block.expression : undefined
  const alertExpression = blockExpression(at.alertBlock)
  return {
    alertBlock: at.alertBlock,
    buttonBlock: at.buttonBlock,
    alertExpression: alertExpression?.getText(),
    alertRight: alertExpression && ts.isBinaryExpression(alertExpression) ? alertExpression.right.getText() : undefined,
    buttonExpression: blockExpression(at.buttonBlock)?.getText(),
    paragraph: shown && ts.isJsxElement(shown.parent) ? shown.parent : undefined,
    shownEnd: shown?.getEnd(),
    component,
    componentStart: component?.getStart(),
    exportKeyword: component?.modifiers?.find((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword),
    firstStatement: statements?.[0]?.getStart(),
    mainReturn: last && ts.isReturnStatement(last) ? last.getStart() : undefined,
    firstImport: sf.statements.find(ts.isImportDeclaration)?.getStart(),
    disabledElement,
    disabled: rf38Points(source).disabled,
  }
}

/** Mutantes da story REL-FIX-081 sobre o fonte real, cada um montado do fonte real (nunca de um já alterado). */
function rf81Mutants(source: string) {
  const at = rf81Points(source)
  const span = (node: ts.Node | undefined, text: string): [number | undefined, number | undefined, string] => [node?.getStart(), node?.getEnd(), text]
  const before = (position: number | undefined, text: string): [number | undefined, number | undefined, string] => [position, position, text]
  const alert = at.alertExpression ?? ''
  const button = at.buttonExpression ?? ''
  const clickOnly = button.replace('onClick={() => void extract()}', 'onClick={onExtract}')
  assert.ok(alert && button && clickOnly !== button && at.alertRight, 'bloco do alerta ou do botão não achado pela AST; ajuste este autoteste')
  const portalImport = before(at.firstImport, "import { createPortal } from 'react-dom'\n")
  const hideAlert = "<style>{'[role=alert]{display:none}'}</style>"
  const disabledBy = (text: string, label: string) => editAt(source, [span(at.disabled, `disabled={disabled || ${text}}`)], label)
  return {
    H01: editAt(source, [span(at.alertBlock, `<div hidden>\n        {(() => {\n          return ${alert}\n        })()}\n      </div>`)], 'H01'),
    H02: editAt(source, [span(at.buttonBlock, `<fieldset disabled>\n        {(() => {\n          return ${button}\n        })()}\n      </fieldset>`)], 'H02'),
    H03: editAt(source, [span(at.buttonBlock, '<fieldset disabled>{botaoExtrair()}</fieldset>'),
      before(at.mainReturn, `function botaoExtrair() {\n    return ${button}\n  }\n\n  `)], 'H03'),
    H04: editAt(source, [span(at.alertBlock, '<div hidden>{avisoErro()}</div>'),
      before(at.mainReturn, `function avisoErro() {\n    return ${alert}\n  }\n\n  `)], 'H04'),
    H05: editAt(source, [span(at.buttonBlock, '<fieldset disabled>\n        <BotaoExtrair phase={phase} disabled={disabled} onExtract={() => void extract()} />\n      </fieldset>'),
      before(at.componentStart, `function BotaoExtrair({ phase, disabled, onExtract }: { phase: string; disabled: boolean; onExtract: () => void }) {\n  return ${clickOnly}\n}\n\n`)], 'H05'),
    H06: editAt(source, [span(at.alertBlock, '<div hidden>{avisoErro()}</div>'),
      before(at.mainReturn, `const avisoErro = () => (${alert})\n\n  `)], 'H06'),
    A03: editAt(source, [span(at.exportKeyword, ''), before(source.length,
      '\nfunction Envolto(props: Props) {\n  return <div hidden><LocalExtractionReview {...props} /></div>\n}\n\nexport { Envolto as LocalExtractionReview }\n')], 'A03'),
    A04: editAt(source, [before(at.mainReturn, 'if (error) return null\n\n  ')], 'A04'),
    A08: editAt(source, [span(at.alertBlock, `{error && createPortal(${at.alertRight}, document.createElement('div'))}`), portalImport], 'A08'),
    A08b: editAt(source, [span(at.alertBlock, `<div hidden ref={setHost} />\n      {error && host && createPortal(${at.alertRight}, host)}`),
      before(at.firstStatement, 'const [host, setHost] = useState<HTMLElement | null>(null)\n  '), portalImport], 'A08b'),
    S01: editAt(source, [before(at.alertBlock?.getStart(), `${hideAlert}\n      `)], 'S01'),
    S02: editAt(source, [before(at.alertBlock?.getStart(), "<div dangerouslySetInnerHTML={{ __html: '<style>[role=alert]{display:none}</style>' }} />\n      ")], 'S02'),
    S03: editAt(source, [before(at.shownEnd, hideAlert)], 'S03'),
    S04: editAt(source, [before(at.alertBlock?.getStart(), '<link rel="stylesheet" href="data:text/css,[role=alert]{display:none}" />\n      ')], 'S04'),
    D01: disabledBy('!length', 'D01'),
    D02: disabledBy('!status', 'D02'),
    D03: disabledBy('!closed', 'D03'),
    D04: disabledBy('!event', 'D04'),
    D05: disabledBy('!window.length', 'D05'),
    D08: editAt(source, [span(at.disabledElement, 'disabled: travarProp = false'),
      before(at.firstStatement, "const disabled = travarProp || !file.name.includes('.')\n  ")], 'D08'),
    C05: editAt(source, [span(at.buttonBlock, `{((disabled: boolean) => (${button}))(true)}`)], 'C05'),
  }
}

/** O texto do conserto de uma mensagem `(tag) arquivo:linha: achado; conserto: ...`. */
const fixOf = (problem: string) => problem.slice(problem.indexOf('; conserto: ') + '; conserto: '.length)

/** Amostras do A3C (componente Tela): troca do bloco do botão ou do alerta e inserção antes do return. */
const A3C_RETURN = '  return (\n'
const A3C_BUTTON_EXPR = A3C_BUTTON.trim().slice(1, -1)
const A3C_ALERT_EXPR = A3C_ALERT.trim().slice(1, -1)
const withHelper = (block: string, call: string, helper: string) => mutate(mutate(A3C, block, `      ${call}\n`), A3C_RETURN, `${helper}${A3C_RETURN}`)

test('REL-FIX-081 AC1 (TEST-RF69-01): o return do alerta e do botão é o do próprio componente (H01 a H06, A03, A04, A08, A08b)', () => {
  // AC6: ajudante importado de outro arquivo e embrulho do componente na página seguem sem prova aqui; limite declarado.
  const source = read(COMPONENT)
  assert.deepEqual(componentReturnProblems(source, REVIEW_COMPONENT), [], 'fonte real')
  assert.deepEqual(componentReturnProblems(A3C, 'Tela'), [], 'A3C')
  const good: Array<[string, string]> = [
    ['div em volta do alerta', aroundA3C('alert', '<div className="space-y-2">', '</div>')],
    ['div em volta do botão', aroundA3C('button', '<div className="space-y-2">', '</div>')],
    ['fragmento em volta do alerta', aroundA3C('alert', '<>', '</>')],
    ['fragmento em volta do botão', aroundA3C('button', '<>', '</>')],
    ['alerta em ternário', mutate(A3C, A3C_ALERT, `      {error ? (${A3C_ALERT_EXPR.slice('error && ('.length)} : null}\n`)],
    ["if (phase === 'saved') return null (COMPONENT_RETURNS)", mutate(A3C, A3C_RETURN, `  if (phase === 'saved') return null\n${A3C_RETURN}`)],
  ]
  for (const [label, altered] of good) {
    assert.notEqual(altered, A3C, label)
    assert.deepEqual(componentReturnProblems(altered, 'Tela'), [], label)
  }
  const unexported = mutate(A3C, 'export function Tela() {', 'function Tela() {')
  const samples: Array<[string, string, Array<[string, string]>]> = [
    ['ajudante com <fieldset disabled> em volta da chamada no botão',
      withHelper(A3C_BUTTON, '<fieldset disabled>{botaoExtrair()}</fieldset>', `  function botaoExtrair() {\n    return ${A3C_BUTTON_EXPR}\n  }\n`), [['(k)', 'botaoExtrair()']]],
    ['ajudante com <div hidden> em volta da chamada no alerta',
      withHelper(A3C_ALERT, '<div hidden>{avisoErro()}</div>', `  function avisoErro() {\n    return ${A3C_ALERT_EXPR}\n  }\n`), [['(l)', 'avisoErro()']]],
    ['IIFE com bloco nos dois', mutate(mutate(A3C, A3C_BUTTON, `      <fieldset disabled>{(() => {\n        return ${A3C_BUTTON_EXPR}\n      })()}</fieldset>\n`),
      A3C_ALERT, `      <div hidden>{(() => {\n        return ${A3C_ALERT_EXPR}\n      })()}</div>\n`), [['(k)', 'função anônima'], ['(l)', 'função anônima']]],
    ['função de módulo nos dois', mutate(mutate(mutate(A3C, A3C_BUTTON, '      <fieldset disabled><BotaoExtrair /></fieldset>\n'), A3C_ALERT, '      <div hidden><AvisoErro /></div>\n'),
      'export function Tela() {', `function BotaoExtrair() {\n  return ${A3C_BUTTON_EXPR}\n}\nfunction AvisoErro() {\n  return ${A3C_ALERT_EXPR}\n}\nexport function Tela() {`),
    [['(k)', 'BotaoExtrair()'], ['(l)', 'AvisoErro()']]],
    ['if (error) return null antes do return', mutate(A3C, A3C_RETURN, `  if (error) return null\n${A3C_RETURN}`), [['(l)', 'if (error) return null'], ['(k)', 'if (error) return null']]],
    // Mutante próprio V08: cada condição de COMPONENT_RETURNS vale uma vez; a segunda reprova.
    ["if (phase === 'saved') return null repetido", mutate(A3C, A3C_RETURN, `  if (phase === 'saved') return null\n  if (phase === 'saved') return null\n${A3C_RETURN}`),
      [['(l)', "if (phase === 'saved') return null"], ['(k)', "if (phase === 'saved') return null"]]],
    ['createPortal no alerta', mutate(A3C, A3C_ALERT, `      {error && createPortal(${A3C_ALERT_EXPR.slice('error && '.length)}, document.body)}\n`), [['(l)', 'createPortal']]],
    ['componente sem export', unexported, [['(l)', 'sem export'], ['(k)', 'sem export']]],
    ['export { Envolto as Tela }', `${unexported}function Envolto() {\n  return <div hidden><Tela /></div>\n}\nexport { Envolto as Tela }\n`, [['(l)', 'Envolto'], ['(k)', 'Envolto']]],
  ]
  for (const [label, altered, expected] of samples) {
    const problems = componentReturnProblems(altered, 'Tela')
    for (const [tag, name] of expected) assertCaughtName(problems, tag, name, label)
    assertFindingShape(problems, ['(l)', '(k)'], [COMPONENT], [altered], label)
  }
  const absent = componentReturnProblems(A3C, 'Outra')
  assertCaughtName(absent, '(l)', '0 declarações', 'componente com outro nome')
  assertFindingShape(absent, ['(l)', '(k)'], [COMPONENT], [A3C], 'componente com outro nome')

  const m = rf81Mutants(source)
  const mutants: Array<[string, string, string, string]> = [
    ['H01', m.H01, '(l)', 'função anônima'],
    ['H02', m.H02, '(k)', 'função anônima'],
    ['H03', m.H03, '(k)', 'botaoExtrair()'],
    ['H04', m.H04, '(l)', 'avisoErro()'],
    ['H05', m.H05, '(k)', 'BotaoExtrair()'],
    ['H06', m.H06, '(l)', 'avisoErro()'],
    ['A03', m.A03, '(l)', 'Envolto'],
    ['A04', m.A04, '(l)', 'if (error) return null'],
    ['A08', m.A08, '(l)', 'createPortal'],
    ['A08b', m.A08b, '(l)', 'createPortal'],
    ['C05', m.C05, '(k)', 'função anônima'],
  ]
  for (const [label, altered, tag, name] of mutants) {
    const problems = componentReturnProblems(altered, REVIEW_COMPONENT)
    assertCaughtName(problems, tag, name, label)
    assertFindingShape(problems, ['(l)', '(k)'], [COMPONENT], [altered], label)
  }
})

test('REL-FIX-081 AC2 (TEST-RF69-02): nenhum <style>, <link> nem dangerouslySetInnerHTML no componente (S01 a S04)', () => {
  // AC6: S05 (document.createElement('style') num efeito), CSS global e esconder por classe seguem sem prova aqui; limite declarado.
  const source = read(COMPONENT)
  assert.deepEqual(styleInjectionProblems(source), [], 'fonte real')
  assert.deepEqual(styleInjectionProblems(A3C), [], 'A3C')
  assert.deepEqual(styleInjectionProblems(mutate(A3C, '<div role="alert">', '<div className="p-3 sm:hidden" role="alert">')), [], 'className sm:hidden')
  const beforeAlert = (text: string) => mutate(A3C, A3C_ALERT, `      ${text}\n${A3C_ALERT}`)
  const samples: Array<[string, string, string]> = [
    ['<style> aberto', beforeAlert("<style>{'[role=alert]{display:none}'}</style>"), '<style>'],
    ['<style /> autofechado', beforeAlert('<style href="esconde" precedence="alta" />'), '<style>'],
    ['<link /> autofechado', beforeAlert('<link rel="stylesheet" href="/esconde.css" />'), '<link>'],
    ['<link> aberto', beforeAlert('<link rel="stylesheet" href="/esconde.css"></link>'), '<link>'],
    ['dangerouslySetInnerHTML', beforeAlert("<div dangerouslySetInnerHTML={{ __html: '<style>[role=alert]{display:none}</style>' }} />"), 'dangerouslySetInnerHTML'],
    ['<style> dentro do <p>', mutate(A3C, '<p>{error}</p>', "<p>{error}<style>{'p{display:none}'}</style></p>"), '<style>'],
  ]
  for (const [label, altered, name] of samples) {
    const problems = styleInjectionProblems(altered)
    assertCaughtName(problems, '(l)', name, label)
    assertFindingShape(problems, ['(l)'], [COMPONENT], [altered], label)
  }
  const m = rf81Mutants(source)
  const mutants: Array<[string, string, string]> = [
    ['S01', m.S01, '<style>'],
    ['S02', m.S02, 'dangerouslySetInnerHTML'],
    ['S03', m.S03, '<style>'],
    ['S04', m.S04, '<link>'],
  ]
  for (const [label, altered, name] of mutants) {
    const problems = styleInjectionProblems(altered)
    assertCaughtName(problems, '(l)', name, label)
    assertFindingShape(problems, ['(l)'], [COMPONENT], [altered], label)
  }
})

test('REL-FIX-081 AC3 (TEST-RF69-03): no disabled do botão só o nome disabled, ligado só como parâmetro do componente (D01 a D05, D08, C05)', () => {
  // AC6: este verificador é mais estrito que disabledNameProblems (REL-FIX-069 AC3 e AC5 aceitam disabled || ocupado); diferença declarada.
  const source = read(COMPONENT)
  assert.deepEqual(disabledPropOnlyProblems(source, REVIEW_COMPONENT), [], 'fonte real')
  assert.deepEqual(disabledPropOnlyProblems(A3C, 'Tela'), [], 'A3C')
  const disabled = 'disabled={disabled}'
  const signed = mutate(A3C, 'export function Tela() {', 'export function Tela({ disabled, file, draft, laudoId }) {')
  const good: Array<[string, string]> = [
    ['assinatura com disabled={disabled}', signed],
    ['disabled={(disabled)}', mutate(A3C, disabled, 'disabled={(disabled)}')],
    ['disabled={!!disabled}', mutate(A3C, disabled, 'disabled={!!disabled}')],
  ]
  for (const [label, altered] of good) assert.deepEqual(disabledPropOnlyProblems(altered, 'Tela'), [], label)
  const shadowed = mutate(mutate(A3C, 'export function Tela() {', 'export function Tela({ disabled, file }) {'),
    "  const [error, setError] = useState(null)\n", "  const [error, setError] = useState(null)\n  const disabled = !file\n")
  const samples: Array<[string, string, string]> = [
    ['disabled || !length', mutate(A3C, disabled, 'disabled={disabled || !length}'), 'length'],
    ['disabled || !status', mutate(A3C, disabled, 'disabled={disabled || !status}'), 'status'],
    ['disabled || ocupado', mutate(A3C, disabled, 'disabled={disabled || ocupado}'), 'ocupado'],
    ['disabled || !window.length', mutate(A3C, disabled, 'disabled={disabled || !window.length}'), 'window'],
    ['Tela({ disabled, file }) com const disabled = !file', shadowed, 'disabled = !file'],
  ]
  for (const [label, altered, name] of samples) {
    const problems = disabledPropOnlyProblems(altered, 'Tela')
    assertCaughtName(problems, '(k)', name, label)
    assertFindingShape(problems, ['(k)'], [COMPONENT], [altered], label)
  }
  // Diferença declarada: o verificador antigo aceita disabled || ocupado; o novo reprova.
  const busy = mutate(signed, disabled, 'disabled={disabled || ocupado}')
  assert.deepEqual(disabledNameProblems(busy), [], 'disabledNameProblems aceita disabled || ocupado')
  assertCaughtName(disabledPropOnlyProblems(busy, 'Tela'), '(k)', 'ocupado', 'disabledPropOnlyProblems reprova disabled || ocupado')

  const m = rf81Mutants(source)
  assert.deepEqual(rf69Problems(m.D01), [], 'D01: o verificador novo não entra em rf69Problems')
  const mutants: Array<[string, string, string]> = [
    ['D01', m.D01, 'length'],
    ['D02', m.D02, 'status'],
    ['D03', m.D03, 'closed'],
    ['D04', m.D04, 'event'],
    ['D05', m.D05, 'window'],
    ['D08', m.D08, 'disabled = travarProp'],
    ['C05', m.C05, 'parâmetro de função anônima'],
  ]
  for (const [label, altered, name] of mutants) {
    const problems = disabledPropOnlyProblems(altered, REVIEW_COMPONENT)
    assertCaughtName(problems, '(k)', name, label)
    assertFindingShape(problems, ['(k)'], [COMPONENT], [altered], label)
  }
})

test('REL-FIX-081 AC4 (MNT-RF69-01): o conserto diz qual lista ampliar na mesma mudança, e o phase no alerta tem conserto próprio (M1 a M5)', () => {
  // AC6: o texto do conserto não muda nenhuma condição; o teto de 300 caracteres segue em assertFindingShape.
  const source = read(COMPONENT)
  const at = rf69Points(source)
  const points = rf81Points(source)
  const atRf38 = rf38Points(source)
  const variants: Array<[string, string, ReadonlyArray<string>]> = [
    ['M1', insertAt(source, at.sectionTag, " aria-busy={phase === 'extracting'}", 'M1'), ['(l)', '(k)']],
    ['M2', insertAt(source, at.sectionTag, ' data-phase={phase}', 'M2'), ['(l)']],
    ['M3', retagElement(source, points.paragraph, 'span', 'span', 'M3'), ['(l)']],
    ['M4', wrapNode(source, at.alertBlock, '<Card>\n      ', '\n      </Card>', 'M4'), ['(l)']],
  ]
  const cites: Record<string, ReadonlyArray<string>> = {
    '(l)': ['PATH_ATTRIBUTES', 'ANCESTOR_TAGS'],
    '(k)': ['BUTTON_ATTRIBUTES', 'PATH_ATTRIBUTES', 'ANCESTOR_TAGS'],
    '(r)': ['PHASE_PLACES'],
  }
  const messages: string[] = []
  const lists = [...cites['(k)'], ...cites['(r)']]
  for (const [label, altered, tags] of variants) {
    const problems = rf69PathProblems(altered)
    assertTags(problems, [...tags], altered, label)
    messages.push(...problems)
    for (const problem of problems) {
      const tag = problem.slice(0, 3)
      const fix = fixOf(problem)
      if (label === 'M2') {
        // Conserto próprio do phase: cita phase e não manda ampliar lista de atributos.
        assert.ok(fix.includes('phase'), `${label}: conserto do phase sem citar phase: ${problem}`)
        for (const list of lists) assert.ok(!fix.includes(list), `${label}: conserto do phase cita ${list}: ${problem}`)
        continue
      }
      for (const list of cites[tag] ?? []) assert.ok(fix.includes(list), `${label}: conserto de ${tag} sem citar ${list}: ${problem}`)
      assert.ok(fix.includes('na mesma mudança'), `${label}: conserto sem "na mesma mudança": ${problem}`)
    }
  }
  const outside = insertAt(source, atRf38.afterEffect, "\n  function limparFase() {\n    setPhase('idle')\n  }", 'M5')
  const phaseProblems = phaseCallProblems(outside)
  assertCaughtName(phaseProblems, '(r)', "setPhase('idle')", 'M5')
  assertFindingShape(phaseProblems, ['(r)'], [COMPONENT], [outside], 'M5')
  for (const problem of phaseProblems) {
    assert.ok(fixOf(problem).includes('PHASE_PLACES') && fixOf(problem).includes('na mesma mudança'), `M5: conserto sem PHASE_PLACES: ${problem}`)
  }
  messages.push(...phaseProblems)

  // Consertos dos verificadores novos: citam a constante que se amplia quando há uma.
  const m = rf81Mutants(source)
  const newChecks: Array<[string, string[], string]> = [
    ['A03 (a)', componentReturnProblems(m.A03, REVIEW_COMPONENT), 'REVIEW_COMPONENT'],
    ['A04 (d)', componentReturnProblems(m.A04, REVIEW_COMPONENT), 'COMPONENT_RETURNS'],
    ['A08 (c)', componentReturnProblems(m.A08, REVIEW_COMPONENT), 'RETURN_PATH_KINDS'],
    ['H03 (b)', componentReturnProblems(m.H03, REVIEW_COMPONENT), 'REVIEW_COMPONENT'],
    ['S01', styleInjectionProblems(m.S01), 'STYLE_TAGS'],
    ['D08', disabledPropOnlyProblems(m.D08, REVIEW_COMPONENT), 'REVIEW_COMPONENT'],
  ]
  for (const [label, problems, constant] of newChecks) {
    assert.ok(problems.length > 0, `${label}: o verificador não acusou nada`)
    assert.ok(problems.some((problem) => fixOf(problem).includes(constant) && fixOf(problem).includes('na mesma mudança')),
      `${label}: conserto sem citar ${constant} na mesma mudança: ${problems.join(' ; ')}`)
    messages.push(...problems)
  }

  // Teto de 300 caracteres e forma da mensagem nos três verificadores novos, em todo mutante da story.
  for (const [label, altered] of Object.entries(m)) assertFindingShape(rf81Problems(altered), ['(l)', '(k)'], [COMPONENT], [altered], `${label}, três verificadores`)

  // Todo nome em maiúsculas citado num conserto existe como const deste arquivo.
  const own = parse('leitura-local-erros.test.ts', readFileSync(import.meta.filename, 'utf8'))
  const constants = new Set(own.statements.filter(ts.isVariableStatement)
    .filter((statement) => (statement.declarationList.flags & ts.NodeFlags.Const) !== 0)
    .flatMap((statement) => statement.declarationList.declarations.flatMap((declaration) => bindingNames(declaration.name))))
  const cited = new Set([...lists, 'REVIEW_COMPONENT', 'COMPONENT_RETURNS', 'RETURN_PATH_KINDS', 'STYLE_TAGS',
    ...messages.flatMap((problem) => fixOf(problem).match(/\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+\b/g) ?? [])])
  for (const name of cited) assert.ok(constants.has(name), `conserto cita ${name}, que não é const deste arquivo`)
})

test('REL-FIX-081 AC5: refatorações legítimas do fonte real, pela AST, não reprovam nos três verificadores novos', () => {
  // AC6: disabled || ocupado e if (!file) return null reprovam por desenho (custo declarado) e não entram aqui.
  const source = read(COMPONENT)
  assert.deepEqual(rf81Problems(source), [], 'fonte real')
  const at = rf69Points(source)
  const points = rf81Points(source)
  const atRf38 = rf38Points(source)
  assert.ok(atRf38.iconClass && points.alertRight, 'ícone ou bloco do alerta não achados pela AST; ajuste este autoteste')
  const variants: Array<[string, string]> = [
    ['<div className="space-y-2"> em volta do alerta', wrapNode(source, at.alertBlock, '<div className="space-y-2">\n      ', '\n      </div>', 'div no alerta')],
    ['<div className="space-y-2"> em volta do botão', wrapNode(source, at.buttonBlock, '<div className="space-y-2">\n      ', '\n      </div>', 'div no botão')],
    ['fragmento em volta do alerta', wrapNode(source, at.alertBlock, '<>\n      ', '\n      </>', 'fragmento no alerta')],
    ['fragmento em volta do botão', wrapNode(source, at.buttonBlock, '<>\n      ', '\n      </>', 'fragmento no botão')],
    ['alerta em ternário', replaceNode(source, at.alertBlock, `{error ? ${points.alertRight} : null}`, 'ternário')],
    ['id no alerta', insertAt(source, atRf38.afterRole, ' id="erro-leitura-local"', 'id')],
    ['data-testid no alerta', insertAt(source, atRf38.afterRole, ' data-testid="erro-leitura"', 'data-testid')],
    ['aria-live="assertive" no alerta', insertAt(source, atRf38.afterRole, ' aria-live="assertive"', 'aria-live')],
    ['aria-describedby no botão', insertAt(source, at.describedBy, '\n          aria-describedby="local-extraction-title"', 'aria-describedby')],
    ['className com sm:hidden', replaceNode(source, atRf38.iconClass, atRf38.iconClass.getText().replace(/"$/, ' sm:hidden"'), 'sm:hidden')],
    ['disabled={(disabled)}', replaceNode(source, atRf38.disabled, 'disabled={(disabled)}', 'parênteses')],
    ['disabled={!!disabled}', replaceNode(source, atRf38.disabled, 'disabled={!!disabled}', '!!')],
    ['onClick em bloco', withRetryClick(source, 'onClick={() => { void extract() }}', 'onClick em bloco')],
  ]
  for (const [label, altered] of variants) {
    assert.notEqual(altered, source, label)
    assert.deepEqual(rf81Problems(altered), [], label)
  }
})

// ---------------------------------------------------------------------------
// REL-FIX-099 (B-125): pontos 1, 2, 5 e 7 da linha B-125, o que sobra do gate da REL-FIX-081.
// retryClickProblems, (k): o botão de extração tem um só onClick, e o texto dele, sem espaços,
// está em RETRY_CLICKS; prende o onClick que retorna cedo (C02) e o abort() extra no onClick (N07).
// componentReturnProblems passa a exigir que o return dono do alerta e do botão seja o último
// comando do componente (X01). A ligação do disabled fora do parâmetro do componente cita só o
// elemento disabled do padrão. rf81Problems agrega os quatro verificadores.
// Custo declarado: onClick por handler nomeado (onClick={onExtract}) reprova; a mensagem diz o
// que ampliar. Seguem sem prova aqui (linhas novas do plano): o return antecipado dentro de
// extract(), montagem dos mutantes da REL-FIX-081 sob demanda, disabled por forma (reatribuição,
// alias, tautologia) e estilo por caminho indireto (createElement, tag dinâmica,
// dangerouslySetInnerHTML por atributo espalhado).
// ---------------------------------------------------------------------------

const spanOf = (node: ts.Node | undefined, text: string): [number | undefined, number | undefined, string] => [node?.getStart(), node?.getEnd(), text]
const insertBefore = (position: number | undefined, text: string): [number | undefined, number | undefined, string] => [position, position, text]

/** REL-FIX-099: o onClick do botão de extração e o fim do return de saved no fonte real, achados pela AST. */
function rf99Points(source: string) {
  const sf = parse(COMPONENT, source)
  const button = retryButton(sf)
  const click = typeof button === 'string'
    ? undefined
    : button.openingElement.attributes.properties.find((attribute) => ts.isJsxAttribute(attribute) && attribute.name.getText() === 'onClick')
  const component = functionsNamed(sf, REVIEW_COMPONENT)[0]
  const saved = component?.body?.statements.find((statement) => ts.isIfStatement(statement) && flat(statement.expression) === "phase==='saved'")
  const savedRoot = saved ? descendants(saved).find(ts.isJsxElement) : undefined
  return { click, savedClose: savedRoot?.closingElement.getStart() }
}

test('REL-FIX-099 AC1 (C02): o onClick do botão de extração só chama extract(), com o texto em RETRY_CLICKS (C02, C02b, C02c, N07)', () => {
  // AC5: o handler nomeado reprova por desenho (custo declarado); quem o quiser amplia RETRY_CLICKS na mesma mudança.
  const source = read(COMPONENT)
  assert.deepEqual(retryClickProblems(source), [], 'fonte real')
  assert.deepEqual(retryClickProblems(A3C), [], 'A3C')
  const click = 'onClick={() => void extract()}'
  const good: Array<[string, string]> = [
    ['onClick em bloco', mutate(A3C, click, 'onClick={() => { void extract() }}')],
    ['onClick em bloco com ponto e vírgula', mutate(A3C, click, 'onClick={() => { void extract(); }}')],
    ['onClick em duas linhas', mutate(A3C, click, 'onClick={() =>\n          void extract()}')],
  ]
  for (const [label, altered] of good) assert.deepEqual(retryClickProblems(altered), [], label)
  const samples: Array<[string, string, string]> = [
    ['handler nomeado', mutate(A3C, click, 'onClick={onExtract}'), 'onClick={onExtract}'],
    ['extract(true)', mutate(A3C, click, 'onClick={() => void extract(true)}'), 'extract(true)'],
    ['abort() extra (N07)', mutate(A3C, click, 'onClick={() => { void extract(); controllerRef.current?.abort() }}'), 'abort()'],
    ['dois onClick', mutate(A3C, click, `${click} onClick={() => {}}`), '2 onClick'],
    ['sem onClick', mutate(A3C, ` ${click}`, ''), '0 onClick'],
  ]
  for (const [label, altered, name] of samples) {
    const problems = retryClickProblems(altered)
    assertCaughtName(problems, '(k)', name, label)
    assertFindingShape(problems, ['(k)'], [COMPONENT], [altered], label)
  }
  const at = rf99Points(source)
  const mutants: Array<[string, string, string]> = [
    ['C02', 'onClick={() => { if (!length) return; void extract() }}', 'if (!length) return'],
    ['C02b', 'onClick={() => { if (disabled) return; void extract() }}', 'if (disabled) return'],
    ['C02c', 'onClick={() => { if (!status) return; void extract() }}', 'if (!status) return'],
    ['N07', 'onClick={() => { void extract(); controllerRef.current?.abort() }}', 'abort()'],
  ]
  for (const [label, text, name] of mutants) {
    const altered = editAt(source, [spanOf(at.click, text)], label)
    const problems = retryClickProblems(altered)
    assertCaughtName(problems, '(k)', name, label)
    assertFindingShape(problems, ['(k)'], [COMPONENT], [altered], label)
    assert.ok(problems.every((problem) => fixOf(problem).includes('RETRY_CLICKS') && fixOf(problem).includes('na mesma mudança')), `${label}: conserto sem RETRY_CLICKS`)
  }
})

test('REL-FIX-099 AC2 (TEST-RF81-01): o return dono do alerta e do botão é o último comando do componente (X01)', () => {
  // AC5: o return antecipado de COMPONENT_RETURNS segue aceito só sem o alerta e sem o botão; sem o
  // if (phase === 'saved') no fonte real, o X01 não se monta e este teste cai com "ponto não encontrado pela AST".
  const source = read(COMPONENT)
  assert.deepEqual(componentReturnProblems(source, REVIEW_COMPONENT), [], 'fonte real')
  const inSaved = (block: string) => mutate(mutate(A3C, block, ''), A3C_RETURN,
    `  if (phase === 'saved') return (\n    <div role="status">\n${block}    </div>\n  )\n${A3C_RETURN}`)
  const samples: Array<[string, string, string]> = [
    ['alerta no return de saved', inSaved(A3C_ALERT), '(l)'],
    ['botão no return de saved', inSaved(A3C_BUTTON), '(k)'],
  ]
  for (const [label, altered, tag] of samples) {
    const problems = componentReturnProblems(altered, 'Tela')
    assertCaughtName(problems, tag, "no return de if (phase==='saved')", label)
    assertFindingShape(problems, ['(l)', '(k)'], [COMPONENT], [altered], label)
  }
  const at = rf99Points(source)
  const points = rf81Points(source)
  const x01 = editAt(source, [spanOf(points.alertBlock, ''), insertBefore(at.savedClose, `${points.alertBlock?.getText()}\n      `)], 'X01')
  const problems = componentReturnProblems(x01, REVIEW_COMPONENT)
  assertCaughtName(problems, '(l)', "no return de if (phase==='saved')", 'X01')
  assertFindingShape(problems, ['(l)', '(k)'], [COMPONENT], [x01], 'X01')
  assert.ok(problems.every((problem) => fixOf(problem).includes('COMPONENT_RETURNS')), 'X01: conserto sem COMPONENT_RETURNS')
})

test('REL-FIX-099 AC3 (TEST-RF81-06): a ligação do disabled fora do parâmetro cita só o elemento disabled, dentro de 300 caracteres', () => {
  // AC5: amostras de padrão longo, o componente renomeado e embrulhado por uma casca com o nome exportado.
  const source = read(COMPONENT)
  const points = rf81Points(source)
  const shell = '\nexport function LocalExtractionReview(props: Props) {\n  return <div hidden><LocalExtractionReviewInner {...props} /></div>\n}\n'
  const renamed = editAt(source, [spanOf(points.exportKeyword, ''), spanOf(points.component?.name, 'LocalExtractionReviewInner'),
    insertBefore(source.length, shell)], 'casca')
  const longPattern = mutate(A3C, 'export function Tela() {',
    'function TelaInterna({ arquivoDoLaudoSelecionado, imagemDaFotoDoLaudo = null, identificadorDoLaudo, disabled = false, aoSalvar }) {')
    + 'export function Tela(props) {\n  return <div hidden><TelaInterna {...props} /></div>\n}\n'
  const samples: Array<[string, string, string, string]> = [
    ['casca do fonte real', renamed, REVIEW_COMPONENT, 'parâmetro de LocalExtractionReviewInner(): disabled = false'],
    ['casca do A3C com padrão longo', longPattern, 'Tela', 'parâmetro de TelaInterna(): disabled = false'],
  ]
  for (const [label, altered, name, cited] of samples) {
    const problems = disabledPropOnlyProblems(altered, name)
    assertCaughtName(problems, '(k)', cited, label)
    assertFindingShape(problems, ['(k)'], [COMPONENT], [altered], label)
  }
  assertFindingShape(rf81Problems(renamed), ['(l)', '(k)'], [COMPONENT], [renamed], 'casca do fonte real, quatro verificadores')
})

test('REL-FIX-099 AC4 (TEST-RF81-04): rf81Problems traz os achados dos quatro verificadores, na ordem, num mutante com os quatro defeitos', () => {
  // AC5: cada verificador acusa sozinho um defeito do mutante; tirar um do agregador deixa este teste vermelho.
  const source = read(COMPONENT)
  const at = rf99Points(source)
  const points = rf81Points(source)
  const four = editAt(source, [
    spanOf(at.click, 'onClick={() => { if (!length) return; void extract() }}'),
    insertBefore(points.alertBlock?.getStart(), "<style>{'[role=alert]{display:none}'}</style>\n      "),
    spanOf(points.disabled, 'disabled={disabled || !length}'),
    insertBefore(points.mainReturn, 'if (error) return null\n\n  '),
  ], 'quatro defeitos')
  const parts: Array<[string, string[], string, string]> = [
    ['componentReturnProblems', componentReturnProblems(four, REVIEW_COMPONENT), '(l)', 'if (error) return null'],
    ['styleInjectionProblems', styleInjectionProblems(four), '(l)', '<style>'],
    ['disabledPropOnlyProblems', disabledPropOnlyProblems(four, REVIEW_COMPONENT), '(k)', 'usa length'],
    ['retryClickProblems', retryClickProblems(four), '(k)', 'if (!length) return'],
  ]
  for (const [label, problems, tag, name] of parts) assertCaughtName(problems, tag, name, label)
  const all = rf81Problems(four)
  assert.deepEqual(all, parts.flatMap(([, problems]) => problems), 'rf81Problems difere dos quatro verificadores na ordem')
  assertFindingShape(all, ['(l)', '(k)'], [COMPONENT], [four], 'quatro defeitos')
})
