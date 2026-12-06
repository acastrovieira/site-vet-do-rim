# REL-FIX-016 — O guardrail do upload do rastro conta o passo `actions/upload-artifact` nas duas formas de escrever (TEST-RF7-01)

**Status:** Draft (2026-12-06; aguardando validação do @po)
**Tipo:** manutenção de guardrail de CI (SDC) · **Data:** 2026-12-06
**Origem:** item B-33 de `docs/plano-conclusao-2026-12.md:93` e achado TEST-RF7-01 (low, não bloqueante) do gate `docs/qa/gates/REL-FIX-007-rastro-do-playwright-no-e2e-public-quando-ha-flaky.yml` (`issues`, `:166-177`; mutação Q3, `:68`; resumo, `:14`). Critério do plano: "A burla Q3 do gate da `REL-FIX-007` morre com mensagem que diz o job e o conserto; mutações anteriores continuam mortas; lint, typecheck e test verdes".
**Executor:** @dev (teste) e @qa (mutações e gate) · **Estimativa:** 0,25 dia (plano). Sem banco, sem migration, sem E2E, sem mudança de tela, sem código de produção, **sem mudança em `.github/workflows/ci.yml`**.

## Problema

`assertRastroUpload` (`web/tests/unit/guardrails/ci-workflows.test.ts:380`, chamada em `:437` para `e2e-cross-browser` e em `:442` para `e2e-public`) garante que cada job de E2E público tem **exatamente um** passo `actions/upload-artifact`, com nome, condição e `path` fixados. O "exatamente um" não vê toda forma de escrever o passo:

- `:381` recorta os passos com `split(/\n {6}- /)`. O traço e o espaço que abrem o passo saem do texto, então, em um passo escrito `- uses: actions/upload-artifact@<SHA>`, a linha do `uses:` fica **sem recuo**.
- `:394` conta como upload só o passo que casa `/^ {8}uses: actions\/upload-artifact@[0-9a-f]{40}\b/m`, isto é, `uses:` com **8 espaços** de recuo (forma `- name: ...` seguida de `uses:` em linha própria).

Resultado, medido (Q3 do gate, repetido por mim; ver "Medições"): um segundo passo `- uses: actions/upload-artifact@<SHA>` com `if: ${{ !cancelled() }}` acrescentado ao `e2e-public` **não é contado**, e o arquivo continua com **32/32** testes verdes. Esse passo subiria artefato (`web/test-results`, `web/playwright-report`) em **todo** run verde. O repositório é público: o AC7 da `REL-FIX-007` ("nenhum artefato `playwright-*` num run sem tentativa que falhou") e o AC8 (sem dado pessoal ou segredo no artefato) deixam de ter guarda automática.

O gate classificou como low: nenhum workflow do repositório usa essa forma hoje (`ci.yml` tem os 5 `actions/upload-artifact` em `:88`, `:146`, `:234`, `:367` e `:457`, todos com `uses:` em linha própria), então é risco de regressão, não defeito atual. O item B-33 do plano manda fazer "junto do próximo item que reabrir esse arquivo".

## Valor

O guardrail do rastro passa a recusar um segundo upload escrito de qualquer das formas comuns de YAML, com mensagem que diz o job e o conserto, e a recusa fica provada por teste permanente (não só por mutação feita à mão num gate). Custo: uma função de teste e uma ou duas expressões regulares.

## O que já existe (conferido por leitura e por execução em `local/b33`, base `567a51c`, 2026-12-06)

