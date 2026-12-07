# REL-FIX-028 — Testes do piso de cobertura que faltam depois da REL-FIX-024 (só testes)

**Status:** Draft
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
| M10 `floor.toPrecision(6)` (`:205`) | | viva (42/42) e **continua viva** com os casos novos | equivalente para pisos de até 6 algarismos significativos (todos os de teste e os reais); ver D5 |
| M11 `rule.linhas ?? floor` na mensagem de linhas do arquivo (`:314`) | | 42/42 | **equivalente**: `rule.linhas` é o próprio `floor` |
| M12 `rule.funcoes ?? floor` na mensagem do arquivo para toda métrica (`:314`) | | morre (1 teste, `AC10`) | já coberta |

## Valor

O gate de cobertura é o que impede a suíte de apodrecer sem alarme (`docs/qa/estrategia-de-testes-e-cobertura.md`). Fechar os cinco buracos acima dá ao `@dev` de amanhã um vermelho imediato se ele "simplificar" `floorAsFraction`, a tupla do veredito ou as mensagens, sem custo para a produção.

## Comportamento esperado

Nenhum comportamento muda. O módulo, `web/scripts/check-coverage-floor.mjs` e `web/tests/coverage-floor.json` ficam byte a byte iguais; o arquivo `web/tests/unit/coverage-floor.test.ts` só **cresce**, no fim, com 6 testes novos.

## Casos de teste novos (contas exatas e confirmação pelo módulo real)

Notação: veredito exato é `hit * 100 * den < num * found`, com `[num, den] = floorAsFraction(floor)` (`:204-209`, `:220`). Todos os valores abaixo foram **também executados** contra o módulo real desta árvore (cópia), e as mensagens são as literais obtidas.

| # | Entrada | Conta | Saída esperada | Mata |
|---|---|---|---|---|
| C1 | escopo `linhasEscopoInteiro` `7e-8`, LH 6, LF 10000000000 | `String(7e-8)` = `7e-8`: inteiro 7, sem casas, expoente −8, `scale` −8, `[7, 10^8]`. `6·100·10^8 = 6·10^10` < `7·10^10 = 7·1·10^10` → **abaixo**. `value` = 6e-8 < 7e-8, então não há recusa D4. Hits necessários: `7e-8·10^10/100 = 7`; 6 < 7 | `violations = ['src/lib/**: linhasEscopoInteiro 0.00% abaixo do piso 7e-8%']` (`"0.00"` → 0 < 7e-8 já nas 2 casas) | M1 |
| C2 | idem, LH 0, LF 100 | `0·100·10^8 = 0 < 7·100 = 700` → abaixo; `value` 0 | mesma mensagem | M1 |
| C3 | escopo `1.5e-7`, LH 15, LF 10000000000 | `String(1.5e-7)` = `1.5e-7`: inteiro 1, casas `5`, expoente −7, `scale = -7 - 1 = -8`, `digits` = 15, `[15, 10^8]`. `15·100·10^8 = 1,5·10^11` contra `15·10^10 = 1,5·10^11`: **igual, passa**. Hits necessários: `1,5e-7·10^10/100 = 15` | `ok true`, `violations = []` | **M2** (com `scale = -7`, `[15, 10^7]`: `1,5·10^10 < 1,5·10^11` e `value` não fica abaixo, vira recusa D4), M1 |
| C4 | idem, LH 14, LF 10000000000 | `14·100·10^8 = 1,4·10^11 < 1,5·10^11` → abaixo; `value` = 1,4e-7 < 1,5e-7 | `['src/lib/**: linhasEscopoInteiro 0.00% abaixo do piso 1.5e-7%']` | M1 (com `toFixed(6)` o piso vira 0 e aprova). **Não mata a M2** (a M2 também reprova, com a mesma mensagem), só fixa o outro lado do limite |
| C5 | escopo `5e-324`, LH 0, LF 1; e LH 1, LF 1 | `String(5e-324)` = `5e-324`, `[5, 10^324]`. `0·100·10^324 = 0 < 5·1` → abaixo (`value` 0 < 5e-324). `1·100·10^324 < 5·1`? não → passa | LH 0: `['src/lib/**: linhasEscopoInteiro 0.00% abaixo do piso 5e-324%']`; LH 1: `ok true` | **M3** (`BigInt(Infinity)`, lança), M1 (aprova 0/1), M8, M9 |
| C6 | `a.ts` no lcov com LF 10, LH 10; `b.ts` (10 linhas físicas) existe e não está no lcov; escopo `linhasEscopoInteiro` 50 | `found = 10 + 10 = 20`; `10·100·1 = 1000` contra `50·20 = 1000`: **igual, passa**. | `ok true`, `violations = []` | **M4** (`found = 10 + 20 = 30`: `1000 < 1500`, `value` = 50 não fica abaixo de 50, vira recusa D4) |
| C7 | idem C6 com LH 9 | `900 < 1000` → abaixo; `value` 45 | `['src/lib/**: linhasEscopoInteiro 45.00% abaixo do piso 50%']` | nenhuma mutação a mais (M4 também reprova aqui, mesma mensagem); só fixa o outro lado do limite |
| C8 | **arquivo** `src/lib/a.ts` (`porArquivo`: linhas `null`, branches 50, funções 100), lcov LF 10, LH 10, BRF 10, BRH 10, FNF 300000, FNH 299989 | funções: `299989·100 = 29.998.900 < 100·300000 = 30.000.000` → abaixo. `value` = 99,99633333333333; `toFixed(2)` = `"100.00"` (não < 100), `toFixed(3)` = `"99.996"` < 100 → `99.996%`. Branches: 10/10 = 100% ≥ 50, sem violação | `['src/lib/a.ts: funcoes 99.996% abaixo do piso 100%']` | **M5** (com piso 50, nenhuma das 12 casas fica < 50, sai `String(value)` = `99.99633333333333%`) |
| C9 | **escopo** (`branches` 50 e `funcoes` 100), lcov LF 10, LH 10, BRF 100000, BRH 49996, FNF 300000, FNH 299989 | branches: `49996·100 = 4.999.600 < 50·100000 = 5.000.000` → abaixo, `toFixed(2)` = `"50.00"` (não < 50), `toFixed(3)` = `"49.996"`. Funções: como em C8 | `['src/lib/**: branches 49.996% abaixo do piso 50%', 'src/lib/**: funcoes 99.996% abaixo do piso 100%']` (ordem de `SCOPE_METRICS`, `:15`) | **M6** (funções sai `99.99633333333333%`), **M7** (branches sai `50.00%`, pois 50.00 < 100) |

