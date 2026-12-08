# REL-FIX-051 — Exportação do laboratório: com mais de 200 laudos, o 404 "nada no período" avisa que a busca leu só os 200 mais recentes

**Status:** Done (2026-12-08; mesclada pelo PR #114, merge `0d697c7`; gate do `@qa` PASS; CI do PR: run `47996016429` (`pull_request`, cabeça `9e4de03`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2094 testes, `src/lib/**` 94.95%, 94.40% e 95.05% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.64% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 193 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** correção de mensagem de API e de teste (SDC) · **Data:** 2026-12-08
**Origem:** item **B-49** de `docs/plano-conclusao-2026-12.md:109` (origem: D4 da `LAB-FIX-010`, `docs/stories/LAB-FIX-010.exportacao-404-sem-resultado-nomeia-as-duas-causas-e-teste-do-descarte-com-cota-degradada.md`, "Fora de escopo" e "Linha nova B-49"; gate `docs/qa/gates/LAB-FIX-010-exportacao-404-sem-resultado-nomeia-as-duas-causas-e-teste-do-descarte-com-cota-degradada.yml:48`).
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** 0,25 d (a do plano, como se pede: a linha B-49 dizia "a estimar"; vale para a opção B recomendada; a opção A custa mais, ver "Desenho" e a linha B-106 proposta). Sem banco, sem migration, sem E2E, sem mudança de tela.
**Dependência:** `LAB-FIX-010` e `LAB-FIX-003` (ambas Done, no `main`). Árvore do levantamento: `main` em `1b88d06`.

## Problema

### Em linguagem simples

A exportação do laboratório (CSV ou Excel de um paciente) lê, por segurança de tamanho, **só os 200 laudos mais recentes** do paciente (ordenados pela data em que o laudo foi enviado ao sistema). Só depois de ler esses 200 é que ela aplica o período pedido (de/até), olhando a data de coleta que está dentro de cada laudo.

Se o paciente tem mais de 200 laudos concluídos e o período pedido cai só em laudos **mais antigos** que esses 200, a rota nem chega a olhá-los e responde "Nenhum resultado encontrado para este pet no período.". Essa frase afirma que **não há** exame no período, mas o que houve foi que **a busca não chegou lá**. Quem lê conclui que o paciente não tem exame naquele período, o que pode ser falso.

Quem é atingido: só quem monta o endereço da exportação com período (`from` e `to`). A tela do sistema **não** envia período (conferido: `web/src/lib/lab/export-download.ts:53-55` monta só `petId` e `format`), e quando a exportação dá 404 a tela mostra um texto fixo próprio (`export-download.ts:26`), sem ler o texto da API. Ou seja, o texto da API só chega a uma pessoa que abre o endereço à mão ou a um programa que chame a rota. Não é erro de conta clínica: nenhum valor sai errado; o que sai errado é a frase "não há nada no período".

### No código (conferido em `1b88d06`)

| O quê | Onde | Fato |
|---|---|---|
| Consulta | `web/src/app/api/lab/export/route.ts:118-127` | `laudos_pdf`, filtros `pet_id`, `clinic_id`, `status = concluido`, `.order('created_at', { ascending: false })`, `.limit(EXPORT_LAUDO_LIMIT)` com `EXPORT_LAUDO_LIMIT = 200` (`web/src/lib/lab/export-selection.ts:9`); `count: 'exact'` no `select` (`:122`). **Nenhum filtro de período na consulta** |
| Contagem total | `:120` (`count: totalLaudos`) e `:134` (`limitNotice = exportTruncationNotice(totalLaudos ?? null, EXPORT_LAUDO_LIMIT)`) | `totalLaudos` é o total de laudos concluídos do paciente na clínica, não só os 200 lidos |
| Filtro de período | `:151-153` | `collectionDate = isCivilDate(result.data_coleta) ? result.data_coleta : null`; sem data válida ou fora de `from`/`to`, o laudo é pulado (`continue`). Roda **no laço**, depois do corte em 200 |
| 404 | `:205-210` | `items.length === 0` → `{ error: exportSkippedEmptyMessage(skippedLaudos, readableLaudos) ?? exportNothingFoundMessage(Boolean(fromDate \|\| toDate)) }`, status 404. **Nada nesse trecho olha `totalLaudos` nem `limitNotice`** |
| Aviso de truncamento | `:134` (montado), `:214` (`truncationNotice`, só se `items.length > 0`), `:219` (`X-Export-Truncated`) | Só existe no **200**: a rota devolve 404 antes de chegar a `:214` |
| Textos de 404 hoje | `web/src/lib/lab/export-selection.ts:72-83` (`exportSkippedEmptyMessage`) e `:90-93` (`exportNothingFoundMessage`) | Cinco literais; nenhum fala do limite de 200 (tabela abaixo) |
| Data de coleta | `laudos_pdf.resultado_ia` (`jsonb`; `supabase/migrations/20260531000000_full_schema_setup.sql:142-153`) | Não há coluna `data_coleta` em `laudos_pdf` (conferido nas migrations de `laudos_pdf`). Existe `exam_result_items.data_coleta date` (`supabase/migrations/20260823000200_exam_result_items.sql:81`), mas a rota **escolhe não depender dela** (`route.ts:39-41`) e não conferi se está populada no banco real |
| Quem chama a rota | `web/src/lib/lab/export-download.ts:53-55` (tela, sem período); `web/tests/e2e/local-extraction-auth.spec.ts:139,156` (simula 404 com corpo-sentinela; a tela mostra o texto fixo) e `web/tests/e2e/api-security.spec.ts` (não cita o texto do 404) | Nenhum outro código de `web/src` monta `from`/`to` |

Textos do 404 hoje (todos `404`, corpo `{ error }`, por `privateApiJson`, sem `ok` nem `code`):

| Id | Quando | Literal de hoje |
|---|---|---|
| M-GEN-P | sem descarte, com período | `Nenhum resultado encontrado para este pet no período.` |
| M-GEN | sem descarte, sem período | `Nenhum resultado encontrado para este pet.` |
| M-MIX-1 / M-MIX-N | descarte e algum legível | `Nenhum resultado foi encontrado para exportar. Além disso, 1 laudo concluído deste paciente não pôde ser lido pelo sistema e ficou fora desta busca. Confira esse laudo na ficha do paciente.` (plural na mesma função, `export-selection.ts:72-83`) |
| M-SKIP-1 / M-SKIP-N | só descartados | `Nenhum resultado pôde ser exportado: 1 laudo concluído deste paciente não pôde ser lido pelo sistema. Confira esse laudo na ficha do paciente.` (plural na mesma função) |

### Reprodução por execução (no dublê de teste, nada contra banco)

Executada em **cópia fora da árvore** (`git archive HEAD` de `main` `1b88d06` em `/tmp/claude-0/s/933048846366/scratchpad/sm-b49/copy`; `web/node_modules` por ligação simbólica; `web/` da árvore de trabalho intacto), com o dublê e o harness reais (`web/tests/unit/support/route-test-harness.ts`, `fake-supabase.ts`), chamando `GET` da rota real. Saída bruta em `/tmp/claude-0/s/933048846366/scratchpad/sm-b49/probe-output.txt`. Os laudos recentes têm `data_coleta` em 2026-06-15; o laudo antigo tem `data_coleta = 2024-03-10` e `created_at = 2024-03-10` e fica **por último na tabela**.

| Caso | Laudos | Período pedido | Resultado de hoje |
|---|---|---|---|
| A | 201 (o antigo é o 201º) | `from=2024-01-01&to=2024-12-31` | **404**, corpo `{"error":"Nenhum resultado encontrado para este pet no período."}`; sem `X-Export-Truncated`; sem log |
| B | 200 (o antigo é o 200º) | o mesmo | **200**, CSV com 1 linha: `2024-03-10,Bioquímica Renal,Creatinina,"2,1",mg/dL,...`; sem cabeçalho de truncamento |
| C | 201 | nenhum | **200**, `X-Export-Truncated: total=201; limit=200`, arquivo com os 200 laudos lidos (o 201º fica fora) e o aviso de truncamento dentro do arquivo |
| D | 201 | `from=2026-01-01&to=2026-12-31` (só recentes) | **200**, `X-Export-Truncated: total=201; limit=200` |

Leitura: o aviso de truncamento de hoje **sai só quando sobra algum item** (200): casos C e D. No caso A, o 201º laudo, que é justamente o do período pedido, não é lido e a resposta é o 404 sem aviso de limite. Isso reproduz o dublê descrito na B-49. **Limites da reprodução** (declarados): (1) o dublê **não ordena** (`fake-supabase.ts:92-94` só filtra por `eq`/`in` e corta com `slice(0, limit)`); "o antigo na posição 201" vale porque o teste põe o laudo antigo por último na lista, e que a rota pede `order created_at desc` e `limit 200` é provado à parte pela asserção de `modifiers` (`web/tests/unit/api-handlers-lab.test.ts:334-344`); (2) o dublê **não aplica** `count` real: o número vem de `tableCounts` ou do total de linhas; (3) **não reproduzido contra banco real**; (4) não sei se existe pet com mais de 200 laudos concluídos em produção (não consultado; o runbook de contagens é do dono).

### Dá para filtrar o período na consulta, sem migration?

**Em tese, sim; com custo e risco que a opção A abaixo detalha.**

- Em PostgREST, `resultado_ia->>data_coleta` é caminho JSON que devolve texto, e `supabase-js` aceita esse caminho como nome de coluna em filtros (`.gte('resultado_ia->>data_coleta', from)`); os tipos do `postgrest-js` instalado (2.105.4) reconhecem `->>` (`web/node_modules/@supabase/postgrest-js/src/PostgrestFilterBuilder.ts:32`). **Não testado contra servidor**, e não há uso de caminho JSON em filtro em `web/src` hoje (`grep` vazio).
- A comparação é **de texto**, não de data. Para data válida `AAAA-MM-DD` (largura fixa) ordem de texto = ordem cronológica, então `>= from` e `<= to` acertam. Valor com **outro formato** (por exemplo `2024-1-5`) pode passar do filtro de texto e é derrubado depois pelo `isCivilDate` do laço (`route.ts:151`); por isso o filtro em SQL só poderia ser um **pré-filtro** (nunca dispensar o laço). Para data válida o pré-filtro não deixa passar nada que o laço aceitaria (não perde laudo bom); para valor inválido o laço continua decidindo. A ordenação de texto depende da collation do banco; entre datas válidas de largura fixa não muda o resultado, mas **não verifiquei a collation do projeto**.
- **Migration:** nenhuma é necessária para funcionar. Índice em expressão (`(resultado_ia->>'data_coleta')`) só otimizaria; hoje a consulta já filtra por `clinic_id` e `pet_id` e há `idx_laudos_pdf_clinic_pet (clinic_id, pet_id)` (`supabase/migrations/20260718100000_tenancy_expand.sql:281`), então o conjunto lido por pet é pequeno. **Não proponho índice nem coluna nesta story.** Se o `@po` quiser coluna `data_coleta` gerada ou índice, é **item separado com migration**, fora desta story (invariante 1).
- **Risco 1 (o maior): quebra a regra da `LAB-FIX-003` D2.** Hoje o laudo concluído **ilegível** é contado e avisado **independente do período** (`route.ts:137-149`; teste `api-handlers-lab.test.ts:466-477`, "laudo ilegível conta mesmo fora do período"). Um filtro de período na consulta faz o banco **descartar** o laudo ilegível sem `data_coleta` legível, e ele deixaria de ser contado. Corrigir isso exige uma segunda consulta (uma sem período só para contar ilegíveis) ou reabrir a D2: decisão do `@po`, não do `@dev`.
- **Risco 2:** o `count` e o aviso de truncamento passariam a falar do total **dentro do período** (diferente de hoje, que fala do total do paciente). Ajuste de texto e de teste.
- **Risco 3:** o dublê (`fake-supabase.ts`) não tem `gte`/`lte`: chamar um método inexistente lança `fake supabase: ... não implementado` (`failClosed`, `:60-68`). Seria preciso estender o dublê em `web/tests/unit/support/`.
- **Risco 4:** só se confirma de verdade com banco real (versão do PostgREST, collation); não posso rodar, e o gate de produção precisa do dono.

## Valor

Quem monta a URL com período (e qualquer programa que a use) deixa de receber uma afirmação falsa ("não há resultado no período") quando, na verdade, a busca não olhou os laudos mais antigos. O aviso diz o número real e o que ficou sem ler, sem inventar remédio que a rota não tem.

## Comportamento esperado (opção B; decidida pelo `@po` em D1, literais de D2)

Quando o 404 por "nada exportado" ocorre e o paciente tem **mais de 200** laudos concluídos (`totalLaudos > 200`), a mensagem do 404 ganha, **depois** do texto de hoje e separada por um espaço, **uma frase de aviso do limite**. O texto de hoje não muda; a frase só se **soma**. O 200, os cabeçalhos, a consulta e os arquivos não mudam.

Quatro literais novos (a frase depende de período pedido ou não, e de restar 1 ou mais laudos fora; `N` = total, `R` = N - 200):

| Id | Quando | Literal |
|---|---|---|
| T-P-1 | período pedido, `R = 1` | `Atenção: este paciente tem 201 laudos concluídos e a busca leu só os 200 mais recentes (pela data de envio). O laudo mais antigo não foi lido e pode ter resultados no período pedido.` |
| T-P-N | período pedido, `R > 1` | `Atenção: este paciente tem 250 laudos concluídos e a busca leu só os 200 mais recentes (pela data de envio). Os 50 laudos mais antigos não foram lidos e podem ter resultados no período pedido.` |
| T-S-1 | sem período, `R = 1` | `Atenção: este paciente tem 201 laudos concluídos e a busca leu só os 200 mais recentes (pela data de envio). O laudo mais antigo não foi lido e pode ter resultados.` |
| T-S-N | sem período, `R > 1` | `Atenção: este paciente tem 250 laudos concluídos e a busca leu só os 200 mais recentes (pela data de envio). Os 50 laudos mais antigos não foram lidos e podem ter resultados.` |

(Os números 201, 250 e 50 acima são os do teste; o código usa `N`, `R` e `limit` reais.) Exemplo completo do caso A: `Nenhum resultado encontrado para este pet no período. Atenção: este paciente tem 201 laudos concluídos e a busca leu só os 200 mais recentes (pela data de envio). O laudo mais antigo não foi lido e pode ter resultados no período pedido.`

Não há texto novo em tela (a tela não lê o corpo do 404). Português simples, sem número de coluna ou sigla; "pela data de envio" explica a ordem real (`created_at`), que **não** é a data de coleta do exame.

## Desenho

### Opções e recomendação

| Opção | O que faz | Custo | Risco | Resolve o caso A? |
|---|---|---|---|---|
| **A. Filtrar o período na consulta** (`->>`) | Pré-filtro em SQL + laço como filtro final | ~0,5 a 0,75 d; estender o dublê; segunda consulta para manter a D2 da `LAB-FIX-003`; confirmar `->>` e collation em banco real | Alto: mexe na regra D2 e no sentido do `count`; não verificável sem banco | **Sim** (devolve os dados) |
| **B. Avisar no 404 que a busca leu só os 200 mais recentes** (recomendada) | Soma uma frase ao 404 quando `totalLaudos > 200` | 0,25 d; uma função pura em `src/lib`; nenhum teste existente editado | Baixo: só o corpo de 404 muda | **Não devolve** os laudos antigos, mas tira a afirmação falsa e diz o que ficou de fora |
| **C. Aceitar e documentar** | Nenhuma mudança de código | ~0 | O 404 continua dizendo "no período" quando não leu; a frase fica falsa | Não |

`[AUTO-DECISION]` Recomendar B → o defeito é de **mensagem** (afirmação falsa), o alcance é só quem monta a URL, e A mexe numa regra já decidida (D2 da `LAB-FIX-003`) sem como ser verificada fora de banco real (motivo: menor risco, mantém o escopo de 0,25 d da linha). A fica registrada como B-106 (proposta abaixo), para o `@po` decidir se vale a pena.

### O que muda, onde

1. `web/src/lib/lab/export-selection.ts`: **uma função pura nova** (nome proposto `exportTruncatedSearchNotice(totalLaudos: number | null, limit: number, periodRequested: boolean): string | null`), irmã de `exportTruncationNotice` (`export-selection.ts:29`): devolve `null` quando `totalLaudos` é `null` ou `<= limit`; senão, uma das quatro frases acima, com `limit`, `totalLaudos` e `totalLaudos - limit` (singular quando a diferença é 1). **Sem consulta, sem `?.` nem `??` novos.**
2. `web/src/app/api/lab/export/route.ts:205-210`: o corpo do 404 passa a juntar, nessa ordem, o texto de hoje e o aviso novo, no mesmo padrão já usado em `:214` (`[a, b].filter(Boolean).join(' ')`). **Nenhuma função nova e nenhum `?.`/`??` novo na rota** (a rota passa `totalLaudos` direto, que já é `number | null`).
3. Testes: unidade da função nova (`web/tests/unit/lab-export-selection.test.ts`) e de rota com mais de 200 laudos (`web/tests/unit/api-handlers-lab.test.ts`). O dublê **já** suporta o caso: `tableCounts` para o total e `slice(0, limit)` para o corte; **não precisa estender o dublê** na opção B.

Forma do teste de rota com mais de 200 laudos (sem rodar contra banco): `laudos_pdf` com 200 laudos recentes (fora do período) **mais** um antigo dentro do período por último na lista, que o dublê corta no `slice(0, 200)`; `tableCounts: { laudos_pdf: 201 }` (ou o total de linhas, que já é 201). Além do corpo e do status, o teste lê `ctx.user.fromCalls('laudos_pdf')` e afirma `order created_at desc` e `limit 200` nos `modifiers` (porque o dublê não ordena; é isso que sustenta "o antigo é o 201º"). Controle: com 200 laudos e o antigo por último, o período devolve 200 (caso B). Para o plural, 200 linhas e `tableCounts: { laudos_pdf: 250 }`.

### Efeito no piso de cobertura `src/app/api/**`

Piso de hoje: `web/tests/coverage-floor.json` 91 / 84 / 94 (linhas / branches / funções). Medido na última referência do plano (CI do PR #72, `LAB-FIX-010`): 91,86 / 86,25 / 95,12; e depois da `REL-FIX-014`: 91,85 / 85,93 / 95,12 (histórico do mesmo arquivo). A mudança na rota **não cria função nem ramo novo** (junta duas strings pelo mesmo `.filter(Boolean).join(' ')` já usado); portanto o piso de `src/app/api/**` **não deve se mexer** e a folga de funções (pequena) **não é consumida**. A função nova fica em `src/lib/**` (piso 93 / 92 / 92, medido 94,04 / 93,21 / 93,96), coberta por teste de unidade em todos os ramos (`null`, no limite, acima, singular, plural, com e sem período). O `@dev` confirma pelo `npm test` (que já aplica o piso, `web/scripts/run-unit-tests.mjs`) e **não edita** `coverage-floor.json`.

### Limites da proposta (declarados)

- Não devolve os laudos antigos; só diz a verdade sobre o que a busca leu. Quem precisa do período antigo de um paciente com mais de 200 laudos continua sem caminho (não há paginação nem outro parâmetro). Isso é a opção A (B-106).
- `totalLaudos` conta **todos** os laudos concluídos do paciente na clínica, inclusive ilegíveis; o texto diz "laudos concluídos", que é o que a contagem é.
- "Mais recentes" é pela **data de envio** (`created_at`), não pela data de coleta (que está no JSON); o texto diz isso entre parênteses.
- Não toca o 200: o aviso de arquivo parcial que já existe fica como está. (Observação, sem ação: com período pedido, o aviso do 200 diz "os 200 laudos mais recentes de N" sem falar do período; está certo, e a B-78 continua independente, pois nenhum cabeçalho muda.)

## Critérios de Aceitação

Todos testáveis por unidade; sem navegador nem banco. Os literais abaixo devem sair **letra a letra** (incluindo acentos, parênteses e pontos finais).

1. **AC1 — função nova, nulos e limite.** `exportTruncatedSearchNotice(null, 200, true)`, `(null, 200, false)`, `(200, 200, true)`, `(200, 200, false)`, `(0, 200, true)` e `(150, 200, false)` devolvem `null`. `(201, 200, true)` devolve o literal T-P-1; `(201, 200, false)`, T-S-1.
2. **AC2 — função nova, plural e parâmetro.** `(250, 200, true)` devolve T-P-N e `(250, 200, false)`, T-S-N, com 250 e 50. O limite vem do parâmetro: `(7, 5, true)` devolve exatamente `Atenção: este paciente tem 7 laudos concluídos e a busca leu só os 5 mais recentes (pela data de envio). Os 2 laudos mais antigos não foram lidos e podem ter resultados no período pedido.` e `(6, 5, false)` devolve exatamente `Atenção: este paciente tem 6 laudos concluídos e a busca leu só os 5 mais recentes (pela data de envio). O laudo mais antigo não foi lido e pode ter resultados.` (literal inteiro no teste, não só o número).
3. **AC3 — rota, caso A (o de hoje).** Com `laudos_pdf` de 201 laudos concluídos (200 recentes fora do período e o antigo, dentro do período, por último) e `from=2024-01-01&to=2024-12-31`, `GET` devolve **404** com corpo exatamente `{ error: 'Nenhum resultado encontrado para este pet no período. ' + T-P-1 }` (sem `ok`, sem `code`), **sem** `X-Export-Truncated` e **sem** `X-Export-Skipped` (404 não é arquivo), `logs` vazio.
4. **AC4 — rota, plural com período.** Com 200 laudos recentes fora do período e `tableCounts: { laudos_pdf: 250 }`, o mesmo pedido devolve 404 com `'Nenhum resultado encontrado para este pet no período. ' + T-P-N`.
5. **AC5 — rota, sem período.** Com `laudos_pdf` de 200 laudos legíveis **sem valor extraível** (o `noValueLaudo()` existente) e `tableCounts: { laudos_pdf: 250 }`, o pedido **sem** `from`/`to` devolve 404 com `'Nenhum resultado encontrado para este pet. ' + T-S-N`. Com `from=` e `to=` vazios devolve o **mesmo** corpo (período vazio não conta, mesma regra de `LAB-FIX-010` AC4).
6. **AC6 — rota, junto do descarte.** Com 1 laudo ilegível (`malformedLaudo()`) e 1 legível fora do período, e `tableCounts: { laudos_pdf: 250 }`, o 404 é o texto M-MIX-1 de hoje, **depois** um espaço e T-P-N (primeiro o texto de hoje, depois o limite). Com só ilegíveis (`[malformedLaudo()]`) e `tableCounts: { laudos_pdf: 250 }`: com `from=2024-01-01&to=2024-12-31`, M-SKIP-1 + espaço + T-P-N; **sem** período, M-SKIP-1 + espaço + T-S-N (os dois casos no teste; ajuste do `@po`). O log continua uma linha `[Export] skipped_laudos` com `{ count, code }` e nada mais (`skippedLog(1)`), com `assertLogsClean(EXPORT_PII)`.
7. **AC7 — o limite exato não avisa.** Com exatamente 200 laudos (o antigo, dentro do período pedido, é o 200º): o pedido devolve **200** com o CSV do antigo (caso B), sem `X-Export-Truncated`. E com 200 laudos e período sem resultado, o 404 sai **sem** a frase nova (texto de hoje exato). Com 201, a frase sai (AC3). Isso fixa `>` em vez de `>=` na borda.
8. **AC8 — nenhum 200 muda.** Nenhum status, cabeçalho ou corpo de resposta 200 muda; os testes de sucesso e de 404 existentes continuam verdes **sem edição** (os de `LAB-FIX-003`, `LAB-FIX-010`, `LAB-FIX-012`, `ITER-006` com `lab-export-output.test.ts`). Todo 404 continua `{ error }` sem `ok`/`code`. **Mais um teste novo de controle (ajuste do `@po`):** com 201 laudos (200 recentes de 2026 e o antigo por último) e `from=2026-01-01&to=2026-12-31`, a resposta é **200**, `X-Export-Truncated: total=201; limit=200` e a última linha do CSV é exatamente o aviso de truncamento de hoje (`"AVISO: arquivo parcial. Exportados os 200 laudos mais recentes de 201; 1 laudos mais antigos ficaram fora deste arquivo."`, entre aspas por causa do `;`), sem `Atenção:` no arquivo (mata M11 sem depender só do teste da `LAB-FIX-003` AC6c).
9. **AC9 — consulta intacta.** A consulta de `laudos_pdf` continua exatamente `filters = [eq pet_id, eq clinic_id, eq status concluido]` e `modifiers = [select(..., { count: 'exact' }), order created_at desc, limit 200]` (o teste existente de `:334-344` continua verde sem edição, e o teste novo repete a leitura de `modifiers` para sustentar a ordem).
10. **AC10 — sem PII e sem log novo.** A frase nova carrega só números (total, limite, resto) e texto fixo; nenhum id, nome de arquivo, nome de pet ou valor clínico. Nenhum `console.*` novo. Sem descarte, nenhum log.
11. **AC11 — tela intacta.** `web/src/lib/lab/export-download.ts` e `ExportDownloadLinks.tsx` com **0 bytes** de diferença; o texto `empty` da tela não muda.
12. **AC12 — cobertura sem consumir folga.** A rota não ganha função nem ramo novo (a chamada passa `totalLaudos` direto, sem `?? null`, e o período é calculado uma vez, `const periodRequested = Boolean(fromDate || toDate)`, usado pelas duas funções do 404; ver D6); `web/tests/coverage-floor.json` com 0 bytes de diferença; `npm test` fica verde com o piso de `src/app/api/**` (91 / 84 / 94) e de `src/lib/**` (93 / 92 / 92). Se o `@dev` medir queda de `src/app/api/**` ou de funções, **para e avisa** o `@po` (não edita o piso).
13. **AC13 — gates e escopo.** `lint`, `typecheck`, `test` e `check:migrations` verdes. `git diff --stat` lista só os arquivos da "File List (prevista)"; `supabase/` com 0 bytes.
14. **AC14 — a regra fica na função, não na rota (ajuste do `@po`).** O diff de `web/src/app/api/lab/export/route.ts` limita-se ao import de `exportTruncatedSearchNotice` e ao bloco `if (items.length === 0)`. Nesse bloco não entra literal de texto, comparação com `EXPORT_LAUDO_LIMIT` ou `totalLaudos`, `if`, `? :`, `&&` nem `??` novos: só a constante do período, a mensagem de hoje e a junção `[mensagem, exportTruncatedSearchNotice(totalLaudos, EXPORT_LAUDO_LIMIT, periodRequested)].filter(Boolean).join(' ')`. O `@qa` confere lendo o diff, porque os mutantes Mf e Mf2 (abaixo) têm o mesmo comportamento e nenhum teste os mata.

## Mutantes e reescritas que `@dev` e `@qa` devem matar

| Id | Mutante ou reescrita | Quem mata |
|---|---|---|
| M1 | `totalLaudos >= limit` no lugar de `>` (avisa com exatamente 200) | AC1 `(200, 200, ...)`; AC7 |
| M2 | Usar o número de laudos **lidos** (`readableLaudos` ou `laudos.length`) no lugar de `totalLaudos` | AC3 e AC4 (a diferença entre 201 lidos 200 e total 201/250 aparece no texto) |
| M3 | Acrescentar a frase só no texto genérico (M-GEN-P) e esquecer M-MIX e M-SKIP | AC6 |
| M4 | Inverter o literal com e sem período (T-P e T-S trocados) | AC3 e AC5 |
| M5 | Trocar singular e plural (resto = 1 sai "Os 1 mais antigos") ou calcular o resto como `total` ou `total - 1` | AC1 (201), AC2 (250), AC3, AC4 |
| M6 | Fixar `200` na função em vez de usar o parâmetro `limit` | AC2 `(7, 5, true)` |
| M7 | Frase **antes** do texto de hoje, ou sem o espaço, ou com ponto final a menos ou a mais | AC3 e AC6 (corpo comparado inteiro) |
| M8 | `totalLaudos` nulo derruba a rota (acesso sem guarda) ou devolve `"null"` no texto | AC1 `(null, ...)` |
| M9 | Mexer na consulta (subir o `limit` para 1000, tirar a ordem ou o `count`) como "correção" | AC9 (`modifiers` exatos) |
| M10 | Acrescentar `X-Export-Truncated` ou `X-Export-Skipped` ao 404 | AC3 e AC6 (cabeçalhos ausentes) |
| M11 | Passar a frase para o 200 (por exemplo, dentro de `truncationNotice`) | AC8 (testes de 200 sem edição; `lab-export-output.test.ts` com hashes) |
| M12 | Período decidido por `fromDate || toDate` sem `Boolean(...)` (string vazia vira "período") | AC5 com `from=&to=` |
| M13 | Colocar o texto novo dentro de `exportSkippedEmptyMessage` e perder o caso sem descarte | AC3 e AC5 |
| M14 | Escrever PII ou id no corpo (nome do pet, `petId`) | AC10 (`assertLogsClean` e corpo comparado inteiro) |
| R1 | Reescrita: filtrar o período na consulta "de passagem" | AC9 e AC13 (consulta intacta; `supabase/` e dublê sem diferença) |
| Mb1 | Frase em todo 404 "nada exportado", sem olhar o limite (404 de outro motivo) | testes de 404 existentes (`LAB-FIX-003`, `LAB-FIX-010`, `:348-360`) e AC1, AC7 |
| Mb2 | Frase com `totalLaudos > 0` em vez de `> limit` | os mesmos de Mb1 |
| Mb3 | Frase somada ao 404 "Pet não encontrado." | teste existente de outra clínica (`:297`) |
| Me1 | Texto de hoje trocado pela frase (em vez de somado) | AC3 a AC6 |
| Me2 | Texto de hoje alterado na biblioteca | testes existentes de `LAB-FIX-010` e unidade de `exportNothingFoundMessage`; AC3, AC4, AC7 |
| Mf | Ramo na rota: `totalLaudos !== null && totalLaudos > EXPORT_LAUDO_LIMIT ? ... : null` em volta da chamada | **nenhum teste** (comportamento igual); AC14 por leitura do diff |
| Mf2 | Literal montado na rota, sem chamar a função | **nenhum teste**; AC14 por leitura do diff |

Nota do `@po` sobre M8: tirar a guarda de nulo é **equivalente** em execução (`null <= 200` é verdadeiro em JavaScript e a função devolve `null`); o `typecheck` recusa a versão sem a guarda (`TS18047`, executado), e a versão com `!` não muda comportamento. Aceito.

## Tarefas (ordem TDD)

- [x] 1. Vermelho: teste de unidade da função nova (AC1, AC2), com os quatro literais e as bordas `null`, 0, 150, 200, 201, 250 e o limite como parâmetro. Confirmar que falha por função inexistente.
- [x] 2. Verde: implementar `exportTruncatedSearchNotice` em `web/src/lib/lab/export-selection.ts` (pura, sem `?.`/`??` novos), com JSDoc curto dizendo que complementa o 404 e que "mais recentes" é pela data de envio.
- [x] 3. Vermelho: testes de rota (AC3 a AC7) em `web/tests/unit/api-handlers-lab.test.ts`, depois dos testes de `LAB-FIX-010`; reaproveitar `exportPet`, `laudoRow`, `noValueLaudo`, `malformedLaudo`, `skippedLog`, `MIXED_EMPTY_1`, `SKIPPED_EMPTY_1`, `EXPORT_PII` e as asserções de `modifiers`. Confirmar que AC3 a AC6 falham pelo motivo certo (corpo sem a frase) e AC7 e o caso B passam já hoje (controles).
- [x] 4. Verde: ligar a função no 404 de `route.ts:205-210` (juntar com `.filter(Boolean).join(' ')`, mesma forma de `:214`), com `const periodRequested = Boolean(fromDate || toDate)` uma vez e `totalLaudos` passado direto (D6, AC12, AC14).
- [x] 4b. Teste de controle do 200 com 201 laudos e período só recente (AC8, ajuste do `@po`); confirmar que já passa hoje.
- [x] 5. Rodar os testes existentes de exportação sem edição (AC8, AC9) e conferir `git diff --stat` (AC13).
- [x] 6. `lint`, `typecheck`, `test` (com o piso, AC12), `check:migrations`; registrar a saída do piso.
- [x] 7. Atualizar esta story (checkboxes, File List, Dev Agent Record); **não** editar o plano nem o `STATUS.md` (do orquestrador).

## Riscos

- **R1 — a frase é uma afirmação sobre dados que a rota não leu.** Diz "pode ter resultados", nunca "tem"; a frase não promete nada além do que o código sabe (`totalLaudos > 200`).
- **R2 — "mais recentes" confunde com data do exame.** Por isso o parêntese "(pela data de envio)". O `@po` decide a redação final (D2).
- **R3 — o aviso não entrega o dado.** Quem precisar do período antigo de um paciente com mais de 200 laudos continua sem caminho; a B-106 (opção A) é a que resolve, com os riscos do "Problema".
- **R4 — corpo de 404 mudou para quem lê o texto de forma literal.** Programa que compare o texto do 404 de forma exata quebraria. Conferi no repositório: nenhum teste E2E nem código de tela lê o texto do 404 (`local-extraction-auth.spec.ts:139` e `:156` simulam um 404 com corpo-sentinela e afirmam que a tela mostra o texto fixo; `api-security.spec.ts` não cita o texto). Integrações fora do repositório: não conferido.
- **R5 — piso de funções de `src/app/api/**` com folga pequena.** Mitigado por não criar função na rota (AC12).
- **R6 — a ordem do dublê.** O dublê não ordena; o teste só sustenta o caso por posição na lista mais a asserção dos `modifiers`. Se alguém trocar a ordem da consulta, AC9 pega.

## Fora de escopo

- Filtrar o período na consulta, segunda consulta, paginação, novo parâmetro de rota: opção A (B-106).
- Qualquer migration: coluna `data_coleta` gerada em `laudos_pdf`, índice em expressão, uso de `exam_result_items`. **Sem migration nesta story.**
- Mudar o 200, o aviso de arquivo parcial, os cabeçalhos `X-Export-*`, o nome `_parcial` ou os arquivos CSV/XLSX.
- A tela: enviar `from`/`to`, avisar na ficha que o arquivo é parcial (B-78 é item separado e não depende desta; ver "Limites da proposta").
- A regra do laudo ilegível (`LAB-FIX-003`), a ordem de `created_at` e o limite de 200.
- `web/tests/coverage-floor.json`, `docs/plano-conclusao-2026-12.md`, `docs/STATUS.md`, `.aiox-core/`.

## Não conferido (registro do `@sm`)

- **Banco real:** nada foi rodado contra banco. Não sei se existe pet com mais de 200 laudos concluídos em produção, nem a contagem real. Pergunta ao dono (somente contagem, sem PII), se o `@po` quiser medir o alcance antes de decidir a B-106.
- **PostgREST com `->>` em filtro:** só pela documentação e pelos tipos instalados (`postgrest-js` 2.105.4); versão do PostgREST do projeto e collation do banco não verificadas. Relevante só para a opção A.
- **`exam_result_items`:** existe a migration (`20260823000200_exam_result_items.sql`), mas não conferi se está aplicada e populada em produção; a rota escolhe não depender dela.
- **Navegador e produção:** nada a conferir em navegador (a tela não mostra este texto). Depois do deploy, **conferência opcional do dono**: abrir `/api/lab/export?petId=<id>&format=csv&from=2000-01-01&to=2000-01-02` logado, em um paciente com mais de 200 laudos (se existir), e ler o JSON do 404. Sem prova em produção a story fecha por teste de unidade; o comportamento novo fica registrado como **não conferido em produção**.
- **Integrações fora do repositório** que leiam o texto do 404: não conferido.
- `npm test` completo não foi executado por mim; só rodei, na cópia, `api-handlers-lab.test.ts` e `lab-export-selection.test.ts` em `1b88d06`: 60 testes, 60 passaram, 0 falharam (linha de base).

## Invariantes respeitados

1. Migrations append-only: nenhuma migration; `supabase/` com 0 bytes (AC13).
2. Tenancy por `clinic_id` + membership: a consulta e a autorização não mudam (AC9); nada autoriza por valor do cliente.
3. Service role: não usado.
4. Cron: não tocado.
5. Calculadoras: não tocadas.
6. Nada em produção sem runbook: nenhuma operação em produção; conferência pós-deploy é opcional e do dono.
7. Sem PII em logs, eventos ou relatórios: a frase nova só tem números e texto fixo; nenhum log novo (AC10).

## Decisões abertas para o `@po`

- **D1 — opção.** B (recomendada: frase no 404), A (filtrar na consulta; vira B-106) ou C (aceitar e documentar). Se A: decidir também a regra D2 da `LAB-FIX-003` (contar ilegível fora do período exige segunda consulta).
- **D2 — redação.** Aprovar os quatro literais T-P-1, T-P-N, T-S-1 e T-S-N, em especial "(pela data de envio)", "pode ter/podem ter resultados" e "no período pedido".
- **D3 — vale também sem período?** Recomendo que sim: o mesmo raciocínio vale para um 404 em que os 200 mais recentes eram todos ilegíveis ou sem valor (AC5). Se o `@po` preferir só com período, AC5 e T-S-* saem.
- **D4 — B-106 agora ou só se houver pet com mais de 200 laudos?** Sugestão: só depois de o dono informar a contagem (ver "Não conferido"); o 404 corrigido já deixa de afirmar o que a rota não sabe.
- **D5 — B-78.** Confirmar que a B-78 continua independente (esta story não muda nenhum cabeçalho nem a ficha).

## Proposta do `@sm` para o plano (substituída pelo `@po`, ver "Texto proposto para o plano"; a B-106 não foi adotada, D4)

Nada a editar nesta story (o plano é do orquestrador). **Linha proposta B-106** (só se o `@po` decidir A, ou quiser a opção registrada):

| B-106 | Exportação do laboratório (`web/src/app/api/lab/export/route.ts`), período alcançar laudo além dos 200 mais recentes: filtrar o período na consulta (`resultado_ia->>data_coleta`, comparação de texto como pré-filtro, laço de `isCivilDate` mantido como filtro final) e manter a contagem de laudo ilegível independente do período (regra D2 da `LAB-FIX-003`; exige segunda consulta ou nova decisão); estender o dublê (`web/tests/unit/support/fake-supabase.ts`) com `gte`/`lte`. Sem migration; índice em expressão ou coluna `data_coleta` gerada seriam item separado com migration. Confirmar `->>` e collation no banco real antes de fechar (origem: opção A da `REL-FIX-051`, B-49). Só entra se o dono confirmar que existe pet com mais de 200 laudos concluídos e precisa do período antigo | `@po` `@sm` `@dev` `@qa` `@data-engineer` | B-49 | 0,5 a 0,75 d | Decisão do `@po` e do dono registrada; teste de rota com mais de 200 laudos devolvendo o laudo antigo do período; D2 preservada por teste; `lint`, `typecheck` e `test` verdes; conferência em banco real do dono |

Na linha B-49 do plano, ao fechar a `REL-FIX-051`: registrar **opção B** (ou a escolhida), a divergência de linhas abaixo, e que a opção A passou à B-106.

## Divergências entre a linha B-49 e o código (`1b88d06`)

| A linha B-49 diz | O código mostra |
|---|---|
| consulta em `route.ts:119-126` | consulta em `:118-127` (o comentário está em `:118-119`; a cadeia, em `:120-127`) |
| filtro de período "no laço, `:147-149`" | filtro em `:151-153` (`:151` lê a data; `:152` e `:153` descartam) |
| aviso de truncamento "`:133`, `:210`" | montado em `:134` e usado em `:214`; o cabeçalho, em `:219` |
| "o 404 diz 'Nenhum resultado encontrado para este pet no período', sem mencionar o limite" | **Correto só com período pedido.** Sem período, o texto é `Nenhum resultado encontrado para este pet.`; com descarte, os textos M-MIX e M-SKIP (nenhum menciona o limite). Isso muda o desenho (AC5, AC6) |
| "a data de coleta está no JSON, não em coluna" | **Correto para `laudos_pdf`.** Existe `exam_result_items.data_coleta date` (migration `20260823000200`), que a rota evita por escolha (`route.ts:39-41`); não conferi se está aplicada |
| "a tela não envia `from`/`to`" | **Correto** (`export-download.ts:53-55`), e além disso a tela **não lê o corpo do 404** (usa o texto fixo `empty`, `:26`): o efeito visível é só para quem monta a URL |
| "`@po` confirmou só no dublê (201 laudos, o antigo na posição 201)" | **Reproduzido de novo no dublê** (casos A e B), com a ressalva de que o dublê não ordena (limites acima) |

## Decisões do `@po` (prevalecem sobre o restante da story)

Pax (`@po`), 2026-12-08. Base das execuções: `local/b49` em `4e3c658` (código igual ao de `main` `1b88d06`), em cópias fora da árvore (`git archive HEAD`) em `/tmp/claude-0/s/933048846366/scratchpad/po-b49/` (`copy/` com a implementação de referência e os testes propostos; `copy-base/` intocada). Nada contra banco.

- **D1 — opção B.** O defeito é uma frase falsa num 404 que só quem monta a URL vê (a tela não envia período e não lê o corpo do 404: `web/src/lib/lab/export-download.ts:26`, `:53-55`, conferido). A opção A foi **executada como sonda** (dublê estendido com `gte`/`lte` que imita `resultado_ia->>data_coleta`, rota com o pré-filtro): 2 testes existentes falham, `LAB-FIX-003 AC6f` (`X-Export-Skipped` esperado `'1'`, veio ausente: o laudo ilegível fora do período some da contagem, a regra D2) e `LAB-FIX-010 C5` (o texto M-MIX-1 vira outro). A sonda confirma o risco 1 do `@sm`; além disso A só se verifica em banco real. C deixaria a frase falsa. B: 0,25 d, sem banco.
- **D2 — literais aprovados com um ajuste.** No plural, "Os N **laudos** mais antigos" (era "Os N mais antigos"): fica simétrico com o singular ("O laudo mais antigo") e com o aviso do 200. Os quatro literais finais são os da tabela de "Comportamento esperado" (já corrigida). Cada parte confere com o código: "N laudos concluídos" é o `count` da mesma consulta (`status = concluido`, `pet_id`, `clinic_id`); "leu só os 200 mais recentes (pela data de envio)" é `order created_at desc` + `limit 200`; "não foi lido / não foram lidos" é o que sobra do corte; "pode ter / podem ter resultados" não promete dado. Nenhuma sigla, coluna ou PII.
- **D3 — vale também sem período, e junto dos textos de laudo ilegível.** Sem período, "Nenhum resultado encontrado para este pet." com mais de 200 laudos engana do mesmo jeito; custo de dois literais. O teste de AC6 cobre M-SKIP com e sem período (ajuste).
- **D4 — sem B-106.** A opção A não entra no plano agora: a tela não envia período, então nenhum usuário da tela é atingido, e A exige reabrir a D2 da `LAB-FIX-003`. A linha B-49 corrigida registra a recusa e a condição de reabrir (o dono informar, só com contagem, que existe paciente com mais de 200 laudos concluídos e que precisa do período antigo). A proposta B-106 do `@sm` fica só como registro nesta story.
- **D5 — B-78 independente, confirmado.** Esta story não muda status, cabeçalho nem corpo de 200 (AC8, teste de controle novo) e a tela continua sem ler o corpo do 404 (AC11). A B-78 lê só `X-Export-Truncated` e `X-Export-Skipped` do 200, que ficam iguais; pode seguir sem esperar a B-49.
- **D6 — forma da rota (técnica).** `totalLaudos` passado direto (o `typecheck` aceita sem `?? null`: executado, `tsc --noEmit` sem erro na cópia) e `const periodRequested = Boolean(fromDate || toDate)` uma vez no bloco do 404. AC14 novo fixa que a regra fica na função.

### Conferência por execução das afirmações do `@sm`

| Afirmação | Resultado do `@po` |
|---|---|
| 201 laudos, antigo por último, período 2024 → 404 "… no período." sem cabeçalho | **Confirmado** (teste de referência de AC3 contra a rota de hoje falha só pela frase ausente; corpo de hoje igual ao de `probe-output.txt` do `@sm`) |
| 200 laudos, antigo como 200º → 200 com o CSV do antigo | **Confirmado** (controle de AC7 passa hoje e com a mudança) |
| Truncamento só quando sobra item (no 200) | **Confirmado** pelo código (`route.ts:205-214`) e pelo controle novo de AC8 (201 laudos, período 2026 → 200 com `total=201; limit=200`) |
| A opção A quebraria a D2 da `LAB-FIX-003` | **Confirmado por execução** (D1) |
| Opção B não muda o piso de `src/app/api/**` | **Confirmado**: `npm test` (runner real, com piso) na cópia de referência: 2055 de 2055, `src/app/api/**` 93.92 / 91.64 / 95.12, igual à cópia intocada (2047 de 2047, 93.92 / 91.64 / 95.12); `src/lib/**` 94.94 / 94.39 / 95.04 (antes 94.93 / 94.37 / 95.03); `export-selection.ts` 100 / 100 / 100; "Piso de cobertura: OK." |
| O dublê aguenta o caso sem extensão | **Confirmado** (`tableCounts` e `slice(0, limit)`; nenhum método novo) |

Linha de base: `api-handlers-lab.test.ts` + `lab-export-selection.test.ts` em `HEAD`, 60 de 60. Com a referência e os testes propostos: 68 de 68; ESLint dos arquivos tocados sem erro.

### Mutantes executados pelo `@po` (implementação de referência + testes de AC1 a AC8)

27 mutantes e reescritas (mais a rodada sem implementação), aplicados um a um na cópia: 24 mortos, 3 vivos (M8 equivalente; Mf e Mf2 só por leitura do diff); saída em `/tmp/claude-0/s/933048846366/scratchpad/po-b49/mut-output.txt` e `mut-output-2.txt`.

| Mutante | Resultado | Quem matou |
|---|---|---|
| Sem implementação (rota de hoje) | morto | AC3, AC4, AC5, AC6 (AC7 e o controle de AC8 passam: são controles) |
| M1 `>=` em vez de `>` (só na função nova) | morto | AC1 `(200, 200)`, AC7 |
| Mb1 frase sem olhar o limite (404 de outro motivo) | morto | 12 testes, entre eles os de 404 da `LAB-FIX-003` e da `LAB-FIX-010`, AC1, AC7 |
| Mb2 `> 0` em vez de `> limit` | morto | 11 testes, idem |
| Mb3 frase no 404 "Pet não encontrado." | morto | teste existente de outra clínica |
| M2 / M2b `readableLaudos` ou `laudos.length` no lugar do total | morto | AC3 a AC6 |
| M3 frase só no texto genérico | morto | AC6 |
| M13 frase só com descarte | morto | AC3, AC4, AC5 |
| M4 período invertido | morto | AC3 a AC6 |
| M5a singular e plural trocados; M5b resto `+ 1`; M5c resto = total (número errado) | mortos | AC1 a AC6 |
| M6 `200` fixo na função | morto | AC2 (`(7, 5, …)`) |
| M7a frase antes; M7b sem espaço; M7c ponto a menos | mortos | AC1 a AC6 |
| Me1 texto de hoje trocado pela frase | morto | AC3 a AC6 |
| Me2 texto de hoje alterado na biblioteca | morto | 4 testes existentes e AC3, AC4, AC7 |
| M9 `limit(1000)`; M9b sem `order` | mortos | teste existente da consulta e AC3 (`modifiers`) |
| M10 `X-Export-Truncated` no 404 | morto | AC3 a AC7 |
| M11 frase no 200 (`truncationNotice`) | morto | `LAB-FIX-003 AC6c` (existente) e controle novo de AC8 |
| M12 período sem `Boolean` de vazio | morto | `LAB-FIX-010 AC4` (existente) e AC5 |
| M14 nome do pet na frase | morto | AC1 a AC6 |
| M8 sem guarda de nulo (com `!`) | **vivo, equivalente** | `typecheck` recusa a versão sem `!` (TS18047, executado) |
| Mf ramo na rota em volta da chamada | **vivo** | só AC14 (leitura do diff) |
| Mf2 literal montado na rota | **vivo** | só AC14 (leitura do diff) |

### Divergências entre a linha B-49 e o código: conferidas

Todas as linhas da tabela "Divergências" do `@sm` foram conferidas no código de `4e3c658` com `cat -n`: consulta em `:118-127` (comentário `:118-119`, cadeia `:120-127`), filtro de período em `:151-153`, aviso montado em `:134`, usado em `:214`, cabeçalho em `:219`, 404 em `:205-210`; sem período o texto é "Nenhum resultado encontrado para este pet."; `exam_result_items.data_coleta date` existe (`20260823000200_exam_result_items.sql:81`) e nenhuma migration dá coluna `data_coleta` a `laudos_pdf`; a tela monta só `petId` e `format` (`export-download.ts:53-55`). Nenhuma divergência nova.

### Observação fora de escopo (sem linha nova)

O aviso de truncamento de hoje no 200 sai com "1 laudos mais antigos ficaram fora deste arquivo" quando sobra 1 laudo (`exportTruncationNotice`, `export-selection.ts:31`; visto no controle de AC8). Erro de concordância já existente; não entra nesta story (AC8 proíbe mudar o 200) e não justifica linha própria agora. Fica registrado para o orquestrador.

### Checklist de 10 pontos (`@po`)

| # | Ponto | Resultado |
|---|---|---|
| 1 | Título claro e fiel ao escopo | OK |
| 2 | Descrição: problema em linguagem simples e no código, com arquivo:linha conferido | OK |
| 3 | ACs testáveis, literais letra a letra | OK com ajustes (AC2 literal inteiro, AC6 com e sem período, AC8 com controle, AC14 novo) |
| 4 | Escopo e fora de escopo | OK (sem banco, consulta intacta, sem tela) |
| 5 | Dependências | OK (`LAB-FIX-003`, `LAB-FIX-010` Done; B-28 no plano) |
| 6 | Estimativa | OK: 0,25 d mantida (código conferido por implementação de referência de 12 linhas) |
| 7 | Valor | OK, alcance pequeno e declarado (só quem monta a URL) |
| 8 | Riscos | OK; faltava o risco da regra na rota (Mf/Mf2), coberto por AC14 |
| 9 | Critério de pronto | OK (gates, piso, diff restrito) |
| 10 | Alinhamento com o plano | Parcial: a linha B-49 tem números de linha velhos e só fala do texto com período; corrigida em "Texto proposto para o plano" |

**Nota: 9/10. Decisão: GO.** Status passa a Ready.

`[AUTO-DECISION]` Opção B e não A → A quebra a D2 da `LAB-FIX-003` (executado) e não se verifica sem banco (motivo: menor risco, escopo da linha).
`[AUTO-DECISION]` Sem B-106 → nenhum usuário da tela é atingido; condição de reabrir registrada na B-49 (motivo: a linha nova só entra se necessária).
`[AUTO-DECISION]` "Os N laudos mais antigos" → clareza e simetria (motivo: D2).

## Texto proposto para o plano

Só a linha B-49 muda; **nenhuma linha nova** (D4).

| B-49 | Exportação do laboratório com mais de 200 laudos concluídos: a consulta ordena por `created_at` e corta em 200 (`web/src/app/api/lab/export/route.ts:120-127`, comentário em `:118-119`) e o filtro de `from`/`to` roda depois, no laço, sobre a `data_coleta` do JSON (`:151-153`); um laudo mais antigo que os 200 mais recentes, mesmo dentro do período pedido, não é lido, e se nada sobrar o 404 (`:205-210`) não menciona o limite: com período, "Nenhum resultado encontrado para este pet no período."; sem período, "Nenhum resultado encontrado para este pet."; com laudo ilegível, os textos da `LAB-FIX-010` (o aviso de truncamento só sai no 200: montado em `:134`, usado em `:214`, cabeçalho em `:219`). Achado por leitura de código (`@sm`, `LAB-FIX-010`); reproduzido de novo no dublê pelo `@sm` e pelo `@po` da `REL-FIX-051` (201 laudos, o antigo por último → 404; com 200 → 200; o dublê não ordena, a ordem é provada pelos `modifiers`), não reproduzido contra banco. Alcance: só quem monta a URL (a tela não envia `from`/`to` e não lê o corpo do 404, `web/src/lib/lab/export-download.ts:26`, `:53-55`). **Decisão do `@po` (story `REL-FIX-051`, GO 9/10): opção B**: o 404 "nada exportado" ganha, depois do texto de hoje, uma frase com o total, o limite e quantos laudos mais antigos não foram lidos, com e sem período e também junto dos textos de laudo ilegível, só quando o total passa de 200 (função pura `exportTruncatedSearchNotice` em `web/src/lib/lab/export-selection.ts`); 200, cabeçalhos, consulta e tela sem mudança. Opção A (filtrar o período na consulta por `resultado_ia->>data_coleta`) recusada agora: quebra a regra D2 da `LAB-FIX-003` (sonda do `@po`: 2 testes existentes falham) e só se verifica em banco real; reabrir só se o dono informar, só com contagem, que existe paciente com mais de 200 laudos concluídos e que precisa do período antigo. Sem migration | `@po` `@sm` `@dev` `@qa` | B-28 | 0,25 d | Decisão do `@po` registrada; teste de unidade da função com os quatro literais letra a letra e as bordas (nulo, 200, 201, 250, limite por parâmetro); teste de rota com mais de 200 laudos (404 com a frase, com e sem período, com laudo ilegível), borda de 200 sem a frase e 200 com mais de 200 laudos sem a frase; consulta e testes existentes sem edição; `lint`, `typecheck` e `test` verdes com o piso de cobertura |

## File List (prevista)

| Arquivo | Mudança |
|---|---|
| `web/src/lib/lab/export-selection.ts` | + `exportTruncatedSearchNotice` (função pura) |
| `web/src/app/api/lab/export/route.ts` | só o corpo do 404 (`:205-210`): junta o texto de hoje e o aviso novo |
| `web/tests/unit/lab-export-selection.test.ts` | + testes da função nova (AC1, AC2) |
| `web/tests/unit/api-handlers-lab.test.ts` | + testes de rota com mais de 200 laudos (AC3 a AC7, AC9, AC10) |
| `docs/stories/REL-FIX-051.exportacao-404-avisa-que-a-busca-leu-so-os-200-laudos-mais-recentes.md` | esta story (checkboxes, File List, Dev Agent Record) |

Não tocados: `web/src/lib/lab/export-download.ts`, `web/src/components/lab/ExportDownloadLinks.tsx`, `web/tests/unit/support/fake-supabase.ts`, `web/tests/coverage-floor.json`, `docs/plano-conclusao-2026-12.md`, `docs/STATUS.md`, `supabase/`, `.aiox-core/`.

## Validação do `@sm` (`story-draft-checklist`)

| Item | Resultado |
|---|---|
| Problema em linguagem simples e no código, com arquivo:linha conferido em `1b88d06` | OK |
| Reprodução por execução, com limites declarados (dublê sem ordem; não reproduzido contra banco) | OK |
| Dependências e chamadores mapeados (tela sem período; texto do 404 não lido pela tela nem pelos E2E citados) | OK |
| Opções comparadas, recomendação e custo; opção A com risco da D2 da `LAB-FIX-003` | OK |
| ACs testáveis, literais, ligados à origem (B-49; D4 da `LAB-FIX-010`) | OK |
| Mutantes e reescritas; tarefas em ordem TDD | OK |
| Efeito no piso de cobertura, sem consumir folga | OK (por construção; medir no `npm test`) |
| Sem migration; invariantes do projeto | OK |
| Sem invenção (Art. IV): toda afirmação vem de código lido, de execução na cópia ou está marcada "não conferido" | OK |
| Pendências | Decisões D1 a D5 do `@po`; gate completo não executado; banco real não consultado |

`[AUTO-DECISION]` Recomendar B (aviso no 404) → afirmação falsa corrigida com 0,25 d e sem tocar consulta, banco ou regra da `LAB-FIX-003` (motivo: menor risco, escopo da linha).
`[AUTO-DECISION]` Valer também sem período (T-S-*) → o mesmo raciocínio de "não leu" vale e custa só dois literais (motivo: não deixar um 404 igualmente enganoso; o `@po` pode cortar em D3).
`[AUTO-DECISION]` Propor B-106 só como texto dentro da story, sem editar o plano → o plano é do orquestrador e a linha só entra se o `@po` decidir A (motivo: Art. II/escopo do pedido).
`[AUTO-DECISION]` Não propor índice nem coluna → a consulta já é restrita por `clinic_id` e `pet_id` e a regra é sem migration (motivo: evitar item de banco sem medida de necessidade).

## Dev Agent Record

Dex (`@dev`), 2026-12-08. Worktree `local/b49` sobre `main` `cea530f`. Evidências em `/tmp/claude-0/s/933048846366/scratchpad/dev-b49/` (`npm-test-base.txt`, `red.txt`, `green.txt`, `mut.py`, `mut-output.txt`, `m8-tsc.txt`, `npm-test-final.txt`, `lint.txt`, `typecheck.txt`, `migr.txt`). Mutantes em cópia fora da árvore (`dev-b49/copy`, arquivos do worktree com `web/node_modules` por ligação simbólica), um por vez, restaurando o original depois de cada um.

### Commits

| Commit | O quê |
|---|---|
| `6719573` | `test(lab)`: testes de AC1 a AC8 (vermelho) |
| `693df86` | `fix(lab)`: `exportTruncatedSearchNotice` e o bloco do 404 da rota |
| (este) | `docs(story)`: story implementada |

### Vermelho e verde

- Linha de base (`npm test` na raiz, antes de mexer): 2086 de 2086; `src/lib/**` 94,94 / 94,38 / 95,04; `src/app/api/**` 93,92 / 91,64 / 95,12; "Piso de cobertura: OK.".
- Vermelho (`api-handlers-lab.test.ts` + `lab-export-selection.test.ts`): `lab-export-selection.test.ts` falha ao carregar (`does not provide an export named 'exportTruncatedSearchNotice'`, AC1 e AC2); AC3, AC4, AC5 e AC6 falham pelo corpo sem a frase (veio só `Nenhum resultado encontrado para este pet no período.`); AC7 e o controle de AC8 passam (controles), como a story prevê.
- Verde: os dois arquivos, 68 de 68.

### Mutantes (testes de `api-handlers-lab`, `lab-export-selection` e `lab-export-output`; 77 testes por rodada)

| Mutante | Resultado (falhas/testes) | Quem matou |
|---|---|---|
| M0 sem implementação (404 de hoje) | morto 4/77 | AC3, AC4, AC5, AC6 |
| M1 `<` no lugar de `<=` na guarda (avisa com 200) | morto 2/77 | AC1, AC7 |
| M2 `readableLaudos`; M2b `laudos.length` | mortos 4/77 cada | AC3 a AC6 |
| M3 frase só no texto genérico | morto 1/77 | AC6 |
| M4 período invertido | morto 4/77 | AC3 a AC6 |
| M5a singular e plural trocados; M5b resto `total - 1`; M5c resto = total; M5d resto `+ 1` | mortos 6/77 cada | AC1, AC2, AC3 a AC6 |
| M6 `200` fixo na função | morto 1/77 | AC2 `(7, 5, …)` |
| M7a frase antes; M7b sem espaço | mortos 4/77 cada | AC3 a AC6 |
| M7c ponto final a menos; M7d ponto a mais | mortos 6/77 cada | AC1 a AC6 |
| M9 `limit(1000)`; M9b sem `order` | mortos 3/77 cada | teste existente da consulta, AC3, AC4 (`modifiers`) |
| M9c sem `count` | morto 10/77 | teste existente da consulta, testes de truncamento, AC3 a AC6 |
| M10 `X-Export-Truncated` no 404 | morto 5/77 | AC3 a AC7 |
| M10b `X-Export-Skipped` no 404 | morto 13/77 | testes de 404 existentes (`LAB-FIX-003`, `LAB-FIX-010`) e AC3 a AC7 |
| M11 frase no 200 (`truncationNotice`) | morto 4/77 | `LAB-FIX-003 AC6c`, AC8, 2 testes de `lab-export-output.test.ts` (bytes) |
| M12 período sem `Boolean` de vazio | morto 2/77 | `LAB-FIX-010 AC4`, AC5 |
| M13 frase só com descarte | morto 3/77 | AC3, AC4, AC5 |
| M14 nome do pet na frase | morto 4/77 | AC3 a AC6 |
| R1 período filtrado na consulta (`.gte` em `resultado_ia->>data_coleta`) | morto 28/77 | dublê fecha (`não implementado`): consulta e testes existentes |
| Mb1 frase sem olhar o limite | morto 12/77 | testes de 404 existentes (`LAB-FIX-003`, `LAB-FIX-010`, `:348-360`), AC1, AC7 |
| Mb2 `<= 0` no lugar de `<= limit` | morto 11/77 | os mesmos de Mb1 |
| Mb3 frase no 404 "Pet não encontrado." | morto 1/77 | teste existente de outra clínica |
| Me1 texto de hoje trocado pela frase | morto 4/77 | AC3 a AC6 |
| Me2 texto de hoje alterado na biblioteca | morto 7/77 | testes existentes de `LAB-FIX-010`/`:348-360` e AC3, AC4, AC7 |
| M8 sem guarda de nulo (com `!`) | **vivo, equivalente** (declarado pelo `@po`) | sem `!`, `tsc` recusa: `TS18047 'totalLaudos' is possibly 'null'` (`export-selection.ts:101`, executado) |
| Mf ramo na rota em volta da chamada | **vivo** (comportamento igual) | só AC14, leitura do diff |
| Mf2 literal montado na rota | **vivo** (comportamento igual) | só AC14, leitura do diff |

Nenhum vivo sem equivalência: M8 equivalente (declarado na story); Mf e Mf2 são reescritas de forma, cobertas por AC14 (o diff da rota não as contém).

### Gate local (raiz do worktree)

- `npm run lint`: 0 erros. `npm run typecheck`: sem erro. `npm run check:migrations`: "Migration integrity PASS: 45 active file(s)".
- `npm test`: 2094 de 2094 (base 2086 + 8 novos), 0 falhas, 0 pulados. `src/lib/**` 94,95 / 94,40 / 95,05 (piso 93 / 92 / 92); `src/app/api/**` 93,92 / 91,64 / 95,12, **igual à base** (piso 91 / 84 / 94); `export-selection.ts` 100 / 100 / 100; "Piso de cobertura: OK.".
- `git diff origin/main -- web/src`: só `export-selection.ts` (+14) e `route.ts` (+4 −1: import e bloco do 404). `.github/`, `supabase/`, `coverage-floor.json`, `export-download.ts` e `ExportDownloadLinks.tsx` com 0 bytes de diferença. Nenhum caractere invisível literal nas linhas adicionadas (conferido por script).

### Conferência de AC14 (diff da rota)

Bloco do 404: `const periodRequested = Boolean(fromDate || toDate)`; `const emptyMessage = exportSkippedEmptyMessage(...) ?? exportNothingFoundMessage(periodRequested)` (o `??` é o de hoje, só movido para uma constante); `[emptyMessage, exportTruncatedSearchNotice(totalLaudos, EXPORT_LAUDO_LIMIT, periodRequested)].filter(Boolean).join(' ')`. Sem literal, sem comparação com o limite ou o total, sem `if`, `? :`, `&&` nem `??` novos. `totalLaudos` passado direto (D6).

### Decisões

`[AUTO-DECISION]` Nome do resto na função (`unread`) e testes com nomes próprios, sem copiar a referência do `@po` → mesma regra, conferida pelos mutantes (motivo: a referência usava `?? null` na rota, que a D6 dispensa).
`[AUTO-DECISION]` Mutantes extras M5d, M7d, M9c, M10b e R1 executados (motivo: cobrir as variantes que a story descreve em texto: "ponto a mais", "tirar o `count`", `X-Export-Skipped`, filtro na consulta).

### Não conferido

Banco real e produção (fora do alcance do `@dev`; ver "Não conferido" do `@sm`). O erro de concordância "1 laudos" de `export-selection.ts:31` continua fora (observação do `@po`).

## File List (implementada)

| Arquivo | Mudança |
|---|---|
| `web/src/lib/lab/export-selection.ts` | + `exportTruncatedSearchNotice` (função pura, JSDoc) |
| `web/src/app/api/lab/export/route.ts` | import e bloco do 404 (AC14) |
| `web/tests/unit/lab-export-selection.test.ts` | + AC1, AC2 |
| `web/tests/unit/api-handlers-lab.test.ts` | + AC3 a AC8 (com `modifiers` da consulta, AC9, e `assertLogsClean`, AC10) |
| `docs/stories/REL-FIX-051.exportacao-404-avisa-que-a-busca-leu-so-os-200-laudos-mais-recentes.md` | Status, tarefas, Dev Agent Record, File List, Change Log |

## Change Log

| Data | Versão | Mudança | Autor |
|---|---|---|---|
| 2026-12-08 | 0.1 | Rascunho (Draft): problema, reprodução no dublê, comparação das opções A, B e C, opção B recomendada, ACs, mutantes, tarefas, riscos, B-106 proposta | River (`@sm`) |
| 2026-12-08 | 0.2 | Validação do `@po`: GO 9/10, Status Ready. D1 opção B (opção A executada como sonda: quebra a D2 da `LAB-FIX-003`); D2 literais aprovados com "Os N laudos mais antigos"; D3 com e sem período e junto do descarte; D4 sem B-106; D5 B-78 independente; D6 `totalLaudos` direto e período calculado uma vez. Ajustes: AC2 literal inteiro, AC6 com e sem período, AC8 com teste de controle do 200, AC12, AC14 novo (regra na função), mutantes Mb1 a Mf2, tarefas 4 e 4b. 27 mutantes executados (24 mortos; M8 equivalente; Mf e Mf2 só por leitura do diff). Linha B-49 corrigida proposta | Pax (`@po`) |
| 2026-12-08 | 0.3 | Implementação (TDD): `exportTruncatedSearchNotice` e bloco do 404 da rota; 8 testes novos; 33 rodadas de mutante, incluindo a sem implementação (30 mortos; M8 equivalente; Mf e Mf2 só por AC14); gate local verde (2094 de 2094, piso OK, `src/app/api/**` igual à base). Status Ready for Review | Dex (`@dev`) |
| 2026-12-08 | 1.0 | PR #114 mesclado (`0d697c7`); CI do PR: run `47996016429` (`pull_request`, cabeça `9e4de03`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 2094 testes, `src/lib/**` 94.95%, 94.40% e 95.05% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.64% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 193 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `47996881063` (`push`, `0d697c7`, tentativa 1): 11 jobs success e 1 skipped, sem repetição de teste, 2094 testes, "Piso de cobertura: OK."; Vercel no commit: *Deployment rate limited — retry in 24 hours* (05:46 UTC), sem publicação; **produção segue em `6e867d3`, sem esta mudança nem as dos PRs #109, #111, #112 e #113**; o preview do PR #114 publicou (Ready). Plano atualizado (B-49 Concluída; sem linha nova); anotação de fechamento no gate da LAB-FIX-010. Status: Done | orquestrador (@devops) |

## QA Results

Quinn (`@qa`), 2026-12-08. **Gate: PASS.** Arquivo: `docs/qa/gates/REL-FIX-051-exportacao-404-avisa-que-a-busca-leu-so-os-200-laudos-mais-recentes.yml`. Revisado `4fa4c34..2856761` em cópias `git archive` fora da árvore (rascunho `qa-b49/`, não versionado).

- **Escopo e segurança:** em `web/src` só `export-selection.ts` e `route.ts`; `.github/`, `supabase/`, `coverage-floor.json`, `export-download.ts`, `ExportDownloadLinks.tsx`, `fake-supabase.ts` e E2E sem diff; nos testes, 0 linhas removidas. **AC14 por leitura do diff da rota:** só o import e o bloco do 404 (constante do período, mensagem de hoje numa constante com o `??` de antes, junção autorizada); nenhum literal, comparação, `if`, `? :`, `&&` ou `??` novo. Autorização, tenancy por `clinic_id` + membership e consulta intactas; frase só com números; nenhum `console` novo; 0 caractere invisível.
- **Vermelho e verde refeitos:** testes da cabeça sobre `4fa4c34`: 5 falhas em 55 pelo motivo certo (função inexistente; AC3 a AC6 sem a frase), AC7 e o controle do 200 verdes; cabeça 77/77.
- **Mutantes:** os 22 da story morrem, menos M8 (equivalente; sem `!` o `typecheck` recusa) e Mf e Mf2 (vivos por desenho, ausentes do diff). Dos 27 próprios, 22 morrem; vivem Q06, Q07, Q14 e Q15 (equivalentes, ausentes do diff) e Q16, cabeçalho `X-Export-*` novo no 404 que passa em `npm test` 2094/2094, `lint` e `typecheck` (**TEST-RF51-01**, low, sem PII nem texto errado; sem linha nova).
- **Gate local:** `lint` 0, `typecheck` 0, `npm test` 2094/2094, `src/lib/**` 94,95 / 94,40 / 95,05, `src/app/api/**` 93,92 / 91,64 / 95,12 (igual à base), `export-selection.ts` 100 / 100 / 100, "Piso de cobertura: OK."; `check:migrations` PASS; guardrails `ui-e-textos` e `mensagens-de-erro-com-acento` 32/32.
- **Texto:** aprovado em português simples. **Navegador:** nada a conferir, confirmado (a tela mapeia o 404 para o texto fixo `empty`, `export-download.ts:26` e `:44`).
- **Condições:** COND-RF51-01 (CI do PR verde na cabeça mesclada); COND-RF51-02 (conferência opcional do dono em produção, não bloqueia). Status continua Ready for Review até o merge.
