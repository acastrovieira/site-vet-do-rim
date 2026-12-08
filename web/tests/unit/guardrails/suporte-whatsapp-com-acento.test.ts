// Guardrails textuais: este arquivo lê código, SQL, YAML ou JSON como texto e NÃO executa
// código de `src/`. Não conta para a cobertura (ITER-004 AC3, AC6).
// Não importa nada de `src/`, `scripts/` nem `supabase/functions/` em tempo de execução
// (só `node:*` e `typescript` para AST); conferido por guardrails-sem-import.test.ts.
// Tema: texto pronto do WhatsApp do botão "Falar com suporte" do envio de laudo com acento
// (LAB-FIX-015, B-64). Lê `SUPPORT_HREF` de `LaudoUploader.tsx` por AST, monta o link com o mesmo
// `encodeURIComponent` e compara o texto decodificado por igualdade.
//
// Limite declarado (AC3 e D6 da LAB-FIX-015): o número do link é comparado com o de
// `WhatsAppFloat.tsx`; trocar o número nos dois arquivos ao mesmo tempo passa aqui. Ao mudar o
// número, atualizar os dois e conferir `Footer.tsx` e `HeroSection.tsx` à mão. Se `SUPPORT_HREF`
// for extraída ou o componente for dividido (D-04), migrar este teste para importar o módulo novo.
//
// REL-FIX-042 (B-77): o `href={SUPPORT_HREF}` é resolvido pelo TypeChecker (programa em memória) e
// tem de se ligar a uma `const` de nível superior; `encodeURIComponent` não pode ter declaração no
// arquivo. Limites declarados (D6): atributo espalhado com `href` depois do `href` (S08b) e `onClick`
// que desvia o link (S09) não são vistos aqui; a atribuição fica com `const` + typecheck (D3).
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'
import ts from 'typescript'

const webRoot = resolve(import.meta.dirname, '../../..')
const UPLOADER = 'src/components/lab/LaudoUploader.tsx'
const FLOAT = 'src/components/marketing/WhatsAppFloat.tsx'

// Escapes de propósito: nenhum editor ou normalizador troca a forma sem o teste ver (AC4).
const A_AGUDO = '\u00e1'
const A_TIL = '\u00e3'
const TEXTO_ESPERADO =
  'Ol\u00e1! Tive uma falha ao processar um laudo no Lab Evolution e preciso de suporte. ' +
  'N\u00e3o enviarei dados do paciente por aqui.'
const COMBINANTES = /[\u0301\u0303]/
const INICIO_DO_LINK = /^https:\/\/wa\.me\/(\d+)\?text=$/

function ler(relativo: string): string {
  return readFileSync(resolve(webRoot, relativo), 'utf8')
}

