// Guardrails textuais: este arquivo lê código, SQL, YAML ou JSON como texto e NÃO executa
// código de `src/`. Não conta para a cobertura (ITER-004 AC3, AC6).
// Não importa nada de `src/`, `scripts/` nem `supabase/functions/` em tempo de execução
// (só `node:*` e `typescript` para AST); conferido por guardrails-sem-import.test.ts.
// Tema: `.aiox-core/core-config.yaml` e `AGENTS.md` da raiz (REL-FIX-078, AC7). (a) cada alvo de
// `ideSync.targets` com chave em `ide.configs` tem o mesmo `enabled` (senão o `ide-sync` recria
// pastas de IDE que a ITER-006 tirou); (b) com o alvo `codex` desligado, `AGENTS.md` não aponta
// `.codex` (pasta removida). Leitura por indentação, sem parser de YAML (o pacote `yaml` não é
// permitido aqui, ver guardrails-sem-import.test.ts); só lê os dois blocos e escalares `chave: valor`.
// REL-FIX-085 (D-07), falhar fechado: em seis níveis (a raiz, `ide`, `ide.configs`, `ideSync`,
// `ideSync.targets` e o corpo de cada alvo) toda linha não ignorável no recuo do nível tem de ser
// `chave:` sem aspas, com espaço ou TAB (ou fim de linha) depois dos dois-pontos, sem repetir a chave
// no nível; o valor termina no `#` precedido de espaço ou TAB. Como o YAML: linhas partidas em
// U+000D U+000A (CRLF) ou em U+000A (LF); U+000D sozinho reprova antes, em qualquer ponto (o `js-yaml`
// parte a linha nele, o pacote `yaml` não); recuo só de espaço; linha ignorável só `[ \t]*(#.*)?`.
// Segue sem ver (limite declarado; formas medidas na story REL-FIX-095): YAML inválido em linha mais
// funda que os níveis lidos e fora de `ide.configs` e `ideSync.targets` (chave repetida em `mcp` e em
// `ideSync.validation`; linha funda sob `squadsLocation`, sob o item de `ide.selected` e sob
// `ideSync.source`; o `ide-sync` cai no padrão com tudo ligado; ver `core-config-yaml-valido.test.ts`
// (`REL-FIX-093`, D-08), que lê o arquivo com um leitor de YAML e declara os limites dele no
// cabeçalho). Âncora ou alias antes de um valor escalar na mesma linha (`&a x`, `*a`), aspas abertas,
// `? x` como valor e U+0085 ou U+3000 depois do valor: em `enabled` do corpo do alvo e nos valores de
// `ide.configs` reprovam por `readBoolean`; nas demais linhas `chave: valor` do recorte (`path`,
// `skillsPath` e `format` dos alvos, `enabled`, `source` e `redirects` de `ideSync`, as três de
// `ideSync.validation`, `mcp.enabled`, `markdownExploder` e `squadsLocation`) passam (medido na story
// REL-FIX-119; ver `core-config-yaml-valido.test.ts` (`REL-FIX-093`, D-08), que lê o arquivo com um
// leitor de YAML e declara os limites dele no cabeçalho); YAML 1.1 além do que o `js-yaml` aceita.
// A lista do que segue sem ver é das formas medidas, não de todas.
// REL-FIX-095 (D-09), RF78-04 reaberto: alvo ligado em `ideSync.targets` sem chave em `ide.configs`
// reprova, no arquivo real e nas amostras do teste REL-FIX-095 (alvo novo ligado, `gemini` tirado de
// `ide.configs` e ligado, `kimi` ligado); o teste (a) só compara alvo com chave nos dois. A regra não
// acusa, por serem estado e não divergência (amostras no mesmo teste, que passam): alvo desligado sem
// chave em `ide.configs`
// (no recorte, `kimi`), chave em `ide.configs` sem alvo (no recorte, `vscode`, `zed` e
// `claude-desktop`; também uma chave nova `true`) e `claude-code` desligado nos dois.
// Custo (reprova por desenho), medido com `rejection` sobre o recorte (story REL-FIX-095), uma
// amostra por forma e nível: chave com aspas simples ou duplas, `? chave`, âncora `&a` ou tag `!!str`
// ou `!t` antes da chave, ponto no nome e `<<: {}`, numa linha nova no recuo de cada um dos seis níveis
// (o corpo medido é o do alvo `codex`), com o bloco e a linha na mensagem; BOM ou diretiva `%YAML 1.2`
// na primeira linha e o arquivo inteiro em fluxo com o `{` na coluna 0 (numa linha ou em várias), com
// o bloco `(raiz)` e a linha; corpo do alvo `codex` em fluxo na linha de baixo, com o `{` no recuo do
// corpo (numa linha, ou em duas com a segunda no mesmo recuo), com o bloco do alvo e a primeira linha
// do fluxo. Coleção em fluxo (`{`, `[`, `{` seguido de comentário ou `{` com outro `{` dentro) depois
// de `ide:`, `configs:`, `ideSync:`, `targets:` ou do nome do alvo `codex`, medida na story
// REL-FIX-095, em LF e em CRLF. Com a abertura na linha da chave depois de um espaço, o que segue
// vale também para
// o nome de cada um dos 7 alvos do recorte (`claude-code`, `codex`, `gemini`, `github-copilot`,
// `cursor`, `antigravity` e `kimi`), numa linha e em várias linhas com o miolo no recuo da chave mais 1
// ou mais 2, e para `[` seguido de comentário em várias linhas (medido na story REL-FIX-105). Com a
// abertura na mesma linha da chave (depois de um espaço, dois espaços, TAB, espaço e TAB, âncora `&a`
// ou tag `!t`, `!!map`, `!!seq` ou `!!str`): numa linha, o nível dá só o bloco que falta (por exemplo
// `core-config.yaml sem ide.configs`) e o alvo dá o bloco e o nome do alvo, sem a linha; em várias
// linhas com o miolo mais fundo que a chave, dá o mesmo quando o fecho (`}` ou `]`) fica mais fundo
// que a chave, o bloco de cima e a linha do fecho quando o fecho fica no recuo da chave (amostras F3 e
// G1 no AC4), e o bloco lido que começa na coluna do fecho e a linha do fecho quando o fecho fica mais
// raso que a chave numa dessas colunas (coluna 0: `(raiz)`; coluna 2, abaixo do alvo: `ideSync`). Com
// `{` ou `[` e o fluxo inteiro numa linha só, logo abaixo da chave e mais fundo que ela (recuo da chave
// mais 1 ou mais 2): se depois dos dois-pontos da chave não há nada, ou há dois espaços, um TAB ou um
// comentário, o nível dá o próprio bloco e a linha do fluxo (por exemplo `bloco ide.configs:` e a
// linha) e o alvo dá o bloco do alvo e a linha do fluxo; se há âncora `&a` ou tag `!t`, dá o mesmo que
// com a abertura na linha da chave, numa linha. Com o miolo no recuo da chave mais 1 ou mais 2 e o
// fecho numa coluna sem bloco, mais rasa que a chave (coluna 1 abaixo de `configs:` ou `targets:`; 1 ou
// 3 abaixo do nome do alvo), dá `recuo fora do nível` no bloco lido que contém a coluna (`ide`,
// `ideSync` ou, na coluna 3, `ideSync.targets`) e a linha do fecho. Com o mesmo miolo, o fecho com TAB
// no começo da linha dá o mesmo que o fecho na coluna 0, e o fecho com espaços no recuo da chave e
// depois TAB, o mesmo que o fecho no recuo da chave (a linha na mensagem mostra o TAB como `\u{9}`).
// Com a abertura na linha da chave (depois de um dos separadores listados acima para ela), o miolo
// no recuo dela e o fecho mais fundo que ela, cada linha do miolo é lida como filha do bloco de cima,
// com a regra do nível, e a primeira linha desse bloco que a regra reprova dá a mensagem: fora de
// `chave: valor` sem aspas, o bloco de cima e a linha; chave repetida (inclusive chave do miolo igual
// a outra do bloco de cima ou do próprio miolo), `bloco <o de cima>: chave <nome> repetida`. Se
// nenhuma reprova, `{` e `[` dão o mesmo que com o miolo mais fundo (formas medidas na story
// REL-FIX-119, miolo de uma a três linhas). Com outra coleção
// (`{` ou `[`) aninhada no miolo, em dois ou três níveis, inclusive no alvo `codex` e com `{` dentro na
// linha da chave, as formas medidas na story REL-FIX-119 dão o bloco que falta numa linha e, em várias,
// o bloco de cima e a linha do primeiro fecho no recuo da chave.
// Com `{` ou `[` e o fluxo inteiro numa linha só, logo abaixo da chave, no recuo dela ou até 2 colunas
// mais raso (depois dos dois-pontos nada, dois espaços, TAB, comentário, âncora `&a` ou tag `!t`,
// `!!map`, `!!seq` ou `!!str`), dá a linha do fluxo e, pela coluna dela: na 0, `fora de "chave: valor"`
// em `(raiz)`; na 2, `fora de "chave: valor"` em `ide` (abaixo de `configs:`) ou em `ideSync` (abaixo
// de `targets:` ou do nome do alvo); na 4 (abaixo do nome do alvo), `fora de "chave: valor"` em
// `ideSync.targets`; na 1, `recuo fora do nível` em `ide` (abaixo de `configs:`) ou em `ideSync`
// (abaixo de `targets:`); na 3 (abaixo do nome do alvo), `recuo fora do nível` em `ideSync.targets`.
// Com o fluxo de várias linhas que começa na linha de baixo (`{` ou `[` sozinho, no recuo da chave ou
// até 2 colunas mais fundo ou mais raso, o miolo mais fundo que ele e o fecho com espaços em qualquer
// coluna até 3 além da chave; os mesmos separadores), a mensagem cita a abertura ou o fecho: o que fica
// no grupo de colunas mais raso (0; 1 e 2; 3 e 4; 5 em diante), a abertura se os dois ficam no mesmo
// grupo; com âncora ou tag depois dos dois-pontos e a abertura e o fecho mais fundos que a chave, não
// cita linha e dá o mesmo que a abertura na linha da chave, numa linha.
// Fica sem frase aqui, como limite aceito na story REL-FIX-119 (sem regra curta): a mensagem com a
// abertura na linha da chave e o miolo no recuo da chave ou mais raso, fora do caso descrito acima, e o
// bloco que a mensagem cita no fluxo de várias linhas que começa na linha de baixo (salvo o corpo do
// alvo `codex` do parágrafo de custo). Essas formas, medidas nas stories REL-FIX-105 e REL-FIX-119,
// reprovam, em LF e em CRLF.
// U+000D sozinho nas posições das amostras do AC4 (num comentário, no recuo de um alvo, no fim de
// `format:` e no lugar de cada U+000A), só o número da linha.
// As amostras dos testes REL-FIX-085 e REL-FIX-095 partem de um recorte do core-config.yaml embutido
// aqui (CORE_CONFIG_RECORTE), não do arquivo real; o arquivo real segue lido pelos dois testes da
// REL-FIX-078, pelo AC5 e pelo teste REL-FIX-095 (os dois leitores o aprovam e `claude-code` está nos
// dois mapas). Trocar o arquivo real pelo recorte nesses testes, em um deles ou nos quatro, deixa este
// arquivo verde (medido na story REL-FIX-105).
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const testsUnitDir = resolve(import.meta.dirname, '..')
const repoRoot = resolve(testsUnitDir, '../../..')