### Confirmação contra o plano (linha B-69, `:127`)

Os cinco casos do critério do plano estão certos e foram confirmados por execução: "6/10000000000 e 0/100 contra 7e-8 reprovam" (C1 e C2), "15/10000000000 contra 1.5e-7 passa e 14/10000000000 reprova" (C3 e C4), "10/10 com 10 linhas não carregadas contra 50 passa" (C6) e "arquivo com funções 299989/300000 contra 100 e branches 50 diz '99.996% abaixo do piso 100%'" (C8; o texto completo é `src/lib/a.ts: funcoes 99.996% abaixo do piso 100%`, só no piso **por arquivo**). Ressalvas na seção "Divergências".

### Esboço verificado (cópia fora da árvore; não é a implementação, o `@dev` escreve a sua)

Acrescentado ao **fim** de `coverage-floor.test.ts`, só com os ajudantes já existentes. Rodado em cópia: arquivo `tests 48 / pass 48`; `npm test` completo da cópia `tests 1498 / pass 1498 / fail 0` com "Piso de cobertura: OK."; `eslint` do arquivo sem saída (código 0); `tsc --noEmit` sem saída.

```ts
// REL-FIX-028 (B-69): casos que faltavam depois da REL-FIX-024 (TEST-RF24-01 a 03).
test('REL-FIX-028 AC1 (TEST-RF24-01): piso em notação científica reprova abaixo do piso', () => {
  const message = 'src/lib/**: linhasEscopoInteiro 0.00% abaixo do piso 7e-8%'
  assert.deepEqual(evaluateScope({ LF: 10000000000, LH: 6 }, { linhasEscopoInteiro: 7e-8 }).result.violations, [message])
  assert.deepEqual(evaluateScope({ LF: 100, LH: 0 }, { linhasEscopoInteiro: 7e-8 }).result.violations, [message])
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

test('REL-FIX-028 AC4 (TEST-RF24-03): mensagem de funções do arquivo usa o piso de funções, não o de branches', () => {
  const file = evaluateCounts(
    'src/lib/a.ts',
    { LF: 10, LH: 10, BRF: 10, BRH: 10, FNF: 300000, FNH: 299989 },
    {},
    { 'src/lib/a.ts': { linhas: null, branches: 50, funcoes: 100 } },
  )
  assert.deepEqual(file.result.violations, ['src/lib/a.ts: funcoes 99.996% abaixo do piso 100%'])
})

test('REL-FIX-028 AC5 (TEST-RF24-01, Q05): piso 5e-324', () => {
  assert.deepEqual(evaluateScope({ LF: 1, LH: 0 }, { linhasEscopoInteiro: 5e-324 }).result.violations, [
    'src/lib/**: linhasEscopoInteiro 0.00% abaixo do piso 5e-324%',
  ])
  assert.equal(evaluateScope({ LF: 1, LH: 1 }, { linhasEscopoInteiro: 5e-324 }).result.ok, true)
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
```

