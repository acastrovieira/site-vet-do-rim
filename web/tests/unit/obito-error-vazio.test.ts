// REL-FIX-035 (B-84): `error` vazio ou em branco do servidor no registro de
// óbito do paciente (`TutorPetActions.tsx`, `handleRegistrarObito`). Regra
// única da REL-FIX-033 (`withUsableServerError`, em
// `src/lib/lab/server-error-text.ts`): o `error` do servidor só é usado se for
// `typeof error === 'string' && error.trim() !== ''`, com o texto original, sem
// aparar; qualquer outro caso cai na reserva que a tela já tem (conflito) ou em
// `getMutationErrorCopy` (recusa comum).
//
// Literais escritos à mão, nunca importados do código de produção. Caracteres
// invisíveis e de controle só por escape \uXXXX. Dados sintéticos.
//
// L-B73-1 (limite herdado da REL-FIX-033): invisíveis de formatação e largura
// zero e caracteres de controle (por exemplo \u200B e \u0085) voltam como
// vieram, porque o `trim` do JS não os remove.
//
// L-B84-1 (limite declarado): a prova de que o óbito usa a função (AC4) é por
// fonte, por AST; o componente não é renderizado nem o `toast` disparado (o
// harness de render só faz o primeiro render do servidor; mesma família do L1
// de tests/unit/guardrails/erros-nos-componentes.test.ts e do L-B73-2). A regra
// em si é provada rodando as funções reais (AC1 a AC3) com a escolha de
// `handleRegistrarObito` copiada aqui (`escolha`), e o AC4 (h) prende essa cópia
// ao fonte. Trecho só em comentário não conta (a AST ignora comentários).
// Caminho que não passe por `result` nem por `requestJsonMutation(` (por
// exemplo um `fetch` direto no handler) fica fora desta prova.
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'
import ts from 'typescript'

import {
  getMutationErrorCopy,
  isMutationOutcomeAmbiguous,
  requestJsonMutation,
  type ClientMutationResult,
} from '../../src/lib/client-mutation.ts'
import { withUsableServerError } from '../../src/lib/lab/server-error-text.ts'

const webRoot = resolve(import.meta.dirname, '../..')
const read = (path: string) => readFileSync(resolve(webRoot, path), 'utf8')

const COMPONENTE = 'src/app/lab/tutores/[id]/TutorPetActions.tsx'
const ESTE_TESTE = 'tests/unit/obito-error-vazio.test.ts'
const STORY = '../docs/stories/REL-FIX-035.registro-de-obito-error-vazio-do-servidor.md'

// Textos da tela, escritos à mão (não mudam: AC1, AC2, AC6).
const TITULO_CONFLITO = 'Situação do paciente alterada'
const RESERVA_CONFLITO = 'Outra operação modificou este paciente. Atualize a tela antes de agir novamente.'
const TITULO_RECUSA = 'Não foi possível registrar o óbito'
const CONFLITO_INATIVAR = 'Outra operação modificou este paciente. Atualize a tela e confirme o estado antes de agir novamente.'
const SUCESSO_OBITO = 'Óbito registrado em auditoria'
const SUCESSO_INATIVAR = 'Paciente inativado'

// Avisos gerais de `getMutationErrorCopy(result, 'paciente')`, escritos à mão.
// Se um deles mudar em client-mutation.ts, este teste muda junto (AC2).
const GERAL = { title: 'Erro ao salvar paciente', message: 'Não foi possível concluir o cadastro com segurança. Tente novamente em instantes.' }
const VALIDACAO = { title: 'Revise os dados informados', message: 'Um ou mais dados do paciente não foram aceitos. Corrija os campos e tente novamente.' }
const PROIBIDO = { title: 'Acesso não autorizado', message: 'Sua conta não tem permissão para cadastrar este paciente. Se o problema persistir, contate o suporte.' }
const SESSAO = { title: 'Sessão expirada', message: 'Entre novamente e repita o cadastro. Os dados preenchidos continuam no formulário.' }
const PENDENTE = { title: 'Confirmação pendente', message: 'Não foi possível confirmar se o cadastro foi concluído. Confira a lista de pacientes antes de iniciar outra tentativa.' }
// REL-FIX-063 (B-101): `RATE_LIMIT_UNAVAILABLE` passou a ser recusa antes de
// gravar e tem texto próprio em `getMutationErrorCopy` (D3 do `@po`). Só o texto
// muda aqui; a condição de trava do óbito continua a mesma (AC4 (c)).
const COTA_INDISPONIVEL = { title: 'Verificação do limite indisponível', message: 'O sistema não conseguiu verificar o limite de operações agora. Tente novamente em instantes.' }

