// REL-FIX-098 (D-14, camadas 1 e 2). Executa .claude/hooks/block-existing-migration-edit.cjs com
// entrada sintética, em repositórios git temporários fora da árvore, e lê .claude/settings.json.
// Prova o que o script decide e o que o arquivo contém; não prova que o Claude Code carrega o
// arquivo nem que honra a decisão (isso é a tentativa registrada no gate, AC11).
// Não conta para a cobertura: o script fica fora de src/.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import {
  closeSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { after, before, test } from 'node:test'

const raizDoProjeto = resolve(import.meta.dirname, '../../..')
const hook = resolve(raizDoProjeto, '.claude/hooks/block-existing-migration-edit.cjs')
const settingsPath = resolve(raizDoProjeto, '.claude/settings.json')

const R1 =
  'Recusado pelo hook da D-14: esta migration já existe em origin/main (ou em HEAD, quando o clone não tem origin/main) e migrations são append-only (ADR-002; invariante 1 do CLAUDE.md). Crie uma migration nova com a correção. Se ela foi criada nesta branch e ainda não está no main, rode git fetch origin main e tente de novo. Transição histórica do ADR-002 só o dono faz, fora do Claude Code.'
const R2 =
  'Recusado pelo hook da D-14: não foi possível conferir se o alvo é migration já existente (entrada inválida, caminho ausente, alvo fora de repositório git, git indisponível ou erro interno). Na dúvida, o hook recusa. Não contorne por outro caminho: avise o orquestrador ou o dono.'

const DO_MAIN = '20260101000000_base.sql'
const APAGADA = '20260101000001_apagada.sql'
const DA_BRANCH = '20260201000000_branch.sql'
const NOVA = '20260301000000_nova.sql'

let base = ''
let repo = ''
let semOrigin = ''
let fora = ''
let semGit = ''
let semRepo = ''
let worktree = ''

function envLimpo() {
  const env = { ...process.env }
  for (const chave of Object.keys(env)) {
    if (chave.startsWith('GIT_')) delete env[chave]
  }
  env.GIT_CEILING_DIRECTORIES = dirname(base)
  return env
}

function git(cwd: string, args: string[]): string {
  const result = spawnSync(
    'git',
    [
      '-c',
      'user.email=teste@example.invalid',
      '-c',
      'user.name=Teste',
      '-c',
      'commit.gpgsign=false',
      '-c',
      'init.defaultBranch=main',
      ...args,
    ],
    { cwd, encoding: 'utf8', env: envLimpo() },
  )
  assert.equal(result.status, 0, result.stderr)
  return result.stdout
}

function escrever(arquivo: string, conteudo: string) {
  mkdirSync(dirname(arquivo), { recursive: true })
  writeFileSync(arquivo, conteudo)
}

type Execucao = { status: number | null; stdout: string }

function executar(entrada: string, opcoes: { semGit?: boolean } = {}): Execucao {
  const env = envLimpo()
  if (opcoes.semGit) env.PATH = semGit
  const result = spawnSync(process.execPath, [hook], { encoding: 'utf8', env, input: entrada })
  return { status: result.status, stdout: result.stdout }
}

function chamar(
  toolName: string,
  filePath: string,
  cwd: string,
  opcoes: { semGit?: boolean } = {},
): Execucao {
  return executar(JSON.stringify({ tool_name: toolName, tool_input: { file_path: filePath }, cwd }), opcoes)
}

function assertNega(execucao: Execucao, razao: string) {
  assert.equal(execucao.status, 0)
  const saida = JSON.parse(execucao.stdout)
  assert.equal(saida.hookSpecificOutput.hookEventName, 'PreToolUse')
  assert.equal(saida.hookSpecificOutput.permissionDecision, 'deny')
  assert.equal(saida.hookSpecificOutput.permissionDecisionReason, razao)
}

function assertPassa(execucao: Execucao) {
  assert.equal(execucao.status, 0)
  assert.equal(execucao.stdout, '')
}

before(() => {
  base = realpathSync(mkdtempSync(join(tmpdir(), 'hook-migration-existente-')))
  repo = join(base, 'repo')
  semOrigin = join(base, 'sem-origin')
  fora = join(base, 'fora')
  semGit = join(base, 'sem-git')
  semRepo = join(base, 'sem-repo')
  worktree = join(base, 'worktree')
  for (const pasta of [repo, semOrigin, fora, semGit, semRepo]) mkdirSync(pasta)

  git(repo, ['init', '-q'])
  escrever(join(repo, 'supabase/migrations', DO_MAIN), 'select 1;\n')
  escrever(join(repo, 'supabase/migrations', APAGADA), 'select 2;\n')
  git(repo, ['add', '-A'])
  git(repo, ['commit', '-q', '-m', 'main'])
  git(repo, ['update-ref', 'refs/remotes/origin/main', 'HEAD'])
  escrever(join(repo, 'supabase/migrations', DA_BRANCH), 'select 3;\n')
  git(repo, ['add', '-A'])
  git(repo, ['commit', '-q', '-m', 'branch'])
  rmSync(join(repo, 'supabase/migrations', APAGADA))
  escrever(join(repo, 'supabase/migrations', NOVA), 'select 4;\n')
  git(repo, ['worktree', 'add', '-q', '--detach', worktree])

  git(semOrigin, ['init', '-q'])
  escrever(join(semOrigin, 'supabase/migrations', DO_MAIN), 'select 1;\n')
  git(semOrigin, ['add', '-A'])
  git(semOrigin, ['commit', '-q', '-m', 'head'])
  escrever(join(semOrigin, 'supabase/migrations', NOVA), 'select 4;\n')

  symlinkSync(join(repo, 'supabase/migrations', DO_MAIN), join(fora, 'link.sql'))
  symlinkSync(join(repo, 'supabase/migrations'), join(fora, 'migdir'))
})

