# REL-FIX-048 — Lab Free: idade de pet nascido em 29/02 não pode sair "12 meses" no dia anterior a "1 ano" (decisão escrita; regra de limite proposta)

**Status:** Draft
**Tipo:** correção pequena de texto visível (SDC) · **Data:** 2026-12-08
**Origem:** item **B-43** de `docs/plano-conclusao-2026-12.md:103` (origem: D4 da `LAB-FIX-007`, `docs/stories/LAB-FIX-007.idade-do-paciente-do-lab-free-singular-e-primeiro-mes.md:310`; pergunta Q4 em `:186`).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** 0,25 d (a do plano), vale para a opção B; a opção A (manter) custa só a decisão registrada, cerca de 0,05 d. Baixa prioridade.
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

Aplicam-se à **opção B**. Se o `@po` decidir pela opção A, vale só o AC8 (e o AC5, AC6, AC7 como verificação de que nada mudou); os demais não se aplicam.

- [ ] **AC1. Limite.** `formatLabFreeAge('2024-02-29', new Date(2025, 1, 28, 12, 0, 0))` devolve `'1 ano'` (hoje `'12 meses'`). Literal escrito à mão, `assert.strictEqual`.
- [ ] **AC2. Casos novos no mesmo arquivo** (`lab-free-idade.test.ts`, tabela "Casos de exibição", numeração a partir da linha 26), esperados literais:
  - `2024-02-29` em `2025-02-27` → `'11 meses'` (véspera continua em meses);
  - `2024-02-29` em `2026-02-28` → `'1 ano'`; em `2026-03-01` → `'2 anos'` (regra não vaza para o segundo ano);
  - `2024-02-29` em `2028-02-28` → `'3 anos'`; em `2028-02-29` → `'4 anos'` (ano bissexto);
  - `2020-02-29` em `2021-02-28` → `'1 ano'` (outro ano bissexto de nascimento);
  - `2025-01-31` em `2026-01-30` → `'11 meses'` e em `2026-01-31` → `'1 ano'` (nascido em 31, sem salto);
  - `2026-01-31` em `2026-02-28` continua `'1 mês'` (linha 23 intacta).
- [ ] **AC3. Linha 21 reescrita; linha 22 e linhas 1 a 20 e 23 a 25 intactas.** O título da linha 21 deixa de dizer "12 meses (número do date-fns)" e passa a citar a decisão do `@po`. Nenhuma outra linha existente muda de valor (diff do arquivo conferido).
- [ ] **AC4. Nenhum texto novo.** Todo retorno possível de `formatLabFreeAge` continua um destes: `null`, `menos de 1 mês`, `1 mês`, `N meses` (2 a 11), `1 ano`, `N anos` (N >= 2). Teste de propriedade pequeno: para nascimentos de 2018 a 2030 e `now` até 3 anos depois (passo diário), nenhum texto casa `/^(1[2-9]|[2-9]\d) meses$/`, e o texto nunca regride (chave de ordem calculada à parte, como na medição).
- [ ] **AC5. Só `age.ts` e o teste mudam.** `FreeDashboard.tsx`, `paciente-form.ts`, `reviewed-result.ts`, as rotas e `.aiox-core/` ficam sem diff (`git diff --stat` conferido). Guardrail de fonte do `FreeDashboard` (`:148-164`) passa sem edição.
- [ ] **AC6. Fusos.** O arquivo roda verde com `TZ=UTC` e `TZ=America/Sao_Paulo`.
- [ ] **AC7. Gate de saída** na raiz: `npm run lint`, `npm run typecheck` e `npm test` verdes, contagem de testes antes e depois registrada (cresce só pelos casos do AC2/AC4; nenhum teste existente some); piso de cobertura aprovado; `age.ts` mantém 100% de linhas, branches e funções.
- [ ] **AC8. Decisão registrada.** A decisão do `@po` (A ou B, e a Q2 se for C) fica escrita em "Decisões do `@po`" desta story; o plano `B-43` ganha o texto de "Concluída" por quem atualiza o plano (`@po`/orquestrador), citando A ou B.
- [ ] **AC9. Sem PII e sem invisíveis.** Só datas sintéticas; nenhum caractere invisível literal nos arquivos tocados (conferido por ponto de código).

## Mutantes e reescritas que `@dev` e `@qa` devem matar

Medidos em cópia fora da árvore (código de B aplicado; "mata" = falha com os casos do AC1/AC2 e não com o arquivo de hoje):

