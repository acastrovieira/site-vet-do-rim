// REL-FIX-034 (B-75): forma do `handleDeletar` de ControlePesoTool.tsx, por AST.
// O harness de render não clica (renderToStaticMarkup), então a prova do componente é
// por fonte, não por tela (L1 da REL-FIX-027): o tratador chama `deletarPesoComAviso`,
// não tem `try`, e no ramo de falha mostra o aviso e retorna ANTES de fechar a
// confirmação e de recarregar (D2 do @po: a confirmação fica aberta).
// Também: as funções novas de peso-controller.ts só reconhecem o erro (sem `new`),
// nenhum `console.` nos dois arquivos (AC8) e nenhum caractere invisível literal nos
// arquivos da story (AC10). Lê arquivos como texto; não executa código de `src/`.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'
import ts from 'typescript'

const webRoot = resolve(import.meta.dirname, '../..')
const read = (path: string) => readFileSync(resolve(webRoot, path), 'utf8')

const PESO_TOOL = 'src/components/ferramentas/ControlePesoTool.tsx'
const PESO_CONTROLLER = 'src/lib/peso-controller.ts'
const PESO_SPEC = '@/lib/peso-controller'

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

/** Texto do nó sem espaços nem ponto e vírgula final, para comparar forma. */
const flat = (node: ts.Node) => node.getText().replace(/\s+/g, '').replace(/;$/, '')

function functionNamed(sf: ts.SourceFile, name: string): ts.FunctionDeclaration {
  const found = descendants(sf).filter(
    (node): node is ts.FunctionDeclaration => ts.isFunctionDeclaration(node) && node.name?.text === name,
  )
  assert.equal(found.length, 1, `uma só função ${name}`)
  assert.ok(found[0].body, `${name} tem corpo`)
  return found[0]
}

function namedImportsFrom(sf: ts.SourceFile, spec: string): string[] {
  const names: string[] = []
  for (const statement of sf.statements) {
    if (!ts.isImportDeclaration(statement)) continue
    if (!ts.isStringLiteral(statement.moduleSpecifier) || statement.moduleSpecifier.text !== spec) continue
    const bindings = statement.importClause?.namedBindings
    if (bindings && ts.isNamedImports(bindings)) {
      for (const element of bindings.elements) names.push(element.name.text)
    }
  }
  return names
}

function callsTo(root: ts.Node, name: string): ts.CallExpression[] {
  return descendants(root).filter(
    (node): node is ts.CallExpression =>
      ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === name,
  )
}

test('REL-FIX-034 AC5: handleDeletar chama deletarPesoComAviso, sem try, e o ramo do aviso retorna antes de fechar e recarregar', () => {
  const sf = parse(PESO_TOOL, read(PESO_TOOL))
  const handler = functionNamed(sf, 'handleDeletar')
  const body = handler.body as ts.Block

  assert.deepEqual(handler.parameters.map(flat), ['id:string'])
  assert.equal(descendants(body).some(ts.isTryStatement), false, 'sem try no handleDeletar')
  assert.equal(descendants(body).some(ts.isCatchClause), false, 'sem catch no handleDeletar')

  // A forma inteira, na ordem: chamar, tratar a falha e retornar, fechar, recarregar.
  assert.deepEqual(body.statements.map(flat), [
    'constresultado=deletarPesoComAviso(id)',
    'if(resultado.aviso){setErroStorage(resultado.aviso)setFalhasDoHistorico((n)=>n+1)return}',
    'setConfirmDeletar(null)',
    'carregarRegistros()',
  ])

  const ramo = body.statements[1]
  assert.ok(ts.isIfStatement(ramo), 'segunda instrução é o if do aviso')
  assert.equal(flat(ramo.expression), 'resultado.aviso', 'a condição é exatamente resultado.aviso (D1/M18)')
  assert.equal(ramo.elseStatement, undefined)
  assert.ok(ts.isBlock(ramo.thenStatement))
  assert.deepEqual(ramo.thenStatement.statements.map(flat), ['setErroStorage(resultado.aviso)', 'setFalhasDoHistorico((n)=>n+1)', 'return'])
  assert.ok(ts.isReturnStatement(ramo.thenStatement.statements[2]))
  assert.equal(ramo.thenStatement.statements[2].expression, undefined)
  assert.equal(callsTo(ramo, 'setConfirmDeletar').length, 0, 'o ramo de falha não fecha a confirmação (D2)')
  assert.equal(callsTo(ramo, 'carregarRegistros').length, 0, 'o ramo de falha não recarrega (zeraria o aviso)')
})

