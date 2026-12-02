// Guardrails textuais: este arquivo lê código, SQL, YAML ou JSON como texto e NÃO executa
// código de `src/`. Não conta para a cobertura (ITER-004 AC3, AC6).
// Não importa nada de `src/`, `scripts/` nem `supabase/functions/` em tempo de execução
// (só `node:*` e `typescript` para AST); conferido por guardrails-sem-import.test.ts.
// Tema: tela única de IRIS, gate removido, funil e navegação de documento para a classe A (ITER-005, AC12, AC21 a AC24).
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import test from 'node:test'
import ts from 'typescript'

const webRoot = resolve(import.meta.dirname, '../../..')
const read = (file: string) => readFileSync(resolve(webRoot, file), 'utf8')

function sourceFiles(dir: string): string[] {
  const out: string[] = []
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) out.push(...sourceFiles(full))
    else if (/\.(tsx?|jsx?|mdx)$/.test(name)) out.push(relative(webRoot, full).split('\\').join('/'))
  }
  return out
}

const SRC_FILES = sourceFiles(resolve(webRoot, 'src'))

// ---------------------------------------------------------------------------
// AC12: o gate do IRIS saiu; `requiresAuth` continua só na lib, sem consumidor.
// ---------------------------------------------------------------------------

test('AC12: nenhum arquivo de src/ além da lib clínica lê requiresAuth', () => {
  const readers = SRC_FILES.filter((file) => file !== 'src/lib/tfg-calculator.ts' && /\brequiresAuth\b/.test(read(file)))
  assert.deepEqual(readers, [], 'a decisão #3 tirou o gate; requiresAuth não governa mais a interface')
  // O atributo continua na lib (removê-lo tocaria a lib clínica; débito da Sprint 6).
  assert.match(read('src/lib/tfg-calculator.ts'), /requiresAuth: finalStage >= 2/)
})

test('AC12: sem overlay de cadastro, sem sessão nem localStorage na tela de IRIS; evento sem requires_auth', () => {
  const iris = read('src/components/ferramentas/IRISStagingModel.tsx')
  assert.doesNotMatch(iris, /LeadGateOverlay|isUnlocked|localStorage|getSession|createClient|requires_auth|\/auth\/cadastro/)
  assert.match(iris, /capture\('iris_staging_used', \{ species: [^,}]+, stage: [^,}]+ \}\)/)
  for (const file of SRC_FILES) {
    assert.doesNotMatch(read(file), /requires_auth/, `${file}: requires_auth saiu do evento (aceito pelo @po)`)
  }
})

test('AC23: a flag morta vetdorim_leads_unlocked não existe em src/', () => {
  const found = SRC_FILES.filter((file) => read(file).includes('vetdorim_leads_unlocked'))
  assert.deepEqual(found, [])
})

// ---------------------------------------------------------------------------
// AC13, AC14 e regra provisória (D5): pontos únicos, aviso no resultado.
// ---------------------------------------------------------------------------

test('AC13/D5: a tela única usa o módulo provisório (aviso, textos por estágio, validação) e não reescreve texto', () => {
  const iris = read('src/components/ferramentas/IRISStagingModel.tsx')
  assert.match(iris, /from '@\/lib\/iris-staging-content'/)
  for (const name of ['IRIS_AVISO', 'IRIS_STAGE_TEXTS', 'parseCreatinina', 'irisAnnouncement']) {
    assert.match(iris, new RegExp(`\\b${name}\\b`), name)
  }
  // Os textos por estágio só existem no ponto único (não duplicados no componente).
  assert.doesNotMatch(iris, /Azotemia Moderada|Faixa de azotemia|tutorDesc:|vetRecs:/)
  assert.doesNotMatch(iris, /ClinicalReviewNotice/)
  const content = read('src/lib/iris-staging-content.ts')
  assert.match(content, /aguardando aprovação do dono/)
})

