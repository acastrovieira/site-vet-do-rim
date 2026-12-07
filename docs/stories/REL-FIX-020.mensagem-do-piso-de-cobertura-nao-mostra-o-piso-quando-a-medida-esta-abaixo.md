# REL-FIX-020 — A mensagem de violação do piso de cobertura não pode mostrar o próprio piso quando a medida está abaixo dele

**Status:** Draft
**Tipo:** correção de legibilidade do gate (SDC) · **Data:** 2026-12-07 · **Validação:** pendente (`@po`)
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

- `web/scripts/run-unit-tests.mjs:55-58`: roda `check-coverage-floor.mjs`, usa **só o código de saída** (`floorStatus !== 0`) e imprime uma frase fixa ("Piso de cobertura não atendido ..."). Não lê o texto da violação.
- `web/scripts/check-coverage-floor.mjs:61-77`: imprime o relatório (`console.log`), grava `coverage/coverage-summary.md` e devolve `0`/`1` por `result.ok`. Não faz parse.
- `.github/workflows/ci.yml:71-84`: o passo "Publish coverage summary" só faz `cat coverage/coverage-summary.md >> "$GITHUB_STEP_SUMMARY"`; **não há `grep`, `awk` nem regex** sobre o texto. O arquivo vai também como artefato (`:86-95`, `coverage`, 14 dias), para quem baixar.
- Testes que conferem o texto: ver a tabela a seguir. Nenhum outro arquivo de `web/tests` cita "abaixo do piso" (`grep -rn "abaixo do piso" web/tests`); `guardrails/scripts-workflows-e2e.test.ts:613-623` olha só a estrutura do verificador e do runner (nome do script, `'tests/coverage-floor.json'`), não a mensagem.
- Docs: o literal do formato aparece só como **histórico** em `docs/stories/REL-FIX-014...md:233-239` e no gate `REL-FIX-014...yml:192`; `docs/qa/estrategia-de-testes-e-cobertura.md:262` descreve o teste sem citar o formato. Nenhum doc ativo define o formato como contrato. Não conferido: o texto de `docs/runbooks/iter-004-ativacao-ci-staging.md` sobre o resumo (cita o resumo, não li o trecho; ver "Limites").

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

## Comportamento esperado

1. Nas duas mensagens de violação (`:243` escopo e `:275` arquivo), o valor medido é mostrado com **duas casas, e com tantas casas a mais quanto forem necessárias (até 8) para que o número mostrado seja estritamente menor que o piso**. Quando as 2 casas já mostram valor menor que o piso, a mensagem é a mesma de hoje, letra a letra.
2. `value === null` (escopo) segue `n/a abaixo do piso X%` (já é assim em `:242`).
3. A tabela do resumo, o veredito (`ok`, violações presentes ou não), o código de saída, `coverage/coverage-summary.md` de uma execução que passa, `web/tests/coverage-floor.json` e `.github/workflows/ci.yml` **não mudam**.

## Critérios de Aceitação

Testes em `web/tests/unit/coverage-floor.test.ts`, com os auxiliares já existentes (`withTree`, `record`, `config`, `parseLcov`, `evaluateCoverage`, `formatCoverageReport`), lcov sintético; `config({ linhasEscopoInteiro: P, branches: null, funcoes: null })`.