const PONTAS = '  texto com espaços nas pontas  '

/**
 * Cópia, escrita à mão, da escolha de `const copy` em `handleRegistrarObito`.
 * O AC4 (h) compara o corpo desta função (via `toString`, sem espaços) com o
 * inicializador de `copy` no fonte: se um mudar sem o outro, o teste falha.
 */
const escolha = (result: ClientMutationResult) => result.code === 'STATE_CONFLICT'
  ? {
      title: 'Situação do paciente alterada',
      message: result.error ?? 'Outra operação modificou este paciente. Atualize a tela antes de agir novamente.',
    }
  : result.error
    ? {
        title: 'Não foi possível registrar o óbito',
        message: result.error,
      }
    : getMutationErrorCopy(result, 'paciente')

function show(value: unknown): string {
  if (typeof value === 'string') return JSON.stringify(value)
  if (typeof value === 'symbol') return value.toString()
  if (value === undefined) return 'undefined'
  return JSON.stringify(value)
}

function fakeFetch(status: number, body: unknown): typeof fetch {
  return (async () => new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })) as typeof fetch
}

const AUSENTE = Symbol('ausente')
const SEM_CODE = Symbol('sem code')

/** Resultado cru de `requestJsonMutation` real para um corpo `{ ok: false, code, error }` sintético. */
async function cru(status: number, code: string | typeof SEM_CODE, error: unknown): Promise<ClientMutationResult> {
  const body: Record<string, unknown> = { ok: false }
  if (code !== SEM_CODE) body.code = code
  if (error !== AUSENTE) body.error = error
  const r = await requestJsonMutation('/api/pets/sintetico/obito', {}, { method: 'POST', fetcher: fakeFetch(status, body) })
  assert.strictEqual(r.ok, false)
  return r
}

/**
 * O aviso do óbito como o fonte o monta: a `escolha` (presa ao fonte pelo
 * AC4 (h)) recebe o resultado embrulhado em `withUsableServerError` só se o
 * inicializador de `const result` em `handleRegistrarObito` for essa chamada
 * (o AC4 (b) prende a forma exata). Sem o wrapper no fonte, o resultado entra
 * cru, como na base, e os AC1 e AC2 ficam vermelhos.
 */
function aviso(r: ClientMutationResult) {
  return escolha(obitoEmbrulhaOResultado() ? withUsableServerError(r) : r)
}

// ---------------------------------------------------------------------------
// AC1: conflito (STATE_CONFLICT), HTTP 409 e 503
// ---------------------------------------------------------------------------

const CONFLITO_CASOS: ReadonlyArray<readonly [unknown, string]> = [
  ['', RESERVA_CONFLITO],
  ['   ', RESERVA_CONFLITO],
  ['\n\t', RESERVA_CONFLITO],
  ['\u00A0', RESERVA_CONFLITO],
  ['\u2003', RESERVA_CONFLITO],
  ['\u2028', RESERVA_CONFLITO],
  ['\u3000', RESERVA_CONFLITO],
  ['\uFEFF', RESERVA_CONFLITO],
  // Caracterização: não string já usava a reserva antes desta story.
  [AUSENTE, RESERVA_CONFLITO],
  [null, RESERVA_CONFLITO],
  [123, RESERVA_CONFLITO],
  [0, RESERVA_CONFLITO],
  [false, RESERVA_CONFLITO],
  [{}, RESERVA_CONFLITO],
  [['x', 'y'], RESERVA_CONFLITO],
  // Texto com conteúdo volta letra a letra, sem aparar.
  ['409', '409'],
  [PONTAS, '  texto com espaços nas pontas  '],
  ['Outra operação já registrou o óbito.', 'Outra operação já registrou o óbito.'],
  // L-B73-1: invisíveis e controles voltam como vieram.
  ['\u200B', '\u200B'],
  ['\u0085', '\u0085'],
]

