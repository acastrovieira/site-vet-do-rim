// Guardrails textuais: este arquivo lê código, SQL, YAML ou JSON como texto e NÃO executa
// código de `src/`. Não conta para a cobertura (ITER-004 AC3, AC6).
// Não importa nada de `src/`, `scripts/` nem `supabase/functions/` em tempo de execução
// (só `node:*` e `typescript` para AST); conferido por guardrails-sem-import.test.ts.
// Tema: referências clínicas e contenção das calculadoras.
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import test from 'node:test'
import ts from 'typescript'

// Diretório `tests/unit`: os caminhos relativos dos testes movidos continuam válidos.
const testsUnitDir = resolve(import.meta.dirname, '..')

// ---------------------------------------------------------------------------
// Origem: tests/unit/aki-delta-golden.test.ts
// ---------------------------------------------------------------------------

test('ITER-001 AC4: calculator text states the same criterion as the code', () => {
  const calculator = readFileSync(
    resolve(testsUnitDir, '../../src/components/ferramentas/IRACalculator.tsx'),
    'utf8',
  )
  const mentions = calculator.match(/[^\n]*0,3 mg\/dL[^\n]*/g) ?? []
  assert.equal(mentions.length, 3)
  for (const line of mentions) {
    assert.match(line, /≥ 0,3 mg\/dL/, line.trim())
    assert.doesNotMatch(line, /> 0,3 mg\/dL/, line.trim())
  }
})

// ---------------------------------------------------------------------------
// Origem: tests/unit/clinical-homologation-gates.test.ts
// ---------------------------------------------------------------------------

test('unapproved prescriptive clinical tools remain strictly fail-closed and non-indexed', () => {
  const webRoot = resolve(testsUnitDir, '../..')
  const containedTools = [
    {
      path: 'src/app/ferramentas/fluidoterapia/page.tsx',
      forbiddenComponent: 'FluidoterapiaCalculator',
    },
    {
      path: 'src/app/ferramentas/reposicao-eletrolitica/page.tsx',
      forbiddenComponent: 'ReposicaoEletroliticaCalculator',
    },
    {
      path: 'src/app/ferramentas/dieta-renal/page.tsx',
      forbiddenComponent: 'DietaRenalCalculator',
    },
  ] as const

  for (const tool of containedTools) {
    const source = readFileSync(resolve(webRoot, tool.path), 'utf8')
    assert.match(source, /<ClinicalReviewNotice\b/)
    assert.match(source, /robots:\s*\{\s*index:\s*false,\s*follow:\s*true\s*\}/)
    assert.doesNotMatch(source, new RegExp(tool.forbiddenComponent))
  }
})

// ---------------------------------------------------------------------------
// ITER-004 AC9: contenção das três calculadoras depois da extração dos motores
// (sitemap e grafo de imports das páginas indexáveis, lidos como texto/AST).
// ---------------------------------------------------------------------------

const CONTAINED_ROUTES = ['/ferramentas/fluidoterapia', '/ferramentas/reposicao-eletrolitica', '/ferramentas/dieta-renal'] as const

test('ITER-004 AC9: as três calculadoras contidas continuam fora do sitemap', () => {
  const sitemap = readFileSync(resolve(testsUnitDir, '../../src/app/sitemap.ts'), 'utf8')
  // Não vazio: a lista de rotas públicas continua lá (senão o teste passaria por arquivo trocado).
  assert.match(sitemap, /'\/ferramentas\/estadiamento-iris'/)
  for (const route of CONTAINED_ROUTES) {
    assert.ok(!sitemap.includes(route), `${route} não pode estar em sitemap.ts`)
  }
})

const appSrcRoot = resolve(testsUnitDir, '../../src')
const SOURCE_SUFFIXES = ['.ts', '.tsx', '/index.ts', '/index.tsx']

function resolveSourceImport(fromFile: string, specifier: string): string | null {
  let base: string
  if (specifier.startsWith('@/')) base = resolve(appSrcRoot, specifier.slice(2))
  else if (specifier.startsWith('.')) base = resolve(dirname(fromFile), specifier)
  else return null // pacote externo
  if (/\.(?:ts|tsx)$/.test(base) && existsSync(base)) return base
  for (const suffix of SOURCE_SUFFIXES) {
    if (existsSync(base + suffix)) return base + suffix
  }
  return null
}

function sourceImports(file: string): string[] {
  const sf = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const specifiers: string[] = []
  const visit = (node: ts.Node) => {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
      specifiers.push(node.moduleSpecifier.text)
    } else if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments[0] &&
      ts.isStringLiteralLike(node.arguments[0])
    ) {
      specifiers.push(node.arguments[0].text)
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return specifiers.flatMap((specifier) => {
    const target = resolveSourceImport(file, specifier)
    return target ? [target] : []
  })
}

function appEntryFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return appEntryFiles(path)
    return /^(?:page|layout|template)\.tsx$/.test(entry.name) ? [path] : []
  })
}

test('ITER-004 AC9: nenhuma página indexável alcança os motores extraídos nem os componentes das calculadoras contidas', () => {
  const forbidden = [
    'lib/fluidoterapia-calculator.ts',
    'lib/reposicao-eletrolitica-calculator.ts',
    'components/ferramentas/FluidoterapiaCalculator.tsx',
    'components/ferramentas/ReposicaoEletroliticaCalculator.tsx',
    'components/ferramentas/DietaRenalCalculator.tsx',
    // HOMOL-001 AC17 e: linha de base legada da Reposição (regras revogadas ou contidas).
    'lib/reposicao-eletrolitica-legado.ts',
    'components/ferramentas/ReposicaoEletroliticaLegado.tsx',
  ]
  // HOMOL-001 AC17 c: entre as Ondas B e C o caminho do componente da Reposição fica sem
  // arquivo (o antigo virou o legado, listado acima); o caminho continua proibido e volta a
  // ser exigido assim que o componente novo existir. Nenhum outro arquivo pode faltar.
  const ausentePermitido = 'components/ferramentas/ReposicaoEletroliticaCalculator.tsx'
  for (const file of forbidden) {
    if (file === ausentePermitido && !existsSync(resolve(appSrcRoot, file))) continue
    assert.ok(existsSync(resolve(appSrcRoot, file)), `${file} sumiu: atualize o guardrail`)
  }
  const forbiddenPaths = new Set(forbidden.map((file) => resolve(appSrcRoot, file)))

  // Página indexável = page.tsx sem `robots: { index: false ... }`; layouts e templates
  // envolvem páginas indexáveis, então entram sempre.
  const entries = appEntryFiles(resolve(appSrcRoot, 'app')).filter((file) => {
    if (!file.endsWith('page.tsx')) return true
    return !/robots:\s*\{\s*index:\s*false\b/.test(readFileSync(file, 'utf8'))
  })
  assert.ok(entries.length >= 10, `varredura de páginas quebrada: ${entries.length}`)
  for (const route of CONTAINED_ROUTES) {
    const page = resolve(appSrcRoot, `app${route}/page.tsx`)
    assert.ok(!entries.includes(page), `${route} deveria ser noindex`)
  }

  const offenders: string[] = []
  for (const entry of entries) {
    const seen = new Set<string>([entry])
    const queue = [entry]
    while (queue.length > 0) {
      const current = queue.shift() as string
      for (const target of sourceImports(current)) {
        if (forbiddenPaths.has(target)) offenders.push(`${relative(appSrcRoot, entry)} -> ${relative(appSrcRoot, target)}`)
        if (!seen.has(target)) {
          seen.add(target)
          queue.push(target)
        }
      }
    }
  }
  assert.deepEqual(offenders, [])
})

// ---------------------------------------------------------------------------
// HOMOL-001 AC17 f / AC29: a linha de base legada da Reposição Eletrolítica (regras revogadas
// ou contidas: tetos antigos, bicarbonato e cálcio antigos, fósforo 0,045, magnésio) é
// inalcançável a partir de QUALQUER página, layout ou template (indexável ou `noindex`), e
// nenhum arquivo de `src/` a importa ou reexporta, exceto o próprio componente legado.
// ---------------------------------------------------------------------------

const LEGADO_REPOSICAO = ['lib/reposicao-eletrolitica-legado.ts', 'components/ferramentas/ReposicaoEletroliticaLegado.tsx'] as const

function srcFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return srcFiles(path)
    return /\.(?:ts|tsx)$/.test(entry.name) ? [path] : []
  })
}

test('HOMOL-001 AC17 f: nenhuma página, layout ou template (inclusive noindex) alcança o legado da Reposição', () => {
  const legados = new Set(LEGADO_REPOSICAO.map((file) => resolve(appSrcRoot, file)))
  for (const file of legados) assert.ok(existsSync(file), `${relative(appSrcRoot, file)} sumiu: atualize o guardrail`)
  const entries = appEntryFiles(resolve(appSrcRoot, 'app'))
  // Todas as entradas, sem filtrar por robots: a contida (noindex) também entra.
  assert.ok(entries.includes(resolve(appSrcRoot, 'app/ferramentas/reposicao-eletrolitica/page.tsx')), 'varredura sem a página da Reposição')
  assert.ok(entries.length >= 15, `varredura de páginas quebrada: ${entries.length}`)

  const offenders: string[] = []
  for (const entry of entries) {
    const seen = new Set<string>([entry])
    const queue = [entry]
    while (queue.length > 0) {
      const current = queue.shift() as string
      for (const target of sourceImports(current)) {
        if (legados.has(target)) offenders.push(`${relative(appSrcRoot, entry)} -> ${relative(appSrcRoot, target)}`)
        if (!seen.has(target)) {
          seen.add(target)
          queue.push(target)
        }
      }
    }
  }
  assert.deepEqual(offenders, [])
})

