// Guardrails textuais: este arquivo lê código, SQL, YAML ou JSON como texto e NÃO executa
// código de `src/`. Não conta para a cobertura (ITER-004 AC3, AC6).
// Não importa nada de `src/`, `scripts/` nem `supabase/functions/` em tempo de execução
// (só `node:*` e `typescript` para AST); conferido por guardrails-sem-import.test.ts.
// Tema: o motivo de um erro nunca chega à tela nem ao log nos componentes, por AST (REL-FIX-027).
//
// Limites declarados (REL-FIX-027, decisão do @po, iteração 2):
// L1. A prova é por fonte, não por tela: nada aqui renderiza componente nem abre navegador.
// L2. O corpo das funções da lista (U5) e das classes controladas (U4) não é lido: LaudoUserError carrega o que LaudoUploader.tsx puser nela (hoje texto fixo, photoErrorMessage(...) ou o error do servidor; corpo de resposta do servidor é a B-73).
// L3. Só exceções são vigiadas: objeto de erro devolvido como dado ({ error } do Supabase, useQuery), eventos error/unhandledrejection, window.onerror e onError de componente de terceiro ficam fora.
// L4. Fora também: ofuscação intencional (globalThis['con' + 'sole'], eval), atribuição de onStorageError por caminho que não seja objeto literal nem membro, e AbortSignal.reason (controller.signal.reason num catch sem parâmetro).
// L5. Falsos positivos aceitos (falham fechado): sombra de nome (fora das fronteiras, inclusive nome só de tipo; nas fronteiras o tipo não é lido, L9 (3)), throw e, auxiliar fora da lista (isAbortError(e)), .catch(noop), .then(ok, falha), Promise.allSettled só contando, typeof v.then === 'function' (INFO-RF27-01), e a dica "use uma função da lista" também nos motivos estruturais.
// L6. Fronteiras de erro: só as do AC21 (classe com getDerivedStateFromError/componentDidCatch, error.tsx/global-error.tsx do Next, react-error-boundary proibida); outra biblioteca de fronteira cai no L3.
// L7. Fora do alcance: src/app/api/**, src/lib/**, src/proxy.ts, src/types/**, src/content/**.
// L8. Nome de fronteira (getDerivedStateFromError, componentDidCatch) ou o pacote react-error-boundary montados em tempo de execução (concatenação, variável não literal) ficam fora, como no L4; ler ou chamar esses nomes fora de chave de classe reprova também em uso legítimo (super.componentDidCatch), falha fechado (REL-FIX-041, decisão do @po).
// L9. A REL-FIX-070 (B-96) fecha quatro formas; onde ampliar, regra por regra: (1) pacote proibido com o texto embrulhado ou carregado por require como membro, também com a chamada entre parênteses: ampliar a lista de embrulhos de unwrap (parênteses, as, satisfies, <T>, !) e o nome require em loaderCall; o pacote em si não se amplia, adotá-lo exige story com regra própria (L6); (2) parâmetro this na frente dos parâmetros das fronteiras de classe: realParameters (só o this sai); (3) uso do erro no valor padrão de um parâmetro: nada a ampliar, a leitura das fronteiras (classe e Next) é da função inteira, menos nó de tipo (typeOnly, TEST-RF70-02: anotação de parâmetro ou de retorno, typeof, genérico, assinatura em tipo literal, como reset: (error?: Error) => void, não é uso, porque tipo não existe em execução); expressão dentro de as, satisfies e <T>, a classe em extends e a instanciação f<T> continuam lidas; (4) chave error repetida no padrão da fronteira do Next: todo elemento error é vigiado, e a chave computada sem nome de texto falha fechado (L10). Os usos permitidos continuam sendo B1 a B3 e a lista ERROR_CONSUMERS (U5). Continuam fora: nome ou pacote montado em tempo de execução (L8) e qualquer valor dinâmico.
// L10. A REL-FIX-083 (B-119) fecha três formas; onde ampliar, regra por regra: (1) chave computada sem nome de texto no padrão da fronteira do Next ([('error')], ['error' as const], ['err' + 'or'], [K]) falha fechado com NEXT_COMPUTED_KEY_PROBLEM, sem adivinhar o nome: staticName continua lendo só literal de texto; custo aceito: chave montada de outro nome (['re' + 'set']) também reprova; (2) carregador de módulo por apelido falha fechado com LOADER_PROBLEM: require (identificador ou literal de texto) fora de posição de nome e fora da chamada direta (subindo parênteses, as, satisfies, <T> e !), createRequire (identificador ou literal de texto) em qualquer posição, module.require como valor (receptor por unwrap), a propriedade require desestruturada em declaração e em atribuição (const { require: r } = module, ({ require: r } = module), for ({ require: r } of …); na atribuição, o objeto literal alvo de =, de for-of ou de for-in, subindo parênteses, as, satisfies, <T> e ! (REL-FIX-120, B-148: o alvo embrulhado também reprova), array, espalhamento de array ou de objeto e objetos aninhados) e require ou import com argumento espalhado; custos aceitos: typeof require, require.resolve, chave de objeto createRequire, o literal de texto require ou createRequire fora de posição de nome (x['require']), desestruturar a propriedade require de qualquer objeto, em declaração ou atribuição (function Field({ require: isRequired }), const { require: r } = rules), a ligação chamada require (const { require } = props) e o nome require em assinatura de método em tipo (interface e tipo literal), acessor (get require(), set require(v)) e membro de enum, porque a regra não lê de onde vem o valor: ler só module deixaria passar const m = module; const { require: r } = m, e isentar o nome em assinatura de método em tipo, acessor ou membro de enum deixaria passar uma forma que entrega o carregador pelo apelido de module (get require() que o devolve) (REL-FIX-089, B-130); ampliar a lista de embrulhos em directCallee ou o receptor module; ficam fora, declarados: .require como valor em outro receptor (process.mainModule.require, Module.prototype.require.call), o apelido de module (REL-FIX-116, B-173: const m = module; const load = m.require.bind(m) e load(pacote) passam, como m.require.call(m, pacote); const { require: r } = m e o acessor get require() que devolve o apelido reprovam só pelo nome), o pacote em variável (L8) e carregador obtido sem nomear require nem createRequire (Module._load, __non_webpack_require__, globalThis.require, process.getBuiltinModule; L4); o pacote dentro de uma expressão no argumento da chamada direta (import(true ? pacote : './x')) não fica mais fora: reprova com LOADER_ARGUMENT_PROBLEM (L11, B-128); (3) typeof error (ou typeof info, typeof error.name) como anotação inteira de parâmetro ou de retorno e o predicado error is Error passam (R-L15, R-L18), porque typeOnly pula esses nós de tipo; mudar typeOnly exige manter RF83_LEGIT limpo.
// L11. A REL-FIX-088 (B-128) estende a regra (1) do L9: react-error-boundary (ou subcaminho dele, ou o caminho até ele por uma pasta node_modules, como ../../../node_modules/react-error-boundary, que sozinho no import estático ou no literal do carregador reprova pela REL-FIX-041 AC4; REL-FIX-124, B-161) como literal de texto ou como pedaço de template (cabeça, meio ou cauda de template com substituição) em qualquer ponto do 1º argumento de import(), require() ou x.require() reprova com LOADER_ARGUMENT_PROBLEM, seja em condicional, vírgula, ||, ??, array, objeto, chamada de função, função invocada na hora, template ou anotação de tipo (v as 'react-error-boundary'); um problema desta regra por chamada, e só quando o argumento, sem os embrulhos de unwrap, não é um literal de texto (o literal sozinho segue com o motivo da REL-FIX-041 AC4, e a REL-FIX-070 AC5 exige um só); onde ampliar: a regra de LOADER_ARGUMENT_PROBLEM em errorUseProblems (ao lado de loaded e moduleSpec) e loaderCall; custos aceitos: reprova também o pacote lido e descartado ((pacote, './ok')), o template cuja cabeça é o pacote mas que monta outro nome (`react-error-boundary${'-x'}`), o pacote como pedaço de um caminho local (`./${'react-error-boundary'}-docs`, './x/' + 'react-error-boundary') e o template marcado, lido pelo texto cozido (String.raw`react-error-boundar\u{79}` reprova, embora o texto em execução, com a barra invertida, não seja o pacote; REL-FIX-124, B-161), e dá um problema por chamada quando uma chamada carregadora está dentro de outra (import(import(pacote))); ficam fora, declarados: o 2º argumento (import(x, { with: … })), o pacote repassado a um ajudante do projeto (const load = (p) => import(p) e load(pacote); B-156), o pacote em tipo de importação sem chamada (import(pacote).ErrorBoundary em posição de tipo; B-155), o nome em expressão regular ou em texto JSX (/react-error-boundary/.source; B-155), o caminho de node_modules fora da forma simples (node_modules//react-error-boundary, node_modules/./react-error-boundary, node_modules/x/../react-error-boundary ou com barra invertida; B-196), o texto do pacote fora do 1º argumento (em variável, enum ou objeto declarados antes) e o pacote montado em tempo de execução (L8).
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { relative, resolve } from 'node:path'
import test from 'node:test'
import ts from 'typescript'

const webRoot = resolve(import.meta.dirname, '../../..')
const read = (path: string) => readFileSync(resolve(webRoot, path), 'utf8')

const COMPONENTS_DIR = 'src/components'
const MIN_COMPONENT_FILES = 40
const AI_REVIEW = 'src/components/lab/AiResultReview.tsx'
const AI_REVIEW_MODULE = 'src/lib/lab/ai-review-failure.ts'
const AI_REVIEW_SPEC = '@/lib/lab/ai-review-failure'
const LOCAL_REVIEW = 'src/components/lab/LocalExtractionReview.tsx'
const LAUDO_UPLOADER = 'src/components/lab/LaudoUploader.tsx'
const MANUAL_FORM = 'src/components/lab/ManualExamForm.tsx'
const PESO_TOOL = 'src/components/ferramentas/ControlePesoTool.tsx'
const PESO_CONTROLLER = 'src/lib/peso-controller.ts'
const LOGIN_FORM = 'src/components/auth/LoginForm.tsx'
const FREE_LAB_APP = 'src/components/ferramentas/lab-free/FreeLabApp.tsx'
const LAB_FREE_DIR = 'src/components/ferramentas/lab-free/'

const FIX_HINT = 'conserto: use uma função da lista, que tem teste de unidade com texto fixo, ou inclua a função na lista com esse teste'

/** AC20: alcance da varredura (pastas sob `web/`), pasta excluída e mínimos de `.ts`/`.tsx` por pasta. */
const SCOPE_DIRS = ['src/components', 'src/hooks', 'src/app'] as const
const SCOPE_EXCLUDED = 'src/app/api/'
const MIN_SCOPE_FILES: Readonly<Record<(typeof SCOPE_DIRS)[number], number>> = {
  'src/components': MIN_COMPONENT_FILES,
  'src/hooks': 3,
  'src/app': 40,
}
const NEXT_ERROR = 'src/app/error.tsx'
const NEXT_GLOBAL_ERROR = 'src/app/global-error.tsx'
const SCOPE_ANCHORS = [
  AI_REVIEW,
  LOCAL_REVIEW,
  LAUDO_UPLOADER,
  FREE_LAB_APP,
  'src/components/marketing/home/home-data.ts',
  'src/hooks/useFormErrorFeedback.ts',
  NEXT_ERROR,
  NEXT_GLOBAL_ERROR,
]
/** AC20 (c): extensões lidas pelo verificador. */
const READ_EXTENSIONS = /\.tsx?$/
/** AC20 (c): outras extensões de código no alcance reprovam sem leitura. */
const UNWATCHED_CODE = /\.(?:js|jsx|mjs|cjs|mts|cts)$/

// ---------------------------------------------------------------------------
// Utilitários de AST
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

function lineOf(node: ts.Node) {
  const sf = node.getSourceFile()
  return sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1
}

function bindingIdentifiers(name: ts.BindingName): ts.Identifier[] {
  if (ts.isIdentifier(name)) return [name]
  return name.elements.flatMap((element) => (ts.isBindingElement(element) ? bindingIdentifiers(element.name) : []))
}

/** Nome do membro chamado/acessado (`x.nome`, `x['nome']`); `null` para chave não literal. */
function accessedName(node: ts.PropertyAccessExpression | ts.ElementAccessExpression) {
  if (ts.isPropertyAccessExpression(node)) return node.name.text
  return ts.isStringLiteralLike(node.argumentExpression) ? node.argumentExpression.text : null
}

/** REL-FIX-070 (1): tira parênteses, as, satisfies, <T> e ! em volta da expressão (sem ts.skipOuterExpressions, fora de typescript.d.ts). */
function unwrap(node: ts.Expression): ts.Expression {
  if (ts.isParenthesizedExpression(node)
    || ts.isAsExpression(node)
    || ts.isSatisfiesExpression(node)
    || ts.isTypeAssertionExpression(node)
    || ts.isNonNullExpression(node)) return unwrap(node.expression)
  return node
}

/** REL-FIX-070 (1): chamada que carrega módulo: import(…), require(…) e x.require(…) ou x['require'](…). */
function loaderCall(callee: ts.Expression) {
  return callee.kind === ts.SyntaxKind.ImportKeyword
    || (ts.isIdentifier(callee) && callee.text === 'require')
    || ((ts.isPropertyAccessExpression(callee) || ts.isElementAccessExpression(callee)) && accessedName(callee) === 'require')
}

/** REL-FIX-070 (2): parâmetros que existem em execução (o parâmetro this, só de tipo, sai). */
const realParameters = (fn: ts.SignatureDeclarationBase) => fn.parameters.filter((parameter) => !(ts.isIdentifier(parameter.name) && parameter.name.text === 'this'))

/**
 * TEST-RF70-02: nó só de tipo (anotação, typeof, genérico, assinatura em tipo literal), que não existe em execução.
 * ExpressionWithTypeArguments fica de fora: é expressão em `extends X` de classe e na instanciação `f<T>`.
 */
const typeOnly = (node: ts.Node) => ts.isTypeNode(node) && !ts.isExpressionWithTypeArguments(node)

function isFunctionLiteral(node: ts.Node): node is ts.ArrowFunction | ts.FunctionExpression {
  return ts.isArrowFunction(node) || ts.isFunctionExpression(node)
}

// ---------------------------------------------------------------------------
// Verificador geral (AC8 a AC11): lista FECHADA de usos da variável de erro.
// Recebe o caminho relativo a `web/` e o texto da fonte, para ser exercitado contra
// o fonte real e contra fontes alteradas em memória.
// ---------------------------------------------------------------------------

/** U5: funções que recebem o erro e devolvem texto fixo (testadas em unidade), com a origem exata. */
const ERROR_CONSUMERS: Readonly<Record<string, string>> = {
  photoErrorMessage: '@/lib/lab/local-extraction/photo-intake',
  pdfExtractionFailure: '@/lib/lab/local-extraction/pdf-extraction-error',
  localSaveFailureMessage: '@/lib/lab/local-extraction/local-review',
  aiReviewFailureMessage: AI_REVIEW_SPEC,
  isBlockingFreeLabStorageError: '@/lib/lab-free/storage',
  getFreeLabMutationErrorCopy: '@/lib/lab-free/storage',
}
/** U5: função declarada em FreeLabApp.tsx (o 1º parâmetro também é vigiado). */
const LOCAL_CONSUMER = 'storageErrorCopy'
/** U5: propriedade recebida pelos filhos de lab-free (o tratador é vigiado em FreeLabApp.tsx). */
const PROP_CONSUMER = 'onStorageError'
/** U4: classes controladas, com a origem exigida. */
const CONTROLLED_IMPORTED: Readonly<Record<string, string>> = { RegistroPesoError: '@/lib/peso-controller' }
const CONTROLLED_LOCAL: Readonly<Record<string, string>> = { LaudoUserError: LAUDO_UPLOADER }
const GLOBAL_ERROR_CONSTRUCTORS = new Set([
  'Error', 'TypeError', 'RangeError', 'SyntaxError', 'EvalError', 'ReferenceError', 'URIError', 'AggregateError', 'DOMException',
])
const COMPARISON = new Set([ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken])
/** AC21 (a): métodos de fronteira de erro de classe. */
const BOUNDARY_METHODS = new Set(['getDerivedStateFromError', 'componentDidCatch'])
/** AC21 (b): fronteira de erro do Next (`error.tsx` e `global-error.tsx` em qualquer segmento de `src/app`). */
const NEXT_BOUNDARY = /^src\/app\/(?:.*\/)?(?:global-)?error\.tsx?$/
const NEXT_BOUNDARY_PROBLEM = 'fronteira de erro do Next sem { error } desestruturado na função exportada por padrão'
/** REL-FIX-083 (1): elemento do padrão da fronteira do Next com chave computada sem nome de texto (não dá para saber se é error). */
const NEXT_COMPUTED_KEY_PROBLEM = 'fronteira de erro do Next com chave computada sem nome de texto no padrão desestruturado (L10)'
/** REL-FIX-083 (2): carregador de módulo por apelido (require como valor, createRequire, module.require como valor, espalhamento). */
const LOADER_PROBLEM = 'carregador de módulo por apelido: require ou module.require fora de chamada direta, createRequire ou argumento espalhado (L10)'
/** REL-FIX-088 (B-128): motivo do pacote proibido como literal de texto ou pedaço de template dentro de uma expressão no 1º argumento de import(), require() ou x.require() (o literal sozinho segue com o motivo da REL-FIX-041 AC4; L11). */
const LOADER_ARGUMENT_PROBLEM = 'react-error-boundary dentro de uma expressão no argumento de import() ou require'
const LOADER_ARGUMENT_HINT = 'conserto: não carregue o pacote; adotá-lo exige story com regra própria (L6)'
/** AC21 (c): biblioteca de fronteira proibida (adotá-la exige story com regra própria). */
const FORBIDDEN_BOUNDARY_MODULE = 'react-error-boundary'
/** REL-FIX-041 AC2 (D2): motivo do nome de fronteira fora de chave de método ou propriedade de classe. */
const BOUNDARY_NAME_PROBLEM = 'nome de fronteira (getDerivedStateFromError, componentDidCatch) fora de chave de método ou propriedade de classe'
/** REL-FIX-124 (B-161): o pacote proibido (ou subcaminho dele) logo depois de uma pasta node_modules, no início do texto ou depois de /; não casam o nome vizinho (node_modules/react-error-boundary-x) nem pasta de outro nome (old_node_modules/react-error-boundary); fora: barra dupla, /./, .. e barra invertida (L11, B-196). */
const NODE_MODULES_BOUNDARY = new RegExp(`(^|/)node_modules/${FORBIDDEN_BOUNDARY_MODULE}(/|$)`)
/** REL-FIX-041 AC4 (D3): o pacote proibido ou qualquer subcaminho dele; REL-FIX-124 (B-161): também pelo caminho de node_modules (NODE_MODULES_BOUNDARY). */
const isForbiddenBoundaryModule = (spec: string) => spec === FORBIDDEN_BOUNDARY_MODULE || spec.startsWith(`${FORBIDDEN_BOUNDARY_MODULE}/`) || NODE_MODULES_BOUNDARY.test(spec)
/** AC22 (b): membros de Promise que não podem ser desestruturados. */
const PROMISE_MEMBERS = new Set(['catch', 'then', 'allSettled'])

/** Nome estático de propriedade ou de elemento (`a`, `'a'`, `['a']`); `null` se não for estático. */
function staticName(name: ts.Node | undefined) {
  if (!name) return null
  if (ts.isIdentifier(name) || ts.isStringLiteralLike(name) || ts.isNumericLiteral(name)) return name.text
  if (ts.isComputedPropertyName(name) && ts.isStringLiteralLike(name.expression)) return name.expression.text
  return null
}

function hasModifier(node: ts.Node, kind: ts.SyntaxKind) {
  return (ts.canHaveModifiers(node) ? ts.getModifiers(node) ?? [] : []).some((modifier) => modifier.kind === kind)
}

type Binding =
  | { kind: 'import'; spec: string; imported: string }
  | { kind: 'prop' }
  | { kind: 'function' }
  | { kind: 'class'; extendsError: boolean }
  | { kind: 'other' }

/** Toda ligação de nome do arquivo (import, função, classe, variável, parâmetro). */
function collectBindings(sf: ts.SourceFile) {
  const bindings = new Map<string, Binding[]>()
  const add = (name: string, binding: Binding) => bindings.set(name, [...(bindings.get(name) ?? []), binding])
  for (const node of descendants(sf)) {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      const clause = node.importClause
      if (clause?.name) add(clause.name.text, { kind: 'other' })
      const named = clause?.namedBindings
      if (named && ts.isNamespaceImport(named)) add(named.name.text, { kind: 'other' })
      if (named && ts.isNamedImports(named)) {
        for (const element of named.elements) {
          add(element.name.text, { kind: 'import', spec: node.moduleSpecifier.text, imported: (element.propertyName ?? element.name).text })
        }
      }
    } else if (ts.isImportEqualsDeclaration(node)) {
      add(node.name.text, { kind: 'other' })
    } else if ((ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node)) && node.name) {
      add(node.name.text, ts.isFunctionDeclaration(node) ? { kind: 'function' } : { kind: 'other' })
    } else if ((ts.isClassDeclaration(node) || ts.isClassExpression(node)) && node.name) {
      const extendsError = (node.heritageClauses ?? []).some((clause) =>
        clause.token === ts.SyntaxKind.ExtendsKeyword
        && clause.types.length === 1
        && ts.isIdentifier(clause.types[0].expression)
        && clause.types[0].expression.text === 'Error')
      add(node.name.text, ts.isClassDeclaration(node) ? { kind: 'class', extendsError } : { kind: 'other' })
    } else if (ts.isVariableDeclaration(node)) {
      for (const id of bindingIdentifiers(node.name)) add(id.text, { kind: 'other' })
    } else if (ts.isParameter(node)) {
      const destructured = !ts.isIdentifier(node.name)
      for (const id of bindingIdentifiers(node.name)) add(id.text, destructured ? { kind: 'prop' } : { kind: 'other' })
    }
  }
  return bindings
}

