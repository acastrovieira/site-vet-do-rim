# REL-FIX-112 — Tabela evolutiva da ficha do paciente: quatro casos da marca "sem unidade" sem teste depois da REL-FIX-109 (só teste)

**Status:** Done (2026-12-15; PR #186, `09dc1a6`)
**Tipo:** só teste (SDC) · **Data:** 2026-12-15
**Origem:** item **B-171** de `docs/plano-conclusao-2026-12.md:220` (linha que começa com `| B-171 |`); achado low **TEST-RF109-01** do gate do `@qa` da `REL-FIX-109` (`docs/qa/gates/REL-FIX-109-tabela-evolutiva-valor-sem-unidade-marcado-na-propria-celula.yml`, achados `issues` e `mutantes`: Q1, Q2, Q3 e Q11 vivos).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** 0,05 d (a do plano; palpite, não medido)
**Dependência:** B-54 / `REL-FIX-109`, **já no `main`** (`ceccc7e`, merge do PR #183 em `0926b9f`; ver "Divergências").
**Base:** `0926b9f` do `main` (2736 testes, ordem de grandeza dada pelo orquestrador; ver "Critério de pronto").
**Sem banco, sem migration, sem E2E, sem texto novo, sem `.github/`, sem `supabase/`, sem `.aiox-core/`, sem `web/src`.** Só um arquivo de teste novo e esta story. O componente **já faz certo** nos quatro casos (medido, abaixo): a story não corrige nada, **fecha uma lacuna de teste**.
**Como foi conferido:** leitura (arquivo:linha) mais **execução em cópia** `git archive HEAD` de `0926b9f` fora da árvore (`.../scratchpad/sm-b171/cp`, `web/node_modules` por link só na cópia): os quatro mutantes foram escritos e rodados contra o teste existente e contra o teste novo (tabela abaixo). O worktree `wt-b171` não recebeu link nem arquivo de experimento.

## Problema

### Em linguagem simples (para o dono)

Na ficha do paciente, a tabela de evolução mostra um exame por linha e uma data por coluna. Desde a `REL-FIX-109`, quando um número vem **sem unidade** ao lado de outros que têm unidade, a célula ganha a marca "sem unidade", e a legenda embaixo da tabela ganha uma linha explicando a marca.

Os testes dessa correção cobrem o caso comum (dois exames de creatinina, um sem unidade). Mas o revisor (`@qa`) inventou quatro variações e viu que a tela **continua certa hoje**, só que **nenhum teste avisaria** se alguém, numa mudança futura, estragasse uma delas:

1. o número sem unidade está num grupo de exames que **não é o primeiro** da tabela (por exemplo, o hemograma, depois da bioquímica): a célula tem a marca, mas a legenda poderia sumir;
2. o número sem unidade está numa linha que **não é a primeira** do grupo: o mesmo;
3. o número sem unidade é **zero**: poderia deixar de ser marcado, porque zero "parece vazio" para o código;
4. a unidade foi registrada só num exame **que não tem número** (célula "—"): a coluna "Unidade" continua mostrando essa unidade, e o número sem unidade do outro exame precisa continuar marcado.

Esta story **só acrescenta testes** para essas quatro variações. Não muda o que a tela mostra, não muda texto, não converte nem presume unidade.

### No código (conferido em `0926b9f`)

Arquivo `web/src/components/lab/LabEvolutionTable.tsx` (383 linhas):

| Peça | Linhas | Hoje |
|---|---|---|
| Critério da marca | `:50-57` | `marcaSemUnidade(row, value)` = `value.value !== null && !value.unit && row.values.some((outro) => outro.unit)`; vale para a célula **e** para a legenda |
| Critério da legenda | `:84-86` | `temValorSemUnidade = groups.some(({ rows }) => rows.some((row) => row.values.some((value) => marcaSemUnidade(row, value))))`: percorre **todas** as categorias, **todas** as linhas e todos os valores |
| Legenda | `:221-228` | linha extra só quando `temValorSemUnidade`; texto `Unidade não registrada neste exame; a coluna Unidade não vale para este valor` |
| Coluna "Unidade" | `:283-287`, `:293-297` | `laboratoryUnits` = unidades dos valores com `unit` verdadeiro, **sem olhar** se `value.value` é nulo; uma unidade: ela; várias: `varia`; nenhuma: `—` |
| Célula do valor | `:335`, `:361-369` | `formatLabValue(v.value)` e, se `marcaSemUnidade(row, v)`, espaço de texto e o `<span>` `sem unidade` com ` registrada neste exame` em `sr-only` |
| `unit` de cada valor | `web/src/lib/lab/transform-laudo-data.ts:334-363` | vem de `unidades[key]` mesmo quando o exame não tem valor (`:353-355`); a linha só existe se algum exame tem valor (`:360-363`); categorias na ordem de `CATEGORY_ORDER` (`reference-values.ts:98-104`) e linhas na ordem de `ALL_LAB_KEYS` (`transform-laudo-data.ts:303-310`: `ureia` antes de `creatinina`; rótulos de `parameter-catalog.ts:40-41`) |
| Zero | `transform-laudo-data.ts:254-256` e `:410-414` | `finiteLabNumber(0)` devolve `0` (não `null`); `formatLabValue(0)` devolve `0` |

### Reprodução dos quatro mutantes, medida em cópia (`git archive` de `0926b9f`)

Cada mutante é uma edição de **uma expressão** do componente, feita sozinha na cópia e desfeita (cópia igual ao `HEAD` ao fim, conferida com `diff`). Resultado contra `web/tests/unit/lab-evolucao-valor-sem-unidade.test.ts` (o teste existente, 12 testes) **e** contra o teste novo desta story (4 testes), rodados juntos (16):

| # | Mutante (equivale ao Q do gate) | Existente (12) | Existente + novo (16) | Quem mata |
|---|---|---|---|---|
| Q1 | `temValorSemUnidade = groups.slice(0, 1).some(` (legenda só da primeira categoria) | 12 pass, 0 fail (vivo) | 15 pass, 1 fail | caso 1 |
| Q2 | `rows.slice(0, 1).some((row) => ...)` dentro de `temValorSemUnidade` (legenda só da primeira linha de cada categoria) | 12 pass, 0 fail (vivo) | 15 pass, 1 fail | caso 2 |
| Q3 | `Boolean(value.value) && !value.unit` no lugar de `value.value !== null && !value.unit` | 12 pass, 0 fail (vivo) | 15 pass, 1 fail | caso 3 |
| Q11 | `row.values.some((outro) => outro.unit && outro.value !== null)` no lugar de `row.values.some((outro) => outro.unit)` | 12 pass, 0 fail (vivo) | 15 pass, 1 fail | caso 4 |

Base sem mutante: existente + novo = 16 pass, 0 fail. Cada falha cai **só** no teste do seu caso (nome do teste conferido na saída). Isso confirma, por execução, o que o plano e o gate dizem ("0 de 12 cada"; o componente de hoje faz certo).

## Critérios de Aceitação

1. **AC1 (caso 1: valor sem unidade fora da primeira categoria).** Teste novo `web/tests/unit/lab-evolucao-valor-sem-unidade-bordas.test.ts`, com `carregarTsx`/`renderizar` e dados sintéticos: dois laudos concluídos; a creatinina (Bioquímica Renal, a primeira categoria) tem unidade nos dois; a hemoglobina (Série Vermelha) tem unidade no primeiro e não no segundo. Afirma, pelo texto das células sem as tags: a linha da creatinina sem marca; a célula da hemoglobina do segundo laudo com o texto exato `2,2 sem unidade registrada neste exame`; a legenda `Unidade não registrada neste exame; a coluna Unidade não vale para este valor` **uma vez**; `sem unidade` duas vezes no HTML (marca e amostra da legenda); e a ordem Creatinina antes de Hemoglobina no HTML.
2. **AC2 (caso 2: valor sem unidade fora da primeira linha da categoria).** Mesmo arquivo: ureia com unidade nos dois laudos (primeira linha da Bioquímica Renal) e creatinina com unidade só no primeiro; célula da creatinina do segundo laudo `2,2 sem unidade registrada neste exame`; linha da ureia sem marca; legenda uma vez; ordem Ureia antes de Creatinina.
3. **AC3 (caso 3: valor zero sem unidade).** Mesmo arquivo: creatinina `2,1` com `mg/dL` no primeiro laudo e `0` sem unidade no segundo; célula do segundo `0 sem unidade registrada neste exame`; coluna `mg/dL`; legenda uma vez.
4. **AC4 (caso 4: unidade registrada só num exame sem valor).** Mesmo arquivo: primeiro laudo sem creatinina e com `unidades: { creatinina: 'mg/dL' }`; segundo com creatinina `1,8` sem unidade; células `['Creatinina', 'mg/dL', '—', '—', '1,8 sem unidade registrada neste exame']`; legenda uma vez. A coluna `mg/dL` é **comportamento de hoje, não decisão do dono**; o teste diz isso no comentário com o texto exato da "Forma final do teste" (seção "Decisões do `@po`").
5. **AC5 (mutantes).** Cada um dos quatro mutantes da tabela acima e a sonda QCOL (seção "Mutantes"), **sozinho**, em cópia `git archive` fora da árvore, derruba o teste do seu caso (e só ele) e o componente de hoje passa nos quatro; o `@dev` e o `@qa` repetem e registram `falhou/total`.
6. **AC6 (só teste, nada afrouxado).** `git diff` contra a base: só o teste novo e esta story; `web/src/**` sem diff; **nenhum** teste existente editado, pulado ou afrouxado (inclusive `lab-evolucao-valor-sem-unidade.test.ts`, que fica byte a byte igual); `web/tests/unit/support/**` sem diff.
7. **AC7 (sem PII, sem invisíveis, sem valor clínico).** Só dados sintéticos; sem caractere Cf, Zs fora de U+0020 nem CR nos arquivos tocados; **nenhuma unidade nem valor clínico novo**: o texto da unidade é o `mg/dL` do teste existente e os números (`2,1`, `1,8`, `1,9`, `2,2`, `0`) são sintéticos, sem sentido clínico, e o cabeçalho do teste diz isso.
8. **AC8 (gate de saída).** Da raiz: `npm run lint`, `npm run typecheck`, `npm test` (base + 4; "Piso de cobertura: OK.") e `npm run check:migrations` verdes; `git status --porcelain` limpo.

## Mutantes que `@dev` e `@qa` devem matar

| # | Mutante (em cópia fora da árvore) | Resultado esperado |
|---|---|---|
| Q1 | `groups.slice(0, 1).some(` em `temValorSemUnidade` | AC1 cai (legenda some; ocorrências da legenda 0 em vez de 1) |
| Q2 | `rows.slice(0, 1).some(` em `temValorSemUnidade` | AC2 cai |
| Q3 | `Boolean(value.value)` no lugar de `value.value !== null` em `marcaSemUnidade` | AC3 cai (célula do `0` sem a marca) |
| Q11 | `outro.unit && outro.value !== null` em `marcaSemUnidade` | AC4 cai (célula do `1,8` sem a marca) |
| QCOL | `.filter((value) => value.unit && value.value !== null)` em `laboratoryUnits` (`:283-287`; coluna deixa de contar a unidade de exame sem número) | AC4 cai (coluna `—` em vez de `mg/dL`); acrescentada pelo `@po`, medida |

Lista **fechada** (`@po`): Q1, Q2, Q3, Q11 e QCOL. Cada um, sozinho, derruba **só** o teste do seu caso (1 de 4) e deixa os 12 do teste existente verdes (12 de 12). Fora da lista, de propósito: a sonda P1 ("sim" à pergunta 1 da B-54: tirar ` && row.values.some((outro) => outro.unit)` de `marcaSemUnidade`) **não** é mutante a matar; medido, o teste novo fica 4 de 4 verde com ela (e o AC5 (b) do teste existente cai, assunto da B-168).

## Tarefas (ordem TDD)

- [x] `@dev`: ler `.claude/CLAUDE.md`, `web/AGENTS.md` e esta story; conferir a base (`npm test`, contagem).
- [x] Escrever `web/tests/unit/lab-evolucao-valor-sem-unidade-bordas.test.ts` (AC1 a AC4). Não há vermelho contra o componente de hoje: ele já faz certo; o vermelho é o mutante (AC5).
- [x] Mutantes Q1, Q2, Q3, Q11 e QCOL, cada um sozinho em cópia `git archive`; registrar `falhou/total`.
- [x] Rodar o gate da raiz (AC8); conferir `git diff --stat`: teste novo e a story.
- [x] Marcar as caixas, File List real, Dev Agent Record e Change Log.

## Teste (proposta do `@sm`)

O `@sm` escreveu e rodou o teste abaixo **só em cópia** para provar que a story é executável; ele **não** está no worktree desta story (o `@dev` o escreve, podendo usar este esboço). Decisão: **arquivo novo** em vez de acrescentar ao existente, para o `git diff` mostrar zero linha removida ou editada em `lab-evolucao-valor-sem-unidade.test.ts` (AC6); o custo é repetir os pequenos helpers (`laudo`, `celulas`, `ocorrencias`), porque os do arquivo existente não são exportados e editá-lo para exportar seria mexer em teste existente.

Forma (o esboço medido tem 4 testes, 136 linhas): helper `laudo({ id, data, bioquimica, serieVermelha, unidades })` sobre `laudoSintetico(id, SEM_EXTRACAO_LOCAL)` (`web/tests/unit/support/laudo-items-nao-lista.ts:116-129`) com `resultado_ia` trocado; helper `celulas(html, parametro)` que acha a `<tr>` pelo `>Parametro</td>` e devolve o texto dos `<td>`; esperados literais escritos à mão (o componente não é oráculo).

## Riscos

| Risco | Mitigação |
|---|---|
| Teste do caso 4 fixa um comportamento que o dono pode não ter pensado: a coluna "Unidade" conta a unidade de um exame **sem número** (`LabEvolutionTable.tsx:283-287` não filtra por valor) | É o comportamento de hoje, descrito na `REL-FIX-109` ("Não conferido") e dado como certo pelo gate do `@qa`; esta story **não muda** esse comportamento. Se o dono quiser que unidade de exame sem número não valha, é mudança de comportamento: story própria, não esta. **`@po`:** o comentário do teste diz que não é decisão do dono; a pergunta vai ao dono (linha nova B-178); a pergunta 1 da B-54 não inverte o caso (medido, sonda P1) |
| Teste frágil ao texto da marca ou da legenda | Os literais são os mesmos do teste existente (`LEGENDA`, ` sem unidade registrada neste exame`); mudar o texto exige editar os dois arquivos, e é o que se quer |
| Dados de um caso sem sentido clínico (hemoglobina em `mg/dL`) | Declarado no cabeçalho do teste e no AC7: o critério do componente só olha se a unidade existe |

## Fora de escopo

- Qualquer mudança em `web/src/**` (o componente já faz certo nos quatro casos).
- Navegador e leitor de tela reais, contraste: B-169 e B-172.
- Editar, mover ou "arrumar" os 12 testes de `lab-evolucao-valor-sem-unidade.test.ts`.
- Decidir o que "deveria" valer (ex.: unidade de exame sem número); isso é do dono.
- Dados reais ou de produção; nada em produção.

## Perguntas ao dono

Texto do `@sm`: "Nenhuma. O caso 4 (ver "Riscos") é o comportamento de hoje, fixado por teste sem mudá-lo; só vira pergunta se o dono quiser outro comportamento."

**Revisto pelo `@po` (não bloqueia esta story):**

1. Quando um laudo antigo trouxe só a unidade de um exame, sem o número, a coluna "Unidade" da tabela deve continuar mostrando essa unidade (hoje mostra, e o teste novo registra isso como comportamento de hoje)? Linha nova B-178.

As perguntas 1 e 2 da B-54 (marcar também a linha sem nenhuma unidade; redação "sem unidade") seguem abertas na B-168; nenhuma das duas é respondida aqui.

## Divergências entre a linha B-171 do plano e o código (medidas, para o orquestrador)

1. **B-54 ainda diz "aguardando CI do PR e merge"** (`docs/plano-conclusao-2026-12.md:114`), mas a `REL-FIX-109` **já está no `main`**: `ceccc7e` (fix), merge do PR #183 em `0926b9f`. A coluna "Dependência" da B-171 ("B-54 (`REL-FIX-109` mesclada)") está certa; a linha B-54 está desatualizada (não editei o plano).
2. A linha B-171 descreve o mutante (4) como `outro.unit && outro.value !== null`; reproduzido assim, em `row.values.some((outro) => outro.unit)` dentro de `marcaSemUnidade` (`:56`). O mutante (2) `rows.slice(0, 1)` foi aplicado dentro de `temValorSemUnidade` (`:84-86`), a única leitura que mantém o código compilável e muda só a legenda.
3. "0 de 12 cada" **confere**: 12 pass, 0 fail para cada mutante contra o teste existente.
4. O número de linhas citado no gate para o componente (353 na story anterior) mudou: hoje 383 linhas, por causa da `REL-FIX-109`; as linhas da tabela "No código" já são as de hoje.

## Não conferido (registro do `@sm`)

- `npm run lint`, `typecheck`, `npm test` (2740 = 2736 + 4, "Piso de cobertura: OK.") e `check:migrations` (PASS, 46 arquivos) **rodaram em cópia `git archive` de `0926b9f` com o teste esboçado**, não no worktree (sem `node_modules` nele, regra do orquestrador). O CI do PR é quem confirma a base do `main` no momento.
- Comportamento em navegador e leitor de tela reais: **não medi** (B-172).
- Se os quatro casos acontecem em laudos reais: **não consultei** produção nem dados reais.
- O teste esboçado foi escrito para provar a story; o do `@dev` pode ser diferente, desde que cumpra AC1 a AC6.

## Invariantes respeitados

Migrations intocadas; tenancy e service role fora do alcance; nenhum valor clínico, unidade ou conversão inventados; calculadoras não homologadas fora do alcance; sem PII (dados sintéticos); nada em produção.

## File List (prevista)

| Arquivo | Mudança |
|---|---|
| `web/tests/unit/lab-evolucao-valor-sem-unidade-bordas.test.ts` | novo: AC1 a AC4 (4 testes) |
| `docs/stories/REL-FIX-112.tabela-evolutiva-quatro-casos-sem-teste-so-teste.md` | esta story (caixas, File List real, Dev Agent Record, Change Log) |

Nenhum arquivo de `web/src`, suporte de teste, teste existente, exportação, `.github/`, `supabase/` nem `.aiox-core/`.

## File List (real, `@dev`)

| Arquivo | Mudança | Commit |
|---|---|---|
| `web/tests/unit/lab-evolucao-valor-sem-unidade-bordas.test.ts` | novo, 145 linhas, 4 testes (AC1 a AC4); `git show --numstat`: `145 0` | `35be13f` |
| `docs/stories/REL-FIX-112.tabela-evolutiva-quatro-casos-sem-teste-so-teste.md` | Status, caixas, esta File List e o Dev Agent Record | commit `docs(story)` seguinte |

## Critério de pronto

`lint`, `typecheck` e `test` verdes na raiz; `npm test` = base do `main` no momento + 4 (na base `0926b9f`: 2736 + 4 = 2740, medido em cópia) com "Piso de cobertura: OK."; `check:migrations` PASS; os quatro mutantes mortos e o componente de hoje passa; nenhum teste existente afrouxado; `git diff` só com o teste novo e a story.

## Texto proposto para o plano

O `@sm` não edita o plano. Prevalece a versão conferida pelo `@po` (a do `@sm` dizia "Medido pelo `@sm`" e não tinha a sonda QCOL nem a B-178). Cada linha abaixo é **uma linha física, 6 colunas, 7 barras, sem invisíveis** (conferido por script); `{PR}`, `{merge}` e `{CI}` são preenchidos por quem abre o PR. A B-171 vai no lugar da atual (`docs/plano-conclusao-2026-12.md:220`), com o texto anterior da coluna "Tarefa" dentro dela, sem perda; a B-178 é linha nova (B-175 a B-177 reservadas a outros itens).

```
| B-171 | **Implementada pela REL-FIX-112 (PR {PR}, merge {merge}, CI {CI}).** Story GO 9/10 do `@po`: arquivo novo `web/tests/unit/lab-evolucao-valor-sem-unidade-bordas.test.ts` (4 testes, só teste, `web/src` sem diff, nenhum teste existente editado). Medido pelo `@po` em cópia `git archive` de `c0ab97c` (base `0926b9f`) com o teste da "Forma final" da story: cada mutante, sozinho, derruba só o teste do seu caso (1 de 4) e passa nos 12 de `lab-evolucao-valor-sem-unidade.test.ts` (12 de 12): (1) `groups.slice(0, 1)` e (2) `rows.slice(0, 1)` em `temValorSemUnidade`, (3) `Boolean(value.value)` e (4) `outro.unit && outro.value !== null` em `marcaSemUnidade`, e a sonda QCOL (`laboratoryUnits` sem a unidade de exame sem número), que derruba o caso 4; com a resposta "sim" à pergunta 1 da B-54 (B-168) os 4 seguem verdes; `npm test` 2740 = 2736 + 4 com "Piso de cobertura: OK.", `lint` 0, `typecheck` 0, `check:migrations` PASS (46) (no CI vale a base do `main` no momento + 4). O caso 4 fixa um comportamento de hoje que não é decisão do dono (a coluna "Unidade" conta a unidade de exame sem número), dito no comentário do teste; a pergunta ao dono é a B-178. Texto anterior da linha: Tabela evolutiva da ficha do paciente depois da `REL-FIX-109` (B-54), só teste, achado low TEST-RF109-01 do gate do `@qa` (`docs/qa/gates/REL-FIX-109-tabela-evolutiva-valor-sem-unidade-marcado-na-propria-celula.yml`), medido em cópia `git archive` de `20be5da`: quatro mutantes de `web/src/components/lab/LabEvolutionTable.tsx` mudam o que a tela mostra e passam em `web/tests/unit/lab-evolucao-valor-sem-unidade.test.ts` (0 de 12 cada); só a comparação de HTML do `@qa` os pega. (1) A legenda olha só a primeira categoria (`groups.slice(0, 1)`) ou (2) só a primeira linha de cada categoria (`rows.slice(0, 1)`): com o valor sem unidade fora delas, a célula tem a marca e a legenda some. (3) Valor zero sem unidade deixa de ser marcado (`Boolean(value.value)` no lugar de `value.value !== null`). (4) Unidade registrada só num exame sem valor (célula "—") deixa de contar (`outro.unit && outro.value !== null`): a coluna continua mostrando a unidade e o valor sem unidade fica sem marca. O componente de hoje faz certo nos quatro (medido). Acrescentar amostras sintéticas desses casos, sem editar as existentes. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-54 (`REL-FIX-109` mesclada) | 0,05 d (palpite, não medido) | Q1, Q2, Q3, Q11 e QCOL morrem, cada um só no teste do seu caso, e o componente de hoje passa; nenhum teste existente afrouxado; `lint`, `typecheck` e `test` verdes |
```

```
| B-178 | Tabela evolutiva da ficha do paciente (`web/src/components/lab/LabEvolutionTable.tsx:283-297`), pergunta ao dono vinda da `REL-FIX-112` (B-171), **parada até o dono responder**: hoje a coluna "Unidade" conta a unidade registrada num exame que não trouxe número (célula "—"), e o caso 4 de `web/tests/unit/lab-evolucao-valor-sem-unidade-bordas.test.ts` fixa isso dizendo no comentário que não é decisão do dono. Se o dono responder que essa unidade não vale para a coluna: story própria que muda `laboratoryUnits`, decide junto a marca do valor sem unidade nessa linha e edita o caso 4 por essa decisão (sem apagá-lo). Se responder que vale: registrar a resposta por escrito e fechar sem código. Baixa prioridade | Dono (decisão), `@sm` `@po` `@dev` `@qa` | B-171 (`REL-FIX-112` mesclada) | 0,1 d (palpite, não medido) | resposta do dono registrada por escrito; se mudar o comportamento, teste que falha antes e passa depois; `lint`, `typecheck` e `test` verdes |
```

## Validação do `@sm` (`story-draft-checklist`)

| Item | Resultado |
|---|---|
| Objetivo e valor claros (problema em linguagem simples e no código, arquivo:linha em `0926b9f`) | OK |
| Relação com o plano e dependência (B-54 / `REL-FIX-109`, no `main`) | OK |
| Arquivos a mudar identificados (teste novo e a story; `web/src` sem diff) | OK |
| Autocontida: quatro mutantes reproduzidos em cópia, teste esboçado e rodado em cópia | OK |
| ACs testáveis, um por caso, mais mutantes e gate | OK |
| Casos de borda: categoria, linha, zero, valor nulo com unidade | OK |
| Sem invenção (Art. IV): nenhum valor clínico, unidade nova ou conversão; o que não foi conferido está listado | OK |
| Teste esboçado vermelho contra o componente de hoje | N/A (o componente já faz certo; o vermelho é o mutante, AC5) |
| CodeRabbit | N/A (CLI só no WSL do dono) |
| Pendências | nenhuma pergunta ao dono; `@po` valida; `@dev` escreve o teste definitivo e roda o gate no worktree |

`[AUTO-DECISION]` Arquivo de teste novo, não acrescentar ao existente → motivo: `git diff` sem nenhuma linha editada em teste existente (AC6); custo: helpers repetidos.
`[AUTO-DECISION]` Unidade `mg/dL` e números sintéticos reaproveitados do teste existente, inclusive na hemoglobina → motivo: não escrever unidade nem valor clínico novo (Art. IV); o critério do componente só olha se a unidade existe.
`[AUTO-DECISION]` Caso 4 fixa o comportamento de hoje, sem pergunta ao dono → motivo: o gate do `@qa` o dá como certo e mudá-lo está fora de escopo; vira pergunta só se o dono quiser outro.

## Decisões do `@po`

Pax (`@po`), 2026-12-15, sobre `c0ab97c` (base `0926b9f`). Conferido por leitura e por execução em cópia `git archive HEAD` fora da árvore (`/tmp/claude-0/s/944647417887/scratchpad/po-b171/cp`, `web/node_modules` por link só na cópia); o worktree não recebeu link nem arquivo de experimento. Não usei os números do `@sm` como prova: refiz tudo.

### O que o `@po` conferiu

- **Código (leitura):** `LabEvolutionTable.tsx` com 383 linhas; `marcaSemUnidade` em `:52-57` (expressão em `:56`), `temValorSemUnidade` em `:84-86`, legenda em `:221-228`, `laboratoryUnits` em `:283-287`, `unitLabel` em `:293-297`, `formatLabValue(v.value)` e a marca em `:361-369`. Conferem com a tabela "No código".
- **Citações corrigidas pelo `@po`** (estavam erradas no Draft): `ALL_LAB_KEYS` fica em `transform-laudo-data.ts:303-310` (o Draft dizia `:285-293`, que é o `switch` de `extractResultValue`); "a linha só existe se algum exame tem valor" fica em `:360-363` (Draft: `:364-366`); `finiteLabNumber` em `:254-256` (Draft: `:255-256`). Rótulos `Ureia`, `Creatinina` e `Hemoglobina` vêm de `parameter-catalog.ts` (`LOCAL_PARAMETER_CATALOG`, importado em `LabEvolutionTable.tsx:14`).
- **Dependência:** `ceccc7e` (fix da `REL-FIX-109`) é ancestral de `0926b9f` (`git merge-base --is-ancestor`).
- **Mutantes, cada um sozinho, componente restaurado e conferido com `diff` ao fim** (contagem `pass/fail` do `node --test` por arquivo):

| Variante | Existente (12) | Novo, "Forma final" (4) | Teste que cai |
|---|---|---|---|
| Base (componente de hoje) | 12/0 | 4/0 | nenhum |
| Q1 `groups.slice(0, 1)` | 12/0 (vivo) | 3/1 | B-171 (1) |
| Q2 `rows.slice(0, 1)` em `temValorSemUnidade` | 12/0 (vivo) | 3/1 | B-171 (2) |
| Q3 `Boolean(value.value)` | 12/0 (vivo) | 3/1 | B-171 (3) |
| Q11 `outro.unit && outro.value !== null` | 12/0 (vivo) | 3/1 | B-171 (4) |
| QCOL `laboratoryUnits` só com valor não nulo | 12/0 (vivo) | 3/1 | B-171 (4) |
| P1 ("sim" à pergunta 1 da B-54) | 11/1 (AC5 (b)) | 4/0 | nenhum do novo |

- **Suíte na cópia:** sem o arquivo novo, `npm test` = 2736 testes, 2736 pass, "Piso de cobertura: OK."; com a "Forma final", 2740, 2740 pass, 0 fail, "Piso de cobertura: OK."; `npm run lint` 0, `npm run typecheck` 0, `npm run check:migrations` PASS (46 arquivos ativos). Varredura de invisíveis (Cf, Zs fora de U+0020, CR) na story e no teste: 0.

### Caso 4 e as decisões pendentes do dono

O pedido era não fixar em teste algo que uma decisão pendente do dono possa inverter sem dizer isso no comentário. Conclusão do `@po`, medida:

- A **pergunta 1 da B-54** (B-168, aberta: "marcar também quando nenhum valor da linha tem unidade?") **não inverte** nenhum dos quatro casos: com ela respondida "sim" (sonda P1), o teste novo fica 4 de 4 verde. Nos quatro casos há unidade na linha, então a marca aparece com ou sem a condição.
- A **pergunta 2** (redação) muda os literais `LEGENDA` e `MARCADA`, aqui e no teste existente; dito no cabeçalho.
- O que o caso 4 fixa e **ninguém decidiu** é outra coisa: a coluna "Unidade" contar a unidade de um exame sem número (sonda QCOL: só o caso 4 cai, o teste existente não vê). Fixar é adequado, porque é exatamente essa coluna que faria o 1,8 parecer estar em `mg/dL` sem a marca (o caso de engano que a decisão do dono da B-54 manda marcar); mas o comentário do teste diz que **não é decisão do dono**, e a pergunta vai ao dono na linha nova B-178, sem bloquear esta story.

### Forma final do teste (fixada pelo `@po`)

Cabeçalho, comentários e títulos dos testes são **exatos**: o `@dev` copia letra por letra. O corpo pode mudar só se o `@dev` provar a necessidade (registrar no Dev Agent Record); diferença de comentário ou de título volta ao `@po`. Este arquivo, letra por letra, é o que passou na cópia (2740/2740, `lint` 0, `typecheck` 0) e matou Q1, Q2, Q3, Q11 e QCOL.

```ts
// Story REL-FIX-112 (B-171), só teste: quatro casos da marca "sem unidade" da tabela
// evolutiva da ficha do paciente que a REL-FIX-109 (B-54) deixou sem teste (achado
// TEST-RF109-01 do gate do @qa). O componente já faz certo nos quatro e não muda aqui; os
// testes de `lab-evolucao-valor-sem-unidade.test.ts` seguem como estão.
// Cada teste derruba um mutante do componente que passa nos 12 testes da REL-FIX-109:
// (1) legenda só da primeira categoria; (2) legenda só da primeira linha da categoria;
// (3) zero sem unidade sem marca; (4) unidade de exame sem número deixando de contar.
// Decisões do dono ainda abertas (B-168): a pergunta 1 da B-54 ("marcar também quando
// nenhum valor da linha tem unidade") não inverte nenhum dos quatro casos; a pergunta 2
// (redação da marca) muda os literais LEGENDA e MARCADA aqui e no teste existente.
// Dados sintéticos; esperados literais escritos à mão (o componente não é oráculo). O texto
// `mg/dL` é o do teste existente, usado até na hemoglobina: o critério do componente só olha
// se a unidade existe. Os números não têm sentido clínico; nenhuma unidade nem valor clínico
// novo entra aqui.
import assert from 'node:assert/strict'
import test from 'node:test'

import { SEM_EXTRACAO_LOCAL, laudoSintetico } from './support/laudo-items-nao-lista.ts'
import { carregarTsx, renderizar } from './support/render/render.ts'

const { LabEvolutionTable } = await carregarTsx('components/lab/LabEvolutionTable.tsx')

const LEGENDA = 'Unidade não registrada neste exame; a coluna Unidade não vale para este valor'
const MARCADA = ' sem unidade registrada neste exame'
const MG_DL = 'mg/dL'

interface LaudoOpcoes {
  id: string
  data: string
  bioquimica?: Record<string, number>
  serieVermelha?: Record<string, number>
  unidades?: Record<string, string>
}

/** Laudo concluído sintético; os blocos pedidos substituem os do laudo-base. */
function laudo({ id, data, bioquimica = {}, serieVermelha, unidades }: LaudoOpcoes) {
  const base = laudoSintetico(id, SEM_EXTRACAO_LOCAL)
  return {
    ...base,
    resultado_ia: {
      ...base.resultado_ia,
      data_coleta: data,
      bioquimica,
      ...(serieVermelha ? { serie_vermelha: serieVermelha } : {}),
      ...(unidades ? { unidades } : {}),
    },
  }
}

const render = (laudos: unknown[]) => renderizar(LabEvolutionTable, { laudos, especie: 'canino' })

/** Texto das células (sem as tags) da linha `<tr>` cujo primeiro `<td>` é o parâmetro. */
function celulas(html: string, parametro: string): string[] {
  const linhas = html.match(/<tr\b[^>]*>(?:(?!<\/tr>)[\s\S])*<\/tr>/g) ?? []
  const achadas = linhas.filter((linha) => linha.includes(`>${parametro}</td>`))
  assert.equal(achadas.length, 1, html)
  return [...achadas[0].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/g)].map((m) => m[1].replace(/<[^>]*>/g, ''))
}

const ocorrencias = (html: string, trecho: string) => html.split(trecho).length - 1

// ── Caso 1: a marca está numa categoria que não é a primeira ────────────────

test('B-171 (1): valor sem unidade em outra categoria que não a primeira: marca na célula e legenda uma vez', () => {
  const html = render([
    laudo({
      id: 'laudo-sintetico-b171-a',
      data: '2025-09-30',
      bioquimica: { creatinina: 2.1 },
      serieVermelha: { hemoglobina: 1.8 },
      unidades: { creatinina: MG_DL, hemoglobina: MG_DL },
    }),
    laudo({
      id: 'laudo-sintetico-b171-b',
      data: '2025-10-30',
      bioquimica: { creatinina: 1.9 },
      serieVermelha: { hemoglobina: 2.2 },
      unidades: { creatinina: MG_DL },
    }),
  ])
  // A categoria da creatinina vem antes da da hemoglobina e não tem valor sem unidade.
  assert.ok(html.indexOf('>Creatinina</td>') < html.indexOf('>Hemoglobina</td>'), html)
  assert.deepEqual(celulas(html, 'Creatinina').slice(0, 5), ['Creatinina', MG_DL, '—', '2,1', '1,9'])
  assert.deepEqual(celulas(html, 'Hemoglobina').slice(0, 5), ['Hemoglobina', MG_DL, '—', '1,8', `2,2${MARCADA}`])
  assert.equal(ocorrencias(html, LEGENDA), 1, html)
  assert.equal(ocorrencias(html, 'sem unidade'), 2, html)
})

// ── Caso 2: a marca está numa linha que não é a primeira da categoria ───────

test('B-171 (2): valor sem unidade na segunda linha da categoria: marca na célula e legenda uma vez', () => {
  const html = render([
    laudo({
      id: 'laudo-sintetico-b171-c',
      data: '2025-09-30',
      bioquimica: { ureia: 2.1, creatinina: 1.8 },
      unidades: { ureia: MG_DL, creatinina: MG_DL },
    }),
    laudo({
      id: 'laudo-sintetico-b171-d',
      data: '2025-10-30',
      bioquimica: { ureia: 1.9, creatinina: 2.2 },
      unidades: { ureia: MG_DL },
    }),
  ])
  // Na categoria, a ureia vem antes da creatinina e não tem valor sem unidade.
  assert.ok(html.indexOf('>Ureia</td>') < html.indexOf('>Creatinina</td>'), html)
  assert.deepEqual(celulas(html, 'Ureia').slice(0, 5), ['Ureia', MG_DL, '—', '2,1', '1,9'])
  assert.deepEqual(celulas(html, 'Creatinina').slice(0, 5), ['Creatinina', MG_DL, '—', '1,8', `2,2${MARCADA}`])
  assert.equal(ocorrencias(html, LEGENDA), 1, html)
  assert.equal(ocorrencias(html, 'sem unidade'), 2, html)
})

// ── Caso 3: valor zero sem unidade ──────────────────────────────────────────

test('B-171 (3): valor zero sem unidade ao lado de outro com unidade: marca na célula do 0 e legenda uma vez', () => {
  const html = render([
    laudo({
      id: 'laudo-sintetico-b171-e',
      data: '2025-09-30',
      bioquimica: { creatinina: 2.1 },
      unidades: { creatinina: MG_DL },
    }),
    laudo({ id: 'laudo-sintetico-b171-f', data: '2025-10-30', bioquimica: { creatinina: 0 } }),
  ])
  assert.deepEqual(celulas(html, 'Creatinina').slice(0, 5), ['Creatinina', MG_DL, '—', '2,1', `0${MARCADA}`])
  assert.equal(ocorrencias(html, LEGENDA), 1, html)
  assert.equal(ocorrencias(html, 'sem unidade'), 2, html)
})

// ── Caso 4: unidade registrada só num exame sem número ──────────────────────
// Fixa um comportamento de hoje que não é decisão do dono: a coluna "Unidade" conta a
// unidade de um exame sem número (`laboratoryUnits` não olha o valor); por isso o 1,8 sem
// unidade precisa da marca. Se o dono decidir que a unidade de um exame sem número não vale
// para a coluna, as duas afirmações deste teste mudam por essa decisão, em story própria.

test('B-171 (4): unidade registrada só num exame sem número (célula "—"): a coluna mostra a unidade (comportamento de hoje) e o valor sem unidade é marcado', () => {
  const html = render([
    laudo({ id: 'laudo-sintetico-b171-g', data: '2025-09-30', unidades: { creatinina: MG_DL } }),
    laudo({ id: 'laudo-sintetico-b171-h', data: '2025-10-30', bioquimica: { creatinina: 1.8 } }),
  ])
  assert.deepEqual(celulas(html, 'Creatinina').slice(0, 5), ['Creatinina', MG_DL, '—', '—', `1,8${MARCADA}`])
  assert.equal(ocorrencias(html, LEGENDA), 1, html)
  assert.equal(ocorrencias(html, 'sem unidade'), 2, html)
})
```

### Regra de parada para o gate do `@qa`

O `@qa` confere, por execução:

1. Gate da raiz no worktree: `npm run lint`, `npm run typecheck`, `npm test` (total = base do `main` no momento + 4; em `0926b9f`, 2736 + 4 = 2740; "Piso de cobertura: OK."), `npm run check:migrations`; `git status --porcelain` limpo.
2. `git diff --stat` contra a base: só `web/tests/unit/lab-evolucao-valor-sem-unidade-bordas.test.ts` e esta story.
3. Cabeçalho, comentários e os quatro títulos iguais à "Forma final do teste" (comparação por script).
4. Q1, Q2, Q3, Q11 e QCOL, cada um sozinho em cópia `git archive`: cada um derruba o teste do seu caso (1 de 4) e deixa os 12 do teste existente verdes; o componente de hoje passa 4 de 4.
5. Varredura de invisíveis e de PII nos dois arquivos.

**Volta ao `@dev`:** AC que falha; mutante da lista fechada que sobrevive; comentário ou título diferente da "Forma final"; arquivo fora da File List no diff; teste existente ou suporte editado, pulado ou afrouxado; contagem diferente de base + 4; gate vermelho; invisível ou PII.

**Máximo de 2 iterações** `@qa` → `@dev`; se a terceira revisão ainda reprovar, parar e escalar ao orquestrador (sem nova rodada).

**Vira linha nova do plano, sem iteração:** mutante próprio do `@qa` fora da lista fechada; resposta do dono às perguntas da B-168 ou da B-178 depois do merge; navegador, 360 px, leitor de tela e contraste (B-169, B-172); número de linha desatualizado em outra linha do plano; qualquer achado low fora dos AC.

**Resposta do dono antes do merge:** pergunta 1 da B-54, qualquer resposta: nada muda aqui (medido, sonda P1). Pergunta 2 (redação) diferente, ou B-178 "não vale para a coluna": **parar** (nada de merge); a story volta ao `@po`, que ajusta o AC4 ou os literais; essa volta não conta como iteração do `@qa`.

### Validação (10 pontos, `story-lifecycle.md`)

| # | Critério | Resultado |
|---|---|---|
| 1 | Título claro e objetivo | OK |
| 2 | Descrição completa (problema em linguagem simples e no código) | Parcial: três citações de `transform-laudo-data.ts` erradas no Draft, corrigidas pelo `@po` |
| 3 | AC testáveis | OK (AC4 explicitado; AC5 com QCOL) |
| 4 | Escopo dentro/fora | OK (só teste; mudança de comportamento fora) |
| 5 | Dependências | OK (`REL-FIX-109` no `main`, conferido) |
| 6 | Estimativa | OK (0,05 d, palpite do plano) |
| 7 | Valor | OK (quatro mutantes vivos que mudam a tela passam a cair) |
| 8 | Riscos | OK (caso 4 tratado; pergunta ao dono na B-178) |
| 9 | Critério de pronto | OK (AC8 e regra de parada) |
| 10 | Alinhamento com o plano e as decisões do dono | OK (nada fixado que a B-168 inverta, medido; o não decidido está dito no comentário e vai à B-178) |

**Veredito: GO, 9/10** (ponto 2 parcial, corrigido pelo `@po`). Confiança alta. Status: Draft → Ready.

`[AUTO-DECISION]` Fixar a coluna `mg/dL` no caso 4 × tirar a afirmação da coluna → fixar, com comentário de que não é decisão do dono (motivo: é a premissa do caso de engano; sem ela QCOL passa sem aviso; a pergunta ao dono não bloqueia e vai à B-178).
`[AUTO-DECISION]` Hemoglobina com `mg/dL` no caso 1 → manter (motivo: só existem `mg/dL` e `µmol/L` nos testes; qualquer outra unidade seria texto clínico novo; o cabeçalho diz que o critério só olha se a unidade existe).
`[AUTO-DECISION]` Divergências do plano (B-54 "aguardando CI do PR e merge" com a `REL-FIX-109` já no `main`; B-169 cita `LabEvolutionTable.tsx:187` para a cor da legenda, hoje `:200`) → só registradas para o orquestrador (motivo: o `@po` não edita o plano).

## Dev Agent Record

Dex (`@dev`), 2026-12-15, worktree `wt-b171`, branch `local/b171`, a partir de `7c4efea` (base `0926b9f`).

### Implementação

- Teste criado a partir das linhas 215 a 359 desta story (corpo do bloco `ts` da "Forma final do teste"), sem nenhuma mudança: `cmp` com a cópia de conferência do `@po` (`.../scratchpad/po-b171/final.test.ts`) sem diferença; SHA-256 dos dois `13daa5b06fa462a1eed11618d99e02e3f7ad3ccc02ea6c97d136bd4eeb875d08`; 145 linhas. Corpo, comentários e títulos iguais à "Forma final"; nada a justificar.
- Código conferido antes de escrever (leitura no worktree): `LabEvolutionTable.tsx` com 383 linhas; `marcaSemUnidade` em `:52-57`, `temValorSemUnidade` em `:84-86`, `.filter((value) => value.unit)` de `laboratoryUnits` em `:283-287`. Conferem com a story; nenhuma contradição.
- IDS: REUSE de `laudoSintetico`/`SEM_EXTRACAO_LOCAL` e `carregarTsx`/`renderizar` (suporte existente, sem diff); CREATE só do arquivo de teste novo, pela decisão do `@sm`/`@po` (AC6).

### Gate (no worktree, link temporário de `web/node_modules` criado e removido)

| Comando | Resultado |
|---|---|
| `npm run lint` | saída 0 |
| `npm run typecheck` | saída 0 |
| `npm test` | 2740 testes, 2740 pass, 0 fail, 0 skipped, 0 todo; "Piso de cobertura: OK." (2736 + 4) |
| `npm run check:migrations` | PASS, 46 arquivos ativos |

### Mutantes (AC5), cada um sozinho, em cópia `git archive HEAD` fora da árvore (`.../scratchpad/dev-b171/cp`) com o teste novo

Contagem `pass/fail` do `node --test` por arquivo; componente restaurado e conferido com `cmp` contra o do worktree ao fim; link da cópia removido.

| Variante | Linha mutada | Existente (12) | Novo (4) | Teste que cai |
|---|---|---|---|---|
| Base | nenhuma | 12/0 | 4/0 | nenhum |
| Q1 | `const temValorSemUnidade = groups.slice(0, 1).some(({ rows }) =>` | 12/0 (vivo) | 3/1 | B-171 (1) |
| Q2 | `rows.slice(0, 1).some((row) => row.values.some((value) => marcaSemUnidade(row, value))),` | 12/0 (vivo) | 3/1 | B-171 (2) |
| Q3 | `return Boolean(value.value) && !value.unit && row.values.some((outro) => outro.unit)` | 12/0 (vivo) | 3/1 | B-171 (3) |
| Q11 | `... row.values.some((outro) => outro.unit && outro.value !== null)` | 12/0 (vivo) | 3/1 | B-171 (4) |
| QCOL | `.filter((value) => value.unit && value.value !== null)` | 12/0 (vivo) | 3/1 | B-171 (4) |

Os cinco da lista fechada morrem, cada um só no teste do seu caso; o componente de hoje passa 4 de 4. A sonda P1 não foi rodada (fora da lista, de propósito).

### Invisíveis e escopo

- Varredura com Python (Cf, Zs fora de U+0020, CR) no teste novo: 0; na story, depois desta edição: 0.
- `git diff 7c4efea --stat`: só o teste novo e esta story; `web/src/**`, `web/tests/unit/support/**` e `lab-evolucao-valor-sem-unidade.test.ts` sem diff.
- `[AUTO-DECISION]` Change Log: não editado → motivo: o orquestrador limitou a edição da story a caixas, File List, Dev Agent Record e Status; o registro do `@dev` fica neste Dev Agent Record.

### Não conferido

- CI do PR (a base do `main` no momento pode ter mudado a contagem).
- Navegador e leitor de tela reais (B-172); dados reais ou de produção.
- CodeRabbit: não rodado (CLI só no WSL do dono).

## Change Log

| Data | Mudança |
|---|---|
| 2026-12-15 | Draft do `@sm` (River), a partir da linha B-171 e do gate da `REL-FIX-109`; quatro mutantes reproduzidos e teste esboçado em cópia `git archive` de `0926b9f` |
| 2026-12-15 | `@po` (Pax): validação GO 9/10, Draft → Ready; citações de `transform-laudo-data.ts` corrigidas; sonda QCOL na lista fechada de mutantes; "Forma final do teste" com comentário do caso 4; pergunta ao dono (B-178); regra de parada do gate; linhas B-171 e B-178 propostas |
| 2026-12-15 | `@dev` (Dex), registrado pelo `@qa` a pedido do orquestrador: teste novo `web/tests/unit/lab-evolucao-valor-sem-unidade-bordas.test.ts` igual à "Forma final" (`35be13f`); gate local, mutantes Q1, Q2, Q3, Q11 e QCOL e File List real no Dev Agent Record; Ready → InReview (`a1a3371`) |
| 2026-12-15 | `@qa` (Quinn): gate PASS, iteração 0; teste igual byte a byte à "Forma final", 5 mutantes da lista fechada reproduzidos e mortos, 2736 → 2740 com piso OK, `lint`, `typecheck` e `check:migrations` verdes; achado low OBS-RF112-01; condições COND-RF112-01 (B-171 e B-178 no plano no mesmo PR) e COND-RF112-02 (resposta do dono antes do merge); QA Results e gate `docs/qa/gates/REL-FIX-112-tabela-evolutiva-quatro-casos-sem-teste-so-teste.yml` |
| 2026-12-15 | Orquestrador: Status: InReview → Done. PR #186 mesclado (`09dc1a6`); CI do PR run `49595093306` (cabeça `ef81ffc`), tentativa 1: 11 jobs success e 1 skipped, 2755 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores, sem repetição; CI do `main`, run `49597180936` (`09dc1a6`), tentativa 1, 11 jobs success e 1 skipped, 2755 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, "E2E Smoke" 3 passed nos três navegadores, sem repetição; **deployment de Production não ocorreu**: o status `Vercel` do commit ficou `failure` com a mensagem "Deployment rate limited — retry in 24 hours." (limite de deployments da Vercel); a produção segue no deployment `8574180264` (`ddc6099`), e este PR só muda teste e documento. Total do CI do PR = base do `main` (2751) + 4. O dono não respondeu à pergunta da B-178 nem à pergunta 2 da B-54 antes do merge (COND-RF112-02 não acionada). Sobra na linha B-178 do plano |

## QA Results

**Gate: PASS** (Quinn, `@qa`, 2026-12-15, iteração 0). Arquivo: `docs/qa/gates/REL-FIX-112-tabela-evolutiva-quatro-casos-sem-teste-so-teste.yml` (com `closure_proposals`: linha B-171 substituta e linha nova B-178).

Conferido por execução própria na cabeça `a1a3371` (base `0926b9f`), em cópias `git archive` fora da árvore (`qa-b171/` do scratchpad, `web/node_modules` por link só nas cópias, Node v22.23.5), seguindo a regra de parada do `@po`. `[AUTO-DECISION]` A regra pede o gate "no worktree" → rodado em cópia de `a1a3371` (motivo: regra comum do orquestrador; árvore igual à do worktree, `git status --porcelain` 0 linha).

| Verificação | Medido |
|---|---|
| Diff contra a base | `git diff --name-status 0926b9f HEAD`: 2 `A` (esta story, 459 inserções; o teste novo, 145), 0 deleção; `web/src`, `web/tests/unit/support`, `lab-evolucao-valor-sem-unidade.test.ts`, `supabase`, `.github`, `.aiox-core`, plano e STATUS: 0 linha; com o gate, 3 arquivos |
| Arquivo novo | SHA-256 `13daa5b06fa462a1eed11618d99e02e3f7ad3ccc02ea6c97d136bd4eeb875d08`; `cmp` sem diferença com o bloco da "Forma final" (`:222-366` aqui; `:215-359` em `7c4efea`) e com a cópia do `@po`; 145 linhas; sem `.only`, `.skip`, `.todo` |
| Mutantes (script próprio, um de cada vez; existente 12 / novo 4) | base 12/0 e 4/0; Q1 12/0, 3/1 (B-171 (1)); Q2 12/0, 3/1 (B-171 (2)); Q3 12/0, 3/1 (B-171 (3)); Q11 12/0, 3/1 (B-171 (4)); QCOL 12/0, 3/1 (B-171 (4)). Todos mortos, igual às tabelas do `@po` e do `@dev`; componente restaurado (`cmp` igual ao do worktree) |
| AC8 | `lint` 0, `typecheck` 0, `check:migrations` 0 ("Migration integrity PASS: 46 active file(s)"); `npm test` cabeça 2740/2740/0 fail, base `0926b9f` 2736/2736/0 fail, "Piso de cobertura: OK." nos dois (base + 4) |
| Invisíveis e PII | 0 (Cf, Zs fora de U+0020, CR) na story, no teste e no gate; sem PII (dados sintéticos) |

Achado low, sem iteração: OBS-RF112-01 (o Dev Agent Record cita as linhas `215 a 359` da story, que valem para `7c4efea`; aqui o bloco está em `:222-366`; conteúdo igual). Condições: COND-RF112-01 (linhas B-171 e B-178 no plano no mesmo PR; CI com base do `main` + 4) e COND-RF112-02 (resposta do dono à pergunta 2 da B-54 ou à B-178 antes do merge: não mesclar, volta ao `@po`).

**Não conferido pelo `@qa`:** mutantes fora da lista fechada e a sonda P1; navegador, leitor de tela e contraste (B-169, B-172); E2E; CI e Node do CI; `lint`, `typecheck` e `check:migrations` na base; suíte sobre `main` mais novo que `0926b9f`; laudos reais; CodeRabbit.