1. **AC1 (medida a menos de 0,005 abaixo do piso mostra valor menor que o piso, escopo):** com `LF: 100000, LH: 92996` (92,996%) e piso 93, `result.ok === false` e `result.violations` é `deepEqual` a `['src/lib/**: linhasEscopoInteiro 92.996% abaixo do piso 93%']`. **Falha antes** da correção (hoje `93.00%`).
2. **AC2 (várias casas quando preciso):** com `LF: 1000000000, LH: 929999996` (92,9999996%) e piso 93, `violations` é `['src/lib/**: linhasEscopoInteiro 92.9999996% abaixo do piso 93%']`.
3. **AC3 (piso 100):** com `LF: 100000, LH: 99996` (99,996%) e piso 100, `violations` é `['src/lib/**: linhasEscopoInteiro 99.996% abaixo do piso 100%']`.
4. **AC4 (caso por arquivo, `:275`):** com `porArquivo: { 'src/lib/motor.ts': { linhas: 93, branches: null, funcoes: null } }` e o arquivo medindo 92,996% de linhas (`LF: 100000, LH: 92996`), a violação desse arquivo é exatamente `src/lib/motor.ts: linhas 92.996% abaixo do piso 93%`. Piso não inteiro: `linhas: 92.5` com 92,4996% (`LF: 1000000, LH: 924996`) dá `src/lib/motor.ts: linhas 92.4996% abaixo do piso 92.5%`.
5. **AC5 (casos que não mudam, com literal à mão):** 92,9949% contra 93 (`LF: 10000000, LH: 9299490`) dá `... linhasEscopoInteiro 92.99% abaixo do piso 93%` (duas casas bastam); 70% contra 80 continua `... 70.00% abaixo do piso 80%`; `branches` sem denominador (`BRF: 0`) contra piso 50 dá `src/lib/**: branches n/a abaixo do piso 50%`. Os testes de `:110`, `:120-121`, `:139` e `:187` passam **sem edição**.
6. **AC6 (o veredito não muda):** para cada medida da tabela da reprodução o `ok` é o mesmo de hoje: 92,996 / 92,9999996 / 92,995 / 92,9949 / 99,996 (piso 100) / 0 → `false`; 93,004 / 93 exato / 100 exato (piso 100) → `true` com `violations` `[]`. Prova de que a decisão continua sobre o número sem arredondar: 92,996 contra 93 continua falhando e 93,004 contra 93 continua passando (a mensagem nova não pode mudar nenhum dos dois).
7. **AC7 (código de saída):** pelo CLI (`scripts/check-coverage-floor.mjs --lcov <lcov> --summary <md>`, forma do teste `:440-458`): o lcov de 92,996% contra um piso 93 num `--config` temporário sai com status **1** e o `stdout` contém `src/lib/**: linhasEscopoInteiro 92.996% abaixo do piso 93%`; o de 93,004% sai com **0**. O teste existente de `:440-471` passa sem edição.
8. **AC8 (tabela e resumo intactos):** `formatCoverageReport` do caso do AC1 contém a linha `| \`src/lib/**\` | 1/1 | 93.00% | 93% | n/a | só relatório | n/a | só relatório |` e o item `- src/lib/**: linhasEscopoInteiro 92.996% abaixo do piso 93%`; no caso 99,996% contra piso 99 (passa) a tabela mostra `100.00%`.
9. **AC9 (nada fora do script muda):** `git diff --name-only` do PR lista só os arquivos da File List. `web/tests/coverage-floor.json`, `.github/workflows/ci.yml`, `web/scripts/check-coverage-floor.mjs`, `web/scripts/run-unit-tests.mjs` e `web/src/**` **não aparecem**. Com `src/**` fora do diff, a cobertura de `src/**` e o piso não se alteram; o `coverage-summary.md` de um `npm test` verde antes e depois é **idêntico byte a byte** (comparar as duas execuções fora do repositório).
10. **AC10 (gates):** da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes (`npm test` roda o próprio piso, `check:coverage`).
11. **AC11 (rastreabilidade):** a linha B-48 do plano passa a "Concluída" e o achado `INFO-B45-06` fica registrado como fechado no gate da nova story (orquestrador/`@devops`; ver "Texto proposto para o plano").

## Mutações que `@dev` e `@qa` devem matar

| # | Mutação | Teste que deve cair |
|---|---|---|
| M1 | Voltar ao `toFixed(2)` nas mensagens (o defeito) | AC1, AC2, AC3, AC4 |
| M2 | Usar a função nova também nas colunas da tabela (`:305`, `:309`, `:318`) | AC8 (a tabela do caso do AC1 deixa de ser `93.00%`) |
| M3 | Truncar o **piso** em vez da medida, ou comparar o texto com o piso como texto | AC1 e AC4 (piso não inteiro 92,5) |
| M4 | Fazer o veredito usar o valor arredondado (`Number(value.toFixed(2)) < floor` em `:242`/`:275`) | AC6 (92,996 passaria como 93) e AC7 (status 0) |
| M5 | Trocar `<` por `<=` em `:242` ou `:275` (ou `Number(text) <= floor` na função) | AC6 (93 exato e 100 exato falhariam); AC5/AC1 (mostraria `93.00%`) |
| M6 | Parar de aumentar casas em 3 (limite menor que 7) | AC2 |
| M7 | Truncar com `Math.floor(value * 100) / 100` sempre | AC1 (`92.99%` em vez de `92.996%`) |
| M8 | Aumentar casas sempre (3 casas fixas) | AC5 (`70.00%` vira `70.000%`) |
| M9 | Perder o caso `null` (`n/a`) | AC5 (`branches n/a abaixo do piso 50%`) |
| M10 | Aplicar a função só no escopo (`:243`) e esquecer o arquivo (`:275`) | AC4 |
| M11 | Aplicar só no arquivo e esquecer o escopo | AC1, AC2, AC3 |
| M12 | Deixar o `%` do valor de fora ou trocar o texto "abaixo do piso" | AC1 a AC5 (`deepEqual` literal), AC7 |
| M13 | Passar o piso errado à função (a métrica ou o piso de outro escopo) | AC1 (piso 93), AC3 (piso 100), AC4 |
| M14 | Mudar a ordem/quantidade de violações (acrescentar linha ou duplicar a mensagem) | AC1 a AC5 (`deepEqual` da lista inteira) |
| M15 | Exportar a função e deixá-la sem uso, ou não usá-la nas mensagens | AC1 a AC4 |
| M16 | Alterar `percent` (`:181-183`) ou a comparação de `percent` para passar a arredondar | AC6 |

