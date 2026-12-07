# REL-FIX-028 — Testes do piso de cobertura que faltam depois da REL-FIX-024 (só testes)

**Status:** Done (2026-12-07; mesclada pelo PR #90, merge `07fd286`; gate do `@qa` PASS; CI do PR: run `47846335103` (`pull_request`, cabeça `116b57b`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 1618 testes, `src/lib/**` 94.35%, 94.00% e 94.32% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.67% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 188 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** só teste (SDC) · **Data:** 2026-12-07
**Origem:** item **B-69** de `docs/plano-conclusao-2026-12.md:127`; achados `TEST-RF24-01`, `TEST-RF24-02` e `TEST-RF24-03` do gate `docs/qa/gates/REL-FIX-024-veredito-do-piso-de-cobertura-reprova-medida-exatamente-no-piso-por-erro-de-ponto-flutuante.yml` (`issues:` em `:201-239`; mutações em `:143-182`; `closure_proposals.b_69` em `:361-371`) e `TEST-RF20-01` (mutação Q14) do gate `docs/qa/gates/REL-FIX-020-mensagem-do-piso-de-cobertura-nao-mostra-o-piso-quando-a-medida-esta-abaixo.yml` (`:176` e `:211-224`).
**Executor:** @dev · **Gate:** @qa · **Estimativa:** **0,1 dia** (a do plano; ver D6). Baixa prioridade.
**Dependência:** `REL-FIX-024` (Done, no `main`; deixou `floorAsFraction` e `isBelowFloor` em `web/scripts/lib/coverage-floor.mjs:203-223`). Árvore do levantamento: `main` em `5d72932`.
**Numeração:** `REL-FIX-028` indicada pelo orquestrador (as pastas `docs/stories/` desta árvore vão até a `REL-FIX-025`).
**Sem banco, sem migration, sem E2E, sem tela, sem código do app (`web/src`). O módulo `coverage-floor.mjs` NÃO muda: está certo.**

## Problema

### Em linguagem simples

O gate de cobertura compara a medida dos testes com um número mínimo (o "piso") e, desde a `REL-FIX-024`, faz isso com conta exata. O código está **certo**: uma referência independente do `@qa` (14.329.087 casos) não achou divergência. O que falta são **testes que impeçam alguém de estragar esse código sem perceber**. O `@qa` fez 56 pequenas "sabotagens" de propósito (mutações) no código e a suíte de testes barrou 46; **5 passaram batido com a suíte inteira verde**, e uma delas (Q14, herdada da `REL-FIX-020`) já vinha passando batido antes. Nenhuma estraga o gate hoje; o risco é de manutenção: se alguém mexer nessas linhas, o CI continua verde.

Exemplos do que passaria batido hoje: ler o piso `7e-8` (0,00000007%) como se fosse zero, o que **aprova em silêncio** uma cobertura de 6 em 10 bilhões abaixo do piso; ou, ao somar arquivos que o teste nunca carregou, contá-los em dobro só no veredito; ou escrever na frase de erro das funções o piso dos branches. Esta story só **acrescenta testes**; nenhuma linha de código de produção muda.

### No código (conferido por leitura e por execução em cópia `git archive HEAD` de `5d72932`, Node 22.23.5)

`web/scripts/lib/coverage-floor.mjs`:

| Linha | O que é | Mutação que hoje sobrevive |
|---|---|---|
| `:205` | `floorAsFraction`: lê o piso por `String(floor)` na regex `^(\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$` | M1 (Q07): `floor.toFixed(6)` no lugar de `String(floor)` |
| `:206` | `const scale = Number(exponent) - fraction.length` (casas **e** expoente) | M2 (Q23): escala sem as casas quando há expoente |
| `:208` | `scale >= 0 ? [digits * 10n ** BigInt(scale), 1n] : [digits, 10n ** BigInt(-scale)]` | M3 (Q05): denominador em `Number` (`BigInt(10 ** -scale)`), estoura com piso `5e-324` |
| `:216-223` | `isBelowFloor(hit, found, floor, value, label)`: `BigInt(hit) * 100n * den < num * BigInt(found)`; recusa por `D3` (`:218`) e `D4` (`:221`) | (M2 e M4 viram recusa aqui) |
| `:252` | `notLoadedLines` = linhas físicas dos arquivos do escopo que o lcov não traz | |
| `:278` | tupla do veredito do escopo: `linhasEscopoInteiro: [sum.LH, sum.LF + notLoadedLines]` | M4 (Q25): `sum.LF + 2 * notLoadedLines` só no veredito (a medida de `:254` continua certa) |
| `:279-281` | veredito e mensagem do **escopo**: `formatBelowFloor(value, floor)` com o `floor` da métrica | M6 e M7 (vizinhas, abaixo) |
| `:313-315` | veredito e mensagem do **arquivo** (`porArquivo`): `formatBelowFloor(value, floor)` | M5 (Q14 da `REL-FIX-020`): `rule.branches ?? floor` |
| `:194-201` | `formatBelowFloor`: 2 a 12 casas, primeira estritamente menor que o piso, senão `String(value)` | |

`web/tests/unit/coverage-floor.test.ts` (1012 linhas, 42 testes; `grep -c '^test('` = 42, e `node --test` conta `tests 42`):

- `:802-819` (`REL-FIX-024 AC5`): só **aprova** com piso decimal e `7e-8` (`:806`, `7/10000000000`); a única reprovação é `0/1000000` contra `0.0001` (`:815-818`). Nenhum piso de teste junta casas e expoente, nem reprova em notação científica.
- `:130-141` (`AC3: arquivo não carregado...`): `nunca-carregado.ts` entra, mas só com medida **abaixo** do piso (50% contra 80). Nenhum teste aprova escopo no piso com arquivo não carregado no denominador.
- `:956-985` (`REL-FIX-024 AC10`): arquivo com `FNF 100000 / FNH 99996` contra funções 100 e branches 50 escreve `99.996%` **tanto com o piso 50 quanto com o 100** (cai em `String(value)`, que é curto); por isso a Q14 sobrevive.
- Ajudantes que a story reaproveita **sem editar**: `evaluateScope` (`:479`), `evaluateLcovText` (`:699`), `evaluateCounts` (`:710`), `record` (`:58`), `withTree` (`:71`), `noFileFloor` (`:714`).

Pisos reais em uso (`web/tests/coverage-floor.json`): todos inteiros de 84 a 100 (conferido pelo gate `:214`); por isso o gate real nunca exercita esses caminhos.

### Reprodução por execução (as quatro mutações vivas, mais a Q05)

Cópia: `git archive HEAD | tar -x -C <pasta>` (fora da árvore), `web/node_modules` por link simbólico, e, dentro de `web/`, `node --experimental-strip-types --test tests/unit/coverage-floor.test.ts` (as mesmas flags de `web/scripts/run-unit-tests.mjs:44-52`). Base: `tests 42 / pass 42 / fail 0`. Cada mutação foi aplicada ao módulo, a suíte do arquivo rodada e o módulo restaurado:

| Mutação | Diff exato (módulo) | Suíte atual (42) | Efeito da mutação no caso que o plano cita |
|---|---|---|---|
| **M1** Q07, piso lido com `toFixed(6)` (`:205`) | `-...exec(String(floor))` / `+...exec(floor.toFixed(6))` | **42/42 verde** (viva) | 6/10000000000 e 0/100 contra `7e-8` e 14/10000000000 contra `1.5e-7` dão `ok true` (aprova em silêncio); `5e-324` também |
| **M2** Q23, escala sem as casas quando há expoente (`:206`) | `-const scale = Number(exponent) - fraction.length` / `+const scale = Number(exponent) !== 0 ? Number(exponent) : -fraction.length` | **42/42 verde** (viva) | 15/10000000000 contra `1.5e-7` (no piso) lança a recusa D4 (`piso de cobertura: contagem do lcov grande demais...`) em vez de passar |
| **M3** Q05, denominador em `Number` (`:208`) | `-...: [digits, 10n ** BigInt(-scale)]` / `+...: [digits, BigInt(10 ** -scale)]` | **42/42 verde** (viva) | piso `5e-324` lança `The number Infinity cannot be converted to a BigInt because it is not an integer` (`10 ** 324` é `Infinity`). **A formulação do diff é do `@sm`**: o gate descreve só "fração do piso em Number: piso 5e-324 vira RangeError" (`:211-213`) |
| **M4** Q25, não carregadas em dobro só no veredito (`:278`) | `-linhasEscopoInteiro: [sum.LH, sum.LF + notLoadedLines]` / `+linhasEscopoInteiro: [sum.LH, sum.LF + 2 * notLoadedLines]` | **42/42 verde** (viva) | `a.ts` 10/10 mais `b.ts` de 10 linhas não carregado, piso 50 (no piso) lança a recusa D4 |
| **M5** Q14 da `REL-FIX-020`, piso de branches do arquivo na mensagem (`:314`) | `-...formatBelowFloor(value, floor)} abaixo do piso ${floor}%` / `+...formatBelowFloor(value, rule.branches ?? floor)} abaixo do piso ${floor}%` | **42/42 verde** (viva) | funções 299989/300000 contra 100 e branches 50 escreve `99.99633333333333%` em vez de `99.996%` |

O diff do M5 está na linha `:314` (`violations.push(...)` do laço de `porArquivo`); o trecho de contexto para localizar sem ambiguidade é o `push` que vem logo antes de `const srcAll = ...` (`:319`), já que o `push` do escopo (`:280`) tem texto parecido. As cinco aplicadas à suíte atual deixaram **42/42 verdes**: confirmado por execução.

Mutações vizinhas que o `@sm` achou ao varrer a família (mesmo método; `42/42` na suíte atual):

| Mutação | Diff | Suíte atual | Observação |
|---|---|---|---|
| **M6** escopo: piso de branches na mensagem de funções (`:280`) | `formatBelowFloor(value, floor)` → `formatBelowFloor(value, metric === 'funcoes' ? rule.branches ?? floor : floor)` | **viva (42/42)** | espelho da Q14 no escopo |
| **M7** escopo: piso de funções na mensagem de branches (`:280`) | `formatBelowFloor(value, floor)` → `formatBelowFloor(value, metric === 'branches' ? rule.funcoes ?? floor : floor)` | **viva (42/42)** | `AC10(a)` tem funções `null`, então o `?? floor` esconde |
| M8 `floor.toFixed(12)` no lugar de `String(floor)` (`:205`) | | viva (42/42) | só difere com piso abaixo de ~5e-13 (ex.: `5e-324`) |
| M9 `String(Math.round(floor * 1e9) / 1e9)` (`:205`) | | viva (42/42) | idem M8 |
| M10 `floor.toPrecision(6)` (`:205`) | | viva (42/42); com os casos do `@sm` **continuava viva** | equivalente para pisos de até 6 algarismos significativos (todos os de teste e os reais); **o `@po` decidiu matar (D5): morre no AC7 (C10)** |
| M11 `rule.linhas ?? floor` na mensagem de linhas do arquivo (`:314`) | | 42/42 | **equivalente**: `rule.linhas` é o próprio `floor` |
| M12 `rule.funcoes ?? floor` na mensagem do arquivo para toda métrica (`:314`) | | morre (1 teste, `AC10`) | já coberta |

## Valor

O gate de cobertura é o que impede a suíte de apodrecer sem alarme (`docs/qa/estrategia-de-testes-e-cobertura.md`). Fechar os buracos acima (as cinco mutações do gate, as vizinhas M6 a M10 e as do ataque do `@po`, ver "Validação do `@po`") dá ao `@dev` de amanhã um vermelho imediato se ele "simplificar" `floorAsFraction`, a tupla do veredito ou as mensagens, sem custo para a produção.

## Comportamento esperado

Nenhum comportamento muda. O módulo, `web/scripts/check-coverage-floor.mjs` e `web/tests/coverage-floor.json` ficam byte a byte iguais; o arquivo `web/tests/unit/coverage-floor.test.ts` só **cresce**, no fim, com 7 testes novos (6 do `@sm` mais o AC7 do `@po`).

## Casos de teste novos (contas exatas e confirmação pelo módulo real)

Notação: veredito exato é `hit * 100 * den < num * found`, com `[num, den] = floorAsFraction(floor)` (`:204-209`, `:220`). Todos os valores abaixo foram **também executados** contra o módulo real desta árvore (cópia), e as mensagens são as literais obtidas.

| # | Entrada | Conta | Saída esperada | Mata |
|---|---|---|---|---|
| C1 | escopo `linhasEscopoInteiro` `7e-8`, LH 6, LF 10000000000 | `String(7e-8)` = `7e-8`: inteiro 7, sem casas, expoente −8, `scale` −8, `[7, 10^8]`. `6·100·10^8 = 6·10^10` < `7·10^10 = 7·1·10^10` → **abaixo**. `value` = 6e-8 < 7e-8, então não há recusa D4. Hits necessários: `7e-8·10^10/100 = 7`; 6 < 7 | `ok false` e `violations = ['src/lib/**: linhasEscopoInteiro 0.00% abaixo do piso 7e-8%']` (`"0.00"` → 0 < 7e-8 já nas 2 casas) | M1 |
| C2 | idem, LH 0, LF 100 | `0·100·10^8 = 0 < 7·100 = 700` → abaixo; `value` 0 | `ok false` e a mesma mensagem | M1 |
| C3 | escopo `1.5e-7`, LH 15, LF 10000000000 | `String(1.5e-7)` = `1.5e-7`: inteiro 1, casas `5`, expoente −7, `scale = -7 - 1 = -8`, `digits` = 15, `[15, 10^8]`. `15·100·10^8 = 1,5·10^11` contra `15·10^10 = 1,5·10^11`: **igual, passa**. Hits necessários: `1,5e-7·10^10/100 = 15` | `ok true`, `violations = []` | **M2** (com `scale = -7`, `[15, 10^7]`: `1,5·10^10 < 1,5·10^11` e `value` não fica abaixo, vira recusa D4), M1 |
| C4 | idem, LH 14, LF 10000000000 | `14·100·10^8 = 1,4·10^11 < 1,5·10^11` → abaixo; `value` = 1,4e-7 < 1,5e-7 | `['src/lib/**: linhasEscopoInteiro 0.00% abaixo do piso 1.5e-7%']` | M1 (com `toFixed(6)` o piso vira 0 e aprova). **Não mata a M2** (a M2 também reprova, com a mesma mensagem), só fixa o outro lado do limite |
| C5 | escopo `5e-324`, LH 0, LF 1; e LH 1, LF 1 | `String(5e-324)` = `5e-324`, `[5, 10^324]`. `0·100·10^324 = 0 < 5·1` → abaixo (`value` 0 < 5e-324). `1·100·10^324 < 5·1`? não → passa | LH 0: `['src/lib/**: linhasEscopoInteiro 0.00% abaixo do piso 5e-324%']`; LH 1: `ok true` e `violations = []` (o `@po` acrescentou o `[]`) | **M3** (`BigInt(Infinity)`, lança), M1 (aprova 0/1), M8, M9, e do ataque A03 (`toFixed(8)`), A04 (`toFixed(10)`), A11 (`BigInt(Math.pow(10, -scale))`) |
| C6 | `a.ts` no lcov com LF 10, LH 10; `b.ts` (10 linhas físicas) existe e não está no lcov; escopo `linhasEscopoInteiro` 50 | `found = 10 + 10 = 20`; `10·100·1 = 1000` contra `50·20 = 1000`: **igual, passa**. | `ok true`, `violations = []` | **M4** (`found = 10 + 20 = 30`: `1000 < 1500`, `value` = 50 não fica abaixo de 50, vira recusa D4) |
| C7 | idem C6 com LH 9 | `900 < 1000` → abaixo; `value` 45 | `['src/lib/**: linhasEscopoInteiro 45.00% abaixo do piso 50%']` | nenhuma das M1 a M9 (M4 também reprova aqui, mesma mensagem); **mata a A33 do ataque do `@po`** (metade das linhas não carregadas no veredito: `found` 15, `900 < 750`? não → aprova em silêncio), que nenhum outro teste mata |
| C8 | **arquivo** `src/lib/a.ts` (`porArquivo`: linhas `null`, branches 50, funções 100), lcov LF 10, LH 10, BRF 10, BRH 10, FNF 300000, FNH 299989 | funções: `299989·100 = 29.998.900 < 100·300000 = 30.000.000` → abaixo. `value` = 99,99633333333333; `toFixed(2)` = `"100.00"` (não < 100), `toFixed(3)` = `"99.996"` < 100 → `99.996%`. Branches: 10/10 = 100% ≥ 50, sem violação | `['src/lib/a.ts: funcoes 99.996% abaixo do piso 100%']` | **M5** (com piso 50, nenhuma das 12 casas fica < 50, sai `String(value)` = `99.99633333333333%`) |
| C9 | **escopo** (`branches` 50 e `funcoes` 100), lcov LF 10, LH 10, BRF 100000, BRH 49996, FNF 300000, FNH 299989 | branches: `49996·100 = 4.999.600 < 50·100000 = 5.000.000` → abaixo, `toFixed(2)` = `"50.00"` (não < 50), `toFixed(3)` = `"49.996"`. Funções: como em C8 | `['src/lib/**: branches 49.996% abaixo do piso 50%', 'src/lib/**: funcoes 99.996% abaixo do piso 100%']` (ordem de `SCOPE_METRICS`, `:15`) | **M6** (funções sai `99.99633333333333%`), **M7** (branches sai `50.00%`, pois 50.00 < 100) |
| C10 (`@po`) | escopo `linhasEscopoInteiro` `92.99612345678` (13 algarismos significativos), LF 10000000000000 (10^13), LH 9299612345678 | `String(92.99612345678)` = `92.99612345678`: inteiro 92, casas `99612345678` (11), sem expoente, `scale` −11, `[9299612345678, 10^11]`. `9299612345678·100·10^11` = `9299612345678·10^13`: **igual, passa** | `ok true`, `violations = []` | as leituras que deixam o piso **maior** (reprovam no piso): `toPrecision(9)` a `toPrecision(12)` (`92.9961235` a `92.9961234568`), `toFixed(8)` (`92.99612346`), `toFixed(10)` (A04), M9 (`92.996123457`). Medido: `toPrecision(8)` a `(12)` morrem só no AC7 (`run-prec.out`); qual asserção do AC7 derruba cada uma é por conta (direção do arredondamento) |
| C11 (`@po`) | idem C10, LH 9299612345677 | `9299612345677·100·10^11 < 9299612345678·10^13` → abaixo; `value` = 92,99612345677 < 92,99612345678 (sem recusa D4). Mensagem: `toFixed(2)` = `"93.00"` (não < piso), `toFixed(3)` = `"92.996"` < piso | `ok false` e `['src/lib/**: linhasEscopoInteiro 92.996% abaixo do piso 92.99612345678%']` | as leituras que deixam o piso **menor** (aprovam em silêncio um acerto abaixo): **M10** (`toPrecision(6)` = `92.9961`), **A01** (`toPrecision(7)` = `92.99612`), `toPrecision(8)` (`92.996123`) |
| C12 (`@po`) | escopo `linhasEscopoInteiro` `99.9`, LF 41000, LH 40959 | `[999, 10]`. `40959·100·10 = 40.959.000` contra `999·41000 = 40.959.000`: **igual, passa**. Em double, `99.9 * 41000` = `4095900.0000000005` > `40959 * 100` = `4095900` (o double diria "abaixo") | `ok true`, `violations = []` | **A21** (veredito "exato **ou** double": o double diz abaixo, `value` 99,9 não fica abaixo de 99,9 e a recusa D4 sobe) |
| C13 (`@po`) | **arquivo** `src/lib/a.ts` (`porArquivo`: linhas **93**, branches 50, funções 100), lcov LF 10, LH 10, BRF 100000, BRH 49996, FNF 300000, FNH 299989 | linhas 10/10 = 100% ≥ 93, sem violação. Branches e funções como em C9 (`49.996`, `99.996`) | `['src/lib/a.ts: branches 49.996% abaixo do piso 50%', 'src/lib/a.ts: funcoes 99.996% abaixo do piso 100%']` (ordem de `FILE_METRICS`, `:16`) | **A50** (`rule.linhas ?? floor` na medida de toda métrica do arquivo), **A52** (só em funções), **A53** (só em branches): com linhas 93, branches sai `50.00%` e funções `99.99633333333333%`; o AC4 também falha com M5, M12, A51 e A54 a A57 (qual das duas asserções, não separado). Sem ele, A50, A52 e A53 ficam vivas (em todo teste de arquivo com violação de branches ou funções o piso de linhas é `null`) |

### Confirmação contra o plano (linha B-69, `:127`)

Os cinco casos do critério do plano estão certos e foram confirmados por execução: "6/10000000000 e 0/100 contra 7e-8 reprovam" (C1 e C2), "15/10000000000 contra 1.5e-7 passa e 14/10000000000 reprova" (C3 e C4), "10/10 com 10 linhas não carregadas contra 50 passa" (C6) e "arquivo com funções 299989/300000 contra 100 e branches 50 diz '99.996% abaixo do piso 100%'" (C8; o texto completo é `src/lib/a.ts: funcoes 99.996% abaixo do piso 100%`, só no piso **por arquivo**). Ressalvas na seção "Divergências".

### Esboço verificado (versão do `@po`; cópia fora da árvore; não é a implementação, o `@dev` escreve a sua)

O esboço do `@sm` (6 testes) foi rodado pelo `@po` e confere com o que a story dizia (48/48 no arquivo). O `@po` o ajustou: o AC1 passa a afirmar também `ok false`; o AC4 ganha o caso C13; o AC5 afirma também `violations = []` no LH 1; e entra o AC7 (C10 a C12). Acrescentado ao **fim** de `coverage-floor.test.ts`, só com os ajudantes já existentes. Rodado pelo `@po` em cópia `git archive HEAD` de `a020008` (Node 22.23.5): arquivo `tests 49 / pass 49 / fail 0`; da raiz da cópia, `npm test` `tests 1499 / pass 1499 / fail 0` com "Piso de cobertura: OK." (base sem os testes novos: `tests 1492 / pass 1492`, rodada), `npm run lint` e `npm run typecheck` com código 0; `eslint` do arquivo com código 0.

```ts
// REL-FIX-028 (B-69): casos que faltavam depois da REL-FIX-024 (TEST-RF24-01 a 03).
test('REL-FIX-028 AC1 (TEST-RF24-01): piso em notação científica reprova abaixo do piso', () => {
  const message = 'src/lib/**: linhasEscopoInteiro 0.00% abaixo do piso 7e-8%'
  for (const [LH, LF] of [[6, 10000000000], [0, 100]]) {
    const { result } = evaluateScope({ LF, LH }, { linhasEscopoInteiro: 7e-8 })
    assert.equal(result.ok, false)
    assert.deepEqual(result.violations, [message])
  }
})

test('REL-FIX-028 AC2 (TEST-RF24-01): piso com casas e expoente (1.5e-7) passa no piso e reprova um acerto abaixo', () => {
  const atFloor = evaluateScope({ LF: 10000000000, LH: 15 }, { linhasEscopoInteiro: 1.5e-7 }).result
  assert.equal(atFloor.ok, true, atFloor.violations.join('; '))
  assert.deepEqual(atFloor.violations, [])
  assert.deepEqual(evaluateScope({ LF: 10000000000, LH: 14 }, { linhasEscopoInteiro: 1.5e-7 }).result.violations, [
    'src/lib/**: linhasEscopoInteiro 0.00% abaixo do piso 1.5e-7%',
  ])
})

test('REL-FIX-028 AC3 (TEST-RF24-02): arquivo não carregado no denominador, exatamente no piso passa', () => {
  const files = ['src/lib/a.ts', 'src/lib/b.ts']
  const atFloor = evaluateLcovText(record('src/lib/a.ts', { LF: 10, LH: 10 }), files, { linhasEscopoInteiro: 50 }).result
  assert.equal(atFloor.ok, true, atFloor.violations.join('; '))
  assert.deepEqual(atFloor.violations, [])
  assert.deepEqual(evaluateLcovText(record('src/lib/a.ts', { LF: 10, LH: 9 }), files, { linhasEscopoInteiro: 50 }).result.violations, [
    'src/lib/**: linhasEscopoInteiro 45.00% abaixo do piso 50%',
  ])
})

test('REL-FIX-028 AC4 (TEST-RF24-03): mensagem do arquivo usa o piso da própria métrica', () => {
  const file = evaluateCounts(
    'src/lib/a.ts',
    { LF: 10, LH: 10, BRF: 10, BRH: 10, FNF: 300000, FNH: 299989 },
    {},
    { 'src/lib/a.ts': { linhas: null, branches: 50, funcoes: 100 } },
  )
  assert.deepEqual(file.result.violations, ['src/lib/a.ts: funcoes 99.996% abaixo do piso 100%'])
  const withLines = evaluateCounts(
    'src/lib/a.ts',
    { LF: 10, LH: 10, BRF: 100000, BRH: 49996, FNF: 300000, FNH: 299989 },
    {},
    { 'src/lib/a.ts': { linhas: 93, branches: 50, funcoes: 100 } },
  )
  assert.deepEqual(withLines.result.violations, [
    'src/lib/a.ts: branches 49.996% abaixo do piso 50%',
    'src/lib/a.ts: funcoes 99.996% abaixo do piso 100%',
  ])
})

test('REL-FIX-028 AC5 (TEST-RF24-01, Q05): piso 5e-324', () => {
  assert.deepEqual(evaluateScope({ LF: 1, LH: 0 }, { linhasEscopoInteiro: 5e-324 }).result.violations, [
    'src/lib/**: linhasEscopoInteiro 0.00% abaixo do piso 5e-324%',
  ])
  const atLeast = evaluateScope({ LF: 1, LH: 1 }, { linhasEscopoInteiro: 5e-324 }).result
  assert.equal(atLeast.ok, true, atLeast.violations.join('; '))
  assert.deepEqual(atLeast.violations, [])
})

test('REL-FIX-028 AC6 (TEST-RF24-03): mensagem do escopo usa o piso da própria métrica (branches e funções)', () => {
  const scope = evaluateCounts(
    'src/lib/a.ts',
    { LF: 10, LH: 10, BRF: 100000, BRH: 49996, FNF: 300000, FNH: 299989 },
    { branches: 50, funcoes: 100 },
  )
  assert.deepEqual(scope.result.violations, [
    'src/lib/**: branches 49.996% abaixo do piso 50%',
    'src/lib/**: funcoes 99.996% abaixo do piso 100%',
  ])
})

test('REL-FIX-028 AC7 (TEST-RF24-01): piso com 13 algarismos lido inteiro; no piso decide só o exato', () => {
  const floor = 92.99612345678
  const atFloor = evaluateScope({ LF: 10000000000000, LH: 9299612345678 }, { linhasEscopoInteiro: floor }).result
  assert.equal(atFloor.ok, true, atFloor.violations.join('; '))
  assert.deepEqual(atFloor.violations, [])
  assert.deepEqual(evaluateScope({ LF: 10000000000000, LH: 9299612345677 }, { linhasEscopoInteiro: floor }).result.violations, [
    'src/lib/**: linhasEscopoInteiro 92.996% abaixo do piso 92.99612345678%',
  ])
  const doubleWouldFail = evaluateScope({ LF: 41000, LH: 40959 }, { linhasEscopoInteiro: 99.9 }).result
  assert.equal(doubleWouldFail.ok, true, doubleWouldFail.violations.join('; '))
  assert.deepEqual(doubleWouldFail.violations, [])
})
```

### Matriz: caso novo contra mutação (medida pelo `@po` por execução no esboço acima; "morre" = ao menos um teste novo falha)

Antes = suíte atual (42 testes); depois = suíte com os 7 testes novos (49). Diffs de M1 a M12 como na tabela de reprodução; diffs de A01 a A57 na seção "Validação do `@po`".

| Mutação | Antes | Depois | Testes novos que falham | Como falha |
|---|---|---|---|---|
| M1 (Q07, `toFixed(6)`) | 42/42 | 45/49 | AC1, AC2 (C4), AC5, AC7 | veredito (aprova em silêncio) |
| M2 (Q23, escala sem as casas) | 42/42 | 48/49 | **só AC2** (C3) | **exceção**: recusa D4 `piso de cobertura: contagem do lcov grande demais para comparar com exatidão (src/lib/**: linhasEscopoInteiro)` |
| M3 (Q05, denominador em `Number`) | 42/42 | 48/49 | **só AC5** | exceção: `The number Infinity cannot be converted to a BigInt because it is not an integer` |
| M4 (Q25, não carregadas em dobro no veredito) | 42/42 | 48/49 | **só AC3** (C6) | **exceção**: recusa D4 (mesmo texto da M2) |
| M5 (Q14 da `REL-FIX-020`) | 42/42 | 48/49 | **só AC4** | mensagem |
| M6, M7 (espelho no escopo) | 42/42 | 48/49 | **só AC6** | mensagem |
| M8 (`toFixed(12)`) | 42/42 | 48/49 | **só AC5** | veredito |
| M9 (`Math.round(·1e9)/1e9`) | 42/42 | 47/49 | AC5 e AC7 (C10) | veredito |
| M10 (`toPrecision(6)`) | 42/42 | 48/49 | **só AC7** (C11) | veredito (aprova em silêncio) |
| M11 (`rule.linhas ?? floor` em linhas do arquivo) | 42/42 | 49/49 | nenhum | **equivalente** (`rule.linhas` é o próprio `floor` quando a métrica é linhas) |
| M12 | 41/42 | 47/49 | AC4 (e o `REL-FIX-024 AC10` existente) | mensagem |
| A01 (`toPrecision(7)`) | 42/42 | 48/49 | **só AC7** (C11) | veredito |
| A21 (exato **ou** double) | 42/42 | 48/49 | **só AC7** (C12) | exceção (recusa D4) |
| A33 (metade das não carregadas no veredito) | 42/42 | 48/49 | **só AC3** (C7) | veredito (aprova em silêncio) |
| A43 (escopo: piso de linhas na medida de funções) | 42/42 | 48/49 | **só AC6** | mensagem |
| A47 (escopo: maior dos pisos na medida) | 42/42 | 48/49 | **só AC6** | mensagem |
| A50, A52, A53 (arquivo: piso de linhas na medida) | 42/42 | 48/49 | **só AC4** (C13) | mensagem |
| A08, A09 (outras grafias da M2) | 42/42 | 48/49 | **só AC2** | exceção (recusa D4) |
| A03, A04 (`toFixed(8)`, `toFixed(10)`) | 42/42 | 47/49 | AC5 e AC7 | veredito |
| A11 (`BigInt(Math.pow(10, -scale))`) | 42/42 | 48/49 | **só AC5** | exceção |

Vivas depois dos 7 testes novos (residuais declarados; motivo na "Validação do `@po`"): **M11** (equivalente), **A02** (`toPrecision(15)`), **A06** (`String(Number(floor.toPrecision(15)))`), **A07** (dígitos do piso via `Number`), **A10** (controle equivalente do `@po`), **A12** e **A13** (denominador limitado a 10^300 e a 10^30), **A20** (`hit * 100` em `Number`).

## Critérios de Aceitação

Regra comum aos AC1 a AC7: cada caso chama `evaluateScope`, `evaluateLcovText` ou `evaluateCounts` **direto**, sem `try/catch`, sem `assert.throws` e sem `assert.doesNotThrow` em volta; o caso "no piso passa" afirma **as duas coisas**, `ok` igual a `true` e `violations` igual a `[]`, e o caso "abaixo reprova" afirma a lista inteira de `violations` (e, no AC1 e no C11, `ok` igual a `false`). Assim o teste falha tanto quando a mutação muda o veredito quanto quando ela faz o módulo lançar (M2, M4, A21 lançam a recusa D4; M3 lança `RangeError`). O `@qa` deve ver a falha por exceção nesses quatro casos, e é isso que se espera.

1. **AC1 (TEST-RF24-01, reprovação em notação científica; C1, C2):** `evaluateScope({ LF: 10000000000, LH: 6 }, { linhasEscopoInteiro: 7e-8 })` e `evaluateScope({ LF: 100, LH: 0 }, { linhasEscopoInteiro: 7e-8 })` dão `ok false` e `violations` igual a `['src/lib/**: linhasEscopoInteiro 0.00% abaixo do piso 7e-8%']`. Mata M1.
2. **AC2 (TEST-RF24-01, casas e expoente; C3, C4):** com piso `1.5e-7` e LF 10000000000, LH 15 dá `ok true` e `violations` vazio (a recusa da M2 derruba o teste por exceção); LH 14 dá `['src/lib/**: linhasEscopoInteiro 0.00% abaixo do piso 1.5e-7%']`. Mata M2 (só o LH 15), A08, A09 e M1.
3. **AC3 (TEST-RF24-02, arquivo não carregado no piso; C6, C7):** árvore com `src/lib/a.ts` e `src/lib/b.ts` (10 linhas físicas cada, `tenLines`), lcov só com `a.ts` (LF 10, LH 10), piso de escopo `linhasEscopoInteiro` 50: `ok true` e `violations` vazio (a recusa da M4 derruba o teste por exceção). Com LH 9: `['src/lib/**: linhasEscopoInteiro 45.00% abaixo do piso 50%']`. Mata M4 (C6) e A33 (C7).
4. **AC4 (TEST-RF24-03, mensagem do arquivo usa o piso da própria métrica; C8, C13):** (a) `porArquivo` de `src/lib/a.ts` com linhas `null`, branches 50, funções 100, contagens LF 10, LH 10, BRF 10, BRH 10, FNF 300000, FNH 299989: `violations` igual a `['src/lib/a.ts: funcoes 99.996% abaixo do piso 100%']`; (b) linhas **93**, branches 50, funções 100, contagens LF 10, LH 10, BRF 100000, BRH 49996, FNF 300000, FNH 299989: `violations` igual a `['src/lib/a.ts: branches 49.996% abaixo do piso 50%', 'src/lib/a.ts: funcoes 99.996% abaixo do piso 100%']`. Mata M5 (a e b), A50, A52 e A53 (só b).
5. **AC5 (TEST-RF24-01, Q05, piso mínimo representável; C5; D1):** piso `5e-324`: LH 0 de LF 1 reprova com `['src/lib/**: linhasEscopoInteiro 0.00% abaixo do piso 5e-324%']`; LH 1 de LF 1 dá `ok true` e `violations` vazio. Mata M3, M8, M9, A03, A04, A11.
6. **AC6 (TEST-RF24-03, espelho no escopo; C9; D2):** escopo com branches 50 e funções 100 (linhas 0), contagens LF 10, LH 10, BRF 100000, BRH 49996, FNF 300000, FNH 299989: `violations` igual a `['src/lib/**: branches 49.996% abaixo do piso 50%', 'src/lib/**: funcoes 99.996% abaixo do piso 100%']`. Mata M6, M7, A43, A47.
7. **AC7 (TEST-RF24-01, piso lido com todos os algarismos e veredito só pelo exato; C10, C11, C12; D5):** piso `92.99612345678` e LF 10000000000000: LH 9299612345678 dá `ok true` e `violations` vazio; LH 9299612345677 dá `ok false` e `['src/lib/**: linhasEscopoInteiro 92.996% abaixo do piso 92.99612345678%']`. Piso `99.9`, LF 41000, LH 40959 dá `ok true` e `violations` vazio. Mata M10, A01 (C11), M9 e as leituras que arredondam o piso para cima (C10) e A21 (C12).
8. **AC8 (cada mutação morre):** aplicadas, uma por vez e com o módulo restaurado a cada uma, M1 a M10 e A01, A08, A09, A21, A33, A43, A47, A50, A52, A53 (diffs desta story), `coverage-floor.test.ts` fica **vermelho** nos testes da matriz e **verde** com o módulo original; antes dos testes novos todas estavam vivas (42/42). O Dev Agent Record traz, por mutação, a contagem `pass/tests` e o nome do teste que falhou.
9. **AC9 (nenhum teste existente editado):** `git diff -U0 -- web/tests/unit/coverage-floor.test.ts` mostra só linhas `+` (nenhuma `-`), todas depois da linha 1012; os 42 testes atuais seguem passando sem edição, nenhum pulado (`skip`/`todo`) nem afrouxado.
10. **AC10 (arquivos intocados):** `git diff --stat` do trabalho mostra só `web/tests/unit/coverage-floor.test.ts` e esta story; `web/scripts/lib/coverage-floor.mjs`, `web/scripts/check-coverage-floor.mjs` e `web/tests/coverage-floor.json` com diff vazio. Nenhum ajudante, tipo ou `import` novo no nível do arquivo (D4); constantes locais dentro do teste são permitidas.
11. **AC11 (a contagem só cresce):** `grep -c '^test(' web/tests/unit/coverage-floor.test.ts` passa de 42 para **49** e `node --experimental-strip-types --test tests/unit/coverage-floor.test.ts` (dentro de `web/`) reporta `tests 49`, `fail 0`.
12. **AC12 (gate de saída):** da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes, e a saída do `npm test` traz **"Piso de cobertura: OK."** (na cópia do `@po`: 1499 testes); `npm run check:predeploy` recomendado antes de entregar (`.claude/CLAUDE.md`).
13. **AC13 (sem PII e sem efeito colateral):** os testes usam só caminhos sintéticos `src/lib/*.ts` e números; `git status --porcelain` limpo depois de cada mutação e ao fim.

## Mutantes que `@dev` e `@qa` devem matar

M1 a M10 da tabela de reprodução e A01, A08, A09, A21, A33, A43, A47, A50, A52, A53 do ataque do `@po` (diffs exatos na "Validação do `@po`"). As demais do ataque já morrem na suíte atual ou nos testes novos (lista completa na matriz e na validação). Variantes para o `@qa` tentar além delas: trocar o sinal do expoente ou ler o piso com `parseFloat`/`Number(floor)` direto na fração; tupla de branches ou de funções do escopo somando `notLoadedLines` (A36, A37: já morrem, 3 testes antigos cada). **Residuais declarados** (seguem vivos; motivo na "Validação do `@po`"): M11 e A10 (equivalentes), A02, A06, A07, A12, A13 e A20.

## Tarefas

- [x] Ler `.claude/CLAUDE.md`, `web/AGENTS.md`, esta story inteira (inclusive "Validação do `@po`" e "Decisões do `@po`") e o gate da `REL-FIX-024` (`:143-239`).
- [x] Criar cópia `git archive HEAD` fora da árvore e confirmar a base: `tests 42 / pass 42` no arquivo.
- [x] Escrever AC1 (C1, C2), verde; aplicar M1, vermelho; restaurar.
- [x] Escrever AC2 (C3, C4), verde; aplicar M2 (vermelho **só em C3**, por exceção; anotar), A08, A09 e M1; restaurar.
- [x] Escrever AC3 (C6, C7), verde; aplicar M4 (vermelho por exceção em C6) e A33 (vermelho em C7); restaurar.
- [x] Escrever AC4 (C8, C13), verde; aplicar M5, A50, A52, A53, vermelho; restaurar.
- [x] Escrever AC5 (C5), verde; aplicar M3, M8, M9, A03, A04, A11, vermelho; restaurar.
- [x] Escrever AC6 (C9), verde; aplicar M6, M7, A43, A47, vermelho; restaurar.
- [x] Escrever AC7 (C10, C11, C12), verde; aplicar M10, A01, M9 e A21, vermelho; restaurar.
- [x] Conferir que M11, A02, A06, A07, A12, A13 e A20 seguem vivas (só anotar no Dev Agent Record; não é defeito).
- [x] Conferir AC9 e AC10 por `git diff -U0` e `git diff --stat`; contar os testes (AC11: 49).
- [x] Rodar da raiz `npm run lint`, `npm run typecheck`, `npm test` (procurar "Piso de cobertura: OK.").
- [x] Marcar as caixas, preencher a File List e o Dev Agent Record (mutações com a saída `pass/tests` e o teste que falhou).

## Riscos

1. **Teste que passa pela razão errada.** M2, M4 e A21 não viram "veredito errado", viram **exceção** (recusa D4); a M3 vira `RangeError`. O teste deve **deixar a exceção subir** (nada de `try/catch`, `assert.throws` ou `assert.doesNotThrow` aqui) e afirmar o veredito (`ok true` e `violations = []`), como manda a regra comum dos ACs. Os casos falham por exceção nessas mutações, e é isso que o `@qa` deve ver.
2. **Mensagem `0.00%` parece estranha.** Para piso `7e-8` a frase fica `0.00% abaixo do piso 7e-8%`: é o comportamento certo de `formatBelowFloor` (`:194-201`; `"0.00"` já é menor que o piso). Não "melhorar" a mensagem nesta story.
3. **Testes frágeis a mudança de mensagem futura.** Prender mensagens literais é intencional (a `REL-FIX-020` e a `024` já fazem); se a mensagem mudar, é de propósito e o teste deve ser editado na story que a muda.
4. **Tentação de tocar o módulo.** Qualquer diff em `coverage-floor.mjs` reprova o AC10. Se o `@dev` achar um defeito de verdade, abre achado, não corrige aqui.
5. **`tests/unit/**` entra no `npm test` por glob** (`run-unit-tests.mjs`): o arquivo de teste é o mesmo, nenhuma lista manual a atualizar.

## Fora de escopo

- Qualquer mudança em `coverage-floor.mjs`, `check-coverage-floor.mjs`, `coverage-floor.json`, no runner ou no CI.
- Os residuais declarados pelo `@po` (M11, A10, A02, A06, A07, A12, A13, A20; ver "Validação do `@po`"); os 5 equivalentes do gate (S-M16c, S-D3, Q09, Q10, Q13) e INFO-RF24-xx/DOC-RF24-01 (a DOC-RF24-01 é do `@po`).
- INFO-RF20-01, 03, 04 e 06 (aceitos no gate da `REL-FIX-020`).
- Teste pelo CLI para os casos novos (o veredito e a mensagem são os mesmos do módulo; os de CLI já existem na `AC9` da `024`).
- Editar o plano, os gates ou `.aiox-core/`.

## Não conferido (registro do `@sm`; o que o `@po` conferiu depois está anotado)

- **CI e `lint`/`typecheck` da árvore inteira com os testes novos:** só medi `eslint` do arquivo de teste e `tsc --noEmit` (sem saída) e `node scripts/run-unit-tests.mjs` na **cópia**; o `npm run lint` completo não foi rodado. *(`@po`: `npm run lint`, `npm run typecheck` e `npm test` da raiz da cópia rodados com os 7 testes, código 0, 1499/1499.)*
- **Contagem da base completa:** `npm test` da cópia **com** os 6 testes novos deu 1498; a base sem eles seria 1492 por conta (1498 − 6), mas **não rodei a base completa**. *(`@po`: base rodada, 1492/1492.)*
- **Os scripts de mutação do `@qa`** (`live.out`, `q14.out`, citados no gate `:198-199`, `:235`) não estão nesta árvore: refiz cada mutação por diff próprio. O diff do M3 (Q05) é formulação minha; M1, M2, M4 e M5 seguem a descrição do gate, mas o texto exato do `@qa` pode diferir (o efeito medido é o descrito no gate).
- **A afirmação de 14.329.087 casos sem divergência** é do gate; não a refiz.
- **Plataformas diferentes de Linux/Node 22.23.5** (o CI usa a versão de `.github/workflows/ci.yml`; não conferi se `toFixed` e `String(5e-324)` são idênticos em outras versões do Node, embora seja comportamento padrão do ECMAScript).
- **Efeito de `M10` com pisos de 7 ou mais algarismos** (ex.: `92.99612`): não executei. *(`@po`: executado com `92.99612345678`; a M10 morre no C11.)*

## Invariantes respeitados

Conferidos contra `.claude/CLAUDE.md`: (1) **migrations append-only**: nenhuma migration tocada; (2) **tenancy por `clinic_id`**: sem dado clínico, sem rota, sem banco; (3) **service role**: não usada; (4) **cron**: não tocado; (5) **calculadoras não homologadas**: não tocadas; (6) **produção**: sem runbook nem produção envolvidos, nenhum push; (7) **sem PII**: lcov e árvores sintéticas, só caminhos `src/lib/*.ts` e números. Constituição: Artigo III (story antes do trabalho), IV (cada caso e cada número desta story vem do plano, do gate ou de execução) e V (gate de saída verde).

## Divergências entre a linha B-69 do plano e o código desta árvore

1. **Todos os casos numéricos do plano estão corretos** e foram reproduzidos pelo módulo real (C1 a C4, C6, C8).
2. **"14/10000000000 reprova" não mata a Q23** (a mutação também reprova, com a mesma mensagem). Quem mata a Q23 é só o "15/10000000000 passa". O 14 mata a Q07 e fixa o outro lado do limite.
3. **"10/10 com 10 linhas não carregadas contra 50 passa" mata a Q25 por exceção**, não por veredito errado (a mutação vira recusa D4). O plano diz "cada caso mata a mutação citada": vale, mas a falha do mutante é uma exceção.
4. **O plano não cita a Q05** (piso `5e-324` vira `RangeError`), embora o gate a liste dentro do TEST-RF24-01 (`:211-213`). Nenhum dos casos do plano a mata: proposta AC5 (D1).
5. **O caso de funções do plano (299989/300000 contra 100 e branches 50) é do piso por arquivo** (`:313-315`). A mesma família tem o espelho no **escopo** (`:279-281`), que o plano não cita, e que **sobrevive** (M6, M7; medido): proposta AC6 (D2).
6. **"Código atual certo (referência independente, 0 divergências)"**: conferido por leitura de `:203-223`; o `@sm` não refez a varredura, apenas as contas dos casos desta story.
7. O plano diz "nenhum teste existente editado": confirmado como possível (todos os ajudantes são reaproveitados sem edição; os 6 testes entram no fim do arquivo).
8. *(`@po`)* O critério do plano, mesmo com o AC5 e o AC6, deixava vivas M10, A01, A21, A50, A52 e A53 (medido); o `@po` acrescentou C10 a C13 (AC4 e AC7). Texto corrigido do critério em "Texto proposto para o plano".

## Decisões abertas para o @po (propostas do `@sm`; decididas em "Decisões do `@po`")

| # | Decisão | Proposta do `@sm` | Motivo |
|---|---|---|---|
| D1 | Incluir **AC5** (piso `5e-324`, mata M3/Q05 e as M8/M9) mesmo ele não estando no critério do plano? | **Sim** | O gate lista a Q05 dentro do TEST-RF24-01 (`:211-213`); sem o AC5, o item não fecha. Custo: um teste de 6 linhas. Se o `@po` preferir cortar, a Q05 vira achado residual explícito |
| D2 | Incluir **AC6** (espelho no escopo, M6 e M7)? | **Sim** | Mesma família da Q14 (TEST-RF24-03), duas mutações vivas por execução, um teste de 8 linhas. Sem ele, o item B-69 fecha só o lado do arquivo |
| D3 | Seis testes novos (um por AC, nome `REL-FIX-028 ACn (TEST-RF24-0x)`) ou agrupar? | **Seis testes separados** | Cada um falha sozinho e aponta a mutação; segue o padrão da `024` (`AC1`...`AC11`) |
| D4 | O `@dev` pode acrescentar um ajudante novo? | **Não; usar só os existentes** (`evaluateScope`, `evaluateLcovText`, `evaluateCounts`, `record`) | AC8 proíbe editar o existente; um ajudante novo aumenta a superfície sem necessidade (o esboço roda sem ele) |
| D5 | Aceitar M10 (`toPrecision(6)`) como residual vivo? | **Aceitar** | Só difere para pisos com 7 ou mais algarismos significativos; os reais têm no máximo 3 (inteiros de 84 a 100); `isThreshold` (`:26-28`) não limita casas, então fica anotado, não corrigido. Se o `@po` quiser fechar: um caso com piso de 7 algarismos (ex.: `92.99612`), a calcular e executar pelo `@sm` |
| D6 | Estimativa | **Manter 0,1 d** | 6 testes curtos, esboço já verificado em cópia; as 9 aplicações de mutação são mecânicas |
| D7 | Manter C7 (LH 9, reprova) em AC3 mesmo sem matar mutação a mais? | **Manter** | Fixa o outro lado do limite no mesmo teste, sem custo; se o `@po` quiser só o necessário, cortar |

## Texto proposto para o plano (do `@sm`, superado)

Superado pelo texto do `@po` em "Texto proposto para o plano", abaixo.

**Estado "em rascunho"** (acrescentar no começo da descrição da linha B-69, `docs/plano-conclusao-2026-12.md:127`): "Story `REL-FIX-028` (Draft, `@sm`, 2026-12-07): reproduzidas por execução, em cópia, as cinco mutações vivas do gate da `REL-FIX-024` (Q07, Q23, Q25, Q14 da `REL-FIX-020` e a Q05) e mais duas do espelho no escopo, todas com a suíte atual 42/42 verde; 6 testes novos matam as sete; casos do critério confirmados contra o módulo; o critério ganha dois casos (piso `5e-324` e o espelho de mensagens no escopo, D1 e D2 do `@po`)."

**Estado "Concluída"** (depois do merge, a preencher com os números do CI): "Story `REL-FIX-028` Done (GO do `@po`, gate do `@qa` PASS; PR #<n>, merge `<hash>`; CI do PR run `<id>`: <N> testes, 'Piso de cobertura: OK.'). Só testes: 6 testes novos em `coverage-floor.test.ts` (42 → 48), módulo, CLI e `coverage-floor.json` intocados; as sete mutações (Q07, Q23, Q05, Q25, Q14 da `REL-FIX-020`, e as duas do escopo) mortas, 42/42 antes e vermelho agora; fecha `TEST-RF24-01`, `TEST-RF24-02` e `TEST-RF24-03`, e com isso o `TEST-RF20-01` da `REL-FIX-020`. Anotar o fechamento nos gates da `REL-FIX-024` e da `REL-FIX-020`."

## Validação do `@po`

**Veredito: GO, 8/10** (2026-12-07, Pax). Story só de teste, bem levantada: as afirmações centrais do `@sm` conferem por execução. O ataque (42 mutações vizinhas, A01 a A57) achou **seis mutações vivas depois dos 6 testes do `@sm`** que custam uma asserção cada para matar (M10, que o `@sm` propunha aceitar, e A01, A21, A50, A52, A53); o `@po` acrescentou os casos C10 a C13 e o AC7, reescreveu ACs, matriz, mutantes e tarefas. Restam oito vivas, todas declaradas abaixo como residuais com motivo.

### Checklist de 10 pontos (`validate-next-story`, `.claude/rules/story-lifecycle.md`)

| # | Ponto | Resultado | Nota |
|---|---|---|---|
| 1 | Título claro e objetivo | PASS | Diz o que é (testes) e de onde vem (`REL-FIX-024`) |
| 2 | Descrição completa | PASS | Problema em linguagem simples e no código, com linhas conferidas (`:203-223`, `:252`, `:278-281`, `:313-315`) |
| 3 | ACs testáveis | PARCIAL (corrigido pelo `@po`) | O AC1 pedia `ok false` mas o esboço não afirmava; o AC5 afirmava só `ok` no LH 1; faltava a regra de afirmar o veredito para que a exceção derrube o teste. Reescritos |
| 4 | Escopo (dentro e fora) | PASS | Módulo, CLI e `coverage-floor.json` intocados; fora de escopo listado |
| 5 | Dependências | PASS | `REL-FIX-024` Done no `main` (`5d72932`), conferido |
| 6 | Estimativa | PASS | 0,1 d, mantida (D6) |
| 7 | Valor | PASS | Vermelho imediato se alguém "simplificar" o veredito ou as mensagens |
| 8 | Riscos | PASS | O risco 1 (falha por exceção) é o central e está certo |
| 9 | Critério de pronto | PASS | Gate de saída `lint`, `typecheck`, `test` e contagem 42 → 49 |
| 10 | Alinhamento com o plano | PARCIAL | Divergências com a linha B-69 bem achadas pelo `@sm` (Q05, espelho no escopo, "14 não mata a Q23", morte por exceção), mas a tabela de casos não fechava a família: seis vivas a mais (abaixo). Corrigido na story; texto do plano proposto |

Executor `@dev`, gate `@qa` (diferentes; padrão do projeto em `.claude/CLAUDE.md`, que manda o `@qa` fazer o gate). Sem UI, sem segurança nova, sem banco: pontos 3 e 6 do `validate-next-story` (UI, segurança) não se aplicam. CodeRabbit: não se aplica a story só de teste sem código de produção (não rodado).

### Conferido por execução

Cópia `git archive HEAD` de `a020008` (`local/b69`) fora da árvore, `web/node_modules` por link, Node 22.23.5. Evidências em `/tmp/claude-0/s/414586641564/scratchpad/po-b69/` (`harness.mjs`, `mutations.mjs`, `run-sm.out`/`.json`, `run-po.out`/`.json`, `a20.mjs`, `search.mjs`, `npmtest-base.out`, `npmtest-po.out`, `run-prec.out`). O módulo foi restaurado depois de cada mutação; `git status --porcelain` do worktree vazio ao fim de cada rodada.

1. **Base:** `coverage-floor.test.ts` `tests 42 / pass 42 / fail 0`; `grep -c '^test('` = 42; arquivo com 1012 linhas.
2. **M1 a M12 na suíte atual:** M1 a M11 vivas (42/42); M12 morre (41/42, `REL-FIX-024 AC10`). Confere com a story. Os diffs da story foram aplicados como escritos (o M3 é formulação do `@sm`; o efeito é o descrito no gate `:211-213`).
3. **Esboço do `@sm` (6 testes):** 48/48; matriz do `@sm` confere linha a linha (M1 em AC1, AC2, AC5; M2 só AC2; M3 só AC5; M4 só AC3; M5 só AC4; M6 e M7 só AC6; M8 e M9 só AC5); M10 e M11 vivas.
4. **Contas C1 a C9 refeitas** em `BigInt` (`[num, den]` pela mesma regra de `:205-208`) e contra o módulo real: todas conferem, inclusive as mensagens literais (`0.00%`, `45.00%`, `99.996%`, `49.996%`) e `99.99633333333333` para `299989/300000·100`.
5. **Morte por exceção:** M2 (C3) e M4 (C6) derrubam o teste com a recusa D4 `piso de cobertura: contagem do lcov grande demais para comparar com exatidão (src/lib/**: linhasEscopoInteiro)`; M3 com `The number Infinity cannot be converted to a BigInt because it is not an integer`. Isso só acontece porque o caso chama o módulo direto e afirma `ok true`; um `try/catch` ou `assert.doesNotThrow` mudaria a natureza da prova. **Decisão do `@po`:** o teste afirma o veredito (`ok` e `violations = []`) e deixa a exceção subir; escrito como regra comum nos ACs.
6. **Esboço do `@po` (7 testes):** 49/49 no arquivo; `npm test` da raiz `1499/1499` com "Piso de cobertura: OK." (base sem os testes novos: `1492/1492`, rodada, confirma a conta do `@sm`); `npm run lint` e `npm run typecheck` com código 0.
7. **M10 residual?** Não: morre no C11 (`toPrecision(6)` lê `92.9961`, aprova em silêncio `9299612345677/10^13`).

### Ataque à tabela de casos (mutações vizinhas, rodadas pelo `@po`)

Para cada uma: suíte atual, suíte com os 6 testes do `@sm` e suíte com os 7 do `@po`. Os nomes `AC3` sem prefixo são os testes da `ITER-004` já existentes.

| Id | O que muda | Diff (trecho original → mutado, único no módulo) | Suíte atual (42) | Com os 6 do `@sm` (48) | Com os 7 do `@po` (49): testes que falham |
|---|---|---|---|---|---|
| A01 | toPrecision(7) | `.exec(String(floor))` → `.exec(floor.toPrecision(7))` | 42/42 | 48/48 | 48/49: REL-FIX-028 AC7 |
| A02 | toPrecision(15) | `.exec(String(floor))` → `.exec(floor.toPrecision(15))` | 42/42 | 48/48 | 49/49: nenhum |
| A03 | toFixed(8) | `.exec(String(floor))` → `.exec(floor.toFixed(8))` | 42/42 | 47/48 | 47/49: REL-FIX-028 AC5, REL-FIX-028 AC7 |
| A04 | toFixed(10) | `.exec(String(floor))` → `.exec(floor.toFixed(10))` | 42/42 | 47/48 | 47/49: REL-FIX-028 AC5, REL-FIX-028 AC7 |
| A05 | toFixed(20) | `.exec(String(floor))` → `.exec(floor.toFixed(20))` | 41/42 | 46/48 | 46/49: REL-FIX-024 AC5, REL-FIX-028 AC5, REL-FIX-028 AC7 |
| A06 | String(Number(toPrecision(15))) | `.exec(String(floor))` → `.exec(String(Number(floor.toPrecision(15))))` | 42/42 | 48/48 | 49/49: nenhum |
| A07 | dígitos via Number | `const digits = BigInt(integer + fraction)` → `const digits = BigInt(Number(integer + fraction))` | 42/42 | 48/48 | 49/49: nenhum |
| A08 | escala +1 só com casas e expoente | `const scale = Number(exponent) - fraction.length` → `const scale = Number(exponent) - fraction.length + (fraction.length > 0 && exponent !== '0' ? 1 : 0)` | 42/42 | 47/48 | 48/49: REL-FIX-028 AC2 |
| A09 | escala: com expoente ignora casas (outra grafia da M2) | `const scale = Number(exponent) - fraction.length` → `const scale = exponent === '0' ? -fraction.length : Number(exponent)` | 42/42 | 47/48 | 48/49: REL-FIX-028 AC2 |
| A10 | controle equivalente | `const scale = Number(exponent) - fraction.length` → `const scale = Number(exponent) - fraction.length - (Number(exponent) < 0 ? 0 : 0)` | 42/42 | 48/48 | 49/49: nenhum |
| A11 | den por Math.pow | `return scale >= 0 ? [digits * 10n ** BigInt(scale), 1n] : [digits, 10n ** BigInt(-scale)]` → `return scale >= 0 ? [digits * 10n ** BigInt(scale), 1n] : [digits, BigInt(Math.pow(10, -scale))]` | 42/42 | 47/48 | 48/49: REL-FIX-028 AC5 |
| A12 | den limitado a 10^300 | `return scale >= 0 ? [digits * 10n ** BigInt(scale), 1n] : [digits, 10n ** BigInt(-scale)]` → `` return scale >= 0 ? [digits * 10n ** BigInt(scale), 1n] : [digits, BigInt(`1${"0".repeat(Math.min(-scale, 300))}`)] `` | 42/42 | 48/48 | 49/49: nenhum |
| A13 | den limitado a 10^30 | `return scale >= 0 ? [digits * 10n ** BigInt(scale), 1n] : [digits, 10n ** BigInt(-scale)]` → `return scale >= 0 ? [digits * 10n ** BigInt(scale), 1n] : [digits, 10n ** BigInt(Math.min(-scale, 30))]` | 42/42 | 48/48 | 49/49: nenhum |
| A20 | hit*100 em Number | `const below = BigInt(hit) * 100n * den < num * BigInt(found)` → `const below = BigInt(hit * 100) * den < num * BigInt(found)` | 42/42 | 48/48 | 49/49: nenhum |
| A21 | exato OU double | `const below = BigInt(hit) * 100n * den < num * BigInt(found)` → `const below = BigInt(hit) * 100n * den < num * BigInt(found) \|\| hit * 100 < floor * found` | 42/42 | 48/48 | 48/49: REL-FIX-028 AC7 |
| A22 | comparação final em Number | `const below = BigInt(hit) * 100n * den < num * BigInt(found)` → `const below = Number(BigInt(hit) * 100n * den) < Number(num * BigInt(found))` | 40/42 | 46/48 | 47/49: REL-FIX-024 AC8, REL-FIX-024 reforço |
| A23 | D4 com <= | `if (below && !(value < floor)) throw new Error(refusal)` → `if (below && !(value <= floor)) throw new Error(refusal)` | 40/42 | 46/48 | 47/49: REL-FIX-024 AC8, REL-FIX-024 reforço |
| A24 | D3 só no hit | `if (!Number.isSafeInteger(hit) \|\| !Number.isSafeInteger(found)) throw new Error(refusal)` → `if (!Number.isSafeInteger(hit)) throw new Error(refusal)` | 41/42 | 47/48 | 48/49: REL-FIX-024 AC7 |
| A30 | não carregadas zero vezes | `linhasEscopoInteiro: [sum.LH, sum.LF + notLoadedLines]` → `linhasEscopoInteiro: [sum.LH, sum.LF]` | 40/42 | 45/48 | 46/49: AC3, REL-FIX-028 AC3 |
| A31 | conta arquivos, não linhas | `linhasEscopoInteiro: [sum.LH, sum.LF + notLoadedLines]` → `linhasEscopoInteiro: [sum.LH, sum.LF + notLoaded.length]` | 41/42 | 46/48 | 47/49: AC3, REL-FIX-028 AC3 |
| A32 | não carregadas também no hit | `linhasEscopoInteiro: [sum.LH, sum.LF + notLoadedLines]` → `linhasEscopoInteiro: [sum.LH + notLoadedLines, sum.LF + notLoadedLines]` | 40/42 | 45/48 | 46/49: AC3, REL-FIX-028 AC3 |
| A33 | metade das não carregadas | `linhasEscopoInteiro: [sum.LH, sum.LF + notLoadedLines]` → `linhasEscopoInteiro: [sum.LH, sum.LF + Math.floor(notLoadedLines / 2)]` | 42/42 | 47/48 | 48/49: REL-FIX-028 AC3 |
| A34 | uma a mais | `linhasEscopoInteiro: [sum.LH, sum.LF + notLoadedLines]` → `linhasEscopoInteiro: [sum.LH, sum.LF + notLoadedLines + 1]` | 31/42 | 35/48 | 35/49: AC3, REL-FIX-013 AC1, REL-FIX-020 AC6, REL-FIX-020 AC13, REL-FIX-024 AC1, REL-FIX-024 AC4, REL-FIX-024 AC5, REL-FIX-024 AC7, REL-FIX-024 AC8, REL-FIX-024 AC9, REL-FIX-024 AC10, REL-FIX-028 AC2, REL-FIX-028 AC3, REL-FIX-028 AC7 |
| A35 | max em vez de soma | `linhasEscopoInteiro: [sum.LH, sum.LF + notLoadedLines]` → `linhasEscopoInteiro: [sum.LH, Math.max(sum.LF, notLoadedLines)]` | 41/42 | 46/48 | 47/49: AC3, REL-FIX-028 AC3 |
| A36 | branches do escopo com não carregadas (item c) | `branches: [sum.BRH, sum.BRF], funcoes: [sum.FNH, sum.FNF] }[metric] ⏎ if (value === null` → `branches: [sum.BRH, sum.BRF + notLoadedLines], funcoes: [sum.FNH, sum.FNF] }[metric] ⏎ if (value === null` | 39/42 | 45/48 | 46/49: AC3 |
| A37 | funções do escopo com não carregadas (item c) | `branches: [sum.BRH, sum.BRF], funcoes: [sum.FNH, sum.FNF] }[metric] ⏎ if (value === null` → `branches: [sum.BRH, sum.BRF], funcoes: [sum.FNH, sum.FNF + notLoadedLines] }[metric] ⏎ if (value === null` | 39/42 | 45/48 | 46/49: AC3 |
| A40 | escopo: piso de funções na medida, toda métrica | `${scope}: ${metric} ${formatBelowFloor(value, floor)} abaixo do piso ${floor}%` → `${scope}: ${metric} ${formatBelowFloor(value, rule.funcoes ?? floor)} abaixo do piso ${floor}%` | 40/42 | 45/48 | 46/49: AC3, REL-FIX-028 AC6 |
| A41 | escopo: piso de branches na medida, toda métrica | `${scope}: ${metric} ${formatBelowFloor(value, floor)} abaixo do piso ${floor}%` → `${scope}: ${metric} ${formatBelowFloor(value, rule.branches ?? floor)} abaixo do piso ${floor}%` | 39/42 | 44/48 | 45/49: AC3, REL-FIX-020 AC2, REL-FIX-028 AC6 |
| A42 | escopo: piso de linhas na medida, toda métrica (Q13) | `${scope}: ${metric} ${formatBelowFloor(value, floor)} abaixo do piso ${floor}%` → `${scope}: ${metric} ${formatBelowFloor(value, rule.linhasEscopoInteiro ?? floor)} abaixo do piso ${floor}%` | 41/42 | 46/48 | 47/49: REL-FIX-024 AC10, REL-FIX-028 AC6 |
| A43 | escopo: piso de linhas na medida de funções | `${scope}: ${metric} ${formatBelowFloor(value, floor)} abaixo do piso ${floor}%` → `${scope}: ${metric} ${formatBelowFloor(value, metric === 'funcoes' ? rule.linhasEscopoInteiro ?? floor : floor)} abaixo do piso ${floor}%` | 42/42 | 47/48 | 48/49: REL-FIX-028 AC6 |
| A44 | escopo: piso de funções no texto do piso | `${scope}: ${metric} ${formatBelowFloor(value, floor)} abaixo do piso ${floor}%` → `${scope}: ${metric} ${formatBelowFloor(value, floor)} abaixo do piso ${rule.funcoes ?? floor}%` | 40/42 | 45/48 | 46/49: AC3, REL-FIX-028 AC6 |
| A45 | escopo: piso de branches no texto do piso | `${scope}: ${metric} ${formatBelowFloor(value, floor)} abaixo do piso ${floor}%` → `${scope}: ${metric} ${formatBelowFloor(value, floor)} abaixo do piso ${rule.branches ?? floor}%` | 39/42 | 44/48 | 45/49: AC3, REL-FIX-020 AC2, REL-FIX-028 AC6 |
| A46 | escopo: medida formatada contra 100 | `${scope}: ${metric} ${formatBelowFloor(value, floor)} abaixo do piso ${floor}%` → `${scope}: ${metric} ${formatBelowFloor(value, 100)} abaixo do piso ${floor}%` | 32/42 | 37/48 | 37/49: REL-FIX-020 AC1, REL-FIX-020 AC2, REL-FIX-020 AC7, REL-FIX-020 AC8, REL-FIX-020 AC12, REL-FIX-020 AC13, REL-FIX-024 AC9, REL-FIX-024 AC10, REL-FIX-024 AC11, REL-FIX-028 AC6, REL-FIX-028 AC7 |
| A47 | escopo: maior piso | `${scope}: ${metric} ${formatBelowFloor(value, floor)} abaixo do piso ${floor}%` → `${scope}: ${metric} ${formatBelowFloor(value, Math.max(floor, rule.branches ?? 0, rule.funcoes ?? 0))} abaixo do piso ${floor}%` | 42/42 | 47/48 | 48/49: REL-FIX-028 AC6 |
| A50 | arquivo: piso de linhas na medida, toda métrica | `${file}: ${metric} ${formatBelowFloor(value, floor)} abaixo do piso ${floor}%` → `${file}: ${metric} ${formatBelowFloor(value, rule.linhas ?? floor)} abaixo do piso ${floor}%` | 42/42 | 48/48 | 48/49: REL-FIX-028 AC4 |
| A51 | arquivo: piso de funções na medida de branches | `${file}: ${metric} ${formatBelowFloor(value, floor)} abaixo do piso ${floor}%` → `${file}: ${metric} ${formatBelowFloor(value, metric === 'branches' ? rule.funcoes ?? floor : floor)} abaixo do piso ${floor}%` | 41/42 | 47/48 | 47/49: REL-FIX-024 AC10, REL-FIX-028 AC4 |
| A52 | arquivo: piso de linhas na medida de funções | `${file}: ${metric} ${formatBelowFloor(value, floor)} abaixo do piso ${floor}%` → `${file}: ${metric} ${formatBelowFloor(value, metric === 'funcoes' ? rule.linhas ?? floor : floor)} abaixo do piso ${floor}%` | 42/42 | 48/48 | 48/49: REL-FIX-028 AC4 |
| A53 | arquivo: piso de linhas na medida de branches | `${file}: ${metric} ${formatBelowFloor(value, floor)} abaixo do piso ${floor}%` → `${file}: ${metric} ${formatBelowFloor(value, metric === 'branches' ? rule.linhas ?? floor : floor)} abaixo do piso ${floor}%` | 42/42 | 48/48 | 48/49: REL-FIX-028 AC4 |
| A54 | arquivo: piso de branches no texto do piso | `${file}: ${metric} ${formatBelowFloor(value, floor)} abaixo do piso ${floor}%` → `${file}: ${metric} ${formatBelowFloor(value, floor)} abaixo do piso ${rule.branches ?? floor}%` | 40/42 | 45/48 | 46/49: AC3, REL-FIX-024 AC10, REL-FIX-028 AC4 |
| A55 | arquivo: piso de linhas no texto do piso | `${file}: ${metric} ${formatBelowFloor(value, floor)} abaixo do piso ${floor}%` → `${file}: ${metric} ${formatBelowFloor(value, floor)} abaixo do piso ${rule.linhas ?? floor}%` | 41/42 | 47/48 | 47/49: AC3, REL-FIX-028 AC4 |
| A56 | arquivo: medida formatada contra 100 | `${file}: ${metric} ${formatBelowFloor(value, floor)} abaixo do piso ${floor}%` → `${file}: ${metric} ${formatBelowFloor(value, 100)} abaixo do piso ${floor}%` | 39/42 | 45/48 | 45/49: REL-FIX-020 AC4, REL-FIX-020 AC8, REL-FIX-024 AC10, REL-FIX-028 AC4 |
| A57 | arquivo: maior piso | `${file}: ${metric} ${formatBelowFloor(value, floor)} abaixo do piso ${floor}%` → `${file}: ${metric} ${formatBelowFloor(value, Math.max(floor, rule.branches ?? 0, rule.funcoes ?? 0))} abaixo do piso ${floor}%` | 41/42 | 47/48 | 47/49: REL-FIX-024 AC10, REL-FIX-028 AC4 |

**Vivas depois dos 6 testes do `@sm`, e o que o `@po` decidiu:**

| Mutação | Decisão | Motivo |
|---|---|---|
| M10 (`toPrecision(6)`), A01 (`toPrecision(7)`) | **Caso novo** (C11, AC7) | Aprovam em silêncio um acerto abaixo do piso de 13 algarismos; uma asserção |
| A21 (exato **ou** double) | **Caso novo** (C12, AC7) | "Cinto e suspensório" plausível; no piso `99.9` com 41000 o double diz abaixo e o módulo passaria a recusar uma medida que está no piso; uma asserção |
| A50, A52, A53 (arquivo: piso de linhas na medida) | **Caso novo** (C13, AC4) | Mesma família da Q14 (TEST-RF24-03); vivas porque todo teste de arquivo com violação de branches ou funções tem piso de linhas `null` |
| A33 (metade das não carregadas no veredito) | Já morre no **C7** (a D7 mantém o C7) | Aprova em silêncio 9/20 contra 50 |
| M11, A10 | **Residual (equivalente)** | M11: quando a métrica é linhas, `rule.linhas` é o próprio `floor`. A10: subtrai 0 (controle do `@po`) |
| A02 (`toPrecision(15)`), A06 (`String(Number(floor.toPrecision(15)))`) | **Residual** | Só diferem para piso com 16 ou 17 algarismos significativos; separar exige medida entre o piso e o piso arredondado (largura de ordem 10^-14 ponto percentual perto de 93), com contagens perto de 10^15, junto da recusa D4. **Não medido** se existe par seguro que separa. Pisos reais: inteiros de 84 a 100 |
| A07 (dígitos do piso via `Number`) | **Residual** | Só difere quando os dígitos do piso passam de 2^53 (16 ou 17 algarismos); mesmo motivo da A02. Não medido |
| A12 (denominador limitado a 10^300) | **Residual (equivalente no domínio)** | Só toca piso abaixo de 10^-283 %: com `hit ≥ 1` e `found` seguro, `100·hit·10^300` é sempre maior que `num·found` (num < 10^17, found < 2^53), e com `hit = 0` reprova nos dois; por conta, não medido além da suíte |
| A13 (denominador limitado a 10^30) | **Residual** | Só toca piso com `scale < -30` (abaixo de ~10^-13 %), lê o piso **maior** (erra para reprovar a mais ou recusar, nunca para aprovar) e só com `found` perto de 10^15; por conta, não medido |
| A20 (`hit * 100` em `Number`) | **Residual** | Só difere com `hit` acima de 2^53/100 (≈ 9·10^13 linhas). Medido: `LF 9007199254740985`, `LH 8376695306909116`, piso 93: o código **recusa** pela D4 e o mutante aprova (`ok true`). É o único que aprova errado, mas só na faixa que o código já recusa por não conseguir comparar, com contagens ordens de grandeza acima de qualquer lcov real; matar exige outro teste com `assert.throws` e contagens perto de 2^53, como o reforço da `024`. Baixa prioridade: declarado, não testado |

### Não conferido pelo `@po`

- CI do GitHub e `npm run check:predeploy` com os testes novos (só `lint`, `typecheck` e `test` na cópia).
- A varredura do `@qa` de 14.329.087 casos (é do gate; não refeita).
- Se A02, A06, A07 e A13 têm par de contagens seguras que as separa (conta indica faixa estreita; não procurado por execução).
- Comportamento de `String(5e-324)`, `toFixed` e `toPrecision` em versões do Node diferentes de 22.23.5 (é ECMAScript padrão; não rodado).

## Decisões do `@po`

| # | Decisão | Motivo |
|---|---|---|
| D1 | **Sim, AC5 entra** (piso `5e-324`) | O gate põe a Q05 dentro do TEST-RF24-01 (`:211-213`); sem ela o item não fecha. Seis linhas; mata também M8, M9, A03, A04, A11 |
| D2 | **Sim, AC6 entra** (espelho no escopo) | M6, M7, A43 e A47 vivas e só ele as mata; mesma família da Q14 |
| D3 | **Testes separados, agora 7** (`REL-FIX-028 AC1` a `AC7`, com o achado no nome) | Cada falha aponta o caso; padrão da `024`. O C13 fica dentro do AC4 (mesma pergunta: piso da métrica do arquivo) |
| D4 | **Só os ajudantes existentes** (`evaluateScope`, `evaluateLcovText`, `evaluateCounts`, `record`); nada novo no nível do arquivo | O esboço do `@po` roda sem ajudante novo; constante local dentro do teste é permitida (AC10) |
| D5 | **Não aceitar a M10 como residual: entra o AC7** (C10, C11; e o C12 para a A21) | Matar custa duas asserções com piso de 13 algarismos, que fecha também `toPrecision(7)` a `(12)`, `toFixed(8)`, `toFixed(10)` e a M9. Residuais declarados no lugar: M11, A10 (equivalentes), A02, A06, A07, A12, A13, A20 (motivos acima) |
| D6 | **Mantida em 0,1 d** | 7 testes curtos, esboço verificado; as mutações são mecânicas (o `@dev` pode usar o mesmo método do `@po`) |
| D7 | **Manter o C7** | Fixa o outro lado do limite e é o único que mata a A33 (metade das linhas não carregadas no veredito aprova 9/20 contra 50) |

**Decisão sobre a morte por exceção (pedido do orquestrador):** o caso do plano para a Q25 (C6), o da Q23 (C3) e o novo C12 derrubam o mutante por exceção, não por veredito errado. O teste **deve afirmar o veredito** (`ok` igual a `true` e `violations` igual a `[]`) chamando o módulo direto, sem `try/catch` e sem `assert.throws`/`assert.doesNotThrow`: assim tanto a exceção quanto um veredito errado o derrubam, e um mutante que errasse a medida junto com o veredito (por exemplo, M4 aplicada também na `:254`) também morre (pela violação). Está na regra comum dos ACs e no AC2, AC3 e AC7.

## Pendências registradas

Nenhuma pendência com linha própria no plano. Os residuais (M11, A10, A02, A06, A07, A12, A13, A20) ficam declarados nesta story; o `@qa` os anota no gate como INFO se concordar. Se o dono do plano quiser fechar a A20 no futuro, é um teste com `assert.throws` no estilo do reforço da `REL-FIX-024`; o `@po` não abre linha por ser de baixa prioridade e fora da faixa de qualquer lcov real.

## Texto proposto para o plano

(O `@po` não edita o plano; o orquestrador aplica. Substitui o texto do `@sm` da seção "Texto proposto para o plano (do `@sm`, superado)".)

**Critério de aceitação da linha B-69** (coluna 6, `docs/plano-conclusao-2026-12.md:127`), texto corrigido: "Casos novos em coverage-floor.test.ts: 6/10000000000 e 0/100 contra 7e-8 reprovam; 15/10000000000 contra 1.5e-7 passa (mata a Q23, por exceção) e 14/10000000000 reprova; 10/10 com 10 linhas não carregadas contra 50 passa (mata a Q25, por exceção) e 9/10 reprova; piso 5e-324 reprova 0/1 e passa 1/1 (Q05); arquivo com funções 299989/300000 contra 100 e branches 50 diz "99.996% abaixo do piso 100%", e o mesmo com piso de linhas 93 e branches 49996/100000 contra 50; o espelho no escopo (branches 49.996% e funções 99.996%); piso de 13 algarismos e 99.9 no piso com 40959/41000; os casos no piso afirmam ok e nenhuma violação, sem capturar exceção; cada mutação citada morre; nenhum teste existente editado; lint, typecheck e test verdes"

**Estado "em andamento"** (acrescentar no começo da coluna 2 da linha B-69): "Story `REL-FIX-028` (Ready, GO 8/10 do `@po`, 2026-12-07): reproduzidas por execução, em cópia, as cinco mutações vivas do gate da `REL-FIX-024` (Q07, Q23, Q25, Q05 e a Q14 da `REL-FIX-020`), as cinco vizinhas do `@sm` (espelho no escopo, `toFixed(12)`, arredondamento a 9 casas, `toPrecision(6)`) e mais as que o ataque do `@po` achou vivas depois delas (`toPrecision(7)`, veredito exato ou double, piso de linhas na mensagem do arquivo em três formas), todas com a suíte atual 42/42 verde; 7 testes novos matam todas (49/49 no arquivo e 1499/1499 no npm test da cópia); oito residuais declarados na story (dois equivalentes, cinco só com pisos de 16 ou mais algarismos ou abaixo de 10^-13 %, e `hit*100` em Number, que só aprova errado com mais de 9·10^13 linhas)."

**Estado "Concluída"** (depois do merge, com os números do CI): "Story `REL-FIX-028` Done (GO 8/10 do `@po`, gate do `@qa` <veredito>; PR #<n>, merge `<hash>`; CI do PR run `<id>`: <N> testes, 'Piso de cobertura: OK.'). Só testes: 7 testes novos em `coverage-floor.test.ts` (42 → 49); módulo, CLI e `coverage-floor.json` intocados; Q07, Q23, Q05, Q25, Q14 da `REL-FIX-020`, o espelho no escopo e as vizinhas do `@po` mortas (42/42 antes, vermelho agora); residuais declarados na story. Fecha `TEST-RF24-01`, `TEST-RF24-02` e `TEST-RF24-03`, e com isso o `TEST-RF20-01` da `REL-FIX-020`. Anotar o fechamento nos gates da `REL-FIX-024` e da `REL-FIX-020`."

Nenhuma linha B-72 é necessária (nenhuma decisão gerou pendência com linha própria).

## Registro do @sm

- Árvore: worktree `local/b69` sobre `main` em `5d72932`; cópia `git archive HEAD` fora da árvore para toda execução (módulo, mutações, esboço dos testes, `npm test`). Nenhum arquivo além desta story foi alterado na árvore.
- Cada afirmação sobre o código cita arquivo:linha desta árvore; o que não foi conferido está em "Não conferido".
- Contas feitas à mão e confirmadas contra o módulo real: C1 a C9. (C10 a C13: `@po`, mesma regra, confirmadas no módulo real.)

## Dev Agent Record

**Agente:** `@dev` (Dex), modo YOLO, 2026-12-07. Worktree `local/b69` sobre `ca66f92` (story validada), Node 22.23.5. Evidências e scripts em `/tmp/claude-0/s/414586641564/scratchpad/dev-b69/` (`harness.mjs`, `mutations.mjs`, `run-final.out`/`.json`, `run-49.out`/`.json`, `run-msg.json`, `npmtest-base.out`, `npmtest-final.out`, `lint.out`, `tc.out`, `mig.out`).

### Commits

- `7b7b9e7` `test(ci): testes do piso de cobertura que faltavam [B-69]`: os 7 testes da story (`REL-FIX-028 AC1` a `AC7`), no fim do arquivo.
- `65c2e9d` `test(ci): reforço por mutação na mensagem do piso por arquivo [B-69]`: 1 teste de reforço (`REL-FIX-028 reforço`), pedido do orquestrador para mutação própria viva (ver "Desvios").
- Este commit de story: `docs(story): REL-FIX-028 implementada, aguardando gate do @qa [B-69]`.

### Contagens

| | Antes (`ca66f92`) | Depois dos 7 (`7b7b9e7`) | Final (`65c2e9d`) |
|---|---|---|---|
| `node --test` do arquivo | 42/42 | 49/49 | 50/50 |
| `grep -c '^test('` | 42 | 49 | 50 |
| `assert.` no arquivo | 154 | 180 | 182 |
| Linhas do arquivo | 1012 | 1104 | 1121 |
| `npm test` da raiz | 1492/1492 | (não rodado nesse ponto) | 1500/1500, "Piso de cobertura: OK." |

Diff do arquivo de teste (`git diff -U0 ca66f92..HEAD`): um só bloco `@@ -1012,0 +1013,109 @@`, nenhuma linha `-` (AC9). `git diff --stat ca66f92..HEAD` antes deste commit de story: só `web/tests/unit/coverage-floor.test.ts` (109 inserções); `web/scripts/` e `web/tests/coverage-floor.json` com diff vazio (AC10). Nos testes novos: nenhum `try`, `assert.throws`, `assert.doesNotThrow`, `skip` ou `todo`; nenhum ajudante, tipo ou `import` novo no nível do arquivo (só constantes locais).

### Mutações (AC8)

Método: cópia `git archive HEAD` fora da árvore (`dev-b69/copy`, `web/node_modules` por link), cada mutação aplicada por troca de trecho único no módulo (o harness recusa trecho que apareça 0 ou 2+ vezes), suíte de antes (42, arquivo de `ca66f92`) e suíte de depois rodadas, módulo e teste restaurados a cada uma; `cmp` do módulo da cópia com o original ao fim. O worktree nunca recebeu mutação. Colunas: antes = suíte de 42; depois = suíte final de 50.

| Mutação | Antes | Depois | Teste novo que mata | Como falha (mensagem da falha) |
|---|---|---|---|---|
| M1 `toFixed(6)` | 42/42 | 46/50 | AC1, AC2, AC5, AC7 | veredito: `6/10000000000 true !== false` (AC1); `true !== false` nos outros |
| M2 escala sem as casas | 42/42 | 49/50 | só AC2 (C3) | exceção: `piso de cobertura: contagem do lcov grande demais para comparar com exatidão (src/lib/**: linhasEscopoInteiro)` |
| M3 denominador em `Number` | 42/42 | 49/50 | só AC5 | exceção: `The number Infinity cannot be converted to a BigInt because it is not an integer` |
| M4 não carregadas em dobro | 42/42 | 49/50 | só AC3 (C6) | exceção: recusa D4 (mesmo texto da M2) |
| M5 (Q14) | 42/42 | 48/50 | AC4, reforço | mensagem: `funcoes 99.99633333333333%` no lugar de `99.996%` (AC4) |
| M6 | 42/42 | 49/50 | só AC6 | mensagem: `src/lib/**: funcoes 99.99633333333333%` |
| M7 | 42/42 | 49/50 | só AC6 | mensagem: `src/lib/**: branches 50.00%` |
| M8 `toFixed(12)` | 42/42 | 49/50 | só AC5 | veredito: `true !== false` |
| M9 `Math.round(·1e9)/1e9` | 42/42 | 48/50 | AC5, AC7 | AC5 veredito; AC7 exceção (recusa D4) |
| M10 `toPrecision(6)` | 42/42 | 49/50 | só AC7 (C11) | veredito: `true !== false` |
| M12 | 41/42 | 47/50 | AC4, reforço (e `REL-FIX-024 AC10`) | mensagem: `branches 50.00%` (AC4) |
| A01 `toPrecision(7)` | 42/42 | 49/50 | só AC7 (C11) | veredito: `true !== false` |
| A03, A04 `toFixed(8)`, `toFixed(10)` | 42/42 | 48/50 | AC5, AC7 | AC5 veredito; AC7 exceção (recusa D4) |
| A08, A09 (grafias da M2) | 42/42 | 49/50 | só AC2 | exceção (recusa D4) |
| A11 `Math.pow` | 42/42 | 49/50 | só AC5 | exceção: `The number Infinity cannot be converted to a BigInt...` |
| A21 exato ou double | 42/42 | 49/50 | só AC7 (C12) | exceção (recusa D4) |
| A33 metade das não carregadas | 42/42 | 49/50 | só AC3 (C7) | veredito: `true !== false` |
| A43 | 42/42 | 49/50 | só AC6 | mensagem: `src/lib/**: funcoes 99.99633333333333%` |
| A47 | 42/42 | 49/50 | só AC6 | mensagem: `src/lib/**: branches 50.00%` |
| A50 | 42/42 | 49/50 | só AC4 (C13) | mensagem: `branches 50.00%` e `funcoes 99.99633333333333%` |
| A52 | 42/42 | 49/50 | só AC4 (C13) | mensagem: `funcoes 99.99633333333333%` |
| A53 | 42/42 | 49/50 | só AC4 (C13) | mensagem: `branches 50.00%` |

Todas as da matriz estavam vivas antes (42/42, exceto a M12, já morta antes como a story diz) e morrem depois; nos 49 da story (`run-49.out`) o resultado é o mesmo da matriz do `@po`, sem o reforço.

**Residuais declarados, confirmados vivos** (42/42 antes, 50/50 depois): M11, A02, A06, A07, A10, A12, A13, A20.

**Mutações próprias do `@dev`** (27, em `floorAsFraction`, `isBelowFloor` e nas mensagens de escopo e de arquivo; diffs em `dev-b69/mutations.mjs`):

| Id | O que muda | Antes | Depois | Resultado |
|---|---|---|---|---|
| X01 | regex sem sinal no expoente | 41/42 | 46/50 | morta (`REL-FIX-024 AC5`, AC1, AC2, AC5) |
| X02 | `scale >= 0` por `scale > 0` | 42/42 | 50/50 | **equivalente** (com `scale` 0 o outro ramo dá `[digits, 10n ** 0n]` = `[digits, 1n]`; é a S-D3 do gate da `024`) |
| X03 | ramo de `scale > 0` sem multiplicar | 42/42 | 50/50 | **equivalente no domínio** (`isThreshold` limita o piso a 100 e `String` só usa expoente positivo a partir de 1e21; é a Q09 do gate da `024`) |
| X04 | dígitos sem as casas | 38/42 | 44/50 | morta |
| X05 | expoente padrão `'1'` | 21/42 | 26/50 | morta |
| X06 | denominador uma potência a menos | 41/42 | 47/50 | morta (AC2, AC7) |
| X07 | escala soma as casas | 41/42 | 47/50 | morta (AC2, AC7) |
| X10 | `<` por `<=` no veredito | 29/42 | 34/50 | morta |
| X11 | sem `den` | 41/42 | 47/50 | morta (AC2, AC7) |
| X12 | sem a recusa D4 | 40/42 | 48/50 | morta (testes da `024`) |
| X13 | D4 devolve `false` | 40/42 | 48/50 | morta (testes da `024`) |
| X14 | sem a recusa D3 | 41/42 | 49/50 | morta (`REL-FIX-024 AC7`) |
| X15 | veredito exato **e** double | 40/42 | 48/50 | morta (testes da `024`) |
| X20 | escopo: piso de linhas na medida de branches | 41/42 | 49/50 | morta (`REL-FIX-024 AC10`) |
| X21 | escopo: menor entre o piso e o de funções | 40/42 | 48/50 | morta (`AC3`) |
| X22 | escopo: nome da métrica fixo | 38/42 | 45/50 | morta (AC6 e outros) |
| X23 | escopo: texto do piso por `formatFloor(floor)` | 42/42 | 50/50 | **equivalente** (`floor` nunca é `null` ali, por causa do `continue`; `formatFloor` devolve o mesmo `${floor}%`) |
| X24 | arquivo: menor entre o piso e o de funções | 42/42 | 49/50 | **viva com os 7**; morta pelo reforço (`branches 59.99633333333333%` no lugar de `59.996%`) |
| X25 | arquivo: nome da métrica fixo | 39/42 | 45/50 | morta (AC4, reforço e outros) |
| X26 | arquivo: medida de funções formatada contra 100 | 42/42 | 49/50 | **viva com os 7**; morta pelo reforço (`funcoes 50.00%` no lugar de `49.996%`) |
| X27 | arquivo: maior entre branches e funções na medida de branches | 41/42 | 48/50 | morta (AC4) |
| X28 | escopo: funções contra 100 | 41/42 | 49/50 | morta (`REL-FIX-024 AC10`) |
| X29 | escopo: branches contra 100 | 41/42 | 48/50 | morta (AC6) |
| X30 | arquivo: branches contra 100 | 41/42 | 47/50 | morta (AC4, reforço) |
| X31 | arquivo: linhas contra 100 | 40/42 | 48/50 | morta (testes da `020`) |
| X32 | escopo: menor entre o piso e o de branches | 39/42 | 46/50 | morta (AC6 e outros) |
| X33 | arquivo: menor entre o piso e o de branches | 42/42 | 49/50 | morta só pelo AC4 |

Resumo: 27 mutações próprias; 22 mortas pela suíte com os 7 testes da story, 3 equivalentes (X02, X03, X23) e 2 vivas com os 7 (X24, X26), mortas só pelo teste de reforço.

### Gate local (da raiz do worktree, depois de `65c2e9d`)

- `npm run lint`: código 0.
- `npm run typecheck`: código 0.
- `npm test`: código 0, `tests 1500 / pass 1500 / fail 0 / skipped 0 / todo 0` (base: 1492/1492); cobertura `src/lib/**` linhas 94,35% (piso 93), branches 94,00% (92), funções 94,32% (92); `src/app/api/**` linhas 93,92% (91), branches 91,67% (84), funções 95,12% (94); **"Piso de cobertura: OK."** (iguais à base).
- `npm run check:migrations`: código 0, `Migration integrity PASS: 45 active file(s)`.
- `git status --porcelain` vazio antes do commit da story.

### Desvios em relação à story

1. **Um teste a mais (reforço), 50 em vez de 49 (AC11 previa 49).** Entre as mutações próprias, X24 e X26 (mensagem do arquivo: medida formatada contra o menor dos pisos, ou contra 100 em funções) ficavam vivas com os 7 testes da story (49/49). O orquestrador mandou fechar mutação própria viva com reforço em commit separado; entrou `REL-FIX-028 reforço` (`65c2e9d`), arquivo com branches 60 e funções 50, contagens BRH 179989/BRF 300000 e FNH 149989/FNF 300000, esperando `['src/lib/a.ts: branches 59.996% abaixo do piso 60%', 'src/lib/a.ts: funcoes 49.996% abaixo do piso 50%']` (conferido contra o módulo real). Só acréscimo no fim, mesma regra comum (sem capturar exceção, mensagens literais, `ok false`). Os ACs não foram editados; o `@qa` decide se aceita 50.
2. Nos testes da story, acrescentei `ok false` também nos casos "abaixo reprova" de AC2, AC3, AC4, AC5 e AC6 (a story exige no AC1 e no C11); é asserção a mais, não muda o caso.
3. Nenhum caso da story deu resultado diferente do escrito contra o módulo real.

### Não conferido

- CI do GitHub e `npm run check:predeploy` (recomendado pelo AC12; não rodado).
- CodeRabbit (o comando do projeto pede WSL, indisponível neste ambiente).
- A varredura de 14.329.087 casos do `@qa` (é do gate; não refeita).
- Comportamento de `String(5e-324)`, `toFixed` e `toPrecision` em Node diferente de 22.23.5.
- Se A02, A06, A07 e A13 têm par de contagens seguras que as separa (não procurado; residuais do `@po`).

## File List

- `web/tests/unit/coverage-floor.test.ts` (só acréscimo no fim, depois da linha 1012: 7 testes `REL-FIX-028 AC1` a `AC7` e 1 `REL-FIX-028 reforço`)
- `docs/stories/REL-FIX-028.testes-do-piso-de-cobertura-que-faltam-depois-da-rel-fix-024.md` (Status, checkboxes, Dev Agent Record, File List, Change Log)

Sem mudança (diff vazio, conferido): `web/scripts/lib/coverage-floor.mjs`, `web/scripts/check-coverage-floor.mjs`, `web/tests/coverage-floor.json`.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-07 | 0.1 | Rascunho a partir do item B-69 do plano e dos achados TEST-RF24-01 a 03 (e Q14 da `REL-FIX-020`): reprodução por execução das mutações vivas M1 a M7 (suíte atual 42/42), nove casos com conta exata e confirmados no módulo real, esboço de 6 testes verificado em cópia (48/48 no arquivo; 1498/1498 no `npm test` da cópia, "Piso de cobertura: OK."), matriz caso contra mutação, divergências com o plano e decisões D1 a D7 para o `@po` | @sm |
| 2026-12-07 | 0.2 | Validated GO (8/10) — Status: Draft → Ready. Ataque do `@po` com 42 mutações vizinhas (A01 a A57) em cópia: seis vivas depois dos 6 testes do `@sm` (M10, A01, A21, A50, A52, A53) passam a morrer com os casos novos C10 a C13 (AC4 ampliado, AC7 novo; 7 testes, 49/49 no arquivo, 1499/1499 no `npm test` da cópia); regra comum dos ACs (afirmar `ok` e `violations` sem capturar exceção); ACs renumerados (AC8 a AC13 de processo); D1 a D7 decididas; residuais declarados (M11, A10, A02, A06, A07, A12, A13, A20); texto proposto para o plano | @po |
| 2026-12-07 | 0.3 | Implementada (Ready → Ready for Review): 7 testes da story e 1 reforço por mutação no fim de `coverage-floor.test.ts` (42 → 50); todas as mutações da matriz mortas pelo teste indicado, residuais confirmados vivos, 27 mutações próprias (22 mortas pela suíte com os 7, 3 equivalentes, 2 vivas com os 7 e mortas pelo reforço); `npm test` 1500/1500 com "Piso de cobertura: OK." | @dev |
| 2026-12-07 | 1.0 | PR #90 mesclado (`07fd286`); CI do PR: run `47846335103` (`pull_request`, cabeça `116b57b`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 1618 testes, `src/lib/**` 94.35%, 94.00% e 94.32% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.67% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 188 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `47847832257` (`push`, `07fd286`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 1618 testes, "Piso de cobertura: OK."; Vercel no commit: *Deployment has completed*. Plano atualizado (B-69 Concluída; linha B-72 nova); anotações de fechamento nos gates da REL-FIX-024 e da REL-FIX-020. Os hashes citados acima são anteriores ao rebase e ficam como histórico; valem os do gate e do PR. Status: Done | orquestrador (@devops) |

## QA Results

**Gate:** **PASS** (Quinn, `@qa`, 2026-12-07; iteração 1), com uma condição aberta (`COND-RF28-01`: CI do PR verde na cabeça mesclada, com "Piso de cobertura: OK."). Arquivo: `docs/qa/gates/REL-FIX-028-testes-do-piso-de-cobertura-que-faltam-depois-da-rel-fix-024.yml`. Base `ca66f92`, cabeça `ea7760b`. Evidências do `@qa` (rascunho, não versionado): `/tmp/claude-0/s/414586641564/scratchpad/qa-b69/`.

**Escopo (refeito):** `git diff ca66f92..HEAD` só com esta story e `web/tests/unit/coverage-floor.test.ts` (+109/-0, um bloco único depois da linha 1012; as 1012 linhas de antes idênticas, `cmp`). `coverage-floor.mjs`, `check-coverage-floor.mjs` e `coverage-floor.json` sem diff. `test(` 42 → 50, `assert.` 154 → 182, arquivo isolado 42/42 → 49/49 (`7b7b9e7`) → 50/50. Nos testes novos: nenhum `try`, `assert.throws`, `assert.doesNotThrow`, `skip`, `todo` nem ajudante no nível do arquivo.

**Contas (refeitas com `fractions.Fraction`, independentes do módulo):** C1 a C13 e o reforço dão os mesmos vereditos e as mesmas mensagens literais que o teste afirma e que o módulo real devolve (21 vereditos, 13 mensagens; `0.00%`, `45.00%`, `99.996%`, `49.996%`, `92.996%`, `59.996%`). As asserções `ok false` a mais do `@dev` (AC2 a AC6, reforço) estão certas e não mudam nenhum caso.

**Mutações (66, em cópia, contra a suíte de antes, a da story e a final):**

| Grupo | Rodadas | Mortas | Vivas |
|---|---|---|---|
| Matriz da story (M1 a M12, A01 a A53 citadas) | 32 | 24 (todas vivas antes, salvo M12; cada uma no teste indicado; M2, M4, A08, A09, A21 por recusa D4, M3 por `RangeError`) | 8 residuais declarados: M11, A10 (equivalentes), A12 (equivalente no domínio), A02, A06, A07, A13, A20 |
| Amostra do `@dev` | 7 | 4 (X24 e X26 só pelo reforço; X33 só pelo AC4; X10) | 3 equivalentes provados (X02, X03, X23) |
| Próprias do `@qa` (Q28-01 a Q28-27) | 27 | 24 (4 delas vivas antes e mortas só pelos testes novos) | 1 controle equivalente; 2 por lacuna (Q28-09, Q28-11) |

**Achados:**

- `TEST-RF28-01` (low, não bloqueante; proposta linha B-72): a contagem das linhas não carregadas só é testada com um arquivo não carregado e 5 pontos abaixo do piso. Sobrevivem "uma linha a menos por arquivo não carregado só no veredito" e "só o primeiro arquivo não carregado conta"; as duas aprovam em silêncio a.ts 10/10 com b.ts não carregado contra 51, e a.ts 10/10 com b.ts e c.ts não carregados contra 34, que o código reprova.
- `DOC-RF28-01` (low): AC11 (49), AC12 (1499) e o texto proposto para o plano (42 → 49) ficaram desatualizados pelo reforço; entregue 50/50 e 1500/1500. ACs não editados.
- `INFO-RF28-01` (aceito): A02, A06 e A07 têm par seguro que separa, medido pelo `@qa`, mas só com piso de 16 ou 17 algarismos e LF perto de 2^53.
- `INFO-RF28-02` (aceito): A13 separa com LF 8,5·10^15 e só recusa a mais; A20 confirmada como o `@po` mediu; A12, M11 e A10 equivalentes.

**Desvio do `@dev` (50 testes em vez de 49):** aceito. O reforço está em commit separado, é acréscimo puro, segue a regra comum dos ACs, não cria ajudante (D4) e é o único que mata X24 e X26. O AC11 está cumprido no espírito: a contagem só cresce, e os 49 da story continuam presentes e idênticos.

**Gate local (raiz do worktree, cabeça `ea7760b`):** `npm run lint` 0; `npm run typecheck` 0; `npm test` 1500/1500 (fail 0, skipped 0), `src/lib/**` 94.35% / 94.00% / 94.32% (piso 93/92/92), `src/app/api/**` 93.92% / 91.67% / 95.12% (piso 91/84/94), "Piso de cobertura: OK."; `npm run check:migrations` PASS (45 arquivos). `git status --porcelain` vazio.

**Não executado:** CI do PR (COND-RF28-01); `npm test` da base na raiz (1492 é do `@dev` e do `@po`); `check:predeploy`, build e E2E; as outras 20 mutações do `@dev`; Node diferente de 22.23.5; CodeRabbit (só no WSL do dono).

**Status da story:** não alterado pelo `@qa` (segue Ready for Review); o orquestrador põe Done depois do merge.