interface ErrorScope {
  name: string
  declaration: ts.Identifier
  /** Nó lido: o corpo; nas fronteiras, a função inteira (parâmetros e corpo, REL-FIX-070 (3)). */
  body: ts.Node
  /** AC21 (b): escopo da fronteira do Next, onde valem também B1 a B3. */
  boundary?: boolean
  /** TEST-RF70-02: fronteira lida pela função inteira; nó de tipo não é lido. */
  wholeFunction?: boolean
}

function errorUseProblems(file: string, source: string): string[] {
  const sf = parse(file, source)
  const problems: string[] = []
  const bad = (node: ts.Node, why: string) => problems.push(`${file}:${lineOf(node)}: ${why}; ${FIX_HINT}`)
  const bindings = collectBindings(sf)
  const only = (name: string) => {
    const list = bindings.get(name) ?? []
    return list.length === 1 ? list[0] : null
  }

  const consumerAllowed = (name: string) => {
    if (Object.hasOwn(ERROR_CONSUMERS, name)) {
      const binding = only(name)
      return binding?.kind === 'import' && binding.spec === ERROR_CONSUMERS[name] && binding.imported === name
    }
    if (name === LOCAL_CONSUMER) return file === FREE_LAB_APP && only(name)?.kind === 'function'
    if (name === PROP_CONSUMER) {
      const list = bindings.get(name) ?? []
      return file.startsWith(LAB_FREE_DIR) && list.length > 0 && list.every((binding) => binding.kind === 'prop')
    }
    return false
  }

  const controlledClass = (name: string) => {
    if (GLOBAL_ERROR_CONSTRUCTORS.has(name)) return false
    if (Object.hasOwn(CONTROLLED_IMPORTED, name)) {
      const binding = only(name)
      return binding?.kind === 'import' && binding.spec === CONTROLLED_IMPORTED[name] && binding.imported === name
    }
    if (Object.hasOwn(CONTROLLED_LOCAL, name)) {
      const binding = only(name)
      return file === CONTROLLED_LOCAL[name] && binding?.kind === 'class' && binding.extendsError
    }
    return false
  }

  // 1. Onde nascem as variáveis de erro, e as formas que reprovam sem depender de nome.
  const scopes: ErrorScope[] = []
  const trackedFound = new Set<string>()
  for (const node of descendants(sf)) {
    if (ts.isCatchClause(node) && node.variableDeclaration) {
      const name = node.variableDeclaration.name
      if (ts.isIdentifier(name)) scopes.push({ name: name.text, declaration: name, body: node.block })
      else bad(node, 'catch com desestruturação')
    }
    if (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) {
      const member = accessedName(node)
      const called = ts.isCallExpression(node.parent) && node.parent.expression === node
      if (member === 'allSettled') bad(node, 'Promise.allSettled')
      if ((member === 'catch' || member === 'then') && !called) bad(node, `.${member} sem chamada direta`)
      if (ts.isElementAccessExpression(node) && called && (member === null || ['catch', 'then', 'allSettled'].includes(member))) {
        bad(node, 'chamada por chave computada')
      }
    }
    if (ts.isCallExpression(node) && (ts.isPropertyAccessExpression(node.expression) || ts.isElementAccessExpression(node.expression))) {
      const member = accessedName(node.expression)
      if (member === 'then' && (node.arguments.length !== 1 || node.arguments.some(ts.isSpreadElement))) {
        bad(node, '.then( com tratador de rejeição (número de argumentos diferente de 1 ou espalhamento)')
      }
      if (member === 'catch') {
        const [handler] = node.arguments
        if (node.arguments.length !== 1 || !handler || !isFunctionLiteral(handler)) {
          bad(node, '.catch( com tratador que não é função literal')
        } else if (handler.parameters.length > 1) {
          bad(node, '.catch( com mais de um parâmetro')
        } else if (handler.parameters.length === 1) {
          const [parameter] = handler.parameters
          if (!ts.isIdentifier(parameter.name) || parameter.dotDotDotToken) bad(node, '.catch( com parâmetro desestruturado')
          else scopes.push({ name: parameter.name.text, declaration: parameter.name, body: handler.body })
        }
      }
    }
    if (file === FREE_LAB_APP && ts.isFunctionDeclaration(node) && node.name?.text === LOCAL_CONSUMER && node.body) {
      const [parameter] = node.parameters
      if (parameter && ts.isIdentifier(parameter.name)) {
        scopes.push({ name: parameter.name.text, declaration: parameter.name, body: node.body })
        trackedFound.add(LOCAL_CONSUMER)
      }
    }
    if (file === FREE_LAB_APP && ts.isVariableDeclaration(node) && ts.isIdentifier(node.name)
      && node.name.text === 'handleStorageFailure' && node.initializer && ts.isCallExpression(node.initializer)
      && ts.isIdentifier(node.initializer.expression) && node.initializer.expression.text === 'useCallback') {
      const [callback] = node.initializer.arguments
      const parameter = callback && isFunctionLiteral(callback) ? callback.parameters[0] : undefined
      if (callback && isFunctionLiteral(callback) && parameter && ts.isIdentifier(parameter.name)) {
        scopes.push({ name: parameter.name.text, declaration: parameter.name, body: callback.body })
        trackedFound.add('handleStorageFailure')
      }
    }
    if (ts.isJsxAttribute(node) && ts.isIdentifier(node.name) && node.name.text === PROP_CONSUMER) {
      const expected = file === FREE_LAB_APP ? 'handleStorageFailure' : file.startsWith(LAB_FREE_DIR) ? PROP_CONSUMER : null
      const value = node.initializer && ts.isJsxExpression(node.initializer) ? node.initializer.expression : undefined
      if (!expected || !value || !ts.isIdentifier(value) || value.text !== expected) {
        bad(node, `atributo onStorageError com valor fora do permitido (${expected ?? 'nenhum fora de lab-free'})`)
      }
    }
    // AC21 (a): getDerivedStateFromError / componentDidCatch (método ou propriedade com função literal).
    if ((ts.isMethodDeclaration(node) || ts.isPropertyDeclaration(node)) && BOUNDARY_METHODS.has(staticName(node.name) ?? '')) {
      const method = staticName(node.name)
      const fn = ts.isMethodDeclaration(node) ? node : node.initializer && isFunctionLiteral(node.initializer) ? node.initializer : null
      const [parameter] = fn ? realParameters(fn) : []
      if (!fn) bad(node, `${method} sem função literal`)
      else if (parameter && (!ts.isIdentifier(parameter.name) || parameter.dotDotDotToken)) bad(node, `${method} com parâmetro desestruturado ou com ...`)
      else if (parameter && ts.isIdentifier(parameter.name) && fn.body) scopes.push({ name: parameter.name.text, declaration: parameter.name, body: fn, wholeFunction: true })
      // REL-FIX-041 AC3 (D1): o 2º parâmetro de componentDidCatch (info, com a pilha de componentes) também é variável de erro.
      const info = method === 'componentDidCatch' && fn ? realParameters(fn)[1] : undefined
      if (info && (!ts.isIdentifier(info.name) || info.dotDotDotToken)) bad(node, `${method} com 2º parâmetro desestruturado ou com ...`)
      else if (info && ts.isIdentifier(info.name) && fn?.body) scopes.push({ name: info.name.text, declaration: info.name, body: fn, wholeFunction: true })
    }
    // AC21 (c): react-error-boundary.
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier) && node.moduleSpecifier.text === FORBIDDEN_BOUNDARY_MODULE) {
      bad(node, `import de ${FORBIDDEN_BOUNDARY_MODULE}`)
    }
    // REL-FIX-041 AC4 (D3): o pacote (ou subcaminho) por import de subcaminho, reexport, export *, import(), require e import = require.
    // REL-FIX-070 (1): também com o texto embrulhado, require como membro e a chamada entre parênteses.
    const loaded = ts.isCallExpression(node) && node.arguments[0] && loaderCall(unwrap(node.expression)) ? unwrap(node.arguments[0]) : null
    const moduleSpec = (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)
      ? node.moduleSpecifier.text
      : ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference) && ts.isStringLiteralLike(node.moduleReference.expression)
        ? node.moduleReference.expression.text
        : loaded && ts.isStringLiteralLike(loaded)
          ? loaded.text
          : null
    if (moduleSpec !== null && isForbiddenBoundaryModule(moduleSpec) && !(ts.isImportDeclaration(node) && moduleSpec === FORBIDDEN_BOUNDARY_MODULE)) {
      bad(node, `${FORBIDDEN_BOUNDARY_MODULE} por import de subcaminho, reexport, import() ou require`)
    }
    // REL-FIX-088 (B-128): o pacote como literal de texto ou pedaço de template dentro de uma expressão no 1º argumento (o literal sozinho já é acusado acima); um problema por chamada.
    if (ts.isCallExpression(node) && loaded && !ts.isStringLiteralLike(loaded) && [node.arguments[0], ...descendants(node.arguments[0])].some((part) => (ts.isStringLiteral(part) || ts.isTemplateLiteralToken(part)) && isForbiddenBoundaryModule(part.text))) problems.push(`${file}:${lineOf(node)}: ${LOADER_ARGUMENT_PROBLEM}; ${LOADER_ARGUMENT_HINT}`)
    // REL-FIX-041 AC2 (D2): nome de fronteira só como chave de método ou propriedade de classe (identificador ou texto literal).
    const classKey = (key: ts.Node) => (ts.isMethodDeclaration(key.parent) || ts.isPropertyDeclaration(key.parent))
      && key.parent.name === key && ts.isClassLike(key.parent.parent)
    if (((ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) && BOUNDARY_METHODS.has(accessedName(node) ?? ''))
      || ((ts.isGetAccessorDeclaration(node) || ts.isSetAccessorDeclaration(node) || ts.isPropertyAssignment(node) || ts.isShorthandPropertyAssignment(node)
        || (ts.isMethodDeclaration(node) && !ts.isClassLike(node.parent))) && BOUNDARY_METHODS.has(staticName(node.name) ?? ''))
      || (ts.isBindingElement(node) && BOUNDARY_METHODS.has(staticName(node.propertyName ?? node.name) ?? ''))
      || (ts.isStringLiteralLike(node) && BOUNDARY_METHODS.has(node.text) && !classKey(ts.isComputedPropertyName(node.parent) ? node.parent : node))) {
      bad(node, BOUNDARY_NAME_PROBLEM)
    }
    // AC22 (b): desestruturação de catch, then ou allSettled.
    if (ts.isBindingElement(node) && PROMISE_MEMBERS.has(staticName(node.propertyName ?? node.name) ?? '')) {
      bad(node, `desestruturação de ${staticName(node.propertyName ?? node.name)}`)
    }
    // AC22 (c): onStorageError como chave de objeto literal (com valor, abreviada ou método).
    if ((ts.isPropertyAssignment(node) || ts.isShorthandPropertyAssignment(node) || ts.isMethodDeclaration(node)
      || ts.isGetAccessorDeclaration(node) || ts.isSetAccessorDeclaration(node))
      && ts.isObjectLiteralExpression(node.parent) && staticName(node.name) === PROP_CONSUMER) {
      bad(node, `${PROP_CONSUMER} como chave de objeto literal`)
    }
    // AC22 (d): onStorageError como membro.
    if ((ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) && accessedName(node) === PROP_CONSUMER) {
      bad(node, `${PROP_CONSUMER} como membro`)
    }
  }
  // AC21 (b): error.tsx / global-error.tsx do Next; sem a forma esperada, falha fechado.
  if (NEXT_BOUNDARY.test(file)) {
    const fn = sf.statements.find((statement): statement is ts.FunctionDeclaration => ts.isFunctionDeclaration(statement)
      && hasModifier(statement, ts.SyntaxKind.ExportKeyword) && hasModifier(statement, ts.SyntaxKind.DefaultKeyword))
    const [parameter] = fn?.parameters ?? []
    const pattern = parameter && ts.isObjectBindingPattern(parameter.name) ? parameter.name : undefined
    // REL-FIX-070 (4): todo elemento cuja propriedade é error (não só o 1º); um que não seja identificador falha fechado.
    const elements = pattern?.elements.filter((candidate) => staticName(candidate.propertyName ?? candidate.name) === 'error') ?? []
    const errorNames = elements.map((element) => element.name).filter(ts.isIdentifier)
    // REL-FIX-083 (1): todo elemento com chave computada sem nome de texto ([('error')], ['error' as const], ['err' + 'or'], [K]) falha fechado.
    for (const element of pattern?.elements ?? []) {
      if (element.propertyName && ts.isComputedPropertyName(element.propertyName) && staticName(element.propertyName) === null) {
        problems.push(`${file}:${lineOf(element)}: ${NEXT_COMPUTED_KEY_PROBLEM}`)
      }
    }
    if (!fn?.body || !pattern || errorNames.length === 0 || errorNames.length !== elements.length
      || pattern.elements.some((candidate) => candidate.dotDotDotToken)) {
      problems.push(`${file}: ${NEXT_BOUNDARY_PROBLEM}`)
    } else {
      for (const name of errorNames) scopes.push({ name: name.text, declaration: name, body: fn, boundary: true, wholeFunction: true })
    }
  }
  if (file === FREE_LAB_APP) {
    for (const name of [LOCAL_CONSUMER, 'handleStorageFailure']) {
      if (!trackedFound.has(name)) problems.push(`${file}: tratador de erro ${name} não encontrado (o verificador não pode passar vazio)`)
    }
  }

  // 2. Cada referência a uma variável de erro tem de ser um dos usos U1 a U5.
  const declarations = new Set<ts.Node>(scopes.map((scope) => scope.declaration))
  const isNamePosition = (id: ts.Identifier) => {
    const parent = id.parent
    return (ts.isPropertyAccessExpression(parent) && parent.name === id)
      || (ts.isPropertyAssignment(parent) && parent.name === id)
      || (ts.isJsxAttribute(parent) && parent.name === id)
      || (ts.isBindingElement(parent) && parent.propertyName === id)
      || (ts.isQualifiedName(parent) && parent.right === id)
      || ((ts.isMethodDeclaration(parent) || ts.isPropertyDeclaration(parent) || ts.isPropertySignature(parent)) && parent.name === id)
  }
  const isInstanceofOf = (node: ts.Expression, name: string): node is ts.BinaryExpression =>
    ts.isBinaryExpression(node)
    && node.operatorToken.kind === ts.SyntaxKind.InstanceOfKeyword
    && ts.isIdentifier(node.left)
    && node.left.text === name
  const isConsoleCall = (node: ts.Node): node is ts.CallExpression =>
    ts.isCallExpression(node)
    && ts.isPropertyAccessExpression(node.expression)
    && ts.isIdentifier(node.expression.expression)
    && node.expression.expression.text === 'console'

  // AC22 (a): o identificador arguments, fora de posição de nome de propriedade.
  for (const node of descendants(sf)) {
    if (ts.isIdentifier(node) && node.text === 'arguments' && !isNamePosition(node)) bad(node, 'arguments')
  }

  // REL-FIX-083 (2): carregador de módulo por apelido falha fechado, com ou sem o pacote no fonte.
  /** O nó é a expressão chamada de uma chamada, subindo parênteses, as, satisfies, <T> e ! (como unwrap). */
  const directCallee = (node: ts.Node) => {
    let top = node
    while (ts.isParenthesizedExpression(top.parent) || ts.isAsExpression(top.parent) || ts.isSatisfiesExpression(top.parent)
      || ts.isTypeAssertionExpression(top.parent) || ts.isNonNullExpression(top.parent)) top = top.parent
    return ts.isCallExpression(top.parent) && top.parent.expression === top
  }
  const loaderBad = (node: ts.Node) => problems.push(`${file}:${lineOf(node)}: ${LOADER_PROBLEM}`)
  /** O objeto literal é alvo de atribuição: subindo parênteses, as, satisfies, <T>, !, array, espalhamento e objetos aninhados, chega ao left de = ou ao initializer de for-of/for-in. */
  const assignmentTarget = (literal: ts.ObjectLiteralExpression) => {
    let top: ts.Node = literal
    while (ts.isParenthesizedExpression(top.parent) || ts.isAsExpression(top.parent) || ts.isSatisfiesExpression(top.parent)
      || ts.isTypeAssertionExpression(top.parent) || ts.isNonNullExpression(top.parent) || ts.isArrayLiteralExpression(top.parent) || ts.isSpreadElement(top.parent)
      || ts.isSpreadAssignment(top.parent)
      || ts.isObjectLiteralExpression(top.parent) || (ts.isPropertyAssignment(top.parent) && top.parent.initializer === top)) top = top.parent
    const parent = top.parent
    return (ts.isBinaryExpression(parent) && parent.operatorToken.kind === ts.SyntaxKind.EqualsToken && parent.left === top)
      || ((ts.isForOfStatement(parent) || ts.isForInStatement(parent)) && parent.initializer === top)
  }
  for (const node of descendants(sf)) {
    // Identificador ou literal de texto (inclusive template sem substituição); isNamePosition só compara o nó com parent.name.
    const named = ts.isIdentifier(node) || ts.isStringLiteralLike(node) ? node.text : null
    if (named === 'require' && !isNamePosition(node as ts.Identifier) && !directCallee(node)) loaderBad(node)
    if (named === 'createRequire') loaderBad(node)
    if ((ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) && accessedName(node) === 'require' && !directCallee(node)) {
      const receiver = unwrap(node.expression)
      if (ts.isIdentifier(receiver) && receiver.text === 'module') loaderBad(node)
    }
    if (ts.isBindingElement(node) && staticName(node.propertyName) === 'require') loaderBad(node)
    // A mesma desestruturação por atribuição: ({ require: r } = module), ({ 'require': r } = module), for ({ require: r } of …).
    if (ts.isPropertyAssignment(node) && staticName(node.name) === 'require' && assignmentTarget(node.parent)) loaderBad(node)
    if (ts.isCallExpression(node) && loaderCall(unwrap(node.expression)) && node.arguments.some(ts.isSpreadElement)) loaderBad(node)
  }

  const allowed = (id: ts.Identifier, name: string, boundary = false) => {
    const parent = id.parent
    if (boundary) {
      const direct = ts.isPropertyAccessExpression(parent) && parent.expression === id && !parent.questionDotToken
      // B1: error.digest (acesso direto)
      if (direct && parent.name.text === 'digest') return true
      // B2: error.name como valor de propriedade de objeto literal passado direto a console.*
      if (direct && parent.name.text === 'name') {
        const property = parent.parent
        if (ts.isPropertyAssignment(property) && property.initializer === parent && ts.isObjectLiteralExpression(property.parent)
          && isConsoleCall(property.parent.parent) && property.parent.parent.arguments.some((argument) => argument === property.parent)) return true
      }
      // B3: error como elemento do array literal que é o 2º argumento de useEffect(
      if (ts.isArrayLiteralExpression(parent) && ts.isCallExpression(parent.parent) && ts.isIdentifier(parent.parent.expression)
        && parent.parent.expression.text === 'useEffect' && parent.parent.arguments[1] === parent) return true
    }
    // U1: x instanceof C
    if (ts.isBinaryExpression(parent) && parent.left === id && parent.operatorToken.kind === ts.SyntaxKind.InstanceOfKeyword) return true
    // U5: argumento direto de função da lista
    if (ts.isCallExpression(parent) && parent.arguments.some((argument) => argument === id)) {
      return ts.isIdentifier(parent.expression) && consumerAllowed(parent.expression.text)
    }
    if (!ts.isPropertyAccessExpression(parent) || parent.expression !== id || parent.questionDotToken) return false
    const member = parent.name.text
    const outer = parent.parent
    // U2: x.name / x.code comparado com literal de texto
    if ((member === 'name' || member === 'code') && ts.isBinaryExpression(outer) && COMPARISON.has(outer.operatorToken.kind)) {
      const other = outer.left === parent ? outer.right : outer.right === parent ? outer.left : null
      return other !== null && ts.isStringLiteralLike(other)
    }
    if (!ts.isConditionalExpression(outer) || outer.whenTrue !== parent || !isInstanceofOf(outer.condition, name)) return false
    const className = outer.condition.right
    // U3: x instanceof C ? x.name : … como valor de propriedade de objeto literal passado direto a console.*
    if (member === 'name') {
      const property = outer.parent
      const object = property.parent
      return ts.isPropertyAssignment(property) && property.initializer === outer
        && ts.isObjectLiteralExpression(object) && isConsoleCall(object.parent)
        && object.parent.arguments.some((argument) => argument === object)
    }
    // U4: x instanceof C ? x.message : …, com C controlada
    if (member === 'message') return ts.isIdentifier(className) && controlledClass(className.text)
    return false
  }

  for (const scope of scopes) {
    // TEST-RF70-02: nas fronteiras a leitura é da função inteira (REL-FIX-070 (3)), sem descer em nó de tipo.
    const visit = (node: ts.Node) => {
      if (scope.wholeFunction && typeOnly(node)) return
      if (ts.isIdentifier(node) && node.text === scope.name && !declarations.has(node) && !isNamePosition(node)) {
        if (!allowed(node, scope.name, scope.boundary)) {
          bad(node, `uso não permitido de ${scope.name}: ${node.parent.getText().replace(/\s+/g, ' ').slice(0, 90)}`)
        }
      }
      ts.forEachChild(node, visit)
    }
    visit(scope.body)
  }
  return problems
}

/** AC20 (a): todo arquivo do alcance, relativo a `web/`, ordenado (qualquer extensão; `scanTree` decide). */
function scopeFiles() {
  const walk = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const path = resolve(dir, name)
      return statSync(path).isDirectory() ? walk(path) : [path]
    })
  return SCOPE_DIRS.flatMap((dir) => walk(resolve(webRoot, dir)))
    .map((path) => relative(webRoot, path).split('\\').join('/'))
    .filter((path) => !path.startsWith(SCOPE_EXCLUDED))
    .sort()
}