test('REL-FIX-034 AC5: o componente importa deletarPesoComAviso e não importa nem chama deletarPeso', () => {
  const sf = parse(PESO_TOOL, read(PESO_TOOL))
  const imports = namedImportsFrom(sf, PESO_SPEC)
  assert.ok(imports.includes('deletarPesoComAviso'), 'importa deletarPesoComAviso')
  assert.equal(imports.includes('deletarPeso'), false, 'não importa deletarPeso')
  assert.equal(callsTo(sf, 'deletarPeso').length, 0, 'não chama deletarPeso')
  assert.deepEqual(callsTo(sf, 'deletarPesoComAviso').map(flat), ['deletarPesoComAviso(id)'])
})

test('REL-FIX-034 AC6: as funções novas de peso-controller.ts só reconhecem RegistroPesoError, sem criar erro', () => {
  const sf = parse(PESO_CONTROLLER, read(PESO_CONTROLLER))
  const aviso = functionNamed(sf, 'avisoDeFalhaDoHistorico')
  const deletar = functionNamed(sf, 'deletarPesoComAviso')
  for (const fn of [aviso, deletar]) {
    assert.ok(fn.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword), `${fn.name?.text} exportada`)
    assert.equal(descendants(fn).some(ts.isNewExpression), false, `${fn.name?.text} sem new`)
    assert.equal(descendants(fn).some(ts.isThrowStatement), false, `${fn.name?.text} sem throw`)
  }
  const instanceofs = descendants(aviso).filter(
    (node): node is ts.BinaryExpression =>
      ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.InstanceOfKeyword,
  )
  assert.deepEqual(instanceofs.map(flat), ['errorinstanceofRegistroPesoError'])
  assert.equal(callsTo(deletar, 'deletarPeso').length, 1, 'deletarPesoComAviso reaproveita deletarPeso')
  assert.equal(callsTo(deletar, 'avisoDeFalhaDoHistorico').length, 1, 'o texto vem de avisoDeFalhaDoHistorico')
})

test('REL-FIX-034 AC8: nenhum console. no componente nem em peso-controller.ts', () => {
  for (const file of [PESO_TOOL, PESO_CONTROLLER]) {
    assert.equal(read(file).includes('console.'), false, `${file} sem console.`)
  }
})

// Mesma expressão de erros-nos-componentes.test.ts (AC24 b da REL-FIX-027).
const INVISIBLE = /[\u00A0\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180E\u2000-\u200F\u2028-\u202F\u205F-\u206F\u2800\u3000\u3164\uFEFF\uFFA0]/u
const STORY_FILES = [
  PESO_TOOL,
  PESO_CONTROLLER,
  'tests/unit/peso-controller-exclusao.test.ts',
  'tests/unit/controle-peso-exclusao-componente.test.ts',
  '../docs/stories/REL-FIX-034.controle-de-peso-excluir-registro-avisa-quando-o-navegador-recusa-gravar.md',
]

test('REL-FIX-034 AC10: nenhum caractere invisível literal nos arquivos da story', () => {
  for (const file of STORY_FILES) {
    const lines = read(file).split('\n')
    const problems = lines.flatMap((line, index) => (INVISIBLE.test(line) ? [`${file}:${index + 1}`] : []))
    assert.deepEqual(problems, [], 'caractere invisível literal')
  }
  // A expressão funciona (não foi convertida em caracteres literais por engano).
  assert.equal(INVISIBLE.test(String.fromCharCode(0x200b)), true)
  assert.equal(INVISIBLE.test(String.fromCharCode(0xfeff)), true)
  assert.equal(INVISIBLE.test('acentuação comum: ã é ç'), false)
})

