# biblioteca dos registros de pós-merge (uso: from pm import *)
import pathlib, glob, sys, yaml
root = pathlib.Path('/home/user/site-vet-do-rim')
DRY = 'dry' in sys.argv
def w(p, t):
    if not DRY: p.write_text(t)
def g(pat):
    r = glob.glob(str(root / pat)); assert len(r) == 1, (pat, r); return pathlib.Path(r[0])
def sub(p, old, new):
    t = p.read_text(); assert t.count(old) == 1, (p.name, old[:70], t.count(old)); w(p, t.replace(old, new))
def nb(s): return s.replace('|', '/')
def story_done(pat, status_line, changelog_row, from_status='**Status:** Ready for Review'):
    S = g(pat); lines = S.read_text().split('\n')
    assert lines[2].startswith(from_status), lines[2][:70]
    lines[2] = status_line
    h = next(k for k, l in enumerate(lines) if l.strip().lower().startswith('## change log'))
    k = h + 1; last = None
    while k < len(lines) and not lines[k].startswith('## '):
        if lines[k].startswith('|'): last = k
        k += 1
    assert last is not None
    assert changelog_row.startswith('| ') and changelog_row.rstrip().endswith('|')
    lines.insert(last + 1, changelog_row)
    w(S, '\n'.join(lines))
def gate_append(pat, key, block, must_have=None):
    G = g(pat); t = G.read_text().rstrip('\n')
    assert f'\n{key}:' not in t, key
    if must_have: assert must_have in t, must_have
    assert block.startswith(f'{key}:'), block[:40]
    new = t + '\n\n' + block.rstrip('\n') + '\n'
    d = yaml.safe_load(new); assert key in d, key
    for ch in '   　﻿\u0085': assert ch not in block
    w(G, new)
def proposals(pat):
    return yaml.safe_load(g(pat).read_text())['closure_proposals']
def fill(s, pr, merge):
    for a, b in (('<data do merge>', '2026-12-07'), ('#<pr>', f'#{pr}'), ('<pr>', str(pr)), ('(<sha>)', f'({merge})'), ('<sha>', merge)):
        s = s.replace(a, b)
    assert '<' not in s.replace('<<', '').replace('< ', '').replace('(?<!', ''), s[s.index('<')-60:s.index('<')+60]
    return s
def plan_row(prefix, old_head, new_head, old_end, new_end):
    P = root / 'docs/plano-conclusao-2026-12.md'; pl = P.read_text().split('\n')
    i = [k for k, l in enumerate(pl) if l.startswith(prefix)]; assert len(i) == 1, (prefix, len(i))
    row = pl[i[0]]
    assert row.count(old_head) == 1, old_head[:60]; row = row.replace(old_head, new_head)
    assert row.count(old_end) == 1, old_end[:60]; row = row.replace(old_end, new_end)
    assert row.count('|') - row.count('\\|') == 7
    pl[i[0]] = row; w(P, '\n'.join(pl))
def status(prev, prevpr, merge, pr, main_desc, vercel_desc, ci_pr, main_ci, repo_old=None):
    ST = root / 'docs/STATUS.md'
    sub(ST, f"| `main` | **`{prev}`** (2026-12-07, merge do PR #{prevpr}:",
        f"| `main` | **`{merge}`** (2026-12-07, merge do PR #{pr}: {main_desc}; CI do PR, " + ci_pr + "; " + main_ci + f" O workflow \"Supabase Keep-Alive\" segue vermelho, B-36). Antes: `{prev}` (2026-12-07, merge do PR #{prevpr}:")
    sub(ST, f"| Commit publicado na Vercel | **`{prev}`** (status da Vercel no commit: *Deployment has completed*, 2026-12-07; ",
        f"| Commit publicado na Vercel | **`{merge}`** (status da Vercel no commit: *Deployment has completed*, 2026-12-07; {vercel_desc}). Antes: `{prev}` (*Deployment has completed*, 2026-12-07; ")
    old = repo_old or f"- **Repositório × produção (2026-12-07, depois dos PRs #40 a #{prevpr}):** `main` em `{prev}` (Vercel:"
    new = f"- **Repositório × produção (2026-12-07, depois dos PRs #40 a #{pr}):** `main` em `{merge}` (Vercel:"
    if repo_old: new += " *Deployment has completed*;"
    sub(ST, old, new)
def folded(key, text, width=108):
    # transforma "key: texto corrido" em escalar dobrado de YAML (o texto tem ": " e não cabe em escalar simples)
    import textwrap
    assert text.startswith(key + ': '), text[:40]
    body = ' '.join(text[len(key) + 2:].split())
    out = key + ': >-\n' + '\n'.join('  ' + l for l in textwrap.wrap(body, width, break_long_words=False, break_on_hyphens=False)) + '\n'
    assert ' '.join(yaml.safe_load(out)[key].split()) == body
    return out
def fill3(s, pr, merge, run):
    for a, b in (('PR <pr>', f'PR #{pr}'), ('<pr>', str(pr)), ('<sha>', merge), ('<run>', str(run))):
        s = s.replace(a, b)
    return s