/** AC20 (c): problemas de todos os arquivos; `.ts`/`.tsx` passam pelo verificador. */
function scanTree(files: string[], readSource: (file: string) => string): string[] {
  return files.flatMap((file) => {
    const unwatched = UNWATCHED_CODE.exec(file)
    if (unwatched) return [`${file}: extensão de código não vigiada (${unwatched[0]}); conserto: renomeie para .ts ou .tsx`]
    return READ_EXTENSIONS.test(file) ? errorUseProblems(file, readSource(file)) : []
  })
}

/** Altera uma cópia da fonte e falha se o trecho não existir (o teste nunca roda sobre fonte igual). */
function mutate(source: string, from: string, to: string) {
  assert.ok(source.includes(from), `trecho não encontrado para a alteração: ${from}`)
  const changed = source.replace(from, to)
  assert.notEqual(changed, source)
  return changed
}

// ---------------------------------------------------------------------------
// AC8, AC10: varredura dos componentes reais
// ---------------------------------------------------------------------------

test('REL-FIX-027 AC8/AC10: nenhum componente mostra ou loga o motivo do erro (lista fechada de usos)', () => {
  const files = scopeFiles()
  const components = files.filter((file) => file.startsWith(`${COMPONENTS_DIR}/`) && READ_EXTENSIONS.test(file))
  assert.ok(components.length >= MIN_COMPONENT_FILES, `varredura achou só ${components.length} arquivos em ${COMPONENTS_DIR} (mínimo ${MIN_COMPONENT_FILES})`)
  assert.ok(files.includes(AI_REVIEW) && files.includes(FREE_LAB_APP) && files.includes(LAUDO_UPLOADER), 'arquivos-âncora fora da varredura')
  // AC20 (a), (b): mínimo por pasta, âncoras e nada de src/app/api/.
  for (const dir of SCOPE_DIRS) {
    const found = files.filter((file) => file.startsWith(`${dir}/`) && READ_EXTENSIONS.test(file)).length
    assert.ok(found >= MIN_SCOPE_FILES[dir], `varredura achou só ${found} arquivos .ts/.tsx em ${dir} (mínimo ${MIN_SCOPE_FILES[dir]})`)
  }
  assert.deepEqual(SCOPE_ANCHORS.filter((anchor) => !files.includes(anchor)), [], 'arquivos-âncora do AC20 fora da varredura')
  assert.deepEqual(files.filter((file) => file.startsWith(SCOPE_EXCLUDED)), [], `${SCOPE_EXCLUDED} dentro da varredura`)
  assert.deepEqual(files, [...files].sort(), 'lista fora de ordem')
  const problems = scanTree(files, read)
  assert.deepEqual(problems, [], `motivo do erro exposto:\n${problems.join('\n')}`)
})

// ---------------------------------------------------------------------------
// AC20 (d): plantio (a varredura lê cada arquivo, inclusive o último, hooks e app)
// ---------------------------------------------------------------------------

const HOOK_SOURCE = "'use client'\nimport { useState } from 'react'\nexport function useX() {\n  const [m, setM] = useState('')\n  async function run(f: () => Promise<void>) {\n    try { await f() } catch (e) { setM(e instanceof Error ? e.message : 'x') }\n  }\n  return { m, run }\n}\n"
const boundary = (body: string) => `'use client'\nimport { Component, type ReactNode } from 'react'\nexport class Fronteira extends Component<{ children: ReactNode }, { msg: string }> {\n  state = { msg: '' }\n${body}\n  render() { return this.state.msg ? <p>{this.state.msg}</p> : this.props.children }\n}\n`

test('REL-FIX-027 AC20 (d): código plantado no último arquivo, em src/hooks e em src/app é acusado', () => {
  const files = scopeFiles()
  const last = files[files.length - 1]
  const cases: Array<[string, string, string]> = [
    ['(i) último arquivo da lista', last, HOOK_SOURCE],
    ['(ii) hook em src/hooks', 'src/hooks/useFormErrorFeedback.ts', HOOK_SOURCE],
    ['(iii) error.tsx do Next', NEXT_ERROR, mutate(read(NEXT_ERROR), 'Ref: {error.digest}', 'Ref: {error.message}')],
  ]
  for (const [label, target, planted] of cases) {
    assert.ok(files.includes(target), `${label}: ${target} fora da varredura`)
    const problems = scanTree(files, (file) => (file === target ? planted : read(file)))
    assert.ok(problems.some((problem) => problem.startsWith(`${target}:`)), `${label}: plantio em ${target} não acusado`)
  }
})

test('REL-FIX-027 AC20 (d) (iv): arquivo .jsx no alcance reprova sem ser lido', () => {
  const fake = 'src/components/x/Falso.jsx'
  const problems = scanTree([...scopeFiles(), fake], read)
  assert.equal(problems.length, 1, problems.join('\n'))
  assert.ok(problems[0].startsWith(`${fake}: extensão de código não vigiada`), problems[0])
})

test('REL-FIX-027 AC8 (U4): RegistroPesoError é classe exportada de peso-controller.ts que estende Error', () => {
  const sf = parse(PESO_CONTROLLER, read(PESO_CONTROLLER))
  const declaration = sf.statements.find(
    (statement): statement is ts.ClassDeclaration => ts.isClassDeclaration(statement) && statement.name?.text === 'RegistroPesoError',
  )
  assert.ok(declaration, 'class RegistroPesoError não encontrada em peso-controller.ts')
  assert.ok(declaration.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword), 'RegistroPesoError não é exportada')
  assert.equal(declaration.heritageClauses?.map(flat).join(','), 'extendsError')
})

// ---------------------------------------------------------------------------
// AC11: burlas aplicadas em memória sobre o fonte real caem; formas legítimas passam
// ---------------------------------------------------------------------------

const PHOTO_ANCHOR = 'setError(photoErrorMessage(reason))'
const PHOTO_IMPORT = "import { photoErrorMessage } from '@/lib/lab/local-extraction/photo-intake'"
const EXTRACT_ANCHOR = "      setDraft(extracted)\n      setPhase('review')"
const UPLOADER_ANCHOR = 'setErrorMsg(err instanceof LaudoUserError ? err.message : GENERIC_UPLOAD_ERROR)'

function evasions(): Array<[string, string, string]> {
  const ler = read(LOCAL_REVIEW)
  const lu = read(LAUDO_UPLOADER)
  const app = read(FREE_LAB_APP)
  const list = read('src/components/ferramentas/lab-free/FreePatientList.tsx')
  const photo = (to: string) => mutate(ler, PHOTO_ANCHOR, to)
  const withImport = (source: string, line: string) => mutate(source, PHOTO_IMPORT, `${line}\n${PHOTO_IMPORT}`)
  const inExtract = (code: string) => mutate(ler, EXTRACT_ANCHOR, `${EXTRACT_ANCHOR}\n      ${code}`)
  const err = read(NEXT_ERROR)
  const gerr = read(NEXT_GLOBAL_ERROR)
  return [
    ['String(x)', LOCAL_REVIEW, photo('setError(String(reason))')],
    ['template com ${x}', LOCAL_REVIEW, photo('setError(`${reason}`)')],
    ["'' + x", LOCAL_REVIEW, photo("setError('' + reason)")],
    ['x.toString()', LOCAL_REVIEW, photo('setError(String(reason.toString()))')],
    ['(x as Error).message', LOCAL_REVIEW, photo('setError((reason as Error).message)')],
    ['(x as unknown as Error).message', LOCAL_REVIEW, photo('setError((reason as unknown as Error).message)')],
    ['(x as Error)!.message', LOCAL_REVIEW, photo('setError((reason as Error)!.message)')],
    ['const { message: m } = x as Error', LOCAL_REVIEW, photo('const { message: m } = reason as Error; setError(m)')],
    ['(x as Error)?.message', LOCAL_REVIEW, photo("setError((reason as Error)?.message ?? '')")],
    ['x.cause', LOCAL_REVIEW, photo('setError(String((reason as Error).cause))')],
    ['x.stack', LOCAL_REVIEW, photo("setError((reason as Error).stack ?? '')")],
    ["x['message']", LOCAL_REVIEW, photo("setError((reason as Record<string, string>)['message'])")],
    ["x['mes' + 'sage']", LOCAL_REVIEW, photo("setError((reason as Record<string, string>)['mes' + 'sage'])")],
    ['JSON.stringify(x)', LOCAL_REVIEW, photo('setError(JSON.stringify(reason))')],
    ["[x].join('')", LOCAL_REVIEW, photo("setError([reason].join(''))")],
    ["Reflect.get(x, 'message')", LOCAL_REVIEW, photo("setError(String(Reflect.get(reason as object, 'message')))")],
    ['const y = x; String(y)', LOCAL_REVIEW, photo('const y = reason; setError(String(y))')],
    ['const [y] = [x]', LOCAL_REVIEW, photo('const [y] = [reason]; setError(String(y))')],
    ['const h = { x }; String(h.x)', LOCAL_REVIEW, photo('const h = { reason }; setError(String(h.reason))')],
    ['auxiliar local describe(x)', LOCAL_REVIEW, photo('const describe = (e: unknown) => (e as Error).message; setError(describe(reason))')],
    ['auxiliar importado de @/lib com nome fora da lista', LOCAL_REVIEW,
      withImport(photo('setError(describeError(reason))'), "import { describeError } from '@/lib/errors'")],
    ['sombra local de photoErrorMessage', LOCAL_REVIEW, photo('const photoErrorMessage = (r: unknown) => String(r); setError(photoErrorMessage(reason))')],
    ['photoErrorMessage de outro módulo, original renomeado', LOCAL_REVIEW,
      mutate(ler, PHOTO_IMPORT, "import { photoErrorMessage as originalPhoto } from '@/lib/lab/local-extraction/photo-intake'\nimport { photoErrorMessage } from '@/lib/lab/outro'")],
    ['photoErrorMessage importado com alias', LOCAL_REVIEW,
      mutate(photo('setError(foto(reason))'), PHOTO_IMPORT, "import { photoErrorMessage as foto } from '@/lib/lab/local-extraction/photo-intake'")],
    ['nome da lista como alias de outra exportação do módulo certo', LOCAL_REVIEW,
      mutate(ler, PHOTO_IMPORT, "import { describeError as photoErrorMessage } from '@/lib/lab/local-extraction/photo-intake'")],
    ['sombra de photoErrorMessage declarada antes do import', LOCAL_REVIEW,
      mutate(ler, PHOTO_IMPORT, `const photoErrorMessage = (r: unknown) => String(r)\n${PHOTO_IMPORT}`)],
    ["x?.name === 'AbortError' (encadeamento opcional)", LOCAL_REVIEW, photo("if (reason?.name === 'AbortError') setError('a')\n        setError(photoErrorMessage(reason))")],
    ['x à direita de instanceof', LOCAL_REVIEW, photo("if (Object instanceof reason) setError('a')\n        setError(photoErrorMessage(reason))")],
    ['localSaveFailureMessage de outro módulo de @/lib', LOCAL_REVIEW,
      mutate(ler, "} from '@/lib/lab/local-extraction/local-review'", "} from '@/lib/lab/local-extraction/local-review-copia'")],
    ['RegistroPesoError importada de outro módulo de @/lib', LOCAL_REVIEW,
      withImport(photo("setError(reason instanceof RegistroPesoError ? reason.message : 'x')"), "import { RegistroPesoError } from '@/lib/peso-outro'")],
    ['RegistroPesoError com alias no import', LOCAL_REVIEW,
      withImport(photo("setError(reason instanceof RegistroPesoError ? reason.message : 'x')"), "import { OutraClasse as RegistroPesoError } from '@/lib/peso-controller'")],
    ['RegistroPesoError com declaração local homônima', LOCAL_REVIEW,
      withImport(photo("class RegistroPesoError extends Error {}; setError(reason instanceof RegistroPesoError ? reason.message : 'x')"), "import { RegistroPesoError } from '@/lib/peso-controller'")],
    ['console.error(x)', LOCAL_REVIEW, photo('console.error(reason); setError(photoErrorMessage(reason))')],
    ["console.error('t', x)", LOCAL_REVIEW, photo("console.error('t', reason); setError(photoErrorMessage(reason))")],
    ['console.error({ erro: x })', LOCAL_REVIEW, photo('console.error({ erro: reason }); setError(photoErrorMessage(reason))')],
    ['console.error((x as Error).name)', LOCAL_REVIEW, photo('console.error((reason as Error).name); setError(photoErrorMessage(reason))')],
    ['console.error(x instanceof Error ? x.name : "") fora de objeto', LOCAL_REVIEW,
      photo("console.error(reason instanceof Error ? reason.name : ''); setError(photoErrorMessage(reason))")],
    ['console.error com alias de x', LOCAL_REVIEW, photo("const cópia = reason; console.error('t', { type: cópia }); setError(photoErrorMessage(reason))")],
    ["setError(x instanceof Error ? x.name : '')", LOCAL_REVIEW, photo("setError(reason instanceof Error ? reason.name : '')")],
    ['const show = setError; show(String(x)) (Q17)', LOCAL_REVIEW, photo('const show = setError; show(String(reason))')],
    ['setError(x as string)', LOCAL_REVIEW, photo('setError(reason as string)')],
    ['throw new Error(String(x))', LOCAL_REVIEW, photo('throw new Error(String(reason))')],
    ["x instanceof TypeError ? x.message : '…'", LOCAL_REVIEW, photo("setError(reason instanceof TypeError ? reason.message : 'x')")],
    ["x instanceof DOMException ? x.message : '…'", LOCAL_REVIEW, photo("setError(reason instanceof DOMException ? reason.message : 'x')")],
    ["x instanceof Error ? x.message : '…'", LOCAL_REVIEW, photo("setError(reason instanceof Error ? reason.message : 'x')")],
    ['Shadow não declarado', LOCAL_REVIEW, photo("setError(reason instanceof Shadow ? reason.message : 'x')")],
    ['Shadow importado de ./shadow', LOCAL_REVIEW,
      withImport(photo("setError(reason instanceof Shadow ? reason.message : 'x')"), "import { Shadow } from './shadow'")],
    ['(x instanceof C ? x.message : …) com parênteses em x', LOCAL_REVIEW,
      withImport(photo("setError(reason instanceof RegistroPesoError ? (reason).message : 'x')"), "import { RegistroPesoError } from '@/lib/peso-controller'")],
    ['photoErrorMessage((x))', LOCAL_REVIEW, photo('setError(photoErrorMessage((reason)))')],
    ['catch ({ message })', LOCAL_REVIEW, mutate(ler, '} catch (reason) {\n      if (photoImage)', '} catch ({ message }) {\n      const reason = message\n      if (photoImage)')],
    ['.catch((cause) => setError(String(cause))) (B6/Q19b)', LOCAL_REVIEW,
      inExtract('void Promise.resolve().catch((cause) => setError(String(cause)))')],
    ['.catch((cause: unknown) => { throw new Error(String(cause)) }) (B7)', LOCAL_REVIEW,
      inExtract('void Promise.resolve().catch((cause: unknown) => { throw new Error(String(cause)) })')],
    ['.catch(({ message }) => …)', LOCAL_REVIEW, inExtract('void Promise.resolve().catch(({ message }) => setError(message))')],
    ['.catch((a, b) => …)', LOCAL_REVIEW, inExtract('void Promise.resolve().catch((a: unknown, b: unknown) => setError(String(b ?? a)))')],
    ['.then(undefined, (r) => setError(String(r)))', LOCAL_REVIEW, inExtract('void Promise.resolve().then(undefined, (r) => setError(String(r)))')],
    ['.then(...args)', LOCAL_REVIEW, inExtract('void Promise.resolve().then(...handlers)')],
    ['.catch(setError)', LOCAL_REVIEW, inExtract('void Promise.resolve().catch(setError)')],
    ['.catch(String).then(setError)', LOCAL_REVIEW, inExtract("void Promise.reject(new Error('x')).catch(String).then(setError)")],
    ["['catch']((c) => …)", LOCAL_REVIEW, inExtract("void Promise.resolve()['catch']((c: unknown) => setError(String(c)))")],
    ["['then'](…)", LOCAL_REVIEW, inExtract("void Promise.resolve()['then']((v) => v)")],
    ['chave não literal', LOCAL_REVIEW, inExtract('void (Promise.resolve() as unknown as Record<string, (f: unknown) => void>)[metodo]((c: unknown) => setError(String(c)))')],
    ['.catch sem chamada direta', LOCAL_REVIEW, inExtract('const pegar = Promise.resolve().catch; void pegar')],
    ['Promise.allSettled(…).then((r) => … .reason …) (Q25)', LOCAL_REVIEW,
      inExtract('void Promise.allSettled([Promise.resolve()]).then((r) => setError(String((r[0] as PromiseRejectedResult).reason)))')],
    ['new LaudoUserError((err as Error).message)', LAUDO_UPLOADER,
      mutate(lu, UPLOADER_ANCHOR, 'setErrorMsg(new LaudoUserError((err as Error).message).message)')],
    ['new LaudoUserError(err.message) com instanceof', LAUDO_UPLOADER,
      mutate(lu, UPLOADER_ANCHOR, "setErrorMsg(err instanceof Error ? new LaudoUserError(err.message).message : '')")],
    ['LaudoUserError deixa de estender Error', LAUDO_UPLOADER,
      mutate(lu, 'class LaudoUserError extends Error {', 'class LaudoUserError extends Object {\n  message = \'\'')],
    ['LaudoUserError em outro arquivo', LOCAL_REVIEW,
      photo("class LaudoUserError extends Error {}; setError(reason instanceof LaudoUserError ? reason.message : 'x')")],
    ['console.error do upload com err inteiro', LAUDO_UPLOADER,
      mutate(lu, "type: err instanceof Error ? err.name : 'UnknownError',", "type: err instanceof Error ? err.name : 'UnknownError', err,")],
    ['storageErrorCopy devolve String(error)', FREE_LAB_APP,
      mutate(app, "  return 'O armazenamento local não está disponível.", "  if (error) return String(error)\n  return 'O armazenamento local não está disponível.")],
    ['handleStorageFailure renomeado (tratador some da vigilância)', FREE_LAB_APP,
      mutate(mutate(app, 'const handleStorageFailure = useCallback(', 'const handleStorageFailureX = useCallback('), 'onStorageError={handleStorageFailure}', 'onStorageError={handleStorageFailureX}')],
    ['onStorageError com tratador inline', FREE_LAB_APP,
      mutate(app, 'onStorageError={handleStorageFailure}', 'onStorageError={(e) => setStorageError(String(e))}')],
    ['onStorageError repassado a outra coisa em lab-free', 'src/components/ferramentas/lab-free/FreeDashboard.tsx',
      mutate(read('src/components/ferramentas/lab-free/FreeDashboard.tsx'), 'onStorageError={onStorageError}', 'onStorageError={(e: unknown) => console.error(e)}')],
    ['onStorageError declarado fora de lab-free', 'src/components/lab/Outro.tsx', list],
    ['error.code comparado com variável', 'src/components/ferramentas/lab-free/FreePatientList.tsx',
      mutate(list, 'onStorageError(error)', "const codigo = 'X'; if (error.code === codigo) onStorageError(error)")],
    // Iteração 2 (AC23), letra a letra da decisão do @po.
    ['hook em src/hooks com e.message (TEST-RF27-01)', 'src/hooks/useErroX.ts', HOOK_SOURCE],
    ['getDerivedStateFromError com error.message', 'src/components/ui/Fronteira.tsx', boundary('  static getDerivedStateFromError(error: unknown) { return { msg: (error as Error).message } }')],
    ['componentDidCatch com console.error(error)', 'src/components/ui/Fronteira.tsx', boundary('  componentDidCatch(error: unknown) { console.error(error) }')],
    ['getDerivedStateFromError como propriedade', 'src/components/ui/Fronteira.tsx', boundary('  static getDerivedStateFromError = (error: unknown) => ({ msg: String(error) })')],
    ['getDerivedStateFromError desestruturado', 'src/components/ui/Fronteira.tsx', boundary('  static getDerivedStateFromError({ message }: Error) { return { msg: message } }')],
    ['FallbackComponent de react-error-boundary', 'src/components/ui/Queda.tsx', "import { ErrorBoundary } from 'react-error-boundary'\nexport function Q({ children }: { children: React.ReactNode }) { return <ErrorBoundary FallbackComponent={({ error }) => <p>{error.message}</p>}>{children}</ErrorBoundary> }\n"],
    ['error.tsx mostra error.message', NEXT_ERROR, mutate(err, 'Ref: {error.digest}', 'Ref: {error.message}')],
    ['error.tsx loga o objeto do erro', NEXT_ERROR, mutate(err, 'type: error.name,', 'type: error.name, error,')],
    ['global-error.tsx com String(error)', NEXT_GLOBAL_ERROR, mutate(gerr, 'Ref: {error.digest}', 'Ref: {String(error)}')],
    ['error.tsx sem desestruturar (props.error)', NEXT_ERROR, mutate(mutate(err, 'export default function GlobalError({\n  error,\n  reset,\n}: {', 'export default function GlobalError(props: {'), '}) {\n  useEffect', '}) {\n  const { error, reset } = props\n  useEffect')],
    ['error.tsx com ...resto', NEXT_ERROR, mutate(err, '  error,\n  reset,\n}: {', '  error,\n  ...resto\n}: {')],
    ['error.tsx com error.name fora de console', NEXT_ERROR, mutate(err, 'Ref: {error.digest}', 'Ref: {error.name}')],
    ["error.tsx com [error].join('')", NEXT_ERROR, mutate(err, 'Ref: {error.digest}', "Ref: {[error].join('')}")],
    ['error.tsx com useEffect e [String(error)]', NEXT_ERROR, mutate(err, '}, [error])', '}, [String(error)])')],
    ['x.digest fora de fronteira do Next', LOCAL_REVIEW, photo('setError(String(reason.digest))')],
    ['x.name em console sem instanceof fora de fronteira', LOCAL_REVIEW, photo("console.error('t', { type: reason.name }); setError(photoErrorMessage(reason))")],
    ['useEffect com [x] fora de fronteira', LOCAL_REVIEW, photo('useEffect(() => undefined, [reason]); setError(photoErrorMessage(reason))')],
    ["setError(x.name + ' ') (Q-G02)", LOCAL_REVIEW, photo("setError(reason.name + ' ')")],
    ['storageErrorCopy declarada em outro arquivo (Q-G07)', LOCAL_REVIEW, photo('function storageErrorCopy(e: unknown) { return String(e) }\n        setError(storageErrorCopy(reason))')],
    ['closure dentro do catch (Q-G16)', LOCAL_REVIEW, photo('setTimeout(() => setError(String(reason)))')],
    ['arguments[0] em .catch(function () {})', LOCAL_REVIEW, inExtract('void Promise.resolve().catch(function () { setError(String(arguments[0])) })')],
    ['const { catch: pegar } = p', LOCAL_REVIEW, inExtract('const p = Promise.resolve(); const { catch: pegar } = p; void pegar.call(p, (e: unknown) => setError(String(e)))')],
    ['const { then } = p', LOCAL_REVIEW, inExtract('const p = Promise.resolve(); const { then } = p; void then')],
    ['onStorageError por espalhamento de props', FREE_LAB_APP, mutate(app, 'onStorageError={handleStorageFailure}', '{...{ onStorageError: (e: unknown) => setStorageError(String(e)) }}')],
    ['onStorageError por createElement', FREE_LAB_APP, mutate(app, 'onStorageError={handleStorageFailure}', "{...{}}\n          key={String(createElement('i', { onStorageError: (e: unknown) => setStorageError(String(e)) }))}")],
    ['onStorageError abreviado em objeto', FREE_LAB_APP, mutate(app, 'onStorageError={handleStorageFailure}', '{...{ onStorageError }}')],
    ['onStorageError como membro', 'src/components/ferramentas/lab-free/FreePatientList.tsx', mutate(list, 'onStorageError(error)', 'void ({} as { onStorageError?: unknown }).onStorageError')],
    // Reforço contra mutantes vivos do @dev na iteração 2 (P2 a P6).
    ['error.tsx com error?.digest (B1 só acesso direto)', NEXT_ERROR, mutate(err, 'Ref: {error.digest}', 'Ref: {error?.digest}')],
    ['error.tsx com error.name em objeto fora de console', NEXT_ERROR, mutate(err, 'Ref: {error.digest}', 'Ref: {JSON.stringify({ t: error.name })}')],
    ['error.tsx com [error] como 2º argumento de outra chamada', NEXT_ERROR, mutate(err, 'Ref: {error.digest}', 'Ref: {String(Array.of(0, [error]))}')],
    ['getDerivedStateFromError como propriedade sem função literal', 'src/components/ui/Fronteira.tsx', boundary('  static getDerivedStateFromError = Fronteira.mapear\n  static mapear(error: unknown) { return { msg: String(error) } }')],
    ["onStorageError como membro por chave literal", 'src/components/ferramentas/lab-free/FreePatientList.tsx', mutate(list, 'onStorageError(error)', "void ({} as Record<string, unknown>)['onStorageError']")],
  ]
}

