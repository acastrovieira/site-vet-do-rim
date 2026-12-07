import sys
sys.path.insert(0, '/tmp/claude-0/s/414586641564/scratchpad')
from pm import *
MERGE, HEAD, RUN_PR, CI_PR, MAIN_CI, COND, PREV, PR, TESTS = sys.argv[1:10]
PR = int(PR); PREVPR = PR - 1
GATE = 'docs/qa/gates/REL-FIX-033*.yml'
cp = proposals(GATE)
txt = cp['closure_rel_fix_033']['texto']
old = 'na linha\n    nova do plano proposta no gate da REL-FIX-033;'
assert txt.count(old) == 1
txt = txt.replace(old, 'na B-87\n    do plano;')
story_done('docs/stories/REL-FIX-033.*.md',
    f'**Status:** Done (2026-12-07; mesclada pelo PR #{PR}, merge `{MERGE}`; gate do `@qa` PASS na iteração 2; CI do PR: {CI_PR}.)',
    f'| 2026-12-07 | 1.0 | PR #{PR} mesclado (`{MERGE}`); CI do PR: ' + nb(CI_PR) + '. ' + nb(MAIN_CI)
    + ' Plano atualizado (B-73 Concluída; linhas novas B-84 e B-87); anotação de fechamento no gate da REL-FIX-027. Status: Done | orquestrador (@devops) |')
gate_append(GATE, 'post_merge', f"""post_merge:
  data: '2026-12-07'
  registrado_por: 'orquestrador (@devops), depois do merge'
  pr: {PR}
  merge: '{MERGE}'
  ci_do_pr: >-
    {CI_PR}
  ci_do_main: >-
    {MAIN_CI}
  COND-RF33-01: >-
    {COND}
  COND-RF33-02: >-
    Cumprida: branch rebaseada sobre {PREV} antes do PR; gate local refeito na branch do PR: lint 0, typecheck 0,
    npm test {TESTS}/{TESTS}, "Piso de cobertura: OK.", check:migrations PASS.
  COND-RF33-03: 'Aberta, com o dono (conferência em navegador; não bloqueante). Não conferido em navegador.'
  achados: >-
    TEST-RF33-01 a 03 fechados na iteração 2. TEST-RF33-04 (low) aberto: decisão do orquestrador, com gate PASS,
    de levá-lo para a B-87 (linha nova do plano, texto do @qa) sem nova rodada do @po. Óbito na B-84.
  closure: 'Bloco closure_rel_fix_033 colado no gate da REL-FIX-027, com o residual apontando para a B-87.'
  nota: >-
    PR #{PR} mesclado no sha conferido ({HEAD}). Os hashes citados neste gate são os da branch local e mudaram
    no rebase e no transporte para a branch do PR, com o mesmo conteúdo. O campo status das condições acima fica
    como o @qa escreveu; este bloco é o registro do cumprimento.
""")
gate_append('docs/qa/gates/REL-FIX-027*.yml', 'closure_rel_fix_033', fill(txt, PR, MERGE), must_have='\nclosure_rel_fix_034:')
plan_row('| B-73 | **Implementada em 2026-12-07, aguardando CI do PR e merge**',
    '| B-73 | **Implementada em 2026-12-07, aguardando CI do PR e merge** (story `REL-FIX-033`, GO 9/10 do `@po`',
    f'| B-73 | **Concluída em 2026-12-07** (story `REL-FIX-033` Done; mesclada pelo PR #{PR}, `{MERGE}`; CI do PR, ' + nb(CI_PR) + '; ' + nb(MAIN_CI) + ' GO 9/10 do `@po`',
    ' | `@sm` `@po` `@dev` `@qa` | B-65 | 0,15 d (mais 0,05 d da iteração 2) | ',
    '. Fechamento anotado no gate da `REL-FIX-027` | `@sm` `@po` `@dev` `@qa` | B-65 | 0,15 d (mais 0,05 d da iteração 2) | ')
status(PREV, PREVPR, MERGE, PR,
    'B-73, story `REL-FIX-033`, `error` vazio do servidor no lançamento manual e na reserva do envio de laudo passa a usar o texto reserva',
    f'o PR #{PR} muda o aviso de erro do lançamento manual e da reserva do envio de laudo; **não conferido em navegador**',
    CI_PR, MAIN_CI)
print('ok')