Mutantes equivalentes, se houver, são declarados com o motivo.

## Fora de escopo

- A tabela do resumo (`formatPercent` nas 7 colunas) e qualquer mudança de formato do `coverage-summary.md`.
- Comparação, veredito, código de saída, `percent`, `evaluateCoverage`, `parseLcov`, `validateCoverageFloorConfig`.
- `web/tests/coverage-floor.json` (pisos e `historico`), `.github/workflows/ci.yml`, `web/scripts/check-coverage-floor.mjs`, `web/scripts/run-unit-tests.mjs`, `web/src/**`.
- Medidas que **passam** por pouco (93,004; 99,996 contra piso menor): ver "Casos simétricos".
- Traduzir ou reescrever as frases de violação (só o número muda; D3).
- Docs históricos que citam o formato antigo (`REL-FIX-014...md:233-239`, gate `REL-FIX-014...yml:192`): são registro de uma execução passada.

## Tarefas

- [ ] 1. `@po` valida a story e decide D1 a D5.
- [ ] 2. `@dev`: escrever primeiro os testes dos AC1 a AC8 em `web/tests/unit/coverage-floor.test.ts` e mostrar que AC1 a AC4 e AC7 falham antes da correção (reprodução: valor `93.00%` na mensagem).
- [ ] 3. `@dev`: acrescentar a função da opção decidida em `web/scripts/lib/coverage-floor.mjs` (junto de `formatPercent`, `:185`) e usá-la **só** em `:243` e `:275`; `formatPercent` e as 7 chamadas da tabela ficam intocadas.
- [ ] 4. `@dev`: rodar as mutações M1 a M16 (temporárias, revertidas) e registrar quais caíram.
- [ ] 5. `@dev`: da raiz, `npm run lint`, `npm run typecheck`, `npm test`; comparar o `coverage-summary.md` de antes e depois (AC9) e conferir `git diff --name-only`.
- [ ] 6. `@qa`: gate; refazer a reprodução (92,996 contra 93) com o script do `@sm` ou equivalente e confirmar `92.996%`.
- [ ] 7. Orquestrador/`@devops` depois do merge: linha B-48 do plano e registro do fechamento de `INFO-B45-06`.

## Riscos

1. **Nenhum risco ao veredito**, por construção (a função só formata; a comparação fica em `:242` e `:275`). Os ACs 6 e 7 e as mutações M4 e M5 existem para provar isso.
2. **Ponto flutuante:** `toFixed` e `Number(text) < floor` são determinísticos, mas o `@dev` não deve truncar com multiplicação (M7; `23/40*100 = 57.49999999999999`, medido).
3. **Piso de cobertura:** o arquivo está em `web/scripts/`, fora de `src/**`, portanto não entra em `src/lib/**` nem `src/app/api/**`; a mudança não altera o que o gate mede. Conferido por leitura de `web/tests/coverage-floor.json` (escopos `src/lib/**` e `src/app/api/**`) e de `run-unit-tests.mjs:46` (`--test-coverage-include=src/**`).
4. **Limite de casas:** se nenhuma das 7 precisões (2 a 8) mostrar valor menor que o piso (só com ruído de ponto flutuante abaixo de 1e-8 do piso), a função devolve 8 casas. Com `LF` na casa das dezenas de milhares (o `lcov` real) a diferença mínima entre a medida e o piso é `100/LF` pontos, ou seja, acima de 1e-3; o caso do limite é teórico (D2).

## Decisões abertas para o @po

- **D1 — Qual opção.** Recomendação do `@sm`: **(b)** (mais casas só quando o arredondado empata com o piso), pelas razões de "Opções" (menor mudança; tabela e mensagem coerentes; sem truncar `double`). Alternativas: (a) truncar só na mensagem (deixa tabela `93.00%` e mensagem `92.99%` lado a lado); (c) truncar sempre (muda a tabela inteira e os números citados nas stories e gates; não recomendada).
- **D2 — Limite de casas e plano B.** Recomendação: até 8 casas; se ainda empatar, mostrar 8 casas (sem "menor que"). Alternativa: texto fixo `menos de 93%` no caso extremo. A diferença é teórica (Riscos 4).
- **D3 — Texto da frase.** Recomendação: **não mudar** o texto (só o número). Alternativa: aproveitar para acentuar ou reescrever ("abaixo do piso" já tem acento correto; as chaves `linhasEscopoInteiro` e `funcoes` aparecem como no JSON do piso e continuam assim por isso).
- **D4 — Casos que passam por pouco.** Recomendação: **fora do escopo** (93,004 mostra `93.00%` e passa; 99,996 mostra `100.00%` e passa; nenhum confunde o veredito). Alternativa: opção (c).
- **D5 — Onde fica a função.** Recomendação: função nova, não exportada, ao lado de `formatPercent`, testada pelo caminho público (`evaluateCoverage`), como as outras do módulo. Alternativa: exportar e testar direto (mais fácil de testar, mas aumenta a superfície do módulo).
- **D6 — Mensagem no resumo do CI.** Recomendação: nenhuma mudança no `ci.yml` (o passo só copia o arquivo; AC9). Pergunta: concorda em não registrar o formato como contrato em doc? (Hoje nenhum doc ativo o define.)

