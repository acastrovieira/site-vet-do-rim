// Guardrails textuais: este arquivo lê código, SQL, YAML ou JSON como texto e NÃO executa
// código de `src/`. Não conta para a cobertura (ITER-004 AC3, AC6).
// Não importa nada de `src/`, `scripts/` nem `supabase/functions/` em tempo de execução
// (só `node:*` e `typescript` para AST); conferido por guardrails-sem-import.test.ts.
// Tema: CSP, cabeçalhos de segurança, next.config e vercel.json.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import test from 'node:test'

// Diretório `tests/unit`: os caminhos relativos dos testes movidos continuam válidos.
const testsUnitDir = resolve(import.meta.dirname, '..')

// ---------------------------------------------------------------------------
// Origem: tests/unit/cybersecurity-hardening.test.ts
// ---------------------------------------------------------------------------

const webRoot = resolve(testsUnitDir, '../..')

const repoRoot = resolve(webRoot, '..')

test('20261118120000 hardening migration enforces CRIT-01/HIGH-01..04 and 8-scope rate limiting', () => {
  const migration = readFileSync(
    resolve(repoRoot, 'supabase/migrations/20261118120000_security_audit_total_hardening.sql'),
    'utf8',
  )

  assert.match(migration, /ALTER TABLE public\.profiles FORCE ROW LEVEL SECURITY/)
  assert.match(migration, /DROP POLICY IF EXISTS "profiles_select_own_or_admin" ON public\.profiles/)
  assert.match(migration, /CREATE POLICY "profiles_select_own"/)
  assert.match(migration, /REVOKE INSERT, UPDATE, DELETE ON TABLE public\.laudos_pdf FROM authenticated/)
  assert.match(migration, /DROP POLICY IF EXISTS laudos_pdf_insert_active_clinical_member ON public\.laudos_pdf/)
  assert.match(migration, /uq_laudos_pdf_storage_path/)
  assert.match(migration, /chk_laudos_pdf_canonical_storage_path/)
  assert.match(migration, /p_object_name ~ '\^clinics\/\[0-9a-fA-F-\]\{36\}\/laudos\/\[0-9a-fA-F-\]\{36\}\/original\\\.pdf\$'/)
  assert.match(migration, /AND private\.has_clinic_role\(l\.clinic_id, p_allowed_roles\)/)
  assert.match(migration, /ALTER TABLE public\.tutores ALTER COLUMN clinic_id SET NOT NULL/)
  assert.match(migration, /ALTER TABLE public\.laudos_pdf ALTER COLUMN clinic_id SET NOT NULL/)
  assert.match(migration, /prevent_direct_pet_death_transition/)
  assert.match(migration, /ALTER TABLE private\.clinical_rate_limit_windows FORCE ROW LEVEL SECURITY/)

  for (const scope of [
    'laudo_reserve',
    'laudo_abandon',
    'laudo_local_extraction',
    'laudo_ai_parse',
    'lab_export',
    'pets_mutation',
    'tutores_mutation',
    'profile_mutation',
  ]) {
    assert.match(migration, new RegExp(`WHEN '${scope}'`))
  }
})

// ---------------------------------------------------------------------------
// Origem: tests/unit/iter003-csp-headers.test.ts
// ---------------------------------------------------------------------------

test('next.config.ts applies non-CSP headers everywhere and CSP only to proxy-excluded static paths', () => {
  const nextConfig = readFileSync(resolve(webRoot, 'next.config.ts'), 'utf8')
  assert.match(nextConfig, /SECURITY_HEADERS/)
  assert.match(nextConfig, /PROXY_EXCLUDED_STATIC_SOURCES/)
  assert.match(nextConfig, /STATIC_ASSET_CONTENT_SECURITY_POLICY/)
  assert.doesNotMatch(nextConfig, /SECURITY_CSP|buildContentSecurityPolicy/)
  assert.match(nextConfig, /\/auth\/\(\.\*\)/)
  assert.match(nextConfig, /no-referrer/)
})