for (const status of [409, 503]) {
  test(`REL-FIX-035 AC1: conflito do óbito com HTTP ${status} usa a reserva para error vazio ou em branco e o texto como veio`, async () => {
    for (const [error, mensagem] of CONFLITO_CASOS) {
      const r = await cru(status, 'STATE_CONFLICT', error)
      assert.deepStrictEqual(aviso(r), { title: TITULO_CONFLITO, message: mensagem }, `${status} ${show(error)}`)
    }
  })
}

// ---------------------------------------------------------------------------
// AC2: recusa comum
// ---------------------------------------------------------------------------

const SEM_TEXTO: readonly string[] = ['   ', '\n\t', '\u00A0', '\u3000', '']

const RECUSA_POR_CODIGO: ReadonlyArray<readonly [number, string | typeof SEM_CODE, { title: string; message: string }]> = [
  [404, 'NOT_FOUND', GERAL],
  [400, SEM_CODE, GERAL],
  [400, 'VALIDATION', VALIDACAO],
  [403, 'FORBIDDEN', PROIBIDO],
  [401, 'UNAUTHENTICATED', SESSAO],
  [500, 'DATABASE', PENDENTE],
  [503, 'RATE_LIMIT_UNAVAILABLE', COTA_INDISPONIVEL],
]

test('REL-FIX-035 AC2: recusa comum do óbito com error vazio ou em branco usa os avisos gerais por código', async () => {
  for (const [status, code, esperado] of RECUSA_POR_CODIGO) {
    for (const error of SEM_TEXTO) {
      const r = await cru(status, code, error)
      assert.deepStrictEqual(aviso(r), esperado, `${status} ${show(code)} ${show(error)}`)
    }
  }
})

const RECUSA_COM_TEXTO: ReadonlyArray<readonly [number, string, string, string]> = [
  [404, 'NOT_FOUND', 'Paciente não encontrada.', 'Paciente não encontrada.'],
  [404, 'NOT_FOUND', '409', '409'],
  [404, 'NOT_FOUND', '  texto  ', '  texto  '],
  [500, 'INTERNAL', 'Erro interno inesperado', 'Erro interno inesperado'],
  // L-B73-1.
  [404, 'NOT_FOUND', '\u200B', '\u200B'],
]

test('REL-FIX-035 AC2: recusa comum do óbito com texto utilizável mostra o texto como veio', async () => {
  for (const [status, code, error, mensagem] of RECUSA_COM_TEXTO) {
    const r = await cru(status, code, error)
    assert.deepStrictEqual(aviso(r), { title: TITULO_RECUSA, message: mensagem }, `${status} ${code} ${show(error)}`)
  }
})

// ---------------------------------------------------------------------------
// AC3: efeito colateral intacto (ramo de verificação e sucesso)
// ---------------------------------------------------------------------------

