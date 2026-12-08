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
// casa sem caixa (`*` é curinga; REL-FIX-040) e se nenhum item de `exclude-patterns` casa com caixa exata. O que só a próxima execução
// real do Dependabot prova (PR individual) é resíduo declarado na story (AC6).
// Linha de grupo (6 espaços) em forma que o leitor não reconhece é recusada, com a linha e o conserto (REL-FIX-017).
// Forma do arquivo (REL-FIX-029): o G1 recusa, no mesmo canal (`unrecognized`), toda linha fora do YAML
// mais simples, em três passos sobre o texto cru: (1) caracteres: CR, tabulação, controles, NEL, LS, PS
// e espaços fora do ASCII reprovam a linha; (2) bloco `groups:` do npm de /web: nome com 6 espaços, só as
// cinco chaves do corpo com 8, itens com 10, padrões entre aspas; (3) arquivo inteiro: uma chave por linha,
// valor de uma linha só, recuo que só cresce depois de `chave:`, sem chave repetida no mesmo mapa, um só
// `directory: /web`, `directory` em `/pasta/sub`, sem `directories`. Assim a estrutura que um leitor de
// YAML vê é a do recuo, a mesma que as funções abaixo leem; o G2 e os testes REL-FIX-029 a autotestam.
// Recusadas de propósito, formas legítimas (custo aceito, grupo Q da story): comentário no fim da linha,
// valor sem aspas fora de [A-Za-z0-9_./-] (`chore(deps)`, `09:15`), âncora, escape entre aspas duplas,
// dois espaços depois dos dois-pontos, CRLF, `directories`, `directory: /web` em outro ecossistema,
// padrão sem aspas no bloco do /web, NEL em comentário; e `group-by` no corpo do grupo.
// Caixa (REL-FIX-040): o Dependabot passa padrão e nome para minúsculas antes de comparar, em `patterns` e em
// `exclude-patterns` (dependabot-core d516f7f, common/lib/wildcard_matcher.rb, `downcase`). Aqui, só a captura
// (`patterns`) ignora caixa, por `toLowerCase` nos dois lados (não `toLocaleLowerCase` nem a opção `i` da regex);
// a exclusão segue com caixa exata (o curinga vale), de propósito: item de `exclude-patterns` com maiúscula
// reprova mesmo que o Dependabot o aceitasse (alarme falso, sentido seguro), e a mensagem do G1 explica.
// O que NÃO lê: o significado das chaves fora do corpo do grupo (só a forma); `update-types` e
// `applies-to` na regra de captura; como o Dependabot lê cada forma
// (nenhum leitor local é o Dependabot); um item de outro diretório que alcance /web (por exemplo,
// workspaces do npm na raiz, que hoje não existem).
// Iteração 2 (REL-FIX-029): o corpo de `updates` termina na próxima linha de coluna 0; item fora de
// `updates` (sob `x:`, `registries:`…) não conta, e o G1 reprova em (i) ("achados 0"). Os itens de
// `updates` têm 2 espaços (`  - `); com recuo de 4, o G1 também reprova em (i). Também recusadas de
// propósito: espaço no fim da linha (mostrado como `\u0020`); url e `${{ … }}` sem aspas (o exemplo de
// `registries` da documentação: pôr aspas). Aceito sem ser YAML válido: nome de grupo com `|` e caractere
// não imprimível entre aspas. Nome de grupo tipado (`null`, `yes`, `01`) é lido como texto. O curinga é
// só o `*`; o `?` é literal, como no `WildcardMatcher` (`Regexp.quote`; caixa acima, REL-FIX-040).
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
// Captura sem caixa (REL-FIX-040): padrão e nome em minúsculas, como o `downcase` do WildcardMatcher.
const globMatchesAnyCase = (pattern: string, name: string) => globMatches(pattern.toLowerCase(), name.toLowerCase())