### Matriz: caso novo contra mutação (medida por execução no esboço acima; "morre" = ao menos um teste novo falha)

| Mutação | Testes novos que falham | Suíte atual |
|---|---|---|
| M1 (Q07) | AC1, AC2 (C4) e AC5 | 42/42 |
| M2 (Q23) | **só AC2** (C3) | 42/42 |
| M3 (Q05) | **só AC5** | 42/42 |
| M4 (Q25) | **só AC3** (C6) | 42/42 |
| M5 (Q14) | **só AC4** | 42/42 |
| M6, M7 | **só AC6** | 42/42 |
| M8, M9 | **só AC5** | 42/42 |

## Critérios de Aceitação

1. **AC1 (TEST-RF24-01, reprovação em notação científica):** `evaluateScope({ LF: 10000000000, LH: 6 }, { linhasEscopoInteiro: 7e-8 })` e `evaluateScope({ LF: 100, LH: 0 }, { linhasEscopoInteiro: 7e-8 })` dão `ok false` e `violations` igual a `['src/lib/**: linhasEscopoInteiro 0.00% abaixo do piso 7e-8%']`. Mata M1.
2. **AC2 (TEST-RF24-01, casas e expoente):** com piso `1.5e-7` e LF 10000000000, LH 15 dá `ok true` e `violations` vazio; LH 14 dá `['src/lib/**: linhasEscopoInteiro 0.00% abaixo do piso 1.5e-7%']`. Mata M2 (só o LH 15) e M1.
3. **AC3 (TEST-RF24-02, arquivo não carregado no piso):** `a.ts` no lcov com LF 10, LH 10 e `b.ts` de 10 linhas físicas fora do lcov, piso de escopo 50: `ok true`, `violations` vazio. Com LH 9: `['src/lib/**: linhasEscopoInteiro 45.00% abaixo do piso 50%']`. Mata M4.
4. **AC4 (TEST-RF24-03, mensagem de funções do arquivo):** `porArquivo` com linhas `null`, branches 50, funções 100, contagens LF 10, LH 10, BRF 10, BRH 10, FNF 300000, FNH 299989: `violations` igual a `['src/lib/a.ts: funcoes 99.996% abaixo do piso 100%']`. Mata M5.
5. **AC5 (TEST-RF24-01, piso mínimo representável; reforço, ver D1):** piso `5e-324`: LH 0 de LF 1 reprova com `['src/lib/**: linhasEscopoInteiro 0.00% abaixo do piso 5e-324%']` e LH 1 de LF 1 passa. Mata M3, M8, M9.
6. **AC6 (TEST-RF24-03, espelho no escopo; reforço, ver D2):** escopo com branches 50 e funções 100, BRF 100000, BRH 49996, FNF 300000, FNH 299989: `violations` igual a `['src/lib/**: branches 49.996% abaixo do piso 50%', 'src/lib/**: funcoes 99.996% abaixo do piso 100%']`. Mata M6 e M7.
7. **AC7 (cada mutação morre):** aplicadas M1 a M7 (diffs desta story, uma por vez, módulo restaurado a cada uma), `coverage-floor.test.ts` fica **vermelho** com o(s) teste(s) da matriz e **verde** com o módulo original; antes dos testes novos as sete estavam vivas (42/42).
8. **AC8 (nenhum teste existente editado):** `git diff -U0 -- web/tests/unit/coverage-floor.test.ts` mostra só linhas `+` (nenhuma `-`), todas depois da linha 1012; os 42 testes atuais seguem passando sem edição.
9. **AC9 (arquivos intocados):** `git diff --stat` do trabalho mostra só `web/tests/unit/coverage-floor.test.ts` e a story (mais, se o `@po` mandar, o plano pelo orquestrador); `web/scripts/lib/coverage-floor.mjs`, `web/scripts/check-coverage-floor.mjs` e `web/tests/coverage-floor.json` com diff vazio.
10. **AC10 (a contagem só cresce):** `grep -c '^test(' web/tests/unit/coverage-floor.test.ts` passa de 42 para **48** (ou mais) e `node --experimental-strip-types --test tests/unit/coverage-floor.test.ts` reporta `tests` ≥ 48, `fail 0`.
11. **AC11 (gate de saída):** da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes, e a saída do `npm test` traz **"Piso de cobertura: OK."**; `npm run check:predeploy` recomendado antes de entregar (`.claude/CLAUDE.md`).
12. **AC12 (sem PII e sem efeito colateral):** os testes usam só caminhos sintéticos `src/lib/*.ts` e números; `git status --porcelain` limpo depois de cada mutação e ao fim.

