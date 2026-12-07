// Guardrails textuais: este arquivo lê código, SQL, YAML ou JSON como texto e NÃO executa
// código de `src/`. Não conta para a cobertura (ITER-004 AC3, AC6).
// Não importa nada de `src/`, `scripts/` nem `supabase/functions/` em tempo de execução
// (só `node:*` e `typescript` para AST); conferido por guardrails-sem-import.test.ts.
// Tema: componentes, textos de interface e templates de e-mail.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import test from 'node:test'

// Diretório `tests/unit`: os caminhos relativos dos testes movidos continuam válidos.
const testsUnitDir = resolve(import.meta.dirname, '..')

// ---------------------------------------------------------------------------
// Origem: tests/unit/auth-email-templates.test.ts
// ---------------------------------------------------------------------------

const webRoot = resolve(testsUnitDir, '../..')

const templatesDir = resolve(webRoot, '../supabase/templates')

const expectations = [
  ['recovery.html', 'recovery'],
  ['confirmation.html', 'signup'],
  ['email_change.html', 'email_change'],
  ['magic_link.html', 'magiclink'],
  ['invite.html', 'invite'],
] as const

test('auth email templates are branded Vet do Rim and link only to the intermediate confirmation page', () => {
  for (const [file, type] of expectations) {
    const html = readFileSync(resolve(templatesDir, file), 'utf8')
    assert.match(html, /Vet do Rim/)
    assert.match(html, /vetdorim\.com\.br/)
    assert.ok(
      html.includes(`{{ .SiteURL }}/auth/confirmar?token_hash={{ .TokenHash }}&type=${type}`),
      `${file} deve usar token_hash com type=${type} na página intermediária (ITER-003, AC18)`,
    )
    assert.doesNotMatch(html, /\/auth\/callback/, `${file} nao pode apontar para o callback GET`)
    assert.doesNotMatch(html, /supabase\.co/i, `${file} nao pode expor supabase.co`)
    assert.doesNotMatch(html, /ConfirmationURL/, `${file} nao pode usar ConfirmationURL`)
    assert.doesNotMatch(html, /<script/i)
  }
})

test('email token hashes are verified only by the POST handler with an allowlist and without leaking provider errors', () => {
  const callback = readFileSync(resolve(webRoot, 'src/app/auth/callback/route.ts'), 'utf8')
  const confirmation = readFileSync(resolve(webRoot, 'src/lib/auth-email-confirmation.ts'), 'utf8')
  const verify = readFileSync(resolve(webRoot, 'src/app/auth/confirmar/verificar/route.ts'), 'utf8')
  const shared = readFileSync(resolve(webRoot, 'src/lib/auth-callback.ts'), 'utf8')

  for (const type of ['recovery', 'signup', 'email_change', 'magiclink', 'invite', 'email']) {
    assert.match(confirmation, new RegExp(`'${type}'`))
  }
  assert.match(confirmation, /EMAIL_OTP_TYPE_SET\.has\(value\)/)
  assert.doesNotMatch(callback, /verifyOtp/)
  assert.match(verify, /auth\.verifyOtp\(\{ token_hash, type \}\)/)
  assert.match(shared, /notice=email_confirmado/)
  for (const source of [callback, confirmation, verify, shared]) {
    assert.doesNotMatch(source, /error\.message|console\.(?:error|warn|log)/)
  }
})

test('password recovery classifies email cooldown and rate limit errors', () => {
  const form = readFileSync(
    resolve(webRoot, 'src/app/auth/recuperar-senha/RecoverForm.tsx'),
    'utf8',
  )

  assert.match(form, /over_email_send_rate_limit/)
  assert.match(form, /only request this after/)
  assert.match(form, /60 segundos/)
})

// ---------------------------------------------------------------------------
// Origem: tests/unit/frontend-safety.test.ts
// ---------------------------------------------------------------------------