// Itens de `updates` (chave `  - ` com 2 espaços), com o `- ` trocado por espaços: chaves ficam com 4.
// O corpo de `updates` termina na próxima linha de coluna 0, depois de tirar os comentários (REL-FIX-029 AC16).
function updateItems(text: string) {
  const body = (withoutComments(text).split(/^updates:\s*$/m)[1] ?? '').split(/^\S/m)[0]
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

// Forma do arquivo inteiro (REL-FIX-029). Três passos, nesta ordem, sobre o texto cru (sem tirar
// comentários antes); uma linha recusada num passo não é lida pelos seguintes nem muda o estado do passo 3.
// Passo 1: caracteres proibidos (CR, tabulação, controles C0 e C1, DEL, NEL, espaços e quebras fora do ASCII).
const hex4 = (code: number) => code.toString(16).padStart(4, '0')
const FORBIDDEN_CLASS = `[${(
  [[0x00, 0x09], [0x0b, 0x1f], [0x7f, 0xa0], [0x1680, 0x1680], [0x2000, 0x200f], [0x2028, 0x202f], [0x205f, 0x206f], [0x3000, 0x3000], [0xfeff, 0xfeff]] as const
)
  .map(([from, to]) => `\\u${hex4(from)}-\\u${hex4(to)}`)
  .join('')}]`
const FORBIDDEN_CHAR = new RegExp(FORBIDDEN_CLASS)
const FORBIDDEN_CHARS = new RegExp(FORBIDDEN_CLASS, 'g')
// Linha como aparece na lista: aparada, com cada caractere proibido trocado por `\uxxxx`.
// O começo é aparado; no fim, cada espaço vira `\u0020`, para a recusa ficar visível (REL-FIX-029 AC18).
const shown = (line: string) =>
  line.replace(FORBIDDEN_CHARS, (char) => `\\u${hex4(char.charCodeAt(0))}`).trimStart().replace(/ +$/, (spaces) => '\\u0020'.repeat(spaces.length))

// Passo 3: `chave` (nome de grupo pode vir entre aspas, num par igual) e os valores de uma linha só.
const KEY_LINE = /^(?:(["'])([\w.|-]+)\1|([\w.|-]+)):(?: (.*))?$/
const PLAIN_KEY = /^[a-z][a-z0-9-]*$/
const PLAIN_VALUE = '[A-Za-z0-9_./][A-Za-z0-9_./-]*'
const QUOTED_VALUE = `"[^"\\\\]*"|'[^']*'`
const flowOf = (item: string) => `\\[ *(?:(?:${item})(?: *, *(?:${item}))*)? *\\]`
const VALUE = new RegExp(`^(?:${PLAIN_VALUE}|${QUOTED_VALUE}|${flowOf(`${PLAIN_VALUE}|${QUOTED_VALUE}`)})$`)
// `directory`: `/pasta/sub`, sem barra no fim, sem `.` nem `..` como pasta.
const DIRECTORY = /^\/(?!\.\.?(?:\/|$))[A-Za-z0-9_.-]+(?:\/(?!\.\.?(?:\/|$))[A-Za-z0-9_.-]+)*$|^\/$/
// Passo 2: corpo do grupo do /web: as cinco chaves; padrões entre aspas (no fluxo, também sem vírgula).
const BODY_KEY = /^ {8}(dependency-type|applies-to|patterns|exclude-patterns|update-types):(.*)$/
const PATTERN_KEYS = ['patterns', 'exclude-patterns']
const QUOTED_PATTERN_ITEM = new RegExp(`^ {10}- (?:${QUOTED_VALUE})$`)
const QUOTED_PATTERN_FLOW = new RegExp(`^${flowOf(`"[^"\\\\,]*"|'[^',]*'`)}$`)

type Level = { indent: number; kind: 'map' | 'seq'; keys: Set<string>; parent: string | null }

function fileShapeProblems(text: string): string[] {
  const lines = text.split('\n')
  const rejected = new Set<number>()
  const skip = (index: number) => rejected.has(index) || /^ *$/.test(lines[index]) || /^ *#/.test(lines[index])

  // Passo 1, no arquivo inteiro (inclusive comentários).
  lines.forEach((line, index) => {
    if (FORBIDDEN_CHAR.test(line)) rejected.add(index)
  })

  // Passo 2: bloco `groups:` de cada item npm de /web, na visão de updateItems (o `  - ` vira 4 espaços).
  const starts = lines.flatMap((line, index) => (/^ {2}- /.test(line) ? [index] : []))
  starts.forEach((start, k) => {
    const indexes = lines.map((_, index) => index).slice(start, starts[k + 1] ?? lines.length).filter((index) => !skip(index))
    const view = (index: number) => (index === start ? `    ${lines[index].slice(4)}` : lines[index])
    const itemText = indexes.map(view).join('\n')
    if (unquote(scalar(itemText, 'package-ecosystem', 4) ?? '') !== 'npm' || unquote(scalar(itemText, 'directory', 4) ?? '') !== '/web') return
    const groupsAt = indexes.find((index) => /^ {4}groups:$/.test(view(index)))
    if (groupsAt === undefined) return
    let named = false
    let listKey: string | null = null
    for (const index of indexes.filter((index) => index > groupsAt)) {
      const line = lines[index]
      if (!/^ {5}/.test(line)) break
      if (/^ {6}\S/.test(line)) {
        listKey = null
        if (/^ {6}(["']?)[\w.|-]+\1:$/.test(line)) named = true
        else rejected.add(index)
      } else if (!named) rejected.add(index)
      else if (/^ {8}\S/.test(line)) {
        const body = line.match(BODY_KEY)
        listKey = body?.[1] ?? null
        const inline = body?.[2].trim() ?? ''
        if (!body || (PATTERN_KEYS.includes(body[1]) && inline.startsWith('[') && !QUOTED_PATTERN_FLOW.test(inline))) rejected.add(index)
      } else if (/^ {10}- /.test(line)) {
        if (PATTERN_KEYS.includes(listKey ?? '') && !QUOTED_PATTERN_ITEM.test(line)) rejected.add(index)
      } else rejected.add(index)
    }
  })

  // Passo 3: forma da linha e estrutura por recuo, no arquivo inteiro.
  let stack: Level[] = []
  let opened: { indent: number; key: string | null } | null = { indent: -1, key: null }
  let webDirectories = 0
  for (let index = 0; index < lines.length; index++) {
    if (skip(index)) continue
    const [, spaces = '', dash, rest = ''] = lines[index].match(/^( *)(- )?(.*)$/) ?? []
    const indent = spaces.length
    const keyLine = rest.match(KEY_LINE)
    const key = keyLine ? (keyLine[2] ?? keyLine[3]) : null
    const value = keyLine ? keyLine[4] : rest
    if ((!keyLine && !dash) || (value !== undefined && !VALUE.test(value))) {
      rejected.add(index)
      continue
    }
    // Recuo maior só depois de `chave:` sem valor; ao voltar, o de um bloco aberto e do mesmo tipo.
    const next = stack.slice()
    if (opened && indent > opened.indent) next.push({ indent, kind: dash ? 'seq' : 'map', keys: new Set(), parent: opened.key })
    else {
      while (next.length > 0 && next[next.length - 1].indent > indent) next.pop()
      const top = next.at(-1)
      if (!top || top.indent !== indent || top.kind !== (dash ? 'seq' : 'map')) {
        rejected.add(index)
        continue
      }
    }
    let level = next[next.length - 1]
    if (dash && key !== null) {
      level = { indent: indent + 2, kind: 'map', keys: new Set(), parent: level.parent }
      next.push(level)
    }
    if (key !== null) {
      const quotedKey = keyLine?.[1] !== undefined
      const directory = key === 'directory' && value !== undefined ? unquote(value) : null
      if (
        ((quotedKey || !PLAIN_KEY.test(key)) && level.parent !== 'groups') ||
        level.keys.has(key) ||
        key === 'directories' ||
        (directory !== null && (!DIRECTORY.test(directory) || (directory === '/web' && webDirectories > 0)))
      ) {
        rejected.add(index)
        continue
      }
      if (directory === '/web') webDirectories++
      level.keys.add(key)
    }
    stack = next
    opened = key !== null && value === undefined ? { indent: indent + (dash ? 2 : 0), key } : null
  }

  const shownLines = [...rejected].sort((a, b) => a - b).map((index) => shown(lines[index]))
  return shownLines.filter((line, position) => shownLines.indexOf(line) === position)
}

// Detector: analisa o texto do dependabot.yml e devolve o bloco npm de /web e o que ele captura.
function analyze(text: string) {
  const webItems = updateItems(text).filter(
    (item) => unquote(scalar(item, 'package-ecosystem', 4) ?? '') === 'npm' && unquote(scalar(item, 'directory', 4) ?? '') === '/web',
  )
  const { groups, unrecognized: nameLines } = webItems.length === 1 ? groupsOf(webItems[0]) : { groups: [], unrecognized: [] }
  // Uma lista só: a forma do arquivo (REL-FIX-029) e, sem repetir linha, a regra do nome (REL-FIX-017).
  const unrecognized = fileShapeProblems(text)
  for (const line of nameLines.map(shown)) if (!unrecognized.some((seen) => seen.replace(/(?:\\u0020)+$/, '') === line)) unrecognized.push(line)
  const capturing = groups
    .filter((group) => group.dependencyType !== 'production')
    // `patterns` ausente ou vazio: o grupo vale para tudo (leitura conservadora).
    .filter((group) => group.patterns.length === 0 || group.patterns.some((pattern) => globMatchesAnyCase(pattern, PACKAGE)))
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
  `${DEPENDABOT}: forma de grupo não reconhecida no bloco npm de /web (ou linha fora da forma simples do arquivo inteiro): ${lines.map((line) => `"${line}"`).join(', ')}. ` +
  'Conserto: escreva o grupo em forma de bloco: o nome sozinho na linha, com 6 espaços, letras, dígitos, "_", "-", "." ou "|", ' +
  'com aspas opcionais (um par igual), sem comentário, âncora nem fluxo na mesma linha, e as chaves (dependency-type, patterns, ' +
  'update-types, exclude-patterns) com 8 espaços; depois confira que o grupo não captura @playwright/test (story REL-FIX-010, AC2; story REL-FIX-017).' +
  ' Regra do arquivo (story REL-FIX-029): o teste lê o arquivo inteiro como texto e só aceita o YAML mais simples. ' +
  'Uma chave por linha, em minúsculas e sem aspas (o nome de grupo segue a regra acima); "chave: valor" com um espaço depois ' +
  'dos dois-pontos, ou "chave:" sozinha com o conteúdo mais recuado nas linhas de baixo; item de lista com "- "; valor de uma ' +
  'linha só: sem aspas só com letras, dígitos, "_", ".", "/" e "-", entre aspas duplas sem barra invertida, entre aspas simples, ' +
  'ou lista [a, b] na mesma linha. Comentário só em linha própria: comentário no fim da linha reprova. Sem chave repetida no ' +
  'mesmo mapa; sem escalar de várias linhas, "|", ">", "&", "*nome", "!", "<<", "?", "{ }" nem "---". Sem CR (grave com LF), ' +
  'tabulação nem espaço ou quebra de linha fora do ASCII (na lista acima, cada um aparece como \\uxxxx; espaço no fim da linha aparece como \\u0020 e reprova). Um só item com ' +
  'directory: /web, directory na forma /pasta/sub e sem directories. No bloco groups: do npm de /web: nome com 6 espaços; ' +
  'com 8, só dependency-type, applies-to, patterns, exclude-patterns ou update-types; itens com 10; cada padrão de patterns ' +
  'e exclude-patterns entre aspas. Reescreva a linha nessa forma e rode o teste de novo.' +
  ' Se a forma é legítima e não tem reescrita nesta regra (por exemplo group-by, directories ou outro item com directory: /web), ' +
  'não afrouxe o teste: abra uma story que amplie a gramática (grupo Q da story REL-FIX-029).'

// Acréscimo da mensagem do G1 para um grupo que captura (REL-FIX-040 AC4): os itens de `patterns` que só
// casam o pacote sem caixa e os de `exclude-patterns` que só o excluiriam sem caixa; sem nenhum, cadeia vazia.
function caseNote(group: Group): string {
  const onlyAnyCase = (item: string) => globMatchesAnyCase(item, PACKAGE) && !globMatches(item, PACKAGE)
  const shownItems = (items: string[]) => items.map((item) => `- ${item}`).join(', ')
  const patterns = group.patterns.filter(onlyAnyCase)
  const excludes = group.excludes.filter(onlyAnyCase)
  const notes: string[] = []
  if (patterns.length > 0)
    notes.push(
      ` No grupo ${group.name}, patterns tem ${shownItems(patterns)}, que casa ${PACKAGE} sem caixa: o Dependabot compara ` +
        'sem caixa (WildcardMatcher, dependabot-core d516f7f). Conserto: escreva o padrão ' +
        `para que não case ${PACKAGE}, ou exclua - "${PACKAGE}" (minúsculas, entre aspas).`,
    )
  if (excludes.length > 0)
    notes.push(
      ` No grupo ${group.name}, exclude-patterns tem ${shownItems(excludes)}, que só exclui ${PACKAGE} sem caixa: o teste ` +
        'compara a exclusão com caixa exata, de propósito (alarme falso aceito); não afrouxe o teste. ' +
        `Conserto: escreva - "${PACKAGE}" em minúsculas.`,
    )
  return notes.join('')
}

// Mensagem do `capturing` do G1: a de hoje (REL-FIX-010) como prefixo e, por grupo, o acréscimo da REL-FIX-040.
const capturingMessage = (capturing: string[], groups: Group[]) =>
  `${DEPENDABOT}: o grupo [${capturing.join(', ')}] do bloco npm de /web captura ${PACKAGE}; ` +
  `o PR do pacote reprova o guardrail da imagem (b)/(b2) e seguraria o grupo. ${FIX}` +
  groups
    .filter((group) => capturing.includes(group.name))
    .map(caseNote)
    .join('')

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
    capturingMessage(capturing, groups),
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

// Reforço do @dev (mutantes próprios D3, D4, D7 a D12 e D14 da REL-FIX-029): pontas da regra que a tabela
// da story não fixava. Mesmo formato das fontes; caracteres proibidos montados pelo código, nunca literais.
test('REL-FIX-029 reforço: cada faixa de caractere proibido, linha repetida, regra do nome, chave, directory e tipo do recuo', () => {
  const DT = '        dependency-type: development\n'
  const GOOD = '      dev:\n' + DT + '        update-types:\n          - minor\n          - patch\n        exclude-patterns:\n          - "@playwright/test"\n'
  const sample = (g: string) => ['version: 2', 'updates:', '  - package-ecosystem: npm', '    directory: /web', '    groups:', g].join('\n')
  const charOf = (hex: string) => String.fromCharCode(parseInt(hex, 16))
  // Pontas de cada faixa do passo 1, num comentário (que o passo 3 aceitaria): a linha é recusada, com \uxxxx.
  const forbidden = ['0000', '0008', '0009', '000b', '000d', '001f', '007f', '0085', '009f', '00a0', '1680', '2000', '200b', '200f', '2028', '2029', '202f', '205f', '2060', '206f', '3000', 'feff']
  // Vizinhos fora das faixas: o comentário passa.
  const allowed = ['00a1', '00e9', '167f', '1681', '1fff', '2010', '2027', '2030', '205e', '2070', '2fff', '3001', 'fefe', 'ff01']
  const sources: ShapeSource[] = [
    ...forbidden.map((hex): ShapeSource => [`passo 1 U+${hex}`, sample(GOOD + `        # a${charOf(hex)}b\n`), [`# a\\u${hex}b`]]),
    ...allowed.map((hex): ShapeSource => [`passo 1 U+${hex} aceito`, sample(GOOD + `        # a${charOf(hex)}b\n`), []]),
    // D3: a mesma linha recusada em dois lugares entra uma vez (sem repetir linha, AC2).
    ['linha repetida', sample(GOOD + '      dev-a:\n' + DT + '        patterns: ["*"] # todos\n      dev-b:\n' + DT + '        patterns: ["*"] # todos\n'), ['patterns: ["*"] # todos']],
    // D4: linha de 6 espaços recusada pelo passo 1 e pela regra do nome aparece uma vez, com \uxxxx.
    ['regra do nome com caractere proibido', sample(GOOD + `      a${charOf('00a0')}b:\n`), ['a\\u00a0b:']],
    // D11: chave fora de [a-z][a-z0-9-]*.
    ['chave com maiúscula', sample(GOOD + '    Versioning-strategy: increase\n'), ['Versioning-strategy: increase']],
    // D12: `.` e `..` como pasta.
    ['directory com ..', sample(GOOD + '  - package-ecosystem: docker\n    directory: /web/..\n'), ['directory: /web/..']],
    ['directory com .', sample(GOOD + '  - package-ecosystem: docker\n    directory: /./web\n'), ['directory: /./web']],
    // D14: lista no mesmo recuo da chave (forma compacta) não é o bloco aberto do mesmo tipo.
    ['lista compacta', sample(GOOD + '    labels:\n    - dependencies\n'), ['- dependencies']],
  ]
  checkShapeSources('reforço', sources)
})

// Iteração 2 da REL-FIX-029 (AC16 a AC18): fontes da story, texto exato; caracteres especiais só como escape.
function shapeSourcesIteration2() {
  const DT = '        dependency-type: development\n'
  const EX = '        exclude-patterns:\n          - "@playwright/test"\n'
  const GOOD = '      dev:\n' + DT + '        update-types:\n          - minor\n          - patch\n' + EX
  const sample = (g: string) => ['version: 2', 'updates:', '  - package-ecosystem: npm', '    directory: /web', '    groups:', g].join('\n')
  // AC16: [id, texto, webItems esperado, unrecognized esperado (lista exata)].
  const outsideUpdates: [id: string, text: string, webItems: number, unrecognized: string[]][] = [
    ['T1', 'version: 2\nupdates:\n  - package-ecosystem: docker\n    directory: /\nx:\n  - package-ecosystem: npm\n    directory: /web\n    groups:\n' + GOOD, 0, []],
    ['T2', 'version: 2\nupdates:\nx:\n  - package-ecosystem: npm\n    directory: /web\n    groups:\n' + GOOD, 0, []],
    ['T3', 'version: 2\nupdates:\n  - package-ecosystem: docker\n    directory: /\nregistries:\n  - package-ecosystem: npm\n    directory: /web\n    groups:\n' + GOOD, 0, []],
    ['T4', 'version: 2\nupdates:\n  - package-ecosystem: npm\n    groups:\n' + GOOD + 'x:\n  r:\n    directory: /web\n', 0, []],
    ['T5', 'version: 2\nupdates:\n  - package-ecosystem: docker\n    directory: /\n\n# c\n  - package-ecosystem: npm\n    directory: /web\n    groups:\n' + GOOD, 1, []],
    ['T6', sample(GOOD) + 'registries:\n  npm-github:\n    type: npm-registry\n    url: "https://npm.pkg.github.com"\n', 1, []],
    [
      'T7',
      'version: 2\nregistries:\n  npm-github:\n    type: npm-registry\n    url: "https://npm.pkg.github.com"\nupdates:\n  - package-ecosystem: npm\n    directory: /web\n    groups:\n' + GOOD,
      1,
      [],
    ],
  ]
  // AC17 e AC18: fontes de forma (mesmo formato de checkShapeSources) e o controle K15.
  const shapes: ShapeSource[] = [
    ['B-QA10', sample(GOOD + '    labels:\n' + '      - "a"\n'.repeat(60) + '    open-pull-requests-limit: 5 # max\n'), ['open-pull-requests-limit: 5 # max']],
    ['B-QA24', sample(GOOD + '  - groups:\n    groups:\n      all:\n        patterns: ["*"]\n    package-ecosystem: npm\n    directory: /z\n'), ['groups:']],
    ['Q8b', 'version: 2\nupdates:\n  - package-ecosystem: docker\n    directory: /web\n  - package-ecosystem: npm\n    directory: /web\n    groups:\n' + GOOD, ['directory: /web']],
    ['Q13', sample(GOOD) + 'registries:\n  npm-github:\n    type: npm-registry\n    url: https://npm.pkg.github.com\n', ['url: https://npm.pkg.github.com']],
    ['Q14', sample(GOOD + '    open-pull-requests-limit: 5\u0020\n'), ['open-pull-requests-limit: 5\\u0020']],
    ['Q15', sample(GOOD + '      dev all:\u0020\n'), ['dev all:\\u0020']],
  ]
  const controls: ControlSource[] = [['K15', 'version: 2\nupdates:\n  - package-ecosystem: npm\n    directory: "/web"\n    groups:\n' + GOOD, []]]
  return { outsideUpdates, shapes, controls }
}

test('REL-FIX-029 AC16: o corpo de updates termina na próxima linha de coluna 0 (item /web fora de updates não conta)', () => {
  const { outsideUpdates } = shapeSourcesIteration2()
  const results = outsideUpdates.map(([id, text]) => {
    const { webItems, unrecognized } = analyze(text)
    return { id, webItems: webItems.length, unrecognized }
  })
  const expected = outsideUpdates.map(([id, , webItems, unrecognized]) => ({ id, webItems, unrecognized }))
  assert.deepEqual(results, expected, 'AC16: webItems e linhas recusadas (fontes T1 a T7 da REL-FIX-029, iteração 2)')
})

test('REL-FIX-029 AC17, AC18: fontes de reforço, espaço no fim como \\u0020 e o controle K15', () => {
  const { shapes, controls } = shapeSourcesIteration2()
  checkShapeSources('iteração 2', shapes)
  const results = controls.map(([id, text]) => {
    const { capturing, unrecognized } = analyze(text)
    return { id, unrecognized, capturing }
  })
  const expected = controls.map(([id, , capturing]) => ({ id, unrecognized: [] as string[], capturing }))
  assert.deepEqual(results, expected, 'controle K15 da REL-FIX-029 (iteração 2)')
})

test('REL-FIX-029 AC18: a mensagem diz que vale para o arquivo inteiro, mostra o espaço no fim e manda abrir story', () => {
  const message = unrecognizedShapeMessage(['x'])
  const pieces = ['linha fora da forma simples do arquivo inteiro', '\\u0020 e reprova', 'abra uma story que amplie a gramática']
  const missing = pieces.filter((piece) => !message.includes(piece))
  assert.deepEqual(missing, [], `a mensagem da recusa tem de trazer cada peça (REL-FIX-029 AC18): ${message}`)
})

// REL-FIX-040: o padrão de `patterns` casa o pacote sem caixa; a exclusão segue com caixa exata.
// Amostras P1 a P20 da story, na forma sample(...) do G2; fora do ASCII, só por escape.
function caseSamples() {
  const sample = (groups: string) =>
    ['version: 2', 'updates:', '  - package-ecosystem: npm', '    directory: /web', '    groups:', groups].join('\n')
  const DT = '        dependency-type: development\n'
  const block = (key: string, items: string[]) => `        ${key}:\n${items.map((item) => `          - ${item}\n`).join('')}`
  const flow = (key: string, items: string[]) => `        ${key}: [${items.join(', ')}]\n`
  const dev = (patterns: string) => `      dev:\n${DT}${patterns}`
  const devAll = (excludes: string) => `      dev-all:\n${DT}        patterns: ["*"]\n${excludes}`
  const prod = (patterns: string) => `      prod:\n        dependency-type: production\n${patterns}`
  // [id, texto, grupos que capturam]; nenhuma linha recusada pela forma em todas.
  const cases: [string, string, string[]][] = [
    ['P1 bloco', sample(dev(block('patterns', ['"@Playwright/*"']))), ['dev']],
    ['P1 fluxo', sample(dev(flow('patterns', ['"@Playwright/*"']))), ['dev']],
    ['P2 bloco', sample(dev(block('patterns', ['"@PLAYWRIGHT/TEST"']))), ['dev']],
    ['P2 fluxo', sample(dev(flow('patterns', ['"@PLAYWRIGHT/TEST"']))), ['dev']],
    ['P3 bloco', sample(dev(block('patterns', ['"@Playwright/Test"']))), ['dev']],
    ['P3 fluxo', sample(dev(flow('patterns', ['"@Playwright/Test"']))), ['dev']],
    ['P4 bloco', sample(dev(block('patterns', ['"*Playwright*"']))), ['dev']],
    ['P4 fluxo', sample(dev(flow('patterns', ['"*Playwright*"']))), ['dev']],
    ['P5 bloco', sample(dev(block('patterns', ['"@playwright/TEST*"']))), ['dev']],
    ['P5 fluxo', sample(dev(flow('patterns', ['"@playwright/TEST*"']))), ['dev']],
    ['P6 padrão com maiúscula e exclusão exata', sample(dev(flow('patterns', ['"@Playwright/*"']) + block('exclude-patterns', ['"@playwright/test"']))), []],
    ['P7 exclusão "@Playwright/Test"', sample(devAll(block('exclude-patterns', ['"@Playwright/Test"']))), ['dev-all']],
    ['P8 exclusão "@PLAYWRIGHT/*"', sample(devAll(block('exclude-patterns', ['"@PLAYWRIGHT/*"']))), ['dev-all']],
    ['P9 exclusão "@playwright/*"', sample(devAll(block('exclude-patterns', ['"@playwright/*"']))), []],
    ['P10', sample(dev(block('patterns', ['"@Playwright/Tests"']))), []],
    ['P11', sample(dev(block('patterns', ['"@Types/*"']))), []],
    ['P12 ? literal', sample(dev(block('patterns', ['"@playwright/tes?"']))), []],
    ['P13 produção', sample(prod(block('patterns', ['"@Playwright/*"']))), []],
    ['P14 segundo item', sample(dev(flow('patterns', ['"x"', '"@Playwright/*"']))), ['dev']],
    ['P15 controle minúsculo', sample(dev(flow('patterns', ['"@playwright/*"']))), ['dev']],
    ['P16 i sem ponto', sample(dev(block('patterns', ['"@playwr\u0131ght/test"']))), []],
    ['P17 s longo', sample(dev(block('patterns', ['"@playwright/te\u017Ft"']))), []],
    ['P18 I com ponto', sample(dev(block('patterns', ['"@playwr\u0130ght/*"']))), []],
    ['P19 aspas simples', sample(dev(block('patterns', ["'@PlayWright/*'"]))), ['dev']],
    ['P20 bloco, segundo item', sample(dev(block('patterns', ['"x"', '"*/Test"']))), ['dev']],
  ]
  return { sample, dev, devAll, block, flow, cases }
}

test('REL-FIX-040 AC1 a AC3 (G2): padrão com caixa diferente captura; exclusão com caixa exata; sem captura em excesso', () => {
  const { cases } = caseSamples()
  const results = cases.map(([id, text]) => {
    const { capturing, unrecognized } = analyze(text)
    return { id, capturing, unrecognized }
  })
  const expected = cases.map(([id, , capturing]) => ({ id, capturing, unrecognized: [] as string[] }))
  assert.deepEqual(results, expected, 'amostras P1 a P20 da REL-FIX-040 (capturing e linhas recusadas)')
})

test('REL-FIX-040 AC4: a mensagem do G1 acrescenta o padrão ou a exclusão com caixa diferente e o conserto', () => {
  const { sample, dev, devAll, block, flow } = caseSamples()
  const note = (text: string) => {
    const { capturing, groups } = analyze(text)
    const prefix = capturingMessage(capturing, [])
    const message = capturingMessage(capturing, groups)
    assert.ok(message.startsWith(prefix), `o acréscimo vem depois da mensagem de hoje: ${message}`)
    return { capturing, prefix, added: message.slice(prefix.length) }
  }
  // Prefixo de hoje (REL-FIX-010), sem mudança.
  const { prefix } = note(sample(dev(flow('patterns', ['"@Playwright/*"']))))
  const today =
    `${DEPENDABOT}: o grupo [dev] do bloco npm de /web captura ${PACKAGE}; ` +
    `o PR do pacote reprova o guardrail da imagem (b)/(b2) e seguraria o grupo. ${FIX}`
  assert.equal(prefix, today, 'o prefixo da mensagem do capturing é o de hoje')
  // Padrão que só casa sem caixa: o texto do padrão, a regra do Dependabot e o conserto.
  for (const item of ['"@Playwright/*"', '"*Playwright*"', "'@PlayWright/*'"]) {
    const { capturing, added } = note(sample(dev(block('patterns', [item]))))
    assert.deepEqual(capturing, ['dev'], `captura com ${item}`)
    const missing = ['sem caixa', item, 'Conserto', '@playwright/test', 'WildcardMatcher', 'd516f7f', 'dev'].filter((piece) => !added.includes(piece))
    assert.deepEqual(missing, [], `o acréscimo do padrão ${item} tem de trazer cada peça: ${added}`)
    assert.ok(!added.includes('caixa exata'), `sem exclusão com caixa diferente, o acréscimo não fala dela: ${added}`)
    assert.ok(added.length > 0 && added.length <= 600, `acréscimo do grupo com até 600 caracteres (${added.length}): ${added}`)
  }
  // Exclusão que só casaria sem caixa (E1, E2): o texto do item, a caixa exata de propósito e o conserto.
  for (const item of ['"@Playwright/Test"', '"@PLAYWRIGHT/*"']) {
    const { capturing, added } = note(sample(devAll(block('exclude-patterns', [item]))))
    assert.deepEqual(capturing, ['dev-all'], `captura com a exclusão ${item}`)
    const missing = ['caixa exata', item, 'Conserto', '- "@playwright/test"', 'dev-all'].filter((piece) => !added.includes(piece))
    assert.deepEqual(missing, [], `o acréscimo da exclusão ${item} tem de trazer cada peça: ${added}`)
    assert.ok(added.length > 0 && added.length <= 600, `acréscimo do grupo com até 600 caracteres (${added.length}): ${added}`)
  }
  // As duas partes no mesmo grupo, com o nome do grupo real, ainda com até 600 caracteres.
  const both = note(
    sample(dev(flow('patterns', ['"@Playwright/*"']) + block('exclude-patterns', ['"@Playwright/Test"']))).replace('      dev:', '      development-minor-patch:'),
  )
  assert.deepEqual(both.capturing, ['development-minor-patch'], 'captura com padrão e exclusão com maiúscula')
  const missingBoth = ['sem caixa', 'caixa exata', '"@Playwright/*"', '"@Playwright/Test"'].filter((piece) => !both.added.includes(piece))
  assert.deepEqual(missingBoth, [], `o acréscimo traz as duas partes: ${both.added}`)
  assert.ok(both.added.length <= 600, `acréscimo do grupo com até 600 caracteres (${both.added.length}): ${both.added}`)
  // Sem caso de caixa (C0, C1, curinga "*"): acréscimo vazio, mensagem igual à de hoje.
  for (const [id, text] of [
    ['C0 sem exclusão', sample(dev(''))],
    ['C1 minúsculo', sample(dev(flow('patterns', ['"@playwright/*"'])))],
    ['grupo com "*"', sample(devAll(''))],
    ['exclusão de outro pacote', sample(devAll(block('exclude-patterns', ['"@Types/*"'])))],
  ]) {
    const { capturing, added } = note(text)
    assert.ok(capturing.length === 1, `${id} captura`)
    assert.equal(added, '', `${id}: sem padrão nem exclusão que só casam sem caixa, o acréscimo é vazio`)
  }
})

test('REL-FIX-040 AC5 (P21): o dependabot.yml real com patterns "@Playwright/*" no lugar da exclusão reprova pelo mesmo analyze', () => {
  const real = readFileSync(resolve(repoRoot, DEPENDABOT), 'utf8')
  const exclusion = '        exclude-patterns:\n          - "@playwright/test"\n'
  const text = real.replace(exclusion, '        patterns:\n          - "@Playwright/*"\n')
  assert.notEqual(text, real, 'a troca do bloco exclude-patterns do development-minor-patch aconteceu')
  const { capturing, unrecognized, groups } = analyze(text)
  assert.deepEqual(unrecognized, [], unrecognizedShapeMessage(unrecognized))
  assert.deepEqual(capturing, ['development-minor-patch'], 'o grupo development-minor-patch captura com "@Playwright/*"')
  const message = capturingMessage(capturing, groups)
  const missing = ['[development-minor-patch]', 'sem caixa', '"@Playwright/*"', 'Conserto'].filter((piece) => !message.includes(piece))
  assert.deepEqual(missing, [], `a mensagem do G1 traz o padrão e o conserto (REL-FIX-040 AC4): ${message}`)
})
