import assert from 'node:assert/strict'
import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { dirname, relative, resolve, sep } from 'node:path'
import test from 'node:test'
import {
  NONCE_DOCUMENT_PREFIXES,
  STATIC_DOCUMENT_ROUTES,
  buildContentSecurityPolicy,
  buildStaticDocumentContentSecurityPolicy,
  classifyCspPath,
  isExplicitlyClassifiedDocumentPath,
  resetCspTransitionReportForTests,
  resolveCspResponseHeaders,
} from '../../src/lib/security-headers.ts'
import { AUTHENTICATED_PREFIXES } from '../../src/lib/route-authorization.ts'
import { NONCE_DOCUMENT_RELOAD_KEY, resolveNonceDocumentGate } from '../../src/lib/nonce-document-gate.ts'
import {
  resetSecurityTelemetryForTests,
  setSecurityEventSinkForTests,
} from '../../src/lib/security-telemetry.ts'

// ITER-003, ajuste pós-gate (decisão do dono de 2026-12-02 sobre D12): CSP
// híbrida. Classe A (nonce, dinâmica): área logada e páginas de autenticação
// que coletam credencial. Classe B (estática, sem nonce): páginas públicas,
// pré-renderizadas e cacheáveis na borda. Valores sintéticos.

const webRoot = resolve(import.meta.dirname, '../..')
const appRoot = resolve(webRoot, 'src/app')
const NONCE = 'dGVzdC1ub25jZS0xMjM0NTY='
const SYNTHETIC_URL = 'https://abcdefghijklmnopqrst.supabase.co'
const productionEnv = { NODE_ENV: 'production', NEXT_PUBLIC_SUPABASE_URL: SYNTHETIC_URL }

function directive(policy: string, name: string) {
  return policy
    .split(';')
    .map((part) => part.trim())
    .find((part) => part === name || part.startsWith(`${name} `))
}

test('classifica caminhos: área logada e /auth com nonce; públicas estáticas; /api própria', () => {
  const nonce = [
    '/lab', '/lab/', '/lab/pacientes/abc', '/portal', '/portal/x', '/admin', '/dashboard/x',
    '/auth', '/auth/login', '/auth/cadastro', '/auth/recuperar-senha', '/auth/redefinir-senha',
    '/auth/confirmar', '/auth/callback',
    // maiúsculas e formas codificadas caem na classe A (mais restrita)
    '/LAB', '/Lab/pacientes', '/AUTH/login', '/Portal', '/%61uth/login', '/l%61b',
    // caminho inválido (traversal, barra dupla, barra invertida) nunca vira estático
    '/blog/../lab', '/blog/%2e%2e/lab', '//lab', '/blog\\..\\lab', '/blog/%252e%252e/lab',
  ]
  for (const path of nonce) assert.equal(classifyCspPath(path), 'document', path)

  const statics = [
    '/', '/blog', '/blog/', '/blog/doenca-renal-cronica', '/ferramentas', '/ferramentas/calculadora-tfg',
    '/legal/termos', '/legal/privacidade',
  ]
  for (const path of statics) assert.equal(classifyCspPath(path), 'static-document', path)

  for (const path of ['/api', '/api/health', '/api/lab/export']) {
    assert.equal(classifyCspPath(path), 'api', path)
  }

  // Parecidos com prefixos da classe A não herdam a classe por prefixo de texto
  // (são 404 públicos); nem o contrário: `/blogX` não é o blog.
  for (const path of ['/labX', '/laboratorio', '/authx', '/portalx', '/blogX', '/ferramentasX', '/legalx', '/nao-existe']) {
    assert.equal(isExplicitlyClassifiedDocumentPath(path), false, path)
  }
  // Página fora das duas listas (404 público, ícones do app) recebe a CSP
  // estática: nunca fica sem CSP. Página NOVA fora das listas falha no teste
  // de inventário abaixo.
  for (const path of ['/labX', '/nao-existe', '/icon.png', '/blogX']) {
    assert.equal(classifyCspPath(path), 'static-document', path)
  }
})

