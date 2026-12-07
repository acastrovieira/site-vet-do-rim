# REL-FIX-024 — O veredito do piso de cobertura não pode reprovar uma medida que está exatamente no piso por erro de ponto flutuante

**Status:** Draft
**Tipo:** correção de correção do gate (SDC) · **Data:** 2026-12-07 · **Validação:** pendente (`@po`)
**Origem:** item **B-61** de `docs/plano-conclusao-2026-12.md:121` ("Veredito do piso de cobertura reprova medida exatamente no piso para alguns pisos ... `percent` em `:181-183` e as comparações `value < floor` em `:256` e `:289` ... Corrigir a comparação em inteiros (`hit * 100 < floor * found`, com piso convertido para fração exata se não for inteiro, ou BigInt), sem mudar a tabela nem a mensagem; recusar contagens fora do inteiro seguro (INFO-RF20-02). Junto, só com testes, as pendências low do gate da `REL-FIX-020`: TEST-RF20-01 ... e TEST-RF20-02 ..."). Achados `INFO-RF20-05`, `INFO-RF20-02`, `TEST-RF20-01` e `TEST-RF20-02` do gate `docs/qa/gates/REL-FIX-020-mensagem-do-piso-de-cobertura-nao-mostra-o-piso-quando-a-medida-esta-abaixo.yml` (`INFO-RF20-05` em `:293-305`; `INFO-RF20-02` em `:248-258`; `TEST-RF20-01` em `:211`; `TEST-RF20-02` em `:226`) e "Riscos julgados pelo @po" da `REL-FIX-020` (`docs/stories/REL-FIX-020...md:252-254`).
**Executor:** @dev · **Gate:** @qa · **Estimativa:** a do plano é 0,25 dia; o `@sm` sugere **0,4 a 0,5 dia** por causa do achado novo da D4 (mensagem com contagem muito grande) e do tratamento da recusa no CLI (D3). Decisão do `@po`.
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

Quem chama: `web/scripts/check-coverage-floor.mjs` (`:51-55` chama `evaluateCoverage`, fora do `try`; `:73` `process.exit(main())` com `0`/`1` por `result.ok`), `web/scripts/run-unit-tests.mjs:55-59` (só o código de saída) e `web/package.json:19` (`check:coverage`), `.github/workflows/ci.yml:71-72` (`npm test`). Lê o piso só de `web/tests/coverage-floor.json` (**não existe `web/coverage-floor.json`**; o pedido do orquestrador citava esse caminho, o real é `web/tests/coverage-floor.json`, conferido por `ls` e por `check-coverage-floor.mjs:44`/`:61` e `guardrails/scripts-workflows-e2e.test.ts:623`).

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

**8. Linha de base do gate local** (`npm test` em `web/` desta árvore, saída em `sm-b61/npmtest.out`): 1287 testes, 1287 passam, "**Piso de cobertura: OK.**"; `sha256` do `coverage/coverage-summary.md` = `5306bdf719aa498177c862e8cd32b84d576670023fe0a44c524bfa684fa5b08f` (para o AC11).

**Não rodado:** `npm run lint` e `npm run typecheck` (a story não escreve código; ficam com o `@dev`, AC15); CI real; CodeRabbit (só no WSL do dono); varredura de 200.000 em pisos decimais (só até 20.000); varredura do `found` entre 1e9 e 1e13 além do sorteio aleatório descrito (não é prova de inexistência).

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

1. O veredito de cada métrica (escopo `:256`, arquivo `:289`) é: se `found === 0`, como hoje (`null`: violação no escopo, pulado no arquivo); senão **reprova se e só se** `hit/found*100 < piso` em aritmética **exata** (racionais), com o piso lido como decimal (D2) e `hit` e `found` inteiros seguros (D3).
2. A tabela do resumo (`formatPercent`, `:185-187`), `percent` (`:181-183`, continua para tabela e mensagem), os campos `measured`, o texto das frases de violação e o texto fixo do relatório **não mudam** (salvo o caso da D4).
3. `value`/`measured` continua `double` (para a tabela e para `formatBelowFloor`); o veredito não depende mais dele.
4. Contagem que não seja inteiro seguro é recusada com erro de texto fixo; o CLI sai 1 com `Piso de cobertura: ...` e sem pilha.
5. Piso e `historico` (`web/tests/coverage-floor.json`) **não são editados**.

## Critérios de Aceitação

