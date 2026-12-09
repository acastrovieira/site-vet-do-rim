// REL-FIX-037 (B-85): forma do `handleLimpar` de ControlePesoTool.tsx e do contador de
// falhas do aviso, por AST. O harness de render não clica (renderToStaticMarkup), então
// a prova do componente é por fonte (padrão do AC5 da REL-FIX-034); o comportamento na
// tela é provado em navegador por tests/e2e/weight-history-safety.spec.ts (AC7 a AC10).
// AC4: o tratador chama `limparHistoricoComAviso`, não tem `try`, e no ramo de falha
// mostra o aviso, conta a falha e retorna ANTES de fechar a confirmação e de recarregar
// (D3 do @po: a confirmação fica aberta); o "Apagar tudo" chama só o tratador.
// AC6: o bloco role="alert" tem `key={falhasDoHistorico}` e o contador sobe nos ramos de
// falha (excluir, limpar e o catch do salvar, REL-FIX-077), para o aviso voltar a cada falha.
// AC3 (reforço): a função nova não cria nem lança erro. AC14: sem `console.` e sem
// caractere invisível literal. Lê arquivos como texto; não executa código de `src/`.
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

const tagName = (el: ts.JsxElement | ts.JsxSelfClosingElement) =>
  (ts.isJsxElement(el) ? el.openingElement : el).tagName.getText()

const atributos = (el: ts.JsxElement | ts.JsxSelfClosingElement) =>
  (ts.isJsxElement(el) ? el.openingElement : el).attributes.properties

const textoDireto = (el: ts.JsxElement) =>
  el.children.filter(ts.isJsxText).map((t) => t.text.trim()).filter(Boolean).join(' ')

function atributo(el: ts.JsxElement | ts.JsxSelfClosingElement, nome: string): ts.JsxAttribute | undefined {
  return atributos(el).find((a): a is ts.JsxAttribute => ts.isJsxAttribute(a) && a.name.getText() === nome)
}

/** Nome da função declarada que contém o nó (ou undefined, se nenhuma). */
function funcaoQueContem(node: ts.Node): string | undefined {
  let atual: ts.Node | undefined = node.parent
  while (atual && !ts.isFunctionDeclaration(atual)) atual = atual.parent
  return atual?.name?.text
}

test('REL-FIX-037 AC4: handleLimpar chama limparHistoricoComAviso, sem try, e o ramo do aviso conta a falha e retorna antes de fechar e recarregar', () => {
  const sf = parse(PESO_TOOL, read(PESO_TOOL))
  const handler = functionNamed(sf, 'handleLimpar')
  const body = handler.body as ts.Block

  assert.equal(handler.parameters.length, 0, 'handleLimpar sem parâmetros')
  assert.equal(descendants(body).some(ts.isTryStatement), false, 'sem try no handleLimpar')
  assert.equal(descendants(body).some(ts.isCatchClause), false, 'sem catch no handleLimpar')

  // A forma inteira, na ordem: chamar, tratar a falha e retornar, fechar, recarregar.
  assert.deepEqual(body.statements.map(flat), [
    'constresultado=limparHistoricoComAviso()',
    'if(resultado.aviso){setErroStorage(resultado.aviso)setFalhasDoHistorico((n)=>n+1)return}',
    'setConfirmLimpar(false)',
    'carregarRegistros()',
  ])

  const ramo = body.statements[1]
  assert.ok(ts.isIfStatement(ramo), 'segunda instrução é o if do aviso')
  assert.equal(flat(ramo.expression), 'resultado.aviso', 'a condição é exatamente resultado.aviso')
  assert.equal(ramo.elseStatement, undefined, 'sem else')
  assert.ok(ts.isBlock(ramo.thenStatement))
  assert.deepEqual(ramo.thenStatement.statements.map(flat), [
    'setErroStorage(resultado.aviso)',
    'setFalhasDoHistorico((n)=>n+1)',
    'return',
  ])
  assert.ok(ts.isReturnStatement(ramo.thenStatement.statements[2]))
  assert.equal(ramo.thenStatement.statements[2].expression, undefined)
  assert.equal(callsTo(ramo, 'setConfirmLimpar').length, 0, 'o ramo de falha não fecha a confirmação (D3)')
  assert.equal(callsTo(ramo, 'carregarRegistros').length, 0, 'o ramo de falha não recarrega (zeraria o aviso)')
})