test('proxy generates a nonce per request, forwards it to rendering and sets CSP on every return path', () => {
  const proxy = readFileSync(resolve(webRoot, 'src/proxy.ts'), 'utf8')
  assert.match(proxy, /generateCspNonce\(\)/)
  assert.match(proxy, /resolveCspResponseHeaders\(/)
  assert.match(proxy, /'x-nonce'/)
  assert.match(proxy, /requestHeaders\.set\('Content-Security-Policy'/)
  // Todas as respostas do proxy passam por withSecurityPolicy: a função
  // exportada só delega a handleProxy e embrulha o resultado.
  const exported = proxy.match(/export async function proxy\(request: NextRequest\) \{([\s\S]*?)\n\}/)
  assert.ok(exported)
  assert.match(exported[1], /return withSecurityPolicy\(await handleProxy\(request, csp\), csp\)/)
  assert.equal((exported[1].match(/\breturn\b/g) ?? []).length, 1)
  assert.equal((proxy.match(/export (?:async )?function/g) ?? []).length, 1)
  assert.doesNotMatch(proxy, /NextResponse\.next\(\{\s*request\s*\}\)/, 'NextResponse.next deve levar os headers com nonce')

  // CSP híbrida (D12 revista em 2026-12-02): o nonce é lido só no tema da
  // classe A (área logada e /auth); o layout raiz não lê headers().
  const theme = readFileSync(resolve(webRoot, 'src/components/providers/DocumentTheme.tsx'), 'utf8')
  assert.match(theme, /\(await headers\(\)\)\.get\('x-nonce'\)/)
  assert.match(theme, /<ThemeProvider[^>]*nonce=\{nonce\}/)
  for (const segment of ['lab', 'portal', 'auth']) {
    const layout = readFileSync(resolve(webRoot, `src/app/${segment}/layout.tsx`), 'utf8')
    assert.match(layout, /<NonceDocumentTheme>/, `${segment}/layout.tsx precisa do tema com nonce`)
  }
})

test('repository no longer ships the *.supabase.co CSP wildcard in any header source', () => {
  for (const file of ['web/src/lib/security-headers.ts', 'web/vercel.json', 'web/next.config.ts', 'web/src/proxy.ts']) {
    const source = readFileSync(resolve(repoRoot, file), 'utf8')
    assert.doesNotMatch(source, /(?:https|wss):\/\/\*\.supabase\.co/, file)
  }
})

// ADV-07 (revisão adversarial): o otimizador de imagens não pode buscar host
// externo. O app só usa next/image com arquivos de /public; um curinga em
// `images.remotePatterns` faria de /_next/image um proxy aberto de imagens.
test('ADV-07: next/image só com src local e sem remotePatterns/domains no next.config.ts', async () => {
  const nextConfigSource = readFileSync(resolve(webRoot, 'next.config.ts'), 'utf8')
  assert.doesNotMatch(nextConfigSource, /remotePatterns|domains\s*:|supabase\.co/)
  assert.match(nextConfigSource, /images: \{/, 'bloco images esperado (formatos/qualidades)')

  const { readdirSync } = await import('node:fs')
  const files: string[] = []
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = resolve(dir, entry.name)
      if (entry.isDirectory()) walk(path)
      else if (/\.(tsx?|jsx?)$/.test(entry.name)) files.push(path)
    }
  }
  walk(resolve(webRoot, 'src'))
  let usages = 0
  for (const file of files) {
    const source = readFileSync(file, 'utf8')
    if (!/from ['"]next\/(legacy\/)?image['"]/.test(source)) continue
    for (const match of source.matchAll(/<Image\b([\s\S]*?)\/?>/g)) {
      usages += 1
      const src = match[1].match(/\bsrc=(?:"([^"]*)"|'([^']*)'|\{([^}]*)\})/)
      assert.ok(src, `${file}: <Image> sem src`)
      const literal = src[1] ?? src[2]
      assert.ok(literal !== undefined, `${file}: <Image src={…}> dinâmico exige revisão (ADV-07)`)
      assert.match(literal, /^\/[^/]/, `${file}: <Image src="${literal}"> precisa ser arquivo local`)
    }
  }
  assert.ok(usages >= 5, 'varredura de next/image quebrada')
})

// ---------------------------------------------------------------------------
// Origem: tests/unit/iter003-csp-hybrid.test.ts
// ---------------------------------------------------------------------------

test('proxy classifica por caminho com a lista única e só gera CSP com nonce na classe A', () => {
  const proxy = readFileSync(resolve(webRoot, 'src/proxy.ts'), 'utf8')
  assert.match(proxy, /classifyCspPath\(request\.nextUrl\.pathname\)/)
  assert.doesNotMatch(proxy, /matchesRoutePrefix\(request\.nextUrl\.pathname, '\/api'\)/)
})

// ---------------------------------------------------------------------------
// Origem: tests/unit/cybersecurity-hardening.test.ts (metade textual de teste dividido)
// ---------------------------------------------------------------------------

test('single-source security headers keep hardened CSP, wasm-unsafe-eval and no duplicate in vercel.json (ITER-003) [guardrail]', () => {
  const vercel = JSON.parse(readFileSync(resolve(webRoot, 'vercel.json'), 'utf8')) as {
    headers?: Array<{ source: string; headers: Array<{ key: string; value: string }> }>
  }
  // ITER-003 (AC24): vercel.json não duplica CSP nem headers de segurança.
  const vercelKeys = (vercel.headers ?? []).flatMap((rule) => rule.headers.map((h) => h.key.toLowerCase()))
  for (const key of ['content-security-policy', 'referrer-policy', 'x-frame-options', 'strict-transport-security']) {
    assert.equal(vercelKeys.includes(key), false, `vercel.json duplica ${key}`)
  }

  const nextConfig = readFileSync(resolve(webRoot, 'next.config.ts'), 'utf8')
  assert.match(nextConfig, /SECURITY_HEADERS/)
  assert.match(nextConfig, /PROXY_EXCLUDED_STATIC_SOURCES/)
  assert.match(nextConfig, /async headers\(\)/)
  assert.match(nextConfig, /\/auth\/\(\.\*\)/)
  assert.match(nextConfig, /no-referrer/)
})

// ---------------------------------------------------------------------------
// Origem: tests/unit/iter003-csp-headers.test.ts (metade textual de teste dividido)
// ---------------------------------------------------------------------------

test('proxy response headers: exactly one enforced CSP; Report-Only phase keeps the nonce visible to rendering [guardrail]', () => {
  const nextConfig = readFileSync(resolve(webRoot, 'next.config.ts'), 'utf8')
  assert.doesNotMatch(nextConfig, /CSP_REPORT_ONLY/, 'a troca de fase é só por variável de runtime no proxy')
})

// ---------------------------------------------------------------------------
// Origem: tests/unit/iter003-csp-hybrid.test.ts (metade textual de teste dividido)
// ---------------------------------------------------------------------------

// Auxiliares copiados de iter003-csp-hybrid.test.ts (mesmo texto), só para a metade textual.
const cspHybridAppRoot = resolve(webRoot, 'src/app')
function cspHybridCode(source: string) {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
}

test('inventário: toda página e rota de documento está classificada; o layout corresponde à classe [guardrail]', () => {
  // Layout raiz sem headers()/nonce/ThemeProvider: é ele que deixava tudo dinâmico.
  const root = cspHybridCode(readFileSync(resolve(cspHybridAppRoot, 'layout.tsx'), 'utf8'))
  assert.doesNotMatch(root, /next\/headers|headers\(\)|x-nonce|ThemeProvider|DocumentTheme/)
  // 404 global é público e estático.
  const notFound = cspHybridCode(readFileSync(resolve(cspHybridAppRoot, 'not-found.tsx'), 'utf8'))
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

test('home classe B: page.tsx mantém StaticDocumentTheme; seções da home sem headers()/cookies()/nonce nem use client [guardrail]', () => {
  // ITER-006 (AC10, T6b.7): o inventário da CSP híbrida lê só a página e os
  // layouts. Com a home cortada em `src/components/marketing/home/`, um
  // `headers()` numa seção tornaria `/` dinâmica sem que a negativa da página
  // visse. Conjunto pela regra de tests/unit/support/home-sources.json (inline:
  // guardrails só importam node:* e typescript).
  const manifest = JSON.parse(readFileSync(resolve(testsUnitDir, 'support/home-sources.json'), 'utf8')) as {
    page: string
    dir: string
    minFiles: number
  }
  const sectionFiles: string[] = []
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name)
      if (entry.isDirectory()) walk(full)
      else if (/\.tsx?$/.test(entry.name)) sectionFiles.push(full)
    }
  }
  walk(resolve(webRoot, manifest.dir))
  const paths = [resolve(webRoot, manifest.page), ...sectionFiles.sort()]
  assert.ok(paths.length >= manifest.minFiles, `conjunto da home com ${paths.length} arquivos (mínimo ${manifest.minFiles})`)

  const forbidden = /next\/headers|headers\(\)|cookies\(\)|x-nonce|NonceDocumentTheme/
  assert.match("import { headers } from 'next/headers'", forbidden, 'autoteste da regex')
  for (const path of paths) {
    const source = cspHybridCode(readFileSync(path, 'utf8'))
    assert.doesNotMatch(source, forbidden, relative(webRoot, path))
  }
  for (const path of sectionFiles) {
    assert.doesNotMatch(readFileSync(path, 'utf8'), /^\s*['"]use client['"]/m, `${relative(webRoot, path)}: use client`)
  }
  // Positivas: o tema estático e o JSON-LD continuam na página.
  const page = readFileSync(resolve(webRoot, manifest.page), 'utf8')
  assert.match(page, /<StaticDocumentTheme\b/)
  assert.match(page, /type="application\/ld\+json"/)
  assert.match(page, /export const metadata\b/)
})

test('portão do documento com nonce: navegação vinda de documento público recarrega uma vez; nunca em laço [guardrail]', () => {
  const gate = readFileSync(resolve(webRoot, 'src/components/providers/NonceDocumentGate.tsx'), 'utf8')
  assert.match(gate, /^'use client'/)
  assert.match(gate, /window\.location\.replace\(/)
  assert.doesNotMatch(gate, /console\.|posthog/i)
})

// ---------------------------------------------------------------------------
// Origem: tests/unit/local-extraction.test.ts (metade textual de teste dividido)
// ---------------------------------------------------------------------------

test('local flow stays provider-free and server persistence is narrowly authorized [guardrail]', () => {
  const component = readFileSync(
    resolve(testsUnitDir, '../../src/components/lab/LocalExtractionReview.tsx'),
    'utf8',
  )
  const extractor = readFileSync(
    resolve(testsUnitDir, '../../src/lib/lab/local-extraction/pdf-extractor.client.ts'),
    'utf8',
  )
  const route = readFileSync(
    resolve(testsUnitDir, '../../src/app/api/laudos/[id]/results-local/route.ts'),
    'utf8',
  )
  assert.doesNotMatch(component, /functions\.invoke|OPENAI_API_KEY|GEMINI_API_KEY/)
  assert.doesNotMatch(extractor, /openai|gemini|cdn\.jsdelivr|unpkg/i)
  // LAB-ING-002 (AC4): o fluxo de foto segue a mesma regra, sem provedor nem CDN.
  for (const photoModule of [
    'image-extractor.client.ts',
    'ocr-worker.client.ts',
    'photo-intake.ts',
    'photo-pdf.ts',
    'photo-preprocess.ts',
    'photo-confidence.ts',
    'local-review.ts',
  ]) {
    const source = readFileSync(
      resolve(testsUnitDir, '../../src/lib/lab/local-extraction', photoModule),
      'utf8',
    )
    assert.doesNotMatch(source, /openai|gemini|cdn\.jsdelivr|unpkg/i, photoModule)
  }
  assert.match(
    readFileSync(resolve(testsUnitDir, '../../src/lib/lab/local-extraction/ocr-worker.client.ts'), 'utf8'),
    /workerPath: '\/vendor\/tesseract\/worker\.min\.js'/,
  )
  assert.match(component, /Conferi os parâmetros selecionados/)
  // ITER-003 (AC11): o helper único exige membership vet/clinic_admin na
  // clínica ativa (testado em clinic-required-routes.test.ts).
  assert.match(route, /authorizeClinicalRoute\(supabase, \{ mutation: true \}\)/)
  assert.match(route, /authorization\.clinicId/)
  assert.match(route, /authorization\.membershipRole !== 'clinic_admin'/)
  // ITER-002 (AC12): o UPDATE condicional virou a RPC transacional, que só
  // aceita laudo 'pendente' (ou reenvio idempotente da mesma chave).
  assert.match(route, /\.rpc\('save_local_laudo_result'/)
  assert.match(route, /laudo\.status !== 'pendente' && laudo\.status !== 'concluido'/)
  assert.match(route, /expectedPath = `clinics\/\$\{authorization\.clinicId\}\/laudos\/\$\{id\}\/original\.pdf`/)
})
