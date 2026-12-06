# LAB-FIX-012 — Tabela evolutiva não cai com `extracao_local.items` que não é lista (a leitura da tabela passa a ser a da exportação)

**Status:** Draft
**Tipo:** correção de leitura defensiva (SDC) · **Data:** 2026-12-06 · **Validação:** pendente (`@po`)
**Origem:** item **B-37** de `docs/plano-conclusao-2026-12.md:97` ("Tabela evolutiva lança quando `extracao_local.items` não é lista (ex.: texto) ... Alinhar a leitura da tabela à da exportação (ou a guarda), sem mudar o que a exportação faz hoje; não conferido se algum gravador produz esse formato"; critério do plano: "Teste que falha antes e passa depois com `items: 'x'` na tabela; exportação com o mesmo resultado de antes para esse formato; `lint`, `typecheck` e `test` verdes"). Nasceu da decisão **D8** da `LAB-FIX-005` (`docs/stories/LAB-FIX-005.aviso-na-tela-do-paciente-laudo-concluido-ilegivel.md`, "Levantamento" item 5 e "Decisões do @po", D8), que deixou esse caso fora de propósito.
**Executor:** @dev · **Gate:** @qa · **Estimativa:** P, 0,25 dia (a do plano). Sem banco, sem migration, sem mudança de tela, sem E2E.
**Dependência:** `LAB-FIX-005` (Done, está no `main`). Árvore do levantamento: `origin/main` em `11df9b1`.

## Problema

A ficha do paciente (`/lab/pacientes/[petId]`) monta a tabela evolutiva a partir de `laudos_pdf.resultado_ia`. Dois leitores do mesmo JSON não concordam sobre `extracao_local.items`:

| Quem | Onde | O que faz quando `items` não é lista |
|---|---|---|
| Exportação | `web/src/app/api/lab/export/route.ts:155-157` | `Array.isArray(result.extracao_local?.items) ? new Map(...) : new Map()`: ignora a evidência local e exporta o valor |
| Tabela evolutiva | `web/src/lib/lab/transform-laudo-data.ts:293-295` (`extractLocalEvidence`) | `result.extracao_local?.items.find(...)`: **lança `TypeError`** |
| Guarda | `web/src/lib/lab/transform-laudo-data.ts:139-144` (`isStoredResultadoIA`) | aceita (`true`) tudo que não é `items` em lista, e fixa isso em `web/tests/unit/json-rpc.test.ts:66` |

A guarda foi escrita para o que faria a **exportação** lançar (`isStoredResultadoIA` só olha o item quando `items` é lista); a tabela lê o mesmo campo sem essa checagem. A `LAB-FIX-005` protegeu a tabela contra o que a guarda recusa (`excludeUnreadableLaudos`) e deixou de fora o que a guarda aceita e a tabela não aguenta.

### Reprodução por execução (2026-12-06, árvore `11df9b1`, Node 22.23.5)

Script e teste temporários fora do repositório (`/tmp/claude-0/s/414586641564/scratchpad/sm-b37/`), importando os módulos reais de `web/src`. Comando: `node --experimental-strip-types repro.ts`. Laudo sintético concluído com `bioquimica.creatinina = 2.1`, `data_coleta = '2025-09-30'` e o `extracao_local` da coluna "formato".

| Formato (`extracao_local`) | `isStoredResultadoIA` | `transformLaudosToEvolution` | Exportação CSV (rota real, fake de banco) |
|---|---|---|---|
| `items: 'x'` | `true` | **lança** `TypeError: result.extracao_local?.items.find is not a function` (`transform-laudo-data.ts:294`) | 200, linha `2025-09-30,Bioquímica Renal,Creatinina,"2,1",mg/dL,,,—,canino,...`, sem `X-Export-Skipped` |
| `items: 7` | `true` | lança (mesmo erro) | 200, mesma linha |
| `items: true`, `false`, `0`, `''` | `true` | lançam (mesmo erro) | não executado nesses quatro (a leitura é a mesma `Array.isArray`) |
| `items: null` | `true` | **lança** `TypeError: Cannot read properties of null (reading 'find')` (`:294`) | 200, mesma linha |
| `items: {}` | `true` | lança (`.find is not a function`) | 200, mesma linha |
| `items` ausente (`{ reviewed: true }`) | `true` | **lança** `TypeError: Cannot read properties of undefined (reading 'find')` (`:294`) | 200, mesma linha |
| `extracao_local: 'x'` | `true` | **lança** `Cannot read properties of undefined (reading 'find')` (`:294`) | 200, mesma linha |
| `extracao_local: 7`, `true` ou `[]` | `true` | lançam (mesmo erro) | 200, mesma linha (`7`, `true` e `[]` executados) |
| `extracao_local: null` | `true` | **não lança**: linha com 2,1 | 200, mesma linha |
| `items: []` | `true` | não lança: linha com 2,1 | 200 |
| `items: [{ parametro: 'creatinina', valor: 2, unidade: 'mg/dL', ref_min: null, ref_max: null }]` | `true` | não lança: linha com `unit: 'mg/dL'`, `referenceStatus: 'not_classified'` | 200 |
| `items: [null, 'x', 1]` | `false` | lança (`Cannot read properties of null (reading 'parametro')`, `:294`), mas a página filtra antes (`excludeUnreadableLaudos`) | 404 "Nenhum resultado pôde ser exportado: 1 laudo concluído ... não pôde ser lido" (descartado e avisado, `LAB-FIX-003`/`LAB-FIX-010`) |

