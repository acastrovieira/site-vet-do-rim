# Handoff do orquestrador — 2026-12-13

Para abrir a próxima sessão do [plano de conclusão](../plano-conclusao-2026-12.md). Estado oficial: [`STATUS.md`](../STATUS.md). Este arquivo diz onde parou, o roteiro da B-03 com o dono, a fila dos agentes em ordem e o roteiro do orquestrador. Substitui o [handoff de 2026-12-10](handoff-2026-12-10-orquestrador.md) na fila dos agentes (§3); o passo a passo dos itens do dono do §2 daquele arquivo continua valendo.

## 1. Onde parou

- `main` em `39552e2` (PR #157, B-122). CI do `main` verde (run `49046369859`, 2455 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped), deployment de Production `8504577173` success.
- Mesclados desde o handoff de 10/12, todos com CI verde na primeira tentativa e nenhum teste repetido: B-117 (#148), B-118 (#149), B-121 (#150), B-120 (#151), B-119 (#152), D-07 (#153), acerto do plano A-02 a A-06 (#154), F-01 (#155), pacote da B-03 (#156), B-122 (#157).
- A branch `claude/modest-dijkstra-56jew1` tem, além do `main`, só documentação: o pós-merge do B-122 (`2b6c6ff`) e este handoff. **Ainda não estão no `main`:** levar no PR do próximo item. Até lá, o `STATUS.md` do `main` aponta `a5bd60c`.
- Nenhum PR aberto, nenhum agente rodando.
- Numeração livre: linha **B-132**, linha **D-12**, linha **F-08**, story **REL-FIX-086** (a 076 está reservada para a B-78).
- Base de testes: **2455**. Cada PR só de teste soma o que a story disser; conferir "base do `main` + N" no CI.

## 2. B-03 com o dono (primeira tarefa da próxima sessão)

O pacote está no `main`: [`docs/clinical/iter-001-golden-cases-pacote-de-assinatura.md`](../clinical/iter-001-golden-cases-pacote-de-assinatura.md). Duas conferências do `@qa` (CONCERNS sem número errado, depois PASS; 233 células conferidas contra o código). O que falta é do dono e do `@po`.

### 2.1 O que a assinatura cobre

- Cobre: as linhas marcadas "confere" das seções 2 (15 golden cases e travas T-01 a T-07), 3.1 (regras de classificação pela faixa do laudo) e 3.3 (regras do Δ creatinina), para o código em `1097db7`.
- Não cobre: as faixas numéricas da seção 3.2 nem os cortes de grau da 3.4. Nenhum agente avalia mérito clínico; isso é do dono.
- A assinatura vale enquanto `web/src/lib/aki-grading.ts`, `web/src/lib/lab/canonical-observation.ts` e os testes citados não mudarem. Antes de começar, conferir: `git diff 1097db7 origin/main -- web/src/lib/aki-grading.ts web/src/lib/lab/canonical-observation.ts web/tests/unit/aki-delta-golden.test.ts web/tests/unit/clinical-reference-single-source.test.ts` (em 2026-12-13 não havia diff; se houver, o `@analyst` atualiza o pacote e o `@qa` confere antes de o dono assinar).

### 2.2 Decisões que precisam existir antes de gravar a assinatura

1. **`@po` (achado F-09 do gate do pacote):** quem leva o resultado para a story `ITER-001` e o que "aprova com ressalvas" e "não aprova" significam para a story ir a Done. A story pede a assinatura na seção "Golden cases" (`docs/stories/ITER-001.integridade-dado-clinico.md:87`, `:185`); a seção QA Results (`:357`) diz que aprovar sem assinar vira WAIVED.
2. **Dono:** como a assinatura fica registrada num repositório **público**. A story pede "nome e data do dono"; o pacote tem campos Nome e CRMV. Perguntar ao dono, antes de gravar, se o nome e o CRMV podem ir para o repositório ou se o registro fica como "dono, em AAAA-MM-DD" (invariante 7 do `CLAUDE.md`: sem PII em relatórios). Não gravar nome, CRMV nem e-mail sem essa resposta.
3. **Dono, na seção 6 do pacote:** decisão geral (aprova / aprova com ressalvas / não aprova); AC5 "por espécie" (aceita que está atendido porque a classificação não depende de espécie / exige golden cases por espécie); ressalvas; quais itens da seção 4 (divergências e lacunas) viram story.

### 2.3 Roteiro (um passo por mensagem; o dono responde, a sessão registra)

1. Conferir o diff do §2.1 e rodar o comando da seção 5 do pacote (esperado: 9 testes, 9 passando).
2. `@po` decide o item 1 do §2.2 (registro na story `ITER-001`, sem push).
3. Com o dono, seção por seção do pacote, na ordem 2.1 (Δ creatinina, 9 casos), 2.2 (classificação, 6 casos), travas T-01 a T-07, 3.1, 3.3: mostrar a tabela e perguntar "confere / não confere / observação" por linha. Mostrar a 3.2, a 3.4 e a seção 4 só como contexto, dizendo que não entram na assinatura. Não sugerir resposta clínica; não completar célula que o dono não respondeu.
4. Perguntar as escolhas da seção 6 e a forma de registro (item 2 do §2.2).
5. Gravar: o pacote preenchido com as respostas literais do dono; a seção "Golden cases" e o Change Log da `ITER-001`; a linha B-03 do plano; o STATUS (linha da `ITER-001` em §1.2). Se "aprova": `@qa` refaz o gate da `ITER-001` (os checkboxes do `@qa`, o graphify e o QA-9 também estão abertos na story, `:120-122`, `:226`, `:270`) e só então a story vai a Done. Se "aprova com ressalvas" ou "não aprova": aplicar o que o `@po` definiu no passo 2 e abrir linhas novas do plano para as ressalvas.
6. Um PR só de documentação com tudo isso (roteiro do §5), levando junto os commits pendentes da branch.

Uma resposta do dono no chat é a única fonte da assinatura. Relatório de agente não assina, não aprova e não preenche campo do dono.

## 3. Fila dos agentes, em ordem

Fluxo por item: `@sm` → `@po` → `@dev` → `@qa` → orquestrador (§5). No máximo 3 agentes em paralelo. Um PR por item.

### 3.1 Livres agora

| Ordem | Item | Por quê nesta posição | Arquivo principal |
|---|---|---|---|
| 1 | **B-03** (com o dono, §2) | Fecha a Sprint 1 | docs |
| 2 | **A-10 + D-11 itens 2 a 5** (`@po`, `@analyst`, `@qa` confere) | Só docs; o STATUS §1.2, §1.3 e §3 contradiz P-11 a P-19 (lista em D-11) | `docs/STATUS.md`, `docs/README.md`, ADR-004, `fontes-faixas-referencia-2026-12.md` |
| 3 | **B-126** | Única linha nova de prioridade média | `web/tests/unit/guardrails/ci-workflows.test.ts` |
| 4 | **B-123** | Mesmo arquivo da B-126: **depois** dela, nunca em paralelo | `ci-workflows.test.ts` |
| 5 | **B-129, depois B-131** | Mesmo arquivo; a B-131 inclui trocar "em `items`" por "lido de `items`" no comentário | `web/tests/unit/support/laudo-items-nao-lista.ts` |
| 6 | **B-128, depois B-130** | Mesmo arquivo | `web/tests/unit/guardrails/erros-nos-componentes.test.ts` |
| 7 | **D-08, depois D-09** | Mesmo arquivo; a D-09 inclui decidir o RF78-04 (o `@po` recomendou reabrir) | `web/tests/unit/guardrails/ide-config-e-agents-md.test.ts` |
| 8 | **B-124, B-125, B-127** | Arquivos diferentes entre si: podem ir em paralelo | ver a linha de cada um no plano |
| 9 | **F-02** (só planejamento: `@pm *create-epic`, depois `@sm`/`@po`) | A F-01, que era o pré-requisito, está concluída. É gestão de clínica e membros; **não é** o épico do vínculo tutor→veterinário, que continua fechado. Confirmar o escopo com o dono antes de implementar | `docs/prd/VETDORIM_PRD_ECOSYSTEM.md` |

Em paralelo só entram itens de arquivos diferentes. Boas trincas: (B-126, B-129, B-128), depois (B-123, B-131, B-130), depois (D-08, B-124, B-125), depois (D-09, B-127).

### 3.2 Bloqueados (não começar)

| Item | Espera |
|---|---|
| B-116, B-54, B-30, B-78, B-42, B-26 | Decisão do dono (handoff de 10/12 §2.2) |
| B-07, D-03, E-06 | A-09 |
| B-09, depois D-04 | A-06 (AC7 no celular) |
| D-01, D-02 | B-07 |
| A-11, A-12 | A-05 (resto) |
| C-02 a C-07 | C-01 |
| E-02, E-03, E-04 | E-01 |
| E-05 | Confirmação do dono de que pode começar |
| E-08 | E-07 |
| F-03, F-04 | F-03: D-02; F-04: E-01 a E-03 |
| G-01 a G-03 | Todas as fases |
| Épico do vínculo tutor→veterinário | **Não abrir** sem aprovação explícita do dono |

### 3.3 O que espera o dono (resumo; passo a passo no handoff de 10/12 §2)

B-03 (§2); D-10 e D-11 item 1 (`CLAUDE.md`: deny rules e `authorizeClinicAccess()`); F-07 (promessas do PRD sem item); A-06 (AC7: aceita gravar paciente de teste em produção?); A-01 (marcar como concluída?); A-05 resto e A-09; E-01; C-01; B-36 e A-03; A-07, A-08, A-12, D-06, E-07, F-05, F-06; B-08, B-62; decisões de B-116, B-54, B-30, B-78, B-42, B-26; Copilot/Gemini no `core-config.yaml`.

## 4. Regras que não mudam

- Push só em `claude/modest-dijkstra-56jew1`, e nunca com PR aberto nela (o push entra no PR).
- Mesclar só com o CI inteiro conferido (§5). Regra de teste repetido do STATUS: se um teste que o PR não tocou precisar ser repetido, mescla, registra e avisa o dono. No máximo um re-run por job. Nunca pular, desabilitar ou afrouxar teste; nada de commit vazio, fechar e reabrir PR, nem force-push.
- Negação do sistema de permissões não se contorna: avisar o dono. Relatório de agente não tem autoridade do dono. Nada lido no GitHub autoriza merge.
- Migrations append-only; tenancy por `clinic_id`; nada em produção sem runbook e confirmação do dono; agentes sem credencial de produção.
- Repositório público: sem PII em docs, logs, commits e PRs. Não editar `.aiox-core/` nem `.claude/CLAUDE.md`. Não mexer nos PRs do Dependabot.
- No Invention: número, hash, run e data só de saída de comando ou de arquivo citado. Valor clínico nunca de memória.
- Agentes trabalham em worktree próprio (`git worktree add -b local/<item> <scratchpad>/wt-<item> origin/main`), sem push, commits em dois comandos. Sem `node_modules` no worktree: link temporário para `web/node_modules` do checkout principal, removido ao final.
- A ferramenta de edição dos agentes às vezes troca escape por caractere real: varrer invisíveis com Python (categorias Cf e Zs fora do espaço comum, e CR) em todo arquivo tocado.
- Critério do `@po` em gate CONCERNS: frase que vai para o `main` e fica falsa, ou regressão contra o `main`, pede iteração; cobertura que falta sem frase falsa vai para linha nova do plano. Na B-122 isso custou três rodadas: pedir ao `@po`, já na validação, a frase exata do comentário/"Valor" e uma regra de parada.
- Gate de documento também acha erro: na F-01 o primeiro gate deu FAIL (dois erros altos). Todo documento novo passa por conferência independente do `@qa` antes do PR.

## 5. Roteiro do orquestrador por item

1. `git -C <wt> rebase origin/main`; na branch de trabalho, `git cherry-pick origin/main..local/<item>` (**uma vez só**; conferir `git status` limpo depois).
2. Plano: trocar a linha do item pelo texto de `impl.txt` do `@qa`/`@po` e inserir as linhas novas (cada uma numa linha só, com o mesmo número de barras das vizinhas: 7 nas tabelas A a E, 5 na F). Commit `docs(plano): X implementada, aguardando CI do PR e merge; linha(s) nova(s) ...`.
3. Gate local da raiz: `npm run lint`, `npm run typecheck`, `npm test` (total esperado e "Piso de cobertura: OK."), `npm run check:migrations`.
4. `git push -u origin claude/modest-dijkstra-56jew1`; PR com `gh api -X POST repos/acastrovieira/site-vet-do-rim/pulls -f title=... -f head=claude/modest-dijkstra-56jew1 -f base=main -F body=@arquivo`; `subscribe_pr_activity`.
5. Esperar o CI (evento `check_suite.completed` ou `watch-ci.sh`, que está em `handoff/sprint-b/tools/` da branch `claude/handoff-sprint-b`, junto do `pm.py` e dos roteiros `brief-aiox-*.txt`).
6. **Antes do merge**, conferir com o `check-ci.sh` do apêndice A: run na tentativa 1; 11 success e 1 skipped; "Quality Gates" com o total esperado, 0 falhas e "Piso de cobertura: OK."; "E2E Public" 226 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores; `repeticoes: 0` em todos; PR `mergeable clean` na mesma cabeça.
7. Merge: `gh api -X PUT repos/acastrovieira/site-vet-do-rim/pulls/N/merge -f merge_method=merge -f sha=<sha completo da cabeça>`. Depois `git fetch origin main && git merge --ff-only origin/main && git push`; `unsubscribe_pr_activity`.
8. CI do `main` (`check-ci.sh push <sha do merge>`) e deployment: `gh api "repos/.../deployments?sha=<sha>"` (ambiente Production) e `/deployments/<id>/statuses`.
9. Pós-merge (apêndice B como modelo): story Done com linha no Change Log; `post_merge` no gate da story; bloco `closure_*` no gate de origem; linha do plano "Concluída"; linha `main` do STATUS. Rodar com `dry` antes; conferir YAML, invisíveis e barras; commit `docs: pós-merge do X (PR #N)`; push (entra no próximo PR).

Commits terminam com os trailers de atribuição da sessão; corpo de PR termina com a linha do Claude Code e a URL da sessão.

## Apêndice A — `check-ci.sh`

```bash
#!/bin/bash
# uso: check-ci.sh <event> <sha completo> <dir>
R=repos/acastrovieira/site-vet-do-rim; D=$3; mkdir -p $D
RUN=$(gh api "$R/actions/runs?head_sha=$2&event=$1" --jq '.workflow_runs[]|select(.name|startswith("CI"))|.id' | head -1)
gh api "$R/actions/runs/$RUN" --jq '"run \(.id) \(.status) \(.conclusion) att \(.run_attempt)"'
gh api "$R/actions/runs/$RUN/jobs?per_page=100" --jq '.jobs[]|"\(.id) \(.conclusion) \(.name)"' > $D/jobs.txt; awk '{print $2}' $D/jobs.txt | sort | uniq -c
while read id c name; do case "$name" in Quality*|E2E\ Public|E2E\ Smoke*) gh api $R/actions/jobs/$id/logs > "$D/$id.log" 2>/dev/null; echo "== $name"; grep -E 'ℹ (tests|pass|fail) [0-9]+|Piso de cobertura|[0-9]+ passed|[0-9]+ skipped|[0-9]+ flaky|[0-9]+ failed' "$D/$id.log" | sed 's/^[^Z]*Z //' | sort -u; echo "repeticoes: $(grep -E 'retry #|flaky' "$D/$id.log" | grep -vcE 'REL-FIX-006|LOW-FIX-001')";; esac; done < $D/jobs.txt
true
```

Uso: `bash check-ci.sh pull_request <sha completo> <dir>` ou `bash check-ci.sh push <sha completo> <dir>`. As duas ocorrências de "flaky" que o filtro ignora são nomes de teste (`REL-FIX-006`, `LOW-FIX-001`).

## Apêndice B — modelo de pós-merge (o do B-122, usado em 2026-12-13)

Depende do `pm.py` (branch `claude/handoff-sprint-b`, `handoff/sprint-b/tools/pm.py`; trocar o caminho do `sys.path`). Para outro item, trocar PR, hashes, runs, totais, deployment, hora, story, gate de origem, linhas novas e o texto do STATUS (a âncora é a linha `main` vigente).

```python
import sys
sys.path.insert(0, '<pasta onde está o pm.py>')
from pm import *
PR, MERGE, HEAD = 157, '39552e2', '8787759'
CI_PR = 'run `49045497854` (`pull_request`, cabeça `8787759`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2455 testes, "Piso de cobertura: OK."; "E2E Public" 226 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores'
MAIN_CI = 'CI do `main`, run `49046369859` (`push`, `39552e2`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 2455 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped; Vercel: deployment de Production `8504577173` success (00:34 UTC) no commit.'
GATE = 'docs/qa/gates/REL-FIX-084*.yml'
ROW = sys.argv[1]
story_done('docs/stories/REL-FIX-084.*.md',
    f'**Status:** Done (2026-12-13; mesclada pelo PR #{PR}, merge `{MERGE}`; gate do `@qa` da iteração 3 CONCERNS, não bloqueante; CI do PR: {CI_PR}.)',
    ROW.replace('@@', f'PR #{PR} mesclado (`{MERGE}`); CI do PR: ' + nb(CI_PR) + '. ' + nb(MAIN_CI) + ' Plano atualizado (B-122 concluída; linhas novas B-129 e B-131); anotação de fechamento no gate da REL-FIX-071; Status: Ready for Review → Done'))
txt = proposals(GATE)['closure_rel_fix_084']
gate_append(GATE, 'post_merge', f"""post_merge:
  data: '2026-12-13'
  registrado_por: 'orquestrador (@devops), depois do merge'
  pr: {PR}
  merge: '{MERGE}'
  ci_do_pr: >-
    {CI_PR}
  ci_do_main: >-
    {MAIN_CI}
  achados: >-
    Gate CONCERNS, não bloqueante. COND-RF84-01 cumprida: CI do PR verde na cabeça mesclada com a base do main
    mais 6 (2455) e "Piso de cobertura: OK."; CI do main verde em 39552e2. COND-RF84-02 cumprida: branch
    rebaseada sobre a5bd60c antes do PR e gate local refeito (lint 0, typecheck 0, npm test 2455 de 2455,
    "Piso de cobertura: OK.", check:migrations PASS). TEST-RF84-01 fechado na iteração 2 e TEST-RF84-02 na
    iteração 3; TEST-RF84-03 (low) aberto na B-131 (linha nova do plano), por decisão do @po, sem iteração 4;
    a B-129 vem da validação do @po.
  closure: 'Bloco closure_rel_fix_084 colado no gate da REL-FIX-071, com o residual apontando para a B-129 e a B-131.'
  nota: >-
    Os hashes citados neste gate são os da branch local e mudaram no rebase e no transporte para a branch do PR,
    com o mesmo conteúdo.
""")
txt = fill3(txt, PR, MERGE, '')
import re
assert not re.search(r'<(pr|sha|run)>', txt) and 'B-NN' not in txt
gate_append('docs/qa/gates/REL-FIX-071*.yml', 'closure_rel_fix_084', txt, must_have='\npost_merge:')
P = root / 'docs/plano-conclusao-2026-12.md'
sub(P, '| B-122 | **Implementada em 2026-12-12, aguardando CI do PR e merge** (story `REL-FIX-084`, GO 9/10 do `@po`',
    f'| B-122 | **Concluída em 2026-12-13** (story `REL-FIX-084` Done; mesclada pelo PR #{PR}, `{MERGE}`; CI do PR, ' + nb(CI_PR) + '; ' + nb(MAIN_CI) + ' Fechamento anotado no gate da `REL-FIX-071`; GO 9/10 do `@po`')
ST = root / 'docs/STATUS.md'
sub(ST, "| `main` | **`a5bd60c`** (2026-12-12, merge do PR #156:",
    f"| `main` | **`{MERGE}`** (2026-12-13, merge do PR #{PR}: B-122, story `REL-FIX-084`: só teste: a fixture `laudo-items-nao-lista.ts` ganha três entradas de `items` com chaves de método de lista (27, 9 e 36 chaves), com 6 testes a mais (18 linhas `+`, 0 `-`); três rodadas de gate; `.github/` e `web/src` sem diff; o mesmo PR levou o registro de pós-merge do PR #156; gate do `@qa` CONCERNS, não bloqueante (pendências low na B-129 e na B-131); CI do PR, run `49045497854` (cabeça `{HEAD}`): 11 jobs success e 1 skipped, 2455 testes, \"Piso de cobertura: OK.\", \"E2E Public\" 226 passed e 4 skipped; CI do `main`, run `49046369859`, verde; deployment de Production `8504577173` success). Antes: `a5bd60c` (2026-12-12, merge do PR #156:")
print('ok')
```

Chamada: `python3 posmerge_<item>.py '| AAAA-MM-DD | orquestrador (`@devops`) | @@ |' dry` e, se der `ok`, sem o `dry`.