- `ci.yml` no `e2e-public` (`:365-375`): passo `Upload Playwright report`, `if:` unificado, `uses: actions/upload-artifact@ea165f8d...` com comentário de versão no fim da linha, `name: playwright-report-public-${{ github.run_attempt }}`, `path` de 3 linhas, `if-no-files-found: ignore`, `retention-days: 7`. O `e2e-cross-browser` (`:455-467`) é igual no `if`, no `path`, na retenção e no `if-no-files-found`; o `name` é `playwright-smoke-${{ matrix.project }}-${{ github.run_attempt }}`.
- `withoutComments` (`:227`) tira só linhas **inteiras** de comentário; `jobBlock(id)` (`:230-237`) devolve o bloco do job sem elas. Um comentário no fim da linha continua no texto (limite (iii), `:457-460`).
- `AC22` (`:85-91`) confere que todo `uses:` do repositório (inclusive `- uses:`) está fixado por SHA de 40 caracteres, mas só vê a chave escrita exatamente `uses:` (`/^\s*(?:-\s+)?uses:\s*(\S+)/gm`). Mata o segundo upload escrito com tag ou entre aspas, com a mensagem "sem SHA" (não a do contador).
- Mutações já provadas pelo gate da `REL-FIX-007` (`:49-69`, e a story, "Medições"): 19 da story mortas e 9 das 21 do @qa mortas (Q4, Q5, Q11, Q13, Q14, Q16, Q17, Q19, Q21), mais o controle Q20 verde. Q1, Q2, Q6 a Q10, Q12, Q15 e Q18 ficaram vivas por decisão do @qa (INFO-RF7-03: isca deliberada, chave duplicada, `include-hidden-files`, equivalentes); **continuam fora desta story**.
- A `REL-FIX-015` e a `LAB-FIX-011` não estão nesta árvore (`docs/stories/` vai até a `REL-FIX-014`); o identificador `REL-FIX-016` foi designado pelo orquestrador. Não conferi se `REL-FIX-015` existe em outro ramo.

## Medições (execução, 2026-12-06; scripts e saídas em `/tmp/claude-0/s/414586641564/scratchpad/sm-b33/`)

Método: `harness.py` acrescenta um passo ao `ci.yml` do worktree por substituição exata (depois do último passo do `e2e-public`, ou do `e2e-cross-browser` na F14), roda
`node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --test tests/unit/guardrails/ci-workflows.test.ts` em `web/` e **restaura o arquivo no `finally`**. `git status --short` limpo depois de cada rodada. Linha de base sem mutação: `tests 32, pass 32, fail 0` (Node 22.23.5). `yaml.safe_load` (PyYAML 6.0.3) confirmou que cada variante é YAML válido e vira um passo com `uses` e `if` (exceto a F3, que é YAML inválido). Saídas: `run1.txt` e `run2.txt`.

| Id | Forma do passo extra (todos com `if: ${{ !cancelled() }}`, exceto a F17) | Resultado | Quem mata |
|---|---|---|---|
| **Q3** | `- uses: actions/upload-artifact@<SHA> # v4.6.2` (traço na linha do `uses`) no `e2e-public` | **VIVA** (32/32) | ninguém |
| F14 | o mesmo, no `e2e-cross-browser` | **VIVA** (32/32) | ninguém |
| F2 | `- uses : actions/upload-artifact@<SHA>` (espaço antes dos dois-pontos) | **VIVA** (32/32) | ninguém (nem o AC22 enxerga a chave) |
| F4 | `uses: Actions/Upload-Artifact@<SHA>` (outra caixa), `- name:` antes | **VIVA** (32/32) | ninguém (se o Actions aceita a caixa: não conferido) |
| F6 | passo em fluxo `- { name: Extra, uses: actions/upload-artifact@<SHA>, if: '...', with: {...} }` | **VIVA** (32/32) | ninguém |
| F12 | `uses: actions/upload-artifact/merge@<SHA>` (sub-ação) | **VIVA** (32/32) | ninguém |
| F15 | `-   uses: actions/upload-artifact@<SHA>` (3 espaços depois do traço) | **VIVA** (32/32) | ninguém |
| F16 | traço sozinho na linha e `uses:` na seguinte | **VIVA** (32/32) | ninguém (o recorte nem abre um passo novo: o passo cai dentro do anterior) |
| F17 | Q3 com `if: ${{ failure() }}` | **VIVA** (32/32) | ninguém |
| F1 | `- uses: "actions/upload-artifact@<SHA>"` (aspas duplas) | MORTA (31/32) | `AC22`, mensagem "sem SHA" (não é a do contador) |
| F11 | o mesmo, aspas simples | MORTA (31/32) | `AC22`, "sem SHA" |
| F10 | `- uses: actions/upload-artifact@v4` (tag) | MORTA (31/32) | `AC22`, "sem SHA" |
| F13 | `uses: ./.github/actions/up` (ação local) | MORTA (31/32) | `AC22`, "sem SHA"; não é o upload-artifact |
| F9 | controle: `- name: Extra` e `uses:` com 8 espaços (forma que já é contada) | MORTA (31/32) | `REL-FIX-007 (AC3)`, mensagem do contador |
| F5 | `uses: someone/upload-artifact@<SHA>` (outro dono, fork) | VIVA (32/32) | ninguém; **não é a action oficial** |
| F8 | `run: gh release upload ...` (upload por outro meio) | VIVA (32/32) | ninguém; **não é `actions/upload-artifact`** |
| F3 | `- name:` e `uses:` com 10 espaços | n/a | YAML inválido (`mapping values are not allowed here`); o Actions recusaria o workflow |