test('lista única: a classe A cobre toda área autenticada do proxy e /auth; as listas não se sobrepõem', () => {
  for (const prefix of [...AUTHENTICATED_PREFIXES, '/auth']) {
    assert.ok(NONCE_DOCUMENT_PREFIXES.includes(prefix as (typeof NONCE_DOCUMENT_PREFIXES)[number]), prefix)
  }
  for (const prefix of STATIC_DOCUMENT_ROUTES.prefixes) {
    for (const noncePrefix of NONCE_DOCUMENT_PREFIXES) {
      assert.equal(prefix.toLowerCase().startsWith(noncePrefix), false, `${prefix} sobrepõe ${noncePrefix}`)
      assert.equal(noncePrefix.startsWith(prefix.toLowerCase()), false, `${noncePrefix} sobrepõe ${prefix}`)
    }
  }
  assert.deepEqual([...STATIC_DOCUMENT_ROUTES.exact], ['/'])
  assert.deepEqual([...STATIC_DOCUMENT_ROUTES.prefixes].sort(), ['/blog', '/ferramentas', '/legal'])
})

test('CSP da classe B: sem nonce, scripts inline liberados, resto endurecido, sem wasm/eval/captcha', () => {
  const env = {
    ...productionEnv,
    NEXT_PUBLIC_CAPTCHA_PROVIDER: 'turnstile',
    NEXT_PUBLIC_CAPTCHA_SITE_KEY: '0x4AAAAAAAsynthetic',
  }
  const policy = buildStaticDocumentContentSecurityPolicy(env)
  assert.equal(directive(policy, 'script-src'), "script-src 'self' 'unsafe-inline'")
  assert.doesNotMatch(policy, /nonce-|'unsafe-eval'|'wasm-unsafe-eval'|'strict-dynamic'/)
  assert.doesNotMatch(policy, /cloudflare|hcaptcha/, 'captcha só nas páginas de autenticação (classe A)')
  assert.doesNotMatch(policy, /\*\.supabase\.co|\*/)
  assert.match(directive(policy, 'connect-src') ?? '', /^connect-src 'self' https:\/\/abcdefghijklmnopqrst\.supabase\.co https:\/\/us\.i\.posthog\.com https:\/\/app\.posthog\.com$/)
  for (const fixed of [
    "default-src 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ]) {
    assert.ok(policy.includes(fixed), `CSP estática deve conter ${fixed}`)
  }
  // Em desenvolvimento o React precisa de eval; em produção não.
  const dev = buildStaticDocumentContentSecurityPolicy({ ...productionEnv, NODE_ENV: 'development' })
  assert.match(directive(dev, 'script-src') ?? '', /'unsafe-eval'/)

  // A classe A não afrouxou: nonce, sem 'unsafe-inline' em script-src.
  const nonced = buildContentSecurityPolicy({ nonce: NONCE, env })
  assert.doesNotMatch(directive(nonced, 'script-src') ?? '', /'unsafe-inline'/)
  assert.match(directive(nonced, 'script-src') ?? '', /'nonce-/)
})

test('resposta da classe B: exatamente uma CSP, nada repassado à renderização, mesma CSP em toda requisição', () => {
  resetSecurityTelemetryForTests()
  resetCspTransitionReportForTests()
  const lines: string[] = []
  setSecurityEventSinkForTests((_severity, line) => lines.push(line))
  try {
    for (const env of [productionEnv, { ...productionEnv, VERCEL_ENV: 'production', CSP_REPORT_ONLY: '1' }]) {
      const first = resolveCspResponseHeaders({ nonce: NONCE, env, kind: 'static-document' })
      const second = resolveCspResponseHeaders({ nonce: 'b3V0cm8tbm9uY2UtOTg3NjU0', env, kind: 'static-document' })
      assert.deepEqual(first.response.map(([name]) => name), ['Content-Security-Policy'])
      assert.equal(first.request, null, 'sem nonce para a renderização: a página continua estática')
      assert.deepEqual(first, second, 'o valor não depende da requisição (HTML e header cacheáveis)')
      assert.equal(first.response[0][1], buildStaticDocumentContentSecurityPolicy(env))
    }
    assert.equal(lines.length, 0, 'a classe B não emite csp_report_only_active')
  } finally {
    setSecurityEventSinkForTests(null)
    resetSecurityTelemetryForTests()
    resetCspTransitionReportForTests()
  }
})

// ---------------------------------------------------------------------------
// Inventário: toda página/rota de documento está em uma das listas, e o layout
// que a envolve corresponde à classe (nonce lido só na classe A).
// ---------------------------------------------------------------------------

type AppFile = { file: string; route: string; kind: 'page' | 'route' }

function walkApp(dir: string, out: AppFile[] = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = resolve(dir, entry.name)
    if (entry.isDirectory()) {
      walkApp(path, out)
      continue
    }
    const match = entry.name.match(/^(page|route)\.(tsx?|jsx?)$/)
    if (!match) continue
    const segments = relative(appRoot, dirname(path))
      .split(sep)
      .filter((segment) => segment && !/^\(.*\)$/.test(segment) && !segment.startsWith('@'))
      .map((segment) => segment.replace(/^\[+\.{0,3}([^\]]+)\]+$/, 'x'))
    out.push({ file: relative(webRoot, path), route: `/${segments.join('/')}`, kind: match[1] as 'page' | 'route' })
  }
  return out
}

