// ITER-004 (AC10, D10): geração determinística dos tipos do banco a partir do
// replay LOCAL das migrations. Nada aqui fala com projeto remoto: os argumentos
// da CLI são fixos e só usam `--local`.

// Mesma versão fixada em `.github/workflows/ci.yml` (`supabase/setup-cli`).
// Um guardrail (tests/unit/guardrails/ci-workflows.test.ts) confere que os dois
// lugares não divergem. Saídas de versões diferentes da CLI podem diferir, por
// isso o script recusa outra versão.
export const PINNED_SUPABASE_CLI_VERSION = '2.107.0'

// Caminho relativo a `web/`. O arquivo escrito à mão (`src/types/database.ts`)
// continua existindo com os tipos auxiliares; a troca para importar `Database`
// deste arquivo é do @dev (AC10/AC11).
export const DEFAULT_TYPES_OUTPUT = 'src/types/database.generated.ts'

export const GENERATED_SCHEMAS = ['public']

export const GENERATED_HEADER = [
  '// ARQUIVO GERADO: NÃO EDITAR À MÃO.',
  '// Fonte: replay local de supabase/migrations (supabase db reset --local --no-seed),',
  `// gerado por \`npm --prefix web run gen:types\` com a Supabase CLI ${PINNED_SUPABASE_CLI_VERSION}`,
  `// (supabase gen types typescript --local --schema ${GENERATED_SCHEMAS.join(',')}).`,
  '// O CI (job "Database Types") regenera e falha com `git diff --exit-code` se este',
  '// arquivo divergir do schema das migrations (ITER-004 AC10).',
  '',
].join('\n')

const FORBIDDEN_REMOTE_FLAGS = ['--linked', '--project-id', '--db-url', '--project-ref']

/** Argumentos fixos de `supabase gen types`; nunca apontam para projeto remoto. */
export function buildGenTypesArgs(workdir) {
  if (typeof workdir !== 'string' || workdir.length === 0) {
    throw new Error('workdir obrigatório (raiz do repositório com supabase/config.toml).')
  }
  const args = [
    '--workdir',
    workdir,
    'gen',
    'types',
    'typescript',
    '--local',
    '--schema',
    GENERATED_SCHEMAS.join(','),
  ]
  assertLocalOnlyArgs(args)
  return args
}

export function assertLocalOnlyArgs(args) {
  const forbidden = args.find((arg) =>
    FORBIDDEN_REMOTE_FLAGS.some((flag) => arg === flag || arg.startsWith(`${flag}=`)))
  if (forbidden) {
    throw new Error(`Argumento remoto recusado: ${forbidden}. A geração de tipos é só local.`)
  }
  if (!args.includes('--local')) {
    throw new Error('A geração de tipos exige --local.')
  }
}

/** Extrai "2.107.0" de saídas como "2.107.0" ou "supabase 2.107.0". */
export function parseCliVersion(output) {
  const match = String(output).match(/(\d+\.\d+\.\d+)/)
  return match ? match[1] : null
}

/**
 * Normaliza a saída da CLI para o `git diff --exit-code` não oscilar:
 * sem BOM, LF, sem espaço no fim da linha, sem linhas em branco no início,
 * exatamente uma quebra de linha no fim e o cabeçalho fixo (sem data).
 */
export function normalizeGeneratedTypes(raw) {
  let text = String(raw)
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1)
  text = text.replace(/\r\n?/g, '\n')
  const lines = text.split('\n').map((line) => line.replace(/[ \t]+$/, ''))
  while (lines.length > 0 && lines[0] === '') lines.shift()
  while (lines.length > 0 && lines[lines.length - 1] === '') lines.pop()
  const body = lines.join('\n')
  if (!/export type Database\b/.test(body)) {
    throw new Error('Saída da CLI não contém "export type Database": geração recusada.')
  }
  if (body.startsWith(GENERATED_HEADER.trimEnd())) {
    return `${body}\n`
  }
  return `${GENERATED_HEADER}${body}\n`
}
