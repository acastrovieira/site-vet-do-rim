// Guardrails textuais: este arquivo lê código, SQL, YAML ou JSON como texto e NÃO executa
// código de `src/` (lê também os ativos de `public/brand` como bytes). Não conta para a cobertura (ITER-004 AC3, AC6).
// Não importa nada de `src/`, `scripts/` nem `supabase/functions/` em tempo de execução
// (só `node:*`); conferido por guardrails-sem-import.test.ts.
// Tema: assinatura "Desenvolvido por Anderflow Labs" (Story SITE-001; AC1, AC5, AC11, AC12, AC15).
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import test from 'node:test'

const webRoot = resolve(import.meta.dirname, '../../..')
const srcDir = resolve(webRoot, 'src')
const appDir = resolve(srcDir, 'app')
const rel = (abs: string) => relative(webRoot, abs).split(sep).join('/')
const read = (relPath: string) => readFileSync(resolve(webRoot, relPath), 'utf8')

const CONSTANT_FILE = 'src/lib/site-signature.ts'
const COMPONENT_FILE = 'src/components/ui/AnderflowSignature.tsx'
const FOOTER_FILE = 'src/components/marketing/Footer.tsx'
const LAB_SHELL_FILE = 'src/components/lab/LabShell.tsx'

// SHA-256 e tamanhos do MANIFEST.json do kit v2 do dono (AC5).
const KIT_ASSETS = {
  'anderflow-af-fluido-symbol-mint.svg': {
    sha256: '87b137f0092689b04e3bb0c1cc3102fe01485d98a6c2152c0482fb2fb472beb7',
    bytes: 2025,
  },
  'AVISO-DE-USO.md': {
    sha256: 'de232bd1c57fbd6e19a9b8b283819dbd997799728c41b806800be67af5fdf788',
    bytes: 710,
  },
} as const

/** Telas que, por motivo registrado, não levam a assinatura (AC15). */
const EXCEPTIONS: Record<string, string> = {
  'src/app/lab/loading.tsx': 'tela transitória de carregamento do lab (some quando a página carrega)',
}

function walk(dir: string, accept: (file: string) => boolean, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const abs = join(dir, entry)
    if (statSync(abs).isDirectory()) walk(abs, accept, out)
    else if (accept(abs)) out.push(abs)
  }
  return out
}

/** Remove comentários para que só código conte (um comentário não renderiza nada). */
function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1')
}

const countOf = (source: string, re: RegExp) => (stripComments(source).match(re) ?? []).length
const SIGNATURE_TAG = /<AnderflowSignature\b/g
const FOOTER_TAG = /<Footer\b/g

type Screen = { path: string; source: string }
type LayoutReader = (relPath: string) => string | null

/**
 * Caminhos pelos quais uma tela recebe a assinatura: a própria tela (componente ou `Footer`),
 * cada layout ancestral até `src/app` (componente; o do lab o entrega ao `LabShell` por prop)
 * e, só no `global-error`, a constante usada em estilo inline. Uma tela precisa de exatamente 1.
 */
function signaturePaths(screen: Screen, readLayout: LayoutReader): string[] {
  const paths: string[] = []
  for (let i = 0; i < countOf(screen.source, SIGNATURE_TAG); i++) paths.push(`${screen.path}: <AnderflowSignature>`)
  for (let i = 0; i < countOf(screen.source, FOOTER_TAG); i++) paths.push(`${screen.path}: <Footer>`)
  if (screen.path === 'src/app/global-error.tsx' && /SITE_SIGNATURE\.href/.test(screen.source)) {
    paths.push(`${screen.path}: SITE_SIGNATURE inline`)
  }
  let dir = dirname(screen.path)
  while (dir.startsWith('src/app')) {
    const layoutPath = `${dir}/layout.tsx`
    const layout = readLayout(layoutPath)
    if (layout !== null) {
      for (let i = 0; i < countOf(layout, SIGNATURE_TAG); i++) paths.push(`${layoutPath}: <AnderflowSignature>`)
    }
    if (dir === 'src/app') break
    dir = dirname(dir)
  }
  return paths
}

const diskLayout: LayoutReader = (relPath) => (existsSync(resolve(webRoot, relPath)) ? read(relPath) : null)

