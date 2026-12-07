# REL-FIX-032 — Testes da contagem das linhas de arquivo não carregado no piso de cobertura (só testes)

**Status:** Draft (2026-12-07)
**Tipo:** só teste (SDC) · **Data:** 2026-12-07
**Origem:** item **B-72** de `docs/plano-conclusao-2026-12.md:130`; achado **TEST-RF28-01** (low, não bloqueante) do gate `docs/qa/gates/REL-FIX-028-testes-do-piso-de-cobertura-que-faltam-depois-da-rel-fix-024.yml` (`issues:` em `:203-217`; mutações vivas em `:149-156`; `closure_proposals.b_72` em `:305-316`; `post_merge` em `:368-387`).
**Executor:** `@dev` (teste) e `@qa` (mutações e gate) · **Estimativa:** **0,05 dia** (a do plano; palpite, não medido). Baixa prioridade.
**Dependência:** `REL-FIX-028` (Done, no `main`; deixou o arquivo de teste com 50 testes). Árvore do levantamento: `main` em `e7370a4`, branch `local/b72`.
**Sem banco, sem migration, sem E2E, sem tela, sem código do app (`web/src`). O módulo `coverage-floor.mjs` NÃO muda: está certo.**

## Problema

### Em linguagem simples

O **piso de cobertura** é uma regra do CI: os testes automáticos têm de exercitar pelo menos uma certa porcentagem das linhas do código; se a porcentagem cair abaixo do piso, o CI reprova. Um **arquivo não carregado** é um arquivo de código que nenhum teste chega a abrir: o relatório de cobertura nem o menciona, então o verificador conta todas as linhas dele como não exercitadas, para que arquivo esquecido não "suma" da conta. O código que faz essa conta está **certo**. O que falta são testes que percebam se alguém o estragar: se a conta passar a contar uma linha a menos por arquivo, ou só o primeiro arquivo esquecido, o piso **aprova em silêncio** uma cobertura que deveria reprovar, e o CI continua verde. Esta story só **acrescenta testes**; nenhuma linha de código de produção muda.

### No código (conferido por leitura e por execução em cópia `git archive HEAD` de `e7370a4`, Node 22.23.5)

`web/scripts/lib/coverage-floor.mjs`:

| Linha | O que é |
|---|---|
| `:159-164` | `physicalLineCount(content)`: vazio dá 0; separa por `\n` e descarta o último pedaço vazio |
| `:246` | `notLoaded = inScope.filter((file) => !lcovRecords.has(file))` |
| `:252` | `notLoadedLines = notLoaded.reduce((acc, file) => acc + physicalLineCount(read(file)), 0)` |
| `:254` | **medida** (tabela e mensagem): `percent(sum.LH, sum.LF + notLoadedLines)` |
| `:266` | `counts: { ...sum, notLoadedLines }` (resumo; nenhum teste lê `counts`) |
| `:278` | **veredito** do escopo: `linhasEscopoInteiro: [sum.LH, sum.LF + notLoadedLines]` (é aqui que mora o `TEST-RF28-01`) |
| `:279-281` | `isBelowFloor(...)` decide; a mensagem usa `formatBelowFloor(value, floor)` com a medida de `:254` |
| `:216-223` | `isBelowFloor`: `hit * 100 < piso * found` exato; recusa D4 se o exato reprova e o double `value` não fica abaixo do piso |
| `:320-331` | linha "total, só relatório" (`src/**`), com a mesma conta, só para a tabela |

A conta é a mesma para qualquer escopo: o laço `for (const [scope, rule] of Object.entries(config.escopos))` (`:240`) não tem ramo por escopo; `src/app/api/**` passa pelas mesmas linhas `:246-281` que `src/lib/**`.

`web/tests/unit/coverage-floor.test.ts` (**1121 linhas, 50 testes**; `grep -c '^test('` = 50, `grep -c 'assert\.'` = 182; `node --test` do arquivo `tests 50 / pass 50`):

