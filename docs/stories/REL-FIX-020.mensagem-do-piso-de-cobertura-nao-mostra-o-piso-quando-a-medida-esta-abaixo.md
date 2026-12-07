# REL-FIX-020 — A mensagem de violação do piso de cobertura não pode mostrar o próprio piso quando a medida está abaixo dele

**Status:** Done (2026-12-07; mesclada pelo PR #82, merge `1c67568`; gate do `@qa` PASS; CI do PR: run `47733982755` (`pull_request`, cabeça `287b17b`, tentativa 1): 12 jobs success e 1 skipped; 1 repetição em teste que o PR não tocou (Firefox, teste das duas abas, estouro de 60 s na primeira tentativa e aprovado na segunda; sétima ocorrência, linha B-26 do plano) e nenhuma em teste tocado; "Quality Gates" com 1287 testes, `src/lib/**` 94.11%, 93.36% e 94.13% contra o piso 93/92/92 e `src/app/api/**` 92.10%, 86.83% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 188 passed e 4 skipped; "E2E Smoke" 3 passed no Chromium tablet e no WebKit, 2 passed e 1 flaky no Firefox.)
**Tipo:** correção de legibilidade do gate (SDC) · **Data:** 2026-12-07 · **Validação:** GO 9/10 (`@po`, 2026-12-07; ver "Validação do @po" e "Decisões do @po")
**Origem:** item **B-48** de `docs/plano-conclusao-2026-12.md:108` ("Mensagem de violação do piso de cobertura arredonda o valor medido para duas casas (`web/scripts/lib/coverage-floor.mjs:243` e `:275`, `formatPercent`) ... Corrigir só a mensagem (arredondar para baixo, ou mais casas quando o valor arredondado for igual ao piso)"; critério do plano: "Teste unitário com medida a menos de 0,005 ponto abaixo do piso mostra na mensagem um valor menor que o piso; veredito inalterado nos testes existentes"). Achado `INFO-B45-06` do gate da `REL-FIX-014` (`docs/qa/gates/REL-FIX-014-piso-de-cobertura-sobe-para-o-medido-depois-da-juncao-dos-registros.yml:184`).
**Executor:** @dev · **Gate:** @qa · **Estimativa:** P, 0,1 dia (a do plano). Sem banco, sem migration, sem E2E, sem tela, sem código do app (`web/src`).
**Dependência:** `REL-FIX-014` (Done, no `main`; foi quem expôs o defeito ao subir o piso para perto da medida). Árvore do levantamento: `origin/main` em `5dbc084`.
**Numeração:** `REL-FIX-015` e `REL-FIX-019` estão reservadas a itens em andamento em outros worktrees (indicação do orquestrador).

## Problema

### Em linguagem simples

Quando a cobertura de testes cai abaixo do piso, o CI fica vermelho e escreve uma frase dizendo quanto mediu e qual era o piso. Hoje a frase pode dizer, por exemplo, "93.00% abaixo do piso 93%". Quem lê pensa que o CI errou (93 não é menor que 93). O CI não errou: a medida real era 92,996%, e a frase arredondou para duas casas. O veredito (falha) está certo; só a frase engana, e quem a lê perde tempo procurando um bug que não existe ou, pior, reexecuta o CI na esperança de que passe.

Isso deixou de ser raro depois da `REL-FIX-014`: o piso agora fica a menos de um ponto da medida (`web/tests/coverage-floor.json`), e a prova m1 daquela story já produziu exatamente "93.00% abaixo do piso 93%" (`docs/stories/REL-FIX-014...md:233`, `INFO-B45-06`).

### No código (conferido por leitura em `5dbc084`)

`web/scripts/lib/coverage-floor.mjs`:

| Linha | O que é |
|---|---|
| `:185-187` | **definição**: `formatPercent(value)` devolve `'n/a'` se `value === null`, senão `` `${value.toFixed(2)}%` `` (não exportada) |
| `:243` | **mensagem de violação do escopo**: `` `${scope}: ${metric} ${formatPercent(value)} abaixo do piso ${floor}%` ``, dentro de `if (value === null \|\| value < floor)` (`:242`) |
| `:275` | **mensagem de violação por arquivo**: `` `${file}: ${metric} ${formatPercent(value)} abaixo do piso ${floor}%` ``, dentro de `if (value < floor)` (`:275`; o `null` sai antes, em `:274`) |
| `:305` | tabela do resumo, linha de cada escopo: `formatPercent` em 3 colunas (linhas do escopo inteiro, branches, funções) |
| `:309` | tabela, linha `src/**` (total, só relatório): 1 coluna |
| `:318` | tabela, linha de cada arquivo com piso próprio: 3 colunas (linhas, branches, funções) |

Total: **1 definição e 9 usos de chamada** (2 mensagens, 7 colunas de tabela; `:305` e `:318` repetem 3 vezes cada). Não há saída JSON: `grep -n "toFixed\|formatPercent\|JSON.stringify"` em `web/scripts/lib/coverage-floor.mjs` e `web/scripts/check-coverage-floor.mjs` só acha `:186` e os usos acima. Nenhum outro arquivo de `web/`, `.github/` ou `docs/` usa `formatPercent` (`grep -rn formatPercent`: só o `.mjs`, o gate `REL-FIX-014...yml:192` e o plano).

A comparação do veredito não usa a função: `value < floor` em `:242` e `:275`, sobre o número sem arredondar (`percent`, `:181-183`). Por isso a mensagem pode mostrar um valor igual ao piso mesmo com veredito correto.

### Reprodução por execução (2026-12-07, árvore `5dbc084`)

Script descartável fora do repositório (`/tmp/claude-0/s/414586641564/scratchpad/sm-b48/probe.mjs`, saída em `probe.out`), importando `evaluateCoverage`, `formatCoverageReport` e `parseLcov` reais de `web/scripts/lib/coverage-floor.mjs`, com árvore sintética de um arquivo `src/lib/a.ts`, lcov sintético (`LF`/`LH` escolhidos para dar a medida) e escopo `src/lib/**` com `branches` e `funcoes` em `null`. Comando: `node probe.mjs`. Sem PII (dados sintéticos).

| Caso (medida contra piso) | Medido (número) | `ok` | Violação (exata) | Linha da tabela |
|---|---|---|---|---|
| 92,996 contra 93 | `92.996` | `false` | `src/lib/**: linhasEscopoInteiro 93.00% abaixo do piso 93%` | `\| src/lib/** \| 1/1 \| 93.00% \| 93% \| ...` |
| 92,9999996 contra 93 | `92.99999960000001` | `false` | `src/lib/**: linhasEscopoInteiro 93.00% abaixo do piso 93%` | `93.00% \| 93%` |
| 92,995 contra 93 | `92.995` | `false` | `src/lib/**: linhasEscopoInteiro 93.00% abaixo do piso 93%` | `93.00% \| 93%` |
| 92,9949 contra 93 | `92.9949` | `false` | `src/lib/**: linhasEscopoInteiro 92.99% abaixo do piso 93%` | `92.99% \| 93%` |
| 99,996 contra 100 | `99.996` | `false` | `src/lib/**: linhasEscopoInteiro 100.00% abaixo do piso 100%` | `100.00% \| 100%` |
| 0 contra 93 | `0` | `false` | `src/lib/**: linhasEscopoInteiro 0.00% abaixo do piso 93%` | `0.00% \| 93%` |
| 93,004 contra 93 (passa) | `93.00399999999999` | `true` | (nenhuma) | `93.00% \| 93%` |
| 93 exato contra 93 (passa) | `93` | `true` | (nenhuma) | `93.00% \| 93%` |
| 100 exato contra 100 (passa) | `100` | `true` | (nenhuma) | `100.00% \| 100%` |

Resposta ao plano: **sim**, com medida a menos de 0,005 ponto do piso a mensagem mostra um valor **igual** ao piso (`93.00%` contra `93%`; `100.00%` contra `100%`), e o veredito é o certo (`ok: false`).

### Casos simétricos (decisão sobre o escopo)

- **Passa por pouco** (93,004 contra 93): a tabela mostra `93.00% | 93%` e o veredito é OK. **Não confunde**: igual ao piso e aprovado é exatamente o que o piso diz ("exatamente no piso passa", `coverage-floor.test.ts:101`). **Fora do escopo.**
- **Passa por pouco, acima de 99,995** (99,996 contra um piso menor, p.ex. 99): a tabela mostra `100.00%` sem ser 100. Não há violação nem confusão de veredito (a pessoa lê "100.00% | 99%", aprovado). É só arredondamento de tabela; **fora do escopo** (a tabela mostra a medida, não o veredito). Só entraria se o `@po` escolhesse a opção (c) (D1).
- **Falha por pouco, acima de 99,995** (99,996 contra 100): é o mesmo defeito, no outro extremo (`100.00% abaixo do piso 100%`). **Entra no escopo** (AC3): a correção tem de cobrir piso 100.

### Quem lê a saída (conferido por leitura em `5dbc084`; nenhum leitor automático do texto)

- `web/scripts/run-unit-tests.mjs:55-59`: roda `check-coverage-floor.mjs`, usa **só o código de saída** (`floorStatus !== 0`) e imprime uma frase fixa ("Piso de cobertura não atendido ..."). Não lê o texto da violação.
- `web/scripts/check-coverage-floor.mjs:61-77`: imprime o relatório (`console.log`), grava `coverage/coverage-summary.md` e devolve `0`/`1` por `result.ok`. Não faz parse.
- `.github/workflows/ci.yml`: `:71-72` roda `npm test`; o passo "Publish coverage summary" (`:74-84`) só faz `cat coverage/coverage-summary.md >> "$GITHUB_STEP_SUMMARY"`; **não há `grep`, `awk` nem regex** sobre o texto. O arquivo vai também como artefato (`:86-95`, `coverage`, 14 dias), para quem baixar.
- Testes que conferem o texto: ver a tabela a seguir. Nenhum outro arquivo de `web/tests` cita "abaixo do piso" (`grep -rn "abaixo do piso" web/tests`); `guardrails/scripts-workflows-e2e.test.ts:613-623` olha só a estrutura do verificador e do runner (nome do script, `'tests/coverage-floor.json'`), não a mensagem.
- Docs: o literal do formato aparece só como **histórico** em `docs/stories/REL-FIX-014...md:233-239` e no gate `REL-FIX-014...yml:192`; `docs/qa/estrategia-de-testes-e-cobertura.md:262` descreve o teste sem citar o formato. Nenhum doc ativo define o formato como contrato. Conferido pelo `@po`: `grep -rn "abaixo do piso\|formatPercent\|toFixed" docs/runbooks/` não acha nada; `docs/stories/ITER-004...md:403` cita uma mensagem só como registro de uma prova passada.

Conclusão: **a mudança não quebra nenhum leitor automático**; muda só texto lido por pessoas.

### Testes existentes do script (`web/tests/unit/coverage-floor.test.ts`)

| Linha | Literal conferido | Muda com a recomendação (b)? |
|---|---|---|
| `:110` | `'src/lib/**: linhasEscopoInteiro 70.00% abaixo do piso 80%'` (`deepEqual`) | **não** (70 contra 80: 2 casas já bastam) |
| `:120-121` | `'src/lib/**: branches 40.00% abaixo do piso 50%'` e `'... funcoes 40.00% ... 50%'` | não |
| `:139` | `'src/lib/**: linhasEscopoInteiro 50.00% abaixo do piso 80%'` | não |
| `:187` | `'src/lib/motor.ts: funcoes 50.00% abaixo do piso 100%'` (caminho por arquivo) | não |
| `:455` | `/src\/lib\/\*\*: linhasEscopoInteiro .* abaixo do piso \d+%/` (CLI, stdout) | não |
| `:111`, `:126`, `:456` | `/Piso de cobertura: FALHOU/` e `/só relatório/` | não |

Com (b), **nenhum teste existente muda de literal** (todos têm medida bem abaixo do piso). Com (a) ou (c) também não mudariam, mas a tabela mudaria em medidas fracionárias (ver D1). O teste `:101` ("exatamente no piso passa") cobre o veredito no piso e não é tocado.

## Valor

Quem lê o CI vê sempre uma medida **estritamente menor** que o piso quando o gate falha, sem se perguntar se o gate errou. Reduz o custo de diagnóstico e o reflexo de reexecutar o job. O veredito, a saída (código) e o resumo da cobertura que passa não mudam.

## Opções de correção (para o `@po` decidir; D1)

Saída de cada opção, com a função aplicada só onde dito. "Tab." é a linha da tabela do resumo.

| Medida / piso | Hoje | (a) truncar na mensagem de violação | (b) mais casas só quando o arredondado empata com o piso | (c) truncar sempre, inclusive na tabela |
|---|---|---|---|---|
| 92,996 / 93 | msg `93.00%`; tab. `93.00%` | msg `92.99%`; tab. `93.00%` | msg `92.996%`; tab. `93.00%` | msg `92.99%`; tab. `92.99%` |
| 92,9999996 / 93 | msg `93.00%`; tab. `93.00%` | msg `92.99%`; tab. `93.00%` | msg `92.9999996%`; tab. `93.00%` | msg `92.99%`; tab. `92.99%` |
| 93,004 / 93 (passa) | tab. `93.00%` | tab. `93.00%` | tab. `93.00%` | tab. `93.00%` |
| 99,996 / 100 | msg `100.00%`; tab. `100.00%` | msg `99.99%`; tab. `100.00%` | msg `99.996%`; tab. `100.00%` | msg `99.99%`; tab. `99.99%` |
| 0 / 93 | `0.00%` | `0.00%` | `0.00%` | `0.00%` |
| 100 / 100 (passa) | tab. `100.00%` | `100.00%` | `100.00%` | `100.00%` |
| 70 / 80 (caso comum) | `70.00%` | `70.00%` | `70.00%` | `70.00%` |

Coerência entre a tabela e a mensagem no mesmo resumo:

- **(a)**: incoerente no caso do defeito. A tabela diz `93.00%` e a mensagem logo abaixo diz `92.99%` para a mesma medida; quem compara os dois vê números diferentes e não sabe qual vale. Resolve a frase "93 abaixo de 93", cria outra dúvida.
- **(b)**: coerente. Tabela `93.00%` (arredondado, como sempre) e mensagem `92.996%` (a mesma medida com a precisão que falta para mostrar a diferença); um `93.00%` e um `92.996%` se leem como a mesma coisa. Só muda a saída no caso ambíguo; em todo o resto a saída é idêntica à de hoje byte a byte.
- **(c)**: coerente, mas muda a tabela inteira. Um risco que medi por execução (probe, `probe.out`): o truncamento ingênuo `Math.floor(v * 100) / 100` erra em medidas exatas que o IEEE representa um pouco abaixo (`23/40*100 = 57.49999999999999` truncaria a `57.49` embora a medida real seja 57,5 exatos; 37 pares `h/f` com `f ≤ 200` reproduzem isso). Em (a) o erro só atinge a mensagem; em (c) atinge toda célula da tabela e quebra a comparação com os números citados nas stories (`94.04`, `93.21`, `93.96`, ...). Também o resumo do CI deixaria de bater com o que a `REL-FIX-014` registrou.

**Recomendação do `@sm`: (b).** Menor mudança que cumpre o critério do plano, não toca a tabela nem nenhuma saída que já passa, e não depende de truncar um `double`. Forma sugerida (só ilustração do contrato; o `@dev` escreve), com o piso passado à função:

```
function formatBelowFloor(value, floor) {
  if (value === null) return 'n/a'
  for (let digits = 2; digits <= 8; digits += 1) {
    const text = value.toFixed(digits)
    if (Number(text) < floor) return `${text}%`
  }
  return `${value.toFixed(8)}%`
}
```

Saídas medidas por execução do trecho acima (`probe.out`): `92.996 / 93 → 92.996%`; `92.99999960000001 / 93 → 92.9999996%`; `99.996 / 100 → 99.996%`; `0 / 93 → 0.00%`; `70 / 80 → 70.00%`; `92.9949 / 93 → 92.99%`; `92.4996 / 92.5 → 92.4996%` (piso não inteiro; `isThreshold` aceita número de 0 a 100, `coverage-floor.mjs`, validação do piso). Usada **só** em `:243` e `:275`; `formatPercent` fica intocada para as 7 colunas da tabela.

> **Nota do `@po` (validação):** o trecho acima é o rascunho do `@sm`. O contrato final é o da D2 (limite de **12** casas e, se nem 12 bastarem, `String(value)`), não o de 8 casas com `toFixed(8)` no fim: o `toFixed(8)` do fim do rascunho pode mostrar um número **igual** ao piso (`29/50*100` contra piso 58 daria `58.00000000%`; medido, ver D2).

## Comportamento esperado

1. Nas duas mensagens de violação (`:243` escopo e `:275` arquivo), o valor medido é escrito pela regra da **D2**: `value.toFixed(d)` com o menor `d` entre 2 e 12 tal que `Number(texto) < piso`; se nenhum `d` até 12 servir, `String(value)`; sempre seguido de `%`. O número mostrado é **sempre estritamente menor que o piso** quando a mensagem existe. Quando as 2 casas já mostram valor menor que o piso, a mensagem é a mesma de hoje, letra a letra. O piso continua escrito como hoje (`${floor}%`: `93%`, `92.5%`, `100%`).
2. `value === null` (escopo) segue `n/a abaixo do piso X%` (já é assim em `:242`).
3. A tabela do resumo, o veredito (`ok`, violações presentes ou não), o código de saída, `coverage/coverage-summary.md` de uma execução que passa, `web/tests/coverage-floor.json` e `.github/workflows/ci.yml` **não mudam**.

## Critérios de Aceitação

Testes em `web/tests/unit/coverage-floor.test.ts`, com os auxiliares já existentes (`withTree`, `record`, `config`, `parseLcov`, `evaluateCoverage`, `formatCoverageReport`), lcov sintético. Salvo dito, a árvore é `{ 'src/lib/a.ts': tenLines }`, o registro é `record('src/lib/a.ts', { LF, LH })` (sem `BRF`/`FNF`) e a configuração é `config({ linhasEscopoInteiro: P, branches: null, funcoes: null })`. "`violations` é X" quer dizer `assert.deepEqual(result.violations, X)` (lista inteira). Todos os literais abaixo foram **medidos pelo `@po`** (cópia descartável do módulo com a regra da D2, fora do repositório; antes da correção, o mesmo caso dá o literal citado como "hoje").

1. **AC1 (medida a menos de 0,005 abaixo do piso mostra valor menor que o piso, escopo):** `LF: 100000, LH: 92996` (92,996%), piso 93: `result.ok === false` e `violations` é `['src/lib/**: linhasEscopoInteiro 92.996% abaixo do piso 93%']`. **Falha antes** da correção (hoje `93.00%`).
2. **AC2 (várias casas quando preciso; piso certo para cada métrica):** `record('src/lib/a.ts', { LF: 1000000000, LH: 929999996, BRF: 10, BRH: 4 })` (92,9999996% de linhas, 40% de branches) e `config({ linhasEscopoInteiro: 93, branches: 50, funcoes: null })`: `violations` é `['src/lib/**: linhasEscopoInteiro 92.9999996% abaixo do piso 93%', 'src/lib/**: branches 40.00% abaixo do piso 50%']` (hoje a primeira sai `93.00%`).
3. **AC3 (piso 100):** `LF: 100000, LH: 99996` (99,996%), piso 100: `violations` é `['src/lib/**: linhasEscopoInteiro 99.996% abaixo do piso 100%']` (hoje `100.00%`).
4. **AC4 (caso por arquivo, `:275`, e piso não inteiro):** árvore `{ 'src/lib/motor.ts': tenLines }`, registro de `src/lib/motor.ts`, `config({ linhasEscopoInteiro: 0, branches: null, funcoes: null }, { 'src/lib/motor.ts': { linhas: P, branches: null, funcoes: null } })` (o escopo fica sem violação para a lista conter só a do arquivo). (a) `LF: 1000000000, LH: 929999996`, `linhas: 93`: `violations` é `['src/lib/motor.ts: linhas 92.9999996% abaixo do piso 93%']` (hoje `93.00%`). (b) `LF: 1000000, LH: 924996` (92,4996%), `linhas: 92.5`: `violations` é `['src/lib/motor.ts: linhas 92.4996% abaixo do piso 92.5%']` (hoje `92.50% abaixo do piso 92.5%`). (c) `LF: 1000000000, LH: 924999996` (92,4999996%), `linhas: 92.5`: `violations` é `['src/lib/motor.ts: linhas 92.4999996% abaixo do piso 92.5%']` (hoje `92.50%`).
5. **AC5 (casos que não mudam, com literal à mão):** (a) `LF: 10000000, LH: 9299490` (92,9949%), piso 93: `['src/lib/**: linhasEscopoInteiro 92.99% abaixo do piso 93%']` (duas casas bastam); (b) `LF: 10, LH: 7`, piso 80: `['src/lib/**: linhasEscopoInteiro 70.00% abaixo do piso 80%']`; (c) `LF: 100, LH: 0`, piso 93: `['src/lib/**: linhasEscopoInteiro 0.00% abaixo do piso 93%']`; (d) `LF: 10, LH: 10` sem `BRF` e `config({ linhasEscopoInteiro: 0, branches: 50, funcoes: null })`: `['src/lib/**: branches n/a abaixo do piso 50%']`. Os testes de `:110`, `:120-121`, `:139`, `:187` e `:455` passam **sem edição** (medido: os 19 testes atuais do arquivo passam com a regra da D2).
6. **AC6 (o veredito não muda):** `ok` igual ao de hoje: 92,996 / 92,9999996 / 92,995 (`LF: 100000, LH: 92995`) / 92,9949 / 0 contra 93 e 99,996 contra 100 → `false`; `LF: 100000, LH: 93004` (93,004) contra 93, `LF: 100, LH: 93` contra 93 e `LF: 100, LH: 100` contra 100 → `true` com `violations` `[]`. Prova de que a decisão continua sobre o número sem arredondar: 92,996 contra 93 falha e 93,004 contra 93 passa.
7. **AC7 (código de saída pelo CLI):** forma do teste `:440-471` (`spawnSync` de `scripts/check-coverage-floor.mjs` com `cwd: webRoot`, `--config`, `--lcov`, `--summary` num diretório temporário). O CLI usa a árvore **real** de `web/` (`check-coverage-floor.mjs:19`), então o escopo `src/lib/**` não serve (os arquivos não carregados derrubam a medida). Usar um escopo que é um arquivo real só: configuração `{ schema: 1, fase: 'provisorio', lcov: 'x', escopos: { 'src/lib/aki-grading.ts': { linhasEscopoInteiro: 93, branches: null, funcoes: null, excluir: [] } }, porArquivo: {}, historico: [{ data, story, por, fase: 'provisorio', motivo, valores: { 'src/lib/aki-grading.ts': { linhasEscopoInteiro: 93, branches: null, funcoes: null } } }] }` (o mesmo arquivo que o teste `:446` já usa) e lcov `record('src/lib/aki-grading.ts', { LF: 100000, LH: N })`. Com `N = 92996`: status **1** e `stdout` contém a linha `- src/lib/aki-grading.ts: linhasEscopoInteiro 92.996% abaixo do piso 93%` (hoje `93.00%`). Com `N = 93004`: status **0** e `stdout` contém `**Piso de cobertura: OK.**`. O teste existente de `:440-471` passa sem edição.
8. **AC8 (tabela e resumo intactos):** `formatCoverageReport(result, config)` do caso do AC1 contém as linhas `` | `src/lib/**` | 1/1 | 93.00% | 93% | n/a | só relatório | n/a | só relatório | `` e `` | `src/**` (total, só relatório) | 1/1 | 93.00% | só relatório | | | | | `` e o item `- src/lib/**: linhasEscopoInteiro 92.996% abaixo do piso 93%`; o caso `LF: 100000, LH: 99996` contra piso 99 (passa) tem `` | `src/lib/**` | 1/1 | 100.00% | 99% | n/a | só relatório | n/a | só relatório | `` e `**Piso de cobertura: OK.**`.
9. **AC9 (nada fora do script muda):** `git diff --name-only` do PR lista só os arquivos da File List. `web/tests/coverage-floor.json`, `.github/workflows/ci.yml`, `web/scripts/check-coverage-floor.mjs`, `web/scripts/run-unit-tests.mjs` e `web/src/**` **não aparecem**. Com `src/**` fora do diff, a cobertura de `src/**` e o piso não se alteram; o `coverage-summary.md` de um `npm test` verde antes e depois é **idêntico byte a byte** (comparar as duas execuções fora do repositório).
10. **AC10 (gates):** da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes (`npm test` roda o próprio piso, `check:coverage`).
11. **AC11 (rastreabilidade):** a linha B-48 do plano passa a "Concluída" e o achado `INFO-B45-06` fica registrado como fechado no gate da nova story (orquestrador/`@devops`; ver "Texto proposto para o plano").
12. **AC12 (casas extras arredondadas ao mais próximo, não truncadas nem para cima; piso 93):** (a) `LF: 100000, LH: 92995` → `['src/lib/**: linhasEscopoInteiro 92.995% abaixo do piso 93%']`; (b) `LF: 10000000, LH: 9299640` (92,9964) → `['src/lib/**: linhasEscopoInteiro 92.996% abaixo do piso 93%']` (arredondar para cima daria `92.997%`); (c) `LF: 10000000, LH: 9299660` (92,9966) → `['src/lib/**: linhasEscopoInteiro 92.997% abaixo do piso 93%']` (truncar daria `92.996%`); (d) `LF: 10000000, LH: 9299960` (92,9996) → `['src/lib/**: linhasEscopoInteiro 92.9996% abaixo do piso 93%']` (com 3 casas o arredondado volta a empatar, `93.000`). Hoje os quatro saem `93.00%`.
13. **AC13 (limite de 12 casas e saída exata depois dele):** (a) a 1e-12 do piso: `LF: 100000000000000, LH: 92999999999999`, piso 93 → `['src/lib/**: linhasEscopoInteiro 92.999999999999% abaixo do piso 93%']` (12 casas); (b) a 1e-13 do piso: `LF: 1000000000000000, LH: 929999999999999`, piso 93 → `['src/lib/**: linhasEscopoInteiro 92.9999999999999% abaixo do piso 93%']` (12 casas empatam, sai `String(value)`); (c) artefato de ponto flutuante numa medida exata: `LF: 50, LH: 29` (29/50 = 58% exatos, mas `(29/50)*100` é `57.99999999999999` no `double`), piso 58 → `['src/lib/**: linhasEscopoInteiro 57.99999999999999% abaixo do piso 58%']`. O `ok === false` de (c) é o comportamento de hoje (veredito fora de escopo; ver "Riscos julgados pelo @po"); o teste prende só que a mensagem é coerente com o veredito. Hoje os três saem `93.00%`/`58.00%`.

## Mutações que `@dev` e `@qa` devem matar

| # | Mutação | Teste que deve cair |
|---|---|---|
| M1 | Voltar ao `toFixed(2)` nas mensagens (o defeito) | AC1, AC2, AC3, AC4, AC12, AC13 |
| M2 | Usar a função nova também nas colunas da tabela (`:305`, `:309`, `:318`), por exemplo com o piso da coluna | AC8 (a linha do caso do AC1 deixa de ser `93.00%`) |
| M3 | Truncar ou arredondar o **piso** na comparação da função (`Math.trunc(floor)`, `Math.round(floor)`) | AC4(c) (com piso 92 sairia `92.49999960000001%`); com `Math.round` (93), também AC4(b) |
| M4 | Fazer o veredito usar o valor arredondado (`Number(value.toFixed(2)) < floor` em `:242`/`:275`) | AC6 (92,996 passaria como 93) e AC7 (status 0) |
| M5 | Trocar `<` por `<=` em `:242` ou `:275` (ou `Number(text) <= floor` na função) | AC6 (93 exato e 100 exato falhariam); AC1 (mostraria `93.00%`) |
| M6 | Limite de casas menor que 12 (6, 8 ou 11) | AC13(a) (`92.99999999999899%` em vez de `92.999999999999%`); com limite até 6, também AC2 |
| M7 | Truncar com `Math.floor(value * 100) / 100` sempre (ou `Math.floor(value * 10 ** d) / 10 ** d` em cada passo) | AC1 e AC12(c) (medido: `Math.floor(92.996 * 1000)` erra para baixo no `double`) |
| M8 | Aumentar casas sempre (3 casas fixas) | AC5 (`70.00%` vira `70.000%`) |
| M9 | Perder o caso `null` (`n/a`) | AC5(d) (`branches n/a abaixo do piso 50%`) |
| M10 | Aplicar a função só no escopo (`:243`) e esquecer o arquivo (`:275`) | AC4 |
| M11 | Aplicar só no arquivo e esquecer o escopo | AC1, AC2, AC3 |
| M12 | Deixar o `%` do valor de fora ou trocar o texto "abaixo do piso" | AC1 a AC5 (`deepEqual` literal), AC7 |
| M13 | Passar à função o piso errado (de outra métrica, do escopo em vez do arquivo, ou fixo) | AC2 (linhas com o piso 50 de branches daria `92.99999960000001%`), AC4(a) (arquivo com o piso 0 do escopo daria `92.99999960000001%`) |
| M14 | Mudar a ordem/quantidade de violações (acrescentar linha ou duplicar a mensagem) | AC1 a AC5 (`deepEqual` da lista inteira) |
| M15 | Exportar a função e deixá-la sem uso, ou não usá-la nas mensagens | AC1 a AC4 |
| M16 | Alterar `percent` (`:181-183`) ou a comparação de `percent` para passar a arredondar | AC6 |
| M17 | Arredondar para cima nas casas extras (`Math.ceil`) | AC12(b) (`92.997%`) e AC2 |
| M18 | Truncar nas casas extras (`Math.floor` por passo) | AC12(c) (`92.996%`) e AC1 |
| M19 | Parar em 3 casas (uma casa a mais fixa quando empata) | AC12(d) (`93.000%`) e AC2 |
| M20 | No fim do laço, escrever `toFixed(12)` (ou `toFixed(8)`) em vez de `String(value)` | AC13(b) (`93.000000000000%`) e AC13(c) (`58.000000000000%`): mostraria número igual ao piso |
| M21 | Escrever o piso de outro jeito (`floor.toFixed(2)` → `93.00%`, ou `formatPercent(floor)`) | AC1 a AC4 (`abaixo do piso 93%` e `92.5%` literais) |
| M22 | Escrever sempre com `String(value)` (sem `toFixed`) | AC5(b) (`70%` em vez de `70.00%`) e AC1 a AC3 |
| M23 | Chamar a função nova também quando o valor passa (ou na linha do total `src/**`) | AC8 (a linha do total deixaria de ser `93.00%`) |

Mutantes equivalentes declarados pelo `@po`: **limite maior que 12 (13 a 20), com ou sem `String(value)` no fim.** Para toda medida a menos de 5e-13 do piso medida aqui (AC13), `toFixed(13..16)` e `String(value)` dão o mesmo texto; não há entrada conhecida que os separe. O `@dev` registra como equivalente (ou mata com uma entrada nova, se achar).

## Fora de escopo

- A tabela do resumo (`formatPercent` nas 7 colunas) e qualquer mudança de formato do `coverage-summary.md`.
- Comparação, veredito, código de saída, `percent`, `evaluateCoverage`, `parseLcov`, `validateCoverageFloorConfig`.
- `web/tests/coverage-floor.json` (pisos e `historico`), `.github/workflows/ci.yml`, `web/scripts/check-coverage-floor.mjs`, `web/scripts/run-unit-tests.mjs`, `web/src/**`.
- Medidas que **passam** por pouco (93,004; 99,996 contra piso menor): ver "Casos simétricos".
- Traduzir ou reescrever as frases de violação (só o número muda; D3).
- Docs históricos que citam o formato antigo (`REL-FIX-014...md:233-239`, gate `REL-FIX-014...yml:192`): são registro de uma execução passada.

## Tarefas

- [x] 1. `@po` valida a story e decide D1 a D6 (GO 9/10, 2026-12-07).
- [x] 2. `@dev`: escrever primeiro os testes dos AC1 a AC8, AC12 e AC13 em `web/tests/unit/coverage-floor.test.ts` e mostrar que AC1 a AC4, AC7, AC12 e AC13 falham antes da correção (reprodução: `93.00%`, `100.00%`, `92.50%` ou `58.00%` na mensagem).
- [x] 3. `@dev`: acrescentar a função da D2 (`formatBelowFloor(value, floor)`, não exportada, D5) em `web/scripts/lib/coverage-floor.mjs` (junto de `formatPercent`, `:185`) e usá-la **só** em `:243` e `:275`; `formatPercent`, `formatFloor` e as 7 chamadas da tabela ficam intocadas.
- [x] 4. `@dev`: rodar as mutações M1 a M23 (temporárias, revertidas) e registrar quais caíram; o limite maior que 12 é equivalente declarado (ver tabela).
- [x] 5. `@dev`: da raiz, `npm run lint`, `npm run typecheck`, `npm test`; comparar o `coverage-summary.md` de antes e depois (AC9) e conferir `git diff --name-only`.
- [ ] 6. `@qa`: gate; refazer a reprodução (92,996 contra 93) com o script do `@sm` ou equivalente e confirmar `92.996%`.
- [ ] 7. Orquestrador/`@devops` depois do merge: linha B-48 do plano e registro do fechamento de `INFO-B45-06`.

## Riscos

1. **Nenhum risco ao veredito**, por construção (a função só formata; a comparação fica em `:242` e `:275`). Os ACs 6 e 7 e as mutações M4 e M5 existem para provar isso.
2. **Ponto flutuante:** `toFixed` e `Number(text) < floor` são determinísticos, mas o `@dev` não deve truncar com multiplicação (M7; `23/40*100 = 57.49999999999999`, medido).
3. **Piso de cobertura:** o arquivo está em `web/scripts/`, fora de `src/**`, portanto não entra em `src/lib/**` nem `src/app/api/**`; a mudança não altera o que o gate mede. Conferido por leitura de `web/tests/coverage-floor.json` (escopos `src/lib/**` e `src/app/api/**`) e de `run-unit-tests.mjs:46` (`--test-coverage-include=src/**`).
4. **Limite de casas (corrigido pelo `@po`):** o rascunho dizia que o caso do limite era teórico. **Não é:** medidas exatas que o `double` representa um pouco abaixo chegam lá com `lcov` pequeno. `(29/50)*100` é `57.99999999999999` (58% exatos), fica abaixo do piso 58 e empata com ele em qualquer `toFixed` de 2 a 13 casas; o fim do laço precisa de `String(value)` (D2, AC13(c)). Com o `toFixed(8)` do rascunho a mensagem sairia `58.00000000% abaixo do piso 58%`, o mesmo defeito.

## Decisões abertas para o @po

- **D1 — Qual opção.** Recomendação do `@sm`: **(b)** (mais casas só quando o arredondado empata com o piso), pelas razões de "Opções" (menor mudança; tabela e mensagem coerentes; sem truncar `double`). Alternativas: (a) truncar só na mensagem (deixa tabela `93.00%` e mensagem `92.99%` lado a lado); (c) truncar sempre (muda a tabela inteira e os números citados nas stories e gates; não recomendada).
- **D2 — Limite de casas e plano B.** Recomendação: até 8 casas; se ainda empatar, mostrar 8 casas (sem "menor que"). Alternativa: texto fixo `menos de 93%` no caso extremo. A diferença é teórica (Riscos 4).
- **D3 — Texto da frase.** Recomendação: **não mudar** o texto (só o número). Alternativa: aproveitar para acentuar ou reescrever ("abaixo do piso" já tem acento correto; as chaves `linhasEscopoInteiro` e `funcoes` aparecem como no JSON do piso e continuam assim por isso).
- **D4 — Casos que passam por pouco.** Recomendação: **fora do escopo** (93,004 mostra `93.00%` e passa; 99,996 mostra `100.00%` e passa; nenhum confunde o veredito). Alternativa: opção (c).
- **D5 — Onde fica a função.** Recomendação: função nova, não exportada, ao lado de `formatPercent`, testada pelo caminho público (`evaluateCoverage`), como as outras do módulo. Alternativa: exportar e testar direto (mais fácil de testar, mas aumenta a superfície do módulo).
- **D6 — Mensagem no resumo do CI.** Recomendação: nenhuma mudança no `ci.yml` (o passo só copia o arquivo; AC9). Pergunta: concorda em não registrar o formato como contrato em doc? (Hoje nenhum doc ativo o define.)

## Validação do @po (Pax, 2026-12-07)

**Veredito: GO, 9/10.** Status Draft → Ready. As decisões abertas acima estão fechadas em "Decisões do @po" (abaixo); ACs e mutações já trazem os literais finais, todos medidos.

### Checklist de 10 pontos (`validate-next-story`)

| # | Ponto | Nota | Observação |
|---|---|---|---|
| 1 | Título e objetivo claros | 1 | Um defeito de texto, um critério: número mostrado estritamente menor que o piso |
| 2 | Descrição completa (problema, estado atual) | 1 | Definição, 9 chamadas, duas comparações e leitores da saída conferidos pelo `@po` (abaixo); dois números de linha ajustados (`run-unit-tests.mjs:55-59`, `ci.yml:71-72` e `:74-84`) |
| 3 | Critérios de aceite testáveis | 0,5 | Entradas e saídas letra a letra, medidas. Meio ponto a menos: o AC7 do rascunho não era executável (o CLI usa a árvore real de `web/`, e `src/lib/**` ficaria muito abaixo de 93 pelos arquivos não carregados) e o AC4 não fixava o piso do escopo (sairia também `branches n/a abaixo do piso 50%`). Os dois foram reescritos e medidos |
| 4 | Escopo dentro e fora definido | 1 | Só as duas mensagens; tabela, veredito, piso, CI fora (D4, D6) |
| 5 | Dependências mapeadas | 1 | `REL-FIX-014` no `main`; nenhuma story em andamento toca `coverage-floor.mjs` |
| 6 | Estimativa compatível | 1 | P, 0,1 d; os ACs novos (12 e 13) são casos do mesmo formato |
| 7 | Valor claro | 1 | Quem lê o CI deixa de ver "93.00% abaixo do piso 93%" |
| 8 | Riscos documentados | 0,5 | Ponto flutuante bem apontado, mas o limite de casas estava como "teórico" e o `toFixed(8)` final do rascunho reabriria o defeito (Riscos 4 corrigido; AC13, M20) |
| 9 | Critério de pronto | 1 | AC10 (gates), AC9 (diff e resumo idênticos), mutações M1 a M23 |
| 10 | Alinhamento com plano, achado e fatos do código | 1 | Critério do plano coberto por AC1 (falha antes) e AC5/AC6 (veredito e testes atuais inalterados) |

Total 9.

### Fatos conferidos no código pelo `@po` (worktree em `f60c047`, `web/` igual a `5dbc084`)

- **`formatPercent`**: definição `web/scripts/lib/coverage-floor.mjs:185-187`; chamadas em `:243`, `:275`, `:305` (3), `:309` (1), `:318` (3) = 9. `formatFloor` (`:189-191`) escreve o piso da tabela como `${value}%`; as mensagens escrevem o piso com `${floor}%` (mesma forma: `93%`, `92.5%`). Nenhum outro `toFixed` em `web/scripts/lib/coverage-floor.mjs` nem em `web/scripts/check-coverage-floor.mjs`.
- **Veredito**: `value === null || value < floor` (`:242`) e `value < floor` (`:275`, com `null` pulado em `:274`), sobre `percent` (`:181-183`) sem arredondar. `ok` é `violations.length === 0` (`:293`).
- **Leitores**: `check-coverage-floor.mjs:61` (`console.log` do relatório), `:65` (grava o resumo), `:67` (sai por `result.ok`); `run-unit-tests.mjs:55-59` usa só o código de saída; `ci.yml:71-72` roda `npm test`, `:74-84` copia o resumo para `GITHUB_STEP_SUMMARY`, `:86-95` sobe o artefato. Nenhum `grep`/regex sobre o texto. O CLI fixa `webRoot` na pasta `web/` (`check-coverage-floor.mjs:19`): por isso o AC7 usa um escopo de um arquivo só.
- **Testes atuais**: importam funções **exportadas** do módulo (`coverage-floor.test.ts:10-17`); `formatPercent` não é exportada e é testada só pelo caminho público. Literais de mensagem em `:110`, `:120-121`, `:139`, `:187`; regex em `:455`.
- **Reexecução** (cópia descartável de `web/scripts`, `web/src`, `web/tests/coverage-floor.json` e do arquivo de teste em `/tmp/claude-0/s/414586641564/scratchpad/po-b48/`, fora do repositório, com a regra da D2 aplicada em `:243` e `:275`): os 19 testes atuais de `coverage-floor.test.ts` passam sem edição; todos os literais dos AC1 a AC8, AC12 e AC13 conferem depois e diferem antes (como citado em cada AC); AC7 pelo CLI real: status 1 com `92.996%` e status 0 com 93,004. Mutantes do formatador medidos em função isolada: limite 6, 8 e 11, truncar, arredondar para cima e `toFixed(12)` no fim caem com os casos dos ACs; limite 20 e "sem fallback até 20" sobrevivem (equivalentes declarados).
- **Pisos versionados** (`web/tests/coverage-floor.json`): todos inteiros (84 a 100). Varredura do `@po` para todo piso inteiro de 0 a 100 e `LF` até 200000: o artefato "medida exata cai abaixo do piso" só acontece com pisos 29, 57 e 58, nenhum em uso.

## Decisões do @po (2026-12-07)

- **D1 — Opção (b).** Mais casas só quando as duas casas empatam com o piso, numa função nova usada só nas duas mensagens. Razão: é a menor mudança que cumpre o critério do plano; toda saída que hoje já é correta fica igual byte a byte (os 19 testes atuais passam sem edição, medido); não trunca `double` (truncar com multiplicação deu texto diferente do correto em 11 dos 13 casos medidos, inclusive o próprio 92,996). (a) deixaria `93.00%` na tabela e `92.99%` na mensagem para a mesma medida, um número que não é o arredondamento de nada; (c) mudaria a tabela inteira e quebraria a comparação com os números já registrados em stories e gates.
- **D2 — Regra exata (contrato para o `@dev` e para quem lê o CI).** `formatBelowFloor(value, floor)`: se `value === null`, `n/a`. Senão, para `d` de 2 a 12, nessa ordem, `texto = value.toFixed(d)`; devolve `` `${texto}%` `` no **primeiro** `d` em que `Number(texto) < floor`. Se nenhum servir, devolve `` `${String(value)}%` ``. Explicação para quem lê o CI: "o número tem duas casas; quando duas casas arredondariam para o próprio piso, aparecem as casas necessárias para mostrar a diferença". Por que é seguro: `toFixed` arredonda ao mais próximo sobre o valor exato do `double` (sem multiplicar, sem erro de truncamento); `String(value)` é a escrita mais curta que volta ao mesmo `double`, então `Number(String(value)) === value < floor` e o número mostrado **nunca** é igual ou maior que o piso. Por que 12: com `LF` real (dezenas de milhares) duas a cinco casas bastam; 12 cobre uma medida a 1e-12 do piso com texto limpo (`92.999999999999%`); abaixo disso só resta ruído do `double`, que `String(value)` mostra como é (`92.9999999999999%`, `57.99999999999999%`). Rejeitados: `toFixed(8)` no fim (pode empatar, `58.00000000%`); texto fixo "menos de 93%" (muda a frase e exigiria outro formato só para um caso). Exemplos de saída (medidos): 92,996 / 93 → `92.996%`; 92,9999996 / 93 → `92.9999996%`; 99,996 / 100 → `99.996%`; 92,4996 / 92,5 → `92.4996%`; 92,9964 / 93 → `92.996%`; 92,9966 / 93 → `92.997%`; 92,9996 / 93 → `92.9996%`; a 1e-12 → `92.999999999999%`; a 1e-13 → `92.9999999999999%`; 29/50 contra 58 → `57.99999999999999%`; 92,9949 / 93 → `92.99%`; 70 / 80 → `70.00%`; 0 / 93 → `0.00%`. O piso é escrito como hoje (`${floor}%`, `93%`, `92.5%`), sem `toFixed`.
- **Coerência tabela × mensagem: aceita, sem mudar a tabela.** Razão: a tabela mostra a medida arredondada a duas casas, e `93.00%` é o arredondamento correto de 92,996; a lista de violações é o veredito e mostra a mesma medida com a precisão que falta. Os dois números não se contradizem (um é o arredondamento do outro). Nota de rodapé na tabela ou marca na célula ficam fora (mudariam o resumo e o escopo, D4).
- **D3 — Texto da frase: não muda.** Só o número. As chaves (`linhasEscopoInteiro`, `funcoes`, `linhas`) são as do JSON do piso, e "abaixo do piso" já está correto.
- **D4 — Casos que passam por pouco: fora do escopo.** 93,004 contra 93 mostra `93.00% | 93%` e passa, o que é exatamente o que o piso diz ("exatamente no piso passa", `coverage-floor.test.ts:101`). AC8 prende que a tabela não muda.
- **D5 — Função não exportada, testada pelo caminho público.** Razão: os testes atuais só importam o que é exportado e testam `formatPercent` por `evaluateCoverage`/`formatCoverageReport`; a regra é toda observável nas violações (AC1 a AC5, AC12, AC13 cobrem cada ramo: 2 casas, casas extras, limite, `String`, `null`). Exportar só para teste aumentaria a superfície do módulo sem ganho de prova. Nome sugerido `formatBelowFloor`; o `@dev` pode escolher outro, desde que não exportado.
- **D6 — Sem mudança no `ci.yml` e sem doc de contrato.** O passo só copia o arquivo (AC9). O formato é texto para pessoas, sem leitor automático; o contrato fica nesta story e nos testes (AC1 a AC13), que é onde quem mudar o formato vai tropeçar. Nenhum doc ativo novo.

### Riscos julgados pelo @po

- **Veredito com artefato de ponto flutuante (fora de escopo, sem linha nova).** `percent` calcula `(hit / found) * 100`; para algumas frações exatas o resultado fica um `ulp` abaixo do inteiro (29/50 → `57.99999999999999`), e o gate **falharia** uma medida que está exatamente no piso. Fora de escopo (o plano manda manter o veredito). Varredura do `@po`: só pisos 29, 57 e 58 são afetados entre os inteiros de 0 a 100 (com `LF` até 200000); os pisos em uso (84 a 100) não, e a catraca só os sobe. Por isso **não** abro linha no plano; se um dia um piso fracionário ou um desses valores for usado, a correção é calcular a comparação em inteiros (`hit * 100 < floor * found`) numa story própria. Com esta story, se acontecer, a mensagem pelo menos fica coerente (`57.99999999999999% abaixo do piso 58%`, AC13(c)).
- **Mensagem mais longa no limite.** Até 17 algarismos só no caso extremo; não quebra a tabela (a mensagem fica na lista abaixo dela).

## Dev Notes (conferido no código, 2026-12-07)

- Arquivo único de produção do gate: `web/scripts/lib/coverage-floor.mjs`. `percent` (`:181-183`) devolve `null` se o denominador é 0; `formatPercent` (`:185-187`); violações de escopo `:240-244`; violações por arquivo `:262-276` (o `null` é pulado em `:274`); relatório `:294-336`.
- Fixtures do teste: `config(lib, porArquivo)` (`coverage-floor.test.ts:23-53`) monta o piso e o histórico a partir do próprio escopo (sem edição de `historico`); `record(file, counts)` (`:55`) monta o lcov; `withTree` cria a árvore com o arquivo de código. Modelos de teste: `:101-113` (escopo), `:115-128` (branches/funções), `:175-188` (por arquivo), `:440-471` (CLI).
- `isThreshold` aceita número de 0 a 100 ou `null`; o piso pode ser fracionário, então a função não pode supor piso inteiro.
- Invariantes: nenhuma tocada (sem dado clínico, sem rota, sem banco). Mensagem só leva caminho de código e percentuais (invariante 7 mantida; o CI já os publica).
- Execução: da raiz, `npm run lint`, `npm run typecheck`, `npm test`; do `web/`, `node --experimental-strip-types --test tests/unit/coverage-floor.test.ts` para a rodada curta.

## Limites de verificação (declarados)

- A reprodução usa lcov **sintético**; não foi rodado o `npm test` completo nem o CI para forçar uma falha real. O caso real (92,9996%) está documentado no gate da `REL-FIX-014`, não reproduzido aqui.
- A função sugerida foi executada só no script descartável, não no módulo do repositório. (`@po`: a regra da D2 foi executada numa **cópia** do módulo, fora do repositório; ver "Fatos conferidos".)
- ~~Não conferido: runbook e `ITER-004...md:402-403`~~ Conferido pelo `@po`: o runbook não cita o formato; `ITER-004...md:403` é registro histórico de uma prova.
- `@po`: não rodado o `npm test` completo nem o CI nesta validação (fica com o `@dev`, AC9 e AC10).
- CodeRabbit só no WSL do dono: não executado.

## Texto proposto para o plano

Linha B-48 em `docs/plano-conclusao-2026-12.md:108` (6 colunas). Os campos entre `<>` são do orquestrador/`@devops` depois do merge; o `@sm` não os inventa.

**Estado "Concluída":** `| B-48 | **Concluída em <data>** (story REL-FIX-020 Done, GO 9/10 do @po; gate do @qa <veredito>: <n> mutações mortas; mesclada pelo PR #<n>, <sha>; npm test <total>). A mensagem de violação do piso (web/scripts/lib/coverage-floor.mjs, :243 e :275) passa a mostrar a medida com duas casas e, quando duas casas empatariam com o piso, com as casas necessárias (até 12; depois, o número exato) para ficar abaixo dele (92.996% contra 93, e não 93.00%); a tabela do resumo, o veredito e web/tests/coverage-floor.json não mudaram. Fecha INFO-B45-06 do gate da REL-FIX-014. | @sm @po @dev @qa | B-45 | 0,1 d | <critério do plano atendido> |`

## File List

| Arquivo | Mudança prevista |
|---|---|
| `docs/stories/REL-FIX-020.mensagem-do-piso-de-cobertura-nao-mostra-o-piso-quando-a-medida-esta-abaixo.md` | esta story (`@sm`, `@po`; `@dev`: tarefas, File List, Dev Agent Record, Change Log, status) |
| `web/scripts/lib/coverage-floor.mjs` | **feito** (`@dev`): `formatBelowFloor(value, floor)` não exportada em `:189-201`, logo depois de `formatPercent`; usada só nas mensagens de violação (`:257` escopo, `:289` arquivo; eram `:243` e `:275`). +16 −2 |
| `web/tests/unit/coverage-floor.test.ts` | **feito** (`@dev`): 11 testes novos (AC1 a AC8, AC12, AC13 e um de AC13 para o limite de 12 casas), dois auxiliares (`evaluateScope`, `evaluateFile`); +214 −0, os 19 testes atuais sem edição |
| `docs/qa/gates/REL-FIX-020-*.yml` | gate (`@qa`) |
| `docs/plano-conclusao-2026-12.md` | linha B-48 (orquestrador/`@devops`) |

Não tocados: `web/tests/coverage-floor.json`, `.github/`, `web/scripts/check-coverage-floor.mjs`, `web/scripts/run-unit-tests.mjs`, `web/src/`, `supabase/`.

## Registro do @sm

- `[AUTO-DECISION]` Id `REL-FIX-020` → indicado pelo orquestrador (015 e 019 reservadas; 016 a 018 existem) (reason: `ls docs/stories`).
- `[AUTO-DECISION]` Recomendar (b) → tabela e mensagem ficam coerentes e nenhuma saída que já é correta muda (reason: probe de execução; truncamento ingênuo errou 37 pares `h/f` com `f ≤ 200`).
- `[AUTO-DECISION]` Piso 100 entra no escopo, medida que passa por pouco não → o piso 100 é o mesmo defeito; passar por pouco não confunde o veredito (reason: reprodução, tabela de casos).
- `[AUTO-DECISION]` Função recebe o piso → só assim sabe quando as 2 casas empatam com ele (reason: `:242` e `:275` já têm o `floor` em escopo).
- Linhas do plano `:243` e `:275` conferidas: batem com o código em `5dbc084`; a definição é `:185-187` (o plano não a cita).
- Reprodução em `/tmp/claude-0/s/414586641564/scratchpad/sm-b48/` (`probe.mjs`, `probe.out`); nenhum arquivo de `web/` tocado.

## Dev Agent Record

**Agente:** `@dev` (Dex), modo YOLO, 2026-12-07. Worktree `local/b48`, base `5dbc084`. Evidências fora do repositório em `/tmp/claude-0/s/414586641564/scratchpad/dev-b48/`.

### Commits

- `cc5ab38` `test(ci)`: testes de AC1 a AC8, AC12 e AC13 (vermelho).
- `5efc471` `fix(ci)`: `formatBelowFloor` e uso nas duas mensagens (verde).
- `67fda58` `test(ci)`: linha da tabela por arquivo no AC8 e teste que separa a regra da D2 dos limites de 13 a 20 casas (achados da rodada de mutações).
- commit desta atualização da story (`docs(story)`).

### TDD

- Vermelho (`red.out`, módulo de `5dbc084`): 29 testes, 21 passam, 8 falham (AC1, AC2, AC3, AC4, AC7, AC8, AC12, AC13), cada um pela razão esperada (`93.00%`, `100.00%` na mensagem). AC5 e AC6 passam antes, como devem (casos que não mudam e veredito). Com os testes do terceiro commit (`red2.out`, mesmo módulo antigo): 30 testes, 9 falham (o novo também).
- Verde (`green.out`): 30 testes, 30 passam. Os 19 testes atuais passam sem edição (`git diff 5dbc084 --numstat` do arquivo de teste: `214 0`).

### Mutações (`mutations-summary.out`, `mutate.py`, saídas em `mut/`)

45 mutantes, um por vez (aplica, roda o arquivo de teste, `git checkout --`, `git status --porcelain` vazio conferido a cada um): M1 a M23 (com variantes: M3a/b, M4a/b, M5a/b/c, M6a/b/c, M12a/b/c, M13a/b/c, M14a/b, M20a/b, M21a/b), seis do `@dev` (X1 laço começa em 1 casa; X2 laço de 12 para 2; X3 comparação como texto; X4 compara com a medida em vez do piso; X5 sem `%` no `String(value)`; X6 função nova nas colunas da tabela por arquivo) e os três equivalentes declarados (E1 limite 13; E2 limite 20; E3 limite 20 com `toFixed(20)` no fim). **Todos mortos.** Na primeira rodada, X6, E1, E2 e E3 ficaram vivos; os testes do terceiro commit os mataram.

### Desvios em relação à story

- **Equivalentes declarados não são equivalentes.** A story dizia que limites de 13 a 20 casas não tinham entrada que os separasse. Há: `LF: 2000000000000000, LH: 1859999999999997` contra piso 93 dá `92.99999999999984%` pela D2 (12 casas empatam, sai `String(value)`) e `92.9999999999998%` com limite 13 ou mais (achadas 69 entradas assim com `LF` de 2e15 a 8e15; sondagem `probe-equiv.mjs`). A story autorizava matá-los com entrada nova; o teste `REL-FIX-020 AC13: depois de 12 casas sai o número exato, não 13 casas` prende a D2. Nenhum AC alterado.
- **AC8 reforçado:** o AC8 cobria só as linhas de escopo e do total; a linha da tabela de arquivo com piso próprio (`:318`, parte da M2) não tinha teste (X6 vivo). Acrescentei no mesmo teste a linha `` | `src/lib/motor.ts` | 93.00% | 93% | n/a | só relatório | n/a | só relatório | exigido | `` do caso AC4(a). Dentro do comportamento esperado 3 (tabela não muda); nenhum AC alterado.
- Números de linha mudaram com a função nova: mensagens em `:257` e `:289` (eram `:243` e `:275`).

### Gate local (raiz do worktree)

- `npm run lint`: verde. `npm run typecheck`: verde. `npm run check:migrations`: PASS (45 arquivos ativos).
- `npm test`: **1280** testes, 1280 passam (base 1269 + 11 novos). `src/lib/**` 94.10% / 93.34% / 94.11%; `src/app/api/**` 92.10% / 86.83% / 95.12% (iguais à base); "**Piso de cobertura: OK.**".
- AC9: `coverage-summary.md` de `npm test` verde antes (árvore `44008b0`, `web/` igual a `5dbc084`) e depois (`67fda58`): **idênticos byte a byte** (`cmp` sem diferença; SHA-256 `819d2b52…69cd` nos dois; `summary-compare.out`). `git diff --name-only 5dbc084`: só a story, `web/scripts/lib/coverage-floor.mjs` e `web/tests/unit/coverage-floor.test.ts`.

### Não conferido

- CodeRabbit (só no WSL do dono). CI real (sem push). AC11 é do orquestrador/`@devops`.

### Decisões

- `[AUTO-DECISION]` Nome da função → `formatBelowFloor`, não exportada (reason: D2/D5).
- `[AUTO-DECISION]` Matar os "equivalentes" com entrada nova em vez de registrá-los como equivalentes → a story autoriza e a entrada existe (reason: `probe-equiv.mjs`).

## QA Results

**Revisão:** 2026-12-07 · **Revisor:** Quinn (`@qa`) · cabeça `eb30210`, base `5dbc084` · evidências fora do repositório em `/tmp/claude-0/s/414586641564/scratchpad/qa-b48/`.

- **Escopo:** `git diff --name-only 5dbc084` tem só esta story, `web/scripts/lib/coverage-floor.mjs` (+16/−2) e `web/tests/unit/coverage-floor.test.ts` (+214/−0, nenhuma linha removida). Comparações `value < floor` (`:256`, `:289`), `percent`, `ok` e a tabela fora do diff.
- **TDD refeito:** módulo de `5dbc084` com os testes da cabeça: 30 testes, 9 falham, todos pelo literal da mensagem (`93.00%`, `100.00%`); com os de `cc5ab38`: 29 e 8. Cabeça: 30/30.
- **Veredito:** CLI real em 11 casos com o mesmo código de saída antes e depois (inclusive 93 exato → 0 e 29/50 contra 58 → 1). Reprodução da tarefa 6: 92996/100000 contra 93 sai `92.996% abaixo do piso 93%`.
- **Varredura própria:** 736.384 pares medida < piso (frações, pisos inteiros e não inteiros, 1e-3 a 1e-15 do piso, ulps, 0, piso 100, caminho público): nenhum número mostrado ≥ piso; saída igual ao oráculo BigInt da D2 em todos.
- **Mutações do `@qa`:** 62 (36 da story e 26 próprias); 49 mortas, 4 equivalentes, 8 vivas por lacunas low (TEST-RF20-01: branches/funções perto do piso e colunas da tabela; TEST-RF20-02: piso com mais de duas casas) e 1 registrada como INFO-RF20-04.
- **Gate local:** `lint` 0, `typecheck` 0, `npm test` 1280/1280 com "Piso de cobertura: OK." e cobertura igual à da base (resumo idêntico byte a byte), `check:migrations` PASS.
- **Fora de escopo confirmado:** 29/50 contra piso 58 reprova medida exata (pisos 29, 57 e 58); proposta a linha B-61 no gate.

### Gate Status

Gate: PASS → docs/qa/gates/REL-FIX-020-mensagem-do-piso-de-cobertura-nao-mostra-o-piso-quando-a-medida-esta-abaixo.yml (condição COND-RF20-01: CI do PR)

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-07 | 0.1 | Rascunho a partir do item B-48 do plano e do achado `INFO-B45-06`: usos de `formatPercent` com `arquivo:linha`, reprodução por execução (92,996 contra 93 e 8 casos mais), leitores da saída (nenhum automático), testes existentes, três opções comparadas com saídas, recomendação (b), ACs com literais, 16 mutações e D1 a D6. | `@sm` (River) |
| 2026-12-07 | 0.2 | Validação do `@po`: GO 9/10, Draft → Ready. D1 a D6 decididas ((b); regra exata `toFixed(d)` de 2 a 12 casas, primeira estritamente menor que o piso, senão `String(value)`; tabela sem mudança; texto da frase igual; função não exportada; sem doc de contrato). AC4 e AC7 reescritos para serem executáveis (piso do escopo fixado; CLI com escopo de um arquivo real); AC12 (arredondamento das casas extras) e AC13 (limite e artefato de ponto flutuante) novos; M17 a M23 novas e M3, M6, M13 corrigidas; Riscos 4 corrigido (o limite não é teórico: 29/50 contra 58); linhas de `run-unit-tests.mjs` e `ci.yml` ajustadas; todos os literais medidos numa cópia descartável do módulo | Pax (@po) |
| 2026-12-07 | 0.3 | Implementação por TDD: `formatBelowFloor` (D2) nas duas mensagens de violação; 11 testes novos; 45 mutantes mortos (M1 a M23 com variantes, 6 do `@dev` e os 3 "equivalentes", que uma entrada nova separa); gate local verde (1280 testes) e resumo de cobertura idêntico antes e depois. Ready → Ready for Review | Dex (@dev) |
| 2026-12-07 | 0.4 | Gate do `@qa`: PASS (`docs/qa/gates/REL-FIX-020-mensagem-do-piso-de-cobertura-nao-mostra-o-piso-quando-a-medida-esta-abaixo.yml`). Vermelho (9) e verde (30/30) refeitos; veredito igual antes e depois pelo CLI; varredura de 736.384 pares sem número ≥ piso; 62 mutações do `@qa`, 49 mortas, 4 equivalentes, 8 vivas em TEST-RF20-01 e TEST-RF20-02 (low) e 1 em INFO-RF20-04; `npm test` 1280/1280, piso OK; B-61 proposta. Condição: CI do PR verde (COND-RF20-01) | Quinn (@qa) |
| 2026-12-07 | 1.0 | PR #82 mesclado (`1c67568`); CI do PR: run `47733982755` (`pull_request`, cabeça `287b17b`, tentativa 1): 12 jobs success e 1 skipped; 1 repetição em teste que o PR não tocou (Firefox, teste das duas abas, estouro de 60 s na primeira tentativa e aprovado na segunda; sétima ocorrência, linha B-26 do plano) e nenhuma em teste tocado; "Quality Gates" com 1287 testes, `src/lib/**` 94.11%, 93.36% e 94.13% contra o piso 93/92/92 e `src/app/api/**` 92.10%, 86.83% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 188 passed e 4 skipped; "E2E Smoke" 3 passed no Chromium tablet e no WebKit, 2 passed e 1 flaky no Firefox. CI do `main`, run `47734800305` (`push`, `1c67568`, tentativa 1): 12 jobs success e 1 skipped, sem repetição de teste, 1287 testes, "Piso de cobertura: OK."; Vercel no commit: *Deployment rate limited — retry in 24 hours* (não publicado; produção segue em `82c729c`, e a diferença não toca o app). Plano atualizado (B-48 Concluída; linha B-61 nova, com TEST-RF20-01 e TEST-RF20-02); anotação de fechamento do INFO-B45-06 no gate da REL-FIX-014. Os hashes citados acima são anteriores ao rebase e ficam como histórico; valem os do gate e do PR. Status: Done | orquestrador (@devops) |
