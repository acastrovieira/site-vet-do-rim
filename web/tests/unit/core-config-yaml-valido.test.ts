// REL-FIX-093 (D-08): o `.aiox-core/core-config.yaml` tem de ser YAML que o `ide-sync` carrega. O
// `ide-sync` lê o arquivo com o `js-yaml` (`yaml.load`) e, se a leitura lança, cai no padrão do
// script com os sete alvos ligados; arquivo vazio e raiz que não é mapa também caem no padrão, sem
// aviso. Aqui o arquivo é lido pelo pacote `yaml` (dependência direta do `web`), outro leitor, com
// `<<` ligado e chave escalar repetida comparada pelo texto do valor lido. Reprova estas formas, cada
// uma com amostra no AC2 sobre o recorte: caractere U+0001, U+0008, U+000B, U+001F, U+007F, U+FFFE ou
// U+FFFF e U+000D sozinho; mais de um documento ou nenhum; erro de leitura do `yaml` em chave
// repetida (também `1` e `"1"`, `true` e `"true"`), linha funda sob escalar, alvo na coluna 0, aspas
// abertas, `? x` como valor, U+0085 ou U+3000 depois de `{}`; aviso do `yaml` em tag que não resolve
// (`!x`, `!!int` em texto) e em `%YAML 2.0`; chave sem nome (`: valor`), chave sem `?` escrita em
// duas linhas (o texto dela ou o `:` na linha seguinte), chave que é mapa, lista ou alias; alias sem
// âncora e `<<` com escalar; raiz em lista. Fica fora de `guardrails/` porque importa o pacote `yaml`
// (`guardrails-sem-import.test.ts` só aceita `node:*` e `typescript`). Não confere valores nem o
// mapa de alvos: isso é do guardrail `ide-config-e-agents-md.test.ts`.
// A comparação com o `js-yaml` 4.3.2 é por amostras (as deste arquivo e as medidas na story
// REL-FIX-093), não prova que os dois leitores concordam: outra forma que o `js-yaml` recusa pode
// passar aqui sem amostra, e isso é pendência da D-12 (o `ide-sync` falhar fechado). Medidas que
// passam aqui e o `js-yaml` recusa: `%YAML` ou `%TAG` repetida, `!!binary` com texto que não é
// base64, `!!merge` em escalar, chaves `0b11` e `3`, chaves `2001-01-01` e `2001-01-01 00:00:00`.
// Medidas que reprovam aqui e o `js-yaml` lê (lado seguro): caractere de controle em comentário,
// U+000D sozinho dentro de aspas, no fim do arquivo, no lugar de cada U+000A ou antes de U+000D
// U+000A, `%YAML 1.0` ou `1.3`, diretiva desconhecida, `!!float` em inteiro, `!!int 0b11`, `!<!> x`,
// chave data repetida entre aspas, dois `<<` no mesmo mapa, chave única que é mapa, lista ou alias,
// `{: a}`, linha só com TAB depois de escalar `|`, `#` colado depois de `{}`, `]` ou aspas, coleção
// em fluxo de várias linhas com TAB ou recuo 0, aspas de várias linhas com recuo 0, escape `\U`
// acima de U+10FFFF, chave com mais de 1024 caracteres e `--- a: 1`. A mensagem diz o tipo e a
// linha, nunca o texto da linha.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'
import { CST, Parser, isNode, isScalar, parseAllDocuments, visit } from 'yaml'
import type { Document } from 'yaml'

const repoRoot = resolve(import.meta.dirname, '../../..')

// Número da linha (1 em diante) do deslocamento `offset` no texto.
function lineAt(text: string, offset: number): number {
  return text.slice(0, offset).split('\n').length
}

// Linha do primeiro caractere do intervalo que o `js-yaml` 4.3.2 trata como não imprimível (sem os
// substitutos UTF-16, que a leitura em UTF-8 não produz) ou de U+000D fora de CRLF.
function badCharLine(text: string): number | undefined {
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i)
    const control = c <= 0x08 || c === 0x0b || c === 0x0c || (c >= 0x0e && c <= 0x1f)
    const high = (c >= 0x7f && c <= 0x9f && c !== 0x85) || c === 0xfffe || c === 0xffff
    const loneCr = c === 0x0d && text.charCodeAt(i + 1) !== 0x0a
    if (control || high || loneCr) return lineAt(text, i)
  }
  return undefined
}