test('REL-FIX-037 AC4: o componente importa limparHistoricoComAviso e não importa nem chama limparHistorico', () => {
  const sf = parse(PESO_TOOL, read(PESO_TOOL))
  const imports = namedImportsFrom(sf, PESO_SPEC)
  assert.ok(imports.includes('limparHistoricoComAviso'), 'importa limparHistoricoComAviso')
  assert.equal(imports.includes('limparHistorico'), false, 'não importa limparHistorico')
  assert.equal(callsTo(sf, 'limparHistorico').length, 0, 'não chama limparHistorico')
  assert.deepEqual(callsTo(sf, 'limparHistoricoComAviso').map(flat), ['limparHistoricoComAviso()'])
})

test('REL-FIX-037 AC4: o botão "Apagar tudo" é um só, com onClick={handleLimpar} e className, e nada mais', () => {
  const sf = parse(PESO_TOOL, read(PESO_TOOL))
  const botoes = descendants(sf).filter(
    (n): n is ts.JsxElement => ts.isJsxElement(n) && tagName(n) === 'button' && textoDireto(n) === 'Apagar tudo',
  )
  assert.equal(botoes.length, 1, 'um botão Apagar tudo')
  const botao = botoes[0]

  // Atributos, na ordem: onClick e className (sem disabled nem outro; P3).
  assert.deepEqual(atributos(botao).map((a) => (ts.isJsxAttribute(a) ? a.name.getText() : flat(a))), ['onClick', 'className'])

  // O onClick é exatamente o tratador, sem seta que feche a confirmação ou recarregue (P4).
  const onClick = atributo(botao, 'onClick')
  assert.ok(onClick?.initializer && ts.isJsxExpression(onClick.initializer) && onClick.initializer.expression)
  assert.equal(flat(onClick.initializer.expression), 'handleLimpar')

  // handleLimpar aparece duas vezes no arquivo: a declaração e esse onClick.
  const usos = descendants(sf).filter((n): n is ts.Identifier => ts.isIdentifier(n) && n.text === 'handleLimpar')
  assert.equal(usos.length, 2, 'declaração e o onClick do Apagar tudo')
  assert.ok(usos.some((u) => ts.isFunctionDeclaration(u.parent) && u.parent.name === u), 'uma é a declaração')
  assert.ok(usos.some((u) => u.parent === onClick.initializer), 'a outra é o onClick do Apagar tudo')
})

test('REL-FIX-037 AC6: o bloco role="alert" tem key={falhasDoHistorico}, vindo de useState(0)', () => {
  const sf = parse(PESO_TOOL, read(PESO_TOOL))
  const alertas = descendants(sf).filter(
    (n): n is ts.JsxElement | ts.JsxSelfClosingElement =>
      (ts.isJsxElement(n) || ts.isJsxSelfClosingElement(n)) &&
      atributo(n, 'role') !== undefined &&
      flat(atributo(n, 'role') as ts.JsxAttribute) === 'role="alert"',
  )
  assert.equal(alertas.length, 1, 'um elemento role="alert"')
  const key = atributo(alertas[0], 'key')
  assert.ok(key, 'o bloco do aviso tem key')
  assert.equal(flat(key), 'key={falhasDoHistorico}', 'a key é o contador (não fixa)')

  // Nenhum outro elemento usa o contador como key (P1: key no filho).
  const keys = descendants(sf).filter(
    (n): n is ts.JsxAttribute => ts.isJsxAttribute(n) && n.name.getText() === 'key' && flat(n) === 'key={falhasDoHistorico}',
  )
  assert.equal(keys.length, 1, 'um só key={falhasDoHistorico}')

  const declaracoes = descendants(sf).filter(
    (n): n is ts.VariableDeclaration =>
      ts.isVariableDeclaration(n) && flat(n.name) === '[falhasDoHistorico,setFalhasDoHistorico]',
  )
  assert.equal(declaracoes.length, 1, 'um só estado falhasDoHistorico')
  assert.ok(declaracoes[0].initializer)
  assert.equal(flat(declaracoes[0].initializer), 'useState(0)')
  assert.equal(funcaoQueContem(declaracoes[0]), 'ControlePesoTool', 'estado do componente')
})

