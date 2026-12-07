# LAB-FIX-012 — Tabela evolutiva não cai com `extracao_local.items` que não é lista (a leitura da tabela passa a ser a da exportação)

**Status:** Done (2026-12-07; mesclada pelo PR #77, merge `33929ce`; gate do `@qa` PASS; CI do PR: run `47723023287` (`pull_request`, cabeça `36a71e2`, tentativa 1): 12 jobs success e 1 skipped, sem repetição de teste; "Quality Gates" com 1240 testes, `src/lib/**` 94.09%, 93.31% e 94.11% contra o piso 93/92/92 e `src/app/api/**` 91.86%, 86.40% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 178 passed e 4 skipped; "E2E Smoke" 3 passed em cada um dos três navegadores; nenhum artefato `playwright-*`.)
**Tipo:** correção de leitura defensiva (SDC) · **Data:** 2026-12-06 · **Validação:** `@po` GO 9/10 em 2026-12-06 (D1 = A, ver "Decisões do @po")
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

Script e teste temporários fora do repositório (pasta temporária da sessão, `sm-b37/`), importando os módulos reais de `web/src`. Comando: `node --experimental-strip-types repro.ts`. Laudo sintético concluído com `bioquimica.creatinina = 2.1`, `data_coleta = '2025-09-30'` e o `extracao_local` da coluna "formato".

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
3. **AC3 (controle positivo: lista segue funcionando):** com `items` em lista válida, a evidência continua sendo lida como hoje: `unit` da `observation.measurement.printedUnit` (ou de `unidade`), `referenceMin`/`referenceMax`, `referenceSource: 'laboratory'` quando a fonte é `laboratory_report` e `referenceStatus` da avaliação; e `items: []` dá a linha sem evidência. Dois casos literais (com e sem `observation`), `deepEqual` do valor inteiro. (Mata a mutação que devolve `undefined` sempre.) Controles que já não lançam hoje e continuam iguais: `extracao_local: null` e `extracao_local` ausente dão `{ laudoId, date: '30/09/2025', value: 2.1 }` (mata M6).
4. **AC4 (o componente não lança):** `renderizar(LabEvolutionTable, { laudos: [laudo com formato de F], especie: 'canino' })` (suporte `tests/unit/support/render/render.ts`) não lança e o HTML contém "Creatinina" e "30/09/2025"; um controle com `items` em lista continua renderizando. Para o formato `items: 'x'` o teste **falha antes** (reproduzido: `result.extracao_local?.items.find is not a function`).
5. **AC5 (a exportação não muda; teste de caracterização):** com a rota real e o fake de banco (`api-handlers-lab.test.ts`, mesmo padrão de `laudoRow`), para cada formato de **F**: `GET /api/lab/export?format=csv` responde 200, o CSV contém exatamente a linha `2025-09-30,Bioquímica Renal,Creatinina,"2,1",mg/dL,,,—,canino,Lab Sintetico,bioquimica` (com `unidades: { creatinina: 'mg/dL' }`, como o `laudoRow` de hoje) e, para `items: 'x'` sem `unidades`, a linha `2025-09-30,Bioquímica Renal,Creatinina,"2,1",,,,—,canino,Lab Sintetico,bioquimica` (unidade vazia), **sem** cabeçalho `x-export-skipped`, sem `_parcial` no nome do arquivo, sem aviso no corpo e sem linha de log. Mais o par `items: [null, 'x', 1]`: 404 com o texto existente de `exportSkippedEmptyMessage` (1 laudo, nenhum legível). **Esses testes são escritos e executados contra `origin/main` sem a correção e passam; passam igual depois** (registrar as duas saídas no Dev Agent Record). `git diff` não toca `web/src/app/api/lab/export/` nem `web/src/lib/lab/export-*.ts`.
6. **AC6 (paridade tabela e exportação):** para cada formato de **F**, o número que a tabela mostra para a creatinina (AC1) é o mesmo que a exportação grava (`2,1`), e o texto da unidade é o mesmo (`mg/dL` do `unidades`; sem `unidades`, nenhuma unidade nos dois: sem `unit` na tabela e campo vazio no CSV). A fixture de **F** é **uma só**, em arquivo de suporte compartilhado pelos dois testes (tabela e exportação), para que um formato novo entre nos dois ao mesmo tempo. Os dois testes ficam em arquivos separados porque os hooks de módulo da renderização e da rota são diferentes.
7. **AC7 (o resto não afrouxa):** `lab-laudo-ilegivel-aviso.test.ts` passa **sem edição**, em particular o AC5(c) "controle" (`:144-147`), que exige que `transformLaudosToEvolution` lance para `items: [null]` e para `observation: {}`; `json-rpc.test.ts:62-90` passa sem edição (a guarda segue aceitando `items: 'x'`); `production-safety.test.ts` e `iter002-laudo-ia-flow.test.ts` passam sem edição. `git diff` não toca `isStoredResultadoIA`, `excludeUnreadableLaudos`, `countUnreadableLaudos`, a página, `LabEvolutionTable.tsx`, `supabase/` nem `web/tests/coverage-floor.json`.
8. **AC8 (nenhum dado mexido, sem PII):** a correção só lê; nenhum `console.*`, `throw`, `try/catch` nem gravação novos. Um teste captura `console.log/warn/error` durante as chamadas de AC1 e confirma que nada foi escrito. Fixtures só sintéticas ("Lab Sintetico", `IDS` do harness); nenhum nome real, UUID real, texto de laudo ou caminho de storage.
9. **AC9 (falha antes, passa depois):** o `@dev` registra no Dev Agent Record a saída de `npm test` com os testes de AC1, AC2 e AC4 **falhando** contra o código sem a mudança (`TypeError: ... .find is not a function` ou `Cannot read properties of ... (reading 'find')`) e **passando** depois; e a saída dos testes de AC5 verde nos dois momentos.
10. **AC10 (gate e cobertura):** da raiz, `npm run lint`, `npm run typecheck`, `npm test` e `npm run check:migrations` verdes; o piso de `web/tests/coverage-floor.json` respeitado: `src/lib/**` 93/92/92 e `src/app/api/**` 91/84/94. A mudança fica em `src/lib/lab/transform-laudo-data.ts`, **sem função nova**; o ramo novo tem teste que o executa nos dois sentidos (lista e não-lista). O `@dev` registra a cobertura dos dois escopos antes e depois.
11. **AC11 (mutações, registro no Dev Agent Record):** ver "Mutações", cada uma derrubando ao menos um teste; mutação que sobreviver vira teste novo ou é declarada equivalente.

## Tarefas

- [x] **1. Fixture compartilhada.** Criar `web/tests/unit/support/laudo-items-nao-lista.ts` com a lista **F** (rótulo e valor de `extracao_local`) e um construtor de laudo sintético; conferir que o glob de `npm test` não trata arquivo de `support/` como teste (`scripts/lib/unit-test-discovery.mjs`).
- [x] **2. Testes da tabela, vermelhos** (AC1 a AC4, AC7, AC8), em `web/tests/unit/lab-evolucao-items-nao-lista.test.ts`: função pura e `LabEvolutionTable` renderizado. Rodar contra o código sem a mudança e guardar a saída (AC9).
- [x] **3. Caracterização da exportação** (AC5, AC6) em `web/tests/unit/api-handlers-lab.test.ts` (já tem `laudoRow`, `exportPet`, `doExport`), usando a fixture da tarefa 1. Rodar **antes** da correção: tem de passar (AC5).
- [x] **4. Correção.** Em `transform-laudo-data.ts:293-295`, `extractLocalEvidence` lê `result.extracao_local?.items`, e só chama `.find` se for lista (`Array.isArray`), como `route.ts:155-157`. Comentário curto dizendo que o critério é o da exportação e que a guarda aceita esse formato de propósito. Sem `try/catch`, sem função nova.
- [x] **5. Verde, mutações e gate** (AC9 a AC11): rodar tudo, registrar antes e depois, mutações M1 a M10, gate da raiz, cobertura.
- [x] **6. Story.** Marcar checkboxes, File List, Change Log; o `@qa` registra o gate. (Parte do `@dev` feita; o gate fica com o `@qa`.)

## Mutações que `@dev` e `@qa` devem matar (AC11)

| # | Mutação | Teste que deve cair |
|---|---|---|
| M1 | Voltar `extractLocalEvidence` ao original (`result.extracao_local?.items.find`) | AC1, AC2, AC4 |
| M2 | Trocar `Array.isArray(items)` por `items != null` | AC1 (`'x'`, `7`, `true`, `{}`) |
| M3 | Trocar por `typeof items === 'object'` | AC1 (`{}`, `null`) |
| M4 | Devolver `undefined` sempre (descartar a evidência também quando é lista) | AC3 e os testes existentes de unidade/faixa (`production-safety.test.ts`, `iter002-laudo-ia-flow.test.ts`) |
| M5 | Envolver a leitura inteira em `try/catch` e devolver `undefined` (esconde também o item malformado) | AC7 (controle da `LAB-FIX-005`, `items: [null]` deixa de lançar) |
| M6 | Tirar o `?.` de `extracao_local` (`result.extracao_local.items`) | AC3 (controles `extracao_local: null` e ausente) e os testes existentes de laudo sem `extracao_local` |
| M7 | Tratar só ausência: `(result.extracao_local?.items ?? []).find(...)` em vez de `Array.isArray` | AC1 (`items` `'x'`, `7`, `true`, `{}`) |
| M8 | Fazer a linha dos formatos de F perder a unidade de `unidades` (devolver `{}` em vez do ramo `unidades`) | AC2 (com `unidades`) |
| M9 | Endurecer a guarda para recusar `items` não-lista (a opção B) | `json-rpc.test.ts:66` e AC5 (a exportação passa a descartar e avisar) |
| M10 | Na exportação, trocar `Array.isArray` por `items != null` | AC5 com `items: 'x'` (a exportação passa a lançar) |

## Fora de escopo

- Corrigir, apagar, reprocessar ou marcar qualquer laudo já gravado; auditoria de produção (ver D5).
- Mudar `isStoredResultadoIA`, a página, `LabEvolutionTable`, `excludeUnreadableLaudos`, o aviso de ilegível (`LAB-FIX-005`) ou a exportação (código, textos, avisos, logs).
- Tolerar item malformado **dentro** de lista (`[null]`, `observation` incompleta): continua tratado pela guarda e pelo filtro da página; o controle da `LAB-FIX-005` (AC5(c)) exige que a função lance.
- Compartilhar um helper entre a tabela e a exportação (ver D3); tocar a rota de exportação.
- `LaudoUploader.tsx:70` (`result.extracao_local.items.find`), mesmo padrão, **inalcançável com dado torto** (conferido por leitura pelo `@po`): `result` só recebe a resposta da gravação feita na mesma tentativa, nunca o `resultado_ia` lido do banco. Revisão local: `onSaved(body.data)` (`LocalExtractionReview.tsx:164`) com o `data: result` que a rota acabou de montar com `buildReviewedLocalResult` (`results-local/route.ts:155` e `:179`; `items` sempre lista validada). Revisão da IA: `onConfirmed(body.data)` (`AiResultReview.tsx:74`) com `{ ...reviewedResult, unidades }` (`review/route.ts:144-145`), sem `extracao_local` (`applyAiReview` só copia as chaves do contrato), e `reviewedUnit` devolve antes da linha 70 quando há `unidades` (`LaudoUploader.tsx:66-68`). Os outros `setResult` são `null`. Fica fora, sem linha no plano.
- Aviso na tela quando a tabela ignora a evidência local de um laudo (ver D2).
- E2E (a mudança é função pura mais renderização estática).

## Riscos

1. **Valor sem unidade ou sem faixa na tela.** Com evidência local ilegível, a linha sai sem `unit` (se não houver `unidades`) e sem classificação, e a tela já diz "registros sem evidência permanecem sem classificação". A pessoa não é avisada de que havia uma evidência torta. Igual à exportação de hoje. Se isso for inaceitável, é a D2.
2. **Dois leitores da mesma regra.** Tabela e exportação continuam com expressões separadas; só o teste de paridade (AC6) impede nova divergência. Alternativa na D3.
3. **Cobertura.** `src/lib/**` tem folga pequena (piso 93/92/92; última medida no CI do PR #73: 94,06 / 93,30 / 93,97): o ramo novo precisa dos dois sentidos testados; sem função nova.
4. **Dado clínico exibido a partir de seção estruturada sem evidência.** O valor vem de `bioquimica`/`serie_*`, que `extractResultValue` já lê com `finiteLabNumber`; a correção não amplia o que é exibido além do que a exportação já entrega.
5. **Falso conforto do teste de renderização.** `renderToStaticMarkup` cobre o primeiro render; a ficha inteira e o `error.tsx` não são executados (limite declarado).
6. **Unidade da linha afirmada para valor sem unidade (achado do `@po`, anterior a esta story).** A coluna "Unidade" da tabela é montada só com os valores que têm unidade (`LabEvolutionTable.tsx:262-276`); um valor sem unidade fica na linha sob a unidade dos outros exames. Já acontece hoje com laudo sem `unidades` nem `extracao_local`; com a correção, os formatos de **F** sem `unidades` caem no mesmo caso. Pergunta clínica ao dono, linha **B-54**; não bloqueia esta story (a alternativa hoje é a ficha inteira fora do ar, e a exportação já entrega o valor sem unidade).

## Decisões abertas para o @po (propostas do @sm)

- **D1 — Onde corrigir.** (A) só a leitura da tabela; (B) só a guarda; (C) as duas; (D) aceitar por escrito. **Recomendo A** (tabela acima): cumpre "sem mudar o que a exportação faz", preserva o valor, uma expressão. B e C mudam a exportação (laudo passa a ser descartado e avisado) e o contrato da `LAB-FIX-005`.
- **D2 — O que mostrar quando o laudo tem `items` ilegível.** (A) nada além do valor, como a exportação faz hoje (a exportação não avisa nesse formato porque o laudo é "legível" para a guarda); (B) além disso, um aviso na ficha dizendo que "N laudo(s) têm evidência de unidade e faixa que não pôde ser lida; valores mostrados sem unidade/faixa de referência", no estilo do `LaudoIlegivelAviso` (decisão de texto do `@po` e do `@ux-design-expert`; mexe em `LaudoIlegivelAviso`/página, fora desta story, exige `isStoredResultadoIA`-like novo e reabre a restrição "exportação igual" se o aviso também fosse para o arquivo). **Recomendo A**: o formato não é produzido por nenhum gravador do repositório e um aviso novo para um caso hipotético tem custo maior que o risco; se o `@po` quiser B, abre-se a linha **B-54** (proposta abaixo) e esta story não espera por ela.
- **D3 — Compartilhar a regra.** (A) manter as duas expressões, com o teste de paridade (AC6); (B) extrair `localEvidenceItems(result)` em `src/lib/lab/` e usar nos dois (mexe na rota de exportação, onde o piso de `src/app/api/**` tem folga de 0 funções e a restrição é "exportação intacta"). **Recomendo A.**
- **D4 — Quais formatos entram.** (A) todos os da lista **F** (`items` não-lista, inclusive ausente e `null`; `extracao_local` não-objeto), porque o mecanismo é o mesmo e a correção cobre todos de graça; (B) só `items` texto (o do plano). **Recomendo A.** Não entram: item malformado dentro de lista; `observation` incompleta.
- **D5 — Verificar produção.** Um laudo com esse formato existe hoje? Os agentes não têm credencial de produção (invariante 6). (A) não verificar; a correção é barata e vale mesmo se a contagem for zero; (B) o dono roda, com runbook e confirmação sua, uma consulta só de leitura que devolve uma contagem (sem ids nem conteúdo), proposta como linha **B-55**. Consulta sugerida, **não executada** e a conferir pelo `@data-engineer` antes de uso: `SELECT count(*) FROM public.laudos_pdf WHERE status = 'concluido' AND resultado_ia ? 'extracao_local' AND jsonb_typeof(resultado_ia -> 'extracao_local') IS DISTINCT FROM 'null' AND (jsonb_typeof(resultado_ia -> 'extracao_local') IS DISTINCT FROM 'object' OR jsonb_typeof(resultado_ia -> 'extracao_local' -> 'items') IS DISTINCT FROM 'array');`. **Recomendo A** (não verificar), pelo custo de runbook.
- **D6 — Prioridade.** Achado de baixa probabilidade e alto efeito. Recomendo manter a prioridade do plano (0,25 d) e fazer junto de qualquer item que reabra `transform-laudo-data.ts`, sem bloquear nada.

### Linhas novas propostas pelo @sm (substituídas pelas decisões do @po)

As propostas condicionais do `@sm` (B-54 para aviso, se D2 = B; B-55 para contagem em produção, se D5 = B) **não entram**: D2 = A e D5 = A. O número **B-54** passa a ser usado pela linha nova abaixo, aberta pelo `@po` por um achado real.

## Decisões do @po (2026-12-06)

### Reexecução pelo @po (módulo real, árvore `26c31e1` sobre `11df9b1`, Node 22.23.5)

Scripts temporários na pasta temporária da sessão, `po-b37/` (fora do repositório; saídas em `repro-out.txt`, `render-out.txt` e `export-out.txt` lá). Dados sintéticos.

| Caso | `isStoredResultadoIA` | `transformLaudosToEvolution` |
|---|---|---|
| `items: 'x'` | `true` | **lança** `TypeError: result.extracao_local?.items.find is not a function` |
| `items: null` | `true` | **lança** `Cannot read properties of null (reading 'find')` |
| `items` ausente | `true` | **lança** `Cannot read properties of undefined (reading 'find')` |
| `extracao_local: 'x'` | `true` | **lança** `Cannot read properties of undefined (reading 'find')` |
| `extracao_local: null` | `true` | não lança: `{ laudoId, date: '30/09/2025', value: 2.1 }` |
| `items: []` | `true` | não lança: mesma linha |
| `items: [null]` (controle da `LAB-FIX-005`) | `false` | lança (`reading 'parametro'`) |
| `items: [{ ..., observation: {} }]` | `false` | lança (`reading 'printedUnit'`) |
| `items: [item válido, null]` | `false` | lança (`reading 'parametro'`) |

Exportação, rota real com o harness de banco fake (`GET /api/lab/export?petId=…&format=csv`), `items: 'x'`: **200**, sem `x-export-skipped`, nome de arquivo sem `_parcial`, nenhuma linha de `console.*`; linha `2025-09-30,Bioquímica Renal,Creatinina,"2,1",mg/dL,,,—,canino,Lab Sintetico,bioquimica` com `unidades`, e `…,"2,1",,,,—,…` sem `unidades` (idêntica à de um laudo sem `extracao_local`). Renderização estática de `LabEvolutionTable` com `items: 'x'`: **lança** a mesma `TypeError`. Confere com o `@sm`.

### O que deixa de aparecer na tela quando a evidência local é ignorada (por leitura e por renderização)

O **número** não depende de `extracao_local`: vem de `bioquimica`/`serie_*`/`plaquetas` por `extractResultValue` (`transform-laudo-data.ts:258-291`, `:333`), igual na exportação (`route.ts:160`). Valor e data ficam iguais. O que a evidência alimenta, e some para aquele laudo:

1. **Unidade própria do valor** (`observation.measurement.printedUnit` ou `unidade`, `:340`); passa a valer `unidades[key]` se existir (`:348-349`), senão nada.
2. **Faixa do laboratório** (`referenceMin`/`referenceMax`/`referenceSource`, `:341-345`): a coluna "Ref." deixa de dizer "por laudo" se nenhum outro exame da linha tiver faixa (`LabEvolutionTable.tsx:267-271`, `:306`).
3. **Classificação** (`referenceStatus`, `:346`): somem a cor vermelha ou azul, o ponto e o texto para leitor de tela "Acima/Abaixo da referência:" da célula (`LabEvolutionTable.tsx:311-338`). O valor aparece em cor neutra, coerente com o cabeçalho "registros sem evidência permanecem sem classificação" (`:110`).
4. **Tendência da linha**: some se o laudo ficar sem unidade, porque `observationsHaveComparableUnits` exige unidade conhecida em todos os valores (`canonical-observation.ts:219-226`; `LabEvolutionTable.tsx:277-279`). Isso é conservador (não compara o que não se sabe comparar).

A tabela **não** mostra página do PDF, link para a página, indicador de origem (`pdf-text`/`ocr`/`manual`) nem marca de "revisado": nenhum desses campos é lido por `transformLaudosToEvolution` nem por `LabEvolutionTable` (conferido por leitura e por `grep` de `extracao_local` em `web/src`). Nada disso some porque nada disso aparece hoje.

**Ambiguidade de valor clínico (achado, anterior a esta story):** a coluna "Unidade" é uma por linha e é montada só com os valores que têm unidade (`LabEvolutionTable.tsx:262-276`). Renderizado pelo `@po`: creatinina 2,1 com evidência em mg/dL (acima da faixa) num exame e **177 sem unidade** noutro (laudo sem `extracao_local`, que é como os formatos de **F** ficam depois da correção) → a linha mostra "Creatinina | mg/dL | por laudo | 2,1 (vermelho) | 177", sem tendência. O 177 fica sob "mg/dL" sem que a tabela saiba a unidade dele; a leitura local grava o número como impresso, sem conversão (`reviewed-result.ts:185-219`, aceita µmol/L). Isso **já acontece hoje** com qualquer laudo concluído sem `unidades` nem evidência; a correção desta story só faz os formatos de **F** (que hoje derrubam a ficha) caírem no mesmo caso, e só quando não têm `unidades`. A exportação não tem essa ambiguidade (unidade por linha do CSV, vazia). Decisão clínica do dono: linha **B-54**; não bloqueia esta story.

### D1 a D6

- **D1 — Onde corrigir: A (só a leitura da tabela, `Array.isArray` como a exportação).** Motivo: única opção que cumpre "sem mudar o que a exportação faz hoje" (B e C fariam o laudo ser descartado e avisado no arquivo, onde hoje sai 200 com o valor; reexecutado acima). Nenhum número exibido muda (vem das seções estruturadas, não da evidência); o que muda é o que está listado acima, igual à exportação de hoje. A ambiguidade de unidade é pré-existente e não piora com A em relação a laudos antigos; o ganho (ficha volta a abrir) é imediato. A pergunta clínica vai para a B-54, sem decidir pelo dono.
- **D2 — Aviso: A (sem aviso; a tabela fica como a exportação).** Motivo: a exportação não avisa nesse formato, nenhum gravador do repositório o produz, e um aviso novo seria requisito inventado. A questão clínica real (valor sem unidade sob a unidade de outro exame) não é deste formato, é da tabela, e vai para a B-54. A B-54 proposta pelo `@sm` (aviso) não é criada.
- **D3 — Compartilhar a regra: A (duas expressões + teste de paridade AC6).** Motivo: helper compartilhado tocaria a rota de exportação (restrição do plano; `src/app/api/**` sem folga de funções). Fixture única de **F** nos dois testes.
- **D4 — Formatos: A (toda a lista F).** Motivo: mesmo ponto de falha, mesma expressão, reexecutado. **Lista válida com item malformado** (`[null]`, `[item válido, null]`, `observation: {}` ou incompleta) **continua como hoje**: a guarda devolve `false`, a página tira o laudo da tabela (`excludeUnreadableLaudos`) e o aviso de ilegível o conta (`LAB-FIX-005`); a função da tabela continua lançando para ele, e o controle AC5(c) (`lab-laudo-ilegivel-aviso.test.ts:144-147`) passa sem edição (AC7, mutação M5). Acrescentados controles `extracao_local: null` e ausente ao AC3 (para M6 ter teste que a mate).
- **D5 — Verificar produção: A (não verificar; não é pré-requisito).** Motivo: depois da correção um laudo nesse formato se comporta como um laudo antigo sem evidência, já suportado; a contagem não mudaria o código e exigiria runbook (invariante 6). Sem linha no plano. Se o dono quiser saber mesmo assim, a consulta do `@sm` (acima, **não executada**, a conferir pelo `@data-engineer`) é só de leitura e devolve só uma contagem.
- **D6 — Prioridade: manter 0,25 d e executar já, sem esperar outro item que reabra o arquivo.** Motivo: efeito grande (ficha inteira fora do ar) com correção de uma expressão e story pronta; não bloqueia nem é bloqueada por nada (a B-54 não depende desta e vice-versa).

### Linha nova no plano (aberta pelo @po)

| B-54 | **[Dono]** Tabela evolutiva da ficha do paciente (`web/src/components/lab/LabEvolutionTable.tsx:262-276`): a coluna "Unidade" é uma por linha e é montada só com os valores que têm unidade própria; um valor **sem unidade registrada** (laudo concluído sem `unidades` e sem evidência local, e, depois da `LAB-FIX-012`, laudo com `extracao_local` ilegível) aparece na mesma linha **sob a unidade dos outros exames**. Reproduzido pelo `@po` em 2026-12-06 por renderização estática com dados sintéticos: creatinina 2,1 mg/dL num exame e 177 sem unidade noutro → a coluna mostra "mg/dL" para a linha; a tendência some (correto), a unidade não. A leitura local grava o número como impresso, sem conversão (aceita µmol/L). A exportação não tem o problema (unidade por linha do CSV). Precedente: `ITER-001`, item 7 (o PDF da planilha gratuita não afirma unidade única quando ela varia). Pergunta ao dono: deixar como está, mostrar "varia" ou "—" na coluna quando algum valor da linha não tem unidade, ou marcar na própria célula o valor sem unidade (origem: validação da `LAB-FIX-012`, D1) | Dono (decisão), `@ux-design-expert` (texto), `@sm` `@po` `@dev` `@qa` | — (independente da `LAB-FIX-012`) | 0,25 d | Decisão do dono registrada por escrito; se a tela mudar, teste que falha antes e passa depois com um valor sem unidade ao lado de outro com unidade, e linha com todas as unidades iguais sem mudança; exportação sem alteração; `lint`, `typecheck` e `test` verdes |

**Pergunta ao dono, em linguagem simples (B-54):** na tabela de evolução da ficha, cada exame (creatinina, ureia…) tem uma única coluna "Unidade". Quando um exame antigo não tem a unidade registrada, o número dele aparece na mesma linha dos outros, embaixo da unidade dos outros (por exemplo, "mg/dL"). Se aquele exame tiver sido medido em outra unidade (por exemplo, µmol/L), o número pode ser lido como se fosse mg/dL. Você prefere: (a) deixar como está; (b) a coluna "Unidade" mostrar "varia" ou "—" sempre que algum número da linha não tiver unidade registrada; ou (c) marcar, no próprio número, que a unidade dele não foi registrada?

### Checklist de validação (10 pontos)

| # | Item | Resultado |
|---|---|---|
| 1 | Título claro e objetivo | PASS |
| 2 | Descrição completa (problema, mecanismo, efeito, gravadores) | PASS (afirmações conferidas por amostragem: `transform-laudo-data.ts:139-144`, `:293-295`; `route.ts:155-157`; `json-rpc.test.ts:66`; `lab-laudo-ilegivel-aviso.test.ts:144-147`; `page.tsx:364` e `:387-388`; único `error.tsx` em `web/src/app/`) |
| 3 | ACs testáveis | PASS (esperados literais; ajustados AC3, AC5 e AC6) |
| 4 | Escopo dentro/fora | PASS (`LaudoUploader` reclassificado com motivo) |
| 5 | Dependências | PASS (`LAB-FIX-005` no `main`) |
| 6 | Estimativa | PASS (0,25 d) |
| 7 | Valor | PASS |
| 8 | Riscos | PARCIAL: faltava a ambiguidade da coluna "Unidade" e a perda da tendência; acrescentados (risco 6, B-54) |
| 9 | Critério de pronto | PASS (AC9 a AC11, gate da raiz, piso de cobertura) |
| 10 | Alinhamento com o plano | PASS (linha B-37, restrição "exportação intacta" e critério "falha antes e passa depois com `items: 'x'`") |

**Nota 9/10, GO.** Correções feitas pelo `@po` na própria story: AC3 (controles `extracao_local: null` e ausente), AC5 e AC6 (caso sem `unidades`), M6 (teste que a mata) e M7 (mutação concreta; a anterior não era distinguível de `Array.isArray`), `LaudoUploader` (inalcançável, com motivo), risco 6.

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

| B-37 | **Implementada (story `LAB-FIX-012`, GO 9/10 do `@po` em 2026-12-06), aguardando CI do PR e merge.** Tabela evolutiva lançava quando `extracao_local.items` não é lista: a guarda `isStoredResultadoIA` aceita esse formato (`web/tests/unit/json-rpc.test.ts:66`), a exportação o ignora (`Array.isArray`, `web/src/app/api/lab/export/route.ts:155-157`), mas `extractLocalEvidence` (`web/src/lib/lab/transform-laudo-data.ts:293-295`) chamava `.find` e a ficha do paciente caía (reproduzido por execução em 2026-12-06: `items` texto, número, booleano, `null`, objeto e ausente, e `extracao_local` texto, número, booleano e lista; a renderização do `LabEvolutionTable` lançava). Nenhum gravador do repositório produz o formato (a revisão local e o lançamento manual montam `items` em lista, a IA e a revisão da IA não gravam `extracao_local`, `authenticated` não escreve em `laudos_pdf`); só dado antigo ou escrita direta, não conferido em produção. Decisão do `@po` (D1): corrigir a leitura da tabela com o mesmo critério da exportação, sem mexer na guarda nem na exportação. Falha antes e passa depois com `items: 'x'` na tabela e no componente; exportação com o mesmo resultado de antes (testes de caracterização verdes antes e depois); mutações M1 a M10 mortas. O número exibido não muda (vem das seções estruturadas); para esse laudo somem só a unidade própria, a faixa e a cor de acima/abaixo, como na exportação. Aviso na tela não entrou (D2); verificação em produção não feita (D5). A coluna "Unidade" da linha afirmar a unidade de outros exames para valor sem unidade é anterior e foi para a B-54 (dono) | `@sm` `@po` `@dev` `@qa` `@devops` | LAB-FIX-005 | 0,25 d | Teste que falha antes e passa depois com `items: 'x'` na tabela; exportação com o mesmo resultado de antes para esse formato; `lint`, `typecheck` e `test` verdes; CI do PR verde |

**B-37 (substitui a linha atual; concluída):**

| B-37 | **Concluída em <data>** (story `LAB-FIX-012` Done, GO <n>/10, gate do `@qa` <PASS>; mesclada pelo PR #<n>, `<hash>`; CI do PR, run `<id>` (`pull_request`, cabeça `<hash>`, tentativa 1): <jobs>; "Quality Gates" com <n> testes, `src/lib/**` <l>%, <b>% e <f>% contra o piso 93/92/92 e `src/app/api/**` <l>%, <b>% e <f>% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" e "E2E Smoke" <resultado>, sem teste instável nem repetido; nenhum artefato `playwright-*`). Tabela evolutiva não lança mais quando `extracao_local.items` não é lista nem quando `extracao_local` não é objeto: `extractLocalEvidence` (`web/src/lib/lab/transform-laudo-data.ts:<linhas>`) só chama `.find` em lista, como a exportação (`web/src/app/api/lab/export/route.ts:155-157`); o laudo entra na tabela com o valor e sem unidade ou faixa da evidência local. Guarda, página, `LabEvolutionTable` e exportação sem alteração (`git diff`); testes de caracterização da exportação verdes antes e depois; controle da `LAB-FIX-005` (AC5(c)) intacto. Nenhum gravador do repositório produz o formato; existência em produção não conferida (D5). Unidade da linha para valor sem unidade: B-54 (dono) | `@sm` `@po` `@dev` `@qa` `@devops` | LAB-FIX-005 | 0,25 d | Teste que falha antes e passa depois com `items: 'x'` na tabela; exportação com o mesmo resultado de antes para esse formato; `lint`, `typecheck` e `test` verdes |

Os campos entre `<>` são do `@devops`/orquestrador depois do merge; o `@sm` e o `@po` não os inventam. A linha **B-54** (texto completo em "Decisões do @po") entra no plano logo depois da B-49, em 6 colunas, no mesmo PR.

## File List

| Arquivo | Mudança prevista |
|---|---|
| `docs/stories/LAB-FIX-012.tabela-evolutiva-nao-cai-com-items-que-nao-e-lista.md` | esta story (`@sm`, `@po`; `@dev`: tarefas, File List, Dev Agent Record, Change Log, status) |
| `web/src/lib/lab/transform-laudo-data.ts` | `extractLocalEvidence` (`:293-300`): só chama `.find` quando `result.extracao_local?.items` é lista (`Array.isArray`, a mesma expressão de `route.ts:155-157`), senão `undefined`; comentário de 3 linhas. Sem função nova, sem `try/catch`, sem log (`@dev`) |
| `web/tests/unit/support/laudo-items-nao-lista.ts` | novo: fixture única da lista **F**, `SEM_EXTRACAO_LOCAL`, esperados literais (valor, datas, unidade, as duas linhas do CSV) e construtores `resultadoSintetico`/`laudoSintetico` (`@dev`) |
| `web/tests/unit/lab-evolucao-items-nao-lista.test.ts` | novo: 28 testes (AC1/AC2 por formato, AC3, AC4 por formato e controle, AC6 lado da tabela, AC7, AC8) (`@dev`) |
| `web/tests/unit/api-handlers-lab.test.ts` | 2 testes novos de caracterização da exportação (AC5, AC6) e import da fixture; nenhum teste existente editado (`@dev`) |

Previstos pelo `@sm`/`@po` (registro; os quatro arquivos de código e teste acima foram confirmados pelo `@dev`): `web/src/lib/lab/transform-laudo-data.ts` (`extractLocalEvidence`), `web/tests/unit/support/laudo-items-nao-lista.ts` (novo), `web/tests/unit/lab-evolucao-items-nao-lista.test.ts` (novo), `web/tests/unit/api-handlers-lab.test.ts` (testes de caracterização novos, nenhum existente editado), `docs/qa/gates/LAB-FIX-012-*.yml` (`@qa`), `docs/plano-conclusao-2026-12.md` (linha B-37 e linha nova B-54, `@po`/`@devops`, depois da decisão).

Não tocados: `web/src/app/api/lab/export/`, `web/src/lib/lab/export-*.ts`, `isStoredResultadoIA`, `excludeUnreadableLaudos`, `web/src/app/lab/`, `web/src/components/lab/`, `supabase/`, `web/scripts/`, `web/tests/coverage-floor.json`.

## Registro do @sm

- `[AUTO-DECISION]` Número `LAB-FIX-012` → próximo livre da série (`LAB-FIX-001` a `-011` existem; nenhuma menção a `-012` em `docs/`) (reason: `ls docs/stories` e `grep`).
- `[AUTO-DECISION]` Escopo ampliado de `items: 'x'` para todos os formatos de **F** → o mecanismo e o ponto de falha são o mesmo e a reprodução mostrou que `items` ausente e `extracao_local` não-objeto também lançam (reason: execução do módulo real); a D4 deixa o `@po` restringir.
- `[AUTO-DECISION]` Recomendar a opção A → única que cumpre "sem mudar o que a exportação faz hoje" e não esconde um valor que a exportação entrega (reason: restrição do plano e da `LAB-FIX-003`/`LAB-FIX-010`).
- `[AUTO-DECISION]` Testes de caracterização da exportação (AC5) exigidos verdes **antes** da correção → o valor deles é provar que a exportação não mudou, não falhar antes (reason: critério do plano).
- `[AUTO-DECISION]` Nenhum aviso novo na tela proposto → decidir se a tela avisa quando ignora evidência é pergunta ao `@po` (D2), e a exportação não avisa nesse formato hoje (reason: a guarda o trata como legível).
- `[AUTO-DECISION]` Não propor helper compartilhado com a rota → a rota de exportação tem folga de 0 funções no piso de `src/app/api/**` e a restrição é deixá-la intacta (reason: `docs/plano-conclusao-2026-12.md:97` e `web/tests/coverage-floor.json`).
- Números de linha do plano estavam defasados (`transform-laudo-data.ts:271-273` hoje `:293-295`; `route.ts:142-144` hoje `:155-157`; `json-rpc.test.ts:66` confere); a linha proposta usa os atuais.

## Registro do @po

- `[AUTO-DECISION]` D1 = A mesmo com a ambiguidade da coluna "Unidade" → o número exibido não muda e a ambiguidade já existe para laudos antigos; decidir a apresentação clínica é do dono (reason: leitura de `LabEvolutionTable.tsx:262-279` e renderização com dados sintéticos).
- `[AUTO-DECISION]` B-54 reaproveitado para a pergunta da coluna "Unidade" em vez do aviso proposto pelo `@sm` → o aviso não foi escolhido (D2 = A) e o achado novo é defeito real de apresentação (reason: precedente da `ITER-001`, item 7).
- `[AUTO-DECISION]` Sem linha de contagem em produção (D5 = A) → o resultado não mudaria a correção nem a B-54 (reason: invariante 6 e custo de runbook).
- `[AUTO-DECISION]` `LaudoUploader.tsx:70` fora, sem linha → só recebe o resultado que a rota acabou de montar na mesma tentativa (reason: `LocalExtractionReview.tsx:164`, `AiResultReview.tsx:74`, `results-local/route.ts:179`, `review/route.ts:144-145`).
- Discordâncias com o `@sm`: M7 reescrita (a original não era uma mutação concreta); M6 apontava para um caso fora de **F** (agora controle no AC3); o risco de unidade foi descrito como "igual à exportação", mas na tela a unidade é uma por linha e pode ser afirmada para valor sem unidade, o que o CSV não faz.

## Dev Agent Record

**Agente:** Dex (`@dev`), modo YOLO, 2026-12-06. Branch local `local/b37` sobre `d418486` (`origin/main` em `11df9b1`), Node 22.23.5. Commits: `9dff19b` (`test(lab)`, testes vermelhos), `396b87b` (`fix(lab)`, correção), e o desta atualização da story (`docs(story)`). Evidências e scripts na pasta temporária da sessão, `dev-b37/` (fora do repositório).

### Correção (diff de produção, inteiro)

```diff
+// LAB-FIX-012: mesmo critério da exportação (`Array.isArray`). A guarda
+// `isStoredResultadoIA` aceita de propósito `items` que não é lista (e
+// `extracao_local` que não é objeto); aqui isso vale como "sem evidência local".
 function extractLocalEvidence(result: ResultadoIA, key: HemogramaKey) {
-  return result.extracao_local?.items.find((item) => item.parametro === key)
+  return Array.isArray(result.extracao_local?.items)
+    ? result.extracao_local.items.find((item) => item.parametro === key)
+    : undefined
 }
```

### AC9: vermelho antes, verde depois

Comando isolado, de `web/`: `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --test tests/unit/<arquivo>`.

| Momento | `lab-evolucao-items-nao-lista.test.ts` | `api-handlers-lab.test.ts` (inclui os 2 de AC5) |
|---|---|---|
| Commit `9dff19b` (testes, sem correção) | 28 testes, **6 pass, 22 fail**: os 10 de AC1/AC2, os 10 de AC4, AC6 e AC8; todos `TypeError` em `transform-laudo-data.ts:294` (`extractLocalEvidence`): 10 × `result.extracao_local?.items.find is not a function`, 10 × `Cannot read properties of undefined (reading 'find')`, 2 × `Cannot read properties of null (reading 'find')`. Verdes já: AC3 (4), AC7 e o controle do AC4 | 45 pass, 0 fail (os 2 de AC5 verdes) |
| Commit `396b87b` (com correção) | 28 pass, 0 fail | 45 pass, 0 fail (mesmos 2 de AC5 verdes, mesmas asserções literais) |

`npm test` da raiz no commit `9dff19b`: 1204 testes, 1182 pass, **22 fail** (exatamente os 22 acima; os 2 de AC5 com `✔`). No commit `396b87b`: 1204 pass, 0 fail.

AC5 fixa a saída inteira do CSV (`deepEqual` de `[cabeçalho, linha]`), o nome do arquivo sem `_parcial`, ausência de `x-export-skipped`, `logs` vazio e nada gravado, para os 10 formatos de **F** com e sem `unidades`, mais o controle sem `extracao_local` (mesmas linhas) e o 404 de `items: [null, 'x', 1]` com o texto de `exportSkippedEmptyMessage` e o log de descarte existente.

### AC7: controles sem edição

`lab-laudo-ilegivel-aviso.test.ts` (13 pass), `json-rpc.test.ts` (3 pass), `production-safety.test.ts` (26 pass), `iter002-laudo-ia-flow.test.ts` (14 pass), todos sem edição, antes e depois. `git diff 11df9b1 -- web/src/app/api/lab/export/ web/src/lib/lab/export-*.ts web/src/components web/src/app/lab supabase web/tests/coverage-floor.json` e os quatro arquivos de teste acima: **vazio**. `isStoredResultadoIA`, `excludeUnreadableLaudos` e `countUnreadableLaudos` não mudaram (o diff de produção é só o bloco acima).

### AC11: mutações (uma por vez, restaurada com `git checkout --` depois dos commits)

Arquivos rodados em cada mutação: `lab-evolucao-items-nao-lista`, `api-handlers-lab`, `lab-laudo-ilegivel-aviso`, `json-rpc`, `production-safety`, `iter002-laudo-ia-flow`.

| # | Mutação | Resultado | Teste(s) que caíram |
|---|---|---|---|
| M1 | volta ao original (`result.extracao_local?.items.find`) | morta | 22 de `lab-evolucao-items-nao-lista` (AC1/AC2, AC4, AC6, AC8) |
| M2 | `Array.isArray(...)` → `items != null` | morta | 10: AC1/AC2 e AC4 de `'x'`, `7`, `true`, `{}`, AC6, AC8 |
| M3 | → `typeof items === 'object'` | morta | 6: AC1/AC2 e AC4 de `null` e `{}`, AC6, AC8 |
| M4 | devolve `undefined` sempre | morta | AC3 (com e sem `observation`), AC7 (`[null]` deixa de lançar) e `lab-laudo-ilegivel-aviso` AC5(c) controle. **Divergência da previsão:** `production-safety` e `iter002-laudo-ia-flow` **não** caíram com M4 |
| M5 | `try/catch` em volta da leitura, devolvendo `undefined` | morta | AC7 e `lab-laudo-ilegivel-aviso` AC5(c) controle (`items: [null]` deixa de lançar) |
| M6 | tira o `?.` de `extracao_local` | morta | AC3 (`null` e ausente), `lab-laudo-ilegivel-aviso` AC5(c) correção, 3 de `production-safety`, 2 de `iter002-laudo-ia-flow` |
| M7 | `(items ?? []).find(...)` | morta | 10: AC1/AC2 e AC4 de `'x'`, `7`, `true`, `{}`, AC6, AC8 |
| M8 | ramo `unidades` vira `{}` | morta | 13 de `lab-evolucao-items-nao-lista` (AC1/AC2 dos 10 formatos, na parte com `unidades`; AC3 "lista que não cita a creatinina" e "`null`/ausente" com `unidades`; AC6) e `iter002-laudo-ia-flow` AC11 |
| M9 | guarda recusa `items` não-lista e `extracao_local` não-objeto (opção B) | morta | `api-handlers-lab` LAB-FIX-012 AC5 (404 em vez de 200), `json-rpc` (guarda), `lab-laudo-ilegivel-aviso` AC1 |
| M10 | exportação: `Array.isArray` → `items != null` | morta | `api-handlers-lab` LAB-FIX-012 AC5 (`result.extracao_local.items.map is not a function`, `route.ts:156`) |
| M11 (`@dev`) | critério só por `extracao_local` objeto não-lista (sem olhar `items`) | morta | 14 de `lab-evolucao-items-nao-lista` (AC1/AC2 e AC4 de `items` `'x'`, `7`, `true`, `null`, `{}` e ausente; AC6; AC8) |
| M12 (`@dev`) | `.find(parametro === key)` → `[0]` (primeiro item, de qualquer parâmetro) | morta | AC3 "lista que não cita a creatinina", AC7 e `lab-laudo-ilegivel-aviso` AC5(c) controle |

12 de 12 mortas; nenhuma equivalente declarada. Depois de cada uma, `git status` limpo.

### AC10: gate da raiz e cobertura

No commit `396b87b`: `npm run lint` verde (exit 0), `npm run typecheck` verde (exit 0), `npm run check:migrations` verde ("Migration integrity PASS: 45 active file(s)"), `npm test` **1204/1204** (base `d418486`: 1174/1174; +28 do arquivo novo, +2 em `api-handlers-lab`).

| Escopo | Antes (`d418486`) L / B / F | Depois (`396b87b`) L / B / F | Piso |
|---|---|---|---|
| `src/lib/**` | 94,06% / 93,30% / 93,97% | 94,09% / 93,31% / 94,11% | 93 / 92 / 92 |
| `src/app/api/**` | 91,86% / 86,40% / 95,12% | 91,86% / 86,40% / 95,12% | 91 / 84 / 94 |
| `transform-laudo-data.ts` | 98,29% / 95,24% / 95,65% | 99,28% / 95,04% / 100,00% | — |

"**Piso de cobertura: OK.**" nos dois momentos. O ramo novo é executado nos dois sentidos (lista: AC3; não-lista: AC1/AC2).

### Desvios e decisões

- `[AUTO-DECISION]` Linhas da exportação montadas com `laudoSintetico` da fixture (mais `pet_id`/`clinic_id` do harness) em vez de `laudoRow` → `laudoRow` não recebe `extracao_local` e traz `ureia`, o que tiraria a fixture única do AC6 (reason: AC6 exige a mesma fixture nos dois testes; `laudoRow` não foi editado).
- `[AUTO-DECISION]` AC5 afirma o CSV inteiro (`[cabeçalho, linha]`), não só "contém a linha" → mais estrito, e cobre "sem aviso no corpo" (reason: AC5).
- `[AUTO-DECISION]` AC6 sem chamar a tabela dentro do teste da exportação → a caracterização tem de passar antes da correção, e a tabela lançaria (reason: AC5 "passam antes"). A paridade fica pelos esperados literais compartilhados na fixture (`CREATININA_VALOR`, `UNIDADE_CREATININA`, `LINHA_CSV_*`) e por um teste do lado da tabela.
- `[AUTO-DECISION]` Correção com a mesma expressão de `route.ts:155-157` (`Array.isArray(result.extracao_local?.items) ? result.extracao_local.items...`), sem variável intermediária nem cast → o TypeScript estreita o tipo igual à rota (reason: D1, "mesmo critério").
- M4: a previsão da story incluía `production-safety` e `iter002-laudo-ia-flow`; eles não caíram (a mutação é morta pelo AC3 e pelos controles de lista malformada). Registrado, sem teste existente alterado.

### Não conferido

- XLSX da exportação para os formatos de **F** (só CSV executado, como no levantamento).
- A página `/lab/pacientes/[petId]` inteira e o `app/error.tsx` (só função pura e renderização estática do componente).
- Existência do formato em produção (D5).
- CodeRabbit (sem WSL neste ambiente) e CI do PR (sem push nesta fase).

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-06 | 0.1 | Rascunho a partir do item B-37 do plano: reprodução por execução (tabela, componente e exportação, 11 formatos), levantamento dos gravadores (nenhum produz o formato), efeito na ficha, opções A a D com recomendação A, ACs, mutações, decisões D1 a D6 e texto do plano em 6 colunas | River (@sm) |
| 2026-12-06 | 0.2 | Validação: GO 9/10, status Ready; D1 a D6 decididas (A, A, A, A, A, executar já); reexecução da função, do componente e da exportação; o que some da tela quando a evidência é ignorada; AC3, AC5 e AC6 ampliados; M6 e M7 corrigidas; `LaudoUploader` reclassificado (inalcançável); risco 6 e linha nova B-54 (pergunta ao dono sobre a coluna "Unidade"); texto do plano preenchido | Pax (@po) |
| 2026-12-06 | 0.3 | Implementação: fixture única da lista F, 28 testes da tabela (22 vermelhos antes da correção, `TypeError` em `transform-laudo-data.ts:294`), 2 testes de caracterização da exportação (verdes antes e depois), correção de `extractLocalEvidence` com `Array.isArray`; mutações M1 a M12 mortas; gate da raiz verde (1204 testes, piso de cobertura OK); status Ready for Review, aguardando gate do `@qa` | Dex (@dev) |
| 2026-12-06 | 0.4 | Gate do `@qa`: **PASS** (`docs/qa/gates/LAB-FIX-012-tabela-evolutiva-nao-cai-com-items-que-nao-e-lista.yml`). Vermelho/verde refeito em `9e5f17b`/`aba20fa`, 24 mutações (M1 a M12 mortas; 12 do `@qa`, 4 vivas julgadas), tabela idêntica à de `c8ea1b5` para entradas válidas, paridade com a exportação pela rota real, B-54 conferida por renderização, gate local verde (1240/1240, piso OK). Seção "QA Results" acrescentada; status não alterado | Quinn (@qa) |
| 2026-12-07 | 1.0 | PR #77 mesclado (`33929ce`); CI do PR: run `47723023287` (`pull_request`, cabeça `36a71e2`, tentativa 1): 12 jobs success e 1 skipped, sem repetição de teste; "Quality Gates" com 1240 testes, `src/lib/**` 94.09%, 93.31% e 94.11% contra o piso 93/92/92 e `src/app/api/**` 91.86%, 86.40% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 178 passed e 4 skipped; "E2E Smoke" 3 passed em cada um dos três navegadores; nenhum artefato `playwright-*`. CI do `main`, run `47723807213` (`push`, `33929ce`, tentativa 1): 12 jobs success e 1 skipped, sem repetição de teste, 1240 testes, "Piso de cobertura: OK."; Vercel no commit: *Deployment has completed*. Plano atualizado (B-37 Concluída; B-54 com o dono; TEST-LF12-01 na linha B-56); anotação de fechamento no gate da LAB-FIX-005. Status: Done | orquestrador (@devops) |

## QA Results

**Gate: PASS** (Quinn, `@qa`, 2026-12-06). Arquivo: `docs/qa/gates/LAB-FIX-012-tabela-evolutiva-nao-cai-com-items-que-nao-e-lista.yml`. Base `c8ea1b5`, cabeça revisada `aba20fa` (commits `9e5f17b` testes, `f9d1a2f` correção, `aba20fa` docs). Evidências fora do repositório em `/tmp/claude-0/s/414586641564/scratchpad/qa-b37/`; as do `@dev` não foram usadas como prova.

- **Escopo:** `git diff c8ea1b5` com exatamente 5 arquivos (story, `transform-laudo-data.ts` +6/-1, fixture, teste novo, `api-handlers-lab.test.ts` +50/-0). Exportação, componentes, `app/lab`, `supabase/`, `export-*.ts`, `coverage-floor.json` e os 4 arquivos de teste do AC7 sem diff. Produção: só `extractLocalEvidence`, com a mesma expressão `Array.isArray` da exportação; sem `try/catch`, `throw`, log ou função nova.
- **Vermelho antes / verde depois (checkout temporário da produção de `9e5f17b`, devolvido):** `lab-evolucao-items-nao-lista` 6 pass / 22 fail, todos `TypeError` em `transform-laudo-data.ts:294` (10 × `.find is not a function`, 10 × `reading 'find'` de `undefined`, 2 de `null`); caracterização da exportação e controles verdes. Na cabeça, tudo verde.
- **Mutações (script próprio, 18 arquivos, 343 testes):** M1 a M12 mortas. 12 do `@qa`: 8 mortas (`try/catch` sobre a correção, `?.find`, `typeof object && !null`, só `extracao_local` objeto, `Array.isArray` no nível errado, `filter(Boolean)`, `{ unit: undefined }`, primeiro item sempre); 4 vivas: `?.find?.()`, objeto array-like e `Array.from` (TEST-LF12-01) e `findLast` (divergência anterior, INFO-LF12-01).
- **Valor clínico:** saída da tabela idêntica entre `c8ea1b5` e a cabeça em 10 entradas válidas do `@qa` (evidência presente, ausente, `null`, lista vazia, parâmetro não citado, fonte não laboratório, vários laudos, hemograma). Nos 10 formatos de F, o valor sai sem unidade, faixa ou classificação inventadas e o laudo não some; a exportação (rota real, mesma entrada) dá o mesmo número e a mesma unidade.
- **B-54:** conferida por renderização do `LabEvolutionTable` real: 2,1 mg/dL e 177 sem unidade na mesma linha mostram "Creatinina | mg/dL | — | 2,1 | 177"; fiel a `LabEvolutionTable.tsx:262-276`.
- **Adversarial:** nenhuma entrada vinda de JSON aceita pela guarda faz a tabela lançar na cabeça; `__proto__`, protótipo nulo, iterável, array-like, `{find: 'x'}` e `''` tratados como sem evidência. Lista com item malformado segue lançando por decisão (D4). Outro leitor sem checagem: só `LaudoUploader.tsx:70`, inalcançável com dado do banco (por leitura e grep).
- **Gate local da raiz:** `lint` 0, `typecheck` 0, `check:migrations` 0 (45 arquivos), `npm test` 1240/1240; `src/lib/**` 94,09/93,31/94,11 (piso 93/92/92), `src/app/api/**` 91,86/86,40/95,12 (piso 91/84/94), "Piso de cobertura: OK.".
- **Desvios do `@dev`:** os 4 aceitos; a previsão errada de M4 confirmada.

| Id | Severidade | Bloqueia? | Situação |
|---|---|---|---|
| TEST-LF12-01 | low | não | F sem objeto array-like nem `{find: 'x'}`: 3 reescritas da correção passariam; acrescentar os dois formatos à fixture num lote de testes |
| INFO-LF12-01 | info | não | divergências anteriores tabela × exportação em lista válida (parâmetro duplicado; unidade `null` com `unidades`); nenhum gravador produz |
| INFO-LF12-02 | info | não | item malformado segue lançando (D4); array esparso passa na guarda mas não vem de JSON |
| INFO-LF12-03 | info | não | pgTAP G1 mostra a RPC aceitando `extracao_local` sem `items` |
| DOC-LF12-01 | info | não | Dev Agent Record anterior ao rebase (hashes e 1204); números atuais neste gate |
| COND-LF12-01 | — | condição | CI do PR verde, com o piso, pelo `@devops` |
| COND-LF12-02 | — | condição | B-37 e B-54 no plano, pelo orquestrador |

Não conferido pelo `@qa`: página inteira e `error.tsx`, XLSX, banco real e produção (D5), contagem e cobertura da base `c8ea1b5`, CI e CodeRabbit (só no WSL do dono).