- `:130-141` (`AC3: arquivo não carregado entra no denominador de linhas com 0%`): **um** arquivo não carregado, medida 50% contra piso 80.
- `:1038-1046` (`REL-FIX-028 AC3`): **um** arquivo não carregado, 10/10 no piso 50 passa e 9/10 reprova com `45.00%`, folga de 5 pontos.
- Nenhum teste tem **dois** arquivos não carregados com o veredito perto do piso; nenhum reprova com medida a 1 ponto do piso (50.00 contra 51) com um arquivo não carregado.
- Ajudantes que a story reaproveita **sem editar**: `record` (`:58`), `withTree` (`:71`), `tenLines` (`:85`, 10 linhas físicas), `evaluateLcovText` (`:699`; recebe o texto do lcov, a lista de arquivos da árvore e os pisos, e põe `tenLines` em cada arquivo da lista).

### Estado de hoje, medido

Tudo em cópia `git archive HEAD` fora da árvore (`.../scratchpad/b72work`), com os dois casos novos e um caso a mais escritos em arquivo de rascunho e anexados ao fim do arquivo de teste **da cópia**. O worktree nunca recebeu mutação (`git status --porcelain` vazio depois de tudo).

- Base: arquivo de teste `tests 50 / pass 50 / fail 0`. Da raiz do worktree: `npm run lint` 0, `npm run typecheck` 0, `npm test` **1665 / 1665** (fail 0, skipped 0), "Piso de cobertura: OK.", `src/lib/**` 94.62% (piso 93), 94.07% (92), 94.62% (92), `src/app/api/**` 93.92% (91), 91.65% (84), 95.12% (94).
- Com os casos do esboço (abaixo) contra o módulo real: arquivo `tests 53 / pass 53 / fail 0`, `eslint` do arquivo 0.

**Mutações do plano (vivas hoje, mortas pelos casos novos):**

| Mutação | Diff exato no módulo | Suíte atual (50) | Esboço (53) | Quem mata |
|---|---|---|---|---|
| **M-A** (Q28-09): uma linha a menos por arquivo não carregado, só no veredito | `:278` `sum.LF + notLoadedLines` → `sum.LF + notLoadedLines - notLoaded.length` | **50/50 verde (viva)** | 51/53 | AC1 **e** AC2 |
| **M-B** (Q28-11): só o primeiro arquivo não carregado conta (medida e veredito) | `:252` `notLoaded.reduce(` → `notLoaded.slice(0, 1).reduce(` | **50/50 verde (viva)** | 52/53 | **só** AC2 |

O que cada mutação faz com as entradas do plano (módulo real contra mutante, mesmas entradas):

| Entrada | Módulo real | M-A | M-B |
|---|---|---|---|
| a.ts 10/10, b.ts (10 linhas) não carregado, piso 51 | `ok false`, `src/lib/**: linhasEscopoInteiro 50.00% abaixo do piso 51%` | `ok true`, `[]` (10/19 = 52.63%) | igual ao real |
| a.ts 10/10, b.ts e c.ts não carregados, piso 34 | `ok false`, `src/lib/**: linhasEscopoInteiro 33.33% abaixo do piso 34%` | `ok true`, `[]` (10/28 = 35.71%) | `ok true`, `[]` (10/20 = 50%) |

**Mensagens exatas do módulo real, letra a letra** (copiadas da saída, conferidas por `assert.deepEqual` passando contra o módulo):

1. `src/lib/**: linhasEscopoInteiro 50.00% abaixo do piso 51%`
2. `src/lib/**: linhasEscopoInteiro 33.33% abaixo do piso 34%`

Medidas do escopo nos dois casos (`scopes[0].measured.linhasEscopoInteiro`): `50` e `33.33333333333333`; `notLoaded` = `['src/lib/b.ts']` e `['src/lib/b.ts', 'src/lib/c.ts']`. As mensagens do plano estão **idênticas** às reais (casas decimais, texto e escopo): nenhuma divergência de texto.

### Mutações vizinhas na mesma conta (todas rodadas em cópia, suíte atual de 50 e depois com o esboço)