test('REL-FIX-027 AC11: cada burla aplicada em memória sobre o fonte real é acusada (40 ou mais)', () => {
  const cases = evasions()
  assert.ok(cases.length >= 40, `só ${cases.length} reescritas`)
  assert.equal(new Set(cases.map(([label]) => label)).size, cases.length, 'nomes repetidos')
  for (const [label, file, source] of cases) {
    const problems = errorUseProblems(file, source)
    assert.ok(problems.length > 0, `${label}: o verificador não acusou nada`)
  }
})

test('REL-FIX-027 AC11: o verificador não reprova o legítimo', () => {
  const ler = read(LOCAL_REVIEW)
  const photo = (to: string) => mutate(ler, PHOTO_ANCHOR, to)
  const withImport = (source: string, line: string) => mutate(source, PHOTO_IMPORT, `${line}\n${PHOTO_IMPORT}`)
  const legit: Array<[string, string, string]> = [
    ['fonte real de LocalExtractionReview.tsx', LOCAL_REVIEW, ler],
    ['fonte real de LaudoUploader.tsx', LAUDO_UPLOADER, read(LAUDO_UPLOADER)],
    ['fonte real de FreeLabApp.tsx', FREE_LAB_APP, read(FREE_LAB_APP)],
    ["x instanceof DOMException && x.name === 'AbortError'", LOCAL_REVIEW,
      photo("setError(reason instanceof DOMException && reason.name === 'AbortError' ? 'a' : photoErrorMessage(reason))")],
    ["'AbortError' === x.name (literal à esquerda)", LOCAL_REVIEW,
      photo("setError('AbortError' === reason.name ? 'a' : photoErrorMessage(reason))")],
    ["console.error('t', { type: x instanceof Error ? x.name : 'UnknownError' })", LOCAL_REVIEW,
      photo("console.error('t', { type: reason instanceof Error ? reason.name : 'UnknownError' }); setError(photoErrorMessage(reason))")],
    ["setError(aiReviewFailureMessage('confirm', x)) com o import certo", LOCAL_REVIEW,
      withImport(photo("setError(aiReviewFailureMessage('confirm', reason))"), "import { aiReviewFailureMessage } from '@/lib/lab/ai-review-failure'")],
    ["x instanceof RegistroPesoError ? x.message : '…' com o import de @/lib/peso-controller", LOCAL_REVIEW,
      withImport(photo("setError(reason instanceof RegistroPesoError ? reason.message : 'x')"), "import { RegistroPesoError } from '@/lib/peso-controller'")],
    // Iteração 2 (AC23), letra a letra da decisão do @po.
    ['fonte real de error.tsx', 'src/app/error.tsx', read('src/app/error.tsx')],
    ['fonte real de global-error.tsx', 'src/app/global-error.tsx', read('src/app/global-error.tsx')],
    ['getDerivedStateFromError sem usar o erro', 'src/components/ui/Fronteira.tsx', boundary('  static getDerivedStateFromError() { return { msg: "Algo deu errado." } }')],
    ['componentDidCatch logando só o tipo', 'src/components/ui/Fronteira.tsx', boundary("  componentDidCatch(error: unknown) { console.error('t', { type: error instanceof Error ? error.name : 'UnknownError' }) }")],
  ]
  for (const [label, file, source] of legit) {
    assert.deepEqual(errorUseProblems(file, source), [], label)
  }
})

test('REL-FIX-027 AC8: a mensagem de falha diz o arquivo, a linha e o conserto', () => {
  const source = mutate(read(LOCAL_REVIEW), PHOTO_ANCHOR, 'setError(String(reason))')
  const line = source.split('\n').findIndex((text) => text.includes('setError(String(reason))')) + 1
  const problems = errorUseProblems(LOCAL_REVIEW, source)
  assert.equal(problems.length, 1, problems.join('\n'))
  assert.ok(problems[0].startsWith(`${LOCAL_REVIEW}:${line}: uso não permitido de reason`), problems[0])
  assert.ok(problems[0].includes(FIX_HINT), problems[0])
})

test('REL-FIX-027 AC8 (iii): sem os tratadores de FreeLabApp.tsx o verificador falha (não passa vazio)', () => {
  const app = read(FREE_LAB_APP)
  const withoutCopy = mutate(app, 'function storageErrorCopy(error: unknown) {', 'function storageErrorCopyX(error: unknown) {')
  assert.ok(errorUseProblems(FREE_LAB_APP, withoutCopy).some((problem) => problem.includes('storageErrorCopy não encontrado')))
  const withoutHandler = mutate(app, 'const handleStorageFailure = useCallback(', 'const handleStorageFailureX = useCallback(')
  assert.ok(errorUseProblems(FREE_LAB_APP, withoutHandler).some((problem) => problem.includes('handleStorageFailure não encontrado')))
})

// ---------------------------------------------------------------------------
// AC6, AC19: AiResultReview.tsx usa as funções do módulo testado
// ---------------------------------------------------------------------------

const ACTION_OF: Readonly<Record<string, 'confirm' | 'reject'>> = { confirmReview: 'confirm', rejectReading: 'reject' }
const AI_REVIEW_NAMES = ['aiReviewFailureMessage', 'aiReviewResponseMessage', 'AiReviewResponseError']
const OLD_FALLBACKS = ['Não foi possível confirmar a revisão. Tente novamente.', 'Não foi possível descartar a leitura. Tente novamente.']

function insideOf(node: ts.Node, ancestor: ts.Node) {
  for (let current: ts.Node | undefined = node.parent; current; current = current.parent) {
    if (current === ancestor) return true
  }
  return false
}

function callsNamed(root: ts.Node, name: string) {
  return descendants(root).filter(
    (node): node is ts.CallExpression => ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === name,
  )
}

function isErrorAlert(node: ts.Node): node is ts.JsxExpression {
  return ts.isJsxExpression(node) && !!node.expression && ts.isBinaryExpression(node.expression)
    && node.expression.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken
    && ts.isIdentifier(node.expression.left) && node.expression.left.text === 'error'
}

function jsxOpening(node: ts.Node) {
  if (ts.isJsxElement(node)) return node.openingElement
  if (ts.isJsxSelfClosingElement(node)) return node
  return null
}

function jsxAttribute(node: ts.JsxOpeningElement | ts.JsxSelfClosingElement, name: string) {
  return node.attributes.properties.find(
    (property): property is ts.JsxAttribute => ts.isJsxAttribute(property) && ts.isIdentifier(property.name) && property.name.text === name,
  )
}

function buttonsWithText(root: ts.Node, text: string) {
  return descendants(root).filter(
    (node): node is ts.JsxElement => ts.isJsxElement(node) && node.openingElement.tagName.getText() === 'button' && node.getText().includes(text),
  )
}

function aiReviewProblems(source: string): string[] {
  const sf = parse(AI_REVIEW, source)
  const nodes = descendants(sf)
  const problems: string[] = []
  const fail = (why: string) => problems.push(`${AI_REVIEW}: ${why}`)

  const functions = new Map<string, ts.FunctionDeclaration>()
  for (const node of nodes) {
    if (ts.isFunctionDeclaration(node) && node.name && Object.hasOwn(ACTION_OF, node.name.text)) {
      if (functions.has(node.name.text)) fail(`${node.name.text} declarada duas vezes`)
      functions.set(node.name.text, node)
    }
  }
  for (const name of Object.keys(ACTION_OF)) if (!functions.has(name)) fail(`${name} não encontrada`)

  // (a) exatamente duas chamadas a fetch, uma em cada função; nenhuma outra referência a fetch.
  const fetchRefs = nodes.filter((node) => ts.isIdentifier(node) && node.text === 'fetch'
    && !(ts.isPropertyAccessExpression(node.parent) && node.parent.name === node))
  const fetchCalls = nodes.filter((node): node is ts.CallExpression => ts.isCallExpression(node)
    && ((ts.isIdentifier(node.expression) && node.expression.text === 'fetch')
      || (ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === 'fetch')))
  if (fetchRefs.length !== 2 || fetchCalls.length !== 2) fail(`(a) esperadas 2 chamadas a fetch, achadas ${fetchCalls.length} (${fetchRefs.length} referências)`)

  for (const [name, fn] of functions) {
    const action = ACTION_OF[name]
    const inside = descendants(fn)
    if (fetchCalls.filter((call) => insideOf(call, fn)).length !== 1) fail(`(a) ${name} sem exatamente uma chamada a fetch`)

    // (b) uma new AiReviewResponseError(aiReviewResponseMessage(ação, body)) por função.
    const news = inside.filter((node): node is ts.NewExpression =>
      ts.isNewExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'AiReviewResponseError')
    if (news.length !== 1) fail(`(b) ${name}: esperada 1 new AiReviewResponseError(, achadas ${news.length}`)
    else if ((news[0].arguments ?? []).map(flat).join(',') !== `aiReviewResponseMessage('${action}',body)`) {
      fail(`(b) ${name}: argumento de new AiReviewResponseError( diferente de aiReviewResponseMessage('${action}', body)`)
    }

    const tries = inside.filter((node): node is ts.TryStatement => ts.isTryStatement(node))
    if (tries.length !== 1) {
      fail(`${name}: esperado 1 try, achados ${tries.length}`)
      continue
    }
    const [attempt] = tries
    const handler = attempt.catchClause
    if (!handler || !attempt.finallyBlock) {
      fail(`${name}: catch ou finally não encontrado`)
      continue
    }
    // D9: o callback de sucesso fica dentro do try.
    const callback = name === 'confirmReview' ? 'onConfirmed' : 'onRejected'
    const callbackCalls = callsNamed(fn, callback)
    if (callbackCalls.length !== 1 || !insideOf(callbackCalls[0], attempt.tryBlock)) fail(`(b) ${name}: ${callback}( fora do try ou repetido`)

    // (c) um só setError( no catch, com o argumento exato; reason só aparece ali.
    const declaration = handler.variableDeclaration
    if (!declaration || !ts.isIdentifier(declaration.name) || declaration.name.text !== 'reason') {
      fail(`(c) ${name}: catch sem a variável reason`)
    } else {
      const setErrors = callsNamed(handler.block, 'setError')
      if (setErrors.length !== 1) fail(`(c) ${name}: esperado 1 setError( no catch, achados ${setErrors.length}`)
      else if (setErrors[0].arguments.map(flat).join(',') !== `aiReviewFailureMessage('${action}',reason)`) {
        fail(`(c) ${name}: setError( do catch sem aiReviewFailureMessage('${action}', reason)`)
      }
      const reasonRefs = descendants(handler.block).filter((node) => ts.isIdentifier(node) && node.text === 'reason')
      const onlyInCall = reasonRefs.length === 1 && setErrors.length === 1 && reasonRefs[0].parent === setErrors[0].arguments[0]
        && ts.isCallExpression(reasonRefs[0].parent) && flat(reasonRefs[0].parent.expression) === 'aiReviewFailureMessage'
      if (!onlyInCall) fail(`(c) ${name}: reason usado fora de aiReviewFailureMessage (${reasonRefs.length} referências)`)
    }

    // (f) o catch volta a fase e não zera valores; o finally libera o envio.
    const handlerCalls = descendants(handler.block).filter((node): node is ts.CallExpression => ts.isCallExpression(node))
    if (!handlerCalls.some((call) => flat(call) === "setPhase('review')")) fail(`(f) ${name}: catch sem setPhase('review')`)
    for (const forbidden of ['setConfirmed', 'setItems', 'setMetadata', 'setAttempted']) {
      if (callsNamed(handler.block, forbidden).length > 0) fail(`(f) ${name}: catch chama ${forbidden}`)
    }
    if (!descendants(attempt.finallyBlock).some((node) => ts.isBinaryExpression(node) && flat(node) === 'inFlightRef.current=false')) {
      fail(`(f) ${name}: finally sem inFlightRef.current = false`)
    }
  }

  // (a) nenhuma outra função chama fetch: conferido pela contagem total = 2 e uma em cada.
  // (b) nenhuma new de construtor global de erro.
  for (const node of nodes) {
    if (ts.isNewExpression(node) && ts.isIdentifier(node.expression) && GLOBAL_ERROR_CONSTRUCTORS.has(node.expression.text)) {
      fail(`(b) new ${node.expression.text}( no componente`)
    }
  }
  const responseErrors = nodes.filter((node) => ts.isNewExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'AiReviewResponseError')
  if (responseErrors.length !== 2) fail(`(b) esperadas 2 new AiReviewResponseError( no arquivo, achadas ${responseErrors.length}`)

  // (d) nenhum acesso a message no arquivo.
  for (const node of nodes) {
    const readsMessage = ((ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) && accessedName(node) === 'message')
      || (ts.isBindingElement(node) && (() => {
        const key = node.propertyName ?? node.name
        return (ts.isIdentifier(key) || ts.isStringLiteralLike(key)) && key.text === 'message'
      })())
    if (readsMessage) fail(`(d) acesso a message na linha ${lineOf(node)}`)
  }

  // (e) imports exatos, sem alias, sem sombra e sem outra origem.
  const bindings = collectBindings(sf)
  for (const name of AI_REVIEW_NAMES) {
    const list = bindings.get(name) ?? []
    const ok = list.length === 1 && list[0].kind === 'import' && list[0].spec === AI_REVIEW_SPEC && list[0].imported === name
    if (!ok) fail(`(e) ${name} não importado só de ${AI_REVIEW_SPEC} com o mesmo nome`)
  }
  for (const node of nodes) {
    if (ts.isImportSpecifier(node) && AI_REVIEW_NAMES.includes((node.propertyName ?? node.name).text)) {
      const declarationNode = node.parent.parent.parent
      if (!ts.isStringLiteral(declarationNode.moduleSpecifier) || declarationNode.moduleSpecifier.text !== AI_REVIEW_SPEC || node.propertyName) {
        fail(`(e) ${(node.propertyName ?? node.name).text} importado com alias ou de outro módulo`)
      }
    }
  }

  // (g) e AC19: dois alertas, um em cada ramo de items.length === 0 ? … : …
  const alerts = nodes.filter(isErrorAlert)
  if (alerts.length !== 2) fail(`(g) esperados 2 alertas {error && (, achados ${alerts.length}`)
  for (const alert of alerts) {
    const text = alert.getText()
    if (descendants(alert).some((node) => ts.isIdentifier(node) && node.text === 'phase')) fail(`(g) alerta da linha ${lineOf(alert)} depende de phase`)
    if (!text.includes('role="alert"') || !descendants(alert).some((node) => ts.isJsxExpression(node) && node !== alert && flat(node) === '{error}')) {
      fail(`(g) alerta da linha ${lineOf(alert)} sem role="alert" ou sem {error}`)
    }
  }
  if (alerts.length === 2 && flat(alerts[0]) !== flat(alerts[1])) fail('(g) os dois alertas têm marcação diferente')
  const branches = nodes.filter((node): node is ts.ConditionalExpression =>
    ts.isConditionalExpression(node) && flat(node.condition) === 'items.length===0')
  if (branches.length !== 1) fail(`(g) condicional items.length === 0 não encontrado (${branches.length})`)
  else {
    const [branch] = branches
    const empty = alerts.filter((alert) => insideOf(alert, branch.whenTrue))
    const filled = alerts.filter((alert) => insideOf(alert, branch.whenFalse))
    if (empty.length !== 1 || filled.length !== 1) fail('(g) AC19: falta um alerta em um dos ramos de items.length === 0')
    const emptyText = branch.whenTrue.getText()
    const notice = emptyText.indexOf('A IA não encontrou valores numéricos neste laudo.')
    if (empty.length === 1 && (notice < 0 || empty[0].getStart() - branch.whenTrue.getStart() < notice)) {
      fail('(g) AC19: o alerta do ramo sem valores não vem depois do aviso "A IA não encontrou valores"')
    }
    const filledText = branch.whenFalse.getText()
    const checkbox = filledText.indexOf('Conferi os valores e as unidades')
    const confirmButton = filledText.indexOf('Confirmar revisão e incluir na evolução')
    const alertAt = filled.length === 1 ? filled[0].getStart() - branch.whenFalse.getStart() : -1
    if (!(checkbox >= 0 && alertAt > checkbox && confirmButton > alertAt)) fail('(g) o alerta do ramo com valores saiu de entre a caixa de conferência e o botão de confirmar')
  }
  for (const label of ['Confirmar revisão e incluir na evolução', 'Rejeitar leitura da IA']) {
    const buttons = buttonsWithText(sf, label)
    if (buttons.length !== 1) {
      fail(`(g) botão "${label}" não encontrado`)
      continue
    }
    const opening = jsxOpening(buttons[0])
    const disabled = opening ? jsxAttribute(opening, 'disabled') : undefined
    if (!disabled) fail(`(g) botão "${label}" sem disabled`)
    else if (descendants(disabled).some((node) => ts.isIdentifier(node) && node.text === 'error')) fail(`(g) disabled do botão "${label}" depende de error`)
  }

  // (h) sem allSettled, sem .then(, e só as duas .catch(() => null) de response.json().
  const catches: ts.CallExpression[] = []
  for (const node of nodes) {
    if ((ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node))) {
      const member = accessedName(node)
      if (member === 'allSettled') fail('(h) Promise.allSettled')
      if (member === 'then') fail('(h) .then(')
      if (member === null && ts.isElementAccessExpression(node)) fail(`(h) chave computada na linha ${lineOf(node)}`)
      if (member === 'catch') {
        if (ts.isCallExpression(node.parent) && node.parent.expression === node) catches.push(node.parent)
        else fail('(h) .catch sem chamada direta')
      }
    }
  }
  const legitCatch = (call: ts.CallExpression) => {
    const receiver = (call.expression as ts.PropertyAccessExpression).expression
    const [handler] = call.arguments
    return ts.isPropertyAccessExpression(call.expression) && flat(receiver) === 'response.json()'
      && call.arguments.length === 1 && ts.isArrowFunction(handler) && handler.parameters.length === 0
      && handler.body.kind === ts.SyntaxKind.NullKeyword
  }
  if (catches.length !== 2 || !catches.every(legitCatch)) fail('(h) as únicas .catch( devem ser response.json().catch(() => null), duas')

  // (i) os textos de reserva antigos saíram do componente.
  for (const fallback of OLD_FALLBACKS) if (source.includes(fallback)) fail(`(i) texto de reserva ainda no componente: ${fallback}`)

  return problems
}