## Dev Notes (conferido no código, 2026-12-07)

- Arquivo único de produção do gate: `web/scripts/lib/coverage-floor.mjs`. `percent` (`:181-183`) devolve `null` se o denominador é 0; `formatPercent` (`:185-187`); violações de escopo `:240-244`; violações por arquivo `:262-276` (o `null` é pulado em `:274`); relatório `:294-336`.
- Fixtures do teste: `config(lib, porArquivo)` (`coverage-floor.test.ts:23-53`) monta o piso e o histórico a partir do próprio escopo (sem edição de `historico`); `record(file, counts)` (`:55`) monta o lcov; `withTree` cria a árvore com o arquivo de código. Modelos de teste: `:101-113` (escopo), `:115-128` (branches/funções), `:175-188` (por arquivo), `:440-471` (CLI).
- `isThreshold` aceita número de 0 a 100 ou `null`; o piso pode ser fracionário, então a função não pode supor piso inteiro.
- Invariantes: nenhuma tocada (sem dado clínico, sem rota, sem banco). Mensagem só leva caminho de código e percentuais (invariante 7 mantida; o CI já os publica).
- Execução: da raiz, `npm run lint`, `npm run typecheck`, `npm test`; do `web/`, `node --experimental-strip-types --test tests/unit/coverage-floor.test.ts` para a rodada curta.

## Limites de verificação (declarados)

- A reprodução usa lcov **sintético**; não foi rodado o `npm test` completo nem o CI para forçar uma falha real. O caso real (92,9996%) está documentado no gate da `REL-FIX-014`, não reproduzido aqui.
- A função sugerida foi executada só no script descartável, não no módulo do repositório.
- Não conferido: o texto de `docs/runbooks/iter-004-ativacao-ci-staging.md` e de `docs/stories/ITER-004...md:402-403` sobre o resumo (podem citar o formato como exemplo histórico; nenhuma outra busca `grep` por "abaixo do piso" os apontou como contrato).
- CodeRabbit só no WSL do dono: não executado.

## Texto proposto para o plano

Linha B-48 em `docs/plano-conclusao-2026-12.md:108` (6 colunas). Os campos entre `<>` são do orquestrador/`@devops` depois do merge; o `@sm` não os inventa.

**Estado "Concluída":** `| B-48 | **Concluída em <data>** (story REL-FIX-020 Done, GO <n>/10 do @po; gate do @qa <veredito>: <n> mutações mortas; mesclada pelo PR #<n>, <sha>; npm test <total>). A mensagem de violação do piso (web/scripts/lib/coverage-floor.mjs, :243 e :275) passa a mostrar a medida com as casas necessárias para ficar abaixo do piso (92,996% contra 93, e não 93.00%); a tabela do resumo, o veredito e web/tests/coverage-floor.json não mudaram. Fecha INFO-B45-06 do gate da REL-FIX-014. | @sm @po @dev @qa | B-45 | 0,1 d | <critério do plano atendido> |`

## File List

| Arquivo | Mudança prevista |
|---|---|
| `docs/stories/REL-FIX-020.mensagem-do-piso-de-cobertura-nao-mostra-o-piso-quando-a-medida-esta-abaixo.md` | esta story (`@sm`, `@po`; `@dev`: tarefas, File List, Dev Agent Record, Change Log, status) |
| `web/scripts/lib/coverage-floor.mjs` | função nova ao lado de `formatPercent` (`:185`) e uso em `:243` e `:275` (`@dev`) |
| `web/tests/unit/coverage-floor.test.ts` | testes novos de AC1 a AC8 (`@dev`) |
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

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-07 | 0.1 | Rascunho a partir do item B-48 do plano e do achado `INFO-B45-06`: usos de `formatPercent` com `arquivo:linha`, reprodução por execução (92,996 contra 93 e 8 casos mais), leitores da saída (nenhum automático), testes existentes, três opções comparadas com saídas, recomendação (b), ACs com literais, 16 mutações e D1 a D6. | `@sm` (River) |
