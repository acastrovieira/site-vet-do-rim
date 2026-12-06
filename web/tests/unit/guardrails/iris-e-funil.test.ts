// Guardrails textuais: este arquivo lê código, SQL, YAML ou JSON como texto e NÃO executa
// código de `src/`. Não conta para a cobertura (ITER-004 AC3, AC6).
// Não importa nada de `src/`, `scripts/` nem `supabase/functions/` em tempo de execução
// (só `node:*` e `typescript` para AST); conferido por guardrails-sem-import.test.ts.
// Tema: ITER-005 Onda 4 — tela única de IRIS (AC11, AC20, AC21), atrasos artificiais
// (AC16), flag morta do funil (AC18) e convites alinhados à política de papéis (AC19).
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { relative, resolve } from 'node:path'
import test from 'node:test'

const webRoot = resolve(import.meta.dirname, '../../..')
const read = (rel: string) => readFileSync(resolve(webRoot, rel), 'utf8')

function sourceFiles(dirRel: string): string[] {
  const out: string[] = []
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = resolve(dir, entry.name)
      if (entry.isDirectory()) walk(full)
      else if (/\.(?:ts|tsx|mdx)$/.test(entry.name)) out.push(relative(webRoot, full).split('\\').join('/'))
    }
  }
  walk(resolve(webRoot, dirRel))
  return out.sort()
}

const IRIS_COMPONENT = 'src/components/ferramentas/IRISStagingModel.tsx'
const IRIS_PAGE = 'src/app/ferramentas/estadiamento-iris/page.tsx'
const IRIS_LIB = 'src/lib/iris-staging.ts'

// ---------------------------------------------------------------------------
// AC16: nenhum atraso artificial para "simular cálculo".
// ---------------------------------------------------------------------------