Não conferido: se o Actions aceita `uses :` (F2) e `Actions/Upload-Artifact` em outra caixa (F4) e traço sozinho (F16, o YAML o aceita; o runner, não testei); não rodei o workflow no CI com nenhuma variante.

## Comportamento esperado

1. Um segundo passo `actions/upload-artifact`, escrito de qualquer das formas do escopo (D1), faz `assertRastroUpload` falhar com mensagem que diz **o job**, **quantos** passos de upload encontrou e **como consertar** (juntar num só passo, com a condição unificada, ou remover o extra).
2. O passo de upload real do `ci.yml`, como está, continua aceito (os 32 testes de hoje continuam verdes).
3. A prova de que a burla Q3 morre é um teste permanente (D2), não só uma mutação de gate.
4. `ci.yml` não muda.

## Critérios de Aceitação

1. **AC1 — a Q3 fica vermelha primeiro (TDD).** Antes de mexer em `assertRastroUpload`, o @dev acrescenta um teste que reproduz a Q3 (e F14, a mesma burla no smoke) **sem editar `ci.yml`** e vê o teste **falhar** contra o código de hoje; o comando e a saída (vermelho) ficam em "Dev Agent Record". Forma sugerida (D2): `assertRastroUpload` recebe o bloco do job como parâmetro opcional (`block = jobBlock(job)`), e o teste monta o bloco de `jobBlock('e2e-public')` e de `jobBlock('e2e-cross-browser')` acrescentando o passo extra, e espera `assert.throws` com a mensagem do AC3.
2. **AC2 — conta o upload nas duas formas de escrever o passo.** Passos com `uses: actions/upload-artifact@...` em linha própria (8 espaços, depois de `- name:` ou de outra chave) **e** com `- uses: actions/upload-artifact@...` na linha do traço entram no mesmo contador; o contador exige exatamente 1 por job. Vale para `e2e-public` e `e2e-cross-browser` (a função é uma só).
3. **AC3 — mensagem com o job e o conserto.** Com 0 ou 2 ou mais passos de upload, a mensagem começa por `ci.yml, job <id>:`, diz o número encontrado e o conserto ("junte-os num só passo, com a condição unificada da REL-FIX-006/REL-FIX-007" ou "devolva o passo de upload depois do resumo"), e cita as duas formas que o contador lê. Para o passo extra, nomeia o passo (valor de `name:` quando houver; senão a posição) para o @dev achar a linha.
4. **AC4 — o passo real continua aceito e o resto da função não muda de comportamento.** `ci.yml` real: nome por igualdade, condição por igualdade, `path` por igualdade, `retention-days: 7`, `if-no-files-found: ignore` e "upload depois do resumo" continuam como estão. O passo real, escrito com `- uses:` na linha do traço, **não** passa a ser aceito por acidente nem some do contador: o teste deixa explícito qual forma ele exige (D3).
5. **AC5 — mutações anteriores continuam mortas.** As 19 mutações da `REL-FIX-007` (M1, M2, M2b, M3, M4, M4b, M5, M5b, M6, M7, M7b, M8, M9, M10, M10b, M11, M12, M12b, M12c) e as 9 mortas do @qa (Q4, Q5, Q11, Q13, Q14, Q16, Q17, Q19, Q21) continuam **mortas**, por pelo menos um teste (a mensagem de Q4 e Q5 pode passar a ser a do contador, em vez de "sem SHA"; registrar). O controle Q20 continua verde. Registro por mutação em "Dev Agent Record" e no gate do @qa.
6. **AC6 — as mutações novas morrem.** Ver "Mutações e provas obrigatórias": N1 a N8 (e N9 e N10 se a D1 for B) mortas com a mensagem do AC3; controles C1 a C4 verdes.
7. **AC7 — nenhum falso positivo no `ci.yml` real.** O arquivo de guardrails, em `web/`, passa com o comando do AC8 sem mutação; os comentários de linha inteira e o texto `upload-artifact` dentro de `name:`, `run:` ou comentário de fim de linha não são contados (C2 a C4).
8. **AC8 — gate de saída.** Em `web/`: `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --test tests/unit/guardrails/ci-workflows.test.ts` verde (32 testes de hoje mais os novos). Da raiz: `npm run lint`, `npm run typecheck` e `npm test` verdes (a linha "Piso de cobertura: OK." continua; o arquivo de guardrails não conta para a cobertura, cabeçalho `:1-2`).
9. **AC9 — escopo do diff.** `git diff --name-only` contra a base contém só `web/tests/unit/guardrails/ci-workflows.test.ts` (e, se for preciso, um auxiliar de teste em `web/tests/unit/`), esta story e o gate do @qa. Nada em `.github/`, `web/src/`, `supabase/`, `docs/plano-conclusao-2026-12.md`, `docs/STATUS.md`. Sem import novo de `src/` (`guardrails-sem-import.test.ts` continua verde).
10. **AC10 — o comentário de limites acompanha.** O item (vi) (ou um item novo) do comentário de limites `:441-471` registra o que o contador lê e o que não lê (formas fora do escopo da D1), com a mesma linguagem dos itens (i) a (vi).
11. **AC11 — CI e fecho.** O CI do PR verde nos 9 checks obrigatórios; o orquestrador registra no Change Log o run do PR e o do `main`, e fecha o TEST-RF7-01 no gate da `REL-FIX-007` (campo `status` da issue e nota em `post_merge`, como fez com os demais).