function parse(arquivo: string, source: string): ts.SourceFile {
  return ts.createSourceFile(arquivo, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
}

type Suporte = {
  problemas: string[]
  numero?: string
  literal?: string
  href?: string
}

// Programa em memória de um arquivo só (REL-FIX-042, D2): `noLib`, `noResolve`, host escrito à mão
// sem `ts.sys`; nenhuma leitura de disco nem de rede. Serve só para perguntar ao TypeChecker a que
// declaração um identificador se liga.
function programa(arquivo: string, source: string): { sf: ts.SourceFile; checker: ts.TypeChecker } {
  const nome = `/memoria/${arquivo.replace(/[\\/]/g, '_')}`
  const sfMemoria = ts.createSourceFile(nome, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const opcoes: ts.CompilerOptions = {
    noLib: true,
    noResolve: true,
    types: [],
    jsx: ts.JsxEmit.Preserve,
    target: ts.ScriptTarget.Latest,
  }
  const host: ts.CompilerHost = {
    getSourceFile: (f) => (f === nome ? sfMemoria : undefined),
    getDefaultLibFileName: () => '/memoria/lib.d.ts',
    writeFile: () => undefined,
    getCurrentDirectory: () => '/memoria',
    getCanonicalFileName: (f) => f,
    useCaseSensitiveFileNames: () => true,
    getNewLine: () => '\n',
    fileExists: (f) => f === nome,
    readFile: (f) => (f === nome ? source : undefined),
  }
  const prog = ts.createProgram([nome], opcoes, host)
  const sf = prog.getSourceFile(nome)
  assert.ok(sf, `${arquivo}: programa em memória sem o arquivo`)
  return { sf, checker: prog.getTypeChecker() }
}

function nomesDeLigacao(nome: ts.BindingName): string[] {
  if (ts.isIdentifier(nome)) return [nome.text]
  return nome.elements.flatMap((e) => (ts.isBindingElement(e) ? nomesDeLigacao(e.name) : []))
}

// Nomes de valor declarados no nível superior (variável, também por desestruturação, função, classe,
// enum, namespace e import). Pega a segunda declaração no topo, que tem símbolo próprio (P05).
function nomesNoTopo(sf: ts.SourceFile): string[] {
  return sf.statements.flatMap((st): string[] => {
    if (ts.isVariableStatement(st)) return st.declarationList.declarations.flatMap((d) => nomesDeLigacao(d.name))
    if (ts.isFunctionDeclaration(st) || ts.isClassDeclaration(st)) return st.name ? [st.name.text] : []
    if (ts.isEnumDeclaration(st)) return [st.name.text]
    if (ts.isModuleDeclaration(st)) return ts.isIdentifier(st.name) ? [st.name.text] : []
    if (ts.isImportEqualsDeclaration(st)) return [st.name.text]
    if (ts.isImportDeclaration(st) && st.importClause) {
      const { name, namedBindings } = st.importClause
      const nomes = name ? [name.text] : []
      if (namedBindings && ts.isNamespaceImport(namedBindings)) nomes.push(namedBindings.name.text)
      if (namedBindings && ts.isNamedImports(namedBindings)) nomes.push(...namedBindings.elements.map((e) => e.name.text))
      return nomes
    }
    return []
  })
}

const PALAVRA_DA_DECLARACAO: Partial<Record<number, string>> = {
  [ts.NodeFlags.None]: 'var',
  [ts.NodeFlags.Let]: 'let',
  [ts.NodeFlags.Using]: 'using',
  [ts.NodeFlags.AwaitUsing]: 'await using',
}

// Detector único (AC1, AC2, AC4): usado no arquivo real e nas amostras do autoteste (AC6) e da
// REL-FIX-042 (AC4, AC4b). As mensagens citam o tipo do nó, nunca o valor, o link nem o número.
function lerSuporte(arquivo: string, source: string): Suporte {
  const { sf, checker } = programa(arquivo, source)
  const problemas: string[] = []
  const usos: ts.Identifier[] = []
  const visitar = (node: ts.Node) => {
    if (
      ts.isJsxAttribute(node) &&
      node.name.getText(sf) === 'href' &&
      node.initializer &&
      ts.isJsxExpression(node.initializer) &&
      node.initializer.expression &&
      ts.isIdentifier(node.initializer.expression) &&
      node.initializer.expression.text === 'SUPPORT_HREF'
    ) {
      usos.push(node.initializer.expression)
    }
    ts.forEachChild(node, visitar)
  }
  visitar(sf)

  if (usos.length !== 1) {
    problemas.push(`AC2 (e): ${usos.length} usos de href={SUPPORT_HREF}, esperado 1`)
    if (usos.length === 0) return { problemas }
  }
  const noTopo = nomesNoTopo(sf).filter((n) => n === 'SUPPORT_HREF').length
  if (noTopo !== 1) problemas.push(`AC2 (a): ${noTopo} declarações de SUPPORT_HREF no nível superior, esperado 1`)

  // A ligação, não o nome: a que declaração o identificador do href se liga (TEST-LF15-01).
  const ligadas = checker.getSymbolAtLocation(usos[0])?.declarations ?? []
  if (ligadas.length !== 1) {
    const tipos = ligadas.map((d) => ts.SyntaxKind[d.kind]).join(', ')
    problemas.push(`AC2 (a): ${ligadas.length} declarações ligadas ao href (${tipos}), esperado 1`)
    return { problemas }
  }
  const [decl] = ligadas
  if (!ts.isVariableDeclaration(decl) || !ts.isIdentifier(decl.name)) {
    problemas.push(`AC2 (a): o href se liga a ${ts.SyntaxKind[decl.kind]}, esperado VariableDeclaration`)
    return { problemas }
  }
  const escopo = decl.parent.flags & ts.NodeFlags.BlockScoped
  if (escopo !== ts.NodeFlags.Const) {
    problemas.push(`AC2 (a): SUPPORT_HREF é ${PALAVRA_DA_DECLARACAO[escopo] ?? 'outra declaração'}, esperado const`)
  }
  const statement = decl.parent.parent
  if (!statement || !ts.isVariableStatement(statement) || statement.parent !== sf) {
    problemas.push('AC2 (a): SUPPORT_HREF não é declaração de nível superior')
  }

  const init = decl.initializer
  if (!init || !ts.isTemplateExpression(init) || init.templateSpans.length !== 1) {
    problemas.push('AC2 (b): SUPPORT_HREF não é template literal com um trecho ${...}')
    return { problemas }
  }
  const [span] = init.templateSpans
  const cauda = span.literal.text
  if (cauda !== '') problemas.push('AC2 (b): cauda do template não é vazia')

  const chamada = span.expression
  if (
    !ts.isCallExpression(chamada) ||
    !ts.isIdentifier(chamada.expression) ||
    chamada.expression.text !== 'encodeURIComponent' ||
    chamada.arguments.length !== 1 ||
    !ts.isStringLiteralLike(chamada.arguments[0])
  ) {
    problemas.push('AC2 (c): o trecho não é encodeURIComponent com um literal de texto')
    return { problemas }
  }
  // Sem `lib` no programa, o global não tem símbolo: qualquer símbolo é sombra do arquivo (P07).
  const sombra = checker.getSymbolAtLocation(chamada.expression)?.declarations?.[0]
  if (sombra) problemas.push(`AC2 (c): encodeURIComponent se liga a ${ts.SyntaxKind[sombra.kind]} do arquivo, esperado o global`)
  const literal = (chamada.arguments[0] as ts.StringLiteralLike).text

  const inicio = INICIO_DO_LINK.exec(init.head.text)
  if (!inicio) {
    problemas.push('AC2 (d): início do template não casa https://wa.me/<dígitos>?text=')
    return { problemas, literal }
  }
  const numero = inicio[1]
  const href = `${init.head.text}${encodeURIComponent(literal)}${cauda}`

  // AC1: texto decodificado por igualdade.
  const url = new URL(href)
  const texto = url.searchParams.get('text')
  if (texto !== TEXTO_ESPERADO) problemas.push('AC1: texto decodificado diferente do esperado')

  // AC4: NFC, letras compostas, sem acento combinante.
  if (literal !== literal.normalize('NFC')) problemas.push('AC4: literal fora de NFC')
  if (COMBINANTES.test(literal)) problemas.push('AC4: literal com acento combinante')
  if (!literal.startsWith(`Ol${A_AGUDO}!`)) problemas.push('AC4: "Olá" sem U+00E1 composto')
  if (!literal.includes(`N${A_TIL}o enviarei`)) problemas.push('AC4: "Não" sem U+00E3 composto')
  if (!href.includes('%C3%A1') || !href.includes('%C3%A3')) problemas.push('AC4: link sem %C3%A1 ou %C3%A3')
  if (href.includes('%CC%81') || href.includes('%CC%83')) problemas.push('AC4: link com %CC%81 ou %CC%83')

  return { problemas, numero, literal, href }
}

function numeroDoBotaoFlutuante(): string {
  const sf = parse(FLOAT, ler(FLOAT))
  const numeros: string[] = []
  const visitar = (node: ts.Node) => {
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.name.text === 'phone' &&
      node.initializer &&
      ts.isStringLiteral(node.initializer)
    ) {
      numeros.push(node.initializer.text)
    }
    ts.forEachChild(node, visitar)
  }
  visitar(sf)
  assert.equal(numeros.length, 1, `${FLOAT}: esperado um "const phone = '...'"`)
  // Asserções booleanas de propósito: a falha não imprime o número (AC9, sem telefone em log).
  assert.equal(/^\d+$/.test(numeros[0]), true, `${FLOAT}: phone não é só dígitos`)
  return numeros[0]
}

const real = lerSuporte(UPLOADER, ler(UPLOADER))

test('AC1: o texto decodificado do link de suporte é o texto esperado, com "Olá" e "Não"', () => {
  assert.ok(real.href, `${UPLOADER}: link de SUPPORT_HREF não montado: ${real.problemas.join('; ')}`)
  const texto = new URL(real.href).searchParams.get('text')
  assert.equal(texto, TEXTO_ESPERADO)
})

test('AC2: SUPPORT_HREF é uma constante de nível superior, template com encodeURIComponent e usada uma vez no href', () => {
  const problemasDeForma = real.problemas.filter((p) => p.startsWith('AC2'))
  assert.deepEqual(problemasDeForma, [], `${UPLOADER}: forma de SUPPORT_HREF mudou; atualizar este guardrail`)
})

test('AC3: protocolo https, host wa.me e número igual ao do botão flutuante', () => {
  assert.ok(real.href && real.numero, `${UPLOADER}: link de SUPPORT_HREF não montado`)
  const url = new URL(real.href)
  assert.equal(url.protocol, 'https:')
  assert.equal(url.host, 'wa.me')
  assert.equal(url.pathname === `/${real.numero}`, true, 'caminho do link não é só o número')
  assert.equal(
    real.numero === numeroDoBotaoFlutuante(),
    true,
    `número de ${UPLOADER} diferente do de ${FLOAT}: atualizar os dois (e conferir Footer e HeroSection)`,
  )
})

test('AC4: o literal está em NFC, com U+00E1 e U+00E3 compostos, e o link usa %C3%A1 e %C3%A3', () => {
  assert.ok(real.literal !== undefined && real.href, `${UPLOADER}: literal de SUPPORT_HREF não encontrado`)
  assert.equal(real.literal, real.literal.normalize('NFC'))
  assert.equal(COMBINANTES.test(real.literal), false)
  assert.ok(real.literal.includes(`Ol${A_AGUDO}!`))
  assert.ok(real.literal.includes(`N${A_TIL}o enviarei`))
  assert.ok(real.href.includes('%C3%A1') && real.href.includes('%C3%A3'))
  assert.equal(real.href.includes('%CC%81') || real.href.includes('%CC%83'), false)
  assert.deepEqual(real.problemas, [])
})

test('AC6: o detector reprova a amostra sem acento e aprova a amostra com acento', () => {
  const amostra = (texto: string) =>
    [
      "const SUPPORT_HREF = `https://wa.me/0?text=${encodeURIComponent(",
      `  '${texto}',`,
      ')}`',
      'export function X() {',
      '  return <a href={SUPPORT_HREF}>Falar com suporte</a>',
      '}',
    ].join('\n')
  const semAcento = TEXTO_ESPERADO.replace(A_AGUDO, 'a').replace(A_TIL, 'a')
  const decompostoNoOla = TEXTO_ESPERADO.replace(A_AGUDO, 'a\u0301')

  assert.deepEqual(lerSuporte('amostra.tsx', amostra(TEXTO_ESPERADO)).problemas, [])
  const reprovada = lerSuporte('amostra.tsx', amostra(semAcento)).problemas
  assert.ok(reprovada.includes('AC1: texto decodificado diferente do esperado'), reprovada.join('; '))
  assert.ok(reprovada.includes('AC4: "Olá" sem U+00E1 composto'), reprovada.join('; '))
  const nfd = lerSuporte('amostra.tsx', amostra(decompostoNoOla)).problemas
  assert.ok(nfd.includes('AC4: literal fora de NFC'), nfd.join('; '))
  assert.ok(nfd.includes('AC1: texto decodificado diferente do esperado'), nfd.join('; '))
})

// REL-FIX-042 (B-77): amostras de ligação de SUPPORT_HREF e encodeURIComponent, em testes novos
// (D1: o AC6 acima fica sem edição). Número fictício `0`; `RUIM` é o mesmo link sem acento.
const LINK_CERTO = `\`https://wa.me/0?text=\${encodeURIComponent('${TEXTO_ESPERADO}')}\``
const RUIM = "`https://wa.me/0?text=${encodeURIComponent('Ola')}`"

type Partes = {
  antes?: string
  decl?: string
  depois?: string
  params?: string
  corpo?: string
  retorno?: string
}

function amostraDeLigacao(p: Partes = {}): string {
  return [
    p.antes ?? '',
    p.decl ?? `const SUPPORT_HREF = ${LINK_CERTO}`,
    p.depois ?? '',
    `export function X(${p.params ?? '{ petId }: { petId: string }'}) {`,
    '  void petId',
    p.corpo ?? '',
    `  return ${p.retorno ?? '<a href={SUPPORT_HREF}>Falar com suporte</a>'}`,
    '}',
  ].join('\n')
}

const comLet = (palavra: 'let' | 'var' | 'export let') => `${palavra} SUPPORT_HREF = ${LINK_CERTO}`

// Cada amostra errada afirma o prefixo do problema esperado, não só "deu problema" (Riscos 4).
const AMOSTRAS_ERRADAS: ReadonlyArray<readonly [id: string, prefixo: 'AC2 (a)' | 'AC2 (c)', fonte: string]> = [
  // AC1: a declaração ligada ao href não é `const`.
  ['S01 let sem atribuição', 'AC2 (a)', amostraDeLigacao({ decl: comLet('let') })],
  [
    'Q15 let reatribuída em função de nível de módulo',
    'AC2 (a)',
    amostraDeLigacao({ decl: comLet('let'), depois: `function __reset() { SUPPORT_HREF = ${RUIM} }\n__reset()` }),
  ],
  ['S02 var com atribuição', 'AC2 (a)', amostraDeLigacao({ decl: comLet('var'), depois: `SUPPORT_HREF = ${RUIM}` })],
  [
    'S06 let com atribuição por desestruturação',
    'AC2 (a)',
    amostraDeLigacao({ decl: comLet('let'), depois: `;({ SUPPORT_HREF } = { SUPPORT_HREF: ${RUIM} })` }),
  ],
  ['S07 let com +=', 'AC2 (a)', amostraDeLigacao({ decl: comLet('let'), depois: "SUPPORT_HREF += 'x'" })],
  [
    'P01 export let reatribuída em função exportada',
    'AC2 (a)',
    amostraDeLigacao({ decl: comLet('export let'), depois: `export function trocar() { SUPPORT_HREF = ${RUIM} }` }),
  ],
  // AC2: o href se liga a outra declaração, ou o nome tem outra declaração no topo.
  [
    'Q16 desestruturação de objeto no corpo',
    'AC2 (a)',
    amostraDeLigacao({ corpo: `  const { SUPPORT_HREF } = { SUPPORT_HREF: ${RUIM} }` }),
  ],
  [
    'Q17 valor padrão nos parâmetros desestruturados',
    'AC2 (a)',
    amostraDeLigacao({ params: `{ petId, SUPPORT_HREF = ${RUIM} }: { petId: string; SUPPORT_HREF?: string }` }),
  ],
  ['S03 desestruturação de lista no corpo', 'AC2 (a)', amostraDeLigacao({ corpo: `  const [SUPPORT_HREF] = [${RUIM}]` })],
  ['S04 function no corpo', 'AC2 (a)', amostraDeLigacao({ corpo: '  function SUPPORT_HREF() { return null }' })],
  [
    'S05 parâmetro posicional',
    'AC2 (a)',
    amostraDeLigacao({ params: `{ petId }: { petId: string }, SUPPORT_HREF: string = ${RUIM}` }),
  ],
  ['import no lugar da constante', 'AC2 (a)', amostraDeLigacao({ antes: "import { SUPPORT_HREF } from './x'", decl: '' })],
  [
    'P02 import com alias no lugar da constante',
    'AC2 (a)',
    amostraDeLigacao({ antes: "import { OUTRO as SUPPORT_HREF } from './x'", decl: '' }),
  ],
  ['segunda const no corpo', 'AC2 (a)', amostraDeLigacao({ corpo: `  const SUPPORT_HREF = ${RUIM}` })],
  [
    'P03 o <a> dentro de função com parâmetro SUPPORT_HREF',
    'AC2 (a)',
    amostraDeLigacao({
      retorno: `<div>{((SUPPORT_HREF: string) => <a href={SUPPORT_HREF}>Falar com suporte</a>)(${RUIM})}</div>`,
    }),
  ],
  ['P04 function no topo depois da constante', 'AC2 (a)', amostraDeLigacao({ depois: 'function SUPPORT_HREF() { return null }' })],
  ['P05 segunda const no topo', 'AC2 (a)', amostraDeLigacao({ depois: `const SUPPORT_HREF = ${RUIM}` })],
  [
    'P06 namespace ao lado da constante',
    'AC2 (a)',
    amostraDeLigacao({ depois: 'namespace SUPPORT_HREF { export type T = string }' }),
  ],
  [
    'P07a function encodeURIComponent no topo',
    'AC2 (c)',
    amostraDeLigacao({ antes: "function encodeURIComponent(_t: string) { return 'Ola' }" }),
  ],
  [
    'P07b const encodeURIComponent no topo',
    'AC2 (c)',
    amostraDeLigacao({ antes: "const encodeURIComponent = (_t: string) => 'Ola'" }),
  ],
  [
    'P07c import com alias encodeURIComponent',
    'AC2 (c)',
    amostraDeLigacao({ antes: "import { x as encodeURIComponent } from './x'" }),
  ],
]

// AC3: o link do botão não muda; nenhuma devolve problema.
const AMOSTRAS_CERTAS: ReadonlyArray<readonly [id: string, fonte: string]> = [
  ['export const', amostraDeLigacao({ decl: `export const SUPPORT_HREF = ${LINK_CERTO}` })],
  ['anotação de tipo', amostraDeLigacao({ decl: `const SUPPORT_HREF: string = ${LINK_CERTO}` })],
  ['bloco interno fora do <a>', amostraDeLigacao({ corpo: "  { const SUPPORT_HREF = 'x'; void SUPPORT_HREF }" })],
  [
    'parâmetro de função interna fora do <a>',
    amostraDeLigacao({ depois: 'export function f(SUPPORT_HREF: string) { return SUPPORT_HREF }' }),
  ],
  ['segunda leitura', amostraDeLigacao({ depois: 'void SUPPORT_HREF' })],
  ['propriedade com o nome', amostraDeLigacao({ depois: 'export const o = { SUPPORT_HREF: 1 }' })],
  ['export { SUPPORT_HREF } no fim', `${amostraDeLigacao()}\nexport { SUPPORT_HREF }`],
  [
    'atributo espalhado antes do href',
    amostraDeLigacao({ retorno: "<a {...{ href: 'x' }} href={SUPPORT_HREF}>Falar com suporte</a>" }),
  ],
]

test('REL-FIX-042 AC4: o detector reprova cada amostra de ligação errada com o prefixo esperado', () => {
  assert.equal(AMOSTRAS_ERRADAS.length, 21)
  const falhas: string[] = []
  for (const [id, prefixo, fonte] of AMOSTRAS_ERRADAS) {
    const problemas = lerSuporte('amostra.tsx', fonte).problemas
    if (!problemas.some((p) => p.startsWith(prefixo))) {
      falhas.push(`${id}: esperado ${prefixo}, veio [${problemas.join('; ')}]`)
    }
  }
  assert.deepEqual(falhas, [])
})

test('REL-FIX-042 AC4b: o detector aprova as amostras certas (sombra fora do <a>, export, espalhado antes)', () => {
  assert.equal(AMOSTRAS_CERTAS.length, 8)
  const falhas: string[] = []
  for (const [id, fonte] of AMOSTRAS_CERTAS) {
    const problemas = lerSuporte('amostra.tsx', fonte).problemas
    if (problemas.length > 0) falhas.push(`${id}: [${problemas.join('; ')}]`)
  }
  assert.deepEqual(falhas, [])
})

test('REL-FIX-042 AC9: o problema diz o tipo do nó ligado, sem o valor, o link nem o texto', () => {
  const esperado: ReadonlyArray<readonly [id: string, trecho: string]> = [
    ['Q16 desestruturação de objeto no corpo', 'o href se liga a BindingElement'],
    ['S04 function no corpo', 'o href se liga a FunctionDeclaration'],
    ['S05 parâmetro posicional', 'o href se liga a Parameter'],
    ['import no lugar da constante', 'o href se liga a ImportSpecifier'],
    ['P06 namespace ao lado da constante', 'ModuleDeclaration'],
    ['P07a function encodeURIComponent no topo', 'encodeURIComponent se liga a FunctionDeclaration'],
  ]
  const porId = new Map(AMOSTRAS_ERRADAS.map(([id, , fonte]) => [id, fonte]))
  for (const [id, trecho] of esperado) {
    const fonte = porId.get(id)
    assert.ok(fonte, `amostra ${id} não encontrada`)
    const problemas = lerSuporte('amostra.tsx', fonte).problemas
    assert.ok(problemas.some((p) => p.includes(trecho)), `${id}: [${problemas.join('; ')}]`)
    for (const p of problemas) assert.equal(/wa\.me|Ola|text=/.test(p), false, `${id}: problema cita valor`)
  }
})
