// REL-FIX-077 (B-91): forma do `catch` de `handleSalvar` em ControlePesoTool.tsx, por AST.
// A REL-FIX-037 pôs o contador `falhasDoHistorico` (a `key` do bloco role="alert") nos
// ramos de falha de excluir e limpar; o salvar ficou de fora (D5 dela) e, com o mesmo
// texto de erro, a segunda falha não inseria o aviso de novo. Aqui o contador também sobe
// no `catch` do salvar, uma vez e sem condição. O comportamento na tela é provado em
// navegador por tests/e2e/weight-history-safety.spec.ts (testes da REL-FIX-077); a forma
// prende as variantes equivalentes na tela (contador condicional, em `finally`, duplicado,
// com outro formato). Lê o componente como texto; não executa código de `src/`.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'
import ts from 'typescript'

const webRoot = resolve(import.meta.dirname, '../..')
const PESO_TOOL = 'src/components/ferramentas/ControlePesoTool.tsx'

function parseTool(): ts.SourceFile {
  const source = readFileSync(resolve(webRoot, PESO_TOOL), 'utf8')
  return ts.createSourceFile(PESO_TOOL, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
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

function callsTo(root: ts.Node, name: string): ts.CallExpression[] {
  return descendants(root).filter(
    (node): node is ts.CallExpression =>
      ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === name,
  )
}

/** Nome da função declarada que contém o nó (ou undefined, se nenhuma). */
function funcaoQueContem(node: ts.Node): string | undefined {
  let atual: ts.Node | undefined = node.parent
  while (atual && !ts.isFunctionDeclaration(atual)) atual = atual.parent
  return atual?.name?.text
}

function handleSalvar(sf: ts.SourceFile): ts.FunctionDeclaration {
  const found = descendants(sf).filter(
    (node): node is ts.FunctionDeclaration => ts.isFunctionDeclaration(node) && node.name?.text === 'handleSalvar',
  )
  assert.equal(found.length, 1, 'uma só função handleSalvar')
  assert.ok(found[0].body, 'handleSalvar tem corpo')
  return found[0]
}

function catchDoSalvar(sf: ts.SourceFile): ts.CatchClause {
  const catches = descendants(handleSalvar(sf)).filter(ts.isCatchClause)
  assert.equal(
    catches.length,
    1,
    'AC4 (a): handleSalvar tem exatamente um catch (o de salvarPeso); se outro for preciso, ampliar este teste',
  )
  return catches[0]
}

test('REL-FIX-077 AC4 (a): handleSalvar tem exatamente um catch', () => {
  catchDoSalvar(parseTool())
})

test('REL-FIX-077 AC4 (b): o catch de handleSalvar conta a falha uma vez, como (n)=>n+1, direto no bloco do catch', () => {
  const sf = parseTool()
  const clausula = catchDoSalvar(sf)
  const noSalvar = callsTo(handleSalvar(sf), 'setFalhasDoHistorico')
  assert.deepEqual(
    noSalvar.map(flat),
    ['setFalhasDoHistorico((n)=>n+1)'],
    'uma só chamada do contador em handleSalvar, no formato (n)=>n+1 (o mesmo de excluir e limpar)',
  )
  // Filha direta do bloco do catch: a instrução é do próprio bloco, não de try, finally,
  // if ou função aninhada (assim conta toda falha de gravação, sem condição).
  const instrucao = noSalvar[0].parent
  assert.ok(ts.isExpressionStatement(instrucao), 'a chamada é uma instrução própria')
  // Comparação por identidade em booleano: assert.equal entre nós do AST tenta montar o
  // diff de um grafo enorme (com parent) e estoura a memória quando falha.
  assert.equal(
    instrucao.parent === clausula.block,
    true,
    'o contador é instrução direta do bloco do catch de handleSalvar (nem try, nem finally, nem condicional)',
  )
})

test('REL-FIX-077 AC4 (c): o catch de handleSalvar chama setErroStorage uma vez, com expressão condicional, e handleSalvar não tem outra', () => {
  const sf = parseTool()
  const clausula = catchDoSalvar(sf)
  // O texto e o instanceof são travados pelo AC13 da REL-FIX-027 (erros-nos-componentes.test.ts);
  // aqui só a contagem e o lugar, sem duplicar o texto.
  const noCatch = callsTo(clausula.block, 'setErroStorage')
  assert.equal(noCatch.length, 1, 'uma só chamada setErroStorage no catch do salvar')
  assert.equal(noCatch[0].arguments.length, 1)
  assert.ok(ts.isConditionalExpression(noCatch[0].arguments[0]), 'o argumento é a expressão condicional do AC13 da REL-FIX-027')
  assert.equal(callsTo(handleSalvar(sf), 'setErroStorage').length, 1, 'handleSalvar não chama setErroStorage fora do catch')
})

test('REL-FIX-077 AC4 (d): setFalhasDoHistorico é chamado em exatamente três pontos, em handleSalvar, handleDeletar e handleLimpar', () => {
  const sf = parseTool()
  const chamadas = callsTo(sf, 'setFalhasDoHistorico')
  // Um contador novo em outra função (carregarRegistros, validar, efeito, JSX) muda esta lista:
  // ampliar aqui e no AC6 da REL-FIX-037 (controle-peso-limpar-componente.test.ts) juntos.
  assert.deepEqual(
    chamadas.map(funcaoQueContem),
    ['handleSalvar', 'handleDeletar', 'handleLimpar'],
    'o contador sobe só nos três ramos de falha do histórico',
  )
  assert.deepEqual(chamadas.map(flat), Array(3).fill('setFalhasDoHistorico((n)=>n+1)'))
})