Resultado: **o defeito é mais largo que `items: 'x'`**. Qualquer `extracao_local` presente que não seja objeto com `items` em lista derruba a tabela: `items` de qualquer tipo que não seja lista (texto, número, booleano, `null`, objeto, **ausente**) e `extracao_local` que não seja objeto (texto, número, booleano, lista). `isStoredResultadoIA` devolve `true` para todos (`:142`: `if (!isPlainRecord(localExtraction) || !Array.isArray(localExtraction.items)) return true`), e a exportação trata todos como "sem evidência local", com o valor exportado e o status "indisponível" (`—`).

Os demais campos que `transformLaudosToEvolution` e `extractResultValue` leem **não** derrubam a tabela com formato torto (executado, mesmo script): `unidades` texto, número ou `null`; `serie_vermelha` texto ou `null`; `bioquimica` `null` ou lista; `laboratorio` número; `data_coleta` número; item sem `parametro`. `extractResultValue` usa `?.` e `finiteLabNumber`, e o laço do cabeçalho só usa `laudo.resultado_ia?.laboratorio`. Um único ponto lança: `extractLocalEvidence`. (Item com `observation.reference: null` também lança em `:341`, mas a guarda já o recusa e a página o filtra: é o caso do AC5(c) da `LAB-FIX-005`, não deste.)

### Efeito para a pessoa usuária (por leitura e por renderização)

- `LabEvolutionTable` (`'use client'`) chama `transformLaudosToEvolution` dentro de `useMemo` **durante o render** (`web/src/components/lab/LabEvolutionTable.tsx`), e a página a renderiza no servidor (`pacientes/[petId]/page.tsx:387`) quando algum laudo satisfaz `isLaudoInEvolution` (`:364`). O erro sobe na renderização da página.
- **Conferido por execução:** `renderToStaticMarkup` do componente real (suporte `tests/unit/support/render/render.ts`) com um laudo `items: 'x'` **lança** `result.extracao_local?.items.find is not a function`; sem `extracao_local`, o mesmo componente renderiza e contém "Creatinina". Script em `sm-b37/render.test.ts` (fora do repositório). A página inteira não foi executada.
- **Por leitura (não executado):** não há `error.tsx` em `web/src/app/lab/`; o único é `web/src/app/error.tsx` (boundary do segmento raiz, que fica por dentro do `layout` raiz e por fora de `app/lab/layout.tsx`). Pela convenção do Next, a ficha inteira (dados do paciente, lista de laudos, aviso de ilegível, formulário de exame manual, botões de exportação) é trocada pela tela "Algo deu errado" para **qualquer** pessoa que abra a ficha desse paciente, enquanto o laudo estiver lá. O laudo só sai da tabela se mudar de status ou sair da janela de 50 (`PATIENT_LAUDO_WINDOW`). O log do boundary traz só `digest` e tipo do erro (`error.tsx`), sem dado clínico.
- A exportação do mesmo paciente **funciona** e exporta o valor: quem abrir `/api/lab/export` diretamente obtém o dado que a ficha esconde.

### Algum gravador produz esse formato? (levantamento por leitura, `11df9b1`)

**Nenhum caminho de escrita do repositório produz `items` não-lista nem `extracao_local` não-objeto.** Só chega por dado antigo ou escrita direta no banco.