// Chave escalar repetida comparada pelo texto do valor que o `yaml` leu: `1`, `1.0` e `"1"` contam
// como a mesma chave, e o `js-yaml` 4.3.2 também lança nas três (amostra de `1` e `"1"` no AC2).
function sameKey(a: unknown, b: unknown): boolean {
  return a === b || (isScalar(a) && isScalar(b) && String(a.value) === String(b.value))
}

// Linha do primeiro problema de chave que o `yaml` lê sem erro e o `js-yaml` 4.3.2 recusa nas amostras
// do AC2: par sem chave (`: valor` sem `?`), chave sem `?` escrita em mais de uma linha (quebra no
// texto da chave ou antes do `:`, lidas no analisador do `yaml`) e chave que não é escalar (mapa,
// lista ou alias).
function keyProblemLine(text: string, doc: Document.Parsed): number | undefined {
  let offset: number | undefined
  for (const token of new Parser().parse(text)) {
    if (token.type !== 'document') continue
    CST.visit(token, (item) => {
      const sep = item.sep ?? []
      const colon = sep.findIndex((t) => t.type === 'map-value-ind')
      if (colon < 0 || item.start.some((t) => t.type === 'explicit-key-ind')) return
      const brokenKey = item.key ? CST.stringify(item.key).includes('\n') : false
      if (!item.key || brokenKey || sep.slice(0, colon).some((t) => t.type === 'newline')) {
        offset = item.key ? item.key.offset : sep[colon].offset
        return CST.visit.BREAK
      }
    })
    if (offset !== undefined) return lineAt(text, offset)
  }
  visit(doc, {
    Pair(_, pair) {
      if (isScalar(pair.key)) return
      offset = isNode(pair.key) && pair.key.range ? pair.key.range[0] : 0
      return visit.BREAK
    },
  })
  return offset === undefined ? undefined : lineAt(text, offset)
}

// Devolve o problema (tipo e linha quando há) ou undefined.
function yamlProblem(text: string): string | undefined {
  const charLine = badCharLine(text)
  if (charLine !== undefined) return `caractere: linha ${charLine}`
  const docs = parseAllDocuments(text, { merge: true, uniqueKeys: sameKey })
  if (docs.length !== 1) return `documentos: ${docs.length}`
  const [doc] = docs
  if (doc.errors.length > 0) return `erro: linha ${doc.errors[0].linePos?.[0].line ?? '?'}`
  if (doc.warnings.length > 0) return `aviso: linha ${doc.warnings[0].linePos?.[0].line ?? '?'}`
  const keyLine = keyProblemLine(text, doc)
  if (keyLine !== undefined) return `chave: linha ${keyLine}`
  let value: unknown
  try {
    value = doc.toJS()
  } catch {
    return 'objeto: falha ao converter'
  }
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return 'raiz: não é mapa'
  return undefined
}

// Recorte embutido (não o arquivo real): as amostras não dependem do que o arquivo real tem hoje.
const RECORTE = [
  'markdownExploder: true',
  'mcp:',
  '  enabled: true',
  '  docker_mcp:',
  '    presets:',
  '      minimal:',
  '        servers:',
  '          - context7',
  'ide:',
  '  selected:',
  '    - claude-code',
  '  configs:',
  '    gemini: false',
  '    claude-code: true',
  'slashPrefix: AIOX',
  'ideSync:',
  '  enabled: true',
  '  source: .aiox-core/development/agents',
  '  targets:',
  '    claude-code:',
  '      enabled: true',
  '      path: .claude/commands/AIOX/agents',
  '      format: full-markdown-yaml',
  '    gemini:',
  '      enabled: false',
  '      path: .gemini/rules/AIOX/agents',
  '      format: full-markdown-yaml',
  '  redirects: {}',
  'squadsLocation: squads',
  '',
].join('\n')

// Troca um trecho que aparece uma única vez no recorte.
function variant(from: string, to: string): string {
  assert.equal(RECORTE.split(from).length, 2, `trecho não aparece uma única vez: ${JSON.stringify(from)}`)
  return RECORTE.replace(from, () => to)
}

test('REL-FIX-093 AC1: o core-config.yaml real é um documento YAML sem erro que vira objeto', () => {
  const real = readFileSync(resolve(repoRoot, '.aiox-core/core-config.yaml'), 'utf8')
  assert.ok(real.split('\n').length > RECORTE.split('\n').length, 'o AC1 lê o arquivo real, não o recorte')
  assert.equal(yamlProblem(real), undefined)
  assert.equal(yamlProblem(RECORTE), undefined)
})