## Mutações e provas obrigatórias

Aplicadas em **cópia de trabalho do `ci.yml`**, uma por vez, com o comando do AC8, e **desfeitas** (`git checkout -- .github/workflows/ci.yml`; `git status` limpo no fim). Nunca commitadas. O `harness.py` do @sm (`/tmp/claude-0/s/414586641564/scratchpad/sm-b33/harness.py`) é ponto de partida; vale refazer à mão.

**Novas (hoje vivas; devem morrer com a mensagem do AC3):**

| Id | Mutação | Entra se | Mata |
|---|---|---|---|
| N1 | Q3: `- uses: actions/upload-artifact@<SHA>` + `if: ${{ !cancelled() }}` no fim do `e2e-public` | A e B | contador (AC2) |
| N2 | a mesma burla no fim do `e2e-cross-browser` (F14) | A e B | contador |
| N3 | N1 com `if: ${{ failure() }}` (F17) | A e B | contador |
| N4 | `-   uses: ...` (F15) | A e B | contador |
| N5 | `- uses : ...` (F2) | B | contador |
| N6 | passo em fluxo `- { name: ..., uses: ..., ... }` (F6) | B | contador |
| N7 | `- uses: Actions/Upload-Artifact@<SHA>` (F4) | B | contador |
| N8 | traço sozinho e `uses:` na linha seguinte (F16) | B | contador (exige ajuste do recorte `:381`) |
| N9 | `- uses: "actions/upload-artifact@<SHA>"` e com aspas simples (F1, F11) | B | contador (hoje só o AC22 mata, com "sem SHA") |
| N10 | `- uses: actions/upload-artifact/merge@<SHA>` (F12) | B (D1) | contador |
| N11 | o **passo real** reescrito `- uses: ...` na linha do traço, sem mais nenhum upload | A e B | mensagem do AC4 (forma exigida) |

