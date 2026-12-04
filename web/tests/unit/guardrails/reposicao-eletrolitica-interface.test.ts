// Guardrails textuais: este arquivo lê código, SQL, YAML ou JSON como texto e NÃO executa
// código de `src/`. Não conta para a cobertura (ITER-004 AC3, AC6).
// Não importa nada de `src/`, `scripts/` nem `supabase/functions/` em tempo de execução
// (só `node:*` e `typescript` para AST); conferido por guardrails-sem-import.test.ts.
// Tema: HOMOL-001, Ondas C e F — interface nova da Reposição Eletrolítica (AC18, AC20–AC22,
// AC32 c, d): contida enquanto o estado não for liberado; nunca passa o estado ao motor;
// sem rede, armazenamento, analytics nem envio nativo; resultado limpo a cada mudança.
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import test from 'node:test'
import ts from 'typescript'

const webRoot = resolve(import.meta.dirname, '../../..')
const srcRoot = resolve(webRoot, 'src')
const read = (rel: string) => readFileSync(resolve(webRoot, rel), 'utf8')

const COMPONENTE = 'src/components/ferramentas/ReposicaoEletroliticaCalculator.tsx'
const MOTOR = 'src/lib/reposicao-eletrolitica-calculator.ts'
const APRESENTACAO = 'src/lib/clinical/eletrolitos-apresentacao.ts'
const LEITOR = 'src/lib/forms/eletrolitos-form.ts'
/** Catálogo da HOMOL-001.2 (soluções, produtos, faixas): também sem rede, armazenamento ou log (AC20). */
const CATALOGO = 'src/lib/clinical/eletrolitos-produtos.ts'
const ESTADO = 'src/lib/clinical/eletrolitos-state.ts'
const FUNCOES_DO_MOTOR = ['calcularPotassio', 'calcularBicarbonato', 'calcularCalcio', 'calcularFosforoIV'] as const

function srcFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return srcFiles(path)
    return /\.(?:ts|tsx)$/.test(entry.name) ? [path] : []
  })
}

function parse(file: string): ts.SourceFile {
  return ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
}