test('REL-FIX-093 AC2: o que faz o ide-sync cair no padrão reprova', () => {
  const samples: Array<[string, string, string]> = [
    ['chave repetida em mcp', variant('mcp:\n  enabled: true\n', 'mcp:\n  enabled: true\n  enabled: false\n'), 'erro'],
    ['chave 1 e "1" em mcp', variant('mcp:\n  enabled: true\n', 'mcp:\n  enabled: true\n  1: a\n  "1": b\n'), 'erro'],
    ['chave true e "true" em mcp', variant('mcp:\n  enabled: true\n', 'mcp:\n  enabled: true\n  true: a\n  "true": b\n'), 'erro'],
    ['linha funda sob source', variant('  source: .aiox-core/development/agents\n', '  source: .aiox-core/development/agents\n    x: 1\n'), 'erro'],
    ['linha funda sob slashPrefix', variant('slashPrefix: AIOX\n', 'slashPrefix: AIOX\n  x: 1\n'), 'erro'],
    ['alvo gemini na coluna 0', variant('    gemini:\n', 'gemini:\n'), 'erro'],
    ['aspas abertas antes de ideSync', variant('ideSync:\n', 'zz: "a\nideSync:\n'), 'erro'],
    ['aspas abertas em path', variant('      path: .gemini/rules/AIOX/agents\n', '      path: ".gemini/rules/AIOX/agents\n'), 'erro'],
    ['aspas abertas em ideSync.enabled', variant('ideSync:\n  enabled: true\n', 'ideSync:\n  enabled: "true\n'), 'erro'],
    ['? x como valor de path', variant('      path: .gemini/rules/AIOX/agents\n', '      path: ? x\n'), 'erro'],
    ['U+0085 depois de {} em redirects', variant('  redirects: {}\n', '  redirects: {}\u0085\n'), 'erro'],
    ['U+3000 depois de {} em redirects', variant('  redirects: {}\n', '  redirects: {}\u3000\n'), 'erro'],
    ['tag desconhecida em path', variant('      path: .gemini/rules/AIOX/agents\n', '      path: !x .gemini/rules/AIOX/agents\n'), 'aviso'],
    ['tag !!int em texto', variant('slashPrefix: AIOX\n', 'slashPrefix: !!int AIOX\n'), 'aviso'],
    ['diretiva %YAML 2.0', variant('markdownExploder: true', '%YAML 2.0\n---\nmarkdownExploder: true'), 'aviso'],
    ['U+0001 em valor', variant('slashPrefix: AIOX\n', 'slashPrefix: AI\u0001OX\n'), 'caractere'],
    ['U+0008 em valor', variant('slashPrefix: AIOX\n', 'slashPrefix: AI\u0008OX\n'), 'caractere'],
    ['U+000B em valor', variant('slashPrefix: AIOX\n', 'slashPrefix: AI\u000bOX\n'), 'caractere'],
    ['U+001F em valor', variant('slashPrefix: AIOX\n', 'slashPrefix: AI\u001fOX\n'), 'caractere'],
    ['U+007F em valor', variant('slashPrefix: AIOX\n', 'slashPrefix: AI\u007fOX\n'), 'caractere'],
    ['U+FFFE em valor', variant('slashPrefix: AIOX\n', 'slashPrefix: AI\ufffeOX\n'), 'caractere'],
    ['U+FFFF em valor', variant('slashPrefix: AIOX\n', 'slashPrefix: AI\uffffOX\n'), 'caractere'],
    ['U+000D sozinho e enabled repetida em gemini', variant('      enabled: false\n', '      enabled: false\r      enabled: true\n'), 'caractere'],
    ['par sem chave em ideSync', variant('  source: .aiox-core/development/agents\n', '  : .aiox-core/development/agents\n'), 'chave'],
    ['par sem chave no corpo de gemini', variant('      enabled: false\n', '      : false\n'), 'chave'],
    ['chave em fluxo escrita em duas linhas', variant('  redirects: {}\n', '  redirects: {aiox-developer\n    db-sage: data-engineer}\n'), 'chave'],
    ['chave em fluxo com : na linha seguinte', variant('  redirects: {}\n', '  redirects: {aiox-developer\n    : aiox-master}\n'), 'chave'],
    ['mapa como chave repetida em mcp', variant('mcp:\n  enabled: true\n', 'mcp:\n  enabled: true\n  ? {a: 1}\n  : x\n  ? {b: 2}\n  : y\n'), 'chave'],
    ['alias como chave repetida em mcp', variant('mcp:\n  enabled: true\n', 'mcp:\n  enabled: true\n  &k a: 1\n  *k : 2\n'), 'chave'],
    ['lista aninhada como chave em mcp', variant('mcp:\n  enabled: true\n', 'mcp:\n  enabled: true\n  ? [[a]]\n  : 1\n'), 'chave'],
    ['chave [a] e a na raiz', variant('slashPrefix: AIOX\n', '[a]: x\na: y\nslashPrefix: AIOX\n'), 'chave'],
    ['? com mapa antes de linha mais funda', variant('slashPrefix: AIOX\n', '? {a: 1}\n  x: 1\n'), 'chave'],
    ['alias sem âncora em format', variant('      format: full-markdown-yaml\n    gemini:', '      format: *x\n    gemini:'), 'objeto'],
    ['alias sem âncora em path', variant('      path: .gemini/rules/AIOX/agents\n', '      path: *x\n'), 'objeto'],
    ['<< com escalar em ide', variant('ide:\n', 'ide:\n  <<: 1\n'), 'objeto'],
    ['dois documentos', variant('squadsLocation: squads', 'squadsLocation: squads\n---\nx: 1'), 'documentos'],
    ['arquivo vazio', '', 'documentos'],
    ['raiz é lista', '- a\n- b\n', 'raiz'],
  ]
  const shape: Record<string, RegExp> = {
    erro: /^erro: linha \d+$/,
    aviso: /^aviso: linha \d+$/,
    chave: /^chave: linha \d+$/,
    caractere: /^caractere: linha \d+$/,
    objeto: /^objeto: falha ao converter$/,
    documentos: /^documentos: \d+$/,
    raiz: /^raiz: não é mapa$/,
  }
  for (const [label, text, kind] of samples) {
    assert.match(yamlProblem(text) ?? 'aprovado', shape[kind], label)
  }
  assert.equal(yamlProblem(variant('slashPrefix: AIOX\n', 'slashPrefix: AI\u0001OX\n')), 'caractere: linha 15')
  assert.equal(yamlProblem(variant('  source: .aiox-core/development/agents\n', '  : .aiox-core/development/agents\n')), 'chave: linha 18')
})

