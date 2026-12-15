# REL-FIX-112 — Tabela evolutiva da ficha do paciente: quatro casos da marca "sem unidade" sem teste depois da REL-FIX-109 (só teste)

**Status:** Draft (2026-12-15, `@sm`)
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
| `unit` de cada valor | `web/src/lib/lab/transform-laudo-data.ts:335-362` | vem de `unidades[key]` mesmo quando o exame não tem valor (`:353-355`); a linha só existe se algum exame tem valor (`:364-366`); categorias na ordem de `CATEGORY_ORDER` (`reference-values.ts:98-104`) e linhas na ordem de `ALL_LAB_KEYS` (`transform-laudo-data.ts:285-293`: `ureia` antes de `creatinina`) |
| Zero | `transform-laudo-data.ts:255-256` e `:410-414` | `finiteLabNumber(0)` devolve `0` (não `null`); `formatLabValue(0)` devolve `0` |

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
4. **AC4 (caso 4: unidade registrada só num exame sem valor).** Mesmo arquivo: primeiro laudo sem creatinina e com `unidades: { creatinina: 'mg/dL' }`; segundo com creatinina `1,8` sem unidade; células `['Creatinina', 'mg/dL', '—', '—', '1,8 sem unidade registrada neste exame']`; legenda uma vez.
5. **AC5 (mutantes).** Cada um dos quatro mutantes da tabela acima, **sozinho**, em cópia `git archive` fora da árvore, derruba o teste do seu caso (e só ele) e o componente de hoje passa nos quatro; o `@dev` e o `@qa` repetem e registram `falhou/total`.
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

## Tarefas (ordem TDD)

- [ ] `@dev`: ler `.claude/CLAUDE.md`, `web/AGENTS.md` e esta story; conferir a base (`npm test`, contagem).
- [ ] Escrever `web/tests/unit/lab-evolucao-valor-sem-unidade-bordas.test.ts` (AC1 a AC4). Não há vermelho contra o componente de hoje: ele já faz certo; o vermelho é o mutante (AC5).
- [ ] Mutantes Q1, Q2, Q3 e Q11, cada um sozinho em cópia `git archive`; registrar `falhou/total`.
- [ ] Rodar o gate da raiz (AC8); conferir `git diff --stat`: teste novo e a story.
- [ ] Marcar as caixas, File List real, Dev Agent Record e Change Log.

## Teste (proposta do `@sm`)

O `@sm` escreveu e rodou o teste abaixo **só em cópia** para provar que a story é executável; ele **não** está no worktree desta story (o `@dev` o escreve, podendo usar este esboço). Decisão: **arquivo novo** em vez de acrescentar ao existente, para o `git diff` mostrar zero linha removida ou editada em `lab-evolucao-valor-sem-unidade.test.ts` (AC6); o custo é repetir os pequenos helpers (`laudo`, `celulas`, `ocorrencias`), porque os do arquivo existente não são exportados e editá-lo para exportar seria mexer em teste existente.

Forma (o esboço medido tem 4 testes, 136 linhas): helper `laudo({ id, data, bioquimica, serieVermelha, unidades })` sobre `laudoSintetico(id, SEM_EXTRACAO_LOCAL)` (`web/tests/unit/support/laudo-items-nao-lista.ts:116-129`) com `resultado_ia` trocado; helper `celulas(html, parametro)` que acha a `<tr>` pelo `>Parametro</td>` e devolve o texto dos `<td>`; esperados literais escritos à mão (o componente não é oráculo).

## Riscos

| Risco | Mitigação |
|---|---|
| Teste do caso 4 fixa um comportamento que o dono pode não ter pensado: a coluna "Unidade" conta a unidade de um exame **sem número** (`LabEvolutionTable.tsx:283-287` não filtra por valor) | É o comportamento de hoje, descrito na `REL-FIX-109` ("Não conferido") e dado como certo pelo gate do `@qa`; esta story **não muda** esse comportamento. Se o dono quiser que unidade de exame sem número não valha, é mudança de comportamento: story própria, não esta |
| Teste frágil ao texto da marca ou da legenda | Os literais são os mesmos do teste existente (`LEGENDA`, ` sem unidade registrada neste exame`); mudar o texto exige editar os dois arquivos, e é o que se quer |
| Dados de um caso sem sentido clínico (hemoglobina em `mg/dL`) | Declarado no cabeçalho do teste e no AC7: o critério do componente só olha se a unidade existe |