// ---------------------------------------------------------------------------
// Iteração 2 (TEST-RF34-01): travas do JSX. O corpo do handleDeletar já está preso
// acima; aqui, o caminho do clique até a tela: o botão Confirmar chama só o tratador
// (AC12) e o aviso é desenhado sem depender da confirmação (AC13). Prova por fonte.
// ---------------------------------------------------------------------------

/** Elemento raiz do JSX devolvido por ControlePesoTool (o `return (` do corpo). */
function jsxDevolvido(sf: ts.SourceFile): ts.JsxElement {
  const fn = functionNamed(sf, 'ControlePesoTool')
  const returns = (fn.body as ts.Block).statements.filter(ts.isReturnStatement)
  assert.equal(returns.length, 1, 'ControlePesoTool tem um só return no corpo')
  let expr = returns[0].expression
  while (expr && ts.isParenthesizedExpression(expr)) expr = expr.expression
  assert.ok(expr && ts.isJsxElement(expr), 'o return devolve um elemento JSX')
  return expr
}

const semParenteses = (node: ts.Node): ts.Node => {
  let atual = node.parent
  while (ts.isParenthesizedExpression(atual)) atual = atual.parent
  return atual
}

const tagName = (el: ts.JsxElement | ts.JsxSelfClosingElement) =>
  (ts.isJsxElement(el) ? el.openingElement : el).tagName.getText()

const atributos = (el: ts.JsxElement | ts.JsxSelfClosingElement) =>
  (ts.isJsxElement(el) ? el.openingElement : el).attributes.properties

const textoDireto = (el: ts.JsxElement) =>
  el.children.filter(ts.isJsxText).map((t) => t.text.trim()).filter(Boolean).join(' ')

function atributo(el: ts.JsxElement | ts.JsxSelfClosingElement, nome: string): ts.JsxAttribute | undefined {
  return atributos(el).find((a): a is ts.JsxAttribute => ts.isJsxAttribute(a) && a.name.getText() === nome)
}

test('REL-FIX-034 AC12: o botão Confirmar da exclusão chama handleDeletar(r.id) e nada mais', () => {
  const sf = parse(PESO_TOOL, read(PESO_TOOL))
  const raiz = jsxDevolvido(sf)

  // (a) uma condicional confirmDeletar===r.id, com um só <button> "Confirmar" no ramo verdadeiro.
  const condicionais = descendants(raiz).filter(
    (n): n is ts.ConditionalExpression => ts.isConditionalExpression(n) && flat(n.condition) === 'confirmDeletar===r.id',
  )
  assert.equal(condicionais.length, 1, 'uma condicional confirmDeletar===r.id')
  const confirmar = descendants(condicionais[0].whenTrue).filter(
    (n): n is ts.JsxElement => ts.isJsxElement(n) && tagName(n) === 'button' && textoDireto(n) === 'Confirmar',
  )
  assert.equal(confirmar.length, 1, 'um botão Confirmar')
  const botao = confirmar[0]

  // (b) atributos, na ordem: onClick e className (sem disabled nem outro).
  assert.deepEqual(atributos(botao).map((a) => (ts.isJsxAttribute(a) ? a.name.getText() : flat(a))), ['onClick', 'className'])

  // (c) o onClick é exatamente a seta com corpo de expressão.
  const onClick = atributo(botao, 'onClick')
  assert.ok(onClick?.initializer && ts.isJsxExpression(onClick.initializer) && onClick.initializer.expression)
  assert.equal(flat(onClick.initializer.expression), '()=>handleDeletar(r.id)')

  // (d) handleDeletar aparece duas vezes no arquivo: a declaração e essa chamada.
  const usos = descendants(sf).filter((n): n is ts.Identifier => ts.isIdentifier(n) && n.text === 'handleDeletar')
  assert.equal(usos.length, 2, 'declaração e a chamada do botão Confirmar')
  assert.ok(usos.some((u) => ts.isFunctionDeclaration(u.parent) && u.parent.name === u), 'uma é a declaração')
  assert.ok(usos.some((u) => onClick.initializer !== undefined && u.pos >= onClick.initializer.pos && u.end <= onClick.initializer.end), 'a outra está no onClick do Confirmar')

  // (e) nenhuma chamada a carregarRegistros dentro do JSX devolvido.
  assert.equal(callsTo(raiz, 'carregarRegistros').length, 0, 'o JSX não recarrega no clique')
})