test('AC14: região viva sempre montada, aria-pressed, aria-current, sem opacity nos cartões (T11)', () => {
  const iris = read('src/components/ferramentas/IRISStagingModel.tsx')
  assert.match(iris, /role="status"[^>]*aria-live="polite"/)
  assert.match(iris, /id="iris-anuncio"/)
  assert.match(iris, /aria-pressed=\{/)
  assert.match(iris, /aria-current=\{/)
  assert.match(iris, /role="group"/)
  assert.match(iris, /type="button"/)
  assert.match(iris, /from '@\/components\/ui\/Field'/)
  // T11: cartões passados e futuros sem opacity (derrubava o texto para 1,52–3,39:1).
  assert.match(iris, /isPast\s*\?\s*`\$\{m\.border\} \$\{m\.bg\}`/)
  assert.doesNotMatch(iris, /isPast\s*\?\s*`[^`]*opacity/)
  assert.doesNotMatch(iris, /isFuture\s*\?\s*'[^']*opacity/)
  assert.doesNotMatch(iris, /setTimeout|new Promise/, 'sem atraso artificial (AC19)')
})

// ---------------------------------------------------------------------------
// AC21: uma tela, uma URL canônica, redirecionamento permanente, sitemap.
// ---------------------------------------------------------------------------

test('AC21: TFGCalculator e a página antiga não existem; nada importa o componente removido', () => {
  assert.equal(existsSync(resolve(webRoot, 'src/components/ferramentas/TFGCalculator.tsx')), false)
  assert.equal(existsSync(resolve(webRoot, 'src/app/ferramentas/calculadora-tfg')), false)
  for (const file of SRC_FILES) assert.doesNotMatch(read(file), /TFGCalculator|LeadGateOverlay/, file)
})

test('AC21 (D11): /ferramentas/calculadora-tfg redireciona de forma permanente (308) para a canônica', () => {
  const config = read('next.config.ts')
  assert.match(
    config,
    /\{\s*source: '\/ferramentas\/calculadora-tfg',\s*destination: '\/ferramentas\/estadiamento-iris',\s*permanent: true,?\s*\}/,
  )
})

test('AC21: sitemap só com a URL canônica; nenhum link interno para a URL abandonada', () => {
  const sitemap = read('src/app/sitemap.ts')
  assert.match(sitemap, /'\/ferramentas\/estadiamento-iris'/)
  assert.ok(!sitemap.includes('calculadora-tfg'))
  // Literal de código ('…', "…", `…`) ou link markdown dos posts; comentários com a origem histórica não contam.
  const linking = SRC_FILES.filter((file) => /['"`(]\/ferramentas\/calculadora-tfg/.test(read(file)))
  assert.deepEqual(linking, [])
})

// ---------------------------------------------------------------------------
// AC22 (D10, D15): funil alinhado à política de papéis.
// ---------------------------------------------------------------------------

const FUNNEL_FILES = [
  'src/components/ferramentas/lab-free/LeadGate.tsx',
  'src/components/ferramentas/lab-free/FreeDashboard.tsx',
  'src/components/ferramentas/lab-free/FreeExamForm.tsx',
  'src/components/ferramentas/lab-free/FreeLabApp.tsx',
  'src/components/ferramentas/VetOnlyGate.tsx',
  'src/components/ferramentas/IRISStagingModel.tsx',
]

test('AC22 (D10): nenhum gate de recurso profissional leva a /auth/cadastro nem promete conta gratuita', () => {
  for (const file of FUNNEL_FILES) {
    const source = read(file)
    assert.ok(!source.includes('/auth/cadastro'), `${file}: gate profissional não leva ao cadastro (só tutor)`)
    assert.doesNotMatch(source, /conta gratuita|Criar Conta Gratuita/i, file)
  }
  assert.match(read('src/components/ferramentas/lab-free/LeadGate.tsx'), /ctaHref = '\/auth\/login'/)
  assert.match(read('src/components/ferramentas/lab-free/LeadGate.tsx'), /ctaLabel = 'Entrar'/)
})

test('AC22 (D10): bloco "Portal do Tutor" removido; textos aprovados pelo @po presentes', () => {
  const dashboard = read('src/components/ferramentas/lab-free/FreeDashboard.tsx')
  assert.doesNotMatch(dashboard, /Portal do Tutor/)
  assert.match(dashboard, /Recursos da área profissional \(Lab Evolution\)/)
  assert.match(read('src/components/ferramentas/lab-free/FreeLabApp.tsx'), /Backup na nuvem e leitura de PDFs por IA fazem parte da área profissional \(Lab Evolution\)\./)
  assert.match(read('src/app/page.tsx'), /Entrar no Lab Evolution/)
  assert.doesNotMatch(read('src/app/page.tsx'), /Acessar gratuitamente/)
  for (const file of ['src/components/marketing/FerramentasShowcase.tsx', 'src/app/ferramentas/page.tsx']) {
    assert.doesNotMatch(read(file), /Freemium/, file)
  }
})

test('AC22: a descrição da planilha não promete interpretação; "interpretação clínica automática" recusada em src/', () => {
  // Exceção fechada: a negação do resumo neutro do lab ("Nenhuma interpretação clínica automática foi gerada").
  const offenders = SRC_FILES.filter((file) =>
    [...read(file).matchAll(/(\S+\s+)?interpretação clínica automática/gi)].some((m) => !/^Nenhuma\s+$/i.test(m[1] ?? '')),
  )
  assert.deepEqual(offenders, [])
  const showcase = read('src/components/marketing/FerramentasShowcase.tsx')
  const planilha = showcase.slice(showcase.indexOf("title: 'Planilha Laboratorial'"))
  const description = /description: '([^']+)'/.exec(planilha)?.[1] ?? ''
  assert.ok(description.length > 0)
  assert.doesNotMatch(description, /interpreta|diagn[oó]stic|autom[aá]tic/i)
})