test('root errors, private-route contact controls and animation timers fail safely', () => {
  const webRoot = resolve(testsUnitDir, '../..')
  const rootError = readFileSync(resolve(webRoot, 'src/app/global-error.tsx'), 'utf8')
  const whatsapp = readFileSync(resolve(webRoot, 'src/components/marketing/WhatsAppFloat.tsx'), 'utf8')
  const demo = readFileSync(resolve(webRoot, 'src/components/marketing/ProductDemo.tsx'), 'utf8')
  const motionActivity = readFileSync(resolve(webRoot, 'src/hooks/useMotionActivity.ts'), 'utf8')
  const toast = readFileSync(resolve(webRoot, 'src/components/ui/Toast.tsx'), 'utf8')

  assert.match(rootError, /<html lang="pt-BR">/)
  assert.match(rootError, /<body/)
  assert.doesNotMatch(rootError, /error\.message|error\.stack/)
  for (const prefix of ['/auth', '/lab', '/portal', '/admin', '/dashboard']) {
    assert.match(whatsapp, new RegExp(prefix.replace('/', '\\/')))
  }
  assert.match(demo, /if \(interval\) clearInterval\(interval\)/)
  assert.match(demo, /performance\.now\(\)/)
  assert.match(demo, /playing && canAnimate/)
  assert.match(motionActivity, /useSyncExternalStore/)
  assert.match(motionActivity, /visibilitychange/)
  assert.match(motionActivity, /IntersectionObserver/)
  assert.match(motionActivity, /window\.addEventListener\('blur'/)
  assert.match(motionActivity, /media\.removeEventListener\('change'/)
  // ITER-006 (AC7, D6): o provedor raiz saiu; a mesma asserção vale em cada consumidor vivo.
  assert.match(demo, /<MotionConfig reducedMotion="user">/)
  assert.match(toast, /<MotionConfig reducedMotion="user">/)
})

// ---------------------------------------------------------------------------
// ITER-006 (AC6, AC7): varreduras de `src` por import de `framer-motion` e de `jspdf`
// ---------------------------------------------------------------------------

function listSourceFiles(dir: string): string[] {
  const files: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = resolve(dir, entry.name)
    if (entry.isDirectory()) files.push(...listSourceFiles(full))
    else if (/\.(?:ts|tsx|js|jsx|mjs|cjs)$/.test(entry.name)) files.push(full)
  }
  return files.sort()
}

// `import x from 'm'`, `import { a } from "m"`, `import * as x from 'm'`, `import 'm'` e
// `export … from 'm'` (estáticos). `import('m')` dinâmico NÃO casa (não tem `from` nem espaço).
function staticImportPattern(moduleNames: string[]) {
  const names = moduleNames.map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')
  return new RegExp(`(?:^|\\n)\\s*(?:import|export)\\s+(?:type\\s+)?(?:[^'";]*?\\s+from\\s+)?['"](?:${names})(?:/[^'"]*)?['"]`)
}

const MOTION_IMPORT = staticImportPattern(['framer-motion', 'motion'])
const JSPDF_STATIC_IMPORT = staticImportPattern(['jspdf', 'jspdf-autotable'])

test('import patterns of the src scans match synthetic samples (they cannot pass by a broken regex)', () => {
  for (const sample of [
    "import jsPDF from 'jspdf'",
    'import autoTable from "jspdf-autotable"',
    "import { jsPDF } from 'jspdf'",
    "import * as pdf from 'jspdf'",
    "import 'jspdf-autotable'",
    "export { jsPDF } from 'jspdf'",
    "// cabeçalho\nimport {\n  jsPDF,\n} from 'jspdf'",
  ]) {
    assert.match(sample, JSPDF_STATIC_IMPORT, sample)
  }
  for (const sample of [
    "const { jsPDF } = await import('jspdf')",
    "import('jspdf-autotable')",
    "import { foo } from 'jspdfx'",
    "import { foo } from './jspdf-helpers'",
  ]) {
    assert.doesNotMatch(sample, JSPDF_STATIC_IMPORT, sample)
  }
  assert.match("import { motion, AnimatePresence, MotionConfig } from 'framer-motion'", MOTION_IMPORT)
  assert.match("import { MotionConfig } from 'motion/react'", MOTION_IMPORT)
  assert.doesNotMatch("import { useMotionActivity } from '@/hooks/useMotionActivity'", MOTION_IMPORT)
})

test('every src file that imports framer-motion wraps its motion in MotionConfig reducedMotion="user"', () => {
  const webRoot = resolve(testsUnitDir, '../..')
  const files = listSourceFiles(resolve(webRoot, 'src'))
  assert.ok(files.length >= 100, `varredura de src com poucos arquivos (${files.length})`)
  const importers = files.filter((file) => MOTION_IMPORT.test(readFileSync(file, 'utf8')))
  const importerPaths = importers.map((file) => relative(webRoot, file).replaceAll('\\', '/'))
  // Piso: os dois consumidores vivos (ProductDemo e Toast); a lista não pode ficar vazia.
  assert.ok(importers.length >= 2, `importadores de framer-motion: ${importerPaths.join(', ')}`)
  assert.ok(importerPaths.includes('src/components/marketing/ProductDemo.tsx'))
  assert.ok(importerPaths.includes('src/components/ui/Toast.tsx'))
  for (const [index, file] of importers.entries()) {
    assert.match(
      readFileSync(file, 'utf8'),
      /<MotionConfig reducedMotion="user">/,
      `${importerPaths[index]} importa framer-motion sem <MotionConfig reducedMotion="user">`,
    )
  }
  // O layout raiz não volta a carregar framer-motion (direto ou pelo provedor removido).
  const layout = readFileSync(resolve(webRoot, 'src/app/layout.tsx'), 'utf8')
  assert.doesNotMatch(layout, /framer-motion|MotionPreferencesProvider|MotionConfig/)
})

test('jspdf and jspdf-autotable are never imported statically in src (loaded only on PDF export)', () => {
  const webRoot = resolve(testsUnitDir, '../..')
  const files = listSourceFiles(resolve(webRoot, 'src'))
  assert.ok(files.length >= 100, `varredura de src com poucos arquivos (${files.length})`)
  const offenders = files
    .filter((file) => JSPDF_STATIC_IMPORT.test(readFileSync(file, 'utf8')))
    .map((file) => relative(webRoot, file))
  assert.deepEqual(offenders, [], `import estático de jspdf: ${offenders.join(', ')}`)
  // Positiva: o carregamento dinâmico continua no ponto de exportação.
  const pdfExport = readFileSync(resolve(webRoot, 'src/lib/lab-free/pdf-export.ts'), 'utf8')
  assert.match(pdfExport, /import\('jspdf'\)/)
  assert.match(pdfExport, /import\('jspdf-autotable'\)/)
})

/**
 * ITER-006 (AC10, AC12): conjunto de fontes da home (`page.tsx` + seções e dados
 * em `src/components/marketing/home/`), pela regra de
 * `tests/unit/support/home-sources.json`. Inline porque guardrails só importam
 * `node:*` e `typescript` (guardrails-sem-import.test.ts); mesma regra de
 * `support/home-sources.ts`: page + todo .ts/.tsx da pasta, recursivo, em
 * ordem, com piso `minFiles`.
 */
function readHomeSourcesInline(): Array<{ path: string; source: string }> {
  const manifest = JSON.parse(readFileSync(resolve(testsUnitDir, 'support/home-sources.json'), 'utf8')) as {
    page: string
    dir: string
    minFiles: number
  }
  const files: string[] = []
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name)
      if (entry.isDirectory()) walk(full)
      else if (/\.tsx?$/.test(entry.name)) files.push(full)
    }
  }
  walk(resolve(webRoot, manifest.dir))
  const paths = [resolve(webRoot, manifest.page), ...files.sort()]
  assert.ok(paths.length >= manifest.minFiles, `conjunto da home com ${paths.length} arquivos (mínimo ${manifest.minFiles})`)
  return paths.map((path) => ({ path: relative(webRoot, path), source: readFileSync(path, 'utf8') }))
}

