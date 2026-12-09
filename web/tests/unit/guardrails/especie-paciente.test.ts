// Guardrails textuais: este arquivo lê código, SQL, YAML ou JSON como texto e NÃO executa
// código de `src/`. Não conta para a cobertura (ITER-004 AC3, AC6).
// Não importa nada de `src/`, `scripts/` nem `supabase/functions/` em tempo de execução
// (só `node:*` e `typescript` para AST); conferido por guardrails-sem-import.test.ts.
// Tema: rótulo único de espécie do paciente no `/lab` (REL-FIX-050, B-47). Casam por texto, sem
// número de linha. O enum, os trechos de JSX e os rótulos estão escritos à mão aqui (acento por
// escape); o teste do módulo (tests/unit/especie-paciente.test.ts) fixa os mesmos nove valores.
// REL-FIX-054 (B-110): "Cão" e "Gato" no lugar de "Canino" e "Felino"; nenhum emoji de espécie no
// `/lab` nem na planilha pública (D11); a lista da planilha pública fica com cor e patinha (D12).
// REL-FIX-058 (B-106): onde o texto falha (comentário, ancestral, especificador), lê a árvore do
// `typescript`: classe de caixa em ancestral da espécie e do selo, CSS do `/lab`, valor cru de
// `especie` pelos caminhos que a árvore vê (limites no comentário do AC7), trechos só fora de
// comentário, importadores e localidade da maiúscula. Cada detetor tem autoteste com fonte de
// exemplo (sintética).
// REL-FIX-060 (B-112): desestruturação em parâmetro só no componente listado; regras de caixa
// lidas por blocos (`@utility`, `var()`, aninhamento) de todo CSS de `src/` e do que os layouts
// acima do `/lab` importam.
// REL-FIX-062 (B-105): a exportação do `/lab` escreve o rótulo (decisão do dono, 2026-12-08). A rota
// entra nos importadores com uma chamada só e segue na varredura "fora de escopo": dela se descontam,
// uma vez cada, o import exato e a linha `especie: especieLabel(pet.especie),` (C1 do `@po`).
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import test from 'node:test'
import ts from 'typescript'

const webRoot = resolve(import.meta.dirname, '../../..')
const repoRoot = resolve(webRoot, '..')
const srcDir = resolve(webRoot, 'src')
const migrationsDir = resolve(repoRoot, 'supabase/migrations')

const MODULO = 'src/lib/lab/especie-paciente.ts'
const FORMULARIO = 'src/app/lab/pacientes/novo/PacienteForm.tsx'
const LISTA = 'src/app/lab/pacientes/page.tsx'
const FICHA_TUTOR = 'src/app/lab/tutores/[id]/page.tsx'
const FICHA_PACIENTE = 'src/app/lab/pacientes/[petId]/page.tsx'
const LAUDOS = 'src/app/lab/pacientes/[petId]/laudos/page.tsx'
const MANUAL = 'src/components/lab/ManualExamForm.tsx'
const ROTA_PETS = 'src/app/api/pets/route.ts'
const ROTA_PET = 'src/app/api/pets/[id]/route.ts'
const RESULTS_LOCAL = 'src/app/api/laudos/[id]/results-local/route.ts'
const EXAMES_MANUAIS = 'src/app/api/lab/pacientes/[petId]/exames-manuais/route.ts'
const EXPORTACAO = 'src/app/api/lab/export/route.ts'

const ENUM = ['canino', 'felino', 'equino', 'bovino', 'suino', 'ave', 'roedor', 'reptil', 'outro']
const ATUALIZAR_JUNTOS =
  'mudou a lista de esp\u00e9cies: atualize juntos o ESPECIES de src/app/api/pets/route.ts e de ' +
  'src/app/api/pets/[id]/route.ts, a fun\u00e7\u00e3o SQL private.pet_payload_especie (migration nova), ' +
  'src/lib/lab/especie-paciente.ts, tests/unit/especie-paciente.test.ts e este guardrail (REL-FIX-050, AC3)'

const read = (rel: string) => readFileSync(resolve(webRoot, rel), 'utf8')
const collapse = (text: string) => text.replace(/\s+/g, ' ')
const ocorrencias = (texto: string, trecho: string) => texto.split(trecho).length - 1

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) return walk(full)
    return /\.tsx?$/.test(name) ? [full] : []
  })
}

const srcFiles = walk(srcDir)
  .map((full) => relative(webRoot, full).split('\\').join('/'))
  .sort()
const labFiles = srcFiles.filter((rel) => rel.startsWith('src/app/lab/') || rel.startsWith('src/components/lab/'))

test('varredura: web/src e o /lab alcan\u00e7am o m\u00f3dulo, as telas e as rotas', () => {
  assert.ok(srcFiles.length > 100, 'varredura de web/src vazia ou quebrada')
  assert.ok(labFiles.length > 10, 'varredura do /lab vazia ou quebrada')
  for (const rel of [MODULO, FORMULARIO, LISTA, FICHA_TUTOR, FICHA_PACIENTE, LAUDOS, MANUAL, ROTA_PETS, ROTA_PET]) {
    assert.ok(srcFiles.includes(rel), `${rel} fora da varredura`)
  }
})

// ---------------------------------------------------------------------------
// REL-FIX-058: leitura por árvore (AST), sem executar nada de `src/`
// ---------------------------------------------------------------------------

function arvore(rel: string, fonte: string): ts.SourceFile {
  const tipo = rel.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  return ts.createSourceFile(rel, fonte, ts.ScriptTarget.Latest, true, tipo)
}

// Uma árvore por arquivo de web/src (as varreduras abaixo leem os mesmos arquivos mais de uma vez).
const arvores = new Map<string, ts.SourceFile>()
function arvoreDe(rel: string): ts.SourceFile {
  let sf = arvores.get(rel)
  if (!sf) {
    sf = arvore(rel, read(rel))
    arvores.set(rel, sf)
  }
  return sf
}

function* nos(raiz: ts.Node, sf: ts.SourceFile): Generator<ts.Node> {
  yield raiz
  for (const filho of raiz.getChildren(sf)) yield* nos(filho, sf)
}

// Comentários (`//`, `/* */` e `{/* */}` de JSX) trocados por espaços do mesmo tamanho; achados pela
// árvore, não por regex: `//` dentro de string ou de texto de JSX não é comentário.
function semComentariosDe(rel: string, fonte: string, sf: ts.SourceFile = arvore(rel, fonte)): string {
  const textoDeJsx = new Set<number>()
  for (const n of nos(sf, sf)) if (n.kind === ts.SyntaxKind.JsxText) textoDeJsx.add(n.getFullStart())
  const faixas: Array<readonly [number, number]> = []
  const vistos = new Set<number>()
  for (const n of nos(sf, sf)) {
    if (ts.isJsxExpression(n) && !n.expression) faixas.push([n.getStart(sf), n.getEnd()])
    for (const pos of [n.getFullStart(), n.getEnd()]) {
      if (vistos.has(pos) || textoDeJsx.has(pos)) continue
      vistos.add(pos)
      const comentarios = [...(ts.getLeadingCommentRanges(fonte, pos) ?? []), ...(ts.getTrailingCommentRanges(fonte, pos) ?? [])]
      for (const c of comentarios) faixas.push([c.pos, c.end])
    }
  }
  const saida = fonte.split('')
  for (const [inicio, fim] of faixas) {
    for (let i = inicio; i < fim; i++) if (saida[i] !== '\n') saida[i] = ' '
  }
  return saida.join('')
}

const semComentarios = (rel: string) => semComentariosDe(rel, read(rel), arvoreDe(rel))

// ---------------------------------------------------------------------------
// AC1: módulo puro, sem import e sem diretiva
// ---------------------------------------------------------------------------

