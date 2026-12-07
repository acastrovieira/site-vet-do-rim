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
    'if(resultado.aviso){setErroStorage(resultado.aviso);return}',
    'setConfirmDeletar(null)',
    'carregarRegistros()',
  ])

  const ramo = body.statements[1]
  assert.ok(ts.isIfStatement(ramo), 'segunda instrução é o if do aviso')
  assert.equal(flat(ramo.expression), 'resultado.aviso', 'a condição é exatamente resultado.aviso (D1/M18)')
  assert.equal(ramo.elseStatement, undefined)
  assert.ok(ts.isBlock(ramo.thenStatement))
  assert.deepEqual(ramo.thenStatement.statements.map(flat), ['setErroStorage(resultado.aviso)', 'return'])
  assert.ok(ts.isReturnStatement(ramo.thenStatement.statements[1]))
  assert.equal(ramo.thenStatement.statements[1].expression, undefined)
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