/** Remove comentários (o teste olha só o código). */
function code(source: string) {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
}

function layoutChain(file: string) {
  const chain: string[] = []
  let dir = dirname(resolve(webRoot, file))
  while (dir.startsWith(appRoot)) {
    for (const name of ['layout.tsx', 'layout.ts']) {
      const candidate = resolve(dir, name)
      if (existsSync(candidate)) chain.push(code(readFileSync(candidate, 'utf8')))
    }
    if (dir === appRoot) break
    dir = dirname(dir)
  }
  return chain
}

test('inventário: toda página e rota de documento está classificada; o layout corresponde à classe', () => {
  const files = walkApp(appRoot).filter((entry) => !entry.route.startsWith('/api'))
  assert.ok(files.filter((entry) => entry.kind === 'page').length >= 30, 'varredura de páginas quebrada')
  const unclassified: string[] = []
  const wrongLayout: string[] = []
  for (const entry of files) {
    if (!isExplicitlyClassifiedDocumentPath(entry.route)) {
      unclassified.push(`${entry.file} (${entry.route})`)
      continue
    }
    if (entry.kind !== 'page') continue
    const kind = classifyCspPath(entry.route)
    const own = code(readFileSync(resolve(webRoot, entry.file), 'utf8'))
    const wrappers = [own, ...layoutChain(entry.file)].join('\n')
    if (kind === 'document') {
      if (!/<NonceDocumentTheme\b/.test(wrappers)) wrongLayout.push(`${entry.file}: classe A sem NonceDocumentTheme`)
    } else if (!/<StaticDocumentTheme\b/.test(wrappers) || /NonceDocumentTheme|x-nonce|headers\(\)/.test(wrappers)) {
      wrongLayout.push(`${entry.file}: classe B precisa de StaticDocumentTheme e não pode ler nonce/headers`)
    }
  }
  assert.deepEqual(unclassified, [], `páginas fora das listas de security-headers.ts:\n${unclassified.join('\n')}`)
  assert.deepEqual(wrongLayout, [], wrongLayout.join('\n'))

  // Layout raiz sem headers()/nonce/ThemeProvider: é ele que deixava tudo dinâmico.
  const root = code(readFileSync(resolve(appRoot, 'layout.tsx'), 'utf8'))
  assert.doesNotMatch(root, /next\/headers|headers\(\)|x-nonce|ThemeProvider|DocumentTheme/)
  // 404 global é público e estático.
  const notFound = code(readFileSync(resolve(appRoot, 'not-found.tsx'), 'utf8'))
  assert.match(notFound, /<StaticDocumentTheme\b/)
  assert.doesNotMatch(notFound, /next\/headers|x-nonce|NonceDocumentTheme/)

  // Só o componente de tema da classe A lê o nonce.
  const theme = readFileSync(resolve(webRoot, 'src/components/providers/DocumentTheme.tsx'), 'utf8')
  assert.match(theme, /export async function NonceDocumentTheme/)
  assert.match(theme, /\(await headers\(\)\)\.get\('x-nonce'\)/)
  assert.match(theme, /nonce=\{nonce\}/)
  assert.match(theme, /<NonceDocumentGate>/)
  const staticBody = theme.match(/export function StaticDocumentTheme[\s\S]*?\n\}/)?.[0] ?? ''
  assert.ok(staticBody, 'StaticDocumentTheme não encontrado')
  assert.doesNotMatch(staticBody, /headers|nonce/)
})

