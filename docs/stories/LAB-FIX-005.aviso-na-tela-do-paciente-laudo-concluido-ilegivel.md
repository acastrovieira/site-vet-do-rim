# LAB-FIX-005 — Aviso na tela do paciente quando há laudo concluído que não pôde ser lido

**Status:** Done (2026-12-06; mesclada pelo PR #63, merge `a4aca4e`; gate do `@qa` CONCERNS sem bloqueio; CI do PR, run `47677068741` (`pull_request`, cabeça `6d240c8`, tentativa 1): 12 jobs success e 1 skipped; "E2E Public" 174 passed e 4 skipped, os três "E2E Smoke" 3 passed cada, sem teste instável nem repetido; nenhum artefato `playwright-*`. **Pendência nomeada: AC10, prova em navegador com sessão e banco reais, do dono.** Validada pelo `@po` em 2026-12-06: GO 9/10)
**Tipo:** correção de requisito (SDC) · **Data:** 2026-12-06
**Origem:** item **B-15** de `docs/plano-conclusao-2026-12.md:75` ("Aviso **na tela** do paciente quando há laudo concluído que não pôde ser lido (resto do REQ-001, decisão D1 da `LAB-FIX-003`) ... Pronto quando: paciente com laudo ilegível mostra o aviso na tela; sem laudo ilegível, nada aparece; teste que falha antes e passa depois"). Resto do **REQ-001** (`docs/qa/gates/ITER-004-testes-e-ci-de-verdade.yml:256-269`) e achado `REQ-001-UI` (low, accepted) do gate da `LAB-FIX-003` (`docs/qa/gates/LAB-FIX-003-exportacao-avisa-descarte-exame-manual-falha-fechado-e-testes-do-cartao-iris.yml`). A decisão D1 do `@po` está em `docs/stories/LAB-FIX-003.exportacao-avisa-descarte-exame-manual-falha-fechado-e-testes-do-cartao-iris.md` ("Decisões do @po", D1, e a linha de backlog proposta). Modelos de formato: `LAB-FIX-004` e `REL-FIX-009`.
**Executor:** @dev · **Validação:** @po · **Gate:** @qa · **Estimativa:** 0,75 d (D3 aceita pelo `@po`; o plano dava 0,5 d). **Sem banco, sem migration, sem API nova, sem mudança de conteúdo clínico.**
**Dependência:** `LAB-FIX-003` (Done; mesclada pelo PR #43, `48db8b5`, segundo o plano).

## Problema

Desde a `LAB-FIX-003`, o arquivo exportado avisa quando um laudo concluído ficou de fora por não poder ser lido (aviso no arquivo, nome `_parcial`, cabeçalho `X-Export-Skipped`; `web/src/app/api/lab/export/route.ts:129-137,187-190,201,204,207`). Mas **a tela do paciente não diz nada**. Os botões "Baixar CSV" e "Baixar Excel" são links diretos (`<a href="/api/lab/export?...">`, `web/src/app/lab/pacientes/[petId]/page.tsx:367-380`): o navegador baixa o arquivo sem JavaScript e nenhum cabeçalho chega à tela. Quem só olha a página vê o laudo com a etiqueta "Estruturado" (`page.tsx:82`, status `concluido`) e não sabe que o sistema não conseguiu ler o conteúdo dele.

O `@po` decidiu na `LAB-FIX-003` (D1) fechar o REQ-001 com o aviso no arquivo e deixar a tela para uma story própria, anotando que a página do paciente já carrega `resultado_ia` e pode contar os ilegíveis com `isStoredResultadoIA` sem componente cliente. Esta story é essa.

## Valor

Quem abre a ficha do paciente fica sabendo, antes de baixar qualquer arquivo e sem depender de ler o arquivo, que há laudo concluído sem leitura possível e que a ausência de valores não quer dizer "exame inexistente". Em dado clínico, o silêncio é o risco; o aviso mínimo na tela fecha o resto do REQ-001.

## O que o código faz hoje (conferido em 2026-12-06 no worktree `local/b15`)

**Critério exato de "laudo concluído que não pôde ser lido"** (o mesmo da exportação):
- Status do laudo igual a `concluido` (`EVOLUTION_LAUDO_STATUS`, `web/src/lib/lab/transform-laudo-data.ts:114`; a exportação filtra por ele na consulta, `export/route.ts:115`) **e** `isStoredResultadoIA(resultado_ia)` falso (`transform-laudo-data.ts:139-144`, usado em `export/route.ts:134`).
- `isStoredResultadoIA` é falso quando `resultado_ia` não é objeto simples (nulo, texto, número, lista; `:116-118,140`) ou quando `extracao_local.items` é uma lista com algum item que não é objeto ou cuja `observation` existe mas não tem `measurement`, `reference` e `assessment` como objetos (`:120-128,141-143`). É **verdadeiro** para `{}` (legado sem seções, legível; teste em `web/tests/unit/json-rpc.test.ts:64`).
- Decisão D2 da `LAB-FIX-003` (herdada): `resultado_ia` ausente ou nulo num laudo `concluido` **conta** como ilegível (aviso a mais é preferível a sumiço calado). Continua não conferido se existe laudo `concluido` legítimo sem `resultado_ia`.

**A página do paciente já carrega o campo necessário?** Sim, mas com consulta diferente da exportação:

| | Página do paciente | Exportação |
|---|---|---|
| Colunas | inclui `resultado_ia` (`page.tsx:156`) | inclui `resultado_ia` (`export/route.ts:112`) |
| Filtro de status | **nenhum** (traz todos os status) (`page.tsx:154-163`) | só `concluido` (`:115`) |
| Limite | **50** mais recentes (`page.tsx:160`) | **200** (`EXPORT_LAUDO_LIMIT`, `export-selection.ts:9`; `route.ts:117`) |
| Ordem | `created_at` desc, depois `id` desc (`:158-159`) | `created_at` desc (`:116`) |
| Clínica | `.eq('clinic_id', activeClinic.clinicId)` **só se** `activeClinic?.clinicId` (`:161-163`; correção do `@po`: o filtro é condicional, sem ele vale só a RLS; não conferido se o contexto pode vir sem clínica aqui; esta story não muda isso) | `.eq('clinic_id', authorization.clinicId)` (`:114`) |

Consequências, todas por leitura (não executadas):
1. **A contagem na tela precisa filtrar `status === 'concluido'`.** Sem isso, um laudo em `erro`, `pendente`, `aguardando_revisao` ou `abandonado` (que legitimamente não tem `resultado_ia` legível) viraria aviso falso.
2. **A tela pode contar menos do que a exportação.** Os 50 mais recentes de qualquer status contêm no máximo 50 laudos `concluido`, que são um subconjunto dos 200 `concluido` mais recentes lidos pela exportação (salvo empate de `created_at`, não conferido). Logo a contagem da tela é **menor ou igual** à do arquivo, nunca maior. Exemplo sintético: paciente com 120 laudos concluídos e 1 ilegível na posição 90: o arquivo diz "1 laudo", a tela diz nada. O texto do aviso tem de dizer "entre os 50 mais recentes" e a ausência de aviso não prova que a exportação esteja completa (decisão D4).
3. **O bloco dos botões só existe quando `laudos.some(isLaudoInEvolution)`** (`page.tsx:360`), e `isLaudoInEvolution` é `status === 'concluido' && Boolean(resultado_ia)` (`transform-laudo-data.ts:146-148`). Um laudo concluído com `resultado_ia` nulo (ilegível) **não** abre o bloco; se for o único concluído, **os botões nem aparecem**. Um aviso posto "junto de Baixar CSV/Excel" (o texto do plano) ficaria invisível exatamente nesse caso (decisão D1). Também não existe texto literal "Baixar CSV/Excel": são dois links, "Baixar CSV" (`:372`) e "Baixar Excel" (`:379`).
4. **Achado novo (reproduzido por execução, não está no plano):** um laudo ilegível pode **derrubar a renderização da tabela evolutiva**, antes de qualquer aviso. A página entrega `resultado_ia` ao componente cliente `LabEvolutionTable` sem passar pela guarda (`page.tsx:383-392`), que chama `transformLaudosToEvolution` (`web/src/components/lab/LabEvolutionTable.tsx:7,62`), e esta lê `result.extracao_local?.items.find(...)` (`transform-laudo-data.ts:271-273`). Rodando a função com um laudo `concluido` sintético (script descartável fora do repositório, `node --experimental-strip-types`): `resultado_ia` nulo, texto ou lista → devolve sem erro (0 grupos); `{ extracao_local: { items: [null] } }` → **lança** `Cannot read properties of null (reading 'parametro')`; `{ extracao_local: { items: [{ parametro: 'ureia', observation: {} }] } }` → **lança** `Cannot read properties of undefined (reading 'printedUnit')`. Nos dois casos `isStoredResultadoIA` é falso. Não conferido: se o erro no cliente derruba a página inteira ou só o componente, e se existe `error.tsx` que a captura (não executei a página, sem Supabase local). Se derruba, o aviso proposto nunca chega a aparecer para esses formatos. Decisão D3.
   - **Reproduzido também pelo `@po`** (2026-12-06, script descartável em diretório de rascunho fora do repositório, `node --experimental-strip-types`, importando `web/src/lib/lab/transform-laudo-data.ts` deste worktree): mesmos resultados, e mais: `isLaudoInEvolution` é **verdadeiro** para texto, lista, `{}` e os dois formatos que lançam (só o nulo é falso). Logo esses laudos passam o filtro de `transformLaudosToEvolution` (`transform-laudo-data.ts:298-300`) e abrem o bloco dos botões (`page.tsx:360`).
   - **Por leitura (não executado):** não há `error.tsx` em `web/src/app/lab/` (só `layout.tsx`, `loading.tsx`, `page.tsx` e subpastas); o limite de erro mais próximo é `web/src/app/error.tsx` ("Algo deu errado"). O lançamento acontece no `useMemo` de render (`LabEvolutionTable.tsx:61-64`), então, pela semântica do App Router, a ficha inteira seria trocada por essa tela de erro, e o aviso desta story não apareceria. Não provado em navegador (AC10).
5. **Caso inverso, fora do escopo:** `{ extracao_local: { items: 'x' } }` passa na guarda (`true`; `json-rpc.test.ts:66`, "items que não é array é ignorado pelo export") mas `transformLaudosToEvolution` lança `result.extracao_local?.items.find is not a function` (mesmo script). A exportação ignora esse caso (`export/route.ts:142-144` usa `Array.isArray`), a tabela não. Defeito pré-existente da tabela, não ilegibilidade segundo a guarda; D8.

**Opções do plano, com fatos:**

- **Opção A (servidor, sugerida pelo `@po`):** a página, componente de servidor, conta com `isStoredResultadoIA` os laudos já carregados e mostra um aviso fixo.
  - Prós: sem componente cliente novo; sem `fetch`; sem mudança do download nativo (nome do arquivo, cancelamento); sem dependência de CSP `connect-src` (não conferida); o aviso aparece ao abrir a ficha, sem exigir clique; sem consulta nova nem mudança de autorização (o filtro `clinic_id` e a RLS da consulta existente valem; invariante 2); custo de renderização é um laço sobre no máximo 50 itens já em memória.
  - Contras: **janela de 50** (não 200) e consulta sem filtro de status, então pode contar menos que o arquivo (item 2 acima); o aviso não vem do mesmo cálculo que o arquivo (dois lugares para manter coerentes: `isStoredResultadoIA` é compartilhada, mas o laço não).
- **Opção B (botão cliente que lê `X-Export-Skipped` e `X-Export-Truncated`):** os dois links viram botões que fazem `fetch`, leem os cabeçalhos e salvam o blob.
  - Prós: o número é exatamente o do arquivo (até 200 laudos) e também cobre o truncamento.
  - Contras (todos conferidos no código): o aviso só aparece **depois do clique** e do download; `X-Export-Skipped` e `X-Export-Truncated` só saem na resposta 200 (`export/route.ts:205-208,218,233`): quando **tudo** foi descartado a rota responde 404 sem cabeçalho, só com mensagem no corpo (`:192-197`); componente cliente novo e troca do download nativo; nenhum código em `web/src` lê esses cabeçalhos hoje (`Grep` em `web/` só acha a rota, `export-selection.ts` e testes); CSP `connect-src` e comportamento de blob/nome de arquivo em cada navegador não conferidos; muito acima de 0,5 d.
- **Recomendação do `@sm`: A**, com o aviso fora do bloco dos botões (D1), a janela declarada no texto (D4) e, se o `@po` aceitar, a proteção da tabela (D3). A escolha é do `@po`.

## Comportamento esperado

- A página do paciente conta os laudos **do conjunto já carregado** (`laudos`, `page.tsx:165`) com `status === EVOLUTION_LAUDO_STATUS` (a constante, nunca o literal `'concluido'`: o guardrail `web/tests/unit/guardrails/rotas-e-autorizacao.test.ts:607-609` reprova `status === 'concluido'` na página e em `transform-laudo-data.ts`) e `isStoredResultadoIA(resultado_ia) === false`.
- **(D3, aceita)** Os mesmos laudos, pelo mesmo predicado, saem da lista entregue à tabela evolutiva, para que um laudo ilegível não derrube a ficha (AC5).
- Contagem 0: **nada** é renderizado (nenhum contêiner vazio, nenhum texto).
- Contagem n ≥ 1: um aviso fixo, no servidor, com o texto abaixo. Nenhuma informação que identifique o laudo (id, nome de arquivo, tipo de exame, data); só o número.
- O aviso não é botão, não depende de JavaScript no cliente, não faz requisição, não grava nada, não registra log.

**Texto final** (decidido pelo `@po`, D5; literal, com `{w}` = `PATIENT_LAUDO_WINDOW` = 50 e `{n}` = contagem ≥ 2; português sem jargão; "não pôde ser lido pelo sistema" no lugar de "ilegível"; nada de "IA", "parser" ou "JSON"):

- singular (n = 1): `Atenção: entre os 50 laudos mais recentes deste paciente, 1 laudo concluído não pôde ser lido pelo sistema. Os valores desse laudo não aparecem na tabela de evolução nem nos arquivos CSV e Excel. Isso não significa que o exame não existe: confira esse laudo antes de usar os dados.`
- plural (n ≥ 2; exemplo n = 3): `Atenção: entre os 50 laudos mais recentes deste paciente, 3 laudos concluídos não puderam ser lidos pelo sistema. Os valores desses laudos não aparecem na tabela de evolução nem nos arquivos CSV e Excel. Isso não significa que os exames não existem: confira esses laudos antes de usar os dados.`

(Texto do rascunho do `@sm`, substituído: "Atenção: {n} laudos concluídos, entre os 50 mais recentes, não puderam ser lidos pelo sistema e ficam fora dos arquivos CSV e Excel. ...".)

O "50" vem de uma constante (`PATIENT_LAUDO_WINDOW`, a mesma do `.limit(...)` da consulta), não de literal repetido no texto. O vocabulário segue o do arquivo (`export-selection.ts:40-46`: "não pôde ser lido pelo sistema", "A ausência de valores aqui não significa que o exame não existe"). Com a D3 aceita, a frase sobre a tabela é verdadeira por construção: o laudo nulo já não entra na tabela (`isLaudoInEvolution` falso) e os demais formatos ilegíveis saem pelo filtro do AC5. A frase sobre os arquivos também: um laudo `concluido` entre os 50 mais recentes de qualquer status está entre os 200 `concluido` mais recentes que a exportação lê, e lá é descartado pela mesma guarda (`export/route.ts:134`); empate de `created_at` na borda dos 200 não conferido. O texto **não** afirma nada sobre laudos fora da janela de 50.

**Acessibilidade (proposta, D6):** elemento estático renderizado no servidor, `role="note"`, sem `role="alert"`, sem `role="status"` e sem `aria-live` (conteúdo presente no carregamento da página, não é mudança dinâmica; `alert` interromperia o leitor de tela a cada visita, o que não cabe a um aviso persistente e não urgente; no `/lab`, `role="alert"` é usado para erro de formulário e de lista, por exemplo `PacienteForm.tsx:300`, `pacientes/page.tsx:134`). A informação **não depende de cor**: começa com a palavra "Atenção:" e o ícone, se houver, é `aria-hidden`. Cores no padrão âmbar já usado em avisos do `/lab` (`web/src/app/lab/pacientes/novo/page.tsx:108`, `bg-amber-50 ... text-amber-800`, com variante escura); contraste calculado **não conferido** (há helper em `web/tests/unit/support/contrast.ts`; o `@dev` pode usá-lo, ver AC3). Leitor de tela e celular reais: não verificados.

## Critérios de aceite

- [x] AC1. [ajustado pelo `@po`] Em `web/src/lib/lab/transform-laudo-data.ts` (ao lado de `isLaudoInEvolution`, `:146`): predicado puro `isUnreadableConcluidoLaudo(laudo)` = `laudo.status === EVOLUTION_LAUDO_STATUS && !isStoredResultadoIA(laudo.resultado_ia)` (constante, nunca o literal `'concluido'`), e `countUnreadableLaudos(laudos)` que conta por esse predicado. **Um só predicado** serve à contagem (AC1) e ao filtro da tabela (AC5), para aviso e tabela nunca divergirem. Não valida mais nada, não lê nenhum outro campo, não loga. Teste `node:test` com esperado **literal** escrito à mão, dados sintéticos: lista vazia → 0; `concluido` com `resultado_ia` nulo → 1; `concluido` com texto, número e lista → 1 cada; `concluido` com `{ extracao_local: { items: [null] } }` e com `{ extracao_local: { items: [{ parametro: 'ureia', observation: {} }] } }` → 1 cada; `concluido` com `{}`, com objeto legível e com `{ extracao_local: { items: 'x' } }` → 0 (a guarda aceita; ver item 5); os mesmos formatos ilegíveis com status `erro`, `pendente`, `processando`, `aguardando_revisao` e `abandonado` → 0; mistura de 3 ilegíveis `concluido`, 2 legíveis e 2 ilegíveis em outros status → 3.
- [x] AC2. `PATIENT_LAUDO_WINDOW = 50` e `patientLaudosUnreadableNotice(count, window)` em `web/src/lib/lab/export-selection.ts` (ao lado de `exportSkippedNotice`, `:40`): `null` para `count <= 0` (casos 0 e -1); texto literal **final** do "Comportamento esperado" (D5) para `count = 1` (singular) e `count = 2` e `count = 3` (plural), com `window = 50`; e um caso com `window = 7` e `count = 1` cujo literal diz "entre os 7 laudos mais recentes" (prova que o número vem do parâmetro, não de literal no texto). Testado em `web/tests/unit/lab-export-selection.test.ts` com `assert.strictEqual` contra literal (não recalculado com a mesma fórmula; lição do TEST-005 da `LAB-FIX-003`).
- [x] AC3. Componente de apresentação de servidor `web/src/components/lab/LaudoIlegivelAviso.tsx` (sem `'use client'`, sem hook, sem `fetch`), props `{ laudos, window }`, que calcula a contagem por `countUnreadableLaudos` **dentro** dele e devolve `null` quando for 0. Com contagem ≥ 1 renderiza o texto do AC2 num elemento com `role="note"` e **sem** `role="alert"`, `role="status"` nem `aria-live`. Teste com o harness `carregarTsx`/`renderizar` (`web/tests/unit/support/render/render.ts`, `renderToStaticMarkup`, como em `web/tests/unit/assinatura-anderflow-componente.test.ts:14`): (a) lista sem ilegível, lista vazia e lista só com ilegíveis fora de `concluido` → HTML **igual a `''`**; (b) 1 ilegível concluído → contém o texto literal singular e `role="note"`, não contém `role="alert"`, `role="status"` nem `aria-live`; (c) 3 → texto literal plural; (d) laudos sintéticos com `id` e `nome_arquivo` reconhecíveis (`Arquivo Sintetico.pdf`) → o HTML **não** contém nenhum deles nem `tipo_exame`. Calcular a contagem dentro do componente, e não na página, é de propósito: a ligação página→aviso fica em uma linha de JSX, e o comportamento (status, guarda, texto, vazio) é provado por renderização e não só por leitura do fonte (lição do TEST-LF4-01 da `LAB-FIX-004`).
- [x] AC4. Em `web/src/app/lab/pacientes/[petId]/page.tsx`: (a) import de `LaudoIlegivelAviso` e de `PATIENT_LAUDO_WINDOW`; (b) `.limit(50)` (`:160`) passa a `.limit(PATIENT_LAUDO_WINDOW)`; **nenhuma outra** mudança na consulta de `laudos_pdf` (colunas, `.eq('pet_id', petId)`, `.eq('clinic_id', activeClinic.clinicId)`, ordens, `assertServerQuerySucceeded`), na autorização (`requireLabClinicContext`, `:99`) nem em qualquer outra consulta; (c) `<LaudoIlegivelAviso laudos={laudos ?? []} window={PATIENT_LAUDO_WINDOW} />` renderizado **dentro** da seção "Laudos e Exames" e **fora** do bloco `laudos && laudos.some(isLaudoInEvolution)` (`:360`), para aparecer também quando os botões de exportação não existem (item 3; posição final é a D1); (d) `laudos.some(isLaudoInEvolution)` (`:360`), `id="evolucao-laboratorial"` (`:361`), o texto "Janela evolutiva: até os 50 laudos mais recentes." (`:364`) e os dois links de exportação ficam como estão (guardrails existentes que leem a página: `web/tests/unit/guardrails/rotas-e-autorizacao.test.ts:596-603` exige `laudos\.some\(isLaudoInEvolution\)`; `web/tests/unit/guardrails/sql-e-migrations.test.ts:277` exige `id="evolucao-laboratorial"`; `web/tests/unit/guardrails/ui-e-textos.test.ts:399-406` exige os rótulos de status; nenhum é alterado). Guardrail de fonte novo no teste do AC3 (técnica de `web/tests/unit/paciente-form-idade-exibicao.test.ts:141`: `readFileSync` da página e `assert.match` sobre trechos curtos): contém a linha exata do JSX acima; contém `.limit(PATIENT_LAUDO_WINDOW)` e **não** contém `.limit(50)`; a posição de `<LaudoIlegivelAviso` fica antes de `laudos && laudos.some(isLaudoInEvolution)` no arquivo **e depois** do título "Laudos e Exames" (`:297`) [acréscimo do `@po`: prende o aviso à seção, D1]. A página continua sem o literal `status === 'concluido'` (guardrail existente, `rotas-e-autorizacao.test.ts:607-609`).
- [x] AC5. [**obrigatório**: D3 aceita pelo `@po`; reescrito] Proteção da tabela evolutiva contra laudo concluído ilegível.
  - (a) Função pura `excludeUnreadableLaudos(laudos)` em `web/src/lib/lab/transform-laudo-data.ts`, que devolve os itens **na mesma ordem** sem os que satisfazem `isUnreadableConcluidoLaudo` (AC1). Laudos de outros status passam intactos (a tabela já os ignora por `isLaudoInEvolution`).
  - (b) Na página, a lista entregue a `LabEvolutionTable` (`page.tsx:383-392`) passa a ser `excludeUnreadableLaudos(laudos).map((l) => ({ ... }))`, com o mesmo objeto de hoje (id, created_at, resultado_ia, status, nome_arquivo). Nada mais muda no bloco: `laudos.some(isLaudoInEvolution)` (`:360`) continua decidindo se o bloco aparece (guardrail existente). **Não** mexer em `LabEvolutionTable.tsx` nem no corpo de `transformLaudosToEvolution` (guardrails `rotas-e-autorizacao.test.ts:603,606` leem os dois; a correção da raiz na leitura é da B-37).
  - (c) Teste (`node:test`, no arquivo novo, dados sintéticos): **controle** `assert.throws(() => transformLaudosToEvolution([L]))` para cada um dos dois formatos do item 4 (documenta o defeito com o código de hoje; se um dia deixar de lançar, o teste avisa e o `@qa` reavalia); **correção** com a lista `[legível com creatinina, ilegível items:[null], ilegível observation:{}, erro com resultado_ia nulo]`: `excludeUnreadableLaudos` devolve exatamente os ids literais do legível e do `erro`, nessa ordem, e `transformLaudosToEvolution(excludeUnreadableLaudos(lista), 'canino')` não lança e mostra o valor literal da creatinina do legível (esperado escrito à mão).
  - (d) Guardrail de fonte da página: contém `excludeUnreadableLaudos(laudos).map(` e esse trecho fica depois de `laudos && laudos.some(isLaudoInEvolution)` e antes de `especie={pet.especie}`.
  - (e) Efeito visível declarado (não é regressão): um laudo concluído de texto ou lista (hoje sem valores, mas contado como "exame estruturado" no cabeçalho da tabela, `LabEvolutionTable.tsx:67-73,108`) deixa de ser contado ali; quando o único concluído é ilegível, o bloco abre (botões visíveis) e a tabela mostra o estado vazio "Nenhum exame estruturado ainda" (`LabEvolutionTable.tsx:84-95`), com o aviso logo acima na seção de laudos. Por leitura, não renderizado.
- [x] AC6. **Falha antes, passa depois**, em três tempos com saída registrada na story (padrão da `LAB-FIX-004`, AC7): (i) só os arquivos de teste novos contra a árvore atual: falham ao carregar (exportações e componente inexistentes; registrar a mensagem); (ii) com `isUnreadableConcluidoLaudo`, `countUnreadableLaudos`, `excludeUnreadableLaudos`, `patientLaudosUnreadableNotice` e o componente prontos e a página **ainda sem a ligação**: AC1, AC2, AC3 e AC5(c) passam e os guardrails do AC4 e do AC5(d) reprovam (registrar quais); (iii) página ligada: tudo verde.
- [x] AC7. **Prova por mutação** feita pelo `@dev` e refeita em amostra pelo `@qa`, cada uma aplicada uma a uma, desfeita com `git checkout -- <arquivo>` e com `git status --short` conferido depois, registradas em tabela (mutação, teste que pegou, resultado). Mutações mínimas: Q1 contagem sem o filtro de status; Q2 conta só `resultado_ia` nulo (esquece objeto malformado); Q3 `isStoredResultadoIA` sem a negação; Q4 conta também `{}` (legado legível); Q5 componente renderiza o contêiner com contagem 0; Q6 texto sempre no plural (e sempre no singular); Q7 número da janela escrito fixo no texto, diferente da constante; Q8 `role="alert"` no lugar de `note`; Q9 acréscimo de `aria-live`; Q10 texto com `nome_arquivo` ou `id`; Q11 página passa `laudos.slice(0, 10)` ao componente; Q12 página passa `[]`; Q13 aviso colocado **dentro** do bloco `laudos.some(isLaudoInEvolution)`; Q14 página volta a `.limit(50)`; Q15 `console.error`/`console.log` na contagem ou no componente (AC8); Q16 página volta a entregar `laudos.map(` à tabela (filtro removido); Q17 `excludeUnreadableLaudos` devolve a lista intacta; Q18 `excludeUnreadableLaudos` remove também os legíveis (devolve `[]`); Q19 `excludeUnreadableLaudos` usa `isLaudoInEvolution` em vez do predicado do AC1 (deixa passar os dois formatos que lançam); Q20 `countUnreadableLaudos` e `excludeUnreadableLaudos` com predicados diferentes (a contagem com o do AC1, o filtro só com `resultado_ia` nulo). Qualquer mutação viva: o `@dev` registra por quê e o `@qa` decide.
- [x] AC8. **Sem efeito colateral.** `git diff --name-only` lista só os arquivos da "File List"; nada em `supabase/`, `web/src/app/api/`, `web/src/proxy.ts`, `web/src/lib/server-authorization.ts`, `.github/`, `web/tests/e2e/` (D7), `web/tests/e2e-groups.json` nem `web/tests/unit/guardrails/`; **sem migration** e sem tocar `supabase/migration-integrity.json`; nenhum `console.*` novo (`git diff | grep '^+.*console\.'` vazio); nenhum `skip`, `todo`, `only`, `fixme`, `timeout` ou `retries` de teste novo ou alterado; a única mudança de consulta é `.limit(50)` → `.limit(PATIENT_LAUDO_WINDOW)` (mesmo valor), sem consulta nova (tenancy por `clinic_id` + membership inalterada, invariante 2; nada autorizado por valor do cliente); sem PII em teste, log ou registro (dados sintéticos, invariante 7).
- [x] AC9. Gate de saída na raiz: `npm run lint`, `npm run typecheck` e `npm test` verdes, com a contagem de testes antes e depois registrada (o total cresce pelos testes novos; nenhum teste existente some). Build de produção em `web/` (`NEXT_PUBLIC_SUPABASE_URL=https://example.supabase.co NEXT_PUBLIC_SUPABASE_ANON_KEY=placeholder npm run build`) compilando, como na `LAB-FIX-004`.
- [ ] AC10 [Dono, A-09]. **Pendência nomeada, não bloqueia o Done.** Prova em navegador com sessão e banco reais (job "E2E Authenticated (local)", dormante até `E2E_AUTH_LOCAL_ENABLED=true`, `docs/runbooks/iter-004-ativacao-ci-staging.md`): paciente com um laudo `concluido` de `resultado_ia` ilegível mostra o aviso e com todos legíveis não mostra nada; e a página abre, com o aviso, com um laudo `concluido` de `resultado_ia` `{ extracao_local: { items: [null] } }` (formato que antes derrubava a tabela, D3). Nenhum agente marca este item sem execução real. Precedente: AC18 da `LAB-FIX-003`, AC11 da `LAB-FIX-004`.

## Definição de pronto

AC1 a AC9 marcados com evidência na story (saídas do antes e depois, tabela de mutações, `git diff --name-only`, contagem de testes); AC5 é obrigatório (D3 aceita); AC10 aberto como pendência do dono até a A-09, e isso aparece no registro do `@dev` e no gate do `@qa`. "Coberto" sem execução real não conta.

## Decisões para o @po (cada uma com a recomendação do @sm)

1. **D1, onde o aviso fica: "junto dos botões" ou na seção de laudos?** O plano diz "junto de Baixar CSV/Excel". Fato: os botões só existem quando `laudos.some(isLaudoInEvolution)` (`page.tsx:360`), e um laudo concluído com `resultado_ia` nulo **não** satisfaz isso (item 3). **(A, recomendada)** aviso dentro da seção "Laudos e Exames", acima da lista, fora do bloco: aparece sempre que a contagem é ≥ 1. **(B)** dentro do bloco, junto dos botões: mais perto da ação de baixar, mas some quando o único laudo concluído é um com `resultado_ia` nulo, que é o caso mais certo de estar ilegível. Se o `@po` preferir B, o AC4(c) muda de lugar e o AC3/AC4 ganham um caso "só laudo nulo" declarado como não coberto.
2. **D2, opção do plano: A (servidor) ou B (botão cliente com `fetch`)?** **Recomendação: A.** Prós e contras factuais acima; o B só aparece depois do clique, não vê o caso "tudo descartado" (404 sem cabeçalho) e é um componente novo com download diferente do nativo.
3. **D3, incluir a proteção da tabela evolutiva (AC5)?** Achado novo, reproduzido: a tabela lança com dois formatos ilegíveis (item 4). Se a página cai por isso, o aviso é inútil para esses laudos. **Recomendação: incluir** (poucas linhas, mesma página, mesmo teste, o aviso passa a ser alcançável) com estimativa 0,75 d; alternativa: story própria e esta entrega só o aviso, declarando o risco. Antes de decidir, o `@dev` pode reproduzir na tarefa T1 (só leitura) se a página cai ou só o componente. Não é mudança de regra clínica.
4. **D4, janela de 50 (tela) contra 200 (arquivo).** **Recomendação: aceitar a divergência e dizer "entre os 50 mais recentes" no texto** (a contagem da tela é menor ou igual à do arquivo, item 2). Alternativa: uma consulta própria só dos laudos `concluido` (até 200) com `resultado_ia`, para igualar a contagem; custo: carregar até 200 `resultado_ia` por abertura da página (peso não medido) e consulta nova. A ausência de aviso na tela **não** prova que o arquivo esteja completo; o aviso no arquivo (`LAB-FIX-003`) continua sendo a garantia.
5. **D5, texto do aviso** (literal acima; ajuste de redação é do `@po`/dono; mudar o texto muda só a constante e o teste literal). Pontos para decidir: abrir com "Atenção:"; mencionar "entre os 50 mais recentes"; mencionar a tabela só se D3 for aceita.
6. **D6, semântica: `role="note"` (recomendada), `role="status"` ou `role="alert"`.** Recomendação conferida contra o uso do `/lab` (alert para erro; status para confirmação após ação): aviso persistente do carregamento fica como nota estática, sem região viva. Não conferido com leitor de tela real.
7. **D7, E2E: não escrever nesta story.** Motivo: o único E2E que alcança a ficha do paciente é autenticado (`web/tests/e2e/lab-crud.spec.ts`, grupos com sessão em `web/tests/e2e-groups.json`, dormentes até a A-09) e **não há como criar um laudo com `resultado_ia` ilegível pela interface** (as rotas gravam resultado validado) nem semeadura por serviço nos E2E de laboratório (única ocorrência de `service_role`/`createServiceClient` em `web/tests/e2e` é `mobile-layout.spec.ts`; uso lá não conferido). Um E2E exigiria banco semeado: fica no AC10 para a A-09. A prova de renderização aqui é o harness de componente (AC3). Não é E2E público: a rota é autenticada.
8. **D8, formato que passa na guarda mas derruba a tabela** (`items` que não é lista, item 5). Fora desta story. Proposta de linha de backlog (o `@sm` não edita o plano): "Tabela evolutiva lança com `extracao_local.items` que não é lista (a guarda `isStoredResultadoIA` aceita; `extractLocalEvidence`, `transform-laudo-data.ts:271-273`, chama `.find`): alinhar a guarda ou a leitura, com teste que falha antes. 0,25 d. Depende de B-15." Não conferido se o gravador (RPCs) algum dia produz esse formato.
9. **D9, identificar qual laudo está ilegível** (marca na linha da lista, por exemplo uma etiqueta no lugar de "Estruturado"). O texto do aviso só traz o número, como pedido; a lista mostra só os 10 mais recentes (`page.tsx:325`). **Recomendação: fora**, backlog se o dono quiser; teria de decidir o que a etiqueta diz, e mexe na lista.
10. **D10, estimativa:** 0,5 d (plano) sem D3; 0,75 d com D3 (AC5, Q16). Se passar disso, parar e reportar ao `@po`.

## Validação do @po (Pax, 2026-12-06)

Checklist de 10 pontos (`.claude/rules/story-lifecycle.md:41-54`), por leitura do código em `e72bda6` e uma execução: o achado 3 (item 4) foi **reproduzido** pelo `@po` com script descartável fora do repositório (resultados no item 4). Nenhum teste, build ou página executados.

| # | Ponto | Nota | Observação |
|---|---|---|---|
| 1 | Título claro | 1 | Diz onde (tela do paciente), o quê (aviso) e quando (laudo concluído que não pôde ser lido) |
| 2 | Descrição completa | 1 | Critério idêntico ao da exportação, tabela página × exportação com `arquivo:linha`, cinco consequências; conferidas pelo `@po` (uma correção: filtro de clínica condicional na página) |
| 3 | ACs testáveis | 1 | Literais escritos à mão, HTML `''` no vazio, guardrails de fonte com trecho exato, três tempos, 20 mutações; reforçados (AC2 com janela 7, AC4 com posição na seção, AC5 obrigatório com controle e correção) |
| 4 | Escopo dentro e fora | 1 | File List fechada, AC8 com diretórios proibidos; D2-B, D8, D9 fora |
| 5 | Dependências | 1 | `LAB-FIX-003` Done (PR #43, `48db8b5`, segundo o plano; hash não conferido no `git log` pelo `@po`) |
| 6 | Estimativa | 1 | 0,75 d com teto e regra de parada (D10) |
| 7 | Valor | 1 | Fecha o resto do REQ-001; com a D3, também impede que a ficha caia |
| 8 | Riscos | 1 | Janela, posição, status, divergência de cálculo; o `@po` acrescenta o efeito visível do filtro (AC5e) |
| 9 | Critério de pronto | 1 | AC1 a AC9 com evidência; AC10 nomeado como pendência do dono |
| 10 | Alinhamento com o plano | 0 | O plano pede o aviso "junto de Baixar CSV/Excel" e 0,5 d; a story põe o aviso na seção de laudos (D1) e soma a proteção da tabela (D3, 0,75 d). Desvio justificado e levado ao texto da linha B-15, mas é desvio |

**Nota: 9/10. GO.** Status Draft → Ready.

### Decisões finais

- **D1 → A, aviso na seção "Laudos e Exames", fora do bloco dos botões.** Conferido: o bloco só abre com `laudos.some(isLaudoInEvolution)` (`page.tsx:360`) e `isLaudoInEvolution` é falso para `resultado_ia` nulo (`transform-laudo-data.ts:146-148`; reproduzido), então "junto dos botões" esconderia o aviso justamente no caso mais certo de ilegibilidade.
- **D2 → A, servidor.** O aviso aparece ao abrir a ficha, sem clique, sem consulta nova e sem mudar autorização; a B só avisa depois do download e não vê o 404 sem cabeçalho (`export/route.ts:192-197`).
- **D3 → incluir (AC5 obrigatório).** É o mesmo problema, não escopo novo: a story existe para que quem abre a ficha saiba do laudo ilegível, e dois formatos ilegíveis fazem a tabela lançar no render (reproduzido); sem limite de erro em `src/app/lab/`, a ficha inteira cairia em `src/app/error.tsx` (por leitura) e o aviso nunca apareceria. A proteção usa o mesmo predicado do aviso, fica na página (uma expressão) e não toca componente nem transform.
- **D4 → aceitar a divergência 50/200 e declarar a janela no texto.** O texto diz "entre os 50 laudos mais recentes deste paciente" e não afirma nada fora dela; a ausência de aviso na tela não garante arquivo completo, e o aviso no arquivo (`LAB-FIX-003`) continua sendo a garantia. Consulta própria de até 200 `resultado_ia` por abertura da ficha: recusada (peso não medido, consulta nova).
- **D5 → texto final** no "Comportamento esperado" (singular e plural literais): troca "ilegível" por "não pôde ser lido pelo sistema", diz o que some (tabela e arquivos), que isso não significa exame inexistente e o que fazer; só a contagem, nenhum identificador de laudo.
- **D6 → `role="note"`**, sem `alert`, `status` nem `aria-live` (aviso persistente presente no carregamento). Leitor de tela real: não conferido.
- **D7 → sem E2E nesta story.** Não há como gravar `resultado_ia` ilegível pela interface e o job autenticado está dormente (A-09); a prova em navegador é o AC10.
- **D8 → fora; vira a B-37** (texto abaixo). `items` que não é lista passa na guarda (`json-rpc.test.ts:66`) e lança na tabela (reproduzido); não é "ilegível" pelo critério desta story, então o filtro do AC5 não o cobre de propósito.
- **D9 → fora, sem linha de backlog.** Marcar qual laudo está ilegível muda a lista e exige decidir o rótulo; ninguém pediu. Se o dono quiser, vira linha própria.
- **D10 → 0,75 d.** Passou disso: parar e reportar ao `@po`.

### ACs alterados pelo @po

AC1 (predicado único `isUnreadableConcluidoLaudo` com a constante), AC2 (texto final; casos 2 e -1; caso de janela 7), AC4 (aviso depois do título da seção; página sem literal `'concluido'`), AC5 (reescrito, obrigatório), AC6 (três tempos incluindo AC5), AC7 (Q16 reescrita; Q17 a Q20 novas), AC10 (formato concreto do laudo que derrubava a tabela).

### Mutações que o @qa deve matar por causa do desenho do @po

Q16 a Q20 (AC7), além das de maior risco já apontadas (Q11, Q12, Q13, Q7/Q14). Q20 é a que prova que aviso e tabela usam o mesmo critério.

### Segurança (conferida por leitura)

Nenhuma consulta nova e nenhuma mudança de autorização: a única mudança na consulta é `.limit(50)` → `.limit(PATIENT_LAUDO_WINDOW)` (mesmo valor); nada vem do cliente (o componente recebe a lista do servidor); sem `console.*` novo; sem migration; aviso só com contagem.

### Texto proposto para o plano (`docs/plano-conclusao-2026-12.md`; o `@po` não edita o plano daqui)

- **Linha B-15** (`:75`). Tarefa: "**Story `LAB-FIX-005` (Ready, validada pelo `@po` em 2026-12-06, GO 9/10).** Aviso **na tela** do paciente quando há laudo concluído que não pôde ser lido (resto do REQ-001, decisão D1 da `LAB-FIX-003`). Decidido: aviso fixo renderizado no servidor, na seção "Laudos e Exames" (fora do bloco dos botões, que não abre quando o único laudo concluído não tem resultado), contando os 50 laudos já carregados com `isStoredResultadoIA` e o status `concluido`; o texto declara a janela de 50. Inclui proteger a tabela evolutiva: dois formatos ilegíveis a fazem lançar (reproduzido) e derrubariam a ficha antes do aviso; o mesmo critério tira esses laudos da tabela. Botão cliente com `fetch` descartado." Responsável: "`@sm` `@po` `@dev` `@qa`". Depende: "LAB-FIX-003". Est.: "0,75 d". Pronto quando: "Paciente com laudo concluído ilegível mostra o aviso na tela (singular e plural literais), sem laudo ilegível nada aparece; a ficha não cai com laudo de formato ilegível; teste que falha antes e passa depois; mutações Q1 a Q20 mortas ou justificadas; `lint`, `typecheck` e `test` verdes; prova em navegador pendente do dono (A-09)".
- **Linha nova B-37**: "Tabela evolutiva lança quando `extracao_local.items` não é lista (ex.: texto): a guarda `isStoredResultadoIA` aceita esse formato (`web/tests/unit/json-rpc.test.ts:66`), a exportação o ignora (`Array.isArray`, `web/src/app/api/lab/export/route.ts:142-144`), mas `extractLocalEvidence` (`web/src/lib/lab/transform-laudo-data.ts:271-273`) chama `.find` e a ficha do paciente cai (reproduzido pelo `@po` em 2026-12-06 com função isolada; página não executada). Alinhar a leitura da tabela à da exportação (ou a guarda), sem mudar o que a exportação faz hoje; não conferido se algum gravador produz esse formato (registrado pelo `@po` na validação da `LAB-FIX-005`, D8)" | `@sm` `@po` `@dev` `@qa` | LAB-FIX-005 | 0,25 d | "Teste que falha antes e passa depois com `items: 'x'` na tabela; exportação com o mesmo resultado de antes para esse formato; `lint`, `typecheck` e `test` verdes".

## Tarefas

1. Reproduzir o estado atual, só leitura: rodar o script descartável do item 4 (fora do repositório) e registrar o que lança; se possível ver o comportamento da página com um laudo desses (sem Supabase local, só por leitura de `error.tsx`, se existir; não conferido aqui) — D3, AC5.
2. Ler `node_modules/next/dist/docs/` no que a mudança tocar (a página é componente de servidor assíncrono com `params: Promise<...>`, `page.tsx:30,97`; `web/AGENTS.md` avisa que o Next 16 difere do que se conhece). A mudança só adiciona JSX de servidor e uma constante; nenhuma API do Next é nova. Não conferido por mim: o conteúdo desses docs.
3. Escrever primeiro os testes do AC1, AC2 e AC3 (e o guardrail do AC4) e registrar a falha de carga — AC6(i).
4. Implementar `countUnreadableLaudos`, a constante e `patientLaudosUnreadableNotice`, e o componente; registrar o tempo intermediário — AC1 a AC3, AC6(ii).
5. Ligar na página (import, `.limit(PATIENT_LAUDO_WINDOW)`, linha de JSX, `excludeUnreadableLaudos(laudos).map(` na tabela) — AC4, AC5, AC6(iii).
6. Prova por mutação — AC7.
7. Gates, build, `git diff --name-only` e registro na story — AC8, AC9.

## Testing (como provar, e o que o @qa deve matar)

- **Unitário (`node:test`, `web/tests/unit`)**, lógica pura e componente: arquivo novo `web/tests/unit/lab-laudo-ilegivel-aviso.test.ts` (AC1, AC3, guardrail do AC4) e casos novos em `web/tests/unit/lab-export-selection.test.ts` (AC2). Esperados literais escritos à mão; nunca recalcular o esperado com a fórmula do código (`isStoredResultadoIA` não entra como oráculo do esperado: os formatos ilegíveis são literais no teste).
- **Falha antes, passa depois:** AC6, em dois tempos, com a saída registrada.
- **E2E:** não cabe nesta story (D7). Não existe E2E público da ficha do paciente (rota autenticada). O spec autenticado que alcança a ficha é `web/tests/e2e/lab-crud.spec.ts`, mas não há como produzir `resultado_ia` ilegível pela interface; fica no AC10 (A-09).
- **Mutações para o `@qa` matar:** Q1 a Q20 do AC7. As de maior risco de sobrevivência, pelo desenho: Q13 (aviso dentro do bloco: só o guardrail de ordem a pega), Q11 e Q12 (ligação da página: só o guardrail da linha exata a pega) e Q7/Q14 (janela: só a constante e o guardrail a pegam). Se alguma sobreviver, o `@qa` pede o reforço do teste, não a troca da mutação.
- **Restrições repetidas:** tenancy por `clinic_id` + membership, nada autorizado por valor do cliente; sem PII em logs, eventos ou relatórios; sem migration; nenhum `skip`/`timeout`/`retries` de teste mexido; gate de saída `npm run lint`, `npm run typecheck`, `npm test` verdes na raiz.

## Limites de verificação (declarados)

- **Sem Supabase local** (sem Docker): nenhuma prova de navegador com sessão (AC10, dono, A-09). O aviso renderizado na ficha real, e o que a página faz com laudo de formato ilegível, **não estão provados em navegador**.
- **O que acontece com a página quando a tabela lança** (item 4): não conferido por execução da página; só a função foi executada (pelo `@sm` e pelo `@po`). Por leitura, cai em `web/src/app/error.tsx`.
- **Filtro da tabela (AC5)** provado por função pura e guardrail de fonte, não por renderização da página nem de `LabEvolutionTable`.
- **Contagem da tela ≤ arquivo** (item 2): provado por leitura (subconjunto por ordem e limite); empate de `created_at` e o laudo na borda da janela não foram exercitados.
- Existência, no banco real, de laudo `concluido` com `resultado_ia` ilegível ou nulo: não conferido (herdado da D2 da `LAB-FIX-003`).
- Contraste e leitor de tela reais, celular: não verificados.
- CodeRabbit só existe no WSL do dono: não executado.

## Riscos

- **Falsa segurança pela janela:** a tela sem aviso não garante arquivo completo (D4). Mitigação: texto diz "entre os 50 mais recentes"; o arquivo continua avisando por conta própria.
- **Aviso invisível por posição** (D1) ou **página que cai antes do aviso** (D3). Mitigações: posição fora do bloco; AC5 se aceito.
- **Aviso falso por status:** contar laudo `erro`/`pendente` como ilegível. Mitigação: filtro por `concluido` no AC1 e Q1.
- **Texto lido como erro grave ou como instrução vaga:** diz o que aconteceu, o risco e o que fazer ("confira esses laudos"). O paciente não é identificado.
- **Guardrails de leitura de fonte frágeis a reformatação da página:** usar trechos curtos e estáveis (linha de JSX, `.limit(PATIENT_LAUDO_WINDOW)`).
- **Aviso e tabela com critérios diferentes** (o aviso diz "não aparecem na tabela" e a tabela mostra, ou cai): mitigação do `@po`, predicado único (AC1) e Q20.
- **"Janela evolutiva: até os 50 laudos mais recentes."** (`page.tsx:364`) continua literal e pode divergir de `PATIENT_LAUDO_WINDOW` se alguém mudar a constante; fica como está nesta story (guardrails e AC4(d)); registrado, sem linha de backlog.
- **Divergência dos dois cálculos** (arquivo e tela) com o tempo: ambos usam `isStoredResultadoIA` e `EVOLUTION_LAUDO_STATUS`; Q3/Q4 e o teste do AC1 prendem o critério na tela.

## Fora de escopo

- Qualquer mudança na rota de exportação, nos geradores de CSV/XLSX, em cabeçalhos ou em texto do arquivo (`LAB-FIX-003`), inclusive os achados `REQ-LF3-01` e `TEST-LF3-02` (B-28, B-17).
- Botão cliente com `fetch` que lê `X-Export-Skipped`/`X-Export-Truncated` (D2, opção B).
- Etiqueta por laudo na lista (D9), correção da tabela para `items` que não é lista (D8), correção do dado ilegível ou reprocessamento.
- Qualquer conteúdo clínico, `tfg-calculator.ts`, `iris-staging.ts`, banco, migration, produção, `.github/`, E2E.
- Aviso em outras telas (lista de pacientes, ficha do tutor, página de laudos `.../laudos`): não conferido se a página de histórico completo tem o mesmo cenário.

## Dev Notes (conferido no código, 2026-12-06)

- Página: `web/src/app/lab/pacientes/[petId]/page.tsx`. Consulta de laudos `:154-166` (`.limit(50)` em `:160`, tipo da linha com `resultado_ia: ResultadoIA | null` em `:144-152`, que **mente** para dado ilegível: em execução o campo pode ser qualquer JSON). Lista de 10 em `:325`; bloco evolutivo `:360-393`; botões `:367-380`; tabela `:383-392`.
- Guarda e status: `web/src/lib/lab/transform-laudo-data.ts:114` (`EVOLUTION_LAUDO_STATUS`), `:139-144` (`isStoredResultadoIA`), `:146-148` (`isLaudoInEvolution`).
- Rota de exportação (referência do critério, não alterar): `web/src/app/api/lab/export/route.ts:110-117,129-137,187-190`.
- Textos e constantes de exportação: `web/src/lib/lab/export-selection.ts` (`EXPORT_LAUDO_LIMIT` `:9`, `exportSkippedNotice` `:40`).
- Padrão de componente testado por renderização estática: `web/tests/unit/support/render/render.ts` (`carregarTsx`, `renderizar`), exemplo `web/tests/unit/assinatura-anderflow-componente.test.ts:14`. Nenhum teste do repositório renderiza uma página de servidor assíncrona do `/lab` (`LAB-FIX-004`, D6); por isso o cálculo vive no componente.
- Dados sintéticos: `Pet Sintetico`, `Tutor Sintetico`, `Arquivo Sintetico.pdf`.
- Invariantes tocadas: 2 (tenancy inalterada) e 7 (sem PII). Nenhuma outra.
- Execução dos gates: da raiz, `npm run lint`, `npm run typecheck`, `npm test`.

## Registro do @sm

- Rascunho redigido pelo `@sm` (River) em 2026-12-06 a partir de `docs/plano-conclusao-2026-12.md:75`, da `LAB-FIX-003` (D1 e gate) e do código citado. Modelos de formato: `LAB-FIX-004` e `REL-FIX-009`. Id `LAB-FIX-005` conferido livre em `docs/stories` neste worktree (`ls | grep LAB-FIX` lista 001 a 004).
- `[AUTO-DECISION]` Contagem e texto dentro de um componente de servidor, não na página → o harness de componente existe e a página assíncrona não é renderizável nos testes; assim o comportamento é provado por HTML, e a ligação fica numa linha (reason: lição do TEST-LF4-01).
- `[AUTO-DECISION]` Constante `PATIENT_LAUDO_WINDOW` e `.limit(...)` ligado a ela → evita o "50" do texto divergir do "50" da consulta (reason: a divergência 50/200 já é o ponto fraco desta opção).
- `[AUTO-DECISION]` Texto sem afirmar nada sobre a tabela evolutiva → não verifiquei por renderização o que a tabela faz por formato (reason: Artigo IV, não inventar).
- `[AUTO-DECISION]` Sem E2E → ver D7 (reason: sem caminho de semeadura de dado ilegível e job autenticado dormente).
- **Diferenças entre o texto do plano/da `LAB-FIX-003` e o código:** (1) a página não filtra por status (`page.tsx:154-163`), a contagem precisa filtrar; (2) o bloco dos botões só existe se algum concluído tem `resultado_ia` verdadeiro (`:360`), então "junto de Baixar CSV/Excel" fica invisível no caso nulo; (3) "Baixar CSV/Excel" são dois links separados; (4) as linhas de `page.tsx` citadas na `LAB-FIX-003` (`:156-160`, `:367`, `:370-383`) deslocaram: hoje `:154-163`, `:367-380`; (5) a tabela evolutiva lança com formatos que a guarda reprova (achado novo, item 4).
- Não conferido: execução de qualquer teste da story (em rascunho); renderização real da ficha; se um erro de cliente derruba a página inteira; existência de `error.tsx` aplicável; conteúdo de `node_modules/next/dist/docs/`; empate de `created_at`; legitimidade de laudo `concluido` sem `resultado_ia`; CSP `connect-src` (só relevante à opção B).

## Dev Agent Record (@dev, Dex, 2026-12-06)

Worktree `local/b15`, base `9a59f18`. Commits: `65004b8` test, `57aa261` feat (funções e componente), `746bb9f` feat (página), mais o commit desta atualização da story. Sem push.

**Leitura prévia.** `web/AGENTS.md`; `web/node_modules/next/dist/docs/01-app/01-getting-started/05-server-and-client-components.md` (páginas e componentes são de servidor por padrão; o componente novo não tem `'use client'`) e `10-error-handling.md` (erro de render sobe até o `error.tsx` mais próximo; confirma a leitura do item 4). Nenhuma API do Next nova usada.

**AC6, três tempos (comandos em `web/`, `node --experimental-strip-types --test <arquivo>`):**
- (i) só os testes novos, árvore `9a59f18`: `lab-laudo-ilegivel-aviso.test.ts` → `SyntaxError: The requested module '../../src/lib/lab/transform-laudo-data.ts' does not provide an export named 'countUnreadableLaudos'` (pass 0, fail 1); `lab-export-selection.test.ts` → `SyntaxError: ... export-selection.ts' does not provide an export named 'PATIENT_LAUDO_WINDOW'` (pass 0, fail 1).
- (ii) funções, texto e componente prontos, página sem ligação (`57aa261`): `lab-export-selection` pass 8 / fail 0; `lab-laudo-ilegivel-aviso` pass 11 / fail 2, reprovando só os guardrails: `AC4: a página importa o aviso e a janela, e liga o componente na seção de laudos` (`The input did not match the regular expression /import \{ LaudoIlegivelAviso \} .../`) e `AC5(d): a tabela evolutiva recebe a lista sem os laudos ilegíveis` (`'excludeUnreadableLaudos(laudos).map( na página'`). O controle do AC5(c) (`assert.throws` nos dois formatos) passou, ou seja, a tabela lança com o código de hoje.
- (iii) página ligada (`746bb9f`): os dois arquivos pass 21 / fail 0.

**AC7, mutações** (script descartável fora do repositório; cada uma aplicada sozinha, testes `lab-laudo-ilegivel-aviso`, `lab-export-selection` e `guardrails/rotas-e-autorizacao`, revertida com `git checkout -- <arquivo>`; `git status --short` limpo depois de cada uma):

| Mutação | Aplicada como | Pega por | Resultado |
|---|---|---|---|
| Q1 | predicado sem `status === EVOLUTION_LAUDO_STATUS` | AC1 (outros status, mistura), AC3(a), AC3(c), AC5(c) | morta |
| Q2 | predicado `resultado_ia == null` | AC1 (cada formato, mistura), AC3(c), AC5(c) | morta |
| Q3 | `isStoredResultadoIA` sem a negação | AC1, AC3(a), AC3(c), AC5(c) (7 testes) | morta |
| Q4 | conta também `{}` | AC1 (`{}` → 0, mistura), AC3(a) | morta |
| Q5 | componente devolve `<div role="note" />` com contagem 0 | AC3(a) | morta |
| Q6 | (a) sempre plural; (b) sempre singular | AC2, AC3(b), AC3(d) / AC2, AC3(c) | mortas |
| Q7 | `50` fixo no texto singular no lugar de `${window}` | AC2 (caso janela 7) | morta |
| Q8 | `role="alert"` | AC3(b) | morta |
| Q9 | `aria-live="polite"` acrescentado | AC3(b) | morta |
| Q10 | texto com `id` e `nome_arquivo` | AC3(d) | morta |
| Q11 | página passa `(laudos ?? []).slice(0, 10)` | guardrail AC4 (linha exata) | morta |
| Q12 | página passa `[]` | guardrail AC4 | morta |
| Q13 | aviso movido para dentro do bloco `evolucao-laboratorial` | guardrail AC4 (ordem) | morta |
| Q14 | `.limit(50)` de volta | guardrail AC4 | morta |
| Q15 | `console.error` em `countUnreadableLaudos` | **nenhum teste**; pego pela verificação do AC8 (`git diff \| grep '^+.*console\.'` → 1 linha) | viva nos testes, pega pelo AC8 (é a verificação que o AC8 atribui a ela) |
| Q16 | página volta a `laudos.map(` na tabela | guardrail AC5(d) | morta |
| Q17 | `excludeUnreadableLaudos` devolve a lista intacta | AC5(c) | morta |
| Q18 | `excludeUnreadableLaudos` devolve `[]` | AC5(c) | morta |
| Q19 | filtro por `status === EVOLUTION_LAUDO_STATUS && !resultado_ia` (o critério de `isLaudoInEvolution`) | AC5(c) | morta |
| Q20 | filtro só com `resultado_ia == null`, contagem com o predicado do AC1 | AC5(c) | morta |

**AC8.** `git diff --name-only 9a59f18..HEAD` (antes do commit da story): `web/src/app/lab/pacientes/[petId]/page.tsx`, `web/src/components/lab/LaudoIlegivelAviso.tsx`, `web/src/lib/lab/export-selection.ts`, `web/src/lib/lab/transform-laudo-data.ts`, `web/tests/unit/lab-export-selection.test.ts`, `web/tests/unit/lab-laudo-ilegivel-aviso.test.ts` (mais esta story). `git diff | grep -c '^+.*console\.'` → 0. Nenhum `skip`/`todo`/`only`/`fixme`/`timeout`/`retries` acrescentado (grep vazio). Única mudança de consulta: `.limit(50)` → `.limit(PATIENT_LAUDO_WINDOW)`. `npm run check:migrations` verde (nada em `supabase/`). Dados de teste sintéticos (`Arquivo Sintetico.pdf`, ids `laudo-sintetico-N`).

**AC9.** Da raiz: `npm run lint` exit 0; `npm run typecheck` exit 0; `npm test` exit 0 com **1051 testes, 1051 pass, 0 fail, 0 skipped, 0 todo**, piso de cobertura OK. Base informada pelo lead: 1035 (não reexecutada por mim na `9a59f18`); a diferença de 16 bate com os testes novos (13 no arquivo novo + 3 no `lab-export-selection`). Build: `NEXT_PUBLIC_SUPABASE_URL=https://example.supabase.co NEXT_PUBLIC_SUPABASE_ANON_KEY=placeholder npm run build` em `web/` exit 0 (`Compiled successfully`).

**Medições.** Diff (linhas +/−): `page.tsx` +7/−3; `LaudoIlegivelAviso.tsx` +27; `export-selection.ts` +16; `transform-laudo-data.ts` +22; `lab-export-selection.test.ts` +31; `lab-laudo-ilegivel-aviso.test.ts` +194. Esforço dentro de 0,75 d.

**Decisões e observações.**
- `[AUTO-DECISION]` Tipo dos parâmetros das funções novas e das props do componente: `{ status: string; resultado_ia: unknown }` (genérico em `excludeUnreadableLaudos`) → o dado lido do banco pode ser qualquer JSON (Dev Notes: o tipo da linha "mente") e o componente nem recebe `id`/`nome_arquivo` no tipo (reason: sem identificador no aviso por construção).
- `[AUTO-DECISION]` Posição do aviso: logo depois do cabeçalho da seção "Laudos e Exames" (título e botão "Enviar e estruturar laudo"), antes da lista/estado vazio → D1 (dentro da seção, fora do bloco).
- Estilo: âmbar do padrão citado na story, ícone `AlertTriangle` com `aria-hidden`. Contraste **não conferido** (helper `contrast.ts` não usado); leitor de tela e celular não verificados.
- Q7 aplicada com `50` (valor igual ao da constante): é pega pelo caso de janela 7 do AC2; um número diferente de 50 também seria pego pelos literais com 50.

**Não executado.** Página real em navegador com sessão e banco (AC10, dono, A-09); renderização de `LabEvolutionTable` e da página (AC5(e) só por leitura); contraste calculado; CodeRabbit (só existe no WSL do dono); reexecução de `npm test` na base `9a59f18`.

## QA Results

### Gate do @qa (Quinn), 2026-12-06: CONCERNS (sem bloqueio)

Gate: `docs/qa/gates/LAB-FIX-005-aviso-na-tela-do-paciente-laudo-concluido-ilegivel.yml`. Revisado em `c1b79c2`, base `9a59f18`. O @qa não alterou Status, checkboxes nem ACs (missão limitada a esta seção). Tudo refeito de forma independente, com scripts descartáveis fora do repositório; árvore limpa ao fim.

| Prova | Resultado |
|---|---|
| Antes, tempo (i): testes novos sobre a base `9a59f18` (worktree descartável) | Os dois arquivos falham ao carregar: falta `countUnreadableLaudos` e `PATIENT_LAUDO_WINDOW` (pass 0, fail 1 cada) |
| Tempo (ii): `57aa261` | `lab-laudo-ilegivel-aviso` 11 pass / 2 fail, exatamente os guardrails AC4 e AC5(d); `lab-export-selection` 8/8 |
| Depois: cabeça | Testes alvo + `guardrails/rotas-e-autorizacao`: 50/50 |
| Controle do AC5 na base | `transformLaudosToEvolution` da base lança com `items:[null]` (`reading 'parametro'`) e com `observation:{}` (`reading 'printedUnit'`); nulo e texto não lançam |
| Tabela com legíveis, base × cabeça | Saída idêntica (`JSON.stringify`) para 7 laudos legíveis ou de outros status, com e sem os 5 ilegíveis misturados e filtrados; o filtro tira exatamente os 5 |
| Componente renderizado (0, 1, 3) | 0 → `""` (inclusive legíveis, `{}`, `items:'x'` e ilegíveis em outros status); 1 → `role="note"` + texto singular literal; 3 → plural literal; sem `alert`/`status`/`aria-live`; sem id, nome de arquivo nem tipo de exame |
| Contraste (helper `contrast.ts`, tokens reais) | Claro 6,83:1; escuro 9,88:1 (composição em sRGB, aproximação) |
| Mutações (30) | 26 mortas: Q1 a Q14, Q16 a Q20, Q5b, Q7a, Q7c, Q12b, QT1, QT2, QX3. Vivas: Q7b (“50” fixo só no plural), Q15 (`console.error`, só o grep do AC8 pega), QX1 (`{false && <linha exata>}`), QX2 (`className="hidden"`) |
| Gate de saída | `lint` 0, `typecheck` 0, `npm test` 1051/1051 com piso OK; base 1035/1035 (refeita pelo @qa); nenhum nome de teste da base sumiu; `check:migrations` PASS |
| Escopo e invariantes | Diff só na File List; única mudança de consulta `.limit(50)` → `.limit(PATIENT_LAUDO_WINDOW)`; 0 `console.` e 0 `skip`/`only`/`timeout`/`retries` novos; guardrail do literal `'concluido'` continua valendo (QX3 morta) |

**Achados.**
- **EVID-LF5-01 (medium, open, dono):** a ficha real não foi vista; o aviso na página e a ficha que não cai estão provados só por função, componente isolado e guardrail de fonte. AC10 na A-09.
- **TEST-LF5-01 (low, open):** o caso de janela 7 só existe no singular; “50” fixo no texto plural passa (Q7b). Correção sugerida ao @dev: uma asserção `patientLaudosUnreadableNotice(2, 7)` contra o literal plural. Não bloqueia.
- **TEST-LF5-02 (low, accepted):** a ligação página → aviso é guardrail de texto; burlas deliberadas (QX1, QX2) passam. As formas naturais morrem.
- **TEST-LF5-03 (low, accepted):** `console.*` nesses arquivos só é barrado pelo grep do AC8 no momento da entrega (sem regra `no-console`). Suficiente para esta story; guardrail opcional.
- **INFO-LF5-04 (info):** contraste e `role="note"` conferidos.

**Números do @dev.** Batem: 1051 testes (16 novos), três tempos, Q1 a Q20 como registradas. A base 1035, que o @dev não refez, foi confirmada pelo @qa. A nota sobre a Q7 (“um número diferente de 50 também seria pego”) vale só para o singular (TEST-LF5-01).

**Não executado.** AC10 (página com sessão e banco); renderização da página e de `LabEvolutionTable`; build de produção (registro do @dev); leitor de tela, celular e navegador; CI da branch; CodeRabbit (só no WSL do dono).

**Próximos passos.** Orquestrador: Status → Done (CONCERNS permite) e plano/STATUS.md; depois do merge, as anotações de `closures_for_origin_gates` no gate da `LAB-FIX-003` (REQ-001-UI) e da ITER-004 (REQ-001). @dev, opcional: TEST-LF5-01. Dono: AC10 na A-09.

## File List

| Arquivo | Mudança |
|---|---|
| `web/src/lib/lab/transform-laudo-data.ts` | `isUnreadableConcluidoLaudo`, `countUnreadableLaudos` e `excludeUnreadableLaudos` ao lado de `isLaudoInEvolution` |
| `web/src/lib/lab/export-selection.ts` | `PATIENT_LAUDO_WINDOW` e `patientLaudosUnreadableNotice(count, window)` |
| `web/src/components/lab/LaudoIlegivelAviso.tsx` | novo, componente de servidor, `role="note"`, `null` com contagem 0 |
| `web/src/app/lab/pacientes/[petId]/page.tsx` | import, `.limit(PATIENT_LAUDO_WINDOW)`, linha de JSX fora do bloco evolutivo; `excludeUnreadableLaudos(laudos).map(` na lista da tabela |
| `web/tests/unit/lab-laudo-ilegivel-aviso.test.ts` | novo: AC1, AC3, AC5, guardrails do AC4 e do AC5(d) |
| `web/tests/unit/lab-export-selection.test.ts` | AC2: `PATIENT_LAUDO_WINDOW` = 50; literais de `count = 0, -1` (null), `1` (singular), `2`, `3` (plural) com janela 50 e `count = 1` com janela 7 |
| `docs/stories/LAB-FIX-005.aviso-na-tela-do-paciente-laudo-concluido-ilegivel.md` | status, checkboxes, File List, Dev Agent Record, Change Log |

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-06 | 0.1 | Rascunho criado a partir do item B-15 do plano e da decisão D1 da `LAB-FIX-003`. Status: Draft. Decisões D1 a D10 para o `@po`; achado novo da tabela evolutiva (D3) e divergência 50/200 (D4) declarados | @sm (River) |
| 2026-12-06 | 0.2 | Validada pelo @po: GO 9/10. Achado 3 reproduzido pelo @po (script fora do repositório). D1 = A (seção de laudos), D2 = A (servidor), D3 aceita (AC5 obrigatório, predicado único, `excludeUnreadableLaudos` na página), D4 janela declarada no texto, D5 texto final, D6 `role="note"`, D7 sem E2E, D8 fora (B-37), D9 fora, D10 0,75 d. AC1, AC2, AC4, AC5, AC6, AC7 (Q16 a Q20), AC10 ajustados; correção do filtro de clínica condicional na página; texto da linha B-15 e da B-37. Status: Draft → Ready | @po (Pax) |
| 2026-12-06 | 0.3 | Implementada: `isUnreadableConcluidoLaudo`, `countUnreadableLaudos`, `excludeUnreadableLaudos`, `PATIENT_LAUDO_WINDOW`, `patientLaudosUnreadableNotice`, `LaudoIlegivelAviso` e ligação na ficha; AC1 a AC9 com evidência no Dev Agent Record (três tempos, Q1 a Q20, 1051 testes, build); AC10 aberto (dono, A-09). Status: Ready → InReview | @dev (Dex) |
| 2026-12-06 | 0.5 | Gate do @qa: CONCERNS sem bloqueio (`EVID-LF5-01` medium, do dono; `TEST-LF5-02` e `TEST-LF5-03` low aceitos). `TEST-LF5-01` fechado antes do PR com a asserção do plural com janela 7 (mutação Q7b passa a morrer). PR #63 mesclado (`a4aca4e`); CI do PR: run `47677068741` (`pull_request`, cabeça `6d240c8`, tentativa 1): 12 jobs success e 1 skipped; "E2E Public" 174 passed e 4 skipped, os três "E2E Smoke" 3 passed cada, sem teste instável nem repetido; nenhum artefato `playwright-*`. CI do `main` depois do merge, run `47677770188` (push, `a4aca4e`, tentativa 1): todo verde, "E2E Public" 174 passed e 4 skipped e os três "E2E Smoke" 3 passed cada, sem teste repetido; Vercel no commit: *Deployment has completed*. Anotações coladas nos gates da `LAB-FIX-003` (REQ-001-UI) e da `ITER-004` (REQ-001). Status: Done, com o AC10 pendente do dono | orquestrador (@devops) |