function screensOnDisk(): Screen[] {
  const pages = walk(appDir, (f) => f.endsWith(`${sep}page.tsx`)).map(rel)
  const globals = ['src/app/not-found.tsx', 'src/app/error.tsx', 'src/app/global-error.tsx']
  return [...pages, ...globals].sort().map((path) => ({ path, source: read(path) }))
}

test('AC15: toda tela (page.tsx, not-found, error, global-error) tem a assinatura por exatamente um caminho', () => {
  const screens = screensOnDisk()
  // Piso: a enumeração não pode rodar vazia (29 páginas + 3 telas globais em 2026-12-04).
  assert.ok(screens.length >= 32, `só ${screens.length} telas enumeradas`)
  const problems: string[] = []
  for (const screen of screens) {
    if (EXCEPTIONS[screen.path]) continue
    const paths = signaturePaths(screen, diskLayout)
    if (paths.length !== 1) problems.push(`${screen.path}: ${paths.length} caminho(s) [${paths.join('; ')}]`)
  }
  assert.deepEqual(problems, [], 'cada tela precisa de exatamente uma assinatura (sem falta e sem duplicata)')
})

test('AC15: as exceções existem e têm motivo; nenhuma outra tela transitória é ignorada sem registro', () => {
  for (const [path, reason] of Object.entries(EXCEPTIONS)) {
    assert.ok(existsSync(resolve(webRoot, path)), `exceção aponta para arquivo inexistente: ${path}`)
    assert.ok(reason.length > 10)
    assert.equal(countOf(read(path), SIGNATURE_TAG), 0, `${path} está na lista de exceções mas renderiza a assinatura`)
  }
  const transitional = walk(appDir, (f) => /[\\/](loading|template|default)\.tsx$/.test(f)).map(rel)
  for (const path of transitional) assert.ok(EXCEPTIONS[path], `${path} sem registro na lista de exceções`)
})

test('AC15: controle positivo — a regra reprova tela sem assinatura e tela com duas', () => {
  const noLayouts: LayoutReader = () => null
  const fixtureWithout: Screen = {
    path: 'src/app/fixture/page.tsx',
    source: "export default function Page() {\n  // <AnderflowSignature /> só em comentário não conta\n  return <main>Sem assinatura</main>\n}\n",
  }
  assert.equal(signaturePaths(fixtureWithout, noLayouts).length, 0)

  const withFooter: Screen = { path: 'src/app/fixture/page.tsx', source: 'export default function P() { return <><main /><Footer /></> }' }
  assert.equal(signaturePaths(withFooter, noLayouts).length, 1)

  // Página com Footer sob layout que também renderiza a assinatura: duplicata.
  const layoutWithSignature: LayoutReader = (p) => (p === 'src/app/fixture/layout.tsx' ? '<div>{children}<AnderflowSignature /></div>' : null)
  assert.equal(signaturePaths(withFooter, layoutWithSignature).length, 2)

  // global-error só conta pela constante.
  const globalError: Screen = { path: 'src/app/global-error.tsx', source: '<a href={SITE_SIGNATURE.href} />' }
  assert.equal(signaturePaths(globalError, noLayouts).length, 1)
})