| Id | Mutação | Suíte atual (50) | Com o esboço | Decisão |
|---|---|---|---|---|
| V1 | só o primeiro arquivo conta, só no veredito (`:278`) | **viva** | morta pelo AC2 | coberta pelos casos do plano |
| V3 | só o último arquivo conta, só no veredito (`:278`) | **viva** | morta pelo AC2 | idem |
| V4 | uma linha a menos no total (não por arquivo), só no veredito | **viva** | morta pelo AC1 e AC2 | idem |
| N6 | só o primeiro arquivo conta, só na medida (`:254`) | **viva** | morta pelo AC2 | idem (a medida é a da mensagem) |
| **V7** | a partir de **2** arquivos não carregados, a contagem vale em dobro, só no veredito (`... + (notLoaded.length > 1 ? notLoadedLines : 0)`) | **viva** | **viva com AC1 e AC2; morta só pelo AC3 abaixo** (por exceção: `piso de cobertura: contagem do lcov grande demais para comparar com exatidão (src/lib/**: linhasEscopoInteiro)`, recusa D4) | **proposta: AC3 (D1)** |
| **V8** | do segundo arquivo em diante conta em dobro, só no veredito (`... + notLoaded.slice(1).reduce(...)`) | **viva** | **viva com AC1 e AC2; morta só pelo AC3** | **proposta: AC3 (D1)** |
| **N1** | arquivo vazio não carregado conta 1 linha (`Math.max(1, physicalLineCount(...))` em `:252`) | **viva** | **viva** (os casos do esboço não têm arquivo vazio) | **decisão do `@po` (D2)**; morre com um caso de arquivo vazio (rascunho medido, abaixo) |
| N3 | linha "total, só relatório": não carregados em dobro (`:328`) | viva | viva | fora de escopo (D3): só tabela, nenhum veredito |
| N4 | `counts.notLoadedLines` com `+ 1` (`:266`) | viva | viva | fora de escopo (D3): campo que nenhum teste nem código lê |
| N5 | arquivo vazio fora de `notLoaded` | viva | viva | **equivalente no veredito** (soma 0); só mudaria a lista `notLoaded` |
| V2 | uma linha a menos por arquivo, só na **medida** (`:254`) | **morta** (2 falhas: `AC3` de `:130` e `REL-FIX-028 AC3`) | morta | já coberta |
| V5 | uma linha a **mais** por arquivo, só no veredito | **morta** (1 falha: `REL-FIX-028 AC3`) | morta | já coberta |
| V6 | arquivos não carregados ignorados no veredito | **morta** (3 falhas) | morta | já coberta |
| N2 | `notLoaded` calculado sobre todos os arquivos de `src`, não só os do escopo | **morta** (3 falhas, entre elas as de CLI) | morta | já coberta ("arquivo não carregado fora do escopo") |

"Contagem certa no veredito e errada na mensagem" é a V2 invertida: a mensagem usa a medida de `:254`, e a V2 e a N6 mostram que errar a medida já derruba testes (`AC3` de `:130`) ou cai nos casos novos. "Medida igual ao piso" com arquivo não carregado já é testado (`REL-FIX-028 AC3`, 10/10 contra 50 passa); com dois arquivos, vira o AC3 proposto.

Caso de rascunho do N1 (medido; não faz parte dos ACs sem decisão do `@po`): árvore com `src/lib/a.ts` (`tenLines`) e `src/lib/b.ts` (conteúdo `''`), lcov só com a.ts (LF 10, LH 10), piso 100: real `ok true`, `[]`; N1 reprova com `90.91% abaixo do piso 100%`; arquivo `tests 51 / pass 50 / fail 1` com a mutação. O caso exige `withTree` e `evaluateCoverage` direto (o `evaluateLcovText` põe `tenLines` em todo arquivo). `find web/src -size 0` com `.ts` ou `.tsx` não achou nenhum arquivo vazio hoje.

## Valor