test('HOMOL-001 AC17: só o componente legado importa o motor legado; nada em src/ importa ou reexporta o legado', () => {
  const motorLegado = resolve(appSrcRoot, LEGADO_REPOSICAO[0])
  const componenteLegado = resolve(appSrcRoot, LEGADO_REPOSICAO[1])
  const importadores: string[] = []
  for (const file of srcFiles(appSrcRoot)) {
    for (const target of sourceImports(file)) {
      if (target === componenteLegado || (target === motorLegado && file !== componenteLegado)) importadores.push(`${relative(appSrcRoot, file)} -> ${relative(appSrcRoot, target)}`)
    }
  }
  assert.deepEqual(importadores, [])
  // O componente legado aponta para o motor legado (a caracterização depende disso).
  assert.ok(sourceImports(componenteLegado).includes(motorLegado))
})

test('staging/local E2E cycles and remote-readiness cover Iteracoes C/D and security migrations', () => {
  const webRoot = resolve(testsUnitDir, '../..')
  const authCycle = readFileSync(resolve(webRoot, 'scripts/e2e-auth-rls-cycle.mjs'), 'utf8')
  const labCycle = readFileSync(resolve(webRoot, 'scripts/e2e-lab-crud-cycle.mjs'), 'utf8')
  const labSpec = readFileSync(resolve(webRoot, 'tests/e2e/lab-crud.spec.ts'), 'utf8')
  const readiness = readFileSync(resolve(webRoot, 'scripts/remote-readiness-check.mjs'), 'utf8')

  for (const source of [authCycle, labCycle]) {
    assert.match(source, /assertLocalSupabaseTarget/)
    assert.match(source, /explicitSupabaseTarget\(localEnv, \{ mutation: true \}\)/)
    assert.match(source, /process\.argv\.includes\('--local'\)/)
  }

  assert.match(labCycle, /E2E_CLINIC_A_NAME/)
  assert.match(labCycle, /E2E_CLINIC_B_NAME/)
  assert.match(labSpec, /DEATH_WORKFLOW_UNAVAILABLE/)
  assert.match(labSpec, /\/api\/lab\/active-clinic/)
  assert.match(labSpec, /NOT_FOUND/)

  assert.match(readiness, /20261118120000_security_audit_total_hardening\.sql/)
  assert.match(readiness, /20261119120000_pet_death_audit_workflow\.sql/)
  assert.match(readiness, /SUPABASE_DISABLE_UPDATE_CHECK:\s*'true'/)
})

// ---------------------------------------------------------------------------
// Origem: tests/unit/clinical-reference-single-source.test.ts
// ---------------------------------------------------------------------------

/**
 * Fonte única de faixas de referência — story ITER-001, AC5.
 *
 * Decisão D1 do dono (2026-12-01): nenhuma faixa fixa aprovada. Vale só a
 * faixa impressa no próprio laudo. Logo, o código TypeScript não pode carregar
 * faixa de normalidade fora da biblioteca versionada, e a biblioteca segue em
 * rascunho, sem consumidor. Mudar qualquer ponto abaixo exige nova decisão
 * registrada na story.
 */

const srcRoot = resolve(testsUnitDir, '../../src')

const libraryDir = join(srcRoot, 'lib/lab/clinical-references')

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return path === libraryDir ? [] : sourceFiles(path)
    return /\.(?:ts|tsx)$/.test(entry.name) ? [path] : []
  })
}

const files = sourceFiles(srcRoot).map((path) => ({
  path: relative(srcRoot, path),
  text: readFileSync(path, 'utf8'),
}))

test('ITER-001 AC5: no lab module declares a normality interval outside the versioned library', () => {
  const labScope = /^(?:lib\/lab\/|lib\/lab-free\/|components\/lab\/|components\/ferramentas\/lab-free\/|app\/api\/lab\/|app\/api\/laudos\/|app\/lab\/)/
  const interval = /\bmin:\s*-?[\d.]+\s*,\s*max:\s*-?[\d.]+/
  const offenders = files
    .filter((file) => labScope.test(file.path) && interval.test(file.text))
    .map((file) => file.path)
  assert.deepEqual(offenders, [])
})