const coreConfig = readFileSync(resolve(repoRoot, '.aiox-core/core-config.yaml'), 'utf8')
const agentsMd = readFileSync(resolve(repoRoot, 'AGENTS.md'), 'utf8')

const isIgnorable = (line: string) => /^[ \t]*(#.*)?$/.test(line)
const indentOf = (line: string) => line.length - line.replace(/^ +/, '').length

// Linhas filhas de `key:` (que deve aparecer uma única vez com o recuo `indent` em `lines`).
function childBlock(lines: string[], key: string, indent: number): string[] | undefined {
  const escaped = key.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&')
  const header = new RegExp(`^ {${indent}}${escaped}:\\s*(#.*)?$`)
  const starts = lines.flatMap((line, index) => (header.test(line) ? [index] : []))
  if (starts.length === 0) return undefined
  assert.equal(starts.length, 1, `chave ${key} repetida no recuo ${indent}`)
  const block: string[] = []
  for (const line of lines.slice(starts[0] + 1)) {
    if (isIgnorable(line)) continue
    if (indentOf(line) <= indent) break
    block.push(line)
  }
  return block
}

// Linha ofensora com o que não é ASCII visível como escape (TAB, CR, NBSP e BOM ficam visíveis).
const show = (line: string) =>
  line.replace(/[^\x20-\x7e]/gu, (char) => `\\u{${char.codePointAt(0)?.toString(16)}}`)

// Filhos diretos de um bloco: nome da chave -> valor escalar ('' se a chave abre sub-bloco).
// REL-FIX-085: `name` vai na mensagem; linha mais funda que o nível só é aceita (e avaliada no seu
// próprio nível) com `deeper`; recuo menor, linha fora da forma ou chave repetida reprova.
function directChildren(
  block: string[],
  name: string,
  deeper = false,
): { indent: number; entries: Map<string, string> } {
  const indent = block.length > 0 ? indentOf(block[0]) : 0
  const entries = new Map<string, string>()
  for (const raw of block) {
    const line = raw.replace(/[ \t]+$/, '')
    if (deeper && indentOf(line) > indent) continue
    assert.ok(indentOf(line) === indent, `bloco ${name}: recuo fora do nível: ${show(line)}`)
    const match = /^ *([A-Za-z0-9_-]+):(?:[ \t]+(.*))?$/.exec(line)
    assert.ok(match, `bloco ${name}: fora de "chave: valor" sem aspas: ${show(line)}`)
    assert.ok(!entries.has(match[1]), `bloco ${name}: chave ${match[1]} repetida`)
    const value = match[2] ?? ''
    const comment = /(?:^|[ \t])#/.exec(value)
    entries.set(match[1], (comment ? value.slice(0, comment.index) : value).replace(/[ \t]+$/, ''))
  }
  return { indent, entries }
}

function readBoolean(raw: string | undefined, label: string): boolean {
  assert.ok(raw === 'true' || raw === 'false', `${label} não é true/false: ${raw}`)
  return raw === 'true'
}

// Partição como o YAML: `\r\n`, `\r` sozinho ou `\n` (REL-FIX-085 AC4b).
const yamlLines = (text: string) => text.split(/\r\n|\r|\n/)

// U+000D sozinho (não seguido de U+000A) reprova antes da partição, em qualquer ponto do texto: o
// `js-yaml` (o leitor do `ide-sync`) parte a linha nele e o pacote `yaml` não (TEST-RF85-03).
function rejectLoneCr(text: string): void {
  const lone = /\r(?!\n)/.exec(text)
  if (lone) assert.fail(`U+000D sozinho na linha ${yamlLines(text.slice(0, lone.index)).length} (o js-yaml parte a linha nele, o pacote yaml não)`)
}

function ideConfigs(text = coreConfig): Map<string, boolean> {
  rejectLoneCr(text)
  const lines = yamlLines(text)
  directChildren(lines.filter((line) => !isIgnorable(line)), '(raiz)', true)
  const ide = childBlock(lines, 'ide', 0)
  assert.ok(ide, 'core-config.yaml sem o bloco ide:')
  const configs = childBlock(ide, 'configs', directChildren(ide, 'ide', true).indent)
  assert.ok(configs && configs.length > 0, 'core-config.yaml sem ide.configs')
  const result = new Map<string, boolean>()
  for (const [name, raw] of directChildren(configs, 'ide.configs').entries) {
    result.set(name, readBoolean(raw, `ide.configs.${name}`))
  }
  return result
}

function ideSyncTargets(text = coreConfig): Map<string, boolean> {
  rejectLoneCr(text)
  const lines = yamlLines(text)
  directChildren(lines.filter((line) => !isIgnorable(line)), '(raiz)', true)
  const ideSync = childBlock(lines, 'ideSync', 0)
  assert.ok(ideSync, 'core-config.yaml sem o bloco ideSync:')
  const targets = childBlock(ideSync, 'targets', directChildren(ideSync, 'ideSync', true).indent)
  assert.ok(targets && targets.length > 0, 'core-config.yaml sem ideSync.targets')
  const { indent, entries } = directChildren(targets, 'ideSync.targets', true)
  const result = new Map<string, boolean>()
  for (const name of entries.keys()) {
    assert.ok(entries.get(name) === '', `bloco ideSync.targets: alvo ${name} com valor na linha do nome`)
    const target = childBlock(targets, name, indent)
    assert.ok(target, `ideSync.targets.${name} sem corpo`)
    const enabled = directChildren(target, `ideSync.targets.${name}`).entries.get('enabled')
    result.set(name, readBoolean(enabled, `ideSync.targets.${name}.enabled`))
  }
  return result
}

test('REL-FIX-078 AC7 (a): ideSync.targets[alvo].enabled === ide.configs[alvo] em todo alvo com chave nos dois', () => {
  const configs = ideConfigs()
  const targets = ideSyncTargets()
  const shared = [...targets.keys()].filter((name) => configs.has(name))
  // Controle de vacuidade: sem `claude-code` nos dois blocos a comparação não prova nada.
  assert.ok(shared.includes('claude-code'), `alvos comparados: ${shared.join(', ') || '(nenhum)'}`)
  const divergent = shared
    .filter((name) => targets.get(name) !== configs.get(name))
    .map((name) => `${name}: ideSync ${targets.get(name)} x ide.configs ${configs.get(name)}`)
  assert.deepEqual(divergent, [])
})

test('REL-FIX-078 AC7 (b): com o alvo codex desligado, AGENTS.md não aponta .codex', () => {
  const codexEnabled = ideSyncTargets().get('codex')
  if (codexEnabled === true) return
  const offending = agentsMd
    .split(/\r?\n/)
    .map((line, index) => ({ line, number: index + 1 }))
    .filter(({ line }) => line.includes('.codex'))
    .map(({ line, number }) => `AGENTS.md:${number}: ${line.trim()}`)
  assert.deepEqual(offending, [])
})

// --- REL-FIX-085 (D-07): amostras = o recorte embutido abaixo com UM trecho trocado. --------------

// Recorte fiel do `.aiox-core/core-config.yaml` de 2026-12-12 (linhas 1, 45 a 61, 309 a 347 e 396),
// base das amostras (TEST-RF85-04): editar o arquivo real não mexe nas amostras.
const CORE_CONFIG_RECORTE = [
  'markdownExploder: true',
  'ide:',
  '  # ITER-006 (AC15, D3): só a IDE em uso (Claude Code); as pastas das outras IDEs',
  '  # saíram do repositório e seus alvos de sincronização estão desligados abaixo.',
  '  selected:',
  '    - claude-code',
  '  configs:',
  '    vscode: false',
  '    codex: false',
  '    gemini: false',
  '    cursor: false',
  '    zed: false',
  '    claude-desktop: false',
  '    claude-code: true',
  '    github-copilot: false',
  '    antigravity: false',
  'mcp:',
  '  enabled: true',
  'ideSync:',
  '  enabled: true',
  '  source: .aiox-core/development/agents',
  '  targets:',
  '    claude-code:',
  '      enabled: true',
  '      path: .claude/commands/AIOX/agents',
  '      skillsPath: .claude/skills',
  '      format: full-markdown-yaml',
  '    codex:',
  '      enabled: false',
  '      path: .codex/agents',
  '      format: full-markdown-yaml',
  '    gemini:',
  '      enabled: false',
  '      path: .gemini/rules/AIOX/agents',
  '      format: full-markdown-yaml',
  '    # REL-FIX-078 (D3 da ITER-006): .github/agents segue versionado, sem sync, ate o dono decidir o Copilot.',
  '    github-copilot:',
  '      enabled: false',
  '      path: .github/agents',
  '      format: github-copilot',
  '    cursor:',
  '      enabled: false',
  '      path: .cursor/rules/agents',
  '      format: condensed-rules',
  '    antigravity:',
  '      enabled: false',
  '      path: .antigravity/rules/agents',
  '      format: cursor-style',
  '    kimi:',
  '      enabled: false',
  '      path: .kimi/skills',
  '      format: kimi-skill',
  '  redirects: {}',
  '  validation:',
  '    strictMode: true',
  '    failOnDrift: true',
  '    failOnOrphaned: false',
  'squadsLocation: squads',
  '',
].join('\n')

// Troca `from` (que tem de aparecer uma única vez em `base`) por `to`.
function variant(from: string, to: string, base = CORE_CONFIG_RECORTE): string {
  const count = base.split(from).length - 1
  assert.equal(count, 1, `amostra que troca ${show(from)}: o trecho aparece ${count} vez(es) no recorte embutido CORE_CONFIG_RECORTE (atualize essa amostra ou o recorte)`)
  return base.replace(from, () => to)
}

// Trecho do recorte embutido de `start` (inclusive) até `end` (exclusive).
function section(start: string, end: string): string {
  const begin = CORE_CONFIG_RECORTE.indexOf(start)
  return begin < 0 ? '' : CORE_CONFIG_RECORTE.slice(begin, CORE_CONFIG_RECORTE.indexOf(end, begin + start.length))
}

// REL-FIX-095 (D-09, RF78-04): alvos ligados em `ideSync.targets` sem chave em `ide.configs`; alvo
// com a chave fica com o teste (a).
function unpairedEnabled(configs: Map<string, boolean>, targets: Map<string, boolean>): string[] {
  return [...targets.keys()]
    .filter((name) => targets.get(name) === true && !configs.has(name))
    .map((name) => `${name}: ligado em ideSync.targets sem chave em ide.configs`)
}

// Veredito sobre um texto: a primeira reprovação dos dois leitores, ou a divergência que o teste (a)
// acusaria e o alvo ligado sem chave que o teste REL-FIX-095 acusaria; '' quando o texto passa.
function rejection(text: string): string {
  try {
    const configs = ideConfigs(text)
    const targets = ideSyncTargets(text)
    const divergent = [...targets.keys()]
      .filter((name) => configs.has(name) && targets.get(name) !== configs.get(name))
      .map((name) => `${name}: ideSync ${targets.get(name)} x ide.configs ${configs.get(name)}`)
    return [...divergent, ...unpairedEnabled(configs, targets)].join('; ')
  } catch (error) {
    return error instanceof Error ? error.message : String(error)
  }
}

type Sample = { id: string; text: string; expect: string[] }

// Amostras que não reprovaram, ou reprovaram sem algum trecho esperado na mensagem.
function unrejected(samples: Sample[]): string[] {
  return samples.flatMap(({ id, text, expect }) => {
    const message = rejection(text)
    if (message === '') return [`${id}: passou`]
    const missing = expect.filter((fragment) => !message.includes(fragment))
    return missing.length === 0 ? [] : [`${id}: mensagem sem ${missing.join(' / ')}: ${message}`]
  })
}

const GEMINI_TARGET = '    gemini:\n      enabled: false\n'
const GEMINI_CONFIG = '    gemini: false\n'
const SQUADS = 'squadsLocation: squads'
const REDIRECTS = '  redirects: {}\n'
const IDESYNC_HEAD = 'ideSync:\n  enabled: true\n  source: .aiox-core/development/agents\n  targets:\n'

test('REL-FIX-085 AC1: linha fora de "chave: valor" sem aspas reprova em ideSync.targets e ide.configs', () => {
  const samples: Sample[] = [
    { id: 'RF78-01a', text: variant(GEMINI_TARGET, '    "gemini":\n      enabled: true\n'), expect: ['bloco ideSync.targets:', '"gemini":'] },
    { id: 'RF78-01b', text: variant(GEMINI_TARGET, "    'gemini':\n      enabled: true\n"), expect: ['bloco ideSync.targets:', "'gemini':"] },
    { id: 'RF78-01c', text: variant('    github-copilot:\n', "    'github-copilot':\n"), expect: ['bloco ideSync.targets:', "'github-copilot':"] },
    { id: 'F1', text: variant(GEMINI_TARGET, '    gemini :\n      enabled: true\n'), expect: ['bloco ideSync.targets:', 'gemini :'] },
    { id: 'F10', text: variant(GEMINI_TARGET, '    ? gemini\n    : enabled: true\n'), expect: ['bloco ideSync.targets:', '? gemini'] },
    { id: 'F13a', text: variant(GEMINI_CONFIG, '    "gemini": true\n'), expect: ['bloco ide.configs:', '"gemini": true'] },
    { id: 'F13b', text: variant(GEMINI_CONFIG, "    'gemini': true\n"), expect: ['bloco ide.configs:', "'gemini': true"] },
    { id: 'F19', text: variant(GEMINI_TARGET, '    gemini:\n      enabled:false\n'), expect: ['bloco ideSync.targets.gemini:', 'enabled:false'] },
    {
      id: 'F23',
      text: variant(IDESYNC_HEAD, `x-ext: &ext\n  vscode:\n    enabled: true\n${IDESYNC_HEAD}    <<: *ext\n`),
      expect: ['bloco ideSync.targets:', '<<: *ext'],
    },
    { id: 'F24', text: variant(GEMINI_CONFIG, '    gemini : true\n'), expect: ['bloco ide.configs:', 'gemini : true'] },
    // TAB no recuo: para o YAML a linha começa na coluna 0, então quem reprova é a raiz.
    { id: 'F26', text: variant(GEMINI_TARGET, '    gemini:\n\tenabled: false\n'), expect: ['bloco (raiz):', '\\u{9}enabled: false'] },
    // Reforço do @dev (mutantes próprios; js-yaml 4.3.2 lança nos três: o ide-sync liga tudo).
    { id: 'R1 recuo menor no corpo', text: variant(GEMINI_TARGET, `${GEMINI_TARGET}     path: x\n`), expect: ['bloco ideSync.targets.gemini: recuo fora do nível:', 'path: x'] },
    { id: 'R2 linha mais funda em ide.configs', text: variant('    vscode: false\n', '    vscode: false\n      x: 1\n'), expect: ['bloco ide.configs: recuo fora do nível:', 'x: 1'] },
    { id: 'R3 NBSP antes do # no nome do alvo', text: variant(GEMINI_TARGET, '    gemini: \u{00A0}# c\n      enabled: false\n'), expect: ['bloco ideSync.targets: alvo gemini com valor'] },
    // TEST-RF85-01 (mutante Q10, prefixo `? ` aceito): chave complexa e valor na mesma linha.
    { id: 'Q10 ? gemini: false em ide.configs', text: variant(GEMINI_CONFIG, '    ? gemini: false\n'), expect: ['bloco ide.configs: fora de "chave: valor" sem aspas:', '? gemini: false'] },
  ]
  assert.deepEqual(unrejected(samples), [])
})

test('REL-FIX-085 AC2: chave repetida no mesmo bloco reprova citando o bloco e a chave', () => {
  const samples: Sample[] = [
    { id: 'RF78-02a', text: variant(GEMINI_TARGET, '    gemini:\n      enabled: true\n      enabled: false\n'), expect: ['bloco ideSync.targets.gemini: chave enabled repetida'] },
    { id: 'RF78-02b', text: variant(GEMINI_TARGET, '    gemini:\n      enabled: false\n      enabled: true\n'), expect: ['bloco ideSync.targets.gemini: chave enabled repetida'] },
    { id: 'F16', text: variant(GEMINI_TARGET, '    gemini:\n      enabled: true\n      # c\n      enabled: false\n'), expect: ['bloco ideSync.targets.gemini: chave enabled repetida'] },
    { id: 'F17', text: variant('      path: .codex/agents\n', '      path: a\n      path: b\n'), expect: ['bloco ideSync.targets.codex: chave path repetida'] },
    { id: 'F14a', text: variant(GEMINI_CONFIG, `${GEMINI_CONFIG}    gemini: true\n`), expect: ['bloco ide.configs: chave gemini repetida'] },
    { id: 'F14b', text: variant(GEMINI_CONFIG, `    gemini: true\n${GEMINI_CONFIG}`), expect: ['bloco ide.configs: chave gemini repetida'] },
    // F12: alvo repetido sem aspas (só a repetição pega) e com aspas (a forma pega primeiro).
    { id: 'F12', text: variant(GEMINI_TARGET, `${GEMINI_TARGET}    gemini:\n      enabled: true\n`), expect: ['bloco ideSync.targets: chave gemini repetida'] },
    { id: 'F12 com aspas', text: variant(GEMINI_TARGET, `${GEMINI_TARGET}    "gemini":\n      enabled: true\n`), expect: ['bloco ideSync.targets:', '"gemini":'] },
  ]
  assert.deepEqual(unrejected(samples), [])
})

test('REL-FIX-085 AC3: o valor termina no # precedido de espaço ou TAB, como o YAML lê', () => {
  const samples: Sample[] = [
    { id: 'F20', text: variant(GEMINI_TARGET, '    gemini:\n      enabled: false#x\n'), expect: ['ideSync.targets.gemini.enabled não é true/false: false#x'] },
    { id: 'F20b', text: variant(GEMINI_TARGET, '    gemini:\n      enabled: true#x\n'), expect: ['ideSync.targets.gemini.enabled não é true/false: true#x'] },
    // Reforço do @dev: NBSP no fim não é espaço para o YAML (js-yaml 4.3.2 lê o texto "false" + NBSP: ligado).
    { id: 'R4 enabled: false + NBSP', text: variant(GEMINI_TARGET, '    gemini:\n      enabled: false\u{00A0}\n'), expect: ['ideSync.targets.gemini.enabled não é true/false: false'] },
  ]
  assert.deepEqual(unrejected(samples), [])
  const f33 = variant(GEMINI_TARGET, '    gemini:\n\n      # c\n      enabled: false # ok\n')
  assert.equal(rejection(f33), '')
  assert.equal(ideSyncTargets(f33).get('gemini'), false)
})

test('REL-FIX-085 AC4: raiz, ide e ideSync seguem a mesma regra; linhas partidas e puladas como o YAML', () => {
  const samples: Sample[] = [
    { id: 'F25', text: variant(SQUADS, `${SQUADS}\n"ideSync":\n  targets:\n    gemini:\n      enabled: true`), expect: ['bloco (raiz):', '"ideSync":'] },
    { id: 'P1', text: variant(REDIRECTS, `  "targets":\n    gemini:\n      enabled: true\n${REDIRECTS}`), expect: ['bloco ideSync:', '"targets":'] },
    { id: 'P1b', text: variant(REDIRECTS, `  targets :\n    gemini:\n      enabled: true\n${REDIRECTS}`), expect: ['bloco ideSync:', 'targets :'] },
    { id: 'P1c', text: variant('  configs:\n    vscode: false\n', '  "configs": {}\n  configs:\n    vscode: false\n'), expect: ['bloco ide:', '"configs": {}'] },
    {
      id: 'P1d',
      text: variant('  enabled: true\n  source: .aiox-core/development/agents\n', '  enabled: true\n  enabled: true\n  source: .aiox-core/development/agents\n'),
      expect: ['bloco ideSync: chave enabled repetida'],
    },
    { id: 'P2', text: variant(SQUADS, `${SQUADS}\n---\nx: 1`), expect: ['bloco (raiz):', '---'] },
    { id: 'P3', text: variant(SQUADS, `${SQUADS}\nmcp: {}`), expect: ['bloco (raiz): chave mcp repetida'] },
    { id: 'P4', text: variant('  targets:\n', '  targets:#x\n'), expect: ['bloco ideSync:', 'targets:#x'] },
    { id: 'P4b', text: variant('ideSync:\n', 'ideSync:#x\n'), expect: ['bloco (raiz):', 'ideSync:#x'] },
    // `\r` sozinho é quebra de linha para o YAML: o comentário esconde um alvo novo ligado.
    {
      id: 'P5',
      text: variant('    # REL-FIX-078', '    # x\r    vscode:\r      enabled: true\r      path: .vscode\r    # REL-FIX-078'),
      expect: ['U+000D sozinho na linha 36'],
    },
    { id: 'P5b', text: variant(GEMINI_TARGET, `${GEMINI_TARGET}      # x\r      enabled: true\n`), expect: ['U+000D sozinho na linha 34'] },
    // TEST-RF85-03: U+000D sozinho reprova em qualquer ponto (o js-yaml parte a linha nele, o pacote yaml não).
    { id: 'U+000D sozinho no recuo de codex', text: variant('    codex:\n', '    \rcodex:\n'), expect: ['U+000D sozinho na linha 28'] },
    { id: 'U+000D sozinho no recuo de gemini, enabled: true', text: variant(GEMINI_TARGET, '    \rgemini:\n      enabled: true\n'), expect: ['U+000D sozinho na linha 32'] },
    {
      id: 'U+000D sozinho no fim de format: antes de codex:',
      text: variant('      format: full-markdown-yaml\n    codex:\n', '      format: full-markdown-yaml\r    codex:\n'),
      expect: ['U+000D sozinho na linha 27'],
    },
    { id: 'U+000D no lugar de cada U+000A', text: CORE_CONFIG_RECORTE.replace(/\n/g, '\r'), expect: ['U+000D sozinho na linha 1'] },
    // TEST-RF85-01 (mutante Q18: cabeçalho de bloco lido com valor e os filhos embaixo).
    { id: 'Q18 targets: x', text: variant('  targets:\n', '  targets: x\n'), expect: ['core-config.yaml sem ideSync.targets'] },
    { id: 'Q18 configs: {}', text: variant('  configs:\n', '  configs: {}\n'), expect: ['core-config.yaml sem ide.configs'] },
    // TEST-RF85-01 (mutante Q28: raiz avaliada só no recuo 0): texto que começa recuado.
    { id: 'Q28 x: 1 recuado antes da primeira linha', text: variant('markdownExploder: true\n', ' x: 1\nmarkdownExploder: true\n'), expect: ['bloco (raiz): recuo fora do nível:', 'markdownExploder: true'] },
    // NBSP não é espaço para o YAML: a linha não é comentário nem linha em branco.
    { id: 'P6', text: variant('    vscode: false\n', '    vscode: false\n    \u{00A0}# x\n'), expect: ['bloco ide.configs:', '\\u{a0}# x'] },
    { id: 'P6b', text: variant(GEMINI_TARGET, `${GEMINI_TARGET}\u{00A0}\n`), expect: ['bloco (raiz):', '\\u{a0}'] },
    { id: 'P7', text: variant(SQUADS, `${SQUADS}\n? ideSync\n: {}`), expect: ['bloco (raiz):', '? ideSync'] },
    // `\u0053` aqui são seis caracteres (barra invertida, `u`, `0053`): o escape de YAML entre aspas
    // duplas da letra S.
    { id: 'P7b', text: variant(SQUADS, `${SQUADS}\n"ide\\u0053ync": {}`), expect: ['bloco (raiz):', '"ide\\u0053ync": {}'] },
    // TEST-RF85-05 (mutante Q23): reprova só por divergência, `gemini` ligado no `ideSync` e `false` em `ide.configs`.
    { id: 'DIV gemini ligado só no ideSync', text: variant(GEMINI_TARGET, '    gemini:\n      enabled: true\n'), expect: ['gemini: ideSync true x ide.configs false'] },
    // TEST-RF95-01: nível e alvo em fluxo de várias linhas com o `}` no recuo da chave dão o bloco de cima e a linha do `}`.
    {
      id: 'F3 ide.configs em fluxo, } no recuo da chave',
      text: variant(section('  configs:\n', 'mcp:\n'), '  configs: {\n    vscode: false,\n    claude-code: true\n  }\n'),
      expect: ['bloco ide: fora de "chave: valor" sem aspas:   }'],
    },
    {
      id: 'G1 alvo codex em fluxo, } no recuo do nome',
      text: variant('    codex:\n      enabled: false\n      path: .codex/agents\n      format: full-markdown-yaml\n', '    codex: {\n      enabled: false, path: .codex/agents, format: full-markdown-yaml\n    }\n'),
      expect: ['bloco ideSync.targets: fora de "chave: valor" sem aspas:     }'],
    },
  ]
  assert.deepEqual(unrejected(samples), [])
})

test('REL-FIX-085 AC5: o core-config.yaml real e as formas legítimas passam com o mesmo mapa de hoje', () => {
  const read = (text: string) =>
    JSON.stringify({ configs: [...ideConfigs(text)].sort(), targets: [...ideSyncTargets(text)].sort() })
  // Arquivo real: os dois leitores o aprovam (sem lançar) e `claude-code` está nos dois mapas.
  assert.ok(ideConfigs(coreConfig).has('claude-code'), 'core-config.yaml real: ide.configs sem claude-code')
  assert.ok(ideSyncTargets(coreConfig).has('claude-code'), 'core-config.yaml real: ideSync.targets sem claude-code')
  // Recorte embutido (o estado de 2026-12-12): 9 chaves, 7 alvos, só `claude-code` ligado.
  const configs = [...ideConfigs(CORE_CONFIG_RECORTE)]
  const targets = [...ideSyncTargets(CORE_CONFIG_RECORTE)]
  assert.equal(configs.length, 9, 'ide.configs do recorte tem 9 chaves')
  assert.equal(targets.length, 7, 'ideSync.targets do recorte tem 7 alvos')
  assert.deepEqual(configs.filter(([, on]) => on).map(([name]) => name), ['claude-code'])
  assert.deepEqual(targets.filter(([, on]) => on).map(([name]) => name), ['claude-code'])
  const today = read(CORE_CONFIG_RECORTE)

  const configsBlock = section('  configs:\n', 'mcp:\n')
  const targetsBlock = section('  targets:\n', REDIRECTS)
  const geminiBlock = section(GEMINI_TARGET, '    # REL-FIX-078')
  const withoutGemini = variant(geminiBlock, '')
  const legit: Array<[string, string]> = [
    ['F30 arquivo inteiro em CRLF', CORE_CONFIG_RECORTE.replace(/\n/g, '\r\n')],
    ['recuo de 4 em ide.configs', variant(configsBlock, configsBlock.replace(/^ {4}/gm, ' '.repeat(6)))],
    [
      'recuo de 4 em ideSync.targets (nomes e corpos)',
      variant(targetsBlock, targetsBlock.replace(/^ {6}/gm, ' '.repeat(10)).replace(/^ {4}(?=\S)/gm, ' '.repeat(6))),
    ],
    ['linha em branco e comentário em ide.configs', variant('    vscode: false\n', '    vscode: false\n\n    # c\n')],
    ['F29 comentário indentado por TAB', variant('    vscode: false\n', '    vscode: false\n\t# x\n')],
    ['F33 branco, comentário e enabled: false # ok', variant(GEMINI_TARGET, '    gemini:\n\n      # c\n      enabled: false # ok\n')],
    ['P11 enabled: false, TAB e comentário', variant(GEMINI_TARGET, '    gemini:\n      enabled: false\t# c\n')],
    ['P10 cabeçalho gemini: # c', variant(GEMINI_TARGET, '    gemini: # c\n      enabled: false\n')],
    ['P20 targets:, TAB e comentário', variant('  targets:\n', '  targets:\t# c\n')],
    ['P17 comentário na raiz e ideSync: # c', variant('ideSync:\n', '# c\nideSync: # c\n')],
    ['F28 path entre aspas', variant('      path: .gemini/rules/AIOX/agents\n', '      path: ".gemini/rules/AIOX/agents"\n')],
    [
      'ordem dos alvos trocada (gemini antes de claude-code)',
      variant('  targets:\n    claude-code:\n', `  targets:\n${geminiBlock}    claude-code:\n`, withoutGemini),
    ],
  ]
  const problems = legit.flatMap(([id, text]) => {
    try {
      return read(text) === today ? [] : [`${id}: mapa diferente do de hoje`]
    } catch (error) {
      return [`${id}: ${error instanceof Error ? error.message : String(error)}`]
    }
  })
  assert.deepEqual(problems, [])
})

// --- REL-FIX-095 (D-09): RF78-04 reaberto. ---------------------------------------------------------

test('REL-FIX-095: alvo ligado em ideSync.targets sem chave em ide.configs reprova; o core-config.yaml real passa', () => {
  assert.deepEqual(unpairedEnabled(ideConfigs(), ideSyncTargets()), [])
  const samples: Sample[] = [
    { id: 'A alvo novo zed2 ligado', text: variant(REDIRECTS, `    zed2:\n      enabled: true\n${REDIRECTS}`), expect: ['zed2: ligado em ideSync.targets sem chave em ide.configs'] },
    {
      id: 'B gemini tirado de ide.configs e ligado',
      text: variant(GEMINI_TARGET, '    gemini:\n      enabled: true\n', variant(GEMINI_CONFIG, '')),
      expect: ['gemini: ligado em ideSync.targets sem chave em ide.configs'],
    },
    { id: 'A2 kimi ligado', text: variant('    kimi:\n      enabled: false\n', '    kimi:\n      enabled: true\n'), expect: ['kimi: ligado em ideSync.targets sem chave em ide.configs'] },
    // QA-RF95-R1: divergência e alvo ligado sem chave juntos; a mensagem traz as duas.
    {
      id: 'DIV e A2 juntos',
      text: variant('    kimi:\n      enabled: false\n', '    kimi:\n      enabled: true\n', variant(GEMINI_TARGET, '    gemini:\n      enabled: true\n')),
      expect: ['gemini: ideSync true x ide.configs false', 'kimi: ligado em ideSync.targets sem chave em ide.configs'],
    },
  ]
  assert.deepEqual(unrejected(samples), [])
  // Estado, não divergência: passam.
  const state: Array<[string, string]> = [
    ['recorte (kimi desligado sem chave; vscode, zed e claude-desktop sem alvo)', CORE_CONFIG_RECORTE],
    [
      'C claude-code desligado nos dois',
      variant('    claude-code: true\n', '    claude-code: false\n', variant('    claude-code:\n      enabled: true\n', '    claude-code:\n      enabled: false\n')),
    ],
    ['D chave zed2: true em ide.configs sem alvo', variant(GEMINI_CONFIG, `${GEMINI_CONFIG}    zed2: true\n`)],
  ]
  const flagged = state.flatMap(([id, text]) => {
    const message = rejection(text)
    return message === '' ? [] : [`${id}: ${message}`]
  })
  assert.deepEqual(flagged, [])
})

// --- REL-FIX-119 (D-19): cada leitor lê a raiz; a linha citada sai sem o TAB do fim. ---------------

test('REL-FIX-119: fluxo abaixo de configs: ou targets: fechado na coluna 0 reprova pela raiz nos dois leitores', () => {
  const below = (key: string, end = '') => `  ${key}:\n    {\n      a: 1,\n      b: 2\n}${end}\n`
  const configsBlock = section('  configs:\n', 'mcp:\n')
  const root = 'bloco (raiz): fora de "chave: valor" sem aspas: }'
  // Mutantes M8 e M9 da story REL-FIX-119: um dos leitores sem a própria leitura da raiz.
  assert.throws(() => ideConfigs(variant(configsBlock, below('configs'))), { message: root })
  assert.throws(() => ideSyncTargets(variant(section('  targets:\n', REDIRECTS), below('targets'))), { message: root })
  // Mutante M4 da story REL-FIX-119: a linha citada sai sem o TAB do fim.
  assert.equal(rejection(variant(configsBlock, below('configs', '\t'))), root)
})