test('AC7/AC9: Footer e LabShell entregam a assinatura uma única vez, sem alterar a faixa do copyright', () => {
  const footer = read(FOOTER_FILE)
  assert.equal(countOf(footer, SIGNATURE_TAG), 1)
  // Linha própria DEPOIS da faixa do copyright, cuja ordem continua a mesma.
  const order = ['Todos os direitos reservados.', '/legal/privacidade', '<CookiePreferencesButton />', 'Conteúdo educacional. Não substitui consulta veterinária presencial.', '<AnderflowSignature />']
  const idx = order.map((s) => footer.indexOf(s))
  assert.ok(idx.every((v, i) => v >= 0 && (i === 0 || v > idx[i - 1])), `ordem do rodapé alterada: ${idx.join(',')}`)

  const shell = read(LAB_SHELL_FILE)
  assert.equal(countOf(shell, SIGNATURE_TAG), 0, 'o LabShell (cliente) recebe a assinatura por prop, não a importa')
  assert.match(shell, /<\/main>\s*\{footer && \(/, 'a prop footer fica no fim do conteúdo, fora do <main>')
  assert.match(read('src/app/lab/layout.tsx'), /footer=\{<AnderflowSignature \/>\}/)
})

test('AC1/AC2/AC4: componente é Server Component sem style, hooks, handlers nem script', () => {
  const source = read(COMPONENT_FILE)
  const code = stripComments(source)
  assert.doesNotMatch(source, /^\s*['"]use client['"]/m)
  assert.doesNotMatch(code, /\sstyle=/)
  assert.doesNotMatch(code, /\buse[A-Z]\w*\(/)
  assert.doesNotMatch(code, /\son[A-Z]\w*=/)
  assert.doesNotMatch(code, /<script|<iframe|<svg|dangerouslySetInnerHTML|next\/image|next\/link|next\/headers/)
  assert.match(code, /from '@\/lib\/site-signature'/)
  assert.match(code, /print:hidden/)
})

test('AC1: os literais da marca existem só na constante', () => {
  const literals = [/Anderflow Labs/, /anderflow\.com/i, /anderflow-af-fluido-symbol-mint/]
  const constant = read(CONSTANT_FILE)
  for (const re of literals) assert.match(constant, re, `a constante perdeu ${re}`)
  const offenders: string[] = []
  for (const abs of walk(srcDir, (f) => /\.(tsx?|jsx?|mjs|css|json)$/.test(f))) {
    const path = rel(abs)
    if (path === CONSTANT_FILE) continue
    const source = readFileSync(abs, 'utf8')
    for (const re of literals) if (re.test(source)) offenders.push(`${path}: ${re}`)
  }
  assert.deepEqual(offenders, [])
})

test('AC11: só telas importam a assinatura; nada de laudo, PDF, exportação ou e-mail', () => {
  const allowed = new Set([
    COMPONENT_FILE,
    FOOTER_FILE,
    'src/app/auth/login/page.tsx',
    'src/app/auth/cadastro/page.tsx',
    'src/app/auth/confirmar/page.tsx',
    'src/app/auth/recuperar-senha/page.tsx',
    'src/app/auth/redefinir-senha/page.tsx',
    'src/app/lab/layout.tsx',
    'src/app/portal/layout.tsx',
    'src/app/error.tsx',
    'src/app/global-error.tsx',
  ])
  const importers = walk(srcDir, (f) => /\.(tsx?|jsx?|mjs)$/.test(f))
    .map(rel)
    .filter((path) => /from ['"]@\/(lib\/site-signature|components\/ui\/AnderflowSignature)['"]/.test(read(path)))
  for (const path of importers) {
    assert.ok(allowed.has(path), `${path} importa a assinatura fora das telas previstas`)
    assert.doesNotMatch(path, /laudo|pdf|export|e-?mail|print|planilha/i)
  }
  assert.equal(importers.length, allowed.size, `importadores esperados: ${[...allowed].join(', ')}; achados: ${importers.join(', ')}`)
  // E-mails automáticos (templates do Supabase) também não citam a assinatura.
  const templatesDir = resolve(webRoot, '../supabase/templates')
  if (existsSync(templatesDir)) {
    for (const file of readdirSync(templatesDir)) assert.doesNotMatch(readFileSync(join(templatesDir, file), 'utf8'), /anderflow/i, file)
  }
})

test('AC5: public/brand guarda só o símbolo e o aviso do kit, byte a byte (SHA-256 do MANIFEST.json)', () => {
  const brandDir = resolve(webRoot, 'public/brand')
  assert.deepEqual(readdirSync(brandDir).sort(), Object.keys(KIT_ASSETS).sort())
  for (const [file, expected] of Object.entries(KIT_ASSETS)) {
    const bytes = readFileSync(join(brandDir, file))
    assert.equal(bytes.length, expected.bytes, `${file}: tamanho`)
    assert.equal(createHash('sha256').update(bytes).digest('hex'), expected.sha256, `${file}: SHA-256 diverge do kit`)
  }
  const svg = readFileSync(join(brandDir, 'anderflow-af-fluido-symbol-mint.svg'), 'utf8')
  assert.doesNotMatch(svg, /<script|\son[a-z]+=|href=|<image|@import|url\(/i)
})