test('REL-FIX-037 AC6: setFalhasDoHistorico é chamado exatamente três vezes, como (n)=>n+1, no catch de handleSalvar (REL-FIX-077) e no ramo de falha de handleDeletar e de handleLimpar', () => {
  const sf = parse(PESO_TOOL, read(PESO_TOOL))
  const chamadas = callsTo(sf, 'setFalhasDoHistorico')
  assert.deepEqual(chamadas.map(flat), ['setFalhasDoHistorico((n)=>n+1)', 'setFalhasDoHistorico((n)=>n+1)', 'setFalhasDoHistorico((n)=>n+1)'])
  assert.deepEqual(chamadas.map(funcaoQueContem), ['handleSalvar', 'handleDeletar', 'handleLimpar'])
  for (const chamada of chamadas.slice(1)) {
    // Dentro do bloco do if(resultado.aviso), não fora dele.
    const bloco = chamada.parent.parent
    assert.ok(ts.isBlock(bloco) && ts.isIfStatement(bloco.parent), 'dentro do ramo de falha')
    assert.equal(flat(bloco.parent.expression), 'resultado.aviso')
  }
})

test('REL-FIX-037 AC3: limparHistoricoComAviso é exportada, reaproveita limparHistorico e não cria nem lança erro', () => {
  const sf = parse(PESO_CONTROLLER, read(PESO_CONTROLLER))
  const fn = functionNamed(sf, 'limparHistoricoComAviso')
  assert.ok(fn.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword), 'exportada')
  assert.equal(descendants(fn).some(ts.isNewExpression), false, 'sem new')
  assert.equal(descendants(fn).some(ts.isThrowStatement), false, 'sem throw')
  assert.equal(callsTo(fn, 'limparHistorico').length, 1, 'reaproveita limparHistorico')
  const catches = descendants(fn).filter(ts.isCatchClause)
  assert.equal(catches.length, 1, 'um catch')
  assert.equal(catches[0].variableDeclaration, undefined, 'o catch não guarda o erro do navegador')
})

test('REL-FIX-037 AC14: nenhum console. no componente nem em peso-controller.ts', () => {
  for (const file of [PESO_TOOL, PESO_CONTROLLER]) {
    assert.equal(read(file).includes('console.'), false, `${file} sem console.`)
  }
})

// Mesma expressão de erros-nos-componentes.test.ts (AC24 b da REL-FIX-027).
const INVISIBLE = /[\u00A0\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180E\u2000-\u200F\u2028-\u202F\u205F-\u206F\u2800\u3000\u3164\uFEFF\uFFA0]/u
const STORY_FILES = [
  PESO_TOOL,
  PESO_CONTROLLER,
  'tests/unit/peso-controller-limpar.test.ts',
  'tests/unit/controle-peso-limpar-componente.test.ts',
  'tests/e2e/weight-history-safety.spec.ts',
  '../docs/stories/REL-FIX-037.controle-de-peso-limpar-tudo-avisa-e-aviso-a-vista.md',
]

test('REL-FIX-037 AC14: nenhum caractere invisível literal nos arquivos da story', () => {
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