**Controles (devem continuar verdes):**

| Id | Controle |
|---|---|
| C1 | `ci.yml` real sem mutação |
| C2 | linha de comentário inteira `# - uses: actions/upload-artifact@<SHA>` dentro do job |
| C3 | passo `- name: Upload notes` com `run: echo ok` (a palavra "upload" sem `uses:`) |
| C4 | `run: echo "uses: actions/upload-artifact@x"` e comentário de fim de linha `# uses: actions/upload-artifact@<SHA>` |

**A repetir, mortas (AC5):** as 19 da `REL-FIX-007`, com a primeira linha da mensagem registrada:

| Id | Mutação | Quem mata hoje |
|---|---|---|
| M1 | `e2e-public`: `if: failure()` | `REL-FIX-007 (AC3)` |
| M2 | `e2e-public`: sem `id: public` | `REL-FIX-007 (AC3)` |
| M2b | `e2e-public`: sem `id: summary` | `REL-FIX-007 (AC3)` |
| M3 | `e2e-public`: `!cancelled() \|\| (...)` | `REL-FIX-007 (AC3)` |
| M4 | `e2e-public`: `!cancelled() && false && (...)` | `REL-FIX-007 (AC3)` |
| M4b | `e2e-public`: ramo `failed_attempts` em comentário de fim de linha | `REL-FIX-007 (AC3)` |
| M5 | `e2e-public`: `name: playwright-report-public` | `REL-FIX-007 (AC3)` |
| M5b | `e2e-cross-browser`: `name` sem `-${{ github.run_attempt }}` | `REL-FIX-006 (AC8)` |
| M6 | os dois jobs: sem `!web/test-results/**/trace.zip` | `REL-FIX-006 (AC8)` e `REL-FIX-007 (AC3)` |
| M7 | `e2e-public`: `retention-days: 3` | `REL-FIX-007 (AC3)` |
| M7b | `e2e-public`: sem `if-no-files-found: ignore` | `REL-FIX-007 (AC3)` |
| M8 | `e2e-public`: segundo upload (`if: failure()`, outro nome) colado ao job, forma de 8 espaços | `REL-FIX-007 (AC3)` |
| M9 | `e2e-public`: `web/test-results-x` no `path` | `REL-FIX-007 (AC3)` |
| M10 | `e2e-cross-browser`: sem o passo de upload | `REL-FIX-006 (AC8)` |
| M10b | `e2e-cross-browser`: sem `id: smoke` | `REL-FIX-006 (AC8)` |
| M11 | job `"e2e-extra":` com `container:` depois de `e2e-cross-browser` | `REL-FIX-007 (AC4)` |
| M12 | o mesmo job depois de `quality` | `REL-FIX-007 (AC4)` e `LOW-FIX-001 (TEST-RF4-01)` |
| M12b | M11 com `  "e2e-extra": # x` | `REL-FIX-007 (AC4)` |
| M12c | `e2e-public`: `run-e2e-group.mjs public-manual` (mesmo `id`) | `REL-FIX-007 (AC3)` |

e as 9 do @qa (descrições em `docs/qa/gates/REL-FIX-007-...yml:66-86`): Q4 (segundo upload com `uses:` entre aspas), Q5 (segundo upload por tag `v4`), Q11 (id de job com aspas simples), Q13 (`"e2e-extra" :` com espaço), Q14 (id entre aspas com job em forma de fluxo), Q16 (`id: "public"`), Q17 (`steps.public.conclusion` no lugar de `outcome`), Q19 (job entre aspas em `schema-drift.yml`), Q21 (`jobs: # x`); controle Q20 verde (espaços dentro de `${{ }}` normalizados).

Fica **fora** desta lista, e viva por decisão do gate (INFO-RF7-03): Q1, Q2 (passo-isca com o `id`), Q6, Q7 (chave duplicada), Q8 (`include-hidden-files`), Q9, Q10, Q12, Q15, Q18.