test('REL-FIX-035 AC3: ok, id, code, status e a decisão de verificação iguais antes e depois do wrapper', async () => {
  // Todas as entradas dos AC1 e AC2, refeitas pelo fluxo real.
  const entradas: ClientMutationResult[] = []
  for (const status of [409, 503]) {
    for (const [error] of CONFLITO_CASOS) entradas.push(await cru(status, 'STATE_CONFLICT', error))
  }
  for (const [status, code] of RECUSA_POR_CODIGO) {
    for (const error of SEM_TEXTO) entradas.push(await cru(status, code, error))
  }
  for (const [status, code, error] of RECUSA_COM_TEXTO) entradas.push(await cru(status, code, error))
  assert.strictEqual(entradas.length, 2 * 20 + 7 * 5 + 5)
  for (const r of entradas) {
    const limpo = withUsableServerError(r)
    const label = `${r.status} ${r.code} ${show(r.error)}`
    assert.strictEqual(isMutationOutcomeAmbiguous(limpo), isMutationOutcomeAmbiguous(r), label)
    assert.strictEqual(limpo.ok, r.ok, label)
    assert.strictEqual(limpo.id, r.id, label)
    assert.strictEqual(limpo.code, r.code, label)
    assert.strictEqual(limpo.status, r.status, label)
    // Decisão de `setRequiresVerification(true)` e `router.refresh()` no fonte.
    assert.strictEqual(
      isMutationOutcomeAmbiguous(limpo) || limpo.code === 'STATE_CONFLICT',
      isMutationOutcomeAmbiguous(r) || r.code === 'STATE_CONFLICT',
      label,
    )
  }

  const id = '6f1c2b0e-3a4d-4e5f-8a9b-0c1d2e3f4a5b'
  const sucesso = await requestJsonMutation('/api/pets/sintetico/obito', {}, {
    method: 'POST',
    fetcher: fakeFetch(200, { ok: true, id }),
  })
  assert.deepStrictEqual(sucesso, { ok: true, id, code: 'OK', status: 200 })
  assert.deepStrictEqual(withUsableServerError(sucesso), sucesso)

  const fonte = read(COMPONENTE)
  assert.strictEqual(fonte.split(SUCESSO_OBITO).length - 1, 1, 'aviso de sucesso do óbito exatamente uma vez')
})

// ---------------------------------------------------------------------------
// AC4: o óbito usa a função (prova por AST, lista fechada; L-B84-1)
// ---------------------------------------------------------------------------

const sf = ts.createSourceFile('TutorPetActions.tsx', read(COMPONENTE), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)

function descendants(root: ts.Node): ts.Node[] {
  const out: ts.Node[] = []
  const visit = (node: ts.Node) => {
    out.push(node)
    ts.forEachChild(node, visit)
  }
  ts.forEachChild(root, visit)
  return out
}

const todos = descendants(sf)

function funcao(nome: string): ts.FunctionDeclaration {
  const achadas = todos.filter((n): n is ts.FunctionDeclaration => ts.isFunctionDeclaration(n) && n.name?.text === nome)
  assert.strictEqual(achadas.length, 1, `exatamente uma função ${nome}`)
  assert.ok(achadas[0].body, `${nome} tem corpo`)
  return achadas[0]
}

const chamadas = (raiz: ts.Node, nome: string) => descendants(raiz).filter(
  (n): n is ts.CallExpression => ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === nome,
)

/** Identificadores com o nome dado, fora de especificadores de `import`. */
const referencias = (nome: string) => todos.filter(
  (n): n is ts.Identifier => ts.isIdentifier(n) && n.text === nome && !ts.isImportSpecifier(n.parent),
)

function funcaoDona(no: ts.Node): string | undefined {
  let p: ts.Node | undefined = no.parent
  while (p && !ts.isFunctionDeclaration(p)) p = p.parent
  return p && ts.isFunctionDeclaration(p) ? p.name?.text : undefined
}

/** O inicializador de `result` no óbito é uma chamada de `withUsableServerError`? (usado pelos AC1 e AC2) */
function obitoEmbrulhaOResultado(): boolean {
  const decls = descendants(funcao('handleRegistrarObito')).filter(
    (n): n is ts.VariableDeclaration => ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.name.text === 'result',
  )
  assert.strictEqual(decls.length, 1, 'uma declaração de result no óbito')
  const init = decls[0].initializer
  return init !== undefined && ts.isCallExpression(init) && ts.isIdentifier(init.expression)
    && init.expression.text === 'withUsableServerError'
}

/** Texto sem espaços em branco e sem vírgula final antes de `}`. */
const plano = (s: string) => s.replace(/\s+/g, '').replace(/,}/g, '}')

