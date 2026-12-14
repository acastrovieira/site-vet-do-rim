// REL-FIX-093 (D-08): o `.aiox-core/core-config.yaml` tem de ser YAML que o `ide-sync` carrega. O
// `ide-sync` lê o arquivo com o `js-yaml` (`yaml.load`) e, se a leitura lança, cai no padrão do
// script com os sete alvos ligados; arquivo vazio e raiz que não é mapa também caem no padrão, sem
// aviso. Aqui o arquivo é lido pelo pacote `yaml` (dependência direta do `web`), outro leitor,
// ajustado para chegar perto do `js-yaml`, e reprova: caractere que o `js-yaml` recusa e U+000D
// sozinho, em qualquer ponto; mais de um documento ou nenhum; erro de leitura, com chave repetida
// comparada como texto, como no `js-yaml` (`1` e `"1"` são a mesma chave); aviso (tag que não
// resolve, diretiva desconhecida, `%YAML` de outra versão); falha ao converter em objeto (alias sem
// âncora, `<<` que não aponta para mapa); e raiz que não é mapa. Fica fora de `guardrails/` porque
// importa o pacote `yaml` (`guardrails-sem-import.test.ts` só aceita `node:*` e `typescript`). Não
// confere valores nem o mapa de alvos: isso é do guardrail `ide-config-e-agents-md.test.ts`.
// Limites (medidos com `js-yaml` 4.3.2 e `yaml` 2.9.0, sem amostra que os fixe): passam aqui e o
// `js-yaml` lança `%YAML` ou `%TAG` repetida, `!!binary` com texto que não é base64, `!!merge` em
// escalar e chave repetida em que uma das duas é lista (`[a]` e `a`). Reprova a mais (o `js-yaml`
// lê): caractere de controle em comentário, U+000D sozinho dentro de aspas, no fim do arquivo ou no
// lugar de cada U+000A, `%YAML 1.0` ou `1.3`, diretiva desconhecida, `!!float` em inteiro, chave
// data repetida entre aspas, dois `<<` no mesmo mapa, linha só com TAB depois de escalar `|`, `#`
// colado depois de `{}`, `]` ou aspas, coleção em fluxo de várias linhas com TAB ou recuo 0, aspas
// de várias linhas com recuo 0, escape `\U` acima de U+10FFFF, chave com mais de 1024 caracteres e
// `--- a: 1`. A mensagem diz o tipo e a linha, nunca o texto da linha.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'
import { isScalar, parseAllDocuments } from 'yaml'

const repoRoot = resolve(import.meta.dirname, '../../..')

// Linha do primeiro caractere não imprimível para o `js-yaml` 4.3.2 (o intervalo dele, sem os
// substitutos UTF-16, que a leitura em UTF-8 não produz) ou de U+000D fora de CRLF.
function badCharLine(text: string): number | undefined {
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i)
    const control = c <= 0x08 || c === 0x0b || c === 0x0c || (c >= 0x0e && c <= 0x1f)
    const high = (c >= 0x7f && c <= 0x9f && c !== 0x85) || c === 0xfffe || c === 0xffff
    const loneCr = c === 0x0d && text.charCodeAt(i + 1) !== 0x0a
    if (control || high || loneCr) return text.slice(0, i).split('\n').length
  }
  return undefined
}

// Chave repetida como no `js-yaml`, que compara o texto da chave (`1`, `1.0` e `"1"` são a mesma).
function sameKey(a: unknown, b: unknown): boolean {
  return a === b || (isScalar(a) && isScalar(b) && String(a.value) === String(b.value))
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
    ['U+007F em valor', variant('slashPrefix: AIOX\n', 'slashPrefix: AI\u007fOX\n'), 'caractere'],
    ['U+000D sozinho e enabled repetida em gemini', variant('      enabled: false\n', '      enabled: false\r      enabled: true\n'), 'caractere'],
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
    caractere: /^caractere: linha \d+$/,
    objeto: /^objeto: falha ao converter$/,
    documentos: /^documentos: \d+$/,
    raiz: /^raiz: não é mapa$/,
  }
  for (const [label, text, kind] of samples) {
    assert.match(yamlProblem(text) ?? 'aprovado', shape[kind], label)
  }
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
  ]
  for (const [label, text] of samples) {
    assert.equal(yamlProblem(text), undefined, label)
  }
})