test('AC22 (D15): a regra "vet ou admin" vem do helper único de route-authorization.ts', () => {
  assert.match(read('src/lib/route-authorization.ts'), /export function isProfessionalRole\(/)
  for (const file of ['src/components/ferramentas/VetOnlyGate.tsx', 'src/app/ferramentas/injuria-renal-aguda/page.tsx']) {
    const source = read(file)
    assert.match(source, /isProfessionalRole\(/, file)
    assert.doesNotMatch(source, /===\s*'vet'\s*\|\|[^\n]*===\s*'admin'/, `${file}: regra repetida`)
  }
})

// ---------------------------------------------------------------------------
// AC24 (SEC-003): componente público não usa <Link> (nem dado que alimente um
// <Link>) para um prefixo da classe A. Navegação para lá é <a href> (documento).
// ---------------------------------------------------------------------------

function stringArray(source: string, constName: string): string[] {
  const match = new RegExp(`export const ${constName} = \\[([^\\]]*)\\]`).exec(source)
  assert.ok(match, `${constName} não encontrado`)
  return [...match[1].matchAll(/'([^']+)'/g)].map((m) => m[1])
}

const AUTHENTICATED = stringArray(read('src/lib/route-authorization.ts'), 'AUTHENTICATED_PREFIXES')
const NONCE_SOURCE = /export const NONCE_DOCUMENT_PREFIXES = \[\.\.\.AUTHENTICATED_PREFIXES, ([^\]]*)\]/.exec(
  read('src/lib/security-headers.ts'),
)
const CLASS_A_PREFIXES = [...new Set([...AUTHENTICATED, ...[...(NONCE_SOURCE?.[1] ?? '').matchAll(/'([^']+)'/g)].map((m) => m[1])])]

function isClassA(value: string) {
  return CLASS_A_PREFIXES.some((prefix) => value === prefix || /^[/?#]/.test(value.slice(prefix.length)) && value.startsWith(prefix))
}

/** Arquivos que montam páginas públicas (classe B). Excluídos: a própria área logada e /auth. */
const PRIVATE_DIRS = [
  'src/app/lab/', 'src/app/portal/', 'src/app/auth/', 'src/app/admin/', 'src/app/dashboard/', 'src/app/api/',
  'src/components/lab/', 'src/components/auth/',
]
const PUBLIC_FILES = SRC_FILES.filter(
  (file) => /^src\/(app|components)\//.test(file) && /\.tsx?$/.test(file) && !PRIVATE_DIRS.some((dir) => file.startsWith(dir)),
)

/**
 * Exceção VERSIONADA E FECHADA (AC24, D3): os dois links das calculadoras
 * contidas, não renderizados e intocados nesta story (saem na Sprint 6).
 */
const LINK_EXCEPTIONS = new Map<string, number>([
  ['src/components/ferramentas/FluidoterapiaCalculator.tsx', 1],
  ['src/components/ferramentas/ReposicaoEletroliticaCalculator.tsx', 1],
])

/** Literais da classe A que não são o `href` de um `<a>` num arquivo que importa next/link. */
function linkProblems(file: string, source: string): string[] {
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const usesNextLink = sf.statements.some(
    (s) => ts.isImportDeclaration(s) && ts.isStringLiteral(s.moduleSpecifier) && s.moduleSpecifier.text === 'next/link',
  )
  if (!usesNextLink) return []
  const problems: string[] = []
  const isAnchorHref = (node: ts.Node) => {
    let attr: ts.Node | undefined = node.parent
    if (attr && ts.isJsxExpression(attr)) attr = attr.parent
    if (!attr || !ts.isJsxAttribute(attr) || attr.name.getText(sf) !== 'href') return false
    const element = attr.parent.parent
    return (ts.isJsxOpeningElement(element) || ts.isJsxSelfClosingElement(element)) && element.tagName.getText(sf) === 'a'
  }
  const visit = (node: ts.Node) => {
    if ((ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateHead(node)) && isClassA(node.text)) {
      const ok = ts.isTemplateHead(node) ? isAnchorHref(node.parent) : isAnchorHref(node)
      if (!ok) problems.push(`${file}:${sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1} ${node.text}`)
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return problems
}

test('AC24: prefixos da classe A vêm das listas do código (AUTHENTICATED_PREFIXES e NONCE_DOCUMENT_PREFIXES)', () => {
  assert.deepEqual([...CLASS_A_PREFIXES].sort(), ['/admin', '/auth', '/dashboard', '/lab', '/portal'])
  assert.ok(PUBLIC_FILES.includes('src/components/marketing/Header.tsx'))
  assert.ok(PUBLIC_FILES.length >= 40, 'varredura de arquivos públicos quebrada')
})

test('AC24: componente público não usa next/link para /lab, /portal, /dashboard, /admin ou /auth', () => {
  const unexpected: string[] = []
  const found = new Map<string, number>()
  for (const file of PUBLIC_FILES) {
    const problems = linkProblems(file, read(file))
    if (!problems.length) continue
    found.set(file, problems.length)
    if (!LINK_EXCEPTIONS.has(file)) unexpected.push(...problems)
  }
  assert.deepEqual(unexpected, [], 'use <a href> (navegação de documento) para a classe A (SEC-003)')
  for (const [file, count] of LINK_EXCEPTIONS) {
    assert.equal(found.get(file), count, `exceção desatualizada: ${file}`)
  }
})

test('AC24: o detector pega <Link> literal, dado que alimenta <Link> e template; aceita <a href>', () => {
  const sample = (body: string) => `import Link from 'next/link'\n${body}`
  assert.equal(linkProblems('x.tsx', sample(`export const A = () => <Link href="/lab">x</Link>`)).length, 1)
  assert.equal(linkProblems('x.tsx', sample(`export const A = () => <Link href={'/auth/login'}>x</Link>`)).length, 1)
  assert.equal(linkProblems('x.tsx', sample("export const A = (p: {id: string}) => <Link href={`/lab/${p.id}`}>x</Link>")).length, 1)
  assert.equal(linkProblems('x.tsx', sample(`const links = [{ href: '/portal' }]\nexport const A = () => links.map((l) => <Link href={l.href}>x</Link>)`)).length, 1)
  assert.equal(linkProblems('x.tsx', sample(`export const A = () => <a href="/lab?x=1">x</a>`)).length, 0)
  assert.equal(linkProblems('x.tsx', sample(`export const A = () => <Link href="/laboratorio">x</Link>`)).length, 0)
  assert.equal(linkProblems('x.tsx', `export const A = () => <a href="/lab">x</a>`).length, 0)
})

test('AC24: o NonceDocumentGate continua como rede de proteção', () => {
  assert.ok(existsSync(resolve(webRoot, 'src/components/providers/NonceDocumentGate.tsx')))
})