Testes em `web/tests/unit/coverage-floor.test.ts`, com os auxiliares existentes (`config`, `record`, `withTree`, `evaluateScope` `:479`, `evaluateFile` `:490`), lcov sintético e, onde dito, o CLI na forma de `:579-628`. "Antes" = comportamento em `1c67568`, medido nesta story. `evaluateScope(counts, floors)` usa `config({ linhasEscopoInteiro: 0, branches: null, funcoes: null, ...floors })`. "`violations` é X" quer dizer `assert.deepEqual` da lista inteira. Os literais com "medido" foram executados nesta story; os demais o `@dev` mede e registra.

1. **AC1 (veredito do escopo: medida exatamente no piso passa):** `evaluateScope({ LF: 50, LH: 29 }, { linhasEscopoInteiro: 58 })`, `({ LF: 100, LH: 57 }, 57)`, `({ LF: 100, LH: 58 }, 58)` e `({ LF: 200, LH: 58 }, 29)` dão `result.ok === true` e `violations` igual a `[]`. **Falham antes** (`ok false` e as mensagens da tabela da reprodução 1).
2. **AC2 (por arquivo e nas três métricas):** os mesmos quatro pares passam por `evaluateFile` (`linhas`, `:289`) e, para `branches` (`BRH/BRF`) e `funcoes` (`FNH/FNF`), tanto no escopo (`:256`) quanto no arquivo (`:289`), com os pisos das outras métricas em `null` ou em 0: `ok === true`, `violations` `[]`. Falham antes (a lógica é a mesma `value < floor`).
3. **AC3 (um acerto abaixo ainda reprova, com a mensagem de hoje):** 28/50 contra 58 → `['src/lib/**: linhasEscopoInteiro 56.00% abaixo do piso 58%']`; 56/100 contra 57 → `56.00% ... 57%`; 57/100 contra 58 → `57.00% ... 58%`; 57/200 contra 29 → `28.50% ... 29%`; 92996/100000 contra 93 → `92.996% ... 93%`; 22/40 contra 57,5 → `55.00% abaixo do piso 57.5%`. Todos medidos; **passam antes e depois** (prendem que a correção não relaxou o veredito).
4. **AC4 (propriedade, pisos inteiros):** para todo piso inteiro `P` de 0 a 100 e todo `found` de 1 a 400 (`found` de 1 a 200.000 na varredura offline do `@qa`, não no teste unitário, por tempo) com `P*found % 100 === 0`, `hit = P*found/100`: `ok === true` e `violations` `[]`; para `hit - 1` (com `hit ≥ 1`): `ok === false` e exatamente 1 violação cujo número mostrado é estritamente menor que `P` (parse do texto antes de `%`). Contagens esperadas no unitário: **2.480** pares no piso e **2.080** um abaixo (medido no protótipo); na varredura de 200.000: **1.240.000** e **1.040.000** (8.000 reprovados antes: 29: 2.000, 57: 2.000, 58: 4.000). Os testes rodam numa só árvore (`withTree` uma vez, `evaluateCoverage` em laço; o protótipo fez as 4.560 avaliações em 0,18 s). **Falha antes** (16 dos 2.480 pares no piso reprovam hoje no domínio de `found` ≤ 400, medido; o `@dev` registra o número do vermelho).
5. **AC5 (pisos decimais):** passam (`ok true`, `[]`): 23/40 contra 57,5; 1/1000000 contra 0,0001; 7/10000000000 contra `7e-8` (exige que o piso em notação científica seja entendido); 1/1000 contra 0,1; 333/1000 contra 33,3; 999/1000 contra 99,9. Reprovam um acerto abaixo: 22/40 contra 57,5 (AC3); 0/1000000 contra 0,0001 (mensagem `0.00% abaixo do piso 0.0001%`, a medir). Propriedade: para pisos de 1 casa (0,0 a 100,0) e 2 casas (0,00 a 100,00) e `found` de 1 a 2.000, todo par exatamente no piso passa e todo `hit-1` reprova (varredura offline do `@qa` com `found` até 20.000: 190.000 e 272.000 pares no piso; 7.200 e 15.862 reprovados antes). Antes falham 23/40 contra 57,5, 1/1000000 contra 0,0001 e 7/1e10 contra `7e-8`.
6. **AC6 (`found = 0` inalterado):** escopo com `LF: 0` (e `BRF: 0`, `FNF: 0` com piso numérico, inclusive piso 0): `violations` é `['src/lib/**: linhasEscopoInteiro n/a abaixo do piso 50%']` (e as equivalentes para `branches` e `funcoes`; para piso 0, `... n/a abaixo do piso 0%`, como hoje); arquivo com `BRF: 0` e piso de branches: **sem violação**. Passam antes e depois; nenhuma exceção.
7. **AC7 (inteiro seguro: aceita o limite, recusa o resto):** `LF = LH = 9007199254740991` (`Number.MAX_SAFE_INTEGER`) contra piso 93: `ok true` (100%); `LF = LH = 9007199254740992`, `9007199254740993` (como texto no lcov) e `'9'.repeat(400)`: `evaluateCoverage` **lança** `Error` com o texto fixo escolhido pelo `@dev` (sem o número do lcov); soma de dois arquivos de 5e15 (cada um seguro, soma `1e16`) também lança; o `LF` do escopo mais `notLoadedLines` acima do seguro também. Antes: `ok true` (não lançava). A mensagem do erro não contém o valor da contagem nem o conteúdo do lcov.
8. **AC8 (exatidão acima de `hit*100` seguro):** LF `1000000000000000`, LH `929999999999999`, piso 93 → reprova (`92.9999999999999%`, o literal da `REL-FIX-020` AC13(b), que **continua passando sem edição**); LF `1000000000000000`, LH `930000000000000`, piso 93 → aprova; LF `2709939959648985`, LH `2520244162473556`, piso 93 → **reprova** (antes aprovava); a mensagem desse caso é a da D4 (recomendada: `['src/lib/**: linhasEscopoInteiro 92.9999999999999981% abaixo do piso 93%']`, medido), e o teste prende **também** que o número mostrado é estritamente menor que 93 (parse do texto), para valer mesmo que a D4 escolha outro formato.
9. **AC9 (a mensagem não esconde nem inventa reprovação):** para todo par que reprova, a mensagem tem `número% abaixo do piso P%` com `número < P` estritamente (propriedade sobre o conjunto do AC4, do AC5 e de um sorteio com semente fixa de 20.000 pares com `found` entre 1e12 e 9e15 e pisos 29, 57, 58, 90, 93 e 100, incluindo os de `double` igual ao piso); nenhum par que aprova gera mensagem. Os literais da `REL-FIX-020` AC1 a AC8, AC12 e AC13(a), (b) e `:679-684` passam **sem edição**.
10. **AC10 (CLI, código de saída e texto):** forma de `:579-628`. 29/50 contra 58 → status **0** e `**Piso de cobertura: OK.**` (antes: 1); 57/100 contra 57 → 0 (antes: 1); 92996/100000 contra 93 → 1 e a linha `- src/lib/aki-grading.ts: linhasEscopoInteiro 92.996% abaixo do piso 93%` (igual); 93/100 contra 93 → 0 (igual); LF 0 e LH 0 contra 50 → 1 e `n/a abaixo do piso 50%` (igual); LF = LH = `9007199254740993` → status **1**, `stderr` com `Piso de cobertura: ` e o texto fixo do AC7, **sem pilha de erro** (`stderr` sem `at ` nem `node:internal`), e `coverage-summary.md` não gravado ou sem "OK" (o `@dev` escolhe e prende; hoje: status 0).
11. **AC11 (pisos e medidas em uso: nenhuma mudança de veredito):** (a) `npm test` na raiz verde, "Piso de cobertura: OK." e `coverage/coverage-summary.md` **idêntico byte a byte** ao da base (`sha256` `5306bdf719aa498177c862e8cd32b84d576670023fe0a44c524bfa684fa5b08f`, medido em `1c67568`; a regeneração é determinística só se os testes da story não mudarem a cobertura de `src/**`, que a story não toca); (b) script offline do `@dev`/`@qa` carrega o módulo de `1c67568` (`git show`) e o novo e compara `evaluateCoverage` sobre o `coverage/lcov.info` real: `ok`, `violations` e `scopes[].measured` iguais (esperado: `[]` nos dois); (c) `git diff --name-only` não lista `web/tests/coverage-floor.json`.
12. **AC12 (o teste existente que prende o defeito):** dos 30 testes atuais de `coverage-floor.test.ts`, 29 passam sem edição (medido no protótipo). O trecho `:669-673` (`artefact`, `assert.equal(artefact.ok, false)` e a mensagem `57.99999999999999%`) do teste `REL-FIX-020 AC13: limite de 12 casas e número exato depois dele` (`:660-674`) é **substituído** por `ok === true` e `violations` `[]` para 29/50 contra 58, com o comentário atualizado (o comentário `:669-670` diz "o veredito (fora de escopo) falha"); os trechos `:661-668` e o teste de `:679-684` ficam. `git diff --numstat` do arquivo de teste mostra remoções **apenas** nesse trecho. É a **única** edição de teste existente; o plano diz "testes atuais ... sem edição" e isso não é verdade para ela (D6).
13. **AC13 (TEST-RF20-01: branches e funções perto do piso, escopo e arquivo):** casos medidos: escopo `branches` BRH 49996 / BRF 100000 contra piso 50 → `['src/lib/**: branches 49.996% abaixo do piso 50%']` e a linha da tabela do escopo traz `50.00% | 50%` nas colunas de branches; escopo `funcoes` FNH 93996 / FNF 100000 contra 94 → `funcoes 93.996% abaixo do piso 94%` e `94.00% | 94%`; arquivo `branches` 49996/100000 contra 50 → `['src/lib/motor.ts: branches 49.996% abaixo do piso 50%']`; arquivo `funcoes` 99996/100000 contra 100 → `['src/lib/motor.ts: funcoes 99.996% abaixo do piso 100%']`; a linha da tabela do arquivo prende `50.00%` e `100.00%` nas colunas certas (o `@dev` mede os literais da tabela por arquivo). Os sinais já passam hoje (teste "só com testes", como o plano manda); **matam** as mutações Q03, Q04, Q07, Q08, Q13, Q14 do gate da `REL-FIX-020`.
14. **AC14 (TEST-RF20-02: piso com três ou mais casas, "estritamente menor"):** 92996/100000 contra piso 92,9961 → `['src/lib/**: linhasEscopoInteiro 92.996% abaixo do piso 92.9961%']` e 9299551/10000000 contra 92,996 → `['src/lib/**: linhasEscopoInteiro 92.9955% abaixo do piso 92.996%']` (ambos medidos; passam hoje); **matam** Q09 e Q17. 929961/1000000 contra 92,9961 (medida exatamente no piso de 4 casas) passa antes e depois (`92.9961` no `double`, medido); o piso decimal em si não falha ali.
15. **AC15 (gates):** da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes; `npm test` imprime "Piso de cobertura: OK.". `check:migrations` não é afetado (sem migration).
16. **AC16 (escopo do diff):** `git diff --name-only` do PR lista só a File List; `web/src/**`, `web/tests/coverage-floor.json`, `.github/workflows/ci.yml`, `web/scripts/run-unit-tests.mjs`, `supabase/**` e `.aiox-core/**` não aparecem; `web/scripts/check-coverage-floor.mjs` aparece **somente** se a D3 for aprovada (tratamento do erro).
17. **AC17 (rastreabilidade):** a linha B-61 do plano passa a "Concluída" e `INFO-RF20-05`, `INFO-RF20-02` (parte da recusa), `TEST-RF20-01` e `TEST-RF20-02` ficam registrados como fechados no gate desta story (orquestrador/`@devops`, depois do merge).