test('AC1: o m\u00f3dulo n\u00e3o importa nada e n\u00e3o tem diretiva', () => {
  const modulo = read(MODULO)
  assert.doesNotMatch(modulo, /^\s*import\b/m, 'import no m\u00f3dulo')
  assert.doesNotMatch(modulo, /\bimport\s*\(/, 'import() no m\u00f3dulo')
  assert.doesNotMatch(modulo, /\brequire\s*\(/, 'require no m\u00f3dulo')
  assert.doesNotMatch(modulo, /^\s*export\s[^\n]*\bfrom\s*['"]/m, 'reexporta\u00e7\u00e3o no m\u00f3dulo')
  assert.doesNotMatch(modulo, /['"]use (?:client|server)['"]/, 'diretiva no m\u00f3dulo')
  assert.doesNotMatch(modulo, /server-only/, 'server-only no m\u00f3dulo')
  assert.doesNotMatch(modulo, /^\s*(?:export\s+)?(?:declare\s+)?(?:const\s+)?(?:enum|namespace)\s/m, 'sintaxe TS n\u00e3o apag\u00e1vel')
  assert.match(modulo, /^export type EspeciePaciente = /m)
  assert.match(modulo, /^export const ESPECIE_PACIENTE_ROTULOS: Readonly<Record<EspeciePaciente, \{ curto: string; completo: string \}>> = \{$/m)
  assert.match(modulo, /^export const ESPECIES_PACIENTE: ReadonlyArray<\{ value: EspeciePaciente; label: string \}> = /m)
  assert.match(modulo, /^export function especieLabel\(valor: string \| null \| undefined\): string \{$/m)
  assert.match(modulo, /Object\.hasOwn\(ESPECIE_PACIENTE_ROTULOS, valor\)/, 'consulta ao mapa sem prote\u00e7\u00e3o de prot\u00f3tipo')
  assert.doesNotMatch(modulo, /\bin ESPECIE_PACIENTE_ROTULOS\b/, 'consulta por `in` acha membro herdado')
})

// REL-FIX-058 AC7 b (D3): sem localidade e `toUpperCase()` dão o mesmo "I" que 'pt-BR' no Node 22
// (mesmo com LC_ALL=tr_TR), então só o texto os distingue; o caso `iguana` do teste do módulo pega
// 'tr-TR' e 'az' pelo comportamento.
function problemasDeLocalidade(fonte: string): string[] {
  const problemas: string[] = []
  const comPtBr = ocorrencias(fonte, ".toLocaleUpperCase('pt-BR')")
  if (comPtBr !== 1) problemas.push("sem uma (e s\u00f3 uma) toLocaleUpperCase('pt-BR')")
  if ([...fonte.matchAll(/toLocaleUpperCase/g)].length !== comPtBr) problemas.push("toLocaleUpperCase sem 'pt-BR'")
  if (/\.toUpperCase\s*\(/.test(fonte)) problemas.push('toUpperCase()')
  return problemas
}

test('AC1: a mai\u00fascula do valor desconhecido fixa a localidade pt-BR (REL-FIX-058, AC7 b)', () => {
  assert.deepEqual(problemasDeLocalidade("v.charAt(0).toLocaleUpperCase('pt-BR') + v.slice(1)"), [], 'autoteste')
  assert.deepEqual(problemasDeLocalidade("v.charAt(0).toLocaleUpperCase('tr-TR')"), ["sem uma (e s\u00f3 uma) toLocaleUpperCase('pt-BR')", "toLocaleUpperCase sem 'pt-BR'"], 'autoteste')
  assert.deepEqual(problemasDeLocalidade("v.toLocaleUpperCase('pt-BR') + w.toLocaleUpperCase()"), ["toLocaleUpperCase sem 'pt-BR'"], 'autoteste')
  assert.deepEqual(problemasDeLocalidade("v.toLocaleUpperCase('pt-BR') + w.toUpperCase()"), ['toUpperCase()'], 'autoteste')
  assert.deepEqual(problemasDeLocalidade(semComentarios(MODULO)), [], MODULO)
})

// ---------------------------------------------------------------------------
// AC3: uma lista só, igual à API e ao SQL
// ---------------------------------------------------------------------------

function chavesDoMapa(): string[] {
  const corpo = read(MODULO).match(/export const ESPECIE_PACIENTE_ROTULOS\b[^=]*= \{\n([\s\S]*?)\n\}/)
  assert.ok(corpo, 'ESPECIE_PACIENTE_ROTULOS n\u00e3o encontrado no m\u00f3dulo')
  return corpo[1].split('\n').filter((linha) => linha.trim() !== '').map((linha) => {
    const m = linha.match(/^ {2}([a-z]+): \{ curto: '[^']+', completo: '[^']+' \},$/)
    assert.ok(m, `entrada fora do formato { curto, completo }: ${linha}`)
    return m[1]
  })
}

test('AC3: as chaves do mapa, na ordem, s\u00e3o o enum', () => {
  assert.deepEqual(chavesDoMapa(), ENUM, ATUALIZAR_JUNTOS)
})

for (const rota of [ROTA_PETS, ROTA_PET]) {
  test(`AC3: o ESPECIES de ${rota} \u00e9 o mesmo enum, na mesma ordem`, () => {
    const declaracoes = [...read(rota).matchAll(/const ESPECIES = new Set\(\[([^\]]*)\]\)/g)]
    assert.equal(declaracoes.length, 1, `${rota}: ESPECIES n\u00e3o encontrado (ou duplicado)`)
    const valores = declaracoes[0][1].split(',').map((item) => item.trim())
    assert.deepEqual(valores, ENUM.map((valor) => `'${valor}'`), ATUALIZAR_JUNTOS)
    assert.deepEqual(chavesDoMapa(), ENUM, ATUALIZAR_JUNTOS)
  })
}

const stripSqlComments = (sql: string) => sql.replace(/--[^\n]*/g, '')
const DEFINE_FUNCAO = /CREATE\s+(?:OR\s+REPLACE\s+)?FUNCTION\s+private\.pet_payload_especie\s*\(/gi

test('AC3: private.pet_payload_especie tem uma \u00fanica defini\u00e7\u00e3o, e a lista NOT IN dela \u00e9 o enum', () => {
  const migrations = readdirSync(migrationsDir)
    .filter((name) => name.endsWith('.sql'))
    .sort()
    .map((name) => ({ name, sql: stripSqlComments(readFileSync(resolve(migrationsDir, name), 'utf8')) }))
  assert.ok(migrations.length > 20, 'varredura de supabase/migrations vazia ou quebrada')
  const definicoes = migrations.flatMap(({ name, sql }) =>
    [...sql.matchAll(DEFINE_FUNCAO)].map((m) => ({ name, inicio: m.index ?? 0, sql })),
  )
  assert.equal(definicoes.length, 1, ATUALIZAR_JUNTOS)
  const [{ name, inicio, sql }] = definicoes
  assert.equal(name, '20261202120300_iter003_tutores_pets_write_rpc.sql', ATUALIZAR_JUNTOS)
  const resto = sql.slice(inicio)
  const fim = resto.indexOf('$function$;')
  assert.ok(fim > 0, 'fim do corpo da fun\u00e7\u00e3o ($function$;) n\u00e3o encontrado')
  const corpo = resto.slice(0, fim)
  const listas = [...corpo.matchAll(/v_especie\s+NOT\s+IN\s*\(([^)]*)\)/gi)]
  assert.equal(listas.length, 1, 'a fun\u00e7\u00e3o tem de ter uma \u00fanica lista NOT IN')
  const valores = listas[0][1].split(',').map((item) => item.trim())
  assert.deepEqual(valores, ENUM.map((valor) => `'${valor}'`), ATUALIZAR_JUNTOS)
})

// ---------------------------------------------------------------------------
// AC4: o formulário lê a mesma lista
// ---------------------------------------------------------------------------

test('AC4: o formul\u00e1rio importa ESPECIES_PACIENTE e monta as <option> dele, com value do enum', () => {
  const form = read(FORMULARIO)
  assert.match(form, /^import \{ ESPECIES_PACIENTE \} from '@\/lib\/lab\/especie-paciente'$/m)
  assert.doesNotMatch(form, /\b(?:const|let|var)\s+especies\b/, 'lista pr\u00f3pria de esp\u00e9cies no formul\u00e1rio')
  assert.doesNotMatch(form, /['"`](?:canino|felino|equino|bovino|suino|ave|roedor|reptil|outro)['"`]/, 'valor do enum escrito no formul\u00e1rio')
  const plano = collapse(form)
  assert.equal(
    ocorrencias(plano, '{ESPECIES_PACIENTE.map(e => ( <option key={e.value} value={e.value}>{e.label}</option> ))}'),
    1,
  )
  assert.equal(ocorrencias(form, 'ESPECIES_PACIENTE'), 2, 'import e um uso')
  assert.ok(plano.includes('<select id="especie" name="especie" required'), 'campo especie do formul\u00e1rio mudou')
  assert.ok(plano.includes('<option value="">Selecione\u2026</option> {ESPECIES_PACIENTE.map('))
  assert.doesNotMatch(form, /\b(?:ESPECIE_PACIENTE_ROTULOS|especieLabel)\b|\.(?:completo|curto)\b/)
})

// ---------------------------------------------------------------------------
// AC5: as telas de leitura desenham especieLabel(pet.especie)
// ---------------------------------------------------------------------------

const PONTOS: ReadonlyArray<readonly [string, string]> = [
  [LISTA, '<td className="px-5 py-4 text-slate-600 dark:text-science-200 hidden sm:table-cell">{especieLabel(pet.especie)}</td>'],
  [
    FICHA_TUTOR,
    '<p className="text-xs text-slate-400 dark:text-science-400"> {especieLabel(pet.especie)} ' +
      '{formatResumoPetDetalhes({ raca: pet.raca, idade: formatIdadePaciente(pet.idade_anos, pet.idade_meses) })} </p>',
  ],
  [
    FICHA_PACIENTE,
    '<p className="text-sm text-slate-500 dark:text-science-200 mt-0.5"> ' +
      "{especieLabel(pet.especie)}{pet.raca ? ` \u00b7 ${pet.raca}` : ''} " +
      "{idadeStr ? ` \u00b7 ${idadeStr}` : ''} " +
      "{pet.peso_atual ? ` \u00b7 ${formatPesoKg(pet.peso_atual)} kg` : ''} </p>",
  ],
  [
    FICHA_PACIENTE,
    '<dt className="text-xs text-slate-400 dark:text-science-400 mb-0.5">Esp\u00e9cie</dt> ' +
      '<dd className="text-sm font-semibold text-slate-800 dark:text-white">{especieLabel(pet.especie)}</dd>',
  ],
  [
    LAUDOS,
    '<p className="text-sm text-slate-500 dark:text-science-200 mt-1"> ' +
      "{especieLabel(pet.especie)}{pet.raca ? ` \u00b7 ${pet.raca}` : ''} \u00b7 An\u00e1lise de hemograma e bioqu\u00edmica por IA </p>",
  ],
]

for (const [rel, trecho] of PONTOS) {
  test(`AC5: ${rel} desenha a esp\u00e9cie por especieLabel(pet.especie): ${trecho.slice(0, 60)}`, () => {
    assert.equal(ocorrencias(collapse(semComentarios(rel)), trecho), 1, `trecho n\u00e3o encontrado (fora de coment\u00e1rio): ${trecho}`)
  })
}

// REL-FIX-058 AC5 (TEST-RF50-02): PONTOS, USOS e as contagens do AC6 leem o arquivo sem comentários;
// um trecho certo guardado em comentário não conta como presente.
test('REL-FIX-058 AC5: autoteste de semComentarios (coment\u00e1rio sai; string e texto de JSX ficam; mesmo tamanho)', () => {
  const fonte = [
    '// linha {especieLabel(pet.especie)}',
    '/* bloco {especieLabel(pet.especie)} */',
    "const url = 'https://exemplo.invalid/a'",
    'const a = <p className="x">http://exemplo.invalid/b {/* {especieLabel(pet.especie)} */}{especieLabel(pet.especie)}</p>',
  ].join('\n')
  const limpo = semComentariosDe('x.tsx', fonte)
  assert.equal(limpo.length, fonte.length, 'posi\u00e7\u00f5es preservadas')
  assert.equal(limpo.split('\n').length, fonte.split('\n').length, 'linhas preservadas')
  assert.equal(ocorrencias(limpo, 'especieLabel(pet.especie)'), 1, 's\u00f3 o trecho fora de coment\u00e1rio conta')
  assert.ok(!limpo.includes('linha') && !limpo.includes('bloco'), '// e /* */ saem')
  assert.ok(limpo.includes("'https://exemplo.invalid/a'"), '// dentro de string n\u00e3o \u00e9 coment\u00e1rio')
  assert.ok(limpo.includes('http://exemplo.invalid/b'), '// em texto de JSX n\u00e3o \u00e9 coment\u00e1rio')
  assert.ok(limpo.includes('</p>'))
})

// Contagem exata de especieLabel( por arquivo; o import é a única outra menção do módulo.
const USOS: Readonly<Record<string, number>> = {
  [LISTA]: 1,
  [FICHA_TUTOR]: 1,
  [FICHA_PACIENTE]: 2,
  [LAUDOS]: 1,
  [MANUAL]: 1,
}

test('AC5: contagem de especieLabel( por arquivo e import de @/lib/lab/especie-paciente', () => {
  for (const [rel, esperadas] of Object.entries(USOS)) {
    const fonte = semComentarios(rel)
    assert.match(fonte, /^import \{ especieLabel \} from '@\/lib\/lab\/especie-paciente'$/m, rel)
    assert.equal(ocorrencias(fonte, 'especieLabel('), esperadas, rel)
    assert.equal(ocorrencias(fonte, 'especieLabel(pet.especie)'), rel === MANUAL ? 0 : esperadas, rel)
  }
})

// REL-FIX-058 AC6 (TEST-RF50-03): importadores pela árvore. Junta os especificadores de `import`,
// `export ... from`, `export * from`, `import()`, `require()`, `import x = require()` e
// `import('...').Tipo` (literal entre aspas ou crase; modelo com `${}`: o trecho antes do primeiro
// `${`), resolve `@/` e caminho relativo, tira `?query` e a extensão (.js, .cjs, .mjs, .ts, .tsx,
// .jsx) e compara com o módulo; compara também o nome final (uma cópia do módulo noutra pasta).
// Comentário e texto dentro de string não são importação.
const MODULO_SEM_EXTENSAO = MODULO.replace(/\.ts$/, '')
const NOME_DO_MODULO = /(?:^|\/)especie-paciente(?:\.[cm]?[jt]sx?)?$/

function resolverEspecificador(especificador: string, de: string): string | null {
  const limpo = especificador.split('?')[0]
  let alvo: string
  if (limpo.startsWith('@/')) alvo = `src/${limpo.slice(2)}`
  else if (limpo.startsWith('.')) alvo = relative(webRoot, resolve(webRoot, dirname(de), limpo)).split('\\').join('/')
  else return null
  return alvo.replace(/\.[cm]?[jt]sx?$/, '')
}

function especificadores(sf: ts.SourceFile): string[] {
  const out: string[] = []
  for (const n of nos(sf, sf)) {
    if ((ts.isImportDeclaration(n) || ts.isExportDeclaration(n)) && n.moduleSpecifier && ts.isStringLiteralLike(n.moduleSpecifier)) {
      out.push(n.moduleSpecifier.text)
    } else if (
      ts.isCallExpression(n) &&
      (n.expression.kind === ts.SyntaxKind.ImportKeyword || (ts.isIdentifier(n.expression) && n.expression.text === 'require'))
    ) {
      const [argumento] = n.arguments
      if (argumento && ts.isStringLiteralLike(argumento)) out.push(argumento.text)
      else if (argumento && ts.isTemplateExpression(argumento)) out.push(argumento.head.text)
    } else if (
      ts.isImportEqualsDeclaration(n) &&
      ts.isExternalModuleReference(n.moduleReference) &&
      ts.isStringLiteralLike(n.moduleReference.expression)
    ) {
      out.push(n.moduleReference.expression.text)
    } else if (ts.isImportTypeNode(n) && ts.isLiteralTypeNode(n.argument) && ts.isStringLiteralLike(n.argument.literal)) {
      out.push(n.argument.literal.text)
    }
  }
  return out
}

function importaOModulo(rel: string, sf: ts.SourceFile): boolean {
  return especificadores(sf).some(
    (especificador) =>
      resolverEspecificador(especificador, rel) === MODULO_SEM_EXTENSAO || NOME_DO_MODULO.test(especificador.split('?')[0]),
  )
}

// REL-FIX-058 AC6 b (D10): fora do módulo, o texto `especie-paciente` só existe em literal como
// especificador de um `import` (um nome guardado em variável e passado a `import()` escaparia do
// detetor acima). Comentário não conta. O `import()` com o nome montado em partes é limite (D8).
function literaisComOModulo(rel: string, sf: ts.SourceFile): string[] {
  const out: string[] = []
  for (const n of nos(sf, sf)) {
    const literal =
      ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n)
    if (!literal || !n.text.includes('especie-paciente')) continue
    if (ts.isImportDeclaration(n.parent) && n.parent.moduleSpecifier === n) continue
    out.push(`${rel}: ${n.getText(sf)}`)
  }
  return out
}

test('REL-FIX-058 AC6: autoteste do detetor de importadores e da resolu\u00e7\u00e3o (fonte de exemplo)', () => {
  const importa = (rel: string, fonte: string) => importaOModulo(rel, arvore(rel, fonte))
  const reprovam: ReadonlyArray<readonly [string, string]> = [
    ['src/lib/lab/x.ts', "export { especieLabel as r } from './especie-paciente.js'"],
    ['src/lib/lab/x.ts', 'export const m = () => import(`./especie-paciente`)'],
    ['src/lib/x.ts', "export const m = () => import('@/lib/lab/especie-paciente.ts')"],
    ['src/lib/forms/x.ts', "import { a } from '../lab/especie-paciente'"],
    ['src/lib/lab/x.ts', "export const m = require('./especie-paciente.cjs')"],
    ['src/lib/lab/x.ts', "import x = require('./especie-paciente')"],
    ['src/lib/lab/x.ts', "export * from './especie-paciente'"],
    ['src/lib/lab/x.ts', "type T = import('./especie-paciente').EspeciePaciente"],
  ]
  for (const [rel, fonte] of reprovam) assert.equal(importa(rel, fonte), true, fonte)
  const passam: ReadonlyArray<readonly [string, string]> = [
    ['src/lib/lab/x.ts', "// import x from './especie-paciente'\nconst a = 1"],
    ['src/lib/lab/x.ts', 'const s = "from \'./especie-paciente\'"'],
    ['src/lib/lab/x.ts', "import { a } from './status-paciente'"],
  ]
  for (const [rel, fonte] of passam) assert.equal(importa(rel, fonte), false, fonte)
  assert.equal(resolverEspecificador('@/lib/lab/especie-paciente.js', 'src/app/lab/x.tsx'), MODULO_SEM_EXTENSAO)
  assert.equal(resolverEspecificador('../lab/especie-paciente.mjs?x=1', 'src/lib/forms/x.ts'), MODULO_SEM_EXTENSAO)
  assert.equal(resolverEspecificador('./a.tsx', 'src/app/lab/x.tsx'), 'src/app/lab/a')
  assert.equal(resolverEspecificador('react', 'src/app/lab/x.tsx'), null)
})

test('REL-FIX-058 AC6 b: autoteste do texto especie-paciente fora de especificador (fonte de exemplo)', () => {
  const literais = (fonte: string) => literaisComOModulo('src/lib/lab/x.ts', arvore('src/lib/lab/x.ts', fonte))
  assert.deepEqual(literais("const nome = './especie-paciente'"), ["src/lib/lab/x.ts: './especie-paciente'"])
  assert.deepEqual(literais('const nome = `./especie-paciente`'), ['src/lib/lab/x.ts: `./especie-paciente`'])
  assert.deepEqual(literais("import { a } from '@/lib/lab/especie-paciente'"), [])
  assert.deepEqual(literais("// const nome = './especie-paciente'\nconst a = 1"), [])
})

test('REL-FIX-058 AC6 b: fora do m\u00f3dulo, o texto especie-paciente s\u00f3 aparece como especificador de import', () => {
  const achados = srcFiles.filter((rel) => rel !== MODULO).flatMap((rel) => literaisComOModulo(rel, arvoreDe(rel)))
  assert.deepEqual(achados, [], 'nome do m\u00f3dulo guardado em texto (import() com vari\u00e1vel escapa da lista de importadores)')
})

// REL-FIX-062 (AC7): usos fora do `/lab`, com a contagem exata de especieLabel( (fora de `USOS`, que
// fixa as telas). Hoje só a exportação.
const USOS_FORA_DO_LAB: Readonly<Record<string, number>> = {
  [EXPORTACAO]: 1,
}

test('AC5/AC10: s\u00f3 o formul\u00e1rio, as cinco telas e a exporta\u00e7\u00e3o importam o m\u00f3dulo de esp\u00e9cie (REL-FIX-062)', () => {
  const importam = srcFiles.filter((rel) => rel !== MODULO && importaOModulo(rel, arvoreDe(rel)))
  assert.deepEqual(importam, [FICHA_PACIENTE, LAUDOS, FORMULARIO, LISTA, FICHA_TUTOR, MANUAL, EXPORTACAO].sort())
  const usamFuncao = srcFiles.filter((rel) => rel !== MODULO && /\bespecieLabel\s*\(/.test(read(rel)))
  assert.deepEqual(usamFuncao, [...Object.keys(USOS), ...Object.keys(USOS_FORA_DO_LAB)].sort())
  for (const [rel, esperadas] of Object.entries(USOS_FORA_DO_LAB)) {
    assert.equal(ocorrencias(read(rel), 'especieLabel('), esperadas, rel)
    assert.match(read(rel), /^import \{ especieLabel \} from '@\/lib\/lab\/especie-paciente'$/m, rel)
  }
})

// REL-FIX-058 AC4 (TEST-RF50-02, D9; substitui a regra de texto de `pet.especie` sem perder caso):
// valor cru de `especie` pela árvore, de qualquer objeto. Todo acesso `.especie` (inclusive `?.`),
// `['especie']` e desestruturação de variável com `especie` só vale como argumento de
// especieLabel(...) (atravessando parênteses, `!`, `as` e `satisfies`) ou como valor de um destes
// pares elemento.atributo. Desestruturação em parâmetro também conta (REL-FIX-060): só vale no
// par arquivo#nome de COMPONENTES_COM_ESPECIE_NO_PARAMETRO, abaixo. Um componente novo que
// receba a espécie crua entra aqui e, se a desestruturar no parâmetro, lá, com justificativa (R2).
const PROPS_COM_ESPECIE_CRUA = [
  'ManualExamForm.petSpecies', // o componente aplica especieLabel(petSpecies) no aviso (AC6)
  'LabEvolutionTable.especie', // repassa o valor gravado a transformLaudosToEvolution; não desenha
]
// REL-FIX-060 (TEST-RF58-01): desestruturar `especie` no parâmetro de função só vale no componente
// listado (arquivo#nome), que recebe a prop acima e não desenha; em qualquer outra função
// (callback de `.map`, função declarada, expressão, homônimo noutro arquivo) reprova.
const COMPONENTES_COM_ESPECIE_NO_PARAMETRO = [
  // recebe a prop `especie` e a repassa a transformLaudosToEvolution; não desenha
  'src/components/lab/LabEvolutionTable.tsx#LabEvolutionTable',
]

function nomeDaFuncao(fn: ts.Node): string | null {
  if ((ts.isFunctionDeclaration(fn) || ts.isFunctionExpression(fn)) && fn.name) return fn.name.text
  if (!ts.isArrowFunction(fn) && !ts.isFunctionExpression(fn)) return null
  let topo: ts.Node = fn
  while (topo.parent && (ts.isParenthesizedExpression(topo.parent) || ts.isCallExpression(topo.parent))) {
    topo = topo.parent
  }
  return ts.isVariableDeclaration(topo.parent) && ts.isIdentifier(topo.parent.name) ? topo.parent.name.text : null
}

function nomeDaPropriedade(nome: ts.PropertyName | ts.BindingName): string {
  if (ts.isComputedPropertyName(nome)) return ts.isStringLiteralLike(nome.expression) ? nome.expression.text : ''
  return ts.isIdentifier(nome) || ts.isStringLiteralLike(nome) ? nome.text : ''
}

function atravessa(n: ts.Node): ts.Node {
  let topo = n
  while (
    topo.parent &&
    (ts.isParenthesizedExpression(topo.parent) ||
      ts.isNonNullExpression(topo.parent) ||
      ts.isAsExpression(topo.parent) ||
      ts.isSatisfiesExpression(topo.parent))
  ) {
    topo = topo.parent
  }
  return topo
}

function usosDeEspecie(rel: string, sf: ts.SourceFile): { crus: string[]; permitidos: number } {
  const crus: string[] = []
  let permitidos = 0
  for (const n of nos(sf, sf)) {
    const acesso =
      (ts.isPropertyAccessExpression(n) && n.name.text === 'especie') ||
      (ts.isElementAccessExpression(n) && ts.isStringLiteralLike(n.argumentExpression) && n.argumentExpression.text === 'especie') ||
      (ts.isBindingElement(n) && nomeDaPropriedade(n.propertyName ?? n.name) === 'especie')
    if (!acesso) continue
    const topo = atravessa(n)
    const pai = topo.parent
    const comoArgumento =
      ts.isCallExpression(pai) && ts.isIdentifier(pai.expression) && pai.expression.text === 'especieLabel' && pai.arguments[0] === topo
    const atributo = ts.isJsxExpression(pai) && ts.isJsxAttribute(pai.parent) ? pai.parent : null
    const comoProp =
      atributo !== null &&
      PROPS_COM_ESPECIE_CRUA.includes(`${atributo.parent.parent.tagName.getText(sf)}.${atributo.name.getText(sf)}`)
    const comoParametroListado =
      ts.isBindingElement(n) &&
      ts.isParameter(n.parent.parent) &&
      COMPONENTES_COM_ESPECIE_NO_PARAMETRO.includes(`${rel}#${nomeDaFuncao(n.parent.parent.parent)}`)
    if (comoArgumento || comoProp || comoParametroListado) permitidos++
    else crus.push(`${rel}: ${n.getText(sf)}`)
  }
  return { crus, permitidos }
}

test('REL-FIX-058 AC4: autoteste do detetor de valor cru de especie (fonte de exemplo)', () => {
  const crus = (fonte: string) => usosDeEspecie('x.tsx', arvore('x.tsx', fonte)).crus
  const reprovam: ReadonlyArray<readonly [string, string]> = [
    ['const a = <p>{pet.especie}</p>', 'x.tsx: pet.especie'],
    ['const a = <p>{pet?.especie}</p>', 'x.tsx: pet?.especie'],
    ['const a = <p>{p.especie}</p>', 'x.tsx: p.especie'],
    ['const a = lista.map((a) => a.especie)', 'x.tsx: a.especie'],
    ["const a = <p>{pet['especie']}</p>", "x.tsx: pet['especie']"],
    ['const a = `${pet.especie}`', 'x.tsx: pet.especie'],
    ['const { especie } = pet', 'x.tsx: especie'],
    ['const a = <div title={pet?.especie} />', 'x.tsx: pet?.especie'],
    ['const a = <Cru especie={pet.especie} />', 'x.tsx: pet.especie'],
    ['const a = <ManualExamForm especie={pet.especie} />', 'x.tsx: pet.especie'],
    ['const a = <p>{especieLabel(x, pet.especie)}</p>', 'x.tsx: pet.especie'],
    ["const a = lista.map(({ especie }) => especie)", 'x.tsx: especie'],
    ["const a = lista.map(({ especie: e }) => e)", 'x.tsx: especie: e'],
    ["const a = lista.map(({ especie = 'x' }) => especie)", "x.tsx: especie = 'x'"],
    ["const a = lista.map(({ pet: { especie } }) => especie)", 'x.tsx: especie'],
    ["const a = lista.map(function ({ especie }) { return especie })", 'x.tsx: especie'],
    ["function mostra({ especie }: P) { return especie }", 'x.tsx: especie'],
    ["const mostra = ({ especie }: P) => especie", 'x.tsx: especie'],
    ["const { 'especie': e } = pet", "x.tsx: 'especie': e"],
    ["const { ['especie']: e } = pet", "x.tsx: ['especie']: e"],
    ["function LabEvolutionTable({ laudos, especie }: Props) { return especie }", 'x.tsx: especie'],
  ]
  for (const [fonte, achado] of reprovam) assert.deepEqual(crus(fonte), [achado], fonte)
  const passam = [
    'const a = <p>{especieLabel(pet.especie)}</p>',
    'const a = <p>{especieLabel(pet?.especie)}</p>',
    'const a = <p>{especieLabel((pet as P).especie!)}</p>',
    'const a = <ManualExamForm petId={id} petSpecies={pet.especie} />',
    'const a = <LabEvolutionTable laudos={l} especie={pet.especie} />',
    'function T({ laudos, nome }: Props) { return laudos ?? nome }',
    'const a = <p>{/* {pet?.especie} */}</p>\n// pet.especie',
  ]
  for (const fonte of passam) assert.deepEqual(crus(fonte), [], fonte)
  // REL-FIX-060: o parâmetro só vale no par arquivo#nome listado (homônimo noutro arquivo reprova).
  const doComponente = 'src/components/lab/LabEvolutionTable.tsx'
  const parametros = [
    'export function LabEvolutionTable({ laudos, especie }: Props) { return laudos }',
    'export const LabEvolutionTable = ({ laudos, especie }: Props) => laudos',
    'export const LabEvolutionTable = memo(({ laudos, especie }: Props) => laudos)',
  ]
  for (const fonte of parametros) {
    assert.deepEqual(usosDeEspecie(doComponente, arvore(doComponente, fonte)).crus, [], fonte)
    assert.deepEqual(usosDeEspecie('src/app/lab/x.tsx', arvore('src/app/lab/x.tsx', fonte)).crus.length, 1, fonte)
  }
})

test('AC5: no /lab, o valor cru de especie s\u00f3 aparece como argumento de especieLabel ou nas props listadas (REL-FIX-058, AC4)', () => {
  const usos = labFiles.map((rel) => usosDeEspecie(rel, arvoreDe(rel)))
  assert.ok(usos.reduce((total, uso) => total + uso.permitidos, 0) >= 9, 'varredura do valor de especie vazia ou quebrada')
  assert.deepEqual(
    usos.flatMap((uso) => uso.crus),
    [],
    'valor cru de especie fora dos usos permitidos (componente novo que recebe a esp\u00e9cie: par em PROPS_COM_ESPECIE_CRUA, com justificativa)',
  )
})

test('AC5: fora do m\u00f3dulo e do formul\u00e1rio, nenhuma tela usa o mapa, a lista, .completo ou .curto', () => {
  const atalhos = labFiles
    .filter((rel) => rel !== FORMULARIO)
    .filter((rel) => /\b(?:ESPECIE_PACIENTE_ROTULOS|ESPECIES_PACIENTE)\b|\.(?:completo|curto)\b/.test(read(rel)))
  assert.deepEqual(atalhos, [])
})

// ---------------------------------------------------------------------------
// AC6: ManualExamForm aplica o rótulo dentro do componente; as duas chamadas ficam iguais
// ---------------------------------------------------------------------------

test('AC6: o aviso do ManualExamForm usa especieLabel(petSpecies)', () => {
  const fonte = semComentarios(MANUAL)
  assert.equal(ocorrencias(fonte, "{petSpecies ? ` (${especieLabel(petSpecies)})` : ''}"), 1)
  assert.equal(
    ocorrencias(
      collapse(fonte),
      "Digite valores diretamente na planilha evolutiva{petSpecies ? ` (${especieLabel(petSpecies)})` : ''}, " +
        'sem upload de arquivo e sem consumo de cota de IA.',
    ),
    1,
  )
  assert.doesNotMatch(fonte, /\$\{\s*petSpecies\s*\}/, 'valor cru no aviso')
  assert.equal(ocorrencias(fonte, 'petSpecies'), 4, 'prop, desestrutura\u00e7\u00e3o e as duas leituras do aviso')
})

test('AC6: as duas chamadas petSpecies={pet.especie} ficam byte a byte (ficha e laudos)', () => {
  const CHAMADA = '<ManualExamForm petId={petId} petSpecies={pet.especie} />'
  for (const rel of [FICHA_PACIENTE, LAUDOS]) {
    const fonte = semComentarios(rel)
    assert.equal(ocorrencias(fonte, CHAMADA), 1, rel)
    assert.equal(ocorrencias(fonte, '<ManualExamForm'), 1, rel)
    assert.equal(ocorrencias(fonte, 'petSpecies='), 1, rel)
  }
  const chamadores = srcFiles.filter((rel) => semComentarios(rel).includes('petSpecies='))
  assert.deepEqual(chamadores, [FICHA_PACIENTE, LAUDOS].sort())
})

// ---------------------------------------------------------------------------
// AC7: nenhum capitalize no /lab (TEST-LF14-01)
// ---------------------------------------------------------------------------

test('AC7: nenhum arquivo de src/app/lab nem de src/components/lab tem capitalize, em qualquer forma', () => {
  const comCapitalize = labFiles.filter((rel) => /capitalize/i.test(read(rel)))
  assert.deepEqual(comCapitalize, [])
})

test('AC7: nenhum text-transform por style no /lab', () => {
  const comTransform = labFiles.filter((rel) => /textTransform|text-transform/.test(read(rel)))
  assert.deepEqual(comTransform, [])
})

// REL-FIX-058 AC1 a AC3 (TEST-RF50-01, D1, D2): nenhuma classe de caixa em volta da espécie nem do
// selo. Para cada chamada especieLabel(...) ou statusLabel(...) e cada `{children}` do /lab, sobe
// pelos pais até a raiz do arquivo e lê o className de cada elemento JSX do caminho: literal, modelo
// de string, literais dentro de expressão e os literais da `const` do mesmo arquivo citada ali.
// Reprova token cuja última parte (depois dos `:`, sem `[...]` e sem `!`) seja uppercase, lowercase
// ou capitalize, ou seja classe de caixa de um CSS global (CSS_GLOBAIS, REL-FIX-060); o token
// inteiro também é comparado, para a classe com escape no seletor (`.dark\:x` lida como `dark:x`).
// normal-case fica livre (desfaz a transformação), e também <th> e <h2> em maiúsculas que não
// envolvem a chamada.
//
// Limites aceitos (REL-FIX-058, D8; vivos medidos, todos exigem reescrita intencional):
// - classe de caixa vinda de constante de OUTRO arquivo ou de chamada de função não resolvida
//   (`cn(...)` com literais segue vigiado);
// - rótulo que passa por variável ou array antes do JSX (as 4 chamadas de statusLabel do cadastro,
//   em PacienteForm.tsx: a subida não acha elemento, e o <select> que as mostra não é vigiado) ou
//   por prop a um componente que aplica a caixa (no selo da lista, status-paciente.test.ts trava o
//   trecho);
// - espalhamento `{...pet}` para um componente que desenha a espécie;
// - chave calculada (`a[CAMPO]`, com CAMPO = 'especie');
// - `import()` com o nome montado em partes (`./especie-${resto}`);
// - regra de CSS global só por seletor de elemento (`dd { ... }`, sem classe) ou de atributo
//   (`[class~="divide-y"] td`, REL-FIX-060, INFO-RF60-01): só o navegador vê;
//   `normal-case`, `font-variant-caps` e `::first-letter` por CSS ficam fora;
// - (REL-FIX-060, INFO-RF58-01) função declarada ou chamada que devolve a classe de caixa
//   (`className={`px-5 ${caixa()}`}`), componente de fora do `/lab` que recebe o objeto `pet`
//   inteiro e desenha `pet.especie`, e `Reflect.get(pet, 'especie')`;
// - (REL-FIX-060, D8) cadeia de `@apply` (`.selo { @apply caixa-alta }`), no mesmo arquivo ou
//   entre arquivos CSS; `@utility` funcional (`@utility caixa-*` com `--value(...)`); `<style>` em
//   JSX fora do `/lab`; CSS fora de `web/src` que nenhum layout acima do `/lab` importa direto
//   (`public/`, pacote em `node_modules`, nem o que chega por `@import` de outro CSS ou por
//   `template.tsx`: INFO-RF60-02) e `<link>`; o arquivo listado em
//   COMPONENTES_COM_ESPECIE_NO_PARAMETRO é confiado: o componente desenhando o próprio parâmetro
//   ou uma função de mesmo nome nele (`const X = function LabEvolutionTable(...)`, INFO-RF60-03);
//   a justificativa na lista é o controle.
const CAIXA = /^(?:uppercase|lowercase|capitalize)$/
const CSS_QUE_TRANSFORMA = /text-transform|@apply[^;}]*\b(?:uppercase|lowercase|capitalize)\b/i
const EXTENSAO_CSS = /\.(?:css|scss|sass|less)$/

function walkCss(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) return walkCss(full)
    return EXTENSAO_CSS.test(name) ? [relative(webRoot, full).split('\\').join('/')] : []
  })
}

// REL-FIX-060 (TEST-RF58-02): o CSS é lido por blocos, com a pilha de seletores (aninhamento CSS,
// `@layer` e `@media` entram), e uma declaração vale como caixa quando é `text-transform` com valor
// diferente de `none` (inclui `var(...)`, `inherit` e `!important`) ou `@apply` de uppercase,
// lowercase ou capitalize (com variante e `!`) ou de `[text-transform:...]` diferente de `none`
// (TEST-RF60-01); `@apply` de outra classe não: limite acima. Classe com escape (`.dark\:x`) é
// lida sem a barra (TEST-RF60-02).
// Classe de caixa: toda `.classe` de qualquer seletor da pilha e o nome de `@utility nome`.
// Não entende `{`, `}` ou `;` dentro de string ou de `url(...)` (não há hoje; R3 da story).
function declaracoesDeCss(css: string): Array<{ pilha: string[]; texto: string }> {
  const out: Array<{ pilha: string[]; texto: string }> = []
  const pilha: string[] = []
  let atual = ''
  const fecha = () => {
    if (atual.trim() !== '') out.push({ pilha: [...pilha], texto: atual.trim() })
    atual = ''
  }
  for (const c of css.replace(/\/\*[\s\S]*?\*\//g, ' ')) {
    if (c === '{') {
      pilha.push(atual.trim())
      atual = ''
    } else if (c === ';') fecha()
    else if (c === '}') {
      fecha()
      pilha.pop()
    } else atual += c
  }
  fecha()
  return out
}

function declaracaoDeCaixa(texto: string): boolean {
  const transform = texto.match(/^text-transform\s*:\s*([\s\S]*)$/i)
  if (transform) return transform[1].replace(/!\s*important/i, '').trim().toLowerCase() !== 'none'
  const aplica = texto.match(/^@apply\s+([\s\S]*)$/i)
  if (aplica === null) return false
  return tokensDeCaixa(aplica[1], []).length > 0 || /\[text-transform:(?!none\])/i.test(aplica[1])
}

// Classes citadas nos seletores de uma regra que transforma a caixa.
function classesDeCaixa(css: string): string[] {
  const classes = new Set<string>()
  for (const { pilha, texto } of declaracoesDeCss(css)) {
    if (!declaracaoDeCaixa(texto)) continue
    for (const seletor of pilha) {
      const utilidade = seletor.match(/^@utility\s+([A-Za-z_][\w-]*)/)
      if (utilidade) classes.add(utilidade[1])
      for (const m of seletor.matchAll(/\.(-?(?:[A-Za-z_]|\\.)(?:[\w-]|\\.)*)/g)) {
        classes.add(m[1].replace(/\\(.)/g, '$1'))
      }
    }
  }
  return [...classes].sort()
}

// REL-FIX-060 (TEST-RF58-03, D1): CSS global = todo `.css`, `.scss`, `.sass` e `.less` de web/src,
// módulos inclusive (vale em toda tela se vier de layout, de componente ou de `@import` de outro CSS;
// `:global(...)` de módulo também), mais o que os layouts acima do /lab importam, mesmo de fora de
// src. As classes de caixa de todos entram na lista (superconjunto aceito, D7).
const LAYOUTS_ACIMA_DO_LAB = ['src/app/layout.tsx', 'src/app/lab/layout.tsx']
const CSS_GLOBAIS = [
  ...new Set([...walkCss(srcDir), ...LAYOUTS_ACIMA_DO_LAB.flatMap((rel) => cssImportado(rel, arvoreDe(rel)))]),
].sort()
const CLASSES_GLOBAIS_DE_CAIXA = [
  ...new Set(CSS_GLOBAIS.flatMap((rel) => classesDeCaixa(readFileSync(resolve(webRoot, rel), 'utf8')))),
].sort()

function ultimaParte(token: string): string {
  const partes = token.replace(/\[[^\]]*\]/g, '[]').split(':')
  return partes[partes.length - 1].replace(/^!|!$/g, '')
}

function tokensDeCaixa(classes: string, globais: ReadonlyArray<string>): string[] {
  return classes.split(/\s+/).filter((token) => {
    const parte = ultimaParte(token)
    return token !== '' && (CAIXA.test(parte) || globais.includes(parte) || globais.includes(token.replace(/^!|!$/g, '')))
  })
}

function literaisDe(raiz: ts.Node, sf: ts.SourceFile): string[] {
  const out: string[] = []
  for (const n of nos(raiz, sf)) {
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n)) {
      out.push(n.text)
    }
  }
  return out
}

function constantesDoArquivo(sf: ts.SourceFile): Map<string, ts.Expression> {
  const constantes = new Map<string, ts.Expression>()
  for (const n of nos(sf, sf)) {
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer) constantes.set(n.name.text, n.initializer)
  }
  return constantes
}

function aberturaDe(no: ts.Node): ts.JsxOpeningLikeElement | null {
  if (ts.isJsxElement(no)) return no.openingElement
  return ts.isJsxSelfClosingElement(no) ? no : null
}

function classesDoElemento(abertura: ts.JsxOpeningLikeElement, sf: ts.SourceFile, constantes: Map<string, ts.Expression>): string[] {
  const out: string[] = []
  for (const atributo of abertura.attributes.properties) {
    if (!ts.isJsxAttribute(atributo) || atributo.name.getText(sf) !== 'className' || !atributo.initializer) continue
    out.push(...literaisDe(atributo.initializer, sf))
    for (const n of nos(atributo.initializer, sf)) {
      const valor = ts.isIdentifier(n) ? constantes.get(n.text) : undefined
      if (valor) out.push(...literaisDe(valor, sf))
    }
  }
  return out
}

const CHAMADAS_DE_ROTULO = ['especieLabel', 'statusLabel']

function caixaEmVolta(
  rel: string,
  sf: ts.SourceFile,
  globais: ReadonlyArray<string> = CLASSES_GLOBAIS_DE_CAIXA,
): { chamadas: number; filhos: number; achados: string[] } {
  const constantes = constantesDoArquivo(sf)
  const achados = new Set<string>()
  let chamadas = 0
  let filhos = 0
  for (const n of nos(sf, sf)) {
    const chamada = ts.isCallExpression(n) && ts.isIdentifier(n.expression) && CHAMADAS_DE_ROTULO.includes(n.expression.text)
    const filho = ts.isJsxExpression(n) && n.expression !== undefined && ts.isIdentifier(n.expression) && n.expression.text === 'children'
    if (!chamada && !filho) continue
    if (chamada) chamadas++
    else filhos++
    for (let ancestral: ts.Node | undefined = n.parent; ancestral; ancestral = ancestral.parent) {
      const abertura = aberturaDe(ancestral)
      if (!abertura) continue
      for (const token of tokensDeCaixa(classesDoElemento(abertura, sf, constantes).join(' '), globais)) {
        achados.add(`${rel}: ${token} em <${abertura.tagName.getText(sf)}> (em volta de ${n.getText(sf)})`)
      }
    }
  }
  return { chamadas, filhos, achados: [...achados] }
}

// CSS importado (relativo ou `@/`) por um arquivo, como caminho a partir de web/.
function cssImportado(rel: string, sf: ts.SourceFile): string[] {
  return especificadores(sf)
    .map((especificador) => especificador.split('?')[0])
    .filter((especificador) => EXTENSAO_CSS.test(especificador))
    .map((especificador) => resolverEspecificador(especificador, rel))
    .filter((alvo): alvo is string => alvo !== null)
}

// CSS lido pelo AC3: o das pastas do /lab e o importado pelos arquivos dados.
function cssVigiado(arquivos: ReadonlyArray<readonly [string, ts.SourceFile]>, dasPastas: ReadonlyArray<string>): string[] {
  return [...new Set([...dasPastas, ...arquivos.flatMap(([rel, sf]) => cssImportado(rel, sf))])].sort()
}

test('REL-FIX-058 AC2: autoteste do detetor de classes de caixa (tokens, ancestrais, const, {children}, CSS global)', () => {
  const acha = [
    'uppercase',
    'lowercase',
    'capitalize',
    'sm:uppercase',
    'dark:lowercase',
    '!uppercase',
    'uppercase!',
    'first-letter:uppercase',
    '[&_td]:uppercase',
    'group-hover:sm:lowercase',
  ]
  for (const token of acha) assert.deepEqual(tokensDeCaixa(token, []), [token], token)
  for (const token of ['normal-case', 'uppercased', 'text-uppercase-x', 'bg-[url(a:b)]', 'text-xs']) {
    assert.deepEqual(tokensDeCaixa(token, []), [], token)
  }
  const achados = (fonte: string, globais: ReadonlyArray<string> = []) => caixaEmVolta('x.tsx', arvore('x.tsx', fonte), globais).achados
  assert.deepEqual(achados('const a = <table><tr className="uppercase"><td>{especieLabel(p.especie)}</td></tr></table>'), [
    'x.tsx: uppercase em <tr> (em volta de especieLabel(p.especie))',
  ])
  assert.deepEqual(achados('const a = <table><tr className="uppercase"><th>Esp\u00e9cie</th></tr></table>'), [])
  assert.deepEqual(achados("const CELULA = 'px-5 py-4 uppercase'\nconst a = <td className={CELULA}>{statusLabel(s)}</td>"), [
    'x.tsx: uppercase em <td> (em volta de statusLabel(s))',
  ])
  assert.deepEqual(achados("const a = <td className={`px-5 ${'md:uppercase'}`}>{statusLabel(s)}</td>"), [
    'x.tsx: md:uppercase em <td> (em volta de statusLabel(s))',
  ])
  assert.deepEqual(achados("const a = <td className={['px-5', 'lowercase'].join(' ')}><b>{statusLabel(s)}</b></td>"), [
    'x.tsx: lowercase em <td> (em volta de statusLabel(s))',
  ])
  assert.deepEqual(achados('export function L({ children }: P) { return <main><div className="uppercase">{children}</div></main> }'), [
    'x.tsx: uppercase em <div> (em volta de {children})',
  ])
  const css = '.caixa-x { text-transform: uppercase }\ndl.grid dd { text-transform: lowercase }\n.outra { color: red; text-transform: none }'
  const globais = classesDeCaixa(css)
  assert.deepEqual(globais, ['caixa-x', 'grid'])
  assert.deepEqual(classesDeCaixa('@layer c { /* .nao */ .com-apply { @apply px-2 sm:capitalize; } }'), ['com-apply'])
  // REL-FIX-060 (TEST-RF58-02): @utility, var(), inherit, !important, aninhamento, @layer, @media e o
  // que não é caixa (none, @utility sem caixa, normal-case, cadeia de @apply: limite).
  assert.deepEqual(classesDeCaixa('@utility caixa-alta {\n  text-transform: uppercase;\n}'), ['caixa-alta'])
  assert.deepEqual(classesDeCaixa('@utility caixa-alta {\n  @apply md:uppercase;\n}'), ['caixa-alta'])
  assert.deepEqual(classesDeCaixa('@utility caixa-alta {\n  @apply !lowercase;\n}'), ['caixa-alta'])
  assert.deepEqual(classesDeCaixa('@utility caixa-alta {\n  text-transform: var(--c, uppercase);\n}'), ['caixa-alta'])
  assert.deepEqual(classesDeCaixa(':root { --caixa: uppercase }\n.divide-y td { text-transform: var(--caixa) }'), ['divide-y'])
  assert.deepEqual(classesDeCaixa('.a { text-transform: inherit }\n.b { text-transform: uppercase !important }'), ['a', 'b'])
  assert.deepEqual(classesDeCaixa('.divide-y {\n  & td {\n    text-transform: uppercase;\n  }\n}'), ['divide-y'])
  assert.deepEqual(classesDeCaixa('@layer utilities { @media (min-width: 40rem) { .l { text-transform: lowercase } } }'), ['l'])
  assert.deepEqual(classesDeCaixa('.l { text-transform: uppercase }'), ['l'])
  assert.deepEqual(classesDeCaixa('.n { text-transform: none }\n.m { text-transform: none !important }\n.t { tab-size: 4 }'), [])
  assert.deepEqual(classesDeCaixa('@utility tabulado { tab-size: 4 }\n.x { @apply px-2 normal-case; }'), [])
  assert.deepEqual(classesDeCaixa('.a { text-transform: uppercase }\n.selo { @apply a; }'), ['a'])
  // REL-FIX-060 (TEST-RF60-01): `@apply` de propriedade arbitrária, solto e em `@utility` (Q14, Q14b).
  assert.deepEqual(classesDeCaixa('.divide-y td { @apply [text-transform:uppercase]; }'), ['divide-y'])
  assert.deepEqual(classesDeCaixa('@utility caixa-alta {\n  @apply px-2 md:[text-transform:lowercase];\n}'), ['caixa-alta'])
  assert.deepEqual(classesDeCaixa('.n { @apply [text-transform:none]; }'), [])
  // REL-FIX-060 (TEST-RF60-02): classe com escape no seletor (Q9), como `.dark\:text-gradient-gold`.
  const comEscape = classesDeCaixa('.dark .dark\\:caixa-x { text-transform: uppercase }\n.dark\\:sem { color: red }')
  assert.deepEqual(comEscape, ['dark', 'dark:caixa-x'])
  assert.deepEqual(tokensDeCaixa('px-5 dark:caixa-x !dark:caixa-x dark:sem', ['dark:caixa-x']), ['dark:caixa-x', '!dark:caixa-x'])
  assert.deepEqual(achados('const a = <td className="px-5 dark:caixa-x">{statusLabel(s)}</td>', comEscape), [
    'x.tsx: dark:caixa-x em <td> (em volta de statusLabel(s))',
  ])
  assert.deepEqual(achados('const a = <dl className="grid gap-4"><dd>{especieLabel(p.especie)}</dd></dl>', globais), [
    'x.tsx: grid em <dl> (em volta de especieLabel(p.especie))',
  ])
  assert.deepEqual(achados('const a = <td className="px-5 caixa-x">{statusLabel(s)}</td>', globais), [
    'x.tsx: caixa-x em <td> (em volta de statusLabel(s))',
  ])
  assert.ok(CLASSES_GLOBAIS_DE_CAIXA.includes('badge-clinical'), 'a leitura de src/app/globals.css n\u00e3o achou .badge-clinical')
})

test('AC7: nenhum ancestral da esp\u00e9cie, do selo nem de {children} do /lab transforma a caixa (REL-FIX-058, AC1)', () => {
  const porArquivo = labFiles.map((rel) => caixaEmVolta(rel, arvoreDe(rel)))
  const chamadas = porArquivo.reduce((total, arquivo) => total + arquivo.chamadas, 0)
  const arquivosComChamada = porArquivo.filter((arquivo) => arquivo.chamadas > 0).length
  const filhos = porArquivo.reduce((total, arquivo) => total + arquivo.filhos, 0)
  assert.ok(chamadas >= 11 && arquivosComChamada >= 6, `varredura de especieLabel/statusLabel vazia ou quebrada (${chamadas} em ${arquivosComChamada})`)
  assert.ok(filhos >= 2, `varredura de {children} do /lab vazia ou quebrada (${filhos})`)
  assert.deepEqual(porArquivo.flatMap((arquivo) => arquivo.achados), [], 'classe de caixa em volta da esp\u00e9cie ou do selo')
})

test('REL-FIX-060 AC3: o CSS global lido tem globals.css e tudo que o layout raiz e o do /lab importam', () => {
  assert.ok(CSS_GLOBAIS.includes('src/app/globals.css'), 'globals.css fora da lista de CSS globais')
  const doLayoutRaiz = cssImportado('src/app/layout.tsx', arvoreDe('src/app/layout.tsx'))
  assert.ok(doLayoutRaiz.includes('src/app/globals.css'), 'layout raiz deixou de importar globals.css')
  for (const rel of CSS_GLOBAIS) assert.ok(existsSync(resolve(webRoot, rel)), `${rel}: CSS global n\u00e3o encontrado`)
})

test('AC7: nenhum CSS do /lab, nem importado por ele, transforma a caixa (REL-FIX-058, AC3)', () => {
  assert.match('.m {\n  text-transform: lowercase;\n}', CSS_QUE_TRANSFORMA, 'autoteste: text-transform')
  assert.match('.m {\n  @apply px-2 lowercase;\n}', CSS_QUE_TRANSFORMA, 'autoteste: @apply')
  assert.doesNotMatch('.m { color: red; font-weight: 700 }', CSS_QUE_TRANSFORMA, 'autoteste: CSS sem caixa')
  const exemplo = "import a from './lista.module.css'\nimport b from '@/components/ui/m.module.scss?x'\nimport c from './x'"
  assert.deepEqual(cssVigiado([['src/app/lab/pacientes/page.tsx', arvore('src/app/lab/pacientes/page.tsx', exemplo)]], ['src/app/lab/a.css']), [
    'src/app/lab/a.css',
    'src/app/lab/pacientes/lista.module.css',
    'src/components/ui/m.module.scss',
  ])
  const doLab = ['src/app/lab', 'src/components/lab'].flatMap((dir) => walkCss(resolve(webRoot, dir)))
  const conjunto = cssVigiado(labFiles.map((rel) => [rel, arvoreDe(rel)] as const), doLab)
  assert.ok(!conjunto.includes('src/app/globals.css'), 'globals.css importado por tela do /lab: revise o guardrail')
  for (const rel of conjunto) {
    assert.ok(existsSync(resolve(webRoot, rel)), `${rel}: CSS importado n\u00e3o encontrado`)
    assert.doesNotMatch(read(rel), CSS_QUE_TRANSFORMA, `${rel}: transforma a caixa`)
  }
})

// ---------------------------------------------------------------------------
// AC8: rótulos de espécie como texto só no módulo (TEST-LF14-02)
// ---------------------------------------------------------------------------

const ENTIDADES: Readonly<Record<string, string>> = {
  iacute: '\u00ed',
  eacute: '\u00e9',
  atilde: '\u00e3',
  Iacute: '\u00cd',
  Eacute: '\u00c9',
  Atilde: '\u00c3',
}

function decodificar(texto: string): string {
  return texto
    .replace(/\\u\{([0-9a-fA-F]+)\}/g, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/\\x([0-9a-fA-F]{2})/g, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&#[xX]([0-9a-fA-F]+);/g, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(Number(dec)))
    .replace(/&([a-zA-Z]+);/g, (entidade, nome: string) => ENTIDADES[nome] ?? entidade)
    .normalize('NFC')
}

// REL-FIX-054 (AC6 a): "Canino (Cão)" e "Felino (Gato)" saíram do módulo. "Cão" e "Gato" não entram
// na varredura "só no módulo" (existem em arquivos legítimos, como as calculadoras): ficam fixados no
// módulo por ROTULOS_DO_MODULO e, fora dele, pelo teste do texto antigo no /lab (AC3).
const ROTULOS = [
  'Equino (Cavalo)',
  'Bovino (Boi/Vaca)',
  'Su\u00edno (Porco)',
  'Su\u00edno',
  'R\u00e9ptil',
]
const ROTULOS_DO_MODULO = [...ROTULOS, 'C\u00e3o', 'Gato']
// REL-FIX-054 (AC6 b): sem os mapas de emoji do Lab Free, "Réptil" só sobra no cadastro, como valor salvo.
const EXCECAO_LAB_FREE = ['src/components/ferramentas/lab-free/FreePatientForm.tsx']

test('AC8: a decodifica\u00e7\u00e3o acha r\u00f3tulo escrito em escape, entidade HTML ou forma decomposta', () => {
  assert.equal(decodificar('Su\\u00edno'), 'Su\u00edno')
  assert.equal(decodificar('Su\\u{ED}no'), 'Su\u00edno')
  assert.equal(decodificar('Su\\xedno'), 'Su\u00edno')
  assert.equal(decodificar('Su&iacute;no'), 'Su\u00edno')
  assert.equal(decodificar('Su&#237;no'), 'Su\u00edno')
  assert.equal(decodificar('Su&#xED;no'), 'Su\u00edno')
  assert.equal(decodificar('Sui\\u0301no'), 'Su\u00edno')
  assert.equal(decodificar('R&eacute;ptil'), 'R\u00e9ptil')
  assert.equal(decodificar('C&atilde;o'), 'C\u00e3o')
  assert.equal(decodificar('Su\u0069\u0301no'), 'Su\u00edno')
})

test('AC8: o m\u00f3dulo tem os r\u00f3tulos; a exce\u00e7\u00e3o nomeada do Lab Free ainda existe', () => {
  const modulo = decodificar(read(MODULO))
  for (const rotulo of ROTULOS_DO_MODULO) assert.ok(modulo.includes(rotulo), `${rotulo} fora do m\u00f3dulo`)
  for (const rel of EXCECAO_LAB_FREE) {
    assert.ok(srcFiles.includes(rel), `${rel} fora da varredura`)
    assert.ok(
      decodificar(read(rel)).includes('R\u00e9ptil'),
      `a exce\u00e7\u00e3o nomeada deixou de existir em ${rel}: revise o guardrail`,
    )
  }
})

test('AC8: os r\u00f3tulos de esp\u00e9cie s\u00f3 existem como texto no m\u00f3dulo (exce\u00e7\u00e3o: "R\u00e9ptil" no Lab Free)', () => {
  const fora = srcFiles
    .filter((rel) => rel !== MODULO)
    .flatMap((rel) => {
      const texto = decodificar(read(rel))
      return ROTULOS.filter((rotulo) => texto.includes(rotulo))
        .filter((rotulo) => !(EXCECAO_LAB_FREE.includes(rel) && rotulo === 'R\u00e9ptil'))
        .map((rotulo) => `${rel}: ${rotulo}`)
    })
  assert.deepEqual(fora, [], 'r\u00f3tulo de esp\u00e9cie fora de src/lib/lab/especie-paciente.ts')
})

test('REL-FIX-054 AC3: "Canino" e "Felino" n\u00e3o existem como texto no /lab nem no m\u00f3dulo', () => {
  assert.equal(decodificar('C&#97;nino F\\u0065lino'), 'Canino Felino', 'autoteste: escape e entidade')
  const comTextoAntigo = [...labFiles, MODULO].filter((rel) => /Canino|Felino/.test(decodificar(read(rel))))
  assert.deepEqual(comTextoAntigo, [], '"Canino"/"Felino" de volta como texto (o valor gravado \u00e9 em min\u00fascula)')
})

test('AC8: ESPECIE_PACIENTE_ROTULOS e ESPECIES_PACIENTE s\u00f3 s\u00e3o declarados no m\u00f3dulo', () => {
  const declara = /\b(?:const|let|var|function)\s+(?:ESPECIE_PACIENTE_ROTULOS|ESPECIES_PACIENTE|especieLabel)\b/
  assert.match(read(MODULO), declara)
  assert.deepEqual(srcFiles.filter((rel) => rel !== MODULO && declara.test(read(rel))), [])
})

// ---------------------------------------------------------------------------
// AC9 da REL-FIX-050 (o que sobra) e AC4 da REL-FIX-054: as fichas não têm avatar de espécie
// ---------------------------------------------------------------------------

test('REL-FIX-054 AC4: no cart\u00e3o do pet da ficha do tutor o nome vem primeiro, sem avatar de esp\u00e9cie', () => {
  const fonte = read(FICHA_TUTOR)
  assert.equal(ocorrencias(collapse(fonte), '<div className="flex items-start gap-3 mb-4"> <div className="flex-1 min-w-0"> <Link'), 1)
  assert.doesNotMatch(fonte, /className="text-2xl"/)
  assert.doesNotMatch(fonte, /role="img"/)
  assert.equal(ocorrencias(fonte, 'ESPECIE_EMOJI'), 0)
})

test('REL-FIX-054 AC4: no cabe\u00e7alho da ficha do paciente o nome vem primeiro, sem avatar (nem s\u00f3 a cor)', () => {
  const fonte = read(FICHA_PACIENTE)
  assert.equal(
    ocorrencias(
      collapse(fonte),
      '<div className="flex items-start gap-4"> <div className="flex-1 min-w-0"> <div className="flex items-center gap-3 flex-wrap"> <h1',
    ),
    1,
  )
  assert.doesNotMatch(fonte, /h-14 w-14/)
  assert.doesNotMatch(fonte, /role="img"/)
  assert.equal(ocorrencias(fonte, 'ESPECIE_EMOJI'), 0)
})

test('AC9: nenhum aria-label com a esp\u00e9cie em web/src', () => {
  const comRotulo = srcFiles.filter((rel) => /aria-label=\{\s*(?:especieLabel\()?\s*pet\.especie\b/.test(read(rel)))
  assert.deepEqual(comRotulo, [])
})

// ---------------------------------------------------------------------------
// AC10: o que fica de fora não muda (valor cru gravado); a exportação escreve o rótulo (REL-FIX-062)
// ---------------------------------------------------------------------------

test('AC10: results-local e exames-manuais gravam o valor cru; a exporta\u00e7\u00e3o escreve o r\u00f3tulo (REL-FIX-062)', () => {
  assert.equal(ocorrencias(read(RESULTS_LOCAL), 'species: pet.especie,'), 1)
  assert.equal(ocorrencias(read(EXAMES_MANUAIS), 'species: pet.especie,'), 1)
  assert.equal(ocorrencias(read(EXPORTACAO), 'especie: pet.especie,'), 0)
  assert.equal(ocorrencias(read(EXPORTACAO), 'especie: especieLabel(pet.especie),'), 1)
  assert.equal(ocorrencias(read(EXPORTACAO), 'especieLabel('), 1)
})

// REL-FIX-062 (C1 do `@po`): o único uso permitido na exportação, descontado do texto lido antes da
// varredura "fora de escopo". Cada trecho tem de aparecer exatamente uma vez; o resto do arquivo
// segue proibido de citar o módulo (um segundo import, o mapa, a lista ou outra chamada sobram).
const PERMITIDO_NA_EXPORTACAO = [
  "import { especieLabel } from '@/lib/lab/especie-paciente'\n",
  'especie: especieLabel(pet.especie),',
] as const
const CITA_O_MODULO = /especie-paciente|especieLabel|ESPECIE_PACIENTE_ROTULOS|ESPECIES_PACIENTE/

function descontarPermitido(fonte: string, trechos: ReadonlyArray<string>): string {
  let resto = fonte
  for (const trecho of trechos) {
    assert.equal(ocorrencias(resto, trecho), 1, `trecho permitido deve aparecer uma vez: ${trecho}`)
    resto = resto.replace(trecho, '')
  }
  return resto
}

test('REL-FIX-062 AC7: autoteste do desconto do uso permitido na exporta\u00e7\u00e3o (fonte de exemplo)', () => {
  const IMPORT = PERMITIDO_NA_EXPORTACAO[0]
  const USO = `        ${PERMITIDO_NA_EXPORTACAO[1]}\n`
  const base = `import { a } from '@/lib/x'\n${IMPORT}const item = {\n${USO}}\n`
  assert.equal(CITA_O_MODULO.test(descontarPermitido(base, PERMITIDO_NA_EXPORTACAO)), false, 'o uso permitido some')
  const sobram: ReadonlyArray<readonly [string, string]> = [
    ['segundo import do mapa', `${base}import { ESPECIE_PACIENTE_ROTULOS } from '@/lib/lab/especie-paciente'\n`],
    ['segundo import da lista', `${base}import { ESPECIES_PACIENTE } from "@/lib/lab/especie-paciente"\n`],
    ['outra chamada', `${base}const nome = especieLabel(pet.especie)\n`],
    ['import com mais nomes', base.replace(IMPORT, "import { especieLabel, ESPECIES_PACIENTE } from '@/lib/lab/especie-paciente'\n")],
  ]
  // Reprova quando sobra menção ao módulo depois do desconto ou quando um trecho permitido falta ou
  // se repete (o desconto lança).
  const reprova = (fonte: string) => {
    try {
      return CITA_O_MODULO.test(descontarPermitido(fonte, PERMITIDO_NA_EXPORTACAO))
    } catch {
      return true
    }
  }
  for (const [caso, fonte] of sobram) assert.equal(reprova(fonte), true, caso)
  assert.equal(reprova(base), false, 'o uso permitido sozinho passa')
  assert.throws(() => descontarPermitido(`${base}${USO}`, PERMITIDO_NA_EXPORTACAO), /uma vez/, 'uso repetido reprova')
  assert.throws(() => descontarPermitido(base.replace(IMPORT, ''), PERMITIDO_NA_EXPORTACAO), /uma vez/, 'import ausente reprova')
})

test('AC10: rotas, exporta\u00e7\u00e3o (fora o uso da REL-FIX-062), refer\u00eancia e leitura local n\u00e3o usam o r\u00f3tulo', () => {
  const foraDeEscopo = srcFiles.filter(
    (rel) =>
      rel.startsWith('src/app/api/') ||
      rel.startsWith('src/lib/lab/export-') ||
      rel.startsWith('src/lib/lab/local-extraction/') ||
      rel === 'src/lib/lab/reference-values.ts' ||
      rel.startsWith('src/components/ferramentas/'),
  )
  assert.ok(foraDeEscopo.length > 20, 'varredura fora de escopo vazia ou quebrada')
  assert.ok(foraDeEscopo.includes(EXPORTACAO), 'a exporta\u00e7\u00e3o segue na varredura (REL-FIX-062, C1)')
  const texto = (rel: string) => (rel === EXPORTACAO ? descontarPermitido(read(rel), PERMITIDO_NA_EXPORTACAO) : read(rel))
  const usam = foraDeEscopo.filter((rel) => CITA_O_MODULO.test(texto(rel)))
  assert.deepEqual(usam, [])
})

// ---------------------------------------------------------------------------
// REL-FIX-054 (B-110), AC5: nenhum emoji de espécie no /lab nem na planilha pública (D11, D12)
// ---------------------------------------------------------------------------

// Animais: bloco U+1F400 a U+1F43F (tem U+1F408, U+1F415, U+1F429, U+1F431, U+1F436 e U+1F43E),
// U+1F98E (lagarto) e U+1F9AE (cão-guia). Escrito por escape; a sequência U+1F408 U+200D U+2B1B cai
// por conter U+1F408. Lido depois de decodificar (literal, \u{...}, surrogates, entidades).
const EMOJI_DE_ESPECIE = /[\u{1F400}-\u{1F43F}\u{1F98E}\u{1F9AE}]/u
const DASHBOARD_LAB_FREE = 'src/components/ferramentas/lab-free/FreeDashboard.tsx'
const LISTA_LAB_FREE = 'src/components/ferramentas/lab-free/FreePatientList.tsx'
const PDF_LAB_FREE = 'src/lib/lab-free/pdf-export.ts'
const ROTULO_LAB_FREE = 'src/lib/lab-free/species-label.ts'
const ESCOPO_SEM_EMOJI = srcFiles.filter(
  (rel) =>
    rel.startsWith('src/app/lab/') ||
    rel.startsWith('src/components/lab/') ||
    rel.startsWith('src/components/ferramentas/lab-free/') ||
    rel.startsWith('src/lib/lab-free/') ||
    rel === MODULO,
)

test('REL-FIX-054 AC5: autoteste do detector (acha emoji de esp\u00e9cie em qualquer escrita; n\u00e3o acha o resto)', () => {
  const acha = [
    String.fromCodePoint(0x1f415),
    String.fromCodePoint(0x1f408),
    String.fromCodePoint(0x1f436),
    String.fromCodePoint(0x1f431),
    String.fromCodePoint(0x1f408, 0x200d, 0x2b1b),
    String.fromCodePoint(0x1f415, 0x200d, 0x1f9ba),
    String.fromCodePoint(0x1f43e),
    String.fromCodePoint(0x1f98e),
    String.fromCodePoint(0x1f9ae),
    "'\\u{1F415}'",
    "'\\u{1f408}\\u200D\\u2B1B'",
    "'\\uD83D\\uDC36'",
    '&#x1F431;',
    '&#128021;',
  ]
  for (const amostra of acha) assert.match(decodificar(amostra), EMOJI_DE_ESPECIE, JSON.stringify(amostra))
  const naoAcha = [
    'C\u00e3o',
    'Gato',
    String.fromCodePoint(0x1f44b),
    String.fromCodePoint(0x1f9ea),
    String.fromCodePoint(0x26a0, 0xfe0f),
  ]
  for (const amostra of naoAcha) assert.doesNotMatch(decodificar(amostra), EMOJI_DE_ESPECIE, JSON.stringify(amostra))
})

test('REL-FIX-054 AC5: nenhum emoji de esp\u00e9cie no /lab, no Lab Free nem no m\u00f3dulo', () => {
  assert.ok(ESCOPO_SEM_EMOJI.length > 30, 'varredura do escopo vazia ou quebrada')
  for (const rel of [LISTA, FICHA_TUTOR, FICHA_PACIENTE, LAUDOS, MODULO, ...EXCECAO_LAB_FREE, DASHBOARD_LAB_FREE, LISTA_LAB_FREE, PDF_LAB_FREE]) {
    assert.ok(ESCOPO_SEM_EMOJI.includes(rel), `${rel} fora da varredura`)
  }
  const comEmoji = ESCOPO_SEM_EMOJI.filter((rel) => EMOJI_DE_ESPECIE.test(decodificar(read(rel))))
  assert.deepEqual(comEmoji, [], 'emoji de esp\u00e9cie de volta (D11)')
})

test('REL-FIX-054 AC5: nenhum arquivo de web/src declara ou usa mapa ou fun\u00e7\u00e3o de emoji de esp\u00e9cie', () => {
  const comMapa = srcFiles.filter((rel) => /\b(?:ESPECIE_EMOJI|SPECIES_EMOJI|ESPECIE_PACIENTE_EMOJI|especieEmoji)\b/.test(read(rel)))
  assert.deepEqual(comMapa, [])
})

// ---------------------------------------------------------------------------
// REL-FIX-054 (B-110), AC9: sem caractere astral nem marca invisível literal nos arquivos do tema
// ---------------------------------------------------------------------------

test('REL-FIX-054 AC9: m\u00f3dulo, r\u00f3tulo do Lab Free e telas do Lab Free sem marca invis\u00edvel literal', () => {
  const ASTRAL_OU_INVISIVEL = /[\u{10000}-\u{10FFFF}\u200B-\u200F\u2060\u2B1B\uFE00-\uFE0F\uFEFF]/u
  const INVISIVEL = /[\u200B-\u200F\u2060\uFE00-\uFE0F\uFEFF]/u
  assert.match(String.fromCodePoint(0x1f415), ASTRAL_OU_INVISIVEL, 'autoteste')
  assert.match('\u200D', INVISIVEL, 'autoteste')
  for (const rel of [MODULO, ROTULO_LAB_FREE]) {
    assert.ok(srcFiles.includes(rel), `${rel} fora da varredura`)
    assert.doesNotMatch(read(rel), ASTRAL_OU_INVISIVEL, rel)
  }
  for (const rel of [DASHBOARD_LAB_FREE, ...EXCECAO_LAB_FREE, LISTA_LAB_FREE]) {
    assert.doesNotMatch(read(rel), INVISIVEL, rel)
  }
})