test('ITER-001 D1: the versioned library stays an unapproved draft that nothing consumes', () => {
  const library = JSON.parse(readFileSync(join(libraryDir, 'reference-library.json'), 'utf8')) as {
    status: string
  }
  assert.equal(library.status, 'draft-awaiting-clinical-approval')
  const consumers = files.filter((file) => /(?:from|import\(|require\()\s*['"`][^'"`]*(?:clinical-references|reference-library)/.test(file.text))
  assert.deepEqual(consumers.map((file) => file.path), [])
})

test('ITER-001 AC5: the app never reads the SQL-computed status_ref', () => {
  // O SQL de populate_exam_result_items grava status_ref com faixas próprias
  // (cão ureia 15–40, creatinina 0,5–1,5; gato 20–50, 0,8–2,4), divergentes e
  // sem fonte. Enquanto a Sprint 2 não alinhar ou remover, a coluna não pode
  // chegar à tela nem ao export.
  const readers = files
    .filter((file) => file.path !== 'types/database.ts')
    .filter((file) => /\.from\(\s*['"`]exam_result_items['"`]\s*\)/.test(file.text))
    .map((file) => file.path)
  assert.deepEqual(readers, [])
})

// ---------------------------------------------------------------------------
// Origem: tests/unit/clinical-references.test.ts
// ---------------------------------------------------------------------------

const library = JSON.parse(
  readFileSync(
    resolve(testsUnitDir, '../../src/lib/lab/clinical-references/reference-library.json'),
    'utf8',
  ),
) as {
  status: string
  sources: Record<string, { citation: string }>
  parameters: Array<{
    key: string
    unit: string | null
    source: string
    requiresArbitration?: boolean
    alternateSources?: Array<{ source: string }>
    species: Record<'canino' | 'felino', { min: number; max: number }>
  }>
  unsourced: Array<{ key: string; reason: string }>
}

test('every clinical interval carries the source it came from', () => {
  // Constitution, Artigo IV (No Invention): nenhum valor clínico entra sem fonte.
  assert.ok(library.parameters.length > 0)
  for (const parameter of library.parameters) {
    assert.ok(
      library.sources[parameter.source]?.citation,
      `${parameter.key} aponta para uma fonte inexistente: ${parameter.source}`,
    )
    for (const especie of ['canino', 'felino'] as const) {
      const range = parameter.species[especie]
      assert.equal(typeof range.min, 'number', `${parameter.key}/${especie} sem minimo`)
      assert.equal(typeof range.max, 'number', `${parameter.key}/${especie} sem maximo`)
      assert.ok(range.min <= range.max, `${parameter.key}/${especie} com faixa invertida`)
    }
  }
})

test('the library stays flagged as draft until a clinician approves it', () => {
  // Enquanto este status não mudar, nenhum consumidor deve classificar resultado
  // com estes valores: eles ainda não foram conferidos contra o PDF de origem.
  assert.equal(library.status, 'draft-awaiting-clinical-approval')
})

test('sources that disagree are surfaced instead of silently resolved', () => {
  const emConflito = library.parameters.filter((p) => p.requiresArbitration)
  assert.ok(emConflito.length > 0, 'Knoll e Thrall divergem na série branca')
  for (const parameter of emConflito) {
    assert.ok(
      parameter.alternateSources?.length,
      `${parameter.key} marcado como conflito mas sem a fonte divergente registrada`,
    )
    for (const alternate of parameter.alternateSources ?? []) {
      assert.ok(library.sources[alternate.source], `fonte alternativa desconhecida em ${parameter.key}`)
    }
  }
})

test('the 13 parameters that had no reference are now sourced, except the one still missing', () => {
  const faltavam = [
    'hcm', 'rdw',
    'leucocitos_totais', 'neutrofilos_segmentados', 'neutrofilos_bastoes',
    'linfocitos', 'monocitos', 'eosinofilos', 'basofilos',
    'plaquetas_contagem', 'plaquetas_vpm',
    'alt_tgp', 'ast_tgo',
  ]
  const comFonte = new Set(library.parameters.map((p) => p.key))
  const semFonte = new Set(library.unsourced.map((p) => p.key))

  for (const key of faltavam) {
    if (key === 'plaquetas_vpm') continue
    assert.ok(comFonte.has(key), `${key} continua sem fonte na biblioteca`)
  }
  // VPM não foi localizado em nenhuma das obras: fica declarado, não inventado.
  assert.ok(semFonte.has('plaquetas_vpm'))
  assert.ok(!comFonte.has('plaquetas_vpm'))
})

test('parameters without a located source are declared, never guessed', () => {
  assert.ok(library.unsourced.length > 0)
  for (const parameter of library.unsourced) {
    assert.ok(parameter.reason.length > 10, `${parameter.key} sem justificativa`)
    assert.ok(
      !library.parameters.some((p) => p.key === parameter.key),
      `${parameter.key} está declarado sem fonte e ao mesmo tempo com intervalo`,
    )
  }
})

test('IRIS staging matches the 2026 guideline, not the superseded 2023 one', () => {
  const iris = (library as unknown as {
    irisStaging: {
      source: string
      stages: Record<'canino' | 'felino', Array<{
        stage: number
        creatinineMgDl: { min?: number; max?: number }
        sdma: { min?: number; max?: number }
      }>>
    }
  }).irisStaging

  assert.equal(iris.source, 'iris-2026')

  const creat = (esp: 'canino' | 'felino', stage: number) =>
    iris.stages[esp].find((s) => s.stage === stage)?.creatinineMgDl
  const sdma = (esp: 'canino' | 'felino', stage: number) =>
    iris.stages[esp].find((s) => s.stage === stage)?.sdma

  // Creatinina (mg/dL) — só o estágio 1 difere entre as espécies.
  assert.deepEqual(creat('canino', 2), { min: 1.4, max: 2.8 })
  assert.deepEqual(creat('felino', 2), { min: 1.6, max: 2.8 })
  assert.deepEqual(creat('canino', 3), { min: 2.9, max: 5.0 })
  assert.deepEqual(creat('felino', 3), { min: 2.9, max: 5.0 })

  // O que a revisão de 2026 mudou: o SDMA felino ganhou faixas próprias em vez
  // de repetir as do cão. Se alguém reintroduzir os valores de 2023, cai aqui.
  assert.deepEqual(sdma('canino', 2), { min: 18, max: 35 })
  assert.deepEqual(sdma('felino', 2), { min: 18, max: 25 })
  assert.deepEqual(sdma('canino', 3), { min: 36, max: 54 })
  assert.deepEqual(sdma('felino', 3), { min: 26, max: 38 })
  assert.notDeepEqual(sdma('felino', 2), sdma('canino', 2))
  assert.notDeepEqual(sdma('felino', 3), sdma('canino', 3))
})

test('IRIS substaging thresholds are transcribed exactly, with no overlapping bounds', () => {
  const iris = (library as unknown as {
    irisStaging: {
      proteinuriaSubstaging: Record<'canino' | 'felino', Array<{ abbreviation: string; upc: Record<string, number | boolean> }>>
      bloodPressureSubstaging: Array<{ category: string; systolicMmHg: Record<string, number | boolean> }>
    }
  }).irisStaging

  // UP/C: o limite superior do borderline é a única diferença entre espécies.
  const bpCao = iris.proteinuriaSubstaging.canino.find((c) => c.abbreviation === 'BP')
  const bpGato = iris.proteinuriaSubstaging.felino.find((c) => c.abbreviation === 'BP')
  assert.equal(bpCao?.upc.max, 0.5)
  assert.equal(bpGato?.upc.max, 0.4)

  // Pressão arterial: mesmos cortes para as duas espécies, sem sobreposição —
  // <140, 140–159, 160–179, >=180.
  const pas = iris.bloodPressureSubstaging
  assert.equal(pas.length, 4)
  assert.equal(pas[0]?.systolicMmHg.max, 140)
  assert.equal(pas[0]?.systolicMmHg.inclusiveMax, false)
  assert.equal(pas[1]?.systolicMmHg.min, 140)
  assert.equal(pas[1]?.systolicMmHg.max, 159)
  assert.equal(pas[2]?.systolicMmHg.min, 160)
  assert.equal(pas[3]?.systolicMmHg.min, 180)
})

// ---------------------------------------------------------------------------
// Origem: tests/unit/clinical-reference-single-source.test.ts (metade textual de teste dividido)
// ---------------------------------------------------------------------------

test('ITER-001 AC5: the legacy catalog no longer carries reference intervals [guardrail]', () => {
  const legacy = files.find((file) => file.path === 'lib/lab/reference-values.ts')
  assert.ok(legacy)
  // Antes: CANINE_REF/FELINE_REF com ureia 21–60 / 42–64 e creatinina 0,5–1,8 /
  // 0,8–1,8, sem fonte e divergentes do SQL e da biblioteca.
  assert.doesNotMatch(legacy.text, /\bmin:\s*[\d.]+/)
  assert.doesNotMatch(legacy.text, /\bmax:\s*[\d.]+/)
})
