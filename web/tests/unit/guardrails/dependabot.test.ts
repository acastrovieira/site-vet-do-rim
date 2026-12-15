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
// Número e motivo (REL-FIX-044): o número da linha recusada conta as quebras `\n` do texto cru, a partir de 1 (um editor
// que também quebra em CR, NEL, LS ou PS mostra outro). Cada linha é recusada uma vez, pelo primeiro ponto que a recusa.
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

// Linhas mantidas (REL-FIX-118): `withoutComments` e `kept` (em `updateItems`) leem só esta função, onde estão a divisão
// do texto cru por `\n` e o regex de comentário que as duas usam; cada linha mantida vem com o índice dela no texto cru.
const keptLines = (text: string) => text.split('\n').flatMap((line, at) => (/^\s*#/.test(line) ? [] : [{ line, at }]))
const withoutComments = (text: string) => keptLines(text).map(({ line }) => line).join('\n')
const unquote = (value: string) => value.replace(/^(["'])(.*)\1$/, '$2')
const globMatches = (pattern: string, name: string) =>
  new RegExp(`^${unquote(pattern).split('*').map((part) => part.replace(/[.+?^${}()|[\]\\/]/g, '\\$&')).join('.*')}$`).test(name)
// Captura sem caixa (REL-FIX-040): padrão e nome em minúsculas, como o `downcase` do WildcardMatcher.
const globMatchesAnyCase = (pattern: string, name: string) => globMatches(pattern.toLowerCase(), name.toLowerCase())

// Itens de `updates` (chave `  - ` com 2 espaços), com o `- ` trocado por espaços: chaves ficam com 4.
// O corpo de `updates` termina na próxima linha de coluna 0, depois de tirar os comentários (REL-FIX-029 AC16).
// Posição (REL-FIX-082): os mesmos regex de antes, lidos por deslocamento; cada item vem com `rawAt(k)`, o índice no
// texto cru (linhas por `\n`) da linha k do item (`item.split('\n')[k]`). O `^` multilinha também começa linha depois
// de CR, U+2028 e U+2029, então um item pode começar no meio de uma linha crua: o número sai desta leitura, não de uma segunda.
function updateItems(text: string) {
  const flat = withoutComments(text)
  const kept = keptLines(text).map(({ at }) => at)
  const tops = [...flat.matchAll(/^updates:\s*$/gm)]
  if (tops.length === 0) return []
  const from = tops[0].index + tops[0][0].length
  const piece = flat.slice(from, tops[1]?.index ?? flat.length)
  const cut = piece.search(/^\S/m)
  const body = cut < 0 ? piece : piece.slice(0, cut)
  const starts = [...body.matchAll(/^ {2}- /gm)]
  return starts.map((start, k) => {
    const at = start.index + start[0].length
    const firstLine = flat.slice(0, from + at).split('\n').length - 1
    return { item: `    ${body.slice(at, starts[k + 1]?.index)}`, rawAt: (line: number) => kept[firstLine + line] }
  })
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
// 6 espaços que não é nome reconhecido vai para `unrecognized` (nem corpo do grupo anterior, nem descarte);
// `unrecognizedAt` tem, na mesma ordem, a posição de cada uma no item (`item.split('\n')`; REL-FIX-082).
function groupsOf(item: string): { groups: Group[]; unrecognized: string[]; unrecognizedAt: number[] } {
  const lines = item.split('\n')
  const start = lines.findIndex((line) => /^ {4}groups:\s*$/.test(line))
  if (start < 0) return { groups: [], unrecognized: [], unrecognizedAt: [] }
  const raw: { name: string; body: string[] }[] = []
  const unrecognized: string[] = []
  const unrecognizedAt: number[] = []
  for (const [offset, line] of lines.slice(start + 1).entries()) {
    if (line.trim() === '') continue
    if (!/^ {5}/.test(line)) break
    const name = line.match(GROUP_NAME)
    if (name) raw.push({ name: name[2], body: [] })
    else if (/^ {6}\S/.test(line)) {
      unrecognized.push(line.trim())
      unrecognizedAt.push(start + 1 + offset)
    } else raw.at(-1)?.body.push(line)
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
  return { groups, unrecognized, unrecognizedAt }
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

// Motivo de cada ponto de recusa (REL-FIX-044 AC3); o texto é o que quem edita lê, pinado no teste do AC3.
const REASON = {
  char: 'caractere proibido (CR, tabulação, controle ou espaço fora do ASCII)',
  name: 'nome de grupo fora da forma (6 espaços, nome sozinho antes dos dois-pontos)',
  beforeName: 'linha dentro de groups: antes de um nome de grupo',
  bodyKey: 'chave fora das cinco do corpo do grupo',
  flow: 'lista em fluxo com padrão sem aspas',
  item: 'item de patterns ou exclude-patterns sem aspas',
  bodyIndent: 'recuo fora do corpo do grupo (8 espaços para chave, 10 para item)',
  notKey: 'nem chave: valor nem item de lista',
  value: 'valor fora da forma simples (comentário, âncora, fluxo, aspas ou várias linhas)',
  indent: 'recuo inesperado (só cresce depois de chave:)',
  keyForm: 'chave com aspas ou fora de [a-z][a-z0-9-]*',
  repeated: 'chave repetida no mesmo mapa',
  directories: 'directories não é lido',
  directory: 'directory fora da forma /pasta/sub',
  secondWeb: 'segundo directory: /web',
  nameRule: 'nome de grupo fora da forma (regra do nome, REL-FIX-017)',
}

// Linha recusada: número (a partir de 1, contado por `\n` no texto cru), a linha como na lista e o motivo.
type Detail = { number: number; line: string; reason: string }

function fileShapeDetails(text: string): Detail[] {
  const lines = text.split('\n')
  const rejected = new Map<number, string>()
  // Vale o motivo do primeiro ponto que recusou a linha; `skip` faz os passos seguintes pularem a linha.
  const reject = (index: number, reason: string) => {
    if (!rejected.has(index)) rejected.set(index, reason)
  }
  const skip = (index: number) => rejected.has(index) || /^ *$/.test(lines[index]) || /^ *#/.test(lines[index])

  // Passo 1, no arquivo inteiro (inclusive comentários).
  lines.forEach((line, index) => {
    if (FORBIDDEN_CHAR.test(line)) reject(index, REASON.char)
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
        else reject(index, REASON.name)
      } else if (!named) reject(index, REASON.beforeName)
      else if (/^ {8}\S/.test(line)) {
        const body = line.match(BODY_KEY)
        listKey = body?.[1] ?? null
        const inline = body?.[2].trim() ?? ''
        if (!body) reject(index, REASON.bodyKey)
        else if (PATTERN_KEYS.includes(body[1]) && inline.startsWith('[') && !QUOTED_PATTERN_FLOW.test(inline)) reject(index, REASON.flow)
      } else if (/^ {10}- /.test(line)) {
        if (PATTERN_KEYS.includes(listKey ?? '') && !QUOTED_PATTERN_ITEM.test(line)) reject(index, REASON.item)
      } else reject(index, REASON.bodyIndent)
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
    if (!keyLine && !dash) {
      reject(index, REASON.notKey)
      continue
    }
    if (value !== undefined && !VALUE.test(value)) {
      reject(index, REASON.value)
      continue
    }
    // Recuo maior só depois de `chave:` sem valor; ao voltar, o de um bloco aberto e do mesmo tipo.
    const next = stack.slice()
    if (opened && indent > opened.indent) next.push({ indent, kind: dash ? 'seq' : 'map', keys: new Set(), parent: opened.key })
    else {
      while (next.length > 0 && next[next.length - 1].indent > indent) next.pop()
      const top = next.at(-1)
      if (!top || top.indent !== indent || top.kind !== (dash ? 'seq' : 'map')) {
        reject(index, REASON.indent)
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
      // Mesmas condições de antes, na mesma ordem, cada uma com o seu motivo.
      const reason =
        (quotedKey || !PLAIN_KEY.test(key)) && level.parent !== 'groups'
          ? REASON.keyForm
          : level.keys.has(key)
            ? REASON.repeated
            : key === 'directories'
              ? REASON.directories
              : directory !== null && !DIRECTORY.test(directory)
                ? REASON.directory
                : directory === '/web' && webDirectories > 0
                  ? REASON.secondWeb
                  : null
      if (reason !== null) {
        reject(index, reason)
        continue
      }
      if (directory === '/web') webDirectories++
      level.keys.add(key)
    }
    stack = next
    opened = key !== null && value === undefined ? { indent: indent + (dash ? 2 : 0), key } : null
  }

  return [...rejected.keys()].sort((a, b) => a - b).map((index) => ({ number: index + 1, line: shown(lines[index]), reason: rejected.get(index) ?? '' }))
}

// A lista de hoje (REL-FIX-029): o texto de cada linha recusada, em ordem, sem repetir linha.
function fileShapeProblems(text: string): string[] {
  const shownLines = fileShapeDetails(text).map(({ line }) => line)
  return shownLines.filter((line, position) => shownLines.indexOf(line) === position)
}

// Detector: analisa o texto do dependabot.yml e devolve o bloco npm de /web e o que ele captura.
function analyze(text: string) {
  const webSpans = updateItems(text).filter(
    ({ item }) => unquote(scalar(item, 'package-ecosystem', 4) ?? '') === 'npm' && unquote(scalar(item, 'directory', 4) ?? '') === '/web',
  )
  const webItems = webSpans.map(({ item }) => item)
  const { groups, unrecognized: nameLines, unrecognizedAt } =
    webItems.length === 1 ? groupsOf(webItems[0]) : { groups: [], unrecognized: [], unrecognizedAt: [] }
  // Uma lista só: a forma do arquivo (REL-FIX-029) e, sem repetir linha, a regra do nome (REL-FIX-017).
  const unrecognized = fileShapeProblems(text)
  // Detalhes (REL-FIX-044): os da forma do arquivo e, com número e motivo, cada linha que só a regra do nome recusa
  // (J1, J2). O número (REL-FIX-082) é a posição da linha no item /web que `groupsOf` leu (`unrecognizedAt`), levada
  // à linha crua por `rawAt` do mesmo item de `updateItems`, sem busca por texto. `rawAt` lê `kept`, o índice cru que
  // `keptLines` guarda para cada linha mantida; `withoutComments` lê o texto da mesma função (REL-FIX-118). A divisão por
  // `\n` e o regex de comentário das duas leituras estão escritos uma vez, em `keptLines`.
  // Formas com amostra que pina esse número: comentário de coluna 0 com espaço depois do `#` (REL-FIX-082 AC1, AC2);
  // `#c` sem espaço, `# c` com 2 espaços antes e tabulação antes de `# c`, antes do item /web; CR, U+2028 ou U+2029 no
  // meio da linha do item anterior com `# c` logo acima da linha recusada (REL-FIX-096 AC3); U+0085, U+000B ou U+000C
  // antes de `# z` na linha de `version: 2`, `# c` depois de U+00A0 ou de U+000C e linha em branco ou só de espaços, antes
  // do item /web (REL-FIX-104 AC1); linha de um ou de dois espaços, linha só de tabulação, `# c` depois de U+00A0, de U+000C
  // ou de tabulação, `#` no meio da linha de uma chave e `# b` depois de U+0085, de U+000C ou de U+000B no meio da linha de
  // uma chave, dentro do item /web, U+0085 antes de `x: 1` na linha de `version: 2` e `updates:` na primeira linha, com
  // `version:` depois do item /web e o valor na linha seguinte (REL-FIX-118 AC2). Forma sem amostra é pendência de linha
  // do plano.
  const details = fileShapeDetails(text)
  const sameLine = (seen: string, line: string) => seen.replace(/(?:\\u0020)+$/, '') === line
  const shapeAt = new Map(details.map(({ number, line }) => [number - 1, line]))
  for (const [k, line] of nameLines.map(shown).entries()) {
    if (!unrecognized.some((seen) => sameLine(seen, line))) unrecognized.push(line)
    const index = webSpans[0].rawAt(unrecognizedAt[k])
    const fromShape = shapeAt.get(index)
    if (fromShape === undefined || !sameLine(fromShape, line)) details.push({ number: index + 1, line, reason: REASON.nameRule })
  }
  details.sort((a, b) => a.number - b.number)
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
  return { webItems, groups, capturing, unquoted, multiEcosystem, unrecognized, details }
}

// Linhas recusadas com número e motivo (REL-FIX-044 AC4), em ordem e com as repetidas.
const detailList = (details: Detail[]) => details.map(({ number, line, reason }) => `linha ${number}: "${line}" (${reason})`).join(', ')

// Mensagem da recusa (REL-FIX-017 AC3), função pura usada pelo G1 e conferida pelo G2.
// Com `details`, a lista é numerada e com motivo (REL-FIX-044); sem, é a de hoje.
const unrecognizedShapeMessage = (lines: string[], details?: Detail[]) =>
  `${DEPENDABOT}: forma de grupo não reconhecida no bloco npm de /web (ou linha fora da forma simples do arquivo inteiro): ${details ? detailList(details) : lines.map((line) => `"${line}"`).join(', ')}. ` +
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

// Conserto da falha de (i) (REL-FIX-044 AC6) e, quando houver, as linhas recusadas que o teste já calculou (AC7).
const WEB_ITEM_FIX =
  '. Conserto: o bloco do site tem de ser um item da lista updates: (a chave updates: na coluna 0, sem outra chave de topo ' +
  'entre ela e o item), escrito "  - package-ecosystem: npm" (2 espaços, traço, espaço; npm em minúsculas) e, na linha de baixo, ' +
  '"    directory: /web" (4 espaços, sem barra no fim e sem comentário no fim da linha); e um só item assim (com 2 ou mais, ' +
  'apague o que sobra). Item recuado a 4 espaços ou posto sob outra chave não conta.'
const webItemLines = (unrecognized: string[], details: Detail[]) =>
  unrecognized.length > 0 ? ` Linhas fora da forma (a primeira é a causa provável; as seguintes podem ser consequência): ${detailList(details)}.` : ''

// G1 como função (REL-FIX-044 AC5): as seis asserções de antes, na mesma ordem; o teste G1 a chama com o arquivo real.
function g1(text: string) {
  const { webItems, groups, capturing, unquoted, multiEcosystem, unrecognized, details } = analyze(text)
  assert.equal(
    webItems.length,
    1,
    `${DEPENDABOT}: esperado exatamente um item npm com directory /web, achados ${webItems.length}` + WEB_ITEM_FIX + webItemLines(unrecognized, details),
  )
  assert.deepEqual(unrecognized, [], unrecognizedShapeMessage(unrecognized, details))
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
}

test('REL-FIX-010 AC3 G1: @playwright/test fica fora dos grupos do bloco npm de /web no dependabot.yml', () => {
  g1(readFileSync(resolve(repoRoot, DEPENDABOT), 'utf8'))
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
    // REL-FIX-044 AC8 (TEST-RF29-03): peças com contexto, porque o texto curto se repete na mensagem.
    'Regra do arquivo (story REL-FIX-029)',
    'Um só item com directory: /web',
    '(dependency-type, patterns, update-types, exclude-patterns)',
    'com 8, só dependency-type, applies-to',
    'entre aspas duplas sem barra invertida',
    'entre aspas simples, ou lista',
    'exclude-patterns entre aspas.',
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

// REL-FIX-044 (B-81): número e motivo de cada linha recusada, conserto na falha de (i) e G1 como função `g1`.
// Casos R1 a R12 da story, feitos do dependabot.yml real por troca de texto (cada troca conferida).
function realVariants() {
  const real = readFileSync(resolve(repoRoot, DEPENDABOT), 'utf8')
  const swap = (text: string, from: string, to: string, all = false) => {
    const out = all ? text.split(from).join(to) : text.replace(from, to)
    assert.notEqual(out, text, `a troca de ${JSON.stringify(from)} aconteceu`)
    return out
  }
  const webHead = '  - package-ecosystem: npm\n    directory: /web\n'
  const [head, rest] = real.split(webHead)
  const nextItem = rest.indexOf('  - package-ecosystem: npm\n    directory: /.aiox-core\n')
  assert.ok(head && nextItem > 0, 'o item /web e o item seguinte existem no arquivo real')
  const r1 = swap(real, '    open-pull-requests-limit: 5\n', '    open-pull-requests-limit: 5 # max\n')
  return {
    real,
    R1: r1,
    R2: swap(r1, '      time: "09:15"\n', '      time: 09:15\n'),
    R3: swap(real, '    open-pull-requests-limit: 3\n', '    open-pull-requests-limit: 3 # max\n', true),
    R4: swap(real, webHead, '    - package-ecosystem: npm\n      directory: /web\n'),
    R5: head + rest.slice(nextItem) + 'x:\n' + webHead + rest.slice(0, nextItem),
    R7: real + '\n' + webHead + '    schedule:\n      interval: weekly\n',
    R8: swap(real, '    directory: /web\n', '    directory: /web # principal\n'),
    R9: swap(real, '    directory: /web\n', '    directory: /web/\n'),
    R10: swap(real, webHead, '  - package-ecosystem: NPM\n    directory: /web\n'),
    R11: swap(real, webHead, '  - package-ecosystem: npm\n'),
    R12: swap(real, '    directory: /web\n', '    directories:\n      - "/web"\n'),
    P21: swap(real, '        exclude-patterns:\n          - "@playwright/test"\n', '        patterns:\n          - "@Playwright/*"\n'),
  }
}

// J1 (validação do @po): só a regra do nome (REL-FIX-017) recusa `- x`; U+00A0 só por escape.
const J1 = 'version: 2\nupdates:\n  - package-ecosystem: npm\n    directory: /web\u00a0\n    groups:\n      - x\n      dev:\n        patterns: ["*"]\n'

// Mensagem do G1 quando `g1` reprova (o AssertionError do próprio G1); cadeia vazia quando passa.
function g1Failure(text: string) {
  try {
    g1(text)
  } catch (error) {
    assert.ok(error instanceof assert.AssertionError, `g1 reprova por asserção, não por erro de código: ${String(error)}`)
    return error.message
  }
  return ''
}

test('REL-FIX-044 AC1, AC2: fileShapeDetails dá o número de cada linha recusada, em ordem, sem tirar as repetidas', () => {
  const variants = realVariants()
  const numbered = (text: string) => fileShapeDetails(text).map(({ number, line }) => [number, line])
  assert.deepEqual(numbered(variants.R1), [[20, 'open-pull-requests-limit: 5 # max']], 'R1')
  assert.deepEqual(numbered(variants.R2), [[18, 'time: 09:15'], [20, 'open-pull-requests-limit: 5 # max']], 'R2')
  assert.deepEqual(
    numbered(variants.R3),
    [[11, 'open-pull-requests-limit: 3 # max'], [42, 'open-pull-requests-limit: 3 # max'], [55, 'open-pull-requests-limit: 3 # max']],
    'R3: a mesma linha em três lugares dá três entradas',
  )
  // AC2: a lista de hoje segue sem repetir linha.
  assert.deepEqual(fileShapeProblems(variants.R3), ['open-pull-requests-limit: 3 # max'], 'R3 em fileShapeProblems')
  assert.deepEqual(analyze(variants.R3).unrecognized, ['open-pull-requests-limit: 3 # max'], 'R3 em analyze().unrecognized')
  // Linhas 9, 10 e 11 com textos fora de ordem: nem o texto, nem o número, nem o índice como texto dão 9, 10, 11.
  const nine = 'version: 2\nupdates:\n  - package-ecosystem: npm\n    directory: /web\n    groups:\n      dev:\n        patterns:\n          - "a"\n    zz: a # b\n    aa: a # b\n    mm: a # b\n'
  const nineExpected = [[9, 'zz: a # b'], [10, 'aa: a # b'], [11, 'mm: a # b']]
  assert.deepEqual(numbered(nine), nineExpected, 'linhas 9, 10 e 11 em fileShapeDetails')
  assert.deepEqual(analyze(nine).details.map(({ number, line }) => [number, line]), nineExpected, 'linhas 9, 10 e 11 em analyze().details')
  // Linha em branco e comentário antes: o número conta todas as linhas do texto cru.
  const blank = 'version: 2\n\n# c\nupdates:\n  - package-ecosystem: npm\n    directory: /web\n    labels: a # b\n'
  assert.deepEqual(numbered(blank), [[7, 'labels: a # b']], 'branca e comentário antes')
  // J1: a junção da regra do nome também ganha número.
  assert.deepEqual(fileShapeProblems(J1), ['directory: /web\\u00a0', 'dev:', 'patterns: ["*"]'], 'J1 em fileShapeProblems')
  assert.deepEqual(analyze(J1).unrecognized, ['directory: /web\\u00a0', 'dev:', 'patterns: ["*"]', '- x'], 'J1 em analyze().unrecognized')
  assert.deepEqual(
    analyze(J1).details.map(({ number, line }) => [number, line]),
    [[4, 'directory: /web\\u00a0'], [6, '- x'], [7, 'dev:'], [8, 'patterns: ["*"]']],
    'J1 em analyze().details',
  )
  // J2 (reforço do @dev): a linha de nome com tabulação no fim é recusada pelo passo 1 e, sem ela, pela regra do nome;
  // as duas entradas apontam a mesma linha 6, cada uma com o seu motivo.
  const J2 = 'version: 2\nupdates:\n  - package-ecosystem: npm\n    directory: /web\n    groups:\n      - x\u0009\n      dev:\n        patterns: ["*"]\n'
  assert.deepEqual(analyze(J2).unrecognized, ['- x\\u0009', '- x'], 'J2 em analyze().unrecognized')
  assert.deepEqual(
    analyze(J2).details.map(({ number, line, reason }) => [number, line, reason]),
    [
      [6, '- x\\u0009', 'caractere proibido (CR, tabulação, controle ou espaço fora do ASCII)'],
      [6, '- x', 'nome de grupo fora da forma (regra do nome, REL-FIX-017)'],
    ],
    'J2 em analyze().details',
  )
  // J3 (reforço do @dev): a mesma linha só da junção em dois lugares dá duas entradas, cada uma com o seu número.
  const J3 = J1.replace('      - x\n', '      - x\n      - x\n')
  assert.deepEqual(analyze(J3).unrecognized, ['directory: /web\\u00a0', 'dev:', 'patterns: ["*"]', '- x'], 'J3 em analyze().unrecognized')
  assert.deepEqual(
    analyze(J3).details.map(({ number, line }) => [number, line]),
    [[4, 'directory: /web\\u00a0'], [6, '- x'], [7, '- x'], [8, 'dev:'], [9, 'patterns: ["*"]']],
    'J3 em analyze().details',
  )
  // Em toda fonte existente, cada entrada aponta a linha do texto cru que ela mostra (a junção, a linha aparada).
  const { burlas, precaucao, jaReprovadas, custo } = shapeSources()
  const everySource = [...burlas, ...precaucao, ...jaReprovadas, ...custo, ...shapeSourcesIteration2().shapes, ['J1', J1], ['J2', J2], ['J3', J3]] as [string, string][]
  const misplaced = everySource.flatMap(([id, text]) => {
    const raw = text.split('\n')
    return analyze(text)
      .details.filter(({ number, line }) => !(number >= 1 && number <= raw.length && [shown(raw[number - 1]), shown(raw[number - 1].trim())].includes(line)))
      .map(({ number, line }) => `${id}: linha ${number} "${line}"`)
  })
  assert.deepEqual(misplaced, [], 'cada número aponta a linha mostrada')
  const unlisted = everySource
    .filter(([, text]) => {
      const { unrecognized, details } = analyze(text)
      return JSON.stringify([...new Set(details.map(({ line }) => line))].sort()) !== JSON.stringify([...unrecognized].sort())
    })
    .map(([id]) => id)
  assert.deepEqual(unlisted, [], 'em cada fonte, os textos de details (sem repetir) são os de unrecognized')
  // O arquivo real não tem linha recusada.
  assert.deepEqual(fileShapeDetails(variants.real), [], 'arquivo real em fileShapeDetails')
  assert.deepEqual(analyze(variants.real).details, [], 'arquivo real em analyze().details')
})

test('REL-FIX-044 AC3: cada um dos 15 pontos de recusa e a junção da regra do nome dão o seu motivo (texto literal)', () => {
  const sources = new Map<string, string>()
  const { burlas, precaucao, jaReprovadas, custo } = shapeSources()
  for (const [id, text] of [...burlas, ...precaucao, ...jaReprovadas, ...custo, ...shapeSourcesIteration2().shapes]) sources.set(id, text)
  // Do reforço da REL-FIX-029 (mesmo texto da fonte de lá).
  const GOOD = '      dev:\n        dependency-type: development\n        update-types:\n          - minor\n          - patch\n        exclude-patterns:\n          - "@playwright/test"\n'
  const sample = (g: string) => ['version: 2', 'updates:', '  - package-ecosystem: npm', '    directory: /web', '    groups:', g].join('\n')
  sources.set('chave com maiúscula', sample(GOOD + '    Versioning-strategy: increase\n'))
  sources.set('directory com ..', sample(GOOD + '  - package-ecosystem: docker\n    directory: /web/..\n'))
  sources.set('J1', J1)
  // [fonte, número da linha, linha mostrada, motivo]
  const table: [string, number, string, string][] = [
    ['X1', 15, 'patterns: ["x"]\\u000d        patterns: ["*"]', 'caractere proibido (CR, tabulação, controle ou espaço fora do ASCII)'],
    ['Q15', 13, 'dev all:\\u0020', 'nome de grupo fora da forma (6 espaços, nome sozinho antes dos dois-pontos)'],
    ['N1', 6, 'dependency-type: development', 'linha dentro de groups: antes de um nome de grupo'],
    ['F4', 15, "note: 'x", 'chave fora das cinco do corpo do grupo'],
    ['A1', 15, 'patterns: ["*"] # todos', 'lista em fluxo com padrão sem aspas'],
    ['A2', 16, '- "*" # todos', 'item de patterns ou exclude-patterns sem aspas'],
    ['C1', 15, 'development', 'recuo fora do corpo do grupo (8 espaços para chave, 10 para item)'],
    ['H2', 13, 'groups :', 'nem chave: valor nem item de lista'],
    ['F7', 15, 'exclude-patterns: |', 'valor fora da forma simples (comentário, âncora, fluxo, aspas ou várias linhas)'],
    ['F7', 16, '- "@playwright/test"', 'recuo inesperado (só cresce depois de chave:)'],
    ['chave com maiúscula', 13, 'Versioning-strategy: increase', 'chave com aspas ou fora de [a-z][a-z0-9-]*'],
    ['R1', 15, 'dependency-type: development', 'chave repetida no mesmo mapa'],
    ['I1', 14, 'directories:', 'directories não é lido'],
    ['directory com ..', 14, 'directory: /web/..', 'directory fora da forma /pasta/sub'],
    ['Q8b', 6, 'directory: /web', 'segundo directory: /web'],
    ['J1', 6, '- x', 'nome de grupo fora da forma (regra do nome, REL-FIX-017)'],
  ]
  const results = table.map(([id, number]) => {
    const text = sources.get(id)
    assert.ok(text !== undefined, `fonte ${id} existe`)
    const detail = analyze(text).details.find((entry) => entry.number === number)
    return [id, number, detail?.line, detail?.reason]
  })
  assert.deepEqual(results, table, 'número, linha e motivo de cada ponto de recusa')
  assert.equal(new Set(table.map(([, , , reason]) => reason)).size, 16, 'dezesseis motivos, todos com texto diferente')
})

test('REL-FIX-044 AC4: a mensagem numera cada linha com o motivo, na ordem e com as repetidas; sem details é a de hoje', () => {
  // Texto de hoje (f1d4375), palavra por palavra, com a lista no meio.
  const today = (list: string) =>
    `${DEPENDABOT}: forma de grupo não reconhecida no bloco npm de /web (ou linha fora da forma simples do arquivo inteiro): ${list}. ` +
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
  assert.equal(unrecognizedShapeMessage(['x']), today('"x"'), 'sem details, a mensagem de hoje para ["x"]')
  const lines = ['patterns: ["*"] # todos', 'patterns: ["x"]\\u000d        patterns: ["*"]']
  assert.equal(unrecognizedShapeMessage(lines), today(lines.map((line) => `"${line}"`).join(', ')), 'sem details, a mensagem de hoje para a lista do AC7')
  const { R2, R3 } = realVariants()
  const value = 'valor fora da forma simples (comentário, âncora, fluxo, aspas ou várias linhas)'
  const r2 = analyze(R2)
  assert.equal(
    unrecognizedShapeMessage(r2.unrecognized, r2.details),
    today(`linha 18: "time: 09:15" (${value}), linha 20: "open-pull-requests-limit: 5 # max" (${value})`),
    'R2: cada número com a sua linha, na ordem',
  )
  const r3 = analyze(R3)
  const r3Message = unrecognizedShapeMessage(r3.unrecognized, r3.details)
  assert.equal(
    r3Message,
    today([11, 42, 55].map((number) => `linha ${number}: "open-pull-requests-limit: 3 # max" (${value})`).join(', ')),
    'R3: a linha repetida aparece em cada lugar',
  )
  assert.ok(!/[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/.test(r3Message), 'a mensagem numerada não traz caractere de controle literal')
})

test('REL-FIX-044 AC5: o G1 é a função g1; com R1 a R3 reprova com número, linha e motivo, e com o P21 pelo capturing', () => {
  const variants = realVariants()
  assert.equal(g1Failure(variants.real), '', 'o arquivo real passa no g1')
  const value = 'valor fora da forma simples (comentário, âncora, fluxo, aspas ou várias linhas)'
  const expected: [string, string[]][] = [
    ['R1', [`linha 20: "open-pull-requests-limit: 5 # max" (${value})`]],
    ['R2', [`linha 18: "time: 09:15" (${value}), linha 20: "open-pull-requests-limit: 5 # max" (${value})`]],
    ['R3', [11, 42, 55].map((number) => `linha ${number}: "open-pull-requests-limit: 3 # max" (${value})`)],
  ]
  for (const [id, pieces] of expected) {
    const message = g1Failure(variants[id as 'R1' | 'R2' | 'R3'])
    assert.ok(message.startsWith(`${DEPENDABOT}: forma de grupo não reconhecida`), `${id}: a falha é a das linhas recusadas: ${message}`)
    assert.deepEqual(pieces.filter((piece) => !message.includes(piece)), [], `${id}: número, linha e motivo na mensagem do G1: ${message}`)
  }
  // Q-M3 da REL-FIX-040: o G1 usa a mensagem do capturing com o acréscimo de caixa.
  const p21 = g1Failure(variants.P21)
  const missing = [`${DEPENDABOT}: o grupo [development-minor-patch]`, 'sem caixa', '"@Playwright/*"', FIX].filter((piece) => !p21.includes(piece))
  assert.deepEqual(missing, [], `P21: a mensagem do G1 traz o padrão e o conserto: ${p21}`)
})

test('REL-FIX-044 AC6, AC7: a falha de (i) diz o conserto nas oito formas e lista as linhas recusadas que já calculou', () => {
  const variants = realVariants()
  const fix = [
    'um item da lista updates:',
    'a chave updates: na coluna 0',
    '"  - package-ecosystem: npm" (2 espaços',
    'npm em minúsculas',
    '"    directory: /web" (4 espaços',
    'sem barra no fim',
    'sem comentário no fim da linha',
    'um só item assim',
    'recuado a 4 espaços ou posto sob outra chave não conta',
  ]
  const listHead = ' Linhas fora da forma (a primeira é a causa provável; as seguintes podem ser consequência): '
  const cases: [id: keyof ReturnType<typeof realVariants>, found: number, list: string | null][] = [
    ['R4', 0, 'linha 13: "- package-ecosystem: npm" (recuo inesperado (só cresce depois de chave:))'],
    ['R5', 0, null],
    ['R7', 2, 'linha 63: "directory: /web" (segundo directory: /web)'],
    ['R8', 0, 'linha 14: "directory: /web # principal" (valor fora da forma simples (comentário, âncora, fluxo, aspas ou várias linhas))'],
    ['R9', 0, 'linha 14: "directory: /web/" (directory fora da forma /pasta/sub)'],
    ['R10', 0, null],
    ['R11', 0, null],
    ['R12', 0, 'linha 14: "directories:" (directories não é lido)'],
  ]
  for (const [id, found, list] of cases) {
    const message = g1Failure(variants[id])
    assert.ok(
      message.startsWith(`${DEPENDABOT}: esperado exatamente um item npm com directory /web, achados ${found}. Conserto: `),
      `${id}: a falha é a de (i), com o prefixo de hoje e o conserto: ${message}`,
    )
    assert.deepEqual(fix.filter((piece) => !message.includes(piece)), [], `${id}: o conserto de (i) tem cada peça: ${message}`)
    if (list === null) assert.ok(!message.includes(listHead), `${id}: sem linha recusada, sem lista: ${message}`)
    else assert.ok(message.includes(`${listHead}${list}`), `${id}: a lista das linhas recusadas começa pela causa: ${message}`)
  }
})

test('REL-FIX-044 AC5 (ligação): o teste G1 do arquivo real só chama g1, e a mensagem de (i) existe só em g1', () => {
  const source = readFileSync(import.meta.filename, 'utf8')
  const parts = source.split("\ntest('REL-FIX-010 AC3 G1: ")
  assert.equal(parts.length, 2, 'um só teste REL-FIX-010 AC3 G1')
  // REL-FIX-072 AC6: a linha inteira do test( do G1, sem opção entre o nome e `() =>` ({ skip }, { todo } passariam com saída 0).
  assert.equal(
    parts[1].split('\n')[0],
    "@playwright/test fica fora dos grupos do bloco npm de /web no dependabot.yml', () => {",
    'a linha do test( do G1 é a esperada, inteira (sem skip, todo nem outra opção); ao renomear o G1, atualize esta ligação',
  )
  const body = parts[1].split('\n})\n')[0].split('\n').slice(1)
  assert.deepEqual(body, ["  g1(readFileSync(resolve(repoRoot, DEPENDABOT), 'utf8'))"], 'o corpo do teste G1 é só a chamada de g1 com o arquivo real')
  const prefix = 'esperado exatamente um item npm com directory /web, achados $' + '{webItems.length}'
  assert.equal(source.split(prefix).length - 1, 1, 'a mensagem de (i) aparece uma vez só no arquivo')
  const g1Source = source.split('\nfunction g1(text: string) {\n')[1]?.split('\n}\n')[0] ?? ''
  assert.ok(g1Source.includes(prefix), 'a mensagem de (i) está em g1')
})

// REL-FIX-072 (B-99): reforços do gate da REL-FIX-044. As listas esperadas são literais (não `detailList`), para que um
// corte em `detailList` ou em `webItemLines` não mude os dois lados da comparação.
const CHAR_REASON = 'caractere proibido (CR, tabulação, controle ou espaço fora do ASCII)'
// Entrada da lista como a mensagem a escreve, montada aqui de número, linha e motivo literais.
const listEntry = ([number, line, reason]: [number, string, string]) => `linha ${number}: "${line}" (${reason})`
const splitEntries = (list: string) => list.split(/, (?=linha \d+: ")/)
// Mensagem própria de uma falha do G1 (REL-FIX-082): tira só o sufixo que o Node acrescenta (`0 !== 1` no assert.equal,
// o diff no deepEqual), regerado pela mesma classe com os mesmos actual, expected e operator e uma marca no lugar da
// mensagem; o resto tem de ser uma linha só (as do G1 são), então texto depois de uma quebra reprova em vez de passar.
const NODE_MARK = 'MARCA-REL-FIX-082'
function ownMessage(error: assert.AssertionError): string {
  const rebuilt = new assert.AssertionError({ message: NODE_MARK, actual: error.actual, expected: error.expected, operator: error.operator })
  const suffix = rebuilt.message.slice(NODE_MARK.length)
  assert.ok(error.message.endsWith(suffix), `a mensagem termina com o sufixo que o Node gera (ownMessage): ${JSON.stringify(error.message.slice(-200))}`)
  const own = error.message.slice(0, error.message.length - suffix.length)
  assert.ok(!own.includes('\n'), `a mensagem própria tem quebra de linha (ownMessage; onde ampliar: a mensagem em g1): ${JSON.stringify(own.slice(0, 300))}`)
  return own
}
// Falha do G1 pela mensagem própria (`ownMessage`); cadeia vazia quando `g1` passa.
function g1Own(text: string) {
  try {
    g1(text)
  } catch (error) {
    assert.ok(error instanceof assert.AssertionError, `g1 reprova por asserção, não por erro de código: ${String(error)}`)
    return ownMessage(error)
  }
  return ''
}
// Texto em CRLF: cada linha (menos a última, vazia) ganha CR e é recusada pelo passo 1, número a número.
const crlfEntries = (text: string): [number, string, string][] => {
  const lines = text.split('\n')
  assert.equal(lines.at(-1), '', 'o texto termina em \\n (a última linha, vazia, não ganha CR)')
  return lines.slice(0, -1).map((raw, index) => [index + 1, `${raw.trimStart()}\\u000d`, CHAR_REASON])
}

test('REL-FIX-072 AC1, AC2: a mensagem traz a lista inteira de linhas recusadas, na ordem e sem teto, na falha de (i) e na recusa', () => {
  const variants = realVariants()
  const indent = 'recuo inesperado (só cresce depois de chave:)'
  const repeated = 'chave repetida no mesmo mapa'
  // AC1: falha de (i). Onde ampliar: mais um caso nesta tabela; a lista vem de `webItemLines` e `detailList`.
  const listHead = ' Linhas fora da forma (a primeira é a causa provável; as seguintes podem ser consequência): '
  const r4crlf = variants.R4.split('\n').join('\r\n')
  const cases: [id: string, text: string, found: number, entries: [number, string, string][]][] = [
    [
      'R4',
      variants.R4,
      0,
      [
        [13, '- package-ecosystem: npm', indent],
        [14, 'directory: /web', indent],
        [15, 'schedule:', repeated],
        [16, 'interval: weekly', indent],
        [17, 'day: monday', indent],
        [18, 'time: "09:15"', indent],
        [19, 'timezone: America/Sao_Paulo', indent],
        [20, 'open-pull-requests-limit: 5', repeated],
      ],
    ],
    ['R12', variants.R12, 0, [[14, 'directories:', 'directories não é lido'], [15, '- "/web"', indent]]],
    ['R7', variants.R7, 2, [[63, 'directory: /web', 'segundo directory: /web']]],
    ['R4 em CRLF', r4crlf, 0, crlfEntries(variants.R4)],
  ]
  for (const [id, text, found, entries] of cases) {
    const message = g1Own(text)
    assert.ok(
      message.startsWith(`${DEPENDABOT}: esperado exatamente um item npm com directory /web, achados ${found}. Conserto: `),
      `${id}: a falha esperada é a de (i) com achados ${found} (g1, asserção 1): ${message.slice(0, 300)}`,
    )
    assert.ok(message.includes(listHead), `${id}: a falha de (i) tem a cabeça da lista (webItemLines): ${message.slice(0, 300)}`)
    const read = message.slice(message.indexOf(listHead) + listHead.length)
    assert.ok(read.endsWith('.'), `${id}: a lista fecha a mensagem com ponto (webItemLines): ${read.slice(-200)}`)
    const readEntries = splitEntries(read.slice(0, -1))
    assert.equal(readEntries.length, entries.length, `${id}: quantidade de entradas da lista de (i) (esperadas ${entries.length}, lidas ${readEntries.length}); corte em detailList ou webItemLines?`)
    assert.deepEqual(readEntries, entries.map(listEntry), `${id}: lista de (i) inteira, número, linha e motivo de cada entrada, na ordem (detailList, webItemLines)`)
  }
  assert.equal(cases[3][3].length, 60, 'R4 em CRLF tem 60 linhas recusadas, mais que o maior caso de hoje (R4, 8)')
  assert.deepEqual(cases[3][3].map(([number]) => number), Array.from({ length: 60 }, (_, index) => index + 1), 'R4 em CRLF: números 1 a 60 em ordem')
  // AC2: recusa (asserção 2 do g1) com o arquivo real em CRLF. Onde ampliar: outro texto aqui; a lista vem de
  // `unrecognizedShapeMessage` e `detailList`.
  const head = `${DEPENDABOT}: forma de grupo não reconhecida no bloco npm de /web (ou linha fora da forma simples do arquivo inteiro): `
  const tail = '. Conserto: escreva o grupo em forma de bloco'
  const message = g1Failure(variants.real.split('\n').join('\r\n'))
  assert.ok(message.startsWith(head), `CRLF: a falha é a da recusa (g1, asserção 2), não a de (i): ${message.slice(0, 300)}`)
  assert.ok(message.includes(tail), `CRLF: a lista é seguida do conserto (unrecognizedShapeMessage): ${message.slice(0, 300)}`)
  const readEntries = splitEntries(message.slice(head.length, message.indexOf(tail)))
  const expected = crlfEntries(variants.real)
  assert.equal(expected.length, 60, 'o arquivo real em CRLF tem 60 linhas recusadas')
  assert.equal(readEntries.length, 60, `CRLF: quantidade de entradas da recusa (esperadas 60, lidas ${readEntries.length}); corte em detailList ou unrecognizedShapeMessage?`)
  assert.deepEqual(readEntries, expected.map(listEntry), 'CRLF: lista da recusa inteira, números 1 a 60 em ordem, cada uma com o motivo caractere proibido (detailList, unrecognizedShapeMessage)')
})

test('REL-FIX-072 AC3: o número da linha que só a regra do nome recusa vem do bloco groups: do item /web (O12 a O12f)', () => {
  const nameRule = 'nome de grupo fora da forma (regra do nome, REL-FIX-017)'
  const indent = 'recuo inesperado (só cresce depois de chave:)'
  const web = 'directory: /web\\u00a0'
  const flow = 'patterns: ["*"]'
  // Sintéticas; U+00A0 só por escape. [caso, texto, unrecognized, details]. Onde ampliar: mais uma linha nesta tabela;
  // o número é a posição da linha que `groupsOf` leu no item /web, levada à linha crua por `updateItems` (analyze, junção).
  const samples: [string, string, string[], [number, string, string][]][] = [
    [
      'O12 (- x sob ignore: do mesmo item, antes de groups:)',
      'version: 2\nupdates:\n  - package-ecosystem: npm\n    directory: /web\u00a0\n    ignore:\n      - x\n    groups:\n      - x\n      dev:\n        patterns: ["*"]\n',
      [web, 'dev:', flow, '- x'],
      [[4, web, CHAR_REASON], [8, '- x', nameRule], [9, 'dev:', indent], [10, flow, indent]],
    ],
    [
      'O12b (- x sob labels: de outro item)',
      'version: 2\nupdates:\n  - package-ecosystem: docker\n    directory: /\n    labels:\n      - x\n  - package-ecosystem: npm\n    directory: /web\u00a0\n    groups:\n      - x\n      dev:\n        patterns: ["*"]\n',
      [web, 'dev:', flow, '- x'],
      [[8, web, CHAR_REASON], [10, '- x', nameRule], [11, 'dev:', indent], [12, flow, indent]],
    ],
    [
      'O12c (a: x com 8 espaços antes do de 6)',
      'version: 2\nupdates:\n  - package-ecosystem: npm\n    directory: /web\u00a0\n    groups:\n      dev:\n        a: x\n      a: x\n',
      [web, 'a: x'],
      [[4, web, CHAR_REASON], [8, 'a: x', nameRule]],
    ],
    [
      'O12e (comentário # - x antes de groups:)',
      'version: 2\nupdates:\n  - package-ecosystem: npm\n    directory: /web\u00a0\n    # - x\n    groups:\n      - x\n      dev:\n        patterns: ["*"]\n',
      [web, 'dev:', flow, '- x'],
      [[4, web, CHAR_REASON], [7, '- x', nameRule], [8, 'dev:', indent], [9, flow, indent]],
    ],
    [
      'O12f (comentário de 2 espaços dentro do bloco groups:)',
      'version: 2\nupdates:\n  - package-ecosystem: npm\n    directory: /web\u00a0\n    ignore:\n      - x\n    groups:\n  # c\n      - x\n      dev:\n        patterns: ["*"]\n',
      [web, 'dev:', flow, '- x'],
      [[4, web, CHAR_REASON], [9, '- x', nameRule], [10, 'dev:', indent], [11, flow, indent]],
    ],
  ]
  for (const [id, text, unrecognized, details] of samples) {
    const result = analyze(text)
    assert.deepEqual(result.unrecognized, unrecognized, `${id}: unrecognized igual ao de antes (a correção muda só o número)`)
    assert.deepEqual(
      result.details.map(({ number, line, reason }) => [number, line, reason]),
      details,
      `${id}: número, linha e motivo de cada entrada; a linha da regra do nome é a do bloco groups: do item /web (analyze, junção)`,
    )
  }
  // Nenhum número 0 ou negativo: em cada amostra da junção, todo número é inteiro de 1 até o total de linhas do texto.
  const J2 = 'version: 2\nupdates:\n  - package-ecosystem: npm\n    directory: /web\n    groups:\n      - x\u0009\n      dev:\n        patterns: ["*"]\n'
  const J3 = J1.replace('      - x\n', '      - x\n      - x\n')
  const outOfRange = [...samples.map(([id, text]) => [id, text]), ['J1', J1], ['J2', J2], ['J3', J3]].flatMap(([id, text]) => {
    const total = text.split('\n').length
    return analyze(text)
      .details.filter(({ number }) => !(Number.isInteger(number) && number >= 1 && number <= total))
      .map(({ number, line }) => `${id}: linha ${number} "${line}" (total ${total})`)
  })
  assert.deepEqual(outOfRange, [], 'todo número de details é inteiro de 1 até o total de linhas (nunca 0 nem negativo; analyze, junção)')
})

test('REL-FIX-072 AC4, AC5: g1 com texto ruim reprova nas asserções 3 e 4 com a mensagem de cada uma, e unquoted é lido', () => {
  const { real } = realVariants()
  const swapOnce = (from: string, to: string) => {
    assert.equal(real.split(from).length, 2, `o trecho ${JSON.stringify(from)} casa uma vez no arquivo real`)
    return real.replace(from, to)
  }
  // AC4 (a): grupo renomeado; a falha é a da asserção 3 (não a 1 nem a 2), com a mensagem inteira. Onde ampliar: g1.
  const renamed = g1Own(swapOnce('      development-minor-patch:\n', '      dev-minor-patch:\n'))
  assert.equal(
    renamed,
    '.github/dependabot.yml: o analisador não leu o grupo development-minor-patch do bloco npm de /web ' +
      '(grupos lidos: [production-minor-patch, dev-minor-patch]); indentação mudou? ' +
      'Conserto: no grupo development-minor-patch do bloco npm de /web, depois de update-types, ' +
      'acrescentar `exclude-patterns:` (8 espaços) com o item `- "@playwright/test"` (10 espaços, entre aspas); ' +
      'troca da imagem do CI em docs/runbooks/atualizacao-playwright-ci.md (story REL-FIX-010, AC2).',
    'grupo renomeado para dev-minor-patch: g1 reprova na asserção 3 (grupo development-minor-patch lido)',
  )
  // AC4 (b): multi-ecosystem-group no item /web; a falha é a da asserção 4. Onde ampliar: g1.
  const multi = g1Own(swapOnce('    open-pull-requests-limit: 5\n    groups:\n', '    open-pull-requests-limit: 5\n    multi-ecosystem-group: infra\n    groups:\n'))
  assert.equal(
    multi,
    '.github/dependabot.yml: o bloco npm de /web não pode ter multi-ecosystem-group (fora do escopo da REL-FIX-010)',
    'multi-ecosystem-group no item /web: g1 reprova na asserção 4',
  )
  // AC5: o cálculo de unquoted (a asserção 6 do g1 fica atrás da 2, D1 da story). Onde ampliar: analyze (unquoted).
  const exclusion = '          - "@playwright/test"\n'
  const unquoted = [
    ['sem aspas', swapOnce(exclusion, '          - @playwright/test\n'), ['development-minor-patch']],
    ['aspas duplas (arquivo real)', real, []],
    ['aspas simples', swapOnce(exclusion, "          - '@playwright/test'\n"), []],
  ] as const
  for (const [id, text, expected] of unquoted) {
    assert.deepEqual(analyze(text).unquoted, expected, `exclusão ${id}: grupos com @playwright/test sem aspas em exclude-patterns (analyze, unquoted)`)
  }
})

test('REL-FIX-072 AC8: cada frase das notas de caseNote, com contexto (as duas "sem caixa" de patterns e a de exclude-patterns)', () => {
  // Texto literal de cada nota; onde ampliar: caseNote e o teste REL-FIX-040 AC4.
  const patternsNote =
    ' No grupo dev, patterns tem - "@Playwright/*", que casa @playwright/test sem caixa: o Dependabot compara sem caixa ' +
    '(WildcardMatcher, dependabot-core d516f7f). Conserto: escreva o padrão para que não case @playwright/test, ' +
    'ou exclua - "@playwright/test" (minúsculas, entre aspas).'
  const excludesNote =
    ' No grupo dev, exclude-patterns tem - "@Playwright/Test", que só exclui @playwright/test sem caixa: o teste compara ' +
    'a exclusão com caixa exata, de propósito (alarme falso aceito); não afrouxe o teste. ' +
    'Conserto: escreva - "@playwright/test" em minúsculas.'
  const cases: [string, Group, string][] = [
    ['patterns', { name: 'dev', patterns: ['"@Playwright/*"'], excludes: [] }, patternsNote],
    ['exclude-patterns', { name: 'dev', patterns: [], excludes: ['"@Playwright/Test"'] }, excludesNote],
    ['as duas', { name: 'dev', patterns: ['"@Playwright/*"'], excludes: ['"@Playwright/Test"'] }, patternsNote + excludesNote],
  ]
  for (const [id, group, expected] of cases) assert.equal(caseNote(group), expected, `caseNote, nota de ${id}: texto inteiro`)
})

// REL-FIX-082 (B-120): o número da linha que só a regra do nome recusa é a posição que `groupsOf` leu no item /web, levada
// à linha crua (contada em `\n`) por `updateItems`; vale com CR, U+2028 ou U+2029 no meio de uma linha (o `^` multilinha
// do JavaScript começa linha depois deles), com comentários de coluna 0 e com outro item npm com `groups:` antes do /web.
test('REL-FIX-082 AC1, AC2: o número da linha da regra do nome é o do texto cru com CR, U+2028 e U+2029 no meio da linha, comentários e outro item npm', () => {
  const nameRule = 'nome de grupo fora da forma (regra do nome, REL-FIX-017)'
  const indent = 'recuo inesperado (só cresce depois de chave:)'
  const repeated = 'chave repetida no mesmo mapa'
  // Sintéticas; CR, U+2028, U+2029 e U+00A0 só por escape. `docker` deixa um `- x` de 6 espaços na linha 6, fora do /web.
  const docker = 'version: 2\nupdates:\n  - package-ecosystem: docker\n    directory: /\n    labels:\n      - x\n'
  const web = '    directory: /web\n    open-pull-requests-limit: 5\n    groups:\n      - x\n      dev:\n        patterns: ["*"]\n'
  const joined = (separator: string) => `${docker}    ignore: a${separator}  - package-ecosystem: npm\n${web}`
  const hiddenWeb = '    directory: /web\u00a0\n'
  const groupTail = '      - x\n      dev:\n        patterns: ["*"]\n'
  const afterJoin = (shownSeparator: string): [number, string, string][] => [
    [7, `ignore: a${shownSeparator}  - package-ecosystem: npm`, CHAR_REASON],
    [8, 'directory: /web', repeated],
    [11, '- x', nameRule],
    [12, 'dev:', indent],
    [13, 'patterns: ["*"]', indent],
  ]
  const webTail = (first: number): [number, string, string][] => [
    [first, '- x', nameRule],
    [first + 1, 'dev:', indent],
    [first + 2, 'patterns: ["*"]', indent],
  ]
  // [caso, texto, número esperado da entrada da regra do nome, details inteiros (número, linha, motivo, na ordem)].
  // Onde ampliar: mais uma linha nesta tabela; o número vem de `updateItems` (rawAt) e `groupsOf` (unrecognizedAt).
  const samples: [string, string, number, [number, string, string][]][] = [
    ['CR2 (CR no meio da linha do item anterior)', joined('\r'), 11, afterJoin('\\u000d')],
    ['LS2 (U+2028 no lugar do CR)', joined('\u2028'), 11, afterJoin('\\u2028')],
    ['PS2 (U+2029 no lugar do CR)', joined('\u2029'), 11, afterJoin('\\u2029')],
    [
      'CR1 (CR no meio da linha do item anterior, nenhum - x fora do /web)',
      `version: 2\nupdates:\n  - package-ecosystem: docker\r  - package-ecosystem: npm\n    directory: /web\n    groups:\n${groupTail}`,
      6,
      [[3, '- package-ecosystem: docker\\u000d  - package-ecosystem: npm', CHAR_REASON], ...webTail(6)],
    ],
    [
      'CR3 (CR dentro do bloco groups: fecha o item no meio da linha de - x)',
      `${docker}  - package-ecosystem: npm\n    directory: /web\n    groups:\n      - x\r  - package-ecosystem: docker\n      dev:\n        patterns: ["*"]\n`,
      10,
      [[10, '- x\\u000d  - package-ecosystem: docker', CHAR_REASON], [10, '- x', nameRule]],
    ],
    [
      'C0 (comentário longo de coluna 0 antes de updates: e dois antes do item /web)',
      `version: 2\n# comentário longo, de coluna 0, antes de updates:\nupdates:\n# c2\n# c3\n  - package-ecosystem: npm\n${hiddenWeb}    groups:\n${groupTail}`,
      9,
      [[7, 'directory: /web\\u00a0', CHAR_REASON], ...webTail(9)],
    ],
    [
      'C4 (quatro comentários de coluna 0 antes de groups:)',
      `version: 2\nupdates:\n  - package-ecosystem: npm\n${hiddenWeb}    ignore:\n      - x\n# c1\n# c2\n# c3\n# c4\n    groups:\n${groupTail}`,
      12,
      [[4, 'directory: /web\\u00a0', CHAR_REASON], ...webTail(12)],
    ],
    [
      'N2 (item npm /docs com groups: e - x antes do item /web)',
      `version: 2\nupdates:\n  - package-ecosystem: npm\n    directory: /docs\n    groups:\n      - x\n  - package-ecosystem: npm\n${hiddenWeb}    open-pull-requests-limit: 5\n    target-branch: main\n    groups:\n${groupTail}`,
      12,
      [[8, 'directory: /web\\u00a0', CHAR_REASON], ...webTail(12)],
    ],
  ]
  for (const [id, text, expected, details] of samples) {
    const read = analyze(text).details
    const nameNumbers = read.filter(({ reason }) => reason === nameRule).map(({ number }) => number)
    assert.deepEqual(
      nameNumbers,
      [expected],
      `${id}: uma entrada da regra do nome, na linha ${expected} do texto cru (lidas: [${nameNumbers.join(', ')}]); o número sai da posição que groupsOf leu, mapeada por updateItems (analyze, junção)`,
    )
    assert.deepEqual(
      read.map(({ number, line, reason }) => [number, line, reason]),
      details,
      `${id}: número, linha e motivo de cada entrada de details, na ordem (analyze, junção; onde ampliar: a tabela deste teste)`,
    )
    const total = text.split('\n').length
    const outOfRange = read.filter(({ number }) => !(Number.isInteger(number) && number >= 1 && number <= total)).map(({ number }) => number)
    assert.deepEqual(outOfRange, [], `${id}: todo número de details é inteiro de 1 até ${total} (nunca 0 nem NaN; analyze, junção)`)
  }
})

// REL-FIX-082 (B-120): `ownMessage` tira da falha só o sufixo que o Node gera para os mesmos valores e exige uma linha só.
test('REL-FIX-082 AC4: ownMessage tira só o sufixo do Node e recusa mensagem com quebra de linha ou sem o sufixo', () => {
  const failureOf = (run: () => void) => {
    try {
      run()
    } catch (error) {
      assert.ok(error instanceof assert.AssertionError, `a asserção reprova com AssertionError: ${String(error)}`)
      return error
    }
    throw new Error('a asserção do caso não reprovou')
  }
  // Onde ampliar: ownMessage (o sufixo vem de new assert.AssertionError com os mesmos actual, expected e operator).
  const accepted: [string, () => void][] = [
    ['assert.equal', () => assert.equal(0, 1, 'texto')],
    ['assert.deepEqual', () => assert.deepEqual(['a'], [], 'texto')],
    ['assert.ok', () => assert.ok(false, 'texto')],
  ]
  for (const [id, run] of accepted) assert.equal(ownMessage(failureOf(run)), 'texto', `${id}: ownMessage devolve só a mensagem própria (ownMessage)`)
  for (const own of ['texto\nextra', 'texto\n\nextra']) {
    assert.throws(
      () => ownMessage(failureOf(() => assert.equal(0, 1, own))),
      /quebra de linha/,
      `mensagem própria ${JSON.stringify(own)}: ownMessage recusa a quebra de linha (texto depois dela não pode passar sem ser lido)`,
    )
  }
  const withoutSuffix = failureOf(() => assert.equal(0, 1, 'texto'))
  withoutSuffix.message = 'texto'
  assert.throws(() => ownMessage(withoutSuffix), /sufixo/, 'mensagem sem o sufixo do Node: ownMessage recusa (não tira o que não está lá)')
  // Ligação: g1Own entrega o erro do g1 a ownMessage, sem atalho que corte a mensagem, e os três usos passam por g1Own
  // (as mensagens do G1 de hoje são de uma linha, então um atalho passaria nos testes de comportamento).
  const source = readFileSync(import.meta.filename, 'utf8')
  const g1OwnBody = source.split('\nfunction g1Own(text: string) {\n')[1]?.split('\n}\n')[0]?.split('\n')
  assert.deepEqual(
    g1OwnBody,
    [
      '  try {',
      '    g1(text)',
      '  } catch (error) {',
      '    assert.ok(error instanceof assert.AssertionError, `g1 reprova por asserção, não por erro de código: ${String(error)}`)',
      '    return ownMessage(error)',
      '  }',
      "  return ''",
    ],
    'o corpo de g1Own entrega o erro a ownMessage (onde ampliar: g1Own e esta ligação)',
  )
  for (const use of ['\n    const message = g1Own(text)\n', '\n  const renamed = g1Own(swapOnce(', '\n  const multi = g1Own(swapOnce(']) {
    assert.equal(source.split(use).length - 1, 1, `uso de g1Own nos testes REL-FIX-072 (mensagem do G1 inteira): ${JSON.stringify(use)}`)
  }
})

// REL-FIX-096 (B-127): amostras do código novo da REL-FIX-082 (ramo de `updateItems` para texto sem `updates:`, par de
// `unrecognized` e `unrecognizedAt`, `kept`). Cada teste enumera as formas que mede; forma fora das tabelas é pendência
// de linha do plano.
test('REL-FIX-096 AC1: texto sem updates: (vazio, só comentários, só version: 2) dá webItems 0 e details vazio, sem exceção, e o G1 reprova com a mensagem inteira de (i), achados 0', () => {
  const samples: [string, string][] = [
    ['vazio', ''],
    ['só comentários, com quebra final', '# a\n# b\n'],
    ['um comentário, sem quebra final', '# a'],
    ['só comentários, um deles recuado', '# a\n  # b\n'],
    ['sem updates:, com outra chave', 'version: 2\n'],
  ]
  for (const [id, text] of samples) {
    const read = analyze(text)
    assert.equal(read.webItems.length, 0, `${id}: nenhum item /web (analyze; ramo de updateItems para texto sem updates:)`)
    assert.deepEqual(read.details, [], `${id}: details vazio (analyze; ramo de updateItems para texto sem updates:)`)
    assert.equal(
      g1Own(text),
      `${DEPENDABOT}: esperado exatamente um item npm com directory /web, achados 0${WEB_ITEM_FIX}`,
      `${id}: o G1 reprova na asserção 1 com a mensagem inteira de (i), achados 0 e sem lista de linhas (g1Own)`,
    )
  }
})

test('REL-FIX-096 AC2: duas linhas distintas da regra do nome na junção com CR (- x e - y) dão cada uma o seu número, 10 e 11, na ordem', () => {
  const nameRule = 'nome de grupo fora da forma (regra do nome, REL-FIX-017)'
  const docker = 'version: 2\nupdates:\n  - package-ecosystem: docker\n    directory: /\n    labels:\n      - x\n'
  const text = `${docker}    ignore: a\r  - package-ecosystem: npm\n    directory: /web\n    groups:\n      - x\n      - y\n      dev:\n        patterns: ["*"]\n`
  const read = analyze(text).details.filter(({ reason }) => reason === nameRule).map(({ number, line }) => [number, line])
  assert.deepEqual(
    read,
    [[10, '- x'], [11, '- y']],
    `junção com CR, - x e - y: cada linha da regra do nome com o seu número, na ordem (lidas: ${JSON.stringify(read)}; analyze, par de unrecognized e unrecognizedAt)`,
  )
})

test('REL-FIX-096 AC3: comentário #c sem espaço, recuado ou depois de tabulação antes do item /web, e # c logo acima da linha recusada depois de CR, U+2028 ou U+2029, dão - x na linha 7', () => {
  const nameRule = 'nome de grupo fora da forma (regra do nome, REL-FIX-017)'
  const shapeName = 'nome de grupo fora da forma (6 espaços, nome sozinho antes dos dois-pontos)'
  // Sintéticas; CR, tabulação, U+2028 e U+2029 só por escape. Em H1, H3 e H4 a forma do arquivo já recusa - x na linha 7
  // e a entrada da regra do nome, na mesma linha, não se repete; com Q18 (em H1), K1 (em H3 e H4) e K2 (em H4), mutantes
  // de `kept` da story REL-FIX-096, ela aparece também na linha 6 (details muda).
  const tail = '    directory: /web\n    groups:\n'
  const before = (comment: string) => `version: 2\nupdates:\n${comment}\n  - package-ecosystem: npm\n${tail}      - x\n`
  const joined = (separator: string) => `version: 2\nupdates:\n  - package-ecosystem: docker${separator}  - package-ecosystem: npm\n${tail}# c\n      - x\n`
  const docker = (shownSeparator: string): [number, string, string] => [3, `- package-ecosystem: docker${shownSeparator}  - package-ecosystem: npm`, CHAR_REASON]
  // [caso, texto, details inteiros (número, linha, motivo, na ordem)]. Onde ampliar: mais uma linha nesta tabela.
  const samples: [string, string, [number, string, string][]][] = [
    ['H1 (#c sem espaço, coluna 0, antes do item /web)', before('#c'), [[7, '- x', shapeName]]],
    ['H3 (# c com 2 espaços antes, antes do item /web)', before('  # c'), [[7, '- x', shapeName]]],
    ['H4 (tabulação e # c antes do item /web)', before('\t# c'), [[3, '\\u0009# c', CHAR_REASON], [7, '- x', shapeName]]],
    ['H2 (CR no meio da linha de docker e # c logo acima de - x)', joined('\r'), [docker('\\u000d'), [7, '- x', nameRule]]],
    ['H2-LS (U+2028 no lugar do CR)', joined('\u2028'), [docker('\\u2028'), [7, '- x', nameRule]]],
    ['H2-PS (U+2029 no lugar do CR)', joined('\u2029'), [docker('\\u2029'), [7, '- x', nameRule]]],
  ]
  for (const [id, text, details] of samples) {
    const read = analyze(text)
    assert.equal(read.webItems.length, 1, `${id}: um item /web (analyze; withoutComments tira o comentário)`)
    assert.deepEqual(
      read.details.map(({ number, line, reason }) => [number, line, reason]),
      details,
      `${id}: número, linha e motivo de cada entrada de details, na ordem; - x na linha 7 do texto cru (analyze, kept e withoutComments)`,
    )
  }
})

// REL-FIX-104 (B-145): amostras de `details` que pinam `kept` (em `updateItems`) em sete formas fora das tabelas da
// REL-FIX-082 e da REL-FIX-096: U+0085, U+000C ou U+000B antes de `# z` na linha de `version: 2`, `# c` depois de U+00A0
// ou de U+000C e linha em branco ou só de espaços, antes do item /web. U+001C ou U+3000 no lugar de U+0085 não têm amostra
// aqui (E1 e E3 da story REL-FIX-104, medidos vivos com esta tabela).
test('REL-FIX-104 AC1: U+0085, U+000C ou U+000B antes de # z na linha de version: 2, # c depois de U+00A0 ou U+000C e linha em branco ou só de espaços antes do item /web dão - x na linha 6 ou 7 do texto cru', () => {
  const shapeName = 'nome de grupo fora da forma (6 espaços, nome sozinho antes dos dois-pontos)'
  // Sintéticas; U+0085, U+000B, U+000C e U+00A0 só por escape. Nas sete a forma do arquivo recusa - x e a entrada da regra do
  // nome, na mesma linha, não se repete; com K6 (em K6), K7 (em K7 e K7v), K8 (em K8 e K8f) e X5 (em X5 e X5s), mutantes de
  // `kept` da story REL-FIX-104, soma-se uma entrada da regra do nome: na linha 7 (K6, K7), na linha 6 (K8) ou com número NaN (X5).
  const tail = '  - package-ecosystem: npm\n    directory: /web\n    groups:\n      - x\n'
  const headed = (separator: string) => `version: 2${separator}# z\nupdates:\n${tail}`
  const before = (lines: string) => `version: 2\nupdates:\n${lines}${tail}`
  // [caso, texto, details inteiros (número, linha, motivo, na ordem)]. Onde ampliar: mais uma linha nesta tabela.
  const samples: [string, string, [number, string, string][]][] = [
    ['K6 (U+0085 e # z na linha de version: 2)', headed('\u0085'), [[1, 'version: 2\\u0085# z', CHAR_REASON], [6, '- x', shapeName]]],
    ['K7 (U+000C e # z na linha de version: 2)', headed('\u000c'), [[1, 'version: 2\\u000c# z', CHAR_REASON], [6, '- x', shapeName]]],
    ['K7v (U+000B e # z na linha de version: 2)', headed('\u000b'), [[1, 'version: 2\\u000b# z', CHAR_REASON], [6, '- x', shapeName]]],
    ['K8 (U+00A0 e # c antes do item /web)', before('\u00a0# c\n'), [[3, '\\u00a0# c', CHAR_REASON], [7, '- x', shapeName]]],
    ['K8f (U+000C e # c antes do item /web)', before('\u000c# c\n'), [[3, '\\u000c# c', CHAR_REASON], [7, '- x', shapeName]]],
    ['X5 (linha em branco antes do item /web)', before('\n'), [[7, '- x', shapeName]]],
    ['X5s (linha só de espaços antes do item /web)', before('  \n'), [[7, '- x', shapeName]]],
  ]
  for (const [id, text, details] of samples) {
    const read = analyze(text)
    assert.equal(read.webItems.length, 1, `${id}: um item /web (analyze; withoutComments)`)
    assert.deepEqual(
      read.details.map(({ number, line, reason }) => [number, line, reason]),
      details,
      `${id}: número, linha e motivo de cada entrada de details, na ordem (analyze, kept)`,
    )
  }
})

// REL-FIX-118 (B-162): amostras do item /web e de `details` para o que a função única `keptLines` mantém ou tira: linha de
// um espaço e linha só de tabulação dentro do item (Q1, Q2), `# c` depois de U+00A0 ou de U+000C dentro do item (K8, K8f),
// U+0085 seguido de texto que não é comentário na linha de `version: 2` (Q10) e, da reabertura pelo gate do @qa, linha de
// dois espaços (R6), tabulação e `# c` (B-notab) e `#` no meio da linha `labels: a # b` (D-hash), dentro do item; da
// segunda reabertura, `# b` depois de U+0085, de U+000C ou de U+000B no meio da linha de labels, dentro do item (N-nel,
// N-ff, N-vt), e `updates:` na primeira linha, com `version:` depois do item e o valor na linha seguinte (U-first). O texto
// do item é conferido inteiro: é ele que muda se a função tirar ou mantiver a linha errada, e `details` confere o número
// de cada linha recusada.
test('REL-FIX-118 AC2: linha de um ou dois espaços, linha só de tabulação, # c depois de U+00A0, U+000C ou tabulação, # no meio da linha e U+0085 antes de x: 1 dão o item /web e details esperados', () => {
  const shapeName = 'nome de grupo fora da forma (6 espaços, nome sozinho antes dos dois-pontos)'
  const head = 'version: 2\nupdates:\n  - package-ecosystem: npm\n    directory: /web\n'
  const tail = '    groups:\n      - x\n'
  const item = (line: string) => `    package-ecosystem: npm\n    directory: /web\n${line}${tail}`
  // [caso, texto, item /web inteiro, details inteiros]. Sintéticas; U+0009, U+000B, U+000C, U+00A0 e U+0085 só por escape.
  const samples: [string, string, string, [number, string, string][]][] = [
    ['Q1 (linha de um espaço no item /web)', `${head} \n${tail}`, item(' \n'), [[7, '- x', shapeName]]],
    ['Q2 (linha só de tabulação no item /web)', `${head}\t\n${tail}`, item('\t\n'), [[5, '\\u0009', CHAR_REASON], [7, '- x', shapeName]]],
    ['K8 (U+00A0 e # c dentro do item /web)', `${head}\u00a0# c\n${tail}`, item(''), [[5, '\\u00a0# c', CHAR_REASON], [7, '- x', shapeName]]],
    ['K8f (U+000C e # c dentro do item /web)', `${head}\u000c# c\n${tail}`, item(''), [[5, '\\u000c# c', CHAR_REASON], [7, '- x', shapeName]]],
    ['Q10 (U+0085 e x: 1 na linha de version: 2)', `version: 2\u0085x: 1\nupdates:\n${head.slice(head.indexOf('  - '))}${tail}`, item(''), [[1, 'version: 2\\u0085x: 1', CHAR_REASON], [6, '- x', shapeName]]],
    ['R6 (linha de dois espaços no item /web)', `${head}  \n${tail}`, item('  \n'), [[7, '- x', shapeName]]],
    ['B-notab (tabulação e # c dentro do item /web)', `${head}\t# c\n${tail}`, item(''), [[5, '\\u0009# c', CHAR_REASON], [7, '- x', shapeName]]],
    ['D-hash (# no meio da linha de labels no item /web)', `${head}    labels: a # b\n${tail}`, item('    labels: a # b\n'), [[5, 'labels: a # b', REASON.value], [7, '- x', shapeName]]],
    ['N-nel (U+0085 e # b no meio da linha de labels no item /web)', `${head}    labels: a\u0085# b\n${tail}`, item('    labels: a\u0085# b\n'), [[5, 'labels: a\\u0085# b', CHAR_REASON], [7, '- x', shapeName]]],
    ['N-ff (U+000C e # b no meio da linha de labels no item /web)', `${head}    labels: a\u000c# b\n${tail}`, item('    labels: a\u000c# b\n'), [[5, 'labels: a\\u000c# b', CHAR_REASON], [7, '- x', shapeName]]],
    ['N-vt (U+000B e # b no meio da linha de labels no item /web)', `${head}    labels: a\u000b# b\n${tail}`, item('    labels: a\u000b# b\n'), [[5, 'labels: a\\u000b# b', CHAR_REASON], [7, '- x', shapeName]]],
    ['U-first (updates: na primeira linha, version: depois do item /web com o valor na linha seguinte)', `updates:\n${head.slice(head.indexOf('  - '))}${tail}version:\n  2\n`, item(''), [[5, '- x', shapeName], [7, '2', REASON.notKey]]],
  ]
  for (const [id, text, webItem, details] of samples) {
    const read = analyze(text)
    assert.deepEqual(read.webItems, [webItem], `${id}: texto do item /web inteiro (analyze, withoutComments)`)
    assert.deepEqual(
      read.details.map(({ number, line, reason }) => [number, line, reason]),
      details,
      `${id}: número, linha e motivo de cada entrada de details, na ordem (analyze, kept)`,
    )
  }
})
