# REL-FIX-056 — Idade do Lab Free: caso fixo da véspera do primeiro aniversário com um 29/02 no intervalo (fecha a burla "365 dias = 1 ano")

**Status:** Done (2026-12-08; mesclada pelo PR #121, merge `490e3af`; gate do `@qa` PASS; CI do PR: run `48071173935` (`pull_request`, cabeça `e1a77f1`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2199 testes, `src/lib/**` 95.05%, 94.40% e 94.87% contra o piso 93/92/92 e `src/app/api/**` 93.95%, 91.94% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 213 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** só teste (SDC); **nenhum arquivo de `web/src` muda** · **Data:** 2026-12-08
**Base do levantamento:** `main` em `1d95821` (Node 22.23.5): `npm test` **2171/2171**, "Piso de cobertura: OK.", `lint` 0, `typecheck` 0.
**Origem:** item **B-103** de `docs/plano-conclusao-2026-12.md:155` (origem: B-43; achado low TEST-RF48-01 do gate `docs/qa/gates/REL-FIX-048-idade-do-lab-free-nascido-em-29-02-no-limite-de-um-ano.yml`, reescrita A11).
**Executor:** `@dev` (teste) e `@qa` (mutantes e gate) · **Estimativa:** **0,05 d**, a da linha B-103, mantida (um arquivo de teste, 2 casos de 3 linhas e um comentário; o tempo vai nas rodadas de mutante; palpite, não medido; mantida pelo `@po`, D3).
**Dependência:** `REL-FIX-048` (B-43), Done e no `main` (PR #112). Árvore do levantamento: `1d95821`.
**Numeração:** `REL-FIX-056` indicada pelo orquestrador.

## Problema

### Em linguagem simples (para o dono)

Na planilha pública (Lab Free), a idade do pet sai em texto: "11 meses" até a véspera do primeiro aniversário e "1 ano" a partir do dia do aniversário. A `REL-FIX-048` acertou o caso difícil de quem nasceu em 29/02 (em 28/02 do ano seguinte já é "1 ano", e não "12 meses").

O código de hoje está certo e não há erro na tela. O que falta é um teste: o `@qa`, ao tentar estragar o código de propósito, achou uma troca simples ("um ano são 365 dias") que escreve "1 ano" um dia cedo, na véspera do aniversário, para todo pet nascido entre 01/03 de um ano e 28/02 do ano bissexto seguinte (o intervalo guarda um 29/02, então só tem 365 dias, e não 366). Essa troca passa em todos os testes de hoje, no `lint` e no `typecheck`. Esta story põe no teste um ou dois casos com datas fixas que a derrubam. Nada muda na tela, no servidor nem em dado gravado.

### No código (conferido em `1d95821`)

| O quê | Onde | Fato |
|---|---|---|
| Regra | `web/src/lib/lab-free/age.ts:12-26` | `differenceInYears(now, birth) >= 1` → "1 ano" ou "N anos"; senão `differenceInMonths`: `months >= 12` → "1 ano" (limite do 29/02, REL-FIX-048), `months >= 1` → "1 mês" ou "N meses", senão "menos de 1 mês" |
| Chamador único | `web/src/components/ferramentas/lab-free/FreeDashboard.tsx:75` (`formatLabFreeAge(patient.birthDate, new Date())`); usos de `age` em `:126` (cabeçalho), `:220` e `:267` (linha "Idade") | Texto de tela calculado no navegador, só exibição. O PDF do Lab Free, o `/lab`, laudo gravado e exportação não usam este texto (gate da `REL-FIX-048`, `diff_scope`; chamador reconferido por `grep` em `web/src`) |
| Teste | `web/tests/unit/lab-free-idade.test.ts` | 36 testes: tabela "Casos de exibição" (linhas 1 a 33), propriedade AC4 da `REL-FIX-048` (janela fixa 2023 a 2024, 803.369 pares; só confere conjunto de textos, ausência de "12 meses" e ordem crescente), caracterização do antes e guardrail de fonte do `FreeDashboard` |
| O furo | linhas 9, 26 e 32 do teste | Nenhum caso fixo tem véspera de aniversário **com 29/02 no intervalo**: a linha 26 é véspera de quem nasceu em 29/02; as linhas 9 e 32 não cruzam 29/02; a propriedade AC4 respeita a ordem e o conjunto, que a reescrita também respeita |

## Reprodução por execução (2026-12-08, Node 22.23.5, `1d95821`)

Tudo em **cópias** de `git archive HEAD` fora da árvore (`web/node_modules` por ligação simbólica; a árvore de trabalho não foi tocada), em `/tmp/claude-0/s/933048846366/scratchpad/sm-b103/`. A máquina roda em UTC (`TZ` vazio). Saídas: `base-test.out`, `r1-test.out`, `r2-test.out`, `p-test.out`, `p3-test.out`, `tabela.out`, `varredura.out`, `mutantes.out`, `mutantes-base.out`, `mutantes-p3.out`, `prototipo-p3.diff`.

### 1. O problema: as reescritas "365 dias = 1 ano" passam por tudo

| Cópia | Alteração em `age.ts` | `npm test` | `lint` | `typecheck` |
|---|---|---|---|---|
| `base` | nenhuma | **2171/2171**, piso OK | exit 0 | exit 0 |
| `m-r1` (R1 = A11 do gate) | `if (months >= 12 \|\| differenceInDays(now, birth) >= 365) return '1 ano'` (mais o import de `differenceInDays`) | **2171/2171**, piso OK | exit 0 | exit 0 |
| `m-r2` (R2) | `if (differenceInDays(now, birth) >= 365) return '1 ano'` (troca a regra de meses pela de dias) | **2171/2171**, piso OK | exit 0 | exit 0 |

O que o código de hoje escreve e o que cada reescrita escreveria (`now` ao meio-dia local; saída idêntica em `TZ=UTC` e `TZ=America/Sao_Paulo`; `tabela.out`):

| Nascimento | `now` | Dias | Hoje | R1 | R2 | R3 (`dias >= 364`) |
|---|---|---|---|---|---|---|
| 01/03/2023 | 29/02/2024 (véspera, 29/02 é o último dia) | 365 | **11 meses** | 1 ano | 1 ano | 1 ano |
| 15/06/2023 | 14/06/2024 (véspera, 29/02 no meio) | 365 | **11 meses** | 1 ano | 1 ano | 1 ano |
| 31/12/2023 | 30/12/2024 (véspera, 29/02 no meio) | 365 | **11 meses** | 1 ano | 1 ano | 1 ano |
| 01/03/2019 | 29/02/2020 (véspera, 29/02 no fim) | 365 | **11 meses** | 1 ano | 1 ano | 1 ano |
| 01/03/2023 | 01/03/2024 (aniversário) | 366 | 1 ano | 1 ano | 1 ano | 1 ano |
| 01/03/2023 | 28/02/2024 (dois dias antes) | 364 | 11 meses | 11 meses | 11 meses | 1 ano |
| 01/03/2024 | 28/02/2025 (véspera, sem 29/02) | 364 | 11 meses | 11 meses | 11 meses | 1 ano |
| 07/12/2025 | 06/12/2026 (véspera, sem 29/02) | 364 | 11 meses | 11 meses | 11 meses | 1 ano |
| 28/02/2023 | 27/02/2024 (véspera, 29/02 depois) | 364 | 11 meses | 11 meses | 11 meses | 1 ano |
| 29/02/2024 | 28/02/2025 (decisão do `@po` da 048) | 365 | 1 ano | 1 ano | 1 ano | 1 ano |
| 29/02/2024 | 27/02/2025 | 364 | 11 meses | 11 meses | 11 meses | 1 ano |

Leitura: R1 e R2 só erram quando há 29/02 em `(nascimento, now]` e o nascimento é de 01/03 em diante (365 dias na véspera); R3 erra em toda véspera (já morre hoje, nas linhas 9, 26 e 32).

**Varredura** (`varredura.out`): nascimentos de 2018-01-01 a 2030-12-31 (4748), `now` até 370 dias depois (1.761.508 pares por fuso e por horário), em `TZ=UTC` e `TZ=America/Sao_Paulo`, com `now` às 12:00:00, 00:00:00 e 23:59:59: R1 e R2 escrevem texto diferente do de hoje em **1095 pares, 1095 nascimentos, um por nascimento (a véspera)**, nas seis combinações. A premissa da linha B-103 (1095 pares) confere. O "código de hoje está certo" confere por uma definição independente (`addYears(birth, 1) <= now`, sozinha ou com `months >= 12`): **0 diferenças** nas seis combinações, com uma exceção sem efeito neste teste (ver "Não conferido", item 3).

### 2. O caso novo derruba as reescritas (protótipo; não é a entrega)

`p3` = `base` com dois testes novos (linhas 34 e 35, abaixo), `prototipo-p3.diff` (21 linhas). Arquivo: **38/38** em `UTC` e `America/Sao_Paulo`; `npm test` inteiro **2173/2173**, piso OK, `lint` 0, `typecheck` 0 (`p3-test.out`, `p3-lint.out`, `p3-tc.out`). Só o arquivo de teste difere de `1d95821` (`diff -rq` de `web/src`: igual). Com só a linha 34: `npm test` 2172/2172 (`p-test.out`).

Tabela completa de reescritas, "falhas / testes do arquivo" em `UTC` e `America/Sao_Paulo` (igual nos dois, salvo onde dito): ver "Mutantes e reescritas".

## Valor

Fecha a única reescrita viva achada no gate da `REL-FIX-048`, com um teste de 3 linhas. Sem ele, quem "simplificar" a regra de idade para dias passa em todo o gate (cobertura de `age.ts` 100% inclusive) e o texto de tela volta a errar um dia por ano de nascimento afetado (1 em cada 4 anos de nascimento, na véspera). Risco de produto hoje: nenhum; é proteção contra regressão.

## Desenho (proposta do `@sm`; decidida pelo `@po`, ver "Decisões do `@po`")

Casos fixos na tabela "Casos de exibição", **depois da linha 33 e antes do comentário "AC4 da REL-FIX-048"**, no mesmo estilo (`assert.strictEqual`, esperado literal escrito à mão, `now` montado com `new Date(ano, mês, dia, 12, 0, 0)` local e nascimento `YYYY-MM-DD` lido pelo `parseISO` como meia-noite local; os dois lados locais, como o AC3 da `LAB-FIX-007`: não dependem do relógio da máquina nem do fuso):

| Linha | Nascimento | `now` (meio-dia local) | Esperado | Mata |
|---|---|---|---|---|
| **34** (obrigatória, a da linha B-103) | `'2023-03-01'` | `new Date(2024, 1, 29, 12, 0, 0)` | `'11 meses'` | R1, R2, R10, R11, R14 (e R8, R7 em `America/Sao_Paulo`) |
| **35** (proposta do `@sm`, D1) | `'2023-06-15'` | `new Date(2024, 5, 14, 12, 0, 0)` | `'11 meses'` | R1, R2, R10, R14, **R15** (único que sobrevive à 34) |

Por que a 35: na 34 o 29/02 é o próprio `now`; na 35 ele fica **no meio** do intervalo (nascimento em junho, `now` em junho do ano bissexto). A reescrita R15 (`months >= 12 || (now.getMonth() >= 2 && isLeapYear(now) && differenceInDays(now, birth) >= 365)`) é artificial, mas é a única do conjunto que passa na 34 (0/37) e cai na 35 (1/38). Custo: 3 linhas e +1 teste.

**Comentário curto** acima dos casos (como o da `REL-FIX-048`): quem nasceu entre 01/03 de um ano e 28/02 do ano bissexto seguinte completa 365 dias, e não 366, na véspera do aniversário; "1 ano" aí seria a regra "365 dias = 1 ano". Atualizar o comentário do cabeçalho da tabela (`// Tabela "Casos de exibição" da story, 33 linhas (...)`) para 35 linhas e citar a `REL-FIX-056` (como a `REL-FIX-048` fez de 25 para 33).

**Alternativas descartadas:**
- *Oráculo na propriedade AC4* (comparar com `addYears(birth, 1) <= now` nos 803.369 pares): o teste já diz "a ordem é lida do texto, não do date-fns"; um oráculo repete a implementação com outra função do mesmo pacote e custa de 3 a 15 s por execução (INFO-RF48-01). Não prototipado.
- *Alargar a janela do AC4*: o próprio teste manda não alargar (custo medido pelo `@po` da 048).
- *Mais casos de véspera* (por exemplo 364 dias, `'2023-03-01'` em 28/02/2024): medido em `p2` (um caso extra): não mata nada novo, porque R3 já morre nas linhas 9, 26 e 32.

## Critérios de Aceitação

Todos testáveis por unidade. Só o arquivo `web/tests/unit/lab-free-idade.test.ts` muda (mais a story e a linha do plano).

1. **AC1 — caso obrigatório (linha 34).** Um teste novo: `formatLabFreeAge('2023-03-01', new Date(2024, 1, 29, 12, 0, 0))` é exatamente `'11 meses'` (`assert.strictEqual`, literal), com título que cita nascimento, `now`, "véspera do 1º aniversário" e "365 dias".
2. **AC2 — caso no meio do intervalo (linha 35; obrigatório pela D1 do `@po`).** Um teste novo: `formatLabFreeAge('2023-06-15', new Date(2024, 5, 14, 12, 0, 0))` é exatamente `'11 meses'` (`assert.strictEqual`, literal), com título que cita nascimento, `now` e "29/02 no meio".
3. **AC3 — reescritas caem.** Em cópia, R1, R2, R10, R14, P1, P2 e P6 deixam as linhas 34 e 35 vermelhas; P8 e P10 deixam só a linha 34 vermelha; R15 e P9 deixam só a linha 35 vermelha; nos dois fusos (`TZ=UTC` e `TZ=America/Sao_Paulo`). Os equivalentes (R4a, R4b, R5, R6, P7) ficam vivos e não contam como falha.
4. **AC4 — verde com o código de hoje.** Sem mutante: o arquivo passa **38/38** (36 de hoje + 2) nos dois fusos; `npm test` total **2173/2173** (a base do `main` mais 2; se o `main` do dia tiver outra contagem, base + 2), "Piso de cobertura: OK."; `lint` e `typecheck` verdes.
5. **AC5 — sem editar o que existe.** Os asserts das linhas 1 a 33, a propriedade AC4 da `REL-FIX-048`, a caracterização do antes e o guardrail de fonte do `FreeDashboard` ficam como estão; as únicas linhas editadas fora dos casos novos são o comentário do cabeçalho da tabela ("33 linhas" → "35 linhas" e citação da `REL-FIX-056`).
6. **AC6 — sem dependência de relógio e de fuso.** Os casos novos usam datas explícitas e o construtor local com componentes; nenhum `new Date()` sem argumentos, nenhum `Date.now`, nenhum `Date.UTC`. Verde também em fusos com horário de verão em fevereiro e março (conferido pelo `@dev` em ao menos `Pacific/Auckland` e `America/Santiago`; o `@sm` mediu `Europe/Lisbon`, `Asia/Kolkata`, `Pacific/Kiritimati` e `America/Los_Angeles`, 8 fusos com `UTC` e `America/Sao_Paulo`, todos verdes; o `@po` conferiu os dois casos nos 419 fusos do `Intl` do Node 22.23.5, ver "Validação do `@po`").
7. **AC7 — escopo.** `git diff --stat` mostra só o arquivo de teste, a story (File List e caixas) e, se o `@po` mandar, o plano. **Nenhum arquivo de `web/src`**, de `supabase/`, de `.aiox-core/`, de `.github/` nem `web/tests/coverage-floor.json`.
8. **AC8 — dados.** Só datas sintéticas; nenhum caractere invisível ou de controle nos arquivos tocados (conferir por ponto de código).
9. **AC9 — linha do plano.** A linha B-103 do plano é atualizada pelo orquestrador, não pelo `@dev` (texto proposto abaixo).

## Mutantes e reescritas que `@dev` e `@qa` devem matar

Cada um aplicado **em cópia** (`git archive HEAD` fora da árvore), um por vez, restaurando e conferindo com `cmp`. Só `age.ts` muda em cada cópia. Falhas / testes do arquivo, em `UTC` e `America/Sao_Paulo`. "Hoje" = arquivo de 36 testes; "Linha 34" = 37; "34 e 35" = 38 (`mutantes-base.out`, `mutantes.out`, `mutantes-p3.out`; os "hoje" de R4, R5, R6 e R15 são 0, sem execução própria para R15 em `base`: o arquivo da 34 já dava 0/37 e é superconjunto).

| # | Reescrita (em `age.ts`) | Hoje | Linha 34 | 34 e 35 | Deve |
|---|---|---|---|---|---|
| R1 | `if (months >= 12 \|\| differenceInDays(now, birth) >= 365) return '1 ano'` (A11 do gate) | **vivo** (0/36; suíte inteira, `lint` e `typecheck` verdes) | 1/37 | 2/38 | morrer (AC1) |
| R2 | `if (differenceInDays(now, birth) >= 365) return '1 ano'` (só dias) | **vivo** (0/36; suíte inteira verde) | 1/37 | 2/38 | morrer (AC1) |
| R3 | R1 com `>= 364` | morto (3/36: linhas 9, 26, 32) | 4/37 | 5/38 | morrer (regressão) |
| R9 | R1 com "amanhã": `differenceInMonths(addDays(now, 1), birth) >= 12` | morto (3/36) | 4/37 | 5/38 | morrer (regressão) |
| R10 | `months >= 12 \|\| (isLeapYear(now) && differenceInDays(now, birth) >= 365)` | **vivo** (0/36) | 1/37 | 2/38 | morrer (AC1) |
| R11 | `months >= 12 \|\| (now.getMonth() === 1 && now.getDate() === 29)` | morto (1/36, só a propriedade AC4) | 2/37 | 2/38 | morrer (regressão; AC1 reforça) |
| R14 | `months >= 12 \|\| now.getTime() - birth.getTime() >= 365 * 86400000` | **vivo** (0/36) | 1/37 | 2/38 | morrer (AC1) |
| R15 | `months >= 12 \|\| (now.getMonth() >= 2 && isLeapYear(now) && differenceInDays(now, birth) >= 365)` | **vivo** (0/36) | **vivo** (0/37) | 1/38 | morrer (AC2; se a D1 cortar o AC2, fica vivo e declarado) |
| R8 | R1 com nascimento lido em UTC (`new Date(birthDate)`) | morto em parte: 1/36 (UTC, linha 20), 2/36 (SP, linhas 5 e 20) | 2/37 UTC, 3/37 SP | 3/38 UTC, 4/38 SP | morrer (regressão; a linha 34 acrescenta) |
| R7 | regra de hoje com nascimento lido em UTC (`new Date(birthDate)`) | morto: 1/36 (UTC, linha 20), 2/36 (SP, linhas 5 e 20) | 1/37 UTC, 3/37 SP | 1/38 UTC, 3/38 SP | morrer (regressão; só em `America/Sao_Paulo` a linha 34 pesa) |
| R12 | `months > 12` (desfaz a `REL-FIX-048`) | morto (3/36: linhas 21, 31, AC4) | 3/37 | 3/38 | morrer (regressão) |
| R13 | apaga a regra (base da `REL-FIX-048`) | morto (3/36) | 3/37 | 3/38 | morrer (regressão) |
| R4a | R1 com `> 365` | equivalente (0 diferenças na varredura; nunca há 366 dias com 0 anos) | 0 | 0 | **não** matar |
| R4b | R1 com `>= 366` | equivalente (0 diferenças) | 0 | 0 | **não** matar |
| R5 | `if (!isBefore(now, addYears(birth, 1))) return '1 ano'` no lugar de `months >= 12` | quase equivalente: 0 diferenças a 12:00 e 23:59:59 nos dois fusos; 1 par a 00:00 em `America/Sao_Paulo` por meia-noite inexistente (ver "Não conferido", item 3, e "Decisões do `@po`", D5) | 0 | 0 | **não** matar |
| R6 | `months >= 12 \|\| !isBefore(now, addYears(birth, 1))` | equivalente (0 diferenças nas seis combinações) | 0 | 0 | **não** matar |

**Reescritas acrescentadas pelo `@po`** (medidas em cópia, `TZ=UTC` e `TZ=America/Sao_Paulo`, mesmo resultado nos dois salvo onde dito; arquivo de 38 testes; `age.ts` restaurado e conferido com `cmp` após cada uma):

| # | Reescrita (em `age.ts`) | 34 e 35 (falhas / 38) | Deve |
|---|---|---|---|
| P1 | `months >= 12 \|\| differenceInCalendarDays(now, birth) >= 365` | 2/38 (linhas 34 e 35) | morrer (AC1, AC2) |
| P2 | só `differenceInCalendarDays(now, birth) >= 365` | 2/38 (34 e 35) | morrer |
| P3 | "meses com arredondamento": `Math.round(differenceInDays(now, birth) / 30.4375) >= 12` (o `differenceInMonths` do `date-fns` não tem opção de arredondamento) | 5/38 (9, 26, 32, 34, 35) | morrer (já morre hoje) |
| P4 | `differenceInCalendarMonths(now, birth) >= 12` | 4/38 (9, 26, 32, 35) | morrer (já morre hoje) |
| P5 | R1 com nascimento em UTC fixo (`new Date(birthDate + 'T00:00:00Z')`) | 3/38 UTC (20, 34, 35); 4/38 SP (5, 20, 34, 35) | morrer |
| P6 | R1 com `now` truncado ao dia (`differenceInDays(startOfDay(now), birth) >= 365`) | 2/38 (34 e 35) | morrer |
| P7 | regra de hoje com `now` truncado ao dia (`differenceInMonths(startOfDay(now), birth) >= 12`) | 0/38 | **não** matar (0 diferenças contra o código de hoje: nascimentos 2018 a 2030, `now` de 300 a 370 dias, a 12:00, 00:00 e 23:59:59, em `UTC`, `America/Sao_Paulo`, `America/Santiago` e `Pacific/Auckland`, 1.011.324 pares por fuso) |
| P8 | R1 só com `now` em fevereiro | 1/38 (só 34) | morrer (AC1) |
| P9 | R1 só com nascimento de junho em diante | 1/38 (só 35) | morrer (AC2) |
| P10 | R1 só com nascimento em março | 1/38 (só 34) | morrer (AC1) |
| P11 | R1 por horas, com folga de meio dia (`(now - birth) / 3600000 >= 365 * 24 - 12`) | 5/38 (9, 26, 32, 34, 35) | morrer (já morre hoje) |

Leitura: P8 e P10 só caem na 34; R15 e P9 só caem na 35. Os dois casos são complementares, e nenhum dos dois sozinho fecha o conjunto.

**Mutantes do teste novo** (medidos pelo `@po` só nas linhas 34 e 35, `--test-name-pattern`, nos dois fusos; o `@dev` refaz em cópia): (a) esperado `'1 ano'` na linha 34 deve falhar com o código de hoje (prova de que o teste olha o valor certo); (b) trocar `29` por `28` no `now` da linha 34 (`new Date(2024, 1, 28, ...)`) mantém verde com o código de hoje e verde com R1 (é o caso de 364 dias): serve de prova de que o caso depende do dia exato; (c) trocar `12, 0, 0` por `0, 0, 0` e por `23, 59, 59` mantém verde (o caso não depende da hora); (d) trocar `new Date(2024, 1, 29, ...)` por `new Date('2024-02-29')` (UTC) é o que o AC6 proíbe. Resultado do `@po`: (a) falha com o código de hoje (1/2); (b) verde com o código de hoje e, com R1, só a 35 falha (a 34 deixa de pegar R1); (c) 00:00 e 23:59:59 verdes com o código de hoje e R1 derruba as duas; (d) verde com o código de hoje, mas com R1 a linha 34 só falha em `UTC` e **passa em `America/Sao_Paulo`** (o `now` vira 28/02 às 21:00 local, 364 dias): prova de que o AC6 é necessário.

**Não são mutantes a matar (já cobertos pela `REL-FIX-048`):** 28/02 × 01/03 para nascido em 29/02 (linhas 21, 22, 26 a 31) e `>=` × `>` em `months` (R12 acima).

## Tarefas (ordem TDD)

O código de hoje está certo; o "vermelho" é contra reescritas.

- [x] **T0 Base.** Na árvore de trabalho: `git status --short` vazio; `npm test` com 2171/2171 (ou o número do `main` do dia) e "Piso de cobertura: OK." como linha de base. Registrar `main` e contagem.
- [x] **T1 Vermelho (prova de que o buraco existe).** Em cópia fora da árvore, aplicar R1 e R2 **sem** o teste novo e registrar `npm test`, `lint` e `typecheck` verdes (a reprodução desta story serve de referência; o `@dev` repete).
- [x] **T2 Teste (AC1, AC2, AC5, AC6).** Acrescentar as linhas 34 e 35 e o comentário, depois da linha 33 e antes do comentário da `REL-FIX-048` sobre o AC4; atualizar o comentário do cabeçalho da tabela.
- [x] **T3 Verde.** Arquivo 38/38 em `TZ=UTC` e `TZ=America/Sao_Paulo`; `npm test` sem mutante: base mais 2, piso OK; `lint` e `typecheck` verdes.
- [x] **T4 Vermelho contra reescritas (AC3).** R1, R2, R10, R14, R15, P1, P6, P8, P9 e P10 (e R11, R8, R7), um por vez em cópia, nos dois fusos; registrar falhas / testes; restaurar e conferir com `cmp`. R4a, R4b, R5, R6 e P7 **devem** ficar vivos (equivalentes): não é falha do teste. Não rodar mutantes e outras execuções que leiam `age.ts` em paralelo na mesma cópia.
- [x] **T5 Fusos (AC6).** Rodar o arquivo em `Pacific/Auckland` e `America/Santiago` (pelo menos) e registrar.
- [x] **T6 Escopo (AC7 e AC8).** `git diff --stat`: só o arquivo de teste e a story; conferir caracteres invisíveis por ponto de código.
- [x] **T7** (parte do `@dev`; o gate e os mutantes do `@qa` seguem pendentes) `@dev` preenche o "Dev Agent Record" e a "File List (implementada)"; o `@qa` roda o gate e refaz os mutantes por conta própria.

## Riscos

- **R1. Falso conforto de "só teste".** O caso 34 prova uma data; não prova a regra. Mitigação: as linhas 21 a 33 e a propriedade AC4 da `REL-FIX-048` seguem como estão; a 34 só fecha a véspera com 29/02.
- **R2. Ano bissexto codificado no teste.** Os casos usam 2023 e 2024 (fixos, passados); se 2024 deixar de ser bissexto o mundo mudou. Mitigação: nenhuma necessária; é o mesmo critério da janela AC4 (2023 a 2024).
- **R3. Horário de verão.** `America/Sao_Paulo` sem horário de verão desde 2019 e `UTC` não exercitam a transição; o `@sm` mediu 6 fusos com horário de verão ou deslocamento incomum e todos ficaram verdes (AC6). Os workflows não fixam `TZ` (INFO-RF48-02 da 048); o executor do CI roda no fuso dele. Não conferido no CI.
- **R4. Numeração de linhas.** A tabela do arquivo numera "linha N" no título; se outra story acrescentar linhas antes, os números 34 e 35 mudam. Mitigação: o título cita datas, não só o número.
- **R5. Conflito de merge com outra story que edite `lab-free-idade.test.ts`.** Nenhuma conhecida no plano; não conferido em outros worktrees (fora do escopo desta missão).

## Fora de escopo

- Qualquer mudança em `web/src` (`age.ts`, `FreeDashboard.tsx`), na regra clínica de idade do `/lab` (`formatIdadePaciente`, `idadeParaLaudo`), no PDF, na exportação ou em dado gravado.
- Convenção legal ou clínica de aniversário de 29/02 (decidida pelo `@po` na `REL-FIX-048`; não revista).
- Mexer na propriedade AC4 da `REL-FIX-048`, na janela ou na contagem dela (803.369 pares).
- Fixar `TZ` nos workflows (`.github/`), cobertura de `age.ts` (já 100%) e navegador (COND-RF48-02 do dono).
- Qualquer linha nova no plano (se aparecer necessidade, seria **B-111**).

## Não conferido (registro do `@sm`)

1. **Node 22.18.0 e fuso do CI:** não executados; tudo local, Node 22.23.5, máquina em UTC.
2. **Fusos fora dos oito medidos** (`UTC`, `America/Sao_Paulo`, `Pacific/Auckland`, `Europe/Lisbon`, `America/Santiago`, `Asia/Kolkata`, `Pacific/Kiritimati`, `America/Los_Angeles`): não executados; só o arquivo de teste, não a suíte inteira, e com os protótipos `p` (só a linha 34) e `p2` (34, 35 e um caso extra de 364 dias), não com o `p3` exato (34 e 35), que só rodou em `UTC` e `America/Sao_Paulo` (arquivo e suíte inteira).
3. **R5 (`addYears` sozinho) às 00:00 em `America/Sao_Paulo`:** 1 par difere do código de hoje (nascimento 04/11/2018, `now` 04/11/2019 às 00:00; `months >= 12` e `addYears` discordam). O dia coincide com o início do horário de verão em São Paulo em 2018; a causa não foi verificada e a data não é a de nenhum caso proposto. Nas outras cinco combinações, 0 diferenças. **Resolvido pelo `@po` (D5):** a meia-noite de 04/11/2018 não existe em São Paulo (início do horário de verão); `parseISO('2018-11-04')` devolve 04/11/2018 às 01:00 (-02:00). Com `now` = 04/11/2019 00:00 (-03:00): `differenceInYears` 0, `differenceInMonths` 12, o código de hoje escreve "1 ano" pela regra da `REL-FIX-048`, e `addYears(birth, 1)` (04/11/2019 01:00) ainda é depois de `now`, então R5 escreveria "11 meses". É limite de R5, não erro do código de hoje, e não afeta os casos novos.
4. **Varredura:** só nascimentos de 2018 a 2030 e `now` até 370 dias; não varri `now` fora do meio-dia, da meia-noite e de 23:59:59, nem anos fora do intervalo.
5. **R15 em `base`:** não executado separado; deduzido do arquivo `p` (0/37, superconjunto de `base`).
6. **Mutantes do teste novo (a) a (d):** não executados (são do `@dev`).
7. **`lint` e `typecheck` de R10, R11, R14 e R15:** não executados; só R1 e R2 com suíte inteira, `lint` e `typecheck`. R3 a R15: só o arquivo de teste.
8. **CodeRabbit, diagnóstico SYNAPSE e checklist-runner** anexados ao pedido: fora da missão da story; não executados.
9. **Outros worktrees e PRs abertos que toquem o mesmo arquivo:** não consultados.

## Invariantes respeitados

1. **Migrations append-only:** nenhuma migration; `supabase/` sem diferença.
2. **Tenancy por `clinic_id`:** nenhum acesso a dado; função pura, texto de tela.
3. **Service role:** não usado.
4. **Cron:** não tocado.
5. **Calculadoras:** não tocadas.
6. **Nada em produção:** só teste, local; nenhuma credencial.
7. **Sem PII em logs, eventos ou relatórios:** só datas sintéticas.
- Gate de saída: `lint`, `typecheck` e `test` verdes. Constituição: Art. III (story antes do código), Art. IV (cada afirmação vem de leitura, de execução em cópia ou está em "Não conferido"), Art. V.

## File List (prevista)

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/lab-free-idade.test.ts` | +1 ou +2 testes (linhas 34 e 35) e comentário; cabeçalho da tabela "33" → "35 linhas" |
| `docs/stories/REL-FIX-056.idade-lab-free-vespera-do-aniversario-com-29-02.md` | esta story (caixas, Dev Agent Record, File List implementada) |
| `docs/plano-conclusao-2026-12.md` | linha B-103, só pelo orquestrador (AC9) |

Nenhum arquivo em `web/src`, `supabase/`, `.github/`, `.aiox-core/` nem `web/tests/coverage-floor.json`.

## Decisões abertas para o `@po` (propostas do `@sm`)

- **D1 — um ou dois casos.** A linha B-103 diz "o caso novo" e "base + 1". Proposta do `@sm`: **dois** (base + 2): a linha 34 (a do plano) e a 35 (29/02 no meio do intervalo), porque só a 35 mata R15 (medido) e porque o pedido original fala em "29/02 no meio". Custo: 3 linhas e uns minutos dentro dos 0,05 d. Se o `@po` preferir a linha literal do plano, cortar o AC2 e a linha 35; R15 fica vivo e declarado (artificial). **[AUTO-DECISION]** recomendar dois casos → a única reescrita medida que sobrevive à 34 morre na 35 (motivo: `mutantes.out` e `mutantes-p3.out`).
- **D2 — comentário do cabeçalho da tabela.** AC5 manda atualizar "33 linhas" para o novo total e citar a `REL-FIX-056`, como a 048 fez. Alternativa: não tocar no cabeçalho. Recomendado: atualizar (evita número velho).
- **D3 — estimativa.** Manter 0,05 d (palpite; um arquivo, 2 casos); se o `@po` quiser medir `Pacific/Auckland` e `America/Santiago` no gate, o tempo continua no mesmo valor.
- **D4 — fusos extras no gate.** AC6 pede ao `@dev` rodar `Pacific/Auckland` e `America/Santiago`. Alternativa: só `UTC` e `America/Sao_Paulo`, como nas stories anteriores do mesmo arquivo. Recomendado: manter os dois extras (custo de segundos).

## Decisões do `@po` (prevalecem sobre as propostas acima)

- **D1 — dois casos (linhas 34 e 35), base + 2.** Aceita a proposta do `@sm`. Motivo medido: R15 e P9 só caem na 35; P8 e P10 só caem na 34 ("Reescritas acrescentadas pelo `@po`"). O pedido de origem (TEST-RF48-01 e B-103) fala em 29/02 "no meio", que só a 35 exercita; a 34 é o caso literal da linha do plano. AC2 deixa de ser condicional. A linha B-103 passa de "base + 1" para "base + 2" (texto abaixo). Custo dentro da estimativa.
- **D2 — atualizar o comentário do cabeçalho da tabela** ("33 linhas" → "35 linhas", citando a `REL-FIX-056`), como a `REL-FIX-048` fez. Única edição permitida fora dos casos novos (AC5).
- **D3 — estimativa mantida em 0,05 d** (palpite, não medido).
- **D4 — fusos extras mantidos.** O `@dev` roda o arquivo em `UTC`, `America/Sao_Paulo`, `Pacific/Auckland` e `America/Santiago` e registra. O `@po` mediu o protótipo `p3` (38/38) nesses quatro fusos e conferiu os dois casos novos nos 419 fusos do `Intl` do Node 22.23.5: em todos, a meia-noite do nascimento existe, o intervalo tem 365 dias, o código de hoje escreve "11 meses" e R1 escreveria "1 ano". Não bloqueia o gate rodar a suíte inteira só em um fuso.
- **D5 — par divergente do `@sm` (04/11/2018, `now` 04/11/2019 00:00, `America/Sao_Paulo`).** Causa verificada: meia-noite inexistente no início do horário de verão de 2018 (ver "Não conferido", item 3). Não afeta os casos propostos: `America/Sao_Paulo` não tem horário de verão em 2023 e 2024, e os dois nascimentos (01/03/2023 e 15/06/2023) têm meia-noite em todos os 419 fusos medidos. R5 passa a ser declarado "quase equivalente" e continua "não matar". Nenhuma story nova: o código de hoje está certo nesse par (não há B-111).
- **D6 — sem linha nova no plano.** Só a linha B-103 muda, pelo orquestrador (AC9).

## Texto proposto para o plano

Só a linha B-103 muda; **nenhuma linha nova**. Seis colunas, sete barras:

| B-103 | Lab Free, idade (`web/src/lib/lab-free/age.ts`, testes em `web/tests/unit/lab-free-idade.test.ts`), achado TEST-RF48-01 (low) do gate da `REL-FIX-048`, story `REL-FIX-056` (**Ready**, GO 9/10 do `@po` em 2026-12-08): falta um caso fixo de véspera do primeiro aniversário com um 29/02 no intervalo. A reescrita "365 dias = 1 ano" ("1 ano" com `months >= 12` ou `differenceInDays(now, birth) >= 365`, ou só com `differenceInDays(now, birth) >= 365`) passa a suíte inteira, o `lint` e o `typecheck` (2171/2171 em `1d95821`, nas duas formas, medido pelo `@sm` e de novo pelo `@po`) e escreve "1 ano" em vez de "11 meses" na véspera do aniversário de todo nascimento entre 01/03 de um ano e 28/02 do ano bissexto seguinte (1095 nascimentos na varredura de 2018 a 2030, um dia por nascimento, em UTC e em America/Sao_Paulo). O código de hoje está certo. Só teste; **nenhum arquivo de `web/src` muda**: dois casos, decididos pelo `@po` (D1): "nascido em 01/03/2023, em 29/02/2024 → '11 meses'" e "nascido em 15/06/2023, em 14/06/2024 → '11 meses'" (29/02 no meio do intervalo); cada um derruba reescritas que o outro deixa vivas (medido em cópia). Baixa prioridade | `@dev` `@qa` | B-43 | 0,05 d | Os dois casos novos verdes em UTC, America/Sao_Paulo, Pacific/Auckland e America/Santiago; as reescritas "365 dias" caem; testes anteriores verdes (base + 2); `lint`, `typecheck` e `test` verdes |

## Validação do `@sm` (`story-draft-checklist`)

| Item | Resultado |
|---|---|
| Problema em linguagem simples e no código, com arquivo:linha conferido em `1d95821` | OK |
| Problema reproduzido por execução (R1 e R2 com `npm test`, `lint` e `typecheck` verdes) | OK (`r1-*.out`, `r2-*.out`) |
| Premissas da linha B-103 conferidas (1095 pares; código de hoje certo; caso novo verde e reescrita cai) | OK; sem divergência |
| Datas fixas concretas, o que o código escreve e o que cada reescrita escreveria | OK (`tabela.out`) |
| ACs testáveis, ligados à origem (TEST-RF48-01) | OK |
| Mutantes, medidos × deduzidos; equivalentes marcados "não matar"; tarefas em ordem TDD (vermelho contra reescritas) | OK |
| Fuso e relógio: casos sem `new Date()` vazio, 8 fusos medidos | OK (AC6) |
| Sem migration, sem `web/src`; invariantes do projeto | OK |
| Sem invenção (Art. IV): afirmações de código lido, de execução em cópia ou em "Não conferido" | OK |
| Pendências | D1 a D4 do `@po`; itens 1 a 9 de "Não conferido" |

`[AUTO-DECISION]` Escopo só teste → a linha B-103 diz "O código de hoje está certo" e a reprodução confirmou (0 diferenças contra uma definição independente) (motivo: régua do escopo é a linha).
`[AUTO-DECISION]` Recomendar a linha 35 além da 34 → única reescrita medida que sobrevive à 34 (motivo: `mutantes.out`); a decisão fica na D1.
`[AUTO-DECISION]` Não propor oráculo nem alargar a janela do AC4 → o teste já fixa essas duas decisões (motivo: comentário do próprio arquivo e custo medido na 048).
`[AUTO-DECISION]` Manter 0,05 d → um arquivo de teste e um protótipo medido (motivo: coerência com a linha B-103; palpite).
`[AUTO-DECISION]` Não editar plano, gate, código nem teste → o plano é do orquestrador e a story não implementa (motivo: escopo da missão).

## Validação do `@po` (`validate-next-story`, 2026-12-08)

Pax (`@po`), em cópias `git archive HEAD` de `b0b810d` fora da árvore (`web/node_modules` por ligação simbólica), Node 22.23.5, máquina em UTC. A árvore de trabalho não foi tocada além desta story. Evidências: `/tmp/claude-0/s/933048846366/scratchpad/po-b103/` (`mutantes.out`, `r1-*.out`, `r2-*.out`, `p-*.out`, `zonas.out`); as cópias foram apagadas ao fim da validação (limite de disco) e só as saídas ficam; os números estão aqui.

**Conferido por execução:**

| O quê | Resultado |
|---|---|
| R1 e R2 sem o teste novo (base `b0b810d` = `1d95821` em `web/`) | `npm test` **2171/2171**, "Piso de cobertura: OK.", `lint` exit 0, `typecheck` exit 0, nas duas: as reescritas passam hoje |
| Protótipo `p3` (linhas 34 e 35, diff do `@sm`) sem mutante | arquivo 38/38 em `UTC`, `America/Sao_Paulo`, `Pacific/Auckland` e `America/Santiago`; `npm test` **2173/2173**, piso OK, `lint` 0, `typecheck` 0 |
| R1, R2, R10, R14 com `p3` | 2/38 (linhas 34 e 35) nos dois fusos: morrem nas duas linhas |
| R15 com `p3` | 1/38 (só a linha 35) nos dois fusos: só a 35 mata |
| R3, R7, R8, R9, R11, R12, R13 | iguais à tabela do `@sm` (R7: 1/38 UTC, 3/38 SP; R8: 3/38 UTC, 4/38 SP; R11: 2/38) |
| R4a, R4b, R5, R6 | 0/38 (vivos, equivalentes como declarado) |
| Reescritas próprias P1 a P11 | ver "Reescritas acrescentadas pelo `@po`" |
| Mutantes do teste (a) a (d) | ver "Mutantes do teste novo"; (d) prova o AC6 |
| Dois casos nos 419 fusos do `Intl` | 419/419: meia-noite do nascimento existe, 365 dias, código de hoje "11 meses", R1 "1 ano" |
| Par divergente do `@sm` | causa verificada (meia-noite inexistente, D5); não afeta os casos |

Incidente de método registrado: uma primeira varredura de fusos rodou em paralelo com o laço de mutantes na mesma cópia e leu `age.ts` mutado; foi descartada e refeita depois de conferir a restauração com `cmp`. Daí o aviso no T4.

**Checklist de 10 pontos:**

| # | Ponto | Resultado |
|---|---|---|
| 1 | Template completo (status, problema, ACs, tarefas, riscos, File List, Change Log) | OK |
| 2 | Arquivos e caminhos conferidos (`age.ts:12-26`, `FreeDashboard.tsx:75`, `:126`, `:220`, `:267`; linhas do teste) | OK |
| 3 | UI: só texto de tela; nenhuma mudança de interface | N/A (só teste) |
| 4 | ACs testáveis e ligados à origem (TEST-RF48-01, B-103) | OK após D1 (AC2 deixa de ser condicional) |
| 5 | Instruções de teste e mutantes, medidos × deduzidos, equivalentes marcados | OK; acrescentados P1 a P11 e o resultado de (a) a (d) |
| 6 | Segurança e LGPD: função pura, datas sintéticas, sem PII, sem `web/src` | OK |
| 7 | Tarefas em ordem TDD (vermelho contra reescritas) | OK; T2 a T4 ajustados |
| 8 | CodeRabbit | N/A (não configurado para esta story; não executado) |
| 9 | Sem invenção: afirmações conferidas ou em "Não conferido" | OK; item 3 de "Não conferido" resolvido; a linha do plano dizia "medido pelo `@qa`" e "base + 1", corrigida no texto proposto |
| 10 | Pronta para o `@dev` | OK |

**Nota: 9/10. GO.** Desconto: o rascunho deixava a D1 aberta (AC2, AC4, T2, T3 condicionais), chamava R5 de equivalente sem a ressalva do par de 00:00 e o texto do plano ainda dizia "(Draft)" e "proposta do `@sm`"; tudo corrigido nesta validação. Não bloqueia.

**Não conferido pelo `@po`:** Node 22.18.0 e fuso do CI; suíte inteira fora de `UTC` (o arquivo sim, em quatro fusos); `lint` e `typecheck` de R10 a R15 e P1 a P11 (só o arquivo de teste); outros worktrees e PRs que toquem o mesmo arquivo; CodeRabbit, diagnóstico SYNAPSE e checklist-runner anexados ao pedido (fora da missão).

`[AUTO-DECISION]` D1 com dois casos → P8/P10 e R15/P9 mostram que cada caso mata o que o outro deixa vivo (motivo: medido).
`[AUTO-DECISION]` Status Draft → Ready → nota 9 >= 7 (motivo: regra do `validate-next-story`).
`[AUTO-DECISION]` Sem B-111 → o par divergente não é erro do código de hoje (motivo: D5, medido).

## Dev Agent Record

Dex (`@dev`), 2026-12-08, modo YOLO, worktree `local/b103` rebaseada sobre o `main` `aa03d5a`, Node 22.23.5, máquina em UTC. Evidências em `/tmp/claude-0/s/933048846366/scratchpad/dev-b103/` (`base-test.out`, `t1-R1-*.out`, `t1-R2-*.out`, `fusos-sem-mutante.out`, `mutantes.out`, `mutantes-teste.out`, `wt-*.out`). Mutação só em cópias `git archive HEAD` fora da árvore (`web/node_modules` por ligação simbólica), **uma cópia por laço** (`t1` para T1, `mut` para os mutantes de `age.ts` e os fusos, `tm` para os mutantes do teste); `age.ts` e o arquivo de teste restaurados e conferidos com `cmp` (`filecmp.cmp`) após cada mutante; cópias apagadas ao fim.

| Tarefa | Resultado medido |
|---|---|
| T0 Base (`aa03d5a` + commits da story, árvore limpa) | `npm test` **2197/2197**, "Piso de cobertura: OK." (a base subiu de 2171 em `1d95821` para 2197) |
| T1 R1 e R2 sem o teste novo (cópia `t1`, um por vez) | R1: `npm test` 2197/2197, piso OK, `lint` exit 0, `typecheck` exit 0. R2: idem. As reescritas passam hoje |
| T2 Teste | Linhas 34 e 35 e comentário `REL-FIX-056` entre a linha 33 e o comentário do AC4 da `REL-FIX-048`; cabeçalho "33 linhas" → "35 linhas" citando a `REL-FIX-056`. Datas pelo construtor local com componentes (AC6) |
| T3 Verde (árvore) | arquivo 38/38; `npm test` **2199/2199** (base + 2), `src/lib/**` 95.05% linhas (piso 93%), `src/app/api/**` 93.95% (piso 91%), "Piso de cobertura: OK."; `lint` exit 0; `typecheck` exit 0; `check:migrations` PASS (45 arquivos) |
| T4 Vermelho contra reescritas (cópia `mut`, `UTC` e `America/Sao_Paulo`, iguais salvo R7, R8, P5) | R1, R2, R10, R14, P1, P2, P6: 2/38 (linhas 34 e 35). P8, P10: 1/38 (só 34). R15, P9: 1/38 (só 35). R3, R9, P3, P11: 5/38. P4: 4/38. R11: 2/38 (34, AC4). R12, R13: 3/38. R7: 1/38 UTC, 3/38 SP (34 em SP). R8 e P5: 3/38 UTC, 4/38 SP. Vivos como declarado: R4a, R4b, R5, R6, P7 (0/38). Idêntico à tabela do `@po` |
| Mutantes do teste (cópia `tm`, só linhas 34 e 35, dois fusos) | (a) esperado `'1 ano'` na 34: falha com o código de hoje. (b) 29 → 28: verde com o de hoje; com R1 só a 35 falha. (c) 00:00:00 e 23:59:59: verdes com o de hoje; R1 derruba as duas. (d) `new Date('2024-02-29')`: verde com o de hoje; com R1 a 34 falha em `UTC` e passa em `America/Sao_Paulo` (prova do AC6) |
| T5 Fusos (cópia `mut`, sem mutante) | 38/38 em `UTC`, `America/Sao_Paulo`, `Pacific/Auckland` e `America/Santiago` |
| T6 Escopo | `git diff origin/main -- web/src .github supabase .aiox-core web/tests/coverage-floor.json` vazio; varredura por ponto de código do arquivo de teste: nenhum caractere invisível ou de controle (só letras acentuadas, `→`, `º`, `×`, `·`, `–`) |

**Não conferido pelo `@dev`:** Node 22.18.0 e fuso do CI; suíte inteira fora de `UTC`; `lint` e `typecheck` com R10 a R15 e P1 a P11 (só o arquivo de teste); CodeRabbit, diagnóstico SYNAPSE e checklist-runner anexados ao pedido (fora da missão da story; não executados).

`[AUTO-DECISION]` Texto das linhas 34 e 35 e do comentário igual ao protótipo `p3` medido pelo `@sm` e pelo `@po` → os títulos já cumprem AC1 e AC2 (motivo: evitar divergência do que foi validado).
`[AUTO-DECISION]` T7 marcado só na parte do `@dev` → o gate é do `@qa` (motivo: autoridade de agente).

### File List (implementada)

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/lab-free-idade.test.ts` | +2 testes (linhas 34 e 35) e comentário `REL-FIX-056`; cabeçalho da tabela "33 linhas" → "35 linhas" |
| `docs/stories/REL-FIX-056.idade-lab-free-vespera-do-aniversario-com-29-02.md` | status, caixas, Dev Agent Record, File List, Change Log |

Nenhum arquivo em `web/src`, `supabase/`, `.github/`, `.aiox-core/` nem `web/tests/coverage-floor.json`. O plano (AC9) fica com o orquestrador.

## QA Results

Quinn (`@qa`), 2026-12-08. **Gate: PASS.** Arquivo: `docs/qa/gates/REL-FIX-056-idade-lab-free-vespera-do-aniversario-com-29-02.yml`. Revisado `29b3353..4b7934d` em cópias `git archive` fora da árvore, uma por laço (rascunho `qa-b103/`, não versionado; cópias apagadas); o worktree não recebeu mutação.

- **Escopo:** `git diff 29b3353..HEAD` só no teste e nesta story; `web/src`, `.github`, `supabase`, `.aiox-core` e `coverage-floor.json` sem diff. No teste, +14 e -2: as duas linhas removidas são o cabeçalho da tabela (D2); nenhuma asserção existente mudou. Datas pelo construtor local; 0 caractere invisível ou de controle.
- **Mutantes da story:** os 27 (R1 a R15 e P1 a P11) refeitos um por vez em `UTC` e `America/Sao_Paulo`, iguais à tabela: R1, R2, R10, R14, P1, P2 e P6 caem nas linhas 34 e 35; P8 e P10 só na 34; R15 e P9 só na 35; R4a, R4b, R5, R6 e P7 vivos (equivalentes). Mutantes do teste (a) a (d) iguais ao registrado; trocar uma linha pela outra (Q11, Q12) revive P8 e P10, ou R15 e P9: os dois casos são necessários (D1).
- **Mutantes próprios:** 13 sobre `age.ts`; 8 vivos com o teste de antes (365 dias só em ano bissexto, `Math.round` dos dias com `>= 366`, `addDays(birth, 365)`, véspera por `getDate() - 1` só com 29/02 no intervalo, dia do ano, horas, R1 só com `now` de março em diante, dias de calendário) e 12 mortos agora; com R1 e com o dia do ano a suíte inteira cai para 2197/2199 (`lint` e `typecheck` 0). Vive só Q13, R1 restrito a nascimentos fora de março e junho (passa 2199/2199, `lint` e `typecheck`): artificial, feito contra as datas do teste, limite aceito no desenho (INFO-RF56-01, sem linha nova).
- **Fusos:** arquivo 38/38 em `UTC`, `America/Sao_Paulo`, `Pacific/Auckland`, `America/Santiago` (D4), `America/Havana`, `Pacific/Chatham` e `Australia/Lord_Howe`.
- **Gate local:** `lint` 0, `typecheck` 0, `npm test` 2199/2199 (base 2197 + 2), "Piso de cobertura: OK.", `src/lib/**` 95,05 / 94,40 / 94,87 e `src/app/api/**` 93,95 / 91,94 / 95,12 (iguais à base), `check:migrations` PASS.
- **Desvios do `@dev`:** aceitos (base 2197 em vez de 2171, previsto no AC4; T7 parcial; plano com o orquestrador).
- **Condição:** COND-RF56-01 (CI do PR verde na cabeça mesclada). Navegador: nada a conferir. Sem linha nova no plano; texto da B-103 e bloco de fechamento do TEST-RF48-01 para o gate da `REL-FIX-048` em `closure_proposals`.

## Change Log

| Data | Versão | Mudança | Autor |
|---|---|---|---|
| 2026-12-08 | 0.1 | Rascunho (Draft): reescritas R1 e R2 verdes com `npm test`, `lint` e `typecheck` em `1d95821` (2171/2171); varredura de 1095 nascimentos afetados em dois fusos e três horários; protótipo `p3` (linhas 34 e 35) verde em 8 fusos e 2173/2173; tabela de reescritas (R1 a R15), equivalentes marcados; ACs, tarefas TDD, riscos, decisões D1 a D4, texto da linha B-103 | River (`@sm`) |
| 2026-12-08 | 0.2 | Validada GO (9/10) — Status: Draft → Ready. Decisões do `@po` D1 a D6 (dois casos, base + 2; cabeçalho atualizado; 0,05 d; quatro fusos; par divergente explicado; sem linha nova); AC2 a AC4 e AC6 ajustados; reescritas P1 a P11 e mutantes do teste (a) a (d) medidos; R5 "quase equivalente"; T2 a T4 ajustados; texto da linha B-103 corrigido | Pax (`@po`) |
| 2026-12-08 | 0.3 | Implementada — Status: Ready → Ready for Review. Linhas 34 e 35 e cabeçalho; base 2197 → 2199, piso OK, `lint` e `typecheck` 0; mutantes R e P e do teste iguais à tabela do `@po`; quatro fusos 38/38 | Dex (`@dev`) |
| 2026-12-08 | 1.0 | PR #121 mesclado (`490e3af`); CI do PR: run `48071173935` (`pull_request`, cabeça `e1a77f1`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2199 testes, `src/lib/**` 95.05%, 94.40% e 94.87% contra o piso 93/92/92 e `src/app/api/**` 93.95%, 91.94% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 213 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `48072783000` (`push`, `490e3af`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 2199 testes, "Piso de cobertura: OK."; Vercel no commit: *Deployment has completed* em Production (deployment `8379939379`, 2026-12-08 13:41 UTC) e em Preview. Plano atualizado (B-103 Concluída; sem linha nova); anotação de fechamento no gate da REL-FIX-048. Status: Done | orquestrador (@devops) |