test('proxy classifica por caminho com a lista única e só gera CSP com nonce na classe A', () => {
  const proxy = readFileSync(resolve(webRoot, 'src/proxy.ts'), 'utf8')
  assert.match(proxy, /classifyCspPath\(request\.nextUrl\.pathname\)/)
  assert.doesNotMatch(proxy, /matchesRoutePrefix\(request\.nextUrl\.pathname, '\/api'\)/)
})

test('portão do documento com nonce: navegação vinda de documento público recarrega uma vez; nunca em laço', () => {
  const href = 'https://app.example.test/lab'
  const storage = () => {
    const map = new Map<string, string>()
    return {
      getItem: (key: string) => map.get(key) ?? null,
      map,
    }
  }
  const scripts = (...nonces: string[]) => ({
    querySelectorAll: (selector: string) => (selector === 'script[nonce]' ? nonces.map((nonce) => ({ nonce })) : []),
  })
  const withNonce = scripts('', 'abc123')
  const withoutNonce = scripts()
  // `<script nonce="">` criado no cliente pelo next-themes (navegação suave
  // entre páginas públicas) não prova documento com nonce.
  assert.equal(resolveNonceDocumentGate({ document: scripts('', ''), sessionStorage: storage(), href }), 'reload')

  // Servidor: sempre renderiza (o HTML do servidor só existe na classe A).
  assert.equal(resolveNonceDocumentGate({ document: undefined, sessionStorage: undefined, href }), 'allowed')
  // Documento entregue com nonce (classe A): renderiza.
  assert.equal(resolveNonceDocumentGate({ document: withNonce, sessionStorage: storage(), href }), 'allowed')
  // Navegação suave a partir de documento público (CSP da classe B): recarrega.
  assert.equal(resolveNonceDocumentGate({ document: withoutNonce, sessionStorage: storage(), href }), 'reload')
  // Já recarregou esta URL e ainda sem nonce: bloqueia (falha fechada, sem laço).
  const marked = storage()
  marked.map.set(NONCE_DOCUMENT_RELOAD_KEY, href)
  assert.equal(resolveNonceDocumentGate({ document: withoutNonce, sessionStorage: marked, href }), 'blocked')
  // Marcador de outra URL não bloqueia esta.
  const other = storage()
  other.map.set(NONCE_DOCUMENT_RELOAD_KEY, 'https://app.example.test/portal')
  assert.equal(resolveNonceDocumentGate({ document: withoutNonce, sessionStorage: other, href }), 'reload')
  // sessionStorage indisponível: recarrega (o servidor entrega a classe A).
  assert.equal(resolveNonceDocumentGate({ document: withoutNonce, sessionStorage: undefined, href }), 'reload')

  const gate = readFileSync(resolve(webRoot, 'src/components/providers/NonceDocumentGate.tsx'), 'utf8')
  assert.match(gate, /^'use client'/)
  assert.match(gate, /window\.location\.replace\(/)
  assert.doesNotMatch(gate, /console\.|posthog/i)
})