Dá ao `@dev` de amanhã um vermelho imediato se ele "simplificar" a conta das linhas não carregadas (`:246-254`, `:278`): hoje as duas simplificações do plano e mais seis variantes passam com a suíte verde. Custo: poucas linhas de teste, nenhuma de produção. Sem efeito hoje: o gate real só tem arquivos não carregados em número pequeno e com folga.

## Comportamento esperado

Nenhum comportamento muda. `web/scripts/lib/coverage-floor.mjs`, `web/scripts/check-coverage-floor.mjs` e `web/tests/coverage-floor.json` ficam byte a byte iguais; `web/tests/unit/coverage-floor.test.ts` só **cresce**, no fim (depois da linha 1121).

## Casos de teste novos (contas exatas)

Notação: veredito exato `hit * 100 < piso * found` (`:220`); `found = LF + linhas não carregadas`. Todas as saídas foram **executadas** contra o módulo real desta árvore.

| # | Entrada | Conta | Saída esperada | Mata |
|---|---|---|---|---|
| C1 | `src/lib/a.ts` no lcov LF 10, LH 10; `b.ts` (10 linhas) existe e não está no lcov; piso `linhasEscopoInteiro` 51 | `found = 20`; `10·100 = 1000 < 51·20 = 1020` → abaixo; `value` 50 < 51 (sem recusa D4) | `ok false`; `violations` = `['src/lib/**: linhasEscopoInteiro 50.00% abaixo do piso 51%']` | M-A, V4 |
| C2 | idem, mas `b.ts` e `c.ts` (10 linhas cada) não carregados; piso 34 | `found = 30`; `1000 < 34·30 = 1020` → abaixo; `value` 33.33 < 34 | `ok false`; `['src/lib/**: linhasEscopoInteiro 33.33% abaixo do piso 34%']` | M-A, M-B, V1, V3, V4, N6 |
| C3 (proposto, D1) | `a.ts` no lcov LF 20, LH 20; `b.ts` e `c.ts` não carregados; piso 50 | `found = 20 + 20 = 40`; `20·100 = 2000 = 50·40` → **no piso, passa** | `ok true`; `violations = []` | V7, V8 (por exceção, recusa D4) |

## Esboço verificado (cópia fora da árvore; não é a implementação, o `@dev` escreve a sua)

Acrescentado ao **fim** do arquivo de teste da cópia, só com ajudantes já existentes. Rodado em `e7370a4` (Node 22.23.5): arquivo `tests 53 / pass 53 / fail 0`; `eslint` do arquivo 0.

```ts
// REL-FIX-032 (B-72): contagem das linhas de arquivo não carregado no veredito (TEST-RF28-01).
// Cada caso chama o módulo direto, sem capturar exceção, e afirma ok e a lista inteira de violations.
test('REL-FIX-032 AC1 (TEST-RF28-01): um arquivo não carregado de 10 linhas conta as 10 no veredito (50.00% contra 51)', () => {
  const files = ['src/lib/a.ts', 'src/lib/b.ts']
  const { result } = evaluateLcovText(record('src/lib/a.ts', { LF: 10, LH: 10 }), files, { linhasEscopoInteiro: 51 })
  assert.equal(result.ok, false)
  assert.deepEqual(result.violations, ['src/lib/**: linhasEscopoInteiro 50.00% abaixo do piso 51%'])
})

test('REL-FIX-032 AC2 (TEST-RF28-01): dois arquivos não carregados contam os dois no veredito (33.33% contra 34)', () => {
  const files = ['src/lib/a.ts', 'src/lib/b.ts', 'src/lib/c.ts']
  const { result } = evaluateLcovText(record('src/lib/a.ts', { LF: 10, LH: 10 }), files, { linhasEscopoInteiro: 34 })
  assert.equal(result.ok, false)
  assert.deepEqual(result.violations, ['src/lib/**: linhasEscopoInteiro 33.33% abaixo do piso 34%'])
})

test('REL-FIX-032 AC3 (TEST-RF28-01): dois arquivos não carregados, medida exatamente no piso passa', () => {
  const files = ['src/lib/a.ts', 'src/lib/b.ts', 'src/lib/c.ts']
  const { result } = evaluateLcovText(record('src/lib/a.ts', { LF: 20, LH: 20 }), files, { linhasEscopoInteiro: 50 })
  assert.equal(result.ok, true, result.violations.join('; '))
  assert.deepEqual(result.violations, [])
})
```