const FUNCOES_DO_RESULTADO = ['isMutationOutcomeAmbiguous', 'getMutationErrorCopy']
const CAMPOS_DO_RESULTADO = new Set(['ok', 'id', 'code', 'error'])

test('REL-FIX-035 AC4 (a) e (b): uma chamada de requestJsonMutation no óbito, dentro de withUsableServerError(await ...)', () => {
  const obito = funcao('handleRegistrarObito')
  assert.strictEqual(chamadas(obito, 'requestJsonMutation').length, 1, '(a) uma chamada de requestJsonMutation')

  const decls = descendants(obito).filter(
    (n): n is ts.VariableDeclaration => ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.name.text === 'result',
  )
  assert.strictEqual(decls.length, 1, '(b) uma declaração de result')
  const lista = decls[0].parent
  assert.ok(ts.isVariableDeclarationList(lista) && (lista.flags & ts.NodeFlags.Const) !== 0, '(b) result é const')

  const init = decls[0].initializer
  assert.ok(init && ts.isCallExpression(init), '(b) inicializador é uma chamada')
  assert.ok(ts.isIdentifier(init.expression) && init.expression.text === 'withUsableServerError', '(b) chamada de withUsableServerError')
  assert.strictEqual(init.arguments.length, 1, '(b) um argumento')
  const arg = init.arguments[0]
  assert.ok(ts.isAwaitExpression(arg), '(b) argumento é await')
  assert.ok(
    ts.isCallExpression(arg.expression) && ts.isIdentifier(arg.expression.expression)
      && arg.expression.expression.text === 'requestJsonMutation',
    '(b) await requestJsonMutation(...)',
  )
})

test('REL-FIX-035 AC4 (c): todo uso de result no óbito está na lista fechada', () => {
  const obito = funcao('handleRegistrarObito')
  const decl = descendants(obito).find(
    (n): n is ts.VariableDeclaration => ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.name.text === 'result',
  )
  assert.ok(decl)
  const usos = descendants(obito).filter(
    (n): n is ts.Identifier => ts.isIdentifier(n) && n.text === 'result' && n !== decl.name,
  )
  assert.ok(usos.length > 0, 'a lista de usos não pode ficar vazia')
  for (const id of usos) {
    const p = id.parent
    const campo = ts.isPropertyAccessExpression(p) && p.expression === id && CAMPOS_DO_RESULTADO.has(p.name.text)
      && !(ts.isBinaryExpression(p.parent) && p.parent.left === p && p.parent.operatorToken.kind >= ts.SyntaxKind.FirstAssignment
        && p.parent.operatorToken.kind <= ts.SyntaxKind.LastAssignment)
    const argumento = ts.isCallExpression(p) && p.arguments.length >= 1 && p.arguments[0] === id
      && ts.isIdentifier(p.expression) && FUNCOES_DO_RESULTADO.includes(p.expression.text)
    assert.ok(campo || argumento, `uso de result fora da lista fechada: ${p.getText()}`)
  }
})

test('REL-FIX-035 AC4 (d): exatamente um import { withUsableServerError } de @/lib/lab/server-error-text', () => {
  const textos = sf.statements
    .filter((s): s is ts.ImportDeclaration => ts.isImportDeclaration(s))
    .map((s) => s.getText().replace(/\s+/g, ' ').replace(/;$/, ''))
    .filter((t) => t.includes('withUsableServerError'))
  assert.deepStrictEqual(textos, ["import { withUsableServerError } from '@/lib/lab/server-error-text'"])
})

test('REL-FIX-035 AC4 (e): requestJsonMutation só chamada direto, uma vez por handler; withUsableServerError uma vez', () => {
  const refs = referencias('requestJsonMutation')
  assert.strictEqual(refs.length, 2, 'requestJsonMutation fora do import: exatamente duas vezes')
  for (const r of refs) {
    assert.ok(ts.isCallExpression(r.parent) && r.parent.expression === r, `uso fora de chamada direta: ${r.parent.getText()}`)
  }
  assert.deepStrictEqual(refs.map(funcaoDona).sort(), ['handleExcluirPet', 'handleRegistrarObito'])

  const wrapper = referencias('withUsableServerError')
  assert.strictEqual(wrapper.length, 1, 'withUsableServerError fora do import: exatamente uma vez')
  assert.ok(ts.isCallExpression(wrapper[0].parent) && wrapper[0].parent.expression === wrapper[0])
  assert.strictEqual(funcaoDona(wrapper[0]), 'handleRegistrarObito')
})