| Caminho | Evidência | Pode produzir o formato? |
|---|---|---|
| Revisão local e lançamento manual (os únicos que gravam `extracao_local`) | `buildReviewedLocalResult` (`web/src/lib/lab/local-extraction/reviewed-result.ts:231-262`) monta `items: payload.items.map(...)`; o validador `parseReviewedLocalExtractionPayload` (`:140-143`) exige `Array.isArray(body.items)` com 1 a 25 itens; usado por `api/laudos/[id]/results-local/route.ts:155` e `api/lab/pacientes/[petId]/exames-manuais/route.ts:101` | **Não** (sempre lista, não vazia) |
| RPCs `save_local_laudo_result` e `create_manual_lab_exam` | `supabase/migrations/20261201120300_iter002_review_and_transactional_results.sql:250` e `:412` só exigem `jsonb_typeof(p_result) = 'object'` e tamanho ≤ 262144; **não validam `extracao_local`**. Grant só para `service_role` (`:600-602`, `:633-635`) | Só um chamador com `service_role` que pule as rotas (nenhum no repositório) |
| IA (`parse-laudo` → `finalize_laudo_ia`) | `supabase/functions/parse-laudo/index.ts:333-334`: schema com `additionalProperties: false` e sem `extracao_local`; `contracts.ts:254-259` recusa chave desconhecida | **Não** |
| Revisão da IA (`api/laudos/[id]/review/route.ts:113` → `confirm_laudo_ia_review`) | `applyAiReview` (`web/src/lib/lab/ai-review.ts:286`) só copia as 9 chaves do contrato; a RPC recusa chave de topo fora da lista (`20261201120500_iter002_review_fixes.sql:769-830`, `invalid_reviewed_result`) | **Não** (`extracao_local` nem passa) |
| Cliente autenticado direto no PostgREST | `REVOKE INSERT, UPDATE, DELETE ON public.laudos_pdf FROM authenticated` (`20261118120000_security_audit_total_hardening.sql:143`; `20260823234842_sprint0_security_forward_hardening.sql:372`) | **Não** |
| Dado gravado antes das validações atuais, SQL manual, restauração de backup | não há como ver pelo repositório | **Não conferido** (exige consulta em produção) |

Ou seja, o risco é de **dado legado ou escrita direta**, não de fluxo normal. O gatilho é raro, mas o efeito é grande (ficha inteira fora do ar para aquele paciente, sem saída pela tela), e a correção é de uma expressão.

## Valor

A ficha do paciente deixa de depender de um formato que nenhum gravador do repositório produz mas que a guarda aceita e que dado antigo ou escrita direta pode conter. A tabela passa a ler `extracao_local` com a mesma regra da exportação, e o valor clínico (que a exportação já entrega) volta a aparecer na tela. Nenhum dado é alterado, apagado ou "consertado".

## Opções para o @po

| Opção | O que muda | Efeito na exportação | Efeito na tela | Custo |
|---|---|---|---|---|
| **A. Corrigir a leitura da tabela (recomendada)** | `extractLocalEvidence` só chama `.find` quando `extracao_local?.items` é lista (a mesma expressão da exportação) | nenhum (nem arquivo tocado) | o laudo entra na tabela com o valor e a unidade de `unidades`, **sem** unidade/faixa da evidência local, igual à exportação | 0,25 d |
| B. Endurecer a guarda | `isStoredResultadoIA` passa a recusar `items` que não é lista (e `extracao_local` que não é objeto) | **muda**: esses laudos passam a ser descartados e avisados ("não puderam ser lidos"), onde hoje exportam o valor; o teste `json-rpc.test.ts:66` e o contrato do `LAB-FIX-005` mudam | o laudo some da tabela e entra no aviso de ilegível | 0,5 d; **contraria** a restrição do plano ("sem mudar o que a exportação faz hoje") e esconde um valor que hoje sai no arquivo |
| C. As duas | A e B | muda (como B) | A e B | 0,5 d |
| D. Aceitar por escrito (WAIVED) | nenhum código | nenhum | ficha cai se o formato existir | 0 |

### Recomendação: A

É a única que cumpre a restrição do plano (exportação intacta), preserva o dado (a exportação já o entrega) e mexe em uma expressão de uma função privada. B transforma "valor legível em seção estruturada, evidência local torta" em "laudo ilegível", o que apaga da tabela e do arquivo um valor clínico que hoje aparece, e faz a exportação mudar de resultado. D é defensável só se o `@po` considerar o formato inalcançável; os fatos acima (nenhum gravador do repositório, mas guarda que o aceita, dado antigo possível, efeito de ficha inteira) pesam contra.

## Comportamento esperado (opção A)

1. `extractLocalEvidence(result, key)` devolve `undefined` quando `result.extracao_local?.items` não é lista (qualquer formato da tabela de reprodução) e continua devolvendo o item da lista, como hoje, quando é lista. Mesmo critério `Array.isArray` da exportação.
2. Para os formatos não-lista, a linha da tabela sai **igual à de um laudo sem `extracao_local`**: `{ laudoId, date, value }` e, se existir `unidades[key]`, `unit` dessa fonte; sem `referenceMin`, `referenceMax`, `referenceSource` nem `referenceStatus`. Isso casa com a exportação do mesmo laudo (valor igual, unidade de `unidades` ou vazia, status "indisponível").
3. `isStoredResultadoIA`, `excludeUnreadableLaudos`, `countUnreadableLaudos`, a página, `LabEvolutionTable`, a rota de exportação e `export-*.ts` **não mudam**.
4. A leitura de item malformado dentro de lista (`[null]`, `observation: {}`) **continua lançando** na função da tabela; a proteção continua sendo o filtro da página (a `LAB-FIX-005`, AC5(c), exige esse controle).

## Critérios de Aceitação (opção A)