| ID | Reescrita | Medido (em cópia) |
|---|---|---|
| M1 | remover a regra (código de hoje) | passa o arquivo atual; só o caso novo `2025-02-28 → "1 ano"` falha. Morto por AC1 |
| M2 | `months > 12` | passa o arquivo atual (linha 21 antiga); falha só o caso novo. Morto por AC1 |
| M3 | `months >= 13` | idem M2 |
| M4 | `months >= 11` | falha 3 testes (inclui a linha 9, `2025-12-07` → "11 meses"). Morto já pela linha 9 |
| M5 | devolve `'12 meses'` ou `` `${months} meses` `` no limite | idem M2 |
| M6 | devolve `'1 anos'` (plural errado) | falha a linha 21 antiga e o caso novo |
| M7 | `Math.min(months, 11)` (opção C) | não medido; devolve "11 meses" em 28/02, logo falha o AC1 |
| M8 | reescrever `years` como `Math.floor(differenceInMonths(now, birth) / 12)` | medido: o arquivo atual falha só a linha 21 antiga (devolve "1 ano" em 28/02/2025); `2024-02-29` em `2026-02-28` devolve "2 anos" e só os casos de 2 e 4 anos do AC2 o matam |
| M9 | regra antes de `if (years >= 1)` (ordem trocada) | não medido; pode trocar "N anos" por "1 ano". Os casos de 2026 e 2028 do AC2 devem matar |
| M10 | regra só quando o nascimento é `MM-DD === '02-29'` | não medido; o caso `2025-01-31` não o distingue (11 meses e 1 ano não passam por `months >= 12` antes de 12 meses). Equivalente nos dados alcançáveis hoje, pois só 29/02 chega a `months >= 12` com `anos = 0` (varredura) |

M2, M3, M5, M7 e M8 só ficam mortos **depois** que a linha 21 é reescrita e os casos do AC2 entram: com o arquivo de hoje, passam. Esse é o ponto do AC1 e do AC2.

## Tarefas (ordem TDD)

- [ ] T1. Rodar a base: `npm test` (contagem e "Piso de cobertura: OK"), `lint`, `typecheck`; registrar.
- [ ] T2. **Vermelho:** reescrever a linha 21 (`'1 ano'`) e acrescentar os casos do AC2 e o teste do AC4 em `web/tests/unit/lab-free-idade.test.ts`; rodar e ver falhar só a linha 21 nova (e nenhum outro caso existente).
- [ ] T3. **Verde:** a linha do limite em `web/src/lib/lab-free/age.ts` (opção B) e atualizar o comentário da função (`:3-10`) para dizer o limite.
- [ ] T4. Rodar o arquivo com `TZ=UTC` e `TZ=America/Sao_Paulo`; conferir 100% de `age.ts`.
- [ ] T5. Mutar M1 a M9 em cópia fora da árvore; registrar quais morreram.
- [ ] T6. Gate de saída (AC7), `git diff --stat` (AC5), conferência de invisíveis (AC9). Atualizar File List e Change Log.
- [ ] T7. **Se a decisão for A:** só registrar a decisão, deixar o teste como está e marcar AC8; nenhuma outra tarefa.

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

## Decisões abertas para o `@po`

1. **Q1. A ou B?** Recomendação do `@sm`: **B**, pela coerência com a linha 23 (fim de mês) e por não existir "12 meses" em nenhum outro lugar. A é aceitável: o custo é um dia em quatro anos, o número já está fixado no teste como comportamento aceito, e não mexe em nada.
2. **Q2. Se B, texto "1 ano" (recomendado) ou "11 meses" (opção C)?** Recomendação: "1 ano".
3. **Q3. Casos do AC2:** manter todos os casos listados no AC2 (inclui os de 31) ou reduzir aos de 29/02? Recomendação: manter.
4. **Q4. Linha 22:** fica como está (é "1 ano" nas duas opções; o plano pedia mudar "as linhas 21 e 22", só a 21 muda). Recomendação: confirmar.
5. **Q5. Estimativa:** manter 0,25 d (B) ou 0,05 d (A).
6. **Q6. Nova linha de plano (B-103):** não é necessária; se o `@po` quiser conferência em navegador com relógio simulado (Não conferido, 1.º item), seria uma linha **B-103** de baixa prioridade. Recomendação: não abrir; cobertura de unidade basta, como na `LAB-FIX-007`.

## Decisões do `@po`

_(a preencher na validação)_

## File List (prevista)

| Arquivo | Opção B | Opção A |
|---|---|---|
| `web/src/lib/lab-free/age.ts` | modificado (1 linha + comentário) | sem mudança |
| `web/tests/unit/lab-free-idade.test.ts` | modificado (linha 21 e casos novos do AC2 e AC4) | sem mudança |
| `docs/stories/REL-FIX-048.idade-do-lab-free-nascido-em-29-02-no-limite-de-um-ano.md` | esta story: status, tarefas, File List, Change Log | idem |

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

## Change Log

| Data | Versão | Mudança | Autor |
|---|---|---|---|
| 2026-12-08 | 0.1 | Rascunho (Draft) a partir de B-43; reprodução por execução em cópia (`fea3791`); duas opções e uma descartada; ACs, mutantes e decisões abertas | `@sm` (River) |
