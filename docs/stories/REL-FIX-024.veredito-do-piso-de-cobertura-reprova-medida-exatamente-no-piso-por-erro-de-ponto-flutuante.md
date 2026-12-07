# REL-FIX-024 — O veredito do piso de cobertura não pode reprovar uma medida que está exatamente no piso por erro de ponto flutuante

**Status:** Done (2026-12-07; mesclada pelo PR #87, merge `53aeab0`; gate do `@qa` PASS; CI do PR: run `47831021418` (`pull_request`, cabeça `deb35f9`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 1422 testes, `src/lib/**` 94.35%, 94.00% e 94.32% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.67% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 188 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** correção de correção do gate (SDC) · **Data:** 2026-12-07 · **Validação:** GO 8/10 (`@po`, 2026-12-07; ver "Validação do @po" e "Decisões do @po")
**Origem:** item **B-61** de `docs/plano-conclusao-2026-12.md:121` ("Veredito do piso de cobertura reprova medida exatamente no piso para alguns pisos ... `percent` em `:181-183` e as comparações `value < floor` em `:256` e `:289` ... Corrigir a comparação em inteiros (`hit * 100 < floor * found`, com piso convertido para fração exata se não for inteiro, ou BigInt), sem mudar a tabela nem a mensagem; recusar contagens fora do inteiro seguro (INFO-RF20-02). Junto, só com testes, as pendências low do gate da `REL-FIX-020`: TEST-RF20-01 ... e TEST-RF20-02 ..."). Achados `INFO-RF20-05`, `INFO-RF20-02`, `TEST-RF20-01` e `TEST-RF20-02` do gate `docs/qa/gates/REL-FIX-020-mensagem-do-piso-de-cobertura-nao-mostra-o-piso-quando-a-medida-esta-abaixo.yml` (`INFO-RF20-05` em `:293-305`; `INFO-RF20-02` em `:248-258`; `TEST-RF20-01` em `:211`; `TEST-RF20-02` em `:226`) e "Riscos julgados pelo @po" da `REL-FIX-020` (`docs/stories/REL-FIX-020...md:252-254`).
**Executor:** @dev · **Gate:** @qa · **Estimativa:** **0,25 dia** (a do plano; decisão D7 do `@po`, depois dos cortes). Baixa prioridade. (O `@sm` sugeria 0,4 a 0,5 dia com o escopo do rascunho.)
**Dependência:** `REL-FIX-020` (no `main`; é a que deixou `formatBelowFloor` em `web/scripts/lib/coverage-floor.mjs:194-201`). Árvore do levantamento: `main` em `1c67568`.
**Numeração:** `REL-FIX-021` a `REL-FIX-023` existem em outros worktrees (`wt-b59`, `wt-b60`, `wt-b63`); 024 foi indicada pelo orquestrador.
**Sem banco, sem migration, sem E2E, sem tela, sem código do app (`web/src`).**

## Problema

### Em linguagem simples

O gate de cobertura compara a medida de testes com um número mínimo (o "piso"). Se a medida é **exatamente** o piso, passa; foi o que o `@qa` decidiu em `docs/qa/estrategia-de-testes-e-cobertura.md` e o teste `web/tests/unit/coverage-floor.test.ts:101` prende. Só que o computador faz a conta "29 linhas cobertas de 50, vezes 100" em números com casas decimais binárias e, por um erro minúsculo de arredondamento (da ordem de 0,00000000000001), o resultado sai `57.99999999999999` em vez de `58`. Contra um piso de 58, o gate acha que 57,99999999999999 é menor que 58 e **reprova uma medida que está certa**. O CI fica vermelho sem motivo, e a frase de erro ("57.99999999999999% abaixo do piso 58%") manda a pessoa procurar um problema de cobertura que não existe.

Hoje isso não acontece com os pisos em uso (84 a 100), por sorte: o erro só aparece com alguns pares de números. Mas o piso é um arquivo que o `@qa` edita e a catraca só o sobe; no dia em que um piso cair numa faixa afetada (ou for escrito com casas decimais, como 57,5), o gate passa a reprovar uma medida exatamente no piso e ninguém sabe por quê.

Há também o erro **no sentido contrário**, que o plano não cita: com contagens de linhas gigantescas (da ordem de 10 trilhões ou mais, que nenhum relatório real tem), a mesma conta **aprova** uma medida que está abaixo do piso (o erro de arredondamento joga o resultado para cima, para o próprio piso). Isso importa porque a correção que o plano pede (comparar em inteiros) precisa decidir o que fazer com esses números, e a mensagem que o gate escreve nesses casos hoje seria "93% abaixo do piso 93%" (D4).

### No código (conferido por leitura e por execução em `1c67568`, Node 22.23.5)

`web/scripts/lib/coverage-floor.mjs`:

| Linha | O que é |
|---|---|
| `:181-183` | `percent(hit, found)`: `found === 0 ? null : (hit / found) * 100`. Não exportada. É a fonte do defeito: divisão e multiplicação em `double` |
| `:185-187` | `formatPercent` (tabela do resumo, 2 casas; não muda) |
| `:194-201` | `formatBelowFloor(value, floor)` (REL-FIX-020): 2 a 12 casas, primeira estritamente menor que o piso, senão `String(value)`; recebe o `double` |
| `:225-229` | soma `LF, LH, BRF, BRH, FNF, FNH` dos arquivos carregados do escopo (`sum[key] += record[key]`), sem checar se o resultado é inteiro seguro |
| `:230-236` | `measured`: `linhasEscopoInteiro = percent(sum.LH, sum.LF + notLoadedLines)`, `linhasCarregados`, `branches`, `funcoes` |
| `:256` | **veredito do escopo**: `value === null \|\| value < floor` (mensagem em `:257`) |
| `:271-291` | arquivos com piso próprio; `:274-276` calcula `measured` por `percent(record.LH, record.LF)` etc.; `:288` pula `null` (denominador zero); **`:289` veredito do arquivo**: `value < floor` (mensagem na mesma linha) |
| `:305` | `total.linhasEscopoInteiro = percent(total.LH, total.LF + total.notLoadedLines)` (só relatório, sem veredito) |
| `:146` | `parseLcov` lê `LF/LH/BRF/BRH/FNF/FNH` com `Number(match[2])` sobre `\d+`: contagem acima de 2^53 perde precisão sem aviso e acima de ~1,8e308 vira `Infinity` |
| `:26-28` | `isThreshold`: piso é `null` ou número finito de 0 a 100, **sem limite de casas** (aceita 57.5, 0.0001, 7e-8) |

Quem chama: `web/scripts/check-coverage-floor.mjs` (`:55-59` chama `evaluateCoverage`, fora do `try`; `:70` `process.exit(main())`; correção do `@po`: o rascunho dizia `:51-55` e `:73` com `0`/`1` por `result.ok`), `web/scripts/run-unit-tests.mjs:55-59` (só o código de saída) e `web/package.json:19` (`check:coverage`), `.github/workflows/ci.yml:71-72` (`npm test`). Lê o piso só de `web/tests/coverage-floor.json` (**não existe `web/coverage-floor.json`**; o pedido do orquestrador citava esse caminho, o real é `web/tests/coverage-floor.json`, conferido por `ls` e por `check-coverage-floor.mjs:44`/`:61` e `guardrails/scripts-workflows-e2e.test.ts:623`).

Pisos em uso (`web/tests/coverage-floor.json`): `src/lib/**` 93 / 92 / 92 (linhas do escopo inteiro, branches, funções); `src/app/api/**` 91 / 84 / 94; 11 arquivos com `porArquivo` 95 / 90 / 100. **Todos inteiros**, de 84 a 100. Medidas atuais (`npm test` rodado nesta árvore: 1287/1287 e "Piso de cobertura: OK."): lib 94,11 / 93,36 / 94,13; api 92,10 / 86,83 / 95,12; arquivos de 94,12 a 100. Nenhuma está no piso.

Testes que citam o módulo: `web/tests/unit/coverage-floor.test.ts` (684 linhas; 30 testes), `web/tests/unit/guardrails/scripts-workflows-e2e.test.ts:613-623` (estrutura do verificador e do runner, não o veredito) e `guardrails/inventario-handlers-de-rota.test.ts:12,24` (lê o JSON do piso). O teste de `:101` ("exatamente no piso passa") só usa 8/10 contra 80 (`LF: 10, LH: 8`), par que não é afetado.

### Reprodução por execução (2026-12-07, `main` em `1c67568`)

Scripts descartáveis fora do repositório em `/tmp/claude-0/s/414586641564/scratchpad/sm-b61/` (`probe.mjs`, `sweep.mjs`, `cli.mjs`, `big.mjs`, `mag.mjs`, `lit.mjs`, `proto/`), importando o `evaluateCoverage`, `parseLcov` e `formatCoverageReport` **reais** de `web/scripts/lib/coverage-floor.mjs` com árvore e lcov sintéticos (sem PII). O `percent` não é exportado: onde o script precisa dele, replica a fórmula de `:182` (isso está dito abaixo).

**1. Veredito de hoje, pelo módulo real (`evaluateCoverage`, escopo `src/lib/**`):**

| Medida (hit/found) | Piso | `(hit/found)*100` | `ok` hoje | Mensagem hoje |
|---|---|---|---|---|
| 29/50 | 58 | `57.99999999999999` | **false** | `... linhasEscopoInteiro 57.99999999999999% abaixo do piso 58%` |
| 57/100 | 57 | `56.99999999999999` | **false** | `... 56.99999999999999% abaixo do piso 57%` |
| 58/100 | 58 | `57.99999999999999` | **false** | `... 57.99999999999999% abaixo do piso 58%` |
| 58/200 | 29 | `28.999999999999996` | **false** | `... 28.999999999999996% abaixo do piso 29%` |
| 23/40 | 57.5 (decimal) | `57.49999999999999` | **false** | `... 57.49999999999999% abaixo do piso 57.5%` |
| 92996/100000 | 93 | `92.996` | false (certo) | `... 92.996% abaixo do piso 93%` |
| 7/10 | 70 | `70` | true | (nenhuma) |
| 93/100 | 93 | `93` | true | (nenhuma) |
| 100/100 | 100 | `100` | true | (nenhuma) |

**2. CLI real** (`scripts/check-coverage-floor.mjs` com `--config`, `--lcov` e `--summary` fora do repositório, escopo de um arquivo real `src/lib/aki-grading.ts`, a mesma forma do `REL-FIX-020` AC7):

| Caso | Código de saída hoje | Linha de resultado |
|---|---|---|
| 29/50 contra 58 | **1** | `- src/lib/aki-grading.ts: linhasEscopoInteiro 57.99999999999999% abaixo do piso 58%` |
| 57/100 contra 57 | **1** | `... 56.99999999999999% abaixo do piso 57%` |
| 92996/100000 contra 93 | 1 | `... 92.996% abaixo do piso 93%` |
| 93/100 contra 93 | 0 | `**Piso de cobertura: OK.**` |
| LF 0, LH 0 contra 50 (e contra 0) | 1 | `... linhasEscopoInteiro n/a abaixo do piso 50%` (e `... do piso 0%`) |
| LF = LH = 9007199254740993 contra 93 | **0** (passa) | `OK` |
| LF = LH = 400 noves contra 93 | **0** (passa) | `OK` (`Number` dá `Infinity`, `percent` dá `NaN`, `NaN < 93` é falso; é o `INFO-RF20-02`) |

**3. Varredura dos pisos inteiros (refeita; `sweep.mjs`, fórmula de `:182` replicada, `LF` de 1 a 200.000, todo piso inteiro de 0 a 100):** 1.240.000 pares com a medida exatamente no piso (`hit*100 == piso*found`); **8.000 reprovados hoje: piso 29 (2.000), piso 57 (2.000), piso 58 (4.000)**; os outros 98 pisos, nenhum. Bate com o `INFO-RF20-05` e com a linha B-61. Um acerto abaixo do piso (`hit-1`): 1.040.000 pares, **0 aprovados por engano** hoje (no domínio de `LF` até 200.000 o defeito só reprova, nunca aprova).

**4. Varredura de pisos decimais (o plano não cita; `sweep.mjs`, `LF` até 20.000, piso `D/10^k`):** com **1 casa** (0,0 a 100,0): 190.000 pares exatamente no piso, **7.200 reprovados hoje, em 119 pisos distintos** (por exemplo 0,9; 1,1; 1,8; 2,2; 3,6; 7,2; 10,3); com **2 casas**: 272.000 pares, **15.862 reprovados, em 1.264 pisos** (0,07; 0,14; 0,17; ...). Casos do mesmo tipo com piso escrito em notação científica: 7/10.000.000.000 contra `7e-8` (`6.999999999999999e-8` hoje reprova) e 1/1.000.000 contra `0.0001` (`0.00009999999999999999`). Outros decimais **não** são afetados: 1/1000 contra 0,1 (sai `0.1`), 333/1000 contra 33,3 (sai `33.300000000000004`) e 999/1000 contra 99,9. Ou seja, o defeito é do `double`, não do piso.

**5. O defeito também existe no sentido contrário, com contagem enorme (`big.mjs`, `mag.mjs`; `BigInt` como oráculo exato, um acerto abaixo do piso):** com `found` perto de 1e9 a 1e12, 0 em 300.000 sorteios por faixa; perto de **1e13, 73 em 300.000**; de 1e14, 4.370; de 1e15, 57.939 (de 1,2 milhão sorteados entre 1e14 e 9e15 e pisos 29, 57, 58, 90, 93 e 100, 126.426 caem aqui). Nesses pares a medida real está **abaixo** do piso e `(hit/found)*100` dá exatamente o piso (ou acima): o gate de hoje **aprova**. Exemplo: LF 2709939959648985, LH 2520244162473556, piso 93: exato (`BigInt`) abaixo de 93, `double` = `93`. Nenhum lcov real chega perto (1e13 linhas de código); é o limite teórico da conta em `double` e define o que "inteiro seguro" quer dizer na D3.

**6. A mensagem, depois de uma correção ingênua só no veredito** (protótipo fora do repositório em `sm-b61/proto/`, com `BigInt` no veredito e `formatBelowFloor` intocada): nos pares do item 5, o veredito passa a reprovar (certo) e `formatBelowFloor(93, 93)` não acha nenhuma casa menor que o piso e cai em `String(value)`: **"linhasEscopoInteiro 93% abaixo do piso 93%"**. É a frase do problema da `REL-FIX-020` de volta, agora num caso de reprovação real. Por isso a mensagem precisa de uma regra para esse caso (D4). Com o protótipo, os 30 testes de `coverage-floor.test.ts` dão **29 passando e 1 falhando**: o teste `REL-FIX-020 AC13: limite de 12 casas e número exato depois dele` (`:660`), cujo último trecho (`:669-673`) afirma `ok === false` e a mensagem `57.99999999999999%` para 29/50 contra 58 — o próprio defeito, preso como se fosse o contrato. Ver "Divergências" e AC12.

**7. Protótipo, propriedade (`protosweep.mjs`):** com o veredito em `BigInt` (`hit*100*den < num*found`, piso convertido pela notação decimal de `String(floor)`), `found` de 1 a 400 e pisos inteiros 0 a 100: **2.480 pares no piso, 0 reprovados; 2.080 pares um acerto abaixo, 0 aprovados**; 29/50 contra 58 aprova; 23/40 contra 57,5 aprova; 92996/100000 contra 93 reprova com `92.996%`; `LF 9007199254740993` recusado.

**8. Linha de base do gate local** (`npm test` em `web/` desta árvore, saída em `sm-b61/npmtest.out`): 1287 testes, 1287 passam, "**Piso de cobertura: OK.**"; `sha256` do `coverage/coverage-summary.md` = `5306bdf719aa498177c862e8cd32b84d576670023fe0a44c524bfa684fa5b08f` (para o AC13).

**Não rodado:** `npm run lint` e `npm run typecheck` (a story não escreve código; ficam com o `@dev`, AC13); CI real; CodeRabbit (só no WSL do dono); varredura de 200.000 em pisos decimais (só até 20.000); varredura do `found` entre 1e9 e 1e13 além do sorteio aleatório descrito (não é prova de inexistência).

## Valor

O gate passa a dizer a verdade sobre a regra que o `@qa` escreveu: **medida igual ao piso passa; um acerto abaixo reprova**, para qualquer piso permitido pelo arquivo (inteiro ou decimal) e para qualquer contagem aceita. Remove uma falha de CI espúria que hoje só não aparece por sorte, fecha o buraco do lado contrário (contagem gigante aprovada), recusa com mensagem clara o que o gate não consegue calcular (em vez de aprovar `NaN`), e prende por teste as duas lacunas low da `REL-FIX-020`. Sem mudar nenhuma tabela, nenhum piso e o veredito dos pisos e medidas atuais.

## Opções de correção (para o `@po` decidir; D1 e D2)

| Opção | Como | Prós | Contras |
|---|---|---|---|
| **A (recomendada)** — `BigInt` | `BigInt(hit) * 100n * den < num * BigInt(found)`, com `num/den` = o piso lido **como está escrito** (decimal): `String(floor)` ("57.5", "1e-7", "7e-8", "100") vira fração `num/10^k` | Exata para qualquer inteiro seguro (sem estouro de `hit*100`); o piso decimal vale o que está no JSON (57,5 é 57,5, não 57,5000000000000000...); sem tolerância (`epsilon`) arbitrária; código curto (~15 linhas) | Precisa interpretar `String(floor)` (inclui notação científica `1e-7`); `BigInt` no caminho do veredito (mais lento, irrelevante: 3 + 33 comparações por execução) |
| **B** — inteiros em `Number` | `hit * 100 < floor * found` direto | Menos código (o texto do plano) | Só exato quando `hit*100` e `floor*found` são inteiros seguros: `hit` até 90.071.992.547.409 (`:= 9007199254740991/100`) e **só com piso inteiro**; piso decimal (`57.5 * 40`) volta a ser `double` e o defeito reaparece (`23*100 < 57.5*40`: depende de como o `double` do piso multiplica); exige limite menor que o "inteiro seguro" do plano |
| **C** — `Number` com piso em fração (`floor * 10^k`) | Converter o piso para inteiro multiplicando por potência de 10 e comparar `hit*100*10^k < P*found` | Sem `BigInt` | `floor * 10^k` é de novo ponto flutuante (por exemplo `0.1*10 = 1`, mas `1.1*10 = 11.000000000000002`); exigiria limitar casas na validação do piso (mudança de contrato do arquivo) |
| **D** — tolerância (`value < floor - 1e-9`) | Comparar com folga | Uma linha | **Esconde reprovação real** (92,9999999996 contra 93 passaria), a folga é arbitrária e o `REL-FIX-020` já provou que há medidas legítimas a 1e-12 do piso (AC13); **rejeitada** |
| **E** — arredondar a medida (`Number(value.toFixed(n))`) | Compara a medida arredondada | Simples | **Rejeitada** (é a mutação M4 da `REL-FIX-020`: 92,996 passaria como 93) |

**Recomendação do `@sm`: A.** Única que é exata para pisos decimais (que o arquivo aceita: `isThreshold`, `:26-28`, sem limite de casas) e para contagem até o inteiro seguro. O plano deixa "ou BigInt" como alternativa; aqui ela é a escolha, e a forma "em inteiros" do plano fica como a mesma ideia sem estouro.

### Pisos decimais, `found = 0`, números grandes e mensagem

- **Pisos decimais.** `isThreshold` aceita qualquer número finito de 0 a 100 (`:26-28`), com qualquer número de casas; o JSON `JSON.parse` entrega o `double` mais próximo do texto. Regra proposta (D2): vale o decimal **mais curto que reproduz o `double`** (`String(floor)`), isto é, o que o `@qa` digitou até 15 a 17 algarismos significativos. `String(57.5) = "57.5"`, `String(7e-8) = "7e-8"`, `String(0.1) = "0.1"`. Alternativa: o valor binário exato do `double` (0,1 vira 0,1000000000000000055...): é exato no sentido do computador, mas faz **1/1000 contra 0,1 reprovar** (0,1% exato seria menor que o `double` 0,1000000000000000055), isto é, cria o mesmo defeito de novo. Descartada.
- **`found = 0`** (denominador zero): `percent` já devolve `null` (`:182`). Nada muda: escopo → violação "n/a abaixo do piso X%" mesmo com piso 0 (`:256` `value === null ||`); arquivo → pulado (`:288`). Medido hoje (`probe.mjs`, `cli.mjs`): 0/0 contra 50 e contra 0 → `n/a`, código 1. A correção calcula o veredito **depois** de tratar `found === 0`, para não dividir por zero nem lançar exceção.
- **Números grandes.** `Number.MAX_SAFE_INTEGER = 9007199254740991`. Com `BigInt` a conta `hit*100` não estoura; o que importa é a **entrada**: `Number("9007199254740993")` é `9007199254740992` (perdeu 1) e `Number('9'.repeat(400))` é `Infinity`. Regra proposta (D3): antes de comparar, exigir `Number.isSafeInteger(hit) && Number.isSafeInteger(found)` para cada soma que entra no veredito (inclui a soma dos arquivos do escopo, `:225-229`, que pode passar do seguro mesmo com parcelas seguras, e `LF + notLoadedLines`); senão `Error` com texto fixo, **sem o valor do lcov** e sem conteúdo clínico (só nome da métrica e do escopo/arquivo, que são caminhos de código). O CLI (`check-coverage-floor.mjs:51-55` hoje não tem `try` em volta de `evaluateCoverage`) imprime `Piso de cobertura: <mensagem>` e sai com 1, em vez de pilha de erro.
- **Mensagem (`formatBelowFloor`).** Com o veredito exato, `formatBelowFloor(value, floor)` continua recebendo o `double`. Duas situações: (1) o `double` fica **estritamente abaixo** do piso (todo o caso real): nada muda, byte a byte (os literais da `REL-FIX-020`); (2) o `double` fica **igual ou acima** do piso mesmo com o exato abaixo (contagem de 1e13 em diante, achado 5): hoje cairia em `String(value)` e escreveria `93% abaixo do piso 93%` (achado 6). Para (2) a D4 propõe escrever o valor **exato truncado** a 16 casas (calculado em `BigInt`, o truncamento nunca passa do exato, logo é sempre < piso): para LF 2709939959648985, LH 2520244162473556, piso 93, sai `92.9999999999999981% abaixo do piso 93%` (medido em `lit.mjs`, o `double` é `93`). Para a medida exatamente no piso e para um `ulp` abaixo em contagens reais, a mensagem **não existe** (aprovado) ou é a de hoje.
  - Quando a medida é **exatamente o piso**: não há violação, logo não há mensagem (o caso 29/50 contra 58 hoje diz "57.99999999999999% abaixo do piso 58%"; depois da correção não diz nada).
  - Um **`ulp` abaixo** (o `double` logo abaixo de 58 é `57.99999999999999`; do 93 é `92.99999999999999`): isso só acontece com `hit/found` reais abaixo do piso por menos de 1e-14 (contagem de 1e14 em diante) e o veredito exato **reprova** corretamente, com `92.99999999999999%` na mensagem (estritamente menor, regra da D2 da `REL-FIX-020` intacta); nunca "esconde" a reprovação.

## Comportamento esperado

(Reescrito pelo `@po` conforme D1 a D4.)

1. O veredito de cada métrica com piso numérico (escopo `:256`, arquivo `:289`) é: se `found === 0`, como hoje (`null`: violação `n/a` no escopo, pulado no arquivo); senão **reprova se e só se** `hit * 100 < piso * found` em aritmética **exata** (`BigInt`), com o piso lido como o decimal de `String(floor)` (D2).
2. Antes da comparação exata, `hit` e `found` têm de ser inteiros seguros (`Number.isSafeInteger`); senão `evaluateCoverage` **lança** `Error` com texto fixo (D3).
3. Se a comparação exata reprova e o `double` da medida (`value`, o mesmo de hoje) **não** fica estritamente abaixo do piso (`!(value < floor)`), `evaluateCoverage` lança o **mesmo** `Error` (D4). Isso só acontece com contagens da ordem de 1e13 ou mais; assim a mensagem nunca diz "93% abaixo do piso 93%" e a reprovação nunca some (o CLI sai com código 1).
4. `percent`, `formatPercent`, `formatBelowFloor`, os campos `measured`, a tabela do resumo, o texto das frases de violação e o texto fixo do relatório **não mudam**. Toda mensagem de violação que existe depois da correção é byte a byte a de hoje.
5. `web/scripts/check-coverage-floor.mjs` **não muda**: o erro de recusa sai como exceção não tratada, com código 1 e sem gravar o resumo (medido no protótipo do `@po`; D3).
6. Piso e `historico` (`web/tests/coverage-floor.json`) **não são editados**.

## Critérios de Aceitação

(Reescritos pelo `@po`. Todos os literais abaixo foram **medidos** pelo `@po` no módulo desta árvore, "antes", e num protótipo descartável com as decisões D1 a D4, "depois"; ver "Validação do @po".)

Testes novos em `web/tests/unit/coverage-floor.test.ts`. Podem usar os auxiliares existentes (`config`, `record`, `withTree`, `evaluateScope` `:479`, `evaluateFile` `:490`) e auxiliares **novos**; os auxiliares existentes **não** são editados (a única edição de código de teste existente é a do AC12). `record` e `LineCounts` só aceitam números: os casos com contagem em texto (`'9007199254740993'`, 400 noves) escrevem o lcov à mão num auxiliar novo. "`violations` é X" quer dizer `assert.deepEqual` da lista inteira. "`evaluateScope(c, f)`" usa o escopo `src/lib/**` com um arquivo (`src/lib/a.ts`) e `config({ linhasEscopoInteiro: 0, branches: null, funcoes: null, ...f })`. O texto fixo da recusa (D3/D4) é **exatamente**:

`piso de cobertura: contagem do lcov grande demais para comparar com exatidão (<onde>: <métrica>)`, em que `<onde>` é o glob do escopo ou o caminho do arquivo e `<métrica>` é a chave do JSON (`linhasEscopoInteiro`, `linhas`, `branches`, `funcoes`). Nenhum número do lcov no texto.

1. **AC1 (escopo: medida exatamente no piso passa):** `evaluateScope` com linhas 29/50 contra 58, 57/100 contra 57, 58/100 contra 58 e 58/200 contra 29 (`LH/LF`, piso `linhasEscopoInteiro`): `ok === true` e `violations` é `[]`. **Falham antes** (`57.99999999999999%`, `56.99999999999999%`, `57.99999999999999%` e `28.999999999999996% abaixo do piso 29%`).
2. **AC2 (as outras métricas e o arquivo):** 29/50 contra 58 passa (`ok === true`, `[]`) em: escopo `branches` (`BRH 29 / BRF 50`, `LF = LH = 10`, piso `branches: 58`); escopo `funcoes` (`FNH 29 / FNF 50`, piso `funcoes: 58`); arquivo `src/lib/motor.ts` com piso próprio só em `linhas` (`LH 29 / LF 50`), só em `branches` e só em `funcoes` (as outras métricas do arquivo `null`; escopo com `linhasEscopoInteiro: 0`). **Falham antes** (cada um com `57.99999999999999% abaixo do piso 58%`).
3. **AC3 (um acerto abaixo segue reprovando, com a mensagem de hoje):** `evaluateScope`, linhas: 28/50 contra 58 → `['src/lib/**: linhasEscopoInteiro 56.00% abaixo do piso 58%']`; 56/100 contra 57 → `['src/lib/**: linhasEscopoInteiro 56.00% abaixo do piso 57%']`; 57/100 contra 58 → `['src/lib/**: linhasEscopoInteiro 57.00% abaixo do piso 58%']`; 57/200 contra 29 → `['src/lib/**: linhasEscopoInteiro 28.50% abaixo do piso 29%']`; 22/40 contra 57,5 → `['src/lib/**: linhasEscopoInteiro 55.00% abaixo do piso 57.5%']`. Passam antes e depois.
4. **AC4 (propriedade, pisos inteiros):** numa só árvore (auxiliar novo; `withTree` uma vez e `evaluateCoverage` em laço), para todo piso inteiro `P` de 0 a 100 e todo `found` de 1 a 400 com `P * found % 100 === 0`, com `hit = P * found / 100`: `ok === true` e `violations` `[]`; e, quando `hit >= 1`, com `hit - 1`: `ok === false`, exatamente 1 violação, e o número antes de `% abaixo` (lido com `Number`) é estritamente menor que `P`. O teste conta os pares e afirma **2480** no piso e **2080** um abaixo. **Falha antes**: 16 dos 2480 pares no piso reprovam (medido).
5. **AC5 (pisos decimais, lidos como escritos):** passam (`ok === true`, `[]`): 23/40 contra 57,5; 1/1000000 contra 0,0001; 7/10000000000 contra `7e-8`; 1/1000 contra 0,1; 333/1000 contra 33,3; 999/1000 contra 99,9. Reprova: 0/1000000 contra 0,0001 → `['src/lib/**: linhasEscopoInteiro 0.00% abaixo do piso 0.0001%']`. **Falham antes** os três primeiros (`57.49999999999999% abaixo do piso 57.5%`, `0.00% abaixo do piso 0.0001%`, `0.00% abaixo do piso 7e-8%`); os outros quatro passam antes e depois (prendem a leitura por `String(floor)`, D2).
6. **AC6 (`found = 0` inalterado):** `evaluateScope({ LF: 0, LH: 0 }, { linhasEscopoInteiro: 50 })` → `['src/lib/**: linhasEscopoInteiro n/a abaixo do piso 50%']`; com piso 0 → `['src/lib/**: linhasEscopoInteiro n/a abaixo do piso 0%']`; arquivo `src/lib/motor.ts` com `BRF: 0, BRH: 0` e piso próprio `branches: 50` (linhas e funções `null`) → `ok === true`, `[]`. Passam antes e depois; nenhuma exceção.
7. **AC7 (inteiro seguro):** (a) `LF = LH = 9007199254740991` contra 93 → `ok === true`, `[]`; (b) lcov com `LF:9007199254740993` e `LH:1`, piso de linhas 93 → `evaluateCoverage` lança `Error` com mensagem exatamente `piso de cobertura: contagem do lcov grande demais para comparar com exatidão (src/lib/**: linhasEscopoInteiro)`; (c) `LF:10` e `LH:` com 400 noves → mesmo `Error`; (d) dois arquivos do escopo (`src/lib/a.ts` e `src/lib/motor.ts`), cada um com `LF = LH = 5000000000000000`, piso 93 → mesmo `Error` (cada parcela é segura; a soma não); (e) piso só no arquivo `src/lib/motor.ts` (`linhas: 93`), escopo com as três métricas `null`, `LF:9007199254740993` e `LH:1` → `Error` com mensagem exatamente `piso de cobertura: contagem do lcov grande demais para comparar com exatidão (src/lib/motor.ts: linhas)`. Antes: (b) e (e) reprovam com `0.00%`, (c) e (d) passam (`ok true`). `assert.throws` com a mensagem inteira.
8. **AC8 (contagem grande dentro do seguro):** (a) `LF 1000000000000000`, `LH 929999999999999`, piso 93 → continua `['src/lib/**: linhasEscopoInteiro 92.9999999999999% abaixo do piso 93%']` (é o teste existente `REL-FIX-020 AC13`, `:665-668`, sem edição); (b) `LF 1000000000000000`, `LH 930000000000000`, piso 93 → `ok === true`, `[]` (antes: `92.999999999999% abaixo do piso 93%`); (c) `LF 9007199254740991`, `LH 8376695306909121`, piso 93 (exato abaixo do piso, `double` igual a 93) → lança o `Error` do AC7(b) (antes: `ok true`; uma comparação em `Number` também dá `ok true`, por isso este caso existe); (d) `LF 2709939959648985`, `LH 2520244162473556`, piso 93 → lança o mesmo `Error` (antes: `ok true`).
9. **AC9 (CLI, critério do plano):** na forma do teste de `:579-628` (escopo de um arquivo real `src/lib/aki-grading.ts`, `--config`, `--lcov` e `--summary` em pasta temporária), num teste novo com auxiliar próprio que recebe `LF` e `LH`: 29/50 contra 58 → status **0** e a saída contém `**Piso de cobertura: OK.**`; 57/100 contra 57 → status **0** e `OK`; 92996/100000 contra 93 → status **1** e a linha `- src/lib/aki-grading.ts: linhasEscopoInteiro 92.996% abaixo do piso 93%`. Antes: 1, 1 e 1 (medido).
10. **AC10 (TEST-RF20-01: branches e funções perto do piso, escopo e arquivo):** (a) escopo, `LF = LH = 10`, `BRF 100000`, `BRH 49996`, pisos `linhasEscopoInteiro: 93, branches: 50` → `violations` é `['src/lib/**: branches 49.996% abaixo do piso 50%']` e o relatório tem a linha `` | `src/lib/**` | 1/1 | 100.00% | 93% | 50.00% | 50% | n/a | só relatório | ``; (b) escopo, `LF = LH = 10`, `FNF 100000`, `FNH 93996`, pisos `linhasEscopoInteiro: 93, funcoes: 94` → `['src/lib/**: funcoes 93.996% abaixo do piso 94%']` e a linha `` | `src/lib/**` | 1/1 | 100.00% | 93% | n/a | só relatório | 94.00% | 94% | ``; (c) arquivo `src/lib/motor.ts` com piso próprio `{ linhas: null, branches: 50, funcoes: 100 }` (escopo com `linhasEscopoInteiro: 0`), `LF = LH = 10`, `BRF 100000`, `BRH 49996`, `FNF 100000`, `FNH 99996` → `['src/lib/motor.ts: branches 49.996% abaixo do piso 50%', 'src/lib/motor.ts: funcoes 99.996% abaixo do piso 100%']` e a linha `` | `src/lib/motor.ts` | 100.00% | só relatório | 50.00% | 50% | 100.00% | 100% | exigido | ``. Passam antes e depois. O piso de linhas 93 no escopo é de propósito: separa Q13 (piso de linhas na mensagem de outra métrica escreveria `50.00%`/`94.00%`).
11. **AC11 (TEST-RF20-02: piso com três ou mais casas):** `evaluateScope({ LF: 100000, LH: 92996 }, { linhasEscopoInteiro: 92.9961 })` → `['src/lib/**: linhasEscopoInteiro 92.996% abaixo do piso 92.9961%']`; `evaluateScope({ LF: 10000000, LH: 9299551 }, { linhasEscopoInteiro: 92.996 })` → `['src/lib/**: linhasEscopoInteiro 92.9955% abaixo do piso 92.996%']`. Passam antes e depois.
12. **AC12 (o teste existente que prende o defeito):** dos 30 testes atuais de `coverage-floor.test.ts`, 29 passam sem edição (medido no protótipo do `@po`). No teste `REL-FIX-020 AC13: limite de 12 casas e número exato depois dele` (`:660-674`), as linhas `:669-673` são substituídas exatamente por:

    ```ts
      // 29/50 é 58% exatos; (29/50)*100 é 57.99999999999999 no double, mas o veredito
      // é exato desde a REL-FIX-024 (B-61): medida exatamente no piso passa.
      const artefact = evaluateScope({ LF: 50, LH: 29 }, { linhasEscopoInteiro: 58 }).result
      assert.equal(artefact.ok, true)
      assert.deepEqual(artefact.violations, [])
    ```

    `:661-668` e o teste de `:679-684` ficam intactos. Nas linhas já existentes do arquivo, `git diff` mostra **só** estas 4 linhas trocadas (`:669`, `:670`, `:672`, `:673`; a `:671` fica igual); tudo o mais é acréscimo. Nenhum teste removido, pulado (`skip`/`todo`) ou afrouxado. Medido no protótipo: 30/30 passam com a correção e esta edição.
13. **AC13 (gates e resumo):** da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes; `npm test` imprime "Piso de cobertura: OK."; `coverage/coverage-summary.md` gerado é **idêntico byte a byte** ao gerado na base `1c67568` (referência do `@sm`: `sha256` `5306bdf719aa498177c862e8cd32b84d576670023fe0a44c524bfa684fa5b08f`; o `@dev` registra o seu par de `sha256`).
14. **AC14 (escopo do diff):** `git diff --name-only main...` lista só `web/scripts/lib/coverage-floor.mjs`, `web/tests/unit/coverage-floor.test.ts` e esta story (e o gate do `@qa`); **não** aparecem `web/scripts/check-coverage-floor.mjs`, `web/tests/coverage-floor.json`, `web/scripts/run-unit-tests.mjs`, `.github/**`, `web/src/**`, `supabase/**`, `.aiox-core/**`.
15. **AC15 (rastreabilidade):** depois do merge, a linha B-61 do plano passa a "Concluída" com o critério corrigido (ver "Texto proposto para o plano"), e o gate desta story registra `INFO-RF20-05`, `INFO-RF20-02`, `TEST-RF20-01` e `TEST-RF20-02` como fechados (orquestrador/`@devops`).

## Mutações que `@dev` e `@qa` devem matar

(Lista do `@po`, reduzida às que testam as decisões tomadas. "Medida" = o `@po` rodou a mutação no protótipo contra os casos dos ACs acima e ela muda o resultado de ao menos um caso; as outras o `@dev` mede.)

| # | Mutação | Caso que deve cair | Medida pelo `@po` |
|---|---|---|---|
| M1 | `<` por `<=` na comparação exata | AC1, AC4 | sim |
| M2 | Lados invertidos (`num * found < hit * 100 * den`) | AC1, AC3 | não |
| M3 | Sem o `100` (`hit * den < num * found`) | AC1, AC3 | sim |
| M4a / M4b | Voltar a `value < floor` só no escopo (`:256`) / só no arquivo (`:289`) | AC1 / AC2 | não |
| M5 | Comparar a medida arredondada (`Number(value.toFixed(2))`) | AC3 (`REL-FIX-020 AC1`, 92,996) | não |
| M6 | Tolerância (`value < floor - 1e-9`) no lugar do exato | `REL-FIX-020 AC13` `:661-668`, AC8(a) | não |
| M7a / M7b | Piso por `Math.trunc(floor)` / `Math.round(floor)` | `REL-FIX-020 AC4` (92,5) / AC5 (57,5) | não |
| M8 | Piso pelo valor binário exato do `double` (em vez de `String(floor)`) | AC5 (1/1000 contra 0,1) | sim |
| M9 | Ignorar o expoente de `String(floor)` (`7e-8` vira 7) ou não aceitar a notação | AC5 (`7e-8`) | não |
| M10 | Número fixo de casas do piso (2) | AC5 (0,0001), AC11 | não |
| M11 | `Number` no lugar de `BigInt` na comparação | AC8(c) | sim |
| M12a / M12b | Sem a checagem de `hit` / sem a de `found` | AC7(c) / AC7(b) e AC7(e) | sim |
| M13 | `isSafeInteger` por `isInteger` | AC7(b), AC7(d) | sim |
| M14 | Sem a recusa quando o exato reprova e o `double` não fica abaixo (D4) | AC8(c), AC8(d) (sairia `93% abaixo do piso 93%`) | sim |
| M15 | Valor da contagem no texto da recusa | AC7 (mensagem inteira) | não |
| M16 | `found = 0` vira 100% ou lança | AC6 | não |
| M17 | Contagens de outra métrica (`BRH` com `LF`, `FNH` com `BRF`) | AC2, AC10 | não |
| M18 | Recusa ou comparação aplicadas a métrica de piso `null` | `REL-FIX-020` e AC3 existentes com `null` (`:115-128`) | não |

Equivalentes aceitos de antemão: `100n` por `BigInt(100)`; `String(floor)` por `` `${floor}` ``.

## Tarefas

- [x] 1. `@po` valida a story e decide D1 a D7 (2026-12-07; GO 8/10).
- [x] 2. `@dev`: **TDD, teste vermelho primeiro.** Escrever os testes novos (AC1 a AC11) e a edição do AC12 em `web/tests/unit/coverage-floor.test.ts`; rodar e registrar o vermelho esperado: falham AC1, AC2, AC4, AC5 (três casos), AC7 (b a e), AC8 (b a d), AC9 (dois casos) e o teste editado do AC12; passam AC3, AC6, AC10 e AC11. A edição do AC12 vai num commit à parte, com mensagem que diz que o trecho prendia o defeito.
- [x] 3. `@dev`: em `web/scripts/lib/coverage-floor.mjs`, uma função **não exportada** que recebe `hit`, `found`, o piso, a medida `double` e o rótulo (`<onde>: <métrica>`) e devolve se reprova, aplicando nesta ordem: inteiro seguro (D3), leitura do piso por `String(floor)` (D2), comparação em `BigInt` (D1), recusa da D4. Usar nas duas comparações (`:256`, depois do teste de `null`; `:289`, depois do `continue` de `null`). Não mexer em `percent`, `formatPercent`, `formatBelowFloor`, `measured`, tabela, `parseLcov` nem `validateCoverageFloorConfig`. Rodar os testes até o verde.
- [x] 4. `@dev`: rodar as mutações M1 a M18 (temporárias, revertidas, `git status --porcelain` limpo depois de cada uma) e registrar quais caíram e em qual teste.
- [x] 5. `@dev`: da raiz, `npm run lint`, `npm run typecheck`, `npm test`; comparar o `coverage-summary.md` com o da base (AC13); conferir `git diff --name-only` (AC14).
- [x] 6. `@dev`: Dev Agent Record, File List e Change Log da story.
- [ ] 7. `@qa`: gate; refazer o vermelho; mutações próprias; CLI real nos casos do AC9. A varredura de 1.240.000 pares (pisos inteiros, `found` até 200.000) é opcional do `@qa`, não critério.
- [ ] 8. Orquestrador/`@devops`: depois do merge, linha B-61 do plano e fechamento dos achados no gate (AC15).

## Riscos

1. **Mudar o veredito dos pisos em uso:** nenhum par dos pisos em uso (84, 90, 91, 92, 93, 94, 95, 100) é afetado no domínio de `found` ≤ 200.000 (varredura 3) e nenhuma medida atual está no piso; AC13 (resumo idêntico) prende por execução, não só por argumento.
2. **Contrato antigo preso por teste (`:669-673`):** o teste da `REL-FIX-020` afirma `ok === false` para 29/50 contra 58. A mudança é intencional e está declarada (AC12, D6); o risco é alguém ler a edição como "relaxar o teste". O texto do commit e do Dev Agent Record deve dizer que o teste prendia o defeito.
3. **Piso decimal interpretado diferente do que o `@qa` quis:** D2 fixa "como escrito"; se o arquivo de pisos algum dia levar mais de 15 a 17 algarismos significativos, `String(floor)` já é o `double` arredondado. Hoje todos os pisos são inteiros.
4. **Recusa de contagem enorme quebra um CI que antes passava:** só com lcov de mais de 9e15 linhas ou lixo (hoje passaria por `NaN`). Aceitável; D3.
5. ~~Mensagem da D4 mais longa (até 19 algarismos)~~ (`@po`: sem efeito; a D4 decidida não muda mensagem, recusa com erro). **Novo (`@po`):** a recusa da D3/D4 sai do CLI como exceção não tratada (pilha no `stderr`, código 1, resumo não gravado). Só com lcov de 1e13 linhas ou lixo; aceito (Pendência PEND-RF24-01).
6. **Desempenho:** `BigInt` em 3 a 36 comparações por execução; irrelevante. A propriedade do AC4 no unitário (4.560 avaliações) rodou em 0,18 s no protótipo do `@sm`.
7. **Conflito com outras stories:** nenhuma das stories `REL-FIX-021` a `REL-FIX-023` visíveis nos outros worktrees cita `coverage-floor.mjs` (conferido só por nome de arquivo na lista; o conteúdo delas não foi lido).

## Fora de escopo

- A tabela do resumo, `formatPercent`, `formatBelowFloor`, o texto das frases de violação (nenhum número de mensagem muda; D4 do `@po`), `coverage-summary.md` quando passa.
- `web/scripts/check-coverage-floor.mjs` (sem `try/catch` novo; D3 do `@po`; PEND-RF24-01).
- Pisos decimais por propriedade (varreduras de 1 e 2 casas), sorteio de contagens grandes no unitário, comparação offline módulo antigo × novo sobre o `lcov` real e mensagem exata a 16 casas: cortados pelo `@po` (D2, D4, D7).
- `parseLcov` (`:126-156`), `mergeRepeatedRecords`, `validateCoverageFloorConfig` (o limite de casas do piso **não** é imposto; D2 só define como ler), `checkCoverageFloorHistory`.
- Validar `LH ≤ LF` ou `BRH ≤ BRF` (hoje `LH > LF` dá mais de 100% e passa; não conferido se o Node pode emitir isso; fica como observação).
- `web/tests/coverage-floor.json` (pisos e `historico`), `.github/workflows/ci.yml`, `web/scripts/run-unit-tests.mjs`, `web/src/**`.
- Subir pisos, rever a regra `max(provisório, floor(medido) − 1)` do `@qa`, mudar a medida de `src/**`.
- Reescrever a `REL-FIX-020` ou o gate dela (histórico).

## Não conferido

- `npm run lint` e `npm run typecheck` desta árvore (não rodados; a story não altera código).
- CI real do PR; CodeRabbit (só no WSL do dono).
- Se algum lcov real do Node 22 pode emitir `LH > LF`, e como o gate se comporta nesse caso (fora de escopo).
- A varredura de `found` entre 1e9 e 1e13 foi por sorteio (300.000 por faixa), não exaustiva; o limite exato abaixo do qual o `double` nunca erra para cima **não foi provado** (não precisa: a correção é exata, não depende dele).
- Varredura decimal só até `found` 20.000 e só 1 e 2 casas; três ou mais casas só por exemplos.
- Se o protótipo (`sm-b61/proto/`, uma cópia descartável do módulo com a conversão e o `BigInt`) reproduz o comportamento final do `@dev`: serve como prova de viabilidade, não como código a copiar.
- Conteúdo das stories `REL-FIX-021` a `REL-FIX-023` e conflitos de merge com elas.
- ~~Se a D4 (16 casas truncadas) é o formato que o `@po` quer~~ (`@po`: decidido; D4 recusa com erro, nenhuma mensagem muda).

## Invariantes respeitados

Conferidos contra `.claude/CLAUDE.md`: (1) **migrations append-only**: nenhuma migration tocada; (2) **tenancy**: sem dado clínico, sem rota, sem banco; (3) **service role**: não usada; (4) **cron**: não tocado; (5) **calculadoras**: não tocadas; (6) **produção**: sem runbook nem produção envolvidos; o gate é de CI local; (7) **sem PII**: as mensagens levam só caminho de código, nome de métrica e percentual (já publicados pelo CI); o erro de recusa (D3) tem texto fixo e **não** repete o valor do lcov nem conteúdo. Constituição: Art. III (story antes do código), Art. IV (cada afirmação acima traz arquivo:linha ou execução; o que não foi conferido está em "Não conferido"), Art. V (lint, typecheck e test no AC15).

## Divergências entre a linha B-61 e o código desta árvore

1. **"testes atuais de `coverage-floor.test.ts` sem edição"** (critério do plano): **não é verdade para 1 dos 30 testes**: `REL-FIX-020 AC13: limite de 12 casas...` (`:660-674`, trecho `:669-673`) prende `ok === false` e a mensagem `57.99999999999999%` para 29/50 contra 58; com a correção ele falha (medido no protótipo: 29 passam, 1 falha). Edição necessária e mínima (AC12, D6).
2. **"sem mudar a mensagem"**: vale para todo caso com `found` real, mas **não** para contagem ≥ ~1e13 em que o `double` iguala ou passa o piso e o exato fica abaixo: a mensagem de hoje reescreveria "93% abaixo do piso 93%" (medido). Exige a regra da D4.
3. **O plano só trata pisos inteiros** ("só os pisos 29, 57 e 58 ... 8.000 pares" é **exato**, reproduzido: 2.000, 2.000 e 4.000): pisos **decimais** que o arquivo aceita (`isThreshold`, `:26-28`) também são afetados (1 casa: 119 pisos, 7.200 pares até `found` 20.000; 2 casas: 1.264 pisos, 15.862 pares; 23/40 contra 57,5; 7/1e10 contra `7e-8`).
4. **O defeito tem o lado oposto** (aprova abaixo do piso com `found` ≥ ~1e13), que o plano não cita; o plano cita `INFO-RF20-02` (`Infinity`/`NaN` com mais de 1e308, aprova): reproduzido (LF 400 noves → código 0). A recusa por inteiro seguro cobre os dois.
5. Números de linha do plano (`:181-183`, `:256`, `:289`) **conferidos e corretos** na árvore `1c67568`. O pedido do orquestrador citava `web/coverage-floor.json`; o arquivo é `web/tests/coverage-floor.json`.
6. O critério do plano cita "57/100 contra 57" e "29/50 contra 58": ambos reproduzidos pelo módulo real e pelo CLI (código 1 hoje). "92996/100000 contra 93 segue reprovando": confirmado (`92.996%`).

## Decisões abertas para o @po

(Propostas do `@sm` no rascunho 0.1; os números de AC citados aqui são os do rascunho. Decisões finais em "Decisões do @po".)

- **D1 — Técnica da comparação.** Proposta: **A** (`BigInt`, exata). Motivo: única que cobre piso decimal e contagem até o inteiro seguro sem estouro (`hit*100` em `Number` estoura acima de 90.071.992.547.409). Alternativa B (inteiros em `Number`, o texto do plano): menos código, mas errada para piso decimal e exige limite de contagem menor. C, D e E: rejeitadas (ver tabela).
- **D2 — Como ler um piso decimal.** Proposta: **o decimal mais curto que reproduz o `double`** (`String(floor)`, aceita `57.5`, `7e-8`, `1e-7`), isto é, o que o `@qa` escreveu. Motivo: o valor binário exato reintroduz o defeito (1/1000 contra 0,1 reprovaria). Alternativa: limitar o piso a N casas em `validateCoverageFloorConfig` (mudança de contrato do arquivo, fora do escopo).
- **D3 — Contagem fora do inteiro seguro.** Proposta: **checar em `evaluateCoverage` (cada soma que entra no veredito e `LF + notLoadedLines`), lançar `Error` de texto fixo sem o valor, e o CLI (`check-coverage-floor.mjs`) captura, imprime `Piso de cobertura: <texto>` e sai 1.** Motivo: cobre o caso das parcelas seguras com soma insegura, e dá saída legível. Alternativa: recusar só em `parseLcov` (mais cedo, mas perde a soma e a mensagem sai de outra camada).
- **D4 — Mensagem quando o `double` é igual ou maior que o piso e o exato está abaixo.** Proposta: **ramo novo: o valor exato truncado a 16 casas calculado em `BigInt`** (`92.9999999999999981%`), só quando o texto de hoje não ficaria estritamente menor que o piso; todos os literais da `REL-FIX-020` ficam como estão. Motivo: o plano pede "sem mudar a mensagem" e também não pode esconder reprovação real nem escrever "93% abaixo do piso 93%". Alternativas: (i) não tratar (aceitar a frase confusa nesse caso extremo que nenhum lcov real produz; menor mudança, mas reabre o problema da `REL-FIX-020` e o AC9 não passa); (ii) texto fixo `menos de 93%` nesse caso.
- **D5 — Pendências low juntas.** Proposta: **incluir TEST-RF20-01 e TEST-RF20-02 aqui, só testes** (AC13 e AC14), como o plano manda. Motivo: mesmo arquivo e mesma família; mata Q03, Q04, Q07, Q08, Q09, Q13, Q14 e Q17 do gate. Alternativa: story separada se a estimativa pesar.
- **D6 — Edição do teste `:669-673`.** Proposta: **aprovar a edição e corrigir o texto do plano** ("testes atuais sem edição" passa a "29 dos 30 testes atuais sem edição; o trecho do 29/50 contra 58 do `REL-FIX-020 AC13` muda de `ok false` para `ok true`"). Motivo: o trecho prende o defeito e o plano não previu; deixar como está impede o verde. Alternativa: apagar o trecho em vez de inverter (perde a prova de que 29/50 passa; o AC1 já prende, então é aceitável).
- **D7 — Estimativa e prioridade.** Proposta: **0,4 a 0,5 dia** (o plano: 0,25 dia), mantida a baixa prioridade. Motivo: D3 (CLI), D4 e as propriedades do AC4, AC5 e AC9 somam ao 0,25 do texto original do plano. Alternativa: manter 0,25 dia e cortar D4 (i) e o tratamento do CLI, deixando só o veredito e a recusa por erro.

## Validação do @po (Pax, 2026-12-07)

**Veredito: GO, 8/10.** Status Draft → Ready. Decisões em "Decisões do @po"; ACs, mutações, tarefas e File List já refletem as decisões, com todos os literais medidos.

### Checklist de 10 pontos (`validate-next-story`)

| # | Ponto | Nota | Observação |
|---|---|---|---|
| 1 | Título e objetivo claros | 1 | Um defeito, uma regra: medida igual ao piso passa, um acerto abaixo reprova |
| 2 | Descrição completa (problema, estado atual) | 0,5 | Reprodução sólida e conferida. Meio ponto a menos: os números de linha de `check-coverage-floor.mjs` estavam errados (`:51-55` e `:73`; o certo é `:55-59` e `:70`), e a tarefa 4 do rascunho mandava o `@dev` mexer nesse trecho |
| 3 | Critérios de aceite testáveis | 0,5 | Meio ponto a menos: AC8 e AC9 do rascunho mandavam conferir o número da mensagem "pelo parse do texto", mas o literal recomendado na D4 (`92.9999999999999981%`) vira `93` em `Number` (medido): o teste prescrito falharia com o próprio formato recomendado. AC2 e AC13 deixavam literais "a medir". Reescritos e medidos |
| 4 | Escopo dentro e fora definido | 0,5 | Bem delimitado, mas inflado para um item de baixa prioridade (CLI, mensagem a 16 casas, varreduras decimais e sorteio no unitário, comparação offline módulo antigo × novo). Cortado (D3, D4, D7) |
| 5 | Dependências mapeadas | 1 | `REL-FIX-020` no `main`; nenhuma outra story toca o módulo (pelo nome; conteúdo de 021 a 023 não lido, como a story declara) |
| 6 | Estimativa compatível | 0,5 | O rascunho pedia 0,4 a 0,5 dia contra 0,25 do plano; com os cortes, 0,25 dia cabe |
| 7 | Valor claro | 1 | Tira uma falha de CI espúria e fecha o lado contrário (contagem gigante aprovada) |
| 8 | Riscos documentados | 1 | Inclui o lado contrário do defeito e a frase "93% abaixo do piso 93%" depois de uma correção ingênua, ambos reproduzidos |
| 9 | Critério de pronto | 1 | AC13 (gates e resumo idêntico), AC14 (diff), mutações M1 a M18 |
| 10 | Alinhamento com plano, achados e código | 1 | Critério do plano coberto por AC1, AC3 e AC9; a única divergência real ("testes atuais sem edição") está declarada e resolvida (AC12, D6) |

Total 8.

### O que o `@po` conferiu (worktree `local/b61`, `main` em `1c67568`, Node 22.23.5)

Evidências fora do repositório em `/tmp/claude-0/s/414586641564/scratchpad/po-b61/` (`today.mjs`, `today-lib.mjs`, `extra.mjs`, `bigsweep.mjs`, `m11.mjs`, `proto/`, `mut/` e as saídas `*.out`). Lcov e árvores sintéticos, sem PII.

- **Por leitura, `web/scripts/lib/coverage-floor.mjs`:** `percent` em `:181-183`; `formatPercent` `:185-187`; `formatBelowFloor` `:194-201`; somas do escopo `:225-229`; `measured` `:230-236`; veredito do escopo `:256` (mensagem `:257`); arquivo `:271-291`, `null` pulado em `:288`, veredito `:289`; total `:305`; `parseLcov` com `Number(match[2])` em `:146`; `isThreshold` `:26-28`. **Todos batem com a story e com a linha B-61.**
- **`web/scripts/check-coverage-floor.mjs`:** `evaluateCoverage` em `:55-59` (fora de `try`), `process.exit(main())` em `:70`, mensagens de erro em `:38` e `:44`. **Não batem** com o rascunho (`:51-55`, `:73`, `:39`/`:46`); corrigido no texto.
- **`web/tests/unit/coverage-floor.test.ts`:** 684 linhas, 30 testes; `evaluateScope` `:479`, `evaluateFile` `:490`, CLI `:579-628`, teste `REL-FIX-020 AC13` em `:660-674` com o trecho que prende o defeito em `:669-673` (`assert.equal(artefact.ok, false)` e a mensagem `57.99999999999999%`), teste de `:679-684`. Batem.
- **`web/tests/coverage-floor.json`:** escopos `src/lib/**` 93/92/92 e `src/app/api/**` 91/84/94; 11 arquivos com piso próprio, todos 95/90/100. Todos inteiros, de 84 a 100. Bate.
- **Gate da `REL-FIX-020`:** `TEST-RF20-01` em `:211`, `TEST-RF20-02` em `:226`, `INFO-RF20-02` em `:248-258`, `INFO-RF20-05` em `:293-305`; Q03, Q04, Q07, Q08, Q09, Q13, Q14 e Q17 vivas com os motivos citados. Bate.
- **Por execução, módulo real (`today.out`):** 29/50 contra 58 → `ok false`, `57.99999999999999% abaixo do piso 58%`; 57/100 contra 57, 58/100 contra 58, 58/200 contra 29 e 23/40 contra 57,5 reprovam com os números da tabela 1 da story; 92996/100000 contra 93 → `92.996%`; 93/100, 1/1000 contra 0,1, 333/1000 contra 33,3 e 999/1000 contra 99,9 passam; `LF = LH = 9007199254740993` e 400 noves passam (`ok true`); `LF 2709939959648985`, `LH 2520244162473556` contra 93 passa (exato abaixo do piso). Propriedade com `found` de 1 a 400: 2480 pares no piso, **16** reprovados; 2080 um abaixo, 0 aprovados. **Bate com a story.**
- **CLI real:** 29/50 contra 58 → código 1; 57/100 contra 57 → 1; 92996/100000 contra 93 → 1 com a linha esperada; `LF = LH = 9007199254740993` → 0. Bate.
- **Protótipo das decisões** (`proto/`, cópia descartável de `web/scripts`, `web/src`, do JSON e do arquivo de teste; +25 −2 no módulo): os 30 testes atuais dão 29 passando e 1 falhando (o de `:660`, no `:672`); com a troca do AC12 (4 linhas), **30/30**. Todos os literais dos AC1 a AC11 conferem depois e, onde o AC diz, diferem antes. CLI: 29/50 e 57/100 → 0; 92996/100000 → 1 com a mesma linha; `9007199254740993` → 1, sem resumo gravado, pilha no `stderr`.
- **Sorteio com semente fixa** (`bigsweep.out`, 20.000 pares com `found` de 1e9 a 9e15, perto do piso, pisos 29, 57, 58, 90, 93, 100 e 92,5; oráculo `BigInt`): hoje, **231** vereditos errados; no protótipo, **0** vereditos errados, 181 recusas (todas em pares que o exato reprova, nenhuma em par que passa) e **nenhuma** mensagem com número igual ou acima do piso (comparação decimal exata).
- **Mutações no protótipo** (`mut/`, contra os casos dos ACs): M1, M3, M8, M11, M12a, M12b, M13 e M14 mudam ao menos um resultado. M11 (`Number` em vez de `BigInt`) **sobrevivia** ao conjunto do rascunho; o caso AC8(c) foi achado para matá-la (`m11.out`). M12a/M12b sobreviviam aos casos do rascunho (lá `LF` e `LH` eram ambos enormes); AC7(b), (c) e (e) as separam.
- **Afirmação do rascunho que não se sustenta:** `Number("92.9999999999999981") === 93` (medido). O AC8/AC9 do rascunho ("parse do texto", número < 93) falharia com o formato da própria D4 recomendada.

### Não conferido pelo `@po`

- `npm test`, `npm run lint` e `npm run typecheck` desta árvore (não rodados; o `sha256` do resumo é a medida do `@sm`, não refeita). Ficam com o `@dev` (AC13).
- A varredura de 1.240.000 pares com `found` até 200.000 não foi refeita (só `found` até 400, que bate com o protótipo do `@sm`); as varreduras de pisos decimais do `@sm` não foram refeitas.
- Mutações M2, M4 a M7, M9, M10, M15 a M18 não rodadas.
- CI real, CodeRabbit (WSL do dono) e o conteúdo das stories `REL-FIX-021` a `023`.

## Decisões do @po (2026-12-07)

Critério do dono para o tamanho: item de baixa prioridade, 0,25 dia. Fica tudo o que é preciso para o veredito ser **exato** e para não deixar armadilha; sai o resto.

- **D1 — Técnica: A (`BigInt`).** Reprova se e só se `BigInt(hit) * 100n * den < num * BigInt(found)`. Motivo: é a única opção exata para os pisos que o arquivo aceita (decimais) e para toda contagem segura; o rascunho tinha razão. A forma do plano em `Number` (B) é errada para piso não inteiro e também erra com contagem grande (medido: com `LF 9007199254740991`, `LH 8376695306909121`, piso 93, `Number` diz "não está abaixo" e o exato diz "está"; AC8(c)). C, D e E rejeitadas pelos motivos da tabela de opções.
- **D2 — Piso lido como escrito: `String(floor)`, aceitando a notação `e-` (`7e-8`).** Motivo: o valor binário exato reabre o defeito (1/1000 contra 0,1 reprovaria; M8, medido). Recusar a notação científica seria mudar o contrato do arquivo; aceitar custa um grupo na expressão. **Cortado:** as propriedades de pisos de 1 e 2 casas do rascunho (AC5 antigo). Ficam 7 casos literais (AC5) e os de 3 e 4 casas do AC11. Motivo: a leitura do piso é uma função pequena e os literais já separam as mutações M7 a M10; varrer 2.000 `found` × 1.000 pisos no `npm test` é custo sem prova nova. Não vira pendência.
- **D3 — Contagem fora do inteiro seguro: recusar na própria comparação, com `Error` de texto fixo; CLI sem mudança.** A checagem `Number.isSafeInteger(hit) && Number.isSafeInteger(found)` fica dentro da função do veredito, então cobre sozinha a soma dos arquivos do escopo e `LF + notLoadedLines` (qualquer soma acima de 2^53 deixa de ser inteiro seguro) e só vale para métricas com piso numérico. Texto: `piso de cobertura: contagem do lcov grande demais para comparar com exatidão (<onde>: <métrica>)`, sem número do lcov (invariante 7). **Cortado:** o `try/catch` em `check-coverage-floor.mjs`. Motivo: sem ele o CLI já sai com código 1 e não grava o resumo (medido); a única diferença é a pilha no `stderr`, num caso que nenhum lcov real produz (mais de 9 quatrilhões de linhas, ou lixo). Registrado como PEND-RF24-01 (abaixo); sem linha no plano.
- **D4 — Quando o exato reprova e o `double` não fica abaixo do piso: recusar com o mesmo `Error` da D3; nenhuma mensagem muda.** Motivo: é a menor regra que cumpre as três exigências ao mesmo tempo: a mensagem nunca escreve "93% abaixo do piso 93%" (o caso vira erro), a reprovação nunca some (código 1) e `formatBelowFloor` fica intocada, com todos os literais da `REL-FIX-020` iguais. Só acontece com contagens a partir de cerca de 1e13 (sorteio: 181 em 20.000 pares de 1e9 a 9e15; nenhum com contagem real). **Cortado:** a mensagem exata truncada a 16 casas em `BigInt` (proposta do `@sm`). Motivo: mais código, mais literais, e o teste prescrito para ela não funcionava (`Number("92.9999999999999981")` é `93`). Não vira pendência: com a recusa, não há caso sem tratamento.
- **D5 — TEST-RF20-01 e TEST-RF20-02 entram, só com testes (AC10 e AC11).** Motivo: o plano os põe na B-61, o arquivo é o mesmo, são 5 casos com literais já medidos e matam Q03, Q04, Q07, Q08, Q09, Q13, Q14 e Q17 do gate da `REL-FIX-020`. Ajuste do `@po`: o escopo do AC10 usa piso de linhas 93 (não 0), senão Q13 não morre (com piso 0 a mutante escreve o mesmo `49.996%`). Não mudam código.
- **D6 — Edição do teste `:669-673` aprovada, no ponto exato e com o texto escrito no AC12.** Troca de 4 linhas (2 de comentário, 2 de asserção), de "reprova com `57.99999999999999%`" para "passa, sem violação". Inverter (e não apagar) mantém a prova de que 29/50 contra 58 passa dentro do teste que documentava o artefato. Nada mais do arquivo é editado; o plano precisa do critério corrigido (ver "Texto proposto para o plano").
- **D7 — Estimativa: 0,25 dia, baixa prioridade.** Com os cortes (sem CLI, sem formatação nova, sem varreduras no unitário, sem comparação offline), o trabalho é uma função de cerca de 25 linhas (o protótipo deu +25 −2) e uns 15 casos de teste com literais prontos.

**Cortes que não viram pendência** (registrados aqui e em "Fora de escopo"): AC9 antigo (sorteio de 20.000 pares no unitário), AC11(b) antigo (comparação offline módulo antigo × novo; o resumo idêntico do AC13 já cobre), CLI de `found = 0`, de 93/100 e de contagem enorme no AC10 antigo (já cobertos por teste existente ou pelo AC7), mutações M13, M19 a M27 do rascunho (testavam a formatação e o CLI cortados, ou o próprio teste).

[AUTO-DECISION] Mensagem do erro de recusa → texto fixo com `<onde>: <métrica>` (reason: diz ao `@qa` qual escopo e métrica olhar sem expor número do lcov).
[AUTO-DECISION] Perguntas ao dono → nenhuma (reason: nada aqui muda o que o CI aprova com os pisos e medidas de hoje; é correção técnica de baixa prioridade).

## Pendências registradas

| Id | Severidade | O quê | Onde fica |
|---|---|---|---|
| PEND-RF24-01 | info | A recusa da D3/D4 sai do CLI como exceção não tratada (pilha no `stderr`, código 1, resumo não gravado), e não como `Piso de cobertura: <texto>` igual aos outros erros de `check-coverage-floor.mjs:38` e `:44`. Só com lcov acima de ~1e13 linhas ou lixo | Esta story; sem linha no plano (cosmético, caso inalcançável com lcov real). Se algum dia aparecer, é um `try/catch` de 4 linhas |
| PEND-RF24-02 | info | Métrica com piso `null` e contagem absurda (`Infinity`) segue sem checagem e a tabela mostraria `NaN%`; `LH > LF` segue passando acima de 100% (já fora de escopo no rascunho) | Esta story; sem linha no plano (só relatório; nenhum lcov real) |

## Texto proposto para o plano

**Nenhuma linha nova (B-69 não é necessária):** os cortes ou deixam de ser necessários com a D4 decidida, ou ficam como pendência `info` desta story.

**Critério de aceite da B-61 corrigido** (última coluna da linha `docs/plano-conclusao-2026-12.md:121`; o resto da linha fica):

`Teste que falha antes e passa depois: 29/50 contra piso 58 e 57/100 contra 57 passam pelo veredito e pelo CLI (código 0); 92996/100000 contra 93 segue reprovando; testes atuais de coverage-floor.test.ts sem edição, exceto o trecho do 29/50 contra 58 em "REL-FIX-020 AC13" (:669-673), que prendia o defeito e passa a afirmar ok true e nenhuma violação; contagem fora do inteiro seguro recusada com erro; lint, typecheck e test verdes`

**Estado "Concluída" (para depois do merge; campos entre `<>` do orquestrador/`@devops`):**

`| B-61 | **Concluída em <data>** (story REL-FIX-024 Done, GO 8/10 do @po; gate do @qa <veredito>: <n> mutações mortas; mesclada pelo PR #<n>, <sha>; npm test <total>). O veredito do piso de cobertura (web/scripts/lib/coverage-floor.mjs, :256 escopo e :289 arquivo) passa a ser exato: hit*100 < piso*found em BigInt, com o piso lido como escrito (String(floor), inclusive 57.5 e 7e-8); medida exatamente no piso passa (29/50 contra 58, 57/100 contra 57). Contagem fora do inteiro seguro, ou tão grande que o double não acompanha o exato, é recusada com erro de texto fixo (código 1). Mensagens, tabela, check-coverage-floor.mjs e web/tests/coverage-floor.json não mudaram; uma edição de 4 linhas no teste REL-FIX-020 AC13, que prendia o defeito. Fecha INFO-RF20-05, INFO-RF20-02, TEST-RF20-01 e TEST-RF20-02 do gate da REL-FIX-020. | @sm @po @dev @qa | B-48 | 0,25 d | <critério corrigido acima, atendido> |`

## Registro do @sm

- `[AUTO-DECISION]` Id `REL-FIX-024` e slug → indicados pelo orquestrador e padrão das stories recentes (reason: `ls docs/stories`; `REL-FIX-021` a `023` em outros worktrees).
- `[AUTO-DECISION]` Recomendar `BigInt` (A) com piso lido por `String(floor)` → exata para pisos decimais, que o arquivo aceita (reason: varredura 4 e o protótipo 7; piso decimal em `Number` reabre o defeito).
- `[AUTO-DECISION]` Trazer o lado contrário do defeito (contagem ≥ ~1e13 aprova abaixo do piso) e a mensagem da D4 para dentro do escopo → sem isso a correção faria a mensagem dizer "93% abaixo do piso 93%" (reason: reprodução 5 e 6).
- `[AUTO-DECISION]` Marcar como divergência o "testes atuais sem edição" do plano → um teste prende o defeito (reason: protótipo, 29 de 30 passam; `coverage-floor.test.ts:669-673`).
- `[AUTO-DECISION]` Unitário com `found` ≤ 400 e varredura de 200.000 offline no `@qa` → tempo do `npm test` (reason: 4.560 avaliações em 0,18 s).
- Reprodução, protótipo e saídas em `/tmp/claude-0/s/414586641564/scratchpad/sm-b61/` (nenhum arquivo de `web/` tocado; o `npm test` desta árvore gerou só `web/coverage/`, ignorado pelo git).

## File List

| Arquivo | Mudança prevista |
|---|---|
| `docs/stories/REL-FIX-024.veredito-do-piso-de-cobertura-reprova-medida-exatamente-no-piso-por-erro-de-ponto-flutuante.md` | esta story (`@sm`, `@po`; `@dev`: tarefas, File List, Dev Agent Record, Change Log, status) |
| `web/scripts/lib/coverage-floor.mjs` | `@dev` (feito): funções não exportadas `floorAsFraction` e `isBelowFloor` (D1 a D4), usadas no veredito do escopo e do arquivo; +28 −2 |
| `web/tests/unit/coverage-floor.test.ts` | `@dev` (feito): 12 testes novos (AC1 a AC11 e um reforço por mutação) e a troca de 4 linhas em `:669-673` (AC12); +332 −4 |
| `docs/qa/gates/REL-FIX-024-*.yml` | gate (`@qa`) |
| `docs/plano-conclusao-2026-12.md` | linha B-61 (orquestrador/`@devops`, depois do merge; não é do `@dev`) |

Não tocados: `web/scripts/check-coverage-floor.mjs`, `web/tests/coverage-floor.json`, `.github/`, `web/scripts/run-unit-tests.mjs`, `web/src/`, `supabase/`, `.aiox-core/`.

## Dev Agent Record

**Agente:** Dex (`@dev`), 2026-12-07, modo YOLO, worktree `local/b61` (base `1c67568`), Node 22.23.5. Evidências e scripts fora do repositório em `/tmp/claude-0/s/414586641564/scratchpad/dev-b61/` (`probe.mjs`, `before.out`, `after.out`, `red1.out`, `red2.out`, `green.out`, `mutate.py`, `mutations.out`, `npmtest.out`, `lint-typecheck.out`, `base-coverage-floor.mjs` = o módulo de `1c67568`).

### Commits

| Hash | Mensagem |
|---|---|
| `969f497` | `test(ci): veredito do piso de cobertura exato no limite [B-61]` (AC1 a AC11, vermelho) |
| `3ba3073` | `test(ci): REL-FIX-020 AC13 prendia o defeito do piso; 29/50 contra 58 passa [B-61]` (AC12, em commit à parte, como manda a tarefa 2) |
| `54d302a` | `test(ci): AC7(e) com escopo sem piso numérico, como na story [B-61]` (correção do meu próprio teste; ver Desvios) |
| `83817cf` | `fix(ci): veredito do piso de cobertura com comparação exata [B-61]` (verde) |
| `b08f5b0` | `test(ci): reforço por mutação no piso por arquivo (recusa D4 e funções) [B-61]` |
| (este) | `docs(story): REL-FIX-024 implementada, aguardando gate do @qa [B-61]` |

### O que mudou

- `web/scripts/lib/coverage-floor.mjs` (+28 −2): `floorAsFraction(floor)` lê `String(floor)` com `/^(\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$/` e devolve `[num, den]` em `BigInt` (D2, aceita `57.5` e `7e-8`); `isBelowFloor(hit, found, floor, value, label)`, nesta ordem: `Number.isSafeInteger` de `hit` e `found` (D3), fração do piso (D2), `BigInt(hit) * 100n * den < num * BigInt(found)` (D1), e recusa quando o exato reprova e `!(value < floor)` (D4). O erro é `piso de cobertura: contagem do lcov grande demais para comparar com exatidão (<onde>: <métrica>)`, sem número do lcov. Usada no veredito do escopo (depois do `floor === null` e do `value === null`) e do arquivo (depois do `continue` de `null`), com as contagens da própria métrica (`linhasEscopoInteiro` = `sum.LH` / `sum.LF + notLoadedLines`). Intocados: `percent`, `formatPercent`, `formatBelowFloor`, `measured`, tabela, `parseLcov`, `validateCoverageFloorConfig`, `check-coverage-floor.mjs`, `tests/coverage-floor.json`.
- `web/tests/unit/coverage-floor.test.ts` (+332 −4): auxiliares novos `rawRecord`, `evaluateLcovText`, `evaluateCounts` (auxiliares existentes sem edição); 11 testes `REL-FIX-024 AC1` a `AC11`, 1 de reforço; troca das 4 linhas do AC12 com o texto exato da story (`git diff 1c67568` mostra só essas 4 linhas removidas).

### Vermelho e verde

- **Vermelho 1** (`969f497`, só os testes novos): 41 testes, **34 passam, 7 falham**: AC1, AC2, AC4, AC5, AC7, AC8, AC9; passam AC3, AC6, AC10, AC11 e os 30 antigos. Primeira falha de cada um pelo motivo certo (ex.: AC1 `29/50 contra 58: ... 57.99999999999999% abaixo do piso 58%`; AC5 `23/40 contra 57.5: ... 57.49999999999999%`; AC7 `Missing expected exception`; AC8 `Missing expected exception: 8376695306909121/9007199254740991`; AC9 status 1 em vez de 0).
- **Vermelho 2** (`3ba3073`, com o AC12): 41 testes, **33 passam, 8 falham** (os 7 acima e `REL-FIX-020 AC13: limite de 12 casas...`).
- **Caso a caso no módulo da base** (`probe.mjs` sobre `1c67568`, `before.out`): os literais "antes" da story conferem para AC1, AC2 (5 casos), AC5, AC7 (a a e) e AC4 (**16** de 2480 pares no piso reprovados; 0 de 2080 um abaixo aprovados), **exceto AC8(b)** (ver Desvios). Depois (`after.out`): todos os casos com o resultado dos ACs; AC4 0 e 0.
- **Verde** (`83817cf`): 41/41; com o reforço (`b08f5b0`), **42/42** em `coverage-floor.test.ts` (~1 s).

### Mutações (`mutate.py`, `mutations.out`; cada uma aplicada ao módulo, `coverage-floor.test.ts` rodado, módulo restaurado por `git checkout`, `git status --porcelain` limpo depois de cada uma)

- **Da story (M1 a M18, 27 variantes):** 26 mortas. M1 (13 testes), M2 (30), M3 (21), M4a (8), M4b (3), M5 (16), M6 (4), M7a (3), M7b (AC5), M8 (AC5), M9a/M9b (AC5), M10 (AC5), M11 (AC8 e reforço), M12a/M12b/M13 (AC7), M14 (AC8 e reforço), M15 (3), M16a (4), M16b (2), M17a (8), M17b (3), M17c (AC10), **M17d** (arquivo `funcoes` com `BRF`: viva na primeira rodada porque no AC10(c) `FNF = BRF`; morta pelo reforço), M18 (24).
  - **M16c viva, equivalente:** tirar o `continue` de `value === null` no arquivo leva `found = 0` para `isBelowFloor`, onde `hit * 100 * den < num * 0` é `0 < 0`, falso: nenhuma violação nem recusa, igual ao `continue`.
- **Próprias (15):** D1 parte decimal ignorada, D2 sinal da escala trocado, D4 expoente em módulo, D5 parte inteira ignorada, D6 recusa D4 com `<=`, D7 recusa D4 sem `below`, D8 recusa D4 invertida, D9 escopo sem `notLoadedLines`, D10 `LH`/`LF` trocados no arquivo, D11 e D12 rótulo sem métrica, D13 texto da recusa, **D14** recusa D4 só no escopo (viva na primeira rodada; morta pelo reforço), D15 `hit`/`found` trocados: 14 mortas.
  - **D3 viva, equivalente:** `scale >= 0` por `scale > 0`; com `scale = 0` o outro ramo dá `[digits, 10n ** 0n]` = `[digits, 1n]`, o mesmo resultado.
- Reforço: commit `b08f5b0` (teste `REL-FIX-024 reforço: piso por arquivo recusa pela D4 e mede funções com as contagens de funções`).

### Gate local (da raiz do worktree)

- `npm run lint`: verde. `npm run typecheck`: verde.
- `npm test`: **1299 testes, 1299 passam** (base do `@sm`: 1287; +12 novos), 0 falha, 0 `skip`/`todo`; **"Piso de cobertura: OK."**; `src/lib/**` 94.11% / 93.36% / 94.13% (pisos 93/92/92), 83/89 carregados; `src/app/api/**` 92.10% / 86.83% / 95.12% (pisos 91/84/94), 21/21.
- AC13: `sha256` de `web/coverage/coverage-summary.md` = `5306bdf719aa498177c862e8cd32b84d576670023fe0a44c524bfa684fa5b08f`, **igual** ao da base medida pelo `@sm`.
- `npm run check:migrations`: PASS (45 arquivos ativos).
- AC14: `git diff --name-only 1c67568...` = esta story, `web/scripts/lib/coverage-floor.mjs`, `web/tests/unit/coverage-floor.test.ts`. Nada mais.

### Desvios

1. **AC8(b), "antes":** a story diz que `LF 1000000000000000`, `LH 930000000000000` contra 93 reprovava antes com `92.999999999999%`. Não reprova: `(930000000000000 / 1000000000000000) * 100` é `93` e o módulo da base dá `ok true` (medido em `before.out`; o próprio `po-b61/today.out:24` mostra `{"ok":true,"v":[]}`). O teste do AC8(b) fica como a story pede (passa antes e depois); só o "antes" escrito na story está errado. O vermelho do teste do AC8 vem do (c).
2. **AC7(e):** no primeiro commit o meu teste montava o escopo com `linhasEscopoInteiro: 0` (padrão do auxiliar), e a recusa sairia do escopo, não do arquivo; a story pede as três métricas do escopo `null`. Corrigido em `54d302a`, antes do código; o caso segue vermelho na base (reprova com `0.00%`).
3. **Um teste além dos ACs** (reforço por mutação, `b08f5b0`), pedido pela regra de mutações: a recusa da D4 e as funções no piso por arquivo não tinham caso que as separasse.
4. Commits de teste: além do commit único pedido pelo orquestrador, a edição do AC12 foi num commit à parte, como manda a tarefa 2 da story.

### Não conferido

- `sha256` do resumo na base: não refeito por mim; comparado com o valor medido pelo `@sm` em `1c67568`.
- CI real do PR; CodeRabbit (só no WSL do dono).
- Saída do CLI no caso de recusa (exceção não tratada, PEND-RF24-01): não rodada por mim; o AC9 cobre só os três casos sem recusa.
- Mutações contra outros arquivos de teste (rodei só `coverage-floor.test.ts`; a suíte inteira só no gate final, sem mutação).
- Varreduras grandes (1.240.000 pares; decimais; `found` de 1e9 a 9e15): não refeitas.

## QA Results

**Gate: PASS** (Quinn, `@qa`, 2026-12-07; cabeça `e90e1af`, base `1c67568`). Arquivo: `docs/qa/gates/REL-FIX-024-veredito-do-piso-de-cobertura-reprova-medida-exatamente-no-piso-por-erro-de-ponto-flutuante.yml`. Condição aberta: **COND-RF24-01** (CI do PR verde na cabeça mesclada, com "Piso de cobertura: OK." no job de testes). Evidências fora do repositório em `/tmp/claude-0/s/414586641564/scratchpad/qa-b61/` (só dados sintéticos).

- **Escopo:** o diff contra `1c67568` tem só esta story, `coverage-floor.mjs` (+28 −2) e `coverage-floor.test.ts` (+332 −4). `check-coverage-floor.mjs`, `web/tests/coverage-floor.json`, `package.json`, `run-unit-tests.mjs`, workflows, `web/src`, `supabase` e `.aiox-core` não mudaram. O corpo de `percent`, `formatPercent`, `formatBelowFloor`, `parseLcov` e `formatCoverageReport` é byte a byte igual ao da base.
- **Referência independente** (Python com `fractions.Fraction`; piso lido por `repr` do `double`): o resultado bate com `isBelowFloor` da cabeça em **14.329.087 casos**. São pisos inteiros de 0 a 100 com `found` até 5.000, pisos de 1 e 2 casas, 300.015 sorteios com `found` até 2^53−1 (mais contagens fora do inteiro seguro) e 76.675 casos com piso em notação científica. Resultado: **0 divergências, 0 aprovações indevidas**, nenhum par exatamente no piso reprovado. A base erra 200, 360, 36 e 1.030 vereditos nesses mesmos conjuntos. Pisos mal formados (`NaN`, `Infinity`, negativos, acima de 100, string, `true`, ausentes) são barrados pela validação antes do veredito; nenhum aprova em silêncio.
- **CLI real**, em 11 casos, na cabeça e na base. Na cabeça: 29/50 contra 58, 57/100 contra 57 e 23/40 contra 57,5 saem com código 0 e OK; um acerto abaixo e 92996/100000 contra 93 saem com código 1 e a mensagem de hoje. As 4 recusas (D3 e D4) saem com código 1, sem resumo gravado, sem "OK" e sem número do lcov no `stderr`; a pilha é a PEND-RF24-01. Na base, os casos D4 e o de 400 noves aprovavam (código 0).
- **Veredito inalterado no uso real:** `coverage-summary.md` do `npm test` na cabeça (1299/1299) e na base (1287/1287) são idênticos (`sha256` `5306bdf7…b08f`). Com o mesmo lcov real, os módulos da base e da cabeça dão o mesmo relatório.
- **TDD:** refeito o vermelho, com os testes da cabeça sobre o módulo da base: 9 falhas, todas as esperadas (as 8 do vermelho 2 do `@dev` e o reforço). Verde: 42/42. O AC12 é idêntico ao texto da story; só `:669-670` e `:672-673` mudam. `test(` passa de 30 para 42 e `assert.` de 104 para 154; nenhum `skip`, `todo` ou `only`. O commit `54d302a` foi aceito (aproxima o AC7(e) da story, antes do fix). O desvio 1 do `@dev` foi confirmado: **DOC-RF24-01**.
- **Mutações (56):** foram 20 da story e do `@dev`, 28 próprias e 8 da `REL-FIX-020`. Resultado: 46 mortas e 10 vivas. Destas, **5 são equivalentes**: D3, M16c (equivalente só no domínio de contagens seguras), Q09, Q10 e Q13. **As outras 5 vivas apontam lacunas low:**
  - **TEST-RF24-01:** piso em notação científica e piso com casas e expoente não têm caso de reprovação. `toFixed(6)` aprovaria em silêncio 6/10000000000 contra 7e-8.
  - **TEST-RF24-02:** falta um teste com escopo no piso e arquivo não carregado no denominador.
  - **TEST-RF24-03:** a Q14 da `REL-FIX-020` segue viva, então o TEST-RF20-01 só fecha em parte.

  O código está certo nos cinco casos, o que a referência independente confirma. Proposta: linha **B-69**.
- **Gate local:** `lint` 0, `typecheck` 0, `npm test` **1299/1299** com "Piso de cobertura: OK." Medidas: `src/lib/**` 83/89, 94.11/93.36/94.13; `src/app/api/**` 21/21, 92.10/86.83/95.12. `check:migrations` PASS. Nenhum número do piso foi editado.
- **Segurança:** a recusa usa texto fixo, sem número do lcov e sem PII. Não há dependência nova, rede, segredo nem variável de ambiente.
- **Não executado:** CI do PR, varredura até `found` 200.000, as outras 22 mutações do `@dev` (só lidas), outras versões do Node e CodeRabbit (WSL do dono).
- Os textos para o plano (B-61 implementada e B-69 nova) e o bloco `closure_rel_fix_024` para o gate da `REL-FIX-020` estão em `closure_proposals` do gate. Status da story não alterado.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-07 | 0.1 | Rascunho a partir do item B-61 do plano e do gate da `REL-FIX-020` (`INFO-RF20-05`, `INFO-RF20-02`, `TEST-RF20-01`, `TEST-RF20-02`): reprodução por execução (29/50 e 4 pares inteiros, pisos decimais, CLI real, varredura de 1.240.000 pares com 8.000 reprovados em 29/57/58, lado contrário com contagem ≥ ~1e13), protótipo fora do repositório (29 de 30 testes passam; 1 prende o defeito), opções A a E, 17 ACs, 27 mutações, 7 decisões abertas para o `@po` e 6 divergências com a linha B-61 | River (@sm) |
| 2026-12-07 | 0.2 | Validação do `@po`: GO 8/10, status Ready. D1 a D7 decididas (BigInt; piso por `String(floor)`; recusa de contagem fora do inteiro seguro **e** do caso em que o `double` não acompanha o exato, com o mesmo erro de texto fixo; sem mudança de mensagem nem do CLI; TEST-RF20-01/02 só com testes; edição de 4 linhas do teste `:669-673`; 0,25 dia). ACs reescritos (15, todos os literais medidos), mutações reduzidas a M1–M18, tarefas e File List ajustadas; corrigidos `check-coverage-floor.mjs:55-59`/`:70`; apontada a falha do AC8/AC9 do rascunho (`Number("92.9999999999999981") === 93`) | Pax (@po) |
| 2026-12-07 | 0.3 | Implementação (TDD): testes AC1 a AC11 e edição do AC12 (vermelho 34/41 e 33/41), veredito exato em `coverage-floor.mjs` (+28 −2; verde 42/42 com o reforço), 40 de 42 mutações mortas (26 de 27 da story e 14 de 15 próprias; as 2 vivas equivalentes), gate local verde (1299/1299, piso OK, resumo idêntico); status Ready for Review | Dex (@dev) |
| 2026-12-07 | 1.0 | PR #87 mesclado (`53aeab0`); CI do PR: run `47831021418` (`pull_request`, cabeça `deb35f9`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 1422 testes, `src/lib/**` 94.35%, 94.00% e 94.32% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.67% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 188 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `47832426383` (`push`, `53aeab0`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 1422 testes, "Piso de cobertura: OK."; Vercel no commit: *Deployment has completed*. Plano atualizado (B-61 Concluída; linha B-69 nova); anotação de fechamento no gate da REL-FIX-020. Os hashes citados acima são anteriores ao rebase e ficam como histórico; valem os do gate e do PR. Status: Done | orquestrador (@devops) |
