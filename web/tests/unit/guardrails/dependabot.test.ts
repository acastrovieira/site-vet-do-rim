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

// Detector: analisa o texto do dependabot.yml e devolve o bloco npm de /web e o que ele captura.
function analyze(text: string) {
  const webItems = updateItems(text).filter(
    (item) => unquote(scalar(item, 'package-ecosystem', 4) ?? '') === 'npm' && unquote(scalar(item, 'directory', 4) ?? '') === '/web',
  )
  const { groups, unrecognized } = webItems.length === 1 ? groupsOf(webItems[0]) : { groups: [], unrecognized: [] }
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
})