## Critérios de Aceitação

Regra comum: cada caso chama `evaluateLcovText` **direto**, sem `try/catch`, `assert.throws` nem `assert.doesNotThrow` em volta (a recusa D4 tem de derrubar o teste por exceção); o caso "reprova" afirma `ok` igual a `false` **e** `violations` igual à lista inteira; o caso "passa" afirma `ok` igual a `true` e `violations` igual a `[]`. Mensagens comparadas por igualdade (`assert.deepEqual`), nunca por `match`.

1. **AC1 (TEST-RF28-01, um arquivo não carregado a 1 ponto do piso; C1):** árvore com `src/lib/a.ts` e `src/lib/b.ts` (10 linhas físicas cada, `tenLines`), lcov só com `a.ts` (LF 10, LH 10), piso de escopo `linhasEscopoInteiro` 51: `ok false` e `violations` igual a `['src/lib/**: linhasEscopoInteiro 50.00% abaixo do piso 51%']`.
2. **AC2 (TEST-RF28-01, dois arquivos não carregados; C2):** a mesma árvore com `src/lib/c.ts` a mais, lcov só com `a.ts` (LF 10, LH 10), piso 34: `ok false` e `violations` igual a `['src/lib/**: linhasEscopoInteiro 33.33% abaixo do piso 34%']`.
3. **AC3 (proposto, depende de D1; C3):** árvore com `a.ts`, `b.ts` e `c.ts`, lcov só com `a.ts` (LF 20, LH 20), piso 50: `ok true` e `violations` igual a `[]`.
4. **AC4 (cada mutação morre):** aplicadas **em cópia `git archive HEAD` fora da árvore**, uma por vez e com o módulo restaurado a cada uma, com o arquivo de teste ficando **vermelho** e **verde** com o módulo original; antes dos testes novos as mesmas mutações dão verde (50/50):
   - M-A (diff acima): falha o AC1 e o AC2 (51 e 52 do esboço);
   - M-B (diff acima): falha **só** o AC2 (o AC1 passa, por construção: com um arquivo não carregado "só o primeiro" é o certo);
   - V7 e V8 (se o AC3 entrar): falha o AC3 por exceção (recusa D4).
   Registrar no Dev Agent Record a saída `pass/tests` de cada mutação e o teste que falhou.
5. **AC5 (nenhum teste existente editado):** `git diff -U0 -- web/tests/unit/coverage-floor.test.ts` mostra só linhas `+` (nenhuma `-`), todas depois da linha 1121; os 50 testes atuais seguem passando sem edição, nenhum pulado (`skip`/`todo`) nem afrouxado.
6. **AC6 (arquivos intocados):** `git diff --stat` do trabalho mostra só `web/tests/unit/coverage-floor.test.ts` e esta story; `web/scripts/lib/coverage-floor.mjs`, `web/scripts/check-coverage-floor.mjs` e `web/tests/coverage-floor.json` com diff vazio. Nenhum ajudante, tipo ou `import` novo no arquivo de teste.
7. **AC7 (a contagem só cresce):** `grep -c '^test(' web/tests/unit/coverage-floor.test.ts` passa de 50 para **52** (**53** com o AC3) e `node --experimental-strip-types --test tests/unit/coverage-floor.test.ts` (dentro de `web/`) reporta `fail 0` e esse total; `grep -c 'assert\.'` passa de 182 para um número maior (188 no esboço).
8. **AC8 (gate de saída):** da raiz, `npm run lint`, `npm run typecheck` e `npm test` verdes, e a saída do `npm test` traz **"Piso de cobertura: OK."** (hoje 1665 testes; esperado 1667, ou 1668 com o AC3, por conta); `npm run check:predeploy` recomendado antes de entregar (`.claude/CLAUDE.md`).
9. **AC9 (sem PII e sem caractere invisível):** os testes usam só caminhos sintéticos `src/lib/*.ts` e números; nenhum caractere invisível literal nos arquivos tocados: `LC_ALL=C.UTF-8 grep -nP '[\x{200B}-\x{200F}\x{202A}-\x{202E}\x{2060}-\x{2064}\x{FEFF}\x{00AD}]' web/tests/unit/coverage-floor.test.ts docs/stories/REL-FIX-032.*.md` sem saída; `git status --porcelain` limpo depois de cada mutação e ao fim.