test('REL-FIX-034 AC13: o aviso role="alert" é desenhado só por erroStorage, fora da confirmação', () => {
  const sf = parse(PESO_TOOL, read(PESO_TOOL))
  const raiz = jsxDevolvido(sf)
  assert.equal(tagName(raiz), 'div')
  assert.equal(flat(atributo(raiz, 'className') as ts.JsxAttribute), 'className="space-y-6"')

  // (a) um só elemento com role="alert".
  const alertas = descendants(raiz).filter(
    (n): n is ts.JsxElement | ts.JsxSelfClosingElement =>
      (ts.isJsxElement(n) || ts.isJsxSelfClosingElement(n)) &&
      (() => {
        const role = atributo(n, 'role')
        return Boolean(role?.initializer && ts.isStringLiteral(role.initializer) && role.initializer.text === 'alert')
      })(),
  )
  assert.equal(alertas.length, 1, 'um elemento role="alert"')
  const alerta = alertas[0]

  // (b) operando direito de um && cujo operando esquerdo é exatamente erroStorage.
  const binario = semParenteses(alerta)
  assert.ok(
    ts.isBinaryExpression(binario) && binario.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken,
    'o aviso é o lado direito de um &&',
  )
  let direito: ts.Node = binario.right
  while (ts.isParenthesizedExpression(direito)) direito = direito.expression
  // Compara por identidade num booleano: um AssertionError com nós do TypeScript no diff estoura a memória.
  assert.ok(direito === alerta, 'o aviso é o operando direito')
  assert.equal(flat(binario.left), 'erroStorage', 'a condição é só erroStorage')

  // (c) a expressão JSX com esse && é filha direta da raiz, sem outra condição acima.
  const expressao = semParenteses(binario)
  assert.ok(ts.isJsxExpression(expressao), 'o && está numa expressão JSX')
  assert.ok(expressao.parent === raiz, 'filha direta do <div className="space-y-6">')
  assert.ok(raiz.children.includes(expressao))

  // (d) o texto do aviso aparece: uma expressão JSX que é exatamente erroStorage.
  const textos = descendants(alerta).filter(
    (n): n is ts.JsxExpression => ts.isJsxExpression(n) && n.expression !== undefined && flat(n.expression) === 'erroStorage',
  )
  assert.equal(textos.length, 1, 'o bloco mostra {erroStorage}')
})

test('REL-FIX-034 AC13 (reforço): o bloco do aviso não tem atributo que o esconda', () => {
  // Mortos por este teste: hidden={...} ou className condicional à confirmação no bloco
  // role="alert" (o aviso ficaria no DOM, mas invisível com a confirmação aberta).
  // Atributos novos que não escondem (ref, tabIndex, id, para a B-85) continuam livres.
  const sf = parse(PESO_TOOL, read(PESO_TOOL))
  const raiz = jsxDevolvido(sf)
  const alertas = descendants(raiz).filter(
    (n): n is ts.JsxElement => ts.isJsxElement(n) && atributo(n, 'role') !== undefined && flat(atributo(n, 'role') as ts.JsxAttribute) === 'role="alert"',
  )
  assert.equal(alertas.length, 1, 'um elemento role="alert"')
  const props = atributos(alertas[0])
  assert.equal(props.some(ts.isJsxSpreadAttribute), false, 'sem atributo espalhado')
  const nomes = props.map((a) => (ts.isJsxAttribute(a) ? a.name.getText() : ''))
  for (const proibido of ['hidden', 'style', 'aria-hidden', 'inert']) {
    assert.equal(nomes.includes(proibido), false, `sem ${proibido} no bloco do aviso`)
  }
  const classe = atributo(alertas[0], 'className')
  assert.ok(classe?.initializer && ts.isStringLiteral(classe.initializer), 'className é texto fixo')
  assert.equal(/(^|\s)(hidden|invisible|sr-only|opacity-0)(\s|$)/.test(classe.initializer.text), false, 'sem classe que esconda')
})