## Mutações que `@dev` e `@qa` devem matar

Todas com a suíte nova; nenhuma pode sobreviver sem justificativa de equivalência. Mutação, teste que deve cair:

| # | Mutação | Teste que deve cair |
|---|---|---|
| M1 | `<` por `<=` no veredito (exato) | AC1 e AC4 (medida exatamente no piso reprovaria), AC10 (93/100 contra 93) |
| M2 | Inverter os lados (`found * piso < hit * 100`) ou o sinal | AC1, AC3, AC4 (tudo reprova ou tudo passa) |
| M3 | Esquecer o `100` (`hit < piso * found`) ou multiplicar o `100` do lado errado | AC1, AC3 (piso em percentual contra fração) |
| M4 | Voltar ao `value < floor` (`double`) em `:256` ou só em `:289` | AC1 (escopo) e AC2 (arquivo), uma de cada |
| M5 | Arredondar a medida (`Number(value.toFixed(2)) < floor`, `Math.round`) | AC3 (92,996 aprovaria como 93), AC10 |
| M6 | Tolerância (`value < floor - 1e-9` ou `1e-12`) | AC3 (`92.996`), AC8 (`92.9999999999999`), AC9 |
| M7 | Tirar a conversão do piso decimal (`Math.trunc(floor)`, `Math.round(floor)`, `floor * den` em `Number`) | AC5 (57,5; 0,0001; 33,3) |
| M8 | Piso pelo valor binário exato do `double` (BigInt do `double`) em vez de `String(floor)` | AC5 (1/1000 contra 0,1 reprova) |
| M9 | Tratar notação científica de `String(floor)` errado (`parseFloat` sem expoente, `split('.')` quebrado, expoente com sinal trocado) | AC5 (`7e-8`) |
| M10 | Casas do piso contadas a menos (só 2 casas, `k` fixo) | AC5 (`0.0001`, `7e-8`) e AC14 (3 casas) |
| M11 | `Number` no lugar de `BigInt` (estouro de `hit*100` acima de 90.071.992.547.409) | AC8 (LF 1e15) |
| M12 | Tirar a checagem de inteiro seguro, ou checar só `found`, ou só `hit` | AC7 (cada parcela) |
| M13 | Checar a contagem só em `parseLcov` (por registro) e não na soma do escopo | AC7 (dois arquivos de 5e15) |
| M14 | `isSafeInteger` por `isInteger` (aceita 9007199254740992) ou limite `MAX_SAFE_INTEGER - 1` | AC7 (limite 9007199254740991 aceita; ...992 recusa) |
| M15 | Não recusar `Infinity`/400 dígitos (voltar a passar) | AC7, AC10 |
| M16 | Dividir por zero ou lançar com `found = 0`; tratar 0/0 como 100% | AC6 |
| M17 | Aplicar a correção só no escopo ou só no arquivo (uma das duas comparações) | AC1 e AC2 (cada uma) |
| M18 | Trocar numerador e denominador por métrica (`BRH` com `LF`, `FNH` com `BRF`) | AC2, AC13 |
| M19 | Pular o piso `null` deixa de pular (`null` vira 0) | AC5/AC6 e o teste existente de `null` é só relatório (`:115-128`) |
| M20 | Usar a função nova também na tabela ou em `total.linhasEscopoInteiro` (`:305`) | AC11 (a) e AC13 (tabela) |
| M21 | `formatBelowFloor` sem o ramo exato (D4): mostra `String(value)` quando o `double` é ≥ piso | AC8 (`93% abaixo do piso 93%`) e AC9 |
| M22 | Ramo exato com `toFixed(12)`, arredondado para cima ou 17 casas (mostra 93.0000...) | AC8 e AC9 |
| M23 | Mensagem com o valor da contagem do lcov no erro de recusa | AC7 (texto fixo) |
| M24 | CLI sem `try` (pilha de erro) ou com código de saída 0 na recusa | AC10 |
| M25 | `ok` calculado só pelo `double` (`result.ok` deixa de refletir as violações) | AC1, AC10 |
| M26 | Trocar o piso usado em `formatBelowFloor` (piso de outra métrica) | AC13 (branches 49.996% contra piso 50) e AC3 |
| M27 | Perder a propriedade do AC4 por limite de `found` (`<` em vez de `<=` em 400, ou `P` de 0 a 99) | contagem exata 2.480/2.080 do AC4 |