## Mutantes que `@dev` e `@qa` devem matar

M-A e M-B (obrigatórias, as do plano); V7 e V8 (se o AC3 entrar). Variantes para o `@qa` tentar além delas: V1, V3, V4 e N6 (já mortas pelo AC2 no esboço); qualquer troca de `notLoaded.reduce` por filtro, `slice` ou `find`; subtrair ou somar um valor fixo à contagem só no veredito. Vivas e aceitas: N3, N4 (só relatório) e N5 (equivalente no veredito); N1 conforme D2.

## Tarefas

- [ ] Ler `.claude/CLAUDE.md`, `web/AGENTS.md`, esta story e o gate da `REL-FIX-028` (`:149-156`, `:203-217`).
- [ ] Criar cópia `git archive HEAD` fora da árvore e confirmar a base: `tests 50 / pass 50` no arquivo.
- [ ] Aplicar M-A e M-B na cópia, rodar o arquivo e confirmar **verde (50/50)**: as duas vivas, o "vermelho" de partida.
- [ ] Escrever o AC1 no fim do arquivo de teste, verde contra o módulo real; aplicar M-A, confirmar vermelho; restaurar.
- [ ] Escrever o AC2, verde; aplicar M-A e M-B, confirmar vermelho (M-B só no AC2); restaurar.
- [ ] Se D1 for aprovada, escrever o AC3, verde; aplicar V7 e V8, confirmar vermelho por exceção D4; restaurar.
- [ ] Conferir AC5, AC6 e AC7 por `git diff -U0`, `git diff --stat` e contagem de `test(`.
- [ ] Rodar da raiz `npm run lint`, `npm run typecheck`, `npm test` (procurar "Piso de cobertura: OK.").
- [ ] Marcar as caixas, preencher a File List e o Dev Agent Record (mutações com `pass/tests` e o teste que falhou).

## Riscos

1. **Teste que passa pela razão errada.** V7 e V8 não viram "veredito errado", viram **exceção** (recusa D4); o AC3 deve deixar a exceção subir (nada de `try/catch`).
2. **Caso que não distingue.** O AC1 sozinho **não mata a M-B** (com um arquivo só, "só o primeiro" dá o mesmo resultado): o AC2 é obrigatório. O texto do plano diz "cada caso mata a mutação citada"; vale para a M-A (AC1 e AC2) e para a M-B (só o AC2).
3. **Mensagens literais frágeis.** Prender `50.00%` e `33.33%` é intencional (a `REL-FIX-020`, a `024` e a `028` fazem o mesmo); se a mensagem mudar, é de propósito e o teste se edita na story que a muda.
4. **Tentação de tocar o módulo.** Qualquer diff em `coverage-floor.mjs` reprova o AC6; defeito de verdade vira achado, não correção aqui.
5. **`tests/unit/**` entra no `npm test` por glob** (`web/scripts/run-unit-tests.mjs`): nenhuma lista a atualizar.

## Fora de escopo

- Qualquer mudança em `coverage-floor.mjs`, `check-coverage-floor.mjs`, `coverage-floor.json`, no runner ou no CI.
- Os residuais aceitos da `REL-FIX-028` (`INFO-RF28-01` e `02`: A02, A06, A07, A13, A20, só com piso de 16 ou mais algarismos ou contagens perto de 2^53) e `DOC-RF28-01`.
- N3 e N4 (linha "total, só relatório" e `counts.notLoadedLines`): não afetam veredito nem mensagem (D3).
- Teste pelo CLI (`check-coverage-floor.mjs`); o veredito e a mensagem são os do módulo.
- Editar o plano, os gates ou `.aiox-core/`.