## Fora de escopo

- Qualquer mudança em `web/src/**` (o componente já faz certo nos quatro casos).
- Navegador e leitor de tela reais, contraste: B-169 e B-172.
- Editar, mover ou "arrumar" os 12 testes de `lab-evolucao-valor-sem-unidade.test.ts`.
- Decidir o que "deveria" valer (ex.: unidade de exame sem número); isso é do dono.
- Dados reais ou de produção; nada em produção.

## Perguntas ao dono

Nenhuma. O caso 4 (ver "Riscos") é o comportamento de hoje, fixado por teste sem mudá-lo; só vira pergunta se o dono quiser outro comportamento.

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

## Critério de pronto

`lint`, `typecheck` e `test` verdes na raiz; `npm test` = base do `main` no momento + 4 (na base `0926b9f`: 2736 + 4 = 2740, medido em cópia) com "Piso de cobertura: OK."; `check:migrations` PASS; os quatro mutantes mortos e o componente de hoje passa; nenhum teste existente afrouxado; `git diff` só com o teste novo e a story.

## Texto proposto para o plano

O `@sm` não edita o plano. A linha abaixo é **uma linha física, 6 colunas, 7 barras** (conferida por script), para o orquestrador colar no lugar da B-171 (`docs/plano-conclusao-2026-12.md:220`) quando o PR existir; `{PR}`, `{merge}` e `{CI}` são preenchidos por quem abre o PR. O texto anterior da coluna "Tarefa" fica dentro dela, sem perda.

```
| B-171 | **Implementada pela REL-FIX-112 (PR {PR}, merge {merge}, CI {CI}).** Medido pelo `@sm` em cópia `git archive` de `0926b9f` com o teste novo `web/tests/unit/lab-evolucao-valor-sem-unidade-bordas.test.ts` (4 testes, só teste, `web/src` sem diff): cada um dos quatro mutantes morre exatamente no teste do seu caso (4 de 4) e o componente de hoje passa; os 12 testes de `lab-evolucao-valor-sem-unidade.test.ts` seguem 12 de 12 verdes contra os quatro mutantes, sem edição; `npm test` 2740 = 2736 + 4 com "Piso de cobertura: OK." (no CI vale a base do `main` no momento + 4). Texto anterior da linha: Tabela evolutiva da ficha do paciente depois da `REL-FIX-109` (B-54), só teste, achado low TEST-RF109-01 do gate do `@qa` (`docs/qa/gates/REL-FIX-109-tabela-evolutiva-valor-sem-unidade-marcado-na-propria-celula.yml`), medido em cópia `git archive` de `20be5da`: quatro mutantes de `web/src/components/lab/LabEvolutionTable.tsx` mudam o que a tela mostra e passam em `web/tests/unit/lab-evolucao-valor-sem-unidade.test.ts` (0 de 12 cada); só a comparação de HTML do `@qa` os pega. (1) A legenda olha só a primeira categoria (`groups.slice(0, 1)`) ou (2) só a primeira linha de cada categoria (`rows.slice(0, 1)`): com o valor sem unidade fora delas, a célula tem a marca e a legenda some. (3) Valor zero sem unidade deixa de ser marcado (`Boolean(value.value)` no lugar de `value.value !== null`). (4) Unidade registrada só num exame sem valor (célula "—") deixa de contar (`outro.unit && outro.value !== null`): a coluna continua mostrando a unidade e o valor sem unidade fica sem marca. O componente de hoje faz certo nos quatro (medido). Acrescentar amostras sintéticas desses casos, sem editar as existentes. Baixa prioridade | `@sm` `@po` `@dev` `@qa` | B-54 (`REL-FIX-109` mesclada) | 0,05 d (palpite, não medido) | os quatro mutantes morrem e o componente de hoje passa; nenhum teste existente afrouxado; `lint`, `typecheck` e `test` verdes |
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

## Change Log

| Data | Mudança |
|---|---|
| 2026-12-15 | Draft do `@sm` (River), a partir da linha B-171 e do gate da `REL-FIX-109`; quatro mutantes reproduzidos e teste esboçado em cópia `git archive` de `0926b9f` |