Equivalentes declarados pelo `@sm` (a confirmar pelo `@qa`): trocar `100n` por `BigInt(100)`; `String(floor)` por `` `${floor}` ``.

## Tarefas

- [ ] 1. `@po` valida a story e decide D1 a D7.
- [ ] 2. `@dev`: **TDD, teste vermelho primeiro.** Escrever os testes dos AC1 a AC10 e AC12 a AC14 em `web/tests/unit/coverage-floor.test.ts` e mostrar o vermelho (AC1, AC2, AC4, AC5, AC7, AC8, AC10 e o do AC12 falham; AC3, AC6, AC13 e AC14 passam nos dois estados e entram pelas pendências low). O teste editado do AC12 é commitado à parte, com mensagem que cita a mudança de contrato (a `REL-FIX-020` AC13(c) prendia o defeito).
- [ ] 3. `@dev`: em `web/scripts/lib/coverage-floor.mjs`, acrescentar a conversão do piso (D2), o veredito exato (D1) e a checagem de inteiro seguro (D3); usar nas duas comparações (`:256` e `:289`); aplicar a D4 em `formatBelowFloor` (`:194-201`). `percent`, `formatPercent`, `measured` e a tabela ficam. Rodar os testes até o verde.
- [ ] 4. `@dev`: se a D3 for aprovada, `check-coverage-floor.mjs:51-55` captura o erro, imprime `Piso de cobertura: <texto>` e devolve 1 (mesmo formato dos outros erros de `:39` e `:46`).
- [ ] 5. `@dev`: rodar as mutações M1 a M27 (temporárias, revertidas, `git status --porcelain` vazio depois de cada uma) e registrar quais caíram.
- [ ] 6. `@dev`: da raiz, `npm run lint`, `npm run typecheck`, `npm test`; comparar o `coverage-summary.md` (AC11 a) e a varredura offline sobre o `lcov` real (AC11 b); conferir `git diff --name-only` (AC16).
- [ ] 7. `@dev`: Dev Agent Record, File List e Change Log da story.
- [ ] 8. `@qa`: gate; refazer a varredura de 1.240.000 pares (inteiros), a decimal (1 e 2 casas) e a de contagem grande; refazer o vermelho; mutações próprias; CLI real nos casos do AC10.
- [ ] 9. Orquestrador/`@devops`: depois do merge, linha B-61 do plano e fechamento dos achados no gate (AC17).