## Não conferido

- **CI do GitHub e `npm run check:predeploy`:** não rodados; sem push nem PR.
- **`npm test` da raiz com os casos novos:** só medi o arquivo isolado com o esboço (53/53); o total esperado (1667 ou 1668) é por conta sobre os 1665 medidos.
- **Node diferente de 22.23.5:** não conferido (`toFixed` e `String` de número são do ECMAScript).
- **Se existe, hoje, algum arquivo `.ts` ou `.tsx` vazio em outro lugar de `web/`:** só procurei em `web/src`.
- **Varredura exaustiva de mutações da conta:** só as listadas (V1 a V8, N1 a N6, M-A, M-B); não refiz a referência independente do `@qa` da `REL-FIX-024`.
- **CodeRabbit:** CLI só no WSL do dono; indisponível neste ambiente Linux.

## Invariantes respeitados

Conferidos contra `.claude/CLAUDE.md`: (1) migrations append-only: nenhuma tocada; (2) tenancy por `clinic_id`: sem dado clínico, sem rota, sem banco; (3) service role: não usada; (4) cron: não tocado; (5) calculadoras não homologadas: não tocadas; (6) produção: sem runbook nem produção; (7) sem PII em logs, eventos ou relatórios: só caminhos sintéticos `src/lib/*.ts` e números. Constitution: Art. III (story antes do trabalho), IV (nada inventado: cada afirmação cita arquivo:linha ou execução), V (lint, typecheck e test verdes).

## Divergências entre a linha B-72 do plano e o código desta árvore

1. **Mensagens e números do plano estão certos:** as duas mensagens do critério são idênticas às que o módulo devolve (`50.00% abaixo do piso 51%` e `33.33% abaixo do piso 34%`); a suíte tem mesmo 50 testes; o código está certo.
2. **"Cada caso mata a mutação citada":** o caso 1 (b.ts, piso 51) mata a M-A mas **não** a M-B; o caso 2 (b.ts e c.ts, piso 34) mata as **duas**. Medido.
3. **O plano não cita** as variantes V7 e V8 (contagem a mais com 2 ou mais não carregados, só no veredito); os dois casos do plano reprovam e não as pegam. Proposta: AC3 (D1).
4. **"Só é testada com um arquivo não carregado e com folga de 5 pontos":** confirmado (`:1038-1046`, 45.00 contra 50; e `:130-141`, 50 contra 80, folga de 30).

## Decisões abertas para o `@po`

| # | Decisão | Proposta do `@sm` | Motivo |
|---|---|---|---|
| D1 | Incluir o AC3 (dois não carregados, medida no piso passa), que o plano não pede? | **Incluir.** Sobem de 2 para 3 testes novos e a estimativa fica 0,05 d. | V7 e V8 estão vivas hoje e com os dois casos do plano; os dois reprovam, então uma contagem a mais só no veredito não muda o resultado deles (a mensagem sai da medida certa). Só o caso "no piso passa" derruba (por recusa D4). Cinco linhas de teste, sem ajudante novo. |
| D2 | Incluir o caso do arquivo vazio não carregado (N1)? | **Não incluir.** Registrar como residual. | Vive hoje, mas exige `withTree` e `evaluateCoverage` direto (fora do ajudante dos casos), e não há arquivo `.ts` ou `.tsx` vazio em `web/src` (conferido). Se o `@po` quiser, o rascunho está medido na seção "Mutações vizinhas". |
| D3 | Abrir linha nova no plano para N3 e N4 (só relatório)? | **Não abrir.** | Não afetam veredito, mensagem nem CI; só a tabela "total, só relatório". Se o `@po` preferir registrar, texto na seção "Texto proposto para o plano" (B-84). |
| D4 | Um teste por AC, com o nome `REL-FIX-032 ACn (TEST-RF28-01): ...`? | **Sim**, como a `REL-FIX-028`. | Mutação que falha aponta o AC; consistência com o arquivo. |