test('REL-FIX-027 AC6/AC19: AiResultReview.tsx usa as funções do módulo testado e mostra o alerta nos dois ramos', () => {
  const source = read(AI_REVIEW)
  assert.deepEqual(aiReviewProblems(source), [])
  // A regra geral também vale para o componente.
  assert.deepEqual(errorUseProblems(AI_REVIEW, source), [])
})

test('REL-FIX-027 AC6/AC17: mutações do componente derrubam o verificador', () => {
  const source = read(AI_REVIEW)
  const confirmCatch = "setError(aiReviewFailureMessage('confirm', reason))"
  const rejectCatch = "setError(aiReviewFailureMessage('reject', reason))"
  const confirmThrow = "throw new AiReviewResponseError(aiReviewResponseMessage('confirm', body))"
  const REJECT_FETCH_END = "headers: { Accept: 'application/json' },\n      })"
  const emptyAlertStart = 'Use a extração gratuita ou o lançamento manual.\n          </p>\n          {error && ('
  const mutations: Array<[string, string, boolean]> = [
    ['M1 confirmar volta a reason.message', mutate(source, confirmCatch,
      "setError(reason instanceof Error ? reason.message : 'Não foi possível confirmar a revisão. Tente novamente.')"), true],
    ['M1 descartar volta a reason.message', mutate(source, rejectCatch,
      "setError(reason instanceof Error ? reason.message : 'Não foi possível descartar a leitura. Tente novamente.')"), true],
    ['M6 ação trocada no catch', mutate(source, confirmCatch, "setError(aiReviewFailureMessage('reject', reason))"), false],
    ['M6 ação trocada no throw', mutate(source, confirmThrow, "throw new AiReviewResponseError(aiReviewResponseMessage('reject', body))"), false],
    ['volta a new Error(', mutate(source, confirmThrow, "throw new Error(aiReviewResponseMessage('confirm', body))"), false],
    ['M16 segunda setError( com quebra', mutate(source, confirmCatch, `${confirmCatch}\n      setError(\n        String(reason),\n      )`), true],
    ['M17 .catch com cause.message', mutate(source, REJECT_FETCH_END,
      `${REJECT_FETCH_END}.catch((cause) => { throw new AiReviewResponseError(cause.message) })`), true],
    ['M18 .catch com String(cause)', mutate(source, REJECT_FETCH_END,
      `${REJECT_FETCH_END}.catch((cause: unknown) => { throw new AiReviewResponseError(String(cause)) })`), true],
    ['M19 alias de reason', mutate(source, confirmCatch, "const m = reason\n      setError(aiReviewFailureMessage('confirm', String(m)))"), true],
    ['M19 (reason as Error).message', mutate(source, confirmCatch, "setError(aiReviewFailureMessage('confirm', (reason as Error).message))"), true],
    ['M20 reason[mes+sage]', mutate(source, confirmCatch, "setError(aiReviewFailureMessage('confirm', (reason as Record<string, string>)['mes' + 'sage']))"), true],
    ['M21 sombra local', mutate(source, 'const busy = ', 'const aiReviewFailureMessage = (action: string, r: unknown) => String(r)\n  const busy = '), false],
    ['M22 alias no import', mutate(source, '  aiReviewFailureMessage,\n', '  aiReviewFailureMessage as _x,\n')
      .replace("} from '@/lib/lab/ai-review-failure'", "} from '@/lib/lab/ai-review-failure'\nimport { aiReviewFailureMessage } from '@/lib/lab/outro'"), true],
    ['M23 Promise.allSettled', mutate(source, confirmCatch, "void Promise.allSettled([]).then((s) => s)\n      " + confirmCatch), true],
    ['M24 terceira fetch(', mutate(source, 'const busy = ', "const ping = () => fetch('/api/health')\n  const busy = "), false],
    ['M25 setConfirmed(false) no catch', mutate(source, confirmCatch, `setConfirmed(false)\n      ${confirmCatch}`), false],
    ['M25 setItems no catch', mutate(source, rejectCatch, `setItems([])\n      ${rejectCatch}`), false],
    ['M26 sem setPhase(review)', mutate(source, `setPhase('review')\n      ${confirmCatch}`, confirmCatch), false],
    ['M26 sem inFlightRef no finally', source.replace('} finally {\n      inFlightRef.current = false\n    }', '} finally {\n    }'), false],
    ['M27 alerta com phase', mutate(source, emptyAlertStart, emptyAlertStart.replace('{error && (', "{error && phase !== 'saving' && (")), false],
    ['M27 botão disabled com error', mutate(source, 'disabled={disabled || busy}\n        className="flex min-h-11',
      'disabled={disabled || busy || Boolean(error)}\n        className="flex min-h-11'), false],
    ['M37 onConfirmed fora do try', mutate(mutate(source, '      onConfirmed(body.data ?? null)\n', ''),
      '  async function rejectReading() {', '  function afterConfirm(body: { data?: ResultadoIA | null }) { onConfirmed(body.data ?? null) }\n\n  async function rejectReading() {'), false],
    ['M44 sem alerta no ramo sem valores', source.replace(/\n {10}\{error && \([\s\S]*?\n {10}\)\}\n(?= {8}<\/>\n {6}\) : \()/, '\n'), false],
    ['(i) reserva antiga de volta no componente', mutate(source, 'const busy = ', "const antiga = 'Não foi possível confirmar a revisão. Tente novamente.'\n  void antiga\n  const busy = "), false],
    ['(h) .then( no componente', mutate(source, confirmCatch, `void Promise.resolve().then(() => null)\n      ${confirmCatch}`), false],
  ]
  for (const [label, changed, alsoGeneral] of mutations) {
    assert.notEqual(changed, source, `${label}: mutação não aplicada`)
    const problems = aiReviewProblems(changed)
    assert.ok(problems.length > 0, `${label}: o verificador do componente não acusou nada`)
    if (alsoGeneral) assert.ok(errorUseProblems(AI_REVIEW, changed).length > 0, `${label}: o verificador geral não acusou nada`)
  }
})

// ---------------------------------------------------------------------------
// AC7: o módulo novo é puro
// ---------------------------------------------------------------------------

const IMPURE_NAMES = new Set(['console', 'fetch', 'XMLHttpRequest', 'sendBeacon', 'WebSocket', 'require'])

function pureModuleProblems(file: string, source: string): string[] {
  const sf = parse(file, source)
  const problems: string[] = []
  if (file.endsWith('.client.ts')) problems.push(`${file}: módulo termina em .client.ts`)
  for (const statement of sf.statements) {
    if (ts.isExpressionStatement(statement) && ts.isStringLiteral(statement.expression) && statement.expression.text === 'use client') {
      problems.push(`${file}: 'use client'`)
    }
  }
  for (const node of descendants(sf)) {
    if (ts.isImportDeclaration(node) || ts.isImportEqualsDeclaration(node) || (ts.isExportDeclaration(node) && node.moduleSpecifier)) {
      problems.push(`${file}:${lineOf(node)}: import de módulo`)
    }
    if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) problems.push(`${file}:${lineOf(node)}: import()`)
    if (ts.isIdentifier(node) && IMPURE_NAMES.has(node.text)) problems.push(`${file}:${lineOf(node)}: ${node.text}`)
  }
  return problems
}

test('REL-FIX-027 AC7: ai-review-failure.ts é puro (sem use client, import, console, fetch nem rede)', () => {
  const source = read(AI_REVIEW_MODULE)
  assert.deepEqual(pureModuleProblems(AI_REVIEW_MODULE, source), [])
  const exported = parse(AI_REVIEW_MODULE, source).statements
    .filter((statement) => (ts.canHaveModifiers(statement) ? ts.getModifiers(statement) ?? [] : []).some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword))
    .map((statement) => (ts.isVariableStatement(statement) ? statement.declarationList.declarations.map((d) => d.name.getText()).join(',') : (statement as ts.DeclarationStatement).name?.getText()))
  for (const name of ['AiReviewResponseError', 'aiReviewResponseMessage', 'aiReviewFailureMessage']) {
    assert.ok(exported.includes(name), `${name} não exportado`)
  }
  const mutations: Array<[string, string, string]> = [
    ['M36 use client', AI_REVIEW_MODULE, `'use client'\n${source}`],
    ['M36 console.log', AI_REVIEW_MODULE, `${source}\nconsole.log('x')\n`],
    ['M36 fetch', AI_REVIEW_MODULE, `${source}\nvoid fetch('/x')\n`],
    ['M36 import', AI_REVIEW_MODULE, `import { x } from '@/lib/x'\n${source}`],
    ['M36 import()', AI_REVIEW_MODULE, `${source}\nvoid import('@/lib/x')\n`],
    ['M36 sendBeacon', AI_REVIEW_MODULE, `${source}\nnavigator.sendBeacon('/x')\n`],
    ['M36 renomeado para .client.ts', 'src/lib/lab/ai-review-failure.client.ts', source],
  ]
  for (const [label, file, changed] of mutations) {
    assert.ok(pureModuleProblems(file, changed).length > 0, `${label}: não acusado`)
  }
})

// ---------------------------------------------------------------------------
// AC12, AC13: lançamento manual, controle de peso e login (partes por AST)
// ---------------------------------------------------------------------------

function namedImportFrom(sf: ts.SourceFile, name: string) {
  const list = collectBindings(sf).get(name) ?? []
  return list.length === 1 && list[0].kind === 'import' && list[0].imported === name ? list[0].spec : null
}