test('public marketing excludes unverified metrics and nominal clinical testimonials', () => {
  const webRoot = resolve(testsUnitDir, '../..')
  const home = readHomeSourcesInline().map((file) => file.source).join('\n')
  const principles = readFileSync(resolve(webRoot, 'src/components/marketing/AnimatedStats.tsx'), 'utf8')
  const evidencePolicy = readFileSync(resolve(webRoot, 'src/components/marketing/TestimonialsCarousel.tsx'), 'utf8')
  const demo = readFileSync(resolve(webRoot, 'src/components/marketing/ProductDemo.tsx'), 'utf8')
  const publicMarketing = [home, principles, evidencePolicy].join('\n')

  assert.doesNotMatch(publicMarketing, /500\+|98%|Histórias reais|Ana Paula S\.|Carlos Menezes|Rodrigo Almeida/)
  assert.doesNotMatch(publicMarketing, /conseguimos estabilizar|reduziu drasticamente as crises|recuperação foi muito além/i)
  assert.match(home, /Compromissos públicos verificáveis/)
  assert.match(principles, /Decisão clínica humana/)
  assert.match(evidencePolicy, /Indicadores com metodologia/)
  assert.match(demo, /Demonstração ilustrativa com dados fictícios/)
})

test('rendered logos use bounded optimized derivatives', () => {
  const webRoot = resolve(testsUnitDir, '../..')
  const sources = [
    'src/components/ui/VetDoRimLogo.tsx',
    'src/components/marketing/Header.tsx',
    'src/components/marketing/Footer.tsx',
  ].map((path) => readFileSync(resolve(webRoot, path), 'utf8'))
    // ITER-006 (AC8, AC10): `page.tsx` mais as seções da home.
    .concat(readHomeSourcesInline().map((file) => file.source))
    .join('\n')
  // Positiva: a home continua citando o símbolo em WebP (a negativa não roda cega).
  assert.match(sources, /src="\/logo\/symbol-gold\.webp"/)

  for (const legacyAsset of [
    '/logo/5.png',
    '/logo/Monocromática - Dourada.png',
    '/logo/Monocromática - Fundo Escuro.png',
  ]) {
    assert.doesNotMatch(sources, new RegExp(legacyAsset.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
  }

  for (const optimizedAsset of [
    'public/logo/symbol-gold.webp',
    'public/logo/logo-gold-vertical.webp',
    'public/logo/logo-dark-vertical.webp',
  ]) {
    assert.ok(statSync(resolve(webRoot, optimizedAsset)).size <= 100_000)
  }

  const footer = readFileSync(
    resolve(webRoot, 'src/components/marketing/Footer.tsx'),
    'utf8',
  )
  assert.match(footer, /symbol-gold\.webp[\s\S]*?loading="eager"/)
})

test('public/logo holds only the bounded WebP derivatives (original artwork stays out of the repository)', () => {
  // ITER-006 (AC13, D4): os 11 originais PNG/SVG (46,9 MB) saíram do HEAD; o dono guarda a cópia.
  const webRoot = resolve(testsUnitDir, '../..')
  const logoDir = resolve(webRoot, 'public/logo')
  const entries = readdirSync(logoDir, { withFileTypes: true })
  // Piso: os três WebP usados pela interface (a lista não pode ficar vazia nem menor).
  assert.deepEqual(
    entries.map((entry) => entry.name).sort(),
    ['logo-dark-vertical.webp', 'logo-gold-vertical.webp', 'symbol-gold.webp'],
  )
  for (const entry of entries) {
    assert.ok(entry.isFile(), `public/logo/${entry.name} não é arquivo`)
    assert.match(entry.name, /\.webp$/, `public/logo/${entry.name} não é .webp`)
    assert.ok(statSync(resolve(logoDir, entry.name)).size <= 100_000, `public/logo/${entry.name} > 100.000 B`)
  }
})

test('authenticated forms fail closed on session, cleanup and quota errors', () => {
  const webRoot = resolve(testsUnitDir, '../..')
  const resetForm = readFileSync(
    resolve(webRoot, 'src/app/auth/redefinir-senha/ResetForm.tsx'),
    'utf8',
  )
  const profileForm = readFileSync(
    resolve(webRoot, 'src/app/lab/perfil/ProfileForm.tsx'),
    'utf8',
  )
  const uploader = readFileSync(
    resolve(webRoot, 'src/components/lab/LaudoUploader.tsx'),
    'utf8',
  )
  const labLayout = readFileSync(
    resolve(webRoot, 'src/app/lab/layout.tsx'),
    'utf8',
  )
  const labShell = readFileSync(
    resolve(webRoot, 'src/components/lab/LabShell.tsx'),
    'utf8',
  )
  const tutorActions = readFileSync(
    resolve(webRoot, 'src/app/lab/tutores/[id]/TutorPetActions.tsx'),
    'utf8',
  )
  const laudosPage = readFileSync(
    resolve(webRoot, 'src/app/lab/pacientes/[petId]/laudos/page.tsx'),
    'utf8',
  )

  assert.match(resetForm, /recoveryAuthorized/)
  assert.match(resetForm, /if \(!recoveryAuthorized\)/)
  assert.match(resetForm, /setStatus\('no-session'\)/)
  assert.doesNotMatch(resetForm, /event === 'SIGNED_IN'/)
  assert.match(profileForm, /error: authError/)
  assert.match(profileForm, /lastRequestedEmail/)
  assert.match(profileForm, /role="alert"/)
  assert.equal((profileForm.match(/\.select\('id'\)\s*\.maybeSingle\(\)/g) ?? []).length, 2)
  assert.match(profileForm, /router\.refresh\(\)/)
  assert.match(uploader, /aiQuotaStatus !== 'ready'/)
  assert.match(uploader, /setAiQuotaStatus\('error'\)/)
  assert.match(uploader, /\}, \[pdfUrl\]\)/)
  assert.match(uploader, /body\.storageCleanup === 'unconfirmed'/)
  assert.match(uploader, /setCleanupBlocked\(true\)/)
  assert.match(uploader, /status === 'error' && !laudoId && !cleanupBlocked/)
  assert.match(uploader, /if \(!pdfFile \|\| laudoId \|\| cleanupBlocked \|\| operationInFlightRef\.current\) return/)
  assert.match(uploader, /laudoId && !result && aiReview === null && !aiReviewPendingElsewhere && \(status === 'done' \|\| status === 'error'\)/)
  assert.match(uploader, /Tentar análise novamente/)
  assert.match(uploader, /disabled=\{isPending \|\| cleanupBlocked\}/)
  assert.doesNotMatch(labLayout, /userEmail=|user\.email/)
  assert.doesNotMatch(labLayout, /<LabShell user=\{user\}/)
  assert.doesNotMatch(labShell, /import type \{ User \}/)
  assert.doesNotMatch(labShell, /userEmail/)
  assert.match(labShell, /const \{ error \} = await supabase\.auth\.signOut\(\)/)
  assert.match(labShell, /logoutError/)
  assert.match(labShell, /md:translate-x-0/)
  assert.match(labShell, /md:ml-64/)
  assert.match(labShell, /inert=\{!sidebarInteractive\}/)
  assert.match(uploader, /grid grid-cols-1 lg:grid-cols-2/)
  assert.match(tutorActions, /max-h-\[calc\(100dvh-1\.5rem\)\] overflow-y-auto/)
  assert.match(tutorActions, /\/api\/pets\/\$\{pet\.id\}\/obito/)
  assert.match(tutorActions, /requestJsonMutation\(/)
  assert.match(tutorActions, /method: 'PATCH'/)
  assert.match(tutorActions, /isMutationOutcomeAmbiguous\(result\)/)
  assert.doesNotMatch(tutorActions, /createClient|\.from\('(?:pets|triagens|follow_ups)'\)/)
  assert.doesNotMatch(tutorActions, /status_paciente:\s*'obito'/)
  assert.match(laudosPage, /min-w-0 truncate/)
})

test('authenticated UI prevents duplicate mutations and false clinical references', () => {
  const webRoot = resolve(testsUnitDir, '../..')
  const sources = [
    'src/components/auth/CadastroForm.tsx',
    'src/components/auth/LoginForm.tsx',
    'src/app/auth/recuperar-senha/RecoverForm.tsx',
    'src/app/auth/redefinir-senha/ResetForm.tsx',
    'src/app/lab/pacientes/novo/PacienteForm.tsx',
    'src/app/lab/tutores/novo/TutorForm.tsx',
    'src/app/lab/perfil/ProfileForm.tsx',
    'src/app/lab/tutores/[id]/TutorPetActions.tsx',
    'src/components/lab/LaudoUploader.tsx',
    'src/components/lab/LabShell.tsx',
    'src/app/portal/PortalLogoutButton.tsx',
  ].map((path) => readFileSync(resolve(webRoot, path), 'utf8'))

  for (const source of sources) {
    assert.match(source, /InFlightRef\.current/)
  }

  for (const formPath of [
    'src/app/lab/pacientes/novo/PacienteForm.tsx',
    'src/app/lab/tutores/novo/TutorForm.tsx',
  ]) {
    const createForm = readFileSync(resolve(webRoot, formPath), 'utf8')
    assert.match(createForm, /isMutationOutcomeAmbiguous\(result\)/)
    assert.match(createForm, /setSubmissionLocked\(true\)/)
    assert.match(createForm, /if \(releaseSubmission\)/)
    assert.match(createForm, /Confira a lista antes de reenviar/)
  }

  const evolutionTable = readFileSync(
    resolve(webRoot, 'src/components/lab/LabEvolutionTable.tsx'),
    'utf8',
  )
  assert.doesNotMatch(evolutionTable, /getRefForSpecies|resolveReferenceSpecies/)
  assert.match(evolutionTable, /observationsHaveComparableUnits\(row\.values\)/)
  assert.match(evolutionTable, /Faixa impressa no laudo quando completa/)
  assert.match(evolutionTable, /aria-expanded=\{!isCollapsed\}/)

  const patientPage = readFileSync(
    resolve(webRoot, 'src/app/lab/pacientes/[petId]/page.tsx'),
    'utf8',
  )
  assert.match(patientPage, /pendente: \{ label: 'Aguardando extração'/)
  assert.match(patientPage, /processando: \{ label: 'Processando'/)
  assert.match(patientPage, /abandonado: \{ label: 'Descartado'/)
})

test('registration and theme controls remain visible in light and dark modes', () => {
  const webRoot = resolve(testsUnitDir, '../..')
  const registrationPage = readFileSync(
    resolve(webRoot, 'src/app/auth/cadastro/page.tsx'),
    'utf8',
  )
  const registrationForm = readFileSync(
    resolve(webRoot, 'src/components/auth/CadastroForm.tsx'),
    'utf8',
  )
  const themeToggle = readFileSync(
    resolve(webRoot, 'src/components/ui/ThemeToggle.tsx'),
    'utf8',
  )
  const loginForm = readFileSync(
    resolve(webRoot, 'src/components/auth/LoginForm.tsx'),
    'utf8',
  )
  const recoverPage = readFileSync(
    resolve(webRoot, 'src/app/auth/recuperar-senha/page.tsx'),
    'utf8',
  )
  const resetPage = readFileSync(
    resolve(webRoot, 'src/app/auth/redefinir-senha/page.tsx'),
    'utf8',
  )

  assert.match(registrationPage, /<ThemeToggle \/>/)
  assert.match(registrationPage, /dark:bg-\[#0A0A0C\]/)
  assert.match(registrationPage, /dark:text-white/)
  assert.match(registrationForm, /dark:bg-\[#111827\]/)
  assert.match(registrationForm, /dark:text-science-100/)
  assert.match(themeToggle, /text-slate-500/)
  assert.match(themeToggle, /dark:text-white\/60/)
  assert.match(themeToggle, /resolvedTheme/)
  assert.match(themeToggle, /type="button"/)
  assert.match(themeToggle, /aria-label=\{toggleLabel\}/)
  assert.match(themeToggle, /min-h-11 min-w-11/)
  assert.match(themeToggle, /inverted/)
  assert.match(loginForm, /dark:bg-white\/5/)
  assert.match(loginForm, /dark:text-white/)
  assert.match(recoverPage, /<ThemeToggle \/>/)
  assert.match(recoverPage, /dark:from-\[#0C1E3D\]/)
  assert.match(resetPage, /<ThemeToggle \/>/)
  assert.match(resetPage, /dark:from-\[#0C1E3D\]/)
})

test('clinical lists expose search, totals and bounded pagination without silent truncation', () => {
  const webRoot = resolve(testsUnitDir, '../..')
  const patientsPage = readFileSync(
    resolve(webRoot, 'src/app/lab/pacientes/page.tsx'),
    'utf8',
  )
  const tutorsPage = readFileSync(
    resolve(webRoot, 'src/app/lab/tutores/page.tsx'),
    'utf8',
  )
  const newPatientPage = readFileSync(
    resolve(webRoot, 'src/app/lab/pacientes/novo/page.tsx'),
    'utf8',
  )
  const tutorDetailPage = readFileSync(
    resolve(webRoot, 'src/app/lab/tutores/[id]/page.tsx'),
    'utf8',
  )
  const reportHistoryPage = readFileSync(
    resolve(webRoot, 'src/app/lab/pacientes/[petId]/laudos/page.tsx'),
    'utf8',
  )

  for (const source of [patientsPage, tutorsPage, tutorDetailPage, reportHistoryPage]) {
    assert.match(source, /\{ count: 'exact' \}/)
    assert.match(source, /\.range\(/)
    assert.match(source, /<ListPagination/)
  }
  assert.match(patientsPage, /role="search"/)
  assert.match(tutorsPage, /role="search"/)
  assert.doesNotMatch(patientsPage, /\.limit\(50\)/)
  assert.doesNotMatch(tutorsPage, /\.limit\(50\)/)
  assert.match(newPatientPage, /\.limit\(TUTOR_SELECTION_LIMIT \+ 1\)/)
  assert.match(newPatientPage, /selectionRequiresTutorFlow/)
  assert.match(newPatientPage, /resolveTutorSelection\(/)
  assert.match(newPatientPage, /\.eq\('id', requestedTutorId\)/)
  assert.match(reportHistoryPage, /Histórico de laudos/)
})

test('password recovery delegates recovery intent to the PKCE verifier state', () => {
  const source = readFileSync(
    resolve(testsUnitDir, '../../src/app/auth/recuperar-senha/RecoverForm.tsx'),
    'utf8',
  )

  assert.match(source, /new URL\('\/auth\/callback', window\.location\.origin\)/)
  assert.doesNotMatch(source, /searchParams\.set\('next'/)
  assert.doesNotMatch(source, /[?&]type=recovery/)
})

test('free laboratory dashboard keeps mobile icon controls accessible', () => {
  const webRoot = resolve(testsUnitDir, '../..')
  const dashboard = readFileSync(
    resolve(webRoot, 'src/components/ferramentas/lab-free/FreeDashboard.tsx'),
    'utf8',
  )

  assert.match(dashboard, /aria-label="Voltar para pacientes"/)
  assert.match(dashboard, /role="tablist"/)
  assert.match(dashboard, /aria-selected=\{tab === t\.id\}/)
  // ITER-005 (WCAG 2.5.3, axe label-content-name-mismatch): cada aba tem nome derivado de
  // `t.label` em todos os tamanhos de tela, e o nome COMEÇA pelo texto visível do rótulo.
  // O nome vem do conteúdo do botão: o ícone fica fora da árvore (aria-hidden) e o primeiro
  // texto é `{t.label}` num span `sr-only sm:not-sr-only` (lido no celular, visível do sm em
  // diante). Nenhum aria-label/aria-labelledby no botão de aba substitui esse conteúdo.
  const tabButton = /<button\b(?:(?!<\/button>)[^])*?role="tab"(?:(?!<\/button>)[^])*<\/button>/.exec(dashboard)?.[0]
  assert.ok(tabButton, 'botão de aba (role="tab") não encontrado')
  assert.doesNotMatch(tabButton, /aria-label(?:ledby)?=/, 'aba com nome que não começa pelo texto visível')
  const content = tabButton.slice(tabButton.indexOf('>', tabButton.indexOf('className=')) + 1)
  const firstNamed = /<span aria-hidden="true"[^>]*>\{t\.icon\}<\/span>\s*<span className="sr-only sm:not-sr-only">\{t\.label\}<\/span>/
  assert.match(content.replace(/\{\/\*[^]*?\*\/\}/g, ''), firstNamed, 'o nome da aba deve começar por {t.label}, depois do ícone oculto')
  assert.doesNotMatch(dashboard, /icon: <\w+ className="[^"]*" aria-label/, 'ícone de aba não pode ter nome próprio')
  assert.match(dashboard, /flex flex-wrap items-center/)
})

test('public legal pages do not claim unverified compliance or operational guarantees', () => {
  const webRoot = resolve(testsUnitDir, '../..')
  const privacy = readFileSync(
    resolve(webRoot, 'src/app/legal/privacidade/page.tsx'),
    'utf8',
  )
  const terms = readFileSync(
    resolve(webRoot, 'src/app/legal/termos/page.tsx'),
    'utf8',
  )
  const cookieBanner = readFileSync(
    resolve(webRoot, 'src/components/ui/CookieBanner.tsx'),
    'utf8',
  )

  assert.doesNotMatch(privacy, /em conformidade com a LGPD/i)
  assert.doesNotMatch(privacy, /TLS 1\.3|DPO \(|controle de acesso por Row Level Security/i)
  assert.doesNotMatch(terms, /usuários serão notificados por e-mail/i)
  assert.doesNotMatch(cookieBanner, /conforme (a )?Lei Geral|conforme (a )?LGPD/i)

  for (const source of [privacy, terms]) {
    assert.match(source, /Versão preliminar/)
    assert.match(source, /revisão jurídica/i)
    assert.match(source, /localStorage/)
    assert.match(source, /dispositivo compartilhado/i)
    assert.match(source, /dados do site Vet do Rim/i)
    assert.match(source, /\[&_h2\]:mt-10/)
    assert.match(source, /\[&_ul\]:list-disc/)
    assert.match(source, /dark:text-slate-100/)
  }
})

test('free laboratory screens preserve an explicit dark-mode surface', () => {
  const sources = [
    '../../src/app/ferramentas/planilha-laboratorial/page.tsx',
    '../../src/components/ferramentas/lab-free/FreeLabApp.tsx',
    '../../src/components/ferramentas/lab-free/FreePatientList.tsx',
    '../../src/components/ferramentas/lab-free/FreePatientForm.tsx',
    '../../src/components/ferramentas/lab-free/FreeDashboard.tsx',
    '../../src/components/ferramentas/lab-free/FreeExamForm.tsx',
    '../../src/components/ferramentas/lab-free/FreeEvolutionTable.tsx',
    '../../src/components/ferramentas/lab-free/FreeChartsView.tsx',
    '../../src/components/ferramentas/lab-free/LeadGate.tsx',
  ]

  for (const source of sources) {
    const contents = readFileSync(resolve(testsUnitDir, source), 'utf8')
    assert.match(contents, /dark:/, `${source} must define an explicit dark-mode state`)
  }
})

test('manual exam entry is offered next to the PDF uploader on the report page', () => {
  const webRoot = resolve(testsUnitDir, '../..')
  const reportPage = readFileSync(
    resolve(webRoot, 'src/app/lab/pacientes/[petId]/laudos/page.tsx'),
    'utf8',
  )

  assert.match(reportPage, /import \{ ManualExamForm \} from '@\/components\/lab\/ManualExamForm'/)
  assert.match(reportPage, /<ManualExamForm petId=\{petId\} petSpecies=\{pet\.especie\} \/>/)
  assert.ok(
    reportPage.indexOf('<LaudoUploader') < reportPage.indexOf('<ManualExamForm'),
    'manual entry should follow the PDF uploader',
  )
})

// ---------------------------------------------------------------------------
// Origem: tests/unit/manual-entry-input.test.ts
// ---------------------------------------------------------------------------

test('ITER-001 AC2: the manual form has no numeric parser of its own', () => {
  const form = readFileSync(
    resolve(testsUnitDir, '../../src/components/lab/ManualExamForm.tsx'),
    'utf8',
  )
  assert.doesNotMatch(form, /parseNumericField|replace\(',', '\.'\)|Number\(/)
  assert.match(form, /buildManualItems/)
  assert.match(form, /validateManualDates/)
})

// ---------------------------------------------------------------------------
// Origem: tests/unit/photo-intake.test.ts
// ---------------------------------------------------------------------------

test('AC12/AC4: os módulos do fluxo de foto não invocam IA, rede nem terceiros', () => {
  const files = [
    'src/lib/lab/local-extraction/photo-intake.ts',
    'src/lib/lab/local-extraction/photo-pdf.ts',
    'src/lib/lab/local-extraction/photo-preprocess.ts',
    'src/lib/lab/local-extraction/photo-confidence.ts',
    'src/lib/lab/local-extraction/local-review.ts',
    'src/lib/lab/local-extraction/pdf-extraction-error.ts',
    'src/lib/lab/local-extraction/image-extractor.client.ts',
    'src/lib/lab/local-extraction/ocr-worker.client.ts',
  ]
  for (const file of files) {
    const source = readFileSync(resolve(testsUnitDir, '../..', file), 'utf8')
    assert.doesNotMatch(source, /invokeParseLaudo|parse-laudo|\/claim|functions\.invoke/, file)
    assert.doesNotMatch(source, /\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket/, file)
    assert.doesNotMatch(source, /openai|gemini|cdn\.jsdelivr|unpkg/i, file)
    assert.doesNotMatch(source, /console\.(log|info|warn|error|debug)/, file)
  }
})

// ---------------------------------------------------------------------------
// Origem: tests/unit/lab-free-integrity.test.ts (metade textual de teste dividido)
// ---------------------------------------------------------------------------

test('ITER-001 AC2: the free sheet parses numbers with the shared parser and the typed-entry rule [guardrail]', () => {
  const source = readFileSync(
    resolve(testsUnitDir, '../../src/lib/lab-free/reference-status.ts'),
    'utf8',
  )
  assert.match(source, /parseLocalNumber/)
  assert.doesNotMatch(source, /\bNumber\(/)
})

test('ITER-001 AC2: an ambiguous number is refused at entry with the field, the text and how to rewrite it [guardrail]', () => {
  const form = readFileSync(
    resolve(testsUnitDir, '../../src/components/ferramentas/lab-free/FreeExamForm.tsx'),
    'utf8',
  )
  assert.match(form, /findAmbiguousLabInput\(validParams\)/)
})

// ---------------------------------------------------------------------------
// Origem: tests/unit/manual-entry-input.test.ts (metade textual de teste dividido)
// ---------------------------------------------------------------------------

test('ITER-001 AC3b: red cell unit is canonical and the legacy default stays comparable [guardrail]', () => {
  const form = readFileSync(
    resolve(testsUnitDir, '../../src/components/lab/ManualExamForm.tsx'),
    'utf8',
  )
  assert.match(form, /key: 'hemacias', label: 'Hemácias', defaultUnit: '×10⁶\/µL'/)
  assert.doesNotMatch(form, /milhões\/µL/)
})

test('LAB-FIX-003 AC11: o lançamento manual só limpa o formulário depois de sucesso confirmado (verificação textual, D7)', () => {
  // Sem harness de DOM (D7): a ordem é conferida no fonte. O 503 LOOKUP_FAILED
  // cai no ramo de erro, que retorna antes do `resetForm()`.
  const form = readFileSync(resolve(testsUnitDir, '../../src/components/lab/ManualExamForm.tsx'), 'utf8')
  const start = form.indexOf('async function handleSubmit(')
  const handler = form.slice(start, form.indexOf('\n  return (', start))
  const calls = [...handler.matchAll(/(?<!function )\bresetForm\(\)/g)].map((match) => match.index ?? -1)
  assert.equal(calls.length, 1, 'resetForm() chamado uma única vez no envio')
  const submit = handler.indexOf('await submitter.submit(')
  const errorBranch = handler.indexOf('if (!result.ok) {')
  const errorReturn = handler.indexOf('return\n', errorBranch)
  assert.ok(submit > 0, 'envio pelo submitter idempotente')
  assert.ok(errorBranch > submit, 'ramo de erro depois do envio')
  assert.ok(errorReturn > errorBranch, 'ramo de erro retorna')
  assert.ok(calls[0] > errorReturn, 'resetForm() só depois do return do ramo de erro')
  assert.match(handler.slice(errorBranch, errorReturn), /isMutationOutcomeAmbiguous\(result\)/)
})