/** Chamadas `fn(...)` (por nome) com o número de argumentos, em ordem do arquivo. */
function chamadas(sf: ts.SourceFile, nomes: readonly string[]): { nome: string; args: number; linha: number }[] {
  const out: { nome: string; args: number; linha: number }[] = []
  const visit = (node: ts.Node) => {
    if (ts.isCallExpression(node)) {
      const alvo = ts.isIdentifier(node.expression) ? node.expression.text : ts.isPropertyAccessExpression(node.expression) ? node.expression.name.text : null
      if (alvo && nomes.includes(alvo)) out.push({ nome: alvo, args: node.arguments.length, linha: sf.getLineAndCharacterOfPosition(node.getStart()).line + 1 })
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return out
}

test('HOMOL-001 (pendência da Onda B): nenhum arquivo de src/ passa o estado ao motor (só a entrada, 1 argumento)', () => {
  const problemas: string[] = []
  let chamadasNoComponente = 0
  for (const file of srcFiles(srcRoot)) {
    if (file === resolve(webRoot, MOTOR)) continue
    for (const chamada of chamadas(parse(file), FUNCOES_DO_MOTOR)) {
      if (file === resolve(webRoot, COMPONENTE)) chamadasNoComponente++
      if (chamada.args !== 1) problemas.push(`${relative(webRoot, file)}:${chamada.linha} ${chamada.nome} com ${chamada.args} argumentos`)
    }
  }
  assert.deepEqual(problemas, [])
  assert.equal(chamadasNoComponente, 4, 'o componente chama os 4 motores (varredura quebrada?)')
  // Nem por nome (fora de comentários): o componente, a apresentação e o leitor não usam o estado.
  const semComentarios = (source: string) => source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
  for (const rel of [COMPONENTE, APRESENTACAO, LEITOR]) {
    assert.doesNotMatch(semComentarios(read(rel)), /ELETROLITOS_ESTADO|EletrolitosEstado|eletrolitos-state|eletrolitosLiberado|'pilot'|'released'/, rel)
  }
})

test('HOMOL-001 AC18: enquanto o estado for blocked, nenhuma página, layout ou template (inclusive noindex) alcança a interface nova nem o motor', () => {
  const estado = read(ESTADO).match(/export const ELETROLITOS_ESTADO: EletrolitosEstado = '([a-z]+)'/)?.[1]
  assert.ok(estado, 'ELETROLITOS_ESTADO não encontrado')
  const alvos = [COMPONENTE, MOTOR, APRESENTACAO].map((rel) => resolve(webRoot, rel))
  for (const alvo of alvos) assert.ok(existsSync(alvo), `${relative(webRoot, alvo)} sumiu: atualize o guardrail`)

  const resolverImport = (de: string, especificador: string): string | null => {
    let base: string
    if (especificador.startsWith('@/')) base = resolve(srcRoot, especificador.slice(2))
    else if (especificador.startsWith('.')) base = resolve(dirname(de), especificador)
    else return null
    if (/\.(?:ts|tsx)$/.test(base) && existsSync(base)) return base
    for (const sufixo of ['.ts', '.tsx', '/index.ts', '/index.tsx']) if (existsSync(base + sufixo)) return base + sufixo
    return null
  }
  const importsDe = (file: string): string[] => {
    const especificadores: string[] = []
    const visit = (node: ts.Node) => {
      if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) especificadores.push(node.moduleSpecifier.text)
      else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword && node.arguments[0] && ts.isStringLiteralLike(node.arguments[0])) especificadores.push(node.arguments[0].text)
      ts.forEachChild(node, visit)
    }
    visit(parse(file))
    return especificadores.flatMap((e) => resolverImport(file, e) ?? [])
  }
  const entradas = srcFiles(resolve(srcRoot, 'app')).filter((f) => /[/\\](?:page|layout|template|default|loading|error|not-found)\.tsx$/.test(f))
  assert.ok(entradas.includes(resolve(srcRoot, 'app/ferramentas/reposicao-eletrolitica/page.tsx')), 'varredura sem a página da Reposição')
  assert.ok(entradas.length >= 15, `varredura de páginas quebrada: ${entradas.length}`)

  const alcancam: string[] = []
  for (const entrada of entradas) {
    const vistos = new Set([entrada])
    const fila = [entrada]
    while (fila.length > 0) {
      const atual = fila.shift() as string
      for (const alvo of importsDe(atual)) {
        if (alvos.includes(alvo)) alcancam.push(`${relative(srcRoot, entrada)} -> ${relative(srcRoot, alvo)}`)
        if (!vistos.has(alvo)) {
          vistos.add(alvo)
          fila.push(alvo)
        }
      }
    }
  }
  // Onda D (AC29 c) troca esta regra por "só a página da Reposição alcança", com o termo assinado.
  if (estado === 'blocked') assert.deepEqual(alcancam, [])
  else assert.fail(`ELETROLITOS_ESTADO = '${estado}': a liberação exige a Onda D (AC28/AC29); atualize este guardrail junto`)
})

test('HOMOL-001 AC22: componente, apresentação e leitor sem rede, armazenamento, analytics, cookie nem action/method', () => {
  for (const rel of [COMPONENTE, APRESENTACAO, LEITOR, MOTOR, CATALOGO]) {
    const source = read(rel)
    for (const proibido of [/\bfetch\(/, /localStorage/, /sessionStorage/, /posthog/i, /sendBeacon/, /document\.cookie/, /\baction=/, /\bmethod=/, /console\./, /XMLHttpRequest/, /navigator\./]) {
      assert.doesNotMatch(source, proibido, `${rel}: ${proibido}`)
    }
  }
  const componente = read(COMPONENTE)
  // Envio nativo impossível antes da hidratação: o único botão de envio fica desabilitado.
  assert.match(componente, /useSyncExternalStore\(semAssinatura, \(\) => true, \(\) => false\)/)
  assert.match(componente, /type="submit"\s+disabled=\{!hidratado\}/)
  assert.equal((componente.match(/type="submit"/g) ?? []).length, 1)
  assert.equal((componente.match(/<form\s/g) ?? []).length, 4)
  for (const form of componente.match(/<form\s[^>]*>/g) ?? []) {
    assert.match(form, /onSubmit=\{aoEnviar\}/, form)
    assert.match(form, /noValidate/, form)
  }
  assert.match(componente, /e\.preventDefault\(\)/)
})

test('HOMOL-001 AC21 (mutação 9): toda mudança de campo limpa o resultado; trocar de módulo remonta o painel', () => {
  const componente = read(COMPONENTE)
  for (const form of componente.match(/<form\s[^>]*>/g) ?? []) assert.match(form, /onChange=\{aoAlterar\}/, form)
  const aoAlterar = componente.match(/function aoAlterar\([^)]*\) \{([^]*?)\n {2}\}/)?.[1] ?? ''
  assert.match(aoAlterar, /setResultado\(\(atual\) => proximoResultado\(atual, \{ tipo: 'entradaAlterada' \}\)\)/)
  assert.match(componente, /<div key=\{ativo\} role="tabpanel"/)
  // Sem valor pré-escolhido nem valor inicial digitado.
  assert.doesNotMatch(componente, /defaultValue|defaultChecked|\bchecked=/)
})

