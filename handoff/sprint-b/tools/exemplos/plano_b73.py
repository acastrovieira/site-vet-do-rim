import pathlib, glob, yaml, sys
root = pathlib.Path('/home/user/site-vet-do-rim')
TESTS, BASE = sys.argv[1], sys.argv[2]; DRY = len(sys.argv) > 3
P = root / 'docs/plano-conclusao-2026-12.md'
G = pathlib.Path(glob.glob(str(root / 'docs/qa/gates/REL-FIX-033*.yml'))[0])
cp = yaml.safe_load(G.read_text(encoding='utf-8'))['closure_proposals']
def one(s): return ' '.join(s.split())
def cols(r): return r.count('|') - r.count('\\|')
r73 = one(cp['b_73_implementada']); r84 = one(cp['b_84'])
r87 = one(cp['b_nn_prova_por_fonte_iteracao_2']).replace('| B-NN | ', '| B-87 | ', 1)
assert r73.startswith('| B-73 | **Implementada em 2026-12-07') and r84.startswith('| B-84 | ') and r87.startswith('| B-87 | ')
old = '`npm test` 1683/1683, piso de cobertura OK'
assert r73.count(old) == 1
r73 = r73.replace(old, f'`npm test` 1683/1683 no gate e {TESTS}/{TESTS} depois do rebase sobre `{BASE}`, piso de cobertura OK')
# a linha nova do TEST-RF33-04 ganhou número: o texto da B-73 passa a citá-la
for r in (r73, r84, r87):
    assert cols(r) == 7 and 'B-NN' not in r and '<' not in r.replace('<<', ''), r[:80]
pl = P.read_text(encoding='utf-8').split('\n')
i = [k for k, l in enumerate(pl) if l.startswith('| B-73 | `error` vazio do servidor')]; assert len(i) == 1; i = i[0]
print('antes:', [c.strip() for c in pl[i].split('|')[3:6]], '\ndepois:', [c.strip() for c in r73.split('|')[3:6]])
pl[i] = r73
for n in ('B-84', 'B-87'): assert not any(l.startswith(f'| {n} ') for l in pl), n
j = [k for k, l in enumerate(pl) if l.startswith('| B-85 ')]; assert len(j) == 1; pl.insert(j[0], r84)
j = [k for k, l in enumerate(pl) if l.startswith('| B-86 ')]; assert len(j) == 1; j = j[0]
assert not pl[j+1].startswith('| B-'), pl[j+1][:40]
pl.insert(j+1, r87)
if not DRY: P.write_text('\n'.join(pl), encoding='utf-8')
print('ok', len(r73), len(r84), len(r87)); print(r87[:300])