## Tarefas

- [ ] 1. O @po decide o escopo (D1), a forma da prova (D2) e a forma exigida do passo real (D3).
- [ ] 2. @dev (TDD, AC1): acrescentar o teste da Q3 e da F14 que falha contra o código de hoje; registrar o vermelho.
- [ ] 3. @dev: corrigir `assertRastroUpload` (contador, e recorte se a D1 pedir) com mensagem do AC3 (AC2, AC3, AC4).
- [ ] 4. @dev: testes das demais mutações do escopo (N3 em diante) e dos controles C2 a C4 (AC6, AC7); atualizar o comentário de limites (AC10).
- [ ] 5. @dev: `lint`, `typecheck`, `npm test` na raiz e o arquivo de guardrails em `web/` (AC8); conferir `git diff --name-only` (AC9).
- [ ] 6. @qa: repetir as mutações de AC5 e AC6 em `ci.yml` (desfeitas), gate; File List e Change Log.
- [ ] 7. Orquestrador: PR, CI, fecho do TEST-RF7-01 no gate da `REL-FIX-007` e atualização do plano (AC11).

## Riscos

- **RISK-B33-01, falso positivo.** Um contador largo demais conta `upload-artifact` em comentário, `name:` ou `run:` e reprova o `ci.yml` real. Mitigação: ancorar na chave `uses` (não em `upload-artifact` solto) e testar C2 a C4.
- **RISK-B33-02, mudar o recorte `:381` muda os outros passos.** Se o `split` passar a normalizar a primeira linha do passo (por exemplo, para ler `- id: public`), os testes `id:`, `if:` e `name:` passam a aceitar formas que hoje recusam (Q1 e Q2 seguem iscas, mas `- id: summary` passaria a valer). Isso é mudança de comportamento fora do pedido. Mitigação: contar uploads por função própria, deixando `steps` como está, e dizer na D3 o que a função exige do passo real.
- **RISK-B33-03, guardrail de texto.** Continua sendo leitura de texto, não prova de execução (limite (i)). O contador não substitui o AC7 da `REL-FIX-007` (run do PR sem artefato `playwright-*`).
- **RISK-B33-04, forma que o Actions não aceita.** F2, F4 e F16 são YAML válido, mas **não conferi** se o Actions as aceita; recusá-las no guardrail falha do lado seguro (mensagem manda reescrever).
- **RISK-B33-05, cegueira do AC22.** `uses :` e `uses: "..."` escapam do `AC22` (F2 passou 32/32 mesmo sem SHA). É outro guardrail e **não entra** aqui (ver D5).

## Fora de escopo

- Mudar `ci.yml`, o `path`, a retenção, a condição ou o nome do artefato.
- Passo-isca com o `id` (Q1, Q2), chave duplicada (Q6, Q7), `include-hidden-files` (Q8), `|| true` (Q9) e as demais vivas do gate (INFO-RF7-03).
- Upload por outro meio (`gh`, `curl`, `run:`; F8): não há como reconhecer um upload arbitrário por texto sem falso positivo; a defesa é o AC7 da `REL-FIX-007` (run sem artefato) e o `permissions` sem escrita (`AC22`, `:94`).
- Action de outro dono ou fork (F5): não é `actions/upload-artifact`; o `AC22` só exige SHA, não o dono. Se o @po quiser, vira item novo.
- Ação local (F13): já morre no `AC22`.
- Tornar o `AC22` ciente de `uses :` e de chave entre aspas (D5).
- Qualquer mudança nos guardrails de outros jobs ou workflows.

## Decisões abertas para o @po