## Riscos

1. **Mudar o veredito dos pisos em uso:** nenhum par dos pisos em uso (84, 90, 91, 92, 93, 94, 95, 100) é afetado no domínio de `found` ≤ 200.000 (varredura 3) e nenhuma medida atual está no piso; AC11 prende por execução, não só por argumento.
2. **Contrato antigo preso por teste (`:669-673`):** o teste da `REL-FIX-020` afirma `ok === false` para 29/50 contra 58. A mudança é intencional e está declarada (AC12, D6); o risco é alguém ler a edição como "relaxar o teste". O texto do commit e do Dev Agent Record deve dizer que o teste prendia o defeito.
3. **Piso decimal interpretado diferente do que o `@qa` quis:** D2 fixa "como escrito"; se o arquivo de pisos algum dia levar mais de 15 a 17 algarismos significativos, `String(floor)` já é o `double` arredondado. Hoje todos os pisos são inteiros.
4. **Recusa de contagem enorme quebra um CI que antes passava:** só com lcov de mais de 9e15 linhas ou lixo (hoje passaria por `NaN`). Aceitável; D3.
5. **Mensagem da D4 mais longa (até 19 algarismos):** só no caso extremo; a lista de violações fica abaixo da tabela (como já aceito na `REL-FIX-020`).
6. **Desempenho:** `BigInt` em 3 a 36 comparações por execução; irrelevante. A varredura do AC4 no unitário (4.560 avaliações) rodou em 0,18 s no protótipo.
7. **Conflito com outras stories:** nenhuma das stories `REL-FIX-021` a `REL-FIX-023` visíveis nos outros worktrees cita `coverage-floor.mjs` (conferido só por nome de arquivo na lista; o conteúdo delas não foi lido).