test('REL-FIX-035 AC4 (f): client-mutation e server-error-text importados uma vez, só por nome, sem apelido; sem import() nem require', () => {
  const imports = sf.statements.filter((s): s is ts.ImportDeclaration => ts.isImportDeclaration(s))
  const especificador = (s: ts.ImportDeclaration) => (ts.isStringLiteral(s.moduleSpecifier) ? s.moduleSpecifier.text : '')
  for (const modulo of ['@/lib/client-mutation', '@/lib/lab/server-error-text']) {
    const doModulo = imports.filter((s) => especificador(s) === modulo)
    assert.strictEqual(doModulo.length, 1, `${modulo} importado uma vez`)
    const clausula = doModulo[0].importClause
    assert.ok(clausula && !clausula.isTypeOnly && !clausula.name, `${modulo}: sem import padrão`)
    assert.ok(clausula.namedBindings && ts.isNamedImports(clausula.namedBindings), `${modulo}: só import nomeado`)
    for (const el of clausula.namedBindings.elements) {
      assert.strictEqual(el.propertyName, undefined, `${modulo}: apelido ${el.getText()}`)
    }
  }
  const parecidos = imports.filter((s) => /(client-mutation|server-error-text)(\.tsx?)?$/.test(especificador(s)))
  assert.strictEqual(parecidos.length, 2, 'nenhum outro import de client-mutation ou server-error-text')

  const dinamicos = todos.filter((n) => ts.isCallExpression(n)
    && (n.expression.kind === ts.SyntaxKind.ImportKeyword || (ts.isIdentifier(n.expression) && n.expression.text === 'require')))
  assert.deepStrictEqual(dinamicos.map((n) => n.getText()), [], 'sem import() dinâmico nem require(')
})

test('REL-FIX-035 AC4 (g): nenhuma declaração no arquivo usa os nomes das funções de mutação (sombra)', () => {
  const nomes = new Set(['withUsableServerError', 'requestJsonMutation', 'isMutationOutcomeAmbiguous', 'getMutationErrorCopy'])
  const sombras = todos.filter((n) => (
    ts.isVariableDeclaration(n) || ts.isBindingElement(n) || ts.isParameter(n)
      || ts.isFunctionDeclaration(n) || ts.isFunctionExpression(n)
      || ts.isClassDeclaration(n) || ts.isClassExpression(n)
      || ts.isEnumDeclaration(n) || ts.isModuleDeclaration(n) || ts.isImportEqualsDeclaration(n)
  ) && n.name !== undefined && ts.isIdentifier(n.name) && nomes.has(n.name.text))
  assert.deepStrictEqual(sombras.map((n) => n.getText()), [])
})

test('REL-FIX-035 AC4 (h): a escolha copiada no teste é a mesma do fonte', () => {
  const texto = escolha.toString()
  const seta = texto.indexOf('=>')
  assert.ok(seta > 0, 'a cópia é uma função de seta')
  const copiada = texto.slice(seta + 2)
  assert.ok(plano(copiada).startsWith("result.code==='STATE_CONFLICT'?{title:'Situação"), 'cópia lida por inteiro')

  const obito = funcao('handleRegistrarObito')
  const copy = descendants(obito).filter(
    (n): n is ts.VariableDeclaration => ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.name.text === 'copy',
  )
  assert.strictEqual(copy.length, 1, 'uma declaração de copy no óbito')
  assert.ok(copy[0].initializer)
  assert.strictEqual(plano(copy[0].initializer.getText()), plano(copiada))
})

// ---------------------------------------------------------------------------
// AC5: a inativação não muda
// ---------------------------------------------------------------------------