test('REL-FIX-027 AC12: o catch do lançamento manual não tem variável e mostra a constante do texto fixo', () => {
  const source = read(MANUAL_FORM)
  const sf = parse(MANUAL_FORM, source)
  const handler = descendants(sf).find((node): node is ts.FunctionDeclaration => ts.isFunctionDeclaration(node) && node.name?.text === 'handleSubmit')
  assert.ok(handler, 'handleSubmit não encontrado')
  const clauses = descendants(handler).filter((node): node is ts.CatchClause => ts.isCatchClause(node))
  assert.equal(clauses.length, 1, 'esperado um catch em handleSubmit')
  assert.ok(!clauses[0].variableDeclaration, 'catch com variável')
  const calls = callsNamed(clauses[0].block, 'setErrorMessage')
  assert.deepEqual(calls.map(flat), ['setErrorMessage(MANUAL_EXAM_UNKNOWN_OUTCOME_MESSAGE)'])
  assert.equal(namedImportFrom(sf, 'MANUAL_EXAM_UNKNOWN_OUTCOME_MESSAGE'), '@/lib/lab/manual-entry-input')
  // As demais saídas do formulário ficam intactas.
  assert.equal(source.split("result.error ?? 'Não foi possível salvar o lançamento manual.'").length, 2)
  assert.equal([...source.matchAll(/manualExamAmbiguousMessage\(/g)].length, 1)
})

test('REL-FIX-027 AC13: ControlePesoTool reconhece RegistroPesoError; peso-controller lança a classe nos cinco pontos', () => {
  const tool = parse(PESO_TOOL, read(PESO_TOOL))
  assert.equal(namedImportFrom(tool, 'RegistroPesoError'), '@/lib/peso-controller')
  const storageCalls = callsNamed(tool, 'setErroStorage').filter((call) => call.arguments.length === 1 && ts.isConditionalExpression(call.arguments[0]))
  assert.deepEqual(storageCalls.map((call) => flat(call.arguments[0])), [
    "errorinstanceofRegistroPesoError?error.message:'Nãofoipossívelsalvarohistóriconestenavegador.'",
  ])

  const controller = parse(PESO_CONTROLLER, read(PESO_CONTROLLER))
  const news = descendants(controller).filter((node): node is ts.NewExpression => ts.isNewExpression(node) && ts.isIdentifier(node.expression))
  assert.equal(news.filter((node) => (node.expression as ts.Identifier).text === 'RegistroPesoError').length, 5, 'RegistroPesoError nos cinco pontos')
  const plain = news.filter((node) => (node.expression as ts.Identifier).text === 'Error')
  assert.deepEqual(plain.map(flat), ["newError('Formatodehistóricoinválido')"], 'só o erro interno de leitura fica como Error')
})

test('REL-FIX-027 AC13 (D6): LoginForm loga só o tipo do erro do Google, fora de produção', () => {
  const sf = parse(LOGIN_FORM, read(LOGIN_FORM))
  const logs = descendants(sf).filter((node): node is ts.CallExpression => ts.isCallExpression(node)
    && ts.isPropertyAccessExpression(node.expression) && flat(node.expression) === 'console.error'
    && ts.isStringLiteral(node.arguments[0]) && node.arguments[0].text === 'Google OAuth error:')
  assert.equal(logs.length, 1)
  assert.equal(logs[0].arguments.map(flat).join(','), "'GoogleOAutherror:',{type:errinstanceofError?err.name:'UnknownError'}")
  let guard: ts.Node | undefined = logs[0].parent
  while (guard && !ts.isIfStatement(guard)) guard = guard.parent
  assert.ok(guard && ts.isIfStatement(guard) && flat(guard.expression) === "process.env.NODE_ENV!=='production'", 'guarda de produção')
  const handler = descendants(sf).find((node): node is ts.CatchClause => ts.isCatchClause(node) && insideOf(logs[0], node))
  assert.ok(handler, 'catch do login com Google')
  assert.deepEqual(callsNamed(handler.block, 'setError').map(flat), ["setError('ErroaoiniciarlogincomGoogle.Verifiquesuaconexão.')"])
})

// ---------------------------------------------------------------------------
// AC24 (b): nenhum caractere invisível literal nos arquivos desta story (TEST-RF27-04)
// ---------------------------------------------------------------------------

const INVISIBLE = /[\u00A0\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180E\u2000-\u200F\u2028-\u202F\u205F-\u206F\u2800\u3000\u3164\uFEFF\uFFA0]/u
const STORY_FILES = [
  'tests/unit/ai-review-failure.test.ts',
  'tests/unit/peso-controller-erros.test.ts',
  'tests/unit/guardrails/erros-nos-componentes.test.ts',
  '../docs/stories/REL-FIX-027.revisao-da-leitura-por-ia-texto-fixo-para-queda-de-conexao-e-guardrail-dos-componentes.md',
  '../docs/qa/gates/REL-FIX-027-revisao-da-leitura-por-ia-texto-fixo-para-queda-de-conexao-e-guardrail-dos-componentes.yml',
]

function invisibleProblems(file: string, source: string): string[] {
  return source.split('\n').flatMap((text, index) => {
    const found = INVISIBLE.exec(text)
    if (!found) return []
    const point = found[0].codePointAt(0)?.toString(16).toUpperCase().padStart(4, '0')
    return [`${file}:${index + 1}: caractere invisível literal U+${point}; conserto: escreva o escape (barra invertida, u e quatro dígitos)`]
  })
}

test('REL-FIX-027 AC24 (b): nenhum caractere invisível literal nos testes, na story e no gate da REL-FIX-027', () => {
  const problems = STORY_FILES.flatMap((file) => invisibleProblems(file, read(file)))
  assert.deepEqual(problems, [], problems.join('\n'))
})

test('REL-FIX-027 AC24 (b): INVISIBLE casa com os dez pontos e não com texto comum', () => {
  for (const point of [0x200b, 0x200c, 0x200d, 0x2060, 0x00ad, 0x3164, 0x2800, 0x00a0, 0x2003, 0xfeff]) {
    assert.ok(INVISIBLE.test(String.fromCodePoint(point)), `U+${point.toString(16).toUpperCase().padStart(4, '0')} não casou`)
  }
  assert.ok(!INVISIBLE.test('Não foi possível saber se a revisão foi registrada.'))
  const sample = `a\nb${String.fromCodePoint(0xfeff)}c`
  assert.deepEqual(invisibleProblems('x.ts', sample).map((problem) => problem.split(';')[0]), ['x.ts:2: caractere invisível literal U+FEFF'])
})

// ---------------------------------------------------------------------------
// REL-FIX-041 (B-76): burlas do TEST-RF27-05 e autotestes contra os mutantes do TEST-RF27-06
// ---------------------------------------------------------------------------

const RF41_CLASS = 'src/components/x/Fronteira.tsx'
const RF41_MODULE = 'src/components/x/reexporta.ts'
const RF41_FALLBACK = "() => ({ msg: 'Algo deu errado.' })"

/** Afirma que cada caso é acusado e que algum motivo contém o trecho esperado (o vermelho vem da regra certa). */
function assertAccused(cases: Array<[string, string, string]>, reason: string) {
  for (const [label, file, source] of cases) {
    const problems = errorUseProblems(file, source)
    assert.ok(problems.some((problem) => problem.includes(reason)), `${label}: não acusado por "${reason}"\n${problems.join('\n')}`)
  }
}

function assertClean(cases: Array<[string, string, string]>) {
  for (const [label, file, source] of cases) assert.deepEqual(errorUseProblems(file, source), [], label)
}

test('REL-FIX-041 AC1: error.ts e global-error.ts (sem JSX) são fronteira do Next, na raiz e aninhados', () => {
  const err = read(NEXT_ERROR)
  const gerr = read(NEXT_GLOBAL_ERROR)
  // O fonte de error.tsx (JSX simples) ainda dá AST útil lido como .ts; o de global-error.tsx (<html>) dá só fora do JSX: a troca
  // no objeto do console.error é acusada (REL-FIX-070 AC6), a troca dentro do JSX (Ref: {error.digest}) não; aqui fica só como controle.
  for (const file of ['src/app/error.ts', 'src/app/x/error.ts', 'src/app/(g)/sub/error.ts', 'src/app/global-error.ts', 'src/app/x/global-error.ts']) {
    assert.deepEqual(errorUseProblems(file, err), [], `${file}: fonte real de error.tsx sem edição`)
    assert.deepEqual(errorUseProblems(file, gerr), [], `${file}: fonte real de global-error.tsx sem edição`)
    const problems = errorUseProblems(file, mutate(err, 'Ref: {error.digest}', 'Ref: {error.message}'))
    assert.ok(problems.some((problem) => problem.includes('uso não permitido de error')), `${file}: error.message não acusado\n${problems.join('\n')}`)
  }
  assertAccused([
    ['error.ts com createElement e error.message (burla 3)', 'src/app/x/error.ts',
      "'use client'\nimport { createElement } from 'react'\nexport default function E({ error }: { error: Error }) { return createElement('p', null, error.message) }\n"],
    ['global-error.ts com String(error)', 'src/app/global-error.ts', "'use client'\nexport default function E({ error }: { error: Error }) { return String(error) }\n"],
  ], 'uso não permitido de error')
  assertAccused([
    ['error.ts sem export default', 'src/app/x/error.ts', 'export function E({ error }: { error: Error }) { return error.message }\n'],
  ], NEXT_BOUNDARY_PROBLEM)
  assertClean([
    ['error-utils.ts não é fronteira', 'src/app/x/error-utils.ts', 'export function f(error: Error) { return error.name }\n'],
    ['errors.ts não é fronteira', 'src/app/x/errors.ts', 'export function f(error: Error) { return error.name }\n'],
  ])
})

test('REL-FIX-041 AC2: nome de fronteira só como chave de método ou propriedade de classe, também como texto', () => {
  const fn = '(error: unknown) => ({ msg: String(error) })'
  assertAccused([
    ['atribuição F.getDerivedStateFromError = …', RF41_CLASS, boundary('') + `Fronteira.getDerivedStateFromError = ${fn}\n`],
    ["atribuição F['getDerivedStateFromError'] = …", RF41_CLASS, boundary('') + `Fronteira['getDerivedStateFromError'] = ${fn}\n`],
    ['Object.assign com propriedade', RF41_CLASS, boundary('') + `Object.assign(Fronteira, { getDerivedStateFromError: ${fn} })\n`],
    ['Object.assign abreviado', RF41_CLASS,
      `function getDerivedStateFromError(error: unknown) { return { msg: String(error) } }\n${boundary('')}Object.assign(Fronteira, { getDerivedStateFromError })\n`],
    ['get componentDidCatch() em objeto literal (burla 6)', RF41_MODULE,
      'export const mixin = { get componentDidCatch() { return (error: unknown) => console.error(error) } }\n'],
    ['método componentDidCatch em objeto literal', RF41_MODULE, 'export const mixin = { componentDidCatch() { return null } }\n'],
    ['static get getDerivedStateFromError() em classe', RF41_CLASS, boundary(`  static get getDerivedStateFromError() { return ${fn} }`)],
    ['set componentDidCatch(v) em classe', RF41_CLASS, boundary('  set componentDidCatch(v: (e: unknown) => void) { console.error(v) }')],
    ['Object.defineProperty com o nome em texto (B-PO1)', RF41_CLASS,
      boundary('') + `Object.defineProperty(Fronteira, 'getDerivedStateFromError', { value: ${fn} })\n`],
    ['Reflect.set com o nome em texto (B-PO2)', RF41_CLASS, boundary('') + `Reflect.set(Fronteira, 'getDerivedStateFromError', ${fn})\n`],
    ['chave por const (B-PO3)', RF41_CLASS,
      `const K = 'getDerivedStateFromError'\n${boundary('  static [K](error: unknown) { return { msg: String(error) } }')}`],
    ['chave por const em template (B-PO3)', RF41_CLASS,
      `const K = \`componentDidCatch\`\n${boundary('  public [K](error: unknown) { console.error(error) }')}`],
    ['const { componentDidCatch } = …', RF41_MODULE, 'export function f(o: { componentDidCatch: unknown }) { const { componentDidCatch } = o; return componentDidCatch }\n'],
    ['super.componentDidCatch (falso positivo aceito, L8)', RF41_CLASS,
      boundary("  componentDidCatch() { super.componentDidCatch?.(new Error('x'), { componentStack: '' }) }")],
  ], BOUNDARY_NAME_PROBLEM)
  assertClean([
    ['getDerivedStateFromError sem usar o erro', RF41_CLASS, boundary('  static getDerivedStateFromError() { return { msg: "Algo deu errado." } }')],
    ['componentDidCatch logando só o tipo', RF41_CLASS,
      boundary("  componentDidCatch(error: unknown) { console.error('t', { type: error instanceof Error ? error.name : 'UnknownError' }) }")],
    ['getDerivedStateFromError como propriedade de classe sem usar o erro', RF41_CLASS, boundary(`  static getDerivedStateFromError = ${RF41_FALLBACK}`)],
    ["static 'getDerivedStateFromError'() como chave de classe", RF41_CLASS, boundary("  static 'getDerivedStateFromError'() { return { msg: 'x' } }")],
    ["static ['getDerivedStateFromError']() como chave de classe", RF41_CLASS, boundary("  static ['getDerivedStateFromError']() { return { msg: 'x' } }")],
    ['o nome dentro de texto maior', RF41_MODULE, "export const t = 'o getDerivedStateFromError do React'\n"],
    ['chaves parecidas e assinatura de tipo', RF41_MODULE,
      "export const o = { componentDidCatchCount: 1, getDerivedState: 2 }\nexport const n = o.componentDidCatchCount\ntype P = { componentDidCatch?: () => void }\nexport const p: P = {}\n"],
  ])
})

test('REL-FIX-041 AC3: o 2º parâmetro de componentDidCatch é variável de erro', () => {
  const info = 'info: { componentStack?: string }'
  assertAccused([
    ["console.error('t', info.componentStack) (burla 2)", RF41_CLASS, boundary(`  componentDidCatch(_e: unknown, ${info}) { console.error('t', info.componentStack) }`)],
    ['this.setState com info.componentStack', RF41_CLASS, boundary(`  componentDidCatch(_e: unknown, ${info}) { this.setState({ msg: String(info.componentStack) }) }`)],
    ['info desestruturado no corpo', RF41_CLASS, boundary(`  componentDidCatch(_e: unknown, ${info}) { const { componentStack } = info; console.error(componentStack) }`)],
    ['propriedade com seta usando info', RF41_CLASS, boundary(`  componentDidCatch = (_e: unknown, ${info}) => { console.error(info) }`)],
    ['propriedade com function usando info', RF41_CLASS, boundary(`  componentDidCatch = function (_e: unknown, ${info}) { console.warn(info.componentStack) }`)],
  ], 'uso não permitido de info')
  assertAccused([
    ['2º parâmetro desestruturado', RF41_CLASS,
      boundary('  componentDidCatch(_e: unknown, { componentStack }: { componentStack?: string }) { console.error(componentStack) }')],
    ['2º parâmetro com ...', RF41_CLASS, boundary('  componentDidCatch(_e: unknown, ...resto: unknown[]) { console.error(resto) }')],
  ], 'componentDidCatch com 2º parâmetro desestruturado ou com ...')
  assertClean([
    ['componentDidCatch(_e, info) sem usar info', RF41_CLASS, boundary('  componentDidCatch(_e: unknown, info: unknown) {}')],
    ['componentDidCatch(_e, _info) sem uso', RF41_CLASS, boundary('  componentDidCatch(_e: unknown, _info: unknown) {}')],
    ['info.componentStack fora de componentDidCatch', 'src/components/x/L.tsx',
      'export function L({ info }: { info: { title: string; componentStack: string } }) { console.log(info.componentStack); return <p>{info.title}</p> }\n'],
  ])
})

test('REL-FIX-041 AC4: react-error-boundary em toda forma de import, também por subcaminho', () => {
  const sub = 'react-error-boundary/dist/x'
  const NM = '../../../node_modules/react-error-boundary'
  const cases: Array<[string, string, string]> = [
    ['export { ErrorBoundary } from (burla 4)', RF41_MODULE, "export { ErrorBoundary } from 'react-error-boundary'\n"],
    ['export * from', RF41_MODULE, "export * from 'react-error-boundary'\n"],
    ['import() (burla 5)', RF41_MODULE, "export const m = import('react-error-boundary')\n"],
    ['import() com template', RF41_MODULE, 'export const m = import(`react-error-boundary`)\n'],
    ['require', RF41_MODULE, "export const m = require('react-error-boundary')\n"],
    ['import = require (B-PO4)', RF41_MODULE, "import EB = require('react-error-boundary')\nexport default EB\n"],
    ['import de subcaminho', RF41_MODULE, `import { ErrorBoundary } from '${sub}'\nexport { ErrorBoundary }\n`],
    ['export … from subcaminho (B-PO5)', RF41_MODULE, `export { ErrorBoundary } from '${sub}'\n`],
    ['import() de subcaminho', RF41_MODULE, `export const m = import('${sub}')\n`],
    ['require de subcaminho', RF41_MODULE, `export const m = require('${sub}')\n`],
    ['import = require de subcaminho', RF41_MODULE, `import EB = require('${sub}')\nexport default EB\n`],
    ['import() por caminho de node_modules (B-161)', RF41_MODULE, `export const m = import('${NM}')\n`],
    ['import estático por caminho de node_modules (B-161)', RF41_MODULE, `import { ErrorBoundary } from '${NM}'\nexport { ErrorBoundary }\n`],
    ['import() de subcaminho por caminho de node_modules (B-161)', RF41_MODULE, "export const m = import('./node_modules/react-error-boundary/dist/x.js')\n"],
    ['import() com o caminho de node_modules no condicional (B-161)', RF41_MODULE, `export const m = import(cond ? '${NM}' : './x')\n`],
  ]
  assertAccused(cases, FORBIDDEN_BOUNDARY_MODULE)
  assertClean([
    ["import('./FreeChartsView') com dynamic", RF41_MODULE,
      "import dynamic from 'next/dynamic'\nexport const V = dynamic(() => import('./FreeChartsView'))\nexport const R = require('./x')\nexport * from './outro'\n"],
    ['fonte real de FreeDashboard.tsx', 'src/components/ferramentas/lab-free/FreeDashboard.tsx', read('src/components/ferramentas/lab-free/FreeDashboard.tsx')],
    ['outro pacote com prefixo parecido', RF41_MODULE, "import x from 'react-error-boundary-x'\nexport { x }\nexport const m = import('react-error-boundary-x')\n"],
    ['o nome do pacote como valor de propriedade', RF41_MODULE, "export const o = { lib: 'react-error-boundary' }\n"],
    ['pasta de outro nome terminado em node_modules (B-161)', RF41_MODULE, "export const m = import('../old_node_modules/react-error-boundary')\n"],
    ['outro pacote por caminho de node_modules, com prefixo parecido ou não (B-161)', RF41_MODULE, "export const m = import('../../../node_modules/react-error-boundary-x')\nexport const n = import(cond ? '../../../node_modules/react' : './x')\n"],
  ])
})

test('REL-FIX-041 AC5: autotestes contra A01 a A04 (fronteira do Next)', () => {
  const err = read(NEXT_ERROR)
  const message = mutate(err, 'Ref: {error.digest}', 'Ref: {error.message}')
  // A01: error.tsx aninhado em grupo de rota.
  assertAccused([['A01 error.tsx aninhado', 'src/app/(g)/sub/error.tsx', message]], 'uso não permitido de error: error.message')
  // A02: B2 aceita só error.name no objeto passado a console.*.
  assertAccused([['A02 error.message no objeto do console.error', NEXT_ERROR, mutate(err, '      type: error.name,', '      type: error.message,')]],
    'uso não permitido de error: error.message')
  // A03: a fronteira é a função exportada por padrão, não outra exportada antes dela.
  const aux = mutate(message, 'export default function GlobalError', 'export function Aux({ error }: { error: Error }) { return error instanceof Error }\nexport default function GlobalError')
  assertAccused([['A03 função exportada sem default antes', NEXT_ERROR, aux]], 'uso não permitido de error: error.message')
  // A04: o elemento chamado error, não o 1º; reset sem uso para o vermelho não vir dele.
  const reordered = mutate(mutate(message, '  error,\n  reset,\n}: {', '  reset,\n  error,\n}: {'), 'onClick={reset}', 'onClick={() => undefined}')
  const problems = errorUseProblems(NEXT_ERROR, reordered)
  assert.ok(problems.length > 0, 'A04: { reset, error } com error.message não acusado')
  assert.ok(problems.every((problem) => problem.includes('error.message')), `A04: motivo diferente de error.message\n${problems.join('\n')}`)
})

test('REL-FIX-041 AC6: autotestes contra A05, A06, A15 e A16', () => {
  // A05: as seis extensões não vigiadas reprovam sem leitura.
  for (const ext of ['js', 'jsx', 'mjs', 'cjs', 'mts', 'cts']) {
    const fake = `src/components/x/Falso.${ext}`
    const problems = scanTree([fake], () => {
      throw new Error(`${fake} não pode ser lido`)
    })
    assert.equal(problems.length, 1, `${ext}: ${problems.join('\n')}`)
    assert.ok(problems[0].startsWith(`${fake}: extensão de código não vigiada (.${ext})`), problems[0])
  }
  // A06: allSettled desestruturado de Promise.
  assertAccused([['A06 const { allSettled } = Promise', LOCAL_REVIEW, `${read(LOCAL_REVIEW)}\nconst { allSettled } = Promise\nvoid allSettled\n`]],
    'desestruturação de allSettled')
  // A15: chave computada por texto continua fronteira vigiada.
  assertAccused([['A15 static [texto](error)', RF41_CLASS, boundary("  static ['getDerivedStateFromError'](error: unknown) { return { msg: String(error) } }")]],
    'uso não permitido de error')
  // A16: B1 aceita só error.digest, não o resto da expressão binária.
  assertAccused([['A16 error.digest + error.message', NEXT_ERROR, mutate(read(NEXT_ERROR), 'Ref: {error.digest}', 'Ref: {error.digest + error.message}')]],
    'uso não permitido de error: error.message')
})

test('REL-FIX-041 AC7: piso da lista do AC24 (b) e dos mínimos por pasta (A07, A08, A14)', () => {
  for (const file of [
    'tests/unit/ai-review-failure.test.ts',
    'tests/unit/peso-controller-erros.test.ts',
    'tests/unit/guardrails/erros-nos-componentes.test.ts',
    '../docs/stories/REL-FIX-027.revisao-da-leitura-por-ia-texto-fixo-para-queda-de-conexao-e-guardrail-dos-componentes.md',
    '../docs/qa/gates/REL-FIX-027-revisao-da-leitura-por-ia-texto-fixo-para-queda-de-conexao-e-guardrail-dos-componentes.yml',
  ]) {
    assert.ok(STORY_FILES.includes(file), `${file} saiu da lista do AC24 (b)`)
  }
  const floors: Array<[(typeof SCOPE_DIRS)[number], number]> = [['src/components', 40], ['src/hooks', 3], ['src/app', 40]]
  for (const [dir, floor] of floors) {
    assert.ok(MIN_SCOPE_FILES[dir] >= floor, `mínimo de ${dir} abaixo de ${floor} (${MIN_SCOPE_FILES[dir]})`)
  }
})

// ---------------------------------------------------------------------------
// REL-FIX-070 (B-96): formas da iteração 3 (TEST-RF41-01 a 04, DOC-RF41-01)
// ---------------------------------------------------------------------------

const RF70_NEXT_TS = 'src/app/x/error.ts'
const RF70_NEXT_TSX = 'src/app/x/error.tsx'
const RF70_MODULE_PROBLEM = `${FORBIDDEN_BOUNDARY_MODULE} por import de subcaminho, reexport, import() ou require`
const RF70_INFO = 'info: { componentStack?: string }'
/** Fronteira do Next mínima em `.ts`: `params` é o parâmetro desestruturado e `value` o que vai ao createElement. */
const nextTs = (params: string, value: string) =>
  `'use client'\nimport { createElement } from 'react'\nexport default function E(${params}: { error: Error & { digest?: string } }) { return createElement('p', null, ${value}) }\n`
const nextTsx = (params: string, value: string) =>
  `'use client'\nexport default function E(${params}: { error: Error & { digest?: string } }) { return <p>{${value}}</p> }\n`

/** AC5: refatorações legítimas R-L1 a R-L10; todas `[]` com e sem as regras da REL-FIX-070. */
const RF70_LEGIT: ReadonlyArray<[string, string, string]> = [
  ['R-L1 fonte real de error.tsx como src/app/error.tsx', NEXT_ERROR, read(NEXT_ERROR)],
  ['R-L1 fonte real de error.tsx como src/app/x/error.ts', RF70_NEXT_TS, read(NEXT_ERROR)],
  ['R-L2 getDerivedStateFromError(this: void) sem usar o erro', RF41_CLASS, boundary("  static getDerivedStateFromError(this: void) { return { msg: 'x' } }")],
  ['R-L3 componentDidCatch(this: unknown, _e, _i) sem uso', RF41_CLASS, boundary('  componentDidCatch(this: unknown, _e: unknown, _i: unknown) {}')],
  ["R-L4 getDerivedStateFromError(_e, msg = 'x')", RF41_CLASS, boundary("  static getDerivedStateFromError(_e: unknown, msg = 'x') { return { msg } }")],
  ["R-L5 componentDidCatch(_e, _i, p = 'x') logando só p", RF41_CLASS, boundary("  componentDidCatch(_e: unknown, _i: unknown, p = 'x') { console.error('t', p) }")],
  ['R-L6 { error, reset = () => undefined } com error.digest', RF70_NEXT_TS, nextTs('{ error, reset = () => undefined }', 'error.digest')],
  ['R-L7 { error: e } com e.digest', RF70_NEXT_TS, nextTs('{ error: e }', 'e.digest')],
  ['R-L8 { error, digest: d } com d', RF70_NEXT_TS, nextTs('{ error, digest: d }', 'd')],
  ["R-L9 import(('./x')), module.require('react') e x.require('react-error-boundary-x')", RF41_MODULE,
    "export const a = import(('./x'))\nexport const b = module.require('react')\nexport const c = x.require('react-error-boundary-x')\n"],
  ["R-L10 import('react-error-boundary-x' as string) e { require: 1 }.require", RF41_MODULE,
    "export const a = import('react-error-boundary-x' as string)\nexport const b = { require: 1 }.require\n"],
  // TEST-RF70-02: nome só em posição de tipo nas fronteiras não é uso da variável de erro (tipo não existe em execução).
  ['R-L11 { error, reset }: { …; reset: (error?: Error) => void } com error.digest', RF70_NEXT_TSX,
    "'use client'\nexport default function E({ error, reset }: { error: Error & { digest?: string }; reset: (error?: Error) => void }) {\n  return <button onClick={() => reset()}>{error.digest}</button>\n}\n"],
  ['R-L12 componentDidCatch(_e, info, cb: (info: unknown) => void = …)', RF41_CLASS,
    boundary("  componentDidCatch(_e: unknown, info: unknown, cb: (info: unknown) => void = () => undefined) { cb('t') }")],
  ['R-L13 tipo literal inline com membro error, assinatura de chamada e método', RF70_NEXT_TS,
    "'use client'\nimport { createElement } from 'react'\nexport default function E({ error, retry }: { error: Error & { digest?: string }; retry: { (error: Error): void; again(error?: Error): void } }) {\n  return createElement('p', null, error.digest)\n}\n"],
  ['R-L14 typeof error no retorno e genérico com (error: Error) => void', RF41_CLASS,
    boundary("  static getDerivedStateFromError(error: unknown): { msg: string; origem?: typeof error; f?: Array<(error: Error) => void> } { return { msg: 'x' } }")],
]
const rf70Legit = (...ids: string[]) => RF70_LEGIT.filter(([label]) => ids.some((id) => label.startsWith(`${id} `)))

test('REL-FIX-070 AC1: react-error-boundary com literal embrulhado, require como membro e chamada entre parênteses', () => {
  const pkg = "'react-error-boundary'"
  assertAccused([
    ['1a import((…))', RF41_MODULE, `export const m = import((${pkg}))\n`],
    ['1b import(… as string)', RF41_MODULE, `export const m = import(${pkg} as string)\n`],
    ['1c import(… satisfies string)', RF41_MODULE, `export const m = import(${pkg} satisfies string)\n`],
    ['1d import(<string>…)', RF41_MODULE, `export const m = import(<string>${pkg})\n`],
    ['1e import(…!)', RF41_MODULE, `export const m = import(${pkg}!)\n`],
    ['1f module.require(…)', RF41_MODULE, `export const m = module.require(${pkg})\n`],
    ["1g module['require'](…)", RF41_MODULE, `export const m = module['require'](${pkg})\n`],
    ['1h require((…))', RF41_MODULE, `export const m = require((${pkg}))\n`],
    ['1i require(… as string)', RF41_MODULE, `export const m = require(${pkg} as string)\n`],
    ['1j import((subcaminho))', RF41_MODULE, "export const m = import(('react-error-boundary/dist/x'))\n"],
    ['1k import((template))', RF41_MODULE, 'export const m = import((`react-error-boundary`))\n'],
    ['1l (require)(…)', RF41_MODULE, `export const m = (require)(${pkg})\n`],
    ['1m (module.require)(…)', RF41_MODULE, `export const m = (module.require)(${pkg})\n`],
    // TEST-RF70-03 (Q2): embrulho aninhado; unwrap tira todos os níveis, não só o de fora.
    ['1n import((… as string)) aninhado', RF41_MODULE, `export const m = import((${pkg} as string))\n`],
    ['1o require((…)!) aninhado', RF41_MODULE, `export const m = require((${pkg})!)\n`],
  ], RF70_MODULE_PROBLEM)
  assertClean([...rf70Legit('R-L9', 'R-L10')])
})

test('REL-FIX-070 AC2: parâmetro this não desloca o parâmetro vigiado das fronteiras de classe', () => {
  assertAccused([
    ['2a getDerivedStateFromError(this: void, error)', RF41_CLASS,
      boundary('  static getDerivedStateFromError(this: void, error: unknown) { return { msg: String(error) } }')],
    ['c1 componentDidCatch(this: unknown, error) com console.error(error)', RF41_CLASS,
      boundary('  componentDidCatch(this: unknown, error: unknown) { console.error(error) }')],
  ], 'uso não permitido de error')
  assertAccused([
    ['2b componentDidCatch(this: unknown, _e, info)', RF41_CLASS,
      boundary(`  componentDidCatch(this: unknown, _e: unknown, ${RF70_INFO}) { console.error('t', info.componentStack) }`)],
    ['2c propriedade com function (this: unknown, _e, info)', RF41_CLASS,
      boundary(`  componentDidCatch = function (this: unknown, _e: unknown, ${RF70_INFO}) { console.error('t', info.componentStack) }`)],
  ], 'uso não permitido de info')
  assertClean([...rf70Legit('R-L2', 'R-L3')])
})

test('REL-FIX-070 AC3: uso do erro no valor padrão de um parâmetro das fronteiras', () => {
  assertAccused([
    ['3a componentDidCatch(_e, info, pilha = info.componentStack)', RF41_CLASS,
      boundary(`  componentDidCatch(_e: unknown, ${RF70_INFO}, pilha = info.componentStack) { console.error('t', pilha) }`)],
    ['3b propriedade com seta e pilha = info.componentStack', RF41_CLASS,
      boundary(`  componentDidCatch = (_e: unknown, ${RF70_INFO}, pilha = info.componentStack) => { console.error('t', pilha) }`)],
  ], 'uso não permitido de info')
  assertAccused([
    ['3c getDerivedStateFromError(error, msg = String(error))', RF41_CLASS,
      boundary('  static getDerivedStateFromError(error: unknown, msg = String(error)) { return { msg } }')],
    ['3d getDerivedStateFromError(error, { a = String(error) } = {})', RF41_CLASS,
      boundary('  static getDerivedStateFromError(error: unknown, { a = String(error) }: { a?: string } = {}) { return { msg: a } }')],
    ['3e { error, m = error.message } em .ts', RF70_NEXT_TS, nextTs('{ error, m = error.message }', 'm')],
    ['3f { error, m = error.message } em .tsx', RF70_NEXT_TSX, nextTsx('{ error, m = error.message }', 'm')],
    ["c2 componentDidCatch(error = new Error('x'))", RF41_CLASS,
      boundary("  componentDidCatch(error = new Error('x')) { console.error(error) }")],
  ], 'uso não permitido de error')
  assertClean([...rf70Legit('R-L4', 'R-L5', 'R-L6')])
})

test('REL-FIX-070 AC4: todo elemento error do padrão da fronteira do Next é variável de erro', () => {
  for (const [file, next] of [[RF70_NEXT_TS, nextTs], [RF70_NEXT_TSX, nextTsx]] as const) {
    assertAccused([
      [`4a/4b { error, error: e } (${file})`, file, next('{ error, error: e }', 'e.message')],
      [`4d { error, 'error': e } (${file})`, file, next("{ error, 'error': e }", 'e.message')],
      [`4e { error, ['error']: e } (${file})`, file, next("{ error, ['error']: e }", 'e.message')],
      [`c3 { error: e, error } (${file})`, file, next('{ error: e, error }', 'e.message')],
    ], 'uso não permitido de e: e.message')
    assertAccused([[`4c { error: e, error: f } (${file})`, file, next('{ error: e, error: f }', 'f.message')]], 'uso não permitido de f: f.message')
    // TEST-RF70-03 (Q4): algum elemento error que não é identificador falha fechado (antes da REL-FIX-070 passava).
    assertAccused([[`4f { error, error: { message } } (${file})`, file, next('{ error, error: { message } }', 'message')]], NEXT_BOUNDARY_PROBLEM)
  }
  assertClean([...rf70Legit('R-L7', 'R-L8')])
})

test('REL-FIX-070 AC5: refatorações legítimas passam, a mensagem aponta a linha exata e o L9 diz onde ampliar', () => {
  assertClean([...RF70_LEGIT])
  const head = (problems: string[]) => problems.map((problem) => problem.split(';')[0])
  // Uma forma por regra nova, com a ocorrência fora da 1ª linha: arquivo:linha exata e o motivo da regra.
  assert.deepEqual(head(errorUseProblems(RF41_MODULE, "export const a = 1\n\nexport const m = import('react-error-boundary' as string)\n")),
    [`${RF41_MODULE}:3: ${RF70_MODULE_PROBLEM}`], '1b')
  assert.deepEqual(head(errorUseProblems(RF41_CLASS,
    boundary(`  componentDidCatch(this: unknown, _e: unknown, ${RF70_INFO}) {\n    console.error('t', info.componentStack)\n  }`))),
  [`${RF41_CLASS}:6: uso não permitido de info: info.componentStack`], '2b')
  assert.deepEqual(head(errorUseProblems(RF41_CLASS,
    boundary(`  componentDidCatch(\n    _e: unknown,\n    ${RF70_INFO},\n    pilha = info.componentStack,\n  ) {\n    console.error('t', pilha)\n  }`))),
  [`${RF41_CLASS}:8: uso não permitido de info: info.componentStack`], '3a (linha do inicializador)')
  assert.deepEqual(head(errorUseProblems(RF70_NEXT_TS,
    "'use client'\nimport { createElement } from 'react'\nexport default function E({ error, error: e }: { error: Error }) {\n  return createElement('p', null, e.message)\n}\n")),
  [`${RF70_NEXT_TS}:4: uso não permitido de e: e.message`], '4a')
  // L9: o comentário de limites diz, por regra, onde ampliar; L1 a L8 continuam.
  const header = read('tests/unit/guardrails/erros-nos-componentes.test.ts').split('\nimport ')[0]
  for (const id of ['L1', 'L2', 'L3', 'L4', 'L5', 'L6', 'L7', 'L8', 'L9']) assert.ok(header.includes(`\n// ${id}. `), `${id} fora do comentário de limites`)
  const l9 = header.slice(header.indexOf('\n// L9. '))
  for (const term of ['REL-FIX-070', '(1)', 'unwrap', 'satisfies', 'require', 'L6', '(2)', 'realParameters', '(3)', 'função inteira', '(4)', 'B1 a B3', 'ERROR_CONSUMERS', 'L8']) {
    assert.ok(l9.includes(term), `L9 sem "${term}"`)
  }
})

test('REL-FIX-070 AC6: global-error.tsx lido como .ts vê a troca no objeto do console.error (DOC-RF41-01)', () => {
  const gerr = read(NEXT_GLOBAL_ERROR)
  assertClean([['global-error.tsx sem edição como src/app/global-error.ts', 'src/app/global-error.ts', gerr]])
  assertAccused([['digest: error.message no objeto do console.error', 'src/app/global-error.ts', mutate(gerr, 'digest: error.digest ??', 'digest: error.message ??')]],
    'uso não permitido de error: error.message')
})

test('REL-FIX-070 TEST-RF70-02: as fronteiras não leem posição de tipo, mas seguem lendo toda expressão', () => {
  assertClean([...rf70Legit('R-L11', 'R-L12', 'R-L13', 'R-L14')])
  // Expressão dentro de as/satisfies, classe que estende o erro e instanciação error<T> continuam lidas.
  assertAccused([
    ['(error as Error).message', RF41_CLASS, boundary('  static getDerivedStateFromError(error: unknown) { return { msg: (error as Error).message } }')],
    ['String(error satisfies unknown)', RF41_CLASS, boundary('  static getDerivedStateFromError(error: unknown) { return { msg: String(error satisfies unknown) } }')],
    ['class extends (error as ErrorConstructor)', RF41_CLASS,
      boundary('  static getDerivedStateFromError(error: unknown) { class X extends (error as ErrorConstructor) {} return { msg: new X().message } }')],
    ['{ error, m = error<never> } no inicializador', RF70_NEXT_TS, nextTs('{ error, m = error<never> }', 'm')],
    ['{ error, m = (error as Error).message satisfies string }', RF70_NEXT_TSX, nextTsx('{ error, m = (error as Error).message satisfies string }', 'm')],
  ], 'uso não permitido de error')
  assertAccused([
    ['p = (info as { componentStack: string }).componentStack', RF41_CLASS,
      boundary("  componentDidCatch(_e: unknown, info: unknown, p = (info as { componentStack: string }).componentStack) { console.error('t', p) }")],
  ], 'uso não permitido de info')
  // L9 (3) declara o caso de tipo.
  const header = read('tests/unit/guardrails/erros-nos-componentes.test.ts').split('\nimport ')[0]
  const l9 = header.slice(header.indexOf('\n// L9. '))
  for (const term of ['nó de tipo', 'TEST-RF70-02', 'extends', 'f<T>']) assert.ok(l9.includes(term), `L9 sem "${term}"`)
})

// ---------------------------------------------------------------------------
// REL-FIX-083 (B-119): chave computada na fronteira do Next (TEST-RF70-01), carregador por apelido
// (TEST-RF70-04) e typeof error direto na anotação (TEST-RF70-05)
// ---------------------------------------------------------------------------

/** Refatorações legítimas R-L15 a R-L18; todas `[]` (não editam RF70_LEGIT). */
const RF83_LEGIT: ReadonlyArray<[string, string, string]> = [
  // TEST-RF70-05: o typeof é a anotação inteira (dentro de união, array ou tipo literal o nó de fora já é pulado antes).
  ['R-L15 getDerivedStateFromError(error, _x?: typeof error)', RF41_CLASS,
    boundary("  static getDerivedStateFromError(error: unknown, _x?: typeof error) { return { msg: 'x' } }")],
  ['R-L15 getDerivedStateFromError(error): typeof error no retorno', RF41_CLASS,
    boundary("  static getDerivedStateFromError(error: unknown): typeof error { return { msg: 'x' } }")],
  ['R-L15 componentDidCatch(_e, info, _x?: typeof info)', RF41_CLASS,
    boundary(`  componentDidCatch(_e: unknown, ${RF70_INFO}, _x?: typeof info) {}`)],
  ['R-L15 Next { error }: …, _x?: typeof error (.tsx)', RF70_NEXT_TSX,
    "'use client'\nexport default function E({ error }: { error: Error & { digest?: string } }, _x?: typeof error) { return <p>{error.digest}</p> }\n"],
  ['R-L15 Next { error }: …, _x?: typeof error (.ts)', RF70_NEXT_TS,
    "'use client'\nimport { createElement } from 'react'\nexport default function E({ error }: { error: Error & { digest?: string } }, _x?: typeof error) { return createElement('p', null, error.digest) }\n"],
  ['R-L15 getDerivedStateFromError(error, _x?: typeof error.name)', RF41_CLASS,
    boundary("  static getDerivedStateFromError(error: unknown, _x?: typeof error.name) { return { msg: 'x' } }")],
  // TEST-RF70-01: chave computada com nome de texto de outra propriedade.
  ["R-L16 { error, ['reset']: r } com error.digest", RF70_NEXT_TS, nextTs("{ error, ['reset']: r }", 'error.digest')],
  ["R-L16 { error: e, ['digest']: d } com d", RF70_NEXT_TSX, nextTsx("{ error: e, ['digest']: d }", 'd')],
  // TEST-RF70-04: a chamada direta de outro módulo, entre parênteses e com as, satisfies, <T> e !.
  ["R-L17 (require)('./x'), (module.require)('react'), (require as NodeRequire)('./x') e require!('./x')", RF41_MODULE,
    "export const a = (require)('./x')\nexport const b = (module.require)('react')\nexport const c = (require as NodeRequire)('./x')\nexport const d = require!('./x')\nexport const e = (require satisfies NodeRequire)('./x')\nexport const f = (<NodeRequire>require)('./x')\n"],
  // .require como valor só reprova com receptor module (o objeto comum segue limpo, como o R-L10).
  ['R-L17 o.require como valor de objeto comum', RF41_MODULE, 'const o = { require: 1 }\nexport const b = o.require\n'],
  // TEST-RF83-01: o objeto literal à direita do = não é alvo de atribuição.
  ['R-L17 p = { require: false } (objeto à direita da atribuição)', RF41_MODULE, 'let p = {}\np = { require: false }\nexport const b = p\n'],
  // Decisão 6 do @po: o predicado de tipo também é só tipo.
  ['R-L18 getDerivedStateFromError(error): error is Error', RF41_CLASS,
    boundary('  static getDerivedStateFromError(error: unknown): error is Error { return true }')],
]
const rf83Legit = (...ids: string[]) => RF83_LEGIT.filter(([label]) => ids.some((id) => label.startsWith(`${id} `)))
/** Primeiro trecho de cada problema (arquivo:linha: motivo), sem a dica de conserto. */
const rf83Head = (problems: string[]) => problems.map((problem) => problem.split(';')[0])

test('REL-FIX-083 AC1: chave computada sem nome de texto no padrão da fronteira do Next falha fechado', () => {
  for (const [file, next] of [[RF70_NEXT_TS, nextTs], [RF70_NEXT_TSX, nextTsx]] as const) {
    assertAccused([
      [`1a { error, [('error')]: e } (${file})`, file, next("{ error, [('error')]: e }", 'e.message')],
      [`1b { error, ['error' as const]: e } (${file})`, file, next("{ error, ['error' as const]: e }", 'e.message')],
      [`1c { error, ['err' + 'or']: e } (${file})`, file, next("{ error, ['err' + 'or']: e }", 'e.message')],
      [`1d { [('error')]: e, error } (${file})`, file, next("{ [('error')]: e, error }", 'e.message')],
      [`1e { [('error')]: e } sem error literal (${file})`, file, next("{ [('error')]: e }", 'e.message')],
      [`1g { error, [K]: e } com const K = 'error' (${file})`, file,
        mutate(next('{ error, [K]: e }', 'e.message'), "'use client'\n", "'use client'\nconst K = 'error'\n")],
    ], NEXT_COMPUTED_KEY_PROBLEM)
  }
  // Arquivo e linha do elemento, e só o motivo novo (o e com chave computada não vira variável de erro).
  assert.deepEqual(rf83Head(errorUseProblems(RF70_NEXT_TSX,
    "'use client'\nexport default function E({\n  error,\n  [('error')]: e,\n}: { error: Error & { digest?: string } }) {\n  return <p>{e.message}</p>\n}\n")),
  [`${RF70_NEXT_TSX}:4: ${NEXT_COMPUTED_KEY_PROBLEM}`], 'linha do elemento')
  assertClean([...rf83Legit('R-L16')])
  // ['error']: e segue lido como error (caso 4e da REL-FIX-070), sem o motivo novo.
  const literalKey = errorUseProblems(RF70_NEXT_TSX, nextTsx("{ error, ['error']: e }", 'e.message'))
  assert.ok(literalKey.some((problem) => problem.includes('uso não permitido de e: e.message')), literalKey.join('\n'))
  assert.ok(!literalKey.some((problem) => problem.includes(NEXT_COMPUTED_KEY_PROBLEM)), literalKey.join('\n'))
  // O fonte real das duas fronteiras do Next continua sem achado.
  assert.deepEqual(errorUseProblems(NEXT_ERROR, read(NEXT_ERROR)), [], NEXT_ERROR)
  assert.deepEqual(errorUseProblems(NEXT_GLOBAL_ERROR, read(NEXT_GLOBAL_ERROR)), [], NEXT_GLOBAL_ERROR)
})

test('REL-FIX-083 AC2: carregador de módulo por apelido falha fechado (require como valor, createRequire, module.require, espalhamento)', () => {
  const pkg = "'react-error-boundary'"
  const nodeModule = "from 'node:module'"
  assertAccused([
    ['2a createRequire(import.meta.url)(…)', RF41_MODULE, `import { createRequire } ${nodeModule}\nexport const m = createRequire(import.meta.url)(${pkg})\n`],
    ['2c const req = require', RF41_MODULE, `const req = require\nexport const m = req(${pkg})\n`],
    ['2d require.call(null, …)', RF41_MODULE, `export const m = require.call(null, ${pkg})\n`],
    ['2e Reflect.apply(require, null, […])', RF41_MODULE, `export const m = Reflect.apply(require, null, [${pkg}])\n`],
    ['2f require(...[…])', RF41_MODULE, `export const m = require(...[${pkg}])\n`],
    ['2f (require)(...[…]) com a chamada entre parênteses', RF41_MODULE, `export const m = (require)(...[${pkg}])\n`],
    ['2g (0, require)(…)', RF41_MODULE, `export const m = (0, require)(${pkg})\n`],
    ['2h (0, module.require)(…)', RF41_MODULE, `export const m = (0, module.require)(${pkg})\n`],
    ['2i const load = module.require', RF41_MODULE, `const load = module.require\nexport const m = load(${pkg})\n`],
    ['2j require.apply(null, […])', RF41_MODULE, `export const m = require.apply(null, [${pkg}])\n`],
    ['2k require.bind(null)(…)', RF41_MODULE, `export const m = require.bind(null)(${pkg})\n`],
    ['2l import { createRequire as cr }', RF41_MODULE, `import { createRequire as cr } ${nodeModule}\nexport const m = cr(import.meta.url)(${pkg})\n`],
    ['2m nm.createRequire', RF41_MODULE, `import * as nm ${nodeModule}\nexport const m = nm.createRequire(import.meta.url)(${pkg})\n`],
    ['2n const { require: r } = module', RF41_MODULE, `const { require: r } = module\nexport const m = r(${pkg})\n`],
    ['2p module.require.call(null, …)', RF41_MODULE, `export const m = module.require.call(null, ${pkg})\n`],
    ['2q [require].map((r) => r(…))', RF41_MODULE, `export const m = [require].map((r) => r(${pkg}))\n`],
    ['2r Function.prototype.call.call(require, null, …)', RF41_MODULE, `export const m = Function.prototype.call.call(require, null, ${pkg})\n`],
    ['2s ((r) => r(…))(require)', RF41_MODULE, `export const m = ((r: NodeRequire) => r(${pkg}))(require)\n`],
    ['2t export const m = require (sem o pacote)', RF41_MODULE, 'export const m = require\n'],
    ["PO1 const load = module[('require')]", RF41_MODULE, `const load = module[('require')]\nexport const m = load(${pkg})\n`],
    ['PO2 const load = (module).require', RF41_MODULE, `const load = (module).require\nexport const m = load(${pkg})\n`],
    ['PO2 const load = (module as NodeModule).require', RF41_MODULE, `const load = (module as NodeModule).require\nexport const m = load(${pkg})\n`],
    ['PO2 const load = module!.require', RF41_MODULE, `const load = module!.require\nexport const m = load(${pkg})\n`],
    ["PO3 const { [('require')]: r } = module", RF41_MODULE, `const { [('require')]: r } = module\nexport const m = r(${pkg})\n`],
    ['PO3 com template sem substituição', RF41_MODULE, `const { [(\`require\`)]: r } = module\nexport const m = r(${pkg})\n`],
    ["PO4 nm['createRequire'](import.meta.url)(…)", RF41_MODULE, `import * as nm ${nodeModule}\nexport const m = nm['createRequire'](import.meta.url)(${pkg})\n`],
    ["PO5 const { 'createRequire': cr } = await import('node:module')", RF41_MODULE,
      `const { 'createRequire': cr } = await import('node:module')\nexport const m = cr(import.meta.url)(${pkg})\n`],
    ["PO6 import { 'createRequire' as cr }", RF41_MODULE, `import { 'createRequire' as cr } ${nodeModule}\nexport const m = cr(import.meta.url)(${pkg})\n`],
    // TEST-RF83-01: desestruturação por atribuição (o require é PropertyAssignment, não BindingElement).
    ['2u ({ require: box.r } = module)', RF41_MODULE,
      `const box: { r?: (id: string) => unknown } = {}\n;({ require: box.r } = module)\nexport const m = box.r?.(${pkg})\n`],
    ["2v ({ 'require': r } = module)", RF41_MODULE,
      `let r: (id: string) => unknown = String\n;({ 'require': r } = module)\nexport const m = r(${pkg})\n`],
    ['2w for ({ require: r } of [module])', RF41_MODULE,
      `let r!: (id: string) => unknown\nfor ({ require: r } of [module]) break\nexport const m = r(${pkg})\n`],
  ], LOADER_PROBLEM)
  // Arquivo e linha do apelido, e só o motivo novo.
  assert.deepEqual(rf83Head(errorUseProblems(RF41_MODULE, 'export const a = 1\n\nexport const req = require\n')),
    [`${RF41_MODULE}:3: ${LOADER_PROBLEM}`], 'linha do apelido')
  assertClean([...rf70Legit('R-L9', 'R-L10'), ...rf83Legit('R-L17')])
})

test('REL-FIX-083 AC3: typeof error como anotação inteira e o predicado error is Error passam nas fronteiras', () => {
  assertClean([...rf83Legit('R-L15', 'R-L18')])
  // O caso não abre burla: o uso real do erro ao lado do typeof continua acusado.
  assertAccused([
    ['getDerivedStateFromError(error): typeof error { return error }', RF41_CLASS,
      boundary('  static getDerivedStateFromError(error: unknown): typeof error { return error }')],
    ['getDerivedStateFromError(error, _x: typeof error = String(error))', RF41_CLASS,
      boundary('  static getDerivedStateFromError(error: unknown, _x: typeof error = String(error)) { return { msg: _x } }')],
  ], 'uso não permitido de error')
})

test('REL-FIX-083 AC4: o comentário de limites diz onde ampliar as três formas (L9 (4) e L10)', () => {
  const header = read('tests/unit/guardrails/erros-nos-componentes.test.ts').split('\nimport ')[0]
  assert.ok(header.includes('\n// L10. '), 'L10 fora do comentário de limites')
  const l10 = header.slice(header.indexOf('\n// L10. '))
  const l9 = header.slice(header.indexOf('\n// L9. '), header.indexOf('\n// L10. '))
  assert.ok(!l9.includes('nada a ampliar, todo elemento error'), 'L9 (4) ainda diz "nada a ampliar, todo elemento error"')
  assert.ok(l9.includes('(4)') && l9.includes('L10'), 'L9 (4) não aponta o L10')
  for (const term of ['REL-FIX-083', 'NEXT_COMPUTED_KEY_PROBLEM', 'staticName', 'LOADER_PROBLEM', 'createRequire', 'module.require', 'L8', 'L4',
    'R-L15', 'typeOnly', 'literal de texto', 'B-128', 'atribuição']) {
    assert.ok(l10.includes(term), `L10 sem "${term}"`)
  }
})

// ---------------------------------------------------------------------------
// REL-FIX-088 (B-128): o pacote proibido dentro de uma expressão no argumento de import(), require() e x.require()
// ---------------------------------------------------------------------------

const RF88_PKG = "'react-error-boundary'"
/** Chamadores carregadores (o texto antes do parêntese): loaderCall, depois dos embrulhos de unwrap. */
const RF88_CALLEES = ['import', 'require', 'module.require', '(require)', 'x.require', 'require?.', 'module.require?.'] as const
/** Cada forma é o texto entre os parênteses, com o pacote no 1º argumento (a35 leva também um 2º); todas passavam no guardrail antes da REL-FIX-088 (a1 a a33: a coluna "hoje" da REL-FIX-088; a34 a a37: REL-FIX-101; a38 a a42: REL-FIX-124, B-161). */
const RF88_ARGS: ReadonlyArray<[string, string]> = [
  ['a1 condicional com true', `true ? ${RF88_PKG} : './x'`],
  ['a2 condicional com false', `false ? './x' : ${RF88_PKG}`],
  ['a3 condicional com variável', `cond ? ${RF88_PKG} : './x'`],
  ['a4 vírgula, pacote por último', `('./x', ${RF88_PKG})`],
  ['a5 vírgula, pacote descartado (falso positivo aceito)', `(${RF88_PKG}, './ok')`],
  ['a6 vírgula com efeito na frente', `(f(), ${RF88_PKG})`],
  ['a7 não nulo sobre condicional', `(cond ? ${RF88_PKG} : './x')!`],
  ['a8 as string sobre condicional', `(cond ? ${RF88_PKG} : './x') as string`],
  ['a9 satisfies string sobre condicional', `(cond ? ${RF88_PKG} : './x') satisfies string`],
  ['a10 <string> sobre condicional', `<string>(cond ? ${RF88_PKG} : './x')`],
  ['a11 template sem substituição no condicional', "cond ? `react-error-boundary` : './x'"],
  ['a12 concatenação com vazio à direita', `${RF88_PKG} + ''`],
  ['a13 concatenação com vazio à esquerda', `'' + ${RF88_PKG}`],
  ['a14 OU lógico, pacote à esquerda', `${RF88_PKG} || './x'`],
  ['a15 OU lógico, pacote à direita', `'./x' || ${RF88_PKG}`],
  ['a16 OU lógico com variável', `v || ${RF88_PKG}`],
  ['a17 ?? com pacote à esquerda', `${RF88_PKG} ?? './x'`],
  ['a18 ?? com variável', `v ?? ${RF88_PKG}`],
  ['a19 seta invocada na hora', `(() => ${RF88_PKG})()`],
  ['a20 function invocada na hora', `(function () { return ${RF88_PKG} })()`],
  ['a21 índice de array', `[${RF88_PKG}][0]`],
  ['a22 propriedade de objeto', `({ a: ${RF88_PKG} }).a`],
  ['a23 template com substituição', '`${' + RF88_PKG + '}`'],
  ['a24 String(…)', `String(${RF88_PKG})`],
  ['a25 array e join', `[${RF88_PKG}].join('')`],
  ['a26 trim()', `${RF88_PKG}.trim()`],
  ['a27 subcaminho no condicional', "cond ? 'react-error-boundary/dist/x' : './x'"],
  ['a28 anotação de tipo com o pacote', `v as ${RF88_PKG}`],
  ['a29 template marcado', 'String.raw`react-error-boundary`'],
  ['a30 cabeça de template com substituição', "`react-error-boundary${''}`"],
  ['a31 cauda de template com substituição', "`${''}react-error-boundary`"],
  ['a32 meio de template com substituição', "`${''}react-error-boundary${''}`"],
  ['a33 cabeça de template que monta outro nome (custo aceito, L11)', "`react-error-boundary${'-x'}`"],
  ['a34 cabeça de template com o y escrito como escape', "`react-error-boundar\\u{79}${''}`"],
  ['a35 condicional e um 2º argumento', `cond ? ${RF88_PKG} : './x', {}`],
  ['a36 pacote como pedaço de caminho local, em template (custo aceito, L11)', "`./${'react-error-boundary'}-docs`"],
  ['a37 pacote como pedaço de caminho local, em concatenação (custo aceito, L11)', `'./x/' + ${RF88_PKG}`],
  ['a38 cauda de template com o y escrito como escape', "`${''}react-error-boundar\\u{79}`"],
  ['a39 literal de texto com o y escrito como escape, no condicional', "cond ? 'react-error-boundar\\u0079' : './x'"],
  ['a40 meio de template com o y escrito como escape', "`${''}react-error-boundar\\u{79}${''}`"],
  ['a41 template sem substituição com o y escrito como escape, no condicional', "cond ? `react-error-boundar\\u{79}` : './x'"],
  ['a42 template marcado com o y escrito como escape (custo aceito, L11)', "String.raw`react-error-boundar\\u{79}`"],
]
const rf88 = (callee: string, arg: string) => `export const m = ${callee}(${arg})\n`

test('REL-FIX-088 AC1: o pacote dentro de uma expressão no 1º argumento de import(), require() e x.require() reprova, um problema por chamada', () => {
  assertAccused(RF88_ARGS.flatMap(([id, arg]) => RF88_CALLEES.map((callee): [string, string, string] => [`${id} em ${callee}(…)`, RF41_MODULE, rf88(callee, arg)])), LOADER_ARGUMENT_PROBLEM)
  // Arquivo e linha da chamada (não do literal), e um só problema por chamada mesmo com o pacote duas vezes.
  assert.deepEqual(rf83Head(errorUseProblems(RF41_MODULE, `export const a = 1\n\nexport const m = import(\n  cond\n    ? ${RF88_PKG}\n    : ${RF88_PKG},\n)\n`)),
    [`${RF41_MODULE}:3: ${LOADER_ARGUMENT_PROBLEM}`], 'linha da chamada e um problema só')
  // Uma chamada carregadora dentro de outra: um problema por chamada (custo aceito, L11).
  assert.equal(errorUseProblems(RF41_MODULE, `export const m = import(import(${RF88_PKG}))\n`).length, 2, 'import(import(pacote))')
  // A regra não depende do caminho nem da extensão: vale em fronteira do Next e em .tsx.
  assertAccused([
    ['import(cond ? pacote : x) em src/app/x/error.ts', RF70_NEXT_TS, rf88('import', `cond ? ${RF88_PKG} : './x'`)],
    ['import(cond ? pacote : x) em .tsx', 'src/components/x/reexporta.tsx', rf88('import', `cond ? ${RF88_PKG} : './x'`)],
  ], LOADER_ARGUMENT_PROBLEM)
})

test('REL-FIX-088 AC2: o que não carrega o pacote segue limpo, e o literal sozinho segue com um problema só (REL-FIX-070 AC5)', () => {
  assertClean([
    ["c1 import(cond ? './a' : './b')", RF41_MODULE, rf88('import', "cond ? './a' : './b'")],
    ['c2 import com template com substituição de outro nome', RF41_MODULE, 'export const m = import(`./x/${n}`)\n'],
    ['c3 import(x) com variável', RF41_MODULE, rf88('import', 'x')],
    ['c4 outro pacote com prefixo parecido no condicional', RF41_MODULE, rf88('import', "cond ? 'react-error-boundary-x' : './x'")],
    ['c5 require com outro pacote no OU lógico', RF41_MODULE, rf88('require', "v || 'react-error-boundary-x'")],
    ['c6 o pacote em condicional fora de chamada carregadora', RF41_MODULE, `export const o = { lib: ${RF88_PKG}, p: cond ? ${RF88_PKG} : './x' }\n`],
    ['c7 o pacote como texto de chave computada fora de chamada', RF41_MODULE, `export const o = { [${RF88_PKG}]: 1 }\n`],
    ['c8 o pacote em expressão no argumento de chamada que não carrega módulo', RF41_MODULE, rf88('pick', `cond ? ${RF88_PKG} : './x'`)],
    ...rf70Legit('R-L9', 'R-L10'),
    ...rf83Legit('R-L17'),
  ])
  assert.deepEqual(rf83Head(errorUseProblems(RF41_MODULE, `export const a = 1\n\nexport const m = import(${RF88_PKG} as string)\n`)),
    [`${RF41_MODULE}:3: ${RF70_MODULE_PROBLEM}`], 'o literal sozinho: um problema, com o motivo da REL-FIX-070')
  assert.deepEqual(rf83Head(errorUseProblems(RF41_MODULE, rf88('require', RF88_PKG))), [`${RF41_MODULE}:1: ${RF70_MODULE_PROBLEM}`], 'require(pacote)')
})

test('REL-FIX-088 AC3: os limites declarados no L11 seguem passando (se algum passar a reprovar, o L11 muda junto)', () => {
  assertClean([
    ['l1 o pacote em variável (L8)', RF41_MODULE, `const p = ${RF88_PKG}\nexport const m = import(p)\n`],
    ['l2 o pacote montado por concatenação (L8)', RF41_MODULE, "export const m = import('react-' + 'error-boundary')\n"],
    ['l3 o pacote montado por template com substituição (L8)', RF41_MODULE, 'export const m = import(`react-error-${\'boundary\'}`)\n'],
    ['l4 ajudante do projeto que repassa o texto ao import', RF41_MODULE, `const load = (p: string) => import(p)\nexport const m = load(${RF88_PKG})\n`],
    ['l5 o pacote em tipo de importação, sem chamada', RF41_MODULE, `export type T = import(${RF88_PKG}).ErrorBoundary\nexport type U = typeof import(${RF88_PKG})\n`],
    ['l6 o pacote no 2º argumento de import() (o 1º é variável)', RF41_MODULE, `export const m = import(x, { with: { t: ${RF88_PKG} } })\n`],
    ['l7 o nome em expressão regular (B-155)', RF41_MODULE, 'export const m = import(/react-error-boundary/.source)\n'],
    ['l8 o nome em texto JSX (B-155)', 'src/components/x/reexporta.tsx', 'export const m = import(String((<>react-error-boundary</>).props.children))\n'],
    ['l9 o pacote em enum declarado antes', RF41_MODULE, `enum E { P = ${RF88_PKG} }\nexport const m = import(E.P)\n`],
    ['l10 o pacote em objeto declarado antes', RF41_MODULE, `const o = { p: ${RF88_PKG} }\nexport const m = import(o.p)\n`],
    ['l11 o caminho de node_modules fora da forma simples (B-196)', RF41_MODULE, "export const a = import('../../../node_modules//react-error-boundary')\nexport const b = import('../../../node_modules/./react-error-boundary')\nexport const c = import('../../../node_modules/x/../react-error-boundary')\nexport const d = import('..\\\\..\\\\..\\\\node_modules\\\\react-error-boundary')\n"],
  ])
})

test('REL-FIX-088 AC4: o comentário de limites diz o que a REL-FIX-088 fecha e o que fica fora (L10 (2) e L11)', () => {
  const header = read('tests/unit/guardrails/erros-nos-componentes.test.ts').split('\nimport ')[0]
  assert.ok(header.includes('\n// L11. '), 'L11 fora do comentário de limites')
  const l10 = header.slice(header.indexOf('\n// L10. '), header.indexOf('\n// L11. '))
  const l11 = header.slice(header.indexOf('\n// L11. '))
  assert.ok(!l10.includes("import(true ? pacote : './x'), B-128)"), 'L10 (2) ainda põe o pacote em expressão entre os que ficam fora')
  assert.ok(l10.includes('não fica mais fora') && l10.includes('LOADER_ARGUMENT_PROBLEM') && l10.includes('L11'), 'L10 (2) não aponta o L11')
  // Cada trecho, ao menos tantas vezes quanto o L11 traz hoje: tirar uma de várias ocorrências não pode deixar o teste verde.
  const L11_TERMS: ReadonlyArray<[string, number]> = [['REL-FIX-088', 1], ['B-128', 1], ['L9', 1], ['LOADER_ARGUMENT_PROBLEM', 2], ['loaded', 1], ['loaderCall', 1],
    ['REL-FIX-041 AC4', 1], ['REL-FIX-070 AC5', 1], ['ajudante', 1], ['tipo de importação', 1], ['2º argumento', 1], ['L8', 1], ['import(import(pacote))', 1],
    ['pedaço de template', 1], ['expressão regular', 1], ['texto JSX', 1], ['fora do 1º argumento', 1], ['B-155', 2], ['B-156', 1], ['caminho local', 1], ['pasta node_modules', 1], ['template marcado', 1], ['B-196', 1]]
  for (const [term, min] of L11_TERMS) {
    const found = l11.split(term).length - 1
    assert.ok(found >= min, `L11 com "${term}" ${found} vez(es); o mínimo é ${min}`)
  }
})

// ---------------------------------------------------------------------------
// REL-FIX-089 (B-130): carregador por apelido, as amostras que faltavam, o espalhamento de objeto e os custos do L10 (2)
// ---------------------------------------------------------------------------

/** Trechos que o L10 (2) tem de trazer (cada um aparece uma vez no L10). */
const RF89_L10_TERMS = ['espalhamento de array ou de objeto', 'const m = module; const { require: r } = m', 'set require(v)', 'get require() que o devolve', 'REL-FIX-089', 'B-130',
  'const { require: r } = rules', 'porque a regra não lê de onde vem o valor', 'a ligação chamada require (const { require } = props)', 'assinatura de método em tipo (interface e tipo literal)',
  'isentar o nome em assinatura de método em tipo, acessor ou membro de enum',
  'const load = m.require.bind(m) e load(pacote) passam',
  'o alvo embrulhado também reprova']
const RF89_PKG = "'react-error-boundary'"
/** Destino das atribuições desestruturadas (membro de objeto, para o prefer-const do lint ficar quieto). */
const RF89_BOX = 'const box: { r?: (id: string) => unknown } = {}\n'
/** Problemas do módulo de teste até o primeiro `;`, da fonte dada (arquivo:linha: motivo). */
const rf89Head = (source: string) => rf83Head(errorUseProblems(RF41_MODULE, source))

test('REL-FIX-089 AC1: o carregador por apelido falha fechado também na chave de texto, no espalhamento em module.require, no acessor e na assinatura de método que guardam o apelido de module, no array, no aninhado e no espalhamento de objeto', () => {
  assertAccused([
    ["1a const { 'require': r } = module", RF41_MODULE, `const { 'require': r } = module\nexport const m = r(${RF89_PKG})\n`],
    ["1b module.require(...['./x'])", RF41_MODULE, "export const m = module.require(...['./x'])\n"],
    ['1c const { require } = module', RF41_MODULE, "const { require } = module\nexport const m = require('./x')\n"],
    // 1d e 1e entregam o carregador pelo apelido de module (limite do L10 (2)); só o nome require do acessor ou da assinatura as acusa.
    ['1d get require() que devolve o apelido de module', RF41_MODULE,
      `class K { get require() { const m = module; return m.require.bind(m) } }\nconst load = new K().require\nexport const m = load(${RF89_PKG})\n`],
    ['1e interface com require(id) que tipa o apelido de module', RF41_MODULE,
      `interface Loader { require(id: string): unknown }\nconst m = module\nconst o: Loader = { require: m.require.bind(m) }\nconst load = o.require\nexport const x = load(${RF89_PKG})\n`],
    ['3a [{ require: box.r }] = [module]', RF41_MODULE, `${RF89_BOX};[{ require: box.r }] = [module]\nexport const m = box.r?.(${RF89_PKG})\n`],
    ['3b for ([{ require: box.r }] of [[module]])', RF41_MODULE, `${RF89_BOX}for ([{ require: box.r }] of [[module]]) break\nexport const m = box.r?.(${RF89_PKG})\n`],
    ['3c [...[{ require: box.r }]] = [module]', RF41_MODULE, `${RF89_BOX};[...[{ require: box.r }]] = [module]\nexport const m = box.r?.(${RF89_PKG})\n`],
    ['3d ({ a: { require: box.r } } = { a: module })', RF41_MODULE, `${RF89_BOX};({ a: { require: box.r } } = { a: module })\nexport const m = box.r?.(${RF89_PKG})\n`],
    // 3e e 3f: o `tsc` recusa as duas (TS2364 e TS2491) e o Node não entrega o carregador (3e dá SyntaxError; 3f roda e deixa box.r sem valor); acusadas mesmo assim, como as irmãs 3a a 3d.
    ['3e [({ require: box.r })] = [module]', RF41_MODULE, `${RF89_BOX};[({ require: box.r })] = [module]\nexport const m = box.r?.(${RF89_PKG})\n`],
    ['3f for ({ require: box.r } in o)', RF41_MODULE, `${RF89_BOX}const o = { a: 1 }\nfor ({ require: box.r } in o) break\nexport const m = box.r?.(${RF89_PKG})\n`],
    ['4a ({ ...{ require: box.r } } = module)', RF41_MODULE, `${RF89_BOX};({ ...{ require: box.r } } = module)\nexport const m = box.r?.(${RF89_PKG})\n`],
    ['4b for ({ ...{ require: box.r } } of [module])', RF41_MODULE, `${RF89_BOX}for ({ ...{ require: box.r } } of [module]) break\nexport const m = box.r?.(${RF89_PKG})\n`],
    ['4c [{ ...{ ...{ require: box.r } } }] = [module]', RF41_MODULE, `${RF89_BOX};[{ ...{ ...{ require: box.r } } }] = [module]\nexport const m = box.r?.(${RF89_PKG})\n`],
    // m1 a m4: o alvo embrulhado em as, satisfies, ! ou <T> (o tsc recusa, TS2364; // @ts-expect-error com motivo cala o tsc e passa no eslint; // @ts-ignore e // @ts-nocheck também calam o tsc, mas o eslint os recusa) é acusado como as irmãs 3a a 3f (B-148); m5 a m8: o embrulho acima do array ou do objeto aninhado, não colado no objeto literal (B-189).
    ['m1 [{ require: box.r } as never] = [module]', RF41_MODULE, `${RF89_BOX};[{ require: box.r } as never] = [module]\nexport const m = box.r?.(${RF89_PKG})\n`],
    ['m2 [{ require: box.r } satisfies object] = [module]', RF41_MODULE, `${RF89_BOX};[{ require: box.r } satisfies object] = [module]\nexport const m = box.r?.(${RF89_PKG})\n`],
    ['m3 [{ require: box.r }!] = [module]', RF41_MODULE, `${RF89_BOX};[{ require: box.r }!] = [module]\nexport const m = box.r?.(${RF89_PKG})\n`],
    ['m4 [<never>{ require: box.r }] = [module]', RF41_MODULE, `${RF89_BOX};[<never>{ require: box.r }] = [module]\nexport const m = box.r?.(${RF89_PKG})\n`],
    ['m5 ([{ require: box.r }] as never) = [module]', RF41_MODULE, `${RF89_BOX};([{ require: box.r }] as never) = [module]\nexport const m = box.r?.(${RF89_PKG})\n`],
    ['m6 [{ require: box.r }]! = [module]', RF41_MODULE, `${RF89_BOX};[{ require: box.r }]! = [module]\nexport const m = box.r?.(${RF89_PKG})\n`],
    ['m7 ({ a: { require: box.r } } satisfies object) = { a: module }', RF41_MODULE, `${RF89_BOX};({ a: { require: box.r } } satisfies object) = { a: module }\nexport const m = box.r?.(${RF89_PKG})\n`],
    ['m8 (<never>[{ require: box.r }]) = [module]', RF41_MODULE, `${RF89_BOX};(<never>[{ require: box.r }]) = [module]\nexport const m = box.r?.(${RF89_PKG})\n`],
  ], LOADER_PROBLEM)
})

test('REL-FIX-089 AC2: o problema do carregador traz a linha do nó que reprova, não a do pai', () => {
  assert.deepEqual(rf89Head('export const a = [\n  1,\n  require,\n]\n'), [`${RF41_MODULE}:3: ${LOADER_PROBLEM}`], 'require em linha própria')
  assert.deepEqual(rf89Head('export const a = {\n  load:\n    module.require,\n}\n'), [`${RF41_MODULE}:3: ${LOADER_PROBLEM}`], 'module.require em linha própria')
  assert.deepEqual(rf89Head('declare const createRequire: unknown\nexport const a = [\n  1,\n  createRequire,\n]\n'), [`${RF41_MODULE}:1: ${LOADER_PROBLEM}`, `${RF41_MODULE}:4: ${LOADER_PROBLEM}`], 'createRequire em linha própria')
  assert.deepEqual(rf89Head("export const a = [\n  1,\n  module.require(...['./x']),\n]\n"), [`${RF41_MODULE}:3: ${LOADER_PROBLEM}`], 'chamada com argumento espalhado em linha própria')
  assert.deepEqual(rf89Head(`const {\n  require: r,\n} = module\nexport const m = r(${RF89_PKG})\n`), [`${RF41_MODULE}:2: ${LOADER_PROBLEM}`], 'elemento da desestruturação em linha própria')
  assert.deepEqual(rf89Head(`export const a = 1\n\n${RF89_BOX};({\n  require: box.r,\n} = module)\n`), [`${RF41_MODULE}:5: ${LOADER_PROBLEM}`], 'propriedade do objeto alvo em linha própria')
})

test('REL-FIX-089 AC3: o que o carregador por apelido deixa passar, e os custos que seguem declarados no L10 (2)', () => {
  assertClean([
    ["l1 { 'require': true }", RF41_MODULE, "export const o = { 'require': true }\n"],
    ['l2 submodule.require como valor', RF41_MODULE, 'declare const submodule: { require: number }\nexport const v = submodule.require\n'],
    ['l3 for (x of [{ require: 11 }]) e for (k in { require: 12 })', RF41_MODULE,
      "let x: unknown\nfor (x of [{ require: 11 }]) break\nlet k = ''\nfor (k in { require: 12 }) break\nexport const m = [x, k]\n"],
    ['l4 ({ require: true }) instanceof Object', RF41_MODULE, 'export const b = ({ require: true }) instanceof Object\n'],
    ['l5 objeto espalhado fora do alvo de atribuição', RF41_MODULE, 'let p = {}\np = { ...{ require: 1 } }\nexport const o = { ...{ require: 1 }, p }\n'],
    ['l6 método e propriedade chamados require', RF41_MODULE,
      'export const o = { require() { return 1 } }\nexport class C { require() { return 1 } }\nexport class D { require = true }\nexport type T = { require: boolean }\n'],
    // l7 e l7b: o apelido de module entrega o carregador e passa (limite declarado no L10 (2), B-173); viram acusadas quando a brecha for fechada (B-181). A desestruturação (c5) e o acessor (1d) acusam o apelido só pelo nome require.
    ['l7 const m = module; const load = m.require.bind(m); load(pacote)', RF41_MODULE, `const m = module\nconst load = m.require.bind(m)\nexport const x = load(${RF89_PKG})\n`],
    ['l7b m.require.call(m, pacote)', RF41_MODULE, `const m = module\nexport const x = m.require.call(m, ${RF89_PKG})\n`],
  ])
  // Custos aceitos (L10 (2)): reprovam, com o motivo do carregador; o objeto de onde vem a propriedade não é lido.
  assertAccused([
    ['c1 function Field({ require: isRequired })', RF41_MODULE, 'export function Field({ require: isRequired }: { require: boolean }) { return isRequired }\n'],
    ['c2 const { require: r } = rules', RF41_MODULE, 'const rules = { require: true }\nconst { require: r } = rules\nexport const m = r\n'],
    ['c3 ({ require: r } = rules)', RF41_MODULE, 'const rules = { require: true }\nlet r = false\n;({ require: r } = rules)\nexport const m = r\n'],
    ['c4 const { require } = props', RF41_MODULE, 'const props = { require: true }\nconst { require } = props\nexport const m = require\n'],
    // O motivo de o receptor não ser lido: com um apelido de module a mesma desestruturação entrega o carregador.
    ['c5 const m = module; const { require: r } = m', RF41_MODULE, `const m = module\nconst { require: r } = m\nexport const x = r(${RF89_PKG})\n`],
    // O nome require em assinatura de método, acessor e membro de enum segue reprovando: com o nome isento, 1d e 1e (e as mesmas formas com set require(v) ou membro de enum) passariam e entregam o carregador.
    ['c6 assinatura de método require(campo)', RF41_MODULE, 'export interface Regras { require(campo: string): boolean }\n'],
    ['c6b assinatura de método require(campo) em tipo literal', RF41_MODULE, 'export type Regras = { require(campo: string): boolean }\n'],
    ['c7 get require()', RF41_MODULE, 'export class Regra { get require() { return true } }\n'],
    ['c8 set require(v)', RF41_MODULE, 'export class Regra { set require(v: boolean) { void v } }\n'],
    ['c9 enum Nivel { require = 1 }', RF41_MODULE, 'export enum Nivel { require = 1 }\n'],
  ], LOADER_PROBLEM)
})

test('REL-FIX-089 AC4: o comentário de limites (L10 (2)) diz o que a REL-FIX-089 fecha, o que passa e o que segue como custo', () => {
  const header = read('tests/unit/guardrails/erros-nos-componentes.test.ts').split('\nimport ')[0]
  const l10 = header.slice(header.indexOf('\n// L10. '), header.indexOf('\n// L11. '))
  assert.ok(!l10.includes('reduzir esses custos é a B-130'), 'L10 (2) ainda manda reduzir os custos na B-130')
  // Cada trecho aparece uma vez: tirar uma de duas ocorrências não pode deixar o teste verde.
  for (const term of RF89_L10_TERMS) assert.equal(l10.split(term).length - 1, 1, `L10 (2) sem "${term}" ou com o trecho mais de uma vez`)
})