- **D1 — Escopo do contador: só o `- uses:` ou todas as formas de escrever o passo?** O plano e o gate pedem "as duas formas de escrever o passo" (`uses:` em linha própria e `- uses:` na linha do traço).
  - **Fato:** a F2, F4, F6, F12, F15 e F16 também passam hoje 32/32; F1, F10, F11 morrem só pelo `AC22`, com mensagem de SHA, não de contagem.
  - **Opção A (mínimo do pedido):** `- uses:` e `-   uses:` (N1 a N4, N11). Uma regex a mais.
  - **Opção B (recomendada):** A mais `uses :`, caixa diferente, passo em fluxo, traço sozinho, aspas (as aspas passam a ser contadas, mas o AC22 já as mata) e a sub-ação `actions/upload-artifact/merge` (N5 a N10). Custo: o contador vira função própria sobre o texto do job (RISK-B33-02) e o recorte de passos aceita o traço sozinho. O gate chamou a Q3 de "forma comum de YAML"; as outras são mais raras e exigem intenção, mas o custo adicional é pequeno e a mensagem passa a ser a certa.
  - **Recomendação do @sm:** B para N5 a N9; **N10 (sub-ação `merge`) fica a critério do @po**: ela junta artefatos já enviados, não envia arquivo novo do job, mas também grava artefato. Fica fora, nos dois casos, F5, F8 e F13.
- **D2 — Como provar o vermelho e o verde: teste permanente ou só mutação de gate?** Hoje o arquivo só lê o `ci.yml` real e não há teste do próprio guardrail (nenhum `assert.throws` em `guardrails/`). **Recomendação:** teste permanente, com `assertRastroUpload` aceitando o bloco do job como parâmetro (`block = jobBlock(job)`) e os testes alimentando blocos mutados em memória; assim o vermelho do AC1 é reproduzível sem tocar `ci.yml` e as mutações N1 a N11 viram regressão automática. Alternativa: só mutação por substituição em cópia (como na `REL-FIX-007`), sem teste novo; é mais barata, mas o TDD do AC1 fica "falha na mão".
- **D3 — O passo real, escrito com `- uses:` na linha do traço, é aceito?** Hoje a função exige o passo real com `uses:` em 8 espaços (e `if:`, `name:` etc. em 8 e 10); a forma `- uses:` do passo real faria "0 passos". **Recomendação:** manter essa exigência (o passo real segue o padrão do arquivo, `- name:` primeiro) e dizer isso na mensagem de 0 passos; o contador conta nas duas formas, a função só aceita o passo real numa. Alternativa: aceitar o real nas duas formas (muda o recorte e o RISK-B33-02).
- **D4 — Quem prova as mutações?** O plano põe `@dev` e `@qa`. **Recomendação:** @dev prova o vermelho e as N novas no TDD; @qa refaz, uma por vez e com `git checkout --`, as 19 mais as 9 mais as novas, e assina o gate.
- **D5 — O `AC22` cego a `uses :` e a `uses: "..."` vira item novo?** Achado desta redação (F2 passa o `AC22` mesmo sem SHA, F1 e F11 morrem só porque a regex pega a aspa). **Recomendação:** não ampliar esta story; o @po decide se vira linha nova no plano. Não inventei o item.
- **D6 — Estimativa.** 0,25 dia (plano) cobre A e a D2 recomendada. Com B inteira, 0,3 a 0,4 (palpite, não medido).

## Texto proposto para o plano

Para o orquestrador aplicar em `docs/plano-conclusao-2026-12.md` (Sprint B, linha B-33). Esta story não edita o plano. Colunas: id, descrição, executor, dependência, estimativa, critério. Ajustar ao que o @po decidir em D1 a D3 e ao resultado real.

**Estado "Implementada (story `REL-FIX-016`), aguardando CI do PR e merge":**

| B-33 | **Implementada em 2026-12-06, aguardando CI do PR e merge** (story `REL-FIX-016`, GO `<nota>`/10; gate do `@qa` `<veredito>`: `<n>` mutações novas e as 19 da `REL-FIX-007` mais as 9 do `@qa` mortas, controles verdes; `npm test` `<total>`). Guardrail do upload do rastro (`web/tests/unit/guardrails/ci-workflows.test.ts`, `assertRastroUpload`), achado TEST-RF7-01 do gate da `REL-FIX-007` (low): um segundo passo `actions/upload-artifact` escrito com `- uses:` na linha do traço não era contado no "exatamente um upload" (o filtro exigia `uses:` com 8 espaços); com `if: !cancelled()` ele subiria artefato em todo run verde, num repositório público. Agora o contador lê as duas formas de escrever o passo `<e as formas extras decididas na D1>`, com mensagem que diz o job, quantos achou e o conserto; a prova da burla é teste permanente `<se D2 = teste>`. Só o arquivo de teste mudou; `ci.yml` intacto | `@dev` `@qa` | — | 0,25 d | A burla Q3 do gate da `REL-FIX-007` morre com mensagem que diz o job e o conserto; mutações anteriores continuam mortas; lint, typecheck e test verdes |