Formatos "não-lista" (lista **F**, uma fixture única): `items` igual a `'x'`, `7`, `true`, `null`, `{}` e ausente; `extracao_local` igual a `'x'`, `7`, `true` e `[]`. Dados sintéticos; valor esperado da creatinina `2.1`, data `30/09/2025`.

1. **AC1 (a tabela não lança):** para cada formato de **F**, `transformLaudosToEvolution([laudo concluído], 'canino')` não lança e devolve o grupo "Bioquímica Renal" com uma linha `creatinina` cujo único valor tem `value === 2.1` e `date === '30/09/2025'`. Esperado literal, escrito à mão (a guarda não é oráculo).
2. **AC2 (a linha é a de um laudo sem evidência local):** para cada formato de **F**, o objeto do valor é `deepEqual` a `{ laudoId, date: '30/09/2025', value: 2.1 }` sem `unidades`, e a `{ laudoId, date: '30/09/2025', value: 2.1, unit: 'mg/dL' }` com `unidades: { creatinina: 'mg/dL' }`; nenhuma chave `referenceMin`, `referenceMax`, `referenceSource` ou `referenceStatus`.
3. **AC3 (controle positivo: lista segue funcionando):** com `items` em lista válida, a evidência continua sendo lida como hoje: `unit` da `observation.measurement.printedUnit` (ou de `unidade`), `referenceMin`/`referenceMax`, `referenceSource: 'laboratory'` quando a fonte é `laboratory_report` e `referenceStatus` da avaliação; e `items: []` dá a linha sem evidência. Dois casos literais (com e sem `observation`), `deepEqual` do valor inteiro. (Mata a mutação que devolve `undefined` sempre.)
4. **AC4 (o componente não lança):** `renderizar(LabEvolutionTable, { laudos: [laudo com formato de F], especie: 'canino' })` (suporte `tests/unit/support/render/render.ts`) não lança e o HTML contém "Creatinina" e "30/09/2025"; um controle com `items` em lista continua renderizando. Para o formato `items: 'x'` o teste **falha antes** (reproduzido: `result.extracao_local?.items.find is not a function`).
5. **AC5 (a exportação não muda; teste de caracterização):** com a rota real e o fake de banco (`api-handlers-lab.test.ts`, mesmo padrão de `laudoRow`), para cada formato de **F**: `GET /api/lab/export?format=csv` responde 200, o CSV contém exatamente a linha `2025-09-30,Bioquímica Renal,Creatinina,"2,1",mg/dL,,,—,canino,Lab Sintetico,bioquimica`, **sem** cabeçalho `x-export-skipped`, sem `_parcial` no nome do arquivo, sem aviso no corpo e sem linha de log. Mais o par `items: [null, 'x', 1]`: 404 com o texto existente de `exportSkippedEmptyMessage` (1 laudo, nenhum legível). **Esses testes são escritos e executados contra `origin/main` sem a correção e passam; passam igual depois** (registrar as duas saídas no Dev Agent Record). `git diff` não toca `web/src/app/api/lab/export/` nem `web/src/lib/lab/export-*.ts`.
6. **AC6 (paridade tabela e exportação):** para cada formato de **F**, o número que a tabela mostra para a creatinina (AC1) é o mesmo que a exportação grava (`2,1`), e o texto da unidade é o mesmo (`mg/dL` do `unidades`). A fixture de **F** é **uma só**, em arquivo de suporte compartilhado pelos dois testes (tabela e exportação), para que um formato novo entre nos dois ao mesmo tempo. Os dois testes ficam em arquivos separados porque os hooks de módulo da renderização e da rota são diferentes.
7. **AC7 (o resto não afrouxa):** `lab-laudo-ilegivel-aviso.test.ts` passa **sem edição**, em particular o AC5(c) "controle" (`:144-147`), que exige que `transformLaudosToEvolution` lance para `items: [null]` e para `observation: {}`; `json-rpc.test.ts:62-90` passa sem edição (a guarda segue aceitando `items: 'x'`); `production-safety.test.ts` e `iter002-laudo-ia-flow.test.ts` passam sem edição. `git diff` não toca `isStoredResultadoIA`, `excludeUnreadableLaudos`, `countUnreadableLaudos`, a página, `LabEvolutionTable.tsx`, `supabase/` nem `web/tests/coverage-floor.json`.
8. **AC8 (nenhum dado mexido, sem PII):** a correção só lê; nenhum `console.*`, `throw`, `try/catch` nem gravação novos. Um teste captura `console.log/warn/error` durante as chamadas de AC1 e confirma que nada foi escrito. Fixtures só sintéticas ("Lab Sintetico", `IDS` do harness); nenhum nome real, UUID real, texto de laudo ou caminho de storage.
9. **AC9 (falha antes, passa depois):** o `@dev` registra no Dev Agent Record a saída de `npm test` com os testes de AC1, AC2 e AC4 **falhando** contra o código sem a mudança (`TypeError: ... .find is not a function` ou `Cannot read properties of ... (reading 'find')`) e **passando** depois; e a saída dos testes de AC5 verde nos dois momentos.
10. **AC10 (gate e cobertura):** da raiz, `npm run lint`, `npm run typecheck`, `npm test` e `npm run check:migrations` verdes; o piso de `web/tests/coverage-floor.json` respeitado: `src/lib/**` 93/92/92 e `src/app/api/**` 91/84/94. A mudança fica em `src/lib/lab/transform-laudo-data.ts`, **sem função nova**; o ramo novo tem teste que o executa nos dois sentidos (lista e não-lista). O `@dev` registra a cobertura dos dois escopos antes e depois.
11. **AC11 (mutações, registro no Dev Agent Record):** ver "Mutações", cada uma derrubando ao menos um teste; mutação que sobreviver vira teste novo ou é declarada equivalente.

