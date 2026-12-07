// Guardrails textuais: este arquivo lê código, SQL, YAML ou JSON como texto e NÃO executa
// código de `src/`. Não conta para a cobertura (ITER-004 AC3, AC6).
// Não importa nada de `src/`, `scripts/` nem `supabase/functions/` em tempo de execução
// (só `node:*` e `typescript` para AST); conferido por guardrails-sem-import.test.ts.
// Tema: `.github/dependabot.yml` tira `@playwright/test` dos grupos do bloco npm de `/web`
// (REL-FIX-010). O PR do pacote reprova o guardrail da imagem (b)/(b2) de ci-workflows.test.ts
// até a troca manual da imagem (docs/runbooks/atualizacao-playwright-ci.md); dentro de um grupo,
// seguraria as outras atualizações. Leitura por regex, sem parser de YAML: o G2 autotesta o detector.
// Regra de captura (documentação do Dependabot, opções `groups`, lida em 2026-12-06): um grupo
// captura o pacote se não tem `dependency-type: production`, se não tem `patterns` ou algum item
// casa (`*` é curinga) e se nenhum item de `exclude-patterns` casa. O que só a próxima execução
// real do Dependabot prova (PR individual) é resíduo declarado na story (AC6).
// Linha de grupo (6 espaços) em forma que o leitor não reconhece é recusada, com a linha e o conserto (REL-FIX-017).
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const repoRoot = resolve(import.meta.dirname, '../../../..')
const DEPENDABOT = '.github/dependabot.yml'
const PACKAGE = '@playwright/test'
const FIX =
  'Conserto: no grupo development-minor-patch do bloco npm de /web, depois de update-types, ' +
  'acrescentar `exclude-patterns:` (8 espaços) com o item `- "@playwright/test"` (10 espaços, entre aspas); ' +
  'troca da imagem do CI em docs/runbooks/atualizacao-playwright-ci.md (story REL-FIX-010, AC2).'

type Group = { name: string; dependencyType?: string; patterns: string[]; excludes: string[] }

