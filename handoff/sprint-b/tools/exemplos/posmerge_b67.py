import sys
sys.path.insert(0, '/tmp/claude-0/s/414586641564/scratchpad')
from pm import *
MERGE, HEAD, RUN_PR, CI_PR, MAIN_CI, COND, PREV, PR, TESTS = sys.argv[1:10]
PR = int(PR); PREVPR = PR - 1
GATE = 'docs/qa/gates/REL-FIX-031*.yml'
cp = proposals(GATE)
txt = cp['closure_rel_fix_031']['texto']
old_tail = "    (TEST-RF31-06, low): na linha nova do plano aberta a partir do gate da REL-FIX-031.\n"
assert txt.count(old_tail) == 1
txt = txt.replace(old_tail, "    (TEST-RF31-06, low): na B-86 do plano (decisão do @po).\n")
story_done('docs/stories/REL-FIX-031.*.md',
    f'**Status:** Done (2026-12-07; mesclada pelo PR #{PR}, merge `{MERGE}`; gate do `@qa` CONCERNS nas duas iterações, não bloqueante, adiamentos aceitos pelo `@po` para a B-86; CI do PR: {CI_PR}.)',
    f'| 2026-12-07 | 1.0 | PR #{PR} mesclado (`{MERGE}`); CI do PR: ' + nb(CI_PR) + '. ' + nb(MAIN_CI)
    + ' Plano atualizado (B-67 Concluída; linha nova B-86); anotação de fechamento no gate da REL-FIX-023. Status: Done | orquestrador (@devops) |')
gate_append(GATE, 'post_merge', f"""post_merge:
  data: '2026-12-07'
  registrado_por: 'orquestrador (@devops), depois do merge'
  pr: {PR}
  merge: '{MERGE}'
  ci_do_pr: >-
    {CI_PR}
  ci_do_main: >-
    {MAIN_CI}
  COND-RF31-01: >-
    {COND}
  COND-RF31-02: >-
    Cumprida: branch rebaseada sobre 7734062 antes do PR; gate local refeito na branch do PR: lint 0, typecheck 0,
    npm test {TESTS}/{TESTS}, "Piso de cobertura: OK.", check:migrations PASS.
  achados: >-
    TEST-RF31-01 a 04 e DOC-RF31-01 fechados na iteração 2. TEST-RF31-05 e TEST-RF31-06 na B-86 (linha nova do
    plano, decisão do @po na reabertura). DOC-RF31-02 (S01 e o AC18) registrado como nota ao AC18 na story.
  closure: 'Bloco closure_rel_fix_031 colado no gate da REL-FIX-023, com o residual apontando para a B-86 (texto do @po).'
  nota: >-
    PR #{PR} mesclado no sha conferido ({HEAD}). Os hashes citados neste gate são os da branch local e mudaram
    no rebase e no transporte para a branch do PR, com o mesmo conteúdo. O campo status das condições acima fica
    como o @qa escreveu; este bloco é o registro do cumprimento.
""")
gate_append('docs/qa/gates/REL-FIX-023*.yml', 'closure_rel_fix_031', fill(txt, PR, MERGE), must_have='\nclosure_rel_fix_027:')
plan_row('| B-67 | **Implementada em 2026-12-07, aguardando CI do PR e merge**',
    '| B-67 | **Implementada em 2026-12-07, aguardando CI do PR e merge** (story `REL-FIX-031`, GO 8/10 do `@po`',
    f'| B-67 | **Concluída em 2026-12-07** (story `REL-FIX-031` Done; mesclada pelo PR #{PR}, `{MERGE}`; CI do PR, ' + nb(CI_PR) + '; ' + nb(MAIN_CI) + ' GO 8/10 do `@po`',
    ' | `@dev` `@qa` | B-60; B-65 | 0,2 d (mais 0,1 d da iteração 2) | ',
    '. Fechamento anotado no gate da `REL-FIX-023` | `@dev` `@qa` | B-60; B-65 | 0,2 d (mais 0,1 d da iteração 2) | ')
status(PREV, PREVPR, MERGE, PR,
    'B-67, story `REL-FIX-031`, reforços dos guardrails da revisão local; só arquivos de teste, o app não muda',
    f'o PR #{PR} só muda arquivos de teste; o app publicado é o mesmo',
    CI_PR, MAIN_CI)
print('ok')