## Mutantes que `@dev` e `@qa` devem matar

M1 a M7 da tabela de reprodução acima, com os diffs exatos. Variantes vizinhas plausíveis para o `@qa` tentar além delas: (a) `floor.toFixed(12)` e `Math.round(floor * 1e9) / 1e9` (M8, M9: morrem só com `5e-324`); (b) trocar o sinal do expoente ou ler o piso com `parseFloat`/`Number(floor)` direto na fração; (c) tupla de **branches** ou de **funções** do escopo com `found` somando `notLoadedLines` (a D9 do `@dev` e a Q20 do gate já morrem; conferir de novo); (d) contar `notLoadedLines` zero vezes (já morre em `:130-141`). **Residuais aceitos:** M10 (`toPrecision(6)`) segue viva, e M11 é equivalente (ver D5).

## Tarefas

- [ ] Ler `.claude/CLAUDE.md`, `web/AGENTS.md`, esta story e o gate da `REL-FIX-024` (`:143-239`).
- [ ] Criar cópia `git archive HEAD` fora da árvore e confirmar a base: `tests 42 / pass 42` no arquivo.
- [ ] Escrever AC1 (C1 e C2) e ver **verde** na cabeça; aplicar M1 e ver **vermelho**; restaurar.
- [ ] Escrever AC2 (C3 e C4), verde; aplicar M2 e ver vermelho **só em C3** (anotar), e M1; restaurar.
- [ ] Escrever AC3 (C6 e C7), verde; aplicar M4, vermelho; restaurar.
- [ ] Escrever AC4 (C8), verde; aplicar M5, vermelho; restaurar.
- [ ] Escrever AC5 (C5), verde; aplicar M3, M8 e M9, vermelho; restaurar. (Se o `@po` cortar na D1, pular.)
- [ ] Escrever AC6 (C9), verde; aplicar M6 e M7, vermelho; restaurar. (Se o `@po` cortar na D2, pular.)
- [ ] Conferir AC8 e AC9 por `git diff -U0` e `git diff --stat`; contar os testes (AC10).
- [ ] Rodar da raiz `npm run lint`, `npm run typecheck`, `npm test` (procurar "Piso de cobertura: OK.").
- [ ] Marcar as caixas, preencher a File List e o Dev Agent Record (mutações com a saída `N/N`).

## Riscos