## Tarefas

- [ ] **1. Fixture compartilhada.** Criar `web/tests/unit/support/laudo-items-nao-lista.ts` com a lista **F** (rótulo e valor de `extracao_local`) e um construtor de laudo sintético; conferir que o glob de `npm test` não trata arquivo de `support/` como teste (`scripts/lib/unit-test-discovery.mjs`).
- [ ] **2. Testes da tabela, vermelhos** (AC1 a AC4, AC7, AC8), em `web/tests/unit/lab-evolucao-items-nao-lista.test.ts`: função pura e `LabEvolutionTable` renderizado. Rodar contra o código sem a mudança e guardar a saída (AC9).
- [ ] **3. Caracterização da exportação** (AC5, AC6) em `web/tests/unit/api-handlers-lab.test.ts` (já tem `laudoRow`, `exportPet`, `doExport`), usando a fixture da tarefa 1. Rodar **antes** da correção: tem de passar (AC5).
- [ ] **4. Correção.** Em `transform-laudo-data.ts:293-295`, `extractLocalEvidence` lê `result.extracao_local?.items`, e só chama `.find` se for lista (`Array.isArray`), como `route.ts:155-157`. Comentário curto dizendo que o critério é o da exportação e que a guarda aceita esse formato de propósito. Sem `try/catch`, sem função nova.
- [ ] **5. Verde, mutações e gate** (AC9 a AC11): rodar tudo, registrar antes e depois, mutações M1 a M9, gate da raiz, cobertura.
- [ ] **6. Story.** Marcar checkboxes, File List, Change Log; o `@qa` registra o gate.

## Mutações que `@dev` e `@qa` devem matar (AC11)

| # | Mutação | Teste que deve cair |
|---|---|---|
| M1 | Voltar `extractLocalEvidence` ao original (`result.extracao_local?.items.find`) | AC1, AC2, AC4 |
| M2 | Trocar `Array.isArray(items)` por `items != null` | AC1 (`'x'`, `7`, `true`, `{}`) |
| M3 | Trocar por `typeof items === 'object'` | AC1 (`{}`, `null`) |
| M4 | Devolver `undefined` sempre (descartar a evidência também quando é lista) | AC3 e os testes existentes de unidade/faixa (`production-safety.test.ts`, `iter002-laudo-ia-flow.test.ts`) |
| M5 | Envolver a leitura inteira em `try/catch` e devolver `undefined` (esconde também o item malformado) | AC7 (controle da `LAB-FIX-005`, `items: [null]` deixa de lançar) |
| M6 | Tirar o `?.` de `extracao_local` (`result.extracao_local.items`) | AC1 com `extracao_local: null` e os testes de laudo sem `extracao_local` |
| M7 | Na correção, ler só `items` e esquecer o caso `extracao_local` não-objeto (`'x'`, `7`, `true`, `[]`) | AC1 nesses quatro |
| M8 | Fazer a linha dos formatos de F perder a unidade de `unidades` (devolver `{}` em vez do ramo `unidades`) | AC2 (com `unidades`) |
| M9 | Endurecer a guarda para recusar `items` não-lista (a opção B) | `json-rpc.test.ts:66` e AC5 (a exportação passa a descartar e avisar) |
| M10 | Na exportação, trocar `Array.isArray` por `items != null` | AC5 com `items: 'x'` (a exportação passa a lançar) |

## Fora de escopo

- Corrigir, apagar, reprocessar ou marcar qualquer laudo já gravado; auditoria de produção (ver D5).
- Mudar `isStoredResultadoIA`, a página, `LabEvolutionTable`, `excludeUnreadableLaudos`, o aviso de ilegível (`LAB-FIX-005`) ou a exportação (código, textos, avisos, logs).
- Tolerar item malformado **dentro** de lista (`[null]`, `observation` incompleta): continua tratado pela guarda e pelo filtro da página; o controle da `LAB-FIX-005` (AC5(c)) exige que a função lance.
- Compartilhar um helper entre a tabela e a exportação (ver D3); tocar a rota de exportação.
- `LaudoUploader.tsx:70` (`result.extracao_local.items.find`), mesmo padrão: lê o resultado montado no navegador (`setResult(localResult)`, `:733`) ou devolvido pela revisão da IA (`:777`), não o `resultado_ia` lido do banco. Não conferido a fundo; não é parte desta story.
- Aviso na tela quando a tabela ignora a evidência local de um laudo (ver D2).
- E2E (a mudança é função pura mais renderização estática).