**Estado "Concluída":**

| B-33 | **Concluída em `<data>`** (story `REL-FIX-016` Done, GO `<nota>`/10, gate do `@qa` `<veredito>`; mesclada pelo PR #`<n>`, `<sha>`; CI do PR, run `<id>`: `<n>` checks success, 1 skipped, tentativa 1; CI do `main` depois do merge, run `<id>` (push, `<sha>`): todo verde). Guardrail do upload do rastro (`web/tests/unit/guardrails/ci-workflows.test.ts`, `assertRastroUpload`), achado TEST-RF7-01 do gate da `REL-FIX-007` (low) fechado: o contador de uploads lê as duas formas de escrever o passo (`uses:` em linha própria e `- uses:` na linha do traço) `<e as extras da D1>`; a burla Q3 (segundo upload `- uses:` com `if: !cancelled()`, antes viva em 32/32) agora falha com mensagem que diz o job e o conserto; as 19 mutações da `REL-FIX-007` e as 9 do `@qa` seguem mortas, controles verdes. Só o arquivo de teste mudou, `ci.yml` intacto | `@dev` `@qa` | — | 0,25 d | A burla Q3 do gate da `REL-FIX-007` morre com mensagem que diz o job e o conserto; mutações anteriores continuam mortas; lint, typecheck e test verdes |

## Dev Agent Record

(a preencher pelo @dev: vermelho do AC1, verde, mutações)

## QA Results

(a preencher pelo @qa)

## File List

(vazia; o @dev preenche na execução)

## Registro do @sm

- Rascunho redigido pelo @sm (River) em 2026-12-06 a partir de `docs/plano-conclusao-2026-12.md:93`, do gate `docs/qa/gates/REL-FIX-007-...yml`, da story `REL-FIX-007`, de `web/tests/unit/guardrails/ci-workflows.test.ts:227-237, 380-439, 441-471` e de `.github/workflows/ci.yml:365-375, 455-467`. Modelo de formato: `REL-FIX-014` (a `LAB-FIX-011` não existe nesta árvore).
- Reproduzi por execução a Q3 e 16 variantes distintas (tabela "Medições"), com o comando do AC8, restaurando o `ci.yml` a cada rodada; `git status` limpo antes da escrita. Não rodei `npm test` completo, `lint` nem `typecheck` (não há código novo).
- `[AUTO-DECISION]` O identificador é `REL-FIX-016`, o do pedido do orquestrador → não verifiquei `REL-FIX-015` em outros ramos (reason: instrução explícita).
- `[AUTO-DECISION]` Escopo proposto A (mínimo do pedido) ou B (recomendada) fica para o @po (D1) → o item pede "as duas formas de escrever o passo", e as demais formas não foram pedidas (reason: não inventar requisito).
- `[AUTO-DECISION]` Teste permanente do guardrail (D2) é recomendação, não imposição → muda a estrutura do arquivo de teste, que hoje só lê o `ci.yml` real.
- Não conferido: aceitação pelo Actions de F2, F4 e F16; efeito de Node diferente de 22.23.5; CI com qualquer variante; os controles C2 a C4 e N11 (só desenhados, não executados); CodeRabbit (só no WSL do dono).

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-06 | 0.1 | Rascunho a partir do item B-33 e do achado TEST-RF7-01, com a Q3 reproduzida por execução (VIVA, 32/32), 16 formas extras testadas, mutações, riscos e decisões D1 a D6 para o @po | River (@sm) |