/** `new Promise((r) => setTimeout(r, …))` e variações (`resolve`, sem parênteses, espaços). */
const ARTIFICIAL_DELAY = /new\s+Promise\s*(?:<[^>]*>)?\s*\(\s*\(?\s*(\w+)\s*\)?\s*=>\s*\{?\s*setTimeout\s*\(\s*\1\b/g

/**
 * Exceção nominal: a calculadora de dieta está contida (sem página, D3) e não pode ser
 * tocada nesta story; o atraso dela some quando a Sprint 6 a reativar.
 */
const ARTIFICIAL_DELAY_EXCEPTIONS = new Map([['src/components/ferramentas/DietaRenalCalculator.tsx', 1]])

test('ITER-005 AC16: sem atraso artificial em componentes e páginas (exceção nominal: Dieta contida)', () => {
  const files = [...sourceFiles('src/components'), ...sourceFiles('src/app')]
  assert.ok(files.length > 50, 'varredura de src/ vazia')
  const found = new Map<string, number>()
  for (const file of files) {
    const count = [...read(file).matchAll(ARTIFICIAL_DELAY)].length
    if (count > 0) found.set(file, count)
  }
  const unexpected = [...found].filter(([file, count]) => count > (ARTIFICIAL_DELAY_EXCEPTIONS.get(file) ?? 0))
  assert.deepEqual(unexpected, [])
  // O padrão continua reconhecendo o atraso que existe (senão o teste passaria por regex quebrada).
  assert.equal(found.get('src/components/ferramentas/DietaRenalCalculator.tsx'), 1)
  for (const sample of [
    'await new Promise((r) => setTimeout(r, 600))',
    'await new Promise(resolve => setTimeout(resolve, 300))',
    'await new Promise<void>((done) => { setTimeout(done, 1) })',
  ]) {
    assert.match(sample, new RegExp(ARTIFICIAL_DELAY.source), sample)
  }
})

test('ITER-005 AC16: a tela de IRIS calcula de forma síncrona, sem estado de "calculando"', () => {
  const component = read(IRIS_COMPONENT)
  assert.doesNotMatch(component, /setTimeout|isCalculating|Calculando|Loader2|async function handleSubmit/)
  assert.match(component, /function handleSubmit\(e: FormEvent<HTMLFormElement>\)/)
})

// ---------------------------------------------------------------------------
// AC18: a flag morta do funil não volta.
// ---------------------------------------------------------------------------

test('ITER-005 AC18: vetdorim_leads_unlocked não existe em src/', () => {
  const offenders = sourceFiles('src').filter((file) => read(file).includes('vetdorim_leads_unlocked'))
  assert.deepEqual(offenders, [])
})

// ---------------------------------------------------------------------------
// AC20 (D1 = ramo A): resultado aberto, com aviso; página estática.
// ---------------------------------------------------------------------------

test('ITER-005 AC20: a tela de IRIS não consulta sessão nem bloqueia o resultado', () => {
  for (const file of [IRIS_COMPONENT, IRIS_PAGE, IRIS_LIB]) {
    const source = read(file)
    assert.doesNotMatch(source, /LeadGateOverlay|isUnlocked|requiresAuth|requires_auth|getSession|supabase|localStorage|cookies\(/i, file)
  }
  // Imports diretos do componente: nenhum cliente de dados (a página continua classe B da CSP).
  const imports = [...read(IRIS_COMPONENT).matchAll(/from '([^']+)'/g)].map((m) => m[1]).sort()
  assert.deepEqual(imports, [
    '@/components/ui/Field',
    '@/hooks/useFormErrorFeedback',
    '@/lib/forms/field-a11y',
    '@/lib/iris-staging',
    '@/lib/tfg-calculator',
    'lucide-react',
    'posthog-js/react',
    'react',
  ])
  // Lista fechada: o motor e o leitor de número digitado (função pura, sem DOM nem rede).
  assert.deepEqual([...read(IRIS_LIB).matchAll(/from '([^']+)'/g)].map((m) => m[1]), [
    './tfg-calculator.ts',
    './forms/decimal-input.ts',
  ])
  assert.deepEqual([...read('src/lib/forms/decimal-input.ts').matchAll(/from '([^']+)'/g)], [])
})

test('ITER-005 AC20: aviso literal no resultado e no fim da região viva; evento sem requires_auth', () => {
  const lib = read(IRIS_LIB)
  const component = read(IRIS_COMPONENT)
  const notice = 'O resultado precisa ser confirmado pelo médico-veterinário.'
  assert.ok(read(IRIS_PAGE).includes(notice), 'origem do aviso (subtítulo da página)')
  assert.ok(lib.includes(`export const IRIS_RESULT_NOTICE = '${notice}'`))
  assert.match(lib, /liveText: `\$\{result\.stageName\}, via \$\{basis\}\. \$\{IRIS_RESULT_NOTICE\}`/)
  assert.match(component, /<span>\{IRIS_RESULT_NOTICE\}<\/span>/)
  const capture = /posthog\.capture\('iris_staging_used', \{([^}]*)\}\)/.exec(component)
  assert.ok(capture, 'evento iris_staging_used continua emitido')
  assert.deepEqual(
    capture[1].split(',').map((s) => s.trim().split(':')[0]).filter(Boolean),
    ['species', 'stage'],
  )
})

// ---------------------------------------------------------------------------
// AC11: nomes acessíveis, aria-pressed, região viva sempre montada.
// ---------------------------------------------------------------------------

test('ITER-005 AC11: campos com Field, botões com aria-pressed, região viva fora do condicional', () => {
  const component = read(IRIS_COMPONENT)
  for (const id of ['creatinina', 'sdma', 'upc', 'pressao']) {
    assert.match(component, new RegExp(`<Field\\s+id="${id}"\\s+name="${id}"`), id)
  }
  assert.match(component, /<FieldGroup legend=\{SPECIES_LABEL\} id="species" requirement="required"/)
  assert.match(component, /<FieldGroup legend="Linguagem"/)
  assert.equal([...component.matchAll(/aria-pressed=\{/g)].length, 2)
  assert.equal([...component.matchAll(/type="button"/g)].length, 2)
  assert.match(component, /useState<Species \| null>\(null\)/, 'espécie sem valor padrão')
  assert.doesNotMatch(component, /placeholder="0,00"|placeholder-slate-300|<label className/)
  // Região viva: um único status polite, antes do bloco condicional do resultado.
  const live = component.indexOf('<p role="status" aria-live="polite" aria-atomic="true" className="sr-only">')
  const resultBlock = component.indexOf('{view && result && meta ? (')
  assert.ok(live > 0 && resultBlock > live, 'região viva montada fora do condicional do resultado')
  assert.match(component, /aria-current=\{isActive \? 'true' : undefined\}/)
  assert.match(component, /<form ref=\{formRef\} onSubmit=\{handleSubmit\} noValidate>/)
  assert.match(component, /<FormErrorSummary text=\{summary\} \/>/)
})

// REL-FIX-012 (D3, achado TEST-RF12-01 do gate): o envio inválido depois de um válido não tem
// caso E2E, porque em uso real o formulário só fica inválido depois de uma edição. A garantia
// é de desenho: o quadro pendente é cancelado DENTRO de invalidateResult(), e o ramo inválido
// do envio continua passando por ela.
test('REL-FIX-012 AC3: o quadro pendente é cancelado dentro de invalidateResult(), ponto comum dos três caminhos', () => {
  const component = read(IRIS_COMPONENT)
  const body = /function invalidateResult\(\) \{\n([\s\S]*?)\n {2}\}\n/.exec(component)
  assert.ok(body, 'corpo de invalidateResult() localizado')
  assert.match(body[1], /^\s*cancelPendingLiveFrame\(\)$/m, 'cancelamento dentro de invalidateResult()')
  assert.match(
    component,
    /function handleFieldChange\([^)]*\) \{\n\s*invalidateResult\(\)\n/,
    'edição de campo invalida',
  )
  assert.match(component, /if \(next !== species\) invalidateResult\(\)\n/, 'troca de espécie invalida')
  assert.match(component, /if \(!input\) \{\n\s*invalidateResult\(\)\n/, 'envio inválido invalida')
})

// ---------------------------------------------------------------------------
// AC21 (D2): uma só tela; a rota antiga é 308.
// ---------------------------------------------------------------------------

test('ITER-005 AC21: uma só rota e um só componente de estadiamento', () => {
  assert.equal(existsSync(resolve(webRoot, 'src/components/ferramentas/TFGCalculator.tsx')), false)
  assert.equal(existsSync(resolve(webRoot, 'src/app/ferramentas/calculadora-tfg')), false)
  const page = read(IRIS_PAGE)
  assert.match(page, /alternates: \{ canonical: '\/ferramentas\/estadiamento-iris' \}/)
  assert.match(page, /<IRISStagingModel \/>/)
  assert.match(page, /type="application\/ld\+json"/)
})

test('ITER-005 AC21: /ferramentas/calculadora-tfg responde com redirecionamento permanente', () => {
  const config = read('next.config.ts')
  assert.match(
    config,
    /async redirects\(\) \{\s*return \[\s*\{\s*source: '\/ferramentas\/calculadora-tfg',\s*destination: '\/ferramentas\/estadiamento-iris',\s*permanent: true,\s*\},\s*\]/,
  )
})

test('ITER-005 AC21: sitemap e links internos só com a rota sobrevivente', () => {
  const sitemap = read('src/app/sitemap.ts')
  assert.equal(sitemap.split("'/ferramentas/estadiamento-iris'").length - 1, 1)
  assert.ok(!sitemap.includes('calculadora-tfg'))
  // Nenhum link, rota ou MDX aponta para a rota antiga (comentários explicativos são permitidos).
  const offenders = sourceFiles('src').filter((file) =>
    /['"(]\/ferramentas\/calculadora-tfg\b/.test(read(file)),
  )
  assert.deepEqual(offenders, [])
})

// ---------------------------------------------------------------------------
// AC19: convites alinhados à política de papéis.
// ---------------------------------------------------------------------------

test('ITER-005 AC19: a tela de IRIS não tem convite de cadastro nem promessa profissional', () => {
  for (const file of [IRIS_COMPONENT, IRIS_PAGE]) {
    const source = read(file)
    assert.doesNotMatch(source, /\/auth\/cadastro|\/lab"|Criar conta|conta gratuita|prontuário|Lab Evolution|style=\{\{/i, file)
  }
})

test('ITER-005 AC19: LeadGate e banner da planilha usam o vocabulário de aprovação e só /auth/login', () => {
  const status = 'O auto cadastro profissional permanece indisponível até a implantação do processo seguro de aprovação.'
  assert.ok(read('src/components/ferramentas/VetOnlyGate.tsx').includes(status), 'origem do vocabulário')
  const gate = read('src/components/ferramentas/lab-free/LeadGate.tsx')
  assert.ok(gate.includes(`Recurso do acesso profissional. ${status}`))
  assert.match(gate, /href="\/auth\/login"/)
  assert.match(gate, /Já tenho conta — entrar/)
  assert.doesNotMatch(gate, /\/auth\/cadastro|Criar Conta|ctaHref|ctaLabel|conta gratuita/i)

  const app = read('src/components/ferramentas/lab-free/FreeLabApp.tsx')
  assert.doesNotMatch(app, /\/auth\/cadastro|conta gratuita/i)
  assert.match(app, /fazem parte do acesso profissional, em implantação\./)
  assert.match(app, /<a href="\/auth\/login"[^>]*>\s*Já tenho conta — entrar\s*<\/a>/)
})

test('ITER-005 AC19: nenhum "conta gratuita" na planilha gratuita; LeadGate sem botão de envio implícito', () => {
  const files = sourceFiles('src/components/ferramentas/lab-free')
  assert.ok(files.length >= 8, 'varredura de lab-free vazia')
  const offenders = files.filter((file) => /conta gratuita/i.test(read(file)))
  assert.deepEqual(offenders, [])
  // O LeadGate é renderizado dentro do <form> do FreeExamForm: um <button> sem type="button"
  // enviaria o formulário. Todo <button> dele precisa declarar type="button".
  const gate = read('src/components/ferramentas/lab-free/LeadGate.tsx')
  const buttons = [...gate.matchAll(/<button\b[^>]*>/g)].map((m) => m[0])
  assert.deepEqual(buttons.filter((tag) => !/type="button"/.test(tag)), [])
  assert.match(gate, /<h3 className="[^"]*">\{title\}<\/h3>/, 'título do gate segue a hierarquia (h2 do painel/diálogo → h3)')
})