test('REL-FIX-093 AC3: formas legítimas que o js-yaml lê seguem aprovadas', () => {
  const samples: Array<[string, string]> = [
    ['CRLF no arquivo todo', RECORTE.replace(/\n/g, '\r\n')],
    ['comentário colado com espaço após o nome do alvo', variant('    gemini:\n', '    gemini: # c\n')],
    ['TAB antes do comentário do enabled', variant('      enabled: false\n', '      enabled: false\t# c\n')],
    ['comentário na linha de ideSync', variant('ideSync:\n', '# c\nideSync: # c\n')],
    ['diretiva %YAML 1.2 e --- no começo', variant('markdownExploder: true', '%YAML 1.2\n---\nmarkdownExploder: true')],
    ['BOM no começo', variant('markdownExploder: true', '\ufeffmarkdownExploder: true')],
    ['chave com aspas legítima em mcp', variant('true\nmcp:\n', 'true\n"mcp":\n')],
    ['âncora e << em ide', variant('ide:\n', 'x-a: &a\n  configs:\n    gemini: true\nide:\n  <<: *a\n')],
    ['chaves 1 e 2 em mcp', variant('mcp:\n  enabled: true\n', 'mcp:\n  enabled: true\n  1: a\n  2: b\n')],
    ['U+0085 e TAB dentro de valor com aspas', variant('slashPrefix: AIOX\n', 'slashPrefix: "AI\u0085\tOX"\n')],
    ['chave explícita com ? e escalar de bloco', variant('slashPrefix: AIOX\n', '? |\n  a\n: 1\nslashPrefix: AIOX\n')],
    ['chave explícita com ? e sem nome', variant('slashPrefix: AIOX\n', '? \n: 1\nslashPrefix: AIOX\n')],
    ['redirects em fluxo de duas linhas', variant('  redirects: {}\n', '  redirects: {aiox-developer: aiox-master,\n    db-sage: data-engineer}\n')],
  ]
  for (const [label, text] of samples) {
    assert.equal(yamlProblem(text), undefined, label)
  }
})