after(() => {
  rmSync(base, { recursive: true, force: true })
})

// Cenários da D2: referência origin/main, com HEAD de reserva.
test('T-D1: Edit e Write em migration do main, caminho absoluto, negam com R1', () => {
  const alvo = join(repo, 'supabase/migrations', DO_MAIN)
  assertNega(chamar('Edit', alvo, repo), R1)
  assertNega(chamar('Write', alvo, repo), R1)
})

test('T-D2: Write de migration nova, só em disco, passa', () => {
  assertPassa(chamar('Write', join(repo, 'supabase/migrations', NOVA), repo))
})

test('T-D3: Edit de migration commitada na branch, fora de origin/main, passa', () => {
  assertPassa(chamar('Edit', join(repo, 'supabase/migrations', DA_BRANCH), repo))
})

test('T-D4: sem origin/main, Edit de migration commitada em HEAD nega com R1', () => {
  assertNega(chamar('Edit', join(semOrigin, 'supabase/migrations', DO_MAIN), semOrigin), R1)
})

test('T-D5: sem origin/main, Write de migration nova passa', () => {
  assertPassa(chamar('Write', join(semOrigin, 'supabase/migrations', NOVA), semOrigin))
})

test('T-D6: Write sobre migration do main ausente do disco nega com R1', () => {
  const alvo = join(repo, 'supabase/migrations', APAGADA)
  assert.equal(existsSync(alvo), false)
  assertNega(chamar('Write', alvo, repo), R1)
})

// Burlas de caminho sobre migration que existe na referência: todas negam.
test('T-B1: supabase/tests/../migrations/<do main>, relativo, nega com R1', () => {
  assert.equal(existsSync(join(repo, 'supabase/tests')), false)
  assertNega(chamar('Edit', `supabase/tests/../migrations/${DO_MAIN}`, repo), R1)
})

test('T-B2: supabase\\migrations\\<do main>, relativo, nega com R1', () => {
  assertNega(chamar('Edit', `supabase\\migrations\\${DO_MAIN}`, repo), R1)
})

test('T-B3: Supabase/Migrations/<nome do main em maiúsculas> nega com R1', () => {
  assertNega(chamar('Edit', `Supabase/Migrations/${DO_MAIN.toUpperCase()}`, repo), R1)
})

test('T-B4: link simbólico de arquivo, fora do repositório, para a migration do main nega com R1', () => {
  assertNega(chamar('Edit', join(fora, 'link.sql'), fora), R1)
})

test('T-B5: link simbólico de diretório, fora do repositório, para supabase/migrations/ nega com R1', () => {
  assertNega(chamar('Edit', join(fora, 'migdir', DO_MAIN), fora), R1)
})

test('T-B6: cwd fora do repositório e alvo absoluto nega com R1', () => {
  assertNega(chamar('Edit', join(repo, 'supabase/migrations', DO_MAIN), fora), R1)
})

test('T-B7: Edit da migration do main dentro de git worktree nega com R1', () => {
  assertNega(chamar('Edit', join(worktree, 'supabase/migrations', DO_MAIN), worktree), R1)
})

// Falha fechada: cada ramo de erro nega com a razão R2 e código de saída 0.
test('T-E1: stdin que não é JSON nega com R2', () => {
  assertNega(executar('isto não é JSON'), R2)
})

test('T-E1b: stdin ilegível (diretório) chega ao catch geral e nega com R2', () => {
  const fd = openSync(base, 'r')
  try {
    const result = spawnSync(process.execPath, [hook], { encoding: 'utf8', env: envLimpo(), stdio: [fd, 'pipe', 'pipe'] })
    assertNega({ status: result.status, stdout: result.stdout }, R2)
  } finally {
    closeSync(fd)
  }
})

test('T-E2: stdin null nega com R2', () => {
  assertNega(executar('null'), R2)
})

test('T-E3: tool_name Edit sem tool_input nega com R2', () => {
  assertNega(executar(JSON.stringify({ tool_name: 'Edit', cwd: repo })), R2)
})

test('T-E4: file_path número e file_path vazio negam com R2', () => {
  assertNega(executar(JSON.stringify({ tool_name: 'Edit', tool_input: { file_path: 42 }, cwd: repo })), R2)
  assertNega(executar(JSON.stringify({ tool_name: 'Write', tool_input: { file_path: '' }, cwd: repo })), R2)
})

