# REL-FIX-016 — O guardrail do upload do rastro conta o passo `actions/upload-artifact` nas duas formas de escrever (TEST-RF7-01)

**Status:** Done (2026-12-06; mesclada pelo PR #76, merge `c8ea1b5`; gate do `@qa` PASS na reconferência; CI do PR: run `47708766802` (`pull_request`, cabeça `7fe24a2`, tentativa 1): 12 jobs success e 1 skipped, sem repetição de teste; "Quality Gates" com 1210 testes, `src/lib/**` 94.06%, 93.30% e 93.97% contra o piso 93/92/92 e `src/app/api/**` 91.86%, 86.40% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 178 passed e 4 skipped; "E2E Smoke" 3 passed em cada um dos três navegadores.)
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

## O que já existe (conferido por leitura e por execução em `local/b33`, 2026-12-06)

Nota do @po: o `local/b33` está sobre `6d059a8` (não `567a51c`, como dizia o rascunho); `git diff --stat 567a51c 6d059a8 -- .github web/tests/unit/guardrails` é vazio, então as referências abaixo valem nas duas cabeças.

- `ci.yml` no `e2e-public` (`:365-375`): passo `Upload Playwright report`, `if:` unificado, `uses: actions/upload-artifact@ea165f8d...` com comentário de versão no fim da linha, `name: playwright-report-public-${{ github.run_attempt }}`, `path` de 3 linhas, `if-no-files-found: ignore`, `retention-days: 7`. O `e2e-cross-browser` (`:455-467`) é igual no `if`, no `path`, na retenção e no `if-no-files-found`; o `name` é `playwright-smoke-${{ matrix.project }}-${{ github.run_attempt }}`.
- `withoutComments` (`:227`) tira só linhas **inteiras** de comentário; `jobBlock(id)` (`:230-237`) devolve o bloco do job sem elas. Um comentário no fim da linha continua no texto (limite (iii), `:457-460`).
- `AC22` (`:84-91`) confere que todo `uses:` do repositório (inclusive `- uses:`) está fixado por SHA de 40 caracteres, mas só vê a chave escrita exatamente `uses:` (`/^\s*(?:-\s+)?uses:\s*(\S+)/gm`). Mata o segundo upload escrito com tag ou com o **valor** entre aspas, com a mensagem "sem SHA" (não a do contador). Não vê `uses :`, passo em fluxo nem a **chave** entre aspas (`"uses":`): as três passam sem SHA (medido pelo @po; ver D5).
- O comentário de limites declarados vai de `:448` a `:470` (itens (i) a (vi)); não há `assert.throws` em nenhum arquivo de `web/tests/unit/guardrails/` (conferido pelo @po).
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

1. Um segundo passo `actions/upload-artifact`, escrito de qualquer forma (D1: as duas formas lidas pelo contador e, por trava "falha fechada", qualquer outra), faz `assertRastroUpload` falhar com mensagem que diz **o job**, **quantos** passos de upload encontrou e **como consertar** (juntar num só passo, com a condição unificada, ou remover o extra).
2. O passo de upload real do `ci.yml`, como está, continua aceito (os 32 testes de hoje continuam verdes).
3. A prova de que a burla Q3 morre é um teste permanente (D2), não só uma mutação de gate.
4. `ci.yml` não muda.

## Critérios de Aceitação

1. **AC1 — a Q3 fica vermelha primeiro (TDD).** Ordem (D2): (a) refatoração pura: `assertRastroUpload` passa a receber o bloco do job como parâmetro opcional (`block = jobBlock(job)`), sem mudar mais nada; os 32 testes continuam verdes (registrar); (b) o @dev acrescenta o teste que reproduz a Q3 (e a F14, a mesma burla no smoke) **sem editar `ci.yml`**: monta o bloco de `jobBlock('e2e-public')` e de `jobBlock('e2e-cross-browser')` acrescentando o passo extra **em memória** e espera `assert.throws` com a mensagem do AC3; vê o teste **falhar** contra o contador de hoje; (c) só então corrige o contador. Comando e saída do vermelho ficam em "Dev Agent Record".
2. **AC2 — conta o upload nas duas formas de escrever o passo e falha fechado nas demais.** Duas contagens sobre o bloco do job (o de `jobBlock`, sem comentários de linha inteira), na mesma função, para `e2e-public` e `e2e-cross-browser`:
   - **(a) passos reconhecidos:** passos cujo `uses: actions/upload-artifact@<SHA de 40>` está em linha própria com 8 espaços (depois de `- name:` ou de outra chave) **ou** na linha do traço (`- uses: ...`, que depois do recorte `:381` fica no início do passo). Exige exatamente 1.
   - **(b) trava "falha fechada":** o número de ocorrências do texto `upload-artifact`, sem diferenciar caixa, no bloco do job tem de ser **igual** ao de passos reconhecidos em (a). Qualquer forma que (a) não lê (`uses :`, outra caixa, fluxo `{ uses: ... }`, traço sozinho, `-   uses:`, aspas, tag, sub-ação `upload-artifact/merge`, fork `<outro>/upload-artifact`) derruba o teste sem precisar ser enumerada.
   - O recorte de passos (`:381`) **não muda** (RISK-B33-02).
3. **AC3 — mensagem com o job e o conserto.** Com 0 ou 2 ou mais passos reconhecidos, ou com (b) diferente de (a), a mensagem começa por `ci.yml, job <id>:`, diz os números encontrados (passos reconhecidos e ocorrências de `upload-artifact`), cita as duas formas que o contador lê e o conserto ("junte-os num só passo, com a condição unificada da REL-FIX-006/REL-FIX-007", "devolva o passo de upload depois do resumo" ou "reescreva o passo numa das duas formas lidas; texto `upload-artifact` em `run:`, `name:` ou comentário de fim de linha também conta"). Para o @dev achar a linha, lista as linhas do bloco que contêm `upload-artifact` (texto aparado, sem número de linha do arquivo se não for fácil de obter).
4. **AC4 — o passo real continua aceito e o resto da função não muda de comportamento.** `ci.yml` real: nome por igualdade, condição por igualdade, `path` por igualdade, `retention-days: 7`, `if-no-files-found: ignore` e "upload depois do resumo" continuam como estão. Pela D3, o passo real é aceito nas **duas** formas lidas (`- name:` + `uses:` em linha própria, como hoje, ou `- uses:` na linha do traço com as demais chaves a 8 espaços): é o mesmo YAML, e as demais exigências continuam valendo sobre o passo reconhecido. Prova: controle C5 verde.
5. **AC5 — mutações anteriores continuam mortas.** As 19 mutações da `REL-FIX-007` (M1, M2, M2b, M3, M4, M4b, M5, M5b, M6, M7, M7b, M8, M9, M10, M10b, M11, M12, M12b, M12c) e as 9 mortas do @qa (Q4, Q5, Q11, Q13, Q14, Q16, Q17, Q19, Q21) continuam **mortas**, por pelo menos um teste (a mensagem de Q4 e Q5 pode passar a ser a do contador, além de "sem SHA"; registrar). O controle Q20 continua verde. Registro por mutação em "Dev Agent Record" e no gate do @qa.
6. **AC6 — as mutações novas morrem.** Ver "Mutações e provas obrigatórias": N1 a N10 e N12 mortas com a mensagem do AC3, cada uma por teste permanente em memória (D2) **e** pelo @qa em cópia do `ci.yml` (D4); controles C1 a C3, C5 e C6 verdes; FP1 vermelho com a mensagem do AC3 (falso positivo aceito, falha alto).
7. **AC7 — nenhum falso positivo no `ci.yml` real.** O arquivo de guardrails, em `web/`, passa com o comando do AC8 sem mutação (C1). Comentário de linha inteira não conta (C2); a palavra "upload" sem `upload-artifact` não conta (C3); `actions/download-artifact` não conta (C6). O texto `upload-artifact` dentro de `run:`, `name:` ou comentário de fim de linha **conta** e falha alto (FP1): falso positivo aceito, no padrão dos limites (iii) e (iv), porque a alternativa (tirar comentário de fim de linha, interpretar aspas) reabre a burla.
8. **AC8 — gate de saída.** Em `web/`: `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --test tests/unit/guardrails/ci-workflows.test.ts` verde (32 testes de hoje mais os novos). Da raiz: `npm run lint`, `npm run typecheck` e `npm test` verdes (a linha "Piso de cobertura: OK." continua; o arquivo de guardrails não conta para a cobertura, cabeçalho `:1-2`).
9. **AC9 — escopo do diff.** `git diff --name-only` contra a base contém só `web/tests/unit/guardrails/ci-workflows.test.ts` (e, se for preciso, um auxiliar de teste em `web/tests/unit/`), esta story e o gate do @qa. Nada em `.github/`, `web/src/`, `supabase/`, `docs/plano-conclusao-2026-12.md`, `docs/STATUS.md`. Sem import novo de `src/` (`guardrails-sem-import.test.ts` continua verde).
10. **AC10 — o comentário de limites acompanha.** Um item novo (vii) no comentário de limites (`:448-470`), com a mesma linguagem dos itens (i) a (vi), registra: as duas formas que o contador lê; a trava "falha fechada" e o falso positivo aceito (FP1); e o que **não** é lido: upload por outro meio em `run:` (`gh`, `curl`; F8) e ação de outro nome que suba arquivo (limite conhecido, a defesa é o AC7 da `REL-FIX-007`, run sem artefato `playwright-*`, e o `permissions` sem escrita do `AC22`).
11. **AC11 — CI e fecho.** O CI do PR verde nos 9 checks obrigatórios; o orquestrador registra no Change Log o run do PR e o do `main`, e fecha o TEST-RF7-01 no gate da `REL-FIX-007` (campo `status` da issue e nota em `post_merge`, como fez com os demais).

## Mutações e provas obrigatórias

Duas camadas (D2, D4): (1) **teste permanente em memória** (o @dev): cada N e cada controle abaixo vira caso de teste que alimenta `assertRastroUpload` com o bloco do job mais a mutação, sem tocar `ci.yml`; (2) **mutação em cópia de trabalho do `ci.yml`** (o @qa): uma por vez, com o comando do AC8, e **desfeita** (`git checkout -- .github/workflows/ci.yml`; `git status` limpo no fim), nunca commitada, para provar que o `ci.yml` real é lido pelo mesmo caminho. O `harness.py` do @sm (`/tmp/claude-0/s/414586641564/scratchpad/sm-b33/harness.py`) e o `po_harness.py` do @po (`/tmp/claude-0/s/414586641564/scratchpad/po-b33/po_harness.py`) são ponto de partida.

**Novas (hoje vivas; devem morrer com a mensagem do AC3).** "Mata" diz qual contagem do AC2 pega a forma:

| Id | Mutação | Mata |
|---|---|---|
| N1 | Q3: `- uses: actions/upload-artifact@<SHA>` + `if: ${{ !cancelled() }}` no fim do `e2e-public` | (a), 2 passos reconhecidos |
| N2 | a mesma burla no fim do `e2e-cross-browser` (F14) | (a) |
| N3 | N1 com `if: ${{ failure() }}` (F17) | (a) |
| N4 | `-   uses: ...` (F15) | (b) |
| N5 | `- uses : ...` (F2) | (b) |
| N6 | passo em fluxo `- { name: ..., uses: actions/upload-artifact@<SHA>, ... }` (F6) | (b) |
| N7 | `uses: Actions/Upload-Artifact@<SHA>` (F4) | (b) |
| N8 | traço sozinho e `uses:` na linha seguinte (F16; o passo cai dentro do anterior, sem mudar o recorte) | (b) |
| N9 | `- uses: "actions/upload-artifact@<SHA>"` e com aspas simples (F1, F11) | (b), além do `AC22` |
| N10 | `uses: actions/upload-artifact/merge@<SHA>` (F12) | (b) |
| N12 | `uses: someone/upload-artifact@<SHA>` (F5, fork; morre por consequência da trava, sem requisito próprio) | (b) |

**Controles (devem continuar verdes):**

| Id | Controle |
|---|---|
| C1 | `ci.yml` real sem mutação |
| C2 | linha de comentário inteira `# - uses: actions/upload-artifact@<SHA>` dentro do job |
| C3 | passo `- name: Upload notes` com `run: echo ok` (a palavra "upload" sem `upload-artifact`) |
| C5 | o **passo real** reescrito com `- uses: actions/upload-artifact@<SHA>` na linha do traço, `name:` do passo depois e as demais chaves inalteradas, sem mais nenhum upload (D3: aceito) |
| C6 | passo `- name: Baixar` com `uses: actions/download-artifact@<SHA>` (não é upload) |

**Falso positivo aceito (deve falhar alto, com a mensagem do AC3):**

| Id | Caso |
|---|---|
| FP1 | `run: echo "upload-artifact"` num passo do job, e, em outra rodada, comentário de fim de linha `# actions/upload-artifact` numa linha com código |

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

- [x] 1. O @po decide o escopo (D1), a forma da prova (D2) e a forma exigida do passo real (D3). Ver "Validação do @po".
- [x] 2. @dev (TDD, AC1): refatorar `assertRastroUpload` para receber o bloco (32 verdes), acrescentar o teste em memória da Q3 e da F14 e registrar o vermelho.
- [x] 3. @dev: corrigir `assertRastroUpload` com as contagens (a) e (b) do AC2, sem mudar o recorte `:381`, com a mensagem do AC3 (AC2, AC3, AC4).
- [x] 4. @dev: testes em memória das demais mutações (N3 a N10, N12), dos controles C2, C3, C5, C6 e do FP1 (AC6, AC7); acrescentar o item (vii) ao comentário de limites (AC10).
- [x] 5. @dev: `lint`, `typecheck`, `npm test` na raiz e o arquivo de guardrails em `web/` (AC8); conferir `git diff --name-only` (AC9).
- [x] 6. @qa: repetir as mutações de AC5 e AC6 em `ci.yml` (desfeitas), gate; File List e Change Log.
- [x] 7. Orquestrador: PR, CI, fecho do TEST-RF7-01 no gate da `REL-FIX-007` e atualização do plano (AC11).

## Riscos

- **RISK-B33-01, falso positivo.** A trava (b) do AC2 conta `upload-artifact` solto, então o texto em `run:`, `name:` ou comentário de fim de linha reprova o job (FP1). Decisão do @po: aceito, falha alto e com mensagem (padrão dos limites (iii) e (iv)); hoje o `ci.yml` real tem 1 ocorrência por job, igual aos passos reconhecidos (medido pelo @po, `count-probe.txt`). Comentário de linha inteira não conta (C2).
- **RISK-B33-02, mudar o recorte `:381` muda os outros passos.** Se o `split` passar a normalizar a primeira linha do passo (por exemplo, para ler `- id: public`), os testes `id:`, `if:` e `name:` passam a aceitar formas que hoje recusam (Q1 e Q2 seguem iscas, mas `- id: summary` passaria a valer). Isso é mudança de comportamento fora do pedido. Mitigação (decidida): o recorte não muda; a F16 (traço sozinho) morre pela trava (b), sem ajuste do recorte.
- **RISK-B33-03, guardrail de texto.** Continua sendo leitura de texto, não prova de execução (limite (i)). O contador não substitui o AC7 da `REL-FIX-007` (run do PR sem artefato `playwright-*`).
- **RISK-B33-04, forma que o Actions não aceita.** F2, F4 e F16 são YAML válido, mas **não conferi** se o Actions as aceita; recusá-las no guardrail falha do lado seguro (mensagem manda reescrever).
- **RISK-B33-05, cegueira do AC22.** `uses :`, passo em fluxo e chave entre aspas (`"uses":`) escapam do `AC22`: com `actions/download-artifact@v4` (sem SHA), as três passaram 32/32, e o controle `- uses: actions/download-artifact@v4` morreu no `AC22` (medido pelo @po, `run-po-d5.txt`). O **valor** entre aspas (`uses: "..."`, F1, F11) não escapa: morre no `AC22`. É outro guardrail e **não entra** aqui; vira a linha B-51 do plano (D5).

## Fora de escopo

- Mudar `ci.yml`, o `path`, a retenção, a condição ou o nome do artefato.
- Passo-isca com o `id` (Q1, Q2), chave duplicada (Q6, Q7), `include-hidden-files` (Q8), `|| true` (Q9) e as demais vivas do gate (INFO-RF7-03).
- Upload por outro meio (`gh`, `curl`, `run:`; F8) e ação de outro nome que suba arquivo: não há como reconhecer um upload arbitrário por texto sem falso positivo; a defesa é o AC7 da `REL-FIX-007` (run sem artefato) e o `permissions` sem escrita (`AC22`, `:94`). **Limite conhecido do guardrail**, registrado no item (vii) (AC10), sem linha nova no plano.
- Action de outro dono ou fork com o nome `upload-artifact` (F5): sem requisito próprio; morre por consequência da trava (b) (N12). Fork com outro nome cai no item anterior.
- Ação local (F13): já morre no `AC22`.
- Tornar o `AC22` ciente de `uses :`, de passo em fluxo e de chave entre aspas: linha B-51 do plano (D5).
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

## Validação do @po (Pax, 2026-12-06)

Checklist de 10 pontos de `.claude/rules/story-lifecycle.md` (Phase 2), aplicada ao rascunho com conferência no código do worktree (`local/b33`, cabeça `a646f36`, sobre `6d059a8`) e nas evidências do @sm em `/tmp/claude-0/s/414586641564/scratchpad/sm-b33/`. Evidências do @po fora do repositório: `/tmp/claude-0/s/414586641564/scratchpad/po-b33/` (`po_harness.py`, `run-po.txt`, `run-po-d5.txt`, `count_probe.mjs`, `count-probe.txt`, `design_probe.mjs`, `design-probe.txt`). Nota antes das correções; as correções já estão aplicadas acima.

**Reexecutado pelo @po** (Node 22.23.5, comando do AC8 em `web/`, `ci.yml` restaurado com `git checkout -- .github/workflows/ci.yml` no `finally`; `git status` limpo depois): linha de base 32/32; **Q3 VIVA (32/32)**, F14 VIVA, F2 VIVA, F16 VIVA, F15 VIVA, como o @sm mediu. AC22 com `actions/download-artifact@v4` sem SHA: `- uses :`, fluxo `- { name: X, uses: ... }` e chave `"uses":` VIVAS (32/32); controle `- uses: actions/download-artifact@v4` MORTO no `AC22` ("sem SHA"). Uma primeira sonda com `actions/checkout@v4` morreu pelo G2 (`persist-credentials`), não pelo `AC22`; descartada. Ensaio da trava (b) do AC2 em memória (`design_probe.mjs`, só as contagens, não a função inteira): no `ci.yml` real, 1 ocorrência de `upload-artifact` e 1 passo reconhecido em cada um dos dois jobs; N1, N3 a N10 e N12 vermelhos; C1, C2, C3, C5 e C6 verdes; FP1 vermelho.

**Conferido (sem divergência):** `assertRastroUpload` em `ci-workflows.test.ts:380`, recorte `:381`, filtro de 8 espaços `:394`, chamadas `:437` e `:442`; `withoutComments` `:227`, `jobBlock` `:230-237`; `AC22` `:84-91` com a regex citada; limite (iii) `:457-460`; cabeçalho `:1-2`; `ci.yml` com os 5 `actions/upload-artifact` em `:88`, `:146`, `:234`, `:367`, `:457`, todos com `uses:` em linha própria; linha B-33 em `docs/plano-conclusao-2026-12.md:93`; gate da `REL-FIX-007` com o TEST-RF7-01 em `:166` e a Q3 em `:68`.

**Corrigido na story:** base do worktree (`6d059a8`, sem diferença nos arquivos citados em relação a `567a51c`); faixa do comentário de limites (`:448-470`, não `:441-471`); `AC22` em `:84-91`; RISK-B33-05 (o valor entre aspas não escapa do `AC22`; escapam `uses :`, fluxo e chave entre aspas); AC1 (a refatoração do parâmetro vem antes do vermelho, senão o teste em memória não compila contra o código de hoje); AC2 (trava "falha fechada"); AC3 (nomear o passo extra pelo `name:` não funciona nas formas em fluxo e traço sozinho; passa a listar as linhas com `upload-artifact`); AC4 e N11 (D3); AC6, AC7, AC10; tabela de mutações (sem coluna "Entra se", N12, C5, C6, FP1; C4 virou FP1).

| # | Ponto | Nota | Observação |
|---|---|---|---|
| 1 | Título claro e objetivo | 1 | Diz o guardrail, o que muda e o achado. |
| 2 | Descrição completa | 1 | Mecanismo do escape explicado com arquivo:linha; Q3 e 16 formas medidas; refs conferidas, duas faixas de linha corrigidas. |
| 3 | ACs testáveis | 0,5 | AC1 pedia o vermelho "antes de mexer" na função, mas o teste em memória precisa do parâmetro novo; AC3 pedia nomear o passo extra, impraticável nas formas F6 e F16; C4 contradizia a trava. Corrigidos. |
| 4 | Escopo (dentro e fora) | 1 | `ci.yml` intacto, AC9 com o diff permitido, fora de escopo explícito. |
| 5 | Dependências | 1 | Nenhuma; base `6d059a8` tem o guardrail da `REL-FIX-007`. |
| 6 | Estimativa | 1 | 0,25 d do plano (D6). |
| 7 | Valor | 1 | Repositório público: segundo upload em todo run verde perderia a guarda do AC7 e do AC8 da `REL-FIX-007`. |
| 8 | Riscos | 0,5 | RISK-B33-05 trocava o valor entre aspas (que morre) pela chave entre aspas (que escapa) e não citava o fluxo; RISK-B33-01 passa a ser falso positivo aceito. Corrigidos. |
| 9 | Definição de pronto | 1 | AC8, AC9 e AC11 cobrem gate local, diff e CI. |
| 10 | Alinhamento com a fonte | 0,5 | A letra da B-33 pede "as duas formas"; a D1 do rascunho oferecia enumerar mais formas (opção B), o que é requisito além da letra. Resolvido na D1: as duas formas são as lidas; a trava fecha o resto sem enumerar formas novas. |

**Nota: 8,5/10. Veredito: GO** (≥ 7), com as correções aplicadas nesta revisão. Status: `Draft` → `Ready`.

### Decisões do @po

Prevalecem sobre as recomendações do @sm.

- **D1 → o contador lê as duas formas pedidas pela B-33 e falha fechado no resto (requisito, AC2 (a) e (b)); rejeitadas as opções A e B do rascunho.** Razões: (1) a B-33 pede "contar os uploads pelas duas formas de escrever o passo"; (a) faz exatamente isso, sem inventar formas (artigo IV); (2) a opção A deixa vivas F2, F4, F6, F12 e F16, e a opção B exige enumerar formas uma a uma (regex nova por forma e ajuste do recorte para a F16, RISK-B33-02), sempre atrás da próxima grafia; (3) a trava (b) não é requisito novo: é a forma de o "exatamente um" valer de verdade, e custa uma contagem a mais na mesma função; mata N4 a N10 e N12 sem enumerá-las e sem mexer no recorte (ensaio em `design-probe.txt`); (4) o custo é o falso positivo FP1 (texto `upload-artifact` em `run:`, `name:` ou comentário de fim de linha), que falha alto com mensagem, no padrão já aceito dos limites (iii) e (iv); hoje não há nenhum no `ci.yml` (`count-probe.txt`). A sub-ação `merge` (N10) e o fork com o mesmo nome (N12) morrem por consequência, sem requisito próprio. Adotada como **requisito** (não sugestão) porque é mais simples e mais segura que as duas opções do rascunho.
- **D2 → teste permanente com bloco em memória (requisito, AC1 e AC6).** `assertRastroUpload(job, testsId, testsPattern, expectedName, block = jobBlock(job))`; as duas chamadas atuais (`:437`, `:442`) não passam o bloco, então o comportamento sobre o `ci.yml` real não muda: os 32 testes continuam lendo o arquivo real (C1) e as 19 mutações da `REL-FIX-007` mais as 9 do @qa continuam provadas em cópia do `ci.yml` (AC5). O vermelho do TDD não exige editar o `ci.yml`.
- **D3 → o passo real é aceito nas duas formas lidas (contraria o @sm).** É o mesmo YAML; recusar `- uses:` no passo real seria falso positivo sem ganho de proteção, e as demais exigências (nome, condição, `path`, retenção, `if-no-files-found`, ordem) continuam valendo sobre o passo reconhecido. Sai de graça com o filtro (a), sem mudar o recorte. A N11 do rascunho vira o controle C5 (verde).
- **D4 → @dev prova o vermelho e todas as N, controles e FP1 por teste em memória; @qa refaz em cópia do `ci.yml`, uma por vez com `git checkout --`, as 19 da `REL-FIX-007`, as 9 do @qa, o Q20 e as N1, N2, N4, N5, N8 e N9 (amostra das duas contagens e dos dois jobs), e assina o gate.** O teste em memória prova a função; a mutação em arquivo prova que o `ci.yml` real chega a ela pelo mesmo `jobBlock`.
- **D5 → defeito real, fora do escopo, linha nova B-51 no plano.** Medido: `- uses : actions/download-artifact@v4`, `- { name: X, uses: actions/download-artifact@v4 }` e `- "uses": actions/download-artifact@v4` passam 32/32 sem SHA; o controle `- uses: actions/download-artifact@v4` morre no `AC22`. É regressão possível (nenhum workflow usa essas formas hoje), mesma classe do TEST-RF7-01, em outro teste; ampliar esta story misturaria dois guardrails no mesmo gate. Texto da linha em "Texto proposto para o plano". Não conferi se o GitHub Actions aceita essas três formas.
- **D6 → 0,25 d (a do plano), sem acréscimo.** A trava (b) substitui a enumeração de formas da opção B; o trabalho é um parâmetro, uma contagem a mais, uma mensagem e cerca de 17 casos em memória. Palpite, não medido.

### O que o @po não conferiu

- Não rodei `npm test`, `lint` nem `typecheck` (sem código novo nesta etapa); só o arquivo de guardrails isolado.
- O ensaio da trava aplicou só as contagens do AC2 a blocos em memória, não a função inteira; em particular o C5 (passo real em `- uses:`) não foi passado pelas checagens de nome, condição e `path`. O @dev prova no AC4.
- Não refiz F4, F6, F12, F17 nem F1, F10, F11, F13, F5, F8 por execução em arquivo; valem as saídas do @sm (`run1.txt`, `run2.txt`), lidas por amostragem.
- Não conferi se o GitHub Actions aceita `uses :`, outra caixa, traço sozinho ou chave entre aspas; nem se `REL-FIX-015` existe em outro ramo (o identificador `REL-FIX-016` é do orquestrador).

## Texto proposto para o plano

Para o orquestrador aplicar em `docs/plano-conclusao-2026-12.md` (Sprint B, linha B-33, e linha nova B-51). Esta story não edita o plano. Colunas: id, descrição, executor, dependência, estimativa, critério. Os campos entre `<>` vêm do resultado real.

**Estado "Implementada (story `REL-FIX-016`), aguardando CI do PR e merge":**

| B-33 | **Implementada em `<data>`, aguardando CI do PR e merge** (story `REL-FIX-016`, GO 8,5/10; gate do `@qa` `<veredito>`: `<n>` mutações novas mortas por teste permanente e em cópia do `ci.yml`, as 19 da `REL-FIX-007` e as 9 do `@qa` seguem mortas, controles verdes; `npm test` `<total>`). Guardrail do upload do rastro (`web/tests/unit/guardrails/ci-workflows.test.ts`, `assertRastroUpload`), achado TEST-RF7-01 do gate da `REL-FIX-007` (low): um segundo passo `actions/upload-artifact` escrito com `- uses:` na linha do traço não era contado no "exatamente um upload" (o filtro exigia `uses:` com 8 espaços); com `if: !cancelled()` ele subiria artefato em todo run verde, num repositório público. Agora o contador lê as duas formas de escrever o passo (`uses:` em linha própria e `- uses:` na linha do traço) e falha fechado: o número de ocorrências de `upload-artifact` no job tem de ser igual ao de passos lidos, então qualquer outra grafia (`uses :`, outra caixa, fluxo, traço sozinho, sub-ação, fork de mesmo nome) também falha, com mensagem que diz o job, quantos achou e o conserto; texto `upload-artifact` em `run:` ou comentário de fim de linha falha alto (falso positivo aceito). A prova é teste permanente com bloco em memória. Só o arquivo de teste mudou; `ci.yml` intacto | `@dev` `@qa` | — | 0,25 d | A burla Q3 do gate da `REL-FIX-007` morre com mensagem que diz o job e o conserto; mutações anteriores continuam mortas; lint, typecheck e test verdes |

**Estado "Concluída":**

| B-33 | **Concluída em `<data>`** (story `REL-FIX-016` Done, GO 8,5/10, gate do `@qa` `<veredito>`; mesclada pelo PR #`<n>`, `<sha>`; CI do PR, run `<id>`: `<n>` checks success, 1 skipped, tentativa 1; CI do `main` depois do merge, run `<id>` (push, `<sha>`): todo verde). Guardrail do upload do rastro (`web/tests/unit/guardrails/ci-workflows.test.ts`, `assertRastroUpload`), achado TEST-RF7-01 do gate da `REL-FIX-007` (low) fechado: o contador de uploads lê as duas formas de escrever o passo (`uses:` em linha própria e `- uses:` na linha do traço) e falha fechado em qualquer outra grafia (ocorrências de `upload-artifact` no job iguais aos passos lidos); a burla Q3 (segundo upload `- uses:` com `if: !cancelled()`, antes viva em 32/32) agora falha com mensagem que diz o job e o conserto, provada por teste permanente; as 19 mutações da `REL-FIX-007` e as 9 do `@qa` seguem mortas, controles verdes. Upload por `run:` (`gh`, `curl`) segue fora, como limite declarado (vii). Só o arquivo de teste mudou, `ci.yml` intacto | `@dev` `@qa` | — | 0,25 d | A burla Q3 do gate da `REL-FIX-007` morre com mensagem que diz o job e o conserto; mutações anteriores continuam mortas; lint, typecheck e test verdes |

**Linha nova B-51 (D5), a acrescentar depois da B-49 (a B-50 está reservada para a `REL-FIX-015`):**

| B-51 | Guardrail `AC22` (todo `uses:` fixado por SHA de 40 caracteres, `web/tests/unit/guardrails/ci-workflows.test.ts:84-91`) só lê a chave escrita exatamente `uses:` (regex `/^\s*(?:-\s+)?uses:\s*(\S+)/gm`): um passo `- uses : <ação>@v4` (espaço antes dos dois-pontos), em fluxo `- { name: X, uses: <ação>@v4 }` ou com a chave entre aspas `- "uses": <ação>@v4` passa sem SHA (medido pelo `@po` na validação da `REL-FIX-016`, 2026-12-06, com `actions/download-artifact@v4`: as três formas 32/32 verdes; o controle `- uses: <ação>@v4` morre no `AC22`). Nenhum workflow usa essas formas hoje (risco de regressão, low); aceitação delas pelo GitHub Actions não conferida. Fazer o `AC22` falhar fechado, como o contador da B-33: toda chave `uses` (com ou sem aspas, com ou sem espaço antes dos dois-pontos, em bloco ou em fluxo) fora de comentário de linha inteira tem de ser lida e fixada por SHA, senão falha com mensagem que diz o arquivo e o conserto. Só o arquivo de teste muda | `@dev` `@qa` | B-33 (mesmo arquivo) | 0,1 d | As três formas medidas, sem SHA, falham no `AC22` com mensagem que diz o arquivo e o conserto; a forma `uses:` com SHA continua aceita; mutações anteriores do `AC22` continuam mortas; lint, typecheck e test verdes |

## Dev Agent Record

Executado pelo @dev (Dex) em 2026-12-06, modo YOLO, no worktree `local/b33` (base `3c02869`), Node 22.23.5. Evidências fora do repositório: `/tmp/claude-0/s/414586641564/scratchpad/dev-b33/` (`00-base.txt`, `01-refatoracao.txt`, `02-vermelho.txt`, `03-verde.txt`, `04-mutacoes-ci.txt`, `05-mutacoes-conserto.txt`, `06-lint.txt` a `09-migrations.txt`, scripts `mutate_ci.py` e `mutate_fix.py`). Comando do arquivo, em `web/`: `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --test tests/unit/guardrails/ci-workflows.test.ts`.

**AC1 (TDD).** (a) Refatoração pura, só o parâmetro `block = jobBlock(job)`: 32/32 verdes (`01-refatoracao.txt`; linha de base também 32/32, `00-base.txt`). (b) Testes em memória acrescentados, um caso por mutação e por job (`RASTRO_MUTATIONS` e `RASTRO_CONTROLS`, 34 testes); contra o contador antigo: **66 testes, 38 pass, 28 fail** (`02-vermelho.txt`): as 26 mutações (N1/N2, N3 a N10, N12, FP1, nos dois jobs) com `Missing expected exception.` (o guardrail não recusava) e o C5 nos dois jobs com `ci.yml, job <id>: 0 passos actions/upload-artifact@<SHA>; precisa de exatamente um …` (a forma `- uses:` do passo real não era lida); C2, C3 e C6 já verdes. (c) Correção: **66/66** (`03-verde.txt`). Commits: `29c79c1` (teste vermelho, com a refatoração) e `eac82eb` (correção e item (vii)).

**AC2 e AC3, como ficou.** Mesmo recorte `split(/\n {6}- /)`. (a) passo lido: `/^uses: actions\/upload-artifact@[0-9a-f]{40}\b/` no início do passo (forma `- uses:`) ou `/^ {8}uses: …/m` (forma de linha própria); exige 1. (b) `(text.match(/upload-artifact/gi) ?? []).length` igual aos passos lidos. `text` é o bloco com `withoutComments` (idempotente para o bloco de `jobBlock`; necessário para o bloco em memória do C2). Mensagem, exemplo da Q3: `ci.yml, job e2e-public: 2 passo(s) actions/upload-artifact@<SHA> lido(s) e 2 ocorrência(s) de "upload-artifact" no job (sem diferenciar caixa, fora de comentário de linha inteira); precisa de exatamente um passo … O contador lê duas formas: … Conserto: junte-os num só passo, com a condição unificada da REL-FIX-006/REL-FIX-007. Linhas com upload-artifact: [...]`; o conserto muda com o caso (0 passos: "devolva o passo de upload depois do resumo"; ocorrências diferentes dos passos: "reescreva o passo numa das duas formas lidas; …").

**AC4 a AC7, mutações em memória (permanentes, 66/66 verdes):** N1/N2, N3, N4, N5, N6, N7, N8, N9 (aspas duplas e simples), N10, N12 e FP1 (em `run:` e em comentário de fim de linha) falham com a mensagem do AC3 **nos dois jobs**; C2, C3, C5 e C6 verdes nos dois jobs. O teste confere o job, os dois números, as duas formas, o conserto e a lista de linhas. N8: o número de passos lidos não é conferido (depende do passo anterior do `ci.yml`; hoje 1 lido e 2 ocorrências, depois de outro passo seriam 2 e 2), só as ocorrências (2) e um dos dois consertos.

**AC5 e AC6, mutações em cópia do `ci.yml`** (`mutate_ci.py`, uma por vez, restaurada com `git checkout -- .github/workflows/ci.yml .github/workflows/schema-drift.yml` depois de cada rodada; `git status --short` vazio no fim; resultado em `04-mutacoes-ci.txt`, "x/66" = testes que passam):

| Id | Resultado | Quem mata (além dos testes em memória que dependem do bloco real) |
|---|---|---|
| M1, M3, M4, M4b, M5, M7, M7b, M9 | MORTAS (61/66) | `REL-FIX-007 (AC3)`, mesma mensagem da story da REL-FIX-007 |
| M2, M2b, M12c | MORTAS (48/66) | `REL-FIX-007 (AC3)` |
| M5b | MORTA (61/66) | `REL-FIX-006 (AC8)` |
| M6 | MORTA (56/66) | `REL-FIX-006 (AC8)` e `REL-FIX-007 (AC3)` |
| M8 | MORTA (48/66) | `REL-FIX-007 (AC3)`, agora com a mensagem nova: `… 2 passo(s) … lido(s) e 2 ocorrência(s) …` |
| M10 | MORTA (48/66) | `REL-FIX-006 (AC8)`: `… 0 passo(s) … lido(s) e 0 ocorrência(s) …` |
| M10b | MORTA (48/66) | `REL-FIX-006 (AC8)` |
| M11, M12b | MORTAS (65/66) | `REL-FIX-007 (AC4)` |
| M12 | MORTA (64/66) | `REL-FIX-007 (AC4)` e `LOW-FIX-001 (TEST-RF4-01)` |
| Q3 | **MORTA** (48/66) | `REL-FIX-007 (AC3)`: `ci.yml, job e2e-public: 2 passo(s) …` (antes VIVA, 32/32) |
| Q4, Q5 | MORTAS (47/66) | `AC22` ("sem SHA") **e** `REL-FIX-007 (AC3)`: `1 passo(s) … e 2 ocorrência(s)` (mensagem do contador, nova) |
| Q11, Q13, Q14, Q19 | MORTAS (65/66) | `REL-FIX-007 (AC4)` |
| Q16, Q17 | MORTAS (48/66 e 61/66) | `REL-FIX-007 (AC3)` |
| Q21 | MORTA (17/66) | `REL-FIX-007 (AC4)` e outros |
| Q20 (controle) | VERDE (66/66) | — |
| N1 a N8, N10, N12 | MORTAS (48/66) | `REL-FIX-007 (AC3)` (N2: `REL-FIX-006 (AC8)`), mensagem do AC3 |
| N9 (duplas e simples) | MORTAS (47/66) | `AC22` e `REL-FIX-007 (AC3)` |
| FP1 (`run:` e fim de linha) | MORTAS (48/66) | `REL-FIX-007 (AC3)`, `1 passo(s) … e 2 ocorrência(s)` |
| C2, C3, C5, C6 | VERDES (66/66) | — |
| Q1, Q2, Q7, Q8, Q9, Q10, Q12, Q15, Q18 | VIVAS (66/66) | fora do escopo (INFO-RF7-03), como no gate da REL-FIX-007 |
| Q6 | "morta" (65/66) só pelo teste em memória do C5, que não acha o passo real na forma esperada (o `if:` duplicado separa `if:` e `uses:`) e falha alto com "C5 sem efeito"; o guardrail do rastro em si continua não vendo a chave duplicada (fora do escopo, INFO-RF7-03) | — |

**Mutações do próprio conserto** (`mutate_fix.py`, no arquivo de teste, uma por vez, restaurado com `git checkout --`; `05-mutacoes-conserto.txt`): MORTAS: sem a trava (b) (22 testes falham), `>=` no lugar de `===` na trava (22), sem o `i` da contagem (N7 nos dois jobs), sem a forma `- uses:` em (a) (N1/N2, N3, C5), sem a forma de 8 espaços em (a) (32, inclusive os dois testes do `ci.yml` real), sem `withoutComments` no bloco recebido (C2), "exatamente um" virando "pelo menos um" (N1/N2, N3), mensagem sem "junte-os" (N1/N2, N3), sem a lista de linhas (26), sem o job (26). VIVAS, com motivo: (1) flag `m` na regex da forma `- uses:` (equivalente: no bloco, só o início do passo tem `uses:` sem recuo); (2) sem o `\b` depois do SHA e (3) aceitar qualquer ref em (a) (equivalentes na prática: ref fora do SHA de 40 já morre no `AC22`; um segundo upload por tag continua contado como segundo passo); (4) recorte que passa a abrir passo no traço sozinho (a N8 continua morta, com 2 passos lidos; o "recorte não muda" do AC2 é conferido pelo diff, não por teste).

**AC8, gate local** (raiz do worktree): `npm run lint` verde; `npm run typecheck` verde; `npm test` **1208 testes, 1208 pass, 0 fail, 0 skipped** (antes 1174; +34 desta story), "Piso de cobertura: OK."; `npm run check:migrations` PASS (45 arquivos). `guardrails-sem-import` (AC6 dos guardrails) verde.

**AC9:** `git diff 3c02869 --name-only` = `web/tests/unit/guardrails/ci-workflows.test.ts` e esta story. `ci.yml` intacto.

**Decisões e desvios.**
- `[AUTO-DECISION]` Todos os casos em memória (N, controles, FP1) entraram no commit do vermelho, não só a Q3 e a F14 → o vermelho fica provado para todas as N (reason: TDD mais forte; a tarefa 4 previa acrescentá-los depois da correção).
- `[AUTO-DECISION]` Um teste por mutação e por job (laços sobre tabelas) em vez de um teste por grupo → o vermelho e o verde aparecem por id na saída (reason: rastreabilidade das N e dos controles). Os casos N3 a N12, FP1 e controles rodam também no `e2e-cross-browser` (a story pedia no mínimo o `e2e-public`).
- `[AUTO-DECISION]` `withoutComments` aplicado ao bloco dentro da função (na correção, não na refatoração) → sem isso o C2 em memória não teria sentido (reason: o bloco do teste não vem de `jobBlock`); para o `ci.yml` real é idempotente.
- Ajuste antes da entrega: a primeira versão dos testes do N8 e do C5 dependia da ordem dos passos do `ci.yml` (pegos pela rodada de mutações em arquivo C3, C5 e C6); corrigido e incorporado ao commit do teste (`29c79c1`), com o vermelho e o verde refeitos.
- O CodeRabbit não foi rodado (só existe no WSL do dono).

**Não conferido:** CI do PR (AC11); se o GitHub Actions aceita as grafias N5, N7, N8; nenhuma variante rodada no CI.

**Correções do gate do @qa (CONCERNS, 2026-12-06).** Evidências com prefixo `10-` em `/tmp/claude-0/s/414586641564/scratchpad/dev-b33/`.
- **TEST-RF16-02 (COND-RF16-02), commit `72cd83e`, só comentário:** "Qualquer outra grafia literal" e as cinco linhas do limite do nome montado pelo parser (escape em aspas duplas, âncora e alias). Desvio do texto exato: no segundo escape escrevi `` `\u002d` `` onde o gate traz `` `-` `` (o hífen sozinho não é escape; a variante A3 do @qa, em `qa_mut_ci.py`, usa `\u002d`). Arquivo 66/66 nesse commit.
- **TEST-RF16-03, commit `c2ffa39`:** o C5 em memória acha o passo real pelo passo que contém `upload-artifact` (`rastroStep`) e tira a linha `uses:` de onde ela estiver. Prova em arquivo: R1 (passo real do `e2e-public` com `uses:` antes de `if:`, YAML idêntico) 68/68; C5 em arquivo (passo real já em `- uses:`) 68/68; Q6 volta a VIVA (68/68), como no gate da REL-FIX-007.
- **INFO-RF16-05, commit `c2ffa39`:** caso em memória sem o passo de upload, nos dois jobs; espera `ci.yml, job <id>: 0 passo(s) … e 0 ocorrência(s)` e "Conserto: devolva o passo de upload depois do resumo". Com a F11 do @qa (`uploads.length <= 1`): 66/68, os dois casos novos falham (a mensagem passa a ser "o upload precisa vir depois do passo de resumo"); arquivo restaurado com `git checkout --` (`10-f11.txt`).
- **INFO-RF16-04, commit `c2ffa39`:** corpo do N4 em memória a 10 espaços. PyYAML 6.0.3: a forma antiga (8 espaços) dá "while parsing a block collection"; a nova é válida e vira um passo com `uses`, `if` e `with`. Continua 1 lido e 2 ocorrências, "reescreva".
- **Arquivo isolado:** 68/68 (antes 66; +2, os casos de 0 passos).
- **Mutações refeitas.** `10-mutacoes-ci.txt`, em cópia do `ci.yml`, restaurada com `git checkout --` depois de cada rodada, `git status` vazio no fim:
  - as 19 da REL-FIX-007 continuam mortas (M10 com `0 passo(s) … e 0 ocorrência(s)`);
  - Q3, Q4, Q5, Q11, Q13, Q14, Q16, Q17, Q19 e Q21 continuam mortas;
  - N1 a N10, N12 e FP1 continuam mortas;
  - Q20, C2, C3, C5, C6 e R1 ficam verdes;
  - Q1, Q2, Q6 a Q10, Q12, Q15 e Q18 seguem vivas (fora do escopo).
- **Mutações do conserto** (`10-mutacoes-conserto.txt`): as 10 mortas continuam mortas, e a F11 agora morre (2 testes). FM11 a FM14 continuam vivas, julgadas pelo @qa (INFO-RF16-06).
- **Gate local:** lint verde; typecheck verde; `npm test` **1210/1210** (0 fail, 0 skipped; "Piso de cobertura: OK."); `check:migrations` PASS (45 arquivos).
- Nota de processo: o `mutate_fix.py` restaura o arquivo de teste com `git checkout --`. Uma rodada feita antes de commitar as edições as descartou. Reapliquei as edições a partir do mesmo script e passei a commitar antes de mutar. As rodadas registradas acima são todas sobre os commits.

## QA Results

**Gate: CONCERNS** (Quinn, @qa, 2026-12-06). Arquivo: `docs/qa/gates/REL-FIX-016-guardrail-do-upload-do-rastro-conta-o-passo-nas-duas-formas-de-escrever.yml`. Evidências e scripts próprios do @qa, fora do repositório: `/tmp/claude-0/s/414586641564/scratchpad/qa-b33/`. As evidências do @dev não foram reaproveitadas; tudo abaixo foi refeito.

- **Escopo:** `git diff 6d059a8 --stat` mostra só o arquivo de teste e esta story; `.github/` sem diferença; recorte de passos igual; sem import novo.
- **TDD refeito:** 32/32 em `6d059a8`. Em `29c79c1`, 38/66: as 26 mutações falham com "Missing expected exception." e o C5 com a mensagem antiga de 0 passos. Em `eac82eb` e `dca6c74`, 66/66.
- **Mutações em cópia do `ci.yml`**, uma por vez, restauradas: as 19 da REL-FIX-007 e as 9 do @qa (Q4, Q5, Q11, Q13, Q14, Q16, Q17, Q19, Q21) estão **mortas**. A **Q3 morre** (48/66) com "ci.yml, job e2e-public: 2 passo(s) actions/upload-artifact@<SHA> lido(s) e 2 ocorrência(s) …; Conserto: junte-os num só passo, com a condição unificada da REL-FIX-006/REL-FIX-007" e a lista de linhas. Q20, C2, C3, C5 e C6 verdes. N1, N2, N4 (também na forma YAML válida), N5, N8, N9 e FP1 mortas com a mensagem do AC3.
- **Mutações do conserto:** as 6 pedidas estão mortas, e 7 das 8 do @qa também. As 4 vivas do @dev foram julgadas: F7 equivalente; F8 e F9 cobertas pelo AC22, com prova; F10 sem buraco. A F11 do @qa ("no máximo um") sobrevive no arquivo (INFO-RF16-05).
- **Ataque adversarial:** achada burla viva com a action oficial, **TEST-RF16-01** (low, intenção deliberada). A9, um alias `- *extra` de um passo ancorado no job `build`, passa 66/66 sem depender de outro guardrail. Escape `\x2d`/`-` em aspas duplas com a chave em fluxo, `uses :` ou entre aspas passa 66/66 (lacuna da B-51). Com a chave na forma de linha, o AC22 mata. Não conferido se o Actions aceita essas grafias.
- **Desvios do @dev:** (a) N8 sem número de lidos, aceito; (b) a Q6 conta como viva, e o C5 depende da ordem das chaves do passo real (**TEST-RF16-03**, low); (c) casos no commit do vermelho, aceito.
- **Gate local da raiz:** lint 0, typecheck 0, `npm test` 1208/1208 com "Piso de cobertura: OK.", `check:migrations` PASS.
- **Para valer no merge:** **COND-RF16-02**: o @dev corrige o item (vii), que hoje diz "qualquer outra grafia" falha (**TEST-RF16-02**), com o texto exato do gate; só comentário. **COND-RF16-01**: CI do PR verde na primeira tentativa (AC11). **COND-RF16-03**: o plano registra o TEST-RF16-01 (B-51 ampliada e linha nova para âncora e alias). O texto de fechamento do TEST-RF7-01 para o gate da REL-FIX-007 está em `closure_proposals`.
- O @qa não mudou o Status nem a tarefa 6 (missão restrita a QA Results e Change Log).

**Reconferência: PASS** (Quinn, @qa, 2026-12-06, iteração 2, sobre `72cd83e`, `c2ffa39` e `f4cde44`). Evidências com prefixo `40-` em `/tmp/claude-0/s/414586641564/scratchpad/qa-b33/`; as `10-` do @dev não foram reaproveitadas.
- **COND-RF16-02 cumprida:** `git diff 9995cf5 72cd83e` é só comentário do item (vii), com o texto pedido. O desvio do @dev (a sequência de escape do hífen no segundo exemplo, como na A3) foi aceito: o hífen solto era defeito de escrita do próprio gate, corrigido nele.
- **c2ffa39:** o C5 não depende mais da ordem das chaves (R1 verde, 68/68). O caso de 0 uploads existe nos dois jobs, e a F11 agora morre (66/68). O N4 é YAML válido no PyYAML. Nenhuma asserção antiga foi afrouxada.
- **Execução refeita:** arquivo 68/68. Q3, M1, M10, Q13, N1, N4, N5 e N8 mortas em cópia do `ci.yml`. Q20, C2, C3, C5, C6 e R1 verdes. Mutações do conserto como antes, com a F11 morta.
- **Gate local:** lint 0, typecheck 0, `npm test` 1210/1210 com "Piso de cobertura: OK.", `check:migrations` PASS. `ci.yml` igual ao da base; diff contra `6d059a8` só com o teste, a story e o gate.
- **Achados:** TEST-RF16-02, TEST-RF16-03, INFO-RF16-04 e INFO-RF16-05 fechados. TEST-RF16-01 (burla deliberada por escape ou alias) segue aberto, low, declarado no item (vii).
- **Condições abertas:** COND-RF16-01 (CI do PR, @devops) e COND-RF16-03 (orquestrador: linhas B-51 ampliada e B-52, prontas no gate em `closure_proposals.plano`).

## File List

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/guardrails/ci-workflows.test.ts` | `assertRastroUpload` recebe o bloco do job (parâmetro opcional), conta o upload nas duas formas e falha fechado pelas ocorrências de `upload-artifact`; mensagem do AC3; 36 testes em memória (N1 a N10, N12, FP1, C2, C3, C5, C6 e 0 passos, nos dois jobs); C5 independente da ordem das chaves; N4 em YAML válido; item (vii) no comentário de limites, com o limite de escape, âncora e alias (gate do @qa) |
| `docs/stories/REL-FIX-016.guardrail-do-upload-do-rastro-conta-o-passo-nas-duas-formas-de-escrever.md` | status, tarefas, Dev Agent Record, File List, Change Log |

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
| 2026-12-06 | 0.2 | Validação do @po: GO 8,5/10, status Ready; Q3, F14, F2, F15 e F16 reexecutadas (vivas); cegueira do `AC22` medida (linha B-51); D1 com trava "falha fechada", D2 teste em memória, D3 passo real aceito nas duas formas (contraria o @sm), D4 a D6; ACs, mutações, riscos e texto do plano ajustados | Pax (@po) |
| 2026-12-06 | 0.3 | Implementada (TDD): vermelho 38/66 → verde 66/66 no arquivo; Q3, N1 a N10 e N12 mortas em memória e em cópia do `ci.yml`, 19 da REL-FIX-007 e 9 do @qa seguem mortas, controles verdes; `npm test` 1208/1208. Status: Ready for Review | Dex (@dev) |
| 2026-12-06 | 0.4 | Gate do @qa: CONCERNS. TDD, mutações (19 + 9 mortas, Q3 morta, amostra da D4 morta, controles verdes) e gate local (1208/1208) refeitos. Burla deliberada por escape ou alias de YAML viva (TEST-RF16-01); item (vii) a corrigir antes do PR (TEST-RF16-02, COND-RF16-02); controle C5 frágil (TEST-RF16-03) | Quinn (@qa) |
| 2026-12-06 | 0.5 | Correções do gate do @qa: TEST-RF16-02 (item (vii), só comentário), TEST-RF16-03 (C5 sem depender da ordem das chaves), INFO-RF16-05 (caso de 0 passos; mata a F11), INFO-RF16-04 (N4 em YAML válido); arquivo 68/68, `npm test` 1210/1210, mutações refeitas | Dex (@dev) |
| 2026-12-06 | 0.6 | Reconferência do @qa: PASS. COND-RF16-02 cumprida, TEST-RF16-02 e 03 e INFO-RF16-04 e 05 fechados; arquivo 68/68, `npm test` 1210/1210, mutações refeitas; restam COND-RF16-01 (CI do PR) e COND-RF16-03 (plano: B-51 ampliada e B-52) | Quinn (@qa) |
| 2026-12-06 | 1.0 | PR #76 mesclado (`c8ea1b5`); CI do PR: run `47708766802` (`pull_request`, cabeça `7fe24a2`, tentativa 1): 12 jobs success e 1 skipped, sem repetição de teste; "Quality Gates" com 1210 testes, `src/lib/**` 94.06%, 93.30% e 93.97% contra o piso 93/92/92 e `src/app/api/**` 91.86%, 86.40% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 178 passed e 4 skipped; "E2E Smoke" 3 passed em cada um dos três navegadores. CI do `main`, run `47709554573` (`push`, `c8ea1b5`, tentativa 1): 12 jobs success e 1 skipped, sem repetição de teste, 1210 testes, "Piso de cobertura: OK."; Vercel no commit: *Deployment has completed*. Plano atualizado (B-33 Concluída; TEST-RF16-01 nas linhas B-51 e B-52); TEST-RF7-01 anotado como fechado no gate da REL-FIX-007. Status: Done | orquestrador (@devops) |
