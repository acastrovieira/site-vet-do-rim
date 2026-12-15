#!/usr/bin/env node
'use strict';

// Hook PreToolUse da D-14 (story REL-FIX-098), camada 1.
// Recusa Write e Edit sobre migration que já existe em supabase/migrations/ na
// referência origin/main (em HEAD, quando o clone não tem origin/main).
// Migration nova, ou criada na branch e ainda fora da referência, passa.
// Não vê Bash, NotebookEdit, MultiEdit nem edição fora do Claude Code; a rede
// de trás é o check:migrations do CI (ADR-002).
// Falha fechada: todo erro vira negação emitida por este script, porque código
// de saída diferente de 0 e de 2 deixa a ação prosseguir. Sem node no PATH o
// hook não roda e a ação prossegue (limite declarado na story).
// Só módulos nativos do Node e o binário git; nada de node_modules.

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const R1 =
  'Recusado pelo hook da D-14: esta migration já existe em origin/main (ou em HEAD, quando o clone não tem origin/main) e migrations são append-only (ADR-002; invariante 1 do CLAUDE.md). Crie uma migration nova com a correção. Se ela foi criada nesta branch e ainda não está no main, rode git fetch origin main e tente de novo. Transição histórica do ADR-002 só o dono faz, fora do Claude Code.';
const R2 =
  'Recusado pelo hook da D-14: não foi possível conferir se o alvo é migration já existente (entrada inválida, caminho ausente, alvo fora de repositório git, git indisponível ou erro interno). Na dúvida, o hook recusa. Não contorne por outro caminho: avise o orquestrador ou o dono.';

const PREFIXO = 'supabase/migrations/';

function deny(reason) {
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: 'deny',
      permissionDecisionReason: reason,
    },
  }));
}

function git(cwd, args) {
  const result = spawnSync('git', ['-C', cwd, ...args], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    timeout: 2000,
  });
  if (result.error || result.signal || result.status !== 0) return null;
  return result.stdout;
}

function isObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function toSlash(value) {
  return value.split(path.sep).join('/');
}

function decide(raw) {
  let input;
  try {
    input = JSON.parse(raw);
  } catch {
    return R2;
  }
  if (!isObject(input) || typeof input.tool_name !== 'string') return R2;
  if (input.tool_name !== 'Write' && input.tool_name !== 'Edit') return null;
  const toolInput = input.tool_input;
  if (!isObject(toolInput) || typeof toolInput.file_path !== 'string' || toolInput.file_path === '') {
    return R2;
  }

  // Resolve .., barra invertida e links simbólicos pelo ancestral existente mais próximo.
  const cwd = typeof input.cwd === 'string' ? input.cwd : process.cwd();
  const absolute = path.resolve(cwd, toolInput.file_path.replace(/\\/g, '/'));
  let existing = absolute;
  const missing = [];
  while (!fs.existsSync(existing)) {
    const parent = path.dirname(existing);
    if (parent === existing) return R2;
    missing.unshift(path.basename(existing));
    existing = parent;
  }
  const realExisting = fs.realpathSync.native(existing);
  const canonical = [toSlash(realExisting).replace(/\/$/, ''), ...missing].join('/');

  // Alvo fora de supabase/migrations/ passa sem chamar o git.
  if (!canonical.toLowerCase().includes('/' + PREFIXO)) return null;

  // O git roda na raiz do repositório do alvo (worktree incluído): pathspec relativo a uma subpasta não casa.
  const gitDir = fs.statSync(realExisting).isDirectory() ? realExisting : path.dirname(realExisting);
  const topLevel = git(gitDir, ['rev-parse', '--show-toplevel']);
  if (topLevel === null) return R2;
  const root = fs.realpathSync.native(topLevel.replace(/\r?\n$/, ''));
  const relative = toSlash(path.relative(root, canonical));
  if (!relative.toLowerCase().startsWith(PREFIXO)) return null;

  // Referência: origin/main; sem ela, HEAD; sem as duas, negação.
  let ref = null;
  for (const candidate of ['refs/remotes/origin/main', 'HEAD']) {
    if (git(root, ['rev-parse', '--verify', '--quiet', candidate + '^{commit}']) !== null) {
      ref = candidate;
      break;
    }
  }
  if (ref === null) return R2;

  const listing = git(root, ['ls-tree', '-r', '-z', '--name-only', ref, '--', PREFIXO]);
  if (listing === null) return R2;
  // Comparação sem diferenciar maiúsculas: em disco insensível a caixa, outro nome abre o mesmo arquivo.
  const target = relative.toLowerCase();
  return listing.split('\0').some((name) => name !== '' && name.toLowerCase() === target) ? R1 : null;
}

function main() {
  try {
    const reason = decide(fs.readFileSync(0, 'utf8'));
    if (reason !== null) deny(reason);
  } catch {
    // Toda exceção vira negação.
    deny(R2);
  }
}

if (require.main === module) {
  main();
}