test('T-E5: PATH sem git e alvo novo em supabase/migrations/ de um repositório nega com R2', () => {
  assertNega(chamar('Write', join(repo, 'supabase/migrations', NOVA), repo, { semGit: true }), R2)
})

test('T-E6: alvo em supabase/migrations/ de pasta sem git nega com R2', () => {
  assertNega(chamar('Write', join(semRepo, 'supabase/migrations/x.sql'), semRepo), R2)
})

// Passagens: cada caso abaixo sai com stdout vazio e código 0.
test('T-P6: supabase/migrations_staged/<nome do main> passa sem chamar o git', () => {
  assertPassa(chamar('Edit', `supabase/migrations_staged/${DO_MAIN}`, repo, { semGit: true }))
})

test('T-P7: web/src/x.ts no repositório temporário passa', () => {
  assertPassa(chamar('Edit', 'web/src/x.ts', repo))
})

test('T-P8: tool_name Read na migration do main passa', () => {
  assertPassa(chamar('Read', join(repo, 'supabase/migrations', DO_MAIN), repo))
})

test('T-P9: Write fora de repositório e fora de migrations, com PATH sem git, passa', () => {
  assertPassa(chamar('Write', join(semRepo, 'notas.md'), semRepo, { semGit: true }))
})

// Configuração: o objeto inteiro de .claude/settings.json, por igualdade exata.
test('AC6: .claude/settings.json igual ao objeto fixado e script apontado existe', () => {
  const settings = JSON.parse(readFileSync(settingsPath, 'utf8'))
  assert.deepEqual(settings, {
    language: 'portuguese',
    permissions: {
      deny: ['Edit(/.aiox-core/core/**)', 'Edit(/.aiox-core/constitution.md)'],
    },
    hooks: {
      PreToolUse: [
        {
          matcher: 'Write|Edit',
          hooks: [
            {
              type: 'command',
              command: 'node "$CLAUDE_PROJECT_DIR/.claude/hooks/block-existing-migration-edit.cjs"',
              timeout: 10,
            },
          ],
        },
      ],
    },
  })
  const caminho = /^node "\$CLAUDE_PROJECT_DIR\/(.+)"$/.exec(settings.hooks.PreToolUse[0].hooks[0].command)
  assert.ok(caminho)
  assert.ok(existsSync(resolve(raizDoProjeto, caminho[1])))
})

// REL-FIX-123 (D-18, item 3): um caso por ramo do script que nenhum caso acima protegia.
// Cada caso morre com um mutante nomeado na story (Q8, Q7, Q14, Q9). Os repositórios novos ficam
// dentro de base, apagada pelo after; o git e o hook rodam com envLimpo(). Nenhum caso acima mudou.
test('T-E7: repositório sem commit (sem origin/main e sem HEAD), Edit de migration no disco nega com R2', () => {
  const semCommit = mkdtempSync(join(base, 'sem-commit-'))
  git(semCommit, ['init', '-q'])
  escrever(join(semCommit, 'supabase/migrations', DO_MAIN), 'select 1;\n')
  assertNega(chamar('Edit', join(semCommit, 'supabase/migrations', DO_MAIN), semCommit), R2)
})

test('T-E8: ls-tree que falha (árvore do commit ausente de .git/objects) nega com R2', () => {
  const semArvore = mkdtempSync(join(base, 'sem-arvore-'))
  git(semArvore, ['init', '-q'])
  escrever(join(semArvore, 'supabase/migrations', DO_MAIN), 'select 1;\n')
  git(semArvore, ['add', '-A'])
  git(semArvore, ['commit', '-q', '-m', 'head'])
  const arvore = git(semArvore, ['rev-parse', 'HEAD^{tree}']).trim()
  rmSync(join(semArvore, '.git/objects', arvore.slice(0, 2), arvore.slice(2)))
  // O commit continua legível (o rev-parse do script acha HEAD); só o ls-tree falha.
  git(semArvore, ['rev-parse', '--verify', '--quiet', 'HEAD^{commit}'])
  const lsTree = spawnSync('git', ['-C', semArvore, 'ls-tree', '-r', '--name-only', 'HEAD'], {
    encoding: 'utf8',
    env: envLimpo(),
  })
  assert.notEqual(lsTree.status, 0)
  assertNega(chamar('Edit', join(semArvore, 'supabase/migrations', DO_MAIN), semArvore), R2)
})

test('T-E9: tool_name que não é texto (número, null, lista, ausente) nega com R2', () => {
  const toolInput = { file_path: join(repo, 'supabase/migrations', DO_MAIN) }
  for (const toolName of [42, null, ['Edit']]) {
    assertNega(executar(JSON.stringify({ tool_name: toolName, tool_input: toolInput, cwd: repo })), R2)
  }
  assertNega(executar(JSON.stringify({ tool_input: toolInput, cwd: repo })), R2)
})

test('T-P10: web/supabase/migrations/<nome do main>, aninhada fora da raiz, passa', () => {
  assertPassa(chamar('Edit', join(repo, 'web/supabase/migrations', DO_MAIN), repo))
})