test('REL-FIX-035 AC5: inativação com uma chamada crua, sem wrapper e sem leitura de error', () => {
  const inativar = funcao('handleExcluirPet')
  assert.strictEqual(chamadas(inativar, 'requestJsonMutation').length, 1)
  assert.strictEqual(chamadas(inativar, 'withUsableServerError').length, 0)
  assert.strictEqual(descendants(inativar).filter((n) => ts.isIdentifier(n) && n.text === 'withUsableServerError').length, 0)
  const leiturasDeError = descendants(inativar).filter((n) => (
    (ts.isPropertyAccessExpression(n) && n.name.text === 'error')
      || (ts.isElementAccessExpression(n) && ts.isStringLiteralLike(n.argumentExpression) && n.argumentExpression.text === 'error')
      || (ts.isBindingElement(n) && ((n.propertyName && ts.isIdentifier(n.propertyName) && n.propertyName.text === 'error')
        || (!n.propertyName && ts.isIdentifier(n.name) && n.name.text === 'error')))
  ))
  assert.deepStrictEqual(leiturasDeError.map((n) => n.getText()), [], 'sem leitura de error na inativação')
  assert.strictEqual(read(COMPONENTE).split(CONFLITO_INATIVAR).length - 1, 1)
})

// ---------------------------------------------------------------------------
// AC6 e AC7: textos intactos e nenhum console.
// ---------------------------------------------------------------------------

test('REL-FIX-035 AC6: textos do componente intactos, letra a letra', () => {
  const fonte = read(COMPONENTE)
  const conta = (s: string) => fonte.split(s).length - 1
  assert.strictEqual(conta(TITULO_CONFLITO), 2, TITULO_CONFLITO)
  assert.strictEqual(conta(RESERVA_CONFLITO), 1, RESERVA_CONFLITO)
  assert.strictEqual(conta(TITULO_RECUSA), 1, TITULO_RECUSA)
  assert.strictEqual(conta(SUCESSO_OBITO), 1, SUCESSO_OBITO)
  assert.strictEqual(conta(SUCESSO_INATIVAR), 1, SUCESSO_INATIVAR)
})

test('REL-FIX-035 AC7: nenhum console. no componente', () => {
  assert.strictEqual(read(COMPONENTE).includes('console.'), false)
})

// ---------------------------------------------------------------------------
// AC9: nenhum caractere invisível literal nos arquivos da story
// ---------------------------------------------------------------------------

// Mesma classe do AC9 da story (grep -P), escrita por escape.
const INVISIVEL = /[\u0001-\u0008\u000B\u000C\u000E-\u001F\u007F-\u00A0\u00AD\u034F\u115F\u1160\u1680\u180E\u2000-\u200F\u2028-\u202F\u205F-\u206F\u2800\u3000\u3164\uFE00-\uFE0F\uFEFF\uFFA0\u{E0000}-\u{E007F}]/u

test('REL-FIX-035 AC9: nenhum caractere invisível literal no teste, no componente, na story e no gate', () => {
  const gates = readdirSync(resolve(webRoot, '../docs/qa/gates'))
    .filter((nome) => nome.startsWith('REL-FIX-035-'))
    .map((nome) => `../docs/qa/gates/${nome}`)
  for (const arquivo of [ESTE_TESTE, COMPONENTE, STORY, ...gates]) {
    const problemas = read(arquivo).split('\n').flatMap((linha, i) => (INVISIVEL.test(linha) ? [`${arquivo}:${i + 1}`] : []))
    assert.deepStrictEqual(problemas, [], 'caractere invisível literal')
  }
  // A expressão funciona (não virou caractere literal por engano).
  assert.strictEqual(INVISIVEL.test(String.fromCharCode(0x200b)), true)
  assert.strictEqual(INVISIVEL.test(String.fromCharCode(0xa0)), true)
  assert.strictEqual(INVISIVEL.test(String.fromCodePoint(0xe0001)), true)
  assert.strictEqual(INVISIVEL.test('acentuação comum: ã é ç\t'), false)
})