1. **Teste que passa pela razão errada.** M2 e M4 não viram "veredito errado", viram **exceção** (recusa D4). O teste deve **deixar a exceção subir** (nada de `try/catch` ou `assert.throws` aqui); com o código original, o `ok true` é o que se afirma. Os casos acima falham por exceção nas mutações, e é isso que o `@qa` deve ver.
2. **Mensagem `0.00%` parece estranha.** Para piso `7e-8` a frase fica `0.00% abaixo do piso 7e-8%`: é o comportamento certo de `formatBelowFloor` (`:194-201`; `"0.00"` já é menor que o piso). Não "melhorar" a mensagem nesta story.
3. **Testes frágeis a mudança de mensagem futura.** Prender mensagens literais é intencional (a `REL-FIX-020` e a `024` já fazem); se a mensagem mudar, é de propósito e o teste deve ser editado na story que a muda.
4. **Tentação de tocar o módulo.** Qualquer diff em `coverage-floor.mjs` reprova o AC9. Se o `@dev` achar um defeito de verdade, abre achado, não corrige aqui.
5. **`tests/unit/**` entra no `npm test` por glob** (`run-unit-tests.mjs`): o arquivo de teste é o mesmo, nenhuma lista manual a atualizar.

## Fora de escopo

- Qualquer mudança em `coverage-floor.mjs`, `check-coverage-floor.mjs`, `coverage-floor.json`, no runner ou no CI.
- Pisos com mais de 6 algarismos significativos (M10); os 5 equivalentes do gate (S-M16c, S-D3, Q09, Q10, Q13) e INFO-RF24-xx/DOC-RF24-01 (a DOC-RF24-01 é do `@po`).
- INFO-RF20-01, 03, 04 e 06 (aceitos no gate da `REL-FIX-020`).
- Teste pelo CLI para os casos novos (o veredito e a mensagem são os mesmos do módulo; os de CLI já existem na `AC9` da `024`).
- Editar o plano, os gates ou `.aiox-core/`.

## Não conferido

- **CI e `lint`/`typecheck` da árvore inteira com os testes novos:** só medi `eslint` do arquivo de teste e `tsc --noEmit` (sem saída) e `node scripts/run-unit-tests.mjs` na **cópia**; o `npm run lint` completo não foi rodado.
- **Contagem da base completa:** `npm test` da cópia **com** os 6 testes novos deu 1498; a base sem eles seria 1492 por conta (1498 − 6), mas **não rodei a base completa**.
- **Os scripts de mutação do `@qa`** (`live.out`, `q14.out`, citados no gate `:198-199`, `:235`) não estão nesta árvore: refiz cada mutação por diff próprio. O diff do M3 (Q05) é formulação minha; M1, M2, M4 e M5 seguem a descrição do gate, mas o texto exato do `@qa` pode diferir (o efeito medido é o descrito no gate).
- **A afirmação de 14.329.087 casos sem divergência** é do gate; não a refiz.
- **Plataformas diferentes de Linux/Node 22.23.5** (o CI usa a versão de `.github/workflows/ci.yml`; não conferi se `toFixed` e `String(5e-324)` são idênticos em outras versões do Node, embora seja comportamento padrão do ECMAScript).
- **Efeito de `M10` com pisos de 7 ou mais algarismos** (ex.: `92.99612`): não executei.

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

## Decisões abertas para o @po