test('HOMOL-001 AC20/AC32 c: só o Field compartilhado, texto com vírgula decimal, sem parseFloat; textos só da apresentação', () => {
  const componente = read(COMPONENTE)
  assert.doesNotMatch(componente, /type=["']number["']/)
  assert.doesNotMatch(componente, /parseFloat\(|parseInt\(|Number\(/)
  assert.match(componente, /type="text" inputMode="decimal"/)
  // Nenhum literal de texto clínico no JSX: todo texto visível vem de TEXTOS_INTERFACE (T[...]),
  // do resultado do motor ou dos rótulos do motor (KCL_CONCENTRATIONS) / unidade do frasco.
  const sf = parse(resolve(webRoot, COMPONENTE))
  const textosJsx: string[] = []
  const visit = (node: ts.Node) => {
    if (ts.isJsxText(node) && node.getText().trim() !== '') textosJsx.push(node.getText().trim())
    ts.forEachChild(node, visit)
  }
  visit(sf)
  assert.deepEqual(textosJsx, [])
})

test('HOMOL-001 AC36 (b, c): aviso de responsabilidade sem condição: fora do painel e nos dois cartões; nada que o esconda', () => {
  const sf = parse(resolve(webRoot, COMPONENTE))
  const fonte = read(COMPONENTE)
  type Uso = { funcao: string; condicional: boolean; dentroDoPainel: boolean }
  const usos: Uso[] = []
  const funcaoDe = (node: ts.Node): string => {
    for (let n: ts.Node | undefined = node; n; n = n.parent) if (ts.isFunctionDeclaration(n) && n.name) return n.name.text
    return '?'
  }
  const visit = (node: ts.Node) => {
    if (ts.isJsxSelfClosingElement(node) && node.tagName.getText() === 'AvisoResponsabilidade') {
      let condicional = false
      let dentroDoPainel = false
      for (let n: ts.Node | undefined = node.parent; n && !ts.isFunctionDeclaration(n); n = n.parent) {
        // Qualquer expressão JSX `{...}`, ternário ou `&&`/`||` entre o aviso e o `return` é condição.
        if (ts.isJsxExpression(n) || ts.isConditionalExpression(n) || ts.isBinaryExpression(n) || ts.isArrowFunction(n)) condicional = true
        if (ts.isJsxElement(n) && n.openingElement.attributes.properties.some((a) => a.getText() === 'role="tabpanel"')) dentroDoPainel = true
      }
      usos.push({ funcao: funcaoDe(node), condicional, dentroDoPainel })
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  assert.deepEqual(usos, [
    { funcao: 'ResultadoEletrolitos', condicional: false, dentroDoPainel: false },
    { funcao: 'ResultadoEletrolitos', condicional: false, dentroDoPainel: false },
    { funcao: 'ReposicaoEletroliticaCalculator', condicional: false, dentroDoPainel: false },
  ])
  // O cartão de bloqueio e o de resultado são os dois `return` de ResultadoEletrolitos.
  const resultado = fonte.match(/export function ResultadoEletrolitos[^]*?\n\}/)?.[0] ?? ''
  assert.equal((resultado.match(/return \(/g) ?? []).length, 2)
  // O próprio aviso: role="note", texto TXT-GER-08, nada que o esconda nem botão.
  const aviso = fonte.match(/function AvisoResponsabilidade\(\) \{[^]*?\n\}/)?.[0] ?? ''
  assert.match(aviso, /<p role="note" className="[^"]+">\s*\{T\['TXT-GER-08'\]\}\s*<\/p>/)
  assert.doesNotMatch(aviso, /hidden|sr-only|invisible|opacity-0|style=|inert|useState|onClick|<button/)
  // Nenhum ancestral do aviso esconde no componente (as classes literais dos contêineres; sem comentários).
  const codigo = fonte.replace(/\/\*[^]*?\*\/|\/\/.*$/gm, '')
  assert.doesNotMatch(codigo, /aria-hidden|\bsr-only\b|\binvisible\b|\binert\b/)
})

// QA-ELE-09 (HOMOL-001.2, QA iteração 2): `inicial` e `abaInicial` são props SÓ DE TESTE (renderizar
// estados forçados e cada aba no HTML do servidor). Nenhum arquivo de `src/app/**` pode passá-las à
// calculadora: nem como atributo JSX, nem em objeto literal (spread em JSX, `createElement`, props).
const PROPS_DE_TESTE = ['inicial', 'abaInicial'] as const

function usosDePropsDeTeste(file: string, source: string): string[] {
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  const usos: string[] = []
  const nomeDe = (nome: ts.Node): string | null => (ts.isIdentifier(nome) || ts.isStringLiteralLike(nome) ? nome.text : null)
  const marcar = (nome: string | null, node: ts.Node, tipo: string) => {
    if (nome && (PROPS_DE_TESTE as readonly string[]).includes(nome)) usos.push(`${file}:${sf.getLineAndCharacterOfPosition(node.getStart()).line + 1} ${tipo} ${nome}`)
  }
  const visit = (node: ts.Node) => {
    if (ts.isJsxAttribute(node)) marcar(nomeDe(node.name), node, 'atributo')
    else if (ts.isPropertyAssignment(node) || ts.isShorthandPropertyAssignment(node) || ts.isMethodDeclaration(node)) {
      if (ts.isObjectLiteralExpression(node.parent)) marcar(nomeDe(node.name), node, 'propriedade')
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return usos
}

test('HOMOL-001.2 QA-ELE-09: nenhum arquivo de src/app passa as props de teste inicial/abaInicial à calculadora', () => {
  // A varredura acha cada forma de passar (não é vazia por construção).
  const amostra = [
    'import { ReposicaoEletroliticaCalculator as R, FormularioFosforo } from "@/components/ferramentas/ReposicaoEletroliticaCalculator"',
    'import { createElement } from "react"',
    'export const a = <R abaInicial="bicarbonato" />',
    'export const b = <FormularioFosforo inicial={{ erros: {} }} />',
    'export const c = <R {...{ abaInicial: "fosforo" }} />',
    'const inicial = {}',
    'export const d = createElement(FormularioFosforo, { inicial })',
    'export const e = createElement(R, { "abaInicial": "calcio" })',
  ].join('\n')
  assert.deepEqual(usosDePropsDeTeste('amostra.tsx', amostra), [
    'amostra.tsx:3 atributo abaInicial',
    'amostra.tsx:4 atributo inicial',
    'amostra.tsx:5 propriedade abaInicial',
    'amostra.tsx:7 propriedade inicial',
    'amostra.tsx:8 propriedade abaInicial',
  ])
  // As props continuam com esses nomes no componente (senão o guardrail ficaria obsoleto).
  const fonte = read(COMPONENTE)
  assert.match(fonte, /export function ReposicaoEletroliticaCalculator\(\{ abaInicial = 'potassio' \}/)
  for (const formulario of ['FormularioPotassio', 'FormularioBicarbonato', 'FormularioCalcio', 'FormularioFosforo']) {
    assert.match(fonte, new RegExp(`export function ${formulario}\\(\\{ inicial \\}: \\{ inicial\\?: EstadoInicialFormulario \\}`), formulario)
  }

  const arquivos = srcFiles(resolve(srcRoot, 'app'))
  assert.ok(arquivos.includes(resolve(srcRoot, 'app/ferramentas/reposicao-eletrolitica/page.tsx')), 'varredura sem a página da Reposição')
  assert.ok(arquivos.length >= 15, `varredura de src/app quebrada: ${arquivos.length}`)
  assert.deepEqual(arquivos.flatMap((file) => usosDePropsDeTeste(relative(webRoot, file), readFileSync(file, 'utf8'))), [])
})