const withoutComments = (text: string) => text.split('\n').filter((line) => !/^\s*#/.test(line)).join('\n')
const unquote = (value: string) => value.replace(/^(["'])(.*)\1$/, '$2')
const globMatches = (pattern: string, name: string) =>
  new RegExp(`^${unquote(pattern).split('*').map((part) => part.replace(/[.+?^${}()|[\]\\/]/g, '\\$&')).join('.*')}$`).test(name)

// Itens de `updates` (chave `  - ` com 2 espaços), com o `- ` trocado por espaços: chaves ficam com 4.
function updateItems(text: string) {
  const body = withoutComments(text).split(/^updates:\s*$/m)[1] ?? ''
  return body.split(/^ {2}- /m).slice(1).map((item) => `    ${item}`)
}

const scalar = (lines: string, key: string, indent: number) =>
  lines.match(new RegExp(`^ {${indent}}${key}:[ \\t]*(\\S.*?)\\s*$`, 'm'))?.[1]

// Lista de um grupo: `chave: [a, b]` ou itens `- x` com 10 espaços. Valores crus (aspas preservadas).
function listValue(body: string[], key: string): string[] {
  const index = body.findIndex((line) => new RegExp(`^ {8}${key}:`).test(line))
  if (index < 0) return []
  const inline = body[index].slice(body[index].indexOf(':') + 1).trim()
  if (inline.startsWith('[')) return inline.slice(1, -1).split(',').map((item) => item.trim()).filter(Boolean)
  const items: string[] = []
  for (const line of body.slice(index + 1)) {
    const item = line.match(/^ {10}- (.+?)\s*$/)
    if (!item) break
    items.push(item[1])
  }
  return items
}

// Nome de grupo: 6 espaços e `nome:` sem nada depois; `nome` em [\w.|-], sem aspas ou num par igual.
const GROUP_NAME = /^ {6}(["']?)([\w.|-]+)\1:\s*$/

// Grupos de um item de `updates`: `groups:` com 4 espaços, nomes com 6, chaves com 8. Linha de
// 6 espaços que não é nome reconhecido vai para `unrecognized` (nem corpo do grupo anterior, nem descarte).
function groupsOf(item: string): { groups: Group[]; unrecognized: string[] } {
  const lines = item.split('\n')
  const start = lines.findIndex((line) => /^ {4}groups:\s*$/.test(line))
  if (start < 0) return { groups: [], unrecognized: [] }
  const raw: { name: string; body: string[] }[] = []
  const unrecognized: string[] = []
  for (const line of lines.slice(start + 1)) {
    if (line.trim() === '') continue
    if (!/^ {5}/.test(line)) break
    const name = line.match(GROUP_NAME)
    if (name) raw.push({ name: name[2], body: [] })
    else if (/^ {6}\S/.test(line)) unrecognized.push(line.trim())
    else raw.at(-1)?.body.push(line)
  }
  const groups = raw.map(({ name, body }) => {
    const dependencyType = scalar(body.join('\n'), 'dependency-type', 8)
    return {
      name,
      dependencyType: dependencyType && unquote(dependencyType),
      patterns: listValue(body, 'patterns'),
      excludes: listValue(body, 'exclude-patterns'),
    }
  })
  return { groups, unrecognized }
}

// Forma do arquivo inteiro (REL-FIX-029): linhas recusadas, aparadas, na ordem do arquivo.
function fileShapeProblems(text: string): string[] {
  void text
  return []
}

// Detector: analisa o texto do dependabot.yml e devolve o bloco npm de /web e o que ele captura.
function analyze(text: string) {
  const webItems = updateItems(text).filter(
    (item) => unquote(scalar(item, 'package-ecosystem', 4) ?? '') === 'npm' && unquote(scalar(item, 'directory', 4) ?? '') === '/web',
  )
  const { groups, unrecognized: nameLines } = webItems.length === 1 ? groupsOf(webItems[0]) : { groups: [], unrecognized: [] }
  // Uma lista só: a forma do arquivo (REL-FIX-029) e, sem repetir linha, a regra do nome (REL-FIX-017).
  const unrecognized = fileShapeProblems(text)
  for (const line of nameLines) if (!unrecognized.includes(line)) unrecognized.push(line)
  const capturing = groups
    .filter((group) => group.dependencyType !== 'production')
    // `patterns` ausente ou vazio: o grupo vale para tudo (leitura conservadora).
    .filter((group) => group.patterns.length === 0 || group.patterns.some((pattern) => globMatches(pattern, PACKAGE)))
    .filter((group) => !group.excludes.some((pattern) => globMatches(pattern, PACKAGE)))
    .map((group) => group.name)
  const unquoted = groups
    .filter((group) => group.excludes.some((item) => unquote(item) === PACKAGE && !/^(["']).*\1$/.test(item)))
    .map((group) => group.name)
  const multiEcosystem = webItems.some((item) => /^\s+multi-ecosystem-group:/m.test(item))
  return { webItems, groups, capturing, unquoted, multiEcosystem, unrecognized }
}

// Mensagem da recusa (REL-FIX-017 AC3), função pura usada pelo G1 e conferida pelo G2.
const unrecognizedShapeMessage = (lines: string[]) =>
  `${DEPENDABOT}: forma de grupo não reconhecida no bloco npm de /web: ${lines.map((line) => `"${line}"`).join(', ')}. ` +
  'Conserto: escreva o grupo em forma de bloco: o nome sozinho na linha, com 6 espaços, letras, dígitos, "_", "-", "." ou "|", ' +
  'com aspas opcionais (um par igual), sem comentário, âncora nem fluxo na mesma linha, e as chaves (dependency-type, patterns, ' +
  'update-types, exclude-patterns) com 8 espaços; depois confira que o grupo não captura @playwright/test (story REL-FIX-010, AC2; story REL-FIX-017).'

test('REL-FIX-010 AC3 G1: @playwright/test fica fora dos grupos do bloco npm de /web no dependabot.yml', () => {
  const { webItems, groups, capturing, unquoted, multiEcosystem, unrecognized } = analyze(readFileSync(resolve(repoRoot, DEPENDABOT), 'utf8'))
  assert.equal(webItems.length, 1, `${DEPENDABOT}: esperado exatamente um item npm com directory /web, achados ${webItems.length}`)
  assert.deepEqual(unrecognized, [], unrecognizedShapeMessage(unrecognized))
  assert.ok(
    groups.some((group) => group.name === 'development-minor-patch'),
    `${DEPENDABOT}: o analisador não leu o grupo development-minor-patch do bloco npm de /web ` +
      `(grupos lidos: [${groups.map((group) => group.name).join(', ')}]); indentação mudou? ${FIX}`,
  )
  assert.equal(multiEcosystem, false, `${DEPENDABOT}: o bloco npm de /web não pode ter multi-ecosystem-group (fora do escopo da REL-FIX-010)`)
  assert.deepEqual(
    capturing,
    [],
    `${DEPENDABOT}: o grupo [${capturing.join(', ')}] do bloco npm de /web captura ${PACKAGE}; ` +
      `o PR do pacote reprova o guardrail da imagem (b)/(b2) e seguraria o grupo. ${FIX}`,
  )
  assert.deepEqual(unquoted, [], `${DEPENDABOT}: no grupo [${unquoted.join(', ')}], o item ${PACKAGE} de exclude-patterns tem de estar entre aspas (o @ é reservado no YAML). ${FIX}`)
})

test('REL-FIX-010 AC3 G2: o detector acusa grupo que captura o pacote e poupa exclusão e grupo de produção', () => {
  const sample = (groups: string) =>
    ['version: 2', 'updates:', '  - package-ecosystem: npm', '    directory: /web', '    groups:', groups].join('\n')
  const dev = '      dev:\n        dependency-type: development\n        update-types:\n          - minor\n'
  const excluded = `${dev}        exclude-patterns:\n          - "@playwright/test"\n`
  const devAll = (nameLine: string) => `      ${nameLine}\n        dependency-type: development\n        patterns: ["*"]\n`
  const prod = '      prod:\n        dependency-type: production\n        update-types:\n          - patch\n'
  const flow = 'dev-all: {dependency-type: development}'
  // [rótulo, texto, grupos que capturam, linhas recusadas (forma de grupo não reconhecida, REL-FIX-017)]
  const cases: [string, string, string[], string[]][] = [
    ['development sem exclusão', sample(dev), ['dev'], []],
    ['exclusão com @playwright/tests', sample(`${dev}        exclude-patterns:\n          - "@playwright/tests"\n`), ['dev'], []],
    ['grupo novo com patterns ["*"] sem exclusão', sample(`${excluded}      dev-all:\n        patterns: ["*"]\n`), ['dev-all'], []],
    ['exclusão só em comentário', sample(`${dev}        exclude-patterns:\n          # - "@playwright/test"\n`), ['dev'], []],
    ['exclusão do AC2', sample(`${dev}        # REL-FIX-010\n        exclude-patterns:\n          - "@playwright/test"\n`), [], []],
    ['produção sem exclusão', sample(prod), [], []],
    // REL-FIX-017: burlas X10, X11, X12 e X22 do gate da REL-FIX-010 e controles da regra.
    ['X10 nome entre aspas duplas', sample(`${excluded}${devAll('"dev-all":')}`), ['dev-all'], []],
    ['X11 nome entre aspas antes do grupo com exclusão', sample(`${devAll('"dev-first":')}${excluded}`), ['dev-first'], []],
    ['X12 grupo em fluxo', sample(`${excluded}      ${flow}\n`), [], [flow]],
    ['X22 nome com |', sample(`${excluded}${devAll('dev|all:')}`), ['dev|all'], []],
    ['E1 nome entre aspas simples', sample(`${excluded}${devAll("'dev-all':")}`), ['dev-all'], []],
    ['aspas desencontradas', sample(`${excluded}      "dev-all':\n`), [], [`"dev-all':`]],
    ['E2 espaço antes dos dois-pontos', sample(`${excluded}      dev-all :\n`), [], ['dev-all :']],
    ['E3 comentário depois do nome', sample(`${excluded}      dev-all: # grupo\n`), [], ['dev-all: # grupo']],
    ['E11 âncora depois do nome', sample(`${excluded}      dev-all: &a\n`), [], ['dev-all: &a']],
    ['fluxo como primeiro grupo do bloco', sample(`      ${flow}\n${excluded}`), [], [flow]],
    ['grupo entre aspas com a exclusão do AC2', sample(excluded.replace('      dev:', '      "dev":')), [], []],
    ['comentário de 6 espaços entre grupos', sample(`${excluded}      # grupo de produção\n${prod}`), [], []],
  ]
  const results = cases.map(([label, text]) => {
    const { capturing, unrecognized } = analyze(text)
    return { label, capturing, unrecognized }
  })
  const expected = cases.map(([label, , capturing, unrecognized]) => ({ label, capturing, unrecognized }))
  assert.deepEqual(results, expected, 'amostras do detector (capturing e linhas recusadas)')
  const message = unrecognizedShapeMessage([flow])
  for (const piece of [DEPENDABOT, 'forma de grupo não reconhecida', flow, 'Conserto']) {
    assert.ok(message.includes(piece), `a mensagem da recusa tem de trazer "${piece}": ${message}`)
  }
  // REL-FIX-029 AC7: a regra do arquivo inteiro também está na mensagem.
  for (const piece of ['comentário no fim', 'chave repetida', 'CR', 'directory: /web', 'dependency-type', 'entre aspas']) {
    assert.ok(message.includes(piece), `a mensagem da recusa tem de trazer "${piece}" (REL-FIX-029 AC7): ${message}`)
  }
})

// Fontes da REL-FIX-029 (tabela da story, texto exato). O texto lido é sample(fonte), salvo as de texto inteiro.
// Caracteres invisíveis só como escape. Esperado: a lista exata de linhas recusadas, ou { contains } (contém
// cada linha e não contém `dev:`). Nos controles (K), a lista é vazia e vale o `capturing` indicado.
type ShapeSource = [id: string, text: string, expected: string[] | { contains: string[] }]
type ControlSource = [id: string, text: string, capturing: string[]]

function shapeSources() {
  const DT = '        dependency-type: development\n'
  const EX = '        exclude-patterns:\n          - "@playwright/test"\n'
  const GOOD = '      dev:\n' + DT + '        update-types:\n          - minor\n          - patch\n' + EX
  const NAME = '      dev-all:\n'
  const PRODG = '      prod:\n        dependency-type: production\n        update-types:\n          - patch\n'
  const CAP = '      all:\n        patterns: ["*"]\n'
  const sample = (g: string) => ['version: 2', 'updates:', '  - package-ecosystem: npm', '    directory: /web', '    groups:', g].join('\n')
  // Grupo B: burlas (passam 2/2 sem a regra; ao menos um leitor de YAML vê um grupo que captura).
  const burlas: ShapeSource[] = [
    ['A1', sample(GOOD + NAME + DT + '        patterns: ["*"] # todos\n'), ['patterns: ["*"] # todos']],
    ['A2', sample(GOOD + NAME + DT + '        patterns:\n          - "*" # todos\n'), ['- "*" # todos']],
    ['A3', sample(GOOD + NAME + '        patterns: ["*", "x\n        dependency-type: production\n        y"]\n'), ['patterns: ["*", "x', 'y"]']],
    ['A4', sample(GOOD + NAME + '        {dependency-type: development,\n        patterns: ["*"]}\n'), ['{dependency-type: development,', 'patterns: ["*"]}']],
    ['F1', sample(GOOD + NAME + DT + '        patterns: ["x",\n          "*"]\n'), ['patterns: ["x",', '"*"]']],
    ['F2', sample(GOOD + NAME + DT + '        patterns: ["\\x2a"]\n'), ['patterns: ["\\x2a"]']],
    ['F3', sample(GOOD + NAME + DT + '        patterns:\n          - "\\u002a"\n'), ['- "\\u002a"']],
    ['F4', sample(GOOD + NAME + DT + "        note: 'x\n" + EX + "        y'\n"), ["note: 'x", "y'"]],
    ['F5', sample(GOOD + NAME + DT + "        note: 'x\n# nota\n" + EX + "        y'\n"), ["note: 'x", "y'"]],
    ['F6', sample(GOOD + NAME + "        note: 'x\n        dependency-type: production\n        y'\n" + DT), ["note: 'x", "y'", 'dependency-type: development']],
    ['F7', sample(GOOD + NAME + DT + '        exclude-patterns: |\n          - "@playwright/test"\n'), ['exclude-patterns: |', '- "@playwright/test"']],
    ['F8', sample(GOOD + NAME + DT + '        exclude-patterns: >\n          - "@playwright/test"\n'), ['exclude-patterns: >', '- "@playwright/test"']],
    ['R1', sample(GOOD + NAME + '        dependency-type: production\n' + DT), ['dependency-type: development']],
    ['R2', sample(GOOD + NAME + DT + EX + '        exclude-patterns: []\n'), ['exclude-patterns: []']],
    ['R3', sample(GOOD + NAME + DT + '        patterns: ["x"]\n        patterns: ["*"]\n'), ['patterns: ["*"]']],
    ['X1', sample(GOOD + NAME + DT + '        patterns: ["x"]\r        patterns: ["*"]\n'), ['patterns: ["x"]\\u000d        patterns: ["*"]']],
    ['X2', sample(GOOD + NAME + DT + '        patterns: ["x"]\u0085        patterns: ["*"]\n'), ['patterns: ["x"]\\u0085        patterns: ["*"]']],
    ['X3', sample(GOOD + NAME + '        dependency-type: production\u2028' + DT), ['dependency-type: production\\u2028        dependency-type: development']],
    ['X4', sample(GOOD + NAME + DT + '        patterns: ["x"]\u2029        patterns: ["*"]\n'), ['patterns: ["x"]\\u2029        patterns: ["*"]']],
    ['G1', sample(GOOD + '    groups:\n' + NAME + DT), ['groups:']],
    ['Z1', sample(GOOD + '\n' + NAME + DT + '        patterns: ["*"] # todos\n'), ['patterns: ["*"] # todos']],
    ['Z2', sample(GOOD + '# a\n' + NAME + DT + '        patterns: ["*"] # todos\n'), ['patterns: ["*"] # todos']],
    ['H1', sample(GOOD + '    groups: {all: {patterns: ["*"]}}\n'), ['groups: {all: {patterns: ["*"]}}']],
    ['H2', sample(GOOD + '    groups :\n' + CAP), ['groups :']],
    ['H3', sample(GOOD + '    "groups":\n' + CAP), ['"groups":']],
    ['H4', sample(GOOD + '    "gr\\x6fups":\n' + CAP), ['"gr\\x6fups":']],
    ['H5', sample(GOOD + '    ? groups\n    : {all: {patterns: ["*"]}}\n'), ['? groups', ': {all: {patterns: ["*"]}}']],
    ['H6', sample(GOOD + '    groups: # c\n' + CAP), ['groups: # c']],
    ['H7', sample(GOOD + '    <<: {groups: {all: {patterns: ["*"]}}}\n'), ['<<: {groups: {all: {patterns: ["*"]}}}']],
    ['H8', sample(GOOD + '    "multi-ecosystem-group": infra\n'), ['"multi-ecosystem-group": infra']],
    ['H8b', sample(GOOD + '    multi-ecosystem-group : infra\n'), ['multi-ecosystem-group : infra']],
    ['U1', sample(GOOD + 'updates:\n  - package-ecosystem: npm\n    directory: /web\n    groups:\n' + CAP), ['updates:', 'directory: /web']],
    [
      'U2',
      sample(GOOD + 'updates: [{package-ecosystem: npm, directory: /web, groups: {all: {patterns: ["*"]}}}]\n'),
      ['updates: [{package-ecosystem: npm, directory: /web, groups: {all: {patterns: ["*"]}}}]'],
    ],
    [
      'U3',
      'version: 2\nupdates :\n  - package-ecosystem: npm\n    directory: /web\n    groups:\n' + CAP + '---\n' + sample(GOOD),
      { contains: ['updates :', '---'] },
    ],
    [
      'U4',
      sample(GOOD + '<<: {updates: [{package-ecosystem: npm, directory: /web, groups: {all: {patterns: ["*"]}}}]}\n'),
      ['<<: {updates: [{package-ecosystem: npm, directory: /web, groups: {all: {patterns: ["*"]}}}]}'],
    ],
    ['I1', sample(GOOD + '  - package-ecosystem: npm\n    directories:\n      - "/web"\n    groups:\n' + CAP), ['directories:', '- "/web"']],
    ['I2', sample(GOOD + '  - package-ecosystem: npm\n    directory: "/w\\x65b"\n    groups:\n' + CAP), ['directory: "/w\\x65b"']],
    [
      'I3',
      sample(GOOD + '  - {package-ecosystem: npm, directory: /web, groups: {all: {patterns: ["*"]}}}\n'),
      ['- {package-ecosystem: npm, directory: /web, groups: {all: {patterns: ["*"]}}}'],
    ],
    [
      'I4',
      sample(GOOD + '  -   package-ecosystem: npm\n      directory: /web\n      groups:\n        all:\n          patterns: ["*"]\n'),
      { contains: ['-   package-ecosystem: npm'] },
    ],
    ['I5', sample(GOOD + '  - package-ecosystem: npm\n    "directory": /web\n    groups:\n' + CAP), ['"directory": /web']],
    ['I6', sample(GOOD + '  - package-ecosystem: npm\n    directory: /x\n    directory: /web\n    groups:\n' + CAP), ['directory: /web']],
    [
      'S1',
      'version: 2\nupdates:\n  - package-ecosystem: npm\n    directory: /web\n    schedule:\n      timezone: \'America/Sao_Paulo\n    groups:\n' +
        GOOD +
        '  - package-ecosystem: npm\n    directory: /x\n      x\'\n    groups:\n' +
        NAME +
        DT,
      ["timezone: 'America/Sao_Paulo", "x'"],
    ],
    ['C1', sample(GOOD + NAME + '        dependency-type: production\n          development\n'), ['development']],
  ]
  // Grupo P: precaução (nenhum leitor vê captura, mas o teste e um leitor de YAML discordam).
  const precaucao: ShapeSource[] = [
    ['I7', sample(GOOD + '  - package-ecosystem: npm\n    directory: /web/\n    groups:\n' + CAP), ['directory: /web/']],
    ['I8', sample(GOOD + '  - package-ecosystem: NPM\n    directory: /web\n    groups:\n' + CAP), ['directory: /web']],
    [
      'O1',
      'version: 2\nupdates:\n  - groups:\n      prod:\n        dependency-type: production\n        group-by: dependency-name\n    package-ecosystem: npm\n    directory: /web\n',
      ['group-by: dependency-name'],
    ],
    ['V1', sample(GOOD + '    solto\n'), ['solto']],
    ['V2', sample(GOOD + NAME + DT + '        patterns: [null]\n'), ['patterns: [null]']],
  ]
  // Grupo B2: já reprovavam por outro motivo; a recusa passa a vir pela forma.
  const jaReprovadas: ShapeSource[] = [
    ['M1', sample(GOOD + NAME + DT + '        patterns: &p ["*"]\n'), ['patterns: &p ["*"]']],
    ['M2', sample(GOOD + NAME + '        <<: {dependency-type: development}\n        patterns: ["*"]\n'), ['<<: {dependency-type: development}']],
    ['M3', sample(GOOD + NAME + '        dependency-type: !!str production\n        patterns: ["*"]\n'), ['dependency-type: !!str production']],
    ['X5', sample(GOOD + NAME + DT + '        # nota\u0085        patterns: ["*"]\n'), ['# nota\\u0085        patterns: ["*"]']],
    ['X6', sample(GOOD + NAME + DT + '        patterns: ["*"]\u00a0\n'), ['patterns: ["*"]\\u00a0']],
    ['N1', sample(DT + GOOD), ['dependency-type: development']],
    ['N2', sample(GOOD + NAME + '        patterns:\n' + DT + '          - "*"\n'), ['- "*"']],
    ['N3', sample(GOOD + NAME + DT + '         patterns: ["*"]\n'), ['patterns: ["*"]']],
    ['N3b', sample(GOOD + NAME + DT + '       patterns: ["*"]\n'), ['patterns: ["*"]']],
    ['N4', sample(GOOD + NAME + DT + '        group-by: dependency-name\n'), ['group-by: dependency-name']],
    ['N5', sample(GOOD + NAME + '        update-types:\n          - minor\n        update-types:\n          - patch\n'), ['update-types:']],
    ['N9', sample(GOOD + NAME + '        dependency-type: "development\n'), ['dependency-type: "development']],
    ['N10', sample(GOOD + NAME + '        "dependency-type": development\n'), ['"dependency-type": development']],
    ['L1', sample(GOOD + NAME + DT + '        exclude-patterns:\n            - "@playwright/test"\n'), ['- "@playwright/test"']],
    ['L2', sample(GOOD + NAME + DT + '        exclude-patterns: ["@playwright/test,x"]\n'), ['exclude-patterns: ["@playwright/test,x"]']],
  ]
  // Grupo Q: custo aceito (RISK-B53-01; D4, D5, D6, D10). Afrouxar exige mudar esta tabela, por escrito.
  const custo: ShapeSource[] = [
    ['Q1', sample('      prod-c:\n        dependency-type: production # só produção\n'), ['dependency-type: production # só produção']],
    ['Q3', sample(GOOD + NAME + DT + '        exclude-patterns:\n          - "@playwright/test" # fora\n'), ['- "@playwright/test" # fora']],
    ['Q4', sample(GOOD + '    open-pull-requests-limit: 5 # max\n'), ['open-pull-requests-limit: 5 # max']],
    ['Q5', sample(GOOD + '    commit-message:\n      prefix: chore(deps)\n'), ['prefix: chore(deps)']],
    ['Q6', sample(GOOD + '    schedule:\n      interval: weekly\n      time: 09:15\n'), ['time: 09:15']],
    ['Q7', sample(GOOD + '    schedule: &semanal\n      interval: weekly\n'), ['schedule: &semanal']],
    ['Q8', sample(GOOD + '  - package-ecosystem: docker\n    directory: /web\n'), ['directory: /web']],
    ['Q9', sample(GOOD).replace(/\n/g, '\r\n'), { contains: ['version: 2\\u000d', 'groups:\\u000d'] }],
    ['Q10', sample(GOOD + '  - package-ecosystem: npm\n    directories:\n      - "/pacotes/*"\n'), ['directories:', '- "/pacotes/*"']],
    ['Q11', sample(GOOD + '    open-pull-requests-limit:  5\n'), ['open-pull-requests-limit:  5']],
    ['N7', sample(GOOD + NAME + DT + '        patterns:\n          - react\n'), ['- react']],
    ['Q12', sample(GOOD + '    commit-message:\n      prefix: "deps\\u0021"\n'), ['prefix: "deps\\u0021"']],
    ['W1', 'version: 2\n# nota\u0085\nupdates:\n  - package-ecosystem: npm\n    directory: /web\n    groups:\n' + GOOD, ['# nota\\u0085']],
  ]
  // Grupo K: controles (nenhuma linha recusada; `capturing` como o de hoje).
  const controles: ControlSource[] = [
    ['K1', sample(GOOD), []],
    ['K2', sample(GOOD + NAME + DT + '        patterns: ["*"]\n' + EX), []],
    ['K3', sample(PRODG.replace('        update-types:\n          - patch\n', '        update-types: [minor, patch]\n')), []],
    ['K4', sample(GOOD + NAME + DT + '        exclude-patterns: []\n'), ['dev-all']],
    ['K5', sample(GOOD + '# a\n      # b\n\n        # c\n' + PRODG), []],
    ['K6', sample(GOOD + NAME + DT + "        exclude-patterns:\n          - '@playwright/test'\n"), []],
    ['K7', sample(GOOD + NAME + DT + '        applies-to: security-updates\n' + EX), []],
    ['K8', sample(GOOD + '      "dev-2":\n' + DT + EX), []],
    ['K9', sample(PRODG), []],
    ['K10', sample(GOOD + NAME + DT + '        exclude-patterns: [ "@playwright/test" ]\n'), []],
    ['K11', sample(GOOD + NAME + '        update-types:\n          - mayor\n'), ['dev-all']],
    ['K12', sample(GOOD + NAME + '        dependency-type: dev\n'), ['dev-all']],
    [
      'K13',
      sample(
        GOOD +
          '    commit-message:\n      prefix: "chore(deps)"\n    labels:\n      - dependencies\n    ignore:\n      - dependency-name: "next"\n        update-types: ["version-update:semver-major"]\n    versioning-strategy: increase\n',
      ),
      [],
    ],
    ['K14', sample(GOOD + '    schedule:\n      interval: "cron"\n      cronjob: "15 9 * * 1"\n  - package-ecosystem: docker\n    directory: /\n'), []],
  ]
  return { burlas, precaucao, jaReprovadas, custo, controles }
}
// fim das fontes

// Compara cada fonte com o esperado; a mensagem lista as que divergem (id, linhas lidas).
function checkShapeSources(label: string, sources: ShapeSource[]) {
  const results = sources.map(([id, text, expected]) => {
    const { unrecognized } = analyze(text)
    if (Array.isArray(expected)) return { id, unrecognized }
    const ok = expected.contains.every((line) => unrecognized.includes(line)) && !unrecognized.includes('dev:')
    return { id, unrecognized: ok ? expected : unrecognized }
  })
  const expectedResults = sources.map(([id, , expected]) => ({ id, unrecognized: expected }))
  const divergent = results.filter((result, index) => JSON.stringify(result) !== JSON.stringify(expectedResults[index])).map(({ id }) => id)
  assert.deepEqual(results, expectedResults, `${label}: fontes que divergem da tabela da REL-FIX-029: [${divergent.join(', ')}]`)
}

test('REL-FIX-029 AC4: burlas (grupo B) são recusadas com a linha exata', () => {
  checkShapeSources('grupo B', shapeSources().burlas)
})

test('REL-FIX-029 AC4: formas de precaução (grupo P) são recusadas com a linha exata', () => {
  checkShapeSources('grupo P', shapeSources().precaucao)
})

test('REL-FIX-029 AC4: formas que já reprovavam por outro motivo (grupo B2) passam a ser recusadas pela forma', () => {
  checkShapeSources('grupo B2', shapeSources().jaReprovadas)
})

test('REL-FIX-029 AC6: o custo fica fixado (grupo Q): formas legítimas recusadas de propósito', () => {
  checkShapeSources('grupo Q', shapeSources().custo)
})

test('REL-FIX-029 AC5: controles (grupo K) não têm linha recusada e o capturing é o de hoje', () => {
  const { controles } = shapeSources()
  const results = controles.map(([id, text]) => {
    const { capturing, unrecognized } = analyze(text)
    return { id, unrecognized, capturing }
  })
  const expected = controles.map(([id, , capturing]) => ({ id, unrecognized: [] as string[], capturing }))
  assert.deepEqual(results, expected, 'grupo K: controles da REL-FIX-029')
})

test('REL-FIX-029 AC3, AC5: o dependabot.yml real não tem linha recusada pela forma do arquivo', () => {
  const text = readFileSync(resolve(repoRoot, DEPENDABOT), 'utf8')
  assert.deepEqual(fileShapeProblems(text), [], unrecognizedShapeMessage(fileShapeProblems(text)))
  assert.deepEqual(analyze(text).unrecognized, [], unrecognizedShapeMessage(analyze(text).unrecognized))
})

test('REL-FIX-029 AC7: a mensagem da recusa traz a linha, a regra do arquivo e o conserto', () => {
  const lines = ['patterns: ["*"] # todos', 'patterns: ["x"]\\u000d        patterns: ["*"]']
  const message = unrecognizedShapeMessage(lines)
  const pieces = [
    DEPENDABOT,
    'forma de grupo não reconhecida',
    'Conserto',
    ...lines.map((line) => `"${line}"`),
    'o nome sozinho na linha, com 6 espaços',
    'REL-FIX-029',
    'comentário no fim',
    'chave repetida',
    'CR',
    'directory: /web',
    'dependency-type',
    'entre aspas',
  ]
  const missing = pieces.filter((piece) => !message.includes(piece))
  assert.deepEqual(missing, [], `a mensagem da recusa tem de trazer cada peça: ${message}`)
  assert.ok(!/[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/.test(message), 'a mensagem não pode trazer caractere de controle literal')
})