| # | Decisão | Proposta do `@sm` | Motivo |
|---|---|---|---|
| D1 | Incluir **AC5** (piso `5e-324`, mata M3/Q05 e as M8/M9) mesmo ele não estando no critério do plano? | **Sim** | O gate lista a Q05 dentro do TEST-RF24-01 (`:211-213`); sem o AC5, o item não fecha. Custo: um teste de 6 linhas. Se o `@po` preferir cortar, a Q05 vira achado residual explícito |
| D2 | Incluir **AC6** (espelho no escopo, M6 e M7)? | **Sim** | Mesma família da Q14 (TEST-RF24-03), duas mutações vivas por execução, um teste de 8 linhas. Sem ele, o item B-69 fecha só o lado do arquivo |
| D3 | Seis testes novos (um por AC, nome `REL-FIX-028 ACn (TEST-RF24-0x)`) ou agrupar? | **Seis testes separados** | Cada um falha sozinho e aponta a mutação; segue o padrão da `024` (`AC1`...`AC11`) |
| D4 | O `@dev` pode acrescentar um ajudante novo? | **Não; usar só os existentes** (`evaluateScope`, `evaluateLcovText`, `evaluateCounts`, `record`) | AC8 proíbe editar o existente; um ajudante novo aumenta a superfície sem necessidade (o esboço roda sem ele) |
| D5 | Aceitar M10 (`toPrecision(6)`) como residual vivo? | **Aceitar** | Só difere para pisos com 7 ou mais algarismos significativos; os reais têm no máximo 3 (inteiros de 84 a 100); `isThreshold` (`:26-28`) não limita casas, então fica anotado, não corrigido. Se o `@po` quiser fechar: um caso com piso de 7 algarismos (ex.: `92.99612`), a calcular e executar pelo `@sm` |
| D6 | Estimativa | **Manter 0,1 d** | 6 testes curtos, esboço já verificado em cópia; as 9 aplicações de mutação são mecânicas |
| D7 | Manter C7 (LH 9, reprova) em AC3 mesmo sem matar mutação a mais? | **Manter** | Fixa o outro lado do limite no mesmo teste, sem custo; se o `@po` quiser só o necessário, cortar |

## Texto proposto para o plano

**Estado "em rascunho"** (acrescentar no começo da descrição da linha B-69, `docs/plano-conclusao-2026-12.md:127`): "Story `REL-FIX-028` (Draft, `@sm`, 2026-12-07): reproduzidas por execução, em cópia, as cinco mutações vivas do gate da `REL-FIX-024` (Q07, Q23, Q25, Q14 da `REL-FIX-020` e a Q05) e mais duas do espelho no escopo, todas com a suíte atual 42/42 verde; 6 testes novos matam as sete; casos do critério confirmados contra o módulo; o critério ganha dois casos (piso `5e-324` e o espelho de mensagens no escopo, D1 e D2 do `@po`)."

**Estado "Concluída"** (depois do merge, a preencher com os números do CI): "Story `REL-FIX-028` Done (GO do `@po`, gate do `@qa` PASS; PR #<n>, merge `<hash>`; CI do PR run `<id>`: <N> testes, 'Piso de cobertura: OK.'). Só testes: 6 testes novos em `coverage-floor.test.ts` (42 → 48), módulo, CLI e `coverage-floor.json` intocados; as sete mutações (Q07, Q23, Q05, Q25, Q14 da `REL-FIX-020`, e as duas do escopo) mortas, 42/42 antes e vermelho agora; fecha `TEST-RF24-01`, `TEST-RF24-02` e `TEST-RF24-03`, e com isso o `TEST-RF20-01` da `REL-FIX-020`. Anotar o fechamento nos gates da `REL-FIX-024` e da `REL-FIX-020`."

## Registro do @sm

- Árvore: worktree `local/b69` sobre `main` em `5d72932`; cópia `git archive HEAD` fora da árvore para toda execução (módulo, mutações, esboço dos testes, `npm test`). Nenhum arquivo além desta story foi alterado na árvore.
- Cada afirmação sobre o código cita arquivo:linha desta árvore; o que não foi conferido está em "Não conferido".
- Contas feitas à mão e confirmadas contra o módulo real: C1 a C9.

## File List

Prevista (a confirmar pelo `@dev`):

- `web/tests/unit/coverage-floor.test.ts` (só acréscimo no fim: 6 testes novos)
- `docs/stories/REL-FIX-028.testes-do-piso-de-cobertura-que-faltam-depois-da-rel-fix-024.md` (checkboxes, File List, Dev Agent Record)

Sem mudança: `web/scripts/lib/coverage-floor.mjs`, `web/scripts/check-coverage-floor.mjs`, `web/tests/coverage-floor.json`.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-07 | 0.1 | Rascunho a partir do item B-69 do plano e dos achados TEST-RF24-01 a 03 (e Q14 da `REL-FIX-020`): reprodução por execução das mutações vivas M1 a M7 (suíte atual 42/42), nove casos com conta exata e confirmados no módulo real, esboço de 6 testes verificado em cópia (48/48 no arquivo; 1498/1498 no `npm test` da cópia, "Piso de cobertura: OK."), matriz caso contra mutação, divergências com o plano e decisões D1 a D7 para o `@po` | @sm |
