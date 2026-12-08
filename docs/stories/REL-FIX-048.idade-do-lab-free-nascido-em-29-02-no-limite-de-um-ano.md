# REL-FIX-048 — Lab Free: idade de pet nascido em 29/02 não pode sair "12 meses" no dia anterior a "1 ano" (decisão escrita; regra de limite proposta)

**Status:** Done (2026-12-08; mesclada pelo PR #112, merge `1b88d06`; gate do `@qa` CONCERNS, não bloqueante; CI do PR: run `47987706535` (`pull_request`, cabeça `b670417`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2047 testes, `src/lib/**` 94.93%, 94.37% e 95.03% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.64% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 193 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** correção pequena de texto visível (SDC) · **Data:** 2026-12-08
**Origem:** item **B-43** de `docs/plano-conclusao-2026-12.md:103` (origem: D4 da `LAB-FIX-007`, `docs/stories/LAB-FIX-007.idade-do-paciente-do-lab-free-singular-e-primeiro-mes.md:310`; pergunta Q4 em `:186`).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** 0,25 d (a do plano; opção B decidida pelo `@po`, D5). Baixa prioridade.
**Dependência:** `LAB-FIX-007` (B-20, Done, no `main`). Árvore do levantamento: `main` em `fea3791`. Nenhuma migration, rota ou dado gravado.

## Problema

### Em linguagem simples

Na planilha pública (Lab Free), a idade do pet é calculada pela data de nascimento. Para o pet nascido em 29 de fevereiro, em ano que não é bissexto, o texto faz uma volta estranha perto do primeiro aniversário:

- em 27/02: "11 meses";
- em 28/02: **"12 meses"**;
- em 01/03: "1 ano".

Ninguém lê "12 meses" como idade de pet em nenhum outro lugar do sistema: no dia anterior ao "1 ano" o tutor veria um número que, para qualquer outro pet, já teria virado "1 ano". Acontece **um dia a cada quatro anos por pet nascido em 29/02** (e só no primeiro ano de vida; medido abaixo). Não é erro de conta clínica: é o texto de um único dia, que não altera nenhum cálculo, dose ou laudo.

A causa é que a biblioteca de datas (`date-fns`) responde duas perguntas com regras diferentes. Para "quantos anos completos?", o aniversário de 29/02 em ano comum só chega em 01/03. Para "quantos meses completos?", 28/02 já fecha o mês (o mesmo que faz 31/01 a 28/02 contar "1 mês", linha 23 do teste). Nesse dia, anos = 0 e meses = 12.

### No código (conferido em `fea3791`)

| O quê | Onde | Fato |
|---|---|---|
| A função | `web/src/lib/lab-free/age.ts:11-24` (`formatLabFreeAge(birthDate, now)`) | `years = differenceInYears(now, birth)` (`:17`); se `years >= 1`, devolve "1 ano" ou "N anos" (`:18`); senão `months = differenceInMonths(now, birth)` (`:20`) e devolve "1 mês" ou "N meses" (`:21`). **Nenhum limite de 12 meses**, por isso `months = 12` com `years = 0` sai "12 meses" |
| Único chamador | `web/src/components/ferramentas/lab-free/FreeDashboard.tsx:75` (`formatLabFreeAge(patient.birthDate, new Date())`, uma vez por render) | usado no cabeçalho (`:126`, `{age && ` · ${age}`}`) e na aba "Paciente" (`:220` passa `age` ao cartão; `:267`, linha "Idade") |
| O comportamento aceito hoje | `web/tests/unit/lab-free-idade.test.ts:109-115` (linhas 21 e 22 da tabela: "12 meses" em `2025-02-28`, "1 ano" em `2025-03-01`) | D4 da `LAB-FIX-007` (`:310`): "manter o número do `date-fns`, só o plural"; "qualquer regra de limite é nova e vira a B-43" |
| Entrada | `web/src/components/ferramentas/lab-free/FreePatientForm.tsx:90`, `web/src/lib/lab-free/storage.ts:161` | a data é `YYYY-MM-DD` digitada pelo usuário; 29/02 de ano bissexto é aceito; futuro é recusado |

### Quem mais usa a regra, e o que mudaria num laudo gravado

| Quem | Usa `formatLabFreeAge`? | Muda com a regra? |
|---|---|---|
| Lab Free, cabeçalho e aba "Paciente" (`FreeDashboard.tsx:126`, `:267`) | Sim (único chamador em `web/src`, conferido por `grep`) | Sim, só o texto de um dia em quatro anos |
| `/lab` (ficha do paciente e do tutor: `web/src/app/lab/pacientes/[petId]/page.tsx:196`, `web/src/app/lab/tutores/[id]/page.tsx:201`) | **Não.** Usam `formatIdadePaciente(anos, meses)` (`web/src/lib/forms/paciente-form.ts:51`), que recebe **anos e meses inteiros do cadastro, não data** | Não. Não há data de nascimento nem 29/02 ali |
| Laudo gravado (`idadeParaLaudo`, `web/src/lib/lab/local-extraction/reviewed-result.ts:169`; rotas `exames-manuais/route.ts:105` e `results-local/route.ts:168`) | **Não.** `idadeParaLaudo` delega a `formatIdadePaciente` com números inteiros | **Não altera nenhum laudo já gravado.** Regra diferente (não descarta meses a partir de 1 ano; ex.: "3 anos e 5 meses"), fora desta story |
| Exportação, impressão, PDF, cópia da planilha pública | Não: a idade do Lab Free só é calculada na renderização (`FreeDashboard.tsx:75`); `storage.ts` grava `birthDate`, não o texto da idade | Não |

Resposta curta: **a mudança proposta não toca laudo gravado, exportação nem `/lab`**; é texto de tela, recalculado a cada abertura.

### Estado de hoje, medido

Cópia `git archive HEAD` de `fea3791` fora da árvore, `web/node_modules` por link, Node 22.23.5, `TZ=UTC` e `TZ=America/Sao_Paulo` (saídas idênticas). Scripts e logs em `/tmp/claude-0/s/933048846366/scratchpad/sm-b43/` (`repro.mjs`, `out-UTC.txt`, `out-America_Sao_Paulo.txt`, `oraculo.test.ts`, cópia `cp/`). `now` sempre ao meio-dia local, como no teste.

**Nascido em 29/02, anos 1, 2 e 4, bissextos e não bissextos** (`anos`/`meses` são o que o `date-fns` devolve; o texto vem de `formatLabFreeAge`):

| Nascimento | Em | anos | meses | Texto de hoje |
|---|---|---|---|---|
| 2024-02-29 | 2025-02-27 (1 ano, ano comum) | 0 | 11 | "11 meses" |
| 2024-02-29 | 2025-02-28 | 0 | **12** | **"12 meses"** |
| 2024-02-29 | 2025-03-01 | 1 | 12 | "1 ano" |
| 2024-02-29 | 2026-02-27 (2 anos, ano comum) | 1 | 23 | "1 ano" |
| 2024-02-29 | 2026-02-28 | 1 | 24 | "1 ano" |
| 2024-02-29 | 2026-03-01 | 2 | 24 | "2 anos" |
| 2024-02-29 | 2028-02-27 (4 anos, ano bissexto) | 3 | 47 | "3 anos" |
| 2024-02-29 | 2028-02-28 | 3 | 48 | "3 anos" |
| 2024-02-29 | 2028-02-29 | 4 | 48 | "4 anos" |
| 2024-02-29 | 2028-03-01 | 4 | 48 | "4 anos" |
| 2020-02-29 | 2021-02-27 / 02-28 / 03-01 | 0 / 0 / 1 | 11 / **12** / 12 | "11 meses" / **"12 meses"** / "1 ano" |
| 2020-02-29 | 2022-02-27 / 02-28 / 03-01 | 1 / 1 / 2 | 23 / 24 / 24 | "1 ano" / "1 ano" / "2 anos" |
| 2020-02-29 | 2024-02-27 / 02-28 / 02-29 / 03-01 | 3 / 3 / 4 / 4 | 47 / 48 / 48 / 48 | "3 anos" / "3 anos" / "4 anos" / "4 anos" |

Em 2 e 4 anos, o `date-fns` também discorda em 28/02 (anos 1 e 3 contra meses 24 e 48), mas **o texto não mostra**, porque a partir de 1 ano só os anos aparecem (D7 da `LAB-FIX-007`). O problema visível é só o do primeiro ano.

**Outros limites parecidos (nascido em 31 de um mês, fim de mês):**

| Nascimento | Em | anos | meses | Texto |
|---|---|---|---|---|
| 2025-01-31 / 2025-05-31 / 2025-03-31 | 2026-01-30 / 05-30 / 03-30 | 0 | 11 | "11 meses" |
| 2025-01-31 / 2025-05-31 / 2025-03-31 | 2026-01-31 / 05-31 / 03-31 | 1 | 12 | "1 ano" |
| 2026-01-31 (linha 23 do teste) | 2026-02-28 | 0 | 1 | "1 mês" (28/02 fecha o mês; sem salto) |

**Varredura por força bruta:** todo nascimento de 2018-01-01 a 2030-12-31 (4748 datas), cada dia até 3 anos depois (5.218.052 pares em `TZ=UTC`; 5.216.953 em `America/Sao_Paulo`; a diferença de contagem não foi investigada, e o resultado é o mesmo):

| Medida | Resultado |
|---|---|
| Pares com `anos = 0` e `meses >= 12` ("12 meses" ou mais) | **3**, todos `29/02` → `28/02` do ano seguinte: 2020-02-29, 2024-02-29 e 2028-02-29. Nenhum outro dia de nascimento (nem 30 ou 31) produz isso |
| Regressões (idade que diminui de um dia para o seguinte) | 0 |
| Texto "13 meses" ou mais | 0 |

Ou seja: o único salto visível é "12 meses" em 28/02, em 3 dos 4748 nascimentos varridos (29/02 de anos bissextos), um dia cada.

### Divergências entre a linha B-43 do plano e o código desta árvore

1. **"Linhas 21 e 22 do teste"** são as linhas **da tabela** da story (`lab-free-idade.test.ts:109-115` no arquivo). Com a regra proposta, **só a linha 21 muda** ("12 meses" → "1 ano"); a linha 22 já é "1 ano" e fica igual (executado em cópia: com a regra aplicada, 1 teste falha, o da linha 21). O plano diz "só as linhas 21 e 22 mudam": a 22 não precisa mudar. Os "outros 23 casos" ficam iguais, conferido: 26 dos 27 testes do arquivo passam sem edição.
2. **Estimativa:** a `LAB-FIX-007` (Q4, `:186`) dizia 0,5 d para incluir a regra; a linha B-43 diz 0,25 d. Medido: uma linha de código e um literal no teste, mais novos casos; mantém-se 0,25 d.
3. A linha diz "regra de limite de calendário (meses >= 12 com anos 0 → '1 ano')". É exatamente a opção B abaixo; a opção C (limitar a "11 meses") é registrada e descartada.

## Valor

Remove o único texto de idade do Lab Free que contradiz a regra "12 meses = 1 ano" do resto do sistema, sem custo clínico. Ganho pequeno: um dia em quatro anos por pet. O que a story entrega de certo: **a decisão escrita**, seja qual for.

## Comportamento esperado (opção B, recomendada pelo `@sm`; o `@po` decide)

Quando `anos = 0` e `meses >= 12` (hoje só ocorre em 28/02 do ano seguinte a um nascimento em 29/02), o texto é **"1 ano"**. Texto exato: `1 ano` (singular, sem "e", sem meses). Nenhum outro texto muda. Nenhum texto novo é criado: "1 ano" já existe na função.

| Nascimento | Em | Hoje | Opção B |
|---|---|---|---|
| 2024-02-29 | 2025-02-27 | "11 meses" | "11 meses" |
| 2024-02-29 | 2025-02-28 | "12 meses" | **"1 ano"** |
| 2024-02-29 | 2025-03-01 | "1 ano" | "1 ano" |

Por que B e não A (recomendação do `@sm`, não decisão): a linha 23 do teste já aceita que 28/02 **fecha o mês** para quem nasceu em 31/01. B aplica a mesma convenção de fim de mês ao ciclo de 12 meses: no 12.º mês fechado, "1 ano". O custo é uma linha. O risco é aceitar "1 ano" um dia antes do que a conta de anos do `date-fns` diria (01/03). Isso é convenção de exibição; **não** foi verificado se há convenção legal ou clínica para aniversário de 29/02 (não conferido; a decisão registrada na D4 da `LAB-FIX-007` e a linha B-43 dizem que não é regra clínica).

## Desenho

### As duas opções (mais uma descartada)

| Opção | Mudança | Texto em 2025-02-28 (nascido 2024-02-29) | Código | Teste |
|---|---|---|---|---|
| **A. Manter e documentar** | nenhuma no código; decisão registrada nesta story e no plano | "12 meses" | 0 | linhas 21 e 22 ficam como estão (já documentam o comportamento) |
| **B. Regra de limite (recomendada)** | em `age.ts`, depois de `months = differenceInMonths(now, birth)` (`:20`): se `months >= 12`, devolve `'1 ano'` | "1 ano" | +1 linha em `age.ts`, sem import novo | linha 21: literal e título; casos novos (AC2) |
| C. Limitar a "11 meses" | `Math.min(months, 11)` | "11 meses" (no dia 28/02 e no 27/02) | +1 linha | linha 21 muda para "11 meses" |

C é descartada: afirma "11 meses" no dia em que o `date-fns` já conta 12 meses fechados, e contradiz a convenção de fim de mês da linha 23. Se o `@po` preferir, é decisão aberta Q2.

### Efeitos medidos da opção B (cópia fora da árvore, regra aplicada)

| Efeito | Medida |
|---|---|
| Nos demais casos do teste | `lab-free-idade.test.ts`: 27 testes, **26 passam sem edição**; falha só a linha 21 (esperada). Linha 22 e as linhas 1 a 20 e 23 a 25 inalteradas |
| Nos outros chamadores | nenhum (único chamador: `FreeDashboard.tsx:75`); `/lab` e laudo gravado usam `formatIdadePaciente`/`idadeParaLaudo`, sem data; guardrail de fonte do `FreeDashboard` (`lab-free-idade.test.ts:148-164`) intocado |
| Na varredura de 5,2 milhões de pares | só os 3 pares `29/02 → 28/02` mudam; 0 regressões |
| No piso de cobertura | `age.ts` continua 100% de linhas, branches e funções, com a linha 21 exercitando a linha nova (medido: `# age.ts \| 100.00 \| 100.00 \| 100.00`). Escopo `src/lib/**` (piso `web/tests/coverage-floor.json`: linhas 93, branches 92, funções 92) só sobe ou fica igual; sem `porArquivo` para `age.ts`. Gate completo (`npm test`) **não executado nesta redação**; fica para o `@dev` (AC7) |
| Para a opção A | zero mudança de código, teste e cobertura |

### Limites declarados

- A regra vale **só** para `anos = 0` e `meses >= 12`; não muda a regra de "só anos a partir de 1 ano" (D7 da `LAB-FIX-007`).
- Não mexe em `formatIdadePaciente`, `idadeParaLaudo`, laudos, exportação ou `/lab`.
- Não muda o cálculo de `differenceInYears` e `differenceInMonths`; `date-fns` 4.1.0 mantido (D6 da `LAB-FIX-007`).
- Não cria regra clínica (faixa etária, "filhote", "idoso"): é só limite de calendário.
- O 29/02 em **2 e 4 anos** não muda (já sai "1 ano" e "3 anos" por causa da regra de só anos).
- O fuso foi tratado como na `LAB-FIX-007` (AC3): `now` e nascimento locais; resultado igual em `UTC` e `America/Sao_Paulo`.

## Critérios de Aceitação

Aplicam-se à **opção B**, decidida pelo `@po` (D1). Ajustes do `@po` no AC2, AC3, AC4 e AC7 (D3, D7 e D8).

- [x] **AC1. Limite.** `formatLabFreeAge('2024-02-29', new Date(2025, 1, 28, 12, 0, 0))` devolve `'1 ano'` (hoje `'12 meses'`). Literal escrito à mão, `assert.strictEqual`.
- [x] **AC2. Casos novos no mesmo arquivo** (`lab-free-idade.test.ts`, tabela "Casos de exibição", **oito** testes novos numerados "linha 26" a "linha 33" na ordem abaixo, um `assert.strictEqual` por teste, `now` ao meio-dia local como nas linhas existentes), esperados literais:
  - `2024-02-29` em `2025-02-27` → `'11 meses'` (véspera continua em meses);
  - `2024-02-29` em `2026-02-28` → `'1 ano'`; em `2026-03-01` → `'2 anos'` (regra não vaza para o segundo ano);
  - `2024-02-29` em `2028-02-28` → `'3 anos'`; em `2028-02-29` → `'4 anos'` (ano bissexto);
  - `2020-02-29` em `2021-02-28` → `'1 ano'` (outro ano bissexto de nascimento);
  - `2025-01-31` em `2026-01-30` → `'11 meses'` e em `2026-01-31` → `'1 ano'` (nascido em 31, sem salto);
  - `2026-01-31` em `2026-02-28` continua `'1 mês'` (é a linha 23 existente, intacta; não é caso novo).
  - Obrigatórios por mutante (medido pelo `@po`): `2026-02-28` e `2028-02-28` são os **únicos** que matam M8 e M15; `2020-02-29` em `2021-02-28` mata M7 junto com a linha 21; `2025-02-27` e `2026-01-30` matam M4 junto com a linha 9.
- [x] **AC3. Linha 21 reescrita; linha 22 e linhas 1 a 20 e 23 a 25 intactas.** O título da linha 21 deixa de dizer "12 meses (número do date-fns)" e passa a citar a decisão do `@po` (REL-FIX-048). O comentário `// Tabela "Casos de exibição" da story, 25 linhas` (`:27`) passa a dizer 33 linhas e citar a REL-FIX-048. Nenhuma outra linha existente muda de valor (diff do arquivo conferido: só a linha 21, o comentário `:27` e os acréscimos no fim; a caracterização do antes e o guardrail de fonte intactos).
- [x] **AC4. Nenhum texto novo.** Todo retorno possível de `formatLabFreeAge` continua um destes: `null`, `menos de 1 mês`, `1 mês`, `N meses` (2 a 11), `1 ano`, `N anos` (N >= 2). Teste de propriedade **com janela fixa** (D3): nascimentos de **2023-01-01 a 2024-12-31**, um por dia ao meio-dia local (731 nascimentos; inclui 2024-02-29 e os fins de mês de um ano comum e de um bissexto), `now` ao meio-dia local de cada dia até 3 × 366 dias depois (803.369 pares). Para cada par: o texto casa o conjunto fechado `/^(menos de 1 mês|1 mês|([2-9]|1[01]) meses|1 ano|([2-9]|[1-9]\d+) anos)$/`; nenhum texto casa `/^(1[2-9]|[2-9]\d) meses$/`; e o texto nunca regride, com a chave de ordem **lida do texto** ("menos de 1 mês" → 0, "N mês/meses" → N, "N ano/anos" → 12N), não do `date-fns`. A janela de 2018 a 2030 do rascunho levou 17 s sem cobertura (medido); a fixa leva 3,8 s a 4,6 s **com** cobertura (medido, `UTC` e `America/Sao_Paulo`) e mata o mesmo conjunto de mutantes. Não alargar a janela.
- [x] **AC5. Só `age.ts` e o teste mudam.** `FreeDashboard.tsx`, `paciente-form.ts`, `reviewed-result.ts`, as rotas e `.aiox-core/` ficam sem diff (`git diff --stat` conferido). Guardrail de fonte do `FreeDashboard` (`:148-164`) passa sem edição.
- [x] **AC6. Fusos.** O arquivo roda verde com `TZ=UTC` e `TZ=America/Sao_Paulo`.
- [x] **AC7. Gate de saída** na raiz: `npm run lint`, `npm run typecheck` e `npm test` verdes, contagem de testes antes e depois registrada (cresce **exatamente 9**: os 8 casos do AC2 e o teste do AC4; o arquivo vai de 27 para 36 testes; nenhum teste existente some); piso de cobertura aprovado; `age.ts` mantém 100% de linhas, branches e funções.
- [ ] **AC8. Decisão registrada.** A decisão do `@po` (opção B, "1 ano") está escrita em "Decisões do `@po`" desta story (feito na validação); o plano `B-43` ganha o texto de "Concluída" por quem atualiza o plano (orquestrador), citando a opção B. O `@dev` não edita o plano.
- [x] **AC9. Sem PII e sem invisíveis.** Só datas sintéticas; nenhum caractere invisível literal nos arquivos tocados (conferido por ponto de código).

## Mutantes e reescritas que `@dev` e `@qa` devem matar

Medidos em cópia fora da árvore (código de B aplicado; "mata" = falha com os casos do AC1/AC2 e não com o arquivo de hoje):

| ID | Reescrita | Medido (em cópia) |
|---|---|---|
| M1 | remover a regra (código de hoje) | passa o arquivo atual; só o caso novo `2025-02-28 → "1 ano"` falha. Morto por AC1 |
| M2 | `months > 12` | passa o arquivo atual (linha 21 antiga); falha só o caso novo. Morto por AC1 |
| M3 | `months >= 13` | idem M2 |
| M4 | `months >= 11` | arquivo de hoje: falham **2** testes (linhas 9 e 21; corrigido pelo `@po`). Morto já pela linha 9 |
| M5 | devolve `'12 meses'` ou `` `${months} meses` `` no limite | idem M2 |
| M6 | devolve `'1 anos'` (plural errado) | falha a linha 21 antiga e o caso novo |
| M7 | `Math.min(months, 11)` (opção C) | medido pelo `@po`: morto pela linha 21 nova e pelo caso `2020-02-29` em `2021-02-28`; o AC4 não o mata ("11 meses" é texto válido e não regride) |
| M8 | reescrever `years` como `Math.floor(differenceInMonths(now, birth) / 12)` | medido: o arquivo atual falha só a linha 21 antiga (devolve "1 ano" em 28/02/2025); `2024-02-29` em `2026-02-28` devolve "2 anos" e só os casos de 2 e 4 anos do AC2 o matam |
| M9 | regra antes de `if (years >= 1)` (ordem trocada) | medido pelo `@po`: morto já pelo arquivo de hoje (linhas 13, 14 e 25) e pelos casos `2026-03-01`, `2028-02-28` e `2028-02-29` |
| M10 | regra só quando o nascimento é `MM-DD === '02-29'` | medido pelo `@po`: **sobrevive** a tudo (0 falhas). Equivalente nos dados alcançáveis: só 29/02 chega a `months >= 12` com `anos = 0` (varredura refeita pelo `@po`). Declarado equivalente (D3), sem teste |

M2, M3 e M5 só ficam mortos **depois** que a linha 21 é reescrita e os casos do AC2 entram: com o arquivo de hoje, passam. M8 é morto pelo arquivo de hoje (linha 21 antiga), mas **passa** na linha 21 nova: depois da mudança, só os casos `2026-02-28` e `2028-02-28` o matam. Esse é o ponto do AC1 e do AC2.

**Mutantes do `@po`** (medidos em cópia com a linha 21 reescrita, os 8 casos do AC2 e o AC4 de janela fixa; `UTC` e `America/Sao_Paulo`, mesmo resultado):

| ID | Reescrita | Resultado |
|---|---|---|
| M11 | `months === 12` em vez de `>= 12` | **sobrevive**; equivalente (a varredura nunca dá `meses > 12` com `anos = 0`). Declarado, sem teste |
| M12 | regra dentro do ramo de anos (`years >= 1 \|\| months >= 12`), devolvendo `${years} anos` | morto: linha 21, caso `2021-02-28` e AC4 ("0 anos") |
| M13 | regra só quando `now` está em fevereiro | **sobrevive**; equivalente (o limite só ocorre em 28/02). Declarado, sem teste |
| M14 | anos contados um dia adiantado (`now + 24 h`) | morto: linhas 9 e 12 de hoje e casos `2026-02-28`, `2028-02-28`, `2026-01-30` |
| M15 | M8 mais a regra B | morto só pelos casos `2026-02-28` e `2028-02-28` |
| M16 | regra B mais "1 ano" com 11 meses em 28/02 de qualquer nascimento | morto **só pelo AC4** (nascidos no fim de março saem "1 ano" em 28/02 e voltam a "11 meses" em 01/03: regressão); por isso o AC4 fica |
| M17 | `null` no limite | morto: linha 21, caso `2021-02-28` e AC4 |

M1 a M9, M12, M14 a M17 morrem; M10, M11 e M13 sobrevivem como equivalentes declarados (D3).

## Tarefas (ordem TDD)

- [x] T1. Rodar a base: `npm test` (contagem e "Piso de cobertura: OK"), `lint`, `typecheck`; registrar.
- [x] T2. **Vermelho:** reescrever a linha 21 (`'1 ano'`) e acrescentar os casos do AC2 e o teste do AC4 em `web/tests/unit/lab-free-idade.test.ts`; rodar e ver falhar só a linha 21 nova (e nenhum outro caso existente).
- [x] T3. **Verde:** a linha do limite em `web/src/lib/lab-free/age.ts` (opção B) e atualizar o comentário da função (`:3-10`) para dizer o limite.
- [x] T4. Rodar o arquivo com `TZ=UTC` e `TZ=America/Sao_Paulo`; conferir 100% de `age.ts`.
- [x] T5. Mutar M1 a M17 em cópia fora da árvore; registrar quais morreram (esperado: todos menos M10, M11 e M13, equivalentes declarados).
- [x] T6. Gate de saída (AC7), `git diff --stat` (AC5), conferência de invisíveis (AC9). Atualizar File List e Change Log.
- [x] T7. ~~Se a decisão for A~~: não se aplica; o `@po` decidiu B (D1).

## Riscos

- **Risco de convenção, baixo:** "1 ano" em 28/02, um dia antes de a conta de anos do `date-fns` dizer 1. Convenção de exibição, de 1 em 1461 dias por pet afetado. Mitigação: decisão escrita (Q1).
- **Reescrita que muda mais que 28/02** (M8, M9): coberta pelos casos do AC2 de 2 e 4 anos.
- **Escopo escorregar para laudo ou `/lab`:** barrado pelo AC5.
- **Cobertura:** nenhuma queda esperada; o `@dev` confirma no AC7.

## Fora de escopo

- `formatIdadePaciente` e `idadeParaLaudo` (regra por anos e meses inteiros, sem data): `LAB-FIX-004` e `LAB-FIX-008`.
- Mostrar meses a partir de 1 ano ("1 ano e 3 meses") no Lab Free: decisão D7 da `LAB-FIX-007`.
- Qualquer regra clínica (faixa etária, "filhote", "idoso", neonato).
- Convenção legal ou clínica do aniversário de 29/02 (não pesquisada).
- Trocar o `date-fns` por conta própria.
- Editar plano, gates, a `LAB-FIX-007`, `.aiox-core/`, `FreeDashboard.tsx`.

## Não conferido (registro do `@sm`)

- Navegador: o texto na tela em 28/02 para um pet nascido em 29/02 (cabeçalho `FreeDashboard.tsx:126` e linha "Idade" `:267`). Reprodução feita na função pura, não no navegador. Para conferir sem esperar o dia certo: no navegador, cadastrar um pet sintético com nascimento `2024-02-29` num relógio de teste em 28/02/2025 (por exemplo `page.clock` do Playwright em teste novo, que **não** faz parte desta story) ou aceitar a cobertura de unidade, que é o que a `LAB-FIX-007` fez.
- Produção: nada a conferir; a idade do Lab Free é calculada no navegador, sem dado gravado. Não há migration, rota nem runbook.
- Playwright existente: procurei por texto de idade em `web/tests/e2e` (`grep` por "meses"/"idade"); só há testes do `/lab` (`lab-crud.spec.ts:73-77`, formulário de idade em anos e meses), nenhum do Lab Free com texto de idade. Não rodei Playwright.
- Convenção de aniversário de 29/02 em outras fontes (legal, clínica): não pesquisada.
- Gate completo (`lint`, `typecheck`, `npm test`) e CI: **não executados** nesta redação; só o arquivo de teste e a cobertura de `age.ts` em cópia.
- Node 22.18.0 do CI: usei Node 22.23.5.

## Invariantes respeitados

- Sem migration, RLS, rota, cron, service role (invariantes 1 a 4 não se aplicam).
- Calculadoras não homologadas: não tocadas; idade do Lab Free não é cálculo clínico (invariante 5).
- Nada em produção (invariante 6); nenhuma credencial usada.
- Sem PII em logs, eventos ou relatórios: só datas sintéticas (invariante 7).
- Texto visível só muda se a opção B for escolhida, e só para um dia em quatro anos por pet.

## Decisões abertas para o `@po` (rascunho do `@sm`; respondidas em "Decisões do `@po`")

1. **Q1. A ou B?** Recomendação do `@sm`: **B**, pela coerência com a linha 23 (fim de mês) e por não existir "12 meses" em nenhum outro lugar. A é aceitável: o custo é um dia em quatro anos, o número já está fixado no teste como comportamento aceito, e não mexe em nada.
2. **Q2. Se B, texto "1 ano" (recomendado) ou "11 meses" (opção C)?** Recomendação: "1 ano".
3. **Q3. Casos do AC2:** manter todos os casos listados no AC2 (inclui os de 31) ou reduzir aos de 29/02? Recomendação: manter.
4. **Q4. Linha 22:** fica como está (é "1 ano" nas duas opções; o plano pedia mudar "as linhas 21 e 22", só a 21 muda). Recomendação: confirmar.
5. **Q5. Estimativa:** manter 0,25 d (B) ou 0,05 d (A).
6. **Q6. Nova linha de plano (B-103):** não é necessária; se o `@po` quiser conferência em navegador com relógio simulado (Não conferido, 1.º item), seria uma linha **B-103** de baixa prioridade. Recomendação: não abrir; cobertura de unidade basta, como na `LAB-FIX-007`.

## Decisões do `@po`

**Validação de 2026-12-08, `@po` (Pax). Nota 9/10: GO. Status: Draft → Ready.** Esta seção prevalece sobre o resto da story.

### Checklist de 10 pontos

| # | Ponto | Resultado |
|---|---|---|
| 1 | Título | OK: diz o quê (idade do Lab Free), o caso (29/02) e o limite (um ano). |
| 2 | Descrição | OK: linguagem simples, tabela de código com arquivo:linha conferida pelo `@po` em `d83b184` (`age.ts:17-21`, `FreeDashboard.tsx:75`, `:126`, `:220`, `:267`). |
| 3 | ACs testáveis | OK depois do ajuste: AC2 com numeração e casos obrigatórios por mutante; AC4 com janela fixa e chave lida do texto (D3); AC7 com contagem exata (+9). |
| 4 | Escopo | OK: `age.ts` e um arquivo de teste; `/lab`, laudo, `FreeDashboard.tsx` e rotas barrados (AC5). |
| 5 | Dependências | OK: B-20 (`LAB-FIX-007`) Done no `main`; base `fea3791`. |
| 6 | Estimativa | OK: 0,25 d (D5). |
| 7 | Valor | OK: pequeno e declarado como pequeno; o ganho certo é a decisão escrita. |
| 8 | Riscos | OK: convenção de exibição, reescritas M8/M9, escopo. |
| 9 | Critério de pronto | OK: AC7 (gate da raiz, contagem, piso, 100% de `age.ts`), AC5 e AC9. |
| 10 | Alinhamento com o plano | Parcial: divergências da linha B-43 achadas e corretas; mas a tabela de mutantes tinha um número errado (M4), três mutantes "não medidos" e o AC4 numa janela de 17 s. Desconto de 1 ponto. |

### Conferência por execução (cópias `git archive HEAD` de `d83b184` fora da árvore, `node_modules` por link, Node 22.23.5; evidências em `po-b43/` do rascunho da sessão, não versionado)

- **Salto "11 meses" → "12 meses" → "1 ano":** confirmado. `2024-02-29` em 2025-02-27, 02-28 e 03-01 (meio-dia local): anos 0/0/1, meses 11/12/12, textos "11 meses", "12 meses", "1 ano"; `2020-02-29` em `2021-02-28`: "12 meses". Com a opção B, 28/02 vira "1 ano" e os vizinhos não mudam. Igual em `UTC` e `America/Sao_Paulo`.
- **Força bruta:** confirmada. Nascimentos de 2018-01-01 a 2030-12-31 (4748), cada dia até 3 × 366 dias depois: **5.218.052 pares nos dois fusos**; anos 0 com meses >= 12 só em 3 pares (29/02 de 2020, 2024 e 2028 → 28/02 seguinte, sempre meses = 12); com B, exatamente esses 3 textos mudam; 0 regressões **lidas do texto** (hoje e com B; o script do `@sm` media a regressão nos números do `date-fns`, não no texto); 0 textos "12 meses" ou mais com B.
- **Diferença de contagem do `@sm` (5.216.953 em `America/Sao_Paulo`), explicada:** são 1099 pares a menos, um nascimento inteiro. O laço do `@sm` avança o nascimento com `setDate` a partir da meia-noite; em `America/Sao_Paulo` a meia-noite de 2018-11-04 não existe (horário de verão), o relógio passa a 01:00 e o último nascimento (2030-12-31 01:00) fica fora da condição `<= 2030-12-31 00:00` (medido: 4747 iterações). Artefato do laço, sem efeito no resultado. Montando o nascimento ao meio-dia, os dois fusos dão 4748 e 5.218.052.
- **Chamador único:** confirmado por `grep` em `web/src`: só `FreeDashboard.tsx:5` (import) e `:75`; `age` usado em `:126`, `:220`, `:267`.
- **Nenhum laudo gravado afetado:** confirmado. `idadeParaLaudo` (`reviewed-result.ts:169-174`) delega a `formatIdadePaciente(anos, meses)` (`paciente-form.ts:51-59`), com inteiros, sem data e sem `date-fns`; `storage.ts:161` valida e grava `birthDate`, não o texto da idade.
- **Base:** `lab-free-idade.test.ts` 27/27 em `UTC` e `America/Sao_Paulo`. Com B e o arquivo de hoje: 26/27, falha só a linha 21. Com B, a linha 21 nova, os 8 casos do AC2 e o AC4 de janela fixa: 36/36, `age.ts` 100/100/100 com `--experimental-test-coverage`, nos dois fusos.
- **Mutantes:** M1 a M17 medidos (tabela "Mutantes e reescritas", inclusive M7, M8, M9 e M10 pedidos no briefing). Mortos: todos menos M10, M11 e M13, equivalentes nos dados alcançáveis.

### Divergências 1 a 3 do `@sm`

1. **Confirmada.** "Linhas 21 e 22" são as linhas da tabela, que coincidem com os títulos "linha 21" e "linha 22" do teste (`:109`, `:113`). Só a 21 muda; a 22 já é "1 ano". Os outros casos da tabela ficam iguais: **24**, não 23 (25 menos a linha 21). Corrigido no texto do plano abaixo.
2. **Confirmada.** 0,5 d era o custo estimado na Q4 da `LAB-FIX-007` para incluir a regra dentro daquela story; 0,25 d basta aqui (D5).
3. **Confirmada.** O texto da linha B-43 ("meses >= 12 com anos 0 → \"1 ano\"") é a opção B, letra a letra.

### Decisões

| # | Decisão do `@po` | Motivo |
|---|---|---|
| D1 (Q1) | **Opção B.** Com `anos = 0` e `meses >= 12`, o texto é `1 ano`. | Em 28/02 o `date-fns` já conta 12 meses completos; a linha 23 aceita a mesma convenção de fim de mês ("1 mês" de 31/01 a 28/02); "12 meses" não aparece em nenhum outro lugar do sistema; uma linha, sem import, sem tocar o cálculo, sem laudo nem `/lab`. Não é regra clínica nem afirma convenção legal; é convenção de exibição. |
| D2 (Q2) | **`1 ano`.** Opção C ("11 meses") descartada. | C afirma menos meses do que o `date-fns` conta e contradiz a linha 23. M7 (C) morre pela linha 21 nova e pelo caso `2021-02-28`. |
| D3 (Q3) | **Manter todos os casos do AC2** e o AC4, **com janela fixa 2023–2024** em vez de 2018–2030. M10, M11 e M13 ficam declarados equivalentes, sem teste. | Os casos de 2026-02-28 e 2028-02-28 são os únicos que matam M8 e M15; os de 31/01 matam M4 junto com a linha 9 e documentam o fim de mês; o AC4 é o único que mata M16. A janela larga custou 17 s sem cobertura; a fixa mata o mesmo conjunto em menos de 5 s com cobertura. M10, M11 e M13 só diferem da B em dados inalcançáveis (varredura). |
| D4 (Q4) | **Linha 22 fica como está.** | É "1 ano" nas duas opções; mudá-la seria mudança sem motivo. |
| D5 (Q5) | **0,25 d.** | Uma linha de código, um literal, 8 casos, um teste de propriedade e mutantes já desenhados. |
| D6 (Q6) | **Não abrir a B-103.** | A conferência em navegador com relógio simulado repete o que a função pura prova; a `LAB-FIX-007` aceitou cobertura de unidade e nenhum job do CI lê esse texto. Nada medido fica adiado. |
| D7 | **AC2 e AC3 precisados:** oito testes "linha 26" a "linha 33"; comentário `:27` atualizado para 33 linhas. | Evita a tabela do teste e a da story divergirem. |
| D8 | **AC7 com contagem exata:** o arquivo vai de 27 para 36 testes, `npm test` cresce 9. | Prova que nenhum teste sumiu e nenhum foi acrescentado fora do pedido. |

### `[AUTO-DECISION]`

- `[AUTO-DECISION]` Janela do AC4 → 2023-01-01 a 2024-12-31 (motivo: menor janela que contém 29/02 e os fins de mês de um ano comum e um bissexto; mata o mesmo conjunto que a de 2018–2030, medido).
- `[AUTO-DECISION]` Desconto da nota → 1 ponto no item 10 (motivo: afirmações de mutantes não medidas e uma contagem errada, corrigidas aqui; nada no desenho precisou mudar).

## Texto proposto para o plano

Linha B-43 corrigida (6 colunas, 7 barras; o orquestrador aplica):

| B-43 | Lab Free, idade de pet nascido em 29/02: em 28/02 de ano não bissexto o texto sai "12 meses" e no dia seguinte "1 ano", porque `differenceInMonths` e `differenceInYears` do `date-fns` divergem nesse limite (linha 21 da tabela e do teste da `LAB-FIX-007`). **Decidido pelo `@po` em 2026-12-08 (`REL-FIX-048`, GO 9/10): opção B**, regra de limite de calendário (meses >= 12 com anos 0 → "1 ano"); não é regra clínica e não toca `/lab` nem laudo gravado. Um dia a cada quatro anos por pet afetado (origem: D4 da `LAB-FIX-007`) | `@sm` `@po` `@dev` `@qa` | B-20 | 0,25 d | Decisão escrita (feita); só a linha 21 do teste muda ("1 ano"), a linha 22 já é "1 ano" e os outros 24 casos da tabela ficam iguais; 8 casos novos e um teste de propriedade com janela fixa; `lint`, `typecheck` e `npm test` verdes |

Linhas novas: nenhuma (D6).

## File List (prevista)

| Arquivo | Mudança (opção B, decidida) |
|---|---|
| `web/src/lib/lab-free/age.ts` | modificado (1 linha + comentário da função) |
| `web/tests/unit/lab-free-idade.test.ts` | modificado (linha 21, comentário `:27`, 8 casos do AC2 e o teste do AC4) |
| `docs/stories/REL-FIX-048.idade-do-lab-free-nascido-em-29-02-no-limite-de-um-ano.md` | esta story: status, tarefas, File List, Change Log |

## Validação do `@sm` (`story-draft-checklist`)

| Item | Resultado |
|---|---|
| Objetivo e contexto claros (linguagem simples e código com arquivo:linha) | OK |
| ACs testáveis, literais e ligados à origem (B-43; D4 da `LAB-FIX-007`) | OK |
| Reprodução por execução, com limites declarados | OK (função pura; não no navegador) |
| Dependências e chamadores mapeados | OK (um chamador; `/lab` e laudo não usam a função) |
| Escopo, fora de escopo e não conferido | OK |
| Tarefas em ordem TDD; mutantes e reescritas | OK |
| Invariantes do projeto (`.claude/CLAUDE.md`) | OK |
| Sem invenção (Art. IV): toda afirmação vem de código lido, de medida ou está marcada "não conferido" | OK |
| Pendência | Decisão Q1 do `@po`; gate completo não executado |

`[AUTO-DECISION]` Recomendar B (regra de limite) → o plano e a `LAB-FIX-007` pedem decisão escrita e tratam a regra como não clínica; B é coerente com a linha 23 e custa uma linha (motivo: reduzir texto estranho sem tocar cálculo). A decisão final é do `@po`.
`[AUTO-DECISION]` Não abrir linha B-103 → a conferência em navegador com relógio simulado é opcional e a `LAB-FIX-007` aceitou cobertura de unidade (motivo: não inflar o plano).

## Dev Agent Record

**Agente:** `@dev` (Dex), modo YOLO, TDD. **Data:** 2026-12-08. Worktree do orquestrador na branch `local/b43`, base `fea3791`. Node 22.23.5. Evidências (fora da árvore, não versionadas): `dev-b43/` do rascunho da sessão (`base-*.txt`, `vermelho-*.txt`, `verde-*.txt`, `mut.mjs`, `mut-*.txt`, `equiv.mjs`, `equiv.txt`, `gate-*.txt`).

### Commits

| Commit | O quê |
|---|---|
| `379efa7` | `test(lab-free)`: linha 21 reescrita, comentário de 33 linhas, linhas 26 a 33 e propriedade do AC4 (vermelho) |
| `3cd49d4` | `fix(lab-free)`: `if (months >= 12) return '1 ano'` em `age.ts` e comentário da função (verde) |

### T1. Base (`fea3791` + commits da story, antes de mexer)

`npm test`: **1976** testes, 1976 passam, 0 falham; "Piso de cobertura: OK."; `src/lib/**` 94.92 / 94.35 / 95.02; `src/app/api/**` 93.92 / 91.65 / 95.12; `age.ts` 100/100/100. `lint` e `typecheck` verdes.

### T2. Vermelho (código de hoje, arquivo novo, `TZ=UTC` e `TZ=America/Sao_Paulo`, mesmo resultado)

36 testes, **33 passam, 3 falham**: linha 21 (`'12 meses'` contra `'1 ano'`), linha 31 (`2020-02-29` em `2021-02-28`, idem) e AC4 (`2024-02-29 + 365 dias: texto fora do conjunto (12 meses)`). Nenhum dos 26 testes que já existiam e não mudaram falha. Divergência com o texto: a T2 e a linha M1 da tabela dizem que só a linha 21 (o caso `2025-02-28`) falharia; a linha 31 e o AC4 também falham com o código de hoje, como esperado do desenho deles (exercitam o mesmo limite). Nada a corrigir.

### T3 e T4. Verde

`age.ts`: uma linha (`if (months >= 12) return '1 ano'`, depois de `differenceInMonths`) e duas no comentário da função. Arquivo de teste: **36/36** em `TZ=UTC` e `TZ=America/Sao_Paulo`, `age.ts` 100/100/100 com `--experimental-test-coverage`. O teste do AC4 levou 4,0 s (`UTC`) e 4,7 s (`America/Sao_Paulo`) isolado, com cobertura; 7,6 s dentro do `npm test` completo (execução em paralelo). Janela não alargada.

### T5. Mutantes (cópia `git archive HEAD` fora da árvore, um por vez sobre a opção B, arquivo restaurado e conferido por `cmp`; `falhas/testes`, igual nos dois fusos)

| ID | Resultado | Quem matou |
|---|---|---|
| B (correta) | 0/36 | — |
| M1 sem regra | 3/36 | linhas 21, 31, AC4 |
| M2 `months > 12` | 3/36 | linhas 21, 31, AC4 |
| M3 `months >= 13` | 3/36 | linhas 21, 31, AC4 |
| M4 `months >= 11` | 3/36 | linhas 9, 26, 32 |
| M5a `'12 meses'` | 3/36 | linhas 21, 31, AC4 |
| M5b `` `${months} meses` `` | 3/36 | linhas 21, 31, AC4 |
| M6 `'1 anos'` | 3/36 | linhas 21, 31, AC4 |
| M7 `Math.min(months, 11)` | 2/36 | linhas 21, 31 |
| M8 anos por `floor(meses / 12)` | 2/36 | linhas 27, 29 |
| M9 regra antes dos anos | 6/36 | linhas 13, 14, 25, 28, 29, 30 |
| M10 só `02-29` | 0/36 | vivo, equivalente declarado (D3) |
| M11 `months === 12` | 0/36 | vivo, equivalente declarado (D3) |
| M12 regra no ramo de anos | 3/36 | linhas 21, 31, AC4 |
| M13 só em fevereiro | 0/36 | vivo, equivalente declarado (D3) |
| M14 anos um dia adiantado | 5/36 | linhas 9, 12, 27, 29, 32 |
| M15 M8 mais a regra B | 2/36 | linhas 27, 29 |
| M16 "1 ano" com 11 meses em 28/02 | 1/36 | só AC4 |
| M17 `null` no limite | 3/36 | linhas 21, 31, AC4 |

Equivalência de M10, M11 e M13 refeita por varredura própria (`equiv.mjs`): nascimentos de 2018-01-01 a 2030-12-31 ao meio-dia (4748), cada dia até 3 × 366 dias depois (5.218.052 pares) em `UTC` e `America/Sao_Paulo`: 3 pares no limite (anos 0, meses >= 12) e **0 textos diferentes** da opção B para cada um dos três. Sem reforço de teste (D3).

### T6. Gate de saída (raiz do worktree, depois do `fix`)

| Item | Resultado |
|---|---|
| `npm run lint` | verde |
| `npm run typecheck` | verde |
| `npm test` | **1985** testes (1976 + 9), 1985 passam, 0 falham, 0 pulados; "Piso de cobertura: OK." |
| `src/lib/**` | 88/94 arquivos; linhas 94.92% (piso 93), branches 94.35% (92), funções 95.02% (92) |
| `src/app/api/**` | 21/21; linhas 93.92% (91), branches 91.65% (84), funções 95.12% (94) |
| `age.ts` | 100 / 100 / 100 |
| `npm run check:migrations` | PASS (45 arquivos ativos) |
| `git diff fea3791 -- web/src` | só `web/src/lib/lab-free/age.ts` (AC5) |
| `.github`, `supabase`, `.aiox-core` | sem diff |
| `coverage-floor.json` | sem diff |
| Invisíveis (AC9) | 0 caracteres de categoria `Cf`/`Zs`/`Cc`/`Zl`/`Zp` além de espaço e quebra de linha nos dois arquivos tocados (conferido por ponto de código) |

O arquivo de teste foi de 27 para 36 testes (8 casos do AC2 e o AC4); nenhum teste existente sumiu; a linha 22, as linhas 1 a 20 e 23 a 25, a caracterização do antes e o guardrail do `FreeDashboard` estão sem diff.

**Observação para o orquestrador:** o `origin/main` andou depois do rebase (`ff2d800`, B-58 / PR #109). `git diff origin/main -- web/src` mostra também `results-local/route.ts` e `safe-log-code.ts`, que são do `origin/main` e não desta branch; o diff a partir da base comum (`git diff $(git merge-base HEAD origin/main) HEAD`) toca só `age.ts` em `web/src`. Rebase sobre `ff2d800` fica com o orquestrador.

### AC8

A decisão do `@po` está escrita (feito na validação). A atualização da linha B-43 no plano é do orquestrador; o `@dev` não editou o plano. Por isso o checkbox do AC8 fica aberto.

### IDS

| Arquivo | Decisão |
|---|---|
| `web/src/lib/lab-free/age.ts` | ADAPT: uma linha na função existente; sem import novo |
| `web/tests/unit/lab-free-idade.test.ts` | ADAPT: casos no arquivo existente, no mesmo formato das linhas 1 a 25 |

### File List

| Arquivo | Mudança |
|---|---|
| `web/src/lib/lab-free/age.ts` | modificado: limite `months >= 12` → `'1 ano'` e comentário da função |
| `web/tests/unit/lab-free-idade.test.ts` | modificado: linha 21, comentário da tabela (33 linhas), linhas 26 a 33 e teste de propriedade do AC4 |
| `docs/stories/REL-FIX-048.idade-do-lab-free-nascido-em-29-02-no-limite-de-um-ano.md` | esta story: status, ACs e tarefas marcados, Dev Agent Record, Change Log |

## Change Log

| Data | Versão | Mudança | Autor |
|---|---|---|---|
| 2026-12-08 | 0.1 | Rascunho (Draft) a partir de B-43; reprodução por execução em cópia (`fea3791`); duas opções e uma descartada; ACs, mutantes e decisões abertas | `@sm` (River) |
| 2026-12-08 | 0.2 | Validada GO (9/10) — Status: Draft → Ready. Reprodução, força bruta, chamador único e laudo refeitos; diferença de contagem em `America/Sao_Paulo` explicada (artefato do laço); M1 a M17 medidos (M4 corrigido; M7, M9, M10 medidos; M11 a M17 novos); Q1 a Q6 decididas (opção B, "1 ano"); AC2, AC3, AC4 (janela fixa) e AC7 (+9 testes) ajustados; T5, T7 e File List atualizados; linha B-43 corrigida, sem B-103 | Pax (`@po`) |
| 2026-12-08 | 0.3 | Implementada (opção B), TDD: vermelho `379efa7`, verde `3cd49d4`; M1 a M17 medidos (vivos só M10, M11, M13, equivalência refeita por varredura); gate local verde (1976 → 1985 testes, piso OK, `age.ts` 100%). Status: Ready → Ready for Review | Dex (`@dev`) |
| 2026-12-08 | 1.0 | PR #112 mesclado (`1b88d06`); CI do PR: run `47987706535` (`pull_request`, cabeça `b670417`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2047 testes, `src/lib/**` 94.93%, 94.37% e 95.03% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.64% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 193 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `47988539003` (`push`, `1b88d06`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 2047 testes, "Piso de cobertura: OK."; Vercel no commit: *Deployment rate limited — retry in 24 hours* (04:41 UTC), sem publicação; **produção segue em `6e867d3`, sem esta mudança de texto de idade do Lab Free nem as dos PRs #109 e #111**; o preview do PR #112 publicou às 04:35. Plano atualizado (B-43 Concluída; linha nova B-103); anotação de fechamento no gate da LAB-FIX-007. Status: Done | orquestrador (@devops) |

## QA Results

**Gate do `@qa` (Quinn), 2026-12-08: CONCERNS, não bloqueante.** Arquivo: `docs/qa/gates/REL-FIX-048-idade-do-lab-free-nascido-em-29-02-no-limite-de-um-ano.yml`. Cabeça revisada `3083e3a`, base `336801b`. Tudo refeito em cópias `git archive` fora da árvore (rascunho da sessão, `qa-b43/`, não versionado); a árvore do worktree não foi mutada.

| Verificação | Resultado |
|---|---|
| Escopo | Em `web/src` só `age.ts`; `.github`, `supabase`, `.aiox-core`, `coverage-floor.json`, E2E, `paciente-form.ts`, `reviewed-result.ts`, `FreeDashboard.tsx` e rotas sem diff. No teste, só a linha 21 muda de valor; comentário da tabela atualizado; o resto é acréscimo |
| Quem usa o texto | Só `FreeDashboard.tsx:75` (cabeçalho e linha "Idade"). PDF do Lab Free, `storage.ts`, `/lab` e laudo gravado não usam o texto |
| PII e invisíveis | Só datas sintéticas; 0 caracteres invisíveis ou de controle nos três arquivos tocados |
| Vermelho | Testes da cabeça com o `age.ts` da base: 33/36, falham linhas 21, 31 e AC4 (`UTC` e `America/Sao_Paulo`). Código B com os testes da base: 26/27, só a linha 21 antiga |
| Verde | 36/36 nos dois fusos, `age.ts` 100/100/100 |
| M1 a M17 | Mesmo resultado do Dev Agent Record nos dois fusos; M10, M11 e M13 equivalentes por varredura própria (5.218.052 pares em cada fuso, 0 textos diferentes da opção B) |
| Reescritas próprias | 18: 10 mortas, 6 equivalentes por varredura, 1 viva só em `UTC`, onde não muda nada (A05), e **1 burla (A11)** |
| Gate local | `lint` 0, `typecheck` 0, `npm test` 1985/1985 (base 1976 + 9), `src/lib/**` 94.92/94.35/95.02, `src/app/api/**` 93.92/91.65/95.12, "Piso de cobertura: OK.", `check:migrations` PASS |
| Teste do AC4 | 2,8 s (`UTC`) e 3,8 s (`America/Sao_Paulo`) isolado com cobertura; 5,5 s e 15,7 s dentro do `npm test`, com a máquina carregada |

Achados (nenhum bloqueia):

- **TEST-RF48-01 (low), burla:** a reescrita "365 dias = 1 ano" (`months >= 12` ou `differenceInDays(now, birth) >= 365`) passa a suíte inteira, o `lint` e o `typecheck` e escreve "1 ano" em vez de "11 meses" na véspera do primeiro aniversário de quem nasceu entre 01/03 de um ano e 28/02 do ano bissexto seguinte (1095 pares na varredura). O código entregue está certo. Um caso fixo (`2023-03-01` em `2024-02-29` → "11 meses") a mata (medido em cópia). Linha nova **B-103** proposta no gate.
- **DOC-RF48-01 (low):** a T2 e a linha M1 dizem que o vermelho falha só na linha 21; falham 3 (21, 31 e AC4), por desenho. Desvio declarado pelo `@dev` e aceito.
- INFO-RF48-01 a 03: tempo do AC4 sob carga; os workflows não fixam TZ (sem ação); linha de `storage.ts` na tabela por arquivo varia entre execuções sem efeito no piso.

AC1 a AC7 e AC9: PASS. AC8: aberto por desenho (linha do plano com o orquestrador). Condições: **COND-RF48-01** (bloqueante), CI do PR verde na cabeça mesclada; **COND-RF48-02** (opcional, com o dono), ver no navegador um pet sintético nascido em `2024-02-29` com o relógio em 28/02/2025: "1 ano" no cabeçalho e na linha "Idade"; em 27/02/2025, "11 meses". Status mantido em Ready for Review: o orquestrador põe Done depois do merge.