## Riscos

1. **Valor sem unidade ou sem faixa na tela.** Com evidência local ilegível, a linha sai sem `unit` (se não houver `unidades`) e sem classificação, e a tela já diz "registros sem evidência permanecem sem classificação". A pessoa não é avisada de que havia uma evidência torta. Igual à exportação de hoje. Se isso for inaceitável, é a D2.
2. **Dois leitores da mesma regra.** Tabela e exportação continuam com expressões separadas; só o teste de paridade (AC6) impede nova divergência. Alternativa na D3.
3. **Cobertura.** `src/lib/**` tem folga pequena (piso 93/92/92; última medida no CI do PR #73: 94,06 / 93,30 / 93,97): o ramo novo precisa dos dois sentidos testados; sem função nova.
4. **Dado clínico exibido a partir de seção estruturada sem evidência.** O valor vem de `bioquimica`/`serie_*`, que `extractResultValue` já lê com `finiteLabNumber`; a correção não amplia o que é exibido além do que a exportação já entrega.
5. **Falso conforto do teste de renderização.** `renderToStaticMarkup` cobre o primeiro render; a ficha inteira e o `error.tsx` não são executados (limite declarado).

## Decisões abertas para o @po (propostas do @sm)

- **D1 — Onde corrigir.** (A) só a leitura da tabela; (B) só a guarda; (C) as duas; (D) aceitar por escrito. **Recomendo A** (tabela acima): cumpre "sem mudar o que a exportação faz", preserva o valor, uma expressão. B e C mudam a exportação (laudo passa a ser descartado e avisado) e o contrato da `LAB-FIX-005`.
- **D2 — O que mostrar quando o laudo tem `items` ilegível.** (A) nada além do valor, como a exportação faz hoje (a exportação não avisa nesse formato porque o laudo é "legível" para a guarda); (B) além disso, um aviso na ficha dizendo que "N laudo(s) têm evidência de unidade e faixa que não pôde ser lida; valores mostrados sem unidade/faixa de referência", no estilo do `LaudoIlegivelAviso` (decisão de texto do `@po` e do `@ux-design-expert`; mexe em `LaudoIlegivelAviso`/página, fora desta story, exige `isStoredResultadoIA`-like novo e reabre a restrição "exportação igual" se o aviso também fosse para o arquivo). **Recomendo A**: o formato não é produzido por nenhum gravador do repositório e um aviso novo para um caso hipotético tem custo maior que o risco; se o `@po` quiser B, abre-se a linha **B-54** (proposta abaixo) e esta story não espera por ela.
- **D3 — Compartilhar a regra.** (A) manter as duas expressões, com o teste de paridade (AC6); (B) extrair `localEvidenceItems(result)` em `src/lib/lab/` e usar nos dois (mexe na rota de exportação, onde o piso de `src/app/api/**` tem folga de 0 funções e a restrição é "exportação intacta"). **Recomendo A.**
- **D4 — Quais formatos entram.** (A) todos os da lista **F** (`items` não-lista, inclusive ausente e `null`; `extracao_local` não-objeto), porque o mecanismo é o mesmo e a correção cobre todos de graça; (B) só `items` texto (o do plano). **Recomendo A.** Não entram: item malformado dentro de lista; `observation` incompleta.
- **D5 — Verificar produção.** Um laudo com esse formato existe hoje? Os agentes não têm credencial de produção (invariante 6). (A) não verificar; a correção é barata e vale mesmo se a contagem for zero; (B) o dono roda, com runbook e confirmação sua, uma consulta só de leitura que devolve uma contagem (sem ids nem conteúdo), proposta como linha **B-55**. Consulta sugerida, **não executada** e a conferir pelo `@data-engineer` antes de uso: `SELECT count(*) FROM public.laudos_pdf WHERE status = 'concluido' AND resultado_ia ? 'extracao_local' AND jsonb_typeof(resultado_ia -> 'extracao_local') IS DISTINCT FROM 'null' AND (jsonb_typeof(resultado_ia -> 'extracao_local') IS DISTINCT FROM 'object' OR jsonb_typeof(resultado_ia -> 'extracao_local' -> 'items') IS DISTINCT FROM 'array');`. **Recomendo A** (não verificar), pelo custo de runbook.
- **D6 — Prioridade.** Achado de baixa probabilidade e alto efeito. Recomendo manter a prioridade do plano (0,25 d) e fazer junto de qualquer item que reabra `transform-laudo-data.ts`, sem bloquear nada.

### Linhas novas propostas para o plano (a partir de B-54; B-50 a B-53 usadas ou reservadas)

Só entram se o `@po` decidir pela alternativa indicada:

- **B-54** (se D2 = B): `Aviso na ficha do paciente quando a tabela evolutiva mostra um laudo cuja evidência local (extracao_local) não pôde ser lida (items que não é lista); texto decidido pelo @po e pelo @ux-design-expert, mesmo padrão do LaudoIlegivelAviso; sem mudar a exportação (origem: D2 da LAB-FIX-012)` | `@sm` `@po` `@ux-design-expert` `@dev` `@qa` | LAB-FIX-012 | 0,5 d | Teste que falha antes e passa depois com `items: 'x'`; sem aviso quando a evidência é lista; `lint`, `typecheck` e `test` verdes.
- **B-55** (se D5 = B): `[Dono] Contagem, só de leitura e sem ids, de laudos concluídos com extracao_local fora do formato esperado (items que não é lista ou extracao_local que não é objeto), com runbook em docs/runbooks e confirmação do dono (invariante 6); resultado registrado no plano (origem: D5 da LAB-FIX-012)` | dono; `@data-engineer` (consulta); `@devops` (runbook) | LAB-FIX-012 | 0,25 d | Contagem registrada (zero ou não) sem dado clínico; se maior que zero, decisão do `@po` sobre o que fazer com os laudos (nada é alterado por esta linha).

## Limites de verificação (declarados)

- A página `/lab/pacientes/[petId]` **não foi executada**; o efeito "ficha inteira cai no `app/error.tsx`" é por leitura da convenção do Next e dos arquivos (`web/src/app/error.tsx`, ausência de `error.tsx` em `web/src/app/lab/`); o que foi executado é a renderização estática do componente `LabEvolutionTable` e a função pura.
- Exportação executada com o harness de rota e banco **fake** (`tests/unit/support/route-test-harness.ts`), CSV apenas; o XLSX usa o mesmo laço e não foi executado para esses formatos.
- Nada foi executado contra banco real; não se sabe se existe laudo com esse formato (D5).
- A suíte inteira e a cobertura **não** foram rodadas nesta fase; os números de cobertura citados vêm do CI do PR #73.
- A reprodução está em scripts temporários fora do repositório; só o conteúdo desta story entra no commit.
- Grants de coluna em `laudos_pdf` além dos `REVOKE` citados e eventuais funções administrativas fora de `supabase/migrations/`: não conferido.

## Texto proposto para o plano

Linha B-37 em `docs/plano-conclusao-2026-12.md:97`, nos dois estados, em 6 colunas. Números de linha corrigidos: o plano cita `transform-laudo-data.ts:271-273` (hoje `:293-295`) e `route.ts:142-144` (hoje `:155-157`).

**B-37 (substitui a linha atual; implementada, aguardando CI do PR e merge):**

| B-37 | **Implementada em 2026-12-06 (story `LAB-FIX-012`, Ready, GO <n>/10), aguardando CI do PR e merge.** Tabela evolutiva lançava quando `extracao_local.items` não é lista: a guarda `isStoredResultadoIA` aceita esse formato (`web/tests/unit/json-rpc.test.ts:66`), a exportação o ignora (`Array.isArray`, `web/src/app/api/lab/export/route.ts:155-157`), mas `extractLocalEvidence` (`web/src/lib/lab/transform-laudo-data.ts:293-295`) chamava `.find` e a ficha do paciente caía (reproduzido por execução em 2026-12-06: `items` texto, número, booleano, `null`, objeto e ausente, e `extracao_local` texto, número, booleano e lista; a renderização do `LabEvolutionTable` lançava). Nenhum gravador do repositório produz o formato (a revisão local e o lançamento manual montam `items` em lista, a IA e a revisão da IA não gravam `extracao_local`, `authenticated` não escreve em `laudos_pdf`); só dado antigo ou escrita direta, não conferido em produção. Decisão do `@po` (D1): corrigir a leitura da tabela com o mesmo critério da exportação, sem mexer na guarda nem na exportação. Falha antes e passa depois com `items: 'x'` na tabela e no componente; exportação com o mesmo resultado de antes (testes de caracterização verdes antes e depois); mutações M1 a M10 mortas. O aviso na tela para laudo com evidência ilegível não entrou (D2) | `@sm` `@po` `@dev` `@qa` `@devops` | LAB-FIX-005 | 0,25 d | Teste que falha antes e passa depois com `items: 'x'` na tabela; exportação com o mesmo resultado de antes para esse formato; `lint`, `typecheck` e `test` verdes; CI do PR verde |

**B-37 (substitui a linha atual; concluída):**

| B-37 | **Concluída em <data>** (story `LAB-FIX-012` Done, GO <n>/10, gate do `@qa` <PASS>; mesclada pelo PR #<n>, `<hash>`; CI do PR, run `<id>` (`pull_request`, cabeça `<hash>`, tentativa 1): <jobs>; "Quality Gates" com <n> testes, `src/lib/**` <l>%, <b>% e <f>% contra o piso 93/92/92 e `src/app/api/**` <l>%, <b>% e <f>% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" e "E2E Smoke" <resultado>, sem teste instável nem repetido; nenhum artefato `playwright-*`). Tabela evolutiva não lança mais quando `extracao_local.items` não é lista nem quando `extracao_local` não é objeto: `extractLocalEvidence` (`web/src/lib/lab/transform-laudo-data.ts:<linhas>`) só chama `.find` em lista, como a exportação (`web/src/app/api/lab/export/route.ts:155-157`); o laudo entra na tabela com o valor e sem unidade ou faixa da evidência local. Guarda, página, `LabEvolutionTable` e exportação sem alteração (`git diff`); testes de caracterização da exportação verdes antes e depois; controle da `LAB-FIX-005` (AC5(c)) intacto. Nenhum gravador do repositório produz o formato; existência em produção não conferida <ou: contagem da B-55 = N> | `@sm` `@po` `@dev` `@qa` `@devops` | LAB-FIX-005 | 0,25 d | Teste que falha antes e passa depois com `items: 'x'` na tabela; exportação com o mesmo resultado de antes para esse formato; `lint`, `typecheck` e `test` verdes |

Os campos entre `<>` são do `@devops`/orquestrador depois do merge; o `@sm` não os inventa.

## File List

| Arquivo | Mudança prevista |
|---|---|
| `docs/stories/LAB-FIX-012.tabela-evolutiva-nao-cai-com-items-que-nao-e-lista.md` | esta story (`@sm`, `@po`; `@dev`: tarefas, File List, Dev Agent Record, Change Log, status) |

(Vazia de código nesta fase. O `@dev` acrescenta os arquivos abaixo ao implementar.)

Previstos, a confirmar pelo `@dev`: `web/src/lib/lab/transform-laudo-data.ts` (`extractLocalEvidence`), `web/tests/unit/support/laudo-items-nao-lista.ts` (novo), `web/tests/unit/lab-evolucao-items-nao-lista.test.ts` (novo), `web/tests/unit/api-handlers-lab.test.ts` (testes de caracterização novos, nenhum existente editado), `docs/qa/gates/LAB-FIX-012-*.yml` (`@qa`), `docs/plano-conclusao-2026-12.md` (`@po`/`@devops`, depois da decisão).

Não tocados: `web/src/app/api/lab/export/`, `web/src/lib/lab/export-*.ts`, `isStoredResultadoIA`, `excludeUnreadableLaudos`, `web/src/app/lab/`, `web/src/components/lab/`, `supabase/`, `web/scripts/`, `web/tests/coverage-floor.json`.

## Registro do @sm

- `[AUTO-DECISION]` Número `LAB-FIX-012` → próximo livre da série (`LAB-FIX-001` a `-011` existem; nenhuma menção a `-012` em `docs/`) (reason: `ls docs/stories` e `grep`).
- `[AUTO-DECISION]` Escopo ampliado de `items: 'x'` para todos os formatos de **F** → o mecanismo e o ponto de falha são o mesmo e a reprodução mostrou que `items` ausente e `extracao_local` não-objeto também lançam (reason: execução do módulo real); a D4 deixa o `@po` restringir.
- `[AUTO-DECISION]` Recomendar a opção A → única que cumpre "sem mudar o que a exportação faz hoje" e não esconde um valor que a exportação entrega (reason: restrição do plano e da `LAB-FIX-003`/`LAB-FIX-010`).
- `[AUTO-DECISION]` Testes de caracterização da exportação (AC5) exigidos verdes **antes** da correção → o valor deles é provar que a exportação não mudou, não falhar antes (reason: critério do plano).
- `[AUTO-DECISION]` Nenhum aviso novo na tela proposto → decidir se a tela avisa quando ignora evidência é pergunta ao `@po` (D2), e a exportação não avisa nesse formato hoje (reason: a guarda o trata como legível).
- `[AUTO-DECISION]` Não propor helper compartilhado com a rota → a rota de exportação tem folga de 0 funções no piso de `src/app/api/**` e a restrição é deixá-la intacta (reason: `docs/plano-conclusao-2026-12.md:97` e `web/tests/coverage-floor.json`).
- Números de linha do plano estavam defasados (`transform-laudo-data.ts:271-273` hoje `:293-295`; `route.ts:142-144` hoje `:155-157`; `json-rpc.test.ts:66` confere); a linha proposta usa os atuais.

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-06 | 0.1 | Rascunho a partir do item B-37 do plano: reprodução por execução (tabela, componente e exportação, 11 formatos), levantamento dos gravadores (nenhum produz o formato), efeito na ficha, opções A a D com recomendação A, ACs, mutações, decisões D1 a D6 e texto do plano em 6 colunas | River (@sm) |