## Texto proposto para o plano

**Linha B-72 quando implementada** (6 colunas, 7 barras; `<...>` é do orquestrador depois do PR e do merge; ajustar "2 testes novos (50 → 52)" para "3 (50 → 53)" se D1 entrar):

```
| B-72 | **Implementada em 2026-12-07, aguardando CI do PR e merge** (story `REL-FIX-032`, GO <n>/10 do `@po`; gate do `@qa` <veredito>). Só testes: <2 ou 3> testes novos no fim de `coverage-floor.test.ts` (50 → <52 ou 53>, nenhuma linha existente editada); `coverage-floor.mjs`, `check-coverage-floor.mjs` e `coverage-floor.json` intocados. Mortas agora, vivas antes (50/50): uma linha a menos por arquivo não carregado só no veredito (o caso de 50.00% contra 51 e o de 33.33% contra 34 as derrubam) e só o primeiro arquivo não carregado contando (só o de 33.33% contra 34 a derruba); <se D1: e as variantes "a partir de 2 arquivos conta em dobro", mortas por recusa pelo caso de dois não carregados no piso>. Fecha `TEST-RF28-01`. Origem: gate da `REL-FIX-028`. Baixa prioridade | `@dev` `@qa` | B-69 | 0,05 d | Casos novos no fim de coverage-floor.test.ts: a.ts 10/10 com b.ts de 10 linhas não carregado contra 51 reprova com "src/lib/**: linhasEscopoInteiro 50.00% abaixo do piso 51%"; a.ts 10/10 com b.ts e c.ts não carregados contra 34 reprova com "src/lib/**: linhasEscopoInteiro 33.33% abaixo do piso 34%"; <se D1: a.ts 20/20 com b.ts e c.ts não carregados contra 50 passa>; cada caso mata a mutação citada (o primeiro só a de uma linha a menos; o segundo as duas); nenhum teste existente editado; lint, typecheck e test verdes |
```

**Linha nova só se o `@po` quiser (D2 e D3 em aberto; números livres a partir de B-84):**

```
| B-84 | Resíduos de teste da contagem das linhas não carregadas no piso de cobertura, depois da `REL-FIX-032` (só testes, sem mudar código): arquivo vazio não carregado contado como 1 linha (hoje sobrevive; não há arquivo `.ts` vazio em `web/src`), linha "total, só relatório" e `counts.notLoadedLines` sem teste (não afetam veredito). Código atual certo. Origem: story `REL-FIX-032`. Baixíssima prioridade | `@dev` `@qa` | B-72 | 0,05 d | Caso novo no fim de coverage-floor.test.ts: a.ts 10/10 com b.ts vazio não carregado contra 100 passa; teste da linha total do relatório; nenhum teste existente editado; lint, typecheck e test verdes |
```

**Gate que recebe o bloco de fechamento:** `docs/qa/gates/REL-FIX-028-testes-do-piso-de-cobertura-que-faltam-depois-da-rel-fix-024.yml`, em bloco novo no fim, depois de `post_merge` (`:368-387`), marcando `TEST-RF28-01` como `closed` com o PR, o merge e as mutações M-A e M-B mortas (vivas com 50/50; mortas pelos casos novos), como a `REL-FIX-028` fez no gate da `REL-FIX-024`.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-07 | 0.1 | Rascunho a partir do item B-72 do plano e do achado TEST-RF28-01: M-A e M-B vivas com a suíte de 50 testes e mortas pelos dois casos do plano (esboço 53/53 no módulo real); as mutações vizinhas V1 a V8 e N1 a N6 medidas; V7 e V8 (contagem a mais com 2 ou mais não carregados) vivas com os dois casos do plano, proposta de AC3; decisões D1 a D4 para o `@po`. Status Draft. | `@sm` (River) |