## Fora de escopo

- A tabela do resumo, `formatPercent`, o texto das frases de violação (só o número pode mudar, só na D4), `coverage-summary.md` quando passa.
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
- Se a D4 (16 casas truncadas) é o formato que o `@po` quer; só o contrato "estritamente menor que o piso" é exigido pelos testes.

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

- **D1 — Técnica da comparação.** Proposta: **A** (`BigInt`, exata). Motivo: única que cobre piso decimal e contagem até o inteiro seguro sem estouro (`hit*100` em `Number` estoura acima de 90.071.992.547.409). Alternativa B (inteiros em `Number`, o texto do plano): menos código, mas errada para piso decimal e exige limite de contagem menor. C, D e E: rejeitadas (ver tabela).
- **D2 — Como ler um piso decimal.** Proposta: **o decimal mais curto que reproduz o `double`** (`String(floor)`, aceita `57.5`, `7e-8`, `1e-7`), isto é, o que o `@qa` escreveu. Motivo: o valor binário exato reintroduz o defeito (1/1000 contra 0,1 reprovaria). Alternativa: limitar o piso a N casas em `validateCoverageFloorConfig` (mudança de contrato do arquivo, fora do escopo).
- **D3 — Contagem fora do inteiro seguro.** Proposta: **checar em `evaluateCoverage` (cada soma que entra no veredito e `LF + notLoadedLines`), lançar `Error` de texto fixo sem o valor, e o CLI (`check-coverage-floor.mjs`) captura, imprime `Piso de cobertura: <texto>` e sai 1.** Motivo: cobre o caso das parcelas seguras com soma insegura, e dá saída legível. Alternativa: recusar só em `parseLcov` (mais cedo, mas perde a soma e a mensagem sai de outra camada).
- **D4 — Mensagem quando o `double` é igual ou maior que o piso e o exato está abaixo.** Proposta: **ramo novo: o valor exato truncado a 16 casas calculado em `BigInt`** (`92.9999999999999981%`), só quando o texto de hoje não ficaria estritamente menor que o piso; todos os literais da `REL-FIX-020` ficam como estão. Motivo: o plano pede "sem mudar a mensagem" e também não pode esconder reprovação real nem escrever "93% abaixo do piso 93%". Alternativas: (i) não tratar (aceitar a frase confusa nesse caso extremo que nenhum lcov real produz; menor mudança, mas reabre o problema da `REL-FIX-020` e o AC9 não passa); (ii) texto fixo `menos de 93%` nesse caso.
- **D5 — Pendências low juntas.** Proposta: **incluir TEST-RF20-01 e TEST-RF20-02 aqui, só testes** (AC13 e AC14), como o plano manda. Motivo: mesmo arquivo e mesma família; mata Q03, Q04, Q07, Q08, Q09, Q13, Q14 e Q17 do gate. Alternativa: story separada se a estimativa pesar.
- **D6 — Edição do teste `:669-673`.** Proposta: **aprovar a edição e corrigir o texto do plano** ("testes atuais sem edição" passa a "29 dos 30 testes atuais sem edição; o trecho do 29/50 contra 58 do `REL-FIX-020 AC13` muda de `ok false` para `ok true`"). Motivo: o trecho prende o defeito e o plano não previu; deixar como está impede o verde. Alternativa: apagar o trecho em vez de inverter (perde a prova de que 29/50 passa; o AC1 já prende, então é aceitável).
- **D7 — Estimativa e prioridade.** Proposta: **0,4 a 0,5 dia** (o plano: 0,25 dia), mantida a baixa prioridade. Motivo: D3 (CLI), D4 e as propriedades do AC4, AC5 e AC9 somam ao 0,25 do texto original do plano. Alternativa: manter 0,25 dia e cortar D4 (i) e o tratamento do CLI, deixando só o veredito e a recusa por erro.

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
| `web/scripts/lib/coverage-floor.mjs` | `@dev`: conversão do piso (D2), veredito exato (D1), checagem de inteiro seguro (D3), ramo exato de `formatBelowFloor` (D4); usadas nas comparações de `:256` e `:289`; `percent` e `formatPercent` ficam |
| `web/scripts/check-coverage-floor.mjs` | `@dev`, **só se a D3 for aprovada**: `try/catch` em volta de `evaluateCoverage` (`:51-55`), saída `Piso de cobertura: <texto>` e código 1 |
| `web/tests/unit/coverage-floor.test.ts` | `@dev`: testes novos (AC1 a AC10, AC13, AC14) e a substituição do trecho `:669-673` (AC12); os 29 testes restantes sem edição |
| `docs/qa/gates/REL-FIX-024-*.yml` | gate (`@qa`) |
| `docs/plano-conclusao-2026-12.md` | linha B-61 (orquestrador/`@devops`; ajuste do critério "testes atuais sem edição", D6) |

Não tocados: `web/tests/coverage-floor.json`, `.github/`, `web/scripts/run-unit-tests.mjs`, `web/src/`, `supabase/`, `.aiox-core/`.

## Dev Agent Record

(a preencher pelo `@dev`)

## QA Results

(a preencher pelo `@qa`)

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-07 | 0.1 | Rascunho a partir do item B-61 do plano e do gate da `REL-FIX-020` (`INFO-RF20-05`, `INFO-RF20-02`, `TEST-RF20-01`, `TEST-RF20-02`): reprodução por execução (29/50 e 4 pares inteiros, pisos decimais, CLI real, varredura de 1.240.000 pares com 8.000 reprovados em 29/57/58, lado contrário com contagem ≥ ~1e13), protótipo fora do repositório (29 de 30 testes passam; 1 prende o defeito), opções A a E, 17 ACs, 27 mutações, 7 decisões abertas para o `@po` e 6 divergências com a linha B-61 | River (@sm) |
